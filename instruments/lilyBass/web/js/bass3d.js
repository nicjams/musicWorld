// The double bass: a 3/4 body with violin corners and sloping shoulders (1110 long; 500, 370 and 676 wide; ribs 205, less
// toward the neck), carved plates, f-holes, bridge with its two wheels, tailpiece, machine heads and scroll. Built in the
// bass's own space (strings.js). Helpers for surfaces come from the cello (../../../lilyCello/web/js/build.js).
import * as THREE from 'three';
import { wood } from '../../../lilyShell/js/stage3d.js';
import { mm, clamp, mix, smooth, loft, merge, bar, turned, mesh, std, phys, bezier, canvasTexture, EBONY } from '../../../lilyCello/web/js/build.js';

export const FINISH = {
  brown: { name: 'Red-brown', top: '#98552a', deep: '#4b2110', back: '#7c4022', grain: '#341407' },
  amber: { name: 'Amber', top: '#c98534', deep: '#8a4715', back: '#aa5f20', grain: '#5b2a0a' },
  old: { name: 'Old brown', top: '#75471f', deep: '#35190a', back: '#5e3417', grain: '#231005' },
  blond: { name: 'Blond', top: '#e0ba78', deep: '#b98742', back: '#d9ae69', grain: '#8f5f28' },
};
const LONG = 1110, BRIDGE_AT = 498, EDGE = 42;          // plate millimeters: length, where the bridge stands, how far the arch rises over the edge
// half the outline, millimeters: [across, up from the bottom], from the neck round to the endpin
export const OUTLINE = bezier([[0, 1110], [[36, 1109], [66, 1099], [98, 1070]], [[136, 1034], [226, 984], [246, 886]], [[257, 826], [236, 768], [207, 727]], [[199, 715], [205, 703], [220, 693]], [[219.6, 690], [218.6, 686], [217, 683]],
  [[196, 674], [185, 640], [185, 594]], [[185, 532], [205, 484], [263, 455]], [[265, 451.5], [267, 448], [267, 444]], [[245, 435], [251, 414], [272, 384]], [[316, 328], [338, 276], [338, 212]], [[338, 72], [216, 0], [0, 0]]], 20);
// the plates lie at an angle to the strings: [up the plate], [out of it], and the point of the edge's plane under the bridge
const A = 0.2374, UP = [0, Math.cos(A), Math.sin(A)], OUT = [0, -Math.sin(A), Math.cos(A)], FOOT = [0, 0.039, -0.160], BASE = FOOT.map((x, i) => x - OUT[i] * EDGE * mm);
/** From plate millimeters (across, up, out of the plate) to the bass's space. */
export const plate = (x, y, h) => [x * mm, BASE[1] + UP[1] * (y - BRIDGE_AT) * mm + OUT[1] * h * mm, BASE[2] + UP[2] * (y - BRIDGE_AT) * mm + OUT[2] * h * mm];
const halfAt = (y) => { for (let i = 1; i < OUTLINE.length; i++) if (OUTLINE[i][1] <= y) { const a = OUTLINE[i - 1], b = OUTLINE[i]; return mix(a[0], b[0], a[1] === b[1] ? 1 : (a[1] - y) / (a[1] - b[1])); } return 0; };
// the arching takes no notice of the corners: the narrowest width near by, smoothed
const LOW = Array.from({ length: LONG + 1 }, (_, y) => { let w = 999; for (let d = -56; d <= 56; d += 4) if (y + d > 0 && y + d < LONG) w = Math.min(w, halfAt(y + d)); return w; });
const WIDE = LOW.map((_, y) => { let a = 0, b = 0; for (let d = -40; d <= 40; d += 4) { const k = 1 + Math.cos(Math.PI * d / 44); a += k * LOW[clamp(y + d, 0, LONG)]; b += k; } return a / b; });
/** Depth of the ribs: the back turns in toward the neck. */
const deep = (y) => 205 - 60 * smooth((y - 640) / 520) - 8 * smooth((200 - y) / 200);
/** Arching of a plate (mm). */
const arch = (x, y, high) => { const w = y > 170 && y < 900 ? WIDE[Math.round(y)] : mix(halfAt(y), WIDE[Math.round(clamp(y, 0, LONG))], smooth(Math.min(y / 170, (LONG - y) / 210))), r = w > 1 ? clamp(Math.abs(x) / w) : 1, end = smooth(Math.min(y, LONG - y) / 250), wide = 0.74 + 0.26 * smooth((w - 170) / 130), s = clamp(r / 0.95); return high * Math.pow(end, 0.8) * wide * (0.5 + 0.5 * Math.cos(Math.PI * Math.pow(s, 0.92))) + 1.4 * smooth((Math.abs(x) / Math.max(1, halfAt(y)) - 0.95) / 0.05); };

