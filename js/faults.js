/* Fault-finding exercises for the panel builder. Each takes a ready-made panel (PANEL_EXAMPLES), breaks it on purpose
   (mutate the design, or setup the part states after loading), and asks the student to find the cause.
   test: how tests/faults.test.js proves the fault shows its symptom (and the healthy panel does not). */
(function () {
  const part = (b, id) => b.parts.find(p => p.id === id);
  const drop = (d, a, b) => { d.wires = d.wires.filter(w => !((w.a === a && w.b === b) || (w.a === b && w.b === a))); return d; };
  const add = (d, a, b, c = '#dc2626') => { d.wires.push({ a, b, c }); return d; };
  const prop = (d, id, k, v) => { d.parts.find(p => p.id === id).props[k] = v; return d; };
  const power = (...ids) => b => ids.forEach(id => (part(b, id).st.on = true));

  const F = {
    'dol-no-seal': {
      ex: 'تشغيل مباشر DOL', title: 'المحرك لا يكمل بعد ترك زر التشغيل',
      story: 'يقول العامل: المحرك يدور ما دمت ضاغطاً على زر التشغيل S2، وعندما أترك الزر يتوقف فوراً.',
      mutate: d => drop(d, 'S2.13', 'K1.13'), setup: power('Q1', 'Q2'),
      choices: ['زر الإيقاف S1 لا يفتح', 'سلك الإمساك الذاتي إلى التلامس K1.13 مفصول', 'الأوفرلود F1 فاصل', 'ملف الكونتاكتور K1 محروق'], answer: 1,
      how: { press: 'S2', tool: 'meter', probe: ['K1.13', 'X1.N'] }, hint: 'اضغط S2 واتركه، ثم قِس بالملتيميتر بين K1.13 و X1.N. هل يصل الجهد إلى تلامس الإمساك الذاتي؟',
      test: { press: ['S2'], run: 2, expect: b => !part(b, 'K1').st.on },
    },
    'dol-no-neutral': {
      ex: 'تشغيل مباشر DOL', title: 'لا شيء يعمل عند الضغط على التشغيل',
      story: 'القواطع مرفوعة، لكن عند الضغط على زر التشغيل لا يعمل الكونتاكتور ولا تضيء لمبة التشغيل.',
      mutate: d => drop(d, 'K1.A2', 'X1.N'), setup: power('Q1', 'Q2'),
      choices: ['القاطع Q1 فاصل', 'سلك النيوترال إلى أطراف A2 و X2 مفصول', 'المحرك محروق', 'زر التشغيل S2 تالف'], answer: 1,
      how: { press: 'S2', tool: 'meter', probe: ['K1.A1', 'K1.A2'] }, hint: 'اضغط S2 مع الملتيميتر: قِس بين K1.A1 و X1.N، ثم بين K1.A1 و K1.A2.',
      test: { press: ['S2'], run: 0, expect: b => !part(b, 'K1').st.on },
    },
    'dol-single-phase': {
      ex: 'تشغيل مباشر DOL', title: 'طنين في المحرك ثم فصل الأوفرلود',
      story: 'عند التشغيل يصدر المحرك طنيناً ولا يدور، وبعد نحو نصف دقيقة يفصل الأوفرلود وتضيء لمبة العطل.',
      mutate: d => drop(d, 'F1.6', 'M1.W'), setup: power('Q1', 'Q2'),
      choices: ['الحمل الميكانيكي زائد', 'فاز مفقود: سلك W بين الأوفرلود والمحرك مفصول', 'ضبط Ir منخفض جداً', 'النيوترال مفصول'], answer: 1,
      how: { press: 'S2', tool: 'meter', probe: ['M1.V', 'M1.W'] }, hint: 'أثناء التشغيل قِس الجهد على أطراف المحرك: U-V ثم V-W ثم U-W. يجب أن تكون الثلاثة 400V.',
      test: { press: ['S2'], run: 3, expect: b => part(b, 'M1').st.mode === 'single' },
    },
    'dol-low-ir': {
      ex: 'تشغيل مباشر DOL', title: 'الأوفرلود يفصل بعد كل تشغيل',
      story: 'الأوفرلود يفصل بعد ثوانٍ قليلة من كل تشغيل، مع أن المحرك سليم والحمل عادي.',
      mutate: d => prop(d, 'F1', 'Ir', 1.5), setup: power('Q1', 'Q2'),
      choices: ['المحرك يعمل على فازين', 'ضبط تيار الأوفرلود Ir أقل بكثير من تيار المحرك المقنن', 'الكونتاكتور صغير على الحمل', 'القاطع Q1 صغير'], answer: 1,
      how: { press: 'S2', tool: 'clamp', look: 'M1' }, hint: 'استخدم الكلامب على سلك المحرك وقارن التيار بقيمة Ir المكتوبة على الأوفرلود (اضغطه لترى خصائصه).',
      test: { press: ['S2'], run: 25, expect: b => part(b, 'F1').st.trip },
    },
    'dol-burnt-coil': {
      ex: 'تشغيل مباشر DOL', title: 'اللمبة تضيء والكونتاكتور لا يعمل',
      story: 'عند الضغط على التشغيل تضيء لمبة التشغيل H1 ما دام الزر مضغوطاً، لكن الكونتاكتور لا يعمل والمحرك لا يدور.',
      setup: b => { power('Q1', 'Q2')(b); part(b, 'K1').st.burnt = true; },
      choices: ['النيوترال مفصول', 'ملف الكونتاكتور K1 محروق (مفتوح)', 'زر التشغيل S2 تالف', 'القاطع Q1 فاصل'], answer: 1,
      how: { press: 'S2', tool: 'meter', probe: ['K1.A1', 'K1.A2'] }, hint: 'أثناء الضغط قِس بين K1.A1 و K1.A2. إذا كان الجهد 230V والكونتاكتور لا يسحب فالمشكلة في الملف نفسه. (زر "إعادة ضبط الأعطال" يبدّل الملف.)',
      test: { press: ['S2'], run: 0, expect: b => !part(b, 'K1').st.on && part(b, 'H1').st.lit === false },
    },
    'fr-no-interlock': {
      ex: 'عكس حركة مع تعشيق', title: 'القاطع الرئيسي يفصل عند العكس',
      story: 'في دائرة عكس الحركة: والمحرك يدور للأمام، إذا ضغط العامل زر العكس S3 يفصل القاطع الرئيسي Q1 مع صوت فرقعة.',
      mutate: d => {
        [['K1.14', 'K2.21'], ['K2.22', 'K1.A1'], ['K2.14', 'K1.21'], ['K1.22', 'K2.A1']].forEach(([a, b]) => drop(d, a, b));
        return add(add(d, 'K1.14', 'K1.A1'), 'K2.14', 'K2.A1');
      },
      setup: power('Q1', 'Q2'),
      choices: ['المحرك تالف', 'التعشيق الكهربائي (التلامسات المغلقة 21-22 بين K1 و K2) غير موجود', 'ضبط الأوفرلود خطأ', 'زر الإيقاف لا يعمل'], answer: 1,
      how: { tool: 'why', look: 'K2' }, hint: 'تتبّع مسار ملف K2: هل يمر عبر تلامس مغلق NC من K1؟ وهل يمر ملف K1 عبر تلامس مغلق من K2؟',
      test: { press: ['S2', 'S3'], run: 1, expect: b => part(b, 'Q1').st.trip },
    },
    'sd-wrong-delta': {
      ex: 'نجمة / دلتا بمؤقت', title: 'المحرك يضعف عند الانتقال إلى الدلتا',
      story: 'المحرك يبدأ بالنجمة بشكل طبيعي، لكن بعد أن ينتقل المؤقت إلى الدلتا يتوقف المحرك عن الدوران.',
      mutate: d => { drop(d, 'K3.2', 'M1.W2'); drop(d, 'K3.6', 'M1.V2'); return add(add(d, 'K3.2', 'M1.V2', '#8b4513'), 'K3.6', 'M1.W2', '#6b7280'); },
      setup: power('Q1', 'Q2'),
      choices: ['المؤقت KT1 تالف', 'أسلاك الدلتا من K3 إلى أطراف المحرك W2-U2-V2 موصولة بترتيب خاطئ', 'الأوفرلود فاصل', 'زر الإيقاف S1'], answer: 1,
      how: { press: 'S2', tool: 'why', look: 'K3' }, hint: 'في الدلتا يتصل U1 مع W2، و V1 مع U2، و W1 مع V2. تتبّع أسلاك K3 السفلية إلى المحرك.',
      test: { press: ['S2'], run: 8, expect: b => part(b, 'K3').st.on && part(b, 'M1').st.mode === 'open' },
    },
    'timer-swapped': {
      ex: 'مؤقت مع لمبتين', title: 'ترتيب اللمبات معكوس',
      story: 'المطلوب: لمبة صفراء أثناء العد، ثم خضراء بعد 3 ثوانٍ. لكن الخضراء تضيء فوراً والصفراء بعد 3 ثوانٍ.',
      mutate: d => { drop(d, 'KT1.16', 'H1.X1'); drop(d, 'KT1.18', 'H2.X1'); return add(add(d, 'KT1.16', 'H2.X1'), 'KT1.18', 'H1.X1'); },
      setup: b => { power('Q1')(b); part(b, 'S1').st.pos = 1; },
      choices: ['زمن المؤقت مضبوط خطأ', 'السلكان على التلامس المغلق 16 والمفتوح 18 للمؤقت مبدّلان', 'المؤقت من نوع تأخير فصل', 'اللمبة H1 تالفة'], answer: 1,
      how: { tool: 'meter', probe: ['KT1.15', 'KT1.16'] }, hint: 'قِس بين KT1.15 و KT1.16 قبل انتهاء الزمن وبعده، وانظر إلى أي لمبة يذهب كل سلك.',
      test: { press: [], run: 1, expect: b => part(b, 'H2').st.lit && !part(b, 'H1').st.lit },
    },
  };
  // A real photo (img/parts, credits in js/part-credits.js) of the part each fault is about, for the exercise cards.
  const IMG = { 'dol-no-seal': 'pushbutton', 'dol-no-neutral': 'terminal_n', 'dol-single-phase': 'fuse_nh', 'dol-low-ir': 'overload',
    'dol-burnt-coil': 'contactor_parts', 'fr-no-interlock': 'mccb', 'sd-wrong-delta': 'motor_open', 'timer-swapped': 'timer' };
  for (const k in IMG) F[k].img = IMG[k];
  window.PANEL_FAULTS = F;
  if (typeof module !== 'undefined' && module.exports) module.exports = F;
})();
