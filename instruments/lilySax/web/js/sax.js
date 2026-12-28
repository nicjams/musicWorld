// The saxophones in numbers: the bent cone of each, the holes along it, what opens and closes them, where the fingers
// go, and the fingering chart (which is the same for all four: only the pitch that sounds is different). Plain math,
// runs in node.
//
// The holes stand where acoustics puts them: the hole that sounds a note is 0.905 of that note's half wavelength from
// the point the cone would come to, a factor set by an alto's measured length and the spacing of its keys (README).
// So one table of written notes gives all four horns their sizes. Frame and units as in lilyFlute/web/js/wind/mech.js.
import { build, readChart } from '../../../lilyFlute/web/js/wind/mech.js';
import { vec } from '../../../lilyShell/js/handsolve.js';
const { add, mul, sub, unit } = vec, RAD = Math.PI / 180;

/** up: how far the written note is above the one that sounds; low: lowest written note; top, bottom: radius of the body where the neck goes in and where the bow starts; rim: of the bell. */
export const HORNS = {
  soprano: { label: 'Soprano', key: 'B♭', up: 2, program: '64', low: 58, top: 9, bottom: 18.6, rim: 46, pads: 0.64, gap: 158, straight: true, says: 'Soprano in B♭: sounds a whole step lower than written.' },
  alto: { label: 'Alto', key: 'E♭', up: 9, program: '65', low: 58, top: 12.4, bottom: 27.8, rim: 61, pads: 1, gap: 237, says: 'Alto in E♭: sounds a major sixth lower than written.' },
  tenor: { label: 'Tenor', key: 'B♭', up: 14, program: '66', low: 58, top: 14, bottom: 34, rim: 77, pads: 1.14, gap: 280, says: 'Tenor in B♭: sounds a major ninth lower than written.' },
  baritone: { label: 'Baritone', key: 'E♭', up: 21, program: '67', low: 57, top: 18.5, bottom: 45, rim: 95, pads: 1.42, gap: 335, says: 'Baritone in E♭, with low A: sounds an octave and a sixth lower than written.' },
};
const TOP = 310, BOW = 536;                                                 // alto: from the tip of the cone to the top of the body; the straight part of the body
export const BELL = 45;                                                     // the bell stands this far round from the finger keys, toward the player's left