function carved(high, sign, z) {                          // rows across, close together where the outline turns quickly
  const ys = [683, 690, 694, 700, 444, 452, 456, 462, 439]; for (let i = 0; i <= 220; i++) ys.push(LONG * (0.5 - 0.5 * Math.cos(Math.PI * i / 220))); ys.sort((a, b) => a - b);
  const rings = ys.map((y) => { const w = halfAt(y) + 3.2, r = []; for (let j = 0; j <= 64; j++) { const u = j / 32 - 1, x = w * Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.35); r.push(plate(x, y, z(y) + sign * arch(x, y, high))); } return r; });
  const geo = loft(rings, { closed: false, flip: sign > 0 }), uv = geo.attributes.uv; let i = 0;
  for (const y of ys) for (let j = 0; j <= 64; j++) { const u = j / 32 - 1; uv.setXY(i++, (halfAt(y) + 3.2) * Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.35) / 700 + 0.5, y / 1115); }
  return geo;
}
const RING = [...OUTLINE.map(([x, y]) => [Math.max(0, x - 1.4), y]), ...OUTLINE.slice(1, -1).reverse().map(([x, y]) => [Math.min(0, 1.4 - x), y])];
function ribs() {
  let l = 0; const len = RING.map((p, i) => (l += i ? Math.hypot(p[0] - RING[i - 1][0], p[1] - RING[i - 1][1]) : 0));
  return loft([0, 0.5, 1].map((u) => RING.map(([x, y]) => plate(x, y, -deep(y) * u))), { flip: true, uv: (i, j) => [len[Math.min(len.length - 1, Math.round(j * len.length))] / 620, i] });
}
/** The plates stand out over the ribs a little, with a rounded edge. */
function edge(h) {
  const O = OUTLINE.filter((_, i) => i % 2 === 0 || i % 20 === 0), pts = [...O, ...O.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(...plate(x + Math.sign(x) * 2, y, h(y)))), true, 'catmullrom', 0.1), 520, 0.0031, 8, true);
}

