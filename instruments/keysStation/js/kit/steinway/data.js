// The grand piano as data: where its keys are, what can be set, and the sounds it comes with.
import { copy, defaults, num, pick } from '../../spec.js';

export const rig = { name: 'Steinway grand piano', short: 'Steinway', lo: 21, hi: 108, octaves: [0, 0], keysAt: 0, height: 0.735, size: [1.56, 1.02, 2.74], sounds: [[0, 'Grand piano'], [1, 'Bright piano'], [3, 'Honky-tonk piano']], play: 'keys' };
export const size = 64;
export const CATS = ['Concert', 'Jazz', 'Pop', 'Soft', 'Period', 'Special'];

/** Case length and width in meters, and the length of the lowest string. */
export const MODELS = [{ name: 'D', cm: 274, long: 2.74, wide: 1.56, low: 2.01 }, { name: 'B', cm: 211, long: 2.11, wide: 1.48, low: 1.5 }];
export const SOURCES = ['Modeled', 'Recorded', 'Blend'], LIDS = ['Closed', 'Short stick', 'Full stick'], ROOMS = ['Dry', 'Studio', 'Salon', 'Concert hall'];
const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
/** Cents above equal temperament for C, C♯ … B. */
export const TEMPERS = [
  ['Equal', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], ['Vallotti', [5.9, 0, 2, 3.9, -2, 7.8, -2, 3.9, 2, 0, 5.9, -3.9]], ['Werckmeister III', [11.7, 2, 3.9, 5.9, 2, 9.8, 0, 7.8, 3.9, 0, 7.8, 3.9]],
  ['Kirnberger III', [10.3, 0.5, 3.4, 4.4, -3.4, 8.3, 0.5, 6.8, 2.4, 0, 6.4, -1.5]], ['Young II', [5.9, -3.9, 2, 0, -2, 3.9, -5.9, 3.9, -2, 0, 2, -3.9]],
  ['Meantone', [10.3, -13.7, 3.4, 20.5, -3.4, 13.7, -10.3, 6.8, -17.1, 0, 17.1, -6.8]], ['Pythagorean', [-5.9, 7.8, -2, -11.7, 2, -7.8, 5.9, -3.9, 9.8, 0, -9.8, 3.9]],
];

