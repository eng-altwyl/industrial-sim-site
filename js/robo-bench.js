// مختبر الروبوتات: the wiring bench (SVG). Click a glowing terminal, then another, to lay a wire; click a wire to
// remove it. Run checks the wiring, then runs the mission's sketch on RoboSim at real speed.
window.RoboBench = function (host, ui) {
  const S = window.RoboSim, NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const svg = el('svg', { viewBox: '0 0 900 470', class: 'rb-svg', role: 'img', 'aria-label': 'طاولة التوصيل' }, host);

  // board terminals: top header and bottom header of an Uno-style board
  const TOP = ['GND3', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'];
  const BOT = ['3V3', '5V', 'GND', 'GND2', 'VIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  const POS = {};
  TOP.forEach((n, i) => (POS['b:' + n] = [96 + i * 20, 92]));
  BOT.forEach((n, i) => (POS['b:' + n] = [120 + i * 21 + (i >= 5 ? 24 : 0), 388]));
  const LBL = n => n.replace(/^GND\d$/, 'GND').replace(/^D(\d+)$/, (m, d) => (S.PWM.has(+d) ? '~' : '') + d);
  // terminal offsets of each part kind, relative to the part's x, y
  const OFF = {
    res: { 1: [-42, 0], 2: [42, 0] }, led: { a: [-10, 34], k: [10, 34] }, btn: { 1: [-30, 0], 2: [30, 0] },
    pot: { vcc: [-24, 36], w: [0, 36], gnd: [24, 36] }, buz: { p: [-10, 34], n: [10, 34] },
    servo: { sig: [-24, 44], vcc: [0, 44], gnd: [24, 44] }, sonar: { vcc: [-36, 40], trig: [-12, 40], echo: [12, 40], gnd: [36, 40] },
    motor: { in1: [-36, 54], in2: [-12, 54], ena: [12, 54], gnd: [36, 54] },
  };
  const COLORS = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

  let mission = null, parts = [], wires = [], pending = null, mach = null, running = false, inputs = { pressed: {}, knob: {}, dist: 60 }, raf = 0, lastT = 0, ranMs = 0, done = false;
  const gWires = el('g', {}, svg), gParts = el('g', {}, svg), gBoard = el('g', {}, svg), gTerm = el('g', {}, svg);
  svg.insertBefore(gBoard, gWires);

  // static board drawing
  el('rect', { x: 60, y: 70, width: 360, height: 340, rx: 14, fill: '#0b6e8f' }, gBoard);
  el('rect', { x: 32, y: 120, width: 56, height: 60, rx: 4, fill: '#c9ced6' }, gBoard);
  el('rect', { x: 36, y: 300, width: 44, height: 44, rx: 4, fill: '#1c1d22' }, gBoard);
  el('rect', { x: 200, y: 210, width: 170, height: 40, rx: 4, fill: '#15161a' }, gBoard);
  el('text', { x: 285, y: 236, 'text-anchor': 'middle', fill: '#cbd5e1', 'font-size': 12 }, gBoard).textContent = 'ATmega328P';
  el('text', { x: 240, y: 170, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 20, 'font-weight': 700 }, gBoard).textContent = 'UNO';
  el('rect', { x: 86, y: 80, width: 312, height: 24, rx: 3, fill: '#111' }, gBoard);
  el('rect', { x: 108, y: 376, width: 280, height: 24, rx: 3, fill: '#111' }, gBoard);
  const pinLed = el('circle', { cx: 150, cy: 140, r: 5, fill: '#5b4a1f' }, gBoard);
  el('text', { x: 150, y: 160, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 10 }, gBoard).textContent = 'L';
  for (const t in POS) {
    const [x, y] = POS[t], top = y < 200;
    el('text', { x, y: top ? y + 26 : y - 18, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 9.5, 'font-weight': 700 }, gBoard).textContent = LBL(t.slice(2));
  }
  el('text', { x: 240, y: 132, 'text-anchor': 'middle', fill: '#cbd5e1', 'font-size': 10 }, gBoard).textContent = 'DIGITAL (PWM ~)';
  el('text', { x: 170, y: 356, 'text-anchor': 'middle', fill: '#cbd5e1', 'font-size': 10 }, gBoard).textContent = 'POWER';
  el('text', { x: 330, y: 356, 'text-anchor': 'middle', fill: '#cbd5e1', 'font-size': 10 }, gBoard).textContent = 'ANALOG IN';

  // parts start in a tray under the table; a click puts each one on the table, then its terminals appear
  const gTray = el('g', {}, svg); svg.insertBefore(gTray, gWires);
  const trayAt = p => { const T = parts.filter(q => q.tray), i = T.indexOf(p), step = Math.min(84, 400 / Math.max(1, T.length)); return [505 + i * step, 438]; };
  function drawTray() {
    gTray.textContent = ''; if (!parts.some(p => p.tray)) return;
    el('rect', { x: 452, y: 404, width: 440, height: 62, rx: 10, fill: '#1e293b', stroke: '#F79C0C', 'stroke-width': 2, 'stroke-dasharray': '6 5' }, gTray);
    el('text', { x: 672, y: 419, 'text-anchor': 'middle', fill: '#fde68a', 'font-size': 11, 'font-weight': 700 }, gTray).textContent = 'صندوق القطع: اضغط قطعة لتضعها على الطاولة';
  }
  function place(p) {
    if (!p || !p.tray) return;
    const [fx, fy] = trayAt(p); p.tray = false; p.fly = { fx, fy, t0: performance.now() };
    window.SFX && SFX.play('relay');
    const left = parts.filter(q => q.tray).length;
    say(left ? `وضعت ${S.KINDS[p.kind].name} على الطاولة. بقي في الصندوق ${left}.` : mission ? 'كل القطع على الطاولة. الآن وصّل: ابدأ بالطرف المتوهّج. ' + mission.steps[0] : 'القطعة على الطاولة. وصّل أطرافها كما تريد.', left ? '' : 'ok');
    const anim = () => { drawTray(); drawParts(lastState); if (parts.some(q => q.fly)) requestAnimationFrame(anim); else redraw(lastState); };
    requestAnimationFrame(anim);
  }
  // drag: a part on the table moves with the pointer (its wires follow); a part dragged out of the box lands where it is dropped
  const at = e => { const m = svg.getScreenCTM().inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [q.x, q.y]; };
  let drag = null, dragged = false;
  gParts.addEventListener('pointerdown', e => {
    const g = e.target.closest('.rb-part'); if (!g || e.target.closest('.rb-press') || e.button > 0) return;
    const p = parts.find(q => q.id === g.dataset.id), [x, y] = at(e); if (!p) return;
    drag = { p, dx: p.tray ? 0 : p.x - x, dy: p.tray ? 0 : p.y - y, x0: x, y0: y }; dragged = false;
    try { g.setPointerCapture(e.pointerId); } catch {}
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return; const [x, y] = at(e);
    if (!dragged && Math.hypot(x - drag.x0, y - drag.y0) < 6) return;
    dragged = true; e.preventDefault();
    const p = drag.p, vb = svg.viewBox.baseVal;
    if (p.tray) { p.tray = false; delete p.fly; }
    p.x = Math.max(vb.x + 40, Math.min(vb.x + vb.width - 40, x + drag.dx)); p.y = Math.max(vb.y + 30, Math.min(vb.y + vb.height - 60, y + drag.dy));
    drawTray(); drawWires(); drawParts(lastState); drawTerms();
  });
  const endDrag = () => { if (drag && dragged) { const p = drag.p; say(S.KINDS[p.kind].name + ' في مكانه الجديد. أسلاكه تتبعه أينما حرّكته.', 'ok'); redraw(lastState); } drag = null; };
  svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
  gParts.addEventListener('click', e => { if (dragged) { dragged = false; return; } const g = e.target.closest('.rb-traypart'); if (g) place(parts.find(q => q.id === g.dataset.id)); });
  gParts.addEventListener('keydown', e => { const g = e.target.closest('.rb-traypart'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); place(parts.find(q => q.id === g.dataset.id)); } });

  const termPos = t => { if (POS[t]) return POS[t]; const [id, k] = t.split(':'), p = parts.find(q => q.id === id); const o = OFF[p.kind][k]; return [p.x + o[0], p.y + o[1]]; };
  const allTerms = () => Object.keys(POS).concat(parts.filter(p => !p.tray).flatMap(p => Object.keys(OFF[p.kind]).map(k => p.id + ':' + k)));
  const nameOf = t => { if (t.startsWith('b:')) return 'اللوحة ' + LBL(t.slice(2)); const [id, k] = t.split(':'), p = parts.find(q => q.id === id); return S.KINDS[p.kind].name + ' (' + S.KINDS[p.kind].pins[k] + ')'; };

  function drawParts(st) {
    gParts.textContent = '';
    for (const p of parts) {
      let x = p.x, y = p.y, k = 1;
      if (p.tray) { [x, y] = trayAt(p); k = 0.55; }
      else if (p.fly) { const f = Math.min(1, (performance.now() - p.fly.t0) / 480), e = f * f * (3 - 2 * f); x = p.fly.fx + (p.x - p.fly.fx) * e; y = p.fly.fy + (p.y - p.fly.fy) * e - Math.sin(Math.PI * e) * 60; k = 0.55 + 0.45 * e; if (f >= 1) delete p.fly; }
      const g = el('g', { transform: `translate(${x} ${y}) scale(${k})`, class: 'rb-part' + (p.tray ? ' rb-traypart' : ''), 'data-id': p.id }, gParts);
      if (p.tray) { g.setAttribute('tabindex', 0); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'ضع ' + S.KINDS[p.kind].name + ' على الطاولة'); el('title', {}, g).textContent = 'اضغط لتضع ' + S.KINDS[p.kind].name + ' على الطاولة'; }
      const s = (st && st[p.id]) || {};
      if (p.kind === 'res') { el('line', { x1: -42, y1: 0, x2: 42, y2: 0, stroke: '#94a3b8', 'stroke-width': 3 }, g); el('rect', { x: -22, y: -8, width: 44, height: 16, rx: 7, fill: '#d8c79a' }, g); ['#ef4444', '#ef4444', '#92400e', '#d4af37'].forEach((c, i) => el('rect', { x: -14 + i * 8, y: -8, width: 4, height: 16, fill: c }, g)); el('text', { x: 0, y: -14, 'text-anchor': 'middle', class: 'rb-t' }, g).textContent = '220Ω'; }
      if (p.kind === 'led') {
        const col = s.burnt ? '#6b7280' : s.on ? `rgba(239,68,68,${0.35 + 0.65 * (s.level || 1)})` : '#7f1d1d';
        el('line', { x1: -10, y1: 8, x2: -10, y2: 34, stroke: '#94a3b8', 'stroke-width': 2.5 }, g); el('line', { x1: 10, y1: 8, x2: 10, y2: 28, stroke: '#94a3b8', 'stroke-width': 2.5 }, g); el('line', { x1: 10, y1: 28, x2: 10, y2: 34, stroke: '#94a3b8', 'stroke-width': 2.5 }, g);
        if (s.on) el('circle', { r: 26 * (s.level || 1), fill: 'rgba(248,113,113,.35)', class: 'rb-glow' }, g);
        el('path', { d: 'M-13 10 V-6 A13 13 0 0 1 13 -6 V10 Z', fill: col, stroke: '#450a0a' }, g);
        if (s.burnt) el('text', { x: 0, y: -22, 'text-anchor': 'middle', class: 'rb-t', fill: '#dc2626' }, g).textContent = 'احترقت!';
        el('text', { x: -10, y: 50, 'text-anchor': 'middle', class: 'rb-t' }, g).textContent = '+'; el('text', { x: 10, y: 50, 'text-anchor': 'middle', class: 'rb-t' }, g).textContent = '−';
      }
      if (p.kind === 'btn') { const on = inputs.pressed[p.id]; el('rect', { x: -22, y: -18, width: 44, height: 36, rx: 5, fill: '#334155' }, g); el('circle', { r: on ? 10 : 12, fill: on ? '#0f172a' : '#1e293b', stroke: '#94a3b8' }, g); el('text', { x: 0, y: -24, 'text-anchor': 'middle', class: 'rb-t' }, g).textContent = 'اضغط هنا'; if (!p.tray) g.classList.add('rb-press'); }
      if (p.kind === 'pot') { const k = inputs.knob[p.id] ?? 0.5; el('rect', { x: -30, y: -14, width: 60, height: 40, rx: 6, fill: '#1d4ed8' }, g); el('circle', { cx: 0, cy: 6, r: 13, fill: '#e2e8f0' }, g); el('line', { x1: 0, y1: 6, x2: 0, y2: -5, stroke: '#0f172a', 'stroke-width': 3, transform: `rotate(${-135 + 270 * k} 0 6)` }, g); }
      if (p.kind === 'buz') { el('circle', { r: 18, fill: '#111827' }, g); el('circle', { r: 3, fill: '#374151' }, g); if (s.on) [24, 32].forEach(r => el('circle', { r, fill: 'none', stroke: '#f59e0b', 'stroke-width': 2, class: 'rb-wave' }, g)); }
      if (p.kind === 'servo') { el('rect', { x: -30, y: -16, width: 60, height: 40, rx: 4, fill: '#1d4ed8' }, g); el('circle', { cx: 0, cy: 0, r: 7, fill: '#f8fafc' }, g); el('rect', { x: -4, y: -44, width: 8, height: 44, rx: 4, fill: '#f8fafc', transform: `rotate(${(s.angle ?? 90) - 90} 0 0)` }, g); el('text', { x: 40, y: 4, class: 'rb-t' }, g).textContent = s.angle != null ? s.angle + '°' : ''; }
      if (p.kind === 'sonar') { el('rect', { x: -46, y: -16, width: 92, height: 36, rx: 4, fill: '#1e40af' }, g); [-22, 22].forEach(x => { el('circle', { cx: x, cy: 2, r: 14, fill: '#cbd5e1' }, g); el('circle', { cx: x, cy: 2, r: 9, fill: '#475569' }, g); }); el('text', { x: 0, y: -22, 'text-anchor': 'middle', class: 'rb-t' }, g).textContent = 'HC-SR04 · جسم على ' + inputs.dist + ' سم'; }
      if (p.kind === 'motor') { el('rect', { x: -48, y: -26, width: 96, height: 62, rx: 6, fill: '#7f1d1d' }, g); el('text', { x: 0, y: -32, 'text-anchor': 'middle', class: 'rb-t' }, g).textContent = 'L298N + محرك'; const w = el('g', { class: 'rb-wheel', transform: `rotate(${p.rot || 0})` }, el('g', { transform: 'translate(0 4)' }, g)); el('circle', { r: 20, fill: '#111', stroke: '#facc15', 'stroke-width': 3 }, w); for (let i = 0; i < 6; i++) el('line', { x1: 0, y1: 0, x2: 0, y2: -18, stroke: '#facc15', 'stroke-width': 2, transform: `rotate(${i * 60})` }, w); if (s.speed) el('text', { x: 0, y: 32, 'text-anchor': 'middle', class: 'rb-t', fill: '#fff' }, g).textContent = s.speed > 0 ? 'أمام ▶' : '◀ خلف'; }
      if (!p.tray) Object.entries(OFF[p.kind]).forEach(([k, o]) => el('text', { x: o[0], y: o[1] + 16, 'text-anchor': 'middle', class: 'rb-pin' }, g).textContent = p.kind === 'led' || p.kind === 'res' || p.kind === 'btn' ? '' : k.toUpperCase());
    }
  }
  function drawWires() {
    gWires.textContent = '';
    wires.forEach(([a, b], i) => {
      const [x1, y1] = termPos(a), [x2, y2] = termPos(b), dy = Math.max(40, Math.abs(x2 - x1) * 0.25);
      const d = `M${x1} ${y1} C${x1} ${y1 + (y1 < 200 ? -dy : dy)} ${x2} ${y2 + (y2 < 200 ? -dy : dy)} ${x2} ${y2}`;
      el('path', { d, stroke: '#0003', 'stroke-width': 8, fill: 'none' }, gWires);
      const w = el('path', { d, stroke: COLORS[i % COLORS.length], 'stroke-width': 4.5, fill: 'none', 'stroke-linecap': 'round', class: 'rb-wire' }, gWires);
      w.addEventListener('click', () => { wires.splice(i, 1); redraw(); say('أُزيل السلك.'); });
      el('title', {}, w).textContent = nameOf(a) + ' ↔ ' + nameOf(b) + ' (اضغط لإزالته)';
    });
  }
  function drawTerms() {
    gTerm.textContent = '';
    for (const t of allTerms()) {
      const [x, y] = termPos(t), used = wires.some(w => w.includes(t));
      const c = el('circle', { cx: x, cy: y, r: 6.5, class: 'rb-term' + (pending === t ? ' sel' : '') + (used ? ' used' : '') + (hint(t) ? ' hint' : ''), tabindex: 0, 'aria-label': nameOf(t) }, gTerm);
      el('title', {}, c).textContent = nameOf(t);
      const go = () => clickTerm(t);
      c.addEventListener('click', go); c.addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go()));
    }
  }
  // the next unmet connection of the mission glows, so a beginner always knows where to click
  function hint(t) { if (!mission || running) return false; const c = S.Circuit(parts, wires, { mode: {}, out: {}, servo: {} }); const m = mission.need.find(([a, b]) => !c.same(a, b)); return !!m && (m[0] === t || m[1] === t); }
  function clickTerm(t) {
    if (!pending) { pending = t; say('اختر الطرف الآخر لـ ' + nameOf(t) + '.'); window.SFX && SFX.play('relay'); }
    else if (pending === t) { pending = null; say('أُلغي الاختيار.'); }
    else { if (!wires.some(([a, b]) => (a === pending && b === t) || (a === t && b === pending))) wires.push([pending, t]); say('وُصّل: ' + nameOf(pending) + ' ↔ ' + nameOf(t)); pending = null; }
    redraw();
  }
  function redraw(st) { drawTray(); drawWires(); drawParts(st); drawTerms(); renderControls(); if (ui.onChange) ui.onChange(); }
  const say = (m, kind) => ui.msg && ui.msg(m, kind);

  // knobs and sliders for the inputs on the bench
  function renderControls() {
    if (!ui.controls) return;
    const need = parts.filter(p => p.kind === 'pot' || p.kind === 'sonar');
    const key = need.map(p => p.id).join();
    if (ui.controls.dataset.k === key) return; ui.controls.dataset.k = key; ui.controls.textContent = '';
    for (const p of need) {
      const l = document.createElement('label');
      const r = Object.assign(document.createElement('input'), { type: 'range', min: p.kind === 'pot' ? 0 : 2, max: p.kind === 'pot' ? 100 : 200, value: p.kind === 'pot' ? (inputs.knob[p.id] ?? 0.5) * 100 : inputs.dist });
      l.append(p.kind === 'pot' ? 'مقبض المقاومة المتغيرة ' : 'مسافة الجسم أمام الحساس (سم) ', r);
      r.oninput = () => { if (p.kind === 'pot') inputs.knob[p.id] = r.value / 100; else inputs.dist = +r.value; if (!running) drawParts(); };
      ui.controls.appendChild(l);
    }
  }
  // the push button: hold it with mouse or finger
  (window.whyPins ||= {}).rbBench = () => ({ st: running && mach && mach.st, inputs, wires }); // js/why.js
  svg.addEventListener('pointerdown', e => { const g = e.target.closest('.rb-press'); if (g) { inputs.pressed[g.dataset.id] = true; drawParts(lastState); } });
  addEventListener('pointerup', () => { if (Object.keys(inputs.pressed).length) { inputs.pressed = {}; drawParts(lastState); } });

  let lastState = null;
  function tick(now) {
    const dt = Math.min(1000, now - (lastT || now)); lastT = now; // real time even at low frame rates
    const env = () => S.Circuit(parts, wires, mach.st, inputs);
    mach.step(dt); ranMs += dt;
    if (mach.st.error) { const e = mach.st.error; stop(); ui.onError && ui.onError(e); return; }
    const c = env(); const st = c.state(); lastState = st;
    if (c.shorts.length) { stop(); say('توقف: قصر بين مخرج والأرضي. افصل السلك الخاطئ.', 'bad'); return; }
    parts.forEach(p => { if (p.kind === 'motor') p.rot = ((p.rot || 0) + (st[p.id].speed || 0) * dt * 0.6) % 360; });
    pinLed.setAttribute('fill', mach.st.out[13] > 0 && mach.st.mode[13] === 'out' ? '#ffb020' : '#5b4a1f');
    drawParts(st);
    if (ui.serial) ui.serial(mach.st.serial);
    const burnt = parts.find(p => st[p.id] && st[p.id].burnt);
    if (burnt && !done) { say('احترقت اللمبة! وصلتها بالرجل مباشرة بلا مقاومة، فمرّ تيار كبير. أضف مقاومة 220 Ω بين الرجل واللمبة.', 'bad'); window.SFX && SFX.play('trip'); done = 'burnt'; }
    if (mission && !done && ranMs > 2500 && !S.check(mission, parts, wires).missing.length) { done = true; ui.onSolved && ui.onSolved(mission); }
    raf = requestAnimationFrame(tick);
  }
  function run(prog) {
    const wait = parts.filter(p => p.tray);
    if (wait.length) { say('ضع القطع على الطاولة أولاً: ' + wait.map(p => S.KINDS[p.kind].name).join('، ') + ' ما زالت في الصندوق.', 'warn'); return false; }
    const r = S.check(mission, parts, wires);
    if (r.errs.length) { say(r.errs.join('\n'), 'bad'); return false; }
    if (r.missing.length) say('تنبيه: ' + r.missing.length + ' توصيلة ناقصة. البرنامج يعمل، لكن الدائرة لن تتصرف كما يجب. أولها: ' + nameOf(r.missing[0][0]) + ' ↔ ' + nameOf(r.missing[0][1]), 'warn');
    else say('التوصيل صحيح. البرنامج يعمل الآن.', 'ok');
    mach = S.Machine(prog || mission.prog, () => S.Circuit(parts, wires, mach.st, inputs)); mach.start();
    running = true; done = false; ranMs = 0; lastT = 0; drawTerms(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    return true;
  }
  function stop() { running = false; cancelAnimationFrame(raf); lastState = null; pinLed.setAttribute('fill', '#5b4a1f'); parts.forEach(p => (p.rot = 0)); redraw(); }

  return {
    load(m) { stop(); mission = m; parts = m.parts.map(p => ({ ...p, tray: true })); wires = []; pending = null; inputs = { pressed: {}, knob: {}, dist: 60 }; redraw(); say('القطع في الصندوق أسفل الطاولة. اضغط كل قطعة لتضعها في مكانها، ثم وصّلها.'); },
    free() { stop(); mission = null; parts = []; wires = []; pending = null; redraw(); say('بناء حر: أضف القطع من القائمة ووصّلها كما تريد، ثم اختر برنامجاً وشغّل.'); },
    add(kind) { const n = parts.filter(p => p.kind === kind).length + 1, i = parts.length; parts.push({ id: kind + n, kind, x: 540 + (i % 3) * 120, y: 130 + Math.floor(i / 3) * 130, tray: true }); redraw(); say('القطعة في الصندوق أسفل الطاولة. اضغطها لتضعها.'); },
    autoWire() { if (!mission) return; stop(); parts.forEach(p => (p.tray = false)); wires = mission.need.map(w => w.slice()); redraw(); say('وُصّلت الأسلاك. تتبّع كل سلك وافهم لماذا هو هنا، ثم شغّل.'); },
    clear() { stop(); wires = []; pending = null; redraw(); say('أُزيلت كل الأسلاك.'); },
    run, stop,
    // a saved build and the material for the printed report
    snapshot() { return { m: mission && mission.id, parts: parts.map(({ fly, ...p }) => ({ ...p })), wires: wires.map(w => w.slice()) }; },
    restore(o, m) { stop(); mission = m || null; parts = o.parts.map(p => ({ ...p })); wires = o.wires.map(w => w.slice()); pending = null; redraw(); say('فُتح المشروع المحفوظ كما تركته.', 'ok'); },
    sheet() { return { svg: svg.outerHTML, parts: parts.map(p => S.KINDS[p.kind].name), wires: wires.map(([a, b]) => [nameOf(a), nameOf(b)]) }; },
    get running() { return running; }, get mission() { return mission; }, get wires() { return wires; },
    missing() { return mission ? S.check(mission, parts, wires).missing.map(([a, b]) => nameOf(a) + ' ↔ ' + nameOf(b)) : []; },
  };
};
