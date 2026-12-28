// The Continuum as data: the surface, the matrix (what can be patched to what), the settings, the tuning
// tables and the sounds. No page and no audio here, so the engine, the panel and the tests share it.
import { copy, flag, num, pick } from '../../spec.js';

/** The full-size surface: 9350 cents, MIDI notes 15 to 109, with middle C a little left of its middle. */
export const SURF = { lo: 15.25, hi: 108.75 };
export const rig = {
  name: 'Haken Continuum', short: 'Continuum', lo: 15, hi: 109, octaves: [0, 0], keysAt: 0, height: 0.76, size: [1.37, 0.085, 0.235], play: 'touch', manuals: [],
  sounds: [[10, 'Rubbed Goblet'], [12, 'Rosewood Bars'], [13, 'Rosewood Bars'], [14, 'Iron Ring'], [15, 'Pressed Harp'], [24, 'Nylon and Thumb'], [25, 'Nylon and Thumb'], [29, 'Hot Wire'], [30, 'Hot Wire'], [36, 'Diesel Throat'], [38, 'Under the Floor'], [39, 'Under the Floor'], [40, 'Gut and Rosin'], [41, 'Gut and Rosin'], [42, 'Low Wood Bow'], [43, 'Low Wood Bow'], [44, 'Midnight Section'], [46, 'Pressed Harp'], [48, 'Midnight Section'], [49, 'Midnight Section'], [50, 'Midnight Section'], [52, 'Cloister'], [53, 'Cloister'], [54, 'Vowel Walk'], [56, 'Brass Weather'], [57, 'Brass Weather'], [60, 'Brass Weather'], [61, 'Brass Weather'], [68, 'Reed Pipe'], [71, 'Reed Pipe'], [73, 'Bamboo Air'], [75, 'Bamboo Air'], [77, 'Bamboo Air'], [78, 'Singing Saw'], [79, 'Plain Sine'], [80, 'Plain Sine'], [81, 'Singing Saw'], [85, 'Vowel Walk'], [87, 'Diesel Throat'], [88, 'Frozen Window'], [89, 'Slow Aurora'], [92, 'Rubbed Goblet'], [95, 'Slow Aurora'], [96, 'Wind in Wires'], [98, 'Frozen Window'], [110, 'Gut and Rosin'], [122, 'Wind in Wires']],   // named after the patches, so that a song finds its sound
};

// ---------------------------------------------------------------- the matrix
/** Sources: rows of the matrix. The last is the constant 1, for steering a control directly. */
export const ROWS = [['imp', 'Impulse'], ['noi', 'Noise'], ['o1', 'Osc 1'], ['o2', 'Osc 2'], ['o3', 'Osc 3'], ['f1', 'Filter 1'], ['f2', 'Filter 2'], ['a', 'Bank A'], ['b', 'Bank B'], ['w', 'Guide'], ['dir', 'Direct']];
/** Destinations: columns. [id, module, letter, what it does]. */
export const COLS = [
  ...[1, 2, 3].flatMap((n) => [[`o${n}p`, `Osc ${n}`, 'φ', 'phase, in turns'], [`o${n}f`, `Osc ${n}`, 'F', 'pitch, in octaves; from a sound: linear FM'], [`o${n}s`, `Osc ${n}`, 'S', 'spectral balance']]),
  ...[1, 2].flatMap((n) => [[`f${n}i`, `Filter ${n}`, '▲', 'input'], [`f${n}f`, `Filter ${n}`, 'F', 'frequency, in octaves'], [`f${n}q`, `Filter ${n}`, 'Q', 'resonance']]),
  ...['a', 'b'].flatMap((n) => [[n + 'i', `Bank ${n.toUpperCase()}`, '▲', 'excitation (level of the sines)'], [n + 'f', `Bank ${n.toUpperCase()}`, 'F', 'frequency, in octaves'], [n + 'b', `Bank ${n.toUpperCase()}`, 'B', 'ring, in octaves of time (shimmer of the sines)'], [n + 'c', `Bank ${n.toUpperCase()}`, 'C', 'centre, vowel or place between two spectra']]),
  ['wi', 'Guide', '▲', 'input, bow speed or breath'], ['wf', 'Guide', 'F', 'pitch, in octaves'], ['wd', 'Guide', 'D', 'damping'], ['wp', 'Guide', 'P', 'bow force, reed stiffness or pickup'],
  ['out', 'Out', 'S', 'through body and space'], ['dry', 'Out', 'D', 'past them'], ['pan', 'Out', 'P', 'left and right'],
  ['xb', 'Space', 'C', 'body mix'], ['xm', 'Space', 'M', 'space mix'], ['xt', 'Space', 'T', 'space time, in octaves'],
];
/** The last section hears all fingers together, so only the Direct row reaches it. */
export const legal = (row, col) => col[0] !== 'x' || row === 'dir';
export const FORMS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
/** What a point of the matrix can hold: nothing, a formula, a fixed formula or a number. */
export const PINS = ['', ...FORMS, 'W', 'X', 'Y', 'Z', '.02', '.05', '.1', '.2', '.3', '.5', '.7', '1', '1.5', '2', '4', '-.1', '-.3', '-1'];
export const PIN_VALUES = PINS.map((s) => +s || 0);
export const MODS = ['1', 'i', 'ii', 'iii', 'iv', 'gen 1', 'gen 2', 'SG 1', 'SG 2', 'Gate', 'Z', 'Z²', 'Y', '1−Y', 'Strike', 'Slide', 'Push'];
export const CURVES = ['linear', 'squared', 'cubed', 'root', 'S curve', 'hill'], SCALES = [0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8];
export const OSC = ['Sum', 'Saw', 'Square', 'Cluster', 'Formant'], FILT = ['Low 12', 'Low 24', 'High 12', 'Band', 'Notch', 'Ring mod'], BANK = ['Biq bank', 'Mouth', 'Mod man', 'Sines'], GUIDE = ['String', 'Tube', 'Bow', 'Reed'];
/** Mode ratios for a bank, and the spectra a Mod man moves between (from, to), as overtone strengths. */
export const RATIOS = { Harmonic: null, Bar: [1, 2.756, 5.404, 8.933, 13.34, 18.64, 24.8, 31.9], Marimba: [1, 3.984, 10.67, 18.0, 27.0, 38], Bell: [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796, 8.215], Drum: [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.6, 3.652, 4.06, 4.154, 4.6, 4.832, 5.131], Glass: [1, 2.32, 4.25, 6.63, 9.38, 12.22, 15.6, 19.5], Plate: [1, 1.47, 2.09, 2.56, 3.18, 4.1, 4.55, 5.2, 6.05, 6.7, 7.6, 8.3, 9.4, 10.3, 11.6, 12.9] };
const hill = (h, at, w) => Math.exp(-(((h - at) / w) ** 2));
export const SPECTRA = { 'Horn to brass': [(h) => Math.exp(-(h - 1) * 0.9), (h) => (1 + 2 * hill(h, 6, 4)) / h ** 0.5], 'Flute to oboe': [(h) => [1, 0.5, 0.12, 0.05][h - 1] || 0.02 / h, (h) => (0.35 + 1.6 * hill(h, 4, 2) + 0.5 * hill(h, 10, 3)) / h ** 0.4], 'Hollow to full': [(h) => (h & 1 ? 1 / h : 0.02), (h) => 1 / h ** 0.7], 'Viol to fiddle': [(h) => (1 + 1.5 * hill(h, 2, 1)) / h ** 1.2, (h) => (1 + 2 * hill(h, 5, 2) + 2 * hill(h, 11, 4)) / h ** 0.8], 'Low to high': [(h) => hill(h, 1, 1.2), (h) => hill(h, 14, 5)], 'Primes to octaves': [(h) => ([1, 2, 3, 5, 7, 11, 13, 17, 19, 23].includes(h) ? 1 / h ** 0.5 : 0), (h) => ([1, 2, 4, 8, 16, 32].includes(h) ? 0.8 : 0)] };

