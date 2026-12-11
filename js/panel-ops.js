/* Operating buttons under any wiring board, built from the parts on it: breakers raise and lower, push-buttons are held
   like the real thing (the emergency stop latches), selectors step, limit/float/thermostat switches trip, the overload
   resets, and each motor gets a load slider. The same controls as clicking the parts, in finger-sized buttons, so the
   trainee operates the circuit and watches what it does. PanelOps(board, host) -> { refresh } (also runs on board.live). */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.PanelOps = function (board, host, onCtl) {
    if (!host) return { refresh() {} };
    const box = document.createElement('div'); box.className = 'cl-live po-live'; box.hidden = true;
    host.insertAdjacentElement('afterend', box);
    let sig = '';
    const T = p => board.types[p.type];
    const ctlOf = p => { try { return (T(p).draw(p).match(/data-ctl="(\w+)"/) || [])[1] || ''; } catch { return ''; } };
    const isNC = p => { const t = T(p); try { return !!(t.bridges && t.bridges({ ...p, st: {} }).length); } catch { return false; } };
    const estop = p => /estop|طوارئ/i.test(p.type + ' ' + (T(p).name || ''));
    const run = (p, n, d) => { const t = T(p); if (t.ctl) t.ctl(p, n, d); if (onCtl) onCtl(p, d); }; // same follow-up as a click on the part (e.g. one step while paused)
    function build() {
      const parts = board.parts.filter(p => T(p) && T(p).ctl && ctlOf(p)), motors = board.parts.filter(p => T(p) && T(p).motor && p.props && 'load' in p.props);
      box.hidden = !parts.length && !motors.length;
      const btn = p => {
        const c = ctlOf(p), kind = c === 'push' ? (estop(p) ? 'estop' : isNC(p) ? 'nc' : 'no') : c;
        return `<button type="button" class="btn sm po-b po-${kind}" data-po="${esc(p.id)}" data-kind="${kind}">${esc(p.id)} ${esc(T(p).name || '')} <b></b></button>`;
      };
      box.innerHTML = `${parts.length ? `<div class="po-ops">${parts.map(btn).join('')}</div>` : ''}` +
        (motors.length ? `<div class="cl-sl">${motors.map(m => `<label>حمل ${esc(m.id)} <input type="range" min="0" max="250" value="${+m.props.load || 0}" data-load="${esc(m.id)}"> <b dir="ltr">${+m.props.load || 0}%</b></label>`).join('')}</div>` : '') +
        '<small class="muted">نفس أزرار القطع في اللوحة: اضغطها وراقب ما يحدث في الدائرة.</small>';
      box.querySelectorAll('[data-po]').forEach(b => {
        const k = b.dataset.kind, P = () => board.parts.find(x => x.id === b.dataset.po); // looked up on use: a reloaded circuit has new part objects
        if (k === 'no' || k === 'nc') hold(b, v => { const p = P(); if (p) run(p, 'push', v); }); // held like a real momentary button
        else b.onclick = () => { const p = P(); if (p) run(p, k === 'estop' ? 'push' : k, true); };
      });
      box.querySelectorAll('[data-load]').forEach(r => (r.oninput = () => { const m = board.parts.find(x => x.id === r.dataset.load); if (m) m.props.load = +r.value; r.nextElementSibling.textContent = r.value + '%'; }));
    }
    function refresh() {
      const s = board.parts.map(p => p.id + ':' + p.type).join(); if (s !== sig) { sig = s; build(); }
      box.querySelectorAll('[data-po]').forEach(b => {
        const p = board.parts.find(x => x.id === b.dataset.po); if (!p) return; const st = p.st || {}, k = b.dataset.kind;
        const t = k === 'lever' ? (st.trip ? 'فصل (Trip)' : st.on ? 'مرفوع' : 'مفصول') : k === 'reset' ? (st.trip ? 'فصل، اضغط للإرجاع' : 'سليم')
          : k === 'act' ? (st.act ? 'مفعّل' : 'غير مفعّل') : k === 'knob' ? 'الوضع ' + (st.pos || 0) : st.pressed ? 'مضغوط' : '';
        const label = b.lastElementChild; if (label.textContent !== t) label.textContent = t;
        b.classList.toggle('on', !!(st.on || st.pressed || st.act || (k === 'knob' && st.pos)));
        b.classList.toggle('trip', !!st.trip);
      });
    }
    const live = board.live.bind(board);
    board.live = () => { live(); refresh(); };
    refresh();
    return { refresh };
  };
})();
