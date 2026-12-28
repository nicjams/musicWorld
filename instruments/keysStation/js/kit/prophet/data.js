// The Sequential Prophet-6 as data: its settings with the number ranges of its manual, how the knobs turn
// into times and frequencies, its scales, and sounds made for this copy.
import { defaults, flag, num, pick } from '../../spec.js';

export const rig = {
  name: 'Sequential Prophet-6', short: 'Prophet-6', lo: 36, hi: 84, octaves: [0, 0], keysAt: 0, height: 0.75, size: [0.813, 0.323, 0.117], play: 'keys',
  sounds: [[62, 'Brass'], [81, 'Sync lead'], [50, 'Strings'], [89, 'Soft pad'], [38, 'Bass'], [95, 'Sweep'], [98, 'Bells'], [7, 'Clavi'], [4, 'Electric piano']],
};

// ---------------------------------------------------------------- what the numbers mean
export const lfoHz = (k) => 0.022 * (500 / 0.022) ** (k / 254), attackTime = (k) => 0.001 * 8000 ** (k / 127), decayTime = (k) => 0.002 * 8000 ** (k / 127), glideTime = (k) => 0.004 * 1200 ** (k / 127);
export const CUT0 = 8.1758;                                // the filters at 0, in Hz; every number is a semitone
/** The step of the clock in beats, and how much of a pair of steps the first one takes. */
export const VALUES = [['Half', 2], ['Qtr', 1], ['8th D', 0.75], ['8th', 0.5], ['8th S', 0.5, 0.6], ['8th T', 1 / 3], ['16th', 0.25], ['16th S', 0.25, 2 / 3], ['16th T', 1 / 6], ['32nd', 0.125]];
/** Delay times with Clock Sync, in beats, as the display names them. */
export const TIMES = [['16', 0.25], ['16d', 0.375], ['8t', 1 / 3], ['8', 0.5], ['8d', 0.75], ['4t', 2 / 3], ['4', 1], ['4d', 1.5], ['2', 2], ['2d', 3], ['1', 4]];
const CYCLES = [32, 16, 8, 6, 4, 3, 2, 1.5, 1, 0.75, 2 / 3, 0.5, 1 / 3, 0.25, 1 / 6, 0.125];
export const place = (list, k, max) => list[Math.min(list.length - 1, Math.floor(k / (max + 1) * list.length))], lfoBeats = (k) => place(CYCLES, k, 254);
export const VEL_CURVES = [1, 0.75, 0.55, 0.4, 1.35, 1.8, 2.4, 3.2], AT_CURVES = [1, 0.75, 0.55, 0.4, 1.35, 1.8, 2.4, 3.2];
export const PRIOS = [['LO', 'low'], ['LOr', 'low', true], ['LAS', 'last'], ['LAr', 'last', true], ['Hi', 'high'], ['Hir', 'high', true]].map(([show, pick, again]) => ({ show, pick, again })), GLIDES = ['Fr', 'FrA', 'Ft', 'FtA'];
const DELAY = ['time', 'repeats'], SWEEP = ['rate', 'depth'], HALL = ['time', 'early reflections'];
export const EFFECTS = [['oFF', 'Off', ['', '']], ['bbd', 'Bucket-brigade delay', DELAY], ['ddL', 'Digital delay', DELAY], ['CHO', 'Chorus', SWEEP], ['PH1', 'Phaser, high resonance', SWEEP], ['PH2', 'Phaser, low resonance', SWEEP], ['PH3', 'Phaser of the seventies', SWEEP], ['rin', 'Ring modulator', ['frequency', 'follows the lowest key from 64']], ['FL1', 'Flanger, high resonance', SWEEP], ['FL2', 'Flanger, tape', SWEEP], ['HAL', 'Hall', HALL], ['rOO', 'Room', HALL], ['PLA', 'Plate', HALL], ['SPr', 'Spring', ['decay', 'tone']]].map(([show, name, knobs]) => ({ show, name, knobs }));