// ---------------------------------------------------------------- tuning
const edo = (n) => Array.from({ length: n }, (_, i) => 1200 * i / n), just = (...r) => r.map((x) => 1200 * Math.log2(x));
export const TABLES = [
  ['Equal 12', edo(12)], ['Just', just(1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8)], ['Pythagorean', just(1, 256 / 243, 9 / 8, 32 / 27, 81 / 64, 4 / 3, 729 / 512, 3 / 2, 128 / 81, 27 / 16, 16 / 9, 243 / 128)],
  ['Quarter meantone', [0, 76.05, 193.16, 310.26, 386.31, 503.42, 579.47, 696.58, 772.63, 889.74, 1006.84, 1082.89]], ['Werckmeister III', [0, 90.22, 192.18, 294.13, 390.22, 498.04, 588.27, 696.09, 792.18, 888.27, 996.09, 1092.18]],
  ['Equal 19', edo(19)], ['Equal 24', edo(24)], ['Equal 31', edo(31)], ['Harmonics 8 to 16', just(1, 9 / 8, 10 / 8, 11 / 8, 12 / 8, 13 / 8, 14 / 8, 15 / 8)], ['Major', [0, 200, 400, 500, 700, 900, 1100]], ['Minor', [0, 200, 300, 500, 700, 800, 1000]], ['Pentatonic', [0, 200, 400, 700, 900]], ['Whole tone', edo(6)],
];
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const noteName = (m) => NAMES[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);
/** Note and cents, "A3 +12". */
export const pitchName = (p) => { const c = Math.round((p - Math.round(p)) * 100); return `${noteName(p)} ${c < 0 ? '−' : '+'}${Math.abs(c)}`; };
/** The nearest pitch of a table laid from a center note. */
export function snap(p, table, center) { const t = TABLES[table][1], d = (p - center) * 100, o = Math.floor(d / 1200) * 1200, r = d - o; let best = 1200, far = 1200 - r; for (const c of t) { const e = Math.abs(r - c); if (e < far) { far = e; best = c; } } return center + (o + best) / 100; }
/** Pressure (or velocity) bent toward light (negative) or firm playing. */
export const curve = (z, c) => (z <= 0 ? 0 : z ** (2 ** (c * 1.4)));

