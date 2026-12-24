# DJM50272 - Control Systems ILC Project Rules (Politeknik Merlimau Melaka)

## Non-Negotiable Guardrails
1. **Zero Dummy Data Rule:** Never seed or leave dummy student accounts, dummy quiz records, or dummy access codes in the repository or Google Sheet.
2. **Zero Plaintext Passwords:** Never write plaintext passwords in any repository file. Store lecturer/admin credentials ONLY as precomputed SHA-256 hex hashes (`ADMIN_SHA256` in `assets/js/auth-config.js`, `ADMIN_SALT` + `ADMIN_SALTED_HASH` in `google-sheets/Code.gs`).
3. **100% English ILC Content:** All user-facing ILC web content (notes, interactive simulations, quizzes, Paper-Work Auto-Checker, Login Portal, Lecturer Dashboard, Student Analytics, Achievements, Live Slides, and `Code.gs` email templates) must be in clear English. Keep official institution names (*Politeknik Merlimau Melaka*) and Google Sheet tab `Rekod_Kemajuan_Kuiz` intact.
4. **GitHub Pages Only (100% Static):** Keep the site 100% static (HTML5, CSS3, Vanilla JS). No React, Next.js, Streamlit, or Vercel dependencies.
5. **Pure-ASCII `Code.gs`:** `google-sheets/Code.gs` must be 100% pure ASCII and start directly with `var` on line 1 (no leading `/**` block comment).
6. **Three-Tier Architecture (No Layer Skipping):**
   - Browser: Only `assets/js/api-client.js` calls the Apps Script Web App using `Content-Type: text/plain; charset=utf-8` and verifies real JSON responses (never use `mode: 'no-cors'`).
   - Server (`google-sheets/Code.gs`): Organized strictly into `LAYER 1: API` (`GET_ROUTES`/`POST_ROUTES` with `public`/`user`/`staff`/`admin` access), `LAYER 2: SERVICES` (`svc...`), and `LAYER 3: DATA ACCESS` (`db...` touching Google Sheets `Users`, `TAC_Codes`, `Access_Codes`, `Rekod_Kemajuan_Kuiz`, `Progress_State`, `Academic_Sessions`, `Chatbot_Logs`).
7. **Full DJM50272 Namespace Isolation:**
   - All `localStorage` keys must use prefix `DJM50272_` (isolated per logged-in user).
   - All MQTT Live Sync topics must use `pmm/djm50272/live/<ROOM_CODE>` (Live Slides) and `pmm/djm50272/page/<ROOM_CODE>` (Live Page Sync) on `wss://broker.emqx.io:8084/mqtt`.
8. **Strict Student vs. Admin/Staff Separation:** In `lecturer_dashboard.html`, keep `studentsTbody` (`role === 'student'`) strictly separate from `staffTbody` (`admin`/`staff`). KPI counts (`Registered Students`, `Active Classes`) must exclude `admin`, `staff`, `suspended`, and `JKM`/`JKMPMM`.
9. **Admin-Only User Management CRUD:** Restrict Add, Edit, Role (`student`/`staff`/`admin,staff`), Status (`active`/`suspended`), and Remove user actions strictly to `admin` accounts, protecting the primary admin and self from deletion, demotion, or suspension.
10. **Auto-UPPERCASE & Student Class Normalization:** Enforce UPPERCASE for Full Name, Matric No., and Class across `login.html`, `lecturer_dashboard.html`, `student_analytics.html`, and `google-sheets/Code.gs`. Normalize student class codes with `.toUpperCase().replace(/[^A-Z0-9]/g, '')`.
11. **Zero Real User IDs or Emails:** Never write any real user ID or email in placeholders, labels, error messages, comments, docs, `auth-config.js`, or `Code.gs`.
12. **Zero Em-Dash Guardrail:** Never use em-dash characters or HTML em-dash entities anywhere in HTML, JS, CSS, or documentation files.
13. **Official DJM50272 Curriculum & Citations:** Align 100% with the official `CI_DJM50272_CONTROL_SYSTEM.pdf` (Session I 2024/2025, 4 Theory Topics + Practical Work, 100% CA / 0% FE, 80.0h SLT, CLO1-CLO3). Every content page must include a `card-sources` section citing Nise (2020), Dorf & Bishop (2021), Khalil (2023), Bolton (2019), and Golnaraghi & Kuo (2017).
14. **Clean Repo & `.gitignore` Hygiene:** Exclude `Materials/02-ebook/` and `*.pptx` via `.gitignore`. Store slide PDFs in `Materials/01-slide/`.
15. **Mandatory QA Verification:** Run `node quality_check.js` and ensure `Total failures: 0` before every commit and push.
16. **Cross-PC Continuity (`HANDOFF.md`):** Update `HANDOFF.md` after every major milestone and remind the user to redeploy `google-sheets/Code.gs` as a New Version whenever backend code changes.
