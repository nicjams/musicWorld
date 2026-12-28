// The B-3 in walnut on its turned legs, with both manuals, pedals and drawbars that move, and the
// Leslie standing at its right with the rotors turning behind the louvres.
import * as THREE from 'three';
import { isBlack, KEY, LONG, SHORT } from '../../rig.js';
import { box, canvasTexture, Keybed, MAT, rand, slab, std, tube, V, word } from '../../room3d.js';
import { rig } from './data.js';

const FLOOR = -rig.height, LEFT = -0.71, RIGHT = 0.52, MID = (LEFT + RIGHT) / 2, HALF = 18 * KEY;   // the console from side to side; half the length of a manual
const LOWER = [0, -0.066, 0.125], SHELF = 0.03, LID = 0.14, BACK = -0.42, UNDER = -0.2;
/** Walnut with the grain running down the picture, or across it. */
const walnut = (across) => std({ map: canvasTexture(1024, 1024, (g, w, h) => {
  const r = rand(across ? 5 : 9); g.fillStyle = '#573520'; g.fillRect(0, 0, w, h); if (across) { g.translate(w, 0); g.rotate(Math.PI / 2); }
  for (let i = 0; i < 620; i++) { const wide = i < 40, x = r() * w, s = (r() - 0.5) * 30; g.strokeStyle = wide ? `rgba(34,15,5,${0.10 + 0.12 * r()})` : r() < 0.65 ? `rgba(26,11,4,${0.12 + 0.2 * r()})` : `rgba(190,130,80,${0.05 + 0.09 * r()})`; g.lineWidth = wide ? 12 + 26 * r() : 0.6 + 1.5 * r(); g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + s, h * 0.3, x - s, h * 0.7, x + s * 0.5, h + 5); g.stroke(); }
}), roughness: 0.42 });
const WOOD = walnut(false), WIDE = walnut(true), INNER = std({ color: 0x1b1310, roughness: 0.8 }), BROWN = std({ color: 0x2a1c14, roughness: 0.5 }), CREAM = std({ color: 0xeee6d2, roughness: 0.4 }), HORN = std({ color: 0x8b8578, roughness: 0.45, emissive: 0x2a2620, side: THREE.DoubleSide }), DRUM = std({ color: 0xc4a673, roughness: 0.7, emissive: 0x2e2415, side: THREE.DoubleSide }), CLOTH = std({ color: 0x0d0a09, roughness: 1 });
const CAP = { brown: 0x6b3419, white: 0xeeeadd, black: 0x141416 }, ROW = ['brown', 'brown', 'white', 'white', 'black', 'white', 'black', 'black', 'white'];
const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; }, M = new THREE.Matrix4(), TINT = new THREE.Color();
/** n equal parts that can be moved and colored one by one. */
function many(geo, mat, n, into) { const m = shade(new THREE.InstancedMesh(geo, mat, n)); m.frustumCulled = false; into.add(m); return { mesh: m, put: (i, x, y, z, color, q) => { M.makeTranslation(x, y, z); if (q) M.multiply(q); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; if (color !== undefined) { m.setColorAt(i, TINT.set(color)); m.instanceColor.needsUpdate = true; } } }; }

/** The pedalboard, with the same set() as a Keybed; its keys are as wide as feet need them. */
class Pedals {
  constructor({ lo, hi }) {
    const pitch = 0.0735, naturals = [], sharps = []; for (let k = lo; k <= hi; k++) (isBlack(k) ? sharps : naturals).push(k); this.group = new THREE.Group(); this.at = new Map(); this.w = many(new THREE.BoxGeometry(0.036, 0.03, 0.56).translate(0, -0.015, 0.28), std({ color: 0xffffff, roughness: 0.5 }), naturals.length, this.group); this.b = many(new THREE.BoxGeometry(0.03, 0.05, 0.27).translate(0, 0.012, 0.135), std({ color: 0xffffff, roughness: 0.45 }), sharps.length, this.group); this.mesh = { w: this.w.mesh, b: this.b.mesh };
    naturals.forEach((k, i) => this.at.set(k, { c: 'w', i, x: (i - (naturals.length - 1) / 2) * pitch })); sharps.forEach((k, i) => this.at.set(k, { c: 'b', i, x: this.at.get(k - 1).x + pitch / 2 })); for (const k of this.at.keys()) this.set(k, 0, null);
  }
  set(k, down, color, mix = 0.8) { const q = this.at.get(k); if (!q) return; const c = new THREE.Color(q.c === 'w' ? 0x8a5b34 : 0x17130f); if (color) c.lerp(new THREE.Color(color), mix * Math.min(1, down * 1.4)); this[q.c].put(q.i, q.x, 0, 0, c, new THREE.Matrix4().makeRotationX(0.05 * down)); }
}

