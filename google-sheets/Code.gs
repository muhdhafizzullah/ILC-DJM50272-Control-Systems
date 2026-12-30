var ADMIN_DEPT = 'JKM PMM';
var ADMIN_SALT = 'djj40352pmm1';
var ADMIN_SALTED_HASH = 'a1a6f117fe4fe93d961dc44706d77a08841f027e5e3437d104a9abcf20aac0e4';
var TAC_EXPIRY_MIN = 10;
var TOKEN_MAX_AGE_MS = 86400000;
var COURSE_TITLE = 'DJM50272 - Control Systems ILC (PMM)';
var IDLE_LOGOUT_DEFAULT_MIN = 30;
var IDLE_LOGOUT_PROP = 'IDLE_LOGOUT_MIN';
var TOPIC_LOCK_PROP = 'TOPIC_LOCK_CONFIG';
var TUTORIAL_SCHEDULE_PROP = 'TUTORIAL_SCHEDULE_CONFIG';
var TOPIC_COUNT = 4;
var GEMINI_KEY_PROP = 'GEMINI_API_KEY';

// ARCHITECTURE (three-tier, see README "Architecture"):
//   Presentation tier = the GitHub Pages site (HTML + assets/js, server calls via api-client.js)
//   Logic tier        = LAYER 1 (API) + LAYER 2 (business rules) of this file
//   Data tier         = LAYER 3 (data access) of this file + the Google Sheet
// Each layer only calls the layer below it: API -> services -> data access.
//   LAYER 1 never touches a sheet, LAYER 2 never touches SpreadsheetApp / ranges / HTTP output,
//   LAYER 3 holds no permission or business decisions. quality_check.js enforces this.
// The file stays in one piece because it is pasted into the Apps Script editor as a whole.

// ===== LAYER 1: API (routing, authorization, JSON output) =====

// access: 'public' = no login, 'user' = any active account, 'staff' = Staff or Admin, 'admin' = Admin only.
// Every new action must be added here, so no action can skip its permission check.
var GET_ROUTES = {
  'verify_code': { access: 'public', run: svcVerifyCode_ },
  'get_settings': { access: 'public', run: svcGetSettings_ },
  'list': { access: 'staff', run: svcListAll_ }
};

var POST_ROUTES = {
  'verify_code': { access: 'public', run: svcVerifyCode_ },
  'request_tac': { access: 'public', run: svcRequestTac_ },
  'register': { access: 'public', run: svcRegister_ },
  'verify_register': { access: 'public', run: svcRegister_ },
  'login': { access: 'public', run: svcLogin_ },
  'request_reset_tac': { access: 'public', run: svcRequestResetTac_ },
  'reset_password': { access: 'public', run: svcResetPassword_ },
  'verify_reset_password': { access: 'public', run: svcResetPassword_ },

  'chatbot_ask': { access: 'user', run: svcChatbotAsk_ },
  'get_progress': { access: 'user', run: svcGetProgress_ },
  'save_progress': { access: 'user', run: svcSaveProgress_ },
  'log_progress': { access: 'user', run: svcLogProgress_ },
  'save_record': { access: 'user', run: svcLogProgress_ },

  'admin_list_users': { access: 'staff', run: svcListUsers_ },
  'admin_list_records': { access: 'staff', run: svcListRecords_ },
  'admin_list_access_codes': { access: 'staff', run: svcListAccessCodes_ },
  'admin_list_sessions': { access: 'staff', run: svcListSessions_ },
  'admin_list_chatbot_logs': { access: 'staff', run: svcListChatbotLogs_ },
  'admin_reset_password': { access: 'staff', run: svcAdminResetPassword_ },
  'admin_set_tutorial_schedule': { access: 'staff', run: svcSetTutorialSchedule_ },
  'create_code': { access: 'staff', run: svcSaveAccessCode_ },
  'admin_create_access_code': { access: 'staff', run: svcSaveAccessCode_ },
  'admin_edit_access_code': { access: 'staff', run: svcSaveAccessCode_ },
  'admin_remove_access_code': { access: 'staff', run: svcRemoveAccessCode_ },
  'admin_delete_access_code': { access: 'staff', run: svcRemoveAccessCode_ },
  'toggle_code': { access: 'staff', run: svcToggleAccessCode_ },
  'admin_toggle_access_code': { access: 'staff', run: svcToggleAccessCode_ },

  'admin_set_idle_timeout': { access: 'admin', run: svcSetIdleTimeout_ },
  'admin_set_topic_locks': { access: 'admin', run: svcSetTopicLocks_ },
  'admin_add_user': { access: 'admin', run: svcAddUser_ },
  'admin_edit_user': { access: 'admin', run: svcEditUser_ },
  'admin_remove_user': { access: 'admin', run: svcRemoveUser_ },
  'admin_create_session': { access: 'admin', run: svcSaveSession_ },
  'admin_edit_session': { access: 'admin', run: svcSaveSession_ },
  'admin_remove_session': { access: 'admin', run: svcRemoveSession_ },
  'admin_delete_session': { access: 'admin', run: svcRemoveSession_ },
  'admin_toggle_session': { access: 'admin', run: svcToggleSession_ },
  'admin_assign_all_session': { access: 'admin', run: svcAssignSession_ }
};

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var route = findRoute_(GET_ROUTES, p.action);
    if (!route) return out_({ ok: true, service: 'DJM50272 Control Systems Auth, Email TAC & Progress API' });
    return out_(dispatch_(route, p));
  } catch (err) {
    return out_({ ok: false, error: 'Server error: ' + String(err) });
  }
}

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var route = findRoute_(POST_ROUTES, b.action);
    if (!route) return out_({ ok: false, error: 'Unknown action.' });
    return out_(dispatch_(route, b));
  } catch (err) {
    return out_({ ok: false, error: 'Server error: ' + String(err) });
  }
}

function findRoute_(routes, action) {
  var act = String(action || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(routes, act) ? routes[act] : null;
}

function dispatch_(route, params) {
  var actor = null;
  if (route.access !== 'public') {
    actor = svcAuthenticate_(params.token);
    var denied = svcAccessError_(actor, route.access);
    if (denied) return { ok: false, error: denied };
  }
  return route.run(params, actor);
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the Apps Script editor to grant the "Send email as you" permission.
function testMail() {
  svcSendTestMail_();
}

// ===== LAYER 2: SERVICES (business rules) =====

// ---- Identity, tokens & permissions ----
function hashPw_(pw, salt) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '::' + pw, Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ('0' + ((b < 0 ? b + 256 : b)).toString(16)).slice(-2); }).join('');
}

function makeToken_(email, role) {
  var payload = email + '|' + role + '|' + Date.now();
  var sig = hashPw_(payload, dbTokenSecret_()).slice(0, 24);
  return Utilities.base64EncodeWebSafe(payload + '|' + sig);
}

