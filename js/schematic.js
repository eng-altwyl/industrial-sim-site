(() => {
  const TY = SYMBOLS, tags = Object.create(null);
  const owner = q => TY[q.type].coil || TY[q.type].thermal;
  // Drop the state of tags no coil / overload owns any more (deleted or renamed), so their contacts fall back open;
  // warn when two coils share a tag (the last one would win).
  let lastDup = '';
  function syncTags() {
    board.parts.forEach(p => (p.tags = tags));
    for (const k in tags) if (!board.parts.some(q => owner(q) && q.props.tag === k)) delete tags[k];
    const seen = {}, dup = board.parts.filter(q => TY[q.type].coil && (seen[q.props.tag] = (seen[q.props.tag] || 0) + 1) > 1).map(q => q.props.tag);
    if (dup.join() !== lastDup && dup.length) log(`⚠ أكثر من ملف يحمل الاسم ${[...new Set(dup)].join('، ')}. لكل ملف اسم واحد، والتلامسات تأخذ اسم ملفها.`, 'bad');
    lastDup = dup.join();
  }
  const GRID = `<defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#cbd5e1"/></pattern></defs>
    <rect width="1100" height="760" fill="#fff"/><rect width="1100" height="760" fill="url(#g)"/>
    <rect x="6" y="6" width="1088" height="748" fill="none" stroke="#301A4B" stroke-width="2"/>`;
  const PROPS = {
    tag: ['الاسم (مثل K1)', 'text'], t: ['الزمن (ث)', 'num', 0.5, 60, 0.5], Ir: ['ضبط Ir (A)', 'num', 0.5, 40, 0.5],
    rating: ['التيار المقنن (A)', 'num', 1, 63, 1], kW: ['القدرة (kW)', 'num', 0.37, 30, 0.1], load: ['الحمل %', 'num', 0, 200, 5], color: ['اللون', 'sel'],
  };
  const COLORS = [['green', 'أخضر'], ['red', 'أحمر'], ['amber', 'أصفر'], ['white', 'أبيض'], ['blue', 'أزرق']];
  const logEl = $('#log');
  const log = (m, cls = '') => { logEl.insertAdjacentHTML('afterbegin', `<div class="${cls}"></div>`); logEl.firstChild.textContent = m; while (logEl.children.length > 60) logEl.lastChild.remove(); };
  let solved = null, meterA = null;

  const board = WireBoard({
    svg: $('#sheet'), types: TY, editable: true, ortho: true, background: GRID,
    onChange: () => { syncTags(); localStorage.setItem('schematic', JSON.stringify(board.save())); PartInfo.refresh(board); },
    onAdd: p => { if (owner(p)) p.props.tag = p.id; }, // a new coil K2 is named K2, not K1
    onSelect: renderProps,
    onWhy: p => solved && whyNot(board, solved.P, p).forEach(m => log('🔎 ' + m, 'info')),
    onCtl: () => { if (!speed) tick(0.1); }, // paused: a pressed button still gets one step, so momentary inputs can be stepped
    onMeter: (id, tool) => meter(id, tool),
  });
  // operating buttons under the board, one per breaker / button / switch on it (js/panel-ops.js)
  if (window.PanelOps) PanelOps(board, $('.board-scroll'), (p, d) => { if (!speed && d) tick(0.1); });
  const meter = Instruments(board, () => solved, (d, info) => { $('#lcd').textContent = d; $('#meterInfo').textContent = info; });
  board.color = '#111111';

  const cats = {};
  Object.entries(TY).forEach(([k, t]) => (cats[t.cat] ||= []).push([k, t]));
  $('#palette').innerHTML = '<h3>الرموز</h3>' + Object.entries(cats).map(([c, list]) => `<div class="pal-cat">${c}</div>` + list.map(([k, t]) => `<button data-type="${k}">${t.name}</button>`).join('')).join('');
  $('#palette').onclick = e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    board.pending = board.pending === b.dataset.type ? null : b.dataset.type;
    $$('#palette [data-type]').forEach(x => x.classList.toggle('on', x.dataset.type === board.pending));
    if (board.pending) $('#props').innerHTML = PartInfo.preview(TY, board.pending); else renderProps(board.selPart);
  };
  $('#sheet').addEventListener('pointerup', () => setTimeout(() => !board.pending && $$('#palette .on').forEach(x => x.classList.remove('on'))));
  $('#tools').onclick = e => { const b = e.target.closest('[data-tool]'); if (!b) return; board.tool = b.dataset.tool; meterA = null; $$('#tools button').forEach(x => x.classList.toggle('on', x === b)); };

  function renderProps(p) {
    const el = $('#props');
    if (!p) { el.innerHTML = '<p class="muted" style="margin:0">اختر رمزاً لعرض خصائصه. الملف وتلامساته يجب أن تحمل نفس الاسم.</p>'; return; }
    const t = TY[p.type];
    el.innerHTML = `<b>${p.id} — ${t.name}</b>` + Object.keys(t.props || {}).map(k => {
      const [lab, kind, a, b, c] = PROPS[k];
      const inp = kind === 'num' ? `<input type="number" data-p="${k}" value="${p.props[k]}" min="${a}" max="${b}" step="${c}">`
        : kind === 'text' ? `<input data-p="${k}" value="${p.props[k]}" maxlength="8" style="width:90px">`
        : `<select data-p="${k}">${COLORS.map(([v, l]) => `<option value="${v}" ${p.props[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
      return `<label class="prop">${lab} ${inp}</label>`;
    }).join('') + `<button class="btn sm danger" id="delPart" style="margin-top:8px">حذف الرمز</button>` + PartInfo.panel(board, p);
    $('#delPart').onclick = () => { board.remove(p); renderProps(null); };
  }
  $('#props').addEventListener('change', e => {
    const k = e.target.dataset.p, p = board.selPart; if (!k || !p) return;
    const [, kind, a, b] = PROPS[k];
    if (kind === 'num') p.props[k] = clamp(+e.target.value || a, a, b);
    else if (kind === 'text') { const v = e.target.value.toUpperCase(); if (/^[A-Z0-9]{1,8}$/.test(v)) p.props[k] = v; else e.target.value = p.props[k]; }
    else p.props[k] = e.target.value;
    board.render(); syncTags(); localStorage.setItem('schematic', JSON.stringify(board.save()));
  });
  addEventListener('keydown', e => {
    if (/INPUT|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.key === 'Delete' && board.selPart) { board.remove(board.selPart); renderProps(null); }
    if (e.key === 'Escape') { board.pending = null; board.selTerm = null; board.render(); }
  });

  const clone = o => JSON.parse(JSON.stringify(o));
  $('#examples').innerHTML += Object.keys(SCHEMATIC_EXAMPLES).map(k => `<option value="${k}">${k}</option>`).join('');
  $('#examples').onchange = e => {
    const k = e.target.value; if (!k) return;
    for (const t in tags) delete tags[t];
    board.load(clone(SCHEMATIC_EXAMPLES[k])); narrator.reset(); e.target.value = '';
    log(`تم تحميل: ${k}. ارفع القاطعين Q1 و Q2 (اضغط ذراعيهما) ثم اضغط رأس زر التشغيل S1.`, 'ok');
  };
  $('#btnReset').onclick = () => { Electric.resetAll(board); log('تمت إعادة ضبط الأعطال.', 'ok'); };
  $('#btnClear').onclick = () => { if (confirm('مسح الورقة؟')) { for (const t in tags) delete tags[t]; board.load({ parts: [{ id: 'X1', type: 'sSupply', x: 40, y: 20 }], wires: [] }); } };

  const narrator = Narrator(board);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('schematic')); } catch {}
  board.load(saved && Array.isArray(saved.parts) ? saved : clone(SCHEMATIC_EXAMPLES['تشغيل مباشر DOL']));
  renderProps(null);
  Assistant(board, { el: $('#assist'), P: () => solved && solved.P });
  // Save / open / export (file, PNG, print). Opening a drawing also makes it the current autosaved sheet.
  SheetIO({ host: $('.page-title .row'), board, kind: 'schematic', title: 'مخطط', many: 'مخططات', size: [1100, 760],
    onLoad: d => { for (const t in tags) delete tags[t]; board.load(d); narrator.reset(); renderProps(null); syncTags(); localStorage.setItem('schematic', JSON.stringify(board.save())); } });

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
  }
})();
