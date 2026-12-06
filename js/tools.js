(() => {
  $('#tabs').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.tool').forEach(t => (t.hidden = t.id !== b.dataset.t));
  };
  const n = id => parseFloat($('#' + id).value) || 0;
  const kv = (el, items) => ($(el).innerHTML = items.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join(''));

  // Copper PVC cable in air, approx. current capacity (A) — shortcut: one installation method only.
  const CABLE = [[1.5, 17.5], [2.5, 24], [4, 32], [6, 41], [10, 57], [16, 76], [25, 101], [35, 125], [50, 151], [70, 192], [95, 232], [120, 269], [150, 309], [185, 353], [240, 415]];
  const RHO = 0.0225; // Ω·mm²/m copper at operating temp
  const current = (kw, v, ph, pf, eff) => (kw * 1000) / ((ph === 3 ? Math.sqrt(3) : 1) * v * pf * eff);
  const vdrop = (I, L, S, ph, pf, v) => ((ph === 3 ? Math.sqrt(3) : 2) * I * L * RHO * pf / S) / v * 100;

  function cable() {
    const ph = +$('#cPh').value, v = n('cV'), pf = n('cPf'), I = current(n('cP'), v, ph, pf, n('cEff')), L = n('cL'), k = n('cK') || 1;
    const byCurrent = CABLE.find(([, a]) => a * k >= I * 1.25);
    const pick = CABLE.find(([S, a]) => a * k >= I * 1.25 && vdrop(I, L, S, ph, pf, v) <= n('cVd'));
    kv('#cOut', [
      [I.toFixed(1) + ' A', 'تيار الحمل'],
      [byCurrent ? byCurrent[0] + ' mm²' : '> 240', 'حسب التيار (×1.25)'],
      [pick ? pick[0] + ' mm²' : 'أكبر من 240', 'المقطع المقترح'],
      [pick ? vdrop(I, L, pick[0], ph, pf, v).toFixed(2) + ' %' : '—', 'هبوط الجهد'],
    ]);
  }

  const CONT = [9, 12, 18, 25, 32, 40, 50, 65, 80, 95, 115, 150, 185, 225, 265, 330, 400];
  const BRK = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
  function motor() {
    const In = current(n('mP'), n('mV'), 3, n('mPf'), n('mEff')), m = $('#mSt').value;
    const ovl = m === 'sd' ? In / Math.sqrt(3) : In;
    const cIn = m === 'sd' ? In / Math.sqrt(3) : In;
    const cab = CABLE.find(([, a]) => a >= In * 1.25);
    kv('#mOut', [
      [In.toFixed(1) + ' A', 'التيار المقنن In'],
      [ovl.toFixed(1) + ' A', m === 'sd' ? 'ضبط الأوفرلود (0.58 In)' : m === 'vfd' ? 'P0.06 في الإنفيرتر' : 'ضبط الأوفرلود'],
      [(CONT.find(c => c >= cIn) || '>400') + ' A', m === 'sd' ? 'كونتاكتور (K1 و K3 لكل واحد)' : 'كونتاكتور AC-3'],
      [(BRK.find(b => b >= In * (m === 'vfd' ? 1.1 : 1.25)) || '>400') + ' A', 'قاطع حماية المحرك / MCCB'],
      [cab ? cab[0] + ' mm²' : '> 240', 'كابل المحرك'],
      [(m === 'dol' ? 6.5 * In : m === 'sd' ? 2.2 * In : 1.5 * In).toFixed(0) + ' A', 'تيار البدء التقريبي'],
    ]);
  }

  const BUS = [['12×2', 123], ['15×3', 187], ['20×3', 237], ['20×5', 319], ['25×5', 384], ['30×5', 447], ['40×5', 573], ['40×10', 850], ['50×5', 697], ['50×10', 1020], ['60×10', 1180], ['80×10', 1500], ['100×10', 1810], ['120×10', 2110]];
  function bus() {
    const I = n('bI'), k = +$('#bN').value === 2 ? 1.7 : 1;
    const opts = BUS.filter(([, a]) => a * k >= I).sort((a, b) => a[1] - b[1]);
    const p = opts[0];
    kv('#bOut', [
      [p ? p[0] + ' mm' : 'أكبر من الجدول', 'المقاس المقترح لكل فاز' + (k > 1 ? ' (قضيبان)' : '')],
      [p ? Math.round(p[1] * k) + ' A' : '—', 'السعة التقريبية'],
      [p ? (p[0].split('×').reduce((a, b) => a * b, 1) * (k > 1 ? 2 : 1)) + ' mm²' : '—', 'مساحة المقطع'],
    ]);
  }

  const FAULTS = [
    ['OC1 / OC', 'تيار زائد أثناء التسارع', 'زمن تسارع قصير، حمل ثقيل أو عالق، قصر في الكابل', 'زِد زمن التسارع، افحص الحمل والكابل بالميجر'],
    ['OC2', 'تيار زائد أثناء التباطؤ', 'زمن تباطؤ قصير مع قصور ذاتي كبير', 'زِد زمن التباطؤ أو استخدم مقاومة كبح'],
    ['OC3', 'تيار زائد بسرعة ثابتة', 'تغير مفاجئ في الحمل، عطل ميكانيكي', 'افحص الميكانيك والمحامل، راجع قدرة الإنفيرتر'],
    ['OU / OV', 'جهد DC زائد', 'تباطؤ سريع، جهد تغذية مرتفع، حمل يدفع المحرك', 'زِد زمن التباطؤ، أضف مقاومة كبح، افحص التغذية'],
    ['LU / UV', 'جهد DC منخفض', 'انقطاع أو هبوط التغذية، فقد فاز', 'افحص التغذية والقاطع والتوصيلات'],
    ['OL1', 'حمل زائد على المحرك', 'حمل أعلى من المقنن، ضبط تيار المحرك خطأ', 'خفّف الحمل، اضبط تيار المحرك حسب لوحة البيانات'],
    ['OL2', 'حمل زائد على الإنفيرتر', 'الإنفيرتر أصغر من الحمل', 'اختر إنفيرتر أكبر أو قلّل الحمل'],
    ['OH', 'ارتفاع حرارة المشتت', 'مروحة معطلة، فلتر مسدود، حرارة اللوحة عالية', 'نظّف الفلتر، افحص المروحة وتهوية اللوحة'],
    ['SPI / IPL', 'فقد فاز في الدخل', 'فيوز محروق، توصيل مرتخٍ', 'افحص الأوجه الثلاثة عند الدخل'],
    ['SPO / OPL', 'فقد فاز في الخرج', 'كابل محرك مقطوع، كونتاكتور مفتوح بالخرج', 'افحص كابل المحرك وملفاته'],
    ['GF / EF', 'تسرب للأرضي', 'عزل كابل أو محرك تالف، رطوبة', 'افحص العزل بالميجر'],
    ['EF / EXT', 'عطل خارجي', 'طرف عطل خارجي مفعّل', 'افحص الجهاز الموصول على طرف العطل الخارجي'],
    ['CE', 'خطأ اتصال', 'كابل Modbus/Profibus، عنوان أو سرعة خاطئة', 'راجع الإعدادات والكابل والمقاومة الطرفية'],
    ['tE / AT', 'فشل الضبط الذاتي', 'بيانات المحرك خطأ أو المحرك غير موصول', 'أدخل بيانات لوحة المحرك وأعد الضبط الذاتي'],
    ['EEP', 'خطأ ذاكرة', 'تلف الذاكرة الداخلية', 'إعادة ضبط المصنع، وإن تكرر فراجع الصيانة'],
  ];
  function faults() {
    const s = $('#fq').value.trim().toLowerCase();
    $('#fBody').innerHTML = FAULTS.filter(r => !s || r.join(' ').toLowerCase().includes(s))
      .map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td class="muted">${r[2]}</td><td>${r[3]}</td></tr>`).join('');
  }

  // V/f demo: PWM-like output with amplitude proportional to frequency.
  const hc = $('#hc'), g = hc.getContext('2d');
  function how() {
    const f = n('hf'), V = 400 * f / 50;
    $('#hfV').textContent = `${f} Hz → ${V.toFixed(0)} V`;
    const W = hc.width, H = hc.height, mid = H / 2, amp = (V / 400) * (H / 2 - 12);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#ffb70355';
    for (let x = 0; x < W; x += 4) {
      const ref = Math.sin((x / W) * 2 * Math.PI * (f / 10));
      const duty = (ref * (V / 400) + 1) / 2;
      g.fillRect(x, mid - (H / 2 - 12), 4 * duty, 2 * (H / 2 - 12));
    }
    g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x < W; x++) { const y = mid - amp * Math.sin((x / W) * 2 * Math.PI * (f / 10)); x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }

  [['#cable', cable], ['#motor', motor], ['#bus', bus], ['#faults', faults], ['#how', how]].forEach(([sel, fn]) => {
    $(sel).addEventListener('input', fn); $(sel).addEventListener('change', fn); fn();
  });
  // ?tab=how (from a lesson) opens that tool.
  const t = params.get('tab'); if (t) $(`#tabs [data-t="${CSS.escape(t)}"]`)?.click();
})();
