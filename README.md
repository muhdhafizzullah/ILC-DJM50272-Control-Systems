# DJM50272 - Control Systems ILC (Politeknik Merlimau Melaka)

Interactive Learning Courseware (ILC) for **DJM50272 - Control Systems**, Jabatan Kejuruteraan Mekanikal, Politeknik Merlimau Melaka.

## Live Platform
- **GitHub Pages:** `https://muhdhafizzullah.github.io/ILC-DJM50272-Control-Systems/`
- **Interactive 10-Module Simulator:** `https://muhdhafizzullah.github.io/ILC-DJM50272-Control-Systems/pid_simulator.html`
- **Official Curriculum:** `CI_DJM50272_CONTROL_SYSTEM.pdf` (Session I 2024/2025, 100% Continuous Assessment / 0% Final Exam, 80.0 Hours SLT, CLO1-CLO3)

## Architecture (3-Tier, 100% Static GitHub Pages)
1. **Presentation Tier (Browser):** Static HTML5, CSS3, and Vanilla JS hosted on GitHub Pages. Only `assets/js/api-client.js` communicates with Google Apps Script using `Content-Type: text/plain; charset=utf-8` and verified JSON responses. All `localStorage` keys use prefix `DJM50272_`, and EMQX MQTT Live Sync topics are isolated under `pmm/djm50272/live/` and `pmm/djm50272/page/`.
2. **Logic Tier (`google-sheets/Code.gs`):** 100% Pure-ASCII Google Apps Script organized into `LAYER 1: API` (`GET_ROUTES`/`POST_ROUTES` with `public`/`user`/`staff`/`admin` access) and `LAYER 2: SERVICES` (`svc...`).
3. **Data Tier (`google-sheets/Code.gs` LAYER 3 + Google Sheets):** Only `db...` functions touch the 7 Google Sheet tabs (`Users`, `TAC_Codes`, `Access_Codes`, `Rekod_Kemajuan_Kuiz`, `Progress_State`, `Academic_Sessions`, `Chatbot_Logs`).

## Interactive Control Systems Teaching Simulator (`pid_simulator.html`)
A 100% static, projector- and tablet-friendly 10-module simulator featuring synced sliders + custom number boxes, 3 Question Presets + Custom Question, live step-by-step **Show Answer**, and **Class Quiz Mode** (countdown timer, answer locking, auto-marking, Web Audio beep):

- **Foundation:**
  - **Module 9:** Laplace Transform & Transfer Function (Laplace Pairs, ODE <-> TF, Poles/Zeros & Partial Fractions)
  - **Module 7:** Block Diagram Reduction & Mason's Gain Formula (4 Templates + Step-by-Step SVG)
  - **Module 1:** Open-Loop vs. Closed-Loop Disturbance Rejection
  - **Module 10:** ON/OFF Control & Hysteresis (Cooling Refrigerator & Heating Oven/Water Heater modes, `+/-` band convention, chattering warning)
- **Time Domain:**
  - **Module 2:** First & Second Order Step Response (RK4, damping regimes, 63.2% & Peak markers)
  - **Module 8:** Steady-State Error & System Type (Type 0/1/2, Step/Ramp/Parabolic, `Kp`/`Kv`/`Ka`)
  - **Module 3:** PID Control (P / PI / PID / 3-Curve Compare, Custom Plant, Disturbance)
- **Frequency & Stability:**
  - **Module 4:** Root Locus (s-Plane, custom poles/zeros, animated gain `K`, asymptotes, breakaway)
  - **Module 5:** Bode Plot / Frequency Response (Magnitude & Phase, Gain Margin, Phase Margin)
  - **Module 6:** Stability - Routh-Hurwitz (Numeric & Symbolic Range of `K`, Formula Helper, Special Cases, Pole Plot)

## Embedded Topic Simulation Labs (`assets/js/sims/control-labs.js`)
- **Topic 1:** Open-Loop vs. Closed-Loop Feedback Disturbance Simulator
- **Topic 2:** ON/OFF Control, Differential Gap & Process Lag (`L = d/v`) Simulator + Live PID Controller Tuning Lab
- **Topic 3:** Mass-Spring-Damper Transfer Function `G(s)` & Block Diagram Reduction Lab
- **Topic 4:** 2nd-Order Step Response Live Plotter, Interactive Routh-Hurwitz Stability Checker, and Live Bode Plot & Gain/Phase Margin Simulator

## Platform Governance & Learning Features
- **Admin-Only Topic Lock & Sequential Access Control:** Master Mode (`sequential` vs. `open`) and per-topic overrides (`auto` / `unlocked` / `locked`) managed from `lecturer_dashboard.html`, synced to student browsers every 2 minutes with pre-paint protection and `Locked by Lecturer` indicators.
- **Malaysia Timezone (`Asia/Kuala_Lumpur`) Timestamps:** All Google Sheets logs, dashboard tables, student activity timelines, and CSV exports are standardized to `YYYY-MM-DD HH:mm:ss` (MYT).
- **1-Click Login & Registration Error Guidance:** Instant **Go to Login**, **Reset Password**, and **Go to Register** buttons with pre-filled Matric/Email fields on duplicate registration, wrong password, or account-not-found errors.
- **Tutorial Practice Schedule & Extra Practice Mode:** Admin/Staff can schedule Topics 1-4 Paper-Work Auto-Checker tutorials by Academic Session or Start/End dates; students can generate unlimited randomized **Extra Practice** sets after official submission without overwriting official cloud records.
- **AI Control Systems Study Assistant:** Expanded EN & BM engineering terminology with `isDefinitionQuery()` passthrough to Gemini AI (Rule 1b) and built-in offline Knowledge Base fallback.
- **Mobile In-App Browser Login Stability:** Dual `document.cookie` + `sessionStorage` session markers prevent unexpected logouts in WhatsApp/Telegram/Safari in-app browsers, while `Access_Codes` expiry gates new registrations only.

## Quality Assurance
Run the automated QA audit before every commit:
```bash
node quality_check.js
```
Expected output: `Total failures: 0`.
