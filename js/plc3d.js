(() => {
  if (!window.THREE || !THREE.OrbitControls) { $('#task').textContent = 'تعذّر تحميل three.js من المجلد vendor/three — تأكد أن المجلد موجود بجانب الصفحة.'; return; }
  const M = Array.from({ length: 16 }, (_, i) => `M${i >> 3}.${i & 7}`);
  const T = Array.from({ length: 8 }, (_, i) => 'T' + (i + 1));
  const C = ['C1', 'C2', 'C3', 'C4'];
  const K = Kit3D($('#view3d'));
  let sc, st, view, editor, mem, running = true, leds = [], keyMap = {};

  function load(id) {
    sc = SCENES3D.find(s => s.id === id) || SCENES3D[0];
    st = sc.init(); mem = { bits: {}, timers: {} };
    $$('#sceneTabs button').forEach(b => b.classList.toggle('on', b.dataset.id === sc.id));
    const labels = {};
    [...sc.inputs, ...sc.outputs].forEach(([a, l]) => (labels[a] = l));
    editor = LadderEditor({
      el: $('#editor'), key: 'plc3d-' + sc.id, labels,
      examples: { ['الحل الجاهز: ' + sc.name]: sc.example },
      groups: [['المداخل I', sc.inputs.map(x => x[0])], ['المخارج Q', sc.outputs.map(x => x[0])], ['ذاكرة M', M], ['مؤقتات T', T], ['عدادات C', C]],
    });
    K.clear(); view = sc.build(K, st); K.view(...sc.cam);
    $('#task').textContent = '🎯 ' + sc.task;

    const ops = sc.inputs.filter(x => x[2] !== 'sensor');
    $('#ctrls').innerHTML = ops.map(([a, l, k], i) =>
      `<button class="pb ${/إيقاف/.test(l) ? 'red' : 'green'} ${k}" data-addr="${a}" data-k="${k}">${l}<small>${a} · ${i + 1}</small></button>`).join('');
    keyMap = {};
    ops.forEach(([a], i) => (keyMap[String(i + 1)] = a));
    Object.entries(sc.keys || {}).forEach(([k, a]) => (keyMap[k] = a));
    $$('#ctrls [data-addr]').forEach(b => {
      if (b.dataset.k === 'switch') b.onclick = () => { mem.bits[b.dataset.addr] = !mem.bits[b.dataset.addr]; b.classList.toggle('on', mem.bits[b.dataset.addr]); };
      else hold(b, v => (mem.bits[b.dataset.addr] = v));
    });
    $('#sceneCtrls').innerHTML = (sc.controls || []).map((c, i) => c.range
      ? `<label>${c.label} <input type="range" data-c="${i}" min="${c.min}" max="${c.max}" step="${c.step}" value="${st[c.range]}"></label>`
      : `<button class="btn sm ${c.toggle && st[c.toggle] ? 'on' : ''}" data-c="${i}">${c.label}</button>`).join('');
    $$('#sceneCtrls [data-c]').forEach(el => {
      const c = sc.controls[+el.dataset.c];
      if (c.range) el.oninput = () => (st[c.range] = +el.value);
      else el.onclick = () => { if (c.act) c.act(st); else { st[c.toggle] = !st[c.toggle]; el.classList.toggle('on', st[c.toggle]); } };
    });
    $('#io').innerHTML = [...sc.inputs, ...sc.outputs].map(([a, l]) => `<div><span class="led ${a[0] === 'Q' ? 'amber' : ''}" data-io="${a}"></span><code>${a}</code> <button type="button" class="linkish" data-info="${a}">${l}</button></div>`).join('');
    info(sc.inputs[0][0]);
    leds = $$('#io [data-io]').map(el => [el, el.dataset.io]);
    localStorage.setItem('plc3d-scene', sc.id);
  }

  // Press an input or output name: what device it usually is and how its terminals are wired to the PLC.
  function info(a) {
    const [, l, k] = [...sc.inputs, ...sc.outputs].find(x => x[0] === a);
    $('#devInfo').innerHTML = `<b>${a} — ${l}</b>` + PartInfo.device(PartInfo.guess(a, l, k)) + '<p class="muted" style="font-size:.8rem">اضغط اسم أي مدخل أو مخرج لشرحه. القطع في المشهد ثابتة؛ لإضافة قطع وتعديلها افتح <a href="factory.html" target="_blank" rel="noopener">مصنع 3D</a> أو <a href="plcwire.html" target="_blank" rel="noopener">توصيل PLC</a>.</p>';
  }
  $('#io').addEventListener('click', e => { const b = e.target.closest('[data-info]'); if (b) info(b.dataset.info); });

  // Number keys (and scene keys like A / L for two-hand press) hold the mapped input while pressed.
  const held = new Set();
  addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    const a = keyMap[e.key.toLowerCase()]; if (!a || held.has(a)) return;
    held.add(a);
    const inp = sc.inputs.find(x => x[0] === a);
    if (inp && inp[2] === 'switch') { mem.bits[a] = !mem.bits[a]; $(`#ctrls [data-addr="${a}"]`)?.classList.toggle('on', mem.bits[a]); }
    else mem.bits[a] = true;
  });
  addEventListener('keyup', e => {
    const a = keyMap[e.key.toLowerCase()]; if (!a) return;
    held.delete(a);
    const inp = sc.inputs.find(x => x[0] === a);
    if (!inp || inp[2] !== 'switch') mem.bits[a] = false;
  });

  $('#sceneTabs').innerHTML = SCENES3D.map(s => `<button data-id="${s.id}">${s.name}</button>`).join('');
  $('#sceneTabs').onclick = e => { const b = e.target.closest('button'); if (b) load(b.dataset.id); };
  $('#runBtn').onclick = e => { running = !running; e.target.textContent = running ? 'RUN ▶' : 'STOP ■'; e.target.classList.toggle('on', running); };
  load(params.get('scene') || localStorage.getItem('plc3d-scene'));

  loop(dt => {
    sc.step(st, dt, mem);
    if (running) editor.live(mem, Ladder.scan(editor.program, mem, dt));
    else sc.outputs.forEach(([a]) => (mem.bits[a] = false));
    if (window.SFX) SFX.outputs('plc3d-' + sc.id, sc.outputs.map(([a, l]) => ({ addr: a, label: l, on: mem.bits[a] })));
    sc.draw(K, view, st, mem, dt);
    K.render();
    for (const [el, a] of leds) el.classList.toggle('on', !!mem.bits[a]);
  });
  window.plc3dDebug = { get st() { return st; }, get mem() { return mem; }, load };
  // Step by step for the page's assistant (js/coach.js): load or write the program, RUN, then try each input of the scene;
  // the control to use next glows. Inputs already tried on this scene are remembered until another scene is opened.
  const seen = new Set(); let seenOf = '';
  const glowOn = sel => { const el = sel && document.querySelector(sel); document.querySelectorAll('.as-glow').forEach(x => x !== el && x.classList.remove('as-glow')); if (el) el.classList.add('as-glow'); };
  window.assistAll = () => {
    if (seenOf !== sc.id) { seen.clear(); seenOf = sc.id; }
    sc.inputs.forEach(([a]) => mem.bits[a] && seen.add(a));
    if (!editor.program.some(r => r.out && r.out.addr)) return [{ kind: 'do', text: 'اختر «الحل الجاهز» من قائمة الأمثلة، أو اكتب برنامج Ladder بنفسك', why: sc.task, el: '#editor select.ex' }];
    if (!running) return [{ kind: 'do', text: 'اضغط RUN ليشغّل الـ PLC البرنامج', why: 'في وضع STOP لا ينفّذ الـ PLC البرنامج، فلا يتحرك شيء في المشهد.', el: '#runBtn' }];
    const nx = sc.inputs.find(([a]) => !seen.has(a));
    if (nx) return [{ kind: 'do', text: `اضغط «${nx[1]}» (${nx[0]}) في لوحة المشغّل`, why: `راقب لمبة ${nx[0]} في «المداخل والمخارج»: ماذا يفعل البرنامج عندما يصله هذا المدخل؟`, el: `#ctrls [data-addr="${nx[0]}"]` }];
    return [{ kind: 'done', text: 'جرّبت كل مداخل المشهد 🎉', why: 'غيّر البرنامج وجرّب فكرتك، أو افتح مشهداً آخر.' }];
  };
  setInterval(() => { if (!document.hidden) { const s = window.assistAll()[0]; glowOn(s && s.el); } }, 500);
})();
