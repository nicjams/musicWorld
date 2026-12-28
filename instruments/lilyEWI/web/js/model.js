// The EWI 5000 as a 3D model, drawn after the manual's drawings and photographs. Built in millimeters in the frame of
// ewi.js; ewi3d() returns a group in meters with handles for everything that lights up or turns.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLIDE_X, GROUND_X, KEYS, ROLLERS, ROLLER_X, gapY } from './ewi.js';

export const FINISHES = {
  black: { label: 'Black', shell: 0x1d1e22, panel: 0x101114, print: '#d9dade', mark: '#e0362f', trim: 0x0c0d0f },
  white: { label: 'White', shell: 0xe6e6e2, panel: 0xd6d7d4, print: '#3a3b40', mark: '#d02a24', trim: 0x191a1d },
};
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, r = 0.8) => {
  const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(w / 2, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, h / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
  const e = Math.min(0.5, d / 3); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * e, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -d / 2 + e);
};

/** Skin over cross-sections: rings of [x, y, z], all of the same length; closed at both ends. */
function loft(rings, crease = 0.6) {
  const n = rings[0].length, pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const a = rings[i][k], b = rings[i][(k + 1) % n], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % n]; tri(a, b, c); tri(b, d, c); }
  for (const [r, flip] of [[rings[0], 1], [rings[rings.length - 1], 0]]) {
    const mid = [0, 1, 2].map((j) => r.reduce((s, p) => s + p[j], 0) / n);
    for (let k = 0; k < n; k++) { const a = r[k], b = r[(k + 1) % n]; if (flip) tri(b, a, mid); else tri(a, b, mid); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return toCreasedNormals(g, crease);
}

// ---------------------------------------------------------------- body
// along the body: [y, front z, back z, half width, front face half, front bevel depth]
const BODY = [
  [0.0, -0.6, -10, 20.6, 18, 2.4], [1.2, 0, -11.6, 21.5, 18.6, 2.6], [42, 0, -43, 21.5, 18.6, 2.6], [500, 0, -43, 21.5, 18.6, 2.6], [508, -0.5, -43, 21.5, 18.4, 3],
  [521, -2.7, -44, 21.5, 17.6, 5], [531, -4.4, -57, 21.5, 17, 6.5], [545, -6.8, -62, 21.5, 16.4, 8], [575, -11.8, -58, 21.3, 15.4, 9.5], [604.6, -16.7, -54, 20.9, 14.7, 10.5],
  [605, -17.3, -53.4, 20.3, 14.2, 10.4], [606.2, -17.3, -53.3, 20.3, 14.2, 10.4], [606.6, -16.9, -53.8, 20.9, 14.7, 10.4], [654.5, -24.7, -48.2, 17.4, 13.4, 7], [656, -25.8, -47.4, 16.4, 12.6, 6.6],
];
const lerpRow = (y) => { let i = 0; while (i + 2 < BODY.length && BODY[i + 1][0] < y) i++; const a = BODY[i], b = BODY[i + 1], k = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return a.map((x, j) => x + (b[j] - x) * k); };
export const frontZ = (y) => lerpRow(y)[1];
export const backZ = (y) => lerpRow(y)[2];
/** An eight-sided section with slightly rounded corners, counterclockwise seen from the top. */
function section([y, zf, zb, w, wf, bevel]) {
  const wb = w - 3.2, bb = Math.min(4, (zf - zb) * 0.2), c = [[wf, zf], [w, zf - bevel], [w, zb + bb], [wb, zb], [-wb, zb], [-w, zb + bb], [-w, zf - bevel], [-wf, zf]], out = [];
  c.forEach((p, i) => {
    const a = c[(i + 7) % 8], b = c[(i + 1) % 8], cut = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(0.45, 1.3 / l); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const s = cut(a), e = cut(b);
    for (let k = 0; k <= 3; k++) { const t = k / 3, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], y, u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); }
  });
  return out;
}

