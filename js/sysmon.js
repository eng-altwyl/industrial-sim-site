/* System monitor: every power device and cable with its current against its rating and its temperature,
   so the student sees where a bigger load or a wrong size does damage first. SysMon(board, el) -> update(dt). */
(function () {
  const LIM = { thermal: 150, breaker: 300, rated: 400 }, CABLE_LIM = 200;
  const bar = (pct, cls) => `<span class="sm-bar ${cls}"><i style="width:${Math.min(100, pct).toFixed(0)}%"></i></span>`;
  const lvl = x => (x >= 100 ? 'bad' : x >= 80 ? 'warn' : 'ok');
  window.SysMon = function (board, el) {
    const TY = board.types;
    let acc = 1;
    return function update(dt) {
      acc += dt; if (acc < 0.25) return; acc = 0; // 4 refreshes a second is enough to read
      const rows = [];
      for (const p of board.parts) {
        const t = TY[p.type], s = p.st;
        if (t.motor) {
          const In = (p.props.kW * 1000) / (1.732 * 400 * 0.85 * 0.88), I = s.I || 0;
          rows.push([p.id, t.name, I, In, null, s.mode === 'single' ? 'فاز مفقود' : I ? 'يعمل' : 'متوقف', s.mode === 'single' ? 'bad' : '']);
          continue;
        }
        if (!t.poles || !s.rating) continue;
        const lim = t.thermal ? LIM.thermal : t.breaker ? LIM.breaker : LIM.rated, heat = ((s.heat || 0) / lim) * 100;
        const state = s.welded ? 'التحم' : s.trip ? 'فصل' : t.breaker && !s.on ? 'مفصول' : heat > 40 ? 'يسخن' : 'سليم';
        rows.push([p.id, t.name, s.amps || 0, s.rating, heat, state, s.welded || s.trip ? 'bad' : heat > 40 ? 'warn' : '']);
      }
      const cables = board.wires.filter(w => w.cap && (w.I || w.burnt || (w.heat || 0) > 1)).sort((a, b) => (b.heat || 0) - (a.heat || 0)).slice(0, 4);
      for (const w of cables) {
        const heat = ((w.heat || 0) / CABLE_LIM) * 100;
        rows.push([`${w.a}↔${w.b}`, `كابل ${w.s || 2.5}mm²`, w.I || 0, w.cap, heat, w.burnt ? 'احترق' : heat > 40 ? 'يسخن' : 'سليم', w.burnt ? 'bad' : heat > 40 ? 'warn' : '']);
      }
      el.innerHTML = rows.length
        ? `<table class="sm-t"><tr><th>القطعة</th><th>التيار / المقنن</th><th>الحمل</th><th>الحرارة</th><th>الحالة</th></tr>${rows.map(([id, nm, I, R, heat, st, cls]) => {
          const pct = R ? (I / R) * 100 : 0;
          return `<tr class="${cls}" title="${nm}"><td><b>${id}</b></td><td>${I.toFixed(1)} / ${R.toFixed(R < 10 ? 1 : 0)}A</td><td>${bar(pct, lvl(pct))}</td><td>${heat == null ? '—' : bar(heat, lvl(heat * 1.25))}</td><td>${st}</td></tr>`;
        }).join('')}</table>`
        : '<p class="muted" style="margin:0">شغّل المحرك لترى التيار في كل قطعة.</p>';
    };
  };
})();
