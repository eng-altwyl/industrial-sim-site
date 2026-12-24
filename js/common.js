// Shared helpers + site header, loaded by every page.
// Language: Arabic by default; English is chosen with the header button and kept in localStorage.
// Supabase project (accounts, contact messages, admin panel). The anon key is public by design; the database rules
// in supabase/schema.sql protect the data. Empty = the account, contact and admin pages say the server is not linked.
window.SITE_BACKEND = { url: 'https://mfulnluqcbyzfvcipapt.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1mdWxubHVxY2J5emZ2Y2lwYXB0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4Njg5OTgsImV4cCI6MjExMTQ0NDk5OH0.PUzMAFq9knFgPff__gJgNhsjwEUbLwu152FZPPoTTaQ' };
// Signed in without "remember me" and the browser was closed: forget the name in the header straight away
// (js/backend.js removes the session itself).
try { if (localStorage.getItem('auth-session-only') === '1' && !sessionStorage.getItem('auth-alive')) ['site-user', 'site-admin'].forEach(k => localStorage.removeItem(k)); } catch {}
window.LANG = localStorage.getItem('lang') === 'en' ? 'en' : 'ar';
if (LANG === 'en') { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
const I18N_SRC = (document.currentScript && document.currentScript.src || 'js/common.js').replace('common.js', 'i18n-en.js');
window.$ = (s, r = document) => r.querySelector(s);
window.$$ = (s, r = document) => [...r.querySelectorAll(s)];
window.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Animation loop with dt in seconds (capped so a background tab doesn't jump).
window.loop = fn => {
  let t0 = performance.now();
  // One bad frame must not freeze the page: report the error once and keep the loop alive.
  let reported = false;
  const f = t => {
    const dt = Math.min(0.1, (t - t0) / 1000); t0 = t;
    try { fn(dt); } catch (e) { if (!reported) { reported = true; console.error(e); } }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

// Momentary button: calls set(true) while pressed, set(false) on release.
window.hold = (el, set) => {
  el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} set(true); el.classList.add('on'); });
  const up = () => { set(false); el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
};

window.params = new URLSearchParams(location.search);
// Data saver or a very slow connection: turn off decorative animation (class on <html>, see .lite in style.css).
{ const c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) document.documentElement.classList.add('lite'); }

// Learning progress shared by lessons, courses and fault exercises. Kept in the browser, and copied to the student's
// account when signed in (js/sync.js). last = the lesson and step the student reached, for "continue where you left off".
window.Progress = {
  get() { try { const p = JSON.parse(localStorage.getItem('progress')); if (p && p.l && p.f) return p; } catch {} return { l: {}, f: {} }; },
  save(p) { localStorage.setItem('progress', JSON.stringify(p)); },
  lesson(id, score) { const p = this.get(); const old = p.l[id]; p.l[id] = { done: true, score: Math.max(score, (old && old.score) || 0), at: Date.now() }; this.save(p); },
  fault(id) { const p = this.get(); p.f[id] = true; this.save(p); },
  visit(id, step) { const p = this.get(); if (p.last && p.last.id === id && p.last.step === step) return; p.last = { id, step, at: Date.now() }; this.save(p); },
  // Where to continue: the last lesson if it is not finished, otherwise the next unfinished one (needs course-data.js).
  resume() {
    const C = window.COURSES; if (!C) return null;
    const p = this.get(), all = C.flatMap(c => c.lessons.map(l => ({ l, c }))), done = all.filter(x => p.l[x.l.id]).length;
    const i = p.last ? all.findIndex(x => x.l.id === p.last.id) : -1;
    let at = i >= 0 && !p.l[all[i].l.id] ? all[i] : all.slice(i + 1).concat(all.slice(0, i + 1)).find(x => !p.l[x.l.id]);
    return { lesson: at && at.l, course: at && at.c, step: at && i >= 0 && at === all[i] ? p.last.step : 0, started: !!p.last || done > 0, done, total: all.length };
  },
  card() {
    const r = this.resume(); if (!r) return '';
    const pct = Math.round((100 * r.done) / r.total), signed = !!localStorage.getItem('site-user');
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const go = r.lesson ? `<a class="btn pri" href="lesson.html?id=${encodeURIComponent(r.lesson.id)}&step=${r.step | 0}">${r.started ? 'أكمل الدرس ←' : 'ابدأ أول درس ←'}</a>` : '<a class="btn" href="courses.html">راجع الدروس</a>';
    return `<div class="card resume-card"><div class="rc-main"><small>${r.lesson ? (r.started ? '📍 توقفت عند' : '🚀 ابدأ من هنا') : '🏆 أنهيت المسار كاملاً'}</small>
      <b>${r.lesson ? esc(r.course.icon + ' ' + r.lesson.title) : 'أحسنت! أكملت كل الدروس'}</b>
      <div class="rc-bar"><i style="width:${pct}%"></i></div><small>${r.done} من ${r.total} درساً (${pct}%)${signed ? ' · محفوظ في حسابك ☁' : ''}</small></div>
      <div class="rc-acts">${go}${signed ? '' : '<a class="btn" href="account.html">سجّل ليُحفظ تقدّمك</a>'}</div></div>`;
  },
};

// Keys that follow the student's account: progress, lab exercises and the circuits/programs they saved.
window.SYNC_KEY = k => /^(progress|lab-done|plclab-done|builder-panel(?:-files)?|schematic(?:-files)?|pneu-circuit|factory-design|factory-prog|diagram-prog|diagram-mode|classic-wires|vfd-wires|vfd-brand|plc-.+|vfd-params-.+|robo-progress)$/.test(k);
(function () {
  // Every write to a synced key records its time (sync-meta), so the newer copy wins when devices are merged.
  const setI = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    setI.call(this, k, v);
    if (this !== localStorage || window.__syncing || !SYNC_KEY(k)) return;
    let m; try { m = JSON.parse(localStorage.getItem('sync-meta')) || {}; } catch { m = {}; }
    m[k] = Date.now(); setI.call(this, 'sync-meta', JSON.stringify(m));
    dispatchEvent(new Event('sync-dirty'));
  };
  // Signed in: load the database client and the sync module (only then, so other visitors download nothing extra).
  const B = window.SITE_BACKEND;
  if (!B.url || !B.key || !localStorage.getItem('site-user')) return;
  const add = src => new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = r; document.head.appendChild(s); });
  const base = (document.currentScript && document.currentScript.src || 'js/common.js').replace(/common\.js.*$/, '');
  addEventListener('DOMContentLoaded', async () => {
    if (!window.supabase) await add('vendor/supabase/supabase.min.js?v=2676');
    if (!window.Backend) await add(base + 'backend.js?v=2705');
    if (!window.ProgressSync) await add(base + 'sync.js?v=2788');
  });
})();

