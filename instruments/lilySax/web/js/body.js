// The saxophones as solid things: the bent tube with its bell, neck and mouthpiece, some thirty keys on their rods, the
// pearls, guards and braces. Everything stands where sax.js says; what moves is made as part of its key.
import * as THREE from 'three';
import { vec } from '../../../lilyShell/js/handsolve.js';
import { Maker, ball, bar, cylinder, lerp, matte, metal, nacre, plate, put, rounded, skin, turned, wire } from '../../../lilyFlute/web/js/wind/build3d.js';
import { mouthpiece } from '../../../lilyFlute/web/js/wind/reeds.js';
import { BELL } from './sax.js';
const { add, sub, mul, dot, cross, len, unit } = vec;

export const FINISHES = { gold: { label: 'Gold lacquer', tube: 'lacquer', key: 'lacquer' }, silver: { label: 'Silver', tube: 'silver', key: 'silver' }, black: { label: 'Black', tube: 'black', key: 'lacquer' } };

export function sax3d(sys, S) {
  const F = FINISHES[S.finish] || FINISHES.gold, { body, w, k, H, straight, bari, marks, neck, horn } = sys, { L, P, STACK, sh } = marks, { main, bow, rim, R } = body;
  const inside = metal(F.tube === 'black' ? 'lacquer' : F.tube, { side: THREE.DoubleSide }), mats = {
    key: metal(F.key), body: metal(F.tube), trim: metal(F.key), steel: metal('steel'), pad: matte(0x8a5a38, 0.7), dark: matte(0x050403, 1), pearl: nacre(), inside, cork: matte(0xb98a5a, 0.95), ebonite: new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15 }), reed: matte(0xd9b878, 0.62), brass: metal('gold'), felt: matte(0x2a1a14, 1), engrave: engraving(F.tube),
  };
  const m = new Maker(sys, mats), at = (s, phi, h = 0) => body.at(s, phi, h).p, nor = (s, phi) => body.at(s, phi).n, T = sys.touches, K = sys.keys;

  // ---- the tube
  const ringAt = (s, h, n = 72) => Array.from({ length: n }, (_, i) => at(s, BELL - i / n * 360, h)), steps = [];
  for (let s = 0; s < rim - 40 * w; s += s > main - 6 && s < main + bow + 6 ? bow / 26 : 14) steps.push(s); for (let i = 0; i <= 26; i++) steps.push(rim - 40 * w * (1 - i / 26));
  m.add(skin(steps.map((s) => ringAt(s, 0)), { open: true }), 'body').add(skin(steps.filter((s) => s > (straight ? main - 190 : main + bow * 0.5)).map((s) => ringAt(s, -0.7)).reverse(), { open: true }), 'inside');
  m.add(wire([...ringAt(rim, 0.5, 40), ringAt(rim, 0.5, 40)[0]], 1.9 * w ** 0.5, { n: 3, seg: 10, open: true }), 'trim');
  const deep = path(body, straight ? main - 190 : main + bow * 0.5); m.add(put(new THREE.CircleGeometry(R(straight ? main - 190 : main + bow * 0.5) - 0.8, 40).rotateX(-Math.PI / 2), deep.c, mul(deep.t, 1)), 'dark');
  const band = (s, wide, high, mat = 'trim') => { const e = 0.4; m.add(skin([[s - wide / 2, 0], [s - wide / 2 + e * 0.3, high * 0.8], [s - wide / 2 + e, high], [s + wide / 2 - e, high], [s + wide / 2 - e * 0.3, high * 0.8], [s + wide / 2, 0]].map(([x, h]) => ringAt(x, h, 64)), { open: true }), mat); };
  band(3, 6, 1.6); band(12, 3, 0.9);
  if (!straight) { for (const s of [main - 5, main + bow + 5]) { band(s, 11, 1.5); band(s - 5.5, 2, 2.3); band(s + 5.5, 2, 2.3); } guardPlate(m, sys); brace(m, sys); } else { band(main - 118, 4, 1.3); band(main - 40, 2, 0.8); }
  engraved(m, sys);
  neckAndMouth(m, sys, horn);

  // ---- holes and cups
  const big = (id, more = {}) => m.cupOf(id, { style: 'dome', r: K[id].pad.d / 2 + 2.6 * w ** 0.5, armW: 2.2 * w ** 0.6, ...more });
  for (const id of ['c5', 'c2', 'bis', 'a', 'g', 'fs', 'f', 'e', 'd', 'gs', 'fsA', 'eb', 'c', 'cs', 'b', 'bb', 'la', 'pd', 'peb', 'pf', 'se', 'sc', 'sbb', 'hfs', 'pip']) if (K[id]) big(id, id === 'pip' ? { r: 4.4 } : {});
  // the resonator in every pad would show only from inside; the guards of the big keys show from everywhere
  for (const id of ['c', 'b', 'bb', 'la', ...(straight ? [] : ['eb', 'cs'])]) if (K[id]) guard(m, sys, id);

  // ---- rods: posts on ribs, steel through sleeves
  const rib = (phi, a, z, wide = 6.5) => { const d = wide / R((a + z) / 2) * 28.6, rows = [a, a + 1, z - 1, z].map((s, i) => [[-d, -0.4], [-d, i % 3 ? 0.8 : 0], [0, i % 3 ? 0.9 : 0], [d, i % 3 ? 0.8 : 0], [d, -0.4]].map(([p, h]) => at(s, phi + p, h))); m.add(skin(rows.reverse()), 'trim'); };
  const posts = (phi, h, list, o) => m.posts(phi, h, list, { r: 2.5 * w ** 0.5, stem: 1.45 * w ** 0.5, foot: 3 * w ** 0.5, ...o }), sl = (id, r = 1.95) => K[id] && m.sleeve(id, { r: r * w ** 0.45 });
  const ends = (id, i) => K[id].rod.s?.[i];
  rib(STACK, ends('c5', 0) - 8, ends('g', 1) + 8); posts(STACK, sh, [ends('c5', 0) - 2, ends('c5', 1) + 2, ends('bis', 0) - 2, ends('g', 1) + 3]);
  rib(STACK, ends('fs', 0) - 8, ends('d', 1) + 8); posts(STACK, sh, [ends('fs', 0) - 3, ends('f', 1), ends('d', 1) + 3]);
  for (const id of ['c5', 'c2', 'bis', 'a', 'g', 'fs', 'f', 'e', 'd', 'fsA', 'eb', 'c', 'pd', 'peb', 'pf', 'pfl', 'ff', 'se', 'sc', 'sbb', 'hfs', 'pip']) sl(id);
  for (const id of ['sel', 'scl', 'sbl']) sl(id, 1.7); for (const id of ['gs', 'cs', 'b', 'bb', 'la', 'laT', 'csL', 'bL', 'bbL', 'oct']) sl(id, 1.8);
  posts(-82, sh + 2, [P(54), Math.min(main - 4, ends('eb', 1) + 3)]);
  const few = (id, phi, h, extra = []) => posts(phi, h, [ends(id, 0) - 2, ...extra, ends(id, 1) + 2], { r: 2.1 * w ** 0.5 });
  few('sel', K.sel.rod.phi, 9, [L(20), L(90)]); few('scl', K.scl.rod.phi, 9, [L(105)]); few('sbl', K.sbl.rod.phi, 9); few('hfs', -60, sh + 7, [L(110)]); few('fsA', STACK, sh + 7); few('pd', K.pd.rod.phi, 9); few('peb', K.peb.rod.phi, 10); few('pfl', K.pfl.rod.phi, 10); few('pf', 84, 9); few('pip', 150, 7);
  posts(38, 8, [L(68), L(102)], { r: 2.2 });
  // the long rods of the bell keys, held by posts from the body
  for (const id of ['gs', 'cs', 'b', 'bb', 'la']) if (K[id]) for (const p of [K[id].a, K[id].b, ...(id === 'gs' ? [] : [lerp(K[id].a, K[id].b, 0.5)])]) { const s = body.y0 - p[1]; if (s > main + 2) { m.add(ball(p, 2.4 * w ** 0.5), 'key'); continue; } const phi = Math.atan2(p[0], p[2]) / Math.PI * 180; m.add(cylinder(at(s, phi, -1), p, 1.5 * w ** 0.5), 'key').add(ball(p, 2.4 * w ** 0.5), 'key').add(put(turned([[3.2, 0], [3, 0.8], [1.6, 1.4]], 18), at(s, phi, -0.3), nor(s, phi)), 'key'); }
  // the forks that carry a side key's push over to its pad
  for (const [id, lv] of [['se', 'sel'], ['sc', 'scl'], ['sbb', 'sbl'], ['pf', 'pfl']]) { const a = K[id].b, b = K[lv].a; m.add(bar([[...a, 1.6, 1.1], [...lerp(a, b, 0.5), 1.5, 1.3], [...b, 1.6, 1.1]], nor(ends(lv, 0), -90)), 'key', { key: id }); }
  // links along the stacks: the bridge from right hand to left
  m.add(bar([[...at(ends('fs', 0) + 3, STACK + 16, sh - 1), 1.7, 0.9], [...at(L(84), STACK + 16, sh - 1), 1.7, 0.9], [...at(ends('bis', 1), STACK + 10, sh), 1.7, 0.9]], nor(L(70), STACK + 10)), 'key', { key: 'fs' });

  // ---- pearls
  for (const [id, key] of [['L1', 'c2'], ['L2', 'a'], ['L3', 'g'], ['Bis', 'bis'], ['fF', 'ff'], ['R1', 'f'], ['R2', 'e'], ['R3', 'd']]) pearl(m, sys, id, key);
  // ---- touches
  const V = (id, key, rows, o) => m.lever(key, rows, { touch: id, ...o }), t = T;
  // palm keys: long drops lying round the tube where the left palm rests
  for (const [id, key] of [['PD', 'pd'], ['PEb', 'peb'], ['PF', 'pfl']]) { const q = t[id], r = K[key].rod, s1 = r.s[1] - 4, pr = r.phi; V(id, key, [[s1, pr, r.h + 1, 2.2, 1.4], [lerp([s1], [q.s], 0.45)[0], (pr + q.phi) / 2, q.h - 1.5, 2.8, 1.4], [q.s - 4, q.phi, q.h - 1, 5.4, 1.3], [q.s + 5, q.phi + 2, q.h - 1, 6, 1.2], [q.s + 14, q.phi + 3, q.h - 2.4, 4.2, 1.1]]); }
  // side keys: a column of three flat paddles
  for (const [id, key] of [['SE', 'sel'], ['SC', 'scl'], ['SBb', 'sbl']]) { const q = t[id], r = K[key].rod; paddle(m, sys, id, key, 9.4, 7); m.lever(key, [[q.s, r.phi, r.h, 2.2, 1.3], [q.s, (r.phi + q.phi) / 2, (r.h + q.h) / 2, 2.4, 1.3], [q.s, q.phi, q.h - 2, 3, 1.2]], {}); }
  paddle(m, sys, 'HFs', 'hfs', 7.5, 3.6); m.lever('hfs', [[t.HFs.s, -60, sh + 7, 2, 1.2], [t.HFs.s, (t.HFs.phi - 60) / 2, (sh + 7 + t.HFs.h) / 2, 2, 1.2], [t.HFs.s, t.HFs.phi, t.HFs.h - 1.8, 2.4, 1]]);
  paddle(m, sys, 'FsA', 'fsA', 7.5, 3.6); m.lever('fsA', [[t.FsA.s, STACK, sh + 7, 2, 1.2], [t.FsA.s, (t.FsA.phi + STACK) / 2, (sh + 7 + t.FsA.h) / 2, 2, 1.2], [t.FsA.s, t.FsA.phi, t.FsA.h - 1.8, 2.4, 1]]);
  // right pinky: two broad plates with rollers between them
  for (const [id, key, d] of [['Eb', 'eb', -3], ['C', 'c', 3]]) { const q = t[id]; oval(m, sys, id, key, 8.6, 11.5, d); m.lever(key, [[q.s + d, -82, sh + 2, 2.6, 1.4], [q.s + d, -68, (sh + 2 + q.h) / 2 + 1, 3, 1.4], [q.s + d, q.phi - 6, q.h - 2, 4, 1.2]]); m.add(cylinder(at(q.s - d * 1.55, q.phi - 9, q.h - 1.2), at(q.s - d * 1.55, q.phi + 11, q.h - 1.2), 1.8), 'pearl', { key }); }
  // the table of the left pinky
  oval(m, sys, 'GS', 'gs', 6.5, 12.5, -2); arm2(m, sys, 'gs', t.GS); for (const [id, key] of [['Cs', 'csL'], ['B', 'bL'], ['Bb', 'bbL']]) { oval(m, sys, id, key, id === 'Bb' ? 5.4 : 5, id === 'Bb' ? 12.5 : 6.6, 0); arm2(m, sys, key, t[id]); const p = K[{ Cs: 'cs', B: 'b', Bb: 'bb' }[id]], q = K[key], a = q.b, u = Math.max(0, Math.min(1, (p.a[1] - a[1] + 6) / (p.a[1] - p.b[1]))), z = lerp(p.a, p.b, u + 0.01); m.add(bar([[...a, 1.5, 1.1], [...lerp(a, z, 0.5), 1.5, 1.1], [...z, 1.6, 1.2]], nor(L(90), 45)), 'key', { key: { Cs: 'cs', B: 'b', Bb: 'bb' }[id] }); }
  // front F: from the rod over to its pearl; the octave lever and the thumb rest behind
  octave(m, sys);
  if (bari) { const q = t.A; V('A', 'laT', [[L(38), 150, 10, 2.4, 1.4], [L(34), 160, 9.5, 3.4, 1.3], [q.s, q.phi, q.h - 1.2, 6, 1.2], [q.s - 9, q.phi + 4, q.h - 1.6, 5, 1.1]]); }
  // thumb hook, strap ring
  hook(m, sys);

  const out = m.weld(); out.breath = [add(neck.end, mul(neck.dir, mouthLength(horn) - 6)), 90 + 30 * w]; out.glow = []; out.tick = null;
  return out;
}
const path = (body, s) => body.path(s);
const mouthLength = (horn) => ({ soprano: 62, alto: 78, tenor: 88, baritone: 104 })[horn];

