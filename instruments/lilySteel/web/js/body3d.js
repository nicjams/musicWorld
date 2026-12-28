// The guitar itself in three.js: a Gibson Electraharp EH-630 after owners' photographs (README.md): a stepped maple cabinet
// with black covers over the changer (left) and the tuners (right), four tube legs, and four pedals fanning out from the
// foot of the near left leg, worked by cables. Everything is built here; no files are loaded.
import * as THREE from 'three';
import { shoe } from '../../../lilyShell/js/clothes.js';
import { BOARD, BRIDGE, FRETS, GAP_BRIDGE, GAP_NUT, L, NUT, xOf, zOf } from './steel.js';

export const FLOOR = -0.68;                    // the strings are this high above the floor for a seated player
export const FINISHES = {
  sunburst: { name: 'Sunburst maple', swatch: 'radial-gradient(#e29a3c 25%, #7a2f0d 62%, #120805)', base: '#dc9640', dark: '#8a4412', light: '#ffce7a', curl: 0.75, grain: 0.5, burst: 1 },
  natural: { name: 'Natural maple', swatch: '#e2b872', base: '#e0b36c', dark: '#a3682c', light: '#fadb9d', curl: 0.7, grain: 0.5 },
  walnut: { name: 'Walnut', swatch: '#5b3a26', base: '#6b4630', dark: '#241309', light: '#8f6242', curl: 0.3, grain: 1.2, burst: 0.4 },
  cherry: { name: 'Cherry', swatch: '#8f1d1a', base: '#9c2a1c', dark: '#3a0705', light: '#d05632', curl: 0.55, grain: 0.5, burst: 0.55 },
  ebony: { name: 'Black', swatch: '#141316', base: '#17161a', dark: '#0c0b0e', light: '#232128', curl: 0, grain: 0.1 },
};
/** A plank: long grain along u, pores, and the soft bands across it that make figured wood shimmer (curl). */
function plank({ base, dark, light, curl, grain }) {
  let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), W = 2048, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const streak = (color, n, wide, alpha) => { g.strokeStyle = color; for (let i = 0; i < n; i++) { const y = rnd() * H, a = 6 + rnd() * 16, p = rnd() * 6.3, q = rnd() * 6.3; g.globalAlpha = alpha * (0.3 + rnd()); g.lineWidth = wide * (0.3 + rnd()); for (const o of [-H, 0, H]) { g.beginPath(); for (let u = 0; u <= W; u += 32) g.lineTo(u, o + y + a * Math.sin(u / W * 6.283 + p) + a * 0.35 * Math.sin(u / W * 18.85 + q)); g.stroke(); } } };
  streak(dark, 26 * grain, 26, 0.10); streak(light, 22 * grain, 22, 0.10); streak(dark, 260 * grain, 1.6, 0.16);
  g.fillStyle = dark; for (let i = 0; i < 5200 * grain; i++) { g.globalAlpha = 0.10 + rnd() * 0.16; g.fillRect(rnd() * W, rnd() * H, 6 + rnd() * 26, 1); }
  if (curl) for (let u = -40, k = 0; u < W + 40; k++) {
    const d = 26 + rnd() * 34, f = g.createLinearGradient(u, 0, u + d, 0), lean = (rnd() - 0.5) * 60; f.addColorStop(0, 'transparent'); f.addColorStop(0.5, k % 2 ? light : dark); f.addColorStop(1, 'transparent');
    for (let y = 0; y < H; y += 128) { g.globalAlpha = curl * (0.1 + rnd() * 0.3); g.fillStyle = f; g.save(); g.transform(1, 0, lean / H, 1, 0, 0); g.fillRect(u, y, d, 128); g.restore(); }
    u += d * 0.72;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}
const TOP = -0.0135, HEAD = NUT - 0.195, TAIL = BRIDGE + 0.165, SHELF = -0.04, STEP = -0.074, LOW = -0.124;
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
const boardHalf = (x) => 3.5 * (GAP_NUT + (GAP_BRIDGE - GAP_NUT) * (x - NUT) / L) + 0.0038;
const metal = (color = 0xe8ebf0, rough = 0.14) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, envMapIntensity: 2 });
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const rod = (r, h, mat, x, y, z, axis = 'y', r2 = r, seg = 24) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); if (axis === 'x') g.rotateZ(-Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return m; };

