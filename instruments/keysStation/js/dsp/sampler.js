// Plays the bank's samples: one Sampled is one key's worth of zones, with their own natural decay.
import { clamp, db, N, Svf } from './common.js';
export class Store {
  constructor() { this.pcm = {}; this.waves = {}; }
  add({ id, zones, pcm }) { Object.assign(this.pcm, pcm); this.waves[id] = zones; }
}
export class Sampled {
  constructor(sr) { this.sr = sr; this.z = []; this.on = false; }
  /** pick: velocity 0..1 chooses the zone; soft 0..1: how much velocity also sets the level. */
  start(store, id, note, vel, soft = 1) {
    this.z = []; const zs = store.waves[id]; if (!zs) return false; const k = clamp(Math.round(note), 0, 127), v = clamp(Math.round(vel * 127), 1, 127);
    for (const z of zs) if (k >= z.key[0] && k <= z.key[1] && v >= z.vel[0] && v <= z.vel[1]) { const g = db(-z.att) * (1 - soft + soft * vel * vel), p = (z.pan + 1) / 2, fc = z.fc + (z.vf ? z.vf[1] * (z.vf[0] ? 1 - vel : vel) : 0); this.z.push({ z, d: store.pcm[z.s], x: z.from, st: 1, e: 0, lv: 0, gl: g * Math.cos(p * Math.PI / 2) * 1.2 / 32768, gr: g * Math.sin(p * Math.PI / 2) * 1.2 / 32768, fc, f: fc < 13000 || z.mf < 0 ? new Svf() : null, fg: 0, fr: Math.max(0.1, 1.4 / db(z.q * 0.7)), w: 0 }); }
    this.on = this.z.length > 0; this.rel = false; return this.on;
  }
  off() { this.rel = true; }
  /** Adds this key's sound at a (possibly bent) note number. own: 0 leaves the ending to the caller. */
  render(L, R, note, own = 1, rt = 0) {
    let live = false; const sr = this.sr;
    for (const q of this.z) {
      if (!q.st) continue; const z = q.z, d = q.d; if (!d) continue; const inc = z.rate / sr * 2 ** (((note - z.root) * z.scale + z.tune) / 12), loop = z.loop && z.le > z.ls + 4, len = z.le - z.ls; let x = q.x;
      // level: rises, holds, then falls steadily in decibels, as the format prescribes
      let g0 = q.w; q.e += N / sr; if (q.st === 1) { q.lv = q.e >= z.a ? 1 : q.e / z.a; if (q.e >= z.a + z.h) { q.st = 2; q.db = 0; } } if (q.st === 2) { q.db = Math.min(z.sus, q.db + 100 * N / sr / z.d); q.lv = db(-q.db); if (q.db > 90) q.st = 0; } if (this.rel && own) { q.rd = (q.rd || 0) + 100 * N / sr / Math.max(0.05, rt || z.r); q.lv *= db(-q.rd); if (q.rd > 80) q.st = 0; } const g1 = q.lv, gs = (g1 - g0) / N; q.w = g1; const f = q.f; if (f) { const t = q.e, up = t < z.ma ? t / z.ma : t < z.ma + z.mh ? 1 : Math.max(1 - z.ms, 1 - (t - z.ma - z.mh) / z.md), hz = 8.176 * 2 ** (Math.min(13800, q.fc + z.mf * up) / 1200), goal = Math.tan(Math.PI * Math.min(0.45, hz / sr)); q.fg = q.fg ? q.fg + (goal - q.fg) * 0.5 : goal; }
      for (let i = 0; i < N; i++) {
        let k = x | 0; const t = x - k; if (loop ? false : k >= z.end - 3) { q.st = 0; break; } const wrap = (j) => (loop && j >= z.le ? j - len : j), a = d[k > 0 ? k - 1 : 0], b = d[wrap(k)] || 0, c = d[wrap(k + 1)] || 0, e = d[wrap(k + 2)] || 0, c1 = 0.5 * (c - a), c2 = a - 2.5 * b + 2 * c - 0.5 * e, c3 = 0.5 * (e - a) + 1.5 * (b - c); let y = ((c3 * t + c2) * t + c1) * t + b; if (f) y = f.next(y, q.fg, q.fr); g0 += gs; y *= g0; L[i] += y * q.gl; R[i] += y * q.gr; x += inc; if (loop && x >= z.le) x -= len;
      }
      q.x = x; if (q.st) live = true;
    }
    return (this.on = live);
  }
}
