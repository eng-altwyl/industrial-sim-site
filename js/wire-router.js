/* Panel wiring like a real control cabinet: devices on rails, channels between the rails, one lane per wire.
   WireRouter.route(boxes, wires, {size, drawn}) -> the corner points of every wire.
     drawn: a diagram of symbols, which stand closer together than devices on a plate.
     boxes: [[x, y, w, h]]   wires: [{ a, b }], each end { id, x, y, up, box:[x, y, w, h] }
   WireRouter.arrange(data, types) -> moves data.parts onto rails with room for their wires; returns the board height.
   Pure geometry, no DOM (tests/wire-router.test.js). */
(function () {
  const P = 10, NEAR = 6.5;          // lane pitch; two lanes closer than NEAR count as the same lane
  let TOP = 20, BOT = 9; const SIDE = 7; // room kept free round a part (its name is written above it)
  const BEND = 34, SHARE = 60, CROSS = 45, EDGE = 0.35; // extra cost in px: a corner, each px on a used lane, crossing a wire; EDGE: hugging a device instead of the middle of the channel

  const same = (p, q) => Math.abs(p - q) < 0.01;
  const above = y => Math.floor((y - TOP) / P) * P, below = y => Math.ceil((y + BOT) / P) * P; // first free lane over / under a part

  // Wires on one screw leave it side by side, ordered by where they go, so they do not cross at the terminal.
  function ends(wires, drawn) {
    const at = new Map();
    wires.forEach((w, i) => [['a', 'b'], ['b', 'a']].forEach(([me, other]) => { const id = w[me].id; (at.get(id) || at.set(id, []).get(id)).push({ i, me, x: w[other].x }); }));
    const E = wires.map(() => ({}));
    for (const list of at.values()) {
      list.sort((p, q) => p.x - q.x || p.i - q.i);
      const step = drawn ? 0 : list.length > 3 ? 5 : 7; // on a drawing, wires of one terminal share its line
      list.forEach(({ i, me }, k) => {
        const t = wires[i][me], [, by, , bh] = t.box;
        const sy = t.up ? above(by) : below(by + bh);
        E[i][me] = { x: t.x + (k - (list.length - 1) / 2) * step, tx: t.x, ty: t.y, up: t.up, sy };
      });
    }
    // two terminals face to face with little room between: one straight line
    E.forEach(({ a, b }) => { const [hi, lo] = a.ty < b.ty ? [a, b] : [b, a]; if (same(a.x, b.x) && !hi.up && lo.up && hi.sy >= lo.sy) hi.sy = lo.sy = (hi.ty + lo.ty) / 2; });
    return E;
  }

  // drop repeated points and corners that are not corners
  const tidy = pts => pts.reduce((r, q) => {
    const b = r[r.length - 1], a = r[r.length - 2];
    if (b && same(b[0], q[0]) && same(b[1], q[1])) return r;
    if (a && ((same(a[0], b[0]) && same(b[0], q[0])) || (same(a[1], b[1]) && same(b[1], q[1])))) r[r.length - 1] = q; else r.push(q);
    return r;
  }, []);

  function route(boxes, wires, o = {}) {
    if (!wires.length) return [];
    [TOP, BOT] = o.drawn ? [4, 4] : [20, 9];
    const E = ends(wires, o.drawn), all = E.flatMap(e => [e.a, e.b]);
    const W = Math.max((o.size || [1000])[0], ...boxes.map(b => b[0] + b[2] + 40)), H = Math.max((o.size || [0, 680])[1], ...boxes.map(b => b[1] + b[3] + 60));
    const axis = (max, extra) => { const s = new Set(extra.map(v => Math.round(v * 100) / 100)); const own = [...s]; for (let v = 2 * P; v <= max - 2 * P; v += P) if (!own.some(u => Math.abs(u - v) < NEAR)) s.add(v); return [...s].sort((p, q) => p - q); };
    const xs = axis(W, all.map(e => e.x)), ys = axis(H, all.map(e => e.sy)), nx = xs.length, ny = ys.length, N = nx * ny;
    const at = (list, v) => { let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; list[m] < v - 0.02 ? (lo = m + 1) : (hi = m); } return lo; };
    const near = list => list.map((v, i) => { const r = []; for (let k = i; k >= 0 && v - list[k] < NEAR; k--) r.push(k); for (let k = i + 1; k < list.length && list[k] - v < NEAR; k++) r.push(k); return r; });
    const nX = near(xs), nY = near(ys), block = new Uint8Array(N);
    boxes.forEach(([x, y, w, h]) => { for (let j = 0; j < ny; j++) if (ys[j] > above(y) && ys[j] < below(y + h)) for (let i = 0; i < nx; i++) if (xs[i] > x - SIDE && xs[i] < x + w + SIDE) block[j * nx + i] = 1; });
    const tight = ys.map(y => xs.map(x => boxes.some(b => x > b[0] - SIDE && x < b[0] + b[2] + SIDE && y > b[1] - TOP - 1.5 * P && y < b[1] + b[3] + BOT + 1.5 * P)));
    // how many wires use each grid edge (and its near lanes), and how many pass each node along x / along y
    const eH = new Uint8Array(N), eV = new Uint8Array(N), tH = new Uint8Array(N), tV = new Uint8Array(N);
    const mark = (path, s) => {
      for (let k = 1; k < path.length; k++) {
        const u = Math.min(path[k - 1], path[k]), v = Math.max(path[k - 1], path[k]), i = u % nx, j = (u / nx) | 0;
        if (v - u === 1) { nY[j].forEach(q => (eH[q * nx + i] += s)); tH[u] += s; tH[v] += s; } else { nX[i].forEach(q => (eV[j * nx + q] += s)); tV[u] += s; tV[v] += s; }
      }
    };
    const S = E.map(e => [at(ys, e.a.sy) * nx + at(xs, e.a.x), at(ys, e.b.sy) * nx + at(xs, e.b.x)]);
    const cost = new Float64Array(N * 4), prev = new Int32Array(N * 4), hf = [], hs = [];
    const push = (f, s) => { let k = hf.length; hf.push(f); hs.push(s); while (k) { const u = (k - 1) >> 1; if (hf[u] <= f) break; hf[k] = hf[u]; hs[k] = hs[u]; k = u; } hf[k] = f; hs[k] = s; };
    const pop = () => { const top = hs[0], f = hf.pop(), s = hs.pop(), n = hf.length; if (n) { let k = 0; for (;;) { let m = 2 * k + 1; if (m >= n) break; if (m + 1 < n && hf[m + 1] < hf[m]) m++; if (hf[m] >= f) break; hf[k] = hf[m]; hs[k] = hs[m]; k = m; } hf[k] = f; hs[k] = s; } return top; };
    // A* from stub to stub. Directions: 0 right, 1 left, 2 down, 3 up.
    function find(w) {
      const [s, t] = S[w], tx = xs[t % nx], ty = ys[(t / nx) | 0], d0 = E[w].a.up ? 3 : 2, dEnd = E[w].b.up ? 2 : 3;
      const h = (i, j) => Math.abs(xs[i] - tx) + Math.abs(ys[j] - ty);
      cost.fill(Infinity); hf.length = hs.length = 0; const done = new Uint8Array(N * 4);
      cost[s * 4 + d0] = 0; prev[s * 4 + d0] = -1; push(0, s * 4 + d0);
      while (hf.length) {
        const st = pop(); if (done[st]) continue; done[st] = 1;
        const n = st >> 2, d = st & 3, i = n % nx, j = (n / nx) | 0;
        if (n === t && d === dEnd) { const p = []; for (let q = st; q >= 0; q = prev[q]) if (p[p.length - 1] !== q >> 2) p.push(q >> 2); return [p.reverse(), cost[st]]; }
        if (n === t) { const c = cost[st] + BEND; if (c < cost[t * 4 + dEnd]) { cost[t * 4 + dEnd] = c; prev[t * 4 + dEnd] = st; push(c, t * 4 + dEnd); } }
        for (let k = 0; k < 4; k++) {
          if ((k ^ 1) === d) continue;
          const i2 = i + (k === 0) - (k === 1), j2 = j + (k === 2) - (k === 3); if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= ny) continue;
          const m = j2 * nx + i2; if (block[m] && m !== t) continue;
          const len = k < 2 ? Math.abs(xs[i2] - xs[i]) : Math.abs(ys[j2] - ys[j]);
          const used = k < 2 ? eH[k === 0 ? n : m] : eV[k === 2 ? n : m], over = k < 2 ? tV[m] : tH[m];
          const c = cost[st] + len * (k < 2 && tight[j][i] ? 1 + EDGE : 1) + (k !== d ? BEND : 0) + used * len * SHARE + (over ? CROSS * over / 2 : 0);
          if (c < cost[m * 4 + k]) { cost[m * 4 + k] = c; prev[m * 4 + k] = st; push(c + h(i2, j2), m * 4 + k); }
        }
      }
      return [null, Infinity];
    }
    // Short wires first, then every wire is lifted and laid again with all the others in place, until nothing improves.
    const span = w => Math.abs(E[w].a.x - E[w].b.x) + Math.abs(E[w].a.sy - E[w].b.sy), order = wires.map((_, i) => i).sort((p, q) => span(p) - span(q));
    const paths = [];
    // Wires kept from before (same ends, same parts) stay where they are: adding a wire must not move the others.
    const keyOf = w => [E[w].a.x, E[w].a.ty, E[w].b.x, E[w].b.ty].join(), sign = JSON.stringify(boxes);
    const kept = o.keep && o.keep.sign === sign ? o.keep.pts : new Map(), fresh = [];
    const walk = c => { // corner points -> grid nodes; null when a lane of the old grid is gone
      const p = [];
      for (let k = 0; k < c.length; k++) {
        const i = at(xs, c[k][0]), j = at(ys, c[k][1]); if (Math.abs(xs[i] - c[k][0]) > 0.02 || Math.abs(ys[j] - c[k][1]) > 0.02) return null;
        if (!k) { p.push(j * nx + i); continue; }
        for (let n = p[p.length - 1], a = n % nx, b = (n / nx) | 0; a !== i || b !== j;) { a += Math.sign(i - a); b += Math.sign(j - b); p.push(b * nx + a); }
      }
      return p;
    };
    order.forEach(w => { const c = kept.get(keyOf(w)), p = c && walk(c); if (p) { paths[w] = p; mark(p, 1); } else fresh.push(w); });
    const raw = w => paths[w].map(n => [xs[n % nx], ys[(n / nx) | 0]]);
    const fan = q => (same(q.x, q.tx) ? [[q.tx, q.ty]] : [[q.tx, q.ty], [q.x, q.ty + (q.up ? -12 : 12)]]);
    // on a drawing, wires of one node may run together: they read as one line that branches
    const net = {}, root = x => (net[x] && net[x] !== x ? (net[x] = root(net[x])) : x);
    if (o.drawn) wires.forEach(w => { const a = root(w.a.id), b = root(w.b.id); if (a !== b) net[a] = b; });
    const mates = w => (o.drawn ? wires.map((_, i) => i).filter(i => i !== w && paths[i] && root(wires[i].a.id) === root(wires[w].a.id)) : []);
    const lay = w => { const M = mates(w); M.forEach(i => mark(paths[i], -1)); const [p] = find(w); M.forEach(i => mark(paths[i], 1)); if (p) { paths[w] = p; mark(p, 1); } else paths[w] = null; };
    fresh.forEach(lay);
    for (let pass = 0, moved = true; moved && pass < (fresh.length > 3 ? 3 : 1); pass++) { moved = false; for (const w of fresh.slice().reverse()) if (paths[w]) { const was = paths[w].join(); mark(paths[w], -1); lay(w); moved = moved || was !== paths[w].join(); } }
    const out = wires.map((_, w) => (paths[w] ? tidy([...fan(E[w].a), ...raw(w), ...fan(E[w].b).reverse()]) : null));
    out.keep = { sign, pts: new Map(wires.map((_, w) => w).filter(w => paths[w]).map(w => [keyOf(w), tidy(raw(w))])) };
    return out;
  }

  // Rail of each device: 0 supply, 1 breakers and switching devices, 2 overloads and operator devices, 3 loads.
  const CLASS = { X: 0, Q: 1, K: 1, KA: 1, KT: 1, F: 2, M: 3 };
  // with a PLC: field inputs above it, the contactors and lamps it drives below it, then the overload and the motor
  const CLASS_PLC = { X: 0, S: 0, B: 0, Q: 1, PL: 1, K: 2, H: 2, F: 3, M: 4 }, ORDER = ['X', 'Q', 'PL', 'K', 'KA', 'KT', 'XT', 'F', 'S', 'B', 'H'];
  function arrange(d, types, width = 1000) {
    const size = p => types[p.type].size(p), pre = p => p.id.replace(/\d+$/, ''), M = 30;
    const C = d.parts.some(p => p.type === 'plc') ? CLASS_PLC : CLASS, rails = Array.from({ length: C.M + 1 }, () => []);
    d.parts.forEach(p => rails[types[p.type].motor ? C.M : p.type === 'supply' ? 0 : C[pre(p)] ?? 2].push(p));
    const rank = p => { const i = ORDER.indexOf(pre(p)); return i < 0 ? 9 : i; };
    rails.forEach(r => r.sort((p, q) => rank(p) - rank(q) || p.x - q.x || (p.id < q.id ? -1 : 1)));
    // a rail that is too full continues on the next one
    const rows = [];
    for (const r of rails) { let row = [], w = 2 * M - 30; for (const p of r) { if (row.length && w + size(p)[0] + 30 > width) { rows.push(row); row = []; w = 2 * M - 30; } row.push(p); w += size(p)[0] + 30; } if (row.length) rows.push(row); }
    const main = d.parts.find(p => p.type === 'contactor'), sum = r => r.reduce((s, p) => s + size(p)[0], 0);
    for (const row of rows) {
      const fs = row.filter(p => types[p.type].thermal), ms = row.filter(p => rails[C.M].includes(p));
      if (fs.length && main && sum(row) + 30 * row.length + main.x < width) { // overload straight under its contactor, operator devices to the right
        const rest = row.filter(p => !fs.includes(p)); let x = main.x;
        fs.forEach(p => { p.x = x; x += size(p)[0] + 30; });
        const gap = Math.min(46, rest.length > 1 ? (width - M - x - 30 - sum(rest)) / (rest.length - 1) : 46);
        x = width - M - sum(rest) - gap * (rest.length - 1); rest.forEach(p => { p.x = Math.round(x); x += size(p)[0] + gap; });
      } else if (ms.length === row.length) { const f = d.parts.find(p => types[p.type].thermal); let x = f ? Math.max(M, f.x - 20) : M; row.forEach(p => { p.x = x; x += size(p)[0] + 90; }); } // room for the motor plate
      else { const gap = Math.min(64, row.length > 1 ? (width - 2 * M - sum(row)) / (row.length - 1) : 0); let x = M; row.forEach(p => { p.x = Math.round(x); x += size(p)[0] + gap; }); }
    }
    // channel height from the number of wire ends that open into it
    const facing = (row, up) => { let n = 0; const ids = new Map(row.map(p => [p.id, p])); (d.wires || []).forEach(w => [w.a, w.b].forEach(t => { const [id, k] = t.split('.'), p = ids.get(id); if (!p) return; const q = types[p.type].terms(p).find(v => v[0] === k); if (q && (q[2] < size(p)[1] / 2) === up) n++; })); return n; };
    let y = 24;
    rows.forEach((row, i) => {
      if (i) { const a = facing(rows[i - 1], false), b = facing(row, true); y += Math.min(150, Math.max(84, 50 + 4 * (a + b))); }
      y = Math.round(y / 8) * 8; row.forEach(p => (p.y = y)); y += Math.max(...row.map(p => size(p)[1]));
    });
    return Math.max(680, Math.ceil((y + 40) / 10) * 10);
  }

  const api = { route, arrange };
  if (typeof window !== 'undefined') window.WireRouter = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