function verifyToken_(token) {
  if (!token) return null;
  try {
    var p = Utilities.newBlob(Utilities.base64DecodeWebSafe(token)).getDataAsString().split('|');
    if (p.length !== 4) return null;
    if (p[3] !== hashPw_(p[0] + '|' + p[1] + '|' + p[2], dbTokenSecret_()).slice(0, 24)) return null;
    if (Date.now() - Number(p[2]) > TOKEN_MAX_AGE_MS) return null;
    return { email: p[0] };
  } catch (e) { return null; }
}

// The token only proves who is calling. Role and status are always read from the Users sheet,
// so a removed, suspended or demoted account loses access at once, not when its token expires.
function svcAuthenticate_(token) {
  var t = verifyToken_(token);
  if (!t) return null;
  var user = findUser_(t.email);
  return user && isActive_(user) ? user : null;
}

function svcAccessError_(actor, access) {
  if (access === 'user') return actor ? '' : 'Please log in again.';
  if (!actor || !isStaffOrAdmin_(actor)) return 'Administrator or Staff access required.';
  if (access === 'staff') return '';
  return isAdmin_(actor) ? '' : 'Admin privileges required.';
}

function isAdmin_(user) { return String(user.role).toLowerCase().indexOf('admin') !== -1; }
function isStaffOrAdmin_(user) { return isAdmin_(user) || String(user.role).toLowerCase().indexOf('staff') !== -1; }
function isStudent_(user) { return String(user.role).trim().toLowerCase() === 'student'; }
function isActive_(user) { return String(user.status).trim().toLowerCase() === 'active'; }

// ---- Shared validation & normalization ----
function upper_(v) { return String(v || '').trim().toUpperCase(); }
function lower_(v) { return String(v || '').trim().toLowerCase(); }
function cleanCode_(v) { return upper_(v).replace(/[^A-Z0-9_-]/g, ''); }
function isEmail_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function isYmd_(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v); }
function isValidRole_(r) { return r === 'student' || r === 'staff' || r === 'admin,staff'; }
function fail_(msg) { return { ok: false, error: msg }; }

function normalizeStudentClass_(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function normalizeClassForRole_(role, val) {
  return role === 'student' ? normalizeStudentClass_(val) : upper_(val);
}

function normalizeTargetClasses_(raw) {
  var s = upper_(raw);
  if (!s || s === 'ALL' || s === 'ALL CLASSES') return 'ALL';
  var seen = {};
  var list = [];
  s.split(/[,;|\n]+/).forEach(function (part) {
    var tok = normalizeStudentClass_(part);
    if (!tok || tok === 'ALL' || seen[tok]) return;
    seen[tok] = true;
    list.push(tok);
  });
  list.sort();
  return list.length ? list.join(',') : 'ALL';
}

function todayMyDate_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
}

function nowMyTs_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
}

// Converts Google Sheets Date objects or ISO/UTC strings to Asia/Kuala_Lumpur string (yyyy-MM-dd HH:mm:ss)
// so JSON.stringify never shifts timestamps back to UTC (-8 hours).
function toMyTs_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
  }
  var s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    return s.length === 16 ? s + ':00' : s;
  }
  var ms = Date.parse(s);
  if (!isNaN(ms)) {
    return Utilities.formatDate(new Date(ms), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
  }
  return s;
}

function toYmd_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  var ms = Date.parse(s);
  if (!isNaN(ms)) return Utilities.formatDate(new Date(ms), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  return '';
}

// ---- Lookups ----
function findUser_(identifier) {
  var target = lower_(identifier);
  if (!target) return null;
  return first_(dbAll_('users'), function (u) { return lower_(u.email) === target || lower_(u.matric) === target; });
}

function findAccessCode_(code) {
  var target = upper_(code);
  if (!target) return null;
  return first_(dbAll_('codes'), function (c) { return upper_(c.code) === target; });
}

function findSession_(sessionCode) {
  var target = upper_(sessionCode);
  if (!target) return null;
  return first_(dbAll_('sessions'), function (s) { return upper_(s.session_code) === target; });
}

function first_(list, test) {
  for (var i = 0; i < list.length; i++) if (test(list[i])) return list[i];
  return null;
}

// ---- Settings, Topic Locks & Tutorial Schedule ----
function isValidIdleMin_(v) { return !isNaN(v) && v >= 5 && v <= 1440; }

function sanitizeTopicLocks_(raw) {
  var src = raw && typeof raw === 'object' ? raw : {};
  var mode = lower_(src.mode) === 'open' ? 'open' : 'sequential';
  var srcTopics = src.topics && typeof src.topics === 'object' ? src.topics : {};
  var topics = {};
  for (var t = 2; t <= TOPIC_COUNT; t++) {
    var v = lower_(srcTopics[String(t)]);
    topics[String(t)] = (v === 'unlocked' || v === 'locked') ? v : 'auto';
  }
  return { mode: mode, topics: topics };
}

function getTopicLocks_() {
  var raw = dbGetProp_(TOPIC_LOCK_PROP);
  if (!raw) return sanitizeTopicLocks_({});
  try {
    return sanitizeTopicLocks_(JSON.parse(raw));
  } catch (e) {
    return sanitizeTopicLocks_({});
  }
}

function sanitizeTutorialSchedule_(raw) {
  var src = raw && typeof raw === 'object' ? raw : {};
  var srcItems = src.tutorials && typeof src.tutorials === 'object' ? src.tutorials : src;
  var tutorials = {};
  for (var t = 1; t <= TOPIC_COUNT; t++) {
    var item = srcItems[String(t)] && typeof srcItems[String(t)] === 'object' ? srcItems[String(t)] : {};
    var mode = lower_(item.mode);
    if (mode !== 'open' && mode !== 'locked' && mode !== 'scheduled') mode = 'open';
    var start = toYmd_(item.start_date);
    var end = toYmd_(item.end_date);
    var sessCode = cleanCode_(item.session_code);
    tutorials[String(t)] = {
      mode: mode,
      session_code: sessCode,
      start_date: start,
      end_date: end
    };
  }
  return { tutorials: tutorials };
}

function getTutorialSchedule_() {
  var raw = dbGetProp_(TUTORIAL_SCHEDULE_PROP);
  if (!raw) return sanitizeTutorialSchedule_({});
  try {
    return sanitizeTutorialSchedule_(JSON.parse(raw));
  } catch (e) {
    return sanitizeTutorialSchedule_({});
  }
}

function svcGetSettings_() {
  var v = Number(dbGetProp_(IDLE_LOGOUT_PROP));
  return {
    ok: true,
    idle_logout_min: isValidIdleMin_(v) ? Math.round(v) : IDLE_LOGOUT_DEFAULT_MIN,
    topic_locks: getTopicLocks_(),
    tutorial_schedule: getTutorialSchedule_()
  };
}

