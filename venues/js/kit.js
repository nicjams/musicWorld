// The builder every venue is made with. Meters, y up. The front edge of the stage is at the origin and the audience is
// towards +z, looking at -z. Static geometry is merged by material; seats and people are instanced.
import * as THREE from 'three';
import { surface, picture, rng } from './tex.js';
import { model, SEAT } from './clay.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const deg = Math.PI / 180;

// ---- plan curves: a list of points with outward normals; row k of a seating tier is the curve pushed out by k rows ----
/** Arc about (cx, cz); angles from +z towards +x, in degrees. */
export function arc(cx, cz, r, a0, a1, n = 0) { n = n || Math.max(8, Math.ceil(Math.abs(a1 - a0) / 3)); const p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * deg; p.push({ x: cx + r * Math.sin(a), z: cz + r * Math.cos(a), nx: Math.sin(a), nz: Math.cos(a) }); } return p; }
/** Straight row from one point to another; going +x, the audience is on the +z side. */
export function line(x0, z0, x1, z1, n = 4) { const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, p = []; for (let i = 0; i <= n; i++) p.push({ x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n, nx, nz }); return p; }
/** Rounded rectangle w (x) by d (z), starting behind the stage and going round by the -x side. open: meters left out each side of the start. */
export function rrect(w, d, r, cz, open = 0, cx = 0) {
  const p = [], hx = w / 2 - r, hz = d / 2 - r, add = (x, z, nx, nz) => p.push({ x: cx + x, z: cz + z, nx, nz });
  add(0, -d / 2, 0, -1); add(-hx * 0.5, -d / 2, 0, -1); corB(-hx, -hz, 180); for (let i = 1; i < 6; i++) add(-w / 2, -hz + 2 * hz * i / 6, -1, 0);
  corB(-hx, hz, 270); for (let i = 1; i < 6; i++) add(-hx + 2 * hx * i / 6, d / 2, 0, 1);
  corB(hx, hz, 0); for (let i = 1; i < 6; i++) add(w / 2, hz - 2 * hz * i / 6, 1, 0);
  corB(hx, -hz, 90); add(hx * 0.5, -d / 2, 0, -1); add(0, -d / 2, 0, -1);
  function corB(x, z, a0) { for (let i = 0; i <= 10; i++) { const a = (a0 + 90 * i / 10) * deg; add(x + r * Math.sin(a), z + r * Math.cos(a), Math.sin(a), Math.cos(a)); } }
  return open ? cut(p, open) : p;
}
/** Remove a length of curve from each end. */
export function cut(p, m0, m1 = m0) {
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); const L = s.at(-1), a = m0, b = L - m1;
  const at = (t) => { let i = 1; while (i < p.length - 1 && s[i] < t) i++; const k = (t - s[i - 1]) / ((s[i] - s[i - 1]) || 1), q = {}; for (const f of ['x', 'z', 'nx', 'nz']) q[f] = p[i - 1][f] + (p[i][f] - p[i - 1][f]) * k; const l = Math.hypot(q.nx, q.nz); q.nx /= l; q.nz /= l; return q; };
  return [at(a), ...p.filter((_, i) => s[i] > a + 0.01 && s[i] < b - 0.01), at(b)];
}
export const push = (c, o) => c.map((p) => ({ ...p, x: p.x + p.nx * o, z: p.z + p.nz * o }));

export class Kit {
  constructor({ uniforms, seed = 1 }) {
    this.group = new THREE.Group(); this.mats = new Map(); this.geos = new Map(); this.seats = new Map(); this.fans = []; this.floors = []; this.ticks = []; this.heads = []; this.lamps = []; this.showMats = []; this.houseLights = [];
    this.u = uniforms; this.r = rng(seed); this.eye = { x: 0, z: -3 }; this.crew = new Map(); this.speakers = []; this.spots = [];
    this.crewMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
  }
  rand(a = 0, b = 1) { return a + (b - a) * this.r(); }
  tick(f) { this.ticks.push(f); }
  put(o) { this.group.add(o); return o; }