const secs = (law) => ({ show: (k) => { const t = law(k); return `${Math.round(k)} (${t < 0.01 ? (t * 1000).toFixed(1) : t < 1 ? Math.round(t * 1000) : t.toFixed(1)} ${t < 1 ? 'ms' : 's'})`; } }), hz = (f) => (f < 10 ? f.toFixed(2) : f < 1000 ? Math.round(f) : (f / 1000).toFixed(1) + ' k') + (f < 1000 ? ' Hz' : 'Hz');
const to = (name, max, def = 0, o) => num(name, 0, max, def, { step: 1, ...o }), both = (name, def = 0, cc) => num(name, -127, 127, def, { step: 1, cc }), HALF = ['Off', 'Half', 'Full'];
const semis = { show: (v) => `${v > 24 ? '+' : ''}${Math.round(v - 24)} semitones` }, shape = { show: (v) => (v < 6 ? 'triangle' : v < 121 ? 'triangle to saw' : v < 134 ? 'sawtooth' : v < 249 ? 'saw to pulse' : 'pulse') }, width = { show: (v) => `${Math.round(v / 2.55)} %` }, cut = { show: (k) => `${Math.round(k)} (${hz(Math.min(22000, CUT0 * 2 ** (k / 12)))})` };
const effect = (k, name, list) => ({ [k + 'Type']: pick(`${name} type`, EFFECTS.slice(0, list).map((x) => x.name)), [k + 'Mix']: to(`${name} mix`, 127, 40), [k + '1']: to(`${name} parameter 1`, 255, 100), [k + '2']: to(`${name} parameter 2`, 127, 50), [k + 'Sync']: flag(`${name} clock sync`) });
export const params = {
  o1: to('Oscillator 1 frequency', 60, 24, { ...semis, cc: 67 }), o1Shape: to('Oscillator 1 shape', 254, 127, { ...shape, cc: 70 }), o1Pw: to('Oscillator 1 pulse width', 255, 128, { ...width, cc: 71 }), sync: flag('Sync 1 to 2'),
  o2: to('Oscillator 2 frequency', 60, 24, { ...semis, cc: 75 }), o2Fine: num('Oscillator 2 fine', -127, 127, 0, { step: 1, cc: 76, show: (v) => `${v > 0 ? '+' : ''}${(v / 2.54).toFixed(1)} cents` }), o2Shape: to('Oscillator 2 shape', 254, 127, { ...shape, cc: 78 }), o2Pw: to('Oscillator 2 pulse width', 255, 128, { ...width, cc: 79 }), o2Low: flag('Oscillator 2 low frequency'), o2Key: flag('Oscillator 2 keyboard', true),
  slop: to('Slop', 127, 6), mix1: to('Oscillator 1 level', 127, 100, { cc: 69 }), mix2: to('Oscillator 2 level', 127, 0, { cc: 77 }), sub: to('Sub octave level', 127, 0, { cc: 8 }), noise: to('Noise level', 127),
  hpCut: to('High-pass cutoff', 164, 0, { ...cut, cc: 106 }), hpRes: to('High-pass resonance', 255, 0, { cc: 107 }), hpEnv: both('High-pass envelope amount', 0, 54), hpVel: flag('High-pass velocity', false, { cc: 109 }), hpKey: pick('High-pass keyboard', HALF, 0, { cc: 108 }),
  lpCut: to('Low-pass cutoff', 164, 164, { ...cut, cc: 102 }), lpRes: to('Low-pass resonance', 255, 0, { cc: 103 }), lpEnv: both('Low-pass envelope amount', 0, 47), lpVel: flag('Low-pass velocity', false, { cc: 105 }), lpKey: pick('Low-pass keyboard', HALF, 0, { cc: 104 }),
  fA: to('Filter attack', 127, 0, { ...secs(attackTime), cc: 50 }), fD: to('Filter decay', 127, 60, { ...secs(decayTime), cc: 51 }), fS: to('Filter sustain', 127, 64, { cc: 52 }), fR: to('Filter release', 127, 45, { ...secs(decayTime), cc: 53 }),
  vAmt: to('Amplifier envelope amount', 127, 127, { cc: 40 }), vVel: flag('Amplifier velocity', false, { cc: 41 }), vA: to('Amplifier attack', 127, 0, { ...secs(attackTime), cc: 43 }), vD: to('Amplifier decay', 127, 60, { ...secs(decayTime), cc: 44 }), vS: to('Amplifier sustain', 127, 127, { cc: 45 }), vR: to('Amplifier release', 127, 45, { ...secs(decayTime), cc: 46 }),
  pmEnv: both('Poly Mod filter envelope'), pmOsc: both('Poly Mod oscillator 2'), pmFreq: flag('Poly Mod to frequency 1'), pmShape: flag('Poly Mod to shape 1'), pmPw: flag('Poly Mod to pulse width 1'), pmLp: flag('Poly Mod to low-pass'), pmHp: flag('Poly Mod to high-pass'),
  lfoRate: to('LFO frequency', 254, 140), lfoSync: flag('LFO sync'), lfoShape: pick('LFO shape', ['Triangle', 'Sawtooth', 'Reverse sawtooth', 'Square', 'Random']), lfoAmt: to('LFO initial amount', 255), lfo1: flag('LFO to frequency 1', true), lfo2: flag('LFO to frequency 2', true), lfoPw: flag('LFO to pulse widths'), lfoAmp: flag('LFO to amplitude'), lfoLp: flag('LFO to low-pass'), lfoHp: flag('LFO to high-pass'),
  atAmt: both('Aftertouch amount', 60), at1: flag('Aftertouch to frequency 1'), at2: flag('Aftertouch to frequency 2'), atLfo: flag('Aftertouch to LFO amount'), atAmp: flag('Aftertouch to amplitude'), atLp: flag('Aftertouch to low-pass'), atHp: flag('Aftertouch to high-pass'),
  dist: to('Distortion', 127, 0, { cc: 9 }), fxOn: flag('Effects'), ...effect('a', 'Effect A', 10), ...effect('b', 'Effect B', 14),
  bpm: num('Tempo', 30, 250, 120, { step: 1, show: (v) => `${Math.round(v)} BPM` }), value: pick('Clock value', VALUES.map((x) => x[0]), 6, { cc: 62 }), arp: flag('Arpeggiator', false, { cc: 58 }), arpOct: pick('Arpeggiator octaves', ['1', '2', '3'], 0, { cc: 60 }), arpMode: pick('Arpeggiator mode', ['Up', 'Down', 'Up and down', 'Random', 'Assign'], 0, { cc: 59 }),
  glide: flag('Glide', false, { cc: 65 }), glideRate: to('Glide rate', 127, 40), glideMode: pick('Glide mode', GLIDES, 0, { cc: 5 }), unison: flag('Unison'), uniN: pick('Unison voices', ['1', '2', '3', '4', '5', '6', 'Chord'], 5), prio: pick('Key mode', PRIOS.map((x) => x.show), 2),
  bendR: num('Pitch wheel range', 0, 12, 2, { step: 1 }), pan: to('Pan spread', 127, 20), vol: to('Program volume', 127, 100),
};
/** What a knob of an effect does now. slot: a or b; k: 1 or 2. */
export function knobOf(p, slot, k) {
  const e = EFFECTS[p[slot + 'Type']], v = p[slot + k], sync = p[slot + 'Sync'] && (p[slot + 'Type'] === 1 || p[slot + 'Type'] === 2) && k === 1; return { name: e.knobs[k - 1], v, show: sync ? place(TIMES, v, 255)[0] : p[slot + 'Type'] === 7 && k === 2 ? (v > 63 ? 'on' : 'oFF') : String(Math.round(v)) };
}

