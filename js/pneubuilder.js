(() => {
  const TY = Pneu.TYPES;
  const GRID = `<defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#cbd5e1"/></pattern></defs>
    <rect width="1100" height="760" fill="#fff"/><rect width="1100" height="760" fill="url(#g)"/><rect x="6" y="6" width="1088" height="748" fill="none" stroke="#301A4B" stroke-width="2"/>`;
  const PROPS = { p: ['الضغط (bar)', 'num', 1, 10, 0.5], open: ['فتحة الخانق %', 'num', 5, 100, 5], cyl: ['الأسطوانة (مثل A1)', 'text'], end: ['النهاية', 'sel'] };
  const logEl = $('#log');
  const log = (m, cls = '') => { logEl.insertAdjacentHTML('afterbegin', `<div class="${cls}"></div>`); logEl.firstChild.textContent = m; while (logEl.children.length > 60) logEl.lastChild.remove(); };
  let solved = null;

  const board = WireBoard({
    svg: $('#sheet'), types: TY, editable: true, ortho: true, background: GRID, autoColor: false, // air lines, not electrical wires
    onChange: () => { localStorage.setItem('pneu-circuit', JSON.stringify(board.save())); PartInfo.refresh(board); },
    onSelect: renderProps,
    onCtl: () => { if (!speed) tick(0.1); }, // paused: pressing a valve button still gets one step
  });
  board.color = '#64748b';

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

  function renderProps(p) {
    const el = $('#props');
    if (!p) { el.innerHTML = '<p class="muted" style="margin:0">اختر رمزاً لعرض خصائصه.</p>'; return; }
    const t = TY[p.type];
    el.innerHTML = `<b>${p.id} — ${t.name}</b>` + Object.keys(t.props || {}).map(k => {
      const [lab, kind, a, b, c] = PROPS[k];
      const inp = kind === 'num' ? `<input type="number" data-p="${k}" value="${p.props[k]}" min="${a}" max="${b}" step="${c}">`
        : kind === 'text' ? `<input data-p="${k}" value="${p.props[k]}" maxlength="6" style="width:80px">`
        : `<select data-p="${k}"><option value="a0" ${p.props[k] === 'a0' ? 'selected' : ''}>a0 (البداية)</option><option value="a1" ${p.props[k] === 'a1' ? 'selected' : ''}>a1 (النهاية)</option></select>`;
      return `<label class="prop">${lab} ${inp}</label>`;
    }).join('') + `<button class="btn sm danger" id="delPart" style="margin-top:8px">حذف الرمز</button>` + PartInfo.panel(board, p);
    $('#delPart').onclick = () => { board.remove(p); renderProps(null); };
  }
  $('#props').addEventListener('change', e => {
    const k = e.target.dataset.p, p = board.selPart; if (!k || !p) return;
    const [, kind, a, b] = PROPS[k];
    if (kind === 'num') p.props[k] = clamp(+e.target.value || a, a, b);
    else if (kind === 'text') { const v = e.target.value.toUpperCase(); if (/^[A-Z]{1,2}\d{1,3}$/.test(v)) p.props[k] = v; else e.target.value = p.props[k]; }
    else if (e.target.value === 'a0' || e.target.value === 'a1') p.props[k] = e.target.value;
    board.render(); localStorage.setItem('pneu-circuit', JSON.stringify(board.save()));
  });
  addEventListener('keydown', e => {
    if (/INPUT|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.key === 'Delete' && board.selPart) { board.remove(board.selPart); renderProps(null); }
    if (e.key === 'Escape') { board.pending = null; board.selTerm = null; board.render(); }
  });

  const clone = o => JSON.parse(JSON.stringify(o));
  $('#examples').innerHTML += Object.keys(Pneu.EXAMPLES).map(k => `<option value="${k}">${k}</option>`).join('');
  $('#examples').onchange = e => {
    const k = e.target.value; if (!k) return;
    board._leak = false; board.load(clone(Pneu.EXAMPLES[k])); e.target.value = '';
    log(`تم تحميل: ${k}. ${/تلقائية/.test(k) ? 'اضغط ذراع الصمام V2 لبدء الدورة، واضغطه مرة أخرى للإيقاف.' : 'اضغط زر الصمام V1 مطوّلاً.'}`, 'ok');
  };
  $('#btnClear').onclick = () => { if (confirm('مسح الورقة؟')) (board._leak = false), board.load({ parts: [{ id: 'Z1', type: 'pSrc', x: 40, y: 600 }], wires: [] }); };

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('pneu-circuit')); } catch {}
  board.load(saved && Array.isArray(saved.parts) ? saved : clone(Pneu.EXAMPLES['دورة تلقائية A+ A− بصمامات بكرة و AND']));
  renderProps(null);
  Assistant(board, { el: $('#assist') });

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
    solved = Pneu.solve(board, dt);
    solved.ev.forEach(m => log('💬 ' + m, /يتسرّب/.test(m) ? 'bad' : 'info'));
    board.paint(w => { const s = solved.at(w.a), fl = solved.flow.has(solved.f(w.a)) ? ' flow' : ''; return s.p > 0 ? 'air' + fl : fl ? 'vent' + fl : ''; });
    board.live();
  }
})();
