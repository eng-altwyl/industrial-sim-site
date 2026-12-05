/* Inverter profiles: parameter numbers, fault codes, keys and terminal names for 10 drive families.
   Values follow each maker's public manual for a common model; always check the manual of your exact drive.
   Roles: cmd (run command source), ref (frequency reference), mode (both at once), fmax, acc, dec, mcur, dir, preset.
   Option meanings: cmd key|term, ref key|ai, dir both|fwd. Fault kinds: oc_acc oc_run ov_dec uv ol phase_in phase_out. */
(function () {
  const num = (code, role, name, def, min, max, step) => ({ code, role, name, def, min, max, step });
  const opt = (code, role, name, def, opts) => ({ code, role, name, def, opts });
  const std = (o) => [
    num(o.fmax, 'fmax', 'أقصى تردد (Hz)', 50, 10, 120, 1),
    num(o.acc, 'acc', 'زمن التسارع (s)', o.accDef || 10, 0.1, 60, 0.1),
    num(o.dec, 'dec', 'زمن التباطؤ (s)', o.decDef || 10, 0.1, 60, 0.1),
    num(o.mcur, 'mcur', 'تيار المحرك / الحماية الحرارية (A)', 8, 1, 20, 0.1),
    num(o.preset, 'preset', 'السرعة المسبقة (Hz)', 25, 0, 120, 1),
  ];

  window.DRIVES = {
    siemens: {
      brand: 'Siemens', model: 'SINAMICS G120 (CU240E, MM4 parameters)', color: '#0f8b8d', display: 'lcd',
      keys: { prg: 'ESC', ent: 'OK', shift: 'HAND/AUTO', run: 'I', stop: 'O', fr: 'REV' },
      params: [
        opt('p0700', 'cmd', 'مصدر أمر التشغيل', 1, [[1, 'key', '1 BOP'], [2, 'term', '2 DI']]),
        opt('p1000', 'ref', 'مصدر مرجع السرعة', 1, [[1, 'key', '1 MOP'], [2, 'ai', '2 AI']]),
        ...std({ fmax: 'p1082', acc: 'p1120', dec: 'p1121', mcur: 'p0305', preset: 'p1001' }),
        opt('p1110', 'dir', 'منع الاتجاه السالب', 0, [[0, 'both', '0'], [1, 'fwd', '1']]),
      ],
      // Older CU240E / MICROMASTER 4 parameter set: p0700/p1000, p1082 in Hz and F000x fault numbers.
      faults: { oc_acc: 'F0001', oc_run: 'F0001', ov_dec: 'F0002', uv: 'F0003', ol: 'F0011', phase_in: 'F0020', phase_out: 'F0001' },
      terms: { L1: 'L1', L2: 'L2', L3: 'L3', U: 'U', V: 'V', W: 'W', com: '9', fwd: '5', rev: '6', pre: '8', rst: '7', p10: '1', ai: '3', gnd: '2' },
      legend: '9 = +24V · 5 = DIN1 تشغيل · 6 = DIN2 عكس · 8 = DIN4 تردد ثابت · 7 = DIN3 مسح عطل · 1 = +10V · 3 = AIN1 · 2 = 0V',
    },
    abb: {
      brand: 'ABB', model: 'ACS580', color: '#d9d9d9', display: 'lcd',
      keys: { prg: 'Menu', ent: 'Select', shift: 'Options', run: 'Start', stop: 'Stop', fr: 'Rev' },
      params: [
        opt('20.01', 'cmd', 'أوامر Ext1', 11, [[11, 'key', 'Control panel'], [3, 'term', 'In1 Fwd; In2 Rev']]),
        opt('28.11', 'ref', 'مرجع التردد Ext1', 18, [[18, 'key', 'Control panel'], [1, 'ai', 'AI1 scaled']]),
        ...std({ fmax: '30.14', acc: '28.72', dec: '28.73', mcur: '99.06', preset: '28.26', accDef: 20, decDef: 20 }),
        opt('20.21', 'dir', 'الاتجاه', 0, [[0, 'both', 'Request'], [1, 'fwd', 'Forward']]),
      ],
      faults: { oc_acc: '2310', oc_run: '2310', ov_dec: '3210', uv: '3220', ol: '7122', phase_in: '3130', phase_out: '3381' },
      terms: { L1: 'L1', L2: 'L2', L3: 'L3', U: 'T1/U', V: 'T2/V', W: 'T3/W', com: '10', fwd: '13', rev: '14', pre: '15', rst: '16', p10: '4', ai: '2', gnd: '3' },
      legend: '10 = +24V · 13 = DI1 · 14 = DI2 · 15 = DI3 تردد ثابت · 16 = DI4 مسح · 4 = +10V · 2 = AI1 · 3 = AGND',
    },
    schneider: {
      brand: 'Schneider', model: 'Altivar ATV320', color: '#3dcd58', display: 'seg',
      keys: { prg: 'ESC', ent: 'ENT', shift: 'MODE', run: 'RUN', stop: 'STOP', fr: 'FWD/REV' },
      params: [
        opt('LCC', 'cmd', 'التحكم من اللوحة', 1, [[1, 'key', 'YES'], [0, 'term', 'nO']]),
        opt('Fr1', 'ref', 'قناة المرجع 1', 0, [[0, 'key', 'LCC'], [1, 'ai', 'AI1']]),
        ...std({ fmax: 'HSP', acc: 'ACC', dec: 'dEC', mcur: 'nCr', preset: 'SP2', accDef: 3, decDef: 3 }),
        opt('rIn', 'dir', 'منع العكس', 0, [[0, 'both', 'nO'], [1, 'fwd', 'YES']]),
      ],
      faults: { oc_acc: 'OCF', oc_run: 'OCF', ov_dec: 'ObF', uv: 'USF', ol: 'OLF', phase_in: 'PHF', phase_out: 'OPF' },
      terms: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', U: 'U/T1', V: 'V/T2', W: 'W/T3', com: '24V', fwd: 'DI1', rev: 'DI2', pre: 'DI3', rst: 'DI4', p10: '10V', ai: 'AI1', gnd: 'COM' },
      legend: '24V = مصدر المداخل · DI1 أمامي · DI2 عكسي · DI3 سرعة مسبقة · DI4 مسح عطل · 10V / AI1 / COM للمقاومة',
    },
    delta: {
      brand: 'Delta', model: 'VFD-MS300', color: '#1e5aa8', display: 'seg',
      keys: { prg: 'MENU', ent: 'ENTER', shift: '◄', run: 'RUN', stop: 'STOP/RESET', fr: 'F/R' },
      params: [
        opt('P00.21', 'cmd', 'مصدر أمر التشغيل', 0, [[0, 'key', '0'], [1, 'term', '1']]),
        opt('P00.20', 'ref', 'مصدر التردد', 0, [[0, 'key', '0'], [2, 'ai', '2']]),
        ...std({ fmax: 'P01.00', acc: 'P01.12', dec: 'P01.13', mcur: 'P05.01', preset: 'P04.00' }),
        opt('P00.23', 'dir', 'التحكم باتجاه المحرك', 0, [[0, 'both', '0'], [1, 'fwd', '1']]),
      ],
      faults: { oc_acc: 'ocA', oc_run: 'ocn', ov_dec: 'ovd', uv: 'Lvn', ol: 'oL1', phase_in: 'PHL', phase_out: 'oPHL' },
      terms: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', U: 'U/T1', V: 'V/T2', W: 'W/T3', com: 'DCM', fwd: 'MI1', rev: 'MI2', pre: 'MI3', rst: 'MI5', p10: '+10V', ai: 'AVI', gnd: 'ACM' },
      legend: 'DCM مشترك (Sink) · MI1 أمامي · MI2 عكسي · MI3 سرعة متعددة 1 · MI5 مسح · +10V / AVI / ACM',
    },
    danfoss: {
      brand: 'Danfoss', model: 'VLT FC 302', color: '#e2000f', display: 'lcd',
      keys: { prg: 'Main Menu', ent: 'OK', shift: 'Status', run: 'Hand On', stop: 'Off/Reset', fr: 'Rev' },
      params: [
        opt('0-40', 'cmd', 'مفتاح [Hand on] في اللوحة (معطّل = التشغيل من الأطراف Auto)', 1, [[1, 'key', 'Enabled'], [0, 'term', 'Disabled']]),
        opt('3-13', 'ref', 'موقع المرجع', 2, [[2, 'key', 'Local'], [1, 'ai', 'Remote']]),
        ...std({ fmax: '4-14', acc: '3-41', dec: '3-42', mcur: '1-24', preset: '3-10', accDef: 3, decDef: 3 }),
        opt('4-10', 'dir', 'اتجاه دوران المحرك', 2, [[2, 'both', 'Both'], [0, 'fwd', 'Clockwise']]),
      ],
      faults: { oc_acc: 'AL 13', oc_run: 'AL 13', ov_dec: 'AL 7', uv: 'AL 8', ol: 'AL 10', phase_in: 'AL 4', phase_out: 'AL 30' },
      terms: { L1: '91', L2: '92', L3: '93', U: '96', V: '97', W: '98', com: '12', fwd: '18', rev: '19', pre: '32', rst: '27', p10: '50', ai: '53', gnd: '55' },
      legend: '91-93 تغذية · 96-98 محرك · 12 = +24V · 18 تشغيل · 19 عكس · 32 مرجع مسبق · 27 مسح · 50 = +10V · 53 = AI · 55 = مشترك',
    },
    mitsubishi: {
      brand: 'Mitsubishi', model: 'FR-E800', color: '#9aa1a9', display: 'seg',
      keys: { prg: 'MODE', ent: 'SET', shift: 'PU/EXT', run: 'RUN', stop: 'STOP/RESET', fr: 'REV' },
      params: [
        opt('Pr.79', 'mode', 'وضع التشغيل (الأمر والمرجع معاً)', 1, [[1, 'key', '1 PU'], [2, 'term', '2 EXT']]),
        ...std({ fmax: 'Pr.1', acc: 'Pr.7', dec: 'Pr.8', mcur: 'Pr.9', preset: 'Pr.4', accDef: 5, decDef: 5 }),
        opt('Pr.78', 'dir', 'منع الدوران العكسي', 0, [[0, 'both', '0'], [1, 'fwd', '1']]),
      ],
      faults: { oc_acc: 'E.OC1', oc_run: 'E.OC2', ov_dec: 'E.OV3', uv: 'E.UVT', ol: 'E.THM', phase_in: 'E.ILF', phase_out: 'E.LF' },
      terms: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', U: 'U', V: 'V', W: 'W', com: 'SD', fwd: 'STF', rev: 'STR', pre: 'RH', rst: 'RES', p10: '10', ai: '2', gnd: '5' },
      legend: 'SD مشترك · STF أمامي · STR عكسي · RH سرعة عالية · RES مسح · 10 / 2 / 5 للمقاومة',
    },
    yaskawa: {
      brand: 'Yaskawa', model: 'GA500', color: '#1f2a44', display: 'seg',
      keys: { prg: 'ESC', ent: 'ENTER', shift: 'RESET', run: 'RUN', stop: 'STOP', fr: 'F/R' },
      params: [
        opt('b1-02', 'cmd', 'اختيار أمر التشغيل', 0, [[0, 'key', '0'], [1, 'term', '1']]),
        opt('b1-01', 'ref', 'اختيار مرجع التردد', 0, [[0, 'key', '0'], [1, 'ai', '1']]),
        ...std({ fmax: 'E1-04', acc: 'C1-01', dec: 'C1-02', mcur: 'E2-01', preset: 'd1-02' }),
        opt('b1-04', 'dir', 'العمل العكسي', 0, [[0, 'both', '0'], [1, 'fwd', '1']]),
      ],
      faults: { oc_acc: 'oC', oc_run: 'oC', ov_dec: 'ov', uv: 'Uv1', ol: 'oL1', phase_in: 'PF', phase_out: 'LF' },
      terms: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', U: 'U/T1', V: 'V/T2', W: 'W/T3', com: 'SC', fwd: 'S1', rev: 'S2', pre: 'S5', rst: 'S4', p10: '+V', ai: 'A1', gnd: 'AC' },
      legend: 'SC مشترك · S1 أمامي · S2 عكسي · S5 مرجع متعدد · S4 مسح عطل · +V / A1 / AC',
    },
    ab: {
      brand: 'Allen-Bradley', model: 'PowerFlex 525', color: '#3a3f47', display: 'seg',
      keys: { prg: 'Esc', ent: 'Enter', shift: 'Sel', run: 'Start', stop: 'Stop', fr: 'Rev' },
      params: [
        opt('P046', 'cmd', 'مصدر التشغيل 1', 1, [[1, 'key', '1 Keypad'], [2, 'term', '2 DigIn']]),
        opt('P047', 'ref', 'مرجع السرعة 1', 2, [[2, 'key', '2 Keypad'], [5, 'ai', '5 0-10V']]),
        ...std({ fmax: 'P044', acc: 'P041', dec: 'P042', mcur: 'P033', preset: 'A410' }),
        opt('A544', 'dir', 'تعطيل العكس', 0, [[0, 'both', '0'], [1, 'fwd', '1']]),
      ],
      faults: { oc_acc: 'F012', oc_run: 'F063', ov_dec: 'F005', uv: 'F004', ol: 'F007', phase_in: 'F003', phase_out: 'F021' },
      terms: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', U: 'T1/U', V: 'T2/V', W: 'T3/W', com: '11', fwd: '02', rev: '03', pre: '05', rst: '06', p10: '12', ai: '13', gnd: '14' },
      legend: '11 = +24V · 02 تشغيل أمامي · 03 عكسي · 05 تردد مسبق · 06 مسح · 12 = +10V · 13 = 0-10V · 14 = مشترك',
    },
    ls: {
      brand: 'LS', model: 'iG5A', color: '#2b6cb0', display: 'seg',
      keys: { prg: '◄', ent: 'FUNC', shift: '►', run: 'RUN', stop: 'STOP/RST', fr: 'REV' },
      params: [
        opt('drv', 'cmd', 'مصدر أمر التشغيل', 0, [[0, 'key', '0'], [1, 'term', '1']]),
        opt('Frq', 'ref', 'مصدر التردد', 0, [[0, 'key', '0'], [3, 'ai', '3']]),
        ...std({ fmax: 'F21', acc: 'ACC', dec: 'dEC', mcur: 'H33', preset: 'St1', accDef: 5 }),
        opt('F1', 'dir', 'منع الاتجاه', 0, [[0, 'both', '0'], [2, 'fwd', '2']]),
      ],
      faults: { oc_acc: 'OCt', oc_run: 'OCt', ov_dec: 'OVt', uv: 'LVt', ol: 'EtH', phase_in: 'COL', phase_out: 'POt' },
      terms: { L1: 'R', L2: 'S', L3: 'T', U: 'U', V: 'V', W: 'W', com: 'CM', fwd: 'P1', rev: 'P2', pre: 'P6', rst: 'P4', p10: 'VR', ai: 'V1', gnd: 'CM2' },
      legend: 'CM مشترك · P1 = FX · P2 = RX · P6 سرعة متعددة · P4 = RST · VR = +10V · V1 = AI · CM للتماثلي',
    },
    fuji: {
      brand: 'Fuji Electric', model: 'FRENIC-Mini C2', color: '#4b5563', display: 'seg',
      keys: { prg: 'PRG', ent: 'FUNC/DATA', shift: '≫', run: 'RUN', stop: 'STOP', fr: 'REV' },
      params: [
        opt('F02', 'cmd', 'طريقة التشغيل', 0, [[0, 'key', '0'], [1, 'term', '1']]),
        opt('F01', 'ref', 'ضبط التردد 1', 0, [[0, 'key', '0'], [1, 'ai', '1']]),
        ...std({ fmax: 'F03', acc: 'F07', dec: 'F08', mcur: 'F11', preset: 'C05', accDef: 6, decDef: 6 }),
        opt('H08', 'dir', 'تحديد اتجاه الدوران', 0, [[0, 'both', '0'], [1, 'fwd', '1']]),
      ],
      faults: { oc_acc: 'OC1', oc_run: 'OC3', ov_dec: 'OU2', uv: 'LU', ol: 'OL1', phase_in: 'Lin', phase_out: 'OPL' },
      terms: { L1: 'L1/R', L2: 'L2/S', L3: 'L3/T', U: 'U', V: 'V', W: 'W', com: 'CM', fwd: 'FWD', rev: 'REV', pre: 'X1', rst: 'X2', p10: '13', ai: '12', gnd: '11' },
      legend: 'CM مشترك · FWD / REV تشغيل · X1 تردد متعدد · X2 مسح · 13 = +10V · 12 = AI · 11 = مشترك',
    },
  };

  window.FAULT_TEXT = {
    oc_acc: ['تيار زائد أثناء التسارع', 'زِد زمن التسارع أو خفّف الحمل / القصور الذاتي'],
    oc_run: ['تيار زائد بسرعة ثابتة', 'افحص الحمل الميكانيكي والكابل'],
    ov_dec: ['جهد DC زائد أثناء التباطؤ', 'زِد زمن التباطؤ أو أضف مقاومة كبح'],
    uv: ['جهد DC منخفض', 'انقطعت التغذية أو هبطت — افحص القاطع'],
    ol: ['حمل زائد على المحرك', 'خفّف الحمل وتأكد من ضبط تيار المحرك'],
    phase_in: ['فقد فاز في الدخل', 'أحد أطراف التغذية غير موصول'],
    phase_out: ['فقد فاز في الخرج', 'أحد أسلاك المحرك غير موصول'],
  };
})();
