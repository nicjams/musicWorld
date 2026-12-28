// The Boehm flute in numbers, and the piccolo, which is the same thing at half the length: where every hole is, what
// opens and closes it, where the fingers go, and the fingering chart. Plain math, runs in node.
//
// Lengths along the tube are mm from the middle of the embouchure hole. They come from measured flutes (the hole for A
// at 327, the C-sharp hole at 237, the E-flat hole at 493, the end at 598) and, between those, from the length that
// sounds each note less one end correction of 66 mm, which meets all the measured ones; see README.
import { LP, build, readChart, table, tube } from './wind/mech.js';
import { tubeSolid } from './wind/motion.js';

export const FEET = { C: 'C foot', B: 'B foot' };
const HOLE = { trds: 195, trd: 211, csm: 237, th: 265, b: 284, bb: 305, a: 327, g2: 350.6, gs: 350.6, g: 375, fs: 401.6, f: 429.4, e: 459, ds: 493, d: 523, cs: 558, c: 595 };

/** S: { kind: 'flute' | 'piccolo', foot: 'C' | 'B', holes: 'open' | 'closed' } */
export function flute(S = {}) {
  const small = S.kind === 'piccolo', foot = small ? 'D' : S.foot === 'B' ? 'B' : 'C', k = small ? 0.5 : 1, w = small ? 0.64 : 1, head = small ? 42 : 72;
  const P = (x) => head + x * k, long = small ? head + 278 : foot === 'B' ? head + 637 : head + 598;
  const R = small ? table([[0, 8.6], [80, 8.6], [120, 9.2], [long, 7.6]]) : table([[0, 8.9], [head + 100, 9.9], [long, 9.9]]), y0 = small ? 205 : 440, body = tube(R, y0);
  const rod = (phi, h, a, b) => ({ phi, h: h * w, s: [P(a), P(b)] }), hole = (id, phi, d) => ({ s: P(HOLE[id]), phi, h: 2.3 * w, d: d * w });
  const MAIN = -60, H = 4.2, BACK = -78, HB = 6.4, FOOT = -14, HF = 5.2;
  const keys = {
    trds: { rod: rod(BACK, HB, 186, 448), pad: hole('trds', -118, 7.6), shut: true, open: 2.2, on: (t) => t.TrDs },
    trd: { rod: rod(BACK, HB, 186, 448), pad: hole('trd', -118, 7.6), shut: true, open: 2.2, on: (t) => t.TrD },
    csm: { rod: rod(MAIN, H, 226, 270), pad: hole('csm', 0, 7.4), note: 73, open: 2.6, on: (t) => t.L1 },
    th: { rod: rod(-128, 5, 246, 286), pad: hole('th', 172, 13.4), note: 72, open: 2.6, on: (t) => Math.max(t.TB, t.TBb) },
    thb: { rod: rod(-128, 5, 246, 286), on: (t) => t.TBb, travel: 2.6 },
    b: { rod: rod(MAIN, H, 271, 295), pad: hole('b', 0, 13.4), note: 71, open: 2.6, on: (t) => Math.max(t.L2, t.TBb, t.R1, t.ShBb || 0) },
    bb: { rod: rod(MAIN, H, 295, 316), pad: hole('bb', 0, 13.4), note: 70, open: 2.6, on: (t) => t.L2 },
    a: { rod: rod(MAIN, H, 316, 362), pad: hole('a', 13, 13.6), note: 69, open: 2.6, on: (t) => t.L3 },
    g2: { rod: rod(MAIN, H, 316, 362), pad: hole('g2', 13, 13.6), note: 68, open: 2.6, on: (t) => t.L3 },
    gs: { rod: rod(MAIN, H, 340, 366), pad: hole('gs', -112, 13.4), note: 68, shut: true, open: 2.6, on: (t) => t.GS },
    g: { rod: rod(MAIN, H, 364, 387), pad: hole('g', 0, 14), note: 67, open: 2.6, on: (t) => Math.max(t.R1, t.R2, t.R3) },
    fs: { rod: rod(MAIN, H, 387, 415), pad: hole('fs', 0, 14), note: 66, open: 2.6, on: (t) => t.R1 },
    f: { rod: rod(MAIN, H, 415, 444), pad: hole('f', 0, 14), note: 65, open: 2.6, on: (t) => t.R2 },
    e: { rod: rod(MAIN, H, 444, 472), pad: hole('e', 0, 14), note: 64, open: 2.6, on: (t) => t.R3 },
    ds: { rod: rod(FOOT, HF, 480, 508), pad: hole('ds', 50, 14), note: 63, shut: true, open: 2.6, on: (t) => t.Eb },
    ...(small ? {} : {
      shb: { rod: rod(BACK, HB, 186, 448), on: (t) => t.ShBb, travel: 2.2 },
      d: { rod: rod(FOOT, HF, 508, 536), pad: hole('d', -72, 14.4), note: 62, open: 2.6, on: (t) => Math.max(t.Cs, t.C, t.B || 0) },
      cs: { rod: rod(FOOT, HF, 536, 570), pad: hole('cs', -72, 14.4), note: 61, open: 2.6, on: (t) => Math.max(t.C, t.B || 0) },
      ...(foot === 'B' ? { c: { rod: rod(FOOT, HF, 570, 608), pad: hole('c', -72, 14.4), note: 60, open: 2.6, on: (t) => t.B }, bl: { rod: rod(FOOT, HF, 508, 536), on: (t) => t.B, travel: 2.4 } } : {}),
    }),
  };
  const top = 6.1 * w, c = (f, key, at, phi = 0, h = top, r = 6.5, more = {}) => ({ f, key, s: P(at), phi, h, r: r * (small ? 0.72 : 1), ...more });
  const touches = {
    TBb: c(0, 'thb', 254, 176, 5.4 * w, 4.6, { tag: 'B♭', name: 'thumb B♭ lever' }), TB: c(0, 'th', 273, 178, 5.8 * w, 6, { tag: 'B', name: 'thumb B key' }),
    L1: c(1, 'csm', 259), L2: c(2, 'bb', HOLE.bb), L3: c(3, 'g2', HOLE.g2, 13), GS: c(4, 'gs', 356, 62, 6.4 * w, 5.2, { tag: 'G♯' }),
    R1: c(6, 'fs', HOLE.fs), R2: c(7, 'f', HOLE.f), R3: c(8, 'e', HOLE.e),
    TrD: c(7, 'trd', 415.5, -24, 7.4 * w, 3.6, { tag: 'D tr', name: 'D trill key' }), TrDs: c(8, 'trds', 444.3, -24, 7.4 * w, 3.6, { tag: 'D♯ tr', name: 'D♯ trill key' }),
    Eb: c(9, 'ds', 487, -56, 8.4 * w, 5.6, { tag: 'E♭' }),
    ...(small ? {} : { ShBb: c(6, 'shb', 388.3, -24, 7.4, 3.6, { tag: 'B♭ sh', name: 'B♭ shake key' }), Cs: c(9, 'd', 503, -52, 8.6, 4.2, { tag: 'C♯' }), C: c(9, 'cs', 512, -54, 8.6, 3.6, { tag: 'C' }), ...(foot === 'B' ? { B: c(9, 'bl', 519.5, -56, 8.6, 3.4, { tag: 'B' }) } : {}) }),
  };
  const sys = build({
    id: ['flute', S.kind, foot, S.holes].join('-'), name: small ? 'Piccolo' : 'Flute', noun: small ? 'piccolo' : 'flute', small, foot, open: S.holes !== 'closed' && !small, k, w, P, long, head, MAIN, H, BACK, HB, FOOT, HF,
    body, keys, touches, lowest: small ? 62 : foot === 'B' ? 59 : 60, transpose: small ? -12 : 0, breath: small ? { longest: 11, easy: 6.5 } : { longest: 9.5, easy: 5.5 }, vib: { pitch: 0.12, air: 0.14, rate: 5.2 }, hover: small ? 8 : 10,
    home: ['TB', 'L1', 'L2', 'L3', 'GS', '', 'R1', 'R2', 'R3', 'Eb', '', ''],
    lane: { 0: 'B, B♭', 4: 'G♯', 9: 'foot' }, slides, hands: hands(small, P, body), diagram: diagram(foot),
    solid: tubeSolid(R, y0, 3),
  });
  sys.chart = readChart(sys, chartText(foot));
  return sys;
}