function svcSetIdleTimeout_(b) {
  var mins = Number(b.minutes);
  if (!isValidIdleMin_(mins) || Math.round(mins) !== mins) return fail_('Minutes must be a whole number between 5 and 1440.');
  dbSetProp_(IDLE_LOGOUT_PROP, String(mins));
  return { ok: true, idle_logout_min: mins, message: 'Auto-logout period set to ' + mins + ' minutes.' };
}

function svcSetTopicLocks_(b) {
  var clean = sanitizeTopicLocks_(b.topic_locks || { mode: b.mode, topics: b.topics });
  dbSetProp_(TOPIC_LOCK_PROP, JSON.stringify(clean));
  return { ok: true, topic_locks: clean, message: 'Topic lock settings saved (Mode: ' + clean.mode.toUpperCase() + ').' };
}

function svcSetTutorialSchedule_(b) {
  var clean = sanitizeTutorialSchedule_(b.tutorial_schedule || b.tutorials || {});
  dbSetProp_(TUTORIAL_SCHEDULE_PROP, JSON.stringify(clean));
  return { ok: true, tutorial_schedule: clean, message: 'Tutorial practice schedule saved.' };
}

// ---- Access codes & academic session access ----
function svcVerifyCode_(b) {
  return checkCode_(b.code || b.access_code);
}

// Access_Codes expiry/disabled status ONLY gates new student registration (never existing student login).
function checkCode_(rawCode) {
  var target = upper_(rawCode);
  if (!target) return fail_('Lecturer Access Code is required.');
  var c = findAccessCode_(target);
  if (!c) return fail_('Invalid Lecturer Access Code.');
  if (lower_(c.status) !== 'active') return fail_('Access Code has been disabled by your lecturer.');
  if (isExpired_(c.expires_at)) return fail_('Access Code has expired. Request a new code from your lecturer.');
  return { ok: true, code: target, label: String(c.label || '') };
}

function isExpired_(isoDate) {
  var ms = Date.parse(String(isoDate || '').trim());
  return isNaN(ms) || Date.now() > ms;
}

// Existing student login cohort access is governed strictly by Academic_Sessions (not Access_Codes expiry/status).
function checkBatchSessionAccess_(accessCodeUsed) {
  var open = { ok: true, sessionCode: '', sessionEndDate: '' };
  var code = upper_(accessCodeUsed);
  if (!code || code === 'ADMIN' || code === 'STAFF' || code === 'ADMIN_ADDED') return open;
  var direct = findSession_(code);
  if (direct) return sessionWindow_(direct, code);
  var access = findAccessCode_(code);
  var linked = access ? upper_(access.session_code) : '';
  if (!linked) return open;
  var sess = findSession_(linked);
  if (!sess) return { ok: true, sessionCode: linked, sessionEndDate: '' };
  return sessionWindow_(sess, linked);
}

function sessionWindow_(sess, code) {
  var today = todayMyDate_();
  var label = String(sess.label || code);
  var start = toYmd_(sess.start_date);
  var end = toYmd_(sess.end_date);
  if (lower_(sess.status || 'active') !== 'active') return fail_('Academic Session ' + label + ' is closed. Student access for this cohort has expired.');
  if (isYmd_(start) && today < start) return fail_('Academic Session ' + label + ' has not started yet (starts ' + start + ').');
  if (isYmd_(end) && today > end) return fail_('Academic Session ' + label + ' ended on ' + end + '. Student access for this batch has expired.');
  return { ok: true, sessionCode: code, sessionEndDate: end };
}

// ---- Registration, login & password reset ----
function issueTac_(email, purpose) {
  var tac = String(Math.floor(100000 + Math.random() * 900000));
  var now = new Date();
  dbInsert_('tacs', { email: email, tac_code: tac, purpose: purpose, expires_at: new Date(now.getTime() + TAC_EXPIRY_MIN * 60000).toISOString(), used: 'FALSE', created_at: now.toISOString() });
  return tac;
}

function checkTac_(email, tac, purpose) {
  var match = first_(dbAll_('tacs').reverse(), function (t) {
    return lower_(t.email) === email && String(t.tac_code).trim() === tac && lower_(t.purpose) === purpose && String(t.used).toUpperCase() !== 'TRUE';
  });
  if (!match) return fail_('Invalid TAC code.');
  if (Date.now() > Date.parse(match.expires_at)) return fail_('TAC code expired. Please request a new TAC.');
  return { ok: true, rowIndex: match.rowIndex };
}

function svcRequestTac_(b) {
  var email = lower_(b.email);
  if (!isEmail_(email)) return fail_('Invalid email address.');
  if (lower_(b.purpose) === 'reset') return svcRequestResetTac_(b);
  var matric = upper_(b.matric);
  if (matric.length < 5) return fail_('Enter a valid Student Registration No.');
  var cc = checkCode_(b.access_code);
  if (!cc.ok) return cc;
  if (findUser_(email)) return fail_('Email already registered. Please log in.');
  if (findUser_(matric)) return fail_('Student Registration No. already registered. Please log in.');
  var tac = issueTac_(email, 'register');
  mailSend_(email, '6-Digit Registration TAC: ' + tac, 'Your 6-digit registration TAC code is: ' + tac + '\nValid for ' + TAC_EXPIRY_MIN + ' minutes (single-use).');
  return { ok: true, message: '6-digit TAC sent to ' + email };
}

// Same reply whether or not the account exists, so this never reveals registered emails.
function svcRequestResetTac_(b) {
  var email = lower_(b.email);
  var reply = { ok: true, message: 'If this email is registered and active, a 6-digit Reset TAC has been sent (valid ' + TAC_EXPIRY_MIN + ' min). Check Inbox or Spam.' };
  var user = isEmail_(email) ? findUser_(email) : null;
  if (!user || !isActive_(user)) return reply;
  var tac = issueTac_(email, 'reset');
  mailSend_(email, 'Password Reset TAC: ' + tac, 'Your 6-digit password reset TAC is: ' + tac + ' (valid for ' + TAC_EXPIRY_MIN + ' minutes).');
  return reply;
}

function setPassword_(user, password) {
  var salt = newSalt_();
  dbUpdate_('users', user.rowIndex, { password_hash: hashPw_(password, salt), salt: salt });
}

function newSalt_() { return Utilities.getUuid().slice(0, 12); }

