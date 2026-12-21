(() => {
  const all = COURSES.flatMap(c => c.lessons);
  const L = all.find(l => l.id === params.get('id')) || all[0];
  const course = COURSES.find(c => c.lessons.includes(L)), next = all[all.indexOf(L) + 1];
  const F = L.fault && PANEL_FAULTS[L.fault];
  const D = L.design && 'design:' + L.design.ex; // progress key of the design exercise
  const steps = [['explain', 'الشرح', '📖'], L.gallery && ['gallery', 'القطع في الواقع', '📷'], L.example && ['example', 'مثال تفاعلي', '🧪'],
    L.diagram && ['diagram', 'رسم المخطط', '📐'], L.train && ['train', 'تدريب بنفسك', '🏋️'], L.design && ['design', 'تمرين تصميم', '✏️'], L.faults && ['faults', 'تشخيص الأعطال', '🩺'],
    F && ['fault', 'اكتشاف العطل', '🔍'], ['quiz', 'اختبار الفهم', '✅'], ['done', 'أتممت الدرس', '🏁']].filter(Boolean);
  let cur = clamp(+params.get('step') || 0, 0, steps.length - 1);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  document.title = L.title + ' — مختبر التحكم الصناعي';
  $('#title').textContent = L.title;
  $('#crumbs').innerHTML = `<a href="courses.html">المسار</a> › <a href="courses.html#${course.id}">${course.title}</a> › ${L.section ? L.section + ' › ' : ''}${L.title}`;
  $('#cTitle').textContent = course.icon + ' ' + course.title;
  const P0 = Progress.get();
  $('#side').innerHTML = course.lessons.map((l, i) => (l.section && l.section !== (course.lessons[i - 1] || {}).section ? `<li class="sec">${l.section}</li>` : '') +
    `<li class="${P0.l[l.id] ? 'done' : ''} ${l === L ? 'cur' : ''}"><a href="lesson.html?id=${l.id}"><span class="chk">${P0.l[l.id] ? '✓' : ''}</span>${l.title}</a></li>`).join('');
  LessonDrawer(document.querySelector('.lesson-side'), { title: course.title, item: '.lessons li:not(.sec) a', done: 'li.done', cur: 'li.cur' });
  // A dot per lesson of this section: done, current, still to go. Each dot opens its lesson.
  const sec = course.lessons.filter(l => (l.section || '') === (L.section || ''));
  const nDone = sec.filter(l => P0.l[l.id]).length;
  $('#track').innerHTML = `<div class="lt-head"><b>${L.section ? esc(L.section) : esc(course.title)}</b>
    <span class="lt-now">الدرس <strong>${sec.indexOf(L) + 1}</strong> من ${sec.length}</span>
    <span class="lt-bar" title="${nDone} من ${sec.length} منجزة"><i style="width:${(100 * nDone) / sec.length}%"></i></span><small>${nDone} منجزة</small></div>
    <ol class="lt-path">` + sec.map((l, i) => {
      const st = l === L ? 'cur' : P0.l[l.id] ? 'done' : 'todo';
      const tip = { cur: 'أنت هنا', done: 'منجز ✓', todo: 'لم تبدأه بعد' }[st];
      return `<li class="${st}${P0.l[l.id] ? ' ok' : ''}"><a href="lesson.html?id=${l.id}" data-tip="${esc(l.title)} · ${tip}" aria-label="الدرس ${i + 1}: ${esc(l.title)} (${tip})"${l === L ? ' aria-current="page"' : ''}><span>${i + 1}</span></a></li>`;
    }).join('') + `</ol>
    <div class="lt-key" aria-hidden="true"><span class="k-done">منجز</span><span class="k-cur">الدرس الحالي</span><span class="k-todo">لم يبدأ</span></div>`;
  $('#track .cur')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  const frame = url => {
    const u = url + (url.includes('?') ? '&' : '?') + 'embed=1';
    return `<div class="frame-wrap"><iframe src="${encodeURI(u)}"></iframe></div><a class="muted" href="${encodeURI(url)}" target="_blank" rel="noopener">افتح في صفحة كاملة ↗</a>`;
  };
  const task = (icon, t) => `<div class="task">${icon} ${t}</div>`;
  // A real photo of a part with its licence credit (all photos are from Wikimedia Commons).
  const photo = g => {
    const c = (window.PART_CREDITS || {})[g.img] || {}, pins = (window.PART_PINS || {})[g.img] || [];
    // Numbered markers on the photo (terminals, coil, adjustments) with the same numbers in the legend below it.
    const marks = pins.map((p, i) => `<button type="button" class="pin" data-p="${i}" style="left:${p.x}%;top:${p.y}%" aria-label="${esc(p.n)}">${i + 1}</button>`).join('');
    const legend = pins.length ? `<ol class="pf-pins">${pins.map((p, i) => `<li data-p="${i}"><i>${i + 1}</i><b dir="auto">${esc(p.n)}</b> ${esc(p.t)}</li>`).join('')}</ol>` : '';
    return `<figure class="part-fig"><div class="pf-img"><span><img src="img/parts/${g.img}.webp" alt="${esc(g.t)}" loading="lazy" decoding="async">${marks}</span></div>
      <figcaption><b>${g.t}</b>${g.d ? `<div>${g.d}</div>` : ''}${legend}<small class="credit">صورة: <a href="${esc(c.u || '#')}" target="_blank" rel="noopener">${esc(c.a || 'Wikimedia Commons')}</a> · ${esc(c.l || '')}</small></figcaption></figure>`;
  };
  const diag = f => `<div class="diag"><div class="dg-s">⚠ ${f.s}</div><dl><dt>السبب المحتمل</dt><dd>${f.c}</dd><dt>كيف تتأكد</dt><dd>${f.k}</dd><dt>الإصلاح</dt><dd>${f.f}</dd></dl></div>`;

  function show() {
    const [k] = steps[cur], P = Progress.get();
    history.replaceState(null, '', `lesson.html?id=${L.id}&step=${cur}`);
    Progress.visit(L.id, cur);
    $('#steps').innerHTML = steps.map(([sk, name, ic], i) =>
      `<button class="${i === cur ? 'on' : ''} ${(sk === 'fault' && P.f[L.fault]) || (sk === 'design' && P.f[D]) || ((sk === 'quiz' || sk === 'done') && P.l[L.id]) ? 'ok' : ''}" data-i="${i}"><span>${ic}</span>${name}</button>`).join('');
    const st = $('#stage');
    if (k === 'explain') {
      st.innerHTML = `<div class="card prose">${L.explain}</div>`;
      // Assembly lessons: the wiring schedule of the panel, one row per wire, with what each terminal is.
      const NAMES = { '#8b4513': 'L1 بني', '#1f2937': 'L2 أسود', '#6b7280': 'L3 رمادي', '#2563eb': 'N أزرق', '#16a34a': 'PE أخضر/أصفر', '#dc2626': 'تحكم أحمر' };
      $$('.wiring[data-ex]', st).forEach(el => {
        const ex = window.PANEL_EXAMPLES && PANEL_EXAMPLES[el.dataset.ex]; if (!ex || !window.PanelCheck) return;
        el.innerHTML = `<table><tr><th>#</th><th>من</th><th>إلى</th><th>السلك</th></tr>${ex.wires.map((w, i) => `<tr><td>${i + 1}</td><td>${PanelCheck.role(ex, w.a)}</td><td>${PanelCheck.role(ex, w.b)}</td><td>${NAMES[w.c] || ''}</td></tr>`).join('')}</table>`;
      });
    }
    if (k === 'gallery') st.innerHTML = `<div class="card prose"><p>صور حقيقية للقطع كما تراها في المصانع والمحلات. اقرأ تحت كل صورة <b>متى</b> تختارها و<b>لماذا</b>.</p></div><div class="part-gal">${L.gallery.map(photo).join('')}</div>`;
    if (k === 'example') st.innerHTML = task('🎯', L.example.task) + frame(L.example.url);
    if (k === 'diagram') st.innerHTML = task('📐', L.diagram.task) + frame(L.diagram.url);
    // Practice: the learner builds it alone, with a goal to reach and a hint for when stuck.
    if (k === 'train') st.innerHTML = task('🏋️', L.train.task) + (L.train.hint ? `<details class="card prose" style="margin:8px 0"><summary>💡 تلميح إذا تعثّرت</summary><p>${L.train.hint}</p></details>` : '') + frame(L.train.url);
    if (k === 'design') st.innerHTML = task('✏️', L.design.task + ' اضغط «تحقق» في اللوحة الجانبية: سيخبرك أين الخطأ وما هو.') +
      frame(`builder.html?ex=${L.design.ex}&task=1`) + `<p class="muted" id="dstat">${P.f[D] ? '✅ حللت تمرين التصميم.' : ''}</p>`;
    if (k === 'faults') st.innerHTML = `<div class="card prose"><p>هكذا يفكر فني الصيانة الخبير: <b>العَرَض ← السبب المحتمل ← القياس الذي يؤكده ← الإصلاح</b>. لا تبدّل قطعة قبل أن تقيس.</p></div><div class="diag-list">${L.faults.map(diag).join('')}</div>`;
    if (k === 'fault') st.innerHTML = task('🔍', `<b>${F.title}:</b> ${F.story} — ابحث عن السبب بالملتيميتر ثم اختر الإجابة في اللوحة الجانبية.`) + frame('builder.html?fault=' + L.fault) + `<p class="muted" id="fstat">${P.f[L.fault] ? '✅ حللت هذا العطل.' : ''}</p>`;
    if (k === 'quiz') {
      st.innerHTML = `<form class="card quiz" id="quiz">${L.quiz.map((q, i) => `<fieldset><legend>${i + 1}. ${q.q}</legend>${q.a.map((a, j) => `<label><input type="radio" name="q${i}" value="${j}"> ${a}</label>`).join('')}<p class="q-why" hidden></p></fieldset>`).join('')}
        <button class="btn pri">تحقق من الإجابات</button><div id="qres" class="msg" hidden></div></form>`;
      $('#quiz').onsubmit = e => {
        e.preventDefault();
        let score = 0;
        L.quiz.forEach((q, i) => {
          const pick = document.querySelector(`input[name=q${i}]:checked`), fs = $$('#quiz fieldset')[i], why = fs.querySelector('.q-why');
          const ok = pick && +pick.value === q.c; if (ok) score++;
          fs.className = ok ? 'right' : 'wrong';
          // A wrong answer shows the right one and why, so the learner knows where the mistake was.
          why.hidden = ok; if (!ok) why.innerHTML = `✗ الصحيح: <b>${q.a[q.c]}</b>${q.why ? ' — ' + q.why : ''}`;
        });
        const pass = score >= Math.ceil((L.quiz.length * 2) / 3), r = $('#qres');
        r.hidden = false; r.className = 'msg ' + (pass ? 'ok' : 'bad');
        r.textContent = pass ? `نجحت: ${score} من ${L.quiz.length}. اضغط "التالي" لإتمام الدرس.` : `${score} من ${L.quiz.length}. اقرأ التصحيح تحت كل سؤال خاطئ وحاول مرة أخرى (تحتاج ${Math.ceil((L.quiz.length * 2) / 3)}).`;
        if (pass) { Progress.lesson(L.id, score); $$('#steps button').forEach((b, i) => ['quiz', 'done'].includes(steps[i][0]) && b.classList.add('ok')); }
      };
    }
    if (k === 'done') {
      const d = P.l[L.id];
      st.innerHTML = d
        ? `<div class="card prose" style="text-align:center"><div style="font-size:3rem">🎉</div><h2>أتممت الدرس: ${L.title}</h2><p>نتيجة الاختبار ${d.score} من ${L.quiz.length}${F ? (P.f[L.fault] ? ' · حللت تمرين العطل' : ' · لم تحل تمرين العطل بعد') : ''}${D ? (P.f[D] ? ' · أنجزت تمرين التصميم' : ' · لم تنجز تمرين التصميم بعد') : ''}.</p>
           ${next ? `<a class="btn pri" href="lesson.html?id=${next.id}">الدرس التالي: ${next.title} ←</a>` : '<a class="btn pri" href="courses.html">🏆 أنهيت المسار كاملاً</a>'}</div>`
        : `<div class="card prose"><p>لم تكتمل بعد. أنهِ <b>اختبار الفهم</b> بنجاح ليُحسب الدرس.</p></div>`;
    }
    $('#prev').disabled = cur === 0;
    $('#next').textContent = cur === steps.length - 1 ? (next ? 'الدرس التالي ←' : 'العودة للمسار ←') : 'التالي ←';
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  // Tap or hover a marker (or a legend line) to highlight the pair, so the learner sees which point is which.
  const pinOn = (fig, i) => fig && $$('[data-p]', fig).forEach(x => x.classList.toggle('on', x.dataset.p === i));
  $('#stage').addEventListener('click', e => { const t = e.target.closest('.part-fig [data-p]'); if (t) pinOn(t.closest('.part-fig'), t.dataset.p); });
  $('#stage').addEventListener('mouseover', e => { const t = e.target.closest('.part-fig [data-p]'); if (t) pinOn(t.closest('.part-fig'), t.dataset.p); });
  $('#steps').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { cur = +b.dataset.i; show(); } };
  $('#prev').onclick = () => { if (cur > 0) { cur--; show(); } };
  $('#next').onclick = () => { if (cur < steps.length - 1) { cur++; show(); } else location.href = next ? `lesson.html?id=${next.id}` : 'courses.html'; };
  // The exercises run in the frame and record the result in shared storage; refresh the status when it changes.
  const solved = (k, el, text) => { if (steps[cur][0] === k && $(el)) { $(el).textContent = text; $$('#steps button')[cur].classList.add('ok'); } };
  addEventListener('storage', e => { if (e.key !== 'progress') return; const P = Progress.get(); if (P.f[L.fault]) solved('fault', '#fstat', '✅ حللت هذا العطل.'); if (D && P.f[D]) solved('design', '#dstat', '✅ حللت تمرين التصميم.'); });
  addEventListener('message', e => {
    if (e.data === 'fault-solved') solved('fault', '#fstat', '✅ حللت هذا العطل.');
    if (e.data === 'design-solved') solved('design', '#dstat', '✅ حللت تمرين التصميم.');
  });
  show();
})();