// ---------------------------------------------------------------- the shape of it, for the drawing and the 3D model
// x: to the player's right, z: toward the player, from the back edge of the keys; meters.
export const FRONT = 0.2;                                  // where the case begins, under the front of the keys
const cube = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
/** The case seen from above, [x, z] around it: along the bent side to the tail, back along the straight one. inset: how far inside. */
export function outline({ long, wide }, inset = 0) {
  const h = wide / 2, k = (long - 0.69) / 2.05, z = (v) => (v < -0.5 ? -0.5 + (v + 0.5) * k : v), P = (x, v) => [x * h / 0.78, z(v)], end = -2.54;
  const p = [P(0.78, FRONT), P(0.78, -0.45), ...cube(P(0.78, -0.45), P(0.78, -1.08), P(0.2, -1.1), P(0.14, -1.72), 16), ...cube(P(0.14, -1.72), P(0.09, -2.18), P(-0.06, end), P(-0.36, end), 14), ...cube(P(-0.36, end), P(-0.62, end), P(-0.78, -2.46), P(-0.78, -2.24), 10), P(-0.78, FRONT)];
  return inset ? p.map(([x, v], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + inset * (b[1] - a[1]) / l, v - inset * (b[0] - a[0]) / l]; }) : p;
}
/** Is the point [x, z] inside this shape? */
export const within = ([x, z], p) => p.reduce((c, [a, b], i) => { const [d, e] = p[(i || p.length) - 1]; return (b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a ? !c : c; }, false);
/** The struts of the iron plate as pairs of points, from the pin field to the plate's far edge. */
export const struts = (m) => { const o = outline(m, 0.1); return [[-0.29, 0.2], [0.02, 0.13], [0.27, 0.17], [0.47, 0.13]].map(([x, lean]) => { let d = 0; while (d < 3 && within([x - lean * d, -0.4 - d], o)) d += 0.02; return [[x, -0.34], [x - lean * d, -0.4 - d]]; }); };
const LENGTH = [2.01, 2.007, 1.965, 1.879, 1.762, 1.602, 1.442, 1.757, 1.482, 1.259, 1.07, 0.909, 0.773, 0.657, 0.559, 0.475, 0.404, 0.344, 0.292, 0.249, 0.211, 0.18, 0.153, 0.13, 0.111, 0.095, 0.081, 0.069, 0.058, 0.049];   // speaking lengths of a Model D, every third key from A0
/** Speaking length of key m's strings, meters. Each bridge has its own curve; between them the length jumps. */
export function speaking(m, model) {
  const low = m < (model.low > 2 ? 41 : 47), t = Math.max(0, Math.min(28.999, (m - 21) / 3)), i = Math.floor(t), l = low && m > 39 ? 1.442 - 0.045 * (m - 39) : !low && m < 42 ? 1.757 + 0.08 * (42 - m) : LENGTH[i] + (LENGTH[i + 1] - LENGTH[i]) * (t - i);
  return model.low > 2 || l < 0.75 ? l : 0.75 + (l - 0.75) * (model.low - 0.75) / 1.26;
}
export const ANGLE = [0, 14, 38];                         // of the lid at each position of the stick, degrees
export const BASS = [41, 47];                              // first key of the long bridge on each model; the bass strings cross over the others
/** Where key m's strings run: [x, z] at the front end and at the bridge, and whether they are the crossing bass strings. */
export function wire(m, k) {
  const model = MODELS[k], l = speaking(m, model), low = m < BASS[k], n = BASS[k] - 21, t = low ? (m - 21) / n : (m - BASS[k]) / (108 - BASS[k]), x = low ? -0.62 + 0.34 * t : -0.27 + 0.86 * t, lean = low ? 0.13 + 0.1 * t : -0.13 * (1 - t) ** 1.5, z = -0.3;
  return { a: [x, z], b: [x + l * Math.sin(lean), z - l * Math.cos(lean)], low };
}

const pct = { digits: 0, show: (v) => `${Math.round(v * 100)}%` }, meters = { show: (v) => `${v.toFixed(2)} m` }, sides = (a, b) => ({ show: (v) => (Math.abs(v) < 0.02 ? 'Neutral' : `${Math.round(Math.abs(v) * 100)}% ${v < 0 ? a : b}`) });
export const params = {
  sel: pick('Sound source', SOURCES, 0), mix: num('Recording in the blend', 0, 1, 0.5, pct), model: pick('Piano', MODELS.map((m) => `Model ${m.name}, ${m.cm} cm`), 0), lid: pick('Lid', LIDS, 2),
  voice: num('Hammer voicing', -1, 1, 0, sides('softer', 'harder')), felt: num('Felt strip', 0, 1, 0, pct), prep: num('Preparations', 0, 1, 0, pct), touch: num('Touch', -1, 1, 0, sides('light', 'heavy')),
  a4: num('A4', 392, 466, 440, { step: 0.5, digits: 1, unit: 'Hz' }), stretch: num('Octave stretch', 0, 2, 1, pct), temper: pick('Temperament', TEMPERS.map((t) => t[0])), root: pick('Temperament from', NOTES, 0),
  unison: num('Unison spread', 0.05, 30, 0.6, { log: true, show: (v) => `${v < 3 ? v.toFixed(2) : v.toFixed(1)} cents` }), decay: num('Sustain of the strings', 0.4, 2, 1, pct),
  res: num('Sympathetic strings', 0, 2, 1, pct), duplex: num('Duplex shimmer', 0, 2, 1, pct), growl: num('Bass growl', 0, 2, 1, pct), body: num('Soundboard', 0, 2, 1, pct),
  damper: num('Damper noise', 0, 2, 1, pct), action: num('Action noise', 0, 2, 1, pct), soft: num('Una corda', 0, 1, 0, pct),
  'close.on': num('Close microphones', 0, 1, 0, pct), 'close.x': num('Close, across', -0.7, 0.7, 0, meters), 'close.z': num('Close, along', -2.4, 0, -0.5, meters),
  'player.on': num('Player microphones', 0, 1, 0, pct), 'player.x': num('Player, across', -1.1, 1.1, 0, meters), 'player.z': num('Player, along', 0.25, 0.9, 0.45, meters),
  'hall.on': num('Audience microphones', 0, 1, 1, pct), 'hall.x': num('Audience, across', -0.7, 2.3, 2, meters), 'hall.z': num('Audience, along', -2.8, 0.1, -0.9, meters),
  room: pick('Room', ROOMS, 3), wet: num('Room amount', 0, 1, 0.35, pct), tone: num('Tone', -1, 1, 0, sides('warmer', 'brighter')), width: num('Stereo width', 0, 1.5, 1, pct), comp: num('Compressor', 0, 1, 0, pct), vol: num('Volume', 0, 1, 0.8, pct),
};
const nest = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) { const [a, b] = k.split('.'); if (b) (r[a] ||= {})[b] = v; else r[a] = v; } return r; }, base = defaults(params), make = (name, cat, o = {}) => ({ name, cat, p: nest({ ...base, ...o }) });
const mics = (close, player, hall, o = {}) => ({ 'close.on': close, 'player.on': player, 'hall.on': hall, ...o });
export const INIT = make('Concert grand', 'Concert');
export const patches = [
  INIT,
  make('From the bench', 'Concert', { ...mics(0.15, 1, 0), room: 3, wet: 0.24 }),
  make('Warm salon', 'Concert', { model: 1, lid: 1, voice: -0.3, ...mics(0.25, 0, 1, { 'hall.x': 1.8, 'hall.z': -0.7 }), room: 2, wet: 0.36, tone: -0.15 }),
  make('Close studio jazz', 'Jazz', { model: 1, voice: 0.12, ...mics(1, 0.2, 0), room: 1, wet: 0.2, action: 1.2 }),
  make('Trio night', 'Jazz', { model: 1, lid: 1, voice: 0.05, ...mics(1, 0, 0.3, { 'close.z': -0.8 }), room: 1, wet: 0.3, comp: 0.25, unison: 0.9 }),
  make('Ballad, lid up', 'Jazz', { voice: -0.35, ...mics(0.7, 0, 0.6), room: 2, wet: 0.35, res: 1.3, decay: 1.15 }),
  make('Bright pop', 'Pop', { voice: 0.55, ...mics(1, 0, 0), room: 1, wet: 0.22, tone: 0.35, comp: 0.55, touch: -0.25, width: 1.15 }),
  make('Rock and roll', 'Pop', { model: 1, voice: 0.8, ...mics(1, 0, 0, { 'close.z': -0.35 }), room: 1, wet: 0.12, tone: 0.2, comp: 0.7, unison: 1.8 }),
  make('Recorded grand', 'Pop', { sel: 1, ...mics(0.6, 0, 0.6), room: 1, wet: 0.3 }),
  make('Recorded into modeled', 'Concert', { sel: 2, ...mics(0.5, 0, 0.7), room: 3, wet: 0.3 }),
  make('Una corda', 'Soft', { soft: 1, voice: -0.2, ...mics(0.6, 0.5, 0), room: 2, wet: 0.34, res: 1.2 }),
  make('Felt', 'Soft', { model: 1, felt: 0.8, voice: -0.3, soft: 0.5, ...mics(1, 0, 0, { 'close.z': -0.3 }), room: 1, wet: 0.28, action: 1.7, damper: 1.6, tone: -0.2 }),
  make('Late at night', 'Soft', { lid: 0, voice: -0.5, ...mics(0, 1, 0), room: 2, wet: 0.2, touch: 0.2, tone: -0.2 }),
  make('Halo of strings', 'Special', { voice: -0.4, res: 2, duplex: 1.8, decay: 1.6, ...mics(0.8, 0, 0.5), room: 3, wet: 0.6 }),
  make('Well-tempered', 'Period', { model: 1, temper: 2, a4: 415, voice: -0.15, lid: 1, ...mics(0.5, 0, 0.7), room: 2, wet: 0.32 }),
  make('Schubert evening', 'Period', { model: 1, temper: 4, a4: 430, voice: -0.45, lid: 1, decay: 0.7, ...mics(0.4, 0, 0.8, { 'hall.x': 1.7 }), room: 2, wet: 0.36 }),
  make('Honky-tonk', 'Special', { model: 1, unison: 13, voice: 0.6, decay: 0.75, lid: 0, ...mics(0.9, 0.4, 0), room: 1, wet: 0.18, stretch: 0.7 }),
  make('Prepared', 'Special', { model: 1, prep: 1, voice: 0.2, ...mics(1, 0, 0.2), room: 1, wet: 0.35 }),
];
/** Settings of a single sound for a test or an instrument that only wants a change or two. */
export const sound = (o = {}) => copy(make('', '', o).p);

export const LEVELS = {"Concert grand":1.36,"From the bench":1.29,"Warm salon":1.7,"Close studio jazz":1.49,"Trio night":0.82,"Ballad, lid up":1.28,"Bright pop":0.77,"Rock and roll":1.12,"Recorded grand":1.27,"Recorded into modeled":1.82,"Una corda":1.95,"Felt":2.96,"Late at night":1.7,"Halo of strings":1.45,"Well-tempered":1.54,"Schubert evening":2.04,"Honky-tonk":1.8,"Prepared":2.19};   // from tools/levels.mjs; Honky-tonk is lower, to stay off the limiter
