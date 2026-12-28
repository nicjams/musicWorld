// A musician's body: a jointed clay figure in the look of the Venues crowd. It is posed, never animated from a
// file: whoever holds an instrument says where the hips, hands and feet go, and the arms and legs follow.
//
//   const b = new Body(look); b.group                      feet at the origin, facing +z, meters
//   b.stand({ sit, hips, lean, side, twist, sway })        the trunk; sit: seat height or 0; call this first
//   b.look(point | null, nod)                              the head turns to a point in the body's space
//   b.reach('R', at, { palm, along, out, curl, spread })   a hand: at = middle of the palm, palm = where it faces,
//                                                          along = where the fingers point, out = where the elbow goes
//   b.fingers('R', [c1, c2, c3, c4], thumb)                how far each finger is bent, 0 open to 1 closed
//   b.step('L', at, { toe, out })                          a foot: at = under the ankle, toe = heel up (radians)
//   b.done()                                               after all of these: puts everything in place
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Q = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4();
const vec = (p) => (p?.isVector3 ? p : V(...p));
export const SIZE = { thigh: 0.445, shin: 0.43, ankle: 0.085, upper: 0.285, fore: 0.255, palm: 0.055, hips: 0.995, spine: 0.47, shoulder: 0.188, neck: 0.085 };

/** Several shapes in one geometry, each with its own color. */
export class Lump {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = M4().compose(V(...at), Q().setFromEuler(new THREE.Euler(...turn)), V(...size)), n3 = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, v = V(), c = new THREE.Color(color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); }
    g.dispose(); geo.dispose(); return this;
  }
  ball(color, r, at, size = [1, 1, 1], turn = [0, 0, 0], d = 18) { return this.add(new THREE.SphereGeometry(r, d, Math.max(8, d - 6)), color, { at, size, turn }); }
  pill(color, r, l, at, turn = [0, 0, 0], size = [1, 1, 1], fine = r > 0.013) { return this.add(new THREE.CapsuleGeometry(r, l, fine ? 6 : 3, fine ? 14 : 8), color, { at, turn, size }); }
  box(color, w, h, d, at, turn) { return this.add(new THREE.BoxGeometry(w, h, d), color, { at, turn }); }
  /** Along y, by [radius, height] pairs; flat: how much narrower it is from front to back. */
  lathe(color, prof, { flat = 1, at, turn } = {}) { if (prof[0][1] > prof[prof.length - 1][1]) prof = [...prof].reverse(); return this.add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 20), color, { size: [1, 1, flat], at, turn }); }
  ring(color, r, t, at, turn = [0, 0, 0], size = [1, 1, 1], arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 7, 24, arc), color, { at, turn, size }); }
  mesh(rough = 0.82) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough })); m.castShadow = m.receiveShadow = true; return m; }
}

export const LOOK = { skin: '#d9a47c', hair: '#3a2a1e', style: 'short', beard: null, glasses: null, hat: null, shirt: '#4a5f86', sleeves: 'long', pants: '#2b2f3c', shoes: '#22201e', build: 1, tall: 1.76 };
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

