/* Home hero: the PLC runs a real-looking cycle on the robot line photo.
   I0.0 body arrived -> Q0.0 welding robots (sparks on the photo) -> Q0.1 conveyor moves the body on -> repeat.
   The I/O chips, the signal wires and the PLC card follow the same state; runs only while the hero is on screen. */
(function () {
  const hero = document.getElementById('heroArt'); if (!hero || !hero.classList.contains('hero-photo')) return;
  const step = hero.querySelector('.hp-step');
  const STEPS = [ // [inputs/outputs on, PLC card text, seconds]
    [[], 'انتظار هيكل جديد · RUN', 1.2],
    [['i0'], 'I0.0 = 1: وصل الهيكل', 1.2],
    [['i0', 'q0'], 'Q0.0 = 1: اللحام يعمل', 3.2],
    [['q1'], 'Q0.1 = 1: السير ينقل الهيكل', 2.4],
  ];
  let i = 0, timer = 0, visible = false;
  const show = () => {
    const [on, text] = STEPS[i];
    ['i0', 'q0', 'q1'].forEach(k => hero.classList.toggle('on-' + k, on.includes(k)));
    step.textContent = text;
  };
  const next = () => { show(); timer = setTimeout(() => { i = (i + 1) % STEPS.length; next(); }, STEPS[i][2] * 1000); };
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting === visible) return; visible = e.isIntersecting;
    if (visible) next(); else clearTimeout(timer);
  })).observe(hero);
})();
