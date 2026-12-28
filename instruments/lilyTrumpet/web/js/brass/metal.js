// Drawing brass: metals and their finishes, tubes swept along paths (../brass/tube.js), turned parts, and the room they reflect.
// Geometry is given in millimeters; the group that holds it is scaled to meters.
import * as THREE from 'three';
import { FINISHES } from './finishes.js';
import { along, bell, flareStops, pointAt } from './tube.js';

export class Metals {
  constructor() {
    const m = (o) => new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.13, envMapIntensity: 1.15, ...o });
    this.body = m({ clearcoat: 0.6, clearcoatRoughness: 0.08 }); this.bell = m({ clearcoat: 0.6, clearcoatRoughness: 0.08 }); this.inside = m({ side: THREE.DoubleSide, clearcoat: 0.4, clearcoatRoughness: 0.1 });
    this.slide = m({ color: 0xd9d2c2, roughness: 0.11 }); this.trim = m({}); this.chrome = m({ color: 0xe3e6ea, roughness: 0.07 }); this.steel = m({ color: 0xbfc3c9, roughness: 0.22 });
    this.pearl = new THREE.MeshPhysicalMaterial({ color: 0xf3efe9, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.9, iridescenceIOR: 1.35, envMapIntensity: 0.9 });
    this.felt = new THREE.MeshStandardMaterial({ color: 0x3a1c1c, roughness: 0.95 }); this.cork = new THREE.MeshStandardMaterial({ color: 0xa87f54, roughness: 0.9 }); this.black = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.45 });
    this.dark = new THREE.MeshBasicMaterial({ color: 0x070505 });
    this.finish('lacquer');
  }
  finish(name) {
    const f = FINISHES[name] || FINISHES.lacquer; this.body.color.set(f.body); this.bell.color.set(f.bell); this.inside.color.set(f.inside); this.slide.color.set(f.slide); this.trim.color.set(f.trim);
    for (const m of [this.body, this.bell, this.trim, this.inside]) { m.roughness = f.rough + (m === this.inside ? 0.05 : 0); m.clearcoat = f.rough > 0.3 ? 0 : 0.6; }
  }
}

/** A tube around a path (points of along()): radius(s) in mm, `n` sides; thick: also the inner wall, for the open end of a bell. */
export function sweep(path, radius, { n = 28, flip = false } = {}) {
  const P = [], N = [], I = [], V = (a) => new THREE.Vector3(...a), rad = typeof radius === 'number' ? () => radius : radius;
  let u = null, was = null;
  path.forEach((q, i) => {
    const d = V(q.d).normalize();
    if (!u) { u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < 1e-3) u.set(1, 0, 0).cross(d); u.normalize(); } else { u.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(was, d)); u.addScaledVector(d, -u.dot(d)).normalize(); }
    was = d; const v = d.clone().cross(u), r = rad(q.s), a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], slope = b.s > a.s ? (rad(b.s) - rad(a.s)) / (b.s - a.s) : 0, k = 1 / Math.hypot(1, slope);
    for (let j = 0; j <= n; j++) {
      const th = j / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), ox = u.x * c + v.x * s, oy = u.y * c + v.y * s, oz = u.z * c + v.z * s, f = flip ? -1 : 1;
      P.push(q.p[0] + ox * r, q.p[1] + oy * r, q.p[2] + oz * r); N.push(f * k * (ox - d.x * slope), f * k * (oy - d.y * slope), f * k * (oz - d.z * slope));
    }
    if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * (n + 1) + j, b = a + n + 1; flip ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** A solid of revolution from [distance along the axis, radius] pairs, its axis from `at` toward `dir`. */
