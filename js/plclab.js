/* PLC workshop page: the trainee wires the PLC and the field devices on the board, writes the Ladder program, and
   tests the machine. The assistant (js/coach.js) gets the mistakes (PLCLab.issues) and the next steps (assistAll),
   and the board lights up the two terminals of the next wire. Projects and checks: js/plclab-core.js. */
(() => {
  const L = window.PLCLab, TY = Electric.TYPES;
  const COL = { L1: '#8b4513', L2: '#1f2937', L3: '#6b7280', N: '#2563eb', PE: '#16a34a', C: '#dc2626', D: '#0891b2' };
  const NAME = { L1: 'L1 بني', L2: 'L2 أسود', L3: 'L3 رمادي', N: 'N أزرق', PE: 'PE أخضر/أصفر', C: 'تحكم 230V أحمر', D: '24V DC تركوازي' };
  const done = () => { try { return JSON.parse(localStorage.getItem('plclab-done') || '{}'); } catch { return {}; } };
  let tickN = 0, pj = L.PROJECTS[0], chal = false, last = null, mem = { bits: {}, timers: {} }, editor = null, fails = 0;
  const key = () => pj.id + (chal ? '-c' : '');
  const partsOf = () => [...pj.parts, ...(chal ? pj.challenge.extraParts || [] : [])];
  const stepsOf = () => [...pj.steps, ...(chal ? pj.challenge.extraSteps || [] : [])];
  const msgEl = $('#lmsg'), msg = (m, cls = '') => { if (msgEl.textContent !== m) { msgEl.textContent = m; msgEl.className = 'msg ' + cls; } };

  const board = WireBoard({
    svg: $('#wiring'), types: TY, editable: false, ortho: true, lane: 5, stub: 16,
    plate: true,
    onChange: () => { localStorage.setItem('plclab-w-' + key(), JSON.stringify(board.wires)); last = null; renderGuide(); renderKit(); },
  });
  $('#colors').innerHTML = Object.entries(COL).map(([k, c]) => `<button class="wc ${c === board.color ? 'on' : ''}" title="${NAME[k]}" data-c="${c}" style="--c:${c}"></button>`).join('');
  $('#colors').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; board.pickColor(b.dataset.c); $$('#colors .wc').forEach(x => x.classList.toggle('on', x === b)); };

  function load(i, challenge) {
    pj = L.PROJECTS[i]; chal = !!challenge; last = null; fails = 0; mem = { bits: {}, timers: {} };
    localStorage.setItem('plclab-p', pj.id);
    let w = []; try { w = JSON.parse(localStorage.getItem('plclab-w-' + key())) || []; } catch {}
    const ids = new Set(partsOf());
    w = w.filter(x => x && ids.has(String(x.a).split('.')[0]) && ids.has(String(x.b).split('.')[0]));
    board.load({ parts: partsOf().map(id => { const [type, x, y, props] = L.LAYOUT[id]; return { id, type, x, y, props }; }), wires: w }, stepsOf().map(([a, b]) => ({ a, b })));
    editor = LadderEditor({ el: $('#editor'), key: 'plclab-prog-' + key(), labels: Object.fromEntries(pj.io.map(([a, d, t]) => [a, `${d} ${t}`])),
      groups: [['المداخل I', Electric.PLC_IO.IN], ['المخارج Q', Electric.PLC_IO.OUT], ['ذاكرة M', ['M0.0', 'M0.1', 'M0.2', 'M0.3', 'M0.4', 'M0.5', 'M0.6', 'M0.7']], ['مؤقتات T', ['T1', 'T2', 'T3', 'T4']], ['عدادات C', ['C1', 'C2']]], kit: false, onView: () => renderKit() });
    $('#btnSol').hidden = true; $('#result').innerHTML = '';
    $$('#projects button').forEach((b, j) => b.classList.toggle('on', j === i));
    const ab = $$('#projects button')[i]; // phones: the tabs are one swiped row, so bring the open exercise into it
    if (ab && matchMedia('(max-width:760px)').matches) { const row = ab.parentElement; row.scrollLeft += ab.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - ab.offsetWidth) / 2; }
    renderCard(); renderGuide(); renderKit(); intro();
    msg(`📋 ${chal ? 'التحدي' : 'المشروع'}: ${pj.title}. ارفع القاطعين ثم ابدأ بالخطوات المضيئة على اللوحة.`, 'ok');
  }

  // 🧰 What the program needs, above the Ladder editor: the I/O at the addresses this trainee actually wired (each chip
  // lights with its live state), the memory / timers / counters, and the instructions (ticked once the program uses
  // them). A click readies that instruction or address in the editor. In a challenge the tools wait behind a button.
  const MEAN = { no: 'تلامس مفتوح: يمر عندما يكون العنوان 1', nc: 'تلامس مغلق: يمر عندما يكون العنوان 0', p: 'حافة صاعدة: نبضة لحظة التحول إلى 1', n: 'حافة هابطة: نبضة لحظة التحول إلى 0',
    gt: 'مقارنة: القيمة أكبر من', lt: 'مقارنة: القيمة أصغر من', eq: 'مقارنة: القيمة تساوي', coil: 'ملف: يتبع حالة السطر', set: 'تثبيت: يبقى 1 حتى Reset', reset: 'إلغاء التثبيت أو تصفير مؤقت/عداد',
    ton: 'تأخير تشغيل', tof: 'تأخير فصل', tp: 'نبضة بطول ثابت', tonr: 'مؤقت تراكمي يحفظ الزمن', ctu: 'عداد تصاعدي', ctd: 'عداد تنازلي' };
  const ICON = { pbNO: '🟢', pbNC: '🔴', estop: '🛑', sel2: '🎛', sel3: '🎛', limit: '📍', float: '🛟', thermo: '🌡', overload: '🔥', lamp: '💡', buzzer: '🔔', contactor: '⚙️', fan: '🌀' };
  const usesOf = prog => new Set(prog.flatMap(r => [...r.cols.flat().map(e => e.type), r.out && r.out.type]).filter(Boolean));
  function renderKit() {
    if (!editor) return; // the board loads (and reports a change) before the first editor exists
    const c = pj.challenge, sol = chal ? c.solution : pj.solution, rm = L.equiv(board, stepsOf()).remap, e = s => String(s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
    const io = [...pj.io];
    if (chal) (c.extraSteps || []).forEach(([a, b]) => { const pl = [a, b].find(x => /^PL1\.[IQ]0\.\d$/.test(x)), d = [a, b].find(x => !x.startsWith('PL1.')); if (pl && d && !io.some(([x]) => x === pl.slice(4))) io.push([pl.slice(4), d.split('.')[0], 'التحدي']); });
    const chip = (addr, id, t) => { const at = rm[addr] || addr, ty = (L.LAYOUT[id] || [])[0];
      return `<button type="button" class="kit-c${at[0] === 'Q' ? ' q' : ''}" data-a="${at}" title="${e(t)}${rm[addr] ? ` (وصّلته على ${at} بدل ${addr})` : ''}"><i></i>${ICON[ty] || ''}<code>${at}</code> ${e(id)} ${e(t)}</button>`; };
    const addrs = [...new Set(sol.flatMap(r => [...r.cols.flat().map(x => x.addr), r.out && r.out.addr]).filter(a => /^(M|T|C)/.test(a || '')))].sort();
    const outOf = a => sol.map(r => r.out).find(o => o && o.addr === a && o.type !== 'reset');
    const mems = addrs.map(a => { const o = outOf(a), what = /^M/.test(a) ? 'ذاكرة' : o ? `${editor.sym(o.type)} ${o.preset}${/^ct/.test(o.type) ? '' : 's'}` : '';
      return `<button type="button" class="kit-c" data-a="${a}"${o && !/^M/.test(a) ? ` data-tt="${o.type}"` : ''} title="${e(o ? MEAN[o.type] : 'بت ذاكرة داخلية')}"><code>${a}</code> ${e(what)}</button>`; }).join('');
    const tools = [...usesOf(sol)].map(t => `<button type="button" class="kit-c" data-t="${t}" title="${e(MEAN[t] || '')}"><code>${editor.sym(t)}</code> ${e((MEAN[t] || '').split(':')[0])}</button>`).join('');
    const inner = `${mems ? `<div class="kit-row"><span>ذاكرة ومؤقتات</span>${mems}</div>` : ''}<div class="kit-row"><span>التعليمات</span>${tools}</div>`;
    $('#kit').innerHTML = `<div class="kit-h"><b>🧰 ما تحتاجه لبرمجة ${chal ? 'التحدي' : 'هذا التمرين'}</b><small>اضغط أي قطعة لتجهزها في المحرر. لمبة كل عنوان تضيء مع حالته الحية، و ✓ تظهر عندما يستخدم برنامجك التعليمة.</small></div>
      <div class="kit-row"><span>المداخل والمخارج</span>${io.map(([a, d, t]) => chip(a, d, t)).join('')}</div>
      ${chal ? `<details><summary>🔒 فكّر أولاً… ثم اكشف أدوات التحدي</summary>${inner}</details>` : inner}`;
    liveKit();
  }
  function liveKit() {
    if (!editor) return; const used = usesOf(editor.program);
    $$('#kit [data-a]').forEach(b => { const a = b.dataset.a, on = /^T|^C/.test(a) ? !!(mem.timers[a] && mem.timers[a].dn) : !!mem.bits[a]; b.classList.toggle('on', on); });
    $$('#kit [data-t]').forEach(b => b.classList.toggle('done', used.has(b.dataset.t)));
  }
  $('#kit').onclick = ev => { const b = ev.target.closest('[data-a],[data-t]'); if (!b || !editor) return;
    editor.pick(b.dataset.t || b.dataset.tt || null, b.dataset.a || null); // a timer chip readies its timer type with its address
    $('#editor').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };

  // The assistant explains each project the first time it is opened in this visit, then steps aside (js/coach.js).
  function intro() {
    const seen = (sessionStorage.getItem('plclab-intro') || '').split(','); if (seen.includes(key())) return;
    sessionStorage.setItem('plclab-intro', [...seen, key()].join(','));
    const html = `<p>👋 <b>${pj.icon} ${chal ? 'التحدي' : 'المشروع'}: ${pj.title}</b></p><p>${chal ? pj.challenge.text : pj.where}</p>
      <p><b>كيف تشتغل هنا؟</b></p><ol><li>🔌 وصّل الأسلاك: الطرفان المضيئان على اللوحة هما السلك التالي، وتحتهما لماذا.</li><li>⬆ ارفع ذراع القاطعين لتصل الكهرباء.</li>
      <li>🪜 اكتب البرنامج تحت اللوحة. التلميح والعناوين في البطاقة على اليمين.</li><li>▶ اضغط «اختبر عملي»: أضغط الأزرار بنفسي وأتأكد من الآلة.</li></ol>
      <p class="muted">سأغلق الآن وأراقبك. أي خطأ ألاحظه أشرحه لك، واضغط 🤖 متى احتجتني.</p>`;
    if (window.coachShow) window.coachShow(html); else window.coachIntro = html; // the assistant loads after the page
  }

  function renderCard() {
    const d = done(), c = pj.challenge;
    $('#pj').innerHTML = `<p class="muted">${pj.level} ${d[pj.id] ? '· ✅ أنجزته' : ''}${d[pj.id + '-c'] ? ' · 🏆 والتحدي' : ''}</p><h3>${pj.icon} ${chal ? 'تحدٍّ: ' : ''}${pj.title}</h3>
      <p><b>🏭 أين ومتى تُستخدم؟</b> ${pj.where}</p><p><b>🧠 كيف يفكر المهندس؟</b> ${pj.think}</p>
      <table><tr><th>العنوان</th><th>القطعة</th><th>وظيفتها</th></tr>${pj.io.map(([a, id, t]) => `<tr><td><b>${a}</b></td><td>${id} — ${(TY[(L.LAYOUT[id] || [])[0]] || {}).name || ''}</td><td>${t}</td></tr>`).join('')}</table>
      ${chal ? `<p class="tip">🚀 ${c.text}</p>` : `<details><summary>💡 تلميح البرنامج</summary><ol>${pj.program.map(x => `<li>${x}</li>`).join('')}</ol></details>`}
      <p class="muted">الاختبار يضغط الأزرار بنفسه ويتأكد من الآلة: ${(chal ? c.test : pj.test).filter(s => s.say).map(s => s.say).join('، ')}.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap">${chal ? '<button class="btn sm" type="button" data-go="base">↩ رجوع للمشروع</button>' : `<button class="btn sm" type="button" data-go="chal" ${d[pj.id] ? '' : 'disabled title="أنجز المشروع أولاً"'}>🚀 التحدي: فكّر خارج الصندوق</button>`}</div>`;
  }
  $('#pj').onclick = e => { const b = e.target.closest('[data-go]'); if (b && !b.disabled) load(L.PROJECTS.indexOf(pj), b.dataset.go === 'chal'); };

  const breakersOff = () => board.parts.filter(p => TY[p.type].breaker && !p.st.on).map(p => p.id);
  // The next wire: both terminals glow, with why it is there and which colour to use.
  // The wiring choices that differ from the drawing but are right: said once, so the trainee knows why they count.
  function notes(eq) {
    const out = [], ph = ['L1', 'L2', 'L3'].find(l => eq.f('X1.' + l) === eq.f('Q2.1'));
    if (ph && ph !== 'L1') out.push(`أخذت تغذية التحكم من ${ph} بدل L1: صحيح، أي فاز مع النيوترال = 230V. المهم أن يرجع كل حمل إلى N.`);
    if (!ph && ['Q1.2', 'Q1.4', 'Q1.6'].some(x => eq.f(x) === eq.f('Q2.1'))) out.push('أخذت تغذية التحكم من بعد القاطع الرئيسي Q1: صحيح ومستخدم كثيراً، وعندها يفصل Q1 التحكم والقدرة معاً.');
    for (const [want, is] of Object.entries(eq.remap)) out.push(`${eq.remapDev[want]} على ${is} بدل ${want}: صحيح كهربائياً، فقط اكتب ${is} في البرنامج مكان ${want}.`);
    const cyc = ['Q1.1', 'Q1.3', 'Q1.5'].map(x => ['L1', 'L2', 'L3'].find(l => eq.f('X1.' + l) === eq.f(x)));
    if (cyc.every(Boolean) && cyc.join() !== 'L1,L2,L3' && !eq.reversed) out.push(`ترتيب الفازات على Q1 (${cyc.join('-')}) دوري: صحيح، واتجاه الدوران لم يتغير.`);
    return out.length ? `<p class="muted">ℹ️ ${out.join('<br>ℹ️ ')}</p>` : '';
  }
  function renderGuide() {
    const eq = L.equiv(board, stepsOf()), miss = eq.missing, all = stepsOf().length;
    if (!miss.length) {
      const off = breakersOff();
      board.guide([], false, off[0] || '');
      const html = `<p>✅ <b>التوصيل كامل (${all} سلكاً).</b> ${off.length ? `ارفع ${off.join(' و ')} بالضغط على الذراع المضيء لتصل الكهرباء، ثم ` : ''}اكتب البرنامج تحت اللوحة واضغط «▶ اختبر عملي»، وجرّب الأزرار بيدك أيضاً.</p>${notes(eq)}`;
      if ($('#guide').dataset.h !== html) { $('#guide').innerHTML = html; $('#guide').dataset.h = html; }
      return;
    }
    $('#guide').dataset.h = '';
    const [a, b, why, c] = miss[0].map((x, i) => (i < 2 ? eq.m(x) : x)), n = all - miss.length + 1; // the terminals as this trainee oriented the part
    board.guide([a, b], true);
    const nm = t => { const id = t.split('.')[0], ty = (L.LAYOUT[id] || [])[0]; return `<b>${t}</b> (${(TY[ty] || {}).name || id})`; };
    $('#guide').innerHTML = `<p>🔌 <b>الخطوة ${n} من ${all}:</b> وصّل ${nm(a)} مع ${nm(b)} — اللون: ${NAME[c] || ''}.</p>${why ? `<p class="muted">لماذا؟ ${why}</p>` : ''}<p class="muted">اضغط الطرفين المضيئين على اللوحة. «⚡ وصّل القدرة لي» يكمل أسلاك القدرة فتركّز على الـ PLC.</p>${notes(eq)}`;
  }
  $('#btnPower').onclick = () => { stepsOf().filter(([a, b, , c]) => /^(L1|L2|L3|PE)$/.test(c) && !/PL1|Q2/.test(a + b)).forEach(([a, b, , c]) => board.connect(a, b, COL[c])); board.render(); localStorage.setItem('plclab-w-' + key(), JSON.stringify(board.wires)); renderGuide(); };
  $('#btnClear').onclick = () => board.clearWires();
  $('#btnReset').onclick = () => { board.parts.forEach(p => { p.st = { on: p.st.on }; }); mem = { bits: {}, timers: {} }; msg('تمت إعادة الضبط.', 'ok'); };

  // The test: presses the buttons on a copy of the board and checks the machine; explains the first step that fails.
  $('#btnTest').onclick = () => {
    const t = chal ? pj.challenge.test : pj.test;
    last = L.runTest(board, editor.program, t);
    if (last.ok) {
      const d = done(); d[key()] = 1; localStorage.setItem('plclab-done', JSON.stringify(d)); fails = 0;
      $('#result').innerHTML = `<div class="msg ok">🏆 ${chal ? 'نجحت في التحدي! فكّرت خارج الصندوق.' : 'نجح الاختبار: الدائرة والبرنامج يعملان كما في المصنع.'} ${chal ? '' : 'جرّب الآن «🚀 التحدي».'}</div>`;
      renderCard();
    } else {
      fails++; $('#btnSol').hidden = fails < 2;
      const miss = L.missing(board, stepsOf()).length, why = L.issues(board, editor.program, { ...pj, steps: stepsOf(), solution: chal ? pj.challenge.solution : pj.solution }).find(i => /^(inv|io|nw)/.test(i.id));
      $('#result').innerHTML = `<div class="msg bad">✗ ${last.say || 'خطوة ' + (last.step + 1)}: المتوقع أن ${last.id} ${L.word(last.id, last.want)}، لكنه ${L.word(last.id, last.got)}.${miss ? ` بقي ${miss} سلكاً لم يوصل.` : ''}${why ? ` <b>السبب:</b> ${why.title}. ${why.fix}` : ' افتح المساعد 🤖 ليساعدك تفكر.'}</div>`;
    }
  };
  $('#btnSol').onclick = () => { editor.load(chal ? pj.challenge.solution : pj.solution); msg('هذا حل نموذجي. اقرأ كل سطر وقارنه بما كتبت، ثم اختبر.', 'ok'); };

  $('#projects').innerHTML = L.PROJECTS.map((p, i) => `<button type="button" data-i="${i}">${p.icon} ${p.title}</button>`).join('');
  $('#projects').onclick = e => { const b = e.target.closest('[data-i]'); if (b) load(+b.dataset.i, false); };

  // Click a part: its info card (js/parts-info.js) says why it is on this exercise's board and which address it has.
  window.partWhy = p => {
    const io = pj.io.filter(([, id]) => id === p.id), wire = p.type !== 'plc' && stepsOf().find(([a, b]) => [a, b].some(x => x.startsWith(p.id + '.')) && [a, b].some(x => /^PL1\.[IQ]0\.\d$/.test(x)));
    const rm = L.equiv(board, stepsOf()).remap, at = a => (rm[a] ? `${rm[a]} (كما وصّلته، بدل ${a})` : a); // the address this trainee actually wired
    const addr = wire && [wire[0], wire[1]].find(x => x.startsWith('PL1.')).slice(4); // a challenge's extra part is not in the table
    return [io.length ? `في «${pj.title}» هو ${io.map(([a, , t]) => `${t} على العنوان ${at(a)}`).join('، و')}.` : addr ? `في هذا التمرين عنوانه في البرنامج ${at(addr)}.` : '', L.ROLE[p.id] || ''].filter(Boolean).join(' ');
  };
  // The page's assistant: dangers and mistakes, and what is left to do (the next wire glows on the board).
  (window.COACH ||= []).push(() => L.issues(board, editor ? editor.program : [], { ...pj, steps: stepsOf(), solution: chal ? pj.challenge.solution : pj.solution }, last)); // the challenge's extra wires and program too
  window.guideBoard = board; // js/guide.js zooms it on a phone
  window.assistAll = () => {
    const miss = L.missing(board, stepsOf());
    if (miss.length) return miss.map(([a, b, why]) => ({ kind: 'wire', a, b, text: `وصّل ${a} مع ${b}`, why: why || 'جزء من الدائرة.' }));
    const off = breakersOff(); if (off.length) return [{ kind: 'do', part: off[0], text: `ارفع ذراع القاطع ${off.join(' و ')}`, why: 'التوصيل كامل، لكن الكهرباء لا تصل إلى الدائرة قبل رفع القاطع.' }];
    if (!last || !last.ok) return [{ kind: 'do', text: 'اكتب البرنامج ثم اضغط «▶ اختبر عملي»', el: '#editor .rungs', why: (chal ? pj.challenge.text : pj.program.join(' ')) }];
    return [{ kind: 'done', text: chal ? 'أنجزت التحدي' : 'المشروع يعمل', why: chal ? 'اختر مشروعاً آخر من الأعلى.' : 'جرّب «🚀 التحدي» لتفكر خارج الصندوق.' }];
  };

  // Something burnt: the part smokes on the board (js/wireboard.js) and the assistant opens by itself with why it burns
  // in reality and the cause in this wiring (the first danger it finds). Once per burn until «إعادة ضبط».
  const told = new Set();
  function burnt(m) {
    if (told.has(m) || !window.coachShow) return; told.add(m);
    const b = L.burnWhy(m), cause = L.issues(board, editor.program, { ...pj, steps: stepsOf() }).find(i => /^(ac|v400|dcshort|no1)/.test(i.id));
    const e = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    window.coachShow(`<p>🔥 <b>${e(b.title)}!</b></p><p><b>ليش احترقت؟</b> ${e(b.why)}</p>${cause ? `<p><b>🔎 السبب في توصيلك:</b> ${e(cause.title)}. ${e(cause.fix)}</p>` : ''}${b.real ? `<p class="muted">🏭 ${e(b.real)}</p>` : ''}<p>بعد التصحيح اضغط «إعادة ضبط» لتبديل القطعة المحروقة.</p>`, 45000, '✓ فهمت');
  }
  $('#btnReset').addEventListener('click', () => told.clear());

  loop(dt => {
    if (!editor) return;
    L.tick(board, editor.program, mem, dt).forEach(m => { msg(m, 'bad'); if (/^(🔥|💥)/.test(m)) burnt(m); });
    // A button or sensor worked by hand while a breaker is down: nothing can happen, so say why (like a dead panel on site).
    const off = breakersOff();
    if (off.length && board.parts.some(p => p.st.pressed || p.st.act || p.st.pos)) msg(`⚡ لا توجد كهرباء: ${off.join(' و ')} مفصول. ارفع الذراع المضيء أولاً، ثم جرّب.`, 'bad');
    if (mem.states) editor.live(mem, mem.states);
    board.live();
    if ((tickN = (tickN + 1) % 20) === 0) renderGuide(); // breakers raised or lowered by hand
    if (tickN % 5 === 0) liveKit(); // the I/O chips follow the machine
  });
  const saved = localStorage.getItem('plclab-p'), i0 = L.PROJECTS.findIndex(p => p.id === saved); // older visits saved an index: start at the first
  load(i0 >= 0 ? i0 : 0, false);
})();
