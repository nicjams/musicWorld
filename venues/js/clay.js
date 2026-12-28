// Small coloured models (people, instruments, amps, seats) built from primitives into one vertex-coloured geometry.
import * as THREE from 'three';

const V = (a) => a.isVector3 ? a : new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);

export class Clay {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.part = []; this.arm = []; this.idx = []; this.p = 0; this.a = 0; this.m = new THREE.Matrix4(); }
  /** part: 0 shirt, 1 skin, 2 trousers, 3 hair (used by the crowd). arm: -1/+1 for the arms that can go up. */
  as(part, arm = 0) { this.p = part; this.a = arm; return this; }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s)); return this; }
  geo(g, color, m) {
    const base = this.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, M = m ? this.m.clone().multiply(m) : this.m, n3 = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), c = new THREE.Color(color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); this.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); this.nor.push(v.x, v.y, v.z); this.col.push(c.r, c.g, c.b); this.part.push(this.p); this.arm.push(this.a); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    g.dispose(); return this;
  }
  box(c, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { return this.geo(new THREE.BoxGeometry(w, h, d), c, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); }
  sph(c, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 8) { return this.geo(new THREE.SphereGeometry(r, seg, Math.max(4, seg * 0.75 | 0)), c, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz))); }
  /** A round bar from a to b, radius r0 at a and r1 at b. */
  bar(c, a, b, r0, r1 = r0, seg = 6) { a = V(a); b = V(b); const d = b.clone().sub(a), l = d.length(); return this.geo(new THREE.CylinderGeometry(r1, r0, l, seg), c, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1))); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1)); g.setAttribute('aArm', new THREE.Float32BufferAttribute(this.arm, 1)); g.setIndex(this.idx); return g;
  }
}

const SKIN = '#c08a66', SKINS = ['#e0b08c', '#c68d66', '#8d5a3b', '#5e3a26', '#d9a27c'];

// ---- audience ----
export function fan(standing, fine) {
  const c = new Clay(), s = fine ? 8 : 5, hip = standing ? 0.88 : 0.48;
  c.as(0).bar('#fff', [0, hip - 0.04, 0], [0, hip + 0.52, 0], 0.15, 0.19, s);
  if (fine) c.sph('#fff', 0.19, 0, hip + 0.52, 0, 1, 0.45, 0.7, 7);
  c.as(1).sph('#fff', 0.105, 0, hip + 0.76, 0.0, 0.9, 1.15, 1, fine ? 9 : 5);
  if (fine) c.bar('#fff', [0, hip + 0.52, 0], [0, hip + 0.68, 0], 0.05, 0.05, 5);
  c.as(3).sph('#fff', 0.115, 0, hip + 0.8, 0.025, 0.95, 1, 1.02, fine ? 8 : 4);
  if (standing) for (const x of [-0.09, 0.09]) c.as(2).bar('#fff', [x, 0, 0.02], [x * 0.9, hip, 0], 0.055, 0.085, s - 1);
  else for (const x of [-0.1, 0.1]) { c.as(2).bar('#fff', [x, hip, 0], [x, hip, -0.42], 0.08, 0.065, s - 1); c.bar('#fff', [x, hip, -0.42], [x, 0.02, -0.42], 0.06, 0.05, s - 1); }
  for (const x of [-1, 1]) { c.as(0, x).bar('#fff', [0.195 * x, hip + 0.5, 0], [0.23 * x, hip + 0.24, -0.02], 0.05, 0.042, s - 1); if (fine) c.sph('#fff', 0.056, 0.19 * x, hip + 0.5, 0, 1, 1, 1, 7); c.as(1, x).bar('#fff', [0.23 * x, hip + 0.24, -0.02], [0.21 * x, hip - 0.02, -0.12], 0.035, 0.026, s - 1); if (fine) c.sph('#fff', 0.043, 0.208 * x, hip - 0.05, -0.135, 0.8, 1.2, 0.8, 7); }
  return c.build();
}

