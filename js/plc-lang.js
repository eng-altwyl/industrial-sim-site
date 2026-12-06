/* One program, three IEC 61131-3 languages. A Ladder program (rungs of AND-ed columns of OR-ed contacts, see
   ladder.js) is turned into: a Boolean expression, Structured Text (ST) and a Function Block Diagram (FBD) drawn
   as SVG gates. PlcLang.bool(rung), PlcLang.st(program), PlcLang.fbd(program) -> svg string. */
(function (root) {
  const isTC = a => /^(T|KT|C)\d/.test(a || '');
  const isCounter = a => /^C\d/.test(a || '');

  // Expression tree for a rung's condition: {op:'and'|'or', args} | {lit:el}. Empty rung = TRUE.
  function tree(r) {
    const cols = (r.cols || []).map(c => (c.length === 1 ? { lit: c[0] } : { op: 'or', args: c.map(e => ({ lit: e })) }));
    if (!cols.length) return { lit: { type: 'true' } };
    return cols.length === 1 ? cols[0] : { op: 'and', args: cols };
  }

  // --- Boolean algebra: A·B for AND, A + B for OR, ¬A for NOT --------------------------------------------
  const CMP = { gt: '>', lt: '<', eq: '=' };
  function boolLit(e) {
    if (e.type === 'true') return '1';
    if (CMP[e.type]) return `(${e.addr} ${CMP[e.type]} ${e.k})`;
    if (e.type === 'p') return `↑${e.addr}`;
    if (e.type === 'n') return `↓${e.addr}`;
    return (e.type === 'nc' ? '¬' : '') + e.addr;
  }
  function boolOf(t, parent) {
    if (t.lit) return boolLit(t.lit);
    const s = t.args.map(a => boolOf(a, t.op)).join(t.op === 'and' ? ' · ' : ' + ');
    return parent === 'and' && t.op === 'or' ? `(${s})` : s;
  }
  const outName = o => ({ coil: '', set: 'S ', reset: 'R ', ton: 'TON ', tof: 'TOF ', tp: 'TP ', tonr: 'TONR ', ctu: 'CTU ', ctd: 'CTD ' }[o.type] || '') + o.addr;
  const bool = r => (r.out ? `${outName(r.out)} = ${boolOf(tree(r))}` : boolOf(tree(r)));

  // --- Structured Text ---------------------------------------------------------------------------------
  // Absolute addresses use the % prefix (%I0.0); symbolic names (S1, K1, H1) stay as they are.
  const v = a => (/^[IQM]\d+\.\d$/.test(a) ? '%' + a : a);
  function stLit(e, edges) {
    if (e.type === 'true') return 'TRUE';
    if (CMP[e.type]) return `${e.addr}.${isCounter(e.addr) ? 'CV' : 'ET'} ${CMP[e.type]} ${isCounter(e.addr) ? e.k : `T#${e.k}S`}`;
    if (e.type === 'p' || e.type === 'n') { const n = edges.get(e) ; return `${n}.Q`; }
    const x = isTC(e.addr) ? `${e.addr}.Q` : v(e.addr);
    return e.type === 'nc' ? `NOT ${x}` : x;
  }
  function stOf(t, edges, parent) {
    if (t.lit) return stLit(t.lit, edges);
    const s = t.args.map(a => stOf(a, edges, t.op)).join(t.op === 'and' ? ' AND ' : ' OR ');
    return parent === 'and' && t.op === 'or' ? `(${s})` : s;
  }
  function st(program) {
    const fbs = new Map(), edges = new Map(), lines = [];
    let nE = 0;
    program.forEach(r => (r.cols || []).flat().forEach(e => { if (e.type === 'p' || e.type === 'n') edges.set(e, `${e.type === 'p' ? 'R' : 'F'}_TRIG_${++nE}`); }));
    program.forEach(r => { const o = r.out; if (o && /^(ton|tof|tp|tonr|ctu|ctd)$/.test(o.type)) fbs.set(o.addr, o.type.toUpperCase()); });
    const decl = [...fbs].map(([a, t]) => `  ${a} : ${t};`).concat([...edges.values()].map(n => `  ${n} : ${n.startsWith('R') ? 'R_TRIG' : 'F_TRIG'};`));
    if (decl.length) lines.push('VAR', ...decl, 'END_VAR', '');
    for (const [e, n] of edges) lines.push(`${n}(CLK := ${v(e.addr)});`);
    if (edges.size) lines.push('');
    program.forEach((r, i) => {
      const c = stOf(tree(r), edges), o = r.out;
      lines.push(`(* ${i + 1}: ${bool(r)} *)`);
      if (!o) { lines.push(`(* بدون خرج *)`); return; }
      const pt = `T#${o.preset}S`;
      switch (o.type) {
        case 'coil': lines.push(`${v(o.addr)} := ${c};`); break;
        case 'set': lines.push(`IF ${c} THEN`, `  ${v(o.addr)} := TRUE;`, 'END_IF;'); break;
        case 'reset': lines.push(`IF ${c} THEN`, isTC(o.addr) ? (isCounter(o.addr) ? `  ${o.addr}(R := TRUE);` : `  ${o.addr}(IN := FALSE);`) : `  ${v(o.addr)} := FALSE;`, 'END_IF;'); break;
        case 'ton': case 'tof': case 'tp': case 'tonr': lines.push(`${o.addr}(IN := ${c}, PT := ${pt});`); break;
        case 'ctu': lines.push(`${o.addr}(CU := ${c}, PV := ${o.preset});`); break;
        case 'ctd': lines.push(`${o.addr}(CD := ${c}, PV := ${o.preset});`); break;
      }
    });
    return lines.join('\n');
  }

  // --- Function Block Diagram (SVG) -------------------------------------------------------------------
  // Leaves (inputs) on the left, gates to the right, the output block last. & = AND, ≥1 = OR (IEC symbols);
  // a small circle on a gate input means NOT, exactly like an NC contact in Ladder.
  const ROW = 34, COL = 92, GW = 46;
  function depth(t) { return t.lit ? 0 : t.op === 'not' ? depth(t.args[0]) : 1 + Math.max(...t.args.map(depth)); }
  function leaves(t) { return t.lit ? 1 : t.args.reduce((n, a) => n + leaves(a), 0); }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function fbdRung(r, y0, t = tree(r)) {
    const D = depth(t), n = Math.max(1, leaves(t)), h = n * ROW + 10;
    const parts = []; // leaf column at x=70 (labels to its left)
    let row = 0;
    // place(t, d) -> {x, y}: right edge and y of the node's output
    function place(node, d) {
      if (node.lit) {
        const y = y0 + 18 + row++ * ROW, e = node.lit;
        const label = e.type === 'true' ? '1' : CMP[e.type] ? `${e.addr}${CMP[e.type]}${e.k}` : e.addr;
        parts.push(`<text x="62" y="${y + 4}" class="fb-in">${esc(label)}</text>`);
        if (e.type === 'p' || e.type === 'n') { parts.push(`<rect x="66" y="${y - 9}" width="20" height="18" rx="2" class="fb-box"/><text x="76" y="${y + 4}" class="fb-sym">${e.type === 'p' ? 'P' : 'N'}</text>`); return { x: 86, y, neg: false }; }
        return { x: 70, y, neg: e.type === 'nc' };
      }
      if (node.op === 'not') { const k = place(node.args[0], d); return { ...k, neg: !k.neg }; } // NOT of a gate: a bubble on the line it feeds
      const kids = node.args.map(a => place(a, d + 1));
      const top = Math.min(...kids.map(k => k.y)), bot = Math.max(...kids.map(k => k.y)), gx = 110 + (depth(node) - 1) * COL; // gates of the same depth line up in one column
      const gy = top - 12, gh = bot - top + 24, y = (top + bot) / 2;
      kids.forEach(k => {
        parts.push(`<path d="M${k.x} ${k.y} H${gx - (k.neg ? 8 : 0)}" class="fb-w"/>`);
        if (k.neg) parts.push(`<circle cx="${gx - 4}" cy="${k.y}" r="4" class="fb-not"/>`);
      });
      parts.push(`<rect x="${gx}" y="${gy}" width="${GW}" height="${gh}" rx="3" class="fb-box"/><text x="${gx + GW / 2}" y="${gy + 16}" class="fb-sym">${node.op === 'and' ? '&amp;' : node.op === 'xor' ? '=1' : '≥1'}</text>`);
      return { x: gx + GW, y, neg: false };
    }
    const outp = place(t, 0), o = r.out, ox = Math.max(outp.x + 40, 70 + D * COL + 70), w = 92;
    parts.push(`<path d="M${outp.x} ${outp.y} H${ox - (outp.neg ? 8 : 0)}" class="fb-w"/>`);
    if (outp.neg) parts.push(`<circle cx="${ox - 4}" cy="${outp.y}" r="4" class="fb-not"/>`);
    if (!o) parts.push(`<text x="${ox + 6}" y="${outp.y + 4}" class="fb-in" text-anchor="start">—</text>`);
    else if (/^(ton|tof|tp|tonr|ctu|ctd)$/.test(o.type)) {
      const by = outp.y - 14;
      parts.push(`<rect x="${ox}" y="${by}" width="${w}" height="46" rx="3" class="fb-box out"/><text x="${ox + w / 2}" y="${by + 14}" class="fb-sym">${o.type.toUpperCase()}</text>
        <text x="${ox + 6}" y="${outp.y + 4}" class="fb-pin">${/^ct/.test(o.type) ? (o.type === 'ctu' ? 'CU' : 'CD') : 'IN'}</text><text x="${ox + 6}" y="${by + 41}" class="fb-pin">${/^ct/.test(o.type) ? 'PV ' + o.preset : 'PT ' + o.preset + 's'}</text>
        <text x="${ox + w / 2}" y="${by - 4}" class="fb-tag">${esc(o.addr)}</text>`);
    } else {
      const sym = { coil: '=', set: 'S', reset: 'R' }[o.type] || '=';
      parts.push(`<rect x="${ox}" y="${outp.y - 13}" width="${w}" height="26" rx="3" class="fb-box out"/><text x="${ox + 14}" y="${outp.y + 5}" class="fb-sym">${sym}</text><text x="${ox + 52}" y="${outp.y + 5}" class="fb-tag">${esc(o.addr)}</text>`);
    }
    return { svg: parts.join(''), h: Math.max(h, 60), w: ox + w + 10 };
  }
  function fbd(program) {
    let y = 8, w = 300; const out = [];
    program.forEach((r, i) => {
      const g = fbdRung(r, y + 6);
      out.push(`<text x="8" y="${y + 14}" class="fb-n">${i + 1}</text>${g.svg}<line x1="0" y1="${y + g.h + 8}" x2="2000" y2="${y + g.h + 8}" class="fb-sep"/>`);
      y += g.h + 16; w = Math.max(w, g.w);
    });
    return `<svg class="fbd" viewBox="0 0 ${w} ${Math.max(y, 40)}" width="${w}" height="${Math.max(y, 40)}" xmlns="http://www.w3.org/2000/svg" direction="ltr">${out.join('')}</svg>`;
  }

  // Logic circuits for exercises: expressions like ['and', 'I0.0', ['not', 'I0.1']] (ops: and, or, not, xor).
  const toTree = x => (typeof x === 'string' ? { lit: { type: 'no', addr: x } }
    : x[0] === 'not' && typeof x[1] === 'string' ? { lit: { type: 'nc', addr: x[1] } }
    : { op: x[0], args: x.slice(1).map(toTree) });
  const evalExpr = (x, bits) => (typeof x === 'string' ? !!bits[x] : x[0] === 'not' ? !evalExpr(x[1], bits)
    : x[0] === 'and' ? x.slice(1).every(a => evalExpr(a, bits)) : x[0] === 'or' ? x.slice(1).some(a => evalExpr(a, bits))
    : x.slice(1).filter(a => evalExpr(a, bits)).length % 2 === 1);
  const exprText = (x, top = true) => (typeof x === 'string' ? x : x[0] === 'not' ? `NOT ${exprText(x[1], false)}`
    : (top ? '' : '(') + x.slice(1).map(a => exprText(a, false)).join(` ${x[0].toUpperCase()} `) + (top ? '' : ')'));
  function circuit(expr, out) {
    const g = fbdRung({ out: { type: 'coil', addr: out } }, 8, toTree(expr));
    return `<svg class="fbd" viewBox="0 0 ${g.w} ${g.h + 16}" width="${g.w}" height="${g.h + 16}" xmlns="http://www.w3.org/2000/svg" direction="ltr">${g.svg}</svg>`;
  }

  // --- Instruction List (IL) -------------------------------------------------------------------------
  // LD loads the first contact, AND/OR combine, N = negated (NC), "AND(" opens a parallel group in series.
  function il(program) {
    const lines = [], pre = [], edges = new Map(); let nE = 0, nC = 0;
    const name = e => {
      if (e.type === 'p' || e.type === 'n') {
        if (!edges.has(e)) { const n = `${e.type === 'p' ? 'R' : 'F'}_TRIG_${++nE}`; edges.set(e, n); pre.push(`CAL ${n}(CLK := ${v(e.addr)})`); }
        return edges.get(e) + '.Q';
      }
      if (CMP[e.type]) { // a comparison becomes a helper bit computed before the rungs
        const n = 'CMP_' + ++nC, op = { gt: 'GT', lt: 'LT', eq: 'EQ' }[e.type];
        pre.push(`LD ${e.addr}.${isCounter(e.addr) ? 'CV' : 'ET'}`, `${op} ${isCounter(e.addr) ? e.k : `T#${e.k}S`}`, `ST ${n}`);
        return n;
      }
      return isTC(e.addr) ? e.addr + '.Q' : v(e.addr);
    };
    const neg = e => e.type === 'nc';
    program.forEach((r, i) => {
      const body = [`(* ${i + 1}: ${bool(r)} *)`];
      const cols = r.cols || [];
      if (!cols.length) body.push('LD TRUE');
      cols.forEach((c, ci) => {
        if (c.length === 1) { const e = c[0]; body.push(`${ci ? 'AND' : 'LD'}${neg(e) ? 'N' : ''} ${name(e)}`); return; }
        const [f, ...rest] = c;
        body.push(ci ? `AND${neg(f) ? 'N' : ''}( ${name(f)}` : `LD${neg(f) ? 'N' : ''} ${name(f)}`);
        rest.forEach(e => body.push(`${ci ? '  ' : ''}OR${neg(e) ? 'N' : ''} ${name(e)}`));
        if (ci) body.push(')');
      });
      const o = r.out;
      if (!o) body.push('(* بدون خرج *)');
      else if (o.type === 'coil') body.push(`ST ${v(o.addr)}`);
      else if (o.type === 'set') body.push(`S ${v(o.addr)}`);
      else if (o.type === 'reset') body.push(isTC(o.addr) ? `CALC ${o.addr}(${isCounter(o.addr) ? 'R := TRUE' : 'IN := FALSE'})` : `R ${v(o.addr)}`);
      else if (/^ct/.test(o.type)) body.push(`ST ${o.addr}.${o.type === 'ctu' ? 'CU' : 'CD'}`, `CAL ${o.addr}(PV := ${o.preset})`);
      else body.push(`ST ${o.addr}.IN`, `CAL ${o.addr}(PT := T#${o.preset}S)`);
      lines.push(...body, '');
    });
    return (pre.length ? ['(* تجهيز: الحواف والمقارنات *)', ...pre, ''] : []).concat(lines).join('\n').trim();
  }

  // --- Sequential Function Chart (SFC) ------------------------------------------------------------------
  // Read from the program: step bits are M addresses that are both SET and RESET. Contacts of a step's SET rung
  // that are other steps = where it comes from; the rest = the transition. Q coils that need a step = its actions.
  function sfcData(program) {
    const setR = {}, hasReset = new Set();
    program.forEach(r => { const o = r.out; if (!o || !/^M/.test(o.addr)) return; if (o.type === 'set') (setR[o.addr] ||= []).push(r); if (o.type === 'reset') hasReset.add(o.addr); });
    const steps = Object.keys(setR).filter(a => hasReset.has(a));
    if (steps.length < 2) return null;
    const isStep = e => e.type === 'no' && steps.includes(e.addr);
    const split = r => { const from = [], rest = []; (r.cols || []).forEach(c => (c.length === 1 && isStep(c[0]) ? from.push(c[0].addr) : rest.push(c))); return { from, cond: rest.length ? boolOf(tree({ cols: rest })) : '1' }; };
    const info = steps.map(a => {
      const { from, cond } = split(setR[a][0]), byFrom = {}; // a step reached from several steps (a loop back) has one condition per source
      setR[a].forEach(r => { const s = split(r); s.from.forEach(f => { byFrom[f] = s.cond; }); });
      const acts = program.filter(x => x.out && x.out.type === 'coil' && /^Q/.test(x.out.addr) && (x.cols || []).some(c => c.some(e => e.type === 'no' && e.addr === a))).map(x => x.out.addr);
      return { a, from, cond, byFrom, acts };
    });
    // Start with a step nothing leads to, then follow the chain.
    const order = [], left = [...info];
    let cur = left.find(s => !s.from.length) || left[0];
    while (cur) { order.push(cur); left.splice(left.indexOf(cur), 1); const last = cur.a; cur = left.find(s => s.from.includes(last)) || left[0]; }
    return order;
  }
  function sfc(program) {
    const S = sfcData(program);
    if (!S) return null;
    const W = 120, H = 38, GAP = 66, x = 40, parts = [];
    S.forEach((s, i) => {
      const y = 10 + i * (H + GAP), nx = S[i + 1] || S[0], ty = y + H + GAP / 2;
      parts.push(`<rect x="${x}" y="${y}" width="${W}" height="${H}" class="fb-box out"/>` + (i === 0 ? `<rect x="${x + 4}" y="${y + 4}" width="${W - 8}" height="${H - 8}" class="fb-box"/>` : '') +
        `<text x="${x + W / 2}" y="${y + 24}" class="fb-sym">${esc(s.a)}</text>`);
      if (s.acts.length) parts.push(`<path d="M${x + W} ${y + H / 2} H${x + W + 26}" class="fb-w"/><rect x="${x + W + 26}" y="${y + 4}" width="${40 + s.acts.length * 54}" height="${H - 8}" class="fb-box"/><text x="${x + W + 34}" y="${y + 24}" class="fb-in" style="text-anchor:start">N  ${esc(s.acts.join(' · '))}</text>`);
      parts.push(`<path d="M${x + W / 2} ${y + H} V${y + H + GAP}" class="fb-w"/><path d="M${x + W / 2 - 14} ${ty} H${x + W / 2 + 14}" class="fb-w" style="stroke-width:3"/><text x="${x + W / 2 + 22}" y="${ty + 4}" class="fb-in" style="text-anchor:start">${esc(nx.byFrom[s.a] ?? nx.cond)}</text>`);
    });
    const h = 10 + S.length * (H + GAP);
    parts.push(`<text x="${x + W / 2}" y="${h + 4}" class="fb-tag">↺ ${esc(S[0].a)}</text>`);
    const w = Math.max(560, ...S.map(s => 150 + s.cond.length * 7.6), ...S.map(s => 240 + s.acts.length * 54));
    return `<svg class="fbd" viewBox="0 0 ${w} ${h + 14}" width="${w}" height="${h + 14}" xmlns="http://www.w3.org/2000/svg" direction="ltr">${parts.join('')}</svg>`;
  }

  const api = { tree, bool, st, il, sfc, sfcData, fbd, circuit, evalExpr, exprText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PlcLang = api;
})(this);
