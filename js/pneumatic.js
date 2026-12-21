(() => {
  const s = { view: 'real', sup: true, p: 6, th: 60, type: 'single', y1: false, y2: false, autoY1: false, autoY2: false, auto: false, spool: 0, spoolV: 0, pos: 0, cyc: 0, wasA0: true };
  const svg = $('#pn');
  const AIR = '#3b82f6', OFF = '#64748b';

  const REAL = `
    <rect x="30" y="330" width="120" height="70" rx="30" fill="#475569" stroke="#94a3b8" stroke-width="2"/><rect x="60" y="300" width="60" height="32" rx="4" fill="#334155"/>
    <text x="90" y="425" fill="#97a3c4" font-size="13" text-anchor="middle">كمبروسر</text>
    <path id="rSup1" d="M150 365 H200" stroke-width="8" fill="none"/>
    <rect x="200" y="330" width="56" height="80" rx="6" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><circle cx="228" cy="352" r="18" fill="#f8fafc" stroke="#111"/>
    <line id="needle" x1="228" y1="352" x2="228" y2="338" stroke="#dc2626" stroke-width="3"/><text x="228" y="425" fill="#97a3c4" font-size="12" text-anchor="middle">وحدة FRL</text>
    <path id="rSup2" d="M256 375 H330 V355" stroke-width="8" fill="none"/>
    <rect x="300" y="300" width="120" height="55" rx="6" fill="#94a3b8" stroke="#334155" stroke-width="2"/>
    <rect id="rY1" x="270" y="310" width="30" height="36" rx="4" fill="#334155"/><text x="285" y="334" fill="#fff" font-size="12" text-anchor="middle">Y1</text>
    <g id="rRight"></g>
    <text x="360" y="372" fill="#97a3c4" font-size="12" text-anchor="middle">صمام 5/2</text>
    <rect id="spoolR" x="318" y="320" width="50" height="14" rx="3" fill="#1e40af"/>
    <path id="rA" d="M340 300 V240 H170 V160" stroke-width="8" fill="none"/>
    <path id="rB" d="M380 300 V220 H450 V160" stroke-width="8" fill="none"/>
    <rect x="410" y="210" width="26" height="20" rx="4" fill="#f59e0b"/><text x="423" y="205" fill="#fbbf24" font-size="11" text-anchor="middle">خانق</text>
    <rect x="160" y="100" width="300" height="60" rx="8" fill="#cbd5e1" stroke="#64748b" stroke-width="3"/>
    <rect id="piston" x="168" y="104" width="14" height="52" fill="#334155"/>
    <rect id="rod" x="182" y="122" width="300" height="16" fill="#e2e8f0" stroke="#94a3b8"/>
    <rect id="tip" x="478" y="112" width="14" height="36" rx="3" fill="#94a3b8"/>
    <g><rect x="486" y="60" width="16" height="34" fill="#334155"/><circle id="ra0" cx="494" cy="96" r="6"/><text x="494" y="52" fill="#97a3c4" font-size="12" text-anchor="middle">a0</text></g>
    <g><rect x="756" y="60" width="16" height="34" fill="#334155"/><circle id="ra1" cx="764" cy="96" r="6"/><text x="764" y="52" fill="#97a3c4" font-size="12" text-anchor="middle">a1</text></g>
    <text x="310" y="88" fill="#97a3c4" font-size="13" text-anchor="middle">أسطوانة مزدوجة الفعل</text>`;

  const box = x => `<rect x="${x}" y="260" width="60" height="50" fill="#0e1530" stroke="#e9eefb" stroke-width="2"/>`;
  const SCH = `
    <rect x="250" y="80" width="300" height="50" fill="none" stroke="#e9eefb" stroke-width="2.5"/>
    <line id="sPist" x1="262" y1="80" x2="262" y2="130" stroke="#e9eefb" stroke-width="5"/>
    <line id="sRod" x1="262" y1="105" x2="600" y2="105" stroke="#e9eefb" stroke-width="4"/>
    <text id="sa0" x="580" y="70" font-size="14" text-anchor="middle">a0</text><text id="sa1" x="740" y="70" font-size="14" text-anchor="middle">a1</text>
    <line x1="580" y1="76" x2="580" y2="95" stroke="#97a3c4"/><line x1="740" y1="76" x2="740" y2="95" stroke="#97a3c4"/>
    <path id="s4" d="M375 260 V200 H270 V130" stroke-width="2.5" fill="none"/>
    <path id="s2" d="M405 260 V180 H530 V130" stroke-width="2.5" fill="none"/>
    <g transform="translate(470 180)"><rect x="-14" y="-10" width="28" height="20" fill="#0e1530" stroke="#e9eefb" stroke-width="1.5"/><path d="M-8 6 L8 -6 M4 -6 H8 V-2" stroke="#e9eefb" stroke-width="1.5" fill="none"/></g>
    <text x="470" y="166" fill="#97a3c4" font-size="11" text-anchor="middle">خانق</text>
    <text x="368" y="252" fill="#97a3c4" font-size="12">4</text><text x="410" y="252" fill="#97a3c4" font-size="12">2</text>
    <g id="valve">
      ${box(360)}${box(420)}
      <path d="M390 310 L375 260 M405 260 L410 310" stroke="#e9eefb" stroke-width="2" fill="none" marker-end="url(#ar)"/>
      <path d="M365 305 h10 M370 305 v-8" stroke="#e9eefb" stroke-width="2"/>
      <path d="M450 310 L465 260 M435 260 L430 310" stroke="#e9eefb" stroke-width="2" fill="none" marker-end="url(#ar)"/>
      <path d="M465 305 h10 M470 305 v-8" stroke="#e9eefb" stroke-width="2"/>
      <rect id="sY1" x="335" y="270" width="25" height="30" fill="none" stroke="#e9eefb" stroke-width="2"/><path d="M335 300 L360 270" stroke="#e9eefb" stroke-width="2"/>
      <text x="347" y="328" fill="#97a3c4" font-size="12" text-anchor="middle">Y1</text>
      <g id="sRight"></g>
    </g>
    <path id="s1" d="M390 310 V380" stroke-width="2.5" fill="none"/>
    <path d="M380 395 L390 380 L400 395 Z" fill="none" stroke="#e9eefb" stroke-width="2"/><text x="390" y="415" fill="#97a3c4" font-size="12" text-anchor="middle">1 مصدر الهواء</text>
    <path d="M370 310 v10 M362 330 L370 320 L378 330 Z M410 310 v10 M402 330 L410 320 L418 330 Z" fill="none" stroke="#97a3c4" stroke-width="1.5"/>
    <text x="390" y="345" fill="#97a3c4" font-size="11" text-anchor="middle">5 · 3 عادم</text>
    <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#e9eefb"/></marker></defs>`;

  svg.innerHTML = `<g id="gReal">${REAL}</g><g id="gSch" style="display:none">${SCH}</g>`;
  const q = id => svg.querySelector('#' + id);

  function drawRightSide() {
    q('rRight').innerHTML = s.type === 'double'
      ? `<rect id="rY2" x="420" y="310" width="30" height="36" rx="4" fill="#334155"/><text x="435" y="334" fill="#fff" font-size="12" text-anchor="middle">Y2</text>`
      : `<path d="M420 328 l5 -10 l5 20 l5 -20 l5 20 l5 -10" stroke="#e2e8f0" stroke-width="2" fill="none"/>`;
    q('sRight').innerHTML = s.type === 'double'
      ? `<rect id="sY2" x="480" y="270" width="25" height="30" fill="none" stroke="#e9eefb" stroke-width="2"/><path d="M480 300 L505 270" stroke="#e9eefb" stroke-width="2"/><text x="492" y="328" fill="#97a3c4" font-size="12" text-anchor="middle">Y2</text>`
      : `<path d="M480 285 l4 -10 l4 20 l4 -20 l4 20 l4 -10" stroke="#e9eefb" stroke-width="2" fill="none"/>`;
    $('#y2').style.display = s.type === 'double' ? '' : 'none';
  }
  drawRightSide();

  window.whyPn = s;
  hold($('#y1'), v => (s.y1 = v));
  hold($('#y2'), v => (s.y2 = v));
  $('#sup').onclick = e => { s.sup = !s.sup; e.target.textContent = s.sup ? 'الكمبروسر يعمل' : 'الكمبروسر مطفأ'; e.target.classList.toggle('on', s.sup); };
  $('#auto').onclick = e => { s.auto = !s.auto; e.target.classList.toggle('on', s.auto); if (!s.auto) s.autoY1 = s.autoY2 = false; };
  $('#vt').onchange = e => { s.type = e.target.value; drawRightSide(); };
  $('#pr').oninput = e => { s.p = +e.target.value; $('#prV').textContent = s.p.toFixed(1) + ' bar'; };
  $('#th').oninput = e => { s.th = +e.target.value; $('#thV').textContent = s.th + '%'; };
  $('#view').onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    s.view = b.dataset.v; $$('#view button').forEach(x => x.classList.toggle('on', x === b));
    q('gReal').style.display = s.view === 'real' ? '' : 'none'; q('gSch').style.display = s.view === 'sch' ? '' : 'none';
  };

  loop(dt => {
    const a0 = s.pos <= 0.01, a1 = s.pos >= 0.99;
    if (s.auto) {
      if (s.type === 'double') { s.autoY1 = a0; s.autoY2 = a1; }
      else { if (a0) s.autoY1 = true; if (a1) s.autoY1 = false; s.autoY2 = false; }
    }
    const Y1 = s.y1 || s.autoY1, Y2 = s.y2 || s.autoY2;
    if (s.type === 'single') s.spool = Y1 ? 1 : 0;
    else if (Y1 && !Y2) s.spool = 1;
    else if (Y2 && !Y1) s.spool = 0;
    s.spoolV += (s.spool - s.spoolV) * Math.min(1, dt * 20);

    const p = s.sup ? s.p : 0;
    const v = p < 1.5 ? 0 : 0.9 * (s.th / 100) * Math.sqrt(p - 1) / 2;
    const posWas = s.pos;
    s.pos = clamp(s.pos + (s.spool ? 1 : -1) * v * dt, 0, 1);
    // Sound: valve shift = click + exhaust hiss, moving piston = air flow, reaching an end = clunk.
    if (window.SFX) {
      if (s.spool !== s.sfxSpool) { if (s.sfxSpool !== undefined) { SFX.play('relay'); SFX.play('hiss'); } s.sfxSpool = s.spool; }
      if (Math.abs(s.pos - posWas) > 1e-4) SFX.loop('pn-cyl', 'air', 0.6);
      else if (s.sfxMoving && (s.pos <= 0 || s.pos >= 1)) SFX.play('clunk');
      s.sfxMoving = Math.abs(s.pos - posWas) > 1e-4;
    }
    if (a0 && !s.wasA0 && s.auto) s.cyc++;
    s.wasA0 = a0;

    const air4 = s.sup && s.spool === 1, air2 = s.sup && s.spool === 0;
    // real view
    q('rSup1').setAttribute('stroke', s.sup ? AIR : OFF); q('rSup2').setAttribute('stroke', s.sup ? AIR : OFF);
    q('rA').setAttribute('stroke', air4 ? AIR : OFF); q('rB').setAttribute('stroke', air2 ? AIR : OFF);
    q('needle').setAttribute('transform', `rotate(${-120 + p * 30} 228 352)`);
    q('rY1').setAttribute('fill', Y1 ? '#f59e0b' : '#334155');
    q('rY2')?.setAttribute('fill', Y2 ? '#f59e0b' : '#334155');
    q('spoolR').setAttribute('x', 318 + (1 - s.spoolV) * 34);
    const px = 168 + s.pos * 270;
    q('piston').setAttribute('x', px); q('rod').setAttribute('x', px + 14); q('tip').setAttribute('x', px + 310);
    q('ra0').setAttribute('fill', a0 ? '#facc15' : '#475569'); q('ra1').setAttribute('fill', a1 ? '#facc15' : '#475569');
    // schematic view (spool shifts the valve symbol)
    q('valve').setAttribute('transform', `translate(${(s.spoolV - 1) * 60} 0)`);
    q('s4').setAttribute('stroke', air4 ? AIR : '#e9eefb'); q('s2').setAttribute('stroke', air2 ? AIR : '#e9eefb'); q('s1').setAttribute('stroke', s.sup ? AIR : '#e9eefb');
    const sx = 262 + s.pos * 270;
    q('sPist').setAttribute('x1', sx); q('sPist').setAttribute('x2', sx); q('sRod').setAttribute('x1', sx); q('sRod').setAttribute('x2', sx + 338);
    q('sY1').setAttribute('fill', Y1 ? '#f59e0b' : 'none'); q('sY2')?.setAttribute('fill', Y2 ? '#f59e0b' : 'none');
    q('sa0').setAttribute('fill', a0 ? '#facc15' : '#97a3c4'); q('sa1').setAttribute('fill', a1 ? '#facc15' : '#97a3c4');

    $('#la0').classList.toggle('on', a0); $('#la1').classList.toggle('on', a1);
    $('#oPos').textContent = Math.round(s.pos * 100) + '%';
    $('#oF').textContent = Math.round(p * 80.4) + ' N';
    $('#oC').textContent = s.cyc;
    const m = !s.sup ? 'لا يوجد هواء — شغّل الكمبروسر.' : p < 1.5 ? 'الضغط أقل من 1.5 bar — لا يكفي للتغلب على الاحتكاك.' : v && !(s.spool ? a1 : a0) ? (s.spool ? 'الأسطوانة تتمدد A+' : 'الأسطوانة ترجع A−') : s.spool ? 'الأسطوانة ممدودة (a1).' : 'الأسطوانة في وضع البداية (a0).';
    if ($('#pmsg').textContent !== m) $('#pmsg').textContent = m;
  });
})();
