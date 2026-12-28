// The Prophet-6: six voices, each with two oscillators that turn from triangle to saw to pulse, a sub-octave,
// a high-pass and a four-pole low-pass filter, two envelopes and Poly Mod; then distortion, two effects in a
// row, an arpeggiator and a step sequencer. Oscillators, modulation, filters and distortion run at twice the
// sample rate, one sample at a time, because Oscillator 2 may modulate at audio rate.
import { clamp, Delay, Engine, mtof, N, reach, rnd, sat, sine, TAU } from '../../dsp/common.js';
import { AT_CURVES, attackTime, CUT0, decayTime, glideTime, lfoBeats, lfoHz, place, PRIOS, TIMES, tuned, VALUES, VEL_CURVES } from './data.js';

const M = 2 * N, VOICES = 6, RC = 0.01;
const POW = Float64Array.from({ length: 96 }, (_, i) => 2 ** (i - 64));
/** 2^x, to about seven digits. */
const exp2 = (x) => { const i = Math.floor(x), f = x - i; return POW[i + 64] * (1 + f * (0.6931469 + f * (0.2402286 + f * (0.0554877 + f * (0.0096836 + f * 0.0014531))))); };
/** tan for the filters, good up to 0.3 of the inner sample rate. */
const tan = (w) => { const q = w * w; return w * (15 - q) / (15 - 6 * q); };
/** tanh(x) / x, near enough. */
const soft = (x) => { x *= x; return x < 9 ? (27 + x) / (27 + 9 * x) : 1 / Math.sqrt(x); };
/** The area under sat(): averaging the curve between two samples keeps the distortion from aliasing. */
const area = (x) => { const q = x * x; return q < 9 ? q / 18 + 4 / 3 * Math.log(q + 3) : Math.abs(x) + 0.5 - 3 + 4 / 3 * Math.log(12); };
const signed = (x, k) => Math.sign(x) * Math.abs(x) ** k;

// ---------------------------------------------------------------- edges without aliasing
// A jump or a corner is replaced by its smooth version (a cubic spline, integrated once or twice), spread
// over the four samples around the exact moment. q holds the next four samples of an oscillator, i the
// current one; d: how long ago it happened, 0 to 1 samples.
function jump(q, i, h, d) {
  const e = 1 - d, d2 = d * d, e2 = e * e; q[i] += h * d2 * d2 / 24; q[(i + 3) & 3] -= h * e2 * e2 / 24;
  q[(i + 1) & 3] += h * (0.5 - e * (2 / 3 - e2 * (1 / 3 - e / 8))); q[(i + 2) & 3] -= h * (0.5 - d * (2 / 3 - d2 * (1 / 3 - d / 8)));
}
function corner(q, i, h, d) {
  const e = 1 - d, d2 = d * d, e2 = e * e; q[i] += h * d2 * d2 * d / 120; q[(i + 3) & 3] += h * e2 * e2 * e / 120;
  q[(i + 1) & 3] += h * (28 / 120 - e / 2 + e2 / 3 - e2 * e2 * (1 / 12 - e / 40)); q[(i + 2) & 3] += h * (28 / 120 - d / 2 + d2 / 3 - d2 * d2 * (1 / 12 - d / 40));
}
const edge = (w) => (w < 0.004 ? 0.004 : w > 0.996 ? 0.996 : w);
const tri = (p) => (p < 0.5 ? 4 * p - 1 : 3 - 4 * p);
/** The phase of one oscillator, and whether it is still below the pulse width (hi). */
class Vco {
  constructor() { this.q = new Float64Array(4); this.p = 0; this.w = 0.5; this.hi = 1; }
  /** The rare sample in which the wave starts over: by itself, or because Oscillator 2 did, s samples ago (or -1). */
  turn(i, d, w1, saw, ta, pul, s) {
    const q = this.q, w0 = this.w; let p = this.p, t = 0, end = s >= 0 ? 1 - s : 2;
    for (let k = 0; k < 4; k++) {
      const wrap = t + (1 - p) / d, stop = Math.min(1, wrap, end), pe = p + d * (stop - t), a = w0 + (w1 - w0) * t - p, b = w0 + (w1 - w0) * stop - pe;
      if (this.hi ? b <= 0 : b > 0) { jump(q, i, this.hi ? -2 * pul : 2 * pul, 1 - (t + (stop - t) * clamp(a / (a - b || 1), 0, 1))); this.hi ^= 1; } if (ta && p < 0.5 && pe >= 0.5) corner(q, i, -8 * d * ta, clamp(1 - t - (0.5 - p) / d, 0, 1));
      if (wrap > 1 && end > 1) { p = pe; break; }
      const z = Math.min(1, pe); jump(q, i, -2 * saw * z - ta * (1 + tri(z)), 1 - stop); if (ta && z >= 0.5) corner(q, i, 8 * d * ta, 1 - stop); if (!this.hi) { jump(q, i, 2 * pul, 1 - stop); this.hi = 1; } if (end <= wrap) end = 2; p = 0; t = stop;
    }
    this.p = p; this.w = w1;
  }
}

/** Attack, decay, sustain, release with the bends of a charging capacitor. */
class Adsr {
  constructor(sr) { this.sr = sr; this.v = 0; this.stage = 0; this.set(0.001, 0.1, 1, 0.1); }
  set(a, d, s, r) { const k = (sec, b) => 1 - Math.exp(-Math.log((1 + b) / b) / (sec * this.sr)); this.ka = k(a, 0.3); this.kd = k(d, RC); this.kr = k(r, RC); this.s = s; }
  on() { this.stage = 1; }
  off() { if (this.stage) this.stage = 4; }
  next() {
    switch (this.stage) {
      case 0: return 0;
      case 1: this.v += (1.3 - this.v) * this.ka; if (this.v >= 1) { this.v = 1; this.stage = 2; } return this.v;
      case 2: this.v += (this.s - RC * (1 - this.s) - 1e-4 - this.v) * this.kd; if (this.v <= this.s) { this.v = this.s; this.stage = 3; } return this.v;
      case 3: this.v += (this.s - this.v) * 0.002; return this.v;
      default: this.v -= (RC + this.v) * this.kr; if (this.v <= 0) { this.v = 0; this.stage = 0; } return this.v;
    }
  }
}

