// Parts of a woodwind as geometry, in the millimeters of mech.js: turned tubes, key cups with their pads, rods on posts,
// arms and spatulas, pearls. Maker collects them per moving key and welds them together, so that an instrument of some
// five hundred parts is drawn as a few dozen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vec } from '../../../../lilyShell/js/handsolve.js';
const { sub, add, mul, dot, cross, len, unit } = vec, V = (a) => new THREE.Vector3(...a);
export const lerp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

/** A matrix that puts the y axis along n at p; `face` turns z that way as well as it can. */
export function frame(p, n, face = null) {
  const y = unit(n), f = face || (Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), z = unit(sub(f, mul(y, dot(f, y)))), x = cross(y, z);
  return new THREE.Matrix4().makeBasis(V(x), V(y), V(z)).setPosition(V(p));
}
export const put = (geo, p, n, face) => geo.applyMatrix4(frame(p, n, face));
/** Turned on a lathe: [radius, height] from bottom to top. */
export const turned = (rows, seg = 40) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), seg);
/** Corners rounded by r: a profile for turned() without razor edges. */
export function rounded(rows, r = 0.3, n = 3) {
  const out = [rows[0]];
  for (let i = 1; i + 1 < rows.length; i++) {
    const [a, b, c] = [rows[i - 1], rows[i], rows[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, la * 0.45, lc * 0.45), s = [b[0] + (a[0] - b[0]) * k / la, b[1] + (a[1] - b[1]) * k / la], e = [b[0] + (c[0] - b[0]) * k / lc, b[1] + (c[1] - b[1]) * k / lc];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
  }
  out.push(rows[rows.length - 1]); return out;
}
export function cylinder(a, b, r, r2 = r, seg = 16, open = false) { const d = sub(b, a), l = len(d); return new THREE.CylinderGeometry(r2, r, l, seg, 1, open).translate(0, l / 2, 0).applyMatrix4(frame(a, d)); }
export const ball = (p, r, seg = 16) => new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)).translate(...p);

