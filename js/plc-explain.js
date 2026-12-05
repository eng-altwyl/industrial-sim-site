/* Explains a Ladder program while it is being designed: what each rung does in words, why it is built that way
   (seal-in, interlock, stop in series, timers, counters, SET/RESET, edges, compare), how the same rung reads in the
   chosen language (LAD / FBD / ST), and design warnings. PlcExplain.html(program, labels, lang) -> HTML.
   Every sentence is written in Arabic and English (T(arabic, english)); the site language picks one. Address labels
   (written in Arabic in the scenes) go through the page translator (window.i18n) in English mode. */
(function (root) {
  const PlcLang = root.PlcLang || (typeof require === 'function' && require('./plc-lang.js'));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isTC = a => /^(T|KT|C)\d/.test(a || '');
  const STOPISH = /إيقاف|stop|طوارئ|أوفرلود|حراري|overload|estop/i;
  const EN = () => root.LANG === 'en';
  const T = (ar, en) => (EN() ? en : ar);
  const lab = s => (EN() && root.i18n ? root.i18n(s) : s);

  function explain(prog, labels = {}, lang = 'lad') {
    const name = a => (labels[a] ? `<b>${esc(a)}</b> <span>(${esc(lab(labels[a]))})</span>` : `<b>${esc(a)}</b>`);
    const coils = {}; prog.forEach((r, i) => r.out && (coils[r.out.addr] ||= []).push(i));
    const lit = e => {
      if (/^(gt|lt|eq)$/.test(e.type)) return T(`قيمة ${name(e.addr)} ${{ gt: 'أكبر من', lt: 'أصغر من', eq: 'تساوي' }[e.type]} ${esc(e.k)}`, `${name(e.addr)} value ${{ gt: 'greater than', lt: 'less than', eq: 'equal to' }[e.type]} ${esc(e.k)}`);
      if (e.type === 'p') return T(`لحظة تحوّل ${name(e.addr)} من 0 إلى 1`, `the moment ${name(e.addr)} goes from 0 to 1`);
      if (e.type === 'n') return T(`لحظة تحوّل ${name(e.addr)} من 1 إلى 0`, `the moment ${name(e.addr)} goes from 1 to 0`);
      if (EN()) { const w = isTC(e.addr) ? (/^C/.test(e.addr) ? 'counter reached' : 'timer done') : 'on'; return e.type === 'nc' ? `${name(e.addr)} not ${w}` : `${name(e.addr)} ${w}`; }
      const what = isTC(e.addr) ? (/^C/.test(e.addr) ? 'وصل العداد' : 'انتهى زمن المؤقت') : 'يعمل';
      return e.type === 'nc' ? `${name(e.addr)} لا ${what === 'يعمل' ? 'يعمل' : what.replace('وصل', 'يصل').replace('انتهى', 'ينتهِ')}` : `${name(e.addr)} ${what}`;
    };
    const words = r => !r.cols.length ? T('دائماً (سطر بدون شروط)', 'always (a rung with no conditions)') : r.cols.map(c => (c.length > 1 ? `(${c.map(lit).join(` <i>${T('أو', 'or')}</i> `)})` : lit(c[0]))).join(` <i>${T('و', 'and')}</i> `);

    const ins = new Set(), outs = new Set(), mems = new Set(), tcs = new Set();
    prog.forEach(r => { r.cols.flat().forEach(e => (/^[IS]|^B/.test(e.addr) && !coils[e.addr] ? ins : /^M|^KA/.test(e.addr) ? mems : isTC(e.addr) ? tcs : outs).add(e.addr)); r.out && (isTC(r.out.addr) ? tcs : /^M|^KA/.test(r.out.addr) ? mems : outs).add(r.out.addr); });

    const LANG = {
      lad: { t: 'Ladder (LAD)', how: T('التلامسات المتتالية في نفس السطر = <b>AND</b>، والفروع المتوازية = <b>OR</b>، والتلامس المغلق ┤/├ = <b>NOT</b>. الملف في آخر السطر يأخذ النتيجة.', 'Contacts in series on the same rung = <b>AND</b>, parallel branches = <b>OR</b>, and the closed contact ┤/├ = <b>NOT</b>. The coil at the end of the rung takes the result.') },
      fbd: { t: T('FBD (البوابات)', 'FBD (gates)'), how: T('كل مجموعة متوازية تصبح بوابة <b>≥1</b> (OR)، والتوالي بوابة <b>&amp;</b> (AND)، والدائرة الصغيرة على المدخل = <b>NOT</b>. المؤقت والعداد صناديق لها مداخل IN/PT أو CU/PV.', 'Each parallel group becomes a <b>≥1</b> gate (OR), series becomes a <b>&amp;</b> gate (AND), and the small circle on an input = <b>NOT</b>. Timers and counters are boxes with inputs IN/PT or CU/PV.') },
      st: { t: T('ST (النص)', 'ST (text)'), how: T('السطر يصبح تعبيراً: <code>:=</code> للإسناد، <code>AND / OR / NOT</code> للمنطق، <code>IF … THEN … END_IF</code> لـ SET/RESET، والمؤقت يُستدعى كدالة <code>T1(IN := …, PT := T#5S)</code>.', 'The rung becomes an expression: <code>:=</code> for assignment, <code>AND / OR / NOT</code> for logic, <code>IF … THEN … END_IF</code> for SET/RESET, and a timer is called like a function <code>T1(IN := …, PT := T#5S)</code>.') },
      bool: { t: T('جبر بولياني', 'Boolean algebra'), how: T('<b>·</b> = AND، <b>+</b> = OR، <b>¬</b> = NOT. هذه الطريقة لتبسيط الدائرة والتفكير فيها قبل رسمها.', '<b>·</b> = AND, <b>+</b> = OR, <b>¬</b> = NOT. This is how to simplify the circuit and think about it before drawing it.') },
    }[lang] || {};
    const code = (r, i) => {
      if (lang === 'st') { const s = PlcLang.st([r]).split('\n').filter(l => l && !l.startsWith('(*') && !/^(VAR|END_VAR|  \w+ : )/.test(l)); return `<pre class="ex-code" dir="ltr">${esc(s.join('\n'))}</pre>`; }
      if (lang === 'bool' || lang === 'fbd') return `<pre class="ex-code" dir="ltr">${esc(PlcLang.bool(r))}</pre>`;
      return '';
    };

    const why = (r, i) => {
      const o = r.out, notes = [], flat = r.cols.flat();
      if (!o) return [T('هذا السطر بلا خرج: أكمل بملف أو مؤقت أو عداد.', 'This rung has no output: finish it with a coil, timer or counter.')];
      const self = r.cols.some(c => c.length > 1 && c.some(e => e.addr === o.addr && e.type === 'no'));
      if (self && o.type === 'coil') notes.push(T(`<b>إمساك ذاتي:</b> تلامس ${name(o.addr)} نفسه على التوازي مع زر التشغيل، فعندما يعمل يغذي نفسه ويبقى يعمل بعد ترك الزر. هذه «ذاكرة» بدون SET/RESET.`, `<b>Seal-in:</b> a contact of ${name(o.addr)} itself in parallel with the start button, so once on it feeds itself and stays on after the button is released. This is "memory" without SET/RESET.`));
      const stops = flat.filter(e => e.type === 'nc' && !coils[e.addr] && STOPISH.test(labels[e.addr] || ''));
      if (stops.length) notes.push(T(`<b>الإيقاف على التوالي:</b> ${stops.map(e => name(e.addr)).join(' و ')} بتلامس NC بعد كل شيء، فيقطع السطر مهما كانت حالة التشغيل؛ لذلك <b>الإيقاف يغلب</b> إذا ضُغط الزران معاً، وهذا التصميم الآمن.`, `<b>Stop in series:</b> ${stops.map(e => name(e.addr)).join(' and ')} with an NC contact after everything, so it cuts the rung whatever the start state; that is why <b>stop wins</b> if both buttons are pressed, which is the safe design.`));
      flat.filter(e => e.type === 'nc' && coils[e.addr] && e.addr !== o.addr && !isTC(e.addr)).forEach(e => {
        const other = prog[coils[e.addr][0]], mutual = other && other.cols.flat().some(x => x.type === 'nc' && x.addr === o.addr);
        notes.push(mutual ? T(`<b>تعشيق:</b> NC ${name(e.addr)} هنا و NC ${name(o.addr)} في سطره، فلا يعمل الاثنان معاً أبداً (يمنع القصر بين الأوجه أو حركتين متعاكستين).`, `<b>Interlock:</b> NC ${name(e.addr)} here and NC ${name(o.addr)} in its rung, so the two never run together (prevents a phase-to-phase short or two opposite movements).`)
          : T(`<b>شرط منع:</b> ${name(o.addr)} لا يعمل ما دام ${name(e.addr)} يعمل.`, `<b>Blocking condition:</b> ${name(o.addr)} cannot run while ${name(e.addr)} is on.`));
      });
      flat.filter(e => e.type === 'no' && coils[e.addr] && e.addr !== o.addr && !isTC(e.addr) && /^(K|Q)/.test(e.addr) && /^(K|Q)/.test(o.addr)).forEach(e =>
        notes.push(T(`<b>سماحية / تتابع:</b> ${name(o.addr)} يحتاج أن يكون ${name(e.addr)} يعمل أولاً، وإذا توقف ${name(e.addr)} يتوقف معه.`, `<b>Permissive / sequence:</b> ${name(o.addr)} needs ${name(e.addr)} to be on first, and if ${name(e.addr)} stops it stops too.`)));
      if (/^(ton|tof|tp|tonr)$/.test(o.type)) notes.push({
        ton: T(`<b>مؤقت تأخير تشغيل:</b> يبدأ العد ما دام السطر متحققاً، وبعد ${o.preset} ث يغلق تلامس ${name(o.addr)}. إذا انقطع السطر قبل ذلك يرجع للصفر.`, `<b>On-delay timer:</b> counts while the rung is true, and after ${o.preset} s the contact of ${name(o.addr)} closes. If the rung drops before that it returns to zero.`),
        tof: T(`<b>مؤقت تأخير فصل:</b> تلامس ${name(o.addr)} يغلق فوراً، ويبقى ${o.preset} ث بعد انقطاع السطر.`, `<b>Off-delay timer:</b> the contact of ${name(o.addr)} closes at once, and stays closed ${o.preset} s after the rung drops.`),
        tp: T(`<b>مؤقت نبضة:</b> يعطي نبضة ثابتة ${o.preset} ث عند كل تحقق للسطر.`, `<b>Pulse timer:</b> gives a fixed ${o.preset} s pulse each time the rung becomes true.`),
        tonr: T(`<b>مؤقت تراكمي:</b> يجمع الزمن على دفعات حتى ${o.preset} ث، ويحتاج RESET ليُصفّر.`, `<b>Retentive timer:</b> adds up time in bursts up to ${o.preset} s, and needs RESET to clear.`),
      }[o.type]);
      if (/^ct/.test(o.type)) notes.push(T(`<b>عداد ${o.type === 'ctu' ? 'تصاعدي' : 'تنازلي'}:</b> يعد كل تحوّل للسطر من 0 إلى 1 (لا يعد الزمن)، وعند ${o.type === 'ctu' ? 'الوصول إلى' : 'النزول من'} ${o.preset} يتغير تلامس ${name(o.addr)}.`, `<b>${o.type === 'ctu' ? 'Up' : 'Down'} counter:</b> counts every change of the rung from 0 to 1 (it does not count time), and on ${o.type === 'ctu' ? 'reaching' : 'counting down from'} ${o.preset} the contact of ${name(o.addr)} changes.`));
      if (o.type === 'set') notes.push(T(`<b>SET:</b> يثبت ${name(o.addr)} على 1 حتى سطر RESET. مناسب لعملية تبدأ بحدث وتنتهي بحدث آخر.`, `<b>SET:</b> latches ${name(o.addr)} at 1 until a RESET rung. Suits a process that starts on one event and ends on another.`));
      if (o.type === 'reset') {
        const setRows = (coils[o.addr] || []).filter(j => prog[j].out.type === 'set');
        notes.push(T(`<b>RESET:</b> يرجع ${name(o.addr)} إلى 0${setRows.length ? (setRows.some(j => j < i) ? '. ولأنه بعد سطر SET، <b>الإيقاف يغلب</b> عند التعارض (السطر الأخير له الكلمة الأخيرة).' : '. انتبه: سطر SET بعده، فالتشغيل يغلب عند التعارض.') : '.'}`,
          `<b>RESET:</b> returns ${name(o.addr)} to 0${setRows.length ? (setRows.some(j => j < i) ? '. Because it comes after the SET rung, <b>stop wins</b> on a conflict (the last rung has the last word).' : '. Careful: the SET rung comes after it, so start wins on a conflict.') : '.'}`));
      }
      if (flat.some(e => e.type === 'p' || e.type === 'n')) notes.push(T('<b>حافة:</b> التلامس يغلق لدورة مسح واحدة فقط، فالضغطة الطويلة تُحسب مرة واحدة.', '<b>Edge:</b> the contact closes for one scan only, so a long press counts once.'));
      if (flat.some(e => /^(gt|lt|eq)$/.test(e.type))) notes.push(T('<b>مقارنة:</b> تقرأ القيمة الحالية للعداد أو المؤقت، فتصنع مراحل كثيرة من عداد واحد.', '<b>Compare:</b> reads the current value of the counter or timer, so one counter can make many stages.'));
      if (!notes.length) notes.push(T('سطر منطقي مباشر: الخرج يتبع الشروط فوراً بدون ذاكرة.', 'A direct logic rung: the output follows the conditions at once, with no memory.'));
      return notes;
    };

    const warn = [];
    Object.entries(coils).forEach(([a, rows]) => { const plain = rows.filter(i => prog[i].out.type === 'coil'); if (plain.length > 1) warn.push(T(`${name(a)} مكتوب كملف عادي في الأسطر ${plain.map(i => i + 1).join(' و ')}: الـ PLC ينفذ الأسطر بالترتيب، فالسطر الأخير يلغي ما قبله. اجمع الشروط في سطر واحد (توازي).`, `${name(a)} is written as a normal coil on rungs ${plain.map(i => i + 1).join(' and ')}: the PLC runs the rungs in order, so the last rung cancels the ones before. Combine the conditions in one rung (parallel).`)); if (plain.length && rows.length > plain.length) warn.push(T(`${name(a)} له ملف عادي و SET/RESET معاً: الملف العادي يكتب كل دورة ويلغي SET. استخدم طريقة واحدة.`, `${name(a)} has a normal coil and SET/RESET together: the normal coil writes every scan and cancels SET. Use one method.`)); });
    prog.forEach((r, i) => { if (r.out && !r.cols.length && r.out.type === 'coil') warn.push(T(`السطر ${i + 1}: ملف بدون أي شرط، سيعمل دائماً.`, `Rung ${i + 1}: a coil with no condition will always be on.`)); });
    prog.forEach(r => r.cols.flat().forEach(e => { if (/^(T|KT)\d/.test(e.addr) && !coils[e.addr]) warn.push(T(`التلامس ${name(e.addr)} مستخدم لكن لا يوجد سطر يشغّل هذا المؤقت.`, `Contact ${name(e.addr)} is used but no rung runs this timer.`)); }));

    const VERB = EN() ? { coil: 'is on', set: 'is latched (SET)', reset: 'is cleared (RESET)', ton: 'starts counting', tof: 'is on with an off delay', tp: 'gives a pulse', tonr: 'adds up time', ctu: 'counts up', ctd: 'counts down' }
      : { coil: 'يعمل', set: 'يُثبَّت (SET)', reset: 'يُلغى (RESET)', ton: 'يبدأ العد', tof: 'يعمل ويتأخر في الفصل', tp: 'يعطي نبضة', tonr: 'يجمع الزمن', ctu: 'يعد للأعلى', ctd: 'يعد للأسفل' };
    const rungs = prog.map((r, i) => `<li class="ex-rung"><div class="ex-what"><span class="ex-n">${i + 1}</span>${r.out ? `${name(r.out.addr)} ${VERB[r.out.type] || ''} ${T('عندما', 'when')}: ` : ''}${words(r)}.</div>
      ${code(r, i)}<ul class="ex-why">${why(r, i).map(n => `<li>${n}</li>`).join('')}</ul></li>`).join('');

    const list = s => [...s].map(name).join(T('، ', ', '));
    return `<div class="ex-box">
      <div class="ex-head"><b>${T('📖 شرح الدائرة بلغة', '📖 The circuit explained in')} ${LANG.t || ''}</b><p>${LANG.how || ''}</p></div>
      <p class="ex-sum">${T('البرنامج فيه', 'The program has')} <b>${prog.length}</b> ${T('سطر. المداخل:', 'rungs. Inputs:')} ${list(ins) || '—'} · ${T('المخارج:', 'Outputs:')} ${list(outs) || '—'}${mems.size ? ` · ${T('ذاكرة/ريليهات:', 'Memory/relays:')} ${list(mems)}` : ''}${tcs.size ? ` · ${T('مؤقتات/عدادات:', 'Timers/counters:')} ${list(tcs)}` : ''}.</p>
      ${warn.length ? `<div class="ex-warn"><b>${T('⚠ ملاحظات تصميم', '⚠ Design notes')}</b><ul>${warn.map(w => `<li>${w}</li>`).join('')}</ul></div>` : `<div class="ex-ok">${T('✓ لا توجد أخطاء تصميم شائعة في هذا البرنامج.', '✓ No common design mistakes in this program.')}</div>`}
      <ol class="ex-list">${rungs}</ol></div>`;
  }

  /* Field faults generated from the patterns in the program. Each keeps the rung structure (a contact becomes a dead
     or stuck contact, a preset changes, or an extra last rung overrides an output) so the editor still shows live
     power flow. apply(copy) -> faulted copy; marks = [[rung, col, el] | [rung, 'out']] for highlighting. */
  const DEAD = { type: 'no', addr: 'M9.9' }, LIVE = { type: 'nc', addr: 'M9.9' }; // M9.9 is never written
  const OL = /أوفرلود|حراري|overload/i, STOP = /إيقاف|stop|طوارئ/i, SENS = /حساس|سنسور|sensor|ليمت|limit|عوامة/i;
  // Fault texts: [arabic, english] per field.
  const F = (f, en) => (EN() ? { ...f, ...en } : f);
  function faults(prog, labels = {}) {
    const L = a => (labels[a] ? `${a} (${lab(labels[a])})` : a), out = [];
    const coils = {}; prog.forEach((r, i) => r.out && (coils[r.out.addr] ||= []).push(i));
    const where = test => { const m = []; prog.forEach((r, ri) => r.cols.forEach((c, ci) => c.forEach((e, ei) => test(e, r, ri, c) && m.push([ri, ci, ei])))); return m; };
    const at = ([r, c, i]) => prog[r].cols[c][i];
    const swap = (marks, el) => q => { marks.forEach(([r, c, i]) => (q[r].cols[c][i] = { ...el })); return q; };
    const push = (f, marks, apply) => out.push({ ...f, marks, apply });
    const seen = new Set();

    prog.forEach((r, ri) => {
      const o = r.out; if (!o || o.type !== 'coil' || !/^(K|Q)/.test(o.addr) || seen.has(o.addr)) return; seen.add(o.addr);
      const seal = where((e, rr, x, c) => x === ri && e.type === 'no' && e.addr === o.addr && c.length > 1);
      if (seal.length) {
        push(F({ id: 'seal:' + o.addr, title: `تلامس الإمساك الذاتي لـ ${L(o.addr)} تالف`,
          symptom: 'يعمل فقط طالما زر التشغيل مضغوط، وعند تركه يفصل فوراً.',
          cause: 'التلامس المساعد NO (13-14) محروق أو متآكل، أو سلك الإمساك فلت من الطرف، أو بلوك التلامسات المساعدة غير مثبت جيداً على الكونتاكتور.',
          find: 'افصل التغذية، اضغط الكونتاكتور يدوياً بمفك عازل وقِس بالأوميتر بين 13 و 14: يجب أن تقرأ 0Ω. إذا ظهر OL فالتلامس تالف. وافحص شد البراغي.',
          fix: 'استبدل بلوك التلامسات المساعدة أو أعد ربط السلك بعزم شد صحيح.' }, { title: `Seal-in contact of ${L(o.addr)} is faulty`,
          symptom: 'It runs only while the start button is held, and drops out as soon as it is released.',
          cause: 'The auxiliary NO contact (13-14) is burnt or worn, the seal-in wire has come out of its terminal, or the auxiliary contact block is not seated properly on the contactor.',
          find: 'Switch off, press the contactor by hand with an insulated screwdriver and measure 13 to 14 with the ohmmeter: it must read 0 Ω. OL means a faulty contact. Also check the screws are tight.',
          fix: 'Replace the auxiliary contact block or reconnect the wire at the correct torque.' }), seal, swap(seal, DEAD));
        const start = where((e, rr, x, c) => x === ri && e.type === 'no' && e.addr !== o.addr && c.length > 1 && !coils[e.addr]);
        if (start.length) push(F({ id: 'stuck:' + o.addr, danger: true, title: `زر التشغيل ${L(at(start[0]).addr)} عالق (ملتصق)`,
          symptom: 'بعد الضغط على الإيقاف وتركه يعود الحمل للعمل وحده. هذا خطر على من يعمل على الآلة.',
          cause: 'غبار أو زيت داخل الزر، نابض مكسور، أو تلامس ملحوم من تيار أعلى من تحمّله.',
          find: 'مع فصل التغذية قِس بين طرفي الزر 13-14 دون ضغط: إذا قرأت 0Ω فالتلامس ملتصق.',
          fix: 'استبدل وحدة التلامس أو الزر كاملاً. لا تعتمد على زر التشغيل للأمان: الإيقاف والطوارئ يجب أن تكون NC.' }, { title: `Start button ${L(at(start[0]).addr)} is stuck`,
          symptom: 'After stop is pressed and released, the load starts again by itself. This is dangerous for anyone working on the machine.',
          cause: 'Dust or oil inside the button, a broken spring, or a contact welded by a current above its rating.',
          find: 'With the supply off, measure across the button terminals 13-14 without pressing: 0 Ω means the contact is stuck.',
          fix: 'Replace the contact unit or the whole button. Never rely on the start button for safety: stop and e-stop must be NC.' }), start, swap(start, LIVE));
      }
      push(F({ id: 'weld:' + o.addr, danger: true, title: `تلامسات ${L(o.addr)} ملحومة`,
        symptom: 'الحمل يستمر بالعمل بعد الضغط على الإيقاف، رغم أن الملف أو مخرج الـ PLC فصل.',
        cause: 'قصر أو تيار بدء عالٍ متكرر (تشغيل وإيقاف سريع)، كونتاكتور بفئة أصغر من الحمل (AC-3)، أو جهد ملف منخفض يجعل التلامسات ترتد وتنصهر.',
        find: 'افصل القاطع الرئيسي، ثم قِس بالأوميتر بين 1-2 و 3-4 و 5-6 والملف غير مغذى: قراءة 0Ω تعني لحاماً. وقلم الفحص يضيء على طرف الخرج مع أن الملف مفصول.',
        fix: 'افصل القاطع الرئيسي فوراً، استبدل الكونتاكتور بفئة مناسبة لتيار المحرك، وأضف تعشيقاً ميكانيكياً في دوائر العكس ونجمة/دلتا.' }, { title: `Contacts of ${L(o.addr)} are welded`,
        symptom: 'The load keeps running after stop is pressed, even though the coil or the PLC output has switched off.',
        cause: 'A short circuit or frequent high starting current (rapid start/stop), a contactor rated below the load (AC-3), or low coil voltage that makes the contacts bounce and melt.',
        find: 'Switch the main breaker off, then measure 1-2, 3-4 and 5-6 with the ohmmeter with the coil de-energised: 0 Ω means welded. The tester pen also lights on the output terminal with the coil off.',
        fix: 'Switch the main breaker off at once, replace the contactor with one rated for the motor current, and add a mechanical interlock in reversing and star-delta circuits.' }), [[ri, 'out']],
        q => { q.push({ cols: [], out: { type: 'coil', addr: o.addr } }); return q; });
      push(F({ id: 'coil:' + o.addr, title: `ملف ${L(o.addr)} محروق`,
        symptom: 'الشروط كلها متحققة (السطر مضيء في البرنامج) لكن الكونتاكتور لا يجذب والحمل لا يعمل.',
        cause: 'جهد ملف خاطئ (ملف 24V على 230V)، حرارة عالية داخل اللوحة، أو انقطاع سلك A2 (المحايد).',
        find: 'قِس الجهد بين A1 و A2 وهو مشغّل: إذا وُجد الجهد ولم يجذب فالملف تالف. افصل وقِس مقاومة الملف: OL يعني أنه محروق.',
        fix: 'استبدل الملف أو الكونتاكتور بنفس جهد التحكم، وتأكد من سلك المحايد.' }, { title: `Coil of ${L(o.addr)} is burnt`,
        symptom: 'All the conditions are true (the rung is lit in the program) but the contactor does not pull in and the load does not run.',
        cause: 'Wrong coil voltage (a 24 V coil on 230 V), high temperature inside the panel, or a broken A2 (neutral) wire.',
        find: 'Measure the voltage between A1 and A2 while it is commanded on: voltage present but no pull-in means a faulty coil. Switch off and measure the coil resistance: OL means it is burnt.',
        fix: 'Replace the coil or the contactor with the control voltage, and check the neutral wire.' }), [[ri, 'out']],
        q => { q.push({ cols: [[{ ...DEAD }]], out: { type: 'coil', addr: o.addr } }); return q; });
    });

    const stops = where(e => e.type === 'nc' && !coils[e.addr] && STOP.test(labels[e.addr] || '') && !OL.test(labels[e.addr] || ''));
    if (stops.length) push(F({ id: 'stopwire', title: `سلك زر الإيقاف ${L(at(stops[0]).addr)} مقطوع`,
      symptom: 'لا شيء يعمل عند الضغط على التشغيل: لا صوت جذب ولا لمبة.',
      cause: 'زر الإيقاف NC موصول على التوالي، فأي قطع في سلكه أو فك في بلوك التلامس يفتح الدائرة. هذا مقصود: التصميم الآمن يفضّل التوقف على العمل الخطر.',
      find: 'تتبع الجهد بالفولتميتر من مصدر التحكم نقطة بعد نقطة: آخر نقطة فيها جهد قبل الزر، وأول نقطة بلا جهد بعده، هي مكان القطع.',
      fix: 'أعد ربط السلك أو ثبّت بلوك التلامس على الزر، واستبدله إذا كان مكسوراً.' }, { title: `Wire of stop button ${L(at(stops[0]).addr)} is broken`,
      symptom: 'Nothing works when start is pressed: no pull-in sound and no lamp.',
      cause: 'The NC stop button is wired in series, so any break in its wire or a loose contact block opens the circuit. This is intended: a safe design prefers stopping to running dangerously.',
      find: 'Follow the voltage with the voltmeter from the control supply point by point: the last point with voltage before the button and the first point without it after the button is where the break is.',
      fix: 'Reconnect the wire or seat the contact block on the button, and replace it if broken.' }), stops, swap(stops, DEAD));

    const ols = where(e => e.type === 'nc' && !coils[e.addr] && OL.test(labels[e.addr] || ''));
    if (ols.length) {
      const a = at(ols[0]).addr, lamps = where(e => e.type === 'no' && e.addr === a);
      push(F({ id: 'ol:' + a, title: `الأوفرلود ${L(a)} فصل`,
        symptom: 'المحرك توقف أثناء العمل ولمبة العطل مضاءة، ولا يعمل من جديد بالضغط على التشغيل.',
        cause: 'حمل زائد ميكانيكي (سير مشدود أو رولمان تالف)، فقدان فاز (المحرك يسحب تياراً أعلى على فازين)، جهد منخفض، أو ضبط Ir أقل من تيار اللوحة.',
        find: 'قِس التيار بالكلامب على الفازات الثلاثة وقارنه بلوحة المحرك. فرق كبير بين الفازات يعني فقدان فاز أو ملفاً تالفاً. وافحص دوران عمود المحرك يدوياً.',
        fix: 'أزل سبب الحمل الزائد أولاً، اضبط Ir على تيار اللوحة (In)، ثم اضغط Reset على الأوفرلود. لا ترفع الضبط لتتجاوز المشكلة.' }, { title: `Overload ${L(a)} tripped`,
        symptom: 'The motor stopped while running, the fault lamp is lit, and it will not restart when start is pressed.',
        cause: 'Mechanical overload (a tight belt or damaged bearing), phase loss (the motor draws more current on two phases), low voltage, or Ir set below the nameplate current.',
        find: 'Measure the current on all three phases with the clamp and compare with the motor nameplate. A big difference between phases means phase loss or a damaged winding. Also turn the motor shaft by hand.',
        fix: 'Remove the cause of the overload first, set Ir to the nameplate current (In), then press Reset on the overload. Never raise the setting to get past the problem.' }),
        ols.concat(lamps), q => swap(lamps, LIVE)(swap(ols, DEAD)(q)));
    }

    prog.forEach((r, ri) => {
      const o = r.out; if (!o || !/^(K|Q)/.test(o.addr)) return;
      where((e, rr, x) => x === ri && e.type === 'nc' && coils[e.addr] && e.addr !== o.addr && /^(K|Q)/.test(e.addr)).forEach(pos => {
        const other = at(pos).addr, back = where((e, rr, x) => coils[other].includes(x) && e.type === 'nc' && e.addr === o.addr);
        if (!back.length || out.some(f => f.id === 'ilock:' + other + '-' + o.addr)) return;
        const m = [pos, ...back];
        push(F({ id: 'ilock:' + o.addr + '-' + other, danger: true, title: `التعشيق بين ${L(o.addr)} و ${L(other)} مفقود`,
          symptom: 'يمكن تشغيل الاثنين معاً: في العكس يحدث قصر بين فازين، وفي نجمة/دلتا قصر عند التحويل، فيفصل القاطع الرئيسي بصوت قوي.',
          cause: 'فني أزال التلامس NC «مؤقتاً» للتجربة، أو سلك التعشيق موصول على 13-14 (NO) بدل 21-22 (NC)، أو تلامس مساعد NC تالف.',
          find: 'قارن المخطط بالتوصيل الفعلي. مع فصل التغذية اضغط الكونتاكتور الأول يدوياً: يجب أن تقرأ OL على 21-22 في دائرة الثاني.',
          fix: 'أعد التعشيق الكهربائي بتلامس NC في كل سطر، وأضف تعشيقاً ميكانيكياً بين الكونتاكتورين.' }, { title: `Interlock between ${L(o.addr)} and ${L(other)} is missing`,
          symptom: 'Both can run together: in reversing that is a short between two phases, in star-delta a short at the changeover, and the main breaker trips with a loud bang.',
          cause: 'A technician removed the NC contact "temporarily" for testing, the interlock wire is on 13-14 (NO) instead of 21-22 (NC), or an auxiliary NC contact is faulty.',
          find: 'Compare the drawing with the real wiring. With the supply off, press the first contactor by hand: you must read OL on 21-22 in the second one\'s circuit.',
          fix: 'Restore the electrical interlock with an NC contact in each rung, and add a mechanical interlock between the two contactors.' }), m, swap(m, LIVE));
      });
    });

    prog.forEach((r, ri) => {
      const o = r.out; if (!o || o.type !== 'ton') return;
      push(F({ id: 'tlong:' + o.addr, title: `المؤقت ${L(o.addr)} لا يكمل العد`,
        symptom: 'المرحلة الأولى (مثل النجمة) لا تنتهي أبداً، فيبقى المحرك على عزم منخفض ويسخن تحت الحمل.',
        cause: 'المؤقت تالف، أو مضبوط على مدى خاطئ (دقائق بدل ثوانٍ)، أو تغذيته منقطعة.',
        find: 'راقب لمبة المؤقت ووقت التحويل بساعة. قِس الجهد على A1-A2 للمؤقت وعلى تلامسه 15-18 بعد انتهاء الزمن.',
        fix: 'اضبط المدى والزمن الصحيح (5 إلى 10 ث لمعظم محركات نجمة/دلتا) أو استبدل المؤقت.' }, { title: `Timer ${L(o.addr)} never finishes counting`,
        symptom: 'The first stage (such as star) never ends, so the motor stays at low torque and overheats under load.',
        cause: 'The timer is faulty, set to the wrong range (minutes instead of seconds), or has lost its supply.',
        find: 'Watch the timer lamp and time the changeover with a watch. Measure the voltage on the timer\'s A1-A2 and on its contact 15-18 after the time.',
        fix: 'Set the right range and time (5 to 10 s for most star-delta motors) or replace the timer.' }), [[ri, 'out']],
        q => { q[ri].out.preset = 9999; return q; });
      push(F({ id: 'tshort:' + o.addr, title: `زمن المؤقت ${L(o.addr)} قصير جداً`,
        symptom: 'التحويل يحدث قبل أن يصل المحرك لسرعته، فيقفز التيار وقد يفصل القاطع أو الأوفرلود.',
        cause: 'ضبط الزمن على قيمة صغيرة، أو حمل ثقيل يحتاج زمن تسارع أطول.',
        find: 'قِس تيار البدء بكلامب فيه خاصية Inrush، وراقب السرعة قبل التحويل.',
        fix: 'زِد الزمن حتى يصل المحرك إلى نحو 80% من سرعته قبل التحويل.' }, { title: `Timer ${L(o.addr)} time is too short`,
        symptom: 'The changeover happens before the motor reaches speed, so the current jumps and the breaker or overload may trip.',
        cause: 'The time is set too low, or a heavy load needs a longer acceleration time.',
        find: 'Measure the starting current with a clamp that has an inrush function, and watch the speed before the changeover.',
        fix: 'Increase the time until the motor reaches about 80% of its speed before the changeover.' }), [[ri, 'out']],
        q => { q[ri].out.preset = 0.2; return q; });
    });

    const sens = where(e => /^(no|nc)$/.test(e.type) && !coils[e.addr] && SENS.test(labels[e.addr] || ''));
    [...new Set(sens.map(m => at(m).addr))].slice(0, 2).forEach(a => {
      const m = sens.filter(x => at(x).addr === a);
      push(F({ id: 'sens:' + a, title: `الحساس ${L(a)} لا يكشف`,
        symptom: 'الآلة لا تنتقل للخطوة التالية مع أن القطعة أمام الحساس.',
        cause: 'عدسة متسخة، مسافة أكبر من مدى الكشف، حساس PNP على مدخل NPN، أو كابل مقطوع داخل مجرى الكابلات.',
        find: 'راقب لمبة الحساس نفسه ثم لمبة مدخل الـ PLC: إذا أضاء الحساس ولم يضئ المدخل فالمشكلة في السلك أو نوع الحساس.',
        fix: 'نظّف العدسة واضبط المسافة، وتأكد من نوع PNP/NPN ومن 24V على السلكين البني والأزرق.' }, { title: `Sensor ${L(a)} does not detect`,
        symptom: 'The machine does not move to the next step even though the part is in front of the sensor.',
        cause: 'A dirty lens, a distance beyond the sensing range, a PNP sensor on an NPN input, or a cable broken inside the cable duct.',
        find: 'Watch the lamp on the sensor itself, then the PLC input lamp: if the sensor lights but the input does not, the problem is the wire or the sensor type.',
        fix: 'Clean the lens and adjust the distance, and check the PNP/NPN type and 24 V on the brown and blue wires.' }), m,
        q => { m.forEach(([r, c, i]) => (q[r].cols[c][i] = { ...(q[r].cols[c][i].type === 'no' ? DEAD : LIVE) })); return q; });
    });
    return out;
  }

  const faultsHtml = (list, activeId, hidden) => `<div class="ex-box flt-box">
      <div class="ex-head"><b>${T('🛠 أعطال ميدانية لهذه الدائرة', '🛠 Field faults for this circuit')}</b><p>${T('شغّل الدائرة أولاً، ثم فعّل عطلاً ولاحظ ما يحدث كما في الموقع. حاول تحديد السبب قبل فتح الحل، أو اضغط «عطل مجهول» وتدرّب على التشخيص.', 'Run the circuit first, then switch on a fault and watch what happens, just as on site. Try to find the cause before opening the solution, or press "Mystery fault" and practise diagnosis.')}</p>
      <div class="flt-acts">${list.length ? `<button class="btn sm" data-f="mystery">${T('🎲 عطل مجهول', '🎲 Mystery fault')}</button>` : ''}${activeId ? `<button class="btn sm" data-f="fix">${T('✓ أصلح العطل', '✓ Fix the fault')}</button>` : ''}</div></div>
      ${list.length ? `<ol class="flt-list">${list.map(f => {
        const on = f.id === activeId, hide = on && hidden;
        return `<li class="flt${on ? ' on' : ''}${f.danger ? ' danger' : ''}">
        <div class="flt-t"><b>${hide ? T('❓ عطل مجهول مفعّل: راقب المحاكاة واكتشفه', '❓ Mystery fault active: watch the simulation and find it') : esc(f.title)}</b>${f.danger && !hide ? `<span class="flt-tag">${T('خطر', 'Danger')}</span>` : ''}</div>
        ${hide ? `<button class="btn sm" data-f="reveal">${T('👁 اكشف العطل', '👁 Reveal the fault')}</button>` : `<p><b>${T('العَرَض:', 'Symptom:')}</b> ${esc(f.symptom)}</p>
        <details><summary>${T('🔍 السبب، كيف تكتشفه، والعلاج', '🔍 Cause, how to find it, and the fix')}</summary><p><b>${T('لماذا يحدث:', 'Why it happens:')}</b> ${esc(f.cause)}</p><p><b>${T('كيف تكتشفه:', 'How to find it:')}</b> ${esc(f.find)}</p><p><b>${T('العلاج:', 'Fix:')}</b> ${esc(f.fix)}</p></details>`}
        <button class="btn sm${on ? ' pri' : ''}" data-f="${esc(f.id)}">${on ? T('✓ أصلح', '✓ Fix') : T('⚡ حاكِ العطل', '⚡ Simulate the fault')}</button></li>`;
      }).join('')}</ol>` : `<p class="ex-sum">${T('أضف ملفات كونتاكتور (K) أو مخارج (Q) وأزرار إيقاف وحماية لتظهر الأعطال المحتملة.', 'Add contactor coils (K) or outputs (Q), stop buttons and protection for the possible faults to appear.')}</p>`}</div>`;

  const api = { html: explain, faults, faultsHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PlcExplain = api;
})(typeof window !== 'undefined' ? window : globalThis);
