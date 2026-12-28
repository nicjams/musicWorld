// The Boehm clarinet in numbers (17 keys, 6 rings), in B-flat and in A: where every hole is, what opens and closes it,
// where the fingers go, and the fingering chart. Plain math, runs in node.
//
// Lengths along the tube are mm from the tip of the mouthpiece of a B-flat clarinet; an A clarinet is a semitone
// longer. A clarinet sounds a quarter of the wave that fits its length, so a hole stands about c / 4f from the tip;
// see README for where that is used and where the holes are put for the fingers.
// Frame and units as in ../../../lilyFlute/web/js/wind/mech.js.
import { build, readChart, table } from '../../../lilyFlute/web/js/wind/mech.js';
import { tubeSolid } from '../../../lilyFlute/web/js/wind/motion.js';

export const KINDS = { Bb: { label: 'B♭', up: 2 }, A: { label: 'A', up: 3 } };
/** Where the parts meet: mouthpiece, barrel, upper joint, lower joint, bell, end. */
export const JOINTS = { barrel: 76, upper: 140, lower: 349, bell: 566, end: 668 };
const HOLE = { reg: 172, s1: 188, s2: 198, a: 204, gs: 216, th: 241, s3: 250, L1: 260, ra: 275.5, L2: 291, eb: 302, s4: 305, rb: 306.5, L3: 322, cs: 344, p0: 360, R1: 375, b: 392, R2: 405, R3: 438, gsr: 457, fs: 488, f: 517, e: 548 };

