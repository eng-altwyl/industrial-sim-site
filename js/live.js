/* Home page live panel: a DOL starter the visitor drives (S1 start, S0 stop, overload trip). Shows the control rungs
   and the power circuit with current flowing, the seal-in, the motor speeding up / coasting down and its inrush current.
   Pure SVG + one rAF loop that runs only while the panel is on screen. */
(function () {
  const host = document.getElementById('live'); if (!host) return;
  const NS = 'http://www.w3.org/2000/svg';
  // contact symbol: ticks at x1/x2 on y; NC adds a slash; data-k = which state closes it
  const contact = (id, x1, x2, y, nc, label) => `<g class="ct${nc ? ' nc' : ''}" id="${id}">
    <path d="M${x1} ${y - 11}v22M${x2} ${y - 11}v22" class="tick"/>
    <path class="w bar" data-seg="${id}-a" d="M${x1} ${y}H${x2}"/>${nc ? `<path class="slash" d="M${x1 - 3} ${y + 12}L${x2 + 3} ${y - 12}"/>` : ''}
    <text x="${(x1 + x2) / 2}" y="${y + 26}">${label}</text></g>`;
  const wire = (seg, d, kind = 'c') => `<path class="w ${kind}" data-seg="${seg}" d="${d}"/>`;
  const lamp = (id, x, y, label) => `<g class="lamp" id="${id}"><circle cx="${x}" cy="${y}" r="13"/><path d="M${x - 9} ${y - 9}l18 18M${x + 9} ${y - 9}l-18 18"/><text x="${x}" y="${y + 30}">${label}</text></g>`;
  const pole = (x, y1, y2, cls) => `<path class="w p" data-seg="${cls}-${x}" d="M${x} ${y1}V${y2}"/>`;

  host.innerHTML = `
    <div class="live-head"><span class="pill">جرّبها بيدك</span><h2 class="sec-title">من زر التشغيل إلى دوران المحرك</h2>
      <p class="sec-sub">هذه لوحة تشغيل مباشر حقيقية مصغّرة. اضغط S1 وراقب التيار يمشي في الأسلاك، والكونتاكتور يجذب ويمسك نفسه، والمحرك يتسارع. ثم جرّب الإيقاف والحمل الزائد.</p></div>
    <div class="live-grid">
      <div class="live-board card">
        <svg viewBox="0 0 540 330" role="img" aria-label="دائرة تشغيل مباشر تفاعلية">
          <g class="lbl"><text x="90" y="14">القدرة 400V</text><text x="395" y="14">التحكم 230V</text></g>
          ${[60, 90, 120].map((x, i) => `<text class="ph" x="${x}" y="32">L${i + 1}</text>` + pole(x, 38, 70, 'in') + pole(x, 92, 132, 'q') + pole(x, 168, 200, 'k') + pole(x, 222, 252, 'f')).join('')}
          <g class="box"><rect x="44" y="70" width="92" height="22" rx="4"/><text x="150" y="85">Q1</text></g>
          <g class="box" id="kMain"><rect x="44" y="132" width="92" height="36" rx="4"/>${[60, 90, 120].map(x => `<path class="mc" d="M${x} 138L${x + 9} 162"/>`).join('')}<text x="150" y="154">K1</text></g>
          <g class="box"><rect x="44" y="200" width="92" height="22" rx="4"/><text x="150" y="215">F1</text></g>
          <g id="motor"><circle cx="90" cy="285" r="34" class="m-body"/><g class="rotor"><path d="M90 285l0-24M90 285l21 12M90 285l-21 12"/></g><text x="90" y="290" class="m-t">M 3~</text></g>
          <path class="rail" d="M270 40V300"/><path class="rail n" d="M520 40V300"/><text class="ph" x="270" y="32">L</text><text class="ph" x="520" y="32">N</text>
          ${wire('r1a', 'M270 90H290')}${contact('S0', 290, 318, 90, true, 'S0 إيقاف')}${wire('r1b', 'M318 90H345')}
          ${contact('S1', 345, 375, 90, false, 'S1 تشغيل')}${wire('r1p1', 'M345 90V145')}${contact('K1a', 345, 375, 145, false, 'K1 13-14')}${wire('r1p2', 'M375 145V90')}
          ${wire('r1c', 'M375 90H400')}${contact('F1c', 400, 428, 90, true, 'F1 95-96')}${wire('r1d', 'M428 90H466')}
          <g class="coil" id="coil"><circle cx="480" cy="90" r="14"/><text x="480" y="94">K1</text></g>${wire('r1e', 'M494 90H520', 'n')}
          ${wire('r2a', 'M270 210H345')}${contact('K1b', 345, 375, 210, false, 'K1')}${wire('r2b', 'M375 210H467')}${lamp('H1', 480, 210, 'H1 تشغيل')}${wire('r2c', 'M493 210H520', 'n')}
          ${wire('r3a', 'M270 275H400')}${contact('F1d', 400, 428, 275, false, 'F1 97-98')}${wire('r3b', 'M428 275H467')}${lamp('H2', 480, 275, 'H2 عطل')}${wire('r3c', 'M493 275H520', 'n')}
        </svg>
        <div class="live-meters">
          <div><small>السرعة</small><b id="lvRpm">0</b><span>rpm</span><i class="gauge"><i id="lvRpmBar"></i></i></div>
          <div><small>تيار المحرك</small><b id="lvAmp">0.0</b><span>A</span><i class="gauge"><i id="lvAmpBar"></i></i></div>
        </div>
      </div>
      <div class="live-side card">
        <div class="live-btns">
          <button type="button" class="pb green" id="bS1" aria-label="S1 تشغيل (اضغط مطولاً)"><i></i>S1<br><small>تشغيل</small></button>
          <button type="button" class="pb red" id="bS0" aria-label="S0 إيقاف (اضغط مطولاً)"><i></i>S0<br><small>إيقاف</small></button>
          <button type="button" class="btn sm" id="bOL">⚠ حمل زائد</button>
        </div>
        <div class="live-eq" dir="ltr" aria-label="معادلة الملف"><span data-t="k">K1</span> = (<span data-t="s1">S1</span> + <span data-t="k1">K1</span>) · <span data-t="s0">¬S0</span> · <span data-t="f1">¬F1</span></div>
        <p class="live-say" id="lvSay" aria-live="polite"></p>
        <ol class="live-steps" id="lvSteps">
          <li data-s="1">اضغط S1: يصل التيار لملف K1</li><li data-s="2">K1 يجذب: تلامساته الرئيسية تغلق</li>
          <li data-s="3">الإمساك الذاتي: 13-14 يُبقي الملف بعد ترك الزر</li><li data-s="4">المحرك يتسارع: تيار البدء ~6 أضعاف</li><li data-s="5">S0 أو الأوفرلود يفتح الدائرة فيتوقف</li></ol>
        <a class="btn pri" href="classic.html">افتح اللوحة الكاملة في المحاكي ←</a>
      </div>
    </div>`;

  const svg = host.querySelector('svg'), $id = id => host.querySelector('#' + id);
  const S = { s1: false, s0: false, ol: false, k1: false, spd: 0, amp: 0, t0: 0, touched: false, shown: 0 };
  const IN = 8.2, RPM = 1450; // 4 kW motor
  const SAY = {
    idle: 'الدائرة جاهزة والتغذية موجودة. اضغط S1 مطولاً أو نقرة.',
    press: 'S1 مضغوط: التيار يمر من S0 ثم S1 ثم F1 إلى ملف K1، فيجذب الكونتاكتور.',
    inrush: 'لحظة البدء: المحرك واقف فيسحب تيار بدء حوالي 6 أضعاف تياره الاسمي، ثم ينزل وهو يتسارع.',
    run: 'المحرك يعمل. تلامس K1 13-14 موازٍ لـ S1 يمسك الملف بعد ترك الزر: هذا هو الإمساك الذاتي.',
    stop: 'S0 فتح دائرة الملف، فأفلت K1. المحرك لا يقف فوراً بل يتباطأ بالقصور الذاتي.',
    ol: 'الأوفرلود F1 فصل بسبب الحمل الزائد: 95-96 فتح الملف و 97-98 أضاء لمبة العطل H2. أزل السبب ثم اضغط Reset.',
  };

  function solve() {
    const k = (S.s1 || S.k1) && !S.s0 && !S.ol;
    if (k && !S.k1) S.t0 = performance.now();
    S.k1 = k;
    const live = {
      'r1a': 1, 'S0-a': 1, 'r1b': !S.s0, 'S1-a': !S.s0, 'r1p1': !S.s0, 'K1a-a': !S.s0, 'r1p2': !S.s0 && (S.s1 || S.k1), 'r1c': !S.s0 && (S.s1 || S.k1),
      'F1c-a': !S.s0 && (S.s1 || S.k1), 'r1d': k, 'r1e': k, 'r2a': 1, 'K1b-a': 1, 'r2b': k, 'r2c': k, 'r3a': 1, 'F1d-a': 1, 'r3b': S.ol, 'r3c': S.ol,
    };
    svg.querySelectorAll('.w').forEach(p => {
      const s = p.dataset.seg;
      const on = s.startsWith('in-') || s.startsWith('q-') ? 1 : s.startsWith('k-') || s.startsWith('f-') ? k : live[s];
      p.classList.toggle('live', !!on);
    });
    $id('S1').classList.toggle('closed', S.s1); $id('S0').classList.toggle('open', S.s0);
    $id('K1a').classList.toggle('closed', k); $id('K1b').classList.toggle('closed', k);
    $id('F1c').classList.toggle('open', S.ol); $id('F1d').classList.toggle('closed', S.ol);
    $id('kMain').classList.toggle('on', k); $id('coil').classList.toggle('on', k);
    $id('H1').classList.toggle('on', k); $id('H2').classList.toggle('on', S.ol);
    $id('bOL').textContent = S.ol ? '↺ Reset الأوفرلود' : '⚠ حمل زائد';
    const T = { k, s1: S.s1, k1: k, s0: !S.s0, f1: !S.ol };
    host.querySelectorAll('.live-eq [data-t]').forEach(e => e.classList.toggle('t1', !!T[e.dataset.t]));
    const step = S.ol || (S.s0 && S.spd > 0.02) ? 5 : k && S.spd > 0.6 ? (S.s1 ? 4 : 3) : k ? (S.s1 ? 2 : 3) : S.s1 ? 1 : 0;
    host.querySelectorAll('#lvSteps li').forEach(li => li.classList.toggle('on', +li.dataset.s === step));
    say();
  }
  function say() {
    const k = S.k1, inrush = k && performance.now() - S.t0 < 1400;
    $id('lvSay').textContent = S.ol ? SAY.ol : inrush ? SAY.inrush : k ? (S.s1 ? SAY.press : SAY.run) : S.spd > 0.02 ? SAY.stop : S.s1 ? SAY.press : SAY.idle;
  }

  // motor: speeds up in ~1.2 s, coasts down in ~2.5 s; current = inrush 6×In decaying with speed, plus load
  let raf = 0, last = 0, ang = 0, visible = false, lastSay = 0;
  const rotor = svg.querySelector('.rotor'), rpmEl = $id('lvRpm'), ampEl = $id('lvAmp'), rpmBar = $id('lvRpmBar'), ampBar = $id('lvAmpBar');
  function frame(t) {
    const dt = Math.min(0.3, (t - last) / 1000 || 0); last = t; // real time, so slow phones (few frames) keep the same speed
    S.spd = S.k1 ? Math.min(1, S.spd + dt / 1.2) : Math.max(0, S.spd - dt / 2.5);
    S.amp = S.k1 ? IN * (0.85 + 5.2 * Math.pow(1 - S.spd, 2)) : 0;
    ang = (ang + S.spd * dt * 900) % 360;
    rotor.setAttribute('transform', `rotate(${ang.toFixed(1)} 90 285)`);
    rpmEl.textContent = Math.round(S.spd * RPM); ampEl.textContent = S.amp.toFixed(1);
    rpmBar.style.width = S.spd * 100 + '%'; ampBar.style.width = Math.min(100, (S.amp / (IN * 6)) * 100) + '%';
    ampBar.classList.toggle('hot', S.amp > IN * 2);
    if (t - lastSay > 250) { lastSay = t; solve(); }
    raf = visible ? requestAnimationFrame(frame) : 0;
  }
  const wake = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const press = (key, v) => { S.touched = true; S[key] = v; solve(); wake(); };
  hold($id('bS1'), v => press('s1', v));
  hold($id('bS0'), v => press('s0', v));
  $id('bOL').onclick = () => { S.touched = true; S.ol = !S.ol; solve(); wake(); };

  // play a short demo the first time the panel is seen, unless the visitor already pressed something
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting; svg.classList.toggle('paused', !visible);
    if (visible) wake();
    if (visible && !S.shown++ && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      setTimeout(() => { if (S.touched) return; S.s1 = true; solve(); wake(); setTimeout(() => { if (!S.touched) { S.s1 = false; solve(); } }, 700); }, 900);
  }, { threshold: 0.35 }).observe(host);
  solve();
})();