function console3d(G) {
  // two ends with the outline of the B-3, the case behind and under the manuals
  const end = [[0.315, UNDER], [0.315, -0.075], [0.30, -0.062], [0.262, -0.052], [0.17, -0.005], [0.10, 0.045], [0.0, 0.118], [-0.03, LID], [BACK, LID], [BACK, UNDER]]; G.add(slab(end, LEFT - 0.022, LEFT, WIDE), slab(end, RIGHT, RIGHT + 0.022, WIDE)); const W = RIGHT - LEFT, across = (h, d, mat, y, z) => G.add(box(W, h, d, mat, MID, y, z));
  across(LID - UNDER, 0.014, WIDE, (LID + UNDER) / 2, BACK + 0.007); across(0.016, 0.25, WIDE, LID - 0.008, BACK + 0.13); across(LID - SHELF, 0.012, WIDE, (LID + SHELF) / 2, -0.176); across(0.014, 0.735, WIDE, UNDER + 0.007, -0.053); across(0.075, 0.016, WIDE, -0.118, 0.303); across(0.05, 0.012, WIDE, UNDER + 0.03, 0.303);
  across(SHELF + 0.034, 0.168, INNER, SHELF / 2 - 0.018, -0.094); across(0.018, 0.158, INNER, -0.035, 0.062); across(0.03, 0.17, INNER, LOWER[1] - 0.037, 0.208); across(0.05, 0.01, INNER, -0.066, 0.119);
  for (const [y, z] of [[0, 0], [LOWER[1], LOWER[2]]]) for (const [a, b] of [[LEFT, -HALF - 7 * KEY - 0.004], [-HALF - 0.003, -HALF - 0.0006], [HALF + 0.001, RIGHT]]) G.add(slab([[-0.01, y - 0.026], [LONG + 0.002, y - 0.026], [LONG + 0.002, y - 0.004], [LONG - 0.004, y + 0.003], [-0.01, y + 0.004]], a, b, WIDE, 0.0008).translateZ(z));
  // legs, runners and the beam that carries the swell pedal
  const turned = [[0.034, 0], [0.034, 0.05], [0.022, 0.065], [0.03, 0.085], [0.024, 0.10], [0.019, 0.16], [0.026, 0.30], [0.034, 0.42], [0.036, 0.46], [0.022, 0.485], [0.036, 0.505], [0.036, 0.52], [0.026, 0.535], [0.036, 0.55], [0.036, UNDER - FLOOR - 0.02]].map(([r, y]) => new THREE.Vector2(r, y)), leg = new THREE.LatheGeometry(turned, 20);
  for (const x of [LEFT + 0.03, RIGHT - 0.03]) { for (const z of [0.255, -0.37]) { const l = shade(new THREE.Mesh(leg, WOOD)); l.position.set(x, FLOOR + 0.02, z); G.add(l); } G.add(box(0.05, 0.035, 0.70, WIDE, x, FLOOR + 0.0275, -0.057)); } across(0.09, 0.02, WIDE, UNDER - 0.045, -0.37); across(0.30, 0.016, WIDE, FLOOR + 0.34, -0.37);
  // the music rest
  const rest = new THREE.Group(); rest.position.set(MID, LID, -0.25); rest.rotation.x = -0.24; rest.add(box(0.80, 0.21, 0.010, WIDE, 0, 0.115, 0), box(0.80, 0.012, 0.045, WIDE, 0, 0.008, 0.022), box(0.80, 0.012, 0.014, WIDE, 0, 0.222, 0)); G.add(rest);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.032), std({ map: canvasTexture(1040, 128, (g, w, h) => { g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h); word(g, 'H A M M O N D', w / 2, h / 2, 74, '#d8b878', '600', 'center'); }), roughness: 0.5 })); name.position.set(MID, 0.088, -0.1695); G.add(name);
}

