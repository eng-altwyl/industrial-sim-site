/* IEC schematic symbols for the schematic editor. They run on the same solver as the panel builder (electric.js),
   but a coil and its contacts are separate symbols linked by a tag (K1, KT1, F1): the coil writes its state to
   p.tags[tag], every contact with that tag reads it. The schematic page points p.tags at one shared object. */
(function () {
  const E = Electric.TYPES;
  const tag = p => (p.tags && p.tags[p.props.tag]) || {};
  const setTag = (p, k, v) => { if (p.tags) (p.tags[p.props.tag] ||= {})[k] = v; };
  const L = (x1, y1, x2, y2, c = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sy ${c}"/>`;
  const Tx = (x, y, t, c = '') => `<text x="${x}" y="${y}" class="sy-t ${c}">${t}</text>`;
  const grab = (w, h) => `<rect width="${w}" height="${h}" fill="transparent"/>`;

  // A vertical contact between (cx,4) and (cx,76). Both blade positions are drawn; CSS shows one (.is-closed).
  function contact(cx, nc, delayed) {
    let s = L(cx, 4, cx, 28) + L(cx, 52, cx, 76);
    if (nc) s += L(cx, 28, cx + 12, 28) + L(cx, 52, cx + 12, 27, 'b-closed') + L(cx, 52, cx - 13, 33, 'b-open');
    else s += L(cx, 52, cx - 13, 30, 'b-open') + L(cx, 52, cx, 28, 'b-closed');
    if (delayed) s += `<path d="M${cx - 18} 36 a7 7 0 0 1 12 0" class="sy"/>`;
    return s;
  }
  const liveContact = (p, g, closed) => g.classList.toggle('is-closed', closed);

  function tagged(kind) { // NO / NC contact driven by a coil tag (K1) or an overload tag (F1)
    const nc = kind === 'nc' || kind === 'tnc' || kind === 'olnc', terms = { no: ['13', '14'], nc: ['21', '22'], tno: ['15', '18'], tnc: ['15', '16'], olnc: ['95', '96'], olno: ['97', '98'] }[kind];
    const ol = kind.startsWith('ol'), closed = p => (ol ? !!tag(p).trip === (kind === 'olno') : !!tag(p).on === !nc);
    return {
      prefix: 'C', cat: 'التلامسات', name: { no: 'تلامس مساعد NO', nc: 'تلامس مساعد NC', tno: 'تلامس مؤقت NO', tnc: 'تلامس مؤقت NC', olnc: 'تلامس أوفرلود 95-96', olno: 'تلامس أوفرلود 97-98' }[kind],
      props: { tag: ol ? 'F1' : kind[0] === 't' ? 'KT1' : 'K1' }, size: () => [60, 80],
      terms: () => [[terms[0], 30, 4], [terms[1], 30, 76]],
      draw: p => grab(60, 80) + contact(30, nc, kind[0] === 't') + (ol ? `<rect x="40" y="34" width="14" height="12" class="sy"/><path d="M42 40 l3 -4 l3 8 l3 -4" class="sy"/>` : '') + Tx(52, 22, p.props.tag, 'tag'),
      bridges: p => (closed(p) ? [terms] : []),
      all: () => [terms],
      live: (p, g) => liveContact(p, g, closed(p)),
    };
  }
  function button(kind) {
    const nc = kind === 'nc', terms = nc ? ['11', '12'] : ['13', '14'], sel = kind === 'sel';
    return {
      prefix: 'S', cat: 'أجهزة التحكم', name: sel ? 'مفتاح اختيار' : nc ? 'زر إيقاف NC' : 'زر تشغيل NO', props: {}, size: () => [70, 80],
      terms: () => [[terms[0], 42, 4], [terms[1], 42, 76]],
      draw: () => grab(70, 80) + contact(42, nc) + L(36, 41, 12, 41, 'dash') +
        (sel ? `<path d="M12 33 h-6 v16 h6" class="sy"/>` : `<path d="M12 33 v16 M12 41 h-6 M6 35 v12" class="sy"/>`) +
        `<rect data-ctl="push" x="0" y="26" width="30" height="30" class="sy-hit"/>`,
      bridges: p => { const on = sel ? !!p.st.pos : !!p.st.pressed; return on !== nc ? [terms] : []; },
      all: () => [terms],
      live: (p, g) => liveContact(p, g, (sel ? !!p.st.pos : !!p.st.pressed) !== nc),
      ctl: (p, n, d) => { if (sel) { if (d) p.st.pos = p.st.pos ? 0 : 1; } else p.st.pressed = d; },
    };
  }
  function breaker(poles) {
    const w = poles * 30 + 30, xs = Array.from({ length: poles }, (_, i) => 24 + i * 30), base = poles === 1 ? E.mcb1 : E.mcb3;
    return {
      prefix: 'Q', cat: 'الحماية', name: poles === 1 ? 'قاطع 1 قطب' : 'قاطع 3 أقطاب', props: { rating: poles === 1 ? 6 : 16 }, size: () => [w, 80],
      terms: () => xs.flatMap((x, i) => [[String(2 * i + 1), x, 4], [String(2 * i + 2), x, 76]]),
      draw: p => grab(w, 80) + xs.map(x => contact(x, false) + L(x - 4, 24, x + 4, 32) + L(x - 4, 32, x + 4, 24)).join('') + (poles > 1 ? L(xs[0] - 6, 41, xs[poles - 1], 41, 'dash') : '') +
        `<rect data-ctl="lever" x="0" y="30" width="16" height="22" rx="3" class="sy-btn"/>` + Tx(w - 2, 70, p.id + ' C' + p.props.rating, 'tag end'),
      bridges: base.bridges, all: base.all, breaker: true, ctl: base.ctl, poles: base.poles,
      live: (p, g) => { liveContact(p, g, !!p.st.on); g.querySelector('.sy-btn').classList.toggle('on', !!p.st.on); g.classList.toggle('is-trip', !!p.st.trip); },
    };
  }
  function coil(timer) {
    return {
      prefix: timer ? 'KT' : 'K', cat: 'الملفات', name: timer ? 'ملف مؤقت (تأخير تشغيل)' : 'ملف كونتاكتور / ريليه', props: timer ? { tag: 'KT1', t: 5 } : { tag: 'K1' }, size: () => [70, 80],
      terms: () => [['A1', 30, 4], ['A2', 30, 76]],
      draw: p => grab(70, 80) + L(30, 4, 30, 27) + L(30, 53, 30, 76) + `<rect x="15" y="27" width="30" height="26" class="sy coil"/>` +
        (timer ? `<rect x="15" y="27" width="9" height="26" class="sy" style="fill:#111"/>` + Tx(48, 66, p.props.t + 's') : '') + Tx(48, 22, p.props.tag, 'tag'),
      coil: ['A1', 'A2'],
      update: (p, dt) => {
        const s = p.st;
        if (timer) { s.acc = s.coil ? (s.acc || 0) + dt : 0; s.on = s.coil && s.acc >= +p.props.t; } else s.on = s.coil;
        setTag(p, 'on', !!s.on);
      },
      live: (p, g) => g.querySelector('.coil').classList.toggle('on', !!p.st.coil),
    };
  }

  const SYM = {
    sSupply: {
      prefix: 'X', cat: 'الحماية', name: 'تغذية 400/230V', props: {}, size: () => [300, 46],
      terms: () => ['L1', 'L2', 'L3', 'N', 'PE'].map((n, i) => [n, 30 + i * 60, 40]),
      draw: () => grab(300, 46) + ['L1', 'L2', 'L3', 'N', 'PE'].map((n, i) => L(30 + i * 60, 14, 30 + i * 60, 40) + Tx(30 + i * 60, 10, n)).join('') + L(10, 14, 290, 14, 'thin'),
      sources: E.supply.sources,
    },
    sQ3: breaker(3), sQ1: breaker(1),
    sMain: {
      prefix: 'C', cat: 'التلامسات', name: 'تلامسات رئيسية K (3 أقطاب)', props: { tag: 'K1' }, size: () => [110, 80],
      terms: () => [20, 50, 80].flatMap((x, i) => [[String(2 * i + 1), x, 4], [String(2 * i + 2), x, 76]]),
      draw: p => grab(110, 80) + [20, 50, 80].map(x => contact(x, false)).join('') + L(14, 41, 80, 41, 'dash') + Tx(96, 22, p.props.tag, 'tag'),
      bridges: p => (tag(p).on ? [['1', '2'], ['3', '4'], ['5', '6']] : []), all: () => [['1', '2'], ['3', '4'], ['5', '6']], poles: [['1', '2'], ['3', '4'], ['5', '6']],
      live: (p, g) => liveContact(p, g, !!tag(p).on),
    },
    sOL: {
      prefix: 'F', cat: 'الحماية', name: 'عنصر حراري (أوفرلود)', props: { tag: 'F1', Ir: 8 }, size: () => [110, 80],
      terms: () => [20, 50, 80].flatMap((x, i) => [[String(2 * i + 1), x, 4], [String(2 * i + 2), x, 76]]),
      draw: p => grab(110, 80) + [20, 50, 80].map(x => L(x, 4, x, 26) + `<rect x="${x - 7}" y="26" width="14" height="28" class="sy"/><path d="M${x} 28 v5 l-4 4 l8 4 l-4 4 v9" class="sy"/>` + L(x, 54, x, 76)).join('') +
        Tx(98, 20, p.props.tag, 'tag') + Tx(98, 70, p.props.Ir + 'A') + `<circle data-ctl="reset" cx="98" cy="42" r="8" class="sy-btn"/>`,
      bridges: () => [['1', '2'], ['3', '4'], ['5', '6']], all: () => [['1', '2'], ['3', '4'], ['5', '6']],
      thermal: ['2', '4', '6'], poles: [['1', '2'], ['3', '4'], ['5', '6']],
      update: p => setTag(p, 'trip', !!p.st.trip),
      ctl: (p, n, d) => { if (d && p.st.trip && (p.st.heat || 0) < 40) p.st.trip = false; },
      live: (p, g) => g.classList.toggle('is-trip', !!p.st.trip),
    },
    sCoil: coil(false), sTimer: coil(true),
    sNO: tagged('no'), sNC: tagged('nc'), sTNO: tagged('tno'), sTNC: tagged('tnc'), sOLnc: tagged('olnc'), sOLno: tagged('olno'),
    sBtnNO: button('no'), sBtnNC: button('nc'), sSel: button('sel'),
    sLamp: {
      prefix: 'H', cat: 'الأحمال', name: 'لمبة بيان', props: { color: 'green' }, size: () => [60, 80],
      terms: () => [['X1', 30, 4], ['X2', 30, 76]],
      draw: p => grab(60, 80) + L(30, 4, 30, 26) + L(30, 54, 30, 76) + `<circle cx="30" cy="40" r="14" class="sy lampc" style="--lc:${Electric.COLORS[p.props.color] || '#22c55e'}"/>` + L(20, 30, 40, 50) + L(40, 30, 20, 50),
      load: ['X1', 'X2'],
      live: (p, g) => g.querySelector('.lampc').classList.toggle('on', !!p.st.lit),
    },
    sMotor3: {
      prefix: 'M', cat: 'الأحمال', name: 'محرك 3 فاز', props: { kW: 4, load: 70 }, motor: 3, size: () => [110, 100],
      terms: () => [['U', 25, 4], ['V', 55, 4], ['W', 85, 4]],
      draw: () => grab(110, 100) + L(25, 4, 25, 36) + L(55, 4, 55, 30) + L(85, 4, 85, 36) + `<circle cx="55" cy="62" r="30" class="sy"/>` + Tx(55, 62, 'M', 'big') + Tx(55, 80, '3~') + Tx(55, 99, '', 'mt'),
      live: (p, g) => (g.querySelector('.mt').textContent = p.st.msg || ''),
    },
    sMotor6: {
      prefix: 'M', cat: 'الأحمال', name: 'محرك 6 أطراف', props: { kW: 11, load: 60 }, motor: 6, size: () => [130, 120],
      terms: () => [['U1', 25, 4], ['V1', 65, 4], ['W1', 105, 4], ['W2', 25, 116], ['U2', 65, 116], ['V2', 105, 116]],
      draw: () => grab(130, 120) + [25, 65, 105].map(x => L(x, 4, x, 34) + L(x, 86, x, 116)).join('') + `<circle cx="65" cy="60" r="30" class="sy"/>` + Tx(65, 58, 'M', 'big') + Tx(65, 76, '3~') + Tx(65, 102, '', 'mt'),
      live: (p, g) => (g.querySelector('.mt').textContent = p.st.msg || ''),
    },
  };
  window.SYMBOLS = SYM;

  // Ready-made schematics (power circuit on the left, control ladder on the right).
  const w = (a, b) => ({ a, b, c: '#111111' });
  const W = list => list.map(([a, b]) => w(a, b));
  window.SCHEMATIC_EXAMPLES = {
    'تشغيل مباشر DOL': {
      parts: [
        { id: 'X1', type: 'sSupply', x: 40, y: 20 }, { id: 'Q1', type: 'sQ3', x: 46, y: 110 }, { id: 'C1', type: 'sMain', x: 50, y: 230, props: { tag: 'K1' } },
        { id: 'F1', type: 'sOL', x: 50, y: 350, props: { tag: 'F1', Ir: 8 } }, { id: 'M1', type: 'sMotor3', x: 45, y: 470 },
        { id: 'Q2', type: 'sQ1', x: 340, y: 110 }, { id: 'C3', type: 'sOLnc', x: 334, y: 210, props: { tag: 'F1' } },
        { id: 'S0', type: 'sBtnNC', x: 322, y: 310 }, { id: 'S1', type: 'sBtnNO', x: 322, y: 410 }, { id: 'C2', type: 'sNO', x: 424, y: 410, props: { tag: 'K1' } },
        { id: 'K1', type: 'sCoil', x: 334, y: 530, props: { tag: 'K1' } }, { id: 'H1', type: 'sLamp', x: 430, y: 530 },
      ],
      wires: W([['X1.L1', 'Q1.1'], ['X1.L2', 'Q1.3'], ['X1.L3', 'Q1.5'], ['Q1.2', 'C1.1'], ['Q1.4', 'C1.3'], ['Q1.6', 'C1.5'], ['C1.2', 'F1.1'], ['C1.4', 'F1.3'], ['C1.6', 'F1.5'],
        ['F1.2', 'M1.U'], ['F1.4', 'M1.V'], ['F1.6', 'M1.W'], ['Q1.2', 'Q2.1'], ['Q2.2', 'C3.95'], ['C3.96', 'S0.11'], ['S0.12', 'S1.13'], ['S0.12', 'C2.13'],
        ['S1.14', 'K1.A1'], ['C2.14', 'K1.A1'], ['K1.A1', 'H1.X1'], ['K1.A2', 'X1.N'], ['H1.X2', 'K1.A2']]),
    },
    'عكس حركة مع تعشيق': {
      parts: [
        { id: 'X1', type: 'sSupply', x: 40, y: 20 }, { id: 'Q1', type: 'sQ3', x: 46, y: 110 },
        { id: 'C1', type: 'sMain', x: 50, y: 230, props: { tag: 'K1' } }, { id: 'C2', type: 'sMain', x: 190, y: 230, props: { tag: 'K2' } },
        { id: 'F1', type: 'sOL', x: 50, y: 370, props: { tag: 'F1', Ir: 8 } }, { id: 'M1', type: 'sMotor3', x: 45, y: 490 },
        { id: 'Q2', type: 'sQ1', x: 400, y: 110 }, { id: 'C3', type: 'sOLnc', x: 394, y: 210, props: { tag: 'F1' } }, { id: 'S0', type: 'sBtnNC', x: 382, y: 310 },
        { id: 'S1', type: 'sBtnNO', x: 382, y: 410 }, { id: 'C4', type: 'sNO', x: 484, y: 410, props: { tag: 'K1' } }, { id: 'C5', type: 'sNC', x: 394, y: 510, props: { tag: 'K2' } },
        { id: 'K1', type: 'sCoil', x: 394, y: 610, props: { tag: 'K1' } },
        { id: 'S2', type: 'sBtnNO', x: 582, y: 410 }, { id: 'C6', type: 'sNO', x: 684, y: 410, props: { tag: 'K2' } }, { id: 'C7', type: 'sNC', x: 594, y: 510, props: { tag: 'K1' } },
        { id: 'K2', type: 'sCoil', x: 594, y: 610, props: { tag: 'K2' } },
      ],
      wires: W([['X1.L1', 'Q1.1'], ['X1.L2', 'Q1.3'], ['X1.L3', 'Q1.5'], ['Q1.2', 'C1.1'], ['Q1.4', 'C1.3'], ['Q1.6', 'C1.5'], ['Q1.6', 'C2.1'], ['Q1.4', 'C2.3'], ['Q1.2', 'C2.5'],
        ['C1.2', 'F1.1'], ['C1.4', 'F1.3'], ['C1.6', 'F1.5'], ['C2.2', 'F1.1'], ['C2.4', 'F1.3'], ['C2.6', 'F1.5'], ['F1.2', 'M1.U'], ['F1.4', 'M1.V'], ['F1.6', 'M1.W'],
        ['Q1.2', 'Q2.1'], ['Q2.2', 'C3.95'], ['C3.96', 'S0.11'], ['S0.12', 'S1.13'], ['S0.12', 'C4.13'], ['S0.12', 'S2.13'], ['S0.12', 'C6.13'],
        ['S1.14', 'C5.21'], ['C4.14', 'C5.21'], ['C5.22', 'K1.A1'], ['S2.14', 'C7.21'], ['C6.14', 'C7.21'], ['C7.22', 'K2.A1'], ['K1.A2', 'X1.N'], ['K2.A2', 'K1.A2']]),
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { SYMBOLS: SYM, SCHEMATIC_EXAMPLES: window.SCHEMATIC_EXAMPLES };
})();