export function clarinet(S = {}) {
  const kind = KINDS[S.kind] ? S.kind : 'Bb', k = kind === 'A' ? 2 ** (1 / 12) : 1, P = (x) => x * k, y0 = 345 * k;
  const R = table([[0, 6], [40, 12], [JOINTS.barrel, 14.2], [JOINTS.barrel + 1, 15.6], [108, 17.2], [JOINTS.upper - 1, 15.6], [JOINTS.upper, 14.2], [JOINTS.lower, 14.3], [470, 14.8], [540, 15.6], [JOINTS.bell - 6, 16.8], [JOINTS.bell, 17.5], [590, 18.6], [615, 22.5], [640, 30], [656, 39], [JOINTS.end, 47.5]].map(([s, r]) => [P(s), r]));
  const h = 3.4, body = { R, y0, at: (s, phi, up = 0) => { const a = phi / 57.29578, n = [Math.sin(a), 0, Math.cos(a)], r = R(s) + up; return { p: [n[0] * r, y0 - s, n[2] * r], n }; } };
  const rod = (phi, up, a, b) => ({ phi, h: up, s: [P(a), P(b)] }), hole = (id, phi, d) => ({ s: P(HOLE[id]), phi, h, d }), across = (s, phi, up) => ({ a: body.at(P(s), phi - 24, up).p, b: body.at(P(s), phi + 24, up).p });
  const bare = (id, note, on) => ({ rod: rod(40, 5, HOLE[id] - 3, HOLE[id] + 3), pad: { s: P(HOLE[id]), phi: id === 'th' ? 180 : 0, h: 1.4, d: { L1: 7, L2: 8, L3: 7.4, R1: 8, R2: 8.6, R3: 9.6, th: 7.5 }[id] }, note, open: 1, bare: true, on });
  const any = (t) => Math.max(t.R1, t.R2, t.R3), keys = {
    reg: { rod: across(196, 180, 6), pad: { ...hole('reg', 180, 7), h: 6 }, shut: true, open: 2.6, on: (t) => t.R },
    s1: { rod: rod(-112, 5.2, 183, 329), pad: hole('s1', -140, 8), note: 71, shut: true, open: 2.4, on: (t) => t.S1 },
    s2: { rod: rod(-103, 6.2, 193, 339), pad: hole('s2', -131, 8), note: 70, shut: true, open: 2.4, on: (t) => t.S2 },
    a: { rod: across(217, 2, 6), pad: hole('a', 2, 9), note: 69, shut: true, open: 2.6, on: (t) => t.A },
    gs: { rod: across(224.5, 26, 7.5), pad: hole('gs', -26, 9), note: 68, shut: true, open: 1.3, on: (t) => t.GS },
    th: bare('th', 67, (t) => t.T), ring: { rod: rod(118, 5, 231, 252), on: (t) => t.T, travel: 1.2 },
    s3: { rod: rod(-94, 7.2, 245, 349), pad: hole('s3', -122, 8), note: 66, shut: true, open: 2.4, on: (t) => t.S3 },
    L1: bare('L1', 65, (t) => t.L1), ra: { rod: rod(44, 4.6, 252, 281), pad: hole('ra', 0, 8.6), note: 66, open: 1.7, on: (t) => Math.max(t.T, t.L1, t.L2) },
    L2: bare('L2', 64, (t) => t.L2), rb: { rod: rod(44, 4.6, 283, 311), pad: hole('rb', -8, 7.6), note: 64, open: 1.7, on: (t) => Math.max(t.L2, any(t)) },
    ebl: { rod: rod(66, 4.6, 297, 317), pad: hole('eb', 96, 8), note: 63, shut: true, open: 2.3, on: (t) => t.EbL },
    s4: { rod: rod(-85, 8.2, 300, 359), pad: hole('s4', -113, 8), note: 63, shut: true, open: 2.4, on: (t) => t.S4 },
    L3: bare('L3', 62, (t) => t.L3), cs: { rod: rod(46, 5, 335, 352), pad: hole('cs', 14, 9.6), note: 61, shut: true, open: 2.6, on: (t) => t.Cs },
    p0: { rod: rod(44, 4.6, 353, 446), pad: hole('p0', 0, 9.6), note: 60, open: 1.8, on: any },
    R1: bare('R1', 59, (t) => t.R1), bs: { rod: rod(-40, 4.8, 387, 428), pad: hole('b', -68, 9), note: 59, shut: true, open: 2.3, on: (t) => t.BR },
    R2: bare('R2', 58, (t) => t.R2), R3: bare('R3', 57, (t) => t.R3),
    gsr: { rod: rod(-18, 5.6, 450, 466), pad: hole('gsr', 12, 11), note: 56, shut: true, open: 2.8, on: (t) => t.RGs },
    fs: { rod: rod(-6, 5.6, 468, 497), pad: hole('fs', -42, 13), note: 55, open: 3, on: (t) => Math.max(t.RFs, t.LFs, t.RF, t.LF, t.RE, t.LE) },
    f: { rod: rod(4, 6.4, 471, 526), pad: hole('f', -40, 14), note: 54, open: 3, on: (t) => Math.max(t.RF, t.LF, t.RE, t.LE) },
    e: { rod: rod(14, 7.2, 474, 558), pad: hole('e', -38, 15), note: 53, open: 3, on: (t) => Math.max(t.RE, t.LE) },
    // the long levers of the left little finger, which push the same keys from the other side
    lfs: { rod: rod(98, 5, 350, 486), on: (t) => t.LFs, travel: 2.8 }, le: { rod: rod(108, 6, 352, 540), on: (t) => t.LE, travel: 2.8 }, lf: { rod: rod(118, 5, 356, 512), on: (t) => t.LF, travel: 2.8 },
  };
  const c = (f, key, at, phi, up, r = 5, more = {}) => ({ f, key, s: P(at), phi, h: up, r, ...more }), FH = 2.7;
  const touches = {
    T: c(0, 'ring', HOLE.th, 180, FH, 5.6, { tag: 'T' }), R: c(0, 'reg', 226, 182, 7.2, 4.6, { tag: 'R', name: 'register key' }),
    L1: c(1, 'ra', HOLE.L1, 0, FH, 6), L2: c(2, 'rb', HOLE.L2, 0, FH, 6), L3: c(3, '', HOLE.L3, 0, 1.6, 5.6),
    A: c(1, 'a', HOLE.L1 - 12 / k, 8, 6, 4.6, { tag: 'A', name: 'throat A key' }), GS: c(1, 'gs', HOLE.L1 - 11 / k, 46, 8.5, 4.6, { tag: 'G♯', name: 'throat G♯ key' }),
    EbL: c(3, 'ebl', 309, 26, 5, 3.4, { tag: 'E♭ sl', name: 'left E♭/B♭ sliver' }), Cs: c(4, 'cs', 344, 74, 8.4, 5, { tag: 'C♯', name: 'C♯/G♯ key' }),
    LFs: c(4, 'lfs', 354, 86, 8.6, 4.6, { tag: 'F♯', name: 'left F♯/C♯' }), LE: c(4, 'le', 357, 62, 8.6, 4.8, { tag: 'E', name: 'left E/B' }), LF: c(4, 'lf', 367, 77, 8.6, 4.8, { tag: 'F', name: 'left F/C' }),
    R1: c(6, 'p0', HOLE.R1, 0, FH, 6.2), R2: c(7, 'p0', HOLE.R2, 0, FH, 6.4), R3: c(8, 'p0', HOLE.R3, 0, FH, 6.8), BR: c(8, 'bs', 421.5, -14, 5, 3.4, { tag: 'B sl', name: 'right B/F♯ sliver' }),
    RGs: c(9, 'gsr', 462, -46, 8.6, 5, { tag: 'G♯', name: 'G♯/E♭ key' }), RFs: c(9, 'fs', 461, -78, 8.6, 5, { tag: 'F♯', name: 'right F♯/C♯' }), RF: c(9, 'f', 475, -46, 8.6, 5.4, { tag: 'F', name: 'right F/C' }), RE: c(9, 'e', 474, -80, 8.6, 5.4, { tag: 'E', name: 'right E/B' }),
    S1: c(11, 's1', 325, -74, 12, 4.4, { tag: '1', name: 'top side key', joint: 2 }), S2: c(11, 's2', 334.5, -74, 12, 4.4, { tag: '2', name: 'second side key', joint: 2 }), S3: c(11, 's3', 344, -74, 12, 4.4, { tag: '3', name: 'third side key', joint: 2 }), S4: c(11, 's4', 354, -74, 12, 4.4, { tag: '4', name: 'lowest side key', joint: 2 }),
  };
  const both = body.at(P(236), 181, 4.6), gs = body.at(P(HOLE.L1 - 11 / k), 46, 4.8), across9 = [gs.p[0] - 8.5, gs.p[1] + 1.5, gs.p[2] + 1];   // the index finger lies over the G-sharp key, its tip a little past it
  const sys = build({
    id: 'clarinet-' + kind, name: `Clarinet in ${KINDS[kind].label}`, noun: 'clarinet', kind, k, P, R, HOLE, JOINTS, FH, body, keys, touches, lowest: 52, transpose: KINDS[kind].up,
    breath: { longest: 12.5, easy: 7 }, vib: { pitch: 0, air: 0.03, rate: 5 }, hover: 9, pairs: { 'R+T': { p: both.p, n: both.n }, GS: { p: across9, n: [0.45, 0, 0.89] } },
    home: ['T', 'L1', 'L2', 'L3', 'Cs', '', 'R1', 'R2', 'R3', 'RF', '', ''], lane: { 0: 'T, R', 11: '1–4' }, slides, hands: hands(P, body, k), diagram: diagram(), solid: tubeSolid(R, y0, 2),
  });
  sys.chart = readChart(sys, CHART); return sys;
}

