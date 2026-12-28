// The conservatoire oboe in numbers: where every hole is, what opens and closes it, where the fingers go, and the
// fingering chart. Plain math, runs in node.
//
// Lengths along the tube are mm from the top of the wood (the reed stands about 47 mm out of it). The tube is a narrow
// cone, so it overblows at the octave: from C-sharp 5 up the same fingerings come again, helped by the half hole and
// then by one octave key or the other.
// Frame and units as in ../../../lilyFlute/web/js/wind/mech.js.
import { build, readChart, table } from '../../../lilyFlute/web/js/wind/mech.js';
import { tubeSolid } from '../../../lilyFlute/web/js/wind/motion.js';

export const JOINTS = { lower: 265, bell: 440, end: 590 };
const HOLE = { o2: 96, o1: 118, L1: 146, cv: 168, L2: 184, bbv: 205, L3: 219, gs: 255, R1: 292, R2: 329, f: 345, R3: 363, eb: 392, d: 412, cs: 430, c: 456, b: 515 };

export function oboe() {
  const y0 = 295, R = table([[0, 7], [5, 7.6], [18, 10], [32, 10.6], [46, 9.2], [62, 8], [90, 8], [160, 9.4], [250, 11], [258, 12.6], [274, 12.8], [284, 11.6], [360, 12.4], [428, 13.6], [434, 15.6], [446, 15.8], [456, 14.4], [505, 15.4], [545, 17.6], [572, 20.6], [583, 21.2], [JOINTS.end, 20.4]]);
  const body = { R, y0, at: (s, phi, up = 0) => { const a = phi / 57.29578, n = [Math.sin(a), 0, Math.cos(a)], r = R(s) + up; return { p: [n[0] * r, y0 - s, n[2] * r], n }; } };
  const rod = (phi, up, a, b) => ({ phi, h: up, s: [a, b] }), hole = (id, phi, d) => ({ s: HOLE[id], phi, h: 2.6, d }), across = (s, phi, up) => ({ a: body.at(s, phi - 26, up).p, b: body.at(s, phi + 26, up).p });
  // a finger's own plate, open at rest
  const plate = (id, note, d) => ({ rod: rod(52, 4.6, HOLE[id] - 10, HOLE[id] + 10), pad: hole(id, 0, d), note, open: 1.7, on: (t) => (id === 'L1' ? Math.max(t.L1, t.HH) : t[id]) });
  const keys = {
    // the second octave key shuts the first (semi-automatic), so the thumb may stay down
    o1: { rod: across(143, 180, 5), pad: { ...hole('o1', 180, 5), h: 4 }, shut: true, open: 2, on: (t) => t.O1 * (1 - t.O2) },
    o1t: { rod: across(147, 180, 7), on: (t) => t.O1, travel: 2 },
    o2: { rod: across(112, 62, 5), pad: { ...hole('o2', 62, 5), h: 4 }, shut: true, open: 2, on: (t) => t.O2 },
    L1: plate('L1', 73, 7.4), L2: plate('L2', 71, 7.6), L3: plate('L3', 69, 8), R1: plate('R1', 67, 9), R2: plate('R2', 66, 9.4), R3: plate('R3', 64, 10),
    // the small holes for C and B-flat, opened by the right index finger while the finger above them is up
    cv: { rod: rod(-66, 4.4, 162, 298), pad: hole('cv', -30, 4.4), note: 72, shut: true, open: 1.8, on: (t) => t.R1 * (1 - t.L2) },
    bbv: { rod: rod(-82, 5, 199, 302), pad: hole('bbv', -34, 5), note: 70, shut: true, open: 1.8, on: (t) => t.R1 * (1 - t.L3) },
    gs: { rod: rod(40, 5, 236, 261), pad: hole('gs', 4, 7), note: 68, shut: true, open: 2.2, on: (t) => t.GS * (1 - t.R1) }, gst: { rod: rod(46, 6.6, 236, 247), on: (t) => t.GS, travel: 2.2 },
    f: { rod: rod(-48, 5, 338, 358), pad: hole('f', -80, 8), note: 65, shut: true, open: 2.2, on: (t) => Math.max(t.RF, t.LF) }, lf: { rod: rod(116, 5, 238, 350), on: (t) => t.LF, travel: 2.4 },
    eb: { rod: rod(-34, 6.2, 380, 398), pad: hole('eb', 0, 9), note: 63, shut: true, open: 2.4, on: (t) => Math.max(t.Eb, t.LEb) }, leb: { rod: rod(104, 6.2, 258, 396), on: (t) => t.LEb, travel: 2.4 },
    d: { rod: rod(-90, 5, 391, 418), pad: hole('d', -52, 10), note: 62, open: 2.4, on: (t) => Math.max(t.C, t.Cs, t.LB, t.LBb) },
    cs: { rod: rod(-14, 6.2, 380, 436), pad: hole('cs', 18, 10), note: 61, shut: true, open: 2.4, on: (t) => t.Cs },
    c: { rod: rod(122, 6.6, 246, 462), pad: hole('c', 70, 11.5), note: 60, open: 2.6, on: (t) => Math.max(t.LB, t.LBb) },
    b: { rod: rod(134, 5, 248, 521), pad: hole('b', 78, 12), note: 59, open: 2.6, on: (t) => t.LBb },
  };
  const c = (f, key, at, phi, up, r = 5, more = {}) => ({ f, key, s: at, phi, h: up, r, ...more }), PH = 4.6;
  const touches = {
    O1: c(0, 'o1t', 172, 180, 5.6, 5, { tag: '8va', name: 'first octave key' }), O2: c(10, 'o2', 136, 74, 7, 5, { tag: '8va 2', name: 'second octave key', joint: 2 }),
    L1: c(1, 'L1', HOLE.L1, 0, PH, 6), HH: c(1, 'L1', HOLE.L1 + 11, 0, PH, 5, { tag: '½', name: 'half hole' }), L2: c(2, 'L2', HOLE.L2, 0, PH, 6), L3: c(3, 'L3', HOLE.L3, 0, PH, 6),
    GS: c(4, 'gst', 240, 66, 8.4, 4.6, { tag: 'G♯', name: 'G♯ key' }), LF: c(4, 'lf', 243, 92, 8.4, 4.2, { tag: 'F', name: 'left F' }), LB: c(4, 'c', 252, 72, 8.6, 4.4, { tag: 'B', name: 'low B' }), LBb: c(4, 'b', 256, 96, 8.4, 4.4, { tag: 'B♭', name: 'low B♭' }), LEb: c(4, 'leb', 264, 76, 8.6, 4.2, { tag: 'E♭', name: 'left E♭' }),
    R1: c(6, 'R1', HOLE.R1, 0, PH, 6.4), R2: c(7, 'R2', HOLE.R2, 0, PH, 6.6), R3: c(8, 'R3', HOLE.R3, 0, PH, 6.8), RF: c(8, 'f', 350, -22, 6.6, 4.4, { tag: 'F', name: 'right F' }),
    Eb: c(9, 'eb', 385, -66, 8.4, 4.8, { tag: 'E♭', name: 'E♭ key' }), Cs: c(9, 'cs', 387, -42, 8.6, 4.6, { tag: 'C♯', name: 'C♯ key' }), C: c(9, 'd', 397, -56, 8.4, 5, { tag: 'C', name: 'C key' }),
  };
  const sys = build({
    id: 'oboe', name: 'Oboe', noun: 'oboe', R, HOLE, JOINTS, PH, body, keys, touches, lowest: 58, transpose: 0,
    breath: { longest: 18, easy: 10 }, vib: { pitch: 9, air: 0.05, rate: 5.4 }, hover: 9,
    home: ['', 'L1', 'L2', 'L3', 'GS', '', 'R1', 'R2', 'R3', 'Eb', '', ''], lane: { 0: '8va', 10: '8va 2' }, laneName: { 10: 'Side' }, slides, hands: hands(body), diagram: diagram(), solid: tubeSolid(R, y0, 2),
    also: (ids) => (ids.includes('HH') ? ' half' : ''),
  });
  sys.chart = readChart(sys, CHART); return sys;
}

