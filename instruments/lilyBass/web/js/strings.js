// The double bass's strings and board as plain geometry, in meters, in the bass's own space (the cello's, lilyCello/web/js/strings.js):
//   x across the strings, + toward the G string (the player's left); y along them, 0 at the bridge, L at the nut;
//   z out of the board toward the audience, 0 at the top of the arch the strings lie on.
// A "stop" k is a place on a string, in semitones above the open string. Notes are sounding pitches; the player reads
// them an octave higher (WRITTEN).

export const L = 1.055, WRITTEN = 12;                     // a 3/4 bass, the usual size: 105.5 cm from nut to bridge
export const NAMES = { 23: 'B', 28: 'E', 33: 'A', 38: 'D', 43: 'G' };
export const TUNINGS = { 4: [28, 33, 38, 43], 5: [23, 28, 33, 38, 43] };
export const TOP = 27;                                    // the highest stop used (B flat, a tenth above the octave)
const END = 0.205;                                        // where the board ends: it is 85 cm long

export class BassNeck {
  constructor(tuning = TUNINGS[4]) {
    this.tuning = tuning; this.N = tuning.length; this.L = L; this.end = END;
    [this.nutW, this.bridgeW] = this.N === 5 ? [0.040, 0.105] : [0.030, 0.080];           // outer string to outer string
    this.R = 0.095;                                      // the arch of board and bridge
    this.heel = 0.655;                                   // where the neck's foot begins: an "E flat neck"
  }
  y(k) { return L * 2 ** (-k / 12); }
  k(y) { return 12 * Math.log2(L / Math.max(1e-6, y)); }
  half(y) { return (this.nutW + (this.bridgeW - this.nutW) * (1 - y / L)) / 2; }
  x(s, y) { return this.half(y) * (2 * s / (this.N - 1) - 1); }
  arch(x) { return Math.sqrt(this.R ** 2 - x * x) - this.R; }
  /** The open string s at height y. */
  string(s, y) { const xb = this.x(s, 0), xn = this.x(s, L), u = y / L; return [xb + (xn - xb) * u, y, this.arch(xb) + (this.arch(xn) - this.arch(xb)) * u]; }
  /** How far the board lies under the strings: at its end 7.5 mm under the G string and 9.5 under the lowest. */
  gap(x, y) { const u = (L - y) / (L - END); return 0.0012 + u * (0.0085 - 0.001 * x / this.half(y)); }
  boardHalf(y) { return this.half(y) + 0.006 + 0.0028 * (1 - y / L); }
  board(x, y) { return this.arch(x) - this.gap(x, y); }
  /** From the strings to the back of the neck: neck and board are 34 mm thick at the nut and 41 at the heel. */
  deep(y) { return 0.0355 + 0.009 * Math.min(1, Math.max(0, (L - y) / (L - this.heel))); }
  /** Where a finger on string s at stop k meets the board: the string is pushed down to it. */
  press(s, k) { const y = this.y(k), x = this.x(s, y); return [x, y, this.board(x, y) + 0.0016]; }
}
