// Small helpers for building the instruments out of surfaces.
import * as THREE from 'three';

export const mm = 0.001, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/** A skin over rings of points: rings[i][j] = [x, y, z]. closed: each ring closes on itself; caps: fill the ends. uv(i/n, j/m, p) -> [u, v]. */
export function loft(rings, { closed = true, caps = false, uv = null, flip = false } = {}) {
  const n = rings.length, m = rings[0].length, w = closed ? m + 1 : m, pos = [], tex = [], idx = [];
  rings.forEach((r, i) => { for (let j = 0; j < w; j++) { const p = r[j % m]; pos.push(...p); tex.push(...(uv ? uv(i / (n - 1), j / (w - 1), p) : [i / (n - 1), j / (w - 1)])); } });
  const tri = (a, b, c) => (flip ? idx.push(a, c, b) : idx.push(a, b, c));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; tri(a, b, c); tri(b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  if (closed) { const N = geo.attributes.normal; for (let i = 0; i < n; i++) { const a = i * w, b = a + w - 1, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  if (!caps) return geo;
  return merge([geo, cap(rings[0], !flip), cap(rings[n - 1], flip)]);
}
function cap(ring, flip) {
  const m = ring.length, c = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k], 0) / m), geo = new THREE.BufferGeometry(), idx = [];
  for (let j = 0; j < m; j++) { const a = j, b = (j + 1) % m; if (flip) idx.push(m, a, b); else idx.push(m, b, a); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...ring.flat(), ...c], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((m + 1) * 2).fill(0.5), 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
export function merge(list) {
  const pos = [], nor = [], uv = [], idx = []; let at = 0;
  for (let g of list) { if (!g.index) { const k = g.attributes.position.count; g = g.clone(); g.setIndex([...Array(k).keys()]); } pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(i + at); at += g.attributes.position.count; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); return geo;
}
/** A round bar along a line of points, thickness r (number or function of 0..1). */
export function bar(points, r, sides = 14, caps = true) {
  const P = points.map((p) => new THREE.Vector3(...p)), curve = P.length > 2 ? new THREE.CatmullRomCurve3(P) : new THREE.LineCurve3(P[0], P[1]), n = P.length > 2 ? P.length * 8 : 2, f = curve.computeFrenetFrames(n, false), rings = [];
  for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), q = typeof r === 'function' ? r(i / n) : r; rings.push(Array.from({ length: sides }, (_, j) => { const a = j / sides * 2 * Math.PI; return p.clone().addScaledVector(f.normals[i], Math.cos(a) * q).addScaledVector(f.binormals[i], Math.sin(a) * q).toArray(); })); }
  return loft(rings, { caps });
}
/** A turned piece: profile [[distance along, radius]...] from point a in direction d. */
export function turned(a, d, profile, sides = 24) {
  const g = new THREE.LatheGeometry(profile.map(([l, r]) => new THREE.Vector2(Math.max(1e-5, r), l)), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize())); g.translate(...a); return g;
}
export const mesh = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; return m; };
export const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
export const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
/** Points on a chain of cubic curves: [start, [c1, c2, end], ...], n per curve. */
export function bezier(chain, n = 24) {
  const out = [chain[0]]; let p = chain[0];
  for (const [a, b, c] of chain.slice(1)) { for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; out.push([0, 1].map((k) => s * s * s * p[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t * t * t * c[k])); } p = c; }
  return out;
}
export function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const EBONY = () => phys({ color: 0x17120f, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
/** Fingerboard and nut for either cello. */
export function fingerboard(neck) {
  const g = new THREE.Group(), y0 = neck.end, y1 = neck.L, rings = [], M = 20;
  for (let i = 0; i <= 40; i++) {
    const y = mix(y0, y1, i / 40), h = neck.boardHalf(y), side = 0.0055, r = [];
    for (let j = 0; j <= M; j++) { const x = mix(-h, h, j / M); r.push([x, y, neck.board(x, y)]); }
    const e = neck.board(h, y), f = neck.board(-h, y);
    r.push([h * 1.0, y, e - 0.0012], [h * 0.985, y, e - side], [h * 0.5, y, e - side - 0.003], [-h * 0.5, y, f - side - 0.003], [-h * 0.985, y, f - side], [-h, y, f - 0.0012]); rings.push(r);
  }
  g.add(mesh(loft(rings, { caps: true }), EBONY()));
  const nut = []; for (const [y, up] of [[y1 - 0.0002, 0.0004], [y1 + 0.006, 0.0002], [y1 + 0.0065, -0.004]]) { const h = neck.boardHalf(y1), r = []; for (let j = 0; j <= 12; j++) { const x = mix(-h, h, j / 12); r.push([x, y, neck.arch(x) + up - 0.0004]); } r.push([h, y, neck.arch(h) - 0.009], [-h, y, neck.arch(h) - 0.009]); nut.push(r); }
  g.add(mesh(loft(nut, { caps: true }), EBONY()));
  return g;
}
export { EBONY };
