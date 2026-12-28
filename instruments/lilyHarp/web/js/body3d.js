// The harp as a thing: base with seven pedals, column, neck with its brass plate and turning discs, soundbox, 47 strings.
// Everything is in the harp's own space (harp.js); stage.js leans it. Proportions follow a concert grand of about 1.86 m.
import * as THREE from 'three';
import { wood } from '../../../lilyShell/js/stage3d.js';
import { bar, loft, mesh, phys, std, turned } from '../../../lilyCello/web/js/build.js';
import { COUNT, PEDALS, boardAt, fixed, lengthOf, letterOf, radius, topOf, wire, xOf } from './harp.js';

const lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, V = (a) => new THREE.Vector3(...a);
export const FINISHES = {
  maple: { name: 'Maple and gold', swatch: '#d9a35f', base: '#cf9450', dark: '#8a4f1e', flame: 0.22 },
  mahogany: { name: 'Mahogany and gold', swatch: '#7c2f1c', base: '#7a2e1b', dark: '#34100a', flame: 0 },
  walnut: { name: 'Walnut', swatch: '#5d3d28', base: '#5c3c27', dark: '#25140b', flame: 0, plain: true },
  ebony: { name: 'Black and gold', swatch: '#17161a', base: '#151417', dark: '#08080a', flame: 0 },
  gold: { name: 'Gilded', swatch: '#e0b450', base: '#cf9450', dark: '#8a4f1e', flame: 0.2, all: true },
};
const COLUMN = -0.018, NECK_END = xOf(46) + 0.075;

// ---------------------------------------------------------------- the pedals
const FAN = [66, 44, 22, -9, -28, -47, -66].map((d) => d * Math.PI / 180), HUB = [0.17, 0, 0], NOTCH = [0.128, 0.098, 0.068];       // flat, natural, sharp
/** The middle of pedal number k (0..6 from the left; halves are between two) set to a (-1..1), and which way it points. */
export function pad(k, a = 0) {
  const j = Math.max(0, Math.min(5, Math.floor(k))), f = lerp(FAN[j], FAN[j + 1], k - j), h = a < 0 ? lerp(NOTCH[1], NOTCH[0], -a) : lerp(NOTCH[1], NOTCH[2], a);
  return { at: [HUB[0] + 0.335 * Math.cos(f), h, HUB[2] + 0.29 * Math.sin(f)], out: [Math.cos(f), 0, Math.sin(f)], f };
}

// ---------------------------------------------------------------- shapes
const box = [];                                            // the soundbox's stations: along the string line, half width, depth
for (let q = 0; q <= 40; q++) { const k = q / 40, x = lerp(xOf(0) - 0.045, NECK_END, k); box.push({ x, y: boardAt(x), w: lerp(0.262, 0.052, k ** 0.92), d: lerp(0.185, 0.082, k ** 0.8) }); }
const RUN = (() => { const d = [box[40].x - box[0].x, box[40].y - box[0].y], l = Math.hypot(...d); return [d[0] / l, d[1] / l]; })(), OUT = [RUN[1], -RUN[0]];       // up the board; away from the strings
const at = (b, z, deep) => [b.x + OUT[0] * deep, b.y + OUT[1] * deep, z];