export function turned(profile, at, dir, { n = 36 } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([y, r]) => new THREE.Vector2(Math.max(0, r), y)), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize())); g.translate(...at); return g;
}
/** A turned part with sharp edges: every stretch of the profile is a surface of its own. */
export function lathe(profile, at, dir, { n = 36 } = {}) {
  const P = [], N = [], I = [], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), v = new THREE.Vector3();
  for (let i = 1; i < profile.length; i++) {
    const [y0, r0] = profile[i - 1], [y1, r1] = profile[i], l = Math.hypot(y1 - y0, r1 - r0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, b = P.length / 3;
    for (const [y, r] of [profile[i - 1], profile[i]]) for (let j = 0; j <= n; j++) { const th = j / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); v.set(r * s, y, r * c).applyQuaternion(q); P.push(v.x + at[0], v.y + at[1], v.z + at[2]); v.set(nr * s, ny, nr * c).applyQuaternion(q); N.push(v.x, v.y, v.z); }
    for (let j = 0; j < n; j++) { const a = b + j, c = a + n + 1; I.push(a, a + 1, c, c, a + 1, c + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

export const mesh = (g, m, group) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; group?.add(o); return o; };
export const disc = (r, at, dir, m, group, h = 0.4) => mesh(turned([[0, 0], [0, r], [h, r], [h, 0]], at, dir), m, group);

export class Maker {
  /** group: where parts go; metals: Metals. All in mm. */
  constructor(group, metals) { this.g = group; this.m = metals; }
  tube(corners, r, mat = this.m.body, o = {}) { return mesh(sweep(along(corners, o), r, o), mat, o.group || this.g); }
  /** A sleeve (ferrule) around a tube at p, `long` mm, a little fatter, with rounded ends. */
  ring(p, d, r, long = 9, mat = this.m.trim, group = this.g) { const h = long / 2; return mesh(turned([[-h, r - 0.7], [-h + 0.15, r + 0.45], [-h + 0.9, r + 0.75], [h - 0.9, r + 0.75], [h - 0.15, r + 0.45], [h, r - 0.7]], p, d), mat, group); }
  /** A straight brace between two points with little feet on the tubes. */
  brace(a, b, r = 1.9, mat = this.m.trim, group = this.g) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), d = B.clone().sub(A).normalize().toArray();
    return mesh(turned([[0, r * 2.4], [1.2, r * 2.2], [2.6, r * 1.15], [4, r], [l / 2 - 2, r], [l / 2 - 1.2, r * 1.5], [l / 2 + 1.2, r * 1.5], [l / 2 + 2, r], [l - 4, r], [l - 2.6, r * 1.15], [l - 1.2, r * 2.2], [l, r * 2.4]], a, d, { n: 20 }), mat, group);
  }
  /** The bell: `corners` end at the rim; form = [R, d0, a, least radius]. Outer and inner wall and the rolled rim. */
  bell(corners, form, { wall = 0.5, bead = 1.7, n = 84, group = this.g } = {}) {
    const f = bell(...form), base = along(corners, { step: 4, line: 14 }), L = base[base.length - 1].s, path = [];
    let was = -9; for (const s of [...base.map((q) => q.s), ...flareStops(L * 0.55, form[0]).map((d) => L - d)].sort((x, y) => x - y)) { if (s - was < 0.25 && s < L) continue; was = s; path.push({ ...pointAt(base, s), s }); }
    const out = mesh(sweep(path, (s) => f(L - s) + wall, { n }), this.m.bell, group), deep = path.filter((q) => L - q.s < form[0] * 4.2), into = mesh(sweep(deep, (s) => f(L - s), { n, flip: true }), this.m.inside, group);
    const end = path[path.length - 1], rim = new THREE.Mesh(new THREE.TorusGeometry(form[0] + 0.2, bead, 14, n * 2), this.m.bell); rim.position.set(...end.p); rim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...end.d)); rim.castShadow = true; group.add(rim);
    const last = deep[0]; disc(f(L - last.s) - 0.05, last.p, last.d, this.m.dark, group, 0.1);
    return { out, into, rim, L, f, path };
  }
  /** A cup mouthpiece with its rim at `at`, blowing toward `d`: rim radius, cup depth, whole length, radius of the shank's end. */
  mouthpiece(at, d, { rim, cup, long, shank, mat = this.m.chrome, group = this.g }) {
    const R = rim, c = cup;
    mesh(turned([[long * 0.97, shank - 1.2], [long, shank], [long * 0.55, shank * 1.22], [long * 0.46, shank * 1.12], [c + R * 0.42, shank * 1.02], [c + R * 0.12, shank * 1.35], [c * 0.86, R * 0.74], [c * 0.62, R * 0.86], [c * 0.42, R * 0.9], [c * 0.24, R * 0.985], [1.2, R], [0.35, R * 0.965], [0, R * 0.9], [0.1, R * 0.8], [0.9, R * 0.67], [2.6, R * 0.63], [c * 0.45, R * 0.56], [c * 0.75, R * 0.38], [c * 0.95, R * 0.14], [c * 1.15, R * 0.1]], at, d, { n: 56 }), mat, group).material.side = THREE.DoubleSide;
  }
}

/** The room that metal reflects: dark, with big soft boxes and long strips, so that tubes carry clean lines of light. */
export function room(renderer) {
  const r = new THREE.Scene(), box = (w, h, d, x, y, z, k, tint = 0xffffff) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k) })); m.position.set(x, y, z); r.add(m); };
  r.add(new THREE.Mesh(new THREE.BoxGeometry(14, 10, 14), new THREE.MeshBasicMaterial({ color: 0x2b2825, side: THREE.BackSide })));
  box(5.5, 0.1, 2.6, 0, 4.6, 1.4, 7.5, 0xfff6ea); box(3.4, 1.5, 0.1, -2.6, 2.2, 6.8, 5.5, 0xfff0dc); box(0.8, 4.6, 0.1, 3.8, 0.4, 6.8, 4.2, 0xe8efff);
  box(0.1, 4.6, 1.4, -6.8, 0.8, 1.2, 5.5, 0xffe6c8); box(0.1, 5, 1, 6.8, 0.6, -0.6, 5.5, 0xd4e0ff); box(4.4, 1.6, 0.1, 0.8, 2.6, -6.8, 3.2, 0xdfe6ff);
  box(9, 0.1, 5, 0, -4.8, 1.5, 0.55, 0xffd9b0); box(1, 0.1, 5, -3.2, 4.7, -3, 5);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(r, 0.018).texture; p.dispose(); return t;
}
/** A soft pool of light behind the instrument; a little noise keeps it from banding. */
export function backdrop(t) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400; const x = c.getContext('2d'); x.fillStyle = t.bg; x.fillRect(0, 0, 640, 400);
  const g = x.createRadialGradient(300, 190, 0, 300, 190, 390), mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getStyle();
  g.addColorStop(0, mix(mix(t.floor, t.glow, 0.03), '#ffffff', 0.055)); g.addColorStop(0.45, mix(t.floor, t.glow, 0.008)); g.addColorStop(1, t.bg); x.fillStyle = g; x.fillRect(0, 0, 640, 400);
  const d = x.getImageData(0, 0, 640, 400); let r = 7; for (let i = 0; i < d.data.length; i += 4) { r = (r * 16807) % 2147483647; const k = (r % 100) / 40 - 1.25; for (let j = 0; j < 3; j++) d.data[i + j] += k; } x.putImageData(d, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