let seed = 1978; const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) { seed = (seed * 16807) % 2147483647; s += seed / 2147483647; } return (s - 3) * 1.414; };
class Voice {
  constructor(sr, i) {
    this.a = new Vco(); this.b = new Vco(); this.fe = new Adsr(sr); this.ae = new Adsr(sr); this.s = new Float64Array(7); this.t = new Float64Array(5).fill(1); this.sq = new Float64Array(4); this.sp = 0; this.nz = 12345 + 7919 * i; this.n = -1; this.gate = false; this.vel = 0.8; this.age = 0; this.pitch = this.goal = 60; this.rate = 0; this.m = 0; this.amp = 0; this.fv = 0; this.fresh = true; this.pan = (i & 1 ? 1 : -1) * ((i >> 1) + 1) / 3;
    this.odd = Object.fromEntries(['a', 'b', 'cut', 'fA', 'fD', 'fR', 'vA', 'vD', 'vR', 'gain'].map((k) => [k, gauss()])); this.da = this.db = this.df = 0;   // how this voice differs from its neighbors
  }
}

// ---------------------------------------------------------------- the two effects
/** One effect at a time in each slot: writes the wet sound of L, R to WL, WR. */
class Effect {
  constructor(sr) {
    this.sr = sr; this.l = new Delay(sr * 1.05); this.r = new Delay(sr * 1.05); this.ph = rnd(); this.t = 0; this.z = new Float64Array(24); this.fl = this.fr = 0; this.type = 0; this.wait = 0; this.car = 440;
    this.len = [1117, 1277, 1493, 1621, 1847, 2053, 2297, 2539].map((n) => n * sr / 44100); this.d = this.len.map((n) => new Delay(n * 1.7 + 64)); this.f = new Float64Array(8); this.h = new Float64Array(8); this.v = new Float64Array(8); this.g = new Float64Array(8); this.ap = [142, 107, 379, 277].map((n) => ({ d: new Delay(n * 1.2 * sr / 44100 + 8), n: n * sr / 44100 }));
    this.coil = [0, 1].map(() => ({ d: new Delay(sr * 0.08), z: new Float64Array(96), i: 0, y: 0, lp: 0, hp: 0 }));
  }
  clear() { for (const d of [this.l, this.r, ...this.d, ...this.ap.map((a) => a.d), ...this.coil.map((c) => c.d)]) d.b.fill(0); for (const a of [this.z, this.f, this.h, this.v, ...this.coil.map((c) => c.z)]) a.fill(0); for (const c of this.coil) c.y = c.lp = c.hp = 0; this.fl = this.fr = this.t = 0; this.wait = 0.016 * this.sr; }
  run(type, L, R, WL, WR, one, two, beats, bpm, low) {
    const k1 = one / 255, k2 = two / 127, sr = this.sr; if (type < 3) this.echo(type === 1, L, R, WL, WR, beats ? beats * 60 / bpm : 0.012 * (1 / 0.012) ** k1, k2 * 0.98); else if (type === 3) this.chorus(L, R, WL, WR, 0.08 * 100 ** k1, k2);
    else if (type < 7) this.phaser(L, R, WL, WR, 0.03 * 250 ** k1, k2, type === 4 ? 0.82 : type === 5 ? 0.4 : 0); else if (type === 7) this.ring(L, R, WL, WR, two > 63 ? mtof(low) * 2 ** (Math.round((k1 * 4 - 1) * 12) / 12) : 1.5 * 3000 ** k1); else if (type < 10) this.flanger(L, R, WL, WR, 0.02 * 300 ** k1, k2, type === 8 ? 0.75 : 0);
    else if (type < 13) this.room(L, R, WL, WR, [[1.6, 0.6, 9, 6500, 0.022], [0.75, 0.25, 3, 5200, 0.006], [1, 0.4, 5, 9000, 0.001]][type - 10], k1, k2); else this.spring(L, R, WL, WR, 0.5 + 3.5 * k1, 900 * 5 ** k2);
  }
  echo(old, L, R, WL, WR, time, feed) {
    while (time > 1) time /= 2; const goal = time * this.sr, z = this.z, c = 1 - Math.exp(-TAU * (old ? clamp(1500 / time, 1800, 7000) : 17000) / this.sr); if (!this.t) this.t = goal;
    for (let i = 0; i < N; i++) { this.t += (goal - this.t) * (old ? 0.0002 : 0.0006); const a = this.l.at(this.t), b = this.r.at(this.t); z[0] += (a - z[0]) * c; z[1] += (b - z[1]) * c; z[2] += (z[0] - z[2]) * c; z[3] += (z[1] - z[3]) * c; z[4] += (z[2] - z[4]) * 0.004; z[5] += (z[3] - z[5]) * 0.004; const x = (old ? z[2] : z[0]) - z[4], y = (old ? z[3] : z[1]) - z[5]; this.l.push(old ? sat((L[i] + x * feed) * 1.1) / 1.1 : clamp(L[i] + x * feed, -2, 2)); this.r.push(old ? sat((R[i] + y * feed) * 1.1) / 1.1 : clamp(R[i] + y * feed, -2, 2)); WL[i] = x; WR[i] = y; }
  }
  chorus(L, R, WL, WR, rate, depth) {
    const sr = this.sr, z = this.z, c = 1 - Math.exp(-TAU * 9000 / sr), mid = 0.0075 * sr, dev = 0.0045 * sr * depth / (1 + rate * 0.35);
    for (let i = 0; i < N; i++) { this.ph += rate / sr; if (this.ph >= 1) this.ph--; this.l.push(L[i]); this.r.push(R[i]); const p = this.ph; z[0] += (0.7 * (this.l.at(mid + dev * sine(p)) + this.r.at(mid + dev * sine(p + 0.33))) - z[0]) * c; z[1] += (0.7 * (this.r.at(mid + dev * sine(p + 0.5)) + this.l.at(mid + dev * sine(p + 0.83))) - z[1]) * c; WL[i] = z[0]; WR[i] = z[1]; }
  }
  phaser(L, R, WL, WR, rate, depth, feed) {
    const z = this.z; this.ph = (this.ph + rate * N / this.sr) % 1; const at = (p) => { const w = tan(Math.PI * Math.min(0.24, 700 * 2 ** (2.4 * depth * sine(p)) / this.sr)); return (w - 1) / (w + 1); }, a0 = this.pa ?? at(this.ph), b0 = this.pb ?? at(this.ph + 0.25), a1 = this.pa = at(this.ph), b1 = this.pb = at(this.ph + 0.25);
    for (let i = 0; i < N; i++) { const k = (i + 1) / N, a = a0 + (a1 - a0) * k, b = b0 + (b1 - b0) * k; let x = L[i] - sat(this.fl) * feed, y = R[i] - sat(this.fr) * feed; for (let s = 0; s < 12; s += 2) { const u = a * x + z[s]; z[s] = x - a * u; x = u; const v = b * y + z[s + 1]; z[s + 1] = y - b * v; y = v; } this.fl = x; this.fr = y; WL[i] = (L[i] + x) * 0.6; WR[i] = (R[i] + y) * 0.6; }
  }
  ring(L, R, WL, WR, f) { for (let i = 0; i < N; i++) { this.car += (f - this.car) * 0.002; this.ph += this.car / this.sr; if (this.ph >= 1) this.ph -= Math.floor(this.ph); const c = 1.3 * sine(this.ph); WL[i] = L[i] * c; WR[i] = R[i] * c; } }
  /** One copy stands still, the other passes it, so the comb goes through zero. */
  flanger(L, R, WL, WR, rate, depth, feed) { const sr = this.sr, still = 0.0035 * sr, dev = 0.0034 * sr * depth; for (let i = 0; i < N; i++) { this.ph += rate / sr; if (this.ph >= 1) this.ph--; this.l.push(L[i] + sat(this.fl) * feed); this.r.push(R[i] + sat(this.fr) * feed); const a = this.fl = this.l.at(still + dev * sine(this.ph)), b = this.fr = this.r.at(still + dev * sine(this.ph + 0.08)); WL[i] = 0.6 * (this.l.at(still) + a); WR[i] = 0.6 * (this.r.at(still) + b); } }
  room(L, R, WL, WR, [size, least, most, damp, pre], k1, early) {
    const sr = this.sr, { f, h, v, g, len, d } = this, c = 1 - Math.exp(-TAU * damp / sr), lo = 1 - Math.exp(-TAU * 90 / sr), time = least * (most / least) ** k1, pd = pre * sr, e = 0.75 * early; this.ph = (this.ph + 0.3 * N / sr) % 1; for (let k = 0; k < 8; k++) g[k] = 10 ** (-3 * len[k] * size / sr / time);
    for (let i = 0; i < N; i++) {
      this.l.push(L[i]); this.r.push(R[i]); let x = 0.5 * (this.l.at(pd) + this.r.at(pd)); for (const a of this.ap) { const z = a.d.at(a.n), y = z - 0.6 * x; a.d.push(x + 0.6 * y); x = y; }
      let sum = 0; for (let k = 0; k < 8; k++) { const y = d[k].at(len[k] * size + (k & 1 ? 5 * sine(this.ph + k / 8) : 0)); f[k] += (y - f[k]) * c; h[k] += (f[k] - h[k]) * lo; v[k] = (f[k] - h[k]) * g[k]; sum += v[k]; } sum *= 0.25; for (let k = 0; k < 8; k++) d[k].push(x * (k & 1 ? -0.35 : 0.35) + v[(k + 1) & 7] - sum);
      const q = size * 0.011 * sr; WL[i] = 0.8 * (v[0] + v[2] + v[4] - v[6]) + e * (this.l.at(q) + 0.8 * this.r.at(q * 1.73) + 0.6 * this.l.at(q * 2.91) - 0.5 * this.r.at(q * 4.37)); WR[i] = 0.8 * (v[1] + v[3] - v[5] + v[7]) + e * (this.r.at(q * 1.17) + 0.8 * this.l.at(q * 2.03) - 0.6 * this.r.at(q * 3.31) + 0.5 * this.l.at(q * 4.83));
    }
  }
  /** Two coils: a loop that delays the low notes of every echo more than the high ones, hence the chirp. */
  spring(L, R, WL, WR, time, tone) {
    const c = 1 - Math.exp(-TAU * tone / this.sr);
    for (let s = 0; s < 2; s++) { const q = this.coil[s], z = q.z, n = (s ? 0.041 : 0.034) * this.sr, g = 10 ** (-3 * (n + 160) / this.sr / time), W = s ? WR : WL; for (let i = 0; i < N; i++) { q.i = q.i > 1 ? 0 : q.i + 1; let x = 0.35 * (L[i] + R[i]) - q.d.at(n) * g; for (let k = q.i; k < 96; k += 3) { const u = 0.62 * x + z[k]; z[k] = x - 0.62 * u; x = u; } q.lp += (x - q.lp) * c; q.hp += (q.lp - q.hp) * 0.012; q.d.push(q.lp - q.hp); W[i] = 1.6 * (q.lp - q.hp); } }
  }
}

