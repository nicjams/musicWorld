// The things in the room that are not electronic: the rug, stands, bench, lights, and the three (and one)
// keyboards themselves, drawn from rig.js. Everything here is built once.
import * as THREE from 'three';
import { BACK, BENCH, isBlack, KEY, keyX, lengthOf, LONG, RIG, RUG, SHORT } from './rig.js';

export const V = (...a) => new THREE.Vector3(...a);
const M4 = () => new THREE.Matrix4();
export const std = (o) => new THREE.MeshStandardMaterial(o);
export const MAT = {
  black: std({ color: 0x17181b, roughness: 0.62 }), body: std({ color: 0x1b1c20, roughness: 0.55 }), steel: std({ color: 0x33353b, roughness: 0.42, metalness: 0.6 }),
  silver: std({ color: 0xc3c6cc, roughness: 0.3, metalness: 0.8 }), alloy: std({ color: 0x9a9da3, roughness: 0.4, metalness: 0.7 }), rubber: std({ color: 0x101114, roughness: 0.85 }),
  red: std({ color: 0xa3121f, roughness: 0.38 }), leather: std({ color: 0x141416, roughness: 0.45 }), white: std({ color: 0xe9e8e4, roughness: 0.5 }),
  violet: std({ color: 0x6a45c8, roughness: 0.5 }),
};
export const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function canvasTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
export function tube(a, b, r, mat, square = false) {
  const d = b.clone().sub(a), l = d.length(), m = new THREE.Mesh(square ? new THREE.BoxGeometry(2 * r, l, 2 * r) : new THREE.CylinderGeometry(r, r, l, 16), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.multiplyScalar(1 / l)); m.castShadow = m.receiveShadow = true; return m;
}
/** A solid with the given side view (points [z, y]), running from x0 to x1. */
export function slab(side, x0, x1, mat, bevel = 0.003) {
  const s = new THREE.Shape(side.map(([z, y]) => new THREE.Vector2(-z, y))), g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, x1 - x0 - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 12 });
  g.rotateY(Math.PI / 2); g.translate(x0 + bevel, 0, 0);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- the rug
