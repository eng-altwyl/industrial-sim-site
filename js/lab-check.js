/* Exercise checker for the logic lab. Two kinds of exercise:
   - logic: a combinational target (logic-circuit expression); every input combination is tried and the
            student's outputs are compared with the target's (a full truth table).
   - seq:   a timed scenario of steps {set, wait, expect, note}; the student's program is scanned through it and
            the first step whose outputs differ is reported, with what was expected and why.
   LabCheck.run(ex, program) -> { ok, kind, rows | steps, fail } */
(function (root) {
  const Ladder = root.Ladder || (typeof require === 'function' && require('./ladder.js'));
  const PlcLang = root.PlcLang || (typeof require === 'function' && require('./plc-lang.js'));
  const DT = 0.05;
  const scanFor = (prog, mem, secs) => { const n = Math.max(1, Math.round(secs / DT)); for (let i = 0; i < n; i++) Ladder.scan(prog, mem, DT); };

  function logic(ex, prog) {
    const n = ex.inputs.length, rows = [];
    for (let c = 0; c < 1 << n; c++) {
      const bits = {}; ex.inputs.forEach((a, i) => (bits[a] = !!((c >> (n - 1 - i)) & 1)));
      const mem = { bits: { ...bits }, timers: {} };
      scanFor(prog, mem, 0.15); // a few scans so internal bits (M) settle
      const want = {}, got = {};
      ex.outputs.forEach(o => { want[o] = PlcLang.evalExpr(ex.target[o], bits); got[o] = !!Ladder.read(o, mem); });
      rows.push({ bits, want, got, ok: ex.outputs.every(o => want[o] === got[o]) });
    }
    return { kind: 'logic', rows, ok: rows.every(r => r.ok), fail: rows.find(r => !r.ok) || null };
  }

  function seq(ex, prog) {
    const mem = { bits: {}, timers: {} }, steps = [];
    let t = 0;
    for (const s of ex.steps) {
      Object.entries(s.set || {}).forEach(([a, v]) => (mem.bits[a] = !!v));
      scanFor(prog, mem, s.wait == null ? 0.1 : s.wait); t += s.wait == null ? 0.1 : s.wait;
      const got = {}; let ok = true;
      Object.entries(s.expect || {}).forEach(([a, v]) => { got[a] = !!Ladder.read(a, mem); if (got[a] !== !!v) ok = false; });
      steps.push({ ...s, t: +t.toFixed(2), got, ok });
      if (!ok) break; // later steps depend on this one
    }
    return { kind: 'seq', steps, ok: steps.length === ex.steps.length && steps.every(s => s.ok), fail: steps.find(s => !s.ok) || null };
  }

  const run = (ex, prog) => (ex.kind === 'logic' ? logic(ex, prog) : seq(ex, prog));
  const api = { run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabCheck = api;
})(typeof window !== 'undefined' ? window : globalThis);