  // ---- materials: 'surface#colour@roughness^metalness%opacity*glow', e.g. 'wood#8a5a33@0.4'. glow: always lit; lamp: follows the
  // house lights; show / showB: takes the colours of the light show ----
  mat(key) {
    if (key.isMaterial) return key; let m = this.mats.get(key); if (m) return m;
    const q = /^(\w+)(#[0-9a-f]+)?(?:@([\d.]+))?(?:\^([\d.]+))?(?:%([\d.]+))?(?:\*([\d.]+))?(?:!([\d.]+))?$/i.exec(key); if (!q) throw new Error('bad material ' + key);
    const [, type, hex = '#ffffff', ro, me, op, gl, lit] = q, color = new THREE.Color(hex);
    if (type === 'glow' || type === 'lamp' || type === 'show' || type === 'showB') {
      m = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(+(gl || 2)), side: THREE.DoubleSide, transparent: !!op, opacity: +(op || 1), depthWrite: !op });
      if (type === 'lamp') this.lamps.push({ m, c: m.color.clone() }); if (type.startsWith('show')) this.showMats.push({ m, k: +(gl || 2), i: type === 'show' ? 0 : 1 });
    } else {
      const s = surface(type); m = new THREE.MeshStandardMaterial({ color, roughness: +(ro ?? 0.8), metalness: +(me ?? 0), side: THREE.DoubleSide });
      if (s) { m.map = s.map; m.bumpMap = s.bumpMap; m.bumpScale = s.bump; m.userData.size = s.size; }
      if (lit) { m.emissive = color.clone(); m.emissiveMap = m.map; m.emissiveIntensity = +lit; (this.lit ||= []).push([m, +lit]); }
      if (op) { m.transparent = true; m.opacity = +op; m.depthWrite = false; }
    }
    m.userData.key = key; this.mats.set(key, m); return m;
  }

  /** Add geometry. Texture coordinates come from the position (in meters) unless g.userData.uv says they already are meters. */
  add(mat, g, m) {
    if (m) g.applyMatrix4(m); if (this.frame) g.applyMatrix4(this.frame); mat = this.mat(mat); const l = this.geos.get(mat) || []; this.geos.set(mat, l); const size = mat.userData.size || 1, P = g.attributes.position, N = g.attributes.normal; let U = g.attributes.uv;
    if (!g.userData.keep) {
      if (!U) { U = new THREE.Float32BufferAttribute(new Float32Array(P.count * 2), 2); g.setAttribute('uv', U); }
      if (g.userData.uv) for (let i = 0; i < P.count; i++) U.setXY(i, U.getX(i) / size, U.getY(i) / size);
      else for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); if (Math.abs(ny) > 0.7) U.setXY(i, x / size, z / size); else { const h = Math.hypot(nx, nz) || 1; U.setXY(i, (x * nz - z * nx) / h / size, y / size); } }
    }
    l.push(g); return g;
  }
  mtx(x, y, z, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) { return new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V3(...s) : V3(s, s, s)); }
  /** Build f() in its own frame: standing at (x, y, z) and turned by ry, so local +z is the way it faces. */
  at(x, y, z, ry, f, s = 1) { const old = this.frame, m = this.mtx(x, y, z, { ry, s }); this.frame = old ? old.clone().multiply(m) : m; f(); this.frame = old; }
  /** Flat plate cut from an outline [[x, y], ...] with holes; its face is at z and it is d thick, going back. */
  plate(mat, pts, { holes = [], z = 0, d = 0.3 } = {}) { const P = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), s = new THREE.Shape(P(pts)); for (const h of holes) s.holes.push(new THREE.Path(P(h))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, z - d); return this.add(mat, g); }
  /** Box standing on y. */
  box(mat, w, h, d, x, y, z, o = {}) { const g = new THREE.BoxGeometry(w, h, d); if (!o.mid) g.translate(0, h / 2, 0); return this.add(mat, g, this.mtx(x, y, z, o)); }
  cyl(mat, rt, rb, h, x, y, z, o = {}) { const g = new THREE.CylinderGeometry(rt, rb, h, o.seg || 16, 1, !!o.open, (o.a0 || 0) * deg, (o.arc || 360) * deg), U = g.attributes.uv, r = Math.max(rt, rb); for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * TAU * r, U.getY(i) * h); g.userData.uv = true; if (!o.mid) g.translate(0, h / 2, 0); return this.add(mat, g, this.mtx(x, y, z, o)); }
  sph(mat, r, x, y, z, o = {}) { const g = new THREE.SphereGeometry(r, o.seg || 16, (o.seg || 16) * 0.6 | 0, 0, TAU, (o.t0 || 0) * deg, (o.t1 || 180) * deg), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * TAU * r, U.getY(i) * Math.PI * r); g.userData.uv = true; return this.add(mat, g, this.mtx(x, y, z, o)); }
  /** Bar between two points. */
  bar(mat, a, b, r0, r1 = r0, seg = 8) { const A = V3(...a), d = V3(...b).sub(A), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * TAU * r0, U.getY(i) * l); g.userData.uv = true; g.userData.thin = Math.max(r0, r1) < 0.12; return this.add(mat, g, new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); }
  beam(mat, a, b, w, h) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.BoxGeometry(w, h, l), m = new THREE.Matrix4().lookAt(A, B, Math.abs(d.y) / l > 0.98 ? V3(1, 0, 0) : V3(0, 1, 0)); m.setPosition(A.add(B).multiplyScalar(0.5)); return this.add(mat, g, m); }
  quad(mat, a, b, c, d) { return this.strip(mat, [a, b], [d, c]); }
  /** Surface between two lines of points of the same length; flat-shaded, or smooth. */
  strip(mat, A, B, { smooth = false } = {}) {
    const pos = [], uv = [], idx = [], n = A.length; let s = 0, v = (i, L, u, w) => { pos.push(...L[i]); uv.push(u, w); };
    const hs = (i) => Math.hypot(A[i][0] - B[i][0], A[i][1] - B[i][1], A[i][2] - B[i][2]), ds = (i) => Math.max(Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1], A[i][2] - A[i - 1][2]), Math.hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1], B[i][2] - B[i - 1][2]));
    if (smooth) { for (let i = 0; i < n; i++) { if (i) s += ds(i); v(i, A, s, hs(i)); v(i, B, s, 0); if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b, b - 1, b + 1); } } }
    else for (let i = 1; i < n; i++) { const e = ds(i), b = pos.length / 3; v(i - 1, A, s, hs(i - 1)); v(i - 1, B, s, 0); v(i, A, s + e, hs(i)); v(i, B, s + e, 0); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); s += e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.uv = true; return this.add(mat, g);
  }
  /** Surface through rows of points. */
  loft(mat, L, o) { for (let i = 1; i < L.length; i++) this.strip(mat, L[i], L[i - 1], o); }
  /** Smooth grid surface f(u, v) -> [x, y, z], u and v in 0..1. */
  sheet(mat, f, nu = 24, nv = 24, scale = 1) { const g = new THREE.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = P.getY(i) + 0.5; P.setXYZ(i, ...f(u, v)); } const a = f(0, 0.5), b = f(0.5, 0.5), c = f(1, 0.5), d = f(0.5, 0), e = f(0.5, 1), len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), lu = (len(a, b) + len(b, c)) * scale, lv = (len(d, b) + len(b, e)) * scale; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * lu, U.getY(i) * lv); g.computeVertexNormals(); g.userData.uv = true; return this.add(mat, g); }
  /** Plan polygon [[x, z], ...] extruded up from y by h. */
  prism(mat, pts, y, h) { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return this.add(mat, g); }
  lathe(mat, pts, x, y, z, { seg = 32, a0 = 0, arc: ar = 360 } = {}) { const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg, a0 * deg, ar * deg), U = g.attributes.uv, R = Math.max(...pts.map((p) => p[0])), H = pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0); for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * TAU * R * ar / 360, U.getY(i) * H); g.userData.uv = true; return this.add(mat, g, this.mtx(x, y, z)); }
  tube(mat, pts, r, seg = 40, round = 7) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), seg, r, round), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i) * TAU * r, U.getX(i) * 20); g.userData.uv = true; return this.add(mat, g); }
  /** Wall along a plan line, thickness centred. */
  wall(mat, x0, z0, x1, z1, y, h, t = 0.3) { const l = Math.hypot(x1 - x0, z1 - z0); return this.box(mat, l, h, t, (x0 + x1) / 2, y, (z0 + z1) / 2, { ry: -Math.atan2(z1 - z0, x1 - x0) }); }
  /** Wall that follows a curve, from height y0 to y1. */
  curveWall(mat, c, y0, y1, o) { return this.strip(mat, c.map((p) => [p.x, y1, p.z]), c.map((p) => [p.x, y0, p.z]), o); }
  floor(mat, x0, x1, z0, z1, y = 0, walk = true) { this.quad(mat, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]); if (walk) this.walk(x0, x1, z0, z1, y); }
  /** Somewhere to stand: y is a number or a function of x, z. */
  walk(x0, x1, z0, z1, y = 0) { this.floors.push((x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 ? (typeof y === 'function' ? y(x, z) : y) : null); }
  walkable(f) { this.floors.push(f); }
  stairs(mat, x, z0, z1, y0, y1, w = 1.4) { const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.18)); for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + 0.5) / n, y = y0 + (y1 - y0) * (i + 1) / n; this.box(mat, w, 0.18, Math.abs(z1 - z0) / n + 0.02, x, y - 0.18, z); } this.walk(x - w / 2, x + w / 2, Math.min(z0, z1), Math.max(z0, z1), (_, z) => y0 + (y1 - y0) * (z - z0) / (z1 - z0)); }
  rail(mat, pts, h = 1, { bars = 0.6, r = 0.02 } = {}) { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / bars)), up = (p, k) => [p[0], p[1] + k, p[2]]; this.bar(mat, up(a, h), up(b, h), r * 1.4, r * 1.4, 6); for (let j = 0; j <= n; j++) { const p = a.map((v, k) => v + (b[k] - v) * j / n); this.bar(mat, p, up(p, h), r * 0.7, r * 0.7, 4); } } }

  // ---- seating ----
  /** Rows of seats along a curve. rise: number or function of the row. Returns { ys, back } for walls and roofs behind it. */
  tier(o) {
    const { curve: c, rows, depth = 0.85, rise = 0.35, y0 = 0, off = 0, seat = 'arena', color = '#444a57', pitch = 0.52, aisle = 13, mat = 'concrete#83868d', crowd = 0.94, stand = false, fascia = 0.5, face = 0.5, skip, deck = true, hollow = true, caps = true } = o;
    const ys = [y0]; for (let i = 1; i < rows; i++) ys.push(ys[i - 1] + (typeof rise === 'function' ? rise(i) : rise)); const at = (i, w, y) => [c[i].x + c[i].nx * w, y, c[i].z + c[i].nz * w], ln = (w, y) => c.map((_, i) => at(i, w, y)), W = (k) => off + k * depth;
    if (deck) {
      for (let k = 0; k < rows; k++) { this.strip(mat, ln(W(k + 1), ys[k]), ln(W(k), ys[k])); if (k) this.strip(mat, ln(W(k), ys[k]), ln(W(k), ys[k - 1])); }
      if (fascia) this.strip(o.fasciaMat || mat, ln(W(0), y0 + (o.parapet || 0)), ln(W(0), y0 - fascia)); if (o.parapet) { this.strip(o.fasciaMat || mat, ln(W(0) + 0.12, y0 + o.parapet), ln(W(0) + 0.12, y0)); this.strip(o.capMat || o.fasciaMat || mat, ln(W(0) - 0.04, y0 + o.parapet + 0.01), ln(W(0) + 0.16, y0 + o.parapet + 0.01)); }
      const low = (k) => hollow ? y0 - fascia + (ys[rows - 1] - y0) * k / rows : y0 - fascia; if (hollow && fascia) this.strip(o.underMat || mat, ln(W(0), y0 - fascia), ln(W(rows), low(rows)));
      if (caps) for (const i of [0, c.length - 1]) for (let k = 0; k < rows; k++) this.quad(o.capsMat || mat, at(i, W(k), ys[k]), at(i, W(k + 1), ys[k]), at(i, W(k + 1), hollow ? low(k + 1) : y0 - fascia), at(i, W(k), hollow ? low(k) : y0 - fascia));
    }
    // aisles run straight up the tier: same place on the curve in every row
    const len = (w) => { const s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + Math.hypot(...[0, 2].map((k) => at(i, w, 0)[k] - at(i - 1, w, 0)[k]))); return s; }, mid = len(W(rows / 2)), nA = aisle ? Math.max(1, Math.round(mid.at(-1) / aisle)) : 0, pos = [];
    for (let j = 0; j <= nA && nA; j++) { const t = mid.at(-1) * j / nA; let i = 1; while (i < c.length - 1 && mid[i] < t) i++; pos.push(i - 1 + (t - mid[i - 1]) / ((mid[i] - mid[i - 1]) || 1)); }
    for (let k = 0; k < rows; k++) {
      const w = W(k) + depth * 0.62, s = len(w), L = s.at(-1), A = pos.map((f) => { const i = Math.min(c.length - 2, Math.floor(f)); return s[i] + (s[i + 1] - s[i]) * (f - i); }); let i = 1;
      for (let j = 0, n = Math.floor(L / pitch); j < n; j++) {
        const t = (j + 0.5) * L / n; while (i < c.length - 1 && s[i] < t) i++; if (A.some((a) => Math.abs(a - t) < 0.55)) continue;
        const f = (t - s[i - 1]) / ((s[i] - s[i - 1]) || 1), a = c[i - 1], b = c[i], nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f, x = a.x + (b.x - a.x) * f + nx * w, z = a.z + (b.z - a.z) * f + nz * w; if (skip && skip(x, z, k)) continue;
        const ry = Math.atan2(nx, nz); this.seat(seat, x, ys[k], z, ry, Array.isArray(color) ? color[(this.r() * color.length) | 0] : color); if (this.r() < (typeof crowd === 'function' ? crowd(x, z, k) : crowd)) this.fan(x, ys[k], z, ry, { stand: typeof stand === 'number' ? this.r() < stand : stand, face });
      }
    }
    const q = { c, off, depth, rows, ys }; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < c.length; i++) for (const w of [W(0), W(rows)]) { const p = at(i, w, 0); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    this.floors.push((x, z) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return null; let best = null;
      for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], dx = b.x - a.x, dz = b.z - a.z; let f = 0.5, w = 0; for (let it = 0; it < 6; it++) { const nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f, px = a.x + dx * f, pz = a.z + dz * f; w = (x - px) * nx + (z - pz) * nz; const ex = dx + (b.nx - a.nx) * w, ez = dz + (b.nz - a.nz) * w, e2 = ex * ex + ez * ez; if (e2 < 1e-9) break; f += ((x - px - nx * w) * ex + (z - pz - nz * w) * ez) / e2; } if (f < -0.01 || f > 1.01 || w < off - 0.01 || w > W(rows)) continue; const y = ys[Math.max(0, Math.min(rows - 1, Math.floor((w - off) / depth)))]; if (best === null || y > best) best = y; }
      return best;
    });
    return { ys, top: ys[rows - 1], back: push(c, W(rows)), front: push(c, off) };
  }
  seat(type, x, y, z, ry = 0, color = '#444') { let l = this.seats.get(type); if (!l) this.seats.set(type, l = []); l.push([x, y, z, ry, color]); }
  /** One person. face: 0 keeps the direction of the seat, 1 turns fully to the stage. */
  fan(x, y, z, ry, { stand = true, face = 1, s = 1 } = {}) { if (this.frame) { const e = this.frame.elements; [x, y, z] = V3(x, y, z).applyMatrix4(this.frame).toArray(); ry += Math.atan2(e[8], e[10]); } const a = Math.atan2(x - this.eye.x, z - this.eye.z); let d = a - ry; d = Math.atan2(Math.sin(d), Math.cos(d)); this.fans.push([x, y, z, ry + d * face + this.rand(-0.15, 0.15), stand, s * this.rand(0.93, 1.06)]); }
  /** Standing crowd over an area; keep(x, z) says where people may be. */
  ga(x0, x1, z0, z1, { d = 1.9, y = 0, keep, stand = true, scale } = {}) { const p = 1 / Math.sqrt(d); for (let z = z0 + p / 2; z < z1; z += p) for (let x = x0 + p / 2; x < x1; x += p) { const X = x + this.rand(-0.35, 0.35) * p, Z = z + this.rand(-0.35, 0.35) * p; if (keep && !keep(X, Z)) continue; this.fan(X, typeof y === 'function' ? y(X, Z) : y, Z, 0, { stand, s: scale ? scale(X, Z) : 1 }); } }
  /** Loose chairs in straight rows on a floor. */
  chairs(x0, x1, z0, z1, { y = 0, row = 0.95, pitch = 0.55, color = '#2b2d33', type = 'chair', crowd = 0.94, aisles = [0], stand = false, keep } = {}) { for (let z = z0; z <= z1; z += row) for (let x = x0 + pitch / 2; x < x1; x += pitch) { if (aisles.some((a) => Math.abs(x - a) < 0.6) || (keep && !keep(x, z))) continue; const Y = typeof y === 'function' ? y(x, z) : y; this.seat(type, x, Y, z, 0, color); if (this.r() < crowd) this.fan(x, Y, z, 0, { stand, face: 0.4 }); } }
  table(x, z, { y = 0, r = 0.38, h = 0.74, n = 3, color = '#3a2a1e', chair = '#2a2320', crowd = 0.9, mat = 'wood#5a3a24@0.4', candle = true } = {}) { this.cyl(mat, r, r, 0.04, x, y + h - 0.04, z, { seg: 18 }); this.cyl('plain#1b1b1d', 0.03, 0.03, h - 0.04, x, y, z, { seg: 6 }); this.cyl('plain#1b1b1d', 0.02, 0.24, 0.03, x, y, z, { seg: 12 }); if (candle) { this.cyl('glow#ff9c4a*3', 0.03, 0.035, 0.07, x, y + h, z, { seg: 8 }); } for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 1.35 + 0.0, X = x + (r + 0.4) * Math.sin(a), Z = z + (r + 0.4) * Math.cos(a), ry = Math.atan2(X - x, Z - z); this.seat('chair', X, y, Z, ry, chair); if (this.r() < crowd) this.fan(X, y, Z, ry, { stand: false, face: 0.35 }); } }

  // ---- stage and gear ----
  stage(w, d, h, { mat = 'wood#2a2320@0.45', skirt = 'plain#0c0c0e', x = 0, lip = true } = {}) { this.box(skirt, w, h - 0.03, d - 0.02, x, 0, -d / 2 - 0.01); this.box(mat, w, 0.03, d, x, h - 0.03, -d / 2); if (lip) this.box('plain#17171a', w, 0.05, 0.03, x, h - 0.05, 0.005); this.walk(x - w / 2, x + w / 2, -d, 0, h); this.stageH = h; this.stageW = w; this.stageD = d; }
  /** A musician or piece of gear, facing the audience. */
  gear(name, x, y, z, ry = 0, o = {}, s = 1) { const k = name + JSON.stringify(o); let e = this.crew.get(k); if (!e) this.crew.set(k, e = { name, o, l: [] }); return { e, i: e.l.push([x, y, z, ry, s]) - 1 }; }
  /** Remember where a player stands, so that a live musician can take the place later: see js/api.js. */
  spot(role, x, y, z, ry, stand_in, s = 1) { const n = this.spots.filter((p) => p.role === role).length; this.spots.push({ name: n ? `${role}${n + 1}` : role, role, at: [x, y, z], face: ry, scale: s, stand_in }); }
  band(kind, { y = this.stageH || 0, z = -2, w = 6, s = 1 } = {}) {
    const still = ['amp', 'stack', 'wedge'], g = (n, x, dz, ry, o) => { const h = this.gear(n, x * w / 6, y, z + dz, ry, o, s); if (!still.includes(n)) this.spot(n, x * w / 6, y, z + dz, ry, h, s); }, hall = w / 6;
    if (kind === 'rock' || kind === 'jam') { g('guitar', -1.5, 0.5, 0.15, { wood: '#8a3b22' }); g('bass', 1.6, 0.4, -0.15); g('drums', 0.15, -2.2, 0, {}); g('keys', 3.0, 0, -0.75, {}); if (kind === 'rock') g('singer', 0.1, 0.9, 0); else g('guitar', -2.9, 0.1, 0.5, { wood: '#e2d3ad', shirt: '#2d5a6b', hair: '#8e8a84' }); for (const x of [-2.6, -1.3]) g(hall > 1.4 ? 'stack' : 'amp', x, -2.2, 0.1); g('stack', 1.75, -2.3, -0.1); for (const x of [-2.4, -0.7, 0.8, 2.3]) g('wedge', x, 1.45, 0); }
    else if (kind === 'power') { g('guitar', -1.7, 0.5, 0.2, { wood: '#2a2a2e' }); g('bass', 1.7, 0.4, -0.2, { sing: false }); g('drums', 0, -1.7, 0, { kit: '#d9d5ca' }); for (const x of [-1.9]) g('amp', x, -1.4, 0.1); g('amp', 1.9, -1.4, -0.1, { grill: '#333' }); for (const x of [-1.6, 0, 1.6]) g('wedge', x, 1.35, 0); }
    else if (kind === 'folk') { g('acoustic', -1.6, 0.2, 0.2); g('fiddle', -0.5, 0.4, 0.1); g('banjo', 0.7, 0.4, -0.1); g('upright', 1.7, -0.2, -0.2); }
    else if (kind === 'blues') { g('guitar', -0.7, 0.6, 0.1, { wood: '#a3241f', shirt: '#3a2c4a', hair: '#161210', skin: '#7a4a30' }); g('bass', 1.2, 0.2, -0.2); g('drums', 0.3, -1.5, 0, { kit: '#26407a' }); g('keys', -2.1, -0.4, 0.7); g('amp', -1.0, -1.5, 0); g('amp', 1.5, -1.5, 0); }
    else if (kind === 'jazz') { g('piano', -2.6, -0.2, 0); g('upright', 0, -0.9, 0); g('drums', 1.8, -1.2, -0.35, { kit: '#c9ab6a' }); g('sax', 0.7, 0.7, 0); g('trumpet', -0.4, 0.8, 0.1); }
    else if (kind === 'trio') { g('piano', -0.4, -0.6, 0); g('violin', -1.8, 0.3, 0.5); g('cello', 1.7, 0.4, -0.45); }
    else if (kind === 'quartet') { for (const [n, a] of [['violin', -58], ['violin', -20], ['violin', 20], ['cello', 58]]) g(n, 1.5 * Math.sin(a * deg) * 6 / w * 1, -1.5 * Math.cos(a * deg) + 0.6, -a * deg * 0.9); }
    else if (kind === 'solo') g('piano', -0.4, 0, 0);
    else if (kind === 'cello') this.spot('cello', 0, y, z, 0, this.gear('cello', 0, y, z, 0, { shirt: '#7a2436' }, s), s);
    else if (kind === 'orchestra') this.orchestra(y, z, w, s);
  }
  /** About 75 players in arcs round the conductor. w: width of the front desks. */
  orchestra(y, z, w = 16, s = 1, rise = 0.2) {
    const cz = z + 0.4, put = (n, R, a, dy, o) => { const p = [R * Math.sin(a * deg), y + dy, cz - R * Math.cos(a * deg), -a * deg]; this.spot(n, ...p, this.gear(n, ...p, o, s), s); }, k = w / 16;
    this.spot('conductor', 0, y, cz - 0.1, Math.PI, this.gear('conductor', 0, y, cz - 0.1, Math.PI, {}, s), s);
    for (let r = 0; r < 5; r++) { const R = (2.7 + r * 1.35) * k; for (let i = 0; i < 3 + r; i++) put('violin', R, -82 + i * (40 / (2.6 + r)), 0); for (let i = 0; i < 2 + r; i++) put('violin', R, -34 + i * (30 / (2 + r)), 0); if (r < 4) { for (let i = 0; i < 2 + (r >> 1); i++) put('violin', R, 10 + i * (26 / (2 + r / 2)), 0, { shirt: '#14151a' }); for (let i = 0; i < 2 + (r >> 1); i++) put('cello', R, 48 + i * (36 / (2 + r / 2)), 0); } }
    for (let i = 0; i < 6; i++) put('dbass', 8.6 * k, 50 + i * 7, rise); const row = (n, R, a0, a1, m, h, o) => { for (let i = 0; i < m; i++) put(n, R * k, a0 + (a1 - a0) * i / (m - 1), h, o); };
    row('wind', 7.4, -5, 34, 6, rise, { pipe: '#c9ccd1' }); row('wind', 8.7, -8, 32, 7, rise * 2); row('brass', 10, -24, 6, 6, rise * 3); row('brass', 10, 12, 38, 6, rise * 3); put('timpani', 11.2 * k, -6, rise * 3); put('harp', 8.8 * k, -44, 0);
  }
  truss(a, b, s = 0.35, mat = 'plain#777b82@0.4^0.7') { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), l = d.length(); d.normalize(); const u = Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0), v = d.clone().cross(u).normalize(), w = v.clone().cross(d), at = (t, i, j) => A.clone().addScaledVector(d, t).addScaledVector(v, i * s / 2).addScaledVector(w, j * s / 2).toArray(), r = 0.025 * (s / 0.35), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [i, j] of c) this.bar(mat, at(0, i, j), at(l, i, j), r, r, 5); const n = Math.max(1, Math.round(l / (s * 1.6))); for (let k = 0; k < n; k++) for (let f = 0; f < 4; f++) { const [i, j] = c[f], [i2, j2] = c[(f + 1) % 4], t = l * k / n, t2 = l * (k + 1) / n; this.bar(mat, k % 2 ? at(t, i, j) : at(t, i2, j2), k % 2 ? at(t2, i2, j2) : at(t2, i, j), r * 0.6, r * 0.6, 4); } }
  /** Moving light. g: group number for chases. up: standing on the floor, pointing up. */
  head(x, y, z, { g = 0, up = false, size = 1, reach = 1 } = {}) { this.heads.push({ x, y, z, g, up, size, reach }); const s = size * 0.9, q = up ? 1 : -1; this.box('plain#101012@0.4', 0.34 * s, 0.12 * s, 0.34 * s, x, y + (up ? 0 : 0.28 * s), z).userData.thin = true; this.cyl('plain#1a1a1d@0.35', 0.13 * s, 0.16 * s, 0.32 * s, x, y + q * 0.02, z, { seg: 10 }).userData.thin = true; }
  heads_(n, a, b, o = {}) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; this.head(...a.map((v, k) => v + (b[k] - v) * t), { g: i, ...o }); } }
  /** Truss with lights hung under it. */
  lightTruss(a, b, n, o = {}) { this.truss(a, b, o.s || 0.4); const d = (o.s || 0.4) / 2 + 0.4; this.heads_(n, [a[0] * 0.96 + b[0] * 0.04, a[1] - d, a[2]], [b[0] * 0.96 + a[0] * 0.04, b[1] - d, b[2]], o); }
  /** Line array of n boxes hanging from y (top), curving down towards the audience. */
  pa(x, y, z, n = 8, { s = 1, ry = 0, wire = 2, box = 'plain#121214@0.5' } = {}) { let yy = y, zz = 0; const h = 0.34 * s; for (let i = 0; i < n; i++) { const a = 0.02 + 0.5 * (i / n) ** 2.2; this.box(box, 1.2 * s, h * 0.94, 0.62 * s, x + zz * Math.sin(ry), yy - h, z + zz * Math.cos(ry), { ry, rx: a }); this.box('plain#2b2b30@0.9', 1.08 * s, h * 0.8, 0.02, x + (zz + 0.32 * s) * Math.sin(ry), yy - h * 0.95 - a * 0.3 * s, z + (zz + 0.32 * s) * Math.cos(ry), { ry, rx: a }); yy -= h * Math.cos(a); zz -= h * Math.sin(a); } if (wire) { this.bar('plain#333', [x - 0.4 * s, y, z], [x - 0.1 * s, y + wire, z], 0.012, 0.012, 4); this.bar('plain#333', [x + 0.4 * s, y, z], [x + 0.1 * s, y + wire, z], 0.012, 0.012, 4); } this.speakers.push([x, y - n * h / 2, z]); }
  subs(x, y, z, n = 2, m = 1, s = 1) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { this.box('plain#131315@0.6', 1.1 * s, 0.56 * s, 0.8 * s, x + i * 1.14 * s, y + j * 0.58 * s, z); this.box('plain#26262a@0.9', 1.0 * s, 0.46 * s, 0.02, x + i * 1.14 * s, y + j * 0.58 * s + 0.05 * s, z + 0.405 * s); } }
  /** A speaker on a wall or pole. */
  spk(x, y, z, ry = 0, s = 1, tilt = 0.25) { this.box('plain#111113@0.6', 0.5 * s, 0.85 * s, 0.45 * s, x, y, z, { ry, rx: tilt }); this.speakers.push([x, y, z]); }
  /** Video wall running one of the visuals. */
  screen(w, h, x, y, z, { ry = 0, rx = 0, mode = 0, k = 1.4, frame = true } = {}) { const m = this.screenMat(mode, w / h, k); (this.screens ||= []).push(m); const g = new THREE.PlaneGeometry(w, h), s = new THREE.Mesh(g, m); s.position.set(x, y + h / 2, z); s.rotation.set(rx, ry, 0, 'YXZ'); this.put(s); if (frame) this.box('plain#0c0c0e', w + 0.3, h + 0.3, 0.2, x - 0.13 * Math.sin(ry), y - 0.15, z - 0.13 * Math.cos(ry), { ry, rx }); return s; }
  /** Bar with stools, bottles and a warm shelf. (x, z) is the middle of the customers' edge and ry turns the customers' side from +z. */
  barCounter(l, x, z, { ry = 0, y = 0, top = 'wood#4a2c1a@0.25', front = 'panel#3a2417@0.5', back = 2.3, shelf = 'lamp#ffb566*1.6', stools = true, taps = false, people = true } = {}) {
    const S = Math.sin(ry), C = Math.cos(ry), P = (u, v) => [x + u * C + v * S, z - u * S + v * C], bx = (m, w, h, d, u, v, Y) => { const [X, Z] = P(u, v); this.box(m, w, h, d, X, y + Y, Z, { ry }); };
    bx(front, l, 1.02, 0.5, 0, -0.35, 0); bx(top, l + 0.1, 0.06, 0.72, 0, -0.33, 1.02); if (back) { bx('wood#2c1a10', l, back, 0.12, 0, -1.95, 0); bx('wood#3a2417', l, 0.95, 0.45, 0, -1.7, 0); for (const h of [1.25, 1.62, 1.98]) { bx(shelf, l * 0.96, 0.02, 0.2, 0, -1.79, h - 0.03); const cols = ['#7a4a1c', '#2d6b3a', '#c9a45c', '#8c2f22', '#d8e0df', '#385a86']; for (let u = -l * 0.46; u < l * 0.46; u += 0.13) if (this.r() < 0.85) { const [X, Z] = P(u, -1.79), k = 0.2 + 0.1 * this.r(); this.cyl(`plain${cols[(this.r() * 6) | 0]}@0.2`, 0.018, 0.036, k, X, y + h, Z, { seg: 6 }); } } }
    if (taps) for (let u = -0.6; u <= 0.6; u += 0.15) { const [X, Z] = P(u, -0.45); this.cyl('plain#c9ccd2@0.2^0.9', 0.02, 0.025, 0.3, X, y + 1.08, Z, { seg: 6 }); this.box('plain#c8553d', 0.03, 0.14, 0.03, X, y + 1.38, Z); }
    if (stools) for (let u = -l / 2 + 0.5; u < l / 2 - 0.3; u += 0.75) { const [X, Z] = P(u, 0.35); this.cyl('plain#1a1a1c@0.4', 0.18, 0.18, 0.07, X, y + 0.72, Z, { seg: 12 }); this.cyl('plain#8a8d92@0.3^0.8', 0.02, 0.02, 0.72, X, y, Z, { seg: 5 }); this.cyl('plain#8a8d92@0.3^0.8', 0.2, 0.2, 0.02, X, y + 0.01, Z, { seg: 10 }); if (people && this.r() < 0.5) this.fan(...[P(u, 0.75)].map(([a, b]) => [a, y, b])[0], ry, { stand: true, face: 0.8 }); }
    if (people) { const [X, Z] = P(l * 0.1, -1.05); this.fan(X, y, Z, ry + Math.PI, { stand: true, face: 0 }); }
  }
  chandelier(x, y, z, r = 0.8, { drop = 1.5, k = 2.6, color = '#ffd9a0', tiers = 3 } = {}) { this.bar('plain#8a7340@0.4^0.7', [x, y, z], [x, y + drop, z], 0.015, 0.015, 5); for (let t = 0; t < tiers; t++) { const R = r * (1 - t * 0.28), h = y + t * r * 0.38, n = Math.max(6, Math.round(12 - t * 3)); this.cyl('plain#a8893f@0.35^0.8', R, R, 0.025, x, h, z, { seg: 24, open: true }); for (let i = 0; i < n; i++) { const a = i * TAU / n; this.sph(`lamp${color}*${k}`, r * 0.055, x + R * Math.sin(a), h + r * 0.08, z + R * Math.cos(a), { seg: 6, s: [1, 1.7, 1] }); } this.cyl(`lamp${color}%0.22*0.7`, R, R * 0.6, r * 0.34, x, h - r * 0.34, z, { seg: 20, open: true }); } }
  /** String of bulbs from a to b. */
  bulbs(a, b, n, { sag = 0.6, k = 5, color = '#ffc477', r = 0.04 } = {}) { let p = a; for (let i = 0; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; if (i) this.bar('plain#1c1c1c', p, q, 0.008, 0.008, 3); this.sph(`glow${color}*${k}`, r, q[0], q[1] - 0.07, q[2], { seg: 6 }); p = q; } }
  poster(tex, w, h, x, y, z, ry = 0, { glow = 0, rx = 0, alpha = false } = {}) { const m = glow ? new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(glow, glow, glow), transparent: alpha }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: alpha }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0, 'YXZ'); if (this.frame) p.applyMatrix4(this.frame); return this.put(p); }
  sign(text, w, h, x, y, z, { ry = 0, color = '#fff', bg = null, font = '700 100px Inter, Helvetica, sans-serif', glow = 0, rx = 0 } = {}) { const t = picture(1024, Math.round(1024 * h / w), (c, W, H) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); } c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = text.split('\n'); let f = 100; const set = () => { c.font = font.replace(/\d+px/, f + 'px'); }; set(); while (f > 10 && (Math.max(...L.map((s) => c.measureText(s).width)) > W * 0.94 || f * L.length * 1.1 > H * 0.98)) { f -= 3; set(); } const g = Math.max(...L.map((s) => c.measureText(s).width)); if (g < W * 0.8) { while (Math.max(...L.map((s) => c.measureText(s).width)) < W * 0.92 && f * L.length * 1.1 < H * 0.96) { f += 3; set(); } } L.forEach((s, i) => c.fillText(s, W / 2, H / 2 + (i - (L.length - 1) / 2) * f * 1.1)); }); return this.poster(t, w, h, x, y, z, ry, { glow, rx, alpha: !bg }); }
  /** Original gig-poster art: rings, waves and rays in two or three inks. */
  gigPoster(i) { this.art = this.art || []; if (this.art[i]) return this.art[i]; const r = rng(i * 77 + 5), P = [['#e8502e', '#f7c948', '#1d2b53'], ['#5b2a86', '#f25f8b', '#ffd166'], ['#0b6e4f', '#f2e8c9', '#e4572e'], ['#123c69', '#edc7b7', '#ac3b61'], ['#f2a65a', '#772f1a', '#f58549'], ['#2ec4b6', '#1a1423', '#ff9f1c']][i % 6]; return this.art[i] = picture(256, 360, (c, W, H) => { c.fillStyle = P[0]; c.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.45; for (let k = 26; k > 0; k--) { c.fillStyle = P[k % 2 ? 1 : 2]; c.beginPath(); const n = 5 + (i % 5) * 2; for (let a = 0; a <= 120; a++) { const t = a / 120 * TAU, q = k * 6 * (1 + 0.16 * Math.sin(n * t + k * 0.35 * (i % 2 ? 1 : -1))); c.lineTo(cx + q * Math.cos(t), cy + q * Math.sin(t)); } c.fill(); } c.fillStyle = P[2]; c.fillRect(0, H * 0.86, W, H * 0.14); c.fillStyle = P[1]; for (let k = 0; k < 9; k++) c.fillRect(18 + k * 25, H * 0.9 + 4 * Math.sin(k), 10 + 12 * r(), 8); }); }
  posters(n, a, b, y, { h = 0.75, ry = 0, rows = 1, seed = 0 } = {}) { for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.poster(this.gigPoster((i * 7 + j * 5 + seed) % 12), h * 0.71, h, a[0] + (b[0] - a[0]) * t, y + j * (h + 0.12), a[1] + (b[1] - a[1]) * t, ry); } }
  /** Real light for the room; E: brightness at d meters away. Follows the house lights unless always. */
  house(x, y, z, E = 1.5, d = 6, color = '#ffd2a0', always = 0) { this.houseLights.push({ x, y, z, I: E * d * d, color, always }); }

  /** Shared material for video walls: see SCREEN below. */
  screenMat(mode, aspect = 1, k = 1.4, dome = false) { return new THREE.ShaderMaterial({ uniforms: { ...this.u, uMode: { value: mode }, uAspect: { value: aspect }, uK: { value: k }, uDome: { value: dome ? 1 : 0 } }, vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SCREEN, side: THREE.DoubleSide }); }

  finish() {
    this.solids = []; for (const [mat, L] of this.geos) {
      let np = 0, ni = 0; for (const g of L) { np += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const p = new Float32Array(np * 3), n = new Float32Array(np * 3), u = new Float32Array(np * 2), ix = new Uint32Array(ni); let a = 0, b = 0;
      for (const g of L) { const c = g.attributes.position.count; p.set(g.attributes.position.array, a * 3); n.set(g.attributes.normal.array, a * 3); u.set(g.attributes.uv.array, a * 2); if (!g.userData.thin && (!mat.transparent || mat.opacity > 0.6)) this.solids.push({ pos: g.attributes.position.array, idx: g.index?.array || null }); if (g.index) for (let i = 0; i < g.index.count; i++) ix[b++] = g.index.array[i] + a; else for (let i = 0; i < c; i++) ix[b++] = i + a; a += c; g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const m = new THREE.Mesh(g, mat); m.userData.solid = m.userData.merged = true; m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial && !mat.transparent; if (mat.transparent) m.renderOrder = 2; this.put(m);
    }
    this.geos.clear(); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V3(0, 1, 0), c = new THREE.Color();
    for (const [type, L] of this.seats) { const m = new THREE.InstancedMesh(SEAT[type](), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: type === 'arena' ? 0.5 : 0.85, side: THREE.DoubleSide }), L.length); L.forEach(([x, y, z, ry, col], i) => { m.setMatrixAt(i, M.compose(V3(x, y, z), q.setFromAxisAngle(Y, ry), V3(1, 1, 1))); const v = type === 'bench' ? 0.97 + 0.06 * this.r() : 0.9 + 0.2 * this.r(); m.setColorAt(i, c.set(col).multiplyScalar(v)); }); m.castShadow = L.length < 4000; m.receiveShadow = true; m.frustumCulled = false; this.put(m); }
    for (const e of this.crew.values()) { const { name, o, l } = e, m = e.mesh = new THREE.InstancedMesh(model(name, o), this.crewMat, l.length); l.forEach(([x, y, z, ry, s], i) => m.setMatrixAt(i, M.compose(V3(x, y, z), q.setFromAxisAngle(Y, ry), V3(s, s, s)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.put(m); }
    this.nSeats = [...this.seats.values()].reduce((s, l) => s + l.length, 0); return this.group;
  }
  /** Height of the highest floor under (x, z) that is no higher than top. */
  ground(x, z, top = 1e9) { let b = null; for (const f of this.floors) { const y = f(x, z); if (y !== null && y <= top && (b === null || y > b)) b = y; } return b; }
}

// Visuals for screens and projections. uMode: 0 liquid light show, 1 mandala, 2 star tunnel, 3 hyperbolic tiling, 4 spectrum, 5 night sky
export const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;
const SCREEN = `precision highp float; varying vec2 vUv; varying vec3 vP; uniform float uT,uKick,uEnergy,uMode,uAspect,uK,uDome,uOn; uniform vec3 uA,uB,uC; uniform vec4 uBands; uniform float uForce; ${NOISE}
vec3 pal(float t){ t=fract(t)*3.; return t<1.?mix(uA,uB,t):t<2.?mix(uB,uC,t-1.):mix(uC,uA,t-2.); }
vec3 liquid(vec2 p){ float t=uT*.12; vec2 q=vec2(fbm(p*1.3+t),fbm(p*1.3+vec2(5.2,1.3)-t)); vec2 r=vec2(fbm(p*1.5+3.*q+vec2(1.7,9.2)+t*1.3),fbm(p*1.5+3.*q+vec2(8.3,2.8)-t)); float f=fbm(p*1.2+3.5*r); vec3 c=mix(pal(f*1.4+t),pal(r.x*1.6-t),smoothstep(.3,.7,r.y)); float cell=smoothstep(.02,.09,abs(f-.5)); c=mix(vec3(dot(c,vec3(.33))),c,1.7); return max(c,0.)*(.18+.95*f*f*1.5)*mix(1.5,1.,cell)*(1.+.4*uKick); }
vec3 mandala(vec2 p){ float r=length(p),a=atan(p.y,p.x)+uT*.05,n=12.; a=abs(mod(a,6.28318/n)-3.14159/n); vec2 q=r*vec2(cos(a),sin(a)); vec3 c=vec3(0); for(int i=0;i<4;i++){ float f=float(i); q=abs(q*1.45-vec2(.42+.1*sin(uT*.13+f),.16)); q*=mat2(cos(.5+uT*.04),-sin(.5+uT*.04),sin(.5+uT*.04),cos(.5+uT*.04)); c+=pal(f*.23+r*.6-uT*.06)*(.018+.018*uKick)/abs(length(q)-.35-.05*sin(uT*.7+f)); } return min(c*.75,3.); }
vec3 tunnel(vec2 p){ float r=length(p)+1e-4,a=atan(p.y,p.x); vec3 c=vec3(0); for(int i=0;i<3;i++){ float f=float(i),z=.35/r+uT*(.35+.12*f); vec2 g=vec2(a*(9.+4.*f)/6.28318*2.,z*3.); vec2 id=floor(g); float h=h21(id+f*17.); vec2 d=fract(g)-.5; c+=step(.8,h)*pal(h*3.+f*.3)*smoothstep(.32,.0,length(d*vec2(1.,.35)))*r*2.2; } return c*(1.+uKick)+pal(uT*.05)*.06/r*.3; }
vec3 hyper(vec2 p){ p*=1.02; float r=length(p); if(r>1.) return pal(.1)*.02; float th=uT*.06; vec2 s=.45*vec2(cos(uT*.09),sin(uT*.07)); vec2 a=p+s,b=vec2(1.+dot(s,p),s.x*p.y-s.y*p.x); vec2 z=vec2(dot(a,b),a.y*b.x-a.x*b.y)/dot(b,b); z*=mat2(cos(th),-sin(th),sin(th),cos(th));
 float P=3.14159/7.,Q=3.14159/3.; float cd=cos(Q)/sin(P),D=cd/sqrt(cd*cd-1.),R=D/cd; float n=0.; for(int i=0;i<40;i++){ float an=atan(z.y,z.x); float k=floor(an/(2.*P)+.5); if(abs(k)>.5){ float c1=cos(-k*2.*P),s1=sin(-k*2.*P); z=mat2(c1,s1,-s1,c1)*z; n+=1.; } if(z.y<0.){ z.y=-z.y; n+=1.; } vec2 w=z-vec2(D,0); float l=dot(w,w); if(l<R*R){ z=vec2(D,0)+w*R*R/l; n+=1.; } else if(abs(atan(z.y,z.x))<=P+.001) break; }
 float e=abs(length(z-vec2(D,0))-R),sp=min(abs(z.y),abs(z.y*cos(P)-z.x*sin(P))),k=1./(1.-r*r+.02); vec3 c=pal(mod(n,2.)*.33+length(z)*.8+uT*.05)*(.25+.55*mod(n,2.)); c+=vec3(1.)*smoothstep(.028,.0,e)*(.5+uKick); c*=1.-.5*smoothstep(.012,.0,sp); return c*smoothstep(1.,.96,r); }
vec3 bars(vec2 uv){ float n=floor(uv.x*40.),x=fract(uv.x*40.),f=abs(n-19.5)/20.; float b=mix(mix(uBands.x,uBands.y,smoothstep(0.,.3,f)),mix(uBands.z,uBands.w,smoothstep(.6,1.,f)),smoothstep(.3,.7,f)); float h=b*(.55+.45*vn(vec2(n*3.1,uT*5.)))*.9+.04; float y=abs(uv.y-.5)*2.; return pal(f*.7+uT*.04)*step(x,.72)*step(y,h)*step(.25,fract(uv.y*28.))*1.5+pal(.4)*.03; }
vec3 night(vec2 p){ float n=fbm(p*1.6+uT*.015),m=fbm(p*3.1-uT*.02+n*2.); vec3 c=mix(uA*.08,uB*.5,pow(n,2.5)*1.4)+uC*.5*pow(m,4.)*1.8; for(int i=0;i<3;i++){ vec2 g=p*(18.+20.*float(i)),id=floor(g); float h=h21(id+float(i)*9.); vec2 o=vec2(h21(id+3.),h21(id+7.))*.8+.1; c+=step(.72,h)*smoothstep(.13,.0,length(fract(g)-o))*(.4+.6*sin(uT*(1.+3.*h)+h*40.))*mix(vec3(1),uC,h21(id+2.)); } return c*(1.+.3*uKick); }
void main(){ vec2 p=(vUv-.5)*2.; p.x*=uAspect; if(uDome>.5){ vec3 d=normalize(vP); float a=acos(clamp(dot(d,normalize(vec3(0.,.62,-.8))),-1.,1.)); vec2 q=vec2(d.x,dot(d,normalize(vec3(0.,.8,.62)))); p=normalize(q+1e-5)*a*.95; } vec3 c; float m=uForce>-.5&&uDome<.5?uForce:uMode; if(uDome>.5) m=mod(m+floor(uT/38.),6.); if(m<.5) c=liquid(p); else if(m<1.5) c=mandala(p); else if(m<2.5) c=tunnel(p); else if(m<3.5) c=hyper(uDome>.5?p*.62:p); else if(m<4.5) c=uDome>.5?liquid(p*1.7):bars(vUv); else c=night(p);
 gl_FragColor=vec4(c*uK*uOn,1.); }`;