// ---------------------------------------------------------------- settings
const pc = { digits: 0, show: (v) => Math.round(v * 100) + '%' }, sg = { show: (v) => (v > 0 ? '+' : '') + v.toFixed(2) }, half = { step: 1, show: (v) => (v > 0 ? '+' : '') + Math.round(v) }, on = { step: 1, show: noteName };
const PEDALS = ['Sustain', 'Sostenuto', 'Round', 'Octave down', 'Octave up', 'Volume', 'Barrel i', 'Gen 1'];
const osc = (n, ratio) => ({ [`o${n}.type`]: pick(`Osc ${n} type`, OSC), [`o${n}.ratio`]: num(`Osc ${n} ratio`, 0.01, 16, ratio, { log: true, show: (v) => (v < 0.1 ? v.toFixed(3) : v.toFixed(2)) }), [`o${n}.fine`]: num(`Osc ${n} fine`, -50, 50, 0, { unit: 'cents' }), [`o${n}.shape`]: num(`Osc ${n} spectrum`, 0, 1, 0.3, pc), [`o${n}.track`]: flag(`Osc ${n} follows X`, true) });
const filt = (n) => ({ [`f${n}.type`]: pick(`Filter ${n} type`, FILT), [`f${n}.freq`]: num(`Filter ${n} frequency`, 20, 18000, 1200, { log: true, unit: 'Hz' }), [`f${n}.track`]: num(`Filter ${n} follows X`, 0, 1, 0.5, pc), [`f${n}.res`]: num(`Filter ${n} resonance`, 0, 1, 0.1, pc) });
const bank = (k, N = `Bank ${k.toUpperCase()}`) => ({ [k + '.type']: pick(`${N} type`, BANK), [k + '.set']: pick(`${N} modes`, Object.keys(RATIOS)), [k + '.spec']: pick(`${N} spectra`, Object.keys(SPECTRA)), [k + '.n']: num(`${N} size`, 4, 32, 20, { step: 1 }), [k + '.ratio']: num(`${N} ratio`, 0.25, 8, 1, { log: true, show: (v) => v.toFixed(2) }), [k + '.spread']: num(`${N} spread`, 0.5, 2, 1, { show: (v) => v.toFixed(3) }), [k + '.stretch']: num(`${N} stretch`, 0, 0.05, 0, { show: (v) => (v * 1000).toFixed(1) + ' ‰' }), [k + '.ring']: num(`${N} ring`, 0.01, 20, 0.5, { log: true, unit: 's' }), [k + '.damp']: num(`${N} damping of highs`, 0, 2, 0.2, pc), [k + '.centre']: num(`${N} centre`, 0, 1, 0, pc), [k + '.slope']: num(`${N} slope`, 0, 2, 0.4, pc), [k + '.even']: num(`${N} odd and even`, -1, 1, 0, sg) });
const shape = (n) => ({ [`s${n}.shape`]: pick(`Shape ${n}`, ['Sine', 'Triangle', 'Ramp up', 'Ramp down', 'Square', 'Steps', 'Wander', 'Hann']), [`s${n}.rate`]: num(`Shape ${n} rate`, 0.05, 40, 5, { log: true, unit: 'Hz' }), [`s${n}.mode`]: pick(`Shape ${n} runs`, ['Free', 'From touch', 'Once', 'Once a strike']), [`s${n}.fade`]: num(`Shape ${n} fade in`, 0, 3, 0, { unit: 's' }) });
const form = (k) => ({ [`F.${k}.w`]: num(`${k}: W amount`, -1, 1, 0, sg), [`F.${k}.m1`]: pick(`${k}: W times`, MODS), [`F.${k}.x`]: num(`${k}: X, per octave from middle C`, -1, 1, 0, sg), [`F.${k}.y`]: num(`${k}: Y amount`, -1, 1, 0, sg), [`F.${k}.yc`]: pick(`${k}: Y curve`, CURVES), [`F.${k}.z`]: num(`${k}: Z amount`, -1, 1, 0, sg), [`F.${k}.zc`]: pick(`${k}: Z curve`, CURVES), [`F.${k}.m2`]: pick(`${k}: all times`, MODS), [`F.${k}.mul`]: pick(`${k}: scale`, SCALES.map((x) => '× ' + x), 5) });
export const params = {
  'mac.i': num('Barrel i', 0, 1, 0.5, pc), 'mac.ii': num('Barrel ii', 0, 1, 0.5, pc), 'mac.iii': num('Barrel iii', 0, 1, 0.5, pc), 'mac.iv': num('Barrel iv', 0, 1, 0.5, pc), 'mac.g1': num('Gen 1', 0, 1, 0.5, pc), 'mac.g2': num('Gen 2', 0, 1, 0.5, pc),
  round: num('Rounding', 0, 1, 0.9, pc), roundMode: pick('Round', ['First touch', 'All the time', 'More toward the back']), roundRate: num('Round rate', 0, 1, 0.45, pc), table: pick('Tuning', TABLES.map((t) => t[0])), center: num('Center note', 48, 72, 60, on), octave: num('Octave', -3, 3, 0, half), transpose: num('Transpose', -12, 12, 0, half), fine: num('Fine tune', -50, 50, 0, { unit: 'cents' }),
  mono: pick('Mono', ['Off', 'Legato', 'Retrigger', 'Portamento']), monoInt: num('Mono interval', 1, 96, 96, { step: 1, show: (v) => (v > 95 ? 'All fingers' : Math.round(v) + ' semitones') }), glide: num('Portamento time', 0.01, 2, 0.12, { log: true, unit: 's' }),
  dbl: num('Doubling interval', -24, 24, 0, half), dblLvl: num('Doubling level', 0, 1, 0, pc), dblDet: num('Doubling detune', -30, 30, 4, { unit: 'cents' }),
  split: flag('Split'), splitAt: num('Split point', 24, 96, 48, on), splitOct: num('Left of split, octave', -3, 3, -1, half), splitLvl: num('Left of split, level', 0, 1.5, 1, pc),
  zCurve: num('Pressure curve', -1, 1, 0, sg), zGain: num('Pressure range', 0.5, 2, 1, { show: (v) => v.toFixed(2) }), release: num('Release', 0.005, 8, 0.06, { log: true, unit: 's' }), vCurve: num('Velocity curve', -1, 1, 0, sg), keyA: num('Attack from keys', 0.003, 1.5, 0.03, { log: true, unit: 's' }), keyY: num('Y from keys', 0, 1, 0.45, pc), bendR: num('Bend range', 0, 24, 2, half),
  ped1: pick('Pedal 1', PEDALS), ped2: pick('Pedal 2', PEDALS, 5),
  'imp.w': num('Impulse width', 0.1, 12, 1, { log: true, unit: 'ms' }), 'imp.t': num('Strike fades in', 0.005, 3, 0.08, { log: true, unit: 's' }), 'noi.tone': num('Noise tone', 100, 18000, 9000, { log: true, unit: 'Hz' }), ...osc(1, 1), ...osc(2, 2), ...osc(3, 1),
  ...filt(1), ...filt(2), ...bank('a'), ...bank('b'),
  'w.type': pick('Guide type', GUIDE), 'w.ratio': num('Guide ratio', 0.25, 4, 1, { log: true, show: (v) => v.toFixed(2) }), 'w.ring': num('Guide ring', 0.05, 30, 4, { log: true, unit: 's' }), 'w.damp': num('Guide damping', 0, 1, 0.3, pc), 'w.pos': num('Guide place or force', 0, 1, 0.4, pc), ...shape(1), ...shape(2),
  dist: num('Saturation', 0, 1, 0, pc), body: pick('Body', ['None', 'Violin', 'Cello', 'Guitar', 'Metal', 'Glass', 'Skin', 'Open strings']), bodyMix: num('Body mix', 0, 1, 0.4, pc), tilt: num('Tilt', -1, 1, 0, sg), comp: num('Compressor', 0, 1, 0, pc), space: pick('Space', ['Room', 'Hall', 'Swirl', 'Echo', 'Echo and hall']), size: num('Space size', 0, 1, 0.5, pc), time: num('Space time', 0.1, 14, 2, { log: true, unit: 's' }), tone: num('Space tone', 500, 14000, 5000, { log: true, unit: 'Hz' }), mix: num('Space mix', 0, 1, 0.2, pc), spread: num('Width', 0, 1, 0.3, pc), level: num('Level', 0, 1.5, 1, pc),
  ...Object.assign({}, ...FORMS.map(form)),
};
const HOLD = PINS.map((p) => p || 'nothing'); for (const [r, R] of ROWS) for (const [c, M, l] of COLS) if (legal(r, c)) params[`m.${r}.${c}`] = pick(`${R} to ${M} ${l}`, HOLD);
/** The settings that belong to the player rather than to the sound. */
export const PLAYING = ['round', 'roundMode', 'roundRate', 'table', 'center', 'octave', 'transpose', 'fine', 'split', 'splitAt', 'splitOct', 'splitLvl', 'zCurve', 'zGain', 'vCurve', 'bendR', 'ped1', 'ped2'];

