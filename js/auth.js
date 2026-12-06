/* Sign in / sign up / forgotten password, as a window over any page (like big learning sites) or inside the account
   page. After signing in or up the student goes straight to the home page. AuthForms(el, tab) renders the forms;
   openAuth(tab) opens them in a dialog. Needs Backend (js/backend.js). */
(function () {
  const go = async () => { await Backend.profile(); location.href = 'index.html'; };
  const say = (el, text, ok) => { el.textContent = text; el.className = 'bk-msg ' + (ok ? 'ok' : 'bad'); el.hidden = !text; };
  const busy = (f, on) => f.querySelectorAll('button,input,select').forEach(x => (x.disabled = on));
  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  // Country names as stored in the profile, with the dialling code put in the phone field.
  const COUNTRIES = [['السعودية', '966'], ['اليمن', '967'], ['الإمارات', '971'], ['الكويت', '965'], ['قطر', '974'], ['البحرين', '973'], ['عُمان', '968'], ['مصر', '20'], ['الأردن', '962'], ['العراق', '964'], ['سوريا', '963'],
    ['لبنان', '961'], ['فلسطين', '970'], ['السودان', '249'], ['ليبيا', '218'], ['تونس', '216'], ['الجزائر', '213'], ['المغرب', '212'], ['موريتانيا', '222'], ['الصومال', '252'], ['جيبوتي', '253'], ['جزر القمر', '269'], ['دولة أخرى', '']];
  // Options of a country list; an older free-text value is kept as its own option.
  window.countryOptions = (cur = '') => `<option value="">اختر الدولة</option>${(!cur || COUNTRIES.some(([n]) => n === cur) ? [] : [[cur]]).concat(COUNTRIES)
    .map(([n]) => `<option value="${Backend.esc(n)}" ${n === cur ? 'selected' : ''}>${Backend.esc(n)}</option>`).join('')}`;
  // "+966 50-123 4567", "00966…" and Arabic digits become "+966501234567"; '' when it is not an international number.
  window.cleanPhone = s => { const d = String(s).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[\s().-]/g, '').replace(/^00/, '+'); return /^\+[1-9]\d{7,14}$/.test(d) ? d : ''; };

  // Sign-in guide: looks at what is written and returns the next thing to do ([field name, advice]; field '' = the button).
  // It only looks at the length of the password, never at the password itself.
  window.authTip = function (kind, v, err = '', done = false) {
    if (kind === 'fg' && done) return ['', 'أُرسل الرابط. افتح بريدك، وإن لم تجده ابحث في البريد غير المرغوب، ثم اضغط الرابط واختر كلمة مرور جديدة.'];
    if (/غير صحيحة/.test(err) && kind === 'in') return ['pw', 'تأكد من لغة لوحة المفاتيح وزر Caps Lock ثم أعد الكتابة. إن نسيتها اضغط «نسيت كلمة المرور؟». وإن لم يكن لديك حساب اضغط «حساب جديد مجاناً».'];
    if (/مسجّل من قبل/.test(err) && kind === 'up') return ['email', 'لديك حساب بهذا البريد. اضغط «تسجيل الدخول» في الأعلى.'];
    if (kind === 'up' && v.name.trim().length < 2) return ['name', 'اكتب اسمك كما تحب أن يظهر في حسابك.'];
    const m = v.email.trim();
    if (!EMAIL.test(m)) return ['email', /[\u0600-\u06ff]/.test(m) ? 'البريد يُكتب بالإنجليزية. غيّر لغة لوحة المفاتيح.' : !m ? 'اكتب بريدك الإلكتروني، مثل name@gmail.com.' : !m.includes('@') ? 'ينقص البريد علامة @، مثل name@gmail.com.' : 'أكمل ما بعد @، مثل gmail.com.'];
    if (kind === 'fg') return ['', 'اضغط «أرسل الرابط» وسيصلك على هذا البريد.'];
    if (kind === 'up' && !v.country) return ['country', 'اختر دولتك من القائمة، وسأكتب لك رمزها في خانة الجوال.'];
    if (kind === 'up' && !cleanPhone(v.phone)) return ['phone', 'أكمل رقم جوالك بعد رمز الدولة، بدون الصفر الأول. مثال: ‎+966501234567‎'];
    if (kind === 'up' && v.pw < 8) return ['pw', v.pw ? `بقي ${8 - v.pw} أحرف على الأقل.` : 'اختر كلمة مرور من 8 أحرف أو أكثر، ولا تستخدم كلمة مرور بريدك.'];
    if (!v.pw) return ['pw', 'اكتب كلمة مرور حسابك في الموقع.'];
    return ['', kind === 'up' ? 'كل شيء جاهز ✅ اضغط «إنشاء الحساب والدخول».' : 'اضغط «دخول» ✅ وسأعيدك إلى حيث توقفت.'];
  };

  window.AuthForms = function (el, tab = 'in') {
    // Sign in with other accounts: only the providers enabled in Supabase are shown (asked below).
    const ICONS = {google: ['Google', '<svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>'],facebook: ['Facebook', '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>'],github: ['GitHub', '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#181717" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"/></svg>'],azure: ['Microsoft', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#F25022" d="M1 1h10.5v10.5H1z"/><path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z"/><path fill="#00A4EF" d="M1 12.5h10.5V23H1z"/><path fill="#FFB900" d="M12.5 12.5H23V23H12.5z"/></svg>']};
    let tabNow = tab, anyProv = false;
    const { sb, msg } = Backend, here = location.origin + location.pathname.replace(/[^/]*$/, '') + 'account.html';
    el.innerHTML = `<div class="tabs bk-tabs" role="tablist"><button type="button" data-t="in">تسجيل الدخول</button><button type="button" data-t="up">حساب جديد مجاناً</button></div>
      <div class="bk-guide"><span>🤖</span><p aria-live="polite"></p><button type="button" class="linkish" data-guide></button></div>
      <form data-f="in" class="bk-form" novalidate>
        <label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" required dir="ltr"></label>
        <label>كلمة المرور<input name="pw" type="password" autocomplete="current-password" required dir="ltr"></label>
        <label class="bk-remember"><input type="checkbox" name="remember" checked> تذكّرني</label>
        <button class="btn pri" type="submit">دخول</button>
        <button class="linkish" type="button" data-t="fg">نسيت كلمة المرور؟</button>
        <p class="bk-msg" hidden></p>
      </form>
      <form data-f="up" class="bk-form" novalidate hidden>
        <label>الاسم الكامل<input name="name" autocomplete="name" required maxlength="80"></label>
        <label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" required dir="ltr" maxlength="120"></label>
        <div class="bk-row"><label>الدولة<select name="country" autocomplete="country-name" required>${countryOptions()}</select></label>
        <label>رقم الجوال<input name="phone" type="tel" autocomplete="tel" required maxlength="30" dir="ltr" placeholder="+9665XXXXXXXX"></label></div>
        <label>كلمة المرور (8 أحرف على الأقل)<input name="pw" type="password" autocomplete="new-password" required minlength="8" dir="ltr"></label>
        <button class="btn pri" type="submit">إنشاء الحساب والدخول</button>
        <small class="muted">يُحفظ تقدّمك في كل الدروس والتمارين ويرجع لك من أي جهاز.</small>
        <p class="bk-msg" hidden></p>
      </form>
      <form data-f="fg" class="bk-form" novalidate hidden>
        <p class="muted">اكتب بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.</p>
        <label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" required dir="ltr"></label>
        <button class="btn pri" type="submit">أرسل الرابط</button>
        <button class="linkish" type="button" data-t="in">رجوع لتسجيل الدخول</button>
        <p class="bk-msg" hidden></p>
      </form>
      <div class="bk-or" hidden>أو سجّل الدخول عبر</div><div class="bk-oauth" hidden>${Object.keys(ICONS).map(k => `<button type="button" class="bk-prov" data-prov="${k}" hidden title="الدخول بحساب ${ICONS[k][0]}" aria-label="الدخول بحساب ${ICONS[k][0]}">${ICONS[k][1]}</button>`).join('')}</div><p class="bk-msg" data-omsg hidden></p>
`;
    const show = t => {
      tabNow = t;
      el.querySelectorAll('.bk-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
      el.querySelectorAll('form[data-f]').forEach(f => (f.hidden = f.dataset.f !== t));
      el.querySelectorAll('.bk-oauth,.bk-or').forEach(o => (o.hidden = t === 'fg' || !anyProv));
      const first = el.querySelector(`form[data-f="${t}"] input`); first && setTimeout(() => first.focus(), 30);
    };
    let guideOn = localStorage.getItem('auth-guide-off') !== '1';
    const mine = (el._guide = {}); let guideT = 0;
    const guide = () => {
      if (!el.isConnected || el._guide !== mine) return clearInterval(guideT); // the window was opened again: its newer guide takes over
      const box = el.querySelector('.bk-guide'), f = el.querySelector(`form[data-f="${tabNow}"]`), p = box.querySelector('p'), g = box.querySelector('[data-guide]'), m = f.querySelector('.bk-msg');
      const val = n => (f.elements[n] ? f.elements[n].value : '');
      const [field, text] = guideOn ? authTip(tabNow, { name: val('name'), email: val('email'), country: val('country'), phone: val('phone'), pw: val('pw').length }, m.hidden ? '' : m.textContent, !m.hidden && m.classList.contains('ok')) : ['-', 'تحتاج مساعدة في التسجيل؟'];
      const target = !guideOn ? null : field ? f.elements[field] : f.querySelector('[type=submit]');
      if (p.dataset.k !== text) { p.dataset.k = text; p.textContent = text; }
      const b = guideOn ? 'إخفاء' : 'ساعدني'; if (g.dataset.k !== b) { g.dataset.k = b; g.textContent = b; }
      el.querySelectorAll('.bk-next').forEach(x => x !== target && x.classList.remove('bk-next')); target && target.classList.add('bk-next');
    };
    guideT = setInterval(guide, 500);
    el.querySelector('[data-guide]').onclick = () => { guideOn = !guideOn; guideOn ? localStorage.removeItem('auth-guide-off') : localStorage.setItem('auth-guide-off', '1'); guide(); };
    el.addEventListener('input', guide);
    el.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) { show(t.dataset.t); guide(); } });
    const ready = fetch(SITE_BACKEND.url + '/auth/v1/settings', { headers: { apikey: SITE_BACKEND.key } }).then(r => r.json()).then(s => {
      el.querySelectorAll('[data-prov]').forEach(b => { const on = !!(s.external || {})[b.dataset.prov]; b.hidden = !on; b.dataset.off = on ? '' : '1'; anyProv ||= on; });
      el.querySelectorAll('.bk-oauth,.bk-or').forEach(o => (o.hidden = tabNow === 'fg' || !anyProv));
      return true;
    }).catch(() => false); // unreachable: e-mail sign-in only
    // Other accounts: Supabase sends the student to the provider and back to the account page, already signed in.
    el.querySelectorAll('[data-prov]').forEach(b => (b.onclick = async () => {
      // Wait for the answer above: a provider that is off would open Supabase's raw error page.
      if (!(await ready) || b.dataset.off) return say(el.querySelector('[data-omsg]'), msg({ message: 'provider is not enabled' }));
      b.disabled = true; Backend.remember(true);
      const { error } = await sb.auth.signInWithOAuth({ provider: b.dataset.prov, options: { redirectTo: here, scopes: b.dataset.prov === 'azure' ? 'email' : undefined } });
      if (error) { b.disabled = false; say(el.querySelector('[data-omsg]'), msg(error)); }
    }));
    show(tab); guide();

    el.querySelector('[data-f=in]').onsubmit = async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector('.bk-msg');
      if (!EMAIL.test(f.email.value.trim()) || !f.pw.value) return say(m, 'اكتب البريد وكلمة المرور.');
      Backend.remember(f.remember.checked);
      busy(f, true); const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value });
      if (error) { busy(f, false); return say(m, msg(error)); }
      go();
    };
    const up = el.querySelector('[data-f=up]');
    up.country.onchange = () => { const c = (COUNTRIES.find(([n]) => n === up.country.value) || [])[1]; if (c && (!up.phone.value.trim() || COUNTRIES.some(([, x]) => x && up.phone.value.trim() === '+' + x))) up.phone.value = '+' + c; };
    el.querySelector('[data-f=up]').onsubmit = async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector('.bk-msg');
      if (f.name.value.trim().length < 2) return say(m, 'اكتب اسمك.');
      if (!EMAIL.test(f.email.value.trim())) return say(m, 'صيغة البريد غير صحيحة.');
      if (!f.country.value) return say(m, 'اختر دولتك.');
      const phone = cleanPhone(f.phone.value);
      if (!phone) return say(m, 'اكتب رقم الجوال كاملاً مع رمز الدولة، مثل +966501234567.');
      if (f.pw.value.length < 8) return say(m, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      busy(f, true);
      const { data, error } = await sb.auth.signUp({ email: f.email.value.trim(), password: f.pw.value,
        options: { emailRedirectTo: here, data: { full_name: f.name.value.trim(), phone, country: f.country.value } } });
      if (error) { busy(f, false); return say(m, msg(error)); }
      if (data.session) return go();
      busy(f, false); say(m, '✓ تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.', true);
    };
    el.querySelector('[data-f=fg]').onsubmit = async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector('.bk-msg');
      busy(f, true); const { error } = await sb.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: here }); busy(f, false);
      say(m, error ? msg(error) : '✓ إذا كان البريد مسجلاً فستصلك رسالة خلال دقائق.', !error);
    };
  };

  window.openAuth = function (tab = 'in') {
    let d = document.querySelector('dialog.auth-dlg');
    if (!d) {
      d = document.createElement('dialog'); d.className = 'auth-dlg'; d.setAttribute('aria-label', 'تسجيل الدخول');
      d.innerHTML = `<button type="button" class="auth-x" aria-label="إغلاق">✕</button><div class="auth-head"><img src="img/logo-lg.webp" alt="PowerLogic" width="190" height="61"><b>مختبر التحكم الصناعي</b><small>تعلّم مجاناً واحفظ تقدّمك</small></div><div class="auth-body"></div>`;
      document.body.appendChild(d);
      d.querySelector('.auth-x').onclick = () => d.close();
      d.addEventListener('click', e => { if (e.target === d) d.close(); }); // click on the backdrop
    }
    AuthForms(d.querySelector('.auth-body'), tab);
    d.showModal();
  };
})();
