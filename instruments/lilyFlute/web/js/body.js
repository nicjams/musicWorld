// The flute and the piccolo as solid things: tube, lip plate, keywork. Everything stands where flute.js says; what
// moves is made as part of its key (wind/build3d.js), so the rods, arms and cups turn as they do on the instrument.
import * as THREE from 'three';
import { vec } from '../../../lilyShell/js/handsolve.js';
import { Maker, ball, bar, blackwood, cylinder, matte, metal, put, rounded, skin, turned, wire } from './wind/build3d.js';
const { add, sub, mul } = vec;

export const FINISHES = { silver: { label: 'Silver', tube: 'silver', key: 'silver', lip: 'silver' }, gold: { label: 'Gold', tube: 'gold', key: 'gold', lip: 'gold' }, wood: { label: 'Wood', tube: null, key: 'silver', lip: null } };

export function flute3d(sys, S) {
  const F = FINISHES[S.finish] || FINISHES.silver, wood = !F.tube, body = wood ? blackwood(0x2a1b14) : metal(F.tube), { k, w, P, long, head, small } = sys;
  const mats = { key: metal(F.key), body, trim: metal(F.key), steel: metal('steel'), pad: matte(0xd9b98a, 0.75), dark: matte(0x050505, 1), hole: new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }), lip: wood ? body : metal(F.lip), glow: new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 1, emissive: 0xa9d8ff, emissiveIntensity: 0 }) };
  const m = new Maker(sys, mats), at = (s, phi, h = 0) => sys.body.at(s, phi, h).p, R = sys.body.R, y = (s) => sys.body.y0 - s;
  const tube = (s0, s1, extra = 0, mat = 'body', n = 30) => m.add(turned(Array.from({ length: n + 1 }, (_, i) => { const s = s1 + (s0 - s1) * i / n; return [R(s) + extra, y(s)]; }), 72), mat);
  const ring = (s, wide, high, mat = 'trim') => m.add(turned(rounded([[R(s) - 1, y(s) - wide / 2], [R(s) + high, y(s) - wide / 2], [R(s) + high, y(s) + wide / 2], [R(s) - 1, y(s) + wide / 2]], 0.4), 64), mat);

  // ---- the tube: head, barrel, body, foot
  tube(2, long); tube(long - 0.4, long, -1.2, 'dark', 2);
  m.add(turned([[R(long) - 0.8, y(long)], [R(long) + 0.9, y(long)], [R(long) + 1.2, y(long) + 1.4], [R(long) + 0.4, y(long) + 3], [R(long) - 0.2, y(long) + 3.2]], 64), 'trim');
  m.add(new THREE.CircleGeometry(R(long) - 0.6, 48).rotateX(Math.PI / 2).translate(0, y(long) + 0.6, 0), 'dark');
  m.add(turned(rounded([[R(0) - 0.6, y(5)], [R(0) + 0.8, y(5)], [R(0) + 0.8, y(3)], [R(0) + 0.1, y(1.6)], [R(0) + 0.1, y(-2.5)], [R(0) - 1.6, y(-5)]], 0.7), 64), 'trim').add(turned([[R(0) - 1.6, y(-5)], [R(0) * 0.55, y(-5.9)], [0, y(-6.2)]], 48), 'trim');
  const bar0 = head + 96 * k, bar1 = head + 134 * k;
  tube(bar0, bar1, 1.1, wood ? 'body' : 'trim', 6); for (const s of [bar0, bar0 + 3.2, bar1 - 3.2, bar1]) ring(s, 1.7, 1.75);
  if (!small) { const f = P(474); tube(f - 3, f + 9, 0.8, wood ? 'body' : 'trim', 3); for (const s of [f - 3, f + 3, f + 9]) ring(s, 1.5, 1.4); }
  // a strip under the ribs that carry the posts
  for (const [a, b, phi] of [[222, 474, sys.MAIN], [482, small ? 508 : sys.foot === 'B' ? 612 : 572, sys.FOOT]]) m.add(strip(sys, P(a), P(b), phi, 5 * w), 'trim');

  // ---- lip plate: a saddle round the tube with the hole blown across
  lipPlate(m, sys, head, small ? 0.62 : 1);

  // ---- keys
  const cupR = (id, extra = 2) => sys.keys[id].pad.d / 2 + extra * w, open = (id) => (sys.open ? { style: 'ring', hole: 3.4 } : {});
  const K = (id, more = {}) => { m.cupOf(id, { r: cupR(id), armW: 1.75 * w, ...more }); };
  K('csm', { r: cupR('csm', 1.7) }); K('b'); K('bb', { ...open('bb'), touch: 'L2' }); K('a'); K('g2', { ...open('g2'), touch: 'L3' }); K('g'); K('fs', { ...open('fs'), touch: 'R1' }); K('f', { ...open('f'), touch: 'R2' }); K('e', { ...open('e'), touch: 'R3' });
  K('gs'); K('th'); K('ds'); K('trd', { r: cupR('trd', 1.5) }); K('trds', { r: cupR('trds', 1.5) }); if (!small) { K('d'); K('cs'); if (sys.foot === 'B') K('c'); }
  // the left index finger has a cup of its own that covers no hole: it works the small C-sharp hole above it
  const T = sys.touches, L1 = T.L1, c1 = add(L1.p, mul(L1.n, -3.3 * w));
  m.add(put(turned(rounded([[0, -0.6], [7.6 * w, -0.4], [8.2 * w, 0.4], [8.2 * w, 2.2 * w], [6.6 * w, 3.3 * w]], 0.3).concat([[4.8 * w, 3.0 * w], [2 * w, 2.7 * w], [0, 2.6 * w]]), 48), c1, L1.n), 'key', { key: 'csm', touch: 'L1' });
  arm(m, sys, 'csm', add(c1, mul(L1.n, 2 * w)), 7.6 * w, 1.75 * w);
  // sleeves on the main rod, a collar at each end; the rods of the trill keys run outside
  for (const id of ['csm', 'b', 'bb', 'g', 'fs', 'f', 'e', 'th', 'ds', 'd', 'cs', 'c']) if (sys.keys[id]) m.sleeve(id, { r: 1.75 * w, gap: 0.4 });
  const rodAt = (s, phi, h) => at(P(s), phi, h * w), { MAIN, H, BACK, HB, FOOT, HF } = sys;
  m.sleeve('a', { a: rodAt(317, MAIN, H), b: rodAt(338, MAIN, H), r: 1.75 * w }); m.sleeve('g2', { a: rodAt(340, MAIN, H), b: rodAt(353, MAIN, H), r: 1.75 * w }); m.sleeve('gs', { a: rodAt(354, MAIN, H), b: rodAt(363.5, MAIN, H), r: 1.75 * w });
  const posts = (phi, h, list, r = 2.3) => m.posts(phi, h * w, list.map(P), { r: r * w, stem: 1.25 * w, foot: 2.5 * w });
  posts(MAIN, H, [225.5, 270.5, 316, 364, 415.4, 472.5]); posts(BACK, HB, [184, 262, 330, 402, 450], 2.0); posts(FOOT, HF, small ? [480, 507] : [479.5, 507.6, 536, sys.foot === 'B' ? 609 : 571]); posts(-128, 5, [245.5, 287]);
  m.add(cylinder(rodAt(184, BACK, HB), rodAt(450, BACK, HB), 1.35 * w), 'key');
  m.add(cylinder(rodAt(225, MAIN, H), rodAt(473, MAIN, H), 0.9 * w), 'steel').add(cylinder(rodAt(479, FOOT, HF), rodAt(small ? 508 : sys.foot === 'B' ? 609 : 571, FOOT, HF), 0.9 * w), 'steel').add(cylinder(rodAt(245, -128, 5), rodAt(287, -128, 5), 0.9 * w), 'steel');
  // links between keys: little bridges beside the rod, where one key pushes the next
  for (const s of [295, 387, 415, 444]) m.add(bar([[...rodAt(s - 3.5, MAIN - 16, H - 0.6), 1.3 * w, 0.7 * w], [...rodAt(s + 3.5, MAIN - 16, H - 0.6), 1.3 * w, 0.7 * w]], [0, 0, 1]), 'key');

  // ---- levers with their touches
  const L = (id, touch, rows, more) => m.lever(id, rows.map(([s, phi, h, a, b]) => [P(s), phi, h * w, a * w, b * w]), { touch, ...more });
  L('gs', 'GS', [[361.5, MAIN, H + 0.4, 1.5, 1.1], [362.4, -36, 6.4, 1.3, 1.1], [362.6, 0, 5.4, 1.25, 1.0], [361.6, 28, 5.4, 1.6, 0.9], [358.5, 48, 5.7, 3.6, 0.8], [354, 62, 5.7, 5.2, 0.75], [348, 72, 5.4, 3.6, 0.7]]);
  for (const [id, t, s, sl] of [['trd', 'TrD', 415.5, 421], ['trds', 'TrDs', 444.3, 448], ['shb', 'ShBb', 388.3, 394]]) if (sys.keys[id]) {
    L(id, t, [[sl, BACK, HB + 0.8, 1.4, 1.1], [s + 1.2, -62, 8.4, 1.3, 1.0], [s, -44, 8.6, 1.5, 1.0], [s, -26, 6.9, 2.6, 0.9], [s, -13, 5.9, 2.9, 0.7]]);
    m.add(cylinder(rodAt(sl - 5, BACK, HB), rodAt(sl + 2, BACK, HB), 1.95 * w), 'key', { key: id });
  }
  L('ds', 'Eb', [[496, FOOT, HF + 0.8, 1.6, 1.2], [494.5, -30, 7.4, 2.0, 1.1], [491, -46, 7.7, 4.0, 0.9], [486, -57, 7.7, 5.6, 0.8], [479.5, -64, 7.2, 4.2, 0.75]]);
  if (!small) {
    L('d', 'Cs', [[520, FOOT, HF + 0.8, 1.5, 1.2], [512, -26, 7.6, 1.6, 1.1], [505, -40, 7.9, 2.6, 0.9], [502.6, -53, 7.9, 4.0, 0.85], [501, -67, 7.5, 3.6, 0.8]]);
    roller(m, sys, 'cs', 'C', P(511), P(546), w); if (sys.foot === 'B') roller(m, sys, 'bl', 'B', P(518.6), P(534), w);
  }
  // the thumb: the long flat B key, and beside it toward the head the B-flat lever
  L('th', 'TB', [[281, -128, 5.2, 2.0, 1.2], [280.5, -150, 5.6, 3.4, 1.1], [279, -168, 5.1, 5.6, 0.9], [274, -181, 5.0, 6.6, 0.8], [268.5, -184, 4.7, 5.0, 0.75]].map(([s, p, ...r]) => [s, p, ...r]));
  L('thb', 'TBb', [[250, -128, 5.2, 1.6, 1.2], [251, -150, 5.8, 2.4, 1.0], [253, -170, 4.7, 4.2, 0.85], [255, -186, 4.6, 4.6, 0.75], [257.5, -196, 4.4, 3.2, 0.7]]);

  const out = m.weld(); out.breath = [at(head, 0, 12), 110]; out.glow = [mats.glow];
  return out;
}

