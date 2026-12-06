(() => {
  const all = COURSES.flatMap(c => c.lessons);
  $('#nLessons').textContent = all.length;
  $('#nLessons2').dataset.to = all.length;

  // Continue where you left off (progress is kept in the browser and in the account when signed in).
  const resume = () => { const P = Progress.get(); $('#resume').innerHTML = P.last || Object.keys(P.l).length ? Progress.card() : ''; };
  resume(); addEventListener('progress-synced', resume);
  // Count-up stats when they scroll into view.
  new IntersectionObserver((es, ob) => es.forEach(e => {
    if (!e.isIntersecting) return; ob.disconnect();
    $$('#stats [data-to]').forEach(b => { const to = +b.dataset.to, t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 1200); b.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  })).observe($('#stats'));

  // Realistic panel vs ladder/power diagram of the same DOL circuit, revealed by a draggable divider.
  const W = (d, c, w = 4) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const real = `<svg viewBox="0 0 800 400"><rect width="800" height="400" fill="#9aa5b4"/><rect x="30" y="20" width="740" height="360" rx="10" fill="#b8c2cf"/>
    <rect x="40" y="120" width="460" height="14" fill="#dde3ea"/>
    ${[60, 96, 132].map(x => `<rect x="${x}" y="70" width="34" height="110" rx="4" fill="#f8fafc" stroke="#64748b"/><rect x="${x + 10}" y="100" width="14" height="26" rx="3" fill="#16a34a"/>`).join('')}
    <rect x="200" y="70" width="140" height="110" rx="6" fill="#d1d5db" stroke="#64748b"/><rect x="225" y="105" width="90" height="40" rx="5" fill="#16a34a"/><text x="270" y="131" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">K1</text>
    <rect x="200" y="210" width="140" height="80" rx="6" fill="#cbd5e1" stroke="#64748b"/><rect x="220" y="232" width="56" height="30" rx="4" fill="#334155"/><text x="248" y="252" text-anchor="middle" font-size="12" fill="#fff">F1</text><circle cx="310" cy="248" r="12" fill="#2563eb"/>
    <rect x="190" y="310" width="160" height="22" rx="4" fill="#334155"/><circle cx="270" cy="352" r="26" fill="#64748b" stroke="#1e293b" stroke-width="3"/><text x="270" y="357" text-anchor="middle" font-size="12" fill="#fff">M</text>
    ${W('M77 180 C77 230 215 200 215 210', '#8b4513')}${W('M113 180 C113 236 245 196 245 210', '#1f2937')}${W('M149 180 C149 240 275 196 275 210', '#6b7280')}
    ${W('M215 290 V310', '#8b4513')}${W('M245 290 V310', '#1f2937')}${W('M275 290 V310', '#6b7280')}
    <rect x="560" y="60" width="190" height="300" rx="10" fill="#1e293b"/>
    <circle cx="610" cy="120" r="26" fill="#dc2626" stroke="#94a3b8" stroke-width="6"/><circle cx="700" cy="120" r="26" fill="#16a34a" stroke="#94a3b8" stroke-width="6"/>
    <circle cx="610" cy="230" r="22" fill="#22c55e" style="filter:drop-shadow(0 0 10px #22c55e)"/><circle cx="700" cy="230" r="22" fill="#78350f"/>
    ${W('M340 100 C450 100 480 140 610 150', '#dc2626', 3)}${W('M340 120 C460 140 520 160 700 150', '#dc2626', 3)}${W('M340 160 C460 200 520 250 610 255', '#dc2626', 3)}${W('M340 175 C430 330 600 320 700 255', '#2563eb', 3)}
    <text x="655" y="320" text-anchor="middle" font-size="14" fill="#cbd5e1">باب اللوحة</text></svg>`;
  const k = '#0f172a';
  const diag = `<svg viewBox="0 0 800 400"><rect width="800" height="400" fill="#f8fafc"/>
    <g font-size="14" fill="${k}" font-weight="700" text-anchor="middle">
    ${[80, 110, 140].map((x, i) => `<text x="${x}" y="30">L${i + 1}</text>${W(`M${x} 40 V95`, k, 2)}`).join('')}
    ${[80, 110, 140].map(x => W(`M${x} 95 L${x + 12} 120 M${x} 125 V175 M${x} 175 L${x + 12} 200 M${x} 205 V250`, k, 2)).join('')}
    ${W('M70 108 H150 M70 188 H150', k, 1)}<text x="175" y="115">Q1</text><text x="175" y="195">K1</text>
    <rect x="66" y="250" width="88" height="34" fill="none" stroke="${k}" stroke-width="2"/><text x="175" y="272">F1</text>
    ${[80, 110, 140].map(x => W(`M${x} 284 V320`, k, 2)).join('')}<circle cx="110" cy="350" r="30" fill="none" stroke="${k}" stroke-width="2"/><text x="110" y="355">M 3~</text>
    ${W('M300 40 V370 M720 40 V370', k, 3)}<text x="300" y="30">L</text><text x="720" y="30">N</text>
    ${W('M300 90 H350', k, 2)}${W('M350 80 V100 M380 80 V100 M350 100 L380 82', k, 2)}<text x="365" y="70">F1</text>
    ${W('M380 90 H420 M420 80 V100 M450 80 V100 M420 98 L452 82', k, 2)}<text x="435" y="70">S1</text>
    ${W('M450 90 H490 M490 80 V100 M520 80 V100 M490 90 H500 M510 90 H520', k, 2)}<text x="505" y="70">S2</text>
    ${W('M470 90 V160 H490 M490 150 V170 M520 150 V170 M520 160 H540 V90', k, 2)}<text x="505" y="190">K1</text>
    ${W('M520 90 H620', k, 2)}<circle cx="640" cy="90" r="20" fill="none" stroke="${k}" stroke-width="2"/><text x="640" y="95">K1</text>${W('M660 90 H720', k, 2)}
    ${W('M540 90 V260 H620', k, 2)}<circle cx="640" cy="260" r="20" fill="none" stroke="${k}" stroke-width="2"/>${W('M626 246 L654 274 M654 246 L626 274', k, 2)}<text x="640" y="300">H1</text>${W('M660 260 H720', k, 2)}
    </g></svg>`;
  $('#cmpA').innerHTML = real; $('#cmpB').innerHTML = diag;
  const cmp = $('#cmp');
  const setP = e => { const r = cmp.getBoundingClientRect(); cmp.style.setProperty('--p', clamp(((e.clientX - r.left) / r.width) * 100, 0, 100) + '%'); };
  let drag = false;
  cmp.addEventListener('pointerdown', e => { drag = true; setP(e); try { cmp.setPointerCapture(e.pointerId); } catch {} });
  cmp.addEventListener('pointermove', e => drag && setP(e));
  cmp.addEventListener('pointerup', () => (drag = false));

  // Classic chips, PLC scene tiles, brand chips.
  $('#classicChips').innerHTML = [['🧩', 'اختر قطعك', 'builder.html'], ['🔌', 'وصّل الأسلاك', 'builder.html'], ['⚡', 'شغّل اللوحة', 'classic.html'], ['📏', 'قِس بالكلامب ميتر', 'classic.html'],
    ['🌡️', 'تحكم بالحرارة', 'classic.html'], ['🔍', 'اكتشف الأعطال', 'courses.html#faults']].map(([i, t, h]) => `<a class="chip" href="${h}">${i} ${t}</a>`).join('') +
    '<div class="chip big"><b>24</b> نوع قطعة صناعية</div>'; // the builder's part types in js/electric.js
  const ICON = { io: '🎚️', traffic: '🚦', conveyor: '➡️', cylinder: '🔩', sort: '📦', tank: '🛢️', gate: '🚪', filling: '🍾', sixpack: '🥫', mixing: '🧪', pick: '🦾', press: '🛠️', lift: '🛗', pump: '💧' };
  $('#sceneGrid').innerHTML = SCENES3D.map(s => `<a class="scene-tile" href="plc3d.html?scene=${s.id}"><span>${ICON[s.id] || '⚙️'}</span>${s.name}</a>`).join('');
  $('#brandChips').innerHTML = Object.entries(DRIVES).map(([k2, d]) => `<a class="chip brand" href="vfd.html?brand=${k2}" style="--bc:${d.color}"><b>${d.brand}</b><small>${d.model}</small></a>`).join('');

  // The path as a Ladder program: one rung per course. The contact is the course, the coil the skill it gives; current
  // runs along the rung as far as the visitor's own lessons (Progress) reach, and the next lesson is marked "you are here".
  const SKILL = { classic: 'تبني لوحة تشغيل وحماية محرك', 'plc-basics': 'تفهم كيف يفكّر الـ PLC', 'plc-ladder': 'تكتب برامج Ladder بنفسك',
    'plc-brands': 'تنتقل بين برامج الشركات', 'plc-projects': 'تنفّذ مشاريع خطوط إنتاج', vfd: 'تشغّل الإنفيرتر وتبرمجه', pneu: 'تقرأ دوائر الهواء وتبنيها' };
  const pathLadder = () => { if (!$('#pathLadder')) return;
    const P = Progress.get(), r = Progress.resume() || {}, all = COURSES.reduce((n, c) => n + c.lessons.length, 0);
    const done = c => c.lessons.filter(l => P.l[l.id]).length, total = COURSES.reduce((n, c) => n + done(c), 0);
    $('#pathHead').textContent = total ? `${total} من ${all} درساً أغلقت تلامساتها على هذا الجهاز.` : 'لم يمر تيار بعد. أول درس تكمله يغلق أول تلامس.';
    $('#pathLadder').innerHTML = COURSES.map((c, i) => {
      const d = done(c), f = c.lessons.length ? d / c.lessons.length : 0, here = r.course && r.course.id === c.id, full = f >= 1;
      const go = here && r.lesson ? `lesson.html?id=${encodeURIComponent(r.lesson.id)}&step=${r.step | 0}` : `courses.html#${c.id}`;
      return `<a class="pl-rung${full ? ' full' : d ? ' part' : ''}${here ? ' here' : ''}" href="${go}" style="--f:${f.toFixed(3)};--i:${i}">
        <span class="pl-n">N${i + 1}</span>
        <span class="pl-c"><b>${c.icon} ${c.title}</b><small>${d} / ${c.lessons.length} درس${c.lessons.some(l => l.fault) ? ` · ${c.lessons.filter(l => l.fault).length} تمرين أعطال` : ''}</small></span>
        <span class="pl-w" aria-hidden="true"><i></i>${here ? `<em>📍 ${r.started ? 'أنت هنا' : 'ابدأ هنا'}</em>` : ''}</span>
        <span class="pl-ct" aria-hidden="true"><i></i></span>
        <span class="pl-q"><span class="pl-coil" aria-hidden="true"></span><span class="pl-s"><b>${SKILL[c.id] || 'أكملت ' + c.title}</b><small>${full ? '✓ مهارة مكتسبة' : '&nbsp;'}</small></span></span></a>`;
    }).join('');
  };
  pathLadder(); addEventListener('progress-synced', pathLadder);
  // One reveal: current flows down the rungs when the section first comes into view.
  const pl = $('#pathLadder');
  if (pl && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    pl.classList.add('wait'); new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { pl.classList.remove('wait'); o.disconnect(); } }, { threshold: .3 }).observe(pl);
  }

  // Inside a lesson, per course.
  const inside = c => {
    const n = k2 => c.lessons.filter(l => l[k2]).length, q = c.lessons.reduce((s, l) => s + l.quiz.length, 0);
    $('#inside').innerHTML = `<div class="stepper static"><span>📖 الشرح</span><span>🧪 مثال تفاعلي</span><span>📐 رسم المخطط</span><span>🔍 اكتشاف العطل</span><span>✅ اختبار الفهم</span><span>🏁 أتممت الدرس</span></div>
      <div class="kv" style="margin-top:14px"><div><b>${c.lessons.length}</b><span>درس</span></div><div><b>${n('example') + n('diagram')}</b><span>مثال ومخطط تفاعلي</span></div>
      <div><b>${n('fault')}</b><span>تمرين اكتشاف أعطال</span></div><div><b>${q}</b><span>سؤال اختبار</span></div></div>
      <p style="text-align:center;margin-top:14px"><a class="btn pri" href="lesson.html?id=${c.lessons[0].id}">جرّب أول درس: ${c.lessons[0].title}</a></p>`;
    $$('#insideTabs button').forEach(b => b.classList.toggle('on', b.dataset.c === c.id));
  };
  $('#insideTabs').innerHTML = COURSES.map(c => `<button data-c="${c.id}">${c.icon} ${c.title}</button>`).join('');
  $('#insideTabs').onclick = e => { const b = e.target.closest('[data-c]'); if (b) inside(COURSES.find(c => c.id === b.dataset.c)); };
  inside(COURSES[0]);
})();