const FHOLE = 'M50 417 C48 431 63 439 66 418 C69 388 65 330 69 305 C72 282 90 283 88 299', FX = 1.54, FY = 1.66;      // drawn for the cello; as long and as far apart as a bass has them
function face(v) {
  return canvasTexture(1400, 2230, (c, w, h) => {
    const k = 2, X = (x) => w / 2 + x * k, Y = (y) => h - y * k;
    let g = c.createRadialGradient(w / 2, Y(530), 90, w / 2, Y(530), 1180); g.addColorStop(0, v.top); g.addColorStop(0.55, v.top); g.addColorStop(1, v.deep); c.fillStyle = g; c.fillRect(0, 0, w, h);
    let s = 23; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (const side of [-1, 1]) for (let x = 0; x < 350;) { x += mix(1.1, 2.7, x / 350) * (0.7 + 0.6 * rnd()); c.strokeStyle = rnd() < 0.7 ? v.grain : '#ffdba0'; c.globalAlpha = 0.09 + 0.18 * rnd(); c.lineWidth = 0.8 + rnd() * 1.3; c.beginPath(); const p = rnd() * 6; for (let y = 0; y <= 1116; y += 48) c.lineTo(X(side * (x + 0.8 * Math.sin(y / 240 + p))), Y(y)); c.stroke(); }
    c.globalAlpha = 1;
    const line = (inset, width, color, a) => { c.strokeStyle = color; c.globalAlpha = a; c.lineWidth = width; c.lineJoin = 'round'; c.beginPath(); const n = OUTLINE.length; for (const side of [1, -1]) for (let q = 0; q < n; q++) { const i = side > 0 ? q : n - 1 - q, a0 = OUTLINE[Math.max(0, i - 1)], b0 = OUTLINE[Math.min(n - 1, i + 1)], dx = b0[0] - a0[0], dy = b0[1] - a0[1], l = Math.hypot(dx, dy) || 1, x = OUTLINE[i][0] + dy / l * inset, y = OUTLINE[i][1] - dx / l * inset; c.lineTo(X(side * Math.max(0, x)), Y(y)); } c.closePath(); c.stroke(); };
    line(0, 24, v.deep, 0.5); line(7, 5.2, '#170b05', 0.95); line(7, 1.7, '#d9b47a', 0.95); c.globalAlpha = 1;
    for (const side of [-1, 1]) {
      c.save(); c.translate(w / 2, h - BRIDGE_AT * k); c.scale(side * k * FX, -k * FY); c.translate(0, -361); c.lineCap = 'round';
      const p = new Path2D(FHOLE); c.strokeStyle = v.deep; c.globalAlpha = 0.5; c.lineWidth = 9; c.stroke(p); c.globalAlpha = 1; c.strokeStyle = '#0a0503'; c.lineWidth = 6; c.stroke(p);
      for (const [x, y, r] of [[52, 415, 6.4], [86, 301, 7.8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#0a0503'; c.fill(); }
      c.lineWidth = 1.4; c.beginPath(); c.moveTo(60, 361); c.lineTo(75, 359); c.stroke(); c.restore();
    }
    g = c.createRadialGradient(w / 2, Y(550), 10, w / 2, Y(550), 200); g.addColorStop(0, 'rgba(255,240,215,.16)'); g.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = g; c.fillRect(w / 2 - 220, Y(660), 440, 440);
  });
}

function bridge(neck, steel) {
  // drawn standing on the plate: x across, up = 0 at the feet; the top follows the strings
  const high = Math.hypot(FOOT[1], FOOT[2]) - 0.001, wide = neck.bridgeW / 2 + 0.006, top = (x) => high + neck.arch(x) - 0.0014, foot = Math.max(0.075, wide + 0.02), s = new THREE.Shape(), q3 = [[1, 0], [-1, 1]];
  const right = [[foot, 0], [foot, 0.007]], waist = foot * 0.66;
  s.moveTo(-foot, 0); s.lineTo(-foot, 0.007); s.bezierCurveTo(-foot * 0.93, 0.016, -waist, 0.018, -waist * 1.02, 0.046); s.bezierCurveTo(-waist, 0.064, -foot * 0.9, 0.060, -foot * 0.86, 0.082); s.bezierCurveTo(-foot * 0.80, 0.090, -wide * 1.12, 0.100, -wide, top(-wide));
  for (let i = 1; i <= 24; i++) { const x = mix(-wide, wide, i / 24); s.lineTo(x, top(x)); }
  s.bezierCurveTo(wide * 1.12, 0.100, foot * 0.80, 0.090, foot * 0.86, 0.082); s.bezierCurveTo(foot * 0.9, 0.060, waist, 0.064, waist * 1.02, 0.046); s.bezierCurveTo(waist, 0.018, foot * 0.93, 0.016, foot, 0.007); s.lineTo(foot, 0);
  s.lineTo(foot * 0.50, 0); s.bezierCurveTo(foot * 0.44, 0.022, foot * 0.24, 0.044, 0, 0.046); s.bezierCurveTo(-foot * 0.24, 0.044, -foot * 0.44, 0.022, -foot * 0.50, 0); s.closePath();
  const hole = (f) => { const p = new THREE.Path(); f(p); s.holes.push(p); };
  hole((p) => { p.moveTo(0, 0.078); p.bezierCurveTo(-0.007, 0.090, -0.015, 0.095, -0.010, 0.104); p.bezierCurveTo(-0.006, 0.110, 0, 0.105, 0, 0.101); p.bezierCurveTo(0, 0.105, 0.006, 0.110, 0.010, 0.104); p.bezierCurveTo(0.015, 0.095, 0.007, 0.090, 0, 0.078); });
  for (const q of [-1, 1]) hole((p) => { p.moveTo(q * 0.021, 0.062); p.bezierCurveTo(q * 0.030, 0.054, q * 0.043, 0.060, q * 0.043, 0.076); p.bezierCurveTo(q * 0.043, 0.089, q * 0.030, 0.091, q * 0.024, 0.083); p.bezierCurveTo(q * 0.030, 0.077, q * 0.028, 0.068, q * 0.021, 0.062); });
  const wood3 = new THREE.ExtrudeGeometry(s, { depth: 0.020, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2, curveSegments: 14 }), P = wood3.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, (P.getZ(i) - 0.010) * mix(1, 0.30, clamp(P.getY(i) / high)));
  wood3.computeVertexNormals();
  const g = new THREE.Group(); g.add(mesh(wood3, std({ color: 0xd8ac70, roughness: 0.62 })));
  // the height adjusters: a wheel and its thread in each leg
  for (const q of [-1, 1]) g.add(mesh(turned([q * waist * 0.80, 0.022, 0], [0, 1, 0], [[0, 0.0032], [0.005, 0.0032], [0.005, 0.0125], [0.0095, 0.0125], [0.0095, 0.0032], [0.020, 0.0032]], 28), steel));
  // stand it up on the plate, under the strings
  const to = new THREE.Vector3(...FOOT).negate().normalize(), M = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), to, new THREE.Vector3(1, 0, 0).cross(to)); M.setPosition(...FOOT); g.applyMatrix4(M); return g;
}