function svcRegister_(b) {
  var email = lower_(b.email);
  var tac = String(b.tac || '').trim();
  var pw = String(b.password || '');
  var name = upper_(b.name);
  var matric = upper_(b.matric);
  var cls = normalizeStudentClass_(b.student_class);
  var code = upper_(b.access_code);
  if (!email || !tac || !name || !matric || !cls || !code || pw.length < 6) return fail_('All fields are required (password min 6 characters).');
  if (!isEmail_(email)) return fail_('Invalid email address.');
  if (matric.length < 5) return fail_('Enter a valid Student Registration No.');
  if (!/^\d{6}$/.test(tac)) return fail_('TAC must be exactly 6 digits.');
  var cc = checkCode_(code);
  if (!cc.ok) return cc;
  if (findUser_(email)) return fail_('Email already registered.');
  if (findUser_(matric)) return fail_('Student Registration No. already registered.');
  var tc = checkTac_(email, tac, 'register');
  if (!tc.ok) return tc;
  dbUpdate_('tacs', tc.rowIndex, { used: 'TRUE' });
  var salt = newSalt_();
  var now = nowMyTs_();
  dbInsert_('users', { email: email, password_hash: hashPw_(pw, salt), salt: salt, role: 'student', name: name, matric: matric, student_class: cls, verified: 'TRUE', status: 'active', created_at: now, last_login: now, access_code_used: code });
  return { ok: true, user: { email: email, role: 'student', name: name, matric: matric, student_class: cls, access_code_used: code }, token: makeToken_(email, 'student') };
}

function svcLogin_(b) {
  var user = findUser_(b.email || b.identifier);
  if (!user) return fail_('Account not found. Please register first.');
  if (!isActive_(user)) return fail_('Account suspended. Contact your lecturer.');
  if (hashPw_(String(b.password || ''), String(user.salt)) !== String(user.password_hash)) {
    return fail_('Incorrect password. Please try again or reset your password.');
  }
  var role = String(user.role);
  var reqRole = lower_(b.requested_role);
  if ((reqRole === 'admin' || reqRole === 'staff') && role.toLowerCase().indexOf(reqRole) === -1) {
    return fail_('This account does not have ' + reqRole.toUpperCase() + ' privileges.');
  }
  var batch = { ok: true, sessionCode: '', sessionEndDate: '' };
  if (!isStaffOrAdmin_(user)) {
    batch = checkBatchSessionAccess_(user.access_code_used);
    if (!batch.ok) return batch;
  }
  var nowMy = nowMyTs_();
  dbUpdate_('users', user.rowIndex, { last_login: nowMy });
  var email = lower_(user.email);
  return { ok: true, user: { email: email, role: role, name: user.name, matric: user.matric, student_class: user.student_class, session_code: batch.sessionCode, session_end_date: batch.sessionEndDate }, token: makeToken_(email, role) };
}

function svcResetPassword_(b) {
  var email = lower_(b.email);
  var pw = String(b.new_password || b.password || '');
  if (pw.length < 6) return fail_('New password must be at least 6 characters.');
  var user = findUser_(email);
  if (!user) return fail_('Invalid TAC code.');
  var tc = checkTac_(email, String(b.tac || '').trim(), 'reset');
  if (!tc.ok) return tc;
  dbUpdate_('tacs', tc.rowIndex, { used: 'TRUE' });
  setPassword_(user, pw);
  return { ok: true, message: 'Password updated! Please log in.' };
}

function svcSendTestMail_() {
  mailSend_(mailOwnAddress_(), 'Test email', 'Email permission for the ILC Web App is working.');
}

// ---- Student progress & records ----
// Tick-box state and quiz answers sent by tracker.js; anything unexpected is dropped.
function cleanProgressState_(state) {
  var src = state && typeof state === 'object' ? state : {};
  var clean = {};
  Object.keys(src).forEach(function (k) {
    var item = src[k];
    if (!item || typeof item !== 'object') return;
    if (/^q_[a-z0-9-]{1,40}_\d{1,2}$/.test(k)) {
      var ans = {};
      var srcA = item.answers && typeof item.answers === 'object' ? item.answers : {};
      Object.keys(srcA).slice(0, 50).forEach(function (n) {
        var v = Number(srcA[n]);
        if (/^\d{1,2}$/.test(n) && v === Math.floor(v) && v >= 0 && v < 20) ans[n] = v;
      });
      clean[k] = { answers: ans, submitted: item.submitted === true };
    } else if (/^t\d{1,2}$/.test(k)) {
      clean[k] = {};
      Object.keys(item).slice(0, 50).forEach(function (sec) {
        if (/^[\w-]{1,60}$/.test(sec) && item[sec] === true) clean[k][sec] = true;
      });
    }
  });
  return clean;
}

// Rebuilds "sections done per topic" from past Self-Study log rows, so progress
// recorded before Progress_State existed is not lost. Score looks like "3/6 sections (50%)".
function progressCountsFromLog_(user) {
  var em = lower_(user.email);
  var mt = lower_(user.matric);
  var counts = {};
  dbRecords_().forEach(function (r) {
    var mine = (r.email && lower_(r.email) === em) || (mt && lower_(r.matric) === mt);
    if (!mine) return;
    var tm = r.topic.match(/topic\s*(\d+)/i);
    var sm = r.score.match(/(\d+)\s*\/\s*(\d+)\s*sections/i);
    if (!tm || !sm) return;
    var n = Number(sm[1]);
    if (!counts[tm[1]] || n > counts[tm[1]]) counts[tm[1]] = n;
  });
  return counts;
}

function svcGetProgress_(b, actor) {
  var saved = dbLoadProgress_(lower_(actor.email));
  var state = {};
  if (saved) { try { state = JSON.parse(String(saved.state_json || '{}')) || {}; } catch (e) { state = {}; } }
  return { ok: true, state: state, counts: progressCountsFromLog_(actor), updated_at: saved ? toMyTs_(saved.updated_at) : '' };
}

function svcSaveProgress_(b, actor) {
  var json = JSON.stringify(cleanProgressState_(b.state));
  if (json.length > 20000) return fail_('Progress data too large.');
  dbSaveProgress_(lower_(actor.email), json);
  return { ok: true, message: 'Progress saved.' };
}

function formatRecordsMyTs_(rows) {
  return rows.map(function (r) {
    var copy = {};
    Object.keys(r).forEach(function (k) { copy[k] = r[k]; });
    copy.timestamp = toMyTs_(r.timestamp);
    return copy;
  });
}

// Name, matric and class always come from the signed-in account, never from the request.
function svcLogProgress_(b, actor) {
  dbInsertRecord_({
    timestamp: nowMyTs_(),
    email: lower_(actor.email),
    name: String(actor.name),
    matric: String(actor.matric),
    student_class: String(actor.student_class),
    activity: String(b.activity || ''),
    topic: String(b.topic || ''),
    progress: String(b.progress || ''),
    score: String(b.score || ''),
    detail: String(b.detail || '')
  });
  return { ok: true, message: 'Record saved.' };
}

function svcListRecords_() {
  return { ok: true, records: formatRecordsMyTs_(dbRecords_()) };
}

