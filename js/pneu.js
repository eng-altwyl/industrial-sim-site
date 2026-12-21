/* Pneumatic circuit builder: ISO 1219 symbols on a WireBoard (hoses = wires) and an air solver.
   Each hose net is: pressurised (holds supply P and no exhaust), vented (reaches an exhaust), or closed (neither).
   Valves connect ports by their current position; exhausts 3/5 are internal ports tied to atmosphere.
   A double-acting cylinder extends only when A is pressurised AND B can vent (and vice versa). */
(function () {
  const L = (x1, y1, x2, y2, c = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="sy ${c}"/>`;
  const Tx = (x, y, t, c = '') => `<text x="${x}" y="${y}" class="sy-t ${c}">${t}</text>`;
  const grab = (w, h) => `<rect width="${w}" height="${h}" fill="transparent"/>`;
  const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), h = 7; return L(x1, y1, x2, y2) + `<path d="M${x2} ${y2} L${x2 - h * Math.cos(a - 0.4)} ${y2 - h * Math.sin(a - 0.4)} L${x2 - h * Math.cos(a + 0.4)} ${y2 - h * Math.sin(a + 0.4)} Z" class="sy fillk"/>`; };
  const blocked = (x, y) => L(x, y, x, y - 8) + L(x - 5, y - 8, x + 5, y - 8);
  const exhaust = (x, y) => L(x, y, x, y + 8) + `<path d="M${x - 6} ${y + 8} L${x + 6} ${y + 8} L${x} ${y + 16} Z" class="sy"/>`;
  const spring = (x, y) => `<path d="M${x} ${y} l4 -8 l4 16 l4 -16 l4 16 l4 -8" class="sy"/>`;
  const act = {
    button: x => `<rect x="${x - 15}" y="37" width="10" height="16" class="sy"/>` + L(x - 5, 45, x, 45) + `<rect data-ctl="act" x="${x - 22}" y="30" width="22" height="30" class="sy-hit"/>`,
    lever: x => L(x, 45, x - 10, 45) + L(x - 10, 45, x - 20, 30) + `<circle cx="${x - 20}" cy="30" r="3" class="sy fillk"/>` + `<rect data-ctl="act" x="${x - 28}" y="22" width="28" height="34" class="sy-hit"/>`,
    roller: x => L(x, 45, x - 12, 45) + `<circle cx="${x - 17}" cy="45" r="5" class="sy"/>`,
    pilotL: x => L(x, 45, x - 12, 45, 'dash') + `<path d="M${x - 12} 40 L${x - 4} 45 L${x - 12} 50 Z" class="sy"/>`,
    pilotR: x => L(x, 45, x + 12, 45, 'dash') + `<path d="M${x + 12} 40 L${x + 4} 45 L${x + 12} 50 Z" class="sy"/>`,
  };

  // 5/2 valve: slot 35..85 under ports 4 (x50) 2 (x70), 1 (x60), exhausts 5 (x40) 3 (x80). Box a = actuated (14).
  function v52(kind) {
    const pilot = kind === 'pilot';
    return {
      prefix: 'V', cat: 'الصمامات', name: { button: 'صمام 5/2 زر + نابض', lever: 'صمام 5/2 ذراع (ثابت)', pilot: 'صمام 5/2 هوائي مزدوج (ذاكرة)' }[kind], props: {},
      size: () => [170, 100],
      terms: () => [['4', 50, 6], ['2', 70, 6], ['1', 60, 94], ...(pilot ? [['14', 8, 70], ['12', 162, 70]] : [])],
      draw: () => grab(170, 100) + L(50, 6, 50, 25) + L(70, 6, 70, 25) + L(60, 65, 60, 94) + exhaust(40, 65) + exhaust(80, 65) +
        `<g class="slide"><rect x="35" y="25" width="50" height="40" class="sy"/><rect x="85" y="25" width="50" height="40" class="sy"/>` +
        arrow(60, 65, 50, 25) + arrow(70, 25, 80, 65) + arrow(110, 65, 120, 25) + arrow(100, 25, 90, 65) +
        (pilot ? act.pilotL(35) + act.pilotR(135) : act[kind](35) + (kind === 'button' ? spring(135, 45) : `<path d="M135 50 h10 M140 45 v10" class="sy"/>`)) + `</g>` +
        (pilot ? L(8, 70, 8, 45) + L(8, 45, 23, 45, 'dash') + L(162, 70, 162, 45) + L(162, 45, 147, 45, 'dash') : ''),
      sources: () => [['5', 'ATM'], ['3', 'ATM']],
      bridges: p => (p.st.a ? [['1', '4'], ['2', '3']] : [['1', '2'], ['4', '5']]),
      ctl: kind === 'button' ? (p, n, d) => (p.st.press = d) : kind === 'lever' ? (p, n, d) => { if (d) p.st.press = !p.st.press; } : null,
      valve: kind,
      live: (p, g) => g.querySelector('.slide').setAttribute('transform', `translate(${p.st.a ? 0 : -50} 0)`),
    };
  }
  // 3/2 normally closed: slot 40..80, port 2 (x60) on top, 1 (x50) and exhaust 3 (x70) below. Box a = actuated (1->2).
  function v32(kind) {
    return {
      prefix: 'V', cat: 'الصمامات', name: { button: 'صمام 3/2 زر', lever: 'صمام 3/2 ذراع', roller: 'صمام 3/2 بكرة (نهاية شوط)' }[kind],
      props: kind === 'roller' ? { cyl: 'A1', end: 'a1' } : {},
      size: () => [140, 100],
      terms: () => [['2', 60, 6], ['1', 50, 94]],
      draw: p => grab(140, 100) + L(60, 6, 60, 25) + L(50, 65, 50, 94) + exhaust(70, 65) +
        `<g class="slide"><rect x="40" y="25" width="40" height="40" class="sy"/><rect x="80" y="25" width="40" height="40" class="sy"/>` +
        arrow(50, 65, 60, 25) + blocked(70, 65) + arrow(100, 25, 110, 65) + blocked(90, 65) + act[kind](40) + spring(120, 45) + `</g>` +
        (kind === 'roller' ? Tx(70, 20, `${p.props.cyl}.${p.props.end}`, 'tag') : ''),
      sources: () => [['3', 'ATM']],
      bridges: p => (p.st.a ? [['1', '2']] : [['2', '3']]),
      ctl: kind === 'button' ? (p, n, d) => (p.st.press = d) : kind === 'lever' ? (p, n, d) => { if (d) p.st.press = !p.st.press; } : null,
      valve: kind,
      live: (p, g) => g.querySelector('.slide').setAttribute('transform', `translate(${p.st.a ? 0 : -40} 0)`),
    };
  }
  function cyl(double) {
    return {
      prefix: 'A', cat: 'المشغّلات', name: double ? 'أسطوانة مزدوجة الفعل' : 'أسطوانة مفردة الفعل (نابض)', props: {},
      size: () => [240, 70],
      terms: () => (double ? [['A', 30, 66], ['B', 140, 66]] : [['A', 30, 66]]),
      draw: p => grab(240, 70) + `<rect x="10" y="10" width="150" height="36" class="sy"/>` + L(30, 46, 30, 66) + (double ? L(140, 46, 140, 66) : spring(110, 28)) +
        `<g class="pist">${L(18, 10, 18, 46, 'thick')}${L(18, 28, 188, 28, 'thick')}<rect x="186" y="22" width="8" height="12" class="sy fillk"/></g>` + Tx(85, 62, p.id) + Tx(190, 60, 'a0', 'mt') + Tx(320, 60, 'a1', 'mt'),
      cylinder: double ? 2 : 1,
      live: (p, g) => g.querySelector('.pist').setAttribute('transform', `translate(${(p.st.pos || 0) * 130} 0)`),
    };
  }
  function logic(and) {
    return {
      prefix: 'L', cat: 'المنطق', name: and ? 'صمام AND (ضغطين)' : 'صمام OR (مكوك)', props: {},
      size: () => [80, 60], terms: () => [['X', 12, 54], ['Y', 68, 54], ['A', 40, 6]],
      draw: () => grab(80, 60) + `<rect x="10" y="18" width="60" height="26" class="sy"/>` + L(12, 44, 12, 54) + L(68, 44, 68, 54) + L(40, 6, 40, 18) + Tx(40, 36, and ? '&' : '≥1', 'big'),
      sources: p => [['A', p.st.out ? 'P' : 'ATM']],
      logic: and ? 'and' : 'or',
    };
  }

  const TYPES = {
    pSrc: {
      prefix: 'Z', cat: 'التغذية', name: 'كمبروسر + وحدة FRL', props: { p: 6 }, size: () => [130, 70],
      terms: () => [['1', 118, 64]],
      draw: p => grab(130, 70) + `<circle cx="30" cy="32" r="22" class="sy"/><path d="M22 40 L30 20 L38 40 Z" class="sy fillk"/>` + L(52, 32, 70, 32) +
        `<rect x="70" y="18" width="34" height="28" class="sy"/>` + L(104, 32, 118, 32) + L(118, 32, 118, 64) + Tx(87, 36, p.props.p + 'bar') +
        `<rect data-ctl="on" x="6" y="8" width="48" height="50" class="sy-hit"/><circle class="srcled" cx="10" cy="62" r="5"/>`,
      sources: p => (p.st.off ? [] : [['1', 'P']]),
      ctl: (p, n, d) => { if (d) p.st.off = !p.st.off; },
      live: (p, g) => g.querySelector('.srcled').setAttribute('fill', p.st.off ? '#9ca3af' : '#58CC02'),
    },
    pV52b: v52('button'), pV52l: v52('lever'), pV52p: v52('pilot'),
    pV32b: v32('button'), pV32l: v32('lever'), pV32r: v32('roller'),
    pCylD: cyl(true), pCylS: cyl(false),
    pFC: {
      prefix: 'R', cat: 'الصمامات', name: 'صمام خانق باتجاه واحد', props: { open: 50 }, size: () => [70, 100],
      terms: () => [['1', 30, 94], ['2', 30, 6]],
      draw: p => grab(70, 100) + L(30, 6, 30, 94) + `<path d="M24 40 q6 10 0 20 M36 40 q-6 10 0 20" class="sy"/>` + arrow(18, 62, 42, 38) + Tx(56, 54, p.props.open + '%') +
        L(30, 22, 48, 22) + L(48, 22, 48, 78) + L(48, 78, 30, 78) + `<path d="M42 56 L48 46 L54 56" class="sy"/><circle cx="48" cy="60" r="4" class="sy"/>`, // check valve bypass
      bridges: () => [['1', '2']], fc: true,
    },
    pOR: logic(false), pAND: logic(true),
  };

  /* ---------- solver ---------- */
  function solve(board, dt) {
    const TY = board.types, f = board.nets(), pot = new Map(), ev = [];
    let P = 0;
    for (const p of board.parts) {
      const src = TY[p.type].sources; if (!src) continue;
      for (const [n, lab] of src(p)) { const r = f(p.id + '.' + n); (pot.get(r) || pot.set(r, new Set()).get(r)).add(lab); if (lab === 'P' && TY[p.type].props.p) P = Math.max(P, +p.props.p); }
    }
    const at = id => { const s = pot.get(f(id)) || new Set(), pr = s.has('P'), ex = s.has('ATM'); return { p: pr && !ex ? P : 0, vent: ex, leak: pr && ex }; };
    const byId = id => board.parts.find(q => q.id === id);
    let leak = false;
    for (const [, s] of pot) if (s.has('P') && s.has('ATM')) leak = true;
    if (leak && !board._leak) ev.push('⚠ الهواء المضغوط متصل مباشرة بالعادم: الضغط يتسرّب ولن يتحرك شيء. تحقق من توصيل المنفذ 1.');
    board._leak = leak;
    // cylinders
    for (const p of board.parts) {
      const t = TY[p.type]; if (!t.cylinder) continue;
      // A cylinder port with no hose is open to the air, like a real unplugged port.
      const port = n => { const id = p.id + '.' + n, s = at(id); if (!board.wires.some(w => w.a === id || w.b === id)) s.vent = true; return s; };
      const A = port('A'), Bn = t.cylinder === 2 ? port('B') : null;
      let dir = 0;
      if (t.cylinder === 2) { if (A.p > 0 && Bn.vent) dir = 1; else if (Bn.p > 0 && A.vent) dir = -1; }
      else if (A.p > 0) dir = 1; else if (A.vent) dir = -1;
      // One-way throttles meter the exhausting side only (the check valve lets the supply side flow freely).
      const exhaustNet = f(p.id + '.' + (t.cylinder === 2 && dir > 0 ? 'B' : 'A'));
      const fcs = board.parts.filter(q => TY[q.type].fc && f(q.id + '.1') === exhaustNet && (t.cylinder === 2 || dir < 0));
      const k = fcs.length ? Math.min(...fcs.map(q => q.props.open / 100)) : 1, v = 0.55 * Math.sqrt(Math.max(A.p, Bn ? Bn.p : 0, 1) / 6) * k;
      if (t.cylinder === 1 && dir < 0) p.st.pos = Math.max(0, (p.st.pos || 0) - 0.6 * k * dt);
      else p.st.pos = Math.min(1, Math.max(0, (p.st.pos || 0) + dir * Math.max(v, 0.05) * dt * (dir ? 1 : 0)));
      if (p.st.dir !== dir) { ev.push(dir > 0 ? `${p.id} تتمدد (+): الهواء يدخل من A${t.cylinder === 2 ? ' ويخرج من B' : ''}.` : dir < 0 ? `${p.id} ترجع (−)${t.cylinder === 2 ? ': الهواء يدخل من B ويخرج من A' : ' بالنابض'}.` : `${p.id} توقفت عند ${(p.st.pos || 0) > 0.98 ? 'نهاية الشوط a1' : (p.st.pos || 0) < 0.02 ? 'البداية a0' : 'منتصف الشوط'}.`); p.st.dir = dir; }
    }
    // valves and logic elements (they act on the next frame, like real pilot delay)
    for (const p of board.parts) {
      const t = TY[p.type], was = !!p.st.a;
      if (t.valve === 'button' || t.valve === 'lever') p.st.a = !!p.st.press;
      if (t.valve === 'roller') { const c = byId(p.props.cyl), pos = c ? c.st.pos || 0 : -1; p.st.a = p.props.end === 'a0' ? pos >= 0 && pos <= 0.02 : pos >= 0.98; }
      if (t.valve === 'pilot') { const a = at(p.id + '.14').p > 0, b = at(p.id + '.12').p > 0; if (a && !b) p.st.a = true; if (b && !a) p.st.a = false; }
      if (t.valve && was !== !!p.st.a) ev.push(`${p.id} انتقل إلى ${p.st.a ? 'الوضع المفعّل (a)' : 'الوضع الطبيعي (b)'}${t.valve === 'pilot' ? ` بإشارة هوائية على ${p.st.a ? '14' : '12'}` : t.valve === 'roller' ? ` لأن ${p.props.cyl} ${p.st.a ? 'لمس' : 'ترك'} ${p.props.end}` : ''}.`);
      if (t.logic) { const x = at(p.id + '.X').p > 0, y = at(p.id + '.Y').p > 0; p.st.out = t.logic === 'and' ? x && y : x || y; }
    }
    // Air is flowing in the hoses of every moving cylinder: supply into one side, exhaust out of the other.
    const flow = new Set();
    for (const p of board.parts) if (TY[p.type].cylinder && p.st.dir && (p.st.pos > 0.001 || p.st.dir > 0) && (p.st.pos < 0.999 || p.st.dir < 0)) ['A', 'B'].forEach(n => flow.add(f(p.id + '.' + n)));
    // Sound: a valve that changes position clicks and exhausts, a moving cylinder blows air, reaching an end clunks.
    const S = typeof window !== 'undefined' && window.SFX;
    if (S) for (const p of board.parts) {
      const t = TY[p.type], st = p.st;
      if (t.valve) { if (st.sfxA !== undefined && st.sfxA !== !!st.a) { S.play('relay'); S.play('hiss'); } st.sfxA = !!st.a; }
      if (t.cylinder) {
        const moving = !!st.dir && (st.pos > 0.001 || st.dir > 0) && (st.pos < 0.999 || st.dir < 0);
        if (moving) S.loop('pn-' + p.id, 'air', 0.6); else if (st.sfxMov) S.play('clunk');
        st.sfxMov = moving;
      }
    }
    return (board.sol = { at, ev, flow, f });
  }

  // Ready-made circuits.
  const H = '#64748b', w = list => list.map(([a, b]) => ({ a, b, c: H }));
  const EXAMPLES = {
    'تحكم مباشر: أسطوانة مفردة بصمام 3/2': {
      parts: [{ id: 'Z1', type: 'pSrc', x: 40, y: 420 }, { id: 'V1', type: 'pV32b', x: 220, y: 280 }, { id: 'A1', type: 'pCylS', x: 200, y: 120 }],
      wires: w([['Z1.1', 'V1.1'], ['V1.2', 'A1.A']]),
    },
    'أسطوانة مزدوجة بصمام 5/2 وخانق للسرعة': {
      parts: [{ id: 'Z1', type: 'pSrc', x: 40, y: 460 }, { id: 'V1', type: 'pV52b', x: 220, y: 330 }, { id: 'R1', type: 'pFC', x: 330, y: 200 }, { id: 'A1', type: 'pCylD', x: 200, y: 80 }],
      wires: w([['Z1.1', 'V1.1'], ['V1.4', 'A1.A'], ['V1.2', 'R1.1'], ['R1.2', 'A1.B']]),
    },
    'دورة تلقائية A+ A− بصمامات بكرة و AND': {
      parts: [
        { id: 'Z1', type: 'pSrc', x: 30, y: 600 }, { id: 'A1', type: 'pCylD', x: 260, y: 60 }, { id: 'V1', type: 'pV52p', x: 250, y: 220 },
        { id: 'L1', type: 'pAND', x: 160, y: 360 }, { id: 'V2', type: 'pV32l', x: 60, y: 450, props: {} },
        { id: 'V3', type: 'pV32r', x: 230, y: 450, props: { cyl: 'A1', end: 'a0' } }, { id: 'V4', type: 'pV32r', x: 460, y: 450, props: { cyl: 'A1', end: 'a1' } },
      ],
      wires: w([['V1.4', 'A1.A'], ['V1.2', 'A1.B'], ['Z1.1', 'V1.1'], ['Z1.1', 'V2.1'], ['Z1.1', 'V3.1'], ['Z1.1', 'V4.1'],
        ['V2.2', 'L1.X'], ['V3.2', 'L1.Y'], ['L1.A', 'V1.14'], ['V4.2', 'V1.12']]),
    },
  };
  const api = { TYPES, solve, EXAMPLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.Pneu = api;
})();
