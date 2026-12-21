// مختبر الروبوتات: the page's four chapters (one shown at a time) and the Arduino course: lesson map, the 3D bench,
// wiring by choosing the right pin, the code editor that marks what is new since the last lesson, live run, and the
// automatic check (js/ard-course.js). Progress lives in localStorage 'ard-academy'.
(function () {
  const C = window.ArdCourse, Sim = window.RoboSim, Code = window.RoboCode, IC = window.RB_IC || {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L_ = C.LESSONS, KEY = 'ard-academy';
  const S = (() => { try { return Object.assign({ done: {}, code: {}, wired: {}, placed: {}, log: {}, at: 0 }, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return { done: {}, code: {}, wired: {}, placed: {}, log: {}, at: 0 }; } })();
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  // ---------------------------------------------------------------- chapters
  const SECS = ['course', 'designer', 'boards', 'bench'], BOARD_IDS = (window.ROBO_BOARDS || []).map(b => b.id);
  function route(scroll) {
    const h = location.hash.slice(1);
    const sec = SECS.includes(h) ? h : BOARD_IDS.includes(h) || /^(rbView|rbLesson|compare)$/.test(h) ? 'boards' : 'course';
    $$('.rx-sec').forEach(s => (s.hidden = s.dataset.sec !== sec));
    $$('#rxNav a').forEach(a => a.classList.toggle('on', a.dataset.sec === sec));
    if (sec === 'course') { tab(cur.tab || 'idea'); }
    window.dispatchEvent(new Event('resize'));
    if (scroll) $('#rxNav').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.addEventListener('hashchange', () => route(true));

  // ---------------------------------------------------------------- bench and state
  const bench = window.ArdBench($('#acStage'), { onInput: (k, v) => syncInputs(k, v), onPlace: id => placePart(id), onEnv: (k, v, E) => { drawEnv(); note('env', { what: k === 'time' ? 'غيّر الوقت إلى ' + TIMES[v] : k === 'lamp' ? (v ? 'أشعل مصباح المكتب' : 'أطفأ مصباح المكتب') : v ? 'غطّى حساس الضوء بيده' : 'رفع يده عن حساس الضوء' }); } });
  const TIMES = { day: 'نهار', dusk: 'غروب', night: 'ليل' };
  const cur = { i: Math.min(S.at || 0, L_.length - 1), tab: 'idea', hint: 0, mach: null, wired: new Set(), placed: new Set(), seen: 0, solveArmed: false };
  const jkey = w => w[0] + '|' + w[1];
  const L = () => L_[cur.i];
  function wiredWires() { return C.bench(L()).wires.filter(w => w[2] !== 'j' || cur.wired.has(jkey(w))); }
  const missing = () => C.bench(L()).wires.filter(w => w[2] === 'j' && !cur.wired.has(jkey(w)));
  const partOf = w => { const id = w[1].split(':')[0]; return C.PARTS[id] ? id : null; };
  const ready = w => !partOf(w) || cur.placed.has(partOf(w));
  const unplaced = () => L().parts.filter(id => !cur.placed.has(id));
  // ---------------------------------------------------------------- the watcher: every action goes into the lesson's log
  const MT = window.ArdMentor;
  const TABS = { idea: 'افهم الفكرة', plan: 'خطّط قبل الكود', wire: 'ركّب ووصّل', code: 'اكتب وشغّل', serial: 'الشاشة التسلسلية', mentor: 'المساعد' };
  function note(k, x, merge) {
    const id = L().id, log = (S.log[id] ||= []), last = log[log.length - 1];
    if (merge && last && last.k === k && (k !== 'knob' || last.x.name === x.name)) { last.x = x; last.t = Date.now(); }
    else { log.push({ t: Date.now(), k, x }); if (log.length > 300) log.splice(0, log.length - 300); }
    save(); watch(k, x);
    if (cur.tab === 'mentor' && cur.mview === 'log') mentor('log');
  }
  // the assistant speaks up by itself when a pattern shows the trainee is stuck
  function watch(k, x) {
    const log = S.log[L().id] || [], n = kk => log.filter(e => e.k === kk).length;
    let say = '';
    if (k === 'wire-bad' && log.filter(e => e.k === 'wire-bad' && e.x.to === x.to).length === 2) say = `هذه المرة الثانية التي يخطئ فيها سلك ${x.to}. افتح «المساعد» ثم «اشرح التركيب» لترى لماذا يذهب إلى رجله.`;
    else if (k === 'compile' && n('compile') % 3 === 2) say = 'تكرر خطأ الكتابة. افتح «المساعد» ثم «اشرح كودي»: سأريك كل سطر وماذا يعني.';
    else if (k === 'check-bad' && n('check-bad') === 3) say = 'ثلاث محاولات تحقق لم تنجح. اضغط «ساعدني أحل المشكلة» في تبويب «المساعد» وسأفحص كل شيء خطوة خطوة.';
    else if (k === 'solve') say = 'رأيت الحل. اقرأ كل سطر برتقالي، ثم امسح سطراً واكتبه بنفسك: هكذا تحفظه.';
    if (!say) return;
    toast(say, 'warn'); $('#acSteps [data-t=mentor]').classList.add('ping');
  }
  let lastLogged = '', editT = 0;
  const isNewPart = id => !(L_[cur.i - 1] || { parts: [] }).parts.includes(id);
  function placePart(id) {
    if (cur.placed.has(id)) return;
    cur.placed.add(id); bench.place(id, true); S.placed[L().id] = [...cur.placed]; save(); note('place', { name: C.PARTS[id].name });
    window.SFX && SFX.play('relay'); drawWire();
    toast(unplaced().length ? `ركّبت ${C.PARTS[id].name}. بقي في الصندوق ${unplaced().length}.` : `ركّبت ${C.PARTS[id].name}. كل القطع في مكانها، الآن وصّل أسلاكها بالأرجل.`, 'ok');
    if (cur.tab !== 'wire') tab('wire');
  }

  // ---------------------------------------------------------------- lesson map
  function drawMap() {
    const n = L_.filter(l => S.done[l.id]).length;
    $('#acMap').innerHTML = `<div class="ac-prog"><b>${n}<small>/${L_.length}</small></b><span><i style="width:${100 * n / L_.length}%"></i></span><small>درس أنجزته</small></div>` +
      C.UNITS.map((u, ui) => `<div class="ac-unit"><h3><span>الوحدة ${ui + 1}</span>${esc(u.title)}<small>${esc(u.sub)}</small></h3><ol>` +
        L_.map((l, i) => (l.unit !== u.id ? '' : `<li><button type="button" data-i="${i}" class="${S.done[l.id] ? 'done' : ''}${i === cur.i ? ' on' : ''}"${i === cur.i ? ' aria-current="step"' : ''}><span class="ac-no">${S.done[l.id] ? IC.check || '✓' : i + 1}</span><span class="ac-lt">${esc(l.title)}<small>${l.min} دقيقة</small></span></button></li>`)).join('') + '</ol></div>').join('');
    $('#rxMeterCourse').style.setProperty('--p', (100 * n / L_.length) + '%');
    $('#rxMeterCourse').title = `${n} من ${L_.length}`;
  }
  $('#acMap').onclick = e => { const b = e.target.closest('button[data-i]'); if (b) go(+b.dataset.i, true); };

  function drawHead() {
    const l = L(), u = C.UNITS.findIndex(x => x.id === l.unit), prev = L_[cur.i - 1];
    $('#acHead').innerHTML = `<div class="ac-crumbs"><span>الوحدة ${u + 1} · ${esc(C.UNITS[u].title)}</span><span dir="ltr">${cur.i + 1} / ${L_.length}</span></div>
      <h2>${esc(l.title)}${S.done[l.id] ? `<span class="ac-donebadge">${IC.check || ''} أنجزته</span>` : ''}</h2>
      <p class="ac-goal">${esc(l.goal)}</p>
      <div class="ac-meta">${prev ? `<button type="button" class="ac-builds" data-go="${cur.i - 1}">يبني على: ${esc(prev.title)}</button>` : '<span class="ac-builds">بداية الدورة: لا تحتاج أي خبرة</span>'}
        <span class="ac-ideas">${l.ideas.map(x => `<code dir="ltr">${esc(x)}</code>`).join('')}</span></div>
      <div class="ac-nav">${prev ? `<button type="button" class="btn ac-quiet" data-go="${cur.i - 1}">الدرس السابق</button>` : ''}${cur.i < L_.length - 1 ? `<button type="button" class="btn ac-quiet" data-go="${cur.i + 1}">الدرس التالي</button>` : ''}</div>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && $('#course').contains(b)) go(+b.dataset.go, true); });

  // ---------------------------------------------------------------- 1 · idea
  function drawIdea() {
    const l = L();
    const kit = l.parts.length ? `<ul class="ac-kit">${l.parts.map(id => `<li class="${isNewPart(id) ? 'new' : ''}"><i style="--c:${C.PARTS[id].color || '#F79C0C'}"></i>${esc(C.PARTS[id].name)}${isNewPart(id) ? '<small>جديدة</small>' : '<small>من الدرس السابق</small>'}</li>`).join('')}</ul>`
      : '<p class="ac-small">لوحة Arduino وكابل USB فقط. اللمبة التي سنتحكم بها مركّبة على اللوحة نفسها وعليها الحرف L، وتراها معلّمة في النموذج.</p>';
    $('#acIdea').innerHTML = `<div class="ac-kitbox"><h4>القطع التي تحتاجها</h4>${kit}</div><div class="ac-learn">${l.learn.map(p => `<p>${esc(p)}</p>`).join('')}</div>
      <div class="ac-task"><h4>مهمتك في هذا الدرس</h4><ol>${l.task.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>
      <div class="ac-think"><h4>فكّر خارج الصندوق</h4><p>${esc(l.think)}</p></div>
      <div class="ac-quiz" id="acQuiz"><h4>سؤال سريع</h4><p>${esc(l.quiz.q)}</p><div class="ac-opts">${l.quiz.a.map((a, k) => `<button type="button" data-q="${k}">${esc(a)}</button>`).join('')}</div><p class="ac-qwhy" hidden></p></div>
      <div class="ac-next"><button type="button" class="btn pri" data-tab="plan">التالي: خطّط قبل أن تكتب أي سطر</button></div>`;
  }
  $('#acIdea').onclick = e => {
    const q = e.target.closest('[data-q]');
    if (q) { const l = L(), right = +q.dataset.q === l.quiz.c; $$('#acQuiz [data-q]').forEach(b => b.classList.toggle('ok', right && b === q)); q.classList.toggle('bad', !right); const w = $('#acQuiz .ac-qwhy'); w.hidden = false; w.textContent = (right ? 'صحيح. ' : 'ليس تماماً. ') + l.quiz.why; window.SFX && SFX.play(right ? 'relay' : 'trip'); note('quiz', { ok: right, a: l.quiz.a[+q.dataset.q] }); }
    const t = e.target.closest('[data-tab]'); if (t) tab(t.dataset.tab);
  };

  // ---------------------------------------------------------------- 1b · plan before the code (js/ard-plan.js)
  // An engineer never starts with code. First: what is asked, what comes in, what goes out, then the steps in words,
  // then which part of the program each line belongs to. The trainee fills the table and orders the steps himself.
  const PL = window.ArdPlan; S.plan ||= {};
  const BASICS = [
    ['الرجل (Pin)', 'نقطة توصيل على حافة اللوحة لها رقم. الأرجل 0 إلى 13 رقمية، وA0 إلى A5 تناظرية. كل قطعة تُوصل برجل، والكود يخاطبها برقمها.'],
    ['المدخل والمخرج', 'المدخل يُدخل معلومة إلى Arduino (زر، حساس). المخرج يتلقى أمراً من Arduino (لمبة، جرس، محرك). أول سؤال قبل أي كود: ما مدخلاتي وما مخرجاتي؟'],
    ['رقمي وتناظري وPWM', 'الرقمي قيمتان فقط: HIGH أو LOW. التناظري رقم من 0 إلى 1023 يقرأ جهداً متدرجاً. وPWM يكتب رقماً من 0 إلى 255 فيتدرج السطوع أو السرعة.'],
    ['pinMode', 'كل رجل تبدأ مدخلاً. pinMode تخبر Arduino اتجاهها: OUTPUT لتعطي جهداً، INPUT أو INPUT_PULLUP لتقرأ.'],
    ['setup() وloop()', 'setup تعمل مرة واحدة عند التشغيل: فيها التجهيز. loop تتكرر بلا توقف: فيها العمل. وكل برنامج Arduino فيه الاثنتان.'],
    ['المتغير والثابت', 'اسم لقيمة: int led = 9; تجعلك تكتب led بدل 9. وconst يمنع تغيير القيمة أثناء التشغيل، مثل حد الظلام.'],
    ['قواعد الكتابة', 'كل أمر ينتهي بـ ; والأقواس { } تحيط بجسم الدالة أو الشرط، وما بعد // تعليق للبشر لا يقرؤه Arduino. والحروف الكبيرة والصغيرة مختلفة: HIGH ليست high.'],
  ];
  const planOf = () => (cur.planId === L().id ? cur.plan : ((cur.planId = L().id), (cur.plan = PL.make(C, L(), MT))));
  function drawPlan() {
    const l = L(), p = planOf(), st = S.plan[l.id] || {}, pins = [...new Set([...p.io.map(r => r.pin), '13', '2', 'A0'])].sort((a, b) => (a[0] === 'A') - (b[0] === 'A') || parseInt(a.replace('A', '')) - parseInt(b.replace('A', '')) || a.localeCompare(b));
    const sigs = [...new Set([...p.io.map(r => r.signal), 'digital', 'analog', 'pwm'])];
    const sel = (k, f, opts) => `<select data-io="${k}" data-f="${f}" aria-label="${esc(p.io[k].name)}"><option value="">اختر</option>${opts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>`;
    const order = PL.shuffle(p.steps, l.id.length * 31 + cur.i);
    $('#acPlan').innerHTML = `
      <details class="ac-basics" ${cur.i < 3 ? 'open' : ''}><summary>قبل أن تبدأ: أساسيات لا يُستغنى عنها (اقرأها إن كنت جديداً)</summary><div class="ac-bgrid">${BASICS.map(([t, d]) => `<div><b>${esc(t)}</b><p>${ltr(d)}</p></div>`).join('')}</div></details>
      <section class="ac-pstep"><h4><span>1</span>ما المطلوب؟</h4><p class="ac-goal">${esc(p.goal)}</p><p class="ac-small">قلها بكلماتك قبل أن تكمل: ماذا سيحدث في العالم الحقيقي؟ ما الذي يتغير، وما الذي يسبب التغيير؟ الجواب يكشف لك المدخلات والمخرجات.</p></section>
      <section class="ac-pstep"><h4><span>2</span>حدّد المدخلات والمخرجات</h4><p class="ac-small">لكل قطعة: هل تُدخل معلومة إلى Arduino أم تتلقى منه أمراً؟ وما نوع إشارتها؟ وعلى أي رجل؟ املأ الجدول ثم تحقق.</p>
        <div class="ac-iowrap"><table class="ac-io"><thead><tr><th>القطعة</th><th>مدخل أم مخرج؟</th><th>نوع الإشارة</th><th>الرجل</th></tr></thead><tbody>${p.io.map((r, k) => `<tr data-row="${k}"><th>${esc(r.name)}</th><td>${sel(k, 'role', [['in', 'مدخل'], ['out', 'مخرج']])}</td><td>${sel(k, 'signal', sigs.map(s => [s, PL.SIG[s][0]]))}</td><td>${sel(k, 'pin', pins.map(x => [x, x]))}</td></tr>`).join('')}</tbody></table></div>
        <div class="ac-prow"><button type="button" class="btn pri" data-p="io">تحقق من جدولي</button><button type="button" class="btn ac-quiet" data-p="io-show">أرني الإجابة</button></div><div id="acIoOut" aria-live="polite"></div></section>
      <section class="ac-pstep"><h4><span>3</span>فكّر بالخطوات قبل الكود</h4><p class="ac-small">هذا ما يفعله loop() في كل دورة. اضغط الخطوات بالترتيب الصحيح: من أول ما يحدث إلى آخره. المهندس يرتّب الفكرة بالكلام أولاً، ثم يترجمها إلى كود.</p>
        <ol class="ac-order" id="acOrderDone"></ol><div class="ac-chips">${order.map(([s, k]) => `<button type="button" data-o="${k}">${ltr(s.lines.map(x => x.what || x.code).join(' ثم ').slice(0, 140))}</button>`).join('')}</div><p id="acOrderOut" class="ac-small" aria-live="polite"></p></section>
      <section class="ac-pstep"><h4><span>4</span>قسّم الكود إلى مراحل</h4><p class="ac-small">كل برنامج Arduino يُبنى بالترتيب نفسه. هذا ما يدخل في كل مرحلة من برنامج هذا الدرس، ولماذا. اقرأ ما يفعله كل سطر قبل أن ترى الكود.</p>
        ${p.stages.map(s => `<div class="ac-stage k-${s.key.split(':')[0]}"><b>${esc(s.title)}</b><p>${ltr(s.purpose)}</p><ol>${s.lines.map(x => `<li>${x.what ? ltr(x.what) : '<code dir="ltr">' + esc(x.code) + '</code>'}</li>`).join('')}</ol><details><summary>أرني أسطر هذه المرحلة</summary><pre dir="ltr">${esc(s.lines.map(x => x.code).join('\n'))}</pre></details></div>`).join('')}</section>
      <div class="ac-next"><span class="ac-small">${st.io && st.order ? 'خطتك جاهزة: تعرف ماذا يدخل وماذا يخرج وبأي ترتيب.' : 'أكمل الجدول والترتيب: هكذا تبدأ أي مشروع حقيقي.'}</span><button type="button" class="btn pri" data-tab="wire">التالي: ركّب القطع ووصّلها</button></div>`;
    cur.orderAt = 0; if (st.order) finishOrder(order, true);
    if (st.io) showIO(true);
  }
  function showIO(reveal) {
    const p = planOf();
    p.io.forEach((r, k) => { [['role', r.role], ['signal', r.signal], ['pin', r.pin]].forEach(([f, v]) => { const s = $(`#acPlan [data-io="${k}"][data-f="${f}"]`); if (reveal) s.value = v; s.className = 'ok'; }); });
    $('#acIoOut').innerHTML = `<div class="ac-iocards">${p.io.map(r => `<div><b>${esc(r.name)}</b> <em>${PL.ROLE[r.role]} · ${PL.SIG[r.signal][0]} · الرجل ${esc(r.pin)}</em>
      <p>اسمه في الكود: <code dir="ltr">${esc(r.v)}</code>${r.setup ? ` · تجهيزه في setup: <code dir="ltr">${esc(r.setup)}</code>` : ' · لا يحتاج سطر تجهيز'}</p><p>نستعمله بـ <code dir="ltr">${esc(r.use)}</code> · قيمه: ${esc(r.range)}</p><p class="ac-small">${ltr(r.note)}</p></div>`).join('')}</div>`;
  }
  function finishOrder(order, quiet) {
    $('#acOrderDone').innerHTML = order.slice().sort((a, b) => a[1] - b[1]).map(([s]) => `<li><i>${s.verb}</i>${ltr(s.lines.map(x => x.what || x.code).join(' ثم '))}</li>`).join('');
    $$('#acPlan [data-o]').forEach(b => (b.hidden = true)); $('#acOrderOut').textContent = quiet ? '' : 'ترتيب صحيح. لاحظ النمط: اقرأ، ثم قرّر، ثم نفّذ. هذا هيكل كل برنامج تحكم تقريباً.';
  }
  $('#acPlan').onclick = e => {
    const l = L(), p = planOf(), b = e.target.closest('[data-p],[data-o],[data-tab]'); if (!b) return;
    if (b.dataset.tab) return tab(b.dataset.tab);
    if (b.dataset.p === 'io' || b.dataset.p === 'io-show') {
      if (b.dataset.p === 'io-show') { note('plan-io', { ok: false, shown: true }); S.plan[l.id] = { ...(S.plan[l.id] || {}), io: true }; save(); return showIO(true); }
      const ans = p.io.map((_, k) => ({ role: $(`#acPlan [data-io="${k}"][data-f=role]`).value, signal: $(`#acPlan [data-io="${k}"][data-f=signal]`).value, pin: $(`#acPlan [data-io="${k}"][data-f=pin]`).value }));
      const R = PL.checkIO(p, ans), wrong = R.filter(x => !x.ok).length;
      R.forEach((x, k) => ['role', 'signal', 'pin'].forEach(f => ($(`#acPlan [data-io="${k}"][data-f="${f}"]`).className = x[f] ? 'ok' : 'bad')));
      note('plan-io', { ok: !wrong, wrong });
      if (!wrong) { S.plan[l.id] = { ...(S.plan[l.id] || {}), io: true }; save(); window.SFX && SFX.play('relay'); showIO(false); return; }
      $('#acIoOut').innerHTML = `<div class="ac-iobad"><b>${wrong === 1 ? 'خانة تحتاج مراجعة' : wrong + ' صفوف تحتاج مراجعة'}.</b> الخانات الحمراء خطأ. فكّر فيها ثم تحقق ثانية:<ul>${R.flatMap((x, k) => x.ok ? [] : [`<li>${ltr(x.why[0])}</li>`]).join('')}</ul></div>`;
      return;
    }
    if (b.dataset.o !== undefined) {
      const order = PL.shuffle(p.steps, l.id.length * 31 + cur.i), want = p.steps[cur.orderAt || 0], got = p.steps[+b.dataset.o];
      const same = (x, y) => x.lines.map(z => z.code).join() === y.lines.map(z => z.code).join();
      if (same(want, got)) {
        b.hidden = true; cur.orderAt = (cur.orderAt || 0) + 1; $('#acOrderDone').insertAdjacentHTML('beforeend', `<li><i>${got.verb}</i>${ltr(got.lines.map(x => x.what || x.code).join(' ثم '))}</li>`); $('#acOrderOut').textContent = '';
        if (cur.orderAt >= p.steps.length) { S.plan[l.id] = { ...(S.plan[l.id] || {}), order: true }; save(); note('plan-order', { ok: true }); finishOrder(order); window.SFX && SFX.play('relay'); }
      } else { note('plan-order', { ok: false }); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); $('#acOrderOut').textContent = `ليس الآن. ماذا يحتاج البرنامج أن يفعل ${cur.orderAt ? 'بعد «' + (p.steps[cur.orderAt - 1].lines[0].what || '').slice(0, 50) + '»' : 'أولاً في كل دورة'}؟ ${want.kind === 'read' ? 'تلميح: لا يمكن أن تقرر قبل أن تعرف: ابدأ بالقراءة.' : want.kind === 'decide' ? 'تلميح: الآن عندك المعلومة، فما القرار؟' : ''}`; }
    }
  };

  // ---------------------------------------------------------------- 2 · wiring
  const PINS = [...Array.from({ length: 14 }, (_, i) => ['b:D' + i, (Sim.PWM.has(i) ? '~' : '') + i]), ...['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].map(a => ['b:' + a, a]), ['b:5V', '5V'], ['b:3V3', '3.3V'], ['b:GND', 'GND']];
  const isGnd = t => /^b:GND/.test(t);
  function termName(t) {
    if (t === 'r:gnd') return 'خط الأرضي (−) في لوحة التجارب';
    if (t === 'r:5v') return 'خط الموجب (+) في لوحة التجارب';
    const [id, pin] = t.split(':'), P = C.PARTS[id];
    return `${P.name} · ${Sim.KINDS[P.kind].pins[pin] || pin}`;
  }
  function wrongWhy(w, pick) {
    const want = w[0], name = C.PIN_NAME(want);
    if (pick === want) return '';
    if (isGnd(want)) return isGnd(pick) ? '' : 'هذا السلك يُرجع التيار إلى مصدره، فمكانه أحد أطراف GND.';
    if (want === 'b:5V') return pick === 'b:3V3' ? '3.3 فولت لا تكفي هذه القطعة، فهي مصممة لـ 5 فولت.' : 'هذا سلك تغذية: يحتاج 5 فولت ثابتة طوال الوقت، لا رجلاً يتحكم فيها الكود.';
    if (pick === 'b:5V' || pick === 'b:3V3' || isGnd(pick)) return 'الطرفان 5V وGND تغذية ثابتة، والكود لا يستطيع تغييرهما. القطعة هنا تحتاج رجلاً يقرؤها الكود أو يكتب عليها.';
    if (/^b:A/.test(want) && !/^b:A/.test(pick)) return 'القطعة تعطي جهداً متدرجاً بين 0 و5 فولت، وقراءته تحتاج رجلاً تناظرية من A0 إلى A5.';
    const n = +want.replace(/\D/g, '');
    if (Sim.PWM.has(n) && /analogWrite|Servo/.test(L().solution) && /^b:D\d+$/.test(pick) && !Sim.PWM.has(+pick.replace(/\D/g, ''))) return `الرجل ${C.PIN_NAME(pick)} لا تدعم PWM (ليست بجانبها ~)، وهذا الدرس يحتاج قيماً بين التشغيل والإطفاء.`;
    return `الرجل ${C.PIN_NAME(pick)} تصلح كهربائياً، لكن الكود مكتوب على الرجل ${name}. ابحث في أعلى الكود عن السطر الذي فيه ${name}.`;
  }
  function drawWire() {
    const l = L(), all = C.bench(l).wires.filter(w => w[2] === 'j'), fresh = new Set(C.newJumpers(cur.i).map(jkey));
    const left = all.filter(w => !cur.wired.has(jkey(w))).length, waiting = unplaced();
    const step1 = !l.parts.length ? '' : `<div class="ac-place"><h4><span>1</span>ركّب القطع على لوحة التجارب</h4>
      <p class="ac-small">${waiting.length ? 'القطع تنتظر في الصندوق أمام اللوحة. اضغط القطعة في النموذج أو زرها هنا، فتنتقل إلى مكانها الصحيح مع مقاومتها.' : 'كل القطع في مكانها.'}</p>
      <div class="ac-parts">${l.parts.map(id => cur.placed.has(id) ? `<span class="ac-part ok">${IC.check || '✓'} ${esc(C.PARTS[id].name)}</span>` : `<button type="button" class="ac-part" data-place="${id}">ركّب ${esc(C.PARTS[id].name)}</button>`).join('')}</div></div>`;
    $('#acWire').innerHTML = !all.length ? `${step1}<div class="ac-learn"><p>هذا الدرس لا يحتاج قطعاً ولا أسلاكاً: لمبة L مركّبة على اللوحة وموصولة بالرجل 13 من الداخل. تراها في النموذج تحت السهم البرتقالي. انتقل إلى الكود.</p></div><div class="ac-next"><button type="button" class="btn pri" data-tab="code">التالي: اكتب الكود</button></div>`
      : `${step1}<h4 class="ac-h4"><span>2</span>وصّل الأسلاك</h4><p class="ac-wirelead">${waiting.length ? 'ركّب القطعة أولاً، ثم يظهر لك اختيار رجل سلكها. ' : ''}${left ? `اختر لكل سلك الرجل التي يبدأ منها في Arduino. <b>${left}</b> ${left === 1 ? 'سلك ينتظر' : 'أسلاك تنتظر'}.` : 'كل الأسلاك موصولة. شغّل الكود وراقب.'} المقاومات وأسلاك لوحة التجارب القصيرة تُركّب مع القطعة.</p>
      <table class="ac-wires"><thead><tr><th>من Arduino</th><th>إلى</th><th></th></tr></thead><tbody>${all.map(w => {
        const k = jkey(w), done = cur.wired.has(k), from = fresh.has(k) ? '' : '<small class="ac-carry">من الدرس السابق</small>';
        return `<tr data-k="${esc(k)}" class="${done ? 'done' : ''}${ready(w) ? '' : ' wait'}"><td>${done ? `<span class="ac-pin" dir="ltr">${esc(C.PIN_NAME(w[0]))}</span>` : !ready(w) ? '<span class="ac-lock">ركّب القطعة أولاً</span>' : `<select data-k="${esc(k)}" aria-label="الرجل التي يبدأ منها السلك إلى ${esc(termName(w[1]))}"><option value="">اختر الرجل</option>${PINS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`}</td><td>${esc(termName(w[1]))}${from}</td><td class="ac-st">${done ? IC.check || '✓' : ''}</td></tr>`;
      }).join('')}</tbody></table>
      <p class="ac-why" id="acWhy" aria-live="polite"></p>
      <div class="ac-next">${left || waiting.length ? `<button type="button" class="btn" id="acAutoWire">${waiting.length ? 'ركّبها ووصّلها لي' : 'وصّلها لي'}</button>` : ''}<button type="button" class="btn pri" data-tab="code">التالي: اكتب الكود</button></div>`;
  }
  $('#acWire').onchange = e => {
    const s = e.target.closest('select[data-k]'); if (!s || !s.value) return;
    const w = C.bench(L()).wires.find(x => jkey(x) === s.dataset.k), why = wrongWhy(w, s.value);
    if (why) { note('wire-bad', { pin: C.PIN_NAME(s.value), to: termName(w[1]), why }); $('#acWhy').className = 'ac-why bad'; $('#acWhy').textContent = why; s.value = ''; window.SFX && SFX.play('trip'); return; }
    note('wire-ok', { pin: C.PIN_NAME(w[0]), to: termName(w[1]) }); connect(w); $('#acWhy').className = 'ac-why'; window.SFX && SFX.play('relay'); drawWire();
  };
  $('#acWire').onclick = e => {
    if (e.target.closest('#acAutoWire')) { note('auto', { what: e.target.closest('#acAutoWire').textContent }); unplaced().forEach(placePart); missing().forEach(connect); drawWire(); return; }
    const pl = e.target.closest('[data-place]'); if (pl) { placePart(pl.dataset.place); return; }
    const t = e.target.closest('[data-tab]'); if (t) tab(t.dataset.tab);
  };
  $('#acWire').onmouseover = e => { const r = e.target.closest('tr[data-k]'); bench.highlight(r ? r.dataset.k : null); };
  $('#acWire').onmouseleave = () => bench.highlight(null);
  function connect(w) { const k = jkey(w); if (cur.wired.has(k)) return; cur.wired.add(k); bench.addWire(w, true); S.wired[L().id] = [...cur.wired]; save(); if (cur.mach) restart(); }

  // ---------------------------------------------------------------- 3 · code
  const ed = $('#acCodeTx');
  let errLine = 0;
  function gutter() {
    const lines = ed.value.split('\n'), fresh = new Set(C.newLines(cur.i, ed.value));
    $('#acGut').innerHTML = lines.map((_, k) => `<span class="${fresh.has(k) ? 'n' : ''}${errLine === k + 1 ? ' e' : ''}${cur.gAt === k ? ' at' : ''}">${k + 1}</span>`).join('\n');
    $('#acGut').scrollTop = ed.scrollTop;
  }
  let saveT = 0;
  ed.addEventListener('input', () => { errLine = 0; clearTimeout(cur.gT); cur.gT = setTimeout(() => drawGuide(true), 220); gutter(); clearTimeout(saveT); saveT = setTimeout(() => { S.code[L().id] = ed.value; save(); }, 400); clearTimeout(editT); editT = setTimeout(logEdit, 2500); });
  function logEdit() { clearTimeout(editT); const d = MT.diffText(lastLogged, ed.value); if (d) { lastLogged = ed.value; note('edit', { what: d }); } }
  ed.addEventListener('scroll', () => ($('#acGut').scrollTop = ed.scrollTop));
  ed.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const p = ed.selectionStart; ed.setRangeText('  ', p, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); } });
  function result(kind, html) { $('#acResult').className = 'ac-result ' + kind; $('#acResult').innerHTML = html; }
  function setCode(src) { ed.value = src; errLine = 0; lastLogged = src; if (cur.gReady) { cur.gDone = -1; cur.glevel = 0; drawGuide(false); } gutter(); }

  function runBtn() { $('#acRun').innerHTML = cur.mach ? (IC.stop || '') + ' أوقف' : (IC.play || '') + ' شغّل على اللوحة'; }
  function stop() { cur.mach = null; bench.update(null, false); runBtn(); pins(null); }
  function restart() { stop(); run(); }
  function run() {
    const c = Code.compile(ed.value);
    logEdit();
    if (c.errors.length) { note('compile', { line: c.errors[0].line, msg: c.errors[0].msg }); errLine = c.errors[0].line; gutter(); result('bad', `<b>السطر ${c.errors[0].line}: ${esc(c.errors[0].msg)}</b><p>${esc(c.errors[0].hint)}</p>`); tab('code'); return; }
    const parts = C.bench(L()).parts, wires = wiredWires();
    const m = Sim.Machine(c.prog, () => Sim.Circuit(parts, wires, m.st, bench.inputs));
    m.start(); cur.mach = { m, parts, wires, last: performance.now() }; cur.seen = 0; cur.burnt = false; $('#acMon').textContent = '';
    note('run', { miss: missing().length });
    runBtn();
    const miss = missing().length; toast(miss ? `يعمل البرنامج، لكن ${miss === 1 ? 'سلكاً واحداً غير موصول' : miss + ' أسلاك غير موصولة'}: بعض القطع لن تستجيب. افتح «وصّل».` : 'يعمل البرنامج على اللوحة. تفاعل مع القطع في النموذج.', miss ? 'warn' : 'ok');
    window.SFX && SFX.play('relay');
  }
  $('#acRun').onclick = () => (cur.mach ? (stop(), note('stop')) : run());
  function loop(now) {
    requestAnimationFrame(loop);
    const r = cur.mach; if (!r) return;
    const dt = Math.min(50, now - r.last); r.last = now;
    const alive = r.m.step(dt);
    const st = Sim.Circuit(r.parts, r.wires, r.m.st, bench.inputs).state();
    bench.update({ out: r.m.st.out, parts: st }, true);
    pins(r.m.st);
    if (r.m.st.serial.length !== cur.seen || r.m.st.serial.length >= 200) { cur.seen = r.m.st.serial.length; const mon = $('#acMon'); mon.textContent = r.m.st.serial.slice(-200).join('\n'); mon.scrollTop = mon.scrollHeight; }
    if (Object.values(st).some(s => s && s.burnt)) { toast('احترقت لمبة! وصلت بلا مقاومة.', 'bad'); if (!cur.burnt) { cur.burnt = cur.lastBurnt = true; note('burnt'); } }
    if (!alive) { const e = r.m.st.error ? Code.why(r.m.st.error) : null; stop(); if (e) note('crash', { msg: e.msg }); if (e) result('bad', `<b>توقف البرنامج: ${esc(e.msg)}</b><p>${esc(e.hint)}</p>`); }
  }
  requestAnimationFrame(loop);

  $('#acCheck').onclick = () => {
    if (gm() === 'full') { result('tip', '<b>هذا الكود الكامل، فهو يعمل طبعاً.</b><p>لتنجز الدرس: اضغط «ابدأ الاختبار»، فأحذف الأسطر الجديدة وتكتشف أنت ما ينقص وتكتبه.</p><button type="button" class="btn pri" data-g="test">ابدأ الاختبار</button>'); return; }
    const miss = missing(), wait = unplaced();
    logEdit();
    if (wait.length) { note('check-wait', { what: 'قطع في الصندوق' }); result('warn', `<b>ركّب القطع أولاً.</b><p>ما زالت في الصندوق: ${wait.map(id => esc(C.PARTS[id].name)).join('، ')}.</p><button type="button" class="btn" data-tab="wire">افتح «ركّب ووصّل»</button>`); return; }
    if (miss.length) { note('check-wait', { what: miss.length + ' أسلاك ناقصة' }); result('warn', `<b>أكمل التوصيل أولاً.</b><p>ينقص ${miss.length === 1 ? 'سلك واحد' : miss.length + ' أسلاك'}: ${miss.map(w => esc(termName(w[1]))).join('، ')}.</p><button type="button" class="btn" data-tab="wire">افتح «وصّل»</button>`); return; }
    const r = C.check(L(), ed.value); cur.lastCheck = r; note(r.ok ? 'check-ok' : 'check-bad', { msg: r.msg });
    if (r.line) { errLine = r.line; gutter(); }
    if (!r.ok) { result('bad', `<b>${esc(r.msg)}</b>${r.hint ? `<p>${esc(r.hint)}</p>` : ''}<p class="ac-small">جرّبتُ كودك ${(L().run / 1000)} ثوانٍ في المحاكي${L().script ? ' وتفاعلت مع القطع بنفسي' : ''}. ${cur.hint < L().hints.length ? 'تحتاج دفعة؟ اضغط «تلميح».' : ''}</p>`); window.SFX && SFX.play('trip'); return; }
    const first = !S.done[L().id]; S.done[L().id] = true; S.code[L().id] = ed.value; save();
    const next = L_[cur.i + 1];
    result('ok', `<b>${esc(r.msg)}</b>${next ? `<p>الدرس التالي «${esc(next.title)}» يبدأ من هذا الكود ويضيف فكرة واحدة.</p><button type="button" class="btn pri" data-go="${cur.i + 1}">انتقل إلى الدرس ${cur.i + 2}</button>` : '<p>أنهيت الدورة كاملة. الخطوة التالية: صمّم روبوتك واختبره في الفصل الثاني.</p><a class="btn pri" href="#designer">صمّم روبوتك</a>'}`);
    if (first) { window.SFX && SFX.play('contactor'); drawMap(); drawHead(); }
    if (!cur.mach) run();
  };
  $('#acHint').onclick = () => {
    const h = L().hints; if (!h.length) return;
    const k = Math.min(cur.hint, h.length - 1); cur.hint = Math.min(cur.hint + 1, h.length); note('hint', { n: k + 1 });
    result('tip', `<b>تلميح ${k + 1} من ${h.length}</b><p dir="auto">${esc(h[k])}</p>${cur.hint >= h.length ? '<p class="ac-small">هذا آخر تلميح. إن علقت فاضغط «الحل» وقارنه بكودك سطراً بسطر.</p>' : ''}`);
  };
  $('#acExplain').onclick = () => {
    const ex = Code.explain(ed.value); note('explain');
    result('tip', `<b>شرح الكود سطراً بسطر</b><ol class="ac-explain">${ex.map(x => `<li><code dir="ltr">${x.line}: ${esc(x.code)}</code><span>${esc(x.text)}</span></li>`).join('')}</ol>`);
  };
  $('#acReview').onclick = () => {
    note('review'); const rv = Code.review(ed.value), lab = { bug: 'خطأ', warn: 'انتبه', tip: 'نصيحة', ok: 'سليم' };
    result(rv.some(x => x.kind === 'bug') ? 'bad' : 'tip', `<b>مراجعة المساعد</b><ul class="ac-review">${rv.map(x => `<li class="${x.kind}"><i>${lab[x.kind]}</i>${esc(x.text)}</li>`).join('')}</ul>`);
  };
  $('#acReset').onclick = () => { note('reset'); setCode(codeFor(L(), gm())); S.code[L().id] = ed.value; save(); result('', ''); };
  $('#acSolve').onclick = () => {
    if (!cur.solveArmed) { cur.solveArmed = true; $('#acSolve').textContent = 'متأكد؟ اضغط ثانية'; setTimeout(() => { cur.solveArmed = false; $('#acSolve').textContent = 'الحل'; }, 3000); return; }
    cur.solveArmed = false; $('#acSolve').textContent = 'الحل'; setCode(L().solution); note('solve'); result('tip', '<b>هذا الحل.</b><p>اقرأ الأسطر المعلّمة بالبرتقالي في الهامش: هي الجديد في هذا الدرس. ثم اضغط «تحقق من الحل».</p>');
  };
  $('#acResult').onclick = e => { const t = e.target.closest('[data-tab]'); if (t) tab(t.dataset.tab); const g = e.target.closest('[data-g]'); if (g) setMode(g.dataset.g); };

  // ---------------------------------------------------------------- 4 · serial
  $('#acSend').onsubmit = e => { e.preventDefault(); const v = $('#acSendTx').value; if (!v) return; if (!cur.mach) { toast('شغّل البرنامج أولاً ثم أرسل.', 'warn'); return; } for (const ch of v) cur.mach.m.st.rx.push(ch); $('#acSendTx').value = ''; note('serial', { text: v }); };
  $('#acMonClear').onclick = () => { $('#acMon').textContent = ''; if (cur.mach) cur.mach.m.st.serial.length = 0; cur.seen = 0; };

  // ---------------------------------------------------------------- the stage: inputs, live pins, toasts
  function drawInputs() {
    const p = L().parts, inp = bench.inputs, rows = [];
    if (p.includes('btn')) rows.push(`<button type="button" class="ac-press" id="acPress">اضغط الزر<small>أو مفتاح المسافة</small></button>`);
    if (p.includes('pot')) rows.push(`<label>المقبض<input type="range" min="0" max="100" value="${Math.round(inp.knob.pot * 100)}" data-in="pot"><output>${Math.round(inp.knob.pot * 1023)}</output></label>`);
    if (p.includes('ldr')) rows.push(`<div class="ac-env" id="acEnv"></div>`);
    if (p.includes('son')) rows.push(`<small class="ac-envtip">اسحب اللوح الخشبي في النموذج لتقرّبه أو تبعده، أو استعمل هذا المؤشر:</small>`);
    if (p.includes('son')) rows.push(`<label>المسافة<input type="range" min="3" max="200" value="${inp.dist}" data-in="dist"><output>${inp.dist} cm</output></label>`);
    $('#acInputs').innerHTML = rows.join('');
    $('#acInputs').hidden = !rows.length; drawEnv();
    const pr = $('#acPress');
    if (pr) { const set = v => { bench.setInput('btn', v); pr.classList.toggle('on', v); }; pr.onpointerdown = e => { set(true); try { pr.setPointerCapture(e.pointerId); } catch { /* no capture: pointerleave still releases */ } }; pr.onpointerleave = () => pr.classList.contains('on') && set(false); pr.onpointerup = pr.onpointercancel = () => set(false); }
  }
  // the light sensor's world: what you would really do to make it dark
  function drawEnv() {
    const box = $('#acEnv'); if (!box) return; const E = bench.env;
    box.innerHTML = `<div class="ac-envrow" role="group" aria-label="وقت اليوم">${Object.entries(TIMES).map(([k, t]) => `<button type="button" data-env="time" data-v="${k}" class="${E.time === k ? 'on' : ''}" aria-pressed="${E.time === k}">${t}</button>`).join('')}</div>
      <div class="ac-envrow"><button type="button" data-env="lamp" class="${E.lamp ? 'on' : ''}" aria-pressed="${E.lamp}">${E.lamp ? 'المصباح مضاء' : 'المصباح مطفأ'}</button><button type="button" data-env="hand" class="${E.hand ? 'on' : ''}" aria-pressed="${E.hand}">${E.hand ? 'يدك تغطي الحساس' : 'غطِّ الحساس بيدك'}</button></div>
      <small class="ac-envtip">يصل إلى الحساس الآن: <b id="acLdrOut">${Math.round(bench.inputs.knob.ldr * 100)}%</b> من الضوء. في الواقع: اضغط المصباح أو الحساس في النموذج نفسه.</small>`;
  }
  $('#acInputs').onclick = e => { const b = e.target.closest('[data-env]'); if (!b) return; const k = b.dataset.env; bench.setEnv(k, k === 'time' ? b.dataset.v : !bench.env[k]); };
  $('#acInputs').oninput = e => { const r = e.target.closest('[data-in]'); if (!r) return; const k = r.dataset.in, v = k === 'dist' ? +r.value : r.value / 100; bench.setInput(k, v); };
  let knobT = 0;
  function syncInputs(k, v) {
    if (k === 'btn' && v) { const log = S.log[L().id] || [], last = log[log.length - 1]; note('press', { n: last && last.k === 'press' ? last.x.n + 1 : 1 }, true); }
    if (k !== 'btn') { clearTimeout(knobT); if (k !== 'ldr') knobT = setTimeout(() => note('knob', { name: { pot: 'المقبض', ldr: 'الإضاءة', dist: 'المسافة' }[k], v: k === 'pot' ? Math.round(v * 1023) : k === 'ldr' ? Math.round(v * 100) + '%' : Math.round(v) + ' cm' }, true), 900); }
    const r = $(`#acInputs [data-in="${k}"]`); if (r && document.activeElement !== r) r.value = k === 'dist' ? v : Math.round(v * 100);
    if (k === 'ldr' && $('#acLdrOut')) $('#acLdrOut').textContent = Math.round(v * 100) + '%';
    const o = r && r.nextElementSibling; if (o) o.textContent = k === 'pot' ? Math.round(v * 1023) : k === 'ldr' ? Math.round(v * 100) + '%' : Math.round(v) + ' cm';
    const pr = $('#acPress'); if (k === 'btn' && pr) pr.classList.toggle('on', v);
  }
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || $('#course').hidden || /INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName) || !L().parts.includes('btn')) return;
    e.preventDefault(); if (!e.repeat) bench.setInput('btn', true);
  });
  document.addEventListener('keyup', e => { if (e.code === 'Space' && bench.inputs.pressed.btn) bench.setInput('btn', false); });

  const PIN_LIST = [...Array.from({ length: 14 }, (_, i) => [i, String(i)]), ...[0, 1, 2, 3, 4, 5].map(i => [14 + i, 'A' + i])];
  function pins(st) {
    (window.whyPins ||= {}).acStage = () => ({ st: cur.mach && st, inputs: bench.inputs, wires: C.bench(L()).wires }); // js/why.js
    $('#acPins').innerHTML = PIN_LIST.map(([p, n]) => {
      const sv = st && st.servo[p], mode = st && (st.mode[p] || (sv !== undefined ? 'out' : '')), o = st ? st.out[p] || 0 : 0; // attach() sets no pinMode
      const cls = !mode ? '' : mode === 'out' ? (sv !== undefined ? 'srv' : o >= 255 ? 'hi' : o > 0 ? 'pwm' : 'lo') : 'in';
      const val = !mode ? '' : sv !== undefined ? Math.round(sv) + '°' : mode === 'out' ? (o >= 255 ? 'HIGH' : o > 0 ? o : 'LOW') : 'IN';
      return `<span class="${cls}" style="--v:${o / 255}" title="${n}"><b>${n}</b><i>${val}</i></span>`;
    }).join('');
  }
  let toastT = 0;
  function toast(msg, kind) { const t = $('#acToast'); t.hidden = false; t.className = 'ac-toast ' + (kind || ''); t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 4200); }
  $('.ac-views').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v === 'sound') { bench.sound.on = !bench.sound.on; b.classList.toggle('on', bench.sound.on); b.setAttribute('aria-pressed', bench.sound.on); return; }
    $$('.ac-views button:not([data-v=sound])').forEach(x => x.classList.toggle('on', x === b)); bench.view(b.dataset.v);
  };

  // ---------------------------------------------------------------- tabs and lesson switching
  function tab(t, quiet) {
    if (!quiet && t !== cur.tab) note('tab', { name: TABS[t] });
    cur.tab = t; if (t === 'mentor') { $('#acSteps [data-t=mentor]').classList.remove('ping'); mentor(cur.mview || 'help'); }
    $$('#acSteps button').forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-selected', b.dataset.t === t); });
    $$('.ac-pane').forEach(p => (p.hidden = p.dataset.t !== t));
    if (t === 'code') gutter();
  }
  $('#acSteps').onclick = e => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); };
  function go(i, scroll) {
    stop(); cur.i = i; cur.hint = 0; S.at = i; save();
    const l = L(), carried = C.bench(l).wires.filter(w => w[2] === 'j' && !C.newJumpers(i).some(n => jkey(n) === jkey(w))).map(jkey);
    // parts and wires from the previous lesson stay where they were; the new ones start in the tray
    cur.placed = new Set([...l.parts.filter(id => !isNewPart(id)), ...(S.placed[l.id] || [])]);
    cur.wired = new Set([...carried, ...(S.wired[l.id] || [])].filter(k => ready(C.bench(l).wires.find(w => jkey(w) === k) || ['', ''])));
    bench.setLesson(l, cur.wired, cur.placed);
    setCode(S.gm[l.id] ? S.code[l.id] ?? codeFor(l, S.gm[l.id]) : l.solution);
    result('', ''); drawMap(); drawHead(); drawIdea(); drawPlan(); drawWire(); drawInputs(); pins(null); runBtn();
    $$('.ac-views button:not([data-v=sound])').forEach(x => x.classList.toggle('on', x.dataset.v === 'iso'));
    tab(S.done[l.id] ? 'code' : 'idea', true); cur.lastCheck = null; cur.lastBurnt = false; cur.mview = ''; $('#acMentorOut').innerHTML = ''; note('open', { title: l.title });
    if (scroll) $('#acHead').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------------------------------------------------------------- experiment, test, from scratch
  // full: the complete code, running, to experiment with. test: the lesson's new lines are taken out; the trainee finds
  // what is missing by running it, then writes it, and the assistant helps in stages. all: the whole program from a blank page.
  S.gm ||= {}; cur.glevel = 0; cur.gDone = -1; cur.gAt = -1;
  const MODES = { full: 'التجربة: الكود الكامل', test: 'اختبر نفسك: أكمل الناقص', all: 'اكتبه من الصفر' };
  const gm = () => S.gm[L().id] || 'full';
  const gOnly = () => (gm() === 'all' ? null : gm() === 'full' ? new Set() : new Set(MT.guide(L().solution, L().starter, null).steps.filter(s => !s.done).map(s => s.k)));
  // the test hides its answers: the starter's TODO notes say exactly what is missing, so they go
  const blind = src => src.split('\n').filter(x => !/^\s*\/\/\s*TODO/.test(x)).map(x => x.replace(/\s*\/\/\s*TODO.*$/, '')).join('\n');
  const codeFor = (l, m) => (m === 'full' ? l.solution : m === 'all' ? '' : blind(l.starter));
  // code inside Arabic text keeps its own direction, or "a < b" shows as "a > b"
  const ltr = t => esc(t).replace(/[A-Za-z_][\w ().,;=!+*\/%|-]*(?:(?:&lt;|&gt;|&amp;)+[\w ().,;=!+*\/%|-]*)*[\w)]/g, m => `<bdi dir="ltr">${m}</bdi>`);
  function gExplain() { const l = L(); if (cur.gExpId !== l.id) { cur.gExpId = l.id; cur.gExp = {}; MT.explainCode(l.solution).forEach(x => (cur.gExp[x.line] = x)); } return cur.gExp; }
  function drawGuide(live) {
    const box = $('#acGuide'), l = L(), m = gm(), g = MT.guide(l.solution, ed.value, gOnly()), n = g.steps.length, nx = g.next, t = MT.typing(ed.value, g);
    if (live && cur.gDone >= 0 && g.done > cur.gDone) { const s = g.steps.filter(x => x.done).pop(); note('gline', { code: s ? s.line.trim() : '' }); cur.glevel = 0; window.SFX && SFX.play('relay'); toast('صحيح! كتبت سطراً ناقصاً.', 'ok'); }
    // test mode: the trainee discovers the gap first, so the arrow and the explanation wait until asked for (or until typing reaches it)
    const T = m === 'test', lv = cur.glevel - (T ? 1 : 0), shown = !T || cur.glevel >= 1 || t;
    cur.gDone = g.done; cur.gAt = nx && shown ? (t ? t.line - 1 : g.at) : -1;
    $('#acReset').hidden = $('#acSolve').hidden = m === 'full';
    const pct = n ? Math.round((g.done / n) * 100) : 100, E = nx ? gExplain()[nx.k + 1] || {} : {};
    const head = `<div class="ac-ghead"><span class="ac-gmode" role="group" aria-label="طريقة العمل">${Object.entries(MODES).map(([k, v]) => `<button type="button" data-g="${k}" class="${m === k ? 'on' : ''}" aria-pressed="${m === k}">${v}</button>`).join('')}</span>
      ${m === 'full' ? '' : `<span class="ac-gbar" role="progressbar" aria-label="الأسطر المكتوبة" aria-valuenow="${g.done}" aria-valuemin="0" aria-valuemax="${n}"><i style="width:${pct}%"></i></span><small>${g.done} من ${n}</small>`}</div>`;
    if (m === 'full') {
      box.innerHTML = head + `<div class="ac-gstep"><p><b>الكود كامل ويعمل.</b> ${cur.mach ? 'يعمل الآن على اللوحة: جرّب القطع في النموذج وراقب ما يحدث.' : 'اضغط «شغّل على اللوحة» ثم جرّب القطع في النموذج.'} لتفهم كل سطر: «المساعد» ثم «اشرح كودي».</p>
        <p>حين تفهم التجربة: اختبر نفسك. سأحذف ${n0()} ${n0() === 1 ? 'سطراً' : 'أسطر'} من الجديد في هذا الدرس، وعليك أن تكتشف ما ينقص وتكتبه.</p><button type="button" class="btn pri" data-g="test">ابدأ الاختبار</button></div>`;
      gutter(); return;
    }
    if (!nx) {
      const c = Code.compile(ed.value), extra = ed.value.split('\n').map((x, r) => [r + 1, x]).filter(([r, x]) => MT.lineKey(x) && !g.used.has(r - 1));
      box.innerHTML = head + (c.errors.length ? `<div class="ac-gstep bad"><b>كل الأسطر موجودة، لكن في السطر ${c.errors[0].line}: ${esc(c.errors[0].msg)}</b><p>${esc(c.errors[0].hint)}</p></div>`
        : `<div class="ac-gstep ok"><b>${T ? 'اكتشفت كل الناقص وكتبته.' : 'كتبت البرنامج كله بنفسك.'} الكود كامل.</b><p>شغّله وتحقق: إن نجح أُنجز الدرس.${extra.length ? ` وفي كودك ${extra.length === 1 ? 'سطر' : extra.length + ' أسطر'} ليس في الحل المرجعي (${extra.map(e => e[0]).join('، ')}): لا بأس إن كان يعمل.` : ''}</p><button type="button" class="btn pri" data-g="run">شغّل وتحقق</button></div>`);
      gutter(); return;
    }
    const live_ = t ? (t.state === 'partial' ? `<p class="ac-glive go">السطر ${t.line}: صحيح حتى الآن (${t.pct}%). أكمل.</p>`
      : `<p class="ac-glive bad">السطر ${t.line}: صحيح حتى <code dir="ltr">${esc(t.good)}</code> ثم كتبت <code dir="ltr">${esc(t.bad)}</code>. راجع هذا الجزء.</p>`)
      : shown ? `<p class="ac-glive">مكانه السطر ${ed.value.trim() ? g.at + 1 : 1} (عليه السهم في الهامش). أتابع كل حرف تكتبه.</p>` : '';
    const ask = ['ساعدني: ما الذي ينقص وأين؟', 'تلميح: أرني شكل السطر', 'أرني السطر كاملاً'];
    box.innerHTML = head + `<div class="ac-gstep">${!shown
      ? `<p><b>في هذا الكود ${n - g.done === 1 ? 'سطر ناقص' : (n - g.done) + ' أسطر ناقصة'}.</b> شغّله وجرّب القطع: ما الذي لا يعمل كما رأيته في التجربة؟ ثم اقرأ الكود وابحث عن المكان، واكتب السطر. أتابع كل حرف تكتبه.</p>`
      : `<p class="ac-gwhat"><b>${T ? 'الناقص' : 'السطر التالي'}:</b> ${E.what ? ltr(E.what) : 'اكتب السطر التالي من البرنامج.'}</p>${E.why ? `<p class="ac-gwhy"><b>لماذا:</b> ${ltr(E.why)}</p>` : ''}${E.where ? `<p class="ac-gwhy">${ltr(E.where)}</p>` : ''}`}${live_}
      ${lv >= 1 ? `<p class="ac-gshape">شكل السطر، املأ الفراغات: <code dir="ltr">${esc(MT.skeleton(nx.line).trim())}</code></p>` : ''}
      ${lv >= 2 ? `<p class="ac-gshape">السطر كاملاً: <code dir="ltr">${esc(nx.line.trim())}</code> <button type="button" class="btn ac-quiet" data-g="insert">${t ? 'صحّحه لي' : 'أدخله لي'}</button></p>` : ''}
      ${lv < 2 ? `<button type="button" class="btn ac-quiet" data-g="more">${ask[lv + 1]}</button>` : ''}</div>`;
    gutter();
  }
  const n0 = () => MT.guide(L().solution, L().starter, null).steps.filter(s => !s.done).length;
  function setMode(v, quiet) {
    const l = L(), was = gm(); if (v === was && !quiet) return;
    if (!quiet && was !== 'full' && ed.value.trim() && ed.value !== codeFor(l, was) && !confirm('سيُستبدل كودك الحالي. متابعة؟')) return;
    S.gm[l.id] = v; save(); stop(); setCode(codeFor(l, v)); S.code[l.id] = ed.value; save(); result('', '');
    if (!quiet) note('gmode', { mode: MODES[v] });
    if (v === 'full') { run(); drawGuide(false); } else ed.focus();
    if (v === 'test') toast('بدأ الاختبار: شغّل الكود واكتشف ما ينقص.', 'warn');
  }
  $('#acGuide').onclick = e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const v = b.dataset.g, l = L();
    if (v === 'more') { cur.glevel++; const g = MT.guide(l.solution, ed.value, gOnly()); note('gpeek', { full: cur.glevel >= (gm() === 'test' ? 3 : 2), what: (gExplain()[g.next.k + 1] || {}).what || g.next.line.trim() }); drawGuide(false); }
    else if (v === 'insert') {
      const g = MT.guide(l.solution, ed.value, gOnly()); if (!g.next) return; const t = MT.typing(ed.value, g), A = ed.value.trim() ? ed.value.split('\n') : [];
      let at; if (t) { at = t.line - 1; A[at] = g.next.line; } else { at = g.at; A.splice(at, 0, g.next.line); }
      ed.value = A.join('\n'); note('ginsert', { code: g.next.line.trim() }); cur.gDone = -1; cur.glevel = 0; ed.dispatchEvent(new Event('input'));
      const pos = A.slice(0, at).join('\n').length + (at ? 1 : 0); ed.focus(); ed.setSelectionRange(pos + A[at].length, pos + A[at].length); drawGuide(false);
    } else if (MODES[v]) setMode(v);
    else if (v === 'run') { restart(); $('#acCheck').click(); }
  };
  cur.gReady = true;

  // ---------------------------------------------------------------- 5 · the assistant: help, explain, log, project, report
  const hhmm = t => new Date(t).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
  const solNew = () => { const sl = L().solution.split('\n'); return C.newLines(cur.i, L().solution).map(k => sl[k]); };
  const missNames = () => missing().map(w => termName(w[1]));
  function mentor(view) {
    cur.mview = view; const out = $('#acMentorOut'), l = L();
    $$('#acMentor [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === view));
    if (view === 'help') {
      const D = MT.diagnose({ L: l, src: ed.value, unplaced: unplaced().map(id => C.PARTS[id].name), missing: missNames(), newSol: solNew(), check: C.check(l, ed.value), burnt: cur.lastBurnt, log: S.log[l.id] });
      const lab = { bad: 'مشكلة', warn: 'انتبه', tip: 'فكرة', ok: 'سليم' };
      out.innerHTML = `<h4>فحصت عملك بالترتيب: القطع، ثم الأسلاك، ثم كتابة الكود، ثم ما يفعله البرنامج.</h4><ol class="ac-diag">${D.map(x => `<li class="${x.kind}"><i>${lab[x.kind]}</i><b>${esc(x.title)}</b><p>${esc(x.body)}</p>${x.reveal ? `<details><summary>أرني الأسطر</summary><pre dir="ltr">${esc(x.reveal.join('\n'))}</pre></details>` : ''}${x.line ? `<button type="button" class="btn ac-quiet" data-line="${x.line}">اذهب إلى السطر ${x.line}</button>` : ''}${x.tab && x.tab !== 'code' ? `<button type="button" class="btn ac-quiet" data-tab="${x.tab}">افتح «${TABS[x.tab]}»</button>` : ''}</li>`).join('')}</ol>`;
    } else if (view === 'code') {
      const E = MT.explainCode(ed.value, new Set(C.newLines(cur.i, ed.value)));
      out.innerHTML = `<h4>كل سطر في كودك: ماذا يفعل، ولماذا كُتب، ومتى تحتاجه. الأسطر البرتقالية جديدة في هذا الدرس.</h4><ol class="ac-lines">${E.map(x => `<li class="${x.fresh ? 'fresh' : ''}"><code dir="ltr"><span>${x.line}</span>${esc(x.code)}</code><p><b>ماذا يفعل:</b> ${ltr(x.what)}</p>${x.why ? `<p><b>لماذا كُتب:</b> ${ltr(x.why)}</p>` : ''}${x.when ? `<p><b>متى تحتاجه:</b> ${ltr(x.when)}</p>` : ''}${x.where ? `<p class="ac-where">${esc(x.where)}</p>` : ''}</li>`).join('')}</ol>`;
    } else if (view === 'circuit') {
      const R = MT.explainCircuit(C, l, cur.placed, cur.wired), st = { ok: ['ok', 'مركّبة وموصولة'], todo: ['todo', 'مركّبة، أسلاكها ناقصة'], tray: ['tray', 'ما زالت في الصندوق'] };
      out.innerHTML = `<h4>كيف تُركّب دائرة هذا الدرس، ولماذا كل سلك في مكانه.</h4>${R.map(r => `<div class="ac-cpart"><b>${esc(r.name)}${r.pins && r.pins.length ? ` <code dir="ltr">${r.pins.join(' · ')}</code>` : ''}</b><em class="${st[r.status][0]}">${st[r.status][1]}</em><ul>${r.lines.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}`;
    } else if (view === 'log') {
      const log = S.log[l.id] || [], m = MT.summary(log);
      out.innerHTML = `<h4>كل ما فعلته في هذا الدرس، من الأحدث إلى الأقدم.</h4><div class="ac-facts">${[['وقت العمل', m.mins + ' دقيقة'], ['تعديلات الكود', m.edits], ['مرات التشغيل', m.runs], ['محاولات التحقق', m.checks], ['أسلاك اخترت لها رجلاً خطأ', m.wrongWires], ['التلميحات', m.hints]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
        <ol class="ac-log">${log.slice().reverse().map(e => `<li class="k-${e.k}"><time>${hhmm(e.t)}</time>${esc(MT.logText(e))}</li>`).join('') || '<li>لم تفعل شيئاً بعد في هذا الدرس.</li>'}</ol>`;
    }
  }
  $('#acMentor').onclick = e => {
    const m = e.target.closest('[data-m]');
    if (m) { const v = m.dataset.m; if (v === 'save') return saveProject(); if (v === 'print') return report(); if (v === 'ino') { MT.download((($('#acProjName').value || L().id).replace(/[^\w؀-ۿ-]+/g, '_')) + '.ino', ed.value); return; } note({ help: 'help', code: 'explain', circuit: 'circuit', log: 'tab' }[v], v === 'log' ? { name: 'سجل العمل' } : {}); mentor(v); return; }
    const ln = e.target.closest('[data-line]'); if (ln) { tab('code'); const n = +ln.dataset.line, A = ed.value.split('\n'), at = A.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); ed.focus(); ed.setSelectionRange(at, at + A[n - 1].length); return; }
    const t = e.target.closest('[data-tab]'); if (t) tab(t.dataset.tab);
    const op = e.target.closest('[data-open]'); if (op) openProject(+op.dataset.open);
    const del = e.target.closest('[data-del]'); if (del) { const P = projects().filter(p => p.id !== +del.dataset.del); localStorage.setItem(PK, JSON.stringify(P)); drawProjects(); }
  };
  // saved projects: code, parts, wires and a picture, in this browser
  const PK = 'ard-projects', projects = () => { try { return JSON.parse(localStorage.getItem(PK)) || []; } catch { return []; } };
  $('#acWho').value = localStorage.getItem('ard-who') || localStorage.getItem('site-user') || '';
  $('#acWho').oninput = e => localStorage.setItem('ard-who', e.target.value);
  function saveProject() {
    logEdit(); const l = L(), name = $('#acProjName').value.trim() || l.title;
    const p = { id: Date.now(), name, i: cur.i, lesson: l.title, code: ed.value, placed: [...cur.placed], wired: [...cur.wired], done: !!S.done[l.id], at: Date.now(), img: bench.snap(560) };
    let P = [p, ...projects().filter(x => x.name !== name)].slice(0, 12);
    // storage full: drop the older pictures first, then this one; the code and wiring always fit
    const put = () => { try { localStorage.setItem(PK, JSON.stringify(P)); return true; } catch { return false; } };
    if (!put()) { P.slice(1).forEach(x => (x.img = '')); if (!put()) { p.img = ''; if (!put()) { toast('مساحة الحفظ في المتصفح ممتلئة. احذف مشروعاً قديماً ثم احفظ.', 'bad'); return; } } }
    note('save', { name }); drawProjects(); toast(`حُفظ المشروع «${name}» في هذا المتصفح.`, 'ok'); window.SFX && SFX.play('relay');
  }
  function openProject(id) {
    const p = projects().find(x => x.id === id); if (!p) return; const l = L_[p.i];
    S.code[l.id] = p.code; S.placed[l.id] = p.placed; S.wired[l.id] = p.wired; save(); go(p.i, true); $('#acProjName').value = p.name; toast(`فُتح المشروع «${p.name}».`, 'ok');
  }
  function drawProjects() {
    const P = projects();
    $('#acProjects').innerHTML = P.length ? `<ul class="ac-projs">${P.map(p => `<li>${p.img ? `<img src="${p.img}" alt="">` : '<span class="ac-noimg"></span>'}<div><b>${esc(p.name)}</b><small>${esc(p.lesson)} · ${new Date(p.at).toLocaleDateString('ar')}${p.done ? ' · منجز' : ''}</small></div><button type="button" class="btn ac-quiet" data-open="${p.id}">افتح</button><button type="button" class="btn ac-quiet" data-del="${p.id}" aria-label="احذف ${esc(p.name)}">احذف</button></li>`).join('')}</ul>` : '<p class="ac-small">لا مشاريع محفوظة بعد.</p>';
  }
  drawProjects();
  function report() {
    logEdit(); const l = L(), log = S.log[l.id] || [], m = MT.summary(log), n = id => l.parts.filter(p => C.PARTS[p].kind === id).length;
    const parts = [['Arduino Uno', 1, 'مع كابل USB'], ...(l.parts.length ? [['لوحة تجارب (Breadboard)', 1, '']] : []), ...l.parts.map(id => [C.PARTS[id].name, 1, 'على ' + C.PARTS[id].wires.filter(w => w[2] === 'j').map(w => C.PIN_NAME(w[0])).join(' و')]),
      ...(n('led') ? [['مقاومة 220 Ω', n('led'), 'واحدة مع كل لمبة']] : []), ...(n('ldr') ? [['مقاومة 10 kΩ', n('ldr'), 'مع حساس الضوء']] : []), ...(n('motor') ? [['بطارية للمحرك', 1, 'تغذية L298N']] : [])];
    const J = C.bench(l).wires.filter(w => w[2] === 'j'); if (J.length) parts.push(['أسلاك توصيل (Jumper)', J.length, '']);
    const r = S.done[l.id] ? { ok: true, text: 'أنجز المتدرب الدرس ونجح التحقق التلقائي' + (cur.lastCheck && cur.lastCheck.ok ? ': ' + cur.lastCheck.msg : '.') } : cur.lastCheck ? { ok: false, text: 'لم يكتمل بعد. آخر تحقق: ' + cur.lastCheck.msg } : { ok: false, text: 'لم يُجرَ التحقق بعد.' };
    MT.print({ title: $('#acProjName').value.trim() || l.title, sub: `دورة Arduino · الدرس ${cur.i + 1}: ${l.title}`, who: $('#acWho').value.trim(), img: bench.snap(1100), parts,
      wires: J.map(w => ['Arduino ' + C.PIN_NAME(w[0]), termName(w[1]) + (cur.wired.has(jkey(w)) ? '' : ' (غير موصول)')]), circuit: MT.explainCircuit(C, l, cur.placed, cur.wired).map(x => ({ name: x.name, lines: x.lines })),
      code: ed.value, result: r, facts: [['الحالة', S.done[l.id] ? 'منجز' : 'قيد العمل'], ['وقت العمل', m.mins + ' دقيقة'], ['محاولات التحقق', m.checks], ['التلميحات', m.hints + (m.peeked ? ' + الحل' : '')]],
      log: log.slice(-40).map(e => hhmm(e.t) + '  ' + MT.logText(e)) });
    note('print');
  }

  // ---------------------------------------------------------------- the floating assistant sees the same picture
  const courseOn = () => !$('#course').hidden;
  (window.COACH ||= []).push(() => !courseOn() ? [] : MT.diagnose({ L: L(), src: ed.value, unplaced: [], missing: [], newSol: [], check: null, burnt: cur.lastBurnt, log: [] })
    .filter(x => x.kind === 'bad').slice(0, 1).map(x => ({ id: 'ard-' + x.title + (x.line || ''), title: x.title, think: 'قبل أن أخبرك: اقرأ ' + (x.line ? `السطر ${x.line}` : 'آخر ما غيّرته') + ' ببطء. هل هو ما تقصده فعلاً؟', hint: x.body, fix: 'افتح تبويب «المساعد» في الدرس واضغط «ساعدني أحل المشكلة»: أفحص كل شيء خطوة خطوة.' })));
  window.assistAll = () => {
    if (!courseOn()) return [];
    const steps = [...unplaced().map(id => ({ kind: 'add', text: 'ركّب ' + C.PARTS[id].name, why: 'اضغط القطعة في صندوق القطع أمام اللوحة، أو زرها في «ركّب ووصّل».' })),
      ...missing().filter(ready).map(w => ({ kind: 'wire', text: 'وصّل سلك ' + termName(w[1]), why: 'اختر رجلها في جدول «ركّب ووصّل». رقم الرجل مكتوب في أعلى الكود.' }))];
    const g = MT.guide(L().solution, ed.value, gOnly()); if (g.next && !S.done[L().id]) steps.push({ kind: 'do', text: 'اكتب السطر التالي: ' + ((gExplain()[g.next.k + 1] || {}).what || g.next.line.trim()), why: 'المساعد فوق المحرر يتابع كل حرف تكتبه، ويعطيك شكل السطر إن احتجت.' });
    steps.push(S.done[L().id] ? { kind: 'done', text: 'أنجزت هذا الدرس', why: L_[cur.i + 1] ? 'الدرس التالي: ' + L_[cur.i + 1].title : 'أنهيت الدورة كلها.' } : { kind: 'do', text: 'اكتب الكود ثم اضغط «تحقق من الحل»', why: L().goal });
    return steps;
  };
  window.assistNext = () => (courseOn() ? window.assistAll().find(x => x.kind !== 'done') || null : null);
  window.assistGuide = () => !courseOn(); // inside the course the assistant tab guides; the floating one watches and answers

  go(cur.i, false);
  route(false);
})();
