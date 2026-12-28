// The JP-8000 in the room, 925 x 349 x 113 mm as its manual says: a blue shell that carries the strip of controls
// over the keys and the hand controls beside them, on an X stand, with a sustain pedal.
import * as THREE from 'three';
import { box, Face, Keybed, MAT, slab, std, tube, V } from '../../room3d.js';
import { KEY, LONG } from '../../rig.js';
import { rig } from './data.js';
import { H, STRIP, W } from './panel.js';

const HALF = 29 * KEY / 2, B = HALF + 0.022, A = B - rig.size[0], FRONT = LONG + 0.017, BACK = FRONT - rig.size[1], BASE = -0.062, FLOOR = -rig.height;
const shell = std({ color: 0x2c3c59, roughness: 0.72 }), dark = std({ color: 0x0d1016, roughness: 0.6 });

export function build({ dev }) {
  const G = new THREE.Group(), keys = new Keybed(rig), at = new THREE.Group(); at.add(keys.group); G.add(at);
  // the shell: back with its slope, tray under the keys, the block at the left, the cheek at the right
  G.add(slab([[-0.002, BASE], [-0.002, 0.0105], [-0.172, 0.0395], [BACK + 0.006, 0.035], [BACK, 0.022], [BACK, BASE + 0.012], [BACK + 0.012, BASE]], A, B, shell, 0.003), slab([[-0.02, BASE], [FRONT - 0.004, BASE], [FRONT, BASE + 0.006], [FRONT, -0.018], [LONG + 0.003, -0.012], [LONG + 0.003, -0.026], [-0.02, -0.026]], A, B, shell, 0.002));
  const side = [[-0.1, BASE + 0.01], [FRONT - 0.001, BASE + 0.01], [FRONT, -0.012], [FRONT - 0.008, 0.0036], [-0.078, 0.0218], [-0.1, 0.0218]]; G.add(slab(side, A, -HALF - 0.0008, shell, 0.0025), slab(side, HALF + 0.0008, B, shell, 0.0025));

  // three pieces of one picture: the strip on the slope behind the keys, the hand controls beside them, and the name, larger, behind those
  const X0 = STRIP - 6, NAME = 40, slope = (z) => 0.0104 - (z + 0.002) * 0.1706 + 0.0004, strip = new Face(G, -HALF - 0.003, B - 0.004, [-0.0085, slope(-0.0085)], [-0.1705, slope(-0.1705)]), left = new Face(G, A + 0.003, -HALF - 0.004, [0.148, 0.0041], [-0.048, 0.0198]), name = new Face(G, A + 0.003, -HALF - 0.004, [-0.106, slope(-0.106)], [-0.135, slope(-0.135)]), material = strip.material;
  const pieces = [[strip, X0, W, 0, H], [left, 0, X0, NAME, H], [name, 0, 300, 0, NAME]], turn = (g, [, a, b, c, d]) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (a + uv.getX(i) * (b - a)) / W, 1 - (c + (1 - uv.getY(i)) * (d - c)) / H); uv.needsUpdate = true; }; for (const q of pieces) { q[0].mesh.material = q[0].raised.material = material; turn(q[0].mesh.geometry, q); } name.raised.removeFromParent();
  const face = { mesh: strip.mesh, material, raise(p) { for (const q of pieces.slice(0, 2)) { const [f, a, b, c, d] = q; f.raise({ w: b - a, h: d - c, items: p.items.filter((o) => o.x >= a && o.x < b).map((o) => ({ ...o, x: o.x - a, y: o.y - c, y0: o.y0 - c, y1: o.y1 - c })) }); turn(f.raised.geometry, q); } } };
  /** A thing standing on the left piece, at a place of the drawing. */
  const place = (o, x, y, up = 0) => { const g = new THREE.Group(); g.applyMatrix4(left.frame); o.position.set(x / X0 * left.w, up, (y - NAME) / (H - NAME) * left.d); g.add(o); G.add(g); return o; };
  const mm = left.w / X0; place(box(430 * mm, 0.0012, 5 * mm, dark, 0, 0, 0), 224, 386, 0.0012); place(box(430 * mm, 0.0012, 5 * mm, dark, 0, 0, 0), 224, 428, 0.0012);
  const lever = new THREE.Group(), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.028, 24, 1, false).rotateZ(Math.PI / 2), MAT.black); cap.position.y = 0.017; cap.scale.z = 1.25; cap.castShadow = true; lever.add(box(0.021, 0.016, 0.0065, dark, 0, 0.008, 0), cap, box(0.0012, 0.0012, 0.013, MAT.white, 0, 0.0231, 0)); place(lever, 171, 348, -0.001);

  // sockets at the back, rubber feet
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 20).rotateX(Math.PI / 2), i < 6 ? MAT.steel : dark); m.position.set(A + 0.10 + i * 0.034, -0.018, BACK - 0.001); G.add(m); } G.add(box(0.030, 0.022, 0.003, dark, B - 0.09, -0.018, BACK - 0.0005));
  for (const x of [A + 0.05, B - 0.05]) for (const z of [BACK + 0.04, FRONT - 0.04]) G.add(box(0.022, 0.008, 0.022, MAT.rubber, x, BASE - 0.004, z));

  // the X stand: crossed legs seen from the front, bars from front to back above and below
  const mid = (A + B) / 2, top = BASE - 0.016, z0 = BACK + 0.03, z1 = FRONT - 0.03, low = FLOOR + 0.018;
  for (const s of [-1, 1]) for (const z of [-0.055, 0.015]) G.add(tube(V(mid - s * 0.29, low, z + s * 0.014), V(mid + s * 0.25, top - 0.012, z + s * 0.014), 0.0125, MAT.black, true));
  for (const s of [-1, 1]) { G.add(tube(V(mid + s * 0.25, top - 0.010, z0), V(mid + s * 0.25, top - 0.010, z1), 0.0125, MAT.black, true), box(0.032, 0.010, 0.05, MAT.rubber, mid + s * 0.25, top + 0.003, z0 + 0.04), box(0.032, 0.010, 0.05, MAT.rubber, mid + s * 0.25, top + 0.003, z1 - 0.04), tube(V(mid + s * 0.29, low, -0.23), V(mid + s * 0.29, low, 0.19), 0.0125, MAT.black, true)); for (const z of [-0.225, 0.185]) G.add(box(0.034, 0.034, 0.03, MAT.rubber, mid + s * 0.29, FLOOR + 0.017, z)); }
  { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.115, 24).rotateX(Math.PI / 2), MAT.alloy); hub.position.set(mid - 0.02 + 0.0, low + (top - 0.012 - low) * 0.537, -0.02); hub.castShadow = true; G.add(hub); }

  // the sustain pedal and its cable
  const pedal = new THREE.Group(), foot = new THREE.Group(); pedal.position.set(0.02, FLOOR, 0.10); pedal.add(box(0.066, 0.016, 0.13, MAT.black, 0, 0.008, 0)); foot.position.set(0, 0.026, -0.05); foot.add(slab([[-0.008, -0.003], [0.09, -0.003], [0.125, 0.002], [0.125, 0.006], [0.09, 0.003], [-0.008, 0.003]], -0.021, 0.021, MAT.alloy, 0.001)); pedal.add(foot, box(0.05, 0.024, 0.016, MAT.black, 0, 0.02, -0.05)); G.add(pedal);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.02, FLOOR + 0.012, 0.036), V(0.03, FLOOR + 0.004, -0.06), V(-0.08, FLOOR + 0.004, -0.24), V(-0.15, FLOOR + 0.14, BACK - 0.06), V(A + 0.20, -0.22, BACK - 0.05), V(A + 0.202, -0.03, BACK - 0.035), V(A + 0.202, -0.018, BACK)]), 60, 0.0028, 8), MAT.rubber); cable.castShadow = true; G.add(cable);

  let down = 0;
  return {
    group: G, manuals: [{ keys, at }], face,
    update(d, dt) { const k = Math.min(1, dt * 22), w = d.wheels; lever.rotation.z += (-0.5 * (w.bend || 0) - lever.rotation.z) * k; lever.rotation.x += (-0.42 * (w.mod || 0) - lever.rotation.x) * k; down += (((w.sustain || 0) > 0.5 ? 1 : 0) - down) * k; foot.rotation.x = -0.02 + 0.11 * down; },
  };
}