/** An arm from the rod of a key to the rim of a cup at p. */
function arm(m, sys, id, p, r, wide) {
  const a = m.foot(id, p), d = sub(p, a), f = 1 - r / Math.hypot(...d);
  m.add(bar([[...a, wide, 1.2], [...add(a, mul(d, f * 0.5)), wide * 0.8, 1.1], [...add(a, mul(d, f)), wide * 1.2, 0.9], [...add(a, mul(d, Math.min(0.9, f + 0.12))), wide * 0.7, 0.4]], sys.touches.L1.n), 'key', { key: id });
}
/** A roller for the right pinky, on an arm from the foot rod. */
function roller(m, sys, key, touch, s, from, w) {
  const at = (s, phi, h) => sys.body.at(s, phi, h).p, o = { key, touch }, H = sys.HF, F = sys.FOOT;
  m.add(cylinder(at(s, -46, 6.6 * w), at(s, -68, 6.6 * w), 2.7 * w, 2.7 * w, 24), 'key', o).add(ball(at(s, -46, 6.6 * w), 1.2 * w), 'key', o).add(ball(at(s, -68, 6.6 * w), 1.2 * w), 'key', o);
  m.add(bar([[...at(from, F, H + 0.8), 1.4 * w, 1.1 * w], [...at((from + s) / 2, F - 4, H + 2), 1.3 * w, 1.1 * w], [...at(s + 4, F - 12, H + 2.4), 1.3 * w, 1 * w], [...at(s, -40, 7), 1.7 * w, 0.8 * w]], [0, 0, 1]), 'key', { key });
}
/** A strip of metal lying on the tube. */
function strip(sys, s0, s1, phi, wide) {
  const a = wide / sys.body.R(s0) * 57.3 / 2, rings = [];
  for (const s of [s0, s0 + 0.5, s1 - 0.5, s1]) { const e = s === s0 || s === s1 ? 0.05 : 0.7; rings.push([[-a, -0.3], [-a, e], [-a / 2, e], [0, e], [a / 2, e], [a, e], [a, -0.3]].map(([d, h]) => sys.body.at(s, phi + d, h).p)); }
  return skin(rings.reverse());
}