export function sax(S = {}) {
  const horn = HORNS[S.horn] ? S.horn : 'alto', H = HORNS[horn], k = 2 ** ((H.up - 9) / 12), straight = !!H.straight, w = H.pads, bari = horn === 'baritone';
  const hz = (m) => 440 * 2 ** ((m - H.up - 69) / 12), at = (m) => 0.905 * 346000 / (2 * hz(m)) - TOP * k;     // from the top of the body to the hole of written note m
  const main = straight ? at(57.2) : BOW * k, bend = straight ? 0 : { alto: 47, tenor: 58, baritone: 72 }[horn], bow = Math.PI * bend, rim = straight ? at(57.05) : Math.max(at(H.low - 1) * 0.985, main + bow + 200 * k ** 0.8), y0 = straight ? 235 : (at(70) + at(65)) / 2 + 10;
  // ---- the bent tube. R grows evenly down to the bell, then flares
  const slope = (H.bottom - H.top) / (BOW * k), flare = straight ? main - 95 : main + bow * 0.7, R = (s) => { const c = H.top + slope * s; if (s <= flare) return c; const u = (s - flare) / (rim - flare), e = H.top + slope * rim; return c + (H.rim - e) * (0.16 * u ** 1.6 + 0.84 * u ** (straight ? 4.5 : 7)); };
  const b = [Math.sin(BELL * RAD), 0, Math.cos(BELL * RAD)], out = (p) => [b[0] * p[0], p[1], b[2] * p[0]];
  /** Center, direction and inner side of the tube at s: all in the plane of the bell. */
  const path = (s) => {
    if (straight || s <= main) return { c: [0, y0 - s, 0], t: [0, -1, 0], n: b };
    if (s < main + bow) { const a = (s - main) / bend; return { c: out([bend * (1 - Math.cos(a)), y0 - main - bend * Math.sin(a)]), t: out([Math.sin(a), -Math.cos(a)]), n: out([Math.cos(a), Math.sin(a)]) }; }
    const lean = 0.05, d = s - main - bow; return { c: out([2 * bend + d * lean, y0 - main + d]), t: unit(out([lean, 1])), n: unit(out([-1, lean])) };
  };
  const side = [Math.cos(BELL * RAD), 0, -Math.sin(BELL * RAD)];             // across that plane, at BELL + 90 degrees
  const place = (s, phi, h = 0) => { const q = path(s), a = (phi - BELL) * RAD, n = add(mul(q.n, Math.cos(a)), mul(side, Math.sin(a))); return { p: add(q.c, mul(n, R(s) + h)), n }; };
  const body = { R, y0, at: place, path, main, bow, bend, rim, straight };

  // ---- where the hands are: the spacing of the fingers hardly changes with the size of the horn, the distance between the hands does
  const mid = straight ? (at(70.5) + at(65)) / 2 : 318 * k * (bari ? 0.86 : 0.95), LH = mid - H.gap / 2, RH = mid + H.gap / 2, f = straight ? 0.93 : 1 + (k - 1) * 0.08;
  const L = (d) => LH + d * f, P = (d) => RH + d * f, c = 4 * w + 1.2, rod = (phi, h, a, z) => ({ phi, h, s: [a, z] }), hole = (s, phi, d, h = c) => ({ s, phi, h, d: d * w });
  const straightRod = (p, u, s0, s1) => { const y = y0, g = place(u, p, 0).p, r = Math.hypot(g[0], g[2]); return { a: [g[0] * (r + 15) / r, y - s0, g[2] * (r + 15) / r], b: [g[0] * (r + 15) / r, y - s1, g[2] * (r + 15) / r] }; };
  const STACK = straight ? -52 : -50, sh = 9 * Math.min(1.1, w) + 1, open = 4.9 * w ** 0.35, small = 2.8 * w ** 0.35;
  // the bell keys turn on rods that run straight down between body and bell, from the table of the left pinky
  const bellPhi = straight ? 60 : BELL - 90, down = (i) => { const g = place(L(40), 45 + 7 * i, 11 + 2.5 * i).p; return (s0, s1) => ({ a: [g[0], y0 - s0, g[2]], b: [g[0], y0 - s1, g[2]] }); };
  const sB = at(60), sBb = at(59), sC = at(62), sCs = at(61), low = (s, phi, d) => ({ ...place(s, phi, c), d: d * w }), yOf = (s) => y0 - path(s).c[1];
  // palm and side keys must meet the hand, not the tube: they keep their distance from the pearls, whatever the size of the horn
  const SB = straight ? 22 : 32, ph = 15.5 * Math.min(1.12, w), beside = (s, x, back) => { const r0 = R(s), z = r0 + ph - back, r = Math.max(r0 + 10, Math.hypot(x, z)); return [s, Math.atan2(x, z) / RAD, r - r0]; }, sideP = beside(P(-19), -44, SB)[1], palm = { PD: beside(L(-3), 38, 36), PEb: beside(L(-17), 37, 45), PF: beside(L(-31), 38, 36) };
  const t0 = L(34), keys = {
    // the stack of the left hand
    c5: { rod: rod(STACK, sh, at(73) - 9 * w, at(73) + 10 * w), pad: hole(at(73), 0, 15), note: 73, open: small, on: (t) => Math.max(t.L1, t.L2) },
    c2: { rod: rod(STACK, sh, L(0) - 12, at(72) + 13 * w), pad: hole(at(72), 0, 21), note: 72, open, on: (t) => t.L1 },
    bis: { rod: rod(STACK, sh, at(71) - 8 * w, at(71) + 8 * w), pad: hole(at(71), 0, 15), note: 71, open: small, on: (t) => Math.max(t.Bis, t.L2, t.R1, t.R2, t.R3) },
    a: { rod: rod(STACK, sh, at(70) - 11 * w, at(70) + 11 * w), pad: hole(at(70), 0, 21), note: 70, open, on: (t) => t.L2 },
    g: { rod: rod(STACK, sh, at(69) - 12 * w, at(69) + 13 * w), pad: hole(at(69), 0, 25), note: 69, open, on: (t) => t.L3 },
    gs: { rod: down(-1)(t0 - 8, at(68) + 10 * w), pad: hole(at(68), 4, 20), note: 68, shut: true, open, on: (t) => Math.max(t.GS, t.Cs, t.B, t.Bb) * (1 - Math.max(t.R1, t.R2, t.R3)) },
    // the stack of the right hand
    fs: { rod: rod(STACK, sh, at(67) - 14 * w, at(67) + 14 * w), pad: hole(at(67), 0, 28), note: 67, open, on: (t) => Math.max(t.R1, t.R2, t.R3) },
    f: { rod: rod(STACK, sh, at(66) - 14 * w, at(66) + 14 * w), pad: hole(at(66), 0, 30), note: 66, open, on: (t) => t.R1 },
    e: { rod: rod(STACK, sh, at(65) - 16 * w, at(65) + 16 * w), pad: hole(at(65), 0, 32), note: 65, open, on: (t) => t.R2 },
    d: { rod: rod(STACK, sh, at(64) - 18 * w, at(64) + 17 * w), pad: hole(at(64), 0, 34), note: 64, open, on: (t) => t.R3 },
    fsA: { rod: rod(STACK, sh + 7, P(4), P(34)), pad: hole(at(66) + 3, -92, 15), note: 66, shut: true, open: small, on: (t) => t.FsA },
    // right pinky
    eb: { rod: rod(-82, sh + 2, P(56), at(63) + 14 * w), pad: hole(at(63), -118, 30), note: 63, shut: true, open, on: (t) => t.Eb },
    c: straight ? { rod: rod(-82, sh + 2, P(56), at(62) + 14 * w), pad: hole(at(62), -45, 34), note: 62, open, on: (t) => t.C } : { rod: rod(-82, sh + 2, P(56), yOf(sC) + 10 * w), pad: low(sC, bellPhi, 36), note: 62, open: open * 1.15, on: (t) => t.C },
    // left pinky
    cs: { rod: down(2)(t0, yOf(sCs) + 12), pad: low(sCs, straight ? 30 : BELL + 90, 36), note: 61, shut: true, open, on: (t) => t.Cs },
    b: { rod: down(0)(t0 + 4, yOf(sB) + 14 * w), pad: low(sB, straight ? 95 : bellPhi, 40), note: 60, open: open * 1.25, on: (t) => Math.max(t.B, t.Bb, t.A || 0) },
    bb: { rod: down(1)(t0 + 12, yOf(sB) + 18 * w), pad: low(sBb, straight ? 95 : bellPhi, 42), note: 59, open: open * 1.25, on: (t) => Math.max(t.Bb, t.A || 0) },
    ...(bari ? { la: { rod: straightRod(BELL + 180, main * 0.5, L(20), yOf(at(58))), pad: low(at(58), BELL + 90, 44), note: 58, open: open * 1.25, on: (t) => t.A }, laT: { rod: rod(150, 9, L(20), L(56)), on: (t) => t.A, travel: 3 } } : {}),
    csL: { rod: rod(38, 8, L(70), L(86)), on: (t) => t.Cs, travel: 2.4 }, bL: { rod: rod(36, 9, L(72), L(92)), on: (t) => t.B, travel: 2.4 }, bbL: { rod: rod(34, 10, L(84), L(100)), on: (t) => t.Bb, travel: 2.4 },
    // palm keys: levers on short rods, the paddle on one side and the pad on the other
    pd: { rod: rod((52 + palm.PD[1]) / 2, 9, at(74) - 8 * w, L(6)), pad: hole(at(74), 52, 15), note: 74, shut: true, open: small, on: (t) => t.PD },
    peb: { rod: rod((62 + palm.PEb[1]) / 2 + 3, 10, at(75) - 8 * w, L(0)), pad: hole(at(75), 62, 15), note: 75, shut: true, open: small, on: (t) => t.PEb },
    pf: { rod: rod(84, 9, at(77) - 8 * w, at(77) + 12 * w), pad: hole(at(77), 52, 14), note: 77, shut: true, open: small, on: (t) => Math.max(t.PF, t.fF) },
    pfl: { rod: rod(palm.PF[1] - 17, 10, at(77) + 12 * w, L(-14)), on: (t) => t.PF, travel: 3 },
    ff: { rod: rod(STACK, sh, L(-26), L(-13)), on: (t) => t.fF, travel: 2.6 },
    // side keys of the right hand: a long lever, and by a fork at its end the pad it opens
    se: { rod: rod(-72, sh, at(76) - 9 * w, at(76) + 12 * w), pad: hole(at(76), -105, 14), note: 76, shut: true, open: small, on: (t) => t.SE }, sel: { rod: rod(sideP - 22, 9, at(76) + 12 * w, P(-6)), on: (t) => t.SE, travel: 2.8 },
    sc: { rod: rod(-72, sh, at(72) - 9 * w, at(72) + 12 * w), pad: hole(at(72), -108, 15), note: 72, shut: true, open: small, on: (t) => t.SC }, scl: { rod: rod(sideP - 29, 9, at(72) + 12 * w, P(17)), on: (t) => t.SC, travel: 2.8 },
    sbb: { rod: rod(-72, sh, at(70) - 11 * w, at(70) + 14 * w), pad: hole(at(70), -108, 18), note: 70, shut: true, open: small, on: (t) => t.SBb }, sbl: { rod: rod(sideP - 36, 9, at(70) + 14 * w, P(40)), on: (t) => t.SBb, travel: 2.8 },
    hfs: { rod: rod(-60, sh + 7, at(78) - 8 * w, P(6)), pad: hole(at(78), -92, 13), note: 78, shut: true, open: small, on: (t) => t.HFs },
    // the octave key: one lever for the thumb, two pips, and the ring finger of the left hand decides which opens
    oct: { rod: { a: place(L(-6), 150, 6).p, b: place(L(-6), 215, 6).p }, on: (t) => t.T, travel: 2.6 },
    ...(straight ? {} : { octL: { rod: rod(168, 6.5, 14, L(-28)), on: (t) => t.T, travel: 1.4 } }),
    pip: { rod: rod(150, 7, at(77) - 12, L(-10)), pad: hole(at(77.6), 118, 6 / w, 4), shut: true, open: 2.2, on: (t) => t.T * t.L3 },
  };
  const tch = (fi, key, s, phi, h, r, more = {}) => ({ f: fi, key, s, phi, h, r, ...more }), pinky = straight ? 11 : 13;
  const touches = {
    T: tch(0, 'oct', L(4), 182, 5.5, 6.5, { tag: '8va', name: 'octave key' }), ...(bari ? { A: tch(0, 'laT', L(30), 168, 8, 6, { tag: 'A', name: 'low A key' }) } : {}),
    fF: tch(1, 'ff', L(-19), 10, ph + 1, 6, { tag: 'f', name: 'front F key' }), L1: tch(1, 'c2', L(0), 10, ph, 7), Bis: tch(1, 'bis', L(15.5), 6, ph - 2.2, 4.6, { tag: 'bis', name: 'bis key' }), L2: tch(2, 'a', L(33), 10, ph, 7), L3: tch(3, 'g', L(58), 10, ph, 7),
    GS: tch(4, 'gs', L(66), 62, pinky + 3, 7, { tag: 'G♯' }), Cs: tch(4, 'csL', L(79), 72, pinky + 1.5, 5, { tag: 'C♯' }), B: tch(4, 'bL', L(80), 55, pinky + 3.5, 5, { tag: 'B' }), Bb: tch(4, 'bbL', L(91), 63, pinky + 2.5, 5.4, { tag: 'B♭' }),
    PD: tch(LPALM, 'pd', ...palm.PD, 7, { tag: 'D', name: 'palm D', joint: 2 }), PEb: tch(LPALM, 'peb', ...palm.PEb, 7, { tag: 'E♭', name: 'palm E♭', joint: 2 }), PF: tch(LPALM, 'pfl', ...palm.PF, 7, { tag: 'F', name: 'palm F', joint: 2 }),
    R1: tch(6, 'f', P(-28), 8, ph + 1, 7), R2: tch(7, 'e', P(0), 8, ph + 1, 7), R3: tch(8, 'd', P(28), 8, ph + 1, 7),
    HFs: tch(8, 'hfs', P(-4), -26, ph + 4, 4.5, { tag: 'hi F♯', name: 'high F♯ key' }), FsA: tch(8, 'fsA', P(22), -26, ph + 3, 4.5, { tag: 'F♯', name: 'F♯ trill key' }),
    Eb: tch(9, 'eb', P(58), -48, pinky + 3, 6.5, { tag: 'E♭' }), C: tch(9, 'c', P(72), -50, pinky + 2, 6.5, { tag: 'C' }),
    SE: tch(RSIDE, 'sel', ...beside(P(-37), -44, SB), 7, { tag: 'E', name: 'side E', joint: 2 }), SC: tch(RSIDE, 'scl', ...beside(P(-20), -44, SB), 7, { tag: 'C', name: 'side C', joint: 2 }), SBb: tch(RSIDE, 'sbl', ...beside(P(-3), -44, SB), 7, { tag: 'B♭', name: 'side B♭', joint: 2 }),
  };
  // the neck and its pip
  const neck = neckOf(horn, k, H, body, b); keys.pip2 = { rod: neck.hinge, pad: { p: neck.pip.p, n: neck.pip.n, d: 4.4, h: 4 }, shut: true, open: 3, on: (t) => t.T * (1 - t.L3) };
  const sys = build({
    id: 'sax-' + horn, name: H.label + ' sax', noun: H.label.toLowerCase() + ' sax', horn, H, k, w, straight, bari, body, keys, touches, neck, lowest: H.low, transpose: H.up,
    breath: { soprano: { longest: 13, easy: 8 }, alto: { longest: 12, easy: 7 }, tenor: { longest: 11, easy: 6.2 }, baritone: { longest: 9.5, easy: 5.5 } }[horn], vib: { pitch: 0.2, air: 0.05, rate: 5.2 }, hover: 9,
    marks: { L, P, LH, RH, STACK, sh, c, bellPhi, at, yOf },
    home: ['T', 'L1', 'L2', 'L3', 'GS', '', 'R1', 'R2', 'R3', 'Eb', '', ''], lane: { 0: bari ? '8va, A' : '8va', 4: 'table', 9: 'E♭, C', 10: '', 11: '' }, slides, hands: hands(horn, body, L, P), diagram: diagram(bari), solid: solid(body),
    also: (ids) => ['T'].filter((x) => ids.includes(x)).join(),
  });
  sys.chart = readChart(sys, chartText(horn));
  return sys;
}
const LPALM = 10, RSIDE = 11;

