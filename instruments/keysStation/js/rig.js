// The keyboards of the station as plain data: where they stand, which keys they have, what they can
// sound like, and which of them suits a part of a song.
// The room: x to the right, y up, z toward the bench, in meters; the origin is on the floor under
// the middle of the MODX, below the back edge of its keys. Someone on the bench faces -z.
import { isBlack, keyU, whiteIndex } from '../../lilypond/web/js/score.js';

export { isBlack, keyU, whiteIndex };
export const KEY = 0.0235;                                 // one white key (the 3D hands are fitted to this)
export const BACK = 0.9 * KEY;                             // the hands' playing area starts this far from the back edge of the keys
export const LONG = 5.95 * KEY, SHORT = BACK + 3.1 * KEY;  // how long the white and the black keys are

export const RIG = {
  moog: {
    name: 'Moog Subsequent 37', short: 'Subsequent 37', lo: 36, hi: 72, octaves: [-1, 3],
    size: [0.680, 0.375, 0.171], at: [-0.315, 0.957, -0.285], tilt: 13, turn: 0, keysAt: 0.0635,
    sounds: [[81, 'Saw lead'], [80, 'Square lead'], [87, 'Bass and lead'], [38, 'Synth bass 1'], [39, 'Synth bass 2'], [84, 'Charang']], mono: true,
  },
  modx: {
    name: 'Yamaha MODX M8', short: 'MODX M8', lo: 21, hi: 108, octaves: [0, 0],
    size: [1.310, 0.391, 0.152], at: [0, 0.755, 0], tilt: 0, turn: 0, keysAt: 0,
    sounds: [[0, 'Grand piano'], [1, 'Bright piano'], [5, 'FM electric piano'], [48, 'Strings'], [50, 'Synth strings'], [61, 'Brass'], [52, 'Choir'], [89, 'Warm pad'], [90, 'Polysynth'], [11, 'Vibraphone']],
  },
  nord: {
    name: 'Nord Electro 6D', short: 'Electro 6D', lo: 36, hi: 96, octaves: [-1, 1],
    size: [0.900, 0.296, 0.097], at: [0.86, 0.735, 0.665], tilt: 0, turn: -90, keysAt: 0,
    sounds: [[16, 'Tonewheel organ'], [17, 'Percussive organ'], [18, 'Rock organ'], [19, 'Pipe organ'], [4, 'Electric piano'], [7, 'Clavinet'], [0, 'Grand piano'], [6, 'Harpsichord']],
  },
  // at the guitar station across the room: opened and played on its own panel, never part of a song's hands
  virus: {
    name: 'Access Virus TI2', short: 'Virus TI2', lo: 36, hi: 72, octaves: [-1, 3],
    size: [0.565, 0.335, 0.108], at: [1.15, 0.94, -2.05], tilt: 6, turn: 160, keysAt: 0.012, away: true, sounds: [],
  },
};
export const ORDER = ['moog', 'modx', 'nord'];             // what the hands of a song can play; added instruments join
export const BENCH = [0.02, 0.50, 0.66];
export const RUG = { at: [0.10, 0.46], r: 0.914 };         // six feet across

/** The middle of key k across the keyboard, from the middle of the instrument. */
const the = (id) => (typeof id === 'string' ? RIG[id] : id);   // an instrument by name, or a keyboard { lo, hi, keysAt }
export const keyX = (id, k) => { const r = the(id), n = whiteIndex(r.hi) - whiteIndex(r.lo) + 1; return r.keysAt + (keyU(k) - whiteIndex(r.lo) - n / 2) * KEY; };
/** The left end of the keys, and the key-unit found there. */
export const keysFrom = (id) => { const r = the(id); return { x: r.keysAt - (whiteIndex(r.hi) - whiteIndex(r.lo) + 1) * KEY / 2, u: whiteIndex(r.lo) }; };
export const lengthOf = (id) => whiteIndex(the(id).hi) - whiteIndex(the(id).lo) + 1;

