/**
 * Core Interactive UI for DJM50272 - Control Systems
 * Politeknik Merlimau Melaka (PMM)
 * - Collapsible sections (keyboard & screen-reader accessible)
 * - Mobile TOC drawer
 * - Copy code button (no in-site C execution)
 * - Predict the Output reveal widget
 * - Your Task hint toggle
 * - Cross-topic search modal
 * - Iframe detection for Google Sites embedding
 */

document.addEventListener('DOMContentLoaded', () => {
  // 0. Detect iframe (e.g., Google Sites Embed > By URL)
  try {
    if (window.self !== window.top) {
      document.body.classList.add('in-iframe');
    }
  } catch (e) {
    document.body.classList.add('in-iframe');
  }

  // 0B. Dynamically load Task Time & Authorship Telemetry and Learning Progression Studios if needed
  if (document.querySelector('.card-task') && !document.querySelector('script[src*="task-telemetry.js"]')) {
    const sc = document.createElement('script');
    sc.src = 'assets/js/task-telemetry.js';
    document.body.appendChild(sc);
  }
  const curPageName = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if ((document.querySelector('[data-djj-video]') || document.querySelector('[data-djj-visual]')) && !document.querySelector('script[src*="learning-progression.js"]')) {
    const lp = document.createElement('script');
    lp.src = 'assets/js/sims/control-labs.js';
    document.body.appendChild(lp);
  }
  if (
    curPageName !== 'login.html' &&
    curPageName !== 'lecturer_dashboard.html' &&
    curPageName !== 'student_analytics.html' &&
    curPageName !== 'interactive_slides.html' &&
    !document.querySelector('script[src*="control-chatbot.js"]')
  ) {
    const cbSc = document.createElement('script');
    cbSc.src = 'assets/js/control-chatbot.js';
    document.body.appendChild(cbSc);
  }
  // 0C. Live Page Sync (lecturer cursor, laser and annotations broadcast to students in real time)
  if (
    curPageName !== 'login.html' &&
    curPageName !== 'lecturer_dashboard.html' &&
    curPageName !== 'student_analytics.html' &&
    curPageName !== 'interactive_slides.html' &&
    !document.querySelector('script[src*="live-page-sync.js"]')
  ) {
    const lpSync = document.createElement('script');
    lpSync.src = 'assets/js/live-page-sync.js';
    document.body.appendChild(lpSync);
  }

  // 1. Collapsible sections
  document.querySelectorAll('.section-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const section = btn.closest('.topic-section');
      if (!section) return;
      const isOpen = section.classList.toggle('open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  });

  // Expand / Collapse all buttons
  const expandAllBtn = document.getElementById('btn-expand-all');
  const collapseAllBtn = document.getElementById('btn-collapse-all');
  if (expandAllBtn) {
    expandAllBtn.addEventListener('click', () => {
      document.querySelectorAll('.topic-section').forEach((sec) => {
        sec.classList.add('open');
        const btn = sec.querySelector('.section-toggle-btn');
        if (btn) btn.setAttribute('aria-expanded', 'true');
      });
    });
  }
  if (collapseAllBtn) {
    collapseAllBtn.addEventListener('click', () => {
      document.querySelectorAll('.topic-section').forEach((sec) => {
        sec.classList.remove('open');
        const btn = sec.querySelector('.section-toggle-btn');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Open target section when clicking TOC link or loading with #hash
  function openSectionByHash(hash) {
    if (!hash || hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const section = target.classList.contains('topic-section')
      ? target
      : target.closest('.topic-section');
    if (section) {
      section.classList.add('open');
      const btn = section.querySelector('.section-toggle-btn');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }
  }

  document.querySelectorAll('.toc-list a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      openSectionByHash(link.getAttribute('href'));
    });
  });
  if (window.location.hash) {
    openSectionByHash(window.location.hash);
  }

  // Mobile TOC toggle
  const tocToggle = document.getElementById('toc-mobile-toggle');
  const tocBody = document.getElementById('toc-body');
  if (tocToggle && tocBody) {
    tocToggle.addEventListener('click', () => {
      const open = tocBody.classList.toggle('open');
      tocToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Desktop / Tablet Left Sidebar Hide & Expand Toggle (remembers preference)
  const topicLayout = document.querySelector('.topic-layout');
  const tocSidebar = document.querySelector('.toc-sidebar');
  const tocHeaderRow = document.querySelector('.toc-header-row');
  if (topicLayout && tocSidebar && tocHeaderRow) {
    const TOC_COLLAPSE_KEY = 'DJM50272_toc_collapsed_v1';

    const hideBtn = document.createElement('button');
    hideBtn.type = 'button';
    hideBtn.className = 'toc-desktop-toggle';
    hideBtn.setAttribute('aria-label', 'Hide Topic Contents sidebar');
    hideBtn.title = 'Hide sidebar for wider reading view';
    hideBtn.innerHTML = '&#9664; Hide';
    tocHeaderRow.appendChild(hideBtn);

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'toc-expand-rail-btn';
    expandBtn.setAttribute('aria-label', 'Expand Topic Contents sidebar');
    expandBtn.title = 'Expand Topic Contents sidebar';
    expandBtn.innerHTML = '&#9654;';
    tocSidebar.insertBefore(expandBtn, tocSidebar.firstChild);

    function setSidebarCollapsed(collapsed) {
      topicLayout.classList.toggle('toc-collapsed', collapsed);
      hideBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      expandBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      try {
        window.localStorage.setItem(TOC_COLLAPSE_KEY, collapsed ? '1' : '0');
      } catch (e) {}
    }

    hideBtn.addEventListener('click', () => setSidebarCollapsed(true));
    expandBtn.addEventListener('click', () => setSidebarCollapsed(false));

    try {
      if (window.localStorage.getItem(TOC_COLLAPSE_KEY) === '1') {
        setSidebarCollapsed(true);
      }
    } catch (e) {}
  }

  // 2. Copy Code button
  document.querySelectorAll('.btn-copy-code').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrapper = btn.closest('.code-block-wrapper');
      const codeEl = wrapper ? wrapper.querySelector('pre code') : null;
      if (!codeEl) return;
      const text = codeEl.textContent;

      function showCopied() {
        const orig = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => {
          btn.textContent = orig;
        }, 1800);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(showCopied).catch(() => fallbackCopy(text, showCopied));
      } else {
        fallbackCopy(text, showCopied);
      }
    });
  });

  function fallbackCopy(text, onSuccess) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onSuccess();
    } catch (e) {
      // Ignore if copy is blocked
    }
    document.body.removeChild(ta);
  }

  // 3. Predict the Output widgets
  document.querySelectorAll('.btn-predict-reveal').forEach((btn) => {
    btn.addEventListener('click', () => {
      const widget = btn.closest('.predict-widget');
      const revealBox = widget ? widget.querySelector('.predict-reveal-box') : null;
      if (!revealBox) return;
      const shown = revealBox.classList.toggle('show');
      btn.setAttribute('aria-expanded', shown ? 'true' : 'false');
      btn.textContent = shown ? 'Hide Expected Output' : 'Reveal Expected Output';
    });
  });

  // 4. Your Task hint toggles
  document.querySelectorAll('.btn-toggle-hint').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.card-task');
      const hint = card ? card.querySelector('.task-hint-content') : null;
      if (!hint) return;
      const shown = hint.classList.toggle('show');
      btn.setAttribute('aria-expanded', shown ? 'true' : 'false');
      btn.textContent = shown ? 'Hide Hint' : 'Show Hint';
    });
  });

  // 5. Global Search Modal
  const searchInput = document.getElementById('global-search-input');
  const searchModal = document.getElementById('search-modal');
  const modalInput = document.getElementById('modal-search-input');
  const modalClose = document.getElementById('modal-search-close');
  const resultsList = document.getElementById('modal-search-results');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderResults(query) {
    if (!resultsList) return;
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      resultsList.innerHTML =
        '<li class="search-result-item" style="padding:0.85rem;color:#46586C;">Type a keyword to search across Topics 1-4 and the Glossary (for example: <code>printf</code>, <code>switch</code>, <code>pointer</code>, <code>volatile</code>, <code>hysteresis</code>).</li>';
      return;
    }
    if (typeof DJM_SEARCH_INDEX === 'undefined' || !Array.isArray(DJM_SEARCH_INDEX)) {
      resultsList.innerHTML = '<li class="search-result-item" style="padding:0.85rem;">Search index unavailable.</li>';
      return;
    }

    const matches = DJM_SEARCH_INDEX.filter((item) => {
      const hay = `${item.topic || ''} ${item.title || ''} ${item.snippet || ''} ${item.keywords || ''}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, 15);

    if (!matches.length) {
      resultsList.innerHTML = `<li class="search-result-item" style="padding:0.85rem;color:#46586C;">No results found for "<strong>${escapeHtml(q)}</strong>".</li>`;
      return;
    }

    resultsList.innerHTML = matches
      .map(
        (m) => `
        <li class="search-result-item">
          <a href="${escapeHtml(m.url)}">
            <div class="search-result-title">${m.topic ? `[${escapeHtml(m.topic)}] ` : ''}${escapeHtml(m.title)}</div>
            <div class="search-result-snippet">${escapeHtml(m.snippet)}</div>
          </a>
        </li>`
      )
      .join('');
  }

  function openModal(initial) {
    if (!searchModal) return;
    searchModal.classList.add('active');
    if (modalInput) {
      modalInput.value = initial || '';
      modalInput.focus();
      renderResults(modalInput.value);
    }
  }

  function closeModal() {
    if (!searchModal) return;
    searchModal.classList.remove('active');
  }

  if (searchInput) {
    searchInput.addEventListener('focus', () => openModal(searchInput.value));
    searchInput.addEventListener('input', () => openModal(searchInput.value));
  }
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (searchModal) {
    searchModal.addEventListener('click', (e) => {
      if (e.target === searchModal) closeModal();
    });
  }
  if (modalInput) {
    modalInput.addEventListener('input', (e) => renderResults(e.target.value));
  }
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : '';
    if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
      e.preventDefault();
      openModal('');
    } else if (e.key === 'Escape' && searchModal && searchModal.classList.contains('active')) {
      closeModal();
    }
  });

  // 6. Universal Fullscreen Figure Lightbox
  (function initFigureLightbox() {
    if (curPageName === 'login.html' || curPageName === 'interactive_slides.html') return;
    let lb = document.getElementById('djj-fig-lightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'djj-fig-lightbox';
      lb.className = 'fig-lightbox';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', 'Fullscreen Figure Viewer');
      lb.innerHTML = `
        <div class="fig-lightbox-bar">
          <div class="fig-lightbox-title" id="fig-lb-title">Figure Viewer</div>
          <div class="fig-lightbox-actions">
            <button type="button" class="fig-lb-btn" id="fig-lb-zoom-out" title="Zoom Out">➖ Zoom Out</button>
            <button type="button" class="fig-lb-btn" id="fig-lb-zoom-reset" title="Reset Zoom">100%</button>
            <button type="button" class="fig-lb-btn" id="fig-lb-zoom-in" title="Zoom In">➕ Zoom In</button>
            <button type="button" class="fig-lb-close" id="fig-lb-close" title="Close">✕ Close</button>
          </div>
        </div>
        <div class="fig-lightbox-viewport" id="fig-lb-viewport">
          <div class="fig-lightbox-stage" id="fig-lb-stage"></div>
        </div>
      `;
      document.body.appendChild(lb);
    }

    const titleEl = document.getElementById('fig-lb-title');
    const stageEl = document.getElementById('fig-lb-stage');
    const zoomResetBtn = document.getElementById('fig-lb-zoom-reset');
    let zoomLevel = 1;

    function applyZoom() {
      stageEl.style.transform = zoomLevel === 1 ? 'none' : `scale(${zoomLevel})`;
      if (zoomResetBtn) zoomResetBtn.textContent = Math.round(zoomLevel * 100) + '%';
    }

    function closeLightbox() {
      lb.classList.remove('open');
      stageEl.innerHTML = '';
      document.body.style.overflow = '';
    }

    function openLightbox(container) {
      const media = container.querySelector('svg, img');
      if (!media) return;
      const capEl = container.querySelector('.diagram-caption, figcaption');
      const ariaTitle = media.getAttribute('aria-label') || media.getAttribute('alt') || 'Technical Figure';
      const capText = capEl ? capEl.textContent.trim() : '';

      titleEl.textContent = capText || ariaTitle;
      stageEl.innerHTML = '';
      const cloned = media.cloneNode(true);
      if (cloned.tagName && cloned.tagName.toLowerCase() === 'svg') {
        cloned.removeAttribute('width');
        cloned.removeAttribute('height');
        cloned.style.maxWidth = '100%';
      }
      stageEl.appendChild(cloned);
      if (capText) {
        const capDiv = document.createElement('div');
        capDiv.className = 'fig-lightbox-caption';
        capDiv.textContent = capText;
        stageEl.appendChild(capDiv);
      }
      zoomLevel = 1;
      applyZoom();
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    }

    document.getElementById('fig-lb-close').addEventListener('click', closeLightbox);
    document.getElementById('fig-lb-zoom-in').addEventListener('click', () => { zoomLevel = Math.min(3, +(zoomLevel + 0.25).toFixed(2)); applyZoom(); });
    document.getElementById('fig-lb-zoom-out').addEventListener('click', () => { zoomLevel = Math.max(0.5, +(zoomLevel - 0.25).toFixed(2)); applyZoom(); });
    zoomResetBtn.addEventListener('click', () => { zoomLevel = 1; applyZoom(); });
    lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lb.classList.contains('open')) closeLightbox(); });

    function attachButtons() {
      const candidates = document.querySelectorAll('.diagram-frame, figure, .sel-svg-card, .fn-svg-card');
      candidates.forEach((el) => {
        if (el.closest('#djj-fig-lightbox')) return;
        if (!el.querySelector('svg, img')) return;
        if (el.querySelector(':scope > .fig-fs-btn')) return;
        el.classList.add('fig-fs-host');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fig-fs-btn';
        btn.setAttribute('aria-label', 'View figure in fullscreen');
        btn.title = 'Open figure in fullscreen';
        btn.textContent = '⛶ Fullscreen';
        btn.addEventListener('click', (ev) => { ev.stopPropagation(); openLightbox(el); });
        el.insertBefore(btn, el.firstChild);
      });
    }

    attachButtons();
    if (typeof MutationObserver !== 'undefined') {
      let tmr = null;
      const obs = new MutationObserver(() => { if (tmr) clearTimeout(tmr); tmr = setTimeout(attachButtons, 180); });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  })();

  // 7. Staff & Admin-Only Laser Pointer & Page Annotation Toolkit (Role-Gated)
  (function initPresenterAnnotator() {
    if (curPageName === 'login.html' || curPageName === 'interactive_slides.html') return;
    if (document.getElementById('djj-ann-dock')) return;
    if (!window.DJJAuth || typeof window.DJJAuth.isStaffOrAdmin !== 'function' || !window.DJJAuth.isStaffOrAdmin()) return;

    const annCanvas = document.createElement('canvas');
    annCanvas.id = 'djj-ann-canvas';
    annCanvas.className = 'djj-ann-canvas';
    annCanvas.setAttribute('aria-hidden', 'true');

    const laserCanvas = document.createElement('canvas');
    laserCanvas.id = 'djj-laser-canvas';
    laserCanvas.className = 'djj-laser-canvas';
    laserCanvas.setAttribute('aria-hidden', 'true');

    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'djj-ann-fab';
    fab.className = 'djj-ann-fab';
    fab.title = 'Open Laser Pointer & Annotate Toolkit (L=Laser, P=Pen, H=Highlight, E=Eraser, Esc=Cursor)';
    fab.innerHTML = '<span class="djj-ann-fab-dot"></span><span>Laser / Annotate</span>';

    const COLORS = [
      { hex: '#EF4444', name: 'Red' },
      { hex: '#2563EB', name: 'Blue' },
      { hex: '#16A34A', name: 'Green' },
      { hex: '#F59E0B', name: 'Amber' },
      { hex: '#0F172A', name: 'Dark Navy' }
    ];
    const SIZES = [
      { label: 'S', pen: 2.5, hl: 16 },
      { label: 'M', pen: 4.5, hl: 24 },
      { label: 'L', pen: 7.5, hl: 34 }
    ];

    const dock = document.createElement('div');
    dock.id = 'djj-ann-dock';
    dock.className = 'djj-ann-dock';
    dock.setAttribute('role', 'toolbar');
    dock.setAttribute('aria-label', 'Presenter Laser Pointer and Page Annotation Toolbar');
    dock.innerHTML = `
      <button type="button" class="djj-ann-btn active" data-tool="cursor" title="Normal Cursor / Scroll (Esc)">🖱️ Cursor</button>
      <button type="button" class="djj-ann-btn" data-tool="laser" title="Laser Pointer with Trail (L)">🔴 Laser</button>
      <button type="button" class="djj-ann-btn" data-tool="pen" title="Freehand Pen (P)">✏️ Pen</button>
      <button type="button" class="djj-ann-btn" data-tool="highlighter" title="Highlighter (H)">🖍️ Highlight</button>
      <button type="button" class="djj-ann-btn" data-tool="eraser" title="Stroke Eraser (E)">🧹 Eraser</button>
      <span class="djj-ann-sep"></span>
      <div class="djj-ann-colors">
        ${COLORS.map((c, idx) => `<button type="button" class="djj-ann-swatch${idx === 0 ? ' active' : ''}" data-color="${c.hex}" title="${c.name}" style="background:${c.hex};"></button>`).join('')}
      </div>
      <button type="button" class="djj-ann-btn" id="djj-ann-size" title="Cycle Stroke Width (S / M / L)">Size: M</button>
      <span class="djj-ann-sep"></span>
      <button type="button" class="djj-ann-btn" id="djj-ann-undo" title="Undo Last Stroke (Ctrl+Z)">↩️ Undo</button>
      <button type="button" class="djj-ann-btn" id="djj-ann-vis" title="Hide or Show Drawings">👁️ Hide</button>
      <button type="button" class="djj-ann-btn danger" id="djj-ann-clear" title="Clear All Drawings">🗑️ Clear</button>
      <span class="djj-ann-sep"></span>
      <button type="button" class="djj-ann-btn" id="djj-ann-live" title="Broadcast cursor, laser, annotations and scrolling to students in real time">📡 Go Live</button>
      <button type="button" class="djj-ann-btn" id="djj-ann-live-link" title="Copy the student join link for this live room" style="display:none;">🔗 Student Link</button>
      <button type="button" class="djj-ann-btn" id="djj-ann-collapse" title="Collapse Toolbar">✕</button>
    `;

    document.body.appendChild(annCanvas);
    document.body.appendChild(laserCanvas);
    document.body.appendChild(fab);
    document.body.appendChild(dock);

    const annCtx = annCanvas.getContext('2d');
    const laserCtx = laserCanvas.getContext('2d');

    let tool = 'cursor';
    let color = COLORS[0].hex;
    let sizeIdx = 1;
    let inkVisible = true;
    let strokes = [];
    let activeStroke = null;
    let isPointerDown = false;
    let scrollRaf = null;
    let laserActivePos = null;
    let laserTrail = [];
    let laserRipples = [];
    let laserRaf = null;

    function resizeCanvases() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      [annCanvas, laserCanvas].forEach((c) => {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        c.style.width = w + 'px';
        c.style.height = h + 'px';
      });
      annCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      laserCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redrawAnnotations();
    }

    function drawSingleStroke(ctx, s, sx, sy) {
      const pts = s.points;
      if (!pts || pts.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.globalAlpha = s.alpha;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x - sx, pts[0].y - sy, s.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x - sx, pts[0].y - sy);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2 - sx;
        const my = (pts[i].y + pts[i + 1].y) / 2 - sy;
        ctx.quadraticCurveTo(pts[i].x - sx, pts[i].y - sy, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x - sx, last.y - sy);
      ctx.stroke();
      ctx.restore();
    }

    function redrawAnnotations() {
      annCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (!inkVisible) return;
      const sx = window.scrollX || window.pageXOffset || 0;
      const sy = window.scrollY || window.pageYOffset || 0;
      for (let i = 0; i < strokes.length; i++) drawSingleStroke(annCtx, strokes[i], sx, sy);
      if (activeStroke) drawSingleStroke(annCtx, activeStroke, sx, sy);
    }

    function eraseNear(pageX, pageY) {
      const rSq = 256;
      let removed = false;
      strokes = strokes.filter((s) => {
        for (let i = 0; i < s.points.length; i++) {
          const dx = s.points[i].x - pageX;
          const dy = s.points[i].y - pageY;
          if (dx * dx + dy * dy <= rSq) { removed = true; return false; }
        }
        return true;
      });
      if (removed) redrawAnnotations();
      return removed;
    }

    function renderLaserFrame() {
      const now = performance.now();
      laserCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      laserTrail = laserTrail.filter((p) => now - p.t < 320);
      laserRipples = laserRipples.filter((r) => now - r.t < 420);

      for (let i = 1; i < laserTrail.length; i++) {
        const p0 = laserTrail[i - 1], p1 = laserTrail[i];
        const age = 1 - (now - p1.t) / 320;
        laserCtx.save();
        laserCtx.strokeStyle = `rgba(239, 68, 68, ${(age * 0.72).toFixed(3)})`;
        laserCtx.lineWidth = Math.max(1.5, age * 7);
        laserCtx.lineCap = 'round';
        laserCtx.beginPath();
        laserCtx.moveTo(p0.x, p0.y);
        laserCtx.lineTo(p1.x, p1.y);
        laserCtx.stroke();
        laserCtx.restore();
      }
      for (let i = 0; i < laserRipples.length; i++) {
        const r = laserRipples[i], prog = (now - r.t) / 420;
        laserCtx.save();
        laserCtx.strokeStyle = `rgba(239, 68, 68, ${((1 - prog) * 0.85).toFixed(3)})`;
        laserCtx.lineWidth = 2.5;
        laserCtx.beginPath();
        laserCtx.arc(r.x, r.y, 10 + prog * 28, 0, Math.PI * 2);
        laserCtx.stroke();
        laserCtx.restore();
      }
      if (tool === 'laser' && laserActivePos) {
        const { x, y } = laserActivePos;
        const grad = laserCtx.createRadialGradient(x, y, 2, x, y, 18);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.28, 'rgba(239, 68, 68, 0.95)');
        grad.addColorStop(0.65, 'rgba(239, 68, 68, 0.35)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        laserCtx.fillStyle = grad;
        laserCtx.beginPath();
        laserCtx.arc(x, y, 18, 0, Math.PI * 2);
        laserCtx.fill();
      }
      if (tool === 'laser' || laserTrail.length > 0 || laserRipples.length > 0) {
        laserRaf = requestAnimationFrame(renderLaserFrame);
      } else {
        laserRaf = null;
      }
    }

    function ensureLaserLoop() { if (!laserRaf) laserRaf = requestAnimationFrame(renderLaserFrame); }

    function setTool(nextTool) {
      tool = nextTool;
      isPointerDown = false;
      activeStroke = null;
      annCanvas.classList.toggle('drawing-active', tool === 'pen' || tool === 'highlighter');
      annCanvas.classList.toggle('eraser-active', tool === 'eraser');
      document.body.classList.toggle('djj-laser-on', tool === 'laser');
      fab.classList.toggle('has-active-tool', tool !== 'cursor');
      dock.querySelectorAll('[data-tool]').forEach((btn) => {
        const t = btn.getAttribute('data-tool');
        btn.classList.remove('active', 'active-laser', 'active-hl');
        if (t === tool) {
          if (t === 'laser') btn.classList.add('active-laser');
          else if (t === 'highlighter') btn.classList.add('active-hl');
          else btn.classList.add('active');
        }
      });
      if (tool === 'laser') ensureLaserLoop();
      else laserActivePos = null;
      if (tool === 'cursor' && window.DJJLivePage) window.DJJLivePage.pointerHide();
    }

    function openDock() { dock.classList.add('open'); fab.style.display = 'none'; }
    function closeDock() { dock.classList.remove('open'); fab.style.display = 'inline-flex'; }

    fab.addEventListener('click', openDock);
    dock.querySelector('#djj-ann-collapse').addEventListener('click', closeDock);
    dock.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-tool');
        setTool(t === tool && t !== 'cursor' ? 'cursor' : t);
      });
    });
    dock.querySelectorAll('.djj-ann-swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        color = sw.getAttribute('data-color');
        dock.querySelectorAll('.djj-ann-swatch').forEach((b) => b.classList.remove('active'));
        sw.classList.add('active');
        if (tool === 'cursor' || tool === 'eraser') setTool('pen');
      });
    });
    const sizeBtn = dock.querySelector('#djj-ann-size');
    sizeBtn.addEventListener('click', () => { sizeIdx = (sizeIdx + 1) % SIZES.length; sizeBtn.textContent = 'Size: ' + SIZES[sizeIdx].label; });
    // Live Page Sync bridge (assets/js/live-page-sync.js loads asynchronously)
    function live(method, ...args) {
      const api = window.DJJLivePage;
      if (api && typeof api[method] === 'function') return api[method](...args);
      return undefined;
    }
    function notifyStrokes() { live('strokesChanged', inkVisible); }
    function bindLiveSource() { live('registerStrokeSource', () => strokes); }
    bindLiveSource();
    window.addEventListener('load', bindLiveSource);
    setTimeout(bindLiveSource, 1500);
    dock.querySelector('#djj-ann-live').addEventListener('click', () => { bindLiveSource(); live('toggleBroadcast'); });
    dock.querySelector('#djj-ann-live-link').addEventListener('click', () => live('copyStudentLink'));

    dock.querySelector('#djj-ann-undo').addEventListener('click', () => { if (strokes.length) { strokes.pop(); redrawAnnotations(); notifyStrokes(); } });
    const visBtn = dock.querySelector('#djj-ann-vis');
    visBtn.addEventListener('click', () => { inkVisible = !inkVisible; visBtn.textContent = inkVisible ? '👁️ Hide' : '👁️ Show'; redrawAnnotations(); notifyStrokes(); });
    dock.querySelector('#djj-ann-clear').addEventListener('click', () => { strokes = []; activeStroke = null; redrawAnnotations(); notifyStrokes(); });

    annCanvas.addEventListener('pointerdown', (e) => {
      if (tool !== 'pen' && tool !== 'highlighter' && tool !== 'eraser') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerDown = true;
      annCanvas.setPointerCapture(e.pointerId);
      const px = e.clientX + (window.scrollX || 0);
      const py = e.clientY + (window.scrollY || 0);
      if (tool === 'eraser') { if (eraseNear(px, py)) notifyStrokes(); return; }
      const wasHidden = !inkVisible;
      if (!inkVisible) { inkVisible = true; visBtn.textContent = '👁️ Hide'; }
      const cfg = SIZES[sizeIdx];
      activeStroke = { type: tool, color, width: tool === 'highlighter' ? cfg.hl : cfg.pen, alpha: tool === 'highlighter' ? 0.32 : 0.95, points: [{ x: px, y: py }] };
      activeStroke._liveAnchor = live('anchorFor', e.clientX, e.clientY) || '/';
      redrawAnnotations();
      if (wasHidden) notifyStrokes();
      live('ink', activeStroke);
    });
    annCanvas.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const px = e.clientX + (window.scrollX || 0);
      const py = e.clientY + (window.scrollY || 0);
      if (tool === 'eraser') { if (eraseNear(px, py)) notifyStrokes(); return; }
      if (!activeStroke) return;
      const last = activeStroke.points[activeStroke.points.length - 1];
      if ((px - last.x) * (px - last.x) + (py - last.y) * (py - last.y) >= 4) {
        activeStroke.points.push({ x: px, y: py });
        redrawAnnotations();
        live('ink', activeStroke);
      }
    });
    function finishStroke() {
      if (!isPointerDown) return;
      isPointerDown = false;
      if (activeStroke) { strokes.push(activeStroke); activeStroke = null; redrawAnnotations(); notifyStrokes(); }
    }
    annCanvas.addEventListener('pointerup', finishStroke);
    annCanvas.addEventListener('pointercancel', finishStroke);

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || tool !== 'cursor') live('pointer', e.clientX, e.clientY, tool);
      if (tool !== 'laser') return;
      laserActivePos = { x: e.clientX, y: e.clientY };
      laserTrail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      ensureLaserLoop();
    }, { passive: true });
    window.addEventListener('pointerdown', (e) => {
      if (tool !== 'laser') return;
      if (e.target.closest('#djj-ann-dock') || e.target.closest('#djj-ann-fab')) return;
      laserRipples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      ensureLaserLoop();
      live('pointerClick', e.clientX, e.clientY, 'laser');
    }, { passive: true });
    window.addEventListener('scroll', () => {
      if (strokes.length === 0 && !activeStroke) return;
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = null; redrawAnnotations(); });
    }, { passive: true });
    window.addEventListener('resize', resizeCanvases);

    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (document.activeElement && document.activeElement.isContentEditable)) return;
      if (searchModal && searchModal.classList.contains('active')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && strokes.length > 0 && dock.classList.contains('open')) {
        e.preventDefault(); strokes.pop(); redrawAnnotations(); if (window.DJJLivePage) window.DJJLivePage.strokesChanged(inkVisible); return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'l') { openDock(); setTool(tool === 'laser' ? 'cursor' : 'laser'); }
      else if (k === 'p') { openDock(); setTool(tool === 'pen' ? 'cursor' : 'pen'); }
      else if (k === 'h') { openDock(); setTool(tool === 'highlighter' ? 'cursor' : 'highlighter'); }
      else if (k === 'e') { openDock(); setTool(tool === 'eraser' ? 'cursor' : 'eraser'); }
      else if (k === 'escape' && tool !== 'cursor') { setTool('cursor'); }
    });

    resizeCanvases();
  })();

  // Seamless auto-height for embedded Interactive Teaching Simulator iframes (no inner scrollbar)
  window.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== 'DJM50272_SIM_HEIGHT') return;
    const nextHeight = Number(e.data.height);
    if (!Number.isFinite(nextHeight) || nextHeight < 200) return;
    document.querySelectorAll('iframe[src*="pid_simulator.html"]').forEach((frame) => {
      if (frame.contentWindow === e.source) {
        frame.style.height = (nextHeight + 4) + 'px';
      }
    });
  });
});

