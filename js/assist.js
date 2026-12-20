/* Wiring assistant: reads the circuit on a wiring board and says what to do next.
   assistSteps(board, { ref, check, P }) -> [{ kind, text, why, a, b, c, part, add, wire }], most urgent first (pure, tested in
   tests/assist.test.js). ref = the lesson's finished panel: steps come from the difference with it; parts the student
   added, and free panels, are checked with the rules of a normal motor panel below.
   Assistant(board, opts) = the card: shows the current step, makes its terminals glow, can make the connection itself. */
(function () {
  const COL = { L1: '#8b4513', L2: '#1f2937', L3: '#6b7280', N: '#2563eb', PE: '#16a34a', C: '#dc2626' };
  const PH = ['L1', 'L2', 'L3'];

  function nets(wires, labels = {}) {
    const par = {}, f = x => (par[x] && par[x] !== x ? (par[x] = f(par[x])) : x), u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
    wires.forEach(w => !w.burnt && u(w.a, w.b));
    const first = {}; for (const id in labels) { const n = labels[id].name; if (first[n]) u(first[n], id); else first[n] = id; }
    return f;
  }
  // Two supply lines (or a line and N / PE) joined by wires alone: the wire whose removal clears it is the mistake.
  function shortWire(board) {
    const X = board.parts.filter(p => p.type === 'supply' || p.type === 'sSupply');
    const bad = ws => { const f = nets(ws, board.labels); return X.some(x => { const r = ['L1', 'L2', 'L3', 'N', 'PE'].map(n => f(x.id + '.' + n)); return r.some((a, i) => r.some((b, j) => j > i && a === b && !(i === 3 && j === 4))); }); };
    if (!bad(board.wires)) return null;
    for (let i = board.wires.length - 1; i >= 0; i--) if (!bad(board.wires.filter((_, j) => j !== i))) return board.wires[i];
    return board.wires[board.wires.length - 1];
  }

  function assistSteps(board, { ref = null, check = null, P = null } = {}) {
    const out = [], TY = board.types, by = t => board.parts.filter(p => p.type === t), id = (p, n) => p.id + '.' + n;
    const used = new Set(board.wires.flatMap(w => [w.a, w.b])); Object.keys(board.labels || {}).forEach(k => used.add(k));
    const f = nets(board.wires, board.labels), name = p => `${p.id} (${TY[p.type].name})`;
    const join = (a, b, c, why) => out.push({ kind: 'wire', a, b, c: COL[c] || c, why, text: `وصّل ${a} مع ${b}` });

    board.parts.filter(p => p.st && (p.st.burnt || p.st.blown || p.st.welded)).forEach(p => out.push({ kind: 'fault', part: p.id, text: `${name(p)} تلف`, why: 'اضغط «إعادة ضبط الأعطال» لتبديله، ثم صحّح سبب التلف قبل التشغيل.' }));
    const sw = shortWire(board);
    if (sw) out.push({ kind: 'cut', a: sw.a, b: sw.b, wire: sw, text: `احذف السلك بين ${sw.a} و ${sw.b}`, why: 'يوصل نقطتي تغذية مختلفتين مباشرة، وهذا قصر يفصل القاطع فوراً.' });

    const inRef = new Set(ref ? ref.parts.map(p => p.id) : []), has = t => board.parts.some(p => p.id === t.split('.')[0]);
    if (ref && check) {
      ref.parts.filter(p => !has(p.id)).forEach(p => out.push({ kind: 'add', add: p.type, text: `أضف القطعة: ${(TY[p.type] || {}).name}`, why: 'هي جزء من هذه الدائرة. اخترها من قائمة القطع ثم اضغط مكاناً فارغاً.' }));
      // same-name net labels count as wires
      const L = board.labels || {}, last = {}, lw = []; for (const k in L) { if (last[L[k].name]) lw.push({ a: last[L[k].name], b: k }); last[L[k].name] = k; }
      const r = check(ref, [...board.wires, ...lw].filter(w => inRef.has(w.a.split('.')[0]) && inRef.has(w.b.split('.')[0])));
      r.wrong.forEach(w => { if (!sw || w.a !== sw.a || w.b !== sw.b) out.push({ kind: 'cut', a: w.a, b: w.b, wire: board.wires.find(x => x.a === w.a && x.b === w.b), text: `احذف السلك بين ${w.a} و ${w.b}`, why: w.text }); });
      r.missing.filter(w => has(w.a) && has(w.b)).forEach(w => join(w.a, w.b, (ref.wires.find(x => x.a === w.a && x.b === w.b) || {}).c, w.text));
    }
    const mine = board.parts.filter(p => !inRef.has(p.id));
    if (TY.contactor && mine.length) rules();
    else if (!TY.contactor) mine.forEach(p => TY[p.type].terms(p).forEach(([n]) => { if (!used.has(id(p, n)) && !/^(supply|sSupply)$/.test(p.type)) out.push({ kind: 'open', a: id(p, n), text: `الطرف ${id(p, n)} غير موصول`, why: window.PartInfo ? `${TY[p.type].name}: ${PartInfo.termText(PartInfo.sheets[p.type] || {}, n)}` : TY[p.type].name }); }));

    // ---- rules of a normal motor panel, in wiring order: supply, breaker, contactor, overload, motor, then control
    function rules() {
      const X = by('supply')[0], Q3 = [...by('mcb3'), ...by('mpcb')], Q1 = by('mcb1')[0], K = by('contactor'), F = by('overload')[0], M = [...by('motor3'), ...by('motor6')];
      const stop = [...by('estop'), ...by('pbNC')], start = by('pbNO'), own = new Set(mine), open = (p, n) => own.has(p) && !used.has(id(p, n));
      const need = (type, why) => out.push({ kind: 'add', add: type, text: `أضف القطعة: ${TY[type].name}`, why });
      if (!X) return need('supply', 'كل دائرة تحتاج مصدر تغذية.');
      if (M.length) {
        if (!Q3.length) need('mcb3', 'يحمي دائرة المحرك من القصر ويفصل الأوجه الثلاثة.');
        if (!K.length) need('contactor', 'المحرك يحتاج كونتاكتوراً يشغّله ويوقفه.');
        if (!F && !by('mpcb').length) need('overload', 'يحمي المحرك من الحمل الزائد.');
      }
      const coils = [...K, ...by('relay'), ...by('timer'), ...by('timerOff')], loads = [...by('lamp'), ...by('buzzer')];
      if (!Q1 && (coils.length || loads.length || by('fan').length)) need('mcb1', 'يحمي دائرة التحكم من القصر.');
      // free(): the student has not started on these points yet, so the usual place is safe to propose
      const pole = (from, fo, to, ti, why) => PH.forEach((ph, i) => { if (open(to, ti[i])) join(id(from, fo[i]), id(to, ti[i]), ph, why); });
      const IN = ['1', '3', '5'], OUT = ['2', '4', '6'];
      Q3.forEach(q => pole(X, PH, q, IN, `${q.id} يأخذ الأوجه الثلاثة من التغذية.`));
      if (Q1 && open(Q1, '1')) join(Q3[0] ? id(Q3[0], '2') : id(X, 'L1'), id(Q1, '1'), 'L1', 'دائرة التحكم تأخذ فازاً واحداً عبر قاطعها.');
      if (Q3[0] && M.length) K.forEach(k => pole(Q3[0], OUT, k, IN, `تلامسات القدرة في ${k.id} تأتي بعد القاطع.`));
      if (F && K[0] && M.length) pole(K[0], OUT, F, IN, 'الأوفرلود يأتي بعد الكونتاكتور ليقيس تيار المحرك.');
      M.forEach(m => {
        const six = m.type === 'motor6', src = F || K[0];
        if (src) pole(src, OUT, m, six ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W'], 'أطراف المحرك تأخذ الأوجه من آخر قطعة في دائرة القدرة.');
        if (open(m, 'PE')) join(id(X, 'PE'), id(m, 'PE'), 'PE', 'الأرضي يحميك إذا لامس الفاز هيكل المحرك.');
        if (six) [['U1', 'W2'], ['V1', 'U2'], ['W1', 'V2']].forEach(([a, b], i) => open(m, b) && join(id(m, a), id(m, b), PH[i], 'هذا ربط دلتا. لبدء نجمة/دلتا حمّل لوحة «نجمة دلتا» الجاهزة.'));
      });
      if (!Q1) return;
      // control chain: breaker -> overload 95-96 -> stop buttons -> start button / seal-in contact -> coil -> N
      let at = id(Q1, '2');
      const series = (p, a, b, why) => { if (open(p, a)) join(at, id(p, a), 'C', why); at = id(p, b); };
      if (F) series(F, '95', '96', 'تلامس 95-96 يقطع التحكم عند الحمل الزائد.');
      stop.forEach(s => series(s, '11', '12', `${s.id} مغلق عادةً، والضغط عليه يقطع كل ما بعده.`));
      const k0 = K[0] || by('relay')[0], bus = at;
      if (k0 && start[0]) {
        if (open(start[0], '13')) join(bus, id(start[0], '13'), 'C', 'زر التشغيل يأخذ الفاز بعد أزرار الإيقاف.');
        if (open(start[0], '14')) join(id(start[0], '14'), id(k0, 'A1'), 'C', 'الضغط على زر التشغيل يغذي الملف.');
        if (k0.type === 'contactor') {
          if (open(k0, '13')) join(id(start[0], '13'), id(k0, '13'), 'C', 'بداية الإمساك الذاتي: التلامس 13-14 على التوازي مع زر التشغيل.');
          if (open(k0, '14')) join(id(start[0], '14'), id(k0, '14'), 'C', 'نهاية الإمساك الذاتي: يبقى الملف مغذى بعد ترك الزر.');
        }
      } else if (k0 && !start.length && M.length && ![...by('sel2'), ...by('sel3'), ...by('limit'), ...by('float'), ...by('thermo')].length) need('pbNO', 'بدون زر تشغيل لا يصل الفاز إلى ملف الكونتاكتور.');
      start.slice(1).forEach((s, i) => { const k = K[i + 1]; if (open(s, '13')) join(bus, id(s, '13'), 'C', 'زر التشغيل يأخذ الفاز بعد أزرار الإيقاف.'); if (open(s, '14')) join(id(s, '14'), id(k || k0 || s, k || k0 ? 'A1' : '13'), 'C', 'الضغط على زر التشغيل يغذي الملف.'); });
      [...by('sel2'), ...by('sel3'), ...by('limit'), ...by('float'), ...by('thermo')].forEach(s => {
        if (open(s, '13')) join(bus, id(s, '13'), 'C', 'التلامس 13-14 يأخذ الفاز من دائرة التحكم.');
        if (k0 && open(s, '14')) join(id(s, '14'), id(k0, 'A1'), 'C', 'عند إغلاق 13-14 يتغذى الملف.');
      });
      // coils that follow the main one, then every return to neutral
      coils.forEach(k => {
        if (k !== k0 && k0 && open(k, 'A1')) join(id(k0, 'A1'), id(k, 'A1'), 'C', `${k.id} يعمل مع ${k0.id} لأن ملفيهما على التوازي.`);
        if (open(k, 'A2')) join(id(X, 'N'), id(k, 'A2'), 'N', 'نهاية الملف ترجع دائماً إلى النيوترال.');
      });
      loads.forEach(h => {
        const alarm = F && (h.type === 'buzzer' || (h.props || {}).color === 'red');
        if (alarm) { if (open(F, '97')) join(id(Q1, '2'), id(F, '97'), 'C', 'تلامس 97-98 يغلق عند العطل فقط.'); if (open(h, 'X1')) join(id(F, '98'), id(h, 'X1'), 'C', `${h.id} يعمل عند فصل الأوفرلود.`); }
        else if (k0 && open(h, 'X1')) join(id(k0, 'A1'), id(h, 'X1'), 'C', `${h.id} تضيء عندما يعمل ${k0.id}.`);
        else if (open(h, 'X1')) join(bus, id(h, 'X1'), 'C', `${h.id} تأخذ الفاز من دائرة التحكم.`);
        if (open(h, 'X2')) join(id(X, 'N'), id(h, 'X2'), 'N', 'الطرف الثاني يرجع إلى النيوترال.');
      });
      by('fan').forEach(m => { if (open(m, 'L')) join(id(Q1, '2'), id(m, 'L'), 'C', 'المروحة تأخذ الفاز من قاطع التحكم.'); if (open(m, 'N')) join(id(X, 'N'), id(m, 'N'), 'N', 'الطرف الثاني يرجع إلى النيوترال.'); });
    }
    if (out.length || !P) return out;

    // ---- wired: now operate it, and explain what stops it
    board.parts.filter(p => TY[p.type].breaker && !p.st.on).forEach(p => out.push({ kind: 'do', part: p.id, text: `ارفع ذراع ${name(p)}`, why: p.st.trip ? 'القاطع فصل بسبب عطل. صحّح السبب ثم ارفعه.' : 'التغذية لا تمر قبل رفع القاطع.' }));
    if (out.length) return out;
    board.parts.filter(p => TY[p.type].thermal && !TY[p.type].breaker && p.st.trip).forEach(p => out.push({ kind: 'do', part: p.id, text: `اضغط R على ${name(p)} بعد أن يبرد`, why: 'الأوفرلود فصل بسبب حمل زائد. خفّف الحمل أو صحّح ضبط Ir.' }));
    const M = board.parts.filter(p => TY[p.type].motor), run = m => m.st.mode && !['off', 'open', 'single'].includes(m.st.mode);
    if (!out.length && M.length && !M.some(run)) {
      const s = board.parts.find(p => p.type === 'pbNO') || board.parts.find(p => /^sel/.test(p.type));
      const why = window.whyNot ? whyNot(board, P, M[0]).join('\n') : '';
      out.push({ kind: 'do', part: (s || M[0]).id, text: s ? `اضغط ${name(s)} لتشغيل المحرك` : 'شغّل المحرك', why });
    }
    if (!out.length) out.push({ kind: 'done', text: 'الدائرة موصولة وتعمل ✅', why: 'جرّب الإيقاف والتشغيل، أو أضف قطعة جديدة وسأرشدك إلى توصيلها.' });
    return out;
  }
  window.assistSteps = assistSteps;

  // Design mistakes on a motor panel, read from the wires alone (switch states ignored), so they show while the student
  // builds. Only clear mistakes: a missing wire is not one, except the motor's earth once the panel is switched on.
  const KW_A = 1.93; // rated current per kW of a 400 V motor (pf 0.85, efficiency 0.88)
  function designIssues(board) {
    const TY = board.types, out = [], by = t => board.parts.filter(p => p.type === t), X = by('supply')[0];
    if (!X || !TY.contactor) return out;
    const f = nets(board.wires, board.labels), used = new Set(board.wires.flatMap(w => [w.a, w.b])); Object.keys(board.labels || {}).forEach(k => used.add(k));
    const t = (p, n) => p.id + '.' + n, net = x => f(x), ph = PH.map(n => net(t(X, n))), N = net(t(X, 'N')), PE = net(t(X, 'PE'));
    const add = (id, title, think, hint, fix, go, seq) => out.push({ id: 'd' + id, title, think, hint, fix, go, seq });
    // Moves that repair it, for the guide on the board (js/guide.js): pick the part, type its setting, move its return wire.
    const pick = p => ({ act: 'tap', at: ['part:' + p.id], sel: p.id, need: '#props', say: `اضغط ${p.id} لتفتح خصائصه.` });
    const set = (k, v, say) => ({ act: 'set', at: [`#props [data-p="${k}"]${k === 'Ir' ? ', #ir' : ''}`], need: k === 'Ir' ? '' : '#props', val: v, say });
    const toN = x => { const w = board.wires.find(w => (w.a === x && w.b !== t(X, 'N')) || (w.b === x && w.a !== t(X, 'N'))); return [...(w ? [{ act: 'cut', a: w.a, b: w.b }] : []), { act: 'wire', a: t(X, 'N'), b: x, c: COL.N }]; };
    const live = board.parts.some(p => TY[p.type].breaker && p.st && p.st.on);
    // 1. coils, lamps and fans return to neutral, never to a phase or to earth
    const ret = [...['contactor', 'relay', 'timer', 'timerOff'].flatMap(k => by(k).map(p => [p, 'A2', 'A1', 'ملف'])), ...['lamp', 'buzzer'].flatMap(k => by(k).map(p => [p, 'X2', 'X1', 'طرف'])), ...by('fan').map(p => [p, 'N', 'L', 'طرف'])];
    ret.forEach(([p, r, a, w]) => {
      const n = net(t(p, r)), two = ph.includes(n) && ph.includes(net(t(p, a))) && net(t(p, a)) !== n;
      if (ph.includes(n)) add('ph' + p.id, two ? `${w} ${p.id} بين فازين (400V)` : `${t(p, r)} موصول بفاز وليس بالنيوترال`, `${p.id} يعمل على 230V. بين أي نقطتين يجب أن يأخذ جهده؟`,
        `الفاز يدخل من ${a} عبر الأزرار والتلامسات، و${r} يرجع إلى النيوترال. بين فازين يصبح الجهد 400V فيحترق الملف أو اللمبة.`, `انقل سلك ${t(p, r)} من الفاز إلى ${t(X, 'N')}.`, toN(t(p, r)), true);
      else if (n === PE) add('pe' + p.id, `${t(p, r)} موصول بالأرضي`, 'هل الأرضي موصل يحمل تيار التشغيل؟', 'الأرضي للحماية فقط ولا يحمل تيار الأحمال. تيار الرجوع مكانه النيوترال، وإلا فصل قاطع التسرب أو صار هيكل اللوحة خطراً.', `انقل سلك ${t(p, r)} إلى ${t(X, 'N')}.`, toN(t(p, r)), true);
    });
    // 2. neutral and earth joined inside the panel
    if (N === PE) add('npe', 'النيوترال موصول بالأرضي داخل اللوحة', 'ما الفرق بين وظيفة N ووظيفة PE؟', 'N يحمل تيار الرجوع، و PE يبقى بلا تيار ليحميك. ربطهما في اللوحة يجعل تيار الرجوع يمر في الهياكل ويُفصل قاطع التسرب.', 'احذف السلك الذي يربط N مع PE.', ((w = board.wires.find(x => { const g = nets(board.wires.filter(y => y !== x), board.labels); return g(t(X, 'N')) !== g(t(X, 'PE')); })) => w && [{ act: 'cut', a: w.a, b: w.b }])());
    const M = [...by('motor3'), ...by('motor6')], mt = m => (m.type === 'motor6' ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W']).map(n => t(m, n));
    const K = by('contactor'), th = [...by('overload'), ...by('mpcb')];
    const outs = p => ['2', '4', '6'].map(n => net(t(p, n))), ins = p => ['1', '3', '5'].map(n => net(t(p, n)));
    M.forEach(m => {
      const mn = mt(m).map(net), In = +((m.props || {}).kW || 0) * KW_A * (m.type === 'motor6' ? 1 / Math.sqrt(3) : 1); // star-delta: the parts carry the winding current In/√3
      // 3. the motor fed straight from the supply or its breaker, skipping the contactor
      if (K.length && mn.some(n => ph.includes(n) || by('mcb3').some(q => outs(q).includes(n))))
        add('by' + m.id, `${m.id} موصول بالتغذية مباشرة بدون الكونتاكتور`, 'إذا رفعت القاطع الآن، من سيوقف المحرك؟', 'أطراف المحرك تأخذ الأوجه من الكونتاكتور (أو الأوفرلود بعده)، لا من القاطع أو التغذية. هكذا يشتغل المحرك فور رفع القاطع ولا تتحكم فيه الأزرار.', `انقل أسلاك أطراف ${m.id} إلى مخارج الكونتاكتور 2-4-6 أو مخارج الأوفرلود.`, [{ act: 'look', at: [...mt(m), ...['2', '4', '6'].map(n => t(th[0] || K[0], n))].map(x => 'term:' + x), say: `أطراف ${m.id} تأتي من هنا: مخرج ${(th[0] || K[0]).id} على الأطراف 2 و4 و6.` }]);
      // 4. switched on without earth
      if (live && mt(m).every(x => used.has(x)) && !used.has(t(m, 'PE'))) add('ear' + m.id, `${m.id} بدون أرضي والتغذية مرفوعة`, 'لو لامس سلك الفاز هيكل المحرك، أين يذهب التيار؟', 'بدون PE يصبح الهيكل على جهد الفاز ويمر التيار في جسم من يلمسه. الأرضي يحوّله إلى خطأ يفصله القاطع.', `افصل القاطع ثم وصّل ${t(X, 'PE')} مع ${t(m, 'PE')}.`, [{ act: 'wire', a: t(X, 'PE'), b: t(m, 'PE'), c: COL.PE }]);
      if (!In) return;
      // 5. protection set far from the motor's rated current
      th.filter(p => outs(p).some(n => mn.includes(n))).forEach(p => {
        const Ir = +(p.props || {}).Ir; if (!Ir) return;
        if (Ir > In * 1.25) add('irh' + p.id, `ضبط ${p.id} أعلى من تيار ${m.id}`, `تيار ${m.id} المقنن حوالي ${In.toFixed(1)}A، والضبط ${Ir}A. متى سيفصل عند الحمل الزائد؟`, 'الأوفرلود يُضبط على تيار لوحة المحرك (In). ضبط أعلى بكثير يترك الملفات تسخن حتى تحترق دون فصل.', `اضبط Ir في ${p.id} قريباً من ${In.toFixed(1)}A.`, [pick(p), ...(+p.props.max < In ? [set('max', Math.ceil(In * 1.2), `مدى الأوفرلود لا يصل إلى ${In.toFixed(1)}A. وسّع نهاية المدى إلى ${Math.ceil(In * 1.2)} ثم اضغط Enter.`)] : []), ...(+p.props.min > In ? [set('min', +(In * 0.7).toFixed(1), `خفّض بداية المدى إلى ${(In * 0.7).toFixed(1)} ثم اضغط Enter.`)] : []), set('Ir', +In.toFixed(1), `اكتب ${In.toFixed(1)} في «ضبط Ir» ثم اضغط Enter.`)]);
        else if (Ir < In * 0.9) add('irl' + p.id, `ضبط ${p.id} أقل من تيار ${m.id}`, `تيار ${m.id} المقنن حوالي ${In.toFixed(1)}A، والضبط ${Ir}A. ماذا سيحدث عند الحمل الكامل؟`, 'ضبط أقل من In يجعل الأوفرلود يفصل والمحرك يعمل بحمله الطبيعي.', `اضبط Ir في ${p.id} قريباً من ${In.toFixed(1)}A، وإذا خرج عن مداه فاختر أوفرلود بمدى أكبر.`, [pick(p), ...(+p.props.max < In ? [set('max', Math.ceil(In * 1.2), `مدى الأوفرلود لا يصل إلى ${In.toFixed(1)}A. وسّع نهاية المدى إلى ${Math.ceil(In * 1.2)} ثم اضغط Enter.`)] : []), ...(+p.props.min > In ? [set('min', +(In * 0.7).toFixed(1), `خفّض بداية المدى إلى ${(In * 0.7).toFixed(1)} ثم اضغط Enter.`)] : []), set('Ir', +In.toFixed(1), `اكتب ${In.toFixed(1)} في «ضبط Ir» ثم اضغط Enter.`)]);
      });
      // 6. a contactor smaller than the motor
      const up = [...mn, ...th.filter(p => outs(p).some(n => mn.includes(n))).flatMap(ins)]; // the contactor feeds the motor directly or through the overload
      K.filter(k => outs(k).some(n => up.includes(n)) && +(k.props || {}).rating && +k.props.rating < In * 0.95).forEach(k => add('kr' + k.id, `${k.id} أصغر من تيار ${m.id}`, `الكونتاكتور ${k.props.rating}A والمحرك حوالي ${In.toFixed(1)}A. ماذا يحدث لتلامساته؟`, 'تيار أكبر من مقنن التلامسات يسخّنها حتى تلتحم، فلا يتوقف المحرك عند الإيقاف.', `اختر كونتاكتوراً مقننه (AC-3) ${Math.ceil(In)}A أو أكثر.`, [pick(k), set('rating', [9, 12, 18, 25, 32, 40, 50, 65, 80, 95, 115, 125].find(r => r >= In) || 125, `اكتب المقنن المناسب (AC-3): ${[9, 12, 18, 25, 32, 40, 50, 65, 80, 95, 115, 125].find(r => r >= In) || 125}A ثم اضغط Enter.`)]));
    });
    // 7. two contactors on the same input and output points (reversing) without an interlock: both on = short circuit.
    // An unwired terminal is its own net, so sharing a net means a real wire.
    const share = (x, y) => x.some(n => y.includes(n));
    K.forEach((a, i) => K.slice(i + 1).forEach(b => {
      if (share(ins(a), ins(b)) && share(outs(a), outs(b)) && ![a, b].some(k => used.has(t(k, '21')) || used.has(t(k, '22'))))
        add('il' + a.id + b.id, `${a.id} و ${b.id} بدون تعشيق`, `ماذا يحدث إذا عمل ${a.id} و ${b.id} في نفس اللحظة؟`, 'في عكس الاتجاه يبدّل أحدهما فازين، فإذا عملا معاً صار قصراً بين الأوجه. التعشيق تلامس 21-22 من كل كونتاكتور قبل ملف الآخر.', `ضع ${t(a, '21')}-22 على التوالي قبل ${t(b, 'A1')}، و ${t(b, '21')}-22 قبل ${t(a, 'A1')}.`, [{ act: 'look', at: [t(a, '21'), t(a, '22'), t(b, 'A1')].map(x => 'term:' + x), say: `مرّر طريق ملف ${b.id} عبر التلامس المغلق ${t(a, '21')}-22.` }, { act: 'look', at: [t(b, '21'), t(b, '22'), t(a, 'A1')].map(x => 'term:' + x), say: `ومرّر طريق ملف ${a.id} عبر ${t(b, '21')}-22. الآن لا يعمل الاثنان معاً.` }]);
    }));
    return out;
  }

  // Wires the board has had: one that was there and is gone was removed, not "still to be made".
  const pair = (a, b) => [a, b].sort().join('|');
  // pair -> the look (1, 2, 3...) in which it was first seen, so a wire that replaced a removed one is known to be newer.
  const remember = board => { const s = (board._seen ||= new Map()), g = (board._gen = (board._gen || 0) + 1); board.wires.forEach(w => { const k = pair(w.a, w.b); if (!s.has(k)) s.set(k, g); }); return s; };

  // Direction of each motor from the wiring alone (switch states ignored): breakers and overloads closed, then one
  // contactor at a time. dir 1 = L1-L2-L3 reach U-V-W in that order (the simulator's ↻), -1 = two phases swapped.
  // k is the contactor that gives that direction, or null for a motor wired with no contactor in its way.
  function motorDirs(board) {
    const TY = board.types, X = board.parts.find(p => p.type === 'supply'), out = [];
    if (!X) return out;
    const poled = board.parts.filter(p => TY[p.type] && TY[p.type].poles), K = poled.filter(p => p.type === 'contactor');
    const close = ps => ps.flatMap(p => TY[p.type].poles.map(([a, b]) => ({ a: p.id + '.' + a, b: p.id + '.' + b })));
    const base = close(poled.filter(p => p.type !== 'contactor')), M = board.parts.filter(p => TY[p.type] && TY[p.type].motor), done = new Set();
    for (const k of [null, ...K]) {
      const f = nets([...board.wires, ...base, ...(k ? close([k]) : [])], board.labels), ph = PH.map(n => f(X.id + '.' + n));
      if (new Set(ph).size < 3) continue; // two phases joined: a short, reported elsewhere
      M.forEach(m => {
        if (done.has(m.id)) return; // fed with no contactor: it is not switched at all
        const idx = (TY[m.type].motor === 6 ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W']).map(n => ph.indexOf(f(m.id + '.' + n)));
        if (idx.some(i => i < 0) || new Set(idx).size < 3) return;
        if (!k) done.add(m.id);
        out.push({ m: m.id, k: k && k.id, dir: (idx[1] - idx[0] + 3) % 3 === 1 ? 1 : -1, U: (TY[m.type].motor === 6 ? 'U1' : 'U') });
      });
    }
    return out;
  }
  window.motorDirs = motorDirs;

  // Rotation: one direction only and it is reversed, or two contactors that should reverse it turn it the same way.
  function rotationIssues(board) {
    const D = motorDirs(board), out = [];
    // swap the wires on terminals x and y: take both off, then put each on the other's place
    const swap = (x, y) => { const at = p => board.wires.find(w => w.a === p || w.b === p), u = at(x), v = at(y), far = (w, p) => (w.a === p ? w.b : w.a);
      return u && v && u !== v ? [{ act: 'cut', a: u.a, b: u.b }, { act: 'cut', a: v.a, b: v.b }, { act: 'wire', a: far(u, x), b: y, c: u.c }, { act: 'wire', a: far(v, y), b: x, c: v.c }] : undefined; };
    [...new Set(D.map(d => d.m))].forEach(m => {
      const L = D.filter(d => d.m === m), six = L[0].U === 'U1', t = n => `${m}.${n}${six ? '1' : ''}`;
      if (L.length === 1 && L[0].dir < 0) out.push({ id: 'rev' + m, title: `${m} سيدور عكس الاتجاه`, think: `بأي ترتيب تصل L1 و L2 و L3 إلى ${t('U')} و ${t('V')} و ${t('W')}؟`,
        hint: 'تبديل أي فازين بين التغذية والمحرك يعكس الدوران. هذا يتلف المضخات والضواغط والمراوح التي لها اتجاه واحد. إذا كان العكس مقصوداً فتجاهل التنبيه.',
        fix: `تتبّع الأوجه من التغذية حتى المحرك، وأرجع الترتيب: L1 إلى ${t('U')}، L2 إلى ${t('V')}، L3 إلى ${t('W')}. أسهل طريقة: بدّل سلكين عند أطراف المحرك.`, go: swap(t('U'), t('V')), seq: true });
      if (L.length > 1 && L.every(d => d.dir === L[0].dir)) out.push({ id: 'same' + m, title: `${L.map(d => d.k).join(' و ')} يديران ${m} في نفس الاتجاه`, think: `إذا عمل ${L[1].k} بدل ${L[0].k}، ما الذي يتغير في ترتيب الأوجه عند ${m}؟`,
        hint: 'كونتاكتور العكس يجب أن يبدّل فازين (مثلاً L1 مع L3) بين مدخله ومخرجه. إذا وصل الأوجه بنفس الترتيب فلن ينعكس المحرك أبداً.',
        fix: `بدّل سلكين من الثلاثة في مدخل ${L[1].k} (مثل الطرف 1 مع الطرف 5).`, go: swap(L[1].k + '.1', L[1].k + '.5'), seq: true });
    });
    return out;
  }

  // Mistakes for the page's assistant (js/coach.js): wrong wires, damage, and parts that stay dead after the breakers are on.
  // A wire still to be made is not a mistake while the student is building; it is once removed, or once the power is on.
  window.assistIssues = function (board, o) {
    const seen = new Map(board._seen || []), live = board.parts.some(p => board.types[p.type].breaker && p.st && p.st.on); remember(board);
    const S = assistSteps(board, o), gone = S.filter(s => s.kind === 'wire' && ((live && o && o.ref) || seen.has(pair(s.a, s.b))));
    // A removed wire with a newer wire on one of its two terminals was moved: name both places. If the circuit still
    // needs the old wire it is a mistake until put back; otherwise a 90 s notice, since the move may be a correction.
    const age = w => (seen.has(pair(w.a, w.b)) ? seen.get(pair(w.a, w.b)) : Infinity), cur = new Set(board.wires.map(w => pair(w.a, w.b)));
    const T = (board._movedAt ||= new Map()), now = Date.now(), moved = [], claimed = new Set(); // each new wire explains one move
    const moves = new Map([...seen.keys()].filter(k => !cur.has(k)).map(k => {
      const [a, b] = k.split('|'), nw = board.wires.filter(w => [w.a, w.b].some(x => x === a || x === b) && age(w) > seen.get(k) && !claimed.has(w)).pop();
      if (!nw) return null; claimed.add(nw);
      const keep = nw.a === a || nw.a === b ? nw.a : nw.b, to = keep === nw.a ? nw.b : nw.a, from = keep === a ? b : a;
      if (!T.has(k)) T.set(k, now);
      return [k, { keep, to, from, nw: pair(nw.a, nw.b) }];
    }).filter(Boolean));
    const mvIssue = (k, m, why, kept) => ({ id: (kept ? 'mv' : 'mvn') + k, note: !kept, title: `نقلت السلك من ${m.from} إلى ${m.to}`,
      pair: pair(m.keep, m.from), seq: true, go: [{ act: 'cut', a: m.keep, b: m.to }, { act: 'wire', a: m.keep, b: m.from }],
      think: `السلك الخارج من ${m.keep} كان يصل إلى ${m.from}. ماذا كان يعمل هناك، وماذا سيعمل الآن عند ${m.to}؟`,
      hint: why || (kept ? 'هذا السلك جزء من طريق التيار في الدائرة.' : 'إذا كان النقل تصحيحاً مقصوداً فلا شيء عليك. وإن لم يكن فأرجعه.'), fix: `أرجع السلك من ${m.to} إلى ${m.from}${kept ? '' : ' إن لم يكن النقل مقصوداً'}.` });
    const lost = gone.map(s => {
      const k = pair(s.a, s.b), m = moves.get(k);
      if (m) { moved.push(m.nw); return mvIssue(k, m, s.why, true); }
      return { id: 'miss' + k, pair: k, go: [{ act: 'wire', a: s.a, b: s.b, c: s.c }], title: `سلك ناقص بين ${s.a} و ${s.b}`, think: `ما الذي يتوقف عن العمل إذا لم يصل التيار من ${s.a} إلى ${s.b}؟`, hint: s.why || 'هذا السلك جزء من طريق التيار في الدائرة.', fix: `وصّل ${s.a} مع ${s.b}.` };
    });
    moves.forEach((m, k) => { if (!lost.some(i => i.id === 'mv' + k) && now - T.get(k) < 90000) { moved.push(m.nw); lost.push(mvIssue(k, m, '', false)); } });
    const out = lost.concat(S.filter(s => (s.kind === 'cut' && !moved.includes(pair(s.a, s.b))) || s.kind === 'fault').map(s => ({ id: s.kind + (s.a || s.part) + (s.b || ''), pair: s.a ? pair(s.a, s.b) : '', go: s.kind === 'cut' ? [{ act: 'cut', a: s.a, b: s.b }] : [{ act: 'look', at: ['part:' + s.part], say: s.why }, { act: 'tap', at: ['#btnReset'], say: 'اضغط «إعادة ضبط الأعطال» لتبديل القطعة التالفة.' }], title: s.kind === 'cut' ? `سلك في غير مكانه عند ${s.a}` : s.text,
      think: s.kind === 'cut' ? `تتبّع السلك بين ${s.a} و ${s.b}: من أي جهد يبدأ، وإلى أين يجب أن يصل؟` : 'ما الجهد أو التيار الذي تحمّلته هذه القطعة؟ وهل يطابق ما كُتب عليها؟', hint: s.why, fix: s.kind === 'cut' ? s.text + '.' : 'أعد ضبط الأعطال، ثم قِس الجهد قبل التشغيل وصحّح السبب.' })));
    const up =board.parts.filter(p => board.types[p.type].breaker);
    board.parts.filter(p => p.st.trip).forEach(p => out.push({ id: 'trip' + p.id, title: `${p.id} فصل`, think: `لماذا يفصل ${p.id}: تيار كبير فجأة، أم حمل زائد مع الوقت؟`, hint: board.types[p.type].breaker ? 'الفصل الفوري يعني قصراً أو تيار بدء أعلى من منحنى القاطع.' : 'الأوفرلود يفصل عند تيار أعلى من Ir لمدة، أو عند فقد فاز.', fix: 'قِس تيار المحرك بالكلامب وقارنه بالضبط، وافحص الأسلاك بالأوميتر والتغذية مفصولة، ثم أعد الضبط.',
      go: [{ act: 'look', at: ['part:' + p.id], say: `${p.id} فصل ليحمي الدائرة. لا تُعِد رفعه قبل أن تعرف السبب.` }, { act: 'tap', at: ['#tools [data-tool="clamp"]'], on: true, say: 'اختر الكلامب لتقيس تيار المحرك.' }, { act: 'look', at: board.parts.filter(m => board.types[m.type].motor).map(m => 'part:' + m.id), say: `قارن تيار المحرك بضبط ${p.id}، وافحص أن الأوجه الثلاثة تصل إليه.` }, { act: 'tap', at: [`[data-po="${p.id}"]`, `.wb-part[data-id="${p.id}"] [data-ctl]`].slice(0, 1), say: `بعد إصلاح السبب أعد ${p.id} إلى وضعه.` }] }));
    out.push(...designIssues(board), ...rotationIssues(board));
    if (!out.length && up.length && up.every(p => p.st.on)) board.parts.filter(p => p.st.mode === 'single').forEach(p => out.push({ id: 'single' + p.id, title: `${p.id} يعمل على فازين`, think: 'كم فازاً يصل إلى أطراف المحرك؟ وكيف تتأكد؟', hint: 'الفولتميتر بين كل طرفين: يجب 400V ثلاث مرات.', fix: 'ابدأ من المحرك وارجع إلى القاطع، وأصلح الطرف الذي يختفي عنده الجهد.',
      go: [{ act: 'look', at: ['U', 'V', 'W', 'U1', 'V1', 'W1'].map(n => `term:${p.id}.${n}`), say: 'قِس بالفولتميتر بين كل طرفين من هذه: يجب 400V ثلاث مرات.' }, { act: 'look', at: board.parts.filter(q => /overload|contactor|mcb3|mpcb/.test(q.type)).map(q => 'part:' + q.id), say: 'ارجع من المحرك إلى القاطع قطعة بعد قطعة. المكان الذي يظهر فيه الجهد بعد أن كان غائباً هو مكان القطع.' }] }));
    return out;
  };

  // opts: { el, ref(), P(), on (open at the start), busy() }
  window.Assistant = function (board, opts) {
    const asked = new Set(); // wrong wires the student asked to see
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const el = opts.el, skip = new Set(), key = s => [s.kind, s.a, s.b, s.part, s.add, s.id].join('|');
    let on = opts.on !== false, last = '', cur = null;
    function paint() {
      remember(board);
      // The same findings as the page's assistant (moved wires, rotation, design rules, trips) come first, as warnings.
      const o = { ref: opts.ref ? opts.ref() : null, check: window.PanelCheck, P: opts.P ? opts.P() : null };
      const warn = on ? assistIssues(board, o).filter(i => !/^(miss|cut|fault)/.test(i.id)).map(i => ({ kind: 'warn', id: i.id, text: i.title, why: i.hint + (i.fix ? ' الحل: ' + i.fix : '') })) : [];
      const all = on ? [...warn, ...assistSteps(board, o)] : [], list = all.filter(s => !skip.has(key(s)));
      cur = list[0] || null;
      const veil = opts.veil === true && !!cur && cur.kind === 'cut' && !asked.has(key(cur)); // a mistake's place shows at once (glowing), unless a page asks the student to look for it first
      const sig = on + JSON.stringify([cur && [key(cur), cur.why], list.length, skip.size, veil]);
      if (sig === last) return; last = sig;
      board.guide(cur && cur.a && !veil ? [cur.a, cur.b].filter(Boolean) : [], cur && cur.kind === 'wire', cur && cur.part);
      document.querySelectorAll('#palette .as-glow').forEach(b => b.classList.remove('as-glow'));
      if (cur && cur.add) { const b = document.querySelector(`#palette [data-type="${cur.add}"]`); b && b.classList.add('as-glow'); }
      const ic = { wire: '🔌', cut: '✂', add: '➕', do: '👆', fault: '🔥', open: '🔎', done: '🎉', warn: '⚠' };
      el.innerHTML = `<div class="as-h"><h3>🔌 مساعد التوصيل</h3><button type="button" class="btn sm" data-as="toggle">${on ? 'إخفاء' : 'ساعدني'}</button></div>` + (!on ? '<p class="muted">يقرأ دائرتك ويرشدك خطوة بخطوة.</p>'
        : !cur ? `<p>✅ لا خطوات متبقية.</p>${skip.size ? '<button type="button" class="btn sm" data-as="all">أظهر ما تخطيته</button>' : ''}`
        : `<div class="as-step"><span>${ic[cur.kind]}</span><div><b>${esc(veil ? 'في دائرتك سلك يحتاج مراجعة' : cur.text)}</b><p>${esc(veil ? 'تتبّع طريق الفاز من القاطع إلى كل قطعة حتى النيوترال. أي سلك يوصل نقطتين لا يجب أن تلتقيا؟' : cur.why || '')}</p></div></div>
          <div class="row">${cur.kind === 'wire' ? '<button type="button" class="btn sm pri" data-as="do">وصّلها لي</button>' : veil ? '<button type="button" class="btn sm" data-as="veil">أظهره لي</button>' : cur.kind === 'cut' ? '<button type="button" class="btn sm pri" data-as="do">احذفه لي</button>' : ''}${cur.kind === 'done' ? '' : '<button type="button" class="btn sm" data-as="skip">تخطَّ</button><button type="button" class="btn sm as-film" data-guide="solve">🎬 علّمني على الدائرة</button>'}</div>
          ${list.length > 1 && !veil ? `<details ${el.querySelector('details[open]') ? 'open' : ''}><summary>الخطوات التالية (${list.length - 1})</summary><ol>${list.slice(1, 13).map(s => `<li>${esc(s.text)}</li>`).join('')}</ol></details>` : ''}`);
    }
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-as]'); if (!a) return; const s = cur;
      if (a.dataset.as === 'toggle') on = !on;
      if (a.dataset.as === 'veil' && s) asked.add(key(s));
      if (a.dataset.as === 'all') skip.clear();
      if (a.dataset.as === 'skip' && s) skip.add(key(s));
      if (a.dataset.as === 'do' && s) { if (s.kind === 'wire') board.link(s.a, s.b, s.c); else if (s.wire) board.unlink(s.wire); }
      last = ''; paint();
    });
    window.guideBoard = board; // js/guide.js zooms it on a phone
    const now = () => ({ ref: opts.ref ? opts.ref() : null, check: window.PanelCheck, P: opts.P ? opts.P() : null });
    (window.COACH ||= []).push(() => assistIssues(board, now()));
    window.assistNext = () => assistSteps(board, now()).filter(s => s.kind !== 'done')[0];
    window.assistAll = () => assistSteps(board, now());
    window.assistGuide = () => on; // the page assistant guides only while the card is on (not in fault-finding exercises)
    window.assistDirs = () => motorDirs(board); // everything the wiring card would say, for the page's assistant
    paint(); setInterval(() => { if (!document.hidden) paint(); }, 600);
    return { paint };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { assistSteps, nets };
})();
