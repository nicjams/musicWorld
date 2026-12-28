// The classic cello: a full-size body after the usual Stradivari proportions (755 long; 340, 230 and 440 wide; ribs 120),
// with carved plates, f-holes, bridge, tailpiece, pegbox and scroll. Built in the cello's own space (strings.js).
import * as THREE from 'three';
import { wood } from '../../../lilyShell/js/stage3d.js';
import { mm, clamp, mix, smooth, loft, merge, bar, turned, mesh, std, phys, bezier, canvasTexture, fingerboard, EBONY } from './build.js';

export const VARNISH = {
  amber: { name: 'Amber', top: '#c9782c', deep: '#8a3f12', back: '#a9541d', grain: '#5b2408' },
  red: { name: 'Red-brown', top: '#a4481f', deep: '#5f1d0b', back: '#873317', grain: '#3c1006' },
  dark: { name: 'Old brown', top: '#7c4a24', deep: '#3d1d0c', back: '#66361a', grain: '#260f05' },
};
// half the outline, millimeters: [across, up from the bottom], from the neck round to the endpin
export const OUTLINE = bezier([[0, 755], [[60, 752], [168, 740], [170, 632]], [[172, 575], [140, 540], [134, 512]], [[131, 497], [137, 483], [150, 474]], [[149.6, 471], [149, 469], [148, 467]], [[128, 462], [115, 430], [115, 388]], [[115, 345], [130, 312], [172, 296]], [[173, 293], [174.4, 291], [175, 288]], [[160, 284], [163, 268], [175, 248]], [[200, 215], [220, 185], [220, 140]], [[220, 50], [140, 3], [0, 0]]], 20);
const FOOT = -0.350, TILT = 0.163;                    // the plates lie at an angle to the strings
/** From plate millimeters (across, up, out of the plate) to the cello's space. */
const plate = (x, y, h) => [x * mm, FOOT + y * mm, -0.170 + TILT * y * mm + h * mm];
const halfAt = (y) => { for (let i = 1; i < OUTLINE.length; i++) if (OUTLINE[i][1] <= y) { const a = OUTLINE[i - 1], b = OUTLINE[i]; return mix(a[0], b[0], a[1] === b[1] ? 1 : (a[1] - y) / (a[1] - b[1])); } return 0; };
/** Arching of a plate (mm). */
const arch = (x, y, high) => { const w = halfAt(y), r = w > 1 ? clamp(Math.abs(x) / w) : 1, end = smooth(Math.min(y, 755 - y) / 170), wide = 0.72 + 0.28 * smooth((w - 110) / 90); const s = clamp(r / 0.95); return high * Math.pow(end, 0.8) * wide * (0.5 + 0.5 * Math.cos(Math.PI * Math.pow(s, 0.92))) + 1.2 * smooth((r - 0.95) / 0.05); };

function carved(high, sign, z) {                      // rows across, close together where the outline turns quickly
  const ys = []; for (let i = 0; i <= 200; i++) { const u = i / 200; ys.push(755 * (0.5 + 0.5 * Math.cos(Math.PI * (1 - u)))); } for (const c of [467, 474, 288, 296, 470, 292]) ys.push(c); ys.sort((a, b) => a - b);
  const rings = ys.map((y) => { const w = halfAt(y) + 2.6, r = []; for (let j = 0; j <= 64; j++) { const u = j / 32 - 1, x = w * Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.35); r.push(plate(x, y, z + sign * arch(x, y, high))); } return r; });
  return loft(rings, { closed: false, flip: sign > 0, uv: (a, b, p) => [p[0] / 0.46 + 0.5, (p[1] - FOOT) / 0.76] });
}
function ribs() {
  const O = OUTLINE.map(([x, y]) => [x - 1, y]), ring = [...O, ...O.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; let l = 0; const len = ring.map((p, i) => (l += i ? Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) : 0));
  const rows = [0, -120].map((h) => ring.map(([x, y]) => plate(x, y, h)));
  return loft(rows, { flip: true, uv: (i, j) => [len[Math.min(len.length - 1, Math.round(j * len.length))] / 420, i] });
}

