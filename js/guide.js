/* Guided teaching on the page itself, like a game's first level: the page dims, the place lights up, a hand shows the move,
   and a short card says what to do and why. The trainee watches each move, repeated like a film («شاهد»), then does them for
   real («طبّق معي»): the page underneath stays live and the card says when the step is really done. It never leaves a step
   by itself: only «التالي» moves on.
   Three uses:  Guide.solve()  the mistakes and next steps of this page, from window.COACH / window.assistAll
                Guide.tour()   how to use this page (opens by itself on the first visit)
                ?show=N        problem N of js/trouble-data.js played on this simulator (the film on trouble.html)
   An item = { key, kind, title, why, pair, seq, scenes }. A scene is plain data: { act, at: [spot], say, ... }.
   act: look | tap | drag | hold | wire (a, b, c) | cut (a, b) | set (val) | probe.  A spot is part:K1, term:K1.A1, wire:a|b,
   rung:3, free (an empty place on the board), or a CSS selector. need: a selector the scene depends on. */
(function () {
  const REF = /\b([A-Z]{1,2}\d+)\.([A-Za-z0-9+]+(?:\.\d)?)/g, PART = /\b(?:X|Q|K|KA|KT|F|M|S|B|H|XT|PL|U|R|V|A)\d{1,2}\b/g;
  // Where a sentence points: the terminals it names, else the parts, the rung, or the address.
  const spots = t => {
    const T = [...String(t).matchAll(REF)].map(m => `term:${m[1]}.${m[2]}`); if (T.length) return [...new Set(T)].slice(0, 4);
    const rung = /(?:السطر|سطر)\s+(\d+)/.exec(t), p = [...new Set(String(t).match(PART) || [])].slice(0, 3);
    if (rung) return ['rung:' + rung[1]];
    return [...p.map(x => 'part:' + x), ...[...new Set(String(t).match(/\b[IQM]\d\.\d\b/g) || [])].slice(0, 2).map(a => `[data-addr="${a}"]`)];
  };
  const pairOf = (a, b) => [a, b].sort().join('|');

  // A next step of the page (js/assist.js assistSteps, the PLC workshop, the inverter, the 3D scenes) -> an item.
  function fromStep(s) {
    const at = s.el ? [s.el] : s.part ? ['part:' + s.part] : s.a ? ['term:' + s.a] : spots(s.text + ' ' + (s.why || ''));
    const scenes = s.kind === 'wire' && s.a ? [{ act: 'wire', a: s.a, b: s.b, c: s.c }]
      : s.kind === 'cut' ? [{ act: 'cut', a: s.a, b: s.b }]
      : s.kind === 'add' && s.add ? [{ act: 'tap', at: [`#palette [data-type="${s.add}"]`], on: true, say: 'اضغط القطعة في قائمة القطع.' }, { act: 'tap', at: ['free'], say: 'ثم اضغط مكاناً فارغاً في اللوحة لوضعها.' }]
      : s.kind === 'do' && (s.part || s.el) ? [{ act: /مطوّلاً|لتشغيل المحرك/.test(s.text) ? 'hold' : 'tap', at }]
      : [{ act: 'look', at }];
    return { key: ['s', s.kind, s.a, s.b, s.part, s.add, s.text].join('|'), kind: s.kind, title: s.text, why: s.why || '', pair: s.a && s.b ? pairOf(s.a, s.b) : '', scenes };
  }
  // A mistake ({ id, title, hint, fix, go }) -> show the place and the reason first, then the moves that repair it.
  function fromIssue(x) {
    const go = x.go || [], first = go[0] || {}, at = spots(x.title + ' ' + (go.length ? '' : x.fix));
    const look = { act: 'look', at: at.length ? at : first.a ? ['term:' + first.a, 'term:' + first.b] : first.at || [], say: x.hint };
    return { key: 'i|' + x.id, kind: 'warn', title: x.title, why: x.hint || '', pair: x.pair || '', seq: !!x.seq, ex: !!x.exercise,
      scenes: go.length ? [look, ...go] : [look, { act: 'look', at: spots(x.fix).length ? spots(x.fix) : look.at, say: 'الحل: ' + x.fix }] };
  }
  // Mistakes first, then what is left to do; the same wire is never taught twice.
  function build(issues, steps) {
    const L = issues.filter(x => !x.note && (x.go || !(x.exercise || x.secret))).map(fromIssue), seen = new Set(L.map(x => x.pair).filter(Boolean));
    return [...L, ...steps.filter(s => s.kind !== 'done').map(fromStep).filter(x => !(x.pair && seen.has(x.pair)))];
  }

  // ---------- films of the common problems: which places of the simulator each sentence talks about, and with which tool
  const PANEL = [[/13-14|الإمساك/, ['term:K1.13', 'term:K1.14']], [/15-16|15-18|المؤقت|الوظيفة/, ['part:KT1']], [/21-22|NC الكونتاكتور|التعشيق|عكس الحركة/, ['term:K1.21', 'term:K1.22', 'term:K2.21', 'term:K2.22']],
    [/A1-A2|A1 و A2/, ['term:K1.A1', 'term:K1.A2']], [/A1 إلى النيوترال|عن A2/, ['term:K1.A1', 'term:X1.N']], [/X1-X2|اللمبة/, ['term:H1.X1', 'term:H1.X2']],
    [/1-2 و 3-4|التلامسات ملتحمة/, ['term:K1.1', 'term:K1.2']], [/U-V|أطراف المحرك|أطراف هذا المحرك|الأوجه الثلاثة|بين الأوجه|الأسلاك الثلاثة/, ['term:M1.U', 'term:M1.V', 'term:M1.W', 'term:M1.U1', 'term:M1.V1', 'term:M1.W1']],
    [/جسم|PE|الأرضي|العزل/, ['term:M1.PE', 'term:X1.PE']], [/زر التشغيل|أمر التشغيل|الضغط على التشغيل/, ['part:S2']], [/زر الإيقاف|الإيقاف/, ['part:S1']], [/الأوفرلود|Ir|زر الضبط|يبرد/, ['part:F1']],
    [/النيوترال/, ['term:X1.N']], [/جهد التحكم|فيوز|الفيوز/, ['part:Q2']], [/القاطع|RCD|القصر/, ['part:Q1']], [/الكونتاكتور|الملف|ملف|الذراع|المغناطيس/, ['part:K1']],
    [/المحرك|المحامل|المروحة|العمود|الحمل|الكوبلنج|المحاذاة|كابل|الكابل/, ['part:M1']], [/مدخل اللوحة|التغذية|الجهد/, ['term:X1.L1', 'term:X1.L2', 'term:X1.L3']], [/الأطراف|طرف/, ['term:K1.2', 'term:K1.4', 'term:K1.6']]];
  const PLC = [[/لمبة المدخل|المدخل|المداخل|الحساس|المستشعر/, ['term:PL1.I0.0', 'term:PL1.1M']], [/المشترك|مشترك/, ['term:PL1.1M', 'term:PL1.1L']], [/المخرج|الحمل|مخرج|الترانزستور|دايود|ريليه/, ['term:PL1.Q0.0', 'part:H1']],
    [/البرنامج|العنوان|SET|Online|ملف واحد|التحجيم/, ['#editor .rungs', '#editor']], [/الحساس|الذراع|المفتاح|العدسة|المحاذاة|قطعة/, ['part:B1', 'part:S1']], [/./, ['part:PL1']]];
  const VFD = [[/بارامتر|زمن|الحدود|مصدر|Auto-tune|التحجيم|بيانات المحرك/, ['#ptable', '#keys']], [/DC bus/, ['#oV', '#disp']], [/المداخل الرقمية|STO/, ['term:U1.fwd', 'term:U1.com']], [/مقاومة كبح/, ['part:U1']],
    [/التردد/, ['#disp']], [/التيار|المحرك|الحمل|مروحة|الكابل/, ['part:M1', 'term:U1.U', 'term:U1.V', 'term:U1.W']], [/./, ['part:U1']]];
  const AIR = [[/الضغط|FRL/, ['.wb-part[data-type="pSrc"]', '.wb-part']], [/الخانق|Meter/, ['.wb-part[data-type="pFC"]']], [/الصمام|الملف|24V|العادم/, ['.wb-part[data-type^="pV"]']], [/الوصل|الخرطوم/, ['.wb-wire']], [/الأسطوانة|الحمل/, ['.wb-part[data-type^="pCyl"]']], [/./, ['.wb-part']]];
  const TOOL = [[/كلامب/, '🧲', 'كلامب ميتر', 'A~'], [/ميجر/, '📟', 'جهاز الميجر', 'MΩ'], [/أوميتر|مقاومة|الاستمرارية|استمرارية/, '📟', 'أوميتر', 'Ω'], [/قلم/, '🖊', 'قلم فحص', '💡'], [/تتابع/, '🔄', 'فاحص التتابع', 'L1 L2 L3'], [/حرارية/, '🌡', 'كاميرا حرارية', '°C'], [/قِس|الجهد/, '📏', 'فولتميتر', 'V~']];
  const ELEC = /^(motor|cont|prot|ctrl|wire)$/, RULES = { plc: PLC, sens: PLC, vfd: VFD, pneu: AIR };
  const strip = s => String(s).replace(/<[^>]+>/g, '');
  // The simulator that plays problem n, opened inside trouble.html.
  const filmUrl = (p, n) => (ELEC.test(p.cat) ? 'builder.html?ex=' + encodeURIComponent(/المؤقت/.test(p.t) ? 'نجمة / دلتا بمؤقت' : /عكس الحركة/.test(p.t) ? 'عكس حركة مع تعشيق' : 'تشغيل مباشر DOL') + '&'
    : { plc: 'plclab.html?', sens: 'plclab.html?', vfd: 'vfd.html?', pneu: 'pneubuilder.html?' }[p.cat]) + 'embed=1&show=' + n;
  function film(p) {
    const rules = RULES[p.cat] || PANEL, main = (rules.find(([re]) => re.test(p.t)) || rules.find(([re]) => re.test(p.causes.join(' '))) || [, ['part:K1']])[1], scene = (t, kind, i, n) => {
      const s = strip(t), r = rules.find(([re]) => re.test(s)), tool = TOOL.find(([re]) => re.test(s)), want = /(\d+(?:\.\d+)?\s?(?:V|MΩ|Ω|mA)|\bOL\b)/.exec(s);
      return { act: 'look', at: r ? r[1] : main, say: s, head: kind + (n > 1 ? ` ${i + 1} من ${n}` : ''), meter: tool && kind !== 'الحل' ? [tool[1], tool[2], want ? want[1] : tool[3]] : null, tone: kind === 'الحل' ? 'ok' : '' };
    };
    return { key: 'film', kind: 'film', title: p.t, why: '', scenes: [
      { act: 'look', at: main, say: 'الأسباب الأكثر شيوعاً: ' + p.causes.slice(0, 3).map(strip).join('، ') + '.', head: 'المشكلة', tone: 'bad' },
      ...(p.danger ? [{ act: 'look', at: [], say: strip(p.danger), head: '⚠ قبل أن تبدأ', tone: 'bad' }] : []),
      ...p.test.map((t, i) => scene(t, 'الفحص', i, p.test.length)), ...p.fix.map((t, i) => scene(t, 'الحل', i, p.fix.length))] };
  }

  // ---------- opening lessons: [spot, act, title, text]
  const L = 'look', T = 'tap', D = 'drag';
  const BOARD = [['.wb-zoom', T, 'كبّر وحرّك اللوحة', 'قرّب بزر ＋ أو بإصبعين، واسحب المكان الفارغ للتنقل. المرور على أي سلك يبرز مساره كاملاً.'],
    ['.ch-btn', T, 'وأنا معك دائماً', 'إذا تعثّرت اضغط المساعد واختر «🎬 علّمني على الدائرة»: أريك مكان المشكلة وحلها خطوة بخطوة.']];
  const TOURS = {
    builder: [['.board-scroll svg', L, 'هذه لوحتك الكهربائية', 'قطع حقيقية على سكك: التغذية في الأعلى، ثم القواطع، ثم الكونتاكتور، ثم المحرك. كل ما تغيّره يعمل فوراً.'], ['.wb-part[data-id="Q1"]', T, 'ابدأ برفع القواطع', 'اضغط ذراع القاطع ليرتفع فتمر الكهرباء إلى ما بعده.'], ['.po-ops, .po-live', T, 'شغّل من هنا', 'أزرار اللوحة نفسها بحجم الإصبع: ارفع Q1 و Q2 ثم اضغط زر التشغيل وراقب الأسلاك.'],
      ['#palette', T, 'أضف ما تريد', 'اضغط أي قطعة هنا، ثم مكاناً فارغاً في اللوحة لتضعها.'], ['#tools', T, 'وصّل وقِس', 'أداة «توصيل» ترسم سلكاً بين طرفين تضغطهما. وبقية الأدوات أجهزة قياس حقيقية.'], ['#assist', L, 'مساعد التوصيل', 'يقرأ دائرتك ويقول الخطوة التالية، وينبّهك إلى الخطأ قبل أن تحترق قطعة.'], ...BOARD],
    classic: [['.board-scroll svg', L, 'لوحة التحكم الكلاسيكي', 'هنا توصّل دائرة محرك كاملة بيدك: القدرة أولاً ثم التحكم.'], ['.wb-term.glow', T, 'كيف ترسم سلكاً؟', 'اضغط طرفاً، ثم اضغط الطرف الثاني. الطرفان المطلوبان يومضان بالأخضر.'], ['#tools', T, 'أدوات القياس', 'قِس الجهد والتيار كما في الموقع. لا تخمّن، قِس.'], ['#q1Btn', T, 'التشغيل', 'بعد التوصيل ارفع Q1 و Q2 ثم اضغط تشغيل S2.'], ['#btnCheck', T, 'افحص عملك', 'يقارن توصيلك بالمخطط ويدلّك على السلك الخطأ.'], ...BOARD],
    schematic: [['.board-scroll svg', L, 'ورقة المخطط', 'ارسم الدائرة بالرموز القياسية، ثم شغّلها على الورقة نفسها.'], ['#palette', T, 'الرموز', 'اختر الرمز ثم اضغط مكاناً فارغاً في الورقة.'], ['#tools', T, 'التوصيل والقياس', 'وصّل بين الرموز ثم افحص الجهد على أي نقطة.'], ['#examples', T, 'مخططات جاهزة', 'افتح مثالاً وشغّله لتتعلم كيف يُقرأ المخطط.'], ...BOARD],
    pneubuilder: [['.board-scroll svg', L, 'ورقة الدوائر الهوائية', 'ابنِ الدائرة من مصدر الهواء إلى الأسطوانة وشغّلها.'], ['#palette', T, 'الرموز', 'اختر الصمام أو الأسطوانة ثم اضغط مكاناً فارغاً.'], ['#examples', T, 'دوائر جاهزة', 'افتح مثالاً واضغط على الصمام لترى الأسطوانة تتحرك.'], ['#speed', T, 'بطّئ الحركة', 'شاهد الهواء يتحرك ببطء لتفهم الترتيب.'], ...BOARD],
    plclab: [['#projects', T, 'اختر مشروعاً', 'المشاريع مرتبة من الأسهل إلى الأصعب. ابدأ بالأول.'], ['#pj', L, 'اقرأ المطلوب', 'هنا قصة المشروع وجدول العناوين: أي قطعة على أي مدخل أو مخرج.'], ['.board-scroll svg', L, 'وصّل اللوحة', 'الطرفان المطلوبان يومضان. اضغط الأول ثم الثاني فيُرسم السلك.'], ['#editor', L, 'اكتب البرنامج', 'برنامج Ladder لنفس اللوحة. الأسطر تضيء عندما يمر المنطق.'], ['#btnTest', T, 'اختبر عملك', 'يضغط الأزرار بدلاً منك ويتأكد أن الآلة تعمل كما هو مطلوب.'], ...BOARD],
    vfd: [['#brands', T, 'اختر الشركة', 'لكل شركة أزرارها وبارامتراتها الحقيقية.'], ['#face', T, 'وجه الإنفيرتر', 'نفس الشاشة والأزرار على الجهاز. جرّب ▲ لرفع التردد ثم زر التشغيل.'], ['#keys', T, 'البرمجة', '«القائمة» تفتح البارامترات، والأسهم للتنقل، و«تأكيد» للحفظ.'], ['#wiring', L, 'التوصيل', 'أطراف القدرة والتحكم. وصّلها بنفسك أو اضغط «توصيل تلقائي».'], ['#jobSel', T, 'مهام المصنع', 'ورقة عمل حقيقية: تبرمج وتشغّل، ثم يحدث عطل وتصلحه.'], ['#btnDrill', T, 'عطل للتدريب', 'عطل مخفي تبحث عنه بالقياس.'], ['.ch-btn', T, 'وأنا معك دائماً', 'إذا تعثّرت اضغط المساعد واختر «🎬 علّمني على الدائرة».']],
    plc: [['#sceneTabs', T, 'اختر الآلة', 'كل مشهد آلة تبرمجها.'], ['#editor .tool-row', T, 'أدوات Ladder', 'اختر تلامساً أو ملفاً، ثم اضغط + في السطر لتضعه.'], ['#editor .rungs', L, 'البرنامج', 'كل سطر: شروط في جهة ونتيجة في الجهة الأخرى. الأخضر يعني أن المنطق يمر.'], ['#runBtn', T, 'شغّل الـ PLC', 'في STOP لا ينفَّذ البرنامج.'], ['#ctrls', T, 'جرّب المداخل', 'اضغط الأزرار وراقب الآلة والمخارج.']],
    plc3d: [['#sceneTabs', T, 'اختر المشهد', 'مصانع ثلاثية الأبعاد تبرمجها بنفسك.'], ['#view3d', D, 'المشهد', 'اسحب للدوران وقرّب بالعجلة أو بإصبعين.'], ['#editor', L, 'البرنامج', 'اكتبه بنفسك أو اختر «الحل الجاهز» من الأمثلة لتفهمه.'], ['#runBtn', T, 'RUN', 'شغّل الـ PLC ليبدأ تنفيذ البرنامج.'], ['#ctrls', T, 'لوحة المشغّل', 'اضغط المداخل وراقب ماذا يفعل البرنامج.']],
    plcwire: [['#brands', T, 'اختر الـ PLC', 'نماذج حقيقية بأطرافها وأسمائها.'], ['#view3d', T, 'اللوحة 3D', 'اضغط طرفاً ثم الطرف الثاني لتوصيل السلك.'], ['#editor', L, 'البرنامج', 'نفس العناوين التي وصّلتها.'], ['#ops', T, 'شغّل وجرّب', 'اضغط الأزرار وراقب المخارج.']],
    factory: [['#palette', T, 'ابنِ مصنعك', 'اختر سيراً أو حساساً أو مخرطة ثم ضعها في الأرضية.'], ['#view3d', D, 'أرضية المصنع', 'اسحب للدوران، واضغط أي قطعة لضبطها.'], ['#btnExample', T, 'ابدأ من مثال', 'خط جاهز ببرنامجه لتفهم الفكرة.'], ['#editor', L, 'برنامج الخط', 'اربط الحساسات بالسيور بمنطق Ladder.'], ['#btnRun', T, 'شغّل المصنع', 'وراقب القطع تتحرك.']],
    lab: [['#trackTabs', T, 'اختر المسار', 'تحكم كلاسيكي أو PLC.'], ['.ldr-btn', T, 'التمارين', 'كل التمارين هنا: اضغط لتفتح القائمة وتنتقل إلى أي تمرين. الدائرة البرتقالية تمتلئ كلما أنجزت.'], ['#lesson', L, 'فكّر ثم حل', 'اقرأ المطلوب، جاوب أسئلة التفكير، ثم اكتب الحل واختبره.']],
    'ladder-guide': [['#toc', T, 'كل التعليمات', 'اختر أي تعليمة لتقفز إليها.'], ['#list', L, 'اقرأ وجرّب', 'كل تعليمة معها شرح قصير ومثال حي تضغطه بنفسك.']],
    diagram: [['#mode', T, 'اختر الدائرة', 'مباشر، أو عكس حركة، أو نجمة دلتا.'], ['#editor', L, 'دائرة التحكم', 'عدّلها بنفس أدوات Ladder.'], ['#power', L, 'دائرة القدرة', 'تتحرك مع دائرة التحكم: ترى أي كونتاكتور سحب.'], ['#simBtn', T, 'شغّل المحاكاة', 'ثم اضغط أزرار S0 و S1.'], ['#tripF1', T, 'جرّب عطلاً', 'افصل الأوفرلود وشاهد ماذا يتوقف ولماذا.']],
    tools: [['#tabs', T, 'اختر الحاسبة', 'كابل، محرك، بسبار، أكواد أعطال.'], ['.tool:not([hidden]) .row', T, 'أدخل القيم', 'من لوحة بيانات المحرك أو المشروع.'], ['.tool:not([hidden]) .kv', L, 'النتيجة', 'تتغير فوراً مع كل قيمة، ومعها طريقة الحساب.']],
    pneumatic: [['#view', T, 'حقيقي أو رمز', 'شاهد الدائرة كقطع حقيقية أو كرموز قياسية.'], ['#sup', T, 'الهواء', 'افتح مصدر الهواء أولاً.'], ['#y1', T, 'حرّك الأسطوانة', 'كل زر يغذّي ملفاً في الصمام.'], ['#th', T, 'السرعة', 'الخانق يتحكم في سرعة الأسطوانة.']],
    robotics: [['#rxNav', T, 'أربعة فصول', 'ابدأ بالدورة، ثم صمّم روبوتك، ثم جرّب في المختبر الحر.'], ['#acStage', D, 'طاولة العمل', 'لوحة وقطع ثلاثية الأبعاد. اسحب للدوران.'], ['#acSteps', T, 'خطوات كل درس', 'الفكرة، ثم التوصيل، ثم الكود.'], ['#acMentor, [data-t="mentor"]', T, 'المساعد', 'يشرح أخطاء الكود والدائرة سطراً سطراً.']],
    trouble: [['#q', T, 'ابحث عن العَرَض', 'اكتب ما تراه: يطن، يفصل، لا يسحب…'], ['#cats', T, 'أو اختر القسم', 'محركات، كونتاكتورات، حماية، PLC، إنفيرتر، هواء.'], ['.tr-item', T, 'شاهد الحل', 'افتح المشكلة واضغط «🎬 شاهد الحل على الدائرة» لترى أين تفحص وبأي جهاز.']],
    courses: [['#resume', T, 'أكمل من هنا', 'آخر درس وصلت إليه.'], ['#courses', T, 'الدورات', 'مرتبة من الأساسيات إلى الاحتراف.'], ['#faults', T, 'تمارين الأعطال', 'لوحات فيها عطل حقيقي تبحث عنه.']],
    lesson: [['#steps', T, 'خطوات الدرس', 'شرح، ثم مثال، ثم تدريب، ثم اختبار.'], ['#stage', L, 'محتوى الخطوة', 'المحاكي داخل الدرس يعمل بالكامل، والمساعد يراقبك فيه.'], ['#next', T, 'التالي', 'انتقل عندما تنهي الخطوة.']],
  };

  const api = { build, fromStep, fromIssue, spots, film, filmUrl, TOURS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined' || !document.body) return;

  // ---------- finding the places
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $1 = s => { try { return document.querySelector(s); } catch { return null; } };
  const wireEl = (a, b) => [...document.querySelectorAll('.wb-wire')].find(w => { const t = w.querySelector('title'); const x = t && t.textContent.split(' ↔ '); return x && ((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)); });
  const el = s => {
    const [, k, v] = /^(part|term|wire|rung):(.+)$/.exec(s) || [];
    if (k === 'part') return $1(`.wb-part[data-id="${v}"]`);
    if (k === 'term') return $1(`.wb-term[data-t="${v}"]`);
    if (k === 'wire') return wireEl(...v.split('|'));
    if (k === 'rung') return document.querySelectorAll('.rungs .rung')[v - 1];
    return s === 'free' ? null : [...document.querySelectorAll(s)].find(e => e.getClientRects().length) || null;
  };
  // An empty place on the board, for putting a part down.
  function free() {
    const b = $1('.board-scroll svg'); if (!b) return null; const r = b.getBoundingClientRect();
    for (let y = .85; y > .1; y -= .12) for (let x = .9; x > .1; x -= .1) {
      const X = r.left + r.width * x, Y = r.top + r.height * y, e = document.elementFromPoint(X, Y);
      if (e && b.contains(e) && !e.closest('.wb-part, .wb-term, .wb-wire')) return new DOMRect(X - 30, Y - 22, 60, 44);
    }
    return r;
  }
  // in the overlay's own coordinates: a right-to-left frame has its scrollbar on the left, which shifts the overlay
  const rect = s => { const e = s === 'free' ? null : el(s), r = s === 'free' ? freeR ||= free() : e && e.getBoundingClientRect(); return r && (r.width || r.height) ? new DOMRect(r.left - ox, r.top, r.width, r.height) : null; };
  const rectOf = e => { const r = e.getBoundingClientRect(); return new DOMRect(r.left - ox, r.top, r.width, r.height); };
  // What the finger really touches inside the lit place: the lever or button of a part, or the first control of a toolbar.
  const aim = s => {
    const e = s.act !== 'look' && s.act !== 'drag' && !s.sel && s.at && s.at[0] !== 'free' && el(s.at[0]); if (!e) return null;
    if (e.matches('button, a, input, select, summary, .wb-term')) return e;
    const L = [...e.querySelectorAll(e.matches('.wb-part') ? '[data-ctl]' : 'button, a[href], input, select, summary')].map(x => [x, x.getBoundingClientRect()]).filter(([x, r]) => r.width > 3 && r.height > 3 && !x.disabled);
    return (L.find(([, r]) => r.top > 70 && r.bottom < innerHeight) || L[0] || [null])[0];
  };
  const lever = s => { const e = aim(s); return e && e.dataset.ctl === 'lever' ? e : null; };
  const raised = s => { const e = lever(s), p = e && window.guideBoard && guideBoard.byId(e.closest('.wb-part').dataset.id); return !!(p && p.st && p.st.on); };
  const spotsOf = s => (s.act === 'wire' ? ['term:' + s.a, 'term:' + s.b] : s.act === 'cut' ? [`wire:${s.a}|${s.b}`] : s.at || []);

  // ---------- the stage
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let box, card, hand, line, ring, hole, items = [], i = 0, k = 0, play = true, live = false, t0 = 0, raf = 0, poll = 0, freeR = null, count = 0, done = 0, onEnd = null, pend = null, slip = '', ox = 0, sig = '', ending = '', back = null; const skipped = new Set();
  const it = () => items[i], sc = () => override() || (it() && it().scenes[k]);
  // A wire can only be drawn with the wire tool: when a meter is selected, that comes first.
  const override = () => { const s = it() && it().scenes[k], on = s && !play && /^(wire|cut)$/.test(s.act) && $1('#tools .on, #vtools .on'); return on && on.dataset.tool && on.dataset.tool !== 'wire' ? { act: 'tap', at: ['#tools [data-tool="wire"], #vtools [data-tool="wire"]'], say: 'ارجع أولاً إلى أداة «🔌 توصيل».', tmp: true } : null; };
  const SAY = { wire: s => `اضغط ${s.a}، ثم اضغط ${s.b}. يُرسم السلك بينهما.`, cut: s => `اضغط على السلك بين ${s.a} و ${s.b} لحذفه.`, tap: () => 'اضغط على المكان المضيء.', hold: () => 'اضغط باستمرار على المكان المضيء، ثم اتركه.', set: s => `اكتب ${s.val} ثم اضغط Enter.`, look: () => '' };

  // Is this scene really done on the page?
  function isDone(s) {
    if (s.act === 'wire') return !!wireEl(s.a, s.b);
    if (s.act === 'cut') return !wireEl(s.a, s.b);
    if (s.act === 'set') { const e = el(s.at[0]); return !!e && Math.abs((e.type === 'range' ? e.value : e.defaultValue) - s.val) <= s.val * .03; }
    if (s.down && raised(s)) return true; // the breaker was off when the step began
    if (s.on) return !!(el(s.at[0]) || { classList: { contains: () => 0 } }).classList.contains('on');
    if (s.sel) return !!$1(`.wb-part.sel[data-id="${s.sel}"]`);
    return false;
  }
  const skipScene = s => s.need && !$1(s.need);

  function mount() {
    if (box) return;
    box = document.createElement('div'); box.className = 'gd';
    box.innerHTML = `<svg class="gd-veil" aria-hidden="true"><defs><mask id="gdm"><rect width="100%" height="100%" fill="#fff"/><g class="gd-hole"></g></mask></defs>
        <rect width="100%" height="100%" class="gd-dim" mask="url(#gdm)"/><g class="gd-ring"></g><path class="gd-line"/></svg>
      <svg class="gd-hand" viewBox="0 0 48 56" aria-hidden="true"><circle class="gd-rip" cx="17" cy="6" r="9"/><path d="M13 7a4.5 4.5 0 0 1 9 0v17l3-.6c2.4-.4 4.3.8 5 2.2 2.4-.9 4.6.2 5.4 2 2.8-.7 5.6 1 5.6 4.400v8c0 8-4.500 14-13 14h-4c-5 0-8-2-10.500-6L5.500 37c-1.700-3 1.600-6.300 4.500-4l3 2.500z"/></svg>
      <section class="gd-card" role="dialog" aria-label="شرح خطوة بخطوة" aria-live="polite" tabindex="-1"></section>`;
    document.body.appendChild(box); document.body.classList.add('gd-on');
    card = box.querySelector('.gd-card'); hand = box.querySelector('.gd-hand'); line = box.querySelector('.gd-line'); ring = box.querySelector('.gd-ring'); hole = box.querySelector('.gd-hole');
    card.onclick = e => {
      const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g;
      if (g === 'x') return close(); if (g === 'next') return next(); if (g === 'prev') return prev();
      if (g === 'do') return mode(false); if (g === 'watch') return mode(true);
    };
    back = document.activeElement; document.addEventListener('keydown', keys, true);
    api.on = true; raf = requestAnimationFrame(frame); poll = setInterval(watch, 350);
  }
  const keys = e => {
    if (e.key === 'Escape') { e.stopPropagation(); return close(); }
    if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName) || !card.contains(document.activeElement)) return;
    if (e.key === 'ArrowLeft') next(); if (e.key === 'ArrowRight') prev();
  };
  function close() {
    if (!box) return; cancelAnimationFrame(raf); clearInterval(poll); document.removeEventListener('keydown', keys, true);
    box.remove(); box = null; document.body.classList.remove('gd-on'); api.on = false; items = []; ending = '';
    if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
    const f = onEnd; onEnd = null; f && f();
  }
  // Watch the film of these steps, or do them for real (the page decides when each one is finished).
  function mode(p) { play = p; ending = ''; if (live) { const L = source(); if (!L.length) return finish(); items = L; count = L.length; done = 0; } i = 0; k = 0; enter(); }
  function enter() {
    while (it() && it().scenes[k] && skipScene(it().scenes[k])) k++;
    if (!it()) return finish(); if (!it().scenes[k]) return advance();
    if (play && it().scenes[k - 1] && it().scenes[k - 1].sel && window.guideBoard) guideBoard.pick(it().scenes[k - 1].sel); // the film opens the part's settings, so the next picture has them
    t0 = performance.now(); sc().down = !live && !!lever(sc()) && !raised(sc()); freeR = null; pend = null; slip = ''; sig = ''; const s = sc(), S = spotsOf(s), e = S.map(el).find(Boolean) || (S[0] === 'free' && $1('.board-scroll'));
    if (e) { // bring the place to the middle of the screen without pushing the page sideways
      e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' }); document.scrollingElement.scrollLeft = 0;
      const B = window.guideBoard, ids = S.map(x => x.slice(5)); // phone: the board zooms onto small terminals
      if (B && B.focusOn && /^term/.test(S[0]) && matchMedia('(max-width:760px)').matches) B.focusOn(ids.map(B.term).filter(Boolean));
    }
    paint();
  }
  const advance = () => { if (i < items.length - 1) { i++; k = 0; enter(); } else finish(); };
  function next() { if (ending) return close(); if (pend) { const f = pend; pend = null; return f(); } if (it() && k < it().scenes.length - 1) { k++; enter(); } else { if (live && !play) skipped.add(it().key); done++; advance(); } }
  function prev() { if (ending) return mode(play); if (k > 0) k--; else if (i > 0) { i--; k = it().scenes.length - 1; done = Math.max(0, done - 1); } while (k > 0 && skipScene(it().scenes[k])) k--; enter(); }
  function finish() {
    const ex = it() && it().ex; ending = live && play ? 'turn' : live && !ex ? 'solved' : 'end'; if (ex) api.ended = 'الآن قِس بنفسك واختر السبب.'; paint();
  }
  // Doing it for real: the card turns green when the page shows the step is done, and waits for «التالي»; a new mistake is
  // announced on the card and is the next thing taught.
  const fresh = () => { items = source(); count = Math.max(count, done + items.length); i = 0; k = 0; items.length ? enter() : finish(); };
  function watch() {
    if (!box || ending || play || !it() || pend) return; const s = sc();
    if (s.tmp) { if (sig !== 'tmp') paint(); return; }
    if (sig === 'tmp') return ok(enter); // the wire tool is back: now the wire itself
    const more = k < it().scenes.length - 1;
    if (live) {
      const L = source(), gone = !L.some(x => x.key === it().key);
      const bad = !it().seq && L[0] && /^(warn|cut|fault)$/.test(L[0].kind) && !items.some(x => x.key === L[0].key) ? L[0] : null;
      if (bad && !isDone(s)) { slip = bad.title; pend = fresh; return paint(); }
      if (gone && !(it().seq && more)) return ok(() => { done++; fresh(); });
    }
    if (isDone(s)) ok(() => (more ? (k++, enter()) : live ? fresh() : (done++, advance())));
  }
  function ok(f) { pend = f; paint(); }

  function paint() {
    const s = sc(), x = it();
    const btn = (g, t, c = '') => `<button type="button" class="btn sm ${c}" data-g="${g}">${t}</button>`, X = '<button type="button" class="gd-x" data-g="x" aria-label="إغلاق الشرح">✕</button>';
    if (ending) {
      const m = { turn: ['✋ الآن دورك', 'شاهدت الحل. نفّذه بيدك الآن: أضيء لك كل مكان وأؤكد لك عندما تنجح.', btn('do', '✋ طبّق معي', 'pri') + btn('watch', '🔁 أعد المشاهدة')],
        solved: ['👏 أحسنت، انتهت الخطوات', 'لا أرى مشكلة متبقية في عملك. شغّل وجرّب.', btn('x', 'تم', 'pri')], end: ['🎉 هذا كل شيء', api.ended || 'جرّب بنفسك الآن.', btn('x', 'ابدأ', 'pri') + btn('watch', '🔁 أعد المشاهدة')] }[ending];
      card.innerHTML = `<header><b>${m[0]}</b>${X}</header><p>${esc(m[1])}</p><div class="gd-acts">${m[2]}</div>`; card.dataset.tone = 'ok'; ring.innerHTML = hole.innerHTML = ''; line.removeAttribute('d'); hand.style.opacity = 0; return focus();
    }
    const n = x.scenes.filter(y => !skipScene(y)), at = n.indexOf(x.scenes[k]), tone = s.tone || (x.kind === 'warn' && k === 0 ? 'bad' : ''), say = s.say || SAY[s.act](s);
    const where = live ? `${x.kind === 'warn' ? 'المشكلة' : 'الخطوة'} ${Math.min(done + (play ? i : 0) + 1, count)} من ${count}` : s.head || (items.length > 1 ? `${i + 1} / ${items.length}` : '');
    card.dataset.tone = tone; card.classList.toggle('gd-ok', !!pend && !slip);
    card.innerHTML = `<header><small>${esc(where)}</small>${X}</header>${live || x.kind === 'film' ? `<b>${esc(x.title)}</b>` : `<b>${esc(x.title)}</b>`}
      ${say ? `<p class="gd-say">${esc(say)}</p>` : ''}${x.why && x.why !== say && s.act !== 'look' && !s.tmp ? `<p class="gd-why">${esc(x.why).split('\n').join('<br>')}</p>` : ''}
      ${s.meter ? `<div class="gd-meter"><span>${s.meter[0]} <i>${esc(s.meter[1])}</i></span><output dir="ltr">${esc(s.meter[2])}</output></div>` : ''}
      ${(live ? n : x.kind === 'film' ? n : items).length > 1 ? `<div class="gd-dots" aria-hidden="true">${(live || x.kind === 'film' ? n : items).map((_, j) => `<i class="${j < (live || x.kind === 'film' ? at : i) ? 'past' : j === (live || x.kind === 'film' ? at : i) ? 'now' : ''}"></i>`).join('')}</div>` : ''}
      ${pend ? `<p class="gd-done${slip ? ' bad' : ''}">${slip ? '⚠ ظهر خطأ: ' + esc(slip) + '. اضغط «التالي» لأريك مكانه.' : '✅ صحيح. اضغط «التالي» للمتابعة.'}</p>` : ''}
      <div class="gd-acts">${play || pend ? btn('next', 'التالي', live && play ? '' : 'pri') + (live && play ? btn('do', '✋ طبّق معي', 'pri') : '') : (s.act === 'look' || !live ? btn('next', 'التالي', 'pri') : btn('next', 'تخطَّ')) + btn('watch', '▶ شاهد')}${k || i ? btn('prev', 'السابق') : ''}</div>`;
    if (s.tmp) sig = 'tmp'; focus();
  }
  const focus = () => { const a = document.activeElement; if (!a || a === document.body || box.contains(a)) card.focus({ preventScroll: true }); };

  // ---------- every frame: the light follows the place (boards redraw and zoom), and the hand repeats the move
  const ease = t => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!box || ending) return; const s = sc(); if (!s) return;
    if (document.querySelector('dialog[open], .seat-pop')) { box.hidden = true; t0 = now; return; } box.hidden = false;
    ox = box.getBoundingClientRect().left; const R = spotsOf(s).map(rect).filter(Boolean).slice(0, 6);
    const W = document.documentElement.clientWidth, H = innerHeight, pad = r => { const p = r.width < 30 ? 9 : 7, x = Math.max(4, r.left - p), y = Math.max(4, r.top - p); return [x, y, Math.min(W - 4, r.right + p) - x, Math.min(H - 4, r.bottom + p) - y].map(v => Math.max(0, Math.round(v))); };
    const P = R.map(pad), T = aim(s), up = lever(s) && !raised(s), key = P.join(';') + up;
    document.body.classList.toggle('gd-coach', (s.at || []).some(x => x.startsWith('.ch'))); // the assistant is hidden during lessons, except in the step about it
    if (key !== box.dataset.k) {
      box.dataset.k = key; const sh = (c, x) => P.map(([a, b, w, h]) => `<rect x="${a}" y="${b}" width="${w}" height="${h}" rx="${w < 60 ? Math.min(w, h) / 2 : 12}" ${x}/>`).join('');
      hole.innerHTML = sh(0, 'fill="#000"') + (s.act === 'wire' && R.length > 1 ? `<path d="${path(R)}" stroke="#000" stroke-width="16" fill="none"/>` : ''); ring.innerHTML = sh(1, '') + (s.act === 'set' && P[0] ? `<text class="gd-val" x="${P[0][0] + P[0][2] / 2}" y="${P[0][1] - 12}">${s.val}</text>` : up ? (({ left: x, top: y, width: w }) => `<path class="gd-up" d="M${x + w / 2 + 34} ${y + 22}v-40m-11 12l11-12l11 12"/>`)(rectOf(T)) : s.act === 'wire' ? P.map(([a, b, w], j) => `<text x="${a + w / 2}" y="${b - 7}">${j + 1}</text>`).join('') : '');
      place(P, W, H);
    } else if (card.dataset.h !== String(card.offsetHeight)) place(P, W, H);
    const t = now - t0;
    // the hand
    const c = r => { const y = Math.max(r.top, 76), b = Math.max(y, Math.min(r.bottom, H)); return [r.left + r.width / 2, y + Math.min((b - y) / 2, s.act === 'drag' ? 1e4 : 60)]; }, u = still ? .99 : (Math.max(0, t) % 2600) / 2600; let p = null, press = 0;
    if (R.length && !(R.length > 1 && s.act === 'wire')) {
      line.removeAttribute('d'); const r = T ? rectOf(T) : R[0], bob = still ? 0 : 8 * Math.abs(Math.cos(u * Math.PI)), slide = s.act === 'drag' || (T && T.type === 'range'); p = c(r);
      if (up) { const q = u < .3 ? 0 : u > .65 ? 1 : ease((u - .3) / .35); press = u > .2 && u < .75; p[1] += 12 - 30 * q; } // push the lever up
      else if (slide) { press = u > .12 && u < .88; p[0] += Math.min(r.width * .3, 130) * Math.sin(u * 2 * Math.PI); }
      else if (s.act === 'look') { const n = R.length, j = Math.min(n - 1, Math.floor(u * n)), w = still || n < 2 ? 1 : ease(Math.min(1, (u * n - j) / .4)), o = c(R[j]), b = c(R[(j + n - 1) % n]); p = [b[0] + (o[0] - b[0]) * w, b[1] + (o[1] - b[1]) * w + bob]; } // only points, from place to place
      else { press = s.act === 'hold' ? u > .25 && u < .85 : u > .35 && u < .55; p[1] += press ? 0 : bob; }
    } else if (R.length) {
        const d = path(R); if (line.getAttribute('d') !== d) line.setAttribute('d', d);
        const len = line.getTotalLength(), q = u < .2 ? 0 : u > .8 ? 1 : ease((u - .2) / .6), pt = line.getPointAtLength(len * q);
        line.style.stroke = s.c || '#dc2626'; line.style.strokeDasharray = `${len * q} ${len}`; p = [pt.x, pt.y]; press = (u > .08 && u < .2) || (u > .82 && u < .94);
    } else line.removeAttribute('d');
    hand.style.opacity = p ? 1 : 0; hand.classList.toggle('press', !!press); if (p) hand.style.transform = `translate(${p[0] - 17}px,${p[1] - 5}px)`;
  }
  const path = R => { const [a, b] = [R[0], R[1]].map(r => [r.left + r.width / 2, r.top + r.height / 2].map(Math.round)), m = Math.round((a[1] + b[1]) / 2); return Math.abs(a[0] - b[0]) < 6 ? `M${a}L${b}` : `M${a}L${a[0]},${m}L${b[0]},${m}L${b}`; };
  // The card goes where it hides nothing: below, above, beside, else the end of the screen farther from the place.
  function place(P, W, H) {
    const w = card.offsetWidth, h = card.offsetHeight, g = 16; card.dataset.h = h; let x = (W - w) / 2, y = (H - h) / 2;
    if (P.length) {
      const l = Math.min(...P.map(p => p[0])), t = Math.min(...P.map(p => p[1])), r = Math.max(...P.map(p => p[0] + p[2])), b = Math.max(...P.map(p => p[1] + p[3])), mid = v => Math.max(8, Math.min(W - w - 8, v)), my = Math.max(8, Math.min(H - h - 8, (t + b) / 2 - h / 2));
      [x, y] = b + g + 46 + h < H ? [mid((l + r) / 2 - w / 2), b + g + 46] : t - g - h > 0 ? [mid((l + r) / 2 - w / 2), t - g - h] : r + g + w < W ? [r + g, my] : l - g - w > 0 ? [l - g - w, my] : [mid(W), (t + b) / 2 > H / 2 ? 8 : H - h - 8];
    }
    card.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }

  // ---------- what this page has to teach
  function source() {
    const I = [], S = []; for (const f of window.COACH || []) try { I.push(...f()); } catch { /* the page is still loading */ }
    try { if (window.assistAll) S.push(...window.assistAll()); } catch { /* loading */ }
    return build(I, S).filter(x => !skipped.has(x.key)).slice(0, 14);
  }
  const start = (L, o) => { if (api.on) close(); items = L; i = k = done = 0; count = L.length; ending = ''; Object.assign(api, { ended: o.ended }); live = !!o.live; play = o.play !== false; onEnd = o.end || null; mount(); enter(); return true; };
  api.items = source;
  api.solve = (o = {}) => { skipped.clear(); const L = source(); return L.length ? start(L, { live: true, ...o }) : false; };
  // Point at places the trainee asked about («أين F1؟»).
  api.point = (at, title, say) => (at.some(a => el(a)) ? start([{ key: 'p', kind: 'look', title, why: '', scenes: [{ act: 'look', at, say }] }], { play: false, ended: 'اسألني عن أي قطعة أخرى في اللوحة.' }) : false);
  const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index', TR = TOURS[page];
  api.hasTour = !!TR;
  api.tour = () => { const L = [...(TR || []), ['#why', T, '📖 افهم الدائرة', 'هنا معنى كل رمز، ولماذا تغيّرت كل قيمة، والحساب الذي بُنيت عليه. اضغط أي رمز، أو غيّر شيئاً في الدائرة وراقب.']].filter(x => el(x[0])).map(([s, act, title, say], j) => ({ key: 't' + j, kind: 'tour', title, why: '', scenes: [s === '.wb-term.glow' && document.querySelectorAll(s).length > 1 ? { act: 'wire', ...Object.fromEntries([...document.querySelectorAll(s)].slice(0, 2).map((e, j) => ['ab'[j], e.dataset.t])), say } : { act, at: [s], say }] })); return L.length > 0 && start(L, { play: false, ended: 'جرّب بنفسك الآن. تعيد هذا الشرح متى شئت من زر «🎬 شرح الصفحة».' }); };
  window.Guide = api;
  document.addEventListener('click', e => { const b = e.target.closest('[data-guide]'); if (b) b.dataset.guide === 'tour' ? api.tour() : api.solve() || api.tour(); });

  const q = new URLSearchParams(location.search);
  if (q.has('show')) { // the film inside trouble.html: only the board is left on the page
    document.body.classList.add('gd-show');
    const s = document.createElement('script'); s.src = 'js/trouble-data.js?v=2663';
    s.onload = () => { const p = TroubleData.P[+q.get('show')]; if (p) setTimeout(() => start([film(p)], { ended: 'هذه خطوات الفحص والحل. تدرّب عليها الآن بنفسك في المحاكي.' }), 700); };
    return document.head.appendChild(s);
  }
  if (!TR || document.body.classList.contains('embed')) return;
  const h = document.querySelector('.page-title, .crumbs, .rx-titles');
  if (h) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn gd-open'; b.dataset.guide = 'tour'; b.textContent = '🎬 شرح الصفحة'; (h.querySelector(':scope > .row') || h).appendChild(b); }
  // First visit: the page introduces itself, once. Not over a window that is already open, nor in an exercise.
  const K = 'tour:' + page; let seen = true; try { seen = !!localStorage.getItem(K); } catch { /* private mode */ }
  if (seen || page === 'courses' || q.has('fault') || q.has('task')) return;
  api.soon = true;
  setTimeout(function go() {
    if (document.querySelector('dialog[open], .seat-pop')) return setTimeout(go, 1500);
    api.soon = false; if (!api.on && api.tour()) try { localStorage.setItem(K, '1'); } catch { /* private mode */ }
  }, 1400);
})();