/** Skin over rings of points, all of the same length, with rounded normals; closed at both ends unless open. */
export function skin(rings, { open = false, loop = false } = {}) {
  const n = rings[0].length, pos = rings.flat(2), idx = [], R = rings.length;
  for (let i = 0; i + (loop ? 0 : 1) < R; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n, c = ((i + 1) % R) * n + k, d = ((i + 1) % R) * n + (k + 1) % n; idx.push(a, b, c, b, d, c); }
  if (!open && !loop) for (const [i, flip] of [[0, true], [R - 1, false]]) {
    const r = rings[i], m = [0, 1, 2].map((j) => r.reduce((s, p) => s + p[j], 0) / n), at = pos.length / 3; pos.push(...m);
    for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; if (flip) idx.push(b, a, at); else idx.push(a, b, at); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}
/** Smooth curve through rows of numbers, `n` steps between neighbors. */
export function smoothRows(rows, n = 6) {
  if (rows.length < 3) return Array.from({ length: n + 1 }, (_, i) => lerp(rows[0], rows[rows.length - 1], i / n));
  const out = [], at = (i) => rows[Math.max(0, Math.min(rows.length - 1, i))];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) {
    const t = j / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  out.push(rows[rows.length - 1]); return out;
}
/**
 * A bar of changing width and thickness along points: rows [x, y, z, half width, half thickness], `up` the way its broad
 * face looks (one vector, or one per row). Its ends are rounded; dome lifts the middle of the broad face.
 */
export function bar(rows, up, { n = 6, dome = 0.25, blunt = false } = {}) {
  const many = Array.isArray(up[0]), path = smoothRows(rows.map((r, i) => [...r, ...(many ? up[i] : up)]), n), rings = [];
  const K = 14;
  path.forEach((q, i) => {
    const p = q.slice(0, 3), a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = unit(sub(b.slice(0, 3), a.slice(0, 3))), u0 = q.slice(5, 8), u = unit(sub(u0, mul(t, dot(u0, t)))), s = cross(u, t), w = Math.max(0.05, q[3]), h = Math.max(0.05, q[4]);
    const ring = (o, kw, kh) => Array.from({ length: K }, (_, k) => { const g = k / K * Math.PI * 2, c = Math.cos(g), z = Math.sin(g), e = 0.55, x = Math.sign(c) * Math.abs(c) ** e * w * kw, y = Math.sign(z) * Math.abs(z) ** 0.7 * h * kh + (z > 0 ? dome * h * (1 - (x / w) ** 2) : 0); return add(add(add(p, mul(t, o)), mul(s, x)), mul(u, y)); });
    // rounded ends: a few narrowing rings beyond the last point
    if (i === 0 && !blunt) for (const g of [1.45, 1.2, 0.8, 0.4]) rings.push(ring(-w * Math.sin(g), Math.cos(g), 0.5 + 0.5 * Math.cos(g)));
    rings.push(ring(0, 1, 1));
    if (i === path.length - 1 && !blunt) for (const g of [0.4, 0.8, 1.2, 1.45]) rings.push(ring(w * Math.sin(g), Math.cos(g), 0.5 + 0.5 * Math.cos(g)));
  });
  return skin(rings);
}
/** A round wire or tube along points, radius per point. */
export function wire(points, r, { n = 8, seg = 12, open = false } = {}) {
  const rows = smoothRows(points.map((p, i) => [...p, Array.isArray(r) ? r[i] : r]), n), rings = []; let s = null;
  rows.forEach((q, i) => {
    const a = rows[Math.max(0, i - 1)].slice(0, 3), b = rows[Math.min(rows.length - 1, i + 1)].slice(0, 3), t = unit(sub(b, a));
    if (!s) s = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    s = unit(sub(s, mul(t, dot(s, t)))); const u = cross(t, s);
    rings.push(Array.from({ length: seg }, (_, k) => { const g = k / seg * Math.PI * 2; return add(q.slice(0, 3), add(mul(s, q[3] * Math.cos(g)), mul(u, q[3] * Math.sin(g)))); }));
  });
  return skin(rings, { open });
}
/** A flat plate from an outline of [x, y], thickness t, laid at p with its face to n and its y toward `face`; softly rounded at the edge. */
export function plate(points, t, p, n, face, { soft = 0.35, smooth = true } = {}) {
  const s = new THREE.Shape(); if (smooth) { const v = points.map(([x, y]) => new THREE.Vector2(x, y)); s.setFromPoints(new THREE.SplineCurve([...v, v[0]]).getPoints(points.length * 8)); } else s.setFromPoints(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, t - 2 * soft), bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 3, curveSegments: 12 }).translate(0, 0, soft - t / 2);
  const z = unit(n), y = unit(sub(face, mul(z, dot(face, z)))), x = cross(y, z);
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(V(x), V(y), V(z)).setPosition(V(p)));
}

// ---------------------------------------------------------------- key parts
/** A key cup lying closed on its hole: base at height 0. style: 'dome' (sax), 'flat' (flute), 'ring' (open hole). */
export function cup(r, style = 'flat', hole = 0) {
  if (style === 'ring') return turned(rounded([[hole, 0.2], [r - 0.7, 0], [r, 0.2], [r, 2.0], [r * 0.86, 3.0], [hole + 0.9, 3.5], [hole, 3.2], [hole, 0.2]], 0.35), 48);
  if (style === 'dome') return turned([...rounded([[r - 0.8, -0.2], [r, 0], [r, 2.6], [r * 0.9, 3.8]], 0.5), [r * 0.7, 4.5], [r * 0.45, 4.95], [r * 0.2, 5.1], [0, 5.15]], 48);
  return turned([...rounded([[r - 0.7, 0], [r, 0.2], [r, 2.1], [r * 0.8, 3.1], [r * 0.6, 3.15], [r * 0.58, 2.8], [r * 0.5, 2.8]], 0.25), [r * 0.25, 2.95], [0, 3]], 48);
}
export const pearl = (r, h = 1.6) => turned([[r * 0.98, -h], [r, -h * 0.3], [r * 0.94, h * 0.2], [r * 0.75, h * 0.42], [r * 0.4, h * 0.5], [0, h * 0.45]], 36);

