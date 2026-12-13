// أكاديمية Arduino: the 3D bench. The real Uno model from js/robo-3d.js, a breadboard behind it, and every lesson part
// built from primitives: LEDs that glow with PWM, a button you press with the mouse, a knob you turn by dragging,
// a light sensor under a lamp, a buzzer that pulses, a servo horn, an ultrasonic sensor with a moving obstacle,
// and a DC motor turning a wheel. Jumper wires run from the exact Uno pin to the breadboard hole. One unit = 1 mm.
window.ArdBench = function (host, opt) {
  opt = opt || {};
  const C = window.ArdCourse;
  const V = window.RoboView(host, { bare: true, noFocus: true });
  V.setBoard(window.ROBO_BOARDS.find(b => b.id === 'uno')); V.setLabels(false);
  const { scene, cam, ctl, renderer, Y } = V, { M, MAT, lin, box, cyl, rbox, tube, canvasTex } = V.kit;
  const T = THREE;

  // ---------------------------------------------------------------- geometry of the bench
  const BZ = -84, TOP = Y + 9;                                       // breadboard centre z, its top surface
  const colX = c => (c - 14.5) * 2.54;
  const rowZ = r => BZ + (r < 5 ? -13.97 + r * 2.54 : 3.81 + (r - 5) * 2.54);
  const RAIL = { gnd: BZ - 19.05, '5v': BZ - 21.59 };                // far rails: blue minus, red plus
  const hole = (c, r) => new T.Vector3(colX(c), TOP, rowZ(r));
  const railHole = (k, c) => new T.Vector3(colX(c), TOP, RAIL[k]);
  // Uno header holes, matched to the silkscreen names (js/robo-3d.js SILK.uno)
  const DIG = ['AREF', 'GND3', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0'];
  const PWR = ['IOREF', 'RST', '3V3', '5V', 'GND', 'GND2', 'VIN'], ANA = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  const snap = (x, x0, w, n) => { const p = w / n; return x0 - w / 2 + (Math.round((x - (x0 - w / 2)) / p - 0.5) + 0.5) * p; };
  function pinPos(name) {
    name = name.replace(/^b:/, '').replace(/^D/, '');
    let i = DIG.indexOf(name); if (i >= 0) return new T.Vector3(snap(-13 + (i + 0.5) * 2.75, 9, 44, 17), 8.5, -24.5);
    i = PWR.indexOf(name); if (i >= 0) return new T.Vector3(snap(-13 + (i + 0.5) * 20 / 7, -3, 20, 8), 8.5, 24.5);
    i = ANA.indexOf(name); if (i >= 0) return new T.Vector3(14.5 + (i + 0.5) * 2.5, 8.5, 24.5);
    return new T.Vector3();
  }

  // ---------------------------------------------------------------- helpers
  const add = (g, ...o) => (o.forEach(x => g.add(x)), g);
  const glowTex = canvasTex('glow', 128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  function glow(color, size) { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: new T.Color(color), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.scale.set(size, size, 1); s.renderOrder = 5; return s; }
  function textSprite(text, bg, fg, h) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '700 44px "Segoe UI", Arial, sans-serif';
    const w = Math.ceil(x.measureText(text).width) + 36; c.width = w; c.height = 64;
    x.font = '700 44px "Segoe UI", Arial, sans-serif'; x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, 60, 18); x.fill();
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 34);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(h * w / 64, h, 1); s.renderOrder = 12; return s;
  }
  const leg = (a, b, lift) => tube([[a.x, a.y - 1.5, a.z], [a.x, a.y + lift * 0.6, a.z], [(a.x + b.x) / 2, a.y + lift, (a.z + b.z) / 2], [b.x, b.y + lift * 0.6, b.z], [b.x, b.y - 1.5, b.z]], 0.3, MAT.tin);
  const WIRE = { 'b:5V': 0xd62828, 'b:GND': 0x1d1d1f, 'b:GND2': 0x1d1d1f, 'b:GND3': 0x1d1d1f };
  const SIG = [0xf2a03d, 0x2f7de1, 0x2fbf71, 0xf5d547, 0x9b5de5, 0xf0f0f0, 0x00b4d8, 0xff6fae];
  const wireColor = w => WIRE[w[0]] ?? (w[1] === 'r:5v' || /:vcc$/.test(w[0]) ? 0xd62828 : w[1] === 'r:gnd' || /:gnd$/.test(w[0]) ? 0x1d1d1f : SIG[(parseInt(w[0].replace(/\D/g, ''), 10) || 0) % SIG.length]);

  // ---------------------------------------------------------------- the breadboard (built once)
  {
    const tex = canvasTex('bb830', 1680, 1120, (x, w, h) => {
      const s = w / 84, P = (mx, mz) => [(mx + 42) * s, (mz + 28) * s];
      x.fillStyle = '#f4f3ef'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e4e1d8'; const [, cy] = P(0, -1.9); x.fillRect(0, cy, w, 3.8 * s);
      const line = (z, c) => { x.fillStyle = c; const [, y] = P(0, z); x.fillRect(4 * s, y - 0.25 * s, w - 8 * s, 0.5 * s); };
      line(-17.6, '#2f6fd6'); line(-23.1, '#d63a3a'); line(17.6, '#2f6fd6'); line(23.1, '#d63a3a');
      x.fillStyle = '#2e2f33';
      const sq = (mx, mz) => { const [px, py] = P(mx, mz); x.fillRect(px - 0.55 * s, py - 0.55 * s, 1.1 * s, 1.1 * s); };
      for (let c = 0; c < 30; c++) for (let r = 0; r < 10; r++) sq(colX(c), rowZ(r) - BZ);
      for (let c = 0; c < 30; c++) if (c % 6 !== 5) for (const z of [-19.05, -21.59, 19.05, 21.59]) sq(colX(c), z);
      x.fillStyle = '#8a8c93'; x.font = `600 ${1.5 * s}px "Segoe UI", Arial`; x.textAlign = 'center';
      for (let c = 0; c < 30; c += 5) { const [px, py] = P(colX(c), -16.3); x.fillText(String(c + 1), px, py); }
      'abcde'.split('').forEach((l, r) => { const [px, py] = P(-40.5, rowZ(r) - BZ + 0.5); x.fillText(l, px, py); });
      x.fillStyle = '#d63a3a'; x.font = `800 ${2 * s}px Arial`; { const [px, py] = P(-40.5, -21); x.fillText('+', px, py); }
      x.fillStyle = '#2f6fd6'; { const [px, py] = P(-40.5, -18.3); x.fillText('−', px, py); }
    });
    const top = new T.MeshStandardMaterial({ map: tex, roughness: 0.75 }), side = M(0xeceae4, { roughness: 0.7 });
    const bb = new T.Mesh(new T.BoxGeometry(84, 9, 56), [side, side, top, side, side, side]);
    bb.position.set(0, Y + 4.5, BZ); bb.castShadow = bb.receiveShadow = true; scene.add(bb);
    // USB cable plugged in: the board is powered from the computer
    const plug = new T.Group(); plug.position.set(-29 - 8 - 13, 0, -15);
    add(plug, rbox(26, 11, 13, 2.5, MAT.cream, 0, 0, 0), box(10, 8, 9.5, MAT.metal, 15, 1.5, 0)); scene.add(plug);
    scene.add(tube([[-63, 5.5, -15], [-85, 1, -10], [-120, Y + 2.4, 10], [-170, Y + 2.4, 60], [-260, Y + 2.4, 90]], 2.4, MAT.cream));
  }
  // the two lights on the Uno itself
  const boardLed = (x, z, c) => { const g = glow(c, 9); g.position.set(x, 2, z); scene.add(g); const m = box(2, 0.8, 1.4, M(c, { emissive: lin(c), emissiveIntensity: 0 }), x, 0, z); scene.add(m); return { g, m }; };
  const LED_L = boardLed(-5, -17, 0xffb020), LED_ON = boardLed(21, -6, 0x22c55e);
  LED_ON.g.material.opacity = 0.7; LED_ON.m.material.emissiveIntensity = 2;

  // ---------------------------------------------------------------- parts
  const live = {};       // per lesson part: what the update step animates
  const pickables = [];  // meshes the mouse can press or turn
  function resistor(a, b, bands) {
    const g = new T.Group(), mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b), h = 3.2;
    const body = new T.Group(); body.position.set(mid.x, TOP + h, mid.z); body.lookAt(b.x, TOP + h, b.z);
    const cylZ = (r, l, m, z) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, l, 18), m); o.rotation.x = Math.PI / 2; o.position.z = z; o.castShadow = true; return o; };
    body.add(cylZ(1.15, 6.2, M(0xd9c7a0, { roughness: 0.5 }), 0), cylZ(1.3, 1.2, M(0xd9c7a0), -2.9), cylZ(1.3, 1.2, M(0xd9c7a0), 2.9));
    bands.forEach((c, i) => body.add(cylZ(1.2, 0.55, M(c, { roughness: 0.4 }), -2.1 + i * 1.25 + (i === 3 ? 0.7 : 0))));
    g.add(body, leg(a, b, h + 0.2));
    if (len < 7) body.scale.setScalar(Math.max(0.75, len / 7));
    return g;
  }
  const R220 = [0xd12c2c, 0xd12c2c, 0x7a4a1c, 0xc9a646], R10K = [0x7a4a1c, 0x111111, 0xf28c28, 0xc9a646];
  function shortWire(a, b, color) { return tube([[a.x, a.y - 1, a.z], [a.x, a.y + 1.3, a.z], [b.x, b.y + 1.3, b.z], [b.x, b.y - 1, b.z]], 0.42, M(color, { roughness: 0.5 })); }

  const BUILD = {
    led(id, P, g) {
      const c = P.col, a = hole(c, 2), k = hole(c + 1, 2), x = (a.x + k.x) / 2, mat = M(P.color, { transparent: true, opacity: 0.82, roughness: 0.12, emissive: lin(P.color), emissiveIntensity: 0 });
      const top = 13;
      add(g, cyl(2.5, 5.6, mat, x, TOP + top - 6.2, a.z, 24), cyl(2.9, 1, mat, x, TOP + top - 6.8, a.z, 24));
      const dome = new T.Mesh(new T.SphereGeometry(2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat); dome.position.set(x, TOP + top - 0.6, a.z); g.add(dome);
      g.add(tube([[x - 0.8, TOP + top - 6.8, a.z], [a.x, TOP + 3, a.z], [a.x, TOP - 1.5, a.z]], 0.28, MAT.tin), tube([[x + 0.8, TOP + top - 6.8, a.z], [k.x, TOP + 3, k.z], [k.x, TOP - 1.5, k.z]], 0.28, MAT.tin));
      const gl = glow(P.color, 26); gl.position.set(x, TOP + top - 2, a.z); g.add(gl);
      g.add(resistor(hole(c + 1, 0), railHole('gnd', c + 1), R220));
      live[id] = { mat, gl, lvl: 0 };
    },
    btn(id, P, g) {
      const c = P.col, x = colX(c + 1), z = rowZ(2);
      add(g, box(6.2, 3.4, 6.2, MAT.black, x, TOP, z), box(6.6, 0.3, 6.6, MAT.steel, x, TOP + 3.4, z));
      for (const dx of [-2.54, 2.54]) for (const dz of [-2.2, 2.2]) g.add(box(0.5, 2, 0.5, MAT.tin, x + dx, TOP - 1.5, z + dz));
      const cap = cyl(1.8, 2.4, M(0xf79c0c, { roughness: 0.4, emissive: lin(0xf79c0c), emissiveIntensity: 0 }), x, TOP + 3.6, z, 24); g.add(cap);
      cap.userData.act = 'btn'; pickables.push(cap);
      g.add(shortWire(hole(c + 2, 0), railHole('gnd', c + 2), 0x1d1d1f));
      live[id] = { cap, y: cap.position.y };
    },
    buz(id, P, g) {
      const c = P.col, x = (colX(c) + colX(c + 3)) / 2, z = rowZ(2), body = new T.Group(); body.position.set(x, TOP + 1, z);
      add(body, cyl(6, 8.5, M(0x16171a, { roughness: 0.55 }), 0, 0, 0, 32), cyl(1, 0.2, MAT.hole, 0, 8.5, 0, 16));
      const plus = textSprite('+', 'rgba(0,0,0,0)', '#e8e8e8', 2.6); plus.position.set(-3.6, 9.6, 0); body.add(plus);
      g.add(body, tube([[colX(c), TOP + 1, z], [colX(c), TOP - 1.5, z]], 0.3, MAT.tin), tube([[colX(c + 3), TOP + 1, z], [colX(c + 3), TOP - 1.5, z]], 0.3, MAT.tin));
      const rings = [0, 1, 2].map(i => { const r = new T.Mesh(new T.TorusGeometry(6.5, 0.25, 6, 40), new T.MeshBasicMaterial({ color: 0xf79c0c, transparent: true, opacity: 0 })); r.rotation.x = Math.PI / 2; r.position.set(x, TOP + 9.6, z); r.userData.ph = i / 3; g.add(r); return r; });
      g.add(shortWire(hole(c + 3, 0), railHole('gnd', c + 3), 0x1d1d1f));
      live[id] = { body, rings, on: false };
    },
    pot(id, P, g) {
      const c = P.col, x = colX(c + 1), z = rowZ(3) - 1;
      add(g, rbox(10, 6, 10, 1, M(0x1f5fbf, { roughness: 0.45 }), x, TOP + 2.5, z));
      for (let i = 0; i < 3; i++) g.add(tube([[colX(c + i), TOP + 2.6, z + 4], [colX(c + i), TOP + 1, rowZ(4)], [colX(c + i), TOP - 1.5, rowZ(4)]], 0.35, MAT.tin));
      const knob = new T.Group(); knob.position.set(x, TOP + 8.5, z);
      const k = cyl(3.6, 7, M(0xf2f2ee, { roughness: 0.5 }), 0, 0, 0, 28); knob.add(k, box(0.9, 0.4, 3.4, M(0xf79c0c), 0, 7, -1.5));
      k.userData.act = 'pot'; k.userData.id = id; pickables.push(k); g.add(knob);
      g.add(shortWire(hole(c, 0), railHole('5v', c), 0xd62828), shortWire(hole(c + 2, 0), railHole('gnd', c + 2), 0x1d1d1f));
      live[id] = { knob };
    },
    ldr(id, P, g) {
      const c = P.col, x = (colX(c) + colX(c + 1)) / 2, z = rowZ(2), hgt = 8;
      const face = canvasTex('ldr', 128, 128, (q, w) => { q.fillStyle = '#e9d6a8'; q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fill(); q.strokeStyle = '#b5482a'; q.lineWidth = 8; q.beginPath(); for (let i = 0; i < 6; i++) { const y = 22 + i * 17; q.moveTo(i % 2 ? 100 : 28, y); q.lineTo(i % 2 ? 28 : 100, y); q.lineTo(i % 2 ? 28 : 100, y + 17); } q.stroke(); });
      const disc = cyl(2.6, 1.4, M(0xd8c79a), x, TOP + hgt, z, 24); g.add(disc);
      const f = new T.Mesh(new T.CircleGeometry(2.55, 24).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: face, roughness: 0.4 })); f.position.set(x, TOP + hgt + 1.42, z); g.add(f);
      g.add(tube([[x - 0.9, TOP + hgt, z], [colX(c), TOP + 2, z], [colX(c), TOP - 1.5, z]], 0.28, MAT.tin), tube([[x + 0.9, TOP + hgt, z], [colX(c + 1), TOP + 2, z], [colX(c + 1), TOP - 1.5, z]], 0.28, MAT.tin));
      g.add(resistor(hole(c + 1, 1), railHole('gnd', c + 1), R10K), shortWire(hole(c, 0), railHole('5v', c), 0xd62828));
      // desk lamp above it: its beam shows how much light the sensor sees
      const lamp = new T.Group(); lamp.position.set(x + 8, TOP + 46, z - 4);
      const shade = cyl(7, 9, M(0x2d3340, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0, 28, 4); add(lamp, shade);
      shade.userData.act = 'lamp'; pickables.push(shade); disc.userData.act = 'hand'; pickables.push(disc);
      const hand = new T.Group(), skin = M(0xd9a27e, { roughness: 0.7 }); hand.position.set(x - 2, TOP + hgt + 30, z + 2);
      add(hand, rbox(13, 4, 15, 2, skin, 0, 0, 0)); for (let f = 0; f < 4; f++) hand.add(cyl(1.4, 11, skin, -4.5 + f * 3, 1.6, -12, 12)).children.slice(-1)[0].rotation.x = Math.PI / 2;
      hand.add(cyl(1.5, 8, skin, 7.5, 1.6, -3, 12)); hand.children.slice(-1)[0].rotation.z = Math.PI / 2.4; hand.visible = false; g.add(hand);
      const bulb = new T.Mesh(new T.SphereGeometry(3.4, 18, 10), M(0xfff1c2, { emissive: lin(0xffe08a), emissiveIntensity: 1 })); bulb.position.y = -0.5; lamp.add(bulb);
      const beam = new T.Mesh(new T.ConeGeometry(16, 40, 32, 1, true), new T.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
      beam.position.set(-4, -20, 2); beam.rotation.z = -0.2; lamp.add(beam);
      g.add(lamp, tube([[x + 8, TOP + 51, z - 4], [x + 20, TOP + 62, z - 10], [x + 34, TOP + 40, z - 14], [x + 34, Y, z - 14]], 1, M(0x2d3340)));
      live[id] = { beam, bulb, hand, hy: TOP + hgt + 3.5 };
    },
    sonar(id, P, g) {
      const c = P.col, x = (colX(c) + colX(c + 3)) / 2, z = rowZ(3), h0 = TOP + 4;
      const pcb = new T.Group(); pcb.position.set(x, h0, z);
      add(pcb, box(45, 20, 1.6, M(0x1d63c9, { roughness: 0.55 }), 0, 0, 0));
      const tx = canvasTex('srf', 256, 256, (q, w) => { q.fillStyle = '#1a1b1e'; q.fillRect(0, 0, w, w); q.strokeStyle = '#3a3c42'; q.lineWidth = 3; for (let i = 0; i < w; i += 12) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i, w); q.stroke(); q.beginPath(); q.moveTo(0, i); q.lineTo(w, i); q.stroke(); } });
      for (const dx of [-13, 13]) {
        const can = new T.Mesh(new T.CylinderGeometry(8, 8, 12, 32, 1, true), MAT.metal); can.rotation.x = Math.PI / 2; can.position.set(dx, 10, -6.8); can.castShadow = true; pcb.add(can);
        const mesh = new T.Mesh(new T.CircleGeometry(7.8, 32), new T.MeshStandardMaterial({ map: tx, roughness: 0.9 })); mesh.position.set(dx, 10, -12.82); mesh.rotation.y = Math.PI; pcb.add(mesh);
      }
      pcb.add(rbox(10, 3.5, 3, 1.4, MAT.metal, 0, 15.5, -0.8));
      const lbl = textSprite('HC-SR04', 'rgba(0,0,0,0)', '#e9eef7', 2.4); lbl.position.set(0, 3.2, -1.4); pcb.add(lbl);
      for (let i = 0; i < 4; i++) g.add(box(0.64, 6, 0.64, MAT.gold, colX(c + i), TOP - 1.5, z));
      g.add(pcb, shortWire(hole(c, 0), railHole('5v', c), 0xd62828), shortWire(hole(c + 3, 0), railHole('gnd', c + 3), 0x1d1d1f));
      const wall = new T.Group(), wood = M(0xc08a52, { roughness: 0.8 });
      const plank = rbox(56, 34, 10, 2, wood, 0, Y, 0); add(wall, plank); plank.userData.act = 'wall'; pickables.push(plank);
      const tag = textSprite('50 cm', '#14213D', '#ffffff', 6); tag.position.set(0, Y + 42, 0); wall.add(tag);
      wall.position.set(x, 0, z - 40); g.add(wall);
      const waves = [0, 1, 2].map(i => { const r = new T.Mesh(new T.TorusGeometry(10, 0.35, 6, 40, Math.PI * 0.7), new T.MeshBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0 })); r.rotation.set(Math.PI / 2, 0, Math.PI * 1.15 + Math.PI); r.position.set(x, h0 + 10, z - 12); r.userData.ph = i / 3; g.add(r); return r; });
      live[id] = { wall, tag, waves, x, z, cm: -1 };
    },
    servo(id, P, g) {
      const s = new T.Group(); s.position.set(-74, Y, BZ - 6);
      const blue = M(0x2a62c9, { roughness: 0.45 });
      add(s, rbox(12.4, 22.5, 23, 1, blue, 0, 0, 0), box(12.4, 2.4, 32, blue, 0, 15.5, 0), cyl(5.8, 4, blue, 0, 22.5, -5.5, 28), cyl(2.3, 3.5, MAT.white, 0, 26, -5.5, 18));
      const horn = new T.Group(); horn.position.set(0, 29.5, -5.5);
      add(horn, cyl(3.4, 2.2, MAT.white, 0, 0, 0, 24), box(3.6, 2.2, 18, MAT.white, 0, 0, 8)); horn.children[1].position.z = 8;
      const tip = cyl(1.8, 2.2, MAT.white, 0, 0, 17); horn.add(tip);
      s.add(horn);
      const lbl = textSprite('SG90', 'rgba(0,0,0,0)', '#ffffff', 3); lbl.position.set(6.4, 11, 0); s.add(lbl);
      g.add(s);
      const cz = BZ + 22, cx = -50; // the 3-pin plug lying on the desk, from which jumpers go on
      g.add(rbox(8, 2.6, 3, 0.4, MAT.plastic, cx, Y, cz));
      [[0x6b3b1e, 2.54], [0xd62828, 0], [0xf28c28, -2.54]].forEach(([col, o]) => g.add(tube([[-74 + o * 0.6, Y + 6, BZ + 5.5], [-74 + o, Y + 1.5, BZ + 12], [cx - 6, Y + 1.5, cz + o * 0.3], [cx - 3.5, Y + 1.3, cz + o * 0.3]], 0.45, M(col))));
      // its red and brown leads go on to the breadboard rails, like any 5V part
      g.add(tube([[cx, Y + 2.6, cz], [cx, Y + 14, cz - 4], [colX(0) - 4, TOP + 12, RAIL['5v'] + 6], [colX(0), TOP + 4, RAIL['5v']], [colX(0), TOP - 1, RAIL['5v']]], 0.6, M(0xd62828)));
      g.add(tube([[cx + 2.54, Y + 2.6, cz], [cx + 2.54, Y + 12, cz - 4], [colX(1) - 4, TOP + 10, RAIL.gnd + 6], [colX(1), TOP + 4, RAIL.gnd], [colX(1), TOP - 1, RAIL.gnd]], 0.6, M(0x6b3b1e)));
      live[id] = { horn, a: 90, cx, cz };
    },
    motor(id, P, g) {
      const m = new T.Group(); m.position.set(76, Y, BZ + 6);
      add(m, box(43, 1.6, 43, M(0xb3202a, { roughness: 0.55 }), 0, 4, 0));
      for (const [x, z] of [[-19, -19], [19, -19], [-19, 19], [19, 19]]) m.add(cyl(1.6, 4, MAT.steel, x, 0, z, 12));
      const hs = new T.Group(); hs.position.set(0, 5.6, -4); for (let i = 0; i < 9; i++) hs.add(box(1.4, 15, 24, M(0x1b1c20, { metalness: 0.5, roughness: 0.4 }), -11 + i * 2.75, 0, 0)); m.add(hs);
      for (const sx of [-1, 1]) m.add(box(8, 8, 15, M(0x2563c9), sx * 18, 5.6, -10));
      m.add(box(15, 8, 8, M(0x2563c9), 8, 5.6, 16));
      for (let i = 0; i < 6; i++) m.add(box(0.64, 7, 0.64, MAT.gold, -14 + i * 2.54, 5.6, 17));
      const lbl = textSprite('L298N', 'rgba(0,0,0,0)', '#ffffff', 3.4); lbl.position.set(-10, 8, 12); m.add(lbl);
      g.add(m);
      const mot = new T.Group(); mot.position.set(76, Y, BZ - 52);
      add(mot, rbox(22, 19, 46, 2, M(0xf2c230, { roughness: 0.5 }), 0, 0, 0), cyl(9, 26, M(0xc9ccd2, { metalness: 0.8, roughness: 0.3 }), 0, 0, 0));
      mot.children[1].rotation.z = Math.PI / 2; mot.children[1].position.set(-20, 9.5, 14);
      const wheel = new T.Group(); wheel.position.set(17, 33, -6);
      const tire = new T.Mesh(new T.TorusGeometry(26, 7, 16, 48), M(0x1d1e22, { roughness: 0.9 })); tire.rotation.y = Math.PI / 2; wheel.add(tire);
      const rim = new T.Mesh(new T.CylinderGeometry(22, 22, 9, 40), M(0xf2c230, { roughness: 0.45 })); rim.rotation.z = Math.PI / 2; wheel.add(rim);
      for (let i = 0; i < 6; i++) { const sp = box(10, 2.4, 40, M(0x1d1e22), 0, -1.2, 0); sp.position.set(5, 0, 0); sp.rotation.x = i * Math.PI / 3; wheel.add(sp); }
      mot.add(wheel); g.add(mot);
      [[0xd62828, -3], [0x1d1d1f, 3]].forEach(([c, o]) => g.add(tube([[76 + o, Y + 4, BZ - 29], [76 + o * 2, Y + 3, BZ - 18], [76 + 18 + o, Y + 10, BZ - 6]], 0.6, M(c))));
      live[id] = { wheel, spin: 0, speed: 0 };
    },
  };
  // terminal → 3D point where its jumper lands
  function termPos(t) {
    if (t.startsWith('b:')) return pinPos(t);
    if (t === 'r:gnd' || t === 'r:5v') return railHole(t === 'r:gnd' ? 'gnd' : '5v', t === 'r:gnd' ? 1 : 0);
    const [id, pin] = t.split(':'), P = C.PARTS[id], c = P.col;
    // jumpers land on the back row, behind the part, so the part stays in view
    if (P.kind === 'led' || P.kind === 'btn' || P.kind === 'buz') return hole(c, 0);
    if (P.kind === 'pot' || P.kind === 'ldr') return hole(c + 1, 0);
    if (P.kind === 'sonar') return hole(c + (pin === 'trig' ? 1 : 2), 4);
    if (P.kind === 'servo') { const L = live[id] || { cx: -50, cz: BZ + 22 }, o = { gnd: 2.54, vcc: 0, sig: -2.54 }[pin]; return new T.Vector3(L.cx + o, Y + 2.6, L.cz); }
    if (P.kind === 'motor') { const o = { ena: 0, in1: 1, in2: 2, gnd: 5 }[pin]; return new T.Vector3(76 - 14 + o * 2.54, Y + 9.6, BZ + 6 + 17); }
    return new T.Vector3();
  }
  // a jumper wire with Dupont housings, arching over whatever lies between
  function jumper(w) {
    const g = new T.Group(), a = termPos(w[0]), b = termPos(w[1] === 'r:gnd' || w[1] === 'r:5v' ? w[1] : w[1]);
    const end = (p, onBoard) => { const y0 = onBoard ? p.y : p.y + 0.5; g.add(box(2.6, 12, 2.6, MAT.plastic, p.x, y0, p.z)); return new T.Vector3(p.x, y0 + 12, p.z); };
    const ta = end(a, true), tb = end(b, false), d = ta.distanceTo(tb), up = Math.max(ta.y, tb.y) + 10 + d * 0.22;
    const mat = M(wireColor(w), { roughness: 0.45, emissive: lin(0xf79c0c), emissiveIntensity: 0 });
    const tb2 = tube([[ta.x, ta.y - 1, ta.z], [ta.x, ta.y + 6, ta.z], [ta.x + (tb.x - ta.x) * 0.3, up, ta.z + (tb.z - ta.z) * 0.3], [ta.x + (tb.x - ta.x) * 0.7, up, ta.z + (tb.z - ta.z) * 0.7], [tb.x, tb.y + 6, tb.z], [tb.x, tb.y - 1, tb.z]], 0.85, mat);
    g.add(tb2);
    const tag = textSprite(C.PIN_NAME(w[0]), '#14213D', '#ffffff', 4.2); tag.position.set(a.x, a.y + 22, a.z); g.add(tag);
    g.userData = { mat, key: w[0] + '|' + w[1], drop: 1 };
    return g;
  }

  // ---------------------------------------------------------------- lesson setup
  let group = null, wires = {}, lesson = null, trayPick = [], trayMesh = null;
  const partG = {};
  // the built-in L light, named for lesson 1 where it is the only "part"
  const tagL = textSprite('لمبة L المدمجة · الرجل 13', '#F79C0C', '#14213D', 4.4); tagL.position.set(-5, 16, -17); tagL.visible = false; scene.add(tagL);
  // parts not yet placed wait in a tray on the desk in front of the board; a click flies them onto the breadboard
  const TRAY = { x0: -18, step: 30, z: 50 };
  function toTray(id, slot) {
    const g = partG[id]; g.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(g), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
    const s = Math.min(1, 25 / Math.max(sz.x, sz.z));
    const tx = TRAY.x0 + (slot % 3) * TRAY.step, tz = TRAY.z + Math.floor(slot / 3) * 30;
    g.scale.setScalar(s); g.position.set(tx - c.x * s, Y + 2.2 - b.min.y * s, tz - c.z * s);
    g.userData.home = true;
    g.traverse(o => { if (o.isMesh) { o.userData.place = id; trayPick.push(o); } });
  }
  function place(id, animate) {
    const g = partG[id]; if (!g || !g.userData.home) return;
    delete g.userData.home; trayPick = trayPick.filter(o => o.userData.place !== id); g.traverse(o => delete o.userData.place);
    if (animate) g.userData.fly = { k: 0, p0: g.position.clone(), s0: g.scale.x };
    else { g.position.set(0, 0, 0); g.scale.setScalar(1); }
    if (trayMesh && !Object.values(partG).some(x => x.userData.home)) { group.remove(trayMesh); trayMesh = null; }
  }
  const inputs = { pressed: {}, knob: { pot: 0.5, ldr: 0.8 }, dist: 50 };
  // the room around the bench: what the light sensor really sees is the sun through the window plus the desk lamp,
  // unless a hand covers it. The scene darkens with the time of day.
  const env = { time: 'day', lamp: true, hand: false }, SUN = { day: 0.62, dusk: 0.28, night: 0.02 }, SKY = { day: 1, dusk: 0.55, night: 0.2 };
  const LIGHTS = []; scene.traverse(o => o.isLight && LIGHTS.push([o, o.intensity])); const BG = scene.background.clone();
  function applyEnv() {
    const ldr = lesson && lesson.parts.includes('ldr'), k = ldr ? SKY[env.time] : 1;
    LIGHTS.forEach(([l, i]) => (l.intensity = i * k)); scene.background.copy(BG).multiplyScalar(k); if (scene.fog) scene.fog.color.copy(scene.background);
    if (ldr) setInput('ldr', env.hand ? 0.03 : Math.min(1, SUN[env.time] + (env.lamp ? 0.36 : 0)));
  }
  function setEnv(k, v) { env[k] = v; applyEnv(); opt.onEnv && opt.onEnv(k, v, env); }
  function setLesson(L, wired, placed) {
    if (group) { scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    group = new T.Group(); scene.add(group); lesson = L; wires = {}; pickables.length = 0; trayPick = []; trayMesh = null;
    Object.keys(live).forEach(k => delete live[k]); Object.keys(partG).forEach(k => delete partG[k]);
    let slot = 0;
    (L.parts || []).forEach(id => {
      const P = C.PARTS[id], g = new T.Group(); BUILD[P.kind](id, P, g); group.add(g); partG[id] = g;
      if (placed && !placed.has(id)) toTray(id, slot++);
    });
    if (slot) {
      const n = Math.min(slot, 3), rows = Math.ceil(slot / 3), w = n * TRAY.step + 6, cx = TRAY.x0 + (n - 1) * TRAY.step / 2, cz = TRAY.z + (rows - 1) * 15;
      trayMesh = new T.Group(); add(trayMesh, rbox(w, 2.2, rows * 30 + 6, 3, M(0x2a3550, { roughness: 0.6 }), cx, Y, cz));
      const t = textSprite('صندوق القطع: اضغط قطعة لتركيبها', '#14213D', '#ffffff', 4.6); t.position.set(cx, Y + 34, TRAY.z + 6); trayMesh.add(t);
      group.add(trayMesh);
    }
    tagL.visible = !(L.parts || []).length;
    Object.assign(env, { time: 'day', lamp: true, hand: false }); applyEnv();
    C.bench(L).wires.filter(w => w[2] === 'j' && wired.has(w[0] + '|' + w[1])).forEach(w => addWire(w, false));
    view(slot > 3 ? 'far' : L.parts && L.parts.some(p => p === 'srv' || p === 'mot') ? 'wide' : 'iso');
  }
  function addWire(w, animate) {
    const g = jumper(w); if (!animate) g.userData.drop = 0; g.position.y = g.userData.drop * 18; group.add(g); wires[g.userData.key] = g;
  }
  function removeWire(key) { const g = wires[key]; if (g) { group.remove(g); delete wires[key]; } }
  function highlight(key) { Object.values(wires).forEach(g => (g.userData.mat.emissiveIntensity = g.userData.key === key ? 0.9 : 0)); }
  function view(v) {
    const P = { iso: [[-90, 225, 185], [4, 0, -28]], wide: [[-150, 300, 230], [0, 0, -45]], far: [[-140, 360, 300], [8, 0, -22]], top: [[0, 330, -38], [0, 0, -40]], board: [[-50, 110, 95], [0, 0, -6]], bench: [[-18, 92, -18], [0, 0, -86]] }[v] || null;
    if (P) V.camTo(new T.Vector3(...P[0]), new T.Vector3(...P[1]), false);
  }

  // ---------------------------------------------------------------- mouse: press the button, turn the knob
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  let act = null;
  renderer.domElement.addEventListener('pointerdown', e => {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam);
    const tp = ray.intersectObjects(trayPick)[0]; if (tp) { opt.onPlace && opt.onPlace(tp.object.userData.place); return; }
    const hit = ray.intersectObjects(pickables)[0]; if (!hit) return;
    const kind = hit.object.userData.act;
    if (kind === 'lamp' || kind === 'hand') { setEnv(kind, !env[kind]); return; }
    act = { kind, id: hit.object.userData.id, y: e.clientY, v: kind === 'wall' ? inputs.dist : inputs.knob[hit.object.userData.id] };
    ctl.enabled = false; renderer.domElement.setPointerCapture(e.pointerId);
    if (act.kind === 'btn') setInput('btn', true);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!act) { // cursor hint
      const r = renderer.domElement.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, cam);
      if (!e.buttons && (pickables.length || trayPick.length)) renderer.domElement.style.cursor = ray.intersectObjects([...trayPick, ...pickables])[0] ? 'pointer' : 'grab';
      return;
    }
    if (act.kind === 'pot') setInput(act.id, Math.max(0, Math.min(1, act.v + (act.y - e.clientY) / 160)));
    if (act.kind === 'wall') setInput('dist', Math.round(Math.max(3, Math.min(200, act.v + (act.y - e.clientY) * 0.9))));
  });
  const release = () => { if (!act) return; if (act.kind === 'btn') setInput('btn', false); act = null; ctl.enabled = true; };
  renderer.domElement.addEventListener('pointerup', release); renderer.domElement.addEventListener('pointercancel', release);
  function setInput(k, v) {
    if (k === 'btn') inputs.pressed.btn = v; else if (k === 'dist') inputs.dist = v; else inputs.knob[k] = v;
    opt.onInput && opt.onInput(k, v);
  }

  // ---------------------------------------------------------------- live update from the simulation
  let audio = null, osc = null, gain = null; const sound = { on: true };
  function buzz(on) {
    if (!sound.on) on = false;
    if (on && !audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); osc = audio.createOscillator(); gain = audio.createGain(); osc.type = 'square'; osc.frequency.value = 2300; gain.gain.value = 0; osc.connect(gain).connect(audio.destination); osc.start(); } catch (e) { audio = null; } }
    if (gain) gain.gain.setTargetAtTime(on ? 0.025 : 0, audio.currentTime, 0.008);
  }
  let F = null, running = false;
  function update(frame, run) { F = frame; running = run; }
  V.onFrame(dt => {
    const out = (F && F.out) || {}, st = (F && F.parts) || {}, t = performance.now() / 1000;
    const l = running && (out[13] || 0) > 0; LED_L.m.material.emissiveIntensity = l ? 3 : 0; LED_L.g.material.opacity = l ? 0.9 : 0;
    let anyBuzz = false;
    for (const id in live) {
      const L = live[id], s = st[id] || {}, kind = C.PARTS[id].kind;
      if (kind === 'led') { const want = running && s.on ? 0.15 + 0.85 * (s.level ?? 1) : 0; L.lvl += (want - L.lvl) * Math.min(1, dt * 30); L.mat.emissiveIntensity = L.lvl * 3.2; L.gl.material.opacity = L.lvl * 0.95; }
      else if (kind === 'btn') { const p = !!inputs.pressed.btn; L.cap.position.y += ((p ? L.y - 0.9 : L.y) - L.cap.position.y) * Math.min(1, dt * 25); L.cap.material.emissiveIntensity = p ? 0.6 : 0; }
      else if (kind === 'buz') { const on = running && s.on; anyBuzz = anyBuzz || on; L.body.position.x += 0; L.body.scale.setScalar(on ? 1 + Math.sin(t * 90) * 0.012 : 1); L.rings.forEach(r => { const k = (t * 1.6 + r.userData.ph) % 1; r.scale.setScalar(1 + k * 1.6); r.material.opacity = on ? (1 - k) * 0.7 : 0; }); }
      else if (kind === 'pot') L.knob.rotation.y = (0.5 - inputs.knob[id]) * Math.PI * 1.5;
      else if (kind === 'ldr') { L.beam.material.opacity += ((env.lamp ? 0.26 : 0) - L.beam.material.opacity) * Math.min(1, dt * 12); L.bulb.material.emissiveIntensity = env.lamp ? 1.7 : 0.05;
        L.hand.visible = env.hand || L.hand.position.y < L.hy + 25; L.hand.position.y += ((env.hand ? L.hy : L.hy + 30) - L.hand.position.y) * Math.min(1, dt * 10); }
      else if (kind === 'sonar') {
        const cm = inputs.dist; if (cm !== L.cm) { L.cm = cm; L.tag.material.map.dispose(); const n = textSprite(Math.round(cm) + ' cm', '#14213D', '#ffffff', 6); L.tag.material = n.material; L.tag.scale.copy(n.scale); }
        L.wall.position.z += ((L.z - 22 - cm * 1.4) - L.wall.position.z) * Math.min(1, dt * 10);
        const pw = running && s.powered; L.waves.forEach(r => { const k = (t * 1.2 + r.userData.ph) % 1, reach = (cm * 1.4 + 12) / 10; r.scale.setScalar(1 + k * reach); r.position.z = L.z - 12 - k * cm * 1.4 * 0.95; r.material.opacity = pw ? (1 - k) * 0.6 : 0; });
      } else if (kind === 'servo') { const want = running && s.on && s.angle != null ? s.angle : L.a; L.a += (want - L.a) * Math.min(1, dt * 9); L.horn.rotation.y = (L.a - 90) * Math.PI / 180; }
      else if (kind === 'motor') { const want = running ? s.speed || 0 : 0; L.speed += (want - L.speed) * Math.min(1, dt * 4); L.wheel.rotation.x -= L.speed * dt * 14; }
    }
    buzz(anyBuzz);
    for (const id in partG) { const g = partG[id], f = g.userData.fly; if (!f) continue;
      f.k = Math.min(1, f.k + dt * 1.5); const e = f.k * f.k * (3 - 2 * f.k);
      g.position.copy(f.p0).multiplyScalar(1 - e); g.position.y += Math.sin(Math.PI * e) * 45; g.scale.setScalar(f.s0 + (1 - f.s0) * e);
      if (f.k >= 1) delete g.userData.fly; }
    for (const k in wires) { const g = wires[k]; if (g.userData.drop > 0) { g.userData.drop = Math.max(0, g.userData.drop - dt * 3.2); g.position.y = g.userData.drop * g.userData.drop * 18; } }
  });

  // a picture of the bench for the report: render now, read the canvas in the same frame
  function photo(w) { renderer.render(scene, cam); const c = renderer.domElement; if (!w || c.width <= w) return c.toDataURL('image/jpeg', 0.88); const k = document.createElement('canvas'); k.width = w; k.height = Math.round(c.height * w / c.width); k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); return k.toDataURL('image/jpeg', 0.8); }
  return { env, setEnv, snap: photo, setLesson, place, addWire, removeWire, highlight, view, update, inputs, setInput, sound, pinPos };
};
