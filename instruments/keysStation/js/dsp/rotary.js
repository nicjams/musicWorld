// The rotating speaker: a tube amplifier, a treble horn and a bass drum turning at their own speeds.
// Each brings its sound nearer and farther (pitch), louder and softer, and brighter when facing you.
import { Delay, N, reach, sat, sine, TAU } from './common.js';
export class Rotary {
  constructor(sr) { this.sr = sr; this.h = new Delay(400); this.d = new Delay(400); this.ph = 0; this.pd = 0.3; this.vh = 0.8; this.vd = 0.7; this.lo = this.lo2 = 0; this.hl = [0, 0]; this.fr = 0; this.dc = 0; }
  /** speed 0 stopped, 1 slow, 2 fast. o: drive, close, balance (-1 bass .. 1 horn), hornSpeed/rotorSpeed 0..2 with how fast they get there. */
  run(L, R, speed, { drive = 0.2, close = false, balance = 0, horn = 1, hornAcc = 1, rotor = 1, rotorAcc = 1 }) {
    const sr = this.sr, k = 1 - Math.exp(-TAU * 800 / sr), gh = [0, [0.72, 0.8, 0.9][horn], [6.1, 6.7, 7.3][horn]][speed], gd = [0, [0.6, 0.67, 0.75][rotor], [5.2, 5.8, 6.4][rotor]][speed], pre = 1 + 9 * drive * drive + 2 * drive, post = 1 / (0.75 + 1.6 * drive), depth = close ? 1 : 0.7, off = sat(0.12 * drive);
    this.vh += (gh - this.vh) * reach([1.4, 0.8, 0.45][hornAcc] * (gh > this.vh ? 0.7 : 1), sr, N); this.vd += (gd - this.vd) * reach([5, 3.2, 1.6][rotorAcc] * (gd > this.vd ? 1 : 0.8), sr, N); const bh = Math.min(1.2, 1 + balance), bd = Math.min(1.2, 1 - balance), dh = this.vh / sr, dd = this.vd / sr, dl = 0.00055 * sr, ml = 0.0012 * sr;
    for (let i = 0; i < N; i++) {
      let x = (L[i] + R[i]) * 0.5; this.dc += (x - this.dc) * 0.002; x -= this.dc; x = (sat(x * pre + 0.12 * drive) - off) * post; this.lo += (x - this.lo) * k; this.lo2 += (this.lo - this.lo2) * k; const low = this.lo2, high = x - low; this.h.push(high); this.d.push(low);
      this.ph += dh; if (this.ph >= 1) this.ph -= 1; this.pd += dd; if (this.pd >= 1) this.pd -= 1; let out = [0, 0];
      for (let c = 0; c < 2; c++) { const a = sine(this.ph + c * 0.28), b = sine(this.pd - c * 0.28 + 0.1), y = this.h.at(ml + dl * a), z = this.d.at(ml + dl * 0.35 * b), f = 0.55 + 0.4 * (0.5 - 0.5 * a); this.hl[c] += (y - this.hl[c]) * f; out[c] = this.hl[c] * bh * (1 - depth * 0.42 * (0.5 + 0.5 * a)) * 1.25 + z * bd * (1 - depth * 0.28 * (0.5 + 0.5 * b)) * 1.1; }
      L[i] = out[0] * 0.92 + out[1] * 0.08; R[i] = out[1] * 0.92 + out[0] * 0.08;
    }
  }
}
