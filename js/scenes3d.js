/* The 14 3D PLC training scenes.
   Each scene: inputs [[addr,label,kind push|switch|sensor]], outputs [[addr,label]], example (Ladder program),
   init() -> state, step(st, dt, mem) physics + sensors (no three.js, so tests can run it in Node),
   check(st, mem) -> does the example work, drive?(st, mem, t) test inputs,
   controls? [{label, act|toggle|range}], cam [pos, target], build(K, st) -> view, draw(K, view, st, mem, dt). */
(function () {
  const L = (typeof Ladder !== 'undefined' ? Ladder : require('./ladder.js'));
  const { NO, NC, rung: R } = L;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const on = (m, a) => !!m.bits[a];
  const SS = R([[NO('I0.0'), NO('M0.0')], NC('I0.1')], 'coil', 'M0.0');
  const SS_IO = [['I0.0', 'تشغيل', 'push'], ['I0.1', 'إيقاف', 'push']];
  const BELT = 0.8;

  // Keep one mesh per simulated item (boxes, bottles...).
  function sync(K, v, list, make, place) {
    v.items = v.items || new Map();
    for (const it of list) { let o = v.items.get(it); if (!o) { o = make(it); K.root.add(o.g || o); v.items.set(it, o); } place(o, it); }
    for (const [it, o] of v.items) if (!list.includes(it)) { K.root.remove(o.g || o); v.items.delete(it); }
  }

  const S = [];

  /* 1. I/O trainer */
  S.push({
    id: 'io', name: 'المداخل والمخارج',
    task: 'لوحة تدريب: 8 مفاتيح و8 لمبات. الحل الجاهز يشرح الأساسيات: نقل مباشر، AND، OR، NOT، مؤقت 3 ث، إمساك ذاتي، عداد إلى 3، ولمبة وامضة.',
    inputs: Array.from({ length: 8 }, (_, i) => ['I0.' + i, 'مفتاح ' + (i + 1), 'switch']),
    outputs: Array.from({ length: 8 }, (_, i) => ['Q0.' + i, 'لمبة ' + (i + 1)]),
    example: [
      R([NO('I0.0')], 'coil', 'Q0.0'),
      R([NO('I0.0'), NO('I0.1')], 'coil', 'Q0.1'),
      R([[NO('I0.0'), NO('I0.1')]], 'coil', 'Q0.2'),
      R([NC('I0.2')], 'coil', 'Q0.3'),
      R([NO('I0.3')], 'ton', 'T1', 3), R([NO('T1')], 'coil', 'Q0.4'),
      R([[NO('I0.4'), NO('Q0.5')], NC('I0.5')], 'coil', 'Q0.5'),
      R([NO('I0.6')], 'ctu', 'C1', 3), R([NO('I0.7')], 'reset', 'C1'), R([NO('C1')], 'coil', 'Q0.6'),
      R([NO('Q0.5'), NC('T3')], 'ton', 'T2', 0.5), R([NO('T2')], 'ton', 'T3', 0.5), R([NO('Q0.5'), NC('T2')], 'coil', 'Q0.7'),
    ],
    init: () => ({}), step() {},
    drive: (st, m, t) => { m.bits['I0.0'] = true; m.bits['I0.1'] = t > 1; m.bits['I0.3'] = true; m.bits['I0.4'] = t < 0.5; },
    check: (st, m) => on(m, 'Q0.0') && on(m, 'Q0.1') && on(m, 'Q0.2') && on(m, 'Q0.3') && on(m, 'Q0.4') && on(m, 'Q0.5'),
    cam: [[0, 1.6, 4.2], [0, 1.25, 0]],
    build(K) {
      const v = { lamps: [], levers: [] };
      K.add(K.box(3.6, 1.9, 0.08, K.M.dark), 0, 1.3, 0);
      K.add(K.box(0.1, 1.3, 0.1, K.M.alu), -1.6, 0.4, 0.1); K.add(K.box(0.1, 1.3, 0.1, K.M.alu), 1.6, 0.4, 0.1);
      for (let i = 0; i < 8; i++) {
        const x = -1.4 + i * 0.4, l = K.lamp(i % 2 ? 0x22c55e : 0xef4444, 0.08); l.g.rotation.x = Math.PI / 2;
        K.add(l.g, x, 1.85, 0.08); v.lamps.push(l);
        K.add(K.sign('Q0.' + i, 0.3, 0.12), x, 2.05, 0.05); K.add(K.sign('I0.' + i, 0.3, 0.12), x, 0.55, 0.05);
        K.add(K.box(0.14, 0.2, 0.06, K.M.steel), x, 0.8, 0.06);
        const lev = new THREE.Group(); lev.add(K.at(K.box(0.04, 0.16, 0.04, K.M.white), 0, 0.08, 0)); K.add(lev, x, 0.8, 0.1); v.levers.push(lev); // pivot at the base
      }
      return v;
    },
    draw(K, v, st, m) { for (let i = 0; i < 8; i++) { v.lamps[i].set(on(m, 'Q0.' + i)); v.levers[i].rotation.x = on(m, 'I0.' + i) ? -0.6 : 0.6; } },
  });

  /* 2. Traffic light */
  S.push({
    id: 'traffic', name: 'إشارة مرور',
    task: 'تشغيل: أحمر 5 ث ← أخضر 5 ث ← أصفر 2 ث وتتكرر. الإيقاف يطفئ الكل. السيارة تقف عند الخط مع الأحمر والأصفر.',
    inputs: SS_IO, outputs: [['Q0.0', 'أحمر'], ['Q0.1', 'أصفر'], ['Q0.2', 'أخضر']],
    example: [SS, R([NO('M0.0'), NC('T3')], 'ton', 'T1', 5), R([NO('T1')], 'ton', 'T2', 5), R([NO('T2')], 'ton', 'T3', 2),
      R([NO('M0.0'), NC('T1')], 'coil', 'Q0.0'), R([NO('T1'), NC('T2')], 'coil', 'Q0.2'), R([NO('T2')], 'coil', 'Q0.1')],
    init: () => ({ x: -9, seen: {} }),
    step(st, dt, m) {
      ['Q0.0', 'Q0.1', 'Q0.2'].forEach(a => on(m, a) && (st.seen[a] = 1));
      const go = on(m, 'Q0.2') || !(on(m, 'Q0.0') || on(m, 'Q0.1')), front = st.x + 1.1, nx = st.x + 4 * dt;
      if (!(!go && front <= -0.4 && nx + 1.1 > -0.4)) st.x = nx;
      if (st.x > 11) st.x = -11;
    },
    check: st => st.seen['Q0.0'] && st.seen['Q0.1'] && st.seen['Q0.2'],
    cam: [[-4, 4, 8], [0, 1, 0]],
    build(K) {
      K.add(K.box(26, 0.02, 4.4, K.M.road), 0, 0.01, 0);
      for (let x = -12; x < 12; x += 2) K.add(K.box(1, 0.021, 0.1, K.M.white), x, 0.012, 0);
      K.add(K.box(0.2, 0.022, 2, K.M.white), -0.3, 0.013, -1.1);
      K.add(K.cyl(0.08, 3.2, K.M.grey), 0.4, 1.6, -2.5);
      K.add(K.box(0.3, 1.0, 0.36, K.M.dark), 0.4, 3.2, -2.5);
      const v = { L: [0xef4444, 0xf59e0b, 0x22c55e].map((c, i) => { const l = K.lamp(c, 0.12); l.g.rotation.z = Math.PI / 2; K.add(l.g, 0.24, 3.5 - i * 0.3, -2.5); return l; }) };
      const car = new THREE.Group();
      car.add(K.at(K.box(2.2, 0.6, 1.1, K.std(0x2563eb, { metalness: 0.5, roughness: 0.3 })), 0, 0.55, 0), K.at(K.box(1.2, 0.45, 1.0, K.M.glass), -0.1, 1.05, 0));
      for (const [x, z] of [[-0.7, 0.55], [0.7, 0.55], [-0.7, -0.55], [0.7, -0.55]]) { const w = K.at(K.cyl(0.25, 0.18, K.M.dark), x, 0.25, z); w.rotation.x = Math.PI / 2; car.add(w); }
      v.car = K.add(car, 0, 0, -1.1);
      return v;
    },
    draw(K, v, st, m) { ['Q0.0', 'Q0.1', 'Q0.2'].forEach((a, i) => v.L[i].set(on(m, a))); v.car.position.x = st.x; },
  });

  /* 3. Conveyor */
  S.push({
    id: 'conveyor', name: 'السير الناقل',
    task: 'شغّل السير بزر التشغيل وأوقفه بزر الإيقاف. عندما تصل العبوة إلى حساس النهاية يتوقف السير حتى يأخذها العامل، ثم يكمل.',
    inputs: [...SS_IO, ['I0.2', 'حساس نهاية السير', 'sensor']], outputs: [['Q0.0', 'محرك السير'], ['Q0.1', 'لمبة تشغيل']],
    controls: [{ label: 'خذ العبوة من النهاية', act: st => (st.take = true) }, { label: 'عامل تلقائي', toggle: 'auto' }],
    example: [SS, R([NO('M0.0'), NC('I0.2')], 'coil', 'Q0.0'), R([NO('M0.0')], 'coil', 'Q0.1')],
    init: () => ({ boxes: [], auto: true, wait: 0, done: 0, feed: 9, roll: 0 }),
    step(st, dt, m) {
      const run = on(m, 'Q0.0'); st.roll = run ? 0.8 * dt : 0;
      if (run) {
        st.boxes.sort((a, b) => b.x - a.x);
        st.boxes.forEach((b, i) => { const lim = i ? st.boxes[i - 1].x - 0.6 : 2.7; b.x = Math.min(b.x + 0.8 * dt, lim); });
        st.feed += dt; if (st.feed > 2 && !st.boxes.some(b => b.x < -2.2)) { st.boxes.push({ x: -2.8 }); st.feed = 0; }
      }
      const at = st.boxes.find(b => b.x > 2.4);
      m.bits['I0.2'] = !!at;
      if (at && st.auto) st.wait += dt;
      if (at && (st.take || st.wait > 2)) { st.boxes = st.boxes.filter(b => b !== at); st.done++; st.wait = 0; }
      st.take = false;
    },
    check: st => st.done >= 5,
    cam: [[2, 3.5, 6], [0, 0.8, 0]],
    build(K) {
      const v = { c: K.conveyor(6) }; K.add(v.c.g);
      K.add(K.box(0.06, 0.4, 0.9, K.M.yellow), 3.05, BELT + 0.2, 0);
      v.s = K.sensor(1.1, BELT + 0.2); K.add(v.s.g, 2.5, 0, 0);
      v.l = K.lamp(0x22c55e); K.add(v.l.g, -3.2, 1.2, -0.7); K.add(K.box(0.3, 1.1, 0.3, K.M.dark), -3.2, 0.55, -0.7);
      return v;
    },
    draw(K, v, st, m) {
      v.c.roll(st.roll); v.s.set(on(m, 'I0.2')); v.l.set(on(m, 'Q0.1'));
      sync(K, v, st.boxes, () => K.carton(), (o, b) => o.position.set(b.x, BELT + 0.25, 0));
    },
  });

  /* 4. Cylinder trainer */
  S.push({
    id: 'cylinder', name: 'مدرب الأسطوانة',
    task: 'أسطوانة مزدوجة الفعل وصمام 5/2 بملفين: Y1 يمدد وY2 يسحب. عند التشغيل تتردد الأسطوانة بين حساسي a0 و a1، والعداد C1 يعد الأشواط.',
    inputs: [...SS_IO, ['I0.2', 'حساس البداية a0', 'sensor'], ['I0.3', 'حساس النهاية a1', 'sensor']],
    outputs: [['Q0.0', 'ملف Y1 تمديد'], ['Q0.1', 'ملف Y2 سحب'], ['Q0.2', 'لمبة تشغيل']],
    example: [SS, R([NO('M0.0'), NO('I0.2')], 'coil', 'Q0.0'), R([NO('I0.3')], 'coil', 'Q0.1'), R([NO('I0.3')], 'ctu', 'C1', 999), R([NO('M0.0')], 'coil', 'Q0.2')],
    init: () => ({ pos: 0, spool: 0, cyc: 0, was: false }),
    step(st, dt, m) {
      const y1 = on(m, 'Q0.0'), y2 = on(m, 'Q0.1');
      if (y1 && !y2) st.spool = 1; if (y2 && !y1) st.spool = 0;
      st.pos = clamp(st.pos + (st.spool ? 1 : -1) * 0.8 * dt, 0, 1);
      const a1 = st.pos >= 0.99; if (a1 && !st.was) st.cyc++; st.was = a1;
      m.bits['I0.2'] = st.pos <= 0.01; m.bits['I0.3'] = a1;
    },
    check: st => st.cyc >= 8,
    cam: [[0.5, 2.4, 3], [0.3, 1, 0]],
    build(K) {
      K.add(K.box(3, 0.06, 1.2, K.M.alu), 0.3, 0.8, 0); K.add(K.box(2.9, 0.8, 1.1, K.M.dark), 0.3, 0.4, 0);
      const v = { c: K.cylinder(0.8, 0.06) }; K.add(v.c.g, -0.9, 1.0, 0);
      v.c.head.add(K.box(0.05, 0.22, 0.22, K.M.orange));
      v.a0 = K.lamp(0xfacc15, 0.04); K.add(v.a0.g, 0.1, 1.15, 0.12); v.a1 = K.lamp(0xfacc15, 0.04); K.add(v.a1.g, 0.9, 1.15, 0.12);
      K.add(K.box(0.3, 0.12, 0.2, K.M.motor), -0.7, 0.9, 0.4);
      v.y1 = K.lamp(0xf59e0b, 0.05); v.y1.g.rotation.z = Math.PI / 2; K.add(v.y1.g, -0.9, 0.9, 0.4);
      v.y2 = K.lamp(0xf59e0b, 0.05); v.y2.g.rotation.z = Math.PI / 2; K.add(v.y2.g, -0.5, 0.9, 0.4);
      return v;
    },
    draw(K, v, st, m) { v.c.set(st.pos); v.a0.set(on(m, 'I0.2')); v.a1.set(on(m, 'I0.3')); v.y1.set(on(m, 'Q0.0')); v.y2.set(on(m, 'Q0.1')); },
  });

  /* 5. Sorting by height */
  S.push({
    id: 'sort', name: 'فرز حسب الارتفاع',
    task: 'حساس عالٍ يكشف العبوات العالية فقط. عند كشف عبوة عالية يتوقف السير ويدفعها الدافع إلى صندوق المرفوضات، والقصيرة تكمل إلى النهاية. C1 يعد المرفوضات.',
    inputs: [...SS_IO, ['I0.2', 'حساس العبوة العالية', 'sensor'], ['I0.3', 'الدافع ممدود', 'sensor']],
    outputs: [['Q0.0', 'محرك السير'], ['Q0.1', 'أسطوانة الدافع'], ['Q0.2', 'لمبة تشغيل']],
    example: [SS, R([NO('M0.0'), NC('Q0.1')], 'coil', 'Q0.0'), R([NO('M0.0')], 'coil', 'Q0.2'),
      R([NO('M0.0'), NO('I0.2')], 'set', 'Q0.1'), R([NO('I0.3')], 'reset', 'Q0.1'), R([NO('I0.3')], 'ctu', 'C1', 999)],
    init: () => ({ boxes: [], ext: 0, feed: 9, ok: 0, rej: 0, err: 0, roll: 0 }),
    step(st, dt, m) {
      const run = on(m, 'Q0.0'); st.roll = run ? 0.8 * dt : 0;
      st.ext = clamp(st.ext + (on(m, 'Q0.1') ? 1.6 : -1.6) * dt, 0, 1);
      const front = -0.65 + st.ext * 1.3;
      if (run) { st.feed += dt; if (st.feed > 2.2 && !st.boxes.some(b => b.x < -3.2)) { st.boxes.push({ x: -3.8, z: 0, tall: Math.random() < 0.4 }); st.feed = 0; } }
      for (const b of st.boxes) {
        if (run && !b.pushed) b.x += 0.8 * dt;
        if (Math.abs(b.x) < 0.65 && front > b.z - 0.25) { b.z = front + 0.25; b.pushed = b.z > 0.45; }
      }
      st.boxes = st.boxes.filter(b => {
        if (b.z > 0.85) { b.tall ? st.rej++ : st.err++; return false; } // full stroke leaves z = 0.90: off the belt, into the bin
        if (b.x > 4) { b.tall ? st.err++ : st.ok++; return false; }
        return true;
      });
      m.bits['I0.2'] = st.boxes.some(b => b.tall && !b.pushed && Math.abs(b.x) < 0.15);
      m.bits['I0.3'] = st.ext >= 0.98;
    },
    check: st => st.ok >= 3 && st.rej >= 2 && st.err === 0,
    cam: [[2, 5, 7], [0, 0.8, 0.4]],
    build(K) {
      const v = { c: K.conveyor(8) }; K.add(v.c.g);
      v.s = K.sensor(1.1, BELT + 0.7); K.add(v.s.g, 0, 0, 0);
      v.p = K.cylinder(1.3, 0.07); v.p.g.rotation.y = -Math.PI / 2; K.add(v.p.g, 0, BELT + 0.18, -2.15);
      v.p.head.add(K.box(0.04, 0.3, 0.8, K.M.orange));
      K.add(K.box(0.12, BELT + 0.1, 0.12, K.M.dark), 0, (BELT + 0.1) / 2, -1.5);
      const bin = (x, z, c) => { const m = K.std(c); K.add(K.box(1.2, 0.05, 1.0, K.M.dark), x, 0.03, z); for (const s of [-1, 1]) { K.add(K.box(1.2, 0.5, 0.04, m), x, 0.25, z + s * 0.5); K.add(K.box(0.04, 0.5, 1.0, m), x + s * 0.6, 0.25, z); } };
      bin(0, 1.6, 0x7f1d1d); bin(4.8, 0, 0x14532d);
      return v;
    },
    draw(K, v, st, m) {
      v.c.roll(st.roll); v.s.set(on(m, 'I0.2')); v.p.set(st.ext);
      sync(K, v, st.boxes, b => K.carton(0.5, b.tall ? 0.9 : 0.5, 0.5, b.tall), (o, b) => o.position.set(b.x, (b.z > 0.45 ? 0.05 : BELT) + (b.tall ? 0.45 : 0.25), b.z));
    },
  });

  /* 6. Tank process */
  S.push({
    id: 'tank', name: 'عملية الخزان',
    task: 'دفعات متكررة: املأ الخزان بالمضخة حتى الحساس العلوي، شغّل الخلاط 5 ث، ثم افتح صمام التصريف حتى الحساس السفلي وكرر.',
    inputs: [...SS_IO, ['I0.2', 'حساس المستوى المنخفض', 'sensor'], ['I0.3', 'حساس المستوى العالي', 'sensor']],
    outputs: [['Q0.0', 'مضخة التعبئة'], ['Q0.1', 'صمام التصريف'], ['Q0.2', 'محرك الخلاط']],
    example: [SS,
      R([NO('M0.0'), NC('I0.2'), NC('M0.2'), NC('M0.3')], 'set', 'M0.1'), R([NO('M0.1'), NO('I0.3')], 'set', 'M0.2'), R([NO('M0.2')], 'reset', 'M0.1'),
      R([NO('M0.2'), NO('M0.0')], 'ton', 'T1', 5), R([NO('T1')], 'set', 'M0.3'), R([NO('M0.3')], 'reset', 'M0.2'), R([NO('M0.3'), NC('I0.2')], 'reset', 'M0.3'),
      R([NO('M0.1'), NO('M0.0')], 'coil', 'Q0.0'), R([NO('M0.2'), NO('M0.0')], 'coil', 'Q0.2'), R([NO('M0.3'), NO('M0.0')], 'coil', 'Q0.1')],
    init: () => ({ L: 5, ang: 0, batches: 0, was: false }),
    step(st, dt, m) {
      st.L = clamp(st.L + ((on(m, 'Q0.0') ? 9 : 0) - (on(m, 'Q0.1') ? 7 : 0)) * dt, 0, 100);
      if (on(m, 'Q0.2')) st.ang += dt * 8;
      if (st.was && !on(m, 'Q0.1')) st.batches++; st.was = on(m, 'Q0.1');
      m.bits['I0.2'] = st.L >= 20; m.bits['I0.3'] = st.L >= 80;
    },
    check: st => st.batches >= 2,
    cam: [[3, 3.5, 5], [0, 1.4, 0]],
    build(K) {
      const v = { t: K.tank(0.8, 2.2) }; K.add(v.t.g, 0, 0.5, 0);
      v.pump = K.pump(); K.add(v.pump.g, -2.4, 0, 0);
      v.pin = K.pipe([[-2.1, 0.25, 0], [-1.4, 0.25, 0], [-1.4, 3.0, 0], [-0.4, 3.0, 0], [-0.4, 2.75, 0]]); K.add(v.pin.g);
      v.pout = K.pipe([[0, 0.3, 0], [0, 0.15, 0], [1.6, 0.15, 0], [2.6, 0.15, 0]]); K.add(v.pout.g);
      v.valve = K.valve(); K.add(v.valve.g, 1.6, 0.15, 0);
      K.add(K.box(0.3, 0.3, 0.3, K.M.motor), 0, 2.9, 0); K.add(K.cyl(0.03, 2.1, K.M.steel), 0, 1.75, 0);
      v.blade = K.add(K.box(0.9, 0.05, 0.12, K.M.steel), 0, 0.9, 0);
      v.sh = K.lamp(0xfacc15, 0.05); v.sh.g.rotation.z = Math.PI / 2; K.add(v.sh.g, 0.85, 0.5 + 0.8 * 2.2, 0);
      v.sl = K.lamp(0xfacc15, 0.05); v.sl.g.rotation.z = Math.PI / 2; K.add(v.sl.g, 0.85, 0.5 + 0.2 * 2.2, 0);
      return v;
    },
    draw(K, v, st, m, dt) {
      v.t.set(st.L / 100); v.pump.set(on(m, 'Q0.0'), dt); v.pin.set(on(m, 'Q0.0')); v.pout.set(on(m, 'Q0.1') && st.L > 0);
      v.valve.set(on(m, 'Q0.1')); v.blade.rotation.y = st.ang; v.sh.set(on(m, 'I0.3')); v.sl.set(on(m, 'I0.2'));
    },
  });

  /* 7. Warehouse gate */
  S.push({
    id: 'gate', name: 'بوابة مستودع',
    task: 'فتح حتى حساس الفتح، غلق حتى حساس الغلق، وإيقاف بأي لحظة. لا يعمل الاتجاهان معاً، والخلية الضوئية تمنع الغلق عند وجود عائق، واللمبة تومض أثناء الحركة.',
    inputs: [['I0.0', 'فتح', 'push'], ['I0.1', 'غلق', 'push'], ['I0.2', 'إيقاف', 'push'], ['I0.3', 'حساس نهاية الفتح', 'sensor'], ['I0.4', 'حساس نهاية الغلق', 'sensor'], ['I0.5', 'خلية ضوئية', 'sensor']],
    outputs: [['Q0.0', 'محرك فتح'], ['Q0.1', 'محرك غلق'], ['Q0.2', 'لمبة تحذير']],
    controls: [{ label: '🚗 وضع/إزالة عائق', toggle: 'obst' }],
    example: [
      R([[NO('I0.0'), NO('Q0.0')], NC('I0.2'), NC('I0.3'), NC('Q0.1')], 'coil', 'Q0.0'),
      R([[NO('I0.1'), NO('Q0.1')], NC('I0.2'), NC('I0.4'), NC('Q0.0'), NC('I0.5')], 'coil', 'Q0.1'),
      R([[NO('Q0.0'), NO('Q0.1')]], 'coil', 'Q0.2')],
    init: () => ({ pos: 0, obst: false, t: 0, opened: false }),
    step(st, dt, m) {
      const o = on(m, 'Q0.0'), c = on(m, 'Q0.1'); st.t += dt;
      if (o && !c) st.pos += 0.18 * dt;
      if (c && !o && !(st.obst && st.pos < 0.45)) st.pos -= 0.18 * dt;
      st.pos = clamp(st.pos, 0, 1); if (st.pos >= 0.999) st.opened = true;
      m.bits['I0.3'] = st.pos >= 0.999; m.bits['I0.4'] = st.pos <= 0.001; m.bits['I0.5'] = st.obst;
    },
    drive: (st, m, t) => { m.bits['I0.0'] = t < 0.3; m.bits['I0.1'] = t > 12 && t < 12.3; },
    check: st => st.opened && st.pos <= 0.001,
    cam: [[0, 3, 8], [0, 1.2, 0]],
    build(K) {
      K.add(K.box(3, 3, 0.4, K.M.wall), -3.5, 1.5, 0); K.add(K.box(4.6, 3, 0.4, K.M.wall), 4.3, 1.5, 0); K.add(K.box(4, 0.6, 0.4, K.M.wall), 0, 2.7, 0);
      K.add(K.box(9, 0.05, 0.1, K.M.steel), 2, 0.03, 0.35);
      const gate = new THREE.Group();
      gate.add(K.at(K.box(4, 0.08, 0.06, K.M.yellow), 0, 0.15, 0), K.at(K.box(4, 0.08, 0.06, K.M.yellow), 0, 2.2, 0));
      for (let x = -1.9; x <= 1.9; x += 0.3) gate.add(K.at(K.box(0.05, 2.1, 0.05, K.M.steel), x, 1.17, 0));
      const v = { gate: K.add(gate, 0, 0, 0.35) };
      v.l = K.lamp(0xf59e0b, 0.1); K.add(v.l.g, -2.2, 3.15, 0.3);
      v.s = K.sensor(1.6, 0.6); K.add(v.s.g, 0, 0, 1.4); v.s.g.rotation.y = Math.PI / 2; v.s.g.position.x = 0;
      const car = new THREE.Group(); car.add(K.at(K.box(1.1, 0.6, 2.2, K.std(0xdc2626, { metalness: 0.5, roughness: 0.3 })), 0, 0.55, 0), K.at(K.box(1.0, 0.45, 1.2, K.M.glass), 0, 1.05, 0));
      v.car = K.add(car, 0, 0, 1.6);
      return v;
    },
    draw(K, v, st, m) { v.gate.position.x = st.pos * 4.2; v.car.visible = st.obst; v.s.set(st.obst); v.l.set(on(m, 'Q0.2') && Math.floor(st.t * 3) % 2 === 0); },
  });

  /* 8. Filling line */
  S.push({
    id: 'filling', name: 'خط تعبئة العبوات',
    task: 'تتحرك الزجاجات على السير. عندما تصل زجاجة فارغة تحت رأس التعبئة يتوقف السير ويفتح الصمام، وعند امتلائها يغلق الصمام ويكمل السير. C1 يعد الزجاجات المعبأة.',
    inputs: [...SS_IO, ['I0.2', 'حساس وجود زجاجة', 'sensor'], ['I0.3', 'حساس الامتلاء', 'sensor']],
    outputs: [['Q0.0', 'محرك السير'], ['Q0.1', 'صمام التعبئة'], ['Q0.2', 'لمبة تشغيل']],
    example: [SS, R([NO('M0.0'), NC('Q0.1')], 'coil', 'Q0.0'),
      R([NO('M0.0'), NO('I0.2'), NC('I0.3')], 'set', 'Q0.1'), R([[NO('I0.3'), NC('M0.0')]], 'reset', 'Q0.1'),
      R([NO('I0.3')], 'ctu', 'C1', 999), R([NO('M0.0')], 'coil', 'Q0.2')],
    init: () => ({ bottles: [], ok: 0, bad: 0, spill: 0, roll: 0 }),
    step(st, dt, m) {
      const run = on(m, 'Q0.0'); st.roll = run ? 0.5 * dt : 0;
      if (run) { st.bottles.forEach(b => (b.x += 0.5 * dt)); if (!st.bottles.some(b => b.x < -2.6)) st.bottles.push({ x: -3.2, f: 0 }); }
      const under = st.bottles.find(b => Math.abs(b.x) < 0.06);
      if (on(m, 'Q0.1')) { if (under) under.f = Math.min(1.05, under.f + 0.45 * dt); else st.spill += dt; }
      st.bottles = st.bottles.filter(b => { if (b.x > 3.4) { b.f >= 0.95 ? st.ok++ : st.bad++; return false; } return true; });
      m.bits['I0.2'] = !!under; m.bits['I0.3'] = !!under && under.f >= 1;
    },
    check: st => st.ok >= 5 && st.bad === 0 && st.spill === 0,
    cam: [[1, 2.4, 3.6], [0, 1, 0]],
    build(K) {
      const v = { c: K.conveyor(7, 0.8, 0.4) }; K.add(v.c.g);
      for (const x of [-0.5, 0.5]) K.add(K.box(0.08, 1.6, 0.08, K.M.alu), x, 0.8, -0.45);
      K.add(K.box(1.1, 0.08, 0.6, K.M.alu), 0, 1.62, -0.2);
      v.t = K.tank(0.25, 0.5, 0xe11d48); K.add(v.t.g, 0, 1.72, -0.2); v.t.set(0.8);
      v.noz = K.add(K.cyl(0.03, 0.3, K.M.steel), 0, 1.45, 0);
      v.flow = K.add(K.cyl(0.012, 0.3, K.std(0xe11d48, { transparent: true, opacity: 0.8 })), 0, 1.2, 0);
      v.s = K.sensor(0.5, BELT + 0.1); K.add(v.s.g, 0, 0, 0);
      return v;
    },
    draw(K, v, st, m) {
      v.c.roll(st.roll); v.s.set(on(m, 'I0.2')); v.flow.visible = on(m, 'Q0.1');
      sync(K, v, st.bottles, () => K.bottle(), (o, b) => { o.g.position.set(b.x, BELT, 0); o.set(b.f); });
    },
  });

  /* 9. 6-pack packing line */
  S.push({
    id: 'sixpack', name: 'خط تغليف 6 قطع',
    task: 'العلب تسقط من السير الأول في كرتونة على السير الثاني. C1 يعد 6 علب، ثم يتوقف السير الأول ويخرج السير الثاني الكرتونة الممتلئة حتى تصل كرتونة فارغة إلى مكانها.',
    inputs: [...SS_IO, ['I0.2', 'حساس سقوط علبة', 'sensor'], ['I0.3', 'حساس وجود كرتونة', 'sensor']],
    outputs: [['Q0.0', 'سير العلب'], ['Q0.1', 'سير الكراتين']],
    example: [SS, R([NO('M0.0'), NO('I0.3'), NC('C1')], 'coil', 'Q0.0'), R([NO('I0.2')], 'ctu', 'C1', 6),
      R([NO('M0.0'), [NO('C1'), NC('I0.3')]], 'coil', 'Q0.1'), R([NO('C1'), NC('I0.3')], 'reset', 'C1')],
    init: () => ({ cans: [], cartons: [], pulse: 0, ok: 0, bad: 0, floor: 0, r1: 0, r2: 0 }),
    step(st, dt, m) {
      const c1 = on(m, 'Q0.0'), c2 = on(m, 'Q0.1');
      st.r1 = c1 ? 0.6 * dt : 0; st.r2 = c2 ? 0.6 * dt : 0;
      if (c1) { st.cans.forEach(c => { if (!c.fall) c.x += 0.6 * dt; }); if (!st.cans.some(c => c.x < -4.0)) st.cans.push({ x: -4.4, fall: 0 }); }
      if (c2) st.cartons.forEach(k => (k.z += 0.6 * dt));
      if (!st.cartons.some(k => k.z < -1.8)) st.cartons.push({ z: -3, n: 0 });
      const here = st.cartons.find(k => Math.abs(k.z) < 0.12);
      st.pulse = Math.max(0, st.pulse - dt);
      st.cans = st.cans.filter(c => {
        if (c.x >= -0.2 && !c.fall) c.fall = 0.001;
        if (!c.fall) return true;
        c.fall += dt;
        if (c.fall < 0.3) return true;
        if (here && here.n < 6) { here.n++; st.pulse = 0.15; } else st.floor++;
        return false;
      });
      st.cartons = st.cartons.filter(k => { if (k.z > 3) { k.n === 6 ? st.ok++ : st.bad++; return false; } return true; });
      m.bits['I0.2'] = st.pulse > 0; m.bits['I0.3'] = !!here;
    },
    check: st => st.ok >= 2 && st.bad === 0 && st.floor === 0,
    cam: [[-2, 3.2, 4], [-0.5, 0.7, 0]],
    build(K) {
      const v = { c1: K.conveyor(4.3, 0.9, 0.35), c2: K.conveyor(6, 0.5, 0.6) };
      K.add(v.c1.g, -2.35, 0, 0); v.c2.g.rotation.y = -Math.PI / 2; K.add(v.c2.g, 0.25, 0, 0);
      v.s = K.sensor(0.5, 0.6); v.s.g.rotation.y = Math.PI / 2; K.add(v.s.g, 0.25, 0, 0);
      return v;
    },
    draw(K, v, st, m) {
      v.c1.roll(st.r1); v.c2.roll(st.r2); v.s.set(on(m, 'I0.3'));
      const canM = v.canM || (v.canM = K.std(0xdc2626, { metalness: 0.6, roughness: 0.3 }));
      sync(K, v, st.cans, () => K.cyl(0.06, 0.18, canM), (o, c) => { const k = Math.min(1, c.fall / 0.3); o.position.set(c.fall ? -0.2 + 0.45 * k : c.x, c.fall ? 0.99 - 0.35 * k * k : 0.99, 0); });
      v.cart = v.cart || new Map();
      for (const k of st.cartons) {
        let o = v.cart.get(k);
        if (!o) {
          o = { g: new THREE.Group(), cans: [] };
          o.g.add(K.at(K.box(0.3, 0.02, 0.45, K.M.carton), 0, 0.01, 0));
          for (const s of [-1, 1]) { o.g.add(K.at(K.box(0.3, 0.16, 0.01, K.M.carton), 0, 0.08, s * 0.225), K.at(K.box(0.01, 0.16, 0.45, K.M.carton), s * 0.15, 0.08, 0)); }
          for (let i = 0; i < 6; i++) { const c = K.at(K.cyl(0.06, 0.18, canM), (i % 2 - 0.5) * 0.14, 0.11, (Math.floor(i / 2) - 1) * 0.14); c.visible = false; o.g.add(c); o.cans.push(c); }
          K.root.add(o.g); v.cart.set(k, o);
        }
        o.g.position.set(0.25, 0.5, k.z); o.cans.forEach((c, i) => (c.visible = i < k.n));
      }
      for (const [k, o] of v.cart) if (!st.cartons.includes(k)) { K.root.remove(o.g); v.cart.delete(k); }
    },
  });

  /* 10. Batch mixing */
  const mixColor = (a, b) => { const t = a + b ? b / (a + b) : 0, ca = [250, 204, 21], cb = [59, 130, 246]; return ca.map((x, i) => Math.round(x + (cb[i] - x) * t)).reduce((s, x) => s * 256 + x, 0); };
  S.push({
    id: 'mixing', name: 'خلط دفعات',
    task: 'املأ المادة A حتى منتصف الخزان، ثم المادة B حتى المستوى العالي، اخلط 5 ث، ثم صرّف حتى المستوى المنخفض وكرر. C1 يعد الدفعات.',
    inputs: [...SS_IO, ['I0.2', 'مستوى منخفض 10%', 'sensor'], ['I0.3', 'مستوى متوسط 50%', 'sensor'], ['I0.4', 'مستوى عالٍ 90%', 'sensor']],
    outputs: [['Q0.0', 'صمام المادة A'], ['Q0.1', 'صمام المادة B'], ['Q0.2', 'الخلاط'], ['Q0.3', 'صمام التصريف']],
    example: [SS,
      R([NO('M0.0'), NC('I0.2'), NC('M0.2'), NC('M0.3'), NC('M0.4')], 'set', 'M0.1'),
      R([NO('M0.1'), NO('I0.3')], 'set', 'M0.2'), R([NO('M0.2')], 'reset', 'M0.1'),
      R([NO('M0.2'), NO('I0.4')], 'set', 'M0.3'), R([NO('M0.3')], 'reset', 'M0.2'),
      R([NO('M0.3'), NO('M0.0')], 'ton', 'T1', 5), R([NO('T1')], 'set', 'M0.4'), R([NO('M0.4')], 'reset', 'M0.3'),
      R([NO('M0.4'), NC('I0.2')], 'ctu', 'C1', 999), R([NO('M0.4'), NC('I0.2')], 'reset', 'M0.4'),
      R([NO('M0.1'), NO('M0.0')], 'coil', 'Q0.0'), R([NO('M0.2'), NO('M0.0')], 'coil', 'Q0.1'), R([NO('M0.3'), NO('M0.0')], 'coil', 'Q0.2'), R([NO('M0.4'), NO('M0.0')], 'coil', 'Q0.3')],
    init: () => ({ a: 0, b: 0, ang: 0, batches: 0, was: false }),
    step(st, dt, m) {
      if (on(m, 'Q0.0')) st.a += 12 * dt; if (on(m, 'Q0.1')) st.b += 12 * dt;
      let lv = st.a + st.b;
      if (lv > 100) { const k = 100 / lv; st.a *= k; st.b *= k; lv = 100; }
      if (on(m, 'Q0.3') && lv > 0) { const k = Math.max(0, lv - 10 * dt) / lv; st.a *= k; st.b *= k; lv = st.a + st.b; }
      if (on(m, 'Q0.2')) st.ang += dt * 8;
      if (st.was && !on(m, 'Q0.3')) st.batches++; st.was = on(m, 'Q0.3');
      m.bits['I0.2'] = lv >= 10; m.bits['I0.3'] = lv >= 50; m.bits['I0.4'] = lv >= 90;
    },
    check: st => st.batches >= 3,
    cam: [[0, 3.8, 6], [0, 1.6, 0]],
    build(K) {
      const v = { t: K.tank(0.9, 2) }; K.add(v.t.g, 0, 0.5, 0);
      v.ta = K.tank(0.45, 1, 0xfacc15); K.add(v.ta.g, -2, 2.6, 0); v.ta.set(0.85);
      v.tb = K.tank(0.45, 1, 0x3b82f6); K.add(v.tb.g, 2, 2.6, 0); v.tb.set(0.85);
      v.pa = K.pipe([[-2, 2.6, 0], [-2, 2.3, 0], [-0.5, 2.3, 0], [-0.5, 2.5, 0]]); K.add(v.pa.g);
      v.pb = K.pipe([[2, 2.6, 0], [2, 2.3, 0], [0.5, 2.3, 0], [0.5, 2.5, 0]]); K.add(v.pb.g);
      v.va = K.valve(); K.add(v.va.g, -1.3, 2.3, 0); v.vb = K.valve(); K.add(v.vb.g, 1.3, 2.3, 0);
      v.pd = K.pipe([[0, 0.3, 0], [0, 0.15, 0], [2.6, 0.15, 0]]); K.add(v.pd.g); v.vd = K.valve(); K.add(v.vd.g, 1.5, 0.15, 0);
      K.add(K.box(0.3, 0.3, 0.3, K.M.motor), 0, 2.75, 0); K.add(K.cyl(0.03, 1.9, K.M.steel), 0, 1.65, 0);
      v.blade = K.add(K.box(1.0, 0.05, 0.14, K.M.steel), 0, 0.85, 0);
      return v;
    },
    draw(K, v, st, m) {
      v.t.set((st.a + st.b) / 100, mixColor(st.a, st.b));
      v.pa.set(on(m, 'Q0.0'), 0xfacc15); v.pb.set(on(m, 'Q0.1'), 0x3b82f6); v.pd.set(on(m, 'Q0.3'), mixColor(st.a, st.b));
      v.va.set(on(m, 'Q0.0')); v.vb.set(on(m, 'Q0.1')); v.vd.set(on(m, 'Q0.3')); v.blade.rotation.y = st.ang;
    },
  });

  /* 11. Pick and place */
  S.push({
    id: 'pick', name: 'الالتقاط والوضع',
    task: 'ذراع هوائي بمحورين وماسك: عند وجود قطعة في محطة الالتقاط ينزل، يمسك، يصعد، يتحرك يميناً، ينزل، يترك القطعة، يصعد ويرجع. برنامج خطوات بـ SET/RESET.',
    inputs: [...SS_IO, ['I0.2', 'المحور X يسار', 'sensor'], ['I0.3', 'المحور X يمين', 'sensor'], ['I0.4', 'المحور Z أعلى', 'sensor'], ['I0.5', 'المحور Z أسفل', 'sensor'], ['I0.6', 'قطعة في الالتقاط', 'sensor']],
    outputs: [['Q0.0', 'أسطوانة X يمين'], ['Q0.1', 'أسطوانة Z نزول'], ['Q0.2', 'الماسك'], ['Q0.3', 'لمبة تشغيل']],
    example: [SS,
      R([NO('M0.0'), NO('I0.6'), NO('I0.2'), NO('I0.4'), NC('M0.1'), NC('M1.0')], 'set', 'M0.1'),
      R([NO('M0.1'), NO('I0.5')], 'set', 'M0.2'), R([NO('M0.2')], 'reset', 'M0.1'),
      R([NO('M0.2')], 'ton', 'T1', 0.6), R([NO('T1')], 'set', 'M0.3'), R([NO('M0.3')], 'reset', 'M0.2'),
      R([NO('M0.3'), NO('I0.4')], 'set', 'M0.4'), R([NO('M0.4')], 'reset', 'M0.3'),
      R([NO('M0.4'), NO('I0.3')], 'set', 'M0.5'), R([NO('M0.5')], 'reset', 'M0.4'),
      R([NO('M0.5'), NO('I0.5')], 'set', 'M0.6'), R([NO('M0.6')], 'reset', 'M0.5'),
      R([NO('M0.6')], 'ton', 'T2', 0.6), R([NO('T2')], 'set', 'M0.7'), R([NO('M0.7')], 'reset', 'M0.6'),
      R([NO('M0.7'), NO('I0.4')], 'set', 'M1.0'), R([NO('M1.0')], 'reset', 'M0.7'),
      R([NO('M1.0'), NO('I0.2')], 'reset', 'M1.0'),
      R([[NO('M0.1'), NO('M0.2'), NO('M0.5'), NO('M0.6')]], 'coil', 'Q0.1'),
      R([[NO('M0.4'), NO('M0.5'), NO('M0.6'), NO('M0.7')]], 'coil', 'Q0.0'),
      R([[NO('M0.2'), NO('M0.3'), NO('M0.4'), NO('M0.5')]], 'coil', 'Q0.2'),
      R([NO('M0.0')], 'coil', 'Q0.3')],
    init: () => ({ x: 0, z: 0, part: null, spawn: 1, placed: 0, drop: 0 }),
    step(st, dt, m) {
      st.x = clamp(st.x + (on(m, 'Q0.0') ? 0.6 : -0.6) * dt, 0, 1);
      st.z = clamp(st.z + (on(m, 'Q0.1') ? 1 : -1) * dt, 0, 1);
      const grip = on(m, 'Q0.2'), p = st.part;
      if (!p) { st.spawn += dt; if (st.spawn > 1.5) st.part = { at: 'pick', t: 0 }; }
      else if (p.at === 'pick' && grip && st.z >= 0.99 && st.x <= 0.01) p.at = 'held';
      else if (p.at === 'held' && !grip) { if (st.z >= 0.99 && st.x >= 0.99) { p.at = 'place'; st.placed++; } else { st.drop++; st.part = null; st.spawn = 0; } }
      else if (p.at === 'place' && (p.t += dt) > 1) { st.part = null; st.spawn = 0; }
      m.bits['I0.2'] = st.x <= 0.01; m.bits['I0.3'] = st.x >= 0.99; m.bits['I0.4'] = st.z <= 0.01; m.bits['I0.5'] = st.z >= 0.99;
      m.bits['I0.6'] = !!st.part && st.part.at === 'pick';
    },
    check: st => st.placed >= 3 && st.drop === 0,
    cam: [[0.5, 2.6, 3.6], [0, 1.4, 0]],
    build(K) {
      K.add(K.box(2.8, 0.8, 1.0, K.M.dark), 0, 0.4, 0);
      K.add(K.box(0.3, 0.1, 0.3, K.M.alu), -0.8, 0.85, 0); K.add(K.box(0.3, 0.1, 0.3, K.M.alu), 0.8, 0.85, 0);
      K.add(K.sign('التقاط', 0.4, 0.15), -0.8, 0.6, 0.51); K.add(K.sign('وضع', 0.4, 0.15), 0.8, 0.6, 0.51);
      for (const x of [-1.3, 1.3]) K.add(K.box(0.08, 1.5, 0.08, K.M.alu), x, 1.55, -0.3);
      K.add(K.box(2.7, 0.1, 0.1, K.M.alu), 0, 2.3, -0.3);
      const v = { cx: K.cylinder(1.6, 0.05) }; K.add(v.cx.g, -2.6, 2.3, -0.15);
      v.car = K.add(new THREE.Group(), 0, 2.15, 0);
      v.car.add(K.box(0.25, 0.2, 0.25, K.M.motor));
      v.cz = K.cylinder(0.6, 0.04); v.cz.g.rotation.z = -Math.PI / 2; v.car.add(K.at(v.cz.g, 0, 0.3, 0));
      v.grip = new THREE.Group(); v.cz.head.add(v.grip);
      v.f1 = K.at(K.box(0.03, 0.04, 0.12, K.M.orange), 0.08, 0, -0.08); v.f2 = K.at(K.box(0.03, 0.04, 0.12, K.M.orange), 0.08, 0, 0.08);
      v.grip.add(K.box(0.04, 0.18, 0.24, K.M.dark), v.f1, v.f2);
      v.part = K.add(K.box(0.16, 0.2, 0.16, K.M.orange), 0, 0, 0);
      return v;
    },
    draw(K, v, st, m) {
      v.cx.set(st.x); v.cz.set(st.z);
      const wx = -0.8 + st.x * 1.6; v.car.position.x = wx;
      const g = on(m, 'Q0.2'); v.f1.position.z = g ? -0.05 : -0.1; v.f2.position.z = g ? 0.05 : 0.1;
      const p = st.part; v.part.visible = !!p;
      if (p) {
        if (p.at === 'held') v.part.position.set(wx, 1.6 - st.z * 0.6, 0);
        else v.part.position.set(p.at === 'pick' ? -0.8 : 0.8, 1.0, 0);
      }
    },
  });

  /* 12. Pneumatic press */
  S.push({
    id: 'press', name: 'مكبس هوائي',
    task: 'تشغيل باليدين للسلامة: يجب ضغط الزرّين خلال 0.5 ث من بعض والباب مغلق، والمكبس ينزل فقط ما دام الزرّان مضغوطين. ترك أي زر يرجعه للأعلى، وكل ضغطة تعطي شوطاً واحداً. استخدم المفتاحين A و L معاً.',
    inputs: [['I0.0', 'زر اليد اليسرى (A)', 'push'], ['I0.1', 'زر اليد اليمنى (L)', 'push'], ['I0.2', 'المكبس في الأعلى', 'sensor'], ['I0.3', 'المكبس في الأسفل', 'sensor'], ['I0.4', 'باب الحماية مغلق', 'sensor']],
    outputs: [['Q0.0', 'صمام نزول المكبس'], ['Q0.1', 'لمبة جاهز']],
    controls: [{ label: 'فتح/غلق باب الحماية', toggle: 'door' }],
    keys: { a: 'I0.0', l: 'I0.1' },
    // Two-hand control (EN 574 type III idea): both hands within 0.5 s (M0.1), the ram only moves while both are held,
    // letting go of either returns it, and one stroke per press (M0.2 latches at the bottom until both are released).
    example: [
      R([[NO('I0.0'), NO('I0.1')]], 'ton', 'T1', 0.5),
      R([NO('I0.0'), NO('I0.1'), NC('T1'), NO('I0.2')], 'set', 'M0.1'),
      R([[NC('I0.0'), NC('I0.1')]], 'reset', 'M0.1'),
      R([NO('I0.3')], 'set', 'M0.2'),
      R([NC('I0.0'), NC('I0.1')], 'reset', 'M0.2'),
      R([NO('I0.0'), NO('I0.1'), NO('M0.1'), NO('I0.4'), NC('M0.2')], 'coil', 'Q0.0'),
      R([NO('I0.3')], 'ctu', 'C1', 999),
      R([NO('I0.2'), NO('I0.4')], 'coil', 'Q0.1')],
    init: () => ({ pos: 0, door: true, pressed: 0, was: false, hazard: false }),
    step(st, dt, m) {
      st.pos = clamp(st.pos + (on(m, 'Q0.0') ? 1.2 : -1) * dt, 0, 1);
      const down = st.pos >= 0.99; if (down && !st.was) st.pressed++; st.was = down;
      st.hazard = !st.door && st.pos > 0.05;
      m.bits['I0.2'] = st.pos <= 0.01; m.bits['I0.3'] = down; m.bits['I0.4'] = st.door;
    },
    // Two good presses, then a late second hand (no stroke), then both released mid-stroke (ram returns, no stroke).
    drive: (st, m, t) => { const b = (t > 0.5 && t < 1.5) || (t > 5 && t < 6) || (t > 13 && t < 13.3); m.bits['I0.0'] = b || (t > 9 && t < 11); m.bits['I0.1'] = b || (t > 10 && t < 11); },
    testTime: 16,
    check: st => st.pressed === 2 && st.pos <= 0.01,
    cam: [[1.5, 2.2, 3.2], [0, 1.3, 0]],
    build(K) {
      K.add(K.box(1.6, 0.9, 1.0, K.M.dark), 0, 0.45, 0);
      for (const x of [-0.6, 0.6]) K.add(K.cyl(0.06, 1.6, K.M.steel), x, 1.7, -0.2);
      K.add(K.box(1.5, 0.25, 0.7, K.std(0xb91c1c)), 0, 2.55, -0.1);
      // Ram plate bottom = 2.1 - 0.9*pos, so it just meets the part (top 1.17) at full stroke.
      const v = { c: K.cylinder(0.9, 0.12, 0.5) }; v.c.g.rotation.z = -Math.PI / 2; K.add(v.c.g, 0, 2.75, -0.1);
      v.c.head.add(K.at(K.box(0.1, 0.7, 0.5, K.M.steel), 0.05, 0, 0));
      K.add(K.box(0.6, 0.15, 0.5, K.M.steel), 0, 0.97, -0.1);
      v.part = K.add(K.box(0.3, 0.12, 0.3, K.M.orange), 0, 1.11, -0.1);
      v.door = K.add(K.box(1.3, 1.0, 0.03, K.M.glass), 0, 1.5, 0.3);
      v.ready = K.lamp(0x22c55e, 0.08); K.add(v.ready.g, 0.85, 2.75, 0);
      const btn = x => { K.add(K.cyl(0.05, 1.0, K.M.grey), x, 0.5, 0.9); K.add(K.box(0.25, 0.15, 0.2, K.M.yellow), x, 1.05, 0.9); const l = K.lamp(0x16a34a, 0.06); K.add(l.g, x, 1.15, 0.9); return l; };
      v.bl = btn(-1.2); v.br = btn(1.2);
      return v;
    },
    draw(K, v, st, m) {
      v.c.set(st.pos); v.door.position.y = st.door ? 1.5 : 2.4; v.ready.set(on(m, 'Q0.1'));
      v.part.scale.y = 1 - 0.5 * Math.min(1, st.pressed); v.bl.set(on(m, 'I0.0')); v.br.set(on(m, 'I0.1'));
    },
  });

  /* 13. Goods lift */
  const FLOORS = [0, 2.5, 5];
  S.push({
    id: 'lift', name: 'مصعد بضائع',
    task: 'مصعد بثلاثة طوابق. زر الطلب يحفظ الطابق المطلوب، والمصعد يتحرك صعوداً أو نزولاً حتى حساس الطابق ثم يتوقف. لا يعمل محرك الصعود والنزول معاً.',
    inputs: [['I0.0', 'طلب الطابق 1', 'push'], ['I0.1', 'طلب الطابق 2', 'push'], ['I0.2', 'طلب الطابق 3', 'push'], ['I0.3', 'حساس الطابق 1', 'sensor'], ['I0.4', 'حساس الطابق 2', 'sensor'], ['I0.5', 'حساس الطابق 3', 'sensor']],
    outputs: [['Q0.0', 'محرك صعود'], ['Q0.1', 'محرك نزول'], ['Q0.2', 'لمبة حركة']],
    example: [
      R([NO('I0.0')], 'set', 'M0.1'), R([NO('I0.1')], 'set', 'M0.2'), R([NO('I0.2')], 'set', 'M0.3'),
      R([NO('M0.1'), NO('I0.3')], 'reset', 'M0.1'), R([NO('M0.2'), NO('I0.4')], 'reset', 'M0.2'), R([NO('M0.3'), NO('I0.5')], 'reset', 'M0.3'),
      R([NO('I0.3')], 'set', 'M0.4'), R([[NO('I0.4'), NO('I0.5')]], 'reset', 'M0.4'),
      R([NO('I0.5')], 'set', 'M0.5'), R([[NO('I0.3'), NO('I0.4')]], 'reset', 'M0.5'),
      R([NO('M0.3'), NC('I0.5')], 'coil', 'M0.6'), R([NO('M0.2'), NO('M0.4')], 'coil', 'M0.7'),
      R([NO('M0.1'), NC('I0.3')], 'coil', 'M1.0'), R([NO('M0.2'), NO('M0.5')], 'coil', 'M1.1'),
      R([[NO('M0.6'), NO('M0.7')], NC('Q0.1')], 'coil', 'Q0.0'),
      R([[NO('M1.0'), NO('M1.1')], NC('Q0.0')], 'coil', 'Q0.1'),
      R([[NO('Q0.0'), NO('Q0.1')]], 'coil', 'Q0.2')],
    init: () => ({ y: 0, top: 0 }),
    step(st, dt, m) {
      const u = on(m, 'Q0.0'), d = on(m, 'Q0.1');
      if (u && !d) st.y += 0.5 * dt; if (d && !u) st.y -= 0.5 * dt;
      st.y = clamp(st.y, 0, 5); st.top = Math.max(st.top, st.y);
      FLOORS.forEach((f, i) => (m.bits['I0.' + (3 + i)] = Math.abs(st.y - f) < 0.06));
    },
    drive: (st, m, t) => { m.bits['I0.2'] = t > 0.5 && t < 0.8; m.bits['I0.0'] = t > 15 && t < 15.3; m.bits['I0.1'] = t > 30 && t < 30.3; },
    check: st => st.top >= 4.94 && Math.abs(st.y - 2.5) < 0.07,
    cam: [[5, 4, 7], [0, 2.6, 0]],
    build(K) {
      for (const [x, z] of [[-0.9, -0.8], [0.9, -0.8], [-0.9, 0.8], [0.9, 0.8]]) K.add(K.box(0.1, 6.6, 0.1, K.M.yellow), x, 3.3, z);
      K.add(K.box(2.0, 0.3, 1.8, K.M.dark), 0, 6.7, 0); K.add(K.cyl(0.2, 0.5, K.M.motor), 0, 7.0, 0);
      FLOORS.forEach((f, i) => { K.add(K.box(2.5, 0.2, 2.4, K.M.wall), 2.3, f - 0.1 + (f ? 0 : 0.1), 0); K.add(K.sign(String(i + 1), 0.4, 0.4), 1.05, f + 1.6, 0.85); });
      const cab = new THREE.Group();
      cab.add(K.at(K.box(1.6, 0.12, 1.4, K.M.steel), 0, 0.06, 0));
      for (const z of [-0.7, 0.7]) cab.add(K.at(K.box(1.6, 1.2, 0.03, K.M.glass), 0, 0.66, z));
      cab.add(K.at(K.carton(0.6, 0.6, 0.6), 0, 0.42, 0));
      const v = { cab: K.add(cab) };
      v.l = K.lamp(0xf59e0b, 0.1); K.add(v.l.g, -1.1, 6.9, 0.9);
      v.cable = K.add(K.cyl(0.015, 1, K.M.dark), 0, 0, 0);
      return v;
    },
    draw(K, v, st, m) { v.cab.position.y = st.y; v.l.set(on(m, 'Q0.2')); const len = 6.55 - st.y - 1.2; v.cable.scale.y = len; v.cable.position.y = st.y + 1.2 + len / 2; },
  });

  /* 14. Pump station */
  S.push({
    id: 'pump', name: 'محطة ضخ',
    task: 'بئر تجميع يدخله ماء باستمرار. المضخة الأولى تعمل عند المستوى العالي وتقف عند المنخفض، والثانية تساعد عند المستوى العالي جداً مع لمبة إنذار. جرّب تغيير معدل الدخول.',
    inputs: [...SS_IO, ['I0.2', 'عوامة منخفض', 'sensor'], ['I0.3', 'عوامة عالٍ', 'sensor'], ['I0.4', 'عوامة عالٍ جداً', 'sensor']],
    outputs: [['Q0.0', 'المضخة 1'], ['Q0.1', 'المضخة 2'], ['Q0.2', 'لمبة إنذار']],
    controls: [{ label: 'معدل الدخول', range: 'inflow', min: 0, max: 12, step: 0.5 }],
    example: [SS,
      R([NO('M0.0'), NO('I0.3')], 'set', 'M0.1'), R([[NC('I0.2'), NC('M0.0')]], 'reset', 'M0.1'),
      R([NO('M0.0'), NO('I0.4')], 'set', 'M0.3'), R([[NC('I0.2'), NC('M0.0')]], 'reset', 'M0.3'),
      R([NO('M0.1')], 'coil', 'Q0.0'), R([NO('M0.3')], 'coil', 'Q0.1'), R([NO('I0.4')], 'coil', 'Q0.2')],
    init: () => ({ L: 30, inflow: 6, overflow: false, p2: false }),
    step(st, dt, m) {
      st.L += (st.inflow - (on(m, 'Q0.0') ? 5 : 0) - (on(m, 'Q0.1') ? 5 : 0)) * dt;
      if (st.L >= 100) st.overflow = true; st.L = clamp(st.L, 0, 100);
      if (on(m, 'Q0.1')) st.p2 = true;
      m.bits['I0.2'] = st.L >= 20; m.bits['I0.3'] = st.L >= 70; m.bits['I0.4'] = st.L >= 90;
    },
    check: st => !st.overflow && st.p2,
    cam: [[4, 5, 6], [0, 1.4, 0]],
    build(K) {
      // Above-ground sump (walls 0..2.2 m) so it is not hidden by the floor; pumps sit on a deck beside it.
      const v = {};
      K.add(K.box(3, 0.1, 2.2, K.M.wall), 0, 0.05, 0);
      for (const s of [-1, 1]) { K.add(K.box(3, 2.2, 0.15, K.std(0x8d8579, { transparent: true, opacity: s > 0 ? 0.35 : 1 })), 0, 1.1, s * 1.1); K.add(K.box(0.15, 2.2, 2.2, K.M.wall), s * 1.5, 1.1, 0); }
      K.add(K.box(4, 0.1, 1.2, K.M.steel), 0, 2.3, -1.8);
      for (const x of [-1.8, 1.8]) K.add(K.box(0.1, 2.3, 0.1, K.M.steel), x, 1.15, -2.3);
      v.water = K.add(K.box(2.85, 1, 2.05, K.std(0x0ea5e9, { transparent: true, opacity: 0.75 })), 0, 0.5, 0);
      v.inflow = K.pipe([[-3, 2.6, 0.4], [-1.3, 2.6, 0.4], [-1.3, 2.3, 0.4]]); K.add(v.inflow.g);
      v.p1 = K.pump(); K.add(v.p1.g, -0.8, 2.35, -1.8); v.p2 = K.pump(); K.add(v.p2.g, 0.8, 2.35, -1.8);
      v.d1 = K.pipe([[-0.5, 0.2, -0.8], [-0.5, 2.6, -0.8], [-0.5, 2.6, -2.8]]); K.add(v.d1.g);
      v.d2 = K.pipe([[1.1, 0.2, -0.8], [1.1, 2.6, -0.8], [1.1, 2.6, -2.8]]); K.add(v.d2.g);
      v.alarm = K.lamp(0xef4444, 0.12); K.add(v.alarm.g, 1.8, 2.5, -1.4);
      v.floats = [0.2, 0.7, 0.9].map(f => K.add(K.sph(0.08, K.std(0x64748b)), 1.2, 0.1 + f * 2, 0.8));
      return v;
    },
    draw(K, v, st, m, dt) {
      const h = Math.max(0.01, st.L / 100 * 2); v.water.scale.y = h; v.water.position.y = 0.1 + h / 2;
      v.inflow.set(st.inflow > 0); v.p1.set(on(m, 'Q0.0'), dt); v.p2.set(on(m, 'Q0.1'), dt);
      v.d1.set(on(m, 'Q0.0')); v.d2.set(on(m, 'Q0.1')); v.alarm.set(on(m, 'Q0.2') && Math.floor(performance.now() / 300) % 2 === 0);
      ['I0.2', 'I0.3', 'I0.4'].forEach((a, i) => v.floats[i].material.color.setHex(on(m, a) ? 0xf97316 : 0x64748b));
    },
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = S; else window.SCENES3D = S;
})();
