// The harmonium as data: a hand-pumped Indian harmonium with 42 keys, C to F, and a second set of
// voices from the European reed organ in the same box.
import { defaults, flag, num, pick } from '../../spec.js';

// Keys carry the pitch of the middle ("male") bank, so the lowest key is C3; the bass bank sounds an octave lower.
export const rig = {
  name: 'Harmonium', short: 'Harmonium', lo: 48, hi: 89, octaves: [0, 0], keysAt: 0, height: 0.72, size: [0.655, 0.24, 0.345], play: 'keys',
  sounds: [[20, 'Reed organ'], [21, 'Accordion'], [23, 'Bandoneon'], [22, 'Harmonica']],
};
export const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const VOICES = ['Indian, hand pumped', 'European, foot pumped'], COUPLER = ['Off', 'Octave below', 'Octave above'];
/** What the five drone reeds are tuned to: fixed, or built on Sa. The number is the MIDI pitch, or steps above the Sa below middle C. */
export const DRONES = [{ name: 'C♯ D♯ F♯ G♯ A♯', at: [61, 63, 54, 56, 58] }, { name: 'C D G A and low C', at: [60, 62, 55, 57, 48] }, { name: 'On Sa: Pa Sa Pa Sa and Ma', sa: [-5, 0, 7, 12, 5], say: ['Pa', 'Sa', 'Pa', 'Sa', 'Ma'] }];
export const TUNINGS = ['Equal', 'Just', '22 shruti', 'Meantone', 'Pythagorean'];
/** Notes above Sa as ratios. In the 22 shruti tuning ten of the twelve notes have a low and a high form. */
export const JUST = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8], PYTH = [1, 256 / 243, 9 / 8, 32 / 27, 81 / 64, 4 / 3, 729 / 512, 3 / 2, 128 / 81, 27 / 16, 16 / 9, 243 / 128];
export const SHRUTI = [null, ['r', 256 / 243, 16 / 15], ['R', 10 / 9, 9 / 8], ['g', 32 / 27, 6 / 5], ['G', 5 / 4, 81 / 64], ['m', 4 / 3, 27 / 20], ['M', 45 / 32, 729 / 512], null, ['d', 128 / 81, 8 / 5], ['D', 5 / 3, 27 / 16], ['n', 16 / 9, 9 / 5], ['N', 15 / 8, 243 / 128]];
export const SWARAS = ['Sa', 're', 'Re', 'ga', 'Ga', 'ma', 'Ma', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
export const SPACES = ['Room', 'Temple hall', 'Church'], PUMP_KEYS = ['None', 'B2, below the keys', 'C3, lowest key', 'F6, highest key'], PUMP_NOTE = [-1, 47, 48, 89];

const pc = (name, def, o) => num(name, 0, 100, def, { step: 1, unit: '%', ...o });
export const params = {
  voice: pick('Voices', VOICES), bass: flag('Bass reeds', true), male: flag('Male reeds', true), female: flag('Female reeds'), trem: flag('Tremolo'), third: pick('Third bank', ['Female, octave up', 'Second male']),
  d0: flag('Drone 1'), d1: flag('Drone 2'), d2: flag('Drone 3'), d3: flag('Drone 4'), d4: flag('Drone 5'), droneSet: pick('Drones tuned to', DRONES.map((d) => d.name)), droneRun: pick('Drones sound', ['While playing', 'Until stopped']),
  coupler: pick('Coupler', COUPLER), scale: num('Scale changer', -6, 6, 0, { step: 1, unit: 'semitones' }),
  // the European stops, bass half (up to E above middle C) and treble half
  basson: flag('Basson 8'), clairon: flag('Clairon 4'), bourdon: flag('Bourdon 16'), cor: flag('Cor anglais 8', true), express: flag('Expression'), flute: flag('Flûte 8', true), clarinette: flag('Clarinette 16'), fifre: flag('Fifre 4'), hautbois: flag('Hautbois 8'), celeste: flag('Voix céleste 16'),
  auto: flag('Pumps by itself', true), depth: pc('Depth of the strokes', 50), speed: num('Strokes', 0.2, 2, 0.75, { digits: 2, unit: 'a second' }), force: num('Air pressure', 0.4, 1.7, 1, { digits: 2, show: (v) => `${(v * 0.8).toFixed(2)} kPa` }), reserve: num('Reservoir', 1, 10, 4.5, { unit: 'litres' }), leak: pc('Leaks', 8), pumpKey: pick('Key that pumps', PUMP_KEYS),
  buzz: num('Buzz', -10, 10, 0, { digits: 1 }), speak: num('Quickness of the reeds', 0.4, 2.5, 1, { log: true, digits: 2, unit: '×' }), beat: num('Banks apart', 0, 15, 3, { unit: 'cents' }), age: num('Out of tune with age', 0, 15, 1.2, { unit: 'cents' }), sag: num('Pitch falls with pressure', 0, 3, 1, { unit: '×' }), touch: pc('Feels how fast keys fall', 20), bend: num('Bend', 0, 200, 40, { step: 5, unit: 'cents' }),
  bassLvl: pc('Bass level', 80), maleLvl: pc('Male level', 80), thirdLvl: pc('Third bank level', 65), droneLvl: pc('Drone level', 60), tremRate: num('Tremolo speed', 2, 10, 5.6, { unit: 'Hz' }), tremDepth: pc('Tremolo depth', 55),
  keyNoise: pc('Key noise', 30), airNoise: pc('Air noise', 25), pumpNoise: pc('Bellows noise', 25),
  tune: pick('Tuning', TUNINGS), sa: pick('Sa', NOTES), a4: num('A4', 415, 466, 440, { digits: 1, unit: 'Hz' }), ...Object.fromEntries(SHRUTI.flatMap((s, i) => (s ? [['s' + i, flag(`${SWARAS[i]}, high form`, i === 1 || i === 2 || i === 3 || i === 8 || i === 10)]] : []))),
  lid: pc('Lid and grille open', 65), room: pc('Room', 22), space: pick('Space', SPACES), width: pc('Width', 45), volume: pc('Volume', 80),
};

const D = defaults(params), off = { bass: false, male: false, female: false }, eu = { voice: 1, cor: false, flute: false, beat: 2, keyNoise: 18, speed: 0.9, space: 2, room: 30, lid: 75, thirdLvl: 80 };
const P = (name, cat, p) => ({ name, cat, p: { ...D, ...p } });
export const CATS = ['Kirtan', 'Qawwali', 'Khyal', 'Reeds', 'European'];
export const INIT = P('Plain Reeds', 'Reeds', {});
export const patches = [
  P('Kirtan in C♯', 'Kirtan', { d0: true, d3: true, sa: 1, room: 28, tune: 1 }),
  P('Bhajan, Two Banks', 'Kirtan', { lid: 55, room: 18 }),
  P('Temple Evening', 'Kirtan', { female: true, thirdLvl: 40, droneSet: 2, d0: true, d1: true, sa: 2, tune: 1, space: 1, room: 48, trem: true, tremDepth: 25, tremRate: 4.6, speed: 0.55 }),
  P('Qawwali Bright', 'Qawwali', { female: true, coupler: 1, lid: 100, buzz: 4, force: 1.35, depth: 75, speed: 1.15, room: 24, speak: 1.4, keyNoise: 45, bassLvl: 85, thirdLvl: 85 }),
  P('Qawwali Second Box', 'Qawwali', { third: 1, female: true, beat: 7, lid: 85, force: 1.2, depth: 70, speed: 1.05, buzz: 2, coupler: 1 }),
  P('Khyal Accompaniment', 'Khyal', { female: false, lid: 45, buzz: -2, force: 0.9, depth: 35, speed: 0.5, tune: 2, sa: 1, touch: 35, room: 14, keyNoise: 20 }),
  P('Yaman, Sa on C♯', 'Khyal', { tune: 1, sa: 1, droneSet: 2, d0: true, d1: true, lid: 55, force: 0.95, depth: 40, speed: 0.55, room: 26, space: 1 }),
  P('Bhairav, Sa on D', 'Khyal', { tune: 2, s1: true, s8: true, s4: false, s11: false, sa: 2, droneSet: 2, d0: true, d1: true, d3: true, lid: 50, force: 0.95, speed: 0.55, room: 30, space: 1 }),
  P('Darbari, Sa on B', 'Khyal', { tune: 2, sa: 11, s3: false, s8: false, s10: false, droneSet: 2, d1: true, d2: true, bassLvl: 95, lid: 40, buzz: -1, force: 0.9, speed: 0.45, room: 30, space: 1 }),
  P('Single Male Reed', 'Reeds', { ...off, male: true, buzz: -3, force: 0.8, lid: 50, room: 16 }),
  P('Bass Bank Alone', 'Reeds', { ...off, bass: true, lid: 60, room: 16 }),
  P('Three Banks', 'Reeds', { female: true, lid: 75 }),
  P('Coupled Octaves', 'Reeds', { coupler: 1, female: true, thirdLvl: 55 }),
  P('Tremolo Stop', 'Reeds', { female: true, trem: true, tremDepth: 65 }),
  P('Old and Leaky', 'Reeds', { age: 11, beat: 9, leak: 70, airNoise: 60, pumpNoise: 60, keyNoise: 60, lid: 60, depth: 80, reserve: 2 }),
  P('Pumped by Hand', 'Reeds', { auto: false, female: true, reserve: 3 }),
  P('Cor Anglais and Flûte', 'European', { ...eu, cor: true, flute: true }),
  P('Voix Céleste', 'European', { ...eu, bourdon: true, celeste: true, beat: 6, force: 0.8, lid: 45, trem: false }),
  P('Clarinette and Fifre', 'European', { ...eu, cor: true, clarinette: true, fifre: true }),
  P('Expression', 'European', { ...eu, cor: true, basson: true, flute: true, hautbois: true, express: true, depth: 60, speed: 0.6 }),
  P('Grand Jeu', 'European', { ...eu, basson: true, clairon: true, bourdon: true, cor: true, flute: true, clarinette: true, fifre: true, hautbois: true, force: 1.15, lid: 95 }),
];
/** How much to turn each sound up or down so that all are equally loud; from tools/levels.mjs. */
export const LEVELS = {"Kirtan in C♯":1.27,"Bhajan, Two Banks":1.37,"Temple Evening":1.32,"Qawwali Bright":0.47,"Qawwali Second Box":0.65,"Khyal Accompaniment":1.63,"Yaman, Sa on C♯":1.49,"Bhairav, Sa on D":1.31,"Darbari, Sa on B":1.33,"Single Male Reed":2.72,"Bass Bank Alone":1.64,"Three Banks":1.2,"Coupled Octaves":0.85,"Tremolo Stop":1.64,"Old and Leaky":1.56,"Pumped by Hand":1.31,"Cor Anglais and Flûte":2.72,"Voix Céleste":2.38,"Clarinette and Fifre":2.48,"Expression":2.31,"Grand Jeu":1.29};
