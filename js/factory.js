/* 3D factory designer: place realistic parts, wire them to PLC addresses, and run a Ladder program on them. */
(() => {
  if (!window.THREE || !THREE.OrbitControls) {
    $('#view3d').insertAdjacentHTML('beforeend', '<div class="fx-hint show">تعذّر تحميل مكتبة three.js من المجلد vendor/three — تأكد أن المجلد موجود بجانب الصفحة.</div>');
    return;
  }
  const { NO, NC, rung: R } = Ladder;
  const BELT = 0.8, SNAP = 0.5;
  const ADDR_I = Array.from({ length: 16 }, (_, i) => `I${i >> 3}.${i & 7}`);
  const ADDR_Q = Array.from({ length: 16 }, (_, i) => `Q${i >> 3}.${i & 7}`);
  const MEM = Array.from({ length: 8 }, (_, i) => 'M0.' + i);
  const TIM = Array.from({ length: 8 }, (_, i) => 'T' + (i + 1));
  const CNT = ['C1', 'C2', 'C3', 'C4'];
  const PANEL = [['I0.0', 'تشغيل', 'green'], ['I0.1', 'إيقاف', 'red'], ['I0.2', 'Reset', '']];

  const TYPES = {
    conveyor: { name: 'سير ناقل', icon: '▬', props: { len: 6, motor: 'Q0.0', speed: 1 } },
    emitter: { name: 'مولّد عبوات', icon: '📦', props: { interval: 3, kind: 'mixed', enable: '' }, onBelt: true },
    sensor: { name: 'حساس ضوئي', icon: '◉', props: { out: 'I0.3', h: 0.25 }, onBelt: true },
    pusher: { name: 'دافع هوائي', icon: '⇥', props: { act: 'Q0.1', lim: 'I0.4', home: '' }, onBelt: true },
    stopper: { name: 'حاجز', icon: '▮', props: { act: 'Q0.5' }, onBelt: true },
    remover: { name: 'صندوق / مُزيل', icon: '🗑', props: {} },
    light: { name: 'برج إشارة', icon: '🚦', props: { red: 'Q0.3', amber: '', green: 'Q0.2' } },
  };
  const PROP_UI = {
    len: ['الطول (م)', 'num', 2, 16, 1], speed: ['السرعة (م/ث)', 'num', 0.2, 3, 0.1], motor: ['المحرك (خرج)', 'q'],
    interval: ['الفاصل (ث)', 'num', 0.5, 20, 0.5], enable: ['تمكين (خرج اختياري)', 'q?'],
    kind: ['نوع العبوات', 'sel', [['mixed', 'مختلط'], ['small', 'قصيرة'], ['tall', 'عالية']]],
    out: ['الحساس (مدخل)', 'i'], h: ['ارتفاع الشعاع', 'sel', [['0.25', 'منخفض: كل العبوات'], ['0.7', 'عالٍ: العالية فقط']]],
    act: ['الملف (خرج)', 'q'], lim: ['حساس الامتداد (مدخل)', 'i?'], home: ['حساس الرجوع (مدخل)', 'i?'],
    red: ['أحمر', 'q?'], amber: ['أصفر', 'q?'], green: ['أخضر', 'q?'],
  };
  const EX_PROG = [
    R([[NO('I0.0'), NO('M0.0')], NC('I0.1')], 'coil', 'M0.0'),
    R([NO('M0.0'), NC('Q0.1')], 'coil', 'Q0.0'),
    R([NO('M0.0'), NO('I0.3')], 'set', 'Q0.1'),
    R([NO('I0.4')], 'reset', 'Q0.1'),
    R([NO('M0.0')], 'coil', 'Q0.2'),
    R([NC('M0.0')], 'coil', 'Q0.3'),
    R([NO('Q0.1')], 'coil', 'Q0.4'),
    R([NO('I0.5')], 'ctu', 'C1', 999),
    R([NO('I0.2')], 'reset', 'C1'),
  ];
  const EX_DESIGN = [
    { type: 'conveyor', x: 0, z: 0, rot: 0, len: 10, motor: 'Q0.0', speed: 1 },
    { type: 'emitter', x: -4.5, z: 0, rot: 0, interval: 3, kind: 'mixed', enable: '' },
    { type: 'sensor', x: 0, z: 0, rot: 0, out: 'I0.3', h: '0.7' },
    { type: 'pusher', x: 0, z: 0, rot: 0, act: 'Q0.1', lim: 'I0.4', home: '' },
    { type: 'sensor', x: 4, z: 0, rot: 0, out: 'I0.5', h: '0.25' },
    { type: 'remover', x: 0, z: 1.5, rot: 0 },
    { type: 'remover', x: 5.6, z: 0, rot: 0 },
    { type: 'light', x: -3, z: -1.5, rot: 0, red: 'Q0.3', amber: 'Q0.4', green: 'Q0.2' },
  ];

  /* ---------- scene ---------- */
  const view = $('#view3d');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.prepend(renderer.domElement);
  const canvas = renderer.domElement;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2332);
  scene.fog = new THREE.Fog(0x1b2332, 35, 80);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(7, 8, 11);
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.target.set(0, 0.8, 0);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minDistance = 3; controls.maxDistance = 50;
  scene.add(new THREE.HemisphereLight(0xdde8ff, 0x3b3328, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(10, 16, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 50 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  new ResizeObserver(() => {
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }).observe(view);

  /* ---------- textures & materials ---------- */
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = (Math.random() * 255) | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
  const concrete = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7d8187'; g.fillRect(0, 0, w, h); noise(g, w, h, 6000, 0.12); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, [40, 40]);
  const beltTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1d1f22'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2d31'; g.fillRect(0, 0, 10, h); noise(g, w, h, 300, 0.08); }, [1, 1]);
  const cardboard = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8874f'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, 0.06);
    g.fillStyle = 'rgba(230,205,150,.85)'; g.fillRect(w * 0.42, 0, w * 0.16, h);
    g.fillStyle = '#f4f1ea'; g.fillRect(24, 150, 80, 56); g.fillStyle = '#333';
    for (let i = 0; i < 4; i++) g.fillRect(32, 160 + i * 11, 40 + (i % 2) * 20, 4);
    g.fillStyle = '#222'; g.font = 'bold 28px sans-serif'; g.fillText('↑↑', 180, 60);
  });
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o });
  const MAT = {
    alu: std(0xc3c9d1, { metalness: 0.75, roughness: 0.32 }),
    steel: std(0x9aa3ad, { metalness: 0.85, roughness: 0.25 }),
    dark: std(0x2d3138, { metalness: 0.4, roughness: 0.6 }),
    motor: std(0x1f5fa8, { metalness: 0.3, roughness: 0.45 }),
    yellow: std(0xf2c200, { roughness: 0.45 }),
    orange: std(0xe0661b, { roughness: 0.45 }),
    bin: std(0x2f4f3a, { roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.18, roughness: 0.1, depthWrite: false }),
    boxS: std(0xffffff, { map: cardboard, roughness: 0.85 }),
    boxT: std(0xd9a36a, { map: cardboard, roughness: 0.85 }),
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), std(0xffffff, { map: concrete, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(60, 120, 0x46505e, 0x46505e);
  grid.material.transparent = true; grid.material.opacity = 0.25; grid.position.y = 0.002; scene.add(grid);

  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, mat) => mesh(new THREE.BoxGeometry(w, h, d), mat);
  const cyl = (r, h, mat, seg = 20) => mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  const at = (o, x, y, z) => (o.position.set(x, y, z), o);

  /* ---------- part models ---------- */
  const BUILD = {
    conveyor(p, g) {
      const L = +p.len;
      const map = beltTex.clone(); map.needsUpdate = true; map.repeat.set(L * 2, 1);
      g.add(at(box(L, 0.04, 0.9, std(0xffffff, { map, roughness: 0.9 })), 0, BELT - 0.02, 0));
      for (const z of [-0.48, 0.48]) g.add(at(box(L + 0.12, 0.16, 0.05, MAT.alu), 0, BELT - 0.05, z));
      for (const x of [-L / 2, L / 2]) { const r = at(cyl(0.055, 0.9, MAT.steel), x, BELT - 0.04, 0); r.rotation.x = Math.PI / 2; g.add(r); }
      const n = Math.max(2, Math.ceil(L / 1.8) + 1);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + 0.25 + (i * (L - 0.5)) / (n - 1);
        for (const z of [-0.42, 0.42]) {
          g.add(at(box(0.06, BELT - 0.12, 0.06, MAT.alu), x, (BELT - 0.12) / 2, z));
          g.add(at(box(0.16, 0.02, 0.16, MAT.dark), x, 0.01, z));
        }
        g.add(at(box(0.04, 0.04, 0.84, MAT.alu), x, 0.25, 0));
      }
      const mo = at(cyl(0.11, 0.32, MAT.motor), L / 2 - 0.25, BELT - 0.14, 0.7); mo.rotation.x = Math.PI / 2; g.add(mo);
      g.add(at(box(0.22, 0.22, 0.16, MAT.motor), L / 2 - 0.25, BELT - 0.14, 0.5));
      p._v = { belt: map };
    },
    emitter(p, g) {
      for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) g.add(at(box(0.04, 1.3, 0.04, MAT.alu), x, BELT + 0.65, z));
      g.add(at(mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), MAT.glass), 0, BELT + 1.0, 0));
      g.add(at(box(0.95, 0.12, 0.95, MAT.yellow), 0, BELT + 1.36, 0));
    },
    remover(p, g) {
      g.add(at(box(1.2, 0.05, 1.2, MAT.dark), 0, 0.025, 0));
      for (const s of [-1, 1]) {
        g.add(at(box(1.2, 0.6, 0.05, MAT.bin), 0, 0.3, s * 0.6));
        g.add(at(box(0.05, 0.6, 1.2, MAT.bin), s * 0.6, 0.3, 0));
        g.add(at(box(1.26, 0.04, 0.08, MAT.yellow), 0, 0.62, s * 0.6));
        g.add(at(box(0.08, 0.04, 1.26, MAT.yellow), s * 0.6, 0.62, 0));
      }
    },
    sensor(p, g) {
      const y = BELT + +p.h;
      g.add(at(cyl(0.02, y + 0.05, MAT.steel), 0, (y + 0.05) / 2, -0.62));
      g.add(at(cyl(0.02, y + 0.05, MAT.steel), 0, (y + 0.05) / 2, 0.62));
      g.add(at(box(0.07, 0.1, 0.08, MAT.yellow), 0, y, -0.56));
      g.add(at(box(0.07, 0.07, 0.015, std(0xc81e1e, { roughness: 0.3 })), 0, y, 0.55));
      const led = at(mesh(new THREE.SphereGeometry(0.018, 10, 8), std(0x331100, { emissive: 0xff7a00, emissiveIntensity: 0 })), 0, y + 0.06, -0.56);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.35, depthWrite: false });
      const beam = at(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1.1, 6), beamMat), 0, y, 0);
      beam.rotation.x = Math.PI / 2;
      g.add(led, beam);
      p._v = { beam: beamMat, led: led.material };
    },
    pusher(p, g) {
      const y = BELT + 0.17;
      const body = at(cyl(0.075, 0.55, MAT.alu), 0, y, -1.02); body.rotation.x = Math.PI / 2; g.add(body);
      g.add(at(box(0.18, 0.18, 0.05, MAT.dark), 0, y, -1.3), at(box(0.18, 0.18, 0.05, MAT.dark), 0, y, -0.74));
      g.add(at(box(0.08, 0.06, 0.14, MAT.motor), 0, y + 0.1, -1.1));
      g.add(at(box(0.1, y - 0.09, 0.1, MAT.dark), 0, (y - 0.09) / 2, -1.02), at(box(0.32, 0.02, 0.32, MAT.dark), 0, 0.01, -1.02));
      const rod = cyl(0.02, 1, MAT.steel); rod.rotation.x = Math.PI / 2;
      const plate = box(0.7, 0.28, 0.04, MAT.orange);
      g.add(rod, plate);
      p._v = { rod, plate, y };
    },
    stopper(p, g) {
      g.add(at(box(0.14, 0.3, 0.14, MAT.dark), 0, BELT - 0.45, 0));
      const blade = at(box(0.04, 0.25, 0.84, MAT.yellow), 0, BELT - 0.15, 0);
      g.add(blade); p._v = { blade };
    },
    light(p, g) {
      g.add(at(cyl(0.14, 0.04, MAT.dark), 0, 0.02, 0), at(cyl(0.025, 1.6, MAT.alu), 0, 0.8, 0));
      const mats = {};
      [['green', 0x22c55e, 1.68], ['amber', 0xf59e0b, 1.83], ['red', 0xef4444, 1.98]].forEach(([k, c, y]) => {
        mats[k] = std(c, { emissive: c, emissiveIntensity: 0.05, transparent: true, opacity: 0.88, roughness: 0.3 });
        g.add(at(cyl(0.07, 0.14, mats[k]), 0, y, 0));
      });
      g.add(at(cyl(0.07, 0.03, MAT.dark), 0, 2.07, 0));
      p._v = { mats };
    },
  };

  /* ---------- geometry helpers ---------- */
  const ang = p => (p.rot * Math.PI) / 2;
  function toLocal(p, wx, wz) { const c = Math.cos(ang(p)), s = Math.sin(ang(p)), dx = wx - p.x, dz = wz - p.z; return [dx * c - dz * s, dx * s + dz * c]; }
  function toWorld(p, lx, lz) { const c = Math.cos(ang(p)), s = Math.sin(ang(p)); return [p.x + lx * c + lz * s, p.z - lx * s + lz * c]; }
  const onConveyor = (c, wx, wz, m = 0.5) => { const [lx, lz] = toLocal(c, wx, wz); return Math.abs(lx) <= c.len / 2 && Math.abs(lz) <= m; };

  /* ---------- state ---------- */
  let parts = [], nextId = 1, selected = null, tool = null, toolRot = 0, running = false, helper = null;
  let mem = { bits: {}, timers: {} }, boxes = [], editor = null, labelsKey = '', ioLeds = [];
  const strip = p => Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('_')));
  const q = a => !!(a && mem.bits[a]);

  function build(p) {
    const g = new THREE.Group();
    BUILD[p.type](p, g);
    g.userData.id = p.id;
    p._g = g; place(p); scene.add(g);
  }
  function place(p) { p._g.position.set(p.x, 0, p.z); p._g.rotation.y = ang(p); helper && helper.update(); }
  function rebuild(p) { scene.remove(p._g); disposeGroup(p._g); build(p); if (selected === p) select(p); }
  function addPart(p) { p.id = nextId++; parts.push(p); build(p); return p; }
  function removePart(p) { scene.remove(p._g); disposeGroup(p._g); parts = parts.filter(x => x !== p); if (selected === p) select(null); }
  // Untrusted input (imported file / localStorage): known types, clamped numbers, listed options and PLC addresses only.
  function cleanPart(d) {
    if (!d || !Object.prototype.hasOwnProperty.call(TYPES, d.type)) return null;
    const p = { type: d.type, x: clamp(+d.x || 0, -40, 40), z: clamp(+d.z || 0, -40, 40), rot: [0, 1, 2, 3].includes(d.rot) ? d.rot : 0 };
    for (const [k, def] of Object.entries(TYPES[d.type].props)) {
      const ui = PROP_UI[k], v = d[k];
      if (ui[1] === 'num') p[k] = clamp(v !== null && v !== '' && Number.isFinite(+v) ? +v : def, ui[2], ui[3]);
      else if (ui[1] === 'sel') p[k] = ui[2].some(([o]) => o === String(v)) ? String(v) : String(def);
      else p[k] = (v === '' && ui[1].endsWith('?')) || (ui[1][0] === 'i' ? ADDR_I : ADDR_Q).includes(v) ? v : def;
    }
    return p;
  }
  function disposeGroup(g) {
    const shared = new Set(Object.values(MAT));
    g.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); if (!shared.has(o.material)) { if (o.material.map && o.material.map !== cardboard) o.material.map.dispose(); o.material.dispose(); } });
  }
  function loadDesign(list) {
    parts.forEach(p => { scene.remove(p._g); disposeGroup(p._g); }); parts = []; nextId = 1; select(null);
    (Array.isArray(list) ? list : []).forEach(d => { const p = cleanPart(d); if (p) addPart(p); });
    save();
  }
  function save() { localStorage.setItem('factory-design', JSON.stringify(parts.map(strip))); refreshLabels(); }

  /* ---------- UI: palette, properties, panel ---------- */
  const hintEl = $('#hint');
  let hintT;
  const hint = m => { hintEl.textContent = m; hintEl.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => hintEl.classList.remove('show'), 2500); };

  $('#palette').innerHTML = '<h3>القطع</h3>' + Object.entries(TYPES).map(([k, t]) => `<button data-tool="${k}"><span>${t.icon}</span>${t.name}</button>`).join('');
  $('#palette').onclick = e => { const b = e.target.closest('[data-tool]'); if (b) setTool(tool === b.dataset.tool ? null : b.dataset.tool); };
  function setTool(t) {
    tool = t; marker.visible = false;
    $$('#palette [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    if (t) { select(null); $('#props').innerHTML = `<b>${TYPES[t].icon} ${TYPES[t].name}</b>` + PartInfo.device(sheetOf(t)); hint(TYPES[t].onBelt ? 'اضغط على سير ناقل لتركيب القطعة عليه' : 'اضغط على الأرضية لوضع القطعة (R للتدوير)'); }
  }

  function select(p) {
    selected = p;
    if (helper) { scene.remove(helper); helper = null; }
    if (p) { helper = new THREE.BoxHelper(p._g, 0xffb703); scene.add(helper); }
    renderProps();
  }
  function addrSelect(k, val, kind) {
    const list = kind[0] === 'i' ? ADDR_I : ADDR_Q;
    return `<select data-p="${k}">${kind.endsWith('?') ? '<option value="">— بدون —</option>' : ''}${list.map(a => `<option ${val === a ? 'selected' : ''}>${a}</option>`).join('')}</select>`;
  }
  const sheetOf = t => 'f' + t[0].toUpperCase() + t.slice(1); // data sheet name in js/parts-info.js
  function renderProps() {
    const el = $('#props'), p = selected;
    if (!p) { el.innerHTML = '<p class="muted" style="margin:0">اختر قطعة من المشهد لعرض خصائصها، أو اختر قطعة من القائمة وضعها بالضغط على الأرضية.</p>'; return; }
    const t = TYPES[p.type];
    el.innerHTML = `<b>${t.icon} ${t.name} #${p.id}</b>` + Object.keys(t.props).map(k => {
      const [lab, kind, a, b, c] = PROP_UI[k];
      const inp = kind === 'num' ? `<input type="number" data-p="${k}" value="${p[k]}" min="${a}" max="${b}" step="${c}">`
        : kind === 'sel' ? `<select data-p="${k}">${a.map(([v, l]) => `<option value="${v}" ${String(p[k]) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`
        : addrSelect(k, p[k], kind);
      return `<label class="prop">${lab} ${inp}</label>`;
    }).join('') + `<div class="row" style="margin-top:8px"><button class="btn sm" data-act="rot">تدوير (R)</button><button class="btn sm danger" data-act="del">حذف</button></div>` + PartInfo.device(sheetOf(p.type));
  }
  $('#props').addEventListener('change', e => {
    const k = e.target.dataset.p; if (!k || !selected || running) return;
    const ui = PROP_UI[k];
    selected[k] = ui[1] === 'num' ? clamp(+e.target.value || ui[2], ui[2], ui[3]) : e.target.value;
    rebuild(selected); save();
  });
  $('#props').addEventListener('click', e => {
    const a = e.target.closest('[data-act]')?.dataset.act; if (!a || !selected) return;
    if (running) return hint('أوقف المحاكاة للتعديل');
    if (a === 'rot') rotateSelected(); else { removePart(selected); save(); }
  });
  function rotateSelected() {
    const p = selected;
    p.rot = (p.rot + (TYPES[p.type].onBelt ? 2 : 1)) % 4;
    place(p); save();
  }

  $('#panel').innerHTML = PANEL.map(([a, l, c]) => `<button class="pb ${c}" data-addr="${a}">${l}<small>${a}</small></button>`).join('');
  $$('#panel [data-addr]').forEach(b => hold(b, v => (mem.bits[b.dataset.addr] = v)));

  function labels() {
    const L = {};
    PANEL.forEach(([a, l]) => (L[a] = 'زر ' + l));
    const col = { red: 'أحمر', amber: 'أصفر', green: 'أخضر' };
    parts.forEach(p => {
      const n = TYPES[p.type].name + ' #' + p.id;
      ['motor', 'out', 'act', 'enable'].forEach(k => p[k] && (L[p[k]] = n));
      if (p.lim) L[p.lim] = n + ' ممدود';
      if (p.home) L[p.home] = n + ' راجع';
      ['red', 'amber', 'green'].forEach(k => p.type === 'light' && p[k] && (L[p[k]] = 'برج ' + col[k]));
    });
    return L;
  }
  function refreshLabels(force) {
    const L = labels(), key = JSON.stringify(L);
    if (!force && key === labelsKey && editor) return;
    labelsKey = key;
    editor = LadderEditor({
      el: $('#editor'), key: 'factory-prog', labels: L, examples: { 'برنامج خط الفرز الجاهز': EX_PROG },
      groups: [['المداخل I', ADDR_I], ['المخارج Q', ADDR_Q], ['ذاكرة M', MEM], ['مؤقتات T', TIM], ['عدادات C', CNT]],
    });
    const used = Object.keys(L).sort();
    $('#io').innerHTML = used.map(a => `<div><span class="led ${a[0] === 'Q' ? 'amber' : ''}" data-io="${a}"></span><code>${a}</code> ${L[a]}</div>`).join('');
    ioLeds = $$('#io [data-io]').map(el => [el, el.dataset.io]);
  }

  /* ---------- pointer editing ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const marker = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.35, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);

  function setRay(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
  function planePoint(y) { const v = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), v) ? v : null; }
  function pickPart() {
    for (const h of ray.intersectObjects(parts.map(p => p._g), true)) {
      let o = h.object; while (o && o.userData.id === undefined) o = o.parent;
      if (o) return parts.find(p => p.id === o.userData.id);
    }
    return null;
  }
  // Where a part of this type would go under the cursor: {x, z, rot?, conveyor?}
  function placeFor(type, self) {
    if (TYPES[type].onBelt) {
      const v = planePoint(BELT); if (!v) return null;
      const c = parts.find(p => p.type === 'conveyor' && p !== self && onConveyor(p, v.x, v.z, 0.7));
      if (!c) return { x: v.x, z: v.z, miss: true };
      const lx = clamp(Math.round(toLocal(c, v.x, v.z)[0] / 0.25) * 0.25, -c.len / 2 + 0.25, c.len / 2 - 0.25);
      const [x, z] = toWorld(c, lx, 0);
      return { x, z, rot: c.rot };
    }
    const v = planePoint(0);
    return v && { x: Math.round(v.x / SNAP) * SNAP, z: Math.round(v.z / SNAP) * SNAP };
  }
  function updateMarker() {
    const pos = placeFor(tool); if (!pos) return;
    const ob = TYPES[tool].onBelt, rot = ob ? pos.rot ?? 0 : toolRot;
    const [w, d] = tool === 'conveyor' ? [TYPES.conveyor.props.len, 1] : tool === 'remover' ? [1.2, 1.2] : ob ? [0.6, 1.2] : [0.5, 0.5];
    marker.scale.set(w, d, 1);
    marker.position.set(pos.x, ob ? BELT + 0.02 : 0.01, pos.z);
    marker.rotation.z = (rot * Math.PI) / 2;
    marker.material.color.set(pos.miss ? 0xef4444 : 0xffb703);
    marker.visible = true;
  }

  let down = null, drag = null;
  canvas.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY };
    if (running || tool || e.button !== 0) return;
    setRay(e);
    const p = pickPart();
    if (p) { select(p); drag = p; controls.enabled = false; }
  });
  canvas.addEventListener('pointermove', e => {
    setRay(e);
    if (drag) {
      const pos = placeFor(drag.type, drag);
      if (pos && !pos.miss) { drag.x = pos.x; drag.z = pos.z; if (pos.rot !== undefined) drag.rot = pos.rot; place(drag); drag._moved = true; }
    } else if (tool && !running) updateMarker();
  });
  canvas.addEventListener('pointerleave', () => (marker.visible = false));
  window.addEventListener('pointerup', e => {
    if (drag) { if (drag._moved) { delete drag._moved; save(); } drag = null; controls.enabled = true; down = null; return; }
    if (!down || e.target !== canvas) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5; down = null;
    if (moved || running) return;
    setRay(e);
    if (!tool) return select(pickPart());
    const pos = placeFor(tool); if (!pos) return;
    if (pos.miss) return hint('ضع هذه القطعة على سير ناقل');
    const p = addPart({ type: tool, rot: TYPES[tool].onBelt ? pos.rot : toolRot, ...TYPES[tool].props, x: pos.x, z: pos.z });
    save(); select(p);
  });
  addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { setTool(null); select(null); }
    if (running) return;
    if (k === 'r') { if (selected) rotateSelected(); else { toolRot = (toolRot + 1) % 4; tool && updateMarker(); } }
    if ((k === 'delete' || k === 'backspace') && selected) { e.preventDefault(); removePart(selected); save(); }
  });

  /* ---------- simulation ---------- */
  const SIZE = { small: [0.5, 0.5], tall: [0.5, 0.9] };
  const geoS = new THREE.BoxGeometry(0.5, 0.5, 0.5), geoT = new THREE.BoxGeometry(0.5, 0.9, 0.5);
  function spawn(kind, x, z) {
    if (boxes.length >= 200) return;
    const tall = kind === 'tall' || (kind === 'mixed' && Math.random() < 0.4);
    const m = mesh(tall ? geoT : geoS, tall ? MAT.boxT : MAT.boxS);
    scene.add(m);
    boxes.push({ x, z, y: BELT + 0.5, vy: 0, h: tall ? 0.9 : 0.5, tall, m });
  }
  function clearBoxes() { boxes.forEach(b => scene.remove(b.m)); boxes = []; }

  function setRun(on) {
    running = on;
    mem = { bits: {}, timers: {} };
    clearBoxes();
    parts.forEach(p => Object.assign(p, { _ext: 0, _up: false, _on: false, _t: Infinity, _hit: false, _count: 0 }));
    document.body.classList.toggle('running', on);
    $('#btnRun').textContent = on ? '■ إيقاف المحاكاة' : '▶ تشغيل المحاكاة';
    if (on) { setTool(null); select(null); hint('المحاكاة تعمل — اضغط زر "تشغيل" في لوحة المشغّل'); }
  }

  const overlap = (ax, az, bx, bz, s = 0.49) => Math.abs(ax - bx) < s && Math.abs(az - bz) < s;
  function bladeHit(b, x, z) {
    return parts.some(s => {
      if (s.type !== 'stopper' || !s._up || b.y > BELT + 0.1 || b.y < BELT - 0.1) return false;
      const [lx, lz] = toLocal(s, x, z);
      return Math.abs(lx) < 0.27 && Math.abs(lz) < 0.7;
    });
  }
  function tryMove(b, dx, dz) {
    const nx = b.x + dx, nz = b.z + dz;
    for (const o of boxes) {
      if (o === b || Math.abs(o.y - b.y) > 0.3) continue;
      if (overlap(nx, nz, o.x, o.z) && !overlap(b.x, b.z, o.x, o.z)) return;
    }
    if (bladeHit(b, nx, nz) && !bladeHit(b, b.x, b.z)) return;
    b.x = nx; b.z = nz;
  }
  const supportOf = b => (b.y >= BELT - 0.05 ? parts.find(c => c.type === 'conveyor' && onConveyor(c, b.x, b.z)) : null);

  function simulate(dt) {
    // 1. sensors and limit switches -> PLC inputs
    for (const p of parts) {
      if (p.type === 'sensor') {
        const y = BELT + +p.h;
        p._hit = boxes.some(b => { const [lx, lz] = toLocal(p, b.x, b.z); return Math.abs(lx) < 0.25 && Math.abs(lz) < 0.85 && y >= b.y && y <= b.y + b.h; });
        if (p.out) mem.bits[p.out] = p._hit;
      }
      if (p.type === 'pusher') { if (p.lim) mem.bits[p.lim] = p._ext >= 0.98; if (p.home) mem.bits[p.home] = p._ext <= 0.02; }
    }
    // 2. PLC scan
    editor.live(mem, Ladder.scan(editor.program, mem, dt));
    // 3. actuators
    for (const p of parts) {
      if (p.type === 'conveyor') p._on = q(p.motor);
      if (p.type === 'pusher') p._ext = clamp(p._ext + (q(p.act) ? 1.2 : -1.2) * dt, 0, 1);
      if (p.type === 'stopper') p._up = q(p.act);
    }
    if (window.SFX) SFX.outputs('factory', parts.flatMap(p => p.type === 'conveyor' ? [{ addr: p.motor + '#' + p.id, on: q(p.motor), kind: 'belt' }]
      : p.type === 'pusher' || p.type === 'stopper' ? [{ addr: p.act + '#' + p.id, on: q(p.act), kind: 'air' }] : []));
    // 4. boxes
    for (const b of boxes) {
      const sup = supportOf(b), floorY = sup ? BELT : 0;
      if (b.y > floorY + 1e-3) { b.vy -= 9.8 * dt; b.y = Math.max(floorY, b.y + b.vy * dt); if (b.y === floorY) { if (b.vy < -2 && window.SFX) SFX.play('clunk'); b.vy = 0; } }
      else if (sup && sup._on) { const a = ang(sup); tryMove(b, Math.cos(a) * sup.speed * dt, -Math.sin(a) * sup.speed * dt); }
      for (const p of parts) {
        if (p.type !== 'pusher' || b.y < BELT - 0.1 || b.y > BELT + 0.3) continue;
        const [lx, lz] = toLocal(p, b.x, b.z), front = -0.6 + p._ext * 1.4;
        if (Math.abs(lx) < 0.6 && lz > -0.9 && lz - 0.25 < front) { [b.x, b.z] = toWorld(p, lx, front + 0.25); }
      }
    }
    // 5. emitters
    for (const p of parts) {
      if (p.type !== 'emitter') continue;
      p._t += dt;
      if ((!p.enable || q(p.enable)) && p._t >= +p.interval && !boxes.some(b => Math.hypot(b.x - p.x, b.z - p.z) < 0.6)) { spawn(p.kind, p.x, p.z); p._t = 0; }
    }
    // 6. removers
    for (const p of parts) {
      if (p.type !== 'remover') continue;
      boxes = boxes.filter(b => { const hit = Math.abs(b.x - p.x) < 0.7 && Math.abs(b.z - p.z) < 0.7; if (hit) { scene.remove(b.m); p._count++; } return !hit; });
    }
  }

  function visuals(dt) {
    for (const p of parts) {
      const v = p._v;
      if (p.type === 'conveyor' && running && p._on) v.belt.offset.x -= p.speed * dt * 2;
      if (p.type === 'sensor') { const h = running && p._hit; v.beam.color.setHex(h ? 0xffe600 : 0xff2020); v.beam.opacity = h ? 0.9 : 0.35; v.led.emissiveIntensity = h ? 3 : 0; }
      if (p.type === 'pusher') {
        const front = -0.6 + (p._ext || 0) * 1.4, pz = front - 0.02, len = pz + 0.72;
        v.plate.position.set(0, v.y, pz);
        v.rod.scale.y = len; v.rod.position.set(0, v.y, -0.72 + len / 2);
      }
      if (p.type === 'stopper') { const ty = p._up ? BELT + 0.1 : BELT - 0.15; v.blade.position.y += (ty - v.blade.position.y) * Math.min(1, dt * 15); }
      if (p.type === 'light') for (const k in v.mats) v.mats[k].emissiveIntensity = running && q(p[k]) ? 2.5 : 0.05;
    }
    for (const b of boxes) b.m.position.set(b.x, b.y + b.h / 2, b.z);
    for (const [el, a] of ioLeds) el.classList.toggle('on', Ladder.read(a, mem));
  }

  let statT = 0;
  loop(dt => {
    controls.update();
    if (running) simulate(dt);
    visuals(dt);
    if (helper) helper.update();
    renderer.render(scene, camera);
    if ((statT += dt) > 0.25) {
      statT = 0;
      const rem = parts.filter(p => p.type === 'remover').map(p => `#${p.id}: ${p._count || 0}`).join(' · ');
      $('#stats').textContent = `${running ? '● تعمل' : '○ وضع التصميم'} · عبوات: ${boxes.length}${rem ? ' · المُزال ' + rem : ''}`;
    }
  });

  /* ---------- toolbar ---------- */
  $('#btnRun').onclick = () => setRun(!running);
  $('#btnExample').onclick = () => {
    if (running) setRun(false);
    loadDesign(EX_DESIGN);
    localStorage.setItem('factory-prog', JSON.stringify(EX_PROG));
    refreshLabels(true);
    hint('تم تحميل خط الفرز. اضغط ▶ ثم زر تشغيل.');
  };
  $('#btnClear').onclick = () => { if (confirm('مسح كل القطع من المصنع؟')) { setRun(false); loadDesign([]); } };
  $('#btnExport').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ parts: parts.map(strip), program: editor.program }, null, 1)], { type: 'application/json' }));
    a.download = 'factory.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#btnImport').onclick = () => $('#fileIn').click();
  $('#fileIn').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!Array.isArray(d.parts)) throw 0;
      setRun(false); loadDesign(d.parts);
      if (Array.isArray(d.program)) { localStorage.setItem('factory-prog', JSON.stringify(d.program)); refreshLabels(true); }
    } catch { hint('ملف غير صالح'); }
  };

  // Debug hook for testing from the console: factoryDebug.step(300) advances 30 s of simulation.
  window.factoryDebug = { step: n => { for (let i = 0; i < n; i++) simulate(0.1); }, get boxes() { return boxes; }, get parts() { return parts; }, mem: () => mem };

  /* ---------- start ---------- */
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('factory-design')); } catch {}
  if (Array.isArray(saved)) loadDesign(saved); else { loadDesign(EX_DESIGN); localStorage.setItem('factory-prog', JSON.stringify(EX_PROG)); refreshLabels(true); }
  setRun(false);
  renderProps();
})();