const put = (o, path, v) => { const k = path.split('.'); let q = o; for (const s of k.slice(0, -1)) q = q[s] ||= {}; q[k[k.length - 1]] = v; return o; };
const BLANK = Object.entries(params).reduce((o, [k, s]) => put(o, k, s.def), {});
/**
 * A sound: what differs from the blank one. m: the matrix, "source>column:pin ..."; F: formulas, each a
 * list of the parts it uses; names: what the six macro controls do.
 */
function sound(name, cat, names, { m, F = {}, ...rest }) {
  const p = copy(BLANK); p.names = names; for (const [k, v] of Object.entries(rest)) { const s = params[k]; if (!s) throw new Error(`${name}: ${k}`); put(p, k, typeof v === 'string' ? s.list.indexOf(v) : v); }
  for (const c of m.trim().split(/\s+/)) { const [, r, d, v] = c.match(/^(\w+)>(\w+):(.+)$/), i = PINS.indexOf(v); if (i < 0 || p.m[r]?.[d] === undefined) throw new Error(`${name}: ${c}`); p.m[r][d] = i; }
  for (const [k, f] of Object.entries(F)) for (const [q, v] of Object.entries(f)) p.F[k][q] = q === 'mul' ? SCALES.indexOf(v) : typeof v === 'string' ? (q === 'm1' || q === 'm2' ? MODS : CURVES).indexOf(v) : v;
  return { name, cat, p };
}