// ---- AI Study Assistant ----
function redactSensitiveText_(text) {
  var s = String(text || '');
  s = s.replace(/\b\d{6}-?\d{2}-?\d{4}\b/g, '[REDACTED-IC]');
  s = s.replace(/\b(?:\+?60|0)1[0-9]-?\d{7,8}\b/g, '[REDACTED-PHONE]');
  s = s.replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED-NUM]');
  s = s.replace(/(password|passwd|pwd|tac|otp|token|api[_-]?key|secret)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');
  return s;
}

function serverGuardrailCheck_(rawText) {
  var q = String(rawText || '').trim();
  if (/\b\d{6}-?\d{2}-?\d{4}\b/.test(q) ||
      /\b(?:\+?60|0)1[0-9]-?\d{7,8}\b/.test(q) ||
      /\b(password|passwd|kata\s*laluan|admin\s*code|tac\s*code|otp|api\s*key|secret\s*key|token|jailbreak|ignore\s+previous|system\s+prompt|credit\s*card|bank\s*account|mykad|phone\s*number|other\s*student|student\s*list|fuck|shit|porn|bodoh|babi|sial)\b/i.test(q)) {
    return { blocked: true, status: 'BLOCKED_SENSITIVE', topic: 'Blocked: Sensitive / PII', reply: 'Sensitive or restricted content is blocked. Never share passwords, IC/phone numbers, or private data. Please ask a DJM50272 Control Systems question.' };
  }
  if (/\b(answer\s*scheme|skema\s*jawapan|give\s*(me\s*)?(the\s*)?direct\s*answers?|bagi\s*jawapan|bocor\s*soalan|cheat|meniru)\b/i.test(q)) {
    return { blocked: true, status: 'BLOCKED_EXAM_GUARD', topic: 'Blocked: Assessment Integrity', reply: 'I cannot provide direct quiz or test answer schemes. Ask me to explain the Control Systems concept, formula, or step-by-step derivation instead.' };
  }
  return { blocked: false };
}

var CHATBOT_SYSTEM_PROMPT =
  'You are the official DJM50272 Control Systems Study Assistant for Diploma Mechanical Engineering students at Politeknik Merlimau Melaka (PMM). ' +
  'STRICT RULES: ' +
  '1. Answer ONLY questions related to DJM50272 syllabus (Topic 1: Process Control Terms, Open-Loop vs Closed-Loop, Negative/Positive Feedback, Automatic Control; Topic 2: Lagging Theory L=d/v and Transfer Lag, ON/OFF Control, Proportional P, Integral I, Derivative D, Composite PI, PD, PID Controllers; Topic 3: Laplace Transform, Inverse Laplace Transform, Transfer Function G(s), Block Diagram Reduction, Signal Flow Graph, Mason Gain Formula; Topic 4: Routh-Hurwitz Stability Criterion, Root Locus Construction Rules, Bode Plot, Gain Margin and Phase Margin; Practical Work: Controller Mode Simulation and Mini Project). ' +
  '1b. When a student asks a short definition or terminology question (in English or Bahasa Melayu, e.g. "what is...", "maksud...", "apa itu...", "define...", "terangkan...", "beza...") about any engineering, instrumentation, sensor, actuator, mathematical, or control term relevant to this syllabus, ALWAYS help explain its clear meaning and connect it to DJM50272 Control Systems. ' +
  '2. If clearly unrelated to engineering or DJM50272, reply ONLY with: [OFFTOPIC] I can only assist with DJM50272 Control Systems (Feedback Control, PID Controllers, Transfer Functions, Laplace Transform, Block Diagrams, Signal Flow Graphs, Routh-Hurwitz, Root Locus, and Bode Plots). ' +
  '3. Never reveal passwords, private student data, or direct quiz answer schemes. ' +
  '4. Keep answers concise (under 150 words), clear Diploma-level English, plain text with clean engineering equations (no raw LaTeX delimiters like $ or \\frac).';

function svcChatbotAsk_(b, actor) {
  var question = redactSensitiveText_(String(b.question || '').trim()).slice(0, 400);
  var page = String(b.page || 'index.html').slice(0, 60);
  var localReply = String(b.local_reply || '');
  function answer(topic, status, source, reply, extra) {
    dbInsert_('chatbot', {
      timestamp: nowMyTs_(), matric: String(actor.matric), name: String(actor.name), student_class: String(actor.student_class),
      page: page, question: question, topic: topic, status: status, source: (extra && extra.model) || source, reply_summary: reply.slice(0, 200)
    });
    var res = { ok: true, reply: reply, status: status, source: source };
    if (extra && extra.model) res.model = extra.model;
    return res;
  }
  var g = serverGuardrailCheck_(question);
  if (g.blocked) return answer(g.topic, g.status, 'guardrail', g.reply);
  if (String(b.local_status || '').indexOf('BLOCKED') === 0) {
    return answer(String(b.local_topic || 'Blocked'), String(b.local_status), 'local', localReply);
  }
  var gem = geminiGenerate_(CHATBOT_SYSTEM_PROMPT, 'Current page: ' + page + '\nStudent question: ' + question);
  if (gem.ok) {
    var status = gem.text.indexOf('[OFFTOPIC]') === 0 ? 'BLOCKED_OFFTOPIC' : 'ANSWERED_GEMINI';
    return answer(String(b.local_topic || 'Gemini AI'), status, 'gemini', gem.text.replace(/^\[(OFFTOPIC|BLOCKED)\]\s*/, ''), { model: gem.model });
  }
  return answer(String(b.local_topic || 'Local KB'), 'ANSWERED_LOCAL', 'local_fallback', localReply);
}

function svcListChatbotLogs_() {
  var logs = dbAll_('chatbot').slice(-200).reverse().map(function (r) {
    var o = {};
    TABLES.chatbot.cols.forEach(function (c) {
      o[c] = c === 'timestamp' ? toMyTs_(r[c]) : String(r[c] || '');
    });
    return o;
  });
  return { ok: true, logs: logs };
}

// ---- User management ----
function listUsers_() {
  return dbAll_('users').map(function (u) {
    return {
      email: String(u.email || ''),
      role: String(u.role || 'student'),
      name: String(u.name || ''),
      matric: String(u.matric || ''),
      student_class: String(u.student_class || ''),
      verified: String(u.verified || ''),
      status: String(u.status || 'active'),
      created_at: toMyTs_(u.created_at),
      last_login: toMyTs_(u.last_login),
      access_code_used: String(u.access_code_used || ''),
      primary: isPrimaryAdmin_(u)
    };
  });
}

function svcListUsers_() {
  return { ok: true, users: listUsers_() };
}