/** A pearl in its cup on an arm of the key. */
function pearl(m, sys, id, key) {
  const t = sys.touches[id], k = sys.keys[key], small = id === 'Bis' || id === 'fF', r = id === 'Bis' ? 4.6 : id === 'fF' ? 5.6 : 8 * Math.min(1.1, sys.w ** 0.5), n = t.n, p = add(t.p, mul(n, -1.5)), o = { key };
  m.add(put(turned(rounded([[0, -3.2], [r * 0.8, -3.2], [r + 1.1, -1.4], [r + 1.1, 1.2], [r + 0.1, 1.2], [r + 0.1, 0]], 0.3), 32), p, n), 'key', o);
  m.add(put(turned([[r, -0.6], [r, 0.7], [r * 0.9, 1.25], [r * 0.65, 1.2], [r * 0.3, 1.05], [0, 1]], 32), p, n), 'pearl', { key, touch: id });
  const a = m.foot(key, p), b = add(p, mul(n, -3.4)), d = sub(b, a), up = add(a, mul(n, Math.max(1, dot(d, n) * 0.55)));
  m.add(bar([[...a, 2.4, 1.5], [...lerp(up, b, 0.35), small ? 1.8 : 2.3, 1.4], [...b, small ? 2 : 3, 1.2]], n), 'key', o);
}
/** A flat oblong touch: half length along the tube, half width round it. */
function paddle(m, sys, id, key, a, b) { const t = sys.touches[id], c = 0.8; m.add(plate([[-b * c, -a], [b * c, -a], [b, -a * c], [b, a * c], [b * c, a], [-b * c, a], [-b, a * c], [-b, -a * c]], 2.2, add(t.p, mul(t.n, -1.1)), t.n, [0, 1, 0], { smooth: false, soft: 0.6 }), 'key', { key, touch: id }); }
function oval(m, sys, id, key, a, b, shift) { const t = sys.touches[id], c = add(t.p, [0, -shift, 0]); m.add(plate(Array.from({ length: 12 }, (_, i) => { const g = i / 12 * 6.2832, x = Math.cos(g), y = Math.sin(g); return [Math.sign(x) * Math.abs(x) ** 0.75 * b, Math.sign(y) * Math.abs(y) ** 0.7 * a]; }), 2.4, add(c, mul(t.n, -1.2)), t.n, [0, 1, 0], { soft: 0.7 }), 'key', { key, touch: id }); }
function arm2(m, sys, key, t) { const p = add(t.p, mul(t.n, -2.4)), a = m.foot(key, p); m.add(bar([[...a, 2.4, 1.3], [...add(lerp(a, p, 0.5), mul(t.n, 1)), 2.4, 1.3], [...p, 3.4, 1.1]], t.n), 'key', { key }); }