// ---- musicians. Everyone faces +z, towards the audience. ----
function body(c, { shirt = '#23252c', pants = '#17181d', skin = SKIN, hair = '#2a1c14', sit = false, lh, rh, lf, rf, lean = 0, tilt = 0 }) {
  const hip = sit ? 0.55 : 0.93, sh = hip + 0.5, L = lean;
  c.bar(shirt, [0, hip, 0], [0, sh, L], 0.15, 0.19, 9); c.sph(shirt, 0.19, 0, sh, L, 1.05, 0.45, 0.7); c.sph(pants, 0.16, 0, hip, 0, 1, 0.7, 0.9);
  c.bar(skin, [0, sh, L], [0, sh + 0.16, L * 1.2], 0.05); c.sph(skin, 0.105, tilt * 0.05, sh + 0.27, L * 1.3 + 0.01, 0.9, 1.2, 1, 10); c.sph(hair, 0.118, tilt * 0.05, sh + 0.305, L * 1.3 - 0.02, 0.95, 1.05, 1, 9);
  const arm = (s, h) => { const a = [0.21 * s, sh, L], e = [(a[0] + h[0]) / 2 + 0.11 * s, (a[1] + h[1]) / 2 - 0.1, (a[2] + h[2]) / 2 - 0.05]; c.bar(shirt, a, e, 0.056, 0.048, 7); c.sph(shirt, 0.05, ...e, 1, 1, 1, 6); c.bar(skin, e, h, 0.043, 0.032, 7); c.sph(skin, 0.045, ...h, 1, 1, 1, 6); };
  arm(1, lh || [0.27, hip - 0.02, 0.05]); arm(-1, rh || [-0.27, hip - 0.02, 0.05]);           // the player's left is +x
  const leg = (s, f) => { const a = [0.09 * s, hip, 0], k = sit ? [0.17 * s, hip - 0.02, 0.4] : [(0.1 * s + f[0]) / 2, hip * 0.52, 0.05 + f[2] / 2]; c.bar(pants, a, k, 0.085, 0.066, 7); c.sph(pants, 0.066, ...k, 1, 1, 1, 6); c.bar(pants, k, f, 0.062, 0.045, 7); c.box('#0c0c0d', 0.1, 0.07, 0.26, f[0], f[1] - 0.02, f[2] + 0.06); };
  leg(1, lf || [0.14, 0.05, sit ? 0.42 : 0.02]); leg(-1, rf || [-0.14, 0.05, sit ? 0.42 : 0.02]); return c;
}
function guitar(c, color, bass) { // slung: body at the right hip, neck to the player's left
  const n = bass ? 0.95 : 0.78, y = 1.08, z = 0.2, a = [0.1, y + 0.04, z], b = [0.1 + n * 0.86, y + 0.04 + n * 0.4, z + 0.02];
  c.sph(color, 0.2, -0.1, y - 0.03, z, 1.05, 0.85, 0.16, 10); c.sph(color, 0.15, 0.08, y + 0.06, z, 1, 0.9, 0.2, 9); c.bar('#6d4526', a, b, 0.024, 0.019); c.box('#d8c79a', 0.03, 0.16, 0.02, b[0] + 0.05, b[1] + 0.03, b[2], 0, 0, -1.1);
  c.box('#e9e6dc', 0.16, 0.09, 0.01, -0.05, y, z + 0.036); return [[b[0] * 0.62, b[1] - 0.17, z + 0.05], [-0.1, y + 0.0, z + 0.07]];
}
const mic = (c, x, z, h = 1.5) => { c.bar('#222', [x, 0, z], [x, h, z], 0.012); c.bar('#222', [x, 0.02, z], [x, 0.03, z], 0.14, 0.14, 10); c.bar('#111', [x, h, z], [x, h + 0.04, z - 0.16], 0.016, 0.02); c.sph('#777', 0.03, x, h + 0.045, z - 0.18); };

