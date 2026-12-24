/**
 * DJM50272 - Control Systems ILC | API Client (the only link from the site to the server)
 * - Every call to the Apps Script Web App (google-sheets/Code.gs) goes through this file.
 *   Pages, auth.js and tracker.js never call fetch() on the server themselves.
 * - Knows only the address and the request format. Login rules live in auth.js and Code.gs.
 */
(function () {
  const API_URL_KEY = 'DJM50272_api_url_v1';
  const WEB_APP_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^\/]+\/|macros\/)s\//i;

  function defaultUrl() {
    return String((window.DJJ_AUTH_CONFIG || {}).AUTH_API_URL || '').trim();
  }

  function getUrl() {
    try {
      const saved = window.localStorage.getItem(API_URL_KEY);
      if (saved && WEB_APP_RE.test(saved.trim())) return saved.trim();
    } catch (e) {}
    return defaultUrl();
  }

  function setUrl(url) {
    const clean = String(url || '').trim();
    try {
      if (clean) window.localStorage.setItem(API_URL_KEY, clean);
      else window.localStorage.removeItem(API_URL_KEY);
    } catch (e) {}
    return clean || defaultUrl();
  }

  // Auto-sync ?api=<WEB_APP_URL> from invite links into localStorage
  try {
    const pApi = new URLSearchParams(window.location.search).get('api');
    if (pApi && WEB_APP_RE.test(pApi.trim())) setUrl(pApi);
  } catch (e) {}

  // Always resolves to the server's JSON. On a connection problem: { ok: false, offline: true, error }.
  async function request(url, options) {
    if (!url) return { ok: false, error: 'Auth API URL not configured.' };
    try {
      const res = await fetch(url, options);
      return JSON.parse(await res.text());
    } catch (err) {
      return { ok: false, offline: true, error: 'Connection error: ' + err.message };
    }
  }

  function get(params) {
    const url = getUrl();
    const qs = new URLSearchParams(params || {}).toString();
    return request(url && url + (url.includes('?') ? '&' : '?') + qs, { method: 'GET' });
  }

  // options.keepalive lets the request finish while the page is closing
  function post(payload, options) {
    return request(getUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      keepalive: !!(options && options.keepalive),
      body: JSON.stringify(payload)
    });
  }

  window.DJJApi = { getUrl, setUrl, get, post };
})();