// ---------------------------------------------------------------- the chart (written notes)
// The keys for E, F and F-sharp are there twice, for either little finger; so are the notes a twelfth higher. Which
// hand takes which is what the search is for: one little finger cannot take two of them in a row without sliding.
const low = (a, b, up = '') => [['E', 'LE', 'RE'], ['F', 'LF', 'RF'], ['F#', 'LFs', 'RFs']].map(([n, l, r], i) => { const name = up ? [`B${a}`, `C${b}`, `C#${b}`][i] : n + a; return `${name}: ${up}T 123456 ${r} | 0 right pinky\n${name}: ${up}T 123456 ${l} | 0.05 left pinky${i ? '' : `\n${name}: ${up}T 123456 LE RF | 0.8 both pinkies`}`; }).join('\n');
const CHART = `
  == 1
  ${low(3)}
  G3: T 123456
  G#3: T 123456 RGs
  A3: T 12345
  Bb3: T 1234
  B3: T 1235
  B3: T 1234 BR | 0.3 sliver
  C4: T 123
  C#4: T 123 Cs
  D4: T 12
  Eb4: T 12 S4
  Eb4: T 12 EbL | 0.4 sliver
  Eb4: T 14 | 0.6 one and one
  E4: T 1
  F4: T
  F#4: 1
  F#4: T S3 S4 | 0.35 side keys
  == 2
  G4: | 0
  G#4: GS
  A4: A
  Bb4: R A
  Bb4: A S2 | 1.2 side key
  == 3
  ${low(4, 5, 'R ')}
  D5: R T 123456
  Eb5: R T 123456 RGs
  E5: R T 12345
  F5: R T 1234
  F#5: R T 1235
  F#5: R T 1234 BR | 0.3 sliver
  G5: R T 123
  G#5: R T 123 Cs
  A5: R T 12
  Bb5: R T 12 S4
  Bb5: R T 12 EbL | 0.4 sliver
  Bb5: R T 14 | 0.6 one and one
  B5: R T 1
  C6: R T
  == 4
  C#6: R T 23 45
  D6: R T 23 4 RGs
  Eb6: R T 23 4 BR RGs
  Eb6: R T 23 5 RGs | 0.4
  Eb6: R T 23 6 RGs | 0.6
  E6: R T 23 RGs
  F6: R T 23 Cs RGs
  F6: R T 123 Cs 456 | 0.5 long F
  F#6: R T 2 RGs
  F#6: R T 12 456 RGs | 0.5 long F♯
  G6: R T 2 45 RGs
  G6: R T 1 45 RGs | 0.6
  G#6: R T 23 LFs 46
  G#6: R T 23 46 RFs | 0.1
  A6: R T 23 LFs
  A6: R T 23 RFs | 0.1
  A6: R T 23 RF | 0.4
  Bb6: R T 123 Cs 456 RF
  Bb6: R T 123 456 RF | 0.5
  B6: R T 12 45 RFs
  C7: R T 1 4 RF
  C7: R T 1 4 RGs | 0.3
`;
/** Straight from key to key. The keys of the little fingers have no rollers: a slide there is what a player avoids. */
function slides(f, a, b) {
  const two = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (f === 4) return two('LF', 'LFs') || two('LE', 'LF') ? 2 : two('Cs', 'LFs') || two('Cs', 'LE') ? 1.7 : 2.4;
  if (f === 9) return two('RF', 'RGs') || two('RE', 'RFs') || two('RE', 'RF') ? 1.8 : 2.4;
  if (f === 0) return /R\+T/.test(a + b) ? 0.12 : 0.6;                  // the thumb rolls onto the register key without leaving its hole
  if (f === 1) return two('A', 'GS') ? 0.9 : 0.5;                       // the index finger rolls up to the throat keys
  if (f === 3 || f === 8) return 0.8;
  if (f === 11) return 0.6;
  return null;
}