(function () {
  // Teaching on the page itself (js/guide.js): on every page, also inside a lesson's frame.
  if (!/admin\.html$/.test(location.pathname)) addEventListener('DOMContentLoaded', () => { const s = document.createElement('script'); s.src = 'js/guide.js?v=2971'; document.body.appendChild(s); });
  // What every symbol and number on the circuit means, and why it changed: after the page's own scripts.
  if (!/admin\.html$/.test(location.pathname)) addEventListener('load', () => { const s = document.createElement('script'); s.src = 'js/why.js?v=2970'; document.body.appendChild(s); });
  // ?embed=1: page shown inside a lesson frame, so no site header.
  if (params.has('embed')) { document.body.classList.add('embed'); return; }
  // Menu grouped by section so the whole header fits on one row (dropdowns), like big learning sites.
  const links = [
    ['index.html', 'الرئيسية'], ['courses.html', 'المسار'],
    ['التحكم الكلاسيكي', [['classic.html', 'اللوحة الكلاسيكية'], ['builder.html', 'باني اللوحات'], ['schematic.html', 'محرر المخططات'], ['diagram.html', 'رسم المخططات']]],
    // theory first, then practice, then whole machines
    ['PLC', [['lesson.html?id=pb1', '١. ابدأ هنا: أساسيات PLC'], ['ladder-guide.html', '٢. دليل لغة Ladder'], ['plclab.html', '٣. ورشة PLC: تمارين عملية'], ['plcwire.html', '٤. توصيل PLC'], ['plc3d.html', '٥. PLC 3D'], ['lab.html', '٦. مختبر التفكير'], ['factory.html', '٧. مصنع 3D']]],
    ['الروبوتات', [['robotics.html#course', 'دورة Arduino ثلاثية الأبعاد'], ['robotics.html#designer', 'صمّم روبوتك'], ['robotics.html#boards', 'اللوحات من الداخل 3D'], ['robotics.html#bench', 'المختبر الحر']]],
    ['المحاكيات', [['vfd.html', 'الإنفيرتر'], ['pneumatic.html', 'الهوائيات'], ['pneubuilder.html', 'باني الهوائيات']]],
    ['الأدوات', [['trouble.html', 'المشاكل الشائعة'], ['tools.html', 'الحاسبات']]],
    ['contact.html', 'تواصل معنا'],
  ];
  if (localStorage.getItem('site-admin') === '1') links[6][1].push(['admin.html', '⚙ لوحة التحكم']);
  const here = location.pathname.split('/').pop() || 'index.html';
  if (!document.querySelector('link[rel=icon]')) document.head.insertAdjacentHTML('beforeend', '<link rel="icon" type="image/png" href="img/favicon.png">');
  document.body.insertAdjacentHTML('afterbegin',
    `<header class="top"><a class="logo" href="index.html" aria-label="PowerLogic — مختبر التحكم الصناعي"><picture><source media="(max-width:560px)" srcset="img/logo-mark.webp" width="40" height="40"><img class="logo-img" src="img/logo.webp" alt="PowerLogic" width="173" height="56"></picture><span class="logo-t">مختبر التحكم الصناعي</span></a><button class="menu-btn" aria-label="القائمة" aria-expanded="false">☰</button><nav aria-label="القائمة الرئيسية">${links.map(([h, t]) => Array.isArray(t)
      ? `<div class="dd"><button type="button" class="dd-b${t.some(([u]) => u === here) ? ' on' : ''}" aria-expanded="false">${h}</button><div class="dd-m">${t.map(([u, n]) => `<a href="${u}" class="${u === here ? 'on' : ''}">${n}</a>`).join('')}</div></div>`
      : `<a href="${h}" class="${h === here ? 'on' : ''}">${t}</a>`).join('')}</nav></header>`);
  // Phone: the nav collapses behind a menu button so the sticky header stays one line high.
  const hd = document.querySelector('header.top'), mb = hd.querySelector('.menu-btn');
  mb.onclick = () => mb.setAttribute('aria-expanded', hd.classList.toggle('open'));
  hd.insertAdjacentHTML('beforeend', `<button class="lang-btn" type="button" title="${LANG === 'en' ? 'العربية' : 'English'}">${LANG === 'en' ? 'ع' : 'EN'}</button>`);
  hd.querySelector('.lang-btn').onclick = () => { localStorage.setItem('lang', LANG === 'en' ? 'ar' : 'en'); location.reload(); };
  // Account button: the signed-in name (cached by the account page) or "sign in".
  const who = localStorage.getItem('site-user') || '';
  const acc = document.createElement('a'); acc.className = 'acc-btn' + (here === 'account.html' ? ' on' : ''); acc.href = 'account.html';
  const accT = document.createElement('span'); accT.className = 'acc-t'; accT.textContent = who ? (who.length > 14 ? who.slice(0, 13) + '…' : who) : 'تسجيل الدخول';
  acc.append('👤', accT); acc.title = who ? 'حسابي' : 'تسجيل الدخول'; acc.setAttribute('aria-label', acc.title);
  hd.insertBefore(acc, hd.querySelector('.lang-btn'));
  if (!who && window.SITE_BACKEND.url) {
    const up = document.createElement('a'); up.className = 'acc-btn acc-up'; up.href = 'account.html#up'; up.textContent = 'سجّل مجاناً';
    hd.insertBefore(up, hd.querySelector('.lang-btn'));
    // Like big learning sites: the sign-in window opens over the page instead of leaving it.
    const load = src => new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = r; document.head.appendChild(s); });
    const base = (document.currentScript && document.currentScript.src || 'js/common.js').replace(/common.js.*$/, '');
    const open = tab => async e => {
      e.preventDefault(); const href = e.currentTarget.href;
      if (!window.supabase) await load('vendor/supabase/supabase.min.js?v=2676');
      if (!window.Backend) await load(base + 'backend.js?v=2705');
      if (!window.openAuth) await load(base + 'auth.js?v=2717');
      window.openAuth ? openAuth(tab) : (location.href = href);
    };
    acc.onclick = open('in'); up.onclick = open('up');
    // Free-seat offer for visitors without an account, once per visit: after 20 s of browsing or at the first click into a
    // lesson or simulator (then the click carries on when they close it). Phones get a bottom bar instead of a full overlay.
    if (here !== 'account.html' && !sessionStorage.getItem('seat-pop')) addEventListener('DOMContentLoaded', () => {
      let shown = false, bar = null;
      const SIMS = /(^|\/)(lesson|classic|builder|schematic|diagram|plc|plclab|plcwire|plc3d|lab|factory|vfd|pneumatic|pneubuilder|tools|trouble|ladder-guide)\.html/;
      const pop = next => {
        if (bar) bar.remove(), bar = null;
        const p = document.createElement('div'); p.className = 'seat-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'seat-h');
        p.innerHTML = `<div class="seat-box"><button type="button" class="seat-x" aria-label="إغلاق">×</button><h2 id="seat-h">🎓 احجز مقعدك المجاني في مختبر التحكم الصناعي</h2>
          <p>بمبادرة كريمة من شركة POWER LOGIC، التدريب الكامل على المنصة متاح مجاناً <b>لفترة محدودة</b>: دروس ومحاكيات PLC واللوحات الكهربائية والإنفيرترات والهوائيات.</p>
          <b>شروط الحصول على المقعد المجاني:</b><ol><li>إنشاء حساب على المنصة.</li><li>الاستمرار في الدخول، وإكمال درس واحد على الأقل كل يومين.</li><li>دعوة أصدقائك وزملائك لتعمّ الفائدة.</li></ol>
          <div class="seat-acts"><button type="button" class="btn pri seat-go">سجّل الآن واحجز مقعدك</button><button type="button" class="btn seat-later">${next ? 'أكمل بدون تسجيل' : 'لاحقاً'}</button></div></div>`;
        document.body.appendChild(p);
        const close = () => { p.remove(); removeEventListener('keydown', esc); if (next) location.href = next; };
        const esc = e => { if (e.key === 'Escape') close(); };
        addEventListener('keydown', esc);
        p.querySelector('.seat-go').onclick = () => { p.remove(); removeEventListener('keydown', esc); up.click(); };
        p.querySelector('.seat-x').onclick = p.querySelector('.seat-later').onclick = close;
        p.onclick = e => { if (e.target === p) close(); };
        p.querySelector('.seat-go').focus();
      };
      const show = next => {
        if (shown) return false; shown = true; sessionStorage.setItem('seat-pop', '1'); clearTimeout(t);
        if (!next && matchMedia('(max-width:560px)').matches) {
          bar = document.createElement('button'); bar.type = 'button'; bar.className = 'seat-strip'; bar.textContent = '🎓 احجز مقعدك المجاني الآن، العرض لفترة محدودة';
          bar.onclick = () => pop(); document.body.appendChild(bar);
        } else pop(next);
        return true;
      };
      const t = setTimeout(function go() { window.Guide && Guide.on ? setTimeout(go, 5000) : show(); }, 20000); // not in the middle of a lesson on the page
      document.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[href]');
        if (!a || shown || a.target || e.ctrlKey || e.metaKey || !SIMS.test(a.getAttribute('href'))) return;
        e.preventDefault(); show(a.href);
      }, true);
    });
  }
  // The assistant (js/coach.js) is on every page except the admin panel; a page inside a lesson is watched by the lesson's own.
  if (here !== 'admin.html') addEventListener('DOMContentLoaded', () => { const s = document.createElement('script'); s.src = 'js/coach.js?v=2994'; document.body.appendChild(s); });
  if (/^(index|courses)\.html$/.test(here)) {
    const base = (document.currentScript && document.currentScript.src || 'js/common.js').replace(/common\.js.*$/, '');
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('script'); s.src = base + 'welcome.js?v=2716'; document.body.appendChild(s); });
  }
  // Announcement bar set in the admin panel (read through the public REST endpoint, cached for the browser session).
  const B = window.SITE_BACKEND;
  if (B.url && B.key) {
    const show = a => {
      if (!a || !a.on || !a.text || sessionStorage.getItem('site-ann-x') === a.text) return;
      const bar = document.createElement('div'); bar.className = 'ann-bar k-' + (['ok', 'warn'].includes(a.kind) ? a.kind : 'info'); bar.setAttribute('role', 'status');
      const t = document.createElement(a.link && /^(https:\/\/|[a-z0-9-]+\.html)/i.test(a.link) ? 'a' : 'span'); t.textContent = a.text; if (t.tagName === 'A') t.href = a.link;
      const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'إغلاق');
      x.onclick = () => { sessionStorage.setItem('site-ann-x', a.text); bar.remove(); };
      bar.append(t, x); hd.after(bar);
    };
    const c = sessionStorage.getItem('site-ann');
    if (c) show(JSON.parse(c));
    else fetch(B.url + '/rest/v1/site_settings?key=eq.announcement&select=value', { headers: { apikey: B.key, Authorization: 'Bearer ' + B.key } })
      .then(r => (r.ok ? r.json() : [])).then(d => { const a = d[0] && d[0].value; sessionStorage.setItem('site-ann', JSON.stringify(a || {})); show(a); }).catch(() => {});
  }
  // Anonymous visitor count for the admin panel (supabase/admin-v7.sql): a random id kept in this browser, the page,
  // the referring site and the device type. No IP address, name or e-mail. Not counted locally or on the admin page.
  if (B.url && B.key && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/admin\.html$/.test(location.pathname)) {
    let vid = '';
    try {
      vid = localStorage.getItem('vid') || '';
      if (!/^[a-z0-9]{16,40}$/.test(vid)) { vid = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 32); localStorage.setItem('vid', vid); }
    } catch {}
    let ref = params.get('utm_source') || '';
    if (!ref) try { const r = new URL(document.referrer); if (r.host !== location.host) ref = r.host; } catch {}
    try { if (!localStorage.getItem('first-src')) localStorage.setItem('first-src', ref.slice(0, 80) || 'direct'); } catch {} // where this browser first came from, saved to the account at sign-up (sync.js)
    const ua = navigator.userAgent, dev = /iPad|Tablet/i.test(ua) ? 'تابلت' : /Mobi|Android|iPhone/i.test(ua) ? 'جوال' : 'كمبيوتر';
    if (vid.length >= 16) fetch(B.url + '/rest/v1/rpc/log_visit', { method: 'POST', keepalive: true, headers: { apikey: B.key, Authorization: 'Bearer ' + B.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_vid: vid, p_path: location.pathname.split('/').pop() || 'index.html', p_ref: ref.slice(0, 80), p_device: dev }) }).catch(() => {});
  }
  // Dropdowns: hover/focus on desktop, tap to open on touch; one open at a time; Esc or a click outside closes.
  const dds = [...hd.querySelectorAll('.dd')], closeAll = except => dds.forEach(d => d !== except && (d.classList.remove('open'), d.firstChild.setAttribute('aria-expanded', 'false')));
  dds.forEach(d => (d.firstChild.onclick = () => { const o = !d.classList.contains('open'); closeAll(d); d.classList.toggle('open', o); d.firstChild.setAttribute('aria-expanded', o); }));
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) closeAll(); if (!e.target.closest('header.top, .tabbar') && hd.classList.contains('open')) { hd.classList.remove('open'); mb.setAttribute('aria-expanded', false); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  // One row: if the header does not fit (narrow screen, longer English labels), fold the menu behind the ☰ button.
  const fit = () => { hd.classList.remove('collapsed'); if (hd.scrollWidth > hd.clientWidth + 1) hd.classList.add('collapsed'); };
  fit(); addEventListener('resize', fit); document.fonts && document.fonts.ready.then(fit); setTimeout(fit, 1500); // after fonts / translation
  // Phone bottom tab bar: the four most used sections plus "more", which opens the full menu.
  const TAB = [['index.html', '🏠', 'الرئيسية'], ['courses.html', '📚', 'المسار'], ['builder.html', '🔌', 'اللوحات'], ['plc3d.html', '🧠', 'PLC']];
  document.body.insertAdjacentHTML('beforeend', `<nav class="tabbar" aria-label="التنقل">${TAB.map(([h, i, t]) =>
    `<a href="${h}" class="${h === here ? 'on' : ''}"><i>${i}</i>${t}</a>`).join('')}<button type="button" class="more ${TAB.some(([h]) => h === here) ? '' : 'on'}"><i>☰</i>المزيد</button></nav>`);
  document.querySelector('.tabbar .more').onclick = () => { if (!hd.classList.contains('open')) mb.click(); scrollTo({ top: 0, behavior: 'smooth' }); };
})();

