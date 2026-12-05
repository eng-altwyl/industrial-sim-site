/* Small three.js toolkit for the 3D PLC scenes: stage (lights, floor, camera) + realistic procedural parts.
   Everything a scene adds goes in K.root, which is cleared when the scene changes. */
(function () {
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = (Math.random() * 255) | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

  window.Kit3D = function (el) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2332); scene.fog = new THREE.Fog(0x1b2332, 30, 70);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49;
    scene.add(new THREE.HemisphereLight(0xdde8ff, 0x3b3328, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(8, 14, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    sun.shadow.bias = -0.0005; scene.add(sun);
    new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }).observe(el);

    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o });
    const concrete = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7d8187'; g.fillRect(0, 0, w, h); noise(g, w, h, 6000, 0.12); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, [40, 40]);
    const beltTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1d1f22'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2d31'; g.fillRect(0, 0, 10, h); }, [1, 1]);
    const cardboard = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#b8874f'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, 0.06);
      g.fillStyle = 'rgba(230,205,150,.85)'; g.fillRect(w * 0.42, 0, w * 0.16, h);
      g.fillStyle = '#f4f1ea'; g.fillRect(24, 150, 80, 56); g.fillStyle = '#333'; for (let i = 0; i < 4; i++) g.fillRect(32, 160 + i * 11, 44, 4);
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), std(0xffffff, { map: concrete, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const root = new THREE.Group(); scene.add(root);

    const M = {
      alu: std(0xc3c9d1, { metalness: 0.75, roughness: 0.32 }), steel: std(0x9aa3ad, { metalness: 0.85, roughness: 0.25 }),
      dark: std(0x2d3138, { metalness: 0.4, roughness: 0.6 }), motor: std(0x1f5fa8, { metalness: 0.3, roughness: 0.45 }),
      yellow: std(0xf2c200), orange: std(0xe0661b), red: std(0xc81e1e), green: std(0x2f9e44), grey: std(0x6b7280),
      white: std(0xe5e7eb), road: std(0x2b2f36, { roughness: 0.95 }), wall: std(0x8d8579, { roughness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false }),
      carton: std(0xffffff, { map: cardboard, roughness: 0.85 }), cartonT: std(0xd9a36a, { map: cardboard, roughness: 0.85 }),
      liquid: std(0xe11d48, { transparent: true, opacity: 0.85 }),
    };
    const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
    // One geometry per shape, shared by every mesh and never disposed (bounded by the number of distinct sizes).
    const geos = new Map(), geo = (k, mk) => geos.get(k) || geos.set(k, mk()).get(k);
    const K = {
      scene, camera, controls, root, M, std,
      box: (w, h, d, mat) => mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat),
      cyl: (r, h, mat, seg = 24) => mesh(geo(`c${r},${h},${seg}`, () => new THREE.CylinderGeometry(r, r, h, seg)), mat),
      sph: (r, mat) => mesh(geo(`s${r}`, () => new THREE.SphereGeometry(r, 16, 12)), mat),
      at: (o, x, y, z) => (o.position.set(x, y, z), o),
      add: (o, x = 0, y = 0, z = 0) => (o.position.set(x, y, z), root.add(o), o),
      // Scene switch: free the per-scene materials and textures (shared ones in M and the cardboard map stay).
      clear() {
        const shared = new Set(Object.values(M));
        root.traverse(o => { if (o.material && !shared.has(o.material)) { const t = o.material.map; if (t && t !== cardboard) t.dispose(); o.material.dispose(); } });
        while (root.children.length) root.remove(root.children[0]);
      },
      view(pos, target) { camera.position.set(...pos); controls.target.set(...target); controls.update(); },
      render() { controls.update(); renderer.render(scene, camera); },
    };
    const { box, cyl, at } = K;

    // Conveyor along local x, centred. roll(d) moves the belt texture by d metres.
    K.conveyor = (L, h = 0.8, w = 0.9) => {
      const g = new THREE.Group(), map = beltTex.clone(); map.needsUpdate = true; map.repeat.set(L * 2, 1);
      g.add(at(box(L, 0.04, w, std(0xffffff, { map, roughness: 0.9 })), 0, h - 0.02, 0));
      for (const z of [-w / 2 - 0.03, w / 2 + 0.03]) g.add(at(box(L + 0.12, 0.16, 0.05, M.alu), 0, h - 0.05, z));
      for (const x of [-L / 2, L / 2]) { const r = at(cyl(0.055, w, M.steel), x, h - 0.04, 0); r.rotation.x = Math.PI / 2; g.add(r); }
      const n = Math.max(2, Math.ceil(L / 1.8) + 1);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + 0.25 + (i * (L - 0.5)) / (n - 1);
        for (const z of [-w / 2 + 0.03, w / 2 - 0.03]) { g.add(at(box(0.06, h - 0.12, 0.06, M.alu), x, (h - 0.12) / 2, z)); g.add(at(box(0.16, 0.02, 0.16, M.dark), x, 0.01, z)); }
      }
      const mo = at(cyl(0.11, 0.32, M.motor), L / 2 - 0.25, h - 0.14, w / 2 + 0.25); mo.rotation.x = Math.PI / 2; g.add(mo);
      return { g, roll: d => (map.offset.x -= d * 2) };
    };
    K.lamp = (color, r = 0.07) => {
      const m = std(color, { emissive: color, emissiveIntensity: 0.05, transparent: true, opacity: 0.9, roughness: 0.3 });
      const g = cyl(r, r * 2, m); return { g, set: on => (m.emissiveIntensity = on ? 2.4 : 0.05) };
    };
    K.stack = () => {
      const g = new THREE.Group(), L = {};
      g.add(at(cyl(0.12, 0.04, M.dark), 0, 0.02, 0), at(cyl(0.025, 1.6, M.alu), 0, 0.8, 0));
      [['g', 0x22c55e, 1.68], ['a', 0xf59e0b, 1.83], ['r', 0xef4444, 1.98]].forEach(([k, c, y]) => { L[k] = K.lamp(c); g.add(at(L[k].g, 0, y, 0)); });
      return { g, set: (r, a, gr) => { L.r.set(r); L.a.set(a); L.g.set(gr); } };
    };
    // Through-beam photo sensor across local z (length len) at height y.
    K.sensor = (len, y) => {
      const g = new THREE.Group(), beamM = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.35, depthWrite: false });
      for (const s of [-1, 1]) { g.add(at(cyl(0.02, y + 0.05, M.steel), 0, (y + 0.05) / 2, s * (len / 2 + 0.06))); g.add(at(box(0.07, 0.1, 0.08, s < 0 ? M.yellow : M.red), 0, y, s * len / 2)); }
      const beam = at(new THREE.Mesh(geo(`beam${len}`, () => new THREE.CylinderGeometry(0.007, 0.007, len, 6)), beamM), 0, y, 0); beam.rotation.x = Math.PI / 2; g.add(beam);
      return { g, set: on => { beamM.color.setHex(on ? 0xffe600 : 0xff2020); beamM.opacity = on ? 0.9 : 0.35; } };
    };
    // Pneumatic cylinder along local +x: body from 0 to body, rod sticks out by ext*stroke. Returns head for attaching.
    K.cylinder = (stroke, bore = 0.07, body = stroke + 0.15) => {
      const g = new THREE.Group();
      const b = at(cyl(bore, body, M.alu), body / 2, 0, 0); b.rotation.z = Math.PI / 2; g.add(b);
      g.add(at(box(0.04, bore * 2.4, bore * 2.4, M.dark), 0, 0, 0), at(box(0.04, bore * 2.4, bore * 2.4, M.dark), body, 0, 0));
      const rod = cyl(bore * 0.3, 1, M.steel); rod.rotation.z = Math.PI / 2; g.add(rod);
      const head = new THREE.Group(); g.add(head);
      const set = ext => { const len = 0.05 + ext * stroke; rod.scale.y = len; rod.position.x = body + len / 2; head.position.x = body + len; };
      set(0);
      return { g, head, set };
    };
    // Vertical tank: transparent shell + liquid with level 0..1.
    K.tank = (r, h, color = 0x38bdf8) => {
      const g = new THREE.Group(), liqM = std(color, { transparent: true, opacity: 0.8, roughness: 0.2 });
      g.add(at(mesh(geo(`t${r},${h}`, () => new THREE.CylinderGeometry(r, r, h, 32, 1, true)), std(0xcbd5e1, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })), 0, h / 2, 0));
      g.add(at(cyl(r + 0.03, 0.05, M.steel), 0, 0.025, 0), at(cyl(r + 0.03, 0.05, M.steel), 0, h, 0));
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; g.add(at(box(0.06, 0.5, 0.06, M.steel), Math.cos(a) * r * 0.8, -0.25, Math.sin(a) * r * 0.8)); }
      const liq = cyl(r - 0.02, 1, liqM, 32); g.add(liq);
      const set = (lv, c) => { const v = Math.max(0.001, lv) * (h - 0.06); liq.scale.y = v; liq.position.y = 0.05 + v / 2; if (c !== undefined) liqM.color.setHex(c); };
      set(0);
      return { g, set };
    };
    // Pipe through points; set(flow, color) recolours it.
    K.pipe = (pts, r = 0.05) => {
      const g = new THREE.Group(), mat = std(0x64748b, { metalness: 0.6, roughness: 0.35 });
      for (let i = 1; i < pts.length; i++) {
        const a = new THREE.Vector3(...pts[i - 1]), b = new THREE.Vector3(...pts[i]), len = a.distanceTo(b);
        const m = cyl(r, len, mat, 12); m.position.copy(a).lerp(b, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m);
        g.add(at(K.sph(r * 1.15, mat), ...pts[i]));
      }
      return { g, set: (on, c = 0x38bdf8) => mat.color.setHex(on ? c : 0x64748b) };
    };
    K.valve = () => {
      const g = new THREE.Group(), m = std(0x7f1d1d);
      g.add(K.box(0.18, 0.18, 0.18, m), at(K.box(0.12, 0.16, 0.12, M.dark), 0, 0.17, 0));
      return { g, set: on => m.color.setHex(on ? 0x16a34a : 0x7f1d1d) };
    };
    K.pump = () => {
      const g = new THREE.Group(), m = std(0x1f5fa8);
      const mo = at(cyl(0.16, 0.45, m), 0, 0.25, 0); mo.rotation.z = Math.PI / 2; g.add(mo);
      g.add(at(cyl(0.2, 0.14, M.grey), 0.3, 0.25, 0), at(K.box(0.7, 0.06, 0.4, M.dark), 0.05, 0.03, 0));
      const fan = at(new THREE.Group(), -0.24, 0.25, 0); fan.add(K.box(0.02, 0.26, 0.04, M.alu), K.box(0.02, 0.04, 0.26, M.alu)); g.add(fan);
      return { g, set: (on, dt = 0.016) => { if (on) fan.rotation.x += dt * 30; m.emissive && m.emissive.setHex(on ? 0x0a2850 : 0); } };
    };
    K.carton = (w = 0.5, h = 0.5, d = 0.5, tall) => K.box(w, h, d, tall ? M.cartonT : M.carton);
    K.bottle = () => {
      const g = new THREE.Group(), liqM = M.liquid;
      g.add(at(mesh(geo('bottle', () => new THREE.CylinderGeometry(0.07, 0.07, 0.26, 20, 1, true)), M.glass), 0, 0.13, 0));
      g.add(at(cyl(0.03, 0.06, M.glass), 0, 0.29, 0), at(cyl(0.032, 0.025, M.red), 0, 0.33, 0));
      const liq = cyl(0.064, 1, liqM, 20); g.add(liq);
      const set = f => { const v = Math.max(0.001, f) * 0.24; liq.scale.y = v; liq.position.y = 0.01 + v / 2; };
      set(0);
      return { g, set };
    };
    K.sign = (text, w = 0.6, h = 0.3, bg = '#111827', fg = '#facc15') => {
      const t = canvasTex(256, 128, (g2, W, H) => { g2.fillStyle = bg; g2.fillRect(0, 0, W, H); g2.fillStyle = fg; g2.font = 'bold 64px "IBM Plex Sans Arabic", Cairo, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(text, W / 2, H / 2); });
      return new THREE.Mesh(geo(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)), new THREE.MeshBasicMaterial({ map: t }));
    };
    return K;
  };
})();