function fingerboard(neck) {
  const g = new THREE.Group(), y0 = neck.end, y1 = neck.L, rings = [], M = 22, black = EBONY();
  for (let i = 0; i <= 44; i++) {
    const y = mix(y0, y1, i / 44), h = neck.boardHalf(y), r = [], side = 0.0085; for (let j = 0; j <= M; j++) { const x = mix(-h, h, j / M); r.push([x, y, neck.board(x, y)]); }
    const e = neck.board(h, y), f = neck.board(-h, y); r.push([h, y, e - 0.0015], [h * 0.985, y, e - side], [h * 0.5, y, e - side - 0.004], [-h * 0.5, y, f - side - 0.004], [-h * 0.985, y, f - side], [-h, y, f - 0.0015]); rings.push(r);
  }
  g.add(mesh(loft(rings, { caps: true }), black));
  const nut = []; for (const [y, up] of [[y1 - 0.0002, 0.0003], [y1 + 0.010, 0.0002], [y1 + 0.0115, -0.006]]) { const h = neck.boardHalf(y1), r = []; for (let j = 0; j <= 12; j++) { const x = mix(-h, h, j / 12); r.push([x, y, neck.arch(x) + up - 0.0004]); } r.push([h, y, neck.arch(h) - 0.013], [-h, y, neck.arch(h) - 0.013]); nut.push(r); }
  g.add(mesh(loft(nut, { caps: true }), black)); return g;
}

