(() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const credit = img => { const c = (window.PART_CREDITS || {})[img]; return c ? esc(`صورة: ${c.a} · ${c.l}`) : ''; }; // shown on hover; full list in credits.html
  function render() {
    const P = Progress.get(), all = COURSES.flatMap(c => c.lessons), done = all.filter(l => P.l[l.id]).length;
    $('#resume') && ($('#resume').innerHTML = Progress.card());
    $('#overall').textContent = `أكملت ${done} من ${all.length} درساً`;
    $('#overallBar').style.width = (100 * done) / all.length + '%';
    // Learning map: one station per section (or per course when it has no sections), in path order.
    const GOALS = { 'أ': 'تعرف كل قطعة في اللوحة وتقيس وتختار', 'ب': 'تصمم وتجمّع لوحات المحركات والمؤقتات', 'ج': 'العكس ونجمة/دلتا والتشخيص', plc: 'تبرمج الـ PLC بلغة Ladder', 'plc-basics': 'تفهم الـ PLC وتختاره وتوصّل مداخله ومخارجه', 'plc-ladder': 'تكتب برامج Ladder بالمؤقتات والعدادات والحواف وتقرأها بلغات IEC الخمس', 'plc-brands': 'تعمل على Siemens و Mitsubishi و Delta و Schneider و Allen-Bradley و Omron', vfd: 'تشغّل وتبرمج الإنفيرتر وتقرأ أعطاله', pneu: 'تصمم دوائر هوائية وتربطها بالـ PLC' };
    const stations = COURSES.flatMap(c => {
      const secs = [...new Set(c.lessons.map(l => l.section).filter(Boolean))];
      return secs.length ? secs.map(s => ({ c, title: s.replace(/^.\.\s*/, ''), goal: GOALS[s[0]], ls: c.lessons.filter(l => l.section === s) }))
        : [{ c, title: c.title, goal: GOALS[c.id], ls: c.lessons }];
    });
    let current = stations.findIndex(s => s.ls.some(l => !P.l[l.id]));
    $('#roadmap').innerHTML = stations.map((s, i) => {
      const d = s.ls.filter(l => P.l[l.id]).length, pct = Math.round((100 * d) / s.ls.length), next = s.ls.find(l => !P.l[l.id]) || s.ls[0];
      const st = d === s.ls.length ? 'done' : i === current ? 'now' : '';
      return `<li class="rm-st ${st}" style="--cc:${s.c.color};--p:${pct}"><span class="rm-ring"><b>${d === s.ls.length ? '✓' : i + 1}</b></span>
        <div class="rm-card"><small>${s.c.icon} ${s.c.title}</small><h3>${s.title}</h3>${s.goal ? `<p>🎯 ${s.goal}</p>` : ''}
        <span class="rm-meta">${d} من ${s.ls.length} درس · ${pct}%</span>
        <a class="btn sm ${st === 'now' ? 'pri' : ''}" href="lesson.html?id=${next.id}">${st === 'done' ? 'راجع' : d ? 'أكمل ←' : 'ابدأ ←'}</a></div></li>`;
    }).join('') + `<li class="rm-st rm-end"><span class="rm-ring"><b>🏆</b></span><div class="rm-card"><h3>مصمم لوحات تحكم</h3><p>تصمم وتبرمج وتشخّص لوحة صناعية كاملة.</p></div></li>`;
    $('#courses').innerHTML = COURSES.map((c, ci) => {
      const d = c.lessons.filter(l => P.l[l.id]).length, secs = new Set(c.lessons.map(l => l.section).filter(Boolean)).size;
      const n = f => c.lessons.filter(f).length;
      const counts = [`${c.lessons.length} درس`, secs && `${secs} أقسام`, n(l => l.gallery) && `${n(l => l.gallery)} معرض صور`, n(l => l.design) && `${n(l => l.design)} تمرين تصميم`,
        n(l => l.fault || l.faults) && `${n(l => l.fault || l.faults)} تشخيص أعطال`, `${c.lessons.length} اختبار`].filter(Boolean).join(' · ');
      return `<details class="course" id="${c.id}" ${location.hash === '#' + c.id || (!location.hash && ci === 0) ? 'open' : ''} style="--cc:${c.color}">
        <summary><span class="c-ic">${c.icon}</span><span><small>المرحلة ${ci + 1}</small><b>${c.title}</b><small>${counts}</small></span>
          <span class="c-prog"><span class="bar"><i style="width:${(100 * d) / c.lessons.length}%;background:${c.color}"></i></span>${d}/${c.lessons.length}</span></summary>
        <p class="muted">${c.desc}</p>
        <ol class="lessons">${c.lessons.map((l, i) => (l.section && l.section !== (c.lessons[i - 1] || {}).section ? `<li class="sec">${l.section} <small>${c.lessons.filter(x => x.section === l.section).length} درس</small></li>` : '') +
          `<li class="${P.l[l.id] ? 'done' : ''}"><a href="lesson.html?id=${l.id}"><span class="chk">${P.l[l.id] ? '✓' : ''}</span>${l.title}
          <small>${['شرح', l.gallery && 'صور حقيقية', l.example && 'مثال', l.diagram && 'مخطط', l.train && 'تدريب', l.design && 'تصميم', (l.fault || l.faults) && 'أعطال', 'اختبار'].filter(Boolean).join(' · ')}${P.l[l.id] ? ` · ${P.l[l.id].score}/${l.quiz.length}` : ''}</small></a></li>`).join('')}</ol>
      </details>`;
    }).join('');
    $('#faults').innerHTML = Object.entries(PANEL_FAULTS).map(([id, f]) =>
      `<a class="card sim-card fault-card" href="builder.html?fault=${id}">${f.img ? `<figure class="fc-img"><img src="img/parts/${f.img}.webp" alt="" title="${credit(f.img)}" loading="lazy" decoding="async"><span class="fc-badge">${P.f[id] ? '✅ حللته' : '🔍 عطل حقيقي'}</span></figure>` : ''}<div class="ic">${P.f[id] ? '✅' : '🔍'}</div><h3>${f.title}</h3><p>${f.story}</p><span class="go">${P.f[id] ? 'حللته · أعد المحاولة' : 'ابدأ التمرين ←'}</span></a>`).join('');
  }
  $('#resetProg').onclick = () => { if (confirm('تصفير كل التقدّم؟')) { Progress.save({ l: {}, f: {} }); render(); } };
  addEventListener('progress-synced', render);
  render();
})();