function headOf(o) {
  const L = new Lump(), S = o.skin, H = o.hair, dark = shade(S, 0.78); // origin: top of the neck
  L.pill(S, 0.046, 0.06, [0, 0.0, -0.005]); L.ball(S, 0.1, [0, 0.135, 0.012], [0.86, 1.16, 0.97], [0, 0, 0], 24); L.ball(S, 0.062, [0, 0.062, 0.042], [0.95, 0.72, 0.85]);
  L.ball(S, 0.017, [0, 0.118, 0.112], [0.8, 1.15, 1.1]); for (const s of [-1, 1]) { L.ball(S, 0.022, [s * 0.087, 0.125, 0.0], [0.45, 1.1, 0.8]); L.ball('#f4efe8', 0.0135, [s * 0.034, 0.148, 0.091], [1.1, 0.8, 0.6], [0, 0, 0], 12); L.ball('#231a15', 0.0072, [s * 0.033, 0.147, 0.1], [1, 1, 0.6], [0, 0, 0], 10); L.pill(shade(H, 0.9), 0.0048, 0.022, [s * 0.035, 0.172, 0.095], [0, 0, 1.5 + s * 0.12]); }
  L.pill(shade(S, 0.62), 0.0046, 0.03, [0, 0.079, 0.093], [0, 0, 1.571]); void dark;
  const cap = (k = 1.05, y = 0.152, z = -0.01, cut = 1.7) => { L.add(new THREE.SphereGeometry(0.1 * k, 26, 16, 0, Math.PI * 2, 0, cut), H, { at: [0, y, z], size: [0.9, 1.1, 1.02], turn: [-0.42, 0, 0] }); L.ball(H, 0.05, [0, 0.232, 0.052], [1.25, 0.42, 0.8], [0.55, 0, 0]); };
  const curls = (n, r, y0, y1, out, sd = 1) => { for (let i = 0; i < n; i++) { const a = i * 2.39996, t = i / n, y = y0 + (y1 - y0) * t, w = Math.sqrt(Math.max(0, 1 - ((y - 0.15) / 0.13) ** 2)); const x = Math.sin(a) * 0.088 * Math.max(w, 0.35) * out, z = Math.cos(a) * 0.098 * Math.max(w, 0.35) * out - 0.012; if (z > 0.045 && y < 0.185) continue; L.ball(H, r * (0.85 + 0.3 * ((i * 7 * sd) % 5) / 5), [x, y, z], [1, 1, 1], [0, 0, 0], 8); } };
  if (o.style === 'short') cap(); else if (o.style === 'crop') cap(1.02, 0.148, -0.01, 1.6); else if (o.style === 'receding') { L.add(new THREE.SphereGeometry(0.103, 22, 12, 0, Math.PI * 2, 0.75, 1.15), H, { at: [0, 0.145, -0.014], size: [0.9, 1.06, 1.02], turn: [-0.5, 0, 0] }); }
  else if (o.style === 'long') { cap(1.08); L.pill(H, 0.055, 0.16, [0, 0.06, -0.075], [0.08, 0, 0], [1.45, 1, 0.65]); for (const s of [-1, 1]) L.pill(H, 0.026, 0.17, [s * 0.088, 0.075, -0.02], [0, 0, s * 0.05]); }
  else if (o.style === 'pony') { cap(1.05); L.pill(H, 0.024, 0.2, [0, 0.05, -0.12], [0.25, 0, 0]); } else if (o.style === 'curly') { cap(1.04); curls(70, 0.027, 0.09, 0.275, 1.12); } else if (o.style === 'afro') { L.ball(H, 0.15, [0, 0.185, -0.03], [1, 0.98, 1], [0, 0, 0], 22); }
  else if (o.style === 'wild') { cap(1.05); curls(90, 0.033, 0.05, 0.3, 1.3, 3); } else if (o.style === 'bun') { cap(1.05); L.ball(H, 0.045, [0, 0.21, -0.1]); } else if (o.style === 'bob') { cap(1.1); L.pill(H, 0.06, 0.05, [0, 0.085, -0.06], [0, 0, 0], [1.5, 1, 0.8]); for (const s of [-1, 1]) L.pill(H, 0.03, 0.06, [s * 0.088, 0.1, 0.0]); } // 'bald': nothing
  if (o.beard) { const B = o.beardColor || H; if (/full|long|bushy/.test(o.beard)) { L.ball(B, 0.066, [0, 0.048, 0.045], [1.05, 0.86, 0.95]); for (const s of [-1, 1]) L.pill(B, 0.018, 0.05, [s * 0.075, 0.08, 0.025]); L.pill(B, 0.0125, 0.045, [0, 0.092, 0.1], [0, 0, 1.571]); if (o.beard !== 'full') L.ball(B, 0.058, [0, -0.005, 0.055], [0.95, o.beard === 'long' ? 1.6 : 1.1, 0.7]); } if (/mustache/.test(o.beard)) L.pill(B, 0.0115, 0.042, [0, 0.092, 0.102], [0, 0, 1.571]); if (/goatee/.test(o.beard)) L.ball(B, 0.026, [0, 0.045, 0.087], [1, 1.1, 0.8]); }
  if (o.glasses) { const C = o.glasses === true ? '#1c1c20' : o.glasses, dk = o.shades; for (const s of [-1, 1]) { L.ring(C, 0.0235, 0.0028, [s * 0.034, 0.147, 0.106], [0, s * 0.12, 0]); if (dk) L.add(new THREE.CircleGeometry(0.023, 16), '#111116', { at: [s * 0.034, 0.147, 0.107], turn: [0, s * 0.12, 0] }); L.pill(C, 0.0022, 0.085, [s * 0.075, 0.15, 0.06], [1.571, 0, s * -0.25]); } L.pill(C, 0.0024, 0.012, [0, 0.15, 0.11], [0, 0, 1.571]); }
  if (o.hat) { const [kind, C = '#2a2622'] = String(o.hat).split(' '); if (kind === 'cap') { L.add(new THREE.SphereGeometry(0.108, 20, 10, 0, Math.PI * 2, 0, 1.45), C, { at: [0, 0.165, -0.008], size: [0.9, 0.95, 1.03] }); L.ball(C, 0.07, [0, 0.176, 0.1], [0.95, 0.12, 0.9]); } else if (kind === 'beanie') { L.add(new THREE.SphereGeometry(0.112, 20, 12, 0, Math.PI * 2, 0, 1.6), C, { at: [0, 0.16, -0.012], size: [0.9, 1.15, 1] }); L.ring(C, 0.096, 0.013, [0, 0.168, -0.008], [1.571, 0, 0], [0.93, 1.03, 1]); } else if (kind === 'headband') L.ring(C, 0.0985, 0.012, [0, 0.19, -0.002], [1.45, 0, 0], [0.89, 1, 1]); else if (kind === 'beret') L.ball(C, 0.12, [0.02, 0.235, -0.02], [1, 0.36, 1], [0.1, 0, -0.18]); else { const top = kind === 'tophat' ? 0.17 : 0.1; L.lathe(C, [[0, top], [0.082, top * 0.97], [0.092, 0.0], [kind === 'cowboy' ? 0.17 : 0.15, -0.004], [kind === 'cowboy' ? 0.172 : 0.152, -0.012], [0.09, -0.012]], { flat: 1.08, at: [0, 0.205, -0.008], turn: [-0.08, 0, 0] }); } }
  return L.mesh();
}
function handOf(o, side) { // the palm looks along -y, the fingers along +z; a right hand held palm down has its thumb at +x, the player's left
  const s = side === 'R' ? 1 : -1, S = o.skin, g = new THREE.Group(), palm = new Lump(); palm.pill(S, 0.0165, 0.042, [0, 0, 0.004], [1.571, 0, 0], [2.35, 1, 1]); palm.pill(S, 0.021, 0.02, [0, 0.002, -0.048], [1.571, 0, 0]); g.add(palm.mesh());
  const F = []; const finger = (x, z, r, a, b, yaw) => { const p = new THREE.Group(), q = new THREE.Group(), A = new Lump().pill(S, r, a - r, [0, 0, a / 2], [1.571, 0, 0]).mesh(), B = new Lump().pill(S, r * 0.92, b - r, [0, 0, b / 2], [1.571, 0, 0]).mesh(); p.position.set(x, 0.001, z); p.rotation.order = 'YXZ'; p.rotation.y = yaw; q.position.z = a; p.add(A, q); q.add(B); g.add(p); F.push({ p, q, yaw }); };
  [[1.45, 0.040, 0.0085, 0.040, 0.038, 0.06], [0.5, 0.046, 0.0088, 0.044, 0.042, 0.01], [-0.45, 0.043, 0.0085, 0.041, 0.04, -0.04], [-1.35, 0.036, 0.0075, 0.032, 0.032, -0.1]].forEach(([x, z, r, a, b, w]) => finger(s * x * 0.0185, z, r, a, b, s * w)); finger(s * 0.034, -0.026, 0.0098, 0.036, 0.034, s * 0.75); return { g, F, s };
}

