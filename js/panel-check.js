/* Design-exercise checker: compares the student's wires with a reference panel by connectivity (any route that joins
   the same points is accepted) and explains each mistake in words: WHERE (terminal and what it is) and WHAT is wrong.
   PanelCheck(ref, wires) -> { ok, missing: [{a, b, text}], wrong: [{a, b, text, short}] }.
   PanelCheck.task(ref) -> the panel with only the power circuit wired (control and neutral wires removed). */
(function () {
  const CTRL = ['#dc2626', '#2563eb']; // control and neutral wire colours in PANEL_EXAMPLES

  // What a terminal is, in the words an electrician would use.
  const ROLES = {
    contactor: { A1: 'بداية ملف الكونتاكتور', A2: 'نهاية ملف الكونتاكتور (ترجع للنيوترال)', 13: 'التلامس المساعد NO 13 (للإمساك الذاتي)', 14: 'التلامس المساعد NO 14 (للإمساك الذاتي)', 21: 'التلامس المساعد NC 21 (للتعشيق)', 22: 'التلامس المساعد NC 22 (للتعشيق)', 1: 'طرف القدرة الداخل L1', 3: 'طرف القدرة الداخل L2', 5: 'طرف القدرة الداخل L3', 2: 'طرف القدرة الخارج T1', 4: 'طرف القدرة الخارج T2', 6: 'طرف القدرة الخارج T3' },
    relay: { A1: 'بداية ملف الريلاي', A2: 'نهاية ملف الريلاي (للنيوترال)', 11: 'مشترك تلامس الريلاي COM 11', 12: 'تلامس الريلاي المغلق NC 12', 14: 'تلامس الريلاي المفتوح NO 14' },
    timer: { A1: 'بداية ملف المؤقت', A2: 'نهاية ملف المؤقت (للنيوترال)', 15: 'مشترك تلامس المؤقت 15', 16: 'تلامس المؤقت 16 (مغلق، يفتح بعد انتهاء الزمن)', 18: 'تلامس المؤقت 18 (مفتوح، يغلق بعد انتهاء الزمن)' },
    timerOff: { A1: 'بداية ملف مؤقت تأخير الفصل', A2: 'نهاية ملف المؤقت (للنيوترال)', 15: 'مشترك تلامس المؤقت 15', 16: 'تلامس المؤقت 16 (NC: يفتح فور التغذية ويرجع بعد الزمن)', 18: 'تلامس المؤقت 18 (NO: يغلق فور التغذية ويبقى مغلقاً مدة الزمن بعد الفصل)' },
    mcb3: { 1: 'دخل القاطع L1', 3: 'دخل القاطع L2', 5: 'دخل القاطع L3', 2: 'خرج القاطع L1', 4: 'خرج القاطع L2', 6: 'خرج القاطع L3' },
    motor3: { U: 'طرف المحرك U', V: 'طرف المحرك V', W: 'طرف المحرك W', PE: 'أرضي المحرك' },
    overload: { 1: 'دخل الأوفرلود L1', 3: 'دخل الأوفرلود L2', 5: 'دخل الأوفرلود L3', 2: 'خرج الأوفرلود إلى المحرك', 4: 'خرج الأوفرلود إلى المحرك', 6: 'خرج الأوفرلود إلى المحرك', 95: 'تلامس الأوفرلود NC 95 (يفصل التحكم عند الحمل الزائد)', 96: 'تلامس الأوفرلود NC 96', 97: 'تلامس إنذار الأوفرلود NO 97', 98: 'تلامس إنذار الأوفرلود NO 98' },
    pbNC: { 11: 'زر الإيقاف NC طرف 11', 12: 'زر الإيقاف NC طرف 12' },
    estop: { 11: 'زر الطوارئ NC طرف 11', 12: 'زر الطوارئ NC طرف 12' },
    pbNO: { 13: 'زر التشغيل NO طرف 13', 14: 'زر التشغيل NO طرف 14' },
    sel2: { 13: 'مفتاح الاختيار طرف 13', 14: 'مفتاح الاختيار طرف 14' },
    float: { 13: 'العوامة NO 13 (تغلق عند الامتلاء)', 14: 'العوامة NO 14', 21: 'العوامة NC 21 (مغلقة والخزان غير ممتلئ)', 22: 'العوامة NC 22' },
    limit: { 13: 'مفتاح نهاية الشوط NO 13', 14: 'مفتاح نهاية الشوط NO 14', 21: 'مفتاح نهاية الشوط NC 21', 22: 'مفتاح نهاية الشوط NC 22' },
    lamp: { X1: 'طرف اللمبة X1 (التغذية)', X2: 'طرف اللمبة X2 (النيوترال)' },
    supply: { N: 'نيوترال المصدر N', PE: 'أرضي المصدر PE', L1: 'فاز المصدر L1', L2: 'فاز المصدر L2', L3: 'فاز المصدر L3' },
    mcb1: { 1: 'دخل قاطع التحكم', 2: 'خرج قاطع التحكم (فاز التحكم)' },
  };
  const typeOf = (ref, id) => (ref.parts.find(p => p.id === id.split('.')[0]) || {}).type;
  const role = (ref, t) => { const [id, n] = t.split('.'), r = (ROLES[typeOf(ref, t)] || {})[n]; return `${t}${r ? ' — ' + r : ''}`; };

  function nets(wires) {
    const par = {}, f = x => (par[x] && par[x] !== x ? (par[x] = f(par[x])) : x);
    wires.forEach(w => { const a = f(w.a), b = f(w.b); if (a !== b) par[a] = b; });
    return f;
  }

  function check(ref, wires) {
    const R = nets(ref.wires), S = nets(wires);
    const hot = new Set(ref.wires.flatMap(w => [w.a, w.b]).filter(t => /^X1\.L\d$/.test(t) || /^Q\d+\.[246]$/.test(t)).map(R));
    const isN = t => R(t) === R('X1.N'), isHot = t => hot.has(R(t));
    const missing = ref.wires.filter(w => S(w.a) !== S(w.b)).map(w => ({ a: w.a, b: w.b, text: `ناقص توصيل بين ${role(ref, w.a)} و ${role(ref, w.b)}.` }));
    const wrong = wires.filter(w => R(w.a) !== R(w.b)).map(w => {
      const short = (isN(w.a) && isHot(w.b)) || (isN(w.b) && isHot(w.a));
      const same = w.a.split('.')[0] === w.b.split('.')[0];
      const why = short ? 'هذا قصر مباشر بين الفاز والنيوترال: القاطع سيفصل فوراً عند التشغيل.'
        : same ? `هذا السلك يقصّر طرفي ${w.a.split('.')[0]} نفسه فيلغي عمله (كأن التلامس موصول دائماً أو الملف مقصور).`
        : isN(w.a) || isN(w.b) ? 'وصلت النيوترال إلى نقطة لا يجب أن تصلها: النيوترال يذهب فقط إلى A2 والطرف X2 للمبات.'
        : 'هذه نقطتان لا يربطهما المخطط، فيتغير منطق الدائرة.';
      return { a: w.a, b: w.b, short, text: `سلك في غير مكانه: ${role(ref, w.a)} ↔ ${role(ref, w.b)}. ${why}` };
    });
    return { ok: !missing.length && !wrong.length, missing, wrong };
  }

  check.task = ref => ({ ...JSON.parse(JSON.stringify(ref)), wires: ref.wires.filter(w => !CTRL.includes(w.c)).map(w => ({ ...w })) });
  check.role = role;
  window.PanelCheck = check;
  if (typeof module !== 'undefined' && module.exports) module.exports = check;
})();