const BOX = 0.235;                                        // the pegbox, from the nut to the scroll
const axis = (u) => [-0.021 - 0.028 * u - 0.030 * u * u];     // how far it bends back
/** The scroll: a band wound on itself, wider toward the eye, on the end of the pegbox. */
function scroll(L) {
  const C = [L + BOX + 0.036, axis(1)[0] - 0.012], out = [], turns = 2.1, a0 = -2.35;
  for (let i = 0; i <= 140; i++) {
    const u = i / 140, a = a0 + u * turns * 2 * Math.PI, r = 0.050 * Math.pow(1 - u, 0.92) + 0.009, thick = mix(0.020, 0.0075, u), w = mix(0.027, 0.0525, Math.pow(u, 0.8)), y = C[0] + r * Math.sin(-a), z = C[1] + r * Math.cos(a), ny = Math.sin(-a), nz = Math.cos(a), p = (x, d) => [x, y + ny * d, z + nz * d];
    out.push([p(-w, 0), p(-w * 0.9, thick * 0.45), p(-w * 0.35, thick * 0.22), p(0, thick * 0.40), p(w * 0.35, thick * 0.22), p(w * 0.9, thick * 0.45), p(w, 0), p(w * 0.9, -thick * 0.55), p(-w * 0.9, -thick * 0.55)]);
  }
  return merge([loft(out, { caps: true }), turned([-0.055, C[0], C[1]], [1, 0, 0], [[0, 0], [0, 0.0095], [0.003, 0.0120], [0.107, 0.0120], [0.110, 0.0095], [0.110, 0]])]);
}
/** A machine head: a brass plate on the cheek, the post across the box, a worm on a wheel, and the key to turn it. */
function machine(q, y, z, w, brass) {
  const g = new THREE.Group(), x = q * (w + 0.0012), put = (geo) => g.add(mesh(geo, brass));
  put(new THREE.BoxGeometry(0.0022, 0.062, 0.030).translate(x, y, z));
  put(turned([-q * (w - 0.004), y, z], [q, 0, 0], [[0, 0], [0, 0.0062], [2 * w - 0.004, 0.0062], [2 * w - 0.004, 0]], 18));
  put(turned([x, y, z], [q, 0, 0], [[0, 0.0135], [0.0045, 0.0135], [0.0045, 0.005], [0.007, 0.004], [0.007, 0]], 36));                       // the wheel
  const wy = y - 0.0175, wx = x + q * 0.0042;                                                                                                // the worm under it, running back to the key
  put(turned([wx, wy, z + 0.013], [0, 0, -1], [[0, 0], [0, 0.0040], [0.022, 0.0040], [0.024, 0.0028], [0.052, 0.0028], [0.054, 0.0045], [0.058, 0.0030], [0.060, 0]], 14));
  for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.0042, 0.0009, 6, 16).translate(wx, wy, z + 0.009 - i * 0.0038));
  const key = new THREE.SphereGeometry(0.0165, 24, 16); key.scale(0.16, 0.92, 1); key.translate(wx, wy, z - 0.058); put(key); return g;
}