/** A guard over a big key: feet on the tube, three arms and a ring with the felt that stops the cup. */
function guard(m, sys, id) {
  const { pad } = sys.keys[id], n = pad.n, r = pad.d / 2, y = [0, 1, 0], u = unit(sub(y, mul(n, dot(y, n)))), v = cross(n, u), hi = 13.5 + 2.5 * sys.w, foot = r + 8 * sys.w ** 0.5, p = (a, d, h) => add(add(pad.p, mul(n, h)), add(mul(u, Math.cos(a) * d), mul(v, Math.sin(a) * d))), b = sys.w ** 0.4;
  // how far down the round tube is at the feet
  const drop = -(pad.h ?? sys.marks.c) - foot * foot / (2 * sys.body.R(1e3)) - 0;
  for (const a of [0.35, 2.45, 4.55]) {
    const low = p(a, foot, Math.max(-24, drop)), mat = 'trim'; m.add(bar([[...p(a, foot, Math.max(-24, drop)), 3 * b, 1 * b], [...p(a, foot + 0.6, hi * 0.35), 2.2 * b, 1.1 * b], [...p(a, foot - 1.5, hi * 0.8), 2.1 * b, 1.1 * b], [...p(a, foot * 0.72, hi), 2.2 * b, 1 * b], [...p(a, r * 0.36, hi), 2.4 * b, 1 * b]], [...p(a, 1, 0)].map((x, i) => x - pad.p[i]).map((x, i) => x + n[i] * 0.9)), mat);
    m.add(ball(low, 2.6 * b), mat);
  }
  m.add(put(turned(rounded([[r * 0.24, -1], [r * 0.46, -1], [r * 0.46, 1.4], [r * 0.24, 1.4], [r * 0.24, -1]], 0.4), 32), p(0, 0, hi), n), 'trim').add(put(turned([[0, -3.6], [r * 0.2, -3.4], [r * 0.22, 0], [r * 0.2, 1.8], [0, 2.2]], 24), p(0, 0, hi), n), 'felt');
}

