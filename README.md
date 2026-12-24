# DJM50272 - Control Systems ILC (Politeknik Merlimau Melaka)

Interactive Learning Courseware (ILC) for **DJM50272 - Control Systems**, Jabatan Kejuruteraan Mekanikal, Politeknik Merlimau Melaka.

## Live Platform
- **GitHub Pages:** `https://muhdhafizzullah.github.io/ILC-DJM50272-Control-Systems/`
- **Official Curriculum:** `CI_DJM50272_CONTROL_SYSTEM.pdf` (Session I 2024/2025, 100% Continuous Assessment / 0% Final Exam, 80.0 Hours SLT, CLO1-CLO3)

## Architecture (3-Tier, 100% Static GitHub Pages)
1. **Presentation Tier (Browser):** Static HTML5, CSS3, and Vanilla JS hosted on GitHub Pages. Only `assets/js/api-client.js` communicates with Google Apps Script using `Content-Type: text/plain; charset=utf-8` and verified JSON responses. All `localStorage` keys use prefix `DJM50272_`, and EMQX MQTT Live Sync topics are isolated under `pmm/djm50272/live/` and `pmm/djm50272/page/`.
2. **Logic Tier (`google-sheets/Code.gs`):** 100% Pure-ASCII Google Apps Script organized into `LAYER 1: API` (`GET_ROUTES`/`POST_ROUTES` with `public`/`user`/`staff`/`admin` access) and `LAYER 2: SERVICES` (`svc...`).
3. **Data Tier (`google-sheets/Code.gs` LAYER 3 + Google Sheets):** Only `db...` functions touch the 7 Google Sheet tabs (`Users`, `TAC_Codes`, `Access_Codes`, `Rekod_Kemajuan_Kuiz`, `Progress_State`, `Academic_Sessions`, `Chatbot_Logs`).

## Interactive Control Systems Simulation Labs (`assets/js/sims/control-labs.js`)
- **Topic 1:** Open-Loop vs. Closed-Loop Feedback Disturbance Simulator
- **Topic 2:** ON/OFF Control, Differential Gap & Process Lag (`L = d/v`) Simulator + Live PID Controller Tuning Lab
- **Topic 3:** Mass-Spring-Damper Transfer Function `G(s)` & Block Diagram Reduction Lab
- **Topic 4:** 2nd-Order Step Response Live Plotter, Interactive Routh-Hurwitz Stability Checker, and Live Bode Plot & Gain/Phase Margin Simulator

## Quality Assurance
Run the automated QA audit before every commit:
```bash
node quality_check.js
```
Expected output: `Total failures: 0`.
