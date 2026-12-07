/* Copies the student's progress and saved work (the SYNC_KEY keys) to their account and back, so signing in on any
   device brings everything back. Merge: lessons and faults are combined (best score kept), lab exercises are combined,
   "last place" and every other key take the newer copy. Table: user_data (supabase/schema.sql). */
(function () {
  const B = window.Backend;
  if (!B || !B.ok) return;
  const sb = B.sb, MAX = 400 * 1024; // skip a single value bigger than this
  const meta = () => { try { return JSON.parse(localStorage.getItem('sync-meta')) || {}; } catch { return {}; } };
  const parse = s => { try { return JSON.parse(s); } catch { return null; } };

  function snapshot() {
    const m = meta(), o = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), v = localStorage.getItem(k);
      if (SYNC_KEY(k) && v && v.length <= MAX) o[k] = { v, t: m[k] || 0 };
    }
    return o;
  }

  function mergeProgress(a, b) {
    const x = parse(a) || { l: {}, f: {} }, y = parse(b) || { l: {}, f: {} }, out = { l: { ...x.l }, f: { ...x.f, ...y.f } };
    for (const [id, r] of Object.entries(y.l || {})) { const o = out.l[id]; out.l[id] = !o ? r : { done: true, score: Math.max(+o.score || 0, +r.score || 0), at: Math.max(o.at || 0, r.at || 0) || undefined }; }
    const last = [x.last, y.last].filter(Boolean).sort((p, q) => (q.at || 0) - (p.at || 0))[0];
    if (last) out.last = last;
    return JSON.stringify(out);
  }
  const union = (a, b) => JSON.stringify([...new Set([...(parse(a) || []), ...(parse(b) || [])])]);

  function merge(local, remote) {
    const out = {};
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      if (!SYNC_KEY(k)) continue;
      const L = local[k], R = remote[k];
      if (!L || !R) { out[k] = L || R; continue; }
      const t = Math.max(L.t, R.t);
      out[k] = k === 'progress' ? { v: mergeProgress(L.v, R.v), t } : k === 'lab-done' ? { v: union(L.v, R.v), t } : L.t >= R.t ? L : R;
    }
    return out;
  }

  let uid = null, timer = null, busy = false;
  async function push() {
    if (!uid || busy) return;
    busy = true;
    const { error } = await sb.from('user_data').upsert({ user_id: uid, data: snapshot(), updated_at: new Date().toISOString() });
    busy = false;
    if (error) console.warn('sync:', error.message);
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(push, 1500); };

  async function start() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { localStorage.removeItem('site-user'); return; } // signed out elsewhere
    uid = session.user.id;
    // Presence + login log (admin panel): last seen, one 'login' row per real sign-in, and the account status.
    const ua = navigator.userAgent, device = `${/Mobi|Android|iPhone/i.test(ua) ? 'جوال' : 'كمبيوتر'} · ${(ua.match(/Edg|OPR|Chrome|Firefox|Safari/) || ['متصفح'])[0].replace('Edg', 'Edge').replace('OPR', 'Opera')}`;
    // Where this trainee first came from (admin-v8.sql); kept only if the account has none yet, silent on an older database.
    try { const fs = localStorage.getItem('first-src'), k = 'src-sent-' + session.user.id;
      if (fs && !localStorage.getItem(k)) sb.rpc('set_source', { p_ref: fs }).then(({ error }) => { if (!error) localStorage.setItem(k, '1'); }, () => {}); } catch {}
    sb.rpc('touch', { p_path: location.pathname.split('/').pop() || 'index.html', p_login: session.user.last_sign_in_at || null, p_device: device }).then(({ data }) => {
      if (data !== 'suspended') return;
      sb.auth.signOut().finally(() => { localStorage.removeItem('site-user'); localStorage.removeItem('site-admin'); alert('تم إيقاف حسابك من إدارة الموقع. للاستفسار تواصل معنا من صفحة «تواصل معنا».'); location.href = 'contact.html'; });
    }, () => {}); // older database without touch(): nothing to do
    const { data, error } = await sb.from('user_data').select('data').eq('user_id', uid).maybeSingle();
    if (error) return console.warn('sync:', error.message);
    const local = snapshot(), remote = (data && data.data) || {}, merged = merge(local, remote);
    let changed = false;
    window.__syncing = true;
    const m = meta();
    for (const [k, r] of Object.entries(merged)) {
      if (!r || typeof r.v !== 'string') continue;
      if (localStorage.getItem(k) !== r.v) { localStorage.setItem(k, r.v); changed = true; }
      m[k] = r.t;
    }
    localStorage.setItem('sync-meta', JSON.stringify(m));
    window.__syncing = false;
    if (JSON.stringify(merged) !== JSON.stringify(remote)) push();
    if (changed) dispatchEvent(new Event('progress-synced'));
  }

  // News for the signed-in person while the site is open: answers to their messages, and new messages for the staff.
  function toast(text, href) {
    const a = document.createElement('a'); a.className = 'site-toast'; a.href = href; a.textContent = text; document.body.appendChild(a); setTimeout(() => a.remove(), 15000);
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) { const n = new Notification('POWER LOGIC', { body: text, icon: 'img/favicon.png', tag: href }); n.onclick = () => { window.focus(); location.href = href; }; }
  }
  async function news() {
    if (!uid || document.body.classList.contains('embed')) return;
    const n = (await sb.from('messages').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('reply_seen', false)).count || 0;
    if (n && sessionStorage.getItem('site-replies') !== String(n) && !/account\.html/.test(location.pathname)) toast('✉ وصلك رد من الإدارة', 'account.html#messages');
    sessionStorage.setItem('site-replies', n);
    if (localStorage.getItem('site-admin') !== '1') {
      // a message from the staff (to this trainee or to everyone) not opened yet: once per visit, until they open their inbox
      const [{ data: nt }, { data: rd }] = await Promise.all([sb.from('notices').select('id,created_at').order('created_at', { ascending: false }).limit(1), sb.from('notice_reads').select('seen_at').maybeSingle()]);
      const last = nt && nt[0];
      if (last && (!rd || new Date(last.created_at) > new Date(rd.seen_at)) && sessionStorage.getItem('site-notice') !== String(last.id) && !/account\.html/.test(location.pathname)) {
        sessionStorage.setItem('site-notice', last.id); toast('📬 وصلتك رسالة من إدارة المنصة', 'account.html#inbox');
      }
      return;
    }
    const { data } = await sb.from('messages').select('id,name').eq('status', 'new').neq('user_id', uid).order('id', { ascending: false }).limit(1);
    const guest = (await sb.from('messages').select('id,name').eq('status', 'new').is('user_id', null).order('id', { ascending: false }).limit(1)).data;
    const top = [...(data || []), ...(guest || [])].sort((a, b) => b.id - a.id)[0], seen = +localStorage.getItem('site-last-msg') || 0;
    if (top && top.id > seen) { localStorage.setItem('site-last-msg', top.id); toast('✉ رسالة جديدة من ' + top.name, 'admin.html#msgs'); }
  }
  if (typeof document !== 'undefined' && document.body) { setTimeout(() => news().catch(() => {}), 4000); setInterval(() => news().catch(() => {}), 60000); }

  addEventListener('sync-dirty', later);
  addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); push(); } });
  window.ProgressSync = { start, push, merge, mergeProgress };
  if (typeof module !== 'undefined' && module.exports) module.exports = window.ProgressSync;
  else start();
})();