export class Prophet extends Engine {
  constructor(sr) {
    super(sr); this.v = Array.from({ length: VOICES }, (_, i) => new Voice(sr, i)); this.sys = { volume: 7, tune: 0, transpose: 0, oct: 0, pedal: 0, alt: 0, velCurve: 0, atCurve: 0, mono: 0, vintage: 0, beatSync: 0 }; this.held = []; this.kept = new Set(); this.map = new Map(); this.next = 0; this.age = 0; this.i = 0; this.hold = false; this.last = 60; this.low = 60; this.dirty = true;
    this.lp = 0; this.sh = rnd(); this.sl = 0; this.amt = 0; this.g = new Float64Array(8); this.vol = 0; this.drive = 0; this.W = new Float64Array(M); this.SL = new Float64Array(M); this.SR = new Float64Array(M); this.dc = new Float64Array(4); this.dl = new Float64Array(2); this.dr = new Float64Array(2);
    this.arp = []; this.down = new Set(); this.play = false; this.at = 0; this.left = 0; this.gate = 0; this.odd = 0; this.now = []; this.shift = 0; this.beat = 0;
    this.fx = [new Effect(sr), new Effect(sr)]; this.wet = [0, 0]; this.WL = new Float32Array(N); this.WR = new Float32Array(N);
    // the low-pass before every second sample is dropped: only its odd taps and the middle one are not zero
    this.tap = Float64Array.from({ length: 16 }, (_, k) => { const n = 2 * k + 1, w = 0.42 + 0.5 * Math.cos(Math.PI * n / 32) + 0.08 * Math.cos(TAU * n / 32); return w * Math.sin(Math.PI * n / 2) / (Math.PI * n); }); const total = 2 * this.tap.reduce((s, x) => s + x, 0.25); this.tap = this.tap.map((x) => x / total); this.mid = 0.5 / total; this.la = new Float64Array(128); this.lb = new Float64Array(128); this.pos = 0;
  }
  // ---------------------------------------------------------------- settings
  changed(path) {
    this.dirty = true; const p = this.p; if (path === null) { this.silence(); this.kept.clear(); this.now = []; this.at = 0; this.swap = true; if (!p.arp) this.arp = []; if (!p.seq?.length) this.play = false; }
    else if (path === 'unison' || path === 'chord') { const h = this.held; this.silence(); if (p.unison) for (const [n, v] of h) this.press1(n, v); }
    else if (path === 'arp') { if (p.arp) { this.play = false; const h = this.held; this.silence(); this.arp = h.slice(); this.at = this.left = 0; } else { this.arp = []; this.rest(); } } else if (path === 'seq' && !p.seq.length) { this.play = false; this.rest(); }
  }
  other(k, v) {
    k = k.slice(4); if (k === 'hold') { this.hold = !!v; this.pedaled(); } else if (k === 'calibrate') { for (const q of this.v) q.da = q.db = q.df = 0; } else if (k === 'shift') this.shift = v;
    else if (k === 'play') { const on = !!v && this.p.seq?.length > 0; this.rest(); this.play = on; this.at = this.left = this.shift = 0; this.odd = 0; } else if (k in this.sys) { this.sys[k] = v; this.dirty = true; if (k === 'pedal') this.pedaled(); }
  }
  get holds() { return this.hold || this.pedal !== !!this.sys.pedal; }
  busy() { return this.play || this.arp.length > 0 || this.v.some((v) => v.ae.stage); }

