/* PLC wiring studio: Ladder program + I/O device table + brand -> 3D control panel with neatly ducted wiring. */
(() => {
  if (!window.THREE || !THREE.OrbitControls) { $('#model').textContent = 'تعذّر تحميل three.js من vendor/three.'; return; }
  const { NO, NC, rung: R } = Ladder;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const IN = Array.from({ length: 8 }, (_, i) => 'I0.' + i), OUT = Array.from({ length: 6 }, (_, i) => 'Q0.' + i);
  const MEM = Array.from({ length: 16 }, (_, i) => `M${i >> 3}.${i & 7}`), TIM = ['T1', 'T2', 'T3', 'T4'], CNT = ['C1', 'C2'];
  const DEV = PLC_DEVICES;

  // Example: conveyor motor with start / stop (NC button, so the program uses an NO contact: fail-safe) and a part sensor.
  const EX = [
    R([[NO('I0.0'), NO('M0.0')], NO('I0.1')], 'coil', 'M0.0'),
    R([NO('M0.0'), NC('I0.2')], 'coil', 'Q0.0'),
    R([NO('Q0.0')], 'coil', 'Q0.1'),
    R([NC('M0.0')], 'coil', 'Q0.2'),
  ];
  const DEFAULT_IO = { 'I0.0': ['pbNO', 'تشغيل'], 'I0.1': ['pbNC', 'إيقاف'], 'I0.2': ['prox', 'حساس القطعة'], 'Q0.0': ['contactor', 'محرك السير'], 'Q0.1': ['lampG', 'لمبة تشغيل'], 'Q0.2': ['lampR', 'لمبة توقف'] };

  // ----- state (sanitised: it comes from localStorage)
  // ?prog=<key>: a lesson program (js/plc-programs.js) with its own devices; saved apart from the free studio.
  const PK = window.PLC_PROGS && own(PLC_PROGS, params.get('prog') || '') ? params.get('prog') : '', PG = PK && PLC_PROGS[PK];
  const SKEY = PK ? 'pw-state-' + PK : 'pw-state';
  let brandKey = 's71200', io = {};
  try {
    const s = JSON.parse(localStorage.getItem(SKEY));
    if (s && own(PLC_BRANDS, s.brand)) brandKey = s.brand;
    if (s && s.io) for (const [a, v] of Object.entries(s.io)) {
      const side = IN.includes(a) ? 'in' : OUT.includes(a) ? 'out' : null;
      if (side && Array.isArray(v) && own(DEV[side], v[0])) io[a] = [v[0], String(v[1] || '').slice(0, 24)];
    }
  } catch {}
  if (!Object.keys(io).length) io = JSON.parse(JSON.stringify(PG ? PG.io : DEFAULT_IO));
  if (own(PLC_BRANDS, params.get('brand'))) brandKey = params.get('brand');
  const saveState = () => localStorage.setItem(SKEY, JSON.stringify({ brand: brandKey, io }));
  let B = PLC_BRANDS[brandKey];
  const devState = {}; // addr -> { active }
  let mem = { bits: {}, timers: {} }, running = true, editor, view = null;

  const baddr = a => (/^[IQ]/.test(a) ? B.addr(a) : /^M/.test(a) ? B.mem(a) : a);
  const label = a => (io[a] ? io[a][1] || DEV[IN.includes(a) ? 'in' : 'out'][io[a][0]].name : '');

  /* ---------- UI: brands, I/O table, operator panel, editor, translation ---------- */
  $('#brands').innerHTML = Object.entries(PLC_BRANDS).map(([k, b]) => `<button data-k="${k}">${b.brand} ${b.short}</button>`).join('');
  $('#brands').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { brandKey = b.dataset.k; B = PLC_BRANDS[brandKey]; saveState(); rebuildAll(); } };
  $('#runBtn').onclick = e => { running = !running; e.target.textContent = running ? 'RUN ▶' : 'STOP ■'; e.target.classList.toggle('on', running); };

  function renderTable() {
    const row = (a, side, i) => {
      const cur = io[a], opts = Object.entries(DEV[side]).map(([k, d]) => `<option value="${k}" ${cur && cur[0] === k ? 'selected' : ''}>${d.name}</option>`).join('');
      return `<tr><td><code>${a}</code></td><td><b>${esc(side === 'in' ? B.inTerm(i) : B.outTerm(i))}</b></td>
        <td><select data-a="${a}" data-f="dev"><option value="">— لا شيء —</option>${opts}</select></td>
        <td><input data-a="${a}" data-f="lbl" value="${esc(cur ? cur[1] : '')}" maxlength="24" style="width:84px"></td><td style="white-space:nowrap">${cur ? `<button type="button" class="btn sm" data-info="${a}" title="شرح القطعة" aria-label="شرح القطعة">ℹ</button>` : ''}<span class="led ${side === 'out' ? 'amber' : ''}" data-io="${a}"></span></td></tr>`;
    };
    $('#ioTable').innerHTML = IN.map((a, i) => row(a, 'in', i)).join('') + OUT.map((a, i) => row(a, 'out', i)).join('');
  }
  $('#ioTable').addEventListener('change', e => {
    const a = e.target.dataset.a; if (!a) return;
    const side = IN.includes(a) ? 'in' : 'out';
    if (e.target.dataset.f === 'dev') { if (!e.target.value) delete io[a]; else if (own(DEV[side], e.target.value)) io[a] = [e.target.value, io[a] ? io[a][1] : '']; }
    else if (io[a]) io[a][1] = e.target.value.slice(0, 24);
    if (e.target.dataset.f === 'dev') infoAddr = io[a] ? a : '';
    saveState(); rebuildAll();
  });
  // Data sheet of the chosen device: what it is, each terminal and where its wire goes.
  let infoAddr = '';
  function renderInfo() {
    if (!io[infoAddr]) infoAddr = [...IN, ...OUT].find(a => io[a]) || '';
    const a = infoAddr, el = $('#devInfo');
    if (!a) { el.innerHTML = '<p class="muted">اختر جهازاً من الجدول لعرض شرحه وأطرافه.</p>'; return; }
    const side = IN.includes(a) ? 'in' : 'out', [k] = io[a], d = DEV[side][k], me = (k === 'contactor' ? 'k:' : 'd:') + a + ':', W = wireList();
    el.innerHTML = `<b>${esc(baddr(a))} — ${esc(d.name)}</b>` + PartInfo.device('d' + k[0].toUpperCase() + k.slice(1), d.terms, t => {
      const to = W.filter(w => w.a === me + t || w.b === me + t).map(w => nice(w.a === me + t ? w.b : w.a));
      return to.length ? `<br><small class="pi-conn">🔌 موصول بـ: ${to.map(x => `<bdi>${esc(x)}</bdi>`).join('، ')}</small>` : '';
    });
  }
  $('#ioTable').addEventListener('click', e => { const b = e.target.closest('[data-info]'); if (b) { infoAddr = b.dataset.info; renderInfo(); $('#devInfo').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });

  function renderOps() {
    $('#ops').innerHTML = IN.filter(a => io[a]).map(a => {
      const d = DEV.in[io[a][0]];
      return `<button class="pb ${d.nc ? 'red' : 'green'}" data-addr="${a}" data-t="${d.toggle ? 1 : 0}">${esc(label(a))}<small>${esc(baddr(a))}${d.toggle ? ' · تبديل' : ''}</small></button>`;
    }).join('') || '<p class="muted">اختر أجهزة للمداخل من الجدول.</p>';
    $$('#ops [data-addr]').forEach(b => {
      const a = b.dataset.addr;
      if (b.dataset.t === '1') b.onclick = () => { act(a, !(devState[a] || {}).active); b.classList.toggle('on', devState[a].active); };
      else hold(b, v => act(a, v));
    });
  }
  const act = (a, v) => (devState[a] = { active: !!v });

  function makeEditor() {
    const L = {};
    [...IN, ...OUT].forEach(a => io[a] && (L[a] = `${baddr(a)} ${label(a)}`));
    editor = LadderEditor({
      el: $('#editor'), key: PK ? 'pw-prog-' + PK : 'pw-prog', labels: L, examples: PG ? { ['درس: ' + PG.name]: PG.prog, 'مثال: سير بمحرك وحساس': EX } : { 'مثال: سير بمحرك وحساس': EX },
      groups: [['المداخل I', IN], ['المخارج Q', OUT], ['ذاكرة M', MEM], ['مؤقتات T', TIM], ['عدادات C', CNT]],
    });
  }
  function translate() {
    const t = e => (e.type === 'nc' ? 'NOT ' : '') + baddr(e.addr);
    const out = o => !o ? '?' : o.type === 'coil' ? `= ${baddr(o.addr)}` : o.type === 'set' ? `SET ${baddr(o.addr)}` : o.type === 'reset' ? `RESET ${baddr(o.addr)}`
      : `${o.type.toUpperCase()} ${o.addr} (${o.type === 'ctu' ? 'PV' : 'PT'}=${o.preset}${o.type === 'ctu' ? '' : 's'})`;
    const lines = editor.program.map((r, i) => `Network ${i + 1}:  ${r.cols.map(c => (c.length > 1 ? '(' + c.map(t).join(' OR ') + ')' : t(c[0]))).join(' AND ') || 'TRUE'}  ->  ${out(r.out)}`);
    $('#xlate').textContent = `// ${B.brand} ${B.model}\n` + lines.join('\n');
  }

  /* ---------- 3D panel ---------- */
  const K = Kit3D($('#view3d'));
  const canvas = $('#view3d canvas');
  const TOPY = 2.8, RAILY = 2.05, BOTY = 1.35, SIDEX = 1.85, IN_Y = 0.62, OUT_Y = 0.2, FX0 = -1.7, FDX = 0.45;
  const ROLE = { p24: 0xd62828, m0: 0x1d4ed8, in: 0x7c3aed, out: 0xf97316, acL: 0x8b4513, acN: 0x3b82f6, pe: 0x16a34a, bn: 0x7c4a1e, bu: 0x2563eb, bk: 0x111111, pwr: 0x374151 };
  const ROLE_TXT = { p24: 'أحمر +24V', m0: 'أزرق 0V', in: 'بنفسجي (إشارة دخل)', out: 'برتقالي (إشارة خرج)', acL: 'بني L', acN: 'أزرق N', pe: 'أخضر/أصفر PE', bn: 'بني BN', bu: 'أزرق BU', bk: 'أسود BK', pwr: 'كابل قدرة' };

  function buildScene() {
    K.clear();
    const M = K.M, std = K.std, v = { term: {}, leds: { in: [], out: [] }, dev: {}, click: [], wires: [] };
    const T = (obj, name, x, y, z) => (v.term[obj + ':' + name] = new THREE.Vector3(x, y, z));
    // mounting plate, DIN rail, ducts (open, with a see-through cover so the wires stay visible)
    K.add(K.box(4.2, 3.2, 0.06, std(0xc9ced6, { metalness: 0.3, roughness: 0.6 })), 0, 1.6, -0.03);
    K.add(K.box(4.0, 0.07, 0.03, M.alu), 0, RAILY, 0.015);
    const duct = (w, h, x, y) => { K.add(K.box(w, h, 0.18, std(0x9aa1aa, { roughness: 0.8 })), x, y, 0.09).material.transparent = false; K.add(K.box(w, h, 0.005, std(0xb6bcc4, { transparent: true, opacity: 0.25 })), x, y, 0.185); };
    duct(3.9, 0.16, -0.05, TOPY); duct(3.9, 0.16, -0.05, BOTY); duct(0.16, TOPY - BOTY + 0.16, SIDEX, (TOPY + BOTY) / 2);
    K.add(K.box(3.9, 0.05, 0.03, M.alu), -0.05, IN_Y - 0.17, 0.015); K.add(K.box(3.9, 0.05, 0.03, M.alu), -0.05, OUT_Y - 0.15, 0.015);
    K.add(K.sign('المداخل', 0.45, 0.1, '#c9ced6', '#301A4B'), -1.95 + 0.25, IN_Y + 0.25, 0.01);
    K.add(K.sign('المخارج', 0.45, 0.1, '#c9ced6', '#301A4B'), -1.95 + 0.25, OUT_Y + 0.27, 0.01);

    // incoming 230 V terminal block X0
    const X0X = -1.85;
    [['L', 0x8b4513], ['N', 0x2563eb], ['⏚', 0x16a34a]].forEach(([n, c], i) => {
      const x = X0X + (i - 1) * 0.07;
      K.add(K.box(0.06, 0.4, 0.22, std(c)), x, RAILY, 0.11); K.add(K.cyl(0.015, 0.02, M.steel), x, RAILY + 0.15, 0.225).rotation.x = Math.PI / 2;
      K.add(K.sign(n, 0.06, 0.04, '#ffffff', '#111'), x, RAILY + 0.07, 0.221); T('x0', n, x, RAILY + 0.15, 0.24);
    });
    K.add(K.cyl(0.03, 0.6, std(0x374151)), X0X, 3.2, 0.12);

    // PSU for 24 V DC CPUs
    const PLCX = -0.45;
    if (B.power === 'dc') {
      const px = -1.35, ph = 0.7;
      K.add(K.box(0.42, ph, 0.45, std(0x9ca3af, { metalness: 0.5, roughness: 0.4 })), px, RAILY, 0.225);
      K.add(K.sign('PSU 24V DC', 0.36, 0.08, '#9ca3af', '#111827'), px, RAILY - 0.05, 0.452);
      ['L', 'N', '⏚', '+V', '−V'].forEach((n, i) => {
        const x = px - 0.16 + i * 0.08;
        K.add(K.cyl(0.013, 0.02, M.steel), x, RAILY + ph / 2 - 0.06, 0.46).rotation.x = Math.PI / 2;
        K.add(K.sign(n, 0.07, 0.035, '#374151', '#fff'), x, RAILY + ph / 2 - 0.115, 0.452); T('psu', n, x, RAILY + ph / 2 - 0.06, 0.47);
      });
      v.psuLed = K.lamp(0x22c55e, 0.015); v.psuLed.g.rotation.x = Math.PI / 2; K.add(v.psuLed.g, px + 0.15, RAILY - 0.15, 0.455); v.psuLed.set(true);
    }

    // the PLC
    const [w, h, d] = B.size, top = RAILY + h / 2, bot = RAILY - h / 2;
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    K.add(K.box(w, h, d, std(B.body, { roughness: 0.55 })), PLCX, RAILY, d / 2);
    K.add(K.box(w * 0.94, h * 0.42, 0.012, std(B.front, { roughness: 0.5 })), PLCX, RAILY, d + 0.006);
    K.add(K.box(0.04, h * 0.42, 0.014, std(B.accent)), PLCX - w / 2 + 0.05, RAILY, d + 0.008);
    K.add(K.sign(B.short, w * 0.45, 0.07, hex(B.front), B.text), PLCX + 0.08, RAILY + 0.09, d + 0.014);
    K.add(K.sign(B.model, w * 0.8, 0.045, hex(B.front), B.text), PLCX + 0.04, RAILY - 0.03, d + 0.014);
    K.add(K.box(0.12, 0.09, 0.02, std(0x111111)), PLCX + w / 2 - 0.14, RAILY - 0.1, d + 0.012); // Ethernet / programming port
    v.status = B.details.map((n, i) => {
      const l = K.lamp(i === 0 ? 0x22c55e : i === 1 ? 0xef4444 : 0xf59e0b, 0.011); l.g.rotation.x = Math.PI / 2;
      K.add(l.g, PLCX - w / 2 + 0.11, RAILY + 0.1 - i * 0.06, d + 0.014);
      K.add(K.sign(n, 0.13, 0.03, hex(B.front), B.text), PLCX - w / 2 + 0.2, RAILY + 0.1 - i * 0.06, d + 0.014);
      return l;
    });
    const band = (names, y, isTop) => {
      K.add(K.box(w, 0.15, 0.05, std(B.cover, { roughness: 0.7 })), PLCX, y, d + 0.02);
      names.forEach((n, i) => {
        const x = PLCX - w / 2 + (i + 0.5) * (w / names.length);
        K.add(K.cyl(0.011, 0.02, M.steel), x, y + (isTop ? 0.03 : -0.03), d + 0.05).rotation.x = Math.PI / 2;
        K.add(K.sign(n, (w / names.length) * 0.95, 0.032, hex(B.cover), '#ffffff'), x, y + (isTop ? -0.035 : 0.035), d + 0.046);
        T('plc', n, x, y + (isTop ? 0.03 : -0.03), d + 0.06);
      });
    };
    band(B.top, top - 0.075, true); band(B.bottom, bot + 0.075, false);
    const ledRow = (n, y, list, termOf, names) => { for (let i = 0; i < n; i++) { const x = v.term['plc:' + termOf(i)].x, l = K.lamp(0x22c55e, 0.009); l.g.rotation.x = Math.PI / 2; K.add(l.g, x, y, d + 0.014); list.push(l); } };
    ledRow(8, top - 0.19, v.leds.in, B.inTerm); ledRow(6, bot + 0.19, v.leds.out, B.outTerm);

    // contactors on the rail (+ their motors on the floor), field devices on the lower rails
    let kx = 0.45;
    OUT.forEach(a => {
      if (!io[a] || io[a][0] !== 'contactor') return;
      const x = kx; kx += 0.3;
      K.add(K.box(0.22, 0.4, 0.3, std(0xd1d5db)), x, RAILY, 0.15);
      const ind = K.add(K.box(0.1, 0.06, 0.01, std(0x6b7280)), x, RAILY, 0.305);
      K.add(K.sign(a.replace('Q0.', 'K'), 0.12, 0.04, '#d1d5db', '#111'), x, RAILY + 0.09, 0.302);
      ['A1', 'A2'].forEach((n, i) => { K.add(K.cyl(0.011, 0.02, M.steel), x - 0.05 + i * 0.1, RAILY + 0.17, 0.31).rotation.x = Math.PI / 2; K.add(K.sign(n + (i ? ' −' : ' +'), 0.08, 0.035, '#ffffff', i ? '#1d4ed8' : '#d62828'), x - 0.05 + i * 0.1, RAILY + 0.135, 0.312); T('k:' + a, n, x - 0.05 + i * 0.1, RAILY + 0.17, 0.32); });
      T('k:' + a, 'P', x, RAILY - 0.2, 0.15);
      const mx = SIDEX + 0.55 + (Object.keys(v.dev).filter(k => v.dev[k].motor).length) * 0.7;
      const mot = new THREE.Group();
      const body = K.at(K.cyl(0.2, 0.45, std(0x1f5fa8)), 0, 0.25, 0); body.rotation.x = Math.PI / 2; mot.add(body, K.at(K.box(0.4, 0.05, 0.5, M.dark), 0, 0.025, 0));
      const fan = K.at(new THREE.Group(), 0, 0.25, 0.25); fan.add(K.box(0.03, 0.3, 0.02, M.alu), K.box(0.3, 0.03, 0.02, M.alu)); mot.add(fan);
      K.add(mot, mx, 0, 1.0); T('m:' + a, 'P', mx, 0.45, 0.85);
      v.dev[a] = { motor: true, set: on => { ind.material.color.setHex(on ? 0x16a34a : 0x6b7280); if (on) fan.rotation.z += 0.3; } };
    });

    IN.forEach((a, i) => { if (io[a]) buildInput(a, FX0 + i * FDX, IN_Y); });
    OUT.forEach((a, i) => { if (io[a] && io[a][0] !== 'contactor') buildOutput(a, FX0 + i * FDX + FDX / 2, OUT_Y); });

    function buildInput(a, x, y) {
      const t = io[a][0], d0 = DEV.in[t], g = new THREE.Group(); g.position.set(x, y, 0); K.root.add(g);
      let set;
      if (t === 'pbNO' || t === 'pbNC' || t === 'sel') {
        g.add(K.at(K.box(0.22, 0.22, 0.18, std(0xfacc15)), 0, 0, 0.09));
        const cap = K.at(t === 'sel' ? K.box(0.03, 0.1, 0.04, std(0x111111)) : K.cyl(0.055, 0.04, std(t === 'pbNO' ? 0x16a34a : 0xdc2626)), 0, 0, 0.2);
        if (t !== 'sel') cap.rotation.x = Math.PI / 2;
        g.add(K.at(K.cyl(0.07, 0.02, M.steel), 0, 0, 0.185)); g.children[1].rotation.x = Math.PI / 2; g.add(cap);
        cap.userData.addr = a; v.click.push(cap);
        set = on => { if (t === 'sel') cap.rotation.z = on ? -0.7 : 0.7; else cap.position.z = on ? 0.19 : 0.2; };
      } else if (t === 'limit') {
        g.add(K.at(K.box(0.14, 0.2, 0.12, std(0x9ca3af)), 0, 0, 0.06));
        const arm = new THREE.Group(); arm.position.set(0, 0.1, 0.12); arm.add(K.at(K.box(0.02, 0.14, 0.02, M.steel), 0, 0.07, 0), K.at(K.cyl(0.03, 0.03, std(0x111111)), 0, 0.15, 0));
        g.add(arm); arm.children[1].rotation.z = Math.PI / 2; arm.userData.addr = a; arm.children.forEach(c => (c.userData.addr = a)); v.click.push(...arm.children);
        set = on => (arm.rotation.z = on ? -0.6 : 0);
      } else if (t === 'prox' || t === 'photo') {
        g.add(K.at(K.box(0.16, 0.06, 0.12, M.steel), 0, -0.06, 0.06));
        const body = t === 'prox' ? K.at(K.cyl(0.035, 0.22, std(0x9aa3ad, { metalness: 0.8 })), 0, 0, 0.12) : K.at(K.box(0.09, 0.11, 0.1, std(0xf59e0b)), 0, 0, 0.12);
        if (t === 'prox') body.rotation.x = Math.PI / 2;
        const led = K.lamp(0xf59e0b, 0.012); led.g.rotation.x = Math.PI / 2; g.add(body, K.at(led.g, 0, 0.05, 0.12));
        const target = K.at(K.box(0.12, 0.12, 0.04, std(t === 'prox' ? 0x6b7280 : 0xb8874f)), 0, 0, 0.5);
        g.add(target); [body, target].forEach(o => { o.userData.addr = a; v.click.push(o); });
        set = on => { led.set(on); target.position.z = on ? 0.32 : 0.62; target.visible = t === 'prox' || on; };
      } else { // float
        g.add(K.at(K.box(0.18, 0.24, 0.16, std(0x93c5fd, { transparent: true, opacity: 0.4 })), 0, 0, 0.1));
        const ball = K.at(K.sph(0.04, std(0xf97316)), 0, -0.06, 0.1); g.add(ball); ball.userData.addr = a; v.click.push(ball);
        set = on => (ball.position.y = on ? 0.07 : -0.06);
      }
      g.add(K.at(K.sign(baddr(a) + ' ' + label(a), 0.42, 0.06, '#ffffff', '#301A4B'), 0, -0.17, 0.02));
      d0.terms.forEach((n, j) => { const tx = (j - (d0.terms.length - 1) / 2) * 0.06; g.add(K.at(K.cyl(0.01, 0.02, M.steel), tx, 0.13, 0.1)); g.add(K.at(K.sign(n, 0.055, 0.03, '#ffffff', '#111'), tx, 0.17, 0.1)); T('d:' + a, n, x + tx, y + 0.14, 0.1); });
      v.dev[a] = { set };
    }
    function buildOutput(a, x, y) {
      const t = io[a][0], d0 = DEV.out[t], g = new THREE.Group(); g.position.set(x, y, 0); K.root.add(g);
      let set;
      if (t.startsWith('lamp')) {
        const c = { lampG: 0x22c55e, lampR: 0xef4444, lampY: 0xf59e0b }[t];
        g.add(K.at(K.box(0.2, 0.2, 0.15, std(0x374151)), 0, 0, 0.075));
        const l = K.lamp(c, 0.055); l.g.rotation.x = Math.PI / 2; g.add(K.at(l.g, 0, 0, 0.17)); set = on => l.set(on);
      } else if (t === 'valve') {
        g.add(K.at(K.box(0.24, 0.1, 0.14, std(0x1f5fa8)), 0, -0.05, 0.07));
        g.add(K.at(K.cyl(0.04, 0.12, std(0x111111)), 0.05, 0.05, 0.07));
        const l = K.lamp(0xef4444, 0.012); l.g.rotation.x = Math.PI / 2; g.add(K.at(l.g, 0.05, 0.05, 0.12)); set = on => l.set(on);
      } else {
        const m = std(0x111111, { emissive: 0xf59e0b, emissiveIntensity: 0 }); g.add(K.at(K.cyl(0.08, 0.1, m), 0, 0, 0.06)); g.children[0].rotation.x = Math.PI / 2;
        set = on => (m.emissiveIntensity = on && Math.floor(performance.now() / 250) % 2 ? 0.8 : 0);
      }
      g.add(K.at(K.sign(baddr(a) + ' ' + label(a), 0.42, 0.06, '#ffffff', '#301A4B'), 0, -0.15, 0.02));
      d0.terms.forEach((n, j) => { const tx = (j - 0.5) * 0.07; g.add(K.at(K.cyl(0.01, 0.02, M.steel), tx, 0.11, 0.08)); g.add(K.at(K.sign(/^[+−]$/.test(n) ? n : n + (j ? ' −' : ' +'), 0.065, 0.03, '#ffffff', j ? '#1d4ed8' : '#d62828'), tx, 0.15, 0.08)); T('d:' + a, n, x + tx, y + 0.12, 0.08); });
      v.dev[a] = { set };
    }

    buildWires(v);
    return v;
  }

  /* ---------- wiring: who connects to whom, then neat ducted routes ---------- */
  function wireList() {
    const W = [], add = (a, b, role) => W.push({ a, b, role });
    const src24 = B.power === 'dc' ? 'psu:+V' : 'plc:' + B.svc[0], src0 = B.power === 'dc' ? 'psu:−V' : 'plc:' + B.svc[1];
    const feed = B.power === 'dc' ? 'psu' : 'plc';
    add('x0:L', feed + ':' + (B.power === 'dc' ? 'L' : B.supply[0]), 'acL');
    add('x0:N', feed + ':' + (B.power === 'dc' ? 'N' : B.supply[1]), 'acN');
    add('x0:⏚', feed + ':⏚', 'pe');
    if (B.power === 'dc') { add('psu:+V', 'plc:' + B.supply[0], 'p24'); add('psu:−V', 'plc:' + B.supply[1], 'm0'); add('psu:⏚', 'plc:⏚', 'pe'); }
    add(src0, 'plc:' + B.inCom, 'm0'); // PNP inputs: the input common goes to 0 V

    const ins = IN.filter(a => io[a]), outs = OUT.filter(a => io[a]);
    // +24 V looped along the input devices, 0 V looped along the sensors
    let prev = src24;
    ins.forEach(a => { const t = DEV.in[io[a][0]]; add(prev, 'd:' + a + ':' + t.terms[0], prev === src24 ? 'p24' : 'p24'); prev = 'd:' + a + ':' + t.terms[0]; });
    prev = src0;
    ins.filter(a => DEV.in[io[a][0]].three).forEach(a => { add(prev, 'd:' + a + ':BU', 'm0'); prev = 'd:' + a + ':BU'; });
    ins.forEach(a => { const t = DEV.in[io[a][0]]; add('d:' + a + ':' + t.terms[t.three ? 2 : 1], 'plc:' + B.inTerm(IN.indexOf(a)), 'in'); });

    // relay commons fed from +24 V (jumpered when both groups are used), outputs to their devices, 0 V back
    const coms = [...new Set(outs.map(a => B.outCom(OUT.indexOf(a))))];
    coms.forEach((c, i) => add(i ? 'plc:' + coms[i - 1] : src24, 'plc:' + c, 'p24'));
    outs.forEach(a => {
      const k = io[a][0] === 'contactor' ? 'k:' + a : 'd:' + a, t = DEV.out[io[a][0]];
      add('plc:' + B.outTerm(OUT.indexOf(a)), k + ':' + t.terms[0], 'out');
    });
    prev = src0;
    outs.forEach(a => { const k = io[a][0] === 'contactor' ? 'k:' + a : 'd:' + a, t = DEV.out[io[a][0]]; add(prev, k + ':' + t.terms[1], 'm0'); prev = k + ':' + t.terms[1]; });
    outs.filter(a => io[a][0] === 'contactor').forEach(a => add('k:' + a + ':P', 'm:' + a + ':P', 'pwr'));
    // sensor cables use the IEC core colours
    W.forEach(w => [w.a, w.b].forEach(e => { const m = /:(BN|BU|BK)$/.exec(e); if (m) w.role = { BN: 'bn', BU: 'bu', BK: 'bk' }[m[1]]; }));
    return W;
  }

  const roleMat = {};
  function buildWires(v) {
    for (const k in roleMat) delete roleMat[k]; // previous materials were disposed by K.clear()
    const W = wireList();
    let lane = 0;
    const kind = e => (/^d:/.test(e) ? (IN.includes(e.split(':')[1]) ? 'fin' : 'fout') : /^m:/.test(e) ? 'motor' : (/^k:.*:P$/.test(e) || B.bottom.includes(e.slice(4)) && e.startsWith('plc:')) ? 'bot' : 'top');
    W.forEach((w, i) => {
      w.n = i + 1;
      const p = v.term[w.a], q = v.term[w.b];
      if (!p || !q) return;
      const L = lane++, z = 0.04 + (L % 8) * 0.016, dy = ((L % 3) - 1) * 0.03;
      const ka = kind(w.a), kb = kind(w.b), pts = [p.clone()];
      const via = (x, y) => pts.push(new THREE.Vector3(x, y, z));
      // leave the terminal straight out (up for top rows / field devices, down for bottom rows)
      const exit = (pt, k) => (k === 'bot' ? pt.y - 0.08 : pt.y + 0.08);
      const rowY = k => (k === 'fin' ? IN_Y + 0.27 : OUT_Y + 0.28);
      const fx = (pt, k) => pt.x + (k === 'fout' ? 0.03 : 0);
      if (w.role === 'pwr') { // contactor -> motor, down the side duct and along the floor
        pts.push(new THREE.Vector3(p.x, BOTY + dy, z)); via(SIDEX + (L % 4) * 0.025, BOTY + dy); via(SIDEX + (L % 4) * 0.025, 0.05); pts.push(new THREE.Vector3(SIDEX + 0.1, 0.05, q.z), new THREE.Vector3(q.x, 0.05, q.z), q.clone());
      } else if ((ka === 'fin' || ka === 'fout') && ka === kb) { // jumper between neighbouring field devices, through their row duct
        pts.push(new THREE.Vector3(p.x, exit(p), p.z)); via(p.x, rowY(ka) + dy); via(q.x, rowY(ka) + dy); pts.push(new THREE.Vector3(q.x, exit(q), q.z), q.clone());
      } else {
        // panel end -> bottom duct (top-row terminals go up, along the top duct and down the side duct)
        const panelToBottom = (pt, k) => {
          const out = [new THREE.Vector3(pt.x, exit(pt, k), pt.z)];
          if (k === 'top') out.push(new THREE.Vector3(pt.x, TOPY + dy, z), new THREE.Vector3(SIDEX - 0.05 + (L % 4) * 0.025, TOPY + dy, z), new THREE.Vector3(SIDEX - 0.05 + (L % 4) * 0.025, BOTY + dy, z));
          else out.push(new THREE.Vector3(pt.x, BOTY + dy, z));
          return out;
        };
        const aField = ka === 'fin' || ka === 'fout', bField = kb === 'fin' || kb === 'fout';
        if (!aField && !bField) {
          if (ka === 'top' && kb === 'top') { pts.push(new THREE.Vector3(p.x, exit(p, ka), p.z)); via(p.x, TOPY + dy); via(q.x, TOPY + dy); pts.push(new THREE.Vector3(q.x, exit(q, kb), q.z), q.clone()); }
          else if (ka === 'bot' && kb === 'bot') { pts.push(new THREE.Vector3(p.x, exit(p, ka), p.z)); via(p.x, BOTY + dy); via(q.x, BOTY + dy); pts.push(new THREE.Vector3(q.x, exit(q, kb), q.z), q.clone()); }
          else { const A = panelToBottom(p, ka), Bp = panelToBottom(q, kb).reverse(); pts.push(...A, new THREE.Vector3(Bp[0].x, BOTY + dy, z), ...Bp, q.clone()); }
        } else {
          const [P1, K1, P2, K2, flip] = aField ? [q, kb, p, ka, true] : [p, ka, q, kb, false];
          const seg = [P1.clone(), ...panelToBottom(P1, K1), new THREE.Vector3(fx(P2, K2), BOTY + dy, z), new THREE.Vector3(fx(P2, K2), rowY(K2) + dy, z), new THREE.Vector3(P2.x, exit(P2, K2), P2.z), P2.clone()];
          pts.length = 0; pts.push(...(flip ? seg.reverse() : seg));
        }
      }
      // tube along straight segments
      const clean = pts.filter((pt, j) => !j || pt.distanceTo(pts[j - 1]) > 1e-4);
      const path = new THREE.CurvePath();
      for (let j = 1; j < clean.length; j++) path.add(new THREE.LineCurve3(clean[j - 1], clean[j]));
      const mat = w.role === 'in' || w.role === 'out' ? K.std(ROLE[w.role], { emissive: ROLE[w.role], emissiveIntensity: 0 }) : (roleMat[w.role] ||= K.std(ROLE[w.role], { roughness: 0.6 }));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(8, clean.length * 6), w.role === 'pwr' ? 0.02 : 0.009, 6, false), mat);
      tube.castShadow = true; K.root.add(tube);
      v.wires.push({ w, mat, tube });
      // wire number sleeves near both ends
      [clean[1] || q, clean[clean.length - 2] || p].forEach(pt => { const s = K.sign(String(w.n), 0.05, 0.028, '#ffffff', '#111'); s.position.set(pt.x, pt.y, pt.z + 0.015); K.root.add(s); });
    });
    $('#wireList').innerHTML = W.map(w => `<tr><td>${w.n}</td><td>${esc(nice(w.a))}</td><td>${esc(nice(w.b))}</td><td><span class="swatch" style="background:#${ROLE[w.role].toString(16).padStart(6, '0')}"></span>${ROLE_TXT[w.role]}</td></tr>`).join('');
  }
  const nice = e => {
    const [o, a, t] = e.split(':');
    if (o === 'plc') return `${B.short} ${a}`;
    if (o === 'psu') return `مزوّد 24V ${a}`;
    if (o === 'x0') return `تغذية X0 ${a}`;
    if (o === 'k') return `${a.replace('Q0.', 'K')} ${t}`;
    if (o === 'm') return `محرك ${a.replace('Q0.', 'M')}`;
    return `${label(a)} (${baddr(a)}) ${t}`;
  };

  // click devices in 3D
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pressed = null;
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, K.camera);
    const hit = view && ray.intersectObjects(view.click, false)[0];
    if (!hit) return;
    const a = hit.object.userData.addr, d0 = DEV.in[io[a][0]];
    infoAddr = a; renderInfo();
    if (d0.toggle) act(a, !(devState[a] || {}).active); else { act(a, true); pressed = a; }
    $$(`#ops [data-addr="${a}"]`).forEach(b => b.classList.toggle('on', devState[a].active));
  });
  addEventListener('pointerup', () => { if (pressed) { act(pressed, false); $$(`#ops [data-addr="${pressed}"]`).forEach(b => b.classList.remove('on')); pressed = null; } });

  function rebuildAll() {
    $$('#brands button').forEach(b => b.classList.toggle('on', b.dataset.k === brandKey));
    $('#model').textContent = `${B.brand} ${B.model} · ${B.power === 'dc' ? 'تغذية 24V DC من مزوّد خارجي' : 'تغذية 230V AC، والـ 24V للحساسات من مخرج الخدمة في الـ PLC'}`;
    renderTable(); renderInfo(); renderOps(); makeEditor();
    view = buildScene();
    K.view([0.4, 1.75, 3.7], [-0.15, 1.5, 0]);
  }
  rebuildAll();

  let tx = 0;
  loop(dt => {
    for (const a of IN) {
      if (!io[a]) { mem.bits[a] = false; continue; }
      const on = !!(devState[a] || {}).active;
      mem.bits[a] = DEV.in[io[a][0]].nc ? !on : on;
    }
    if (running) editor.live(mem, Ladder.scan(editor.program, mem, dt)); else OUT.forEach(a => (mem.bits[a] = false));
    if (window.SFX) SFX.outputs('pw', OUT.filter(a => io[a]).map(a => ({ addr: a, label: label(a), on: mem.bits[a], kind: { contactor: 'motor', valve: 'air', buzzer: 'buzzer' }[io[a][0]] || 'lamp' })));
    if (!view) return;
    IN.forEach((a, i) => view.leds.in[i].set(!!mem.bits[a] && !!io[a]));
    OUT.forEach((a, i) => view.leds.out[i].set(!!mem.bits[a]));
    view.status[0].set(running);
    for (const a in view.dev) view.dev[a].set(IN.includes(a) ? !!(devState[a] || {}).active : !!mem.bits[a]);
    for (const { w, mat } of view.wires) if (w.role === 'in' || w.role === 'out') {
      const a = w.role === 'in' ? (w.a.startsWith('d:') ? w.a : w.b).split(':')[1] : (w.b.startsWith('plc:') ? w.a : w.b).split(':')[1];
      mat.emissiveIntensity = mem.bits[a] ? 0.9 : 0;
    }
    $$('#ioTable [data-io]').forEach(l => l.classList.toggle('on', !!mem.bits[l.dataset.io]));
    if ((tx += dt) > 0.5) { tx = 0; translate(); }
    K.render();
  });
})();
