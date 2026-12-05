/* Ladder guide: every instruction explained in plain words, each with a small live rung you can drive with I0.0 / I0.1. */
(() => {
  const { NO, NC, rung } = Ladder;
  const P = a => ({ type: 'p', addr: a }), N = a => ({ type: 'n', addr: a }), CMP = (type, a, k) => ({ type, addr: a, k });
  const T = (ar, en) => (window.LANG === 'en' ? en : ar);

  // name, symbol, what it does, a real-life picture, the demo program and what to try.
  const ITEMS = [
    { sym: '┤ ├', name: ['تلامس مفتوح NO', 'Normally open contact (NO)'],
      what: ['يسأل: هل الإشارة موجودة؟ إذا كانت 1 يمرّ التيار عبره. مثل زر الجرس: لا يوصل إلا وأنت ضاغط عليه.', 'Asks: is the signal on? If it is 1, power passes through. Like a doorbell button: it only connects while you press it.'],
      try: ['اضغط مع الاستمرار على I0.0، تضيء Q0.0. اتركه فتنطفئ.', 'Hold I0.0 and Q0.0 lights. Let go and it goes off.'],
      prog: [rung([NO('I0.0')], 'coil', 'Q0.0')] },
    { sym: '┤/├', name: ['تلامس مغلق NC', 'Normally closed contact (NC)'],
      what: ['عكس السابق: يمرّ التيار عبره ما دامت الإشارة 0، وينقطع عندما تصبح 1. يُستخدم لزر الإيقاف والحمايات.', 'The opposite: power passes while the signal is 0 and stops when it becomes 1. Used for stop buttons and protections.'],
      try: ['Q0.0 مضاءة من البداية. اضغط I0.0 فتنطفئ.', 'Q0.0 is on from the start. Press I0.0 and it goes off.'],
      prog: [rung([NC('I0.0')], 'coil', 'Q0.0')] },
    { sym: '( )', name: ['ملف خرج', 'Output coil'],
      what: ['آخر السطر دائماً. إذا وصله التيار يصبح الخرج 1 (محرك، لمبة، كونتاكتور)، وإذا انقطع يرجع 0.', 'Always at the end of the rung. When power reaches it the output is 1 (a motor, lamp or contactor); when power stops it goes back to 0.'],
      try: ['I0.0 يشغّل Q0.0 مباشرة.', 'I0.0 drives Q0.0 directly.'],
      prog: [rung([NO('I0.0')], 'coil', 'Q0.0')] },
    { sym: 'AND / OR', name: ['التوالي AND والتوازي OR', 'Series AND, parallel OR'],
      what: ['تلامسان على التوالي = يجب أن يتحقق الشرطان معاً. تلامسان على التوازي = يكفي أحدهما.', 'Two contacts in series: both conditions must be true. Two in parallel: either one is enough.'],
      try: ['السطر 1: اضغط I0.0 و I0.1 معاً لتضيء Q0.0. السطر 2: أي زر يضيء Q0.1.', 'Rung 1: press I0.0 and I0.1 together to light Q0.0. Rung 2: either button lights Q0.1.'],
      prog: [rung([NO('I0.0'), NO('I0.1')], 'coil', 'Q0.0'), rung([[NO('I0.0'), NO('I0.1')]], 'coil', 'Q0.1')] },
    { sym: 'SEAL', name: ['دائرة التثبيت (تشغيل/إيقاف)', 'Seal-in (start/stop)'],
      what: ['أشهر دائرة: تلامس من الخرج نفسه يوازي زر التشغيل، فيبقى الخرج شغالاً بعد ترك الزر. زر الإيقاف NC يقطعه.', 'The classic circuit: a contact of the output itself in parallel with the start button keeps it on after you let go. The NC stop button breaks it.'],
      try: ['اضغط I0.0 (تشغيل) واتركه، يبقى Q0.0 شغالاً. اضغط I0.1 (إيقاف).', 'Tap I0.0 (start) and Q0.0 stays on. Tap I0.1 (stop).'],
      prog: [rung([[NO('I0.0'), NO('Q0.0')], NC('I0.1')], 'coil', 'Q0.0')] },
    { sym: '(S) (R)', name: ['Set و Reset', 'Set and Reset'],
      what: ['Set يجعل الخرج 1 ويتركه هكذا حتى لو انقطع الشرط. Reset وحده يرجعه 0. بديل مختصر لدائرة التثبيت.', 'Set makes the output 1 and leaves it there even when the condition goes away. Only Reset brings it back to 0. A short form of seal-in.'],
      try: ['ضغطة على I0.0 تثبّت Q0.0، وضغطة على I0.1 تلغيه.', 'A tap on I0.0 latches Q0.0, a tap on I0.1 clears it.'],
      prog: [rung([NO('I0.0')], 'set', 'Q0.0'), rung([NO('I0.1')], 'reset', 'Q0.0')] },
    { sym: '┤P├', name: ['حافة صاعدة P', 'Rising edge (P)'],
      what: ['يغلق لدورة مسح واحدة فقط لحظة تحوّل الإشارة من 0 إلى 1، مهما طال الضغط. مفيد لعدّ الضغطات أو لأمر يُنفّذ مرة واحدة.', 'Closes for exactly one scan at the moment the signal goes from 0 to 1, however long you hold. Good for counting presses or one-shot commands.'],
      try: ['كل ضغطة على I0.0 تزيد العداد C1 واحداً فقط، حتى لو ضغطت طويلاً. I0.1 يصفّره.', 'Each press of I0.0 adds exactly one to C1, even a long press. I0.1 clears it.'],
      prog: [rung([P('I0.0')], 'ctu', 'C1', 99), rung([NO('I0.1')], 'reset', 'C1')] },
    { sym: '┤N├', name: ['حافة هابطة N', 'Falling edge (N)'],
      what: ['مثل P لكن عند ترك الزر: يغلق دورة واحدة لحظة تحوّل الإشارة من 1 إلى 0.', 'Like P but on release: closes for one scan when the signal goes from 1 to 0.'],
      try: ['العداد يزيد عند ترك I0.0 وليس عند الضغط.', 'The counter goes up when you release I0.0, not when you press.'],
      prog: [rung([N('I0.0')], 'ctu', 'C1', 99), rung([NO('I0.1')], 'reset', 'C1')] },
    { sym: 'TON', name: ['مؤقت تأخير تشغيل TON', 'On-delay timer (TON)'],
      what: ['يبدأ العدّ عندما يصله التيار. بعد انتهاء الزمن يغلق تلامسه T1. إذا انقطع التيار قبلها يرجع للصفر.', 'Starts timing when power reaches it. When the time is up its contact T1 closes. If power drops before that, it goes back to zero.'],
      try: ['اضغط مع الاستمرار على I0.0 ثلاث ثوانٍ، تضيء Q0.0. اتركه قبلها فيبدأ من جديد.', 'Hold I0.0 for 3 s and Q0.0 lights. Let go early and it starts again.'],
      prog: [rung([NO('I0.0')], 'ton', 'T1', 3), rung([NO('T1')], 'coil', 'Q0.0')] },
    { sym: 'TOF', name: ['مؤقت تأخير فصل TOF', 'Off-delay timer (TOF)'],
      what: ['تلامسه يغلق فوراً مع الدخل، وعند انقطاع الدخل يبقى مغلقاً مدة الزمن ثم يفتح. مثل مروحة حمّام تكمل بعد إطفاء النور.', 'Its contact closes at once with the input; when the input drops it stays closed for the set time, then opens. Like a bathroom fan that runs on after the light goes off.'],
      try: ['اضغط I0.0 واتركه: Q0.0 تبقى 3 ثوانٍ ثم تنطفئ.', 'Tap I0.0: Q0.0 stays on for 3 s after you let go.'],
      prog: [rung([NO('I0.0')], 'tof', 'T1', 3), rung([NO('T1')], 'coil', 'Q0.0')] },
    { sym: 'TP', name: ['مؤقت نبضة TP', 'Pulse timer (TP)'],
      what: ['عند كل ضغطة يعطي خرجاً بطول ثابت، سواء ضغطت لحظة أو طويلاً.', 'Every press gives an output of a fixed length, whether you tap or hold.'],
      try: ['ضغطة سريعة على I0.0 تضيء Q0.0 ثانيتين كاملتين.', 'A quick tap on I0.0 lights Q0.0 for a full 2 s.'],
      prog: [rung([NO('I0.0')], 'tp', 'T1', 2), rung([NO('T1')], 'coil', 'Q0.0')] },
    { sym: 'TONR', name: ['مؤقت تراكمي TONR', 'Retentive timer (TONR)'],
      what: ['مثل TON لكنه يحفظ الزمن عند انقطاع الدخل ويكمل منه لاحقاً. لا يُصفَّر إلا بـ Reset. يُستخدم لعدّاد ساعات تشغيل المحرك.', 'Like TON but keeps the elapsed time when the input drops and carries on later. Only Reset clears it. Used for motor running-hour meters.'],
      try: ['اضغط I0.0 على دفعات، الزمن يتجمّع حتى 4 ثوانٍ. I0.1 يصفّره.', 'Hold I0.0 in bursts; the time adds up to 4 s. I0.1 clears it.'],
      prog: [rung([NO('I0.0')], 'tonr', 'T1', 4), rung([NO('T1')], 'coil', 'Q0.0'), rung([NO('I0.1')], 'reset', 'T1')] },
    { sym: 'CTU', name: ['عداد تصاعدي CTU', 'Up counter (CTU)'],
      what: ['يزيد واحداً عند كل تحوّل لدخله من 0 إلى 1. عندما يصل إلى القيمة PV يغلق تلامسه C1.', 'Adds one on every 0-to-1 change of its input. When it reaches the preset PV its contact C1 closes.'],
      try: ['اضغط I0.0 خمس مرات فتضيء Q0.0. I0.1 يصفّر العداد.', 'Press I0.0 five times and Q0.0 lights. I0.1 clears the counter.'],
      prog: [rung([NO('I0.0')], 'ctu', 'C1', 5), rung([NO('C1')], 'coil', 'Q0.0'), rung([NO('I0.1')], 'reset', 'C1')] },
    { sym: 'CTD', name: ['عداد تنازلي CTD', 'Down counter (CTD)'],
      what: ['يبدأ من القيمة PV وينقص واحداً مع كل ضغطة. عند الصفر يغلق تلامسه. Reset يعيده للقيمة. مثل عدّاد قطع متبقية في كرتونة.', 'Starts at PV and takes one off on every press. At zero its contact closes. Reset loads PV again. Like counting the parts left in a box.'],
      try: ['اضغط I0.0 ثلاث مرات حتى يصل إلى 0 فتضيء Q0.0. I0.1 يعيد التحميل.', 'Press I0.0 three times until it reaches 0 and Q0.0 lights. I0.1 reloads it.'],
      prog: [rung([NO('I0.0')], 'ctd', 'C1', 3), rung([NO('C1')], 'coil', 'Q0.0'), rung([NO('I0.1')], 'reset', 'C1')] },
    { sym: '[ > ]', name: ['المقارنة > < =', 'Compare > < ='],
      what: ['تلامس يغلق حسب قيمة مؤقت أو عداد: أكبر من، أصغر من، أو يساوي رقماً. مفيد لمراحل متعددة من عداد واحد.', 'A contact that closes on the value of a timer or counter: greater than, less than, or equal to a number. Handy for several stages from one counter.'],
      try: ['اضغط I0.0 عدة مرات: بعد 3 تضيء Q0.0 (C1 > 3)، وعند 2 بالضبط تضيء Q0.1.', 'Press I0.0 a few times: past 3, Q0.0 lights (C1 > 3); at exactly 2, Q0.1 lights.'],
      prog: [rung([NO('I0.0')], 'ctu', 'C1', 99), rung([CMP('gt', 'C1', 3)], 'coil', 'Q0.0'), rung([CMP('eq', 'C1', 2)], 'coil', 'Q0.1'), rung([NO('I0.1')], 'reset', 'C1')] },
  ];

  window.LADDER_GUIDE = ITEMS; // also read by the assistant on other pages
  if (!document.querySelector('#toc')) return;

  const SYM = { no: '┤ ├', nc: '┤/├', p: '┤P├', n: '┤N├', gt: '[ > ]', lt: '[ < ]', eq: '[ = ]', coil: '( )', set: '(S)', reset: '(R)', ton: 'TON', tof: 'TOF', tp: 'TP', tonr: 'TONR', ctu: 'CTU', ctd: 'CTD' };
  const elHtml = e => `<span class="el"><span class="sym">${SYM[e.type]}</span><b>${e.addr}</b>${e.k != null ? `<small>${SYM[e.type].replace(/[[\] ]/g, '')} ${e.k}</small>` : ''}</span>`;
  const outHtml = o => `<span class="out"><span class="sym">${SYM[o.type]}</span><b>${o.addr}</b>${o.preset ? `<small>${/^ct/.test(o.type) ? 'PV ' : ''}${o.preset}${/^ct/.test(o.type) ? '' : ' s'}</small><i class="acc"></i>` : ''}</span>`;
  const rungHtml = r => `<div class="rung"><div class="rail"></div><div class="cols">${r.cols.map(c => `<div class="col ${c.length > 1 ? 'par' : ''}">${c.map(elHtml).join('')}</div>`).join('')}</div><div class="line"></div>${outHtml(r.out)}<div class="rail"></div></div>`;

  const cards = ITEMS.map((it, i) => {
    const q = new Set(), ins = new Set(['I0.0']);
    it.prog.forEach(r => { if (/^Q/.test(r.out.addr)) q.add(r.out.addr); r.cols.flat().forEach(e => /^I/.test(e.addr) && ins.add(e.addr)); });
    return { it, i, mem: { bits: {}, timers: {} }, q: [...q], ins: [...ins] };
  });
  $('#toc').innerHTML = cards.map(c => `<a href="#g${c.i}"><span class="sym">${c.it.sym}</span>${T(...c.it.name)}</a>`).join('');
  $('#list').innerHTML = cards.map(c => `
    <article class="card lg-card" id="g${c.i}">
      <h2><span class="lg-sym">${c.it.sym}</span> ${T(...c.it.name)}</h2>
      <p>${T(...c.it.what)}</p>
      <div class="lg-demo"><div class="lg-prog">${c.it.prog.map(rungHtml).join('')}</div>
        <div class="lg-io">${c.ins.map(a => `<button class="btn sm lg-in" data-a="${a}">${a}</button>`).join('')}
          ${c.q.map(a => `<span class="lg-lamp" data-q="${a}"><i></i>${a}</span>`).join('')}</div></div>
      <p class="muted lg-try">👉 ${T(...c.it.try)}</p>
    </article>`).join('');
  cards.forEach(c => {
    c.el = $('#g' + c.i);
    $$('.lg-in', c.el).forEach(b => hold(b, v => (c.mem.bits[b.dataset.a] = v)));
    c.rungs = $$('.rung', c.el).map(r => ({ els: $$('.el', r), out: $('.out', r), acc: $('.acc', r) }));
    c.lamps = $$('.lg-lamp', c.el);
  });

  loop(dt => cards.forEach(c => {
    const st = Ladder.scan(c.it.prog, c.mem, dt);
    c.it.prog.forEach((r, ri) => {
      const s = st[ri], ref = c.rungs[ri]; let k = 0;
      r.cols.forEach((col, ci) => col.forEach((e, ei) => {
        const b = ref.els[k++], on = s.els[ci][ei];
        b.classList.toggle('closed', on); b.classList.toggle('flow', on && (ci ? s.colStates[ci - 1] : true));
      }));
      ref.out.classList.toggle('on', s.power);
      if (ref.acc) { const t = c.mem.timers[r.out.addr]; ref.acc.textContent = t ? (/^ct/.test(r.out.type) ? t.acc : t.acc.toFixed(1)) : ''; }
    });
    c.lamps.forEach(l => l.classList.toggle('on', !!c.mem.bits[l.dataset.q]));
  }));
})();