// ---------------------------------------------------------------- the scales of Globals: Alt Tuning
const C4 = 261.6256, carlos = '1 17/16 9/8 19/16 5/4 21/16 11/8 3/2 13/8 27/16 7/4 15/8', cents = (l) => l.map((c) => 2 ** (c / 1200)), fifth = 696.578;
const scale = (key, f, steps) => ({ key, f, steps: typeof steps === 'string' ? steps.split(' ').map((q) => { const [a, b = 1] = q.split('/'); return a / b; }) : steps }), equal = (n) => scale(60, C4, cents(Array.from({ length: n }, (_, i) => 1200 * i / n)));
export const SCALES = [
  null, scale(36, 55, carlos), scale(69, 440, carlos), scale(60, 260, cents([0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5].map((k) => (((k * fifth) % 1200) + 1200) % 1200))), equal(24), equal(19), equal(31),   // harmonics, Carlos, meantone, equal steps
  scale(60, C4, '1 256/243 9/8 32/27 81/64 4/3 729/512 3/2 128/81 27/16 16/9 243/128'), scale(69, 440, '1 16/15 9/8 6/5 5/4 7/5 3/2 8/5 5/3 9/5 15/8'), scale(69, 440, '1 16/15 10/9 6/5 5/4 4/3 64/45 3/2 8/5 5/3 16/9 15/8'),   // Pythagorean, 7-limit tritone, 3-5 lattice
  scale(69, 440, '1 9/8 8/7 7/6 9/7 21/16 4/3 3/2 32/21 12/7 7/4 63/32'), scale(60, C4, '1 15/14 9/8 7/6 5/4 4/3 7/5 3/2 14/9 5/3 7/4 15/8'), scale(58, 240, '1 1 9/8 7/6 5/4 4/3 11/8 3/2 3/2 7/4 7/4 15/8'),   // 3-7 lattice, Other Music, pelog and slendro
  scale(60, C4, '1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 16/9 15/8'), scale(60, C4, '1 25/24 10/9 6/5 5/4 4/3 45/32 3/2 8/5 5/3 16/9 15/8'),                                    // just major, just minor
  scale(67, 392, '1 81/80 33/32 21/20 16/15 12/11 11/10 10/9 9/8 8/7 7/6 32/27 6/5 11/9 5/4 14/11 9/7 21/16 4/3 27/20 11/8 7/5 10/7 16/11 40/27 3/2 32/21 14/9 11/7 8/5 18/11 5/3 27/16 12/7 7/4 16/9 9/5 20/11 11/6 15/8 40/21 64/33 160/81'),   // Partch
  scale(60, C4, cents([0, 151, 204, 294, 355, 498, 649, 702, 853, 906, 996, 1057])),       // Arabic
];
SCALES[8].steps.splice(5, 0, 4 / 3);                       // the manual prints eleven steps here; the fourth is missing
/** The pitch of a key in scale n, as a fractional MIDI number. */
export function tuned(n, key) {
  const s = SCALES[n]; if (!s) return key; let f; if (n === 1 && key >= 36 && key <= 95) f = 27.5 * (key - 34); else { const k = key - s.key, c = s.steps.length, o = Math.floor(k / c); f = s.f * s.steps[k - o * c] * 2 ** o; } return Math.max(0, Math.min(135, 69 + 12 * Math.log2(f / 440)));
}

