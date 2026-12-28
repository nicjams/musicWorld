// The Roland JP-8000 as data: two patches (u, l: Upper and Lower) inside a performance, with the
// ranges printed in its owner's manual. Sounds, phrases and motions are our own.
import { flag, num, pick } from '../../spec.js';
export const rig = { name: 'Roland JP-8000', short: 'JP-8000', lo: 36, hi: 84, octaves: [0, 0], keysAt: 0, height: 0.76, size: [0.925, 0.349, 0.113], play: 'keys', sounds: [[81, 'Sunrise Anthem'], [80, 'Willow Reed'], [89, 'Cathedral of Glass'], [48, 'White Cliffs'], [50, 'Moth Orchestra'], [38, 'Cellar Door'], [39, 'Undertow'], [62, 'Brass Weather'], [16, 'Paper Organ'], [14, 'Copper Bells'], [30, 'Howl at Dawn'], [122, 'Wind in Wires']] };

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Middle C is C4 here, as in the manual. */
export const noteName = (n) => NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
export const WAVES = ['SUPER SAW', 'TRIANGLE MOD', 'NOISE', 'FEEDBACK OSC', 'SQUARE', 'SAWTOOTH', 'TRIANGLE'];
/** What the two sliders of oscillator 1 are called for each wave. */
export const CONTROLS = [['Detune', 'Mix'], ['Offset', 'LFO1 Depth'], ['Cutoff Freq', 'Resonance'], ['Harmonics', 'Feedback Amount'], ['Pulse Width', 'PWM Depth'], ['Shape', 'LFO1 Depth'], ['Shape', 'LFO1 Depth']];
export const CHORUSES = ['SUPER CHORUS SLW', 'SUPER CHORUS MID', 'SUPER CHORUS FST', 'SUPER CHORUS CLR', 'FLANGER SLOW', 'FLANGER DEEP', 'FLANGER FAST', 'DEEP PHASING SLW', 'JET PHASING', 'TWISTING', 'FREEZE PHASE 1', 'FREEZE PHASE 2'];
export const DELAYS = ['PANNING L->R', 'PANNING R->L', 'PANNING SHORT', 'MONO SHORT', 'MONO LONG'];
/** Lengths the chorus, delay and LFO 1 can follow, in quarter notes. The delay stops at a half note. */
export const SYNCS = [['OFF', 0], ['1/16', 1 / 4], ['1/8(3)', 1 / 3], ['1/16.', 3 / 8], ['1/8', 1 / 2], ['1/4(3)', 2 / 3], ['1/8.', 3 / 4], ['1/4', 1], ['1/2(3)', 4 / 3], ['1/4.', 3 / 2], ['1/2', 2], ['1/1(3)', 8 / 3], ['1/2.', 3], ['1/1', 4], ['2/1(3)', 16 / 3], ['1/1.', 6], ['2/1', 8], ...[3, 4, 5, 6, 7, 8].map((n) => [n + ' MEASURES', 4 * n])];
const names = (a) => a.map((x) => x[0]);

/**
 * Beat patterns of the arpeggiator: name, notes per quarter, steps. X x o: next note, loud to soft; r: the last
 * note again; s: next note, sliding; C, D: whole chord strummed up or down; b: lowest note; -: held on; .: rest.
 */
