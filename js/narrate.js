/* "How does the circuit work?" — turns state changes on a wiring board into an Arabic running commentary,
   and answers "why is this coil / lamp / motor not working?" by tracing the open contacts next to its terminals. */
(function () {
  const pairTxt = ps => ps.map(([a, b]) => `${a}-${b}`).join(' و ');

  // Snapshot of what matters per part, so step() can say what changed.
  const snap = p => ({ on: !!p.st.on, coil: !!p.st.coil, pressed: !!p.st.pressed, pos: p.st.pos || 0, act: !!p.st.act, lit: !!p.st.lit, mode: p.st.mode || 'off', trip: !!p.st.trip, run: !!p.st.run, q: (p.st.q || []).join('') });

  function describe(p, t, o, n) {
    const id = p.id, m = [];
    if (t.breaker && o.on !== n.on) m.push(n.on ? `${id} رُفع: التغذية تمر عبره الآن إلى ما بعده.` : `${id} فُصل: انقطعت التغذية عن كل ما بعده.`);
    if (t.all && /^S/.test(id) && o.pressed !== n.pressed) {
      const [a, b] = t.all(p)[0], no = !!t.bridges(p).length === n.pressed;
      m.push(n.pressed ? `${id} ضُغط: تلامسه ${a}-${b} ${no ? 'أُغلق فمرّ الجهد' : 'فُتح فانقطع ما بعده'}.` : `${id} تُرك: عاد تلامسه ${a}-${b} لوضعه الطبيعي.`);
    }
    if (o.pos !== n.pos) m.push(`${id} أُدير إلى الوضع ${n.pos}.`);
    if (o.act !== n.act) m.push(`${id} ${n.act ? 'تفعّل: 13-14 أُغلق و21-22 فُتح' : 'رجع: 21-22 مغلق و13-14 مفتوح'}.`);
    if (t.coil && o.coil !== n.coil) {
      if (p.type === 'timer' || p.type === 'timerOff') m.push(n.coil ? `وصل 230V إلى ملف المؤقت ${id}، ${p.type === 'timer' ? `فبدأ العد ${p.props.t} ث.` : 'فانتقل تلامسه فوراً.'}` : `انقطع الجهد عن ملف ${id}${p.type === 'timerOff' ? `، فبدأ عدّ تأخير الفصل ${p.props.t} ث.` : '، فرجع المؤقت للصفر.'}`);
      else if (p.type === 'sTimer') m.push(n.coil ? `وصل 230V إلى ملف المؤقت ${p.props.tag}، فبدأ العد ${p.props.t} ث.` : `انقطع الجهد عن ملف ${p.props.tag}، فرجع للصفر.`);
      else m.push(n.coil ? `وصل 230V إلى ملف ${p.props.tag || id} (A1-A2).` : `انقطع الجهد عن ملف ${p.props.tag || id}.`);
    }
    // schematic coils: their contacts are separate symbols that share the tag
    if (t.coil && o.on !== n.on && !t.all && p.props.tag) m.push(`${p.props.tag} ${n.on ? (p.type === 'sTimer' ? 'انتهى العد' : 'سحب') : 'تحرّر'}: كل تلامسات ${p.props.tag} في المخطط انتقلت (المفتوح أُغلق والمغلق فُتح).`);
    if (t.coil && o.on !== n.on && t.all) {
      const closed = t.bridges(p), opened = t.all(p).filter(([a, b]) => !closed.some(([c, d]) => c === a && d === b));
      if (p.type === 'timer' || p.type === 'timerOff') m.push(`${id} ${n.on ? 'انتهى العد' : 'رجع'}: أُغلق ${pairTxt(closed)} وفُتح ${pairTxt(opened)}.`);
      else m.push(`${id} ${n.on ? 'سحب' : 'تحرّر'}: أُغلق ${pairTxt(closed)}${opened.length ? ` وفُتح ${pairTxt(opened)}` : ''}.`);
    }
    if (t.thermal && o.trip !== n.trip) m.push(n.trip ? `${id} فصل حرارياً${p.type === 'overload' ? ': 95-96 فُتح فانقطعت دائرة التحكم، و97-98 أُغلق (لمبة العطل).' : '.'}` : `${id} أُعيد ضبطه.`);
    if (t.load && o.lit !== n.lit) m.push(`${id} ${n.lit ? (p.type === 'fan' ? 'تدور (230V على طرفيها)' : 'أضاءت (230V بين X1 و X2)') : (p.type === 'fan' ? 'توقفت' : 'انطفأت')}.`);
    if (t.motor && o.mode !== n.mode) m.push({
      run: `${id} يدور ${p.st.dir > 0 ? 'أمامي: الأوجه بالترتيب L1-L2-L3' : 'عكسي: ترتيب الأوجه معكوس'}.`, off: `${id} توقف.`,
      star: `${id} يبدأ نجمة: كل ملف على 230V، فتيار البدء نحو الثلث.`, delta: `${id} انتقل إلى دلتا: كل ملف على 400V، السرعة والعزم كاملان.`,
      single: `${id} على فازين فقط: يطنّ ولا يدور، وتياره عالٍ.`, open: `${id}: أطراف الملفات غير موصولة بشكل نجمة أو دلتا.`,
    }[n.mode]);
    if (t.plc && o.run !== n.run) m.push(n.run ? `${id} في وضع RUN: ينفّذ البرنامج كل دورة مسح.` : `${id} في وضع STOP: كل المخارج مفتوحة.`);
    if (t.plc && o.q !== n.q && n.run) (p.st.q || []).forEach((v, i) => { if (v !== (o.q[i] === 't')) m.push(`${id}: المخرج Q0.${i} ${v ? 'أُغلق تلامسه' : 'فُتح'}.`); });
    return m;
  }

  window.Narrator = function (board) {
    const prev = new Map();
    return {
      step() {
        const out = [];
        for (const p of board.parts) {
          const t = board.types[p.type], n = snap(p), o = prev.get(p);
          n.q = (p.st.q || []).map(v => (v ? 't' : 'f')).join('');
          if (o) out.push(...describe(p, t, o, n));
          prev.set(p, n);
        }
        return out;
      },
      reset() { prev.clear(); },
    };
  };

  // Why is <part> not working? Returns lines of explanation.
  window.whyNot = function (board, P, p) {
    const TY = board.types, t = TY[p.type], tid = n => p.id + '.' + n;
    const reason = (q, a, b) => {
      const tq = TY[q.type];
      if (tq.breaker) return `القاطع ${q.id} مفصول. ارفع ذراعه.`;
      if (q.props && q.props.tag && !tq.coil && !tq.thermal) { // schematic contact symbol linked to a coil / overload tag
        const s = (q.tags || {})[q.props.tag] || {};
        if (!board.parts.some(c => (TY[c.type].coil || TY[c.type].thermal) && c.props.tag === q.props.tag)) return `التلامس ${q.id} يحمل الاسم ${q.props.tag}، ولا يوجد في المخطط ملف أو أوفرلود بهذا الاسم. سمِّ التلامس باسم ملفه.`;
        return `تلامس ${q.props.tag} (${a}-${b}) مفتوح لأن ${q.props.tag} ${s.trip ? 'فاصل حرارياً' : s.on ? 'مسحوب' : /^F/.test(q.props.tag) ? 'غير فاصل' : 'غير مسحوب'}.`;
      }
      if (q.type === 'sSel') return `مفتاح الاختيار ${q.id} على الوضع 0، فتلامسه ${a}-${b} مفتوح.`;
      if (/^S/.test(q.id) && q.type !== 'sel2' && q.type !== 'sel3') return q.st.pressed ? `${q.id} مضغوط فتلامسه ${a}-${b} مفتوح.` : `زر ${q.id} غير مضغوط، فتلامسه ${a}-${b} مفتوح.`;
      if (q.type === 'sel2' || q.type === 'sel3') return `مفتاح الاختيار ${q.id} ليس على الوضع الذي يغلق ${a}-${b}.`;
      if (q.type === 'overload') return `${q.id} ${q.st.trip ? 'فاصل حرارياً' : 'غير فاصل'}، فتلامسه ${a}-${b} مفتوح.`;
      if (q.type === 'timer' || q.type === 'timerOff') return `تلامس المؤقت ${q.id} ${a}-${b} مفتوح (المؤقت ${q.st.on ? 'انتهى عدّه' : q.st.coil ? 'ما زال يعدّ' : 'غير مغذى'}).`;
      if (tq.coil) return `تلامس ${q.id} ${a}-${b} مفتوح لأن ${q.id} ${q.st.on ? 'مسحوب' : 'غير مسحوب'}.`;
      if (tq.plc) return `مخرج ${q.id} ${a} مفتوح: البرنامج لم يشغّله${q.st.run ? '' : ' (الـ PLC في STOP)'}.`;
      return `${q.id} ${a}-${b} مفتوح.`;
    };
    // Open contacts touching a net: possible pairs that are not closed right now.
    const blockers = root => {
      const out = [];
      for (const q of board.parts) {
        const tq = TY[q.type]; if (!tq.all) continue;
        const closed = tq.bridges(q).map(x => x.join('-'));
        for (const [a, b] of tq.all(q)) {
          if (closed.includes(a + '-' + b)) continue;
          const ra = P.f(q.id + '.' + a), rb = P.f(q.id + '.' + b);
          if (ra === root || rb === root) out.push({ q, a, b, live: !!P.at(q.id + '.' + (ra === root ? b : a)) });
        }
      }
      return out.sort((x, y) => y.live - x.live);
    };
    const side = (term, want) => {
      const v = P.at(tid(term));
      if (want === 'L' ? v && v[0] === 'L' : v === 'N') return null;
      const bl = blockers(P.f(tid(term)));
      if (!bl.length) return `الطرف ${p.id}.${term} لا يتصل بأي سلك يوصله إلى ${want === 'L' ? 'فاز' : 'النيوترال'}. تحقق من التوصيل.`;
      return `الطرف ${p.id}.${term} لا يصله ${want === 'L' ? 'الفاز' : 'النيوترال'}:\n` + bl.slice(0, 3).map(x => '• ' + reason(x.q, x.a, x.b) + (x.live ? ' ← هذا هو المانع المباشر (الجهد موجود على طرفه الآخر).' : '')).join('\n');
    };
    if (t.coil || t.load) {
      const [a, b] = t.coil || t.load, v = P.volts(tid(a), tid(b));
      if (p.st.burnt) return [`${p.id} محروق. اضغط "إعادة ضبط الأعطال" لتبديله، ثم صحّح سبب الـ 400V.`];
      if (v >= 200 && v < 300) return [`${p.id} عليه 230V ويعمل كما يجب.`];
      if (v >= 300) return [`بين طرفي ${p.id} 400V (فازين). الملف 230V: صل أحد طرفيه إلى النيوترال.`];
      const out = [side(a, P.at(tid(b)) === 'N' || !P.at(tid(b)) ? 'L' : 'N'), side(b, P.at(tid(a)) === 'N' ? 'L' : 'N')].filter(Boolean);
      return out.length ? out : [`لا يوجد جهد على ${p.id}.`];
    }
    if (t.motor) {
      const terms = t.motor === 6 ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W'];
      if (p.st.mode && !['off', 'open', 'single'].includes(p.st.mode)) return [`${p.id} يعمل (${p.st.msg}).`];
      const out = terms.map(n => side(n, 'L')).filter(Boolean);
      if (p.st.mode === 'open') out.push('الأوجه الثلاثة واصلة، لكن أطراف U2 V2 W2 غير موصولة بنجمة ولا بدلتا.');
      return out.length ? out : [`${p.id}: الأوجه واصلة.`];
    }
    return ['اختر ملفاً أو لمبة أو محركاً لأشرح لك لماذا لا يعمل.'];
  };
})();
