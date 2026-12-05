/* PLC families for the wiring studio. Terminal order follows each family's common compact CPU; layouts are
   simplified to 8 inputs / 6 relay outputs. Always check the hardware manual of your exact model before wiring.
   All field wiring uses PNP (sourcing) devices: switches feed +24V into the input, the input common goes to 0V. */
(function () {
  const seq = (pre, n, from = 0) => Array.from({ length: n }, (_, i) => pre + (i + from));
  window.PLC_BRANDS = {
    s71200: {
      brand: 'Siemens', model: 'S7-1200 CPU 1214C DC/DC/RLY', short: 'S7-1200', power: 'dc',
      size: [0.88, 0.8, 0.6], body: 0x2f3437, front: 0x3d4448, cover: 0x24292c, accent: 0x18a0a0, text: '#e5e7eb',
      supply: ['L+', 'M'], pe: '⏚', inCom: '1M',
      top: ['L+', 'M', '⏚', '1M', ...seq('DIa.', 8)],
      bottom: ['1L', ...seq('DQa.', 4), '2L', 'DQa.4', 'DQa.5'],
      inTerm: i => 'DIa.' + i, outTerm: i => 'DQa.' + i, outCom: i => (i < 4 ? '1L' : '2L'),
      addr: a => '%' + a, mem: a => '%' + a, details: ['RUN/STOP', 'ERROR', 'MAINT'],
    },
    fx5u: {
      brand: 'Mitsubishi', model: 'MELSEC iQ-F FX5U-32MR/ES', short: 'FX5U', power: 'ac',
      size: [1.2, 0.72, 0.66], body: 0xe6e6e1, front: 0xf1f1ec, cover: 0x3b3b3b, accent: 0x2f6db5, text: '#1f2937',
      supply: ['L', 'N'], pe: '⏚', svc: ['24V', '0V'], inCom: 'S/S',
      top: ['L', 'N', '⏚', '24V', '0V', 'S/S', ...seq('X', 8)],
      bottom: ['COM0', ...seq('Y', 4), 'COM1', 'Y4', 'Y5'],
      inTerm: i => 'X' + i, outTerm: i => 'Y' + i, outCom: i => (i < 4 ? 'COM0' : 'COM1'),
      addr: a => (a[0] === 'I' ? 'X' : 'Y') + a.split('.')[1], mem: a => a.replace(/^M0\./, 'M').replace(/^M1\./, 'M1'), details: ['PWR', 'ERR', 'P.RUN'],
    },
    m221: {
      brand: 'Schneider', model: 'Modicon M221 TM221CE16R', short: 'M221', power: 'dc',
      size: [0.76, 0.72, 0.56], body: 0xeeeeee, front: 0xf7f7f7, cover: 0x5a6068, accent: 0x3dcd58, text: '#1f2937',
      supply: ['+24V', '0V'], pe: '⏚', inCom: 'COM0',
      top: ['+24V', '0V', '⏚', 'COM0', ...seq('I', 8)],
      bottom: ['C0', ...seq('Q', 4), 'C4', 'Q4', 'Q5'],
      inTerm: i => 'I' + i, outTerm: i => 'Q' + i, outCom: i => (i < 4 ? 'C0' : 'C4'),
      addr: a => '%' + a, mem: a => '%' + a.replace(/^M0\./, 'M').replace(/^M1\./, 'M1'), details: ['PWR', 'RUN', 'ERR'],
    },
    delta: {
      brand: 'Delta', model: 'DVP-14ES2 (8DI / 6DO relay)', short: 'DVP-ES2', power: 'ac',
      size: [0.84, 0.88, 0.66], body: 0x2d2f33, front: 0x3a3d42, cover: 0x1f2124, accent: 0x1e5aa8, text: '#e5e7eb',
      supply: ['L', 'N'], pe: '⏚', svc: ['+24V', '24G'], inCom: 'S/S',
      top: ['L', 'N', '⏚', '+24V', '24G', 'S/S', ...seq('X', 8)],
      bottom: ['C0', ...seq('Y', 4), 'C1', 'Y4', 'Y5'],
      inTerm: i => 'X' + i, outTerm: i => 'Y' + i, outCom: i => (i < 4 ? 'C0' : 'C1'),
      addr: a => (a[0] === 'I' ? 'X' : 'Y') + a.split('.')[1], mem: a => a.replace(/^M0\./, 'M').replace(/^M1\./, 'M1'), details: ['POWER', 'RUN', 'ERROR'],
    },
    micro820: {
      brand: 'Allen-Bradley', model: 'Micro820 2080-LC20-20QWB', short: 'Micro820', power: 'dc',
      size: [0.9, 0.78, 0.6], body: 0x3c3f44, front: 0x4a4e54, cover: 0x2a2c30, accent: 0xc8102e, text: '#e5e7eb',
      supply: ['+24V', 'COM'], pe: '⏚', inCom: 'COM0',
      top: ['+24V', 'COM', '⏚', 'COM0', ...seq('I-0', 8)],
      bottom: ['CM0', ...seq('O-0', 4), 'CM1', 'O-04', 'O-05'],
      inTerm: i => 'I-0' + i, outTerm: i => 'O-0' + i, outCom: i => (i < 4 ? 'CM0' : 'CM1'),
      addr: a => (a[0] === 'I' ? '_IO_EM_DI_0' : '_IO_EM_DO_0') + a.split('.')[1], mem: a => 'B_' + a.replace('.', '_'), details: ['POWER', 'RUN', 'FAULT'],
    },
    cp1e: {
      brand: 'Omron', model: 'CP1E-N20DR-A', short: 'CP1E', power: 'ac',
      size: [0.96, 0.8, 0.6], body: 0x26292d, front: 0x34383d, cover: 0x1d1f22, accent: 0x005eb8, text: '#e5e7eb',
      supply: ['L1', 'L2/N'], pe: '⏚', svc: ['+24V', '0V'], inCom: 'COM',
      top: ['L1', 'L2/N', '⏚', '+24V', '0V', 'COM', ...seq('0.0', 8)],
      bottom: ['COM0', ...seq('100.0', 4), 'COM1', '100.04', '100.05'],
      inTerm: i => '0.0' + i, outTerm: i => '100.0' + i, outCom: i => (i < 4 ? 'COM0' : 'COM1'),
      addr: a => (a[0] === 'I' ? '0.0' : '100.0') + a.split('.')[1], mem: a => 'W' + a.slice(1, 2) + '.0' + a.split('.')[1], details: ['POWER', 'RUN', 'ERR/ALM'],
    },
  };

  // Field devices the student can attach to an input or an output.
  window.PLC_DEVICES = {
    in: {
      pbNO: { name: 'زر تشغيل NO', terms: ['13', '14'] },
      pbNC: { name: 'زر إيقاف NC', terms: ['11', '12'], nc: true },
      sel: { name: 'مفتاح اختيار', terms: ['13', '14'], toggle: true },
      limit: { name: 'مفتاح نهاية شوط', terms: ['13', '14'], toggle: true },
      prox: { name: 'حساس تقاربي PNP', terms: ['BN', 'BU', 'BK'], toggle: true, three: true },
      photo: { name: 'حساس ضوئي PNP', terms: ['BN', 'BU', 'BK'], toggle: true, three: true },
      float: { name: 'عوامة منسوب', terms: ['13', '14'], toggle: true },
    },
    out: {
      contactor: { name: 'كونتاكتور + محرك', terms: ['A1', 'A2'] },
      lampG: { name: 'لمبة خضراء', terms: ['X1', 'X2'] },
      lampR: { name: 'لمبة حمراء', terms: ['X1', 'X2'] },
      lampY: { name: 'لمبة صفراء', terms: ['X1', 'X2'] },
      valve: { name: 'صمام كهربائي 24V', terms: ['+', '−'] },
      buzzer: { name: 'جرس', terms: ['+', '−'] },
    },
  };
})();