/** The plate that saves the bottom of the bow from knocks. */
function guardPlate(m, sys) {
  const { body } = sys, { main, bow } = body, rows = []; for (let i = 0; i <= 14; i++) { const u = i / 14, s = main + bow * (0.16 + 0.68 * u), half = 52 * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.06 + 0.88 * u))) ** 0.45; rows.push(Array.from({ length: 11 }, (_, j) => { const q = j / 10 * 2 - 1, e = i === 0 || i === 14 || j === 0 || j === 10 ? 0 : 1.3; return body.at(s, BELL + 180 - q * half, e).p; })); }
  const all = rows.map((r) => [...r, ...r.map((p, j) => p).reverse()]); m.add(skin(all, { open: true }), 'trim');
}
/** The ring that ties bell to body. */
function brace(m, sys) {
  const { body, w } = sys, s = body.main - (body.rim - body.main - body.bow) * 0.3, s2 = body.main + body.bow + (body.main - s), a = body.at(s, BELL).p, b = body.at(s2, BELL).p, mid = lerp(a, b, 0.5), d = len(sub(b, a)), r = Math.max(5, d / 2 - 3), n = [Math.cos(BELL / 57.3), 0, -Math.sin(BELL / 57.3)], u = unit(sub(b, a));
  m.add(wire(Array.from({ length: 25 }, (_, i) => { const g = i / 24 * 6.2832; return add(mid, add(mul(u, Math.cos(g) * r), [0, Math.sin(g) * r * 1.1, 0])); }), 2 * w ** 0.5, { n: 3, open: true }), 'trim');
  for (const [p, q] of [[a, add(mid, mul(u, -r))], [b, add(mid, mul(u, r))]]) m.add(cylinder(p, q, 2.6 * w ** 0.5), 'trim').add(put(turned([[7 * w ** 0.5, -0.6], [6.6 * w ** 0.5, 1], [2.6, 2]], 24), p, sub(q, p)), 'trim'); void n;
}