/** Drawbars, tablets and knobs on the shelf, and the preset keys beside the manuals. */
function controls(G) {
  const step = 0.0163, bars = [], tabs = []; let x = -0.41; for (const [m, set, n] of [['up', 'a', 9], ['up', 'b', 9], ['ped', '', 2], ['lo', 'a', 9], ['lo', 'b', 9]]) { for (let i = 0; i < n; i++, x += step) bars.push({ path: `${m}.${set ? set + '.' : ''}${i}`, x, color: CAP[set ? ROW[i] : 'brown'] }); x += 0.015; }
  G.add(box(0.72, 0.003, 0.115, BROWN, -0.065, SHELF + 0.0015, -0.085)); const caps = many(new THREE.BoxGeometry(0.0138, 0.013, 0.021), std({ color: 0xffffff, roughness: 0.35 }), bars.length, G), rods = many(new THREE.BoxGeometry(0.0085, 0.005, 0.085).translate(0, 0, -0.0425), CREAM, bars.length, G);
  for (const [i, at, path, dark] of [[0, -0.655, 'vib.lo'], [1, -0.627, 'vib.up'], [2, -0.599, 'soft', true], [3, 0.335, 'perc.on'], [4, 0.363, 'perc.soft', true], [5, 0.391, 'perc.fast'], [6, 0.419, 'perc.third', true]]) tabs.push({ i, x: at, path, color: dark ? CAP.black : CAP.white }); const tab = many(new THREE.BoxGeometry(0.022, 0.006, 0.036), std({ color: 0xffffff, roughness: 0.35 }), tabs.length, G);
  const knob = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.018, 28), MAT.black)); knob.position.set(-0.51, SHELF + 0.01, -0.075); knob.add(box(0.0028, 0.001, 0.017, MAT.white, 0, 0.0095, -0.010)); G.add(knob); for (const z of [0.458, 0.488]) { const y = SHELF + 0.012; G.add(tube(V(z, SHELF, -0.07), V(z, y + 0.012, -0.063), 0.0032, MAT.silver)); }
  const keys = ['up', 'lo'].map((m, r) => { const H = new THREE.Group(); H.position.set(-HALF - 7 * KEY - 0.0035, r * LOWER[1], r * LOWER[2]); G.add(H); return { m, w: many(new THREE.BoxGeometry(KEY - 0.001, 0.018, LONG).translate(0, -0.009, LONG / 2), MAT.black, 7, H), b: many(new THREE.BoxGeometry(0.0105, 0.022, SHORT).translate(0, 0.001, SHORT / 2), CREAM, 5, H) }; });
  let was = ''; return (dev) => {
    const p = dev.p, now = JSON.stringify([p.up, p.lo, p.ped, p.vib, p.perc, p.soft]); if (now === was) return; was = now;
    bars.forEach((b, i) => { const z = -0.128 + 0.0098 * dev.get(b.path); caps.put(i, b.x, SHELF + 0.012, z, b.color); rods.put(i, b.x, SHELF + 0.009, z); }); for (const t of tabs) tab.put(t.i, t.x, SHELF + 0.007, -0.075, t.color, new THREE.Matrix4().makeRotationX(dev.get(t.path) ? -0.16 : 0.16)); knob.rotation.y = 1.83 - 0.733 * p.vib.mode;
    for (const q of keys) { const at = p[q.m].key, dip = (k) => new THREE.Matrix4().makeRotationX(k === at ? 0.045 : 0); [0, 2, 4, 5, 7, 9, 11].forEach((k, i) => q.w.put(i, (i + 0.5) * KEY, 0, 0, undefined, dip(k))); [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]].forEach(([k, i], j) => q.b.put(j, (i + 1) * KEY, 0, 0, undefined, dip(k))); }
  };
}

