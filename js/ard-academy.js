// مختبر الروبوتات: the page's four chapters (one shown at a time) and the Arduino course: lesson map, the 3D bench,
// wiring by choosing the right pin, the code editor that marks what is new since the last lesson, live run, and the
// automatic check (js/ard-course.js). Progress lives in localStorage 'ard-academy'.
(function () {
  const C = window.ArdCourse, Sim = window.RoboSim, Code = window.RoboCode, IC = window.RB_IC || {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L_ = C.LESSONS, KEY = 'ard-academy';
  const S = (() => { try { return Object.assign({ done: {}, code: {}, wired: {}, placed: {}, at: 0 }, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return { done: {}, code: {}, wired: {}, placed: {}, at: 0 }; } })();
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
  const bench = window.ArdBench($('#acStage'), { onInput: (k, v) => syncInputs(k, v), onPlace: id => placePart(id) });
  const cur = { i: Math.min(S.at || 0, L_.length - 1), tab: 'idea', hint: 0, mach: null, wired: new Set(), placed: new Set(), seen: 0, solveArmed: false };
  const jkey = w => w[0] + '|' + w[1];
  const L = () => L_[cur.i];
  function wiredWires() { return C.bench(L()).wires.filter(w => w[2] !== 'j' || cur.wired.has(jkey(w))); }
  const missing = () => C.bench(L()).wires.filter(w => w[2] === 'j' && !cur.wired.has(jkey(w)));
  const partOf = w => { const id = w[1].split(':')[0]; return C.PARTS[id] ? id : null; };
  const ready = w => !partOf(w) || cur.placed.has(partOf(w));
  const unplaced = () => L().parts.filter(id => !cur.placed.has(id));
  const isNewPart = id => !(L_[cur.i - 1] || { parts: [] }).parts.includes(id);
  function placePart(id) {
    if (cur.placed.has(id)) return;
    cur.placed.add(id); bench.place(id, true); S.placed[L().id] = [...cur.placed]; save();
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
      <div class="ac-next"><button type="button" class="btn pri" data-tab="wire">التالي: ركّب القطع ووصّلها</button></div>`;
  }
  $('#acIdea').onclick = e => {
    const q = e.target.closest('[data-q]');
    if (q) { const l = L(), right = +q.dataset.q === l.quiz.c; $$('#acQuiz [data-q]').forEach(b => b.classList.toggle('ok', right && b === q)); q.classList.toggle('bad', !right); const w = $('#acQuiz .ac-qwhy'); w.hidden = false; w.textContent = (right ? 'صحيح. ' : 'ليس تماماً. ') + l.quiz.why; window.SFX && SFX.play(right ? 'relay' : 'trip'); }
    const t = e.target.closest('[data-tab]'); if (t) tab(t.dataset.tab);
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
    if (why) { $('#acWhy').className = 'ac-why bad'; $('#acWhy').textContent = why; s.value = ''; window.SFX && SFX.play('trip'); return; }
    connect(w); $('#acWhy').className = 'ac-why'; window.SFX && SFX.play('relay'); drawWire();
  };
  $('#acWire').onclick = e => {
    if (e.target.closest('#acAutoWire')) { unplaced().forEach(placePart); missing().forEach(connect); drawWire(); return; }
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
    $('#acGut').innerHTML = lines.map((_, k) => `<span class="${fresh.has(k) ? 'n' : ''}${errLine === k + 1 ? ' e' : ''}">${k + 1}</span>`).join('\n');
    $('#acGut').scrollTop = ed.scrollTop;
  }
  let saveT = 0;
  ed.addEventListener('input', () => { errLine = 0; gutter(); clearTimeout(saveT); saveT = setTimeout(() => { S.code[L().id] = ed.value; save(); }, 400); });
  ed.addEventListener('scroll', () => ($('#acGut').scrollTop = ed.scrollTop));
  ed.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const p = ed.selectionStart; ed.setRangeText('  ', p, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); } });
  function result(kind, html) { $('#acResult').className = 'ac-result ' + kind; $('#acResult').innerHTML = html; }
  function setCode(src) { ed.value = src; errLine = 0; gutter(); }

  function runBtn() { $('#acRun').innerHTML = cur.mach ? (IC.stop || '') + ' أوقف' : (IC.play || '') + ' شغّل على اللوحة'; }
  function stop() { cur.mach = null; bench.update(null, false); runBtn(); pins(null); }
  function restart() { stop(); run(); }
  function run() {
    const c = Code.compile(ed.value);
    if (c.errors.length) { errLine = c.errors[0].line; gutter(); result('bad', `<b>السطر ${c.errors[0].line}: ${esc(c.errors[0].msg)}</b><p>${esc(c.errors[0].hint)}</p>`); tab('code'); return; }
    const parts = C.bench(L()).parts, wires = wiredWires();
    const m = Sim.Machine(c.prog, () => Sim.Circuit(parts, wires, m.st, bench.inputs));
    m.start(); cur.mach = { m, parts, wires, last: performance.now() }; cur.seen = 0; $('#acMon').textContent = '';
    runBtn();
    const miss = missing().length; toast(miss ? `يعمل البرنامج، لكن ${miss === 1 ? 'سلكاً واحداً غير موصول' : miss + ' أسلاك غير موصولة'}: بعض القطع لن تستجيب. افتح «وصّل».` : 'يعمل البرنامج على اللوحة. تفاعل مع القطع في النموذج.', miss ? 'warn' : 'ok');
    window.SFX && SFX.play('relay');
  }
  $('#acRun').onclick = () => (cur.mach ? stop() : run());
  function loop(now) {
    requestAnimationFrame(loop);
    const r = cur.mach; if (!r) return;
    const dt = Math.min(50, now - r.last); r.last = now;
    const alive = r.m.step(dt);
    const st = Sim.Circuit(r.parts, r.wires, r.m.st, bench.inputs).state();
    bench.update({ out: r.m.st.out, parts: st }, true);
    pins(r.m.st);
    if (r.m.st.serial.length !== cur.seen || r.m.st.serial.length >= 200) { cur.seen = r.m.st.serial.length; const mon = $('#acMon'); mon.textContent = r.m.st.serial.slice(-200).join('\n'); mon.scrollTop = mon.scrollHeight; }
    if (Object.values(st).some(s => s && s.burnt)) toast('احترقت لمبة! وصلت بلا مقاومة.', 'bad');
    if (!alive) { const e = r.m.st.error ? Code.why(r.m.st.error) : null; stop(); if (e) result('bad', `<b>توقف البرنامج: ${esc(e.msg)}</b><p>${esc(e.hint)}</p>`); }
  }
  requestAnimationFrame(loop);

  $('#acCheck').onclick = () => {
    const miss = missing(), wait = unplaced();
    if (wait.length) { result('warn', `<b>ركّب القطع أولاً.</b><p>ما زالت في الصندوق: ${wait.map(id => esc(C.PARTS[id].name)).join('، ')}.</p><button type="button" class="btn" data-tab="wire">افتح «ركّب ووصّل»</button>`); return; }
    if (miss.length) { result('warn', `<b>أكمل التوصيل أولاً.</b><p>ينقص ${miss.length === 1 ? 'سلك واحد' : miss.length + ' أسلاك'}: ${miss.map(w => esc(termName(w[1]))).join('، ')}.</p><button type="button" class="btn" data-tab="wire">افتح «وصّل»</button>`); return; }
    const r = C.check(L(), ed.value);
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
    const k = Math.min(cur.hint, h.length - 1); cur.hint = Math.min(cur.hint + 1, h.length);
    result('tip', `<b>تلميح ${k + 1} من ${h.length}</b><p dir="auto">${esc(h[k])}</p>${cur.hint >= h.length ? '<p class="ac-small">هذا آخر تلميح. إن علقت فاضغط «الحل» وقارنه بكودك سطراً بسطر.</p>' : ''}`);
  };
  $('#acExplain').onclick = () => {
    const ex = Code.explain(ed.value);
    result('tip', `<b>شرح الكود سطراً بسطر</b><ol class="ac-explain">${ex.map(x => `<li><code dir="ltr">${x.line}: ${esc(x.code)}</code><span>${esc(x.text)}</span></li>`).join('')}</ol>`);
  };
  $('#acReview').onclick = () => {
    const rv = Code.review(ed.value), lab = { bug: 'خطأ', warn: 'انتبه', tip: 'نصيحة', ok: 'سليم' };
    result(rv.some(x => x.kind === 'bug') ? 'bad' : 'tip', `<b>مراجعة المساعد</b><ul class="ac-review">${rv.map(x => `<li class="${x.kind}"><i>${lab[x.kind]}</i>${esc(x.text)}</li>`).join('')}</ul>`);
  };
  $('#acReset').onclick = () => { setCode(L().starter); S.code[L().id] = L().starter; save(); result('', ''); };
  $('#acSolve').onclick = () => {
    if (!cur.solveArmed) { cur.solveArmed = true; $('#acSolve').textContent = 'متأكد؟ اضغط ثانية'; setTimeout(() => { cur.solveArmed = false; $('#acSolve').textContent = 'الحل'; }, 3000); return; }
    cur.solveArmed = false; $('#acSolve').textContent = 'الحل'; setCode(L().solution); result('tip', '<b>هذا الحل.</b><p>اقرأ الأسطر المعلّمة بالبرتقالي في الهامش: هي الجديد في هذا الدرس. ثم اضغط «تحقق من الحل».</p>');
  };
  $('#acResult').onclick = e => { const t = e.target.closest('[data-tab]'); if (t) tab(t.dataset.tab); };

  // ---------------------------------------------------------------- 4 · serial
  $('#acSend').onsubmit = e => { e.preventDefault(); const v = $('#acSendTx').value; if (!v) return; if (!cur.mach) { toast('شغّل البرنامج أولاً ثم أرسل.', 'warn'); return; } for (const ch of v) cur.mach.m.st.rx.push(ch); $('#acSendTx').value = ''; };
  $('#acMonClear').onclick = () => { $('#acMon').textContent = ''; if (cur.mach) cur.mach.m.st.serial.length = 0; cur.seen = 0; };

  // ---------------------------------------------------------------- the stage: inputs, live pins, toasts
  function drawInputs() {
    const p = L().parts, inp = bench.inputs, rows = [];
    if (p.includes('btn')) rows.push(`<button type="button" class="ac-press" id="acPress">اضغط الزر<small>أو مفتاح المسافة</small></button>`);
    if (p.includes('pot')) rows.push(`<label>المقبض<input type="range" min="0" max="100" value="${Math.round(inp.knob.pot * 100)}" data-in="pot"><output>${Math.round(inp.knob.pot * 1023)}</output></label>`);
    if (p.includes('ldr')) rows.push(`<label>الإضاءة<input type="range" min="0" max="100" value="${Math.round(inp.knob.ldr * 100)}" data-in="ldr"><output>${Math.round(inp.knob.ldr * 100)}%</output></label>`);
    if (p.includes('son')) rows.push(`<label>المسافة<input type="range" min="3" max="200" value="${inp.dist}" data-in="dist"><output>${inp.dist} cm</output></label>`);
    $('#acInputs').innerHTML = rows.join('');
    $('#acInputs').hidden = !rows.length;
    const pr = $('#acPress');
    if (pr) { const set = v => { bench.setInput('btn', v); pr.classList.toggle('on', v); }; pr.onpointerdown = e => { pr.setPointerCapture(e.pointerId); set(true); }; pr.onpointerup = pr.onpointercancel = () => set(false); }
  }
  $('#acInputs').oninput = e => { const r = e.target.closest('[data-in]'); if (!r) return; const k = r.dataset.in, v = k === 'dist' ? +r.value : r.value / 100; bench.setInput(k, v); };
  function syncInputs(k, v) {
    const r = $(`#acInputs [data-in="${k}"]`); if (r && document.activeElement !== r) r.value = k === 'dist' ? v : Math.round(v * 100);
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
    $('#acPins').innerHTML = PIN_LIST.map(([p, n]) => {
      const mode = st && st.mode[p], o = st ? st.out[p] || 0 : 0, sv = st && st.servo[p];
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
  function tab(t) {
    cur.tab = t;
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
    setCode(S.code[l.id] || l.starter);
    result('', ''); drawMap(); drawHead(); drawIdea(); drawWire(); drawInputs(); pins(null); runBtn();
    $$('.ac-views button:not([data-v=sound])').forEach(x => x.classList.toggle('on', x.dataset.v === 'iso'));
    tab(S.done[l.id] ? 'code' : 'idea');
    if (scroll) $('#acHead').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  go(cur.i, false);
  route(false);
})();
