/* Home page, under the real bottling line: an HMI strip where the site's own Ladder engine runs a small filling program.
   The bottle sensor (I0.0) reads a bottle at the filler, the PLC stops the conveyor (Q0.0) and opens the valve (Q0.1)
   for 1.5 s (T1), then starts the conveyor again. Every LED and lit wire is the result of Ladder.scan. */
(() => {
  const host = document.getElementById('flHmi'); if (!host || !window.Ladder) return;
  const { NO, NC, rung } = Ladder;
  const prog = [rung([NO('I0.0')], 'ton', 'T1', 1.5), rung([NO('I0.0'), NC('T1')], 'coil', 'Q0.1'), rung([NC('Q0.1')], 'coil', 'Q0.0')];
  const mem = { bits: {}, timers: {} };
  const ct = (a, nc) => `<span class="hm-ct${nc ? ' nc' : ''}" data-a="${a}"><i></i><b>${a}</b></span>`;
  host.innerHTML = `
    <div class="hm-line" aria-hidden="true"><svg viewBox="0 0 300 90"><path class="hm-belt" d="M8 66H292"/><g class="hm-fill"><rect x="136" y="6" width="28" height="18" rx="3"/><path class="hm-noz" d="M150 24v12"/><path class="hm-flow" d="M150 36v16"/></g>
      <path class="hm-beam" d="M118 46H182"/><circle class="hm-eye" cx="114" cy="46" r="4"/><g class="hm-bottles"></g></svg>
      <small>شاشة HMI لخط تعبئة</small></div>
    <div class="hm-lad" dir="ltr" aria-label="برنامج Ladder يعمل الآن">
      <div class="hm-r" data-r="0"><span class="hm-n">1</span>${ct('I0.0')}<span class="hm-w"></span><span class="hm-q">TON T1 1.5s<em class="hm-t"><i></i></em></span></div>
      <div class="hm-r" data-r="1"><span class="hm-n">2</span>${ct('I0.0')}${ct('T1', 1)}<span class="hm-w"></span><span class="hm-q">( Q0.1 )</span></div>
      <div class="hm-r" data-r="2"><span class="hm-n">3</span>${ct('Q0.1', 1)}<span class="hm-w"></span><span class="hm-q">( Q0.0 )</span></div>
    </div>
    <ul class="hm-io">
      <li data-io="I0.0"><i class="g"></i><b>I0.0</b> حساس القنينة</li>
      <li data-io="Q0.0"><i class="b"></i><b>Q0.0</b> السير الناقل</li>
      <li data-io="Q0.1"><i class="o"></i><b>Q0.1</b> صمام التعبئة</li>
    </ul>
    <p class="hm-say" aria-live="off"></p>`;
  const g = host.querySelector('.hm-bottles'), say = host.querySelector('.hm-say');
  let bottles = [-50, 10, 70, 130], last = 0, msg = ''; // x positions, left to right
  const draw = () => {
    g.innerHTML = bottles.map(x => `<g transform="translate(${x.toFixed(1)} 0)"><rect class="hm-b" x="-6" y="38" width="12" height="28" rx="3"/><rect class="hm-neck" x="-2.5" y="31" width="5" height="8" rx="1"/></g>`).join('');
  };
  const tick = t => {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    mem.bits['I0.0'] = bottles.some(x => Math.abs(x - 150) < 4);
    const st = Ladder.scan(prog, mem, dt), b = mem.bits;
    if (b['Q0.0']) bottles = bottles.map(x => x + 40 * dt);
    if (bottles[bottles.length - 1] > 300) bottles.pop();
    if (bottles[0] > 70) bottles.unshift(bottles[0] - 60);
    draw();
    host.classList.toggle('sense', !!b['I0.0']); host.classList.toggle('fill', !!b['Q0.1']); host.classList.toggle('run', !!b['Q0.0']);
    st.forEach((r, i) => host.querySelector(`[data-r="${i}"]`).classList.toggle('on', r.power));
    host.querySelectorAll('.hm-ct').forEach(c => { const a = c.dataset.a, v = Ladder.read(a, mem), nc = c.classList.contains('nc'); c.classList.toggle('closed', nc ? !v : v); });
    host.querySelectorAll('[data-io]').forEach(li => li.classList.toggle('on', !!b[li.dataset.io]));
    document.querySelectorAll('.fl-tag[data-io]').forEach(tg => tg.classList.toggle('on', !!b[tg.dataset.io]));
    const T = mem.timers.T1; host.querySelector('.hm-t i').style.width = (T ? T.acc / 1.5 * 100 : 0) + '%';
    const m = b['Q0.1'] ? 'الحساس I0.0 رأى قنينة ← الـ PLC أوقف السير Q0.0 وفتح صمام التعبئة Q0.1 لمدة 1.5 ثانية' : 'لا قنينة عند الحساس ← المؤقت T1 انتهى أو لم يبدأ، فالسير Q0.0 يعمل';
    if (m !== msg) say.textContent = msg = m;
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  const loop = t => { tick(t); raf = requestAnimationFrame(loop); };
  if (calm) { tick(0); return; }
  // runs only while on screen, so it costs nothing elsewhere on the page
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(host); else raf = requestAnimationFrame(loop);
  tick(0);
})();
