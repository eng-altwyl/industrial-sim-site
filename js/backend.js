/* Supabase client shared by the account, contact and admin pages. The project URL and its public (anon) key are in
   SITE_BACKEND (js/common.js); the database rules (supabase/schema.sql) decide what each user may read or change. */
(function () {
  const C = window.SITE_BACKEND || {};
  const ok = !!(C.url && C.key && window.supabase);
  // Browser reopened after a sign-in without "remember me": drop the saved session before the client reads it.
  try {
    if (localStorage.getItem('auth-session-only') === '1' && !sessionStorage.getItem('auth-alive')) {
      Object.keys(localStorage).filter(k => /^sb-.+-auth-token/.test(k) || /^(auth-session-only|site-user|site-admin)$/.test(k)).forEach(k => localStorage.removeItem(k));
    }
  } catch {}
  const sb = ok ? window.supabase.createClient(C.url, C.key) : null;
  // "Remember me" off: the session lives only while the browser is open. sessionStorage survives reloads and new
  // pages in the same tab but is cleared when the browser closes, so a fresh start finds no marker and signs out.
  const remember = on => { try { on ? localStorage.removeItem('auth-session-only') : localStorage.setItem('auth-session-only', '1'); sessionStorage.setItem('auth-alive', '1'); } catch {} };
  try { sessionStorage.setItem('auth-alive', '1'); } catch {}
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const AR = {
    'Invalid login credentials': 'البريد أو كلمة المرور غير صحيحة.',
    'User already registered': 'هذا البريد مسجّل من قبل. سجّل الدخول أو استعد كلمة المرور.',
    'User is banned': 'هذا الحساب محظور. تواصل مع الإدارة.',
    'Email not confirmed': 'لم يتم تأكيد البريد بعد. افتح الرسالة التي وصلتك واضغط رابط التأكيد.',
    'Password should be at least 6 characters': 'كلمة المرور قصيرة جداً.',
    'provider is not enabled': 'الدخول بهذا الحساب غير مفعّل بعد. استخدم البريد وكلمة المرور.',
    'New password should be different from the old password': 'كلمة المرور الجديدة يجب أن تختلف عن القديمة.',
    'too many messages': 'أرسلت رسائل كثيرة خلال ساعة. حاول لاحقاً.',
    'For security purposes, you can only request this after': 'لأسباب أمنية انتظر قليلاً ثم حاول مرة أخرى.',
    'Unable to validate email address: invalid format': 'صيغة البريد غير صحيحة.',
  };
  const msg = e => { const m = (e && (e.message || e.error_description)) || String(e || ''); for (const k in AR) if (m.includes(k)) return AR[k]; return 'حدث خطأ: ' + m; };

  async function profile() {
    if (!sb) return null;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { localStorage.removeItem('site-admin'); return null; }
    const { data } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    const p = data || { id: session.user.id, email: session.user.email, full_name: '', role: 'student' };
    localStorage.setItem('site-admin', p.status !== 'suspended' && (p.role && p.role !== 'student' || (p.permissions || []).length) ? '1' : ''); // any staff member sees the panel link
    localStorage.setItem('site-user', p.full_name || p.email || '');
    return p;
  }
  // Shown instead of a form while the site is not linked to a Supabase project yet.
  const notReady = el => (el.innerHTML = `<div class="card bk-note"><h3>🔌 الخادم غير مربوط بعد</h3>
    <p>التسجيل والرسائل ولوحة التحكم تحتاج ربط الموقع بقاعدة بيانات Supabase. بعد إنشاء المشروع تُضاف بياناته في الإعدادات ويعمل كل شيء.</p></div>`);

  window.Backend = { ok, sb, esc, msg, profile, notReady, remember };
})();
