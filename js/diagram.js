(() => {
  const { NO, NC, rung: R } = Ladder;
  const labels = {
    S0: 'زر إيقاف', S1: 'زر تشغيل', S2: 'تشغيل 2 / عكس', F1: 'أوفرلود (فصل حراري)',
    K1: 'كونتاكتور رئيسي/أمامي', K2: 'كونتاكتور عكس/نجمة', K3: 'كونتاكتور دلتا',
    KT1: 'مؤقت', KT2: 'مؤقت 2', H1: 'لمبة 1', H2: 'لمبة 2', H3: 'لمبة عطل',
  };
  const examples = {
    'تشغيل مباشر DOL': [
      R([[NO('S1'), NO('K1')], NC('S0'), NC('F1')], 'coil', 'K1'),
      R([NO('K1')], 'coil', 'H1'),
      R([NO('F1')], 'coil', 'H3'),
    ],
    'عكس حركة مع تعشيق': [
      R([[NO('S1'), NO('K1')], NC('S0'), NC('F1'), NC('K2')], 'coil', 'K1'),
      R([[NO('S2'), NO('K2')], NC('S0'), NC('F1'), NC('K1')], 'coil', 'K2'),
      R([NO('K1')], 'coil', 'H1'),
      R([NO('K2')], 'coil', 'H2'),
      R([NO('F1')], 'coil', 'H3'),
    ],
    'نجمة / دلتا بمؤقت': [
      R([[NO('S1'), NO('K1')], NC('S0'), NC('F1')], 'coil', 'K1'),
      R([NO('K1')], 'ton', 'KT1', 5),
      R([NO('K1'), NC('KT1'), NC('K3')], 'coil', 'K2'),
      R([NO('K1'), NO('KT1'), NC('K2')], 'coil', 'K3'),
      R([NO('K2')], 'coil', 'H1'),
      R([NO('K3')], 'coil', 'H2'),
      R([NO('F1')], 'coil', 'H3'),
    ],
  };
  const exMode = { 'تشغيل مباشر DOL': 'dol', 'عكس حركة مع تعشيق': 'fr', 'نجمة / دلتا بمؤقت': 'sd' };

  const mem = { bits: {}, timers: {} };
  const st = { q1Trip: false, speed: 0, dir: 1, ang: 0, sim: true, state: '' };
  const modeEl = $('#mode'), svg = $('#power');
  modeEl.value = localStorage.getItem('diagram-mode') || 'dol';
  // ?ex=<index> (from a lesson): start from that ready-made diagram.
  const exKey = Object.keys(examples)[+params.get('ex')];
  if (params.has('ex') && exKey) { localStorage.setItem('diagram-lesson', JSON.stringify(examples[exKey])); modeEl.value = exMode[exKey]; }

  const editor = LadderEditor({
    el: $('#editor'), key: params.has('ex') ? 'diagram-lesson' : 'diagram-prog', labels, examples,
    groups: [['أزرار وحماية', ['S0', 'S1', 'S2', 'F1']], ['كونتاكتورات', ['K1', 'K2', 'K3']], ['مؤقتات', ['KT1', 'KT2']], ['لمبات', ['H1', 'H2', 'H3']]],
    onExample: k => { modeEl.value = exMode[k]; drawPower(); },
  });

  const box = (id, x, y, w, h, t) => `<rect id="${id}" class="pbox" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><text class="ptxt" x="${x + w / 2}" y="${y + h / 2 + 5}">${t}</text>`;
  const wire = d => `<path class="pwire" d="${d}"/>`;
  const motor = (cy, extra = '') => `<circle id="pM1" cx="180" cy="${cy}" r="46" fill="#334155" stroke="#94a3b8" stroke-width="3"/>
    <g id="fan" data-cy="${cy}" transform="translate(180 ${cy})">${[0, 60, 120].map(a => `<rect x="-4" y="-36" width="8" height="72" rx="3" fill="#cbd5e1" transform="rotate(${a})"/>`).join('')}</g>
    <text id="mtxt" class="ptxt" x="180" y="${cy + 66}"></text>${extra}`;
  const top = `<text class="ptxt" x="140" y="16">L1</text><text class="ptxt" x="180" y="16">L2</text><text class="ptxt" x="220" y="16">L3</text>
    ${wire('M140 22 V50 M180 22 V50 M220 22 V50')}${box('pQ1', 110, 50, 140, 36, 'Q1 قاطع')}`;

  function drawPower() {
    const m = modeEl.value;
    localStorage.setItem('diagram-mode', m);
    let s = top;
    if (m === 'dol') s += wire('M180 86 V120') + box('pK1', 120, 120, 120, 36, 'K1') + wire('M180 156 V190') + box('pF1', 120, 190, 120, 36, 'F1 أوفرلود') + wire('M180 226 V258') + motor(305);
    if (m === 'fr') s += wire('M180 86 V100 H95 V120 M180 100 H265 V120') + box('pK1', 40, 120, 110, 36, 'K1 أمامي') + box('pK2', 210, 120, 110, 36, 'K2 عكسي')
      + `<text class="ptxt" x="265" y="176" style="font-size:11px">يبدّل L1↔L3</text>` + wire('M95 156 V200 H265 V156 M180 200 V215') + box('pF1', 120, 215, 120, 36, 'F1 أوفرلود') + wire('M180 251 V268') + motor(315);
    if (m === 'sd') s += wire('M180 86 V110') + box('pK1', 120, 110, 120, 34, 'K1 رئيسي') + wire('M180 144 V160') + box('pF1', 120, 160, 120, 34, 'F1') + wire('M180 194 V219')
      + `<text class="ptxt" x="180" y="215" style="font-size:11px">U1 V1 W1</text>` + motor(265, `<text class="ptxt" x="180" y="350" style="font-size:11px">U2 V2 W2</text>`)
      + wire('M226 265 H290 V230') + box('pK3', 250, 196, 90, 34, 'K3 Δ') + wire('M290 196 V100 H250') + wire('M180 356 V378') + box('pK2', 120, 378, 120, 34, 'K2 نجمة');
    svg.innerHTML = s;
  }
  drawPower();
  // The power diagram and the control program must match: star/delta needs coils K2 and K3, reversing needs K2.
  // When the current program cannot drive the chosen power circuit, load its ready-made program.
  const NEED = { dol: ['K1'], fr: ['K1', 'K2'], sd: ['K1', 'K2', 'K3'] };
  const modeEx = Object.fromEntries(Object.entries(exMode).map(([k, v]) => [v, k]));
  const fits = m => NEED[m].every(a => editor.program.some(r => r.out && r.out.type === 'coil' && r.out.addr === a)) &&
    (m !== 'dol' || !editor.program.some(r => r.out && /^K[23]$/.test(r.out.addr)));
  const sync = () => {
    const m = modeEl.value; if (fits(m)) return;
    editor.load(examples[modeEx[m]]); for (const k in mem.bits) mem.bits[k] = false; mem.timers = {};
    note = `تم تحميل برنامج التحكم المناسب: ${modeEx[m]}. اضغط زر التشغيل S1.`;
  };
  let note = '';
  modeEl.onchange = () => { drawPower(); sync(); };
  sync();

  $$('[data-b]').forEach(b => hold(b, v => (mem.bits[b.dataset.b] = v)));
  $('#tripF1').onclick = e => { mem.bits.F1 = !mem.bits.F1; e.target.textContent = mem.bits.F1 ? 'إعادة ضبط الأوفرلود F1' : 'محاكاة فصل الأوفرلود F1'; };
  $('#resetQ1').onclick = () => (st.q1Trip = false);
  // The button says what a click will do; while running it is the stop action, so nobody stops it by mistake thinking it starts.
  const simLabel = () => { const b = $('#simBtn'); b.textContent = st.sim ? '■ إيقاف المحاكاة' : '▶ تشغيل المحاكاة'; b.classList.toggle('on', !st.sim); b.classList.toggle('pri', !st.sim); };
  $('#simBtn').onclick = () => { st.sim = !st.sim; simLabel(); };
  simLabel();

  const ioAddrs = ['S0', 'S1', 'S2', 'F1', 'K1', 'K2', 'K3', 'KT1', 'H1', 'H2', 'H3'];
  $('#io').innerHTML = ioAddrs.map(a => `<div><span class="led ${a[0] === 'H' ? 'amber' : ''}" data-io="${a}"></span><code>${a}</code> ${labels[a]}</div>`).join('');
  const leds = $$('[data-io]').map(el => [el, el.dataset.io]);
  const set = (id, cls, on) => svg.querySelector('#' + id)?.classList.toggle(cls, on);

  window.whyMotor = st;
  loop(dt => {
    if (st.sim) editor.live(mem, Ladder.scan(editor.program, mem, dt));
    else ['K1', 'K2', 'K3', 'H1', 'H2', 'H3'].forEach(a => (mem.bits[a] = false));
    const { K1, K2, K3 } = mem.bits, m = modeEl.value;
    let target = 0, dir = 1, msg = 'المحرك متوقف';
    if (!st.q1Trip) {
      if (m === 'fr' && K1 && K2) { st.q1Trip = true; }
      if (m === 'sd' && K2 && K3) { st.q1Trip = true; }
    }
    if (!st.sim) msg = 'المحاكاة متوقفة — اضغط "▶ تشغيل المحاكاة" ليعمل المخطط.';
    else if (st.q1Trip) msg = '⚡ قصر بين الأوجه! القاطع Q1 فصل. أضف تعشيقاً (Interlock) ثم أعد تشغيل Q1.';
    else if (m === 'dol' && K1) { target = 1; msg = 'المحرك يعمل — تشغيل مباشر'; }
    else if (m === 'fr' && (K1 || K2)) { target = 1; dir = K1 ? 1 : -1; msg = K1 ? 'دوران أمامي ↻' : 'دوران عكسي ↺'; }
    else if (m === 'sd' && K1 && K2) { target = 0.6; msg = 'بدء نجمة Y — تيار بدء منخفض'; }
    else if (m === 'sd' && K1 && K3) { target = 1; msg = 'تشغيل دلتا Δ — السرعة الكاملة'; }
    else if (m === 'sd' && K1) msg = 'K1 فقط — المحرك بدون نقطة نجمة أو دلتا';
    else if (note) msg = note;
    if (target && dir !== st.dir && st.speed > 0.05) target = 0; // must brake before reversing
    else if (target) st.dir = dir;
    st.speed += (target - st.speed) * Math.min(1, dt * (target > st.speed ? 1.2 : 0.5));
    st.ang += st.speed * st.dir * 900 * dt;

    set('pK1', 'on', !!K1); set('pK2', 'on', !!K2); set('pK3', 'on', !!K3);
    set('pQ1', 'trip', st.q1Trip); set('pQ1', 'on', !st.q1Trip);
    set('pF1', 'trip', !!mem.bits.F1);
    const fan = svg.querySelector('#fan');
    fan?.setAttribute('transform', `translate(180 ${fan.dataset.cy}) rotate(${st.ang % 360})`);
    const mt = svg.querySelector('#mtxt'); if (mt) mt.textContent = Math.round(st.speed * 1750) + ' rpm';
    if (K1) note = '';
    const pm = $('#pmsg'); if (pm.textContent !== msg) { pm.textContent = msg; pm.className = 'msg ' + (st.q1Trip || !st.sim ? 'bad' : target ? 'ok' : ''); }
    for (const [el, a] of leds) el.classList.toggle('on', Ladder.read(a, mem));
  });
})();
