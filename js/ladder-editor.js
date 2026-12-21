/* Ladder editor UI. LadderEditor({el, groups, labels, key, examples, onExample})
   groups: [[groupLabel, [addr...]], ...]  — addresses offered in the picker. */
(function () {
  const TOOLS = [
    { id: 'no', label: '┤ ├', title: 'تلامس مفتوح NO', kind: 'contact' },
    { id: 'nc', label: '┤/├', title: 'تلامس مغلق NC', kind: 'contact' },
    { id: 'p', label: '┤P├', title: 'حافة صاعدة: يغلق لدورة مسح واحدة لحظة تحوّل الإشارة من 0 إلى 1', kind: 'contact' },
    { id: 'n', label: '┤N├', title: 'حافة هابطة: يغلق لدورة مسح واحدة لحظة تحوّل الإشارة من 1 إلى 0', kind: 'contact' },
    { id: 'gt', label: '[ > ]', title: 'مقارنة: قيمة المؤقت/العداد أكبر من الرقم', kind: 'contact', cmp: 1 },
    { id: 'lt', label: '[ < ]', title: 'مقارنة: قيمة المؤقت/العداد أصغر من الرقم', kind: 'contact', cmp: 1 },
    { id: 'eq', label: '[ = ]', title: 'مقارنة: قيمة المؤقت/العداد تساوي الرقم', kind: 'contact', cmp: 1 },
    { id: 'coil', label: '( )', title: 'ملف خرج', kind: 'out' },
    { id: 'set', label: '(S)', title: 'Set — تثبيت', kind: 'out' },
    { id: 'reset', label: '(R)', title: 'Reset — إلغاء', kind: 'out' },
    { id: 'ton', label: 'TON', title: 'مؤقت تأخير تشغيل (ثانية)', kind: 'out' },
    { id: 'tof', label: 'TOF', title: 'مؤقت تأخير فصل (ثانية)', kind: 'out' },
    { id: 'tp', label: 'TP', title: 'مؤقت نبضة: خرج بطول ثابت عند كل ضغطة', kind: 'out' },
    { id: 'tonr', label: 'TONR', title: 'مؤقت تراكمي: يحفظ الزمن عند انقطاع الدخل، ويُصفَّر بـ Reset', kind: 'out' },
    { id: 'ctu', label: 'CTU', title: 'عداد تصاعدي', kind: 'out' },
    { id: 'ctd', label: 'CTD', title: 'عداد تنازلي: يبدأ من القيمة ويصل إلى 0، و Reset يعيد التحميل', kind: 'out' },
    { id: 'del', label: '🗑', title: 'حذف عنصر', kind: 'del' },
  ];
  const SYM = { no: '┤ ├', nc: '┤/├', p: '┤P├', n: '┤N├', gt: '[ > ]', lt: '[ < ]', eq: '[ = ]', coil: '( )', set: '(S)', reset: '(R)', ton: 'TON', tof: 'TOF', tp: 'TP', tonr: 'TONR', ctu: 'CTU', ctd: 'CTD' };
  // The same parts named in each IEC 61131-3 language: the program is one, so it can be built from any of its views.
  const T5 = { ton: 'TON', tof: 'TOF', tp: 'TP', tonr: 'TONR', ctu: 'CTU', ctd: 'CTD' };
  const LSYM = {
    lad: SYM,
    fbd: { no: 'IN ─', nc: 'IN ─○', p: 'R_TRIG', n: 'F_TRIG', gt: 'GT >', lt: 'LT <', eq: 'EQ =', coil: '─[ = ]', set: '─[ S ]', reset: '─[ R ]', ...T5 },
    st: { no: 'x', nc: 'NOT x', p: 'R_TRIG(x)', n: 'F_TRIG(x)', gt: 'x > k', lt: 'x < k', eq: 'x = k', coil: 'y :=', set: 'IF … y:=TRUE', reset: 'IF … y:=FALSE', ...T5 },
    il: { no: 'LD / AND', nc: 'LDN / ANDN', p: 'R_TRIG', n: 'F_TRIG', gt: 'GT', lt: 'LT', eq: 'EQ', coil: 'ST', set: 'S', reset: 'R', ton: 'CAL TON', tof: 'CAL TOF', tp: 'CAL TP', tonr: 'CAL TONR', ctu: 'CAL CTU', ctd: 'CAL CTD' },
    bool: { no: 'A', nc: '¬A', p: '↑A', n: '↓A', gt: 'A > k', lt: 'A < k', eq: 'A = k', coil: 'Y =', set: 'S Y', reset: 'R Y', ...T5 },
  };
  LSYM.sfc = SYM; // SFC actions and transitions are written as Ladder; the step buttons build the steps
  // [series, parallel] joiners as each language says them
  const JOIN = { lad: ['+', '+ OR'], fbd: ['& (AND)', '≥1 (OR)'], st: ['AND', 'OR'], il: ['AND', 'OR'], bool: ['·', '+'], sfc: ['+', '+ OR'] };
  const TIMED = /^(ton|tof|tp|tonr)$/, COUNT = /^(ctu|ctd)$/, CMP = /^(gt|lt|eq)$/;
  const clone = o => JSON.parse(JSON.stringify(o));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  window.LadderEditor = function (opt) {
    const root = opt.el, labels = opt.labels || {}, ex = opt.examples || {};
    const all = opt.groups.flatMap(g => g[1]);
    const S = { tool: 'no', addr: all[0], preset: 3 };
    // Rebuild untrusted programs (localStorage / imported files) from known fields only, so nothing else reaches the DOM.
    const EL = ['no', 'nc', 'p', 'n', 'gt', 'lt', 'eq'], OUT = ['coil', 'set', 'reset', 'ton', 'tof', 'tp', 'tonr', 'ctu', 'ctd'], ADDR = /^[A-Z]{1,2}\d+(\.\d)?$/;
    const clean = p => {
      if (!Array.isArray(p)) return null;
      try {
        return p.map(r => ({
          cols: r.cols.map(c => c.map(e => { if (!EL.includes(e.type) || !ADDR.test(e.addr)) throw 0; return CMP.test(e.type) ? { type: e.type, addr: e.addr, k: +e.k || 0 } : { type: e.type, addr: e.addr }; })),
          out: r.out ? (() => { const o = r.out; if (!OUT.includes(o.type) || !ADDR.test(o.addr)) throw 0; return { type: o.type, addr: o.addr, preset: Math.max(0, +o.preset || 0) }; })() : null,
        }));
      } catch { return null; }
    };
    let prog;
    try { prog = clean(JSON.parse(localStorage.getItem(opt.key))); } catch { prog = null; }
    if (!prog) prog = clone(Object.values(ex)[0] || [{ cols: [], out: null }]);
    let refs = [];

    root.innerHTML = `<div class="flt-banner" hidden></div><div class="lad-io kit" hidden></div>
      <div class="lad-tools">
        <div class="tool-row">${TOOLS.map(t => `<button class="tool" data-t="${t.id}" title="${t.title}">${t.label}</button>`).join('')}</div>
        <div class="tool-row">
          <label>العنوان <select class="addr">${opt.groups.map(([g, a]) => `<optgroup label="${g}">${a
            .map(x => `<option value="${x}">${x}${labels[x] ? ' — ' + esc(labels[x]) : ''}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label>الزمن/العدد <input class="pre" type="number" min="0" step="0.5" value="3"></label>
        </div>
        <div class="tool-row">
          <button class="btn sm" data-x="rung">+ سطر جديد</button>
          <select class="ex"><option value="">أمثلة جاهزة…</option>${Object.keys(ex).map(k => `<option value="${k}">${k}</option>`).join('')}</select>
          <button class="btn sm" data-x="clear">مسح الكل</button>
          <button class="btn sm" data-x="export">تصدير</button>
          <button class="btn sm" data-x="import">استيراد</button>
          <input type="file" accept=".json,application/json" hidden>
        </div>
        <div class="hint">اختر أداة ثم اضغط "+" لإضافتها، أو اضغط على عنصر لاستبداله. "+ OR" يضيف تلامساً موازياً.</div>
      </div>
      <div class="lang-view" hidden></div><div class="rungs"></div>
      <div class="lad-bar">${window.PlcLang ? `<div class="tabs lang-tabs" role="tablist"><button data-v="lad" class="on">LAD · سلّمي</button><button data-v="fbd">FBD · بوابات</button><button data-v="st">ST · نصّي</button><button data-v="il">IL · تعليمات</button><button data-v="sfc">SFC · خطوات</button><button data-v="bool">جبر بولياني</button></div><button class="btn sm" data-x="print" title="البرنامج بكل اللغات وجدول العناوين، للطباعة أو الحفظ PDF">🖨 حفظ PDF</button>` : ''}${window.PlcExplain ? `<div class="lad-help"><button class="btn sm" data-p="ex" aria-pressed="false">📖 شرح الدائرة</button><button class="btn sm" data-p="flt" aria-pressed="false">🛠 أعطال ميدانية</button></div>` : ''}</div>
      <div class="ex-view" hidden></div>`;
    const q = s => root.querySelector(s);
    // The same program in the other IEC 61131-3 languages. Every view can be built in: the tools keep working and are
    // named in that language, the drawing above follows each change, and the networks below are where parts go.
    let view = 'lad';
    const LS = () => LSYM[view] || SYM;
    const relabel = () => {
      root.querySelectorAll('.tool').forEach(b => { const t = TOOLS.find(x => x.id === b.dataset.t); if (t && t.id !== 'del') b.textContent = LS()[t.id] || t.label; });
      rungsEl.className = 'rungs lang-' + view;
      const [jA, jO] = JOIN[view] || JOIN.lad; if (!hintEl.classList.contains('warn')) hintEl.textContent = `اختر أداة ثم اضغط «${jA}» لإضافتها على التوالي، أو «${jO}» على التوازي، أو اضغط على عنصر لاستبداله.`;
    };
    const langEl = q('.lang-view'), showLang = () => {
      const lad = view === 'lad';
      langEl.hidden = lad;
      if (lad) return;
      const P = window.PlcLang;
      const build = `<p class="lang-build">✏️ <b>ابنِ بهذه اللغة مباشرة:</b> اختر القطعة من الأدوات بالأعلى (أسماؤها الآن بلغة ${{ fbd: 'FBD', st: 'ST', il: 'IL', sfc: 'SFC', bool: 'الجبر البولياني' }[view]}) واختر العنوان، ثم اضغط «${JOIN[view][0]}» أو «${JOIN[view][1]}» في الشبكة تحت. الرسم هنا يتغير مع كل إضافة.</p>`;
      langEl.innerHTML = build + (view === 'fbd' ? `<p class="lang-note">نفس البرنامج كمخطط بوابات منطقية: &amp; = AND (توالي)، ≥1 = OR (توازي)، الدائرة الصغيرة = NOT (تلامس NC).</p><div class="fbd-wrap">${P.fbd(prog)}</div>`
        : view === 'st' ? `<p class="lang-note">نفس البرنامج كنص ST (IEC 61131-3)، يشبه لغات البرمجة العادية. التوالي = AND، التوازي = OR، التلامس المغلق = NOT.</p><pre class="st-code" dir="ltr"></pre>`
        : view === 'il' ? `<p class="lang-note">نفس البرنامج كقائمة تعليمات IL: LD = حمّل أول تلامس، AND = على التوالي، OR = على التوازي، N = تلامس مغلق، ST = اكتب النتيجة في المخرج، S / R = تثبيت / إلغاء.</p><pre class="st-code" dir="ltr"></pre>`
        : view === 'sfc' ? `<div class="sfc-tools"><button class="btn sm pri" data-s="step">➕ خطوة جديدة</button><button class="btn sm" data-s="act">⚡ فعل للخطوة الأخيرة</button><button class="btn sm" data-s="loop">↩ رجوع للخطوة الأولى</button>
            <small>شرط الانتقال وعنوان الفعل = العنوان المختار في الأدوات.</small></div>` + (P.sfc(prog) ? `<p class="lang-note">مخطط الخطوات SFC: كل مربع خطوة (المربع المزدوج = خطوة البداية)، والخط الأفقي القصير = شرط الانتقال للخطوة التالية، وعلى اليمين ما يعمل في هذه الخطوة.</p><div class="fbd-wrap">${P.sfc(prog)}</div>`
          : `<p class="lang-note">SFC يُستخدم للآلات التي تعمل <b>بخطوات متتالية</b> (تعبئة ← خلط ← تصريف). اختر عنوان الشرط (زر البدء مثلاً) ثم «➕ خطوة جديدة»، وكرر لكل خطوة، وأعطِ كل خطوة فعلها. يظهر المخطط من الخطوة الثانية.</p>`)
        : `<p class="lang-note">كل سطر كمعادلة: · = AND، + = OR، ¬ = NOT. هكذا تفكر في الدائرة قبل رسمها.</p><pre class="st-code" dir="ltr"></pre>`);
      const pre = langEl.querySelector('pre');
      if (pre) pre.textContent = view === 'st' ? P.st(prog) : view === 'il' ? P.il(prog) : prog.map((r, i) => `${i + 1}:  ${P.bool(r)}`).join('\n');
    };
    root.querySelector('.lang-tabs')?.addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      view = b.dataset.v; root.querySelectorAll('.lang-tabs button').forEach(x => x.classList.toggle('on', x === b)); render(); showPane(); opt.onView && opt.onView(view);
    });
    // SFC built step by step: a step is a memory bit SET when the previous step is active and its transition is true,
    // and it RESETs the previous step (the pattern js/plc-lang.js reads back as a step chain).
    langEl.addEventListener('click', e => {
      const s = e.target.closest('[data-s]')?.dataset.s; if (!s) return;
      const Ms = all.filter(a => /^M/.test(a)), used = new Set(prog.flatMap(r => [...r.cols.flat().map(x => x.addr), r.out && r.out.addr]));
      const steps = Ms.filter(a => prog.some(r => r.out && r.out.type === 'set' && r.out.addr === a)), last = steps[steps.length - 1], cond = S.addr;
      if (prog.length === 1 && !prog[0].cols.length && !prog[0].out) prog = [];
      if (s === 'step') {
        const m = Ms.find(a => !used.has(a)); if (!m) return hint('لا توجد ذاكرة M متاحة لخطوة جديدة');
        if (!last) prog.push({ cols: [[{ type: 'p', addr: cond }]], out: { type: 'set', addr: m, preset: 1 } });
        else prog.push({ cols: [[{ type: 'no', addr: last }], [{ type: 'no', addr: cond }]], out: { type: 'set', addr: m, preset: 1 } }, { cols: [[{ type: 'no', addr: m }]], out: { type: 'reset', addr: last, preset: 1 } });
        hint(`الخطوة ${m}: تبدأ ${last ? `بعد ${last} عندما يصبح ${cond} = 1` : `عند ضغط ${cond}`}.`);
      } else if (s === 'act') {
        if (!last) return hint('أضف خطوة أولاً'); if (!/^Q/.test(cond)) return hint('اختر مخرجاً Q في العنوان ليكون فعل الخطوة');
        prog.push({ cols: [[{ type: 'no', addr: last }]], out: { type: 'coil', addr: cond, preset: 1 } }); hint(`${cond} يعمل أثناء الخطوة ${last}.`);
      } else if (s === 'loop') {
        if (steps.length < 2) return hint('تحتاج خطوتين على الأقل لتغلق الدورة');
        const first = steps[0]; prog.push({ cols: [[{ type: 'no', addr: last }], [{ type: 'no', addr: cond }]], out: { type: 'set', addr: first, preset: 1 } }, { cols: [[{ type: 'no', addr: first }]], out: { type: 'reset', addr: last, preset: 1 } });
        hint(`بعد ${last} وعندما يصبح ${cond} = 1 ترجع الدورة إلى ${first}.`);
      }
      render();
    });
    // Explain the circuit (in the chosen language) and simulate field faults. The faulted program is what the page
    // simulates (editor.program), while the drawing keeps the original so the fault can be found like on site.
    const FX = window.PlcExplain, exEl = q('.ex-view'), banner = q('.flt-banner');
    let pane = '', fault = null, hiddenFault = false, faulted = null, flist = [];
    const showPane = () => {
      root.querySelectorAll('[data-p]').forEach(b => { const on = b.dataset.p === pane; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      exEl.hidden = !pane; if (!FX) return;
      if (pane === 'ex') exEl.innerHTML = FX.html(prog, labels, view);
      if (pane === 'flt') exEl.innerHTML = FX.faultsHtml(flist, fault && fault.id, hiddenFault);
      banner.hidden = !fault;
      if (fault) banner.innerHTML = `<b>⚡ ${hiddenFault ? 'عطل مجهول مفعّل: شغّل الدائرة وراقب الأعراض، ثم شخّصه' : 'عطل مفعّل: <span>' + esc(fault.title) + '</span>'}</b><button class="btn sm" data-f="fix">✓ أصلح</button>`; // title in its own node so the English view can translate it
      root.querySelectorAll('.faulty').forEach(x => x.classList.remove('faulty'));
      if (fault && !hiddenFault) fault.marks.forEach(([r, c, i]) => { const b = refs[r] && (c === 'out' ? refs[r].out : refs[r].cols[c] && refs[r].cols[c][i]); if (b) b.classList.add('faulty'); });
    };
    const setFault = (f, hide = false) => { fault = f; hiddenFault = !!f && hide; faulted = null; showPane(); };
    root.addEventListener('click', e => {
      const pb = e.target.closest('[data-p]');
      if (pb) { pane = pane === pb.dataset.p ? '' : pb.dataset.p; showPane(); if (pane) exEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      const fb = e.target.closest('[data-f]'); if (!fb) return;
      const id = fb.dataset.f;
      if (id === 'fix') return setFault(null);
      if (id === 'reveal') { hiddenFault = false; return showPane(); }
      if (id === 'mystery') return flist.length && setFault(flist[Math.floor(Math.random() * flist.length)], true);
      const f = flist.find(x => x.id === id); setFault(fault && fault.id === id ? null : f);
    });
    const rungsEl = q('.rungs'), hintEl = q('.hint'), addrEl = q('.addr'), preEl = q('.pre'), fileEl = q('input[type=file]');
    const tool = () => TOOLS.find(t => t.id === S.tool);
    let hintTimer;
    const hint = m => { hintEl.textContent = m; hintEl.classList.add('warn'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hintEl.classList.remove('warn'), 2000); };

    function pickTool(id) {
      S.tool = id;
      root.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.t === id));
      const want = COUNT.test(id) ? /^C\d/ : TIMED.test(id) ? /^K?T\d/ : CMP.test(id) ? /^(K?T|C)\d/ : null;
      if (want && !want.test(S.addr)) { const a = all.find(x => want.test(x)); if (a) { S.addr = a; addrEl.value = a; } }
    }

    const lab = a => esc(labels[a] || '');
    const elHtml = (e, r, c, i) =>
      `<button class="el" data-a="el" data-r="${r}" data-c="${c}" data-i="${i}"><span class="sym">${esc(LS()[e.type])}</span><b>${esc(e.addr)}</b><small>${CMP.test(e.type) ? SYM[e.type].replace(/[[\] ]/g, '') + ' ' + e.k : lab(e.addr)}</small></button>`;
    const outHtml = (o, r) => !o
      ? `<button class="out empty" data-a="out" data-r="${r}"><span class="sym">( ? )</span><small>خرج</small></button>`
      : `<button class="out" data-a="out" data-r="${r}"><span class="sym">${esc(LS()[o.type])}</span><b>${esc(o.addr)}</b><small>${
          TIMED.test(o.type) ? o.preset + ' s' : COUNT.test(o.type) ? 'PV ' + o.preset : lab(o.addr)}</small>${TIMED.test(o.type) || COUNT.test(o.type) ? '<i class="acc"></i>' : ''}</button>`;

    function render() {
      relabel(); const [jA, jO] = JOIN[view] || JOIN.lad;
      rungsEl.innerHTML = prog.map((r, ri) => `
        <div class="rung">
          <div class="rn">${ri + 1}</div><div class="rail"></div>
          <div class="cols">${r.cols.map((c, ci) => `<div class="col ${c.length > 1 ? 'par' : ''}">${c.map((e, ei) => elHtml(e, ri, ci, ei)).join('')}<button class="addp" data-a="addp" data-r="${ri}" data-c="${ci}" title="موازٍ (OR)">${jO}</button></div>`).join('')}
            <button class="add" data-a="add" data-r="${ri}" title="على التوالي (AND)">${jA}</button></div>
          <div class="line"></div>${outHtml(r.out, ri)}<div class="rail"></div>
          <button class="x" data-a="delr" data-r="${ri}" title="حذف السطر">✕</button>
        </div>`).join('') || '<p class="muted" style="direction:rtl">البرنامج فارغ — اضغط "+ سطر جديد".</p>';
      refs = prog.map((r, ri) => ({
        cols: r.cols.map((c, ci) => c.map((_, ei) => rungsEl.querySelector(`[data-a=el][data-r="${ri}"][data-c="${ci}"][data-i="${ei}"]`))),
        out: rungsEl.querySelector(`[data-a=out][data-r="${ri}"]`),
      }));
      localStorage.setItem(opt.key, JSON.stringify(prog));
      showLang(); // the other language's drawing follows each change
      if (FX) { flist = FX.faults(prog, labels); faulted = null; if (fault) fault = flist.find(x => x.id === fault.id) || null; showPane(); }
    }

    rungsEl.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a, r = +b.dataset.r, c = +b.dataset.c, i = +b.dataset.i, t = tool(), rg = prog[r];
      const el = () => (t.cmp ? { type: t.id, addr: S.addr, k: +S.preset || 0 } : { type: t.id, addr: S.addr });
      if (t.cmp && (a === 'add' || a === 'addp' || a === 'el') && !Ladder.isTimer(S.addr)) return hint('المقارنة تحتاج عنوان مؤقت T أو عداد C، والرقم من خانة الزمن/العدد');
      if (a === 'delr') prog.splice(r, 1);
      else if (a === 'add' || a === 'addp') {
        if (t.kind !== 'contact') return hint('اختر تلامس NO أو NC أولاً ثم اضغط +');
        if (a === 'add') rg.cols.push([el()]); else rg.cols[c].push(el());
      } else if (a === 'el') {
        if (t.kind === 'del') { rg.cols[c].splice(i, 1); if (!rg.cols[c].length) rg.cols.splice(c, 1); }
        else if (t.kind === 'contact') rg.cols[c][i] = el();
        else return hint('هذا موضع تلامس — اختر NO أو NC');
      } else if (a === 'out') {
        if (t.kind === 'del') rg.out = null;
        else if (t.kind === 'out') {
          if ((TIMED.test(t.id) || COUNT.test(t.id)) && !Ladder.isTimer(S.addr)) return hint('المؤقت يحتاج عنوان T والعداد عنوان C');
          rg.out = { type: t.id, addr: S.addr, preset: +S.preset || 1 };
        } else return hint('هذا موضع الخرج — اختر ملفاً أو مؤقتاً أو عداداً');
      }
      render();
    });

    root.querySelector('.lad-tools').addEventListener('click', e => {
      const t = e.target.closest('[data-t]'); if (t) return pickTool(t.dataset.t);
      const x = e.target.closest('[data-x]')?.dataset.x;
      if (x === 'rung') { prog.push({ cols: [], out: null }); render(); rungsEl.scrollTop = 1e6; }
      if (x === 'clear' && confirm('مسح البرنامج بالكامل؟')) { prog = [{ cols: [], out: null }]; render(); }
      if (x === 'export') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(prog, null, 1)], { type: 'application/json' }));
        a.download = opt.key + '.json'; a.click(); URL.revokeObjectURL(a.href);
      }
      if (x === 'import') fileEl.click();
    });
    // Save the program as a document: LAD as drawn plus FBD, ST, IL, SFC and the address list, then print / save as PDF.
    q('.lad-bar').addEventListener('click', e => {
      if (!e.target.closest('[data-x="print"]') || !window.PlcLang) return;
      const P = window.PlcLang, w = open('', '_blank'); if (!w) return hint('اسمح بالنوافذ المنبثقة لحفظ PDF');
      const css = new URL('css/style.css', location.href).href, used = [...new Set(prog.flatMap(r => [...r.cols.flat().map(e => e.addr), r.out && r.out.addr]).filter(Boolean))].sort();
      const pre = t => `<pre dir="ltr" style="background:#f5f7fb;border:1px solid #e5e8f0;border-radius:8px;padding:10px;font:13px/1.5 monospace;white-space:pre-wrap">${esc(t)}</pre>`;
      w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(opt.key)}</title><link rel="stylesheet" href="${css}">
        <style>body{padding:24px;background:#fff}h2{margin:22px 0 8px;font-size:1.1rem;color:#045BCC}.rungs{max-height:none!important;overflow:visible!important}table{border-collapse:collapse}td,th{border:1px solid #e5e8f0;padding:4px 10px}@media print{h2{break-after:avoid}}</style></head><body>
        <h1>برنامج PLC — ${esc(opt.key)}</h1><p class="muted">${new Date().toLocaleString()} · powerlogic-lab.vercel.app</p>
        <h2>العناوين المستخدمة</h2><table><tr><th>العنوان</th><th>الوظيفة</th></tr>${used.map(a => `<tr><td dir="ltr">${esc(a)}</td><td>${esc(labels[a] || '')}</td></tr>`).join('')}</table>
        <h2>LAD · السلّمي</h2><div class="rungs">${q('.rungs').innerHTML}</div>
        <h2>FBD · البوابات</h2>${P.fbd(prog)}<h2>ST · النصّي</h2>${pre(P.st(prog))}<h2>IL · قائمة التعليمات</h2>${pre(P.il(prog))}
        ${P.sfc(prog) ? `<h2>SFC · الخطوات</h2>${P.sfc(prog)}` : ''}<h2>المعادلات</h2>${pre(prog.map((r, i) => `${i + 1}:  ${P.bool(r)}`).join('\n'))}
        <script>addEventListener('load',()=>setTimeout(()=>print(),400))<\/script></body></html>`);
      w.document.close();
    });
    fileEl.addEventListener('change', async () => {
      const f = fileEl.files[0]; if (!f) return;
      try { const p = clean(JSON.parse(await f.text())); if (!p) throw 0; prog = p; render(); }
      catch { hint('ملف غير صالح'); }
      fileEl.value = '';
    });
    addrEl.addEventListener('change', () => (S.addr = addrEl.value));
    preEl.addEventListener('input', () => (S.preset = preEl.value));
    q('.ex').addEventListener('change', e => {
      const k = e.target.value; if (!k) return;
      prog = clone(ex[k]); render(); e.target.value = ''; opt.onExample && opt.onExample(k);
    });

    pickTool('no'); render();

    let lastScan = {};
    const api = {
      get program() { return fault ? (faulted ||= fault.apply(clone(prog))) : prog; },
      get fault() { return fault; },
      load(p) { prog = clone(p); render(); }, // replace the program (e.g. the matching ready-made example)
      pick(t, a) { if (t && TOOLS.some(x => x.id === t)) pickTool(t); if (a && all.includes(a)) { S.addr = a; addrEl.value = a; } }, // ready an instruction and/or an address, as if chosen by hand
      live(mem, states) {
        lastScan = { mem, states, at: performance.now() };
        prog.forEach((r, ri) => {
          const st = states[ri], rf = refs[ri]; if (!st || !rf) return;
          r.cols.forEach((c, ci) => {
            const before = ci ? st.colStates[ci - 1] : true;
            c.forEach((e, ei) => {
              const b = rf.cols[ci][ei]; if (!b) return;
              const cl = st.els ? st.els[ci][ei] : Ladder.contact(e, mem);
              b.classList.toggle('closed', cl); b.classList.toggle('flow', before && cl);
            });
          });
          rf.out.classList.toggle('on', !!(r.out && st.power));
          const acc = rf.out.querySelector('.acc');
          if (acc) { const t = mem.timers[r.out.addr]; acc.textContent = t ? (COUNT.test(r.out.type) ? t.acc : t.acc.toFixed(1)) + ' / ' + r.out.preset : ''; }
        });
        ioEl.querySelectorAll('[data-io]').forEach(b => b.classList.toggle('on', !!mem.bits[b.dataset.io]));
      },
      get view() { return view; },
      sym: t => LS()[t] || SYM[t] || t, // a part's name in the language on screen
    };
    // 🧰 The machine's addresses (those the page names), each lit with its live state; a click readies it in the tools.
    // A page with its own parts box (the PLC workshop) passes kit: false.
    const ioEl = q('.lad-io'), named = all.filter(a => labels[a] && !/^(M|T|KT|C)\d/.test(a)); // PLC I/O, or relay devices (S, K, H, F) on the diagrams page
    if (opt.kit !== false && named.length) {
      ioEl.hidden = false;
      ioEl.innerHTML = `<div class="kit-h"><b>🧰 قطع هذه الآلة</b><small>كل مدخل ومخرج بعنوانه. اضغطه ليصير العنوان المختار، ولمبته تضيء مع حالته الحية. الأدوات تحت بأسماء اللغة المختارة.</small></div>
        <div class="kit-row">${named.map(a => `<button type="button" class="kit-c${/^[QKH]/.test(a) ? ' q' : ''}" data-io="${a}"><i></i><code>${a}</code> ${esc(labels[a])}</button>`).join('')}</div>`;
      ioEl.addEventListener('click', e => { const b = e.target.closest('[data-io]'); if (b) { S.addr = b.dataset.io; addrEl.value = S.addr; } });
    }
    // The assistant checks the program on screen; while a hidden fault is being looked for, only the method is offered.
    (window.COACH ||= []).push(() => (!root.isConnected || root._lad !== api || !window.ladderIssues ? [] : fault ? [{ id: 'ladfault', secret: true, exercise: true, title: 'تمرين عطل في البرنامج', think: 'ما المخرج الذي يخالف المطلوب؟ ابدأ منه وارجع إلى الخلف تلامساً بعد تلامس.', hint: 'راقب السطر وهو يعمل: أين يتوقف اللون الأخضر؟ أول تلامس لا يمر هو مكان البحث.', fix: 'قارن هذا التلامس بما يجب أن يكون: النوع (مفتوح أو مغلق) والعنوان، ثم اختر الإجابة في التمرين.' }] : ladderIssues(prog)));
    root._lad = api;
    window.whyLad = () => ({ prog: api.program, labels, mem: lastScan.mem, states: lastScan.states, run: performance.now() - lastScan.at < 1000 }); // js/why.js
    return api;
  };
})();
