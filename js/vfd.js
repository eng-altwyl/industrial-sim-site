/* Inverter simulator: brand profiles (drives.js) on one drive model, wired on a WireBoard. */
(() => {
  const ET = Electric.TYPES, IN = 8; // motor nameplate current (4 kW)
  const own = k => Object.prototype.hasOwnProperty.call(DRIVES, k);
  let key = own(params.get('brand')) ? params.get('brand') : own(localStorage.getItem('vfd-brand')) ? localStorage.getItem('vfd-brand') : 'siemens';
  let D = DRIVES[key], val = {};

  const DRIVE_TERMS = [['L1', 40, 12], ['L2', 80, 12], ['L3', 120, 12], ['PE', 170, 12],
    ['U', 24, 188], ['V', 54, 188], ['W', 84, 188], ['com', 128, 188], ['fwd', 156, 188], ['rev', 184, 188], ['pre', 212, 188], ['rst', 240, 188], ['p10', 272, 188], ['ai', 300, 188], ['gnd', 328, 188]];
  const types = {
    supply: ET.supply, mcb3: ET.mcb3, motor3: ET.motor3, sel2: ET.sel2,
    drive: {
      prefix: 'U', name: 'إنفيرتر', size: () => [350, 200], terms: () => DRIVE_TERMS,
      label: (p, n) => (n === 'PE' ? 'PE' : D.terms[n]),
      draw: () => `<rect width="350" height="200" rx="10" fill="${D.color}" stroke="#111" stroke-width="2"/>
        <rect x="12" y="30" width="326" height="132" rx="8" fill="#00000055"/>
        <rect x="120" y="42" width="110" height="34" rx="4" fill="#120404"/><text class="wb-lbl" x="175" y="65" style="fill:#ff3b30;font-family:monospace">VFD</text>
        <text class="wb-lbl w" x="175" y="104" style="font-size:18px">${D.brand}</text><text class="wb-lbl w" x="175" y="126">${D.model}</text>
        <text class="wb-lbl w" x="62" y="150" style="font-size:10px">القدرة ↓ المحرك</text><text class="wb-lbl w" x="230" y="150" style="font-size:10px">أطراف التحكم</text>`,
    },
    pot: {
      prefix: 'R', name: 'مقاومة متغيرة', size: () => [80, 100], terms: () => [['1', 16, 88], ['2', 40, 88], ['3', 64, 88]],
      draw: () => `<rect width="80" height="100" rx="8" fill="#1f2937" stroke="#475569"/><circle cx="40" cy="40" r="26" fill="#cbd5e1"/><rect class="pot-k" x="36" y="16" width="8" height="26" rx="3" fill="#111827"/>`,
      live: (p, g) => g.querySelector('.pot-k').setAttribute('transform', `rotate(${-135 + s.pot * 2.7} 40 40)`),
    },
  };
  const LAYOUT = [
    ['X1', 'supply', 20, 20], ['Q1', 'mcb3', 20, 160], ['U1', 'drive', 200, 160], ['M1', 'motor3', 200, 500],
    ['S1', 'sel2', 600, 260], ['S2', 'sel2', 690, 260], ['S3', 'sel2', 780, 260], ['S4', 'sel2', 870, 260], ['R1', 'pot', 960, 260],
  ];
  const board = WireBoard({
    svg: $('#wiring'), types, editable: false, ortho: true, lane: 5, stub: 16,
    plate: true,
    onChange: () => localStorage.setItem('vfd-wires', JSON.stringify(board.wires)),
    onMeter: (id, tool) => vMeter(id, tool), onClamp: w => vClamp(w), onWhy: p => vWhy(p),
  });
  let cur = null; // this frame's solved circuit and drive inputs, for the instruments and the diagnosis
  let wires = [];
  try { wires = JSON.parse(localStorage.getItem('vfd-wires')) || []; } catch {}
  board.load({ parts: LAYOUT.map(([id, type, x, y]) => ({ id, type, x, y })), wires });
  // First visit: start wired and powered, so every key responds right away (the student can still rewire).
  if (!wires.length) setTimeout(() => $('#btnAuto').click());
  board.byId('Q1').st.on = true;
  // Save / open / export: the parts are fixed here, so a file brings back its wiring onto them.
  SheetIO({ host: $('.page-title'), board, kind: 'vfd', title: 'لوحة', many: 'لوحات', size: board.size,
    onLoad: d => { board.load({ parts: board.save().parts, wires: Array.isArray(d.wires) ? d.wires : [] }); board.byId('Q1').st.on = true; localStorage.setItem('vfd-wires', JSON.stringify(board.wires)); } });

  const WCOL = [['#8b4513', 'L1'], ['#1f2937', 'L2'], ['#6b7280', 'L3'], ['#dc2626', 'تحكم'], ['#2563eb', 'إشارة'], ['#16a34a', 'PE']];
  $('#colors').innerHTML = WCOL.map(([c, n]) => `<button class="wc ${c === board.color ? 'on' : ''}" title="${n}" data-c="${c}" style="--c:${c}"></button>`).join('');
  $('#colors').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; board.pickColor(b.dataset.c); $$('.wc').forEach(x => x.classList.toggle('on', x === b)); };
  $('#btnAuto').onclick = () => {
    const C = { L1: '#8b4513', L2: '#1f2937', L3: '#6b7280', PE: '#16a34a', c: '#dc2626', a: '#2563eb' };
    board.wires = [];
    [['X1.L1', 'Q1.1', 'L1'], ['X1.L2', 'Q1.3', 'L2'], ['X1.L3', 'Q1.5', 'L3'], ['Q1.2', 'U1.L1', 'L1'], ['Q1.4', 'U1.L2', 'L2'], ['Q1.6', 'U1.L3', 'L3'],
      ['X1.PE', 'U1.PE', 'PE'], ['U1.PE', 'M1.PE', 'PE'], ['U1.U', 'M1.U', 'L1'], ['U1.V', 'M1.V', 'L2'], ['U1.W', 'M1.W', 'L3'],
      ['U1.com', 'S1.13', 'c'], ['S1.14', 'U1.fwd', 'c'], ['S1.13', 'S2.13', 'c'], ['S2.14', 'U1.rev', 'c'], ['S2.13', 'S3.13', 'c'], ['S3.14', 'U1.pre', 'c'],
      ['U1.com', 'S4.13', 'c'], ['S4.14', 'U1.rst', 'c'], ['U1.p10', 'R1.1', 'a'], ['R1.2', 'U1.ai', 'a'], ['R1.3', 'U1.gnd', 'a']]
      .forEach(([a, b, c]) => board.connect(a, b, C[c]));
    board.render(); localStorage.setItem('vfd-wires', JSON.stringify(board.wires));
    msg(board.byId('Q1').st.on ? 'تم التوصيل والتغذية واصلة. اضغط ▲ لرفع التردد ثم زر التشغيل.' : 'تم التوصيل. اضغط ذراع القاطع Q1 لتغذية الإنفيرتر.', 'ok');
  };
  $('#btnClearW').onclick = () => board.clearWires();

  /* ---------- parameters ---------- */
  const par = role => D.params.find(p => p.role === role);
  const getV = role => { const p = par(role); return p ? val[p.code] : undefined; };
  const meaning = role => { const p = par(role); return p && p.opts ? (p.opts.find(o => o[0] === val[p.code]) || p.opts[0])[1] : undefined; };
  const cmdM = () => meaning('cmd') || meaning('mode');
  const refM = () => meaning('ref') || (meaning('mode') === 'term' ? 'ai' : 'key');
  const fmt = (p, v) => (p.opts ? (p.opts.find(o => o[0] === v) || p.opts[0])[2] : p.step < 1 ? (+v).toFixed(1) : String(v));

  const s = { mode: 'mon', li: 0, ev: 0, mon: 0, run: false, dir: 1, f: 0, kref: 0, fault: null, vbus: 0, ol: 0, I: 0, pot: 50, load: 0.5, J: 3, flash: 0, hist: [], acc: 0, dead: false, powered: false, rstWas: false };
  const msgEl = $('#vmsg');
  const msg = (m, cls = '') => { if (msgEl.textContent !== m) { msgEl.textContent = m; msgEl.className = 'msg ' + cls; } };
  const fault = kind => { if (s.fault) return; s.fault = D.faults[kind]; s.faultKind = kind; s.run = false; msg(`عطل ${s.fault}: ${FAULT_TEXT[kind][0]} — ${FAULT_TEXT[kind][1]}. ثم ${D.keys.stop} للمسح.`, 'bad'); };

  function loadBrand(k) {
    key = k; D = DRIVES[k]; localStorage.setItem('vfd-brand', k);
    val = Object.fromEntries(D.params.map(p => [p.code, p.def]));
    try { Object.assign(val, JSON.parse(localStorage.getItem('vfd-params-' + k) || '{}')); } catch {}
    // Switching brand mid-run stops the run command; the motor ramps/coasts down instead of stopping instantly.
    Object.assign(s, { mode: 'mon', li: 0, run: false, dir: 1, kref: 0, fault: null, ol: 0 });
    $$('#brands button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    $('#bName').textContent = D.brand; $('#bModel').textContent = D.model;
    $('#face').style.background = `linear-gradient(${D.color}, #15181e 70%)`;
    $('#disp').className = 'seg ' + D.display;
    // Brand key caption on top, Arabic function underneath.
    $('#keys').innerHTML = [['prg', 'القائمة'], ['up', 'زيادة', '▲'], ['ent', 'تأكيد'], ['shift', 'عرض / خانة'], ['down', 'نقصان', '▼'], ['fr', 'اتجاه'], ['run', 'تشغيل'], ['stop', 'إيقاف / مسح']]
      .map(([k2, hint, sym]) => `<button data-k="${k2}" class="k-${k2}" title="${hint}"><b>${sym || D.keys[k2]}</b><small>${hint}</small></button>`).join('');
    bindKeys();
    $('#legend').textContent = 'أطراف ' + D.brand + ': ' + D.legend;
    $('#ftable').innerHTML = Object.entries(D.faults).map(([k2, c]) => `<tr><td><b>${c}</b></td><td>${FAULT_TEXT[k2][0]}</td><td class="muted">${FAULT_TEXT[k2][1]}</td></tr>`).join('');
    renderTable(); board.render();
  }
  function renderTable() {
    $('#ptable').innerHTML = D.params.map(p => `<tr><td><b>${p.code}</b></td><td>${p.name}</td><td>${fmt(p, val[p.code])}</td><td class="muted">${p.opts ? p.opts.map(o => o[2]).join(' / ') : p.min + ' … ' + p.max}</td></tr>`).join('');
  }
  $('#brands').innerHTML = Object.entries(DRIVES).map(([k, d]) => `<button data-k="${k}">${d.brand}</button>`).join('');
  $('#brands').onclick = e => { const b = e.target.closest('[data-k]'); if (b) loadBrand(b.dataset.k); };

  // Every key answers in every state; when it can't act, it says why.
  function keyPress(k, mult = 1) {
    if (!s.powered) return msg(s.dead ? 'الإنفيرتر تالف: التغذية موصولة على U V W. افصل Q1 وصحّح التوصيل.' : 'الإنفيرتر بدون تغذية: اضغط "توصيل تلقائي" ثم ارفع ذراع القاطع Q1.', 'bad');
    if (k === 'stop') {
      if (s.fault) { s.fault = null; s.ol = 0; return msg('تم مسح العطل.', 'ok'); }
      if (cmdM() === 'key') { s.run = false; return msg('إيقاف: المحرك يتباطأ حسب زمن التباطؤ.'); }
      return msg('أمر التشغيل من الأطراف: افصل المفتاح S1 أو S2 لإيقاف المحرك.');
    }
    if (k === 'run') {
      if (s.fault) return msg(`امسح العطل أولاً بزر ${D.keys.stop}.`, 'bad');
      if (cmdM() !== 'key') return msg(`مصدر التشغيل = الأطراف. غيّر ${(par('cmd') || par('mode')).code} لتشغّل من اللوحة.`);
      s.run = true;
      return msg(refM() === 'key' && !s.kref ? 'تشغيل، لكن التردد المطلوب 0 Hz: اضغط ▲ لرفعه.' : `تشغيل ${s.dir > 0 ? 'أمامي' : 'عكسي'}.`, 'ok');
    }
    if (k === 'fr') {
      if (meaning('dir') === 'fwd') return msg(`الدوران العكسي مقفل (${par('dir').code}). غيّره من القائمة.`);
      if (cmdM() !== 'key') return msg('الاتجاه يأتي من الأطراف: S1 أمامي و S2 عكسي.');
      s.dir = -s.dir; return msg(`الاتجاه الآن ${s.dir > 0 ? 'أمامي FWD' : 'عكسي REV'}.`);
    }
    const d = k === 'up' ? 1 : k === 'down' ? -1 : 0;
    const MON = ['التردد Hz', 'التيار A', 'السرعة rpm', 'جهد DC bus'];
    if (s.mode === 'mon') {
      if (k === 'prg' || k === 'ent') { s.mode = 'list'; msg('قائمة البارامترات: ▲ ▼ للتنقل، "تأكيد" لفتح البارامتر، "القائمة" للرجوع.'); }
      else if (k === 'shift') { s.mon = (s.mon + 1) % 4; msg('العرض: ' + MON[s.mon]); }
      else if (d) {
        if (refM() !== 'key') return msg('مرجع التردد من المقاومة AI: حرّك منزلق R1.');
        s.kref = clamp(Math.round((s.kref + d * 0.5 * mult) * 10) / 10, 0, getV('fmax')); s.mon = 0;
      }
    } else if (s.mode === 'list') {
      if (k === 'prg') { s.mode = 'mon'; msg('رجوع للشاشة الرئيسية.'); }
      else if (d) s.li = (s.li + d + D.params.length) % D.params.length;
      else if (k === 'shift') s.li = (s.li + 3) % D.params.length;
      else if (k === 'ent') { s.mode = 'edit'; s.ev = val[D.params[s.li].code]; s.x10 = false; msg(`تعديل ${D.params[s.li].code}: ${D.params[s.li].name}. ▲ ▼ للتغيير، "تأكيد" للحفظ.`); }
      if (s.mode === 'list') msg(`${D.params[s.li].code}: ${D.params[s.li].name}`);
    } else {
      const p = D.params[s.li];
      if (k === 'prg') { s.mode = 'list'; msg('أُلغي التعديل.'); }
      else if (k === 'shift') { s.x10 = !p.opts && !s.x10; msg(p.opts ? 'هذا البارامتر خيارات: استخدم ▲ ▼.' : s.x10 ? 'الخطوة ×10' : 'الخطوة ×1'); }
      else if (d) {
        if (p.opts) { const i = p.opts.findIndex(o => o[0] === s.ev); s.ev = p.opts[(i + d + p.opts.length) % p.opts.length][0]; }
        else s.ev = clamp(Math.round((s.ev + d * p.step * mult * (s.x10 ? 10 : 1)) * 10) / 10, p.min, p.max);
      } else if (k === 'ent') {
        val[p.code] = s.ev; localStorage.setItem('vfd-params-' + key, JSON.stringify(val));
        msg(`${p.code} = ${fmt(p, s.ev)} ✔ (${p.name})`, 'ok');
        s.mode = 'list'; s.flash = 0.6; renderTable();
      }
    }
  }
  function bindKeys() {
    $$('#keys [data-k]').forEach(b => {
      let t, n;
      const stop = () => clearTimeout(t);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); keyPress(b.dataset.k); n = 0;
        if (b.dataset.k === 'up' || b.dataset.k === 'down') { const rep = () => { n++; keyPress(b.dataset.k, n > 15 ? 10 : 1); t = setTimeout(rep, 80); }; t = setTimeout(rep, 400); }
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
    });
  }
  $('#pot').oninput = e => { s.pot = +e.target.value; $('#potV').textContent = s.pot + '%'; };
  $('#load').oninput = e => { s.load = e.target.value / 100; $('#loadV').textContent = e.target.value + '%'; };
  $('#inertia').oninput = e => { s.J = +e.target.value; $('#inV').textContent = s.J; };

  /* ---------- simulation ---------- */
  const OUT = ['U', 'V', 'W'];
  const cv = $('#chart'), g = cv.getContext('2d');
  loadBrand(key);

  loop(dt => {
    const sol = Electric.solve(board, dt), P = sol.P, f = P.f;
    sol.ev.forEach(m => msg(m, 'bad'));
    const at = n => P.at('U1.' + n);
    const inPh = new Set(['L1', 'L2', 'L3'].map(at).filter(x => x && /^L\d$/.test(x)));
    if (OUT.some(n => /^L\d$/.test(at(n) || '')) && !s.dead) { s.dead = true; msg('💥 التغذية موصولة على مخرج الإنفيرتر U V W — هذا يتلف الإنفيرتر في الواقع! افصل Q1 وصحّح التوصيل.', 'bad'); }
    if (s.dead && inPh.size === 0 && !OUT.some(n => at(n))) s.dead = false;
    const was = s.powered;
    s.powered = inPh.size >= 2 && !s.dead;
    if (was && !s.powered && Math.abs(s.f) > 0.5) fault('uv');
    if (!was && s.powered && !s.fault) msg(`${D.brand} جاهز. اضغط ${D.keys.prg} للبارامترات أو ${D.keys.run} للتشغيل.`, 'ok');

    // inputs
    const di = r => f('U1.' + r) === f('U1.com');
    const potOk = f('R1.1') === f('U1.p10') && f('R1.3') === f('U1.gnd') && f('R1.2') === f('U1.ai');
    const rst = di('rst'); if (rst && !s.rstWas && s.fault) { s.fault = null; s.ol = 0; msg('تم مسح العطل عبر الطرف ' + D.terms.rst, 'ok'); } s.rstWas = rst;
    const perm = ['U', 'V', 'W'].map(m => OUT.findIndex(o => f('M1.' + m) === f('U1.' + o)));
    const motorOk = perm.every(i => i >= 0) && new Set(perm).size === 3;
    const parity = motorOk ? (perm[0] < perm[1]) + (perm[0] < perm[2]) + (perm[1] < perm[2]) : 3; // 3 = identity
    const wiringDir = parity % 2 === 1 ? 1 : -1;

    // command
    let run, dir;
    if (cmdM() === 'key') { run = s.run; dir = s.dir; } else { run = di('fwd') !== di('rev'); dir = di('fwd') ? 1 : -1; }
    if (dir < 0 && meaning('dir') === 'fwd') run = false;
    if (!s.powered) run = false;
    let fref = di('pre') ? getV('preset') : refM() === 'key' ? s.kref : potOk ? (s.pot / 100) * getV('fmax') : 0;
    fref = Math.min(fref, getV('fmax'));
    if (run && s.powered && inPh.size < 3) fault('phase_in');
    const target = run && !s.fault ? dir * fref : 0;

    const prev = s.f;
    if (s.fault || !s.powered) s.f -= Math.sign(s.f) * Math.min(Math.abs(s.f), (dt * 20) / s.J);
    else {
      const accel = Math.abs(target) > Math.abs(s.f) && (Math.sign(target) === Math.sign(s.f) || s.f === 0);
      const rate = getV('fmax') / (accel ? getV('acc') : getV('dec')), d = target - s.f;
      s.f += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
    }
    if (Math.abs(s.f) > 1 && !motorOk && !s.fault) fault('phase_out');
    // Sound: the motor spins at the output frequency (the drive feeds it, so the board solver sees no mains on it).
    if (window.SFX && motorOk && Math.abs(s.f) > 0.3) SFX.loop('vfd-m1', 'motor', 0.35 + 0.65 * Math.min(1, Math.abs(s.f) / 50), Math.min(1, Math.abs(s.f) / 50));
    const a = Math.abs(s.f - prev) / dt, accelerating = Math.abs(s.f) > Math.abs(prev), active = s.powered && !s.fault && (Math.abs(s.f) > 0.01 || target !== 0);
    cur = { P, f, di, potOk, motorOk, perm, wiringDir, inPh, run, dir, fref, active, cmdKey: cmdM() === 'key', refKey: refM() === 'key' };
    s.I = active && motorOk ? IN * (0.3 + 0.7 * s.load) + (accelerating ? IN * 0.03 * s.J * a : 0) : 0;
    const vt = s.powered ? 540 + (!accelerating && Math.abs(s.f) > 0.5 && !s.fault ? 2 * s.J * a : 0) : 0;
    s.vbus += (vt - s.vbus) * Math.min(1, dt * (s.powered ? 8 : 1.5));
    const mcur = getV('mcur');
    s.ol = s.I > 1.1 * mcur ? s.ol + dt * ((s.I / mcur) ** 2 - 1) : Math.max(0, s.ol - dt);
    if (s.powered && !s.fault) {
      if (s.I > 2.2 * IN) fault(accelerating ? 'oc_acc' : 'oc_run');
      else if (s.vbus > 800) fault('ov_dec');
      else if (s.ol > 12) fault('ol');
    }
    if (s.fault) s.I = 0;

    // motor on the board follows the drive output
    const m = board.byId('M1').st, rpm = motorOk ? s.f * 30 * (1 - 0.04 * s.load) * wiringDir : 0;
    m.speed = Math.abs(rpm) / 1450; m.dir = Math.sign(rpm) || 1;
    m.msg = !motorOk ? 'غير موصول بالإنفيرتر' : Math.abs(rpm) < 1 ? 'متوقف' : `${rpm > 0 ? '↻' : '↺'} ${Math.abs(rpm).toFixed(0)} rpm · ${s.I.toFixed(1)} A`;
    // Wires: supply side glows when live and flows while the drive draws current; motor cables flow while it turns;
    // a control wire flows when its input is switched on.
    const drawing = s.I > 0.1, outR = OUT.map(o => f('U1.' + o)), on = ['fwd', 'rev', 'pre', 'rst'].filter(di).map(r => f('U1.' + r));
    board.paint(w => {
      const r = f(w.a), v = P.at(w.a);
      if (v && /^L\d$/.test(v)) return 'ac' + (drawing ? ' flow' : '');
      if (outR.includes(r)) return drawing ? 'ac flow' : '';
      if (on.includes(r) || (on.length && r === f('U1.com'))) return 'dc flow';
      return '';
    });
    board.live();

    // display
    s.flash = Math.max(0, s.flash - dt);
    const mons = [[Math.abs(active ? s.f : fref).toFixed(2), 'Hz'], [s.I.toFixed(1), 'A'], [String(Math.round(Math.abs(rpm))), 'rpm'], [String(Math.round(s.vbus)), 'V DC']];
    let l1 = '', l2 = '';
    if (!s.powered) { l1 = ''; l2 = ''; }
    else if (s.fault) { l1 = 'FAULT'; l2 = s.fault; }
    else if (s.flash) { l1 = 'SAVED'; l2 = D.display === 'lcd' ? 'OK' : 'End'; }
    else if (s.mode === 'list') { l1 = 'PARAM'; l2 = D.params[s.li].code; }
    else if (s.mode === 'edit') { const p = D.params[s.li]; l1 = p.code; l2 = fmt(p, s.ev); }
    else { l1 = `${mons[s.mon][1]}  ${active ? 'RUN' : 'STOP'}  ${cmdM() === 'key' ? 'LOC' : 'REM'}`; l2 = mons[s.mon][0]; }
    $('#d1').textContent = l1; $('#d2').textContent = l2;
    $('#disp').classList.toggle('blink', !!s.fault || s.mode === 'edit');
    $('#disp').classList.toggle('off', !s.powered);
    const pw = $('#pwr'); pw.textContent = s.powered ? '● ON' : '● OFF'; pw.classList.toggle('on', s.powered);
    const mon = s.powered && s.mode === 'mon' && !s.fault;
    [['lHz', 0], ['lA', 1], ['lRpm', 2], ['lV', 3]].forEach(([id, i]) => $('#' + id).classList.toggle('on', mon && s.mon === i));
    $('#lRun').classList.toggle('on', active);
    $('#lFwd').classList.toggle('on', active && (s.f > 0 || (s.f === 0 && dir > 0)));
    $('#lRev').classList.toggle('on', active && (s.f < 0 || (s.f === 0 && dir < 0)));
    $('#oF').textContent = s.f.toFixed(1); $('#oI').textContent = s.I.toFixed(1); $('#oR').textContent = Math.round(rpm); $('#oV').textContent = Math.round(s.vbus);

    s.acc += dt;
    if (s.acc >= 0.1) {
      s.acc = 0; s.hist.push([Math.abs(s.f), s.I]); if (s.hist.length > 200) s.hist.shift();
      const W = cv.width, H = cv.height, x = i => (i * W) / 200;
      g.clearRect(0, 0, W, H);
      const line = (k, max, c) => { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); s.hist.forEach((h, i) => (i ? g.lineTo : g.moveTo).call(g, x(i), H - 6 - (h[k] / max) * (H - 12))); g.stroke(); };
      line(0, 120, '#ffb703'); line(1, IN * 2.5, '#ef4444');
    }
  });
  /* ---------- measuring instruments: the drive's own voltages, not only the mains side ---------- */
  const R3 = Math.sqrt(3);
  const base = Instruments(board, () => cur && { P: cur.P }, () => {});
  const show = (d, info) => base.show(d, info);
  const vout = () => (cur && cur.active ? Math.round(400 * Math.min(1, Math.abs(s.f) / 50)) : 0); // V/f: line-to-line output voltage
  // What a terminal is connected to: mains phase, drive output phase, or a control-circuit DC level.
  function pot(id) {
    if (!cur) return null; const F = cur.f, n = F(id), ac = cur.P.at(id);
    if (ac) return { kind: 'ac', ph: ac };
    for (const o of OUT) if (F('U1.' + o) === n) return { kind: 'out', ph: o };
    if (!s.powered) return null;
    // Source logic (common = +24V, e.g. Siemens terminal 9): a closed input sits at 24V. Sink logic (common = 0V): at 0V.
    const src = new RegExp('(^|· )' + D.terms.com + ' = \\+24V').test(D.legend);
    const lv = { com: src ? 24 : 0, gnd: 0, p10: 10, ai: cur.potOk ? s.pot / 10 : 0 };
    for (const t in lv) if (F('U1.' + t) === n) return { kind: 'dc', v: lv[t], t };
    for (const t of ['fwd', 'rev', 'pre', 'rst']) if (F('U1.' + t) === n) return { kind: 'dc', v: cur.di(t) === src ? 24 : 0, t };
    return null;
  }
  const driveNet = id => cur && DRIVE_TERMS.some(t => cur.f('U1.' + t[0]) === cur.f(id));
  const potR = (a, b) => { // potentiometer R1: 10 kΩ track, wiper at s.pot %
    const F = cur.f, k = id => ['1', '2', '3'].find(n => F('R1.' + n) === F(id)); const x = k(a), y = k(b);
    if (!x || !y || x === y) return null; const w = s.pot / 100, R = { 13: 10000, 12: 10000 * w, 23: 10000 * (1 - w) };
    return R[[x, y].sort().join('')];
  };
  let pick = { tool: '', ids: [] };
  function vMeter(id, tool) {
    if (tool === 'pen') {
      const p = pot(id);
      if (p && p.kind === 'out' && cur.active) return show('💡 PWM', `قلم الفحص أضاء على ${id}: خرج الإنفيرتر عليه جهد ${vout()}V بين الأوجه. المحرك موصول بجهد حتى وهو بطيء.`);
      if (p && p.kind === 'dc') return show('— 0 —', `قلم الفحص لا يضيء على دائرة 24V DC (${id}). استخدم الفولتميتر على وضع V⎓.`);
      return base(id, tool);
    }
    if (tool === 'megger') {
      if (driveNet(id)) return show('⚠ STOP', 'لا تستخدم الميجر وكابل المحرك موصول بالإنفيرتر: 500V تتلف ترانزستورات IGBT. افصل كابل المحرك عن U V W ثم افحص المحرك والكابل وحدهما.');
      return base(id, tool);
    }
    if (!['meter', 'ohm', 'phase'].includes(tool)) return base(id, tool);
    if (pick.tool !== tool) pick = { tool, ids: [] };
    pick.ids.push(id); board.showProbes([...pick.ids]);
    const need = tool === 'phase' ? 3 : 2;
    if (pick.ids.length < need) return show('…', `${tool === 'phase' ? 'فاحص التتابع' : tool === 'ohm' ? 'الأوميتر' : 'الفولتميتر'}: الطرف ${pick.ids.length} = ${id}. اختر ${tool === 'phase' ? 'الطرف التالي' : 'الطرف الثاني'}.`);
    const [a, b, c] = pick.ids; pick.ids = [];
    if (tool === 'meter') {
      const x = pot(a), y = pot(b);
      if (!x || !y) return show('0.0 V', `لا جهد بين ${a} و ${b}${s.powered ? ' (طرف غير موصول بأي مصدر)' : ': الإنفيرتر بدون تغذية'}.`);
      if (x.kind === 'ac' && y.kind === 'ac') return show(cur.P.volts(a, b) + ' V~', `الجهد بين ${a} و ${b} (جهة الشبكة).`);
      if (x.kind === 'out' && y.kind === 'out') return show((x.ph === y.ph ? 0 : vout()) + ' V~', `جهد خرج الإنفيرتر بين ${a} و ${b}: يتناسب مع التردد (V/f). عند ${Math.abs(s.f).toFixed(1)}Hz ≈ ${vout()}V. استخدم جهازاً True RMS.`);
      if (x.kind === 'dc' && y.kind === 'dc') return show(Math.abs(x.v - y.v).toFixed(1) + ' V⎓', `جهد التحكم بين ${a} و ${b}. المداخل الرقمية: 24V وهي مفتوحة، و0V عندما يوصلها المفتاح بالمشترك ${D.terms.com}. طرف المقاومة ${D.terms.ai} = ${(cur.potOk ? s.pot / 10 : 0).toFixed(1)}V.`);
      if ((x.kind === 'out' && y.kind === 'ac' && /PE|N/.test(y.ph)) || (y.kind === 'out' && x.kind === 'ac' && /PE|N/.test(x.ph))) return show('≈' + Math.round(vout() / R3) + ' V~', 'بين خرج الإنفيرتر والأرضي: نحو جهد الطور (قراءة تقريبية لأن الموجة PWM).');
      return show('—', `${a} و ${b} في دائرتين منفصلتين (شبكة / خرج إنفيرتر / تحكم DC). القياس بينهما لا معنى له وقد يكون خطراً.`);
    }
    if (tool === 'ohm') {
      if (s.powered && (driveNet(a) || driveNet(b))) return show('----', '⚠ الإنفيرتر مغذّى: افصل Q1 وانتظر تفريغ مكثفات DC bus (حوالي 5 دقائق) قبل قياس المقاومة.');
      const pr = potR(a, b); if (pr != null) return show((pr / 1000).toFixed(2) + ' kΩ', `مقاومة R1 بين ${a} و ${b}. المسار الكامل 1-3 = 10kΩ، والطرف الأوسط يتحرك مع المقبض.`);
      const r = Instruments.ohms(board, a, b);
      return show(r === 0 ? '0.0 Ω 🔔' : !isFinite(r) ? 'OL' : r.toFixed(1) + ' Ω', r === 0 ? `استمرارية بين ${a} و ${b}.` : !isFinite(r) ? `لا مسار بين ${a} و ${b} (مفتوح).` : `مقاومة بين ${a} و ${b}: ملفات المحرك (يجب أن تكون متساوية بين الأوجه الثلاثة).`);
    }
    // phase sequence: on the drive output from the running direction, on the mains with the standard tester
    const ps = [a, b, c].map(pot);
    if (ps.every(p => p && p.kind === 'out') && new Set(ps.map(p => p.ph)).size === 3) {
      if (!cur.active) return show('✗', 'خرج الإنفيرتر متوقف: شغّل المحرك ثم افحص التتابع.');
      const i = ps.map(p => OUT.indexOf(p.ph)), cw = ((i[1] - i[0] + 3) % 3 === 1) === s.f > 0;
      return show(cw ? '↻ U-V-W' : '↺ U-W-V', cw ? 'تتابع خرج الإنفيرتر مع عقارب الساعة.' : 'تتابع خرج الإنفيرتر عكسي: المحرك يدور عكسياً (أمر REV أو سلكان مبدّلان).');
    }
    base(a, 'phase'); base(b, 'phase'); return base(c, 'phase');
  }
  function vClamp(w) {
    if (!cur) return; const p = pot(w.a);
    if (p && p.kind === 'out') return show(s.I.toFixed(2) + ' A', `تيار المحرك في السلك ${w.a} ↔ ${w.b}. تيار المحرك المقنن ${IN}A.`);
    if (p && p.kind === 'ac' && /^L\d$/.test(p.ph) && s.powered) return show(((vout() * s.I * 0.85) / (400 * 0.95) + 0.15).toFixed(2) + ' A', 'تيار الدخل من الشبكة: أقل من تيار المحرك عند السرعات المنخفضة، لأن الإنفيرتر يأخذ القدرة الفعلية فقط.');
    if (p && p.kind === 'dc') return show(p.v === 0 && p.t !== 'com' && p.t !== 'gnd' ? '0.006 A' : '0.000 A', 'تيار إشارة التحكم صغير جداً (ملي أمبير). الكلامب العادي لا يقرؤه بدقة.');
    return show('0.00 A', `لا تيار في السلك ${w.a} ↔ ${w.b}` + (cur.f(w.a) === cur.f('X1.PE') ? ' (سلك الأرضي لا يحمل تياراً إلا عند التسريب).' : '.'));
  }

  /* ---------- smart diagnosis: reads the wiring, the settings and the state, and explains each problem ---------- */
  const diagEl = $('#diag');
  let items = [], drill = null, revealed = false, diagAcc = 0;
  const same = (a, b) => cur.f(a) === cur.f(b);
  function diagnose() {
    const L = [], add = (sev, title, cause, check, fix, at = []) => L.push({ sev, title, cause, check, fix, at });
    if (!cur) return L;
    if (s.dead) add('bad', 'التغذية موصولة على مخرج الإنفيرتر U V W', 'أسلاك الشبكة وصلت إلى أطراف المحرك بدل L1 L2 L3.', 'الفولتميتر بين U و V والإنفيرتر متوقف: إذا ظهر 400V فالتغذية على الخرج.', 'افصل Q1 فوراً، انقل التغذية إلى L1 L2 L3 والمحرك إلى U V W. في الواقع هذا الخطأ يتلف الإنفيرتر.', ['U1.U', 'U1.V', 'U1.W']);
    const phIn = ['L1', 'L2', 'L3'].filter(n => /^L\d$/.test(cur.P.at('U1.' + n) || ''));
    if (!s.dead && !s.powered) {
      if (!board.byId('Q1').st.on) add('bad', 'الإنفيرتر بدون تغذية: القاطع Q1 مفصول', 'ذراع Q1 لأسفل.', 'قلم الفحص على U1.L1: لا يضيء.', 'ارفع ذراع Q1 (اضغطه).', ['Q1.2', 'Q1.4', 'Q1.6']);
      else add('bad', 'لا تصل التغذية إلى الإنفيرتر', `وصل ${phIn.length} فقط من 3 أوجه إلى L1 L2 L3.`, 'الفولتميتر بين أطراف الدخل L1-L2 و L2-L3 و L1-L3 (يجب 400V).', 'أكمل أسلاك X1 → Q1 → U1.', ['U1.L1', 'U1.L2', 'U1.L3']);
    } else if (s.powered && phIn.length < 3) {
      const miss = ['L1', 'L2', 'L3'].filter(n => !/^L\d$/.test(cur.P.at('U1.' + n) || ''));
      add('bad', 'فقد فاز في دخل الإنفيرتر', `الطرف ${miss.join(' و ')} بدون جهد.`, 'الفولتميتر بين أطراف الدخل الثلاثة: أحدها يعطي 0V مع الآخرين.', 'أعد السلك الناقص بين Q1 و U1. الإنفيرتر سيعطي عطل فقد فاز عند التشغيل.', miss.map(n => 'U1.' + n));
    }
    if (!same('U1.PE', 'X1.PE')) add('bad', 'الإنفيرتر غير موصول بالأرضي PE', 'لا سلك بين PE المصدر و PE الإنفيرتر.', 'الأوميتر (والتغذية مفصولة) بين U1.PE و X1.PE: يجب 0Ω.', 'وصّل PE. الإنفيرتر يسرّب تياراً عبر فلاتر EMC، وبدون أرضي يصبح جسمه خطراً.', ['U1.PE', 'X1.PE']);
    if (!same('M1.PE', 'X1.PE')) add('bad', 'المحرك غير موصول بالأرضي PE', 'لا سلك أرضي إلى جسم المحرك.', 'الأوميتر بين M1.PE و X1.PE.', 'وصّل PE من الإنفيرتر إلى المحرك ضمن كابل المحرك.', ['M1.PE']);
    if (!cur.motorOk) {
      const miss = ['U', 'V', 'W'].filter((m, i) => cur.perm[i] < 0);
      add('bad', 'المحرك غير موصول بالكامل بخرج الإنفيرتر', `طرف المحرك ${miss.join(' و ') || 'موصول مرتين'} بلا سلك صحيح من U V W.`, 'الأوميتر بين U-V و V-W و W-U عند الإنفيرتر والتغذية مفصولة: ملفات سليمة = مقاومة صغيرة متساوية.', 'وصّل U→U و V→V و W→W. عند التشغيل سيظهر عطل فقد فاز في الخرج.', miss.map(m => 'M1.' + m));
    } else if (cur.wiringDir < 0) add('warn', 'أسلاك المحرك مبدّلة (الاتجاه معكوس)', 'فازان مبدّلان بين U V W والمحرك.', 'فاحص التتابع على U V W أثناء الدوران الأمامي.', 'بدّل سلكين عند المحرك، أو اترك التوصيل واعكس الاتجاه من البارامتر.', ['M1.U', 'M1.V', 'M1.W']);
    if (!cur.cmdKey) {
      if (!same('S1.13', 'U1.com') && !same('S2.13', 'U1.com')) add('bad', 'مفاتيح التشغيل غير موصولة بالمشترك ' + D.terms.com, 'التشغيل من الأطراف يحتاج أن يغلق المفتاح الطرف على المشترك.', `الفولتميتر V⎓ بين ${D.terms.fwd} و ${D.terms.com} مع S1 مغلق: يجب أن يصبح 0V.`, `وصّل ${D.terms.com} إلى الطرف 13 للمفاتيح S1 و S2.`, ['U1.com', 'S1.13']);
      else if (!same('S1.14', 'U1.fwd')) add('warn', `المفتاح S1 غير موصول بطرف التشغيل الأمامي ${D.terms.fwd}`, 'سلك ناقص بين S1.14 و FWD.', 'الأوميتر بين S1.14 والطرف.', 'وصّل S1.14 إلى ' + D.terms.fwd + '.', ['S1.14', 'U1.fwd']);
      if (cur.di('fwd') && cur.di('rev')) add('warn', 'أمر أمامي وعكسي معاً', 'S1 و S2 مغلقان؛ الإنفيرتر يتجاهل الأمرين المتعارضين.', 'الفولتميتر على الطرفين: كلاهما 0V.', 'أغلق مفتاحاً واحداً فقط.', ['S1.14', 'S2.14']);
    }
    if (!cur.refKey && !cur.potOk) {
      const legs = [['R1.1', 'U1.p10', D.terms.p10], ['R1.2', 'U1.ai', D.terms.ai], ['R1.3', 'U1.gnd', D.terms.gnd]].filter(([r, u]) => !same(r, u));
      add('bad', 'مقاومة السرعة R1 غير موصولة صح: مرجع التردد = 0', `مصدر التردد هو الطرف التناظري، والأسلاك الناقصة: ${legs.map(l => l[0] + ' → ' + l[2]).join('، ')}.`, `الفولتميتر V⎓ بين ${D.terms.ai} و ${D.terms.gnd}: يجب أن يتغير بين 0 و 10V مع المقبض.`, 'الطرف 1 إلى +10V، والأوسط 2 إلى AI، والطرف 3 إلى 0V.', legs.flatMap(l => [l[0], l[1]]));
    } else if (!cur.refKey && s.pot < 2 && cur.run) add('warn', 'مقبض R1 على الصفر', 'التشغيل موجود لكن مرجع السرعة 0Hz.', `الفولتميتر بين ${D.terms.ai} و ${D.terms.gnd}: 0V.`, 'حرّك منزلق R1.', ['R1.2']);
    if (cur.refKey && cur.run && !s.kref && !cur.di('pre')) add('warn', 'التشغيل موجود لكن التردد المطلوب 0Hz', 'مرجع التردد من لوحة المفاتيح ولم يُرفع.', 'الشاشة على Hz تعرض 0.00.', 'اضغط ▲ لرفع التردد.');
    if (cur.dir < 0 && meaning('dir') === 'fwd' && (cur.cmdKey ? s.run : cur.di('rev'))) add('warn', 'الدوران العكسي مقفل بالبارامتر', `${par('dir').code} يمنع العكس، فالإنفيرتر لا يستجيب لأمر REV.`, 'اقرأ البارامتر من القائمة.', 'غيّر البارامتر إذا كان العكس مسموحاً في الآلة.');
    const mc = getV('mcur');
    if (mc < IN * 0.85) add('warn', 'تيار المحرك في البارامتر أقل من تيار لوحة المحرك', `${par('mcur').code} = ${mc}A والمحرك ${IN}A: حماية الحمل الزائد ستفصل بدون سبب حقيقي.`, 'قارن البارامتر بلوحة بيانات المحرك.', `اضبط ${par('mcur').code} = ${IN}A.`);
    else if (mc > IN * 1.3) add('warn', 'تيار المحرك في البارامتر أعلى من اللازم', `${par('mcur').code} = ${mc}A والمحرك ${IN}A: الإنفيرتر لن يحمي المحرك من الحمل الزائد.`, 'قارن البارامتر بلوحة البيانات.', `اضبط ${par('mcur').code} = ${IN}A.`);
    if (getV('acc') < 1.5 && s.J > 5) add('warn', 'زمن التسارع قصير على حمل ثقيل', `زمن التسارع ${getV('acc')}s والقصور الذاتي ${s.J}: خطر تيار زائد أثناء التسارع.`, 'راقب التيار بالكلامب أثناء التسارع.', 'زِد زمن التسارع.');
    if (s.fault) add('bad', `عطل الإنفيرتر ${s.fault}: ${FAULT_TEXT[s.faultKind][0]}`, FAULT_TEXT[s.faultKind][0] + '.', 'اقرأ الكود على الشاشة وافحص حسب نوعه.', FAULT_TEXT[s.faultKind][1] + `، ثم امسح العطل بزر ${D.keys.stop} أو المفتاح S4.`);
    if (s.ol > 6 && !s.fault) add('warn', 'المحرك يقترب من فصل الحمل الزائد', `التيار ${s.I.toFixed(1)}A أعلى من ${mc}A.`, 'الكلامب على أسلاك المحرك.', 'خفّف الحمل أو افحص سبب زيادته.');
    if (!L.length) add('ok', cur.active ? `كل شيء سليم: المحرك يدور ${Math.abs(s.f).toFixed(1)}Hz` : 'التوصيل والإعدادات سليمة', 'لا توجد أخطاء في التوصيل أو البارامترات.', 'جرّب أجهزة القياس على الأطراف لتتعلم القيم الطبيعية.', cur.cmdKey ? `اضغط ${D.keys.run} للتشغيل.` : 'أغلق S1 للتشغيل الأمامي.');
    return L;
  }
  // For the page's assistant, in plain words for a beginner: what is wrong, how to be sure, how to fix it.
  const plain = x => ({ id: x.title, title: x.title, think: 'ماذا يعني هذا؟ ' + x.cause, hint: 'كيف تتأكد بنفسك: ' + x.check, fix: x.fix });
  // For the assistant: a hidden drill gives its symptom and the method only.
  (window.COACH ||= []).push(() => (drill && !revealed ? [{ id: 'drill', secret: true, exercise: true, title: 'عطل مخفي في الإنفيرتر', think: drill.sym + ' أي مسار مسؤول عن هذا: القدرة، أم أمر التشغيل، أم مرجع السرعة؟', hint: 'اختر المسار المسؤول وقِس من أوله إلى آخره بالجهاز المناسب.', fix: 'إذا لم تجده بعد القياس اضغط «اكشف السبب» وقارن.' }]
    : items.filter(x => x.sev === 'bad').map(plain)));
  function renderDiag() {
    items = diagnose();
    const bad = items.filter(x => x.sev === 'bad').length, warn = items.filter(x => x.sev === 'warn').length, hide = drill && !revealed;
    const sum = $('#diagSum');
    sum.textContent = hide ? '🎲 عطل مخفي: ابحث عنه بأجهزة القياس' : bad ? `${bad} مشكلة تمنع العمل` + (warn ? ` · ${warn} تحذير` : '') : warn ? `${warn} تحذير` : '✓ سليم';
    sum.className = 'dg-sum ' + (hide ? 'warn' : bad ? 'bad' : warn ? 'warn' : 'ok');
    const html = hide ? `<div class="dg-it warn"><b>العَرَض: ${drill.sym}</b><p>استخدم الفولتميتر والأوميتر والكلامب لتجد السبب، ثم اضغط «اكشف السبب» لتقارن.</p></div>`
      : items.map((x, i) => `<div class="dg-it ${x.sev}" data-i="${i}"><b>${x.sev === 'bad' ? '⛔' : x.sev === 'warn' ? '⚠' : '✅'} ${x.title}</b><dl><dt>السبب</dt><dd>${x.cause}</dd><dt>كيف تتأكد</dt><dd>${x.check}</dd><dt>الإصلاح</dt><dd>${x.fix}</dd></dl>${x.at.length ? '<small>اضغط لإظهار الأطراف على المخطط</small>' : ''}</div>`).join('');
    if (diagEl.dataset.h !== html) { diagEl.innerHTML = html; diagEl.dataset.h = html; }
  }
  diagEl.onclick = e => { const it = e.target.closest('[data-i]'); if (!it) return; board.showProbes(items[+it.dataset.i].at); $$('.dg-it', diagEl).forEach(d => d.classList.toggle('on', d === it)); };
  function vWhy(p) {
    const mine = items.filter(x => x.at.some(t => t.startsWith(p.id + '.')));
    show(mine.length ? '⚠ ' + mine.length : '✓', mine.length ? mine.map(x => x.title + ': ' + x.fix).join(' · ') : `لا مشكلة ظاهرة في ${p.id}. افحصه بالفولتميتر إذا كنت تشك فيه.`);
  }
  // Practice: a hidden fault the student must find with the instruments.
  const drop = (a, b) => { board.wires = board.wires.filter(w => !((w.a === a && w.b === b) || (w.a === b && w.b === a))); board.render(); };
  const swap = (a, b) => { board.wires.forEach(w => ['a', 'b'].forEach(x => { if (w[x] === a) w[x] = b; else if (w[x] === b) w[x] = a; })); board.render(); };
  // Switch the run command / the speed reference to the terminals with the brand's own option value.
  function toTerminals(role) {
    const p = par(role) || par('mode'); if (!p || !p.opts) return;
    const o = p.opts.find(x => x[1] === (role === 'ref' ? 'ai' : 'term')) || p.opts.find(x => x[1] === 'term');
    if (o) { val[p.code] = o[0]; renderTable(); }
  }
  const DRILLS = [
    { sym: 'عند التشغيل يظهر عطل فقد فاز في الدخل.', run: () => drop('Q1.4', 'U1.L2') },
    { sym: 'الإنفيرتر يرفع التردد لكن المحرك لا يدور، ويظهر عطل فقد فاز في الخرج.', run: () => drop('U1.W', 'M1.W') },
    { sym: 'S1 مغلق والإنفيرتر لا يبدأ (مصدر التشغيل من الأطراف).', run: () => { toTerminals('cmd'); drop('U1.com', 'S1.13'); } },
    { sym: 'التشغيل يعمل من الأطراف لكن السرعة 0Hz مهما حرّكت R1.', run: () => { toTerminals('cmd'); toTerminals('ref'); drop('R1.2', 'U1.ai'); } },
    { sym: 'المحرك يدور عكس الاتجاه المطلوب بأمر أمامي.', run: () => swap('M1.U', 'M1.V') },
    { sym: 'المحرك يفصل بعطل حمل زائد رغم أن الحمل طبيعي.', run: () => { const p = par('mcur'); val[p.code] = Math.max(p.min, Math.round(IN * 0.5)); renderTable(); } },
    { sym: 'كل شيء يعمل، لكن من لمس جسم المحرك شعر بتنميل.', run: () => drop('U1.PE', 'M1.PE') },
  ];
  $('#btnDrill').onclick = () => {
    // Start from a healthy drive: correct wiring, power on, no fault, the brand's default parameters.
    $('#btnAuto').click(); board.byId('Q1').st.on = true; Object.assign(s, { fault: null, ol: 0, run: false, kref: 0 });
    val = Object.fromEntries(D.params.map(p => [p.code, p.def])); localStorage.removeItem('vfd-params-' + key);
    let next; do next = DRILLS[Math.floor(Math.random() * DRILLS.length)]; while (next === drill && DRILLS.length > 1);
    drill = next; revealed = false; drill.run(); renderTable();
    $('#btnReveal').hidden = false; msg('🎲 تم زرع عطل مخفي. ابدأ بالعَرَض واستخدم أجهزة القياس.'); renderDiag();
  };
  $('#btnReveal').onclick = () => { revealed = true; drill = null; $('#btnReveal').hidden = true; diagEl.dataset.h = ''; renderDiag(); };
  $('#vtools').onclick = e => { const b = e.target.closest('[data-tool]'); if (!b) return; board.tool = b.dataset.tool; pick = { tool: '', ids: [] }; $$('#vtools button').forEach(x => x.classList.toggle('on', x === b)); };
  loop(dt => { diagAcc += dt; if (diagAcc > 0.4) { diagAcc = 0; renderDiag(); } });

  /* ---------- factory jobs (js/vfd-missions.js): program to the job sheet, run the machine, then a fault happens on the
     floor and the trainee finds it. The page's assistant (js/coach.js) reads the same checks as the diagnosis panel. ---------- */
  const JOBS = window.VFDJobs, jobEl = $('#job');
  let job = null; // { m, stage: 'program' | 'run' | 'fault' | 'fixed' | 'done', t, seen: { 1: s, -1: s }, ev }
  const slider = (id, v, out, txt) => { $('#' + id).value = v; $('#' + out).textContent = txt; };
  // Field faults: each one says how it shows, breaks something, and knows when it is repaired.
  const FIELD = [
    { ...DRILLS[0], ok: () => cur.inPh.size === 3 },
    { ...DRILLS[1], ok: () => cur.motorOk },
    { ...DRILLS[2], ok: () => same('S1.13', 'U1.com'), when: m => m.need.cmd === 'term' },
    { ...DRILLS[3], ok: () => cur.potOk, when: m => m.need.ref === 'ai' },
    { ...DRILLS[4], ok: () => cur.wiringDir > 0, when: m => m.run.dir === 1 },
    { ...DRILLS[5], ok: () => Math.abs(getV('mcur') - IN) <= IN * 0.1 },
    { ...DRILLS[6], ok: () => same('M1.PE', 'X1.PE') },
    { sym: 'المشغل: الآلة ثقلت فجأة (انحشار)، والمحرك يسخن ثم يفصل.', run: () => { s.load = 1.55; slider('load', 155, 'loadV', '155%'); }, ok: () => s.load <= 1 },
  ];
  const ASK = { cmd: { term: 'التشغيل من مفتاح الباب S1 (الأطراف)', key: 'التشغيل من شاشة الإنفيرتر' }, ref: { ai: 'السرعة من المقبض R1 (المدخل التناظري)', key: 'السرعة من أسهم الشاشة', preset: 'السرعة المسبقة من المفتاح S3' },
    dir: { fwd: 'منع الدوران العكسي', both: 'السماح بالاتجاهين' } };
  const askOf = (m, r) => (ASK[r] ? ASK[r][m.need[r]] : r === 'mcur' ? `تيار المحرك حسب لوحته ${IN}A` : `${JOBS.ROLE[r]} ${m.need[r]} ${/acc|dec/.test(r) ? 'ث' : 'Hz'}`);
  const runText = m => (m.run.dir === 0 ? `شغّل أماماً من S1 ثم عكساً من S2، كل اتجاه ${m.run.secs} ث على ${m.run.minHz}Hz أو أكثر` : `شغّل ${m.need.cmd === 'key' ? `من زر ${D.keys.run}` : 'من S1'}${m.run.preset ? ' مع S3' : ''} على ${m.run.minHz}Hz أو أكثر لمدة ${m.run.secs} ث`);
  const jobIssues = () => (job && JOBS && job.stage !== 'done' ? JOBS.check(job.m, D, val, IN) : []);
  function jobTick(dt) {
    if (!job || !cur || job.stage === 'done') return;
    const m = job.m, J = jobIssues(), stop = items.some(x => x.sev === 'bad') && !(drill && !revealed);
    const dirOk = m.run.dir === 0 || Math.sign(s.f) === m.run.dir, good = !J.length && !stop && !s.fault && cur.active && Math.abs(s.f) >= m.run.minHz && dirOk && (!m.run.preset || cur.di('pre'));
    if (job.stage === 'program' && !J.length) { job.stage = 'run'; msg('✅ الإعدادات تطابق ورقة المهمة. ' + runText(m) + '.', 'ok'); }
    if (job.stage === 'fault') { if (job.ev.ok()) { job.stage = 'fixed'; job.t = 0; job.seen = {}; drill = null; $('#btnReveal').hidden = true; msg('🔧 أصلحت السبب. امسح العطل إن وُجد، وشغّل الآلة مرة أخرى لتتأكد.', 'ok'); } return; }
    if (good) { job.t += dt; job.seen[Math.sign(s.f)] = (job.seen[Math.sign(s.f)] || 0) + dt; }
    const enough = m.run.dir === 0 ? (job.seen[1] || 0) >= m.run.secs && (job.seen[-1] || 0) >= m.run.secs : job.t >= m.run.secs;
    if (!enough) return;
    if (job.stage === 'run') { // the floor: something goes wrong while the machine works
      const pool = FIELD.filter(f => !f.when || f.when(m)); job.ev = pool[Math.floor(Math.random() * pool.length)];
      job.stage = 'fault'; drill = job.ev; revealed = false; job.ev.run(); renderTable(); $('#btnReveal').hidden = false;
      msg('🏭 بلاغ من خط الإنتاج: ' + job.ev.sym + ' ابحث عن السبب بأجهزة القياس.', 'bad');
    } else if (job.stage === 'fixed') {
      job.stage = 'done'; drill = null; $('#btnReveal').hidden = true;
      const done = JSON.parse(localStorage.getItem('vfd-jobs-done') || '{}'); done[m.id] = (done[m.id] || 0) + 1; localStorage.setItem('vfd-jobs-done', JSON.stringify(done));
      msg(`🏆 أنجزت مهمة «${m.title}»: برمجت الإنفيرتر حسب ورقة العمل، وشغّلت الآلة، ووجدت العطل وأصلحته.`, 'ok');
    }
  }
  function renderJob() {
    if (!JOBS || !job) return;
    const m = job.m, J = jobIssues(), bad = r => { const p = JOBS.paramFor(D, r); return J.some(i => i.role === r || (p && i.code === p.code)); };
    const rows = ['cmd', 'ref', 'preset', 'fmax', 'acc', 'dec', 'mcur', 'dir'].filter(r => m.need[r] !== undefined);
    const st = { program: '① برمج الإنفيرتر حسب الورقة', run: '② ' + runText(m), fault: '③ 🏭 عطل في الخط: ' + (job.ev ? job.ev.sym : ''), fixed: '④ شغّل مرة أخرى للتأكد من الإصلاح', done: '🏆 أنجزت المهمة' }[job.stage];
    const prog = job.stage === 'run' || job.stage === 'fixed' ? Math.min(100, Math.round(100 * (m.run.dir === 0 ? Math.min(job.seen[1] || 0, job.seen[-1] || 0) : job.t) / m.run.secs)) : job.stage === 'done' ? 100 : 0;
    const html = `<p><b>${m.icon} ${m.title}</b> — ${m.story}</p><table><tr><th>المطلوب في ورقة العمل</th><th>الحالة</th></tr>${rows.map(r => `<tr><td>${askOf(m, r)}</td><td>${bad(r) ? '✗ ليس بعد' : '✓'}</td></tr>`).join('')}</table>
      <p class="${job.stage === 'fault' ? 'bad' : ''}"><b>${st}</b>${prog ? ` <progress max="100" value="${prog}"></progress>` : ''}</p>${job.stage === 'program' ? '<p class="muted">برمج من أزرار الإنفيرتر. المساعد 🤖 يخبرك أي بارامتر يخالف الورقة ولماذا.</p>' : ''}`;
    if (jobEl.dataset.h !== html) { jobEl.innerHTML = html; jobEl.dataset.h = html; jobEl.className = ''; }
  }
  if (JOBS) {
    $('#jobSel').innerHTML = JOBS.MISSIONS.map((m, i) => `<option value="${i}">${m.icon} ${m.title}</option>`).join('');
    $('#btnJob').onclick = () => {
      const m = JOBS.MISSIONS[+$('#jobSel').value];
      $('#btnAuto').click(); board.byId('Q1').st.on = true; ['S1', 'S2', 'S3', 'S4'].forEach(id => (board.byId(id).st.pos = 0));
      Object.assign(s, { fault: null, ol: 0, run: false, dir: 1, kref: 0, load: m.load, J: m.J, pot: 50 });
      slider('load', m.load * 100, 'loadV', Math.round(m.load * 100) + '%'); slider('inertia', m.J, 'inV', m.J); slider('pot', 50, 'potV', '50%');
      val = Object.fromEntries(D.params.map(p => [p.code, p.def])); localStorage.removeItem('vfd-params-' + key); renderTable();
      drill = null; revealed = false; $('#btnReveal').hidden = true;
      job = { m, stage: 'program', t: 0, seen: {}, ev: null };
      msg(`📋 مهمة «${m.title}» على ${D.brand}: الإعدادات الآن على ضبط المصنع. اقرأ الورقة وبرمج الإنفيرتر.`, 'ok'); renderJob();
    };
  }
  // The page's assistant: the job's parameter mistakes and the diagnosis warnings too; and what is left to do.
  window.whyVfd = () => ({ s, cur, v: getV, IN, D, fault: FAULT_TEXT[s.faultKind] || [] });
  window.guideBoard = board; // js/guide.js zooms it on a phone
  (window.COACH ||= []).push(() => (drill && !revealed ? [] : [...jobIssues(), ...items.filter(x => x.sev === 'warn').map(plain)]));
  window.assistAll = () => !job ? [{ kind: 'do', text: 'جرّب «🏭 مهام المصنع»: اختر مهمة واضغط «ابدأ المهمة»', el: '#jobSel', why: 'تقرأ ورقة عمل كأنك فني في مصنع، تبرمج الإنفيرتر خطوة بخطوة، وأنا أنبّهك وأشرح لك إذا أخطأت. ثم يحدث عطل في الخط وتصلحه.' }] : job.stage === 'done' ? [{ kind: 'done', text: `أنجزت مهمة «${job.m.title}»`, why: 'اختر مهمة أخرى أو شركة أخرى وجرّب.' }]
    : job.stage === 'fault' ? [{ kind: 'do', text: 'ابحث عن سبب العطل: ' + job.ev.sym, el: '#vtools', why: 'قِس من بداية المسار المسؤول إلى نهايته: القدرة، أم أمر التشغيل، أم مرجع السرعة، أم البارامترات؟' }]
    : [...jobIssues().map(i => ({ kind: 'do', text: i.title, why: i.hint, el: '#keys' })), { kind: 'do', text: runText(job.m), el: '#keys', why: job.m.story }];
  // Wiring guide (js/vfd-guide.js): the next two terminals glow on the board; its steps come first for the page's assistant.
  if (window.VfdGuide) {
    const G = VfdGuide(board, $('#vguide')), jobs = window.assistAll;
    window.assistAll = () => { const w = G.steps().steps; return w.length ? w : jobs(); };
    window.assistNext = () => window.assistAll()[0];
  }
  loop(dt => { jobTick(dt); if (diagAcc < 0.05) renderJob(); });

  // Debug hook for console tests.
  board.sfxMotors = false; // the motor sound follows the drive output (loop above), not the mains solver
  window.vfdDebug = { s, board, get D() { return D; }, val: () => val, key: keyPress, diag: () => diagnose().map(x => x.title), get job() { return job; }, setVal: (c, v) => { val[c] = v; renderTable(); } };
})();
