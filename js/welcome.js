/* Welcome on the home and courses pages, once per browser session (and again after signing in):
   a new visitor is invited to create an account, with the sign-in guide; a returning one is told where they stopped.
   Loaded by common.js. */
(async function () {
  const who = localStorage.getItem('site-user') || '';
  if (sessionStorage.getItem('welcomed') === (who || 'guest')) return;
  if (window.ContentReady) await window.ContentReady; // lessons as edited in the admin panel
  if (!window.COURSES || document.querySelector('dialog[open]')) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const started = () => Progress.resume().started, fresh = !who && !started();
  const el = document.createElement(fresh ? 'dialog' : 'aside');
  el.className = 'wl ' + (fresh ? 'wl-new' : 'wl-card'); el.setAttribute('aria-label', 'ترحيب');
  // A new visitor gets a window; everyone else a small card in the corner that does not stop them.
  const close = () => { el.open && el.close && el.close(); el.remove(); };
  const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? 'اليوم' : d === 1 ? 'أمس' : d === 2 ? 'قبل يومين' : `قبل ${d} أيام`; };
  function paint() {
    const r = Progress.resume(), last = Progress.get().last, name = who.includes('@') ? who.split('@')[0] : who.split(' ').slice(0, /^\S{1,3}\. /.test(who) ? 3 : 2).join(' ');
    el.innerHTML = `<button type="button" class="wl-x" data-wl="x" aria-label="إغلاق">✕</button>` + (fresh
      ? `<img src="img/logo-lg.webp" alt="PowerLogic" width="190" height="61"><h2>أهلاً بك في مختبر التحكم الصناعي 👋</h2>
        <p>تتعلم هنا كهرباء التحكم وPLC بالتجربة من المتصفح، مجاناً.</p>
        <ul><li>سجّل حساباً ليُحفظ تقدّمك وترجع له من أي جهاز.</li><li>التسجيل يأخذ دقيقة، والمساعد الذكي يرشدك في كل خانة.</li></ul>
        <div class="wl-a"><button type="button" class="btn pri" data-wl="up">🤖 سجّلني خطوة بخطوة</button><button type="button" class="btn" data-wl="in">لدي حساب</button><button type="button" class="linkish" data-wl="x">أتصفح أولاً</button></div>`
      : `<b>${who ? `<span>مرحباً بعودتك</span> <bdi>${esc(name)}</bdi> 👋` : 'مرحباً بعودتك 👋'}</b>` +
        (r.started && r.lesson ? `<p>📍 <span>${last && last.id === r.lesson.id ? 'توقفت عند' : 'درسك التالي'}</span>: <b>${esc(r.lesson.title)}</b></p><small><span>${esc(r.course.title)}</span>${last && last.id === r.lesson.id ? ` · <span>الخطوة ${r.step + 1}</span> · <span>${ago(last.at)}</span>` : ''} · <span>${r.done} من ${r.total} درساً</span></small>`
          : r.lesson ? '<p>لم تبدأ أي درس بعد. ابدأ من الدرس الأول.</p>' : '<p>🏆 أكملت كل الدروس. أحسنت!</p>') +
        `<div class="wl-a">${r.lesson ? `<a class="btn sm pri" href="lesson.html?id=${encodeURIComponent(r.lesson.id)}&step=${r.step | 0}">${r.started ? 'أكمل الدرس ←' : 'ابدأ أول درس ←'}</a>` : ''}${who ? '' : '<button type="button" class="btn sm" data-wl="up">احفظ تقدّمك بحساب</button>'}</div>`);
  }
  paint();
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-wl]'); if (!b) { if (e.target === el && fresh) close(); return; }
    close(); if (b.dataset.wl !== 'x') (document.querySelector(b.dataset.wl === 'up' ? '.acc-up' : '.acc-btn') || document.createElement('a')).click();
  });
  addEventListener('progress-synced', () => !fresh && el.isConnected && paint()); // progress arrived from the account
  document.body.appendChild(el); if (fresh) el.showModal();
  sessionStorage.setItem('welcomed', who || 'guest');
})();
