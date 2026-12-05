/* Factory sound effects, synthesised live with Web Audio (no audio files): contactor and relay clicks, breaker
   clack and trip, motor hum that follows the speed, conveyor rumble, buzzer, compressed-air hiss, end-stop clunk.
   A speaker button (bottom corner) sets volume / mute; the choice is kept in localStorage.
   Hooks: SFX.board(board) after each WireBoard solve, SFX.outputs(scope, [{addr,label,on}]) for PLC outputs,
   SFX.loop(key, type, level, speed) for continuous sounds (they fade out by themselves when no longer refreshed). */
(() => {
  if (window.SFX) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  const store = { get v() { const v = parseFloat(localStorage.getItem('sfx-vol')); return isNaN(v) ? 0.7 : v; }, get m() { return localStorage.getItem('sfx-mute') === '1'; } };
  let ctx = null, master = null, noiseBuf = null, vol = store.v, muted = store.m;
  const loops = new Map(); // key -> { type, g (output gain), nodes, set(level, speed), seen }

  function init() {
    if (ctx || !AC) return ctx;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  // Browsers only start audio after a user gesture: the first click / key anywhere wakes it up.
  const wake = () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
  ['pointerdown', 'keydown'].forEach(e => addEventListener(e, wake, { capture: true }));
  const ready = () => ctx && ctx.state === 'running' && !muted && vol > 0;

  const noise = () => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; };
  const filt = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
  function burst(f, q, peak, dec, type = 'bandpass') { // short filtered noise
    const t = ctx.currentTime, s = noise(), b = filt(type, f, q), g = ctx.createGain();
    s.connect(b).connect(g).connect(master); env(g, t, 0.002, peak, dec); s.start(t, Math.random()); s.stop(t + dec + 0.05);
  }
  function thump(f0, f1, peak, dec) { // pitched knock
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec);
    o.connect(g).connect(master); env(g, t, 0.003, peak, dec); o.start(t); o.stop(t + dec + 0.05);
  }

  const one = {
    contactor: () => { thump(160, 55, 0.55, 0.09); burst(2600, 1.2, 0.5, 0.04); },
    contactorOff: () => { thump(120, 50, 0.3, 0.07); burst(3200, 1.5, 0.3, 0.03); },
    relay: () => { burst(4200, 2, 0.3, 0.018, 'highpass'); thump(900, 500, 0.08, 0.02); },
    breaker: () => { thump(110, 60, 0.6, 0.08); burst(1500, 1, 0.6, 0.06); },
    trip: () => { thump(90, 35, 0.9, 0.25); burst(900, 0.7, 0.8, 0.18); },
    button: () => { burst(2200, 3, 0.25, 0.02); },
    hiss: () => { burst(5200, 0.6, 0.35, 0.45, 'highpass'); },
    clunk: () => { thump(95, 45, 0.5, 0.12); burst(700, 1, 0.25, 0.05, 'lowpass'); },
  };
  const play = k => { if (ready() && one[k]) one[k](); };

  // Continuous sounds. level 0..1 = loudness, speed 0..1 = how fast the machine turns.
  const MAKERS = {
    motor() { // 100 Hz magnetic hum + rotation tone + cooling-fan air
      const out = ctx.createGain(), lp = filt('lowpass', 1400, 0.7); lp.connect(out);
      const hum = ctx.createOscillator(); hum.frequency.value = 100; const hg = ctx.createGain(); hg.gain.value = 0.10; hum.connect(hg).connect(lp);
      const rot = ctx.createOscillator(); rot.type = 'sawtooth'; const rg = ctx.createGain(); rg.gain.value = 0; rot.connect(rg).connect(lp);
      const air = noise(), ab = filt('bandpass', 700, 0.8), ag = ctx.createGain(); ag.gain.value = 0; air.connect(ab).connect(ag).connect(lp);
      [hum, rot, air].forEach(n => n.start());
      return { out, stop: t => [hum, rot, air].forEach(n => n.stop(t)),
        set(sp, t) { rot.frequency.setTargetAtTime(18 + 70 * sp, t, 0.15); rg.gain.setTargetAtTime(0.05 * sp, t, 0.2); ag.gain.setTargetAtTime(0.5 * sp, t, 0.2); ab.frequency.setTargetAtTime(400 + 900 * sp, t, 0.2); } };
    },
    belt() { // low rumble and rattle of rollers
      const out = ctx.createGain(), s = noise(), lp = filt('lowpass', 260, 1), g = ctx.createGain(); g.gain.value = 0.7;
      const o = ctx.createOscillator(); o.frequency.value = 42; const og = ctx.createGain(); og.gain.value = 0.12;
      s.connect(lp).connect(g).connect(out); o.connect(og).connect(out); s.start(); o.start();
      return { out, stop: t => { s.stop(t); o.stop(t); }, set(sp, t) { lp.frequency.setTargetAtTime(160 + 220 * sp, t, 0.2); } };
    },
    buzzer() {
      const out = ctx.createGain(), o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 420;
      const bp = filt('bandpass', 900, 2), g = ctx.createGain(); g.gain.value = 0.18; o.connect(bp).connect(g).connect(out); o.start();
      return { out, stop: t => o.stop(t), set() {} };
    },
    air() { // steady compressed-air flow
      const out = ctx.createGain(), s = noise(), hp = filt('bandpass', 3800, 0.7), g = ctx.createGain(); g.gain.value = 0.35;
      s.connect(hp).connect(g).connect(out); s.start();
      return { out, stop: t => s.stop(t), set() {} };
    },
    hum() { // a motor on two phases: loud 100 Hz growl, no rotation
      const out = ctx.createGain(), o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100;
      const lp = filt('lowpass', 500, 2), g = ctx.createGain(); g.gain.value = 0.25; o.connect(lp).connect(g).connect(out); o.start();
      return { out, stop: t => o.stop(t), set() {} };
    },
  };
  function loop(key, type, level = 1, speed = 1) {
    if (!ctx || !MAKERS[type]) return;
    let L = loops.get(key);
    if (L && L.type !== type) { fade(key, L); L = null; }
    if (!level) { if (L) fade(key, L); return; }
    if (!L) { const m = MAKERS[type](); m.out.gain.value = 0; m.out.connect(master); L = { type, ...m }; loops.set(key, L); }
    const t = ctx.currentTime;
    L.seen = performance.now(); L.out.gain.setTargetAtTime(0.5 * level, t, 0.12); L.set(speed, t);
    ui.active();
  }
  function fade(key, L) {
    const t = ctx.currentTime; L.out.gain.setTargetAtTime(0, t, 0.15); L.stop(t + 0.8); loops.delete(key);
  }
  // A machine that stops being refreshed (page left, part deleted, simulation paused) fades out.
  setInterval(() => { const now = performance.now(); for (const [k, L] of loops) if (now - L.seen > 350) fade(k, L); if (!loops.size) ui.idle(); }, 150);
  addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  // ---- WireBoard circuits (builder, classic panel, schematic, inverter): read every part after each solve.
  const prev = new Map();
  const changed = (k, v) => { const o = prev.get(k); prev.set(k, v); return o !== undefined && o !== v; };
  function board(b) {
    if (!ctx) return;
    const TY = (window.Electric && Electric.TYPES) || {};
    for (const p of b.parts || []) {
      const s = p.st || {}, ty = TY[p.type] || {}, k = (b._sfx ||= Math.random().toString(36).slice(2)) + p.id;
      if (p.type === 'contactor') { if (changed(k, !!s.on)) play(s.on ? 'contactor' : 'contactorOff'); }
      else if (p.type === 'relay' || /^timer/.test(p.type) || /timer/i.test(ty.name || '')) { if (changed(k, !!s.on)) play('relay'); }
      else if (ty.breaker || ty.thermal || /^mcb|^mpcb/.test(p.type)) { if (changed(k + 't', !!s.trip) && s.trip) play('trip'); else if (changed(k, !!s.on)) play('breaker'); }
      else if (ty.prefix === 'S') { if (changed(k, JSON.stringify([s.on, s.pos, s.pressed]))) play('button'); }
      if ((ty.motor || p.type === 'fan') && b.sfxMotors !== false) { // a page that drives its motors itself (inverter) sets sfxMotors = false
        const sp = s.speed != null ? s.speed : s.lit || s.on ? 1 : 0;
        if (s.mode === 'single') loop(k, 'hum', 0.9);
        else if (sp > 0.02 || s.I > 0.1) loop(k, 'motor', 0.35 + 0.65 * Math.min(1, sp + (s.I ? 0.1 : 0)), sp);
      }
      if (p.type === 'buzzer' && s.lit) loop(k, 'buzzer', 0.8);
    }
  }

  // ---- PLC outputs (3D scenes, wiring studio, 3D factory): kind from the device or the label text.
  const KIND = [[/جرس|إنذار صوتي|buzzer|horn/i, 'buzzer'], [/سير|ناقل|belt|conveyor/i, 'belt'], [/صمام|أسطوانة|دافع|ماسك|ملف Y|valve|cylinder|حاجز|مكبس/i, 'air'],
    [/محرك|مضخة|خلاط|مروحة|كونتاكتور|KM|motor|pump|fan|صعود|نزول|فتح|غلق/i, 'motor']];
  const kindOf = l => (KIND.find(([r]) => r.test(l || '')) || [0, 'lamp'])[1];
  const since = new Map();
  function outputs(scope, list) {
    if (!ctx) return;
    const now = performance.now();
    for (const o of list) {
      const k = scope + ':' + o.addr, kind = o.kind || kindOf(o.label), on = !!o.on;
      if (changed(k, on)) { play(kind === 'motor' && /كونتاكتور|KM/.test(o.label || '') ? (on ? 'contactor' : 'contactorOff') : 'relay'); if (kind === 'air') play('hiss'); if (on) since.set(k, now); }
      if (!on) continue;
      const sp = Math.min(1, (now - (since.get(k) || now)) / 1400); // motors spin up over ~1.4 s
      if (kind === 'motor') loop(k, 'motor', 0.4 + 0.6 * sp, sp);
      if (kind === 'belt') { loop(k, 'belt', 0.6, sp); loop(k + 'm', 'motor', 0.35, sp); }
      if (kind === 'buzzer') loop(k, 'buzzer', 0.8);
    }
  }

  // ---- speaker button: mute / volume, glows while machines are running
  const ui = (() => {
    let el = null, on = false;
    const css = `.sfx-ui{position:fixed;left:16px;bottom:16px;z-index:60;display:flex;align-items:center;gap:8px;direction:ltr}
      .sfx-btn{width:48px;height:48px;border-radius:50%;border:1px solid #d3d8e3;background:#fff;box-shadow:0 6px 18px #0f172a26;font-size:22px;cursor:pointer;display:grid;place-items:center}
      .sfx-ui.live .sfx-btn{box-shadow:0 0 0 0 #045bcc66,0 6px 18px #0f172a26;animation:sfxpulse 1.4s infinite}
      .sfx-ui.muted .sfx-btn{background:#fef2f2;border-color:#fecaca}
      .sfx-panel{display:none;align-items:center;gap:8px;background:#fff;border:1px solid #d3d8e3;border-radius:999px;padding:8px 14px;box-shadow:0 6px 18px #0f172a1f}
      .sfx-ui.open .sfx-panel{display:flex}.sfx-panel input{width:120px;accent-color:#045BCC}.sfx-mute{border:1px solid #d3d8e3;background:#f5f7fb;border-radius:999px;padding:4px 10px;font:700 12px system-ui;cursor:pointer;color:#14213D}.sfx-ui.muted .sfx-mute{background:#045BCC;color:#fff;border-color:#045BCC}.sfx-panel b{font:700 12px system-ui;color:#5B6573;min-width:34px}
      @keyframes sfxpulse{70%{box-shadow:0 0 0 12px #045bcc00,0 6px 18px #0f172a26}}
      @media (max-width:760px){.sfx-ui{bottom:78px;left:10px}}body.embed .sfx-ui:not(.in){bottom:10px}@media print{.sfx-ui{display:none}}
      .sfx-ui.in{position:absolute;top:8px;left:8px;bottom:auto;z-index:5}.sfx-ui.in .sfx-btn{width:34px;height:34px;font-size:16px;box-shadow:0 2px 8px #0f172a2e}
      .sfx-ui.in .sfx-panel{padding:4px 10px}.sfx-ui.in .sfx-panel input{width:90px}
      .sfx-ui.in.br{top:auto;left:auto;bottom:8px;right:8px;flex-direction:row-reverse} /* drawings: bottom-right corner, clear of the parts and the zoom buttons */`;
    function build() {
      if (el || !document.body) return;
      const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      el = document.createElement('div'); el.className = 'sfx-ui';
      el.innerHTML = `<button class="sfx-btn" type="button" title="صوت الآلات: اضغط للكتم أو التشغيل" aria-label="صوت الآلات"></button>
        <span class="sfx-panel"><button class="sfx-mute" type="button"></button><input type="range" min="0" max="100" aria-label="مستوى الصوت"><b></b></span>`;
      // Small icon in the corner of the diagram / 3D view itself; a page without one gets it in the page corner.
      const h = document.querySelector('.fx-view, .board-scroll, #scene, svg.scene'), host = h && (h.tagName.toLowerCase() === 'svg' ? h.parentElement : h);
      if (host) { if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; el.classList.add('in'); if (!host.matches('.fx-view')) el.classList.add('br'); host.appendChild(el); }
      else document.body.appendChild(el);
      const btn = el.querySelector('.sfx-btn'), rng = el.querySelector('input'), lab = el.querySelector('b'); const mb = el.querySelector('.sfx-mute');
      const paint = () => { btn.textContent = muted || !vol ? '🔇' : vol < 0.4 ? '🔈' : '🔊'; el.classList.toggle('muted', muted); rng.value = Math.round(vol * 100); lab.textContent = Math.round(vol * 100) + '%'; mb.textContent = muted ? '🔊 تشغيل الصوت' : '🔇 كتم'; };
      const apply = () => { localStorage.setItem('sfx-vol', vol); localStorage.setItem('sfx-mute', muted ? '1' : '0'); if (master) master.gain.setTargetAtTime(muted ? 0 : vol, ctx.currentTime, 0.05); paint(); };
      btn.onclick = () => { wake(); el.classList.toggle('open'); };
      mb.onclick = () => { wake(); muted = !muted; if (!muted && !vol) vol = 0.7; apply(); };
      rng.oninput = () => { wake(); vol = rng.value / 100; muted = vol === 0; apply(); };
      document.addEventListener('pointerdown', e => { if (!el.contains(e.target)) el.classList.remove('open'); });
      paint();
    }
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', build); else build();
    return { active() { if (el && !on) { on = true; el.classList.add('live'); } }, idle() { if (el && on) { on = false; el.classList.remove('live'); } } };
  })();

  window.SFX = { play, loop, board, outputs, get ready() { return ready(); }, get playing() { return [...loops.keys()]; } };
})();
