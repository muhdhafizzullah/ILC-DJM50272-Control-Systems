/**
 * Paper-Work Calculation Practice & Photo Upload Auto-Checker (Topics 1-4)
 * DJM50272 - Control Systems ILC (Politeknik Merlimau Melaka)
 * - Randomized Control Systems engineering problem generator per topic
 * - Handwritten paper photo capture/upload preview (Step 1)
 * - Instant auto-grading + Side-by-Side Photo vs. Official Step-by-Step Working (Step 2)
 * - Logs verified score to Google Sheets Rekod_Kemajuan_Kuiz via DJMTracker
 */
(function () {
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateQuestion(topicNum) {
    if (topicNum === 1) {
      const sp = randInt(50, 95);
      const pv = sp - randInt(3, 14);
      const err = sp - pv;
      return {
        prompt: `A closed-loop tank temperature control system has a Set Point <code>r(t) = ${sp} deg C</code> and a measured Process Variable <code>c(t) = ${pv} deg C</code> (unity negative feedback). Calculate the actuating error signal <code>e(t) = r(t) - c(t)</code> in deg C.`,
        placeholder: 'e.g. 8',
        type: 'number',
        expected: err,
        tolerance: 0.05,
        steps: [
          `1. Identify negative feedback summing junction formula: <code>e(t) = r(t) - c(t)</code>.`,
          `2. Substitute Set Point <code>r(t) = ${sp} deg C</code> and Measured Variable <code>c(t) = ${pv} deg C</code>.`,
          `3. Compute <code>e(t) = ${sp} - ${pv} = ${err} deg C</code>.`,
          `4. Positive error means the controller increases heating output to bring the tank up to set point. Final answer: <strong>${err}</strong>.`
        ]
      };
    }
    if (topicNum === 2) {
      if (Math.random() < 0.5) {
        const v = randInt(2, 5);
        const tLag = randInt(3, 12);
        const d = v * tLag;
        return {
          prompt: `In a pipeline temperature process, the sensor is mounted <code>d = ${d} m</code> downstream of the mixing valve and fluid flows at velocity <code>v = ${v} m/s</code>. Calculate the distance/velocity lag <code>L = d / v</code> in seconds.`,
          placeholder: 'e.g. 6',
          type: 'number',
          expected: tLag,
          tolerance: 0.05,
          steps: [
            `1. Distance/velocity lag formula: <code>L = d / v</code>.`,
            `2. Given distance <code>d = ${d} m</code> and velocity <code>v = ${v} m/s</code>.`,
            `3. Compute <code>L = ${d} / ${v} = ${tLag} s</code>.`,
            `4. Final answer: <strong>${tLag}</strong> seconds.`
          ]
        };
      } else {
        const kp = randInt(2, 6);
        const ep = randInt(3, 10);
        const p0 = randInt(20, 50);
        const pOut = kp * ep + p0;
        return {
          prompt: `A Proportional (P) controller has proportional gain <code>Kp = ${kp}</code>, zero-error bias output <code>p0 = ${p0}%</code>, and current error <code>ep = ${ep}%</code>. Calculate the controller output <code>p = Kp * ep + p0</code> in %.`,
          placeholder: 'e.g. 58',
          type: 'number',
          expected: pOut,
          tolerance: 0.05,
          steps: [
            `1. Proportional controller output equation: <code>p = Kp * ep + p0</code>.`,
            `2. Substitute <code>Kp = ${kp}</code>, <code>ep = ${ep}%</code>, and <code>p0 = ${p0}%</code>.`,
            `3. Compute <code>p = (${kp} * ${ep}) + ${p0} = ${kp * ep} + ${p0} = ${pOut}%</code>.`,
            `4. Final answer: <strong>${pOut}</strong>%.`
          ]
        };
      }
    }
    if (topicNum === 3) {
      const g = randInt(4, 12);
      const h = randInt(1, 3);
      const ans = Number((g / (1 + g * h)).toFixed(3));
      return {
        prompt: `A negative-feedback control loop has forward path gain <code>G = ${g}</code> and feedback path gain <code>H = ${h}</code>. Using the closed-loop block diagram reduction formula <code>T = G / (1 + G*H)</code>, calculate <code>T</code> (round to 3 decimal places).`,
        placeholder: 'e.g. 0.444',
        type: 'number',
        expected: ans,
        tolerance: 0.015,
        steps: [
          `1. Standard negative feedback closed-loop reduction: <code>T = G / (1 + G*H)</code>.`,
          `2. Compute loop gain <code>G * H = ${g} * ${h} = ${g * h}</code>.`,
          `3. Denominator: <code>1 + G*H = 1 + ${g * h} = ${1 + g * h}</code>.`,
          `4. Final answer: <code>T = ${g} / ${1 + g * h} = <strong>${ans}</strong></code>.`
        ]
      };
    }
    // Topic 4: Routh-Hurwitz critical gain K_max for s^3 + a*s^2 + b*s + K = 0
    const a = randInt(3, 8);
    const b = randInt(4, 12);
    const kMax = a * b;
    return {
      prompt: `A third-order control system has characteristic equation <code>s^3 + ${a}s^2 + ${b}s + K = 0</code>. Using the Routh-Hurwitz Stability Criterion, find the maximum positive gain <code>K_max</code> before the system becomes unstable (where <code>0 &lt; K &lt; K_max</code>).`,
      placeholder: 'e.g. 24',
      type: 'number',
      expected: kMax,
      tolerance: 0.05,
      steps: [
        `1. Construct Routh Table rows: <code>s^3: [1, ${b}]</code> and <code>s^2: [${a}, K]</code>.`,
        `2. Compute first entry of <code>s^1</code> row: <code>b1 = (${a}*${b} - 1*K) / ${a} = (${kMax} - K) / ${a}</code>.`,
        `3. Compute <code>s^0</code> row: <code>c1 = K</code>.`,
        `4. For stability (all first-column entries positive): <code>K &gt; 0</code> and <code>${kMax} - K &gt; 0</code>, giving <code>K &lt; ${kMax}</code>.`,
        `5. Final answer: <strong>K_max = ${kMax}</strong>.`
      ]
    };
  }

  function initChecker(container) {
    const topicNum = parseInt(container.getAttribute('data-djm-checker'), 10) || 1;
    let currentQ = generateQuestion(topicNum);
    let photoDataUrl = '';
    let attempts = 0;

    container.innerHTML = `
      <div class="calc-checker-card">
        <div class="calc-checker-head">
          <div>
            <span class="badge badge-info">Paper-Work Auto-Checker (Topic ${topicNum})</span>
            <h4 style="margin:0.35rem 0 0;">Solve on Paper, Upload Photo, and Verify Your Working</h4>
          </div>
          <button type="button" class="btn btn-sm btn-secondary calc-new-btn">Generate New Question</button>
        </div>
        <div class="calc-prompt" style="margin:0.9rem 0;padding:0.85rem 1rem;background:#F8FAFC;border-left:4px solid #0284C7;border-radius:8px;"></div>
        <div class="calc-steps-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1rem;margin-top:0.75rem;">
          <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:0.85rem;">
            <label style="font-weight:700;display:block;margin-bottom:0.4rem;">Step 1 (Optional): Upload / Capture Paper Working Photo</label>
            <input type="file" accept="image/*" capture="environment" class="calc-photo-input" style="font-size:0.85rem;width:100%;">
            <div class="calc-photo-preview" style="margin-top:0.5rem;"></div>
          </div>
          <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:0.85rem;">
            <label style="font-weight:700;display:block;margin-bottom:0.4rem;">Step 2: Enter Your Final Numerical Answer</label>
            <div style="display:flex;gap:0.5rem;align-items:center;">
              <input type="text" class="calc-ans-input" style="flex:1;padding:0.55rem 0.75rem;border:1px solid #CBD5E1;border-radius:8px;font-size:0.95rem;" autocomplete="off">
              <button type="button" class="btn btn-primary calc-check-btn">Check Answer</button>
            </div>
            <div class="calc-feedback" style="margin-top:0.65rem;font-size:0.9rem;"></div>
          </div>
        </div>
        <div class="calc-working-box" style="display:none;margin-top:1rem;padding:0.9rem 1rem;background:#F0FDF4;border:1px solid #86EFAC;border-radius:10px;"></div>
      </div>
    `;

    const promptEl = container.querySelector('.calc-prompt');
    const ansInput = container.querySelector('.calc-ans-input');
    const photoInput = container.querySelector('.calc-photo-input');
    const photoPreview = container.querySelector('.calc-photo-preview');
    const feedbackEl = container.querySelector('.calc-feedback');
    const workingBox = container.querySelector('.calc-working-box');

    function renderQuestion() {
      promptEl.innerHTML = currentQ.prompt;
      ansInput.value = '';
      ansInput.placeholder = currentQ.placeholder || 'Enter answer';
      feedbackEl.innerHTML = '';
      workingBox.style.display = 'none';
      workingBox.innerHTML = '';
    }

    photoInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        photoDataUrl = ev.target.result;
        photoPreview.innerHTML = `<img src="${photoDataUrl}" alt="Handwritten working preview" style="max-width:100%;max-height:160px;border-radius:8px;border:1px solid #CBD5E1;">`;
      };
      reader.readAsDataURL(file);
    });

    container.querySelector('.calc-new-btn').addEventListener('click', () => {
      currentQ = generateQuestion(topicNum);
      renderQuestion();
    });

    container.querySelector('.calc-check-btn').addEventListener('click', () => {
      const raw = ansInput.value.trim();
      if (!raw) {
        feedbackEl.innerHTML = '<span style="color:#B45309;font-weight:600;">Please enter your calculated answer first.</span>';
        return;
      }
      attempts++;
      const numVal = parseFloat(raw);
      const isCorrect = !isNaN(numVal) && Math.abs(numVal - currentQ.expected) <= (currentQ.tolerance || 0.05);

      if (isCorrect) {
        feedbackEl.innerHTML = `<span style="color:#15803D;font-weight:700;">Correct! Official value = ${currentQ.expected}. Logged to cloud progress.</span>`;
        workingBox.style.background = '#F0FDF4';
        workingBox.style.borderColor = '#86EFAC';
      } else {
        feedbackEl.innerHTML = `<span style="color:#B91C1C;font-weight:700;">Not quite (entered ${raw}). Compare your steps against the official working below and try a new problem.</span>`;
        workingBox.style.background = '#FEF2F2';
        workingBox.style.borderColor = '#FCA5A5';
      }

      const photoCol = photoDataUrl
        ? `<div><strong>Your Uploaded Working:</strong><br><img src="${photoDataUrl}" alt="Student working" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid #CBD5E1;margin-top:0.35rem;"></div>`
        : '';

      workingBox.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem;align-items:start;">
          ${photoCol}
          <div>
            <strong>Official Step-by-Step Working:</strong>
            <div style="margin-top:0.4rem;line-height:1.6;">${currentQ.steps.join('<br>')}</div>
          </div>
        </div>
      `;
      workingBox.style.display = 'block';

      if (window.DJMTracker && typeof window.DJMTracker.logRecord === 'function') {
        window.DJMTracker.logRecord({
          topic: 'Topic ' + topicNum,
          activity: 'Paper-Work Auto-Checker (Topic ' + topicNum + ')',
          score: isCorrect ? '1/1 (100%)' : '0/1 (0%)',
          status: isCorrect ? 'Passed' : 'Attempted',
          details: 'Attempts: ' + attempts + ', Entered: ' + raw + ', Expected: ' + currentQ.expected
        });
      }
    });

    renderQuestion();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-djm-checker]').forEach(initChecker);
  });
})();