export const BEATS = [
  ['1/4', 1, 'x'], ['1/6', 1.5, 'x'], ['1/8', 2, 'x'], ['1/12', 3, 'x'], ['1/16', 4, 'x'], ['1/32', 8, 'x'],
  ['PORTA-A1', 4, 'Xs'], ['PORTA-A2', 4, 'XsxsX.xs'], ['PORTA-A3', 4, 'X-s-x-s-'], ['PORTA-A4', 4, 'X.xsX.s-'], ['PORTA-B1', 4, 'X--s--x-'], ['PORTA-B2', 4, 'XxsxXs.sx-s.XxsX'], ['PORTA-B3', 4, 'X-.sx.s-'], ['PORTA-B4', 3, 'XssXss'],
  ['SEQUENCE-A1', 4, 'XoxoXoxo'], ['SEQUENCE-A2', 4, 'XooXooXo'], ['SEQUENCE-A3', 4, 'X.xX.xX.'], ['SEQUENCE-A4', 4, 'Xo.xXo.xXo.xXxxx'], ['SEQUENCE-B1', 4, '..x-..x-'], ['SEQUENCE-B2', 4, 'b.x-b.x-'], ['SEQUENCE-B3', 4, 'boxoboxx'], ['SEQUENCE-C1', 4, 'X--x--x-'], ['SEQUENCE-C2', 4, 'X--x--x-x-x-x--x'], ['SEQUENCE-D1', 4, 'X-xoX-xo'], ['SEQUENCE-D2', 4, 'XxoxxXox'], ['SEQUENCE-D3', 4, 'bbXbbXbX'],
  ['ECHO1', 4, 'X.r.r.r.'], ['ECHO2', 4, 'X..r..r.'], ['ECHO3', 4, 'Xrrr'],
  ['MUTE1', 4, 'xoxo', 0.3], ['MUTE2', 4, 'X.ox.ox.', 0.3], ['MUTE3', 4, 'XooxooXo', 0.25], ['MUTE4', 4, 'X..X..X.', 0.4], ['MUTE5', 4, 'b.xb.xx.', 0.35], ['MUTE6', 3, 'XooXoo', 0.35],
  ['STRUMMING1', 2, 'C-DC'], ['STRUMMING2', 4, 'C--DC-D-'], ['STRUMMING3', 4, 'C-.D.DCD'], ['STRUMMING4', 4, '..C-..C-', 0.5],
  ['REFRAIN1', 4, 'C--r--r-C-r-C---'], ['REFRAIN2', 4, 'XxxCXxx.'], ['PERCUSSION1', 4, 'b.CobxCo', 0.3], ['PERCUSSION2', 4, 'b..xC.x.', 0.3], ['PERCUSSION3', 3, 'b.xC.x', 0.3],
  ['WALKING BASS', 1, 'X-x-Xxxx', 0.8], ['HARP', 8, 'XxxxoooooxxxXXxx'], ['RANDOM', 4, '?'],
];

