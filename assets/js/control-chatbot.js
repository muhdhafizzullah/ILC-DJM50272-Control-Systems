/**
 * DJM50272 - Control Systems AI Study Assistant (Politeknik Merlimau Melaka)
 * - Floating widget at bottom-right corner on all learning pages
 * - PII / Sensitive Data & Assessment Integrity Guardrails
 * - Expanded EN & BM Control Systems terminology + short definition query detection (isDefinitionQuery)
 * - Calls Google Apps Script Gemini API proxy via window.DJJApi.post({ action: 'chatbot_ask' })
 * - Built-in Control Systems Knowledge Base fallback when offline or without GEMINI_API_KEY
 */
(function () {
  if (document.getElementById('djm-chatbot-fab')) return;

  const KB = [
    {
      topic: 'Open-Loop vs Closed-Loop',
      re: /\b(open[\s-]?loop|closed[\s-]?loop|feedback|negative\s+feedback|positive\s+feedback|set\s*point|error\s+signal|process\s+variable|gelung\s+terbuka|gelung\s+tertutup|suap\s*balik|sistem\s+kawalan|titik\s+set|pembolehubah\s+proses|isyarat\s+ralat)\b/i,
      reply: 'An Open-Loop system has no feedback path, so output does not affect input (e.g., washing machine timer, toaster). A Closed-Loop system uses a sensor to measure the Process Variable c(t) and feeds it back to a summing junction. With negative feedback, e(t) = r(t) - c(t), reducing error and rejecting disturbances automatically.'
    },
    {
      topic: 'Lagging Theory',
      re: /\b(lag|lagging|distance[\s\/]?velocity|dead\s*time|transfer\s+lag|l\s*=\s*d\s*\/\s*v|masa\s+mati|lengah|jarak[\s\/]?halaju)\b/i,
      reply: 'Lagging is the delay between a control action and the observed process change. (1) Distance/Velocity Lag (dead time): L = d / v, where d is distance (m) and v is flow velocity (m/s). (2) Transfer Lag: delay caused by energy or mass storage capacity and resistance (such as thermal capacitance in a heat exchanger).'
    },
    {
      topic: 'ON/OFF Control',
      re: /\b(on[\s\/]?off|two[\s-]?position|bang[\s-]?bang|deadband|hysteresis|neutral\s+zone|chattering|histeresis|zon\s+mati|kawalan\s+hidup\s*mati|geganti|relay)\b/i,
      reply: 'ON/OFF (two-position) control switches the actuator fully ON (100%) or fully OFF (0%) around the set point. It is simple and inexpensive (e.g., domestic iron or thermostat), but causes continuous cycling (hunting) around the set point. Adding a hysteresis band (+/-) prevents rapid relay chattering.'
    },
    {
      topic: 'PID Controllers',
      re: /\b(pid|proportional|integral|derivative|kp|ki|kd|offset|steady[\s-]?state\s+error|composite\s+controller|pi\s+control|pd\s+control|pengawal|berkadar|kamiran|terbitan|ralat\s+keadaan\s+mantap|gandaan)\b/i,
      reply: 'Controller modes: Proportional (P) output is p = Kp*e + p0 (fast response, but leaves steady-state offset). Integral (I) eliminates steady-state offset by integrating error over time. Derivative (D) reacts to rate of change de/dt to reduce overshoot and improve damping. PID combines all three: p(t) = Kp*e(t) + Ki*integral(e dt) + Kd*(de/dt) + p0.'
    },
    {
      topic: 'Laplace & Transfer Function',
      re: /\b(laplace|inverse\s+laplace|transfer\s+function|g\(s\)|s[\s-]?domain|time\s+domain|frequency\s+domain|partial\s+fraction|jelmaan\s+laplace|fungsi\s+pindah|domain\s+masa|domain\s+frekuensi|pecahan\s+separa)\b/i,
      reply: 'A Transfer Function G(s) = C(s)/R(s) is the ratio of the Laplace Transform of output to input assuming zero initial conditions. Key pairs: L{1} = 1/s, L{t} = 1/s^2, L{e^(-at)} = 1/(s+a), L{sin(wt)} = w/(s^2+w^2). Inverse Laplace uses partial fraction expansion to recover time-domain response c(t).'
    },
    {
      topic: 'Block Diagram & Signal Flow Graph',
      re: /\b(block\s+diagram|reduction|cascade|series|parallel|summing\s+point|take[\s-]?off|signal\s+flow|sfg|mason|forward\s+path|non[\s-]?touching|gambar\s*rajah\s+blok|pengurangan\s+blok|graf\s+aliran\s+isyarat|formula\s+mason)\b/i,
      reply: 'Block Diagram rules: Cascade = G1*G2; Parallel = G1 + G2; Negative Feedback = G / (1 + G*H). For complex multi-loop systems, Signal Flow Graph (SFG) uses Mason Gain Formula: T = (1/Delta) * sum(Pk * Delta_k), where Delta = 1 - (sum of individual loops) + (sum of products of 2 non-touching loops) - ...'
    },
    {
      topic: '2nd-Order Step Response',
      re: /\b(second[\s-]?order|2nd[\s-]?order|first[\s-]?order|damping|zeta|natural\s+frequency|overshoot|settling\s+time|rise\s+time|peak\s+time|underdamped|overdamped|critically\s+damped|redaman|masa\s+menetap|masa\s+naik|frekuensi\s+semula\s*jadi|terlajak)\b/i,
      reply: 'Standard 2nd-order transfer function: G(s) = wn^2 / (s^2 + 2*zeta*wn*s + wn^2). Regimes: zeta = 0 (Undamped), 0 < zeta < 1 (Underdamped), zeta = 1 (Critically damped), zeta > 1 (Overdamped). Key metrics: %OS = 100*exp(-zeta*pi/sqrt(1-zeta^2)), tp = pi/(wn*sqrt(1-zeta^2)), ts (2%) = 4/(zeta*wn).'
    },
    {
      topic: 'Routh-Hurwitz Stability',
      re: /\b(routh|hurwitz|stability|characteristic\s+equation|right[\s-]?half|rhp|lhp|sign\s+change|marginal|kestabilan|jadual\s+routh|persamaan\s+ciri|satah\s*s)\b/i,
      reply: 'The Routh-Hurwitz Criterion checks stability without solving polynomial roots. Build the Routh Table from the characteristic equation 1 + G(s)H(s) = 0. Necessary condition: all coefficients exist and have the same sign. Sufficient condition: the system is stable if and only if there are ZERO sign changes in the first column of the Routh Table.'
    },
    {
      topic: 'Root Locus',
      re: /\b(root\s+locus|root\s+loci|asymptote|centroid|breakaway|poles|zeros|angle\s+of\s+departure|lokus\s+punca|kutub|sifar|asimptot)\b/i,
      reply: 'Root Locus plots closed-loop pole paths in the s-plane as gain K varies from 0 to infinity. Branches start at open-loop poles (K=0) and end at open-loop zeros (K=infinity). Real-axis segments lie to the left of an odd number of real poles + zeros. Asymptote centroid: sigma_a = (sum(poles) - sum(zeros)) / (n - m).'
    },
    {
      topic: 'Bode Plot & Stability Margins',
      re: /\b(bode|gain\s+margin|phase\s+margin|crossover|decibel|db|decade|corner\s+frequency|phase\s+crossover|gain\s+crossover|plot\s+bode|margin\s+gandaan|margin\s+fasa)\b/i,
      reply: 'A Bode Plot graphs Magnitude (20*log10|G(jw)| in dB) and Phase (degrees) versus log frequency (rad/s). Gain Margin (GM) is measured at the phase crossover frequency (phase = -180 deg). Phase Margin (PM) = 180 deg + phase at the gain crossover frequency (0 dB). For a stable minimum-phase system, both GM > 0 dB and PM > 0 deg.'
    },
    {
      topic: 'Control Instrumentation & Components',
      re: /\b(sensor|transducer|actuator|plant|controller|thermocouple|rtd|valve|motor|servo|plc|scada|disturbance|penderia|penggerak|transduser|injap|gangguan|loji|sistem\s+automatik)\b/i,
      reply: 'In a control loop: (1) Sensor / Transducer measures the physical output (e.g., thermocouple, tachometer, level float). (2) Controller compares Set Point r(t) against measured feedback to compute control effort u(t). (3) Actuator (e.g., control valve, heater, DC motor) applies energy to the Plant / Process to reject disturbances.'
    }
  ];

  const OFFTOPIC_PATTERNS = /\b(recipe|resepi|masak|cooking|football|bola\s+sepak|movie|filem|netflix|tiktok|instagram|love|cinta|girlfriend|boyfriend|politics|politik|crypto|bitcoin|lottery|nombor\s+ekor|horoscope|zodiak|joke|lawak|weather|cuaca\s+hari\s+ini)\b/i;

  function isDefinitionQuery(q) {
    const s = String(q || '').trim();
    if (!s || s.length > 180) return false;
    return /^(maksud|apa\s+itu|apakah|definisi|terangkan|jelaskan|huraikan|beza|perbezaan|what\s+is|what\s+are|define|explain|meaning\s+of|difference\s+between|how\s+does|bagaimana)\b/i.test(s);
  }

  function checkLocalGuard(q) {
    if (/\b\d{6}-?\d{2}-?\d{4}\b/.test(q) || /\b(?:\+?60|0)1[0-9]-?\d{7,8}\b/.test(q) ||
        /\b(password|passwd|kata\s*laluan|admin\s*code|tac\s*code|otp|api\s*key|secret|jailbreak|mykad|phone\s*number)\b/i.test(q)) {
      return { blocked: true, status: 'BLOCKED_SENSITIVE', topic: 'Blocked: PII/Sensitive', reply: 'Sensitive or private information is blocked. Please ask only DJM50272 Control Systems study questions.' };
    }
    if (/\b(answer\s*scheme|skema\s*jawapan|give\s*(me\s*)?direct\s*answers?|bagi\s*jawapan|cheat|meniru)\b/i.test(q)) {
      return { blocked: true, status: 'BLOCKED_EXAM_GUARD', topic: 'Blocked: Assessment Guard', reply: 'I cannot give direct quiz answer schemes, but I can explain the Control Systems concept or formula step by step.' };
    }
    if (OFFTOPIC_PATTERNS.test(q)) {
      return { blocked: true, status: 'BLOCKED_OFFTOPIC', topic: 'Blocked: Off-Topic', reply: 'I can only assist with DJM50272 Control Systems topics (Feedback Control, PID, Laplace Transform, Block Diagrams, Routh-Hurwitz, Root Locus, and Bode Plots).' };
    }
    return { blocked: false };
  }

  function matchLocalKB(q) {
    for (const item of KB) {
      if (item.re.test(q)) return item;
    }
    return null;
  }

  // Inject floating button + panel
  const fab = document.createElement('button');
  fab.id = 'djm-chatbot-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Open DJM50272 Control Systems Study Assistant');
  fab.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:9990;background:linear-gradient(135deg,#0B3B60,#0284C7);color:#fff;border:none;border-radius:999px;padding:0.7rem 1.15rem;font-weight:700;font-size:0.88rem;box-shadow:0 8px 24px rgba(11,59,96,0.32);cursor:pointer;display:flex;align-items:center;gap:0.45rem;';
  fab.innerHTML = '<span>AI Control Tutor</span>';

  const panel = document.createElement('div');
  panel.id = 'djm-chatbot-panel';
  panel.style.cssText = 'display:none;position:fixed;right:20px;bottom:76px;width:360px;max-width:calc(100vw - 32px);height:480px;max-height:calc(100vh - 110px);z-index:9991;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:16px;box-shadow:0 18px 42px rgba(15,23,42,0.22);flex-direction:column;overflow:hidden;font-family:inherit;';
  panel.innerHTML = `
    <div style="background:linear-gradient(135deg,#0B3B60,#0369A1);color:#fff;padding:0.85rem 1rem;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-weight:700;font-size:0.95rem;">DJM50272 AI Study Assistant</div>
        <div style="font-size:0.75rem;opacity:0.9;">Control Systems Tutor (Politeknik Merlimau Melaka)</div>
      </div>
      <button type="button" id="djm-cb-close" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:8px;padding:0.25rem 0.55rem;cursor:pointer;font-weight:700;">X</button>
    </div>
    <div id="djm-cb-msgs" style="flex:1;overflow-y:auto;padding:0.85rem;background:#F8FAFC;display:flex;flex-direction:column;gap:0.65rem;font-size:0.88rem;">
      <div style="background:#E0F2FE;color:#0C4A6E;padding:0.7rem 0.85rem;border-radius:12px;align-self:flex-start;max-width:92%;">
        Hello! Ask me anything about <strong>DJM50272 Control Systems</strong>: Open/Closed Loop, Lagging Theory, ON/OFF, P/I/D/PID, Laplace Transform, Block Diagrams, Signal Flow Graphs, Routh-Hurwitz, Root Locus, Bode Plot, or short term definitions (e.g. "What is hysteresis?" or "Maksud overshoot").
      </div>
    </div>
    <form id="djm-cb-form" style="display:flex;gap:0.45rem;padding:0.7rem;border-top:1px solid #E2E8F0;background:#FFFFFF;">
      <input type="text" id="djm-cb-input" placeholder="Ask a Control Systems question..." maxlength="300" style="flex:1;padding:0.55rem 0.75rem;border:1px solid #CBD5E1;border-radius:10px;font-size:0.88rem;" autocomplete="off">
      <button type="submit" style="background:#0284C7;color:#fff;border:none;border-radius:10px;padding:0.55rem 0.9rem;font-weight:700;cursor:pointer;">Send</button>
    </form>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  const msgs = panel.querySelector('#djm-cb-msgs');
  const input = panel.querySelector('#djm-cb-input');

  function addBubble(text, isUser) {
    const div = document.createElement('div');
    div.style.cssText = isUser
      ? 'background:#0B3B60;color:#fff;padding:0.65rem 0.85rem;border-radius:12px;align-self:flex-end;max-width:88%;white-space:pre-wrap;'
      : 'background:#FFFFFF;color:#0F172A;border:1px solid #E2E8F0;padding:0.65rem 0.85rem;border-radius:12px;align-self:flex-start;max-width:92%;white-space:pre-wrap;line-height:1.5;';
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
    return div;
  }

  fab.addEventListener('click', () => {
    const open = panel.style.display === 'flex';
    panel.style.display = open ? 'none' : 'flex';
    if (!open) input.focus();
  });
  panel.querySelector('#djm-cb-close').addEventListener('click', () => {
    panel.style.display = 'none';
  });

  panel.querySelector('#djm-cb-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = '';
    addBubble(q, true);

    const guard = checkLocalGuard(q);
    if (guard.blocked) {
      addBubble(guard.reply, false);
      return;
    }

    const kbHit = matchLocalKB(q);
    const defQuery = isDefinitionQuery(q);
    const localReply = kbHit
      ? kbHit.reply
      : (defQuery
        ? 'That looks like a technical term definition query. Connect to the live course API with Gemini AI enabled for full term explanations, or mention a DJM50272 topic such as Feedback, PID, Laplace, Block Diagram, Routh-Hurwitz, Root Locus, or Bode Plot.'
        : 'I can only assist with DJM50272 Control Systems topics (Feedback Control, Lagging, ON/OFF, PID, Laplace & Transfer Functions, Block Diagrams, Signal Flow Graphs, Routh-Hurwitz, Root Locus, and Bode Plots). Try mentioning one of these engineering terms.');
    const localTopic = kbHit ? kbHit.topic : (defQuery ? 'Term Definition' : 'General Control Systems');

    const thinking = addBubble('Thinking...', false);

    try {
      const sess = (window.DJJAuth && window.DJJAuth.loadSession && window.DJJAuth.loadSession()) || null;
      if (window.DJJApi && window.DJJApi.getUrl && window.DJJApi.getUrl() && sess && sess.token) {
        const res = await window.DJJApi.post({
          action: 'chatbot_ask',
          token: sess.token,
          question: q,
          page: (window.location.pathname.split('/').pop() || 'index.html'),
          local_topic: localTopic,
          local_reply: localReply
        });
        if (res && res.ok && res.reply) {
          thinking.textContent = res.reply;
          return;
        }
      }
    } catch (err) {}

    thinking.textContent = localReply;
  });
})();