function shell() {
  const rings = box.map((b) => { const r = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI, c = Math.cos(a), s = Math.sin(a); r.push(at(b, b.w * Math.sign(c) * Math.abs(c) ** 0.8, 0.006 + b.d * s ** 0.72)); } return r; });
  return loft(rings, { caps: true, uv: (i, j) => [i * 2.2, j] });
}
function plate(inset, up, w = null) {                      // the soundboard, or the strip its strings go through
  const rings = box.map((b, i) => { const z = w ? w * lerp(1.5, 0.7, i / 40) : b.w - inset; return [at(b, -z, up), at(b, z, up), at(b, z, 0.007), at(b, -z, 0.007)]; });
  return loft(rings, { caps: true, uv: (i, j, p) => [i * 2, p[2] / 0.5 + 0.5] });
}
/** The neck: its lower edge makes room for the discs, its upper edge sweeps down from the column and up again to the shoulder. */
const low = (i) => topOf(i) - 0.125 * lengthOf(i) - 0.014, high = (i) => topOf(i) + lerp(0.062, 0.05, i / 46);
function neckLine(grow = 0) {
  const a = [], b = [];
  for (let i = -4; i <= 46; i += 1) { const j = Math.max(0, i); a.push([xOf(i), low(j) - grow]); b.push([xOf(i), high(j) + grow]); }
  a.push([NECK_END - 0.012, boardAt(NECK_END) + 0.004]); b.push([NECK_END + 0.03 + grow, high(46) + 0.016 + grow], [NECK_END + 0.062 + grow, high(46) - 0.02], [NECK_END + 0.05 + grow, boardAt(NECK_END) - 0.01]);
  return [...a, ...b.reverse()];
}
function slab(line, z0, z1, bevel) {
  const s = new THREE.Shape(line.map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 5 }); g.translate(0, 0, z0 + bevel);
  const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / 0.6, (p.getY(i) - 1.1 + p.getZ(i)) / 0.5], i * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function column() {                                        // fluted
  const rings = [], n = 120; for (let q = 0; q <= 48; q++) { const y = lerp(0.2, 1.6, q / 48), r = 0.0335 - 0.004 * (y - 0.2) / 1.4, f = 0.0032 * smooth(q, 1, 3) * (1 - smooth(q, 45, 47)); rings.push(Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI, c = r - f * Math.abs(Math.sin(a * 9)) ** 1.5; return [COLUMN + c * Math.cos(a), y, c * Math.sin(a)]; })); }
  return loft(rings, { uv: (i, j) => [i * 2, j] });
}
function crown() {                                         // a capital of leaves under a ring of points
  const n = 144, prof = [[1.585, 0.034, 0], [1.6, 0.043, 0], [1.612, 0.043, 0], [1.625, 0.036, 0], [1.65, 0.037, 0.05], [1.7, 0.043, 0.09], [1.745, 0.054, 0.12], [1.765, 0.058, 0.1], [1.772, 0.05, 0], [1.782, 0.05, 0], [1.79, 0.056, 0], [1.8, 0.056, 0], [1.806, 0.049, 0], [1.83, 0.052, 0.07], [1.862, 0.061, 0.14]];
  const rings = prof.map(([y, r, f], i) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI, leaf = Math.abs(Math.sin(a * 6)), R = r * (1 + f * (leaf ** 0.6 - 0.6)); return [COLUMN + R * Math.cos(a), y + (i === prof.length - 1 ? 0.014 * leaf ** 0.7 : 0), R * Math.sin(a)]; }));
  const g = loft(rings), top = turned([COLUMN, 1.8, 0], [0, 1, 0], [[0, 0.049], [0.012, 0.047], [0.03, 0.036], [0.044, 0.02], [0.05, 0]]); return [g, top];
}
function foot(grow, y0, y1, bevel) {                       // the pedal box, seen from above: narrow at the column, round at the player's end
  const s = new THREE.Shape(), p = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), w = lerp(0.115, 0.232, smooth(c, -1, 0.35)); p.push(new THREE.Vector2(0.145 + (0.215 + grow) * Math.sign(c) * Math.abs(c) ** 0.75, (w + grow) * Math.sign(q) * Math.abs(q) ** 0.8)); }
  s.setFromPoints(p); const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * bevel, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 4 }); g.translate(0, 0, y0 + bevel).rotateX(-Math.PI / 2);
  const P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) uv.set([(P.getX(i) + P.getZ(i)) / 0.5, P.getY(i) / 0.3], i * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function lever() {                                         // a brass pedal along +x: arm, then the broad tread
  const g = new THREE.Group(), brass = std({ color: 0xd9b266, metalness: 1, roughness: 0.24, envMapIntensity: 1.6 });
  g.add(mesh(bar([[-0.13, -0.004, 0], [-0.05, 0, 0], [0.012, 0.0015, 0]], (k) => lerp(0.0085, 0.0075, k), 12), brass));
  const s = new THREE.Shape(); s.absellipse(0.01, 0, 0.043, 0.021, 0, 2 * Math.PI); g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 4 }).translate(0, 0, -0.002).rotateX(-Math.PI / 2), brass));
  const felt = new THREE.Shape(); felt.absellipse(0.012, 0, 0.031, 0.013, 0, 2 * Math.PI); g.add(mesh(new THREE.ExtrudeGeometry(felt, { depth: 0.0015, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.0052, 0), std({ color: 0x6b1f24, roughness: 0.95 }))); return g;
}