export class Maker {
  /** mats: { name: material }. Parts for a key ride on it; parts for a touch also light up with it. */
  constructor(sys, mats) { this.sys = sys; this.mats = mats; this.box = new Map(); }
  add(geo, mat = 'key', { key = '', touch = '' } = {}) {
    if (geo.index) geo = geo.toNonIndexed(); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    const id = [key, touch, mat].join('|'); if (!this.box.has(id)) this.box.set(id, []); this.box.get(id).push(geo); return this;
  }
  at(s, phi, h) { return this.sys.body.at(s, phi, h).p; }

  /** Posts on the body that carry a rod: at each s a stem from the surface to a ball. */
  posts(phi, h, list, { r = 2.4, mat = 'key', stem = 1.3, foot = 2.6 } = {}) {
    for (const s of list) { const a = this.at(s, phi, -0.6), b = this.at(s, phi, h), n = this.sys.body.at(s, phi).n; this.add(put(turned([[foot, 0], [foot * 0.96, 0.7], [stem * 1.15, 1.6], [stem, h * 0.6], [stem * 1.2, h]], 20), a, n), mat).add(ball(b, r), mat); }
    return this;
  }
  /** The steel a row of keys turns on. */
  rod(phi, h, s0, s1, r = 1.1, mat = 'steel') { return this.add(cylinder(this.at(s0, phi, h), this.at(s1, phi, h), r), mat); }
  /** The sleeve of a key round its rod, with a collar at each end. */
  sleeve(id, { a, b, r = 1.75, mat = 'key', gap = 0.6 } = {}) {
    const k = this.sys.keys[id]; a ||= k.a; b ||= k.b; const u = unit(sub(b, a)); a = add(a, mul(u, gap)); b = sub(b, mul(u, gap)); const o = { key: id };
    this.add(cylinder(a, b, r), mat, o); for (const [p, d] of [[a, 1], [b, -1]]) this.add(cylinder(p, add(p, mul(u, d * 1.4)), r + 0.45), mat, o); return this;
  }
  /** The nearest point of a key's rod to p. */
  foot(id, p) { const k = this.sys.keys[id]; return add(k.a, mul(k.u, Math.max(1, Math.min(len(sub(k.b, k.a)) - 1, dot(sub(p, k.a), k.u))))); }

  /** Cup, pad and arm of a key, and the chimney of its hole in the body. */
  cupOf(id, { style = 'flat', r, touch = '', arm = true, mat = 'key', from = null, armW = 1.7, hole = 0, chimney = true, tone = 'body', lift = 0.6 } = {}) {
    const { pad } = this.sys.keys[id], n = pad.n, R = r || pad.d / 2 + 2, o = { key: id, touch }, H = style === 'dome' ? 5 : 3.1;
    this.add(put(cup(R, style, hole), add(pad.p, mul(n, lift)), n), mat, o);
    this.add(put(turned([[hole, -0.5], [R - 0.75, -0.5], [R - 0.75, 0.4], [hole, 0.4]], 40), add(pad.p, mul(n, lift - 0.1)), n), 'pad', { key: id });
    if (chimney) this.hole(pad, tone);
    if (arm) {
      const a = from || this.foot(id, pad.p), d = sub(pad.p, a), flat = sub(d, mul(n, dot(d, n))), away = unit(flat), edge = add(sub(pad.p, mul(away, R)), mul(n, lift + H * 0.62)), mid = add(sub(pad.p, mul(away, R * 0.45)), mul(n, lift + H + 0.1)), tip = add(pad.p, mul(n, lift + H + (style === 'dome' ? 0.2 : 0)));
      const rise = add(a, mul(n, Math.max(0.6, Math.min(2.5, dot(sub(edge, a), n) * 0.6))));
      const rows = style === 'dome' ? [[...a, armW, 1.3], [...lerp(rise, edge, 0.4), armW * 0.9, 1.3], [...edge, armW, 1.2], [...mid, armW * 1.1, 0.9], [...tip, armW * 0.7, 0.6]] : [[...a, armW, 1.2], [...lerp(rise, edge, 0.5), armW * 0.8, 1.1], [...edge, armW * 1.25, 0.95], ...(hole ? [] : [[...mid, armW * 0.75, 0.5], [...tip, 0.3, 0.25]])];
      this.add(bar(rows, n), mat, { key: id, touch: '' });
    }
    return this;
  }
  /** A tone hole: a drawn chimney with a dark inside. */
  hole(pad, tone = 'body', wall = 0.55) {
    const r = pad.d / 2, low = (pad.h ?? 1) + Math.min(r * r / 20, 6) + 1;
    this.add(put(turned(rounded([[r + wall, -low], [r + wall, -0.5], [r + wall + 0.15, -0.2], [r + wall * 0.5, 0], [r, -0.3], [r, -low]], 0.15), 40), pad.p, pad.n), tone);
    this.add(put(new THREE.CircleGeometry(r + 0.1, 36).rotateX(-Math.PI / 2), add(pad.p, mul(pad.n, -1.1)), pad.n), 'dark'); return this;
  }
  /** Rows [s, phi, h, half width, half thickness] on the body as a lever of a key; the face looks away from the body unless `up`. */
  lever(id, rows, { touch = '', mat = 'key', up = null, dome, n } = {}) {
    const pts = rows.map(([s, phi, h, w, t]) => [...this.at(s, phi, h), w, t]), ups = rows.map(([s, phi]) => this.sys.body.at(s, phi).n);
    return this.add(bar(pts, up || ups, { dome, n }), mat, { key: id, touch });
  }