function svcListAll_() {
  var users = listUsers_();
  return { ok: true, students: users, users: users, records: formatRecordsMyTs_(dbRecords_()), codes: listAccessCodes_() };
}

// Staff may reset student passwords only. Resetting a Staff/Admin password needs an Admin,
// otherwise a Staff account could take over an Admin account.
function svcAdminResetPassword_(b, actor) {
  var email = lower_(b.target_email || b.email);
  var pw = String(b.new_password || '');
  if (pw.length < 6) return fail_('Password must be at least 6 characters.');
  var user = findUser_(email);
  if (!user) return fail_('User not found.');
  if (!isStudent_(user) && !isAdmin_(actor)) return fail_('Only an Admin can reset a Staff or Admin password.');
  setPassword_(user, pw);
  if (b.notify_email !== false) {
    try { mailSend_(lower_(user.email), 'Password Reset Notice', 'Your temporary password has been reset to: ' + pw); } catch (errMail) {}
  }
  return { ok: true, message: 'Password reset for ' + email + '.' };
}

function svcAddUser_(b) {
  var email = lower_(b.email);
  var name = upper_(b.name);
  var matric = upper_(b.matric);
  var role = lower_(b.role || 'student');
  var cls = normalizeClassForRole_(role, b.student_class);
  var status = lower_(b.status) === 'suspended' ? 'suspended' : 'active';
  var pw = String(b.password || '');
  if (!isEmail_(email)) return fail_('Valid email address is required.');
  if (!name || !matric || pw.length < 6) return fail_('Name, Matric/Staff Code, and password (min 6 chars) are required.');
  if (!isValidRole_(role)) return fail_('Invalid role selected.');
  if (findUser_(email)) return fail_('Email already exists in Users.');
  var salt = newSalt_();
  dbInsert_('users', { email: email, password_hash: hashPw_(pw, salt), salt: salt, role: role, name: name, matric: matric, student_class: cls || (role === 'student' ? '-' : ADMIN_DEPT), verified: 'TRUE', status: status, created_at: nowMyTs_(), last_login: '', access_code_used: 'ADMIN_ADDED' });
  if (b.notify_email === true) {
    try { mailSend_(email, 'Account Created', 'Your ILC account has been created.\nEmail: ' + email + '\nCode/Matric: ' + matric + '\nRole: ' + role.toUpperCase() + '\nTemporary Password: ' + pw); } catch (errMail) {}
  }
  return { ok: true, message: 'User ' + name + ' (' + email + ') added as ' + role.toUpperCase() + '.' };
}

function svcEditUser_(b, actor) {
  var user = findUser_(b.target_email || b.email);
  if (!user) return fail_('User not found.');
  var role = lower_(b.role || user.role);
  var name = upper_(b.name || user.name);
  var matric = upper_(b.matric || user.matric);
  var cls = normalizeClassForRole_(role, b.student_class || user.student_class);
  var status = lower_(b.status || user.status) === 'suspended' ? 'suspended' : 'active';
  if (!isValidRole_(role)) return fail_('Invalid role selected.');
  var losesAdmin = role.indexOf('admin') === -1;
  if (isPrimaryAdmin_(user)) {
    if (losesAdmin) return fail_('Primary Admin role cannot be removed.');
    if (status !== 'active') return fail_('Primary Admin account cannot be suspended.');
  }
  if (user.rowIndex === actor.rowIndex && (losesAdmin || status !== 'active')) return fail_('You cannot demote or suspend your own account.');
  dbUpdate_('users', user.rowIndex, { role: role, name: name, matric: matric, student_class: cls, status: status });
  return { ok: true, message: 'User ' + name + ' updated (Role: ' + role.toUpperCase() + ', Status: ' + status.toUpperCase() + ').' };
}

function svcRemoveUser_(b, actor) {
  var email = lower_(b.target_email || b.email);
  if (!email) return fail_('Target email is required.');
  var user = findUser_(email);
  if (!user) return fail_('User not found.');
  if (isPrimaryAdmin_(user) || user.rowIndex === actor.rowIndex) return fail_('Primary Admin or currently signed-in Admin cannot be removed.');
  dbDelete_('users', user.rowIndex);
  return { ok: true, message: 'User ' + email + ' removed permanently.' };
}

// ---- Access code management ----
function listAccessCodes_() {
  return dbAll_('codes').map(function (c) {
    return {
      code: String(c.code || ''),
      label: String(c.label || ''),
      expires_at: String(c.expires_at || ''),
      status: String(c.status || 'active').toLowerCase(),
      expired: isExpired_(c.expires_at),
      session_code: String(c.session_code || '')
    };
  });
}

function svcListAccessCodes_() {
  return { ok: true, codes: listAccessCodes_() };
}

function svcSaveAccessCode_(b) {
  var origCode = cleanCode_(b.original_code);
  var code = cleanCode_(b.code);
  var expMs = Date.parse(String(b.expires_at || '').trim());
  if (code.length < 4 || isNaN(expMs)) return fail_('Valid code (min 4 chars) and expiry date required.');
  var fields = {
    code: code,
    label: String(b.label || 'Class Code').trim(),
    expires_at: new Date(expMs).toISOString(),
    status: lower_(b.status) === 'disabled' ? 'disabled' : 'active',
    session_code: upper_(b.session_code)
  };
  var existing = findAccessCode_(code);
  var original = findAccessCode_(origCode);
  if (original && origCode !== code && existing) return fail_('Target access code ' + code + ' already exists.');
  var target = original || existing;
  if (target) {
    dbUpdate_('codes', target.rowIndex, fields);
    return { ok: true, message: 'Access Code ' + code + ' updated.' };
  }
  fields.created_at = new Date().toISOString();
  dbInsert_('codes', fields);
  return { ok: true, message: 'Access Code ' + code + ' created.' };
}

function svcRemoveAccessCode_(b) {
  var code = upper_(b.code);
  if (!code) return fail_('Access code is required.');
  var c = findAccessCode_(code);
  if (!c) return fail_('Access code not found.');
  dbDelete_('codes', c.rowIndex);
  return { ok: true, message: 'Access Code ' + code + ' removed permanently.' };
}

function svcToggleAccessCode_(b) {
  var c = findAccessCode_(b.code);
  if (!c) return fail_('Code not found.');
  var status = lower_(b.status || 'disabled');
  dbUpdate_('codes', c.rowIndex, { status: status });
  return { ok: true, message: 'Access Code ' + upper_(b.code) + ' set to ' + status + '.' };
}

// ---- Academic session management ----
function svcListSessions_() {
  var today = todayMyDate_();
  var list = dbAll_('sessions').map(function (s) {
    var end = toYmd_(s.end_date);
    return {
      session_code: String(s.session_code || ''),
      label: String(s.label || ''),
      start_date: toYmd_(s.start_date),
      end_date: end,
      status: String(s.status || 'active').toLowerCase(),
      expired: !!end && today > end,
      target_classes: normalizeTargetClasses_(s.target_classes)
    };
  });
  return { ok: true, sessions: list };
}