const COLOR = (i) => new THREE.Color(wire(i) ? 0xb9a78c : letterOf(i) === 0 ? 0xe2402f : letterOf(i) === 3 ? 0x3556c8 : 0xefe6d2);


export function buildHarp() {
  const group = new THREE.Group(), gold = phys({ color: 0xe2b04a, metalness: 1, roughness: 0.3, envMapIntensity: 1.5, clearcoat: 0.3 }), brass = std({ color: 0xcfa75a, metalness: 1, roughness: 0.32, envMapIntensity: 1.2 }), steel = std({ color: 0xd9dce2, metalness: 1, roughness: 0.22, envMapIntensity: 1.5 });
  const body = phys({ color: 0xffffff, roughness: 0.4, clearcoat: 0.9, clearcoatRoughness: 0.14, envMapIntensity: 0.6 }), pole = body.clone(), trim = phys({ color: 0xe2b04a, metalness: 1, roughness: 0.3, envMapIntensity: 1.5 }), spruce = phys({ map: wood({ base: '#dcae6c', dark: '#a8713a', grain: 1.6, seed: 23 }), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.5 });
  const add = (g, m) => { const o = mesh(g, m); group.add(o); return o; };
  add(shell(), body); add(plate(0.006, -0.002), spruce); add(plate(0, -0.0045, 0.0085), std({ color: 0x5b3018, roughness: 0.5 }));
  for (const s of [-1, 1]) add(bar(box.filter((_, i) => i % 4 === 0).map((b) => at(b, s * (b.w - 0.004), -0.003)), (k) => lerp(0.0055, 0.0035, k), 8), trim);
  add(slab(neckLine(), -0.064, -0.0135, 0.009), body);
  add(slab(neckLine(-0.011).filter(([x]) => x < xOf(46) + 0.02), -0.0145, -0.0105, 0.0012), brass);
  add(column(), pole); for (const g of crown()) add(g, trim);
  add(turned([COLUMN, 0.155, 0], [0, 1, 0], [[0, 0.056], [0.012, 0.058], [0.02, 0.05], [0.03, 0.044], [0.042, 0.049], [0.052, 0.045], [0.06, 0.036]], 48), trim);
  add(foot(0, 0.035, 0.158, 0.012), body); add(foot(0.012, 0.012, 0.045, 0.01), body); add(foot(0.006, 0.15, 0.164, 0.006), trim);
  for (const [x, z] of [[-0.03, 0.07], [-0.03, -0.07], [0.29, 0.16], [0.29, -0.16]]) add(turned([x, 0, z], [0, 1, 0], [[0, 0.015], [0.004, 0.02], [0.016, 0.019]]), trim);

  // strings, their pins, and two discs each
  const unit = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0), gut = new THREE.InstancedMesh(unit, std({ roughness: 0.36, envMapIntensity: 0.9 }), COUNT), wires = new THREE.InstancedMesh(unit, std({ roughness: 0.32, metalness: 0.85, envMapIntensity: 1.4 }), COUNT), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  const pin = new THREE.CylinderGeometry(0.0021, 0.0026, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), pins = new THREE.InstancedMesh(pin, steel, 2 * COUNT);
  for (let i = 0; i < COUNT; i++) {
    const x = xOf(i), y = boardAt(x), long = lengthOf(i) + 0.034; M.compose(V([x, y, 0]), Q, V([radius(i), long, radius(i)]));
    gut.setMatrixAt(i, wire(i) ? none : M); wires.setMatrixAt(i, wire(i) ? M : none); gut.setColorAt(i, COLOR(i)); wires.setColorAt(i, COLOR(i));
    pins.setMatrixAt(2 * i, M.compose(V([x - 0.0022, topOf(i), -0.013]), Q, V([1, 1, 0.017]))); pins.setMatrixAt(2 * i + 1, M.compose(V([x, topOf(i) + 0.034, -0.075]), Q, V([1.5, 1.5, 0.08])));
  }
  const discGeo = new THREE.CylinderGeometry(1, 1, 0.0022, 20).rotateX(Math.PI / 2), prong = new THREE.CylinderGeometry(0.0013, 0.0013, 0.0125, 8).rotateX(Math.PI / 2), discs = new THREE.InstancedMesh(discGeo, brass, 2 * COUNT), prongs = new THREE.InstancedMesh(prong, steel, 4 * COUNT), axis = new THREE.Vector3(0, 0, 1), set = new Array(2 * COUNT).fill(null);
  for (const m of [gut, wires, pins, discs, prongs]) { m.castShadow = m !== pins; m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
  function disc(i, which, turn) {                          // 0 free, 1 gripping the string between its two prongs
    const id = 2 * i + which; if (set[id] === turn) return; set[id] = turn; if (fixed(i)) { discs.setMatrixAt(id, none); prongs.setMatrixAt(2 * id, none); prongs.setMatrixAt(2 * id + 1, none); return; }
    const r = Math.min(0.0062, 0.0036 + 0.03 * lengthOf(i) * 0.09), x = xOf(i), y = topOf(i) - lengthOf(i) * (which ? 0.109 : 0.0561), a = lerp(0.15, 1.12, turn), R = r * 0.68;      // the prongs stand beside the string, or lean into it
    M.compose(V([x, y, -0.0094]), Q, V([r, r, 1])); discs.setMatrixAt(id, M);
    for (const s of [0, 1]) prongs.setMatrixAt(2 * id + s, M.compose(V([x + (s ? 1 : -1) * R * Math.cos(a), y + (s ? 1 : -1) * R * Math.sin(a), -0.0028]), new THREE.Quaternion().setFromAxisAngle(axis, a), V([1, 1, 1])));
    discs.instanceMatrix.needsUpdate = prongs.instanceMatrix.needsUpdate = true;
  }
  const levers = PEDALS.map(() => { const g = lever(); group.add(g); return g; });

  return {
    group, gut, wires,
    setFinish(key) {
      const f = FINISHES[key] || FINISHES.maple, map = wood({ base: f.base, dark: f.dark, flame: f.flame }); for (const m of [body, pole]) { m.map?.dispose(); m.map = map; m.color.set(0xffffff); m.metalness = 0; m.roughness = 0.4; m.envMapIntensity = 0.6; }
      if (f.all) Object.assign(pole, { map: null, metalness: 1, roughness: 0.3, envMapIntensity: 1.5 }), pole.color.copy(gold.color);
      if (f.plain) { trim.metalness = 0; trim.color.set(0x7a5236); trim.roughness = 0.4; trim.envMapIntensity = 0.6; } else { trim.metalness = 1; trim.color.copy(gold.color); trim.roughness = 0.3; trim.envMapIntensity = 1.5; }
      body.needsUpdate = pole.needsUpdate = trim.needsUpdate = true;
    },
    /** a: the seven settings (-1 flat .. 1 sharp), by letter. */
    setPedals(a) {
      levers.forEach((g, k) => { const p = pad(k, a[PEDALS[k]]); g.position.set(...p.at); g.rotation.set(0, -p.f, 0); g.rotateZ((NOTCH[1] - p.at[1]) * -1.6); });
      for (let i = 0; i < COUNT; i++) { const s = a[letterOf(i)]; disc(i, 0, Math.round(100 * Math.max(0, Math.min(1, s + 1))) / 100); disc(i, 1, Math.round(100 * Math.max(0, Math.min(1, s))) / 100); }
    },
    /** Tint string i toward a color (a sounding string), or give it back its own. */
    tint(i, color, k) { const c = COLOR(i); if (color) c.lerp(new THREE.Color(color), k); (wire(i) ? wires : gut).setColorAt(i, c); (wire(i) ? wires : gut).instanceColor.needsUpdate = true; },
  };
}