/** Neck, its octave key with the long loop, cork, mouthpiece, reed and ligature. */
function neckAndMouth(m, sys, horn) {
  const { neck, w, body } = sys, { row, dir, end, up, wide, j } = neck, r0 = row[row.length - 1][3], q = w ** 0.5;
  m.add(wire(row.map((r) => r.slice(0, 3)), row.map((r) => r[3]), { n: 10, seg: 40, open: true }), 'body');
  const collar = (i, wideness, extra) => { const p = row[i].slice(0, 3), t = i ? unit(sub(row[i].slice(0, 3), row[i - 1].slice(0, 3))) : [0, 1, 0]; m.add(put(turned(rounded([[row[i][3] - 1, -wideness], [row[i][3] + extra, -wideness], [row[i][3] + extra, wideness], [row[i][3] - 1, wideness]], 0.5), 48), p, t), 'trim'); };
  m.add(put(turned(rounded([[row[0][3] - 1, -7], [row[0][3] + 2.6, -7], [row[0][3] + 2.6, 7], [row[0][3] - 1, 7]], 0.8), 48), add(row[0].slice(0, 3), [0, 6, 0]), [0, 1, 0]), 'trim');
  if (horn !== 'soprano') { const b = add(row[0].slice(0, 3), add([0, 6, 0], mul(neck.back, row[0][3] + 5))); m.add(cylinder(add(b, mul(wide, -7)), add(b, mul(wide, 7)), 2.6), 'trim').add(put(turned(rounded([[0, 0], [5.4, 0], [5.4, 3], [0, 3.4]], 0.6), 20), add(b, mul(wide, 7)), wide), 'trim').add(cylinder(add(b, mul(neck.back, -4)), b, 2.4), 'trim'); }
  if (horn === 'baritone') for (const i of [3, 7, 10, 13]) collar(i, 3, 1.2);
  collar(row.length - 1, 1.6, 0.9);
  const S1 = { soprano: 8.6, alto: 12, tenor: 13.2, baritone: 15.2 }[horn], tip = { soprano: 6.4, alto: 8, tenor: 8.8, baritone: 9.8 }[horn];
  m.add(cylinder(end, add(end, mul(dir, 16)), r0 + 1.1, r0 + 0.7, 40), 'cork');
  mouthpiece(m, { from: add(end, mul(dir, 8)), dir, up, wide, long: mouthLength(horn) - 8, r: S1, tip });

  // the key of the upper pip: a cup over the pip, an arm along the neck and the loop round it, all one piece on a hinge
  const key = { key: 'pip2' }, pip = neck.pip, pj = row[j].slice(0, 3), kq = sys.keys.pip2; m.cupOf('pip2', { style: 'dome', r: 4.3, arm: false, tone: 'trim' }); m.sleeve('pip2', { r: 1.9 });
  const above = (p, h) => add(p, mul(up, h)), rodTop = above(lerp(kq.a, kq.b, 0.5), row[j][3] + 4.5);
  m.add(bar([[...add(pip.p, mul(up, 5.2)), 1.8, 0.9], [...above(lerp(pip.p, rodTop, 0.5), 4.6), 1.9, 1.2], [...rodTop, 2.4, 1.4]], up), 'key', key);
  for (const z of [-1, 1]) m.add(wire([rodTop, add(rodTop, mul(wide, z * row[j][3] * 0.8)), add(pj, mul(wide, z * (row[j][3] + 4.4)))], 1.5, { n: 6 }), 'key', key);
  // loop: from the hinge back along the bend to the receiver, where the lever on the body pushes it
  if (horn !== 'soprano') { const loop = (z) => { const pts = []; for (let i = j; i >= (horn === 'baritone' ? j - 3 : 1); i--) { const p = row[i].slice(0, 3), t = unit(sub(row[Math.min(row.length - 1, i + 1)].slice(0, 3), row[Math.max(0, i - 1)].slice(0, 3))), o = unit(cross(wide, t)); pts.push(add(add(p, mul(wide, z * (row[i][3] + 4))), mul(o, 0))); } return pts; }; const A = loop(1), B = loop(-1), last = horn === 'baritone' ? j - 3 : 1, e = row[last].slice(0, 3), t = unit(sub(row[last + 1].slice(0, 3), row[last].slice(0, 3))), back = unit(sub(neck.back, mul(t, dot(neck.back, t)))), rr = row[last][3] + 4; const half = Array.from({ length: 9 }, (_, i) => { const g = i / 8 * Math.PI; return add(e, add(mul(wide, Math.cos(g) * rr), mul(back, Math.sin(g) * rr))); }); m.add(wire([...A, ...half.slice(1), ...B.reverse().slice(1)], 1.35, { n: 5 }), 'key', key); }
}

