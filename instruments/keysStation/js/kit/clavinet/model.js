// The Clavinet in the room, at its true size on four slanted legs: an E7 in black vinyl under a metal lid, or a D6 with
// its wooden top. The tabs tip, the sliders slide, and the lid comes off to show the strings, which light up as they sound.
import * as THREE from 'three';
import { box, canvasTexture, Keybed, MAT, rand, slab, std, tube, V, word } from '../../room3d.js';
import { KEY, keyX, LONG } from '../../rig.js';
import { HARP, rig } from './data.js';
import { H, LAY, W } from './panel.js';

const HALF = rig.size[0] / 2, FRONT = LONG + 0.018, BACK = FRONT - rig.size[1], BASE = -0.112, FLOOR = -rig.height, DECK = 0.026, LOW = 0.004, U = rig.size[0] / W, KL = rig.keysAt - 17.5 * KEY, KR = rig.keysAt + 17.5 * KEY;   // U: meters per unit of the panel's picture
const chrome = std({ color: 0xdfe1e5, roughness: 0.22, metalness: 0.65 }), alu = std({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.9 });

export function build({ dev }) {
  const G = new THREE.Group(), E7 = new THREE.Group(), D6 = new THREE.Group(), add = (g, ...m) => { for (const o of m) g.add(o); return g; }; G.add(E7, D6);
  const grain = canvasTexture(256, 256, (g) => { const r = rand(5); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4200; i++) { const v = 60 + 130 * r() | 0; g.strokeStyle = `rgba(${v},${v},${v},.6)`; g.lineWidth = 1 + 1.5 * r(); const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9 * r() - 4.5, y + 9 * r() - 4.5); g.stroke(); } }); grain.colorSpace = THREE.NoColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(7, 7);
  const vinyl = std({ color: 0x18181a, roughness: 0.72, bumpMap: grain, bumpScale: 0.7 }), steel = std({ color: 0x17181a, roughness: 0.34, metalness: 0.35 }), dark = std({ color: 0x0d0d0f, roughness: 0.8 });
  const teak = std({ roughness: 0.5, map: canvasTexture(1024, 256, (g, w, h) => { const r = rand(21); g.fillStyle = '#8c5a2d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 230; i++) { g.strokeStyle = r() < 0.6 ? 'rgba(66,36,14,.28)' : 'rgba(210,150,90,.16)'; g.lineWidth = 0.6 + 2.4 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 14 * r() - 7, w * 0.7, y + 14 * r() - 7, w, y + 8 * r() - 4); g.stroke(); } }) });
  { const uv = teak.map; uv.wrapS = uv.wrapT = THREE.RepeatWrapping; uv.repeat.set(3, 1); uv.rotation = Math.PI / 2; }

  // ---------------------------------------------------------------- the case
  const keys = new Keybed(rig), at = new THREE.Group(), x0 = -HALF + 0.018, x1 = HALF - 0.018; at.add(keys.group); G.add(at);
  const round = (y0, y1, z0, z1, r = 0.014) => { const p = []; for (const [cy, cz, a0] of [[y0 + r, z1 - r, -90], [y1 - r, z1 - r, 0], [y1 - r, z0 + r, 90], [y0 + r, z0 + r, 180]]) for (let i = 0; i <= 5; i++) { const a = (a0 + 18 * i) * Math.PI / 180; p.push([cz + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
  for (const s of [-1, 1]) G.add(slab(round(BASE - 0.004, DECK + 0.007, BACK - 0.004, FRONT + 0.012), s < 0 ? -HALF : x1, s < 0 ? x0 : HALF, vinyl, 0.004));
  G.add(slab([[BACK, BASE], [FRONT, BASE], [FRONT, BASE + 0.026], [FRONT - 0.006, BASE + 0.03], [BACK, BASE + 0.03]], x0, x1, vinyl, 0.002), box(x1 - x0, DECK - 0.003 - BASE, 0.012, vinyl, 0, (DECK - 0.003 + BASE) / 2, BACK + 0.006));
  G.add(box(x1 - x0, 0.055, 0.004, steel, 0, BASE + 0.0575, FRONT - 0.008), box(x1 - x0, 0.0025, 0.006, alu, 0, BASE + 0.086, FRONT - 0.008));   // the panel in front of the tuning pins
  { const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 24).rotateX(Math.PI / 2), MAT.black); lock.position.set(KR + 0.10, BASE + 0.058, FRONT - 0.004); G.add(lock, box(0.012, 0.0025, 0.002, alu, KR + 0.10, BASE + 0.058, FRONT - 0.0005)); }
  // the blocks left and right of the keys, and the floor of the case
  const lowBlock = [[-0.004, -0.03], [FRONT - 0.004, -0.03], [FRONT - 0.004, LOW - 0.003], [FRONT - 0.008, LOW], [-0.004, LOW]]; G.add(slab(lowBlock, x0, KL - 0.001, vinyl, 0.001), slab(lowBlock, KR + 0.001, x1, vinyl, 0.001), slab([[BACK + 0.012, -0.03], [0, -0.03], [0, DECK - 0.012], [-0.012, DECK], [BACK + 0.012, DECK]], x0, KL - 0.001, vinyl, 0.001), box(x1 - x0, 0.004, FRONT - BACK - 0.03, dark, 0, -0.078, (FRONT + BACK) / 2));
  for (const [g, name] of [[E7, 'Clavinet E7'], [D6, 'Clavinet D6']]) { const m = std({ transparent: true, roughness: 0.4, metalness: 0.4, map: canvasTexture(512, 96, (c) => word(c, name, 500, 50, 60, '#d9dbdf', 'italic 700', 'right')) }), front = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.032), m), rear = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.049), m); front.position.set(KR - 0.05, BASE + 0.057, FRONT - 0.0055); rear.position.set(-0.36, -0.035, BACK - 0.0008); rear.rotation.y = Math.PI; g.add(front, rear); }
  for (const y of [-0.004, -0.066]) E7.add(box(0.9, 0.003, 0.002, alu, 0, y, BACK - 0.0005));

  // ---------------------------------------------------------------- the lid
  const lid = new THREE.Group(), wood = new THREE.Group(), LX = (KL + x1) / 2 + 0.001, LW = x1 - KL - 0.004, depth = -0.010 - (BACK + 0.012); lid.add(box(LW, 0.003, depth, steel, LX, DECK, BACK + 0.012 + depth / 2)); E7.add(lid); D6.add(wood);
  for (const z of [-0.012, -0.044, -0.080, -0.090]) lid.add(box(LW, 0.0045, 0.0036, alu, LX, DECK + 0.003, z)); for (const [x, z] of [[KL + 0.02, -0.11], [x1 - 0.02, -0.026]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.003, 18), alu); s.position.set(x, DECK + 0.0025, z); lid.add(s); }
  wood.add(box(LW, 0.010, depth, teak, LX, DECK - 0.002, BACK + 0.012 + depth / 2), box(LW, 0.012, 0.003, alu, LX, DECK - 0.002, -0.0085));

  // ---------------------------------------------------------------- the harp under it: strings from the tangents to the tailpiece at the right
  // each string is a narrow ribbon that swells in the middle while it swings
  const TX = x1 - 0.035, Y = -0.024, tail = (n) => -0.235 + 0.19 * (n - 29) / 59, end = (n) => [keyX(rig, n), 0.105], tint = (n) => n < 46 ? [0.42, 0.32, 0.17] : [0.42, 0.44, 0.47], cut = 8, spots = new Float32Array(60 * (cut + 1) * 6), color = new Float32Array(60 * (cut + 1) * 6), faces = [];
  for (let n = 0; n < 60; n++) for (let k = 0; k < cut; k++) { const a = 2 * (n * (cut + 1) + k); faces.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const ribbon = (n, level) => { const [x, z] = end(n), dx = TX - x, dz = tail(n) - z, l = Math.hypot(dx, dz), c = tint(n), o = (n - rig.lo) * (cut + 1) * 6; for (let k = 0; k <= cut; k++) { const t = k / cut, w = 0.00035 + 0.0016 * level * Math.sin(Math.PI * t); for (const e of [0, 1]) { const i = o + 6 * k + 3 * e, q = e ? w : -w; spots[i] = x + dx * t - dz / l * q; spots[i + 1] = Y; spots[i + 2] = z + dz * t + dx / l * q; color[i] = c[0] + 2 * level; color[i + 1] = c[1] + 1.1 * level; color[i + 2] = c[2] + 0.3 * level; } } };
  const harp = new THREE.Group(), wires = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), geo = wires.geometry; for (let n = rig.lo; n <= rig.hi; n++) ribbon(n, 0); geo.setAttribute('position', new THREE.BufferAttribute(spots, 3)); geo.setAttribute('color', new THREE.BufferAttribute(color, 3)); geo.setIndex(faces); harp.add(wires, box(0.012, 0.022, 0.215, alu, TX, Y - 0.004, -0.14));
  /** Where string n is read, m meters from its end. */
  const over = (n, m, y) => { const k = m / HARP.length(n), z = tail(n); return V(TX + (keyX(rig, n) - TX) * k, y, z + (0.105 - z) * k); }; for (let i = 0; i < 6; i++) { const a = 29 + 10 * i, b = a + 9; harp.add(tube(over(a, HARP.center(a), Y + 0.007), over(b, HARP.center(b), Y + 0.007), 0.0045, MAT.black, true), tube(over(a, HARP.bridge, Y - 0.007), over(b, HARP.bridge, Y - 0.007), 0.0045, MAT.black, true)); } G.add(harp);

  // ---------------------------------------------------------------- what shows the panel's picture: the plates, and the tops of the tabs
  const shown = std({ color: 0xffffff, roughness: 0.68 }), pos = [], uv = [], px = (x) => -HALF + x * U;
  const quad = ([x, y, w, h], top, z) => { const a = px(x), b = px(x + w), c = z + h * U, P = [[a, z, x, y], [a, c, x, y + h], [b, c, x + w, y + h], [a, z, x, y], [b, c, x + w, y + h], [b, z, x + w, y]]; for (const [X, Z, p, q] of P) { pos.push(X, top + 0.0008, Z); uv.push(p / W, 1 - q / H); } };
  const zt = -0.016 - 198 * U, zl = 0.026; quad([26, 0, 208, 198], DECK, zt); quad([26, 200, 208, 128], LOW, zl); quad([1364, 200, 250, 124], LOW, zl);
  const face = new THREE.Mesh(new THREE.BufferGeometry(), shown); face.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); face.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); face.geometry.computeVertexNormals(); face.receiveShadow = true; G.add(face);
  const tabs = [], tab = (x, y, w, h, path, near) => { const g = new THREE.BoxGeometry(w * U * 0.94, 0.007, h * U * 0.96), q = g.attributes.uv; for (let i = 0; i < 4; i++) { const k = 8 + i; q.setXY(k, (x - w / 2 + w * q.getX(k)) / W, 1 - (y + h / 2 - h * q.getY(k)) / H); } const m = new THREE.Mesh(g, [MAT.black, MAT.black, shown, MAT.black, MAT.black, MAT.black]); m.castShadow = true; m.position.set(px(x), DECK + 0.0025, zt + y * U); tabs.push([m, path, near]); return m; };
  const T = LAY.tabs; ['brilliant', 'treble', 'medium', 'soft', 'cd', 'ab'].forEach((k, i) => G.add(tab(T.x + T.w / 2 + i * T.gap, T.y + T.h / 2, T.w, T.h, k, i < 4))); E7.add(tab(...LAY.power, 'power', true));
  const grip = (g, x) => { const m = new THREE.Group(); m.add(box(0.017, 0.012, 0.011, alu, 0, 0.012, 0), box(0.003, 0.012, 0.003, MAT.black, 0, 0.004, 0)); m.position.set(px(x), LOW, 0); g.add(m); return m; }, vol = grip(E7, LAY.vol[0]), mute = grip(G, LAY.mute[0]), knob = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.014, 32), MAT.black); knob.castShadow = true; knob.position.set(px(148), LOW + 0.007, zl + 62 * U); knob.add(box(0.0018, 0.001, 0.014, MAT.white, 0, 0.0072, -0.009)); D6.add(knob);

  // ---------------------------------------------------------------- four slanted legs, and a treadle on the floor with its cable
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const a = V(x * 0.50, BASE, z < 0 ? BACK + 0.07 : FRONT - 0.07), b = V(x * 0.565, FLOOR + 0.012, z < 0 ? BACK + 0.015 : FRONT - 0.005), d = b.clone().sub(a), l = d.length(), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0145, l, 20), chrome), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0135, 0.024, 18), MAT.rubber); leg.position.copy(a).addScaledVector(d, 0.5); leg.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); leg.scale.y = -1; leg.scale.x = -1; leg.castShadow = true; foot.position.copy(b); foot.castShadow = true; G.add(leg, foot, tube(a.clone().addScaledVector(d, -0.002), a.clone().addScaledVector(d, 0.022), 0.021, alu)); }
  const pedal = new THREE.Group(), plate = new THREE.Group(); pedal.position.set(0.17, FLOOR, 0.05); pedal.rotation.y = -0.12; pedal.add(box(0.088, 0.03, 0.225, MAT.black, 0, 0.019, 0)); plate.position.set(0, 0.050, 0); plate.add(box(0.082, 0.009, 0.232, alu, 0, 0, 0), box(0.076, 0.004, 0.226, MAT.rubber, 0, 0.006, 0)); for (let i = 0; i < 13; i++) plate.add(box(0.07, 0.0022, 0.007, MAT.black, 0, 0.0088, -0.1 + i * 0.0167)); pedal.add(plate); G.add(pedal);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.20, FLOOR + 0.02, -0.02), V(0.27, FLOOR + 0.012, -0.08), V(0.31, FLOOR + 0.012, -0.18), V(0.27, FLOOR + 0.03, BACK - 0.02), V(0.22, FLOOR + 0.16, BACK - 0.03), V(0.2, -0.3, BACK - 0.025), V(0.2, -0.06, BACK - 0.006)]), 48, 0.0032, 8), MAT.rubber); cable.castShadow = true; G.add(cable);

  let open = 0, tread = 0.4, was = null; const lit = new Set();
  return {
    group: G, manuals: [{ keys, at }], face,
    update(dev, dt) {
      const p = dev.p, s = dev.status?.strings || [], ease = Math.min(1, dt * 18); if (was !== p.model) { was = p.model; E7.visible = !was; D6.visible = !!was; }
      for (const [m, path, near] of tabs) { const goal = (!!dev.get(path) === near ? 1 : -1) * 0.075; m.rotation.x += (goal - m.rotation.x) * ease; }
      vol.position.z = zl + (LAY.vol[1] + (LAY.vol[2] - LAY.vol[1]) * (1 - p.vol / 5) - 200) * U; mute.position.z = zl + (LAY.mute[1] + (LAY.mute[2] - LAY.mute[1]) * p.mute / 10 - 200) * U; knob.rotation.y = (135 - 54 * p.vol) * Math.PI / 180;
      const goal = +!!dev.sget('lid', false); open += (goal - open) * Math.min(1, dt * 6); if (Math.abs(goal - open) < 1e-3) open = goal; for (const g of [lid, wood]) { g.position.set(0, 0.24 * open, -0.11 * open); g.rotation.x = -1.15 * open; } harp.visible = open > 0;   // held up behind, as when somebody looks for a broken string
      tread += ((dev.status?.wah ?? 0.4) - tread) * ease; plate.rotation.x = 0.2 * (0.35 - tread);
      if (!open || !(s.length || lit.size)) return; const on = new Set(); for (let i = 0; i < s.length; i += 2) { on.add(s[i]); lit.add(s[i]); ribbon(s[i], s[i + 1]); } for (const n of lit) if (!on.has(n)) { ribbon(n, 0); lit.delete(n); } geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}