export const PLAYER = {
  guitar: (c, o = {}) => { const [l, r] = guitar(c, o.wood || '#a4532a', false); body(c, { shirt: '#5b2f2a', ...o, lh: l, rh: r, lf: [0.2, 0.05, 0.1], rf: [-0.2, 0.05, -0.05] }); if (o.sing !== false) mic(c, 0.02, 0.5); },
  bass: (c, o = {}) => { const [l, r] = guitar(c, o.wood || '#d8c9a5', true); body(c, { shirt: '#2f3e63', hair: '#1b1512', ...o, lh: l, rh: r, lf: [0.17, 0.05, 0], rf: [-0.22, 0.05, 0.05] }); },
  acoustic: (c, o = {}) => { const [l, r] = guitar(c, '#c98f4c', false); c.sph('#c98f4c', 0.25, -0.1, 1.05, 0.2, 1, 0.9, 0.24, 11); body(c, { shirt: '#7a6a4c', ...o, lh: l, rh: r }); mic(c, 0.02, 0.5); },
  singer: (c, o = {}) => { body(c, { shirt: '#8c2f46', pants: '#1c1d26', hair: '#3a2015', ...o, rh: [-0.05, 1.42, 0.26], lh: [0.36, 1.05, 0.25] }); mic(c, 0, 0.42, 1.48); },
  sax: (c, o = {}) => { body(c, { shirt: '#22304a', skin: SKINS[2], hair: '#14100e', ...o, lh: [0.05, 1.2, 0.28], rh: [-0.08, 0.98, 0.3] }); c.bar('#d9a63a', [0, 1.62, 0.15], [0.02, 1.5, 0.27], 0.014, 0.02); c.bar('#d9a63a', [0.02, 1.5, 0.27], [-0.08, 0.86, 0.3], 0.022, 0.042, 8); c.bar('#d9a63a', [-0.08, 0.86, 0.3], [-0.05, 1.12, 0.44], 0.045, 0.1, 9); },
  trumpet: (c, o = {}) => { body(c, { shirt: '#3c2440', skin: SKINS[1], ...o, lh: [0.07, 1.53, 0.32], rh: [-0.06, 1.55, 0.34] }); c.bar('#e0b34a', [0, 1.62, 0.14], [0, 1.6, 0.62], 0.014, 0.018); c.bar('#e0b34a', [0, 1.6, 0.52], [0, 1.59, 0.68], 0.02, 0.07, 9); c.box('#e0b34a', 0.05, 0.12, 0.12, 0, 1.55, 0.34); },
  drums: (c, o = {}) => {
    const col = o.kit || '#b13a2a'; c.bar(col, [0, 0.29, 0.95], [0, 0.29, 0.5], 0.28, 0.28, 16); c.bar('#e8e2d2', [0, 0.29, 0.955], [0, 0.29, 0.94], 0.265, 0.265, 16);
    const dr = (x, y, z, r, h) => { c.bar(col, [x, y - h, z], [x, y, z], r, r, 14); c.bar('#eee9dc', [x, y, z], [x, y + 0.01, z], r * 0.96, r * 0.96, 14); }; dr(0.32, 0.68, 0.32, 0.18, 0.14); dr(0.18, 0.88, 0.62, 0.15, 0.2); dr(-0.18, 0.88, 0.62, 0.16, 0.22); dr(-0.48, 0.64, 0.3, 0.2, 0.36);
    const cy = (x, y, z, r) => { c.bar('#999', [x, 0, z], [x, y, z], 0.011); c.bar('#d2a43c', [x, y, z], [x, y + 0.02, z], r, r * 0.2, 16); }; cy(0.62, 0.95, 0.4, 0.18); cy(0.6, 1.3, 0.75, 0.23); cy(-0.62, 1.22, 0.72, 0.26); cy(-0.78, 1.05, 0.25, 0.25);
    c.bar('#222', [0, 0.1, -0.12], [0, 0.5, -0.12], 0.04); c.bar('#111', [0, 0.46, -0.12], [0, 0.53, -0.12], 0.17, 0.17, 12); body(c.at(...(o.p || [0, 0, 0]), o.ry || 0, 1), { shirt: '#3d5c4a', ...o, sit: true, lh: [0.3, 0.82, 0.24], rh: [-0.12, 0.98, 0.36] }); c.bar('#dcb981', [0.3, 0.82, 0.24], [0.33, 0.73, 0.55], 0.008); c.bar('#dcb981', [-0.12, 0.98, 0.36], [-0.55, 1.12, 0.55], 0.008);
  },
  keys: (c, o = {}) => { c.box('#5a3420', 1.25, 0.85, 0.55, 0, 0.42, 0.52); c.box('#e9e6da', 1.1, 0.03, 0.17, 0, 0.87, 0.33); c.box('#b3322c', 1.0, 0.1, 0.32, 0, 1.0, 0.6); c.box('#eee', 0.9, 0.02, 0.13, 0, 1.055, 0.5); body(c, { shirt: '#6b5a2c', ...o, lh: [0.24, 0.93, 0.33], rh: [-0.24, 1.1, 0.48] }); },
  piano: (c, o = {}) => { // concert grand, keyboard to stage left, lid open to the house
    const top = new THREE.Shape(); top.moveTo(-0.75, 0); top.lineTo(-0.75, -1.5); top.bezierCurveTo(-0.7, -2.7, -0.05, -2.75, 0.02, -2.1); top.bezierCurveTo(0.08, -1.4, 0.75, -1.5, 0.75, -0.5); top.lineTo(0.75, 0); top.closePath();
    const ry = o.turn ?? -Math.PI / 2, q = new THREE.Matrix4().makeRotationY(ry), ex = (h, y, lid) => { const g = new THREE.ExtrudeGeometry(top, { depth: h, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-Math.PI / 2); if (lid) { g.translate(0.75, 0, 0); g.rotateZ(-0.62); g.translate(-0.75, 0, 0); g.scale(1, 1, 1); } g.scale(1, 1, 1); c.geo(g, lid ? '#0b0b0d' : '#101013', q.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, -0.3))); };
    ex(0.32, 0.68, false); const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(q).toArray(); for (const [x, z] of [[-0.62, 0.1], [0.62, 0.1], [-0.3, 1.9]]) c.bar('#101013', at(x, 0.05, z - 0.3), at(x, 0.7, z - 0.3), 0.045, 0.07, 8);
    const lid = new THREE.PlaneGeometry(1.5, 2.4); lid.translate(-0.75, 0, 0); lid.rotateX(-Math.PI / 2); lid.rotateZ(-0.7); lid.translate(0.75, 1.02, 0.85); c.geo(lid.clone(), '#141417', q); const back = lid; back.index.array.reverse(); c.geo(back, '#141417', q);
    c.geo(new THREE.BoxGeometry(1.24, 0.03, 0.16), '#efeade', q.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.77, -0.42))); c.geo(new THREE.BoxGeometry(0.75, 0.06, 0.36), '#151515', q.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.5, -1.0)));
    const save = c.m.clone(); c.m.multiply(q).multiply(new THREE.Matrix4().makeTranslation(0, 0, -1.0)); body(c, { shirt: '#17181c', ...o, sit: true, lh: [0.3, 0.84, 0.5], rh: [-0.3, 0.84, 0.5] }); c.m.copy(save);
  },
  upright: (c, o = {}) => { const w = '#7d4520'; c.sph(w, 0.36, -0.12, 0.6, 0.42, 0.85, 1.05, 0.42, 12); c.sph(w, 0.28, -0.12, 1.05, 0.42, 0.85, 1, 0.42, 12); c.bar('#1c120c', [-0.12, 1.2, 0.52], [-0.1, 2.0, 0.36], 0.03, 0.025); c.sph('#1c120c', 0.05, -0.1, 2.05, 0.34); c.bar('#333', [-0.12, 0, 0.42], [-0.12, 0.3, 0.42], 0.01); body(c, { shirt: '#2b2b35', ...o, lh: [0.0, 1.62, 0.42], rh: [-0.18, 1.0, 0.58] }); },
  banjo: (c, o = {}) => { c.bar('#efe8d6', [-0.12, 1.08, 0.17], [-0.12, 1.08, 0.24], 0.15, 0.15, 16); c.bar('#6d4526', [0, 1.13, 0.2], [0.62, 1.42, 0.22], 0.022); body(c, { shirt: '#94683a', hair: '#8a6b4a', ...o, lh: [0.42, 1.28, 0.24], rh: [-0.12, 1.08, 0.27] }); mic(c, 0.0, 0.5); },
  fiddle: (c, o = {}) => { c.sph('#9c4f22', 0.12, 0.2, 1.5, 0.22, 1, 0.3, 1.5, 9); c.bar('#1c120c', [0.24, 1.51, 0.34], [0.32, 1.52, 0.56], 0.014); c.bar('#cfc3a8', [-0.12, 1.5, 0.42], [0.42, 1.6, 0.26], 0.006); body(c, { shirt: '#566b4d', hair: '#54341f', ...o, lh: [0.31, 1.49, 0.5], rh: [-0.12, 1.48, 0.42] }); },
  // orchestra (seated, in black)
  violin: (c, o = {}) => { c.sph('#9c4f22', 0.1, 0.17, 1.13, 0.22, 1, 0.3, 1.6, 8); c.bar('#1c120c', [0.2, 1.14, 0.34], [0.27, 1.15, 0.52], 0.013); c.bar('#cfc3a8', [-0.14, 1.1, 0.42], [0.36, 1.2, 0.26], 0.006); chair(c); stand(c); body(c, { shirt: '#111216', pants: '#0d0d10', ...o, sit: true, lh: [0.26, 1.12, 0.46], rh: [-0.14, 1.08, 0.42] }); },
  cello: (c, o = {}) => { const w = '#93471d'; c.sph(w, 0.23, 0, 0.45, 0.42, 0.95, 1.15, 0.4, 10); c.sph(w, 0.19, 0, 0.78, 0.36, 0.9, 1, 0.42, 10); c.bar('#1c120c', [0, 0.95, 0.4], [0.08, 1.42, 0.17], 0.024, 0.018); c.bar('#444', [0, 0, 0.62], [0, 0.22, 0.48], 0.008); c.bar('#cfc3a8', [-0.42, 0.66, 0.5], [0.3, 0.72, 0.54], 0.007); chair(c); stand(c, 1.1); body(c, { shirt: '#111216', pants: '#0d0d10', ...o, sit: true, lh: [0.12, 1.16, 0.34], rh: [-0.38, 0.67, 0.48] }); },
  dbass: (c, o = {}) => PLAYER.upright(c, { shirt: '#111216', pants: '#0d0d10', ...o }),
  wind: (c, o = {}) => { c.bar(o.pipe || '#17171a', [0, 1.26, 0.14], [0, 0.86, 0.46], 0.014, 0.024); chair(c); stand(c); body(c, { shirt: '#111216', pants: '#0d0d10', ...o, sit: true, lh: [0.05, 1.12, 0.3], rh: [-0.05, 1.0, 0.38] }); },
  brass: (c, o = {}) => { c.bar('#d9ab46', [0, 1.3, 0.14], [0, 1.27, 0.6], 0.013, 0.02); c.bar('#d9ab46', [0, 1.27, 0.55], [0, 1.26, 0.7], 0.022, 0.08, 9); chair(c); stand(c); body(c, { shirt: '#111216', pants: '#0d0d10', ...o, sit: true, lh: [0.07, 1.22, 0.32], rh: [-0.06, 1.24, 0.34] }); },
  timpani: (c, o = {}) => { for (const [x, z] of [[-0.75, 0.35], [-0.28, 0.6], [0.32, 0.6], [0.8, 0.35]]) { c.sph('#b06a35', 0.33, x, 0.62, z, 1, 0.95, 1, 12); c.bar('#ece6d6', [x, 0.62, z], [x, 0.86, z], 0.33, 0.33, 16); } body(c, { shirt: '#111216', pants: '#0d0d10', ...o, lh: [0.3, 1.1, 0.4], rh: [-0.3, 1.16, 0.4] }); },
  conductor: (c, o = {}) => { c.box('#5b3a20', 1.1, 0.24, 1.1, 0, 0.12, 0); const s = c.m.clone(); c.m.multiply(new THREE.Matrix4().makeTranslation(0, 0.24, 0)); body(c, { shirt: '#0f1014', pants: '#0d0d10', hair: '#c9c5bd', ...o, lh: [0.48, 1.62, 0.36], rh: [-0.46, 1.5, 0.42] }); c.bar('#f3efe4', [-0.46, 1.5, 0.42], [-0.62, 1.66, 0.7], 0.005); c.m.copy(s); },
  harp: (c, o = {}) => { const G = '#c79a3e'; c.bar(G, [0, 0.1, 0.9], [0, 1.75, 0.95], 0.035); c.bar(G, [0, 0.1, 0.85], [0, 1.3, 0.18], 0.09, 0.03); c.bar(G, [0, 1.3, 0.18], [0, 1.75, 0.95], 0.03); for (let i = 1; i < 9; i++) c.bar('#ddd', [0, 0.15 + i * 0.12, 0.85 - i * 0.07], [0, 1.72 - i * 0.045, 0.92 - i * 0.075], 0.002, 0.002, 3); chair(c); body(c, { shirt: '#111216', pants: '#0d0d10', ...o, sit: true, lh: [0.1, 1.05, 0.5], rh: [-0.1, 1.0, 0.5] }); },
  // things without people
  amp: (c, o = {}) => { c.box('#17171a', 0.7, 0.62, 0.32, 0, 0.33, 0); c.box(o.grill || '#8d7a55', 0.62, 0.42, 0.02, 0, 0.29, 0.165); c.box('#c9b98d', 0.6, 0.06, 0.02, 0, 0.57, 0.165); },
  stack: (c) => { for (const y of [0.4, 1.15]) { c.box('#141416', 0.76, 0.73, 0.36, 0, y, 0); c.box('#2c2c30', 0.68, 0.64, 0.02, 0, y, 0.185); } c.box('#141416', 0.74, 0.26, 0.28, 0, 1.66, 0); c.box('#c8a24a', 0.66, 0.05, 0.01, 0, 1.68, 0.145); },
  wedge: (c) => { c.box('#111113', 0.62, 0.34, 0.42, 0, 0.17, 0, 0.5); },
  marimba: (c) => { for (let i = 0; i < 22; i++) c.box('#7a3f22', 0.07, 0.03, 0.6 - i * 0.014, -0.9 + i * 0.085, 0.9, 0); for (const x of [-0.9, 0.9]) c.bar('#777', [x, 0, 0], [x, 0.88, 0], 0.02); },
};
const chair = (c) => { c.box('#1a1a1c', 0.42, 0.04, 0.42, 0, 0.45, 0.02); c.box('#1a1a1c', 0.42, 0.36, 0.03, 0, 0.74, -0.2); for (const x of [-0.18, 0.18]) for (const z of [-0.17, 0.2]) c.bar('#222', [x, 0, z], [x, 0.45, z], 0.011, 0.011, 4); };
const stand = (c, z = 0.95) => { c.bar('#1b1b1d', [0, 0, z], [0, 0.95, z], 0.012, 0.012, 4); c.box('#1b1b1d', 0.5, 0.33, 0.015, 0, 1.03, z, 0.45); c.box('#f4f0e2', 0.42, 0.27, 0.01, 0, 1.04, z - 0.015, 0.45); };

