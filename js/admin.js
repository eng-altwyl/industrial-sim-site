/* Admin panel: overview (charts, online now), users (progress, last login, roles, permissions, suspend), activity log,
   roles & permissions, audit log, contact messages and site settings. Access is enforced by the database rules
   (supabase/schema.sql + admin-v2.sql + admin-v3.sql); this page only shows what the signed-in staff member may use. */
(async function () {
  const app = document.getElementById('app'), B = window.Backend;
  if (!B.ok) return B.notReady(app);
  const { sb, esc, msg } = B;
  const me = await B.profile();
  if (!me) { app.innerHTML = `<div class="card bk-note"><h3>🔒 سجّل الدخول أولاً</h3><p>لوحة التحكم للإدارة فقط.</p><a class="btn pri" href="account.html">تسجيل الدخول</a></div>`; return; }

  // Same rules as public.has_perm() in admin-v2.sql.
  const PERMS = [['users_view', 'عرض المستخدمين وتقدّمهم'], ['users_manage', 'حظر الطلاب وفك الحظر'], ['messages', 'إدارة رسائل التواصل'], ['activity', 'سجل الدخول والنشاط'], ['settings', 'إعدادات الموقع'],
    ['content', 'إدارة الأقسام والدروس (إضافة وتعديل وحذف)'], ['passwords', 'تغيير كلمات مرور المتدربين']];
  const ROLES = { student: ['متدرب', ''], teacher: ['مدرّب', 'users_view activity'], moderator: ['مشرف محتوى', 'users_view messages activity'], admin: ['مدير', '*'] };
  const roleOf = r => ROLES[r] || ROLES.student;
  const can = (u, p) => u.status !== 'suspended' && (u.role === 'admin' || (u.permissions || []).includes(p) || roleOf(u.role)[1].split(' ').includes(p));
  // Errors of the admin-v3.sql functions and rules; the rest goes through the shared messages.
  const err = e => { const m = String(e && e.message || ''); return /admin_send|notices/.test(m) ? 'شغّل الملف supabase/admin-v8.sql في Supabase أولاً.' : /mail not ready/.test(m) ? 'إرسال البريد غير مربوط بعد (mail_url في Supabase). لم يُرسل شيء.' : /send_invites|admin_visits/.test(m) ? 'شغّل الملف supabase/admin-v7.sql في Supabase أولاً.' : /daily invite limit/.test(m) ? 'وصلت حد 100 دعوة في اليوم. حاول غداً.' : /too many invites/.test(m) ? 'حتى 20 بريداً في المرة الواحدة.' : /reply_message/.test(m) ? 'شغّل الملف supabase/admin-v6.sql في Supabase أولاً لتفعيل الرد داخل الموقع.' : /no account|mail not ready/.test(m) ? 'إرسال البريد غير مربوط بعد، والمرسل ليس له حساب. استخدم «رد من Gmail».' : /admin_delete_user/.test(m) ? 'شغّل الملف supabase/admin-v4.sql في Supabase أولاً لتفعيل الحذف.' : /profiles_perms_check|site_content|admin_set_password/.test(m) && !/row-level/.test(m) ? 'شغّل الملف supabase/admin-v3.sql في Supabase أولاً لتفعيل هذه الميزة.'
    : /not allowed|row-level/.test(m) ? 'لا تملك صلاحية لهذا الإجراء.' : /password length/.test(m) ? 'كلمة المرور من 8 أحرف على الأقل، و72 بايت على الأكثر.' : msg(e); };
  const isAdmin = me.role === 'admin' && me.status !== 'suspended';
  if (!PERMS.some(([p]) => can(me, p))) { app.innerHTML = `<div class="card bk-note"><h3>🔒 غير مصرّح</h3><p>حسابك لا يملك صلاحيات إدارية.</p></div>`; return; }

  // International numbers open WhatsApp; a local number without a country code is shown as text.
  const phoneCell = p => { const d = String(p || '').replace(/[\s().-]/g, '').replace(/^00/, '+'); return /^\+\d{8,15}$/.test(d) ? `<a class="ad-link" dir="ltr" href="https://wa.me/${d.slice(1)}" target="_blank" rel="noopener" title="واتساب">💬 ${esc(p)}</a>` : `<span dir="ltr">${esc(p || '—')}</span>`; };
  const plainUser = u => u.role === 'student' && !(u.permissions || []).length;
  const canPw = u => u.id === me.id || (can(me, 'passwords') && (isAdmin || plainUser(u)));
  const canBlock = u => v2 && u.id !== me.id && can(me, 'users_manage') && (isAdmin || plainUser(u));
  const date = s => (s ? new Date(s).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  const ago = s => { if (!s) return '—'; const m = (Date.now() - new Date(s)) / 6e4; return m < 1 ? 'الآن' : m < 60 ? `منذ ${Math.round(m)} د` : m < 1440 ? `منذ ${Math.round(m / 60)} س` : `منذ ${Math.round(m / 1440)} يوم`; };
  const online = u => u.last_seen && Date.now() - new Date(u.last_seen) < 5 * 6e4;
  const EV = { signup: ['🆕', 'تسجيل حساب جديد'], login: ['🔑', 'تسجيل دخول'], visit: ['👁', 'زيارة'] };
  const ev = e => EV[e] || ['•', e];
  let v2 = true; // false while admin-v2.sql is not installed yet: the page falls back to the basic tables

  const TABS = [['home', '📊 نظرة عامة', 'users_view'], ['visits', '📈 الزوار والدعوات', 'activity'], ['users', '👥 المستخدمون', 'users_view'], ['content', '📚 الأقسام والدروس', 'content'], ['act', '🕒 سجل النشاط', 'activity'], ['roles', '🛡 الصلاحيات', 'users_view'],
    ['audit', '📜 سجل التدقيق', 'admin'], ['msgs', '✉ الرسائل', 'messages'], ['set', '🛠 الإعدادات', 'settings']].filter(([, , p]) => (p === 'admin' ? isAdmin : can(me, p)));
  app.innerHTML = `<div class="ad-head"><span>👤 ${esc(me.full_name || me.email)} · <b>${roleOf(me.role)[0]}</b></span><button class="btn sm" data-refresh>↻ تحديث</button></div>
    <div class="tabs ad-tabs" role="tablist">${TABS.map(([k, t]) => `<button data-tab="${k}">${t}</button>`).join('')}</div>
    <div id="pane" class="ad-pane"></div><aside class="ad-drawer" hidden></aside>`;
  const pane = app.querySelector('#pane'), drawer = app.querySelector('.ad-drawer');
  const note = (t, ok = true) => { let n = app.querySelector('.ad-toast'); if (!n) { n = document.createElement('div'); n.className = 'ad-toast'; app.appendChild(n); }
    n.textContent = t; n.classList.toggle('bad', !ok); n.classList.add('on'); clearTimeout(n.t); n.t = setTimeout(() => n.classList.remove('on'), 2400); };
  const count = async (t, f) => { let q = sb.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); const { count: c } = await q; return c || 0; };
  const setupNote = () => `<div class="card ad-setup">⚙ <b>خطوة أخيرة لتفعيل كل ميزات اللوحة:</b> افتح Supabase ← SQL Editor، والصق محتوى الملف <code>supabase/admin-v2.sql</code> ثم Run. بعدها يظهر سجل الدخول ومن متصل الآن والرسوم والصلاحيات التفصيلية.</div>`;

  // ---------- overview ----------
  function chart(days) {
    if (!days.length) return '<p class="muted">لا بيانات بعد.</p>';
    const W = 760, H = 220, P = 30, max = Math.max(1, ...days.map(d => Math.max(d.signups, d.logins))), bw = (W - P * 2) / days.length;
    const y = v => H - P - (v / max) * (H - P * 2), x = i => P + i * bw;
    const bars = days.map((d, i) => `<rect x="${x(i) + bw * 0.2}" y="${y(d.signups)}" width="${bw * 0.6}" height="${H - P - y(d.signups)}" rx="3" class="c-bar"><title>${d.day}: ${d.signups} تسجيل</title></rect>`).join('');
    const line = days.map((d, i) => `${i ? 'L' : 'M'}${x(i) + bw / 2},${y(d.logins)}`).join(' ');
    const dots = days.map((d, i) => `<circle cx="${x(i) + bw / 2}" cy="${y(d.logins)}" r="3" class="c-dot"><title>${d.day}: ${d.logins} دخول</title></circle>`).join('');
    const ticks = [0, 0.5, 1].map(k => `<line x1="${P}" x2="${W - P}" y1="${y(max * k)}" y2="${y(max * k)}" class="c-grid"/><text x="${P - 6}" y="${y(max * k) + 4}" class="c-t" text-anchor="end">${Math.round(max * k)}</text>`).join('');
    const labels = days.map((d, i) => (i % 5 === 0 || i === days.length - 1 ? `<text x="${x(i) + bw / 2}" y="${H - 8}" class="c-t" text-anchor="middle">${String(d.day).slice(5)}</text>` : '')).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="ad-chart" direction="ltr">${ticks}${bars}<path d="${line}" class="c-line"/>${dots}${labels}</svg>
      <div class="ad-legend"><span><i class="lg-bar"></i>تسجيلات جديدة</span><span><i class="lg-line"></i>عمليات دخول</span></div>`;
  }
  async function home() {
    const { data: s, error } = await sb.rpc('admin_stats');
    if (error) { // v2 not installed: basic numbers only
      v2 = false;
      const week = new Date(Date.now() - 7 * 864e5).toISOString();
      const [users, newUsers, fresh] = await Promise.all([count('profiles'), count('profiles', q => q.gte('created_at', week)), can(me, 'messages') ? count('messages', q => q.eq('status', 'new')) : 0]);
      pane.innerHTML = setupNote() + `<div class="ad-stats"><div class="card"><small>المستخدمون</small><b>${users}</b><span>+${newUsers} هذا الأسبوع</span></div><div class="card"><small>رسائل جديدة</small><b>${fresh}</b></div></div>`;
      return;
    }
    v2 = true;
    const card = (ic, t, n, sub, cls = '') => `<div class="card ad-stat ${cls}"><span class="ic">${ic}</span><small>${t}</small><b>${n}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    const { data: recent } = can(me, 'activity') ? await sb.from('activity').select('event,created_at,user_id,device,path').neq('event', 'visit').order('created_at', { ascending: false }).limit(12) : { data: [] };
    await namesFor((recent || []).map(r => r.user_id));
    pane.innerHTML = `<div class="ad-stats">
        ${card('👥', 'إجمالي المستخدمين', s.users, `+${s.today} اليوم · +${s.week} هذا الأسبوع`)}
        ${card('🟢', 'متصل الآن', s.online, 'آخر 5 دقائق', 'live')}
        ${card('📈', 'نشطون اليوم', s.active_today, `${s.active_week} هذا الأسبوع`)}
        ${card('🔑', 'عمليات الدخول اليوم', s.logins_today, 'آخر 24 ساعة')}
        ${card('🆕', 'تسجيلات هذا الشهر', s.month, 'آخر 30 يوماً')}
        ${card('✉', 'رسائل جديدة', s.messages_new, '')}
        ${card('🛡', 'فريق الإدارة', s.staff, '')}
        ${card('⛔', 'حسابات محظورة', s.suspended, '', s.suspended ? 'warn' : '')}</div>
      <div class="ad-grid2"><div class="card"><h3>آخر 30 يوماً</h3>${chart(s.days || [])}</div>
        <div class="card"><h3>🌍 الدول</h3>${(s.countries || []).length ? `<ul class="ad-bars">${s.countries.map(c => `<li><span>${esc(c.name)}</span><i style="--w:${(100 * c.n) / s.countries[0].n}%"></i><b>${c.n}</b></li>`).join('')}</ul>` : '<p class="muted">لم يحدد المستخدمون دولهم بعد.</p>'}</div></div>
      ${recent && recent.length ? `<div class="card"><h3>آخر الأحداث</h3><ul class="ad-feed">${recent.map(r => `<li data-user="${esc(r.user_id)}"><span>${ev(r.event)[0]}</span>${who(r.user_id, 'مستخدم')} ${ev(r.event)[1]}<small>${ago(r.created_at)}${r.device ? ' · ' + esc(r.device) : ''}</small></li>`).join('')}</ul></div>` : ''}`;
  }
  const nameCache = {}, mailCache = {};
  // Name with the e-mail under it, used in every list.
  const who = (id, none = '—') => `<span class="ad-who"><b>${esc(nameCache[id] || none)}</b>${mailCache[id] ? `<small dir="ltr">${esc(mailCache[id])}</small>` : ''}</span>`;
  async function namesFor(ids) {
    const need = [...new Set(ids.filter(id => id && !(id in nameCache)))];
    if (need.length) { const { data } = await sb.from('profiles').select('id,full_name,email').in('id', need); (data || []).forEach(u => { nameCache[u.id] = u.full_name || u.email; mailCache[u.id] = u.email; }); }
    return nameCache;
  }

  // ---------- users ----------
  // Where a trainee stopped: the lesson (and its course) of their last visit, from admin_progress (admin-v8.sql).
  const lessonAt = lid => { for (const c of window.COURSES || []) { const l = c.lessons.find(x => x.id === lid); if (l) return { title: l.title, course: c.title }; } return lid ? { title: lid, course: '' } : null; };
  const reached = p => { const l = p && lessonAt(p.last_id); return l ? `${l.title}${p.last_step ? ` · خطوة ${p.last_step + 1}` : ''}` : ''; };
  let U = [], prog = {}; const sel = new Set(); // users picked for a message to several people
  const uq = { q: '', role: '', status: '', country: '', source: '', sort: 'created_at' };
  async function loadUsers() {
    const [{ data, error }, p] = await Promise.all([sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(2000), v2 ? sb.rpc('admin_progress') : { data: [] }]);
    if (error) throw error;
    U = data || []; prog = {}; (p.data || []).forEach(r => (prog[r.user_id] = r));
    U.forEach(u => { nameCache[u.id] = u.full_name || u.email; mailCache[u.id] = u.email; });
  }
  async function users() {
    await loadUsers();
    pane.innerHTML = `${v2 ? '' : setupNote()}<div class="ad-bar">
        <input type="search" class="ad-q" placeholder="ابحث بالاسم أو البريد أو الجوال أو الدولة" aria-label="بحث" value="${esc(uq.q)}">
        <select data-uf="role" aria-label="الدور"><option value="">كل الأدوار</option>${Object.entries(ROLES).map(([k, [t]]) => `<option value="${k}" ${uq.role === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select data-uf="status" aria-label="الحالة"><option value="">كل الحالات</option><option value="online" ${uq.status === 'online' ? 'selected' : ''}>متصل الآن</option><option value="active" ${uq.status === 'active' ? 'selected' : ''}>نشط</option><option value="suspended" ${uq.status === 'suspended' ? 'selected' : ''}>محظور</option></select>
        <select data-uf="source" aria-label="جاء من"><option value="">كل المصادر</option>${[...new Set(U.map(u => u.source).filter(Boolean))].sort().map(c => `<option value="${esc(c)}" ${uq.source === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select data-uf="country" aria-label="الدولة"><option value="">كل الدول</option>${[...new Set(U.map(u => u.country).filter(Boolean))].sort().map(c => `<option value="${esc(c)}" ${uq.country === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select data-uf="sort" aria-label="الترتيب"><option value="created_at">الأحدث تسجيلاً</option><option value="last_seen" ${uq.sort === 'last_seen' ? 'selected' : ''}>آخر ظهور</option><option value="lessons" ${uq.sort === 'lessons' ? 'selected' : ''}>الأكثر تقدّماً</option><option value="logins" ${uq.sort === 'logins' ? 'selected' : ''}>الأكثر دخولاً</option></select>
        ${can(me, 'messages') ? '<button class="btn sm pri" data-bsel hidden>✉ رسالة للمحددين</button>' : ''}${can(me, 'users_manage') ? '<button class="btn sm pri" data-bcast>📣 رسالة للكل</button>' : ''}<button class="btn sm" data-csv>⬇ تصدير CSV</button><small class="muted" id="ucount"></small></div>
      <p class="ad-src" id="usrc"></p>
      <div class="ad-table-wrap"><table class="ad-table ad-users"><thead><tr><th><input type="checkbox" data-sel-all aria-label="تحديد كل الظاهرين"></th><th>المستخدم</th><th>الدور</th><th>الحالة</th><th>الدروس</th><th>وصل إلى</th><th>الدخول</th><th>آخر ظهور</th><th>التسجيل</th><th>جاء من</th><th>الدولة</th><th>الجوال</th><th>إجراءات</th></tr></thead><tbody></tbody></table></div>`;
    renderUsers();
  }
  function filtered() {
    const v = uq.q.trim().toLowerCase();
    return U.filter(u => (!v || `${u.full_name} ${u.email} ${u.phone} ${u.country}`.toLowerCase().includes(v)) && (!uq.role || u.role === uq.role) && (!uq.source || u.source === uq.source) && (!uq.country || u.country === uq.country)
      && (!uq.status || (uq.status === 'online' ? online(u) : (u.status || 'active') === uq.status)))
      .sort((a, b) => uq.sort === 'lessons' ? (prog[b.id]?.lessons || 0) - (prog[a.id]?.lessons || 0) : uq.sort === 'logins' ? (b.logins || 0) - (a.logins || 0)
        : new Date(b[uq.sort] || 0) - new Date(a[uq.sort] || 0));
  }
  function renderUsers() {
    const tb = pane.querySelector('.ad-users tbody'); if (!tb) return;
    const list = filtered();
    pane.querySelector('#ucount').textContent = `${list.length} من ${U.length}`;
    const bs = pane.querySelector('[data-bsel]'); if (bs) { bs.hidden = !sel.size; bs.textContent = `✉ رسالة للمحددين (${sel.size})`; }
    const all = pane.querySelector('[data-sel-all]'); if (all) { const n = list.filter(u => sel.has(u.id)).length; all.checked = !!n && n === list.length; all.indeterminate = !!n && n < list.length; }
    const by = {}; U.forEach(u => u.source && (by[u.source] = (by[u.source] || 0) + 1));
    const sb2 = pane.querySelector('#usrc'); if (sb2) sb2.innerHTML = Object.keys(by).length ? '📣 التسجيلات حسب المصدر: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<button class="chip sm" data-uf-src="${esc(k)}">${esc(k)} <b>${n}</b></button>`).join(' ') : '';
    tb.innerHTML = list.map(u => `<tr data-user="${esc(u.id)}" class="${u.status === 'suspended' ? 'is-off' : ''}${sel.has(u.id) ? ' is-sel' : ''}">
      <td><input type="checkbox" data-sel="${esc(u.id)}" ${sel.has(u.id) ? 'checked' : ''} aria-label="تحديد ${esc(u.full_name || u.email)}"></td>
      <td><span class="ad-av">${esc((u.full_name || u.email || '?').trim()[0] || '?')}</span><span class="ad-who"><b>${esc(u.full_name || '—')}</b><small dir="ltr">${esc(u.email)}</small></span></td>
      <td><span class="ad-role r-${esc(u.role)}">${roleOf(u.role)[0]}</span></td>
      <td>${u.status === 'suspended' ? '<span class="ad-st off">محظور</span>' : online(u) ? '<span class="ad-st on">● متصل</span>' : '<span class="ad-st">نشط</span>'}</td>
      <td>${prog[u.id]?.lessons ?? '—'}</td><td class="ad-reach" title="${esc(lessonAt(prog[u.id]?.last_id)?.course || '')}">${esc(reached(prog[u.id]) || '—')}${prog[u.id]?.last_at ? `<small>${ago(prog[u.id].last_at)}</small>` : ''}</td><td>${u.logins ?? '—'}</td><td title="${date(u.last_seen)}">${ago(u.last_seen)}</td><td>${date(u.created_at)}</td><td>${esc(u.source || '—')}</td><td>${esc(u.country || '—')}</td><td>${phoneCell(u.phone)}</td>
      <td><span class="ad-rowb">${can(me, 'messages') ? '<button class="btn sm" data-u-go="[data-send]" title="رسالة له بالبريد أو داخل المنصة" aria-label="مراسلة">✉</button>' : ''}${isAdmin ? '<button class="btn sm" data-u-go="[data-u-edit]" title="تعديل البيانات" aria-label="تعديل البيانات">✏</button>' : ''}${isAdmin && v2 && u.id !== me.id ? '<button class="btn sm" data-u-go=".ad-perms" title="الدور والصلاحيات" aria-label="الدور والصلاحيات">🛡</button>' : ''}${canPw(u) ? '<button class="btn sm" data-u-go="[data-u-pw]" title="تغيير كلمة السر" aria-label="تغيير كلمة السر">🔑</button>' : ''}${canBlock(u) ? (u.status === 'suspended' ? `<button class="btn sm pri" data-u-status="active" data-uid="${esc(u.id)}">فك الحظر</button>` : `<button class="btn sm ad-del" data-u-status="suspended" data-uid="${esc(u.id)}">⛔ حظر</button>`) : ''}</span></td></tr>`).join('')
      || '<tr><td colspan="13" class="ad-empty">لا يوجد مستخدمون مطابقون.</td></tr>';
  }
  function csv() {
    // Leading = + - @ would be read as a formula by Excel: prefix them with an apostrophe.
    const cell = c => { let s = String(c ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const rows = [['الاسم', 'البريد', 'الجوال', 'الدولة', 'الدور', 'الحالة', 'الدروس', 'وصل إلى', 'مرات الدخول', 'آخر دخول', 'آخر ظهور', 'التسجيل', 'جاء من']]
      .concat(filtered().map(u => [u.full_name, u.email, u.phone, u.country, roleOf(u.role)[0], u.status === 'suspended' ? 'محظور' : 'نشط', prog[u.id]?.lessons ?? '', reached(prog[u.id]), u.logins ?? '', u.last_login || '', u.last_seen || '', u.created_at, u.source || '']));
    const text = '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = `powerlogic-users-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- user details drawer ----------
  // An edited lesson form asks before its changes are thrown away.
  function closeDrawer() {
    if (!drawer.hidden && drawer.querySelector('form[data-dirty]') && !confirm('لديك تعديلات لم تُحفظ. هل تريد تجاهلها؟')) return false;
    drawer.hidden = true; drawer.innerHTML = ''; return true;
  }
  // A message from the panel: in the trainee's account, by e-mail, or both (admin_send, admin-v8.sql).
  const sendForm = (attr, title, all) => `<form class="ad-box bk-form" ${attr}><h4>✉ ${esc(title)}</h4>
    <label>العنوان<input name="subject" maxlength="150" required minlength="2"></label>
    <label>الرسالة<textarea name="body" rows="5" maxlength="5000" required minlength="2"></textarea></label>
    <div class="row ad-chk"><label><input type="checkbox" name="site" checked> داخل الموقع (في «حسابي»)</label><label><input type="checkbox" name="mail" ${all ? '' : 'checked'}> بالبريد الإلكتروني</label></div>
    ${all ? '<small class="muted">البريد: حتى 100 رسالة في اليوم (حد Gmail)، والمحظورون لا تصلهم. من لا يتسع لهم اليوم يُذكر عددهم.</small>' : ''}
    <button class="btn sm pri" type="submit">إرسال</button></form>`;
  async function openBroadcast() {
    if (!closeDrawer()) return;
    drawer.hidden = false; drawer.classList.remove('wide'); drawer.dataset.id = '';
    const active = U.filter(u => (u.status || 'active') !== 'suspended').length;
    const { data: sent } = await sb.from('notices').select('subject,created_at,in_site,mailed,user_id').is('user_id', null).order('created_at', { ascending: false }).limit(10);
    drawer.innerHTML = `<div class="ad-dh"><button class="btn sm" data-close aria-label="إغلاق">✕</button><span class="ad-av big">📣</span><div><h3>رسالة لكل المتدربين</h3><p class="muted">${active} حساباً نشطاً</p></div></div>
      ${sendForm('data-send-all', 'رسالة جديدة للكل', true)}
      ${sent && sent.length ? `<div class="ad-box"><h4>🕒 أُرسل من قبل</h4><ul class="ad-mini">${sent.map(n => `<li>${esc(n.subject)}<small>${date(n.created_at)}${n.in_site ? ' · في الموقع' : ''}${n.mailed ? ` · ${n.mailed} بريد` : ''}</small></li>`).join('')}</ul></div>` : ''}`;
    drawer.querySelector('[name=subject]').focus();
  }
  function openSelected() {
    if (!closeDrawer()) return;
    const who = U.filter(u => sel.has(u.id));
    drawer.hidden = false; drawer.classList.remove('wide'); drawer.dataset.id = '';
    drawer.innerHTML = `<div class="ad-dh"><button class="btn sm" data-close aria-label="إغلاق">✕</button><span class="ad-av big">✉</span><div><h3>رسالة إلى ${who.length} ${who.length === 1 ? 'شخص' : 'أشخاص'}</h3><p class="muted">${who.slice(0, 6).map(u => esc(u.full_name || u.email)).join('، ')}${who.length > 6 ? '…' : ''}</p></div></div>
      ${sendForm('data-send-sel', 'رسالة للمحددين')}`;
    drawer.querySelector('[name=subject]').focus();
  }
  async function sendMany(f) {
    const ids = [...sel], site = f.site.checked, mail = f.mail.checked;
    if (!ids.length) return note('حدّد شخصاً واحداً على الأقل من الجدول', false);
    if (!site && !mail) return note('اختر: داخل المنصة أو بالبريد أو الاثنين', false);
    if (!confirm(`إرسال «${f.subject.value.trim()}» إلى ${ids.length} ${ids.length === 1 ? 'شخص' : 'أشخاص'}${mail ? ' بالبريد' : ''}${site && mail ? ' وداخل المنصة' : site ? ' داخل المنصة' : ''}؟`)) return;
    const b = f.querySelector('[type=submit]'); b.disabled = true; let ok = 0, mailed = 0, over = 0, fail = '';
    for (const id of ids) { // one call per person: each gets their own message in "my account" and their own e-mail
      const { data: r, error } = await sb.rpc('admin_send', { p_user: id, p_subject: f.subject.value, p_body: f.body.value, p_site: site, p_mail: mail });
      if (error) { fail = err(error); if (/not ready|not allowed|admin-v8/.test(fail)) break; continue; }
      ok++; mailed += r.mailed; over += r.over;
    }
    b.disabled = false;
    note(ok ? `✓ أُرسلت إلى ${ok} من ${ids.length}${mailed ? ` · ${mailed} بريد` : ''}${over ? ` · ${over} لم يتسع لهم حد اليوم` : ''}${fail ? ' · ' + fail : ''}` : fail, !!ok);
    if (ok) { f.reset(); sel.clear(); renderUsers(); closeDrawer(); }
  }
  async function send(f, user) {
    const site = f.site.checked, mail = f.mail.checked;
    if (!site && !mail) return note('اختر: داخل الموقع أو بالبريد أو الاثنين', false);
    const who = user ? (U.find(x => x.id === user)?.email || 'هذا المتدرب') : `كل المتدربين (${U.filter(u => (u.status || 'active') !== 'suspended').length})`;
    if (!confirm(`إرسال «${f.subject.value.trim()}» إلى ${who}${mail ? ' بالبريد' : ''}${site && mail ? ' وداخل الموقع' : site ? ' داخل الموقع' : ''}؟`)) return;
    const b = f.querySelector('[type=submit]'); b.disabled = true;
    const { data: r, error } = await sb.rpc('admin_send', { p_user: user, p_subject: f.subject.value, p_body: f.body.value, p_site: site, p_mail: mail });
    b.disabled = false;
    if (error) return note(err(error), false);
    note(`✓ أُرسلت${r.site ? ' داخل الموقع' : ''}${r.mailed ? ` · ${r.mailed} بريد` : ''}${r.over ? ` · ${r.over} لم يتسع لهم حد اليوم` : ''}`, true);
    f.reset(); if (!user) openBroadcast();
  }
  async function openUser(id, go) {
    let u = U.find(x => x.id === id);
    if (!u) { const { data } = await sb.from('profiles').select('*').eq('id', id).maybeSingle(); u = data; if (u) U.push(u); }
    if (!u) return;
    if (!closeDrawer()) return;
    drawer.hidden = false; drawer.classList.remove('wide'); drawer.dataset.id = id; drawer.innerHTML = '<p class="muted">جارٍ التحميل…</p>';
    const [{ data: acts }, { data: ud }] = await Promise.all([
      can(me, 'activity') && v2 ? sb.from('activity').select('*').eq('user_id', id).order('created_at', { ascending: false }).limit(40) : { data: [] },
      sb.from('user_data').select('data,updated_at').eq('user_id', id).maybeSingle()]);
    let done = [];
    try { done = Object.entries(JSON.parse(ud?.data?.progress?.v || '{}').l || {}); } catch {}
    const C = window.COURSES || [], title = lid => { for (const c of C) { const l = c.lessons.find(x => x.id === lid); if (l) return l.title; } return lid; };
    const self = u.id === me.id, perms = u.permissions || [];
    drawer.innerHTML = `<div class="ad-dh"><button class="btn sm" data-close aria-label="إغلاق">✕</button><span class="ad-av big">${esc((u.full_name || u.email || '?')[0])}</span>
        <div><h3>${esc(u.full_name || '—')}</h3><a dir="ltr" target="_blank" rel="noopener" href="${esc(gmail(u.email))}">${esc(u.email)}</a></div></div>
      <dl class="ad-dl"><dt>الجوال</dt><dd>${phoneCell(u.phone)}</dd><dt>الدولة</dt><dd>${esc(u.country || '—')}</dd>
        <dt>التسجيل</dt><dd>${date(u.created_at)}</dd><dt>جاء من</dt><dd>${esc(u.source || '—')}</dd><dt>آخر دخول</dt><dd>${date(u.last_login)}</dd><dt>آخر ظهور</dt><dd>${ago(u.last_seen)}${online(u) ? ' 🟢' : ''}</dd>
        <dt>مرات الدخول</dt><dd>${u.logins ?? '—'}</dd><dt>الدروس المكتملة</dt><dd>${done.length}</dd><dt>وصل إلى</dt><dd>${esc(reached(prog[u.id]) || '—')}${prog[u.id]?.last_id ? `<small class="muted"> ${esc(lessonAt(prog[u.id].last_id).course)}${prog[u.id].last_at ? ' · ' + ago(prog[u.id].last_at) : ''}</small>` : ''}</dd><dt>الحالة</dt><dd>${u.status === 'suspended' ? '⛔ محظور' : '✓ نشط'}</dd></dl>
      <div class="ad-box"><h4>🛡 الدور والصلاحيات</h4>
        <label>الدور <select data-u-role ${!isAdmin || self ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, [t]]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="ad-perms">${PERMS.map(([p, t]) => { const byRole = u.role === 'admin' || roleOf(u.role)[1].split(' ').includes(p);
          return `<label class="${byRole ? 'by-role' : ''}"><input type="checkbox" data-u-perm="${p}" ${byRole || perms.includes(p) ? 'checked' : ''} ${!isAdmin || byRole || self || !v2 ? 'disabled' : ''}> ${t}${byRole ? ' <small>(من الدور)</small>' : ''}</label>`; }).join('')}</div>
        ${isAdmin ? (self ? '<p class="muted">لا يمكنك تغيير دورك أو صلاحياتك بنفسك.</p>' : '') : '<p class="muted">تغيير الأدوار والصلاحيات للمدير فقط.</p>'}</div>
      ${isAdmin ? `<form class="ad-box bk-form" data-u-edit><h4>✏ تعديل البيانات</h4>
        <label>الاسم<input name="full_name" maxlength="80" value="${esc(u.full_name || '')}"></label>
        <label>الجوال<input name="phone" maxlength="30" dir="ltr" value="${esc(u.phone || '')}"></label>
        <label>الدولة<input name="country" maxlength="60" value="${esc(u.country || '')}"></label>
        <button class="btn sm pri" type="submit">💾 حفظ البيانات</button></form>` : ''}
      ${canPw(u) ? `<form class="ad-box bk-form" data-u-pw><h4>🔑 ${self ? 'تغيير كلمة السر الخاصة بك' : 'تعيين كلمة سر جديدة'}</h4>
        <label>كلمة المرور (8 أحرف على الأقل)<input name="pw" type="text" autocomplete="off" spellcheck="false" minlength="8" maxlength="72" required dir="ltr"></label>
        <small class="muted">${self ? 'استخدمها في المرة القادمة التي تسجّل فيها الدخول.' : 'يُسجَّل خروج المستخدم من أجهزته، ويُكتب الإجراء في سجل التدقيق. أرسل له الكلمة الجديدة بنفسك.'}</small>
        <button class="btn sm pri" type="submit">تغيير كلمة المرور</button></form>` : ''}
      ${can(me, 'messages') ? sendForm('data-send', 'رسالة إلى ' + (u.full_name || u.email)) : ''}
      <div class="ad-box"><h4>⚙ إجراءات</h4><div class="bk-acts">
        ${canBlock(u) ? (u.status === 'suspended' ? '<button class="btn sm pri" data-u-status="active">✓ فك الحظر</button>' : '<button class="btn sm ad-del" data-u-status="suspended">⛔ حظر المستخدم</button>') : ''}
        <button class="btn sm" data-u-reset>✉ إرسال رابط تغيير كلمة المرور</button><a class="btn sm" target="_blank" rel="noopener" href="${esc(gmail(u.email))}">📧 مراسلة</a>${isAdmin && !self ? '<button class="btn sm ad-del" data-u-delete>🗑 حذف الحساب نهائياً</button>' : ''}</div></div>
      <div class="ad-box"><h4>📚 الدروس المكتملة (${done.length})</h4>${done.length ? `<ul class="ad-mini">${done.sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 30).map(([lid, r]) => `<li>${esc(title(lid))}<small>${esc(r.score ?? '')}${r.at ? ' · ' + ago(r.at) : ''}</small></li>`).join('')}</ul>` : '<p class="muted">لم يكمل دروساً بعد.</p>'}</div>
      ${acts && acts.length ? `<div class="ad-box"><h4>🕒 النشاط</h4><ul class="ad-mini">${acts.map(a => `<li>${ev(a.event)[0]} ${ev(a.event)[1]}${a.path ? ` <code dir="ltr">${esc(a.path)}</code>` : ''}<small>${date(a.created_at)}${a.device ? ' · ' + esc(a.device) : ''}</small></li>`).join('')}</ul></div>` : ''}`;
    const f = go && drawer.querySelector(go); if (f) { f.scrollIntoView({ block: 'center' }); (f.querySelector('input:not(:disabled)') || f).focus({ preventScroll: true }); }
  }
  async function updateUser(id, patch, ok) {
    const { error } = await sb.from('profiles').update(patch).eq('id', id);
    note(error ? err(error) : ok, !error);
    if (!error) { const u = U.find(x => x.id === id); if (u) Object.assign(u, patch); renderUsers(); }
    openUser(id);
  }

  // ---------- activity ----------
  let actFilter = 'login';
  async function act() {
    if (!v2) { pane.innerHTML = setupNote(); return; }
    let q = sb.from('activity').select('*').order('created_at', { ascending: false }).limit(300);
    if (actFilter !== 'all') q = q.eq('event', actFilter);
    const { data, error } = await q;
    if (error) { pane.innerHTML = setupNote() + `<p class="bk-msg bad">${esc(msg(error))}</p>`; return; }
    await namesFor(data.map(r => r.user_id));
    pane.innerHTML = `<div class="ad-bar"><div class="tabs">${[['login', '🔑 الدخول'], ['signup', '🆕 التسجيلات'], ['visit', '👁 الزيارات'], ['all', 'الكل']].map(([k, t]) => `<button data-af="${k}" class="${k === actFilter ? 'on' : ''}">${t}</button>`).join('')}</div><small class="muted">آخر ${data.length} حدث</small></div>
      <div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>الحدث</th><th>المستخدم</th><th>الوقت</th><th>الجهاز</th><th>الصفحة</th></tr></thead><tbody>
      ${data.map(r => `<tr data-user="${esc(r.user_id)}"><td>${ev(r.event)[0]} ${ev(r.event)[1]}</td><td>${who(r.user_id)}</td><td title="${date(r.created_at)}">${ago(r.created_at)}</td><td>${esc(r.device || '—')}</td><td dir="ltr">${esc(r.path || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="ad-empty">لا أحداث بعد.</td></tr>'}
      </tbody></table></div>`;
  }

  // ---------- roles & permissions ----------
  async function roles() {
    if (!U.length) await loadUsers();
    const staff = U.filter(u => u.role !== 'student' || (u.permissions || []).length);
    const grant = isAdmin && v2 ? `<form class="card bk-form" data-grant><h3>➕ إضافة صلاحيات لشخص</h3>
        <div class="bk-row"><label>الشخص (اكتب اسمه أو بريده)<input name="who" list="ad-people" autocomplete="off" required placeholder="name@example.com"></label>
        <label>الدور<select name="role">${Object.entries(ROLES).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select></label></div>
        <datalist id="ad-people">${U.filter(u => u.id !== me.id).map(u => `<option value="${esc(u.email)}">${esc(u.full_name || '')}</option>`).join('')}</datalist>
        <div class="ad-perms">${PERMS.map(([p, t]) => `<label><input type="checkbox" name="perm" value="${p}"> ${t}</label>`).join('')}</div>
        <div class="bk-acts"><button class="btn pri" type="submit">💾 حفظ الصلاحيات</button></div>
        <small class="muted">يجب أن يكون للشخص حساب في الموقع أولاً. «مدير» يملك كل الصلاحيات.</small></form>` : '';
    pane.innerHTML = `${grant}<div class="card"><h3>🛡 ماذا يستطيع كل دور؟</h3><div class="ad-table-wrap"><table class="ad-table ad-matrix"><thead><tr><th>الصلاحية</th>${Object.values(ROLES).map(([t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
      ${PERMS.map(([p, t]) => `<tr><td>${t}</td>${Object.keys(ROLES).map(r => `<td>${can({ role: r, permissions: [], status: 'active' }, p) ? '✅' : '—'}</td>`).join('')}</tr>`).join('')}
      <tr><td>تغيير الأدوار والصلاحيات وسجل التدقيق</td><td>—</td><td>—</td><td>—</td><td>✅</td></tr></tbody></table></div>
      <p class="muted">${isAdmin ? 'لإعطاء صلاحية لشخص استخدم النموذج أعلى الصفحة، أو زر 🛡 في تبويب «المستخدمون».' : 'تغيير الأدوار والصلاحيات للمدير فقط.'}</p></div>
      <div class="card"><h3>👔 فريق الإدارة (${staff.length})</h3>${staff.length ? `<ul class="ad-feed">${staff.map(u => `<li data-user="${esc(u.id)}"><span class="ad-role r-${esc(u.role)}">${roleOf(u.role)[0]}</span>${who(u.id)}${(u.permissions || []).length ? `<small>+ ${u.permissions.map(p => (PERMS.find(x => x[0] === p) || [, p])[1]).join('، ')}</small>` : ''}${grant && u.id !== me.id ? `<span class="ad-rowb"><button type="button" class="btn sm" data-g-edit>✏ تعديل</button><button type="button" class="btn sm ad-del" data-g-revoke>سحب الصلاحيات</button></span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">لا يوجد أعضاء غيرك بعد.</p>'}</div>`;
  }

  // The form shows what the chosen person has now; permissions that come with the role are ticked and locked.
  function fillGrant(f, u) {
    const own = u ? u.permissions || [] : [...f.querySelectorAll('[name=perm]:not(:disabled):checked')].map(c => c.value);
    if (u) { f.who.value = u.email; f.role.value = u.role; }
    const R = roleOf(f.role.value)[1].split(' ');
    f.querySelectorAll('[name=perm]').forEach(c => { c.disabled = f.role.value === 'admin' || R.includes(c.value); c.checked = c.disabled || own.includes(c.value); });
  }
  const personOf = v => { v = v.trim().toLowerCase(); const hit = U.filter(u => u.email.toLowerCase() === v || (u.full_name || '').trim().toLowerCase() === v); return hit.length === 1 ? hit[0] : null; };
  async function setGrant(u, role, permissions, ok) {
    const { error } = await sb.from('profiles').update({ role, permissions }).eq('id', u.id);
    note(error ? err(error) : ok, !error);
    if (!error) { Object.assign(u, { role, permissions }); await roles(); }
  }

  // ---------- audit ----------
  async function audit() {
    if (!v2) { pane.innerHTML = setupNote(); return; }
    const { data, error } = await sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) { pane.innerHTML = setupNote() + `<p class="bk-msg bad">${esc(msg(error))}</p>`; return; }
    await namesFor(data.flatMap(r => [r.actor, r.target]));
    const pn = p => (PERMS.find(x => x[0] === p) || [, p])[1];
    const OP = { add: 'أضاف أو عدّل', edit: 'عدّل', delete: 'حذف', reset: 'أعاد إلى الأصل' };
    const what = r => r.action === 'delete_user' ? '🗑 حذف حساباً نهائياً' : r.action === 'password' ? '🔑 غيّر كلمة المرور' : r.action === 'content' ? `${OP[r.detail.op] || 'عدّل'} ${r.detail.id === '_all' ? 'ترتيب الأقسام' : `${r.detail.kind === 'course' ? 'القسم' : 'الدرس'}: ${r.detail.title || r.detail.id}`}` : r.action === 'role' ? `غيّر الدور من «${roleOf(r.detail.from)[0]}» إلى «${roleOf(r.detail.to)[0]}»` : r.action === 'status' ? (r.detail.to === 'suspended' ? '⛔ حظر الحساب' : '✓ فك الحظر')
      : `عدّل الصلاحيات الإضافية: ${(r.detail.to || []).map(pn).join('، ') || 'بدون'}`;
    pane.innerHTML = `<div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>الوقت</th><th>بواسطة</th><th>المستخدم</th><th>الإجراء</th></tr></thead><tbody>
      ${data.map(r => `<tr data-user="${esc(r.target || '')}"><td>${date(r.created_at)}</td><td>${who(r.actor, 'النظام')}</td><td class="ad-link">${who(r.target)}</td><td>${esc(what(r))}</td></tr>`).join('') || '<tr><td colspan="4" class="ad-empty">لا توجد إجراءات بعد.</td></tr>'}</tbody></table></div>`;
  }

  // ---------- courses and lessons ----------
  // The built-in lessons live in the site files; changes are saved in site_content and laid over them (js/content.js).
  const BASE = window.COURSES || [];
  let rows = [], CT = [];
  const rowOf = (kind, id) => rows.find(r => r.kind === kind && r.id === id);
  const lessonOf = id => { for (const c of CT) { const l = c.lessons.find(x => x.id === id); if (l) return { c, l }; } return {}; };
  async function loadContent() {
    const { data, error } = await sb.from('site_content').select('kind,id,data');
    if (error) throw error;
    rows = data || []; if (!/\/tests\//.test(location.pathname)) try { localStorage.setItem('site-content', JSON.stringify(rows)); } catch {} // this browser sees the change at once
    CT = Content.merge(BASE, rows, { admin: true });
  }
  // list: [[kind, id, changed fields], …]; the fields already stored are kept.
  async function saveContent(list, ok) {
    const { error } = await sb.from('site_content').upsert(list.map(([kind, id, patch]) => ({ kind, id, data: { ...(rowOf(kind, id) || {}).data, ...patch }, updated_at: new Date().toISOString() })));
    note(error ? err(error) : ok, !error);
    if (!error) await content();
    return !error;
  }
  async function content() {
    const open = new Set([...pane.querySelectorAll('details.ct-course[open]')].map(d => d.dataset.id));
    try { await loadContent(); } catch (e) { pane.innerHTML = `<div class="card ad-setup">⚙ ${esc(err(e))}</div>`; return; }
    const live = x => !x.deleted, b = (a, id, t, label, cls = '') => `<button class="btn sm ${cls}" data-ct="${a}" data-id="${esc(id)}" title="${label}" aria-label="${label}">${t}</button>`;
    const gone = [...CT.filter(c => c.deleted).map(c => ['course', c.id, `${c.icon} ${c.title}`, 'قسم']), ...CT.flatMap(c => c.lessons.filter(l => l.deleted).map(l => ['lesson', l.id, l.title, 'درس من ' + c.title]))];
    pane.innerHTML = `<div class="ad-bar"><button class="btn pri" data-ct="new-course">＋ قسم جديد</button><small class="muted">${CT.filter(live).length} أقسام · ${CT.filter(live).flatMap(c => c.lessons).filter(live).length} درساً. التعديل يظهر للزوار فور الحفظ، والمحذوف يمكن استعادته من آخر الصفحة.</small></div>
      ${CT.filter(live).map(c => { const ls = c.lessons.filter(live); return `<details class="card ct-course" data-id="${esc(c.id)}" ${open.has(c.id) ? 'open' : ''}>
        <summary><b>${esc(c.icon)} ${esc(c.title)}</b> <small class="muted">${ls.length} درس${ls.length ? '' : ' · لا يظهر للزوار حتى تضيف درساً'}</small></summary>
        <div class="bk-acts">${b('new-lesson', c.id, '＋ درس جديد', 'إضافة درس', 'pri')}${b('edit-course', c.id, '✏ تعديل القسم', 'تعديل القسم')}${b('up-course', c.id, '↑', 'تقديم القسم')}${b('down-course', c.id, '↓', 'تأخير القسم')}${b('del-course', c.id, '🗑 حذف القسم', 'حذف القسم', 'ad-del')}</div>
        <ul class="ct-list">${ls.map((l, i) => `${l.section && l.section !== (ls[i - 1] || {}).section ? `<li class="ct-sec"><b>${esc(l.section)}</b><span data-sec="${esc(l.section)}">${b('ren-sec', c.id, '✏', 'تغيير اسم المجموعة')}${b('del-sec', c.id, '🗑', 'حذف دروس المجموعة', 'ad-del')}</span></li>` : ''}
          <li><span>${esc(l.title || '—')}${rowOf('lesson', l.id) ? ` <small class="ad-pill">${l.custom ? 'مضاف' : 'معدّل'}</small>` : ''}</span><span>${b('up-lesson', l.id, '↑', 'تقديم الدرس')}${b('down-lesson', l.id, '↓', 'تأخير الدرس')}
            <a class="btn sm" href="lesson.html?id=${esc(l.id)}" target="_blank" rel="noopener" title="عرض الدرس" aria-label="عرض الدرس">👁</a>${b('edit-lesson', l.id, '✏ تعديل', 'تعديل الدرس')}${b('del-lesson', l.id, '🗑', 'حذف الدرس', 'ad-del')}</span></li>`).join('')}</ul></details>`; }).join('')}
      ${gone.length ? `<div class="card"><h3>🗑 المحذوفات (${gone.length})</h3><ul class="ct-list">${gone.map(([k, id, t, w]) => `<li><span>${esc(t)} <small class="muted">${esc(w)}</small></span>${b('restore-' + k, id, '↺ استعادة', 'استعادة')}</li>`).join('')}</ul></div>` : ''}`;
  }
  const move = (list, id, d) => { // swaps with the previous / next visible item and returns the new order of ids
    const ids = list.map(x => x.id), vis = list.filter(x => !x.deleted).map(x => x.id), other = vis[vis.indexOf(id) + d];
    if (!other) return null;
    const a = ids.indexOf(id), z = ids.indexOf(other); [ids[a], ids[z]] = [ids[z], ids[a]]; return ids;
  };
  async function contentAction(el) {
    const a = el.dataset.ct, id = el.dataset.id, c = CT.find(x => x.id === id);
    if (a === 'new-course' || a === 'edit-course') return courseForm(a === 'edit-course' ? c : null);
    if (a === 'new-lesson') return lessonForm(null, c);
    if (a === 'edit-lesson') { const x = lessonOf(id); return lessonForm(x.l, x.c); }
    if (a === 'up-course' || a === 'down-course') { const o = move(CT, id, a[0] === 'u' ? -1 : 1); return o && saveContent([['course', '_all', { order: o }]], '✓ تم تغيير الترتيب'); }
    if (a === 'up-lesson' || a === 'down-lesson') { const x = lessonOf(id), o = move(x.c.lessons, id, a[0] === 'u' ? -1 : 1); return o && saveContent([['course', x.c.id, { order: o }]], '✓ تم تغيير الترتيب'); }
    if (a === 'del-course') return confirm(`حذف القسم «${c.title}» وإخفاء دروسه عن الزوار؟ يمكنك استعادته لاحقاً.`) && saveContent([['course', id, { deleted: true }]], '✓ حُذف القسم');
    if (a === 'del-lesson') return confirm(`حذف الدرس «${lessonOf(id).l.title}»؟ يمكنك استعادته لاحقاً.`) && saveContent([['lesson', id, { deleted: true }]], '✓ حُذف الدرس');
    if (a === 'restore-course' || a === 'restore-lesson') return saveContent([[a.slice(8), id, { deleted: false }]], '✓ تمت الاستعادة');
    if (a === 'ren-sec' || a === 'del-sec') {
      const sec = el.closest('[data-sec]').dataset.sec, ls = c.lessons.filter(l => l.section === sec && !l.deleted);
      if (a === 'del-sec') return confirm(`حذف ${ls.length} درس من «${sec}»؟ يمكنك استعادتها لاحقاً.`) && saveContent(ls.map(l => ['lesson', l.id, { deleted: true }]), '✓ حُذفت دروس المجموعة');
      const name = (prompt('الاسم الجديد للمجموعة:', sec) || '').trim().slice(0, 120);
      return name && name !== sec && saveContent(ls.map(l => ['lesson', l.id, { section: name }]), '✓ تم تغيير الاسم');
    }
    if (a === 'reset') { // built-in item: drop the stored changes
      const kind = drawer.querySelector('form').dataset.ctForm;
      if (!confirm('إلغاء كل التعديلات والرجوع إلى النسخة الأصلية؟')) return;
      const { error } = await sb.from('site_content').delete().eq('kind', kind).eq('id', id);
      note(error ? err(error) : '✓ رجعت النسخة الأصلية', !error); if (!error) { drawer.hidden = true; drawer.innerHTML = ''; content(); } return;
    }
    const f = drawer.querySelector('[data-ct-form]'); if (!f) return;
    f.dataset.dirty = '1';
    if (a === 'add-q') return f.querySelector('.ct-qs').insertAdjacentHTML('beforeend', quizBox({ q: '', a: [], c: 0, why: '' }));
    if (a === 'del-q') return el.closest('.ct-q').remove();
    if (a.startsWith('fmt-')) {
      f.querySelector('.ct-edit').focus();
      const [cmd, val] = { b: ['bold'], h: ['formatBlock', 'h3'], p: ['formatBlock', 'p'], ul: ['insertUnorderedList'], ol: ['insertOrderedList'], img: ['insertImage'] }[a.slice(4)];
      const v = cmd === 'insertImage' ? (prompt('رابط الصورة (يبدأ بـ https://):') || '').trim() : val;
      if (cmd === 'insertImage' && !/^https:\/\//i.test(v)) return v && note('رابط الصورة يجب أن يبدأ بـ https://', false);
      document.execCommand(cmd, false, v);
    }
  }
  function openForm(html) { if (!closeDrawer()) return false; drawer.dataset.id = ''; drawer.classList.add('wide'); drawer.hidden = false; drawer.innerHTML = html; drawer.scrollTop = 0; return true; }
  const formHead = t => `<div class="ad-dh"><button class="btn sm" type="button" data-close aria-label="إغلاق">✕</button><h3>${t}</h3></div>`;
  const formEnd = (kind, x) => `<div class="bk-acts"><button class="btn pri" type="submit">💾 حفظ ونشر للزوار</button>${x && !x.custom && rowOf(kind, x.id) ? `<button class="btn" type="button" data-ct="reset" data-id="${esc(x.id)}">↺ الرجوع للأصل</button>` : ''}</div>`;
  function courseForm(c) {
    openForm(`${formHead(c ? '✏ تعديل القسم' : '＋ قسم جديد')}<form class="bk-form" data-ct-form="course" data-id="${esc(c ? c.id : '')}">
      <label>اسم القسم<input name="title" maxlength="120" required value="${esc(c ? c.title : '')}"></label>
      <label>الوصف<textarea name="desc" maxlength="600">${esc(c ? c.desc : '')}</textarea></label>
      <div class="bk-row"><label>الأيقونة<input name="icon" maxlength="8" value="${esc(c ? c.icon : '📘')}"></label><label>اللون<input name="color" type="color" value="${esc(c ? c.color : '#045BCC')}"></label></div>${formEnd('course', c)}</form>`);
  }
  let qn = 0;
  const quizBox = q => { const n = 'ok' + qn++; return `<fieldset class="ad-box ct-q"><label>السؤال<input class="q" value="${esc(q.q)}"></label>
    ${[0, 1, 2, 3].map(i => `<div class="ct-a"><input type="radio" name="${n}" value="${i}" ${+q.c === i ? 'checked' : ''} aria-label="الإجابة ${i + 1} هي الصحيحة"><input class="a" aria-label="الإجابة ${i + 1}" placeholder="الإجابة ${i + 1}${i > 1 ? ' (اختياري)' : ''}" value="${esc((q.a || [])[i] || '')}"></div>`).join('')}
    <label>لماذا هي الصحيحة؟<input class="why" value="${esc(q.why || '')}"></label><button class="btn sm ad-del" type="button" data-ct="del-q">🗑 حذف السؤال</button></fieldset>`; };
  let was = {}; // the lesson's values when the form opened: only changed fields are stored
  const readLesson = f => ({ title: f.title.value.trim(), course: f.course.value, section: f.section.value.trim(), explain: Content.sanitize(f.querySelector('.ct-edit').innerHTML),
    example: f.url.value.trim() ? { url: f.url.value.trim(), task: f.task.value.trim() } : null,
    quiz: [...f.querySelectorAll('.ct-q')].map(b => { const all = [...b.querySelectorAll('.a')].map(x => x.value.trim()), pick = +(b.querySelector('input[type=radio]:checked') || { value: -1 }).value;
      return { q: b.querySelector('.q').value.trim(), a: all.filter(Boolean), c: all[pick] ? all.slice(0, pick).filter(Boolean).length : -1, why: b.querySelector('.why').value.trim() }; }) });
  function lessonForm(l, c) {
    const ex = (l && l.example) || { url: '', task: '' }, quiz = l && Array.isArray(l.quiz) && l.quiz.length ? l.quiz : [{ q: '', a: [], c: 0, why: '' }];
    if (!openForm(`${formHead(l ? '✏ تعديل الدرس' : '＋ درس جديد')}<form class="bk-form" data-ct-form="lesson" data-id="${esc(l ? l.id : '')}">
      <label>عنوان الدرس<input name="title" maxlength="160" required value="${esc(l ? l.title : '')}"></label>
      <div class="bk-row"><label>القسم<select name="course">${CT.filter(x => !x.deleted || x === c).map(x => `<option value="${esc(x.id)}" ${x === c ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>
        <label>المجموعة داخل القسم (اختياري)<input name="section" maxlength="120" list="ct-secs" value="${esc((l && l.section) || '')}"></label></div>
      <datalist id="ct-secs">${[...new Set(c.lessons.map(x => x.section).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <div><b>الشرح</b><div class="ct-tools">${[['b', '<b>غامق</b>'], ['h', 'عنوان'], ['p', 'فقرة'], ['ul', '• قائمة'], ['ol', '1. قائمة'], ['img', '🖼 صورة']].map(([k, t]) => `<button class="btn sm" type="button" data-ct="fmt-${k}">${t}</button>`).join('')}</div>
        <div class="ct-edit card prose" contenteditable="true" role="textbox" aria-multiline="true" aria-label="شرح الدرس">${Content.sanitize(l ? l.explain : '')}</div></div>
      <label>رابط المثال التفاعلي من الموقع (اختياري)<input name="url" maxlength="400" dir="ltr" placeholder="builder.html" value="${esc(ex.url)}"></label>
      <label>المطلوب في المثال<textarea name="task" maxlength="1500">${esc(ex.task)}</textarea></label>
      <div><b>اختبار الفهم</b> <small class="muted">حدد الدائرة بجانب الإجابة الصحيحة.</small><div class="ct-qs">${quiz.map(quizBox).join('')}</div><button class="btn sm" type="button" data-ct="add-q">＋ سؤال</button></div>${formEnd('lesson', l)}</form>`)) return;
    was = l ? readLesson(drawer.querySelector('form')) : {};
  }
  async function saveForm(f) {
    const kind = f.dataset.ctForm, isNew = !f.dataset.id, id = f.dataset.id || 'x' + Date.now().toString(36);
    let v;
    if (kind === 'course') { v = { title: f.title.value.trim(), desc: f.desc.value.trim(), icon: f.icon.value.trim() || '📘', color: f.color.value }; }
    else {
      v = readLesson(f);
      if (!v.explain.replace(/<(?!img)[^>]*>|&nbsp;|\s/g, '')) return note('اكتب شرح الدرس', false);
      if (v.example && !/^[a-z0-9-]+\.html([?#]|$)/i.test(v.example.url)) return note('رابط المثال يجب أن يكون صفحة من الموقع مثل builder.html', false);
      if (!v.quiz.length || v.quiz.some(q => !q.q || q.a.length < 2 || q.c < 0)) return note('كل درس يحتاج سؤالاً واحداً على الأقل، ولكل سؤال إجابتان وإجابة صحيحة محددة', false);
      for (const k in v) if (JSON.stringify(v[k]) === JSON.stringify(was[k])) delete v[k];
      if (!Object.keys(v).length) { delete f.dataset.dirty; closeDrawer(); return note('لا توجد تغييرات'); }
    }
    if (v.title === '') return note('اكتب العنوان', false);
    const btn = f.querySelector('[type=submit]'); btn.disabled = true;
    if (await saveContent([[kind, id, v]], isNew ? '✓ تمت الإضافة' : '✓ تم الحفظ')) { delete f.dataset.dirty; closeDrawer(); } else btn.disabled = false;
  }

  // ---------- messages ----------
  // Opens the answer in Gmail (a mailto: link opens whatever mail program Windows has, often one never set up).
  const gmail = (to, su = '', body = '') => 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(body);
  const ST = { new: 'جديدة', read: 'مقروءة', done: 'تم الرد' };
  let filter = 'new';
  async function msgs() {
    let q = sb.from('messages').select('*').order('created_at', { ascending: false }).limit(200);
    if (filter !== 'all') q = q.eq('status', filter);
    const { data, error } = await q;
    pane.innerHTML = `<div class="ad-bar"><div class="tabs">${[['new', 'جديدة'], ['read', 'مقروءة'], ['done', 'تم الرد'], ['all', 'الكل']].map(([k, t]) =>
      `<button data-f="${k}" class="${k === filter ? 'on' : ''}">${t}</button>`).join('')}</div>${'Notification' in window && Notification.permission === 'default' ? '<button type="button" class="btn sm" data-notify>🔔 فعّل إشعار الرسائل الجديدة</button>' : 'Notification' in window && Notification.permission === 'granted' ? '<small class="muted">🔔 الإشعارات مفعّلة ما دام الموقع مفتوحاً</small>' : ''}</div>
      ${error ? `<p class="bk-msg bad">${esc(msg(error))}</p>` : !data.length ? '<p class="muted ad-empty">لا توجد رسائل هنا.</p>' : `<div class="ad-list">${data.map(r => `
      <article class="card ad-msg st-${esc(r.status)}" data-id="${r.id}">
        <header><b>${esc(r.name)}</b> <a dir="ltr" target="_blank" rel="noopener" href="${esc(gmail(r.email))}">${esc(r.email)}</a><span class="ad-pill">${ST[r.status] || ''}</span><small>${date(r.created_at)}</small></header>
        <h4>${esc(r.subject)}</h4><p>${esc(r.body)}</p>
        ${r.reply ? `<div class="ad-reply"><b>ردّك</b> <small>${date(r.replied_at)}${{ sending: ' · ⏳ جارٍ إرسال البريد', sent: ' · ✅ وصل إلى خدمة البريد', failed: ' · ❌ فشل إرسال البريد، استخدم «رد من Gmail»' }[r.mail_status] || ''}${r.user_id && r.reply_seen ? ' · ✓ قرأه في حسابه' : ''}</small><p>${esc(r.reply)}</p></div>` : ''}
        <form class="bk-form" data-m-reply><textarea name="text" rows="3" maxlength="3000" aria-label="نص الرد" placeholder="اكتب ردك هنا…"></textarea></form>
        <div class="bk-acts">
          <button type="button" class="btn sm pri" data-m-send>↩ إرسال الرد إلى بريده</button><button type="button" class="btn sm" data-m-gmail data-to="${esc(r.email)}" data-su="${esc('رد: ' + r.subject)}" data-hi="${esc('مرحباً ' + r.name + '،')}">✉ رد من Gmail</button>
          ${r.status !== 'read' ? '<button class="btn sm" data-s="read">مقروءة</button>' : ''}${r.status !== 'done' ? '<button class="btn sm" data-s="done">✓ تم الرد</button>' : ''}
          <button class="btn sm ad-del" data-del>🗑 حذف</button></div></article>`).join('')}</div>`}`;
  }

  // ---------- settings ----------
  async function settings() {
    const { data } = await sb.from('site_settings').select('*');
    const get = k => ((data || []).find(r => r.key === k) || {}).value || {};
    const a = get('announcement'), c = get('contact');
    pane.innerHTML = `<div class="grid g2">
      <form class="card bk-form" data-k="announcement"><h3>📢 شريط الإعلان أعلى كل الصفحات</h3>
        <label class="bk-check"><input type="checkbox" name="on" ${a.on ? 'checked' : ''}> إظهار الشريط</label>
        <label>النص<input name="text" maxlength="200" value="${esc(a.text || '')}" placeholder="مثال: دورة PLC جديدة تبدأ الأسبوع القادم"></label>
        <label>الرابط (اختياري)<input name="link" maxlength="200" dir="ltr" value="${esc(a.link || '')}" placeholder="courses.html"></label>
        <label>النوع<select name="kind">${[['info', 'معلومة'], ['ok', 'خبر سار'], ['warn', 'تنبيه']].map(([k, t]) => `<option value="${k}" ${a.kind === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <button class="btn pri" type="submit">حفظ الإعلان</button></form>
      <form class="card bk-form" data-k="contact"><h3>📇 بيانات صفحة تواصل معنا</h3>
        <label>البريد<input name="email" type="email" dir="ltr" maxlength="120" value="${esc(c.email || '')}"></label>
        <label>الهاتف<input name="phone" dir="ltr" maxlength="30" value="${esc(c.phone || '')}"></label>
        <label>واتساب (بالرمز الدولي)<input name="whatsapp" dir="ltr" maxlength="30" value="${esc(c.whatsapp || '')}" placeholder="+9665…"></label>
        <label>الموقع<input name="location" maxlength="100" value="${esc(c.location || '')}"></label>
        <label>أوقات الرد<input name="hours" maxlength="100" value="${esc(c.hours || '')}" placeholder="الأحد إلى الخميس، 9 ص إلى 5 م"></label>
        <button class="btn pri" type="submit">حفظ البيانات</button></form></div>`;
    pane.querySelectorAll('form[data-k]').forEach(f => (f.onsubmit = async e => {
      e.preventDefault();
      const v = {}; [...f.elements].forEach(x => x.name && (v[x.name] = x.type === 'checkbox' ? x.checked : x.value.trim()));
      if (v.link && !/^(https:\/\/|[a-z0-9-]+\.html)/i.test(v.link)) return note('الرابط يجب أن يبدأ بـ https:// أو يكون صفحة من الموقع', false);
      const { error } = await sb.from('site_settings').update({ value: v, updated_at: new Date().toISOString() }).eq('key', f.dataset.k);
      note(error ? msg(error) : '✓ تم الحفظ', !error);
      if (!error && f.dataset.k === 'announcement') sessionStorage.removeItem('site-ann');
    }));
  }

  // ---------- visitors (anonymous counter) and e-mail invitations: supabase/admin-v7.sql ----------
  const v7Note = () => `<div class="card ad-setup">⚙ <b>لتفعيل عدّاد الزوار والدعوات:</b> افتح Supabase ← SQL Editor، والصق محتوى الملف <code>supabase/admin-v7.sql</code> ثم Run.</div>`;
  const bars = (list, empty) => (list || []).length ? `<ul class="ad-bars">${list.map(c => `<li><span>${esc(c.name || '—')}</span><i style="--w:${(100 * c.n) / list[0].n}%"></i><b>${c.n}</b></li>`).join('')}</ul>` : `<p class="muted">${empty}</p>`;
  function vChart(days) {
    if (!days.length) return '<p class="muted">لا بيانات بعد.</p>';
    const W = 760, H = 220, P = 30, max = Math.max(1, ...days.map(d => d.views)), bw = (W - P * 2) / days.length;
    const y = v => H - P - (v / max) * (H - P * 2), x = i => P + i * bw;
    const bars = days.map((d, i) => `<rect x="${x(i) + bw * 0.2}" y="${y(d.visitors)}" width="${bw * 0.6}" height="${H - P - y(d.visitors)}" rx="3" class="c-bar"><title>${d.day}: ${d.visitors} زائر</title></rect>`).join('');
    const line = days.map((d, i) => `${i ? 'L' : 'M'}${x(i) + bw / 2},${y(d.views)}`).join(' ');
    const dots = days.map((d, i) => `<circle cx="${x(i) + bw / 2}" cy="${y(d.views)}" r="3" class="c-dot"><title>${d.day}: ${d.views} صفحة</title></circle>`).join('');
    const ticks = [0, 0.5, 1].map(k => `<line x1="${P}" x2="${W - P}" y1="${y(max * k)}" y2="${y(max * k)}" class="c-grid"/><text x="${P - 6}" y="${y(max * k) + 4}" class="c-t" text-anchor="end">${Math.round(max * k)}</text>`).join('');
    const labels = days.map((d, i) => (i % 5 === 0 || i === days.length - 1 ? `<text x="${x(i) + bw / 2}" y="${H - 8}" class="c-t" text-anchor="middle">${String(d.day).slice(5)}</text>` : '')).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="ad-chart" direction="ltr">${ticks}${bars}<path d="${line}" class="c-line"/>${dots}${labels}</svg>
      <div class="ad-legend"><span><i class="lg-bar"></i>زوار</span><span><i class="lg-line"></i>صفحات مفتوحة</span></div>`;
  }
  // Referring hosts in plain names (same groups as private.source_name in admin-v8.sql), counts merged per name.
  const srcName = h => { const v = String(h || '').toLowerCase().trim();
    return !v || v === 'direct' || /powerlogic|vercel\.app|github\.io/.test(v) ? 'مباشر' : /facebook|fb\.|^fb$/.test(v) ? 'فيسبوك' : /linkedin|lnkd/.test(v) ? 'لينكدإن'
      : /instagram|^ig$/.test(v) ? 'إنستجرام' : /tiktok/.test(v) ? 'تيك توك' : /t\.co|twitter|x\.com|^x$/.test(v) ? 'إكس' : /whatsapp|wa\.me/.test(v) ? 'واتساب'
      : /t\.me|telegram/.test(v) ? 'تيليجرام' : /youtube|youtu\.be/.test(v) ? 'يوتيوب' : /google/.test(v) ? 'جوجل' : /bing|duckduckgo|yahoo/.test(v) ? 'محركات بحث أخرى'
      : /invite|mail/.test(v) ? 'دعوة بالبريد' : v; };
  const mergeSrc = list => Object.entries((list || []).reduce((a, c) => { const k = srcName(c.name); a[k] = (a[k] || 0) + c.n; return a; }, {})).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
  // The visitors who signed up: their names and where each came from (people who only browse stay anonymous).
  async function signupSources() {
    const box = pane.querySelector('#signups'); if (!box) return;
    const { data, error } = await sb.from('profiles').select('id,full_name,email,source,country,created_at').order('created_at', { ascending: false }).limit(30);
    if (error) { box.innerHTML = `<p class="bk-msg bad">${esc(err(error))}</p>`; return; }
    const by = {}; (data || []).forEach(u => { const k = u.source || 'غير معروف'; by[k] = (by[k] || 0) + 1; });
    box.innerHTML = `<h3>👤 آخر المسجلين ومن أين جاؤوا</h3>
      ${Object.keys(by).length ? `<p class="muted">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)}: <b>${n}</b>`).join(' · ')}</p>` : ''}
      ${(data || []).length ? `<div style="overflow-x:auto"><table class="ad-table"><thead><tr><th>الاسم</th><th>جاء من</th><th>الدولة</th><th>التسجيل</th></tr></thead><tbody>${data.map(u => `<tr data-user="${esc(u.id)}"><td>${esc(u.full_name || u.email)}</td><td><b>${esc(u.source || 'غير معروف')}</b></td><td>${esc(u.country || '—')}</td><td>${date(u.created_at)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">لا تسجيلات بعد.</p>'}`;
  }
  async function visits() {
    const { data: v, error } = await sb.rpc('admin_visits');
    if (error) { pane.innerHTML = /admin_visits|function/.test(error.message || '') ? v7Note() : `<p class="bk-msg bad">${esc(err(error))}</p>`; return; }
    const card = (ic, t, n, sub, cls = '') => `<div class="card ad-stat ${cls}"><span class="ic">${ic}</span><small>${t}</small><b>${n}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    const diff = v.today - v.yesterday;
    pane.innerHTML = `<div class="ad-stats">
        ${card('👁', 'زوار اليوم', v.today, `${v.views_today} صفحة · ${diff >= 0 ? '+' : ''}${diff} عن أمس`, 'live')}
        ${card('📅', 'زوار آخر 7 أيام', v.week, 'زائر مختلف')}
        ${card('🗓', 'زوار آخر 30 يوماً', v.month, 'زائر مختلف')}
        ${card('🌐', 'كل الزوار', v.total, `${v.views_total} صفحة مفتوحة`)}</div>
      <div class="card"><h3>الزوار يومياً (آخر 30 يوماً)</h3>${vChart(v.days || [])}</div>
      <div class="ad-grid3">
        <div class="card"><h3>🔗 من أين جاؤوا (كل الزوار)</h3>${bars(mergeSrc(v.sources), 'لا زيارات بعد.')}</div>
        <div class="card"><h3>📄 أول صفحة فتحوها</h3>${bars(v.pages, 'لا زيارات بعد.')}</div>
        <div class="card"><h3>📱 الأجهزة</h3>${bars(v.devices, 'لا زيارات بعد.')}</div></div>
      ${can(me, 'users_view') ? '<div class="card" id="signups"><p class="muted">جارٍ التحميل…</p></div>' : ''}
      ${can(me, 'users_manage') ? '<div id="invites"></div>' : ''}
      <p class="muted ad-fine">الزائر = متصفح واحد، يُعدّ مرة في اليوم مهما فتح من صفحات. لا نحفظ عنوان IP ولا بيانات شخصية: الزائر الذي لم يسجّل يبقى مجهول الاسم، ويظهر اسمه ومصدره هنا بعد التسجيل. زيارات لوحة التحكم لا تُحسب.</p>`;
    if (can(me, 'users_view')) signupSources();
    if (can(me, 'users_manage')) invites();
  }
  async function invites() {
    const box = pane.querySelector('#invites'); if (!box) return;
    const { data, error } = await sb.from('invites').select('email,status,created_at').order('created_at', { ascending: false }).limit(100);
    let joined = new Set();
    if (!error && data.length) { const { data: p } = await sb.from('profiles').select('email').in('email', data.map(r => r.email)); joined = new Set((p || []).map(r => String(r.email).toLowerCase())); }
    const ST = { sending: ['⏳', 'قيد الإرسال'], sent: ['✅', 'وصلت'], failed: ['❌', 'فشل الإرسال'] };
    box.innerHTML = `<div class="card ad-invite"><h3>✉ ادعُ زملاءك بالبريد</h3>
      <p class="muted">اكتب بريداً أو أكثر (حتى 20، كل بريد في سطر أو بينها فاصلة). تصلهم دعوة باسمك فيها مزايا المنصة ورابطها. من سجّل من قبل أو دُعي خلال 30 يوماً يُتخطّى تلقائياً.</p>
      <form data-invite class="ad-inv-form"><textarea name="emails" rows="4" dir="ltr" placeholder="name@example.com" required></textarea>
        <textarea name="note" rows="2" maxlength="600" placeholder="رسالة شخصية تضاف للدعوة (اختياري)"></textarea>
        <button class="btn pri">إرسال الدعوات</button></form>
      ${error ? (/invites/.test(error.message || '') ? v7Note() : '') : data.length ? `<div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>البريد</th><th>الدعوة</th><th>سجّل؟</th><th>الوقت</th></tr></thead><tbody>
        ${data.map(r => `<tr><td dir="ltr">${esc(r.email)}</td><td>${(ST[r.status] || ['•', r.status]).join(' ')}</td><td>${joined.has(r.email.toLowerCase()) ? '🎉 نعم' : '—'}</td><td>${date(r.created_at)}</td></tr>`).join('')}</tbody></table></div>
        <p class="muted">${data.length} دعوة · سجّل منهم ${data.filter(r => joined.has(r.email.toLowerCase())).length}</p>` : '<p class="muted">لم تُرسل دعوات بعد.</p>'}</div>`;
  }

  // ---------- navigation and events ----------
  const VIEWS = { home, visits, users, content, act, roles, audit, msgs, set: settings };
  let tab = (TABS.find(([k]) => '#' + k === location.hash) || TABS[0])[0];
  const go = t => { if (!closeDrawer()) return; tab = t; app.querySelectorAll('.ad-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    pane.innerHTML = '<p class="muted">جارٍ التحميل…</p>'; Promise.resolve(VIEWS[t]()).catch(e => (pane.innerHTML = `<p class="bk-msg bad">${esc(msg(e))}</p>`)); };
  app.addEventListener('click', async e => {
    const t = e.target.closest('[data-tab]'); if (t) return go(t.dataset.tab);
    if (e.target.closest('[data-refresh]')) return go(tab);
    if (e.target.closest('[data-close]')) { closeDrawer(); return; }
    const ct = e.target.closest('[data-ct]'); if (ct) return contentAction(ct);
    if (e.target.closest('[data-csv]')) return csv();
    if (e.target.closest('[data-bcast]')) return openBroadcast();
    if (e.target.closest('[data-bsel]')) return openSelected();
    const us = e.target.closest('[data-uf-src]'); if (us) { uq.source = uq.source === us.dataset.ufSrc ? '' : us.dataset.ufSrc; return users(); }
    const af = e.target.closest('[data-af]'); if (af) { actFilter = af.dataset.af; return act(); }
    const id = drawer.dataset.id;
    const ge = e.target.closest('[data-g-edit],[data-g-revoke]');
    if (ge) {
      const u = U.find(x => x.id === ge.closest('[data-user]').dataset.user), f = pane.querySelector('[data-grant]');
      if (ge.matches('[data-g-edit]')) { fillGrant(f, u); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      return confirm(`سحب كل الصلاحيات من ${u.email}؟ سيعود متدرباً عادياً.`) && setGrant(u, 'student', [], '✓ تم سحب الصلاحيات');
    }
    const ug = e.target.closest('[data-u-go]'); if (ug) return openUser(ug.closest('[data-user]').dataset.user, ug.dataset.uGo);
    if (e.target.closest('[data-u-delete]')) {
      const u = U.find(x => x.id === id); if (!u) return;
      const t = prompt(`سيُحذف الحساب وتقدّمه ونشاطه ورسائله نهائياً، ولا يمكن التراجع.\nللتأكيد اكتب بريده: ${u.email}`);
      if (t === null) return;
      if (t.trim().toLowerCase() !== u.email.toLowerCase()) return note('البريد غير مطابق، لم يُحذف شيء', false);
      const { error } = await sb.rpc('admin_delete_user', { p_user: u.id });
      note(error ? err(error) : '✓ حُذف الحساب', !error);
      if (!error) { U = U.filter(x => x !== u); closeDrawer(); renderUsers(); }
      return;
    }
    const st = e.target.closest('[data-u-status]');
    if (st) { const off = st.dataset.uStatus === 'suspended'; if (confirm(off ? 'حظر هذا المستخدم؟ سيُسجَّل خروجه ولن يستطيع الدخول حتى تفك الحظر.' : 'فك الحظر عن هذا المستخدم؟')) updateUser(st.dataset.uid || id, { status: st.dataset.uStatus }, off ? '⛔ تم حظر المستخدم' : '✓ تم فك الحظر'); return; }
    if (e.target.closest('[data-u-reset]')) { const u = U.find(x => x.id === id); if (!u || !confirm(`إرسال رابط تغيير كلمة المرور إلى ${u.email}؟`)) return;
      const here = location.origin + location.pathname.replace(/[^/]*$/, '') + 'account.html';
      const { error } = await sb.auth.resetPasswordForEmail(u.email, { redirectTo: here }); note(error ? msg(error) : '✓ أُرسل الرابط إلى بريده', !error); return; }
    const row = e.target.closest('[data-user]'); if (row && row.dataset.user && !drawer.contains(row) && !e.target.closest('a,button,select,input')) return openUser(row.dataset.user);
    if (e.target.closest('[data-notify]')) { const p = await Notification.requestPermission(); note(p === 'granted' ? '🔔 سيصلك إشعار بكل رسالة جديدة ما دام الموقع مفتوحاً في المتصفح' : 'المتصفح منع الإشعارات لهذا الموقع', p === 'granted'); return msgs(); }
    const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; return msgs(); }
    const card = e.target.closest('.ad-msg'); if (!card) return;
    const mid = +card.dataset.id;
    const text = () => card.querySelector('[data-m-reply] textarea').value.trim(), mb = e.target.closest('[data-m-gmail],[data-m-send]');
    if (mb && mb.matches('[data-m-gmail]')) { window.open(gmail(mb.dataset.to, mb.dataset.su, mb.dataset.hi + '\n\n' + text()), '_blank', 'noopener'); return note('بعد إرسال الرد من Gmail اضغط «✓ تم الرد»'); }
    if (mb) {
      if (text().length < 2) return note('اكتب الرد أولاً', false);
      mb.disabled = true; const { data: how, error } = await sb.rpc('reply_message', { p_id: mid, p_text: text() }); mb.disabled = false;
      note(error ? err(error) : how === 'mail' ? '✓ أُرسل الرد إلى بريده' : '✓ حُفظ الرد في حسابه. إرسال البريد غير مربوط بعد', !error);
      if (error) return;
      filter = 'done'; await msgs(); setTimeout(() => tab === 'msgs' && filter === 'done' && !pane.querySelector('textarea:focus') && msgs(), 12000); return; // shows whether the mail went out
    }
    const s = e.target.closest('[data-s]');
    if (s) { const { error } = await sb.from('messages').update({ status: s.dataset.s }).eq('id', mid); note(error ? msg(error) : '✓ تم', !error); return msgs(); }
    if (e.target.closest('[data-del]') && confirm('حذف هذه الرسالة نهائياً؟')) { const { error } = await sb.from('messages').delete().eq('id', mid); note(error ? msg(error) : '✓ حُذفت', !error); msgs(); }
  });
  app.addEventListener('submit', async e => {
    if (e.target.matches('[data-u-pw]')) {
      e.preventDefault(); const pf = e.target, u = U.find(x => x.id === drawer.dataset.id);
      if (!u || !confirm(`تغيير كلمة مرور ${u.email}؟`)) return;
      const { error } = u.id === me.id ? (pf.pw.value.length < 8 ? { error: { message: 'password length' } } : await sb.auth.updateUser({ password: pf.pw.value }))
        : await sb.rpc('admin_set_password', { p_user: u.id, p_password: pf.pw.value });
      note(error ? err(error) : '✓ تم تغيير كلمة المرور', !error); if (!error) pf.reset(); return;
    }
    if (e.target.matches('[data-grant]')) {
      e.preventDefault(); const g = e.target, u = personOf(g.who.value), role = g.role.value;
      if (!u) return note('لم أجد حساباً واحداً بهذا الاسم أو البريد. اكتب البريد كاملاً.', false);
      if (u.id === me.id) return note('لا يمكنك تغيير دورك أو صلاحياتك بنفسك.', false);
      const perms = [...g.querySelectorAll('[name=perm]:not(:disabled):checked')].map(c => c.value);
      // both need the users list to be of any use
      if (perms.some(x => x === 'passwords' || x === 'users_manage') && !perms.includes('users_view') && !can({ role, permissions: [], status: 'active' }, 'users_view')) perms.push('users_view');
      if (!confirm(role === 'admin' ? `منح ${u.email} صلاحية «مدير» كاملة؟` : `حفظ صلاحيات ${u.email}؟`)) return;
      return setGrant(u, role, perms, '✓ تم حفظ الصلاحيات');
    }
    if (e.target.matches('[data-invite]')) {
      e.preventDefault(); const f = e.target, list = [...new Set(f.emails.value.split(/[\s,;،]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
      if (!list.length) return note('اكتب بريداً واحداً على الأقل', false);
      if (list.length > 20) return note('حتى 20 بريداً في المرة الواحدة', false);
      if (!confirm(`إرسال دعوة إلى ${list.length} ${list.length === 1 ? 'بريد' : 'عناوين'}؟`)) return;
      const b = f.querySelector('button'); b.disabled = true;
      const { data: r, error } = await sb.rpc('send_invites', { p_emails: list, p_note: f.note.value });
      b.disabled = false;
      if (error) return note(/mail not ready/.test(error.message || '') ? 'إرسال البريد غير مربوط بعد (mail_url في Supabase). لم تُرسل أي دعوة.' : err(error), false);
      note(`✓ أُرسلت ${r.sent}${r.skipped ? ` · تُخطّي ${r.skipped} (مسجّل أو مدعو)` : ''}${r.invalid ? ` · ${r.invalid} بريد غير صحيح` : ''}`, r.sent > 0 || !r.invalid);
      f.reset(); invites(); setTimeout(() => tab === 'visits' && invites(), 15000); return; // shows whether the mails went out
    }
    if (e.target.matches('[data-send-sel]')) { e.preventDefault(); return sendMany(e.target); }
    if (e.target.matches('[data-send],[data-send-all]')) { e.preventDefault(); return send(e.target, e.target.matches('[data-send]') ? drawer.dataset.id : null); }
    if (e.target.matches('[data-ct-form]')) { e.preventDefault(); return saveForm(e.target); }
    const f = e.target.closest('[data-u-edit]'); if (!f) return;
    e.preventDefault();
    updateUser(drawer.dataset.id, { full_name: f.full_name.value.trim(), phone: f.phone.value.trim(), country: f.country.value.trim() }, '✓ تم حفظ بيانات المستخدم');
  });
  app.addEventListener('input', e => { const cf = e.target.closest('[data-ct-form]'); if (cf) cf.dataset.dirty = '1'; if (e.target.matches('.ad-q')) { uq.q = e.target.value; renderUsers(); } });
  app.addEventListener('change', e => {
    const gf = e.target.closest('[data-grant]');
    if (gf) { if (e.target.name === 'who') { const u = personOf(gf.who.value); if (u) fillGrant(gf, u); } else if (e.target.name === 'role') fillGrant(gf); return; }
    if (e.target.matches('[data-sel]')) { e.target.checked ? sel.add(e.target.dataset.sel) : sel.delete(e.target.dataset.sel); return renderUsers(); }
    if (e.target.matches('[data-sel-all]')) { filtered().forEach(u => (e.target.checked ? sel.add(u.id) : sel.delete(u.id))); return renderUsers(); }
    const uf = e.target.closest('[data-uf]'); if (uf) { uq[uf.dataset.uf] = uf.value; return renderUsers(); }
    const id = drawer.dataset.id, u = U.find(x => x.id === id);
    if (e.target.matches('[data-u-role]')) {
      const r = e.target.value;
      if (!confirm(r === 'admin' ? 'منح هذا المستخدم صلاحية «مدير» كاملة؟' : `تغيير الدور إلى «${roleOf(r)[0]}»؟`)) return openUser(id);
      return updateUser(id, { role: r }, '✓ تم تغيير الدور');
    }
    const pc = e.target.closest('[data-u-perm]');
    if (pc && u) { const set = new Set(u.permissions || []); pc.checked ? set.add(pc.dataset.uPerm) : set.delete(pc.dataset.uPerm); updateUser(id, { permissions: [...set] }, '✓ تم تحديث الصلاحيات'); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });
  go(tab);
  // Live overview: refresh the numbers every minute while it is on screen.
  setInterval(() => { if (document.hidden) return; if (tab === 'home') home(); else if (tab === 'visits' && ![...pane.querySelectorAll('[data-invite] textarea')].some(t => t.value || t === document.activeElement)) visits(); }, 60000);
})();
