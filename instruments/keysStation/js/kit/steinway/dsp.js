// The grand piano. Every string is computed as the sum of its own partials: a felt hammer with the
// weight and springiness of a real one pushes them, two or three strings share a bridge (so the tone
// falls fast at first and then lingers), and the sound goes through a soundboard, past the lid to the
// microphones, and into a room. The bank's recorded grand can take the place of the hammer and strings.
import { Biquad, clamp, Comp, db, Engine, N, Reverb, rnd, Svf, TAU } from '../../dsp/common.js';
import { Sampled, Store } from '../../dsp/sampler.js';
import { MODELS, speaking, TEMPERS } from './data.js';

export const LO = 21, KEYS = 88, FREE = 90;                // from FREE up the strings have no dampers
const PI = Math.PI, lerp = (t, x) => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const [a, b] = t[i], [c, d] = t[i + 1]; return b + (d - b) * clamp((x - a) / (c - a), 0, 1); };
/** Always the same "random" number, -1 .. 1, for the small differences between keys and partials. */
const odd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };

// ---------------------------------------------------------------- the scale: what a piano maker decides for each key
export function scale(m, model) {
  const D = model.name === 'D', long = speaking(m, model);
  return {
    long, strings: m < 29 ? 1 : m < (D ? 34 : 47) ? 2 : 3,
    B: Math.exp(0.0926 * m - 13.64) + 8e-5 * Math.exp(-0.08 * (m - LO)) * (D ? 1 : 2.2),      // stiffness: partial n is sharp by sqrt(1 + B n^2)
    T: lerp([[21, 1500], [34, 1050], [44, 760], [60, 690], [84, 720], [108, 680]], m),          // tension of one string, N
    mass: lerp([[21, 9], [29, 5.8], [36, 3.8], [48, 2.9], [60, 2.4], [84, 1.9], [108, 1.5]], m) / 1000,     // of the hammer, for each string it strikes, kg
    K: Math.exp(lerp([[21, 20.2], [36, 21.2], [60, 23], [96, 26.8], [108, 27.5]], m)), p: lerp([[21, 2.2], [36, 2.3], [60, 2.45], [96, 2.7], [108, 2.75]], m),   // force = K * squeeze ^ p
    at: lerp([[21, 0.118], [60, 0.121], [76, 0.108], [96, 0.075], [108, 0.055]], m),            // where the hammer strikes, as a part of the length
  };
}
/** Cents above equal temperament that make octaves sound pure on strings this stiff, for each key. */
export function stretch(model) {
  const B = (m) => scale(m, model).B, slope = (m) => { const r = 2 + Math.tanh((66 - m) / 22), a = 4 * r * r * B(m - 6), b = r * r * B(m + 6), one = (1 + B(m + 6)) / (1 + B(m - 6)); return 100 * Math.log2(Math.sqrt((1 + a) / (1 + b) * one)); }, s = new Float64Array(KEYS);
  for (let m = 70; m < LO + KEYS; m++) s[m - LO] = s[m - 1 - LO] + slope(m - 0.5); for (let m = 68; m >= LO; m--) s[m - LO] = s[m + 1 - LO] - slope(m + 0.5); return s;
}

// ---------------------------------------------------------------- strings
/** How fast a partial of frequency f dies by itself, and how fast it gives its energy to the bridge, in nepers a second. */
const own = (f, m) => { const k = f / 1000; return (1.9 + 1.7 * k + 0.28 * k * k) * 2 ** (Math.max(0, m - 60) / 25) / 8.686; };
const gives = (m, n) => 6.8 * 2 ** ((m - 60) / (m > 60 ? 16 : 26)) * 2 ** (0.9 * odd(m, n + 40)) / 8.686;

/**
 * Poles and weights of up to three strings on one bridge. d: [[re, im]] of each string by itself, w: how hard
 * each is struck, g: what the bridge takes. Returns [[re, im, weight re, weight im]].
 */
