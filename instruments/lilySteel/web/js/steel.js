// The instrument as numbers: where the strings and frets are, what a bar laid across them sounds, and how far a bar
// can be slanted. Plain math, no drawing. Lengths in meters, angles in radians, pitches in MIDI semitones.
//
// The player sits at +z and looks toward -z; the nut is on their left (-x), the bridge on their right (+x), and the
// strings lie in the plane y = 0. String 1 is the far one, string 8 is nearest to the player (index 0 to 7).

export const L = 0.5715;                       // scale length, 22.5" (a 1950s Fender Deluxe 8)
export const NUT = -L / 2, BRIDGE = L / 2;
export const GAP_NUT = 0.0073, GAP_BRIDGE = 0.0092;   // between strings: 2.0" across all eight at the nut, 2.54" at the bridge
export const FRETS = 27;                       // painted lines
export const REACH = 24;                       // the highest fret the solver uses
export const BOARD = -0.0125;                  // the fretboard is half an inch below the strings
export const BAR = { r: 0.0111, len: 0.0857 }; // a round bar with a bullet nose, 7/8" by 3 3/8"
const NOSE = 0.0095;                           // the rounded tip that reaches past the last string it presses

/** The furthest slants a hand can hold: forward (nose toward the bridge) and reverse (nose toward the nut). */
export const SLANT = { forward: 58 * Math.PI / 180, reverse: 50 * Math.PI / 180 };

/** Tunings of eight strings as MIDI notes, string 1 (far) to 8 (near), and what the four pedals do to them (pedals.js). README.md has the sources. */
export const TUNINGS = {
  classic: {
    name: 'E9', notes: [64, 59, 56, 54, 50, 47, 44, 40], about: 'The eight-string E9 of the 1950s. A and B together turn E into A.',
    pedals: [{ name: 'B to C♯', by: [0, 2, 0, 0, 0, 2, 0, 0] }, { name: 'G♯ to A', by: [0, 0, 1, 0, 0, 0, 1, 0] }, { name: 'E to F♯, B to C♯', by: [2, 2, 0, 0, 0, 0, 0, 0] }, { name: 'E to D♯', by: [-1, 0, 0, 0, 0, 0, 0, -1] }],
  },
  gibson: {
    name: 'E7, by Gibson', notes: [64, 59, 56, 52, 50, 47, 44, 40], about: 'The tuning and pedals in Gibson’s own Electraharp manual.',
    pedals: [{ name: 'A6', by: [0, 2, 1, 2, 2, 2, 1, 0] }, { name: 'D9', by: [0, 1, 1, 2, 0, 1, 1, 2] }, { name: 'E13', by: [0, 2, 0, 0, 0, 0, 0, 0] }, { name: 'Em7, G6', by: [0, 0, -1, 0, 0, 0, -1, 0] }],
  },
  byrd: { name: 'E9, Jerry Byrd', notes: [64, 59, 56, 54, 52, 50, 47, 40], about: 'As on the album Admirable Byrd: the root in the middle, next to the 9th and the 7th.' },
  davis: { name: 'E9 with a 6th', notes: [68, 64, 61, 59, 56, 54, 52, 50], about: 'Ricky Davis: the middle of the pedal steel tuning plus C♯, for scales without pedals. High and close together.' },
  nashville: { name: 'E9, Nashville', notes: [66, 63, 68, 64, 59, 56, 54, 52], about: 'Strings 1 to 8 of the Nashville pedal tuning. The two far strings are out of order, for fast melody notes.' },
};
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const nameOf = (m) => NAMES[((m % 12) + 12) % 12];

const HALF = 3.5;
/** Height of string i on the page, so to speak: its z at the place x along the neck. */
export const zOf = (i, x) => (i - HALF) * (GAP_NUT + (GAP_BRIDGE - GAP_NUT) * (x - NUT) / L);
export const xOf = (fret) => BRIDGE - L * 2 ** (-fret / 12);
export const fretOf = (x) => 12 * Math.log2(L / (BRIDGE - x));

/** Where a bar crosses string i. The bar's middle line passes x at z = 0, turned by `a` (positive = forward). */
export function crossing(x, a, i) {
  const k = Math.tan(a), at = i - HALF, slope = (GAP_BRIDGE - GAP_NUT) / L;
  return (x - k * at * (GAP_NUT - slope * NUT)) / (1 + k * at * slope);
}
export const fretAt = (x, a, i) => fretOf(crossing(x, a, i));

/** The bar that touches string i at fret fi and string j at fret fj: { x, a }. */
export function through(i, fi, j, fj) {
  const xi = xOf(fi), xj = xOf(fj), zi = zOf(i, xi), zj = zOf(j, xj), k = (xi - xj) / (zj - zi);
  return { x: xi + k * zi, a: Math.atan(k) };
}
export const canSlant = (a) => a <= SLANT.forward + 1e-9 && a >= -SLANT.reverse - 1e-9;

/** How far along the bar (from z = 0, toward the nose) its tip lies when string i is the last one it presses. */
export const tipFor = (x, a, i) => -zOf(i, crossing(x, a, i)) / Math.cos(a) + NOSE;
/** Whether a bar with its tip there lies on string i. */
export function covers(x, a, tip, i) {
  const u = -zOf(i, crossing(x, a, i)) / Math.cos(a);
  return u <= tip - NOSE + 0.0012 && u >= tip - BAR.len + 0.003;
}
