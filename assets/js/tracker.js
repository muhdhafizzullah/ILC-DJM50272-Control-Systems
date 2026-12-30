/**
 * Guided Progress Tracker & Self-Directed Learning Cloud Logger for DJM50272 - Control Systems ILC
 * - Enforces sequential section-by-section completion (must complete previous section first)
 * - Scopes localStorage progress per authenticated student (safe for shared lab PCs)
 * - Tracks active study/revision time on page (pauses when tab is hidden)
 * - Automatically logs self-directed learning progress & quiz/paper-work scores to Google Sheets (Rekod_Kemajuan_Kuiz)
 * - Saves tick-box progress to the server (Code.gs Progress_State) and restores it after login,
 *   so progress resumes on any PC/browser. Quiz answers (and whether they were checked) are kept the same way. Older progress is rebuilt from the Self-Study log.
 */

const DJMTracker = (function () {
  const BASE_STORAGE_KEY = 'DJM50272_progress_v2027_e1';
  let memoryStore = {};
  let storageAvailable = true;
  const topicTotalsCache = { 1: 3, 2: 6, 3: 3, 4: 3 };

  function getUserStorageKey() {
    try {
      const sess = window.DJJAuth ? window.DJJAuth.loadSession() : null;
      const uid = sess && sess.user && (sess.user.email || sess.user.matric);
      if (uid) return BASE_STORAGE_KEY + '::' + String(uid).trim().toLowerCase();
    } catch (e) {}
    return BASE_STORAGE_KEY;
  }

  function loadAll() {
    const key = getUserStorageKey();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(key) || window.localStorage.getItem(BASE_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      }
    } catch (e) {
      storageAvailable = false;
    }
    return memoryStore;
  }

  function saveAll(data) {
    const key = getUserStorageKey();
    memoryStore = data;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(data));
      }
    } catch (e) {
      storageAvailable = false;
    }
  }

  function isSectionDone(topicId, sectionId) {
    const all = loadAll();
    const key = 't' + topicId;
    return !!(all[key] && all[key][sectionId]);
  }

  function setSectionDone(topicId, sectionId, done) {
    const all = loadAll();
    const key = 't' + topicId;
    if (!all[key] || typeof all[key] !== 'object') all[key] = {};
    all[key][sectionId] = !!done;
    if (!done && all._c && all._c[topicId]) delete all._c[topicId];
    saveAll(all);
    schedulePush();
  }

  function getTopicPercent(topicId, totalSections) {
    const total = totalSections || topicTotalsCache[topicId] || 0;
    if (!total || total <= 0) return 0;
    const all = loadAll();
    const map = all['t' + topicId] || {};
    let count = 0;
    Object.keys(map).forEach((k) => {
      if (map[k]) count++;
    });
    const restored = (all._c && Number(all._c[topicId])) || 0;
    count = Math.max(count, restored);
    return Math.min(100, Math.round((count / total) * 100));
  }

  function getToken() {
    const sess = window.DJJAuth ? window.DJJAuth.loadSession() : null;
    return (sess && sess.token) || '';
  }

  function formatDuration(sec) {
    const s = Math.max(1, Math.round(sec || 0));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  }

  async function logRecord(activity, topicId, scoreStr, detail, explicitPct) {
    try {
      const token = getToken();
      if (!token || !window.DJJApi) return { ok: false };
      const pct = typeof explicitPct === 'number'
        ? explicitPct
        : getTopicPercent(topicId, topicTotalsCache[topicId]);
      const progressLabel = activity === 'Self-Study Progress'
        ? `${pct}% (Self-Study)`
        : `${pct}% (${activity || 'Quiz'})`;
      return await window.DJJApi.post({
        action: 'log_progress',
        token,
        activity: String(activity || 'Quiz'),
        topic: 'Topic ' + topicId,
        progress: progressLabel,
        score: String(scoreStr || ''),
        detail: String(detail || '')
      });
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  // ---- Server-side progress (resume after login on any device) ----
  let pushTimer = null;
  let pendingPush = false;
  let serverSyncPromise = null;

  const QUIZ_KEY_RE = /^q_[a-z0-9-]{1,40}_\d{1,2}$/;

  function cleanQuiz(q) {
    if (!q || typeof q !== 'object') return null;
    const answers = {};
    Object.keys(q.answers || {}).slice(0, 50).forEach((n) => {
      const v = Number(q.answers[n]);
      if (/^\d{1,2}$/.test(n) && Number.isInteger(v) && v >= 0 && v < 20) answers[n] = v;
    });
    return { answers, submitted: q.submitted === true };
  }

  function progressOnly(all) {
    const out = {};
    Object.keys(all || {}).forEach((k) => {
      if (QUIZ_KEY_RE.test(k)) {
        const q = cleanQuiz(all[k]);
        if (q) out[k] = q;
        return;
      }
      if (!/^t\d{1,2}$/.test(k) || !all[k] || typeof all[k] !== 'object') return;
      out[k] = {};
      Object.keys(all[k]).forEach((sec) => {
        if (all[k][sec] === true) out[k][sec] = true;
      });
    });
    return out;
  }

  function sameProgress(a, b) {
    const norm = (o) => JSON.stringify(Object.keys(o).sort().map((k) =>
      QUIZ_KEY_RE.test(k) ? [k, JSON.stringify(Object.keys(o[k].answers).sort().map((n) => [n, o[k].answers[n]])), o[k].submitted] : [k, Object.keys(o[k]).sort()]
    ));
    return norm(a) === norm(b);
  }

  // ---- Quiz answers (kept per page + quiz, restored when the topic is reopened) ----
  function quizKey(topicId) {
    let page = 'page';
    try {
      page = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase().replace(/\.html?$/, '').replace(/[^a-z0-9-]/g, '-').slice(0, 40) || 'page';
    } catch (e) {}
    return 'q_' + page + '_' + String(topicId).replace(/\D/g, '').slice(0, 2);
  }

  function getQuizState(topicId) {
    return cleanQuiz(loadAll()[quizKey(topicId)]);
  }

  // True when a quiz on the given page (e.g. 'topic1') has been checked
  function isQuizSubmitted(pageSlug) {
    const all = loadAll();
    return Object.keys(all).some((k) => k.indexOf('q_' + pageSlug + '_') === 0 && !!all[k] && !!all[k].submitted);
  }

  function setQuizState(topicId, state) {
    const all = loadAll();
    const k = quizKey(topicId);
    const q = cleanQuiz(state);
    if (!q || (!Object.keys(q.answers).length && !q.submitted)) delete all[k];
    else all[k] = q;
    saveAll(all);
    schedulePush();
  }

  function pushProgressNow(useKeepalive) {
    pendingPush = false;
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    try {
      const token = getToken();
      if (!token || !window.DJJApi) return Promise.resolve({ ok: false });
      return window.DJJApi.post(
        { action: 'save_progress', token, state: progressOnly(loadAll()) },
        { keepalive: useKeepalive }
      );
    } catch (e) {
      return Promise.resolve({ ok: false });
    }
  }

  function schedulePush() {
    pendingPush = true;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => pushProgressNow(false), 800);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => { if (pendingPush) pushProgressNow(true); });
  }

  // Pulls the student's saved progress from the server and merges it into this browser
  // (a ticked section on either side stays ticked). Resolves to true if anything changed here.
  function syncFromServer() {
    if (serverSyncPromise) return serverSyncPromise;
    serverSyncPromise = (async () => {
      try {
        const token = getToken();
        if (!token || !window.DJJApi) return false;
        const r = await window.DJJApi.post({ action: 'get_progress', token });
        if (!r || !r.ok) return false;
        const server = progressOnly(r.state || {});
        const counts = r.counts || {};
        const all = loadAll();
        const before = JSON.stringify(all);
        Object.keys(server).forEach((k) => {
          if (QUIZ_KEY_RE.test(k)) {
            // Quiz answers: keep this browser's copy if it has one, otherwise take the server's
            if (!all[k]) all[k] = server[k];
            return;
          }
          if (!all[k] || typeof all[k] !== 'object') all[k] = {};
          Object.keys(server[k]).forEach((sec) => { all[k][sec] = true; });
        });
        // Older progress only exists in the Self-Study log as "N sections done":
        // use it for topics the server has never stored tick-box state for.
        Object.keys(counts).forEach((tid) => {
          if (server['t' + tid]) return;
          const n = Number(counts[tid]) || 0;
          if (n <= 0) return;
          if (!all._c || typeof all._c !== 'object') all._c = {};
          all._c[tid] = Math.max(Number(all._c[tid]) || 0, n);
        });
        const changed = JSON.stringify(all) !== before;
        if (changed) saveAll(all);
        if (!sameProgress(progressOnly(all), server)) schedulePush();
        return changed;
      } catch (e) {
        return false;
      }
    })();
    return serverSyncPromise;
  }

  function initTopicPage(topicId) {
    const checkboxes = Array.from(document.querySelectorAll('.section-done-checkbox'));
    if (!checkboxes.length) return;
    topicTotalsCache[topicId] = checkboxes.length;

    // Track active study time on this topic page (pauses when tab is hidden)
    // Auto-logs Active Reading every 30s of visible engagement (up to 60 logs / 30 min per session)
    let activeSeconds = 0;
    let lastLoggedActiveSec = 0;
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        activeSeconds++;
        if (activeSeconds - lastLoggedActiveSec >= 30 && activeSeconds <= 1800) {
          lastLoggedActiveSec = activeSeconds;
          const curPct = getTopicPercent(topicId, checkboxes.length);
          logRecord(
            'Active Reading',
            topicId,
            `Active: ${formatDuration(activeSeconds)}`,
            `Auto-logged 30s active reading engagement on Topic ${topicId}`,
            curPct
          );
        }
      }
    }, 1000);

    let syncTimer = null;
    let lastSyncedDone = -1;

    function getSectionTitle(cb, idx) {
      const sec = cb.closest('section');
      const h = sec && sec.querySelector('h2, h3');
      return h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : `Section ${idx + 1}`;
    }

    function updateSyncNote(msg, isOk) {
      const noteEl = document.getElementById('topic-progress-note');
      if (!noteEl) return;
      noteEl.textContent = msg;
      noteEl.style.color = isOk ? '#15803D' : '';
    }

    async function syncProgressToSheet(doneCount, pct, lastTitle) {
      if (doneCount <= 0 || doneCount === lastSyncedDone) return;
      lastSyncedDone = doneCount;
      const total = checkboxes.length;
      const scoreTxt = `${doneCount}/${total} sections (${pct}%)`;
      const detailTxt = `Self-directed revision (${formatDuration(activeSeconds)}) - Up to: ${lastTitle}`;
      updateSyncNote(`☁️ Recording self-study progress (${pct}%)...`, false);
      const r = await logRecord('Self-Study Progress', topicId, scoreTxt, detailTxt, pct);
      if (r && r.ok) {
        updateSyncNote(
          pct === 100
            ? `✅ Topic ${topicId} 100% completed & recorded as self-study evidence!`
            : `☁️ Progress recorded (${doneCount}/${total} sections • ${pct}%). Continue to next section.`,
          true
        );
      } else {
        updateSyncNote(`Progress saved locally (${doneCount}/${total} sections • ${pct}%).`, false);
      }
    }

    function enforceSequentialLocks() {
      let firstUncheckedIdx = -1;
      for (let i = 0; i < checkboxes.length; i++) {
        if (!checkboxes[i].checked) {
          firstUncheckedIdx = i;
          break;
        }
      }

      checkboxes.forEach((cb, idx) => {
        const label = cb.closest('label');
        const locked = firstUncheckedIdx !== -1 && idx > firstUncheckedIdx;
        cb.disabled = locked;
        if (label) {
          label.style.opacity = locked ? '0.55' : '1';
          label.style.cursor = locked ? 'not-allowed' : 'pointer';
          label.title = locked ? 'Complete the previous section first to unlock this section.' : 'Mark this section as completed';
          let hint = label.querySelector('.djj-seq-lock-hint');
          if (locked) {
            if (!hint) {
              hint = document.createElement('span');
              hint.className = 'djj-seq-lock-hint';
              hint.style.cssText = 'margin-left:6px;font-size:0.78rem;color:#9A3412;font-weight:600;';
              label.appendChild(hint);
            }
            hint.textContent = '🔒 Complete previous section first';
          } else if (hint) {
            hint.remove();
          }
        }
      });
    }

    function refreshUI(triggerSync, lastTitle) {
      let doneCount = 0;
      checkboxes.forEach((cb) => {
        const secId = cb.getAttribute('data-section-id');
        const checked = cb.checked;
        if (checked) doneCount++;
        const tocLink = document.querySelector(`.toc-list a[href="#${secId}"]`);
        if (tocLink) tocLink.classList.toggle('toc-done', checked);
      });

      enforceSequentialLocks();

      const pct = Math.round((doneCount / checkboxes.length) * 100);
      const pctEl = document.getElementById('topic-progress-pct');
      const fillEl = document.getElementById('topic-progress-fill');
      const noteEl = document.getElementById('topic-progress-note');
      if (pctEl) pctEl.textContent = pct + '%';
      if (fillEl) fillEl.style.width = pct + '%';

      if (noteEl && !triggerSync) {
        if (!storageAvailable) {
          noteEl.textContent = 'Progress is kept for this session (browser storage is unavailable).';
        } else if (pct === 100) {
          noteEl.textContent = `✅ All ${checkboxes.length} sections completed (100%). Great self-directed revision!`;
          noteEl.style.color = '#15803D';
        } else {
          noteEl.textContent = `Step ${doneCount}/${checkboxes.length} done. Follow each section in order to record your self-study progress.`;
          noteEl.style.color = '';
        }
      }

      if (triggerSync && doneCount > 0) {
        if (syncTimer) clearTimeout(syncTimer);
        const delay = pct === 100 ? 250 : 1200;
        syncTimer = setTimeout(() => {
          syncProgressToSheet(doneCount, pct, lastTitle || `Section ${doneCount}`);
        }, delay);
      }
    }

    // Load saved state while guaranteeing sequential consistency
    function applySavedState() {
      const all = loadAll();
      const restoredCount = (all._c && Number(all._c[topicId])) || 0;
      if (restoredCount > 0) {
        // Turn a restored "N sections done" count into real ticks for the first N sections
        if (!all['t' + topicId] || typeof all['t' + topicId] !== 'object') all['t' + topicId] = {};
        checkboxes.slice(0, restoredCount).forEach((cb) => {
          all['t' + topicId][cb.getAttribute('data-section-id')] = true;
        });
        delete all._c[topicId];
        saveAll(all);
        schedulePush();
      }
      let chainIntact = true;
      checkboxes.forEach((cb) => {
        const secId = cb.getAttribute('data-section-id');
        const saved = isSectionDone(topicId, secId);
        if (chainIntact && saved) {
          cb.checked = true;
        } else {
          cb.checked = false;
          chainIntact = false;
          if (saved) setSectionDone(topicId, secId, false);
        }
      });
    }
    applySavedState();

    checkboxes.forEach((cb, idx) => {
      const secId = cb.getAttribute('data-section-id');
      cb.addEventListener('change', () => {
        if (cb.checked) {
          // Verify all prior sections are checked
          for (let j = 0; j < idx; j++) {
            if (!checkboxes[j].checked) {
              cb.checked = false;
              enforceSequentialLocks();
              return;
            }
          }
          setSectionDone(topicId, secId, true);
          refreshUI(true, getSectionTitle(cb, idx));
        } else {
          // Unchecking cascades to later sections to preserve sequential order
          for (let j = idx; j < checkboxes.length; j++) {
            checkboxes[j].checked = false;
            setSectionDone(topicId, checkboxes[j].getAttribute('data-section-id'), false);
          }
          lastSyncedDone = -1;
          refreshUI(false);
        }
      });
    });

    refreshUI(false);

    // Restore progress saved on the server (other PC, cleared browser, new login)
    syncFromServer().then((changed) => {
      if (!changed) return;
      applySavedState();
      refreshUI(false);
    });
  }

  function initHomePage(topicTotals) {
    if (!topicTotals || typeof topicTotals !== 'object') return;
    renderHome(topicTotals);
    syncFromServer().then((changed) => { if (changed) renderHome(topicTotals); });
  }

  function renderHome(topicTotals) {
    let totalDonePct = 0;
    const ids = Object.keys(topicTotals);
    ids.forEach((tid) => {
      topicTotalsCache[tid] = topicTotals[tid];
      const pct = getTopicPercent(tid, topicTotals[tid]);
      totalDonePct += pct;
      const pctEl = document.getElementById('home-pct-t' + tid);
      const fillEl = document.getElementById('home-fill-t' + tid);
      if (pctEl) pctEl.textContent = pct + '%';
      if (fillEl) fillEl.style.width = pct + '%';
    });
    const overall = ids.length ? Math.round(totalDonePct / ids.length) : 0;
    const overallPctEl = document.getElementById('overall-progress-pct');
    const overallFillEl = document.getElementById('overall-progress-fill');
    if (overallPctEl) overallPctEl.textContent = overall + '%';
    if (overallFillEl) overallFillEl.style.width = overall + '%';
    renderTopicLockNotice();
    applyTopicLockUI();
  }

  function showLockToast(msg) {
    let el = document.getElementById('djm-lock-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'djm-lock-toast';
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#7F1D1D;color:#FFFFFF;border:1px solid #FCA5A5;padding:0.75rem 1.15rem;border-radius:10px;font-size:0.88rem;font-weight:700;box-shadow:0 12px 30px rgba(0,0,0,0.28);max-width:92vw;text-align:center;transition:opacity 0.2s;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    el.style.opacity = '1';
    if (el._hideTimer) clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => { el.style.display = 'none'; }, 220);
    }, 3400);
  }

  function renderTopicLockNotice() {
    if (typeof window === 'undefined' || !document.body) return;
    const fn = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (fn !== 'index.html' && fn !== '') return;
    const main = document.getElementById('main-content');
    if (!main) return;

    const locks = window.DJJAuth && window.DJJAuth.getTopicLocks ? window.DJJAuth.getTopicLocks() : { mode: 'sequential', topics: {} };
    const existing = document.getElementById('djm-topic-lock-notice');
    const params = new URLSearchParams(window.location.search);
    const lockedNum = params.get('topic_locked');
    const seqNum = params.get('topic_seq');

    if (lockedNum) {
      const box = existing || document.createElement('div');
      box.id = 'djm-topic-lock-notice';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'background:#FEF2F2;border:1px solid #FCA5A5;border-left:5px solid #DC2626;color:#991B1B;border-radius:10px;padding:0.85rem 1rem;margin-bottom:1.1rem;font-size:0.9rem;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;';
      box.innerHTML = `<span>⛔ <strong>Topic ${String(lockedNum).replace(/\D/g, '')}</strong> is currently locked by your lecturer. Please wait until your lecturer unlocks it.</span>`;
      if (!existing) main.insertBefore(box, main.firstChild);
      return;
    }

    if (seqNum && locks.mode !== 'open') {
      const n = Number(seqNum) || 2;
      const box = existing || document.createElement('div');
      box.id = 'djm-topic-lock-notice';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'background:#FFFBEB;border:1px solid #FCD34D;border-left:5px solid #D97706;color:#92400E;border-radius:10px;padding:0.85rem 1rem;margin-bottom:1.1rem;font-size:0.9rem;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;';
      box.innerHTML = `<span>🔒 Complete <strong>Topic ${Math.max(1, n - 1)} (100%)</strong> first to unlock <strong>Topic ${n}</strong>.</span>`;
      if (!existing) main.insertBefore(box, main.firstChild);
      return;
    }

    // Hide sequential restriction banner when Master Mode is Open
    if (existing && locks.mode === 'open') {
      existing.remove();
    }
  }

  function applyTopicLockUI() {
    if (typeof window === 'undefined' || !document.body || !window.DJJAuth || !window.DJJAuth.getTopicLockStatus) return;
    const locks = window.DJJAuth.getTopicLocks ? window.DJJAuth.getTopicLocks() : { mode: 'sequential', topics: {} };

    // Hide any sequential restriction banners when Open mode is active
    document.querySelectorAll('.djm-seq-restriction-banner').forEach((b) => {
      b.style.display = locks.mode === 'open' ? 'none' : '';
    });

    const links = document.querySelectorAll('a[href^="topic"]');
    links.forEach((a) => {
      const href = (a.getAttribute('href') || '').toLowerCase();
      const m = href.match(/^topic(\d+)\.html$/);
      if (!m) return;
      const topicNum = Number(m[1]);
      const st = window.DJJAuth.getTopicLockStatus(topicNum);

      if (!a.dataset.origText) a.dataset.origText = a.textContent.trim();

      // Remove previous click guard if any
      if (a._djmLockClick) {
        a.removeEventListener('click', a._djmLockClick);
        a._djmLockClick = null;
      }

      const card = a.closest('article');
      let badge = card ? card.querySelector('.djm-topic-lock-badge') : null;

      if (!st.unlocked) {
        const isForceLocked = st.reason === 'locked';
        const label = isForceLocked ? '⛔ Locked by Lecturer' : `🔒 Complete Topic ${topicNum - 1} First`;
        const toastMsg = isForceLocked
          ? `⛔ Topic ${topicNum} is currently locked by your lecturer.`
          : `🔒 Complete Topic ${topicNum - 1} (100%) first to unlock Topic ${topicNum}.`;

        a.classList.add('djm-link-locked');
        a.style.opacity = '0.68';
        a.title = toastMsg;
        if (a.closest('.nav-links')) {
          a.textContent = (isForceLocked ? '⛔ ' : '🔒 ') + a.dataset.origText;
        } else {
          a.textContent = label;
        }
        if (card) {
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'djm-topic-lock-badge';
            badge.style.cssText = 'display:inline-block;margin-left:0.4rem;padding:0.15rem 0.5rem;border-radius:999px;font-size:0.74rem;font-weight:700;';
            const firstBadge = card.querySelector('.badge');
            if (firstBadge && firstBadge.parentNode) firstBadge.insertAdjacentElement('afterend', badge);
          }
          if (badge) {
            badge.textContent = label;
            badge.style.background = isForceLocked ? '#FEE2E2' : '#FEF3C7';
            badge.style.color = isForceLocked ? '#991B1B' : '#92400E';
            badge.style.border = isForceLocked ? '1px solid #FCA5A5' : '1px solid #FCD34D';
          }
        }
        a._djmLockClick = function (e) {
          e.preventDefault();
          showLockToast(toastMsg);
        };
        a.addEventListener('click', a._djmLockClick);
      } else {
        a.classList.remove('djm-link-locked');
        a.style.opacity = '';
        a.title = '';
        a.textContent = a.dataset.origText;
        if (badge) badge.remove();
      }
    });
  }

  if (typeof window !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      renderTopicLockNotice();
      applyTopicLockUI();
    });
    window.addEventListener('djm:settings-updated', () => {
      renderTopicLockNotice();
      applyTopicLockUI();
    });
  }

  return {
    initTopicPage,
    initHomePage,
    getTopicPercent,
    logRecord,
    syncFromServer,
    getQuizState,
    setQuizState,
    isQuizSubmitted,
    applyTopicLockUI
  };
})();

// A top-level const is not a window property; other pages look this object up on window.
window.DJMTracker = DJMTracker;
