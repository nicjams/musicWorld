// The electric piano in the room: a Stage on four splayed chrome legs or a Suitcase on its speaker cabinet,
// under a rounded lid (Mark I) or a flat one (Mark II and V). All are built once; the version chosen is shown.
import * as THREE from 'three';
import { box, canvasTexture, Keybed, MAT, rand, slab, std, tube, V } from '../../room3d.js';
import { norm } from '../../spec.js';
import { KEY, LONG } from '../../rig.js';
import { MODELS, params, rig } from './data.js';

const HALF = 0.575, KEYS = 43 * KEY / 2, FRONT = LONG + 0.036, BACK = -0.402, BASE = -0.088, FLOOR = -rig.height, RAIL = { w: 1.112, h: 0.0917, y: 0.004, z: -0.004, lean: 0.16 }, PW = 1600, PH = 768, RH = 132;   // the rail is the top strip of the panel
const chrome = std({ color: 0xe4e6ea, roughness: 0.2, metalness: 0.62 }), alu = std({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.9 });

export function build({ dev }) {
  const G = new THREE.Group(), add = (g, ...m) => { for (const o of m) g.add(o); return g; }, only = (test, ...m) => { const g = add(new THREE.Group(), ...m); g.userData.test = test; G.add(g); return g; }, suit = (m) => m.suit, stage = (m) => !m.suit;
  // black tolex: a fine leather-like grain
  const grain = canvasTexture(256, 256, (g) => { const r = rand(3); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = 70 + 120 * r() | 0; g.strokeStyle = `rgba(${v},${v},${v},.55)`; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7 * r() - 3.5, y + 7 * r() - 3.5); g.stroke(); } }); grain.colorSpace = THREE.NoColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(9, 9);
  const tolex = std({ color: 0x18181a, roughness: 0.78, bumpMap: grain, bumpScale: 0.6 }), lid = std({ color: 0x141416, roughness: 0.5, bumpMap: grain, bumpScale: 0.35 }), shell = std({ color: 0x242528, roughness: 0.6 });
  /** A pressed metal corner over the corner of a case; sx, sy, sz say which one. */
  const corner = (x, y, z, sx, sy, sz, s = 0.038) => { const t = 0.0022, m = new THREE.Group(); m.add(box(s, s, t, chrome, x - sx * s / 2, y - sy * s / 2, z), box(t, s, s, chrome, x, y - sy * s / 2, z - sz * s / 2), box(s, t, s, chrome, x - sx * s / 2, y, z - sz * s / 2)); const b = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8), chrome); b.position.set(x, y, z); m.add(b); return m; };

  // ---------------------------------------------------------------- the case around the keys
  const keys = new Keybed(rig), at = new THREE.Group(); at.add(keys.group); G.add(at);
  G.add(slab([[BACK, BASE], [FRONT, BASE], [FRONT, -0.024], [FRONT - 0.006, -0.016], [LONG + 0.003, -0.016], [LONG + 0.003, -0.03], [BACK, -0.03]], -HALF, HALF, tolex, 0.003));
  for (const s of [-1, 1]) { const [a, b] = s < 0 ? [-HALF, -KEYS - 0.001] : [KEYS + 0.001, HALF]; G.add(slab([[-0.02, -0.03], [LONG + 0.012, -0.03], [LONG + 0.012, -0.006], [LONG - 0.004, 0.004], [-0.02, 0.006]], a, b, shell, 0.002)); only((m) => m.rail !== 'five', corner(s * (HALF + 0.001), BASE - 0.001, FRONT + 0.001, s, -1, 1), corner(s * (HALF + 0.001), BASE - 0.001, BACK - 0.001, s, -1, -1)); }
  G.add(slab([[BACK, -0.03], [-0.012, -0.03], [-0.012, 0.004], [-0.024, 0.09], [BACK, 0.09]], -HALF, HALF, tolex, 0.002), box(2 * HALF - 0.004, 0.0035, 0.0035, alu, 0, -0.018, FRONT));
  // the lid
  const round = [[-0.012, 0.094]]; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 2; round.push([-0.012 - 0.062 * (1 - Math.cos(a)), 0.1 + 0.052 * Math.sin(a)]); } round.push([-0.22, 0.156]); for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 2; round.push([BACK + 0.05 - 0.05 * Math.sin(a), 0.1 + 0.052 * Math.cos(a)]); } round.push([BACK, 0.094]);
  only((m) => m.rail !== 'two' && m.rail !== 'five', slab(round, -HALF, HALF, lid, 0.014), box(2 * HALF - 0.002, 0.004, 0.003, alu, 0, 0.0945, -0.0115));
  only((m) => m.rail === 'two', slab([[-0.014, 0.094], [-0.016, 0.142], [-0.024, 0.148], [BACK + 0.008, 0.148], [BACK, 0.142], [BACK, 0.094]], -HALF, HALF, lid, 0.004)); only((m) => m.rail === 'five', slab([[-0.014, 0.094], [-0.03, 0.132], [-0.045, 0.14], [BACK + 0.02, 0.14], [BACK, 0.12], [BACK, 0.094]], -HALF, HALF, shell, 0.006));
  // the name rail: a strip of the panel's picture, with real knobs standing on it
  const R = new THREE.Group(); R.position.set(0, RAIL.y, RAIL.z + 0.0015); R.rotation.x = -RAIL.lean; G.add(R); const plane = new THREE.PlaneGeometry(RAIL.w, RAIL.h).translate(0, RAIL.h / 2, 0), uv = plane.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - RH / PH * (1 - uv.getY(i)));
  const face = new THREE.Mesh(plane, std({ color: 0xffffff, roughness: 0.42, metalness: 0.1 })); face.receiveShadow = true; R.add(face);
  const knobs = [], unit = RAIL.w / PW, knob = (test, px, r, path, mat, h) => { const g = new THREE.Group(), cap = new THREE.Mesh(new THREE.CylinderGeometry(r * unit * 0.86, r * unit, h, 28).rotateX(Math.PI / 2).translate(0, 0, h / 2), mat); cap.castShadow = true; g.add(cap, box(0.0012, r * unit * 0.7, 0.0006, mat === alu ? MAT.black : MAT.white, 0, r * unit * 0.45, h + 0.0002)); g.position.set((px - PW / 2) * unit, RAIL.h * (1 - 64 / RH), 0.0004); g.userData.test = test; R.add(g); knobs.push([g, path]); };
  const old = (m) => m.rail === 'knobs', late = (m) => m.rail === 'sliders'; knob(() => true, 90, 24, 'vol', alu, 0.013); knob(stage, 200, 24, 'boost', alu, 0.013); knob(old, 230, 27, 'bass', MAT.black, 0.008); knob(old, 230, 15, 'treble', alu, 0.016); knob(old, 385, 27, 'vib.speed', MAT.black, 0.008); knob(old, 385, 15, 'vib.depth', alu, 0.016); knob(late, 520, 20, 'vib.speed', alu, 0.013); knob(late, 620, 20, 'vib.depth', alu, 0.013);

  // ---------------------------------------------------------------- what it stands on
  const L = only((m) => stage(m) && m.rail !== 'five'), leg = (x, z) => [V(x * 0.47, BASE, z < 0 ? -0.33 : 0.10), V(x * 0.60, FLOOR + 0.012, z < 0 ? -0.43 : 0.20)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const [a, b] = leg(x, z), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.018, 0.026, 20), MAT.rubber); foot.position.copy(b); foot.castShadow = true; add(L, tube(a, b, 0.0127, chrome), tube(a, a.clone().lerp(b, 0.06), 0.021, alu), foot); }
  { const on = (x, k) => { const [a, b] = leg(x, -1); return a.clone().lerp(b, k); }; for (const x of [-1, 1]) { const a = on(x, 0.62), b = V(-x * 0.10, BASE, -0.20); add(L, tube(a, b, 0.006, chrome), tube(a.clone().add(V(-0.014, 0, 0)), a.clone().add(V(0.014, 0, 0)), 0.016, alu)); } add(L, box(0.26, 0.006, 0.05, alu, 0, BASE - 0.003, -0.20)); }
  { const F = only((m) => m.rail === 'five'); for (const x of [-0.40, 0.40]) add(F, tube(V(x, BASE - 0.01, -0.33), V(x, FLOOR + 0.02, 0.17), 0.014, MAT.black, true), tube(V(x, BASE - 0.01, 0.08), V(x, FLOOR + 0.02, -0.40), 0.014, MAT.black, true), box(0.034, 0.02, 0.45, MAT.black, x, BASE - 0.01, -0.13)); for (const [y, z] of [[FLOOR + 0.02, 0.17], [FLOOR + 0.02, -0.40]]) add(F, tube(V(-0.44, y, z), V(0.44, y, z), 0.014, MAT.black, true)); }   // the folding stand of the Mark V
  const cabTop = BASE - 0.003, cabLow = FLOOR + 0.022, z0 = BACK, z1 = -0.055, mid = (cabTop + cabLow) / 2, high = cabTop - cabLow, C = only(suit, box(2 * HALF, high, z1 - z0, tolex, 0, mid, (z0 + z1) / 2));
  const cloth = std({ roughness: 0.75, metalness: 0.15, map: canvasTexture(1024, 512, (g, w, h) => { const r = rand(12); g.fillStyle = '#b4b8bd'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(${x % 16 ? '60,64,70' : '245,247,250'},.35)`; g.fillRect(x, 0, 2, h); } for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(40,44,50,.22)'; g.fillRect(0, y, w, 1.6); } for (let i = 0; i < 5000; i++) { g.fillStyle = 'rgba(240,243,250,.5)'; g.fillRect(r() * w, r() * h, 2.4, 1.2); } for (const x of [0.27, 0.73]) { const q = g.createRadialGradient(w * x, h / 2, h * 0.1, w * x, h / 2, h * 0.42); q.addColorStop(0, 'rgba(0,0,0,.3)'); q.addColorStop(0.9, 'rgba(0,0,0,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } }) });
  for (const [z, s] of [[z1, 1], [z0, -1]]) { const w = 2 * HALF - 0.09, h = high - 0.09, zz = z + s * 0.002; const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cloth); f.position.set(0, mid, zz); if (s < 0) f.rotation.y = Math.PI; f.receiveShadow = true; add(C, f); for (const y of [-1, 1]) add(C, box(w + 0.012, 0.008, 0.008, alu, 0, mid + y * h / 2, zz)); for (const x of [-1, 1]) add(C, box(0.008, h + 0.012, 0.008, alu, x * w / 2, mid, zz)); for (const x of [-1, 1]) for (const y of [-1, 1]) add(C, corner(x * (HALF + 0.001), y > 0 ? cabTop : cabLow - 0.001, z + s * 0.001, x, y, s, 0.045)); }
  for (const x of [-0.5, 0.5]) for (const z of [z0 + 0.04, z1 - 0.04]) add(C, box(0.03, 0.022, 0.03, MAT.rubber, x, FLOOR + 0.011, z));

  // ---------------------------------------------------------------- the sustain pedal and its rod
  const pedal = new THREE.Group(), foot = new THREE.Group(); pedal.position.set(0.06, FLOOR, 0.02); add(pedal, box(0.078, 0.012, 0.20, MAT.black, 0, 0.006, 0.055), box(0.05, 0.03, 0.02, alu, 0, 0.022, 0.03)); foot.position.set(0, 0.034, 0.03); const plate = slab([[-0.05, 0], [0.02, 0.002], [0.10, -0.002], [0.128, -0.012], [0.128, -0.006], [0.10, 0.005], [0.02, 0.008], [-0.05, 0.006]], -0.026, 0.026, chrome, 0.001); foot.add(plate); pedal.add(foot); G.add(pedal);
  const rod = tube(V(0.06, FLOOR + 0.042, 0.006), V(0.06, BASE, 0.006), 0.0045, chrome); G.add(rod, tube(V(0.06, BASE - 0.03, 0.006), V(0.06, BASE, 0.006), 0.009, alu)); let down = 0, was = null;

  return {
    group: G, manuals: [{ keys, at }], face,
    update(dev, dt) {
      const m = MODELS[dev.p.model]; if (m !== was) { was = m; G.traverse((o) => { if (o.userData.test) o.visible = o.userData.test(m); }); }
      for (const [g, path] of knobs) if (g.visible) g.rotation.z = (135 - 270 * norm(params[path], dev.get(path))) * Math.PI / 180;
      down += ((dev.status?.lift || 0) - down) * Math.min(1, dt * 28); foot.rotation.x = 0.13 * down; rod.position.y = (FLOOR + 0.042 + BASE) / 2 + 0.004 * down;
    },
  };
}