/** The neck: from the top of the body back to the player; on the baritone by way of the loop called the pigtail. */
function neckOf(horn, k, H, body, b) {
  const back = mul(b, -1), y = body.y0, P = (d, h, across = 0) => add(add(mul(back, d), [0, y + h, 0]), mul([b[2], 0, -b[0]], across));
  const row = { // [toward the player, up, aside, radius of the tube]
    soprano: [[0, 0, 0, 9], [0, 16, 0, 8.6], [0, 40, 0, 7.6], [0, 66, 0, 6.6], [0, 74, 0, 6.3]],
    alto: [[0, 0, 0, 12.4], [0, 22, 0, 12.1], [3, 52, 0, 11.5], [16, 79, 0, 10.7], [42, 98, 0, 9.8], [75, 108, 0, 8.9], [110, 114, 0, 7.9], [140, 117, 0, 7.1]],
    tenor: [[0, 0, 0, 14], [0, 28, 0, 13.7], [4, 62, 0, 13.1], [22, 92, 0, 12.2], [52, 108, 0, 11.3], [84, 108, 0, 10.4], [118, 100, 0, 9.4], [152, 97, 0, 8.4], [186, 99, 0, 7.4]],
    baritone: [[0, 0, 0, 18.5], [0, 60, 0, 17.8], [-6, 100, 0, 17.4], [-32, 128, 4, 17], [-66, 128, 8, 16.6], [-92, 98, 12, 16.2], [-96, 50, 15, 15.8], [-88, 4, 18, 15.4], [-62, -26, 22, 15], [-30, -22, 27, 14.6], [-12, 12, 31, 14.2], [-10, 60, 33, 13.8], [-10, 110, 33, 13.2], [-6, 150, 32, 12.6], [12, 180, 28, 11.8], [44, 196, 20, 10.8], [84, 200, 11, 9.8], [126, 202, 4, 8.8], [168, 206, 0, 7.6]],
  }[horn].map(([d, h, a, r]) => [...P(d, h, a), r]);
  const n = row.length, end = row[n - 1].slice(0, 3), dir = unit(sub(end, row[n - 2].slice(0, 3)));
  // the pip sits on top of the neck, a third of the way from the mouth
  const i = n - 3, q = row[i].slice(0, 3), t = unit(sub(row[i + 1].slice(0, 3), row[i - 1].slice(0, 3))), wide = [b[2], 0, -b[0]], up = horn === 'soprano' ? back : unit([wide[1] * t[2] - wide[2] * t[1], wide[2] * t[0] - wide[0] * t[2], wide[0] * t[1] - wide[1] * t[0]]), n1 = up[1] < 0 || (horn === 'soprano') ? (horn === 'soprano' ? up : mul(up, -1)) : up;
  const pip = { p: add(q, mul(n1, row[i][3] + 4)), n: n1 }, j = Math.max(1, i - 2), h = add(row[j].slice(0, 3), mul(n1, 0)), hinge = { a: add(h, mul(wide, -row[j][3] - 5)), b: add(h, mul(wide, row[j][3] + 5)) };
  return { row, end, dir, pip, hinge, up: n1, wide, back, r: row[n - 1][3], j };
}

