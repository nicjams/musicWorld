// The cello's strings and board as plain geometry, in meters, in the cello's own space:
//   x across the strings, + toward the A string (the player's left); y along them, 0 at the bridge, L at the nut;
//   z out of the board toward the audience, 0 at the top of the arch the strings lie on.
// A "stop" k is a place on a string, in semitones above the open string (a real number is fine).

export const L = 0.695;                              // both cellos: 69.5 cm from nut to bridge
export const NAMES = { 29: 'F', 36: 'C', 43: 'G', 50: 'D', 57: 'A', 64: 'E' };
// NS Design's own string spacing for 4, 5 and 6 strings (thinkns.com): outer string to outer string
const SPACING = { 4: [0.024, 0.048], 5: [0.030, 0.061], 6: [0.033, 0.071] };
export const TUNINGS = { 4: [36, 43, 50, 57], '5low': [29, 36, 43, 50, 57], '5high': [36, 43, 50, 57, 64], 6: [29, 36, 43, 50, 57, 64] };
const RAISE = 0.0006, END = 0.115;                   // string over board at the nut; where the board ends

export class Neck {
  /** kind: 'classic' or 'ns'; tuning: open strings from the lowest. */
  constructor(kind = 'classic', tuning = TUNINGS[4]) {
    this.kind = kind; this.tuning = tuning; this.N = tuning.length;
    [this.nutW, this.bridgeW] = kind === 'classic' ? [0.0225, 0.047] : SPACING[this.N];
    this.R = kind === 'classic' ? 0.066 : 0.066 * (this.bridgeW / 0.048) ** 1.25;      // the arch of bridge and board
    this.end = END; this.L = L;
    this.deep = kind === 'classic' ? 0.031 : 0.033;                                   // strings to the back of the neck
    this.heel = kind === 'classic' ? 0.408 : 0.30;                                    // where the neck's foot begins
  }
  /** Distance from the bridge of stop k. */
  y(k) { return L * 2 ** (-k / 12); }
  k(y) { return 12 * Math.log2(L / Math.max(1e-6, y)); }
  half(y) { return (this.nutW + (this.bridgeW - this.nutW) * (1 - y / L)) / 2; }
  x(s, y) { return this.half(y) * (2 * s / (this.N - 1) - 1); }
  arch(x) { return Math.sqrt(this.R ** 2 - x * x) - this.R; }
  /** The open string s at height y. */
  string(s, y) { const xb = this.x(s, 0), xn = this.x(s, L), u = y / L, x = xb + (xn - xb) * u; return [x, y, this.arch(xb) + (this.arch(xn) - this.arch(xb)) * u]; }
  /** How far the board lies under the strings: more toward its end, and more under the low strings. */
  gap(x, y) { const u = (L - y) / (L - END); return RAISE + u * (0.0062 - 0.0015 * x / this.half(y)); }
  boardHalf(y) { return this.half(y) + 0.0048 + 0.0035 * (1 - y / L); }
  /** The board's surface at (x, y). */
  board(x, y) { return this.arch(x * 1.0) - this.gap(x, y); }
  /** Where a finger on string s at stop k meets the board: the string is pushed down to it. */
  press(s, k) { const y = this.y(k), x = this.x(s, y); return [x, y, this.board(x, y) + 0.0012]; }
}
export const pitchAt = (neck, s, k) => neck.tuning[s] + k;
