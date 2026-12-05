/* A compact PLC for the wiring boards (js/electric.js), like an S7-1200 DC/DC/RLY: 24 V out on L+ / M for the inputs,
   inputs I0.0-I0.7 against the common 1M (an input is on when it gets +24 V and 1M is on 0 V), and relay outputs
   Q0.0-Q0.5: each closes a contact between the common 1L and its terminal. The program (js/ladder.js) sets st.q. */
(function () {
  const E = (typeof window !== 'undefined' ? window : globalThis).Electric; if (!E) return;
  const IN = Array.from({ length: 8 }, (_, i) => 'I0.' + i), OUT = Array.from({ length: 6 }, (_, i) => 'Q0.' + i);
  const W = 470, H = 150, top = ['L+', 'M', '1M', ...IN], bot = ['1L', ...OUT];
  const tx = (i, n) => 22 + i * ((W - 44) / (n - 1));
  const led = (x, y, cls) => `<rect class="plc-led ${cls}" x="${x - 6}" y="${y}" width="12" height="7" rx="2"/>`;
  E.TYPES.plc = {
    prefix: 'PL', cat: 'التحكم المبرمج', name: 'PLC (24V DC، مخارج ريلاي)', props: {},
    size: () => [W, H],
    terms: () => [...top.map((n, i) => [n, tx(i, top.length), 12]), ...bot.map((n, i) => [n, tx(i, bot.length), H - 12])],
    draw: () => `<rect width="${W}" height="${H}" rx="8" fill="#334155" stroke="#0f172a" stroke-width="2"/>` +
      `<rect x="10" y="30" width="${W - 20}" height="${H - 60}" rx="6" fill="#1e293b"/>` +
      `<text x="${W / 2}" y="${H / 2 + 4}" class="wb-lbl w" style="font-size:16px">PLC · CPU DC/DC/RLY</text>` +
      `<text x="${W / 2}" y="${H / 2 + 22}" class="wb-lbl w" style="font-size:9px">24V DC: L+ M · مداخل 1M · مخارج ريلاي 1L</text>` +
      IN.map((a, i) => led(tx(i + 3, top.length), 34, 'in i' + i)).join('') + OUT.map((a, i) => led(tx(i + 1, bot.length), H - 42, 'out q' + i)).join(''),
    sources: p => (p.st.blown ? [] : [['L+', 'DC+'], ['M', 'DC-']]), dcSource: true,
    bridges: p => OUT.filter(a => p.st.q && p.st.q[a]).map(a => ['1L', a]),
    all: () => OUT.map(a => ['1L', a]),
    live: (p, g) => { IN.forEach((a, i) => { const l = g.querySelector('.plc-led.i' + i); l && l.classList.toggle('on', !!(p.st.i && p.st.i[a])); });
      OUT.forEach((a, i) => { const l = g.querySelector('.plc-led.q' + i); l && l.classList.toggle('on', !!(p.st.q && p.st.q[a])); }); },
  };
  E.PLC_IO = { IN, OUT };
})();