function coupled(d, w, g) {
  const n = d.length; if (n === 1) return [[d[0][0] - g, d[0][1], w[0], 0]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], div = (a, b) => { const q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
  const rest = (s, k) => { let r = [1, 0]; d.forEach((x, j) => { if (j !== k) r = mul(r, sub(s, x)); }); return r; }, P = (s) => { const r = rest(s, -1); for (let k = 0; k < n; k++) { const q = rest(s, k); r[0] += g / n * q[0]; r[1] += g / n * q[1]; } return r; };
  const z = d.map((x, k) => [x[0] - g * (k + 0.4) / n, x[1] + 0.3 * (k - 1)]);
  for (let it = 0; it < 40; it++) { let far = 0; for (let k = 0; k < n; k++) { let q = [1, 0]; for (let j = 0; j < n; j++) if (j !== k) q = mul(q, sub(z[k], z[j])); if (Math.hypot(...q) < 1e-12) q = [1e-12, 0]; const s = div(P(z[k]), q); z[k] = sub(z[k], s); far = Math.max(far, Math.hypot(...s)); } if (far < 1e-6) break; }
  return z.map((s, k) => { let top = [0, 0], bot = [1, 0]; for (let j = 0; j < n; j++) { const q = rest(s, j); top[0] += w[j] * q[0]; top[1] += w[j] * q[1]; if (j !== k) bot = mul(bot, sub(s, z[j])); } return [...s, ...(Math.hypot(...bot) < 1e-9 ? [0, 0] : div(top, bot))]; });
}

const F64 = (n) => new Float64Array(n), CAP = 460;
/** One key: its strings as a set of ringing partials, and the hammer that meets them. */
class Strings {
  constructor(m, sr) { this.m = m; this.sr = sr; this.n = this.act = 0; this.dirty = true; this.hit = 0; this.out = F64(N); this.loud = 0; this.damp = -1; this.f1 = 440; this.long = [0, 0, 0, 0]; this.dc = 0; this.tail = F64(N); this.fade = false; }
  make() { for (const k of ['A1', 'A2', 'a1', 'a2', 'y1', 'y2', 'b0', 'b1', 'u', 'dw', 'z']) this[k] = F64(CAP); }
  /** Work out all partials for the current settings. soft: una corda, the hammer misses one string. */
  build(p, f1, soft) {
    if (!this.A1) this.make(); if (this.act) { this.ring(this.tail); for (let k = 0; k < N; k++) this.tail[k] *= 1 - k / N; this.fade = true; } const m = this.m, sr = this.sr, model = MODELS[p.model], s = this.s = scale(m, model), dt = 1 / sr, F0 = f1 / Math.sqrt(1 + s.B); this.f1 = f1; this.dirty = false; this.soft = soft;
    const prep = p.prep && (odd(m, 7) + 1) / 2 < 0.35 + 0.4 * p.prep ? 1 + Math.floor((odd(m, 8) + 1) * 1.5) : 0, pa = 0.15 + 0.12 * odd(m, 9), S = s.strings, c = S === 1 ? [0] : S === 2 ? [-0.5, 0.5] : [-0.5 + 0.2 * odd(m, 1), 0.1 + 0.25 * odd(m, 2), 0.5 + 0.2 * odd(m, 3)];
    const w = S === 1 ? [1 - 0.15 * soft] : S === 2 ? [1, 1 - 0.75 * soft] : [1, 1, 1 - soft], struck = w.reduce((a, b) => a + b, 0), cents = p.unison * (1 + 0.35 * odd(m, 4)) * (prep === 3 ? 1 + 40 * p.prep : 1); let n = 0; this.G = 0; this.heavy = S / struck;   // the same hammer on fewer strings
    for (let h = 1; h < 130; h++) {
      let f = h * F0 * Math.sqrt(1 + s.B * h * h); if (f > 12500 || f > 0.44 * sr || n + 4 > CAP) break; let extra = 0; const node = Math.sin(h * PI * pa) ** 2;
      if (prep === 1) { f *= 1 - 0.07 * p.prep * node; extra = p.prep * (3 + 9 * node); } else if (prep === 2) extra = p.prep * (8 + 26 * node); else if (prep === 3) { f *= 1 + 0.03 * p.prep * node * odd(m, h); extra = 2.5 * p.prep; }   // a bolt between strings, rubber, a loose screw
      const o = own(f, m) / p.decay + extra, g = gives(m, h) / p.decay, wide = Math.sin(h * PI * 0.007 / s.long) / (h * PI * 0.007 / s.long), phi = Math.sin(h * PI * s.at) * wide, amp = phi * 4 * F0 * dt / Math.sqrt(1 + s.B * h * h), W = TAU * f;
      const set = coupled(c.map((x) => [-o, W * (2 ** (x * cents / 1200) - 1)]), w, g), top = Math.max(...set.map((q) => Math.hypot(q[2], q[3]))); set.push([-o * 0.75 - g * clamp((m - 60) / 150, 0.06, 0.2), W * 0.00013 * odd(m, h + 90), 0.11 * struck * (S === 1 ? 1.4 : 1), 0]);   // the last one swings sideways and hardly moves the bridge
      const loud = 10 ** (0.13 * odd(m, h + 200)), bend = s.long / (s.T * h * PI) * phi / struck, dw = (0.6 + 0.4 * Math.sin(h * PI * (s.at + 0.03)) ** 2) * (1 + Math.min(2, 0.06 * h));
      for (const [re, im, x, y] of set) {
        if (Math.hypot(x, y) < 0.012 * top) continue; const r = Math.exp(re * dt), th = (W + im) * dt, C = Math.cos(th), D = Math.sin(th);
        this.A1[n] = 2 * r * C; this.A2[n] = r * r; this.b0[n] = amp * r * (x * D + y * C) * loud; this.b1[n] = -amp * r * r * y * loud; this.u[n] = bend / loud; this.dw[n] = dw; this.G += this.b0[n] * this.u[n]; this.y1[n] = this.y2[n] = 0; n++;
      }
    }
    this.n = n; this.act = 0; this.F1 = 0; this.damp = null; this.lift(0);
    const fl = f1 * (15 + 1.5 * odd(m, 5)); this.lk = [fl, fl * 2.02].map((f) => { const r = Math.exp(-26 / sr); return [2 * r * Math.cos(TAU * f / sr), r * r, 1 - r]; }); this.lg = 0.6 * clamp((58 - m) / 18, 0, 1);
  }
  /** v: hammer speed in m/s. hard: how much harder than usual the felt is. felt: a strip of cloth in between. */
  strike(v, hard, felt) {
    this.lift(0); this.act = this.n; this.hit = 1; this.t = 0; this.x = 0; this.v = v; this.was = 0; const s = this.s; this.M = s.mass * (1 + 0.25 * felt) * this.heavy; this.K = s.K * 2 ** (3.4 * hard - 6.5 * felt); this.P = s.p - 0.35 * felt; this.loss = (6e-5 + 2.4e-4 * felt) * this.sr; this.loud = 1;
  }
  /** Dampers: rate is how fast they stop the strings, per second. */
  lift(rate) { if (rate === this.damp) return; this.damp = rate; const k = rate / this.sr; for (let i = 0; i < this.n; i++) { const d = 1 - k * this.dw[i]; this.a1[i] = this.A1[i] * d; this.a2[i] = this.A2[i] * d * d; } }
  /** While the hammer touches: its position and the strings' decide the force, solved anew for every sample. */
  contact(out) {
    const { a1, a2, y1, y2, b0, b1, u, z, act } = this, dt = 1 / this.sr, push = dt * dt / this.M, G = this.G + push;
    for (let k = 0; k < N; k++) {
      let at = 0, s = 0, F = 0; const F1 = this.F1; for (let i = 0; i < act; i++) { const q = a1[i] * y1[i] - a2[i] * y2[i] + b1[i] * F1; z[i] = q; at += q * u[i]; }
      if (this.hit && (this.t += dt) > 0) {
        this.x += this.v * dt; const x0 = this.x - at; let q = x0 > 0 ? x0 : 0;
        if (q > 0) { q = Math.min(q, this.qw + 1e-5 || q); for (let it = 0; it < 6; it++) { const e = q ** (this.P - 1), Fq = this.K * (e * q + this.loss * (e * q - this.was)), f = Math.max(0, Fq), err = q - x0 + G * f, sl = 1 + (Fq > 0 ? G * this.K * this.P * e * (1 + this.loss) : 0), st = err / sl; q = Math.max(0, q - st); F = f; if (Math.abs(st) < 1e-10) break; } }
        this.qw = q; this.was = q > 0 ? q ** this.P : 0; this.v -= F * dt / this.M; this.x -= F * push; if ((x0 < -2e-4 && this.v < 0) || this.t > 0.02) { this.hit = 0; F = 0; }
      }
      for (let i = 0; i < act; i++) { const q = z[i] + b0[i] * F; y2[i] = y1[i]; y1[i] = q; s += q; } this.F1 = F; this.knock = F; out[k] = s;
    }
  }
  ring(out) {
    const { a1, a2, y1, y2, act } = this; out.fill(0); let i = 0;
    for (; i + 3 < act; i += 4) {
      const p = a1[i], q = a1[i + 1], r = a1[i + 2], s = a1[i + 3], P = a2[i], Q = a2[i + 1], R = a2[i + 2], S = a2[i + 3]; let a = y1[i], b = y1[i + 1], c = y1[i + 2], d = y1[i + 3], A = y2[i], B = y2[i + 1], C = y2[i + 2], D = y2[i + 3];
      for (let k = 0; k < N; k += 2) { A = p * a - P * A; B = q * b - Q * B; C = r * c - R * C; D = s * d - S * D; out[k] += A + B + C + D; a = p * A - P * a; b = q * B - Q * b; c = r * C - R * c; d = s * D - S * d; out[k + 1] += a + b + c + d; }
      y1[i] = a; y1[i + 1] = b; y1[i + 2] = c; y1[i + 3] = d; y2[i] = A; y2[i + 1] = B; y2[i + 2] = C; y2[i + 3] = D;
    }
    for (; i < act; i++) { const p = a1[i], P = a2[i]; let a = y1[i], A = y2[i]; for (let k = 0; k < N; k += 2) { A = p * a - P * A; out[k] += A; a = p * A - P * a; out[k + 1] += a; } y1[i] = a; y2[i] = A; }
  }
  /** Drop the partials nobody can hear any more; the order of the rest does not matter. */
  prune(low) {
    const T = [this.A1, this.A2, this.a1, this.a2, this.y1, this.y2, this.b0, this.b1, this.u, this.dw], { a1, a2, y1, y2 } = this; let top = 0;
    for (let i = this.act - 1; i >= 0; i--) { const e = (y1[i] * y1[i] + a2[i] * y2[i] * y2[i] - a1[i] * y1[i] * y2[i]) / Math.max(1e-9, a2[i] - a1[i] * a1[i] / 4), amp = Math.sqrt(Math.abs(e)); top += amp * amp; if (amp < low) { const j = --this.act; for (const t of T) { const x = t[i]; t[i] = t[j]; t[j] = x; } y1[j] = y2[j] = 0; } } this.loud = Math.sqrt(top);
  }
  render(growl) {
    const o = this.out; if (this.hit || this.F1) this.contact(o); else this.ring(o); if (this.fade) { this.fade = false; for (let k = 0; k < N; k++) o[k] += this.tail[k]; }
    // stretching pulls along the string too: sums of partials gather around its own long-wave tones
    if (growl && this.lg) { const g = growl * this.lg, L = this.long, [[p, P, u], [q, Q, w]] = this.lk; for (let k = 0; k < N; k++) { const x = o[k], s = x * x * g, d = s - this.dc; this.dc = s; const y = p * L[0] - P * L[1] + d * u, z = q * L[2] - Q * L[3] + d * w; L[1] = L[0]; L[0] = y; L[3] = L[2]; L[2] = z; o[k] = x + y + 0.6 * z; } }
    return o;
  }
}

/** Strings, boards and wires that are not struck but answer: resonators in one long row. */
class Bank {
  constructor(list, sr) { const n = this.n = list.length; for (const k of ['a1', 'a2', 'b', 'y1', 'y2', 'l', 'r', 'dw', 'A1', 'A2']) this[k] = F64(n); list.forEach(([f, rate, gain, l = 0, r = 0, dw = 1], i) => { const q = Math.exp(-rate / sr); this.A1[i] = this.a1[i] = 2 * q * Math.cos(TAU * f / sr); this.A2[i] = this.a2[i] = q * q; this.b[i] = gain * Math.sin(TAU * f / sr); this.l[i] = l; this.r[i] = r; this.dw[i] = dw; }); }
  /** Resonators i to j, driven by x, added to out. */
  run(x, out, i, j) {
    const { a1, a2, b, y1, y2 } = this; let top = 0;
    for (; i + 1 < j; i += 2) { const p = a1[i], q = a2[i], g = b[i], P = a1[i + 1], Q = a2[i + 1], G = b[i + 1]; let a = y1[i], A = y2[i], c = y1[i + 1], C = y2[i + 1]; for (let k = 0; k < N; k += 2) { const u = x[k], v = x[k + 1]; A = p * a - q * A + g * u; C = P * c - Q * C + G * u; out[k] += A + C; a = p * A - q * a + g * v; c = P * C - Q * c + G * v; out[k + 1] += a + c; } y1[i] = a; y2[i] = A; y1[i + 1] = c; y2[i + 1] = C; top = Math.max(top, Math.abs(a), Math.abs(c)); }
    for (; i < j; i++) { const p = a1[i], q = a2[i], g = b[i]; let a = y1[i], A = y2[i]; for (let k = 0; k < N; k++) { const z = p * a - q * A + g * x[k]; A = a; a = z; out[k] += z; } y1[i] = a; y2[i] = A; top = Math.max(top, Math.abs(a)); } return top;
  }
  /** All of them, each at its own place between left and right. */
  spread(x, L, R, g) { const { a1, a2, b, y1, y2, l, r, n } = this; for (let i = 0; i < n; i++) { const p = a1[i], q = a2[i], u = b[i], gl = l[i] * g, gr = r[i] * g; let a = y1[i], A = y2[i]; for (let k = 0; k < N; k++) { const z = p * a - q * A + u * x[k]; A = a; a = z; L[k] += z * gl; R[k] += z * gr; } y1[i] = Math.abs(a) < 1e-12 ? 0 : a; y2[i] = Math.abs(A) < 1e-12 ? 0 : A; } }
  still(i, j) { this.y1.fill(0, i, j); this.y2.fill(0, i, j); }
  damp(rate, sr, i, j) { const k = rate / sr; for (; i < j; i++) { const d = 1 - k * this.dw[i]; this.a1[i] = this.A1[i] * d; this.a2[i] = this.A2[i] * d * d; } }
}
/** The small sounds of the machine: keys landing, felt on wire, the pedal's wooden frame. */
class Thump {
  constructor(sr) { this.sr = sr; this.g = 0; this.f = new Svf(); }
  go(level, sec, hz, delay = 0, rise = 0.002) { this.g = level; this.e = 1; this.k = Math.exp(-1 / (sec * this.sr)); this.c = Math.tan(PI * hz / this.sr); this.t = -delay * this.sr; this.a = 0; this.up = 1 / (rise * this.sr); this.f.a = this.f.b = 0; }
  add(out) { for (let k = 0; k < N; k++) { if (++this.t < 0) continue; this.e *= this.k; if (this.a < 1) this.a = Math.min(1, this.a + this.up); this.f.next(rnd(), this.c, 0.9); out[k] += this.f.lp * this.e * this.a * this.g; } if (this.e < 2e-3) this.g = 0; }
}

// How far each recording's own pitch is from its key, in cents.
const OFF = { 26: -11, 29: -11, 34: -9, 38: -4, 44: -4, 48: -5, 53: -3, 58: -3, 60: -1, 63: -1.5, 67: -2, 72: 1, 75: 2, 81: 1, 86: 5, 91: 2, 96: 10 };
const PAIRS = ['close', 'player', 'hall'], RING = 2048, SPEED = 343;
const HALLS = [null, { size: 0.55, time: 0.55, damp: 5200, pre: 0.004, gain: 1.1 }, { size: 0.9, time: 1.15, damp: 5600, pre: 0.012, gain: 1 }, { size: 1.5, time: 2.3, damp: 5000, pre: 0.026, gain: 1 }];

export class Steinway extends Engine {
  constructor(sr) {
    super(sr); this.store = new Store(); this.keys = Array.from({ length: KEYS }, (_, i) => new Strings(LO + i, sr)); this.held = new Uint8Array(KEYS); this.kept = new Uint8Array(KEYS); this.up = new Float32Array(KEYS); this.close = new Float32Array(KEYS); this.ped = this.sos = this.una = 0; this.clock = 0;
    for (let i = 0; i < KEYS; i++) this.close[i] = lerp([[21, 11], [45, 24], [60, 38], [80, 60], [89, 75]], LO + i);
    this.rec = Array.from({ length: 48 }, () => ({ s: new Sampled(sr), on: false, k: 0, g: 1 })); this.recOut = Array.from({ length: KEYS }, () => null);
    this.sum = F64(N); this.drive = F64(N); this.tmp = F64(N); this.group = F64(N); this.wood = F64(N); this.a = new Float32Array(N); this.b = new Float32Array(N); this.noise = Array.from({ length: 24 }, () => new Thump(sr)); this.brush = new Thump(sr);
    this.ch = PAIRS.flatMap(() => [0, 1].map(() => ({ ring: new Float32Array(RING), past: new Float32Array(RING), gain: new Float32Array(KEYS), goal: new Float32Array(KEYS), gainNext: new Float32Array(KEYS), lateNext: new Int16Array(KEYS), late: new Int16Array(KEYS), lateTo: new Int16Array(KEYS), shelf: new Biquad(), tap: [] }))); this.w = 0; this.turn = this.turned = 1; this.moved = false;
    this.low = [new Biquad(), new Biquad()]; this.eq = [0, 1].map(() => [new Biquad(), new Biquad(), new Biquad().set('high', 1500, sr, 10, 0.55)]); this.room = new Reverb(sr); this.rin = new Float32Array(N); this.cp = new Comp(sr); this.din = 0; this.need = this.gate = 1; this.hold = new Float32Array(5).fill(1); this.mean = new Float32Array(5).fill(1); this.wait = [new Float32Array(4 * N), new Float32Array(4 * N)]; this.q = this.q4 = 0; this.X = new Float32Array(N); this.Y = new Float32Array(N); this.fresh = true; this.answer = new Float32Array(KEYS);
  }
  needs(p) { return p.sel ? ['0:0'] : []; }
  control(k, v) { if (k === 'sustain') this.sustain(v); else super.control(k, v); }
  other(k, v) { if (k === 'soft') this.una = v; else if (k === 'sos') { if (v > 0.5 && this.sos <= 0.5) for (let i = 0; i < KEYS; i++) this.kept[i] = this.up[i] > 0.5 ? 1 : 0; else if (v <= 0.5) this.kept.fill(0); this.sos = v; } }
  sustain(v) {
    const p = this.p, was = this.ped; this.ped = v; if (v > 0.45 && was <= 0.45) { this.tap(1.1 * p.damper, 0.06, 260); this.brush.go(3.5 * p.damper, 0.16, 1500, 0, 0.03); } else if (v <= 0.45 && was > 0.45) { this.tap(1.3 * p.damper, 0.045, 340); this.tap(0.35 * p.damper, 0.05, 1500); }
  }
  changed(path) {
    const p = this.p, all = path === null; if (all || /^(model|a4|stretch|temper|root|unison|decay|prep)$/.test(path)) this.tune(); if (all || /^(close|player|hall)\.|^(lid|model|width)$/.test(path)) this.place();
    if (all || path === 'room') { this.hall = HALLS[p.room]; } for (const c of [0, 1]) { this.low[c].set('hp', 38, this.sr, 0, 0.7); this.eq[c][0].set('low', 260, this.sr, -3.5 * p.tone); this.eq[c][1].set('high', 2600, this.sr, 5.5 * p.tone + 2.5 * p.voice); }
  }
  /** The pitch of every key, and the strings that answer without being struck. */
  tune() {
    const p = this.p, sr = this.sr, model = MODELS[p.model]; if (this.stretched !== p.model) { this.stretched = p.model; this.wide = stretch(model); } const t = TEMPERS[p.temper][1], cents = (pc) => t[(pc - p.root + 12) % 12] - t[(9 - p.root + 12) % 12];
    this.f = Float64Array.from({ length: KEYS }, (_, i) => p.a4 * 2 ** ((LO + i - 69) / 12 + (this.wide[i] * p.stretch + cents((LO + i) % 12)) / 1200)); for (const k of this.keys) k.dirty = true;
    const list = []; this.from = new Int16Array(KEYS + 1);
    for (let i = 0; i < KEYS; i++) { const m = LO + i, s = scale(m, model), F0 = this.f[i] / Math.sqrt(1 + s.B); for (let h = 1; h <= 16; h++) { const f = h * F0 * Math.sqrt(1 + s.B * h * h); if (f > 2300 && h > 2) break; const g = gives(m, h) / p.decay; list.push([f, own(f, m) / p.decay + 0.3 * g, (m < FREE ? 2.2 : 1.1) * gives(Math.min(m, 60), h) / sr * Math.sign(odd(m, h + 300)), 0, 0, 1 + 0.05 * h]); } this.from[i + 1] = list.length; }
    this.open = new Bank(list, sr); this.damped = new Float32Array(KEYS).fill(-1); this.quiet = new Float32Array(KEYS);
    // the short ends of the treble wires beyond the bridge, tuned near the octave, twelfth or double octave
    const dup = []; for (let m = 58; m <= 104; m++) { const f = this.f[m - LO] * [4, 3, 2][m < 68 ? 0 : m < 82 ? 1 : 2] * (1 + 0.006 * odd(m, 60)); if (f < 9000) dup.push([f, 5 + 3 * odd(m, 61), 4.5 / sr, 0.6 - 0.4 * odd(m, 62), 0.6 + 0.4 * odd(m, 62)]); } this.dup = new Bank(dup, sr);
    // the soundboard's own low tones: crowded, broad, each leaning to one side
    const board = [], small = p.model ? 1.17 : 1; let f = 48 * small; for (let i = 0; i < 44; i++) { const rate = PI * f * (0.022 + 0.008 * odd(i, 70)); board.push([f, rate, 1.8 * rate / sr * Math.sign(odd(i, 73)) * (1 + 0.4 * odd(i, 74)), 0.7 + 0.3 * odd(i, 71), 0.7 + 0.3 * odd(i, 72)]); f += (17 + 5 * odd(i, 75)) * small * (1 + i / 24); } this.board = new Bank(board, sr);
  }
  /** Where the microphones are decides how loud, how late and how bright each key reaches them. */
  place() {
    const p = this.p, model = MODELS[p.model], L = model.long, sr = this.sr, lid = [0, 0.45, 1][p.lid];
    PAIRS.forEach((id, n) => {
      const q = p[id], inside = id === 'close', y = [0.28, 0.75, 0.6][n], half = [0.36, 0.17, 0.32][n] * Math.min(1.3, 0.3 + 0.7 * p.width), away = Math.hypot(q.x, q.z + L / 2) || 1, rx = inside ? 1 : (q.z + L / 2) / away, rz = inside ? 0 : -q.x / away; let first = 1e9;
      const at = [-1, 1].map((s) => [q.x + s * half * rx, q.z + s * half * rz]), far = at.map(([x, z]) => Array.from({ length: KEYS }, (_, i) => { const t = i / 87, bx = -0.4 + 0.98 * t ** 0.9, bz = -0.3 - (L - 0.75) * (1 - t) ** 1.35, d = Math.hypot(x - bx, z - bz, y); first = Math.min(first, d); return d; }));
      let pow = 0; for (const d of far) for (const x of d) pow += 1 / (x + 0.25) ** 2; const norm = Math.sqrt(KEYS / pow), side = clamp(q.x / 1.4, -1, 1);
      // an open lid throws the highs to the right; closed, it keeps most of them inside
      const treble = inside ? [-2.5, 0.5, 1][p.lid] : [-11, -4.5, 0][p.lid] - (id === 'hall' ? 4 * (1 - side) * lid : 1.5) - 1.2 * Math.max(0, away - 2);
      [0, 1].forEach((s) => {
        const c = this.ch[2 * n + s]; c.shelf.set('high', inside ? 3200 : 2200, sr, treble, 0.6); for (let i = 0; i < KEYS; i++) { c.gainNext[i] = q.on * norm / (far[s][i] + 0.25); c.lateNext[i] = Math.min(RING - 200, (far[s][i] - first) / SPEED * sr); }
        const e = [[0.35 + 0.25 * lid + 0.03 * s, inside ? 0.18 : 0.24], [0.62 + 0.1 * s, 0.14], [1.05 - 0.13 * s, -0.12], [1.55 + 0.21 * s, 0.1], [2.3 - 0.3 * s, -0.09], [3.4 + 0.37 * s, 0.07]]; c.tap = e.map(([m, g], j) => [Math.round(m * (inside ? 0.8 : 1.15) / SPEED * sr), g * (j ? 1.25 - 0.4 * lid : 1)]);
      });
    });
    if (this.fresh) { this.fresh = false; for (const c of this.ch) { c.gain.set(c.gainNext); c.late.set(c.lateNext); } } else if (this.turn === 1) this.aim(); else this.moved = true;
  }

  // ---------------------------------------------------------------- keys
  tap(level, sec, hz, delay = 0) { if (level <= 0) return; let b = this.noise[0]; for (const x of this.noise) if (x.g < b.g) b = x; b.go(level, sec, hz, delay); }
  on(n, v) {
    const i = n - LO, p = this.p; if (i < 0 || i >= KEYS) return; this.held[i] = 1; this.up[i] = 1; const soft = Math.max(this.una, p.soft), u = clamp(v, 0, 1) ** (2 ** (0.8 * p.touch)), speed = (0.22 + 0.2 * i / 87 + 5.6 * u * u) * Math.min(1, u / 0.06) * (1 - 0.12 * soft) * (1 - 0.3 * p.felt), K = this.keys[i], sel = this.store.waves['0:0'] ? p.sel : 0;   // without the recordings the model plays
    if (sel !== 1) { if (K.dirty || Math.abs(K.soft - soft) > 0.08) K.build(p, this.f[i], soft); K.strike(speed, p.voice - 0.4 * soft, p.felt); K.age = sel ? 0 : 9; } if (sel) this.record(i, u, soft);
    this.tap((0.03 + 3 * u ** 1.5) * (1 + i / 87) * p.action, 0.028, 210 + 160 * i / 87, 0.0005); this.tap((0.006 + 0.5 * u ** 1.5) * p.action, 0.012, 1900, 0);
  }
  off(n) { const i = n - LO; if (i < 0 || i >= KEYS || !this.held[i]) return; this.held[i] = 0; const p = this.p; this.tap(0.14 * p.action, 0.02, 420, 0.01); if (n < FREE && this.ped < 0.5 && !this.kept[i]) this.tap(0.13 * p.damper * (1.3 - i / 88), 0.05, 900, 0.012); }
  release() { this.held.fill(0); this.kept.fill(0); this.ped = this.sos = 0; }
  busy() { return this.keys.some((k) => k.act > 0) || this.rec.some((r) => r.on); }
  record(i, u, soft) {
    const p = this.p; let r = this.rec[0]; for (const x of this.rec) { if (x.on && x.k === i) x.cut = 180; if (!x.on) { if (r.on) r = x; } else if (r.on && x.t > r.t) r = x; } const m = LO + i, s = r.s; if (!s.start(this.store, '0:0', m, 1, 0)) return; r.on = true; r.k = i; r.t = 0; r.g = 1; r.cut = 0; r.u = u;
    const speed = 0.22 + 5.6 * u * u, z = s.z[0].z; r.note = 69 + 12 * Math.log2(this.f[i] / 440) - (OFF[z.root] || 0) / 100; const f0 = this.f[i], hz = Math.max(f0 * 1.6, 900 * speed ** 1.25 * 2 ** ((m - 60) / 40)) * 2 ** (1.4 * p.voice - 0.7 * soft - 2.2 * p.felt), gain = 6.9 * speed ** 1.2 * db(z.att - 6.5) * (1 - 0.2 * soft) * (1 - 0.35 * p.felt);
    for (const q of s.z) { q.gl = q.gr = gain / 32768 * 1.4; q.fc = 1200 * Math.log2(Math.min(20000, hz) / 8.176); q.z = { ...q.z, mf: 0 }; q.f ||= new Svf(); q.fr = 1.5; }
  }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    const p = this.p, sr = this.sr, dt = N / sr, sum = this.sum, wood = this.wood, X = this.X, Y = this.Y, B = this.open; this.clock++; sum.fill(0); wood.fill(0); X.fill(0); Y.fill(0); const lift = clamp((this.ped - 0.3) / 0.4, 0, 1), fall = dt / 0.022; let modes = 0; for (const k of this.keys) modes += k.act; const low = 2e-3 * (1 + (modes / 1000) ** 3);
    // dampers: each follows its key, the pedals and gravity
    for (let i = 0; i < KEYS; i++) {
      const goal = LO + i >= FREE || this.held[i] || this.kept[i] ? 1 : clamp(lift + 0.08 * odd(i, 11) * (lift > 0 && lift < 1 ? 1 : 0), 0, 1), u = this.up[i]; if (u !== goal) this.up[i] = goal > u ? Math.min(goal, u + 4 * fall) : Math.max(goal, u - fall);
      const rate = Math.round(this.close[i] * (1 - this.up[i]) ** 2 * 8) / 8, K = this.keys[i]; if (K.act) K.lift(rate); if (this.damped[i] !== rate) { this.damped[i] = rate; B.damp(rate, sr, this.from[i], this.from[i + 1]); }
    }
    for (const n of this.noise) if (n.g) n.add(wood);
    for (let i = 0; i < KEYS; i++) { this.recOut[i] = null; const K = this.keys[i]; if (!K.act) continue; const o = K.render(p.growl); if (p.sel === 2) { K.age += dt; const g = 1 - p.mix * Math.exp(-((K.age / 0.7) ** 2)); for (let k = 0; k < N; k++) o[k] *= g; } if (((this.clock + i) & 31) === 0) K.prune(low); for (let k = 0; k < N; k++) sum[k] += o[k]; this.recOut[i] = o; }
    if (p.sel) this.replay(sum, dt);
    // strings with their dampers up answer everything but themselves
    if (this.brush.g) this.brush.add(sum); const D = this.drive, T = this.tmp, Z = this.group, g = p.res; let loudest = this.din * 0.998; for (let k = 0; k < N; k++) loudest = Math.max(loudest, Math.abs(sum[k]));
    this.din = loudest; for (let i = 0; i < KEYS; i++) {
      const o = this.recOut[i], free = this.up[i] > 0.02 && g > 0; if (o && this.keys[i].loud > 0.08 * loudest) { this.send(i, o); if (this.quiet[i]) { B.still(this.from[i], this.from[i + 1]); this.quiet[i] = 0; } this.answer[i] = 0; if (i % 11 === 10) { this.send(i - 5, Z); Z.fill(0); } continue; } let play = !!o; T.fill(0); if (o) T.set(o);   // a string that rings loudly itself hides its answer
      if ((free && loudest > 1e-3) || this.quiet[i] > 1e-4) { if (o) for (let k = 0; k < N; k++) D[k] = (sum[k] - o[k]) * g; else for (let k = 0; k < N; k++) D[k] = sum[k] * g; if (!free) D.fill(0); this.quiet[i] = B.run(D, T, this.from[i], this.from[i + 1]); play = true; }
      this.answer[i] = this.quiet[i]; if (o) this.send(i, T); else if (play) for (let k = 0; k < N; k++) Z[k] += T[k]; if (i % 11 === 10) { this.send(i - 5, Z); Z.fill(0); }   // strings that only answer reach the microphones in groups
    }
    for (let k = 0; k < N; k++) wood[k] = wood[k] * 14 + sum[k] * p.body; this.board.spread(wood, X, Y, 1); if (p.duplex) this.dup.spread(sum, X, Y, 0.55 * p.duplex); this.listen(X, Y);
    this.finish(X, Y, L, R);
  }
  /** The recorded grand: its loops are given the fall, the darkening and the dampers of real strings. */
  replay(sum, dt) {
    const p = this.p, a = this.a, b = this.b; for (const r of this.rec) {
      if (!r.on) continue; a.fill(0); b.fill(0); const m = LO + r.k; if (!r.s.render(a, b, r.note, 0)) { r.on = false; continue; } r.t += dt; const g0 = r.g, rate = (0.12 + 0.25 * Math.exp(-r.t / 1.2)) * 2 ** (Math.max(0, m - 55) / 16) / p.decay + this.close[r.k] * (1 - this.up[r.k]) ** 2 + r.cut; r.g *= Math.exp(-rate * dt); for (const q of r.s.z) q.fc = Math.max(q.fc - dt * (p.felt ? 500 : 260), 3600 + 0.6 * 100 * (m - 21));
      let g1 = r.g; if (p.sel === 2) { g1 *= p.mix * Math.exp(-((r.t / 0.7) ** 2)); } const h0 = r.t <= dt * 1.5 ? g1 : r.h; r.h = g1; let o = this.recOut[r.k]; if (!o) { o = this.keys[r.k].out; o.fill(0); this.recOut[r.k] = o; } for (let k = 0; k < N; k++) { const x = a[k] * (h0 + (g1 - h0) * k / N); o[k] += x; sum[k] += x; } this.keys[r.k].loud = 8 * r.g * r.u; if (r.g < 2e-5 || (p.sel === 2 && g1 < 1e-5)) r.on = false;
    }
  }
  /** One key's sound on its way to every microphone in use. */
  send(i, x) {
    const w = this.w, t0 = this.turn, t1 = this.turned; for (const c of this.ch) {
      const g = c.gain[i], h = c.goal[i], r = c.ring, o = w + c.late[i]; if (g < 1e-4 && h < 1e-4) continue; if (t0 === 1) { for (let k = 0; k < N; k++) r[(o + k) & (RING - 1)] += x[k] * g; continue; }
      const q = w + c.lateTo[i]; for (let k = 0; k < N; k++) { const t = t0 + (t1 - t0) * k / N; r[(o + k) & (RING - 1)] += x[k] * g * (1 - t); r[(q + k) & (RING - 1)] += x[k] * h * t; }
    }
  }
  /** Moved microphones: the old places fade into the new ones, then into newer ones if there are any. */
  walk() { if (this.turned < 1) { this.turn = this.turned; this.turned = Math.min(1, this.turned + N / this.sr / 0.03); return; } for (const c of this.ch) { c.gain.set(c.goal); c.late.set(c.lateTo); } this.turn = 1; if (this.moved) this.aim(); }
  aim() { this.moved = false; for (const c of this.ch) { c.goal.set(c.gainNext); c.lateTo.set(c.lateNext); } this.turn = 0; this.turned = N / this.sr / 0.03; }
  /** What the microphones hear: the strings' sound, and again from the lid, the rim and the floor. */
  listen(X, Y) {
    const w = this.w; if (this.turn < 1) this.walk(); this.ch.forEach((c, n) => { const out = n & 1 ? Y : X, r = c.ring, past = c.past, sh = c.shelf, taps = c.tap; for (let k = 0; k < N; k++) { const j = (w + k) & (RING - 1), x = r[j]; r[j] = 0; past[j] = x; let y = x; for (let t = 0; t < taps.length; t++) y += taps[t][1] * past[(j - taps[t][0]) & (RING - 1)]; out[k] += sh.next(y); } }); this.w = (w + N) & (RING - 1);
  }
  finish(X, Y, L, R) {
    const p = this.p, sr = this.sr, eq = this.eq, g0 = this.vol ??= 0, g1 = this.vol = this.vol + (p.vol * p.vol * 0.0095 * (0.25 + 0.75 * this.expr) - this.vol) * (g0 ? 0.03 : 1); this.low[0].run(X); this.low[1].run(Y); eq[0][2].run(X); eq[1][2].run(Y); if (p.tone || p.voice) for (const j of [0, 1]) { eq[0][j].run(X); eq[1][j].run(Y); }
    for (let k = 0; k < N; k++) { const g = g0 + (g1 - g0) * k / N, m = (X[k] + Y[k]) / 2, s = (X[k] - Y[k]) / 2 * p.width; X[k] = (m + s) * g; Y[k] = (m - s) * g; } if (p.comp) this.cp.run(X, Y, p.comp);
    if (this.hall && p.wet) { const w = p.wet * p.wet * 1.4 + 0.1 * p.wet, h = this.hall; for (let k = 0; k < N; k++) { this.rin[k] = (X[k] + Y[k]) * 0.5; L[k] = X[k] * (1 - 0.35 * p.wet); R[k] = Y[k] * (1 - 0.35 * p.wet); } this.room.run(this.rin, L, R, { ...h, gain: h.gain * w }); } else { L.set(X); R.set(Y); }
    // a limiter that sees peaks coming: the sound waits four blocks while the volume makes room for it
    const t = p.trim ?? 1, H = this.hold, q = this.q; let top = 0; for (let k = 0; k < N; k++) top = Math.max(top, Math.abs(L[k]), Math.abs(R[k])); this.need = Math.min(0.92 / Math.max(0.92, top * t), this.need + (1 - this.need) * N / sr / 0.25);
    H[q] = this.need; let least = 1; for (let k = 0; k < 5; k++) least = Math.min(least, H[k]); this.mean[q] = least; let goal = 0; for (let k = 0; k < 5; k++) goal += this.mean[k] / 5; const e0 = this.gate, D = this.wait, o = this.q4 * N;
    for (let k = 0; k < N; k++) { const e = (e0 + (goal - e0) * (k + 1) / N) * t, a = L[k], b = R[k]; L[k] = D[0][o + k] * e; R[k] = D[1][o + k] * e; D[0][o + k] = a; D[1][o + k] = b; } this.gate = goal; this.q = (q + 1) % 5; this.q4 = (this.q4 + 1) % 4;
  }
  status() {
    const ring = [], up = []; for (let i = 0; i < KEYS; i++) { const K = this.keys[i], v = Math.max(K.act || this.recOut[i] ? K.loud : 0, this.answer[i]); ring.push(v > 0.004 ? Math.round(100 * clamp((Math.log10(v) + 2.4) / 4, 0, 1)) / 100 : 0); up.push(Math.round(this.up[i] * 10) / 10); }
    return { ring, up, down: [...this.held].flatMap((h, i) => (h ? [LO + i] : [])), ped: [Math.max(this.una, this.p.soft || 0), this.sos, this.ped] };
  }
}