/** The lip plate: an oval saddle, thicker toward the chin side, and in it the oval hole with its little chimney. */
function lipPlate(m, sys, s0, k) {
  const { body } = sys, R = body.R(s0), long = 25 * k, wide = 82, center = -14, n = 64, rows = 22, hole = [6.1 * k, 5.1 * k], up = 4.6 * k;
  // u, v on the plate -> a point: u along the tube, v round it
  const shell = (u, v) => { const e = Math.max(0, 1 - (u / long) ** 2 - (v / wide) ** 2), h = 0.4 + up * Math.min(1, e * 1.7) ** 0.7 - 0.9 * k * Math.exp(-((v - 40) ** 2) / 300); return body.at(s0 - u, center + v, h).p; };
  const vh = -center, rings = [];
  for (let i = 0; i <= rows; i++) {
    const g = i / rows, q = g ** 1.25; rings.push(Array.from({ length: n }, (_, j) => { const a = j / n * Math.PI * 2, in_ = [Math.cos(a) * hole[0], Math.sin(a) * hole[1] / R * 50], ou = [Math.cos(a) * long * 0.999, Math.sin(a) * wide * 0.999]; return shell(in_[0] + (ou[0] - in_[0]) * q, vh * (1 - q) + in_[1] * (1 - q) + ou[1] * q); }));
  }
  m.add(skin(rings, { open: true }), 'lip');
  const rim = rings[0], low = rim.map((p, j) => { const a = j / n * Math.PI * 2; return body.at(s0 - Math.cos(a) * hole[0] * 0.94, center + vh + Math.sin(a) * hole[1] / R * 46, 0.35).p; });
  m.add(skin([low, rim], { open: true }), 'hole').add(skin([low.map((p) => add(p, [0, 0, -0.2])), low], {}), 'glow');
  m.add(wire([...rim, rim[0]].filter((_, i) => i % 4 === 0), 0.28 * k, { n: 3, seg: 6 }), 'lip');
}