const FHOLE = 'M50 417 C48 431 63 439 66 418 C69 388 65 330 69 305 C72 282 90 283 88 299';
function face(v) {
  return canvasTexture(1380, 2280, (c, w, h) => {
    const k = 3, X = (x) => w / 2 + x * k, Y = (y) => h - y * k;
    let g = c.createRadialGradient(w / 2, Y(370), 80, w / 2, Y(370), 1180); g.addColorStop(0, v.top); g.addColorStop(0.55, v.top); g.addColorStop(1, v.deep); c.fillStyle = g; c.fillRect(0, 0, w, h);
    let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    // spruce: fine straight grain, closer toward the middle joint
    for (const side of [-1, 1]) for (let x = 0; x < 232;) { x += mix(0.8, 1.9, x / 230) * (0.7 + 0.6 * rnd()); c.strokeStyle = rnd() < 0.7 ? v.grain : '#ffdba0'; c.globalAlpha = 0.10 + 0.2 * rnd(); c.lineWidth = 0.8 + rnd() * 1.4; c.beginPath(); const p = rnd() * 6; for (let y = 0; y <= 760; y += 38) c.lineTo(X(side * (x + 0.5 * Math.sin(y / 190 + p))), Y(y)); c.stroke(); }
    c.globalAlpha = 1;
    // dark edges and purfling follow the outline
    const line = (inset, width, color, a) => { c.strokeStyle = color; c.globalAlpha = a; c.lineWidth = width; c.lineJoin = 'round'; c.beginPath(); const n = OUTLINE.length; for (const side of [1, -1]) for (let q = 0; q < n; q++) { const i = side > 0 ? q : n - 1 - q, a0 = OUTLINE[Math.max(0, i - 1)], b0 = OUTLINE[Math.min(n - 1, i + 1)], dx = b0[0] - a0[0], dy = b0[1] - a0[1], l = Math.hypot(dx, dy) || 1, x = OUTLINE[i][0] + dy / l * inset, y = OUTLINE[i][1] - dx / l * inset; c.lineTo(X(side * Math.max(0, x)), Y(y)); } c.closePath(); c.stroke(); };
    line(0, 26, v.deep, 0.55); line(5, 5.6, '#170b05', 0.95); line(5, 1.8, '#d9b47a', 0.95); c.globalAlpha = 1;
    for (const side of [-1, 1]) {
      c.save(); c.translate(w / 2, h); c.scale(side * k, -k); c.lineCap = 'round';
      const p = new Path2D(FHOLE); c.strokeStyle = v.deep; c.globalAlpha = 0.5; c.lineWidth = 11; c.stroke(p); c.globalAlpha = 1; c.strokeStyle = '#0a0503'; c.lineWidth = 6.6; c.stroke(p);
      for (const [x, y, r] of [[52, 415, 7], [86, 301, 8.4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#0a0503'; c.fill(); }
      c.lineWidth = 1.6; c.beginPath(); c.moveTo(60, 361); c.lineTo(75, 359); c.stroke(); c.restore();
    }
    // rosin under the strings
    g = c.createRadialGradient(w / 2, Y(385), 10, w / 2, Y(385), 190); g.addColorStop(0, 'rgba(255,240,215,.20)'); g.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = g; c.fillRect(w / 2 - 200, Y(460), 400, 460);
  });
}

function bridge(neck) {
  const top = (x) => neck.arch(x) - 0.0016, z0 = -0.0886, s = new THREE.Shape(), half = 0.0265;
  s.moveTo(-0.045, z0); s.lineTo(-0.045, z0 + 0.004); s.bezierCurveTo(-0.042, z0 + 0.012, -0.030, z0 + 0.012, -0.031, z0 + 0.026); s.bezierCurveTo(-0.031, z0 + 0.038, -0.040, z0 + 0.036, -0.038, z0 + 0.048); s.bezierCurveTo(-0.034, z0 + 0.050, -0.030, z0 + 0.056, -half - 0.001, top(-half));
  for (let i = 1; i <= 24; i++) { const x = mix(-half, half, i / 24); s.lineTo(x, top(x)); }
  s.bezierCurveTo(0.030, z0 + 0.056, 0.034, z0 + 0.050, 0.038, z0 + 0.048); s.bezierCurveTo(0.040, z0 + 0.036, 0.031, z0 + 0.038, 0.031, z0 + 0.026); s.bezierCurveTo(0.030, z0 + 0.012, 0.042, z0 + 0.012, 0.045, z0 + 0.004); s.lineTo(0.045, z0);
  s.lineTo(0.026, z0); s.bezierCurveTo(0.020, z0 + 0.014, 0.012, z0 + 0.024, 0, z0 + 0.025); s.bezierCurveTo(-0.012, z0 + 0.024, -0.020, z0 + 0.014, -0.026, z0); s.closePath();
  const hole = (f) => { const p = new THREE.Path(); f(p); s.holes.push(p); };
  hole((p) => { p.moveTo(0, z0 + 0.043); p.bezierCurveTo(-0.004, z0 + 0.050, -0.008, z0 + 0.053, -0.0055, z0 + 0.058); p.bezierCurveTo(-0.003, z0 + 0.061, 0, z0 + 0.058, 0, z0 + 0.056); p.bezierCurveTo(0, z0 + 0.058, 0.003, z0 + 0.061, 0.0055, z0 + 0.058); p.bezierCurveTo(0.008, z0 + 0.053, 0.004, z0 + 0.050, 0, z0 + 0.043); });
  for (const q of [-1, 1]) hole((p) => { p.moveTo(q * 0.013, z0 + 0.034); p.bezierCurveTo(q * 0.018, z0 + 0.030, q * 0.024, z0 + 0.034, q * 0.024, z0 + 0.043); p.bezierCurveTo(q * 0.024, z0 + 0.050, q * 0.017, z0 + 0.051, q * 0.014, z0 + 0.047); p.bezierCurveTo(q * 0.017, z0 + 0.043, q * 0.016, z0 + 0.038, q * 0.013, z0 + 0.034); });
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0105, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 14 });
  const P = g.attributes.position;                    // thinner toward the top; then stand it across the strings
  for (let i = 0; i < P.count; i++) { const h = clamp((P.getY(i) - z0) / 0.088); P.setZ(i, (P.getZ(i) - 0.0055) * mix(1, 0.28, h)); }
  g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g;
}

/** The scroll: a band wound on itself, wider toward the eye, on the end of the pegbox. */
function scroll(L) {
  const C = [L + 0.205, -0.030], out = [], turns = 2.15, a0 = -2.25;
  for (let i = 0; i <= 130; i++) {
    const u = i / 130, a = a0 + u * turns * 2 * Math.PI, r = 0.0335 * Math.pow(1 - u, 0.92) + 0.0065, thick = mix(0.0125, 0.005, u), w = mix(0.0165, 0.0285, Math.pow(u, 0.8));
    const y = C[0] + r * Math.sin(-a), z = C[1] + r * Math.cos(a), ny = Math.sin(-a), nz = Math.cos(a), p = (x, d) => [x, y + ny * d, z + nz * d];
    out.push([p(-w, 0), p(-w * 0.9, thick * 0.45), p(-w * 0.35, thick * 0.22), p(0, thick * 0.40), p(w * 0.35, thick * 0.22), p(w * 0.9, thick * 0.45), p(w, 0), p(w * 0.9, -thick * 0.55), p(-w * 0.9, -thick * 0.55)]);
  }
  return merge([loft(out, { caps: true }), turned([-0.031, C[0], C[1]], [1, 0, 0], [[0, 0], [0, 0.0068], [0.002, 0.0085], [0.060, 0.0085], [0.062, 0.0068], [0.062, 0]])]);
}

export function classic(neck, v = VARNISH.amber) {
  const g = new THREE.Group(), L = neck.L, coat = { roughness: 0.34, clearcoat: 0.75, clearcoatRoughness: 0.16, envMapIntensity: 1.0 };
  const flame = wood({ base: v.back, dark: v.grain, flame: 0.8, grain: 0.5, w: 1024, h: 1024, seed: 5 }), solid = wood({ base: v.back, dark: v.grain, flame: 0.35, grain: 0.8, seed: 9 });
  const top = phys({ map: face(v), ...coat, side: THREE.DoubleSide }), maple = phys({ map: flame, ...coat, side: THREE.DoubleSide }), neckWood = phys({ map: solid, ...coat, side: THREE.DoubleSide }), black = EBONY();
  g.add(mesh(carved(25, 1, 2), top), mesh(carved(26, -1, -120), maple), mesh(ribs(), maple));
  const edge = (h) => { const O = OUTLINE.filter((_, i) => i % 2 === 0 || i % 20 === 0), pts = [...O, ...O.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(...plate(x + Math.sign(x) * 1.6, y, h))), true, 'catmullrom', 0.1); return new THREE.TubeGeometry(c, 420, 0.0022, 8, true); };
  const rim = phys({ color: v.back, ...coat }); g.add(mesh(edge(1.2), rim), mesh(edge(-119.5), rim));

  // neck, its foot, pegbox and scroll
  const under = [], H = neck.heel;
  for (let i = 0; i <= 46; i++) {
    const y = mix(H - 0.006, L + 0.004, i / 46), u = (y - H) / (L - H), foot = Math.pow(clamp(1 - (y - H + 0.006) / 0.062), 2.1), h = neck.boardHalf(y) * mix(0.985, 0.93, foot), d = mix(neck.deep + 0.004 * (1 - u), 0.158, foot) + 0.0035 * smooth((y - L + 0.03) / 0.03), z0 = -0.0085, r = [];
    for (let j = 0; j <= 18; j++) { const a = Math.PI * j / 18, c = Math.cos(a), s = Math.sin(a); r.push([h * Math.sign(c) * Math.pow(Math.abs(c), mix(0.8, 0.95, foot)), y, z0 - (d - 0.0085) * Math.pow(s, 0.85)]); }
    under.push(r);
  }
  g.add(mesh(loft(under, { caps: true, flip: true, uv: (a, b) => [a * 0.8, b * 0.4] }), neckWood));
  const box = [[], []], back = (u) => -0.034 - 0.014 * Math.sin(Math.PI * u * 0.9) - 0.010 * u;   // two cheeks and a floor
  const cheeks = []; for (const q of [-1, 1]) { const rows = []; for (let i = 0; i <= 20; i++) { const u = i / 20, y = L + 0.003 + 0.172 * u, w = mix(0.0165, 0.0135, u) + 0.004 * Math.sin(Math.PI * u), f = -0.0075 - 0.012 * u * u, b = back(u), t = 0.0062; rows.push([[q * (w - t), y, f], [q * w, y, f - 0.001], [q * w, y, b], [q * (w - t), y, b]]); } cheeks.push(loft(rows, { caps: true, flip: q < 0 })); }
  const floor = []; for (let i = 0; i <= 20; i++) { const u = i / 20, y = L + 0.003 + 0.172 * u, w = mix(0.0165, 0.0135, u) + 0.004 * Math.sin(Math.PI * u), b = back(u); floor.push([[-w, y, b + 0.007], [w, y, b + 0.007], [w * 0.8, y, b - 0.003], [-w * 0.8, y, b - 0.003]]); }
  g.add(mesh(merge([...cheeks, loft(floor, { caps: true })]), neckWood), mesh(scroll(L), neckWood));

  // pegs: C and G on one side, A and D on the other
  const pegs = [[0.036, -1], [0.106, -1], [0.141, 1], [0.071, 1]];          // C, G, D, A
  g.userData.pegs = pegs.map(([d]) => [0, L + d, -0.024 - 0.006 * d / 0.14]);
  pegs.forEach(([d, q]) => { const y = L + d, z = -0.024 - 0.006 * d / 0.14; g.add(mesh(turned([-q * 0.020, y, z], [q, 0, 0], [[0, 0], [0, 0.0045], [0.040, 0.0062], [0.043, 0.0095], [0.047, 0.0095], [0.049, 0.0062], [0.056, 0.0066], [0.060, 0.0066]]), black));
    const head = new THREE.SphereGeometry(0.0145, 24, 16); head.scale(1.15, 1, 0.42); head.rotateX(0.5 * q + d * 9); head.translate(q * 0.053, y, z); g.add(mesh(head, black)); g.add(mesh(new THREE.SphereGeometry(0.003, 12, 8).translate(q * 0.0695, y, z), black)); });

  g.add(fingerboard(neck), mesh(bridge(neck), std({ color: 0xd9ab6c, roughness: 0.6 })));
  // tailpiece with fine tuners, saddle, endpin
  const tail = []; for (let i = 0; i <= 16; i++) { const u = i / 16, y = mix(-0.118, -0.332, u), w = mix(0.0345, 0.013, u), z = mix(-0.046, -0.137, u), b = 0.008; const r = []; for (let j = 0; j <= 14; j++) { const s = j / 7 - 1; r.push([w * s, y, z + b * (1 - s * s)]); } r.push([w * 0.95, y, z - 0.005], [-w * 0.95, y, z - 0.005]); tail.push(r); }
  g.add(mesh(loft(tail, { caps: true, flip: true }), black));
  const steel = std({ color: 0xc9ccd2, roughness: 0.25, metalness: 1 });
  g.userData.tail = neck.tuning.map((_, s) => { const x = mix(-0.024, 0.024, s / (neck.N - 1)); g.add(mesh(turned([x, -0.132, -0.046 + 0.006], [0, 0.35, 1], [[0, 0.0022], [0.010, 0.0022], [0.010, 0.0042], [0.0145, 0.0042], [0.0145, 0]]), steel)); return [x, -0.121, -0.0395]; });
  g.add(mesh(bar([[-0.010, -0.328, -0.140], [-0.011, -0.349, -0.152], [-0.006, -0.355, -0.200]], 0.0016), black), mesh(bar([[0.010, -0.328, -0.140], [0.011, -0.349, -0.152], [0.006, -0.355, -0.200]], 0.0016), black));
  g.add(mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012).translate(0, -0.3475, -0.1625), black));
  g.userData.pin = [0, -0.350, -0.228];
  g.add(mesh(turned([0, -0.346, -0.228], [0, -1, 0], [[0, 0.016], [0.008, 0.016], [0.013, 0.012], [0.032, 0.0105], [0.036, 0.008], [0.036, 0]]), black));
  return g;
}
