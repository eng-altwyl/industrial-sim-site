// أكاديمية Arduino: an 18-lesson course from zero, each lesson's starter code is the previous lesson's solution plus one
// new idea. Plain data plus the checker; no DOM (tests/ard.test.js runs every lesson in node).
// Parts sit on fixed breadboard columns and keep their place from lesson to lesson, so the wiring grows like the code.
// Wires: 'j' = jumper from the Uno (the student picks the pin), 's' = short wire on the breadboard, 'i' = same breadboard column.
(function (root) {
  const Sim = root.RoboSim || (typeof require !== 'undefined' && require('./robo-sim.js'));
  const Code = root.RoboCode || (typeof require !== 'undefined' && require('./robo-code.js'));

  const PARTS = {
    red: { kind: 'led', name: 'لمبة حمراء', color: '#ff3b30', col: 3, wires: [['b:D9', 'red:a', 'j'], ['red:k', 'r1:1', 'i'], ['r1:2', 'r:gnd', 'i']], extra: ['r1'] },
    yel: { kind: 'led', name: 'لمبة صفراء', color: '#ffc400', col: 6, wires: [['b:D10', 'yel:a', 'j'], ['yel:k', 'r2:1', 'i'], ['r2:2', 'r:gnd', 'i']], extra: ['r2'] },
    grn: { kind: 'led', name: 'لمبة خضراء', color: '#22d35b', col: 9, wires: [['b:D11', 'grn:a', 'j'], ['grn:k', 'r3:1', 'i'], ['r3:2', 'r:gnd', 'i']], extra: ['r3'] },
    btn: { kind: 'btn', name: 'زر ضغاط', col: 12, wires: [['b:D2', 'btn:1', 'j'], ['btn:2', 'r:gnd', 's']] },
    buz: { kind: 'buz', name: 'جرس', col: 15, wires: [['b:D8', 'buz:p', 'j'], ['buz:n', 'r:gnd', 's']] },
    pot: { kind: 'pot', name: 'مقاومة متغيرة', col: 19, wires: [['b:A0', 'pot:w', 'j'], ['pot:vcc', 'r:5v', 's'], ['pot:gnd', 'r:gnd', 's']] },
    ldr: { kind: 'ldr', name: 'حساس ضوء LDR', col: 23, wires: [['b:A1', 'ldr:w', 'j'], ['ldr:vcc', 'r:5v', 's'], ['ldr:gnd', 'r:gnd', 'i']] },
    son: { kind: 'sonar', name: 'حساس مسافة HC-SR04', col: 26, wires: [['b:D7', 'son:trig', 'j'], ['b:D12', 'son:echo', 'j'], ['son:vcc', 'r:5v', 's'], ['son:gnd', 'r:gnd', 's']] },
    srv: { kind: 'servo', name: 'سيرفو SG90', wires: [['b:D6', 'srv:sig', 'j'], ['srv:vcc', 'r:5v', 's'], ['srv:gnd', 'r:gnd', 's']] },
    mot: { kind: 'motor', name: 'محرك DC مع L298N', wires: [['b:D5', 'mot:ena', 'j'], ['b:D3', 'mot:in1', 'j'], ['b:D4', 'mot:in2', 'j'], ['b:GND2', 'mot:gnd', 'j']] },
  };
  const RAILS = { 'r:gnd': ['b:GND', 'r:gnd', 'j'], 'r:5v': ['b:5V', 'r:5v', 'j'] };
  const PIN_NAME = t => t.replace(/^b:/, '').replace(/^D(\d+)$/, '$1').replace(/^GND\d$/, 'GND');

  // the bench of one lesson: parts for the circuit engine and every wire with its kind
  function bench(L) {
    const parts = [], wires = [];
    (L.parts || []).forEach(id => { const p = PARTS[id]; parts.push({ id, kind: p.kind }); (p.extra || []).forEach(r => parts.push({ id: r, kind: 'res' })); wires.push(...p.wires); });
    const used = new Set(wires.flat());
    Object.keys(RAILS).forEach(r => { if (used.has(r)) wires.unshift(RAILS[r]); });
    return { parts, wires };
  }

  // ---------------------------------------------------------------- running and checking
  // Runs a sketch for ms of virtual time; script(t) gives the inputs (button, knob, distance) at time t.
  function simulate(L, src, script, ms) {
    const c = Code.compile(src);
    if (c.errors.length) return { errors: c.errors, frames: [], serial: [] };
    const { parts, wires } = bench(L);
    let inputs = {};
    const m = Sim.Machine(c.prog, () => Sim.Circuit(parts, wires, m.st, inputs));
    m.start();
    const frames = [];
    for (let t = 0; t <= ms; t += 10) {
      inputs = (script && script(t)) || {};
      m.step(10);
      const s = Sim.Circuit(parts, wires, m.st, inputs).state();
      frames.push({ t, out: Object.assign({}, m.st.out), servo: Object.assign({}, m.st.servo), parts: s, lines: m.st.serial.length });
      if (m.st.error) break;
    }
    const err = m.st.error ? Code.why(m.st.error) : null;
    return { frames, serial: m.st.serial.slice(), error: err };
  }
  const at = (F, t) => F[Math.min(F.length - 1, Math.max(0, Math.round(t / 10)))] || { out: {}, servo: {}, parts: {} };
  const lit = id => f => (id === 'L' ? (f.out[13] || 0) > 0 : !!(f.parts[id] && f.parts[id].on));
  // stretches where pred stays the same: [{ v, t0, t1 }]
  function segs(F, pred, from = 0, to = 1e9) {
    const out = [];
    F.filter(f => f.t >= from && f.t <= to).forEach(f => { const v = pred(f); const l = out[out.length - 1]; if (l && l.v === v) l.t1 = f.t + 10; else out.push({ v, t0: f.t, t1: f.t + 10 }); });
    return out;
  }
  const nums = lines => lines.map(l => { const m = /-?\d+(\.\d+)?/.exec(l); return m ? +m[0] : null; }).filter(x => x !== null);
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  const burnt = F => F.some(f => Object.values(f.parts).some(s => s && s.burnt));
  // a blinking light: whole on and off stretches near the wanted lengths
  function blink(F, pred, onMs, offMs, who) {
    const s = segs(F, pred), full = s.slice(1, -1);
    const on = full.filter(x => x.v).map(x => x.t1 - x.t0), off = full.filter(x => !x.v).map(x => x.t1 - x.t0);
    if (!s.some(x => x.v)) return { ok: false, msg: `${who} لم تضئ أبداً.` };
    if (s.length === 1) return { ok: false, msg: `${who} تضيء ولا تنطفئ: بعد الإضاءة والانتظار ينقص أمر الإطفاء LOW ثم انتظار ثانٍ.` };
    if (!off.length || Math.max(...off) < 60) return { ok: false, msg: `${who} تنطفئ لجزء من الثانية فقط ثم تعود: بعد digitalWrite(..., LOW) ضع delay(${offMs}) وإلا عادت loop() وأضاءتها فوراً.` };
    if (!on.every(d => near(d, onMs, 120)) || !off.every(d => near(d, offMs, 120))) return { ok: false, msg: `${who} ترمش، لكن الأزمنة ليست ${onMs} مللي ثانية إضاءة و${offMs} إطفاء. قِست: ${on[0] || '?'} و${off[0] || '?'}.` };
    return { ok: true };
  }
  const ok = msg => ({ ok: true, msg });

  // ---------------------------------------------------------------- the course
  const UNITS = [
    { id: 'u1', title: 'المخارج الرقمية', sub: 'أول ضوء: اللوحة تتكلم' },
    { id: 'u2', title: 'المداخل الرقمية', sub: 'اللوحة تسمع الأزرار' },
    { id: 'u3', title: 'التناظري وPWM', sub: 'قيم بين 0 و1023 وإضاءة ناعمة' },
    { id: 'u4', title: 'الصوت والحركة', sub: 'جرس وسيرفو' },
    { id: 'u5', title: 'الحساسات الذكية', sub: 'المسافة بالموجات فوق الصوتية' },
    { id: 'u6', title: 'المحركات والمشروع النهائي', sub: 'كل ما تعلمته في جهاز واحد' },
  ];

  const LESSONS = [
    // ---------------------------------------------------------------- unit 1
    { id: 'blink', unit: 'u1', title: 'أول برنامج: لمبة ترمش', min: 6, parts: [],
      goal: 'تجعل لمبة L الموجودة على اللوحة تضيء ثانية وتنطفئ ثانية بلا توقف.',
      learn: ['كل برنامج Arduino له جزءان: setup() تعمل مرة واحدة عند التشغيل لتجهيز الأرجل، وloop() تتكرر بلا نهاية ما دامت اللوحة مغذّاة.', 'الرجل 13 موصولة بلمبة صغيرة على اللوحة اسمها L. نجعلها مخرجاً بـ pinMode، ثم نكتب عليها HIGH (5 فولت = تضيء) أو LOW (0 فولت = تنطفئ).', 'delay(1000) يوقف البرنامج 1000 مللي ثانية، أي ثانية كاملة. بدونه يحدث كل شيء أسرع من أن تراه عينك.'],
      ideas: ['setup()', 'loop()', 'pinMode', 'digitalWrite', 'delay'],
      task: ['أكمل loop(): أطفئ اللمبة بـ LOW', 'انتظر ثانية بعد الإطفاء', 'شغّل وراقب لمبة L على اللوحة في النموذج'],
      hints: ['الإضاءة مكتوبة لك. الإطفاء هو الأمر نفسه مع LOW بدل HIGH.', 'لو أطفأتها بلا delay بعدها، ستعود loop() وتضيئها فوراً، فلن ترى الإطفاء أبداً.', 'السطران الناقصان: digitalWrite(13, LOW); ثم delay(1000);'],
      think: 'اجعلها ترمش 4 مرات في الثانية. ما رقم delay الذي تحتاجه؟ ولماذا يصير الوميض «ثابتاً» للعين إذا جعلته 10؟',
      quiz: { q: 'كم مرة تعمل setup()؟', a: ['مرة واحدة عند التشغيل', 'في كل دورة مع loop()', 'كل ثانية'], c: 0, why: 'setup() للتجهيز مرة واحدة. ما يتكرر يوضع في loop().' },
      starter: `// الدرس 1: أول برنامج
// setup() تعمل مرة واحدة عند التشغيل
void setup() {
  pinMode(13, OUTPUT);     // الرجل 13 (لمبة L) صارت مخرجاً
}

// loop() تتكرر بلا توقف
void loop() {
  digitalWrite(13, HIGH);  // أضئ اللمبة
  delay(1000);             // انتظر ثانية
  // TODO: أطفئ اللمبة ثم انتظر ثانية
}
`,
      solution: `// الدرس 1: أول برنامج
// setup() تعمل مرة واحدة عند التشغيل
void setup() {
  pinMode(13, OUTPUT);     // الرجل 13 (لمبة L) صارت مخرجاً
}

// loop() تتكرر بلا توقف
void loop() {
  digitalWrite(13, HIGH);  // أضئ اللمبة
  delay(1000);             // انتظر ثانية
  digitalWrite(13, LOW);   // أطفئ اللمبة
  delay(1000);             // انتظر ثانية
}
`,
      run: 6000, check: R => { const b = blink(R.frames, lit('L'), 1000, 1000, 'لمبة L'); return b.ok ? ok('لمبة L ترمش: ثانية إضاءة وثانية إطفاء. هذا أول برنامج لك!') : b; } },

    { id: 'led', unit: 'u1', title: 'لمبة خارجية ومقاومة', min: 8, parts: ['red'],
      goal: 'تنقل الوميض إلى لمبة حمراء على لوحة التجارب، وتجعله أسرع مرتين.',
      learn: ['اللمبة (LED) لها رجل طويلة موجبة (الأنود) وقصيرة سالبة (الكاثود). التيار يمر في اتجاه واحد فقط، فإن عكستها لن تضيء.', 'رجل Arduino تعطي 5 فولت، واللمبة تحتاج نحو 2 فولت و20 مللي أمبير. المقاومة 220 أوم تأخذ الفرق وتحمي اللمبة والرجل معاً. بدونها تحترق اللمبة.', 'بدل كتابة الرقم 9 في كل سطر، نضعه في متغير اسمه led. لو نقلت اللمبة إلى رجل أخرى تغيّر سطراً واحداً فقط.'],
      ideas: ['int led = 9;', 'الأنود والكاثود', 'مقاومة 220 Ω', 'لوحة التجارب'],
      task: ['وصّل السلك من الرجل الصحيحة إلى اللمبة الحمراء (تبويب التوصيل)', 'استبدل الرقم 13 بالمتغير led في الأسطر الثلاثة', 'اجعلها ترمش أسرع: نصف ثانية إضاءة ونصف إطفاء'],
      hints: ['المتغير led معرّف لك في أعلى الكود وقيمته 9.', 'كل مكان كتبت فيه 13 صار يجب أن يكون led.', 'نصف ثانية = delay(500).'],
      think: 'لوحة التجارب: لماذا تتصل الثقوب الخمسة في العمود الواحد ببعضها، ولا تتصل بالعمود المجاور؟ ماذا يحدث لو وضعت رجلي اللمبة في العمود نفسه؟',
      quiz: { q: 'لماذا نضع مقاومة مع اللمبة؟', a: ['لتحدّ التيار فلا تحترق اللمبة ولا الرجل', 'لتجعل اللمبة أكثر إضاءة', 'لأن اللمبة تحتاج 5 فولت كاملة'], c: 0, why: 'المقاومة تأخذ الفولتات الزائدة وتحدّ التيار إلى حد آمن.' },
      starter: `// الدرس 2 · يبني على الدرس 1: نفس الوميض على لمبة خارجية
int led = 9;               // اللمبة الحمراء على الرجل 9

void setup() {
  pinMode(13, OUTPUT);     // TODO: استبدل 13 بـ led
}

void loop() {
  digitalWrite(13, HIGH);  // TODO: led بدل 13
  delay(1000);             // TODO: أسرع: نصف ثانية
  digitalWrite(13, LOW);
  delay(1000);
}
`,
      solution: `// الدرس 2 · يبني على الدرس 1: نفس الوميض على لمبة خارجية
int led = 9;               // اللمبة الحمراء على الرجل 9

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  digitalWrite(led, HIGH);
  delay(500);
  digitalWrite(led, LOW);
  delay(500);
}
`,
      run: 4000, check: R => { if (burnt(R.frames)) return { ok: false, msg: 'احترقت اللمبة! وصلت بلا مقاومة.' }; if (!R.frames.some(lit('red'))) return { ok: false, msg: 'اللمبة الحمراء على الرجل 9 لم تضئ. هل ما زال الكود يكتب على الرجل 13؟ استخدم المتغير led.' }; const b = blink(R.frames, lit('red'), 500, 500, 'اللمبة الحمراء'); return b.ok ? ok('اللمبة الحمراء ترمش مرتين في الثانية، والمتغير led جعل تغيير الرجل سطراً واحداً.') : b; } },

    { id: 'sos', unit: 'u1', title: 'إشارة استغاثة: الدوال والتكرار', min: 10, parts: ['red'],
      goal: 'ترسل اللمبة إشارة SOS بشفرة مورس: 3 قصيرة، 3 طويلة، 3 قصيرة، ثم صمت.',
      learn: ['الدالة (function) مجموعة أوامر لها اسم. كتبنا لك flash(ms): تضيء اللمبة ms مللي ثانية ثم تطفئها فترة قصيرة. تستدعيها بسطر واحد بدل أربعة.', 'حلقة for تكرر الأوامر عدداً محدداً: for (int i = 0; i < 3; i++) تعني «كرّر 3 مرات». المتغير i يعدّ 0 ثم 1 ثم 2.', 'هذا الدرس يأخذ وميض الدرس السابق كما هو ويضعه داخل دالة. لاحظ أن led وpinMode لم يتغيرا.'],
      ideas: ['void flash(int ms)', 'for (int i = 0; i < 3; i++)', 'إعادة استخدام الكود'],
      task: ['بعد الومضات القصيرة الثلاث أضف 3 ومضات طويلة: flash(600)', 'ثم 3 قصيرة مرة أخرى', 'ثم صمت ثانيتين: delay(2000)'],
      hints: ['انسخ سطر for الموجود وغيّر 200 إلى 600.', 'الترتيب: for قصيرة، for طويلة، for قصيرة، ثم delay(2000).', 'الشكل الكامل موجود في الحل إن احتجته بعد المحاولة.'],
      think: 'اكتب دالة جديدة letter(char c) تومض أي حرف. ما البيانات التي تحتاجها لكل حرف؟',
      quiz: { q: 'كم مرة تتكرر for (int i = 0; i < 3; i++)؟', a: ['3 مرات', '4 مرات', 'مرتين'], c: 0, why: 'i تأخذ 0 و1 و2، وعند 3 يصبح الشرط i < 3 خطأ فتتوقف.' },
      starter: `// الدرس 3 · يبني على الدرس 2: الوميض صار دالة
int led = 9;

void setup() {
  pinMode(led, OUTPUT);
}

// ومضة واحدة طولها ms ثم فاصل قصير
void flash(int ms) {
  digitalWrite(led, HIGH);
  delay(ms);
  digitalWrite(led, LOW);
  delay(200);
}

void loop() {
  for (int i = 0; i < 3; i++) flash(200);   // S
  // TODO: O = ثلاث ومضات طويلة flash(600)
  // TODO: S مرة أخرى
  // TODO: صمت ثانيتين
}
`,
      solution: `// الدرس 3 · يبني على الدرس 2: الوميض صار دالة
int led = 9;

void setup() {
  pinMode(led, OUTPUT);
}

// ومضة واحدة طولها ms ثم فاصل قصير
void flash(int ms) {
  digitalWrite(led, HIGH);
  delay(ms);
  digitalWrite(led, LOW);
  delay(200);
}

void loop() {
  for (int i = 0; i < 3; i++) flash(200);   // S
  for (int i = 0; i < 3; i++) flash(600);   // O
  for (int i = 0; i < 3; i++) flash(200);   // S
  delay(2000);                              // صمت
}
`,
      run: 9000, check: R => {
        const s = segs(R.frames, lit('red')), on = s.filter(x => x.v).map(x => x.t1 - x.t0).slice(0, 9), want = [200, 200, 200, 600, 600, 600, 200, 200, 200];
        if (on.length < 9) return { ok: false, msg: `رأيت ${on.length} ومضات فقط قبل التكرار. SOS تحتاج 9: ثلاث قصيرة وثلاث طويلة وثلاث قصيرة.` };
        const bad = want.findIndex((w, i) => !near(on[i], w, 60));
        if (bad >= 0) return { ok: false, msg: `الومضة رقم ${bad + 1} طولها ${on[bad]} مللي ثانية، والمطلوب ${want[bad]}. الترتيب: 200 ثلاثاً، 600 ثلاثاً، 200 ثلاثاً.` };
        const gap = s.filter(x => !x.v).map(x => x.t1 - x.t0);
        if (!gap.some(g => g >= 1800)) return { ok: false, msg: 'الومضات صحيحة، لكن ينقص الصمت بعد الإشارة: delay(2000) في آخر loop().' };
        return ok('SOS صحيحة! دالة واحدة وثلاث حلقات بدل 36 سطراً.');
      } },

    { id: 'traffic', unit: 'u1', title: 'إشارة المرور', min: 12, parts: ['red', 'yel', 'grn'],
      goal: 'ثلاث لمبات تعمل كإشارة مرور: أخضر 3 ثوانٍ، أصفر ثانية، أحمر 3 ثوانٍ، ولا تضيء اثنتان معاً.',
      learn: ['كل لمبة لها رجل ومقاومة، وكلها ترجع إلى خط الأرضي (−) في لوحة التجارب. خط الأرضي متصل بـ GND في Arduino بسلك واحد.', 'الدالة light(pin, ms) تطفئ اللمبات الثلاث ثم تضيء واحدة فقط. هكذا تضمن ألا تضيء اثنتان معاً مهما كان الترتيب.', 'هذا الدرس يجمع ما سبق: متغيرات للأرجل (الدرس 2) ودالة بمعامل (الدرس 3).'],
      ideas: ['عدة مخارج', 'دالة بمعاملين', 'خط الأرضي المشترك'],
      task: ['وصّل اللمبتين الصفراء والخضراء والأرضي', 'اجعل yel وgrn مخرجين في setup()', 'أكمل التسلسل في loop(): أخضر 3000، أصفر 1000، أحمر 3000'],
      hints: ['في setup() تحتاج pinMode لكل لمبة: red وyel وgrn.', 'في loop() ثلاثة أسطر فقط: light(grn, 3000); light(yel, 1000); light(red, 3000);', 'إن رأيت لمبتين معاً فتأكد أن الترتيب داخل light(): الإطفاء أولاً ثم الإضاءة.'],
      think: 'أضف زر مشاة لاحقاً: أين ستضع قراءته داخل هذا التسلسل الذي ينتظر 7 ثوانٍ؟ هذه مشكلة delay التي نحلها في الوحدة القادمة.',
      quiz: { q: 'لماذا نطفئ كل اللمبات في بداية light()؟', a: ['حتى لا تضيء لمبتان معاً', 'لأن pinMode يحتاج ذلك', 'لتوفير الذاكرة'], c: 0, why: 'الإطفاء أولاً يجعل كل حالة نظيفة مهما كانت الحالة السابقة.' },
      starter: `// الدرس 4 · يبني على الدرسين 2 و3: متغيرات للأرجل ودالة
int red = 9;
int yel = 10;
int grn = 11;

void setup() {
  pinMode(red, OUTPUT);
  // TODO: اجعل yel و grn مخرجين
}

// تطفئ الثلاث ثم تضيء واحدة ms مللي ثانية
void light(int pin, int ms) {
  digitalWrite(red, LOW);
  digitalWrite(yel, LOW);
  digitalWrite(grn, LOW);
  digitalWrite(pin, HIGH);
  delay(ms);
}

void loop() {
  // TODO: أخضر 3000، أصفر 1000، أحمر 3000
}
`,
      solution: `// الدرس 4 · يبني على الدرسين 2 و3: متغيرات للأرجل ودالة
int red = 9;
int yel = 10;
int grn = 11;

void setup() {
  pinMode(red, OUTPUT);
  pinMode(yel, OUTPUT);
  pinMode(grn, OUTPUT);
}

// تطفئ الثلاث ثم تضيء واحدة ms مللي ثانية
void light(int pin, int ms) {
  digitalWrite(red, LOW);
  digitalWrite(yel, LOW);
  digitalWrite(grn, LOW);
  digitalWrite(pin, HIGH);
  delay(ms);
}

void loop() {
  light(grn, 3000);
  light(yel, 1000);
  light(red, 3000);
}
`,
      run: 15000, check: R => {
        const F = R.frames, which = f => ['grn', 'yel', 'red'].filter(id => lit(id)(f)).join('+') || '-';
        if (F.some(f => which(f).includes('+'))) return { ok: false, msg: 'أضاءت لمبتان في الوقت نفسه. استخدم light() لكل خطوة، فهي تطفئ الكل أولاً.' };
        const s = segs(F, which).filter(x => x.v !== '-'), seq = s.map(x => x.v);
        if (!seq.includes('grn') || !seq.includes('yel')) return { ok: false, msg: 'لم أرَ الأخضر والأصفر يضيئان. هل جعلت yel وgrn مخرجين في setup()؟ وهل أكملت loop()؟' };
        const order = seq.slice(0, 3).join(' ← ');
        if (order !== 'grn ← yel ← red') return { ok: false, msg: 'الترتيب غير صحيح. المطلوب: أخضر ثم أصفر ثم أحمر.' };
        const d = s.slice(0, 3).map(x => x.t1 - x.t0);
        if (!near(d[0], 3000, 120) || !near(d[1], 1000, 120) || !near(d[2], 3000, 120)) return { ok: false, msg: `الأزمنة ${d.join(' و')} والمطلوب 3000 و1000 و3000.` };
        return ok('إشارة مرور تعمل! ثلاث لمبات بدالة واحدة.');
      } },

    // ---------------------------------------------------------------- unit 2
    { id: 'button', unit: 'u2', title: 'زر يتحكم في لمبة', min: 10, parts: ['red', 'btn'],
      goal: 'تضيء اللمبة الحمراء ما دام الزر مضغوطاً، وتنطفئ حين تتركه.',
      learn: ['الآن تقرأ اللوحة بدل أن تكتب: digitalRead(pin) تعيد HIGH أو LOW حسب الجهد على الرجل.', 'رجل غير موصولة بشيء «تطفو» وتقرأ قيماً عشوائية. INPUT_PULLUP يشغّل مقاومة داخلية تشدّ الرجل إلى HIGH. الزر يصل الرجل بالأرضي، فتقرأ LOW عند الضغط. منطق معكوس، لكنه لا يحتاج أي قطعة إضافية.', 'if (شرط) { ... } else { ... } يختار بين طريقين. المقارنة تكتب بـ == (علامتي يساوي)، أما = الواحدة فتغيّر القيمة.'],
      ideas: ['digitalRead', 'INPUT_PULLUP', 'if / else', '=='],
      task: ['وصّل الزر بالرجل 2', 'اقرأ الزر في loop(): إن كان LOW أضئ اللمبة', 'وإلا أطفئها. اضغط الزر في النموذج (أو مفتاح المسافة) وجرّب'],
      hints: ['الشرط: if (digitalRead(btn) == LOW)', 'داخل if: digitalWrite(led, HIGH); وداخل else: digitalWrite(led, LOW);', 'إن أضاءت اللمبة حين تترك الزر، فقد عكست المنطق: مع INPUT_PULLUP الضغط = LOW.'],
      think: 'لماذا لا نحتاج delay هنا؟ وماذا سيحدث لزمن الاستجابة لو أبقيت delay(500) من الدرس 2 داخل loop()؟',
      quiz: { q: 'مع INPUT_PULLUP، ماذا تقرأ الرجل والزر مضغوط؟', a: ['LOW', 'HIGH', 'قيمة عشوائية'], c: 0, why: 'الزر يصل الرجل بالأرضي، فيغلب الأرضي المقاومة الداخلية وتصير LOW.' },
      starter: `// الدرس 5 · يبني على الدرس 2: نفس اللمبة، والجديد زر
int led = 9;
int btn = 2;               // الزر على الرجل 2

void setup() {
  pinMode(led, OUTPUT);
  pinMode(btn, INPUT_PULLUP);  // مقاومة داخلية: الرجل HIGH إلا عند الضغط
}

void loop() {
  // TODO: إن كان digitalRead(btn) يساوي LOW أضئ led
  //       وإلا أطفئها
}
`,
      solution: `// الدرس 5 · يبني على الدرس 2: نفس اللمبة، والجديد زر
int led = 9;
int btn = 2;               // الزر على الرجل 2

void setup() {
  pinMode(led, OUTPUT);
  pinMode(btn, INPUT_PULLUP);  // مقاومة داخلية: الرجل HIGH إلا عند الضغط
}

void loop() {
  if (digitalRead(btn) == LOW) {
    digitalWrite(led, HIGH);   // مضغوط
  } else {
    digitalWrite(led, LOW);    // متروك
  }
}
`,
      run: 3500, script: t => ({ pressed: { btn: t >= 1000 && t < 2000 } }),
      check: R => {
        const a = lit('red')(at(R.frames, 600)), b = lit('red')(at(R.frames, 1600)), c = lit('red')(at(R.frames, 2800));
        if (!a && b && !c) return ok('اللمبة تتبع الزر تماماً. هذا أول مدخل تقرؤه!');
        if (a && !b && c) return { ok: false, msg: 'المنطق معكوس: اللمبة تضيء والزر متروك. مع INPUT_PULLUP القراءة LOW عند الضغط.' };
        if (!a && !b && !c) return { ok: false, msg: 'اللمبة لم تضئ عند الضغط. أكمل if في loop()، وتأكد من سلك الزر إلى الرجل 2.' };
        return { ok: false, msg: 'اللمبة لا تنطفئ حين تترك الزر. أضف else فيها digitalWrite(led, LOW).' };
      } },

    { id: 'counter', unit: 'u2', title: 'الشاشة التسلسلية: عدّاد الضغطات', min: 12, parts: ['red', 'btn'],
      goal: 'يعدّ البرنامج ضغطات الزر ويطبع العدد على الشاشة التسلسلية مرة واحدة لكل ضغطة.',
      learn: ['Serial.begin(9600) يفتح خط كلام مع الحاسوب، وSerial.println(x) يطبع سطراً تراه في تبويب «الشاشة». هي أهم أداة لكشف الأخطاء: اطبع القيم لترى ما يراه المتحكم.', 'لو طبعت كلما كان الزر مضغوطاً، ستطبع مئات الأسطر في ضغطة واحدة لأن loop() تدور آلاف المرات في الثانية. الحل: تذكّر القراءة السابقة في متغير last، واطبع فقط عند التغيّر من HIGH إلى LOW. هذا اسمه «كشف الحافة».', 'delay(20) بعد التغيّر يتجاهل ارتداد نقاط التلامس في الزر الحقيقي (Debounce).'],
      ideas: ['Serial.begin', 'Serial.println', 'كشف الحافة', 'count++'],
      task: ['أكمل الشرط: الآن LOW والسابق HIGH', 'زِد count واطبعه', 'في آخر loop() احفظ القراءة الحالية في last'],
      hints: ['الشرط: if (now == LOW && last == HIGH)', 'داخله: count++; Serial.print("Pressed: "); Serial.println(count);', 'آخر سطر في loop(): last = now;'],
      think: 'اطبع أيضاً الزمن بين ضغطتين بـ millis(). كيف تصنع منها لعبة «أسرع ضغطة»؟',
      quiz: { q: 'لماذا نحتاج المتغير last؟', a: ['لنطبع مرة واحدة لكل ضغطة لا في كل دورة', 'لأن Serial يحتاجه', 'لتسريع البرنامج'], c: 0, why: 'المقارنة بين القراءة الحالية والسابقة تكشف لحظة الضغط فقط.' },
      starter: `// الدرس 6 · يبني على الدرس 5: نفس الزر واللمبة، والجديد Serial
int led = 9;
int btn = 2;
int count = 0;             // عدد الضغطات
int last = HIGH;           // قراءة الزر في الدورة السابقة

void setup() {
  pinMode(led, OUTPUT);
  pinMode(btn, INPUT_PULLUP);
  Serial.begin(9600);      // افتح الشاشة التسلسلية
}

void loop() {
  int now = digitalRead(btn);
  digitalWrite(led, now == LOW);   // اللمبة تتبع الزر كما في الدرس 5
  // TODO: إن كان now == LOW و last == HIGH: زِد count واطبعه ثم delay(20)
  // TODO: احفظ now في last
}
`,
      solution: `// الدرس 6 · يبني على الدرس 5: نفس الزر واللمبة، والجديد Serial
int led = 9;
int btn = 2;
int count = 0;             // عدد الضغطات
int last = HIGH;           // قراءة الزر في الدورة السابقة

void setup() {
  pinMode(led, OUTPUT);
  pinMode(btn, INPUT_PULLUP);
  Serial.begin(9600);      // افتح الشاشة التسلسلية
}

void loop() {
  int now = digitalRead(btn);
  digitalWrite(led, now == LOW);   // اللمبة تتبع الزر كما في الدرس 5
  if (now == LOW && last == HIGH) {
    count++;
    Serial.print("Pressed: ");
    Serial.println(count);
    delay(20);             // تجاهل ارتداد الزر
  }
  last = now;
}
`,
      run: 3000, script: t => ({ pressed: { btn: (t >= 500 && t < 700) || (t >= 1200 && t < 1400) || (t >= 1900 && t < 2100) } }),
      check: R => {
        const n = nums(R.serial);
        if (!R.serial.length) return { ok: false, msg: 'لم يُطبع شيء. هل أكملت الشرط وكتبت Serial.println(count)؟' };
        if (R.serial.length > 10) return { ok: false, msg: `طُبع ${R.serial.length} سطراً لثلاث ضغطات فقط. اطبع عند الحافة فقط (now == LOW && last == HIGH)، ولا تنسَ last = now; في آخر loop().` };
        if (n[n.length - 1] !== 3) return { ok: false, msg: `ضغطتُ 3 مرات وآخر رقم مطبوع ${n[n.length - 1]}. راجع count++.` };
        return ok('ثلاث ضغطات، ثلاثة أسطر بالضبط. صرت ترى ما يراه المتحكم.');
      } },

    { id: 'toggle', unit: 'u2', title: 'مفتاح تبديل بضغطة', min: 10, parts: ['red', 'btn'],
      goal: 'ضغطة تضيء اللمبة وتبقيها مضاءة، والضغطة التالية تطفئها.',
      learn: ['في الدرس السابق كشفنا لحظة الضغط. هنا نستخدم اللحظة نفسها لقلب حالة: متغير منطقي state يصير عكسه بـ state = !state.', 'bool متغير له قيمتان فقط: true أو false. علامة ! تعني «عكس».', 'اللمبة الآن لا تتبع الزر مباشرة، بل تتبع state. هذا الفرق بين «زر ضغاط» و«مفتاح» تصنعه بالبرمجة لا بالقطع.'],
      ideas: ['bool', 'state = !state', 'الحالة (state)'],
      task: ['عند الحافة اقلب state', 'اكتب state على اللمبة في كل دورة', 'احذف سطر اللمبة التي تتبع الزر'],
      hints: ['داخل شرط الحافة: state = !state;', 'خارج الشرط: digitalWrite(led, state);', 'سطر digitalWrite(led, now == LOW) من الدرس السابق يجب أن يُحذف.'],
      think: 'غيّر الكود لثلاث حالات: مطفأة، ثم ترمش، ثم مضاءة. كيف تعدّ الحالات بدل true/false؟',
      quiz: { q: 'إذا كانت state = true، ماذا تصبح بعد state = !state؟', a: ['false', 'true', '1'], c: 0, why: '! تقلب القيمة المنطقية.' },
      starter: `// الدرس 7 · يبني على الدرس 6: نفس كشف الحافة، والجديد حالة تُحفظ
int led = 9;
int btn = 2;
int last = HIGH;
bool state = false;        // هل اللمبة مضاءة؟

void setup() {
  pinMode(led, OUTPUT);
  pinMode(btn, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  int now = digitalRead(btn);
  digitalWrite(led, now == LOW);   // TODO: احذف هذا السطر
  if (now == LOW && last == HIGH) {
    // TODO: اقلب state
    Serial.println(state);
    delay(20);
  }
  last = now;
  // TODO: اكتب state على اللمبة
}
`,
      solution: `// الدرس 7 · يبني على الدرس 6: نفس كشف الحافة، والجديد حالة تُحفظ
int led = 9;
int btn = 2;
int last = HIGH;
bool state = false;        // هل اللمبة مضاءة؟

void setup() {
  pinMode(led, OUTPUT);
  pinMode(btn, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  int now = digitalRead(btn);
  if (now == LOW && last == HIGH) {
    state = !state;        // اقلب الحالة
    Serial.println(state);
    delay(20);
  }
  last = now;
  digitalWrite(led, state);
}
`,
      run: 3500, script: t => ({ pressed: { btn: (t >= 500 && t < 700) || (t >= 2000 && t < 2200) } }),
      check: R => {
        const a = lit('red')(at(R.frames, 300)), b = lit('red')(at(R.frames, 1500)), c = lit('red')(at(R.frames, 3200));
        if (!a && b && !c) return ok('مفتاح حقيقي: ضغطة تضيء وضغطة تطفئ.');
        if (!b) return { ok: false, msg: 'بعد الضغطة الأولى وترك الزر يجب أن تبقى اللمبة مضاءة. هل تكتب state على اللمبة وتحذف السطر الذي يتبع الزر؟' };
        return { ok: false, msg: 'الضغطة الثانية لم تطفئ اللمبة. اقلب الحالة بـ state = !state داخل شرط الحافة.' };
      } },

    // ---------------------------------------------------------------- unit 3
    { id: 'pot', unit: 'u3', title: 'قراءة المقاومة المتغيرة', min: 8, parts: ['pot'],
      goal: 'تقرأ المقاومة المتغيرة على A0 وتطبع رقمها بين 0 و1023.',
      learn: ['المقاومة المتغيرة مقسّم جهد: طرف إلى 5V وطرف إلى GND، والطرف الأوسط يعطي جهداً بين 0 و5 فولت حسب دوران المقبض.', 'analogRead(A0) يحوّل الجهد إلى رقم من 0 (صفر فولت) إلى 1023 (5 فولت). المحوّل دقته 10 بت، أي 1024 مستوى.', 'نستخدم Serial من الدرس 6 لنرى الرقم. القراءة كل 100 مللي ثانية تكفي، وإلا امتلأت الشاشة.'],
      ideas: ['analogRead', 'A0', '0 إلى 1023', 'مقسّم الجهد'],
      task: ['وصّل الطرف الأوسط بـ A0 والطرفين بـ 5V وGND', 'اقرأ A0 في متغير value', 'اطبعه ثم انتظر 100 مللي ثانية. أدر المقبض وراقب الرقم'],
      hints: ['int value = analogRead(A0);', 'Serial.println(value);', 'delay(100); في آخر loop().'],
      think: 'كم فولت يقابل الرقم 512؟ اكتب سطراً يطبع الجهد بالفولت بدل الرقم.',
      quiz: { q: 'المقبض في المنتصف تماماً. ماذا يطبع analogRead تقريباً؟', a: ['512', '255', '5'], c: 0, why: 'نصف 5 فولت يقابل نصف 1023.' },
      starter: `// الدرس 8 · يبني على الدرس 6: Serial لرؤية ما يقرؤه المتحكم
int knob = A0;             // الطرف الأوسط للمقاومة المتغيرة

void setup() {
  Serial.begin(9600);
}

void loop() {
  // TODO: اقرأ knob بـ analogRead في متغير value
  // TODO: اطبع value ثم انتظر 100
}
`,
      solution: `// الدرس 8 · يبني على الدرس 6: Serial لرؤية ما يقرؤه المتحكم
int knob = A0;             // الطرف الأوسط للمقاومة المتغيرة

void setup() {
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(knob);   // 0..1023
  Serial.println(value);
  delay(100);
}
`,
      run: 3000, script: t => ({ knob: { pot: t < 1500 ? 0.25 : 0.75 } }),
      check: R => {
        if (!R.serial.length) return { ok: false, msg: 'لم يُطبع شيء. اقرأ القيمة واطبعها بـ Serial.println.' };
        const mid = R.frames.find(f => f.t >= 1400).lines, A = nums(R.serial.slice(0, mid)), B = nums(R.serial);
        const a = A[A.length - 1], b = B[B.length - 1];
        if (R.serial.length > 60) return { ok: false, msg: 'الشاشة تمتلئ بسرعة كبيرة. أضف delay(100) في آخر loop().' };
        if (!near(a, 256, 25) || !near(b, 767, 25)) return { ok: false, msg: `أدرتُ المقبض إلى الربع ثم ثلاثة الأرباع، فطبعتَ ${a} و${b}. المتوقع نحو 256 و767. هل تقرأ A0؟` };
        return ok(`قرأت ${a} ثم ${b}. صار المتحكم يرى قيماً بين 0 و1023 لا HIGH وLOW فقط.`);
      } },

    { id: 'fade', unit: 'u3', title: 'التخفيت بـ PWM', min: 10, parts: ['red'],
      goal: 'تضيء اللمبة الحمراء تدريجياً حتى أقصى إضاءة، ثم تخفت تدريجياً، بلا توقف.',
      learn: ['Arduino لا يخرج جهداً بين 0 و5 حقاً. PWM يشغّل الرجل ويطفئها مئات المرات في الثانية، ونسبة زمن التشغيل تحدد الإضاءة التي تراها.', 'analogWrite(pin, x) يأخذ x من 0 (مطفأ) إلى 255 (كامل). يعمل فقط على الأرجل التي بجانبها ~ : 3 و5 و6 و9 و10 و11. لهذا اخترنا الرجل 9 للمبة الحمراء منذ الدرس 2.', 'for التي تعلمتها في الدرس 3 تعدّ هنا من 0 إلى 255 بدل 3 مرات.'],
      ideas: ['analogWrite', 'PWM ~', 'for تصاعدية وتنازلية'],
      task: ['أكمل الحلقة الثانية: من 255 نزولاً إلى 0', 'استخدم analogWrite داخلها', 'انتظر 5 مللي ثانية في كل خطوة'],
      hints: ['الحلقة التنازلية: for (int b = 255; b >= 0; b--)', 'داخلها: analogWrite(led, b); delay(5);', 'إن لم تتغير الإضاءة فتأكد أن led = 9 (رجل PWM).'],
      think: 'العين لا ترى الإضاءة بشكل خطي. جرّب b * b / 255 بدل b. هل صار التخفيت أنعم؟',
      quiz: { q: 'أي رجل لا تصلح لـ analogWrite على Uno؟', a: ['8', '9', '10'], c: 0, why: 'الأرجل التي تدعم PWM عليها ~ : 3 و5 و6 و9 و10 و11.' },
      starter: `// الدرس 9 · يبني على الدرسين 2 و3: نفس اللمبة، و for تعدّ إلى 255
int led = 9;               // رجل ~ تدعم PWM

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  for (int b = 0; b <= 255; b++) {   // تصاعد
    analogWrite(led, b);
    delay(5);
  }
  // TODO: حلقة تنازلية من 255 إلى 0
}
`,
      solution: `// الدرس 9 · يبني على الدرسين 2 و3: نفس اللمبة، و for تعدّ إلى 255
int led = 9;               // رجل ~ تدعم PWM

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  for (int b = 0; b <= 255; b++) {   // تصاعد
    analogWrite(led, b);
    delay(5);
  }
  for (int b = 255; b >= 0; b--) {   // تنازل
    analogWrite(led, b);
    delay(5);
  }
}
`,
      run: 6000, check: R => {
        const v = R.frames.map(f => f.out[9] || 0), drops = v.filter((x, i) => i && x < v[i - 1] - 0 && v[i - 1] - x < 40).length;
        if (new Set(v).size < 20) return { ok: false, msg: 'الإضاءة لا تتدرج. استخدم analogWrite داخل الحلقة على الرجل 9.' };
        if (drops < 20) return { ok: false, msg: 'اللمبة تضيء تدريجياً ثم تنطفئ فجأة. أضف الحلقة التنازلية من 255 إلى 0.' };
        return ok('تنفّس ناعم: صعوداً ونزولاً بـ 256 درجة إضاءة.');
      } },

    { id: 'dimmer', unit: 'u3', title: 'المقبض يتحكم في الإضاءة', min: 10, parts: ['red', 'pot'],
      goal: 'تدوير المقبض يغيّر إضاءة اللمبة الحمراء من مطفأة إلى كاملة.',
      learn: ['هنا يلتقي الدرسان 8 و9: القراءة من 0 إلى 1023، والكتابة من 0 إلى 255.', 'map(x, 0, 1023, 0, 255) تحوّل رقماً من مدى إلى مدى آخر بالتناسب. ستستخدمها في كل مشروع تقريباً: حساس إلى سرعة، مقبض إلى زاوية.', 'هذا أول «نظام تحكم» حقيقي: مدخل، ثم حساب، ثم مخرج، في كل دورة.'],
      ideas: ['map()', 'مدخل ← حساب ← مخرج'],
      task: ['حوّل value إلى bright بـ map', 'اكتب bright على اللمبة بـ analogWrite', 'أدر المقبض في النموذج وراقب'],
      hints: ['int bright = map(value, 0, 1023, 0, 255);', 'analogWrite(led, bright);', 'لماذا لا نقسم على 4 فقط؟ جرّب: value / 4 تعطي النتيجة نفسها تقريباً، لكن map تصلح لأي مدى.'],
      think: 'اعكس الاتجاه: المقبض لليمين يطفئ اللمبة. ما الذي تغيّره في map فقط؟',
      quiz: { q: 'ماذا تعيد map(512, 0, 1023, 0, 255)؟', a: ['نحو 127', '512', '255'], c: 0, why: 'المنتصف في المدى الأول يقابل المنتصف في الثاني.' },
      starter: `// الدرس 10 · يبني على الدرسين 8 و9: القراءة والكتابة معاً
int led = 9;
int knob = A0;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(knob);              // من الدرس 8
  // TODO: int bright = map(...) من 0..1023 إلى 0..255
  // TODO: analogWrite(led, bright)          // من الدرس 9
  Serial.println(value);
  delay(20);
}
`,
      solution: `// الدرس 10 · يبني على الدرسين 8 و9: القراءة والكتابة معاً
int led = 9;
int knob = A0;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(knob);              // من الدرس 8
  int bright = map(value, 0, 1023, 0, 255);  // تحويل المدى
  analogWrite(led, bright);                  // من الدرس 9
  Serial.println(value);
  delay(20);
}
`,
      run: 2200, script: t => ({ knob: { pot: t < 1000 ? 0.2 : 0.8 } }),
      check: R => {
        const a = at(R.frames, 900).out[9] || 0, b = at(R.frames, 2000).out[9] || 0;
        if (!near(a, 51, 8) || !near(b, 204, 8)) return { ok: false, msg: `المقبض على 20% أعطى إضاءة ${a} وعلى 80% أعطى ${b}. المتوقع نحو 51 و204. حوّل القراءة بـ map واكتبها بـ analogWrite.` };
        return ok('المقبض يقود الإضاءة. هذا نظام تحكم كامل في ثلاثة أسطر.');
      } },

    { id: 'night', unit: 'u3', title: 'ضوء ليلي ذكي', min: 12, parts: ['red', 'ldr'],
      goal: 'تضيء اللمبة وحدها عندما يحلّ الظلام، وتنطفئ في النور.',
      learn: ['حساس الضوء LDR مقاومة تقلّ كلما زاد الضوء. مع مقاومة 10k ثابتة يصنع مقسّم جهد مثل المقبض تماماً، فتقرؤه بـ analogRead على A1.', 'في النور تقرأ رقماً كبيراً، وفي الظلام رقماً صغيراً. نقارن بعتبة DARK. الثابت const لا يتغير أثناء التشغيل، ووضعه في أعلى الكود يسهّل ضبطه.', 'اطبع القراءات أولاً (الدرس 8) لتعرف أرقام غرفتك، ثم اختر العتبة. هكذا يعمل المهندسون: قِس ثم قرّر.'],
      ideas: ['LDR', 'const int', 'العتبة', 'if مع رقم'],
      task: ['وصّل LDR بـ A1', 'إن كانت light أقل من DARK أضئ اللمبة', 'وإلا أطفئها. شغّل البرنامج ثم اجعلها ليلاً وأطفئ المصباح، أو غطِّ الحساس بيدك، وراقب اللمبة'],
      hints: ['if (light < DARK) { digitalWrite(led, HIGH); } else { digitalWrite(led, LOW); }', 'العتبة 300 مكتوبة لك في الثابت DARK.', 'إن انعكس السلوك فقد قلبت علامة المقارنة.'],
      think: 'عند الغروب تتذبذب القراءة حول 300 فترمش اللمبة. كيف تمنع ذلك بعتبتين، واحدة للإضاءة وأخرى للإطفاء؟',
      quiz: { q: 'ماذا يحدث لمقاومة LDR في الظلام؟', a: ['تزيد', 'تقلّ', 'لا تتغير'], c: 0, why: 'LDR يوصل التيار أفضل كلما سقط عليه ضوء أكثر.' },
      starter: `// الدرس 11 · يبني على الدرسين 5 و10: if مع قراءة تناظرية
int led = 9;
int sensor = A1;           // حساس الضوء
const int DARK = 300;      // أقل من هذا = ظلام

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(sensor);
  Serial.println(light);
  // TODO: إن كانت light أقل من DARK أضئ led، وإلا أطفئها
  delay(50);
}
`,
      solution: `// الدرس 11 · يبني على الدرسين 5 و10: if مع قراءة تناظرية
int led = 9;
int sensor = A1;           // حساس الضوء
const int DARK = 300;      // أقل من هذا = ظلام

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(sensor);
  Serial.println(light);
  if (light < DARK) {
    digitalWrite(led, HIGH);   // ظلام
  } else {
    digitalWrite(led, LOW);    // نور
  }
  delay(50);
}
`,
      run: 3000, script: t => ({ knob: { ldr: t < 1500 ? 0.9 : 0.1 } }),
      check: R => {
        const a = lit('red')(at(R.frames, 1300)), b = lit('red')(at(R.frames, 2800));
        if (!a && b) return ok('في النور مطفأة، وفي الظلام تضيء وحدها.');
        if (a && !b) return { ok: false, msg: 'السلوك معكوس: تضيء في النور. الظلام = رقم صغير، فالشرط light < DARK.' };
        return { ok: false, msg: 'اللمبة لا تتغير مع الضوء. أضف if تقارن light بـ DARK.' };
      } },

    // ---------------------------------------------------------------- unit 4
    { id: 'alarm', unit: 'u4', title: 'جرس الإنذار', min: 10, parts: ['red', 'btn', 'buz'],
      goal: 'ما دام زر الإنذار مضغوطاً يصفّر الجرس وتومض اللمبة معه، وعند تركه يسكت كل شيء.',
      learn: ['الجرس الفعّال (Active Buzzer) يصفّر وحده ما دام عليه 5 فولت، فتشغّله بـ digitalWrite مثل اللمبة. tone(pin, freq) تعطيه نغمة بتردد تختاره.', 'الدالة beep() تجمع الجرس واللمبة معاً، كما جمعت light() اللمبات في الدرس 4.', 'قراءة الزر من الدرس 5 تقرر هل نستدعي beep() أم نطفئ.'],
      ideas: ['Buzzer', 'tone / noTone', 'دالة تجمع مخرجين'],
      task: ['وصّل الجرس بالرجل 8', 'أكمل beep(): شغّل الجرس واللمبة 150، ثم أطفئهما 150', 'استدعِ beep() عند الضغط'],
      hints: ['داخل beep(): digitalWrite(buzzer, HIGH); digitalWrite(led, HIGH); delay(150); ثم LOW للاثنين وdelay(150);', 'في loop(): if (digitalRead(btn) == LOW) beep(); else { ... }', 'في else أطفئ الجرس واللمبة.'],
      think: 'اجعل الإنذار يستمر 10 ثوانٍ بعد ضغطة واحدة، حتى لو تُرك الزر. أي درس سابق يساعدك؟',
      quiz: { q: 'ما الفرق بين الجرس الفعّال والسلبي؟', a: ['الفعّال يصفّر وحده بـ 5 فولت، والسلبي يحتاج إشارة متقطعة', 'لا فرق', 'السلبي أعلى صوتاً دائماً'], c: 0, why: 'الفعّال فيه مذبذب داخلي. السلبي سمّاعة صغيرة تحتاج tone().' },
      starter: `// الدرس 12 · يبني على الدرسين 4 و5: زر، ودالة تجمع مخرجين
int led = 9;
int btn = 2;
int buzzer = 8;

void setup() {
  pinMode(led, OUTPUT);
  pinMode(buzzer, OUTPUT);
  pinMode(btn, INPUT_PULLUP);
}

// صفّرة واحدة مع ومضة
void beep() {
  // TODO: الجرس واللمبة HIGH، انتظر 150، ثم LOW، انتظر 150
}

void loop() {
  if (digitalRead(btn) == LOW) {
    // TODO: استدعِ beep()
  } else {
    digitalWrite(buzzer, LOW);
    digitalWrite(led, LOW);
  }
}
`,
      solution: `// الدرس 12 · يبني على الدرسين 4 و5: زر، ودالة تجمع مخرجين
int led = 9;
int btn = 2;
int buzzer = 8;

void setup() {
  pinMode(led, OUTPUT);
  pinMode(buzzer, OUTPUT);
  pinMode(btn, INPUT_PULLUP);
}

// صفّرة واحدة مع ومضة
void beep() {
  digitalWrite(buzzer, HIGH);
  digitalWrite(led, HIGH);
  delay(150);
  digitalWrite(buzzer, LOW);
  digitalWrite(led, LOW);
  delay(150);
}

void loop() {
  if (digitalRead(btn) == LOW) {
    beep();
  } else {
    digitalWrite(buzzer, LOW);
    digitalWrite(led, LOW);
  }
}
`,
      run: 4200, script: t => ({ pressed: { btn: t >= 1000 && t < 3000 } }),
      check: R => {
        const buz = f => !!(f.parts.buz && f.parts.buz.on), during = segs(R.frames, buz, 1000, 3000).filter(x => x.v).length;
        if (R.frames.some(f => f.t < 950 && buz(f)) || R.frames.some(f => f.t > 3400 && buz(f))) return { ok: false, msg: 'الجرس يصفّر والزر متروك. أطفئه في else.' };
        if (during < 3) return { ok: false, msg: `أثناء الضغط صفّر الجرس ${during} مرة فقط. أكمل beep() واستدعها عند الضغط.` };
        if (!R.frames.some(f => f.t > 1000 && f.t < 3000 && lit('red')(f))) return { ok: false, msg: 'الجرس يعمل، لكن اللمبة لا تومض معه. أضفها في beep().' };
        return ok(`إنذار كامل: ${during} صفّرات مع ومضات، ويسكت حين تترك الزر.`);
      } },

    { id: 'servo', unit: 'u4', title: 'السيرفو: حركة بزاوية', min: 10, parts: ['srv'],
      goal: 'تتحرك ذراع السيرفو ببطء من 0 إلى 180 درجة ثم تعود، بلا توقف.',
      learn: ['السيرفو محرك صغير مع ترس وحساس زاوية بداخله. تقول له الزاوية فيذهب إليها ويثبت. هو ذراع الروبوت ورأسه وبوابته.', 'مكتبة Servo تريحك من الإشارة: Servo arm; ثم arm.attach(6); ثم arm.write(90);. #include يضيف المكتبة إلى برنامجك.', 'أسلاكه ثلاثة: البني أرضي، الأحمر 5 فولت، البرتقالي الإشارة. الحركة نفسها حلقتا for من درس التخفيت، لكن من 0 إلى 180.'],
      ideas: ['#include <Servo.h>', 'Servo', 'attach / write', 'الزاوية 0–180'],
      task: ['وصّل سلك الإشارة بالرجل 6', 'أكمل الحلقة التنازلية من 180 إلى 0', 'اكتب الزاوية بـ arm.write'],
      hints: ['for (int a = 180; a >= 0; a--)', 'داخلها: arm.write(a); delay(10);', 'هي نفس حلقتي الدرس 9 مع 180 بدل 255.'],
      think: 'السيرفو يسحب تياراً عالياً لحظة الحركة. لماذا يعيد Arduino التشغيل أحياناً حين يتغذى السيرفو من اللوحة نفسها؟',
      quiz: { q: 'ماذا تفعل arm.write(90)؟', a: ['تحرّك الذراع إلى زاوية 90 وتثبتها', 'تدوّر المحرك 90 دورة', 'تضبط السرعة على 90'], c: 0, why: 'السيرفو العادي يذهب إلى زاوية ويثبت عليها.' },
      starter: `// الدرس 13 · يبني على الدرس 9: نفس حلقتي for، والمخرج زاوية
#include <Servo.h>
Servo arm;                 // ذراع السيرفو

void setup() {
  arm.attach(6);           // سلك الإشارة على الرجل 6
}

void loop() {
  for (int a = 0; a <= 180; a++) {   // ذهاب
    arm.write(a);
    delay(10);
  }
  // TODO: إياب من 180 إلى 0
}
`,
      solution: `// الدرس 13 · يبني على الدرس 9: نفس حلقتي for، والمخرج زاوية
#include <Servo.h>
Servo arm;                 // ذراع السيرفو

void setup() {
  arm.attach(6);           // سلك الإشارة على الرجل 6
}

void loop() {
  for (int a = 0; a <= 180; a++) {   // ذهاب
    arm.write(a);
    delay(10);
  }
  for (int a = 180; a >= 0; a--) {   // إياب
    arm.write(a);
    delay(10);
  }
}
`,
      run: 5000, check: R => {
        const ang = R.frames.map(f => (f.parts.srv && f.parts.srv.angle) ?? null).filter(x => x !== null);
        if (!ang.length) return { ok: false, msg: 'السيرفو لا يتحرك. هل وصّلت الإشارة بالرجل 6 والأحمر بـ 5V والبني بـ GND؟' };
        const back = ang.filter((x, i) => i && x < ang[i - 1] && ang[i - 1] - x < 20).length;
        if (Math.max(...ang) < 175) return { ok: false, msg: 'الذراع لا تصل إلى 180 درجة.' };
        if (back < 30) return { ok: false, msg: 'الذراع تذهب ببطء ثم تقفز إلى الصفر. أضف حلقة الإياب من 180 إلى 0.' };
        return ok('الذراع تمسح نصف دائرة ذهاباً وإياباً بنعومة.');
      } },

    { id: 'knobservo', unit: 'u4', title: 'ذراع تتبع المقبض', min: 8, parts: ['pot', 'srv'],
      goal: 'تدوير المقبض يحرّك ذراع السيرفو إلى الزاوية نفسها، مثل ذراع آلية تتحكم بها يدوياً.',
      learn: ['هذا الدرس هو الدرس 10 نفسه بمخرج مختلف: map من 0..1023 إلى 0..180 بدل 0..255.', 'لاحظ كيف صار الكود يتكوّن من قطع تعرفها: قراءة (الدرس 8)، تحويل (الدرس 10)، كتابة (الدرس 13). البرمجة تركيب قطع صغيرة مفهومة.', 'delay(15) يعطي السيرفو وقتاً ليصل قبل الأمر التالي.'],
      ideas: ['map إلى زاوية', 'تركيب الدروس'],
      task: ['حوّل value إلى angle بـ map', 'اكتب angle على السيرفو', 'أدر المقبض في النموذج'],
      hints: ['int angle = map(value, 0, 1023, 0, 180);', 'arm.write(angle);', 'نفس سطر الدرس 10 مع 180 بدل 255.'],
      think: 'ذراع روبوت حقيقية لها 4 سيرفوهات. كم مقبضاً تحتاج؟ وكم رجلاً تناظرية في Uno؟',
      quiz: { q: 'المقبض في الربع الأول (256). أين الذراع تقريباً؟', a: ['45 درجة', '90 درجة', '256 درجة'], c: 0, why: 'ربع المدى الأول يقابل ربع 180.' },
      starter: `// الدرس 14 · يبني على الدروس 8 و10 و13
#include <Servo.h>
Servo arm;
int knob = A0;

void setup() {
  arm.attach(6);
}

void loop() {
  int value = analogRead(knob);
  // TODO: int angle = map(...) إلى 0..180
  // TODO: arm.write(angle)
  delay(15);
}
`,
      solution: `// الدرس 14 · يبني على الدروس 8 و10 و13
#include <Servo.h>
Servo arm;
int knob = A0;

void setup() {
  arm.attach(6);
}

void loop() {
  int value = analogRead(knob);
  int angle = map(value, 0, 1023, 0, 180);
  arm.write(angle);
  delay(15);
}
`,
      run: 3000, script: t => ({ knob: { pot: t < 1000 ? 0 : t < 2000 ? 1 : 0.5 } }),
      check: R => {
        const A = t => (at(R.frames, t).parts.srv || {}).angle ?? -1, a = A(900), b = A(1900), c = A(2900);
        if (a <= 3 && b >= 177 && near(c, 90, 4)) return ok('الذراع تتبع يدك: 0 ثم 180 ثم 90.');
        if (a < 0 && b < 0) return { ok: false, msg: 'السيرفو لم يتلقَّ أي زاوية. احسب angle بـ map واكتبها بـ arm.write(angle).' };
        return { ok: false, msg: `المقبض على 0 ثم الأقصى ثم المنتصف أعطى زوايا ${a} و${b} و${c}. المتوقع 0 و180 و90.` };
      } },

    // ---------------------------------------------------------------- unit 5
    { id: 'sonar', unit: 'u5', title: 'قياس المسافة بالموجات', min: 12, parts: ['son'],
      goal: 'تقيس المسافة بحساس HC-SR04 وتطبعها بالسنتيمتر.',
      learn: ['الحساس يطلق نبضة صوت لا تسمعها (40 كيلوهرتز) ويستقبل صداها. نحن نرسل نبضة قصيرة على Trig، ثم نقيس كم بقيت رجل Echo مرتفعة بـ pulseIn.', 'الصوت يقطع نحو 0.034 سم في الميكروثانية، والنبضة تذهب وتعود، لذلك: المسافة = الزمن ÷ 58 تقريباً.', 'نضع القياس في دالة تعيد رقماً: long readCm(). الدالة التي تعيد قيمة تبدأ بنوعها بدل void، وتنتهي بـ return.'],
      ideas: ['pulseIn', 'Trig / Echo', 'دالة تعيد قيمة', 'return'],
      task: ['وصّل Trig بالرجل 7 وEcho بالرجل 12', 'أكمل readCm(): احسب cm من duration', 'اطبع المسافة كل 200 مللي ثانية. حرّك العائق في النموذج'],
      hints: ['long cm = duration / 58;', 'return cm; في آخر الدالة.', 'في loop(): Serial.println(readCm());'],
      think: 'الحساس لا يرى الأسطح المائلة ولا الإسفنج جيداً. لماذا؟ وما الذي يعود إليه من الصوت؟',
      quiz: { q: 'لماذا نقسم على 2 (ضمن الرقم 58)؟', a: ['لأن الصوت يذهب إلى العائق ويعود', 'لأن الحساس له سمّاعتان', 'لتحويل المتر إلى سنتيمتر'], c: 0, why: 'الزمن المقاس هو زمن الذهاب والإياب معاً.' },
      starter: `// الدرس 15 · يبني على الدرس 8 (Serial) والدرس 3 (الدوال)
int trig = 7;
int echo = 12;

void setup() {
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  Serial.begin(9600);
}

// تعيد المسافة بالسنتيمتر
long readCm() {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);      // نبضة 10 ميكروثانية
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long duration = pulseIn(echo, HIGH);
  // TODO: احسب cm = duration / 58 ثم أعدها بـ return
}

void loop() {
  // TODO: اطبع readCm() ثم انتظر 200
}
`,
      solution: `// الدرس 15 · يبني على الدرس 8 (Serial) والدرس 3 (الدوال)
int trig = 7;
int echo = 12;

void setup() {
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  Serial.begin(9600);
}

// تعيد المسافة بالسنتيمتر
long readCm() {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);      // نبضة 10 ميكروثانية
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long duration = pulseIn(echo, HIGH);
  long cm = duration / 58;
  return cm;
}

void loop() {
  Serial.print("cm: ");
  Serial.println(readCm());
  delay(200);
}
`,
      run: 3000, script: t => ({ dist: t < 1500 ? 40 : 120 }),
      check: R => {
        if (!R.serial.length) return { ok: false, msg: 'لم يُطبع شيء. اطبع readCm() في loop().' };
        const mid = R.frames.find(f => f.t >= 1400).lines, A = nums(R.serial.slice(0, mid)), B = nums(R.serial), a = A[A.length - 1], b = B[B.length - 1];
        if (!near(a, 40, 2) || !near(b, 120, 2)) return { ok: false, msg: `العائق على 40 ثم 120 سم، وطبعتَ ${a} و${b}. هل قسمت duration على 58 وأعدت النتيجة؟ وهل Trig على 7 وEcho على 12؟` };
        return ok(`يقيس ${a} سم ثم ${b} سم. صار لروبوتك عينان.`);
      } },

    { id: 'parking', unit: 'u5', title: 'حساس ركن السيارة', min: 14, parts: ['red', 'buz', 'son'],
      goal: 'يصفّر الجرس أسرع كلما اقترب العائق، وتحت 10 سم يصفّر بلا توقف وتضيء اللمبة الحمراء.',
      learn: ['هنا تجتمع ثلاثة دروس: readCm() من الدرس 15، وbeep من الدرس 12، وmap من الدرس 10.', 'المسافة تحدد طول الصمت بين الصفّرات: map(cm, 10, 100, 50, 600). كلما قلّت المسافة قصر الصمت. constrain يمنع الأرقام من الخروج عن المدى.', 'الحالة الخطرة (أقل من 10 سم) لها فرع خاص في if. فكّر دائماً في الحالات الحدّية أولاً.'],
      ideas: ['map للزمن', 'constrain', 'دمج ثلاثة دروس'],
      task: ['أكمل فرع الخطر: الجرس واللمبة HIGH', 'في الفرع الآخر احسب gap بـ map', 'صفّرة 60 مللي ثانية ثم صمت gap'],
      hints: ['if (cm < 10) { digitalWrite(buzzer, HIGH); digitalWrite(led, HIGH); delay(50); }', 'int gap = map(constrain(cm, 10, 100), 10, 100, 50, 600);', 'ثم: الجرس HIGH، delay(60)، الجرس LOW، delay(gap).'],
      think: 'لو كان أمامك عائقان، أحدهما على اليمين، فلن يراه حساس واحد. أين تضع حساساً ثانياً، وكيف تجمع قراءتيهما؟',
      quiz: { q: 'ماذا تفعل constrain(cm, 10, 100) إن كانت cm = 250؟', a: ['تعيد 100', 'تعيد 250', 'تعيد 10'], c: 0, why: 'constrain تقصّ القيمة داخل المدى.' },
      starter: `// الدرس 16 · يبني على الدروس 10 و12 و15
int led = 9;
int buzzer = 8;
int trig = 7;
int echo = 12;

void setup() {
  pinMode(led, OUTPUT);
  pinMode(buzzer, OUTPUT);
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  Serial.begin(9600);
}

long readCm() {                  // من الدرس 15
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  return pulseIn(echo, HIGH) / 58;
}

void loop() {
  long cm = readCm();
  Serial.println(cm);
  if (cm < 10) {
    // TODO: خطر: الجرس واللمبة HIGH، ثم delay(50)
  } else {
    digitalWrite(led, LOW);
    // TODO: int gap = map(constrain(cm, 10, 100), 10, 100, 50, 600);
    // TODO: صفّرة 60 ثم صمت gap
  }
}
`,
      solution: `// الدرس 16 · يبني على الدروس 10 و12 و15
int led = 9;
int buzzer = 8;
int trig = 7;
int echo = 12;

void setup() {
  pinMode(led, OUTPUT);
  pinMode(buzzer, OUTPUT);
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  Serial.begin(9600);
}

long readCm() {                  // من الدرس 15
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  return pulseIn(echo, HIGH) / 58;
}

void loop() {
  long cm = readCm();
  Serial.println(cm);
  if (cm < 10) {
    digitalWrite(buzzer, HIGH);   // صفير متواصل
    digitalWrite(led, HIGH);
    delay(50);
  } else {
    digitalWrite(led, LOW);
    int gap = map(constrain(cm, 10, 100), 10, 100, 50, 600);
    digitalWrite(buzzer, HIGH);
    delay(60);
    digitalWrite(buzzer, LOW);
    delay(gap);
  }
}
`,
      run: 8000, script: t => ({ dist: t < 3000 ? 70 : t < 6000 ? 18 : 5 }),
      check: R => {
        const buz = f => !!(f.parts.buz && f.parts.buz.on), n = (a, b) => segs(R.frames, buz, a, b).filter(x => x.v).length;
        const far = n(200, 2900), close = n(3200, 5900), d = R.frames.filter(f => f.t > 6500 && f.t < 8000);
        if (far < 1) return { ok: false, msg: 'على 70 سم لم يصفّر الجرس أبداً. أكمل الصفّرة في فرع else.' };
        if (close <= far) return { ok: false, msg: `على 70 سم صفّر ${far} مرات، وعلى 18 سم ${close} فقط. الصمت gap يجب أن يقصر مع الاقتراب.` };
        if (d.filter(buz).length < d.length * 0.9 || !d.every(lit('red'))) return { ok: false, msg: 'تحت 10 سم يجب أن يصفّر بلا توقف وتضيء اللمبة الحمراء. أكمل فرع الخطر.' };
        return ok(`${far} صفّرات بعيداً، ${close} قريباً، وصفير متواصل عند الخطر. حساس ركن حقيقي!`);
      } },

    // ---------------------------------------------------------------- unit 6
    { id: 'motor', unit: 'u6', title: 'محرك DC: الاتجاه والسرعة', min: 12, parts: ['mot'],
      goal: 'يدور المحرك للأمام بسرعة 200 ثانيتين، يقف ثانية، يدور للخلف بسرعة 150 ثانيتين، يقف ثانية.',
      learn: ['المحرك يسحب تياراً أكبر بكثير مما تعطيه رجل Arduino، لذلك نمرّ عبر مشغّل L298N: الرجلان IN1 وIN2 تحددان الاتجاه، وENA (رجل PWM) تحدد السرعة من 0 إلى 255.', 'IN1 = HIGH وIN2 = LOW: للأمام. العكس: للخلف. كلاهما LOW: توقف. وأرضي المشغّل يجب أن يتصل بأرضي Arduino، وإلا لن يفهم الإشارة.', 'ثلاث دوال صغيرة forward وbackward وstopMotor تجعل loop() تُقرأ كجملة. هذا ما ستكتبه في كل روبوت بعجلات.'],
      ideas: ['L298N', 'IN1 / IN2 / ENA', 'الأرضي المشترك', 'دوال الحركة'],
      task: ['وصّل ENA بـ 5، وIN1 بـ 3، وIN2 بـ 4، والأرضي', 'أكمل backward(speed): عكس forward', 'أكمل التسلسل في loop()'],
      hints: ['backward: digitalWrite(in1, LOW); digitalWrite(in2, HIGH); analogWrite(ena, speed);', 'loop: forward(200); delay(2000); stopMotor(); delay(1000); backward(150); delay(2000); stopMotor(); delay(1000);', 'إن لم يتحرك المحرك أبداً فافحص سلك الأرضي GND إلى المشغّل.'],
      think: 'روبوت بعجلتين ومحركين: كيف يستدير يميناً في مكانه؟ اكتب دالة turnRight() باستخدام محركين.',
      quiz: { q: 'لماذا لا نوصل المحرك برجل Arduino مباشرة؟', a: ['لأنه يسحب تياراً أكبر مما تتحمله الرجل', 'لأن المحرك يعمل بـ 3.3 فولت', 'لأن Arduino لا يعرف الاتجاه'], c: 0, why: 'الرجل تتحمل نحو 20 مللي أمبير، والمحرك يحتاج مئات المللي أمبير.' },
      starter: `// الدرس 17 · يبني على الدرس 9 (PWM) والدرس 4 (دوال للمخارج)
int ena = 5;               // السرعة (PWM)
int in1 = 3;               // الاتجاه
int in2 = 4;

void setup() {
  pinMode(ena, OUTPUT);
  pinMode(in1, OUTPUT);
  pinMode(in2, OUTPUT);
}

void forward(int speed) {
  digitalWrite(in1, HIGH);
  digitalWrite(in2, LOW);
  analogWrite(ena, speed);
}

void backward(int speed) {
  // TODO: عكس forward
}

void stopMotor() {
  digitalWrite(in1, LOW);
  digitalWrite(in2, LOW);
  analogWrite(ena, 0);
}

void loop() {
  forward(200);
  delay(2000);
  // TODO: توقف ثانية، خلف بسرعة 150 ثانيتين، توقف ثانية
}
`,
      solution: `// الدرس 17 · يبني على الدرس 9 (PWM) والدرس 4 (دوال للمخارج)
int ena = 5;               // السرعة (PWM)
int in1 = 3;               // الاتجاه
int in2 = 4;

void setup() {
  pinMode(ena, OUTPUT);
  pinMode(in1, OUTPUT);
  pinMode(in2, OUTPUT);
}

void forward(int speed) {
  digitalWrite(in1, HIGH);
  digitalWrite(in2, LOW);
  analogWrite(ena, speed);
}

void backward(int speed) {
  digitalWrite(in1, LOW);
  digitalWrite(in2, HIGH);
  analogWrite(ena, speed);
}

void stopMotor() {
  digitalWrite(in1, LOW);
  digitalWrite(in2, LOW);
  analogWrite(ena, 0);
}

void loop() {
  forward(200);
  delay(2000);
  stopMotor();
  delay(1000);
  backward(150);
  delay(2000);
  stopMotor();
  delay(1000);
}
`,
      run: 6000, check: R => {
        const S = t => (at(R.frames, t).parts.mot || {}).speed || 0, a = S(1000), b = S(2500), c = S(4000), d = S(5600);
        if (a <= 0) return { ok: false, msg: 'المحرك لا يدور للأمام. هل الأرضي موصول بالمشغّل؟' };
        if (!near(b, 0, 0.02)) return { ok: false, msg: 'بعد ثانيتين يجب أن يقف المحرك ثانية: stopMotor(); delay(1000);' };
        if (c >= -0.4) return { ok: false, msg: 'المحرك لا يدور للخلف. في backward اجعل IN1 = LOW وIN2 = HIGH.' };
        if (!near(d, 0, 0.02)) return { ok: false, msg: 'في النهاية يجب أن يقف ثانية قبل أن يعيد الدورة.' };
        return ok(`أمام بسرعة ${Math.round(a * 255)}، توقف، خلف بسرعة ${Math.round(-c * 255)}، توقف. هذه حركة عجلة روبوت.`);
      } },

    { id: 'gate', unit: 'u6', title: 'المشروع النهائي: بوابة ذكية', min: 25, parts: ['red', 'grn', 'son', 'srv'],
      goal: 'بوابة موقف سيارات: ترى السيارة على أقل من 20 سم فتفتح الذراع وتضيء الخضراء، وبعد مرور السيارة بثانيتين تغلق وتعود الحمراء، وتعدّ السيارات على الشاشة.',
      learn: ['كل ما تعلمته في جهاز واحد: readCm() (الدرس 15)، السيرفو (الدرس 13)، لمبات الحالة (الدرس 4)، كشف التغيّر والعدّ (الدرس 6)، وmillis.', 'millis() تعيد الزمن منذ التشغيل بالمللي ثانية. بدل delay(2000) الذي يجمّد كل شيء، نحفظ لحظة مغادرة السيارة ونسأل في كل دورة: هل مرّت ثانيتان؟ هكذا تبقى البوابة ترى سيارة جديدة أثناء الانتظار.', 'المتغير isOpen حالة مثل state في الدرس 7. البرنامج كله «آلة حالات»: مغلقة ← مفتوحة ← مغلقة.'],
      ideas: ['millis()', 'آلة الحالات', 'unsigned long', 'تجميع الدروس'],
      task: ['وصّل كل القطع: اللمبتين والحساس والسيرفو', 'أكمل openGate() وcloseGate()', 'أكمل منطق الإغلاق بعد ثانيتين من ابتعاد السيارة'],
      hints: ['openGate: gate.write(90); الخضراء HIGH والحمراء LOW؛ isOpen = true; cars++; اطبع cars.', 'closeGate: gate.write(0); الحمراء HIGH والخضراء LOW؛ isOpen = false;', 'الإغلاق: if (isOpen && cm >= 20 && millis() - lastSeen > 2000) closeGate();'],
      think: 'أضف وضع صيانة: إن أرسلت الحرف o عبر الشاشة التسلسلية تفتح البوابة وتبقى مفتوحة. أي دالة تقرأ ما يُرسل؟ (Serial.available وSerial.read)',
      quiz: { q: 'لماذا نستخدم millis() بدل delay(2000) للإغلاق؟', a: ['لأن delay يجمّد البرنامج فلا يرى سيارة جديدة', 'لأن millis أدق', 'لأن delay لا يقبل 2000'], c: 0, why: 'مع millis تبقى loop() تدور وتقرأ الحساس أثناء الانتظار.' },
      starter: `// الدرس 18 · المشروع النهائي: يجمع الدروس 4 و6 و13 و15
#include <Servo.h>
Servo gate;
int red = 9;
int grn = 11;
int trig = 7;
int echo = 12;
bool isOpen = false;
int cars = 0;
unsigned long lastSeen = 0;      // آخر لحظة رأينا فيها سيارة

long readCm() {                  // من الدرس 15
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  return pulseIn(echo, HIGH) / 58;
}

void openGate() {
  // TODO: الذراع 90، الخضراء تضيء، الحمراء تنطفئ، isOpen = true، cars++، اطبع
}

void closeGate() {
  // TODO: الذراع 0، الحمراء تضيء، الخضراء تنطفئ، isOpen = false
}

void setup() {
  pinMode(red, OUTPUT);
  pinMode(grn, OUTPUT);
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  Serial.begin(9600);
  gate.attach(6);
  closeGate();
}

void loop() {
  long cm = readCm();
  if (cm < 20) {
    lastSeen = millis();
    if (!isOpen) openGate();
  }
  // TODO: إن كانت مفتوحة ومرّت 2000 منذ lastSeen أغلقها
  delay(50);
}
`,
      solution: `// الدرس 18 · المشروع النهائي: يجمع الدروس 4 و6 و13 و15
#include <Servo.h>
Servo gate;
int red = 9;
int grn = 11;
int trig = 7;
int echo = 12;
bool isOpen = false;
int cars = 0;
unsigned long lastSeen = 0;      // آخر لحظة رأينا فيها سيارة

long readCm() {                  // من الدرس 15
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  return pulseIn(echo, HIGH) / 58;
}

void openGate() {
  gate.write(90);
  digitalWrite(grn, HIGH);
  digitalWrite(red, LOW);
  isOpen = true;
  cars++;
  Serial.print("Cars: ");
  Serial.println(cars);
}

void closeGate() {
  gate.write(0);
  digitalWrite(red, HIGH);
  digitalWrite(grn, LOW);
  isOpen = false;
}

void setup() {
  pinMode(red, OUTPUT);
  pinMode(grn, OUTPUT);
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  Serial.begin(9600);
  gate.attach(6);
  closeGate();
}

void loop() {
  long cm = readCm();
  if (cm < 20) {
    lastSeen = millis();
    if (!isOpen) openGate();
  }
  if (isOpen && millis() - lastSeen > 2000) closeGate();
  delay(50);
}
`,
      run: 9000, script: t => ({ dist: t >= 2000 && t < 4000 ? 10 : 150 }),
      check: R => {
        const f1 = at(R.frames, 1500), f2 = at(R.frames, 3500), f3 = at(R.frames, 5000), f4 = at(R.frames, 8500), ang = f => (f.parts.srv || {}).angle ?? -1;
        if (!(ang(f1) <= 3 && lit('red')(f1) && !lit('grn')(f1))) return { ok: false, msg: 'قبل وصول السيارة يجب أن تكون الذراع على 0 والحمراء مضاءة. أكمل closeGate() واستدعها في setup().' };
        if (!(near(ang(f2), 90, 3) && lit('grn')(f2) && !lit('red')(f2))) return { ok: false, msg: 'السيارة على 10 سم ولم تفتح البوابة. أكمل openGate(): الذراع 90 والخضراء.' };
        if (!(near(ang(f3), 90, 3))) return { ok: false, msg: 'البوابة أُغلقت فور ابتعاد السيارة. انتظر ثانيتين بـ millis() - lastSeen > 2000.' };
        if (!(ang(f4) <= 3 && lit('red')(f4))) return { ok: false, msg: 'البوابة لم تُغلق بعد ابتعاد السيارة. أضف شرط الإغلاق في loop().' };
        const n = nums(R.serial); if (n[n.length - 1] !== 1) return { ok: false, msg: 'مرّت سيارة واحدة لكن العدّاد لم يطبع 1. زِد cars واطبعه داخل openGate().' };
        return ok('البوابة تعمل كاملة: ترى، تفتح، تنتظر، تغلق، وتعدّ. أنهيت الدورة!');
      } },
  ];

  // lines a lesson adds to the previous lesson's solution: the code grows lesson by lesson
  const norm = l => l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim();
  function newLines(i, src) {
    if (i <= 0) return [];
    const prev = new Set(LESSONS[i - 1].solution.split('\n').map(norm));
    return src.split('\n').map((l, k) => (norm(l) && !prev.has(norm(l)) && !/^[{}]$/.test(norm(l)) ? k : -1)).filter(k => k >= 0);
  }
  // jumpers a lesson adds to the previous lesson's bench: wiring grows like the code
  function newJumpers(i) {
    const key = w => w[0] + '|' + w[1], prev = i > 0 ? new Set(bench(LESSONS[i - 1]).wires.map(key)) : new Set();
    return bench(LESSONS[i]).wires.filter(w => w[2] === 'j' && !prev.has(key(w)));
  }
  function check(L, src) {
    const R = simulate(L, src, L.script, L.run);
    if (R.errors) return { ok: false, msg: R.errors[0].msg, hint: R.errors[0].hint, line: R.errors[0].line, R };
    if (R.error) return { ok: false, msg: R.error.msg, hint: R.error.hint, R };
    const r = L.check(R); r.R = R; return r;
  }

  const api = { PARTS, UNITS, LESSONS, PIN_NAME, bench, simulate, check, newLines, newJumpers };
  if (typeof module !== 'undefined') module.exports = api; else root.ArdCourse = api;
})(typeof window !== 'undefined' ? window : globalThis);
