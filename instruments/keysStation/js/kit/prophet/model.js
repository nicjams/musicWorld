// The Prophet-6 at its true size (813 by 323 by 117 mm): a black steel case between two walnut ends, on a
// folding X stand, with a sustain pedal. Its panel is the drawing of panel.js with the controls raised out of it.
import * as THREE from 'three';
import { KEY, LONG } from '../../rig.js';
import { box, canvasTexture, Face, Keybed, MAT, rand, slab, std, tube, V } from '../../room3d.js';
import { rig } from './data.js';
import { FRONT, H } from './panel.js';

const FLOOR = -rig.height, IN = 0.386, OUT = rig.size[0] / 2, BACK = -0.176, NOSE = 0.147, UNDER = -0.058, LOW = 0.014, HIGH = 0.044;   // inside and outside of the ends; back and front; the panel rises from LOW to HIGH
const RIGHT = 0.0408, KEYS = RIGHT - 14.5 * KEY, END = RIGHT + 14.5 * KEY;   // the keys sit this far right of the middle of the case
const WALNUT = std({ map: canvasTexture(512, 512, (g, w, h) => { const r = rand(23); g.fillStyle = '#5b3a24'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { const y = r() * h, s = (r() - 0.5) * 24, wide = i < 24; g.strokeStyle = wide ? `rgba(34,16,6,${0.1 + 0.12 * r()})` : r() < 0.65 ? `rgba(26,12,5,${0.12 + 0.2 * r()})` : `rgba(196,138,88,${0.05 + 0.1 * r()})`; g.lineWidth = wide ? 8 + 16 * r() : 0.6 + 1.3 * r(); g.beginPath(); g.moveTo(-5, y); g.bezierCurveTo(w * 0.3, y + s, w * 0.7, y - s, w + 5, y + s / 2); g.stroke(); } }), roughness: 0.45 });
WALNUT.map.wrapS = WALNUT.map.wrapT = THREE.RepeatWrapping; WALNUT.map.repeat.set(3, 3);   // slab() measures its picture in meters
const STEEL = std({ color: 0x1b1c1f, roughness: 0.6, metalness: 0.25 }), GLOW = std({ color: 0x3a0805, emissive: 0xd01a0c, emissiveIntensity: 0.3 });

/** The face covers only the upper part of the drawing; the wheels and helpers below it exist in 3D or not at all. */
class Front extends Face {
  constructor(...a) { super(...a); this.trim(this.mesh.geometry); }
  trim(g) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (1 - uv.getY(i)) * FRONT / H); uv.needsUpdate = true; }
  raise(p) { super.raise({ w: p.w, h: FRONT, items: p.items.filter((c) => c.y < FRONT) }); this.trim(this.raised.geometry); }
}
/** A ribbed wheel in a slot lit red from below; turning it moves the notch away from the middle. */
function wheel(G, x) {
  const w = new THREE.Group(), r = 0.027; w.position.set(x, -0.008, 0.062); const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.014, 40).rotateZ(Math.PI / 2), MAT.rubber); drum.castShadow = true; w.add(drum);
  for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI, rib = box(0.0138, 0.0012, 0.0018, i ? MAT.black : MAT.white, 0, r * Math.cos(a), r * Math.sin(a)); rib.rotation.x = a; w.add(rib); } G.add(w, box(0.0185, 0.0012, 0.05, GLOW, x, LOW - 0.0022, 0.062)); return w;
}

