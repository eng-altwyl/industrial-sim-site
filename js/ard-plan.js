// Arduino course: «plan before the code». Built from each lesson's parts and full code, so all 18 lessons get it:
// what is asked, every input and output (pin, name, signal, setup line, how it is used), the logic in words,
// and the code split into stages (definitions, setup, loop, functions). Works in the browser and in node (tests).
(function (root) {
  const SIG = {
    digital: ['رقمي', 'قيمتان فقط: HIGH (5 فولت) أو LOW (صفر)'],
    analog: ['تناظري', 'رقم من 0 إلى 1023 حسب الجهد (0 إلى 5 فولت)'],
    pwm: ['PWM', 'رقم من 0 إلى 255: نبضات سريعة تبدو كجهد متوسط، فتتدرج الإضاءة أو السرعة'],
    servo: ['زاوية', 'زاوية من 0 إلى 180 درجة'],
    pulse: ['نبضة', 'نبضة قصيرة HIGH ثم LOW، أو قياس طول نبضة بالميكروثانية'],
    tone: ['نغمة', 'تردد بالهرتز: كلما زاد صار الصوت أحدّ'],
    serial: ['اتصال', 'نصوص وأرقام تمر عبر كابل USB'],
  };
  const ROLE = { in: 'مدخل', out: 'مخرج' };
  const SIG_Q = {
    digital: 'هل يكفيه حالتان فقط (تشغيل/إطفاء، مضغوط/متروك)، أم يحتاج قيماً متدرجة؟',
    analog: 'هل يعطيك حالتين فقط، أم قيمة تتدرج كثيراً مثل كمية الضوء أو زاوية المقبض؟ وعلى أي نوع من الأرجل يتصل: A أم D؟',
    pwm: 'هل نريده تشغيل/إطفاء فقط، أم درجات بين الاثنين (سطوع أو سرعة متدرجة)؟ ابحث عن analogWrite في الكود الكامل.',
    servo: 'هذه القطعة لا تأخذ HIGH أو LOW: ماذا نطلب منها أن تفعل؟ أن تقف عند...؟',
    pulse: 'هذا الطرف يتعامل مع نبضة قصيرة لها طول زمني: ليس حالة ثابتة ولا قيمة متدرجة.',
    tone: 'هل يكفي تشغيله وإطفاؤه، أم نختار له تردداً ليعطي نغمة؟ ابحث عن tone في الكود الكامل.',
    serial: 'هذا ليس طرفاً كهربائياً لقطعة: هو اتصال ينقل نصوصاً وأرقاماً بين اللوحة والحاسوب.',
  };
  const WHY_ROLE = {
    in: 'يُدخل معلومة من العالم إلى Arduino: Arduino يقرؤه ولا يتحكم فيه.',
    out: 'Arduino يُخرج إليه أمراً: يشغّله أو يطفئه أو يحرّكه.',
  };

  function make(C, L, MT) {
    const sol = L.solution, has = re => re.test(sol);
    // pin -> the name the code gives it (int led = 9;  const int DARK = ...)
    const vars = {}; sol.replace(/\b(?:const\s+)?(?:int|byte)\s+(\w+)\s*=\s*(A?\d+)\s*;/g, (_, n, v) => (vars[v] = vars[v] || n));
    const nameOf = pin => vars[pin] || pin;
    const io = [];
    const row = (o) => io.push(Object.assign({ range: SIG[o.signal][1] }, o));
    const pinOf = (id, end) => { const w = C.PARTS[id].wires.find(x => x[2] === 'j' && x[1] === id + ':' + end); return w ? w[0].slice(2).replace(/^D/, '') : null; };
    if (!L.parts.length) {
      const v = nameOf('13');
      row({ name: 'لمبة L المدمجة', role: 'out', signal: 'digital', pin: '13', v, setup: `pinMode(${v}, OUTPUT);`, use: `digitalWrite(${v}, HIGH / LOW)`, note: 'مركّبة على اللوحة نفسها وموصولة بالرجل 13، فلا تحتاج أسلاكاً.' });
    }
    L.parts.forEach(id => {
      const P = C.PARTS[id], k = P.kind;
      if (k === 'led') { const p = pinOf(id, 'a'), v = nameOf(p), pwm = new RegExp('analogWrite\\(\\s*' + v + '\\b').test(sol);
        row({ name: P.name, role: 'out', signal: pwm ? 'pwm' : 'digital', pin: p, v, setup: `pinMode(${v}, OUTPUT);`, use: pwm ? `analogWrite(${v}, 0..255)` : `digitalWrite(${v}, HIGH / LOW)`, note: 'معها مقاومة 220Ω حتى لا يمر تيار كبير فتحترق.' + (pwm ? ' رجلها عليها العلامة ~ لأنها تدعم PWM.' : '') }); }
      if (k === 'btn') { const p = pinOf(id, '1'), v = nameOf(p);
        row({ name: P.name, role: 'in', signal: 'digital', pin: p, v, setup: `pinMode(${v}, INPUT_PULLUP);`, use: `digitalRead(${v})`, note: 'مع INPUT_PULLUP تقرأ HIGH وهو متروك، وLOW وهو مضغوط: لأن الزر يصل الرجل بالأرضي.' }); }
      if (k === 'buz') { const p = pinOf(id, 'p'), v = nameOf(p), tone = has(/\btone\s*\(/);
        row({ name: P.name, role: 'out', signal: tone ? 'tone' : 'digital', pin: p, v, setup: `pinMode(${v}, OUTPUT);`, use: tone ? `tone(${v}, Hz) / noTone(${v})` : `digitalWrite(${v}, HIGH / LOW)`, note: 'جرس نشط: يصفّر ما دامت رجله HIGH.' }); }
      if (k === 'pot' || k === 'ldr') { const p = pinOf(id, 'w'), v = nameOf(p);
        row({ name: P.name, role: 'in', signal: 'analog', pin: p, v, setup: '', use: `analogRead(${v})`, note: (k === 'pot' ? 'تدوير المقبض يغيّر الجهد على رجله الوسطى.' : 'مع مقاومة 10k يصير مقسّم جهد: الضوء يغيّر الجهد على A1.') + ' الأرجل A0..A5 مداخل تناظرية أصلاً، فلا تحتاج pinMode.' }); }
      if (k === 'sonar') { const t = pinOf(id, 'trig'), e = pinOf(id, 'echo');
        row({ name: P.name + ' · Trig', role: 'out', signal: 'pulse', pin: t, v: nameOf(t), setup: `pinMode(${nameOf(t)}, OUTPUT);`, use: `digitalWrite(${nameOf(t)}, HIGH) ثم LOW بعد 10µs`, note: 'نبضة Trig تأمر الحساس أن يطلق موجة صوتية.' });
        row({ name: P.name + ' · Echo', role: 'in', signal: 'pulse', pin: e, v: nameOf(e), setup: `pinMode(${nameOf(e)}, INPUT);`, use: `pulseIn(${nameOf(e)}, HIGH)`, note: 'Echo يبقى HIGH طوال رحلة الموجة ذهاباً وإياباً: طولها يعطيك المسافة.' }); }
      if (k === 'servo') { const p = pinOf(id, 'sig'), obj = (/(\w+)\.attach\s*\(/.exec(sol) || [])[1] || 'servo';
        row({ name: P.name, role: 'out', signal: 'servo', pin: p, v: obj, setup: `${obj}.attach(${nameOf(p)});`, use: `${obj}.write(0..180)`, note: 'يحتاج مكتبة Servo.h وكائناً باسم (Servo ' + obj + ';) في أعلى الكود.' }); }
      if (k === 'motor') { [['ena', 'pwm', 'السرعة'], ['in1', 'digital', 'الاتجاه'], ['in2', 'digital', 'الاتجاه']].forEach(([end, s, what]) => { const p = pinOf(id, end); if (!p) return; const v = nameOf(p);
        row({ name: P.name + ' · ' + end.toUpperCase(), role: 'out', signal: s, pin: p, v, setup: `pinMode(${v}, OUTPUT);`, use: s === 'pwm' ? `analogWrite(${v}, 0..255)` : `digitalWrite(${v}, HIGH / LOW)`, note: 'هذه الرجل تتحكم في ' + what + (end === 'ena' ? ' عبر PWM.' : ': IN1 وIN2 عكس بعضهما يحدّدان جهة الدوران.') }); }); }
    });
    if (has(/Serial\.begin/)) row({ name: 'الشاشة التسلسلية (كابل USB)', role: has(/Serial\.read|Serial\.available/) ? 'in' : 'out', signal: 'serial', pin: 'USB', v: 'Serial', setup: 'Serial.begin(9600);', use: has(/Serial\.read/) ? 'Serial.read() / Serial.println()' : 'Serial.println(...)', note: 'ليست قطعة: هي نافذتك لترى ما يحدث داخل Arduino. 9600 هي السرعة ويجب أن تطابق الشاشة.' });

    // the code split into stages, line by line, with what each line does
    const E = {}; (MT ? MT.explainCode(sol) : []).forEach(x => (E[x.line] = x));
    const stages = [], lines = sol.split('\n'); let depth = 0, cur = null;
    const open = (key, title) => { cur = stages.find(s => s.key === key) || (stages.push({ key, title, lines: [] }), stages[stages.length - 1]); };
    lines.forEach((ln, k) => {
      const code = ln.replace(/\/\/.*$/, '').trim();
      if (depth === 0) {
        const f = /^(?:void|int|long|float|bool)\s+(\w+)\s*\(/.exec(code);
        if (f) open(f[1] === 'setup' ? 'setup' : f[1] === 'loop' ? 'loop' : 'fn:' + f[1], f[1] === 'setup' ? 'setup()' : f[1] === 'loop' ? 'loop()' : f[1] + '()');
        else if (code) open('global', 'التعريفات');
      }
      if (code && !/^[{}]+;?$/.test(code) && !(depth === 0 && /\)\s*\{$/.test(code))) cur && cur.lines.push({ n: k + 1, code: ln.trim(), what: (E[k + 1] || {}).what || '' });
      depth += (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
    });
    const PURPOSE = {
      global: ['أولاً: التعريفات', 'قبل أي دالة: المكتبات، وأسماء الأرجل، والثوابت. نكتبها أولاً لأن كل ما بعدها يستعملها، ولأن تغيير رقم الرجل يصير من مكان واحد.'],
      setup: ['ثانياً: التجهيز setup()', 'يعمل مرة واحدة عند التشغيل. هنا تخبر Arduino أي رجل مدخل وأيها مخرج، وتفتح الشاشة التسلسلية. لا تضع هنا ما يجب أن يتكرر.'],
      loop: ['ثالثاً: العمل المتكرر loop()', 'يتكرر بلا توقف ما دامت اللوحة تعمل. ترتيبه دائماً: اقرأ المدخلات، ثم قرّر، ثم غيّر المخرجات.'],
    };
    stages.forEach(s => { const P = PURPOSE[s.key]; if (P) { s.title = P[0]; s.purpose = P[1]; } else { s.purpose = `دالة من صنعك: أوامر لها اسم، تكتبها مرة وتستدعيها بـ ${s.title}; كلما احتجتها. تكتب خارج setup وloop.`; s.title = 'دالة ' + s.title; } });
    const order = ['global', 'setup', 'loop']; stages.sort((a, b) => (order.indexOf(a.key) + 1 || 9) - (order.indexOf(b.key) + 1 || 9));

    // the logic in words: what loop() does, in order, as read → decide → act → wait → show
    const KIND = [[/analogRead|digitalRead|pulseIn|readCm|Serial\.read/, 'read', 'اقرأ'], [/^\s*(if|else|while|for|switch)\b|^\}\s*else/, 'decide', 'قرّر'], [/digitalWrite|analogWrite|\.write\(|tone\(|noTone/, 'act', 'نفّذ'], [/delay|millis/, 'wait', 'انتظر'], [/Serial\.print/, 'show', 'اعرض']];
    const loop = stages.find(s => s.key === 'loop'), steps = [];
    (loop ? loop.lines : []).forEach(l => { const K = KIND.find(([re]) => re.test(l.code)); const kind = K ? K[1] : 'act'; const last = steps[steps.length - 1];
      if (last && last.kind === kind) last.lines.push(l); else steps.push({ kind, verb: K ? K[2] : 'نفّذ', lines: [l] }); });
    return { goal: L.goal, io, stages, steps: steps.slice(0, 8) };
  }

  // the trainee's answers for the inputs/outputs table: which cells are right, and why the wrong ones are wrong
  function checkIO(plan, ans) {
    return plan.io.map((r, k) => {
      const a = ans[k] || {}, bad = [];
      // a question that leads to the answer, not the answer itself («أرني الإجابة» shows that)
      if (a.role !== r.role) bad.push(`${r.name}: هل يُدخل معلومة من العالم إلى Arduino، أم يتلقى أمراً من Arduino فيفعل شيئاً؟`);
      else if (a.signal !== r.signal) bad.push(`${r.name}: ${SIG_Q[r.signal]}`);
      else if (a.pin !== r.pin) bad.push(`${r.name}: انظر إلى توصيله في «ركّب ووصّل» أو في النموذج: على أي رجل من Arduino يصل سلكه؟`);
      return { ok: !bad.length, role: a.role === r.role, signal: a.signal === r.signal, pin: a.pin === r.pin, why: bad };
    });
  }
  // a fixed shuffle (same every time for a lesson), so the order exercise is stable between visits
  function shuffle(a, seed) { const b = a.map((x, k) => [x, k]); let s = seed || 7; for (let i = b.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b.length > 1 && b.every(([, k], i) => k === i)) b.push(b.shift()); return b; }

  const api = { make, checkIO, shuffle, SIG, ROLE, WHY_ROLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ArdPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
