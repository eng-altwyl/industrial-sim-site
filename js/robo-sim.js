// مختبر الروبوتات: the wiring bench engine, no DOM (tests/robo.test.js runs it in node).
// Terminals are "part:pin" strings; the board is part "b" (Arduino Uno/Nano/Mega numbering). Wires join terminals
// into nets; a resistor joins two nets "through a resistor" so an LED knows whether it is protected.
(function (root) {
  const DIG = Array.from({ length: 14 }, (_, i) => 'D' + i), ANA = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  const BOARD_PINS = [...DIG, ...ANA, '5V', '3V3', 'GND', 'GND2', 'GND3', 'VIN'];
  const PWM = new Set([3, 5, 6, 9, 10, 11]);

  // part catalogue: terminals and their Arabic names
  const KINDS = {
    led: { name: 'لمبة LED', pins: { a: 'الطرف الموجب (الطويل)', k: 'الطرف السالب (القصير)' } },
    res: { name: 'مقاومة 220 Ω', pins: { 1: 'طرف 1', 2: 'طرف 2' } },
    btn: { name: 'زر ضغاط', pins: { 1: 'طرف 1', 2: 'طرف 2' } },
    pot: { name: 'مقاومة متغيرة 10k', pins: { vcc: 'الطرف 5V', w: 'الطرف الأوسط', gnd: 'الطرف GND' } },
    ldr: { name: 'حساس ضوء LDR', pins: { vcc: 'الطرف إلى 5V', w: 'نقطة القياس', gnd: 'مقاومة 10k إلى GND' } },
    buz: { name: 'جرس (Buzzer)', pins: { p: 'الموجب +', n: 'السالب −' } },
    servo: { name: 'محرك سيرفو SG90', pins: { sig: 'الإشارة (برتقالي)', vcc: 'الموجب (أحمر)', gnd: 'الأرضي (بني)' } },
    sonar: { name: 'حساس مسافة HC-SR04', pins: { vcc: 'VCC', trig: 'Trig', echo: 'Echo', gnd: 'GND' } },
    motor: { name: 'محرك DC مع مشغّل L298N', pins: { in1: 'IN1', in2: 'IN2', ena: 'ENA', gnd: 'GND' } },
  };

  function makeFind(wires, links) {
    const p = {};
    const f = x => (p[x] === undefined ? (p[x] = x) : p[x] === x ? x : (p[x] = f(p[x])));
    const u = (a, b) => { const ra = f(a), rb = f(b); if (ra !== rb) p[ra] = rb; };
    u('b:GND', 'b:GND2'); u('b:GND', 'b:GND3');
    for (const [a, b] of wires) u(a, b);
    for (const [a, b] of links || []) u(a, b);
    return f;
  }

  // One snapshot of the bench: who is connected to what, and the voltage on every net.
  function Circuit(parts, wires, st, inputs) {
    inputs = inputs || {};
    const pressed = inputs.pressed || {};
    const links = parts.filter(p => p.kind === 'btn' && pressed[p.id]).map(p => [p.id + ':1', p.id + ':2']);
    const find = makeFind(wires, links);
    const members = {};
    const all = new Set(BOARD_PINS.map(n => 'b:' + n));
    parts.forEach(p => Object.keys(KINDS[p.kind].pins).forEach(k => all.add(p.id + ':' + k)));
    wires.forEach(([a, b]) => { all.add(a); all.add(b); });
    all.forEach(t => (members[find(t)] = members[find(t)] || []).push(t));
    const node = t => find(t), mem = n => members[n] || [n];
    const pinOf = t => { const m = /^b:(D(\d+)|A(\d))$/.exec(t); return m ? (m[2] !== undefined ? +m[2] : 14 + +m[3]) : null; };
    const isGnd = n => mem(n).some(t => /^b:GND/.test(t));
    // drive level 0..1 that the board puts on a net (null = nothing drives it)
    const drive = n => {
      let v = null;
      for (const t of mem(n)) {
        if (t === 'b:5V') v = Math.max(v || 0, 1);
        else if (t === 'b:3V3') v = Math.max(v || 0, 0.66);
        else { const p = pinOf(t); if (p !== null && st.mode[p] === 'out') { const o = st.out[p] || 0; if (o > 0) v = Math.max(v || 0, o / 255); } }
      }
      return v;
    };
    const resistors = parts.filter(p => p.kind === 'res');
    const across = n => resistors.flatMap(r => { const a = node(r.id + ':1'), b = node(r.id + ':2'); return a === n ? [b] : b === n ? [a] : []; });
    const source = n => { const v = drive(n); if (v) return { v, r: 0 }; for (const o of across(n)) { const w = drive(o); if (w) return { v: w, r: 1 }; } return null; };
    const ground = n => (isGnd(n) ? { r: 0 } : across(n).some(isGnd) ? { r: 1 } : null);
    const has = (n, t) => mem(n).includes(t);
    const pinsOn = n => mem(n).map(pinOf).filter(p => p !== null);

    const shorts = Object.keys(members).filter(n => isGnd(n) && (has(n, 'b:5V') || has(n, 'b:3V3') || mem(n).some(t => { const p = pinOf(t); return p !== null && st.mode[p] === 'out' && st.out[p] > 0; })));

    function read(pin) { // digitalRead
      const n = node(pin < 14 ? 'b:D' + pin : 'b:A' + (pin - 14));
      if (drive(n)) return 1;
      if (isGnd(n)) return 0;
      for (const p of parts) if ((p.kind === 'pot' || p.kind === 'ldr') && node(p.id + ':w') === n) return aread(pin) > 511 ? 1 : 0;
      return st.mode[pin] === 'pullup' ? 1 : 0;
    }
    function aread(pin) { // analogRead, pin = 14 + An
      const n = node('b:A' + (pin - 14));
      for (const p of parts) if ((p.kind === 'pot' || p.kind === 'ldr') && node(p.id + ':w') === n) {
        const v = drive(node(p.id + ':vcc')), g = isGnd(node(p.id + ':gnd'));
        if (v && g) return Math.round(((inputs.knob && inputs.knob[p.id]) ?? 0.5) * 1023 * v);
      }
      if (drive(n)) return Math.round(drive(n) * 1023);
      return isGnd(n) ? 0 : 0;
    }
    function sonar(trig, echo) { // distance in cm the program reads, 0 = no echo
      for (const p of parts) if (p.kind === 'sonar') {
        const ok = drive(node(p.id + ':vcc')) === 1 && isGnd(node(p.id + ':gnd')) && pinsOn(node(p.id + ':trig')).includes(trig) && pinsOn(node(p.id + ':echo')).includes(echo);
        if (ok) return inputs.dist ?? 100;
      }
      return 0;
    }
    function state() {
      const out = {};
      for (const p of parts) {
        if (p.kind === 'led') {
          const s = source(node(p.id + ':a')), g = ground(node(p.id + ':k'));
          out[p.id] = s && g ? (s.r + g.r === 0 ? { on: false, burnt: true } : { on: true, level: s.v }) : { on: false };
        } else if (p.kind === 'buz') {
          const s = source(node(p.id + ':p')), g = ground(node(p.id + ':n'));
          out[p.id] = { on: !!(s && g) };
        } else if (p.kind === 'servo') {
          const sig = pinsOn(node(p.id + ':sig')).find(q => st.servo[q] !== undefined);
          const pow = drive(node(p.id + ':vcc')) === 1 && isGnd(node(p.id + ':gnd'));
          out[p.id] = { on: pow && sig !== undefined, angle: pow && sig !== undefined ? st.servo[sig] : null, power: pow };
        } else if (p.kind === 'motor') {
          const lv = t => drive(node(p.id + ':' + t)) || 0;
          const gnd = isGnd(node(p.id + ':gnd'));
          const dir = (lv('in1') > 0.5 ? 1 : 0) - (lv('in2') > 0.5 ? 1 : 0);
          out[p.id] = { gnd, speed: gnd ? dir * lv('ena') : 0 };
        } else if (p.kind === 'pot' || p.kind === 'ldr') out[p.id] = { powered: !!drive(node(p.id + ':vcc')) && isGnd(node(p.id + ':gnd')) };
        else if (p.kind === 'sonar') out[p.id] = { powered: drive(node(p.id + ':vcc')) === 1 && isGnd(node(p.id + ':gnd')) };
      }
      return out;
    }
    return { node, same: (a, b) => node(a) === node(b), read, aread, sonar, state, shorts };
  }

  // The program runner: an Arduino sketch written as a generator; `yield ms` is delay(ms).
  function Machine(prog, env) {
    const st = { mode: {}, out: {}, servo: {}, serial: [], rx: [] };
    const io = {
      pinMode: (p, m) => { st.mode[p] = m; },
      digitalWrite: (p, v) => { st.out[p] = v ? 255 : 0; },
      analogWrite: (p, v) => { st.out[p] = Math.max(0, Math.min(255, v | 0)); if (!PWM.has(p) && v > 0 && v < 255) st.out[p] = v >= 128 ? 255 : 0; },
      digitalRead: p => env().read(p),
      analogRead: p => env().aread(p),
      servoWrite: (p, a) => { st.servo[p] = Math.max(0, Math.min(180, a)); },
      distance: (t, e) => env().sonar(t, e),
      print: s => { st.serial.push(String(s)); if (st.serial.length > 200) st.serial.shift(); },
      map: (x, a, b, c, d) => Math.round(((x - a) * (d - c)) / (b - a) + c),
      millis: () => t,
      available: () => st.rx.length,
      read: () => (st.rx.length ? st.rx.shift() : -1),
    };
    let it = null, wait = 0, t = 0;
    return {
      st,
      start() { st.mode = {}; st.out = {}; st.servo = {}; st.serial = []; st.rx = []; st.error = null; it = prog(io); wait = 0; t = 0; },
      // advance virtual time by ms; returns false once the sketch ends
      step(ms) {
        if (!it) return false;
        t += ms; wait -= ms;
        let guard = 0;
        try { while (wait <= 0 && guard++ < 500) { const r = it.next(); if (r.done) { it = null; return false; } wait += Math.max(1, r.value | 0); } } catch (e) { st.error = e; it = null; return false; }
        return true;
      },
    };
  }

  // Guided missions. need = pairs that must share a net before Run; place = where the parts sit on the bench.
  const MISSIONS = [
    {
      id: 'blink', title: 'Hello LED: لمبة ترمش', level: 'مبتدئ · 3 دقائق',
      goal: 'أول مشروع لكل صانع: لمبة LED خارجية ترمش كل نصف ثانية.',
      parts: [{ id: 'r1', kind: 'res', x: 560, y: 150 }, { id: 'l1', kind: 'led', x: 720, y: 150 }],
      need: [['b:D13', 'r1:1'], ['r1:2', 'l1:a'], ['l1:k', 'b:GND']],
      steps: ['وصّل الرجل D13 بطرف المقاومة الأول.', 'وصّل طرف المقاومة الثاني بالطرف الطويل للمبة (+).', 'وصّل الطرف القصير للمبة (−) بالأرضي GND.', 'اضغط تشغيل وشاهد اللمبة ترمش.'],
      why: 'المقاومة تحدّ التيار إلى نحو 15 mA. بدونها تحترق اللمبة أو تتلف رجل المتحكم.',
      code: `void setup() {
  pinMode(13, OUTPUT);
}
void loop() {
  digitalWrite(13, HIGH);   // اللمبة تضيء
  delay(500);
  digitalWrite(13, LOW);    // تنطفئ
  delay(500);
}`,
      *prog(io) { io.pinMode(13, 'out'); for (;;) { io.digitalWrite(13, 1); io.print('on'); yield 500; io.digitalWrite(13, 0); io.print('off'); yield 500; } },
    },
    {
      id: 'button', title: 'زر يشغّل لمبة', level: 'مبتدئ · 5 دقائق',
      goal: 'اقرأ زراً واجعل اللمبة تضيء ما دمت تضغطه.',
      parts: [{ id: 'k1', kind: 'btn', x: 560, y: 330 }, { id: 'r1', kind: 'res', x: 560, y: 150 }, { id: 'l1', kind: 'led', x: 720, y: 150 }],
      need: [['b:D2', 'k1:1'], ['k1:2', 'b:GND'], ['b:D8', 'r1:1'], ['r1:2', 'l1:a'], ['l1:k', 'b:GND']],
      steps: ['وصّل D2 بطرف الزر، وطرفه الآخر بـ GND.', 'وصّل D8 بالمقاومة، والمقاومة بالطرف الطويل للمبة.', 'وصّل الطرف القصير بـ GND.', 'شغّل، ثم اضغط الزر في الطاولة.'],
      why: 'INPUT_PULLUP يرفع الرجل داخلياً إلى 5 فولت، فتقرأ HIGH. عند الضغط يصلها الزر بالأرضي فتقرأ LOW. لا حاجة لمقاومة خارجية.',
      code: `void setup() {
  pinMode(2, INPUT_PULLUP);   // الزر بين D2 و GND
  pinMode(8, OUTPUT);
}
void loop() {
  if (digitalRead(2) == LOW) digitalWrite(8, HIGH);  // مضغوط
  else digitalWrite(8, LOW);
}`,
      *prog(io) { io.pinMode(2, 'pullup'); io.pinMode(8, 'out'); let last = -1; for (;;) { const d = io.digitalRead(2); io.digitalWrite(8, d === 0); if (d !== last) { io.print(d === 0 ? 'مضغوط' : 'متروك'); last = d; } yield 20; } },
    },
    {
      id: 'fade', title: 'مقاومة متغيرة تتحكم في الإضاءة', level: 'مبتدئ · 6 دقائق',
      goal: 'اقرأ قيمة تناظرية واستخدم PWM لتغيير شدة الإضاءة.',
      parts: [{ id: 'p1', kind: 'pot', x: 560, y: 340 }, { id: 'r1', kind: 'res', x: 560, y: 150 }, { id: 'l1', kind: 'led', x: 720, y: 150 }],
      need: [['p1:vcc', 'b:5V'], ['p1:gnd', 'b:GND'], ['p1:w', 'b:A0'], ['b:D9', 'r1:1'], ['r1:2', 'l1:a'], ['l1:k', 'b:GND']],
      steps: ['وصّل طرفي المقاومة المتغيرة الخارجيين بـ 5V وGND.', 'وصّل الطرف الأوسط بـ A0.', 'وصّل D9 (رجل PWM) بالمقاومة ثم اللمبة ثم GND.', 'شغّل وحرّك المقبض.'],
      why: 'analogRead يعطي 0–1023، وanalogWrite يقبل 0–255، لذلك نقسم على 4.',
      code: `void setup() { pinMode(9, OUTPUT); Serial.begin(9600); }
void loop() {
  int v = analogRead(A0);        // 0..1023
  analogWrite(9, v / 4);         // 0..255
  Serial.println(v);
  delay(50);
}`,
      *prog(io) { io.pinMode(9, 'out'); for (;;) { const v = io.analogRead(14); io.analogWrite(9, v >> 2); io.print(v); yield 100; } },
    },
    {
      id: 'servo', title: 'محرك سيرفو يمسح يميناً ويساراً', level: 'متوسط · 6 دقائق',
      goal: 'حرّك ذراع سيرفو من 0 إلى 180 درجة وارجع.',
      parts: [{ id: 's1', kind: 'servo', x: 640, y: 220 }],
      need: [['s1:sig', 'b:D9'], ['s1:vcc', 'b:5V'], ['s1:gnd', 'b:GND']],
      steps: ['وصّل السلك البرتقالي (الإشارة) بـ D9.', 'الأحمر بـ 5V، والبني بـ GND.', 'شغّل وشاهد الذراع.'],
      why: 'سيرفو SG90 صغير ويمكن تغذيته من 5V للتجربة. السيرفو الكبير يحتاج مصدراً منفصلاً مع ربط الأرضي.',
      code: `#include <Servo.h>
Servo s;
void setup() { s.attach(9); }
void loop() {
  for (int a = 0; a <= 180; a += 5) { s.write(a); delay(30); }
  for (int a = 180; a >= 0; a -= 5) { s.write(a); delay(30); }
}`,
      *prog(io) { for (;;) { for (let a = 0; a <= 180; a += 5) { io.servoWrite(9, a); yield 30; } io.print('180°'); for (let a = 180; a >= 0; a -= 5) { io.servoWrite(9, a); yield 30; } io.print('0°'); } },
    },
    {
      id: 'sonar', title: 'إنذار المسافة بحساس فوق صوتي', level: 'متوسط · 8 دقائق',
      goal: 'قِس المسافة، وأطلق الجرس إن اقترب جسم أقل من 20 سم: قلب أي روبوت يتفادى العوائق.',
      parts: [{ id: 'u1', kind: 'sonar', x: 640, y: 150 }, { id: 'z1', kind: 'buz', x: 640, y: 380 }],
      need: [['u1:vcc', 'b:5V'], ['u1:gnd', 'b:GND'], ['u1:trig', 'b:D7'], ['u1:echo', 'b:D6'], ['z1:p', 'b:D4'], ['z1:n', 'b:GND']],
      steps: ['غذِّ الحساس: VCC إلى 5V وGND إلى GND.', 'Trig إلى D7 وEcho إلى D6.', 'الجرس: + إلى D4 و− إلى GND.', 'شغّل وحرّك شريط المسافة.'],
      why: 'الحساس يرسل نبضة صوتية ويقيس زمن رجوعها. المسافة = الزمن × سرعة الصوت ÷ 2.',
      code: `void setup() {
  pinMode(7, OUTPUT); pinMode(6, INPUT); pinMode(4, OUTPUT);
  Serial.begin(9600);
}
void loop() {
  digitalWrite(7, HIGH); delayMicroseconds(10); digitalWrite(7, LOW);
  long t = pulseIn(6, HIGH);
  int cm = t / 58;
  Serial.println(cm);
  digitalWrite(4, cm > 0 && cm < 20);   // جرس إن اقترب جسم
  delay(100);
}`,
      *prog(io) { io.pinMode(7, 'out'); io.pinMode(6, 'in'); io.pinMode(4, 'out'); for (;;) { const cm = io.distance(7, 6); io.print(cm ? cm + ' cm' : 'لا صدى'); io.digitalWrite(4, cm > 0 && cm < 20); yield 150; } },
    },
    {
      id: 'motor', title: 'محرك DC بمشغّل L298N', level: 'متوسط · 8 دقائق',
      goal: 'شغّل محرك عجلة للأمام ثم توقف ثم للخلف، بسرعة يحددها PWM.',
      parts: [{ id: 'm1', kind: 'motor', x: 640, y: 240 }],
      need: [['m1:in1', 'b:D5'], ['m1:in2', 'b:D4'], ['m1:ena', 'b:D3'], ['m1:gnd', 'b:GND']],
      steps: ['IN1 إلى D5 وIN2 إلى D4.', 'ENA إلى D3 (رجل PWM للسرعة).', 'GND المشغّل إلى GND اللوحة: أرضي مشترك.', 'شغّل.'],
      why: 'المتحكم لا يعطي تيار المحرك؛ المشغّل يأخذه من البطارية. ودون ربط الأرضيين لا يفهم المشغّل إشارات اللوحة.',
      code: `void setup() { pinMode(5, OUTPUT); pinMode(4, OUTPUT); pinMode(3, OUTPUT); }
void loop() {
  digitalWrite(5, HIGH); digitalWrite(4, LOW); analogWrite(3, 200); delay(2000);  // أمام
  analogWrite(3, 0); delay(1000);                                                  // توقف
  digitalWrite(5, LOW); digitalWrite(4, HIGH); analogWrite(3, 150); delay(2000);  // خلف
  analogWrite(3, 0); delay(1000);
}`,
      *prog(io) { [5, 4, 3].forEach(p => io.pinMode(p, 'out')); for (;;) { io.digitalWrite(5, 1); io.digitalWrite(4, 0); io.analogWrite(3, 200); io.print('أمام'); yield 2000; io.analogWrite(3, 0); io.print('توقف'); yield 1000; io.digitalWrite(5, 0); io.digitalWrite(4, 1); io.analogWrite(3, 150); io.print('خلف'); yield 2000; io.analogWrite(3, 0); io.print('توقف'); yield 1000; } },
    },
  ];

  // Before power-up: which required connections are missing, and obvious mistakes.
  function check(mission, parts, wires) {
    const c = Circuit(parts, wires, { mode: {}, out: {}, servo: {} });
    const missing = (mission ? mission.need : []).filter(([a, b]) => !c.same(a, b));
    const errs = [];
    if (c.same('b:5V', 'b:GND')) errs.push('قصر: 5V موصولة مباشرة بالأرضي GND.');
    if (c.same('b:3V3', 'b:GND')) errs.push('قصر: 3.3V موصولة مباشرة بالأرضي GND.');
    for (const p of parts) if (p.kind === 'led' && c.same(p.id + ':a', p.id + ':k')) errs.push('طرفا اللمبة موصولان ببعضهما.');
    return { missing, errs };
  }

  const api = { KINDS, BOARD_PINS, PWM, MISSIONS, Circuit, Machine, check };
  if (typeof module !== 'undefined') module.exports = api; else root.RoboSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
