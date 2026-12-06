/* Common mistakes in a Ladder program, for the assistant (js/coach.js). ladderIssues(program) -> [{ id, title, think, hint, fix }] */
(function () {
  window.ladderIssues = function (prog) {
    const out = [], add = (id, title, think, hint, fix) => out.push({ id, title, think, hint, fix });
    const reads = new Set(prog.flatMap(r => r.cols.flat().map(e => e.addr))), by = t => prog.map((r, i) => [r.out, i + 1]).filter(([o]) => o && t.includes(o.type));
    const driven = new Set(prog.map(r => r.out && r.out.addr).filter(Boolean)), coils = {};
    prog.forEach((r, i) => {
      const n = i + 1, o = r.out, els = r.cols.flat();
      if (!o && els.length) add('noout' + n, `السطر ${n} بلا مخرج`, 'إلى أين تذهب نتيجة هذا السطر؟', 'كل سطر ينتهي بمخرج على الطرف الآخر.', `أضف ( ) أو مؤقتاً في نهاية السطر ${n}.`);
      if (!o) return;
      if (o.type === 'coil') (coils[o.addr] ||= []).push(n);
      if (/^I/.test(o.addr) && o.type !== 'reset') add('in' + n, `السطر ${n} يكتب على مدخل ${o.addr}`, 'من يتحكم في المدخل: البرنامج أم الحساس الموصول به؟', 'المداخل I تُقرأ فقط.', `استخدم مخرجاً Q أو ذاكرة M بدل ${o.addr}.`);
      if (/^(ton|tof|tp|tonr|ctu|ctd)$/.test(o.type) && !(+o.preset > 0)) add('pre' + n, `${o.addr} قيمته صفر`, 'كم ثانية أو كم قطعة تريد أن ينتظر؟', 'المؤقت أو العداد بقيمة صفر ينتهي فوراً.', `اكتب القيمة في خانة الزمن/العدد ثم ضع ${o.addr} من جديد.`);
      if (o.type === 'coil' && r.cols.length === 1 && r.cols[0].length > 1 && r.cols[0].some(e => e.type === 'no' && e.addr === o.addr)) add('stop' + n, `${o.addr} لا يتوقف بعد تشغيله`, `بعد أن يمسك ${o.addr} نفسه، ما الذي يقطع السطر ${n}؟`, 'الإمساك الذاتي يحتاج تلامس إيقاف على التوالي معه.', `أضف تلامس الإيقاف في عمود جديد بالسطر ${n}.`);
    });
    for (const a in coils) if (coils[a].length > 1) add('dup' + a, `${a} مكتوب في أكثر من سطر (${coils[a].join('، ')})`, 'إذا قال سطر «شغّل» وقال سطر بعده «أطفئ»، أيهما يفوز؟', 'البرنامج ينفَّذ من الأعلى إلى الأسفل، وآخر سطر هو الذي يبقى.', `اجمع الشروط على التوازي في سطر واحد للمخرج ${a}.`);
    reads.forEach(a => { if (/^[QMTC]/.test(a) && !driven.has(a)) add('dead' + a, `لا يوجد سطر يشغّل ${a}`, `تستخدم ${a} كشرط. من أين يأتي؟`, 'شرط لا يشغّله أي سطر يبقى صفراً دائماً.', `أضف سطراً مخرجه ${a}، أو غيّر العنوان إلى الصحيح.`); });
    const set = by(['set']), reset = by(['reset']);
    set.forEach(([o]) => { if (!reset.some(([r]) => r.addr === o.addr)) add('sr' + o.addr, `${o.addr} له SET بلا RESET`, `كيف سيتوقف ${o.addr}؟`, 'SET يحفظ الحالة حتى يأتي RESET.', `أضف سطراً فيه (R) للعنوان ${o.addr} بشرط الإيقاف.`); });
    by(['ctu', 'tonr']).forEach(([o]) => { if (reads.has(o.addr) && !reset.some(([r]) => r.addr === o.addr)) add('cr' + o.addr, `${o.addr} لا يُصفَّر`, `بعد أن يصل ${o.addr} إلى قيمته، كيف تبدأ دورة جديدة؟`, 'العداد والمؤقت التراكمي يحفظان القيمة.', `أضف (R) للعنوان ${o.addr}.`); });
    const isT = a => /^(T|KT|C)\d/.test(a || ''), TT = ['ton', 'tof', 'tp', 'tonr', 'ctu', 'ctd'], made = {};
    prog.forEach((r, i) => {
      const n = i + 1, o = r.out, els = r.cols.flat();
      els.filter(e => /^(gt|lt|eq)$/.test(e.type)).forEach(e => { if (!isT(e.addr)) add('cmp' + n, `المقارنة في السطر ${n} على ${e.addr}`, 'المقارنة تقرأ قيمة عدّاد أو مؤقت. ما القيمة التي يحملها هذا العنوان؟', 'المقارنة > < = تعمل على العناوين T و C فقط، أما I و Q و M فهي 0 أو 1.', `غيّر العنوان في المقارنة إلى المؤقت أو العداد الذي تريد قياسه.`); else if (!isFinite(+e.k) || e.k === '' || e.k == null) add('cmpk' + n, `المقارنة في السطر ${n} بلا قيمة`, 'بأي رقم تقارن القيمة الحالية؟', 'المقارنة تحتاج رقماً ثابتاً في خانتها.', 'اكتب الرقم في خانة المقارنة.'); });
      if (!o || !o.addr) return;
      if (o.type === 'coil' && els.some(e => e.type === 'nc' && e.addr === o.addr)) add('osc' + n, `${o.addr} يطفئ نفسه في السطر ${n}`, `عندما يعمل ${o.addr}، ماذا يفعل تلامسه المغلق في نفس السطر؟`, 'تلامس مغلق من نفس المخرج يقطع السطر فور تشغيله، فيرتجف المخرج بين 0 و 1 في كل دورة.', `احذف تلامس ${o.addr} المغلق من السطر ${n}، واستخدم زر إيقاف أو مؤقتاً لإطفائه.`);
      if (o.type === 'coil' && isT(o.addr)) add('tc' + n, `${o.addr} موضوع كملف عادي`, `هل تريد أن يعدّ ${o.addr} زمناً أو قطعاً؟`, 'العناوين T و C للمؤقتات والعدادات، والملف ( ) لا يشغّلها.', `ضع ${o.addr} بنوع مؤقت (TON) أو عداد (CTU) مع قيمته، أو استخدم M للذاكرة.`);
      if (TT.includes(o.type) && !isT(o.addr)) add('ta' + n, `${o.type.toUpperCase()} على العنوان ${o.addr}`, 'أين يحفظ المؤقت زمنه أو العداد عدده؟', 'المؤقتات والعدادات تحتاج عنواناً خاصاً بها مثل T1 أو C1.', `غيّر العنوان في السطر ${n} إلى T أو C، ثم استخدم تلامسه لتشغيل ${o.addr}.`);
      if (TT.includes(o.type) && isT(o.addr)) (made[o.addr] ||= []).push([o.type, n]);
      if (!els.length && /^(coil|set)$/.test(o.type)) add('al' + n, `السطر ${n} بلا شروط`, `متى يعمل ${o.addr} ومتى يتوقف؟`, 'سطر بلا تلامسات موصول دائماً، فيعمل المخرج طوال تشغيل الـ PLC.', `أضف تلامس التشغيل والإيقاف قبل ${o.addr}.`);
    });
    for (const a in made) { const L = made[a], k = new Set(L.map(x => x[0])); if (L.length > 1 && !(k.size === 2 && k.has('ctu') && k.has('ctd'))) add('td' + a, `${a} معرّف في أكثر من سطر (${L.map(x => x[1]).join('، ')})`, `أي سطر يتحكم في ${a} الآن؟`, 'كل مؤقت أو عداد يُكتب مرة واحدة، وإلا مسح سطر ما بدأه سطر آخر.', `استخدم عنواناً جديداً (T2، C2…) لكل مؤقت أو عداد.`); }
    const mixed = Object.keys(coils).filter(a => set.some(([o]) => o.addr === a) || reset.some(([o]) => o.addr === a && !isT(a)));
    mixed.forEach(a => add('mx' + a, `${a} له ملف ( ) و SET/RESET معاً`, `الملف يكتب ${a} في كل دورة. ماذا يبقى من SET؟`, 'الملف العادي يمسح أثر SET و RESET في كل دورة، فلا تعمل الذاكرة.', `اختر طريقة واحدة لـ ${a}: إمساك ذاتي بملف عادي، أو SET و RESET فقط.`));
    return out;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = window.ladderIssues;
})();