export function build() {
  const model = new THREE.Group(), G = new THREE.Group(), at = new THREE.Group(), keys = new Keybed({ lo: rig.lo, hi: rig.hi, keysAt: rig.keysAt }); at.add(keys.group); G.position.x = -RIGHT; model.add(G, at);
  // the case, and the two ends a little higher all around
  G.add(slab([[BACK, UNDER], [BACK, HIGH], [-0.001, LOW], [-0.001, UNDER]], -IN, IN, STEEL, 0.001), box(2 * IN, 0.012, NOSE - 0.004, STEEL, 0, UNDER + 0.006, NOSE / 2 - 0.002), box(2 * IN, 0.036, 0.006, STEEL, 0, UNDER + 0.018, NOSE - 0.004), slab([[-0.001, UNDER], [-0.001, LOW - 0.003], [NOSE - 0.006, LOW - 0.003], [NOSE - 0.001, LOW - 0.008], [NOSE - 0.001, UNDER]], -IN, KEYS - 0.0012, STEEL, 0.001), box(IN - END - 0.0006, 0.055, LONG, STEEL, (IN + END) / 2, -0.03, LONG / 2));
  const end = [[BACK - 0.002, UNDER - 0.002], [BACK - 0.002, HIGH + 0.005], [0.0, LOW + 0.006], [NOSE - 0.012, LOW + 0.003], [NOSE, LOW - 0.008], [NOSE, UNDER - 0.002]]; for (const [a, b] of [[-OUT, -IN], [IN, OUT]]) G.add(slab(end, a, b, WALNUT, 0.002));
  const face = new Front(G, -IN + 0.0005, IN - 0.0005, [-0.002, LOW + 0.0012], [BACK + 0.001, HIGH + 0.0012]), bend = wheel(G, -0.359), mod = wheel(G, -0.329);
  for (const x of [-0.33, 0.33]) for (const z of [-0.14, 0.115]) G.add(box(0.03, 0.008, 0.03, MAT.rubber, x, UNDER - 0.004, z));
  for (const x of [-0.19, -0.165, -0.14, 0.05, 0.075, 0.10, 0.125]) G.add(tube(V(x, 0, BACK), V(x, 0, BACK - 0.004), 0.0055, MAT.alloy)); for (const x of [0.16, 0.19, 0.22]) G.add(tube(V(x, 0, BACK), V(x, 0, BACK - 0.003), 0.0085, MAT.steel));   // pedals, outputs and MIDI at the back
  // the stand: two pairs of legs crossing under the middle
  const top = UNDER - 0.022, foot = FLOOR + 0.022; for (const s of [-1, 1]) { const z = 0.03 * s - 0.015; G.add(tube(V(-0.29 * s, top, z), V(0.31 * s, foot, z), 0.0145, MAT.black, true), tube(V(-0.29 * s, top, -0.19), V(-0.29 * s, top, 0.16), 0.0135, MAT.black), tube(V(0.31 * s, foot, -0.22), V(0.31 * s, foot, 0.20), 0.0145, MAT.black)); for (const e of [-0.22, 0.19]) G.add(tube(V(0.31 * s, foot, e), V(0.31 * s, foot, e + 0.03), 0.0195, MAT.rubber)); for (const e of [-0.185, 0.10]) G.add(tube(V(-0.29 * s, top, e), V(-0.29 * s, top, e + 0.05), 0.0165, MAT.rubber)); }
  const mid = (top + foot) / 2; G.add(tube(V(0.01, mid, -0.075), V(0.01, mid, 0.05), 0.02, MAT.steel));
  // the pedal and its cable
  const P = new THREE.Group(), lever = new THREE.Group(); P.position.set(0.05, FLOOR, 0.16); P.add(box(0.075, 0.016, 0.16, MAT.black, 0, 0.008, 0), box(0.045, 0.03, 0.035, MAT.black, 0, 0.026, -0.06)); lever.position.set(0, 0.036, -0.055); lever.add(box(0.034, 0.005, 0.15, MAT.silver, 0, 0, 0.075)); P.add(lever); G.add(P);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.05, FLOOR + 0.02, 0.08), V(0.08, FLOOR + 0.004, -0.08), V(0.12, FLOOR + 0.01, -0.22), V(0.10, -0.35, -0.24), V(0.10, -0.02, -0.21), V(0.10, 0, BACK - 0.003)]), 48, 0.0028, 8), MAT.rubber); cable.castShadow = true; G.add(cable);
  return { group: model, manuals: [{ keys, at }], face, update(dev) { bend.rotation.x = -0.75 * (dev.wheels.bend || 0); mod.rotation.x = 0.75 - 1.5 * (dev.wheels.mod || 0); lever.rotation.x = dev.wheels.sustain ? 0.17 : 0.04; } };
}