/** Ruggable's six-foot "Damali": three stacked diamonds with hooked corners, two crosses, eyes and a banded edge. */
export function damali(g, size, ground, ink) {
  const R = size / 2, rnd = rand(5), u = R / 100;          // the design is laid out in hundredths of the radius
  g.fillStyle = ground; g.fillRect(0, 0, size, size); g.save(); g.translate(R, R); g.fillStyle = g.strokeStyle = ink; g.lineCap = 'butt';
  const line = (w, ...p) => { g.lineWidth = w * u; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); g.stroke(); };
  const tri = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); g.closePath(); g.fill(); };
  const ring = (r, w) => { g.lineWidth = w * u; g.beginPath(); g.arc(0, 0, r * u, 0, 7); g.stroke(); };
  for (let row = 0; row < 5; row++) { const r = 98 - row * 1.55, n = 300; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; g.save(); g.rotate(a); g.fillRect(-0.62 * u, -r * u, 1.24 * u, 0.85 * u); g.restore(); } }
  ring(90.2, 1.0); ring(82, 0.8);
  for (let i = 0; i < 116; i++) { g.save(); g.rotate(i / 116 * 6.2832); tri([-1.7, -88.8], [1.7, -88.8], [0, -86.1]); tri([-1.7, -83.4], [1.7, -83.4], [0, -86.1]); g.restore(); }
  const hour = (x, y, s, lie = false) => { if (lie) { tri([x - s, y - s], [x - s, y + s], [x, y]); tri([x + s, y - s], [x + s, y + s], [x, y]); } else { tri([x - s, y - s], [x + s, y - s], [x, y]); tri([x - s, y + s], [x + s, y + s], [x, y]); } };
  const diamond = (cx, cy, a, b) => {
    line(0.9, [cx - a, cy], [cx, cy - b], [cx + a, cy], [cx, cy + b], [cx - a, cy], [cx, cy - b]);
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let i = 1; i < 6; i++) { const k = i / 6, x = cx + sx * a * k, y = cy + sy * b * (1 - k); line(0.75, [x, y], [x + sx * 7, y]); }
    for (const s of [-1, 1]) {                             // rams' horns at the sides
      const x = cx + s * a; tri([x - s * 8, cy - 6], [x - s * 8, cy + 6], [x, cy]);
      for (const q of [-1, 1]) line(1, [x, cy], [x + s * 6.5, cy + q * 4.6], [x + s * 5, cy + q * 7.4], [x + s * 1.6, cy + q * 6.6]);
    }
    hour(cx, cy - 4.4, 3); hour(cx, cy + 4.4, 3); hour(cx - 15, cy, 2.2); hour(cx + 15, cy, 2.2); tri([cx - 2, cy - 12], [cx + 2, cy - 12], [cx, cy - 15]); tri([cx - 2, cy + 12], [cx + 2, cy + 12], [cx, cy + 15]);
  };
  for (const y of [-52, 0, 52]) diamond(0, y, 31, 25.2);
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) line(0.95, [s * 5, 26 * q - 1.2 * q], [s * 9, 26 * q + 3 * q], [s * 12.5, 26 * q + 2 * q]);
    const x = s * 62; line(1.1, [x - 17, 0], [x + 17, 0]); line(1.1, [x, -13], [x, 13]);     // the crosses
    for (const k of [-13, -9, -5, 5, 9, 13]) line(1, [x + k, -3.4], [x + k, 3.4]);
    for (const [dx, dy] of [[-17.5, 0], [17.5, 0], [0, -13.5], [0, 13.5]]) tri([x + dx - 1.4, dy], [x + dx, dy - 1.4], [x + dx + 1.4, dy], [x + dx, dy + 1.4]);
    for (const q of [-1, 1]) { const X = s * 53, Y = q * 40; line(0.9, [X - 6, Y], [X, Y - 6], [X + 6, Y], [X, Y + 6], [X - 6, Y], [X, Y - 6]); hour(X, Y, 2.4, true); for (const [dx, dy] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) tri([X + dx - 2.1, Y + dy], [X + dx, Y + dy - 2.1], [X + dx + 2.1, Y + dy], [X + dx, Y + dy + 2.1]); }
  }
  g.restore();
  for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(60,50,60,.05)' : 'rgba(255,255,255,.09)'; g.fillRect(rnd() * size, rnd() * size, 2 + 9 * rnd(), 1.4); }   // the weave
}
export function rug() {
  const map = canvasTexture(2048, 2048, (g) => damali(g, 2048, '#e9e5e2', '#4b4650'));
  const m = new THREE.Mesh(new THREE.CylinderGeometry(RUG.r, RUG.r, 0.007, 128), [std({ color: 0xcfcac6, roughness: 1 }), std({ map, roughness: 1 }), MAT.rubber]);
  m.position.set(RUG.at[0], 0.0045, RUG.at[1]); m.rotation.y = Math.PI / 2; m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- keys
const whiteGeo = (() => {
  const w = KEY / 2 - 0.0005, r = 0.0011, s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, LONG - r); s.quadraticCurveTo(w, LONG, w - r, LONG); s.lineTo(-w + r, LONG); s.quadraticCurveTo(-w, LONG, -w, LONG - r); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0185, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0006, bevelOffset: -0.0006, bevelSegments: 2 });
  g.rotateX(Math.PI / 2); g.translate(0, -0.0009, 0); return g;                                       // top at y = 0, back edge at z = 0
})();
const blackGeo = (() => {
  const g = new THREE.BoxGeometry(0.0132, 0.026, SHORT, 1, 1, 1).translate(0, -0.001, SHORT / 2).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.74); if (p.getZ(i) > 0.05) p.setZ(i, p.getZ(i) - 0.0085); }
  g.computeVertexNormals(); return g;                                                                // top at y = 0.012
})();
const HINGE = 0.06, DIP = 0.0075;
const PALE = new THREE.Color(0xf2f1ec), DARK = new THREE.Color(0x141416);

