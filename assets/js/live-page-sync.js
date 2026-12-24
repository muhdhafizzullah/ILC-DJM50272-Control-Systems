/**
 * Live Page Sync for DJM50272 ILC pages (PMM/DJM50272/JMHZ/V2027-E1)
 * Politeknik Merlimau Melaka (PMM)
 *
 * Lets students see the lecturer's cursor, laser pointer, pen/highlighter
 * annotations, scroll position, open sections and current page in real time.
 *
 * - Staff/Admin broadcast (via the Laser / Annotate dock in app.js).
 * - Students join a classroom room code and follow (or free browse).
 * - Coordinates are anchor-relative: every point is stored as a fraction
 *   (0..1) of a content element's box, so positions stay correct on any
 *   screen size, zoom level or sidebar layout.
 * - MQTT over secure WebSocket (same broker as Live Slides).
 *   Topic prefix: pmm/djm50272/page/<ROOM>
 *     /state    retained  {live, page, focus, open[], ts}
 *     /strokes  retained  {page, strokes[], ts}
 *     /ink      transient {page, stroke|null}
 *     /pointer  transient {page, visible, tool, a, x, y, click, ts}
 *     /presence transient {id, ts}  (students only)
 */
(function () {
  'use strict';
  if (window.DJJLivePage) return;

  var PAGE = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  var EXCLUDED = ['login.html', 'interactive_slides.html', 'lecturer_dashboard.html', 'student_analytics.html'];
  if (EXCLUDED.indexOf(PAGE) !== -1) return;

  var BROKER = 'wss://broker.emqx.io:8084/mqtt';
  var MQTT_SRC = 'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';
  var STAFF_KEY = 'DJM50272_livepage_staff_v1';
  var STUDENT_KEY = 'DJM50272_livepage_student_v1';
  var DEFAULT_ROOM = 'DJM50272';
  var STALE_MS = 120000;
  var OFFLINE_MS = 40000;
  var FOCUS_RATIO = 0.3;

  var auth = window.DJJAuth;
  var isStaff = !!(auth && typeof auth.isStaffOrAdmin === 'function' && auth.isStaffOrAdmin());
  var myId = 'p_' + Math.random().toString(36).slice(2, 10);

  var client = null;
  var room = DEFAULT_ROOM;
  var connected = false;

  // ---------------------------------------------------------------- utils
  function sanitizeRoom(r) {
    return String(r || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || DEFAULT_ROOM;
  }
  function prefix() { return 'pmm/djm50272/page/' + room; }
  function readStore(key) {
    try { return JSON.parse(window.sessionStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function writeStore(key, val) {
    try {
      if (val === null) window.sessionStorage.removeItem(key);
      else window.sessionStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* storage unavailable */ }
  }
  function r5(n) { return Math.round(n * 100000) / 100000; }
  function sx() { return window.scrollX || window.pageXOffset || 0; }
  function sy() { return window.scrollY || window.pageYOffset || 0; }

  function loadMqtt(cb) {
    if (window.mqtt && typeof window.mqtt.connect === 'function') { cb(); return; }
    var existing = document.querySelector('script[data-djj-mqtt]');
    if (existing) { existing.addEventListener('load', cb); return; }
    var s = document.createElement('script');
    s.src = MQTT_SRC;
    s.async = true;
    s.setAttribute('data-djj-mqtt', '1');
    s.onload = cb;
    s.onerror = function () { setStatusText('Live connection library failed to load. Check your internet connection.'); };
    document.head.appendChild(s);
  }

  function publish(sub, obj, retain) {
    if (!client || !connected) return;
    try { client.publish(prefix() + '/' + sub, JSON.stringify(obj), { retain: !!retain, qos: 0 }); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------ anchor encoding
  var OVERLAY_SEL = '#djj-ann-canvas, #djj-laser-canvas, #djj-ann-dock, #djj-ann-fab, .djj-live-layer, .djj-live-pill, .djj-chat-fab, .djj-chat-panel';
  var INLINE_TAGS = /^(SPAN|A|STRONG|EM|B|I|U|S|CODE|SMALL|SUB|SUP|MARK|KBD|ABBR|LABEL|BR|Q|CITE|VAR|SAMP|TIME|DFN)$/;

  function isOverlay(el) { return !!(el && el.closest && el.closest(OVERLAY_SEL)); }
  function contentChildren(p) {
    var out = [];
    for (var i = 0; i < p.children.length; i++) {
      var c = p.children[i];
      if (c.tagName === 'SCRIPT' || c.tagName === 'STYLE' || isOverlay(c)) continue;
      out.push(c);
    }
    return out;
  }
  function blockAnchor(el) {
    var cur = el;
    if (cur && cur.ownerSVGElement) {
      var top = cur.ownerSVGElement;
      while (top.ownerSVGElement) top = top.ownerSVGElement;
      cur = top;
    }
    while (cur && cur !== document.body && INLINE_TAGS.test(cur.tagName)) cur = cur.parentElement;
    return cur || document.body;
  }
  function anchorAt(cx, cy) {
    var list = document.elementsFromPoint ? document.elementsFromPoint(cx, cy) : [document.elementFromPoint(cx, cy)];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!el || isOverlay(el)) continue;
      if (el === document.documentElement) return document.body;
      return blockAnchor(el);
    }
    return document.body;
  }
  function pathFor(el) {
    var parts = [];
    var cur = el;
    while (cur && cur !== document.body && cur.nodeType === 1) {
      if (cur.id && !isOverlay(cur)) return '#' + cur.id + (parts.length ? '/' + parts.join('/') : '');
      var p = cur.parentElement;
      if (!p) break;
      parts.unshift(contentChildren(p).indexOf(cur));
      cur = p;
    }
    return '/' + parts.join('/');
  }
  function resolvePath(path, cache) {
    if (!path) return document.body;
    if (cache && Object.prototype.hasOwnProperty.call(cache, path)) return cache[path];
    var base, rest;
    if (path.charAt(0) === '#') {
      var cut = path.indexOf('/');
      base = document.getElementById(cut < 0 ? path.slice(1) : path.slice(1, cut));
      rest = cut < 0 ? '' : path.slice(cut + 1);
    } else {
      base = document.body;
      rest = path.slice(1);
    }
    if (base && rest) {
      var idx = rest.split('/');
      for (var i = 0; i < idx.length; i++) {
        var kids = contentChildren(base);
        var n = parseInt(idx[i], 10);
        if (!(n >= 0) || !kids[n]) break;
        base = kids[n];
      }
    }
    if (cache) cache[path] = base || null;
    return base || null;
  }
  function visibleRect(el) {
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) return null;
    return r;
  }
  function encodeClient(cx, cy) {
    var el = anchorAt(cx, cy);
    var r = el.getBoundingClientRect();
    return { a: pathFor(el), x: r5((cx - r.left) / (r.width || 1)), y: r5((cy - r.top) / (r.height || 1)) };
  }
  function decodeClient(a, x, y, cache) {
    var r = visibleRect(resolvePath(a, cache));
    if (!r) return null;
    return { x: r.left + x * r.width, y: r.top + y * r.height };
  }
  function encodeStroke(s) {
    if (!s || !s.points || !s.points.length) return null;
    var a = s._liveAnchor || '/';
    var el = resolvePath(a) || document.body;
    if (el === document.body) a = '/';
    var r = el.getBoundingClientRect();
    var left = r.left + sx(), top = r.top + sy();
    var w = r.width || 1, h = r.height || 1;
    var pts = [];
    for (var i = 0; i < s.points.length; i++) {
      pts.push([r5((s.points[i].x - left) / w), r5((s.points[i].y - top) / h)]);
    }
    return { a: a, c: s.color, w: s.width, o: s.alpha, p: pts };
  }
  function focusPoint() {
    var main = document.querySelector('main') || document.querySelector('.topic-content') || document.querySelector('.container') || document.body;
    var mr = main.getBoundingClientRect();
    var cx = Math.max(4, Math.min(window.innerWidth - 4, mr.left + Math.min(mr.width, window.innerWidth) / 2));
    return { cx: cx, cy: Math.round(window.innerHeight * FOCUS_RATIO) };
  }
  function openSectionIds() {
    var ids = [];
    document.querySelectorAll('.topic-section.open[id]').forEach(function (s) { ids.push(s.id); });
    return ids;
  }

  // ------------------------------------------------------------- styles
  function injectStyles() {
    if (document.getElementById('djj-live-style')) return;
    var st = document.createElement('style');
    st.id = 'djj-live-style';
    st.textContent = [
      '.djj-live-layer{position:fixed;inset:0;pointer-events:none;z-index:10045;}',
      '.djj-live-canvas{position:absolute;inset:0;width:100%;height:100%;}',
      '.djj-live-cursor{position:absolute;left:0;top:0;display:none;transform:translate(-3px,-2px);transition:left 0.06s linear,top 0.06s linear;}',
      '.djj-live-cursor svg{display:block;filter:drop-shadow(0 2px 3px rgba(2,6,23,0.45));}',
      '.djj-live-cursor-tag{position:absolute;left:18px;top:18px;background:#1E69AA;color:#FFFFFF;font:700 11px/1 system-ui,sans-serif;padding:4px 7px;border-radius:6px;white-space:nowrap;border:1px solid #E1AB37;}',
      '.djj-live-laser{position:absolute;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;display:none;background:radial-gradient(circle,rgba(255,255,255,0.98) 0%,rgba(239,68,68,0.95) 30%,rgba(239,68,68,0.35) 65%,rgba(239,68,68,0) 100%);box-shadow:0 0 16px 5px rgba(239,68,68,0.55);transition:left 0.05s linear,top 0.05s linear;}',
      '.djj-live-ripple{position:absolute;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:2.5px solid rgba(239,68,68,0.85);animation:djjLiveRipple 0.45s ease-out forwards;}',
      '@keyframes djjLiveRipple{from{transform:scale(1);opacity:1;}to{transform:scale(3.6);opacity:0;}}',
      '.djj-live-pill{position:fixed;left:20px;bottom:20px;z-index:10057;display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:calc(100vw - 200px);background:rgba(15,23,42,0.94);color:#F8FAFC;border:1.5px solid rgba(225,171,55,0.75);border-radius:999px;padding:6px 8px 6px 12px;font:700 0.78rem/1.2 system-ui,sans-serif;box-shadow:0 8px 22px rgba(11,42,74,0.34);}',
      '.djj-live-pill.idle{padding:9px 15px;cursor:pointer;background:linear-gradient(135deg,#14304E 0%,#1E69AA 100%);}',
      '.djj-live-dot{width:8px;height:8px;border-radius:50%;background:#94A3B8;display:inline-block;}',
      '.djj-live-dot.on{background:#EF4444;box-shadow:0 0 8px #EF4444;animation:djjLivePulse 1.4s infinite;}',
      '@keyframes djjLivePulse{50%{opacity:0.35;}}',
      '.djj-live-pill button{background:rgba(255,255,255,0.1);color:#E2E8F0;border:1px solid rgba(255,255,255,0.2);border-radius:999px;padding:4px 9px;font:700 0.72rem/1 system-ui,sans-serif;cursor:pointer;}',
      '.djj-live-pill button:hover{background:rgba(255,255,255,0.22);color:#FFFFFF;}',
      '.djj-ann-btn.live-on{background:#DC2626;border-color:#FCA5A5;color:#FFFFFF;}',
      '@media print{.djj-live-layer,.djj-live-pill{display:none !important;}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  // ================================================================ STAFF
  var staff = {
    live: false,
    lastPointer: 0,
    lastInk: 0,
    inkTimer: null,
    stateTimer: null,
    beatTimer: null,
    peers: {},
    getStrokes: null,
    inkVisible: true
  };

  function staffPeerCount() {
    var now = Date.now(), n = 0;
    Object.keys(staff.peers).forEach(function (k) { if (now - staff.peers[k] < OFFLINE_MS) n++; else delete staff.peers[k]; });
    return n;
  }
  function refreshStaffButton() {
    var btn = document.getElementById('djj-ann-live');
    var fab = document.getElementById('djj-ann-fab');
    if (btn) {
      btn.classList.toggle('live-on', staff.live);
      btn.textContent = staff.live ? ('🔴 LIVE ' + room + ' (' + staffPeerCount() + ')') : '📡 Go Live';
      btn.title = staff.live ? 'Broadcasting to students in room ' + room + '. Click to stop.' : 'Broadcast cursor, laser, annotations and scrolling to students in real time';
    }
    var linkBtn = document.getElementById('djj-ann-live-link');
    if (linkBtn) linkBtn.style.display = staff.live ? 'inline-flex' : 'none';
    if (fab) {
      var label = fab.querySelector('span:last-child');
      if (label) label.textContent = staff.live ? 'LIVE ' + room + ' | Laser / Annotate' : 'Laser / Annotate';
    }
  }
  function staffState(live) {
    var f = focusPoint();
    var focus = encodeClient(f.cx, f.cy);
    return { live: live, page: PAGE, focus: focus, open: openSectionIds(), ts: Date.now() };
  }
  function publishStaffState() {
    if (!staff.live) return;
    publish('state', staffState(true), true);
  }
  function scheduleStaffState() {
    if (!staff.live || staff.stateTimer) return;
    staff.stateTimer = setTimeout(function () { staff.stateTimer = null; publishStaffState(); }, 220);
  }
  function publishStrokes() {
    if (!staff.live) return;
    var list = (staff.inkVisible && typeof staff.getStrokes === 'function') ? (staff.getStrokes() || []) : [];
    var enc = [];
    var budget = 30000;
    for (var i = list.length - 1; i >= 0 && budget > 0; i--) {
      var e = encodeStroke(list[i]);
      if (!e) continue;
      budget -= e.p.length;
      enc.unshift(e);
    }
    publish('strokes', { page: PAGE, strokes: enc, ts: Date.now() }, true);
  }
  function connectStaff() {
    loadMqtt(function () {
      if (client) { try { client.end(true); } catch (e) { /* ignore */ } }
      client = window.mqtt.connect(BROKER, { clientId: 'djjpg_l_' + myId + '_' + Date.now().toString(36), clean: true, reconnectPeriod: 3000, connectTimeout: 10000 });
      client.on('connect', function () {
        connected = true;
        client.subscribe(prefix() + '/presence');
        publishStaffState();
        publishStrokes();
        refreshStaffButton();
      });
      client.on('close', function () { connected = false; });
      client.on('message', function (topic, payload) {
        if (!topic.endsWith('/presence')) return;
        var d; try { d = JSON.parse(payload.toString()); } catch (e) { return; }
        if (!d || !d.id) return;
        var isNew = !staff.peers[d.id];
        staff.peers[d.id] = Date.now();
        if (isNew) { publishStaffState(); publishStrokes(); }
        refreshStaffButton();
      });
    });
    if (staff.beatTimer) clearInterval(staff.beatTimer);
    staff.beatTimer = setInterval(function () { publishStaffState(); refreshStaffButton(); }, 10000);
  }
  function startBroadcast(r) {
    room = sanitizeRoom(r);
    staff.live = true;
    writeStore(STAFF_KEY, { room: room, live: true });
    connectStaff();
    refreshStaffButton();
  }
  function stopBroadcast() {
    if (connected) {
      publish('state', { live: false, page: PAGE, ts: Date.now() }, true);
      publish('strokes', { page: PAGE, strokes: [], ts: Date.now() }, true);
      publish('pointer', { page: PAGE, visible: false, ts: Date.now() }, false);
    }
    staff.live = false;
    writeStore(STAFF_KEY, { room: room, live: false });
    if (staff.beatTimer) { clearInterval(staff.beatTimer); staff.beatTimer = null; }
    var c = client;
    setTimeout(function () { if (c) { try { c.end(); } catch (e) { /* ignore */ } } }, 400);
    client = null;
    connected = false;
    staff.peers = {};
    refreshStaffButton();
  }
  function studentLink() {
    var base = window.location.href.split('#')[0].split('?')[0];
    return base + '?liveroom=' + encodeURIComponent(room);
  }

  var staffApi = {
    isBroadcasting: function () { return staff.live; },
    toggleBroadcast: function () {
      if (staff.live) {
        if (window.confirm('Stop the live broadcast for room ' + room + '? Students will stop seeing your cursor, laser and annotations.')) stopBroadcast();
        return;
      }
      var saved = readStore(STAFF_KEY);
      var r = window.prompt('Classroom Room Code (students join with the same code, e.g. DJM50272 or DKM4C):', (saved && saved.room) || DEFAULT_ROOM);
      if (r === null) return;
      startBroadcast(r);
    },
    copyStudentLink: function () {
      var link = studentLink();
      var done = function () { window.alert('Student link copied:\n' + link + '\n\nStudents can also tap "Join Live Class" and enter room code ' + room + '.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { window.prompt('Copy this student link:', link); });
      else window.prompt('Copy this student link:', link);
    },
    registerStrokeSource: function (fn) { staff.getStrokes = fn; },
    anchorFor: function (cx, cy) { return pathFor(anchorAt(cx, cy)); },
    pointer: function (cx, cy, tool) {
      if (!staff.live || !connected) return;
      var now = Date.now();
      if (now - staff.lastPointer < 40) return;
      staff.lastPointer = now;
      var p = encodeClient(cx, cy);
      publish('pointer', { page: PAGE, visible: true, tool: tool || 'cursor', a: p.a, x: p.x, y: p.y, ts: now }, false);
    },
    pointerClick: function (cx, cy, tool) {
      if (!staff.live || !connected) return;
      var p = encodeClient(cx, cy);
      publish('pointer', { page: PAGE, visible: true, click: true, tool: tool || 'laser', a: p.a, x: p.x, y: p.y, ts: Date.now() }, false);
    },
    pointerHide: function () {
      if (!staff.live || !connected) return;
      publish('pointer', { page: PAGE, visible: false, ts: Date.now() }, false);
    },
    ink: function (stroke) {
      if (!staff.live || !connected) return;
      var send = function () {
        staff.lastInk = Date.now();
        publish('ink', { page: PAGE, stroke: stroke ? encodeStroke(stroke) : null }, false);
      };
      if (!stroke) { if (staff.inkTimer) { clearTimeout(staff.inkTimer); staff.inkTimer = null; } send(); return; }
      var wait = 70 - (Date.now() - staff.lastInk);
      if (wait <= 0) send();
      else if (!staff.inkTimer) staff.inkTimer = setTimeout(function () { staff.inkTimer = null; send(); }, wait);
    },
    strokesChanged: function (visible) {
      if (typeof visible === 'boolean') staff.inkVisible = visible;
      if (staff.inkTimer) { clearTimeout(staff.inkTimer); staff.inkTimer = null; }
      publish('ink', { page: PAGE, stroke: null }, false);
      publishStrokes();
    }
  };

  function initStaff() {
    injectStyles();
    window.addEventListener('scroll', scheduleStaffState, { passive: true });
    window.addEventListener('resize', scheduleStaffState);
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.section-toggle-btn, #btn-expand-all, #btn-collapse-all, .toc-list a')) {
        setTimeout(publishStaffState, 120);
      }
    }, true);
    document.addEventListener('mouseleave', function () { staffApi.pointerHide(); });
    var saved = readStore(STAFF_KEY);
    if (saved && saved.live) startBroadcast(saved.room);
    setTimeout(refreshStaffButton, 300);
  }

  // ============================================================== STUDENT
  var stu = {
    joined: false,
    follow: true,
    state: null,
    lastHeard: 0,
    strokes: [],
    ink: null,
    pointer: null,
    pointerTimer: null,
    beatTimer: null,
    watchTimer: null,
    navTimer: null,
    layer: null, canvas: null, ctx: null, cursorEl: null, laserEl: null, pill: null,
    raf: null
  };

  function lecturerOnline() {
    return !!(stu.state && stu.state.live && (Date.now() - stu.lastHeard) < OFFLINE_MS);
  }
  function samePage() { return !!(stu.state && stu.state.page === PAGE); }
  function overlaysAllowed() { return stu.joined && stu.follow && lecturerOnline() && samePage(); }

  function buildLayer() {
    if (stu.layer) return;
    stu.layer = document.createElement('div');
    stu.layer.className = 'djj-live-layer';
    stu.layer.setAttribute('aria-hidden', 'true');
    stu.canvas = document.createElement('canvas');
    stu.canvas.className = 'djj-live-canvas';
    stu.cursorEl = document.createElement('div');
    stu.cursorEl.className = 'djj-live-cursor';
    stu.cursorEl.innerHTML = '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7.5 16 L11 24 L14.5 22.5 L11 15 L18.5 15 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="djj-live-cursor-tag">Lecturer</span>';
    stu.laserEl = document.createElement('div');
    stu.laserEl.className = 'djj-live-laser';
    stu.layer.appendChild(stu.canvas);
    stu.layer.appendChild(stu.cursorEl);
    stu.layer.appendChild(stu.laserEl);
    document.body.appendChild(stu.layer);
    stu.ctx = stu.canvas.getContext('2d');
    sizeCanvas();
  }
  function sizeCanvas() {
    if (!stu.canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    stu.canvas.width = Math.round(window.innerWidth * dpr);
    stu.canvas.height = Math.round(window.innerHeight * dpr);
    stu.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function drawEncoded(ctx, s, cache) {
    var r = visibleRect(resolvePath(s.a, cache));
    if (!r || !s.p || !s.p.length) return;
    var pts = s.p.map(function (q) { return { x: r.left + q[0] * r.width, y: r.top + q[1] * r.height }; });
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.c || '#EF4444';
    ctx.fillStyle = s.c || '#EF4444';
    ctx.lineWidth = s.w || 4;
    ctx.globalAlpha = typeof s.o === 'number' ? s.o : 0.95;
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, (s.w || 4) / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
    ctx.restore();
  }
  function render() {
    stu.raf = null;
    if (!stu.layer) return;
    var cache = {};
    stu.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    var allowed = overlaysAllowed();
    if (allowed) {
      for (var i = 0; i < stu.strokes.length; i++) drawEncoded(stu.ctx, stu.strokes[i], cache);
      if (stu.ink) drawEncoded(stu.ctx, stu.ink, cache);
    }
    var p = stu.pointer;
    var pos = (allowed && p && p.visible) ? decodeClient(p.a, p.x, p.y, cache) : null;
    var isLaser = !!(p && p.tool === 'laser');
    if (pos && isLaser) {
      stu.laserEl.style.display = 'block';
      stu.laserEl.style.left = pos.x + 'px';
      stu.laserEl.style.top = pos.y + 'px';
      stu.cursorEl.style.display = 'none';
    } else if (pos) {
      stu.cursorEl.style.display = 'block';
      stu.cursorEl.style.left = pos.x + 'px';
      stu.cursorEl.style.top = pos.y + 'px';
      stu.laserEl.style.display = 'none';
    } else {
      stu.cursorEl.style.display = 'none';
      stu.laserEl.style.display = 'none';
    }
  }
  function scheduleRender() { if (!stu.raf) stu.raf = requestAnimationFrame(render); }

  function ripple(p) {
    var pos = decodeClient(p.a, p.x, p.y);
    if (!pos || !stu.layer) return;
    var d = document.createElement('div');
    d.className = 'djj-live-ripple';
    d.style.left = pos.x + 'px';
    d.style.top = pos.y + 'px';
    stu.layer.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 500);
  }

  function applyOpenSections(ids) {
    if (!Array.isArray(ids)) return;
    document.querySelectorAll('.topic-section[id]').forEach(function (sec) {
      var shouldOpen = ids.indexOf(sec.id) !== -1;
      if (sec.classList.contains('open') === shouldOpen) return;
      sec.classList.toggle('open', shouldOpen);
      var btn = sec.querySelector('.section-toggle-btn');
      if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    });
  }
  function followScroll(focus) {
    if (!focus) return;
    var pos = decodeClient(focus.a, focus.x, focus.y);
    if (!pos) return;
    var target = sy() + pos.y - window.innerHeight * FOCUS_RATIO;
    if (Math.abs(pos.y - window.innerHeight * FOCUS_RATIO) < 6) return;
    window.scrollTo({ top: Math.max(0, target), behavior: 'auto' });
  }
  function applyFollow() {
    if (!stu.joined || !stu.follow || !lecturerOnline()) return;
    if (!samePage()) {
      var dest = String(stu.state.page || '').replace(/[^a-z0-9_.-]/gi, '');
      if (!dest || !/\.html$/i.test(dest) || EXCLUDED.indexOf(dest.toLowerCase()) !== -1) return;
      if (stu.navTimer) return;
      setStatusText('Lecturer moved to ' + dest + '. Following...');
      stu.navTimer = setTimeout(function () { window.location.href = dest; }, 700);
      return;
    }
    applyOpenSections(stu.state.open);
    requestAnimationFrame(function () { followScroll(stu.state.focus); scheduleRender(); });
  }

  // ---------------------------------------------------------- student UI
  var statusOverride = '';
  function setStatusText(t) { statusOverride = t || ''; refreshPill(); }
  function refreshPill() {
    if (!stu.pill) return;
    if (!stu.joined) {
      stu.pill.className = 'djj-live-pill idle';
      stu.pill.innerHTML = '<span class="djj-live-dot"></span><span>Join Live Class</span>';
      stu.pill.title = 'Follow the lecturer\'s cursor, laser pointer and annotations in real time';
      return;
    }
    var online = lecturerOnline();
    var label;
    if (statusOverride) label = statusOverride;
    else if (!connected) label = 'Connecting to ' + room + '...';
    else if (!online) label = room + ' | Waiting for lecturer';
    else if (!samePage()) label = room + ' | Lecturer is on ' + stu.state.page;
    else label = 'LIVE ' + room + ' | ' + (stu.follow ? 'Following' : 'Free Browse');
    stu.pill.className = 'djj-live-pill';
    stu.pill.innerHTML = '<span class="djj-live-dot' + (online ? ' on' : '') + '"></span><span class="djj-live-label"></span>' +
      ((online && !samePage() && !stu.follow) ? '<button type="button" data-act="go">Go to page</button>' : '') +
      '<button type="button" data-act="follow">' + (stu.follow ? 'Free Browse' : 'Follow Lecturer') + '</button>' +
      '<button type="button" data-act="leave">Leave</button>';
    stu.pill.querySelector('.djj-live-label').textContent = label;
    stu.pill.title = 'Live Class room ' + room;
  }
  function onPillClick(e) {
    if (!stu.joined) {
      var saved = readStore(STUDENT_KEY);
      var r = window.prompt('Enter the Classroom Room Code given by your lecturer (e.g. DJM50272 or DKM4C):', (saved && saved.room) || DEFAULT_ROOM);
      if (r === null) return;
      joinRoom(r, true);
      return;
    }
    var btn = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    if (act === 'leave') leaveRoom();
    else if (act === 'follow') {
      stu.follow = !stu.follow;
      writeStore(STUDENT_KEY, { room: room, joined: true, follow: stu.follow });
      if (stu.follow) applyFollow();
      refreshPill();
      scheduleRender();
    } else if (act === 'go' && stu.state && stu.state.page) {
      var dest = String(stu.state.page).replace(/[^a-z0-9_.-]/gi, '');
      if (/\.html$/i.test(dest)) window.location.href = dest;
    }
  }

  function handleStudentMessage(topic, payload) {
    var d; try { d = JSON.parse(payload.toString()); } catch (e) { return; }
    if (!d) return;
    if (topic.endsWith('/state')) {
      if (d.ts && Math.abs(Date.now() - d.ts) > STALE_MS && !d.live) { stu.state = d; refreshPill(); return; }
      if (d.ts && (Date.now() - d.ts) > STALE_MS) { refreshPill(); return; }
      stu.state = d;
      stu.lastHeard = Date.now();
      statusOverride = '';
      if (!d.live) { stu.strokes = []; stu.ink = null; stu.pointer = null; }
      applyFollow();
      refreshPill();
      scheduleRender();
    } else if (topic.endsWith('/strokes')) {
      if (d.page !== PAGE) { stu.strokes = []; scheduleRender(); return; }
      stu.strokes = Array.isArray(d.strokes) ? d.strokes : [];
      stu.ink = null;
      scheduleRender();
    } else if (topic.endsWith('/ink')) {
      stu.lastHeard = Date.now();
      stu.ink = (d.page === PAGE) ? d.stroke : null;
      scheduleRender();
    } else if (topic.endsWith('/pointer')) {
      stu.lastHeard = Date.now();
      if (d.page !== PAGE) { stu.pointer = null; scheduleRender(); return; }
      stu.pointer = d;
      if (d.click && overlaysAllowed()) ripple(d);
      if (stu.pointerTimer) clearTimeout(stu.pointerTimer);
      stu.pointerTimer = setTimeout(function () { stu.pointer = null; scheduleRender(); }, 6000);
      scheduleRender();
    }
  }

  function joinRoom(r, follow) {
    room = sanitizeRoom(r);
    stu.joined = true;
    stu.follow = follow !== false;
    writeStore(STUDENT_KEY, { room: room, joined: true, follow: stu.follow });
    buildLayer();
    refreshPill();
    loadMqtt(function () {
      if (client) { try { client.end(true); } catch (e) { /* ignore */ } }
      client = window.mqtt.connect(BROKER, { clientId: 'djjpg_s_' + myId + '_' + Date.now().toString(36), clean: true, reconnectPeriod: 3000, connectTimeout: 10000 });
      client.on('connect', function () {
        connected = true;
        ['state', 'strokes', 'ink', 'pointer'].forEach(function (t) { client.subscribe(prefix() + '/' + t); });
        publish('presence', { id: myId, ts: Date.now() }, false);
        refreshPill();
      });
      client.on('close', function () { connected = false; refreshPill(); });
      client.on('message', handleStudentMessage);
    });
    if (stu.beatTimer) clearInterval(stu.beatTimer);
    stu.beatTimer = setInterval(function () { publish('presence', { id: myId, ts: Date.now() }, false); }, 15000);
    if (stu.watchTimer) clearInterval(stu.watchTimer);
    stu.watchTimer = setInterval(function () { refreshPill(); scheduleRender(); }, 5000);
  }
  function leaveRoom() {
    stu.joined = false;
    stu.state = null;
    stu.strokes = [];
    stu.ink = null;
    stu.pointer = null;
    writeStore(STUDENT_KEY, { room: room, joined: false, follow: true });
    if (stu.beatTimer) { clearInterval(stu.beatTimer); stu.beatTimer = null; }
    if (stu.watchTimer) { clearInterval(stu.watchTimer); stu.watchTimer = null; }
    if (client) { try { client.end(true); } catch (e) { /* ignore */ } }
    client = null;
    connected = false;
    statusOverride = '';
    refreshPill();
    scheduleRender();
  }

  function initStudent() {
    injectStyles();
    stu.pill = document.createElement('div');
    stu.pill.setAttribute('role', 'button');
    stu.pill.setAttribute('tabindex', '0');
    stu.pill.addEventListener('click', onPillClick);
    stu.pill.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !stu.joined) { e.preventDefault(); onPillClick(e); } });
    document.body.appendChild(stu.pill);
    refreshPill();
    window.addEventListener('scroll', scheduleRender, { passive: true });
    window.addEventListener('resize', function () { sizeCanvas(); scheduleRender(); });

    var urlRoom = null;
    try { urlRoom = new URLSearchParams(window.location.search).get('liveroom'); } catch (e) { urlRoom = null; }
    var saved = readStore(STUDENT_KEY);
    if (urlRoom) joinRoom(urlRoom, true);
    else if (saved && saved.joined) joinRoom(saved.room, saved.follow !== false);
  }

  // ------------------------------------------------------------- public
  window.DJJLivePage = isStaff ? staffApi : {
    isBroadcasting: function () { return false; },
    toggleBroadcast: function () {},
    copyStudentLink: function () {},
    registerStrokeSource: function () {},
    anchorFor: function () { return '/'; },
    pointer: function () {}, pointerClick: function () {}, pointerHide: function () {},
    ink: function () {}, strokesChanged: function () {}
  };

  if (isStaff) initStaff();
  else if (auth && typeof auth.loadSession === 'function' ? auth.loadSession() : true) initStudent();
})();