// English view: the pages are written in Arabic, so translate the rendered text (and text added later, such as logs
// and messages) from the dictionary in i18n-en.js. Exact texts first, then patterns that keep the variable parts.
if (LANG === 'en') (function () {
  const AR = /[؀-ۿ]/, cache = new Map();
  let D = null, pats = [];
  // Order: exact text → the Arabic core inside symbols/addresses ("🎯 x", "Q0.0 — x", "x #3") → parts split on
  // separators (" — ", " · ", ": ", "، ") → patterns with variable parts. A result that still has Arabic is rejected.
  const SEP = /( — | · | ← | → | • |: |، |\n| #\d+ ?)/;
  let core = null;
  const coreOf = s => { const a = s.search(AR); if (a < 0) return null; let b = s.length; while (b > a && !AR.test(s[b - 1])) b--; return [s.slice(0, a), s.slice(a, b), s.slice(b)]; };
  const buildCore = () => { core = Object.create(null); for (const [k, v] of Object.entries(D.dict)) { const c = coreOf(k); if (!c || !c[0] && !c[2]) continue;
    if (v.startsWith(c[0]) && v.endsWith(c[2])) core[c[1]] ||= v.slice(c[0].length, v.length - c[2].length).trim(); } };
  const ok = r => r != null && !AR.test(r);
  const tr = s => {
    const t = s.replace(/\s+/g, ' ').trim();
    if (!t || !AR.test(t)) return null;
    if (cache.has(t)) return cache.get(t);
    cache.set(t, null); // guards recursion on the same text
    let r = D.dict[t] || null;
    if (!r) { const c = coreOf(t); if (c && (c[0] || c[2])) { const m = D.dict[c[1]] || core[c[1]]; if (m) r = c[0] + m + c[2]; } }
    if (!r && core[t]) r = core[t];
    // leading symbol or address ("💬 ", "🔎 ", "Q0.0 — "): translate the rest as a whole, patterns included
    if (!r) { const a = t.search(AR); if (a > 0) { const y = tr(t.slice(a)); if (y != null) r = t.slice(0, a) + y; } }
    // "1-2، 3-4 و 5-6": a list joined with the Arabic comma and "and"
    if (!r && /^(?:[^؀-ۿ]|،)+( و ?(?:[^؀-ۿ]|،)+)+$/.test(t)) r = t.replace(/،/g, ',').replace(/ و ?/g, ', ').replace(/, ([^,]+)$/, ' and $1');
    // "heading: long text" — try each separator once as a two-part split before splitting on all of them.
    if (!r) for (const m of t.matchAll(new RegExp(SEP.source, 'g'))) { const a = t.slice(0, m.index), b = t.slice(m.index + m[0].length);
      const x = AR.test(a) ? tr(a) : a, y = AR.test(b) ? tr(b) : b; if (x != null && y != null) { r = x + m[0].replace('،', ',') + y; break; } }
    if (!r && SEP.test(t)) { const parts = t.split(SEP).map(p => (AR.test(p) && !SEP.test(p) ? tr(p) : p)); if (parts.every(p => p != null)) r = parts.join('').replace(/، /g, ', '); }
    if (!r) for (const [re, en] of pats) { const m = t.match(re); if (!m) continue;
      const x = en.replace(/\{(\d)\}/g, (_, i) => { const g = m[i] || ''; return AR.test(g) ? tr(g) ?? g : g; }).replace(/،/g, ','); if (ok(x)) { r = x; break; } }
    if (r) r = r.replace(/،/g, ','); // an Arabic comma left between values reads as a normal comma in English
    if (!ok(r)) r = null;
    cache.set(t, r); return r;
  };
  const text = n => { const v = n.nodeValue;
    // multi-line messages (bullet lists): translate line by line so the line breaks stay
    if (v.includes('\n') && AR.test(v.trim())) { const j = v.split('\n').map(l => (AR.test(l) ? tr(l) ?? l : l)).join('\n'); if (j !== v) n.nodeValue = j; return; }
    const r = tr(v); if (r != null) n.nodeValue = v.match(/^\s*/)[0] + r + v.match(/\s*$/)[0]; };
  const attrs = el => ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute(a); const r = v && tr(v); if (r) el.setAttribute(a, r); });
  // The browser's own dialogs (confirm / prompt / alert) are not in the page, so translate their message here.
  ['confirm', 'prompt', 'alert'].forEach(k => { const f = window[k].bind(window); window[k] = (m, ...a) => f(D && typeof m === 'string' ? tr(m) ?? m : m, ...a); });
  window.i18n = s => (D && tr(s)) ?? s; // for scripts that build English text around Arabic labels (js/plc-explain.js)
  const walk = root => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.tagName)) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) n.nodeType === 3 ? (n.parentNode.nodeName !== 'SCRIPT' && text(n)) : attrs(n);
  };
  const start = () => {
    D = window.I18N_EN; pats = D.pats.map(([re, en]) => [new RegExp(re), en]); buildCore();
    document.title = tr(document.title) || document.title;
    walk(document.body);
    new MutationObserver(ms => ms.forEach(m => m.type === 'characterData' ? text(m.target) : m.type === 'attributes' ? attrs(m.target) : m.addedNodes.forEach(walk)))
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
  };
  // Lists any text left in Arabic (used by tests/i18n check): window.untranslated()
  window.untranslated = () => { const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) if (AR.test(n.nodeValue) && n.parentNode.nodeName !== 'SCRIPT') out.add(n.nodeValue.trim()); return [...out]; };
  const s = document.createElement('script'); s.src = I18N_SRC; s.onload = start; document.head.appendChild(s);
})();
