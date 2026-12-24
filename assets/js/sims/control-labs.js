/**
 * DJM50272 - Control Systems Interactive Simulation Labs (HTML5 Canvas / SVG)
 * Politeknik Merlimau Melaka (Jabatan Kejuruteraan Mekanikal)
 * Labs:
 *   1. loop-disturbance : Open-Loop vs Closed-Loop Feedback with Live Disturbance
 *   2. pid-tuning       : Live PID Controller Tuning Lab (ON/OFF, P, PI, PD, PID)
 *   3. tf-modeling      : Mass-Spring-Damper / Thermal Transfer Function G(s) & Block Reduction
 *   4. second-order     : 2nd-Order Step Response Live Plotter (zeta, wn, %OS, tr, tp, ts)
 *   5. routh-hurwitz    : Interactive Routh-Hurwitz Stability Table Checker
 */
(function () {
  function drawGrid(ctx, w, h, pad, xLabel, yLabel, yMin, yMax, tMax) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const y = pad.t + (ph * i) / 5;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      const val = yMax - ((yMax - yMin) * i) / 5;
      ctx.fillStyle = '#475569';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(val.toFixed(1), pad.l - 6, y + 4);
    }
    for (let j = 0; j <= 5; j++) {
      const x = pad.l + (pw * j) / 5;
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, h - pad.b); ctx.stroke();
      const tVal = (tMax * j) / 5;
      ctx.fillStyle = '#475569';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tVal.toFixed(1) + 's', x, h - pad.b + 16);
    }

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad.l, pad.t, pw, ph);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(xLabel, pad.l + pw / 2, h - 6);

    ctx.save();
    ctx.translate(14, pad.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();

    return {
      mapX: (t) => pad.l + (t / tMax) * pw,
      mapY: (y) => pad.t + ((yMax - y) / (yMax - yMin)) * ph
    };
  }

  // =========================================================================
  // LAB 1: Open-Loop vs Closed-Loop Feedback with Live Disturbance (Topic 1)
  // =========================================================================
  function mountLoopDisturbance(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
          <div>
            <span class="badge badge-info">Interactive Lab 1.1</span>
            <h4 style="margin:0.25rem 0 0;">Open-Loop vs. Closed-Loop Feedback Disturbance Simulator</h4>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-reset>Reset Defaults</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.75rem;margin-bottom:0.85rem;">
          <label style="font-size:0.86rem;font-weight:600;">Set Point r(t): <span data-val="sp">60</span> deg C
            <input type="range" data-in="sp" min="30" max="90" step="5" value="60" style="width:100%;">
          </label>
          <label style="font-size:0.86rem;font-weight:600;">Disturbance at t = 4s: <span data-val="dist">-20</span> deg C
            <input type="range" data-in="dist" min="-35" max="35" step="5" value="-20" style="width:100%;">
          </label>
          <label style="font-size:0.86rem;font-weight:600;">Closed-Loop Gain K: <span data-val="k">4.0</span>
            <input type="range" data-in="k" min="0.5" max="10" step="0.5" value="4.0" style="width:100%;">
          </label>
        </div>
        <canvas width="720" height="280" style="width:100%;height:auto;border-radius:8px;border:1px solid #E2E8F0;background:#fff;"></canvas>
        <div data-metrics style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.85rem;"></div>
      </div>
    `;
    const canvas = el.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const spIn = el.querySelector('[data-in="sp"]');
    const distIn = el.querySelector('[data-in="dist"]');
    const kIn = el.querySelector('[data-in="k"]');
    const metricsEl = el.querySelector('[data-metrics]');

    function render() {
      const sp = parseFloat(spIn.value);
      const dist = parseFloat(distIn.value);
      const K = parseFloat(kIn.value);
      el.querySelector('[data-val="sp"]').textContent = sp.toFixed(0);
      el.querySelector('[data-val="dist"]').textContent = (dist >= 0 ? '+' : '') + dist.toFixed(0);
      el.querySelector('[data-val="k"]').textContent = K.toFixed(1);

      const tMax = 10, dt = 0.05, tau = 1.0;
      const openPts = [], closedPts = [];
      let yOpen = 20, yClosed = 20;

      for (let t = 0; t <= tMax + 1e-9; t += dt) {
        const d = t >= 4.0 ? dist : 0;
        // Open-loop: pre-calibrated u = sp, plant dy/dt = (u + d - y) / tau
        yOpen += ((sp + d - yOpen) / tau) * dt;
        // Closed-loop: u = K * (sp - yClosed), plant dy/dt = (u + d - yClosed) / tau
        const uClosed = K * (sp - yClosed);
        yClosed += ((uClosed + d - yClosed) / tau) * dt;
        openPts.push([t, yOpen]);
        closedPts.push([t, yClosed]);
      }

      const pad = { l: 54, r: 20, t: 24, b: 36 };
      const { mapX, mapY } = drawGrid(ctx, canvas.width, canvas.height, pad, 'Time t (seconds)', 'Temperature (deg C)', 0, 120, tMax);

      // Disturbance marker line at t=4s
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mapX(4), pad.t); ctx.lineTo(mapX(4), canvas.height - pad.b); ctx.stroke();
      ctx.fillStyle = '#B45309';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('Disturbance Injected (t = 4s)', mapX(4) + 88, pad.t + 14);
      // Set point line
      ctx.strokeStyle = '#64748B';
      ctx.beginPath(); ctx.moveTo(pad.l, mapY(sp)); ctx.lineTo(canvas.width - pad.r, mapY(sp)); ctx.stroke();
      ctx.restore();

      function plotLine(pts, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        pts.forEach(([t, y], i) => {
          const cx = mapX(t), cy = mapY(Math.max(0, Math.min(120, y)));
          if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
        });
        ctx.stroke();
      }
      plotLine(openPts, '#DC2626');
      plotLine(closedPts, '#0284C7');

      // Legend
      ctx.fillStyle = '#0F172A'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillStyle = '#DC2626'; ctx.fillRect(pad.l + 10, pad.t + 6, 14, 4);
      ctx.fillStyle = '#0F172A'; ctx.fillText('Open-Loop Output', pad.l + 30, pad.t + 12);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(pad.l + 150, pad.t + 6, 14, 4);
      ctx.fillStyle = '#0F172A'; ctx.fillText('Closed-Loop Output', pad.l + 170, pad.t + 12);

      const finalOpen = openPts[openPts.length - 1][1];
      const finalClosed = closedPts[closedPts.length - 1][1];
      metricsEl.innerHTML = `
        <div style="background:#FEF2F2;border:1px solid #FCA5A5;padding:0.55rem 0.75rem;border-radius:8px;">
          <strong>Open-Loop Final:</strong> ${finalOpen.toFixed(1)} deg C<br>
          <span>Error e_ss = ${(sp - finalOpen).toFixed(1)} deg C (no correction)</span>
        </div>
        <div style="background:#E0F2FE;border:1px solid #7DD3FC;padding:0.55rem 0.75rem;border-radius:8px;">
          <strong>Closed-Loop Final:</strong> ${finalClosed.toFixed(1)} deg C<br>
          <span>Error e_ss = ${(sp - finalClosed).toFixed(1)} deg C (auto-rejected)</span>
        </div>
      `;
    }

    [spIn, distIn, kIn].forEach(inp => inp.addEventListener('input', render));
    el.querySelector('[data-reset]').addEventListener('click', () => {
      spIn.value = 60; distIn.value = -20; kIn.value = 4.0; render();
    });
    render();
  }

  // =========================================================================
  // LAB 2: Live PID Controller Tuning Lab (Topic 2)
  // =========================================================================
  function mountPidTuning(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
          <div>
            <span class="badge badge-info">Interactive Lab 2.1</span>
            <h4 style="margin:0.25rem 0 0;">Live PID Controller Tuning Lab (P, PI, PD, PID Modes)</h4>
          </div>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-secondary" data-preset="p">P Only</button>
            <button type="button" class="btn btn-sm btn-secondary" data-preset="pi">PI</button>
            <button type="button" class="btn btn-sm btn-secondary" data-preset="pd">PD</button>
            <button type="button" class="btn btn-sm btn-primary" data-preset="pid">Tuned PID</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0.75rem;margin-bottom:0.85rem;">
          <label style="font-size:0.86rem;font-weight:600;">Proportional Kp: <span data-val="kp">4.0</span>
            <input type="range" data-in="kp" min="0" max="15" step="0.2" value="4.0" style="width:100%;">
          </label>
          <label style="font-size:0.86rem;font-weight:600;">Integral Ki: <span data-val="ki">2.0</span>
            <input type="range" data-in="ki" min="0" max="10" step="0.2" value="2.0" style="width:100%;">
          </label>
          <label style="font-size:0.86rem;font-weight:600;">Derivative Kd: <span data-val="kd">1.2</span>
            <input type="range" data-in="kd" min="0" max="6" step="0.1" value="1.2" style="width:100%;">
          </label>
        </div>
        <canvas width="720" height="290" style="width:100%;height:auto;border-radius:8px;border:1px solid #E2E8F0;background:#fff;"></canvas>
        <div data-metrics style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.85rem;"></div>
      </div>
    `;
    const canvas = el.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const kpIn = el.querySelector('[data-in="kp"]');
    const kiIn = el.querySelector('[data-in="ki"]');
    const kdIn = el.querySelector('[data-in="kd"]');
    const metricsEl = el.querySelector('[data-metrics]');

    function render() {
      const Kp = parseFloat(kpIn.value);
      const Ki = parseFloat(kiIn.value);
      const Kd = parseFloat(kdIn.value);
      el.querySelector('[data-val="kp"]').textContent = Kp.toFixed(1);
      el.querySelector('[data-val="ki"]').textContent = Ki.toFixed(1);
      el.querySelector('[data-val="kd"]').textContent = Kd.toFixed(1);

      // 2nd-order plant: y'' + 1.4*y' + 1.0*y = u, step setpoint r = 1.0
      const tMax = 12, dt = 0.01;
      let y = 0, dy = 0, integral = 0, prevErr = 1.0;
      const pts = [];
      let yPeak = 0, tSettled = tMax;

      for (let t = 0; t <= tMax + 1e-9; t += dt) {
        const err = 1.0 - y;
        integral += err * dt;
        const deriv = (err - prevErr) / dt;
        prevErr = err;
        const u = Math.max(-25, Math.min(25, Kp * err + Ki * integral + Kd * deriv));
        const ddy = u - 1.4 * dy - 1.0 * y;
        dy += ddy * dt;
        y += dy * dt;
        if (y > yPeak) yPeak = y;
        if (Math.abs(y - 1.0) > 0.02) tSettled = t;
        if (Math.round(t / dt) % 4 === 0) pts.push([t, y]);
      }

      const pad = { l: 54, r: 20, t: 24, b: 36 };
      const { mapX, mapY } = drawGrid(ctx, canvas.width, canvas.height, pad, 'Time t (seconds)', 'Output c(t)', 0, 1.8, tMax);

      // Reference line r(t)=1.0
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pad.l, mapY(1.0)); ctx.lineTo(canvas.width - pad.r, mapY(1.0)); ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#0B3B60';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      pts.forEach(([t, v], i) => {
        const cx = mapX(t), cy = mapY(Math.max(0, Math.min(1.8, v)));
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();

      const yFinal = pts[pts.length - 1][1];
      const ess = Math.abs(1.0 - yFinal);
      const osPct = yFinal > 0.05 ? Math.max(0, ((yPeak - 1.0) / 1.0) * 100) : 0;
      const modeName = (Kp > 0 ? 'P' : '') + (Ki > 0 ? 'I' : '') + (Kd > 0 ? 'D' : '') || 'OFF';
      metricsEl.innerHTML = `
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:0.55rem;border-radius:8px;"><strong>Active Mode:</strong> ${modeName}</div>
        <div style="background:#F0FDF4;border:1px solid #BBF7D0;padding:0.55rem;border-radius:8px;"><strong>Steady-State Error:</strong> ${ess.toFixed(3)}</div>
        <div style="background:#FEF3C7;border:1px solid #FDE68A;padding:0.55rem;border-radius:8px;"><strong>Overshoot (%OS):</strong> ${osPct.toFixed(1)}%</div>
        <div style="background:#F1F5F9;border:1px solid #CBD5E1;padding:0.55rem;border-radius:8px;"><strong>Settling (2%):</strong> ${tSettled >= tMax - 0.1 ? '>12s' : tSettled.toFixed(2) + 's'}</div>
      `;
    }

    [kpIn, kiIn, kdIn].forEach(i => i.addEventListener('input', render));
    el.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-preset');
        if (p === 'p') { kpIn.value = 4.0; kiIn.value = 0; kdIn.value = 0; }
        if (p === 'pi') { kpIn.value = 3.5; kiIn.value = 2.2; kdIn.value = 0; }
        if (p === 'pd') { kpIn.value = 5.0; kiIn.value = 0; kdIn.value = 1.6; }
        if (p === 'pid') { kpIn.value = 6.0; kiIn.value = 3.0; kdIn.value = 1.8; }
        render();
      });
    });
    render();
  }

  // =========================================================================
  // LAB 3: Transfer Function Modeling & Block Reduction Lab (Topic 3)
  // =========================================================================
  function mountTfModeling(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="margin-bottom:0.75rem;">
          <span class="badge badge-info">Interactive Lab 3.1</span>
          <h4 style="margin:0.25rem 0 0;">Mass-Spring-Damper Transfer Function G(s) &amp; Closed-Loop Block Reduction</h4>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1rem;">
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:10px;padding:0.85rem;">
            <h5 style="margin:0 0 0.5rem;color:#0B3B60;">Mechanical System: G(s) = 1 / (m*s^2 + b*s + k)</h5>
            <label style="font-size:0.84rem;display:block;margin-bottom:0.35rem;">Mass m: <strong data-val="m">2</strong> kg
              <input type="range" data-in="m" min="1" max="10" step="1" value="2" style="width:100%;">
            </label>
            <label style="font-size:0.84rem;display:block;margin-bottom:0.35rem;">Damper b: <strong data-val="b">4</strong> N.s/m
              <input type="range" data-in="b" min="1" max="20" step="1" value="4" style="width:100%;">
            </label>
            <label style="font-size:0.84rem;display:block;margin-bottom:0.5rem;">Spring k: <strong data-val="k">18</strong> N/m
              <input type="range" data-in="k" min="2" max="40" step="2" value="18" style="width:100%;">
            </label>
            <div data-msd-out style="background:#EFF6FF;padding:0.65rem;border-radius:8px;font-size:0.85rem;line-height:1.5;"></div>
          </div>
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:10px;padding:0.85rem;">
            <h5 style="margin:0 0 0.5rem;color:#0B3B60;">Closed-Loop Block Reduction: T = (G1*G2) / (1 + G1*G2*H)</h5>
            <label style="font-size:0.84rem;display:block;margin-bottom:0.35rem;">Forward Block G1: <strong data-val="g1">4</strong>
              <input type="range" data-in="g1" min="1" max="12" step="1" value="4" style="width:100%;">
            </label>
            <label style="font-size:0.84rem;display:block;margin-bottom:0.35rem;">Forward Block G2: <strong data-val="g2">3</strong>
              <input type="range" data-in="g2" min="1" max="10" step="1" value="3" style="width:100%;">
            </label>
            <label style="font-size:0.84rem;display:block;margin-bottom:0.5rem;">Feedback Sensor H: <strong data-val="h">1.0</strong>
              <input type="range" data-in="h" min="0.5" max="3.0" step="0.5" value="1.0" style="width:100%;">
            </label>
            <div data-bd-out style="background:#F0FDF4;padding:0.65rem;border-radius:8px;font-size:0.85rem;line-height:1.5;"></div>
          </div>
        </div>
      </div>
    `;
    const mIn = el.querySelector('[data-in="m"]');
    const bIn = el.querySelector('[data-in="b"]');
    const kIn = el.querySelector('[data-in="k"]');
    const g1In = el.querySelector('[data-in="g1"]');
    const g2In = el.querySelector('[data-in="g2"]');
    const hIn = el.querySelector('[data-in="h"]');

    function render() {
      const m = parseFloat(mIn.value), b = parseFloat(bIn.value), k = parseFloat(kIn.value);
      el.querySelector('[data-val="m"]').textContent = m;
      el.querySelector('[data-val="b"]').textContent = b;
      el.querySelector('[data-val="k"]').textContent = k;
      const wn = Math.sqrt(k / m);
      const zeta = b / (2 * Math.sqrt(m * k));
      const dcGain = 1 / k;
      const regime = zeta < 1 ? 'Underdamped' : (Math.abs(zeta - 1) < 0.02 ? 'Critically Damped' : 'Overdamped');
      el.querySelector('[data-msd-out]').innerHTML = `
        <strong>G(s) = 1 / (${m}s^2 + ${b}s + ${k})</strong><br>
        Natural Frequency wn = <strong>${wn.toFixed(2)} rad/s</strong><br>
        Damping Ratio zeta = <strong>${zeta.toFixed(3)}</strong> (${regime})<br>
        DC Gain G(0) = <strong>${dcGain.toFixed(4)} m/N</strong>
      `;

      const g1 = parseFloat(g1In.value), g2 = parseFloat(g2In.value), h = parseFloat(hIn.value);
      el.querySelector('[data-val="g1"]').textContent = g1;
      el.querySelector('[data-val="g2"]').textContent = g2;
      el.querySelector('[data-val="h"]').textContent = h.toFixed(1);
      const gFwd = g1 * g2;
      const tNeg = gFwd / (1 + gFwd * h);
      el.querySelector('[data-bd-out]').innerHTML = `
        Cascade Forward Path: <strong>G = G1 * G2 = ${gFwd}</strong><br>
        Loop Gain: <strong>G * H = ${(gFwd * h).toFixed(1)}</strong><br>
        Negative Feedback T = ${gFwd} / (1 + ${(gFwd * h).toFixed(1)}) = <strong>${tNeg.toFixed(4)}</strong><br>
        Mason Gain Formula: P1 = ${gFwd}, L1 = -${(gFwd * h).toFixed(1)}, Delta = ${(1 + gFwd * h).toFixed(1)}
      `;
    }
    [mIn, bIn, kIn, g1In, g2In, hIn].forEach(i => i.addEventListener('input', render));
    render();
  }

  // =========================================================================
  // LAB 4: 2nd-Order Step Response Live Plotter (Topic 4)
  // =========================================================================
  function mountSecondOrder(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
          <div>
            <span class="badge badge-info">Interactive Lab 4.1</span>
            <h4 style="margin:0.25rem 0 0;">2nd-Order Step Response Live Plotter: G(s) = wn^2 / (s^2 + 2*zeta*wn*s + wn^2)</h4>
          </div>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-secondary" data-z="0">Undamped</button>
            <button type="button" class="btn btn-sm btn-primary" data-z="0.35">Underdamped</button>
            <button type="button" class="btn btn-sm btn-secondary" data-z="1.0">Critical</button>
            <button type="button" class="btn btn-sm btn-secondary" data-z="1.6">Overdamped</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0.75rem;margin-bottom:0.85rem;">
          <label style="font-size:0.86rem;font-weight:600;">Damping Ratio (zeta): <span data-val="z">0.35</span>
            <input type="range" data-in="z" min="0" max="2.0" step="0.05" value="0.35" style="width:100%;">
          </label>
          <label style="font-size:0.86rem;font-weight:600;">Natural Frequency (wn): <span data-val="wn">3.0</span> rad/s
            <input type="range" data-in="wn" min="1.0" max="8.0" step="0.5" value="3.0" style="width:100%;">
          </label>
        </div>
        <canvas width="720" height="280" style="width:100%;height:auto;border-radius:8px;border:1px solid #E2E8F0;background:#fff;"></canvas>
        <div data-metrics style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.84rem;"></div>
      </div>
    `;
    const canvas = el.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const zIn = el.querySelector('[data-in="z"]');
    const wnIn = el.querySelector('[data-in="wn"]');
    const metricsEl = el.querySelector('[data-metrics]');

    function stepValue(t, z, wn) {
      if (z === 0) return 1 - Math.cos(wn * t);
      if (z < 1) {
        const wd = wn * Math.sqrt(1 - z * z);
        const phi = Math.atan2(Math.sqrt(1 - z * z), z);
        return 1 - (Math.exp(-z * wn * t) / Math.sqrt(1 - z * z)) * Math.sin(wd * t + phi);
      }
      if (Math.abs(z - 1) < 1e-6) {
        return 1 - Math.exp(-wn * t) * (1 + wn * t);
      }
      const s1 = -z * wn + wn * Math.sqrt(z * z - 1);
      const s2 = -z * wn - wn * Math.sqrt(z * z - 1);
      return 1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2);
    }

    function render() {
      const z = parseFloat(zIn.value);
      const wn = parseFloat(wnIn.value);
      el.querySelector('[data-val="z"]').textContent = z.toFixed(2);
      el.querySelector('[data-val="wn"]').textContent = wn.toFixed(1);

      const tMax = 8, dt = 0.02;
      const pts = [];
      for (let t = 0; t <= tMax + 1e-9; t += dt) {
        pts.push([t, stepValue(t, z, wn)]);
      }

      const pad = { l: 54, r: 20, t: 24, b: 36 };
      const { mapX, mapY } = drawGrid(ctx, canvas.width, canvas.height, pad, 'Time t (seconds)', 'Step Response c(t)', 0, 2.2, tMax);

      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#64748B';
      ctx.beginPath(); ctx.moveTo(pad.l, mapY(1.0)); ctx.lineTo(canvas.width - pad.r, mapY(1.0)); ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      pts.forEach(([t, y], i) => {
        const cx = mapX(t), cy = mapY(Math.max(0, Math.min(2.2, y)));
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();

      let regime = 'Underdamped', osStr = '-', tpStr = '-', tsStr = '-', trStr = '-';
      if (z === 0) {
        regime = 'Undamped (Oscillatory)';
        osStr = '100.0%';
        tpStr = (Math.PI / wn).toFixed(2) + ' s';
        tsStr = 'Infinite';
        trStr = (Math.PI / (2 * wn)).toFixed(2) + ' s';
      } else if (z < 1) {
        regime = 'Underdamped';
        const wd = wn * Math.sqrt(1 - z * z);
        const os = 100 * Math.exp((-z * Math.PI) / Math.sqrt(1 - z * z));
        const beta = Math.acos(z);
        osStr = os.toFixed(1) + '%';
        tpStr = (Math.PI / wd).toFixed(2) + ' s';
        tsStr = (4 / (z * wn)).toFixed(2) + ' s';
        trStr = ((Math.PI - beta) / wd).toFixed(2) + ' s';
      } else if (Math.abs(z - 1) < 1e-6) {
        regime = 'Critically Damped';
        osStr = '0.0%';
        tpStr = 'None';
        tsStr = (4 / wn).toFixed(2) + ' s';
        trStr = (3.36 / wn).toFixed(2) + ' s';
      } else {
        regime = 'Overdamped';
        osStr = '0.0%';
        tpStr = 'None';
        const slowPole = wn * (z - Math.sqrt(z * z - 1));
        tsStr = (4 / slowPole).toFixed(2) + ' s';
        trStr = (2.2 / slowPole).toFixed(2) + ' s';
      }

      metricsEl.innerHTML = `
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:0.55rem;border-radius:8px;"><strong>Regime:</strong> ${regime}</div>
        <div style="background:#FEF3C7;border:1px solid #FDE68A;padding:0.55rem;border-radius:8px;"><strong>Overshoot (%OS):</strong> ${osStr}</div>
        <div style="background:#F0FDF4;border:1px solid #BBF7D0;padding:0.55rem;border-radius:8px;"><strong>Peak Time (tp):</strong> ${tpStr}</div>
        <div style="background:#F1F5F9;border:1px solid #CBD5E1;padding:0.55rem;border-radius:8px;"><strong>Rise Time (tr):</strong> ${trStr}</div>
        <div style="background:#EDE9FE;border:1px solid #DDD6FE;padding:0.55rem;border-radius:8px;"><strong>Settling (ts 2%):</strong> ${tsStr}</div>
      `;
    }

    [zIn, wnIn].forEach(i => i.addEventListener('input', render));
    el.querySelectorAll('[data-z]').forEach(btn => {
      btn.addEventListener('click', () => { zIn.value = btn.getAttribute('data-z'); render(); });
    });
    render();
  }

  // =========================================================================
  // LAB 5: Interactive Routh-Hurwitz Stability Checker (Topic 4)
  // =========================================================================
  function mountRouthHurwitz(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="margin-bottom:0.75rem;">
          <span class="badge badge-info">Interactive Lab 4.2</span>
          <h4 style="margin:0.25rem 0 0;">Interactive Routh-Hurwitz Stability Checker (3rd-Order System)</h4>
          <p style="margin:0.25rem 0 0;font-size:0.86rem;color:#475569;">Characteristic Equation: <code>a3*s^3 + a2*s^2 + a1*s + K = 0</code></p>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:0.65rem;margin-bottom:0.85rem;">
          <label style="font-size:0.85rem;font-weight:600;">a3 (s^3): <input type="number" data-in="a3" value="1" step="1" style="width:100%;padding:0.4rem;border:1px solid #CBD5E1;border-radius:6px;"></label>
          <label style="font-size:0.85rem;font-weight:600;">a2 (s^2): <input type="number" data-in="a2" value="4" step="1" style="width:100%;padding:0.4rem;border:1px solid #CBD5E1;border-radius:6px;"></label>
          <label style="font-size:0.85rem;font-weight:600;">a1 (s^1): <input type="number" data-in="a1" value="6" step="1" style="width:100%;padding:0.4rem;border:1px solid #CBD5E1;border-radius:6px;"></label>
          <label style="font-size:0.85rem;font-weight:600;">Gain K (s^0): <span data-val="k">12</span>
            <input type="range" data-in="k" min="-5" max="40" step="1" value="12" style="width:100%;">
          </label>
        </div>
        <div data-routh-out></div>
      </div>
    `;
    const a3In = el.querySelector('[data-in="a3"]');
    const a2In = el.querySelector('[data-in="a2"]');
    const a1In = el.querySelector('[data-in="a1"]');
    const kIn = el.querySelector('[data-in="k"]');
    const outEl = el.querySelector('[data-routh-out]');

    function render() {
      const a3 = parseFloat(a3In.value) || 0;
      const a2 = parseFloat(a2In.value) || 0;
      const a1 = parseFloat(a1In.value) || 0;
      const k = parseFloat(kIn.value) || 0;
      el.querySelector('[data-val="k"]').textContent = k;

      const b1 = a2 !== 0 ? ((a2 * a1 - a3 * k) / a2) : NaN;
      const c1 = k;
      const col = [a3, a2, b1, c1];

      let signChanges = 0;
      let prevSign = 0;
      col.forEach(v => {
        if (!isFinite(v) || v === 0) return;
        const s = v > 0 ? 1 : -1;
        if (prevSign !== 0 && s !== prevSign) signChanges++;
        prevSign = s;
      });

      let verdict = '', bg = '#F0FDF4', bd = '#86EFAC';
      const kCrit = a3 > 0 ? (a2 * a1) / a3 : 0;
      if (a3 <= 0 || a2 <= 0) {
        verdict = 'UNSTABLE (Non-positive leading coefficients; necessary condition failed)';
        bg = '#FEF2F2'; bd = '#FCA5A5';
      } else if (Math.abs(b1) < 1e-6 && k > 0) {
        verdict = 'MARGINALLY STABLE (Row of zeros at s^1; sustained oscillation at K_crit = ' + kCrit.toFixed(2) + ')';
        bg = '#FEF3C7'; bd = '#FCD34D';
      } else if (signChanges === 0 && b1 > 0 && c1 > 0) {
        verdict = 'STABLE (0 sign changes in first column; valid stability range: 0 < K < ' + kCrit.toFixed(2) + ')';
      } else {
        verdict = 'UNSTABLE (' + signChanges + ' sign change(s) in first column = ' + signChanges + ' RHP pole(s))';
        bg = '#FEF2F2'; bd = '#FCA5A5';
      }

      outEl.innerHTML = `
        <table class="notes-table" style="max-width:460px;margin-bottom:0.75rem;">
          <thead><tr><th>Row</th><th>Column 1 (Stability Test)</th><th>Column 2</th></tr></thead>
          <tbody>
            <tr><td><strong>s^3</strong></td><td>${a3.toFixed(2)}</td><td>${a1.toFixed(2)}</td></tr>
            <tr><td><strong>s^2</strong></td><td>${a2.toFixed(2)}</td><td>${k.toFixed(2)}</td></tr>
            <tr><td><strong>s^1</strong></td><td><strong>${isFinite(b1) ? b1.toFixed(2) : 'Zero Pivot'}</strong></td><td>0.00</td></tr>
            <tr><td><strong>s^0</strong></td><td><strong>${c1.toFixed(2)}</strong></td><td>0.00</td></tr>
          </tbody>
        </table>
        <div style="background:${bg};border:1px solid ${bd};padding:0.65rem 0.85rem;border-radius:8px;font-weight:700;font-size:0.9rem;">
          Verdict: ${verdict}
        </div>
      `;
    }

    [a3In, a2In, a1In, kIn].forEach(i => i.addEventListener('input', render));
    render();
  }

  // =========================================================================
  // LAB 2.2: ON/OFF Control with Deadband & Distance/Velocity Lag (Topic 2)
  // =========================================================================
  function mountOnOffLag(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="margin-bottom:0.75rem;">
          <span class="badge badge-info">Interactive Lab 2.1</span>
          <h4 style="margin:0.25rem 0 0;">ON/OFF (Two-Position) Control, Differential Gap &amp; Process Lag Simulator</h4>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:0.75rem;margin-bottom:0.85rem;">
          <label style="font-size:0.85rem;font-weight:600;">Set Point: <span data-val="sp">70</span> deg C
            <input type="range" data-in="sp" min="40" max="90" step="5" value="70" style="width:100%;">
          </label>
          <label style="font-size:0.85rem;font-weight:600;">Deadband (+/-): <span data-val="db">3.0</span> deg C
            <input type="range" data-in="db" min="0.5" max="10" step="0.5" value="3.0" style="width:100%;">
          </label>
          <label style="font-size:0.85rem;font-weight:600;">Process Lag L = d/v: <span data-val="lag">1.0</span> s
            <input type="range" data-in="lag" min="0" max="3.0" step="0.2" value="1.0" style="width:100%;">
          </label>
        </div>
        <canvas width="720" height="260" style="width:100%;height:auto;border-radius:8px;border:1px solid #E2E8F0;background:#fff;"></canvas>
        <div data-metrics style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.84rem;"></div>
      </div>
    `;
    const canvas = el.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const spIn = el.querySelector('[data-in="sp"]');
    const dbIn = el.querySelector('[data-in="db"]');
    const lagIn = el.querySelector('[data-in="lag"]');
    const metricsEl = el.querySelector('[data-metrics]');

    function render() {
      const sp = parseFloat(spIn.value);
      const db = parseFloat(dbIn.value);
      const lag = parseFloat(lagIn.value);
      el.querySelector('[data-val="sp"]').textContent = sp.toFixed(0);
      el.querySelector('[data-val="db"]').textContent = db.toFixed(1);
      el.querySelector('[data-val="lag"]').textContent = lag.toFixed(1);

      const tMax = 30, dt = 0.05;
      const lagSteps = Math.round(lag / dt);
      const uBuf = new Array(lagSteps + 1).fill(1);
      let temp = 30, heaterOn = true, switches = 0;
      let peakHi = sp, peakLo = sp;
      const pts = [];

      for (let t = 0; t <= tMax + 1e-9; t += dt) {
        if (heaterOn && temp >= sp + db) { heaterOn = false; switches++; }
        else if (!heaterOn && temp <= sp - db) { heaterOn = true; switches++; }
        uBuf.push(heaterOn ? 1 : 0);
        const uDelayed = uBuf.shift();
        const ambient = 25;
        const heatingPower = 115;
        const tau = 5.5;
        temp += (((uDelayed * heatingPower + ambient) - temp) / tau) * dt;
        if (t > 10) {
          if (temp > peakHi) peakHi = temp;
          if (temp < peakLo) peakLo = temp;
        }
        pts.push([t, temp]);
      }

      const pad = { l: 54, r: 20, t: 22, b: 34 };
      const { mapX, mapY } = drawGrid(ctx, canvas.width, canvas.height, pad, 'Time t (seconds)', 'Temperature (deg C)', 20, 120, tMax);

      // Deadband zone shading
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(pad.l, mapY(sp + db), canvas.width - pad.l - pad.r, mapY(sp - db) - mapY(sp + db));

      // Set point line
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pad.l, mapY(sp)); ctx.lineTo(canvas.width - pad.r, mapY(sp)); ctx.stroke();
      ctx.restore();

      // Temperature curve
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      pts.forEach(([t, y], i) => {
        const cx = mapX(t), cy = mapY(Math.max(20, Math.min(120, y)));
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();

      const avg = (peakHi + peakLo) / 2;
      metricsEl.innerHTML = `
        <div style="background:#FEF3C7;border:1px solid #FDE68A;padding:0.5rem;border-radius:8px;"><strong>Differential Gap:</strong> ${(sp - db).toFixed(1)} to ${(sp + db).toFixed(1)} deg C</div>
        <div style="background:#FEF2F2;border:1px solid #FCA5A5;padding:0.5rem;border-radius:8px;"><strong>Cycling Peak / Trough:</strong> ${peakHi.toFixed(1)} / ${peakLo.toFixed(1)} deg C</div>
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:0.5rem;border-radius:8px;"><strong>Average Value:</strong> ${avg.toFixed(1)} deg C</div>
        <div style="background:#F1F5F9;border:1px solid #CBD5E1;padding:0.5rem;border-radius:8px;"><strong>Relay Switches (30s):</strong> ${switches} cycles</div>
      `;
    }
    [spIn, dbIn, lagIn].forEach(i => i.addEventListener('input', render));
    render();
  }

  // =========================================================================
  // LAB 4.3: Interactive Bode Plot & Gain/Phase Margin Simulator (Topic 4)
  // =========================================================================
  function mountBodePlotter(el) {
    el.innerHTML = `
      <div class="lab-box" style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:1rem;">
        <div style="margin-bottom:0.75rem;">
          <span class="badge badge-info">Interactive Lab 4.3</span>
          <h4 style="margin:0.25rem 0 0;">Live Bode Plot &amp; Stability Margins Simulator</h4>
          <p style="margin:0.25rem 0 0;font-size:0.85rem;color:#475569;">Open-Loop Transfer Function: <code>G(s) = K / [ s * (tau1*s + 1) * (tau2*s + 1) ]</code></p>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:0.75rem;margin-bottom:0.85rem;">
          <label style="font-size:0.85rem;font-weight:600;">Loop Gain K: <span data-val="k">4.0</span>
            <input type="range" data-in="k" min="0.5" max="25" step="0.5" value="4.0" style="width:100%;">
          </label>
          <label style="font-size:0.85rem;font-weight:600;">Time Constant tau1: <span data-val="t1">0.5</span> s
            <input type="range" data-in="t1" min="0.1" max="2.0" step="0.1" value="0.5" style="width:100%;">
          </label>
          <label style="font-size:0.85rem;font-weight:600;">Time Constant tau2: <span data-val="t2">0.2</span> s
            <input type="range" data-in="t2" min="0.05" max="1.0" step="0.05" value="0.2" style="width:100%;">
          </label>
        </div>
        <canvas width="720" height="330" style="width:100%;height:auto;border-radius:8px;border:1px solid #E2E8F0;background:#fff;"></canvas>
        <div data-metrics style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.84rem;"></div>
      </div>
    `;
    const canvas = el.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const kIn = el.querySelector('[data-in="k"]');
    const t1In = el.querySelector('[data-in="t1"]');
    const t2In = el.querySelector('[data-in="t2"]');
    const metricsEl = el.querySelector('[data-metrics]');

    function render() {
      const K = parseFloat(kIn.value);
      const t1 = parseFloat(t1In.value);
      const t2 = parseFloat(t2In.value);
      el.querySelector('[data-val="k"]').textContent = K.toFixed(1);
      el.querySelector('[data-val="t1"]').textContent = t1.toFixed(1);
      el.querySelector('[data-val="t2"]').textContent = t2.toFixed(2);

      // Compute over log10(w) from -1 (0.1 rad/s) to +2 (100 rad/s)
      const logMin = -1, logMax = 2, N = 300;
      const pts = [];
      let wGc = null, phaseAtGc = null;
      let wPc = null, magAtPc = null;

      for (let i = 0; i <= N; i++) {
        const lw = logMin + ((logMax - logMin) * i) / N;
        const w = Math.pow(10, lw);
        const mag = K / (w * Math.sqrt(1 + (w * t1) ** 2) * Math.sqrt(1 + (w * t2) ** 2));
        const magDb = 20 * Math.log10(mag);
        const phase = -90 - (Math.atan(w * t1) * 180) / Math.PI - (Math.atan(w * t2) * 180) / Math.PI;
        if (i > 0) {
          const prev = pts[i - 1];
          if (wGc === null && prev.magDb >= 0 && magDb <= 0) {
            const frac = prev.magDb / (prev.magDb - magDb);
            wGc = Math.pow(10, prev.lw + frac * (lw - prev.lw));
            phaseAtGc = prev.phase + frac * (phase - prev.phase);
          }
          if (wPc === null && prev.phase >= -180 && phase <= -180) {
            const frac = (prev.phase + 180) / (prev.phase - phase);
            wPc = Math.pow(10, prev.lw + frac * (lw - prev.lw));
            magAtPc = prev.magDb + frac * (magDb - prev.magDb);
          }
        }
        pts.push({ lw, w, magDb, phase });
      }

      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, h);

      const padL = 58, padR = 20, pw = w - padL - padR;
      const mapX = (lw) => padL + ((lw - logMin) / (logMax - logMin)) * pw;

      // Top panel: Magnitude (-60 dB to +60 dB)
      const mTop = 18, mH = 130;
      const mapMagY = (db) => mTop + ((60 - Math.max(-60, Math.min(60, db))) / 120) * mH;
      ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 1;
      [-40, -20, 0, 20, 40].forEach(db => {
        const y = mapMagY(db);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
        ctx.fillStyle = '#475569'; ctx.font = '10px system-ui'; ctx.textAlign = 'right';
        ctx.fillText(db + ' dB', padL - 6, y + 3);
      });
      ctx.strokeStyle = '#64748B'; ctx.strokeRect(padL, mTop, pw, mH);
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#0F172A';
      ctx.beginPath(); ctx.moveTo(padL, mapMagY(0)); ctx.lineTo(w - padR, mapMagY(0)); ctx.stroke(); ctx.restore();

      ctx.strokeStyle = '#0284C7'; ctx.lineWidth = 2.4; ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = mapX(p.lw), y = mapMagY(p.magDb);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Bottom panel: Phase (-270 deg to -90 deg)
      const pTop = 166, pH = 128;
      const mapPhY = (deg) => pTop + ((-90 - Math.max(-270, Math.min(-90, deg))) / 180) * pH;
      ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 1;
      [-90, -135, -180, -225, -270].forEach(deg => {
        const y = mapPhY(deg);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
        ctx.fillStyle = '#475569'; ctx.font = '10px system-ui'; ctx.textAlign = 'right';
        ctx.fillText(deg + ' deg', padL - 6, y + 3);
      });
      ctx.strokeStyle = '#64748B'; ctx.strokeRect(padL, pTop, pw, pH);
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#DC2626';
      ctx.beginPath(); ctx.moveTo(padL, mapPhY(-180)); ctx.lineTo(w - padR, mapPhY(-180)); ctx.stroke(); ctx.restore();

      ctx.strokeStyle = '#7C3AED'; ctx.lineWidth = 2.4; ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = mapX(p.lw), y = mapPhY(p.phase);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Decade x-axis labels
      [-1, 0, 1, 2].forEach(dec => {
        const x = mapX(dec);
        ctx.fillStyle = '#334155'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(Math.pow(10, dec) + ' rad/s', x, pTop + pH + 16);
      });

      const gm = magAtPc !== null ? -magAtPc : Infinity;
      const pm = phaseAtGc !== null ? (180 + phaseAtGc) : 90;
      const isStable = gm > 0 && pm > 0;

      metricsEl.innerHTML = `
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:0.5rem;border-radius:8px;"><strong>Gain Margin (GM):</strong> ${isFinite(gm) ? gm.toFixed(1) + ' dB' : 'Infinite'}</div>
        <div style="background:#F5F3FF;border:1px solid #DDD6FE;padding:0.5rem;border-radius:8px;"><strong>Phase Margin (PM):</strong> ${pm.toFixed(1)} deg</div>
        <div style="background:#F1F5F9;border:1px solid #CBD5E1;padding:0.5rem;border-radius:8px;"><strong>Crossovers:</strong> w_gc = ${wGc ? wGc.toFixed(2) : '-'}, w_pc = ${wPc ? wPc.toFixed(2) : '-'} rad/s</div>
        <div style="background:${isStable ? '#F0FDF4' : '#FEF2F2'};border:1px solid ${isStable ? '#86EFAC' : '#FCA5A5'};padding:0.5rem;border-radius:8px;font-weight:700;"><strong>Status:</strong> ${isStable ? 'STABLE (GM > 0, PM > 0)' : 'UNSTABLE (Negative Margin)'}</div>
      `;
    }

    [kIn, t1In, t2In].forEach(i => i.addEventListener('input', render));
    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-djm-lab]').forEach((el) => {
      const type = el.getAttribute('data-djm-lab');
      if (type === 'loop-disturbance') mountLoopDisturbance(el);
      else if (type === 'onoff-lag') mountOnOffLag(el);
      else if (type === 'pid-tuning') mountPidTuning(el);
      else if (type === 'tf-modeling') mountTfModeling(el);
      else if (type === 'second-order') mountSecondOrder(el);
      else if (type === 'routh-hurwitz') mountRouthHurwitz(el);
      else if (type === 'bode-plotter') mountBodePlotter(el);
    });
  });
})();
