/**
 * DJM50272 - Control Systems ILC | Zero-Flash Access Gate & Session Bar
 * - Immediately hides page content before paint until authenticated
 * - Redirects unauthenticated visitors to login.html?next=<current_page_and_query>
 * - Enforces admin/staff role strictly on lecturer_dashboard.html
 * - Renders authenticated user status bar with role badge & Staff Dashboard link
 * - Idle auto-logout: signs the user out after N minutes of inactivity (default 30,
 *   admin-adjustable 5-1440 via Code.gs get_settings / admin_set_idle_timeout).
 *   last_active lives in localStorage, so activity in any open tab counts.
 * - Server calls go through api-client.js (window.DJJApi); this file adds only the login rules.
 * - Closing the browser logs the user out (session-cookie marker, shared across open tabs).
 */
(function () {
  const STORAGE_KEY = 'DJM50272_auth_session_v1';
  const cfg = window.DJJ_AUTH_CONFIG || {};
  // A cached older page may not load api-client.js yet: keep the access gate working and ask for a refresh.
  const needRefresh = async () => ({ ok: false, error: 'Please refresh this page (Ctrl+F5) to load the latest version.' });
  const api = window.DJJApi || { getUrl: () => '', setUrl: () => '', get: needRefresh, post: needRefresh };
  const SESSION_MS = (cfg.SESSION_HOURS || 12) * 60 * 60 * 1000;
  const LAST_ACTIVE_KEY = 'DJM50272_last_active';
  const IDLE_MIN_KEY = 'DJM50272_idle_logout_min';
  const IDLE_FETCHED_KEY = 'DJM50272_idle_logout_fetched_at';
  const IDLE_DEFAULT_MIN = 30;
  const IDLE_MIN_LIMIT = 5;
  const IDLE_MAX_LIMIT = 1440;
  const ACTIVITY_THROTTLE_MS = 15 * 1000;
  const IDLE_CHECK_MS = 30 * 1000;
  const SETTINGS_REFRESH_MS = 10 * 60 * 1000;

  function clampIdleMinutes(v) {
    const n = Math.round(Number(v));
    if (!isFinite(n) || n < IDLE_MIN_LIMIT || n > IDLE_MAX_LIMIT) return null;
    return n;
  }

  function getIdleMinutes() {
    try {
      const n = clampIdleMinutes(window.localStorage.getItem(IDLE_MIN_KEY));
      if (n) return n;
    } catch (e) {}
    return IDLE_DEFAULT_MIN;
  }

  function setIdleMinutes(min) {
    const n = clampIdleMinutes(min);
    if (!n) return getIdleMinutes();
    try { window.localStorage.setItem(IDLE_MIN_KEY, String(n)); } catch (e) {}
    return n;
  }

  function getLastActive() {
    try {
      const v = Number(window.localStorage.getItem(LAST_ACTIVE_KEY));
      return isFinite(v) && v > 0 ? v : 0;
    } catch (e) { return 0; }
  }

  function touchActivity() {
    try { window.localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch (e) {}
  }

  function isIdleExpired() {
    const last = getLastActive();
    return last > 0 && (Date.now() - last) > getIdleMinutes() * 60 * 1000;
  }

  // Helpers exposed globally for login.html, lecturer_dashboard.html, interactive_slides.html, tracker.js
  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Browser-session marker: a cookie with no Expires/Max-Age is shared by all open tabs
  // and deleted by the browser when it is closed, so reopening the browser forces a new login.
  const BROWSER_SESSION_COOKIE = 'DJM50272_browser_session';
  const cookieSupported = /^https?:$/.test(window.location.protocol);

  // If cookies are blocked (e.g. third-party iframe in Google Sites), fall back to the
  // 12-hour session + idle auto-logout so embedded pages keep working.
  const COOKIE_BLOCKED_KEY = 'DJM50272_session_cookie_blocked';
  const cookieAttrs = window.location.protocol === 'https:' ? '; path=/; SameSite=None; Secure' : '; path=/; SameSite=Lax';

  function readBrowserSessionMarker() {
    return document.cookie.split(';').some(c => c.trim() === BROWSER_SESSION_COOKIE + '=1');
  }

  function setBrowserSessionMarker() {
    if (!cookieSupported) return;
    try {
      document.cookie = BROWSER_SESSION_COOKIE + '=1' + cookieAttrs;
      if (readBrowserSessionMarker()) window.localStorage.removeItem(COOKIE_BLOCKED_KEY);
      else window.localStorage.setItem(COOKIE_BLOCKED_KEY, '1');
    } catch (e) {}
  }

  function clearBrowserSessionMarker() {
    if (!cookieSupported) return;
    try { document.cookie = BROWSER_SESSION_COOKIE + '=; Max-Age=0' + cookieAttrs; } catch (e) {}
  }

  function hasBrowserSessionMarker() {
    if (!cookieSupported) return true;
    try {
      if (window.localStorage.getItem(COOKIE_BLOCKED_KEY) === '1') return true;
      return readBrowserSessionMarker();
    } catch (e) { return true; }
  }

  function loadSession() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.user || !obj.expiresAt || Date.now() > obj.expiresAt || !hasBrowserSessionMarker()) {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(LAST_ACTIVE_KEY);
        return null;
      }
      return obj;
    } catch (e) {
      return null;
    }
  }

  function saveSession(user, token) {
    const obj = { user, token, expiresAt: Date.now() + SESSION_MS };
    window.DJJ_AUTH_USER = user;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(obj)); } catch (e) {}
    setBrowserSessionMarker();
    touchActivity();
    return obj;
  }

  function clearSession() {
    window.DJJ_AUTH_USER = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LAST_ACTIVE_KEY);
    } catch (e) {}
    clearBrowserSessionMarker();
  }

  // Fetch the admin-configured idle period (public GET ?action=get_settings), at most every 10 min
  async function refreshIdleSettings(force) {
    try {
      const last = Number(window.localStorage.getItem(IDLE_FETCHED_KEY)) || 0;
      if (!force && Date.now() - last < SETTINGS_REFRESH_MS) return getIdleMinutes();
      window.localStorage.setItem(IDLE_FETCHED_KEY, String(Date.now()));
    } catch (e) {}
    try {
      const r = await api.get({ action: 'get_settings' });
      if (r && r.ok && clampIdleMinutes(r.idle_logout_min)) return setIdleMinutes(r.idle_logout_min);
    } catch (e) {}
    return getIdleMinutes();
  }

  function hasStaffAccess(user) {
    const r = String((user && user.role) || '').toLowerCase();
    return r.includes('admin') || r.includes('staff');
  }

  function isStaffOrAdmin(user) {
    const u = user || (loadSession() && loadSession().user);
    return hasStaffAccess(u);
  }

  function isStudentSessionExpired(user) {
    if (!user || hasStaffAccess(user)) return false;
    const endDate = String(user.session_end_date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return false;
    const now = new Date();
    const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    return today > endDate;
  }

  // Offline login ONLY for Admin/Staff verified via precomputed SHA-256 hashes. It unlocks the
  // pages, not the data: the server rejects this token on every request.
  async function offlineAdminLogin(payload) {
    const id = String(payload.email || payload.identifier || '').trim().toLowerCase();
    const idHashes = Array.isArray(cfg.ADMIN_ID_SHA256) ? cfg.ADMIN_ID_SHA256 : [];
    if (!id || !cfg.ADMIN_SHA256 || !(window.crypto && crypto.subtle)) return null;
    if (!idHashes.includes(await sha256Hex(id))) return null;
    if (await sha256Hex(payload.password || '') !== cfg.ADMIN_SHA256) return null;
    const reqRole = String(payload.requested_role || 'admin,staff').toLowerCase();
    return {
      ok: true,
      token: 'offline_sha256_admin',
      user: {
        email: id.includes('@') ? id : '',
        role: reqRole === 'staff' ? 'staff' : 'admin,staff',
        name: 'Administrator (offline)',
        matric: id.includes('@') ? '' : id.toUpperCase(),
        student_class: 'JKM PMM'
      }
    };
  }

  // Lecturer/staff codes are resolved by the server (Users sheet, matric column), so no
  // ID-to-email mapping is kept in this public file.
  async function apiCall(payload) {
    const r = await api.post(payload);
    if (r.offline && payload.action === 'login') return (await offlineAdminLogin(payload)) || r;
    return r;
  }

  window.DJJAuth = {
    loadSession,
    saveSession,
    clearSession,
    hasStaffAccess,
    isStaffOrAdmin,
    isStudentSessionExpired,
    getApiUrl: api.getUrl,
    setApiUrl: api.setUrl,
    apiGet: api.get,
    apiCall,
    sha256Hex,
    getIdleMinutes,
    setIdleMinutes,
    touchActivity,
    isIdleExpired,
    refreshIdleSettings
  };

  // Skip auto-lock on login.html itself or inside Streamlit srcdoc iframe
  const fileName = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (fileName === 'login.html' || window.location.protocol === 'about:' || window.location.href.startsWith('about:srcdoc')) {
    return;
  }

  // Zero-flash pre-paint lock
  const lockStyle = document.createElement('style');
  lockStyle.id = 'djj-auth-lock-style';
  lockStyle.textContent = `
    html.djj-locked body { display: none !important; }
    .djj-user-bar {
      background: #0B1B2D; color: #E2E8F0; font-size: 0.84rem;
      padding: 6px 14px; display: flex; align-items: center;
      justify-content: space-between; gap: 8px; flex-wrap: wrap;
      border-bottom: 1px solid rgba(225, 171, 55, 0.35);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .djj-role-pill {
      display: inline-block; padding: 2px 8px; border-radius: 999px;
      font-size: 0.74rem; font-weight: 700; margin-left: 6px; text-transform: uppercase;
    }
    .djj-role-admin { background: #E1AB37; color: #14304E; }
    .djj-role-staff { background: #38BDF8; color: #0F172A; }
    .djj-role-student { background: #1E69AA; color: #FFFFFF; }
    .djj-bar-btn {
      background: rgba(255,255,255,0.12); color: #FFFFFF; border: 1px solid rgba(255,255,255,0.28);
      padding: 4px 10px; border-radius: 5px; font-size: 0.8rem; font-weight: 600;
      cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;
    }
    .djj-bar-btn:hover { background: rgba(255,255,255,0.24); color: #FFFFFF; }
    .djj-bar-btn-gold { background: #E1AB37; color: #14304E; border-color: #E1AB37; }
    .djj-bar-btn-gold:hover { background: #F0BC4D; color: #14304E; }
  `;
  document.head.appendChild(lockStyle);

  const nextUrl = fileName + window.location.search + window.location.hash;
  const session = loadSession();
  if (!session) {
    document.documentElement.classList.add('djj-locked');
    window.location.replace('login.html?next=' + encodeURIComponent(nextUrl));
    return;
  }

  // Idle auto-logout check before paint
  function idleLogout() {
    clearSession();
    document.documentElement.classList.add('djj-locked');
    window.location.replace('login.html?timeout=1&next=' + encodeURIComponent(nextUrl));
  }
  if (!getLastActive()) {
    touchActivity();
  } else if (isIdleExpired()) {
    idleLogout();
    return;
  }

  // While the page is open: record activity (throttled) and check expiry every 30 s
  let lastTouch = 0;
  function onActivity() {
    const now = Date.now();
    if (now - lastTouch < ACTIVITY_THROTTLE_MS) return;
    if (isIdleExpired()) { idleLogout(); return; }
    lastTouch = now;
    touchActivity();
  }
  ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach(evt => {
    window.addEventListener(evt, onActivity, { passive: true, capture: true });
  });
  const idleTimer = setInterval(() => {
    if (!loadSession()) {
      // Logged out in another tab
      clearInterval(idleTimer);
      document.documentElement.classList.add('djj-locked');
      window.location.replace('login.html?next=' + encodeURIComponent(nextUrl));
      return;
    }
    if (isIdleExpired()) { clearInterval(idleTimer); idleLogout(); return; }
    refreshIdleSettings(false);
  }, IDLE_CHECK_MS);
  refreshIdleSettings(false);

  // Strictly block students whose Academic Session batch has expired
  if (isStudentSessionExpired(session.user)) {
    clearSession();
    document.documentElement.classList.add('djj-locked');
    window.location.replace('login.html?expired=1');
    return;
  }

  // Strictly block students from lecturer_dashboard.html and student_analytics.html before paint
  if ((fileName === 'lecturer_dashboard.html' || fileName === 'student_analytics.html') && !hasStaffAccess(session.user)) {
    document.documentElement.classList.add('djj-locked');
    window.location.replace('index.html');
    return;
  }

  window.DJJ_AUTH_USER = session.user;

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.body || document.getElementById('djj-user-bar')) return;
    const u = session.user;
    const r = String(u.role || 'student').toLowerCase();
    const isAdmin = r.includes('admin');
    const isStaff = r.includes('staff');
    const badgeCls = isAdmin ? 'djj-role-admin' : (isStaff ? 'djj-role-staff' : 'djj-role-student');
    const badgeTxt = isAdmin ? 'ADMIN' : (isStaff ? 'STAFF' : 'STUDENT');
    const escapeHtml = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const displayName = escapeHtml(u.name || (isAdmin ? 'Administrator' : (isStaff ? 'Staff' : 'Student')));

    const bar = document.createElement('div');
    bar.id = 'djj-user-bar';
    bar.className = 'djj-user-bar';
    bar.innerHTML = `
      <div>
        <span>👤 <strong>${displayName}</strong></span>
        <span class="djj-role-pill ${badgeCls}">${badgeTxt}</span>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
        <a href="my_achievements.html" class="djj-bar-btn">🏅 My Progress</a>
        ${(isAdmin || isStaff) ? '<a href="student_analytics.html" class="djj-bar-btn">📈 Student Analytics</a><a href="lecturer_dashboard.html" class="djj-bar-btn djj-bar-btn-gold">📊 Staff Dashboard</a>' : ''}
        <button type="button" class="djj-bar-btn" id="djj-logout-btn">🚪 Logout</button>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById('djj-logout-btn').addEventListener('click', () => {
      clearSession();
      window.location.replace('login.html');
    });
  });
})();