// ---------------------------------------------------------------- the chart (sounding = written)
const CHART = `
  == 1
  Bb3: 123 LBb 456 C
  Bb3: 123 LBb 456 | 0.3
  B3: 123 LB 456 C
  B3: 123 LB 456 | 0.3
  C4: 123 456 C
  C#4: 123 456 Cs
  D4: 123 456
  Eb4: 123 456 Eb
  Eb4: 123 LEb 456 | 0.35 left E♭
  E4: 123 45
  F4: 123 45 RF
  F4: 123 LF 45 | 0.3 left F
  F4: 123 46 Eb | 0.55 forked
  F4: 123 46 | 0.6 forked
  F#4: 123 4
  G4: 123
  G#4: 123 GS
  A4: 12
  Bb4: 12 4
  B4: 1
  C5: 1 4
  == 2
  C#5: HH 23 456 Cs
  D5: HH 23 456
  Eb5: HH 23 456 Eb
  Eb5: HH 23 LEb 456 | 0.35 left E♭
  == 3
  E5: O1 123 45
  F5: O1 123 45 RF
  F5: O1 123 LF 45 | 0.3 left F
  F5: O1 123 46 Eb | 0.55 forked
  F5: O1 123 46 | 0.6 forked
  F#5: O1 123 4
  G5: O1 123
  G#5: O1 123 GS
  == 4
  A5: O1 O2 12
  A5: O2 12 | 0.15
  Bb5: O1 O2 12 4
  Bb5: O2 12 4 | 0.15
  B5: O1 O2 1
  B5: O2 1 | 0.15
  C6: O1 O2 1 4
  C6: O2 1 4 | 0.15
  == 5
  C#6: 23 4 C
  D6: HH 23 C
  D6: HH 23 5 C | 0.3
  D6: 23 C | 0.4
  Eb6: HH 23 LB 56
  Eb6: HH 23 56 Eb | 0.2
  Eb6: HH 23 GS C | 0.2
  E6: O1 HH 23 GS 56 Eb
  E6: O1 HH 2 | 0.6
  F6: O1 HH 2 GS 56 Eb
  F6: O1 HH 2 GS | 0.4
  F#6: O1 12 LF 45
  F#6: O1 HH 2 4 C | 0.3
  F#6: O1 12 4 C | 0.3
  F#6: O1 12 46 | 0.4
  G6: O1 13 4
  G6: O1 HH 2 4 | 0.2
  G6: O1 1 4 | 0.3
  G#6: O1 13 LB 56
  G#6: O1 1 4 C | 0.3
  A6: O1 HH 3 5
  A6: O1 3 56 | 0.2
  A6: O1 4 | 0.4
`;
/** Straight from key to key. The third finger of the right hand cannot well go from its plate to the F key: hence the left F and the forked one. */
function slides(f, a, b) {
  const two = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (f === 1) return 0.3;                                              // the finger rolls down onto the half-hole plate
  if (f === 8) return 1.6;
  if (f === 4) return two('LB', 'LBb') ? 1 : two('GS', 'LB') || two('GS', 'LF') ? 1.4 : 2;
  if (f === 9) return two('C', 'Cs') || two('C', 'Eb') ? 1 : 1.6;
  if (f === 10 || f === 0) return 0.5;
  return null;
}

