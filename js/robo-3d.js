// مختبر الروبوتات: procedural 3D boards on a work desk (three.js r147 globals). One unit = 1 mm.
// Everything is drawn here in code: the printed board surface (silkscreen, traces, pads) is a canvas texture, every
// component is built from primitives, and the desk props (cutting mat, cable, jumper wires, probes, breadboard) too.
// Each part of the board data becomes a pickable group with a numbered label; the same scene runs the
// "find the part" quiz and the assembly exercise.
window.RoboView = function (host, opt) {
  opt = opt || {};
  const W = () => host.clientWidth || 600, H = () => host.clientHeight || 400;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8d97a6).convertSRGBToLinear();
  scene.fog = new THREE.Fog(scene.background, 380, 900);
  const cam = new THREE.PerspectiveCamera(32, W() / H(), 1, 3000);
  const ctl = new THREE.OrbitControls(cam, renderer.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.minDistance = 20; ctl.maxDistance = 420; ctl.autoRotateSpeed = 1.1;
  ctl.maxPolarAngle = Math.PI * 0.49;

  // soft studio reflections for metal parts, made from a small light box (no image files)
  {
    const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), new THREE.MeshBasicMaterial({ color: 0x5b626e, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.material.color.setScalar(k); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(60, 30, 0, 45, 0, 5); panel(40, 30, -45, 15, 20, 2.2); panel(30, 40, 45, 10, -25, 1.6); panel(80, 10, 0, 5, 48, 1.2);
    scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x5a6270, 0.4));
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.35); sun.position.set(-70, 160, 90); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 500 });
  scene.add(sun);

  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: 0.55, metalness: 0 }, o || {}));
  const MAT = {
    black: M(0x1e1f24, { roughness: 0.45 }), plastic: M(0x141518, { roughness: 0.6 }), chip: M(0x18191d, { roughness: 0.5 }),
    metal: M(0xd5d9df, { metalness: 1, roughness: 0.22 }), steel: M(0xaab1ba, { metalness: 1, roughness: 0.35 }), gold: M(0xe2bc62, { metalness: 1, roughness: 0.25 }),
    tin: M(0xc8ccd2, { metalness: 1, roughness: 0.3 }), white: M(0xf1f1ec, { roughness: 0.5 }), cream: M(0xeae6da, { roughness: 0.55 }),
    blue: M(0x1f6fe0, { roughness: 0.4 }), alum: M(0xc2c7cd, { metalness: 0.85, roughness: 0.3 }),
    res: M(0x1a1a1a, { roughness: 0.5 }), hole: M(0x050506, { roughness: 1 }), red: M(0xc8262b, { roughness: 0.35 }), rubber: M(0x16171a, { roughness: 0.85 }),
  };
  const shade = o => { o.castShadow = o.receiveShadow = true; return o; };
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); o.position.set(x, y + h / 2, z); return o; };
  const cyl = (r, h, m, x = 0, y = 0, z = 0, seg = 24, r2) => { const o = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r2 ?? r, h, seg), m)); o.position.set(x, y + h / 2, z); return o; };
  // rounded box: extruded rounded rectangle, height along y, base at y
  const rbox = (w, h, d, r, m, x = 0, y = 0, z = 0) => {
    const s = new THREE.Shape(), a = w / 2, b = d / 2; r = Math.min(r, a, b);
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
    s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2);
    const o = shade(new THREE.Mesh(g, m)); o.position.set(x, y, z); return o;
  };
  const texCache = new Map();
  function canvasTex(key, w, h, draw) {
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texCache.set(key, t); return t;
  }
  // laser-etched text on a chip top
  function chipText(w, d, lines, y, dot) {
    const S = 24, t = canvasTex('ct:' + w + 'x' + d + lines.join('|') + dot, Math.ceil(w * S), Math.ceil(d * S), (x, cw, ch) => {
      x.fillStyle = '#1a1b1f'; x.fillRect(0, 0, cw, ch);
      x.fillStyle = '#9ea3ab'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const fs = Math.min(ch / (lines.length + 1.2), cw / (Math.max(...lines.map(l => l.length), 1) * 0.62));
      x.font = `600 ${fs}px Consolas, monospace`;
      lines.forEach((l, i) => x.fillText(l, cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * fs * 1.15));
      if (dot) { x.fillStyle = '#0c0c0e'; x.beginPath(); x.arc(ch * 0.18, ch * 0.18, ch * 0.08, 0, 7); x.fill(); }
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }));
    p.position.y = y + 0.01; p.receiveShadow = true; return p;
  }

  // ---------------------------------------------------------------- components
  function model(p) {
    const [w, h, d] = p.sz, g = new THREE.Group(), name = p.name;
    switch (p.kind) {
      case 'dip': { // DIP-28 in a socket
        g.add(box(w + 1.6, 3, d + 2.6, MAT.black));
        for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
          const x = -w / 2 + 1.27 + i * 2.54;
          g.add(cyl(0.7, 0.2, MAT.gold, x, 3, s * (d / 2 + 0.6), 12));
          g.add(box(0.5, 1.8, 0.3, MAT.tin, x, 3, s * (d / 2 + 0.15))); // the chip's bent legs
        }
        g.add(rbox(w, 3.4, d, 0.6, MAT.chip, 0, 3.2, 0));
        g.add(chipText(w - 1, d - 1, ['ATMEGA328P-PU', '1932   AU'], 6.6, false));
        g.add(cyl(1.1, 0.12, M(0x2a2b30), -w / 2 + 0.2, 6.6, 0, 20)); // notch marks pin 1
        break;
      }
      case 'qfp': case 'qfn': case 'soic': {
        g.add(rbox(w, h, d, 0.4, MAT.chip));
        const label = /BCM/.test(name) ? ['BROADCOM', 'BCM2711'] : /RAM/.test(name) ? ['LPDDR4', '4GB'] : /RP2040/.test(name) ? ['RP2-B2', 'RP2040'] : /STM32/.test(name) ? ['STM32', 'F103C8T6'] : /2560/.test(name) ? ['ATMEGA2560', '16AU'] : /328/.test(name) ? ['MEGA328P', 'AU'] : /16U2/.test(name) ? ['MEGA16U2'] : /CP2102|FT232|CH340/.test(name) ? [name.match(/CP2102|FT232|CH340/)[0]] : /Flash/.test(name) ? ['W25Q16'] : [''];
        if (/BCM/.test(name)) { g.add(rbox(w * 0.98, 0.3, d * 0.98, 0.6, MAT.alum, 0, h, 0)); g.add(chipText(w * 0.7, d * 0.5, ['BCM2711', 'C0T'], h + 0.3, false)); }
        else g.add(chipText(w * 0.92, d * 0.92, label, h, true));
        if (p.kind === 'qfp') { const n = Math.max(6, Math.round(w / 0.8)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * w - w / 2; g.add(box(0.28, 0.22, 1.2, MAT.tin, t, 0, d / 2 + 0.5), box(0.28, 0.22, 1.2, MAT.tin, t, 0, -d / 2 - 0.5), box(1.2, 0.22, 0.28, MAT.tin, w / 2 + 0.5, 0, t), box(1.2, 0.22, 0.28, MAT.tin, -w / 2 - 0.5, 0, t)); } }
        if (p.kind === 'soic') for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4 * w - w / 2; g.add(box(0.4, 0.3, 1.2, MAT.tin, t, 0, d / 2 + 0.5), box(0.4, 0.3, 1.2, MAT.tin, t, 0, -d / 2 - 0.5)); }
        break;
      }
      case 'usb': { // USB-B receptacle: folded steel shell, dark mouth, white tongue
        g.add(rbox(w, h, d, 0.8, MAT.metal));
        g.add(box(0.4, h - 3, d - 3, MAT.hole, -w / 2 - 0.05, 1.5, 0));
        g.add(box(0.6, (h - 3) * 0.42, (d - 3) * 0.55, MAT.white, -w / 2 + 0.2, 1.5 + (h - 3) * 0.3, 0));
        for (const s of [-1, 1]) g.add(box(w * 0.5, 0.3, 0.6, MAT.steel, 1, h - 0.1, s * (d / 2 - 2)));
        break;
      }
      case 'usb-mini': { // micro / mini / USB-C / HDMI shell
        const c = /USB-C/.test(name);
        g.add(rbox(w, h, d, c ? h / 2 : 0.6, MAT.metal));
        g.add(rbox(0.5, h * 0.55, d * 0.75, c ? h * 0.25 : 0.3, MAT.hole, -w / 2 - 0.1, h * 0.22, 0));
        break;
      }
      case 'usb2': { // two stacked USB-A pairs (blue = 3.0)
        for (const [zz, blue] of [[-d * 0.25, true], [d * 0.25, false]]) {
          const half = new THREE.Group(); half.position.z = zz;
          half.add(box(w, h, d / 2 - 0.4, MAT.metal));
          for (const yy of [h * 0.12, h * 0.58]) { half.add(box(0.5, h * 0.3, d / 2 - 2.4, MAT.hole, w / 2 + 0.05, yy, 0)); half.add(box(0.7, 1.1, d / 2 - 3.2, blue ? MAT.blue : MAT.plastic, w / 2 - 0.1, yy + h * 0.1, 0)); }
          g.add(half);
        }
        break;
      }
      case 'eth': {
        g.add(box(w, h, d, MAT.metal));
        g.add(box(0.5, h * 0.55, d * 0.62, MAT.hole, w / 2 + 0.05, h * 0.18, 0));
        g.add(box(0.6, 1.4, 2, M(0x22c55e, { emissive: lin(0x22c55e), emissiveIntensity: 0.6 }), w / 2 + 0.1, h * 0.82, -d * 0.32), box(0.6, 1.4, 2, M(0xf59e0b, { emissive: lin(0xf59e0b), emissiveIntensity: 0.6 }), w / 2 + 0.1, h * 0.82, d * 0.32));
        break;
      }
      case 'jack': { // 5.5 × 2.1 mm barrel jack
        g.add(rbox(w, h, d, 0.8, MAT.plastic));
        const mouth = cyl(3.3, 1.2, MAT.plastic, 0, 0, 0, 32); mouth.rotation.z = Math.PI / 2; mouth.position.set(-w / 2 - 0.3, h * 0.55, 0); g.add(mouth);
        const hole = cyl(2.8, 0.4, MAT.hole, 0, 0, 0, 32); hole.rotation.z = Math.PI / 2; hole.position.set(-w / 2 - 0.85, h * 0.55, 0); g.add(hole);
        const pin = cyl(1, 4, MAT.tin, 0, 0, 0, 16); pin.rotation.z = Math.PI / 2; pin.position.set(-w / 2 + 1, h * 0.55, 0); g.add(pin);
        break;
      }
      case 'sot': { // SOT-223 regulator: body, wide tab, three legs
        g.add(box(w * 0.95, h, d * 0.52, MAT.chip, 0, 0.1, d * 0.08));
        g.add(box(w * 0.62, 0.3, d * 0.26, MAT.tin, 0, 0, -d * 0.33));
        for (let i = -1; i <= 1; i++) g.add(box(0.7, 0.3, d * 0.22, MAT.tin, i * w * 0.32, 0, d * 0.42));
        g.add(chipText(w * 0.8, d * 0.4, ['1117', '5.0'], h + 0.1, false).translateZ(d * 0.08));
        break;
      }
      case 'cap': { // two electrolytic caps on black bases; the dark stripe marks the minus lead
        const r = w / 2 - 0.2;
        const sleeve = canvasTex('cap', 256, 128, (x, cw, ch) => { x.fillStyle = '#d7dbe0'; x.fillRect(0, 0, cw, ch); x.fillStyle = '#1d2b4a'; x.fillRect(cw * 0.42, 0, cw * 0.16, ch); x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('−', cw * 0.5, ch * 0.4); x.fillText('−', cw * 0.5, ch * 0.8); x.fillStyle = '#334'; x.font = '22px sans-serif'; x.fillText('47µ', cw * 0.2, ch * 0.45); x.fillText('25V', cw * 0.78, ch * 0.45); });
        const sm = new THREE.MeshStandardMaterial({ map: sleeve, metalness: 0.5, roughness: 0.35 });
        for (const s of [-1, 1]) {
          const cx = s * (r + 0.7);
          g.add(box(r * 2 + 0.6, 0.7, r * 2 + 0.6, MAT.plastic, cx, 0, 0));
          const can = cyl(r, h - 0.9, sm, cx, 0.7, 0, 32); can.rotation.y = s > 0 ? 0 : Math.PI; g.add(can);
          g.add(cyl(r - 0.15, 0.08, MAT.alum, cx, h - 0.2, 0, 32));
          g.add(box(r * 1.4, 0.1, 0.18, MAT.steel, cx, h - 0.12, 0), box(0.18, 0.1, r * 1.4, MAT.steel, cx, h - 0.12, 0)); // vent cross
        }
        break;
      }
      case 'header': case 'pins2': {
        const cols = Math.max(1, Math.round(w / 2.54)), rows = Math.max(1, Math.round(d / 2.54)), male = p.kind === 'pins2' || h < 4;
        if (p.kind === 'header' && h < 4) { // breadboard-style board: pins go down through the board, black spacer underneath
          g.add(box(w, 2.5, d, MAT.plastic, 0, -4.1, 0));
          for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = (i + 0.5) * (w / cols) - w / 2, z = (j + 0.5) * (d / rows) - d / 2; g.add(box(0.64, 4.6, 0.64, MAT.gold, x, -6.4, z)); g.add(cyl(0.8, 0.6, MAT.tin, x, 0, z, 10, 0.35)); }
          break;
        }
        const pitchX = w / cols, pitchZ = d / rows, bh = male ? Math.min(2.5, h) : h;
        g.add(box(w, bh, d, MAT.plastic));
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const x = (i + 0.5) * pitchX - w / 2, z = (j + 0.5) * pitchZ - d / 2;
          if (male) g.add(box(0.64, 6, 0.64, MAT.gold, x, bh - 0.1, z)); else g.add(box(1.05, 0.05, 1.05, MAT.hole, x, h, z));
        }
        if (!male) for (let i = 1; i < cols; i++) g.add(box(0.12, 0.05, d * 0.9, M(0x2b2c31), i * pitchX - w / 2, h, 0)); // seams between cells
        break;
      }
      case 'led': { // 0805 SMD LED: white body, coloured lens that glows
        const c = p.color || '#ffb020';
        g.add(box(w, h * 0.6, d, MAT.white)); g.add(box(w * 0.2, h * 0.62, d * 1.02, MAT.tin, -w * 0.42, 0, 0), box(w * 0.2, h * 0.62, d * 1.02, MAT.tin, w * 0.42, 0, 0));
        g.add(box(w * 0.6, h * 0.45, d * 0.9, M(c, { emissive: lin(c), emissiveIntensity: 1.6, transparent: true, opacity: 0.92, roughness: 0.1 }), 0, h * 0.6, 0));
        break;
      }
      case 'button': { // tactile switch: steel frame, black plunger, four legs
        g.add(box(w, h * 0.45, d, MAT.plastic)); g.add(box(w * 0.98, 0.2, d * 0.98, MAT.steel, 0, h * 0.45, 0));
        g.add(cyl(Math.min(w, d) * 0.28, h * 0.55, MAT.black, 0, h * 0.45, 0, 24));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.8, 0.3, 0.9, MAT.tin, sx * (w / 2 + 0.2), 0, sz * d * 0.32));
        break;
      }
      case 'crystal': { // HC-49 can: a stadium shape
        const r = Math.min(h, d) / 2;
        if (w > 6) {
          const s = new THREE.Shape(); s.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false); s.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
          const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 3, curveSegments: 14 }); geo.rotateX(-Math.PI / 2);
          const m = shade(new THREE.Mesh(geo, MAT.metal)); m.position.y = 0.3; g.add(m);
          g.add(chipText(w * 0.55, r * 0.9, ['16.000'], h + 0.6, false));
        } else { g.add(rbox(w, h, d, 0.3, MAT.metal)); g.add(box(w * 0.2, h * 0.5, d, MAT.tin, -w * 0.45, 0, 0), box(w * 0.2, h * 0.5, d, MAT.tin, w * 0.45, 0, 0)); }
        break;
      }
      case 'module': { // RF module: dark substrate, shield can, printed antenna
        g.add(box(w, 0.8, d, M(0x16181c)));
        g.add(rbox(w - 1.4, h - 0.8, d * 0.7, 0.5, MAT.metal, 0, 0.8, d * 0.12));
        const ant = canvasTex('ant', 256, 64, (x, cw, ch) => { x.fillStyle = '#16181c'; x.fillRect(0, 0, cw, ch); x.strokeStyle = '#d4b25a'; x.lineWidth = 6; x.beginPath(); x.moveTo(14, ch - 10); for (let i = 0; i < 7; i++) { const xx = 20 + i * 32; x.lineTo(xx, 10); x.lineTo(xx + 16, 10); x.lineTo(xx + 16, ch - 10); x.lineTo(xx + 32, ch - 10); } x.stroke(); });
        const ap = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.5, d * 0.16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ant, roughness: 0.5, metalness: 0.2 }));
        ap.position.set(0, 0.82, -d * 0.4); g.add(ap);
        const txt = /8266|ESP-12/.test(name) ? ['ESP8266MOD', 'Wi-Fi'] : /Bluetooth/.test(name) ? ['CYW43455'] : ['ESP32-WROOM-32', 'Wi-Fi  BT'];
        g.add(chipText((w - 2) * 0.9, d * 0.45, txt, h, false).translateZ(d * 0.12));
        for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.add(box(0.5, 0.82, 0.9, MAT.gold, s * (w / 2 - 0.15), 0, -d * 0.25 + i * (d * 0.7 / 12)));
        break;
      }
      case 'fpc': {
        g.add(box(w, h, d, MAT.cream)); g.add(box(w * 0.5, 0.3, d * 0.9, MAT.hole, 0, h, 0)); g.add(box(w + 0.6, h * 0.4, d, MAT.plastic, 0, h, 0));
        break;
      }
      default: g.add(box(w, h, d, MAT.chip));
    }
    return g;
  }

  // ---------------------------------------------------------------- the printed board
  // silkscreen per board: [text, x, z, size mm]; pins: [x, z, names, row length]
  const SILK = {
    uno: { shape: 'arduino', title: [['UNO', 2, -4, 9], ['POWER LOGIC LAB', 2, -10.5, 2.4]], text: [['DIGITAL (PWM~)', 9, -18.4, 2.1], ['POWER', -3, 19.4, 2], ['ANALOG IN', 22, 19.4, 2], ['ON', 24, -4, 1.6], ['L', -8, -17, 1.6], ['TX', -8, -12.5, 1.4], ['RX', -8, -9.5, 1.4], ['RESET', -16, -23, 1.5], ['ICSP', 27.5, 4, 1.6]], pins: [[9, -21.2, ['AREF', 'GND', '13', '12', '~11', '~10', '~9', '8', '7', '~6', '~5', '4', '~3', '2', 'TX1', 'RX0'], 44], [-3, 21.2, ['IOREF', 'RST', '3V3', '5V', 'GND', 'GND', 'VIN'], 20], [22, 21.2, ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], 15]] },
    nano: { title: [['NANO', 10, 3.6, 3]], text: [['RST', -2, -5.8, 1]] },
    mega: { shape: 'arduino', title: [['MEGA 2560', -10, -4, 6.5]], text: [['DIGITAL', 2, -18.4, 2.1], ['POWER', -18, 19.4, 2], ['ANALOG IN', 18, 19.4, 2], ['COMMUNICATION', 22, -16, 1.6]] },
    esp32: { title: [['ESP32 DEVKIT V1', -12, -2, 1.8]], text: [['EN', -20, -6.6, 1.2], ['BOOT', -20, 6.6, 1.2]] },
    nodemcu: { title: [['NodeMCU V3', -11, -2, 1.8]], text: [['RST', -19, -6, 1.1], ['FLASH', -19, 6, 1.1]] },
    pico: { title: [['Raspberry Pi Pico', 14, -4.6, 1.6]], text: [['BOOTSEL', -14, -6.6, 1]] },
    bluepill: { title: [['STM32F103', 14, -3.6, 1.6]], text: [['BOOT0', -10, 7.2, 1], ['RESET', -10, -7, 1]] },
    pi4: { title: [['Raspberry Pi 4 Model B', 16, 2, 2.4]], text: [['GPIO', -6, -19.2, 1.8], ['CAMERA', 10, 1.5, 1.3], ['© POWER LOGIC LAB', 18, 22, 1.3]] },
  };
  function boardShape(b) {
    const [bw, bd] = b.size, a = bw / 2, c = bd / 2, s = new THREE.Shape(), r = bw > 60 ? 1.8 : 1.2;
    if ((SILK[b.id] || {}).shape === 'arduino') { // the familiar Arduino outline: a stepped right edge with chamfers
      s.moveTo(-a + r, -c); s.lineTo(a - 3, -c); s.lineTo(a - 1, -c + 2); s.lineTo(a - 1, c - 12); s.lineTo(a, c - 10); s.lineTo(a, c - 4); s.lineTo(a - 3, c - 1); s.lineTo(a - 3, c);
      s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, c - r); s.lineTo(-a, -c + r); s.quadraticCurveTo(-a, -c, -a + r, -c);
    } else { s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.quadraticCurveTo(a, -c, a, -c + r); s.lineTo(a, c - r); s.quadraticCurveTo(a, c, a - r, c); s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, c - r); s.lineTo(-a, -c + r); s.quadraticCurveTo(-a, -c, -a + r, -c); }
    return s;
  }
  function holes(b) {
    const [bw, bd] = b.size, a = bw / 2, c = bd / 2;
    if (b.id === 'uno') return [[-a + 15, -c + 2.5], [-a + 66, -c + 7.6], [-a + 66, c - 7.6], [-a + 13.9, c - 2.5]];
    if (b.id === 'mega') return [[-a + 15, -c + 2.5], [-a + 66, -c + 7.6], [-a + 66, c - 7.6], [-a + 13.9, c - 2.5], [a - 4, -c + 2.5], [a - 4, c - 2.5]];
    if (b.id === 'pi4') return [[-a + 3.5, -c + 3.5], [-a + 61.5, -c + 3.5], [-a + 3.5, c - 3.5], [-a + 61.5, c - 3.5]];
    if (b.id === 'pico') return [[-a + 2, -c + 4.8], [-a + 2, c - 4.8], [a - 2, -c + 4.8], [a - 2, c - 4.8]];
    if (bw > 40 && bd > 20) return [[-a + 2.5, -c + 2.5], [a - 2.5, -c + 2.5], [-a + 2.5, c - 2.5], [a - 2.5, c - 2.5]];
    return [];
  }
  // deterministic random, so a board always looks the same
  const rng = seed => { seed = Math.abs(seed | 0) % 2147483646 + 1; return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; };

  function surface(b) {
    const [bw, bd] = b.size, S = Math.min(14, 2048 / Math.max(bw, bd)), cw = Math.round(bw * S), ch = Math.round(bd * S);
    return canvasTex('pcb:' + b.id, cw, ch, (x) => {
      const P = (mx, mz) => [(mx + bw / 2) * S, (mz + bd / 2) * S], R = rng(b.id.split('').reduce((s, k) => s * 31 + k.charCodeAt(0), 7));
      const hsl = {}; new THREE.Color(b.pcb).getHSL(hsl);
      const col = (l, sat = 1) => `hsl(${hsl.h * 360},${Math.min(100, hsl.s * 100 * sat)}%,${Math.max(0, Math.min(100, l))}%)`;
      const sh = boardShape(b).getPoints(8); x.beginPath(); sh.forEach((p, i) => { const [px, py] = P(p.x, p.y); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.closePath(); x.save(); x.clip();
      x.fillStyle = col(hsl.l * 100); x.fillRect(0, 0, cw, ch);
      // copper pours seen through the solder mask, then routed traces with vias
      x.globalAlpha = 0.12; x.fillStyle = col(hsl.l * 100 + 12); for (let i = 0; i < 6; i++) { const [px, py] = P((R() - 0.5) * bw, (R() - 0.5) * bd); x.fillRect(px, py, R() * cw * 0.25, R() * ch * 0.25); }
      x.strokeStyle = col(hsl.l * 100 + 9, 1.05); x.lineCap = 'round'; x.lineJoin = 'round';
      const pts = b.parts.map(p => p.at);
      for (let k = 0; k < Math.round(bw * bd / 28); k++) {
        const a = pts[Math.floor(R() * pts.length)], c = pts[Math.floor(R() * pts.length)];
        const [x1, y1] = P(a[0] + (R() - 0.5) * 10, a[1] + (R() - 0.5) * 8), [x2, y2] = P(c[0] + (R() - 0.5) * 10, c[1] + (R() - 0.5) * 8);
        const dx = x2 - x1, dy = y2 - y1, m = Math.min(Math.abs(dx), Math.abs(dy));
        x.globalAlpha = 0.55; x.lineWidth = S * (R() < 0.15 ? 0.7 : 0.28);
        x.beginPath(); x.moveTo(x1, y1); x.lineTo(x1 + Math.sign(dx) * m, y1 + Math.sign(dy) * m); x.lineTo(x2, y2); x.stroke();
        x.globalAlpha = 0.9; x.fillStyle = '#c9a24e'; x.beginPath(); x.arc(x2, y2, S * 0.32, 0, 7); x.fill(); x.fillStyle = col(10); x.beginPath(); x.arc(x2, y2, S * 0.14, 0, 7); x.fill();
      }
      x.globalAlpha = 1;
      // silkscreen: an outline round every part
      x.strokeStyle = '#f4f5f0'; x.fillStyle = '#f4f5f0'; x.lineWidth = S * 0.16;
      b.parts.forEach(p => { const m = p.kind === 'header' ? 0.4 : 0.7, [px, py] = P(p.at[0] - p.sz[0] / 2 - m, p.at[1] - p.sz[2] / 2 - m); x.strokeRect(px, py, (p.sz[0] + 2 * m) * S, (p.sz[2] + 2 * m) * S); });
      const sil = SILK[b.id] || {};
      x.textAlign = 'center'; x.textBaseline = 'middle';
      (sil.title || []).forEach(([t, mx, mz, sz]) => { x.font = `800 ${sz * S}px "Segoe UI", Arial, sans-serif`; const [px, py] = P(mx, mz); x.fillText(t, px, py); });
      (sil.text || []).forEach(([t, mx, mz, sz]) => { x.font = `700 ${sz * S}px "Segoe UI", Arial, sans-serif`; const [px, py] = P(mx, mz); x.fillText(t, px, py); });
      (sil.pins || []).forEach(([mx, mz, names, len]) => { x.font = `700 ${1.05 * S}px "Segoe UI", Arial, sans-serif`; names.forEach((n, i) => { const [px, py] = P(mx - len / 2 + (i + 0.5) * len / names.length, mz); x.save(); x.translate(px, py); x.rotate(-Math.PI / 2); x.fillText(n, 0, 0); x.restore(); }); });
      // mounting holes: tinned rings
      holes(b).forEach(([mx, mz]) => { const [px, py] = P(mx, mz); x.fillStyle = '#d8c27a'; x.beginPath(); x.arc(px, py, 2.9 * S / 2, 0, 7); x.fill(); x.fillStyle = '#3a3f47'; x.beginPath(); x.arc(px, py, 1.6 * S, 0, 7); x.fill(); });
      x.restore();
    });
  }
  // small 0603 resistors and capacitors scattered where nothing else sits: they make the board read as real
  function smd(b, root) {
    const [bw, bd] = b.size, R = rng(b.id.length * 977 + bw * 13), n = Math.round(bw * bd / 95);
    const free = (x, z) => Math.abs(x) < bw / 2 - 3 && Math.abs(z) < bd / 2 - 3 && !b.parts.some(p => Math.abs(x - p.at[0]) < p.sz[0] / 2 + 2 && Math.abs(z - p.at[1]) < p.sz[2] / 2 + 2);
    const capM = M(0xb48a52, { roughness: 0.6 });
    for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
      const x = (R() - 0.5) * bw, z = (R() - 0.5) * bd; if (!free(x, z)) continue; i++;
      const g = new THREE.Group(), isCap = R() < 0.45;
      g.add(box(1.6, 0.5, 0.8, isCap ? capM : MAT.res)); g.add(box(0.35, 0.52, 0.82, MAT.tin, -0.65, 0, 0), box(0.35, 0.52, 0.82, MAT.tin, 0.65, 0, 0));
      g.position.set(x, 0, z); g.rotation.y = R() < 0.5 ? 0 : Math.PI / 2; root.add(g);
    }
  }

  // ---------------------------------------------------------------- the desk
  const desk = new THREE.Group(); scene.add(desk);
  const Y = -6.6; // mat surface: the board stands on rubber feet
  {
    const mat = canvasTex('mat', 2048, 2048, (x, w) => {
      x.fillStyle = '#46526a'; x.fillRect(0, 0, w, w);
      const n = 80, st = w / n; // one cell = 10 mm on an 800 mm mat
      for (let i = 0; i <= n; i++) { x.strokeStyle = i % 5 ? 'rgba(220,228,240,.10)' : 'rgba(235,240,248,.22)'; x.lineWidth = i % 5 ? 1.5 : 3; x.beginPath(); x.moveTo(i * st, 0); x.lineTo(i * st, w); x.stroke(); x.beginPath(); x.moveTo(0, i * st); x.lineTo(w, i * st); x.stroke(); }
      x.strokeStyle = 'rgba(255,214,120,.16)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, w); x.lineTo(w, 0); x.stroke();
      x.fillStyle = 'rgba(240,245,250,.45)'; x.font = '18px sans-serif'; for (let i = 0; i < n; i += 5) x.fillText(String(i), i * st + 4, 20);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: mat, roughness: 0.95, envMapIntensity: 0.25 }));
    m.position.y = Y; m.receiveShadow = true; desk.add(m);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), M(0x8d97a6, { roughness: 1 })); under.position.y = Y - 0.4; under.receiveShadow = true; desk.add(under);
  }
  const tube = (pts, r, m) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); return shade(new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(24, pts.length * 12), r, 10, false), m)); };
  let props = null;
  function setProps(b) {
    if (props) { desk.remove(props); dispose(props); }
    props = new THREE.Group(); desk.add(props);
    const [bw, bd] = b.size, L = -bw / 2, F = bd / 2;
    const usb = b.parts.find(p => /usb/.test(p.kind) && !/HDMI/.test(p.name));
    if (usb && usb.at[0] < 0) { // USB cable lying unplugged in front of the port, curling away
      const ux = usb.at[0] - usb.sz[0] / 2, uz = usb.at[1], big = usb.kind === 'usb', plugW = big ? 30 : 22, plugH = big ? 11 : 7;
      const plug = new THREE.Group(); plug.position.set(ux - 34, Y, uz);
      plug.add(rbox(plugW, plugH, plugH + 4, 2.5, MAT.cream, 0, 0, 0));
      plug.add(box(10, plugH * 0.7, plugH * 0.9, MAT.metal, plugW / 2 + 4, plugH * 0.15, 0));
      props.add(plug);
      props.add(tube([[ux - 34 - plugW / 2, Y + plugH / 2, uz], [ux - 70, Y + 2.5, uz + 6], [ux - 110, Y + 2.5, uz + 40], [ux - 150, Y + 2.5, uz + 95], [ux - 230, Y + 2.5, uz + 140]], 2.4, MAT.cream));
    }
    // jumper wires with black Dupont housings
    [[0xd62828, 0], [0x1f6feb, 9], [0xf2c14e, 18]].forEach(([c, o]) => {
      const m = M(c, { roughness: 0.45 }), x0 = -L + 25 + o * 0.6, z0 = -bd / 2 - 30 - o;
      props.add(tube([[x0, Y + 1.3, z0], [x0 + 25, Y + 1.3, z0 - 18 - o], [x0 + 60, Y + 1.3, z0 - 8], [x0 + 85, Y + 1.3, z0 - 30 - o]], 0.9, m));
      for (const [px, pz] of [[x0, z0], [x0 + 85, z0 - 30 - o]]) { const h = box(14, 2.6, 2.6, MAT.plastic, px - 7, Y, pz); h.rotation.y = 0.3; props.add(h); }
    });
    // multimeter probes
    [[MAT.red, 0], [MAT.black, 14]].forEach(([m, o]) => {
      const g = new THREE.Group(); g.position.set(-L + 60, Y + 5, -bd / 2 - 75 - o); g.rotation.y = -0.55;
      const body = cyl(4.5, 70, m, 0, 0, 0, 24, 3.6); body.rotation.z = Math.PI / 2; body.position.set(0, 0, 0); g.add(body);
      const guard = cyl(6.5, 3, m, 0, 0, 0, 24); guard.rotation.z = Math.PI / 2; guard.position.set(-34, 0, 0); g.add(guard);
      const tip = cyl(0.6, 18, MAT.metal, 0, 0, 0, 12, 0.1); tip.rotation.z = Math.PI / 2; tip.position.set(-46, 0, 0); g.add(tip);
      props.add(g); props.add(tube([[-L + 60 + 30, Y + 4, -bd / 2 - 75 - o + 18], [-L + 140, Y + 2, -bd / 2 - 110 - o], [-L + 260, Y + 2, -bd / 2 - 120 - o]], 1.8, m));
    });
    // a mini breadboard and a loose 5 mm LED
    const bbTex = canvasTex('bb', 512, 340, (x, w, h) => {
      x.fillStyle = '#f3f2ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#e6e3da'; x.fillRect(0, h * 0.46, w, h * 0.08);
      x.fillStyle = '#d33'; x.fillRect(6, 10, w - 12, 3); x.fillStyle = '#26e'; x.fillRect(6, h - 13, w - 12, 3);
      x.fillStyle = '#3a3a3a'; for (let i = 0; i < 17; i++) for (let j = 0; j < 10; j++) x.fillRect(22 + i * 28, (j < 5 ? 40 : h * 0.56) + (j % 5) * 22, 8, 8);
    });
    const bb = shade(new THREE.Mesh(new THREE.BoxGeometry(47, 8.5, 35), [MAT.white, MAT.white, new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.7 }), MAT.white, MAT.white, MAT.white]));
    bb.position.set(-L + 50, Y + 4.25, F + 45); bb.rotation.y = -0.35; props.add(bb);
    const lm = M(0xff3b3b, { transparent: true, opacity: 0.88, roughness: 0.1, emissive: lin(0x550000) });
    const led = new THREE.Group();
    led.add(cyl(2.5, 5.5, lm, 0, 1.2, 0, 24), cyl(2.9, 1, lm, 0, 0.6, 0, 24));
    const dome = shade(new THREE.Mesh(new THREE.SphereGeometry(2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lm)); dome.position.y = 6.7; led.add(dome);
    led.add(tube([[-0.8, 1, 0], [-1, -2, 0], [-1.2, -26, 0]], 0.25, MAT.tin), tube([[0.8, 1, 0], [1, -2, 0], [1.2, -22, 0]], 0.25, MAT.tin));
    led.rotation.set(0, 0.8, Math.PI / 2); led.position.set(L - 25, Y + 3, F + 25); props.add(led);
  }

  // numbered label sprite
  function label(n) {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(20,33,61,.35)'; x.beginPath(); x.arc(48, 51, 40, 0, 7); x.fill();
    x.fillStyle = '#F79C0C'; x.beginPath(); x.arc(48, 47, 38, 0, 7); x.fill();
    x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#14213D'; x.font = 'bold 42px Cairo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 48, 50);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.renderOrder = 10; s.scale.set(4.4, 4.4, 1); return s;
  }

  // ---------------------------------------------------------------- building a board
  const dispose = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.isSprite) m.material.map.dispose(); });
  function buildBoard(b) {
    const r = new THREE.Group(), list = [];
    const [bw, bd] = b.size, shape = boardShape(b);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false, curveSegments: 8 }); geo.rotateX(Math.PI / 2); // shape y → world z, board from y 0 down to −1.6
    r.add(shade(new THREE.Mesh(geo, M(new THREE.Color(b.pcb).getHex(), { roughness: 0.7 }))));
    const tg = new THREE.ShapeGeometry(shape, 8); tg.rotateX(-Math.PI / 2); tg.scale(1, 1, -1); // same mapping, facing up
    { const uv = tg.attributes.uv, pos = tg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + bw / 2) / bw, 1 - (pos.getZ(i) + bd / 2) / bd); }
    const top = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: surface(b), roughness: 0.45, metalness: 0, envMapIntensity: 0.45, side: THREE.DoubleSide }));
    top.position.y = 0.02; top.receiveShadow = true; r.add(top);
    // underside: solder joints of the through-hole parts, seen in the bottom view
    b.parts.filter(p => p.kind === 'header' || p.kind === 'dip' || p.kind === 'pins2').forEach(p => { const n = Math.max(2, Math.round(p.sz[0] / 2.54)), rows = Math.max(1, Math.round(p.sz[2] / 2.54)); for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) r.add(cyl(0.75, 0.5, MAT.tin, p.at[0] - p.sz[0] / 2 + (i + 0.5) * p.sz[0] / n, -2.1, p.at[1] - p.sz[2] / 2 + (j + 0.5) * p.sz[2] / rows, 10, 0.4)); });
    holes(b).forEach(([x, z]) => r.add(cyl(1.6, 1.7, MAT.hole, x, -1.64, z, 20)));
    const onPins = b.parts.some(p => p.kind === 'header' && p.sz[1] < 4);
    const [ha, hb] = [bw / 2 - 4, bd / 2 - 3]; if (!onPins) [[-ha, -hb], [ha, -hb], [-ha, hb], [ha, hb]].forEach(([x, z]) => r.add(cyl(2, 5, MAT.rubber, x, Y, z, 16))); // rubber feet
    smd(b, r);
    b.parts.forEach((p, i) => {
      const g = model(p); g.position.set(p.at[0], 0, p.at[1]);
      g.traverse(o => { if (o.isMesh) o.userData.idx = i; });
      const l = label(i + 1); l.position.set(p.at[0], p.sz[1] + 6, p.at[1]);
      r.add(g, l); list.push({ g, l, home: g.position.clone() });
    });
    return { r, list };
  }

  let board = null, root = null, items = [], labelsOn = true, sel = -1, fly = null, mode = 'view', asm = null;
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const outline = new THREE.BoxHelper(undefined, 0xf79c0c); outline.visible = false; scene.add(outline);

  function setBoard(b) {
    if (root) { scene.remove(root); dispose(root); }
    board = b; sel = -1; outline.visible = false; mode = 'view'; asm = null;
    const built = buildBoard(b); root = built.r; items = built.list;
    items.forEach(it => (it.l.visible = labelsOn));
    scene.add(root); if (opt.bare) { if (props) { desk.remove(props); dispose(props); props = null; } } else setProps(b);
    view('iso', true);
  }

  function camTo(pos, target, instant) { fly = { pos, target, t: instant ? 1 : 0 }; if (instant) { cam.position.copy(pos); ctl.target.copy(target); } }
  function view(v, instant) {
    if (!board) return;
    const r = Math.hypot(...board.size) * 2.6 + 20, bd = board.size[1];
    const P = { iso: [-0.5, 0.62, 0.78], top: [0, 1, 0.001], bottom: [0, -1, 0.001], front: [0, 0.28, 1] }[v] || [-0.5, 0.62, 0.78];
    ctl.maxPolarAngle = v === 'bottom' ? Math.PI : Math.PI * 0.49;
    desk.visible = v !== 'bottom';
    const tz = v === 'iso' ? -bd * 0.3 : v === 'front' ? 0 : -bd * 0.12; // aim behind the board so it sits below the title card
    camTo(new THREE.Vector3(P[0] * r, P[1] * r, P[2] * r + tz), new THREE.Vector3(0, v === 'bottom' ? -2 : v === 'front' ? 8 : 1, tz), instant);
  }
  function focus(i) {
    const it = items[i]; if (!it) return;
    desk.visible = true; ctl.maxPolarAngle = Math.PI * 0.49;
    sel = i; outline.setFromObject(it.g); outline.visible = true;
    const p = it.g.position, r = Math.max(26, Math.max(...board.parts[i].sz) * 2.8);
    camTo(new THREE.Vector3(p.x - r * 0.45, r * 0.85, p.z + r * 0.85), new THREE.Vector3(p.x, board.parts[i].sz[1] / 2, p.z), false);
  }
  function setLabels(on) { labelsOn = on; items.forEach((it, k) => (it.l.visible = on && mode !== 'quiz' && !(asm && !asm.placed[k]))); }

  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam);
    const objs = []; root.traverse(o => { if (o.isMesh && o.userData.idx !== undefined) objs.push(o); });
    const hit = ray.intersectObjects(objs)[0];
    if (hit) return hit.object.userData.idx;
    if (asm) { // a click on the bare board: the nearest empty footprint
      const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt = new THREE.Vector3();
      if (ray.ray.intersectPlane(pl, pt)) { let best = -1, bd = 1e9; board.parts.forEach((p, i) => { if (asm.placed[i]) return; const d = Math.hypot(p.at[0] - pt.x, p.at[1] - pt.z); if (d < bd) { bd = d; best = i; } }); return bd < 14 ? -2 - best : null; }
    }
    return null;
  }
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => (down = [e.clientX, e.clientY]));
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const i = pick(e);
    if (asm) return asmClick(i);
    if (i !== null && i >= 0) { if (mode !== 'quiz' && !opt.noFocus) focus(i); opt.onPick && opt.onPick(i); }
  });
  // hover: pointer cursor and a slight lift of the part under the mouse
  let hov = -1;
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.buttons || !root) return;
    const i = pick(e), n = i !== null && i >= 0 ? i : -1;
    renderer.domElement.style.cursor = n >= 0 || (asm && i !== null) ? 'pointer' : 'grab';
    if (n === hov) return;
    if (hov >= 0 && items[hov]) items[hov].g.scale.setScalar(1);
    hov = n; if (hov >= 0 && mode === 'view') items[hov].g.scale.setScalar(1.05);
  });

  // ---- assembly: parts wait in a tray; pick one, then click its footprint ----
  function startAssembly() {
    mode = 'asm'; ctl.autoRotate = false; desk.visible = true;
    const [bw, bd] = board.size, rows = Math.ceil(items.length / 4);
    asm = { placed: board.parts.map(() => false), held: -1, ghosts: [] };
    const tray = rbox(4 * 16 + 8, 2, rows * 16 + 8, 3, M(0x2f3a4a, { roughness: 0.7 }), bw / 2 + 46, Y, -bd / 2 + 6 + (rows - 1) * 8);
    root.add(tray); asm.ghosts.push(tray);
    items.forEach((it, i) => {
      it.tray = new THREE.Vector3(bw / 2 + 22 + (i % 4) * 16, Y + 2, -bd / 2 + 6 + Math.floor(i / 4) * 16);
      it.target = it.tray.clone(); it.l.visible = false;
      const p = board.parts[i];
      const gh = box(p.sz[0], 0.08, p.sz[2], new THREE.MeshBasicMaterial({ color: 0xF79C0C, transparent: true, opacity: 0.5 }), p.at[0], 0.05, p.at[1]);
      root.add(gh); asm.ghosts.push(gh); it.ghost = gh;
    });
    camTo(new THREE.Vector3(bw * 0.4, Math.max(...board.size) * 1.9 + 40, bd * 1.5 + 30), new THREE.Vector3(bw * 0.32, 0, 0), false);
    opt.onAsm && opt.onAsm({ placed: 0, total: items.length, msg: 'اختر قطعة من الصينية على اليمين.' });
  }
  function asmClick(i) {
    if (i === null) return;
    const placedN = () => asm.placed.filter(Boolean).length;
    if (i >= 0 && !asm.placed[i]) { // pick from tray
      asm.held = i; items.forEach((it, k) => { if (!asm.placed[k]) it.target = it.tray.clone(); });
      items[i].target = items[i].tray.clone().add(new THREE.Vector3(0, 10, 0));
      opt.onAsm && opt.onAsm({ placed: placedN(), total: items.length, msg: 'ممسك: ' + board.parts[i].name + '. اضغط على مكانها المرسوم على اللوحة.', held: i });
      return;
    }
    const slot = i <= -2 ? -2 - i : null;
    if (asm.held < 0 || slot === null) return;
    if (slot === asm.held) {
      asm.placed[slot] = true; items[slot].target = items[slot].home.clone(); items[slot].ghost.visible = false; items[slot].solder = 1; asm.held = -1;
      const n = placedN();
      opt.onAsm && opt.onAsm({ placed: n, total: items.length, ok: true, msg: n === items.length ? 'اكتملت اللوحة! كل القطع في أماكنها ولُحمت.' : 'لُحمت في مكانها ✓ اختر القطعة التالية.' });
    } else opt.onAsm && opt.onAsm({ placed: placedN(), total: items.length, bad: true, msg: 'ليس هذا مكانها. هذا مكان: ' + board.parts[slot].name + '.' });
  }
  function stopModes() { mode = 'view'; if (asm) { asm.ghosts.forEach(g => root.remove(g)); items.forEach(it => { it.target = it.home.clone(); }); asm = null; } setLabels(labelsOn); view('iso'); }

  // glow a part (correct answer, solder) or tint it red (wrong answer), then give it back its own materials
  function tint(it, rgb, k) {
    if (!it.orig) { it.orig = new Map(); it.g.traverse(o => { if (o.isMesh) it.orig.set(o, o.material); }); }
    it.orig.forEach((m, o) => { if (Array.isArray(m) || !m.emissive) return; if (o.material === m) o.material = m.clone(); o.material.emissive.setRGB(...rgb); o.material.emissiveIntensity = k; });
  }
  function untint(it) { if (it.orig) { it.orig.forEach((m, o) => { if (o.material !== m) o.material.dispose(); o.material = m; }); it.orig = null; } }

  // ---- loop ----
  const clock = new THREE.Clock(), ticks = []; let onScreen = true;
  new IntersectionObserver(e => (onScreen = e[0].isIntersecting)).observe(host);
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!onScreen) return;
    if (fly && fly.t < 1) { fly.t = Math.min(1, fly.t + dt * 2.2); const k = fly.t === 1 ? 1 : 0.12; cam.position.lerp(fly.pos, k); ctl.target.lerp(fly.target, k); }
    items.forEach(it => {
      if (it.target) it.g.position.lerp(it.target, Math.min(1, dt * 8));
      if (it.solder > 0) { it.solder -= dt * 1.5; if (it.solder > 0) tint(it, it.bad ? [1, 0.1, 0.1] : [1, 0.6, 0.1], it.solder * 0.9); else { untint(it); it.bad = false; } }
    });
    if (sel >= 0 && outline.visible) outline.setFromObject(items[sel].g);
    ticks.forEach(f => f(dt));
    ctl.update(); renderer.render(scene, cam);
  }
  frame();
  new ResizeObserver(() => { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); }).observe(host);

  // small pictures of every board for the picker, drawn once with a second, tiny renderer
  function thumbs(list, cb) {
    const tr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    tr.setSize(240, 160); tr.outputEncoding = THREE.sRGBEncoding; tr.toneMapping = THREE.ACESFilmicToneMapping;
    const ts = new THREE.Scene(); ts.environment = scene.environment;
    ts.add(new THREE.HemisphereLight(0xf4f6ff, 0x5a6270, 0.75)); const s2 = new THREE.DirectionalLight(0xfff4e6, 1.3); s2.position.copy(sun.position); ts.add(s2);
    const tc = new THREE.PerspectiveCamera(30, 1.5, 1, 2000);
    let k = 0;
    const next = () => {
      if (k >= list.length) { tr.dispose(); tr.forceContextLoss(); return; }
      const b = list[k++], { r, list: its } = buildBoard(b);
      its.forEach(it => (it.l.visible = false)); r.children.forEach(c => { if (c.geometry && c.geometry.type === 'CylinderGeometry' && c.position.y < -3) c.visible = false; }); ts.add(r);
      const d = Math.hypot(...b.size) * 1.3 + 8; tc.position.set(-0.45 * d, 0.7 * d, 0.6 * d); tc.lookAt(0, 0, 0);
      tr.render(ts, tc); cb(b.id, tr.domElement.toDataURL('image/png'));
      ts.remove(r); dispose(r);
      setTimeout(next, 30);
    };
    setTimeout(next, 300);
  }

  return {
    setBoard, view, focus, setLabels, thumbs,
    rotate(on) { ctl.autoRotate = on; },
    quiz(on) { mode = on ? 'quiz' : 'view'; outline.visible = false; setLabels(labelsOn); },
    flash(i, ok) { const it = items[i]; if (!it) return; it.solder = 1; it.bad = !ok; },
    startAssembly, stopModes,
    // for scenes built on top of this desk (js/ard-3d.js)
    scene, cam, ctl, renderer, camTo, Y, kit: { M, MAT, lin, box, cyl, rbox, tube, shade, canvasTex }, onFrame: f => ticks.push(f),
    get board() { return board; },
  };
};
