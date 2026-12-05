/* Ready programs for the PLC lessons, opened in the wiring studio with plcwire.html?prog=<key>.
   Each: name, io {addr: [device, label]} (devices from PLC_DEVICES), prog (Ladder rungs, see ladder.js).
   Stop buttons are NC devices, so the program uses an NO contact on them: pressing stop (or a broken wire) opens it. */
(function (root) {
  const L = typeof Ladder !== 'undefined' ? Ladder : require('./ladder.js');
  const { NO, NC, rung: R } = L;
  const P = id => ({ type: 'p', addr: id }), N = id => ({ type: 'n', addr: id });
  const START_STOP = [R([[NO('I0.0'), NO('M0.0')], NO('I0.1')], 'coil', 'M0.0')];

  const PROGS = {
    logic: {
      name: 'AND و OR و NOT بالمفاتيح',
      io: { 'I0.0': ['sel', 'مفتاح A'], 'I0.1': ['sel', 'مفتاح B'], 'Q0.0': ['lampG', 'A'], 'Q0.1': ['lampY', 'A و B'], 'Q0.2': ['lampG', 'A أو B'], 'Q0.3': ['lampR', 'ليس A'] },
      prog: [R([NO('I0.0')], 'coil', 'Q0.0'), R([NO('I0.0'), NO('I0.1')], 'coil', 'Q0.1'), R([[NO('I0.0'), NO('I0.1')]], 'coil', 'Q0.2'), R([NC('I0.0')], 'coil', 'Q0.3')],
    },
    jog: {
      name: 'تشغيل لحظي (Jog)',
      io: { 'I0.0': ['pbNO', 'تشغيل لحظي'], 'Q0.0': ['contactor', 'المحرك'], 'Q0.1': ['lampG', 'يعمل'] },
      prog: [R([NO('I0.0')], 'coil', 'Q0.0'), R([NO('Q0.0')], 'coil', 'Q0.1')],
    },
    startstop: {
      name: 'تشغيل وإيقاف بالإمساك الذاتي',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'المحرك'], 'Q0.1': ['lampG', 'يعمل'], 'Q0.2': ['lampR', 'متوقف'] },
      prog: [R([[NO('I0.0'), NO('Q0.0')], NO('I0.1')], 'coil', 'Q0.0'), R([NO('Q0.0')], 'coil', 'Q0.1'), R([NC('Q0.0')], 'coil', 'Q0.2')],
    },
    jogrun: {
      name: 'تشغيل مستمر + لحظي',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'I0.2': ['pbNO', 'لحظي'], 'Q0.0': ['contactor', 'المحرك'], 'Q0.1': ['lampG', 'تشغيل مستمر'] },
      prog: [...START_STOP, R([[NO('M0.0'), NO('I0.2')]], 'coil', 'Q0.0'), R([NO('M0.0')], 'coil', 'Q0.1')],
    },
    setreset: {
      name: 'SET و RESET',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'المحرك'], 'Q0.1': ['lampG', 'يعمل'] },
      prog: [R([NO('I0.0')], 'set', 'Q0.0'), R([NC('I0.1')], 'reset', 'Q0.0'), R([NO('Q0.0')], 'coil', 'Q0.1')],
    },
    delayon: {
      name: 'تأخير التشغيل TON',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'المحرك'], 'Q0.1': ['lampY', 'انتظار'], 'Q0.2': ['buzzer', 'جرس تحذير'] },
      prog: [...START_STOP, R([NO('M0.0')], 'ton', 'T1', 5), R([NO('T1')], 'coil', 'Q0.0'), R([NO('M0.0'), NC('T1')], 'coil', 'Q0.1'), R([NO('M0.0'), NC('T1')], 'coil', 'Q0.2')],
    },
    delayoff: {
      name: 'تأخير الفصل TOF: مروحة التبريد',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'المحرك'], 'Q0.1': ['contactor', 'مروحة التبريد'] },
      prog: [R([[NO('I0.0'), NO('Q0.0')], NO('I0.1')], 'coil', 'Q0.0'), R([NO('Q0.0')], 'tof', 'T1', 10), R([NO('T1')], 'coil', 'Q0.1')],
    },
    onoffdelay: {
      name: 'تأخير تشغيل وتأخير فصل معاً',
      io: { 'I0.0': ['sel', 'مفتاح التشغيل'], 'Q0.0': ['contactor', 'المضخة'] },
      prog: [R([NO('I0.0')], 'ton', 'T1', 3), R([NC('I0.0')], 'ton', 'T2', 5), R([NO('T1')], 'set', 'Q0.0'), R([NO('T2')], 'reset', 'Q0.0')],
    },
    pulse: {
      name: 'TP نبضة و TONR عداد ساعات',
      io: { 'I0.0': ['pbNO', 'زر الجرس'], 'I0.1': ['sel', 'تشغيل الآلة'], 'I0.2': ['pbNO', 'تصفير الصيانة'], 'Q0.0': ['buzzer', 'جرس 2 ث'], 'Q0.1': ['contactor', 'الآلة'], 'Q0.2': ['lampY', 'موعد الصيانة'] },
      prog: [R([NO('I0.0')], 'tp', 'T1', 2), R([NO('T1')], 'coil', 'Q0.0'), R([NO('I0.1')], 'coil', 'Q0.1'), R([NO('I0.1')], 'tonr', 'T2', 15), R([NO('T2')], 'coil', 'Q0.2'), R([NO('I0.2')], 'reset', 'T2')],
    },
    flasher: {
      name: 'فلاشر: لمبتان بالتناوب',
      io: { 'I0.0': ['sel', 'تشغيل الفلاشر'], 'Q0.0': ['lampR', 'لمبة 1'], 'Q0.1': ['lampY', 'لمبة 2'] },
      prog: [R([NO('I0.0'), NC('T2')], 'ton', 'T1', 0.5), R([NO('T1')], 'ton', 'T2', 0.5), R([NO('I0.0'), NC('T1')], 'coil', 'Q0.0'), R([NO('I0.0'), NO('T1')], 'coil', 'Q0.1')],
    },
    counter: {
      name: 'عدّ العبوات CTU',
      io: { 'I0.0': ['pbNO', 'تشغيل السير'], 'I0.1': ['pbNC', 'إيقاف'], 'I0.2': ['prox', 'حساس العبوات'], 'I0.3': ['pbNO', 'تصفير العداد'], 'Q0.0': ['contactor', 'محرك السير'], 'Q0.1': ['lampG', 'الكرتونة اكتملت'] },
      prog: [...START_STOP, R([NO('M0.0'), NC('C1')], 'coil', 'Q0.0'), R([NO('I0.2')], 'ctu', 'C1', 5), R([NO('C1')], 'coil', 'Q0.1'), R([NO('I0.3')], 'reset', 'C1')],
    },
    toggle: {
      name: 'زر واحد للتشغيل والإيقاف (الحواف)',
      io: { 'I0.0': ['pbNO', 'زر واحد'], 'Q0.0': ['lampG', 'اللمبة'], 'Q0.1': ['buzzer', 'نبضة عند الترك'] },
      prog: [R([P('I0.0'), NC('Q0.0')], 'set', 'M0.1'), R([P('I0.0'), NO('Q0.0')], 'reset', 'Q0.0'), R([NO('M0.1')], 'set', 'Q0.0'), R([NO('M0.1')], 'reset', 'M0.1'),
        R([N('I0.0')], 'tp', 'T1', 0.5), R([NO('T1')], 'coil', 'Q0.1')],
    },
    fwdrev: {
      name: 'عكس اتجاه محرك مع حماية متبادلة',
      io: { 'I0.0': ['pbNO', 'أمامي'], 'I0.1': ['pbNO', 'عكسي'], 'I0.2': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'KM1 أمامي'], 'Q0.1': ['contactor', 'KM2 عكسي'], 'Q0.2': ['lampG', 'أمامي'], 'Q0.3': ['lampY', 'عكسي'] },
      prog: [R([[NO('I0.0'), NO('Q0.0')], NO('I0.2'), NC('Q0.1')], 'coil', 'Q0.0'), R([[NO('I0.1'), NO('Q0.1')], NO('I0.2'), NC('Q0.0')], 'coil', 'Q0.1'),
        R([NO('Q0.0')], 'coil', 'Q0.2'), R([NO('Q0.1')], 'coil', 'Q0.3')],
    },
    stardelta: {
      name: 'تشغيل ستار دلتا',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'KM1 رئيسي'], 'Q0.1': ['contactor', 'KM2 ستار'], 'Q0.2': ['contactor', 'KM3 دلتا'] },
      prog: [...START_STOP, R([NO('M0.0')], 'coil', 'Q0.0'), R([NO('M0.0')], 'ton', 'T1', 5), R([NO('M0.0'), NC('T1'), NC('Q0.2')], 'coil', 'Q0.1'),
        R([NO('T1')], 'ton', 'T2', 0.3), R([NO('M0.0'), NO('T2'), NC('Q0.1')], 'coil', 'Q0.2')],
    },
    conveyors: {
      name: 'سيران بالتتابع (تشغيل وإيقاف متدرج)',
      io: { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'Q0.0': ['contactor', 'السير 1 (التغذية)'], 'Q0.1': ['contactor', 'السير 2 (التفريغ)'] },
      prog: [...START_STOP, R([NO('M0.0')], 'tof', 'T2', 5), R([NO('T2')], 'coil', 'Q0.1'), R([NO('M0.0')], 'ton', 'T1', 3), R([NO('T1')], 'coil', 'Q0.0')],
    },
    level: {
      name: 'منسوب خزان بعوامتين',
      io: { 'I0.0': ['float', 'عوامة سفلى'], 'I0.1': ['float', 'عوامة عليا'], 'I0.2': ['sel', 'تشغيل النظام'], 'Q0.0': ['contactor', 'مضخة التعبئة'], 'Q0.1': ['lampR', 'منسوب منخفض'] },
      prog: [R([[NC('I0.0'), NO('Q0.0')], NC('I0.1'), NO('I0.2')], 'coil', 'Q0.0'), R([NC('I0.0')], 'coil', 'Q0.1')],
    },
    alarm: {
      name: 'إنذار بإقرار وفحص لمبات',
      io: { 'I0.0': ['limit', 'حساس العطل'], 'I0.1': ['pbNO', 'إقرار'], 'I0.2': ['pbNO', 'فحص اللمبات'], 'Q0.0': ['lampR', 'لمبة الإنذار'], 'Q0.1': ['buzzer', 'الجرس'] },
      prog: [R([NO('I0.0')], 'set', 'M0.0'), R([NO('I0.1'), NC('I0.0')], 'reset', 'M0.0'), R([NO('I0.1'), NO('M0.0')], 'set', 'M0.1'), R([NC('M0.0')], 'reset', 'M0.1'),
        R([NC('T2')], 'ton', 'T1', 0.5), R([NO('T1')], 'ton', 'T2', 0.5), R([NO('M0.0'), [NO('M0.1'), NC('T1')]], 'coil', 'M0.2'), R([[NO('M0.2'), NO('I0.2')]], 'coil', 'Q0.0'), R([NO('M0.0'), NC('M0.1')], 'coil', 'Q0.1')],
    },
    stairs: {
      name: 'إنارة درج بمؤقت',
      io: { 'I0.0': ['pbNO', 'زر الدرج'], 'Q0.0': ['lampY', 'إنارة الدرج'] },
      prog: [R([NO('I0.0')], 'tof', 'T1', 10), R([NO('T1')], 'coil', 'Q0.0')],
    },
    pumps2: {
      name: 'مضختان بالتناوب',
      io: { 'I0.0': ['float', 'طلب الضخ (عوامة)'], 'I0.1': ['sel', 'تشغيل النظام'], 'Q0.0': ['contactor', 'مضخة 1'], 'Q0.1': ['contactor', 'مضخة 2'], 'Q0.2': ['lampG', 'الدور على 2'] },
      prog: [R([N('I0.0'), NC('M0.0')], 'set', 'M0.1'), R([N('I0.0'), NO('M0.0')], 'reset', 'M0.0'), R([NO('M0.1')], 'set', 'M0.0'), R([NO('M0.1')], 'reset', 'M0.1'),
        R([NO('I0.1'), NO('I0.0'), NC('M0.0')], 'coil', 'Q0.0'), R([NO('I0.1'), NO('I0.0'), NO('M0.0')], 'coil', 'Q0.1'), R([NO('M0.0')], 'coil', 'Q0.2')],
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = PROGS; else root.PLC_PROGS = PROGS;
})(this);
