(() => {
  const M = Array.from({ length: 8 }, (_, i) => 'M0.' + i);
  const T = Array.from({ length: 8 }, (_, i) => 'T' + (i + 1));
  const C = ['C1', 'C2', 'C3', 'C4'];
  let scene, editor, mem, running = true, leds = [];

  function load(id) {
    scene = SCENES.find(s => s.id === id) || SCENES[0];
    mem = { bits: {}, timers: {} };
    $$('#sceneTabs button').forEach(b => b.classList.toggle('on', b.dataset.id === scene.id));
    const labels = {};
    [...scene.inputs, ...scene.outputs].forEach(([a, l]) => (labels[a] = l));
    editor = LadderEditor({
      el: $('#editor'), key: 'plc-' + scene.id, labels,
      examples: { ['الحل الجاهز: ' + scene.name]: scene.example },
      groups: [['المداخل I', scene.inputs.map(x => x[0])], ['المخارج Q', scene.outputs.map(x => x[0])], ['ذاكرة M', M], ['مؤقتات T', T], ['عدادات C', C]],
    });
    scene.mount($('#scene'));
    $('#task').textContent = '🎯 المهمة: ' + scene.task;

    const ctrls = $('#ctrls');
    ctrls.innerHTML = scene.inputs.filter(x => x[2] !== 'sensor').map(([a, l]) =>
      `<button class="pb ${/إيقاف/.test(l) ? 'red' : 'green'}" data-addr="${a}">${l}<small>${a}</small></button>`).join('');
    $$('[data-addr]', ctrls).forEach(b => hold(b, v => (mem.bits[b.dataset.addr] = v)));

    $('#io').innerHTML = [...scene.inputs, ...scene.outputs].map(([a, l]) =>
      `<div><span class="led ${a[0] === 'Q' ? 'amber' : ''}" data-io="${a}"></span><code>${a}</code> ${l}</div>`).join('');
    leds = $$('[data-io]').map(el => [el, el.dataset.io]);
    localStorage.setItem('plc-scene', scene.id);
  }

  $('#sceneTabs').innerHTML = SCENES.map(s => `<button data-id="${s.id}">${s.name}</button>`).join('');
  $('#sceneTabs').onclick = e => { const b = e.target.closest('button'); if (b) load(b.dataset.id); };
  $('#runBtn').onclick = e => {
    running = !running;
    e.target.textContent = running ? 'RUN ▶' : 'STOP ■';
    e.target.classList.toggle('on', running);
  };
  load(localStorage.getItem('plc-scene'));

  loop(dt => {
    scene.step(dt, mem);
    if (running) editor.live(mem, Ladder.scan(editor.program, mem, dt));
    else scene.outputs.forEach(([a]) => (mem.bits[a] = false));
    if (window.SFX) SFX.outputs('plc2d', scene.outputs.map(([a, l]) => ({ addr: a, label: l, on: mem.bits[a] })));
    scene.draw(mem);
    for (const [el, a] of leds) el.classList.toggle('on', !!mem.bits[a]);
  });
})();
