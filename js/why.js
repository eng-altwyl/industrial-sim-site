/* "Understand the circuit": under every circuit, one chip per symbol and per number with its live value. The open chip
   answers three questions: what it means, why it has this value now (and what changed it), and what the number is based
   on: the formula with the circuit's own values in it. It follows the last thing that changed until the trainee picks one.
   The formulas are the ones the simulators use, so the answer always equals the number on the screen.
   A row = { id, sym, v, n, name, mean(), why(), calc(), by, part, hot }: v is the text shown, n the number behind it, by the causes
   ({ label: value }) whose change is reported as the reason. Sentences are written in Arabic and English (T). */
(function (root) {
  const EN = () => root.LANG === 'en', T = (ar, en) => (EN() ? en : ar);
  const F = s => ({ f: s }); // a formula: left to right, in its own box
  const r1 = x => (+x).toFixed(1), r0 = x => String(Math.round(x));
  // A row's el(): the real thing on the page it talks about (a button, a coil, the cylinder), for the assistant's hand.
  const vis = (...S) => { for (const x of S) { const e = typeof x === 'string' ? document.querySelector(x) : x; if (e && e.getClientRects().length) return e; } return null; };
  const ladEl = a => { const q = CSS.escape(a), io = document.querySelector(`[data-io="${q}"]`), rung = k => [...document.querySelectorAll(`.rungs .${k} b`)].find(b => b.textContent === a);
    return vis(`#ctrls [data-addr="${q}"]`, a[0] === 'I' ? io && io.parentElement : null, (rung('out') || {}).parentElement, io && io.parentElement, (rung('el') || {}).parentElement); };
  const S3 = Math.sqrt(3), PF = 0.85, EFF = 0.88;

  const LETTER = {
    Q: ['Q = قاطع يحمي الدائرة ويفصلها', 'Q = a breaker that protects and isolates the circuit'], K: ['K = كونتاكتور أو ريليه: مفتاح يحركه ملف كهربائي', 'K = contactor or relay: a switch moved by an electric coil'],
    KT: ['KT = مؤقت (T من Time)', 'KT = timer (T for time)'], KA: ['KA = ريليه مساعد', 'KA = auxiliary relay'], F: ['F = حماية من الحمل الزائد أو القصر', 'F = protection against overload or short circuit'],
    S: ['S = مفتاح أو زر يشغّله الإنسان', 'S = a switch or button worked by a person'], B: ['B = حساس يشغّله الشيء المقاس', 'B = a sensor worked by what it measures'], H: ['H = إشارة: لمبة أو جرس', 'H = signal: lamp or buzzer'],
    P: ['P = إشارة: لمبة أو جرس', 'P = signal: lamp or buzzer'], M: ['M = محرك', 'M = motor'], X: ['X = نقطة توصيل أو دخول التغذية', 'X = terminals or the incoming supply'], XT: ['XT = ترمينالات', 'XT = terminal strip'],
    U: ['U = جهاز إلكتروني يحوّل القدرة (هنا الإنفيرتر)', 'U = an electronic power converter (here the drive)'], R: ['R = مقاومة، أو خانق في دوائر الهواء', 'R = resistor, or a throttle in air circuits'], PL: ['PL = جهاز PLC', 'PL = the PLC'],
    V: ['V = صمام يوجّه الهواء', 'V = a valve that directs air'], A: ['A = أسطوانة (مشغّل)', 'A = cylinder (actuator)'], Z: ['Z = وحدة تجهيز الهواء: ضاغط وفلتر ومنظم', 'Z = air supply unit: compressor, filter, regulator'],
    L: ['L = عنصر منطق هوائي', 'L = air logic element'], C: ['C = تلامس في المخطط، يأخذ اسمه من ملفه', 'C = a contact in the drawing, named after its coil'],
  };
  const letter = id => { const [, l, n] = /^([A-Z]+)(\d*)/.exec(id) || [], t = LETTER[l] || LETTER[(l || '')[0]]; return t ? T(...t) + (n ? T(`، والرقم ${n} ترتيبه في الدائرة.`, `; the number ${n} is its place in the circuit.`) : '.') : ''; };
  const sheet = p => ((root.PartInfo || {}).sheets || {})[p.type] || {};
  const termOf = (p, n) => (root.PartInfo ? root.PartInfo.termText(sheet(p), n) : '');
  const ratedI = kW => (kW * 1000) / (S3 * 400 * PF * EFF);
  const ratedF = kW => F(`In = P ÷ (√3 × U × cosφ × η) = ${r0(kW * 1000)} ÷ (1.732 × 400 × ${PF} × ${EFF}) = ${r1(ratedI(kW))} A`);

  // ---------- wiring boards: classic panel, panel builder, schematic, PLC workshop
  function electric(B) {
    const TY = B.types, P = B.sol && B.sol.P, out = [], M = B.parts.find(p => TY[p.type].motor);
    const no = p => (P && root.whyNot ? root.whyNot(B, P, p).flatMap(x => x.split('\n')) : []);
    const add = (p, x) => out.push({ part: p.id, sym: (p.props && p.props.tag) || p.id, name: TY[p.type].name, ...x, id: p.id + (x.id || '') });
    const meanOf = p => [letter((p.props && p.props.tag) || p.id), sheet(p).what];
    const closed = p => new Set((TY[p.type].bridges ? TY[p.type].bridges(p) : []).map(x => x.join('-')));
    const contacts = p => (TY[p.type].all ? TY[p.type].all(p) : []).map(([a, b]) => (closed(p).has(a + '-' + b) ? T(`${a}-${b} مغلق: التيار يمر.`, `${a}-${b} closed: current can pass.`) : T(`${a}-${b} مفتوح: التيار مقطوع.`, `${a}-${b} open: no current.`)));
    for (const p of B.parts) {
      const t = TY[p.type], s = p.st || {}, pr = p.props || {}, I = s.amps || 0;
      if (t.motor) {
        if (root.whyVfd) continue; // the drive feeds it: its numbers come from the drive
        const In = ratedI(pr.kW), load = pr.load, star = s.mode === 'star', run = star || s.mode === 'run' || s.mode === 'delta', sp = s.speed || 0;
        const gap = run ? Math.max(0, (star ? 0.95 : 1) - sp) : 0, starting = gap > 0.03, Iss = (In * (0.3 + 0.7 * load / 100)) / (star ? 2.2 : 1), k = star ? 2 : 6;
        const state = { off: ['متوقف', 'off'], run: ['يعمل', 'running'], star: ['نجمة', 'star'], delta: ['دلتا', 'delta'], single: ['فقد فاز', 'phase lost'], open: ['غير موصول', 'not connected'] }[s.mode || 'off'];
        add(p, { id: '.I', sym: p.id + ' · I', hot: true, name: T('تيار المحرك', 'Motor current'), v: r1(s.I || 0) + ' A', n: s.I || 0, by: { [T('الحمل', 'load')]: load + '%', [T('القدرة', 'power')]: pr.kW + ' kW', [T('حالة المحرك', 'motor state')]: T(...state) },
          mean: () => [T('I = التيار، ووحدته الأمبير (A). هو كمية الكهرباء التي يسحبها المحرك من كل فاز.', 'I = current, in amperes (A). It is how much electricity the motor draws from each phase.')],
          why: () => s.mode === 'single' ? [T('وصل فازان فقط. المحرك يطن ولا يدور ويسحب تياراً عالياً، فيسخن حتى يفصله الأوفرلود.', 'Only two phases arrive. The motor hums without turning and draws a high current, so it heats until the overload trips.')]
            : !run ? [T('صفر لأن المحرك لا تصله التغذية كاملة:', 'Zero because the full supply does not reach the motor:'), ...no(p)]
            : starting ? [T('مرتفع الآن لأن المحرك في لحظة البدء: العضو الدوار ما زال بطيئاً فيسحب أضعاف تياره. ينزل التيار كلما اقترب من سرعته.', 'High right now because the motor is starting: the rotor is still slow, so it draws several times its current. It falls as the motor nears its speed.')]
            : [T(`المحرك وصل إلى سرعته. التيار الآن يتبع الحمل فقط، والحمل ${load}%.`, `The motor is at speed. The current now follows the load only, and the load is ${load}%.`), load > 100 ? T('الحمل فوق 100%، لذلك التيار أعلى من المقنن والمحرك يسخن.', 'The load is above 100%, so the current is over the rating and the motor heats up.') : ''],
          calc: () => [ratedF(pr.kW), s.mode === 'single' ? F(`I = 2.4 × In = 2.4 × ${r1(In)} = ${r1(2.4 * In)} A`) : F(`I = In × (0.3 + 0.7 × ${load / 100})${star ? ' ÷ 2.2' : ''} = ${r1(Iss)} A`), starting ? F(`+ ${k} × In × ${gap.toFixed(2)} = + ${r1(k * In * gap)} A`) : '',
            T('In هو التيار المقنن على لوحة المحرك. و 0.3 تقريب لتيار المغنطة: المحرك يسحب تياراً حتى بلا حمل.', 'In is the rated current on the motor plate. The 0.3 approximates the magnetising current: a motor draws current even with no load.'), star ? T('في النجمة يأخذ كل ملف 230V بدل 400V، فينخفض التيار.', 'In star each winding gets 230V instead of 400V, so the current is lower.') : ''] });
        add(p, { id: '.n', sym: p.id + ' · n', name: T('سرعة المحرك', 'Motor speed'), v: r0(sp * 1750) + ' rpm', n: sp * 1750, quiet: true,
          mean: () => [T('n = السرعة، و rpm = عدد الدورات في الدقيقة.', 'n = speed, and rpm = revolutions per minute.')],
          why: () => [run ? (starting ? T('تزيد لأن المجال الدوار يسحب العضو الدوار معه. لا تصل فوراً بسبب وزن الأجزاء الدوارة.', 'Rising because the rotating field pulls the rotor along. It is not instant because the rotating parts have weight.') : T('وصلت إلى سرعتها الثابتة: الأوجه الثلاثة واصلة والتردد ثابت.', 'It has reached its steady speed: three phases are present and the frequency is fixed.'))
            : sp > 0.02 ? T('انقطعت التغذية، والمحرك يكمل الدوران بالقصور الذاتي ثم يتوقف.', 'The supply is off; the motor keeps turning by inertia and then stops.') : T('صفر: لا يوجد مجال دوار لأن الأوجه الثلاثة لا تصل.', 'Zero: no rotating field, because the three phases do not arrive.'),
            run ? (s.dir > 0 ? T('الاتجاه أمامي لأن ترتيب الأوجه L1-L2-L3.', 'Direction forward because the phase order is L1-L2-L3.') : T('الاتجاه عكسي لأن فازين تبادلا مكانهما.', 'Direction reverse because two phases swapped places.')) : ''],
          calc: () => [F('ns = 120 × f ÷ p = 120 × 60 ÷ 4 = 1800 rpm'), F(`n = 1750 × ${sp.toFixed(2)} = ${r0(sp * 1750)} rpm`), T('f = التردد 60Hz في السعودية، و p = عدد الأقطاب 4. السرعة الفعلية 1750 أقل من 1800 بسبب الانزلاق، وبدونه لا يوجد عزم.', 'f = the 60Hz supply frequency, p = 4 poles. The real 1750 is below 1800 because of slip; without slip there is no torque.')] });
      } else if (t.breaker && !t.thermal) {
        const cv = pr.curve || 'C', k = { B: 4, C: 7.5, D: 15 }[cv], rt = pr.rating;
        add(p, { v: s.trip ? T('فصل', 'tripped') : s.on ? T('مرفوع', 'on') : T('مفصول', 'off'), by: { [T('التيار المقنن', 'rating')]: rt + ' A', [T('المنحنى', 'curve')]: cv },
          mean: () => [...meanOf(p), T(`${cv}${rt}: الرقم ${rt} هو التيار الذي يتحمله باستمرار، والحرف ${cv} يحدد متى يفصل فوراً.`, `${cv}${rt}: ${rt} is the current it carries continuously, and the letter ${cv} sets when it trips at once.`)],
          why: () => s.trip ? [T('فصل وحده لأن التيار تجاوز حده:', 'It tripped by itself because the current passed its limit:'), p.whyEv] : [s.on ? T('ذراعه مرفوع، فالتغذية تمر إلى ما بعده.', 'Its lever is up, so the supply passes to what is after it.') : T('ذراعه نازل، فكل ما بعده بلا كهرباء.', 'Its lever is down, so everything after it is dead.')],
          calc: () => [root.whyVfd ? '' : F(`I ÷ In = ${r1(I)} ÷ ${rt} = ${r0((100 * I) / rt)}%`), F(`${cv}: ${k} × ${rt} = ${r0(k * rt)} A`), T(`فوق ${r0(k * rt)}A يفصل فوراً (مغناطيسي، للقصر). وفوق ${r1(1.13 * rt)}A يفصل بعد وقت (حراري).`, `Above ${r0(k * rt)}A it trips at once (magnetic, for shorts). Above ${r1(1.13 * rt)}A it trips after a while (thermal).`), M && t.poles.length > 1 && !root.whyVfd ? T(`تيار بدء ${M.id} يساوي تقريباً ${r0(6 * ratedI(M.props.kW))}A، ويجب أن يبقى تحت حد الفصل الفوري.`, `${M.id} starts at about ${r0(6 * ratedI(M.props.kW))}A, which must stay below the instant trip.`) : ''] });
      } else if (t.thermal) {
        const Ir = pr.Ir, h = (100 * (s.heat || 0)) / 150, x = I / (Ir || 1), left = x > 1.05 ? (150 - (s.heat || 0)) / (x * x - 1) : 0;
        add(p, { v: s.trip ? T('فصل', 'tripped') : r0(h) + '%', n: s.trip ? 200 : h, quiet: !s.trip, by: { Ir: Ir + ' A' }, mean: () => [...meanOf(p), T('النسبة هي حرارة عنصره الداخلي. عند 100% يفصل.', 'The percentage is the heat of its inner element. At 100% it trips.'), T('Ir = التيار الذي تضبطه على القرص.', 'Ir = the current you set on its dial.')],
          why: () => [s.trip ? T('فصل لأن التيار بقي أعلى من Ir مدة كافية. فتح 95-96 فانقطع الملف، وأغلق 97-98 للمبة العطل.', 'Tripped because the current stayed above Ir long enough. 95-96 opened and cut the coil; 97-98 closed for the fault lamp.')
            : x > 1.05 ? T('الحرارة ترتفع لأن التيار أعلى من Ir.', 'The heat is rising because the current is above Ir.') : h > 1 ? T('الحرارة تنزل لأن التيار صار أقل من Ir.', 'The heat is falling because the current is now below Ir.') : T('بارد: التيار تحت Ir.', 'Cold: the current is below Ir.')],
          calc: () => [F(`I ÷ Ir = ${r1(I)} ÷ ${Ir} = ${x.toFixed(2)}`), left > 0 && !s.trip ? T(`بهذا التيار يفصل بعد ${r0(left)} ثانية تقريباً، لأن السخونة تتبع مربع التيار.`, `At this current it trips in about ${r0(left)} s, because heating follows the square of the current.`) : T('السخونة تتبع مربع التيار: ضعف التيار = أربعة أضعاف الحرارة.', 'Heating follows the square of the current: twice the current = four times the heat.'), M ? T('يُضبط Ir على تيار لوحة المحرك:', 'Ir is set to the motor plate current:') : '', M ? ratedF(M.props.kW) : '', M && M.type === 'motor6' ? T('في نجمة/دلتا يحمل 58% من In إذا وُضع على ملفات المحرك.', 'In star/delta it carries 58% of In when placed in the winding circuit.') : ''] });
      } else if (t.coil || t.load) {
        const [a, b] = t.coil || t.load, V = P ? P.volts(p.id + '.' + a, p.id + '.' + b) || 0 : 0, live = t.coil ? s.coil : s.lit, isT = /imer/.test(p.type), off = p.type === 'timerOff', set = +pr.t, acc = Math.min(set, s.acc || 0);
        add(p, { v: s.burnt ? T('محروق', 'burnt') : isT ? `${r1(acc)} / ${set} s` : r0(V) + ' V', n: isT && !s.burnt ? acc + (s.on ? 1000 : 0) : undefined, on: !!live, by: isT ? { [T('الزمن المضبوط', 'set time')]: set + ' s' } : {},
          mean: () => [...meanOf(p), isT ? T(`الرقم الأول الزمن الذي مضى، والثاني الزمن المضبوط ${set} ثانية.`, `The first number is the time elapsed; the second is the set time, ${set} s.`) : T(`V = الجهد بين طرفيه ${a} و ${b}.`, `V = the voltage between its terminals ${a} and ${b}.`)],
          why: () => [...(live ? [T(`يعمل لأن الفاز وصل إلى طرف منه والنيوترال إلى الطرف الآخر (${a} و ${b}).`, `On because a phase reaches one terminal and the neutral the other (${a} and ${b}).`)] : [T('لا يعمل الآن:', 'Not working now:'), ...no(p)]), isT && s.on ? T('انتقل تلامسه من 15-16 إلى 15-18.', 'Its contact has moved from 15-16 to 15-18.') : '', t.coil && live && !isT ? T('الملف صار مغناطيساً فسحب القلب وتحركت كل تلامساته معاً.', 'The coil became a magnet, pulled the core, and all its contacts moved together.') : ''],
          calc: () => [F('U = 400 ÷ √3 = 230 V'), T('بين فاز ونيوترال 230V، وبين فازين 400V. طرف واحد فقط لا يكفي: بلا فرق جهد لا يمر تيار.', 'Phase to neutral is 230V, phase to phase 400V. One live terminal is not enough: without a voltage difference no current flows.'), isT ? (off ? T('مؤقت تأخير فصل: يبدأ العد بعد انقطاع الملف.', 'Off-delay: counting starts when the coil is switched off.') : T('مؤقت تأخير تشغيل: يعدّ ما دام الملف مغذى، وإذا انقطع رجع إلى الصفر.', 'On-delay: it counts while the coil is fed, and returns to zero if the feed drops.')) : '', pr.rating ? F(`AC-3: ${r1(I)} ÷ ${pr.rating} = ${r0((100 * I) / pr.rating)}%`) : '', ...(t.coil ? contacts(p) : [])] });
      } else if (t.sources && !t.dcSource) {
        add(p, { v: s.blown ? T('فيوز محترق', 'fuse blown') : '400 / 230 V', mean: () => [...meanOf(p), T('L1 و L2 و L3 ثلاثة أوجه، و N النيوترال، و PE الأرضي للحماية.', 'L1, L2, L3 are the three phases, N the neutral and PE the protective earth.')],
          why: () => [T('الجهد ثابت لأنه من الشبكة. الذي يتغير في الدائرة هو من يصل إليه هذا الجهد.', 'It is constant because it comes from the grid. What changes in the circuit is where this voltage reaches.'), s.blown ? p.whyEv : ''],
          calc: () => [F('400 ÷ √3 = 400 ÷ 1.732 = 230 V'), T('الأوجه الثلاثة متباعدة 120 درجة، لذلك القسمة على √3 وليس على 2.', 'The phases are 120 degrees apart, which is why we divide by √3 and not by 2.')] });
      } else if (p.type === 'plc') {
        const on = Object.keys(s.q || {}).filter(a => s.q[a]);
        add(p, { v: s.burnt ? T('محروق', 'burnt') : s.blown ? T('فيوز محترق', 'fuse blown') : on.length ? on.join(' ') : '24V', mean: () => [...meanOf(p), T('I = مداخل 24V، و Q = مخارج ريلاي، و 1M = المشترك السالب للمداخل، و 1L = تغذية المخارج.', 'I = 24V inputs, Q = relay outputs, 1M = the inputs’ negative common, 1L = the supply of the outputs.')],
          why: () => [s.burnt || s.blown ? p.whyEv : on.length ? T(`أغلق البرنامج هذه المخارج: ${on.join('، ')}. كل مخرج مغلق يوصل 1L إلى طرفه.`, `The program closed these outputs: ${on.join(', ')}. A closed output joins 1L to its terminal.`) : T('لا يوجد مخرج مغلق، لأن البرنامج لم يعطِ 1 لأي Q.', 'No output is closed, because the program gives 1 to no Q.')],
          calc: () => [T('المدخل الرقمي 24V يُقرأ 1 من 15V فأعلى، و 0 من 5V فأقل (معيار IEC 61131-2).', 'A 24V digital input reads 1 from 15V up and 0 from 5V down (IEC 61131-2).'), T('مخارج الريلاي تلامس فقط: لا تعطي جهداً من نفسها، لذلك يجب تغذية 1L.', 'Relay outputs are only contacts: they give no voltage of their own, so 1L must be fed.')] });
      } else if (t.all) { // buttons, selectors, sensors, drawn contacts
        const all = t.all(p), on = closed(p), tag = pr.tag, moved = s.pressed || s.act || s.pos;
        add(p, { v: /^s?sel/i.test(p.type) ? T('الوضع ', 'position ') + (s.pos || 0) : all.length > 1 ? (s.act ? T('مفعّل', 'active') : T('غير مفعّل', 'not active')) : on.size ? T('مغلق', 'closed') : T('مفتوح', 'open'),
          mean: () => [...meanOf(p), ...all[0].map(n => `${n}: ${termOf(p, n)}`)],
          why: () => [tag ? T(`هذا التلامس مربوط بالملف ${tag}: يتحرك معه لأن له نفس الاسم.`, `This contact belongs to coil ${tag}: it moves with it because they share a name.`) : moved ? T('مفعّل الآن، فتغيّر تلامسه عن وضعه الطبيعي.', 'Operated now, so its contact has left its normal position.') : T('لم يلمسه أحد، فتلامسه في وضعه الطبيعي.', 'Nobody is touching it, so its contact is in its normal position.'), !tag && !moved && on.size && all.length === 1 ? T('هو NC، لذلك يمرر التيار وهو غير مضغوط. إذا انقطع سلكه توقفت الدائرة، وهذا أأمن للإيقاف.', 'It is NC, so it passes current when not pressed. If its wire breaks the circuit stops, which is safer for stopping.') : ''],
          calc: () => [T('NO = مفتوح عادةً، و NC = مغلق عادةً. الأطراف المنتهية بـ 3-4 تعني NO، والمنتهية بـ 1-2 تعني NC.', 'NO = normally open, NC = normally closed. Terminals ending in 3-4 mean NO; those ending in 1-2 mean NC.'), ...contacts(p)] });
      }
    }
    // the cable that works hardest
    const w = B.wires.filter(x => x.cap && x.I).sort((a, b) => b.I / b.cap - a.I / a.cap)[0];
    if (w) out.push({ id: 'cable', sym: 'mm²', name: T('أكثر كابل تحميلاً', 'The most loaded cable'), v: r0((100 * w.I) / w.cap) + '%', n: (100 * w.I) / w.cap, quiet: true, by: { [T('المقطع', 'size')]: (w.s || 2.5) + ' mm²' },
      mean: () => [T('mm² = مساحة مقطع النحاس داخل الكابل. كلما كبرت تحمّل تياراً أكبر.', 'mm² = the area of copper inside the cable. The bigger it is, the more current it carries.'), T('النسبة = تيار الكابل إلى أقصى تيار يتحمله.', 'The percentage = the cable current against the most it can carry.')],
      why: () => [T(`هذا الكابل يحمل تيار المحرك بين ${w.a} و ${w.b}.`, `This cable carries the motor current between ${w.a} and ${w.b}.`), w.I > w.cap ? T('التيار أعلى من قدرته، فهو يسخن. ثوانٍ قليلة عند بدء المحرك لا تضره، أما إذا استمر فسيحترق.', 'The current is above its capacity, so it heats. A few seconds while the motor starts do no harm; if it lasts, the cable burns.') : T('التيار ضمن قدرته.', 'The current is within its capacity.')],
      calc: () => [F(`I ÷ Iz = ${r1(w.I)} ÷ ${w.cap} = ${r0((100 * w.I) / w.cap)}%`), T('Iz = أقصى تيار للكابل، في جدول هذا المحاكي:', 'Iz = the cable’s maximum current, in this simulator’s table:'), F('1.5 → 15A · 2.5 → 21A · 4 → 28A · 6 → 36A · 10 → 50A')] });
    if (B.wires.length) out.push({ id: 'colors', sym: 'L · N · PE', name: T('ألوان الأسلاك', 'Wire colours'), v: '🎨', mean: () => [T('بني L1، أسود L2، رمادي L3، أزرق N، أخضر/أصفر PE.', 'Brown L1, black L2, grey L3, blue N, green/yellow PE.')], why: () => [T('السلك الذي يتحرك الضوء داخله يمر فيه تيار الآن. الساكن لا يمر فيه تيار.', 'A wire with moving light carries current now. A still one does not.')], calc: () => [T('الألوان من المعيار IEC 60445، فيعرف أي فني السلك قبل أن يقيسه.', 'The colours come from IEC 60445, so any technician knows a wire before measuring it.')] });
    return out;
  }

  // ---------- inverter
  function drive({ s, cur, v, IN, D, fault }) {
    if (!cur) return [];
    const fmax = v('fmax'), acc = v('acc'), f = Math.abs(s.f), load = s.load, ref = cur.run ? cur.fref : 0, up = f < ref - 0.05, dn = f > ref + 0.05, rpm = cur.motorOk ? f * 30 * (1 - 0.04 * load) : 0, L = [];
    const by = { [T('المقبض R1', 'knob R1')]: r0(s.pot) + '%', [T('الحمل', 'load')]: r0(load * 100) + '%', [T('أمر التشغيل', 'run command')]: cur.run ? T('موجود', 'on') : T('غير موجود', 'off') };
    if (s.fault) L.push({ id: 'fault', sym: s.fault, hot: true, name: T('كود العطل', 'Fault code'), v: '⚠', mean: () => [fault[0]], why: () => [fault[1]], calc: () => [T(`لكل شركة أكوادها. ${s.fault} من جدول ${D.brand}، والجدول كامل أسفل الصفحة.`, `Each maker has its own codes. ${s.fault} is from the ${D.brand} table, listed in full below.`)] });
    L.push({ id: 'f', sym: 'Hz', hot: true, name: T('تردد الخرج', 'Output frequency'), v: r1(f) + ' Hz', n: f, by: { ...by, [T('أقصى تردد', 'max frequency')]: fmax + ' Hz' },
      mean: () => [T('Hz = عدد دورات الجهد في الثانية. الإنفيرتر يغيّره ليغيّر سرعة المحرك.', 'Hz = how many times a second the voltage cycles. The drive changes it to change the motor speed.')],
      why: () => [!s.powered ? T('الإنفيرتر بلا تغذية. ارفع Q1.', 'The drive has no supply. Switch Q1 on.') : s.fault ? T('الإنفيرتر في حالة عطل، فأوقف الخرج.', 'The drive is in fault, so it stopped its output.') : up ? T(`يزيد تدريجياً إلى ${r1(ref)}Hz حسب زمن التسارع، حتى لا يرتفع التيار.`, `Ramping up to ${r1(ref)}Hz over the acceleration time, so the current stays low.`) : dn ? T('ينزل تدريجياً حسب زمن التباطؤ.', 'Ramping down over the deceleration time.') : cur.run ? T('ثابت: وصل إلى القيمة المطلوبة.', 'Steady: it has reached the value asked for.') : cur.cmdKey ? T('صفر لأنه لا يوجد أمر تشغيل. الأمر الآن من لوحة المفاتيح: اضغط RUN.', 'Zero because there is no run command. It comes from the keypad now: press RUN.') : T('صفر لأنه لا يوجد أمر تشغيل من الأطراف (S1).', 'Zero because there is no run command from the terminals (S1).')],
      calc: () => [cur.refKey ? F(`f* = ${r1(cur.fref)} Hz  (▲▼)`) : F(`f* = R1 × fmax = ${r0(s.pot)}% × ${fmax} = ${r1((s.pot / 100) * fmax)} Hz`), F(`fmax ÷ t = ${fmax} ÷ ${acc} = ${r1(fmax / acc)} Hz/s`), cur.refKey ? T('القيمة المطلوبة من زري ▲▼ في لوحة المفاتيح.', 'The value asked for comes from the ▲▼ keys on the keypad.') : T(`المقبض يعطي 0 إلى 10V، والإنفيرتر يحوّلها إلى 0 إلى ${fmax}Hz.`, `The knob gives 0 to 10V and the drive scales it to 0 to ${fmax}Hz.`), T(`زمن التسارع ${acc} ث هو الزمن من الصفر إلى أقصى تردد.`, `The ${acc} s acceleration time is from zero to maximum frequency.`)] });
    const Iss = IN * (0.3 + 0.7 * load);
    L.push({ id: 'I', sym: 'A', name: T('تيار الخرج', 'Output current'), v: r1(s.I) + ' A', n: s.I, by,
      mean: () => [T('A = أمبير، التيار الذي يعطيه الإنفيرتر للمحرك.', 'A = amperes, the current the drive gives the motor.')],
      why: () => [s.I < 0.05 ? T('صفر لأن الخرج متوقف أو المحرك غير موصول.', 'Zero because the output is off or the motor is not connected.') : up ? T('أعلى من الثابت لأن المحرك يتسارع، والتسارع يحتاج عزماً إضافياً.', 'Higher than steady because the motor is accelerating, and that needs extra torque.') : T(`يتبع الحمل، والحمل ${r0(load * 100)}%.`, `It follows the load, which is ${r0(load * 100)}%.`)],
      calc: () => [F(`I = In × (0.3 + 0.7 × ${load.toFixed(2)}) = ${IN} × ${(0.3 + 0.7 * load).toFixed(2)} = ${r1(Iss)} A`), s.I > Iss + 0.1 ? F(`+ ${r1(s.I - Iss)} A`) : '', T(`${IN}A هو تيار لوحة هذا المحرك. تقصير زمن التسارع يزيد الجزء الإضافي حتى يعطي عطل تيار زائد.`, `${IN}A is this motor’s plate current. A shorter acceleration time raises the extra part until an overcurrent fault.`)] });
    L.push({ id: 'n', sym: 'rpm', name: T('سرعة المحرك', 'Motor speed'), v: r0(rpm) + ' rpm', n: rpm, by,
      mean: () => [T('rpm = دورة في الدقيقة.', 'rpm = revolutions per minute.')], why: () => [T('السرعة تتبع التردد: إذا زاد التردد زادت بنفس النسبة.', 'Speed follows frequency: raise one and the other rises in proportion.'), T('زيادة الحمل تنزلها قليلاً، وهذا هو الانزلاق.', 'More load lowers it a little; that is slip.')],
      calc: () => [F(`ns = 120 × f ÷ p = 120 × ${r1(f)} ÷ 4 = ${r0(30 * f)} rpm`), F(`n = ${r0(30 * f)} × (1 − 0.04 × ${load.toFixed(2)}) = ${r0(rpm)} rpm`)] });
    const vo = cur.active ? Math.round(400 * Math.min(1, f / 50)) : 0;
    L.push({ id: 'vo', sym: 'V/f', name: T('جهد الخرج', 'Output voltage'), v: vo + ' V', n: vo, by, mean: () => [T('V/f = نسبة الجهد إلى التردد. الإنفيرتر يبقيها ثابتة.', 'V/f = voltage to frequency ratio. The drive keeps it constant.')],
      why: () => [T('الجهد ينزل مع التردد حتى تبقى قوة المغناطيس داخل المحرك ثابتة. لو بقي 400V على تردد منخفض لتشبّع الحديد وسخن المحرك.', 'Voltage falls with frequency so the magnet inside the motor keeps its strength. Full 400V at a low frequency would saturate the iron and overheat the motor.')], calc: () => [F(`U = 400 × f ÷ 50 = 400 × ${r1(Math.min(f, 50))} ÷ 50 = ${vo} V`), T('فوق 50Hz يبقى الجهد 400V لأنه لا يتجاوز جهد الشبكة.', 'Above 50Hz it stays at 400V, because it cannot exceed the mains.')] });
    L.push({ id: 'dc', sym: 'DC', name: T('جهد DC bus', 'DC bus voltage'), v: r0(s.vbus) + ' V', n: s.vbus, quiet: true, by, mean: () => [T('DC bus = الجهد المستمر داخل الإنفيرتر بعد تقويم التغذية وتخزينه في المكثفات.', 'DC bus = the direct voltage inside the drive, after rectifying the supply and storing it in capacitors.')],
      why: () => [!s.powered ? (s.vbus > 5 ? T('ينزل ببطء بعد فصل التغذية: المكثفات ما زالت مشحونة. انتظر قبل لمس الأطراف.', 'Falling slowly after switching off: the capacitors are still charged. Wait before touching terminals.') : T('صفر: لا تغذية والمكثفات فارغة.', 'Zero: no supply and the capacitors are empty.')) : s.vbus > 560 ? T('ارتفع لأن المحرك يتباطأ فيعمل كمولّد ويعيد الطاقة إلى الإنفيرتر.', 'It rose because the motor is slowing, so it acts as a generator and returns energy to the drive.') : T('ثابت: يأتي من تقويم 400V.', 'Steady: it comes from rectifying 400V.')],
      calc: () => [F('Udc = 1.35 × 400 = 540 V'), T('فوق 800V يعطي عطل جهد زائد ليحمي المكثفات. الحل زمن تباطؤ أطول أو مقاومة كبح.', 'Above 800V it gives an overvoltage fault to protect the capacitors. The cure is a longer deceleration time or a braking resistor.')] });
    return L;
  }

  // ---------- pneumatics: the ready circuit and the builder
  const air = p => [F('A = π × d² ÷ 4 = π × 3.2² ÷ 4 = 8.04 cm²'), F(`F = p × A = ${r1(p)} × 10 × 8.04 = ${r0(p * 80.4)} N`), T('1bar يضغط بقوة 10 نيوتن على كل سنتيمتر مربع. لذلك الأسطوانة الأكبر تعطي قوة أكبر بنفس الضغط.', '1 bar pushes with 10 newtons on every square centimetre, so a bigger cylinder gives more force at the same pressure.')];
  function pneumatic(s) {
    const p = s.sup ? s.p : 0, sp = p < 1.5 ? 0 : 0.9 * (s.th / 100) * Math.sqrt(p - 1) / 2, by = { [T('الضغط', 'pressure')]: r1(p) + ' bar', [T('الخانق', 'throttle')]: s.th + '%', [T('وضع الصمام', 'valve position')]: s.spool ? 'a' : 'b' };
    return [
      { id: 'p', sym: 'bar', el: () => vis('#needle', '#pr'), name: T('ضغط الهواء', 'Air pressure'), v: r1(p) + ' bar', n: p, mean: () => [T('bar = وحدة الضغط. 1bar يساوي تقريباً ضغط الجو.', 'bar = the unit of pressure. 1 bar is about the pressure of the atmosphere.')], why: () => [s.sup ? T('القيمة من منظم الضغط الذي تضبطه أنت.', 'The value comes from the regulator you set.') : T('صفر لأن الضاغط متوقف.', 'Zero because the compressor is off.')], calc: () => [T('المصانع تعمل عادةً على 6bar. تحت 1.5bar لا تتحرك الأسطوانة في هذا المحاكي بسبب الاحتكاك.', 'Plants normally run at 6 bar. Below 1.5 bar this simulator’s cylinder does not move, because of friction.')] },
      { id: 'F', sym: 'N', el: () => vis('#rod', '#sRod', '#oF'), hot: true, name: T('قوة الدفع', 'Pushing force'), v: r0(p * 80.4) + ' N', n: p * 80.4, by: { [T('الضغط', 'pressure')]: r1(p) + ' bar' }, mean: () => [T('N = نيوتن، وحدة القوة. كل 10 نيوتن تقريباً ترفع 1 كيلوجرام.', 'N = newton, the unit of force. About 10 newtons lift 1 kilogram.')], why: () => [T('القوة تتغير مع الضغط فقط، لأن قطر الأسطوانة ثابت (32mm). الخانق لا يغيّرها.', 'Force changes with pressure only, because the bore is fixed (32 mm). The throttle does not change it.')], calc: () => air(p) },
      { id: 'pos', sym: 'A+ / A−', el: () => vis('#piston', '#sPist', '#oPos'), name: T('شوط الأسطوانة', 'Cylinder stroke'), v: r0(s.pos * 100) + '%', n: s.pos * 100, by, mean: () => [T('A+ = الأسطوانة تخرج، و A− = ترجع. 0% بداية الشوط (a0) و 100% نهايته (a1).', 'A+ = the cylinder extends, A− = it retracts. 0% is the start (a0) and 100% the end (a1).')], why: () => [!sp ? T('لا تتحرك لأن الضغط لا يكفي.', 'Not moving because the pressure is too low.') : s.spool ? T('الهواء يدخل من المنفذ 4 خلف المكبس فيدفعه للخارج، وهواء الجهة الأخرى يخرج من العادم.', 'Air enters through port 4 behind the piston and pushes it out, while the other side exhausts.') : T('الهواء يدخل من المنفذ 2 أمام المكبس فيرجعه.', 'Air enters through port 2 in front of the piston and returns it.')], calc: () => [sp ? F(`t = 1 ÷ ${sp.toFixed(2)} = ${r1(1 / sp)} s`) : '', T('زمن الشوط في المحاكي: يقل مع فتح الخانق ومع الضغط.', 'Stroke time in the simulator: shorter with a wider throttle and more pressure.')] },
      { id: 'v52', sym: '5/2', el: () => vis('#spoolR', '#valve'), name: T('الصمام', 'The valve'), v: s.spool ? 'a' : 'b', mean: () => [T('5/2 = خمسة منافذ ووضعان. 1 دخول الضغط، 2 و 4 إلى الأسطوانة، 3 و 5 عادم.', '5/2 = five ports and two positions. 1 is pressure in, 2 and 4 go to the cylinder, 3 and 5 exhaust.'), T('Y1 و Y2 ملفان كهربائيان يحركانه.', 'Y1 and Y2 are the electric coils that move it.')], why: () => [s.type === 'single' ? (s.spool ? T('Y1 مغذى فيدفع الصمام إلى الوضع a.', 'Y1 is energised and pushes the valve to a.') : T('Y1 غير مغذى، فأرجعه النابض إلى الوضع b.', 'Y1 is off, so the spring returned it to b.')) : T('بملفين يبقى في آخر وضع وصل إليه حتى لو قُطعت الكهرباء: هذه ذاكرة.', 'With two coils it stays in the last position even with no power: this is memory.')], calc: () => [s.spool ? F('1 → 4 · 2 → 3') : F('1 → 2 · 4 → 5'), T('أرقام المنافذ معيار واحد عند كل الشركات.', 'The port numbers are one standard shared by every maker.')] },
    ];
  }
  function pneuBoard(B) {
    const TY = B.types, S = B.sol, src = B.parts.find(p => TY[p.type].sources && (TY[p.type].props || {}).p), bar = src ? +src.props.p : 0, out = [];
    for (const p of B.parts) {
      const t = TY[p.type], s = p.st || {}, at = n => (S ? S.at(p.id + '.' + n).p : 0), add = x => out.push({ id: p.id, part: p.id, sym: p.id, name: t.name, mean: () => [letter(p.id), sheet(p).what], ...x });
      if (p === src) add({ v: r1(bar) + ' bar', n: bar, why: () => [T('القيمة من منظم الضغط في وحدة التجهيز، وتضبطها من خصائص القطعة.', 'The value comes from the regulator in the supply unit; set it in the part’s properties.')], calc: () => [T('bar = وحدة الضغط، والمعتاد في المصانع 6bar.', 'bar = the unit of pressure; plants normally use 6 bar.')] });
      else if (t.cylinder) add({ hot: true, v: r0((s.pos || 0) * 100) + '%', n: (s.pos || 0) * 100, by: { [T('الضغط', 'pressure')]: bar + ' bar' },
        why: () => [s.dir > 0 ? T('تخرج (+): الهواء يدخل من المنفذ A.', 'Extending (+): air enters port A.') : s.dir < 0 ? (t.cylinder === 2 ? T('ترجع (−): الهواء يدخل من المنفذ B ويخرج من A.', 'Retracting (−): air enters port B and leaves A.') : T('ترجع (−): النابض يعيدها لأن A صار على العادم.', 'Retracting (−): the spring returns it because A is now exhausting.')) : T('متوقفة: لا يوجد فرق ضغط بين الجهتين، أو أحد المنفذين مسدود.', 'Stopped: there is no pressure difference between the sides, or one port is blocked.')],
        calc: () => [T('النسبة من طول الشوط. مثال على القوة: أسطوانة قطرها 32mm على هذا الضغط تعطي:', 'The percentage of the stroke. An example of the force: a 32 mm bore at this pressure gives:'), ...air(bar)] });
      else if (t.valve) {
        const five = t.terms(p).some(([n]) => n === '4');
        add({ v: s.a ? 'a' : 'b', why: () => [t.valve === 'pilot' ? T(`الهواء على 14 ينقله إلى a، وعلى 12 يرجعه إلى b. الآن 14 = ${r1(at('14'))}bar و 12 = ${r1(at('12'))}bar.`, `Air on 14 moves it to a, and on 12 back to b. Now 14 = ${r1(at('14'))} bar and 12 = ${r1(at('12'))} bar.`)
          : t.valve === 'roller' ? (s.a ? T(`${p.props.cyl} وصلت إلى ${p.props.end} وضغطت بكرته.`, `${p.props.cyl} reached ${p.props.end} and pressed its roller.`) : T(`${p.props.cyl} ليست عند ${p.props.end}، فالنابض يبقيه في وضعه الطبيعي.`, `${p.props.cyl} is not at ${p.props.end}, so the spring keeps it in its normal position.`))
          : s.a ? T('مفعّل الآن بالزر أو الذراع.', 'Operated now by its button or lever.') : T('غير مفعّل، فهو في وضعه الطبيعي.', 'Not operated, so it is in its normal position.')],
        calc: () => [five ? T('5/2 = خمسة منافذ ووضعان: 1 ضغط، 2 و 4 للأسطوانة، 3 و 5 عادم.', '5/2 = five ports, two positions: 1 pressure, 2 and 4 cylinder, 3 and 5 exhaust.') : T('3/2 = ثلاثة منافذ ووضعان: 1 ضغط، 2 خرج، 3 عادم.', '3/2 = three ports, two positions: 1 pressure, 2 output, 3 exhaust.'), five ? F(s.a ? '1 → 4 · 2 → 3' : '1 → 2 · 4 → 5') : F(s.a ? '1 → 2' : '2 → 3')] });
      } else if (t.fc) add({ v: p.props.open + '%', n: +p.props.open, why: () => [T('نسبة فتح الخانق التي ضبطتها. تغيّر سرعة الأسطوانة ولا تغيّر قوتها.', 'The throttle opening you set. It changes the cylinder’s speed, not its force.')], calc: () => [T(`السرعة تتناسب مع الفتحة: ${p.props.open}% فتح = ${p.props.open}% من أقصى سرعة.`, `Speed is proportional to the opening: ${p.props.open}% open = ${p.props.open}% of full speed.`)] });
      else if (t.logic) { const x = +(at('X') > 0), y = +(at('Y') > 0), and = t.logic === 'and', op = and ? '·' : '+'; add({ v: s.out ? '1' : '0', on: !!s.out, why: () => [and ? T('الخرج 1 فقط إذا وصل الهواء إلى X و Y معاً.', 'The output is 1 only when air reaches both X and Y.') : T('الخرج 1 إذا وصل الهواء إلى X أو Y.', 'The output is 1 when air reaches X or Y.')], calc: () => [F(`A = X ${op} Y = ${x} ${op} ${y} = ${+!!s.out}`), T('1 = يوجد هواء مضغوط، و 0 = لا يوجد.', '1 = compressed air present, 0 = none.')] }); }
    }
    return out;
  }

  // ---------- Ladder programs: every address the program uses
  const KIND = { I: ['مدخل', 'input'], Q: ['مخرج', 'output'], M: ['ذاكرة', 'memory'], T: ['مؤقت', 'timer'], C: ['عداد', 'counter'] };
  const IO = { I: ['مدخل (Input): يأتي من زر أو حساس', 'input: comes from a button or sensor'], Q: ['مخرج (Output): يشغّل كونتاكتور أو لمبة', 'output: drives a contactor or lamp'], M: ['ذاكرة (Memory): نقطة داخل البرنامج بلا سلك', 'memory: a point inside the program with no wire'] };
  const TIMER = { ton: ['TON تأخير تشغيل: يعدّ ما دام السطر متحققاً، وإذا انقطع رجع إلى الصفر.', 'TON, on-delay: counts while the rung is true and returns to zero if it drops.'], tof: ['TOF تأخير فصل: يصير 1 فوراً، ويبدأ العد بعد انقطاع السطر.', 'TOF, off-delay: becomes 1 at once and starts counting when the rung drops.'], tp: ['TP نبضة: يبقى 1 مدة ثابتة مهما فعل المدخل.', 'TP, pulse: stays 1 for a fixed time whatever the input does.'], tonr: ['TONR يحفظ ما عدّه إذا انقطع السطر، ولا يرجع إلا بـ RESET.', 'TONR keeps its time when the rung drops, and clears only with RESET.'] };
  function ladder({ prog, mem, states, labels = {}, run }) {
    const M = mem || { bits: {}, timers: {} }, read = a => (/^(T|KT|C)\d/.test(a) ? !!(M.timers[a] || {}).dn : !!M.bits[a]), used = new Set(), outs = {};
    prog.forEach((r, i) => { r.cols.flat().forEach(e => e.addr && used.add(e.addr)); if (r.out && r.out.addr) { used.add(r.out.addr); (outs[r.out.addr] ||= []).push(i); } });
    if (!used.size) Object.keys(labels).forEach(a => used.add(a)); // no program yet: the wired addresses
    const ord = a => 'ISBFQKHMTC'.indexOf(a[0]), say = e => `${e.addr} = ${/^(gt|lt|eq)$/.test(e.type) ? `${r1((M.timers[e.addr] || {}).acc || 0)} ${{ gt: '>', lt: '<', eq: '=' }[e.type]} ${e.k}` : +read(e.addr)} ${{ no: '┤ ├', nc: '┤/├', p: '↑', n: '↓' }[e.type] || ''}`;
    return [...used].sort((a, b) => ord(a) - ord(b) || a.localeCompare(b, 'en', { numeric: true })).map(a => {
      const on = read(a), t = M.timers[a] || {}, rungs = outs[a] || [], main = (rungs.map(i => prog[i].out).find(x => x.type !== 'reset')) || {}, cnt = /^ct/.test(main.type), tm = /^t/.test(main.type), io = /^([IQM])(\d+)\.(\d)$/.exec(a), acc = t.acc || 0;
      const rung = i => {
        const r = prog[i], s = states && states[i], n = i + 1; if (!s || s.colStates.length !== r.cols.length) return [];
        if (s.power) return [T(`السطر ${n} متحقق: كل شروطه توصل الآن.`, `Rung ${n} is true: all its conditions pass now.`), r.cols.length ? F(r.cols.map((c, ci) => say(c.find((e, ei) => s.els[ci][ei]) || c[0])).join('   ·   ')) : ''];
        const bad = r.cols[s.colStates.findIndex(x => !x)] || [];
        return [bad.length > 1 ? T(`السطر ${n} غير متحقق. لا يوصل أي فرع من هذه:`, `Rung ${n} is false. None of these branches passes:`) : T(`السطر ${n} غير متحقق. الشرط الذي يمنعه:`, `Rung ${n} is false. The condition that blocks it:`), F(bad.map(say).join('   +   ')), bad.some(e => e.type === 'nc' && read(e.addr)) ? T('┤/├ تلامس NC: يوصل عندما تكون القيمة 0، ويقطع عندما تصير 1.', '┤/├ is an NC contact: it passes when the value is 0 and cuts when it becomes 1.') : ''];
      };
      return { id: a, sym: a, el: () => ladEl(a), name: labels[a] || T(...(KIND[a[0]] || ['', ''])), on, v: cnt ? `${acc} / ${main.preset}` : tm ? `${r1(acc)} / ${main.preset} s` : String(+on), n: cnt || tm ? acc + (on ? 1e5 : 0) : undefined,
        mean: () => [io ? T(`${io[1]} = ${IO[io[1]][0]}. ${io[2]} = رقم البايت، و ${io[3]} = رقم البت داخله (من 0 إلى 7).`, `${io[1]} = ${IO[io[1]][1]}. ${io[2]} = the byte and ${io[3]} = the bit inside it (0 to 7).`)
          : tm ? T(`${a} = مؤقت. الرقم الأول ما عدّه حتى الآن، والثاني الزمن المطلوب (PT).`, `${a} = timer. The first number is the time counted so far, the second the target (PT).`) : cnt ? T(`${a} = عداد. الرقم الأول العدد الحالي، والثاني العدد المطلوب (PV).`, `${a} = counter. The first number is the current count, the second the target (PV).`) : letter(a), cnt || tm ? '' : T('1 = نعم، و 0 = لا.', '1 = yes, 0 = no.')],
        why: () => [...(run === false ? [T('البرنامج متوقف (STOP)، فلا يُحسب شيء. اضغط RUN.', 'The program is stopped (STOP), so nothing is worked out. Press RUN.')] : rungs.length ? rungs.flatMap(rung) : [on ? T('1 لأن الزر أو الحساس الموصول بهذا العنوان يوصل الآن.', '1 because the button or sensor wired to this address is passing now.') : T('0 لأن الزر أو الحساس الموصول بهذا العنوان لا يوصل الآن.', '0 because the button or sensor wired to this address is not passing now.')]),
          rungs.some(i => prog[i].out.type === 'set') ? T('فيه SET: بعد أن يصير 1 يبقى 1 حتى يأتي RESET، حتى لو انقطع الشرط.', 'It uses SET: once 1 it stays 1 until a RESET, even if the condition drops.') : ''],
        calc: () => [tm ? F(`${r1(acc)} / ${main.preset} s  →  ${a} = ${+on}`) : cnt ? F(`${acc} / ${main.preset}  →  ${a} = ${+on}`) : '',
          tm ? T(...(TIMER[main.type] || TIMER.ton)) : cnt ? T('يتغير مرة واحدة كلما تحوّل السطر من 0 إلى 1، وليس طوال بقائه 1.', 'It counts once each time the rung goes from 0 to 1, not for as long as it stays 1.')
            : io && io[1] === 'I' ? T('المدخل الرقمي 24V يُقرأ 1 من 15V فأعلى، و 0 من 5V فأقل (معيار IEC 61131-2).', 'A 24V digital input reads 1 from 15V up and 0 from 5V down (IEC 61131-2).')
            : rungs.length ? T('يقرأ الـ PLC المداخل، ثم يحسب الأسطر من فوق إلى تحت، ثم يكتب المخارج، ويعيد هذا باستمرار. التوالي يعني «و» (·)، والتوازي يعني «أو» (+).', 'The PLC reads inputs, solves the rungs from top to bottom, writes outputs, and repeats. Series means AND (·), parallel means OR (+).') : T('الحرف والرقم اسم الجهاز في المخطط: كل تلامس يحمل نفس الاسم يتبعه.', 'The letter and number name the device in the drawing: every contact with that name follows it.')] };
    });
  }

  // ---------- Arduino: every pin the sketch uses
  function arduino({ st, inputs, wires = [] }) {
    const run = !!st; st = st || { mode: {}, out: {} };
    const out = [], servo = st.servo || {}, wired = wires.flat().map(t => /^b:([DA])(\d+)$/.exec(t)).filter(Boolean).map(m => +m[2] + (m[1] === 'A' ? 14 : 0));
    if (!wired.length && !run) wired.push(13); // nothing wired: the board's own LED
    for (const p of [...new Set([...Object.keys(st.mode), ...Object.keys(servo), ...wired].map(Number))].sort((a, b) => a - b)) {
      const id = p < 14 ? 'D' + p : 'A' + (p - 14), sv = servo[p], m = st.mode[p], isOut = m === 'out' || sv !== undefined, idle = !m && sv === undefined, o = st.out[p] || 0, pwm = o > 0 && o < 255;
      out.push({ id, sym: id, hot: true, on: isOut && o > 0, name: idle ? T('رجل موصولة', 'wired pin') : isOut ? T('رجل خرج', 'output pin') : T('رجل دخل', 'input pin'), v: idle ? '—' : sv !== undefined ? r0(sv) + '°' : isOut ? (pwm ? `${r0(o)} / 255` : o ? 'HIGH' : 'LOW') : m === 'pullup' ? 'INPUT_PULLUP' : 'INPUT',
        mean: () => [p < 14 ? T('D = رجل رقمية: تعرف حالتين فقط.', 'D = digital pin: it knows only two states.') : T('A = رجل تماثلية: تقيس الجهد بين 0 و 5V.', 'A = analog pin: it measures a voltage between 0 and 5V.'), T('HIGH = يوجد 5V، و LOW = صفر فولت.', 'HIGH = 5V is present, LOW = zero volts.')],
        why: () => [idle ? (run ? T('البرنامج لم يستعمل هذه الرجل بعد بالأمر pinMode.', 'The sketch has not used this pin with pinMode yet.') : T('لا قيمة لها الآن لأن البرنامج لا يعمل. اضغط «تشغيل» وراقبها.', 'It has no value now because the sketch is not running. Press Run and watch it.')) : sv !== undefined ? T('البرنامج كتب هذه الزاوية بالأمر servo.write().', 'The sketch wrote this angle with servo.write().') : isOut ? T('آخر أمر في البرنامج لهذه الرجل (digitalWrite أو analogWrite) أعطاها هذه القيمة.', 'The last command for this pin (digitalWrite or analogWrite) gave it this value.') : T('الأمر pinMode جعلها دخلاً: تقرأ ما يصلها من الزر أو الحساس.', 'pinMode made it an input: it reads what the button or sensor sends.'), m === 'pullup' ? T('PULLUP يربطها بـ 5V من الداخل، فتقرأ HIGH والزر متروك، و LOW وهو مضغوط.', 'PULLUP ties it to 5V inside, so it reads HIGH with the button released and LOW when pressed.') : ''],
        calc: () => (sv !== undefined || !isOut ? [] : [F(`U = ${r0(o)} ÷ 255 × 5 = ${((o / 255) * 5).toFixed(2)} V`), pwm ? T('PWM يشغّل الرجل ويطفئها بسرعة، وهذا متوسط الجهد. 255 لأن القيمة 8 بت: من 0 إلى 255.', 'PWM switches the pin on and off quickly and this is the average voltage. 255 because the value has 8 bits: 0 to 255.') : '', o && F('I = (5 − 2) ÷ 220 = 0.0136 A ≈ 14 mA'), o && T('مثال: لمبة حمراء (2V) مع مقاومة 220Ω. بلا مقاومة يزيد التيار فتحترق اللمبة.', 'Example: a red LED (2V) with a 220Ω resistor. Without it the current rises and the LED burns.')]) });
    }
    const pot = inputs && inputs.knob && inputs.knob.pot;
    if (pot !== undefined && wired.some(p => p > 13)) out.push({ id: 'adc', sym: 'analogRead', name: T('المقبض', 'The knob'), v: r0(pot * 1023), n: pot * 1023, mean: () => [T('رقم من 0 إلى 1023 يمثل الجهد على الرجل التماثلية.', 'A number from 0 to 1023 that stands for the voltage on the analog pin.')], why: () => [T('يتغير عندما تدير المقبض، لأن الجهد الذي يعطيه يتغير.', 'It changes when you turn the knob, because the voltage it gives changes.')], calc: () => [F(`${(pot * 5).toFixed(2)} ÷ 5 × 1023 = ${r0(pot * 1023)}`), T('1023 لأن المحوّل 10 بت: 1024 درجة تبدأ من الصفر.', '1023 because the converter has 10 bits: 1024 steps starting from zero.')] });
    return out;
  }

  // ---------- calculators: the working behind each result
  function tools() {
    const $i = id => document.getElementById(id), g = id => parseFloat($i(id).value) || 0, open = (document.querySelector('.tool:not([hidden])') || {}).id, R = (id, i) => ($i(id).querySelectorAll('b')[i] || {}).textContent || '';
    const row = (id, i, sym, name, by, mean, why, calc) => ({ id: id + i, sym, name, el: () => vis($i(id).querySelectorAll('b')[i]), v: R(id, i), by, mean: () => [mean], why: () => [why], calc: () => calc });
    const I = (P, U, pf, e, ph) => F(`I = P ÷ (${ph === 1 ? '' : '√3 × '}U × cosφ × η) = ${r0(P * 1000)} ÷ (${ph === 1 ? '' : '1.732 × '}${U} × ${pf} × ${e}) = ${r1((P * 1000) / ((ph === 1 ? 1 : S3) * U * pf * e))} A`);
    if (open === 'cable') {
      const ph = +$i('cPh').value, by = { kW: g('cP'), V: g('cV'), m: g('cL'), 'cosφ': g('cPf') }, i = parseFloat(R('cOut', 0)), S = parseFloat(R('cOut', 2)), k = g('cK') || 1;
      return [row('cOut', 0, 'I', T('تيار الحمل', 'Load current'), by, T('التيار الذي يسحبه الحمل من كل فاز.', 'The current the load draws from each phase.'), T('يزيد إذا زادت القدرة، وينقص إذا زاد الجهد أو معامل القدرة.', 'It rises with power and falls with a higher voltage or power factor.'), [I(g('cP'), g('cV'), g('cPf'), g('cEff'), ph)]),
        row('cOut', 1, 'mm²', T('المقطع حسب التيار', 'Size by current'), by, T('أصغر مقطع نحاس يتحمل التيار دون أن يسخن.', 'The smallest copper size that carries the current without overheating.'), T('يكبر إذا زاد التيار أو صغر معامل التخفيض (حرارة عالية أو كابلات متجاورة).', 'It grows with the current, or with a smaller derating factor (heat, cables side by side).'), [F(`Iz ≥ 1.25 × I ÷ k = 1.25 × ${r1(i)} ÷ ${k} = ${r1((1.25 * i) / k)} A`), T('1.25 هامش أمان 25%، ثم نختار أول مقطع يتحمل هذا التيار من جدول الكابلات.', '1.25 is a 25% margin; then we take the first size in the cable table that carries this current.')]),
        row('cOut', 2, 'S', T('المقطع المقترح', 'Suggested size'), by, T('المقطع النهائي بعد فحص التيار وهبوط الجهد معاً.', 'The final size after checking both current and voltage drop.'), T('قد يكون أكبر من المقطع حسب التيار إذا كانت المسافة طويلة.', 'It can be bigger than the size by current when the run is long.'), [T('نكبّر المقطع حتى يصير هبوط الجهد ضمن المسموح.', 'The size is raised until the voltage drop is within the limit.')]),
        row('cOut', 3, 'ΔU', T('هبوط الجهد', 'Voltage drop'), by, T('الجهد الذي يضيع في الكابل قبل أن يصل إلى الحمل.', 'The voltage lost in the cable before it reaches the load.'), T('يزيد مع الطول والتيار، وينقص كلما كبر المقطع.', 'It rises with length and current and falls with a bigger size.'), S ? [F(`ΔU% = ${ph === 3 ? '√3' : '2'} × I × L × ρ × cosφ ÷ S ÷ U × 100 = ${ph === 3 ? '1.732' : '2'} × ${r1(i)} × ${g('cL')} × 0.0225 × ${g('cPf')} ÷ ${S} ÷ ${g('cV')} × 100`), T('ρ = 0.0225 مقاومة النحاس وهو ساخن.', 'ρ = 0.0225 is the resistance of warm copper.')] : [])];
    }
    if (open === 'motor') {
      const sel = $i('mSt'), m = sel.value, sd = m === 'sd', by = { kW: g('mP'), V: g('mV'), [T('طريقة التشغيل', 'starting method')]: sel.selectedOptions[0].textContent }, i = parseFloat(R('mOut', 0)), ks = m === 'dol' ? 6.5 : sd ? 2.2 : 1.5, kq = m === 'vfd' ? 1.1 : 1.25;
      return [row('mOut', 0, 'In', T('التيار المقنن', 'Rated current'), by, T('In = التيار الطبيعي للمحرك عند حمله الكامل.', 'In = the motor’s normal current at full load.'), T('كل القيم الأخرى هنا محسوبة من هذا الرقم.', 'Every other value here is worked out from this number.'), [I(g('mP'), g('mV'), g('mPf'), g('mEff'), 3)]),
        row('mOut', 1, 'Ir', T('ضبط الأوفرلود', 'Overload setting'), by, T('Ir = الرقم الذي تضبطه على قرص الأوفرلود.', 'Ir = the number you set on the overload dial.'), sd ? T('في نجمة/دلتا يمر فيه تيار الملف وليس تيار الخط.', 'In star/delta it carries the winding current, not the line current.') : T('يساوي تيار المحرك تماماً حتى يحميه ولا يفصل بلا سبب.', 'Equal to the motor current, so it protects without false trips.'), [sd ? F(`Ir = In ÷ √3 = ${r1(i)} ÷ 1.732 = ${r1(i / S3)} A`) : F(`Ir = In = ${r1(i)} A`)]),
        row('mOut', 2, 'AC-3', T('الكونتاكتور', 'Contactor'), by, T('AC-3 = فئة تشغيل المحركات. نختار بها وليس بـ AC-1 الأكبر.', 'AC-3 = the motor duty class. Choose by it, not by the larger AC-1.'), T('أول مقاس في السوق يساوي التيار أو أكبر.', 'The first market size equal to or above the current.'), [F(`≥ ${r1(sd ? i / S3 : i)} A`)]),
        row('mOut', 3, 'Q', T('القاطع', 'Breaker'), by, T('القاطع الذي يحمي الكابل والمحرك من القصر.', 'The breaker that protects the cable and motor from a short.'), T('أكبر من تيار المحرك حتى لا يفصل عند البدء.', 'Above the motor current so it does not trip at start.'), [F(`≥ ${kq} × ${r1(i)} = ${r1(kq * i)} A`)]),
        row('mOut', 5, 'Ist', T('تيار البدء', 'Starting current'), by, T('التيار في أول لحظة والمحرك واقف.', 'The current in the first moment, with the motor at rest.'), T('طريقة التشغيل هي التي تغيّره.', 'The starting method is what changes it.'), [F(`${ks} × ${r1(i)} = ${r0(ks * i)} A`)])];
    }
    if (open === 'bus') return [row('bOut', 0, 'mm', T('مقاس البسبار', 'Busbar size'), { A: g('bI') }, T('العرض × السُمك بالمليمتر.', 'Width × thickness in millimetres.'), T('يكبر مع التيار المطلوب.', 'It grows with the current needed.'), [F(`≥ ${g('bI')} A`), T('أول مقاس نحاس في الجدول يتحمل التيار. قضيبان معاً يحملان 1.7 مرة وليس 2، لأن كل واحد يسخّن الآخر.', 'The first copper size in the table that carries the current. Two bars together carry 1.7 times, not 2, because each heats the other.')])];
    if (open === 'how') return [{ id: 'vf', sym: 'V/f', name: T('جهد الخرج', 'Output voltage'), v: r0(8 * g('hf')) + ' V', by: { Hz: g('hf') }, mean: () => [T('الإنفيرتر يغيّر الجهد مع التردد بنفس النسبة.', 'The drive changes voltage and frequency in proportion.')], why: () => [T('حتى يبقى المجال المغناطيسي، ومعه العزم، ثابتاً.', 'So the magnetic field, and with it the torque, stays constant.')], calc: () => [F(`U = 400 ÷ 50 × f = 8 × ${g('hf')} = ${r0(8 * g('hf'))} V`)] }];
    return [];
  }

  // ---------- one-off numbers of a page
  const heater = t => ({ id: 'tc', sym: 'PV / SV', name: T('منظم الحرارة', 'Temperature controller'), v: t.on ? `${r0(t.T)} / ${t.sv} °C` : '—', n: t.T, quiet: true, by: { SV: t.sv + '°', [T('خرج السخان', 'heater output')]: t.out ? 'ON' : 'OFF' },
    mean: () => [T('PV = الحرارة المقاسة الآن، و SV = الحرارة التي طلبتها.', 'PV = the temperature measured now, SV = the temperature you asked for.')],
    why: () => [t.out ? T('السخان يعمل لأن الحرارة نزلت تحت الحد الأدنى.', 'The heater is on because the temperature fell below the lower limit.') : T('السخان مطفأ، فالحرارة تنزل ببطء نحو حرارة الغرفة.', 'The heater is off, so it falls slowly towards room temperature.')],
    calc: () => [F(`ON < ${t.sv} − ${t.hys} = ${t.sv - t.hys}°C   ·   OFF > ${t.sv}°C`), T('الفرق بين الحدين (Hysteresis) يمنع السخان من الفتح والغلق المتكرر الذي يتلف التلامس.', 'The gap between the limits (hysteresis) stops the heater switching again and again, which wears the contact.')] });
  const simple = m => ({ id: 'M1', sym: 'M1 · n', el: () => vis('#pM1'), hot: true, name: T('سرعة المحرك', 'Motor speed'), v: r0(m.speed * 1750) + ' rpm', n: m.speed * 1750, mean: () => [T('rpm = دورة في الدقيقة.', 'rpm = revolutions per minute.')], why: () => [m.q1Trip ? T('Q1 فصل، فلا تصل الأوجه إلى المحرك.', 'Q1 tripped, so no phases reach the motor.') : T('تتبع الكونتاكتورات: إذا سُحب الكونتاكتور وصلت الأوجه ودار المحرك، وإذا أُفلت تباطأ بالقصور الذاتي.', 'It follows the contactors: when one pulls in the phases arrive and it turns; when it drops the motor coasts down.')], calc: () => [F('ns = 120 × 60 ÷ 4 = 1800 rpm'), T('السرعة الفعلية 1750 بسبب الانزلاق.', 'The real speed is 1750 because of slip.')] });

  function rows() {
    const B = root.wbBoard, out = [];
    if (root.whyVfd) out.push(...drive(root.whyVfd()));
    if (B && B.parts.length) out.push(...(B.parts.some(p => B.types[p.type].valve || B.types[p.type].cylinder) ? pneuBoard(B) : electric(B)));
    if (root.whyTc) out.push(heater(root.whyTc));
    if (root.whyMotor) out.push(simple(root.whyMotor));
    if (root.whyLad) out.push(...ladder(root.whyLad()));
    if (root.whyPn) out.push(...pneumatic(root.whyPn));
    for (const k in root.whyPins || {}) if (document.getElementById(k).offsetParent) out.push(...arduino(root.whyPins[k]()));
    if (typeof document !== 'undefined' && document.getElementById('cOut')) out.push(...tools());
    return out;
  }
  const api = { rows, electric, pneuBoard, pneumatic, ladder, drive, arduino };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Why = api;
  if (typeof document === 'undefined' || !document.body || new URLSearchParams(location.search).has('show')) return;

  // ---------- the panel
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const line = x => (x.f ? `<code dir="ltr">${esc(x.f)}</code>` : x.c ? `<p class="wy-cause">${esc(x.c)}</p>` : `<p>${esc(x)}</p>`);
  const block = (k, t, L) => { L = L.filter(Boolean); return L.length ? `<section class="wy-${k}"><h4>${t}</h4>${L.map(line).join('')}</section>` : ''; };
  const box = document.createElement('section'); box.id = 'why'; box.className = 'wy';
  box.innerHTML = `<header><h3>${T('📖 افهم الدائرة', '📖 Understand the circuit')}</h3><p>${T('اضغط أي رمز لتعرف معناه، ولماذا تغيّرت قيمته، وعلى أي حساب بُنيت.', 'Press any symbol to see what it means, why its value changed, and the calculation behind it.')}</p></header><div class="wy-chips"></div><div class="wy-out"></div>`;
  const chips = box.children[1], out = box.children[2], seen = new Map(), $1 = s => document.querySelector(s);
  const openTool = () => $1('#cOut') && $1('.tool:not([hidden])'); // tools.html only
  let pin = null, last = null, sig = '', shown = '';
  // Where it goes: right under the circuit of this page.
  function mount() {
    const b = $1('.board-scroll'), card = s => $1(s) && $1(s).closest('.card');
    const inside = b ? b.closest('.card') : $1('.lab-demo'), after = $1('.fx > #view3d') ? $1('.fx') : $1('#view3d') || ['#acStage', '#rbBench'].map($1).find(x => x && x.offsetParent) || openTool() || card('#pn') || card('#scene') || card('#power');
    if (!inside && !after) return;
    inside ? inside.appendChild(box) : after.after(box); box.classList.toggle('card', !inside);
  }
  chips.onclick = e => { const b = e.target.closest('[data-k]'); if (b) { pin = pin === b.dataset.k ? null : b.dataset.k; tick(); } };
  // A part touched on the board (not its lever or button) opens here too.
  document.addEventListener('pointerup', e => { const g = e.target.closest && e.target.closest('.board-scroll .wb-part'); if (!g || e.target.closest('[data-ctl], .wb-term')) return; const c = [...chips.children].find(x => x.dataset.part === g.dataset.id); if (c) { pin = c.dataset.k; tick(); } });

  function tick() {
    if (document.hidden) return;
    const R = rows(), tool = openTool(), B = root.wbBoard; box.hidden = !R.length; if (!R.length) return;
    if (!box.offsetParent || (tool && box.previousElementSibling !== tool)) mount();
    if (B && B.evs && B.evs.length) { const E = B.evs.splice(0); B.parts.forEach(p => { const m = E.filter(x => x.includes(p.id)).pop(); if (m) p.whyEv = m.replace(/^\S+\s/, ''); }); }
    const s = R.map(r => r.id + r.sym + r.name).join('|');
    if (s !== sig) {
      sig = s; chips.innerHTML = R.map(r => `<button type="button" data-k="${esc(r.id)}" data-part="${esc(r.part || '')}" title="${esc(r.name)}"><bdi dir="ltr">${esc(r.sym)}</bdi><b></b></button>`).join('');
      const has = k => R.some(r => r.id === k); [...seen.keys()].forEach(k => has(k) || seen.delete(k)); if (!has(pin)) pin = null; if (!has(last)) last = null;
    }
    let fresh = null;
    R.forEach((r, i) => {
      const c = chips.children[i], o = seen.get(r.id), by = r.by || {}; if (c.lastElementChild.textContent !== r.v) c.lastElementChild.textContent = r.v;
      if (!o) return seen.set(r.id, { v: r.v, n: r.n, still: 9, by, base: by });
      if (r.n === undefined || o.n === undefined ? r.v !== o.v : Math.abs(r.n - o.n) > 0.004 * Math.max(10, Math.abs(r.n))) {
        if (o.still > 2) { // a new change: remember where the value came from
          o.from = o.v; o.base = o.by; o.cause = ''; if (!r.quiet && (!fresh || r.hot || !fresh.hot)) fresh = r;
          c.classList.remove('wy-new'); void c.offsetWidth; c.classList.add('wy-new');
        }
        o.still = 0; o.v = r.v; o.n = r.n;
      } else o.still++;
      if (o.still < 3) { const d = Object.keys(by).find(k => k in o.base && o.base[k] !== by[k]); if (d) o.cause = `${d}: ${o.base[d]} ${T('←', '→')} ${by[d]}`; } // the cause that changed with it
      o.by = by;
    });
    if (fresh) last = fresh.id;
    const cur = R.find(r => r.id === (pin || last)) || R.find(r => r.hot) || R[0], o = seen.get(cur.id);
    [...chips.children].forEach((c, i) => { c.setAttribute('aria-pressed', R[i] === cur); c.classList.toggle('hi', !!R[i].on); });
    const html = `<div class="wy-head"><bdi dir="ltr">${esc(cur.sym)}</bdi><span>${esc(cur.name)}</span><em dir="ltr">${o.from !== undefined && o.from !== cur.v ? esc(o.from) + ' → ' : ''}<b>${esc(cur.v)}</b></em></div>
      <div class="wy-3">${block('m', T('ما معناه؟', 'What does it mean?'), cur.mean())}${block('w', T('لماذا هذه القيمة الآن؟', 'Why this value now?'), [o.cause ? { c: o.cause } : '', ...cur.why()])}${block('c', T('على أي أساس؟', 'What is it based on?'), cur.calc())}</div>`;
    if (html !== shown) { shown = html; out.innerHTML = html; }
  }
  setInterval(tick, 300); tick();
})(typeof window !== 'undefined' ? window : globalThis);