// ---------------------------------------------------------------- the chart (written notes)
function chartText(horn) {
  const o = (n) => `
    D${n}: 123456 | 0
    Eb${n}: 123456 Eb
    E${n}: 12345
    F${n}: 1234
    F#${n}: 1235
    F#${n}: 1234 FsA | 0.5 F♯ trill key
    G${n}: 123
    G#${n}: 123 GS
    A${n}: 12
    Bb${n}: 12 SBb
    Bb${n}: 1 Bis | 0.1 bis
    Bb${n}: 14 | 0.55 one and one
    Bb${n}: 15 | 0.9 one and two
    B${n}: 1
    C${n + 1}: 2
    C${n + 1}: 1 SC | 0.8 side C`, T = (s) => s.replace(/: /g, ': T ');
  const best = (list, rest) => [list[horn] || list.any, ...rest].filter((x, i, a) => a.indexOf(x) === i);
  const high = (name, list, rest) => best(list, rest).map((x, i) => `${name}: ${x} | ${i ? 0.5 + 0.25 * i : 0} altissimo`).join('\n');
  return `
    == 1
    ${horn === 'baritone' ? 'A3: A 123456 C' : ''}
    Bb3: 123 Bb 456 C
    B3: 123 B 456 C
    C4: 123456 C
    C#4: 123 Cs 456 C
    ${o(4)}
    C#5: | 0
    == 2
    ${T(o(5))}
    C#6: T
    == 3
    D6: T PD
    Eb6: T PD PEb
    E6: T PD PEb SE
    E6: T fF 23 | 0.35 front E
    F6: T PD PEb PF SE
    F6: T fF 2 | 0.3 front F
    F#6: T PD PEb PF SE HFs
    F#6: T fF 2 SBb | 0.5 front F♯
    F#6: T 12 HFs | 0.9
    == 4
    ${high('G6', { any: 'T 13 6', alto: 'T 13 4 6', tenor: 'T fF SBb', baritone: 'T 13 SC SBb 4' }, ['T 13 6', 'T fF'])}
    ${high('G#6', { any: 'T 13', alto: 'T 13 SC 4 6', tenor: 'T fF SE', baritone: 'T 13 SC 5' }, ['T 13', 'T 2 5'])}
    ${high('A6', { any: 'T 23', alto: 'T 23 45', tenor: 'T 23 SC', baritone: 'T 23 GS' }, ['T 23'])}
    ${high('Bb6', { any: 'T 3 SC', alto: 'T 23 4', tenor: 'T 3 SC', baritone: 'T PD 23 GS' }, ['T PD 23'])}
    ${high('B6', { any: 'T PD', alto: 'T 123456', tenor: 'T PD 3 SC', baritone: 'T PEb 23 GS' }, ['T PD'])}
    ${high('C7', { any: 'T PD PEb', alto: 'T 14', tenor: 'T 23456', baritone: 'T PEb 23 GS SE' }, ['T PD PEb'])}
  `;
}
/** Straight from key to key: easy where rollers or a rocking finger are meant for it. */
function slides(f, a, b) {
  const one = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (f === 4) return one('B', 'Bb') || one('B', 'Cs') ? 0.9 : one('Cs', 'GS') || one('B', 'GS') ? 1.1 : 1.6;
  if (f === 9) return 0.9;                                             // rollers between E-flat and C
  if (f === 1) return one('L1', 'Bis+L1') ? 0.35 : 1.1;
  if (f === 10 || f === 11) return 0.5;
  if (f === 0) return 1.5;
  return null;
}