// ---------------------------------------------------------------- lettering
function label(text, { w, h, color = '#fff', font = '900 100px "Helvetica Neue", Arial, sans-serif', stretch = 1, sub = '', lines = null }) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 24); c.height = Math.round(h * 24);
  const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = color; x.textBaseline = 'middle'; x.textAlign = 'center';
  if (lines) lines(x, c.width, c.height);
  else {
    x.font = font; const m = x.measureText(text), k = Math.min(c.width * 0.96 / (m.width * stretch), c.height * (sub ? 0.82 : 1) / 74);
    x.save(); x.translate(c.width / 2, c.height * (sub ? 0.38 : 0.52)); x.scale(k * stretch, k); x.fillText(text, 0, 0); x.restore();
    if (sub) { x.font = '700 40px "Helvetica Neue", Arial, sans-serif'; const q = c.width * 0.94 / x.measureText(sub).width; x.save(); x.translate(c.width / 2, c.height * 0.88); x.scale(q, q); x.fillText(sub, 0, 0); x.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- keys
/** A flat metal tab along points [x, y, z of its top], rounded at the ends. */
function tab(path, half, thick = 1.6) {
  const n = path.length, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = len[n - 1] + 2 * half, rings = [];
  const at = (d) => { d = Math.max(0, Math.min(len[n - 1], d)); let i = 0; while (i + 2 < n && len[i + 1] < d) i++; const k = (d - len[i]) / (len[i + 1] - len[i] || 1), a = path[i], b = path[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { p: a.map((x, j) => x + (b[j] - x) * k), d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; };
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const e = i / N, s = (e < 0.2 ? half * (1 - Math.cos(e / 0.2 * Math.PI / 2)) : e > 0.8 ? total - half * (1 - Math.cos((1 - e) / 0.2 * Math.PI / 2)) : half + (total - 2 * half) * (e - 0.2) / 0.6);
    const near = Math.min(s, total - s), w = near >= half ? half : Math.sqrt(Math.max(0.0004, half * half - (half - near) ** 2)), q = at(s - half), over = s < half ? s - half : s > total - half ? s - total + half : 0;
    const cx = q.p[0] + q.d[0] * over, cy = q.p[1] + q.d[1] * over, z = q.p[2], nx = -q.d[1], ny = q.d[0], r = Math.min(0.5, w * 0.5);
    rings.push([[w, -thick], [w, -r], [w - r * 0.3, -r * 0.3], [w - r, 0], [r - w, 0], [r * 0.3 - w, -r * 0.3], [-w, -r], [-w, -thick]].map(([u, v]) => [cx + nx * u, cy + ny * u, z + v]));
  }
  return loft(rings, 0.7);
}
const screw = (r = 2) => new THREE.LatheGeometry([[0, 0.5], [r * 0.7, 0.45], [r, 0], [r, -1]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2);
function keyGeometry(k) {
  if (k.kind === 'round') return new THREE.LatheGeometry([[0, 2.3], [2.1, 2.3], [2.5, 3.1], [3.3, 3.4], [6.6, 3.1], [7.6, 2.5], [8, 1.4], [8, -0.5]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateX(Math.PI / 2).translate(k.at[0], k.at[1], 0);
  if (k.kind === 'bis') return tab(Array.from({ length: 13 }, (_, i) => { const u = (i - 6) / 6; return [u * 8.4, k.at[1] - 1.4 + 3.1 * u * u, k.top]; }), 1.7, 2.4);
  const { a, b, top } = k;
  if (k.k < 11) return tab([[...a, top], [...b, top]], 2.9, top + 0.3);
  const on = (u, z) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z];     // the three lowest: a foot with a screw, then a raised touch
  return tab([on(0, 2.6), on(0.3, 2.6), on(0.42, top), on(1, top)], 3.1, 1.6);
}
/** The outline of a key on the front, a little outside it: for the glow and the hint of what comes next. */
function halo(k, grow) {
  const s = new THREE.Shape(), hole = new THREE.Path();
  const ring = (path, r) => {
    if (k.kind === 'round') { path.absarc(0, 0, 8 + r, 0, Math.PI * 2); return; }
    const [a, b, h] = k.kind === 'bis' ? [[-8, 0], [8, 0], 2] : [[k.a[0] - k.b[0], k.a[1] - k.b[1]].map((x) => x / 2), [k.b[0] - k.a[0], k.b[1] - k.a[1]].map((x) => x / 2), 3], t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    path.absarc(b[0], b[1], h + r, t - Math.PI / 2, t + Math.PI / 2); path.absarc(a[0], a[1], h + r, t + Math.PI / 2, t + Math.PI * 1.5); path.closePath();
  };
  ring(s, grow); ring(hole, 0.3); s.holes.push(hole);
  return new THREE.ShapeGeometry(s, 24);
}

// ---------------------------------------------------------------- the whole instrument
export function ewi3d() {
  const root = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(0.001); g.position.y = -0.335; root.add(g);
  const M = {
    shell: new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.3, bumpMap: grain(), bumpScale: 0.25 }),
    panel: new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3 }),
    trim: new THREE.MeshStandardMaterial({ roughness: 0.55 }), well: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.8 }),
    nickel: new THREE.MeshStandardMaterial({ color: 0xe6e1d6, metalness: 0.9, roughness: 0.27 }),
    knurl: new THREE.MeshStandardMaterial({ color: 0xe0dbd0, metalness: 0.9, roughness: 0.42, bumpMap: diamonds(), bumpScale: 1.4 }),
    cap: new THREE.MeshPhysicalMaterial({ color: 0xf1efe9, roughness: 0.42, transmission: 0, clearcoat: 0.25, emissive: 0xa9d8ff, emissiveIntensity: 0 }),
    button: new THREE.MeshStandardMaterial({ color: 0xd9d9d6, roughness: 0.5 }), smoke: new THREE.MeshPhysicalMaterial({ color: 0x55565c, roughness: 0.3 }),
    knob: new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.6 }),
  };
  const add = (geo, mat, x, y, z, rx = 0) => { const m = mesh(geo, mat, x, y, z); m.rotation.x = rx; g.add(m); return m; };
  const body = add(loft(BODY.map(section), 0.42), M.shell); boxUV(body.geometry, 60);

  // front: glossy strip with a round top, pocket of the three lowest keys, pocket of the hold and interval buttons
  const strip = new THREE.Shape(); strip.moveTo(-13, 117); strip.lineTo(13, 117); strip.lineTo(13, 459); strip.absarc(0, 459, 13, 0, Math.PI); strip.closePath();
  const front = add(new THREE.ExtrudeGeometry(strip, { depth: 0.35, bevelThickness: 0.2, bevelSize: 0.3, bevelSegments: 2, curveSegments: 24 }), M.panel, 0, 0, 0);
  add(box(28, 46, 1, 2.5), M.well, -7.2, 217, 0.25); add(box(4.2, 92, 14, 1.5), M.smoke, -20.2, 289, -8.6);
  for (const y of [299.6, 276]) add(box(6, 5.6, 7, 1), M.button, -23.6, y, -8.6);

  // keys
  const keys = KEYS.map((k) => {
    const mat = M.nickel.clone(), at = k.kind === 'bar' ? [(k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2] : k.at;
    add(keyGeometry(k), mat, 0, 0, 0.3);
    if (k.kind === 'round') add(new THREE.CircleGeometry(9, 40), M.well, k.at[0], k.at[1], 0.6);
    if (k.k >= 11) add(screw(1.8), M.nickel, k.a[0], k.a[1], 3.2);
    const flat = (grow, opacity) => { const m = new THREE.Mesh(halo(k, grow), new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, depthTest: false })); m.position.set(at[0], at[1] + (k.kind === 'bis' ? -0.4 : 0), k.top + 1); m.renderOrder = 5; m.visible = false; g.add(m); return m; };
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.set(at[0], at[1], 0.9);
    glow.scale.set(k.kind === 'bar' ? Math.abs(k.b[0] - k.a[0]) + 34 : 46, k.kind === 'bar' ? 30 : 46, 1); glow.visible = false; g.add(glow);
    return { k: k.k, mat, ring: flat(1.7, 0), hint: flat(1.1, 0), glow };
  });

  // back: rollers between their plates and guards
  add(box(26, 97, 3, 1), M.well, 1, 423, -42.6);
  const rollers = ROLLERS.map((y, i) => { const m = add(new THREE.CylinderGeometry(4.9, 4.9, 14, 36, 1).rotateZ(Math.PI / 2), i === 4 || i === 5 ? M.knurl : M.nickel, ROLLER_X, y, -41.6); add(new THREE.CylinderGeometry(3, 3, 18, 16).rotateZ(Math.PI / 2), M.trim, ROLLER_X, y, -41.2); return m; });
  const plate = (x, w) => { const mat = M.nickel.clone(); mat.roughness = 0.35; add(box(w + 3, 94, 4, 1), M.trim, x, 423, -43.6); add(box(w, 90, 1.6, 0.6), mat, x, 423, -45.6); return mat; };
  const ground = plate(GROUND_X, 4), glide = plate(GLIDE_X, 3.6);
  for (const [y, s] of [[480, 1], [366, -1]]) { add(guard(30, 19, 15), M.trim, 0, y, -43, 0).rotation.set(0, Math.PI, s < 0 ? Math.PI : 0); for (const x of [-8.5, 8.5]) add(screw(1.7), M.nickel, x, y - s * 3, -53.6, Math.PI); }
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshBasicMaterial({ map: soft(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gap.rotation.y = Math.PI; gap.position.set(ROLLER_X, gapY(0), -47.2); g.add(gap);

  // strap ring, thumb rest between the two bend plates
  add(box(15, 24, 5, 1.5), M.trim, 0, 346, -44.5);
  const ring = add(new THREE.TorusGeometry(5.6, 1.15, 12, 32, Math.PI * 1.25), M.nickel, 0, 352, -50); ring.rotation.set(0, Math.PI / 2, -Math.PI * 0.625);
  const bends = [[316, 1], [261, -1]].map(([y, s]) => { const mat = M.trim.clone(), m = add(guard(27, 21, 13), mat, -1, y, -43.4); m.rotation.set(0, Math.PI, s < 0 ? Math.PI : 0); add(screw(2.1), M.nickel, -1, y + s * 4, -53.5, Math.PI); return mat; });
  const rest = M.nickel.clone(); rest.roughness = 0.3; add(box(21, 19.6, 1.8, 0.8), rest, -2.5, 285.5, -44.4);

  // display, setup and transpose, the eight knobs on the hump, the lower buttons and sockets, battery cover
  add(box(27, 37, 1.6, 1), M.well, 0, 505, -43.4);
  const screen = display(); screen.mesh.position.set(0, 512, -44.35); screen.mesh.rotation.y = Math.PI; g.add(screen.mesh);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff4a34 });
  for (const x of [-6.4, 6.4]) { oval(x, 495.5, -44.2); add(new THREE.BoxGeometry(3, 1, 0.4), lamp, x, 500, -44.3); }
  function oval(x, y, z) { const m = add(new THREE.SphereGeometry(1, 24, 12), M.button, x, y, z); m.scale.set(3.9, 2, 1); }
  const slope = Math.atan2(backZ(575) - backZ(545), 30), words = [['BREATH', 'FILTER'], ['SEMI', 'BITE'], ['REVERB', 'FINE'], ['LFO', 'CHORUS']];
  const deck = new THREE.Group(); deck.position.set(0, 560, backZ(560) - 0.4); deck.rotation.x = slope; g.add(deck);
  deck.add(mesh(box(29, 57, 1.4, 3), M.trim, 0, -0.5, 0.2));
  words.forEach((row, i) => row.forEach((name, j) => {
    const x = j ? 6.3 : -6.3, y = 18 - i * 13.1, knob = mesh(new THREE.LatheGeometry([[0, 4], [2.9, 4], [3.3, 3.6], [3.6, 0]].reverse().map(([a, b]) => new THREE.Vector2(a, b)), 28).rotateX(-Math.PI / 2), M.knob, x, y, -0.5); deck.add(knob);
    const tick = mesh(new THREE.BoxGeometry(0.6, 2.4, 0.3), M.button, x + (j ? -1.1 : 1.1), y + 0.6, -4.6); tick.rotation.z = j ? 1.2 : -1.2; deck.add(tick);
    const t = label(name, { w: 9, h: 2.2, color: '#c9cace', font: '700 100px "Helvetica Neue", Arial' }); t.position.set(x, y - 5.4, -0.62); t.rotation.y = Math.PI; deck.add(t);
  }));
  add(box(29, 58, 1.6, 1.5), M.trim, 0, 210, -43.2);
  for (const y of [232, 219]) for (const x of [-6.6, 6.6]) oval(x, y, -44.2);
  add(new THREE.CylinderGeometry(4.6, 4.6, 1.6, 32).rotateX(Math.PI / 2), M.button, -8.6, 203, -44.3); add(box(3.2, 5.4, 1.4, 0.4), M.button, 8.6, 203.5, -44.4);
  const socket = (y, r, hole) => { add(new THREE.CylinderGeometry(r, r, 1.4, 40).rotateX(Math.PI / 2), M.trim, 0, y, -44.2); add(new THREE.CylinderGeometry(hole, hole, 1.5, 32).rotateX(Math.PI / 2), M.well, 0, y, -44.3); };
  socket(181, 9.5, 7.4); socket(164.5, 4.6, 2.4); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) add(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateX(Math.PI / 2), M.nickel, 5 * Math.sin(a * 1.75), 181 + 5 * Math.cos(a * 1.75) - 1, -45.1);
  add(box(27, 80, 1.6, 1.5), M.trim, 0, 115, -43.3); for (const [x, y] of [[-10, 82], [10, 82], [-11, 188], [11, 188], [-10.5, 242], [10.5, 242]]) add(screw(1.4), M.nickel, x, y, -44, Math.PI);

  // mouthpiece: a soft white cap, flat, cut aslant at the tip
  const cap = [], lean = -0.17; for (let i = 0; i <= 14; i++) {
    const u = i / 14, s = 26 * u, round = u > 0.8 ? Math.sqrt(1 - ((u - 0.8) / 0.2) ** 2 * 0.82) : 1, w = 9.2 * round * (1 - 0.06 * u), d = 6.6 * round * (1 - 0.18 * u);
    cap.push(Array.from({ length: 40 }, (_, k) => { const a = k / 40 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = 0.55, x = w * Math.sign(c) * Math.abs(c) ** e, z = d * Math.sign(q) * Math.abs(q) ** e; return [x, 651 + s - Math.max(0, u - 0.6) * z * 0.55, -36.5 + lean * s - z]; }));
  }
  const mouth = add(loft(cap, 1.1), M.cap), air = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xa9d8ff })); air.position.set(0, 668, -38); g.add(air);

  // lettering
  const prints = [], print = (text, o, x, y, z, turn) => { prints.push((f) => { const m = label(text, { ...o, color: f[o.ink || 'print'] }); m.position.set(x, y, z); turn(m); return m; }); };
  const big = '900 100px "Eurostile Extended", "Helvetica Neue", Arial, sans-serif', slant = Math.atan2(16.7 - 6.8, 604.6 - 545);
  print('EWI', { w: 15, h: 5.4, font: big, stretch: 1.25 }, 0, 22, 0.12, () => {});
  print('AKAI', { w: 21, h: 9, ink: 'mark', font: big, stretch: 1.2, sub: 'PROFESSIONAL' }, 0, 590, frontZ(590) + 0.12, (m) => { m.rotation.x = -slant; });
  for (const s of [-1, 1]) {
    print('EWI5000', { w: 82, h: 15.5, font: big, stretch: 1.3, sub: 'WIRELESS ELECTRONIC WIND INSTRUMENT' }, s * 21.62, 413, -18, (m) => { m.rotation.set(0, s * Math.PI / 2, 0); m.rotateZ(s * Math.PI / 2); });
    print('AKAI', { w: 54, h: 17, ink: 'mark', font: big, stretch: 1.25, sub: 'PROFESSIONAL' }, s * 21.62, 90, -19, (m) => { m.rotation.set(0, s * Math.PI / 2, 0); m.rotateZ(s * Math.PI / 2); });
  }
  // light leaking along the strip as the air goes through
  const leak = new THREE.Shape(); leak.moveTo(-13.6, 117); leak.lineTo(-13.6, 459); leak.absarc(0, 459, 13.6, Math.PI, 0, true); leak.lineTo(13.6, 117); leak.lineTo(13.1, 117); leak.lineTo(13.1, 459); leak.absarc(0, 459, 13.1, 0, Math.PI); leak.lineTo(-13.1, 117); leak.closePath();
  const seam = new THREE.Mesh(new THREE.ShapeGeometry(leak, 32), new THREE.MeshBasicMaterial({ color: 0xa9d8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); seam.position.z = 0.62; g.add(seam);

  let printed = [];
  const finish = (name) => {
    const f = FINISHES[name] || FINISHES.black; M.shell.color.set(f.shell); M.panel.color.set(f.panel); M.trim.color.set(f.trim); bends.forEach((b) => b.color.set(f.trim));
    for (const m of printed) { g.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } printed = prints.map((p) => p(f)); printed.forEach((m) => g.add(m));
  };
  return { root, keys, rollers, gap, ground, glide, bends, rest, cap: M.cap, mouth, air, seam, lamp, show: screen.show, finish, front };
}

/** A guard or bend plate: a block with one steep and one sloping side; the slope is toward -y. */
function guard(w, h, d) {
  const s = new THREE.Shape(); s.moveTo(h / 2, 0); s.lineTo(h / 2 - 2.5, d - 2); s.quadraticCurveTo(h / 2 - 3, d, h / 2 - 5, d); s.lineTo(-h / 2 + 7, d); s.quadraticCurveTo(-h / 2 + 5, d, -h / 2 + 4, d - 1.6); s.lineTo(-h / 2, 0); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: w - 1.6, bevelThickness: 0.8, bevelSize: 0.8, bevelOffset: -0.8, bevelSegments: 2 }).translate(0, 0, -w / 2 + 0.8).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
}