/** The octave setting (in octaves) that puts most of these notes on the keyboard, nearest to none. */
export function octaveFor(id, notes) {
  const r = RIG[id]; let best = 0, most = -1;
  for (let o = r.octaves[0]; o <= r.octaves[1]; o++) {
    const on = notes.filter((n) => n.m - 12 * o >= r.lo && n.m - 12 * o <= r.hi).length - 0.001 * Math.abs(o) * notes.length;
    if (on > most) { most = on; best = o; }
  }
  return best;
}
/** The key that plays pitch m with the octave switch at o; a note off the end uses the same key an octave nearer. */
export function keyFor(id, m, o) { const r = RIG[id]; let k = m - 12 * o; while (k < r.lo) k += 12; while (k > r.hi) k -= 12; return k; }

/** Where something stands seen from the bench: 0 ahead, 90 to the right, -90 to the left. */
export const angleOf = (id) => { const [x, , z] = RIG[id].at; return Math.atan2(x - BENCH[0], BENCH[2] - z) * 180 / Math.PI; };
/** An added instrument, r meters from the bench (to the back edge of its keys) at that angle, facing the player. */
export function join(id, rig, angle, r) {
  const a = angle * Math.PI / 180; RIG[id] = { ...rig, tilt: 0, turn: -angle, added: true, at: [BENCH[0] + r * Math.sin(a), rig.height, BENCH[2] - r * Math.cos(a)] };
  if ((rig.play || 'keys') === 'keys' && !ORDER.includes(id)) ORDER.push(id);
}
export function leave(id) { delete RIG[id]; const i = ORDER.indexOf(id); if (i >= 0) ORDER.splice(i, 1); }

/** How many notes sound together, on average over the time any do. */
export function thickness(notes) {
  const e = notes.flatMap((n) => [[n.t, 1], [n.t + n.d * 0.92, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let on = 0, time = 0, sum = 0, was = 0;
  for (const [t, s] of e) { if (on) { time += t - was; sum += on * (t - was); } on += s; was = t; }
  return time ? sum / time : 0;
}

/** The keyboard for a track nobody has placed yet, or null when it is not a keyboard part. */
export function suits(track, notes) {
  const p = track.program, name = track.name || '';
  if (!notes.length || track.drums) return null;
  if (track.tab >= 0) return null;
  if (/vocal|singer|voice|vox|melody/i.test(name) || (p >= 52 && p <= 54)) return null;
  if (RIG.hammond && (/organ/i.test(name) || (p >= 16 && p <= 18))) return 'hammond';
  if (RIG.harmonium && (/harmonium|accordion|reed organ/i.test(name) || (p >= 20 && p <= 23))) return 'harmonium';
  for (const [id, r, q] of [['vibraphone', /vibes|vibra/i, 11], ['marimba', /marimba/i, 12], ['xylophone', /xylo/i, 13]]) if (RIG[id] && (r.test(name) || p === q)) return id;
  if (RIG.clavinet && (/clav(?!ier|ecin)/i.test(name) || p === 7)) return 'clavinet';
  if (RIG.jp8000 && (/jp-?80|super ?saw|trance/i.test(name) || (p === 81 && thickness(notes) >= 1.6))) return 'jp8000';
  if (RIG.prophet && (/prophet|synth (brass|strings|pad)/i.test(name) || p === 50 || p === 51 || p === 62 || p === 63 || (p >= 88 && p <= 95))) return 'prophet';
  if (RIG.stage3 && /nord stage/i.test(name)) return 'stage3';
  if (RIG.rhodes && (/rhodes|electric piano|e\.? ?piano/i.test(name) || p === 4)) return 'rhodes';
  if (RIG.steinway && p <= 3 && !/organ|clav(?!ier)|synth/i.test(name)) return 'steinway';
  if (/organ|clav(?!ier)|rhodes|wurli|electric piano|e\.? ?piano/i.test(name) || (p >= 16 && p <= 20) || p === 4 || p === 5 || p === 7) return 'nord';
  if (/moog|lead|synth bass/i.test(name) || (p >= 80 && p <= 87) || p === 38 || p === 39) return thickness(notes) < 1.6 ? 'moog' : 'modx';
  return 'modx';
}
