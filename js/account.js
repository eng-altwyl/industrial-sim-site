/* Account page: sign in, sign up, forgotten password, and the signed-in profile (edit, sign out). */
(async function () {
  const app = document.getElementById('app'), B = window.Backend;
  // Certificates are on hold until their final format is agreed; set to true to show "شهاداتي" again.
  const CERTS = false;
  if (!B.ok) return B.notReady(app);
  const { sb, esc, msg } = B;
  const here = location.origin + location.pathname;
  const say = (el, text, ok) => { el.textContent = text; el.className = 'bk-msg ' + (ok ? 'ok' : 'bad'); el.hidden = !text; };
  const busy = (f, on) => f.querySelectorAll('button,input,select').forEach(x => (x.disabled = on));

  const authForms = () => { app.innerHTML = '<section class="card bk-card"></section>'; AuthForms(app.firstChild, location.hash === '#up' ? 'up' : 'in'); };

  function newPassword() {
    app.innerHTML = `<section class="card bk-card"><h3>تعيين كلمة مرور جديدة</h3><form class="bk-form" novalidate>
      <label>كلمة المرور الجديدة<input name="pw" type="password" autocomplete="new-password" minlength="8" required dir="ltr"></label>
      <button class="btn pri" type="submit">حفظ</button><p class="bk-msg" hidden></p></form></section>`;
    app.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector('.bk-msg');
      if (f.pw.value.length < 8) return say(m, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      busy(f, true); const { error } = await sb.auth.updateUser({ password: f.pw.value }); busy(f, false);
      if (error) return say(m, msg(error)); say(m, '✓ تم تغيير كلمة المرور.', true); setTimeout(render, 1200);
    };
  }

  let recovering = false; // set by the reset-password link: keep the new-password form on screen
  async function render() {
    const p = await B.profile();
    if (recovering) return;
    if (!p) return authForms();
    // Signed in: bring the account's progress and saved work to this device, and keep them in sync.
    if (!window.ProgressSync) await new Promise(r => { const s = document.createElement('script'); s.src = 'js/sync.js?v=2718'; s.onload = s.onerror = r; document.head.appendChild(s); });
    else await ProgressSync.start();
    await window.ContentReady;
    const prog = Progress.get(), C = window.COURSES || [];
    const labN = (() => { try { return JSON.parse(localStorage.getItem('lab-done') || '[]').length; } catch { return 0; } })();
    app.innerHTML = `<section class="card bk-card">
      <div class="bk-who"><span class="bk-av">${esc((p.full_name || p.email || '?').trim()[0] || '?')}</span>
        <div><b>${esc(p.full_name || 'بدون اسم')}</b><small dir="ltr">${esc(p.email)}</small></div>
        ${(p.role && p.role !== 'student') || (p.permissions || []).length ? '<a class="btn sm" href="admin.html">⚙ لوحة التحكم</a>' : ''}</div>
      <div class="bk-stats"><div><b>${Object.keys(prog.l || {}).length}</b><small>دروس مكتملة</small></div><div><b>${Object.keys(prog.f || {}).length}</b><small>أعطال محلولة</small></div><div><b>${labN}</b><small>تمارين المختبر</small></div></div>
      ${Progress.card()}
      <div class="bk-courses">${C.map(c => { const d = c.lessons.filter(l => prog.l[l.id]).length; return `<a href="courses.html#${esc(c.id)}"><span>${esc(c.icon)} ${esc(c.title)}</span><span class="rc-bar"><i style="width:${(100 * d) / c.lessons.length}%;background:${esc(c.color)}"></i></span><small>${d}/${c.lessons.length}</small></a>`; }).join('')}</div>
      ${!CERTS ? '' : (() => { const all = C.flatMap(c => c.lessons), left = all.filter(l => !prog.l[l.id]).length, done = C.filter(c => c.lessons.every(l => prog.l[l.id]));
        return `<div class="bk-certs"><h4>🎓 شهاداتي</h4>${done.length ? `<div class="bk-cert-list">${done.map(c => `<button class="btn sm" type="button" data-cert="${esc(c.id)}">${esc(c.icon)} شهادة ${esc(c.title)}</button>`).join('')}${left ? '' : '<button class="btn sm pri" type="button" data-cert="*">🏆 شهادة إتمام المسار كاملاً</button>'}</div>` : ''}
          <small>${left ? `تحصل على شهادة إتمام لكل دورة تكملها، وشهادة المسار كاملاً بعد إكمال كل الدروس (باقي ${left} درساً).` : 'أحسنت! أكملت المسار كاملاً.'}</small></div>`; })()}
      <form class="bk-form" novalidate>
        <label>الاسم الكامل<input name="name" value="${esc(p.full_name)}" maxlength="80"></label>
        <div class="bk-row"><label>الجوال<input name="phone" type="tel" value="${esc(p.phone || '')}" maxlength="30" dir="ltr"></label>
        <label>الدولة<select name="country">${countryOptions(p.country || '')}</select></label></div>
        <div class="bk-acts"><button class="btn pri" type="submit">حفظ التعديلات</button><a class="btn" href="contact.html">✉ تواصل معنا</a><button class="btn" type="button" data-x="out">تسجيل الخروج</button></div>
        <p class="bk-msg" hidden></p>
      </form>
      <details class="bk-pw"><summary>🔑 تغيير كلمة المرور</summary><form class="bk-form" data-pw novalidate>
        <label>كلمة المرور الجديدة<input name="pw" type="password" autocomplete="new-password" minlength="8" required dir="ltr"></label>
        <label>تأكيد كلمة المرور<input name="pw2" type="password" autocomplete="new-password" minlength="8" required dir="ltr"></label>
        <button class="btn pri" type="submit">حفظ كلمة المرور</button><p class="bk-msg" hidden></p></form></details></section>`;
    app.querySelectorAll('[data-cert]').forEach(b => b.onclick = () => {
      const c = C.find(x => x.id === b.dataset.cert), n = c ? c.lessons.length : C.reduce((a, x) => a + x.lessons.length, 0);
      certificate(p.full_name || p.email, c ? `دورة «${c.title}»` : 'المسار الكامل لمختبر التحكم الصناعي', n);
    });
    // The messages sent from this account and the answers to them (admin-v5.sql; silent on an older database).
    sb.from('messages').select('id,subject,body,reply,replied_at,reply_seen,created_at').eq('user_id', p.id).order('created_at', { ascending: false }).limit(30).then(({ data }) => {
      const box = app.querySelector('.bk-card'); if (!data || !data.length || !box || box.querySelector('.bk-mine')) return;
      const d = t => new Date(t).toLocaleDateString(window.LANG === 'en' ? 'en' : 'ar-SA-u-nu-latn-ca-gregory'), fresh = data.filter(r => r.reply && !r.reply_seen).length;
      box.insertAdjacentHTML('beforeend', `<details class="bk-pw bk-mine" ${fresh || location.hash === '#messages' ? 'open' : ''}><summary>✉ رسائلي والردود${fresh ? ` <span class="ad-pill">${fresh}</span>` : ''}</summary>${data.map(r => `<article><small>${d(r.created_at)}</small> <b>${esc(r.subject)}</b><p>${esc(r.body)}</p>${r.reply ? `<div class="ad-reply"><b>رد الإدارة</b> <small>${d(r.replied_at)}</small><p>${esc(r.reply)}</p></div>` : '<small class="muted">بانتظار الرد</small>'}</article>`).join('')}</details>`);
      if (fresh) sb.rpc('seen_replies').then(() => localStorage.removeItem('site-replies'), () => {});
    });
    // Messages from the staff to this trainee or to everyone (admin-v8.sql; silent on an older database). Shown above the form.
    Promise.all([sb.from('notices').select('id,subject,body,created_at').order('created_at', { ascending: false }).limit(30), sb.from('notice_reads').select('seen_at').maybeSingle()]).then(([{ data }, { data: rd }]) => {
      const box = app.querySelector('.bk-card'); if (!data || !data.length || !box || box.querySelector('.bk-inbox')) return;
      const d = t => new Date(t).toLocaleDateString(window.LANG === 'en' ? 'en' : 'ar-SA-u-nu-latn-ca-gregory'), seen = rd ? new Date(rd.seen_at) : 0, fresh = data.filter(n => new Date(n.created_at) > seen).length;
      box.querySelector('form').insertAdjacentHTML('beforebegin', `<details class="bk-pw bk-mine bk-inbox" ${fresh || location.hash === '#inbox' ? 'open' : ''}><summary>📬 رسائل من الإدارة${fresh ? ` <span class="ad-pill">${fresh}</span>` : ''}</summary>${data.map(n => `<article${new Date(n.created_at) > seen ? ' class="is-new"' : ''}><small>${d(n.created_at)}</small> <b>${esc(n.subject)}</b><p>${esc(n.body)}</p></article>`).join('')}</details>`);
      if (fresh) sb.rpc('seen_notices').then(() => {}, () => {});
    }, () => {});
    const pf = app.querySelector('[data-pw]');
    pf.onsubmit = async e => {
      e.preventDefault(); const pm = pf.querySelector('.bk-msg');
      if (pf.pw.value.length < 8) return say(pm, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      if (pf.pw.value !== pf.pw2.value) return say(pm, 'كلمتا المرور غير متطابقتين.');
      busy(pf, true); const { error } = await sb.auth.updateUser({ password: pf.pw.value }); busy(pf, false);
      if (error) return say(pm, msg(error));
      pf.reset(); say(pm, '✓ تم تغيير كلمة المرور. استخدمها في المرة القادمة.', true);
    };
    const f = app.querySelector('form'), m = f.querySelector('.bk-msg');
    f.onsubmit = async e => {
      e.preventDefault(); busy(f, true);
      const { error } = await sb.from('profiles').update({ full_name: f.name.value.trim(), phone: f.phone.value.trim(), country: f.country.value.trim() }).eq('id', p.id);
      busy(f, false); say(m, error ? msg(error) : '✓ تم الحفظ.', !error);
    };
    // Sign out: save the latest copy to the account, then clear it from this device (a shared computer keeps nothing).
    f.querySelector('[data-x=out]').onclick = async () => {
      if (window.ProgressSync) await ProgressSync.push();
      await sb.auth.signOut();
      window.__syncing = true;
      Object.keys(localStorage).filter(k => SYNC_KEY(k) || /^(site-admin|site-user|sync-meta)$/.test(k)).forEach(k => localStorage.removeItem(k));
      window.__syncing = false;
      render();
    };
  }

  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { recovering = true; newPassword(); } });
  // An old or already-used reset link comes back with an error instead of a session: say so and offer a new link.
  const err = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
  if (err.get('error_code') || err.get('error')) {
    history.replaceState(null, '', location.pathname);
    app.innerHTML = '<section class="card bk-card"></section>'; AuthForms(app.firstChild, 'fg');
    const m = app.querySelector('form[data-f="fg"] .bk-msg');
    if (m) { m.textContent = err.get('error_code') === 'otp_expired' ? 'انتهت صلاحية رابط تغيير كلمة المرور أو استُخدم من قبل. اكتب بريدك واطلب رابطاً جديداً، ثم افتح أحدث رسالة فقط.' : 'تعذّر فتح الرابط. اطلب رابطاً جديداً.'; m.className = 'bk-msg bad'; m.hidden = false; }
    return;
  }
  addEventListener('progress-synced', () => app.querySelector('.bk-who') && render());
  if (/type=recovery/.test(location.hash)) return; // the recovery event above opens the new-password form
  render();
  // Completion certificate: a printable page (save as PDF from the print window). Shown only for courses finished on this account.
  function certificate(name, what, n) {
    const w = open('', '_blank'); if (!w) return alert('اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى.');
    const day = new Date().toLocaleDateString('ar-SA-u-nu-latn-ca-gregory', { year: 'numeric', month: 'long', day: 'numeric' });
    w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة إتمام — ${esc(name)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
      <style>@page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Cairo,sans-serif;color:#301A4B;background:#eee}
      .c{width:297mm;height:210mm;margin:auto;background:#fff;padding:14mm;position:relative}.b{height:100%;border:3px solid #4c1d95;outline:1px solid #b45309;outline-offset:-9px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:10mm 22mm}
      img{height:22mm}h1{font-size:40px;margin:6mm 0 2mm;font-weight:900;color:#4c1d95}p{font-size:18px;margin:2mm 0;line-height:1.9}.n{font-size:34px;font-weight:900;margin:3mm 0;border-bottom:2px solid #b45309;padding:0 12mm 1mm}
      .f{display:flex;justify-content:space-between;width:100%;margin-top:12mm;font-size:15px}.f div{min-width:60mm;border-top:1px solid #6E6680;padding-top:2mm}
      @media print{body{background:#fff}.c{margin:0}button{display:none}}button{position:fixed;top:12px;left:12px;font:inherit;padding:8px 16px}</style></head>
      <body><button onclick="print()">🖨 طباعة / حفظ PDF</button><div class="c"><div class="b"><img src="${location.origin + location.pathname.replace(/[^/]*$/, '')}img/logo.webp" alt="POWER LOGIC">
      <h1>شهادة إتمام</h1><p>تشهد شركة POWER LOGIC بأن المتدرب/ة</p><div class="n">${esc(name)}</div>
      <p>قد أتمّ/ت بنجاح ${esc(what)} على منصة مختبر التحكم الصناعي،<br>بعدد ${n} درساً تطبيقياً بالشرح والمحاكاة.</p>
      <div class="f"><div>التاريخ: ${day}</div><div>م. عبدالرحمن الطويل<br><small>مؤسس POWER LOGIC</small></div></div></div></div></body></html>`);
    w.document.close();
  }
})();
