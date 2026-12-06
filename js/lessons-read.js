/* "Read what is printed on it": for each lesson that introduces a part, a box at the end of its explanation on how to read
   the markings of that part and what they mean. R[id] = [arabic, english]; lesson k11 gathers all of them in one lesson.
   Load after the lesson texts (and lessons-en-apply.js) so the box follows the language of the page. */
(function () {
  const nw = s => `<bdi class="nw">${s}</bdi>`;
  const R = {
    k3: [`<p>القدرة والتيار لا تُحسب فقط، بل تُقرأ من <b>لوحة بيانات المحرك</b>:</p>
<ul><li><b>4 kW:</b> القدرة الميكانيكية على العمود. الكهربائية المسحوبة أكبر منها بسبب الكفاءة.</li>
<li><b>Δ/Y 230/400V — 13.9/8.0A:</b> التيار تحت كل جهد. على شبكة 400V يُربط نجمة ويسحب 8A.</li>
<li><b>cos φ 0.82</b> معامل القدرة، و<b>η أو IE3</b> الكفاءة. التيار = القدرة ÷ (${nw('√3 × V × cos φ × η')}).</li>
<li><b>1440 rpm — 50Hz:</b> السرعة عند الحمل الكامل، أقل قليلاً من 1500 فهو 4 أقطاب.</li></ul>`,
      `<p>Power and current are not only calculated; they are read from the <b>motor nameplate</b>:</p>
<ul><li><b>4 kW:</b> mechanical power at the shaft. The electrical power drawn is larger because of efficiency.</li>
<li><b>Δ/Y 230/400V — 13.9/8.0A:</b> the current at each voltage. On a 400 V network connect star; it draws 8 A.</li>
<li><b>cos φ 0.82</b> power factor, and <b>η or IE3</b> efficiency. Current = power ÷ (√3 × V × cos φ × η).</li>
<li><b>1440 rpm — 50Hz:</b> full-load speed, a little under 1500, so 4 poles.</li></ul>`],
    k4: [`<ul><li><b>القاطع C16:</b> الحرف منحنى الفصل (${nw('B: 3-5 × In')} للإنارة، ${nw('C: 5-10 × In')} عام، ${nw('D: 10-20 × In')} للمحركات والمحولات)، والرقم التيار المقنن In.</li>
<li><b>6000 في مربع:</b> قدرة القطع Icn: أكبر قصر يقطعه بأمان (6kA).</li>
<li><b>230/400V~</b> جهد العمل، و<b>IEC 60898</b> مواصفة القواطع المنزلية (IEC 60947-2 للصناعية).</li>
<li><b>قاطع التسرب:</b> ${nw('In 40A')} أقصى تيار يمر فيه ولا يحمي من الحمل الزائد، و${nw('IΔn 30mA')} تيار التسرب الذي يفصل عنده. رمز النوع AC أو A، وزر T للفحص الشهري.</li></ul>`,
      `<ul><li><b>Breaker C16:</b> the letter is the trip curve (B: 3-5 × In lighting, C: 5-10 × In general, D: 10-20 × In motors and transformers), the number the rated current In.</li>
<li><b>6000 in a box:</b> breaking capacity Icn: the largest short circuit it clears safely (6 kA).</li>
<li><b>230/400V~</b> working voltage, <b>IEC 60898</b> the domestic standard (IEC 60947-2 for industrial).</li>
<li><b>RCD:</b> In 40A is the most current it carries and gives no overload protection; IΔn 30mA is the leakage that trips it. Type symbol AC or A, and T for the monthly test.</li></ul>`],
    k5: [`<ul><li><b>قاطع علبة MCCB:</b> ${nw('In 100A')} مقاس الإطار، و${nw('Ir 0.4-1 × In')} قرص الحماية الحرارية يُضبط على تيار الحمل، و${nw('Ii 5-10 × In')} الحماية المغناطيسية.</li>
<li><b>Icu 36kA:</b> أقصى قصر يقطعه مرة واحدة، و<b>Ics</b> (مثل ${nw('100% Icu')}) ما يقطعه ويبقى صالحاً للعمل. اختر Icu أكبر من تيار القصر المتوقع في مكان اللوحة.</li>
<li><b>قاطع المحرك MPCB:</b> مدى القرص مثل ${nw('6-10A')} يُضبط على In المحرك، وClass 10 زمن الفصل الحراري.</li></ul>`,
      `<ul><li><b>MCCB:</b> In 100A is the frame size, Ir 0.4-1 × In the thermal dial set to the load current, Ii 5-10 × In the magnetic protection.</li>
<li><b>Icu 36kA:</b> the largest fault it clears once; <b>Ics</b> (e.g. 100% Icu) what it clears and stays in service. Choose Icu above the prospective short-circuit current at the panel.</li>
<li><b>Motor breaker MPCB:</b> the dial range such as 6-10A is set to the motor In; Class 10 is the thermal trip time.</li></ul>`],
    k6: [`<ul><li><b>H07V-K 1×2.5 450/750V:</b> H مواصفة موحدة، 07 جهد 450/750V، V عزل PVC، K نحاس مرن ناعم (U مصمت، R مجدول)، 1×2.5 قلب واحد بمقطع 2.5mm².</li>
<li><b>كابلات التغذية:</b> مثل ${nw('4×16mm² 0.6/1kV CU/XLPE/PVC')}: عدد الأقلاب والمقطع، جهد العزل، الموصل نحاس، عزل XLPE وغلاف PVC. وSWA أو STA تعني مدرّع.</li>
<li>المطبوع يتكرر كل متر تقريباً مع اسم المصنع والمواصفة (IEC 60227 أو SASO). لا مطبوع = لا تشترِ.</li></ul>`,
      `<ul><li><b>H07V-K 1×2.5 450/750V:</b> H harmonised, 07 = 450/750 V, V PVC insulation, K fine flexible copper (U solid, R stranded), 1×2.5 one core of 2.5 mm².</li>
<li><b>Feeder cables:</b> e.g. 4×16mm² 0.6/1kV CU/XLPE/PVC: cores and size, insulation voltage, copper conductor, XLPE insulation and PVC sheath. SWA or STA means armoured.</li>
<li>The printing repeats about every metre with the maker and standard (IEC 60227 or SASO). No printing = do not buy.</li></ul>`],
    k7: [`<ul><li><b>جهد الملف:</b> مثل ${nw('230VAC')} أو ${nw('24VDC')}. ملف DC على AC أو العكس لا يعمل أو يحترق.</li>
<li><b>قدرة التلامس:</b> مثل ${nw('10A 250VAC')} للحمل المقاوم (AC-1)، وأقل بكثير للملفات والمحركات (AC-15). لذلك الريلاي يشغّل ملف كونتاكتور لا محركاً.</li>
<li><b>1CO / 2CO:</b> عدد تلامسات التبديل. الأطراف على القاعدة: 11 مشترك، 12 مغلق، 14 مفتوح (و21-22-24 للثاني)، والملف A1-A2. والرسم المطبوع على جانبه يؤكد ذلك.</li></ul>`,
      `<ul><li><b>Coil voltage:</b> e.g. 230VAC or 24VDC. A DC coil on AC or the reverse fails or burns.</li>
<li><b>Contact rating:</b> e.g. 10A 250VAC for resistive loads (AC-1), far less for coils and motors (AC-15). So a relay drives a contactor coil, not a motor.</li>
<li><b>1CO / 2CO:</b> the number of changeover contacts. Base terminals: 11 common, 12 NC, 14 NO (21-22-24 for the second), coil A1-A2. The diagram printed on its side confirms it.</li></ul>`],
    k9: [`<ul><li><b>${nw('AC-3 9A / 4kW 400V')}:</b> أهم سطر: يشغّل ويوقف محرك 4kW على 400V. قارنه بتيار المحرك.</li>
<li><b>AC-1 أو Ith 25A:</b> للأحمال المقاومة كالسخانات، وهو أكبر لأنه لا يوجد تيار بدء.</li>
<li><b>جهد الملف مطبوع على الملف نفسه</b> مثل «230V 50/60Hz» أو «24V DC». لا تعتمد على جهد الأقطاب (400V).</li>
<li><b>الأطراف:</b> ${nw('1/L1 3/L2 5/L3')} من المصدر و${nw('2/T1 4/T2 6/T3')} إلى الحمل، A1-A2 الملف، و${nw('13NO-14NO')} و${nw('21NC-22NC')} المساعدة. <b>Ui 690V</b> جهد العزل.</li></ul>`,
      `<ul><li><b>AC-3 9A / 4kW 400V:</b> the key line: it switches a 4 kW motor at 400 V. Compare it with the motor current.</li>
<li><b>AC-1 or Ith 25A:</b> for resistive loads such as heaters, larger because there is no starting current.</li>
<li><b>The coil voltage is printed on the coil itself</b>, e.g. "230V 50/60Hz" or "24V DC". Do not go by the pole voltage (400 V).</li>
<li><b>Terminals:</b> 1/L1 3/L2 5/L3 from the supply and 2/T1 4/T2 6/T3 to the load, A1-A2 the coil, 13NO-14NO and 21NC-22NC auxiliaries. <b>Ui 690V</b> is the insulation voltage.</li></ul>`],
    b2: [`<ul><li><b>الألوان (IEC 60204-1):</b> أحمر إيقاف أو طوارئ (رأس فطر أحمر على خلفية صفراء)، أخضر تشغيل، أصفر حالة غير طبيعية، أزرق فعل مطلوب مثل Reset، أبيض أو رمادي عام.</li>
<li><b>بلوك التلامس:</b> مكتوب عليه NO أو NC، أو 3-4 و1-2 (غالباً NO أخضر وNC أحمر). زر الإيقاف يأخذ NC دائماً.</li>
<li><b>مفتاح الاختيار:</b> الأوضاع مطبوعة على الوجه مثل «0-1» أو «I-0-II»، وجدول خلف المفتاح يبيّن أي تلامس يغلق في كل وضع. و<b>22mm</b> قطر فتحة التركيب.</li></ul>`,
      `<ul><li><b>Colours (IEC 60204-1):</b> red stop or emergency (red mushroom on a yellow background), green start, yellow abnormal, blue required action such as Reset, white or grey general.</li>
<li><b>Contact block:</b> marked NO or NC, or 3-4 and 1-2 (often NO green, NC red). A stop button always takes NC.</li>
<li><b>Selector switch:</b> positions are printed on the front, e.g. "0-1" or "I-0-II", and a table behind shows which contact closes in each. <b>22mm</b> is the mounting hole.</li></ul>`],
    b5: [`<table><tr><th>الرقم</th><th>المعنى</th></tr>
<tr><td>${nw('1-3-5 → 2-4-6')}</td><td>أقطاب القدرة: الفردي من المصدر والزوجي إلى الحمل</td></tr>
<tr><td>A1 / A2</td><td>طرفا الملف: A1 للفاز أو +، A2 للنيوترال أو −</td></tr>
<tr><td>x1-x2 / x3-x4</td><td>الرقم الأول ترتيب التلامس، والثاني وظيفته: 1-2 مغلق NC، و3-4 مفتوح NO</td></tr>
<tr><td>95-96 / 97-98</td><td>تلامس الأوفرلود: 95-96 مغلق يقطع التحكم، و97-98 مفتوح للإنذار</td></tr>
<tr><td>15-16-18</td><td>تلامس المؤقت: 15 مشترك، 16 مغلق، 18 مفتوح</td></tr></table>
<p>هذه الأرقام نفسها مطبوعة على القطعة وعلى المخطط، فتربط الرسم بالواقع طرفاً بطرف.</p>`,
      `<table><tr><th>Number</th><th>Meaning</th></tr>
<tr><td>1-3-5 → 2-4-6</td><td>Power poles: odd from the supply, even to the load</td></tr>
<tr><td>A1 / A2</td><td>Coil ends: A1 to phase or +, A2 to neutral or −</td></tr>
<tr><td>x1-x2 / x3-x4</td><td>First digit the contact's position, second its function: 1-2 NC, 3-4 NO</td></tr>
<tr><td>95-96 / 97-98</td><td>Overload contacts: 95-96 NC cuts the control, 97-98 NO for the alarm</td></tr>
<tr><td>15-16-18</td><td>Timer contact: 15 common, 16 NC, 18 NO</td></tr></table>
<p>The same numbers are printed on the part and on the drawing, linking the diagram to the real panel terminal by terminal.</p>`],
    b10: [`<ul><li><b>حرف الوظيفة:</b> A أو On-Delay تأخير تشغيل، B أو Off-Delay تأخير فصل، وفي المؤقتات متعددة الوظائف جدول حروف مطبوع على الجانب.</li>
<li><b>مفتاح المدى:</b> مثل 1s، 10s، 1min، 10min. الزمن الفعلي = رقم القرص × المدى المختار.</li>
<li><b>التغذية:</b> مثل ${nw('24-240V AC/DC')} على A1-A2، والتلامس ${nw('5A 250VAC')} على 15-16-18. اللمبات الصغيرة على الوجه: U تغذية، R المخرج يعمل.</li></ul>`,
      `<ul><li><b>Function letter:</b> A or On-Delay, B or Off-Delay; multi-function timers print a letter table on the side.</li>
<li><b>Range switch:</b> e.g. 1s, 10s, 1min, 10min. Real time = dial value × selected range.</li>
<li><b>Supply:</b> e.g. 24-240V AC/DC on A1-A2, contact 5A 250VAC on 15-16-18. The small LEDs: U supply, R output on.</li></ul>`],
    c3: [`<ul><li><b>مدى الأوفرلود:</b> مثل ${nw('5.5-8A')} مطبوع حول القرص. اضبطه على In المحرك من لوحته، واختر أوفرلود يقع In في منتصف مداه.</li>
<li><b>${nw('Class 10A')}:</b> يفصل خلال نحو 10 ثوانٍ عند ${nw('7.2 × Ir')}. البدء الطويل يحتاج Class 20 أو 30.</li>
<li><b>R و H/A و Test:</b> R إعادة الضبط، H يدوي وA آلي (مع الأزرار اجعله يدوياً)، Test لفحص التلامسات. والأطراف 95-96 مغلق و97-98 مفتوح.</li>
<li><b>القاطع:</b> اقرأ منحناه (C أو D) ومقنّنه، وتأكد أن قدرة القطع (6kA أو 10kA) تناسب مكان اللوحة.</li></ul>`,
      `<ul><li><b>Overload range:</b> e.g. 5.5-8A printed round the dial. Set it to the motor In from its plate, and choose an overload with In in the middle of its range.</li>
<li><b>Class 10A:</b> trips in about 10 s at 7.2 × Ir. Long starts need Class 20 or 30.</li>
<li><b>R, H/A and Test:</b> R reset, H manual and A automatic (keep it manual with push buttons), Test checks the contacts. Terminals 95-96 NC, 97-98 NO.</li>
<li><b>Breaker:</b> read its curve (C or D) and rating, and check its breaking capacity (6 kA or 10 kA) suits the panel location.</li></ul>`],
    c5: [`<ul><li><b>المحرك الصالح لنجمة/دلتا</b> مكتوب عليه ${nw('Δ 400V / Y 690V')}: يعمل دلتا على شبكة 400V. أما ${nw('Δ/Y 230/400V')} فيعمل نجمة فقط على 400V ولا يصلح لهذه الطريقة.</li>
<li><b>التيار المكتوب تحت 400V Δ</b> هو تيار الخط. الأوفرلود في دائرة الملفات يُضبط على ${nw('In ÷ √3 ≈ 0.58 × In')}.</li>
<li><b>علبة الأطراف:</b> U1 V1 W1 بداية الملفات وW2 U2 V2 نهاياتها، ولابد من إزالة قضبان الربط لأن الكونتاكتورات هي التي تربط.</li></ul>`,
      `<ul><li><b>A motor suitable for star-delta</b> reads Δ 400V / Y 690V: it runs in delta on a 400 V network. A Δ/Y 230/400V motor runs only in star on 400 V and does not suit this method.</li>
<li><b>The current under 400V Δ</b> is the line current. An overload in the winding circuit is set to In ÷ √3 ≈ 0.58 × In.</li>
<li><b>Terminal box:</b> U1 V1 W1 are the winding starts and W2 U2 V2 the ends; remove the links, because the contactors make the connection.</li></ul>`],
    pb3: [`<ul><li><b>${nw('CPU 1214C DC/DC/RLY')}:</b> الثلاثة بالترتيب: تغذية الـ CPU / نوع المداخل / نوع المخارج. RLY مخارج ريلاي (AC أو DC)، وDC مخارج ترانزستور (24V DC فقط وأسرع).</li>
<li><b>DI 14 × 24VDC، DQ 10 × RLY 2A، AI 2 × 0-10V:</b> عدد المداخل والمخارج وجهدها، وكل مخرج يتحمل 2A فقط، فيشغّل ملفاً لا محركاً.</li>
<li><b>رقم الطلب (Order No.)</b> يحدد النسخة بدقة. ابحث به في كتالوج الشركة قبل الشراء أو الاستبدال.</li></ul>`,
      `<ul><li><b>CPU 1214C DC/DC/RLY:</b> the three, in order: CPU supply / input type / output type. RLY relay outputs (AC or DC), DC transistor outputs (24 V DC only, faster).</li>
<li><b>DI 14 × 24VDC, DQ 10 × RLY 2A, AI 2 × 0-10V:</b> the number and voltage of inputs and outputs; each output carries only 2 A, so it drives a coil, not a motor.</li>
<li><b>The order number</b> identifies the exact version. Look it up in the maker's catalogue before buying or replacing.</li></ul>`],
    pb5: [`<ul><li><b>${nw('PNP NO 10-30V DC')}:</b> PNP يخرج + عند الكشف (NPN يخرج −)، NO الخرج مفتوح بدون جسم، والتغذية 10-30V DC.</li>
<li><b>${nw('M18 Sn 5mm')} flush أو non-flush:</b> قطر الجسم، مسافة الكشف، وهل يُركب مدفوناً في المعدن أم بارزاً.</li>
<li><b>الأسلاك:</b> BN بني (+)، BU أزرق (−)، BK أسود (الإشارة)، وWH أبيض (خرج ثانٍ). و<b>IP67</b> مقاومته للماء والغبار.</li></ul>`,
      `<ul><li><b>PNP NO 10-30V DC:</b> PNP outputs + on detection (NPN outputs −), NO the output is open with no object, supply 10-30 V DC.</li>
<li><b>M18 Sn 5mm flush or non-flush:</b> body diameter, sensing distance, and whether it may be embedded in metal.</li>
<li><b>Wires:</b> BN brown (+), BU blue (−), BK black (signal), WH white (second output). <b>IP67</b> is its water and dust rating.</li></ul>`],
    v2: [`<ul><li><b>INPUT ${nw('3PH 380-480V 50/60Hz')}:</b> التغذية المطلوبة. إنفيرتر 1PH 230V لا يوصل على 400V.</li>
<li><b>OUTPUT ${nw('3PH 0-400Hz 9.5A')} و<b>4kW / 5HP</b>:</b> تيار الخرج المقنن يجب أن يكون أكبر من In المحرك أو يساويه، لا القدرة وحدها.</li>
<li><b>HD / ND:</b> حمل ثقيل أو عادي: الإنفيرتر نفسه يعطي تياراً أقل في HD (سيور ورافعات) وأكبر في ND (مراوح ومضخات). و<b>IP20</b> يعني داخل لوحة فقط.</li></ul>`,
      `<ul><li><b>INPUT 3PH 380-480V 50/60Hz:</b> the supply it needs. A 1PH 230 V drive is not connected to 400 V.</li>
<li><b>OUTPUT 3PH 0-400Hz 9.5A and 4kW / 5HP:</b> the rated output current must be at least the motor In, not just the power.</li>
<li><b>HD / ND:</b> heavy or normal duty: the same drive gives less current in HD (conveyors, hoists) and more in ND (fans, pumps). <b>IP20</b> means inside a panel only.</li></ul>`],
    n1: [`<ul><li><b>الصمام ${nw('5/2')}:</b> 5 منافذ ووضعان. المنافذ مرقمة: 1 الهواء الداخل، 2 و4 إلى الأسطوانة، 3 و5 العادم، و12 و14 إشارات التحكم.</li>
<li><b>ملف الصمام:</b> مثل ${nw('24VDC 2.5W')}، و<b>G1/4</b> مقاس سن المنافذ، و${nw('0.15-0.8 MPa (1.5-8 bar)')} مدى الضغط.</li>
<li><b>الأسطوانة:</b> مثل ${nw('Ø32 × 100')}: قطر المكبس 32mm وطول الشوط 100mm. القطر يحدد القوة: ${nw('F ≈ P × A')}.</li></ul>`,
      `<ul><li><b>Valve 5/2:</b> 5 ports and 2 positions. Ports: 1 supply air, 2 and 4 to the cylinder, 3 and 5 exhaust, 12 and 14 control signals.</li>
<li><b>Valve coil:</b> e.g. 24VDC 2.5W; <b>G1/4</b> the port thread; 0.15-0.8 MPa (1.5-8 bar) the pressure range.</li>
<li><b>Cylinder:</b> e.g. Ø32 × 100: 32 mm bore and 100 mm stroke. The bore sets the force: F ≈ P × A.</li></ul>`],
  };
  const en = window.LANG === 'en', head = en ? '🔎 Read what is printed on it' : '🔎 اقرأ المكتوب على القطعة';
  (window.COURSES || []).forEach(c => c.lessons.forEach(l => {
    const r = R[l.id]; if (!r || !l.explain || l._read) return;
    l.explain += `<div class="readbox"><h3>${head}</h3>${r[en ? 1 : 0]}</div>`; l._read = 1;
  }));
  window.LESSON_READ = R;
  if (typeof module !== 'undefined' && module.exports) module.exports = R;
})();
