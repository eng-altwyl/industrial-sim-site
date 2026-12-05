/* Measuring instruments on a wiring board: multimeter (V~ and Ω/continuity), insulation tester (megger to PE),
   phase-sequence tester and a voltage-tester pen. Ohms are only measured on a dead circuit, like on a real panel.
   Instruments(board, getSolved, show) -> onMeter(id, tool) for WireBoard. show(display, info). */
(function () {
  // Resistance of the loads between their terminals (typical small-panel values).
  const LOADS = { contactor: 180, relay: 650, timer: 900, timerOff: 900, lamp: 2200, buzzer: 1500, fan: 90, sCoil: 180, sTimer: 900, sLamp: 2200 };

  // Resistance between terminals a and b over closed contacts / wires (0 Ω) and load resistors, by nodal analysis.
  function ohms(board, a, b) {
    const TY = board.types, f = board.nets(), A = f(a), Bn = f(b);
    if (A === Bn) return 0;
    const edges = [], tid = (p, n) => p.id + '.' + n;
    for (const p of board.parts) {
      const t = TY[p.type], pair = t.coil || t.load;
      if (pair && !p.st.burnt && LOADS[p.type]) edges.push([f(tid(p, pair[0])), f(tid(p, pair[1])), LOADS[p.type]]);
      if (t.motor === 3) ['U', 'V', 'W'].forEach(n => edges.push([f(tid(p, n)), p.id + '*', 1.5]));
      if (t.motor === 6) [['U1', 'U2'], ['V1', 'V2'], ['W1', 'W2']].forEach(([x, y]) => edges.push([f(tid(p, x)), f(tid(p, y)), 4.5]));
    }
    // nodes reachable from A through resistors
    const adj = new Map(), add = (x, y, r) => (adj.get(x) || adj.set(x, []).get(x)).push([y, r]);
    edges.forEach(([x, y, r]) => { if (x !== y) { add(x, y, r); add(y, x, r); } });
    const seen = new Set([A]), q = [A];
    while (q.length) for (const [y] of adj.get(q.shift()) || []) if (!seen.has(y)) { seen.add(y); q.push(y); }
    if (!seen.has(Bn)) return Infinity;
    // Laplacian with B grounded, 1 A injected at A -> V(A) = R
    const nodes = [...seen].filter(x => x !== Bn), idx = new Map(nodes.map((x, i) => [x, i])), n = nodes.length;
    const G = Array.from({ length: n }, () => new Float64Array(n + 1));
    edges.forEach(([x, y, r]) => {
      if (x === y || !seen.has(x)) return; const g = 1 / r, i = idx.get(x), j = idx.get(y);
      if (i !== undefined) G[i][i] += g; if (j !== undefined) G[j][j] += g;
      if (i !== undefined && j !== undefined) { G[i][j] -= g; G[j][i] -= g; }
    });
    G[idx.get(A)][n] = 1;
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(G[r][c]) > Math.abs(G[piv][c])) piv = r;
      if (Math.abs(G[piv][c]) < 1e-12) return Infinity;
      [G[c], G[piv]] = [G[piv], G[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const k = G[r][c] / G[c][c]; if (k) for (let x = c; x <= n; x++) G[r][x] -= k * G[c][x]; }
    }
    const i = idx.get(A); return G[i][n] / G[i][i];
  }

  window.Instruments = function (board, getSolved, showRaw) {
    // Every terminal in a message also names its node (wire number), so the reading can be followed on the wires.
    const tag = s => (board.nodeOf ? s.replace(/\b([A-Z]{1,2}\d+\.[A-Za-z0-9]+)\b/g, m => (board.nodeOf(m) ? `${m} [نقطة ${board.nodeOf(m)}]` : m)) : s);
    // A meter drawn on the board itself: it appears when an instrument is chosen and shows every reading.
    const FACES = { meter: ['ملتيميتر', 'V~', '#facc15', 'اضغط طرفين لقياس الجهد'], ohm: ['ملتيميتر', 'Ω', '#facc15', 'افصل التغذية ثم اضغط طرفين'],
      clamp: ['كلامب ميتر', 'A~', '#f97316', 'اضغط أي سلك لقياس تياره'], megger: ['جهاز ميجر', 'MΩ', '#ef4444', 'افصل القواطع ثم اضغط طرفاً'],
      phase: ['فاحص التتابع', 'L1 L2 L3', '#3b82f6', 'اضغط L1 ثم L2 ثم L3'], pen: ['قلم فحص', '💡', '#22c55e', 'اضغط أي طرف'] };
    const host = board.svg ? board.svg.parentElement : null;
    let face = null, pick = [];
    if (host) {
      face = document.createElement('div'); face.className = 'wb-meter'; face.hidden = true;
      face.innerHTML = '<div class="wm-top"><b></b><button type="button" aria-label="إخفاء">✕</button></div><div class="wm-lcd" dir="ltr"><span class="wm-mode"></span><output>---</output></div><div class="wm-info"></div>';
      host.appendChild(face);
      face.querySelector('button').onclick = () => (face.hidden = true);
    }
    const setFace = t => {
      if (!face) return; const F = FACES[t]; face.hidden = !F; if (!F) return;
      face.style.setProperty('--mc', F[2]);
      face.querySelector('b').textContent = F[0]; face.querySelector('.wm-mode').textContent = F[1];
      face.querySelector('output').textContent = '---'; face.querySelector('.wm-info').textContent = F[3];
    };
    if (board.toolCbs) board.toolCbs.push(t => { pick = []; setFace(t); });
    const show = (d, info) => {
      showRaw(d, tag(info));
      if (!face) return; if (face.hidden) setFace(board.tool);
      face.querySelector('output').textContent = d; face.querySelector('.wm-info').textContent = tag(info);
      face.classList.remove('wm-new'); void face.offsetWidth; face.classList.add('wm-new');
    };
    const live = id => { const s = getSolved(); return s && (s.P.at(id) || (s.P.dc && s.P.dc(id))); };
    function onMeter(id, tool) {
      const s = getSolved(), P = s && s.P;
      if (board.showProbes) board.showProbes(tool === 'pen' || tool === 'megger' || pick.tool !== tool ? [id] : [...pick, id]);
      if (tool === 'pen') { // voltage tester pen: lights on a phase
        const v = P && P.at(id);
        return show(v && /^L\d$/.test(v) ? '💡 ' + v : '— 0 —', v && /^L\d$/.test(v) ? `قلم الفحص أضاء على ${id}: يوجد فاز ${v}.` : `قلم الفحص لم يضئ على ${id}: لا يوجد فاز.`);
      }
      if (tool === 'megger') { // insulation to PE at 500 V DC, dead circuit only
        if (board.parts.some(p => p.st.on && board.types[p.type].breaker) && live(id)) return show('⚠ LIVE', 'افصل القواطع قبل فحص العزل: جهاز الميجر يحقن 500V.');
        const pe = board.parts.filter(p => board.types[p.type].sources).map(p => p.id + '.PE');
        const f = board.nets(), short = pe.some(x => f(x) === f(id));
        return show(short ? '0.00 MΩ' : '>999 MΩ', short ? `⚠ ${id} موصول بالأرضي PE: عزل منهار أو سلك خاطئ.` : `✔ عزل ${id} إلى الأرضي سليم.`);
      }
      const need = tool === 'phase' ? 3 : 2;
      if (pick.tool !== tool) { pick = []; pick.tool = tool; } // a half-done reading never carries over to another instrument
      pick.push(id);
      if (pick.length < need) return show('…', `${tool === 'phase' ? 'فاحص التتابع' : tool === 'ohm' ? 'الأوميتر' : 'الفولتميتر'}: الطرف ${pick.length} = ${id}. اختر ${tool === 'phase' ? 'الطرف التالي (L1 ثم L2 ثم L3)' : 'الطرف الثاني'}.`);
      const [a, b, c] = pick; pick = [];
      if (tool === 'meter') { const v = P ? P.volts(a, b) : 0, d = P && P.dc && P.dc(a) && P.dc(b) && P.dc(a) !== P.dc(b) ? 24 : 0; return show(d ? '24.0 V⎓' : v + ' V~', `الجهد بين ${a} و ${b}`); }
      if (tool === 'ohm') {
        // the neutral (or earth) alone carries no voltage: only a phase or a DC supply makes the point live
        const hot = x => { const v = P && P.at(x); return (v && v !== 'N' && v !== 'PE') || (P && P.dc && P.dc(x)); };
        if (hot(a) || hot(b)) return show('----', '⚠ الدائرة مغذّاة: افصل التغذية قبل قياس المقاومة أو الاستمرارية.');
        const r = ohms(board, a, b);
        return show(r === 0 ? '0.0 Ω 🔔' : !isFinite(r) ? 'OL' : r >= 1000 ? (r / 1000).toFixed(2) + ' kΩ' : r.toFixed(1) + ' Ω',
          r === 0 ? `استمرارية بين ${a} و ${b} (صفير): موصولان مباشرة.` : !isFinite(r) ? `لا يوجد مسار بين ${a} و ${b} (دائرة مفتوحة).` : `مقاومة بين ${a} و ${b} عبر الأحمال.`);
      }
      if (tool === 'phase') {
        const ph = [a, b, c].map(x => P && P.at(x)), ok = ph.every(x => x && /^L\d$/.test(x)) && new Set(ph).size === 3;
        if (!ok) return show('✗', `فاحص التتابع: ${ph.map((x, i) => `${[a, b, c][i]}=${x || '—'}`).join('، ')}. يلزم ثلاث أوجه مختلفة.`);
        const idx = ph.map(x => +x[1]), cw = (idx[1] - idx[0] + 3) % 3 === 1;
        return show(cw ? '↻ R-S-T' : '↺ R-T-S', cw ? 'التتابع صحيح (مع عقارب الساعة): المحرك يدور أمامي.' : 'التتابع معكوس: المحرك سيدور عكسياً. بدّل أي فازين.');
      }
    }
    onMeter.show = show; // pages report clamp readings through the same on-board meter
    return onMeter;
  };
  window.Instruments.ohms = ohms;
  if (typeof module !== 'undefined' && module.exports) module.exports = { ohms };
})();
