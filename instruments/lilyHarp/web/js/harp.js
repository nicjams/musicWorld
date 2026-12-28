// The harp itself: 47 strings, seven pedals, and where everything is. Plain numbers, no three.js.
//
// The harp's own space, in meters: x runs along the row of strings from the column to the player, y up the strings,
// z to the player's LEFT. The strings are the plane z = 0. Leaning it against the player's shoulder is LEAN (stage.js).
export const COUNT = 47;                                   // C1 to G7
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], SEMI = [0, 2, 4, 5, 7, 9, 11];
export const LEFT = [1, 0, 6], RIGHT = [2, 3, 4, 5];       // pedals from left to right: D C B | E F G A
export const PEDALS = [...LEFT, ...RIGHT];
export const SIGN = { [-1]: '♭', 0: '♮', 1: '♯' };
export const LEAN = 0.2;                                   // rad

export const letterOf = (i) => i % 7;
export const natural = (i) => 24 + 12 * Math.floor(i / 7) + SEMI[i % 7];
/** The lowest two strings and the top one have no discs: no pedal reaches them. */
export const fixed = (i) => i < 2 || i > 45;
export const nameOf = (i, alt = 0) => LETTERS[i % 7] + (alt < 0 ? '♭' : alt > 0 ? '♯' : '') + (1 + Math.floor(i / 7));
export const RANGE = [24, 103];
/** The string that gives pitch m when its letter l is altered by a, or -1. */
export function stringFor(m, l, a) {
  const n = m - a - 24 - SEMI[l]; if (n % 12) return -1;
  const i = n / 12 * 7 + l; return i < 0 || i >= COUNT || (a && fixed(i)) ? -1 : i;
}

const mixAt = (T, i) => { let k = 0; while (k + 2 < T.length && T[k + 1][0] <= i) k++; const [a, p] = T[k], [b, q] = T[k + 1], s = (i - a) / (b - a); return p + (q - p) * s; };
// a smooth curve through [i, value] pairs (monotone enough for what is asked of it here)
function spline(T) {
  const m = T.map((_, k) => (k === 0 ? (T[1][1] - T[0][1]) / (T[1][0] - T[0][0]) : k === T.length - 1 ? (T[k][1] - T[k - 1][1]) / (T[k][0] - T[k - 1][0]) : (T[k + 1][1] - T[k - 1][1]) / (T[k + 1][0] - T[k - 1][0])));
  return (i) => { let k = 0; while (k + 2 < T.length && T[k + 1][0] <= i) k++; const h = T[k + 1][0] - T[k][0], s = (i - T[k][0]) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * T[k][1] + (s3 - 2 * s2 + s) * h * m[k] + (3 * s2 - 2 * s3) * T[k + 1][1] + (s3 - s2) * h * m[k + 1]; };
}
const X0 = 0.085, xs = [X0]; for (let i = 1; i < COUNT; i++) xs.push(xs[i - 1] + mixAt([[0, 0.0170], [12, 0.0158], [30, 0.0139], [46, 0.0126]], i));
export const FOOT = 0.23, TOP = 1.31;                      // the soundboard's line of strings, at the first and the last
const length = spline([[0, 1.48], [7, 1.35], [14, 1.07], [21, 0.70], [28, 0.385], [35, 0.205], [42, 0.112], [46, 0.078]]);
export const xOf = (i) => (i < 0 ? xs[0] + i * 0.017 : i > 46 ? xs[46] + (i - 46) * 0.0126 : xs[Math.floor(i)] + (i % 1 ? (xs[Math.ceil(i)] - xs[Math.floor(i)]) * (i % 1) : 0));
/** Height of the soundboard at x, on the line of the strings. */
export const boardAt = (x) => FOOT + (TOP - FOOT) * (x - xs[0]) / (xs[46] - xs[0]);
export const lengthOf = (i) => length(Math.max(0, Math.min(46, i)));
export const topOf = (i) => boardAt(xOf(i)) + lengthOf(i);
/** Thickness of a string (radius): wire in the bass, then gut, then nylon. */
export const radius = (i) => mixAt([[0, 0.00105], [11, 0.00085], [12, 0.00135], [24, 0.0008], [46, 0.00032]], i);
export const wire = (i) => i < 12;

/** Where a finger plucks string i: about the middle; the thumb higher, the fourth finger lowest. f: 0 thumb .. 3. */
const HIGH = [0.036, 0.004, -0.008, -0.016];
export function spot(i, f = 1) {
  const x = xOf(i), b = boardAt(x), L = lengthOf(i), k = Math.min(1, (L - 0.03) / 0.16);      // short strings leave no room for the fan
  return [x, b + Math.max(0.016, Math.min(L - 0.014, L * 0.47 + HIGH[f] * Math.max(0.25, k))), 0];
}