/** Behind: the rest of the left thumb with the octave lever round it, and the pin that reaches the neck. */
function octave(m, sys) {
  const { marks, body } = sys, { L } = marks, t = sys.touches.T, rest = body.at(L(18), 184, 3.4);
  m.add(put(turned(rounded([[0, -3.6], [7.4, -3.6], [8, 0], [7.2, 0.6]], 0.4), 32), rest.p, rest.n), 'key').add(put(turned([[7, 0], [6.8, 0.8], [5, 1.5], [0, 1.8]], 32), rest.p, rest.n), 'pearl');
  m.lever('oct', [[L(-6), 182, 6.6, 3, 1.4], [L(-1), 182, 5.6, 5.5, 1.3], [L(5), 182, 4.6, 9, 1.2], [L(9), 182, 4, 8, 1]], { touch: 'T' });
  m.lever('oct', [[L(-6), 160, 6.6, 2.2, 1.3], [L(-20), 156, 7, 2, 1.3], [L(-34), 152, 7.5, 1.6, 1.2]]);
  for (const phi of [148, 217]) { const a = body.at(L(-6), phi); m.add(cylinder(add(a.p, mul(a.n, -1)), add(a.p, mul(a.n, 6)), 1.5), 'key').add(ball(add(a.p, mul(a.n, 6)), 2.3), 'key'); void t; }
  // a rod up the back carries the push to the ring of the neck
  if (sys.keys.octL) { m.sleeve('octL', { r: 1.7 }); m.posts(168, 6.5, [14, L(-28)], { r: 2.2, stem: 1.3, foot: 3 }); m.add(wire([body.at(18, 168, 6.5).p, body.at(14, 176, 8).p, body.at(4, 181, 7).p, add(body.at(0, 181, 6.5).p, [0, 12, 0])], 1.4, { n: 6 }), 'key', { key: 'octL' }).add(wire([body.at(L(-32), 168, 6.5).p, body.at(L(-32), 158, 9).p, body.at(L(-26), 154, 8).p], 1.4, { n: 5 }), 'key', { key: 'octL' }); }
}
/** The hook over the right thumb and the ring for the strap. */
function hook(m, sys) {
  const { marks, body, w } = sys, { P, LH, RH } = marks, s = P(-26), at = (d, phi, h) => body.at(s + d, phi, h).p;
  m.add(bar([[...at(12, 180, 0.6), 7, 1.2], [...at(-10, 180, 0.6), 6, 1.2]], body.at(s, 180).n), 'trim');
  m.add(bar([[...at(-10, 180, 1.4), 6, 1.4], [...at(-13, 181, 8), 6, 1.4], [...at(-12.5, 184, 18), 6.4, 1.4], [...at(-6, 188, 24), 6, 1.3], [...at(2, 190, 25), 4.6, 1.2]], [body.at(s - 11, 180, 0), body.at(s - 11, 180, 0), body.at(s - 11, 184, 0), body.at(s, 184, 0), body.at(s, 184, 0)].map((q, i) => (i < 3 ? [0, 1, 0] : q.n))), 'brass');
  const r = body.at((LH + RH) / 2 + 6, 180, 0), c = add(r.p, mul(r.n, 9 * w ** 0.3)); m.add(wire(Array.from({ length: 21 }, (_, i) => { const g = i / 20 * 6.2832; return add(c, add([0, Math.cos(g) * 7, 0], mul(r.n, Math.sin(g) * 7))); }), 1.9, { n: 3, open: true }), 'brass').add(put(turned([[7, -0.4], [6.6, 1.2], [3, 2.6]], 24), r.p, r.n), 'trim');
}