// ---------------------------------------------------------------- sounds, made for this copy
// Oscillator 2 bending Oscillator 1 also raises it on the whole: a triangle at 59 by one semitone, so such bells have it one lower.
const TRI = 0, SAW = 127, PULSE = 254, BASIC = { ...defaults(params), chord: [], seq: [] };
/** A sequence: '-' ties, '.' rests, 48+55 is a chord, ! an accent. */
const steps = (s) => s.split(' ').map((q) => (q === '-' ? 't' : q === '.' ? [] : q.replace('!', '').split('+').map((n) => [+n, q.endsWith('!') ? 1 : 0.7])));
const make = (name, cat, { seq, fx = [], ...o }) => { const p = { ...BASIC, slop: 14, ...o, seq: seq ? steps(seq) : [] }; if (fx.length) { p.fxOn = true; fx.forEach((f, i) => { if (!f) return; const k = 'ab'[i], [type, mix, one, two, sync = false] = f; Object.assign(p, { [k + 'Type']: EFFECTS.findIndex((x) => x.show === type), [k + 'Mix']: mix, [k + '1']: one, [k + '2']: two, [k + 'Sync']: sync }); }); } return { name, cat, p }; };
export const CATS = ['Brass', 'Lead', 'Bells', 'Strings', 'Pad', 'Bass', 'Keys', 'Growl', 'Sequence', 'Effect'];
export const INIT = { name: 'Basic preset', cat: 'Keys', p: BASIC };
const two = { mix1: 90, mix2: 90 }, still = { lfo1: false, lfo2: false };
export const patches = [
  make('Copper Fanfare', 'Brass', { ...two, o2Fine: 14, lpCut: 60, lpRes: 30, lpEnv: 58, lpKey: 1, lpVel: true, fA: 52, fD: 82, fS: 70, fR: 60, vVel: true, vA: 26, vS: 112, vR: 55, atLp: true, atAmt: 34, fx: [0, ['rOO', 34, 90, 40]] }),
  make('Velvet Flugels', 'Brass', { ...two, o2Fine: 10, slop: 24, lpCut: 58, lpRes: 20, lpEnv: 44, lpKey: 1, lpVel: true, fA: 66, fD: 86, fS: 76, fR: 64, vA: 50, vS: 116, vR: 60, atLfo: true, atAmt: 40, fx: [['CHO', 50, 70, 50], ['HAL', 40, 110, 20]] }),
  make('Brass Knuckles', 'Brass', { ...two, o1Shape: 190, o1Pw: 90, o2: 12, o2Fine: 12, sub: 30, dist: 26, lpCut: 66, lpRes: 60, lpEnv: 52, lpVel: true, fA: 34, fD: 66, fS: 44, fR: 42, vVel: true, vS: 96, vR: 42 }),
  make('Slow PWM Bows', 'Strings', { ...two, o1Shape: PULSE, o2Shape: PULSE, o1Pw: 104, o2Pw: 150, o2Fine: 10, lfoRate: 84, lfoAmt: 120, ...still, lfoPw: true, lpCut: 96, lpEnv: 10, lpKey: 1, fA: 74, fR: 82, vA: 68, vR: 80, pan: 60, fx: [['CHO', 40, 60, 60], ['HAL', 46, 120, 30]] }),
  make('Rosin Section', 'Strings', { ...two, o2Fine: 18, slop: 34, hpCut: 50, hpKey: 1, lpCut: 100, lpRes: 20, vA: 62, vR: 74, lfoRate: 142, lfoAmt: 44, atLp: true, atAmt: 40, pan: 70, fx: [0, ['HAL', 44, 100, 50]] }),
  make('High Silk', 'Strings', { mix1: 70, mix2: 84, o2: 36, o2Shape: PULSE, o2Pw: 80, o2Fine: -10, hpCut: 66, hpRes: 40, lpCut: 106, vA: 74, vR: 86, lfoRate: 110, lfoAmt: 80, ...still, lfoPw: true, pan: 90, fx: [['PH2', 50, 50, 70], ['HAL', 56, 150, 20]] }),
  make('Overcast', 'Pad', { mix1: 74, mix2: 100, o2Shape: 40, o2Fine: 12, slop: 30, lpCut: 72, lpRes: 50, lpEnv: 18, lpKey: 1, fA: 88, fD: 96, fS: 76, fR: 94, vA: 78, vR: 94, lfoRate: 80, lfoAmt: 50, ...still, lfoLp: true, pan: 80, fx: [['CHO', 60, 50, 70], ['HAL', 60, 160, 20]] }),
  make('Tidal Sweep', 'Pad', { ...two, o2: 12, o2Fine: 14, lpCut: 40, lpRes: 170, lpEnv: 74, lpKey: 1, fA: 104, fD: 108, fS: 30, fR: 98, vA: 60, vR: 92, pan: 80, fx: [['ddL', 40, 150, 60, true], ['PLA', 44, 130, 30]] }),
  make('Glass Weather', 'Pad', { mix1: 80, mix2: 70, o1Shape: TRI, o2Shape: TRI, o2: 43, pmOsc: 30, pmShape: true, pmEnv: 50, hpCut: 60, hpEnv: 30, lpCut: 104, fA: 90, fD: 100, fS: 40, fR: 96, vA: 80, vR: 98, pan: 100, fx: [['bbd', 44, 170, 70], ['HAL', 60, 170, 30]] }),
  make('Torn Sync', 'Lead', { sync: true, o1: 31, o2Shape: TRI, mix1: 110, mix2: 20, pmEnv: 78, pmFreq: true, lpCut: 122, lpRes: 30, fA: 22, fD: 88, fS: 34, fR: 60, vR: 50, glide: true, glideRate: 24, unison: true, uniN: 0, lfoRate: 146, atLfo: true, atAmt: 50, dist: 16, fx: [['ddL', 30, 130, 46, true], 0] }),
  make('Six Abreast', 'Lead', { ...two, o2Fine: 16, slop: 46, unison: true, uniN: 5, lpCut: 84, lpRes: 60, lpEnv: 40, lpKey: 1, fD: 84, fS: 58, fR: 60, vR: 54, glide: true, glideRate: 44, pan: 90, vol: 70, fx: [['bbd', 36, 150, 50], ['PLA', 30, 90, 40]] }),
  make('Paper Flute', 'Lead', { mix1: 100, o1Shape: 12, noise: 14, hpCut: 48, hpKey: 1, lpCut: 84, lpRes: 40, lpEnv: 20, lpKey: 2, fA: 40, fD: 60, fS: 46, vA: 46, vS: 110, vR: 50, glide: true, glideRate: 30, lfoRate: 144, lfoAmt: 40, atLfo: true, atAmt: 40, vVel: true, fx: [0, ['rOO', 50, 120, 60]] }),
  make('Lone Whistler', 'Lead', { mix1: 0, noise: 10, lpCut: 72, lpRes: 255, lpKey: 2, vA: 40, vR: 56, unison: true, uniN: 0, glide: true, glideRate: 54, lfoRate: 140, lfoAmt: 34, ...still, lfoLp: true, slop: 4, fx: [['bbd', 34, 160, 50], ['SPr', 50, 120, 60]] }),
  make('Struck Bronze', 'Bells', { o1: 23, o1Shape: TRI, o2Shape: TRI, o2: 43, mix1: 110, pmOsc: 59, pmFreq: true, lpCut: 128, vVel: true, vD: 100, vS: 0, vR: 96, pan: 60, fx: [['CHO', 36, 60, 40], ['HAL', 50, 130, 40]] }),
  make('Ice Chimes', 'Bells', { o1: 35, o1Shape: PULSE, o2Shape: TRI, o2: 47, mix1: 120, mix2: 50, vol: 120, pmOsc: 59, pmFreq: true, hpCut: 80, lpCut: 104, lpRes: 80, lpEnv: 26, lpVel: true, vVel: true, fD: 74, fS: 0, vD: 90, vS: 0, vR: 90, pan: 100, fx: [['ddL', 44, 110, 70, true], ['PLA', 50, 140, 20]] }),
  make('Temple Gong', 'Bells', { o1: 7, o2: 18, o2Fine: 60, o2Shape: TRI, mix1: 100, mix2: 50, pmOsc: 76, pmFreq: true, lpCut: 88, lpRes: 40, lpEnv: 24, fA: 36, fD: 102, fS: 0, fR: 102, vVel: true, vD: 112, vS: 0, vR: 110, slop: 30, fx: [['rin', 26, 60, 0], ['HAL', 60, 170, 20]] }),
  make('Gravel Throat', 'Growl', { o2: 12, o2Shape: PULSE, mix1: 100, mix2: 50, pmOsc: 82, pmLp: true, lpCut: 78, lpRes: 110, lpEnv: 26, lpKey: 1, fA: 44, fD: 80, fS: 50, fR: 50, vR: 48, dist: 40, atLp: true, atAmt: 50 }),
  make('Talking Wire', 'Growl', { o1Shape: PULSE, o2: 31, mix1: 110, pmOsc: 100, pmEnv: 40, pmPw: true, pmHp: true, hpCut: 40, hpRes: 120, lpCut: 90, lpRes: 160, lpEnv: 28, fA: 58, fD: 84, fS: 40, vR: 50, lpVel: true, fx: [['PH1', 50, 60, 80], 0] }),
  make('Rubber Floor', 'Bass', { o1: 12, o2: 12, o2Shape: PULSE, o2Fine: 8, mix1: 90, mix2: 70, sub: 80, lpCut: 58, lpRes: 80, lpEnv: 48, lpVel: true, fD: 66, fS: 20, fR: 36, vVel: true, vD: 80, vS: 90, vR: 32, pan: 0 }),
  make('Night Train', 'Bass', { ...two, o1: 12, o2: 12, o2Fine: 14, slop: 40, sub: 60, unison: true, uniN: 3, lpCut: 56, lpRes: 60, lpEnv: 52, lpVel: true, fD: 74, fS: 28, vS: 100, vR: 38, dist: 30, vol: 76, glide: true, glideMode: 1, glideRate: 26, seq: '36! . 36 48 . 36 39 - 41! . 41 53 . 41 43 46' }),
  make('Tripwire Bass', 'Bass', { ...two, o1: 12, o2: 0, o1Shape: PULSE, o2Shape: PULSE, o1Pw: 80, lpCut: 50, lpRes: 140, lpEnv: 60, lpVel: true, fD: 54, fS: 6, vVel: true, vD: 68, vS: 50, vR: 28, pan: 0, bpm: 126, seq: '36! 36 . 36 48 . 36 . 34! 34 . 34 46 . 34 43' }),
  make('Comping Clavi', 'Keys', { o1Shape: PULSE, o1Pw: 36, o2Shape: PULSE, o2Pw: 48, o2Fine: 6, mix1: 122, mix2: 80, vol: 120, hpCut: 58, hpRes: 60, lpCut: 88, lpRes: 80, lpEnv: 34, lpVel: true, fD: 60, fS: 16, fR: 24, vVel: true, vD: 84, vS: 0, vR: 22, fx: [['PH2', 44, 100, 70], 0] }),
  make('Bent Tines', 'Keys', { o1Shape: TRI, o2Shape: TRI, o2: 48, mix1: 110, pmOsc: 30, pmFreq: true, sub: 20, lpCut: 90, lpRes: 20, lpEnv: 26, lpVel: true, fD: 70, fS: 0, vVel: true, vD: 98, vS: 0, vR: 60, pan: 60, fx: [['CHO', 50, 90, 50], ['rOO', 36, 80, 40]] }),
  make('Chapel Reeds', 'Keys', { ...two, o1Shape: PULSE, o2Shape: 220, o2Pw: 70, o2: 36, o2Fine: 5, sub: 60, lpCut: 98, vA: 24, vR: 44, lfoRate: 142, lfoAmt: 36, fx: [['CHO', 44, 150, 30], ['HAL', 50, 130, 40]] }),
  make('Harp of Wires', 'Keys', { ...two, o2: 36, o2Fine: 8, mix2: 70, vol: 120, hpCut: 40, lpCut: 60, lpRes: 60, lpEnv: 54, lpKey: 1, lpVel: true, fD: 76, fS: 0, fR: 82, vVel: true, vD: 94, vS: 0, vR: 84, pan: 110, arpOct: 1, arpMode: 2, bpm: 96, fx: [['ddL', 40, 120, 60, true], ['HAL', 40, 120, 30]] }),
  make('Stacked Fourths', 'Keys', { ...two, o2Fine: 14, unison: true, uniN: 6, chord: [0, 5, 10, 15, 19], prio: 3, lpCut: 66, lpRes: 70, lpEnv: 46, lpVel: true, fD: 74, fS: 34, fR: 60, vS: 80, vR: 58, pan: 90, vol: 80, fx: [['bbd', 40, 140, 60], ['PLA', 36, 110, 40]] }),
  make('Lantern Parade', 'Sequence', { mix1: 90, mix2: 60, o1Shape: 180, o2: 36, o2Shape: TRI, lpCut: 70, lpRes: 90, lpEnv: 46, lpVel: true, fD: 62, fS: 10, fR: 50, vD: 80, vS: 30, vR: 58, pan: 90, bpm: 104, fx: [['ddL', 46, 110, 66, true], ['HAL', 44, 130, 30]], seq: '48+60! 67 72 63 . 67 70+75 - 44+60! 68 72 63 . 67 70+79 - 41+60! 65 72 68 . 67 63+75 - 43+59! 65 71 62 . 67 65+74 -' }),
  make('Falling Satellite', 'Effect', { o2Shape: TRI, o2: 31, mix1: 90, noise: 10, pmEnv: 110, pmOsc: 60, pmFreq: true, lpCut: 100, lpRes: 150, fD: 108, fS: 0, fR: 108, vD: 112, vS: 20, vR: 104, lfoRate: 120, lfoAmt: 40, lfoShape: 4, ...still, lfoLp: true, fx: [['FL1', 60, 50, 90], ['HAL', 70, 200, 20]] }),
];
export const size = 1000;                                  // 500 programs of the user, then the same 500 as they came from the factory
export const LEVELS = { 'Copper Fanfare': 0.98, 'Velvet Flugels': 0.42, 'Brass Knuckles': 0.76, 'Slow PWM Bows': 0.35, 'Rosin Section': 0.67, 'High Silk': 0.43, 'Overcast': 0.55, 'Tidal Sweep': 0.61, 'Glass Weather': 1.33, 'Torn Sync': 0.51, 'Six Abreast': 0.51, 'Paper Flute': 1.63, 'Lone Whistler': 0.17, 'Struck Bronze': 0.79, 'Ice Chimes': 1.95, 'Temple Gong': 1.12, 'Gravel Throat': 0.56, 'Talking Wire': 0.49, 'Rubber Floor': 1.71, 'Night Train': 0.54, 'Tripwire Bass': 1.72, 'Comping Clavi': 1.96, 'Bent Tines': 0.92, 'Chapel Reeds': 0.33, 'Harp of Wires': 2.01, 'Stacked Fourths': 0.92, 'Lantern Parade': 2.05, 'Falling Satellite': 0.75 };