// ---------------------------------------------------------------- the hands: each found with lilyFlute/tools/fit.mjs
const HOLD = {
  soprano: {
    L: { at: [84.53, 31.44, -27.33], along: [-0.95, 0.29, 0.12], back: [0.8, 0.36, 0.48], lean: 0.51, pip: [36.53, 4.16, 0.18], bone: [21.54, -11.9, -35.98] },
    R: { at: [-97.7, -98.6, 27.41], along: [0.97, 0.25, 0.07], back: [-0.74, 0.34, 0.58], lean: 0.22, pip: [-33.08, 11.01, 15.38], bone: [-28.93, -17.3, -32.98] },
  },
  alto: {
    L: { at: [90.39, 139.56, -21.07], along: [-0.87, -0.18, 0.46], back: [0.35, 0.9, -0.27], lean: 0.12, pip: [31.75, 11.4, -4.89], bone: [16.2, -16.27, -37.05] },
    R: { at: [-38.78, -51.66, 2.25], along: [0.63, 0.77, -0.02], back: [-0.99, 0.05, 0.14], lean: 0, pip: [-30.1, 14.86, 5.1], bone: [-24.12, -26.3, -30.83] },
  },
  tenor: {
    L: { at: [76.16, 136.1, -16.15], along: [-0.99, 0.09, 0.13], back: [0.7, 0.66, 0.26], lean: 0.16, pip: [30.37, -2.3, -10.33], bone: [19.59, -14.61, -36.09] },
    R: { at: [-110.97, -97.2, 61.84], along: [0.98, 0.19, -0.06], back: [-0.65, 0.44, 0.62], lean: 0, pip: [-31.48, 12.25, 6.29], bone: [-23.99, -23.33, -33.24] },
  },
  baritone: {
    L: { at: [95.57, 277.01, -41.73], along: [-0.83, 0.54, 0.18], back: [0.94, 0.25, 0.23], lean: 0.2, pip: [30.91, 0.37, -9.66], bone: [20.71, -14.28, -35.6] },
    R: { at: [-116.96, -27.53, 43.16], along: [0.96, 0.28, -0.08], back: [-0.72, 0.48, 0.51], lean: 0.1, pip: [-28, 3.2, -6.21], bone: [-23.6, -23.04, -33.71] },
  },
};
function hands(horn, body, L, P) {
  const y = (s) => body.y0 - s, base = HOLD[horn];
  const lt = body.at(L(12), 184, 4.5), rt = body.at(P(-26), 184, 5);
  return {
    L: { s: y(L(38)), follow: 0.15, over: [-1, 0, 0], thumb: { ...lt, aim: [-0.8, 0.5, 0.2] }, pip: [34, 14, 8], bone: [22, 12, -34], elbow: [260, y(L(38)) - 230, -190], move: [0.013, 0.012, 0.013], turn: [0.25, 0.22, 0.25], ...base.L },
    R: { s: y(P(14)), follow: 0.2, over: [1, 0, 0], thumb: { ...rt, aim: [0.75, 0.5, 0.2] }, pip: [-25, 16, 15], bone: [-26, -14, -34], elbow: [-270, y(P(0)) - 170, -210], move: [0.017, 0.016, 0.017], turn: [0.25, 0.22, 0.25], ...base.R },
  };
}
/** Joints stay out of the body tube, the bell in front of it, and the ledge of keys on the tube. */
function solid(body) {
  return (p, f, k) => {
    const q = [p[0] * 1000, p[1] * 1000, p[2] * 1000], flesh = f === 0 ? 7.5 : k === 4 ? 4.5 : 6.5, s = body.y0 - q[1], d = Math.hypot(q[0], q[2]) || 1, main = [(d - body.R(Math.max(0, Math.min(body.main, s))) - 5 - flesh) / 1000, [q[0] / d, 0, q[2] / d]];
    if (body.straight || s > body.main || s < body.main - (body.rim - body.main - body.bow)) return main;
    const b2 = body.main + body.bow + (body.main - s), c = body.path(b2).c, x = q[0] - c[0], z = q[2] - c[2], e = Math.hypot(x, z) || 1, bell = [(e - body.R(b2) - flesh) / 1000, [x / e, 0, z / e]];
    return bell[0] < main[0] ? bell : main;
  };
}