/** The cabinet: one stepped cross-section (neck, shelf, base) carried along x, with rounded ends and a shallower middle. */
function bodyShape() {
  const R = 0.014, xs = [], pos = [], uv = [], col = [], index = [];
  for (let i = 0; i <= 8; i++) { const c = R * (1 - Math.sin(i / 8 * Math.PI / 2)); xs.push(HEAD + c, TAIL - c); }
  for (let i = 1; i < 120; i++) xs.push(lerp(HEAD + R, TAIL - R, i / 120)); xs.sort((a, b) => a - b);
  const ring = (x) => {
    const near = Math.min(x - HEAD, TAIL - x), cut = near < R ? R - Math.sqrt(Math.max(0, R * R - (R - near) ** 2)) : 0, r = 0.005, low = LOW + 0.013 * smooth(x, HEAD + 0.19, HEAD + 0.225) * (1 - smooth(x, TAIL - 0.225, TAIL - 0.19));
    const half = [], turn = (z, y, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + i / 4 * Math.PI / 2; half.push([z - cut + r * Math.cos(a), y + r * Math.sin(a)]); } };
    turn(0.12 - r, low + r, -Math.PI / 2); turn(0.12 - r, STEP - r, 0); half.push([0.1 - cut, STEP]); turn(0.1 - r, SHELF - r, 0);
    const n = boardHalf(x) + 0.006; half.push([n - cut * 0.4, SHELF], [n - cut * 0.4, TOP - 0.002], [n - 0.002 - cut * 0.4, TOP]);
    return [...half, ...half.slice().reverse().map(([z, y]) => [-z, y])];
  };
  const K = ring(0).length;
  xs.forEach((x, i) => {
    let v = 0, last = null; const edge = Math.min(x - HEAD, TAIL - x);
    ring(x).forEach((p) => { if (last) v += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; pos.push(x, p[1], p[0]); uv.push((x - HEAD) / 0.5, v / 0.25); const k = smooth(edge, 0.09, 0.27) * lerp(0.72, 1, smooth(p[1], LOW, LOW + 0.03)), j = k * k * (3 - 2 * k); col.push(lerp(0.012, 1, j), lerp(0.006, 1, j * j), lerp(0.004, 1, j ** 3)); });
    if (i) for (let k = 0; k < K; k++) { const a = (i - 1) * K + k, b = (i - 1) * K + (k + 1) % K; index.push(a, a + K, b, b, a + K, b + K); }
  });
  for (const [i, flip] of [[0, false], [xs.length - 1, true]]) { const o = pos.length / 3, x = xs[i]; ring(x).forEach((p) => { pos.push(x, p[1], p[0]); uv.push(0, 0); col.push(0.012, 0.006, 0.004); }); const h = K / 2; for (let k = 0; k + 1 < h; k++) { const a = o + k, b = o + k + 1, c = o + K - 1 - k, d = c - 1; index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** The black molded cover at an end: it slopes down to a slot for the strings. s = -1 left, 1 right. */
function cover(s, mat) {
  const x0 = s < 0 ? NUT - 0.03 : BRIDGE + 0.032, x1 = s < 0 ? HEAD + 0.004 : TAIL - 0.004, p = (k) => lerp(x0, x1, k) * s, y = 0.036, q = new THREE.Shape();
  q.moveTo(p(0), SHELF + 0.006); q.lineTo(p(0), -0.005); q.bezierCurveTo(p(0.16), 0.004, p(0.2), y, p(0.44), y); q.lineTo(p(0.8), y); q.quadraticCurveTo(p(0.985), y, p(1), -0.006); q.lineTo(p(1), SHELF + 0.006); q.closePath();
  const g = new THREE.ExtrudeGeometry(q, { depth: 0.142, bevelSize: 0.008, bevelThickness: 0.012, bevelOffset: -0.008, bevelSegments: 5, curveSegments: 20 }).translate(0, 0, -0.071); if (s < 0) g.rotateY(Math.PI);
  return new THREE.Mesh(g, mat);
}
// ---------------------------------------------------------------- the painted fretboard
const X0 = NUT + 0.002, X1 = xOf(FRETS) + 0.002;
function boardPicture() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 480; const g = c.getContext('2d'), X = (x) => (x - X0) / (X1 - X0) * c.width, H = c.height;
  g.fillStyle = '#0d0c0e'; g.fillRect(0, 0, c.width, H);
  const line = '#e9e2cf', pearl = (x, w) => { const p = g.createLinearGradient(x - w, 0, x + w, H); ['#f7f3ea', '#cfd9dd', '#fbf6ec', '#e3d3d8', '#f2f1ea'].forEach((q, i) => p.addColorStop(i / 4, q)); return p; };
  g.strokeStyle = line; g.lineWidth = 7; g.strokeRect(8, 8, c.width - 16, H - 16);
  for (let f = 1; f < FRETS; f++) { g.fillStyle = line; g.fillRect(X(xOf(f)) - 4, 8, f % 12 ? 7 : 11, H - 16); }
  const petal = (x, y, len, w, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -len * 0.3, w * 0.8, -len * 0.75, 0, -len); g.bezierCurveTo(-w * 0.8, -len * 0.75, -w, -len * 0.3, 0, 0); g.fill(); g.restore(); };
  for (const f of [3, 5, 7, 9, 12, 15, 17, 19, 21, 24]) {
    const x = (X(xOf(f)) + X(xOf(f - 1))) / 2, w = X(xOf(f)) - X(xOf(f - 1)), s = Math.min(1, w / 120);
    g.fillStyle = pearl(x, 60);
    if (f % 12) for (const a of [0, Math.PI]) petal(x, H / 2, 74 * Math.max(0.7, s), 26 * s, a);      // a pair of petals
    else for (let k = 0; k < 6; k++) petal(x, H / 2, 128 * Math.max(0.62, s), 34 * s, k * Math.PI / 3);   // a lily at the octaves
    if (!(f % 12)) { g.fillStyle = '#c99a3a'; g.beginPath(); g.arc(x, H / 2, 12 * s + 2, 0, 7); g.fill(); }
    g.fillStyle = '#e9e2cfcc'; g.font = `600 ${Math.round(40 * Math.max(0.7, s))}px "Atkinson Hyperlegible", system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f, x, H - 46);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function plate(x0, x1, half, y0, y1, material, side) {      // a flat slab whose width follows the strings
  const pos = [], uv = [], idx = [], n = 40;
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), h = half(x); pos.push(x, y1, -h, x, y1, h); uv.push(i / n, 1, i / n, 0); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const top = new THREE.Mesh(g, material), s = new THREE.Shape(); s.moveTo(x0, -half(x0)); s.lineTo(x1, -half(x1)); s.lineTo(x1, half(x1)); s.lineTo(x0, half(x0)); s.closePath();
  const under = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 0.0002, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y1 - 0.0002, 0), side), o = new THREE.Group(); o.add(top, under); return o;
}
function slab(points, y0, y1, mat, bevel = 0.0008, hole = null, r = 0.006) {      // a plate with rounded corners, points in [x, z]
  const round = (path, pts) => pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], to = (q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, d / 2.2) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, s = to(a), e = to(b);
    if (i) path.lineTo(s[0], s[1]); else path.moveTo(s[0], s[1]); path.quadraticCurveTo(p[0], p[1], e[0], e[1]);
  });
  const s = new THREE.Shape(); round(s, points); if (hole) { const h = new THREE.Path(); round(h, hole); s.holes.push(h); }
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, y1 - bevel, 0), mat);
}
function badge() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 176; const g = c.getContext('2d');
  g.fillStyle = '#0c0b0d'; g.fillRect(0, 0, 512, 176); g.strokeStyle = '#d9d3c4'; g.lineWidth = 7; g.beginPath(); g.roundRect(9, 9, 494, 158, 34); g.stroke();
  g.fillStyle = '#efe9da'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 600 104px "Source Serif 4", Georgia, serif'; g.fillText('Lily', 172, 84); g.font = '500 32px "JetBrains Mono", monospace'; g.fillText('ELECTRIC', 368, 94);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function knob(x, z, chrome) {
  const o = new THREE.Group(), n = 72, s = new THREE.Shape();
  for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, r = i % 2 ? 0.0098 : 0.0092; s[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
  const side = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.013, bevelEnabled: false }).rotateX(-Math.PI / 2), metal(0xd8dbe0, 0.3));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0128, 32, 12, 0, 7, 0, 0.86), chrome); cap.scale.y = 0.55; cap.position.y = 0.0084;
  o.add(side, cap); o.position.set(x, SHELF, z); return o;
}

/** The foot of the pedal leg, the pads around it (from the extreme left one), how high they stand and how far they go down. */
export const POST = [HEAD + 0.108, FLOOR, 0.2], PIVOT = FLOOR + 0.05, DIP = 0.024;
export const PADS = [112, 80, 48, 15].map((a) => { const r = 0.15, k = a * Math.PI / 180; return [POST[0] + r * Math.cos(k), PIVOT, POST[2] - r * Math.sin(k)]; });

/** Build it. Returns { group, strings: [mesh...], setFinish(key), setTuning(notes), setPedals(amounts, foot, shown) }. */
export function buildBody() {
  const group = new THREE.Group(), chrome = metal(), dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.5 }), ivory = new THREE.MeshStandardMaterial({ color: 0xe9e0c8, roughness: 0.45 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0xa8a8a8, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.55 });
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x0c0a0a, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  lacquer.vertexColors = true; const cabinet = bodyShape(), burst = cabinet.attributes.color.array.slice(); group.add(new THREE.Mesh(cabinet, lacquer), cover(-1, plastic), cover(1, plastic));
  const paint = new THREE.MeshPhysicalMaterial({ map: boardPicture(), color: 0xc9c9c9, roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.25, envMapIntensity: 0.4 });
  group.add(plate(X0, X1, boardHalf, TOP - 0.001, BOARD, paint, ivory));
  document.fonts?.ready.then(() => { paint.map.dispose(); paint.map = boardPicture(); });

  // nut, bridge, tail
  group.add(rod(0.0032, 2 * boardHalf(NUT) + 0.004, chrome, NUT, -0.0036, 0, 'z'), box(0.02, 0.0075, 2 * boardHalf(NUT) + 0.004, chrome, NUT - 0.009, -0.0105, 0));
  // the pickup and its poles; two knobs on the far shelf, by the bridge
  const px = BRIDGE - 0.05, pw = 3.5 * GAP_BRIDGE + 0.008;
  group.add(slab([[px - 0.019, -pw], [px + 0.019, -pw], [px + 0.019, pw], [px - 0.019, pw]], TOP - 0.004, -0.0065, chrome, 0.0014, null, 0.005));
  for (let i = 0; i < 8; i++) for (const d of [-0.009, 0.009]) group.add(rod(0.0022, 0.001, metal(0x8f9299, 0.3), px + d, -0.0062, zOf(i, px + d)));
  group.add(knob(BRIDGE - 0.045, -0.077, chrome), knob(BRIDGE - 0.105, -0.077, chrome));
  const bw = 3.5 * GAP_BRIDGE + 0.006;
  group.add(box(0.012, 0.011, 2 * bw, chrome, BRIDGE + 0.004, -0.0095, 0), rod(0.0024, 2 * bw, chrome, BRIDGE, -0.0028, 0, 'z'));
  // the badge on the front, at the audience's left
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.0255).rotateY(Math.PI), new THREE.MeshPhysicalMaterial({ map: badge(), roughness: 0.3, clearcoat: 1, metalness: 0.2 }));
  sign.position.set(BRIDGE + 0.09, -0.099, -0.1206); group.add(sign);
  document.fonts?.ready.then(() => { sign.material.map.dispose(); sign.material.map = badge(); });

  // four tapered tubes, two from a casting at each end
  const gray = metal(0xb5b09c, 0.36), rubber = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.8 });
  for (const x of [HEAD + 0.12, TAIL - 0.1]) {
    group.add(box(0.075, 0.016, 0.15, gray, x, LOW + 0.004, 0));
    for (const z of [-1, 1]) {
      const a = new THREE.Vector3(x, LOW, z * 0.03), b = new THREE.Vector3(x + (x < 0 ? -0.012 : 0.012), FLOOR + 0.02, z * 0.2), d = b.clone().sub(a), leg = rod(0.0155, d.length(), gray, 0, 0, 0, 'y', 0.02);
      leg.position.copy(a).addScaledVector(d, 0.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); group.add(leg, rod(0.0175, 0.03, rubber, b.x, b.y - 0.006, b.z, 'y', 0.0165));
    }
  }
  // the pedals: rods from the foot of the near left leg, spoon-shaped pads, and the cables that run up inside the leg
  const pedals = PADS.map((p, k) => {
    const o = new THREE.Group(), long = Math.hypot(p[0] - POST[0], p[2] - POST[2]), pad = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), metal(0xe8eaee, 0.12)); o.position.set(POST[0], PIVOT, POST[2]); o.rotation.order = 'YXZ'; o.rotation.y = Math.atan2(p[0] - POST[0], p[2] - POST[2]);
    pad.scale.set(0.0215, 0.0045, 0.029); pad.position.set(0, 0.002, long); o.add(rod(0.0048, long - 0.012, gray, 0, 0, long / 2, 'z'), pad);
    const cable = rod(0.0011, 1, metal(0x9a9a98, 0.4), 0, 0, 0), top = new THREE.Vector3(POST[0] - 0.028 + 0.012 * k, LOW - 0.002, 0.052 + 0.006 * k), low = new THREE.Vector3(POST[0] + 0.006, LOW - 0.15 - 0.03 * k, 0.095 + 0.0092 * k), d = low.clone().sub(top);
    cable.scale.y = d.length(); cable.position.copy(top).addScaledVector(d, 0.5); cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); group.add(o, cable, rod(0.0035, 0.024, chrome, top.x, top.y - 0.012, top.z)); return { o, pad, long };
  });
  const boot = shoe(); group.add(boot.group);

  // strings: nut to bridge, on to the posts, and down behind the bridge
  const plain = metal(0xf1f2f4, 0.22), wound = metal(0xc9c3b6, 0.42), strings = [], tails = [];
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), plain); group.add(s); strings.push(s); const a = new THREE.Mesh(s.geometry, plain), b = new THREE.Mesh(s.geometry, plain); group.add(a, b); tails.push([a, b]); }
  const stretch = (m, a, b, r) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p); m.scale.set(r, d.length(), r); m.position.copy(p).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
  /** String thickness follows the pitch: 0.014" for the high E. */
  function setTuning(notes) {
    notes.forEach((m, i) => {
      const r = 0.0254 * 0.014 * 2 ** ((64 - m) / 12) / 2 * 1.2, mat = m < 57 ? wound : plain;
      for (const x of [strings[i], ...tails[i]]) x.material = mat;
      stretch(strings[i], [NUT, 0, zOf(i, NUT)], [BRIDGE, 0, zOf(i, BRIDGE)], r);
stretch(tails[i][0], [NUT, 0, zOf(i, NUT)], [NUT - 0.05, 0.001, zOf(i, NUT)], r); stretch(tails[i][1], [BRIDGE, 0, zOf(i, BRIDGE)], [BRIDGE + 0.05, 0.001, zOf(i, BRIDGE)], r);
    });
  }
  const made = new Map();
  function setFinish(key) {
    const f = FINISHES[key] || FINISHES.sunburst;
    if (!made.has(f)) made.set(f, plank(f));
    lacquer.map = made.get(f); lacquer.needsUpdate = true;
    const c = cabinet.attributes.color; for (let i = 0; i < burst.length; i++) c.array[i] = lerp(1, burst[i], f.burst || 0); c.needsUpdate = true;
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  paint.needsUpdate = true;
  /** Press the pedals (0..1 each) and put the player's left foot where it belongs. */
  function setPedals(amounts, at, shown) {
    pedals.forEach((p, k) => { p.o.rotation.x = DIP / p.long * (amounts[k] || 0); });
    boot.group.visible = shown && !!amounts.length; if (boot.group.visible) boot.place(at);
  }
  return { group, strings, setFinish, setTuning, setPedals };
}