export function model(name, o) { const c = new Clay(); if (!PLAYER[name]) throw new Error('no model ' + name); PLAYER[name](c, o); return c.build(); }

// ---- seats: white where the colour goes ----
export const SEAT = {
  arena: () => { const c = new Clay(); c.box('#fff', 0.46, 0.07, 0.4, 0, 0.44, -0.02); c.box('#fff', 0.46, 0.46, 0.06, 0, 0.7, 0.2, 0.16); return c.build(); },
  plush: () => { const c = new Clay(); c.box('#fff', 0.48, 0.13, 0.44, 0, 0.42, -0.02); c.box('#fff', 0.48, 0.58, 0.1, 0, 0.74, 0.22, 0.14); for (const x of [-0.26, 0.26]) c.box('#5a3a22', 0.045, 0.62, 0.42, x, 0.32, 0.02); return c.build(); },
  wood: () => { const c = new Clay(); c.box('#fff', 0.46, 0.08, 0.44, 0, 0.43, -0.02); c.box('#a87443', 0.47, 0.5, 0.04, 0, 0.75, 0.2, 0.14); for (const x of [-0.25, 0.25]) c.box('#a87443', 0.04, 0.6, 0.36, x, 0.31, 0.02); return c.build(); },
  chair: () => { const c = new Clay(); c.box('#fff', 0.42, 0.05, 0.42, 0, 0.45, 0); c.box('#fff', 0.42, 0.34, 0.03, 0, 0.78, 0.2, 0.1); for (const x of [-0.18, 0.18]) for (const z of [-0.17, 0.18]) c.bar('#333', [x, 0, z], [x, 0.45, z], 0.013, 0.013, 4); return c.build(); },
  bench: () => { const c = new Clay(); c.box('#fff', 0.56, 0.06, 0.34, 0, 0.42, 0); return c.build(); },
};
