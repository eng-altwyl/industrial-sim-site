/* Factory jobs for the inverter simulator (vfd.html): a job sheet in plain words, checked against the trainee's
   parameters on any of the 10 brands of js/drives.js. Pure: check() and solve() take the brand profile and the values.
   need: cmd 'term'|'key', ref 'ai'|'key'|'preset' (preset = speed from the preset input S3), fmax/acc/dec/preset in
   Hz or s, mcur 'IN' (the motor nameplate current), dir 'fwd' (reverse locked) | 'both'.
   run: what the trainee must then do: dir 1 | -1 | 0 (both, one after the other), minHz, secs. */
(function () {
  const ROLE = { cmd: 'مصدر أمر التشغيل', ref: 'مصدر السرعة', fmax: 'أقصى تردد', acc: 'زمن التسارع', dec: 'زمن التباطؤ', mcur: 'تيار المحرك', preset: 'السرعة المسبقة', dir: 'منع العكس' };
  const WHY = {
    cmd: 'المشغل في المصنع يشغّل من مفتاح على باب اللوحة أو من الـ PLC، لا من شاشة الإنفيرتر داخل اللوحة.',
    ref: 'السرعة يضبطها المشغل من المقبض على الباب حسب الإنتاج، فمصدرها الطرف التناظري.',
    fmax: 'أقصى تردد يحمي الآلة: فوق هذا الحد تنكسر العبوات أو يرتفع ضغط الأنابيب أو تتجاوز الآلة سرعتها الآمنة.',
    acc: 'زمن التسارع يحدد نعومة البدء: قصير جداً يعطي تيار زائد وصدمة، وطويل جداً يبطئ الإنتاج.',
    dec: 'زمن التباطؤ: قصير جداً مع حمل ثقيل يرفع جهد DC فيظهر عطل جهد زائد.',
    mcur: 'تيار المحرك من لوحته (8A) هو أساس الحماية الحرارية: أقل منه يفصل بلا سبب، وأعلى منه يترك المحرك يحترق.',
    preset: 'السرعة المسبقة هي السرعة التي يعطيها المفتاح S3 دون مقبض.',
    dir: 'آلة باتجاه واحد (سير، مضخة، مروحة) يُقفل فيها العكس حتى لا يدور المحرك بالعكس بخطأ تشغيل.',
  };
  const MISSIONS = [
    { id: 'conveyor', title: 'سير خط التعبئة', icon: '📦', load: 0.6, J: 3,
      story: 'سير ينقل عبوات الماء إلى آلة التغليف. المشغل يشغّله من المفتاح S1 ويضبط سرعته من المقبض R1. العبوات تسقط إذا بدأ السير فجأة.',
      need: { cmd: 'term', ref: 'ai', fmax: 50, acc: 6, dec: 4, mcur: 'IN', dir: 'fwd' }, run: { dir: 1, minHz: 30, secs: 8 },
      why: { acc: 'العبوات تقف على السير بلا تثبيت: تسارع أسرع من 6 ثوانٍ يسقطها.' } },
    { id: 'pump', title: 'مضخة الخزان العلوي', icon: '💧', load: 0.7, J: 3,
      story: 'مضخة ترفع الماء إلى خزان المبنى. الأنابيب قديمة، فالضغط يجب ألا يتجاوز ما تعطيه 45Hz، والبدء والإيقاف بطيئان لمنع المطرقة المائية.',
      need: { cmd: 'term', ref: 'ai', fmax: 45, acc: 10, dec: 10, mcur: 'IN', dir: 'fwd' }, run: { dir: 1, minHz: 25, secs: 8 },
      why: { fmax: 'فوق 45Hz يرتفع ضغط المضخة على الأنابيب القديمة فتتسرب.', dec: 'الإيقاف السريع يغلق عمود الماء فجأة فتحدث مطرقة مائية تهز الأنابيب.' } },
    { id: 'fan', title: 'مروحة شفط غرفة الدهان', icon: '🌀', load: 0.5, J: 9,
      story: 'مروحة كبيرة ثقيلة تعمل بسرعة ثابتة 35Hz من المفتاح S3 (سرعة مسبقة) بعد أمر التشغيل من S1. قصورها الذاتي كبير، فتحتاج تسارعاً 30 ثانية وتباطؤاً 25 ثانية.',
      need: { cmd: 'term', ref: 'preset', preset: 35, fmax: 50, acc: 30, dec: 25, mcur: 'IN', dir: 'fwd' }, run: { dir: 1, minHz: 30, secs: 10, preset: true },
      why: { acc: 'المروحة ثقيلة جداً: إذا أسرعت في تشغيلها يسحب المحرك تياراً كبيراً فيسخن ويفصل الإنفيرتر بعطل حمل زائد.', dec: 'المروحة الثقيلة تستمر بالدوران وتعيد الطاقة إلى الإنفيرتر: تباطؤ قصير = عطل جهد زائد.' } },
    { id: 'mixer', title: 'خلاط بعكس الاتجاه', icon: '🥣', load: 0.6, J: 2,
      story: 'خلاط يقلّب الخليط أماماً من S1 ثم عكساً من S2 لينظف الشفرات. السرعة من R1، والتسارع والتباطؤ 4 ثوانٍ لأن الحمل خفيف.',
      need: { cmd: 'term', ref: 'ai', fmax: 50, acc: 4, dec: 4, mcur: 'IN', dir: 'both' }, run: { dir: 0, minHz: 20, secs: 4 },
      why: { dir: 'الخلاط يحتاج الاتجاهين، فإذا قُفل العكس لن يستجيب لأمر S2.' } },
    { id: 'test', title: 'تجربة محرك بعد الصيانة', icon: '🔧', load: 0.2, J: 2,
      story: 'محرك عاد من إعادة اللف. الفني يجربه من شاشة الإنفيرتر نفسها بسرعة منخفضة قبل ربطه بالآلة، بتسارع وتباطؤ 8 ثوانٍ، ويريد أن يجرب الاتجاهين.',
      need: { cmd: 'key', ref: 'key', fmax: 50, acc: 8, dec: 8, mcur: 'IN', dir: 'both' }, run: { dir: 1, minHz: 20, secs: 5 } },
  ];
  const near = (a, b) => Math.abs(+a - +b) <= Math.max(0.5, Math.abs(b) * 0.1);
  // The parameter that decides a role: brands with one 'mode' parameter (Mitsubishi Pr.79) set command and speed together.
  const paramFor = (D, role) => D.params.find(p => p.role === role) || (/^(cmd|ref)$/.test(role) ? D.params.find(p => p.role === 'mode') : null);
  const meaningOf = (p, v) => (p.opts.find(o => o[0] === v) || p.opts[0])[1];
  const wantOpt = (p, role, want) => p.opts.find(o => o[1] === (p.role === 'mode' ? (want === 'ai' ? 'term' : want) : want));
  const MEAN = { key: 'لوحة المفاتيح', term: 'الأطراف', ai: 'المقاومة AI', fwd: 'أمامي فقط', both: 'الاتجاهين' };
  const shown = (p, v) => { if (!p.opts) return String(v); const o = p.opts.find(x => x[0] === v) || p.opts[0]; return `${v} = ${p.role === 'mode' && o[1] === 'term' ? 'الأطراف والمقاومة' : MEAN[o[1]] || o[2]}`; };
  const want = (m, role, IN) => (m.need[role] === 'IN' ? IN : m.need[role]);

  function check(m, D, val, IN) {
    const out = [], seen = new Set();
    for (const role of ['cmd', 'ref', 'fmax', 'acc', 'dec', 'mcur', 'preset', 'dir']) {
      if (m.need[role] === undefined || (role === 'ref' && m.need.ref === 'preset')) continue;
      const p = paramFor(D, role); if (!p || seen.has(p.code)) continue;
      const w = want(m, role, IN), now = val[p.code];
      let ok, target;
      if (p.opts) { const o = wantOpt(p, role, w); if (!o) continue; target = o[0]; ok = meaningOf(p, now) === o[1]; }
      else { target = w; ok = near(now, w); }
      if (ok) continue;
      seen.add(p.code);
      const name = p.role === 'mode' ? 'وضع التشغيل (الأمر والسرعة معاً)' : ROLE[role];
      out.push({ id: 'job-' + m.id + '-' + p.code, role, code: p.code, want: target,
        title: `${p.code} (${name}) = ${shown(p, now)} والمطلوب ${shown(p, target)}`,
        think: `ورقة المهمة «${m.title}» تحدد ${ROLE[role]}. ما القيمة التي تطابقها في ${D.brand}؟`,
        hint: (m.why && m.why[role]) || WHY[role],
        fix: `اضغط ${D.keys.prg} واختر ${p.code}، ثم ${D.keys.ent} واضبطه على ${shown(p, target)}، ثم ${D.keys.ent} للحفظ.` });
    }
    return out;
  }
  function solve(m, D, IN) {
    const val = Object.fromEntries(D.params.map(p => [p.code, p.def]));
    for (let i = 0; i < 3; i++) check(m, D, val, IN).forEach(x => (val[x.code] = x.want)); // a mode parameter covers two roles
    return val;
  }
  const api = { MISSIONS, check, solve, ROLE, paramFor };
  if (typeof window !== 'undefined') window.VFDJobs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
