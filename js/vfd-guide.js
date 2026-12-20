/* Inverter page wiring guide: the next connection to make glows on the board, step by step, with why.
   Judged by what is electrically joined (nets), so every valid way is accepted and the guide simply carries on:
   the three phases in any order into Q1 and into the inverter, the motor's U V W in any order (it only reverses the
   rotation: said once, not a mistake), a switch wired 13->14 or 14->13, the common chained from switch to switch, either
   end of the potentiometer. Supply on the motor terminals U V W comes first, as the wire to remove and where it goes.
   vfdSteps(wires) is pure (tests/vfd-guide.test.js); VfdGuide(board, el) is the card. */
(function (root) {
  const PH = ['L1', 'L2', 'L3'], OUT = ['U', 'V', 'W'], C = { L1: '#8b4513', L2: '#1f2937', L3: '#6b7280', PE: '#16a34a', c: '#dc2626', a: '#2563eb' };
  const SW = [['S1', 'fwd', 'التشغيل الأمامي FWD'], ['S2', 'rev', 'التشغيل العكسي REV'], ['S3', 'pre', 'السرعة المسبقة'], ['S4', 'rst', 'مسح العطل RESET']];
  function netOf(wires) {
    const par = {}, f = x => (par[x] && par[x] !== x ? (par[x] = f(par[x])) : x);
    wires.forEach(w => { if (w.burnt) return; const a = f(w.a), b = f(w.b); if (a !== b) par[a] = b; });
    return f;
  }
  function vfdSteps(wires) {
    const f = netOf(wires), same = (a, b) => f(a) === f(b), out = [], notes = [];
    const step = (a, b, c, text, why) => out.push({ kind: 'wire', a, b, c: C[c] || c, text, why });
    // 0) mains on the inverter's motor terminals: the wire to take off first
    const fq = netOf([...wires, { a: 'Q1.1', b: 'Q1.2' }, { a: 'Q1.3', b: 'Q1.4' }, { a: 'Q1.5', b: 'Q1.6' }]); // through the breaker as if it were on
    const phNet = new Set(PH.map(p => fq('X1.' + p))), hot = OUT.filter(o => phNet.has(fq('U1.' + o)));
    if (hot.length) {
      const w = wires.find(x => [x.a, x.b].some(t => hot.some(o => t === 'U1.' + o)));
      out.push({ kind: 'cut', a: w.a, b: w.b, wire: w, text: `احذف السلك ${w.a} ↔ ${w.b}`, why: `التغذية وصلت إلى ${hot.map(o => 'U1.' + o).join(' و ')}، وهي مخارج الإنفيرتر إلى المحرك. في الواقع هذا يحرق الإنفيرتر لحظة رفع القاطع. التغذية تدخل من L1 L2 L3 (وتُكتب أحياناً R S T)، والمحرك يأخذ من U V W.` });
      return { steps: out, notes };
    }
    // 1) mains -> breaker Q1: three distinct phases, any order
    const q1in = ['1', '3', '5'], q1out = ['2', '4', '6'];
    const phaseOf = t => PH.find(p => same(t, 'X1.' + p));
    const freePh = () => PH.find(p => !q1in.some(n => phaseOf('Q1.' + n) === p));
    q1in.forEach((n, i) => { if (!phaseOf('Q1.' + n)) { const p = freePh() || PH[i]; step('X1.' + p, 'Q1.' + n, p, `وصّل X1.${p} مع Q1.${n}`, 'القاطع Q1 أول قطعة بعد المصدر: يحمي الإنفيرتر ويفصله. أي ترتيب للأوجه الثلاثة صحيح هنا.'); } });
    if (out.length) return { steps: out, notes };
    // 2) breaker -> inverter L1 L2 L3: each on a different breaker output, any order (the inverter does not mind the phase order)
    const qOf = t => q1out.find(n => same(t, 'Q1.' + n));
    PH.forEach(p => { if (!qOf('U1.' + p)) { const n = q1out.find(m => !PH.some(x => qOf('U1.' + x) === m)) || q1out[PH.indexOf(p)]; step('Q1.' + n, 'U1.' + p, PH[q1out.indexOf(n)], `وصّل Q1.${n} مع U1.${p}`, 'مدخل الإنفيرتر L1 L2 L3 من مخارج القاطع. الإنفيرتر يقوّم الجهد أولاً، فترتيب الأوجه عند الدخل لا يغيّر اتجاه المحرك.'); } });
    if (out.length) return { steps: out, notes };
    // 3) earth
    if (!same('X1.PE', 'U1.PE')) step('X1.PE', 'U1.PE', 'PE', 'وصّل X1.PE مع U1.PE', 'الأرضي يحميك إذا تسرّب الجهد إلى هيكل الإنفيرتر، ويصرّف تشويش الترددات العالية.');
    if (!same('U1.PE', 'M1.PE')) step('U1.PE', 'M1.PE', 'PE', 'وصّل U1.PE مع M1.PE', 'أرضي المحرك يأخذ مع كابله من الإنفيرتر نفسه.');
    if (out.length) return { steps: out, notes };
    // 4) inverter -> motor: each motor terminal on a different output, any order
    const oOf = t => OUT.find(o => same(t, 'U1.' + o));
    OUT.forEach(m => { if (!oOf('M1.' + m)) { const o = OUT.includes(m) && !OUT.some(x => oOf('M1.' + x) === m) ? m : OUT.find(x => !OUT.some(y => oOf('M1.' + y) === x)); step('U1.' + o, 'M1.' + m, PH[OUT.indexOf(o)], `وصّل U1.${o} مع M1.${m}`, 'مخارج الإنفيرتر U V W إلى المحرك مباشرة، بدون قاطع أو كونتاكتور بينهما.'); } });
    if (out.length) return { steps: out, notes };
    const perm = OUT.map(m => OUT.indexOf(oOf('M1.' + m))), odd = (perm[0] > perm[1]) + (perm[0] > perm[2]) + (perm[1] > perm[2]);
    if (odd % 2) notes.push('أطراف المحرك موصولة بترتيب يعكس الدوران: FWD سيدير المحرك عكسياً. ليس خطأ كهربائياً؛ بدّل سلكين بين U1 والمحرك، أو اعكس الاتجاه من بارامتر الإنفيرتر.');
    // 5) switches: one side on the common (directly or through the previous switch), the other on its input
    for (const [s, inp, what] of SW) {
      const a = s + '.13', b = s + '.14', onCom = t => same(t, 'U1.com'), onIn = t => same(t, 'U1.' + inp);
      if ((onCom(a) && onIn(b)) || (onCom(b) && onIn(a))) continue;
      if (!onCom(a) && !onCom(b)) {
        const from = SW.slice(0, SW.findIndex(x => x[0] === s)).map(x => x[0]).reverse().flatMap(p => [p + '.13', p + '.14']).find(onCom) || 'U1.com', to = onIn(a) ? b : a;
        step(from, to, 'c', `وصّل ${from} مع ${to}`, `المفتاح ${s} يأخذ المشترك COM${from !== 'U1.com' ? ' من المفتاح السابق، والتسلسل بين المفاتيح صحيح' : ''}، وعند إغلاقه يصل المشترك إلى دخل ${what}.`); break;
      }
      const free = onCom(a) ? b : a; step(free, 'U1.' + inp, 'c', `وصّل ${free} مع U1.${inp}`, `عند إغلاق ${s} يصل المشترك إلى دخل ${what}، فيعرف الإنفيرتر أن الأمر وصل.`); break;
    }
    if (out.length) return { steps: out, notes };
    // 6) speed potentiometer: wiper to the analog input, the two ends to +10V and 0V (either way round)
    if (!same('R1.2', 'U1.ai')) step('R1.2', 'U1.ai', 'a', 'وصّل R1.2 مع U1.ai', 'الطرف الأوسط للمقاومة يعطي جهداً بين 0 و 10V يقرأه الإنفيرتر كمرجع للسرعة.');
    else {
      const hi = ['R1.1', 'R1.3'].find(t => same(t, 'U1.p10')), lo = ['R1.1', 'R1.3'].find(t => same(t, 'U1.gnd'));
      if (!hi) { const t = lo === 'R1.1' ? 'R1.3' : 'R1.1'; step('U1.p10', t, 'a', `وصّل U1.p10 مع ${t}`, 'طرف المقاومة الأول على +10V من الإنفيرتر نفسه.'); }
      else if (!lo) { const t = hi === 'R1.1' ? 'R1.3' : 'R1.1'; step(t, 'U1.gnd', 'a', `وصّل ${t} مع U1.gnd`, 'طرف المقاومة الثاني على 0V، فيتغيّر جهد الطرف الأوسط بين 0 و 10V.'); }
      else if (hi === 'R1.3') notes.push('طرفا المقاومة بالعكس: لفّ المقبض لليمين يخفّض السرعة. يعمل، لكن المتعارف أن +10V على R1.1.');
    }
    return { steps: out, notes };
  }

  function VfdGuide(board, el) {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let on = true, last = '', cur = null;
    function paint() {
      const r = vfdSteps(board.wires); cur = on ? r.steps[0] || null : null;
      const sig = JSON.stringify([on, cur && [cur.kind, cur.a, cur.b], r.steps.length, r.notes]);
      if (sig === last) return; last = sig;
      board.guide(cur ? [cur.a, cur.b] : [], !!cur && cur.kind === 'wire');
      el.innerHTML = `<div class="as-h"><h3>🔌 مساعد التوصيل</h3><button type="button" class="btn sm" data-vg="toggle">${on ? 'إخفاء' : 'ساعدني'}</button></div>` +
        (!on ? '<p class="muted">يضيء لك الطرفين التاليين على اللوحة خطوة بخطوة.</p>'
          : cur ? `<div class="as-step"><span>${cur.kind === 'cut' ? '✂' : '🔌'}</span><div><b>${esc(cur.text)}</b><p>${esc(cur.why)}</p>
              <div class="row"><button type="button" class="btn sm pri" data-vg="do">${cur.kind === 'cut' ? 'احذفه لي' : 'وصّلها لي'}</button><button type="button" class="btn sm as-film" data-guide="solve">🎬 علّمني على الدائرة</button><small class="muted">الطرفان يومضان على اللوحة. ${r.steps.length > 1 ? `بعدها ${r.steps.length - 1} في هذه المرحلة.` : ''}</small></div></div></div>`
          : '<p>✅ التوصيل كامل. ارفع ذراع Q1 ثم شغّل من لوحة الإنفيرتر.</p>') +
        (on ? r.notes.map(n => `<p class="vg-note">ℹ ${esc(n)}</p>`).join('') : '');
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-vg]'); if (!b) return;
      if (b.dataset.vg === 'toggle') on = !on;
      if (b.dataset.vg === 'do' && cur) { if (cur.kind === 'wire') board.link(cur.a, cur.b, cur.c); else if (cur.wire) board.unlink(cur.wire); }
      last = ''; paint();
    });
    paint(); setInterval(() => { if (!document.hidden) paint(); }, 600);
    ['pointerup', 'keyup'].forEach(t => document.addEventListener(t, () => setTimeout(paint, 60))); // right after a wire is drawn or removed
    return { steps: () => vfdSteps(board.wires) };
  }
  const api = { vfdSteps, VfdGuide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else Object.assign(root, api);
})(this);
