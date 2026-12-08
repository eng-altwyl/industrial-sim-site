/* Home page: a straight mounting plate with three DIN rails. The simulator's own parts (drawn by js/electric.js)
   slide along the rails in alternating directions; the plate leans toward the pointer and a part lifts with its name.
   electric.js loads only when the section comes near the screen, and every animation stops while it is off screen. */
(function () {
  const host = document.getElementById('rails'); if (!host) return;

  // A drive (inverter) face in its brand colour: heat sink, display and keypad. Original drawing, not a product copy.
  const vfd = d => `<svg viewBox="-4 -4 118 168" width="${118 * 0.62}" height="${168 * 0.62}" aria-hidden="true">
    <rect width="110" height="160" rx="9" fill="${d.color}" stroke="#0f172a55" stroke-width="2"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${12 + i * 15}" y="6" width="8" height="18" rx="2" fill="#0f172a30"/>`).join('')}
    <rect x="14" y="34" width="82" height="34" rx="5" fill="#0b1220"/><text x="55" y="58" text-anchor="middle" font-size="17" font-weight="700" fill="#4ade80" font-family="monospace">50.0</text>
    ${[[30, 86], [55, 86], [80, 86], [30, 110], [80, 110]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#e5e7eb" stroke="#0f172a40"/>`).join('')}
    <circle cx="55" cy="110" r="11" fill="#22c55e" stroke="#14532d"/>
    <text x="55" y="146" text-anchor="middle" font-size="11" font-weight="700" fill="${['#d9d9d9', '#9aa1a9'].includes(d.color) ? '#111827' : '#fff'}">${d.brand}</text></svg>`;

  function build() {
    const T = Electric.TYPES;
    const part = (type, props = {}, on = false) => {
      const t = T[type], p = { props: { ...(t.props || {}), ...props }, st: {} }, [w, h] = t.size(p), k = Math.min(0.8, 104 / h);
      let svg = t.draw(p); if (on) svg = svg.replace('class="wb-lamp"', 'class="wb-lamp on"').replace('class="wb-ind"', 'class="wb-ind on"');
      return { name: t.name + (type === 'lamp' ? ' ' + { green: 'خضراء', red: 'حمراء', amber: 'برتقالية', blue: 'زرقاء', white: 'بيضاء' }[props.color] : ''),
        href: 'builder.html', svg: `<svg viewBox="-3 -3 ${w + 6} ${h + 6}" width="${(w + 6) * k}" height="${(h + 6) * k}" aria-hidden="true">${svg}</svg>` };
    };
    const rows = [
      [part('pbNO'), part('lamp', { color: 'green' }, true), part('pbNC'), part('sel2'), part('lamp', { color: 'amber' }, true), part('estop'), part('sel3'),
        part('lamp', { color: 'red' }, true), part('buzzer'), part('limit'), part('lamp', { color: 'blue' }), part('float'), part('thermo'), part('lamp', { color: 'white' }, true)],
      [part('mcb3'), part('contactor', {}, true), part('mcb1'), part('overload'), part('relay', {}, true), part('timer'), part('mpcb'), part('timerOff'), part('term'), part('term'), part('supply')],
      [...Object.entries(window.DRIVES || {}).map(([k, d]) => ({ name: 'إنفيرتر ' + d.brand, href: 'vfd.html?brand=' + k, svg: vfd(d) })), part('motor3'), part('fan'), part('motor6')],
    ];
    const total = rows.flat().length;
    // Each track holds its parts twice so sliding by exactly half loops with no visible seam.
    const track = (list, i) => {
      const w = list.reduce((t, x) => t + 30 + +x.svg.match(/width="([\d.]+)"/)[1], 0), reps = Math.max(1, Math.ceil(1900 / w)); // one set must be wider than any screen
      const one = list.map(x => `<a class="rl-part" href="${x.href}" aria-label="${x.name}">${x.svg}<span>${x.name}</span></a>`).join('').repeat(reps);
      return `<div class="rl-row"><div class="rl-rail"></div><div class="rl-track ${i % 2 ? 'rev' : ''}" style="--dur:${[64, 78, 58][i]}s">${one}${one}</div></div>`;
    };
    host.innerHTML = `<h2 class="sec-title"><b class="rl-n">+${total}</b> قطعة صناعية تعمل فعلاً في المحاكيات</h2>
      <p class="rl-sub">مرّر على أي قطعة لترى اسمها، واضغطها لتجرّبها في المحاكي.</p>
      <div class="rl-stage"><div class="rl-plate">${rows.map((r, i) => (i ? '<div class="rl-duct"></div>' : '') + track(r, i)).join('')}</div></div>`;
    host.classList.add('ready');
  }

  // Load the parts library and build only when the section is about to appear; run the slide only while visible.
  const io = new IntersectionObserver(es => es.forEach(e => {
    host.classList.toggle('run', e.isIntersecting);
    if (!e.isIntersecting || host.dataset.loading) return;
    host.dataset.loading = 1;
    if (window.Electric) return build();
    const s = document.createElement('script'); s.src = 'js/electric.js?v=2793' + (document.querySelector('script[src*="common.js"]')?.src.split('v=')[1] || ''); s.onload = build; document.body.appendChild(s);
  }), { rootMargin: '300px 0px' });
  io.observe(host);
})();
