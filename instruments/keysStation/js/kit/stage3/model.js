// The Stage 3 88 at its true size (1282 by 342 by 121 mm): a red metal case, 88 keys with the pitch stick
// and the wheel to their left, on a Z stand, with a triple pedal and a control pedal on the floor.
import * as THREE from 'three';
import { KEY, LONG } from '../../rig.js';
import { box, canvasTexture, Face, Keybed, MAT, slab, std, tube, V, word } from '../../room3d.js';
import { rig } from './data.js';

const FLOOR = -rig.height, A = -rig.size[0] / 2, B = -A, NOSE = LONG + 0.010, BACK = NOSE - rig.size[1], UNDER = -0.080, LEFT = rig.keysAt - 26 * KEY, RIGHT = rig.keysAt + 26 * KEY;
const RED = std({ color: 0xa01c20, roughness: 0.42, metalness: 0.15 }), WOOD = std({ color: 0xb98753, roughness: 0.5 }), STONE = std({ color: 0x8d8f92, roughness: 0.7 }), TOP = [[-0.004, 0.0165], [BACK + 0.006, 0.0345]];

export function build() {
  const G = new THREE.Group(), at = new THREE.Group(), keys = new Keybed({ lo: rig.lo, hi: rig.hi, keysAt: rig.keysAt }), add = (...m) => G.add(...m); at.add(keys.group); add(at);
  // the case: a tray, the part under the panel, and what stands left and right of the keys
  add(slab([[-0.02, UNDER], [NOSE, UNDER], [NOSE, -0.022], [NOSE - 0.004, -0.018], [-0.02, -0.018]], A, B, RED, 0.002), slab([[-0.002, UNDER], [-0.002, 0.0145], TOP[0].map((v, i) => v - i * 0.0008), [TOP[1][0], TOP[1][1] - 0.0008], [BACK, 0.029], [BACK, UNDER + 0.012], [BACK + 0.02, UNDER]], A, B, RED, 0.002));
  const cheek = [[-0.004, -0.03], [NOSE, -0.03], [NOSE, -0.002], [NOSE - 0.006, 0.004], [-0.004, 0.0145]]; add(slab(cheek, A, LEFT - 0.0012, RED, 0.0015), slab(cheek, RIGHT + 0.0012, B, RED, 0.0015), box(RIGHT - LEFT, 0.0015, 0.003, std({ color: 0x7c1418, roughness: 0.9 }), rig.keysAt, 0.0015, -0.0005));   // red felt behind the keys
  const face = new Face(G, A + 0.002, B - 0.002, TOP[0], TOP[1]);
  // pitch stick and wheel share the narrow strip left of the lowest key
  const mid = (A + LEFT) / 2, stick = new THREE.Group(), wheel = new THREE.Group(); stick.position.set(mid - 0.010, 0.0085, 0.044); const lever = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.034, 6, 14).rotateX(Math.PI / 2).translate(0, 0.004, 0.018), WOOD); lever.castShadow = true; stick.add(lever, box(0.006, 0.008, 0.006, MAT.black, 0, -0.001, 0)); add(stick, box(0.015, 0.0012, 0.052, MAT.black, mid - 0.010, 0.0082, 0.062));
  wheel.position.set(mid + 0.0095, -0.011, 0.064); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.0105, 40).rotateZ(Math.PI / 2), STONE), dent = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10), MAT.black); disc.castShadow = true; dent.position.y = 0.0232; dent.scale.set(1, 0.6, 1); wheel.add(disc, dent); add(wheel, box(0.0135, 0.0012, 0.049, MAT.black, mid + 0.0095, 0.0078, 0.064));
  // the back: jacks, and the name in plain letters
  for (const [xs, r, m] of [[[0.47, 0.44, 0.40, 0.375, 0.34, 0.315, 0.27, 0.235, 0.20, -0.36, -0.385], 0.0055, MAT.alloy], [[0.165, 0.13], 0.0085, MAT.steel]]) for (const x of xs) add(tube(V(-x, -0.02, BACK + 0.001), V(-x, -0.02, BACK - 0.003), r, m)); add(box(0.05, 0.028, 0.003, MAT.black, 0.43, -0.022, BACK));
  const name = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.045), std({ transparent: true, roughness: 0.5, map: canvasTexture(1024, 128, (g, w, h) => word(g, 'nord stage 3', w / 2, h / 2, 96, '#f2f2f2', '400', 'center')) })); name.position.set(0.13, -0.022, BACK - 0.0012); name.rotation.y = Math.PI; add(name);
  for (const x of [-0.52, 0.52]) for (const z of [BACK + 0.04, NOSE - 0.03]) add(box(0.035, 0.007, 0.035, MAT.rubber, x, UNDER - 0.0035, z));
  // the stand: from each arm a leg slants back down to a foot on the floor
  const top = UNDER - 0.024, low = FLOOR + 0.02, zb = BACK + 0.03, zf = NOSE - 0.02; for (const x of [-0.42, 0.42]) add(tube(V(x, top, zb), V(x, top, zf), 0.017, MAT.black, true), tube(V(x, top, zf - 0.02), V(x, low, zb), 0.017, MAT.black, true), tube(V(x, low, zb - 0.05), V(x, low, zf + 0.06), 0.017, MAT.black, true), box(0.036, 0.022, 0.03, MAT.rubber, x, low - 0.009, zf + 0.05), box(0.036, 0.022, 0.03, MAT.rubber, x, low - 0.009, zb - 0.04)); add(tube(V(-0.42, low, zb), V(0.42, low, zb), 0.015, MAT.black, true), tube(V(-0.42, top, zb + 0.02), V(0.42, top, zb + 0.02), 0.015, MAT.black, true));
  // the pedals: soft, sostenuto and sustain in one housing; the control pedal to the left
  const pedals = [], P = new THREE.Group(); P.position.set(0.05, FLOOR, 0.10); P.add(slab([[-0.09, 0], [0.04, 0], [0.04, 0.02], [0.0, 0.05], [-0.09, 0.05]], -0.135, 0.135, MAT.black, 0.004), box(0.27, 0.006, 0.17, MAT.rubber, 0, 0.003, 0.06)); for (const x of [-0.085, 0, 0.085]) { const g = new THREE.Group(), blade = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.085, 6, 16).rotateX(Math.PI / 2).scale(1.15, 0.34, 1), MAT.silver); blade.position.set(0, 0, 0.055); blade.castShadow = true; g.position.set(x, 0.03, 0.02); g.add(blade); P.add(g); pedals.push(g); } add(P);
  const E = new THREE.Group(), tread = new THREE.Group(); E.position.set(-0.27, FLOOR, 0.10); E.add(box(0.085, 0.022, 0.24, MAT.black, 0, 0.011, 0)); tread.position.set(0, 0.045, 0); tread.add(box(0.075, 0.010, 0.235, MAT.rubber, 0, 0, 0)); for (let i = -5; i <= 5; i++) tread.add(box(0.07, 0.002, 0.006, MAT.steel, 0, 0.006, i * 0.019)); E.add(tread, box(0.05, 0.03, 0.03, MAT.black, 0, 0.03, 0)); add(E);
  for (const [x0, x1] of [[0.02, -0.25], [-0.27, -0.29]]) { const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x0, FLOOR + 0.015, 0), V(x0 - 0.02, FLOOR + 0.004, -0.12), V(x1, FLOOR + 0.012, -0.26), V(x1, -0.35, BACK - 0.05), V(x1, -0.03, BACK - 0.03), V(x1, -0.02, BACK - 0.003)]), 48, 0.0027, 8), MAT.rubber); c.castShadow = true; add(c); }

  const foot = [0, 0, 0]; let tilt = 0;
  return {
    group: G, manuals: [{ keys, at }], face,
    update(dev, dt) { if (face.material.map) face.material.color.setScalar(0.55);   // under the room's strong lamp the dark gray would look pale
      const w = dev.wheels, k = Math.min(1, dt * 25); stick.rotation.y = 0.3 * (w.bend || 0); wheel.rotation.x = 0.75 - 1.5 * (w.mod || 0); [w.soft, w.sos, w.sustain].forEach((v, i) => { foot[i] += ((v || 0) - foot[i]) * k; pedals[i].rotation.x = 0.17 * foot[i]; }); tilt += ((w.expr ?? 1) - tilt) * k; tread.rotation.x = 0.32 * tilt - 0.2; },
  };
}
