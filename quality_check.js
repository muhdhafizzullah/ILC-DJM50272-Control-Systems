const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = __dirname;
let failures = 0;

function check(cond, msg) {
  if (cond) console.log('PASS:', msg);
  else { console.error('FAIL:', msg); failures++; }
}

console.log('=== DJM50272 CONTROL SYSTEMS ILC AUTOMATED QUALITY CHECK ===');

const htmlPages = [
  'login.html', 'index.html', 'lecturer_dashboard.html', 'student_analytics.html', 'my_achievements.html',
  'topic1.html', 'topic2.html', 'topic3.html', 'topic4.html', 'glossary.html', 'interactive_slides.html'
];

// 1. HTML pages, auth gate, PMM branding, zero raw LaTeX, valid inline JS
check(fs.existsSync(path.join(root, 'assets/img/pmm-logo.png')) && fs.existsSync(path.join(root, 'pmm-logo.png')), 'pmm-logo.png asset exists');

for (const p of htmlPages) {
  const full = path.join(root, p);
  check(fs.existsSync(full), `${p} exists`);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  check(/auth-config\.js"><\/script>\s*<script src="assets\/js\/api-client\.js"><\/script>\s*<script src="assets\/js\/auth\.js"/.test(txt), `${p} loads unified auth gate (auth-config, api-client, auth in order)`);
  check(!/\\\(|\\\)|\$\$/.test(txt), `${p} has zero raw LaTeX delimiters`);
  if (p !== 'interactive_slides.html') {
    check(txt.includes('pmm-logo.png'), `${p} includes PMM logo`);
  }
  let inlineIdx = 0;
  for (const m of txt.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    inlineIdx++;
    try {
      new vm.Script(m[1], { filename: `${p}#inline${inlineIdx}` });
      check(true, `${p} inline script #${inlineIdx} valid JS syntax`);
    } catch (e) {
      check(false, `${p} inline script #${inlineIdx} syntax error: ${e.message}`);
    }
  }
}

// 2. Official 4-Topic DJM50272 structure, source citations, simulations & auto-checkers
for (const citedPage of ['index.html', 'glossary.html', 'topic1.html', 'topic2.html', 'topic3.html', 'topic4.html']) {
  const full = path.join(root, citedPage);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  check(txt.includes('card-sources'), `${citedPage} includes Sources & Citations card`);
}
if (fs.existsSync(path.join(root, 'index.html'))) {
  const homeTxt = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  check(homeTxt.includes('Continuous Assessment (CA): 100%') && homeTxt.includes('80.0 Hours'), 'index.html includes official CA (100%) and SLT (80.0 Hours) metadata');
}
for (const tp of ['topic1.html', 'topic2.html', 'topic3.html', 'topic4.html']) {
  const full = path.join(root, tp);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  check(txt.includes('data-djm-lab='), `${tp} includes Interactive Control Systems Simulation Lab`);
  check(txt.includes('data-djm-checker='), `${tp} includes Paper-Work Auto-Checker`);
}

// 3. Required JS assets & syntax
const jsFiles = [
  'assets/js/auth-config.js', 'assets/js/api-client.js', 'assets/js/auth.js', 'assets/js/tracker.js',
  'assets/js/quiz.js', 'assets/js/app.js', 'assets/js/calc-checker.js', 'assets/js/task-telemetry.js',
  'assets/js/live-page-sync.js', 'assets/js/control-chatbot.js', 'assets/js/search-data.js',
  'assets/js/sims/control-labs.js'
];
for (const jf of jsFiles) {
  const full = path.join(root, jf);
  check(fs.existsSync(full), `${jf} exists`);
  if (fs.existsSync(full)) {
    try {
      new vm.Script(fs.readFileSync(full, 'utf8'), { filename: jf });
      check(true, `${jf} valid JS syntax`);
    } catch (e) {
      check(false, `${jf} syntax error: ${e.message}`);
    }
  }
}

// 4. Pure-ASCII Code.gs & Three-Tier Server Architecture
const codeGsPath = path.join(root, 'google-sheets/Code.gs');
check(fs.existsSync(codeGsPath), 'google-sheets/Code.gs exists');
if (fs.existsSync(codeGsPath)) {
  const gs = fs.readFileSync(codeGsPath, 'utf8');
  check(/^var\s/.test(gs), 'Code.gs starts directly with var on line 1 (no leading /** comment)');
  const nonAscii = [...gs].filter(c => c.charCodeAt(0) > 127);
  check(nonAscii.length === 0, 'Code.gs is 100% pure ASCII');
  try {
    new vm.Script(gs, { filename: 'google-sheets/Code.gs' });
    check(true, 'Code.gs valid JS syntax');
  } catch (e) {
    check(false, 'Code.gs syntax error: ' + e.message);
  }
  for (const tab of ['Users', 'TAC_Codes', 'Access_Codes', 'Rekod_Kemajuan_Kuiz', 'Progress_State', 'Academic_Sessions', 'Chatbot_Logs']) {
    check(gs.includes(`'${tab}'`), `Code.gs auto-creates ${tab} tab`);
  }
  const layerParts = gs.split(/^\/\/ ===== LAYER [123]: .*=====\r?$/m).map(t => t.replace(/^\s*\/\/.*$/gm, ''));
  check(layerParts.length === 4, 'Code.gs has LAYER 1 (API), LAYER 2 (services) and LAYER 3 (data access) in order');
  if (layerParts.length === 4) {
    const [, apiLayer, serviceLayer, dataLayer] = layerParts;
    const dataOnly = /SpreadsheetApp|PropertiesService|LockService|MailApp|UrlFetchApp|\bSession\.|\.getRange\(|\.getDataRange\(|\.appendRow\(|\.deleteRow\(/;
    check(!dataOnly.test(apiLayer) && !/\b(db[A-Z]\w*_|mailSend_|geminiGenerate_)\(/.test(apiLayer), 'Code.gs API layer never reaches data layer directly');
    check(!dataOnly.test(serviceLayer) && !/ContentService|\bout_\(/.test(serviceLayer), 'Code.gs service layer uses no sheet, storage, mail or HTTP output API directly');
    check(!/ContentService|\bout_\(|\bsvc[A-Z]\w*_\(/.test(dataLayer), 'Code.gs data layer never calls layers above it');
    const routes = [...apiLayer.matchAll(/^  '([a-z_]+)': \{ access: '(\w+)', run: (\w+) \}/gm)];
    check(routes.length > 30 && routes.every(r => ['public', 'user', 'staff', 'admin'].includes(r[2]) && serviceLayer.includes(`function ${r[3]}(`)), 'Code.gs: every route declares access level and has a service');
    check(routes.every(r => r[2] !== 'public' || !/^admin_|progress|record|chatbot|list/.test(r[1])), 'Code.gs: no admin, progress, record or list route is public');
  }
}

// 5. Three-Tier Browser Architecture & DJM50272 Namespace Isolation
const allClientFiles = [...htmlPages, ...jsFiles];
for (const f of allClientFiles) {
  const full = path.join(root, f);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  if (f !== 'assets/js/api-client.js') {
    check(!/\bfetch\((?!'google-sheets\/Code\.gs')/.test(txt), `${f} makes no direct server fetch (api-client.js only)`);
  }
  check(!/no-cors/i.test(txt), `${f} never uses mode: no-cors`);
  check(!/djj40352/i.test(txt), `${f} has zero leaked DJJ40352 namespace references`);
}
if (fs.existsSync(path.join(root, 'assets/js/auth.js'))) {
  const authTxt = fs.readFileSync(path.join(root, 'assets/js/auth.js'), 'utf8');
  check(authTxt.includes('DJM50272_last_active') && authTxt.includes('DJM50272_idle_logout_min'), 'auth.js uses DJM50272_ namespace for idle auto-logout');
}
if (fs.existsSync(path.join(root, 'assets/js/api-client.js'))) {
  const apiTxt = fs.readFileSync(path.join(root, 'assets/js/api-client.js'), 'utf8');
  check(apiTxt.includes('DJM50272_api_url_v1') && apiTxt.includes('text/plain; charset=utf-8'), 'api-client.js uses DJM50272_ namespace and text/plain; charset=utf-8');
}
if (fs.existsSync(path.join(root, 'interactive_slides.html'))) {
  const slidesTxt = fs.readFileSync(path.join(root, 'interactive_slides.html'), 'utf8');
  check(slidesTxt.includes('pmm/djm50272/live/'), 'interactive_slides.html uses isolated pmm/djm50272/live/ MQTT topic');
  const slidePdfs = [
    'Materials/01-slide/DJM50272_Topic1_IntroductionToControlSystem.pdf',
    'Materials/01-slide/DJM50272_Topic2_ControllerPrinciple.pdf',
    'Materials/01-slide/DJM50272_Topic3_TransferFunction.pdf',
    'Materials/01-slide/DJM50272_Topic4_StabilityPerformanceTest.pdf'
  ];
  for (const pdfRel of slidePdfs) {
    check(slidesTxt.includes(pdfRel) && fs.existsSync(path.join(root, pdfRel)), `Live Slides PDF exists & linked: ${pdfRel}`);
  }
}
if (fs.existsSync(path.join(root, 'assets/js/live-page-sync.js'))) {
  const lpsTxt = fs.readFileSync(path.join(root, 'assets/js/live-page-sync.js'), 'utf8');
  check(lpsTxt.includes('pmm/djm50272/page/'), 'live-page-sync.js uses isolated pmm/djm50272/page/ MQTT topic');
}

// 6. Lecturer Dashboard strict separation & CRUD
if (fs.existsSync(path.join(root, 'lecturer_dashboard.html'))) {
  const dashTxt = fs.readFileSync(path.join(root, 'lecturer_dashboard.html'), 'utf8');
  check(dashTxt.includes('id="studentsTbody"') && dashTxt.includes('id="staffTbody"'), 'lecturer_dashboard.html separates Student table and Admin/Staff table');
  check(dashTxt.includes('isStudentRole') && dashTxt.includes('isStaffOrAdminRole'), 'lecturer_dashboard.html strictly filters student vs admin/staff roles');
  check(dashTxt.includes('id="kpiStudents"') && dashTxt.includes('id="kpiRecords"') && dashTxt.includes('id="kpiClasses"') && dashTxt.includes('id="kpiCodes"'), 'lecturer_dashboard.html includes all 4 KPI cards');
  check(dashTxt.includes('admin_add_user') && dashTxt.includes('admin_edit_user') && dashTxt.includes('admin_remove_user'), 'lecturer_dashboard.html includes Admin User CRUD');
  check(dashTxt.includes('admin_create_session') && dashTxt.includes('admin_edit_session') && dashTxt.includes('admin_remove_session'), 'lecturer_dashboard.html includes Academic Session Manager');
  check(dashTxt.includes('admin_create_access_code') && dashTxt.includes('admin_edit_access_code') && dashTxt.includes('admin_remove_access_code'), 'lecturer_dashboard.html includes Access Code Manager');
}

// 7. Security, Privacy & .gitignore
const giPath = path.join(root, '.gitignore');
check(fs.existsSync(giPath) && fs.readFileSync(giPath, 'utf8').includes('Materials/02-ebook/') && fs.readFileSync(giPath, 'utf8').includes('*.pptx'), '.gitignore excludes Materials/02-ebook/ and *.pptx');

const scanFiles = [...htmlPages, ...jsFiles, 'google-sheets/Code.gs', 'GEMINI.md', 'HANDOFF.md'];
const forbidden = ['Pmm2022' + '@hafiz', 'dummy@student', 'test_student@', 'muhdhafizzullah' + '@pmm', 'Code (' + 'JMHZ)', 'Staff (' + 'JMHZ)', '14DKM24' + 'F1001'];
for (const sf of scanFiles) {
  const full = path.join(root, sf);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  for (const secret of forbidden) {
    check(!txt.includes(secret), `${sf} clean of forbidden secret/dummy token`);
  }
}

// 8. Zero em-dash guardrail across all ILC HTML, JS, CSS, Docs & Fallback notes
const fallbackFiles = [1, 2, 3, 4].map(t => `fallback-content/topic${t}-notes-and-quiz.txt`);
for (const ff of fallbackFiles) {
  check(fs.existsSync(path.join(root, ff)), `${ff} exists`);
}
const emDashFiles = [...htmlPages, ...jsFiles, ...fallbackFiles, 'assets/css/style.css', 'assets/css/components.css', 'GEMINI.md', 'HANDOFF.md', 'README.md'];
for (const ef of emDashFiles) {
  const full = path.join(root, ef);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  check(!/\u2014|&mdash;/i.test(txt), `${ef} has zero em-dash characters`);
}

console.log('\n=== SUMMARY ===');
console.log('Total failures:', failures);
process.exit(failures > 0 ? 1 : 0);
