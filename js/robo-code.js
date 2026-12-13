// Runs the student's own Arduino sketch on the wiring bench, and explains it line by line like a patient senior programmer.
// compile(src) turns the Arduino C++ subset used in the lessons into a generator the bench's Machine runs
// (js/robo-sim.js): delay() becomes a pause, Serial prints to the bench's monitor, Servo drives the servo.
// explain(src) and review(src) are rules, not a language model: nothing leaves the browser.
// shortcut: a teaching subset of Arduino C++ (no pointers, arrays of structs, classes or interrupts); a real compiler would need a server.
(function (root) {
  const TYPES = '(?:const\\s+)?(?:unsigned\\s+|signed\\s+)?(?:int|long|short|float|double|bool|boolean|byte|char|word|String|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t)';
  const INTS = /^(?:const\s+)?(?:unsigned\s+|signed\s+)?(?:int|long|short|byte|word|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t)$/;
  const API = ['pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'map', 'constrain', 'millis', 'micros', 'pulseIn', 'random', 'abs', 'min', 'max', 'tone', 'noTone', 'Serial', 'Servo', 'sqrt', 'pow'];
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\/.*$/gm, '').replace(/"(?:[^"\\]|\\.)*"/g, m => '"' + ' '.repeat(m.length - 2) + '"');

  // Problems a C++ compiler would stop at; JavaScript would forgive them, so we look for them first. [{ line, msg, hint }]
  function lint(src) {
    const out = [], L = strip(src).split('\n');
    let depth = 0, paren = 0;
    L.forEach((raw, i) => {
      const s = raw.trim(), n = i + 1;
      for (const c of s) { if (c === '{') depth++; if (c === '}') depth--; if (c === '(') paren++; if (c === ')') paren--; }
      if (depth < 0) { out.push({ line: n, msg: 'قوس } زائد لا يقابله قوس {.', hint: 'احذف هذا القوس أو أضف { في مكانه الصحيح.' }); depth = 0; }
      if (!s || s.startsWith('#')) return;
      const next = (L.slice(i + 1).find(x => x.trim()) || '').trim();
      const needsSemi = !/[;{},:]$/.test(s) && !/^(if|else|for|while|do|switch|case|default)\b/.test(s) && !/^\}/.test(s) && !next.startsWith('{')
        && !/^(?:void|int|long|float|bool|byte|double|char|String|unsigned)\b[^=;]*\([^)]*\)\s*$/.test(s);
      if (needsSemi && !/[(,&|+\-*/=<>?]$/.test(s)) out.push({ line: n, msg: 'ينقص الفاصلة المنقوطة ; في نهاية السطر.', hint: 'كل أمر في Arduino ينتهي بـ ; مثل: digitalWrite(13, HIGH);' });
      const bad = /\b(Digitalwrite|digitalwrite|DigitalWrite|pinmode|PinMode|Pinmode|analogwrite|AnalogWrite|analogread|AnalogRead|digitalread|DigitalRead|serial\.|Delay|output|Output|input|High|high|Low|low)\b/.exec(s);
      if (bad) out.push({ line: n, msg: `«${bad[1]}» مكتوبة بحروف خاطئة: Arduino يفرّق بين الحروف الكبيرة والصغيرة.`, hint: 'الصحيح: pinMode, digitalWrite, digitalRead, analogRead, analogWrite, delay, Serial, OUTPUT, INPUT, HIGH, LOW.' });
      if (/\bif\s*\([^=!<>]*[^=!<>]=[^=][^)]*\)/.test(s)) out.push({ line: n, msg: 'داخل if استخدمت = (إسناد) بدل == (مقارنة).', hint: 'اكتب if (x == 5) وليس if (x = 5). الثانية تغيّر قيمة x ولا تقارن.' });
    });
    if (depth > 0) out.push({ line: L.length, msg: `ينقص ${depth} من الأقواس } في آخر الكود.`, hint: 'كل { تفتح كتلة يجب أن تُغلق بـ }. عدّها في setup و loop و if و for.' });
    if (paren !== 0) out.push({ line: L.length, msg: 'الأقواس ( ) غير متوازنة.', hint: 'تأكد أن كل ( لها ) في الأوامر والشروط.' });
    const c = strip(src);
    if (!/\bvoid\s+setup\s*\(\s*\)/.test(c)) out.push({ line: 1, msg: 'لا توجد الدالة void setup().', hint: 'كل برنامج Arduino يحتاج setup() تعمل مرة واحدة، و loop() تتكرر.' });
    if (!/\bvoid\s+loop\s*\(\s*\)/.test(c)) out.push({ line: 1, msg: 'لا توجد الدالة void loop().', hint: 'أضف void loop() { } حتى لو كانت فارغة.' });
    return out;
  }

  function compile(src) {
    const errors = lint(src);
    if (errors.length) return { errors };
    let js = strip(src).replace(/^\s*#.*$/gm, '');
    // restore string literals (strip() blanked them so the checks above ignore their contents)
    const strs = []; src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/"(?:[^"\\]|\\.)*"/g, m => strs.push(m));
    let k = 0; js = js.replace(/"\s*"/g, m => (k < strs.length && strs[k].length === m.length ? strs[k++] : m));
    const servos = [];
    js = js.replace(/\bServo\s+([\w\s,]+);/g, (_, v) => v.split(',').map(x => x.trim()).filter(Boolean).map(x => (servos.push(x), `const ${x} = __servo();`)).join(' '));
    // user functions become generators so a delay() inside them pauses the whole sketch
    const fns = [];
    js = js.replace(new RegExp(`\\b(?:void|${TYPES})\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{`, 'g'), (m, name, args) => {
      fns.push(name);
      return `function* ${name}(${args.split(',').map(a => a.trim().split(/\s+/).pop().replace(/[&*]/g, '')).filter(Boolean).join(', ')}) {`;
    });
    js = js.replace(new RegExp(`\\b(${fns.join('|') || '__none'})\\s*\\(`, 'g'), (m, n, i, all) => (/function\*\s*$/.test(all.slice(Math.max(0, i - 11), i)) ? m : `(yield* ${n}(`));
    // integer variables keep C's whole-number division
    js = js.replace(new RegExp(`\\b(${TYPES})\\s+(\\w+)\\s*=\\s*((?:[^;,()]|\\((?:[^()]|\\([^()]*\\))*\\))+)([;,])`, 'g'), (m, t, v, e, end) => `let ${v} = ${INTS.test(t.trim()) ? `Math.trunc(${e})` : e}${end}`);
    js = js.replace(new RegExp(`\\b${TYPES}\\s+(?=[A-Za-z_])`, 'g'), 'let ');
    js = closeCalls(js.replace(/\bdelayMicroseconds\s*\(/g, '__us(').replace(/\bdelay\s*\(/g, '(__n = 0, yield ('));
    js = js.replace(/\bwhile\s*\(/g, 'while (__t() && ').replace(/\bfor\s*\(([^;]*);([^;]*);/g, (m, a, b) => `for (${a}; __t() && (${b.trim() || 'true'});`);
    js = js.replace(/(\d+(?:\.\d+)?)[uUlLfF]+\b/g, '$1');
    const prelude = `"use strict"; let __n = 0; const __t = () => { if (++__n > 200000) throw new Error('LOOP'); return true; }; const __us = () => 0;`
      + `const HIGH = 1, LOW = 0, OUTPUT = 'out', INPUT = 'in', INPUT_PULLUP = 'pullup', LED_BUILTIN = 13, A0 = 14, A1 = 15, A2 = 16, A3 = 17, A4 = 18, A5 = 19, PI = Math.PI;`
      + `const {pinMode, digitalRead, analogRead} = io, map = io.map; let __trig = 7;`
      + `const digitalWrite = (p, v) => { if (v) __trig = p; io.digitalWrite(p, v); }, analogWrite = (p, v) => io.analogWrite(p, v);`
      + `const millis = () => io.millis(), micros = () => io.millis() * 1000, pulseIn = p => io.distance(__trig, p) * 58, tone = (p) => io.digitalWrite(p, 1), noTone = p => io.digitalWrite(p, 0);`
      + `const constrain = (x, a, b) => Math.min(b, Math.max(a, x)), abs = Math.abs, min = Math.min, max = Math.max, sqrt = Math.sqrt, pow = Math.pow, random = (a, b) => b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a));`
      + `let __line = ''; const Serial = { begin() {}, print(x = '') { __line += x; }, println(x = '') { io.print(__line + x); __line = ''; }, available: () => (io.available ? io.available() : 0), read: () => (io.read ? io.read() : -1) };`
      + `const __servo = () => { let p = -1, a = 90; return { attach(x) { p = x; }, write(x) { a = x; if (p >= 0) io.servoWrite(p, x); }, read: () => a, detach() {} }; };`;
    const body = `${prelude}\n${js}\nyield* setup(); for (;;) { __n = 0; yield* loop(); yield 1; }`;
    try {
      const make = new Function('io', `return (function* () { ${body} })();`);
      return { prog: io => make(io), servos, errors: [] };
    } catch (e) {
      return { errors: [{ line: 0, msg: 'الكود فيه خطأ في الصياغة لم أستطع تحديد سطره.', hint: 'راجع آخر ما غيّرته: قوس ناقص، أو اسم متغير لم تعرّفه، أو أمر غير مدعوم. (' + e.message + ')' }] };
    }
  }
  // Each "(yield* f(" and "(__n = 0, yield (" we opened needs one extra ")" after the call's own closing parenthesis.
  function closeCalls(js) {
    const re = /\(yield\* \w+\(|\(__n = 0, yield \(/g;
    let out = '', i = 0, m;
    while ((m = re.exec(js))) {
      const open = m.index + m[0].length - 1;
      let d = 0, e = open;
      for (; e < js.length; e++) { if (js[e] === '(') d++; else if (js[e] === ')' && --d === 0) break; }
      out += js.slice(i, open) + closeCalls(js.slice(open, e + 1)) + ')';
      i = re.lastIndex = e + 1;
    }
    return out + js.slice(i);
  }

  // A runtime error from the sketch, in words a beginner can act on.
  function why(e) {
    const m = String(e && e.message || e);
    if (m === 'LOOP') return { msg: 'حلقة لا تنتهي ولا تتوقف أبداً (while أو for بلا delay أو بلا شرط خروج).', hint: 'أضف delay() داخل الحلقة، أو تأكد أن شرطها يصبح خطأ في وقت ما.' };
    let x = /(\w+) is not defined/.exec(m); if (x) return { msg: `الاسم «${x[1]}» غير معروف.`, hint: `إن كان متغيراً فعرّفه أولاً، مثل: int ${x[1]} = 0;  وإن كان أمراً فتأكد من حروفه الكبيرة والصغيرة.` };
    x = /(\w+) is not a function/.exec(m); if (x) return { msg: `«${x[1]}» ليس أمراً يعرفه المحاكي.`, hint: 'الأوامر المدعومة: pinMode, digitalWrite, digitalRead, analogRead, analogWrite, delay, millis, map, constrain, pulseIn, Serial, Servo, tone.' };
    if (/before initialization|Assignment to constant/.test(m)) return { msg: 'استخدمت متغيراً قبل تعريفه، أو غيّرت قيمة ثابت const.', hint: 'عرّف المتغير قبل أول استخدام، ولا تغيّر قيمة ما عرّفته بـ const.' };
    return { msg: 'توقف البرنامج بسبب خطأ أثناء التشغيل.', hint: m };
  }

  // Line by line, what each line does and why. [{ line, code, text }]
  const RULES = [
    [/#include\s*<Servo\.h>/, () => 'يضيف مكتبة السيرفو، فتستطيع استخدام النوع Servo وأوامره attach و write.'],
    [/^\s*Servo\s+(\w+)/, m => `ينشئ كائن سيرفو اسمه ${m[1]}. كل محرك سيرفو تريد التحكم فيه يحتاج كائناً خاصاً به.`],
    [/void\s+setup\s*\(/, () => 'بداية setup(): تعمل مرة واحدة فقط عند تشغيل اللوحة. هنا نجهّز الأرجل والاتصال.'],
    [/void\s+loop\s*\(/, () => 'بداية loop(): تتكرر بلا توقف ما دامت اللوحة تعمل. هذا قلب البرنامج.'],
    [/pinMode\s*\(\s*(\w+)\s*,\s*INPUT_PULLUP/, m => `يجعل الرجل ${m[1]} مدخلاً ويفعّل مقاومة الرفع الداخلية: تقرأ HIGH وحدها، وLOW عند الضغط على زر موصول بالأرضي.`],
    [/pinMode\s*\(\s*(\w+)\s*,\s*OUTPUT/, m => `يجعل الرجل ${m[1]} مخرجاً، فتستطيع أن تعطيها 5 فولت أو 0.`],
    [/pinMode\s*\(\s*(\w+)\s*,\s*INPUT\b/, m => `يجعل الرجل ${m[1]} مدخلاً يقرأ إشارة من الخارج.`],
    [/digitalWrite\s*\(\s*(\w+)\s*,\s*HIGH/, m => `يعطي الرجل ${m[1]} جهد 5 فولت (تشغيل).`],
    [/digitalWrite\s*\(\s*(\w+)\s*,\s*LOW/, m => `يجعل الرجل ${m[1]} صفر فولت (إطفاء).`],
    [/digitalWrite\s*\(\s*(\w+)\s*,\s*([^)]+)\)/, m => `يكتب على الرجل ${m[1]} نتيجة الشرط ${m[2].trim()}: إن كانت صحيحة 5 فولت، وإلا صفر.`],
    [/analogWrite\s*\(\s*(\w+)\s*,\s*([^)]+)\)/, m => `يرسل PWM على الرجل ${m[1]} بقيمة ${m[2].trim()} من 255: كلما كبرت زادت الإضاءة أو السرعة.`],
    [/(\w+)\s*=\s*analogRead\s*\(\s*(\w+)\s*\)/, m => `يقرأ الجهد على ${m[2]} ويحوّله إلى رقم من 0 إلى 1023، ويحفظه في ${m[1]}.`],
    [/digitalRead\s*\(\s*(\w+)\s*\)/, m => `يقرأ حالة الرجل ${m[1]}: HIGH أو LOW.`],
    [/pulseIn\s*\(\s*(\w+)/, m => `ينتظر نبضة الصدى على الرجل ${m[1]} ويقيس طولها بالميكروثانية. القسمة على 58 تحوّلها إلى سنتيمترات.`],
    [/delayMicroseconds\s*\(\s*([^)]+)\)/, m => `ينتظر ${m[1]} ميكروثانية فقط، وهي كافية لنبضة تشغيل حساس المسافة.`],
    [/delay\s*\(\s*([^)]+)\)/, m => `ينتظر ${m[1]} مللي ثانية (${isFinite(m[1]) ? (m[1] / 1000) + ' ثانية' : 'حسب قيمة المتغير'}). أثناء الانتظار لا يفعل البرنامج أي شيء آخر.`],
    [/(\w+)\.attach\s*\(\s*(\w+)\s*\)/, m => `يربط السيرفو ${m[1]} بالرجل ${m[2]}.`],
    [/(\w+)\.write\s*\(\s*([^)]+)\)/, m => `يحرّك السيرفو ${m[1]} إلى الزاوية ${m[2].trim()} درجة.`],
    [/Serial\.begin\s*\(\s*(\d+)/, m => `يبدأ الاتصال التسلسلي بسرعة ${m[1]} بت في الثانية، لترى الرسائل في Serial Monitor.`],
    [/Serial\.println?\s*\(([^)]*)\)/, m => `يطبع ${m[1].trim() || 'سطراً فارغاً'} على الشاشة التسلسلية. أفضل أداة لترى ما يحدث داخل البرنامج.`],
    [/map\s*\(([^)]+)\)/, m => `map(${m[1]}) تحوّل قيمة من مجال إلى مجال آخر بالتناسب.`],
    [/^\s*for\s*\(\s*(?:int\s+)?(\w+)\s*=\s*([^;]+);([^;]+);([^)]+)\)/, m => `حلقة تكرار: يبدأ ${m[1]} من ${m[2].trim()}، وتستمر ما دام ${m[3].trim()}، وبعد كل دورة ${m[4].trim()}.`],
    [/^\s*while\s*\(([^)]*)\)/, m => `تكرر ما دام ${m[1].trim()} صحيحاً.`],
    [/^\s*if\s*\((.+)\)/, m => `شرط: ينفّذ ما بعده فقط إذا كان ${m[1].trim()} صحيحاً.`],
    [/^\s*else\b/, () => 'وإلا: ينفّذ هذا عندما يكون الشرط السابق خطأ.'],
    [/^\s*(?:const\s+)?(int|long|float|bool|byte|unsigned long|String)\s+(\w+)\s*=\s*([^;]+);/, m => `يعرّف متغيراً ${m[2]} من نوع ${m[1]} قيمته ${m[3].trim()}. ${m[1] === 'int' ? 'int يحفظ أعداداً صحيحة من −32768 إلى 32767 في Uno.' : m[1] === 'long' || m[1] === 'unsigned long' ? 'long يتسع لأرقام كبيرة مثل الزمن بالمللي ثانية.' : m[1] === 'float' ? 'float يحفظ الكسور العشرية.' : ''}`],
    [/millis\s*\(\s*\)/, () => 'millis() تعطي الزمن منذ تشغيل اللوحة بالمللي ثانية، وتسمح بالتوقيت دون إيقاف البرنامج كما يفعل delay.'],
  ];
  function explain(src) {
    return src.split('\n').map((code, i) => {
      const c = code.replace(/\/\/.*$/, '');
      for (const [re, f] of RULES) { const m = re.exec(c); if (m) return { line: i + 1, code: code.trim(), text: f(m) }; }
      const com = /\/\/\s*(.+)$/.exec(code); if (com && !c.trim()) return { line: i + 1, code: code.trim(), text: 'تعليق للقارئ، لا ينفّذه المتحكم.' };
      return null;
    }).filter(Boolean);
  }

  // What a senior programmer would point out in a review. [{ kind: 'bug'|'warn'|'tip', text }]
  const PWM = new Set([3, 5, 6, 9, 10, 11]);
  function review(src) {
    const c = strip(src), out = [], num = s => (/^\d+$/.test(s) ? +s : null);
    const modes = {}; c.replace(/pinMode\s*\(\s*(\w+)\s*,\s*(\w+)/g, (_, p, m) => (modes[p] = m));
    // a function's parameter (void light(int pin)) gets its pin from the caller, which set its mode
    c.replace(/\b(?:void|int|long|bool|float|byte)\s+\w+\s*\(([^)]*)\)\s*\{/g, (_, ps) => ps.split(',').forEach(x => { const n = (/(\w+)\s*$/.exec(x.trim()) || [])[1]; if (n) modes[n] = 'param'; }));
    const consts = {}; c.replace(/(?:const\s+)?(?:int|byte)\s+(\w+)\s*=\s*(\d+)\s*;/g, (_, n, v) => (consts[n] = +v));
    const pin = p => (num(p) !== null ? num(p) : consts[p]);
    c.replace(/digitalWrite\s*\(\s*(\w+)/g, (_, p) => { if (!modes[p] && pin(p) !== 13) out.push({ kind: 'bug', text: `تكتب على الرجل ${p} بـ digitalWrite لكنك لم تجعلها OUTPUT في setup(). أضف: pinMode(${p}, OUTPUT);` }); });
    c.replace(/analogWrite\s*\(\s*(\w+)/g, (_, p) => { const n = pin(p); if (n !== undefined && n !== null && !PWM.has(n)) out.push({ kind: 'bug', text: `الرجل ${p} لا تدعم PWM في Uno، فلن تحصل على قيم بين التشغيل والإطفاء. استخدم إحدى الأرجل ~: 3 أو 5 أو 6 أو 9 أو 10 أو 11.` }); });
    c.replace(/digitalRead\s*\(\s*(\w+)/g, (_, p) => { if (!modes[p]) out.push({ kind: 'warn', text: `تقرأ الرجل ${p} دون pinMode. إن كان عليها زر بلا مقاومة فستقرأ قيماً عشوائية؛ استخدم pinMode(${p}, INPUT_PULLUP);` }); });
    const loop = /void\s+loop\s*\(\s*\)\s*\{([\s\S]*)\}\s*$/.exec(c);
    const delays = (c.match(/\bdelay\s*\(\s*(\d+)/g) || []).map(x => +x.replace(/\D/g, ''));
    if (loop && /Serial\.print/.test(loop[1]) && !/delay\s*\(/.test(loop[1])) out.push({ kind: 'warn', text: 'loop() تطبع على Serial بلا أي delay: ستُغرق الشاشة بآلاف الأسطر في الثانية. أضف delay(100) أو اطبع عند التغيّر فقط.' });
    if (/Serial\.print/.test(c) && !/Serial\.begin/.test(c)) out.push({ kind: 'bug', text: 'تستخدم Serial.print دون Serial.begin(9600) في setup()، فلن يظهر شيء على اللوحة الحقيقية.' });
    if (/\.write\s*\(/.test(c) && /Servo/.test(c) && !/\.attach\s*\(/.test(c)) out.push({ kind: 'bug', text: 'أنشأت سيرفو لكنك لم تربطه برجل: أضف s.attach(9); في setup().' });
    if (/\.write\s*\(\s*(\d+)/.test(c) && +/\.write\s*\(\s*(\d+)/.exec(c)[1] > 180) out.push({ kind: 'warn', text: 'السيرفو العادي يتحرك من 0 إلى 180 درجة فقط؛ القيم الأكبر تُقصّ.' });
    if (/analogWrite\s*\([^,]+,\s*analogRead/.test(c)) out.push({ kind: 'bug', text: 'analogRead يعطي حتى 1023 و analogWrite يقبل حتى 255. حوّل القيمة: analogWrite(9, analogRead(A0) / 4); أو استخدم map().' });
    if (delays.reduce((a, b) => a + b, 0) >= 1000 && /digitalRead|analogRead|pulseIn/.test(c)) out.push({ kind: 'tip', text: 'delay الطويل يجعل البرنامج «أصم» أثناء الانتظار: لن يرى ضغطة الزر أو تغيّر الحساس. المبرمج المحترف يستخدم millis() ليؤقت دون أن يتوقف.' });
    const nums = (c.match(/(?:pinMode|digitalWrite|analogWrite|digitalRead)\s*\(\s*\d+/g) || []).length;
    if (nums >= 3 && !Object.keys(consts).length) out.push({ kind: 'tip', text: 'تكرر أرقام الأرجل في أكثر من مكان. عرّفها مرة واحدة في الأعلى، مثل: const int LED = 13; فيصبح الكود أوضح وتغيير الرجل في مكان واحد.' });
    if (!/\/\//.test(src)) out.push({ kind: 'tip', text: 'أضف تعليقات // تشرح لماذا تفعل الشيء، لا ماذا تفعل. ستشكر نفسك بعد شهر.' });
    if (!out.some(x => x.kind !== 'tip')) out.unshift({ kind: 'ok', text: 'لم أجد أخطاء منطقية. الكود سليم.' });
    return out;
  }

  const api = { compile, lint, explain, review, why };
  if (typeof module !== 'undefined') module.exports = api; else root.RoboCode = api;
})(typeof window !== 'undefined' ? window : globalThis);