const time = (n, o) => num(n, 0, 127, 0, { step: 1, ...o }), amount = (n, def = 0, o) => num(n, 0, 127, def, { step: 1, ...o }), depth = (n, def = 0, o) => num(n, -64, 63, def, { step: 1, ...o });
/** The settings of one patch. cc: the controller each answers to in the manual's list. */
const PATCH = {
  lw: pick('LFO1 Waveform', ['TRIANGLE', 'SAWTOOTH', 'SQUARE', 'S&H']), lr: amount('LFO1 Rate', 64, { cc: 16 }), lf: time('LFO1 Fade', { cc: 20 }),
  ring: flag('Ring Modulator'), dest: pick('LFO1&Env Dest', ['OSC1+2', 'OSC2', 'X-MOD DEPTH']), bal: amount('Osc Balance', 0, { cc: 8, show: (v) => (v === 64 ? 'OSC1=OSC2' : String(v)) }), xmod: amount('X-Mod Depth', 0, { cc: 70 }), olfo: depth('Osc LFO1 Depth', 0, { cc: 18 }), oenv: depth('Pitch Env Depth', 0, { cc: 25 }), oA: time('Pitch Env A', { cc: 26 }), oD: time('Pitch Env D', { cc: 27 }),
  wave: pick('OSC1 Waveform', WAVES, 5), c1: amount('OSC1 Control1', 8, { cc: 4 }), c2: amount('OSC1 Control2', 0, { cc: 76 }),
  o2w: pick('OSC2 Waveform', ['SQUARE', 'SAWTOOTH', 'TRIANGLE'], 2), sync: flag('Osc Sync'), rng: num('OSC2 Range', -25, 25, 0, { step: 1, cc: 21, show: (v) => (v < -24 ? '-WIDE' : v > 24 ? '+WIDE' : (v > 0 ? '+' : '') + v) }), fine: num('OSC2 Fine/Wide', -50, 50, 0, { step: 1, cc: 77 }), pw: amount('OSC2 Pulse Width', 0, { cc: 78 }), pwm: amount('OSC2 PWM Depth', 0, { cc: 79 }),
  slope: pick('Cutoff Slope', ['-12dB/oct', '-24dB/oct'], 1), type: pick('Filter Type', ['HPF', 'BPF', 'LPF'], 2), cut: amount('Cutoff Freq', 127, { cc: 74 }), res: amount('Resonance', 0, { cc: 71 }), key: depth('Filter Key Foll', 0, { cc: 30 }), flfo: depth('Filter LFO1 Dpt', 0, { cc: 19 }), fenv: depth('Filter Env Dpt', 0, { cc: 81 }), fA: time('Filter Env A', { cc: 82 }), fD: amount('Filter Env D', 64, { cc: 83 }), fS: amount('Filter Env S', 64, { cc: 28 }), fR: amount('Filter Env R', 30, { cc: 29 }),
  lvl: amount('Amp Level', 100, { cc: 7 }), alfo: depth('Amp LFO1/Pan', 0, { cc: 80 }), pan: pick('Pan Switch', ['OFF', 'AUTO PAN', 'MANUAL PAN']), aA: time('Amp Env A', { cc: 73 }), aD: amount('Amp Env D', 64, { cc: 75 }), aS: amount('Amp Env S', 127, { cc: 31 }), aR: amount('Amp Env R', 30, { cc: 72 }),
  bass: depth('Tone Bass', 0, { cc: 92 }), treb: depth('Tone Treble', 0, { cc: 95 }), cT: pick('Chorus Type', CHORUSES), cl: amount('Chorus Level', 0, { cc: 93 }), dT: pick('Delay Type', DELAYS), dt: amount('Delay Time', 80, { cc: 12 }), df: amount('Delay Feedback', 40, { cc: 13 }), dl: amount('Delay Level', 0, { cc: 94 }),
  l2r: amount('LFO2 Rate', 80, { cc: 17 }), l2p: depth('LFO2 Pitch Dpt', 14, { cc: 22 }), l2f: depth('LFO2 Filter Dpt', 0, { cc: 23 }), l2a: depth('LFO2 Amp Depth', 0, { cc: 24 }),
  porta: flag('Portamento'), pt: amount('Portamento Time', 30, { cc: 5 }), mono: flag('Mono'), legato: flag('Legato'), vel: flag('Velocity', true), oct: num('Osc Shift', -2, 2, 0, { step: 1, unit: 'OCT' }), bu: num('Bend Range Up', 0, 24, 2, { step: 1 }), bd: num('Bend Range Down', 0, 24, 2, { step: 1 }),
};
/** What the performance keeps for each part. */
const PART = { tr: num('Part Transpose', -24, 24, 0, { step: 1 }), cs: pick('Chorus Sync', [...names(SYNCS), 'LFO1']), ds: pick('Delay Sync', names(SYNCS.slice(0, 11))), ls: pick('LFO Sync', names(SYNCS)) };
export const PKEYS = Object.keys(PATCH), KEYS = [...PKEYS, ...Object.keys(PART)];
/** The sliders and knobs: what the ribbon, velocity, a pedal and Motion Control can move. */
export const MOVES = PKEYS.filter((k) => PATCH[k].cc);
const both = (p) => Object.fromEntries(Object.entries({ ...PATCH, ...PART }).map(([k, s]) => [`${p}.${k}`, p === 'l' && s.cc ? { ...s, cc: undefined } : s]));
export const params = {
  vol: num('Volume', 0, 127, 100, { step: 1 }), mode: pick('Key Mode', ['SINGLE', 'DUAL', 'SPLIT']), sel: pick('Panel Select', ['LOWER', 'UPPER', 'LOWER&UPPER'], 1),
  detune: num('Part Detune', -50, 50, 0, { step: 1 }), out: pick('Output Assign', ['MIX OUT', 'PARALLEL OUT']), foot: pick('Pedal Assign', ['OFF', 'MODULATION', 'PANPOT', 'EXPRESSION', 'RIBBON UP', 'RIBBON DOWN', ...MOVES.map((k) => PATCH[k].name.toUpperCase())], 3), voices: pick('Voice Assign', ['6-2', '5-3', '4-4', '3-5', '2-6'], 2), split: num('Split Point', 0, 127, 60, { step: 1, show: noteName }),
  adest: pick('Arpeggio Dest', ['LOWER&UPPER', 'LOWER', 'UPPER']), beat: pick('Arp Beat Ptn', names(BEATS), 4), arp: flag('Arpeggio/RPS'), amode: pick('Arpeggio Mode', ['UP', 'DOWN', 'UP&DOWN', 'RANDOM', 'RPS']), arng: num('Arpeggio Range', 1, 4, 1, { step: 1, unit: 'OCT' }), hold: flag('Arpeggio Hold'), tempo: num('Tempo', 20, 250, 120, { step: 1 }),
  trig: flag('Indv Trig Sw'), tdest: pick('Trig Dest', ['FILTER', 'AMP', 'FILTER&AMP']), motion: pick('Motion Control', ['OFF', '1', '2']), mset: pick('Motion Set', ['SET A', 'SET B']), again: flag('Motion Restart'),
  ...both('u'), ...both('l'),
};

