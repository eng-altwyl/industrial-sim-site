/* Ladder logic engine shared by the PLC and the relay-diagram simulators.
   A program is a list of rungs: { cols: [[el, el], [el]], out: {type, addr, preset} }
   Each column is a parallel group (OR); columns are in series (AND).
   el = { type: 'no' | 'nc' | 'p' | 'n' | 'gt' | 'lt' | 'eq', addr, k }.  Timers/counters live at addresses T*, KT*, C*.
   p / n: rising / falling edge (true for one scan).  gt / lt / eq: compare the timer/counter value (acc) with k.
   outputs: coil set reset ton tof tp tonr ctu ctd. */
(function (root) {
  const isTimer = a => /^(T|KT|C)\d/.test(a || '');

  function read(addr, mem) {
    if (isTimer(addr)) { const t = mem.timers[addr]; return !!(t && t.dn); }
    return !!mem.bits[addr];
  }
  const value = (addr, mem) => { const t = mem.timers[addr]; return t ? t.acc : 0; };
  // Pure: edge contacts read the result the last scan stored (mem.edgeOut), so the editor can redraw without consuming the edge.
  function contact(el, mem, key) {
    switch (el.type) {
      case 'nc': return !read(el.addr, mem);
      case 'p': case 'n': return !!(mem.edgeOut && mem.edgeOut[key]);
      case 'gt': return value(el.addr, mem) > +el.k;
      case 'lt': return value(el.addr, mem) < +el.k;
      case 'eq': return value(el.addr, mem) === +el.k;
      default: return read(el.addr, mem);
    }
  }

  function evalRung(r, mem, ri = 0) {
    const ed = (mem.edges ||= {}), eo = (mem.edgeOut ||= {});
    let p = true;
    const els = r.cols.map((c, ci) => c.map((el, ei) => {
      const key = ri + '.' + ci + '.' + ei;
      if (el.type === 'p' || el.type === 'n') { const v = read(el.addr, mem), was = !!ed[key]; ed[key] = v; eo[key] = el.type === 'p' ? v && !was : !v && was; }
      return contact(el, mem, key);
    }));
    const colStates = els.map(c => (p = p && c.some(Boolean)));
    return { power: p, colStates, els };
  }

  function scan(program, mem, dt) {
    return program.map((r, ri) => {
      const st = evalRung(r, mem, ri), o = r.out, p = st.power;
      if (!o || !o.addr) return st;
      const t = isTimer(o.addr) ? (mem.timers[o.addr] ||= { acc: o.type === 'ctd' ? +o.preset : 0, dn: false, pre: 0, kind: o.type }) : null;
      switch (o.type) {
        case 'coil': mem.bits[o.addr] = p; break;
        case 'set': if (p) mem.bits[o.addr] = true; break;
        case 'reset': if (p) { mem.bits[o.addr] = false; if (t) { t.acc = t.kind === 'ctd' ? t.pre : 0; t.dn = false; t.run = false; } } break;
        case 'ton': if (!t) break; t.pre = +o.preset;
          if (p) { t.acc = Math.min(t.acc + dt, t.pre); t.dn = t.acc >= t.pre; } else { t.acc = 0; t.dn = false; } break;
        case 'tof': if (!t) break; t.pre = +o.preset;
          if (p) { t.acc = 0; t.dn = true; } else if (t.dn) { t.acc = Math.min(t.acc + dt, t.pre); if (t.acc >= t.pre) t.dn = false; } break;
        case 'tp': if (!t) break; t.pre = +o.preset; // pulse: a fixed-length output on each rising edge, whatever the input does after
          if (p && !t.lu && !t.run) { t.run = true; t.acc = 0; }
          if (t.run) { t.acc = Math.min(t.acc + dt, t.pre); if (t.acc >= t.pre) t.run = false; }
          t.lu = p; t.dn = !!t.run; break;
        case 'tonr': if (!t) break; t.pre = +o.preset; // retentive on-delay: keeps its time when the input drops, cleared only by Reset
          if (p) t.acc = Math.min(t.acc + dt, t.pre); t.dn = t.acc >= t.pre; break;
        case 'ctu': if (!t) break; t.pre = +o.preset;
          if (p && !t.lu) t.acc++; t.lu = p; t.dn = t.kind === 'ctd' ? t.acc <= 0 : t.acc >= t.pre; break;
        case 'ctd': if (!t) break; t.pre = +o.preset; // down counter: starts at PV, done when it reaches 0; Reset reloads PV
          if (p && !t.ld) t.acc = Math.max(0, t.acc - 1); t.ld = p; t.dn = t.kind === 'ctd' ? t.acc <= 0 : t.acc >= t.pre; break;
      }
      return st;
    });
  }

  // Small builders used for the ready-made example programs.
  const NO = addr => ({ type: 'no', addr }), NC = addr => ({ type: 'nc', addr });
  const rung = (cols, type, addr, preset) => ({ cols: cols.map(c => (Array.isArray(c) ? c : [c])), out: { type, addr, preset } });

  const api = { scan, evalRung, contact, read, isTimer, NO, NC, rung };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Ladder = api;
})(this);
