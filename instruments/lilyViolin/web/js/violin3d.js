// The violin, drawn: every part built from the measurements in violin.js, in the violin's own frame (meters).
// What is only looks is in LOOK; another fiddle gives its own in spec.look.
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth } from './violin.js';
import { ebonyPaint, paintOf, VARNISH } from './wood.js';

const V3 = (a) => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0);
const LOOK = {
  head: 1, headAt: 0.0900, neck: 0.0142, button: 0.0108,   // pegbox and scroll against the violin's; how far the scroll is from the nut; depth of the neck; half the button's width
  // half the bridge's side, from the foot up: [across, height] in mm, then how wide its top is
  bridge: [[20.6, 0], [20.4, 1.6], [16, 3.6], [13.4, 6.2], [12.4, 9.5], [14.2, 12.2], [17.6, 13.6], [18.6, 16], [17.4, 18.6], [16.6, 21.5], [17.2, 25], [18.6, 27.2]], bridgeTop: 0.0193, cut: [1, 1], thick: 0.0044,
  tail: { long: 0.108, wide: 0.0205, end: 0.0108, top: 0.0338, low: 0.0112 }, chin: [-0.0385, -0.0560, 0], tuners: [-1],     // tailpiece; chin rest's middle from the end of the body, and how much higher it is; strings with a fine tuner (from the highest)
  silk: [0x24503c, 0x2b4a86, 0x4a3a80, 0x7c2c36, 0xa8842f],
};
const mix = (a, b, k) => a + (b - a) * k;