// ---------------------------------------------------------------- the hands: found with lilyFlute/tools/fit.mjs
function hands(P, body, k) {
  const y = (s) => body.y0 - P(s), rest = (s) => body.at(P(s), 180, 1), F = {
    L: k > 1 ? { at: [84.83, 5.78, 7.19], along: [-0.79, 0.39, 0.46], back: [0.8, 0.6, 0.09], lean: 0 } : { at: [81.19, -8.31, 11.35], along: [-0.83, 0.37, 0.42], back: [0.76, 0.64, 0.08], lean: 0.06 },
    R: { at: [-81.19, -62.02 * k, -43.14], along: [0.97, 0.25, 0], back: [-0.66, 0.38, 0.65], lean: 0.12, pip: [-33.55, 5.26, 4.95], bone: [-19.41, -19.51, -38.3] },
  };
  return {
    L: { s: y(300), follow: 0.15, over: [-1, 0, 0], thumb: { ...rest(241), aim: [-0.7, 0.55, 0.2] }, elbow: [260, y(300) - 190, -190], idle: 0.75, move: [0.011, 0.011, 0.011], turn: [0.2, 0.18, 0.2], ...F.L },
    R: { s: y(420), follow: 0.2, over: [1, 0, 0], thumb: { p: body.at(P(392), 180, 4).p, n: body.at(P(392), 180).n, aim: [0.75, 0.5, 0.2] }, elbow: [-270, y(410) - 150, -200], idle: 0.75, move: [0.013, 0.013, 0.013], turn: [0.2, 0.18, 0.2], pip: [-28, 14, 14], bone: [-26, -20, -32], ...F.R },
  };
}

// ---------------------------------------------------------------- the printed chart
function diagram() {
  const hole = (id, y, label, r = 8.5) => ({ id, x: 54, y, kind: 'hole', r, label }), key = (id, x, y, w, h, label, side) => ({ id, x, y, kind: 'key', w, h, label, side });
  return { w: 116, h: 226, line: [36, 108, 72, 108], items: [
    key('R', 18, 14, 9, 17, 'R', 'l'), { id: 'T', x: 18, y: 34, kind: 'hole', r: 7, label: 'T' }, key('A', 54, 10, 9, 14, 'A', 'l'), key('GS', 70, 16, 9, 15, 'G♯', 'r'),
    hole('L1', 34, '1'), hole('L2', 57, '2'), key('EbL', 66, 69, 13, 5, 'E♭', 'r'), hole('L3', 80, '3'),
    key('Cs', 84, 88, 18, 8, 'C♯', 'r'), key('LFs', 92, 99, 14, 8, 'F♯', 'r'), key('LE', 76, 99, 14, 8, 'E', 'l'), key('LF', 84, 110, 16, 8, 'F', 'r'),
    key('S1', 22, 78, 11, 7, '1', 'l'), key('S2', 22, 87, 11, 7, '2', 'l'), key('S3', 22, 96, 11, 7, '3', 'l'), key('S4', 22, 105, 11, 7, '4', 'l'),
    hole('R1', 130, '1'), hole('R2', 153, '2'), key('BR', 42, 165, 13, 5, 'B', 'l'), hole('R3', 177, '3'),
    key('RFs', 30, 200, 15, 9, 'F♯', 'l'), key('RGs', 48, 200, 15, 9, 'G♯', 'r'), key('RE', 30, 212, 15, 9, 'E', 'l'), key('RF', 48, 212, 15, 9, 'F', 'r'),
  ] };
}
