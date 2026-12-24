/* The assistant on every page. It watches what the student builds on this page (providers in window.COACH: wiring boards,
   Ladder programs, the inverter, fault exercises, lesson quizzes, also inside the lesson's frame), notices a mistake that
   stays a few seconds, and helps in three steps the student asks for: a question to think about, a hint, the solution.
   Questions are answered from the site's own material (problems, parts, lessons); nothing leaves the browser.
   shortcut: keyword search, not a language model; a free conversation would need a server with a paid AI key. */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  // ---------- search (Arabic-tolerant): drops diacritics, unifies letters, removes common prefixes and filler words
  const STOP = new Set('اول لما لين وقت عشان علشان ليه شنو اعرف تعرف اعرفه نعرف ممكن لازم ماذا يعني تعني معني معناه المقصود ما هو هي من في على الى عن هل كيف لماذا ليش ايش وش اريد ابي لو اذا مع هذا هذه ان او لا لم يا انا عند عندي بعد قبل كل كم عندكم عندك لديكم فيه the a an is are how what why to of in on do i my and'.split(' '));
  // Everyday words for the terms used in the lessons.
  const SYN = { يشتغل: 'يعمل', تشتغل: 'يعمل', اشتغل: 'يعمل', يشتغلون: 'يعمل', تعمل: 'يعمل', يطقطق: 'يرتجف', طقطقه: 'يرتجف', موتور: 'محرك', الموتور: 'محرك', ديجنتر: 'قاطع', بريكر: 'قاطع', البريكر: 'قاطع', سنسور: 'حساس', السنسور: 'حساس', بستم: 'اسطوانه', سلندر: 'اسطوانه', كيبل: 'كابل', الكيبل: 'كابل', كنترول: 'تحكم', الكنترول: 'تحكم', لمبه: 'لمبه', اشغل: 'تشغيل', شغلت: 'تشغيل', اشغله: 'تشغيل', تشغل: 'تشغيل', يطيح: 'يفصل', يطفي: 'يفصل', يفصل: 'يفصل', فصل: 'يفصل', ينزل: 'يفصل', الشورت: 'قصر', شورت: 'قصر', ماس: 'قصر', محروق: 'محروق', احترق: 'محروق', محترق: 'محروق', انفرتر: 'انفيرتر', الانفرتر: 'انفيرتر', درايف: 'انفيرتر', كبستور: 'مكثف', الكبستور: 'مكثف', كباستر: 'مكثف', اختار: 'اختيار', نختار: 'اختيار', اختر: 'اختيار', اختاره: 'اختيار', نختاره: 'اختيار', يختار: 'اختيار' };
  const stem = w => { w = SYN[w] || w; w = w.replace(/^(وال|بال|كال|فال|لل|ال)/, ''); return w.length > 4 ? w.replace(/(ات|ها|ين|ون|ه|ي)$/, '') : w; };
  const words = s => strip(s).toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').split(/[^a-z0-9ء-ي.]+/).map(w => w.replace(/^\.+|\.+$/g, '')).filter(w => w && !STOP.has(w)).map(stem).filter(w => w.length > 1);
  const near = (a, b) => { // same first letter, one letter changed, missing or extra
    if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1 ) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
  };
  // docs: [{ title, body }]; title words count four times. Returns the best matches above a floor, best first.
  function search(docs, q, n = 3, floor = 0.9, cover = 0.5) {
    let Q = [...new Set(words(q))]; if (!Q.length) return [];
    docs.forEach(d => (d._n ||= words(d.title).length + 1) && (d._h ||= new Set(words(d.title))) && (d._t ||= new Set(words(d.title + ' ' + (d.kw || '')))) && (d._b ||= new Set(words(d.body))));
    // A word nobody uses is probably a typing slip: take the known word one letter away.
    const V = docs._v ||= [...new Set(docs.flatMap(d => [...d._t, ...d._b]))], known = docs._k ||= new Set(V);
    Q = [...new Set(Q.map(w => (known.has(w) || w.length < 5 || /\d/.test(w) ? w : V.find(v => near(v, w)) || w)))];
    const idf = Object.fromEntries(Q.map(w => [w, Math.log(1 + docs.length / (1 + docs.filter(d => d._t.has(w) || d._b.has(w)).length))]));
    const all = Q.reduce((s, w) => s + idf[w], 0);
    return docs.map(d => ({ d, s: Q.reduce((s, w) => s + idf[w] * ((d._t.has(w) ? 4 : 0) + (d._b.has(w) ? 1 : 0)), 0) / all + (Q.every(w => d._h.has(w)) ? 2 : 0) /* the title itself names everything asked */, c: Q.reduce((s, w) => s + (d._t.has(w) || d._b.has(w) ? idf[w] : 0), 0) / all })).filter(x => x.s >= floor && x.c >= cover) // the answer must cover about half of the question, not one shared word
      .sort((a, b) => b.s - b.d._n * 0.04 - (a.s - a.d._n * 0.04)) /* near ties: the shorter title is the more direct answer */.slice(0, n).map(x => x.d);
  }
  window.coachSearch = search;
  // What a question about this page wants: 'solve' (teach me the problem in front of me), 'tour' (how do I use this page),
  // { find } (a part to point at: an id such as K1, or a kind) or 'dead' (why does my circuit not work). Anything that names
  // a subject of its own («كيف أحل مشكلة محرك يطن») returns null and is answered from the site's material.
  const KINDS = [[/اوفرلود/, '[data-type="overload"]'], [/كونتاكتور/, '[data-type="contactor"]'], [/محرك|موتور/, '[data-type^="motor"]'], [/قاطع/, '[data-type^="mcb"],[data-type="mpcb"]'], [/زر.*ايقاف|طوار/, '[data-type="pbNC"],[data-type="estop"]'], [/زر/, '[data-type="pbNO"]'],
    [/لمب/, '[data-type="lamp"]'], [/موقت/, '[data-type^="timer"]'], [/ريلي|ريلاي/, '[data-type="relay"]'], [/تغذي|مصدر/, '[data-type="supply"]'], [/plc/, '[data-type="plc"]'], [/انفيرتر|انفرتر/, '[data-type="drive"]'], [/اسطوان/, '[data-type^="pCyl"]'], [/صمام/, '[data-type^="pV"]']];
  window.coachIntent = q => {
    const s = strip(q).toLowerCase().replace(/[\u064b-\u0652\u0640؟?!.،,]/g, ' ').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim(), W = s.split(' '), id = (/\b(x|q|k|ka|kt|f|m|s|b|h|xt|pl|u|r)\d{1,2}\b/.exec(s) || [])[0];
    const only = re => W.every(w => re.test(w)); // nothing in the question but these words
    if (/صفحه|الموقع|المحاكي|استخدم|استعمل/.test(s) && /كيف|شلون|اشرح|شرح|علمني/.test(s) && W.length < 8) return 'tour';
    if (/حل|صلح|صحح|مشكل|خطا|غلط|ساعد|علم|خطوه/.test(s) && only(/^(كيف|شلون|وش|ايش|ما|هو|هي|ماهو|ماهي|وين|اين|لي|في|من|هنا|الان|الحين|ممكن|اريد|ابغي|ابي|لو|سمحت|علي|الدائره|اللوحه|دائرتي|توصيلي|عملي|هذ[اهي]|ذي|ذا|هاذي|دي|ت?ا?[حن]?حل(ها|ه|ي|هم)?|الحل|حل|[انتي]?صلح(ها|ه)?|[انتي]?صحح(ها|ه)?|ال?مشكل(ه|تي|ات)?|المشاكل|ال?خطا|ال?اخطاء|خطئي|ال?غلط|ساعدني|علمني|علميني|وريني|ارني|ال?خطوه|ال?خطوات|التاليه|بالخطوات|خطوه|خطوه)$/)) return 'solve';
    if (/(^| )(وين|اين|فين|ارني|وريني|دلني|حدد|وظيفه|فائده|شغله|عمل|ايش|وش|ما|ماهو|ما هو|where)( |$)/.test(s) && W.length < 7) {
      if (id) return { find: `[data-id="${id.toUpperCase()}"]` };
      const k = /(^| )(وين|اين|فين|ارني|وريني|دلني|حدد|where)( |$)/.test(s) && KINDS.find(([re]) => re.test(s)); if (k) return { find: k[1] };
    }
    return /(^| )(ليش|لماذا|ليه|لا|ما|مو|مب)( |$)/.test(s) && /(يعمل|يشتغل|تعمل|تشتغل|شغال|شغاله|يدور|تضيء|يسحب)/.test(s) && W.length < 8 ? 'dead' : null;
  };

  const base = (document.currentScript && document.currentScript.src || 'js/coach.js').replace(/coach\.js.*$/, '');
  const load = (n, apply) => new Promise(r => { const s = document.createElement('script'); s.src = base + n + '?v=2784'; if (apply) s.setAttribute('data-apply', ''); s.onload = s.onerror = r; document.body.appendChild(s); });
  let docs = null;
  async function knowledge() { // loaded with the first question only
    if (docs) return docs;
    if (!window.TroubleData) await load('trouble-data.js');
    if (!window.PartInfo) await load('parts-info.js');
    if (!window.Electric) await load('electric.js'); // the parts' names
    if (!window.COURSES) for (const n of ['course-plc.js', 'course-plc-projects.js', 'course-plc-extra.js', 'course-data.js', 'drives.js', 'lessons-vfd.js', 'lessons-parts.js', 'lessons-panels.js', 'lessons-read.js']) await load(n);
    if (!window.ContentReady) await load('content.js', true); // lessons added or changed in the admin panel
    await window.ContentReady;
    for (const [g, n] of [['Ladder', 'ladder.js'], ['LabData', 'lab-data.js'], ['LADDER_GUIDE', 'ladder-guide.js'], ['SCENES3D', 'scenes3d.js'], ['PLC_PROGS', 'plc-programs.js'], ['PLC_BRANDS', 'plcbrands.js'], ['PANEL_FAULTS', 'faults.js']]) if (!window[g]) await load(n);
    if (!window.CoachData) await load('coach-data.js');
    if (!window.COACH_ENC) await load('coach-encyclopedia.js');
    if (!window.DRIVES) await load('drives.js');
    for (const [g, n] of [['ROBO_BOARDS', 'robo-data.js'], ['RoboSim', 'robo-sim.js'], ['ROBO_GUIDE', 'robo-guide.js']]) if (!window[g]) await load(n);
    const AR = { siemens: 'سيمنس سيمينز', abb: 'اي بي بي', schneider: 'شنايدر', delta: 'دلتا', danfoss: 'دانفوس', mitsubishi: 'ميتسوبيشي', yaskawa: 'ياسكاوا', 'allen-bradley': 'روكويل الن برادلي', ls: 'ال اس', 'fuji electric': 'فوجي', omron: 'اومرون' }, ar = b => ' ' + (AR[b.toLowerCase()] || '') + ' ';
    const T = window.TroubleData ? TroubleData.P.map((p, i) => ({ kind: 'trouble', title: p.t, body: [...p.causes, ...p.test, ...p.fix].join(' '), p, go: 'trouble.html?p=' + i, label: 'المشكلة كاملة' })) : [];
    const L = (window.COURSES || []).flatMap(c => c.lessons.map(l => ({ kind: 'lesson', title: l.title, body: strip(l.explain), html: l.explain, go: 'lesson.html?id=' + encodeURIComponent(l.id), label: 'افتح الدرس' })));
    const seen = new Set(), N = window.Electric ? Electric.TYPES : {}, S = window.PartInfo ? Object.entries(PartInfo.sheets).filter(([, x]) => x.what && !seen.has(x.what) && seen.add(x.what)).map(([k, x]) => ({ kind: 'part', title: N[k] ? N[k].name : x.what.split(':')[0], body: x.what + ' ' + (x.specs || []).join(' '), x })) : [];
    // Faults, parts and quiz answers of the lessons, inverter fault codes and the glossary.
    const all = (window.COURSES || []).flatMap(c => c.lessons), at = l => ({ go: 'lesson.html?id=' + encodeURIComponent(l.id), label: 'افتح الدرس' });
    const LF = all.flatMap(l => (l.faults || []).map(x => ({ kind: 'trouble', title: strip(x.s), body: [x.c, x.k, x.f].map(strip).join(' '), p: { test: [x.k], causes: [x.c], fix: [x.f] }, ...at(l) })));
    const LG = all.flatMap(l => (l.gallery || []).filter(g => g.d).map(g => ({ kind: 'part', title: strip(g.t), body: strip(g.d), x: { what: strip(g.d) }, ...at(l) }))).filter(d => !seen.has(d.title) && seen.add(d.title));
    const LQ = all.flatMap(l => (l.quiz || []).filter(x => x.why).map(x => ({ kind: 'note', title: strip(x.q), body: strip(x.a[x.c]) + '. ' + strip(x.why), ...at(l) })));
    const DF = Object.values(window.DRIVES || {}).flatMap(d => { const by = {}; Object.entries(d.faults || {}).forEach(([k, c]) => window.FAULT_TEXT && FAULT_TEXT[k] && (by[c] ||= []).push(FAULT_TEXT[k])); return Object.entries(by).map(([c, t]) => ({ kind: 'note', title: `عطل ${c} — ${d.brand} ${d.model}`, kw: 'كود انفيرتر error fault alarm' + ar(d.brand), body: t.map(x => x[0] + ': ' + x[1] + '.').join(' '), go: 'vfd.html', label: 'جرّبه في محاكي الإنفيرتر' })); });
    const GL = [...(window.COACH_ENC || []), ...(window.CoachData ? CoachData.G : [])].map(([title, kw, body]) => ({ kind: 'part', title, kw, body, x: { what: body } }));
    // The rest of the site: its pages, the courses, training tasks, logic lab, Ladder guide, 3D scenes, ready programs, PLC and inverter data.
    const note = (title, kw, body, go, label) => ({ kind: 'note', title: strip(title), kw, body: strip(body), go, label }), C = window.COURSES || [], list = o => Object.entries(o || {});
    const HELP = window.CoachData ? CoachData.S.map(x => note(...x)) : [];
    const CO = C.length ? [note('دورات الموقع ودروسه', 'كم عدد دوره دورات درس دروس محتوى courses lessons', `${C.length} دورات و${all.length} درساً: ` + C.map(c => `${c.title} (${c.lessons.length})`).join('، ') + '.', 'courses.html', 'المسار'), ...C.map(c => note('دورة ' + c.title, 'دوره محتوى course', `${c.desc} الدروس: ${c.lessons.slice(0, 12).map(l => l.title).join('، ')}${c.lessons.length > 12 ? '…' : '.'}`, 'courses.html', 'المسار'))] : [];
    const TR = all.flatMap(l => ['example', 'design', 'train'].filter(k => l[k] && l[k].task).map(k => note('تدريب: ' + l.title, 'تمرين مثال', l[k].task + (l[k].hint ? ' ' + l[k].hint : ''), at(l).go, 'افتح الدرس')));
    const LB = window.LabData ? [...LabData.all.map(l => ({ kind: 'lesson', title: l.title, body: strip(l.idea + ' ' + l.think.join(' ') + ' ' + l.tricks.join(' ')), html: l.idea + l.tricks.map(t => `<p>${t}</p>`).join(''), go: `lab.html?track=${LabData.classic.includes(l) ? 'classic' : 'plc'}&l=${l.id}`, label: 'افتح في المختبر' })), note('كيف أحل أي مسألة تحكم؟', 'اصمم اكتب برنامج طريقه خطوات تفكير', LabData.METHOD.map((m, i) => `${i + 1}) ${m}`).join(' '), 'lab.html', 'المختبر')] : [];
    const GD = (window.LADDER_GUIDE || []).map((x, i) => note(x.name[0], x.name[1] + ' ladder تعليمه ' + x.sym, x.what[0] + ' ' + x.try[0], 'ladder-guide.html#g' + i, 'جرّبه في دليل Ladder'));
    const SC = (window.SCENES3D || []).map(x => note('مشهد ' + x.name, 'مشروع برنامج 3d', `${x.task} المداخل: ${x.inputs.map(i => i[0] + ' ' + i[1]).join('، ')}. المخارج: ${x.outputs.map(i => i[0] + ' ' + i[1]).join('، ')}.`, 'plc3d.html?scene=' + x.id, 'افتح المشهد والحل الجاهز'));
    const PG = list(window.PLC_PROGS).map(([k, x]) => note('برنامج ' + x.name, 'ladder جاهز مثال', 'العناوين: ' + list(x.io).map(([a, d]) => `${a} ${d[1]}`).join('، ') + '.', 'plcwire.html?prog=' + k, 'افتح البرنامج ووصّله'));
    const PB = list(window.PLC_BRANDS).map(([k, b]) => note(`توصيل ${b.brand} ${b.model}`, 'plc اطراف مداخل مخارج تغذيه' + ar(b.brand) + b.short, `التغذية: ${b.supply.join(' و ')}${b.power === 'dc' ? ' (24V DC)' : ' (AC)'}. مشترك المداخل: ${b.inCom}. أول مدخل ${b.inTerm(0)} وأول مخرج ${b.outTerm(0)} ومشتركه ${b.outCom(0)}. راجع دليل موديلك قبل التوصيل.`, 'plcwire.html?brand=' + k, 'افتحه في الاستوديو'));
    const DP = list(window.DRIVES).flatMap(([k, d]) => [note(`أطراف إنفيرتر ${d.brand} ${d.model}`, 'توصيل انفيرتر انفرتر wiring terminals' + ar(d.brand), d.legend, 'vfd.html?brand=' + k, 'وصّله في المحاكي'), note(`بارامترات إنفيرتر ${d.brand} ${d.model}`, 'برمجه بارامتر انفيرتر انفرتر parameters اعدادات' + ar(d.brand) + d.params.map(p => p.code).join(' '), d.params.map(p => `${p.code}: ${p.name}`).join('، ') + '.', 'vfd.html?brand=' + k, 'برمجه في المحاكي')]);
    const FX = list(window.PANEL_FAULTS).map(([k, f]) => note('تمرين عطل: ' + f.title, 'تدريب تشخيص', f.story + ' تلميح: ' + f.hint, 'builder.html?fault=' + k, 'ابحث عن العطل بنفسك'));
    // What the markings on a part mean (js/lessons-read.js): one answer per printed marking, linked to its lesson.
    const RD = list(window.LESSON_READ).flatMap(([id, r]) => { const l = all.find(x => x.id === id); return l ? String(r[0]).split(/<\/(?:li|tr)>/).map(x => [(x.match(/<b>(.*?)<\/b>|<td>(.*?)<\/td>/) || []).slice(1).find(Boolean), x]).filter(([t]) => t)
      .map(([t, x]) => note(`معنى ${strip(t).replace(/:$/, '')} (${l.title})`, 'معنى مكتوب مطبوع لوحه بيانات ماذا يعني رمز اقرا', x, at(l).go, 'افتح الدرس')) : []; });
    const SF = window.TroubleData ?[note('السلامة قبل أي فحص', 'امان سلامه خطر صعقه safety', TroubleData.SAFETY.join(' '), 'trouble.html', 'المشاكل الشائعة'), note('طريقة البحث عن أي عطل', 'تشخيص خطوات اصلاح troubleshoot', TroubleData.METHOD.join(' '), 'trouble.html', 'المشاكل الشائعة')] : [];
    // Robotics lab (js/robo-data.js, robo-sim.js, robo-guide.js): boards, their parts, pins and mistakes, the wiring missions, the path from zero and how to think outside the box.
    const RB = window.ROBO_BOARDS || [], RG = window.ROBO_GUIDE || { path: [], think: [], faq: [] }, rw = 'روبوت روبوتات اردوينو arduino ';
    const RBO = RB.flatMap(b => [note(b.name, rw + 'لوحه board ' + b.tag, `${b.intro} ${b.specs.map(([k, v]) => k + ': ' + v).join('، ')}.`, 'robotics.html#' + b.id, 'افتحها في النموذج 3D'),
      note('أرجل ' + b.name, rw + 'ارجل توصيل pins منافذ', b.pins.map(([k, v]) => k + ': ' + v).join(' '), 'robotics.html#' + b.id, 'افتح الدرس'),
      note('أخطاء تحرق ' + b.name, rw + 'خطا اخطاء تحرق احترق احتراق انتبه', b.bad.join(' '), 'robotics.html#' + b.id, 'افتح الدرس'),
      note('مشاريع بلوحة ' + b.name, rw + 'مشروع مشاريع افكار استخدام', b.projects.join('، ') + '. ' + b.facts.join(' '), 'robotics.html#' + b.id, 'افتح الدرس'),
      ...b.parts.map(p => note(`${p.name} في ${b.name}`, rw + 'قطعه قطع ' + p.kind, p.desc, 'robotics.html#' + b.id, 'اعرضها في النموذج'))]);
    const RM = ((window.RoboSim || {}).MISSIONS || []).map(m => note('مهمة روبوت: ' + m.title, rw + 'توصيل دائره مهمه كود برنامج', `${m.goal} الخطوات: ${m.steps.join(' ثم ')}. لماذا؟ ${m.why}`, 'robotics.html#bench', 'وصّلها على طاولة التوصيل'));
    const RP = RG.path.map((x, i) => note(`مرحلة ${i} من مسار الروبوتات: ${x.title}`, rw + 'مسار صفر مبتدئ ابدا تعلم مرحله', `${x.learn} تعرف أنك أنهيتها عندما: ${x.done} فكّر خارج الصندوق: ${x.think}`, 'robotics.html#course', 'افتح المسار'));
    const RT = [note('كيف تفكر خارج الصندوق في الروبوتات', rw + 'خارج الصندوق ابداع إبداع افكار فكره جديده creative ideas مشروع عالق', RG.think.map(([t, b]) => t + ': ' + b).join(' '), 'robotics.html#course', 'تحديات كل مرحلة'),
      note('مسار تعلم الروبوتات من الصفر', rw + 'من الصفر مبتدئ ابدا تعلم خطه مسار طريق', RG.path.map((x, i) => `${i}. ${x.title} (${x.time})`).join('، ') + '.', 'robotics.html#course', 'ابدأ المسار'),
      ...RG.think.map(([t, b]) => note('فكرة إبداعية: ' + t, rw + 'خارج الصندوق ابداع فكره', b, 'robotics.html#course', 'مسار الروبوتات')),
      ...RG.faq.map(([q, a]) => note(q, rw, a, 'robotics.html', 'مختبر الروبوتات'))];
    return (docs = [...RT, ...RM, ...RP, ...RBO, ...HELP, ...CO, ...RD, ...GL,...T, ...LF, ...S, ...LG, ...GD, ...SC, ...PG, ...PB, ...DP, ...SF, ...DF, ...LQ, ...L, ...LB, ...TR, ...FX]);
  }
  // The part of a lesson that talks about the question, not just its first lines: the three neighbouring sentences with most of its words.
  const passage = (d, q) => {
    const Q = new Set(words(q)), P = String(d.html || d.body).split(/<\/(?:p|li|tr|h\d|div)>/).flatMap(x => strip(x.replace(/<\/t[dh]>/g, ' | ')).split(/(?<=[.؟!])\s+/)).map(x => x.replace(/[\s|]+$/, '')).filter(x => x.length > 2);
    const has = i => new Set(P.slice(i, i + 3).flatMap(words).filter(w => Q.has(w))).size, n = P.map((_, i) => has(i)), i = Math.max(0, n.indexOf(Math.max(...n)));
    const o = []; for (const x of P.slice(i, i + 5)) { if (o.length && o.join('').length + x.length > 420) break; o.push(x); }
    return `<ul>${o.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  };
  // "the difference between X and Y" shows both; "what is …" starts with the definition; a symptom starts with the problem.
  function answers(K, q) {
    const parts = K.filter(d => d.kind === 'part'), all = search(K, q, 4), vs = /(?:فرق|مقارنة|افضل)\s+بين\s+(.+?)\s+و\s*(?:بين\s+)?(.+)/.exec(q);
    if (vs && !(all[0] && /فرق/.test(all[0].title))) { const two = [vs[1], vs[2]].map(x => search(parts, x, 1)[0] || search(K, x, 1)[0]); if (two[0] && two[1] && two[0] !== two[1]) return two; }
    if (/(^|\s)كم\s.*(دور[ةه]|دورات|درس|دروس|كورس)/.test(q)) { const n = K.find(d => d.title === 'دورات الموقع ودروسه'); if (n) return [n]; }
    const first = /^\s*(ما|ماهو|ماهي|وش|ايش|إيش|عرف|عرّف|what)\s/i.test(q) ? search(parts, q, 1) : [], seen = new Set();
    return [...first, ...all].filter(d => !seen.has(strip(d.title)) && seen.add(strip(d.title))).slice(0, 3);
  }
  window.coachAsk = async q => answers(await knowledge(), q);

  // ---------- the trainee: their own progress (kept in this browser, and in their account when signed in: js/sync.js)
  const ME = /(تقدمي|تقدّمي|مستواي|مستوايي|وصلت|خلصت|خلّصت|انهيت|أنهيت|اكملت|أكملت|باقي|الباقي|متبقي|المتبقي|دروسي|دوراتي|انجاز|إنجاز|نتيجتي|نتائجي|درجاتي|حسابي|اسمي|ملفي|احصائ|إحصائ|درست|وقفت|توقفت|اكمل من|أكمل من|my progress|where am i)/i;
  const json = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const ago = t => { const m = (Date.now() - t) / 6e4; return m < 60 ? 'قبل قليل' : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : `قبل ${Math.round(m / 1440)} يوم`; };
  function me() {
    const C = window.COURSES || [], P = Progress.get(), all = C.flatMap(c => c.lessons), n = all.filter(l => P.l[l.id]).length, r = Progress.resume() || {};
    const who = localStorage.getItem('site-user') || '', lab = json('lab-done', []).length, ws = new Set(Object.keys(json('plclab-done', {})).filter(k => !/-c$/.test(k))).size;
    const chal = Object.keys(json('plclab-done', {})).filter(k => /-c$/.test(k)).length, faults = Object.keys(P.f || {}).length;
    const rows = C.map(c => { const d = c.lessons.filter(l => P.l[l.id]).length; return { c, d, left: c.lessons.length - d }; });
    const near = rows.filter(x => x.d && x.left).sort((a, b) => a.left - b.left)[0];
    const scores = all.map(l => P.l[l.id] && +P.l[l.id].score).filter(x => x > 0), avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '';
    return `<article><b>📊 ${who ? 'تقدّم ' + esc(who) : 'تقدّمك'}</b>
      <p>${n ? `أكملت <b>${n}</b> من ${all.length} درساً (${Math.round(100 * n / Math.max(1, all.length))}%)${avg ? `، ومتوسط درجاتك في الاختبارات ${avg}` : ''}.` : 'لم تكمل أي درس بعد. أول درس يأخذ دقائق.'}</p>
      ${P.last ? `<p>📍 آخر ما فتحته ${ago(P.last.at || Date.now())}${r.lesson ? `، ودرسك التالي: <b>${esc(r.lesson.title)}</b>` : ''}.</p>` : ''}
      ${r.lesson ? `<a href="lesson.html?id=${encodeURIComponent(r.lesson.id)}&step=${r.step | 0}">${r.started ? 'أكمل من حيث وقفت' : 'ابدأ أول درس'} ←</a>` : ''}
      <ul>${rows.map(x => `<li>${x.c.icon || ''} ${esc(x.c.title)}: ${x.d}/${x.c.lessons.length}${x.left ? '' : ' ✅'}</li>`).join('')}</ul>
      <p>🛠 ورشة PLC: <b>${ws}</b> من 18 تمريناً${chal ? ` و${chal} تحدٍّ` : ''} · 🧠 مختبر المنطق: <b>${lab}</b> تمريناً · 🔍 أعطال حللتها: <b>${faults}</b></p>
      ${near ? `<p>💡 أقرب دورة للإكمال: <b>${esc(near.c.title)}</b>، باقي ${near.left} ${near.left === 1 ? 'درس' : 'دروس'}.</p>` : ''}
      ${who ? '<p class="muted">تقدّمك محفوظ في حسابك وتكمل من أي جهاز.</p>' : '<p class="muted">أنت غير مسجّل: تقدّمك محفوظ في هذا المتصفح فقط.</p><a href="account.html#up">سجّل مجاناً لتحفظه ←</a>'}</article>`;
  }
  window.coachMe = () => me();

  const show = (d, q) => `<article><b>${esc(strip(d.title))}</b>` + (d.kind === 'trouble'
    ? `<p>🤔 <span>ابدأ بالقياس، وفكّر ماذا تعني كل نتيجة:</span></p><ol>${d.p.test.slice(0, 3).map(x => `<li>${esc(strip(x))}</li>`).join('')}</ol><details><summary>أظهر الأسباب والإصلاح</summary><ul>${[...d.p.causes.slice(0, 4), ...d.p.fix.slice(0, 3)].map(x => `<li>${esc(strip(x))}</li>`).join('')}</ul></details>`
    : d.kind === 'part' ? `<p>${esc(d.x.what)}</p>${d.x.tip ? `<p>💡 <span>${esc(d.x.tip)}</span></p>` : ''}` : d.kind === 'lesson' ? passage(d, q) : `<p>${esc(d.body)}</p>`) + (d.go ? `<a href="${esc(d.go)}">${esc(d.label)} ←</a>` : '') + '</article>';

  // ---------- what is happening on this page (and in the simulator inside the lesson)
  const frames = () => [...document.querySelectorAll('#stage iframe')].map(f => { try { return f.contentWindow; } catch { return null; } }).filter(Boolean);
  function issues() {
    const out = [];
    for (const w of [window, ...frames()]) for (const f of w.COACH || []) try { out.push(...f()); } catch { /* the page is still loading */ }
    const bad = [...document.querySelectorAll('#quiz fieldset.wrong')];
    if (bad.length) out.push({ id: 'quiz' + bad.length, title: `${bad.length} إجابات تحتاج مراجعة في الاختبار`, think: 'اقرأ السؤال مرة أخرى: ما الكلمة التي تغيّر الإجابة؟ ' + strip(bad[0].querySelector('legend').textContent), hint: 'ارجع إلى خطوة «الشرح» وابحث عن هذا الموضوع، ثم عد إلى الاختبار.', fix: 'التصحيح مكتوب تحت كل سؤال خاطئ مع السبب.' });
    return out;
  }
  const dirs = () => { for (const w of [window, ...frames()]) if (w.assistDirs) try { return w.assistDirs(); } catch { /* still loading */ } return []; };
  const wiring = () => { for (const w of [window, ...frames()]) if (w.assistAll) try { return w.assistAll(); } catch { /* still loading */ } return []; };
  const guides = () => [window, ...frames()].filter(w => { try { return w.Guide && w.Guide.items; } catch { return false; } });
  const guiding = () => guides().some(w => w.Guide.on || w.Guide.soon); // js/guide.js is teaching on the board: stay quiet
  const nextStep = () => { for (const w of [window, ...frames()]) if (w.assistNext) { const s = w.assistNext(); if (s) return s; } return null; };

  function start() {
    if (!window.WireStages) { const w = document.createElement('script'); w.src = base + 'wire-stages.js?v=2990'; document.body.appendChild(w); }
    const el = document.createElement('div'); el.className = 'ch';
    el.innerHTML = `<div class="ch-bub" hidden></div><section class="ch-box" hidden aria-label="المساعد الذكي"><header><b>🤖 المساعد الذكي</b><span><button type="button" class="ch-big" data-ch="big" aria-label="كبّر نافذة المساعد" title="كبّر النافذة">⌃</button> <button type="button" data-ch="x" aria-label="إغلاق">✕</button></span></header><div class="ch-act" hidden aria-live="assertive"></div><div class="ch-body" aria-live="polite"></div>
      <div class="ch-q"><button type="button" class="btn sm" data-ch="check">🔎 افحص عملي</button><button type="button" class="btn sm pri" data-ch="explain">📖 اشرح لي الدائرة</button><button type="button" class="btn sm" data-ch="log">📋 ماذا فعلت؟</button><button type="button" class="btn sm ch-teach" data-ch="teach">🎬 علّمني على الدائرة</button><button type="button" class="btn sm" data-ch="next">➡ ما الخطوة التالية؟</button><button type="button" class="btn sm" data-ch="quiz">🧠 اختبرني</button><button type="button" class="btn sm" data-ch="me">📊 تقدّمي</button></div>
      <form><input name="q" maxlength="200" autocomplete="off" placeholder="اسأل: لماذا يطنّ المحرك؟" aria-label="سؤالك"><button class="btn pri" type="submit">اسأل</button></form></section>
      <button type="button" class="ch-btn" data-ch="open" aria-label="المساعد الذكي" title="المساعد الذكي">🤖<i hidden></i></button>`;
    document.body.appendChild(el);
    const box = el.querySelector('.ch-box'), body = el.querySelector('.ch-body'), bub = el.querySelector('.ch-bub'), dot = el.querySelector('.ch-btn i');
    const level = {}, first = {}, told = new Set(), was = new Map(); let quiz = null, idle = Date.now(), nudged = false;
    // Phone: the panel is always a short strip that leaves the circuit visible; ⌃ opens it in full until it is closed.
    const phone = () => matchMedia('(max-width:760px)').matches; let big = false;
    const fit = () => box.classList.toggle('ch-compact', phone() && !big);
    // Every part or terminal the assistant names (K1, Q1.2) is a link to the circuit: pointing at it lights it on the
    // board, pressing it brings the hand there. Works on the page's board and on one inside a lesson's frame.
    const boardWin = () => { for (const x of [window, ...frames()]) try { if (x.wbBoard && x.wbBoard.parts.length) return x; } catch { /* other origin */ } return null; };
    const ptEl = (w, id) => { const [p, n] = String(id).split('.'), d = w.document; return n ? d.querySelector(`.wb-term[data-t="${CSS.escape(id)}"]`) : d.querySelector(`.board-scroll .wb-part[data-id="${CSS.escape(p)}"]`); };
    // Pages without a board (3D PLC, air, diagram, calculators): the names are the rows of «افهم الدائرة» that know their place (el).
    const elRows = () => { for (const x of [window, ...frames()]) try { const R = x.Why && x.Why.rows().filter(r => r.el); if (R && R.length) return { x, R }; } catch { /* loading */ } return { R: [] }; };
    function where(id) {
      const w = boardWin(); if (w) { const t = ptEl(w, id); return t ? { w, t } : null; }
      const { x, R } = elRows(), r = R.find(r => r.sym === id), t = r && r.el(); return t ? { w: x, t } : null;
    }
    function linkParts(root) {
      const w = boardWin(); if (!root) return;
      const ids = (w ? w.wbBoard.parts.map(p => p.id) : elRows().R.map(r => r.sym).filter(x => /^[A-Z]{1,3}\d/.test(x))).sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!ids.length) return;
      const re = new RegExp(`(^|[^A-Za-z0-9.])((?:${ids.join('|')})(?:\\.[A-Za-z0-9+]+)?)(?![A-Za-z0-9])`, 'g');
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement.closest('button, a, code, input, .ch-pt') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }), L = [];
      while (tw.nextNode()) L.push(tw.currentNode);
      for (const n of L) {
        const t = n.nodeValue; re.lastIndex = 0; if (!re.test(t)) continue; re.lastIndex = 0;
        const f = document.createDocumentFragment(); let i = 0, m;
        while ((m = re.exec(t))) { const at = m.index + m[1].length; if (!where(m[2])) continue; f.append(t.slice(i, at)); const b = document.createElement('span'); Object.assign(b, { className: 'ch-pt', tabIndex: 0, dir: 'ltr', textContent: m[2] }); b.setAttribute('role', 'button'); b.dataset.pt = m[2]; f.append(b); i = at + m[2].length; }
        f.append(t.slice(i)); n.replaceWith(f);
      }
    }
    const say = (html, mode = '') => { body.innerHTML = html; linkParts(body); body.scrollTop = 0; body.dataset.mode = mode; fit(); }; // mode 'watch': a new mistake replaces this text by itself
    const watched = () => [window, ...frames()].some(w => (w.COACH || []).length) || !!document.querySelector('#quiz');
    const bubble = (t, b) => { if (!box.hidden || guiding()) return; bub.innerHTML = `<p>${esc(t)}</p>${b ? `<button type="button" class="btn sm pri" data-ch="check">${esc(b)}</button>` : ''}<button type="button" class="linkish" data-ch="hush">إخفاء</button>`; bub.hidden = false; clearTimeout(bub.t); bub.t = setTimeout(() => (bub.hidden = true), 12000); };
    // A page introduces itself (html it builds from its own data): the panel opens, explains, and closes by itself
    // unless the student is reading it (pointer or focus inside); «فهمت» closes it at once.
    const act = el.querySelector('.ch-act');
    window.coachShow = (html, ms = 25000, ok = '✓ فهمت، لنبدأ') => {
      keepOffer(); box.hidden = false; bub.hidden = true; say(html + `<p><button type="button" class="btn sm pri" data-ch="x">${esc(ok)}</button></p>`);
      clearTimeout(box.t); const shut = () => (box.matches(':hover') || box.contains(document.activeElement) ? (box.t = setTimeout(shut, 5000)) : (box.hidden = true)); box.t = setTimeout(shut, ms);
    };
    if (window.coachIntro) window.coachShow(window.coachIntro);
    // Guide mode: on a page that knows its next steps (wiring card, workshop, inverter, 3D scenes, also inside a lesson's
    // example), the panel opens by itself and walks the trainee through them one at a time, moving on as each is done;
    // a mistake replaces the step at once, explained with a hint (its place glows on the board). Closing it keeps it
    // closed on this page for the visit; a new mistake still shows the bubble.
    const hushKey = 'coach-hush:' + location.pathname + location.search;
    let hushed = sessionStorage.getItem(hushKey) === '1', gSig = '', gMax = 0, gPage = '';
    const introUntil = window.coachIntro ? Date.now() + 12000 : 0;
    const guideOk = () => { for (const w of [window, ...frames()]) if (w.assistGuide) try { return w.assistGuide(); } catch { /* loading */ } return true; };
    // An open question «هل تريد أن أشرح…» moves from the bubble into the panel when the panel opens, so it is not lost.
    function keepOffer() { if (!bub.hidden && bub.querySelector('.ch-offer')) { act.innerHTML = bub.innerHTML; act.hidden = false; clearTimeout(act.t); } }
    // Wiring taught stage by stage (js/wire-stages.js): the power circuit first, then the control circuit; each stage is
    // explained when it starts, with how many wires are left in it, and the move from power to control is announced.
    let lastPow = null;
    function stageView(st, todo, k) {
      const B = boardOf(); if (!B || !window.WireStages || st.kind !== 'wire' || !st.a) return '';
      const of = x => WireStages.stage(x.a, x.b, B.parts), S = of(st), W = todo.filter(x => x.kind === 'wire' && x.a), pw = W.filter(x => of(x).pow).length, ct = W.length - pw;
      let left = 0; for (const x of W) { if (of(x).key !== S.key) break; left++; }
      const L = window.LANG === 'en' ? (a, e) => e : a => a;
      const turn = !S.pow && lastPow === true, start = k === 1 && S.pow && ct;
      lastPow = S.pow;
      return `<div class="ch-steps"><span class="${S.pow ? 'on' : ''}">⚡ ${L('دائرة القدرة', 'Power circuit')} ${pw ? L(`(باقي ${pw})`, `(${pw} left)`) : '✓'}</span><span class="${S.pow ? '' : 'on'}">🎛 ${L('دائرة التحكم', 'Control circuit')} ${ct ? L(`(باقي ${ct})`, `(${ct} left)`) : '✓'}</span></div>`
        + (start ? `<p class="ch-stage-go">🧭 ${L(`نوصل أولاً <b>دائرة القدرة</b> (${pw} سلك): المسار الذي يحمل تيار المحرك الكبير بثلاثة أوجه. بعدها <b>دائرة التحكم</b> (${ct} سلك): الدائرة التي تقرر متى يعمل المحرك ومتى يتوقف.`, `First we wire the <b>power circuit</b> (${pw} wires): the path that carries the motor's large three-phase current. Then the <b>control circuit</b> (${ct} wires): the circuit that decides when the motor runs and stops.`)}</p>` : '')
        + (turn ? `<p class="ch-stage-go">✅ ${L('<b>اكتملت دائرة القدرة.</b> الآن نبدأ <b>دائرة التحكم</b>: تعمل على 230V وأسلاكها أرفع، وفيها الأزرار والملف واللمبات.', '<b>The power circuit is done.</b> Now the <b>control circuit</b>: it works on 230V with thinner wires, and holds the buttons, the coil and the lamps.')}</p>` : '')
        + `<div class="ch-stage"><b>📍 ${esc(S.title)}</b><p>${esc(S.text)}</p><small class="muted">${left > 1 ? L(`باقي في هذه المرحلة ${left} أسلاك`, `${left} wires left in this stage`) : L('آخر سلك في هذه المرحلة', 'Last wire of this stage')}</small></div>`;
    }
    function guide() {
      if (guiding() || hushed || !guideOk() || (Date.now() < introUntil && !box.hidden)) return;
      if (!box.hidden && body.dataset.mode && body.dataset.mode !== 'guide' && body.dataset.mode !== 'watch') return; // the trainee asked something: leave the answer
      const L = issues().filter(x => !x.exercise && !x.secret && !x.note), W = wiring(), todo = W.filter(s => s.kind !== 'done');
      if (!L.length && !W.length) return;
      const page = frames().map(f => { try { return f.location.href; } catch { return ''; } }).join() + location.href;
      if (page !== gPage) { gPage = page; gMax = 0; gSig = ''; }
      if (L.length) {
        const sig = 'e:' + L[0].id; if (sig === gSig && !box.hidden) return;
        gSig = sig; keepOffer(); box.hidden = false; bub.hidden = true; dot.hidden = true; level[L[0].id] = Math.max(level[L[0].id] || 0, 1); told.add(L[0].id);
        check(); body.dataset.mode = 'guide'; return;
      }
      const st = todo[0] || W[0]; gMax = Math.max(gMax, todo.length);
      const sig = 's:' + st.kind + '|' + st.text; if (sig === gSig && !box.hidden) return;
      gSig = sig; keepOffer(); box.hidden = false; bub.hidden = true;
      const ic = { wire: '🔌', add: '➕', do: '👆', open: '🔎', cut: '✂', fault: '🔥', warn: '⚠', done: '🎉' }[st.kind] || '•', k = gMax - todo.length + 1;
      const stg = todo.length ? stageView(st, todo, k) : '';
      if (stg && st.a) setTimeout(() => { const w = boardWin(), t = w && ptEl(w, st.a); if (t) hand(w, t, window.LANG === 'en' ? `Start here: ${st.a}` : `ابدأ من هنا: ${st.a}`); }, 500);
      say(todo.length ? `<small class="muted">الخطوة ${k} من ${gMax}</small>${stg}<b class="ch-t">${ic} ${esc(st.text)}</b>${st.why ? `<p${stg ? ' class="muted"' : ''}>${esc(stg ? st.why.replace(/^ناقص توصيل بين /, 'الطرفان: ') : st.why).split(String.fromCharCode(10)).join('<br>')}</p>` : ''}${phone() ? `<p class="ch-tap">👆 ${esc(tapHint(st))}</p>` : '<p class="muted">✨ الجزء المطلوب يومض الآن. نفّذ الخطوة وأنا أتابعك وأنتقل معك للتالية، وإذا أخطأت أريك مكان الخطأ.</p>'}${FILM}`
        : `<p>🎉 <b>${esc(st.text)}</b></p>${st.why ? `<p>${esc(st.why)}</p>` : ''}${whyRows().R.length ? `<p class="ch-nav"><button type="button" class="btn sm pri" data-ch="ex1">${window.LANG === 'en' ? '📖 Now try each symbol →' : '📖 الآن نجرّب كل رمز بيدك ←'}</button></p>` : ''}<p class="muted">ما زلت أراقب: إذا غيّرت شيئاً وأخطأت أخبرك فوراً.</p>`, 'guide');
      if (phone()) { fit(); if (todo.length) [400, 1500].forEach(ms => setTimeout(showTarget, ms)); } // the board marks the place a moment later
    }
    // Phone: the guide shrinks to a short strip at the bottom, says exactly where to tap, and scrolls the glowing place
    // on the board into view (the full panel would cover it). ⌃ in the header brings the full panel back.
    const tapHint = st => ({
      wire: 'اضغط بإصبعك على الطرف الأول الذي يومض، ثم على الطرف الثاني الذي يومض، فيُرسم السلك بينهما. إذا كانت الأطراف صغيرة كبّر اللوحة بزر ＋ في زاويتها أو بإصبعين.',
      do: 'اضغط على القطعة التي تومض في اللوحة' + (document.querySelector('.cl-ops') ? '، أو استخدم الأزرار تحت اللوحة مباشرة' : '') + '.',
      add: 'افتح قائمة القطع، اضغط القطعة المطلوبة، ثم اضغط مكاناً فارغاً في اللوحة لوضعها.',
      cut: 'اضغط على السلك الذي يومض في اللوحة لحذفه.',
    }[st.kind] || 'نفّذ الخطوة على الجزء الذي يومض في اللوحة.');
    const showTarget = () => {
      for (const d of [document, ...frames().map(w => { try { return w.document; } catch { return null; } }).filter(Boolean)]) {
        const t = d.querySelector('.wb-term.glow, .wb-part.as-part, .wb-wire.wb-flash'); if (t) { const w = d.defaultView, r = t.getBoundingClientRect(); w.scrollTo({ top: w.scrollY + r.top - w.innerHeight * 0.3, behavior: 'auto' }); return; } // vertical only: never push the page sideways
      }
    };
    setTimeout(guide, 1500); setInterval(() => ex.task && !box.hidden && exWatch(), 500);
    // The same problem taught on the board: where it is, a hand that shows the move, then the trainee does it (js/guide.js).
    const FILM = '<button type="button" class="btn sm pri ch-film" data-ch="teach">🎬 شاهد الحل على الدائرة</button>';
    function teach() {
      const w = guides().find(w => w.Guide.items().length), g = w || guides().find(w => w.Guide.hasTour);
      if (!g) return false; if (w) w.Guide.solve(); else g.Guide.tour(); box.hidden = true; bub.hidden = true; return true;
    }
    // Questions about what is on the screen are answered on the screen. -> html to show, true when the guide took over, or ''
    // "Explain the circuit": every symbol of the circuit on this page (the rows of js/why.js, also inside a lesson's frame),
    // one per press, in the order a teacher takes them: supply, protection, buttons, coils, what they drive. The part glows
    // on the board and its card in «افهم الدائرة» opens; a value that changes while it is open is explained at once.
    const T = (a, e) => (window.LANG === 'en' ? e : a), ORD = 'XQFSBKUMHP';
    const rank = r => (r.part ? ORD.indexOf(String(r.sym)[0]) + 1 || ORD.length + 1 : ORD.length + 2); // numbers that belong to no part come last
    const whyRows = () => { for (const w of [window, ...frames()]) try { const R = w.Why && w.Why.rows(); if (R && R.length) return { w, R: R.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]) }; } catch { /* still loading */ } return { R: [] }; };
    const ex = { i: 0, vals: new Map(), flash: null, w: null, task: null, fb: null, done: new Set() };
    const lines = L => L.filter(Boolean).map(x => (x.f ? `<code dir="ltr" class="ch-f">${esc(x.f)}</code>` : x.c ? `<p>${esc(x.c)}</p>` : `<p>${esc(x)}</p>`)).join('');
    const sec = (t, L) => { const h = lines(L || []); return h ? `<h4 class="ch-h">${t}</h4>${h}` : ''; };
    function glow(w, r) {
      [window, ...frames()].forEach(x => { try { x.document.querySelectorAll('.wb-part.ch-on').forEach(e => e.classList.remove('ch-on', 'as-part')); } catch { /* other origin */ } });
      if (!w || !r) return;
      const p = r.part && w.document.querySelector(`.board-scroll .wb-part[data-id="${CSS.escape(r.part)}"]`); if (p && !p.classList.contains('as-part')) p.classList.add('ch-on', 'as-part');
      const c = w.document.querySelector(`#why [data-k="${CSS.escape(r.id)}"]`); if (c && c.getAttribute('aria-pressed') !== 'true') c.click();
      const t = p || c; if (t) { const b = t.getBoundingClientRect(); if (b.top < 60 || b.bottom > w.innerHeight - 40) w.scrollTo({ top: w.scrollY + b.top - w.innerHeight * 0.3 }); }
    }
    // Practise: after the explanation the trainee changes this symbol on the circuit; a press of the part's own control
    // (lever, button, reset) is demonstrated first if asked. A wrong change or a new mistake is reviewed at once:
    // what they did, why it is not the task, and the right place glows again.
    const ctlOf = (w, r) => (w && r && r.part ? w.document.querySelector(`.board-scroll .wb-part[data-id="${CSS.escape(r.part)}"] [data-ctl]`) : null);
    // A part nobody operates (the supply, terminals) is practised by finding it on the board instead.
    const findable = (w, r) => { const B = w && w.wbBoard, p = r.part && B && B.parts.find(x => x.id === r.part); return !!p && /^(supply|terminal|xt)/.test(p.type); };
    const todo = (r, k, find) => { const n = k && k.dataset.ctl, s = r.sym;
      return find ? T(`أين ${s} في اللوحة؟ اضغط عليه.`, `Where is ${s} on the board? Press it.`) : n === 'lever' ? T(`حرّك ذراع ${s} (اضغط عليه في اللوحة) وراقب ماذا يتغير.`, `Move the lever of ${s} (press it on the board) and watch what changes.`)
        : n === 'reset' ? T(`اضغط زر إعادة الضبط في ${s}.`, `Press the reset button on ${s}.`)
        : n ? T(`اضغط ${s} في اللوحة وراقب ماذا يتغير.`, `Press ${s} on the board and watch what changes.`)
        : T(`اجعل قيمة ${s} تتغير عن «${r.v}». فكّر: أي زر أو قاطع قبله في الدائرة يتحكم فيه؟`, `Make ${s} change from “${r.v}”. Think: which button or breaker before it controls it?`); };
    const press = k => { const svg = k.ownerSVGElement || k.closest('svg'), o = { bubbles: true, pointerId: 1 }; k.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => (svg || k).dispatchEvent(new PointerEvent('pointerup', o)), 600); };
    // A hand on the exact place to press: shown by «👆 أين أضغط؟», after a wrong try, or by itself when the trainee
    // has done nothing for 8 s on a practice step. A part that has no control of its own points to what drives it:
    // a breaker still down first, then the start button.
    function aim(w, r) {
      if (!w || !r) return null; const k = ctlOf(w, r); if (k) return k; if (!r.part && r.el) return r.el();
      const d = w.document, part = r.part && d.querySelector(`.board-scroll .wb-part[data-id="${CSS.escape(r.part)}"]`);
      if (ex.task && ex.task.find) return part;
      const B = w.wbBoard; if (!B) return part;
      const down = B.parts.find(p => /^(mcb|mpcb)/.test(p.type) && !(p.st || {}).on && !(p.st || {}).closed && d.querySelector(`.board-scroll .wb-part[data-id="${p.id}"] [data-ctl=lever]`) && /مفصول|off/i.test((whyRows().R.find(x => x.part === p.id) || {}).v || ''));
      const go = B.parts.find(p => /^pbNO/.test(p.type));
      const t = down || go; return t ? d.querySelector(`.board-scroll .wb-part[data-id="${t.id}"] [data-ctl]`) : part;
    }
    // The hand sits on the part itself: the board's own scroll area and the page are scrolled so the part is in view and
    // clear of the assistant panel, then the hand follows the part (page scroll, board scroll, zoom) until it goes.
    function hand(w, el, say) {
      [window, ...frames()].forEach(x => { try { x.document.querySelectorAll('.ch-hand').forEach(e => { e._stop && e._stop(); e.remove(); }); } catch { /* other origin */ } });
      if (!w || !el || !el.isConnected) return false;
      try { if (w !== window && w.frameElement) w.frameElement.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } catch { /* other origin */ }
      const clip = el.closest('.board-scroll'), inView = () => { if (!clip) return true; const c = clip.getBoundingClientRect(), b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; return x > c.left && x < c.right && y > c.top && y < c.bottom; };
      if (!inView() && w.wbBoard && w.wbBoard.fit) w.wbBoard.fit(); // the board is zoomed in elsewhere: show it whole so the part is on it
      (clip && !inView() ? el : clip || el).scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      if (clip) { const c = clip.getBoundingClientRect(), b = el.getBoundingClientRect(); if (b.top < 70 || b.bottom > w.innerHeight - 20) w.scrollBy({ top: b.top - Math.max(70, (w.innerHeight - b.height) / 2), behavior: 'instant' }); void c; }
      const panel = () => { const p = box.hidden ? null : box.getBoundingClientRect(); if (!p) return null; let ox = 0, oy = 0; try { if (w !== window) { const f = w.frameElement.getBoundingClientRect(); ox = f.left; oy = f.top; } } catch { /* other origin */ } return { l: p.left - ox, r: p.right - ox, t: p.top - oy, b: p.bottom - oy }; };
      const clear = () => { const P = panel(), b0 = el.getBoundingClientRect();
      if (P && b0.right > P.l && b0.left < P.r && b0.bottom + 60 > P.t && b0.top < P.b) {
        const room = P.t - 80, want = Math.max(70, room - b0.height - 50); // the part, then the hand under it, above the panel
        // shortcut: the space added at the page's end stays for the visit (taking it away would drop the part back under the panel).
        const bd = w.document.body, short = w.scrollY + b0.top - want + w.innerHeight - w.document.documentElement.scrollHeight;
        if (room > 120 && short > 0) bd.style.paddingBottom = (parseFloat(w.getComputedStyle(bd).paddingBottom) || 0) + short + 'px';
        if (room > 120) w.scrollBy({ top: b0.top - want, behavior: 'instant' });
      } };
      clear();
      const covered = () => { const b = el.getBoundingClientRect(), t = w.document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!t && !(t === el || el.contains(t) || t.closest('.wb-part') === el.closest('.wb-part') || box.contains(t) || bub.contains(t)); };
      const svg = el.ownerSVGElement || el.closest('svg');
      if (clip && svg && w.wbBoard && w.wbBoard.focusOn && covered()) { // something (the zoom buttons) sits on it: bring it to the middle of the board
        const b = el.getBoundingClientRect(), m = svg.getScreenCTM(); if (m) { const p = new DOMPoint(b.left + b.width / 2, b.top + b.height / 2).matrixTransform(m.inverse()); w.wbBoard.focusOn([{ x: p.x, y: p.y }]); clear(); }
      }
      const h = w.document.createElement('div'); h.className = 'ch-hand'; h.setAttribute('aria-hidden', 'true');
      h.innerHTML = `<i>👆</i><span>${esc(say || T('اضغط هنا', 'Press here'))}</span>`; w.document.body.appendChild(h);
      const lab = h.querySelector('span');
      let live = true, raf = 0;
      const place = () => {
        if (!live) return;
        const b = el.getBoundingClientRect(), x = b.left + b.width / 2, below = b.bottom + 70 < w.innerHeight;
        h.hidden = !el.isConnected || b.width + b.height === 0;
        h.classList.toggle('up', !below); h.querySelector('i').textContent = below ? '👆' : '👇';
        const ty = below ? b.bottom : b.top - h.offsetHeight; h.style.left = x + 'px'; h.style.top = ty + 'px';
        const f = h.querySelector('i').getBoundingClientRect(), dx = x - (f.left + f.width / 2); if (Math.abs(dx) > 1) h.style.left = x + dx + 'px'; // a scrollbar on the left (RTL pages) shifts fixed boxes
        const lw = lab.offsetWidth / 2, shift = Math.min(0, w.innerWidth - 8 - (x + lw)) + Math.max(0, 8 - (x - lw)); lab.style.transform = `translateX(${shift}px)`; // keep the label on screen, the finger on the part
        raf = w.requestAnimationFrame(place);
      };
      place();
      const stop = h._stop = () => { live = false; w.cancelAnimationFrame(raf); if (el._hand !== h) return; el._hand = 0; el.classList && el.classList.remove('ch-aim'); }; // an older hand's timer leaves a newer hand's glow alone
      el.classList && el.classList.add('ch-aim'); el._hand = h; setTimeout(() => { stop(); h.remove(); }, 7000); return true;
    }
    function showWhere(auto) {
      const { w, R } = whyRows(), r = R[ex.i - 1], el = aim(w, r); if (!el) return false;
      const own = ctlOf(w, r) || (ex.task && ex.task.find);
      if (ex.task) ex.task.hinted = true;
      return hand(w, el, own ? T('اضغط هنا', 'Press here') : T(`ابدأ من هنا: هذا يتحكم في ${r.sym}`, `Start here: this controls ${r.sym}`)) && (auto || true);
    }
    function exTry(keep) {
      const { R } = whyRows(), r = R[ex.i - 1]; if (!r) return;
      ex.task = { id: r.id, find: findable(ex.w, r), at: Date.now(), from: r.v, vals: new Map(R.map(x => [x.id, x.v])), bad: new Set(issues().map(x => x.id)), miss: 0 }; ex.ph = 'apply'; if (!keep) ex.fb = null; ex.flash = null; explain();
    }
    function exCheck() { // -> true when it showed something
      const t = ex.task; if (!t) return false;
      const { R } = whyRows(), r = R.find(x => x.id === t.id); if (!r) return (ex.task = null), false;
      if (!t.hinted && Date.now() - Math.max(t.at, touched) > 8000) showWhere(true); // stuck: show where
      if (t.find) { // find it on the board
        const h = ex.hit; if (!h || h.at < t.at) return false; ex.hit = null;
        if (h.id === r.part) { ex.done.add(r.id); ex.task = null; ex.ph = 'done'; ex.fb = { id: r.id, html: `<article class="ch-ok"><b>✅ ${T(`صحيح، هذا هو ${r.sym}`, `Right, this is ${r.sym}`)}</b><p>${esc((r.mean() || [])[1] || (r.mean() || [])[0] || '')}</p></article>` }; glow(ex.w, r); explain(); return true; }
        t.miss++; ex.fb = { id: r.id, html: `<article class="ch-no"><b>✗ ${T(`هذا ${h.id} وليس ${r.sym}`, `That is ${h.id}, not ${r.sym}`)}</b><p>${t.miss > 1 ? T(`انظر إلى اسم القطعة المكتوب فوقها، وابحث عن ${r.sym}. أضأته لك بالأخضر.`, `Read the name printed above each part and look for ${r.sym}. I lit it green for you.`) : T('انظر إلى الاسم المكتوب فوق كل قطعة. حاول مرة أخرى.', 'Read the name printed above each part. Try again.')}</p></article>` };
        if (t.miss > 1) glow(ex.w, r); explain(); showWhere(); return true;
      }
      if (r.v !== t.from) { // done
        ex.done.add(r.id); ex.task = null; ex.flash = null; ex.ph = 'done';
        ex.fb = { id: r.id, html: `<article class="ch-ok"><b>✅ ${T('أحسنت، طبّقتها بنفسك!', 'Well done, you did it yourself!')}</b><p dir="ltr" class="ch-ft"><bdi>${esc(r.sym)}</bdi>: ${esc(t.from)} → <b>${esc(r.v)}</b></p>${sec(T('لماذا تغيّر؟', 'Why did it change?'), r.why())}</article>` };
        R.forEach(x => ex.vals.set(x.id, x.v)); explain(); return true;
      }
      const err = issues().find(x => !x.exercise && !x.note && !t.bad.has(x.id)), other = R.find(x => !x.quiet && x.id !== t.id && t.vals.get(x.id) !== x.v && x.part);
      if (!other) return false; // a mistake with no move of theirs is the wiring exercise itself: the wiring guide handles it
      t.miss++; R.forEach(x => t.vals.set(x.id, x.v)); if (err) t.bad.add(err.id); ex.flash = null;
      const warn = err ? `<p>⚠ ${T('وانتبه، ظهر خطأ في الدائرة', 'Also, a mistake appeared in the circuit')}: <b>${esc(err.title)}</b>. ${esc(err.hint || err.think || '')}</p>` : '';
      ex.fb = { id: t.id, html: `<article class="ch-no"><b>✗ ${T(`هذا ليس المطلوب: غيّرت ${other.sym} وليس ${r.sym}`, `That is not the task: you changed ${other.sym}, not ${r.sym}`)}</b>`
        + `<p>${esc(other.sym)}: ${esc(other.v)}. ${esc((other.why() || [])[0] || '')}</p>` + warn + `<p>${T(`ارجع إلى ${r.sym}: هو المضيء بالأخضر في اللوحة.`, `Go back to ${r.sym}: it is the one glowing green on the board.`)}</p>`
        + `<p class="muted">${T('لا بأس، الخطأ جزء من التعلم. حاول مرة أخرى.', 'That is fine, mistakes are part of learning. Try again.')}</p></article>` };
      R.forEach(x => ex.vals.set(x.id, x.v)); explain(); showWhere(); return true;
    }
    function explain(i = ex.i) {
      const { w, R } = whyRows(); ex.w = w;
      if (!R.length && performance.now() < 9000) { say(T('<p>⏳ جارٍ تحميل الدائرة…</p>', '<p>⏳ Loading the circuit…</p>'), 'explain'); return void setTimeout(() => body.dataset.mode === 'explain' && explain(i), 700); }
      if (!R.length) { glow(); return say(T('<p>📖 <span>لا أرى دائرة في هذه الصفحة الآن.</span></p><p class="muted">افتح أي محاكٍ أو مثالاً داخل درس، ثم اضغط «📖 اشرح لي الدائرة» وسأمرّ معك على كل رمز فيها: ما هو، ولماذا قيمته الآن، وكيف تُحسب.</p><p><a href="classic.html">لوحة التحكم الكلاسيكي ←</a></p>', '<p>📖 <span>I see no circuit on this page now.</span></p><p class="muted">Open any simulator or an example inside a lesson, then press “📖 Explain the circuit” and I will take you through every symbol: what it is, why it has this value now and how it is worked out.</p><p><a href="classic.html">Classic control panel ←</a></p>'), 'explain'); }
      ex.i = i = Math.max(0, Math.min(i, R.length)); R.forEach(r => ex.vals.has(r.id) || ex.vals.set(r.id, r.v));
      const f = ex.flash && R.find(r => r.id === ex.flash.id), flash = f ? `<article class="ch-here"><b>⚡ ${T('تغيّر الآن', 'Changed just now')}: <bdi dir="ltr">${esc(f.sym)}</bdi> ${esc(f.name)}</b><p dir="ltr" class="ch-ft">${esc(ex.flash.from)} → <b>${esc(f.v)}</b></p>${sec(T('لماذا؟', 'Why?'), f.why())}</article>` : '';
      const steps = R.length, chip = (n, on) => `<span class="${on ? 'on' : ''}">${n}</span>`;
      if (!i) { // step 0: the circuit as a whole, in detail, before any symbol
        glow(); const unwired = wiring().filter(x => x.kind === 'wire').length, on = R.filter(r => r.on), B = w && w.wbBoard, ty = id => { const p = B && B.parts.find(x => x.id === id); return p ? p.type : ''; };
        const ids = [...new Set(R.filter(r => r.part).map(r => r.part))], of = re => ids.filter(id => re.test(ty(id)));
        const sup = of(/^supply/), qp = of(/^(mcb3|mpcb)/), qc = of(/^mcb[12]/), km = of(/^contactor/), ol = of(/^overload/), mo = of(/^motor/), dr = of(/^drive/), no = of(/^pbNO/), nc = of(/^(pbNC|estop)/), tm = of(/^timer/), rl = of(/^relay/), hl = of(/^lamp/), sn = of(/^(sensor|prox|limit|float)/);
        const J = L => L.join(T('، ', ', ')), path = L => L.filter(Boolean).join(' ← ');
        const lead = (w && w.document.querySelector('h1 + p')) || document.querySelector('h1 + p'), idea = lead ? strip(lead.textContent) : '';
        let how = [], flow = '';
        if (ids.length) {
          const pw = path([J(sup), J(qp), km.length && J(km) + T(' (التلامسات الرئيسية)', ' (main contacts)'), J(dr), J(ol), J(mo)]), ct = path([J(qc), J(nc), J(no), J(sn), J(tm), J(rl), km.length && J(km) + T(' (الملف)', ' (coil)'), J(hl)]);
          flow = (pw ? `<p>⚡ <b>${T('مسار القدرة', 'Power path')}:</b> <bdi dir="ltr">${esc(pw).replace(/←/g, '→')}</bdi></p>` : '') + (ct && km.length ? `<p>🎛 <b>${T('مسار التحكم', 'Control path')}:</b> <bdi dir="ltr">${esc(ct).replace(/←/g, '→')}</bdi></p>` : '');
          if (sup.length) how.push(T(`${J(sup)} يعطي التغذية للوحة كلها.`, `${J(sup)} supplies the whole panel.`));
          if (qp.length || qc.length) how.push(T(`${qp.length ? `${J(qp)} يحمي دائرة القدرة` : ''}${qp.length && qc.length ? '، و' : ''}${qc.length ? `${J(qc)} يحمي دائرة التحكم` : ''}. ارفعها أولاً لتصل الكهرباء.`, `${qp.length ? `${J(qp)} protects the power circuit` : ''}${qp.length && qc.length ? ', and ' : ''}${qc.length ? `${J(qc)} protects the control circuit` : ''}. Raise them first so power can pass.`));
          if (no.length && km.length) how.push(T(`عند ضغط ${J(no)} (تشغيل) يصل التيار إلى ملف ${J(km)}.`, `Pressing ${J(no)} (start) sends current to the coil of ${J(km)}.`));
          if (tm.length) how.push(T(`${J(tm)} مؤقت: يغيّر تلامسه بعد الزمن المضبوط.`, `${J(tm)} is a timer: it changes its contact after the set time.`));
          if (km.length && (mo.length || dr.length)) how.push(T(`${J(km)} يسحب: تلامساته الرئيسية تغلق فيصل الجهد إلى ${J(mo.length ? mo : dr)}، وتلامسه المساعد يمسك الدائرة فيبقى يعمل بعد ترك الزر.`, `${J(km)} pulls in: its main contacts close and power reaches ${J(mo.length ? mo : dr)}; its auxiliary contact holds the circuit so it keeps running after the button is released.`));
          if (hl.length) how.push(T(`${J(hl)} لمبات تبيّن حالة الدائرة.`, `${J(hl)} are lamps that show the state of the circuit.`));
          if (nc.length && km.length) how.push(T(`${J(nc)} (إيقاف) يقطع التيار عن الملف فيرجع ${J(km)} ويتوقف كل شيء.`, `${J(nc)} (stop) cuts the coil current, so ${J(km)} drops out and everything stops.`));
          if (ol.length) how.push(T(`${J(ol)} يراقب تيار المحرك: إذا زاد عن الضبط يفصل دائرة التحكم ويحمي المحرك من الاحتراق.`, `${J(ol)} watches the motor current: above its setting it opens the control circuit and saves the motor from burning.`));
        } else {
          const grp = (re, ar, en) => { const L = R.filter(r => re.test(r.sym)); return L.length ? `<p><b>${T(ar, en)}:</b> ${L.map(r => `<bdi dir="ltr">${esc(r.sym)}</bdi> ${esc(String(r.name).replace(/^%\S+\s*/, ''))}`).join(T('، ', ', '))}</p>` : ''; };
          flow = grp(/^%?I/, 'المداخل', 'Inputs') + grp(/^%?Q/, 'المخارج', 'Outputs') + grp(/^%?[MTC]\d/, 'الذاكرة والمؤقتات', 'Memory and timers');
          if (flow) how = [T('الـ PLC يقرأ المداخل أولاً، ثم ينفّذ أسطر البرنامج من الأعلى إلى الأسفل، ثم يكتب النتيجة على المخارج، ويعيد ذلك عشرات المرات في الثانية.', 'The PLC reads the inputs first, then runs the rungs from top to bottom, then writes the result to the outputs, many times a second.'), T('غيّر مدخلاً وراقب أي مخرج يتغير ولماذا.', 'Change an input and watch which output changes and why.')];
        }
        return say(flash + `<div class="ch-steps">${chip(T('① فكرة الدائرة', '① The idea'), 1)}${chip(T('② كل رمز: شرح ثم تطبيق', '② Each symbol: explain, then do'))}${chip(T('③ جرّب الدائرة كاملة', '③ Run it all'))}</div>
          <b class="ch-t">📖 ${T('فكرة الدائرة', 'What this circuit does')}</b>${idea ? `<p>${esc(idea)}</p>` : ''}${flow}
          ${how.length ? `<h4 class="ch-h">${T('كيف تعمل؟ خطوة خطوة', 'How it works, step by step')}</h4><ol class="ch-3">${how.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
          <h4 class="ch-h">${T('ما فيها الآن', 'What it holds now')}</h4><p class="ch-sum">${R.map(r => `<span class="${r.on ? 'on' : ''}"><bdi dir="ltr">${esc(r.sym)}</bdi> ${esc(r.v)}</span>`).join('')}</p>
          <p>${on.length ? T(`يعمل الآن: ${on.map(r => r.sym).join('، ')}.`, `Working now: ${on.map(r => r.sym).join(', ')}.`) : T('لا شيء يعمل الآن.', 'Nothing is working now.')}</p>
          <p class="muted">${T(`بعدها نأخذ الرموز واحداً واحداً (${steps}): أشرح لك الرمز بالتفصيل، ثم تطبّقه بيدك على الدائرة وأتأكد منه، ثم ننتقل إلى التالي.`, `Then we take the symbols one by one (${steps}): I explain each in detail, you do it yourself on the circuit and I check it, then we move on.`)}</p>
          ${unwired ? `<p class="ch-stage-go">🔌 ${T(`الدائرة غير موصولة بعد (${unwired} سلك). نوصلها معاً خطوة خطوة: <b>دائرة القدرة أولاً</b> ثم <b>دائرة التحكم</b>، وأشرح لك كل مرحلة. بعدها نجرّب كل رمز بيدك.`, `The circuit is not wired yet (${unwired} wires). We wire it together step by step: <b>the power circuit first</b>, then <b>the control circuit</b>, and I explain each stage. Then you try each symbol yourself.`)}</p>` : ''}
          <p class="ch-nav">${unwired ? `<button type="button" class="btn sm pri" data-ch="ex-wire">${T('🔌 ابدأ توصيل دائرة القدرة ←', '🔌 Start wiring the power circuit →')}</button><button type="button" class="btn sm" data-ch="ex+">${T('تخطَّ إلى الرموز', 'Skip to the symbols')}</button>` : `<button type="button" class="btn sm pri" data-ch="ex+">${T('ابدأ الخطوة 1 ←', 'Start step 1 →')}</button>`}</p>`, 'explain');
      }
      // steps 1..N: explain the symbol, then the trainee applies it (shown first if they ask), then the next one
      const r = R[i - 1];
      if (ex.task && ex.task.id !== r.id) ex.task = null;
      if (ex.task && ex.task.find && ex.task.miss < 2) glow(); else glow(w, r);
      const ph = ex.ph || 'learn', k = ctlOf(w, r), fb = ex.fb && ex.fb.id === r.id ? ex.fb.html : '';
      const head = `<div class="ch-steps">${chip(T(`الخطوة ${i} من ${steps}`, `Step ${i} of ${steps}`), 1)}${chip(T('① الشرح', '① Explain'), ph === 'learn')}${chip(T('② التطبيق', '② Do it'), ph === 'apply')}${chip(T('③ التالي', '③ Next'), ph === 'done')}</div>${ex.done.size ? `<small class="muted">🎓 ${T('طبّقت بنفسك', 'Done yourself')}: ${ex.done.size}</small>` : ''}<b class="ch-t"><bdi dir="ltr">${esc(r.sym)}</bdi> · ${esc(r.name)} = <bdi dir="ltr">${esc(r.v)}</bdi></b>`;
      const back = `<button type="button" class="btn sm" data-ch="ex-">${T('→ السابق', '← Back')}</button>`, last = i === steps;
      const next = `<button type="button" class="btn sm pri" data-ch="ex+">${last ? T('🎉 أنهِ الشرح', '🎉 Finish') : T(`الخطوة ${i + 1} ←`, `Step ${i + 1} →`)}</button>`;
      if (ph === 'learn' && ex.pointed !== r.id) { ex.pointed = r.id; const bw = boardWin(), dr = !r.part && r.n != null && bw && bw.wbBoard.parts.find(p => /^drive/.test(p.type)), re = !r.part && r.el && r.el(), pe = r.part ? ptEl(w, r.part) : re || (dr ? ptEl(bw, dr.id) : w.document.querySelector(`#why [data-k="${CSS.escape(r.id)}"]`)); if (pe) setTimeout(() => hand(dr && !re ? bw : w, pe, r.part ? T(`هذا ${r.sym}`, `This is ${r.sym}`) : re ? T(`${r.sym} هنا`, `${r.sym} is here`) : dr ? T(`${r.sym} تقرأه على شاشة ${dr.id}`, `Read ${r.sym} on the ${dr.id} display`) : T(`قيمة ${r.sym} هنا`, `${r.sym} is shown here`)), 250); }
      if (ph === 'learn') return say(fb + flash + head + sec(T('ما معناه؟', 'What does it mean?'), r.mean()) + sec(T('لماذا قيمته الآن؟', 'Why this value now?'), r.why()) + sec(T('على أي أساس؟', 'What is it based on?'), r.calc ? r.calc() : [])
        + `<p class="ch-nav">${back}<button type="button" class="btn sm pri" data-ch="ex-try">${T('✋ فهمت، لنطبّق ←', '✋ Got it, let me do it →')}</button></p>`, 'explain');
      if (ph === 'apply') return say(fb + flash + head + `<article class="ch-try"><b>✋ ${T('دورك', 'Your turn')}: ${esc(todo(r, k, ex.task && ex.task.find))}</b><p class="muted">${T('أراقبك الآن. نفّذها في الدائرة وسأتأكد منها.', 'I am watching. Do it on the circuit and I will check it.')}</p>${ex.task && ex.task.miss > 1 ? `<p>💡 ${esc(r.why()[0] || '')}</p>` : ''}</article>`
        + `<p class="ch-nav">${k ? `<button type="button" class="btn sm" data-ch="ex-demo">${T('▶ شاهدني أطبّق أولاً', '▶ Show me first')}</button>` : ''}<button type="button" class="btn sm pri" data-ch="ex-where">${T('👆 أين أضغط؟', '👆 Where do I press?')}</button><button type="button" class="btn sm" data-ch="ex-learn">${T('📖 أعد الشرح', '📖 Explain again')}</button><button type="button" class="linkish" data-ch="ex-skip">${T('تخطَّ التطبيق', 'Skip this')}</button></p>`, 'explain');
      say(fb + flash + head + (last ? `<p>🎉 <b>${T('انتهت كل الخطوات.', 'All steps are done.')}</b> ${T(`طبّقت ${ex.done.size} من ${steps} بنفسك. الآن جرّب الدائرة كاملة: شغّل وأوقف وغيّر، وأنا أخبرك عن كل حركة: صحيحة أم خطأ، ولماذا.`, `You did ${ex.done.size} of ${steps} yourself. Now run the whole circuit: start, stop and change things, and I tell you about every move: right or wrong, and why.`)}</p>` : '')
        + `<p class="ch-nav">${back}${last ? `<button type="button" class="btn sm" data-ch="ex0">${T('🔁 من البداية', '🔁 From the start')}</button>` : next}</p>`, 'explain');
    }
    // While the explanation is open: the first value that changed is explained on top of the current step.
    function exWatch() {
      if (box.hidden || body.dataset.mode !== 'explain') return;
      if (ex.task) return exCheck();
      const { R } = whyRows(), moved = R.filter(r => !r.quiet && ex.vals.has(r.id) && ex.vals.get(r.id) !== r.v), ch = moved.find(r => r.part) || moved[0], from = ch && ex.vals.get(ch.id);
      R.forEach(r => ex.vals.set(r.id, r.v)); if (!ch) return;
      ex.flash = { id: ch.id, from }; explain();
    }

    // ---------- every move the trainee makes is noticed and judged at once (nothing passes unseen): a wire drawn or
    // removed, a part added or removed, a breaker, button or input changed, a program edit. A move that brings a new
    // mistake is wrong (said at once, with the question to think about); one that removes a mistake or completes a
    // wiring step is right; anything else is described with what it changed and why. Changes the circuit makes by itself
    // (a timer, a motor speeding up) are told apart from the trainee's own. All moves are kept in «📋 ماذا فعلت؟».
    const LOG = []; let snap = null, touched = 0;
    const boardOf = () => { for (const w of [window, ...frames()]) try { if (w.wbBoard && w.wbBoard.parts) return w.wbBoard; } catch { /* other origin */ } return null; };
    const binary = r => r.n === undefined || r.n === 0 || r.n === 1; // a state, not a measurement that drifts
    function take() {
      const B = boardOf(), { R } = whyRows(), I = issues().filter(x => !x.exercise && !x.note && !x.secret), W = wiring();
      return { wires: new Set(B ? B.wires.map(w => w.a + '~' + w.b) : []), parts: new Map(B ? B.parts.map(p => [p.id, (B.types[p.type] || {}).name || p.type]) : []),
        rows: new Map(R.filter(r => !r.quiet && binary(r)).map(r => [r.id, r])), vals: new Map(R.filter(r => !r.quiet && binary(r)).map(r => [r.id, r.v])),
        bad: new Map(I.map(x => [x.id, x])), todo: W.filter(x => x.kind !== 'done') };
    }
    function judge() {
      const now = take(); if (!snap) return void (snap = now); const was = snap; snap = now;
      const moves = [], mine = Date.now() - touched < 2500;
      for (const k of now.wires) if (!was.wires.has(k)) moves.push(T(`وصّلت سلكاً بين ${k.replace('~', ' و ')}`, `You wired ${k.replace('~', ' to ')}`));
      for (const k of was.wires) if (!now.wires.has(k)) moves.push(T(`حذفت السلك بين ${k.replace('~', ' و ')}`, `You removed the wire ${k.replace('~', ' – ')}`));
      for (const [k, n] of now.parts) if (!was.parts.has(k)) moves.push(T(`أضفت ${n} (${k})`, `You added ${n} (${k})`));
      for (const [k, n] of was.parts) if (!now.parts.has(k)) moves.push(T(`حذفت ${n} (${k})`, `You removed ${n} (${k})`));
      if (!mine) moves.length = 0; // the page built or loaded a circuit: not a move of the trainee's
      else if (moves.length > 4) { const a = [...now.wires].filter(k => !was.wires.has(k)).length, d = [...was.wires].filter(k => !now.wires.has(k)).length; moves.length = 0; moves.push(T(`غيّرت الدائرة دفعة واحدة (${a} سلك جديد، ${d} محذوف)`, `You changed the circuit at once (${a} new wires, ${d} removed)`)); }
      const ch = [...now.rows.values()].filter(r => was.vals.has(r.id) && was.vals.get(r.id) !== r.v);
      const lead = ch.find(r => r.part && /^[QSFB]/.test(r.sym)) || ch[0], then = ch.filter(r => r !== lead);
      if (lead) moves.push((mine ? T(`غيّرت ${lead.sym}`, `You changed ${lead.sym}`) : T(`تغيّر ${lead.sym} وحده`, `${lead.sym} changed by itself`)) + `: ${was.vals.get(lead.id)} ← ${lead.v}`.replace('←', T('←', '→')));
      const neu = [...now.bad.values()].filter(x => !was.bad.has(x.id)), gone = [...was.bad.values()].filter(x => !now.bad.has(x.id));
      const step = now.todo.length < was.todo.length, lost = now.todo.length > was.todo.length && moves.length;
      if (!moves.length && !neu.length && !gone.length && !step) return;
      if (!moves.length) { if (!mine) return; moves.push(T('عدّلت عملك', 'You changed your work')); } // a program edit or a setting
      const what = moves.join('، '), effect = then.length ? T(`فتغيّر بسببه: ${then.map(r => `${r.sym} = ${r.v}`).join('، ')}.`, `Because of it: ${then.map(r => `${r.sym} = ${r.v}`).join(', ')}.`) : '';
      let v;
      if (neu.length) { const x = neu[0]; neu.forEach(y => told.add(y.id)); level[x.id] = Math.max(level[x.id] || 0, 0);
        const nw = [...now.wires].find(k => !was.wires.has(k)); v = { k: 'no', t: T('✗ أخطأت', '✗ That is a mistake'), what, msg: x.title, more: x.think || x.hint || '', id: x.id, at2: nw ? nw.split('~')[0] : lead && lead.part }; }
      else if (lost) v = { k: 'warn', t: T('⚠ انتبه', '⚠ Careful'), what, msg: T(`هذا أرجع خطوة كانت تمت: ${now.todo[0].text}`, `This undid a finished step: ${now.todo[0].text}`), more: now.todo[0].why || '' };
      else if (gone.length) v = { k: 'ok', t: T('✅ أحسنت، صحّحت الخطأ', '✅ Well done, you fixed the mistake'), what, msg: gone[0].title, more: '' };
      else if (step) v = { k: 'ok', t: T('✅ صحيح', '✅ Correct'), what, msg: now.todo[0] ? T(`الخطوة التالية: ${now.todo[0].text}`, `Next step: ${now.todo[0].text}`) : T('اكتمل التوصيل.', 'The wiring is complete.'), more: '' };
      else v = { k: mine ? 'ok' : 'info', t: mine ? T('✓ رأيت ما فعلت', '✓ I saw what you did') : T('ℹ حدث في الدائرة', 'ℹ The circuit changed'), what, msg: effect, more: lead ? ((lead.why() || [])[0] || '') : '', plain: true };
      v.at = Date.now(); LOG.unshift(v); LOG.length = Math.min(LOG.length, 40); show(v);
    }
    const card = v => `<div class="ch-v ch-v-${v.k}"><b>${esc(v.t)}</b><p>${esc(v.what)}.</p>${v.msg ? `<p>${esc(v.msg)}</p>` : ''}${v.more ? `<p class="muted">🤔 ${esc(v.more)}</p>` : ''}${v.k === 'no' ? `<p><button type="button" class="btn sm" data-ch="check">${T('💡 ساعدني أصححه', '💡 Help me fix it')}</button></p>` : ''}</div>`;
    function show(v) {
      if (body.dataset.mode === 'explain' && (ex.task || v.k === 'info' || v.plain)) return; // the explanation already tells this one
      if (v.k === 'no' && v.at2) setTimeout(() => { const w = boardWin(), t = w && ptEl(w, v.at2); if (t) hand(w, t, T('هنا الخطأ', 'The mistake is here')); }, 300);
      if (!box.hidden) { act.innerHTML = card(v); linkParts(act); act.hidden = false; clearTimeout(act.t); if (v.k !== 'no') act.t = setTimeout(() => (act.hidden = true), 9000); if (v.k === 'no') body.dataset.id = v.id; return; }
      if (v.k === 'info' || guiding()) return;
      bub.innerHTML = card(v) + `<button type="button" class="linkish" data-ch="hush">${T('إخفاء', 'Hide')}</button>`; linkParts(bub); bub.hidden = false; dot.hidden = v.k !== 'no';
      clearTimeout(bub.t); bub.t = setTimeout(() => (bub.hidden = true), v.k === 'no' ? 15000 : 4000);
    }
    const logHtml = () => `<b class="ch-t">📋 ${T('ما فعلته في هذه الصفحة', 'What you did on this page')}</b>` + (LOG.length ? `<p class="muted">${T(`${LOG.filter(v => v.k === 'ok').length} صحيح · ${LOG.filter(v => v.k === 'no').length} خطأ · ${LOG.filter(v => v.k === 'warn').length} تنبيه`, `${LOG.filter(v => v.k === 'ok').length} right · ${LOG.filter(v => v.k === 'no').length} wrong · ${LOG.filter(v => v.k === 'warn').length} warnings`)}</p><ol class="ch-log">${LOG.map(v => `<li class="ch-v-${v.k}"><b>${esc(v.t)}</b> ${esc(v.what)}${v.msg ? ` — ${esc(v.msg)}` : ''} <small class="muted">${ago(v.at)}</small></li>`).join('')}</ol>` : `<p>${T('لم تفعل شيئاً في الدائرة بعد. ابدأ، وسأخبرك عن كل خطوة: صحيحة أم خطأ، ولماذا.', 'You have not done anything on the circuit yet. Start, and I will tell you about every step: right or wrong, and why.')}</p>`);
    setInterval(() => { if (!document.hidden) try { judge(); } catch { /* the page is still loading */ } }, 500);
    [window, ...frames()].forEach(w => ['pointerdown', 'keydown', 'input', 'change'].forEach(t => w.addEventListener(t, () => (touched = Date.now()), true)));
    const hit = e => { const g = e.target.closest && e.target.closest('.board-scroll .wb-part'); if (g && !e.target.closest('[data-ctl], .wb-term')) ex.hit = { id: g.dataset.id, at: Date.now() }; };
    addEventListener('pointerup', hit, true);
    setInterval(() => frames().forEach(w => { if (!w._hitAt) { w._hitAt = 1; w.addEventListener('pointerup', hit, true); } }), 2000);
    setInterval(() => frames().forEach(w => { if (!w._judgeAt) { w._judgeAt = 1; ['pointerdown', 'keydown', 'input', 'change'].forEach(t => w.addEventListener(t, () => (touched = Date.now()), true)); } }), 2000);

    // Offer: on a page with a circuit the assistant asks first whether the trainee wants it explained (once per circuit
    // per visit; a different circuit on the same page is asked about again). Yes starts «📖 اشرح لي الدائرة».
    const offered = new Set(JSON.parse(sessionStorage.getItem('coach-offer') || '[]')), born = Date.now();
    const offerHtml = `<div class="ch-v ch-offer"><b>👋 ${T('هل تريد أن أشرح لك هذه الدائرة؟', 'Do you want me to explain this circuit?')}</b><p>${T('أمرّ معك على كل رمز فيها: ما هو، ولماذا يعمل أو يتوقف، ثم تطبّقه بيدك وأصحّح لك.', 'I take you through every symbol: what it is, why it works or stops, then you try it yourself and I correct you.')}</p><p class="ch-nav"><button type="button" class="btn sm pri" data-ch="offer-yes">${T('نعم، اشرح لي', 'Yes, explain it')}</button><button type="button" class="btn sm" data-ch="offer-no">${T('لا، شكراً', 'No, thanks')}</button></p></div>`;
    let offerKey = '';
    function offer() {
      if (Date.now() - born < 5000 || guiding() || (Date.now() < introUntil && !box.hidden)) return;
      if (!box.hidden && body.dataset.mode && !['guide', 'watch', ''].includes(body.dataset.mode)) return; // busy with something the trainee asked
      const { R } = whyRows(); if (!R.length) return;
      const key = location.pathname + '|' + R.map(r => r.id).join(','); if (offered.has(key) || key === offerKey) return;
      offerKey = key; offered.add(key); sessionStorage.setItem('coach-offer', JSON.stringify([...offered].slice(-50)));
      if (!box.hidden) { act.innerHTML = offerHtml; act.hidden = false; clearTimeout(act.t); return; }
      bub.innerHTML = offerHtml; bub.hidden = false; clearTimeout(bub.t); bub.t = setTimeout(() => (bub.hidden = true), 30000);
    }
    setInterval(() => { if (!document.hidden) try { offer(); } catch { /* still loading */ } }, 2000);
    function here(q) {
      if (/(اشرح|شرح|فهمني|فهّمني|علمني|كيف|explain)[^]*(الدائر|دائرت|اللوح|البرنامج|circuit)|(كيف|ليش|لماذا)\s+(تعمل|تشتغل|يعمل|يشتغل)\s*$/i.test(q) && whyRows().R.length) return (ex.ph = 'learn'), explain(0), true;
      const i = window.coachIntent(q); if (!i) return '';
      if (i === 'tour') return guides().some(w => w.Guide.hasTour && w.Guide.tour()) && ((box.hidden = true), true);
      if (i === 'solve') return guides().some(w => w.Guide.items().length) ? teach() : watched() ? '<article><b>✅ لا أرى مشكلة في عملك الآن</b><p>شغّل الدائرة وجرّبها. إذا لم تعمل كما تتوقع فاكتب لي ما تراه، مثل: المحرك يطن ولا يدور.</p></article>' : '';
      if (i === 'dead') { const x = issues().filter(x => !x.secret)[0], s = wiring().find(s => s.kind !== 'done'), t = x ? [x.title, x.hint] : s ? [s.text, s.why] : null;
        return t ? `<article class="ch-here"><b>🔎 في دائرتك الآن: ${esc(t[0])}</b><p>${esc(t[1] || '').split('\n').join('<br>')}</p>${FILM}</article>` : ''; }
      for (const w of guides()) {
        const L = [...w.document.querySelectorAll('.wb-part')].filter(e => e.matches(i.find)).slice(0, 4); if (!L.length) continue;
        const p = L[0], info = ((w.PartInfo || {}).sheets || {})[p.dataset.type] || {}, ids = L.map(e => e.dataset.id);
        if (w.Guide.point(ids.map(x => 'part:' + x), ids.join(' و '), info.what || 'هذا مكانها في اللوحة.')) { box.hidden = true; return true; }
      }
      return '';
    }
    // One problem at a time; each press reveals one step more, so the student can stop and think.
    function check() {
      const L = issues(), x = L[0];
      if (!x && !watched()) return say(`<p>🔎 <span>لا يوجد في هذه الصفحة تصميم أفحصه.</span></p><p class="muted">افتح أحد المحاكيات وابدأ التصميم. سأراقبك وأنا مفتوح، وأشرح لك أي خطأ لحظة ظهوره:</p><ul><li><a href="builder.html">لوحة التوصيل الحر</a></li><li><a href="schematic.html">رسم المخطط</a></li><li><a href="plc.html">برمجة PLC (Ladder)</a></li><li><a href="factory.html">مصنع 3D</a></li><li><a href="vfd.html">الإنفيرتر</a></li></ul>`);
      if (!x) { // no mistake: read the wiring card (js/assist.js) and say what is still missing or what to do next
        const W = wiring(), ic = { wire: '🔌', add: '➕', do: '👆', open: '🔎', done: '🎉' }, todo = W.filter(s => s.kind !== 'done');
        return say(`<p>✅ <span>لا أرى خطأ في عملك الآن.</span></p>` + (todo.length ? `<p>🔌 <span>مساعد التوصيل: ${todo.length === 1 ? 'بقيت خطوة واحدة:' : todo.length === 2 ? 'بقيت خطوتان. التالية:' : `بقيت ${todo.length} ${todo.length <= 10 ? 'خطوات' : 'خطوة'}. التالية:`}</span></p><b class="ch-t">${ic[todo[0].kind] || '•'} ${esc(todo[0].text)}</b>${todo[0].why ? `<p class="muted">${esc(todo[0].why).split('\n').join('<br>')}</p>` : ''}${todo.length > 1 ? `<details><summary>كل الخطوات المتبقية</summary><ol>${todo.slice(1, 15).map(s => `<li>${esc(s.text)}</li>`).join('')}</ol></details>` : ''}`
          : W.some(s => s.kind === 'done') ? '<p>🎉 <span>الدائرة موصولة وتعمل.</span></p>' : '') + dirs().map(d => `<p>🔄 <span>اتجاه دوران ${esc(d.m)} من التوصيل${d.k ? ` عبر ${esc(d.k)}` : ''}: <b>${d.dir > 0 ? '↻ أمامي' : '↺ عكسي'}</b></span></p>`).join('') + `<p class="muted">أراقبك وأنا مفتوح: إذا أخطأت أثناء التصميم أشرح لك الخطأ هنا خلال ثوانٍ، دون أن تضغط شيئاً.</p>`, 'watch');
      }
      const k = level[x.id] || 0;
      say(`<small class="muted">${L.length === 1 ? 'لاحظت شيئاً واحداً:' : L.length === 2 ? 'لاحظت شيئين. نبدأ بالأول:' : `لاحظت ${L.length} ${L.length <= 10 ? 'أشياء' : 'شيئاً'}. نبدأ بالأول:`}</small>${k || !x.secret ? `<b class="ch-t">${esc(x.title)}</b>` : ''}<p>🤔 <span>${esc(x.think)}</span></p>` +
        (k > 0 ? `<p>💡 <span>${esc(x.hint)}</span></p>` : '') + (k > 1 ? `<p>🛠 <span>${esc(x.fix)}</span></p>` : '') +
        (k < 2 ? `<button type="button" class="btn sm" data-ch="more">${k ? 'اعرض الحل' : 'أعطني تلميحاً'}</button>` : '<p class="muted">نفّذ الحل بنفسك، وسأتأكد منه.</p>') + (x.secret && !x.go ? '' : FILM));
      body.dataset.id = x.id;
    }
    function ask() {
      const L = (window.COURSES || []).flatMap(c => c.lessons), here = L.find(l => l.id === params.get('id')), done = Progress.get().l, pool = (here ? [here] : L.filter(l => done[l.id]).length ? L.filter(l => done[l.id]) : L.slice(0, 5)).flatMap(l => l.quiz || []);
      if (!pool.length) return say('<p>جارٍ التحميل…</p>'), knowledge().then(() => (window.COURSES ? ask() : say('<p>تعذّر تحميل الأسئلة.</p>')));
      quiz = pool[Math.floor(Math.random() * pool.length)];
      say(`<b class="ch-t">${esc(strip(quiz.q))}</b>${quiz.a.map((a, i) => `<button type="button" class="btn sm ch-a" data-a="${i}">${esc(strip(a))}</button>`).join('')}`);
    }
    el.addEventListener('pointerover', e => { const p = e.target.closest('.ch-pt'), o = p && where(p.dataset.pt); if (o) o.t.classList.add('ch-aim'); });
    el.addEventListener('pointerout', e => { const p = e.target.closest('.ch-pt'), o = p && where(p.dataset.pt); if (o && !o.t._hand) o.t.classList.remove('ch-aim'); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.ch-pt')) e.target.click(); });
    el.addEventListener('click', async e => {
      const pt = e.target.closest('.ch-pt'); if (pt) { const o = where(pt.dataset.pt); if (o) hand(o.w, o.t, pt.dataset.pt); return; }
      const a = e.target.closest('[data-a]');
      if (a && quiz) { const ok = +a.dataset.a === quiz.c; return say(`<b class="ch-t">${esc(strip(quiz.q))}</b><p>${ok ? '✅ <span>صحيح.</span>' : `✗ <span>الصحيح:</span> <b>${esc(strip(quiz.a[quiz.c]))}</b>`}</p><p>${esc(strip(quiz.why))}</p><button type="button" class="btn sm" data-ch="quiz">سؤال آخر</button>`); }
      const m = e.target.closest('[data-ask]'); if (m) { const f = el.querySelector('form'); f.q.value = m.textContent; return f.requestSubmit(); }
      const b = e.target.closest('[data-ch]'); if (!b) return; const c = b.dataset.ch;
      if (c === 'hush') return (bub.hidden = true);
      if (c === 'offer-no') { bub.hidden = true; act.hidden = true; return; }
      if (c === 'big') { big = true; return fit(); }
      if (c === 'x') { big = false; glow(); if (body.dataset.mode === 'guide') { hushed = true; sessionStorage.setItem(hushKey, '1'); } return (box.hidden = true); }
      if (c === 'open' && !box.hidden) return (box.hidden = true);
      keepOffer(); box.hidden = false; bub.hidden = true; dot.hidden = true;
      if (c === 'open') return issues().length ? check() : body.innerHTML || say('<p>👋 <span>أنا معك في هذه الصفحة. أراقب ما تبنيه، وأساعدك تفكر في الخطأ قبل أن أعطيك الحل.</span></p><p class="muted">يعمل داخل متصفحك، ولا يرسل ما تكتبه إلى أي مكان.</p>', watched() ? 'watch' : '');
      if (c === 'check') return check();
      if (c === 'offer-yes') { bub.hidden = act.hidden = true; box.hidden = false; ex.flash = ex.fb = ex.task = null; ex.ph = 'learn'; return explain(0); }
      if (c === 'log') return say(logHtml(), 'log');
      if (c === 'explain' || c === 'ex0') { ex.flash = ex.fb = ex.task = null; ex.ph = 'learn'; return explain(0); }
      if (c === 'ex+' || c === 'ex-') { hand(); ex.flash = ex.fb = ex.task = null; ex.ph = 'learn'; if (c === 'ex+' && ex.i >= whyRows().R.length) { ex.ph = 'done'; return explain(); } return explain(ex.i + (c === 'ex+' ? 1 : -1)); }
      if (c === 'ex-try') return exTry();
      if (c === 'ex-wire') { hushed = false; sessionStorage.removeItem(hushKey); gSig = ''; gMax = 0; lastPow = null; body.dataset.mode = 'guide'; return guide(); }
      if (c === 'ex1') { ex.flash = ex.fb = ex.task = null; ex.ph = 'learn'; return explain(1); }
      if (c === 'ex-where') return void showWhere();
      if (c === 'ex-learn') { ex.task = null; ex.ph = 'learn'; return explain(); }
      if (c === 'ex-skip') { ex.task = null; ex.ph = 'done'; ex.fb = null; return explain(); }
      if (c === 'ex-demo') { const { w, R } = whyRows(), r = R[ex.i - 1], k = ctlOf(w, r); if (!k) return; ex.task = ex.fb = null; press(k);
        return setTimeout(() => { exWatch(); ex.fb = { id: r.id, html: `<article class="ch-here"><b>▶ ${T('هكذا تُطبَّق', 'This is how it is done')}</b><p>${T('شاهدت ماذا تغيّر؟ الآن دورك: طبّقها بيدك.', 'Did you see what changed? Now it is your turn: do it with your own hand.')}</p></article>` }; exTry(true); }, 1400); }
      if (c === 'teach') return teach() || say('<p>افتح أحد المحاكيات أو درساً، وسأعلّمك عليه خطوة بخطوة.</p><p><a href="builder.html">لوحة التوصيل ←</a></p>');
      if (c === 'more') { level[body.dataset.id] = (level[body.dataset.id] || 0) + 1; return check(); }
      if (c === 'quiz') return ask();
      if (c === 'me') { say('<p>جارٍ التحميل…</p>'); await knowledge(); return say(me()); }
      if (c === 'next') {
        const s = nextStep(), r = !s && window.COURSES && Progress.resume();
        if (s) return say(`<b class="ch-t">${esc(s.text)}</b><p>${esc(s.why || '')}</p>${FILM}`);
        const on = document.querySelector('#steps button.on'), n = on && on.nextElementSibling;
        say(n ? `<p>${'أنهِ هذه الخطوة ثم انتقل إلى:'} <b>${esc(n.lastChild.textContent)}</b></p>` : r && r.lesson ? `<p><span>درسك التالي</span>: <b>${esc(r.lesson.title)}</b></p><a href="lesson.html?id=${encodeURIComponent(r.lesson.id)}&step=${r.step | 0}">افتح الدرس ←</a>` : '<p>اختر درساً من المسار، أو جرّب أحد المحاكيات.</p><a href="courses.html">المسار ←</a>');
      }
    });
    el.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const q = e.target.q.value.trim(); if (!q) return; const h = here(q); if (h === true) return e.target.reset(); say('<p>جارٍ البحث…</p>');
      const K = await knowledge(), t = window.CoachData && CoachData.talk(q); e.target.reset();
      if (ME.test(q)) return say(`<small class="muted">❓ ${esc(q)}</small>` + me());
      if (t) return say(`<small class="muted">❓ ${esc(q)}</small><article><b>${esc(t[0])}</b><p>${esc(t[1])}</p></article>`);
      const R = answers(K, q), sum = window.CoachData && CoachData.calc(q), maybe = R.length || sum ? [] : search(K, q, 3, 0.8, 0.3);
      if (h && !R.length && !sum) return say(`<small class="muted">❓ ${esc(q)}</small>` + h);
      const local = (h || '') + (sum ? `<article><b>🧮 ${esc(sum[0])}</b><ul>${sum[1].map(x => `<li>${esc(x)}</li>`).join('')}</ul><a href="tools.html">الحاسبات ←</a></article>` : '') + (R.map(d => show(d, q)).join('') || (sum ? '' : `<p>لم أجد جواباً مؤكداً في مادة الموقع، ولن أخمّن.</p>${maybe.length ? '<p>ربما تقصد:</p>' + maybe.map(d => `<button type="button" class="btn sm ch-a" data-ask>${esc(strip(d.title))}</button>`).join('') : ''}<p class="muted">جرّب كلمات أخرى مثل اسم القطعة أو العَرَض.</p><a href="contact.html">اسأل المدرب ←</a>`));
      say(`<small class="muted">❓ ${esc(q)}</small>` + local);
    };
    ['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => (idle = Date.now()), true));
    // Watching: a mistake that stays 8 s is mentioned once, without giving it away; when it disappears the student is told so.
    setInterval(() => {
      if (document.hidden) return;
      const L = issues(), now = Date.now(), ids = new Set(L.map(x => x.id));
      for (const x of L) { first[x.id] ||= now; was.set(x.id, x); if (now - first[x.id] > 8000 && !told.has(x.id)) { told.add(x.id); dot.hidden = !box.hidden; bubble('لاحظت شيئاً يحتاج انتباهك. نفكر فيه معاً؟', 'فكّر معي'); } }
      for (const [id, x] of was) if (!ids.has(id)) { was.delete(id); const seen = told.has(id); delete first[id]; told.delete(id); if (!L.length) dot.hidden = true;
        if (seen && !x.exercise && !x.note) { if (box.hidden) bubble('👏 أحسنت، اختفى الخطأ: ' + x.title); else if (body.dataset.id === id) say(`<p>👏 <span>أحسنت، اختفى الخطأ:</span> <b>${esc(x.title)}</b></p><p class="muted">ما زلت أراقب.</p>`, 'watch'); } }
      guide(); exWatch();
      // the panel is open and waiting: a mistake that stays 3 s is explained right away
      if (!box.hidden && body.dataset.mode === 'watch') { const y = L.find(x => !x.exercise && now - first[x.id] > 3000); if (y) { told.add(y.id); dot.hidden = true; check(); } }
      if (frames().length && frames().some(w => w._coachAt === undefined)) frames().forEach(w => { if (w._coachAt === undefined) { w._coachAt = 1; ['pointerdown', 'keydown'].forEach(t => w.addEventListener(t, () => (idle = Date.now()), true)); } });
      if (!nudged && now - idle > 120000 && (frames().length || (window.COACH || []).length)) { nudged = true; bubble('هل توقفت عند نقطة صعبة؟ أستطيع مساعدتك.', 'ساعدني'); }
    }, 2000);
  }
  if (typeof params !== 'undefined' && typeof Progress !== 'undefined') start();
})();