/** A skin over rows of points (all of the same length). close: join the last point of a row to the first; caps: fill the ends. */
export function skin(rows, { close = false, caps = false, uv = null, crease = 0 } = {}) {
  const n = rows[0].length, pos = [], uvs = [], idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uvs.push(...(uv ? uv(i, j, p) : [i / (rows.length - 1), j / (n - 1)])); }));
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < (close ? n : n - 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  if (caps) for (const [i, flip] of [[0, false], [rows.length - 1, true]]) {
    const at = pos.length / 3, r = rows[i], mid = [0, 1, 2].map((k) => r.reduce((s, p) => s + p[k], 0) / n); pos.push(...mid); uvs.push(0.5, 0.5);
    r.forEach((p) => { pos.push(...p); uvs.push(...(uv ? uv(i, 0, p) : [0, 0])); });
    for (let j = 0; j < n; j++) { const a = at + 1 + j, b = at + 1 + (j + 1) % n; if (flip) idx.push(at, b, a); else idx.push(at, a, b); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
  if (crease) g = toCreasedNormals(g, crease); else g.computeVertexNormals();
  return g;
}
/** Thin rod between two points, reusing one unit cylinder. */
const ROD = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
export function rod(material, r) { const m = new THREE.Mesh(ROD, material); m.userData.r = r; m.castShadow = true; return m; }
export function stretch(m, a, b, r = m.userData.r) { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / (l || 1))); m.scale.set(r, Math.max(l, 1e-5), r); }
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export class Violin3D {
  constructor(V, varnish = 'cremona') {
    this.V = V; this.group = new THREE.Group(); this.look = { ...LOOK, ...V.spec.look }; this.paint = paintOf(V.spec); this.under = -V.body.edge - V.body.ribs;
    const std = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.16, ...o });
    this.mat = {
      top: std({ alphaTest: 0.5, side: THREE.DoubleSide }), under: new THREE.MeshStandardMaterial({ alphaTest: 0.5, roughness: 0.9, color: 0x9a7a58, side: THREE.DoubleSide }), back: std({ side: THREE.DoubleSide }), rib: std({ side: THREE.DoubleSide }), edge: std({ side: THREE.DoubleSide }), scroll: std({ side: THREE.DoubleSide }),
      neck: new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide }), dark: new THREE.MeshBasicMaterial({ color: 0x080403, side: THREE.DoubleSide }),
      ebony: new THREE.MeshPhysicalMaterial({ map: ebonyPaint(), roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide }),
      fit: new THREE.MeshPhysicalMaterial({ color: 0x17110e, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
      bridge: new THREE.MeshStandardMaterial({ color: 0xe2b57a, roughness: 0.62 }), metal: new THREE.MeshStandardMaterial({ color: 0xd9dce2, roughness: 0.24, metalness: 1 }), gold: new THREE.MeshStandardMaterial({ color: 0xd8b25a, roughness: 0.28, metalness: 1 }),
      cork: new THREE.MeshStandardMaterial({ color: 0x9c7448, roughness: 1 }), steel: new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.26, metalness: 0.85 }), wound: new THREE.MeshStandardMaterial({ color: 0xcfd0d2, roughness: 0.34, metalness: 0.75 }),
    };
    for (const m of Object.values(this.mat)) if ('envMapIntensity' in m) m.envMapIntensity = m.metalness > 0.5 ? 0.6 : 0.26;
    this.mat.fit.envMapIntensity = 0.2; this.mat.ebony.envMapIntensity = 0.13;
    this.body(); this.neck(); this.head(); this.fittings(); this.strings(); this.setVarnish(varnish);
  }
  add(geometry, material, shadow = true) { const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = true; this.group.add(m); return m; }

  setVarnish(key) {
    const v = VARNISH[key] || VARNISH.cremona, M = this.mat; if (this.varnish === v) return; this.varnish = v; const { topPaint, maplePaint } = this.paint;
    for (const k of ['top', 'back', 'rib', 'scroll', 'neck']) M[k].map?.dispose();
    M.top.map = topPaint(v); M.under.map = M.top.map; M.back.map = maplePaint(v); M.rib.map = maplePaint(v, { w: 2048, h: 128, plate: false, step: 40, lean: 14, seed: 8 });
    M.scroll.map = maplePaint(v, { w: 512, h: 256, plate: false, step: 34, lean: 30, seed: 12, flame: 0.7 });
    M.neck.map = maplePaint({ base: '#cf9a5e', deep: '#8f5527', worn: '#e6bd86' }, { w: 1024, h: 256, plate: false, step: 40, lean: 26, seed: 21, flame: 0.6 });
    M.edge.color.set(v.base).lerp(new THREE.Color(v.deep), 0.35);
    for (const k of ['top', 'under', 'back', 'rib', 'scroll', 'neck']) M[k].needsUpdate = true;
  }

  // ---------------------------------------------------------------- body
  plate(rise, side, inset = 0.0012) {
    const { V, under: UNDER } = this, BODY = V.body, LEN = BODY.to - BODY.from, { archZ, halfWidth } = V.shape, [c0, c1] = V.spec.corners, { plateUV } = this.paint;
    const T = [0.0006]; for (let t = 0.0006; t < LEN - 0.0006;) { const near = Math.min(Math.abs(t - c0), Math.abs(t - c1), t * 0.5, (LEN - t) * 0.5); t = Math.min(LEN - 0.0006, t + clamp(near * 0.18, 0.0004, 0.0032)); T.push(t); }
    const U = []; for (let i = -28; i <= 28; i++) { const u = i / 28; U.push(Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.35)); }
    const height = (t, y) => { const w = halfWidth(t), d = Math.min(w - Math.abs(y), t, LEN - t); return archZ(t, y, rise) - 0.0008 * Math.exp(-(((d - 0.0075) / 0.0035) ** 2)); };
    const z0 = side > 0 ? 0 : UNDER - BODY.edge;
    const g = skin(T.map((t) => { const w = Math.max(0.0004, halfWidth(t) - inset); return U.map((u) => [BODY.from + t, u * w, z0 + side * height(t, u * w)]); }), { uv: (i, j, p) => plateUV(p[0] - BODY.from, p[1]) });
    // exact normals: the arching is a function
    const P = g.attributes.position, N = g.attributes.normal, e = 0.0006;
    for (let i = 0; i < P.count; i++) { const t = P.getX(i) - BODY.from, y = P.getY(i), dx = (archZ(t + e, y, rise) - archZ(t - e, y, rise)) / (2 * e), dy = (archZ(t, y + e, rise) - archZ(t, y - e, rise)) / (2 * e), l = Math.hypot(dx, dy, 1); N.setXYZ(i, -dx / l, -dy / l, side / l); }
    return g;
  }
  /** Something that follows the outline: profile = [[distance out, z]...]. */
  around(profile, uv) {
    const BODY = this.V.body, E = this.V.shape.outline(34), ring = [...E.map((p, i) => [p, i, 1]), ...E.slice(0, -1).reverse().map((p, i) => [p, E.length - 2 - i, -1])], total = E[E.length - 1].s * 2;
    const rows = ring.map(([p, i, s]) => { const a = E[Math.max(0, i - 1)], b = E[Math.min(E.length - 1, i + 1)], l = Math.hypot(b.t - a.t, b.w - a.w), n = [-(b.w - a.w) / l, (b.t - a.t) / l]; return profile.map(([d, z]) => [BODY.from + p.t + n[0] * d, s * Math.max(0, p.w + n[1] * d), z]); });
    return skin(rows, { uv: uv || ((i, j) => { const [p, , s] = ring[i]; return [(s > 0 ? p.s : total - p.s) / 0.42, j / (profile.length - 1)]; }) });
  }
  body() {
    const M = this.mat, BODY = this.V.body, UNDER = this.under, bw = this.look.button, r = 0.0021, lip = (z) => Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 - i / 10 * Math.PI; return [-0.0016 + 0.0024 * Math.cos(a) - (i === 0 ? 0.0008 : 0), z + r * Math.sin(a)]; });
    this.add(this.plate(BODY.arch, 1), M.top); const low = this.add(this.plate(BODY.arch, 1), M.under, false); low.position.z = -0.0026;
    this.add(this.plate(BODY.back, -1), M.back);
    this.add(this.around(lip(-0.002)), M.edge); this.add(this.around(lip(UNDER - 0.002)), M.edge);
    this.add(this.around([[-0.0016, -0.0041], [-0.006, -0.0041]]), M.edge, false); this.add(this.around([[-0.0016, UNDER + 0.0001], [-0.006, UNDER + 0.0001]]), M.edge, false);
    this.add(this.around([[-BODY.over, -0.0035], [-BODY.over, UNDER]]), M.rib);
    const floor = this.add(this.plate(0.004, 1, 0.0045), M.dark, false); floor.position.set(0.04 * (BODY.from + BODY.to) / 2, 0, -0.022); floor.scale.set(0.96, 0.96, 1);   // darkness inside, clear of the ribs
    const button = this.add(new THREE.CylinderGeometry(bw, bw, 0.004, 32).rotateX(Math.PI / 2), M.edge); button.position.set(BODY.from - 0.0005, 0, UNDER - 0.002);
  }

  // ---------------------------------------------------------------- neck, fingerboard, pegbox, scroll
  neck() {
    const V = this.V, M = this.mat, BODY = V.body, BOARD_END = V.boardEnd, UNDER = this.under, X = Array.from({ length: 41 }, (_, i) => mix(-0.004, BODY.from + 0.001, (i / 40) ** 0.9));
    const rows = X.map((x) => {
      const hw = V.boardW(Math.max(0, x)) / 2 - 0.0002, top = V.boardZ(x, hw) - 0.004, h = smooth((x - BODY.from + 0.030) / 0.030), deep = mix(this.look.neck + 0.0012 * clamp(x / 0.1, 0, 1), top - UNDER + 0.003, h ** 1.6);
      return Array.from({ length: 33 }, (_, j) => { const a = j / 32 * Math.PI, c = Math.cos(a), s = Math.sin(a), narrow = 1 - 0.36 * h * s; return [x, hw * Math.sign(c) * Math.abs(c) ** mix(0.9, 0.55, h) * narrow, top - deep * s ** 0.92]; });
    });
    this.add(skin(rows, { uv: (i, j) => [i / 40 * 1.2, j / 32] }), M.neck);
    const edge = 0.0046, B = Array.from({ length: 34 }, (_, i) => i / 33 * BOARD_END);
    this.add(skin(B.map((x) => {
      const hw = V.boardW(x) / 2, zs = V.boardZ(x, hw), r = [];
      for (let j = 0; j <= 20; j++) { const y = mix(-hw, hw, j / 20) * 0.985; r.push([x, y, V.boardZ(x, y)]); }
      r.push([x, hw, zs - 0.0005], [x, hw, zs - edge], [x, hw * 0.5, zs - edge + (x > 0.13 ? 0.0012 : 0)], [x, -hw * 0.5, zs - edge + (x > 0.13 ? 0.0012 : 0)], [x, -hw, zs - edge], [x, -hw, zs - 0.0005]); return r;
    }), { close: true, caps: true, crease: 0.5, uv: (i, j, p) => [p[0] / 0.2, p[1] / 0.05] }), M.ebony);
    const nw = V.boardW(0) / 2; this.add(skin([-0.0052, -0.0045, -0.0006, 0].map((x, i) => { const r = [], d = i === 0 ? 0.001 : 0; for (let j = 0; j <= 16; j++) { const y = mix(-nw, nw, j / 16); r.push([x, y, V.boardZ(0, y) + 0.0005 - d]); } r.push([x, nw, -0.006], [x, -nw, -0.006]); return r; }), { close: true, caps: true, crease: 0.6 }), M.ebony);
  }
  head() {
    const V = this.V, M = this.mat, n = V.n, k0 = this.look.head, C = [-this.look.headAt - (n - 4) * 0.008, -0.0165 * k0], R0 = 0.0208 * k0, end = C[0] + 0.0035 * k0, w0 = V.boardW(0) / 2 - 0.0002;
    const wide = (k) => mix(w0, 0.0083 * k0, k ** 0.85), front = (k) => mix(mix(-0.0035, C[1] + 0.0062 * k0, k ** 1.1), C[1] - 0.0100 * k0, smooth((k - 0.80) / 0.15)), back = (k) => mix(-0.0195 * k0, C[1] - R0 + 0.0008, smooth(Math.min(1, k * 1.9)) * 0.62 + k * 0.38);
    // the pegbox: a trough with walls 5 mm thick
    const rows = []; for (let i = 0; i <= 40; i++) {
      const k = i / 40, x = mix(-0.0045, end, k), h = wide(k), t = front(k), b = back(k), wall = mix(0.0052, 0.0035, k), deep = Math.min(smooth((k - 0.02) / 0.05), smooth((0.79 - k) / 0.05)), f = mix(t, b + 0.0055, deep);
      rows.push([[h, t], [h, mix(t, b, 0.5)], [h * 0.98, b + 0.004], [h * 0.8, b + 0.0008], [0, b], [-h * 0.8, b + 0.0008], [-h * 0.98, b + 0.004], [-h, mix(t, b, 0.5)], [-h, t], [-h + wall, t], [-h + wall, f], [h - wall, f], [h - wall, t]].map(([y, z]) => [x, y, z]));
    }
    this.add(skin(rows, { close: true, caps: true, crease: 0.6, uv: (i, j, p) => [p[0] / 0.1, p[2] / 0.05 + (p[1] > 0 ? 0 : 0.5)] }), M.scroll);
    // the scroll: a spiral band that gets wider toward the eye, so that every turn stands out from the last
    const turns = 2.12, end2 = turns * 2 * Math.PI, from = -0.62, r = (a) => R0 * Math.exp(-0.112 * Math.max(0, a)) * (a < 0 ? 1 + 0.10 * a * a : 1), wideAt = (a) => k0 * (0.0066 + 0.0137 * clamp((a + 0.3) / end2, 0, 1) ** 0.95 + 0.0018 * smooth(-a / 0.6)), pt = (a, q, y) => [C[0] - Math.sin(a) * q, y, C[1] - Math.cos(a) * q], band = [], N = 190;
    for (let i = 0; i <= N; i++) {
      const a = mix(from, end2, i / N), q = r(a), y = wideAt(a), inner = a + 2 * Math.PI < end2 ? r(a + 2 * Math.PI) : 0.0035 * k0, up = a + 2 * Math.PI < end2 ? wideAt(a + 2 * Math.PI) : wideAt(end2) + 0.0006, flute = 0.0011, row = [];
      const half = [[q - flute, 0], [q - flute * 0.8, y * 0.35], [q, y * 0.62], [q - 0.0001, y * 0.78], [q, y - 0.0009], [q - 0.0007, y], [mix(q, inner, 0.45), y - 0.0007], [mix(q, inner, 0.85), y + 0.0006], [inner + 0.0002, mix(y, up, 0.5)], [inner, up]];
      for (const [h, z] of half.slice().reverse()) row.push(pt(a, h, z)); for (const [h, z] of half.slice(1)) row.push(pt(a, h, -z)); band.push(row);
    }
    this.add(skin(band, { crease: 0.75, uv: (i, j) => [i / 60, j / 18] }), M.scroll);
    for (const s of [1, -1]) { const eye = this.add(new THREE.SphereGeometry(1, 24, 12), M.scroll); eye.scale.set(0.0052 * k0, 0.0014, 0.0052 * k0); eye.position.set(C[0], s * (wideAt(end2) + 0.0002), C[1]); }
    // pegs: the low strings' on the bass side, the high ones' on the treble side
    const low = Math.ceil(n / 2), place = V.open.map((_, i) => (i < low ? [-1, i] : [1, n - 1 - i])); this.pegs = [];
    const shape = lathe([[0, 0], [0.0034, 0], [0.0036, 0.012], [0.0040, 0.026], [0.0042, 0.034], [0.0058, 0.0348], [0.0058, 0.037], [0.0036, 0.0385], [0.0034, 0.042], [0.0030, 0.046]]), head = lathe([[0, -0.0036], [0.0055, -0.0034], [0.0092, -0.002], [0.0100, 0], [0.0092, 0.002], [0.0055, 0.0034], [0, 0.0036]], 36);
    place.forEach(([side, k], i) => {
      const x = (-0.0165 - k * 0.0245 - (side > 0 ? 0.009 : 0)) * k0, f = (x + 0.0045) / (end + 0.0045), z = mix(front(f), back(f), 0.42), h = wide(f), peg = new THREE.Group();
      const shaft = new THREE.Mesh(shape, M.fit), knob = new THREE.Mesh(head, M.fit), pin = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 12, 8), M.gold);
      knob.rotation.x = Math.PI / 2; knob.scale.set(1, 1, 0.86); knob.position.y = 0.0555; pin.position.y = 0.0646; for (const m of [shaft, knob, pin]) { m.castShadow = true; peg.add(m); }
      peg.position.set(x, -side * (h + 0.0015), z); peg.quaternion.setFromUnitVectors(UP, V3([0, side, 0])); peg.rotateY(0.5 + i * 1.1); this.group.add(peg);
      this.pegs.push([x, V.nut[i][1] * 0.45, z + 0.0042]);
    });
  }

  // ---------------------------------------------------------------- bridge, tailpiece, chin rest
  fittings() {
    const V = this.V, M = this.mat, look = this.look, { bridgeX: BRIDGE_X, tailX: TAIL_X, body: BODY } = V, { topZ } = V.shape, UNDER = this.under, wide = V.bridgeW / V.spec.sets[4].bridge;
    const s = new THREE.Shape(), top = (y) => V.crownZ(y) + 0.0002, m = (a) => a.map((v) => v / 1000), z0 = 0, right = look.bridge, [cx, cy] = look.cut;
    // drawn flat: y across, height from the feet; the feet stand on the arching
    const foot = topZ(BRIDGE_X, 0.016) - 0.0006, H = (y) => top(y) - foot; s.moveTo(0.0085 * cx * wide, z0); s.lineTo(right[0][0] / 1000 * wide, 0);
    s.splineThru(right.slice(1).map((p) => new THREE.Vector2(...m(p)).multiply(new THREE.Vector2(wide, 1)))); const e = look.bridgeTop * wide; s.lineTo(e, H(e) - 0.0012); for (let i = 0; i <= 24; i++) { const y = mix(e * 0.98, -e * 0.98, i / 24); s.lineTo(y, H(y)); } s.lineTo(-e, H(-e) - 0.0012);
    s.splineThru(right.slice(1).reverse().map((p) => new THREE.Vector2(-p[0] / 1000 * wide, p[1] / 1000))); s.lineTo(-right[0][0] / 1000 * wide, 0); s.lineTo(-0.0085 * cx * wide, 0); s.splineThru([[-8, 2.2], [-6.4, 5.4], [-3, 7.4], [0, 6.6], [3, 7.4], [6.4, 5.4], [8, 2.2], [8.5, 0]].map(([a, b]) => new THREE.Vector2(a * cx / 1000 * wide, b * cy / 1000)));
    const hole = (pts) => { const h = new THREE.Path(); h.setFromPoints(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a * cx / 1000 * wide, b * cy / 1000))).getPoints(48)); s.holes.push(h); };
    hole([[0, 14.4], [2.2, 17.5], [3.9, 20], [2.6, 22.4], [0, 20.6], [-2.6, 22.4], [-3.9, 20], [-2.2, 17.5], [0, 14.4]]);
    for (const k of [1, -1]) hole([[9.6, 15.6], [13.4, 17], [14.2, 19.6], [12.4, 21.6], [10.6, 20.2], [11.4, 18.6], [9.6, 18.4], [8.6, 17], [9.6, 15.6]].map(([a, b]) => [a * k, b]));
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 16 }), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = P.getX(i), h = P.getY(i), t = mix(look.thick, 0.0014, clamp(h / 0.033, 0, 1)), z = P.getZ(i); P.setXYZ(i, BRIDGE_X + 0.0014 - z * t + 0.0006, y, h + foot + (h < 0.003 ? topZ(BRIDGE_X, y) - 0.0002 - foot : 0) * (1 - clamp(h / 0.003, 0, 1))); }
    // (x runs backward through the thickness, so the faces keep their winding)
    g.computeVertexNormals(); this.add(toCreasedNormals(g, 0.6), M.bridge); M.bridge.side = THREE.DoubleSide;

    const T = look.tail, tail = [], tw = T.wide * (V.n === 5 ? 1.15 : 1); for (let i = 0; i <= 26; i++) {
      const k = i / 26, x = TAIL_X + k * T.long, w = mix(tw, T.end, smooth(k * 1.05) * 0.55 + k * 0.45) * (k < 0.04 ? 0.94 + 1.5 * k : k > 0.95 ? 1 - (k - 0.95) * 5 : 1), z = mix(T.top, T.low, k), r = [];
      for (let j = 0; j <= 16; j++) { const y = mix(-w, w, j / 16), u = Math.abs(y / w); r.push([x + (k < 0.03 ? -0.003 * (1 - u * u) : 0), y, z - 0.0062 * u * u - 0.0008 * u ** 8]); } r.push([x, w * 0.9, z - 0.0092], [x, -w * 0.9, z - 0.0092]); tail.push(r);
    }
    this.add(skin(tail, { close: true, caps: true, crease: 0.55 }), M.fit);
    this.tailTop = (x, y) => { const k = (x - TAIL_X) / T.long, w = mix(tw, T.end, smooth(k * 1.05) * 0.55 + k * 0.45); return mix(T.top, T.low, k) - 0.0062 * (y / w) ** 2; };
    // fine tuner of the E string, tail gut, saddle, end button
    for (const q of look.tuners) { const E = V.tail[V.n + q], ty = E[1] * 0.96, screw = this.add(lathe([[0, 0], [0.0011, 0], [0.0011, 0.007], [0.0036, 0.0072], [0.0038, 0.0095], [0.0032, 0.0104], [0, 0.0106]], 20), M.metal); screw.quaternion.setFromUnitVectors(UP, V3([0.22, 0.1, 0.97]).normalize()); screw.position.set(TAIL_X + 0.0165, ty, this.tailTop(TAIL_X + 0.0165, ty) - 0.001);
    const lever = rod(M.metal, 0.0013); stretch(lever, V3([TAIL_X + 0.001, ty, E[2] - 0.001]), V3([TAIL_X + 0.019, ty, this.tailTop(TAIL_X + 0.019, ty) + 0.0016])); this.group.add(lever); }
    const saddle = this.add(new THREE.BoxGeometry(0.007, 0.034, 0.009), M.fit); saddle.position.set(BODY.to - 0.0034, 0, 0.0015);
    for (const k of [1, -1]) { const a = rod(M.fit, 0.00115), b = rod(M.fit, 0.00115); stretch(a, V3([TAIL_X + T.long - 0.008, k * 0.0045, T.low - 0.0027]), V3([BODY.to + 0.0008, k * 0.0045, 0.0058])); stretch(b, V3([BODY.to + 0.0008, k * 0.0045, 0.0058]), V3([BODY.to + 0.006, k * 0.0035, -0.019])); this.group.add(a, b); }
    const button = this.add(lathe([[0, 0], [0.0055, 0], [0.0045, 0.006], [0.0062, 0.010], [0.0074, 0.013], [0.0060, 0.016], [0, 0.017]]), M.fit); button.quaternion.setFromUnitVectors(UP, V3([1, 0, 0])); button.position.set(BODY.to - 0.003, 0, -0.019);
    this.chinRest();
  }
  /** A cupped plate over the lower bout on the bass side, on cork, held by a clamp around the edge. */
  chinRest() {
    const M = this.mat, BODY = this.V.body, UNDER = this.under, [cx, cy, up] = this.look.chin, c = [BODY.to + cx, cy], rim = (a) => { const s = (v, p) => Math.sign(v) * Math.abs(v) ** p, x = s(Math.cos(a), 0.86), y = s(Math.sin(a), 0.86), in_ = Math.max(0, y); return [c[0] + (0.0365 - 0.013 * in_ ** 1.5) * x + 0.008 * in_ ** 2 - 0.003 * (1 - y * y) * (x < 0 ? 1 : 0), c[1] + (y > 0 ? 0.056 : 0.040) * y]; };
    const h = (k, a) => 0.0305 + up + 0.0060 * k ** 3 - 0.0065 * (1 - k * k) + 0.004 * Math.max(0, Math.cos(a)) * k ** 2 - 0.004 * Math.max(0, -Math.cos(a)) * k * k - 0.005 * Math.max(0, Math.sin(a)) * k, rows = [];
    for (let i = 0; i <= 64; i++) { const a = i / 64 * 2 * Math.PI, [x, y] = rim(a), r = []; for (const k of [0.001, 0.2, 0.4, 0.6, 0.78, 0.9, 0.97, 1]) r.push([mix(c[0], x, k), mix(c[1], y, k), h(k, a)]); for (const [k, d] of [[1.012, 0.0016], [1, 0.0036], [0.94, 0.0052], [0.7, 0.0075], [0.3, 0.0085], [0.001, 0.0085]]) r.push([mix(c[0], x, k), mix(c[1], y, k), h(Math.min(1, k), a) - d]); rows.push(r); }
    this.add(skin(rows), M.fit);
    for (const dy of [-0.022, 0.022]) {
      const y = c[1] + 0.006 + dy, x = BODY.from + BODY.long - 0.0035 - 0.42 * y * y / 0.1 * (0.356 / BODY.long) - 0.002, top = rod(M.gold, 0.0014), barrel = rod(M.gold, 0.0032), low = rod(M.gold, 0.0014);
      stretch(top, V3([x + 0.0075, y, -0.006]), V3([x + 0.004, y, 0.028 + up])); stretch(barrel, V3([x + 0.0075, y, -0.010]), V3([x + 0.0075, y, -0.030])); stretch(low, V3([x + 0.0075, y, -0.029]), V3([x + 0.0075, y, UNDER - 0.006])); this.group.add(top, barrel, low);
      const pad = this.add(new THREE.BoxGeometry(0.014, 0.012, 0.003), M.fit); pad.position.set(x + 0.001, y, UNDER - 0.0062); const cork = this.add(new THREE.BoxGeometry(0.020, 0.016, 0.0075), M.cork); cork.position.set(x - 0.012, y, 0.004); const block = this.add(new THREE.BoxGeometry(0.018, 0.014, 0.018), M.fit); block.position.set(x - 0.012, y, 0.0165);
    }
  }

  // ---------------------------------------------------------------- strings
  strings() {
    const V = this.V, M = this.mat, silk = this.look.silk.slice(this.look.silk.length - V.n), { tailX: TAIL_X } = V, fine = (i) => this.look.tuners.includes(i - V.n), plain = this.look.plain ?? 1;
    this.str = V.open.map((_, i) => {
      const m = i >= V.n - plain ? M.steel : M.wound, r = V.gauge[i], parts = [0, 1].map(() => { const x = rod(m, r); this.group.add(x); return x; });
      const nut = V3(V.nut[i]), bridge = V3(V.bridge[i]), end = fine(i) ? V3([TAIL_X + 0.001, V.tail[i][1] * 0.96, V.tail[i][2] + 0.001]) : V3([TAIL_X + 0.004, V.tail[i][1], this.tailTop(TAIL_X + 0.004, V.tail[i][1]) + r]);
      const back = rod(m, r), wrap = rod(new THREE.MeshStandardMaterial({ color: silk[i], roughness: 0.7 }), r * 1.25 + 0.00012), peg = rod(m, r), silk2 = rod(wrap.material, r * 1.15 + 0.0001), peak = nut.clone().add(V3([-0.005, 0, -0.0004]));
      stretch(back, bridge, end); stretch(wrap, end.clone().lerp(bridge, 0.5), end); stretch(peg, peak, V3(this.pegs[i])); stretch(silk2, peak.clone().lerp(V3(this.pegs[i]), 0.25), V3(this.pegs[i])); this.group.add(back, wrap, peg, silk2);
      const over = rod(m, r); stretch(over, nut, peak); this.group.add(over);
      // a ringing string is a blur: a thin spindle from finger to bridge
      const blur = new THREE.Mesh(SPINDLE, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); blur.visible = false; this.group.add(blur);
      return { parts, blur };
    });
  }
  /** Bend string i down to the finger at `point` (or null for an open string); ring 0..1 with a color; bow: where it is touched. */
  setString(i, point, ring, color, now) {
    const V = this.V, s = this.str[i], a = V3(V.nut[i]), b = V3(V.bridge[i]), p = point ? V3(point) : a.clone().lerp(b, 0.3), from = point ? p : a, d = b.clone().sub(from), l = d.length();
    stretch(s.parts[0], a, p); stretch(s.parts[1], p, b);
    s.blur.visible = ring > 0.02; if (!s.blur.visible) return;
    const amp = (0.0006 + 0.0011 * ring) * (0.88 + 0.12 * Math.sin(now * 57 + i)), Yax = d.multiplyScalar(1 / l), Zax = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), Yax).normalize(), Xax = new THREE.Vector3().crossVectors(Yax, Zax);
    s.blur.matrixAutoUpdate = false; s.blur.matrix.makeBasis(Xax.multiplyScalar(amp), Yax.clone().multiplyScalar(l), Zax.multiplyScalar(amp * 0.35)).setPosition(from.clone().add(b).multiplyScalar(0.5)); s.blur.matrixWorldNeedsUpdate = true;
    s.blur.material.color.set(color); s.blur.material.opacity = 0.35 + 0.4 * ring;
  }
}
const SPINDLE = new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => new THREE.Vector2(Math.sin(i / 24 * Math.PI) + 0.12, i / 24 - 0.5)), 10);