// ---------------------------------------------------------------- the chart
/** Notes with the thumb down can be played on the B key or on the B-flat lever: whoever stays on the lever has B-flat for nothing, but not B. */
const both = (line) => { const [n, r = ''] = line.split('|'), [name, keys] = n.split(':'), c = +(r.trim().split(' ')[0] || 0), why = r.trim().split(' ').slice(1).join(' '); return `${name}: TB ${keys} | ${c} ${why}\n${name}: TBb ${keys} | ${c + 0.03} ${why}`; };
function chartText(foot) {
  const low = [foot === 'B' && 'B3: 123456 B', foot !== 'D' && 'C4: 123456 C', foot !== 'D' && 'C#4: 123456 Cs', 'D4: 123456', 'Eb4: 123456 Eb'].filter(Boolean).map(both).join('\n');
  const two = (o) => ['E: 12345 Eb', 'F: 1234 Eb', 'F#: 1236 Eb', 'F#: 1235 Eb | 1.8 middle-finger F♯', 'G: 123 Eb', 'G#: 123 GS Eb', 'A: 12 Eb'].map((l) => both(l.replace(':', o + ':'))).join('\n') + `
    Bb${o}: TB 1 4 Eb
    Bb${o}: TBb 1 Eb | 0.03 thumb B♭
    ${foot === 'D' ? '' : `Bb${o}: TB 1 ShBb Eb | 1 shake key`}
    B${o}: TB 1 Eb
    C${o + 1}: 1 Eb
    C#${o + 1}: Eb`;
  return `
    == 1
    ${low}
    ${two(4)}
    == 2
    ${both('D5: 23456')}
    ${both('Eb5: 23456 Eb')}
    ${two(5)}
    == 3
    ${both('D6: 23 Eb')}
    ${both('Eb6: 123 GS 456 Eb')}
    ${both('E6: 1245 Eb')}
    ${both('F6: 134 Eb')}
    F#6: TB 136 Eb
    F#6: TB 135 Eb | 1.8 middle-finger F♯
    G6: 123 Eb
    G#6: 23 GS Eb
    ${both('A6: 24 Eb')}
    == 4
    ${both('Bb6: 4 TrD')}
    B6: TB 13 TrDs
    C7: 123 GS 4${foot === 'B' ? ' B' : ''}
  `;
}
/** Fingers that go from one key to another without lifting: what that costs. */
function slides(f, a, b) {
  if (f === 0) return 0.7;                                            // from the B key to the lever: a small roll
  if (f === 9) { const o = ['Eb', 'Cs', 'C', 'B'], d = Math.abs(o.indexOf(a) - o.indexOf(b)); return a === 'Eb' || b === 'Eb' ? 1.6 + 0.4 * d : 0.8 * d; }
  if (f === 7 || f === 8) return 1.2;
  return null;
}