// ---------------------------------------------------------------- phrases of the RPS and motions
export const TICKS = 24, BAR = 96;                          // per quarter note, per measure
export const QUANTS = [['OFF', 0], ['1/16(3)', 4], ['1/16', 6], ['1/8(3)', 8], ['1/8', 12], ['1/4(3)', 16], ['1/4', 24]], GATES = ['REAL', 'STACCATO', '33%', '50%', '66%', '100%'], METRO = ['Type1: VOLUME 4', 'Type1: VOLUME 3', 'Type1: VOLUME 2', 'Type1: VOLUME 1', 'OFF', 'Type2: VOLUME 1', 'Type2: VOLUME 2', 'Type2: VOLUME 3', 'Type2: VOLUME 4'];
const THIRD = [4, 4, 3, 4, 3, 4, 3, 4, 4, 3, 4, 3];         // each key's chord as it stands in C major, borrowed ones major
/**
 * The phrase on a key, 37 to 84: { len: measures, notes: [[tick, note, velocity, length], …] }. Four phrases, one an
 * octave, each played from the key pressed: bass, gated chord, running figure, tune over two measures.
 */
export function phrase(k) {
  const o = Math.floor((k - 37) / 12), r = k, t = THIRD[k % 12], n = [];
  if (o === 0) [[0, 0, 1], [2, 0, 0.6], [3, 12, 0.8], [6, 0, 0.9], [7, 12, 0.6], [10, 0, 1], [11, 7, 0.6], [12, 12, 0.8], [14, 10, 0.7]].forEach(([s, d, v]) => n.push([s * 6, r + d, v, 5]));
  if (o === 1) for (const [s, len, v] of [[0, 2, 1], [3, 1, 0.7], [4, 1, 0.6], [6, 2, 0.95], [9, 1, 0.7], [10, 2, 0.8], [13, 1, 0.7], [14, 1, 0.9]]) for (const d of [0, t, 7]) n.push([s * 6, r + d, v, len * 6 - 1]);
  if (o === 2) [0, 7, 12, t, 7, 12, 12 + t, 7, 0, 12, 7, 12 + t, 19, 12, 7, t].forEach((d, s) => n.push([s * 6, r + d - 12, s % 4 ? (s % 2 ? 0.55 : 0.7) : 1, 5]));
  if (o === 3) [[0, 7, 2], [3, 5, 1], [4, t, 3], [8, 0, 2], [11, 2, 1], [12, t, 4], [16, 7, 2], [19, 12, 1], [20, 10 + (t === 4), 3], [24, 7, 2], [27, 5, 1], [28, 7, 4]].forEach(([s, d, len]) => n.push([s * 6, r + d - 12, s % 8 ? 0.75 : 1, len * 6 - 1]));
  return { len: o === 3 ? 2 : 1, notes: n };
}
const curve = (bars, step, f) => { const a = []; for (let t = 0; t < bars * BAR; t += step) a.push(t, Math.round(f(t / BAR))); return a; }, wave = (x) => 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
/** Motions A-1, A-2, B-1, B-2: { len: measures, tracks: { setting: [tick, value, tick, value, …] } }. */
export const MOTIONS = [
  { len: 4, tracks: { cut: curve(4, 4, (t) => 34 + 78 * wave(t / 4 + 0.5)), res: curve(4, 8, (t) => 30 + 45 * wave(t / 2)) } },
  { len: 1, tracks: { cut: curve(1, 6, (t) => [104, 48, 76, 40, 92, 52, 40, 84, 104, 48, 70, 96, 44, 88, 60, 112][Math.floor(t * 16 + 0.01)]) } },
  { len: 2, tracks: { rng: curve(2, 12, (t) => 24 * wave(t / 2)), res: curve(2, 8, (t) => 20 + 60 * wave(t)) } },
  { len: 2, tracks: { c1: curve(2, 6, (t) => 20 + 90 * wave(t / 2)), treb: curve(2, 6, (t) => -20 + 50 * wave(t)), dl: curve(2, 8, (t) => 90 * wave(t / 2 + 0.5)) } },
];

