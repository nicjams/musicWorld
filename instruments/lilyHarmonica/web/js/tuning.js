// The notes of a ten-hole Richter harmonica: two reeds a hole, one that answers to blowing and one to drawing,
// and the notes between them that bending really gives. Pitches are semitones above blow 1.
//
// A bend pulls the higher reed of a hole down toward the lower one, and stops a semitone above it: so the draw
// notes of holes 1 to 6 bend, the blow notes of holes 8 to 10, and nothing in holes 5 and 7, whose two reeds are
// a semitone apart. An overbend goes the other way: the higher reed is choked, and the lower one opens and sounds a
// semitone above the higher.
export const BLOW = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36], DRAW = [2, 7, 11, 14, 17, 21, 23, 26, 29, 33];
export const HOLES = 10, IN = -1, OUT = 1;         // breath: drawing in, blowing out
const OVERBLOW = [1, 4, 5, 6], OVERDRAW = [7, 9, 10];     // the others only repeat notes that are there anyway

const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const pitchName = (m) => NAMES[((m % 12) + 12) % 12];

/** Hohner's keys, low to high. A harp's key is the MIDI pitch of its blow 1: G is the lowest, F sharp the highest. */
export const KEYS = Array.from({ length: 12 }, (_, i) => 55 + i);
export const C_HARP = 60;

/** Every way to get a note, { hole 1-10, breath, bend (semitones down), over, off (pitch), base (the unbent pitch) }. */
export const WAYS = [];
for (let i = 0; i < HOLES; i++) for (const breath of [OUT, IN]) {
  const own = breath === OUT ? BLOW[i] : DRAW[i], other = breath === OUT ? DRAW[i] : BLOW[i], hole = i + 1;
  for (let bend = 0; bend === 0 || own - bend > other; bend++) WAYS.push({ hole, breath, bend, over: false, off: own - bend, base: own });
  if ((breath === OUT ? OVERBLOW : OVERDRAW).includes(hole)) WAYS.push({ hole, breath, bend: 0, over: true, off: other + 1, base: other + 1 });
}
const byPitch = new Map();
for (const w of WAYS) byPitch.set(w.off, [...(byPitch.get(w.off) || []), w]);

/** The ways to play MIDI pitch m on the harp whose blow 1 is `root`. */
export const waysTo = (m, root, over = false) => (byPitch.get(m - root) || []).filter((w) => over || !w.over);

/** Harmonica tablature: 4 blow, -4 draw, ' for each semitone of a bend, ° for an overbend. */
export const tab = (w) => `${w.breath === IN ? '-' : ''}${w.hole}${w.over ? '°' : "'".repeat(w.bend)}`;

/**
 * How hard a note is to play well, 0 = easy. The two-step draw bends are the hardest to pitch, high blow bends need
 * pressure, and the top octave is shrill; a player avoids an overblow if there is another way.
 */
export function effort(w) {
  const high = Math.max(0, w.hole - 6) * 0.03 + (w.hole === 1 ? 0.02 : 0);
  if (w.over) return 0.9 + high;
  if (!w.bend) return high;
  if (w.breath === OUT) return 0.4 + 0.1 * w.bend + high;
  return { 1: 0.22, 2: 0.24 + 0.03 * w.bend, 3: 0.28 + (w.bend === 1 ? 0.06 : 0.02), 4: 0.16, 6: 0.2 }[w.hole] ?? 0.3;
}

/** Position: how many fifths the tune's key lies above the harp's, counted from 1. */
export const positionOf = (tonic, root) => (((tonic - root) * 7) % 12 + 12) % 12 + 1;
export const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
