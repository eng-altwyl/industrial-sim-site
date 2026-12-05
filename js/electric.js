/* Electrical parts library + circuit solver for the wiring board.
   Sources: supply terminals L1 L2 L3 N PE. Coils/lamps need 230 V (phase–N). Motors need three phases. */
(function () {
  const housing = (w, h, fill = '#e5e7eb') =>
    `<rect width="${w}" height="${h}" rx="6" fill="${fill}" stroke="#64748b" stroke-width="1.5"/>` +
    `<rect x="2" y="2" width="${w - 4}" height="22" rx="5" fill="#0000001a"/><rect x="2" y="${h - 24}" width="${w - 4}" height="22" rx="5" fill="#0000001a"/>`;
  const txt = (x, y, t, cls = '') => `<text x="${x}" y="${y}" class="wb-lbl ${cls}">${t}</text>`;
  const sw = p => p.st;
  // What is printed beside each screw on a real device: 1/L1, 2/T1, 13 NO… (the terminal ids stay 1, 2, 13…).
  const MARK = { 11: '11NC', 12: '12NC', 1: '1/L1', 3: '3/L2', 5: '5/L3', 2: '2/T1', 4: '4/T2', 6: '6/T3', 13: '13NO', 14: '14NO', 21: '21NC', 22: '22NC', 95: '95NC', 96: '96NC', 97: '97NO', 98: '98NO' };
  const mark = (p, n) => MARK[n] || n;
  const tiny = (x, y, t, fill = '#334155', size = 7.5, anchor = 'middle') => `<text x="${x}" y="${y}" class="wb-lbl" style="font-size:${size}px;fill:${fill};text-anchor:${anchor};font-weight:600;direction:ltr">${t}</text>`;
  // Contact symbols as printed on the front: NO = open blade, NC = blade touching its stop.
  const symNO = (x, y, c = '#334155') => `<path d="M${x} ${y - 7}v3M${x} ${y + 7}v-4l-4 -6" fill="none" stroke="${c}" stroke-width="1.2"/>`;
  const symNC = (x, y, c = '#334155') => `<path d="M${x} ${y - 7}v3h4M${x} ${y + 7}v-4l4 -7" fill="none" stroke="${c}" stroke-width="1.2"/>`;
  const AC3 = { 9: '4', 12: '5.5', 18: '7.5', 25: '11', 32: '15', 40: '18.5', 50: '22', 65: '30', 80: '37', 95: '45' }; // kW at 400 V, AC-3

  // Breakers: lever toggles; trips on short circuit (solver) or overload (mpcb).
  function breaker(poles, motor) {
    const w = poles * 36 + 4;
    return {
      prefix: 'Q', cat: 'الحماية', name: motor ? 'قاطع حماية محرك' : poles === 1 ? 'قاطع 1 قطب' : 'قاطع 3 أقطاب',
      props: motor ? { Ir: 8 } : { rating: poles === 1 ? 10 : 16, curve: 'C' },
      size: () => [w, 120], label: poles > 1 ? mark : undefined,
      terms: () => Array.from({ length: poles }, (_, i) => [[String(2 * i + 1), 20 + i * 36, 12], [String(2 * i + 2), 20 + i * 36, 108]]).flat(),
      draw: p => housing(w, 120, '#f8fafc') +
        (motor ? `<circle cx="${w / 2}" cy="52" r="16" fill="#1f2937"/><rect data-ctl="lever" class="wb-knob" x="${w / 2 - 4}" y="38" width="8" height="28" rx="3"/>`
          : `<rect x="${w / 2 - 14}" y="36" width="28" height="44" rx="4" fill="#cbd5e1"/><rect data-ctl="lever" class="wb-lever" x="${w / 2 - 10}" y="40" width="20" height="18" rx="3"/>`) +
        txt(w / 2, 90, motor ? `Ir ${p.props.Ir}A` : `${p.props.curve || 'C'}${p.props.rating}`, 'dark') + `<rect class="wb-trip" x="4" y="30" width="10" height="10" rx="2"/>` +
        (motor ? '' : tiny(w / 2 + 17, 48, 'I', '#334155', 9, 'start') + tiny(w / 2 + 17, 76, 'O', '#334155', 9, 'start')) + (poles > 1 ? tiny(12, 70, '400V~', '#475569', 7, 'start') + tiny(12, 79, motor ? 'Cl.10' : '6000A', '#475569', 7, 'start') : ''),
      bridges: p => (sw(p).on ? Array.from({ length: poles }, (_, i) => [String(2 * i + 1), String(2 * i + 2)]) : []),
      live: (p, g) => {
        const l = g.querySelector('[data-ctl]');
        if (motor) l.setAttribute('transform', `rotate(${sw(p).on ? 90 : 0} ${w / 2} 52)`);
        else { l.setAttribute('y', sw(p).on ? 40 : 58); l.classList.toggle('on', !!sw(p).on); }
        g.querySelector('.wb-trip').classList.toggle('on', !!sw(p).trip);
      },
      ctl: (p, n, d) => {
        if (!d) return;
        if (!sw(p).on && motor && sw(p).trip && (sw(p).heat || 0) >= 40) return; // a hot motor breaker cannot be reclosed yet
        sw(p).on = !sw(p).on; if (sw(p).on) sw(p).trip = false;
      },
      thermal: motor ? ['2', '4', '6'] : null,
      breaker: true,
      poles: Array.from({ length: poles }, (_, i) => [String(2 * i + 1), String(2 * i + 2)]),
      all: () => Array.from({ length: poles }, (_, i) => [String(2 * i + 1), String(2 * i + 2)]),
    };
  }

  // Momentary / latching operators on the panel door.
  function button(kind) {
    const C = { no: ['#16a34a', '13', '14', 'زر تشغيل NO'], nc: ['#dc2626', '11', '12', 'زر إيقاف NC'], estop: ['#dc2626', '11', '12', 'طوارئ'] }[kind];
    return {
      prefix: 'S', cat: 'أجهزة التحكم', name: C[3], props: {},
      size: () => [70, 100], label: mark,
      terms: () => [[C[1], 18, 88], [C[2], 52, 88]],
      draw: () => `<rect width="70" height="100" rx="8" fill="#1f2937" stroke="#475569"/>` +
        (kind === 'estop' ? `<circle cx="35" cy="40" r="30" fill="#facc15"/><circle data-ctl="push" class="wb-cap" cx="35" cy="40" r="22" fill="${C[0]}"/>`
          : `<circle cx="35" cy="40" r="24" fill="#94a3b8"/><circle data-ctl="push" class="wb-cap" cx="35" cy="40" r="19" fill="${C[0]}"/>`) + (kind === 'no' ? symNO(35, 84, '#e2e8f0') : symNC(33, 84, '#e2e8f0')),
      bridges: p => (kind === 'no' ? (sw(p).pressed ? [[C[1], C[2]]] : []) : sw(p).pressed ? [] : [[C[1], C[2]]]),
      live: (p, g) => g.querySelector('.wb-cap').classList.toggle('on', !!sw(p).pressed),
      ctl: (p, n, d) => { if (kind === 'estop') { if (d) sw(p).pressed = !sw(p).pressed; } else sw(p).pressed = d; },
      all: () => [[C[1], C[2]]],
    };
  }

  function selector(pos3) {
    return {
      prefix: 'S', cat: 'أجهزة التحكم', name: pos3 ? 'مفتاح اختيار 1-0-2' : 'مفتاح اختيار 0-1', props: {},
      size: () => [pos3 ? 90 : 70, 100],
      terms: () => (pos3 ? [['13', 12, 88], ['14', 34, 88], ['23', 56, 88], ['24', 78, 88]] : [['13', 18, 88], ['14', 52, 88]]),
      draw: () => { const c = pos3 ? 45 : 35; return `<rect width="${pos3 ? 90 : 70}" height="100" rx="8" fill="#1f2937" stroke="#475569"/><circle cx="${c}" cy="40" r="24" fill="#cbd5e1"/><rect data-ctl="knob" class="wb-knob" x="${c - 5}" y="18" width="10" height="44" rx="4"/>` +
        (pos3 ? txt(14, 22, '1', 'w') + txt(c, 12, '0', 'w') + txt(76, 22, '2', 'w') : txt(14, 22, '0', 'w') + txt(56, 22, '1', 'w')); },
      bridges: p => { const s = sw(p).pos || 0; return pos3 ? (s === 1 ? [['13', '14']] : s === 2 ? [['23', '24']] : []) : s ? [['13', '14']] : []; },
      live: (p, g) => { const s = sw(p).pos || 0, c = pos3 ? 45 : 35; g.querySelector('.wb-knob').setAttribute('transform', `rotate(${pos3 ? [0, -45, 45][s] : s ? 45 : -45} ${c} 40)`); },
      // 3-position: each click steps 0 → 1 → 0 → 2 → 0 like a real spring-less selector.
      ctl: (p, n, d) => {
        if (!d) return;
        if (pos3) { sw(p).step = ((sw(p).step || 0) + 1) % 4; sw(p).pos = [0, 1, 0, 2][sw(p).step]; } else sw(p).pos = sw(p).pos ? 0 : 1;
      },
      all: () => (pos3 ? [['13', '14'], ['23', '24']] : [['13', '14']]),
    };
  }

  function fieldSwitch(kind) {
    const nm = { limit: 'مفتاح نهاية شوط', float: 'عوامة منسوب', thermo: 'ثرموستات' }[kind];
    return {
      prefix: 'B', cat: 'الحساسات', name: nm, props: {},
      size: () => [84, 100],
      terms: () => [['13', 12, 88], ['14', 32, 88], ['21', 52, 88], ['22', 72, 88]],
      draw: () => `<rect width="84" height="100" rx="8" fill="#334155" stroke="#64748b"/>` +
        (kind === 'limit' ? `<g data-ctl="act" class="wb-act"><rect x="36" y="14" width="10" height="40" rx="3" fill="#cbd5e1"/><circle cx="41" cy="14" r="10" fill="#f59e0b"/></g>`
          : kind === 'float' ? `<g data-ctl="act" class="wb-act"><line x1="20" y1="50" x2="60" y2="30" stroke="#cbd5e1" stroke-width="4"/><circle cx="62" cy="28" r="12" fill="#f97316"/></g>`
          : `<g data-ctl="act" class="wb-act"><circle cx="42" cy="38" r="22" fill="#e2e8f0"/><text x="42" y="44" class="wb-lbl dark">°C</text></g>`) +
        txt(42, 70, 'NO   NC', 'w'),
      bridges: p => (sw(p).act ? [['13', '14']] : [['21', '22']]),
      live: (p, g) => g.querySelector('.wb-act').setAttribute('transform', sw(p).act ? (kind === 'float' ? 'translate(0 -10)' : 'translate(0 6)') : ''),
      ctl: (p, n, d) => { if (d) sw(p).act = !sw(p).act; },
      all: () => [['13', '14'], ['21', '22']],
    };
  }

  const COLORS = { green: '#22c55e', red: '#ef4444', amber: '#f59e0b', white: '#f8fafc', blue: '#3b82f6' };

  const TYPES = {
    supply: {
      prefix: 'X', cat: 'الحماية', name: 'تغذية 400/230V', props: {},
      size: () => [250, 56],
      terms: () => ['L1', 'L2', 'L3', 'N', 'PE'].map((n, i) => [n, 25 + i * 50, 44]),
      draw: () => `<rect width="250" height="56" rx="8" fill="#1e293b" stroke="#475569"/>` +
        ['#8b4513', '#111827', '#6b7280', '#2563eb', '#16a34a'].map((c, i) => `<rect x="${12 + i * 50}" y="6" width="26" height="8" rx="2" fill="${c}"/>`).join('') +
        txt(125, 24, '3~ 400V / 230V 60Hz', 'w'),
      sources: p => (p.st.blown ? [] : [['L1', 'L1'], ['L2', 'L2'], ['L3', 'L3'], ['N', 'N'], ['PE', 'PE']]),
    },
    mcb1: breaker(1), mcb3: breaker(3), mpcb: breaker(3, true),
    contactor: {
      prefix: 'K', cat: 'المفاتيح', name: 'كونتاكتور', props: { rating: 9 },
      size: () => [150, 120], label: mark,
      terms: () => [['1', 15, 12], ['3', 37, 12], ['5', 59, 12], ['13', 86, 12], ['21', 108, 12], ['A1', 132, 12],
        ['2', 15, 108], ['4', 37, 108], ['6', 59, 108], ['14', 86, 108], ['22', 108, 108], ['A2', 132, 108]],
      draw: p => housing(150, 120, '#d1d5db') + `<rect class="wb-ind" x="30" y="40" width="90" height="40" rx="6"/>` + txt(75, 60, `AC-3 ${p.props.rating}A`, 'dark') + (AC3[p.props.rating] ? tiny(75, 73, AC3[p.props.rating] + 'kW / 400V', '#111827', 8) : '') +
        symNO(90, 89) + symNC(104, 89) + tiny(134, 60, '230V~', '#334155', 7) + tiny(134, 69, '60Hz', '#334155', 7) + `<rect x="127" y="76" width="12" height="8" fill="none" stroke="#334155"/><path d="M127 84l12 -8" stroke="#334155"/>`,
      coil: ['A1', 'A2'],
      // welded: overheated main contacts stick closed, so the contactor no longer drops out when its coil is switched off
      bridges: p => (sw(p).on || sw(p).welded ? [['1', '2'], ['3', '4'], ['5', '6'], ['13', '14']] : [['21', '22']]),
      all: () => [['1', '2'], ['3', '4'], ['5', '6'], ['13', '14'], ['21', '22']],
      update: p => (sw(p).on = sw(p).coil),
      live: (p, g) => { const i = g.querySelector('.wb-ind'); i.classList.toggle('on', !!sw(p).on || !!sw(p).welded); i.classList.toggle('weld', !!sw(p).welded); },
      poles: [['1', '2'], ['3', '4'], ['5', '6']], rated: true,
    },
    relay: {
      prefix: 'KA', cat: 'المفاتيح', name: 'ريليه مساعد', props: {},
      size: () => [64, 120],
      terms: () => [['A1', 16, 12], ['11', 46, 12], ['A2', 12, 108], ['12', 32, 108], ['14', 52, 108]],
      draw: () => housing(64, 120, '#e0f2fe') + `<rect class="wb-ind" x="14" y="40" width="36" height="26" rx="5"/>` + tiny(32, 76, '230V~', '#334155', 7) + symNC(28, 86) + symNO(46, 86) + tiny(50, 38, 'COM', '#334155', 6),
      coil: ['A1', 'A2'],
      bridges: p => (sw(p).on ? [['11', '14']] : [['11', '12']]),
      all: () => [['11', '14'], ['11', '12']],
      update: p => (sw(p).on = sw(p).coil),
      live: (p, g) => g.querySelector('.wb-ind').classList.toggle('on', !!sw(p).on),
    },
    timer: timerType(false), timerOff: timerType(true),
    overload: {
      prefix: 'F', cat: 'الحماية', name: 'أوفرلود حراري', props: { Ir: 8, min: 5.5, max: 8 },
      size: () => [140, 100], label: mark,
      terms: () => [['1', 15, 12], ['3', 37, 12], ['5', 59, 12], ['95', 92, 12], ['97', 120, 12],
        ['2', 15, 88], ['4', 37, 88], ['6', 59, 88], ['96', 92, 88], ['98', 120, 88]],
      draw: p => housing(140, 100, '#cbd5e1') + `<rect class="wb-ind trip" x="20" y="34" width="56" height="30" rx="5"/>` + txt(48, 48, `Ir ${p.props.Ir}A`, 'w') + `<text x="48" y="60" class="wb-lbl w" style="font-size:9px">${p.props.min}–${p.props.max}A</text>` +
        `<circle data-ctl="reset" class="wb-reset" cx="108" cy="50" r="13"/>` + txt(108, 54, 'R', 'w') + tiny(48, 73, 'Class 10', '#334155', 7) + symNC(88, 70) + symNO(126, 70),
      bridges: p => [['1', '2'], ['3', '4'], ['5', '6'], sw(p).trip ? ['97', '98'] : ['95', '96']],
      all: () => [['1', '2'], ['3', '4'], ['5', '6'], ['95', '96'], ['97', '98']],
      live: (p, g) => g.querySelector('.wb-ind').classList.toggle('on', !!sw(p).trip),
      ctl: (p, n, d) => { if (d && sw(p).trip && (sw(p).heat || 0) < 40) sw(p).trip = false; },
      thermal: ['2', '4', '6'],
      poles: [['1', '2'], ['3', '4'], ['5', '6']],
    },
    pbNO: button('no'), pbNC: button('nc'), estop: button('estop'),
    sel2: selector(false), sel3: selector(true),
    limit: fieldSwitch('limit'), float: fieldSwitch('float'), thermo: fieldSwitch('thermo'),
    lamp: {
      prefix: 'H', cat: 'الإشارة', name: 'لمبة بيان', props: { color: 'green' },
      size: () => [70, 100],
      terms: () => [['X1', 18, 88], ['X2', 52, 88]],
      draw: p => `<rect width="70" height="100" rx="8" fill="#1f2937" stroke="#475569"/><circle cx="35" cy="40" r="24" fill="#94a3b8"/><circle class="wb-lamp" cx="35" cy="40" r="19" style="--lc:${COLORS[p.props.color] || '#22c55e'}"/>`,
      load: ['X1', 'X2'], label: (p, n) => (n === 'X1' ? 'X1 L' : 'X2 N'),
      live: (p, g) => g.querySelector('.wb-lamp').classList.toggle('on', !!sw(p).lit),
    },
    buzzer: {
      prefix: 'H', cat: 'الإشارة', name: 'جرس إنذار', props: {},
      size: () => [70, 100],
      terms: () => [['X1', 18, 88], ['X2', 52, 88]],
      draw: () => `<rect width="70" height="100" rx="8" fill="#1f2937" stroke="#475569"/><circle class="wb-buzz" cx="35" cy="40" r="22"/>` + [0, 1, 2].map(i => `<circle cx="35" cy="40" r="${6 + i * 6}" fill="none" stroke="#111" stroke-width="2"/>`).join(''),
      load: ['X1', 'X2'], label: (p, n) => (n === 'X1' ? 'X1 L' : 'X2 N'),
      live: (p, g) => g.querySelector('.wb-buzz').classList.toggle('on', !!sw(p).lit && Math.floor(performance.now() / 250) % 2 === 0),
    },
    motor3: motorType(false), motor6: motorType(true),
    fan: {
      prefix: 'M', cat: 'الأحمال', name: 'مروحة 1 فاز', props: {},
      size: () => [90, 110],
      terms: () => [['L', 30, 12], ['N', 60, 12]],
      draw: () => `<rect width="90" height="110" rx="8" fill="#475569"/><circle cx="45" cy="64" r="34" fill="#334155"/><g class="wb-fan">${[0, 120, 240].map(a => `<ellipse cx="45" cy="46" rx="8" ry="16" fill="#cbd5e1" transform="rotate(${a} 45 64)"/>`).join('')}</g>`,
      load: ['L', 'N'],
      live: (p, g) => { sw(p).ang = ((sw(p).ang || 0) + (sw(p).lit ? 25 : 0)) % 360; g.querySelector('.wb-fan').setAttribute('transform', `rotate(${sw(p).ang} 45 64)`); },
    },
    term: {
      prefix: 'XT', cat: 'الحماية', name: 'ترمينال عبور', props: { color: 'grey' },
      size: () => [24, 80],
      terms: () => [['1', 12, 10], ['2', 12, 70]],
      draw: p => `<rect width="24" height="80" rx="3" fill="${{ grey: '#9ca3af', blue: '#3b82f6', pe: '#16a34a' }[p.props.color] || '#9ca3af'}" stroke="#334155"/>` + (p.props.color === 'pe' ? '<rect x="0" y="34" width="24" height="12" fill="#facc15"/>' : ''),
      bridges: () => [['1', '2']],
    },
  };

  function timerType(off) {
    return {
      prefix: 'KT', cat: 'المفاتيح', name: off ? 'مؤقت تأخير فصل' : 'مؤقت تأخير تشغيل', props: { t: 5 },
      size: () => [64, 120],
      terms: () => [['A1', 16, 12], ['15', 46, 12], ['A2', 12, 108], ['16', 32, 108], ['18', 52, 108]],
      draw: p => housing(64, 120, '#fef3c7') + `<circle cx="32" cy="52" r="15" fill="#fff" stroke="#92400e"/>` + txt(32, 57, p.props.t + 's', 'dark') + `<circle class="wb-ind" cx="14" cy="76" r="4"/>` + tiny(32, 78, '230V~', '#334155', 7) + symNC(28, 88) + symNO(46, 88),
      coil: ['A1', 'A2'],
      bridges: p => (sw(p).on ? [['15', '18']] : [['15', '16']]),
      all: () => [['15', '18'], ['15', '16']],
      update: (p, dt) => {
        const s = sw(p), t = +p.props.t;
        if (!off) { s.acc = s.coil ? (s.acc || 0) + dt : 0; s.on = s.coil && s.acc >= t; }
        else if (s.coil) { s.acc = 0; s.on = true; } else if (s.on) { s.acc = (s.acc || 0) + dt; if (s.acc >= t) s.on = false; }
      },
      live: (p, g) => g.querySelector('.wb-ind').classList.toggle('on', !!sw(p).coil),
    };
  }

  function motorType(six) {
    const w = six ? 200 : 180, h = six ? 180 : 160;
    return {
      prefix: 'M', cat: 'الأحمال', name: six ? 'محرك 6 أطراف (نجمة/دلتا)' : 'محرك 3 فاز', props: { kW: 4, load: 70 }, motor: six ? 6 : 3,
      size: () => [w, h],
      terms: () => (six ? [['U1', 40, 14], ['V1', 80, 14], ['W1', 120, 14], ['PE', 170, 14], ['W2', 40, 44], ['U2', 80, 44], ['V2', 120, 44]]
        : [['U', 40, 14], ['V', 80, 14], ['W', 120, 14], ['PE', 160, 14]]),
      draw: p => { const cy = six ? 118 : 100; return `<rect x="10" y="${six ? 0 : 0}" width="${w - 20}" height="${six ? 58 : 30}" rx="6" fill="#334155"/>` +
        `<circle cx="${w / 2}" cy="${cy}" r="${six ? 52 : 50}" fill="#64748b" stroke="#1e293b" stroke-width="4"/>` +
        `<g class="wb-rotor">${[0, 60, 120].map(a => `<rect x="${w / 2 - 4}" y="${cy - 42}" width="8" height="84" rx="3" fill="#e2e8f0" transform="rotate(${a} ${w / 2} ${cy})"/>`).join('')}</g>` +
        `<text class="wb-lbl w wb-mtxt" x="${w / 2}" y="${h - 2}"></text>` + `<rect x="${w / 2 + 56}" y="${cy - 20}" width="74" height="46" rx="3" fill="#e2e8f0" stroke="#475569"/>` +
        ['3~ 400V 60Hz', `${p.props.kW}kW  ${((p.props.kW * 1000) / (1.732 * 400 * 0.85 * 0.88)).toFixed(1)}A`, 'cosφ 0.85  IP55', '1750 rpm'].map((x, i) => tiny(w / 2 + 61, cy - 10 + i * 10, x, '#0f172a', 8, 'start')).join(''); },
      live: (p, g) => {
        const s = sw(p), cy = six ? 118 : 100;
        s.ang = ((s.ang || 0) + (s.speed || 0) * (s.dir || 1) * 40) % 360;
        g.querySelector('.wb-rotor').setAttribute('transform', `rotate(${s.ang} ${w / 2} ${cy})`);
        g.querySelector('.wb-mtxt').textContent = s.msg || '';
      },
    };
  }

  /* ---------- solver ---------- */
  const lineOf = s => { if (!s) return null; const l = [...s].filter(x => x[0] === 'L'); return l.length === 1 ? l[0] : l.length ? 'SHORT' : s.has('N') ? 'N' : s.has('PE') ? 'PE' : null; };
  const dcOf = s => (!s ? null : s.has('DC+') && s.has('DC-') ? 'SHORT' : s.has('DC+') ? '+' : s.has('DC-') ? '-' : null);

  function potentials(board) {
    const f = board.nets(), pot = new Map();
    // Sources: the supply's AC lines, and 24 V DC from a powered PLC (labels DC+ / DC-).
    for (const p of board.parts) {
      const src = board.types[p.type].sources;
      if (src) for (const [n, label] of src(p)) { const r = f(p.id + '.' + n); (pot.get(r) || pot.set(r, new Set()).get(r)).add(label); }
    }
    const at = id => lineOf(pot.get(f(id)));
    const dc = id => dcOf(pot.get(f(id)));
    const volts = (a, b) => {
      const x = at(a), y = at(b);
      if (!x || !y || x === y || x === 'SHORT' || y === 'SHORT') return 0;
      if (x[0] === 'L' && y[0] === 'L') return 400;
      return x[0] === 'L' || y[0] === 'L' ? 230 : 0;
    };
    return { f, pot, at, volts, dc };
  }

  function solve(board, dt) {
    const TY = board.types, ev = [];
    const P = potentials(board);
    let shortAt = null;
    const tid = (p, n) => p.id + '.' + n;

    // Short circuits: a net holding two lines (or a line and N/PE). Selectivity: among the closed breakers on
    // the fault net, only those whose own opening clears the fault are candidates, and the smallest rating trips.
    const fault = Q => {
      for (const [root, s] of Q.pot) {
        const l = [...s].filter(x => x[0] === 'L' || x === 'N'), d = s.has('DC+') || s.has('DC-');
        if (l.length > 1 || (s.has('PE') && l.some(x => x[0] === 'L'))) return [root, s, l, 'ac'];
        if (d && (l.length || (s.has('DC+') && s.has('DC-')))) return [root, s, l, l.length ? 'mix' : 'dc'];
      }
      return null;
    };
    const short = fault(P);
    if (short) {
      const [root, s, lines, kind] = short;
      if (kind !== 'ac') { // 24 V side: the PLC's internal supply fuse blows (and mixing in 230 V damages it)
        board.parts.filter(p => TY[p.type].dcSource).forEach(p => {
          p.st.blown = true;
          ev.push(kind === 'mix' ? `💥 ${p.id}: وصل 230V إلى دائرة 24V، وهذا يتلف مداخل الـ PLC. افصل وصحّح ثم اضغط "إعادة ضبط".` : `⚡ ${p.id}: قصر بين +24V و 0V، ففصل فيوز مزوّد 24V الداخلي.`);
        });
        return { ev, P, motorLines: [] };
      }
      const cands = board.parts.filter(p => TY[p.type].breaker && p.st.on && TY[p.type].terms(p).some(([n]) => P.f(tid(p, n)) === root));
      const clears = cands.filter(p => { p.st.on = false; const ok = !fault(potentials(board)); p.st.on = true; return ok; });
      const rate = p => p.props.rating || p.props.Ir;
      const pick = (clears.length ? clears : cands).sort((a, b) => rate(a) - rate(b))[0];
      const what = s.has('PE') && lines.length === 1 ? 'تسريب للأرضي' : 'قصر بين ' + lines.join(' و ');
      if (pick) { pick.st.on = false; pick.st.trip = true; ev.push(`⚡ ${what} — القاطع ${pick.id} فصل.`); }
      else board.parts.filter(p => TY[p.type].sources && !TY[p.type].dcSource).forEach(p => { p.st.blown = true; ev.push(`💥 ${what} قبل أي قاطع — احترق فيوز التغذية ${p.id}. أضف قاطعاً واضغط "إعادة ضبط".`); });
      shortAt = { root, P };
      if (typeof window !== 'undefined' && window.SFX) window.SFX.board(board); return { ev, P, motorLines: [], short: shortAt };
    }

    // Coils, lamps and single-phase loads.
    for (const p of board.parts) {
      const t = TY[p.type], pair = t.coil || t.load;
      if (!pair) continue;
      const v = P.volts(tid(p, pair[0]), tid(p, pair[1]));
      if (v >= 300 && !p.st.burnt) { p.st.burnt = true; ev.push(`🔥 ${p.id}: 400V على ملف/حمل 230V — احترق. صل الطرف الثاني على N.`); }
      const on = !p.st.burnt && v >= 200 && v < 300;
      if (t.coil) p.st.coil = on; else p.st.lit = on;
    }
    board.parts.forEach(p => TY[p.type].update && TY[p.type].update(p, dt));

    // Motors.
    const motorLines = [];
    for (const p of board.parts) {
      if (!TY[p.type].motor) continue;
      const six = TY[p.type].motor === 6, s = p.st, ph = (six ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W']).map(n => P.at(tid(p, n)));
      const real = ph.filter(x => x && x[0] === 'L' && x !== 'SHORT'), distinct = new Set(real);
      const In = (p.props.kW * 1000) / (1.732 * 400 * 0.85 * 0.88), load = p.props.load / 100;
      let mode = 'off', target = 0, Iss = 0;
      if (distinct.size === 3) {
        const idx = ph.map(x => +x[1]);
        s.dir = (idx[1] - idx[0] + 3) % 3 === 1 ? 1 : -1;
        if (!six) mode = 'run';
        else {
          const r = n => P.f(tid(p, n)), u2 = r('U2'), free = !P.at(tid(p, 'U2'));
          if (u2 === r('V2') && u2 === r('W2') && free) mode = 'star';
          else if (r('U1') === r('W2') && r('V1') === r('U2') && r('W1') === r('V2')) mode = 'delta';
          else mode = 'open';
        }
      } else if (distinct.size === 2) mode = 'single';
      if (mode === 'run' || mode === 'delta') { target = 1; Iss = In * (0.3 + 0.7 * load); }
      if (mode === 'star') { target = 0.95; Iss = (In * (0.3 + 0.7 * load)) / 2.2; }
      if (mode === 'single') Iss = 2.4 * In;
      s.speed = (s.speed || 0) + (target - (s.speed || 0)) * Math.min(1, dt * (target > (s.speed || 0) ? 1.4 : 0.5));
      s.I = mode === 'off' || mode === 'open' ? 0 : Iss + (target ? (mode === 'star' ? 2 : 6) * In * Math.max(0, target - s.speed) : 0);
      s.mode = mode;
      s.msg = { off: 'متوقف', run: s.dir > 0 ? '↻ أمامي' : '↺ عكسي', star: 'نجمة Y', delta: 'دلتا Δ', single: '⚠ فقد فاز — طنين', open: 'الملفات غير موصولة' }[mode] +
        (s.I ? ` · ${s.I.toFixed(1)}A · ${Math.round(s.speed * 1450)}rpm` : '');
      if (mode === 'single' && !s.warned) { s.warned = true; ev.push(`⚠ ${p.id} يعمل على فازين فقط — سيسخن ويفصل الأوفرلود.`); }
      if (mode !== 'single') s.warned = false;
      if (s.I) (six ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W']).forEach(n => motorLines.push([P.f(tid(p, n)), s.I]));
    }

    // Current through every power device and cable. Each running motor's current is traced back toward the supply:
    // nets are rebuilt with the power poles of breakers, contactors and overloads left open, then walked from the
    // device outputs (2/4/6) to their inputs (1/3/5). A device carries current only while its poles are closed.
    const amps = new Map(), wireAmps = new Map();
    const powered = board.parts.filter(p => TY[p.type].poles);
    if (motorLines.length) {
      const f2 = board.nets(p => !!TY[p.type].poles);
      const closed = d => (TY[d.type].bridges(d) || []).some(([a, b]) => TY[d.type].poles.some(([x, y]) => x === a && y === b));
      for (const m of board.parts.filter(p => p.st.I && TY[p.type].motor)) {
        const S = new Set((TY[m.type].motor === 6 ? ['U1', 'V1', 'W1', 'U2', 'V2', 'W2'] : ['U', 'V', 'W']).map(n => f2(tid(m, n)))), seen = new Set();
        for (let grew = true; grew;) {
          grew = false;
          for (const d of powered) {
            if (seen.has(d) || !closed(d) || !TY[d.type].poles.some(([, o]) => S.has(f2(tid(d, o))))) continue;
            seen.add(d); grew = true; amps.set(d, (amps.get(d) || 0) + m.st.I);
            TY[d.type].poles.forEach(([i]) => S.add(f2(tid(d, i))));
          }
        }
        board.wires.forEach(w => { if (!w.burnt && S.has(f2(w.a))) wireAmps.set(w, (wireAmps.get(w) || 0) + m.st.I); });
      }
    }
    const heatUp = (s, r, from, dt2) => (s.heat = r > from ? (s.heat || 0) + dt2 * (r * r - 1) : Math.max(0, (s.heat || 0) - 6 * dt2));
    for (const p of powered) {
      const t = TY[p.type], s = p.st, I = amps.get(p) || 0;
      s.amps = I;
      if (t.thermal) { // overload relay / motor breaker. Class 10: about 3 s at 7.2 x Ir, about 2 min at 1.5 x Ir; cool below 40 before reset.
        const Ir = p.props.Ir; // the range only limits the setting dial in the properties panel
        s.rating = Ir;
        if (p.type === 'mpcb' && s.on && I > 13 * Ir) { s.on = false; s.trip = true; ev.push(`⚡ ${p.id} فصل مغناطيسياً: ${I.toFixed(0)}A أكبر من 13 × Ir.`); continue; }
        heatUp(s, I / Ir, 1.05, dt);
        if (s.heat >= 150 && !s.trip) {
          s.trip = true; if (p.type === 'mpcb') s.on = false;
          ev.push(`🔥 ${p.id} فصل حرارياً (تيار ${I.toFixed(1)}A أعلى من Ir ${Ir}A).`);
        }
      } else if (t.breaker) { // MCB: magnetic trip above the curve's multiple, slow thermal trip above 1.13 x rating
        const k = { B: 4, C: 7.5, D: 15 }[p.props.curve] || 7.5, rt = p.props.rating;
        s.rating = rt;
        if (s.on && I > k * rt) { s.on = false; s.trip = true; ev.push(`⚡ ${p.id} (${p.props.curve || 'C'}${rt}) فصل مغناطيسياً: تيار البدء ${I.toFixed(0)}A أكبر من ${k} × ${rt}A. اختر قاطعاً أكبر أو منحنى D.`); continue; }
        heatUp(s, I / rt, 1.13, dt);
        if (s.on && s.heat >= 300) { s.on = false; s.trip = true; ev.push(`🔥 ${p.id} فصل حرارياً: ${I.toFixed(1)}A مستمرة على قاطع ${rt}A.`); }
      } else if (t.rated) { // contactor: overloaded main contacts heat up and finally weld shut
        const rt = p.props.rating; s.rating = rt;
        heatUp(s, I / rt, 1, dt);
        if (!s.welded && s.heat >= 400) { s.welded = true; ev.push(`💥 ${p.id}: تلامسات القدرة التحمت من الحرارة (${I.toFixed(1)}A على كونتاكتور ${rt}A). المحرك لن يتوقف بزر الإيقاف — افصل القاطع!`); }
      }
    }
    // Cables: current against the cross-section's ampacity; an overheated cable burns open (and the motor loses a phase).
    const AMPACITY = { 0.75: 8, 1: 11, 1.5: 15, 2.5: 21, 4: 28, 6: 36, 10: 50 };
    for (const w of board.wires) {
      const I = wireAmps.get(w) || 0, cap = AMPACITY[w.s || 2.5] || 21;
      w.I = I; w.cap = cap;
      heatUp(w, I / cap, 1, dt);
      if (!w.burnt && w.heat >= 200) { w.burnt = true; ev.push(`🔥 الكابل ${w.a} ↔ ${w.b} (${w.s || 2.5}mm²) احترق: ${I.toFixed(1)}A على كابل يتحمل ${cap}A. استبدله بمقطع أكبر.`); }
    }
    // A running motor whose frame is not on PE: it works, but a fault would leave the casing live.
    for (const p of board.parts) {
      if (!TY[p.type].motor) continue;
      const earthed = P.at(tid(p, 'PE')) === 'PE';
      if (p.st.I && !earthed && !p.st.peWarned) { p.st.peWarned = true; ev.push(`⚠ ${p.id} يعمل وجسمه غير موصول بالأرضي PE: أي تسريب يجعل جسم المحرك مكهرباً وخطراً على من يلمسه.`); }
      if (earthed) p.st.peWarned = false;
    }
    if (typeof window !== 'undefined' && window.SFX) window.SFX.board(board); return { ev, P, motorLines, amps, wireAmps };
  }

  // Reset faults = replace what burnt: blown fuses, burnt coils, welded contactors, burnt cables; tripped devices reset.
  function resetAll(board) {
    board.parts.forEach(p => { const s = p.st; s.blown = false; s.burnt = false; s.welded = false; if (s.trip) { s.trip = false; } s.heat = 0; });
    board.wires.forEach(w => { w.burnt = false; w.heat = 0; });
  }

  // Nets that actually carry current: the ones touching an energised coil / lamp / load or a running motor
  // (closed contacts already merge everything between the source and that terminal into the same net).
  function flowNets(board, P) {
    const TY = board.types, out = new Set();
    for (const p of board.parts) {
      const t = TY[p.type], s = p.st, add = n => out.add(P.f(p.id + '.' + n));
      if ((t.coil && s.coil) || (t.load && s.lit)) (t.coil || t.load).forEach(add);
      if (t.motor && s.I) (t.motor === 6 ? ['U1', 'V1', 'W1', 'U2', 'V2', 'W2'] : ['U', 'V', 'W']).forEach(add);
    }
    return out;
  }
  // Wire class for WireBoard.paint: '' | 'ac' | 'n' | 'dc', plus ' flow' when current runs through it.
  const wireState = (P, flow) => w => {
    if (w.burnt) return 'burnt';
    const v = P.at(w.a), f = (flow.has(P.f(w.a)) ? ' flow' : '') + ((w.heat || 0) > 60 ? ' hot' : '');
    return v && /^L\d$/.test(v) ? 'ac' + f : v === 'N' ? 'n' + f : P.dc && P.dc(w.a) === '+' ? 'dc' + f : P.dc && P.dc(w.a) === '-' ? 'm' + f : '';
  };

  window.Electric = { TYPES, solve, potentials, resetAll, COLORS, flowNets, wireState };
})();
