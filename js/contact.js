/* Contact page: a message form saved to the database (read in the admin panel) and the contact details the admin sets. */
(async function () {
  const B = window.Backend, form = document.getElementById('form'), info = document.getElementById('info');
  if (!B.ok) { B.notReady(form); return; }
  const { sb, esc, msg } = B;

  sb.from('site_settings').select('value').eq('key', 'contact').maybeSingle().then(({ data }) => {
    // The site owner's details; anything filled in the admin panel (site_settings) takes precedence.
    const v = (data && data.value) || {}, c = { email: 'eng.abdulrahmanaltwyl@gmail.com', phone: '+966531357217', whatsapp: '+966531357217', ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) }, rows = [];
    const digits = s => String(s || '').replace(/[^\d+]/g, '');
    if (c.email) rows.push(`<a href="mailto:${esc(c.email)}">📧 <span dir="ltr">${esc(c.email)}</span></a>`);
    if (c.phone) rows.push(`<a href="tel:${esc(digits(c.phone))}">📞 <span dir="ltr">${esc(c.phone)}</span></a>`);
    if (c.whatsapp) rows.push(`<a href="https://wa.me/${esc(digits(c.whatsapp).replace('+', ''))}" target="_blank" rel="noopener">💬 واتساب <span dir="ltr">${esc(c.whatsapp)}</span></a>`);
    if (c.location) rows.push(`<span>📍 ${esc(c.location)}</span>`);
    if (c.hours) rows.push(`<span>🕘 ${esc(c.hours)}</span>`);
    info.innerHTML = rows.length ? `<div class="bk-info">${rows.join('')}</div>` : '<p class="muted">استخدم النموذج وسنرد عليك على بريدك.</p>';
  });

  const p = await B.profile();
  form.innerHTML = `<form class="bk-form" novalidate>
    <div class="bk-row"><label>الاسم<input name="name" required maxlength="80" autocomplete="name" value="${esc(p ? p.full_name : '')}"></label>
    <label>البريد الإلكتروني<input name="email" type="email" required maxlength="120" autocomplete="email" dir="ltr" value="${esc(p ? p.email : '')}"></label></div>
    <label>الموضوع<select name="subject"><option>سؤال عن درس أو محاكي</option><option>مشكلة في الموقع</option><option>اقتراح ميزة جديدة</option><option>تدريب لفريق أو شركة</option><option>أخرى</option></select></label>
    <label>الرسالة<textarea name="body" rows="6" required minlength="5" maxlength="3000" placeholder="اكتب رسالتك بالتفصيل…"></textarea></label>
    <label class="bk-hp" aria-hidden="true">اتركه فارغاً<input name="website" tabindex="-1" autocomplete="off"></label>
    <button class="btn pri" type="submit">إرسال الرسالة</button>
    <p class="bk-msg" hidden></p></form>`;
  const f = form.querySelector('form'), m = f.querySelector('.bk-msg');
  const say = (t, ok) => { m.textContent = t; m.className = 'bk-msg ' + (ok ? 'ok' : 'bad'); m.hidden = false; };
  f.onsubmit = async e => {
    e.preventDefault();
    if (f.website.value) return say('✓ تم الإرسال.', true); // bots fill the hidden field
    const row = { name: f.name.value.trim(), email: f.email.value.trim(), subject: f.subject.value, body: f.body.value.trim() };
    if (row.name.length < 2) return say('اكتب اسمك.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) return say('صيغة البريد غير صحيحة.');
    if (row.body.length < 5) return say('الرسالة قصيرة جداً.');
    const btn = f.querySelector('button'); btn.disabled = true;
    const { error } = await sb.from('messages').insert(row);
    btn.disabled = false;
    if (error) return say(msg(error));
    f.body.value = ''; say('✓ وصلت رسالتك، شكراً لك. سنرد عليك على بريدك قريباً.', true);
  };
})();
