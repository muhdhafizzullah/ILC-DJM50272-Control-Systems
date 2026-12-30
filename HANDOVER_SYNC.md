# DJM50272 - Control Systems ILC | Platform Sync Handover Log

## Sync Summary (Aligned with ILC-DJJ20263-EET Platform Upgrades)
All 6 platform upgrades have been synchronized into **DJM50272 - Control Systems** while preserving the DJM50272 course title, `DJM50272_` localStorage/cookie namespace, official 4-topic syllabus, 100% English UI, 3-tier architecture, and 100% pure-ASCII `google-sheets/Code.gs`.

### 1. Admin-Only Topic Lock & Sequential Access Control
- **`google-sheets/Code.gs`:** Added Script Property `TOPIC_LOCK_CONFIG`, `sanitizeTopicLocks_()`, `getTopicLocks_()`, returned `topic_locks` in `GET ?action=get_settings`, and added Admin-only `POST action: 'admin_set_topic_locks'`.
- **`assets/js/auth.js`:** Cached `topic_locks` in `DJM50272_topic_locks_v1`, synced `get_settings` every **2 minutes**, added `getTopicLockStatus()` / `isTopicUnlocked()` supporting Master Mode (`sequential` vs `open`) and per-topic overrides (`auto` / `unlocked` / `locked`), and enforced pre-paint redirect to `index.html?topic_locked=<N>` (or `?topic_seq=<N>`). Staff/Admin always bypass.
- **`assets/js/tracker.js`:** Added `⛔ Locked by Lecturer` badges + toast alerts, `?topic_locked=<N>` / `?topic_seq=<N>` notice banner on `index.html`, and automatic hiding of sequential restriction banners when `open` mode is active.
- **`lecturer_dashboard.html`:** Added Section `1D` (**Topic Lock & Sequential Access Control - Admin Only**) + Quick Menu link `🔓 Topic Locks` with Master Mode selector, Topic 2-4 per-topic overrides, 1-click **Unlock All Topics** & **Sequential Lock (Default)** buttons, and **Save Topic Locks**.

### 2. Malaysia Timezone (`Asia/Kuala_Lumpur`) Timestamp Standardization
- **`google-sheets/Code.gs`:** Added `nowMyTs_()` and `toMyTs_(val)` (`yyyy-MM-dd HH:mm:ss` in `Asia/Kuala_Lumpur`) and applied across `svcLogin_` (`last_login`), `svcRegister_`, `svcAddUser_`, `svcLogProgress_`, `svcListRecords_`, `svcListAll_`, `svcChatbotAsk_`, `svcListChatbotLogs_`, `listUsers_`, `svcGetProgress_`, and `dbSaveProgress_`.
- **`lecturer_dashboard.html` & `student_analytics.html`:** Added `formatMyTimestamp(raw)` using `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur', ... })` across Progress Records, Chatbot Logs, Last Login, Activity Timeline modal, and all CSV exports.

### 3. 1-Click Action Guidance for Login & Registration Errors
- **`google-sheets/Code.gs`:** Distinguished `Account not found. Please register first.` vs `Incorrect password. Please try again or reset your password.` in `svcLogin_()`.
- **`login.html`:** Added step-by-step guidance box with 1-click buttons:
  - Duplicate registration (`already registered`): **🔑 Go to Login** (auto-fills Matric/Email, focuses password) + **🔁 Reset Password** (auto-fills Email).
  - Login `Incorrect password`: **🔁 Reset Password**.
  - Login `Account not found`: **📝 Go to Register** (auto-fills Matric/Email).

### 4. Tutorial Practice Scheduling & Random Extra Practice Generator
- **`google-sheets/Code.gs`:** Added Script Property `TUTORIAL_SCHEDULE_CONFIG`, `sanitizeTutorialSchedule_()`, `getTutorialSchedule_()`, returned `tutorial_schedule` in `GET ?action=get_settings`, and added Staff/Admin `POST action: 'admin_set_tutorial_schedule'`.
- **`lecturer_dashboard.html`:** Added Section `1E` (**Tutorial & Paper-Work Practice Schedule**) + Quick Menu link `🗓️ Tutorial Schedule` with per-topic mode (`Always Open`, `Scheduled`, `Locked`), Academic Session selector (auto-fills Start/End dates), and custom Start/End dates.
- **`assets/js/calc-checker.js`:** Enforced tutorial schedule gating (Staff/Admin bypass), fixed `DJMTracker.logRecord` argument format, and added **🎲 Generate New Random Set (Extra Practice)** so students can generate unlimited randomized practice sets after official completion without overwriting their official cloud submission record.

### 5. Study Assistant Short Term & Definition Query Support
- **`assets/js/control-chatbot.js`:** Expanded EN & BM Control Systems engineering keywords, added `isDefinitionQuery()` passthrough to Gemini AI for short definition prompts (`maksud`, `apa itu`, `apakah`, `definisi`, `terangkan`, `beza`, `what is`, `define`, `explain`, etc.), and fixed `DJJAuth.loadSession()` token lookup.
- **`google-sheets/Code.gs`:** Added Rule 1b to `CHATBOT_SYSTEM_PROMPT` instructing Gemini AI to always explain short technical/engineering terms within the DJM50272 Control Systems syllabus context.

### 6. Student Login Stability Improvements
- **`google-sheets/Code.gs`:** Confirmed `Access_Codes` expiry/disabled checks apply strictly to new registration (`checkCode_`), while existing student cohort access is governed solely by `Academic_Sessions` (`checkBatchSessionAccess_`).
- **`assets/js/auth.js`:** Added `sessionStorage` backup (`DJM50272_browser_session_ss`) alongside `document.cookie` so mobile in-app browsers (WhatsApp/Telegram/iOS Safari) do not accidentally log students out.

## Required Action After Sync
- **Redeploy `google-sheets/Code.gs` as a New Version** in Google Apps Script (**Deploy > Manage deployments > Edit > Version: New version > Deploy**) so the new endpoints (`admin_set_topic_locks`, `admin_set_tutorial_schedule`), MYT timestamps, updated login errors, and Gemini Rule 1b go live.