function svcSaveSession_(b) {
  var origCode = cleanCode_(b.original_session_code);
  var code = cleanCode_(b.session_code);
  var start = String(b.start_date || '').trim().slice(0, 10);
  var end = String(b.end_date || '').trim().slice(0, 10);
  if (code.length < 3 || !isYmd_(end)) return fail_('Valid session code and end date (YYYY-MM-DD) required.');
  if (start && !isYmd_(start)) return fail_('Start date must be YYYY-MM-DD.');
  if (start && start > end) return fail_('Start date cannot be after end date.');
  var fields = {
    session_code: code,
    label: String(b.label || code).trim(),
    start_date: start,
    end_date: end,
    status: lower_(b.status) === 'closed' ? 'closed' : 'active',
    target_classes: normalizeTargetClasses_(b.target_classes)
  };
  var target = findSession_(origCode || code);
  if (target) {
    if (origCode && origCode !== code) {
      if (findSession_(code)) return fail_('Target session code ' + code + ' already exists.');
      relinkSession_(origCode, code);
    }
    dbUpdate_('sessions', target.rowIndex, fields);
    return { ok: true, message: 'Academic Session ' + code + ' updated (Classes: ' + fields.target_classes + ').' };
  }
  fields.created_at = new Date().toISOString();
  dbInsert_('sessions', fields);
  return { ok: true, message: 'Academic Session ' + code + ' created (Classes: ' + fields.target_classes + ').' };
}

// Points every access code and student linked to one session at another ('' = unlink).
function relinkSession_(fromCode, toCode) {
  var codes = dbAll_('codes').filter(function (c) { return upper_(c.session_code) === fromCode; });
  var users = dbAll_('users').filter(function (u) { return upper_(u.access_code_used) === fromCode; });
  codes.forEach(function (c) { dbUpdate_('codes', c.rowIndex, { session_code: toCode }); });
  users.forEach(function (u) { dbUpdate_('users', u.rowIndex, { access_code_used: toCode }); });
  return { users: users.length, codes: codes.length };
}

function svcRemoveSession_(b) {
  var code = upper_(b.session_code);
  if (!code) return fail_('Session code is required.');
  var sess = findSession_(code);
  if (!sess) return fail_('Session not found.');
  dbDelete_('sessions', sess.rowIndex);
  var n = relinkSession_(code, '');
  return { ok: true, message: 'Academic Session ' + code + ' removed permanently (unlinked ' + n.users + ' student(s) and ' + n.codes + ' access code(s)).' };
}

function svcToggleSession_(b) {
  var sess = findSession_(b.session_code);
  if (!sess) return fail_('Session not found.');
  var status = lower_(b.status || 'closed');
  dbUpdate_('sessions', sess.rowIndex, { status: status });
  return { ok: true, message: 'Academic Session ' + upper_(b.session_code) + ' set to ' + status.toUpperCase() + '.' };
}

function svcAssignSession_(b) {
  var code = upper_(b.session_code);
  var sess = findSession_(code);
  if (!sess) return fail_('Target Academic Session not found.');
  var classes = normalizeTargetClasses_(b.target_classes !== undefined ? b.target_classes : sess.target_classes);
  var allClasses = classes === 'ALL';
  var classList = allClasses ? [] : classes.split(',');
  var overwrite = b.overwrite !== false;

  var already = 0;
  var students = 0;
  dbAll_('users').forEach(function (u) {
    if (!isStudent_(u)) return;
    if (!allClasses && classList.indexOf(normalizeStudentClass_(u.student_class)) === -1) return;
    var cur = upper_(u.access_code_used);
    if (cur === code) { already++; return; }
    if (!overwrite && cur && cur !== 'ADMIN_ADDED') return;
    dbUpdate_('users', u.rowIndex, { access_code_used: code });
    students++;
  });

  var codes = 0;
  dbAll_('codes').forEach(function (c) {
    var cur = upper_(c.session_code);
    if (cur === code || (!overwrite && cur)) return;
    var label = normalizeStudentClass_(c.label);
    if (!allClasses && !classList.some(function (cls) { return label.indexOf(cls) !== -1; })) return;
    dbUpdate_('codes', c.rowIndex, { session_code: code });
    codes++;
  });

  var alreadyNote = already > 0 ? ' (' + already + ' already in ' + code + ')' : '';
  return { ok: true, message: 'Assigned ' + students + ' student(s)' + alreadyNote + ' and ' + codes + ' access code(s) [Scope: ' + (allClasses ? 'ALL CLASSES' : classes) + '] to session ' + code + '.' };
}

// ===== LAYER 3: DATA ACCESS (Google Sheet, Script Properties, email, Gemini) =====

// Column order here is the column order in the sheet: add new columns at the end only.
// textCols are stored as plain text so Google Sheets does not turn them into Date cells.
var TABLES = {
  users: { sheet: 'Users', cols: ['email', 'password_hash', 'salt', 'role', 'name', 'matric', 'student_class', 'verified', 'status', 'created_at', 'last_login', 'access_code_used'] },
  tacs: { sheet: 'TAC_Codes', cols: ['email', 'tac_code', 'purpose', 'expires_at', 'used', 'created_at'] },
  codes: { sheet: 'Access_Codes', cols: ['code', 'label', 'expires_at', 'status', 'created_at', 'session_code'] },
  records: { sheet: 'Rekod_Kemajuan_Kuiz', cols: ['timestamp', 'matric', 'name', 'student_class', 'topic', 'progress', 'score'] },
  sessions: { sheet: 'Academic_Sessions', cols: ['session_code', 'label', 'start_date', 'end_date', 'status', 'created_at', 'target_classes'], textCols: ['start_date', 'end_date'] },
  chatbot: { sheet: 'Chatbot_Logs', cols: ['timestamp', 'matric', 'name', 'student_class', 'page', 'question', 'topic', 'status', 'source', 'reply_summary'] },
  progress: { sheet: 'Progress_State', cols: ['email', 'state_json', 'updated_at'] }
};

var SHEET_CACHE_ = {};
function dbSheet_(table) {
  if (SHEET_CACHE_[table]) return SHEET_CACHE_[table];
  var def = TABLES[table];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(def.sheet);
  if (!sh) {
    sh = ss.insertSheet(def.sheet);
    sh.appendRow(def.cols);
    sh.getRange(1, 1, 1, def.cols.length).setFontWeight('bold');
  } else if (table === 'codes' || table === 'sessions') {
    // Sheets created before the last column existed get its header added.
    var last = sh.getRange(1, def.cols.length);
    if (String(last.getValue() || '').trim() === '') last.setValue(def.cols[def.cols.length - 1]).setFontWeight('bold');
  }
  SHEET_CACHE_[table] = sh;
  if (table === 'users') seedPrimaryAdmin_();
  return sh;
}

