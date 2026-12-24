# DJM50272 - Control Systems ILC | Project Handoff & Continuity Log

## 1. Project Overview
- **Course:** DJM50272 - Control Systems (Semester 5 / Year 3, 2 Credits, Prerequisite: None)
- **Institution:** Jabatan Kejuruteraan Mekanikal, Politeknik Merlimau Melaka
- **Curriculum Reference:** `CI_DJM50272_CONTROL_SYSTEM.pdf` (Version `06062024_1_Effective: Session_I_2024/2025`, 100% Continuous Assessment / 0% Final Exam, 80.0 Hours Total SLT, CLO1-CLO3)
- **Repository:** `https://github.com/muhdhafizzullah/ILC-DJM50272-Control-Systems`
- **Google Sheet (Auth & Progress DB):** `https://docs.google.com/spreadsheets/d/1aRXoq83iSOfYEh2AGsFtdQj2OAS2TU4NQmg4r0rE96U/edit?usp=sharing`
- **Apps Script Web App URL:** `https://script.google.com/a/macros/pmm.edu.my/s/AKfycbwA3El4gFPc-1cbd_7miqOVD8Ko36dOk9XzoA4XCGwClJhAcWQ_nAHvS7jm4NW2figr/exec`
- **Architecture:** 3-Tier, 100% Static GitHub Pages (HTML5, CSS3, Vanilla JS) + Google Apps Script (`google-sheets/Code.gs`) + Google Sheets (7 tabs) + EMQX MQTT Live Sync (`pmm/djm50272/live/` & `pmm/djm50272/page/`)

## 2. Deployment Checklist (Google Apps Script & GitHub Pages)
1. **Open the DJM50272 Auth DB Google Sheet** linked above (all 7 tabs auto-create on first run: `Users`, `TAC_Codes`, `Access_Codes`, `Rekod_Kemajuan_Kuiz`, `Progress_State`, `Academic_Sessions`, `Chatbot_Logs`).
2. Open **Extensions > Apps Script**, paste the entire `google-sheets/Code.gs` (Pure-ASCII, starts with `var` on line 1), and click **Deploy > New deployment > Web app** (Execute as: Me, Who has access: Anyone).
3. Copy the `/exec` Web App URL and either:
   - Paste it into `AUTH_API_URL` inside `assets/js/auth-config.js`, OR
   - Share it via `?api=<WEB_APP_URL>` invite link (auto-synced into `localStorage` key `DJM50272_api_url_v1`).
4. *(Optional)* To enable Gemini AI responses in the Control Systems Study Assistant, add `GEMINI_API_KEY` in Apps Script **Project Settings > Script Properties**. Without a key, the chatbot automatically falls back to its built-in Control Systems Knowledge Base.
5. Enable **GitHub Pages** on branch `main` (root `/`) in repository Settings.
6. Whenever `google-sheets/Code.gs` is modified, always redeploy in Apps Script as a **New version** (same `/exec` URL).

## 3. Build Status
- [x] Official syllabus & CI parsed (`topic1.html` through `topic4.html` + Practical/Simulation Labs)
- [x] Core security & QA guardrails (`GEMINI.md`, `.gitignore`, `quality_check.js`)
- [x] 3-Tier Pure-ASCII Google Apps Script backend (`google-sheets/Code.gs`)
- [x] Core JS architecture (`auth-config.js`, `api-client.js`, `auth.js`, `tracker.js`, `quiz.js`, `calc-checker.js`, `task-telemetry.js`, `live-page-sync.js`, `control-chatbot.js`, `app.js`, `search-data.js`)
- [x] Portal & Management Pages (`login.html`, `lecturer_dashboard.html`, `student_analytics.html`, `my_achievements.html`, `interactive_slides.html`)
- [x] Curriculum Pages (`index.html`, `topic1.html`, `topic2.html`, `topic3.html`, `topic4.html`, `glossary.html`)
- [x] Interactive Control Systems Simulation Labs (`assets/js/sims/control-labs.js`: Open/Closed-Loop Disturbance, Block Diagram & Transfer Function / Mass-Spring-Damper & Thermal, 2nd-Order Step Response Plotter, Routh-Hurwitz Stability Checker, Live PID Controller Tuning Lab)
- [x] Official v2026 slide PDFs added to `Materials/01-slide/` and linked in `interactive_slides.html` (T1: 55p, T2: 77p, T3: 65p, T4: 85p; `*.pptx` and `Materials/02-ebook/` excluded via `.gitignore`)
- [x] Standalone Interactive Teaching Simulator (`pid_simulator.html`, 100% static single-file bundle with `?view=` deep links) embedded across all 4 topics and Home (`index.html`, `topic1.html?view=open-vs-closed`, `topic2.html?view=closed-loop-pid`, `topic3.html?view=first-vs-second`, `topic4.html?view=root-locus` & `view=bode-plot`) with Fullscreen Projector / Tablet mode links