// ---------------------------------------------------------------- the printed chart
function diagram(bari) {
  const hole = (id, x, y, label, r = 9) => ({ id, x, y, kind: 'hole', r, label }), key = (id, x, y, w, h, label, side) => ({ id, x, y, kind: 'key', w, h, label, side });
  return {
    w: 118, h: 214, line: [36, 104, 74, 104], items: [
      key('T', 20, 34, 11, 22, '8va', 'l'), ...(bari ? [key('A', 20, 62, 11, 13, 'A', 'l')] : []), key('fF', 55, 7, 15, 8, 'f'), hole('L1', 55, 24, '1'), hole('Bis', 55, 40, '', 4.2), hole('L2', 55, 56, '2'), hole('L3', 55, 80, '3'),
      key('PF', 82, 8, 9, 15, 'F', 'r'), key('PEb', 92, 24, 9, 15, 'E♭', 'r'), key('PD', 82, 38, 9, 15, 'D', 'r'), key('GS', 88, 74, 22, 9, 'G♯', 'r'), key('Cs', 82, 85, 10, 9, 'C♯', 'l'), key('B', 94, 85, 10, 9, 'B', 'r'), key('Bb', 88, 96, 22, 9, 'B♭', 'r'),
      hole('R1', 55, 128, '1'), hole('R2', 55, 152, '2'), hole('R3', 55, 176, '3'), key('SE', 20, 116, 9, 15, 'E', 'l'), key('SC', 20, 133, 9, 15, 'C', 'l'), key('SBb', 20, 150, 9, 15, 'B♭', 'l'), key('HFs', 38, 140, 7, 13, '', 'l'), key('FsA', 38, 164, 7, 13, '', 'l'),
      key('Eb', 40, 196, 22, 9, 'E♭', 'l'), key('C', 40, 207, 22, 9, 'C', 'l'),
    ],
  };
}