  /** Weld everything: { root, keys: { id: group }, touches: { id: [materials] } }. */
  weld() {
    const root = new THREE.Group(), keys = {}, touches = {};
    for (const id in this.sys.keys) { const g = keys[id] = new THREE.Group(); g.matrixAutoUpdate = false; root.add(g); }
    for (const [id, list] of this.box) {
      const [key, touch, mat] = id.split('|'), geo = mergeGeometries(list, false); if (!geo) throw new Error('cannot weld ' + id);
      geo.computeBoundingSphere();
      let m = this.mats[mat]; if (!m) throw new Error('no material ' + mat);
      if (touch) { m = m.clone(); m.userData.of = mat; (touches[touch] ||= []).push(m); }
      const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = !m.transparent; (key ? keys[key] : root).add(mesh);
      if (mat === 'dark') mesh.castShadow = false;
    }
    return { root, keys, touches };
  }
}

// ---------------------------------------------------------------- materials
const METALS = {
  silver: { color: 0xe4e4e0, rough: 0.15 }, nickel: { color: 0xd3d3cb, rough: 0.2 }, gold: { color: 0xf0b45c, rough: 0.16 }, lacquer: { color: 0xf4b34c, rough: 0.19 }, rose: { color: 0xe8a184, rough: 0.17 }, black: { color: 0x1a1a1e, rough: 0.2 }, steel: { color: 0xb9bbc0, rough: 0.24 }, bronze: { color: 0xb9804a, rough: 0.3 },
};
export function metal(name, extra = {}) { const m = METALS[name]; return new THREE.MeshPhysicalMaterial({ color: m.color, metalness: name === 'black' ? 0.75 : 1, roughness: m.rough, clearcoat: /lacquer|black/.test(name) ? 0.7 : 0.15, clearcoatRoughness: 0.12, ...extra }); }
export const matte = (color, rough = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: rough });
export const nacre = () => new THREE.MeshPhysicalMaterial({ color: 0xf6f3ec, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.5, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 460], sheen: 0.2 });

/** Blackwood: nearly black, with a fine grain that shows only in the light. */
export function blackwood(color = 0x17110f) {
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,220,190'},${0.05 + rnd() * 0.16})`; x.fillRect(rnd() * 512, rnd() * 512 - 100, 0.6 + rnd() * 1.4, 40 + rnd() * 260); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({ color, map: t, roughness: 0.42, roughnessMap: null, clearcoat: 0.35, clearcoatRoughness: 0.3 });
}
let softTex; export function soft() {
  if (softTex) return softTex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(0.65, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (softTex = new THREE.CanvasTexture(c));
}