// ---------------------------------------------------------------- sounds
export const CATS = ['LEAD', 'PAD', 'STRINGS', 'BRASS', 'KEYS', 'BASS', 'ARP', 'RPS', 'MOTION', 'SPLIT', 'FX', 'USER'];
const base = { name: 'INIT PATCH', ...Object.fromEntries(Object.entries({ ...PATCH, ...PART }).map(([k, s]) => [k, s.def])), rib: {}, vd: {} };
export const blank = () => ({ ...base, rib: {}, vd: {} });
const perf = Object.fromEntries(Object.entries(params).filter(([k]) => !k.includes('.')).map(([k, s]) => [k, s.def]));
/** A performance from what differs from the initial one. vd: what full velocity adds; rib: what the ribbon's right end adds. */
const S = (name, cat, o, u, l = {}) => ({ name, cat, p: { ...perf, ...o, u: { ...blank(), name, ...u }, l: { ...blank(), name: l.wave === undefined ? 'INIT PATCH' : name + ' L', ...l } } });
export const INIT = S('INIT PERFORM', 'USER', {}, { name: 'INIT PATCH' });
const saws = (det, mix, o) => ({ wave: 0, c1: det, c2: mix, ...o });
export const patches = [
  S('Sunrise Anthem', 'LEAD', { mode: 1, detune: 8, tempo: 138 }, saws(58, 100, { cut: 98, key: 20, fenv: 12, fD: 62, fS: 40, aD: 70, aS: 112, aR: 58, treb: 14, bass: -14, cT: 3, cl: 40, dt: 76, df: 58, dl: 62, ds: 6, vd: { cut: 18, lvl: 16 }, rib: { cut: 24, c1: 30 } }), saws(44, 90, { oct: -1, cut: 84, key: 16, aS: 112, aR: 54, lvl: 78, cl: 50, vd: { cut: 14, lvl: 16 }, rib: { cut: 24 } })),
  S('Cathedral of Glass', 'PAD', { mode: 1 }, saws(40, 110, { cut: 70, key: 14, fenv: 14, fA: 88, fD: 90, fS: 70, aA: 82, aR: 92, flfo: 5, lr: 24, cl: 90, dt: 100, df: 66, dl: 50, bass: -10, vd: { cut: 14 }, rib: { cut: 40 } }), { wave: 1, c1: 34, c2: 20, bal: 40, o2w: 2, rng: 12, fine: 6, lr: 20, cut: 62, slope: 0, aA: 92, aR: 98, lvl: 66, cT: 7, cl: 80, rib: { c1: 60 } }),
  S('White Cliffs', 'STRINGS', {}, saws(48, 127, { cut: 88, key: 18, slope: 0, aA: 58, aR: 74, cl: 100, dt: 96, df: 48, dl: 46, bass: -12, treb: 6, vd: { cut: 12, aA: -20, lvl: 14 }, rib: { cut: 30 } })),
  S('Howl at Dawn', 'LEAD', {}, { wave: 3, c1: 30, c2: 78, cut: 108, res: 12, mono: true, legato: true, porta: true, pt: 34, aA: 6, aR: 40, l2p: 18, l2r: 84, dt: 90, df: 60, dl: 58, cT: 0, cl: 30, bu: 2, bd: 12, vd: { c2: 24 }, rib: { c1: 70, c2: 40 } }),
  S('Razor Tide', 'LEAD', {}, { wave: 5, c1: 8, o2w: 1, sync: true, rng: 7, bal: 116, dest: 1, oenv: 38, oA: 0, oD: 74, cut: 112, res: 22, fenv: 8, mono: true, legato: true, porta: true, pt: 26, aR: 36, cT: 3, cl: 56, dt: 84, df: 52, dl: 50, ds: 6, l2p: 14, vd: { oenv: 14, cut: 12 }, rib: { rng: 14 } }),
  S('Tin Lantern', 'KEYS', {}, { wave: 1, c1: 84, c2: 22, lr: 40, bal: 34, o2w: 2, rng: 12, cut: 74, key: 26, res: 24, fenv: 26, fD: 66, fS: 14, aD: 84, aS: 30, aR: 58, cT: 9, cl: 34, dt: 72, df: 44, dl: 48, dT: 1, vd: { fenv: 22, lvl: 24 }, rib: { c1: -70 } }),
  S('Moth Orchestra', 'STRINGS', {}, { wave: 4, c1: 26, c2: 60, lr: 42, bal: 62, o2w: 0, pw: 40, pwm: 72, fine: 9, cut: 84, key: 16, slope: 0, aA: 54, aR: 70, cT: 1, cl: 96, dt: 98, df: 40, dl: 34, vd: { cut: 14, lvl: 14 }, rib: { cut: 30, pwm: 40 } }),
  S('Cellar Door', 'BASS', {}, { wave: 5, c1: 8, o2w: 0, rng: -12, pw: 12, bal: 60, oct: -1, cut: 44, res: 46, key: 12, fenv: 26, fD: 56, fS: 18, aD: 80, aS: 100, aR: 22, mono: true, legato: true, porta: true, pt: 14, bass: 12, vd: { fenv: 20, lvl: 14 }, rib: { cut: 40 } }),
  S('Rubber Verdict', 'ARP', { arp: true, amode: 2, arng: 2, beat: 6, tempo: 132, hold: false }, { wave: 5, c1: 8, cut: 40, res: 96, key: 10, fenv: 28, fD: 50, fS: 6, fR: 20, aD: 70, aS: 80, aR: 16, mono: true, legato: true, pt: 22, oct: -1, dt: 80, df: 58, dl: 40, ds: 6, bass: 10, vd: { fenv: 26, res: 14, lvl: 12 }, rib: { cut: 50 } }),
  S('Tide Machine', 'MOTION', { motion: 1, tempo: 128, again: true }, saws(52, 105, { cut: 60, key: 14, res: 30, aS: 118, aR: 60, cT: 5, cl: 40, dt: 90, df: 60, dl: 56, ds: 6, vd: { lvl: 10 }, rib: { c1: 60 } })),
  S('Harbor Lights', 'SPLIT', { mode: 2, sel: 1, voices: 3, split: 60, tempo: 124 }, saws(50, 96, { cut: 96, key: 16, aA: 4, aR: 50, cl: 36, dt: 88, df: 56, dl: 58, ds: 6, vd: { cut: 16, lvl: 14 }, rib: { cut: 24, bend: 1 } }), { wave: 4, c1: 14, o2w: 1, rng: -12, bal: 56, cut: 50, res: 34, fenv: 24, fD: 54, fS: 16, aD: 80, aS: 96, aR: 20, mono: true, bass: 14, vd: { fenv: 18 } }),
  S('Violet Plucks', 'KEYS', { tempo: 136 }, saws(54, 92, { cut: 46, key: 24, res: 14, fenv: 44, fD: 78, fS: 0, fR: 60, aD: 92, aS: 0, aR: 60, cT: 3, cl: 44, dt: 80, df: 70, dl: 72, ds: 6, treb: 10, vd: { fenv: 18, lvl: 22 }, rib: { fD: 40 } })),
  S('Copper Bells', 'KEYS', {}, { wave: 6, c1: 20, o2w: 2, ring: true, rng: 19, fine: 4, bal: 92, cut: 112, slope: 0, key: 10, fenv: -16, fA: 80, aD: 98, aS: 0, aR: 90, cT: 1, cl: 40, dt: 104, df: 60, dl: 50, vd: { bal: 20, lvl: 26 }, rib: { fine: 40 } }),
  S('Night Motorway', 'ARP', { mode: 1, voices: 1, arp: true, amode: 0, arng: 2, adest: 1, beat: 14, tempo: 126, hold: true }, saws(36, 120, { cut: 64, key: 12, aA: 74, aR: 88, lvl: 78, cl: 90, dl: 30, dt: 100, rib: { cut: 40 } }), { wave: 4, c1: 30, c2: 26, lr: 30, cut: 52, res: 40, key: 16, fenv: 30, fD: 46, fS: 4, aD: 60, aS: 40, aR: 34, dT: 0, ds: 6, dt: 80, df: 62, dl: 60, vd: { fenv: 22, lvl: 20 }, rib: { cut: 44 } }),
  S('One Finger Club', 'RPS', { arp: true, amode: 4, hold: true, tempo: 134 }, saws(46, 90, { cut: 62, key: 16, res: 26, fenv: 30, fD: 52, fS: 10, aD: 66, aS: 70, aR: 34, cl: 40, dt: 80, df: 52, dl: 44, ds: 6, vd: { fenv: 18, lvl: 20 }, rib: { cut: 50, res: 40 } })),
  S('Wind in Wires', 'FX', {}, { wave: 2, c1: 52, c2: 100, o2w: 2, bal: 14, ring: true, rng: 7, cut: 100, slope: 0, flfo: 14, lw: 3, lr: 40, aA: 80, aR: 96, cT: 4, cl: 90, dt: 110, df: 76, dl: 70, l2f: 30, rib: { c1: 40, c2: -60 } }),
  S('Willow Reed', 'LEAD', {}, { wave: 4, c1: 0, c2: 10, lr: 72, lf: 60, olfo: 7, o2w: 2, rng: 12, bal: 30, cut: 70, key: 22, slope: 0, fenv: 12, fD: 60, fS: 50, aA: 16, aR: 36, mono: true, legato: true, porta: true, pt: 12, cl: 24, dt: 98, df: 44, dl: 40, vd: { cut: 20, lvl: 20 }, rib: { bend: 1, lvl: 10 } }),
  S('Brass Weather', 'BRASS', {}, { wave: 5, c1: 8, o2w: 1, fine: 7, bal: 64, dest: 0, oenv: -10, oD: 34, cut: 56, key: 14, res: 10, fenv: 24, fA: 32, fD: 68, fS: 74, fR: 40, aA: 14, aR: 40, cl: 64, dt: 90, df: 30, dl: 24, vd: { fenv: 24, fA: -20, lvl: 18, oenv: -6 }, rib: { cut: 30 } }),
  S('Paper Organ', 'KEYS', { mode: 1 }, { wave: 6, c1: 46, o2w: 2, rng: 19, bal: 44, cut: 104, slope: 0, aR: 14, cT: 9, cl: 56, vd: {}, rib: { c1: 50 } }, { wave: 4, c1: 0, o2w: 2, rng: 24, bal: 40, oct: -1, cut: 80, key: 12, slope: 0, aR: 14, lvl: 80, cT: 2, cl: 50, rib: { cut: 30 } }),
  S('Broken Satellite', 'FX', {}, { wave: 6, c1: 60, o2w: 1, rng: 25, fine: 14, xmod: 84, dest: 2, olfo: 40, lw: 3, lr: 80, type: 1, cut: 72, res: 70, flfo: 26, aD: 90, aS: 90, aR: 80, pan: 1, alfo: 50, cT: 11, cl: 60, dt: 84, df: 80, dl: 70, rib: { xmod: 40, fine: 36 } }),
  S('Gated Skyline', 'SPLIT', { mode: 2, sel: 1, voices: 4, split: 48, arp: true, amode: 0, beat: 16, tempo: 132, trig: true, tdest: 0, hold: true }, saws(48, 110, { cut: 48, key: 14, res: 30, fenv: 34, fD: 66, fS: 20, fR: 50, aR: 40, cl: 60, dt: 80, df: 60, dl: 60, ds: 6, rib: { cut: 44 } }), { wave: 4 }),
  S('Metal Insects', 'MOTION', { motion: 1, mset: 1, tempo: 120 }, { wave: 5, c1: 8, o2w: 0, pw: 20, sync: true, bal: 110, cut: 90, res: 30, key: 16, aD: 80, aS: 100, aR: 44, cT: 8, cl: 70, dt: 88, df: 66, dl: 60, ds: 6, vd: { cut: 16, lvl: 14 }, rib: { cut: 30 } }),
  S('Twelve Winters', 'PAD', { mode: 1 }, { wave: 2, c1: 70, c2: 92, bal: 30, o2w: 2, rng: 12, cut: 92, slope: 0, aA: 90, aR: 100, lvl: 80, cT: 7, cl: 90, dt: 112, df: 70, dl: 60, dT: 1, pan: 1, alfo: 30, lr: 20, rib: { c1: 24 } }, { wave: 5, c1: 60, c2: 50, lr: 26, o2w: 1, fine: -8, bal: 60, cut: 60, key: 14, aA: 86, aR: 96, cT: 5, cl: 60, rib: { cut: 40 } }),
  S('Undertow', 'BASS', {}, { wave: 6, c1: 34, o2w: 2, rng: -12, bal: 64, oct: -1, cut: 80, slope: 0, dest: 0, oenv: 12, oD: 24, aD: 90, aS: 90, aR: 24, mono: true, porta: true, legato: true, pt: 24, bass: 16, vd: { c1: 40, lvl: 16 }, rib: { c1: 60 } }),
];
export const size = 128;
export const LEVELS = {"Sunrise Anthem":0.7,"Cathedral of Glass":0.7,"White Cliffs":0.76,"Howl at Dawn":0.93,"Razor Tide":1.09,"Tin Lantern":1.57,"Moth Orchestra":0.35,"Cellar Door":0.52,"Rubber Verdict":0.76,"Tide Machine":0.85,"Harbor Lights":0.69,"Violet Plucks":1.94,"Copper Bells":1.36,"Night Motorway":0.93,"One Finger Club":1.16,"Wind in Wires":0.67,"Willow Reed":0.44,"Brass Weather":0.56,"Paper Organ":0.48,"Broken Satellite":1.63,"Gated Skyline":1.31,"Metal Insects":0.75,"Twelve Winters":0.96,"Undertow":0.46};
