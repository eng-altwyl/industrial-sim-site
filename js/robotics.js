// مختبر الروبوتات: page logic. Board picker, 3D viewer, the lesson, the comparison table, the find-the-part quiz,
// assembly and the wiring bench. Progress lives in localStorage 'robo-progress' (synced with the account).
(function () {
  const B = window.ROBO_BOARDS, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const P = { get() { try { return JSON.parse(localStorage.getItem('robo-progress')) || {}; } catch { return {}; } }, set(k, v) { const p = this.get(); p[k] = v; localStorage.setItem('robo-progress', JSON.stringify(p)); badges(); } };
  let board = B[0];
  // One stroke icon set (24px grid, currentColor) instead of text symbols, so they look the same on every phone.
  const sv = (d, f) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="${f ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = window.RB_IC = {
    info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    cpu: sv('<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'),
    list: sv('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'),
    plug: sv('<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5"/>'),
    alert: sv('<path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
    code: sv('<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'),
    bulb: sv('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>'),
    swap: sv('<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>'),
    rotate: sv('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>'),
    hash: sv('<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>'),
    target: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
    layers: sv('<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>'),
    x: sv('<path d="M18 6 6 18M6 6l12 12"/>'),
    play: sv('<path d="M7 4v16l13-8z"/>', 1),
    stop: sv('<rect x="6" y="6" width="12" height="12" rx="1.5"/>', 1),
    check: sv('<path d="m5 12 5 5L20 7"/>'),
    spark: sv('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 3v4M17 5h4"/>'),
    map: sv('<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'),
    chat: sv('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>'),
    search: sv('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    copy: sv('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
    undo: sv('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'),
    bug: sv('<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M12 7V4M3 12h4M17 12h4M4 18l3-2M20 18l-3-2M4 7l3 2M20 7l-3 2"/>'),
    flag: sv('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    robot: sv('<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M2 13v2M22 13v2"/><circle cx="12" cy="3" r="1"/>'),
    battery: sv('<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4M10 10v4"/>'),
  };
  $$('[data-ic]').forEach(e => (e.outerHTML = IC[e.dataset.ic] || ''));

  // ---- board chips ----
  const chips = $('#rbBoards');
  chips.innerHTML = B.map(b => `<button type="button" class="rb-chip" data-id="${b.id}" title="${esc(b.tag)}"><span class="rb-thumb"></span><b>${esc(b.name)}</b><i class="rb-done" hidden>✓</i></button>`).join('');
  chips.onclick = e => { const c = e.target.closest('.rb-chip'); if (c) pick(c.dataset.id, true); };
  function badges() {
    const p = P.get();
    $$('.rb-chip').forEach(c => { c.querySelector('.rb-done').hidden = !(p['quiz-' + c.dataset.id] || p['asm-' + c.dataset.id]); });
    const m = window.RoboSim.MISSIONS, n = m.filter(x => p['m-' + x.id]).length;
    $('#rbScore').textContent = `أنجزت ${n} من ${m.length} مهام · اختبارات: ${B.filter(b => p['quiz-' + b.id]).length} · تجميع: ${B.filter(b => p['asm-' + b.id]).length}`;
    $$('#rbMissions button').forEach(b => b.classList.toggle('done', !!p['m-' + b.dataset.id]));
  }

  // ---- 3D ----
  const view = window.RoboView($('#rbStage'), {
    onPick: i => (quiz ? quizAnswer(i) : showPart(i)),
    onAsm: s => { $('#rbInfo').innerHTML = `<b>التجميع: ${s.placed} / ${s.total}</b><p>${esc(s.msg)}</p>`; $('#rbInfo').className = 'rb-info' + (s.bad ? ' bad' : s.ok ? ' ok' : '');
      if (s.ok && s.placed === s.total) { P.set('asm-' + board.id, true); window.SFX && SFX.play('contactor'); } else if (s.ok) window.SFX && SFX.play('relay'); },
  });
  function showPart(i) {
    const p = board.parts[i];
    $$('#rbParts li').forEach((l, k) => l.classList.toggle('on', k === i));
    $('#rbInfo').className = 'rb-info';
    $('#rbInfo').innerHTML = `<b><span class="rb-n">${i + 1}</span> ${esc(p.name)}</b><p>${esc(p.desc)}</p>`;
  }
  $('#rbViews').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const v = b.dataset.v;
    if (v === 'rotate') { b.classList.toggle('on'); view.rotate(b.classList.contains('on')); }
    else if (v === 'labels') { b.classList.toggle('on'); view.setLabels(b.classList.contains('on')); }
    else if (v === 'quiz') startQuiz();
    else if (v === 'asm') { endQuiz(); view.startAssembly(); $('#rbExit').hidden = false; }
    else { $$('.rb-seg button').forEach(x => x.classList.toggle('on', x === b)); view.view(v); }
  };
  $('#rbExit').onclick = () => { endQuiz(); view.stopModes(); $('#rbExit').hidden = true; $('#rbInfo').className = 'rb-info'; $('#rbInfo').innerHTML = '<p>اضغط على أي قطعة في النموذج، أو على رقمها في القائمة.</p>'; };

  // ---- find-the-part quiz ----
  let quiz = null;
  function startQuiz() {
    view.stopModes();
    const order = board.parts.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, Math.min(6, board.parts.length));
    quiz = { order, k: 0, score: 0, tries: 0 }; view.quiz(true); $('#rbExit').hidden = false; ask();
  }
  function ask() {
    if (quiz.k >= quiz.order.length) {
      const ok = quiz.score >= Math.ceil(quiz.order.length * 0.67);
      $('#rbInfo').className = 'rb-info ' + (ok ? 'ok' : 'bad');
      $('#rbInfo').innerHTML = `<b>النتيجة: ${quiz.score} من ${quiz.order.length}</b><p>${ok ? 'ممتاز! تعرف قطع هذه اللوحة.' : 'راجع القطع بالضغط عليها ثم أعد المحاولة.'}</p><button class="btn pri" type="button" id="rbAgain">اختبار جديد</button>`;
      if (ok) P.set('quiz-' + board.id, quiz.score);
      $('#rbAgain').onclick = startQuiz; view.quiz(false); quiz = null; return;
    }
    const p = board.parts[quiz.order[quiz.k]]; quiz.tries = 0;
    $('#rbInfo').className = 'rb-info';
    $('#rbInfo').innerHTML = `<b>سؤال ${quiz.k + 1} من ${quiz.order.length}: أين «${esc(p.name)}»؟</b><p>اضغط عليها في النموذج.</p><div class="row"><button class="btn" type="button" id="rbHint">تلميح</button><button class="btn" type="button" id="rbSkip">تخطَّ</button></div>`;
    $('#rbHint').onclick = () => { view.focus(quiz.order[quiz.k]); quiz.tries = 2; };
    $('#rbSkip').onclick = () => { quiz.k++; ask(); };
  }
  function quizAnswer(i) {
    const want = quiz.order[quiz.k];
    if (i === want) { if (quiz.tries < 2) quiz.score++; view.flash(i, true); window.SFX && SFX.play('relay'); quiz.k++; setTimeout(ask, 450); }
    else { quiz.tries++; view.flash(i, false); window.SFX && SFX.play('trip'); $('#rbInfo').querySelector('p').textContent = 'هذه «' + board.parts[i].name + '». حاول مرة أخرى.'; }
  }
  function endQuiz() { if (quiz) { quiz = null; view.quiz(false); } }

  // ---- lesson ----
  // One collapsible section per topic; only one stays open so the page stays short. The title row says what is inside.
  function lesson(b) {
    const list = a => '<ul class="rb-ul">' + a.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
    const sec = (id, icon, title, hint, body, open) => `<details class="rb-acc" name="rbacc" id="acc-${id}"${open ? ' open' : ''}><summary><span class="rb-acc-i" aria-hidden="true">${icon}</span><span class="rb-acc-t"><b>${title}</b><small>${hint}</small></span><span class="rb-acc-c" aria-hidden="true"></span></summary><div class="rb-acc-b">${body}</div></details>`;
    $('#rbLesson').innerHTML = `
      <div class="rb-lesson-head"><h2>درس ${esc(b.name)}</h2><p class="muted">اضغط على أي عنوان لفتحه.</p></div>` +
      sec('intro', IC.info, 'نظرة سريعة', esc(b.tag), `<p class="rb-lead">${esc(b.intro)}</p><div class="rb-stats">${b.stats.map(([k, v]) => `<div><small>${esc(k)}</small><b dir="auto">${esc(v)}</b></div>`).join('')}</div>`, true) +
      sec('parts', IC.cpu, 'ما على اللوحة', b.parts.length + ' قطعة مرقّمة: اضغط على أي قطعة لتراها في النموذج', `<ol class="rb-parts" id="rbParts">${b.parts.map((p, i) => `<li><button type="button" data-i="${i}"><span class="rb-n">${i + 1}</span><span><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span></button></li>`).join('')}</ol>`) +
      sec('specs', IC.list, 'المواصفات', b.specs.length + ' بنداً: المتحكم والذاكرة والجهد والتغذية', `<table class="rb-spec">${b.specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td dir="auto">${esc(v)}</td></tr>`).join('')}</table>`) +
      sec('pins', IC.plug, 'الأرجل وتوصيلها', b.pins.map(p => p[0]).join(' · '), `<div class="rb-pins">${b.pins.map(([k, v]) => `<div><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join('')}</div>`) +
      sec('tips', IC.alert, 'نقاط القوة والأخطاء الشائعة', b.good.length + ' مزايا · ' + b.bad.length + ' أخطاء تحرق اللوحة أو تضيّع وقتك', `<div class="rb-two"><div class="rb-good"><h4>نقاط القوة</h4>${list(b.good)}</div><div class="rb-bad"><h4>انتبه</h4>${list(b.bad)}</div></div>`) +
      sec('code', IC.code, 'أول برنامج', esc(b.lang) + ' · انسخه وجرّبه', `<div class="rb-codebox"><div class="rb-codebar"><span dir="ltr">${esc(b.lang)}</span><button type="button" class="rb-copy" data-copy="lesson">نسخ الكود</button></div><pre class="rb-code" dir="ltr">${esc(b.code)}</pre></div>`) +
      sec('use', IC.bulb, 'أين تُستخدم وهل تعلم؟', b.projects.length + ' مشاريع · ' + b.facts.length + ' معلومات', `<div class="rb-two"><div><h4>مشاريع تناسبها</h4>${list(b.projects)}</div><div><h4>هل تعلم؟</h4>${list(b.facts)}</div></div>`);
  }
  // copy buttons (lesson code and bench code)
  document.addEventListener('click', e => {
    const c = e.target.closest('.rb-copy[data-copy]'); if (!c) return;
    const text = c.dataset.copy === 'bench' ? $('#rbCode').value : c.closest('.rb-codebox').querySelector('pre').textContent;
    navigator.clipboard.writeText(text).then(() => { const t = c.textContent; c.textContent = 'نُسخ ✓'; setTimeout(() => (c.textContent = t), 1400); });
  });

  function pick(id, scroll) {
    board = B.find(b => b.id === id) || B[0];
    endQuiz(); $('#rbExit').hidden = true;
    $$('.rb-chip').forEach(c => c.classList.toggle('on', c.dataset.id === board.id));
    const k = B.indexOf(board);
    $('#rbTitle').textContent = board.name; $('#rbTag').textContent = board.tag;
    $('#rbMaker').textContent = board.maker + ' · ' + board.year; $('#rbIdx').textContent = String(k + 1).padStart(2, '0') + ' / ' + String(B.length).padStart(2, '0');
    $('#rbLevel').textContent = board.level; $('#rbToBench').hidden = !board.bench;
    $$('.rb-seg button').forEach(x => x.classList.toggle('on', x.dataset.v === 'iso'));
    view.setBoard(board);
    $('#rbInfo').className = 'rb-info'; $('#rbInfo').innerHTML = '<p>اضغط على أي قطعة في النموذج، أو على رقمها في القائمة.</p>';
    $$('#rbViews [data-v=rotate]').forEach(b => b.classList.remove('on')); view.rotate(false);
    lesson(board);
    $$('#rbCompare tr[data-id]').forEach(r => r.classList.toggle('on', r.dataset.id === board.id));
    if (scroll) history.replaceState(null, '', '#' + board.id);
    if (scroll) $('#rbView').scrollIntoView({ behavior: 'smooth', block: 'start' });
    { const c = $('.rb-chip.on'), w = $('#rbBoards'); if (c) w.scrollLeft = c.offsetLeft - w.clientWidth / 2 + c.clientWidth / 2; }
  }
  $('#rbLesson').onclick = e => { const b = e.target.closest('#rbParts button'); if (!b) return; endQuiz(); view.focus(+b.dataset.i); showPart(+b.dataset.i); $('#rbStage').scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  // ---- compare ----
  const cols = [['mcu', 'المتحكم'], ['clk', 'السرعة'], ['flash', 'ذاكرة البرنامج'], ['ram', 'RAM'], ['gpio', 'الأرجل'], ['adc', 'التناظرية'], ['wl', 'لاسلكي'], ['logic', 'الجهد المنطقي'], ['price', 'السعر']];
  $('#rbCompare').innerHTML = `<thead><tr><th>اللوحة</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${B.map(b => `<tr data-id="${b.id}"><th>${esc(b.name)}</th>${cols.map(c => `<td dir="ltr">${esc(b.cmp[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('#rbCompare').onclick = e => { const r = e.target.closest('tr[data-id]'); if (r) pick(r.dataset.id, true); };

  // ---- bench ----
  const M = window.RoboSim.MISSIONS;
  let serialFrom = 0, serialLen = 0; // "clear" hides what was printed so far
  const msg = (t, k) => { const m = $('#rbMsg'); m.textContent = t; m.className = 'msg' + (k ? ' rb-' + k : ''); };
  const bench = window.RoboBench($('#rbBench'), {
    msg, controls: $('#rbControls'),
    serial: lines => { const s = $('#rbSerial'); if (lines.length < serialFrom) serialFrom = 0; serialLen = lines.length; const t = lines.slice(Math.max(serialFrom, lines.length - 60)).join('\n'); if (s.textContent !== t) { s.textContent = t; s.scrollTop = s.scrollHeight; } },
    onError: e => { runLabel(false); const w = RC.why(e); codeMsg([{ line: 0, ...w }], 'bad'); msg('توقف البرنامج: ' + w.msg, 'bad'); tab('code'); lastErr = w; },
    onSolved: m => { if (!P.get()['m-' + m.id]) msg('أحسنت! أنجزت مهمة «' + m.title + '». ' + m.why, 'ok'); P.set('m-' + m.id, true); },
  });
  $('#rbMissions').innerHTML = M.map((m, i) => `<button type="button" data-id="${m.id}"><span class="rb-mn">${i + 1}</span><span><b>${esc(m.title)}</b><small>${esc(m.level)}</small></span></button>`).join('') + `<button type="button" data-id="free"><span class="rb-mn">${IC.spark}</span><span><b>بناء حر</b><small>صمّم دائرتك</small></span></button>`;
  let freeProg = M[0];
  // each task keeps its build (parts, wires, code) in this browser: switching tasks or reloading never loses it
  const WK = 'bench-work', work = (() => { try { return JSON.parse(localStorage.getItem(WK)) || {}; } catch { return {}; } })();
  let cur = null;
  const keep = () => { if (!cur) return; work[cur] = { ...bench.snapshot(), code: ed.value }; try { localStorage.setItem(WK, JSON.stringify(work)); } catch {} };
  function setMission(id, fresh) {
    if (id === cur && !fresh) return; // clicking the open task again does not reset it
    keep(); cur = null;
    $$('#rbMissions button').forEach(b => b.classList.toggle('on', b.dataset.id === id));
    $('#rbFree').hidden = id !== 'free';
    $('#rbAuto').hidden = id === 'free';
    const w = !fresh && work[id];
    if (id === 'free') { bench.free(); if (w) { bench.restore(w); setCode(w.code || ''); } cur = id; $('#rbSteps').innerHTML = '<p>أضف قطعاً، ووصّلها، ثم اختر أحد برامج المهام ليعمل على دائرتك. جرّب أخطاء مقصودة: لمبة بلا مقاومة، أو محرك بلا أرضي مشترك.</p>'; setCode(freeProg.code); return; }
    const m = M.find(x => x.id === id); if (w) bench.restore(w, m); else bench.load(m);
    $('#rbSteps').innerHTML = `<p class="rb-goal">${esc(m.goal)}</p><ol class="rb-stepl">${m.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><details class="rb-why"><summary>لماذا نوصّلها هكذا؟</summary><p>${esc(m.why)}</p></details>`;
    setCode(w ? w.code || m.code : m.code); $('#rbSerial').textContent = ''; cur = id;
    if (w) msg('رجعت إلى عملك في هذه المهمة كما تركته. «ابدأ من جديد» يعيد القطع إلى الصندوق.', 'ok');
  }
  addEventListener('pagehide', keep); setInterval(keep, 4000);
  $('#rbReset').onclick = () => { if (!cur) return; const id = cur; delete work[id]; cur = null; setMission(id, true); keep(); msg('بدأت المهمة من جديد: القطع في الصندوق.'); };
  $('#rbMissions').onclick = e => { const b = e.target.closest('button'); if (b) setMission(b.dataset.id); };
  $('#rbFreeAdd').onchange = e => { if (e.target.value) bench.add(e.target.value); e.target.value = ''; };
  $('#rbFreeProg').innerHTML = M.map(m => `<option value="${m.id}">${esc(m.title)}</option>`).join('');
  $('#rbFreeProg').onchange = e => { freeProg = M.find(m => m.id === e.target.value); setCode(freeProg.code); };
  $('#rbRun').onclick = () => { if (bench.running) { bench.stop(); runLabel(false); msg('أُوقف.'); return; } runCode(); };
  $('#rbAuto').onclick = () => { bench.autoWire(); runLabel(false); };
  $('#rbClear').onclick = () => { bench.clear(); runLabel(false); };
  // save and reopen builds; print a report (circuit picture, parts, wiring, code) with js/ard-mentor.js
  const BK = 'bench-projects', saved = () => { try { return JSON.parse(localStorage.getItem(BK)) || []; } catch { return []; } };
  function drawSaved() { $('#rbLoad').innerHTML = '<option value="">مشاريعي المحفوظة</option>' + saved().map(p => `<option value="${p.id}">${esc(p.name)} · ${new Date(p.at).toLocaleDateString('ar')}</option>`).join(''); }
  drawSaved();
  $('#rbSave').onclick = () => {
    const m = bench.mission, name = (m ? m.title : 'بناء حر') + ' · ' + new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
    const L = [{ id: Date.now(), name, at: Date.now(), code: ed.value, ...bench.snapshot() }, ...saved()].slice(0, 15);
    try { localStorage.setItem(BK, JSON.stringify(L)); msg('حُفظ المشروع «' + name + '» في هذا المتصفح. تفتحه من «مشاريعي المحفوظة».', 'ok'); } catch { msg('مساحة الحفظ ممتلئة.', 'bad'); }
    drawSaved();
  };
  $('#rbLoad').onchange = e => {
    const o = saved().find(p => p.id === +e.target.value); e.target.value = ''; if (!o) return;
    setMission(o.m || 'free'); cur = o.m || 'free'; bench.restore(o, M.find(x => x.id === o.m)); setCode(o.code || ''); runLabel(false);
  };
  $('#rbPrint').onclick = () => {
    const m = bench.mission, sh = bench.sheet(), n = {}; sh.parts.forEach(x => (n[x] = (n[x] || 0) + 1));
    const r = bench.missing();
    window.ArdMentor.print({ title: m ? m.title : 'بناء حر', sub: 'المختبر الحر · مختبر الروبوتات', who: localStorage.getItem('ard-who') || localStorage.getItem('site-user') || '', base: location.href.split('#')[0],
      svg: sh.svg, parts: [['Arduino Uno', 1, ''], ...Object.entries(n).map(([k, v]) => [k, v, '']), ['أسلاك توصيل', sh.wires.length, '']], wires: sh.wires,
      circuit: m ? [{ name: 'لماذا نوصّلها هكذا', lines: [m.why] }, { name: 'خطوات التوصيل', lines: m.steps }] : [],
      code: ed.value, result: m ? { ok: !r.length, text: r.length ? 'توصيلات ناقصة: ' + r.join('، ') : 'التوصيل مكتمل كما تطلب المهمة.' } : null });
  };
  function tab(t) { $$('#rbTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('#rbSteps').hidden = t !== 'steps'; $('#rbCodeBox').hidden = t !== 'code'; $('#rbSerialBox').hidden = t !== 'serial'; }
  $('#rbSerialClear').onclick = () => { serialFrom = serialLen; $('#rbSerial').textContent = ''; };
  document.addEventListener('click', e => { if (e.target.closest('a[href="#compare"]')) $('#compare').open = true; });
  $('#rbTabs').onclick = e => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); };

  // ---- the student's own code: edit, run, explain, review (js/robo-code.js) ----
  const RC = window.RoboCode, ed = $('#rbCode'), gut = $('#rbGut');
  let origCode = '', lastErr = null, lastLint = [];
  const gutter = () => { gut.textContent = ed.value.split('\n').map((_, i) => i + 1).join('\n'); gut.scrollTop = ed.scrollTop; };
  function setCode(c) { origCode = c; ed.value = c; lastErr = null; lastLint = []; gutter(); codeMsg(null); }
  function runLabel(on) { $('#rbRun').innerHTML = (on ? IC.stop + ' إيقاف' : IC.play + ' تشغيل'); }
  function codeMsg(list, kind) {
    const box = $('#rbCodeMsg');
    if (!list || !list.length) { box.innerHTML = ''; box.className = 'rb-codemsg'; return; }
    box.className = 'rb-codemsg ' + (kind || '');
    box.innerHTML = list.map(x => `<div class="rb-cm-${x.kind || kind || 'bad'}">${x.line ? `<button type="button" class="rb-ln" data-line="${x.line}">سطر ${x.line}</button>` : ''}<b>${esc(x.msg || x.text)}</b>${x.hint ? `<p>${esc(x.hint)}</p>` : ''}</div>`).join('');
  }
  // Jump to a line the message names.
  $('#rbCodeMsg').onclick = e => { const b = e.target.closest('.rb-ln'); if (!b) return; const n = +b.dataset.line, L = ed.value.split('\n'); const at = L.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); ed.focus(); ed.setSelectionRange(at, at + L[n - 1].length); ed.scrollTop = Math.max(0, (n - 4) * 20); gutter(); };
  function runCode() {
    const r = RC.compile(ed.value);
    lastLint = r.errors; lastErr = null;
    if (r.errors.length) { codeMsg(r.errors, 'bad'); tab('code'); msg('لم يعمل البرنامج: في الكود ' + r.errors.length + ' خطأ. صحّحه ثم شغّل.', 'bad'); window.SFX && SFX.play('trip'); return; }
    codeMsg(ed.value !== origCode ? [{ kind: 'ok', msg: 'تُرجم كودك بنجاح ويعمل الآن على الطاولة.' }] : null);
    if (bench.run(r.prog)) { runLabel(true); tab('serial'); }
  }
  $('#rbRunCode').onclick = () => { if (bench.running) bench.stop(); runCode(); };
  $('#rbReset').onclick = () => { setCode(origCode); };
  ed.addEventListener('input', () => { gutter(); lastLint = RC.lint(ed.value); });
  ed.addEventListener('scroll', () => (gut.scrollTop = ed.scrollTop));
  ed.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); ed.setRangeText('  ', ed.selectionStart, ed.selectionEnd, 'end'); gutter(); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#rbRunCode').click(); }
  });
  // The assistant explains the code line by line, then gives a programmer's review: bugs first, then advice.
  const ICON_K = { bug: 'bug', warn: 'alert', tip: 'bulb', ok: 'check' };
  function reviewHtml() {
    const errs = RC.lint(ed.value), rev = errs.length ? [] : RC.review(ed.value);
    return errs.length ? `<p><b>قبل الشرح: الكود لن يُترجم.</b></p><ul>${errs.map(x => `<li><b>سطر ${x.line}:</b> ${esc(x.msg)} <span class="muted">${esc(x.hint)}</span></li>`).join('')}</ul>`
      : `<ul class="rb-rev">${rev.map(x => `<li class="rb-rev-${x.kind}">${IC[ICON_K[x.kind]] || ''}<span>${esc(x.text)}</span></li>`).join('')}</ul>`;
  }
  function tell(html) { if (window.coachShow) window.coachShow(html, 120000, '✓ فهمت'); else codeMsg([{ kind: 'ok', msg: 'افتح المساعد الذكي لترى الشرح.' }]); }
  $('#rbExplain').onclick = () => {
    const ex = RC.explain(ed.value), m = bench.mission;
    tell(`<b>شرح الكود سطراً سطراً</b>${m ? `<p class="muted">مهمة: ${esc(m.title)}. ${esc(m.goal)}</p>` : ''}
      <ol class="rb-explain">${ex.map(x => `<li><code dir="ltr">${esc(x.code)}</code><span>${esc(x.text)}</span></li>`).join('')}</ol>
      <p><b>مراجعة المبرمج</b></p>${reviewHtml()}
      <p class="muted">جرّب بنفسك: غيّر رقماً واحداً، اضغط «شغّل كودي»، وراقب ما تغيّر. هكذا يتعلم المبرمجون.</p>`);
  };
  $('#rbReview').onclick = () => {
    const errs = RC.lint(ed.value);
    if (errs.length) codeMsg(errs, 'bad'); else codeMsg(RC.review(ed.value).map(x => ({ kind: x.kind, msg: x.text })));
    tell(`<b>مراجعة الكود</b>${reviewHtml()}`);
  };
  // The assistant watches the editor too: a compile error or a crash shows up in its bubble with think / hint / fix.
  (window.COACH ||= []).push(() => {
    if (!ed.isConnected || ed.closest('.rx-sec').hidden || ed.value === origCode) return [];
    const L = lastLint.length ? lastLint : [];
    return [...L.slice(0, 1).map(x => ({ id: 'code-' + x.line + x.msg.length, title: `خطأ في كودك (سطر ${x.line})`, think: `اقرأ السطر ${x.line} ببطء: هل هو أمر كامل كما يفهمه Arduino؟`, hint: x.msg, fix: x.hint })),
      ...(lastErr ? [{ id: 'run-' + lastErr.msg.length, title: 'توقف برنامجك أثناء التشغيل', think: 'ما آخر شيء غيّرته قبل أن يتوقف؟ ابدأ منه.', hint: lastErr.msg, fix: lastErr.hint }] : [])];
  });

  // ---- the path from zero (js/robo-guide.js): 11 stages in order; a stage is done by its mission, its quiz, or by hand ----
  const G = window.ROBO_GUIDE.path;
  let stage = -1;
  const stageDone = x => { const p = P.get(); return !!(p['path-' + x.id] || (x.mission && x.mission !== 'free' && p['m-' + x.mission]) || (x.quiz && p['quiz-' + x.go])); };
  function drawPath() {
    if (!$('#rbRail')) return; // the path lives in the course now (js/ard-academy.js)
    const done = G.map(stageDone), n = done.filter(Boolean).length;
    if (stage < 0) stage = Math.max(0, done.indexOf(false));
    $('#rbPathPct').textContent = Math.round(100 * n / G.length) + '%'; $('#rbPathBar').style.width = (100 * n / G.length) + '%';
    $('#rbRail').innerHTML = G.map((x, i) => `<li><button type="button" data-i="${i}" class="${done[i] ? 'done' : ''}${i === stage ? ' on' : ''}" aria-label="المرحلة ${i}: ${esc(x.title)}"><span>${done[i] ? IC.check : i}</span><small>${esc(x.title)}</small></button></li>`).join('');
    const x = G[stage];
    $('#rbStageCard').innerHTML = `<div class="rb-sc-top"><small>المرحلة ${stage} من ${G.length - 1} · ${esc(x.time)}</small>${done[stage] ? `<span class="rb-sc-ok">${IC.check} أنجزتها</span>` : ''}</div>
      <h3>${esc(x.title)}</h3><p>${esc(x.learn)}</p>
      <div class="rb-sc-grid"><div class="rb-sc-done">${IC.flag}<span><b>تعرف أنك أنهيتها عندما</b>${esc(x.done)}</span></div>
        <div class="rb-sc-think">${IC.spark}<span><b>فكّر خارج الصندوق</b>${esc(x.think)}</span></div></div>
      <div class="rb-sc-acts"><button type="button" class="btn pri" data-go="${stage}">${IC.play} ابدأ هذه المرحلة</button>
        ${done[stage] ? '' : `<button type="button" class="btn" data-mark="${stage}">${IC.check} أنهيتها</button>`}
        <button type="button" class="btn" data-ask="1">${IC.chat} كيف أفكر خارج الصندوق؟</button>
        ${stage < G.length - 1 ? `<button type="button" class="btn rb-sc-next" data-i="${stage + 1}">التالية</button>` : ''}</div>`;
  }
  if ($('#rbRail')) $('#rbRail').onclick = e => { const b = e.target.closest('button'); if (b) { stage = +b.dataset.i; drawPath(); } };
  if ($('#rbStageCard')) $('#rbStageCard').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { stage = +b.dataset.i; drawPath(); return; }
    if (b.dataset.mark) { P.set('path-' + G[stage].id, true); drawPath(); return; }
    if (b.dataset.ask) { const T = window.ROBO_GUIDE.think; (window.coachShow || (h => codeMsg([{ kind: 'tip', msg: h.replace(/<[^>]+>/g, ' ') }])))(`<b>كيف يفكر صانع الروبوتات خارج الصندوق</b><ol>${T.map(([t, d]) => `<li><b>${esc(t)}:</b> ${esc(d)}</li>`).join('')}</ol><p><b>تحدي هذه المرحلة:</b> ${esc(G[stage].think)}</p>`, 120000, '✓ فهمت'); return; }
    const x = G[+b.dataset.go];
    if (x.mission) { setMission(x.mission); $('#bench').scrollIntoView({ behavior: 'smooth' }); return; }
    if (x.sec === 'compare') { $('#compare').open = true; $('#compare').scrollIntoView({ behavior: 'smooth' }); return; }
    pick(x.go); const d = $('#acc-' + x.sec); if (d) { d.open = true; (x.quiz ? $('#rbView') : d).scrollIntoView({ behavior: 'smooth' }); }
  };
  const badges0 = badges; badges = () => { badges0(); if (G) drawPath(); };

  setMission('blink'); tab('steps');
  pick(B.some(b => '#' + b.id === location.hash) ? location.hash.slice(1) : 'uno');
  drawPath();
  window.RoboDesign($('#designer'));
  view.thumbs(B, (id, url) => { const t = $(`.rb-chip[data-id="${id}"] .rb-thumb`); if (t) t.style.backgroundImage = `url(${url})`; });
  badges();
})();