export class Body {
  constructor(look = {}) {
    const o = this.o = { ...LOOK, ...look }, G = this.group = new THREE.Group(), k = this.k = o.tall / 1.76, w = o.build, add = (m, p = G) => { p.add(m); return m; }; this.S = Object.fromEntries(Object.entries(SIZE).map(([n, v]) => [n, v * k]));
    const S = SIZE, skin = o.skin, shirt = o.shirt, pants = o.pants, trunk = new Lump(); // trunk: origin at the hips
    trunk.lathe(shirt, [[0.0, 0.508], [0.05, 0.506], [0.075, 0.495], [0.125, 0.476], [0.168 * w, 0.44], [0.18 * w, 0.38], [0.173 * w, 0.27], [0.155 * w, 0.14], [0.163 * w, 0.02], [0.168 * w, -0.06], [0.0, -0.065]], { flat: 0.66 }); for (const q of [-1, 1]) trunk.ball(shirt, 0.06, [q * (S.shoulder - 0.022) * (0.6 + 0.4 * w), 0.43, 0], [1.1, 0.95, 0.92]); trunk.lathe(pants, [[0.0, 0.0], [0.16 * w, 0.0], [0.168 * w, -0.05], [0.158 * w, -0.13], [0.0, -0.15]], { flat: 0.74 }); trunk.lathe(shade(pants, 0.5), [[0.166 * w, -0.012], [0.1715 * w, -0.01], [0.1715 * w, 0.016], [0.166 * w, 0.018]], { flat: 0.72 }); if (o.jacket) for (const q of [-1, 1]) trunk.pill(o.jacket, 0.052, 0.34, [q * 0.085 * w, 0.24, 0.075], [0.05, 0, q * 0.06], [1, 1, 0.5]); if (o.tie) trunk.pill(o.tie, 0.014, 0.26, [0, 0.3, 0.117], [0.06, 0, 0], [1.3, 1, 0.5]);
    this.trunk = add(trunk.mesh()); this.head = new THREE.Group(); this.head.add(headOf(o)); add(this.head); this.limb = {};
    const seg = (c, r0, r1, l) => new Lump().lathe(c, [[0, l + r1 * 0.6], [r1 * 0.75, l + r1 * 0.45], [r1, l], [(r0 + r1) / 2 * 1.02, l * 0.5], [r0, 0], [r0 * 0.75, -r0 * 0.45], [0, -r0 * 0.6]]);
    for (const h of ['L', 'R']) {
      const up = seg(shirt, 0.054, 0.043, S.upper), fo = o.sleeves === 'long' ? seg(shirt, 0.043, 0.032, S.fore * 0.94) : seg(skin, 0.04, 0.026, S.fore); if (o.sleeves === 'none') { up.p.length = up.n.length = up.c.length = 0; up.lathe(skin, seg(skin, 0.05, 0.04, S.upper) && [[0, S.upper], [0.036, S.upper], [0.05, 0], [0, -0.03]]); }
      const shoe = new Lump(); shoe.pill(o.shoes, 0.04, 0.13, [0, -0.045, 0.055], [1.571, 0, 0], [0.98, 1, 0.9]); shoe.box(shade(o.shoes, 0.6), 0.082, 0.018, 0.235, [0, -0.076, 0.052]); shoe.pill(pants, 0.048, 0.03, [0, 0.0, 0]);
      const hand = handOf(o, h); this.limb[h] = { upper: add(up.mesh()), fore: add(fo.mesh()), hand, thigh: add(seg(pants, 0.081 * w, 0.058, S.thigh).mesh()), shin: add(seg(pants, 0.058, 0.045, S.shin).mesh()), shoe: add(shoe.mesh()) }; add(hand.g);
    }
    for (const n of ['trunk', 'head']) this[n].scale.setScalar(k); for (const l of Object.values(this.limb)) for (const n of ['upper', 'fore', 'thigh', 'shin', 'shoe']) l[n].scale.setScalar(k); for (const l of Object.values(this.limb)) l.hand.g.scale.setScalar(k * 1.02);
    this.h = {}; this.f = {}; this.gazeQ = Q(); this.stand(); this.rest(); this.done();
  }
  stand({ sit = 0, hips = [0, 0, 0], lean = 0, side = 0, twist = 0, sway = 0 } = {}) {
    const S = this.S, y = sit ? sit + 0.1 * this.k : S.hips - 0.02, q = this.q = Q().setFromEuler(new THREE.Euler(lean, twist, side, 'YXZ')); this.sit = sit; this.hip = V(hips[0] + sway, y + hips[1], hips[2]); this.qh = Q().setFromEuler(new THREE.Euler(lean * 0.35, twist * 0.4, side * 0.4, 'YXZ'));
    this.at = (x, Y0, z) => V(x, Y0, z).multiplyScalar(this.k).applyQuaternion(q).add(this.hip); this.neck = this.at(0, 0.53, 0.005); this.aim = null; this.nod = 0; return this;
  }
  /** Arms at the sides, feet on the floor: what nobody asks for stays like this. */
  rest() { for (const h of ['L', 'R']) { const s = h === 'R' ? -1 : 1; this.h[h] = this.sit ? { at: this.at(s * 0.13, 0.06, 0.32), palm: V(0, -1, 0), along: V(0, 0, 1), out: V(s, -0.3, -0.3) } : { at: this.at(s * 0.27, -0.09, 0.03), palm: V(-s, 0, 0), along: V(0, -1, 0.1), out: V(s * 0.4, 0, -1) }; this.f[h] = this.sit ? { at: V(s * 0.14 * this.k + this.hip.x, 0, this.hip.z + 0.42 * this.k), toe: 0, out: V(s * 0.25, 0, 1) } : { at: V(s * 0.11 * this.k + this.hip.x * 0.4, 0, this.hip.z * 0.4), toe: 0, out: V(s * 0.2, 0, 1) }; } return this; }
  look(p, nod = 0) { this.aim = p ? vec(p).clone() : null; this.nod = nod; return this; }
  // the player's right hand is on the -x side when the figure faces +z
  reach(h, at, { palm = [0, -1, 0], along = [0, 0, 1], out } = {}) { const s = h === 'R' ? -1 : 1; this.h[h] = { at: vec(at), palm: vec(palm), along: vec(along), out: out ? vec(out) : V(s * 0.8, -0.8, -0.35) }; return this; }
  fingers(h, bend, thumb = 0.3, spread = 0) { const { F } = this.limb[h].hand; for (let i = 0; i < 4; i++) { const b = Array.isArray(bend) ? bend[i] : bend; F[i].p.rotation.x = 1.25 * b; F[i].q.rotation.x = 1.55 * b; F[i].p.rotation.y = F[i].yaw * (1 + 3 * spread); } F[4].p.rotation.x = 0.15 + 0.5 * thumb; F[4].p.rotation.y = F[4].yaw * (1 - 0.7 * thumb); F[4].q.rotation.x = 0.7 * thumb; return this; }
  step(h, at, { toe = 0, out } = {}) { const s = h === 'R' ? -1 : 1; this.f[h] = { at: vec(at), toe, out: out ? vec(out) : V(s * 0.2, 0, 1) }; return this; }
  done() {
    const { S, k } = this, put = (m, a, b, side) => { m.position.copy(a); const d = b.clone().sub(a).normalize(); m.quaternion.setFromUnitVectors(Y, d); if (side) { const x = side.clone().addScaledVector(d, -side.dot(d)).normalize(), z = x.clone().cross(d); m.quaternion.setFromRotationMatrix(M4().makeBasis(x, d, z)); } };
    const bend = (a, b, l1, l2, out) => { const d = b.clone().sub(a); let l = d.length(); const max = (l1 + l2) * 0.998; if (l > max) { b = a.clone().addScaledVector(d, max / l); l = max; } l = Math.max(l, Math.abs(l1 - l2) + 0.01); d.normalize(); const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)), o = out.clone().addScaledVector(d, -out.dot(d)); if (o.lengthSq() < 1e-6) o.set(0, 0, -1); o.normalize(); return [a.clone().addScaledVector(d, x).addScaledVector(o, r), b]; };
    this.trunk.position.copy(this.hip); this.trunk.quaternion.copy(this.q); this.head.position.copy(this.neck);
    { const q = this.q.clone(); if (this.aim) { const d = this.aim.clone().sub(this.neck).applyQuaternion(this.q.clone().invert()); const yaw = Math.max(-1.15, Math.min(1.15, Math.atan2(d.x, d.z))), pitch = Math.max(-0.75, Math.min(0.6, -Math.atan2(d.y - 0.12, Math.hypot(d.x, d.z)))); q.multiply(Q().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))); } this.gazeQ.slerp(q, this.ease ?? 1); this.head.quaternion.copy(this.gazeQ).multiply(Q().setFromAxisAngle(V(1, 0, 0), this.nod)); }
    for (const h of ['L', 'R']) {
      const s = h === 'R' ? -1 : 1, l = this.limb[h], { at, palm, along, out } = this.h[h], z = along.clone().normalize(), y = palm.clone().negate(); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 1e-6) y.set(0, 1, 0); y.normalize(); const x = y.clone().cross(z), wrist = at.clone().addScaledVector(z, -S.palm * 1.15), sh = this.at(s * SIZE.shoulder, 0.432, 0), [el, w] = bend(sh, wrist, S.upper, S.fore, out);
      put(l.upper, sh, el); put(l.fore, el, w); l.hand.g.quaternion.setFromRotationMatrix(M4().makeBasis(x, y, z)); l.hand.g.position.copy(at).add(w.clone().sub(wrist)); l.elbow = el; l.miss = w.distanceTo(wrist);
      const f = this.f[h], hp = V(s * 0.088, -0.05, 0).multiplyScalar(k).applyQuaternion(this.qh).add(this.hip), toe = f.out.clone().setY(0).normalize(), lift = Math.sin(f.toe) * 0.1 * k, an = f.at.clone().add(V(0, S.ankle + lift, 0)), [kn, a2] = bend(hp, an, S.thigh, S.shin, toe.clone().multiplyScalar(1).add(V(s * 0.12, 0.15, 0)));
      put(l.thigh, hp, kn); put(l.shin, kn, a2); l.shoe.position.copy(a2); l.shoe.quaternion.setFromRotationMatrix(M4().makeBasis(Y.clone().cross(toe), Y, toe)).multiply(Q().setFromAxisAngle(V(1, 0, 0), f.toe * 0.55)); l.knee = kn;
    }
    return this;
  }
  /** The top of the head, for a bubble over it (body space). */
  get crown() { return this.neck.clone().add(V(0, 0.42 * this.k, 0)); }
}
