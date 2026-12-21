// Turns a page's lesson list (an <aside>) into a hidden drawer opened by a floating "course map" button
// that shows progress. Usage: LessonDrawer(asideEl, { title, item, done, cur }) with CSS selectors
// for the list's items, the finished ones and the current one (all looked up inside the aside).
window.LessonDrawer = (aside, o) => {
  if (!aside) return;
  const ar = document.documentElement.lang !== 'en';
  const t = (a, e) => (ar ? a : e);
  aside.classList.add('ldr');
  aside.id = aside.id || 'ldr';
  aside.setAttribute('role', 'dialog');
  aside.setAttribute('aria-label', o.title || t('قائمة الدروس', 'Lessons'));
  aside.inert = true;

  const head = document.createElement('div');
  head.className = 'ldr-head';
  head.innerHTML = `<b>${t('خريطة الدروس', 'Lesson map')}</b><button type="button" class="ldr-x" aria-label="${t('إغلاق', 'Close')}">✕</button>
    <input type="search" class="ldr-q" placeholder="${t('ابحث عن درس…', 'Find a lesson…')}" aria-label="${t('ابحث عن درس', 'Find a lesson')}">`;
  aside.prepend(head);
  const q = head.querySelector('.ldr-q');

  const bg = document.createElement('div');
  bg.className = 'ldr-bg';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ldr-btn';
  btn.setAttribute('aria-controls', aside.id);
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" class="r0"/><circle cx="18" cy="18" r="15.5" class="r1" pathLength="100"/></svg>
    <span class="ldr-ic" aria-hidden="true">☰</span><span class="ldr-tx"><b>${t('الدروس', 'Lessons')}</b><small></small></span>`;
  document.body.append(bg, btn);

  const items = () => [...aside.querySelectorAll(o.item)];
  const sync = () => {
    const all = items(), n = all.filter(el => el.closest(o.done)).length;
    const c = aside.querySelector(o.cur), i = all.findIndex(el => el.closest(o.cur) === c && c);
    const p = all.length ? (100 * n) / all.length : 0;
    btn.querySelector('.r1').style.strokeDasharray = `${p} 100`;
    btn.querySelector('small').textContent = i >= 0 ? t(`الدرس ${i + 1} من ${all.length}`, `Lesson ${i + 1} of ${all.length}`) : t(`${n} من ${all.length} منجزة`, `${n} of ${all.length} done`);
    btn.title = t(`أنجزت ${n} من ${all.length}`, `${n} of ${all.length} done`);
    btn.setAttribute('aria-label', t('افتح قائمة الدروس، ', 'Open the lesson list, ') + btn.querySelector('small').textContent);
  };
  new MutationObserver(sync).observe(aside, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  sync();

  const open = on => {
    aside.classList.add('ldr-anim'); void aside.offsetWidth; // animate only after the first open, so nothing slides at page load
    document.documentElement.classList.toggle('ldr-open', on);
    aside.inert = !on;
    btn.setAttribute('aria-expanded', on);
    if (on) {
      const c = aside.querySelector(o.cur);
      c && c.scrollIntoView({ block: 'center' });
      q.focus({ preventScroll: true });
    } else if (aside.contains(document.activeElement)) btn.focus();
  };
  btn.onclick = () => open(true);
  bg.onclick = () => open(false);
  head.querySelector('.ldr-x').onclick = () => open(false);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !aside.inert) open(false); });
  // Lists that switch lessons in place (lab, robotics) close the drawer after a pick.
  aside.addEventListener('click', e => { if (e.target.closest(o.item)) setTimeout(() => open(false), 120); }, true); // capture: pages re-render the list on click

  q.oninput = () => {
    const s = q.value.trim().toLowerCase();
    items().forEach(el => { (el.closest('li') || el).hidden = !!s && !el.textContent.toLowerCase().includes(s); });
    // Hide section headings left with no matching lesson (lesson page: li.sec rows; robotics: .ac-unit blocks).
    aside.querySelectorAll('li.sec').forEach(h => {
      let n = h.nextElementSibling, any = false;
      for (; n && !n.matches('.sec'); n = n.nextElementSibling) any = any || !n.hidden;
      h.hidden = !any;
    });
    aside.querySelectorAll('.ac-unit').forEach(u => { u.hidden = !u.querySelector('li:not([hidden])'); });
  };

  // On pages with several sections (robotics) the button only shows while the list's section is on screen.
  if (o.section) new IntersectionObserver(([e]) => btn.classList.toggle('ldr-off', !e.isIntersecting)).observe(o.section);
  return { open, sync };
};
