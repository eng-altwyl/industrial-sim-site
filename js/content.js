/* Applies the course / lesson changes made in the admin panel (table site_content, supabase/admin-v3.sql) over the
   built-in COURSES, then loads the page scripts named in data-next. Loaded after all the course data files. */
(function () {
  const ID = /^[A-Za-z0-9_-]{1,40}$/, PAGE = /^[a-z0-9-]+\.html([?#]|$)/i;
  const FIELDS = { course: ['title', 'desc', 'icon', 'color', 'deleted'], lesson: ['title', 'section', 'explain', 'example', 'quiz', 'deleted'] };
  const TAGS = new Set('P BR B STRONG I EM U UL OL LI H2 H3 H4 TABLE THEAD TBODY TR TH TD CODE PRE BLOCKQUOTE DIV SPAN A IMG HR SMALL SUB SUP'.split(' '));
  const ATTRS = new Set(['class', 'dir', 'alt', 'data-ex', 'colspan', 'rowspan']);

  // Lesson text is shown as HTML, and staff with the 'content' permission can write it: keep formatting only,
  // so a lesson can never run code in a visitor's (or the admin's) browser.
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
    const clean = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || !TAGS.has(n.tagName)) return n.remove();
      [...n.attributes].forEach(a => {
        const v = a.value.trim();
        if (!(ATTRS.has(a.name) || (n.tagName === 'A' && a.name === 'href' && (/^https:\/\//i.test(v) || PAGE.test(v)))
          || (n.tagName === 'IMG' && a.name === 'src' && /^(https:\/\/|img\/)/i.test(v)))) n.removeAttribute(a.name);
      });
      clean(n);
    });
    clean(doc.body);
    return doc.body.innerHTML;
  }
  const plain = s => String(s ?? '').replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”');

  const pick = (kind, d) => Object.fromEntries(FIELDS[kind].filter(k => d[k] !== undefined).map(k => [k, d[k]]));

  // Only well-formed values reach the pages, whatever is stored in the table.
  function safe(kind, d) {
    const o = pick(kind, d);
    for (const k of ['title', 'section', 'desc', 'icon']) if (k in o) o[k] = plain(o[k]);
    if ('color' in o && !/^#[0-9a-f]{6}$/i.test(o.color)) delete o.color;
    if ('explain' in o) o.explain = sanitize(o.explain);
    if ('example' in o) o.example = o.example && PAGE.test(o.example.url) ? { url: plain(o.example.url), task: sanitize(o.example.task) } : null;
    if ('quiz' in o) o.quiz = (Array.isArray(o.quiz) ? o.quiz : []).filter(q => q && Array.isArray(q.a) && q.a.length > 1 && q.a[q.c] !== undefined)
      .map(q => ({ q: sanitize(q.q), a: q.a.map(sanitize), c: +q.c, why: sanitize(q.why) }));
    return o;
  }

  // admin: keep deleted items and the raw text (the panel escapes it). english: built-in lessons keep their translated text.
  function merge(base, rows, { admin = false, english = false } = {}) {
    const C = base.map(c => ({ ...c, lessons: c.lessons.map(l => ({ ...l })) }));
    rows = (rows || []).filter(r => r && FIELDS[r.kind] && ID.test(r.id) && r.data && typeof r.data === 'object');
    const apply = (o, r) => Object.assign(o, english && !o.custom ? { deleted: r.data.deleted } : admin ? pick(r.kind, r.data) : safe(r.kind, r.data));
    const order = (list, ids) => Array.isArray(ids) && list.sort((a, b) => ((ids.indexOf(a.id) + 1) || 1e6) - ((ids.indexOf(b.id) + 1) || 1e6));
    const courses = rows.filter(r => r.kind === 'course' && r.id !== '_all');
    for (const r of courses) {
      let c = C.find(x => x.id === r.id);
      if (!c) C.push(c = { id: r.id, custom: true, title: '', desc: '', icon: '📘', color: '#045BCC', lessons: [] });
      apply(c, r);
    }
    for (const r of rows.filter(x => x.kind === 'lesson')) {
      let from = C.find(c => c.lessons.some(l => l.id === r.id)), l = from && from.lessons.find(x => x.id === r.id);
      const to = C.find(c => c.id === r.data.course) || from;
      if (!to) continue; // its course no longer exists
      if (!l) l = { id: r.id, custom: true, title: '', explain: '', quiz: [] };
      if (to !== from) { if (from) from.lessons.splice(from.lessons.indexOf(l), 1); to.lessons.push(l); }
      apply(l, r);
    }
    for (const r of courses) order(C.find(c => c.id === r.id).lessons, r.data.order);
    order(C, (rows.find(r => r.kind === 'course' && r.id === '_all') || { data: {} }).data.order);
    if (admin) return C;
    C.forEach(c => (c.lessons = c.lessons.filter(l => !l.deleted)));
    const shown = C.filter(c => !c.deleted && c.lessons.length);
    return shown.length ? shown : base; // the pages need at least one lesson
  }

  window.Content = { merge, sanitize };
  if (typeof module !== 'undefined' && module.exports) { module.exports = window.Content; return; }

  const me = document.currentScript, B = window.SITE_BACKEND || {};
  if (!me.hasAttribute('data-apply')) return; // the admin panel only uses merge()
  const KEY = 'site-content';
  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  // Every page starts at once from the copy kept by the last visit and refreshes it in the background (a change by the
  // admin shows on the next page opened). Only the very first visit waits, 1.2 s at most, then uses the built-in lessons.
  const fresh = !B.url ? Promise.resolve([]) : fetch(B.url + '/rest/v1/site_content?select=kind,id,data', { headers: { apikey: B.key, Authorization: 'Bearer ' + B.key } })
    .then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} return d; }).catch(() => []);
  const rows = Array.isArray(saved) ? Promise.resolve(saved) : Promise.race([fresh, new Promise(r => setTimeout(() => r([]), 1200))]);
  window.ContentReady = rows.then(d => {
    try { if (d.length) window.COURSES = merge(window.COURSES, d, { english: window.LANG === 'en' }); } catch (e) { console.error('site content', e); }
    for (const src of (me.dataset.next || '').split(' ').filter(Boolean)) { const s = document.createElement('script'); s.src = src; s.async = false; document.body.appendChild(s); }
  });
})();