// ---------------------------------------------------------------- the sounds
export const CATS = ['Strings', 'Breath', 'Voice', 'Plucked', 'Struck', 'Glass', 'Bass', 'Noise', 'Lead'];
export const size = 128;
export const INIT = sound('Plain Sine', 'Lead', ['Spectrum', '', '', '', 'Space', ''], { m: 'o1>out:Z dir>o1s:A dir>xm:B', F: { A: { w: 0.5, m1: 'i' }, B: { w: 0.5, m1: 'gen 1' } }, 'mac.i': 0, 'mac.g1': 0.2, 'o1.shape': 0, mix: 0, space: 'Hall' });
const vib = { w: 1, m1: 'SG 1', m2: 'ii', mul: 0.05 }, room = { w: 0.6, m1: 'gen 1' };   // two formulas most sounds share: vibrato on barrel ii, space on gen 1
export const patches = [
  sound('Gut and Rosin', 'Strings', ['Rosin', 'Vibrato', 'Bow place', 'Body', 'Space', ''], {
    m: 'dir>wi:A noi>wi:B dir>wp:C w>out:D imp>wi:.3 noi>f1i:.1 f1>out:D dir>wf:H dir>xm:E dir>xb:F dir>wd:G', F: { A: { w: 0.16, m1: 'Gate', z: 0.8, zc: 'root' }, B: { w: 1, m1: 'i', m2: 'Z', mul: 0.5 }, C: { w: 0.5, m1: 'iii', x: -0.12, y: 0.4 }, D: { w: 0.3, z: 0.9 }, E: room, H: vib, F: { w: 0.8, m1: 'iv' }, G: { y: -0.3 } },
    's1.rate': 5.6, 's1.fade': 0.6, 's1.mode': 'From touch', 'mac.i': 0.3, 'mac.ii': 0, 'mac.iii': 0.4, 'mac.iv': 0.7, 'mac.g1': 0.3, 'w.type': 'Bow', 'w.damp': 0.4, 'w.pos': 0.1, 'noi.tone': 6000, 'f1.type': 'Band', 'f1.freq': 2400, 'f1.track': 0.3, body: 'Violin', bodyMix: 0, space: 'Hall', time: 2.2, mix: 0, keyA: 0.05, release: 0.05,
  }),
  sound('Low Wood Bow', 'Strings', ['Rosin', 'Vibrato', 'Growl', 'Body', 'Space', ''], {
    m: 'o1>ai:.2 noi>ai:A o1>f1i:.7 a>out:B f1>out:C dir>o1s:D dir>f1f:G dir>o1f:H dir>xm:E dir>xb:F o1>o1p:.02', F: { A: { w: 1, m1: 'i', m2: 'Z', mul: 0.5 }, B: { z: 0.8, zc: 'squared' }, C: { w: 0.25, m1: 'iii', z: 0.5, m2: 'Z' }, D: { y: 0.3, z: 0.5 }, E: room, F: { w: 0.8, m1: 'iv' }, G: { y: 1.0, z: 1.0, mul: 2 }, H: vib },
    'mac.i': 0.4, 'mac.ii': 0.1, 'mac.iii': 0.3, 'mac.iv': 0.7, 'mac.g1': 0.35, 's1.rate': 5.2, 's1.fade': 0.8, 's1.mode': 'From touch', 'o1.type': 'Saw', 'o1.shape': 0.45, 'noi.tone': 7000, 'a.n': 20, 'a.ring': 0.12, 'a.damp': 0.04, 'a.slope': 0.12, 'f1.type': 'Low 24', 'f1.freq': 900, 'f1.track': 0.6, body: 'Cello', bodyMix: 0, space: 'Hall', time: 2.4, mix: 0, keyA: 0.08, release: 0.12,
  }),
  sound('Midnight Section', 'Strings', ['Brightness', 'Vibrato', 'Width', 'Octave', 'Space', ''], {
    m: 'o1>f1i:.5 o2>f1i:A f1>out:B dir>f1f:C dir>o1s:D dir>o2s:D dir>o1f:H dir>o2f:H dir>xm:E noi>f1i:.02', F: { A: { w: 0.5, m1: 'iv' }, B: { z: 0.9 }, C: { w: 0.75, m1: 'i', y: 0.5, z: 0.75, mul: 4 }, D: { w: 0.5, m1: 'iii' }, E: room, H: vib },
    'mac.i': 0.3, 'mac.ii': 0.12, 'mac.iii': 0.5, 'mac.iv': 0.35, 'mac.g1': 0.5, 's1.rate': 4.7, 's1.fade': 1.2, 's1.mode': 'From touch', 'o1.type': 'Cluster', 'o1.shape': 0.35, 'o2.type': 'Cluster', 'o2.ratio': 2, 'o2.shape': 0.3, 'f1.type': 'Low 12', 'f1.freq': 800, 'f1.track': 0.5, body: 'Violin', bodyMix: 0.3, space: 'Hall', size: 0.7, time: 3.4, mix: 0, spread: 0.6, keyA: 0.22, release: 0.45,
  }),
  sound('Viol to Fiddle', 'Strings', ['Bow noise', 'Vibrato', 'Ring', '', 'Space', ''], {
    m: 'o1>ai:.1 noi>ai:A a>out:B dir>ac:Y dir>ab:C dir>o1s:D dir>o1f:H dir>xm:E', F: { A: { w: 0.5, m1: 'i', m2: 'Z' }, B: { z: 1, zc: 'squared' }, C: { w: 1, m1: 'iii', mul: 4 }, D: { z: 0.5 }, E: room, H: vib },
    'mac.i': 0.35, 'mac.ii': 0.15, 'mac.iii': 0.2, 'mac.g1': 0.4, 's1.rate': 5.4, 's1.fade': 0.6, 's1.mode': 'From touch', 'o1.type': 'Saw', 'o1.shape': 0.6, 'a.type': 'Mod man', 'a.spec': 'Viol to fiddle', 'a.n': 24, 'a.ring': 0.09, 'a.damp': 0.05, 'a.slope': 0.05, body: 'Violin', bodyMix: 0.4, space: 'Room', time: 1.8, mix: 0, keyA: 0.06, release: 0.1,
  }),
  sound('Reed Pipe', 'Breath', ['Air', 'Vibrato', 'Reed', '', 'Space', ''], {
    m: 'dir>wi:A noi>wi:B imp>wi:.3 dir>wp:C dir>wd:D w>f1i:1 f1>out:F dir>f1f:G dir>wf:H dir>xm:E', F: { A: { w: 0.52, m1: 'Gate', z: 0.22 }, B: { w: 1, m1: 'i', m2: 'Z', mul: 0.25 }, C: { w: 0.5, m1: 'iii', y: 0.2 }, D: { y: -0.5 }, E: room, F: { w: 0.15, z: 1 }, H: vib, G: { y: 0.6, z: 0.7, mul: 2 } },
    'mac.i': 0.2, 'mac.ii': 0, 'mac.iii': 0.4, 'mac.g1': 0.35, 'w.type': 'Reed', 'w.damp': 0.45, 'w.pos': 0.1, 'f1.type': 'Low 12', 'f1.freq': 1500, 'f1.track': 0.5, space: 'Room', size: 0.7, time: 2, mix: 0, keyA: 0.04, release: 0.05,
  }),
  sound('Bamboo Air', 'Breath', ['Air', 'Vibrato', 'Tongue', 'Overblow', 'Space', ''], {
    m: 'noi>ai:A a>out:.7 o1>out:B noi>f1i:C f1>out:D dir>o1f:H dir>af:H dir>ac:F dir>xm:E dir>o1s:G', F: { A: { w: 0.2, m1: 'i', z: 0.5, m2: 'Z' }, B: { z: 0.7, zc: 'squared' }, C: { w: 1, m1: 'iii', m2: 'Strike' }, D: { w: 1, m1: 'Strike', z: 0.12 }, E: room, F: { w: 0.4, m1: 'iv', y: 0.2 }, G: { y: 0.3, z: 0.2 }, H: vib },
    'mac.i': 0.5, 'mac.ii': 0.2, 'mac.iii': 0.4, 'mac.iv': 0.1, 'mac.g1': 0.45, 's1.rate': 4.6, 's1.fade': 0.9, 's1.mode': 'From touch', 'o1.type': 'Sum', 'o1.shape': 0.05, 'a.n': 8, 'a.ring': 0.25, 'a.damp': 0.3, 'a.slope': 0.6, 'f1.type': 'Band', 'f1.freq': 1800, 'f1.track': 0.6, 'f1.res': 0.3, 'imp.t': 0.05, space: 'Hall', time: 3, mix: 0, keyA: 0.05, release: 0.08,
  }),
  sound('Brass Weather', 'Breath', ['Edge', 'Vibrato', 'Lip', 'Growl', 'Space', ''], {
    m: 'o1>f1i:.7 o2>o1p:A f1>out:B dir>o1s:C dir>f1f:D dir>o1f:F dir>o1f:H dir>xm:E', F: { A: { w: 0.5, m1: 'iv', m2: 'Z' }, B: { z: 1, zc: 'squared' }, C: { w: 0.2, m1: 'i', y: 0.2, z: 0.45 }, D: { w: 0.3, m1: 'i', y: 0.45, z: 0.55, mul: 4 }, E: room, F: { w: -0.8, m1: 'iii', m2: 'Strike', mul: 0.1 }, H: vib },
    'mac.i': 0.4, 'mac.ii': 0.05, 'mac.iii': 0.4, 'mac.iv': 0, 'mac.g1': 0.4, 's1.rate': 5, 's1.fade': 0.7, 's1.mode': 'From touch', 'o1.type': 'Saw', 'o1.shape': 0.15, 'o2.ratio': 0.5, 'o2.shape': 0, 'f1.type': 'Low 24', 'f1.freq': 520, 'f1.track': 0.6, 'f1.res': 0.15, 'imp.t': 0.06, dist: 0.12, space: 'Hall', time: 2.4, mix: 0, keyA: 0.06, release: 0.09,
  }),
  sound('Vowel Walk', 'Voice', ['Breath', 'Vibrato', 'Tract size', '', 'Space', ''], {
    m: 'o1>ai:.5 noi>ai:A a>out:B dir>ac:Y dir>af:C dir>o1f:H dir>o1s:D dir>xm:E', F: { A: { w: 0.3, m1: 'i' }, B: { z: 1, zc: 'squared', mul: 4 }, C: { w: 1, m1: 'iii' }, D: { z: 0.3 }, E: room, H: vib },
    'mac.i': 0.15, 'mac.ii': 0.25, 'mac.iii': 0.1, 'mac.g1': 0.4, 's1.rate': 5.3, 's1.fade': 0.7, 's1.mode': 'From touch', 'o1.type': 'Saw', 'o1.shape': 0.65, 'a.type': 'Mouth', 'a.ring': 0.5, 'a.ratio': 0.95, space: 'Hall', time: 2.8, mix: 0, keyA: 0.07, release: 0.1,
  }),
  sound('Cloister', 'Voice', ['Breath', 'Vibrato', 'Tract size', 'Octave below', 'Space', ''], {
    m: 'o1>ai:.5 o2>ai:G noi>ai:A a>out:B dir>ac:F dir>af:C dir>o1f:H dir>o2f:H dir>xm:E', F: { A: { w: 0.5, m1: 'i' }, B: { z: 1, mul: 2 }, C: { w: 0.7, m1: 'iii' }, E: room, F: { y: 0.7, z: 0.15 }, G: { w: 0.7, m1: 'iv' }, H: vib },
    'mac.i': 0.35, 'mac.ii': 0.12, 'mac.iii': 0.15, 'mac.iv': 0.2, 'mac.g1': 0.8, 's1.rate': 4.4, 's1.fade': 1.4, 's1.mode': 'From touch', 'o1.type': 'Cluster', 'o1.shape': 0.45, 'o2.type': 'Cluster', 'o2.ratio': 0.5, 'o2.shape': 0.4, 'a.type': 'Mouth', 'a.ring': 0.45, space: 'Hall', size: 0.9, time: 6, mix: 0, spread: 0.6, keyA: 0.3, release: 0.8,
  }),
  sound('Pressed Harp', 'Plucked', ['Nail', 'Vibrato', 'Muffle', 'Body', 'Space', ''], {
    m: 'imp>wi:1 noi>wi:A dir>wd:B dir>wp:Y w>out:1 dir>xb:F dir>wf:H dir>xm:E', F: { A: { w: 0.5, m1: 'i', m2: 'Strike' }, B: { w: 0.75, m1: 'iii', y: -0.25 }, E: room, H: vib, F: { w: 0.8, m1: 'iv' } },
    'mac.i': 0.2, 'mac.ii': 0, 'mac.iii': 0.2, 'mac.iv': 0.4, 'mac.g1': 0.4, 'imp.w': 0.35, 'imp.t': 0.006, 'w.type': 'String', 'w.ring': 7, 'w.damp': 0.25, 'w.pos': 0.15, body: 'Guitar', bodyMix: 0, space: 'Hall', time: 2.6, mix: 0, keyA: 0.004, release: 0.05,
  }),
  sound('Nylon and Thumb', 'Plucked', ['Nail', 'Vibrato', 'Buzz', 'Body', 'Space', ''], {
    m: 'imp>wi:1 noi>wi:A dir>wd:B dir>wp:C w>out:1 w>wi:D dir>xb:F dir>wf:H dir>xm:E', F: { A: { w: 0.4, m1: 'i', m2: 'Strike' }, B: { w: -0.66, m1: 'Gate', y: -0.15 }, C: { y: 0.5 }, D: { w: 0.02, m1: 'iii', m2: 'Z' }, E: room, H: vib, F: { w: 0.9, m1: 'iv' } },
    'mac.i': 0.35, 'mac.ii': 0, 'mac.iii': 0, 'mac.iv': 0.6, 'mac.g1': 0.2, 'imp.w': 0.6, 'imp.t': 0.005, 'w.type': 'String', 'w.ring': 3.5, 'w.damp': 0.95, 'w.pos': 0.25, body: 'Guitar', bodyMix: 0, space: 'Room', time: 1.4, mix: 0, keyA: 0.004, release: 0.03,
  }),
  sound('Hot Wire', 'Plucked', ['Drive', 'Vibrato', 'Feedback', '', 'Space', ''], {
    m: 'imp>wi:1 noi>wi:A o1>wi:B dir>wd:C dir>wp:Y w>f1i:D f1>out:F dir>o1f:H dir>wf:H dir>xm:E', F: { A: { w: 0.4, m2: 'Strike' }, B: { w: 0.4, m1: 'iii', m2: 'Z', mul: 0.1 }, C: { w: -0.65, m1: 'Gate' }, D: { w: 1, m1: 'i', mul: 4 }, E: room, F: { w: 0.5, z: 0.4 }, H: vib },
    'mac.i': 0.4, 'mac.ii': 0, 'mac.iii': 0.4, 'mac.g1': 0.35, 'imp.w': 0.5, 'imp.t': 0.005, 'o1.type': 'Sum', 'o1.ratio': 1, 'o1.shape': 0.3, 'w.type': 'String', 'w.ring': 9, 'w.damp': 0.9, 'w.pos': 0.2, 'f1.type': 'Low 12', 'f1.freq': 3200, 'f1.track': 0.2, 'f1.res': 0.2, dist: 0.6, space: 'Echo and hall', size: 0.33, time: 1.6, mix: 0, keyA: 0.02, release: 0.05,
  }),
  sound('Rosewood Bars', 'Struck', ['Mallet', 'Tremolo', 'Ring', 'Tube', 'Space', ''], {
    m: 'imp>ai:1 noi>ai:A a>out:D imp>wi:G w>out:.5 dir>ab:B dir>xm:E dir>ac:C', F: { A: { w: 0.4, m1: 'i', m2: 'Strike' }, B: { w: 1, m1: 'iii', y: 0.25, mul: 4 }, C: { y: 0.3 }, D: { w: 1 }, E: room, G: { w: 0.4, m1: 'iv' } },
    'mac.i': 0.2, 'mac.ii': 0, 'mac.iii': 0.3, 'mac.iv': 0.5, 'mac.g1': 0.35, 'imp.w': 0.8, 'imp.t': 0.006, 'a.set': 'Marimba', 'a.n': 5, 'a.ring': 0.55, 'a.damp': 1, 'a.slope': 0.5, 'w.type': 'Tube', 'w.ring': 0.5, 'w.damp': 0.6, space: 'Room', time: 1.8, mix: 0, spread: 0.6, keyA: 0.004, release: 0.05,
  }),
  sound('Skin and Shell', 'Struck', ['Snare', 'Bend', 'Ring', '', 'Space', ''], {
    m: 'imp>ai:1 noi>ai:A noi>f1i:G f1>out:B a>out:.5 dir>af:C dir>ab:D dir>ac:F dir>xm:E', F: { A: { w: 0.3, m2: 'Strike' }, B: { w: 1, m1: 'i', m2: 'Strike' }, C: { w: 0.6, m1: 'Strike', z: 0.5, m2: 'ii', mul: 0.5 }, D: { w: 1, m1: 'iii', y: -0.15, mul: 4 }, E: room, F: { y: 0.5 }, G: { w: 0.5 } },
    'mac.i': 0.1, 'mac.ii': 0.4, 'mac.iii': 0.2, 'mac.g1': 0.3, 'imp.w': 1.6, 'imp.t': 0.05, 'a.set': 'Drum', 'a.n': 15, 'a.ring': 0.9, 'a.damp': 0.25, 'a.slope': 0.45, 'f1.type': 'High 12', 'f1.freq': 2200, 'f1.track': 0, body: 'Skin', bodyMix: 0.3, space: 'Room', time: 1.4, mix: 0, keyA: 0.004, release: 0.06,
  }),
  sound('Iron Ring', 'Struck', ['Clang', 'Wobble', 'Ring', 'Rub', 'Space', ''], {
    m: 'imp>ai:1 noi>ai:A noi>ai:B a>out:.7 a>f1i:G f1>out:.5 dir>ab:C dir>af:D dir>ac:Y dir>xm:E', F: { A: { w: 0.4, m2: 'Strike' }, B: { w: 0.15, m1: 'iv', m2: 'Z' }, C: { w: 0.5, m1: 'iii', mul: 4 }, D: { w: 0.3, m1: 'SG 1', m2: 'ii', mul: 0.05 }, E: room, G: { w: 1, m1: 'i' } },
    'mac.i': 0.25, 'mac.ii': 0.3, 'mac.iii': 0.5, 'mac.iv': 0.3, 'mac.g1': 0.5, 's1.rate': 3.2, 's1.mode': 'From touch', 'imp.w': 0.5, 'imp.t': 0.012, 'a.set': 'Bell', 'a.n': 20, 'a.ring': 2.5, 'a.damp': 0.35, 'a.slope': 0.3, 'f1.type': 'Ring mod', 'f1.freq': 180, 'f1.track': 0.5, space: 'Hall', time: 4, mix: 0, keyA: 0.01, release: 0.3,
  }),
  sound('Rubbed Goblet', 'Glass', ['Finger', 'Beating', 'Ring', 'Overtones', 'Space', ''], {
    m: 'noi>ai:A o1>ai:H a>out:B o1>out:C o2>out:D dir>ab:F dir>ac:G dir>xm:E', F: { A: { w: 0.4, m1: 'i', m2: 'Z' }, B: { w: 1, m1: 'iv' }, C: { z: 0.7, zc: 'squared' }, D: { w: 0.8, m1: 'ii', m2: 'Z²' }, E: room, H: { z: 1, mul: 0.02 }, F: { w: 1, m1: 'iii', mul: 4 }, G: { y: 0.8 } },
    'mac.i': 0.35, 'mac.ii': 0.4, 'mac.iii': 0.3, 'mac.iv': 0.5, 'mac.g1': 0.7, 'o1.type': 'Sum', 'o1.shape': 0.02, 'o2.type': 'Sum', 'o2.ratio': 1, 'o2.fine': 5, 'o2.shape': 0.02, 'a.set': 'Glass', 'a.n': 8, 'a.ring': 0.8, 'a.damp': 0.2, 'a.slope': 0.35, space: 'Hall', size: 0.8, time: 5, mix: 0, keyA: 0.25, release: 0.5,
  }),
  sound('Frozen Window', 'Glass', ['Shimmer', 'Drift', 'Height', '', 'Space', ''], {
    m: 'dir>ai:A dir>ab:B dir>ac:C dir>af:H a>out:1 o1>out:F dir>xm:E', F: { A: { z: 1 }, B: { w: 1, m1: 'i' }, C: { w: 0.3, m1: 'iii', y: 0.3 }, E: room, F: { z: 0.3 }, H: { w: 0.4, m1: 'SG 1', m2: 'ii', mul: 0.02 } },
    'mac.i': 0.6, 'mac.ii': 0.3, 'mac.iii': 0.15, 'mac.g1': 0.9, 's1.shape': 'Wander', 's1.rate': 0.7, 'o1.type': 'Sum', 'o1.shape': 0, 'a.type': 'Sines', 'a.n': 24, 'a.ring': 1, 'a.stretch': 0.0003, 'a.slope': 0.9, space: 'Swirl', size: 0.9, time: 7, mix: 0, spread: 0.7, keyA: 0.5, release: 1.8,
  }),
  sound('Slow Aurora', 'Glass', ['Brightness', 'Drift', 'Width', 'Halo', 'Space', ''], {
    m: 'o1>f1i:.5 o2>f1i:.3 dir>ai:G a>out:.5 f1>out:B dir>f1f:C dir>f1q:Y dir>o1s:D dir>o2s:D dir>o1f:H dir>ac:Y dir>xm:E', F: { B: { z: 0.9 }, C: { w: 0.8, m1: 'i', y: 0.5, z: 0.4, mul: 4 }, D: { w: 0.5, m1: 'iii' }, E: room, G: { w: 0.7, m1: 'iv', m2: 'Z' }, H: { w: 0.5, m1: 'SG 1', m2: 'ii', mul: 0.05 } },
    'mac.i': 0.35, 'mac.ii': 0.3, 'mac.iii': 0.6, 'mac.iv': 0.4, 'mac.g1': 0.75, 's1.shape': 'Wander', 's1.rate': 0.5, 'o1.type': 'Cluster', 'o1.shape': 0.3, 'o2.type': 'Cluster', 'o2.ratio': 1.5, 'o2.shape': 0.3, 'f1.type': 'Low 24', 'f1.freq': 350, 'f1.track': 0.4, 'f1.res': 0.1, 'a.type': 'Sines', 'a.set': 'Harmonic', 'a.n': 16, 'a.slope': 0.6, space: 'Swirl', size: 0.8, time: 6, mix: 0, spread: 0.8, keyA: 0.6, release: 1.6,
  }),
  sound('Under the Floor', 'Bass', ['Bite', 'Sub', 'Filter', 'Wobble', 'Space', ''], {
    m: 'o2>o1p:A o1>f1i:.7 o3>f1i:B f1>out:C dir>f1f:D dir>o2f:F dir>xm:E', F: { A: { w: 0.25, m1: 'i', y: 0.45, m2: 'Z' }, B: { w: 0.8, m1: 'ii' }, C: { z: 1 }, D: { w: 0.7, m1: 'iii', z: 0.7, mul: 4 }, E: room, F: { w: 0.3, m1: 'SG 1', m2: 'iv' } },
    'mac.i': 0.5, 'mac.ii': 0.5, 'mac.iii': 0.35, 'mac.iv': 0, 'mac.g1': 0.05, 's1.rate': 2, 'o1.type': 'Sum', 'o1.shape': 0.1, 'o2.type': 'Sum', 'o2.ratio': 1, 'o2.shape': 0, 'o3.type': 'Square', 'o3.ratio': 0.5, 'o3.shape': 0.6, 'f1.type': 'Low 24', 'f1.freq': 220, 'f1.track': 0.5, 'f1.res': 0.3, dist: 0.3, space: 'Room', time: 1, mix: 0, spread: 0, keyA: 0.012, release: 0.06,
  }),
  sound('Diesel Throat', 'Bass', ['Growl', 'Rate', 'Throat', 'Dirt', 'Space', ''], {
    m: 'o1>ai:1.5 o2>ai:1 noi>ai:A a>out:B o3>out:C dir>o1s:D dir>ac:Y dir>af:F o1>f1i:G f1>out:B dir>xm:E', F: { A: { w: 0.5, m1: 'iv', m2: 'Z' }, B: { z: 1, zc: 'squared' }, C: { z: 0.22 }, D: { w: 0.5, m1: 'SG 1', y: 0.4, m2: 'i' }, E: room, F: { w: 0.5, m1: 'iii', z: 0.3 }, G: { w: 0.4 } },
    'mac.i': 0.6, 'mac.ii': 0.5, 'mac.iii': 0.2, 'mac.iv': 0.2, 'mac.g1': 0.1, 's1.shape': 'Wander', 's1.rate': 7, 'o1.type': 'Formant', 'o1.shape': 0.25, 'o2.type': 'Saw', 'o2.ratio': 0.5, 'o2.shape': 0.8, 'o3.type': 'Sum', 'o3.ratio': 0.5, 'o3.shape': 0.1, 'a.type': 'Mouth', 'a.ring': 0.6, 'a.ratio': 0.8, 'f1.type': 'Low 24', 'f1.freq': 900, 'f1.track': 0.3, dist: 0.5, space: 'Room', time: 1, mix: 0, spread: 0, keyA: 0.02, release: 0.08,
  }),
  sound('Wind in Wires', 'Noise', ['Wind', 'Gusts', 'Ring', 'Strings', 'Space', ''], {
    m: 'noi>f1i:A f1>ai:.5 a>out:1 f1>out:B dir>f1f:C dir>ab:D dir>ac:F dir>xb:G dir>xm:E', F: { A: { w: 0.6, z: 0.6, m2: 'Z' }, B: { w: 0.4, m1: 'i' }, C: { w: 1, m1: 'SG 1', m2: 'ii', mul: 2 }, D: { w: 1, m1: 'iii', mul: 4 }, E: room, F: { y: 0.8 }, G: { w: 0.8, m1: 'iv' } },
    'mac.i': 0.25, 'mac.ii': 0.5, 'mac.iii': 0.4, 'mac.iv': 0.5, 'mac.g1': 0.7, 's1.shape': 'Wander', 's1.rate': 0.8, 'noi.tone': 7000, 'f1.type': 'Band', 'f1.freq': 900, 'f1.track': 0.8, 'f1.res': 0.35, 'a.n': 20, 'a.ring': 0.6, 'a.damp': 0.1, 'a.slope': 0.25, body: 'Open strings', bodyMix: 0, space: 'Hall', time: 5, mix: 0, spread: 0.6, keyA: 0.3, release: 0.5,
  }),
  sound('Static Garden', 'Noise', ['Rain', 'Rate', 'Ring', 'Feedback', 'Space', ''], {
    m: 'noi>f1i:A f1>bi:.5 b>out:1 f1>out:B dir>f1f:C dir>bb:D dir>bc:Y b>f1i:F dir>xm:E dir>pan:G', F: { A: { w: 1, m1: 'SG 2', m2: 'Z' }, B: { w: 0.5, m1: 'i' }, C: { w: 0.8, m1: 'SG 1', mul: 2 }, D: { w: 1, m1: 'iii', mul: 4 }, E: room, F: { w: 0.1, m1: 'iv' }, G: { w: 0.8, m1: 'SG 1' } },
    'mac.i': 0.3, 'mac.ii': 0.5, 'mac.iii': 0.35, 'mac.iv': 0.2, 'mac.g1': 0.7, 's1.shape': 'Steps', 's1.rate': 7, 's2.shape': 'Ramp down', 's2.rate': 7, 's1.mode': 'From touch', 's2.mode': 'From touch', 'f1.type': 'Band', 'f1.freq': 1400, 'f1.track': 0.6, 'f1.res': 0.6, 'b.set': 'Plate', 'b.n': 16, 'b.ring': 0.4, 'b.damp': 0.2, 'b.slope': 0.2, space: 'Echo and hall', size: 0.3, time: 3, mix: 0, spread: 0.3, keyA: 0.05, release: 0.3,
  }),
  sound('Singing Saw', 'Lead', ['Spectrum', 'Vibrato', 'Scoop', 'Rub', 'Space', ''], {
    m: 'o1>out:B dir>o1f:H dir>o1f:A dir>o1s:C noi>ai:D a>out:.5 dir>af:H dir>xm:E', F: { A: { w: -0.5, m1: 'iii', m2: 'Strike', mul: 0.5 }, B: { z: 1, zc: 'squared' }, C: { w: 0.3, m1: 'i', y: 0.25, z: 0.2 }, D: { w: 0.4, m1: 'iv', m2: 'Z' }, E: room, H: vib },
    'mac.i': 0.1, 'mac.ii': 0.45, 'mac.iii': 0.15, 'mac.iv': 0.2, 'mac.g1': 0.6, 's1.rate': 5.8, 's1.fade': 0.5, 's1.mode': 'From touch', 'o1.type': 'Sum', 'o1.shape': 0, 'imp.t': 0.08, 'a.n': 4, 'a.ring': 0.4, 'a.slope': 0.8, space: 'Hall', time: 3.4, mix: 0, keyA: 0.08, release: 0.2,
  }),
  INIT,
];
/** Trims that make all sounds equally loud, from tools/levels.mjs. */
export const LEVELS = { 'Gut and Rosin': 0.52, 'Low Wood Bow': 0.3, 'Midnight Section': 1.87, 'Viol to Fiddle': 0.43, 'Reed Pipe': 0.7, 'Bamboo Air': 0.78, 'Brass Weather': 1.34, 'Vowel Walk': 1, 'Cloister': 1.73, 'Pressed Harp': 1.48, 'Nylon and Thumb': 1.31, 'Hot Wire': 0.73, 'Rosewood Bars': 2.15, 'Skin and Shell': 1.68, 'Iron Ring': 1.28, 'Rubbed Goblet': 0.92, 'Frozen Window': 0.84, 'Slow Aurora': 2.18, 'Under the Floor': 0.92, 'Diesel Throat': 0.79, 'Wind in Wires': 1.42, 'Static Garden': 1.24, 'Singing Saw': 0.73, 'Plain Sine': 0.62 };
