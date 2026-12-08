(() => {
  /* ---------- DOL panel on the real circuit solver: the student wires it, the solver decides what happens ---------- */
  const TY = Electric.TYPES, SOL = PANEL_EXAMPLES['تشغيل مباشر DOL'];
  const clone = o => JSON.parse(JSON.stringify(o));
  const COLORS = [['#8b4513', 'بني L1'], ['#1f2937', 'أسود L2'], ['#6b7280', 'رمادي L3'], ['#dc2626', 'أحمر تحكم'], ['#2563eb', 'أزرق نيوترال'], ['#16a34a', 'أخضر/أصفر أرضي']];
  const BG = `<rect x="10" y="10" width="980" height="660" rx="12" fill="#a3aebf"/>` +
    [120, 290, 460].map(y => `<rect x="20" y="${y + 52}" width="960" height="16" fill="#d7dde5" stroke="#7b8796"/>`).join('');
  const msgEl = $('#msg');
  const say = (m, cls = '') => { msgEl.textContent = m; msgEl.className = 'msg ' + cls; };
  const logEl = $('#log');
  const log = (m, cls) => { const d = document.createElement('div'); d.className = cls; d.textContent = m; logEl.prepend(d); if (logEl.children.length > 40) logEl.lastElementChild.remove(); };
  let solved = null;

  const board = WireBoard({
    svg: $('#panel'), types: TY, editable: true, background: BG, ortho: true, lane: 5, stub: 16,
    onChange: () => localStorage.setItem('classic-wires2', JSON.stringify(board.wires)),
    onMeter: (id, tool) => meter(id, tool),
    onWhy: p => solved && whyNot(board, solved.P, p).forEach(m => log('🔎 ' + m, 'info')),
    onClamp: w => {
      const r = solved && solved.P.f(w.a);
      const I = solved ? Math.max(0, ...solved.motorLines.filter(([x]) => x === r).map(x => x[1])) : 0;
      // shortcut: coils and lamps read a fixed ~0.08 A; enough to show "current flows here".
      const coil = !I && solved && board.parts.some(p => (p.st.coil || p.st.lit) && TY[p.type].terms(p).some(([n]) => solved.P.f(p.id + '.' + n) === r));
      meter.show((I || (coil ? 0.08 : 0)).toFixed(2) + ' A', `التيار في السلك ${w.a} ↔ ${w.b}` + (w.cap ? ` · كابل ${w.s || 2.5}mm² يتحمل ${w.cap}A` : ''));
    },
    onWireSize: w => log(`تم تغيير الكابل ${w.a} ↔ ${w.b} إلى ${w.s}mm².`, 'ok'),
  });
  const meter = Instruments(board, () => solved, (d, info) => { $('#lcd').textContent = d; $('#meterInfo').textContent = info; });
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem('classic-wires2')) || []; } catch {}
  board.load({ parts: clone(SOL.parts), wires: Array.isArray(saved) ? saved : [] });
  const P = id => board.parts.find(p => p.id === id);
  Assistant(board, { el: $('#assist'), ref: () => SOL, P: () => solved && solved.P });
  // Save / open / export: the parts are fixed here, so a file brings back its wiring onto them.
  SheetIO({ host: $('.page-title .row'), board, kind: 'classic', title: 'لوحة', many: 'لوحات', size: [1000, 680],
    onLoad: d => { board.load({ parts: board.save().parts, wires: Array.isArray(d.wires) ? d.wires : [] }); localStorage.setItem('classic-wires2', JSON.stringify(board.wires)); } });
  // Parts are fixed on this page: only wiring changes, so a drag or Delete must not move or remove them.
  board.remove = () => say('في هذه اللوحة القطع ثابتة؛ غيّر الأسلاك فقط. للتصميم الحر افتح باني اللوحات.', 'bad');

  // Compare the student's wires with the reference panel (wires only: contacts and coils are the solver's job).
  function check() {
    const uf = list => { const par = {}, f = x => (par[x] && par[x] !== x ? (par[x] = f(par[x])) : x); list.forEach(w => { const a = f(w.a), b = f(w.b); if (a !== b) par[a] = b; }); return f; };
    const ref = uf(SOL.wires), mine = uf(board.wires);
    const missing = SOL.wires.filter(w => mine(w.a) !== mine(w.b)).map(w => `${w.a} ↔ ${w.b}`);
    const wrong = board.wires.filter(w => ref(w.a) !== ref(w.b)).map(w => `${w.a} ↔ ${w.b}`);
    if (wrong.length) return say('⚡ أسلاك في غير مكانها (قد تسبب قصراً):\n' + wrong.slice(0, 5).join('\n'), 'bad');
    if (missing.length) return say(`الدائرة غير مكتملة (${missing.length} توصيلة ناقصة):\n` + missing.slice(0, 5).join('\n') + (missing.length > 5 ? '\n…' : ''), 'bad');
    say('✔ التوصيل صحيح 100%. ارفع Q1 و Q2 ثم اضغط زر التشغيل الأخضر S2.', 'ok');
  }

  $('#colors').innerHTML = COLORS.map(([c, n]) => `<button class="wc ${c === '#dc2626' ? 'on' : ''}" title="${n}" data-c="${c}" style="--c:${c}"></button>`).join('');
  board.color = '#dc2626';
  $('#colors').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; board.pickColor(b.dataset.c); $$('.wc').forEach(x => x.classList.toggle('on', x === b)); };
  $('#tools').onclick = e => { const b = e.target.closest('[data-tool]'); if (!b) return; board.tool = b.dataset.tool; $$('#tools button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#btnCheck').onclick = check;
  $('#btnSolve').onclick = () => { board.load({ parts: board.save().parts, wires: clone(SOL.wires) }); say('تم التوصيل حسب المخطط. ارفع Q1 و Q2 (اضغط ذراعيهما) ثم اضغط زر التشغيل الأخضر S2.', 'ok'); };
  $('#btnClear').onclick = () => { board.load({ parts: board.save().parts, wires: [] }); say('تم مسح كل الأسلاك.'); };
  $('#load').oninput = e => { P('M1').props.load = +e.target.value; $('#loadV').textContent = e.target.value + '%'; };
  $('#ir').oninput = e => { P('F1').props.Ir = +e.target.value; $('#irV').textContent = (+e.target.value).toFixed(1) + ' A'; board.render(); };
  // The same controls as on the board, under it: breakers raise/lower, S2/S1 are held like real push-buttons.
  const op = (id, n, d) => { const p = P(id); TY[p.type].ctl(p, n, d); };
  $('#q1Btn').onclick = () => op('Q1', 'lever', true);
  $('#q2Btn').onclick = () => op('Q2', 'lever', true);
  hold($('#s2Btn'), v => op('S2', 'push', v));
  hold($('#s1Btn'), v => op('S1', 'push', v));
  $('#f1reset').onclick = () => {
    if ((P('F1').st.heat || 0) >= 40) return say('الأوفرلود ما زال ساخناً، انتظر حتى يبرد ثم أعد الضبط.', 'bad');
    Electric.resetAll(board); say('تمت إعادة ضبط الأوفرلود.', 'ok');
  };

  const status = $('#status');
  const ST = [['K1', 'ملف K1'], ['RUN', 'المحرك'], ['H1', 'لمبة تشغيل'], ['H2', 'لمبة عطل'], ['TRIP', 'فصل حراري'], ['CTRL', 'دائرة التحكم']];
  status.innerHTML = ST.map(([k, l]) => `<div><span class="led ${k === 'TRIP' || k === 'H2' ? 'red' : ''}" data-s="${k}"></span>${l}</div>`).join('');
  const sled = Object.fromEntries($$('[data-s]', status).map(e => [e.dataset.s, e]));
  const narrator = Narrator(board), monitor = SysMon(board, $('#sysmon'));
  board.section = 2.5; $('#section').onchange = e => { board.section = +e.target.value; };
  let flash = null; // short circuit: flash the shorted wires for a few seconds
  loop(dt => {
    solved = Electric.solve(board, dt);
    solved.ev.forEach(m => log(m, 'bad'));
    narrator.step().forEach(m => log('💬 ' + m, 'info'));
    board.paint(Electric.wireState(solved.P, Electric.flowNets(board, solved.P)));
    board.live();
    if (solved.short) flash = { ...solved.short, until: performance.now() + 4000 };
    if (flash && performance.now() > flash.until) flash = null;
    board.mark(w => flash && flash.P.f(w.a) === flash.root);
    monitor(dt);
    const vals = { K1: P('K1').st.on, RUN: P('M1').st.mode === 'run', H1: P('H1').st.lit, H2: P('H2').st.lit, TRIP: P('F1').st.trip, CTRL: P('Q2').st.on };
    for (const k in sled) sled[k].classList.toggle('on', !!vals[k]);
    const heat = Math.min(100, (P('F1').st.heat || 0) / 1.5), I = P('M1').st.I || 0;
    $('#heat').style.width = heat + '%'; $('#heatV').textContent = Math.round(heat) + '%';
    $('#heat').parentElement.classList.toggle('hot', heat >= 60);
    $('#motI').textContent = I.toFixed(1) + ' A'; $('#motI').classList.toggle('over', I > P('F1').props.Ir);
    [['Q1', '#q1Btn'], ['Q2', '#q2Btn']].forEach(([id, sel]) => {
      const q = P(id).st, b = $(sel), t = q.trip ? 'فصل (Trip)' : q.on ? 'مرفوع' : 'مفصول';
      if (b.lastElementChild.textContent !== t) { b.lastElementChild.textContent = t; b.setAttribute('aria-pressed', !!q.on); b.classList.toggle('on', !!q.on); b.classList.toggle('trip', !!q.trip); }
    });
  });

  /* ---------- Temperature controller (ON/OFF with hysteresis) ---------- */
  const tc = { T: 25, Th: 25, sv: 120, hys: 3, P: 15, out: false, on: true, hist: [], acc: 0 };
  $$('[data-tc]').forEach(b => hold(b, v => (tc.btn = v ? +b.dataset.tc : 0)));
  $('#hys').oninput = e => (tc.hys = +e.target.value || 1);
  $('#pw').oninput = e => (tc.P = +e.target.value);
  $('#tcPower').onclick = e => { tc.on = !tc.on; e.target.textContent = tc.on ? 'تشغيل المنظم' : 'المنظم مطفأ'; e.target.classList.toggle('on', tc.on); };
  const cv = $('#tcChart'), g = cv.getContext('2d');
  let rep = 0;
  loop(dt => {
    if (tc.btn) { rep += dt; if (rep > 0.12) { rep = 0; tc.sv = clamp(tc.sv + tc.btn, 30, 250); } } else rep = 1;
    if (!tc.on) tc.out = false;
    else if (tc.T < tc.sv - tc.hys) tc.out = true;
    else if (tc.T > tc.sv) tc.out = false;
    tc.Th += ((tc.out ? tc.P : 0) - 0.4 * (tc.Th - tc.T)) * dt;
    tc.T += (0.15 * (tc.Th - tc.T) - 0.02 * (tc.T - 25)) * dt;
    $('#pv').textContent = tc.on ? tc.T.toFixed(0) : '----';
    $('#sv').textContent = tc.sv;
    $('#tcOut').classList.toggle('on', tc.out);
    tc.acc += dt;
    if (tc.acc >= 0.2) {
      tc.acc = 0; tc.hist.push([tc.T, tc.sv, tc.out]); if (tc.hist.length > 300) tc.hist.shift();
      const W = cv.width, H = cv.height, y = t => H - 20 - (t / 300) * (H - 44);
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#97a3c4'; g.font = Math.round(12 * Math.max(1, cv.width / (cv.clientWidth || cv.width))) + 'px sans-serif'; // same on-screen size in a narrow column
      g.direction = 'ltr'; g.textAlign = 'left'; // the page is RTL: without this the axis labels fall off the left edge
      const L0 = 8 + g.measureText('300°').width; // room for the widest axis label
      [0, 100, 200, 300].forEach(t => { g.fillText(t + '°', 4, y(t) + 4); g.fillStyle = '#26315a'; g.fillRect(L0, y(t), W, 1); g.fillStyle = '#97a3c4'; });
      const x = i => L0 + i * (W - L0 - 6) / 300;
      tc.hist.forEach(([, , o], i) => { if (o) { g.fillStyle = '#ffb70333'; g.fillRect(x(i), H - 18, 3, 8); } });
      const line = (k, c, dash) => { g.strokeStyle = c; g.setLineDash(dash); g.lineWidth = 2; g.beginPath(); tc.hist.forEach((h, i) => (i ? g.lineTo : g.moveTo).call(g, x(i), y(h[k]))); g.stroke(); };
      line(1, '#22c55e', [6, 4]); line(0, '#ef4444', []); g.setLineDash([]);
    }
  });
})();
