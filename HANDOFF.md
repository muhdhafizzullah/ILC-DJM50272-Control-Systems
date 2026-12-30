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
- [x] **10-Module Interactive Control Systems Teaching Simulator (`pid_simulator.html`)**: 100% static single-file bundle (compiled via Vite single-file build, zero runtime external dependencies, `?view=` deep links) embedded across all 4 topics and Home with Fullscreen Projector / Tablet touch support.

## 4. Interactive Teaching Simulator (`pid_simulator.html`) - 10-Module Suite
All 10 modules share a unified bright minimalist theme (white background, teal primary, orange accent, uniform typography, `+` / `-` outside summing junctions), synced sliders + editable number boxes, **3 Question Presets + Custom Question**, **Show Answer** step-by-step live derivation, and **Class Quiz Mode** (5/10 min large MM:SS countdown timer, Pause / +1 Min / End Now / Reset, answer locking, tolerance marking, Web Audio timeout beep).

Organized in teaching order across 3 menu groups + a 10-card Home Screen:
- **FOUNDATION:**
  - **Module 9 - Laplace Transform & Transfer Function:** 3 tabs (Interactive Laplace Pairs + Properties, ODE <-> Transfer Function step-by-step with zero-IC toggle, Poles/Zeros & Response with partial fractions).
  - **Module 7 - Block Diagram Reduction:** 4 templates (Series, Parallel, Feedback, Multi-Loop) with step-by-step SVG reduction + **Mason's Gain Formula** cross-check tab.
  - **Module 1 - Open-Loop vs Closed-Loop:** Disturbance rejection simulator (`K`, `T`, `Kp`, `d` at `t = 5 s`) with Tank Level, Refrigerator, and DC Motor presets.
  - **Module 10 - ON/OFF Control & Hysteresis:** Cooling (Refrigerator, reverse-acting) & Heating (Oven / Water Heater, direct-acting) mode toggle, `+/-` half-band UI convention (engine uses total width `2 * halfBand`), relay switching count, duty cycle, and zero-band chattering warning.
- **TIME DOMAIN:**
  - **Module 2 - First & Second Order Response:** `dt = 0.005 s` RK4 simulation, First/Second/Compare Both modes, live damping badge (Undamped / Underdamped / Critically Damped / Overdamped), 63.2% and Peak markers.
  - **Module 8 - Steady-State Error & System Type:** Type 0/1/2 unity-feedback analysis for Step, Ramp, and Parabolic inputs with `Kp`/`Kv`/`Ka` cards, error graph, and interactive System Type reference table.
  - **Module 3 - PID Control:** P / PI / PID / 3-Curve Compare mode, editable Custom Plant `b0 / (a2 s^2 + a1 s + a0)`, disturbance toggle + size, anti-windup, and live metrics table.
- **FREQUENCY & STABILITY:**
  - **Module 4 - Root Locus:** Interactive s-plane with custom poles/zeros, log-spaced locus solver, animated K sweep, asymptotes, centroid, breakaway points, K-at-cursor tooltip, and stability range.
  - **Module 5 - Bode Plot / Frequency Response:** Log-frequency magnitude (dB) and phase (deg) plots with Gain Margin (dB), Phase Margin (deg), crossover frequencies (`w_gc`, `w_pc`), and stability badge.
  - **Module 6 - Stability - Routh-Hurwitz:** Mode A (Numeric Coefficients, degree 2-5) and Mode B (Symbolic Find Range of K) with step-by-step row reveal, click-to-inspect cell formula helper, special cases (first-column zero epsilon & row-of-zeros auxiliary equation), and live s-plane pole plot.

## 5. Recent Milestones & Verification Log
- **Platform Sync (Latest, see `HANDOVER_SYNC.md`):** Synced all 6 ILC platform upgrades (Admin-Only Topic Lock & Sequential Access Control, Malaysia Timezone `Asia/Kuala_Lumpur` timestamp standardization, 1-Click Login/Registration error guidance, Tutorial Practice Scheduling + Random Extra Practice mode, Study Assistant `isDefinitionQuery()` + Gemini Rule 1b, and `sessionStorage` + cookie login stability). **Reminder:** Redeploy `google-sheets/Code.gs` as a **New version** in Apps Script.
- **`054bff1`:** Upgraded Module 10 (ON/OFF Control & Hysteresis) with `+/-` hysteresis band UI convention (zero `Band/2` shown to students) and direct-acting **Heating - Oven / Water Heater** mode (`65/55 C` thresholds, `+/-5.0 C` band, `18` switches, `1327` chattering switches at band `0`), preserving Cooling Q1 regression (`5.0/3.0 C`, `30` switches; band `0`: `900` switches).
- **`69712d4`:** Master Audit & Integration across all 10 modules (Home Screen, 3-group teaching menu, upgraded Module 5 Bode Plot, initial Module 10 ON/OFF Hysteresis, full regression pass).
- **`436f5cd`:** Added Module 8 (Steady-State Error & System Type) and Module 9 (Laplace Transform & Transfer Function).
- **`4740b5f`:** Expanded Live Time-Domain Step Response full-width and docked System Parameters & Mode controls below graph.
- **`e281118` / `5f1998c` / `6133792`:** Added Module 7 (Block Diagram Reduction & Mason's Gain Formula), Module 6 (Routh-Hurwitz), and Module 4 (Root Locus).
- **Latest QA Verification:** `node quality_check.js` -> `Total failures: 0`; zero em-dash characters across all repository files including `pid_simulator.html`.
