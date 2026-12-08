/* Part info card for the wiring boards: live state, ratings, what each terminal is, and a short data sheet.
   PartInfo.html(board, part) -> HTML of the pop-up card; panel() / refresh() = the same in the properties panel with every
   terminal and what it is connected to; preview() = a part not placed yet; device() = PLC, 3D-scene and factory parts. Data sheets are written for this site (typical values, not one maker's). */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Meaning of standard terminal numbers (IEC / EN 50005 style); a data sheet can override per part.
  const TERM = {
    1: 'دخل قدرة L1', 3: 'دخل قدرة L2', 5: 'دخل قدرة L3', 2: 'خرج قدرة T1', 4: 'خرج قدرة T2', 6: 'خرج قدرة T3',
    A1: 'طرف الملف (+ / الفاز)', A2: 'طرف الملف (− / النيوترال)', 13: 'تلامس مساعد NO', 14: 'تلامس مساعد NO', 21: 'تلامس مساعد NC', 22: 'تلامس مساعد NC',
    11: 'تلامس NC (مشترك)', 12: 'تلامس NC', 95: 'تلامس الأوفرلود NC', 96: 'تلامس الأوفرلود NC', 97: 'تلامس الأوفرلود NO (عطل)', 98: 'تلامس الأوفرلود NO (عطل)',
    15: 'مشترك تلامس المؤقت', 16: 'NC المؤقت (قبل انتهاء الزمن)', 18: 'NO المؤقت (بعد انتهاء الزمن)', X1: 'طرف اللمبة', X2: 'طرف اللمبة (للنيوترال)',
    U: 'ملف U', V: 'ملف V', W: 'ملف W', U1: 'بداية الملف 1', V1: 'بداية الملف 2', W1: 'بداية الملف 3', U2: 'نهاية الملف 1', V2: 'نهاية الملف 2', W2: 'نهاية الملف 3',
    L1: 'فاز 1', L2: 'فاز 2', L3: 'فاز 3', N: 'النيوترال', PE: 'الأرضي (أخضر/أصفر)', L: 'الفاز',
  };

  const SHEETS = {
    supply: { what: 'مصدر التغذية للوحة: ثلاثة أوجه 400V بين الفازات و230V بين أي فاز والنيوترال، مع الأرضي PE.', specs: ['400V بين الأوجه · 230V فاز-نيوترال', 'تردد 60Hz', 'ترتيب الأوجه L1-L2-L3'], tip: 'كل دائرة تبدأ من هنا وتنتهي هنا: الفاز يخرج، والنيوترال هو طريق العودة.' },
    mcb1: { what: 'قاطع قطب واحد يحمي دائرة التحكم أو دائرة 230V من القصر والحمل الزائد.', specs: ['فصل مغناطيسي فوري عند القصر (حسب المنحنى)', 'فصل حراري بطيء عند الحمل الزائد', 'المنحنى B: 3-5 × In · C: 5-10 × In · D: 10-20 × In'], tip: 'اختر مقنن القاطع حسب مقطع الكابل الذي يحميه، لا حسب الحمل فقط.' },
    mcb3: { what: 'قاطع ثلاثة أقطاب يفصل الأوجه الثلاثة معاً، ويحمي دائرة القدرة.', specs: ['فصل الأقطاب الثلاثة معاً (لا يبقى المحرك على فازين)', 'منحنى C للأحمال العامة · D للمحركات وتيار البدء العالي'], tip: 'مع المحركات: تيار البدء ≈ 6 × In يجب أن يكون أقل من عتبة الفصل المغناطيسي.' },
    mpcb: { what: 'قاطع حماية محرك: قاطع + أوفرلود في قطعة واحدة، بمدى ضبط لتيار المحرك.', specs: ['فصل حراري Class 10 قابل للضبط (Ir)', 'فصل مغناطيسي ≈ 13 × Ir', 'يحمي من فقد الفاز'], tip: 'اضبط Ir على التيار المقنن المكتوب على لوحة المحرك.' },
    contactor: { what: 'مفتاح كهرومغناطيسي: عندما يتغذى الملف A1-A2 تُغلق تلامسات القدرة 1-2 و3-4 و5-6 والمساعدة 13-14، وتُفتح المساعدة 21-22.', specs: ['المقنن AC-3 = تيار المحرك الذي يتحمله في التشغيل العادي', 'ملف 230V AC (يحترق على 400V)', 'عمر ميكانيكي ملايين المرات'], tip: 'إذا كان الكونتاكتور أصغر من المحرك تسخن تلامساته وقد تلتحم، فلا يتوقف المحرك بزر الإيقاف.' },
    relay: { what: 'ريليه مساعد: نفس فكرة الكونتاكتور لكن بتلامسات صغيرة لدوائر التحكم فقط.', specs: ['تلامس تبديلي 11 مشترك · 12 NC · 14 NO', 'تيار تلامسات صغير (عدة أمبيرات)'], tip: 'استخدمه للذاكرة والمنطق والتعشيق، لا لتشغيل محرك مباشرة.', terms: { 11: 'مشترك التلامس', 12: 'NC', 14: 'NO' } },
    timer: { what: 'مؤقت تأخير تشغيل (TON): عند تغذية الملف يبدأ العد، وبعد الزمن ينتقل التلامس من 15-16 إلى 15-18.', specs: ['مدى الزمن قابل للضبط', 'يرجع للصفر فور انقطاع التغذية'], tip: 'في نجمة/دلتا: 16 يغذي النجمة و18 يغذي الدلتا.' },
    timerOff: { what: 'مؤقت تأخير فصل (TOF): التلامس ينتقل فوراً مع التغذية، ويرجع بعد الزمن من انقطاعها.', specs: ['مدى الزمن قابل للضبط'], tip: 'مثل مروحة الحمام التي تكمل بعد إطفاء النور.' },
    overload: { what: 'أوفرلود حراري: يقيس تيار المحرك بعناصر تسخن، وعند تجاوز Ir لمدة يفتح 95-96 فيقطع دائرة التحكم ويغلق 97-98 للمبة العطل.', specs: ['Class 10: يفصل خلال نحو دقيقتين عند 1.5 × Ir', 'يتحمل تيار البدء لثوانٍ', 'لا يحمي من القصر (هذه مهمة القاطع)'], tip: 'اضبط Ir = تيار المحرك المقنن، واختر أوفرلود يقع هذا التيار داخل مداه.' },
    pbNO: { what: 'زر تشغيل لحظي مفتوح (NO): يوصل 13-14 فقط وأنت ضاغط.', specs: ['أخضر حسب المعيار', 'تلامس NO 13-14'], tip: 'لا يكفي وحده لإبقاء المحرك يعمل: يحتاج إمساكاً ذاتياً.' },
    pbNC: { what: 'زر إيقاف لحظي مغلق (NC): يقطع 11-12 عند الضغط.', specs: ['أحمر حسب المعيار', 'تلامس NC 11-12'], tip: 'NC آمن: إذا انقطع سلكه يتوقف المحرك بدل أن يصبح غير قابل للإيقاف.' },
    estop: { what: 'زر طوارئ برأس فطر: يبقى مضغوطاً (مقفلاً) حتى يُدار ليرجع.', specs: ['تلامس NC 11-12', 'أحمر على خلفية صفراء'], tip: 'يجب أن يقطع التغذية مباشرة، لا عبر برنامج فقط.' },
    sel2: { what: 'مفتاح اختيار بوضعين 0-1: يبقى في الوضع الذي تضعه فيه.', specs: ['تلامس 13-14 مغلق في الوضع 1'], tip: 'مثل اختيار يدوي/آلي.' },
    sel3: { what: 'مفتاح اختيار بثلاثة أوضاع 1-0-2.', specs: ['13-14 مغلق في الوضع 1', '23-24 مغلق في الوضع 2'], tip: 'مثل اختيار أمامي/إيقاف/عكسي.', terms: { 23: 'تلامس الوضع 2', 24: 'تلامس الوضع 2' } },
    limit: { what: 'مفتاح نهاية شوط: يتحرك ذراعه عندما يلمسه جزء متحرك.', specs: ['تلامس NO 13-14 وتلامس NC 21-22'], tip: 'استخدم NC للحدود الآمنة: سلك مقطوع = توقف.' },
    float: { what: 'عوامة منسوب: تتحرك مع مستوى السائل.', specs: ['NO 13-14 · NC 21-22'], tip: 'عوامتان (سفلى وعليا) تمنعان تشغيل وإيقاف المضخة المتكرر.' },
    thermo: { what: 'ثرموستات: يغير تلامسه عند درجة حرارة مضبوطة.', specs: ['NO 13-14 · NC 21-22'], tip: 'فرق التشغيل (Hysteresis) يمنع الفتح والغلق المتكرر.' },
    lamp: { what: 'لمبة بيان LED على 230V بين X1 و X2.', specs: ['أخضر = يعمل · أحمر = عطل/إيقاف · أصفر = تنبيه'], tip: 'X2 يذهب للنيوترال، وX1 من تلامس الحالة التي تبيّنها.' },
    buzzer: { what: 'جرس إنذار على 230V.', specs: ['يعمل بين X1 و X2'], tip: 'اجعل له زر إسكات بذاكرة حتى لا يزعج والعطل معروف.' },
    motor3: { what: 'محرك تأثيري ثلاثي الأوجه: الأوجه الثلاثة تصنع مجالاً دواراً يدير العضو الدوار.', specs: ['التيار المقنن In ≈ القدرة ÷ (1.73 × 400 × 0.85 × 0.88)', 'تيار البدء ≈ 6-7 × In', 'تبديل أي فازين يعكس الاتجاه'], tip: 'إذا فقد فازاً يطنّ ولا يدور ويسخن بسرعة.' },
    motor6: { what: 'محرك بستة أطراف لبدء نجمة/دلتا: الملفات الثلاثة ظاهرة البدايات والنهايات.', specs: ['نجمة: U2-V2-W2 مربوطة معاً', 'دلتا: U1-W2 · V1-U2 · W1-V2', 'البدء نجمة يقلل التيار لنحو الثلث'], tip: 'ربط الدلتا الخاطئ يجعل المحرك يضعف أو يتوقف.' },
    fan: { what: 'مروحة أحادية الطور 230V.', specs: ['L = الفاز · N = النيوترال'], tip: 'تُستخدم لتبريد اللوحة مع ثرموستات.' },
    term: { what: 'ترمينال عبور: نقطة توصيل بين سلكين داخل اللوحة.', specs: ['رمادي = عادي · أزرق = نيوترال · أخضر/أصفر = أرضي'], tip: 'رقّم الترمينالات واكتبها في المخطط لتسهيل الصيانة.' },
    // schematic symbols
    sCoil: { what: 'رمز ملف (كونتاكتور أو ريليه). كل تلامس يحمل نفس الاسم يتحرك معه.', specs: ['A1-A2'], tip: 'اسم واحد لكل ملف.' },
    sOL: { what: 'رمز العنصر الحراري للأوفرلود في دائرة القدرة.', specs: ['ضبط Ir'], tip: 'تلامساته 95-96 و97-98 تحمل نفس الاسم في دائرة التحكم.' },
    sMain: { what: 'رمز تلامسات القدرة الرئيسية لكونتاكتور (3 أقطاب).', specs: ['1-2 · 3-4 · 5-6'], tip: 'تتحرك مع الملف الذي يحمل نفس الاسم.' },
    // pneumatics
    pCylD: { what: 'أسطوانة مزدوجة الفعل: الهواء في المنفذ الخلفي يمدها، وفي الأمامي يرجعها.', specs: ['القوة = الضغط × المساحة', 'السرعة بالصمام الخانق على جهة الخروج'], tip: 'حساس a0 عند البداية وa1 عند النهاية.' },
    pV52b: { what: 'صمام 5/2: خمسة منافذ ووضعان. 1 ضغط · 2 و4 للأسطوانة · 3 و5 عادم.', specs: ['ملف واحد + نابض، أو ملفان (ذاكرة)'], tip: 'المربع الملاصق للخطوط في الرمز هو الوضع الحالي.' },
    pSrc: { what: 'مصدر الهواء: كمبروسر مع وحدة تجهيز (فلتر ومنظم ضغط ومزيّت).', specs: ['ضغط العمل المعتاد 6 bar'], tip: 'اضبط الضغط من المنظم، ولا ترفعه أكثر من حاجة الأسطوانة.', terms: { 1: 'خرج الهواء المضغوط' } },
    pV52l: { what: 'صمام 5/2 بذراع: يبقى في الوضع الذي تضعه فيه.', specs: ['خمسة منافذ ووضعان', 'بلا نابض إرجاع'], tip: 'مناسب للتشغيل اليدوي الذي يجب أن يستمر.', terms: { 1: 'دخل الضغط', 2: 'خرج للأسطوانة (جهة الرجوع)', 4: 'خرج للأسطوانة (جهة الخروج)' } },
    pV52p: { what: 'صمام 5/2 هوائي مزدوج: نبضة هواء على 14 أو 12 تنقله، ويبقى مكانه بعدها (ذاكرة).', specs: ['نبضة قصيرة تكفي', 'إشارتان معاً = لا ينتقل'], tip: 'هو ذاكرة الدائرة الهوائية، مثل الإمساك الذاتي في الكهرباء.', terms: { 1: 'دخل الضغط', 2: 'خرج للأسطوانة (جهة الرجوع)', 4: 'خرج للأسطوانة (جهة الخروج)', 14: 'إشارة تحكم: توصل 1 مع 4', 12: 'إشارة تحكم: توصل 1 مع 2' } },
    pV32b: { what: 'صمام 3/2 بزر ونابض: يمرر الهواء من 1 إلى 2 وأنت ضاغط، ويفرّغ 2 عند تركه.', specs: ['ثلاثة منافذ ووضعان', 'مغلق عادةً (NC)'], tip: 'يستخدم كزر إشارة لصمام آخر أو لأسطوانة مفردة الفعل.', terms: { 1: 'دخل الضغط', 2: 'خرج الإشارة' } },
    pV32l: { what: 'صمام 3/2 بذراع: مثل الزر لكنه يبقى في وضعه.', specs: ['ثلاثة منافذ ووضعان'], tip: 'مناسب لفتح الهواء وإغلاقه عن جزء من الدائرة.', terms: { 1: 'دخل الضغط', 2: 'خرج الإشارة' } },
    pV32r: { what: 'صمام 3/2 ببكرة: يعمل كنهاية شوط هوائية عندما تلمسه الأسطوانة.', specs: ['مغلق عادةً (NC)'], tip: 'اختر الأسطوانة والنهاية (a0 أو a1) من الخصائص.', terms: { 1: 'دخل الضغط', 2: 'خرج الإشارة' } },
    pCylS: { what: 'أسطوانة مفردة الفعل: الهواء يمدها والنابض يرجعها.', specs: ['منفذ هواء واحد', 'القوة أقل بسبب النابض'], tip: 'يكفيها صمام 3/2.', terms: { A: 'منفذ الهواء' } },
    pOR: { what: 'صمام OR (مكوك): يخرج هواء من A إذا وصل هواء إلى X أو Y.', specs: ['مدخلان وخرج واحد'], tip: 'للتشغيل من مكانين.', terms: { X: 'الإشارة الأولى', Y: 'الإشارة الثانية', A: 'الخرج' } },
    pAND: { what: 'صمام AND (ضغطين): يخرج هواء من A فقط إذا وصل هواء إلى X و Y معاً.', specs: ['مدخلان وخرج واحد'], tip: 'للتشغيل باليدين أو مع شرط أمان.', terms: { X: 'الإشارة الأولى', Y: 'الإشارة الثانية', A: 'الخرج' } },
    // schematic contacts
    sNO: { what: 'رمز تلامس مساعد مفتوح (NO): يُغلق عندما يتغذى الملف الذي يحمل نفس الاسم.', specs: ['13-14'], tip: 'هو تلامس الإمساك الذاتي عندما يوضع على التوازي مع زر التشغيل.' },
    sNC: { what: 'رمز تلامس مساعد مغلق (NC): يُفتح عندما يتغذى الملف الذي يحمل نفس الاسم.', specs: ['21-22'], tip: 'يستخدم للتعشيق: يمنع كونتاكتورين من العمل معاً.' },
    sTNO: { what: 'رمز تلامس مؤقت NO: يُغلق بعد انتهاء الزمن.', specs: ['15-18'], tip: 'أعطه نفس اسم ملف المؤقت.' },
    sTNC: { what: 'رمز تلامس مؤقت NC: يُفتح بعد انتهاء الزمن.', specs: ['15-16'], tip: 'أعطه نفس اسم ملف المؤقت.' },
    sOLnc: { what: 'رمز تلامس الأوفرلود NC: يُفتح عند الحمل الزائد فيقطع دائرة التحكم.', specs: ['95-96'], tip: 'ضعه على التوالي مع ملف الكونتاكتور.' },
    sOLno: { what: 'رمز تلامس الأوفرلود NO: يُغلق عند الحمل الزائد.', specs: ['97-98'], tip: 'وصّله بلمبة عطل.' },
    // PLC field devices (24 V DC, PNP)
    dProx: { what: 'حساس تقاربي: يكشف المعدن القريب دون لمس، ويعطي 24V على BK عند الكشف (PNP).', specs: ['تغذية 24V DC', 'مسافة كشف بالمليمترات'], tip: 'وصّل BK بمدخل الـ PLC، ومشترك المداخل بـ 0V.', terms: { BN: 'بني: +24V', BU: 'أزرق: 0V', BK: 'أسود: الإشارة إلى مدخل الـ PLC' } },
    dPhoto: { what: 'حساس ضوئي: يرسل شعاعاً ويعطي 24V على BK عندما يكشف الجسم (PNP).', specs: ['تغذية 24V DC', 'يكشف كل المواد ومن مسافة أبعد'], tip: 'نظّف العدسة: الغبار أشهر سبب لأعطاله.', terms: { BN: 'بني: +24V', BU: 'أزرق: 0V', BK: 'أسود: الإشارة إلى مدخل الـ PLC' } },
    dContactor: { what: 'كونتاكتور يشغّل المحرك: خرج الـ PLC يغذي ملفه فقط، وتلامساته الرئيسية تحمل تيار المحرك.', specs: ['ملف 24V DC في هذه اللوحة', 'ركّب ديود حماية على الملف'], tip: 'لا توصّل المحرك بخرج الـ PLC مباشرة.', terms: { A1: 'من خرج الـ PLC', A2: 'إلى 0V' } },
    dLamp: { what: 'لمبة بيان 24V يشغلها خرج الـ PLC.', specs: ['أخضر = يعمل · أحمر = عطل/إيقاف · أصفر = تنبيه'], tip: 'إذا لم تضئ، قِس 24V بين X1 و X2 قبل تبديلها.', terms: { X1: 'من خرج الـ PLC', X2: 'إلى 0V' } },
    dValve: { what: 'صمام كهربائي: ملفه 24V يفتح مرور الهواء أو السائل عندما يعمل الخرج.', specs: ['ملف 24V DC', 'نابض يرجعه عند انقطاع الخرج'], tip: 'ركّب ديود حماية لأن الملف يعطي جهداً عكسياً عند الفصل.', terms: { '+': 'من خرج الـ PLC', '−': 'إلى 0V' } },
    dBuzzer: { what: 'جرس إنذار 24V يشغله خرج الـ PLC.', specs: ['24V DC'], tip: 'أضف زر إسكات في البرنامج.', terms: { '+': 'من خرج الـ PLC', '−': 'إلى 0V' } },
    drive: { what: 'إنفيرتر (VFD): يغيّر تردد وجهد المحرك فيتحكم بسرعته وبدئه.', specs: ['دخل 3 فاز أو 1 فاز حسب الموديل', 'خرج U-V-W للمحرك فقط'], tip: 'انتظر تفريغ المكثفات قبل فتحه، ولا توصّل التغذية على U-V-W أبداً.',
      terms: { fwd: 'أمر تشغيل أمامي', rev: 'أمر تشغيل عكسي', pre: 'سرعة مبرمجة مسبقاً', rst: 'مسح العطل', com: 'مشترك مداخل التحكم', p10: 'تغذية +10V للمقاومة المتغيرة', ai: 'دخل تماثلي (مرجع السرعة)', gnd: 'أرضي الإشارة التماثلية' } },
    pot: { what: 'مقاومة متغيرة: تعطي الإنفيرتر جهداً من 0 إلى 10V لتحديد السرعة.', specs: ['القيمة المعتادة 1 إلى 10 كيلو أوم'], tip: 'إذا انعكس الاتجاه بدّل الطرفين 1 و 3.', terms: { 1: 'طرف +10V', 2: 'المنزلق: إلى الدخل التماثلي', 3: 'طرف الأرضي' } },
    // 3D factory parts
    fConveyor: { what: 'سير ناقل: يحرك العبوات عندما يعمل خرج المحرك.', specs: ['غيّر الطول والسرعة وعنوان المحرك من الخصائص'], tip: 'خرج الـ PLC يشغّل كونتاكتور المحرك، لا المحرك نفسه.', terms: { A1: 'ملف كونتاكتور المحرك: من خرج الـ PLC', A2: 'إلى 0V' } },
    fEmitter: { what: 'مولّد عبوات: يضع عبوة جديدة على السير كل فترة.', specs: ['غيّر الفترة ونوع العبوات من الخصائص'], tip: 'هو جزء من المحاكاة وليس قطعة توصّلها بأسلاك.' },
    fRemover: { what: 'صندوق يستقبل العبوات ويعدّها.', specs: ['ضعه في نهاية السير أو مقابل الدافع'], tip: 'هو جزء من المحاكاة وليس قطعة توصّلها بأسلاك.' },
    fPusher: { what: 'دافع هوائي: أسطوانة تدفع العبوة خارج السير عندما يعمل صمامها.', specs: ['خرج للصمام ومدخل لحساس النهاية'], tip: 'انتظر إشارة النهاية قبل إرجاعه.', terms: { '+': 'ملف الصمام: من خرج الـ PLC', '−': 'إلى 0V', BN: 'حساس النهاية بني: +24V', BU: 'حساس النهاية أزرق: 0V', BK: 'حساس النهاية أسود: إلى مدخل الـ PLC' } },
    fStopper: { what: 'حاجز: يرتفع ويوقف العبوات عندما يعمل خرجه.', specs: ['صمام هوائي بملف 24V'], tip: 'استخدمه لتنظيم المسافة بين العبوات.', terms: { '+': 'ملف الصمام: من خرج الـ PLC', '−': 'إلى 0V' } },
    fLight: { what: 'برج إشارة: ثلاث لمبات تبين حالة الخط.', specs: ['أخضر = يعمل · أحمر = عطل/إيقاف · أصفر = تنبيه'], tip: 'كل لون له خرج مستقل من الـ PLC.', terms: { R: 'الأحمر: من خرج الـ PLC', Y: 'الأصفر: من خرج الـ PLC', G: 'الأخضر: من خرج الـ PLC', COM: 'المشترك: إلى 0V' } },
    pFC: { what: 'صمام خانق باتجاه واحد: يخنق الهواء في اتجاه ويمرره حراً في الآخر.', specs: ['ركّبه ليخنق الهواء الخارج (Meter-out)'], tip: 'الخنق على الخروج يعطي حركة ناعمة ثابتة.' },
  };

  // Real parts on the market that do the same job (examples for comparison; series and common codes, check the maker's catalogue).
  const sw22 = ['Siemens SIRIUS ACT 3SU1', 'Eaton M22'];
  const MARKET = {
    mcb1: ['Schneider Acti9 iC60N 1P C6', 'ABB S201 C6', 'Siemens 5SL6 1P C6', 'Hager MCN106'],
    mcb3: ['Schneider Acti9 iC60N 3P C16', 'ABB S203 C16', 'Siemens 5SL6316-7 (3P C16)', 'Hager MCN316'],
    mpcb: ['Schneider TeSys GV2ME14 (6–10A)', 'Siemens SIRIUS 3RV2011-1JA10 (7–10A)', 'ABB MS132-10 (6.3–10A)', 'Eaton PKZM0-10 (6.3–10A)'],
    contactor: ['Schneider TeSys D LC1D09P7 / LC1D18P7 (ملف 230V AC)', 'Siemens SIRIUS 3RT2016 (9A) / 3RT2025 (17A)', 'ABB AF09 / AF16', 'Eaton DILM9 / DILM17'],
    relay: ['Schneider Zelio RXM2AB2P7 (2 تلامس، ملف 230V AC)', 'Finder 55.32 / 40.52 مع قاعدة', 'Omron MY2N', 'Phoenix Contact PLC-RSC'],
    timer: ['Omron H3CR-A8 (متعدد الوظائف)', 'Finder 80.01', 'Schneider Zelio RE17 / RE22', 'Siemens SIRIUS 3RP25'],
    overload: ['Schneider TeSys LRD14 (7–10A)', 'Siemens SIRIUS 3RU2116-1JB0 (7–10A)', 'ABB TF42', 'Eaton ZB12'],
    pbNO: ['Schneider Harmony XB5AA31 (أخضر NO، 22mm)', ...sw22], pbNC: ['Schneider Harmony XB5AA42 (أحمر NC، 22mm)', ...sw22],
    estop: ['Schneider Harmony XB5AS8445 (فطر 40mm، يُفك بالدوران)', 'Siemens SIRIUS ACT 3SU1 (طوارئ)', 'Eaton M22-PV'],
    sel2: ['Schneider Harmony XB5AD21 (وضعان)', ...sw22], sel3: ['Schneider Harmony XB5AD33 (ثلاثة أوضاع)', ...sw22],
    lamp: ['Schneider Harmony XB5AVM3 (أخضر LED 230V) / XB5AVM4 (أحمر)', 'Siemens SIRIUS ACT 3SU1', 'Eaton M22-L'],
    limit: ['Schneider OsiSense XCKN / XCKJ', 'Omron WLCA2', 'Siemens SIRIUS 3SE5'],
    float: ['Xylem Flygt ENM-10 (عوامة بكابل)'],
    motor3: ['Siemens SIMOTICS GP 1LE1', 'ABB M2BAX / M3BP', 'WEG W22'],
    term: ['Phoenix Contact UT 2.5 / PT 2.5', 'WAGO TOPJOB S 2002', 'Weidmüller WDU 2.5'],
    dProx: ['Omron E2E', 'SICK IME', 'Pepperl+Fuchs NBB'], dPhoto: ['Omron E3Z', 'SICK W12'],
  };
  MARKET.timerOff = MARKET.timer; MARKET.motor6 = MARKET.motor3;
  for (const k in MARKET) if (SHEETS[k]) SHEETS[k].market = MARKET[k];
  // Schematic symbols and PLC devices that are the same part as a sheet above.
  for (const [k, v] of Object.entries({ sSupply: 'supply', sQ3: 'mcb3', sQ1: 'mcb1', sTimer: 'timer', sBtnNO: 'pbNO', sBtnNC: 'pbNC', sSel: 'sel2', sLamp: 'lamp', sMotor3: 'motor3', sMotor6: 'motor6',
    dPbNO: 'pbNO', dPbNC: 'pbNC', dSel: 'sel2', dLimit: 'limit', dFloat: 'float', dLampG: 'dLamp', dLampR: 'dLamp', dLampY: 'dLamp', fSensor: 'dPhoto' })) SHEETS[k] = SHEETS[v];
  // Numbers that do not mean the usual power / auxiliary contact on these parts.
  const own = { mcb1: { 1: 'دخل الفاز', 2: 'خرج الفاز المحمي' }, term: { 1: 'السلك الداخل', 2: 'السلك الخارج' }, pCylD: { A: 'منفذ الخلف: الهواء فيه يمد الأسطوانة', B: 'منفذ الأمام: الهواء فيه يرجعها' },
    pV52b: { 1: 'دخل الضغط', 2: 'خرج للأسطوانة (جهة الرجوع)', 4: 'خرج للأسطوانة (جهة الخروج)' }, pFC: { 1: 'الجهة المخنوقة', 2: 'الجهة الأخرى' } };
  for (const k in own) SHEETS[k].terms = { ...own[k], ...SHEETS[k].terms };

  const PROP = { rating: ['التيار المقنن', 'A'], curve: ['منحنى الفصل', ''], Ir: ['ضبط Ir', 'A'], min: ['المدى من', 'A'], max: ['المدى إلى', 'A'], t: ['الزمن', 's'], kW: ['القدرة', 'kW'], load: ['الحمل', '%'], color: ['اللون', ''], tag: ['الاسم', ''] };
  const LIM = t => (t.thermal ? 150 : t.breaker ? 300 : 400);

  function state(t, p) {
    const s = p.st || {}, out = [];
    if (s.burnt) out.push(['bad', 'محروق 🔥']); if (s.welded) out.push(['bad', 'التلامسات ملتحمة']); if (s.blown) out.push(['bad', 'الفيوز محترق']);
    if (t.breaker) out.push(s.trip ? ['bad', 'فصل (Trip)'] : s.on ? ['ok', 'مرفوع (يعمل)'] : ['', 'مفصول']);
    else if (s.trip) out.push(['bad', 'فصل حرارياً']);
    if (t.coil) out.push(s.coil ? ['ok', 'الملف مغذى' + (s.on ? ' · التلامسات انتقلت' : '')] : ['', 'الملف غير مغذى']);
    if (t.load) out.push(s.lit ? ['ok', 'يعمل (230V)'] : ['', 'مطفأ']);
    if (t.motor) out.push(s.I ? ['ok', `${s.msg || 'يعمل'}`] : ['', s.mode === 'open' ? 'الملفات غير موصولة' : 'متوقف']);
    if ('pressed' in s) out.push(s.pressed ? ['ok', 'مضغوط'] : ['', 'غير مضغوط']);
    if ('act' in s) out.push(s.act ? ['ok', 'مفعّل'] : ['', 'غير مفعّل']);
    if ('pos' in s && !t.motor) out.push(['', 'الوضع ' + (s.pos || 0)]);
    let bars = '';
    if (s.rating) {
      const I = s.amps || 0, load = (100 * I) / s.rating, heat = (100 * (s.heat || 0)) / LIM(t);
      bars = `<div class="pi-bars"><span>التيار ${I.toFixed(1)} / ${s.rating}A</span><i class="sm-bar ${load >= 100 ? 'bad' : load >= 80 ? 'warn' : 'ok'}"><b style="width:${Math.min(100, load)}%"></b></i>
        <span>الحرارة ${Math.round(heat)}%</span><i class="sm-bar ${heat >= 80 ? 'bad' : heat >= 40 ? 'warn' : 'ok'}"><b style="width:${Math.min(100, heat)}%"></b></i></div>`;
    }
    return (out.length ? `<div class="pi-state">${out.map(([c, x]) => `<span class="${c}">${esc(x)}</span>`).join('')}</div>` : '') + bars;
  }

  const termText = (D, n) => (D.terms && D.terms[n]) || TERM[n] || '—';
  const rows = (D, names, conn) => [...new Set(names)].map(n => `<tr data-term="${esc(n)}"><td dir="ltr"><code>${esc(n)}</code></td><td>${esc(termText(D, n))}${conn ? conn(n) : ''}</td></tr>`).join('');
  const body = (D, names, conn) => `${D.what ? `<p class="pi-what">${esc(D.what)}</p>` : ''}
    ${names.length ? `<h5>الأطراف</h5><table class="pi-t">${rows(D, names, conn)}</table>` : ''}
    ${D.specs ? `<h5>ورقة البيانات</h5><ul class="pi-specs">${D.specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${D.market ? `<h5>قطع حقيقية مكافئة في السوق</h5><ul class="pi-specs pi-market">${D.market.map(x => `<li dir="auto">${esc(x)}</li>`).join('')}</ul><p class="prop-note">أمثلة للمقارنة. راجع كتالوج الشركة المصنّعة قبل الشراء.</p>` : ''}
    ${D.tip ? `<p class="pi-tip">💡 ${esc(D.tip)}</p>` : ''}`;
  const names = (t, p) => (t.terms ? t.terms(p).map(([n]) => n) : []);

  // Press a terminal in the table: it flashes on the board.
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
    const r = e.target.closest && e.target.closest('[data-part-info] tr[data-term]'); if (!r) return;
    const el = document.querySelector(`.wb-term[data-t="${CSS.escape(r.closest('[data-part-info]').dataset.partInfo + '.' + r.dataset.term)}"]`);
    if (el) { el.classList.add('pi-hit'); setTimeout(() => el.classList.remove('pi-hit'), 1600); }
  });

  window.PartInfo = {
    sheets: SHEETS, termText,
    panel(board, p) { return `<div class="pi" data-part-info="${esc(p.id)}">${this.inner(board, p)}</div>`; },
    inner(board, p) {
      const conn = n => {
        const id = p.id + '.' + n, to = board.wires.filter(w => w.a === id || w.b === id).map(w => (w.a === id ? w.b : w.a));
        return `<br><small class="pi-conn">${to.length ? `🔌 موصول بـ: <bdi dir="ltr">${esc(to.join(' , '))}</bdi>` : '<span>غير موصول</span>'}</small>`;
      };
      return body(SHEETS[p.type] || {}, names(board.types[p.type], p), conn);
    },
    // After a wire changes: the open panel shows the new connections.
    refresh(board) {
      const el = document.querySelector('#props [data-part-info]'), p = el && board.parts.find(x => x.id === el.dataset.partInfo);
      if (p) el.innerHTML = this.inner(board, p);
    },
    preview(types, type) {
      const t = types[type];
      return `<b>${esc(t.name)}</b><p class="prop-note">اضغط مكاناً فارغاً لوضع القطعة.</p><div class="pi">${body(SHEETS[type] || {}, names(t, { type, props: { ...t.props }, st: {} }))}</div>`;
    },
    // key: a sheet name (dProx, fConveyor…); conn(n) may add what each terminal is wired to.
    device(key, terms, conn) {
      const D = SHEETS[key] || {}, two = { dPbNO: ['13', '14'], dPbNC: ['11', '12'], dSel: ['13', '14'], dLimit: ['13', '14'], dFloat: ['13', '14'] };
      return `<div class="pi">${body(D, terms || two[key] || Object.keys(D.terms || {}), conn)}</div>`;
    },
    // The usual device behind a 3D-scene address, from its label (the scenes are fixed, so this is the typical part).
    guess(addr, label, kind) {
      const is = re => re.test(label);
      if (addr[0] === 'Q') return is(/لمبة|أحمر|أخضر|أصفر|إشارة/) ? 'dLamp' : is(/جرس|إنذار|صفارة/) ? 'dBuzzer' : is(/صمام|ملف Y|الماسك|أسطوانة|دافع|مكبس|ملقط|شفاط|كبس|مشبك|حاجز/) ? 'dValve' : 'dContactor';
      if (kind === 'switch') return 'dSel';
      if (kind === 'push') return is(/إيقاف|طوارئ/) ? 'dPbNC' : 'dPbNO';
      return is(/عوامة|مستوى/) ? 'dFloat' : is(/ضوئ|عبوة|العبوة|زجاجة|علبة|كرتونة|قطعة|الامتلاء/) ? 'dPhoto' : is(/باب|الطابق|نهاية الفتح|نهاية الغلق/) ? 'dLimit' : 'dProx';
    },
    html(board, p) {
      const t = board.types[p.type], D = SHEETS[p.type] || {};
      const props = Object.entries(p.props || {}).filter(([k]) => PROP[k]).map(([k, v]) => `<tr><td>${PROP[k][0]}</td><td><b>${esc(v)}${PROP[k][1] ? ' ' + PROP[k][1] : ''}</b></td></tr>`).join('');
      const terms = (t.terms ? t.terms(p) : []).map(([n]) => n);
      const termRows = [...new Set(terms)].map(n => `<tr><td dir="ltr"><code>${esc(t.label ? t.label(p, n) : n)}</code></td><td>${esc(termText(D, n))}</td></tr>`).join('');
      const Kn = (window.PartKnow || {})[p.type], why = window.partWhy && window.partWhy(p); // the page says why this part is in its exercise
      return `<div class="wb-pop-h"><b>${esc(p.id)}</b><span>${esc(t.name || p.type)}</span><button type="button" class="wb-pop-x" aria-label="إغلاق">✕</button></div>
        ${state(t, p)}
        ${D.what ? `<p class="pi-what">${esc(D.what)}</p>` : ''}
        ${why ? `<p class="pi-why">🎯 <b>لماذا هنا؟</b> ${esc(why)}</p>` : ''}
        ${Kn && Kn.sym ? `<h5>الرمز في المخطط${Kn.code ? ` · الحرف <b dir="ltr">${esc(Kn.code)}</b>` : ''}</h5><div class="pi-sym">${Kn.sym}</div>` : ''}
        ${Kn && Kn.kinds ? `<h5>أنواعها في السوق</h5><ul class="pi-specs">${Kn.kinds.map(([n, x]) => `<li><b>${esc(n)}:</b> ${esc(x)}</li>`).join('')}</ul>` : ''}
        ${Kn && Kn.identify ? `<h5>كيف تعرف نوعها؟</h5><ul class="pi-specs">${Kn.identify.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${props ? `<h5>المقننات والضبط</h5><table class="pi-t">${props}</table>` : ''}
        ${D.specs ? `<h5>ورقة البيانات</h5><ul class="pi-specs">${D.specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${termRows ? `<details class="pi-terms"${Kn ? '' : ' open'}><summary>الأطراف (${terms.length})</summary><table class="pi-t">${termRows}</table></details>` : ''}
        ${D.market ? `<h5>قطع حقيقية مكافئة في السوق</h5><ul class="pi-specs pi-market">${D.market.map(x => `<li dir="auto">${esc(x)}</li>`).join('')}</ul><p class="prop-note">أمثلة للمقارنة. راجع كتالوج الشركة المصنّعة قبل الشراء.</p>` : ''}
        ${D.tip ? `<p class="pi-tip">💡 ${esc(D.tip)}</p>` : ''}`;
    },
  };
})();