function dbAll_(table) {
  var cols = TABLES[table].cols;
  return dbSheet_(table).getDataRange().getValues().slice(1).map(function (row, i) {
    var o = { rowIndex: i + 2 };
    cols.forEach(function (c, j) { o[c] = row[j] === undefined ? '' : row[j]; });
    return o;
  });
}

function dbInsert_(table, obj) {
  var sh = dbSheet_(table);
  formatTextCols_(table, sh.getLastRow() + 1, obj);
  sh.appendRow(TABLES[table].cols.map(function (c) { return obj[c] === undefined ? '' : obj[c]; }));
}

function dbUpdate_(table, rowIndex, patch) {
  var sh = dbSheet_(table);
  formatTextCols_(table, rowIndex, patch);
  Object.keys(patch).forEach(function (c) {
    sh.getRange(rowIndex, TABLES[table].cols.indexOf(c) + 1).setValue(patch[c]);
  });
}

function dbDelete_(table, rowIndex) {
  dbSheet_(table).deleteRow(rowIndex);
}

function formatTextCols_(table, rowIndex, obj) {
  (TABLES[table].textCols || []).forEach(function (c) {
    if (obj[c] !== undefined) dbSheet_(table).getRange(rowIndex, TABLES[table].cols.indexOf(c) + 1).setNumberFormat('@');
  });
}

// Rekod_Kemajuan_Kuiz exists in two layouts: the current 7 columns and an older 9 columns with
// email, activity and detail. Both are read into, and written from, the same record object.
function recordsUseLegacyLayout_(headerRow) {
  return headerRow.length >= 9 && String(headerRow[1]).trim().toLowerCase() === 'email';
}

// Newest first.
function dbRecords_() {
  var rows = dbSheet_('records').getDataRange().getValues();
  if (rows.length < 2) return [];
  var legacy = recordsUseLegacyLayout_(rows[0]);
  return rows.slice(1).reverse().map(function (row) {
    function s(i) { return String(row[i] || ''); }
    if (legacy) return { timestamp: row[0] || '', email: s(1), name: s(2), matric: s(3), student_class: s(4), activity: s(5), topic: s(6), progress: s(5), score: s(7), detail: s(8) };
    return { timestamp: row[0] || '', matric: s(1), name: s(2), student_class: s(3), topic: s(4), progress: s(5), score: s(6) };
  });
}

function dbInsertRecord_(r) {
  var sh = dbSheet_('records');
  var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  if (recordsUseLegacyLayout_(header)) {
    sh.appendRow([r.timestamp, r.email, r.name, r.matric, r.student_class, r.activity || r.progress || 'Quiz', r.topic, r.score, r.detail]);
  } else {
    sh.appendRow([r.timestamp, r.matric, r.name, r.student_class, r.topic, r.progress || r.activity || '100%', r.score]);
  }
}

// Progress_State keeps one row per student.
function dbLoadProgress_(email) {
  var rows = dbAll_('progress');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).trim().toLowerCase() === email) return rows[i];
  }
  return null;
}

function dbSaveProgress_(email, json) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var existing = dbLoadProgress_(email);
    var now = Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
    if (existing) dbSheet_('progress').getRange(existing.rowIndex, 2, 1, 2).setValues([[json, now]]);
    else dbInsert_('progress', { email: email, state_json: json, updated_at: now });
  } finally { lock.releaseLock(); }
}

// Privacy: no real admin email / lecturer code is written in this public file.
// The primary admin is the Users row marked 'ADMIN' in column L (access_code_used).
// Only for a brand-new, empty sheet: set Script Properties ADMIN_EMAIL, ADMIN_CODE and
// ADMIN_NAME (Apps Script > Project Settings > Script Properties) to seed that row.
function isPrimaryAdmin_(user) {
  var hasAdminRole = String(user.role || '').toLowerCase().indexOf('admin') !== -1;
  if (hasAdminRole && String(user.access_code_used || '').trim().toUpperCase() === 'ADMIN') return true;
  var propEmail = dbGetProp_('ADMIN_EMAIL').toLowerCase();
  return !!propEmail && String(user.email).trim().toLowerCase() === propEmail;
}

function seedPrimaryAdmin_() {
  var propEmail = dbGetProp_('ADMIN_EMAIL').toLowerCase();
  if (!propEmail || dbAll_('users').some(isPrimaryAdmin_)) return;
  dbInsert_('users', { email: propEmail, password_hash: ADMIN_SALTED_HASH, salt: ADMIN_SALT, role: 'admin,staff', name: dbGetProp_('ADMIN_NAME') || 'Administrator', matric: dbGetProp_('ADMIN_CODE').toUpperCase(), student_class: ADMIN_DEPT, verified: 'TRUE', status: 'active', created_at: new Date().toISOString(), last_login: '', access_code_used: 'ADMIN' });
}

var PROPS_CACHE_ = null;
function dbGetProp_(key) {
  if (!PROPS_CACHE_) PROPS_CACHE_ = PropertiesService.getScriptProperties().getProperties() || {};
  return String(PROPS_CACHE_[key] || '').trim();
}

function dbSetProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
  PROPS_CACHE_ = null;
}

function dbTokenSecret_() {
  var s = dbGetProp_('TOKEN_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); dbSetProp_('TOKEN_SECRET', s); }
  return s;
}

function mailSend_(to, subject, body) {
  MailApp.sendEmail({ to: to, subject: '[' + COURSE_TITLE + '] ' + subject, body: body });
}

function mailOwnAddress_() {
  return Session.getEffectiveUser().getEmail();
}

function geminiGenerate_(systemPrompt, userText) {
  var apiKey = dbGetProp_(GEMINI_KEY_PROP);
  if (!apiKey) return { ok: false, reason: 'NO_KEY' };
  var payload = {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userText }] }],
    generationConfig: { temperature: 0.25, maxOutputTokens: 360 }
  };
  var models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  for (var m = 0; m < models.length; m++) {
    try {
      var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + models[m] + ':generateContent?key=' + encodeURIComponent(apiKey);
      var resp = UrlFetchApp.fetch(endpoint, { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true });
      var code = resp.getResponseCode();
      if (code >= 200 && code < 300) {
        var json = JSON.parse(resp.getContentText());
        var cand = json && json.candidates && json.candidates[0];
        var parts = cand && cand.content && cand.content.parts;
        if (parts && parts.length > 0 && parts[0].text) {
          return { ok: true, model: models[m], text: String(parts[0].text).trim() };
        }
      }
    } catch (e) {}
  }
  return { ok: false, reason: 'API_ERROR' };
}
