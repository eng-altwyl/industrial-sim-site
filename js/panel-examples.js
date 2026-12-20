/* Ready-made panels for the builder. Wire colour codes: L1 L2 L3 N PE C (control). */
(function () {
  const COL = { L1: '#8b4513', L2: '#1f2937', L3: '#6b7280', N: '#2563eb', PE: '#16a34a', C: '#dc2626' };
  const W = list => list.map(([a, b, c]) => ({ a, b, c: COL[c] }));
  const pow = (from, to, ...pins) => pins.map(([x, y], i) => [`${from}.${x}`, `${to}.${y}`, ['L1', 'L2', 'L3'][i]]);

  const dol = {
    parts: [
      { id: 'X1', type: 'supply', x: 30, y: 20 },
      { id: 'Q1', type: 'mcb3', x: 30, y: 130, props: { rating: 16 } },
      { id: 'Q2', type: 'mcb1', x: 170, y: 130, props: { rating: 6 } },
      { id: 'K1', type: 'contactor', x: 250, y: 130 },
      { id: 'F1', type: 'overload', x: 250, y: 310, props: { Ir: 8 } },
      { id: 'M1', type: 'motor3', x: 230, y: 470, props: { kW: 4, load: 70 } },
      { id: 'S1', type: 'pbNC', x: 560, y: 130 }, { id: 'S2', type: 'pbNO', x: 650, y: 130 },
      { id: 'H1', type: 'lamp', x: 740, y: 130, props: { color: 'green' } }, { id: 'H2', type: 'lamp', x: 830, y: 130, props: { color: 'red' } },
    ],
    wires: W([
      ...pow('X1', 'Q1', ['L1', '1'], ['L2', '3'], ['L3', '5']),
      ...pow('Q1', 'K1', ['2', '1'], ['4', '3'], ['6', '5']),
      ...pow('K1', 'F1', ['2', '1'], ['4', '3'], ['6', '5']),
      ...pow('F1', 'M1', ['2', 'U'], ['4', 'V'], ['6', 'W']),
      ['X1.PE', 'M1.PE', 'PE'], ['Q1.2', 'Q2.1', 'L1'],
      ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.11', 'C'], ['S1.12', 'S2.13', 'C'], ['S2.13', 'K1.13', 'C'],
      ['S2.14', 'K1.14', 'C'], ['K1.14', 'K1.A1', 'C'], ['K1.A1', 'H1.X1', 'C'], ['Q2.2', 'F1.97', 'C'], ['F1.98', 'H2.X1', 'C'],
      ['K1.A2', 'X1.N', 'N'], ['H1.X2', 'K1.A2', 'N'], ['H2.X2', 'H1.X2', 'N'],
    ]),
  };

  const fwdRev = {
    parts: [
      { id: 'X1', type: 'supply', x: 30, y: 20 },
      { id: 'Q1', type: 'mcb3', x: 30, y: 130 }, { id: 'Q2', type: 'mcb1', x: 170, y: 130, props: { rating: 6 } },
      { id: 'K1', type: 'contactor', x: 240, y: 130 }, { id: 'K2', type: 'contactor', x: 420, y: 130 },
      { id: 'F1', type: 'overload', x: 300, y: 320 },
      { id: 'M1', type: 'motor3', x: 280, y: 470 },
      { id: 'S1', type: 'pbNC', x: 600, y: 130 }, { id: 'S2', type: 'pbNO', x: 690, y: 130 }, { id: 'S3', type: 'pbNO', x: 780, y: 130 },
      { id: 'H1', type: 'lamp', x: 690, y: 290, props: { color: 'green' } }, { id: 'H2', type: 'lamp', x: 780, y: 290, props: { color: 'amber' } },
    ],
    wires: W([
      ...pow('X1', 'Q1', ['L1', '1'], ['L2', '3'], ['L3', '5']),
      ...pow('Q1', 'K1', ['2', '1'], ['4', '3'], ['6', '5']),
      ['K1.5', 'K2.1', 'L3'], ['K1.3', 'K2.3', 'L2'], ['K1.1', 'K2.5', 'L1'],
      ...pow('K1', 'F1', ['2', '1'], ['4', '3'], ['6', '5']),
      ['K2.2', 'K1.2', 'L1'], ['K2.4', 'K1.4', 'L2'], ['K2.6', 'K1.6', 'L3'],
      ...pow('F1', 'M1', ['2', 'U'], ['4', 'V'], ['6', 'W']),
      ['X1.PE', 'M1.PE', 'PE'], ['Q1.2', 'Q2.1', 'L1'],
      ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.11', 'C'],
      ['S1.12', 'S2.13', 'C'], ['S2.13', 'S3.13', 'C'], ['S3.13', 'K2.13', 'C'], ['K2.13', 'K1.13', 'C'],
      ['S2.14', 'K1.14', 'C'], ['K1.14', 'K2.21', 'C'], ['K2.22', 'K1.A1', 'C'],
      ['S3.14', 'K2.14', 'C'], ['K2.14', 'K1.21', 'C'], ['K1.22', 'K2.A1', 'C'],
      ['K1.A1', 'H1.X1', 'C'], ['K2.A1', 'H2.X1', 'C'],
      ['K1.A2', 'X1.N', 'N'], ['K2.A2', 'K1.A2', 'N'], ['H1.X2', 'K2.A2', 'N'], ['H2.X2', 'H1.X2', 'N'],
    ]),
  };

  const starDelta = {
    parts: [
      { id: 'X1', type: 'supply', x: 30, y: 20 },
      { id: 'Q1', type: 'mcb3', x: 30, y: 130, props: { rating: 32 } }, { id: 'Q2', type: 'mcb1', x: 170, y: 130, props: { rating: 6 } },
      { id: 'K1', type: 'contactor', x: 240, y: 130, props: { rating: 12 } }, { id: 'KT1', type: 'timer', x: 410, y: 130, props: { t: 5 } },
      { id: 'F1', type: 'overload', x: 240, y: 300, props: { Ir: 13 } },
      { id: 'K3', type: 'contactor', x: 430, y: 300, props: { rating: 12 } }, { id: 'K2', type: 'contactor', x: 460, y: 480 },
      { id: 'M1', type: 'motor6', x: 220, y: 450, props: { kW: 11, load: 60 } },
      { id: 'S1', type: 'pbNC', x: 620, y: 130 }, { id: 'S2', type: 'pbNO', x: 710, y: 130 },
      { id: 'H1', type: 'lamp', x: 800, y: 130, props: { color: 'amber' } }, { id: 'H2', type: 'lamp', x: 890, y: 130, props: { color: 'green' } },
    ],
    wires: W([
      ...pow('X1', 'Q1', ['L1', '1'], ['L2', '3'], ['L3', '5']),
      ...pow('Q1', 'K1', ['2', '1'], ['4', '3'], ['6', '5']),
      ...pow('K1', 'F1', ['2', '1'], ['4', '3'], ['6', '5']),
      ...pow('F1', 'M1', ['2', 'U1'], ['4', 'V1'], ['6', 'W1']),
      ...pow('F1', 'K3', ['2', '1'], ['4', '3'], ['6', '5']),
      ['K3.2', 'M1.W2', 'L1'], ['K3.4', 'M1.U2', 'L2'], ['K3.6', 'M1.V2', 'L3'],
      ['M1.U2', 'K2.1', 'L2'], ['M1.V2', 'K2.3', 'L3'], ['M1.W2', 'K2.5', 'L1'],
      ['K2.2', 'K2.4', 'L1'], ['K2.4', 'K2.6', 'L1'],
      ['X1.PE', 'M1.PE', 'PE'], ['Q1.2', 'Q2.1', 'L1'],
      ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.11', 'C'], ['S1.12', 'S2.13', 'C'], ['S2.13', 'K1.13', 'C'],
      ['S2.14', 'K1.14', 'C'], ['K1.14', 'K1.A1', 'C'], ['K1.A1', 'KT1.A1', 'C'], ['KT1.A1', 'KT1.15', 'C'],
      ['KT1.16', 'K3.21', 'C'], ['K3.22', 'K2.A1', 'C'], ['KT1.18', 'K2.21', 'C'], ['K2.22', 'K3.A1', 'C'],
      ['K2.A1', 'H1.X1', 'C'], ['K3.A1', 'H2.X1', 'C'],
      ['K1.A2', 'X1.N', 'N'], ['K2.A2', 'K1.A2', 'N'], ['K3.A2', 'K2.A2', 'N'], ['KT1.A2', 'K3.A2', 'N'], ['H2.X2', 'KT1.A2', 'N'], ['H1.X2', 'H2.X2', 'N'],
    ]),
  };

  const timerLamp = {
    parts: [
      { id: 'X1', type: 'supply', x: 30, y: 20 },
      { id: 'Q1', type: 'mcb1', x: 30, y: 130, props: { rating: 6 } },
      { id: 'S1', type: 'sel2', x: 120, y: 130 }, { id: 'KT1', type: 'timer', x: 230, y: 130, props: { t: 3 } },
      { id: 'H1', type: 'lamp', x: 330, y: 130, props: { color: 'amber' } }, { id: 'H2', type: 'lamp', x: 420, y: 130, props: { color: 'green' } },
    ],
    wires: W([
      ['X1.L1', 'Q1.1', 'L1'], ['Q1.2', 'S1.13', 'C'], ['S1.14', 'KT1.A1', 'C'], ['S1.14', 'KT1.15', 'C'],
      ['KT1.16', 'H1.X1', 'C'], ['KT1.18', 'H2.X1', 'C'],
      ['KT1.A2', 'X1.N', 'N'], ['H1.X2', 'KT1.A2', 'N'], ['H2.X2', 'H1.X2', 'N'],
    ]),
  };


  // Motor power circuit shared by the basic panels: supply, breakers, K1, overload F1 and the motor.
  const motorPower = (extra, kW = 4) => ({
    parts: [
      { id: 'X1', type: 'supply', x: 30, y: 20 },
      { id: 'Q1', type: 'mcb3', x: 30, y: 130, props: { rating: 16 } },
      { id: 'Q2', type: 'mcb1', x: 170, y: 130, props: { rating: 6 } },
      { id: 'K1', type: 'contactor', x: 250, y: 130 },
      { id: 'F1', type: 'overload', x: 250, y: 310, props: kW < 3 ? { Ir: 4.5, min: 4, max: 6 } : { Ir: 8 } }, // Ir at the motor's rated current
      { id: 'M1', type: 'motor3', x: 230, y: 470, props: { kW, load: 70 } },
      ...extra,
    ],
    power: [
      ...pow('X1', 'Q1', ['L1', '1'], ['L2', '3'], ['L3', '5']),
      ...pow('Q1', 'K1', ['2', '1'], ['4', '3'], ['6', '5']),
      ...pow('K1', 'F1', ['2', '1'], ['4', '3'], ['6', '5']),
      ...pow('F1', 'M1', ['2', 'U'], ['4', 'V'], ['6', 'W']),
      ['X1.PE', 'M1.PE', 'PE'], ['Q1.2', 'Q2.1', 'L1'],
    ],
  });
  const panel = (base, ctl) => ({ parts: base.parts, wires: W([...base.power, ...ctl]) });
  const lamps = (x, ...c) => c.map((color, i) => ({ id: 'H' + (i + 1), type: 'lamp', x: x + i * 90, y: 130, props: { color } }));

  // Jog (inching): the motor runs only while S2 is held; no seal-in contact.
  const jog = panel(motorPower([{ id: 'S1', type: 'pbNC', x: 560, y: 130 }, { id: 'S2', type: 'pbNO', x: 650, y: 130 }, ...lamps(740, 'green', 'red')]), [
    ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.11', 'C'], ['S1.12', 'S2.13', 'C'], ['S2.14', 'K1.A1', 'C'], ['K1.A1', 'H1.X1', 'C'],
    ['Q2.2', 'F1.97', 'C'], ['F1.98', 'H2.X1', 'C'],
    ['K1.A2', 'X1.N', 'N'], ['H1.X2', 'K1.A2', 'N'], ['H2.X2', 'H1.X2', 'N'],
  ]);

  // Delayed start: S2 latches relay KA1; KA1 starts on-delay timer KT1; KT1 15-18 starts K1 after t. H3 = waiting.
  const delayStart = panel(motorPower([
    { id: 'KA1', type: 'relay', x: 400, y: 130 }, { id: 'KT1', type: 'timer', x: 480, y: 130, props: { t: 5 } },
    { id: 'S1', type: 'pbNC', x: 570, y: 130 }, { id: 'S2', type: 'pbNO', x: 650, y: 130 },
    ...lamps(730, 'green', 'red', 'amber'),
  ]), [
    ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.11', 'C'], ['S1.12', 'S2.13', 'C'], ['S2.13', 'KA1.11', 'C'],
    ['S2.14', 'KA1.14', 'C'], ['KA1.14', 'KA1.A1', 'C'], ['KA1.A1', 'KT1.A1', 'C'], ['KT1.A1', 'KT1.15', 'C'],
    ['KT1.18', 'K1.A1', 'C'], ['KT1.16', 'H3.X1', 'C'], ['K1.A1', 'H1.X1', 'C'], ['Q2.2', 'F1.97', 'C'], ['F1.98', 'H2.X1', 'C'],
    ['K1.A2', 'X1.N', 'N'], ['KA1.A2', 'K1.A2', 'N'], ['KT1.A2', 'KA1.A2', 'N'], ['H1.X2', 'KT1.A2', 'N'], ['H2.X2', 'H1.X2', 'N'], ['H3.X2', 'H2.X2', 'N'],
  ]);

  // Delayed start and delayed stop: selector S1 -> on-delay KT1 -> off-delay KT2 -> K1.
  const delayStartStop = panel(motorPower([
    { id: 'KT1', type: 'timer', x: 400, y: 130, props: { t: 5 } }, { id: 'KT2', type: 'timerOff', x: 480, y: 130, props: { t: 8 } },
    { id: 'S1', type: 'sel2', x: 580, y: 130 }, ...lamps(680, 'green', 'red'),
  ]), [
    ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.13', 'C'], ['S1.14', 'KT1.A1', 'C'], ['S1.14', 'KT1.15', 'C'],
    ['KT1.18', 'KT2.A1', 'C'], ['F1.96', 'KT2.15', 'C'], ['KT2.18', 'K1.A1', 'C'], ['K1.A1', 'H1.X1', 'C'],
    ['Q2.2', 'F1.97', 'C'], ['F1.98', 'H2.X1', 'C'],
    ['K1.A2', 'X1.N', 'N'], ['KT1.A2', 'K1.A2', 'N'], ['KT2.A2', 'KT1.A2', 'N'], ['H1.X2', 'KT2.A2', 'N'], ['H2.X2', 'H1.X2', 'N'],
  ]);

  // Delayed off: a press on S2 runs the motor at once; it stops t seconds after release. S1 stops it immediately.
  const delayOff = panel(motorPower([
    { id: 'KT1', type: 'timerOff', x: 420, y: 130, props: { t: 6 } },
    { id: 'S1', type: 'pbNC', x: 520, y: 130 }, { id: 'S2', type: 'pbNO', x: 610, y: 130 }, ...lamps(700, 'green', 'red'),
  ]), [
    ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.11', 'C'], ['S1.12', 'S2.13', 'C'], ['S2.14', 'KT1.A1', 'C'], ['S1.12', 'KT1.15', 'C'],
    ['KT1.18', 'K1.A1', 'C'], ['K1.A1', 'H1.X1', 'C'], ['Q2.2', 'F1.97', 'C'], ['F1.98', 'H2.X1', 'C'],
    ['K1.A2', 'X1.N', 'N'], ['KT1.A2', 'K1.A2', 'N'], ['H1.X2', 'KT1.A2', 'N'], ['H2.X2', 'H1.X2', 'N'],
  ]);

  // Relay application: tank filling pump. Auto switch S1 and level switch B1 (actuated = tank full) drive relay KA1;
  // KA1 NO starts the pump contactor, KA1 NC lights "tank full" H3.
  const relayPump = panel(motorPower([
    { id: 'S1', type: 'sel2', x: 400, y: 130 }, { id: 'B1', type: 'float', x: 490, y: 130 }, { id: 'KA1', type: 'relay', x: 600, y: 130 },
    ...lamps(690, 'green', 'red', 'blue'),
  ], 2.2), [
    ['Q2.2', 'F1.95', 'C'], ['F1.96', 'S1.13', 'C'], ['S1.14', 'B1.21', 'C'], ['B1.22', 'KA1.A1', 'C'], ['S1.14', 'KA1.11', 'C'],
    ['KA1.14', 'K1.A1', 'C'], ['KA1.12', 'H3.X1', 'C'], ['K1.A1', 'H1.X1', 'C'], ['Q2.2', 'F1.97', 'C'], ['F1.98', 'H2.X1', 'C'],
    ['K1.A2', 'X1.N', 'N'], ['KA1.A2', 'K1.A2', 'N'], ['H1.X2', 'KA1.A2', 'N'], ['H2.X2', 'H1.X2', 'N'], ['H3.X2', 'H2.X2', 'N'],
  ]);

  // The same DOL panel with the control circuit joined by net labels instead of wires (Proteus-style):
  // every control node becomes a numbered label (the first terminal "out", the others "in"),
  // and the neutral returns use the power label N, which joins the supply's N with no wire.
  function labelled(src) {
    const d = JSON.parse(JSON.stringify(src)), ctl = d.wires.filter(w => w.c === COL.C || w.c === COL.N);
    d.wires = d.wires.filter(w => !ctl.includes(w));
    const par = {}, f = x => (par[x] && par[x] !== x ? (par[x] = f(par[x])) : x);
    ctl.forEach(w => { const a = f(w.a), b = f(w.b); if (a !== b) par[a] = b; });
    const groups = {};
    ctl.forEach(w => [w.a, w.b].forEach(t => (groups[f(t)] ||= new Set()).add(t)));
    d.labels = {}; let n = 0;
    for (const ids of Object.values(groups)) {
      const isN = [...ids].some(t => t === 'X1.N'), name = isN ? 'N' : String(++n);
      [...ids].filter(t => t !== 'X1.N').forEach((t, i) => (d.labels[t] = { name, type: isN ? 'power' : i ? 'in' : 'out' }));
    }
    return d;
  }

  window.PANEL_EXAMPLES = {
    'تشغيل مباشر DOL': dol,
    'تشغيل مباشر بالتسميات (بدون أسلاك تحكم)': labelled(dol),
    'عكس حركة مع تعشيق': fwdRev,
    'نجمة / دلتا بمؤقت': starDelta,
    'مؤقت مع لمبتين': timerLamp,
    'تشغيل لحظي (Jog)': jog,
    'تأخير التشغيل بمؤقت': delayStart,
    'تأخير التشغيل والإيقاف': delayStartStop,
    'تأخير الإطفاء': delayOff,
    'مضخة بعوامة وريلاي': relayPump,
  };
  if (typeof module !== 'undefined') module.exports = window.PANEL_EXAMPLES;
})();