/** Engraving: leaves and scrolls cut into the front of the bell, as a thin skin a hair above it. */
function engraved(m, sys) {
  const { body, straight } = sys; if (straight) return;
  const a = body.main + body.bow + 24 * sys.w, b = body.rim - 20 * sys.w, span = 62, nU = 26, nV = 40, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nV; j++) for (let i = 0; i <= nU; i++) { const u = i / nU, v = j / nV; pos.push(...body.at(a + (b - a) * v, BELL + 180 - 18 + (u - 0.5) * 2 * span, 0.12).p); uv.push(u, v); if (i < nU && j < nV) { const q = j * (nU + 1) + i; idx.push(q, q + nU + 1, q + 1, q + 1, q + nU + 1, q + nU + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); m.add(g, 'engrave');
}
function engraving(tube) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 1024; const x = c.getContext('2d'); let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.strokeStyle = '#fff'; x.lineCap = 'round';
  const leaf = (px, py, a, l) => { x.save(); x.translate(px, py); x.rotate(a); x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.3, -l * 0.34, l * 0.8, -l * 0.26, l, 0); x.bezierCurveTo(l * 0.8, l * 0.2, l * 0.3, l * 0.28, 0, 0); x.moveTo(0, 0); x.lineTo(l * 0.92, 0); x.stroke(); x.lineWidth = 1.2; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(l * i / 10, 0); x.lineTo(l * (i / 10 + 0.1), -l * 0.15 * Math.sin(i / 9 * 3)); x.moveTo(l * i / 10, 0); x.lineTo(l * (i / 10 + 0.1), l * 0.13 * Math.sin(i / 9 * 3)); x.stroke(); } x.restore(); };
  const vine = (px, py, a, turnBy, steps, side) => { let X = px, Y = py, A = a; x.lineWidth = 3; for (let i = 0; i < steps; i++) { const nx = X + Math.cos(A) * 15, ny = Y + Math.sin(A) * 15; x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke(); if (i % 5 === 2) leaf(nx, ny, A - side * (i % 2 ? 1 : -0.9), 46 + rnd() * 26); X = nx; Y = ny; A += turnBy * (1 + i / steps * 2.4); } };
  for (const m of [1, -1]) { vine(384, 860, -Math.PI / 2 + m * 0.5, m * 0.028, 44, m); vine(384 + m * 60, 520, -Math.PI / 2 + m * 0.9, -m * 0.06, 28, -m); vine(384 + m * 30, 300, -Math.PI / 2 + m * 0.3, m * 0.07, 22, m); }
  for (let i = 0; i < 8; i++) leaf(384, 440, i / 8 * 6.2832, 74); for (let i = 0; i < 8; i++) leaf(384, 440, (i + 0.5) / 8 * 6.2832, 44); x.lineWidth = 3; x.beginPath(); x.arc(384, 440, 13, 0, 7); x.stroke();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ color: tube === 'black' ? 0xd9a04a : tube === 'silver' ? 0x6e6e72 : 0x7a4a14, metalness: 0.9, roughness: 0.5, alphaMap: t, transparent: true, opacity: 0.75, depthWrite: false });
}