export function bass(neck, v = FINISH.brown) {
  const g = new THREE.Group(), L = neck.L, coat = { roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.18 };
  const flame = wood({ base: v.back, dark: v.grain, flame: 0.7, grain: 0.5, w: 1024, h: 1024, seed: 8 }), solid = wood({ base: v.back, dark: v.grain, flame: 0.3, grain: 0.8, seed: 4 });
  const top = phys({ map: face(v), ...coat }), maple = phys({ map: flame, ...coat }), neckWood = phys({ map: solid, ...coat }), black = EBONY(), steel = std({ color: 0xc9ccd2, roughness: 0.28, metalness: 1 }), brass = std({ color: 0xc9a25a, roughness: 0.32, metalness: 1 });
  g.add(mesh(carved(EDGE - 3, 1, () => 3), top), mesh(carved(34, -1, (y) => -deep(y) - 2), maple), mesh(ribs(), maple));
  const rim = phys({ color: v.back, ...coat }); g.add(mesh(edge(() => 1.5), rim), mesh(edge((y) => -deep(y) - 1), rim));

  // the neck and its foot, which comes down on the back's button
  const under = [], H = neck.heel;
  for (let i = 0; i <= 56; i++) {
    const y = mix(H - 0.012, L + 0.006, Math.pow(i / 56, 1.25)), foot = Math.pow(clamp(1 - (y - H + 0.012) / 0.085), 2.3), h = neck.boardHalf(y) * mix(0.985, 0.88, foot), d = mix(neck.deep(y), 0.205, foot) + 0.006 * smooth((y - L + 0.03) / 0.036), z0 = -0.0125, r = [];
    for (let j = 0; j <= 20; j++) { const a = Math.PI * j / 20, c = Math.cos(a), s = Math.sin(a); const z = z0 - (d - 0.0125) * Math.pow(s, 0.85); r.push([h * Math.sign(c) * Math.pow(Math.abs(c), mix(0.8, 0.95, foot)), y + foot * Math.max(0, -z - 0.05) * Math.tan(A), z]); }      // it leans with the ribs
    under.push(r);
  }
  g.add(mesh(loft(under, { caps: true, flip: true, uv: (a, b) => [a * 0.9, b * 0.4] }), neckWood));
  // the pegbox: two cheeks and a floor, wide in the middle
  const wide = (u) => mix(0.0225, 0.0270, u) + 0.0075 * Math.sin(Math.PI * Math.min(1, u * 1.1)), front = (u) => axis(u)[0] + 0.0095, back = (u) => axis(u)[0] - 0.029 - 0.006 * Math.sin(Math.PI * u), box = [];
  for (const q of [-1, 1]) { const rows = []; for (let i = 0; i <= 24; i++) { const u = i / 24, y = L + 0.005 + BOX * u, w = wide(u), t = 0.010; rows.push([[q * (w - t), y, front(u)], [q * w, y, front(u) - 0.0015], [q * w, y, back(u)], [q * (w - t), y, back(u)]]); } box.push(loft(rows, { caps: true, flip: q < 0 })); }
  const floor = []; for (let i = 0; i <= 24; i++) { const u = i / 24, y = L + 0.005 + BOX * u, w = wide(u), b = back(u); floor.push([[-w, y, b + 0.010], [w, y, b + 0.010], [w * 0.8, y, b - 0.005], [-w * 0.8, y, b - 0.005]]); }
  g.add(mesh(merge([...box, loft(floor, { caps: true })]), neckWood), mesh(scroll(L), neckWood));
  // low strings on one side, high ones on the other; the outer ones nearest the nut
  const N = neck.N, lows = Math.ceil(N / 2);
  g.userData.pegs = neck.tuning.map((_, s) => {
    const low = s < lows, i = low ? s : N - 1 - s, m = low ? lows : N - lows, u = 0.17 + (m === 3 ? 0.27 : 0.40) * i + (low ? 0 : 0.18), z = axis(u)[0] - 0.007, y = L + 0.005 + BOX * u; g.add(machine(low ? -1 : 1, y, z, wide(u), brass));
    return [neck.x(s, L) * 0.55, y, z + 0.0062];
  });

  g.add(fingerboard(neck), bridge(neck, steel));
  // tailpiece over its cable, saddle, endpin block
  const tail = [], at = (u) => [mix(-0.200, -0.418, u), mix(-0.072, -0.262, u)], wt = Math.max(0.056, neck.bridgeW * 0.62);
  for (let i = 0; i <= 18; i++) { const u = i / 18, [y, z] = at(u), w = mix(wt, 0.022, Math.pow(u, 0.9)), b = 0.013, r = []; for (let j = 0; j <= 16; j++) { const s = j / 8 - 1; r.push([w * s, y, z + b * (1 - s * s)]); } r.push([w * 0.95, y, z - 0.008], [-w * 0.95, y, z - 0.008]); tail.push(r); }
  g.add(mesh(loft(tail, { caps: true, flip: true }), black));
  g.userData.tail = neck.tuning.map((_, s) => { const c = 2 * s / (N - 1) - 1, x = c * (wt - 0.013); g.add(mesh(new THREE.TorusGeometry(0.0042, 0.0016, 8, 18).rotateX(1.0).translate(x, -0.214, -0.0735 + 0.013 * (1 - (x / wt) ** 2)), black)); return [x, -0.210, -0.069 + 0.013 * (1 - (x / wt) ** 2)]; });
  const low = plate(0, 4, 4), under2 = plate(0, 0, -100);
  for (const q of [-1, 1]) g.add(mesh(bar([[q * 0.013, -0.412, -0.262], [q * 0.015, low[1] - 0.002, low[2] + 0.004], [q * 0.012, low[1] - 0.012, low[2] - 0.03], [q * 0.006, under2[1] - 0.008, under2[2]]], 0.0022), black));
  g.add(mesh(new THREE.BoxGeometry(0.060, 0.010, 0.016).applyMatrix4(new THREE.Matrix4().makeRotationX(A)).translate(low[0], low[1] + 0.002, low[2]), black));
  g.userData.pin = plate(0, 0, -100); g.userData.down = UP.map((x) => -x);
  g.add(mesh(turned(plate(0, 5, -100), g.userData.down, [[0, 0.024], [0.010, 0.024], [0.016, 0.018], [0.040, 0.016], [0.046, 0.012], [0.046, 0]]), black), mesh(turned(plate(0, -30, -100), g.userData.down, [[0, 0.0175], [0.012, 0.0175], [0.012, 0.014]]), steel));
  return g;
}