/** The red two-digit display. */
function display() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 176; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; let was = null;
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
  const L = { a: [8, 0, 44, 9], g: [8, 54, 44, 9], d: [8, 108, 44, 9], f: [0, 7, 9, 48], b: [51, 7, 9, 48], e: [0, 62, 9, 48], c: [51, 62, 9, 48] };
  const show = (s) => {
    if (s === was) return; was = s; x.fillStyle = '#0a0606'; x.fillRect(0, 0, 256, 176);
    [...s].forEach((ch, i) => { for (const [k, r] of Object.entries(L)) { const on = (SEG[ch] || '').includes(k); x.fillStyle = on ? '#ff3b2a' : '#1f0b09'; x.shadowColor = '#ff3b2a'; x.shadowBlur = on ? 10 : 0; x.fillRect(48 + i * 92 + r[0], 30 + r[1], r[2], r[3]); } }); x.shadowBlur = 0; t.needsUpdate = true;
  };
  show('01'); return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(20, 13.4), new THREE.MeshBasicMaterial({ map: t })), show };
}

// ---------------------------------------------------------------- textures
let softTex; function soft() {
  if (softTex) return softTex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(0.65, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (softTex = new THREE.CanvasTexture(c));
}
function repeat(c, u, v) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); t.anisotropy = 8; return t; }
function diamonds() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 32, 32); x.strokeStyle = '#000'; x.lineWidth = 7; for (const d of [-32, 0, 32]) { x.beginPath(); x.moveTo(d, 0); x.lineTo(d + 32, 32); x.moveTo(d + 32, 0); x.lineTo(d, 32); x.stroke(); } return repeat(c, 22, 10); }
function grain() { let s = 5; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; d.data[i] = d.data[i + 1] = d.data[i + 2] = 110 + (s % 90); d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return repeat(c, 1, 1); }
function boxUV(geo, size) { const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) uv.set([(Math.abs(n.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i)) / size, p.getY(i) / size], i * 2); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