// ---------------------------------------------------------------- the hands
// Held to the player's right: the left hand comes round from the far side, the flute resting on the root of its index
// finger, the right hand from the player's side with the thumb underneath. Found by tools/fit.mjs for least strain.
function hands(small, P, body) {
  const y = (x) => body.y0 - P(x), rest = (at) => body.at(P(at), 178, 0);
  const F = small ? { L: { at: [-16.58, 28.44, -17.61], along: [-0.22, -0.61, 0.76], back: [0.9, 0.19, 0.4], lean: 0.11 }, R: { at: [-40.48, -58.41, -6.78], along: [0.74, 0.33, 0.59], back: [-0.66, 0.16, 0.74], lean: 0.59 } }
    : { L: { at: [19.71, 153.59, -50.66], along: [-0.4, -0.66, 0.64], back: [0.7, 0.24, 0.67], lean: 0.22 }, R: { at: [-44.85, -67.85, -11.93], along: [0.38, 0.47, 0.8], back: [-0.88, -0.1, 0.47], lean: 0.18 } };
  return {
    L: { ...F.L, bend: 50, lies: body.at(P(240), 100, 9).p, s: y(306), follow: 0.2, over: [-1, 0, 0], thumb: { ...rest(265), aim: [-0.6, 0.35, 0.3] }, elbow: [60, 270, -300], move: [0.014, 0.014, 0.014], turn: [0.3, 0.3, 0.3] },
    R: { ...F.R, s: y(440), follow: 0.2, over: [1, 0, 0], thumb: { ...rest(412), aim: [0.7, 0.4, 0.2] }, elbow: [-60, -170, -330], move: [0.014, 0.014, 0.014], turn: [0.3, 0.3, 0.3] },
  };
}

// ---------------------------------------------------------------- the printed chart
function diagram(foot) {
  const items = [
    { id: 'TBb', x: 12, y: 16, kind: 'key', w: 15, h: 11, label: 'B♭', side: 'l' }, { id: 'TB', x: 12, y: 32, kind: 'key', w: 15, h: 13, label: 'B', side: 'l' },
    { id: 'L1', x: 44, y: 14, kind: 'hole', label: '1' }, { id: 'L2', x: 44, y: 38, kind: 'hole', label: '2' }, { id: 'L3', x: 44, y: 62, kind: 'hole', label: '3' }, { id: 'GS', x: 68, y: 72, kind: 'key', w: 10, h: 20, label: 'G♯', side: 'r' },
    { id: 'R1', x: 44, y: 108, kind: 'hole', label: '1' }, { id: 'R2', x: 44, y: 138, kind: 'hole', label: '2' }, { id: 'R3', x: 44, y: 168, kind: 'hole', label: '3' },
    { id: 'TrD', x: 26, y: 123, kind: 'key', w: 14, h: 7, label: 'D tr', side: 'l' }, { id: 'TrDs', x: 26, y: 153, kind: 'key', w: 14, h: 7, label: 'D♯ tr', side: 'l' },
    { id: 'Eb', x: 60, y: 190, kind: 'key', w: 12, h: 21, label: 'E♭', side: 'r' },
  ];
  if (foot !== 'D') items.push({ id: 'ShBb', x: 26, y: 97, kind: 'key', w: 14, h: 7, label: 'B♭ sh', side: 'l' }, { id: 'Cs', x: 60, y: 208, kind: 'key', w: 15, h: 9, label: 'C♯', side: 'r' }, { id: 'C', x: 60, y: 219, kind: 'key', w: 15, h: 8, label: 'C', side: 'r' });
  if (foot === 'B') items.push({ id: 'B', x: 60, y: 229, kind: 'key', w: 15, h: 8, label: 'B', side: 'r' });
  return { w: 96, h: foot === 'B' ? 236 : foot === 'C' ? 226 : 204, line: [30, 85, 58, 85], items };
}