// ---------------------------------------------------------------- the hands: found with lilyFlute/tools/fit.mjs
function hands(body) {
  const y = (s) => body.y0 - s, rest = (s) => body.at(s, 180, 1);
  return {
    L: { s: y(184), follow: 0.15, over: [-1, 0, 0], thumb: { ...rest(186), aim: [-0.7, 0.55, 0.2] }, elbow: [250, y(190) - 190, -170], idle: 0.75, move: [0.012, 0.012, 0.012], turn: [0.22, 0.2, 0.22], at: [98.94, 83.89, -11], along: [-0.97, 0.24, 0.07], back: [0.5, 0.76, -0.42], lean: 0, pip: [31.38, -1.88, -5.13], bone: [21.48, -26.42, -27.21] },
    R: { s: y(332), follow: 0.2, over: [1, 0, 0], thumb: { p: body.at(318, 180, 4).p, n: body.at(318, 180).n, aim: [0.75, 0.5, 0.2] }, elbow: [-270, y(330) - 150, -190], idle: 0.75, move: [0.013, 0.013, 0.013], turn: [0.2, 0.18, 0.2], at: [-118.04, -43.78, -20.65], along: [0.72, 0.42, 0.55], back: [-0.95, 0.19, 0.25], lean: 0.09 },
  };
}

// ---------------------------------------------------------------- the printed chart
function diagram() {
  const hole = (id, y, label, r = 8.5) => ({ id, x: 54, y, kind: 'hole', r, label }), key = (id, x, y, w, h, label, side) => ({ id, x, y, kind: 'key', w, h, label, side });
  return { w: 116, h: 212, line: [36, 116, 72, 116], items: [
    key('O2', 82, 14, 8, 16, '2nd', 'r'), key('O1', 20, 24, 9, 17, '8va', 'l'), hole('L1', 14, '1'), key('HH', 54, 28, 13, 6, '½', 'r'), hole('L2', 47, '2'), hole('L3', 70, '3'),
    key('GS', 76, 84, 13, 8, 'G♯', 'l'), key('LF', 92, 84, 13, 8, 'F', 'r'), key('LB', 76, 96, 13, 8, 'B', 'l'), key('LBb', 92, 96, 13, 8, 'B♭', 'r'), key('LEb', 84, 108, 16, 7, 'E♭', 'r'),
    hole('R1', 132, '1'), hole('R2', 154, '2'), key('RF', 34, 165, 13, 8, 'F', 'l'), hole('R3', 176, '3'),
    key('Eb', 30, 192, 15, 8, 'E♭', 'l'), key('Cs', 48, 192, 15, 8, 'C♯', 'r'), key('C', 39, 203, 18, 8, 'C', 'r'),
  ] };
}
