// One insert effect slot: any of the fifteen types, with the two settings shown on the MODX's knobs.
import { Biquad, Chorus, clamp, Comp, Echo, N, Phaser, sat, sine, Svf } from './common.js';
import { Rotary } from './rotary.js';
export class Unit {
  constructor(sr) { this.sr = sr; this.p = 0; this.e = 0; this.t = 0; this.hl = this.hr = 0; this.b = [0, 1].map(() => [new Biquad(), new Biquad()]); this.f = [new Svf(), new Svf()]; }
  get(k, C) { return (this[k] ||= new C(this.sr)); }
  run(type, L, R, p1, p2, bpm) {
    const a = p1 / 127, b = p2 / 127, sr = this.sr, hz = 0.08 * 2 ** (a * 6.6);
    switch (type) {
      case 1: this.get('ch', Chorus).run(L, R, { rate: hz, ms: 12, depth: 0.45 * b, wet: 0.8 }); break; case 2: this.get('ch', Chorus).run(L, R, { rate: hz * 0.6, ms: 16, depth: 0.5 * b, wet: 0.85, voices: 3 }); break; case 3: this.get('ch', Chorus).run(L, R, { rate: hz * 0.5, ms: 2.4, depth: 0.9, feed: 0.85 * b, wet: 0.75 }); break; case 4: this.get('ph', Phaser).run(L, R, { rate: hz * 0.6, stages: 6, feed: 0.75 * b, depth: 0.8 }); break;
      case 5: this.get('ro', Rotary).run(L, R, a > 0.5 ? 2 : 1, { drive: b * 0.8 }); break;
      case 6: case 7: { const f = hz * 1.4 / sr; for (let i = 0; i < N; i++) { this.p += f; if (this.p > 1) this.p -= 1; const m = 0.5 + 0.5 * sine(this.p); if (type === 6) { const g = 1 - b * m; L[i] *= g * (1 + 0.4 * b); R[i] *= g * (1 + 0.4 * b); } else { L[i] *= (1 - b * m) * (1 + 0.4 * b); R[i] *= (1 - b * (1 - m)) * (1 + 0.4 * b); } } break; }
      case 8: case 9: { const pre = 1 + (type === 8 ? 40 : 22) * a * a, post = 0.9 / pre ** 0.42; for (const [c, x] of [[0, L], [1, R]]) { for (let i = 0; i < N; i++) { const y = x[i] * pre; x[i] = (type === 8 ? sat(sat(y + 0.2 * y * y * a) * 1.5) : sat(y + 0.15) - 0.1489) * post; } if (type === 9) this.b[c][1].set('peak', 700, sr, -4, 0.7).run(x); this.b[c][0].set('lp', Math.round(1400 * 2 ** (b * 3)), sr, 0, 0.7).run(x); } break; }
      case 10: { const c = this.get('co', Comp); c.run(L, R, a * 0.9); const g = 0.35 + 0.9 * b; for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; } break; }
      case 11: { for (let i = 0; i < N; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); this.e += (x - this.e) * (x > this.e ? 0.007 : 0.0003); } const g = Math.tan(Math.PI * clamp(260 * 2 ** (Math.min(1, this.e * (0.5 + 7 * a)) * 3.2), 200, 5000) / sr), r = 0.9 - 0.75 * b; for (let i = 0; i < N; i++) { this.f[0].next(L[i], g, r); this.f[1].next(R[i], g, r); L[i] = this.f[0].bp * 0.8 + 0.1 * L[i]; R[i] = this.f[1].bp * 0.8 + 0.1 * R[i]; } break; }
      case 12: { const q = 2 ** (11 - 8.5 * a), n = 1 + Math.floor(40 * b * b); for (let i = 0; i < N; i++) { if (--this.t <= 0) { this.t = n; this.hl = Math.round(L[i] * q) / q; this.hr = Math.round(R[i] * q) / q; } L[i] = this.hl; R[i] = this.hr; } break; }
      case 13: this.get('ec', Echo).run(L, R, { time: 60 / bpm * [0.25, 1 / 3, 0.5, 0.75, 1][Math.min(4, a * 5 | 0)], feed: b * 0.85, wet: 0.45, tone: 5000 }); break;
      case 14: { const f = 20 * 2 ** (a * 7) / sr; for (let i = 0; i < N; i++) { this.p += f; const m = sine(this.p); L[i] = L[i] * (1 - b) * 0.6 + L[i] * m; R[i] = R[i] * (1 - b) * 0.6 + R[i] * m; } this.p %= 1; break; }
      case 15: for (const [c, x] of [[0, L], [1, R]]) { const f = this.b[c][0].set('hp', Math.round(1200 * 2 ** (b * 2.5)), sr, 0, 0.7); for (let i = 0; i < N; i++) { const h = f.next(x[i]); x[i] += a * sat(h * 4) * 0.4; } } break;
    }
  }
}
