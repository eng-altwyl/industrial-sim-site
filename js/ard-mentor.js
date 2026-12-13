// المساعد المراقب: rule-based (no AI). It explains every code line (what it does, why it is there, when you need it),
// explains how the circuit is built, keeps a log of everything the trainee does, finds the first real problem step by
// step, and builds a printable project report (circuit picture, parts, wiring, code). Pure functions work in node
// (tests/ard.test.js); report() and print() need a browser.
(function (root) {
  const Code = root.RoboCode || (typeof require !== 'undefined' && require('./robo-code.js'));
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bare = s => s.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim();

  // ---------------------------------------------------------------- why and when, for each kind of line
  // [pattern, why it is written, when you need it, what (only where RoboCode.explain has nothing)]
  const WHY = [
    [/#include/, 'المكتبة كود جاهز كتبه غيرك، فلا تعيد اختراع طريقة التحكم في القطعة.', 'في أول سطر من البرنامج، قبل أي استعمال لما في المكتبة.'],
    [/^\s*Servo\s+\w+/, 'البرنامج يحتاج «اسماً» يخاطب به السيرفو، والكائن يحفظ رجله وزاويته.', 'في أعلى البرنامج، كائن لكل سيرفو.'],
    [/void\s+setup\s*\(/, 'بعض الأوامر تكفي مرة واحدة (نوع الرجل، سرعة الاتصال)؛ تكرارها في loop تضييع للوقت.', 'موجودة في كل برنامج Arduino إلزامياً، حتى لو كانت فارغة.'],
    [/void\s+loop\s*\(/, 'الآلة لا تنتهي من عملها: تراقب وتقرر وتنفّذ باستمرار، وloop هي هذا التكرار.', 'موجودة في كل برنامج إلزامياً؛ ضع فيها ما يجب أن يحدث مرة بعد مرة.'],
    [/void\s+(\w+)\s*\(/, 'تجمع أوامر تتكرر تحت اسم واحد، فيقصر الكود ويقلّ الخطأ.', 'عندما تجد نفسك تنسخ المجموعة نفسها من الأسطر أكثر من مرة.', m => `يعرّف دالة جديدة اسمها ${m[1]}(). تُنفَّذ أسطرها كلما كتبت ${m[1]}() في مكان آخر.`],
    [/INPUT_PULLUP/, 'رجل المدخل الحرة «عائمة» وتقرأ قيماً عشوائية. مقاومة الرفع الداخلية تثبّتها على HIGH، فلا تحتاج مقاومة خارجية.', 'مع كل زر موصول بين الرجل وGND، في setup().'],
    [/pinMode\s*\([^,]+,\s*OUTPUT/, 'كل رجل تبدأ مدخلاً. Arduino لا يعرف أنك تريد أن تُخرج منها جهداً حتى تخبره، وإلا ستضيء اللمبة باهتة جداً.', 'مرة واحدة في setup() لكل رجل تكتب عليها بـ digitalWrite، قبل أول كتابة.'],
    [/pinMode\s*\([^,]+,\s*INPUT\b/, 'تخبر اللوحة أن هذه الرجل ستقرأ إشارة من الخارج.', 'في setup() لكل رجل تقرأها، عندما توجد مقاومة خارجية تثبّت قيمتها.'],
    [/digitalWrite\s*\(\s*\w+\s*,\s*(HIGH|LOW)/, 'هذا الأمر الذي يغيّر العالم الخارجي فعلاً: يشغّل القطعة أو يطفئها.', 'في كل لحظة تريد فيها أن تتغير حالة لمبة أو جرس أو ريليه.'],
    [/digitalWrite/, 'يكتب على الرجل حسب قيمة محسوبة بدل رقم ثابت.', 'عندما تتبع الحالة متغيراً أو شرطاً.'],
    [/analogWrite/, 'الرجل الرقمية تعرف 0 أو 5 فولت فقط. PWM يشغّلها ويطفئها بسرعة كبيرة فيبدو الناتج متوسطاً: إضاءة أخفت أو سرعة أقل.', 'لتخفيت لمبة أو التحكم بسرعة محرك، وعلى الأرجل التي بجانبها ~ فقط (3، 5، 6، 9، 10، 11).'],
    [/analogRead/, 'الحساسات المتدرجة (مقبض، ضوء، حرارة) تعطي جهداً بين 0 و5 فولت لا تشغيلاً وإطفاءً؛ analogRead يحوّله إلى رقم.', 'مع كل قطعة موصولة على A0 إلى A5، داخل loop() لتأخذ قراءة جديدة كل دورة.'],
    [/digitalRead/, 'البرنامج لا يرى الزر؛ يسأل الرجل عن حالتها الآن.', 'داخل loop() قبل القرار الذي يعتمد على الزر أو الحساس الرقمي.'],
    [/pulseIn/, 'الحساس لا يعطي المسافة مباشرة، بل نبضة طولها يساوي زمن ذهاب الصوت وعودته.', 'بعد إرسال نبضة TRIG مباشرة، في كل قياس.'],
    [/delayMicroseconds/, 'حساس المسافة يحتاج نبضة قصيرة جداً (10 ميكروثانية) ليبدأ القياس؛ delay العادي أطول بألف مرة.', 'عند تشغيل TRIG في حساس HC-SR04.'],
    [/\bdelay\s*\(/, 'المتحكم ينفّذ ملايين الأوامر في الثانية؛ بلا انتظار يحدث التغيير أسرع من أن تراه العين أو تسمعه.', 'بين تغييرين تريد أن يُريا منفصلين. تجنّبه إن كان البرنامج يجب أن يرى زراً أو حساساً طوال الوقت.'],
    [/\.attach\s*\(/, 'يعرف الكائن على أي رجل يرسل نبضات التحكم بالزاوية.', 'مرة واحدة في setup()، قبل أول write.'],
    [/\.write\s*\(/, 'السيرفو يحتاج أن تخبره بالزاوية المطلوبة؛ هو يتحرك إليها ويثبت عندها وحده.', 'كلما أردت زاوية جديدة؛ أعطه وقتاً (delay) ليصل قبل الأمر التالي.'],
    [/Serial\.begin/, 'يفتح قناة الحديث بين اللوحة والحاسوب. السرعة يجب أن تطابق ما في الشاشة التسلسلية.', 'مرة واحدة في setup()، قبل أي Serial.print.'],
    [/Serial\.(available|read)/, 'يقرأ ما يرسله الحاسوب إلى اللوحة، فتتحكم بالبرنامج من لوحة المفاتيح.', 'داخل loop() عندما ينتظر البرنامج أوامر من الشاشة التسلسلية.', () => 'يتحقق مما وصل من الحاسوب عبر الاتصال التسلسلي أو يقرؤه.'],
    [/Serial\.print/, 'لا ترى ما يحدث داخل المتحكم؛ الطباعة نافذتك على قيم المتغيرات. هكذا يكتشف المبرمجون الأخطاء.', 'عند الاختبار وتتبع الخطأ، مع delay أو عند التغيّر فقط حتى لا تغرق الشاشة.'],
    [/\bmap\s*\(/, 'مجال القراءة (0 إلى 1023) يختلف عن مجال الأمر (0 إلى 255 أو 0 إلى 180 درجة)؛ map تترجم بالتناسب.', 'كلما ربطت قراءة حساس بأمر مخرج مجاله مختلف.'],
    [/\bconstrain\s*\(/, 'يمنع القيمة من الخروج عن حدود آمنة.', 'بعد حساب قيمة قد تتجاوز ما تقبله القطعة.', () => 'يحصر القيمة بين حد أدنى وحد أعلى.'],
    [/\btone\s*\(/, 'الجرس الخامل يحتاج موجة بتردد معيّن ليصدر نغمة؛ tone تولدها دون أن تشغل البرنامج.', 'عندما تريد نغمة بتردد تختاره.', () => 'يولد نغمة على الجرس بالتردد المكتوب (بالهرتز).'],
    [/\bnoTone\s*\(/, 'النغمة تستمر حتى توقفها.', 'بعد مدة النغمة المطلوبة.', () => 'يوقف النغمة على الجرس.'],
    [/millis\s*\(/, 'يقيس الزمن دون أن يوقف البرنامج، فيبقى يرى الأزرار والحساسات.', 'عندما تحتاج توقيتاً وفي الوقت نفسه مراقبة مداخل.'],
    [/^\s*for\s*\(/, 'تكرار عدد محدد من المرات دون نسخ الأسطر، والعداد يتغير في كل دورة (مثل سطوع يزيد تدريجياً).', 'عند التدرج أو تكرار نمط عدداً معروفاً من المرات.'],
    [/^\s*while\s*\(/, 'ينتظر أو يكرر حتى يتغير شرط.', 'عندما لا تعرف عدد المرات مسبقاً.'],
    [/^\s*(\}\s*)?else\s+if\b/, 'حالة ثالثة لها سلوك مختلف.', 'عندما يكون للقراءة أكثر من حالتين.', () => 'وإلا إذا تحقق شرط آخر: ينفّذ ما بعده.'],
    [/^\s*(\}\s*)?else\b/, 'ما يحدث عندما لا يتحقق الشرط؛ بدونه تبقى القطعة على آخر حالة.', 'عندما يجب أن يحدث شيء محدد في الحالتين.'],
    [/^\s*if\s*\(/, 'البرنامج يتخذ قراراً: يتصرف بحسب ما قرأه، لا بالترتيب الأعمى.', 'كلما اختلف السلوك حسب حالة زر أو قيمة حساس أو عداد.'],
    [/^\s*return\b/, 'يعيد نتيجة الدالة لمن استدعاها.', 'في آخر دالة تحسب قيمة.', () => 'يخرج من الدالة ويعيد القيمة المكتوبة.'],
    [/^\s*(?:const\s+)?(?:int|long|float|bool|byte|unsigned long|String)\s+\w+/, 'اسم واضح بدل رقم مجهول: تقرأ led بدل 9، وتغيّر الرجل من مكان واحد.', 'في أعلى البرنامج إن احتاجه أكثر من مكان، وداخل loop() إن كان مؤقتاً لدورة واحدة.'],
    [/(\w+)\s*(\+\+|--|\+=|-=)/, 'العداد يتذكر كم مرة حدث الشيء.', 'كلما وقع الحدث الذي تعدّه.', m => `يغيّر قيمة ${m[1]} (${m[2] === '++' ? 'يزيدها واحداً' : m[2] === '--' ? 'ينقصها واحداً' : 'يضيف إليها أو يطرح منها'}).`],
    [/^\s*(\w+)\s*=\s*[^=]/, 'يحفظ نتيجة جديدة في المتغير ليستعملها ما بعده.', 'عندما تتغير القيمة أثناء التشغيل.', m => `يضع في ${m[1]} قيمة جديدة.`],
    [/^\s*(\w+)\s*\([^;]*\)\s*;/, 'يشغّل دالة كتبتها في مكان آخر بدل تكرار أسطرها.', 'كلما احتجت ذلك العمل.', m => `يستدعي الدالة ${m[1]}() فتُنفَّذ أسطرها ثم يعود البرنامج إلى هنا.`],
  ];
  const WHERE = { '': 'خارج الدوال (أعلى البرنامج): يُقرأ مرة قبل كل شيء ويراه البرنامج كله.', setup: 'داخل setup(): يُنفَّذ مرة واحدة عند تشغيل اللوحة.', loop: 'داخل loop(): يُنفَّذ في كل دورة، مرات كثيرة في الثانية ما لم يوقفه delay.' };

  // every line: what it does, why it is there, when you need it, where it runs, and whether this lesson added it
  // lines RoboCode.explain leaves without words
  function more(raw) {
    const c = raw.replace(/\/\/.*$/, '').trim(); let m;
    if (/^\}?\s*else\b/.test(c)) return 'وإلا: إن لم يتحقق الشرط السابق، ينفّذ Arduino ما بين هذين القوسين بدلاً منه.';
    if ((m = /^Serial\.print\s*\(\s*"([^"]*)"/.exec(c))) return `يطبع «${m[1]}» على الشاشة التسلسلية ويبقى على السطر نفسه، فيأتي الرقم بعده مباشرة.`;
    if ((m = /^(long|int|float|bool)\s+(\w+)\s*\(/.exec(c))) return `بداية دالة ${m[2]}() تحسب قيمة من نوع ${m[1]} وتعيدها لمن استدعاها بـ return.`;
    return 'سطر من الكود.';
  }
  function explainCode(src, fresh) {
    const what = {}; (Code ? Code.explain(src) : []).forEach(x => (what[x.line] = x.text));
    const out = []; let fn = '', depth = 0;
    src.split('\n').forEach((raw, i) => {
      const c = raw.replace(/\/\/.*$/, ''), t = c.trim(), header = /^\s*void\s+(\w+)\s*\(/.exec(c);
      if (header && depth === 0) fn = header[1];
      const where = header ? '' : depth === 0 ? WHERE[''] : WHERE[fn] || `داخل الدالة ${fn}(): يُنفَّذ كلما استُدعيت.`;
      const opens = (c.match(/\{/g) || []).length, closes = (c.match(/\}/g) || []).length;
      depth = Math.max(0, depth + opens - closes); if (depth === 0 && !header) fn = '';
      if (!t || /^[{}]+;?$/.test(t)) return;
      const com = /\/\/\s*(.+)$/.exec(raw);
      let w = null, m = null; for (const r of WHY) if ((m = r[0].exec(c))) { w = r; break; }
      const text = what[i + 1] || (w && w[3] ? w[3](m) : '');
      out.push({ line: i + 1, code: raw.trim(), what: text || more(raw), why: w ? w[1] : '', when: w ? w[2] : '', where, note: com ? com[1] : '', fresh: !!(fresh && fresh.has(i)) });
    });
    return out;
  }

  // ---------------------------------------------------------------- the circuit, part by part
  const PART_WHY = {
    led: (P, pins) => [`الطرف الطويل (+) يأتيه سلك من الرجل ${pins[0]}، والطرف القصير (−) يمر بمقاومة 220 Ω إلى خط الأرضي (−) في لوحة التجارب.`, 'لماذا المقاومة؟ اللمبة لا تحد تيارها بنفسها؛ بدون مقاومة يمر تيار كبير فتحترق هي أو رجل Arduino. 220 Ω تجعل التيار نحو 15 مللي أمبير.', 'لماذا الاتجاه مهم؟ اللمبة ثنائي: يمر فيها التيار في اتجاه واحد فقط، من الطويل إلى القصير.'],
    btn: (P, pins) => [`طرف الزر موصول بالرجل ${pins[0]}، وطرفه المقابل على خط الأرضي.`, 'لماذا بلا مقاومة؟ الكود يفعّل INPUT_PULLUP: مقاومة داخلية تبقي الرجل HIGH وهي حرة. الضغط يوصلها بالأرضي فتقرأ LOW.', 'لاحظ: الضغط يعطي LOW لا HIGH، لهذا الشرط في الكود == LOW.'],
    buz: (P, pins) => [`الطرف (+) على الرجل ${pins[0]}، والطرف (−) على خط الأرضي.`, 'الجرس الفعّال فيه مذبذب داخلي: يكفيه 5 فولت ليصفر، فيعمل بـ digitalWrite مثل اللمبة.'],
    pot: (P, pins) => [`الطرفان الخارجيان على خطي 5V والأرضي، والطرف الأوسط (المسّاحة) بسلك إلى ${pins[0]}.`, 'لماذا ثلاثة أطراف؟ المقاومة مقسّم جهد: تدوير المقبض يحرك المسّاحة بين 0 و5 فولت، فيقرأ analogRead من 0 إلى 1023.'],
    ldr: (P, pins) => [`حساس الضوء من خط 5V إلى نقطة موصولة بسلك إلى ${pins[0]}، ومن النقطة نفسها مقاومة 10 kΩ إلى الأرضي.`, 'لماذا المقاومة الثانية؟ الحساس يغيّر مقاومته لا جهده؛ مع مقاومة ثابتة يصيران مقسم جهد، فيرتفع الجهد على الرجل كلما زاد الضوء.'],
    sonar: (P, pins) => [`VCC على خط 5V، وGND على خط الأرضي، وTRIG على الرجل ${pins[0]}، وECHO على الرجل ${pins[1]}.`, 'لماذا رجلان؟ Arduino يرسل نبضة على TRIG ليطلق الحساس الصوت، ثم يقيس على ECHO زمن عودة الصدى.'],
    servo: (P, pins) => [`السلك البرتقالي (الإشارة) على الرجل ${pins[0]}، والأحمر على خط 5V، والبني على خط الأرضي.`, 'لماذا رجل PWM؟ السيرفو يفهم الزاوية من عرض نبضة تتكرر 50 مرة في الثانية، ومكتبة Servo تولدها.', 'في المشاريع الحقيقية: السيرفو الكبير يُغذّى من مصدر منفصل لأن تياره قد يعيد تشغيل اللوحة.'],
    motor: (P, pins) => [`ENA على الرجل ${pins[0]} (السرعة)، وIN1 وIN2 على ${pins[1]} و${pins[2]} (الاتجاه)، وأرضي المشغّل موصول بأرضي Arduino.`, 'لماذا L298N؟ المحرك يحتاج تياراً أكبر بعشر مرات مما تعطيه رجل Arduino، والمشغّل يأخذ الأمر الصغير ويوصل تيار البطارية الكبير.', 'لماذا الأرضي المشترك؟ الجهد يُقاس بين نقطتين؛ بلا أرضي مشترك لا يفهم المشغّل إشارة Arduino.'],
  };
  function explainCircuit(C, L, placed, wired) {
    const jk = w => w[0] + '|' + w[1], rows = [];
    const rail = C.bench(L).wires.filter(w => w[2] === 'j' && /^r:/.test(w[1]));
    if (L.parts.length) rows.push({ name: 'لوحة التجارب وخطوطها', status: rail.every(w => wired.has(jk(w))) ? 'ok' : 'todo', lines: ['خطا الأرضي (−) و5V (+) يمتدان على طول لوحة التجارب. سلك واحد من Arduino إلى كل خط يغذّي كل القطع، بدل سلك لكل قطعة.', 'ثقوب العمود الواحد (a إلى e) موصولة ببعضها من الداخل؛ لهذا تُركّب القطعة وسلكها في العمود نفسه.'] });
    else rows.push({ name: 'لمبة L المدمجة', status: 'ok', lines: ['على لوحة Arduino نفسها لمبة صغيرة موصولة من الداخل بالرجل 13 مع مقاومتها. لهذا لا يحتاج الدرس الأول أي قطعة أو سلك.'] });
    for (const id of L.parts) {
      const P = C.PARTS[id], j = P.wires.filter(w => w[2] === 'j'), pins = j.map(w => C.PIN_NAME(w[0]));
      const st = !placed.has(id) ? 'tray' : j.every(w => wired.has(jk(w))) ? 'ok' : 'todo';
      rows.push({ name: P.name, status: st, pins, lines: (PART_WHY[P.kind] || (() => []))(P, pins) });
    }
    return rows;
  }

  // ---------------------------------------------------------------- the first real problem, in the order a teacher checks
  const KEYW = new Set(['if', 'for', 'while', 'switch', 'return', 'sizeof', 'setup', 'loop']);
  const calls = s => { const n = {}; bare(s.split('\n').map(bare).join('\n')).replace(/\b([A-Za-z_][\w.]*)\s*\(/g, (_, f) => { if (!KEYW.has(f)) n[f] = (n[f] || 0) + 1; }); return n; };
  // a: { L, src, unplaced: [names], missing: [names], newSol: [solution lines new in this lesson], check: C.check result, burnt, log }
  function diagnose(a) {
    const out = [];
    if (a.unplaced.length) out.push({ kind: 'bad', title: 'قطع لم تُركّب بعد', body: `ما زالت في الصندوق: ${a.unplaced.join('، ')}. افتح «ركّب ووصّل» واضغط كل قطعة لتنتقل إلى مكانها.`, tab: 'wire' });
    if (a.missing.length) out.push({ kind: 'bad', title: 'أسلاك غير موصولة', body: `ينقص: ${a.missing.join('، ')}. بدون هذه الأسلاك لن تستجيب القطعة مهما كان الكود صحيحاً.`, tab: 'wire' });
    const c = Code.compile(a.src);
    if (c.errors.length) { const e = c.errors[0]; out.push({ kind: 'bad', title: `خطأ كتابة في السطر ${e.line}`, body: `${e.msg} ${e.hint || ''}`, line: e.line, tab: 'code' }); return out; }
    if (a.burnt) out.push({ kind: 'bad', title: 'لمبة احترقت في آخر تشغيل', body: 'مرّ فيها تيار بلا مقاومة. في هذا المحاكي المقاومة تُركّب مع اللمبة، فالسبب غالباً سلك على 5V مباشرة.' });
    Code.review(a.src).filter(x => x.kind === 'bug').forEach(x => out.push({ kind: 'bad', title: 'خطأ منطقي في الكود', body: x.text, tab: 'code' }));
    if (a.check && !a.check.ok) {
      out.push({ kind: 'warn', title: 'البرنامج لا يحقق المهمة بعد', body: a.check.msg + (a.check.hint ? ' ' + a.check.hint : ''), line: a.check.line, tab: 'code' });
      const want = calls(a.newSol.join('\n')), have = calls(a.src), short = Object.keys(want).filter(f => (have[f] || 0) < want[f]);
      if (short.length) out.push({ kind: 'tip', title: 'ما الذي ينقص كودك؟', body: short.map(f => (have[f] ? `الحل يستعمل ${f}() ${want[f]} مرات وكودك ${have[f]}.` : `الحل يستعمل ${f}() ولا أراها في كودك.`)).join(' ') + ' ابحث في شرح الدرس عن هذا الأمر.' });
      const mine = new Set(a.src.split('\n').map(bare).filter(Boolean)), lack = a.newSol.map(bare).filter(x => x && !mine.has(x) && !/^[{}]+$/.test(x));
      if (lack.length) out.push({ kind: 'tip', title: 'إن علقت فعلاً', body: 'هذه أسطر من الحل الجديدة في هذا الدرس ولا توجد في كودك بالشكل نفسه. اقرأها بعد أن تحاول بنفسك:', reveal: lack.slice(0, 4) });
    }
    const L = a.log || [], wrongW = L.filter(x => x.k === 'wire-bad'), fails = L.filter(x => x.k === 'check-bad').length;
    if (wrongW.length >= 2) { const last = wrongW[wrongW.length - 1].x; out.push({ kind: 'tip', title: 'ملاحظة على التوصيل', body: `أخطأت في اختيار الرجل ${wrongW.length} مرات${last && last.to ? '، آخرها لـ ' + last.to : ''}. القاعدة: ابحث في أعلى الكود عن رقم الرجل في سطر int، فهو الرجل التي يخرج منها السلك.` }); }
    if (fails >= 3) out.push({ kind: 'tip', title: 'جرّبت التحقق كثيراً', body: `ضغطت «تحقق» ${fails} مرات. خذ خطوة إلى الوراء: اضغط «شغّل» وراقب أرجل اللوحة أسفل النموذج وأنت تقرأ الكود سطراً سطراً. أين يختلف ما تراه عما تتوقعه؟` });
    if (!out.length) out.push({ kind: 'ok', title: a.check && a.check.ok ? 'لا توجد مشكلة: المهمة محققة' : 'لا أرى مشكلة', body: a.check && a.check.ok ? 'التوصيل كامل والكود يحقق المطلوب. جرّب تحدي «فكّر خارج الصندوق» في شرح الدرس.' : 'التوصيل كامل والكود يُترجم بلا أخطاء. اضغط «تحقق من الحل».' });
    return out;
  }

  // ---------------------------------------------------------------- the activity log
  const LOG = {
    open: x => `فتح الدرس «${x.title}»`, tab: x => `انتقل إلى «${x.name}»`, quiz: x => (x.ok ? 'أجاب السؤال السريع إجابة صحيحة' : `أجاب السؤال السريع خطأ: «${x.a}»`),
    place: x => `ركّب ${x.name} على لوحة التجارب`, 'wire-ok': x => `وصّل سلك ${x.to} بالرجل ${x.pin}`, 'wire-bad': x => `اختار الرجل ${x.pin} لسلك ${x.to} (خطأ: ${x.why})`,
    auto: x => `استعمل «${x.what}»`, edit: x => `عدّل الكود: ${x.what}`, compile: x => `خطأ كتابة في السطر ${x.line}: ${x.msg}`, run: x => (x.miss ? `شغّل البرنامج وما زالت ${x.miss} أسلاك ناقصة` : 'شغّل البرنامج على اللوحة'),
    stop: () => 'أوقف البرنامج', crash: x => `توقف البرنامج بخطأ: ${x.msg}`, burnt: () => 'احترقت لمبة أثناء التشغيل', 'check-ok': x => `نجح التحقق: ${x.msg}`, 'check-bad': x => `فشل التحقق: ${x.msg}`, 'check-wait': x => `حاول التحقق قبل أن يكمل: ${x.what}`,
    hint: x => `طلب التلميح ${x.n}`, explain: () => 'طلب شرح الكود', review: () => 'طلب مراجعة الكود', solve: () => 'كشف الحل', reset: () => 'أعاد كود البداية',
    env: x => x.what, 'plan-io': x => (x.shown ? 'طلب إجابة جدول المدخلات والمخرجات' : x.ok ? 'حدّد المدخلات والمخرجات صحيحاً' : `أخطأ في ${x.wrong} من صفوف المدخلات والمخرجات`), 'plan-order': x => (x.ok ? 'رتّب خطوات البرنامج بالكلام صحيحاً' : 'اختار خطوة في غير ترتيبها'), gline: x => `كتب بنفسه سطراً صحيحاً: ${x.code}`, gpeek: x => `طلب من المساعد ${x.full ? 'السطر كاملاً' : 'شكل السطر'}: ${x.what}`, ginsert: x => `أدخل المساعد السطر: ${x.code}`, gmode: x => `انتقل إلى «${x.mode}»`, serial: x => `أرسل «${x.text}» عبر الشاشة التسلسلية`, press: x => `ضغط الزر ${x.n} مرة`, knob: x => `غيّر ${x.name} إلى ${x.v}`, help: () => 'طلب المساعدة في حل المشكلة', save: x => `حفظ المشروع «${x.name}»`, print: () => 'طبع تقرير المشروع', circuit: () => 'طلب شرح التركيب',
  };
  const logText = e => (LOG[e.k] ? LOG[e.k](e.x || {}) : e.k);
  function summary(log, now) {
    const n = k => log.filter(e => e.k === k).length, t0 = log.length ? log[0].t : now, mins = Math.max(0, Math.round(((now || Date.now()) - t0) / 60000));
    return { mins, edits: n('edit'), runs: n('run'), checks: n('check-ok') + n('check-bad'), fails: n('check-bad'), wrongWires: n('wire-bad'), hints: n('hint') + n('gpeek'), typed: n('gline'), compile: n('compile'), solved: n('check-ok') > 0, peeked: n('solve') > 0 };
  }
  // what changed between two versions of the code, in words
  function diffText(a, b) {
    const A = a.split('\n').map(bare).filter(Boolean), B = b.split('\n').map(bare).filter(Boolean), sa = new Set(A), sb = new Set(B);
    const add = B.filter(x => !sa.has(x)), del = A.filter(x => !sb.has(x));
    if (!add.length && !del.length) return '';
    const q = x => '«' + (x.length > 40 ? x.slice(0, 40) + '…' : x) + '»';
    return [add.length && (add.length === 1 ? 'أضاف ' + q(add[0]) : `أضاف ${add.length} أسطر، منها ${q(add[0])}`), del.length && (del.length === 1 ? 'حذف ' + q(del[0]) : `حذف ${del.length} أسطر`)].filter(Boolean).join('، و');
  }

  // ---------------------------------------------------------------- the printable report
  // d: { title, sub, who, img (data URL) | svg (markup), parts: [[name, qty, note]], wires: [[from, to]], circuit: [{ name, lines }], code, result, facts: [[label, value]], log: [text] }
  function reportHTML(d) {
    const code = (d.code || '').split('\n').map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l) || '&nbsp;'}</td></tr>`).join('');
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(d.title)} · تقرير مشروع</title>${d.base ? `<base href="${esc(d.base)}"><link rel="stylesheet" href="css/style.css">` : ''}
<style>body{font:14px/1.7 "Segoe UI",Tahoma,Arial,sans-serif;color:#14213D;background:#fff;margin:0;padding:28px 34px;max-width:900px}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid #F79C0C;padding-bottom:10px;margin-bottom:18px}
header b{font-size:22px}header small{color:#5b6475;display:block}h2{font-size:16px;margin:22px 0 8px;padding-inline-start:10px;border-inline-start:4px solid #045BCC}
.pic{border:1px solid #d9dee8;border-radius:12px;overflow:hidden;text-align:center;background:#f6f8fb}.pic img,.pic svg{max-width:100%;height:auto;display:block;margin:auto}.pic svg{width:100%}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #d9dee8;padding:5px 8px;text-align:start;vertical-align:top}th{background:#eef2f8}
.facts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.facts div{border:1px solid #d9dee8;border-radius:10px;padding:6px 10px}.facts small{display:block;color:#5b6475}
.code{direction:ltr;font:12px/1.5 Consolas,monospace}.code td:first-child{width:34px;color:#8a93a6;text-align:end;background:#f6f8fb}.code td{border:0;padding:0 8px;white-space:pre-wrap}
.code{border:1px solid #d9dee8}ul{margin:4px 0;padding-inline-start:20px}.ok{color:#2d6a12}.bad{color:#b42318}footer{margin-top:26px;color:#8a93a6;font-size:12px;border-top:1px solid #d9dee8;padding-top:8px}
@media print{body{padding:0}h2{break-after:avoid}.pic,table{break-inside:avoid}}</style></head><body>
<header><div><b>${esc(d.title)}</b><small>${esc(d.sub || '')}</small></div><div style="text-align:end"><b style="font-size:15px">POWER LOGIC</b><small>${esc(d.who ? 'المتدرب: ' + d.who : '')}</small><small>${esc(new Date().toLocaleString('ar'))}</small></div></header>
${d.facts && d.facts.length ? `<div class="facts">${d.facts.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
${d.img || d.svg ? `<h2>صورة الدائرة</h2><div class="pic">${d.img ? `<img src="${d.img}" alt="صورة الدائرة">` : d.svg}</div>` : ''}
${d.parts && d.parts.length ? `<h2>قائمة القطع</h2><table><tr><th>القطعة</th><th>العدد</th><th>ملاحظة</th></tr>${d.parts.map(([n, q, x]) => `<tr><td>${esc(n)}</td><td>${esc(q)}</td><td>${esc(x || '')}</td></tr>`).join('')}</table>` : ''}
${d.wires && d.wires.length ? `<h2>جدول التوصيل</h2><table><tr><th>من</th><th>إلى</th></tr>${d.wires.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>` : ''}
${d.circuit && d.circuit.length ? `<h2>كيف رُكّبت الدائرة ولماذا</h2>${d.circuit.map(r => `<p><b>${esc(r.name)}</b></p><ul>${r.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`).join('')}` : ''}
${d.code ? `<h2>الكود</h2><table class="code">${code}</table>` : ''}
${d.result ? `<h2>النتيجة</h2><p class="${d.result.ok ? 'ok' : 'bad'}">${esc(d.result.text)}</p>` : ''}
${d.log && d.log.length ? `<h2>سجل العمل</h2><ul>${d.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
<footer>تقرير من مختبر POWER LOGIC للتحكم الصناعي. الدائرة والكود من عمل المتدرب على المحاكي.</footer></body></html>`;
  }
  function print(d) {
    const html = reportHTML(d), w = window.open('', '_blank');
    if (w) { w.document.open(); w.document.write(html); w.document.close(); w.onload = () => setTimeout(() => w.print(), 300); if (w.document.readyState === 'complete') setTimeout(() => w.print(), 500); return true; }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close(); setTimeout(() => { f.contentWindow.print(); setTimeout(() => f.remove(), 2000); }, 500);
    return true;
  }
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------------------------------------------------------------- guided writing: the trainee types, this follows every keystroke
  // same meaning = same key: comments and spacing do not matter, so "x=1;" and "x = 1;  // set" match
  const lineKey = s => bare(s).replace(/\s*([(){};,=<>+\-*/!&|])\s*/g, '$1');
  // walk the solution in order and find each of its lines in the trainee's code (in order too, so repeated lines such as "}" pair up)
  function guide(sol, src, only) {
    const S = sol.split('\n'), SK = S.map(lineKey), R = src.split('\n').map(lineKey), pos = {}, steps = [];
    // best in-order pairing of the two codes (longest common subsequence), so one stray "}" cannot shift everything after it
    const n = S.length, m = R.length, D = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let r = m - 1; r >= 0; r--) D[i][r] = SK[i] && SK[i] === R[r] ? D[i + 1][r + 1] + 1 : Math.max(D[i + 1][r], D[i][r + 1]);
    for (let i = 0, r = 0; i < n && r < m;) { if (SK[i] && SK[i] === R[r]) { pos[i] = r; i++; r++; } else if (D[i + 1][r] >= D[i][r + 1]) i++; else r++; }
    // identical lines ("}" mostly): when one is missing, it is the new one the trainee has to write, not the old one already there
    if (only) S.forEach((_, k) => {
      if (!SK[k] || only.has(k) || pos[k] !== undefined) return;
      const s = [...only].filter(x => SK[x] === SK[k] && pos[x] !== undefined).sort((x, y) => Math.abs(x - k) - Math.abs(y - k))[0];
      if (s !== undefined) { pos[k] = pos[s]; delete pos[s]; }
    });
    S.forEach((line, k) => { if (SK[k] && (!only || only.has(k))) steps.push({ k, line: line.replace(/\s+$/, ''), key: SK[k], done: pos[k] !== undefined }); });
    const next = steps.find(x => !x.done) || null;
    // where the next line goes: right after the nearest earlier solution line already in the code
    let at = 0; if (next) for (let k = next.k - 1; k >= 0; k--) if (pos[k] !== undefined) { at = pos[k] + 1; break; }
    return { steps, next, at, done: steps.filter(x => x.done).length, used: new Set(Object.values(pos)) };
  }
  // what the trainee is typing right now for that line: on track, or where it first differs (without giving the answer)
  function typing(src, g) {
    if (!g.next) return null; const T = g.next.key; let best = null;
    src.split('\n').forEach((l, r) => {
      if (g.used.has(r)) return; const K = lineKey(l); if (!K) return;
      let n = 0; while (n < K.length && n < T.length && K[n] === T[n]) n++;
      if (n >= 3 && (!best || n > best.n)) best = { r, n, K };
    });
    if (!best) return null;
    return T.startsWith(best.K) ? { line: best.r + 1, state: 'partial', pct: Math.round((best.K.length / T.length) * 100) } : { line: best.r + 1, state: 'diff', good: best.K.slice(0, best.n), bad: best.K.slice(best.n, best.n + 14) };
  }
  // the shape of a line with the names and numbers left blank: keywords, functions and constants stay
  const KEEP = new Set('int void const if else for while return long float bool byte unsigned char HIGH LOW OUTPUT INPUT INPUT_PULLUP true false Serial A0 A1 A2 A3 A4 A5'.split(' '));
  const skeleton = line => line.replace(/\b[A-Za-z_]\w*\b|\b\d+\b/g, (w, o, s) => (KEEP.has(w) || /^\s*[(.]/.test(s.slice(o + w.length)) || s[o - 1] === '.' ? w : '_'.repeat(Math.max(2, w.length))));

  const api = { guide, typing, skeleton, lineKey, explainCode, explainCircuit, diagnose, logText, summary, diffText, reportHTML, print, download, esc };
  if (typeof module !== 'undefined') module.exports = api; else root.ArdMentor = api;
})(typeof window !== 'undefined' ? window : globalThis);
