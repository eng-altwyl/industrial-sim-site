/* Shared wiring board: parts with screw terminals on an SVG, user-drawn wires, and net solving.
   Part types: { prefix, size(p)->[w,h], terms(p)->[[name,dx,dy]], draw(p)->svg, label?(p,name),
                 bridges?(p)->[[a,b]] closed internal links, live?(p,g), ctl?(p,name,down) }
   A part: { id, type, x, y, props:{}, st:{} }  — terminal ids are "<partId>.<name>". */
(function () {
  window.WireBoard = function (opt) {
    const svg = opt.svg, TYPES = opt.types;
    const B = { parts: [], wires: [], color: '#dc2626', selTerm: null, selPart: null, pending: null, probes: [], painting: false, toolCbs: [] };
    // Changing the tool ends colour-painting and clears the meter probes; instruments listen through toolCbs.
    let tool = 'wire';
    let symView = false; try { symView = localStorage.getItem('wb-symview') === '1'; } catch {}
    Object.defineProperty(B, 'tool', { get: () => tool, set: v => { tool = v; B.probes = []; B.pickColor(B.color, false); B.toolCbs.forEach(f => f(v)); if (gTerms) renderTerms(); } });
    svg.innerHTML = `${opt.background || ''}<g class="wb-plate"></g><g class="wb-parts"></g><g class="wb-wires"></g><g class="wb-terms"></g><g class="wb-nodes"></g><g class="wb-flags"></g>`;
    if (svg.classList) svg.classList.toggle('wb-symview', symView);
    const gParts = svg.querySelector('.wb-parts'), gWires = svg.querySelector('.wb-wires'), gTerms = svg.querySelector('.wb-terms'), gNodes = svg.querySelector('.wb-nodes'), gFlags = svg.querySelector('.wb-flags');
    const T = p => TYPES[p.type];
    B.size = (svg.getAttribute('viewBox') || '0 0 1000 680').split(/[\s,]+/).map(Number).slice(2);
    // opt.plate: the cabinet's mounting plate, light so every wire colour stands out, with a DIN rail behind each row of devices.
    function renderPlate() {
      if (!opt.plate) return;
      const [w, h] = B.size, rows = [...new Set(B.parts.filter(p => T(p).size(p)[1] === 120).map(p => p.y))];
      svg.querySelector('.wb-plate').innerHTML = `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="12" class="pl-back"/>` +
        rows.map(y => `<rect x="14" y="${y + 50}" width="${w - 28}" height="20" class="pl-rail"/><path d="M14 ${y + 55}H${w - 14}M14 ${y + 65}H${w - 14}" class="pl-lip"/>`).join('');
    }
    const byId = id => B.parts.find(p => p.id === id);
    const split = id => { const i = id.indexOf('.'); return [id.slice(0, i), id.slice(i + 1)]; };

    B.term = id => {
      const [pid, n] = split(id), p = byId(pid); if (!p) return null;
      const t = T(p).terms(p).find(x => x[0] === n); if (!t) return null;
      const [w, h] = T(p).size(p);
      return { x: p.x + t[1], y: p.y + t[2], up: t[2] < h / 2, box: [p.x, p.y, w, h] };
    };
    // Neat panel wiring: straight out of the terminal, one horizontal run, straight into the other terminal.
    // Each wire gets its own lane (i) so parallel runs sit side by side instead of on top of each other.
    // route(): the corner points of a panel-style wire (orthogonal boards); path(): its SVG path.
    const route = (a, b, i = 0) => {
      const p = B.term(a), q = B.term(b); if (!p || !q) return null;
      const lane = ((i % 7) - 3) * (opt.lane || 4), out = opt.stub || 12;
      const al = Math.abs(lane), y1 = p.y + (p.up ? -out - al : out + al), y2 = q.y + (q.up ? -out - al : out + al);
      if (p.up === q.up) { const ym = p.up ? Math.min(y1, y2) : Math.max(y1, y2); return [[p.x, p.y], [p.x, ym], [q.x, ym], [q.x, q.y]]; }
      // Terminals facing opposite ways: if the run between them would cut through a part, go round the target part's side.
      const between = p.up ? y1 > y2 : y1 < y2;
      if (between) { const ym = (y1 + y2) / 2 + lane; return [[p.x, p.y], [p.x, ym], [q.x, ym], [q.x, q.y]]; }
      const [bx, , bw] = q.box, xs = p.x <= q.x ? bx - 10 - al : bx + bw + 10 + al;
      return [[p.x, p.y], [p.x, y1], [xs, y1], [xs, y2], [q.x, y2], [q.x, q.y]];
    };
    const toD = pts => 'M' + pts.map(([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`).join(' L');
    // the same with rounded corners, like a wire bent by hand
    const smooth = raw => raw.filter((q, k) => !k || Math.hypot(q[0] - raw[k - 1][0], q[1] - raw[k - 1][1]) > 0.01).reduce((d, q, k, pts) => {
      if (!k) return `M${+q[0].toFixed(1)} ${+q[1].toFixed(1)}`;
      const n = pts[k + 1]; if (!n) return d + ` L${+q[0].toFixed(1)} ${+q[1].toFixed(1)}`;
      const p = pts[k - 1], l1 = Math.hypot(q[0] - p[0], q[1] - p[1]), l2 = Math.hypot(n[0] - q[0], n[1] - q[1]), r = Math.min(6, l1 / 2, l2 / 2), f = v => +v.toFixed(1);
      return d + ` L${f(q[0] - ((q[0] - p[0]) * r) / l1)} ${f(q[1] - ((q[1] - p[1]) * r) / l1)} Q${f(q[0])} ${f(q[1])} ${f(q[0] + ((n[0] - q[0]) * r) / l2)} ${f(q[1] + ((n[1] - q[1]) * r) / l2)}`;
    }, '');
    const path = (a, b, i = 0) => {
      if (opt.ortho) { const r = route(a, b, i); return r ? toD(r) : ''; }
      const p = B.term(a), q = B.term(b); if (!p || !q) return '';
      const d1 = p.up ? -40 : 40, d2 = q.up ? -40 : 40;
      return `M${p.x} ${p.y} C${p.x} ${p.y + d1} ${q.x} ${q.y + d2} ${q.x} ${q.y}`;
    };
    // Wire colours by what the wire carries (IEC 60445 / IEC 60204-1): each phase its colour, N blue, PE green/yellow,
    // 230V control red, +24V turquoise, 0V navy. A phase keeps its colour through the poles of breakers, contactors and
    // overloads. Only the drawing changes (the wire keeps its saved colour); a wire painted by hand keeps that colour.
    const FN = { L1: '#8b4513', L2: '#1f2937', L3: '#6b7280', N: '#2563eb', PE: '#16a34a', 'DC+': '#0891b2', 'DC-': '#1e3a8a' };
    B.autoColor = opt.autoColor !== false;
    // Control wires (no phase, N or PE) get one colour per node from this list instead of all red, so a student can
    // follow each wire from end to end. None of them looks like a phase, N, PE or the DC colours.
    const CTRL = ['#dc2626', '#ea580c', '#9333ea', '#db2777', '#0d9488', '#ca8a04', '#9f1239', '#4d7c0f'];
    let kinds = []; // per wire: 'pow' (phases, motor leads, earth) or 'ctl' (control and neutral), for the view buttons
    function autoColors() {
      const par = {}, f = x => (par[x] && par[x] !== x ? (par[x] = f(par[x])) : x), u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
      B.wires.forEach(w => u(w.a, w.b)); // nets joined by wires only
      // A phase passes through the poles (1-2, 3-4, 5-6) of breakers, contactors and overloads. Spread it net by net from
      // the supply, nearest first and device by device, so neither a star bridge (K3 joining 2-4-6) nor a reversing contactor
      // (K2 swapping L1 and L3) can give two phases one colour.
      const poles = [];
      B.parts.forEach(p => { const names = new Set(T(p).terms(p).map(([n]) => n)); if (['1', '2', '3', '4', '5', '6'].every(n => names.has(n))) [['1', '2'], ['3', '4'], ['5', '6']].forEach(ab => poles.push(ab.map(n => f(p.id + '.' + n)))); });
      const lab = new Map(); // net -> what it carries
      B.parts.forEach(p => {
        const src = T(p).sources ? T(p).sources({ ...p, st: {} }) : [];
        src.forEach(([n, l]) => { const r = f(p.id + '.' + n); if (FN[l] && !lab.has(r)) lab.set(r, l); });
      });
      for (let was = -1; was < lab.size;) { const at = new Map(lab); was = lab.size; poles.forEach(([a, b]) => [[a, b], [b, a]].forEach(([x, y]) => { if (at.has(x) && !lab.has(y)) lab.set(y, at.get(x)); })); }
      const motor = new Set(B.parts.filter(p => T(p).motor).flatMap(p => T(p).terms(p).map(([n]) => f(p.id + '.' + n))));
      kinds = B.wires.map(w => (/^(L\d|PE)$/.test(lab.get(f(w.a)) || '') || motor.has(f(w.a)) ? 'pow' : 'ctl'));
      const ctrl = new Map(); // control net -> its colour, in wire order so the same board always gets the same colours
      return B.wires.map(w => {
        if (w.manual) return null;
        const r = f(w.a), l = lab.get(r); if (l) return FN[l] || null;
        if (motor.has(r)) return null; // an inverter's outputs keep their phase colours
        if (!ctrl.has(r)) ctrl.set(r, CTRL[ctrl.size % CTRL.length]);
        return ctrl.get(r);
      });
    }
    B.colorOf = i => { const w = B.wires[i]; return (B.autoColor && autoColors()[i]) || w.c; };

    // ----- node (wire) numbers: every group of terminals joined by wires is one node, like the numbered ferrules
    // on a real panel. Supply nodes keep their names (L1 L2 L3 N PE); the rest are numbered top-left first.
    B.showNodes = opt.nodes !== false; B.hlNode = null;
    // Net labels (like Proteus terminals): a terminal with a label joins every other terminal with the same name,
    // without a drawn wire. Types only change the symbol: in, out, bi, power (supply names), gnd.
    B.labels = {};
    const LBL_TYPES = ['in', 'out', 'bi', 'power', 'gnd'];
    let nodeName = new Map();
    function numberNodes() {
      const f = B.nets(() => true), groups = new Map();
      const add = id => { const r = f(id); (groups.get(r) || groups.set(r, new Set()).get(r)).add(id); };
      for (const w of B.wires) { add(w.a); add(w.b); }
      for (const id in B.labels) if (B.term(id)) add(id);
      const names = new Map(), rest = [];
      for (const [r, ids] of groups) {
        let label = null;
        for (const id of ids) {
          const [pid, n] = id.split('.'), p = byId(pid), src = p && T(p).sources && T(p).sources(p);
          const hit = src && src.find(([t]) => t === n); if (hit) { label = hit[1]; break; }
        }
        if (!label) for (const id of ids) if (B.labels[id]) { label = B.labels[id].name; break; }
        if (label) names.set(r, label);
        else { const pos = [...ids].map(B.term).filter(Boolean); rest.push([r, Math.min(...pos.map(q => q.y)), Math.min(...pos.map(q => q.x))]); }
      }
      // automatic numbers skip any name already used by a label, so a number never means two different nodes
      const taken = new Set(Object.values(B.labels).map(L => L.name)); let k = 0;
      rest.sort((a, b) => a[1] - b[1] || a[2] - b[2]).forEach(([r]) => { do k++; while (taken.has(String(k))); names.set(r, String(k)); });
      nodeName = new Map(); for (const [r, ids] of groups) for (const id of ids) nodeName.set(id, names.get(r));
    }
    B.nodeOf = id => nodeName.get(id) || null;
    function renderNodes() {
      numberNodes();
      if (!B.showNodes) { gNodes.innerHTML = ''; return; }
      // one number per wire, on a free stretch of it: never over a terminal, a part or another number. A wire with no
      // free stretch goes without, unless its node has no number yet.
      const busy = [], hits = (x, y, w) => busy.some(b => Math.abs(x - b[0]) < (w + b[2]) / 2 + 3 && Math.abs(y - b[1]) < (14 + b[3]) / 2 + 2);
      B.parts.forEach(p => { const [w, h] = T(p).size(p); busy.push([p.x + w / 2, p.y + h / 2 - 6, w, h + 12]); });
      const have = new Set(), tags = wireEls.map(() => ''), tag = (i, n, x, y, wd) => { busy.push([x, y, wd, 14]); have.add(n); tags[i] = `<g class="wb-node ${B.hlNode === n ? 'hl' : ''}" data-n="${n}" data-k="${kinds[i] || ''}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="${-wd / 2}" y="-7" width="${wd}" height="14" rx="4"/><text y="3.5">${n}</text></g>`; };
      const late = [];
      wireEls.forEach((el, i) => {
        const n = B.nodeOf(B.wires[i].a); if (!n) return; const wd = 8 + n.length * 6.5;
        let len; try { len = el.getTotalLength(); } catch { return; }
        for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.12, 0.88]) { const q = el.getPointAtLength(len * f); if (!hits(q.x, q.y, wd)) return tag(i, n, q.x, q.y, wd); }
        late.push([el, i, n, wd, len]);
      });
      late.forEach(([el, i, n, wd, len]) => { if (!have.has(n)) { const q = el.getPointAtLength(len / 2); tag(i, n, q.x, q.y, wd); } });
      gNodes.innerHTML = tags.join('');
      focus();
      renderFlags();
    }
    // Follow one node: its wires and numbers stay, the rest fade. Rest the mouse on a wire, or tap a number to keep it.
    let hover = null;
    function focus() {
      const n = hover || B.hlNode; svg.classList.toggle('wb-dim', !!n);
      wireEls.forEach((el, i) => { const on = !!n && B.nodeOf(B.wires[i].a) === n; el.parentNode.classList.toggle('on', on); });
      gNodes.querySelectorAll('.wb-node').forEach(g => g.classList.toggle('on', g.dataset.n === n));
      gTerms.querySelectorAll('.wb-term').forEach(g => g.classList.toggle('on', !!n && B.nodeOf(g.dataset.t) === n));
    }
    const aim = e => { if (e.pointerType !== 'mouse' || B._dragging) return; const w = e.target.closest('.wb-wire, .wb-node'), n = w ? (w.dataset.n || (B.wires[+w.dataset.w] && B.nodeOf(B.wires[+w.dataset.w].a))) : null; if (n !== hover) { hover = n; focus(); } };
    svg.addEventListener('pointerover', aim); svg.addEventListener('pointerleave', () => { if (hover) { hover = null; focus(); } });
    // Flag shape per type, drawn beside the terminal (above it for top terminals, below for bottom ones).
    function renderFlags() {
      gFlags.innerHTML = Object.entries(B.labels).map(([id, L]) => {
        const q = B.term(id); if (!q) return '';
        const name = L.name, w = 18 + name.length * 7.5, dy = q.up ? -26 : 26, y = q.y + dy, x = q.x - w / 2;
        const shape = {
          in: `M${x} ${y} L${x + 8} ${y - 8} H${x + w} V${y + 8} H${x + 8} Z`,
          out: `M${x} ${y - 8} H${x + w - 8} L${x + w} ${y} L${x + w - 8} ${y + 8} H${x} Z`,
          bi: `M${x} ${y} L${x + 8} ${y - 8} H${x + w - 8} L${x + w} ${y} L${x + w - 8} ${y + 8} H${x + 8} Z`,
          power: `M${x} ${y - 8} H${x + w} V${y + 8} H${x} Z`,
          gnd: `M${x} ${y - 8} H${x + w} V${y + 8} H${x} Z`,
        }[L.type] || '';
        const deco = L.type === 'power' ? `<path d="M${x + 3} ${y - 11} H${x + w - 3}" class="wb-flag-bar"/>` : L.type === 'gnd' ? `<path d="M${x + w / 2 - 9} ${y + 12} h18 M${x + w / 2 - 5} ${y + 15} h10 M${x + w / 2 - 2} ${y + 18} h4" class="wb-flag-bar"/>` : '';
        const hl = B.hlNode && B.nodeOf(id) === B.hlNode ? ' hl' : '';
        return `<g class="wb-flag t-${L.type}${hl}" data-t="${id}"><path d="M${q.x} ${q.y} V${y + (q.up ? 8 : -8)}" class="wb-flag-stub"/><path d="${shape}" class="wb-flag-body"/>${deco}<text x="${q.x}" y="${y + 4}">${name}</text></g>`;
      }).join('');
    }
    B.setLabel = (id, name, type) => {
      if (!name) delete B.labels[id];
      else B.labels[id] = { name, type: LBL_TYPES.includes(type) ? type : 'bi' };
      changed();
    };
    B.toggleNodes = v => { B.showNodes = v ?? !B.showNodes; renderNodes(); };

    // Each wire its own lane in the channels between the parts (js/wire-router.js). Worked out again only when a part
    // moved or the wires changed; the wires that stayed keep their lanes. While a part is dragged: the quick route.
    let memo = { key: '', R: null };
    function routes() {
      if (!window.WireRouter || B._dragging) return null;
      const boxes = B.parts.map(p => [p.x, p.y, ...T(p).size(p)]), key = JSON.stringify([boxes, B.wires.map(w => [w.a, w.b])]);
      if (key !== memo.key) {
        const end = id => ({ id, ...B.term(id) });
        memo = { key, R: WireRouter.route(boxes, B.wires.map(w => ({ a: end(w.a), b: end(w.b) })), { size: B.size, drawn: !opt.plate, keep: memo.R && memo.R.keep }) };
      }
      return memo.R;
    }
    function renderWires() {
      B.wires = B.wires.filter(w => B.term(w.a) && B.term(w.b));
      const R = opt.ortho ? routes() : null, P = opt.ortho ? B.wires.map((w, i) => (R && R[i]) || route(w.a, w.b, i)) : null;
      const auto = B.autoColor ? autoColors() : [];
      gWires.innerHTML = B.wires.map((w, i) => { const d = P && P[i] ? smooth(P[i]) : path(w.a, w.b, i), c = auto[i] || w.c;
        // a halo in the board colour under each wire: where a later wire crosses an earlier one it shows a small gap,
        // so a crossing never looks like a joint
        return `<g class="wb-w k-${kinds[i] || 'ctl'}"><path d="${d}" class="wb-halo" pointer-events="none"/><path d="${d}" class="wb-wire" data-w="${i}" stroke="${c}"><title>${w.a} ↔ ${w.b}</title></path>` + (c === '#16a34a' ? `<path d="${d}" class="wb-pe" pointer-events="none"/>` : '') + '</g>'; }).join('');
      wireEls = [...gWires.querySelectorAll('.wb-wire')];
      renderNodes();
    }
    let wireEls = [];
    // paint(fn): fn(wire) -> '' | 'ac' | 'dc' | 'air'; marks energised wires (only touches the DOM on change).
    B.paint = fn => wireEls.forEach((el, i) => { const c = fn(B.wires[i]) || ''; if (el.dataset.live !== c) { el.dataset.live = c; el.setAttribute('class', 'wb-wire' + (c ? ' live-' + c : '')); } });
    // Assistant (js/assist.js): terminals that glow, a dashed route between them, and the part to operate.
    let glow = [], guideOn = false, glowPart = '';
    let focusKey = '';
    B.guide = (ids, route, part) => {
      glow = ids; guideOn = !!route; glowPart = part || ''; renderTerms(); B.parts.forEach(p => p._g && p._g.classList.toggle('as-part', p.id === glowPart));
      // Phone: a new step zooms the board onto the place to tap, so the terminals are big enough for a finger (⤢ shows it all again).
      const key = (ids || []).join() + '|' + glowPart;
      if (key !== focusKey && window.matchMedia && matchMedia('(max-width:760px)').matches) {
        focusKey = key; const p = glowPart && byId(glowPart);
        const pts = (ids && ids.length ? ids : p ? T(p).terms(p).map(([n]) => p.id + '.' + n) : []).map(B.term).filter(Boolean);
        if (pts.length && B.focusOn) B.focusOn(pts);
      }
    };
    function renderTerms() {
      gTerms.innerHTML = B.parts.map(p => {
        const [, h] = T(p).size(p);
        return T(p).terms(p).map(([n, dx, dy]) => {
          const id = p.id + '.' + n, x = p.x + dx, y = p.y + dy, up = dy < h / 2;
          const lab = String(T(p).label ? T(p).label(p, n) : n);
          return `<g class="wb-term ${glow.includes(id) ? 'glow' : ''} ${B.selTerm === id ? 'sel' : ''} ${B.probes.includes(id) ? 'probe-' + (B.probes.indexOf(id) + 1) : ''}" data-t="${id}"><circle class="wb-hit" cx="${x}" cy="${y}" r="10.5"/><circle cx="${x}" cy="${y}" r="6.5"/><path class="scr" d="M${x - 3.5} ${y}h7M${x} ${y - 3.5}v7"/><text x="${x}" y="${y + (up ? 18 : -10)}" ${lab.length > 2 ? 'class="tl"' : ''}>${lab}</text></g>`;
        }).join('');
      }).join('') + (guideOn && glow.length === 2 ? `<path class="wb-guide" d="${path(glow[0], glow[1], B.wires.length)}"/>` : '');
    }
    // Electrical parts also carry their IEC symbol; the board's "رمز" button shows one or the other (CSS: svg.wb-symview).
    const elec = t => window.Electric && Electric.symbol && Electric.TYPES[Object.keys(Electric.TYPES).find(k => Electric.TYPES[k] === t)] === t;
    // The name above a part sits in the widest space between its top screws, clear of the wires leaving them.
    const pidX = p => {
      const [w, h] = T(p).size(p), x = [0, ...T(p).terms(p).filter(t => t[2] < h / 2).map(t => t[1]).sort((a, b) => a - b), w];
      return x.length < 3 ? w / 2 : x.slice(1).map((v, i) => [v - x[i], (v + x[i]) / 2]).sort((a, b) => b[0] - a[0] || Math.abs(a[1] - w / 2) - Math.abs(b[1] - w / 2))[0][1];
    };
    function renderPart(p) {
      const t = T(p), body = elec(t) ? `<g class="pv-real">${t.draw(p)}</g>${Electric.symbol(t, p)}` : t.draw(p);
      return `<g class="wb-part ${B.selPart === p ? 'sel' : ''} ${p.id === glowPart ? 'as-part' : ''}" data-id="${p.id}" data-type="${p.type}" transform="translate(${p.x} ${p.y})">${body}<text class="wb-pid" x="${pidX(p)}" y="-6">${p.id}</text></g>`;
    }
    B.render = () => {
      renderPlate();
      gParts.innerHTML = B.parts.map(renderPart).join('');
      B.parts.forEach(p => (p._g = gParts.querySelector(`[data-id="${p.id}"]`)));
      renderTerms(); renderWires();
    };
    B.live = () => B.parts.forEach(p => {
      T(p).live && p._g && T(p).live(p, p._g);
      if (p._g && symView && elec(T(p))) Electric.symLive(T(p), p, p._g);
      // Show where the fault is: red = failed (tripped, burnt, welded, blown), orange = overheating.
      if (!p._g) return;
      const st = p.st, lim = st.rating ? (T(p).thermal ? 150 : T(p).breaker ? 300 : 400) : 0;
      const bad = !!(st.trip || st.burnt || st.welded || st.blown), warm = !bad && lim && (st.heat || 0) > lim * 0.4;
      p._g.classList.toggle('wb-fault', bad); p._g.classList.toggle('wb-warm', !!warm);
      // A destroyed part smokes (a tripped breaker only glows red: it did its job).
      const dead = !!(st.burnt || st.welded || st.blown), sm = p._g.querySelector('.wb-smoke');
      if (dead && !sm) p._g.insertAdjacentHTML('beforeend', `<g class="wb-smoke" transform="translate(${T(p).size(p)[0] / 2} 8)">${[0, 1, 2, 3, 4].map(i => `<circle r="${7 + i * 2}" style="--d:${(i * 0.36).toFixed(2)}s;--x:${(i % 2 ? 1 : -1) * (3 + i * 3)}px"/>`).join('')}</g>`);
      else if (!dead && sm) sm.remove();
    });
    // mark(fn): fn(wire) -> true flashes that wire (e.g. the nets of a short circuit).
    B.mark = fn => wireEls.forEach((el, i) => el.classList.toggle('wb-flash', !!fn(B.wires[i])));
    const changed = () => { B.render(); opt.onChange && opt.onChange(); };

    B.newId = type => {
      const pre = TYPES[type].prefix, re = new RegExp('^' + pre + '(\\d+)$');
      const n = B.parts.reduce((m, p) => { const r = re.exec(p.id); return r ? Math.max(m, +r[1]) : m; }, 0);
      return pre + (n + 1);
    };
    B.add = (type, x, y, props = {}, id) => {
      const p = { id: id || B.newId(type), type, x, y, props: { ...(TYPES[type].props || {}), ...props }, st: {} };
      B.parts.push(p); return p;
    };
    B.pick = id => { B.selPart = byId(id); B.render(); opt.onSelect && opt.onSelect(B.selPart); }; // as if the part was clicked
    B.remove = p => { B.parts = B.parts.filter(x => x !== p); if (B.selPart === p) B.selPart = null; changed(); };
    B.connect = (a, b, c = B.color) => { if (a !== b && !B.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) B.wires.push({ a, b, c, s: B.section || 2.5 }); };
    B.link = (a, b, c) => { B.connect(a, b, c); changed(); };
    B.unlink = w => { B.wires = B.wires.filter(x => x !== w); changed(); };
    // Put the parts on rails with room for the wires between them; the board grows as tall as it needs.
    const tidy = wires => { if (window.WireRouter) B.resize(WireRouter.arrange({ parts: B.parts, wires: Array.isArray(wires) ? wires : B.wires }, TYPES, B.size[0])); };
    B.arrange = () => { tidy(); changed(); };
    B.resize = h => { B.size[1] = vb0[3] = h; B.fit(); };
    B.byId = byId; B.svg = svg;
    B.showProbes = ids => { B.probes = ids; renderTerms(); };
    // pickColor(c): new wires take colour c and, until the same colour is pressed again, a click on a wire repaints it.
    B.pickColor = (c, arm = !(B.painting && c === B.color)) => {
      B.color = c; B.painting = arm && (!B.tool || B.tool === 'wire');
      const h = svg.parentElement && svg.parentElement.querySelector('.wb-hint');
      if (h) { h.hidden = !B.painting; h.style.setProperty('--c', c); }
      svg.classList.toggle('wb-painting', B.painting);
    };
    B.types = TYPES;
    B.save = () => ({ parts: B.parts.map(({ id, type, x, y, props }) => ({ id, type, x, y, props })), wires: B.wires.map(({ a, b, c, s }) => ({ a, b, c, s })), labels: B.labels });
    // Untrusted input (imported file / localStorage): keep only known types, safe ids, numeric or a-z props, hex colours.
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const num = (v, lo, hi, def) => (v === null || v === '' || !Number.isFinite(+v) ? def : Math.min(hi, Math.max(lo, +v)));
    // arrange: true lays the parts out on rails; a list of wires {a, b} leaves room for those (an exercise not wired yet)
    B.load = (d, arrange) => {
      B.parts = []; B.wires = []; B.selPart = null; B.selTerm = null; B.labels = {};
      const ld = d && d.labels && typeof d.labels === 'object' ? d.labels : {};
      for (const k of Object.keys(ld)) { const L = ld[k]; if (/^[A-Z]{1,2}\d+\.[A-Za-z0-9+-]{1,4}$/.test(k) && L && /^[A-Za-z0-9_+-]{1,10}$/.test(L.name)) B.labels[k] = { name: L.name, type: LBL_TYPES.includes(L.type) ? L.type : 'bi' }; }
      (Array.isArray(d && d.parts) ? d.parts : []).forEach(p => {
        if (!p || !own(TYPES, p.type) || !/^[A-Z]{1,2}\d+$/.test(p.id) || byId(p.id)) return;
        const def = TYPES[p.type].props || {}, props = {};
        for (const k in def) {
          const v = p.props && p.props[k];
          props[k] = typeof def[k] === 'number' ? num(v, 0, 1000, def[k]) : typeof v === 'string' && /^[A-Za-z0-9]{1,12}$/.test(v) ? v : def[k];
        }
        B.add(p.type, num(p.x, 0, 1600, 20), num(p.y, 0, 1200, 20), props, p.id);
      });
      if (opt.plate) B.resize(Math.max(baseH, ...B.parts.map(p => p.y + T(p).size(p)[1] + 40))); // a saved tall panel opens whole
      (Array.isArray(d && d.wires) ? d.wires : []).forEach(w => {
        if (w && typeof w.a === 'string' && typeof w.b === 'string') B.wires.push({ a: w.a, b: w.b, c: /^#[0-9a-f]{6}$/i.test(w.c) ? w.c : '#dc2626', s: [0.75, 1, 1.5, 2.5, 4, 6, 10].includes(+w.s) ? +w.s : 2.5 });
      });
      if (arrange) tidy(arrange);
      changed();
    };
    B.clearWires = () => { B.wires = []; changed(); };

    // Union-find over wires + every part's currently closed internal links.
    // skip(part) -> true leaves that part's internal links open (used to trace current through thermal devices).
    B.nets = skip => {
      const par = new Map();
      const f = x => { let r = x; while (par.has(r)) r = par.get(r); while (par.has(x)) { const n = par.get(x); par.set(x, r); x = n; } return r; };
      const u = (a, b) => { a = f(a); b = f(b); if (a !== b) par.set(a, b); };
      B.wires.forEach(w => !w.burnt && u(w.a, w.b)); // a burnt cable is an open circuit
      const byName = {};
      for (const id in B.labels) { const n = B.labels[id].name; if (byName[n]) u(byName[n], id); else byName[n] = id; }
      for (const p of B.parts) {
        const src = T(p).sources && T(p).sources(p); if (!src) continue;
        for (const [t, lbl] of src) if (byName[lbl]) u(p.id + '.' + t, byName[lbl]);
      }
      B.parts.forEach(p => (T(p).bridges && !(skip && skip(p)) ? T(p).bridges(p) : []).forEach(([a, b]) => u(p.id + '.' + a, p.id + '.' + b)));
      return f;
    };

    // ----- pointer handling
    const pt = e => { const m = svg.getScreenCTM().inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return { x: q.x, y: q.y }; };
    const snap = v => Math.round(v / 10) * 10;
    let down = null, drag = null, ctl = null;
    // ----- zoom & pan: the board starts fitted to its card; pinch (two fingers), Ctrl+wheel or the +/−/⤢ buttons zoom,
    // one finger on an empty spot pans while zoomed in. Zooming only changes the viewBox, so clicks keep working.
    const baseH = B.size[1], vb0 = (svg.getAttribute('viewBox') || '0 0 1000 680').split(/[\s,]+/).map(Number);
    let vb = vb0.slice(), pinch = null, pan = null;
    const ptrs = new Map();
    const zoomed = () => vb[2] < vb0[2] - 0.5;
    const setVB = () => { svg.setAttribute('viewBox', vb.map(v => +v.toFixed(2)).join(' ')); svg.classList.toggle('wb-zoomed', zoomed()); };
    const keepInside = () => {
      if (!zoomed()) { vb = vb0.slice(); return; }
      vb[0] = Math.min(Math.max(vb[0], vb0[0]), vb0[0] + vb0[2] - vb[2]); vb[1] = Math.min(Math.max(vb[1], vb0[1]), vb0[1] + vb0[3] - vb[3]);
    };
    B.zoom = (k, cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2) => { // k > 1 zooms in around the board point (cx, cy)
      const w = Math.min(vb0[2], Math.max(vb0[2] / 6, vb[2] / k)), h = (w * vb0[3]) / vb0[2];
      vb = [cx - ((cx - vb[0]) * w) / vb[2], cy - ((cy - vb[1]) * h) / vb[3], w, h]; keepInside(); setVB();
    };
    B.fit = () => { vb = vb0.slice(); setVB(); };
    // Show these board points large: the smallest view that holds them with a margin, never closer than 2.6x.
    B.focusOn = pts => {
      const xs = pts.map(q => q.x), ys = pts.map(q => q.y), A = vb0[3] / vb0[2];
      let w = Math.max(Math.max(...xs) - Math.min(...xs) + 140, vb0[2] / 2.6), h = w * A;
      if (Math.max(...ys) - Math.min(...ys) + 140 > h) { h = Math.max(...ys) - Math.min(...ys) + 140; w = h / A; }
      w = Math.min(w, vb0[2]); h = w * A;
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      vb = [cx - w / 2, cy - h / 2, w, h]; keepInside(); setVB();
    };
    svg.addEventListener('pointerdown', e => {
      const c = e.target.closest('[data-ctl]');
      if (c) {
        const p = byId(c.closest('.wb-part').dataset.id);
        ctl = { p, n: c.dataset.ctl }; T(p).ctl && T(p).ctl(p, ctl.n, true);
        opt.onCtl && opt.onCtl(p, true); // lets a paused page solve one step while the button is held
        try { svg.setPointerCapture(e.pointerId); } catch {}
        e.preventDefault(); return;
      }
      down = { x: e.clientX, y: e.clientY, t: e.target };
      if (zoomed() && !B.pending && !e.target.closest('.wb-part, .wb-term, .wb-wire')) {
        pan = { x: e.clientX, y: e.clientY, vb: vb.slice() }; try { svg.setPointerCapture(e.pointerId); } catch {}
      }
      const g = e.target.closest('.wb-part');
      if (g && opt.editable && !e.target.closest('.wb-term')) {
        const p = byId(g.dataset.id), q = pt(e);
        drag = { p, dx: q.x - p.x, dy: q.y - p.y, moved: false };
        try { svg.setPointerCapture(e.pointerId); } catch {}
      }
    });
    svg.addEventListener('pointermove', e => {
      if (!drag) return;
      const q = pt(e), x = snap(q.x - drag.dx), y = snap(q.y - drag.dy);
      if (x === drag.p.x && y === drag.p.y) return;
      drag.p.x = x; drag.p.y = y; drag.moved = true; B._dragging = true;
      drag.p._g.setAttribute('transform', `translate(${x} ${y})`);
      renderTerms(); renderWires();
    });
    const up = e => {
      if (ctl) { const c = ctl; T(c.p).ctl && T(c.p).ctl(c.p, c.n, false); ctl = null; opt.onCtl && opt.onCtl(c.p, false); return; }
      if (drag) { const d = drag; drag = null; if (d.moved) { B._dragging = false; renderWires(); opt.onChange && opt.onChange(); return; } }
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4, t = down.t; down = null;
      if (moved) return;
      const flag = t.closest('.wb-flag');
      if (flag) { if (B.tool === 'label') return openLabel(flag.dataset.t); const n = B.nodeOf(flag.dataset.t); B.hlNode = B.hlNode === n ? null : n; renderNodes(); return; }
      const node = t.closest('.wb-node');
      if (node) { B.hlNode = B.hlNode === node.dataset.n ? null : node.dataset.n; renderNodes(); opt.onNode && opt.onNode(B.hlNode); return; }
      const term = t.closest('.wb-term'), wire = t.closest('.wb-wire'), part = t.closest('.wb-part');
      if (term) return clickTerm(term.dataset.t);
      if (wire) {
        const w = B.wires[+wire.dataset.w];
        if (B.tool === 'clamp') return opt.onClamp && opt.onClamp(w);
        if (B.painting && B.tool === 'wire') { if (w.c !== B.color || !w.manual) { w.c = B.color; w.manual = true; changed(); } return; } // painted by hand: keeps this colour
        if (B.tool === 'size') { w.s = B.section || 2.5; w.heat = 0; changed(); return opt.onWireSize && opt.onWireSize(w); } // replace the cable with the chosen cross-section
        if (B.tool && B.tool !== 'wire') return; // measuring tools never delete a wire by accident
        if (opt.canEdit && !opt.canEdit()) return;
        B.wires.splice(+wire.dataset.w, 1); return changed();
      }
      if (part && B.tool === 'why' && opt.onWhy) return opt.onWhy(byId(part.dataset.id));
      if (part) { B.selPart = byId(part.dataset.id); B.render(); if (opt.onSelect) return opt.onSelect(B.selPart); return B.info && B.info(part.dataset.id); } // no properties panel: open the info card
      if (B.pending) { const q = pt(e), p = B.add(B.pending, snap(q.x - 20), snap(q.y - 20)); B.pending = null; opt.onAdd && opt.onAdd(p); B.selPart = p; changed(); return opt.onSelect && opt.onSelect(p); }
      if (B.selPart || B.selTerm) { B.selPart = null; B.selTerm = null; B.render(); opt.onSelect && opt.onSelect(null); }
    };
    svg.addEventListener('pointerup', up);
    // Pinch and pan run before the handlers above (capture phase) and swallow the event when they use it.
    svg.addEventListener('pointerdown', e => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size !== 2) return;
      if (ctl) { T(ctl.p).ctl && T(ctl.p).ctl(ctl.p, ctl.n, false); ctl = null; } // a second finger cancels the first one's action
      down = null; drag = null; pan = null;
      const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
      e.stopImmediatePropagation();
    }, true);
    svg.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, m = pt({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
        B.zoom(d / pinch.d, m.x, m.y); pinch.d = d; e.stopImmediatePropagation(); return;
      }
      if (pan) {
        const sc = vb[2] / svg.getBoundingClientRect().width;
        vb[0] = pan.vb[0] - (e.clientX - pan.x) * sc; vb[1] = pan.vb[1] - (e.clientY - pan.y) * sc; keepInside(); setVB();
        if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 4) down = null; // a pan is not a click
        e.stopImmediatePropagation();
      }
    }, true);
    const lift = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) pan = null; };
    // listen on the window: a finger lifted outside the board must not stay counted (it would turn the next tap into a pinch)
    addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
    svg.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const q = pt(e); B.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, q.x, q.y); }, { passive: false });
    // zoom buttons in the corner of the board's card
    const host = svg.parentElement;
    if (host) {
      host.classList.add('wb-host');
      host.insertAdjacentHTML('beforeend', `<div class="wb-zoom" dir="ltr"><button type="button" data-z="in" aria-label="تكبير">+</button><button type="button" data-z="out" aria-label="تصغير">−</button><button type="button" data-z="fit" aria-label="ملاءمة الشاشة">⤢</button><button type="button" data-z="nodes" class="${B.showNodes ? 'on' : ''}" aria-label="أرقام النقاط">#</button>${Object.values(TYPES).some(elec) ? `<button type="button" data-z="sym" class="wb-symbtn${symView ? ' on' : ''}" aria-pressed="${symView}" title="عرض القطع كرموز المخطط" aria-label="عرض القطع كرموز المخطط">⎍</button>` : ''}</div><div class="wb-hint" hidden><i></i>اضغط أي سلك ليأخذ هذا اللون · اضغط اللون مرة ثانية للرجوع للحذف</div>`);
      if (opt.plate) { // look at the power circuit or the control circuit alone
        host.insertAdjacentHTML('afterbegin', '<div class="wb-view" role="group"><button type="button" data-v="" class="on" aria-pressed="true">كل الأسلاك</button><button type="button" data-v="pow" aria-pressed="false">القدرة</button><button type="button" data-v="ctl" aria-pressed="false">التحكم</button></div>');
        host.querySelector('.wb-view').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; svg.classList.toggle('v-pow', b.dataset.v === 'pow'); svg.classList.toggle('v-ctl', b.dataset.v === 'ctl'); host.querySelectorAll('.wb-view button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); });
      }
      host.querySelector('.wb-zoom').addEventListener('click', e => { const z = e.target.closest('[data-z]')?.dataset.z; if (z === 'in') B.zoom(1.4); if (z === 'out') B.zoom(1 / 1.4); if (z === 'fit') B.fit(); if (z === 'nodes') { B.toggleNodes(); e.target.classList.toggle('on', B.showNodes); }
        if (z === 'sym') { symView = !symView; localStorage.setItem('wb-symview', symView ? '1' : ''); svg.classList.toggle('wb-symview', symView); e.target.classList.toggle('on', symView); e.target.setAttribute('aria-pressed', symView); B.live(); } });
    }

    // ----- part info card: press and hold a part (touch) or rest the mouse on it to see its data sheet and live state.
    if (host && window.PartInfo) {
      const pop = document.createElement('div'); pop.className = 'wb-pop'; pop.hidden = true; host.appendChild(pop);
      let holdT = null, hoverT = null, live = null, shown = null, start = null, pinned = false; // pinned: opened by a press, so moving the mouse away keeps it
      const hide = () => { clearTimeout(holdT); clearTimeout(hoverT); clearInterval(live); holdT = hoverT = null; shown = null; pinned = false; pop.hidden = true; };
      const place = (cx, cy) => {
        const hr = host.getBoundingClientRect(), w = Math.min(340, hr.width - 16);
        pop.style.width = w + 'px';
        const x = Math.min(Math.max(8, cx - hr.left - w / 2), hr.width - w - 8);
        pop.style.left = x + 'px'; pop.style.top = '0px';
        const h = pop.offsetHeight, below = cy - hr.top + 18;
        pop.style.top = (below + h < hr.height || cy - hr.top - h - 18 < 0 ? below : cy - hr.top - h - 18) + 'px';
      };
      const show = (p, cx, cy) => {
        shown = p;
        const fill = () => { if (!shown || !B.parts.includes(shown)) return hide(); pop.innerHTML = PartInfo.html(B, shown); };
        fill(); pop.hidden = false; place(cx, cy);
        clearInterval(live); live = setInterval(fill, 400); // live values while the card is open
      };
      pop.addEventListener('click', e => { if (e.target.closest('.wb-pop-x')) hide(); });
      svg.addEventListener('pointerdown', e => {
        const g = e.target.closest('.wb-part'); hide();
        if (!g || e.target.closest('[data-ctl], .wb-term')) return;
        const p = byId(g.dataset.id); start = { x: e.clientX, y: e.clientY };
        holdT = setTimeout(() => { // held still: show the card instead of dragging or selecting
          if (drag && drag.moved) return;
          drag = null; down = null; show(p, start.x, start.y);
          if (navigator.vibrate) navigator.vibrate(12);
        }, 500);
      }, true);
      svg.addEventListener('pointermove', e => { if (holdT && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) { clearTimeout(holdT); holdT = null; } }, true);
      addEventListener('pointerup', () => { clearTimeout(holdT); holdT = null; }, true);
      svg.addEventListener('pointerover', e => {
        if (e.pointerType !== 'mouse' || shown || ptrs.size || opt.onSelect) return; // a page with a properties panel explains the part there
        // over a terminal, or with a measuring tool in hand, the card would cover the next click: no hover card
        const g = e.target.closest('.wb-part'); if (!g || e.target.closest('.wb-term') || (B.tool && B.tool !== 'wire')) { clearTimeout(hoverT); return; }
        clearTimeout(hoverT); const p = byId(g.dataset.id);
        hoverT = setTimeout(() => show(p, e.clientX, e.clientY), 700);
      });
      svg.addEventListener('pointerout', e => {
        if (e.pointerType !== 'mouse') return;
        const g = e.target.closest('.wb-part'); if (g && e.relatedTarget && g.contains(e.relatedTarget)) return;
        clearTimeout(hoverT); if (shown && !pinned && !pop.contains(e.relatedTarget)) hide();
      });
      pop.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pinned) hide(); });
      B.info = (id, cx, cy) => { const p = byId(id); if (p) { const r = p._g.getBoundingClientRect(); clearTimeout(hoverT); show(p, cx ?? r.left + r.width / 2, cy ?? r.bottom); pinned = true; } };
    }
    svg.addEventListener('pointercancel', () => { ctl && T(ctl.p).ctl && T(ctl.p).ctl(ctl.p, ctl.n, false); ctl = null; if (B._dragging) { B._dragging = false; renderWires(); } drag = null; down = null; });

    // ----- net-label editor (label tool): name + type for one terminal; same name = connected without a wire.
    const LBL_NAMES = { in: 'دخل Input', out: 'خرج Output', bi: 'ثنائي الاتجاه', power: 'تغذية Power', gnd: 'أرضي Ground' };
    let lblBox = null;
    function openLabel(id) {
      if (!host) return;
      if (!lblBox) {
        lblBox = document.createElement('div'); lblBox.className = 'wb-lbl-ed'; lblBox.hidden = true; host.appendChild(lblBox);
        lblBox.addEventListener('click', e => {
          const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
          const t = lblBox.dataset.t;
          if (a === 'save') {
            const name = lblBox.querySelector('input').value.trim().toUpperCase();
            if (!/^[A-Z0-9_+-]{1,10}$/.test(name)) { lblBox.querySelector('.lbl-err').hidden = false; return; }
            B.setLabel(t, name, lblBox.querySelector('select').value);
          }
          if (a === 'del') B.setLabel(t, '');
          lblBox.hidden = true;
        });
        lblBox.addEventListener('keydown', e => { if (e.key === 'Enter') lblBox.querySelector('[data-a=save]').click(); if (e.key === 'Escape') lblBox.hidden = true; });
      }
      const cur = B.labels[id] || {}, used = [...new Set(Object.values(B.labels).map(L => L.name))];
      const src = B.parts.flatMap(p => (T(p).sources ? T(p).sources(p).map(([, l]) => l) : []));
      lblBox.dataset.t = id;
      lblBox.innerHTML = `<b>🏷 تسمية الطرف <span dir="ltr">${id}</span></b>
        <label>الاسم <input value="${cur.name || ''}" maxlength="10" list="wbLblNames" dir="ltr" placeholder="مثال: 5 أو CTL أو L1"></label>
        <datalist id="wbLblNames">${[...new Set([...used, ...src])].map(n => `<option value="${n}">`).join('')}</datalist>
        <label>النوع <select>${Object.entries(LBL_NAMES).map(([k, v]) => `<option value="${k}" ${(cur.type || 'bi') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <p class="lbl-hint">كل الأطراف التي تحمل نفس الاسم متصلة بدون سلك. للتغذية اكتب اسمها: L1 أو L2 أو L3 أو N، وللأرضي PE.</p>
        <p class="lbl-err" hidden>الاسم: حروف إنجليزية أو أرقام فقط (حتى 10).</p>
        <div class="row"><button type="button" class="btn sm pri" data-a="save">حفظ</button>${cur.name ? '<button type="button" class="btn sm danger" data-a="del">حذف التسمية</button>' : ''}<button type="button" class="btn sm" data-a="x">إلغاء</button></div>`;
      lblBox.hidden = false;
      const hr = host.getBoundingClientRect(), tr = svg.querySelector(`[data-t="${id}"] circle`)?.getBoundingClientRect() || hr, w = Math.min(300, hr.width - 16);
      lblBox.style.width = w + 'px';
      lblBox.style.left = Math.min(Math.max(8, tr.left - hr.left - w / 2), hr.width - w - 8) + 'px';
      lblBox.style.top = Math.min(tr.bottom - hr.top + 10, Math.max(8, hr.height - lblBox.offsetHeight - 8)) + 'px';
      lblBox.querySelector('input').focus();
    }

    function clickTerm(id) {
      if (['meter', 'ohm', 'megger', 'phase', 'pen'].includes(B.tool)) return opt.onMeter && opt.onMeter(id, B.tool);
      if (B.tool === 'clamp') return;
      if (B.tool === 'label') return openLabel(id);
      if (opt.canEdit && !opt.canEdit()) return;
      if (!B.selTerm) B.selTerm = id;
      else if (B.selTerm === id) B.selTerm = null;
      else { B.connect(B.selTerm, id); B.selTerm = null; return changed(); }
      renderTerms();
    }
    window.wbBoard = B; // js/why.js explains the page's board
    return B;
  };
})();