  // ---------------------------------------------------------------- keys
  on(k, vel) {
    const n = clamp(k + 12 * this.sys.oct, 0, 127); this.map.set(k, n); vel = vel ** VEL_CURVES[this.sys.velCurve]; this.low = Math.min(n, ...this.held.map(([q]) => q)); const alone = !this.down.size; if (alone && this.p.lfoSync) this.lp = 0; this.down.add(k);
    if (this.play && this.p.unison) { this.shift = n - 60; return; } if (!this.p.arp) { this.press1(n, vel); return; }
    if (alone && this.holds) this.arp = []; const first = !this.arp.length; this.arp = this.arp.filter(([q]) => q !== n); this.arp.push([n, vel]); this.kept.delete(n); if (first) { this.at = 0; if (!this.sys.beatSync) { this.left = 0; this.odd = 0; } }
  }
  off(k) {
    const n = this.map.get(k) ?? k; this.map.delete(k); this.down.delete(k); if (this.p.arp) { if (!this.holds) this.arp = this.arp.filter(([q]) => q !== n); else this.kept.add(n); return; } if (this.holds) this.kept.add(n); else this.lift(n);
  }
  press1(n, vel) {
    const was = this.held.length; this.held = this.held.filter(([k]) => k !== n); this.held.push([n, vel]); this.kept.delete(n); if (this.p.unison) { this.solo(!was, vel, true); this.last = n; return; }
    let v = null; for (const q of this.v) if (q.n === n) v = q;                                                        // the same key takes the same voice
    for (let i = 0; i < VOICES && !v; i++) { const q = this.v[(this.next + i) % VOICES]; if (!q.gate) { v = q; this.next = (this.next + i + 1) % VOICES; } }
    v ||= this.v.reduce((a, q) => (q.age < a.age ? q : a)); this.start(v, n, n, vel, true, was > 0); this.last = n;     // all held: the oldest is taken
  }
  lift(n) {
    this.kept.delete(n); this.held = this.held.filter(([k]) => k !== n);
    if (this.p.unison) { if (this.held.length) this.solo(false, this.held[this.held.length - 1][1], false); else this.silence(); return; } for (const v of this.v) if (v.gate && v.n === n) this.stop(v);
  }
  pedaled() { if (this.holds) return; for (const n of [...this.kept]) if (![...this.map.values()].includes(n)) { this.arp = this.arp.filter(([q]) => q !== n); this.lift(n); } this.kept.clear(); }
  release() { this.kept.clear(); this.map.clear(); this.down.clear(); this.arp = []; this.play = false; this.now = []; this.silence(); }
  silence() { this.held = []; for (const v of this.v) this.stop(v); }
  stop(v) { v.gate = false; v.fe.off(); v.ae.off(); }
  /** Unison: one key plays several voices, or the chord it remembers. */
  solo(first, vel, struck) {
    const p = this.p, prio = PRIOS[p.prio], keys = this.held.map(([n]) => n), n = prio.pick === 'low' ? Math.min(...keys) : prio.pick === 'high' ? Math.max(...keys) : keys[keys.length - 1], chord = p.uniN === 6 && p.chord?.length ? p.chord : null, c = chord ? chord.length : Math.min(VOICES, p.uniN + 1), top = chord && prio.pick === 'high' ? chord[c - 1] : 0, again = prio.again && struck;
    if (!first && this.v[0].n === n && !(again && n === keys[keys.length - 1])) return; this.v.forEach((v, i) => { if (i < c) this.start(v, n, n + (chord ? chord[i] - top : 0), vel, first || again, !first); else if (v.gate) this.stop(v); });
  }
  start(v, n, key, vel, strike, legato) {
    const p = this.p; v.n = n; v.key = key + this.sys.transpose; v.goal = tuned(this.sys.alt, v.key); v.gate = true; v.age = ++this.age; const from = p.unison ? v.pitch : tuned(this.sys.alt, this.last + this.sys.transpose);
    if (p.glide && p.glideRate && (legato || !(p.glideMode & 1))) { v.pitch = from; v.rate = (p.glideMode < 2 ? 12 : Math.abs(v.goal - from) || 1) / glideTime(p.glideRate) * N / this.sr; } else { v.pitch = v.goal; v.rate = 0; } if (!strike) return; v.vel = vel;
    if (!v.ae.stage) {                                     // a voice that was silent: its oscillators have run on, and so has a filter that sings
      v.a.p = 0.5 + 0.499 * rnd(); v.b.p = 0.5 + 0.499 * rnd(); v.sp = v.a.p / 2; v.fe.v = v.ae.v = v.fv = v.amp = v.m = 0; v.fresh = true; for (const a of [v.a.q, v.b.q, v.sq, v.s]) a.fill(0); v.t.fill(1);
      const loud = this.ring() > 4 ? 0.5 : 0, ph = Math.PI * rnd(); for (let k = 0; k < 4; k++) v.s[k] = loud * 2 ** ((3 - k) / 2) * Math.sin(ph + (3 - k) * Math.PI / 4);
    }
    this.shape(v); v.fe.on(); v.ae.on();
  }
  /** Feedback of the low-pass; from 4 on it sings by itself. */
  ring() { return 4.45 * (this.p.lpRes / 255) ** 0.92; }
  /** Envelope times of a voice; in vintage mode Slop spreads them too. */
  shape(v) {
    const p = this.p, l = this.sys.vintage ? p.slop / 127 * 0.4 : 0, o = v.odd, off = (t, e) => t * 2 ** (l * e);
    v.fe.set(off(attackTime(p.fA), o.fA), off(decayTime(p.fD), o.fD), p.fS / 127, off(decayTime(p.fR), o.fR)); v.ae.set(off(attackTime(p.vA), o.vA), off(decayTime(p.vD), o.vD), p.vS / 127, off(decayTime(p.vR), o.vR));
  }

