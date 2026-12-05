/* Original industrial illustrations drawn as SVG (no external images): a production line banner (the hero uses real photos, see index.html). Motion is CSS only and stops under prefers-reduced-motion. */
(function () {
  const defs = id => `<defs>
    <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f5f9"/><stop offset="1" stop-color="#94a3b8"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#0f172a"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1e293b"/><stop offset="1" stop-color="#475569"/></linearGradient>
    <linearGradient id="${id}o" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F79C0C"/><stop offset="1" stop-color="#045BCC"/></linearGradient>
    <radialGradient id="${id}g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#045BCC" stop-opacity=".16"/><stop offset="1" stop-color="#045BCC" stop-opacity="0"/></radialGradient>
    <filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <pattern id="${id}p" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#cbd5e1"/></pattern>
  </defs>`;

  // One I/O module: front cover, a column of LEDs and vent slots; x, y = top-left.
  const module = (id, x, y, w, h, leds, cls = '') => {
    let s = `<g class="${cls}"><path d="M${x + w} ${y} l10 -8 v${h} l-10 8z" fill="url(#${id}s)"/>` + // side face for depth
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="url(#${id}d)" stroke="#475569"/>` +
      `<rect x="${x + 5}" y="${y + 18}" width="${Math.max(0, w - 10)}" height="${h - 36}" rx="2" fill="#0b1220" opacity=".55"/>`;
    for (let i = 0; i < leds; i++) s += `<rect class="art-led" style="animation-delay:${(i * 0.37) % 1.4}s" x="${x + 9}" y="${y + 26 + i * 13}" width="7" height="5" rx="1" fill="${i % 3 ? '#22c55e' : '#F79C0C'}"/>` +
      `<rect x="${x + 20}" y="${y + 27 + i * 13}" width="${Math.max(0, w - 30)}" height="3" rx="1" fill="#475569"/>`;
    for (let i = 0; i < 4; i++) s += `<rect x="${x + 6 + i * ((w - 12) / 4)}" y="${y + h - 13}" width="${Math.max(0, (w - 12) / 4 - 3)}" height="7" rx="1.5" fill="#1e293b"/>`;
    return s + '</g>';
  };

  window.Art = {
    line() {
      const id = 'al';
      return `<svg viewBox="0 0 1200 230" role="img" aria-label="Production line with conveyor, sensor, pusher, robot and stack light" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">${defs(id)}
        <rect width="1200" height="230" rx="18" fill="#0f172a"/>
        <rect width="1200" height="230" rx="18" fill="url(#${id}p)" opacity=".08"/>
        <!-- control cabinet with a small PLC -->
        <g><rect x="30" y="34" width="150" height="170" rx="8" fill="url(#${id}d)" stroke="#475569"/>
          <rect x="42" y="48" width="126" height="64" rx="4" fill="#0b1220"/>
          ${module(id, 50, 56, 22, 50, 3)}${module(id, 78, 56, 22, 50, 3, 'b2')}${module(id, 106, 56, 22, 50, 3)}
          <circle cx="66" cy="150" r="13" fill="#16a34a"/><circle cx="104" cy="150" r="13" fill="#045BCC"/><rect x="132" y="138" width="26" height="24" rx="4" fill="#facc15"/>
          <rect x="42" y="176" width="126" height="16" rx="3" fill="#1e293b"/></g>
        <!-- cable tray + signals -->
        <path d="M180 60 H1110" stroke="#334155" stroke-width="10" stroke-linecap="round"/>
        <path d="M180 60 H1110" stroke="#F79C0C" stroke-width="10" opacity=".14" fill="none"/><path class="art-sig" d="M180 60 H1110" stroke="url(#${id}o)" stroke-width="3" fill="none"/>
        ${[420, 620, 840, 1080].map(x => `<path d="M${x} 60 V${x === 1080 ? 100 : 120}" stroke="#FFC46B" stroke-width="2" opacity=".6"/>`).join('')}
        <!-- conveyor -->
        <rect x="220" y="168" width="900" height="18" rx="9" fill="#1e293b" stroke="#475569"/>
        <rect x="220" y="168" width="900" height="18" rx="9" fill="none" stroke="#64748b" stroke-dasharray="8 8" class="art-belt"/>
        ${Array.from({ length: 16 }, (_, i) => `<circle cx="${236 + i * 58}" cy="177" r="5" fill="#94a3b8"/>`).join('')}
        ${[250, 640, 1090].map(x => `<rect x="${x}" y="186" width="10" height="34" fill="#475569"/>`).join('')}
        <g class="art-line-box">${[0, 1, 2, 3, 4].map(i => `<g class="b" style="animation-delay:${-i * 2.4}s"><rect x="200" y="${i % 2 ? 120 : 138}" width="34" height="${i % 2 ? 48 : 30}" rx="3" fill="#d6a76a" stroke="#a16207"/><rect x="212" y="${i % 2 ? 120 : 138}" width="9" height="${i % 2 ? 48 : 30}" fill="#fde68a" opacity=".7"/></g>`).join('')}</g>
        <!-- photo-eye sensor with beam -->
        <rect x="410" y="118" width="18" height="30" rx="3" fill="#facc15"/><rect class="art-beam" x="428" y="130" width="70" height="3" fill="#ef4444"/>
        <!-- pneumatic pusher -->
        <g><rect x="596" y="104" width="50" height="22" rx="4" fill="url(#${id}m)" stroke="#64748b"/><rect class="art-push" x="620" y="126" width="8" height="26" fill="#cbd5e1"/><rect class="art-push" x="606" y="150" width="36" height="8" rx="2" fill="#F79C0C"/></g>
        <!-- robot -->
        <g><rect x="806" y="196" width="70" height="14" rx="5" fill="#334155"/><rect x="826" y="170" width="30" height="28" rx="6" fill="#475569"/>
          <g class="art-arm-l"><rect x="832" y="96" width="18" height="80" rx="9" fill="url(#${id}m)"/><circle cx="841" cy="172" r="11" fill="#045BCC"/>
            <rect x="841" y="88" width="60" height="16" rx="8" fill="url(#${id}m)"/><circle cx="841" cy="96" r="10" fill="#045BCC"/>
            <path d="M898 104 v14 m-7 0 h14" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/></g></g>
        <!-- stack light -->
        <g><rect x="1076" y="96" width="8" height="72" fill="#64748b"/>
          <rect class="art-led" x="1068" y="100" width="24" height="16" rx="4" fill="#ef4444" style="animation-duration:2.2s"/>
          <rect x="1068" y="118" width="24" height="16" rx="4" fill="#f59e0b" opacity=".35"/>
          <rect class="art-led s2" x="1068" y="136" width="24" height="16" rx="4" fill="#22c55e"/></g>
      </svg>`;
    },
  };

  const put = (sel, fn) => { const el = document.querySelector(sel); if (el) el.innerHTML = fn(); };
  put('#lineArt', Art.line);
})();
