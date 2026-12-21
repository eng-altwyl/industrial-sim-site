/* Logic lab page: lesson list per track, the idea, how to think, a live worked example shown in LAD / FBD / ST /
   Boolean, and an exercise solved in a Ladder editor and checked automatically by LabCheck. */
(() => {
  const D = LabData, done = new Set(JSON.parse(localStorage.getItem('lab-done') || '[]'));
  const saveDone = () => localStorage.setItem('lab-done', JSON.stringify([...done]));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let track = params.get('track') === 'classic' ? 'classic' : 'plc';
  let cur = D[track].find(l => l.id === params.get('l')) || D[track][0];
  let stopLoop = null, editor = null;

  // ---------- read-only Ladder ----------
  const SYM = { no: '┤ ├', nc: '┤/├', p: '┤P├', n: '┤N├', gt: '[ > ]', lt: '[ < ]', eq: '[ = ]', coil: '( )', set: '(S)', reset: '(R)', ton: 'TON', tof: 'TOF', tp: 'TP', tonr: 'TONR', ctu: 'CTU', ctd: 'CTD' };
  const el = (e, lab) => `<span class="el"><span class="sym">${SYM[e.type]}</span><b>${esc(e.addr)}</b><small>${e.k != null ? SYM[e.type].replace(/[[\] ]/g, '') + ' ' + e.k : esc(lab[e.addr] || '')}</small></span>`;
  const out = (o, lab) => !o ? '' : `<span class="out"><span class="sym">${SYM[o.type]}</span><b>${esc(o.addr)}</b><small>${o.preset ? (/^ct/.test(o.type) ? 'PV ' + o.preset : o.preset + ' s') : esc(lab[o.addr] || '')}</small></span>`;
  const ladHtml = (prog, lab) => `<div class="lg-prog">${prog.map((r, i) => `<div class="rung" data-r="${i}"><div class="rail"></div><div class="cols">${r.cols.map(c => `<div class="col ${c.length > 1 ? 'par' : ''}">${c.map(e => el(e, lab)).join('')}</div>`).join('')}</div><div class="line"></div>${out(r.out, lab)}<div class="rail"></div></div>`).join('')}</div>`;

  // The four views of one program, as tabs.
  function views(prog, lab, id) {
    const st = PlcLang.st(prog), bool = prog.map((r, i) => `${i + 1}:  ${PlcLang.bool(r)}`).join('\n');
    return `<div class="tabs lab-vt" data-for="${id}"><button data-v="lad" class="on">LAD · سلّمي</button><button data-v="fbd">FBD · بوابات</button><button data-v="st">ST · نصّي</button><button data-v="bool">معادلة</button></div>
      <div class="lab-v" data-id="${id}" data-v="lad">${ladHtml(prog, lab)}</div>
      <div class="lab-v" data-id="${id}" data-v="fbd" hidden><div class="fbd-wrap">${PlcLang.fbd(prog)}</div></div>
      <div class="lab-v" data-id="${id}" data-v="st" hidden><pre class="st-code" dir="ltr">${esc(st)}</pre></div>
      <div class="lab-v" data-id="${id}" data-v="bool" hidden><pre class="st-code" dir="ltr">${esc(bool)}</pre></div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.lab-vt [data-v]'); if (!b) return;
    const box = b.closest('.lab-vt'), id = box.dataset.for;
    box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    $$(`.lab-v[data-id="${id}"]`).forEach(v => (v.hidden = v.dataset.v !== b.dataset.v));
  });

  // Truth table of a combinational program over its inputs (scanned a few times so M bits settle).
  function truth(prog, inputs, outputs, lab) {
    if (inputs.length > 4) return '';
    const rows = [];
    for (let c = 0; c < 1 << inputs.length; c++) {
      const mem = { bits: {}, timers: {} };
      inputs.forEach((a, i) => (mem.bits[a] = !!((c >> (inputs.length - 1 - i)) & 1)));
      for (let k = 0; k < 4; k++) Ladder.scan(prog, mem, 0.05);
      rows.push(`<tr>${inputs.map(a => `<td>${+mem.bits[a]}</td>`).join('')}${outputs.map(o => `<td class="o${+Ladder.read(o, mem)}">${+Ladder.read(o, mem)}</td>`).join('')}</tr>`);
    }
    return `<table class="tt"><tr>${inputs.map(a => `<th title="${esc(lab[a] || '')}">${a}</th>`).join('')}${outputs.map(o => `<th class="oh" title="${esc(lab[o] || '')}">${o}</th>`).join('')}</tr>${rows.join('')}</table>`;
  }
  const isComb = prog => prog.every(r => r.out && r.out.type === 'coil' && r.cols.flat().every(e => (e.type === 'no' || e.type === 'nc') && !prog.some(q => q.out.addr === e.addr && /^Q/.test(e.addr))));

  // ---------- page ----------
  function renderList() {
    $('#trackTabs').innerHTML = [['plc', 'PLC: Ladder · FBD · ST'], ['classic', 'التحكم الكلاسيكي']].map(([k, t]) => `<button data-t="${k}" class="${k === track ? 'on' : ''}">${t}</button>`).join('');
    $('#lessons').innerHTML = D[track].map((l, i) => `<button data-l="${l.id}" class="${l === cur ? 'on' : ''}${done.has(l.id) ? ' done' : ''}"><span class="n">${done.has(l.id) ? '✓' : i + 1}</span>${esc(l.title)}</button>`).join('');
    const n = D[track].filter(l => done.has(l.id)).length;
    $('#labProgress').innerHTML = `<b>${n} / ${D[track].length}</b> تمرين محلول<div class="bar"><i style="width:${(100 * n) / D[track].length}%"></i></div>`;
  }
  $('#trackTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; track = b.dataset.t; cur = D[track][0]; show(); };
  $('#lessons').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; cur = D[track].find(l => l.id === b.dataset.l); show(); scrollTo({ top: $('#lesson').offsetTop - 70, behavior: 'smooth' }); };

  function show() {
    stopLoop && stopLoop(); renderList();
    history.replaceState(null, '', `?track=${track}&l=${cur.id}`);
    const L = cur, ex = L.ex, X = L.example, idx = D[track].indexOf(L);
    const exLab = { ...ex.labels }, addrs = [...ex.inputs, ...ex.outputs, ...(ex.extra || [])];
    $('#lesson').innerHTML = `
      <article class="card lab-sec"><span class="kicker">الدرس ${idx + 1} من ${D[track].length}</span><h2>${esc(L.title)}</h2>${L.idea}</article>
      <article class="card lab-sec"><h3>🧠 كيف تفكر في هذه المسألة</h3><ol class="lab-steps">${L.think.map(t => `<li>${t}</li>`).join('')}</ol>
        ${L.tricks ? `<div class="lab-trick"><b>💡 تفكير خارج الصندوق</b><ul>${L.tricks.map(t => `<li>${t}</li>`).join('')}</ul></div>` : ''}
        <details class="lab-method"><summary>الطريقة العامة لأي مسألة تحكم (6 خطوات)</summary><ol>${D.METHOD.map(t => `<li>${t}</li>`).join('')}</ol></details></article>
      <article class="card lab-sec"><h3>🔧 مثال محلول: ${esc(X.title)}</h3>
        <p class="muted">جرّب المداخل وشاهد التيار في الأسطر. ثم قارن نفس البرنامج في اللغات الأخرى.</p>
        <div class="lab-demo"><div class="lab-io" id="demoIo">${X.inputs.map(a => `<button class="btn sm lab-in" data-a="${a}">${a}<small>${esc(X.labels[a] || '')}</small></button>`).join('')}
          ${X.outputs.map(a => `<span class="lab-lamp" data-q="${a}"><i></i>${a}<small>${esc(X.labels[a] || '')}</small></span>`).join('')}</div>
          ${views(X.prog, X.labels, 'demo')}
          ${isComb(X.prog) ? `<details class="lab-tt" open><summary>جدول الحقيقة</summary>${truth(X.prog, X.inputs, X.outputs, X.labels)}</details>` : ''}</div></article>
      <article class="card lab-sec lab-ex"><h3>✍️ التمرين ${done.has(L.id) ? '<span class="lab-ok">✓ محلول</span>' : ''}</h3>
        <p class="lab-prompt">${ex.prompt}</p>
        ${ex.circuit ? `<div class="lab-circuit">${ex.outputs.map(o => `<div class="fbd-wrap">${PlcLang.circuit(ex.target[o], o)}</div><p class="muted" dir="ltr">${o} = ${esc(PlcLang.exprText(ex.target[o]))}</p>`).join('')}</div>` : ''}
        <p class="muted" style="font-size:.85rem">العناوين: ${addrs.map(a => `<code>${a}</code> ${esc(exLab[a] || '')}`).join(' · ')}</p>
        <div id="exEditor"></div>
        <div class="row lab-actions"><button class="btn pri" id="btnCheck">✔ تحقق من الحل</button><button class="btn" id="btnHint">💡 تلميح</button><button class="btn" id="btnSol">👁 عرض الحل</button>
          ${D[track][idx + 1] ? `<button class="btn" id="btnNext">الدرس التالي ←</button>` : ''}</div>
        <div id="hint" class="msg" hidden></div><div id="result"></div><div id="solution"></div></article>`;

    // live example
    const mem = { bits: {}, timers: {} }, btns = $$('#demoIo .lab-in');
    btns.forEach(b => {
      if (X.momentary) hold(b, v => (mem.bits[b.dataset.a] = v));
      else b.onclick = () => { mem.bits[b.dataset.a] = !mem.bits[b.dataset.a]; b.classList.toggle('on', mem.bits[b.dataset.a]); };
    });
    const rungs = $$('.lab-v[data-id="demo"][data-v="lad"] .rung'), lamps = $$('#demoIo .lab-lamp');
    let alive = true; stopLoop = () => (alive = false);
    const tick = () => {
      if (!alive) return;
      const st = Ladder.scan(X.prog, mem, 1 / 30);
      window.whyLad = () => ({ prog: X.prog, labels: X.labels, mem, states: st });
      X.prog.forEach((r, ri) => {
        const s = st[ri], ref = rungs[ri]; if (!ref) return;
        const els = $$('.el', ref); let k = 0;
        r.cols.forEach((c, ci) => c.forEach((e, ei) => { const b = els[k++], on = s.els[ci][ei]; b.classList.toggle('closed', on); b.classList.toggle('flow', on && (ci ? s.colStates[ci - 1] : true)); }));
        $('.out', ref)?.classList.toggle('on', s.power);
      });
      lamps.forEach(l => l.classList.toggle('on', !!Ladder.read(l.dataset.q, mem)));
      setTimeout(tick, 1000 / 30);
    };
    tick();

    // exercise editor: only this exercise's addresses
    const groups = [['المداخل', ex.inputs], ['المخارج', ex.outputs]];
    if (ex.extra) groups.push(['ذاكرة / مؤقتات / عدادات', ex.extra]);
    else groups.push(['ذاكرة', ['M0.0', 'M0.1', 'M0.2']]);
    editor = LadderEditor({ el: $('#exEditor'), groups, labels: exLab, key: 'lab-' + L.id, examples: {} });
    let hintN = 0;
    $('#btnHint').onclick = () => { const h = $('#hint'); h.hidden = false; h.className = 'msg'; h.innerHTML = ex.hints.slice(0, ++hintN).map((t, i) => `<div>💡 ${i + 1}. ${esc(t)}</div>`).join(''); if (hintN >= ex.hints.length) $('#btnHint').disabled = true; };
    $('#btnSol').onclick = () => {
      if (!confirm('هل حاولت بنفسك؟ الحل سيوضع في المحرر.')) return;
      editor.load(ex.solution);
      $('#solution').innerHTML = `<h4>الحل بثلاث لغات</h4>${views(ex.solution, exLab, 'sol')}`;
    };
    $('#btnCheck').onclick = () => check(L);
    $('#btnNext') && ($('#btnNext').onclick = () => { cur = D[track][idx + 1]; show(); scrollTo({ top: $('#lesson').offsetTop - 70, behavior: 'smooth' }); });
  }

  function check(L) {
    const ex = L.ex, r = LabCheck.run(ex, editor.program), box = $('#result');
    let html;
    if (r.kind === 'logic') {
      html = `<table class="tt chk"><tr>${ex.inputs.map(a => `<th>${a}</th>`).join('')}${ex.outputs.map(o => `<th class="oh">${o} المطلوب</th><th class="oh">${o} برنامجك</th>`).join('')}<th></th></tr>` +
        r.rows.map(row => `<tr class="${row.ok ? '' : 'bad'}">${ex.inputs.map(a => `<td>${+row.bits[a]}</td>`).join('')}${ex.outputs.map(o => `<td>${+row.want[o]}</td><td>${+row.got[o]}</td>`).join('')}<td>${row.ok ? '✓' : '✗'}</td></tr>`).join('') + '</table>';
      html = (r.ok ? `<div class="msg ok">✅ ممتاز! برنامجك صحيح في كل الاحتمالات (${r.rows.length}).</div>` : `<div class="msg bad">✗ برنامجك يختلف عن المطلوب في ${r.rows.filter(x => !x.ok).length} من ${r.rows.length} احتمالات. الأسطر الحمراء تبين أين.</div>`) + html;
    } else {
      html = `<ol class="lab-run">${r.steps.map(s => `<li class="${s.ok ? 'ok' : 'bad'}"><b>${s.ok ? '✓' : '✗'}</b> ${esc(s.note || 'خطوة')}${Object.keys(s.expect || {}).length ? ` <span class="muted">— المطلوب: ${Object.entries(s.expect).map(([a, v]) => `${a}=${+v}`).join(' ')}${s.ok ? '' : ` · برنامجك: ${Object.entries(s.got).map(([a, v]) => `${a}=${+v}`).join(' ')}`}</span>` : ''}</li>`).join('')}</ol>`;
      html = (r.ok ? `<div class="msg ok">✅ ممتاز! برنامجك نجح في كل خطوات الاختبار (${r.steps.length}).</div>` : `<div class="msg bad">✗ برنامجك فشل في الخطوة: «${esc(r.fail.note || '')}». جرّب الحالة بنفسك وفكر لماذا.</div>`) + html;
    }
    box.innerHTML = html;
    if (r.ok && !done.has(L.id)) { done.add(L.id); saveDone(); renderList(); $('.lab-ex h3').insertAdjacentHTML('beforeend', ' <span class="lab-ok">✓ محلول</span>'); }
  }

  show();
})();