  // ---------------------------------------------------------------- arpeggiator and sequencer
  rest() { for (const n of this.now) this.lift(n); this.now = []; }
  strike(list) { for (const [n, v] of list) { const m = clamp(n, 0, 127); this.press1(m, v); this.now.push(m); } }
  /** The notes of the arpeggio in the order they are played. */
  round() {
    const p = this.p, keys = this.arp.slice(); if (p.arpMode !== 4) keys.sort((a, b) => a[0] - b[0]); const up = []; for (let o = 0; o <= p.arpOct; o++) for (const [n, v] of keys) up.push([n + 12 * o, v]);
    return p.arpMode === 1 ? up.reverse() : p.arpMode === 2 && up.length > 2 ? [...up, ...up.slice(1, -1).reverse()] : up;
  }
  clock() {
    const p = this.p, dt = p.bpm / 60 * N / this.sr; this.beat = (this.beat + dt) % 1; const arp = p.arp && this.arp.length, on = arp || this.play; if (!on) { if (p.arp && this.now.length) this.rest(); if (this.sys.beatSync) this.left -= dt; if (this.left < 0) this.left += VALUES[p.value][1]; return; }
    if (this.gate > 0 && (this.gate -= dt) <= 0) { const s = p.seq; if (!this.play || s[this.at % s.length] !== 't') this.rest(); } if ((this.left -= dt) > 0) return;
    const [, beats, swing = 0.5] = VALUES[p.value], len = 2 * beats * (this.odd ? 1 - swing : swing); if (!this.odd) this.beat = this.at === 0 ? 0 : this.beat; this.odd ^= 1; this.left += len; this.gate = len * 0.5;
    if (arp) { const r = this.round(); this.rest(); this.at %= r.length; this.strike([r[p.arpMode === 3 ? Math.floor((rnd() + 1) / 2 * r.length) % r.length : this.at]]); this.at++; return; }
    this.at %= p.seq.length; const s = p.seq[this.at++]; if (s === 't') return; this.rest(); this.strike(s.map(([n, v]) => [n + this.shift, v]));
  }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    this.clock(); const p = this.p, sr = this.sr; if (this.dirty) { this.dirty = false; for (const v of this.v) this.shape(v); } const SL = this.SL.fill(0), SR = this.SR.fill(0), at = this.press ** AT_CURVES[this.sys.atCurve] * p.atAmt / 127;
    // the LFO, shared by all voices. Its corners are a little rounded, like those of any circuit
    const goalA = clamp(p.lfoAmt / 255 + this.mod + (p.atLfo ? at : 0), -1, 1); this.amt += (goalA - this.amt) * 0.12; const W = this.W, dl = (p.lfoSync ? p.bpm / 60 / lfoBeats(p.lfoRate) : lfoHz(p.lfoRate)) / (2 * sr), noise = p.lfoShape === 4 && p.lfoRate > 253; let lp = this.lp, sl = this.sl;
    for (let j = 0; j < M; j++) { lp += dl; if (lp >= 1) { lp -= 1; this.sh = rnd(); } let x; switch (p.lfoShape) { case 0: x = lp < 0.25 ? 4 * lp : lp < 0.75 ? 2 - 4 * lp : 4 * lp - 4; break; case 1: x = lp; break; case 2: x = 1 - lp; break; case 3: x = lp < 0.5 ? 1 : 0; break; default: x = noise ? rnd() : this.sh; } sl += (x - sl) * (noise ? 1 : 0.15); W[j] = sl; } this.lp = lp; this.sl = sl;
    // levels glide to where the knobs stand, so nothing clicks
    const g = this.g, lev = (x, k) => (x / 127) ** 1.4 * k, goal = [lev(p.mix1, 0.55), lev(p.mix2, 0.55), lev(p.sub, 0.6), lev(p.noise, 0.6), p.o1Shape / 127, p.o2Shape / 127, p.pan / 127, p.hpCut / 12]; if (this.swap) { this.swap = false; g.set(goal); this.drive = p.dist / 127; } else for (let k = 0; k < 8; k++) g[k] += (goal[k] - g[k]) * 0.1;
    const base = this.bend * p.bendR + this.sys.tune / 100; for (const v of this.v) if (v.ae.stage) this.voice(v, SL, SR, W, base, at); this.i = (this.i + M) & 3;
    // distortion: more and more gain into two diodes, the loudness kept
    this.drive += (p.dist / 127 - this.drive) * 0.1; const dr = this.drive; if (dr > 0.002) { const mix = Math.min(1, dr * 8), pre = 1 + 28 * dr * dr, post = 0.62 / (1 + dr * 0.9) * (1 + 1.6 / pre); for (const [d, S] of [[this.dl, SL], [this.dr, SR]]) for (let j = 0; j < M; j++) { const a = S[j], x = a * pre, A = area(x), h = x - d[0]; S[j] = (1 - mix) * a + mix * post * (h > 1e-4 || h < -1e-4 ? (A - d[1]) / h : sat(x)); d[0] = x; d[1] = A; } }
    // down to the sample rate, volume, and out
    const { la, lb, tap: T, mid, dc } = this; this.vol += ((this.sys.volume / 10) ** 2 * 1.5 * (p.vol / 100) ** 1.5 * this.expr * (p.trim ?? 1) - this.vol) * 0.1; const vol = this.vol, mono = this.sys.mono;
    for (let i = 0; i < N; i++) {
      this.pos = (this.pos + 2) & 127; const e = this.pos; la[(e - 1) & 127] = SL[2 * i]; la[e] = SL[2 * i + 1]; lb[(e - 1) & 127] = SR[2 * i]; lb[e] = SR[2 * i + 1]; const c = e - 31; let x = mid * la[c & 127], y = mid * lb[c & 127]; for (let k = 0; k < 16; k++) { const u = (c - 2 * k - 1) & 127, w = (c + 2 * k + 1) & 127; x += T[k] * (la[u] + la[w]); y += T[k] * (lb[u] + lb[w]); }
      dc[1] = x - dc[0] + 0.9992 * dc[1]; dc[0] = x; dc[3] = y - dc[2] + 0.9992 * dc[3]; dc[2] = y; x = dc[1]; y = dc[3]; if (mono) x = y = (x + y) / 2; L[i] += x; R[i] += y;
    }
    this.effects(L, R, 0, p.aType, p.aMix, p.a1, p.a2, p.aSync); this.effects(L, R, 1, p.bType, p.bMix, p.b1, p.b2, p.bSync);
    for (let i = 0; i < N; i++) { let x = L[i] * vol, y = R[i] * vol; if (x > 0.8 || x < -0.8) x = x > 0 ? 0.8 + 0.6 * sat((x - 0.8) / 0.6) : -0.8 + 0.6 * sat((x + 0.8) / 0.6); if (y > 0.8 || y < -0.8) y = y > 0 ? 0.8 + 0.6 * sat((y - 0.8) / 0.6) : -0.8 + 0.6 * sat((y + 0.8) / 0.6); if (mono) x = y = (x + y) / 2; L[i] = x; R[i] = y; }
  }
  /** An effect fades in, once its lines have filled, and out; it changes its kind only while it cannot be heard. */
  effects(L, R, s, type, mix, one, two, sync) {
    const f = this.fx[s], goal = this.p.fxOn && type === f.type ? 1 : 0; if (type !== f.type && this.wet[s] === 0) { f.type = type; f.clear(); f.mix = mix / 127; } if (!f.type || (!goal && this.wet[s] === 0)) return;
    const a0 = this.wet[s] * f.mix; if (goal && f.wait > 0) f.wait -= N; else this.wet[s] = clamp(this.wet[s] + (goal ? 0.03 : -0.03), 0, 1); f.mix += (mix / 127 - f.mix) * 0.1; const a1 = this.wet[s] * f.mix; f.run(f.type, L, R, this.WL, this.WR, one, two, sync && f.type < 3 ? place(TIMES, one, 255)[1] : 0, this.p.bpm, this.low + this.sys.transpose);
    const { WL, WR } = this; for (let i = 0; i < N; i++) { const k = a0 + (a1 - a0) * i / N, dry = k < 0.5 ? 1 : 2 - 2 * k, wet = k < 0.5 ? 2 * k : 1; L[i] = L[i] * dry + WL[i] * wet; R[i] = R[i] * dry + WR[i] * wet; } if (!goal && this.wet[s] === 0) f.clear();
  }
  voice(v, SL, SR, W, base, at) {
    const p = this.p, fs = 2 * this.sr, o = v.odd, g = this.g, A = v.a, B = v.b, qa = A.q, qb = B.q, qs = v.sq; let i = this.i;
    // slow things: glide, drift, and where everything stands during this block
    if (v.rate && v.pitch !== v.goal) { const d = v.goal - v.pitch; v.pitch = Math.abs(d) <= v.rate ? v.goal : v.pitch + Math.sign(d) * v.rate; }
    const wander = 0.00012 * 48000 / this.sr; v.da += (rnd() * 70 - v.da) * wander; v.db += (rnd() * 70 - v.db) * wander; v.df += (rnd() * 70 - v.df) * wander; const slop = p.slop / 127, l = slop ** 1.7 * 0.9, lv = this.sys.vintage ? slop : 0;
    const oct = (m) => Math.log2(Math.min(8372, mtof(m)) / fs), key = v.pitch + base, atP = signed(at, 2) * 12, a0 = oct(key + p.o1 - 24 + (p.at1 ? atP : 0) + l * (0.55 * o.a + v.da)), b0 = oct((p.o2Key ? key : 60 + base) + p.o2 - 24 + p.o2Fine / 254 + (p.at2 ? atP : 0) + l * (0.55 * o.b + v.db) - (p.o2Low ? 84 : 0));
    const w = this.amt, wp = w * w * w * 2, w1 = p.lfo1 ? wp : 0, w2 = p.lfo2 ? wp : 0, wP = p.lfoPw ? w * 0.45 : 0, wL = p.lfoLp ? w * 5 : 0, wH = p.lfoHp ? w * 5 : 0, wA = p.lfoAmp ? w : 0;
    const e = p.pmEnv / 127, b = p.pmOsc / 127, eF = p.pmFreq ? signed(e, 2) * 5 : 0, mF = p.pmFreq ? signed(b, 2) * 4 : 0, eS = p.pmShape ? e * 2 : 0, mS = p.pmShape ? b : 0, eP = p.pmPw ? e * 0.5 : 0, mP = p.pmPw ? b * 0.5 : 0, mL = p.pmLp ? signed(b, 2) * 6 : 0, mH = p.pmHp ? signed(b, 2) * 6 : 0;
    const eL = p.lpEnv / 12 * (p.lpVel ? v.vel : 1) + (p.pmLp ? e * 10.6 : 0), eH = p.hpEnv / 12 * (p.hpVel ? v.vel : 1) + (p.pmHp ? e * 10.6 : 0), z0 = Math.log2(CUT0 / fs), h0 = z0 + g[7] + p.hpKey * 0.5 * (key - 60) / 12 + (p.atHp ? at * 5 : 0);
    const open = p.vAmt / 127 * (p.vVel ? v.vel : 1) + (p.atAmp ? at : 0), loud = 10 ** (lv * o.gain * 0.06), pan = this.sys.mono ? 0 : v.pan * g[6] * 0.9, gl = loud * Math.sqrt(1 - pan), gr = loud * Math.sqrt(1 + pan), k = this.ring(), make = 1.25 * (1 + 0.22 * k), damp = 2 - 1.9 * (p.hpRes / 255) ** 0.7, sy = p.sync, low = Math.log2(6 / fs), high = Math.log2(0.3), still = !p.pmShape;
    let c0 = z0 + p.lpCut / 12 + p.lpKey * 0.5 * (key - 60) / 12 + (p.atLp ? at * 5 : 0) + lv * (0.25 * o.cut + 0.3 * v.df);
    // three waves blend into the next: triangle, sawtooth, pulse. The pulse is turned over so that it joins the saw
    const la = g[0], lb = g[1], ls = g[2], ln = g[3], x1 = g[4], x2 = g[5], tb = x2 < 1 ? 1 - x2 : 0, sb = x2 < 1 ? x2 : 2 - x2, ub = x2 > 1 ? -0.7 * (x2 - 1) : 0, pa = 1 - p.o1Pw / 255, pb = 1 - p.o2Pw / 255; let ta = la * (x1 < 1 ? 1 - x1 : 0), sa = la * (x1 < 1 ? x1 : 2 - x1), ua = la * (x1 > 1 ? -0.7 * (x1 - 1) : 0);
    // a filter that sings bends its own stages and falls flat, less so at high notes; this puts it back in tune
    if (k > 4) c0 += 0.262 * ((k - 4) / 0.45) ** 0.65 * Math.exp(-fs * exp2(Math.min(high, c0 + eL * v.fv)) / 4000);
    const s = v.s, t = v.t, fixB = w2 ? 0 : Math.min(0.4, exp2(b0)); let m = v.m, s0 = s[0], s1 = s[1], s2 = s[2], s3 = s[3], h1 = s[4], h2 = s[5], hb = s[6], nz = v.nz, f = v.fv, amp = v.amp; if (v.fresh) { v.fresh = false; A.w = pa; B.w = pb; A.hi = +(A.p < pa); B.hi = +(B.p < pb); }
    for (let n = 0; n < N; n++) {
      const fh = (v.fe.next() - f) / 2, ah = (v.ae.next() - amp) / 2;
      for (let h = 0; h < 2; h++) {
        const j = 2 * n + h, x = W[j]; f += fh; amp += ah;
        // Oscillator 2
        const db = w2 ? Math.min(0.4, exp2(b0 + w2 * x)) : fixB, wb = edge(pb + wP * x), b1 = B.p + db; let since = -1;
        if (b1 >= 1) { since = (b1 - 1) / db; B.turn(i, db, wb, sb, tb, ub, -1); }
        else { if (tb && B.p < 0.5 && b1 >= 0.5) corner(qb, i, -8 * db * tb, (b1 - 0.5) / db); if (B.hi ? b1 >= wb : b1 < wb) { const y = b1 - wb, z = B.p - B.w; jump(qb, i, B.hi ? -2 * ub : 2 * ub, clamp(y / (y - z || 1), 0, 1)); B.hi ^= 1; } B.p = b1; B.w = wb; }
        let z = B.p; qb[(i + 2) & 3] += sb * (2 * z - 1) + tb * tri(z) + ub * (B.hi ? 1 : -1); const yb = qb[i]; qb[i] = 0;
        // Oscillator 1, with everything that may bend it
        if (!still) { let q = x1 + eS * f + mS * m; q = q < 0 ? 0 : q > 2 ? 2 : q; ta = la * (q < 1 ? 1 - q : 0); sa = la * (q < 1 ? q : 2 - q); ua = la * (q > 1 ? -0.7 * (q - 1) : 0); }
        const da = Math.min(0.4, exp2(a0 + eF * f + mF * m + w1 * x)), slow = pa - eP * f + wP * x, wa = edge(slow - mP * m), a1 = A.p + da;
        if (a1 >= 1 || (sy && since >= 0)) A.turn(i, da, wa, sa, ta, ua, sy ? since : -1);
        else { if (ta && A.p < 0.5 && a1 >= 0.5) corner(qa, i, -8 * da * ta, (a1 - 0.5) / da); if (A.hi ? a1 >= wa : a1 < wa) { const y = a1 - wa, r = A.p - A.w; jump(qa, i, A.hi ? -2 * ua : 2 * ua, clamp(y / (y - r || 1), 0, 1)); A.hi ^= 1; } A.p = a1; A.w = wa; }
        z = A.p; qa[(i + 2) & 3] += sa * (2 * z - 1) + ta * tri(z) + ua * (A.hi ? 1 : -1); let mix = qa[i] - ua * (2 * edge(slow) - 1) + lb * (yb - ub * (2 * wb - 1)) + (ln + 1e-6) * nz * 4.656612873e-10; qa[i] = 0; nz = (Math.imul(nz, 1664525) + 1013904223) | 0;
        // the sub-octave: a triangle at half the pitch that is heard, so with Sync it follows Oscillator 2
        if (ls > 1e-4) { const ds = (sy ? db : da) / 2, p0 = v.sp; z = p0 + ds; if (z >= 1) { z -= 1; corner(qs, i, 8 * ds, z / ds); } else if (p0 < 0.5 && z >= 0.5) corner(qs, i, -8 * ds, (z - 0.5) / ds); v.sp = z; qs[(i + 2) & 3] += tri(z); mix += ls * qs[i]; qs[i] = 0; }
        i = (i + 1) & 3; m = yb;
        // the high-pass, which damps itself when it is driven hard
        const hc = h0 + eH * f + mH * m + wH * x, G2 = tan(Math.PI * exp2(hc < low ? low : hc > high ? high : hc)), dk = damp + 0.25 * hb * hb, hp = (mix - (dk + G2) * h1 - h2) / (1 + dk * G2 + G2 * G2); hb = G2 * hp + h1; h1 = G2 * hp + hb; const hl = G2 * hb + h2; h2 = G2 * hb + hl;
        // the low-pass: four transconductors, each bending what it is given; how much is judged from the sample before
        const cut = c0 + eL * f + mL * m + wL * x, G = tan(Math.PI * exp2(cut < low ? low : cut > high ? high : cut)), g1 = G * t[1], g2 = G * t[2], g3 = G * t[3], g4 = G * t[4], r1 = 1 / (1 + g1), r2 = 1 / (1 + g2), r3 = 1 / (1 + g3), r4 = 1 / (1 + g4), k0 = k * t[0], tail = r4 * (s3 + g4 * r3 * (s2 + g3 * r2 * (s1 + g2 * r1 * s0)));
        const u = (hp * make - k0 * tail) / (1 + k0 * g1 * r1 * g2 * r2 * g3 * r3 * g4 * r4), y1 = (s0 + g1 * u) * r1, y2 = (s1 + g2 * y1) * r2, y3 = (s2 + g3 * y2) * r3, y4 = (s3 + g4 * y3) * r4;
        t[0] = soft(0.6 * y4); t[1] = soft(0.62 * (u - y1)); t[2] = soft(0.62 * (y1 - y2)); t[3] = soft(0.62 * (y2 - y3)); t[4] = soft(0.62 * (y3 - y4)); s0 = 2 * y1 - s0; s1 = 2 * y2 - s1; s2 = 2 * y3 - s2; s3 = 2 * y4 - s3;
        const vca = open + wA * x, out = 0.85 * y4 * amp * (vca < 0 ? 0 : vca > 1 ? 1 : vca); SL[j] += out * gl; SR[j] += out * gr;
      }
    }
    v.m = m; s[0] = s0; s[1] = s1; s[2] = s2; s[3] = s3; s[4] = h1; s[5] = h2; s[6] = hb; v.nz = nz; v.fv = f; v.amp = v.ae.stage ? amp : 0;
  }
  status() { return { voices: this.v.filter((v) => v.ae.stage).length, step: this.play ? this.at : 0, play: this.play, beat: this.beat, run: this.play || this.arp.length > 0 }; }
}
