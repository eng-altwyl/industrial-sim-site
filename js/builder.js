(() => {
  const TY = Electric.TYPES;
  const PROPS = {
    rating: ['التيار المقنن (A)', 'num', 1, 125, 1], curve: ['منحنى الفصل', 'sel'], Ir: ['ضبط Ir (A)', 'num', 0.5, 80, 0.1],
    min: ['بداية مدى الضبط (A)', 'num', 0.1, 80, 0.1], max: ['نهاية مدى الضبط (A)', 'num', 0.1, 80, 0.1], t: ['الزمن (ث)', 'num', 0.5, 60, 0.5],
    kW: ['القدرة (kW)', 'num', 0.37, 45, 0.1], load: ['الحمل %', 'num', 0, 250, 5],
    color: ['اللون', 'sel', null],
  };
  const CURVES = [['B', 'B (3-5 × In) للإنارة والمقاومات'], ['C', 'C (5-10 × In) عام'], ['D', 'D (10-20 × In) للمحركات والمحولات']];
  const motorIn = p => (p.props.kW * 1000) / (1.732 * 400 * 0.85 * 0.88);
  const COLOR_OPTS = { lamp: [['green', 'أخضر'], ['red', 'أحمر'], ['amber', 'أصفر'], ['white', 'أبيض'], ['blue', 'أزرق']], term: [['grey', 'رمادي'], ['blue', 'أزرق N'], ['pe', 'أرضي PE']] };
  const WCOL = [['#8b4513', 'L1 بني'], ['#1f2937', 'L2 أسود'], ['#6b7280', 'L3 رمادي'], ['#dc2626', 'تحكم أحمر'], ['#2563eb', 'N أزرق'], ['#16a34a', 'PE أخضر/أصفر']];

  const logEl = $('#log');
  const log = (m, cls = '') => { logEl.insertAdjacentHTML('afterbegin', `<div class="${cls}">${new Date().toLocaleTimeString(LANG === 'en' ? 'en' : 'ar')} — ${m}</div>`); while (logEl.children.length > 40) logEl.lastChild.remove(); };
  let meterA = null, solved = null;

  const savePanel = () => !params.has('ex') && !params.has('fault') && localStorage.setItem('builder-panel', JSON.stringify(board.save()));
  const board = WireBoard({
    svg: $('#board'), types: TY, editable: true, plate: true, ortho: true, lane: 5, stub: 16,
    // Lesson / fault pages (?ex= or ?fault=) must not overwrite the student's own saved panel.
    onChange: () => { savePanel(); PartInfo.refresh(board); },
    onSelect: renderProps,
    onMeter: (id, tool) => meter(id, tool),
    onWhy: p => solved && whyNot(board, solved.P, p).forEach(m => log('🔎 ' + m, 'info')),
    onCtl: () => { if (!speed) tick(0.1); }, // paused: a pressed button still gets one step, so momentary inputs can be stepped
    onClamp: w => {
      const r = solved && solved.P.f(w.a);
      const I = solved ? Math.max(0, ...solved.motorLines.filter(([x]) => x === r).map(x => x[1])) : 0;
      // shortcut: coils and lamps read a fixed ~0.08 A; enough to show "current flows here".
      const coil = !I && solved && board.parts.some(p => (p.st.coil || p.st.lit) && TY[p.type].terms(p).some(([n]) => solved.P.f(p.id + '.' + n) === r));
      meter.show((I || (coil ? 0.08 : 0)).toFixed(2) + ' A', `التيار في السلك ${w.a} ↔ ${w.b}` + (w.cap ? ` · كابل ${w.s || 2.5}mm² يتحمل ${w.cap}A` : ''));
    },
    onWireSize: w => log(`تم تغيير الكابل ${w.a} ↔ ${w.b} إلى ${w.s}mm².`, 'ok'),
  });
  // operating buttons under the board, one per breaker / button / switch on it (js/panel-ops.js)
  if (window.PanelOps) PanelOps(board, $('.board-scroll'), (p, d) => { if (!speed && d) tick(0.1); });
  const meter = Instruments(board, () => solved, (d, info) => { $('#lcd').textContent = d; $('#meterInfo').textContent = info; });

  // palette by category
  const cats = {};
  Object.entries(TY).forEach(([k, t]) => (cats[t.cat] ||= []).push([k, t]));
  $('#palette').innerHTML = '<h3>القطع</h3>' + Object.entries(cats).map(([c, list]) => `<div class="pal-cat">${c}</div>` + list.map(([k, t]) => `<button data-type="${k}">${t.name}</button>`).join('')).join('');
  $('#palette').onclick = e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    board.pending = board.pending === b.dataset.type ? null : b.dataset.type;
    $$('#palette [data-type]').forEach(x => x.classList.toggle('on', x.dataset.type === board.pending));
    if (board.pending) { log(`اضغط مكاناً فارغاً على اللوحة لوضع: ${TY[board.pending].name}`); $('#props').innerHTML = PartInfo.preview(TY, board.pending); } else renderProps(board.selPart);
  };
  $('#board').addEventListener('pointerup', () => setTimeout(() => !board.pending && $$('#palette .on').forEach(x => x.classList.remove('on'))));

  $('#tools').onclick = e => {
    const b = e.target.closest('[data-tool]'); if (!b) return;
    board.tool = b.dataset.tool; meterA = null;
    $$('#tools button').forEach(x => x.classList.toggle('on', x === b));
  };
  board.section = 2.5;
  $('#section').onchange = e => { board.section = +e.target.value; };
  $('#colors').innerHTML = WCOL.map(([c, n]) => `<button class="wc ${c === board.color ? 'on' : ''}" title="${n}" data-c="${c}" style="--c:${c}"></button>`).join('');
  $('#colors').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; board.pickColor(b.dataset.c); $$('.wc').forEach(x => x.classList.toggle('on', x === b)); };

  function renderProps(p) {
    const el = $('#props');
    if (!p) { el.innerHTML = '<p class="muted" style="margin:0">اختر قطعة لعرض خصائصها.</p>'; return; }
    const t = TY[p.type];
    el.innerHTML = `<b>${p.id} — ${t.name}</b>` + Object.keys(t.props || {}).map(k => {
      const [lab, kind, a, b, c] = PROPS[k];
      const inp = kind === 'num' ? `<input type="number" data-p="${k}" value="${p.props[k]}" min="${a}" max="${b}" step="${c}">`
        : `<select data-p="${k}">${(k === 'curve' ? CURVES : COLOR_OPTS[p.type] || []).map(([v, l]) => `<option value="${v}" ${p.props[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
      return `<label class="prop">${lab} ${inp}</label>`;
    }).join('') + note(p) + `<button class="btn sm danger" id="delPart" style="margin-top:8px">حذف القطعة</button>` + PartInfo.panel(board, p);
    $('#delPart').onclick = () => { board.remove(p); renderProps(null); };
  }
  // What the numbers mean for this part: the motor's rated current and whether the protection matches it.
  function note(p) {
    const t = TY[p.type], m = board.parts.find(q => TY[q.type].motor), In = m && motorIn(m) / (m.type === 'motor6' && /^(overload|contactor)$/.test(p.type) ? Math.sqrt(3) : 1); // star-delta: these carry the winding current
    if (t.motor) return `<p class="prop-note">التيار المقنن In ≈ <b>${motorIn(p).toFixed(1)}A</b> · تيار البدء ≈ ${(6 * motorIn(p)).toFixed(0)}A</p>`;
    if (p.type === 'overload' && In) return `<p class="prop-note ${In < p.props.min || In > p.props.max ? 'bad' : ''}">اضبط Ir = In المحرك (${In.toFixed(1)}A)${In < p.props.min || In > p.props.max ? ' — هذا المدى لا يناسب المحرك، اختر أوفرلود آخر' : ''}.</p>`;
    if (p.type === 'contactor' && In) return `<p class="prop-note ${p.props.rating < In ? 'bad' : ''}">AC-3 يجب أن يكون ≥ In المحرك (${In.toFixed(1)}A).</p>`;
    if (t.breaker && !t.thermal && In) return `<p class="prop-note">مع محرك: تيار البدء ≈ ${(6 * In).toFixed(0)}A يجب أن يكون أقل من ${({ B: 4, C: 7.5, D: 15 }[p.props.curve] || 7.5)} × ${p.props.rating}A.</p>`;
    return '';
  }
  $('#props').addEventListener('change', e => {
    const k = e.target.dataset.p, p = board.selPart; if (!k || !p) return;
    p.props[k] = PROPS[k][1] === 'num' ? clamp(+e.target.value || PROPS[k][2], PROPS[k][2], PROPS[k][3]) : e.target.value;
    // An overload's dial only turns inside its range, like the real relay.
    if (p.type === 'overload') { const { min, max } = p.props; if (min > max) [p.props.min, p.props.max] = [max, min]; p.props.Ir = clamp(p.props.Ir, p.props.min, p.props.max); }
    board.render(); renderProps(p); savePanel();
  });
  addEventListener('keydown', e => {
    if (/INPUT|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.key === 'Delete' && board.selPart) { board.remove(board.selPart); renderProps(null); }
    if (e.key === 'Escape') { if (board.pending) renderProps(board.selPart); board.pending = null; board.selTerm = null; board.render(); $$('#palette .on').forEach(x => x.classList.remove('on')); }
  });

  $('#examples').innerHTML += Object.keys(PANEL_EXAMPLES).map(k => `<option value="${k}">${k}</option>`).join('');
  $('#examples').onchange = e => { const k = e.target.value; if (!k) return; refName = k; board.load(clone(PANEL_EXAMPLES[k]), true); e.target.value = ''; log(`تم تحميل: ${k}. شغّل القواطع ثم اضغط زر التشغيل.`, 'ok'); };
  $('#btnTidy').onclick = () => { board.arrange(); log('تم ترتيب القطع على السكك وتمديد الأسلاك بينها.', 'ok'); };
  $('#btnReset').onclick = () => { Electric.resetAll(board); log('تمت إعادة ضبط الفيوزات والملفات والأوفرلود.', 'ok'); };
  $('#btnClear').onclick = () => { if (confirm('مسح اللوحة بالكامل؟')) refName = null, board.load({ parts: [{ id: 'X1', type: 'supply', x: 30, y: 20 }], wires: [] }); };
  // Save / open / export (file, PNG, print). Opening a panel also makes it the student's current saved panel.
  SheetIO({ host: $('.page-title .row'), board, kind: 'builder-panel', title: 'لوحة', many: 'لوحات', size: board.size,
    onLoad: d => { refName = null; board.load(d); renderProps(null); localStorage.setItem('builder-panel', JSON.stringify(board.save())); log('تم فتح اللوحة.', 'ok'); } });

  const clone = o => JSON.parse(JSON.stringify(o));
  const fault = Object.prototype.hasOwnProperty.call(PANEL_FAULTS, params.get('fault')) ? PANEL_FAULTS[params.get('fault')] : null;
  const exName = Object.prototype.hasOwnProperty.call(PANEL_EXAMPLES, params.get('ex')) ? params.get('ex') : null;
  if (fault) {
    const d = clone(PANEL_EXAMPLES[fault.ex]);
    board.load(fault.mutate ? fault.mutate(d) : d, true);
    fault.setup(board);
    showFault(params.get('fault'), fault);
  } else if (exName && params.get('task') === '1') showTask(exName);
  else if (exName) board.load(clone(PANEL_EXAMPLES[exName]), true);
  else {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('builder-panel')); } catch {}
    board.load(saved && Array.isArray(saved.parts) ? saved : clone(PANEL_EXAMPLES['تشغيل مباشر DOL']));
    // a ready panel nobody has moved gets the new layout; a panel the student laid out stays as it is
    const stock = Object.values(PANEL_EXAMPLES).some(x => board.parts.every(p => x.parts.some(q => q.id === p.id && q.x === p.x && q.y === p.y)));
    if (stock) board.arrange();
  }
  let refName = exName;
  renderProps(null);

  // Design exercise: the power circuit is ready; the student wires the control circuit and the checker explains mistakes.
  function showTask(name) {
    const ref = PANEL_EXAMPLES[name];
    board.load(PanelCheck.task(ref), ref.wires);
    const box = $('#faultBox'); box.hidden = false;
    box.innerHTML = `<h3>📐 تمرين تصميم: ${name}</h3><p>دائرة القدرة موصولة. صمّم ووصّل <b>دائرة التحكم</b> بنفسك (الأحمر للتحكم والأزرق للنيوترال)، ثم اضغط «تحقق».</p>
      <div class="row"><button class="btn sm pri" id="tCheck">تحقق</button><button class="btn sm" id="tHint">💡 تلميح</button><button class="btn sm" id="tSol">عرض الحل</button></div>
      <div class="msg" id="tRes" hidden></div>`;
    const res = $('#tRes'), say = (html, cls) => { res.hidden = false; res.className = 'msg ' + cls; res.innerHTML = html; };
    const list = r => [...r.wrong.slice(0, 3), ...r.missing.slice(0, 4 - Math.min(3, r.wrong.length))].map(x => `<li>${x.short ? '⚡ ' : ''}${x.text}</li>`).join('');
    $('#tCheck').onclick = () => {
      const r = PanelCheck(ref, board.wires);
      if (r.ok) {
        say('✅ التصميم صحيح 100%. ارفع القواطع وجرّب الأزرار لترى أنه يعمل كما خططت.', 'ok');
        Progress.fault('design:' + name); if (parent !== window) parent.postMessage('design-solved', '*');
        return;
      }
      say(`<b>${r.wrong.length ? `${r.wrong.length} سلك في غير مكانه` : ''}${r.wrong.length && r.missing.length ? ' و ' : ''}${r.missing.length ? `${r.missing.length} توصيلة ناقصة` : ''}:</b><ul>${list(r)}</ul>`, 'bad');
    };
    $('#tHint').onclick = () => {
      const r = PanelCheck(ref, board.wires), x = r.wrong[0] || r.missing[0];
      say(x ? '💡 ' + x.text : '✅ لا أخطاء. اضغط «تحقق».', x ? '' : 'ok');
    };
    $('#tSol').onclick = () => { if (confirm('تحميل الحل الكامل؟ ستفقد توصيلاتك.')) { board.load(clone(ref), true); say('هذا هو الحل. ادرس كل سلك: لماذا هو هنا؟', ''); } };
  }

  // The search, shown on the board by js/guide.js: where to press, which instrument, which points. Never the answer.
  const howTo = f => { const h = f.how, go = (act, at, say, x) => ({ act, at: [at], say, ...x }); return [
    ...(h.press ? [go('hold', `[data-po="${h.press}"]`, `أعطِ أمر التشغيل ${h.press} وراقب: ما الذي يعمل وما الذي يتوقف؟`)] : []),
    go('tap', `#tools [data-tool="${h.tool}"]`, 'اختر أداة الفحص المناسبة من هنا.', { on: true }),
    ...(h.probe ? [{ act: 'look', at: h.probe.map(x => 'term:' + x), say: `قِس بين ${h.probe.join(' و ')}. ما القراءة التي تتوقعها من دائرة سليمة؟` }] : [go('look', 'part:' + h.look, f.hint)]),
    go('look', '#fForm', 'قارن القراءة بما توقعته، ثم اختر السبب الذي يفسّرها.')]; };
  function showFault(id, f) {
    const box = $('#faultBox'); box.hidden = false;
    box.innerHTML = `${f.img ? `<img class="fb-img" src="img/parts/${f.img}.webp" alt="" decoding="async" title="${((window.PART_CREDITS || {})[f.img] || {}).a || ''} · Wikimedia Commons">` : ''}<h3>🔍 ${f.title}</h3><p>${f.story}</p>
      <p class="muted" style="font-size:.85rem">القواطع مرفوعة. شغّل اللوحة، ثم استخدم الملتيميتر والكلامب لتعرف السبب.</p>
      <form id="fForm">${f.choices.map((c, i) => `<label class="choice"><input type="radio" name="ans" value="${i}"> ${c}</label>`).join('')}
      <div class="row" style="margin-top:8px"><button class="btn sm pri">تحقق</button><button type="button" class="btn sm" id="fHint">تلميح</button><button type="button" class="btn sm as-film" data-guide="solve">🎬 كيف أبحث عنه؟</button></div></form>
      <div class="msg" id="fRes" hidden></div>`;
    $('#fHint').onclick = () => {
      const r = $('#fRes'); r.hidden = false; r.className = 'msg'; r.textContent = '💡 ' + f.hint + ' (الأماكن المذكورة تومض الآن في اللوحة)';
      // light up on the board every terminal (K1.A1) and part (K1, F1) the hint names; on a phone the board zooms onto them
      const terms = [...new Set(f.hint.match(/\b[A-Z]{1,2}\d+\.[A-Za-z0-9]+\b/g) || [])].filter(id => board.term(id));
      const byWord = [[/المحرك/, t => t.motor], [/الأوفرلود/, t => t.thermal && !t.breaker], [/الكونتاكتور/, (t, p) => p.type === 'contactor'], [/المؤقت/, (t, p) => /^timer/.test(p.type)]]
        .map(([re, is]) => re.test(f.hint) && board.parts.find(p => is(board.types[p.type] || {}, p))).find(Boolean); // a part named only in words
      const named = (f.hint.match(/\b[A-Z]{1,2}\d+\b/g) || []).find(id => board.parts.some(p => p.id === id)) || (byWord && byWord.id);
      board.guide(terms, false, named || '');
    };
    $('#fForm').onsubmit = e => {
      e.preventDefault();
      const pick = document.querySelector('#fForm input:checked'), r = $('#fRes'); r.hidden = false;
      if (!pick) { r.className = 'msg'; r.textContent = 'اختر إجابة أولاً.'; return; }
      if (+pick.value === f.answer) {
        r.className = 'msg ok'; r.textContent = '✅ صحيح! هذا هو السبب. يمكنك الآن إصلاحه على اللوحة والتأكد أنها تعمل.';
        Progress.fault(id); if (parent !== window) parent.postMessage('fault-solved', '*');
      } else { r.className = 'msg bad'; r.textContent = '✗ ليس هذا. قِس قبل أن تخمّن، واضغط "تلميح" إن احتجت.'; }
    };
  }

  // Ready panel on screen (from the lesson link or the list) = the assistant's reference; a free panel uses the general rules.
  // Closed at first in a design exercise, and not shown in fault exercises: finding the mistake is the exercise.
  if (fault) { $('#assist').hidden = true; (window.COACH ||= []).push(() => [{ id: 'fault', secret: true, exercise: true, title: fault.title, think: 'قبل القياس: ما الذي يعمل وما الذي لا يعمل؟ ارسم طريق التيار إلى القطعة المتوقفة.', hint: fault.hint, fix: 'قِس الجهد نقطة بعد نقطة على هذا الطريق. أول نقطة يختفي عندها الجهد هي مكان العطل، فاختر الإجابة التي تصفها.', go: howTo(fault) }]); }
  else Assistant(board, { el: $('#assist'), ref: () => refName && PANEL_EXAMPLES[refName], P: () => solved && solved.P, on: params.get('task') !== '1' });

  const narrator = Narrator(board), monitor = SysMon(board, $('#sysmon'));
  let flash = null; // short circuit: flash the shorted wires for a few seconds
  // Simulation speed: normal, slow (x0.25), paused, or one 0.1 s step at a time to follow the chain of events.
  let speed = 1, steps = 0;
  $('#speed').onclick = e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    if (b.dataset.s === 'step') { steps++; speed = 0; } else speed = +b.dataset.s;
    $$('#speed button').forEach(x => x.classList.toggle('on', x.dataset.s === String(speed)));
  };
  loop(dt => {
    if (!speed && !steps) { board.live(); return; }
    tick(steps ? (steps--, 0.1) : dt * speed);
  });
  function tick(dt) {
    solved = Electric.solve(board, dt);
    solved.ev.forEach(m => log(m, 'bad'));
    narrator.step().forEach(m => log('💬 ' + m, 'info'));
    board.paint(Electric.wireState(solved.P, Electric.flowNets(board, solved.P)));
    board.live();
    if (solved.short) flash = { ...solved.short, until: performance.now() + 4000 };
    if (flash && performance.now() > flash.until) flash = null;
    board.mark(w => flash && flash.P.f(w.a) === flash.root);
    monitor(dt || 0.1);
  }
})();