/** The keys of one keyboard. press(k, amount, color) moves and lights one; only changed keys cost anything. */
export class Keybed {
  /** id: a name in RIG, or { lo, hi, keysAt }. look: { w, b } colors of the keys when they are not ivory and black. */
  constructor(id, look = {}) {
    this.id = id; const r = typeof id === 'string' ? RIG[id] : id; this.pale = look.w ? new THREE.Color(look.w) : PALE; this.dark = look.b ? new THREE.Color(look.b) : DARK; this.group = new THREE.Group(); this.at = new Map(); this.state = new Map();
    const list = { w: [], b: [] }; for (let k = r.lo; k <= r.hi; k++) list[isBlack(k) ? 'b' : 'w'].push(k);
    this.mesh = {};
    for (const c of ['w', 'b']) {
      const m = this.mesh[c] = new THREE.InstancedMesh(c === 'w' ? whiteGeo : blackGeo, std({ color: 0xffffff, roughness: c === 'w' ? 0.32 : 0.38 }), list[c].length);
      m.castShadow = c === 'b'; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m);
      list[c].forEach((k, i) => { this.at.set(k, { c, i, x: keyX(id, k) }); this.set(k, 0, null); });
    }
  }
  set(k, down, color, mix = 0.8) {
    const q = this.at.get(k); if (!q) return; const key = down.toFixed(3) + (color || ''); if (this.state.get(k) === key) return; this.state.set(k, key);
    const a = DIP * down / (LONG + HINGE), m = this.mesh[q.c];
    m.setMatrixAt(q.i, M4().makeTranslation(q.x, 0, -HINGE).multiply(M4().makeRotationX(a)).multiply(M4().makeTranslation(0, 0, HINGE)));
    const base = q.c === 'w' ? this.pale : this.dark, col = base.clone(); if (color) col.lerp(new THREE.Color(color), mix * Math.min(1, down * 1.4)); m.setColorAt(q.i, col);
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the instruments
/** The sloping front of an instrument: the picture of its real panel, with the knobs, buttons and sliders raised. */
export class Face {
  constructor(group, x0, x1, [z0, y0], [z1, y1]) {
    const w = this.w = x1 - x0, d = this.d = Math.hypot(z1 - z0, y1 - y0);
    this.frame = M4().makeBasis(V(1, 0, 0), V(0, z0 - z1, y1 - y0).normalize(), V(0, y0 - y1, z0 - z1).normalize()).setPosition(x0, y1, z1);   // origin at the back left; x right, z toward the player
    this.material = std({ color: 0x222327, roughness: 0.72 }); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(w / 2, 0.0006, d / 2), this.material); this.raised = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    for (const m of [this.mesh, this.raised]) { m.applyMatrix4(this.frame); m.receiveShadow = true; group.add(m); } this.raised.castShadow = true;
  }
  /** Raise the controls of a drawn panel; each keeps its own part of the picture on its top. */
  raise(panel) {
    const pos = [], uv = [], put = (pts) => { for (const [x, y, z] of pts) { pos.push(x * this.w, y, z * this.d); uv.push(x, 1 - z); } };
    const prism = (ring, h) => { const n = ring.length, c = ring.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]); for (let i = 0; i < n; i++) { const [a, b] = [ring[i], ring[(i + 1) % n]]; put([[a[0], h, a[1]], [c[0], h, c[1]], [b[0], h, b[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]], [a[0], h, a[1]], [b[0], 0, b[1]], [a[0], 0, a[1]]]); } };
    const mm = this.w / panel.w, box = (x, y, w, h, tall) => prism([[x - w / 2, y - h / 2], [x - w / 2, y + h / 2], [x + w / 2, y + h / 2], [x + w / 2, y - h / 2]].map(([p, q]) => [p / panel.w, q / panel.h]), tall);
    for (const c of panel.items) {
      if (c.kind === 'knob') prism(Array.from({ length: 18 }, (_, i) => { const t = -i / 18 * 2 * Math.PI; return [(c.x + c.r * Math.cos(t)) / panel.w, (c.y + c.r * Math.sin(t)) / panel.h]; }), Math.min(0.016, c.r * mm * 1.5));
      else if (c.kind === 'button' && !(c.svg || '').includes('fill="transparent"')) box(c.x, c.y, c.w, c.h, 0.0022);
      else if (c.kind === 'slider') { const s = c.b.spec, k = (+c.b.get() - s.min) / (s.max - s.min || 1); box(c.x, c.y0 + (c.y1 - c.y0) * k, c.o.w || 12, c.o.h || 16, 0.008); }
    }
    const g = this.raised.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); g.computeBoundingSphere();
  }
}
export const word = (g, t, x, y, px, color = '#e8e8ea', font = '700', align = 'left') => { g.fillStyle = color; g.font = `${font} ${px}px "Atkinson Hyperlegible", Helvetica, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
export const grain = (c0, c1) => canvasTexture(256, 1024, (g, w, h) => { const r = rand(9); g.fillStyle = c0; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.6 ? c1 : 'rgba(255,225,170,.12)'; g.lineWidth = 0.6 + 2 * r(); const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14 * r(), h * 0.3, x - 14 * r(), h * 0.7, x + 6 * r(), h); g.stroke(); } });

/** A dark tray under the keys, with what is left and right of them. */
function tray(G, id, bottom, front, mat, x0, x1, lip = -0.011) {
  const half = lengthOf(id) * KEY / 2, c = RIG[id].keysAt;
  G.add(slab([[-0.02, bottom], [front, bottom], [front, lip], [LONG + 0.002, lip], [LONG + 0.002, -0.022], [-0.02, -0.022]], x0, x1, mat, 0.002));
  if (c - half - x0 > 0.004) G.add(slab([[-0.02, bottom], [front, bottom], [front, 0.001], [-0.02, 0.004]], x0, c - half - 0.0006, mat, 0.0015));
  if (x1 - c - half > 0.004) G.add(slab([[-0.02, bottom], [front, bottom], [front, 0.001], [-0.02, 0.004]], c + half + 0.0006, x1, mat, 0.0015));
}
function wheel(G, x, y, z, r = 0.026) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.011, 36).rotateZ(Math.PI / 2), MAT.rubber); m.position.set(x, y, z); m.castShadow = true; G.add(m, box(0.0112, 0.002, 0.005, MAT.alloy, x, y + r - 0.0006, z)); }

const BUILD = {
  modx(G) {
    const [w] = RIG.modx.size, a = -w / 2, b = w / 2, body = MAT.body;
    tray(G, 'modx', -0.082, LONG + 0.022, body, a, b);
    G.add(slab([[-0.002, -0.082], [-0.002, 0.018], [-0.226, 0.043], [-0.230, 0.036], [-0.230, -0.060], [-0.20, -0.082]], a, b, body, 0.003));
    G.userData.face = new Face(G, a + 0.004, b - 0.004, [-0.006, 0.0186], [-0.222, 0.0427]); wheel(G, a + 0.043, 0.020, -0.135); wheel(G, a + 0.068, 0.020, -0.135);
  },
  moog(G) {
    const [w] = RIG.moog.size, a = -w / 2 + 0.018, b = w / 2 - 0.018, wood = std({ map: grain('#c07a35', 'rgba(90,42,10,.22)'), roughness: 0.5 });
    const side = [[LONG + 0.016, -0.048], [LONG + 0.018, -0.012], [LONG + 0.008, 0.007], [0.022, 0.017], [-0.02, 0.040], [-0.165, 0.128], [-0.186, 0.127], [-0.212, 0.098], [-0.215, -0.048]];
    G.add(slab(side, a - 0.018, a, wood, 0.003), slab(side, b, b + 0.018, wood, 0.003));
    tray(G, 'moog', -0.043, LONG + 0.010, MAT.black, a, b);
    G.add(slab([[-0.002, -0.043], [-0.002, 0.010], [-0.012, 0.022], [-0.162, 0.113], [-0.185, 0.113], [-0.205, 0.09], [-0.205, -0.043]], a, b, MAT.black, 0.002));
    G.userData.face = new Face(G, a + 0.002, b - 0.002, [-0.013, 0.0238], [-0.161, 0.1136]); wheel(G, a + 0.038, -0.010, 0.066, 0.027); wheel(G, a + 0.078, -0.010, 0.066, 0.027);
  },
  nord(G) {
    const [w] = RIG.nord.size, a = -w / 2 + 0.026, b = w / 2 - 0.026, side = [[LONG + 0.003, -0.058], [LONG + 0.003, 0.006], [LONG - 0.012, 0.012], [-0.004, 0.018], [-0.146, 0.034], [-0.152, 0.028], [-0.152, -0.058]];
    G.add(slab(side, a - 0.026, a - 0.0005, MAT.red, 0.004), slab(side, b + 0.0005, b + 0.026, MAT.red, 0.004));
    G.add(slab([[-0.02, -0.058], [LONG - 0.001, -0.058], [LONG - 0.001, -0.022], [-0.02, -0.022]], a, b, MAT.black, 0.001), slab([[-0.002, -0.058], [-0.002, 0.0155], [-0.144, 0.032], [-0.150, 0.026], [-0.150, -0.058]], a - 0.01, b + 0.01, MAT.red, 0.002));
    G.userData.face = new Face(G, a, b, [-0.006, 0.0168], [-0.142, 0.0325]);
  },
  virus(G) {
    const [w] = RIG.virus.size, a = -w / 2 + 0.012, b = w / 2 - 0.012, wood = std({ map: grain('#a8642c', 'rgba(70,32,8,.25)'), roughness: 0.5 }), pale = MAT.white;
    const side = [[LONG + 0.012, -0.05], [LONG + 0.012, 0.008], [-0.18, 0.05], [-0.184, -0.05]]; G.add(slab(side, a - 0.012, a, wood, 0.002), slab(side, b, b + 0.012, wood, 0.002));
    tray(G, 'virus', -0.048, LONG + 0.010, pale, a, b); G.add(slab([[-0.002, -0.048], [-0.002, 0.016], [-0.178, 0.045], [-0.182, 0.038], [-0.182, -0.048]], a, b, pale, 0.002));
    G.userData.face = new Face(G, a + 0.002, b - 0.002, [-0.005, 0.0176], [-0.174, 0.0456]); wheel(G, a + 0.020, -0.012, 0.06, 0.022);
  },
};

/** A keyboard at its place in the room. frame: its position and direction, y = 0 on top of the white keys. */
export function instrument(id) {
  const r = RIG[id], G = new THREE.Group(); G.rotation.order = 'YXZ'; G.position.set(...r.at); G.rotation.y = r.turn * Math.PI / 180; G.rotation.x = r.tilt * Math.PI / 180;
  const keys = new Keybed(id); BUILD[id](G); G.add(keys.group); G.updateMatrixWorld(true);
  G.traverse((o) => { if (o.isMesh) o.userData.inst = id; });
  return { id, group: G, face: G.userData.face, manuals: [{ keys, at: G, add: 0 }] };
}

// ---------------------------------------------------------------- stands and bench
export function furniture() {
  const G = new THREE.Group(), s = MAT.steel, y = RIG.modx.at[1] - 0.085, leg = (x, z0, z1, top, mat = s) => { G.add(box(0.045, 0.028, z1 - z0, mat, x, 0.022, (z0 + z1) / 2), tube(V(x, 0.03, z1 - 0.10), V(x, top, z0 + 0.12), 0.02, mat, true), box(0.05, 0.03, 0.34, mat, x, top, (z0 + z1) / 2 - 0.03)); for (const z of [z0, z1]) G.add(box(0.05, 0.034, 0.03, MAT.rubber, x, 0.022, z)); };
  for (const x of [-0.44, 0.44]) leg(x, -0.36, 0.26, y - 0.016); for (const q of [0.24, 0.60]) G.add(tube(V(-0.44, q, -0.05), V(0.44, q, -0.05), 0.017, s, true));
  // the second tier, for the Moog
  const m = RIG.moog, t = m.tilt * Math.PI / 180, at = (x, yy, z) => V(m.at[0] + x, m.at[1] + yy * Math.cos(t) - z * Math.sin(t), m.at[2] + z * Math.cos(t) + yy * Math.sin(t));
  for (const x of [-0.2, 0.2]) { G.add(tube(V(m.at[0] + x, y, -0.30), at(x, -0.055, -0.15), 0.014, s), tube(at(x, -0.057, -0.19), at(x, -0.057, LONG + 0.03), 0.011, s), tube(at(x, -0.057, LONG + 0.03), at(x, -0.02, LONG + 0.042), 0.011, MAT.rubber)); }
  G.add(tube(V(m.at[0] - 0.2, y + 0.03, -0.30), V(m.at[0] + 0.2, y + 0.03, -0.30), 0.012, s));
  // the Nord's own stand
  const n = RIG.nord, H = new THREE.Group(); H.position.set(n.at[0], 0, n.at[2]); H.rotation.y = n.turn * Math.PI / 180; const top = n.at[1] - 0.066;
  for (const x of [-0.29, 0.29]) { H.add(box(0.04, 0.026, 0.42, MAT.black, x, 0.02, 0), tube(V(x, 0.03, 0.12), V(x, top, -0.08), 0.018, MAT.black, true), box(0.045, 0.026, 0.26, MAT.black, x, top - 0.006, 0)); const cap = box(0.018, 0.018, 0.018, MAT.violet, x, 0.43, 0.02); H.add(cap); }
  H.add(tube(V(-0.29, 0.42, 0.012), V(0.29, 0.42, 0.012), 0.016, MAT.black, true)); H.traverse((o) => { if (o.isMesh) o.castShadow = true; }); G.add(H);
  // the Virus stands on a wooden shelf by the guitars
  const v = RIG.virus, S = new THREE.Group(); S.position.set(v.at[0], 0, v.at[2]); S.rotation.y = v.turn * Math.PI / 180; const pine = std({ color: 0xb98249, roughness: 0.6 });
  S.add(box(0.66, 0.02, 0.36, pine, 0, v.at[1] - 0.076, -0.02)); for (const x of [-0.27, 0.27]) S.add(tube(V(x, 0.02, 0.05), V(x, v.at[1] - 0.08, -0.05), 0.017, MAT.black, true), box(0.04, 0.025, 0.42, MAT.black, x, 0.02, 0)); S.add(tube(V(-0.27, 0.45, 0), V(0.27, 0.45, 0), 0.014, MAT.black, true)); G.add(S);
  // the bench
  const B = new THREE.Group(); B.position.set(BENCH[0], 0, BENCH[2]); const cushion = slab([[0.165, -0.03], [0.17, -0.005], [0.155, 0.024], [0, 0.031], [-0.155, 0.024], [-0.17, -0.005], [-0.165, -0.03]], -0.29, 0.29, MAT.leather, 0.012); cushion.position.y = BENCH[1] - 0.03; B.add(cushion);
  for (const x of [-0.11, 0.11]) for (const q of [-1, 1]) B.add(tube(V(x, 0.02, q * 0.17), V(x, BENCH[1] - 0.062, -q * 0.12), 0.013, MAT.black, true)); for (const z of [-0.17, 0.17]) B.add(tube(V(-0.20, 0.018, z), V(0.20, 0.018, z), 0.014, MAT.black, true)); G.add(B);
  // the sustain pedals
  for (const [x, z, a] of [[0.16, 0.10, 0], [0.62, 0.52, -Math.PI / 2]]) { const p = new THREE.Group(); p.position.set(x, 0.012, z); p.rotation.y = a; p.add(box(0.075, 0.02, 0.12, MAT.rubber, 0, 0.006, -0.05)); const plate = box(0.062, 0.006, 0.11, MAT.silver, 0, 0.028, 0.02); plate.rotation.x = 0.14; p.add(plate); G.add(p); }
  return G;
}
/** Soft boxes of light around the room, for metal and lacquer to reflect. */
export function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0a0e);
  const pane = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  pane(0, 6, 1, 6, 3, 0xfff0dc, 4.4); pane(-6, 3, -2, 2, 5, 0xffc890, 2.6); pane(6, 3, -2, 2, 5, 0xaec4ff, 2.6); pane(0, 2.5, 7, 7, 2, 0xffffff, 1.3); pane(0, 2, -7, 8, 1.4, 0xffd9b0, 1.5);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}