/** One cabinet of height h; the two rotors stand on their own axes. */
function cabinet(h) {
  const C = new THREE.Group(), w = 0.743, d = 0.524, t = 0.02, top = [h - 0.29, h - 0.07], low = [0.12, 0.40]; C.position.set(RIGHT + 0.03 + w / 2, FLOOR, -0.13);
  C.add(box(w, t, d, WIDE, 0, h - t / 2, 0), box(w, t, d, WIDE, 0, 0.05, 0), box(w - 0.04, h - 0.1, 0.012, INNER, 0, h / 2, -d / 2 + 0.01), box(w - 2 * t, t, d - 0.03, INNER, 0, top[0] - 0.02, 0), box(w - 2 * t, t, d - 0.03, INNER, 0, low[1] + 0.02, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) C.add(shade(new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10).translate(x * (w / 2 - 0.05), 0.02, z * (d / 2 - 0.05)), MAT.steel)));
  // front and sides: solid between the two bays, louvres across them
  const lid = (y0, y1) => { const y = (y0 + y1) / 2, a = y1 - y0; C.add(box(w, a, t, a > 0.1 ? WOOD : WIDE, 0, y, d / 2 - t / 2)); for (const s of [-1, 1]) C.add(box(t, a, d - t, WOOD, s * (w / 2 - t / 2), y, -t / 2)); }; lid(0.04, low[0]); lid(low[1], top[0]); lid(top[1], h);
  for (const x of [-1, 1]) for (const z of [-1, 1]) C.add(box(0.045, h - 0.05, 0.03, WOOD, x * (w / 2 - 0.0225), h / 2 + 0.025, z * (d / 2 - 0.015))); const slats = []; for (const [a, b] of [top, low]) for (let y = a + 0.018; y < b - 0.008; y += 0.04) slats.push(y);
  const front = many(new THREE.BoxGeometry(w - 0.08, 0.0055, 0.020), WIDE, slats.length, C), side = many(new THREE.BoxGeometry(0.020, 0.0055, d - 0.06), WIDE, 2 * slats.length, C); slats.forEach((y, i) => { front.put(i, 0, y, d / 2 - 0.011, undefined, new THREE.Matrix4().makeRotationX(0.3)); for (const s of [0, 1]) side.put(2 * i + s, (s ? 1 : -1) * (w / 2 - 0.011), y, 0, undefined, new THREE.Matrix4().makeRotationZ(s ? -0.3 : 0.3)); });
  const horn = new THREE.Group(), drum = new THREE.Group(); horn.position.y = (top[0] + top[1]) / 2; drum.position.y = (low[0] + low[1]) / 2; C.add(horn, drum);
  const flare = new THREE.LatheGeometry([[0.018, 0], [0.022, 0.06], [0.034, 0.12], [0.056, 0.17], [0.07, 0.185]].map(([r, y]) => new THREE.Vector2(r, y)), 24); for (const s of [1, -1]) { const b = shade(new THREE.Mesh(flare, HORN)); b.rotation.x = s * Math.PI / 2; horn.add(b, box(0.05, 0.05, 0.002, CLOTH, 0, 0, s * 0.13)); } horn.add(shade(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.09, 20).translate(0, -0.02, 0), MAT.steel))); const pulley = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 32), WOOD)); pulley.position.y = -0.075; horn.add(pulley);
  const gap = 1.25; drum.add(shade(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 40, 1, true, gap / 2, Math.PI * 2 - gap), DRUM))); for (const y of [-0.11, 0.11]) drum.add(shade(new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.010, 40).translate(0, y, 0), DRUM))); const scoop = box(0.22, 0.004, 0.27, HORN, 0, -0.01, 0.045); scoop.rotation.x = 0.6; drum.add(scoop);
  C.add(box(0.05, 0.10, 0.05, MAT.steel, -0.24, horn.position.y - 0.06, -0.16), tube(V(-0.24, horn.position.y - 0.075, -0.16), V(-0.06, horn.position.y - 0.075, -0.05), 0.0018, MAT.rubber)); return { C, horn, drum };
}

export function build() {
  const G = new THREE.Group(), manuals = rig.manuals.map((m, i) => { const at = new THREE.Group(), keys = m.pedals ? new Pedals(m) : new Keybed(m); if (i === 1) at.position.set(...LOWER); if (m.pedals) at.position.set(MID, FLOOR + 0.115, -0.24); at.add(keys.group); G.add(at); return { keys, at }; }); console3d(G); const show = controls(G);
  // the frame of the pedalboard, and the swell pedal over it
  const y = FLOOR + 0.05; G.add(box(1.15, 0.07, 0.03, WIDE, MID, y + 0.02, -0.255), box(1.15, 0.045, 0.05, WIDE, MID, y, 0.335)); for (const s of [-1, 1]) G.add(box(0.022, 0.085, 0.6, WOOD, MID + s * 0.565, y + 0.012, 0.04));
  const swell = new THREE.Group(); swell.position.set(MID + 0.05, FLOOR + 0.27, -0.25); swell.add(box(0.105, 0.012, 0.27, MAT.black, 0, 0, 0.02)); for (let i = 0; i < 9; i++) swell.add(box(0.095, 0.004, 0.008, MAT.rubber, 0, 0.008, -0.09 + 0.028 * i)); swell.add(box(0.02, 0.05, 0.03, MAT.steel, 0, -0.03, 0)); G.add(swell);
  const tall = cabinet(1.057), short = cabinet(0.838); G.add(tall.C, short.C);
  return { group: G, manuals, face: null, update(dev, dt) {
    const l = dev.p.leslie, r = dev.status?.rotor || [0, 0, l.hornSlow / 60, l.drumSlow / 60]; tall.C.visible = l.model !== 2; short.C.visible = l.model === 2; for (const c of [tall, short]) { c.horn.rotation.y = (c.horn.rotation.y + r[2] * dt * 2 * Math.PI) % (2 * Math.PI); c.drum.rotation.y = (c.drum.rotation.y - r[3] * dt * 2 * Math.PI) % (2 * Math.PI); } swell.rotation.x = 0.55 - 0.5 * dev.p.expr; show(dev);
  } };
}
