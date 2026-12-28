// The Clavinet, computed. Under every key lies a string. The key's rubber-tipped tangent pushes it down onto an
// anvil, and that push, a short bump of movement, runs to the far end and back: the harder the blow, the shorter
// the bump and the brighter the note. Two pickups read the string, one from above and one from below, and their
// signal goes through the instrument's own preamp, whose circuit is solved from the values in its schematic.
import { Biquad, Chorus, clamp, Delay, Echo, Engine, mtof, N, reach, rnd, sat, sine, Svf, TAU } from '../../dsp/common.js';
import { HARP, MODELS } from './data.js';

const LN = Math.LN10 * 3, SPREAD = 3, NEAR = 1.7, RISE = 1.3;   // LN: 60 dB as a natural log; SPREAD, NEAR: mm in which a pickup's field falls to 1/e, over its middle and its edge; RISE: how far a tangent pushes the string, mm
const SOURCE = 2500, CLIP = 1.4, BIAS = 0.15, LOUD = 1.8;   // SOURCE: what the transformer looks like to the preamp, ohms; CLIP: how soon the second transistor runs out of room
/** Five numbers -1..1 that always belong to key n: no two strings are quite alike. */
const quirks = (n) => { let s = 1 + n * 7919; return [0, 0, 0, 0, 0].map(() => { for (let i = 0; i < 3; i++) s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; }); };
const step = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** How late an all-pass filter with coefficient a, a one-pole low-pass p, makes a tone of w radians per sample, in radians. */
const lagA = (a, w) => w - 2 * Math.atan2(a * Math.sin(w), 1 + a * Math.cos(w)), lagP = (p, w) => Math.atan2(p * Math.sin(w), 1 - p * Math.cos(w));
/** Six weights that read a line between two samples, d in 2..3, true far up the spectrum. */
const between = (c, d) => { for (let i = 0; i < 6; i++) { let v = 1; for (let j = 0; j < 6; j++) if (j !== i) v *= (d - j) / (i - j); c[i] = v; } };

/** One string, as a loop: the wave's way to the far end and back. */
class Strand {
  constructor(sr, n) {
    this.sr = sr; this.n = n; this.odd = quirks(n); this.x = (n - 29) / 59; const f = mtof(n); let size = 64; while (size < 2.6 * sr / f + 64) size *= 2; this.b = new Float32Array(size); this.m = size - 1; this.i = 0;
    this.len = HARP.length(n); this.at = [HARP.center(n) / this.len, HARP.bridge / this.len]; this.c = new Float64Array(6); this.c0 = new Float64Array(6); this.d = this.d0 = 0; this.taps = new Float64Array(4); this.z = new Float64Array(8); this.lp = this.yl = 0;
    this.y = [0, 0]; this.f = null; this.key = this.live = false; this.w = 0; this.hits = []; this.fizz = 0; this.level = 0; this.seen = -1; this.set = { p: 0, g: 0, r: 0, R: 0 };
    // stiffness puts the upper partials a little sharp; all-pass filters in the loop do the same
    const B = 4.5e-5 * 1.6 ** this.x, w = TAU * f / sr, top = clamp(Math.floor(2500 / f), 3, 30), goal = []; for (let k = 2; k <= top; k += Math.ceil(top / 12)) goal.push([k, TAU * k * f * Math.sqrt((1 + B * k * k) / (1 + B)) / sr]); let best = 1e9;
    for (let stages = 1; stages <= 8; stages++) for (let a = -0.02; a > -0.955; a -= 0.01) { const D = (TAU - stages * lagA(a, w)) / w; let off = 0; for (const [k, v] of goal) off = Math.max(off, Math.abs(v * D + stages * lagA(a, v) - TAU * k) / k); if (off < best * 0.88 && D > 0.55 * sr / f) { best = off; this.chain = stages; this.a = a; } }
    // ten strings share each magnet; those over its ends sit in a steeper field
    const j = Math.abs((n - 29) % 10 - 4.5) / 4.5; this.field = SPREAD + (NEAR - SPREAD) * j ** 4;
  }
  /** Take over the settings: how fast each part of the sound dies, and how strongly each pickup hears it. mute: 0..1. */
  tune(p, mute, stamp) {
    this.seen = stamp; const { x, odd, sr, n } = this, v = p.voice, f = mtof(n), old = v.age - 3, felt = 4.5 * mute ** 2.4 * 2 ** (0.9 * x), t1 = 1 / (1 / (9 * 2 ** ((53 - n) / 26 - old / 7) * (1 + 0.12 * odd[1])) + felt), fh = Math.max(4000, 2.6 * f), th = 1 / (1 / (1.3 * 2 ** (-old / 2.2 - 0.5 * x) * (1 + 0.1 * odd[2])) + felt * (1 + 4 * mute));
    const s = this.set, w = TAU * f / sr, wh = TAU * fh / sr, r = Math.min(0.1, 0.3 * LN / f / t1), G = Math.exp(-LN / f / t1), H = Math.exp(-LN / f / Math.min(th, 0.95 * t1)), q = (H / G) ** 2, e = Math.cos(w) - q * Math.cos(wh), o = 1 - q;
    s.p = o > 1e-9 ? clamp((e - Math.sqrt(Math.max(0, e * e - o * o))) / o, 0, 0.95) : 0; if (s.p === 0.95) s.p = 0.9; s.g = G * Math.sqrt(1 - 2 * s.p * Math.cos(w) + s.p * s.p) / (1 - s.p);
    s.r = r; s.R = Math.round(sr / f * (0.21 + 0.1 * odd[3])); s.g /= Math.hypot(1 + r * Math.cos(w * s.R), r * Math.sin(w * s.R)) / (1 + r); s.g = Math.min(s.g, 0.99999);
    // after the key is let go the whole string sounds, longer by the piece up to the yarn, which swallows it
    this.more = 0.075 / this.len; const f2 = f / (1 + this.more), t2 = 0.085 * 2 ** (v.yarn * 0.36 - 1.1 * x) * (1 + 0.2 * odd[4]); this.yarn = Math.exp(-LN / f2 / t2); this.wool = 0.4 + 0.045 * v.yarn;
    const slack = 2 ** (0.55 * (6 - v.tips) / 2); this.rub = slack * (1 + 0.08 * odd[1]); this.stick = v.sticky / 10 * clamp(0.75 + 0.6 * odd[0], 0.1, 1.3);
    const far = [v.upper + 0.25 * odd[2], v.lower + 0.25 * odd[3]], size = 0.05 * sr / 48000 * 2 ** (-2.1 * x); this.gain = far.map((g, i) => size * Math.exp((3 - g) / this.field) * this.field * (i ? 1.5 : 1)); this.f = null;
  }
  /** Set the pitch, in Hz. */
  pitch(hz) {
    if (hz === this.hz && this.seen === this.tuned) return; this.hz = hz; this.tuned = this.seen; const { sr, set: s } = this, T = sr / hz, w = TAU / T, ripple = Math.atan2(s.r * Math.sin(w * s.R), 1 + s.r * Math.cos(w * s.R)), D = (TAU - this.chain * lagA(this.a, w) - lagP(s.p, w) - ripple) / w;
    this.T = T; this.to = Math.floor(D) - 2; between(this.c, D - this.to); if (!this.live || !this.d) { this.d = this.to; this.c0.set(this.c); this.place(); this.taps.set(this.goal); } else this.place(); this.moved = true;
  }
  place() { const h = this.T / 2, [a, b] = this.at; this.goal = [h * (1 - a), h * (1 + a), h * (1 - b), h * (1 + b)]; }
  /** A push on the string at its near end: how far (mm), for how long (s), how rounded its start and end are, and how soon. */
  push(far, sec, rise, fall, wait = 0) { const sr = this.sr; if (this.hits.length > 7) this.hits.shift(); this.hits.push({ t: -wait * sr, T: sec * sr, a: rise * sr, b: fall * sr, v: far / (sec + (fall - rise) / 2) / sr }); }
  strike(u, hard) {
    const v = 0.35 + 3.3 * u, rise = RISE * (0.62 + 0.45 * u) * (1 - 0.35 * this.x), soft = this.rub / Math.sqrt(0.4 + v), sec = rise / 1000 / v; this.key = true; this.down = rise;
    this.push(-rise, sec, Math.min(sec, 0.00026 * soft), 0.00011 * soft); this.push(0.16 * rise * u, 0.0002 * soft, 0.00014 * soft, 0.00014 * soft, sec + 0.0002); this.push(-0.16 * rise * u, 0.0004 * soft, 0.0002 * soft, 0.0002 * soft, sec + 0.0007); this.fizz = 0.012 * u * u * (hard / 6);   // it bounces a little on the anvil
  }
  /** The key lets go: the string springs up, and a sticky tip first pulls it along and then lets it snap back. */
  lift() {
    this.key = false; const h = this.down || 0, k = this.stick, wait = 0.004 + 0.02 * k; this.down = 0; if (k > 0.02) { this.push(h * (1 + 0.9 * k), 0.0008 + 0.4 * wait * k, 0.0004 + 0.2 * wait * k, 0.0002); this.push(-0.9 * k * h, 0.0007, 0.0002, 0.0003, wait + 0.0004); } else this.push(h, 0.001 + 0.0005 * (1 - this.x), 0.0005, 0.0003);
  }
  /** Adds a block to the two pickups' signals. U, V: room to work in. */
  render(A, B, U, V) {
    const { b, m, z, a, chain, set: s, c, c0, sr } = this, at = this.i, d = this.d, to = this.to, R = s.R, r = s.r, tidy = 1 / (1 + r);
    for (let i = 0; i < N; i++) { const o = at + i - d; U[i] = (c0[0] * b[o & m] + c0[1] * b[(o - 1) & m] + c0[2] * b[(o - 2) & m] + c0[3] * b[(o - 3) & m] + c0[4] * b[(o - 4) & m] + c0[5] * b[(o - 5) & m] + r * b[(o - 2 - R) & m]) * tidy; }
    if (this.moved) { for (let i = 0; i < N; i++) { const o = at + i - to, y = (c[0] * b[o & m] + c[1] * b[(o - 1) & m] + c[2] * b[(o - 2) & m] + c[3] * b[(o - 3) & m] + c[4] * b[(o - 4) & m] + c[5] * b[(o - 5) & m] + r * b[(o - 2 - R) & m]) * tidy; U[i] += (y - U[i]) * (i + 1) / N; } this.d = to; c0.set(c); }
    const goal = this.key ? 1 : 0; if (this.w !== goal || !goal) { const far = to + 2 + this.T * this.more | 0, k = goal ? 0.12 : 0.022, q = this.yarn, l = this.wool; for (let i = 0; i < N; i++) { this.w += (goal - this.w) * k; this.yl += (b[(at + i - far) & m] - this.yl) * l; U[i] = this.w * U[i] + (1 - this.w) * q * this.yl; } if (Math.abs(goal - this.w) < 1e-4) this.w = goal; }
    V.fill(0); if (this.hits.length) { let done = false; for (const h of this.hits) { for (let i = 0; i < N; i++) { const t = h.t++; if (t > 0) V[i] += h.v * (step(t / h.a) - step((t - h.T) / h.b)); } if (h.t > h.T + h.b) done = true; } if (done) this.hits = this.hits.filter((h) => h.t <= h.T + h.b); }
    if (this.fizz > 1e-5) { const k = Math.exp(-1 / (0.0016 * sr)); for (let i = 0; i < N; i++) { V[i] += this.fizz * rnd() * 48000 / sr; this.fizz *= k; } } else this.fizz = 0;
    for (let k = 0; k < chain; k++) { let q = z[k]; for (let i = 0; i < N; i++) { const x = U[i], o = a * x + q; q = x - a * o; U[i] = o; } z[k] = Math.abs(q) < 1e-15 ? 0 : q; }
    let lp = this.lp, top = 0; const p = s.p, g = s.g * (1 - p); for (let i = 0; i < N; i++) { lp = U[i] * g + p * lp; const y = lp + V[i]; b[(at + i) & m] = y; const e = y < 0 ? -y : y; if (e > top) top = e; } this.lp = Math.abs(lp) < 1e-15 ? 0 : lp;
    // each pickup sees the wave pass twice, there and back; its coil answers to how fast the field changes
    const fade = 1 - TAU * 4 / sr; if (!this.f) this.f = [this.flux(0), this.flux(1)];
    for (let k = 0; k < 2; k++) {
      const O = k ? B : A, sign = k ? -1 / this.field : 1 / this.field, gain = k ? -this.gain[1] : this.gain[0]; let t = this.taps[2 * k], u = this.taps[2 * k + 1], y = this.y[k], f = this.f[k]; const dt = (this.goal[2 * k] - t) / N, du = (this.goal[2 * k + 1] - u) / N;
      for (let i = 0; i < N; i++) { t += dt; u += du; const j = t | 0, e = t - j, q = u | 0, h = u - q, o = at + i, v1 = b[(o - j) & m], v2 = b[(o - q) & m]; y = (y + v1 + (b[(o - j - 1) & m] - v1) * e - v2 - (b[(o - q - 1) & m] - v2) * h) * fade; let x = 1 + y * sign * 0.0625; x *= x; x *= x; x *= x; x *= x; O[i] += (x - f) * gain; f = x; }
      this.taps[2 * k] = this.goal[2 * k]; this.taps[2 * k + 1] = this.goal[2 * k + 1]; this.y[k] = y; this.f[k] = f;
    }
    this.moved = false; this.i = (at + N) & m; this.level = Math.max(top, this.level * Math.exp(-N / this.T)); if (this.level < 3e-7 && !this.hits.length) { this.live = false; b.fill(0); z.fill(0); this.lp = this.yl = this.y[0] = this.y[1] = 0; this.f = null; }
  }
  /** The field at the string where it stands: e to the power of its height, as (1 + x / 16) to the 16th. */
  flux(k) { return (1 + this.y[k] * (k ? -1 : 1) / this.field / 16) ** 16; }
}

/**
 * The preamp up to its second transistor, solved from the schematic: the first transistor drives four filters in a row down to
 * ground, and every tone tab that is OFF bridges its filter with a wire. All off: the signal is wired to ground, and nothing is heard.
 */
export class Circuit {
  /** on: [brilliant, treble, medium, soft]. */
  constructor(m, on, sr, was) {
    // nodes: 0 transformer, 1 first base, 2 collector, 3 top of the filters, 4 to 6 between them, 7 after the 30k, 8 second base
    const n = 9, h = 2 * sr, G = Array.from({ length: n }, (_, i) => Array.from({ length: 2 * n }, (_, j) => +(j === n + i))), parts = this.parts = [], g = (a, b, y) => { G[a][a] += y; if (b >= 0) { G[b][b] += y; G[a][b] -= y; G[b][a] -= y; } };
    for (let i = 0; i < n; i++) G[i][i] = 0; const wire = (a, b, ohm) => g(a, b, 1 / ohm), part = (name, a, b, y, way) => { g(a, b, y); parts.push({ name, a, b, y, way }); }, cap = (name, a, b, c) => part(name, a, b, h * c, 1), coil = (name, a, b, l) => part(name, a, b, 1 / (h * l), -1), short = (a, b) => wire(a, b, 0.01);
    wire(0, -1, SOURCE); cap('in', 0, 1, 10e-9); g(1, -1, 1 / m.rb + 1 / m.leak); G[2][1] += m.gm; wire(2, -1, m.load); wire(1, 2, m.feed); cap('top', 1, 2, 8.2e-12); cap('out', 2, 3, 0.22e-6);
    const [brilliant, treble, medium, soft] = on; if (soft) { wire(3, 4, 30e3); cap('soft', 3, 4, 0.1e-6); } else short(3, 4); if (medium) { wire(4, 5, 10e3); cap('medium', 4, 5, 15e-9); } else short(4, 5); if (treble) { coil('2H', 5, 6, 2); cap('treble', 5, 6, 4.7e-9); } else short(5, 6); if (brilliant) coil('0.6H', 6, -1, 0.6); else short(6, -1);
    wire(3, 7, 30e3); cap('pass', 7, 8, 10e-9); g(8, -1, 1 / m.bias + 1 / (400 * (m.emitter + m.re)));
    // turn the equations around once; after that every sample costs one small matrix. x[k]: the current part k remembers (trapezoidal rule)
    for (let i = 0; i < n; i++) { let q = i; for (let k = i + 1; k < n; k++) if (Math.abs(G[k][i]) > Math.abs(G[q][i])) q = k; [G[i], G[q]] = [G[q], G[i]]; const d = G[i][i]; for (let j = 0; j < 2 * n; j++) G[i][j] /= d; for (let k = 0; k < n; k++) { const f = G[k][i]; if (k !== i && f) for (let j = 0; j < 2 * n; j++) G[k][j] -= f * G[i][j]; } }
    const Z = (a, b) => (a < 0 || b < 0 ? 0 : G[a][n + b]), K = this.K = parts.length, over = (p, j) => Z(p.a, j) - Z(p.b, j); this.S = new Float64Array(K * K); this.in = new Float64Array(K); this.o = new Float64Array(K); this.x = new Float64Array(K); this.t = new Float64Array(K);
    parts.forEach((p, k) => { parts.forEach((q, j) => { this.S[k * K + j] = p.way * (2 * p.y * (over(p, q.a) - over(p, q.b)) - +(k === j)); }); this.in[k] = p.way * 2 * p.y * over(p, 0) / SOURCE; this.o[k] = Z(8, p.a) - Z(8, p.b); this.x[k] = was?.parts.reduce((v, q, j) => (q.name === p.name ? was.x[j] : v), 0) || 0; }); this.d = Z(8, 0) / SOURCE;
  }
  /** One sample: from the volts of the pickups, stepped up by the transformer, to those at the second transistor. */
  next(u) { const { K, S, x, t, o } = this; let y = this.d * u; for (let k = 0; k < K; k++) y += o[k] * x[k]; for (let k = 0, q = 0; k < K; k++) { let v = this.in[k] * u; for (let j = 0; j < K; j++, q++) v += S[q] * x[j]; t[k] = v; } this.x = t; this.t = x; return y; }
}

/** A soft limit without audible aliasing: the average of tanh over each step of the wave. */
class Tube {
  constructor() { this.x = 0; this.f = 0; }
  next(x) { const a = Math.abs(x), f = a + Math.log1p(Math.exp(-2 * a)) - Math.LN2, d = x - this.x, y = Math.abs(d) < 1e-4 ? Math.tanh((x + this.x) / 2) : (f - this.f) / d; this.x = x; this.f = f; return y; }
}
/** Two springs in a tank: chains of all-pass filters make the highs arrive late, which is the drip of a spring. */
class Spring {
  constructor(sr) { this.k = clamp(Math.round(sr / 11000), 1, 8); this.lines = [[0.0297, 0.6], [0.0391, 0.65]].map(([t, a]) => ({ d: new Delay(sr * 0.06), t: t * sr, a, z: new Float64Array(20 * 8), lp: 0, back: 0 })); this.i = 0; this.dc = 0; this.kl = reach(1 / (TAU * 3800), sr); this.kh = reach(1 / (TAU * 180), sr); }
  run(x, L, R, gain) {
    for (let n = 0; n < N; n++) {
      this.dc += (x[n] - this.dc) * this.kh; const inp = x[n] - this.dc; for (let j = 0; j < 2; j++) { const l = this.lines[j], z = l.z, a = l.a; let u = inp + l.back; for (let s = this.i; s < 160; s += 8) { const y = z[s] - a * u; z[s] = u + a * y; u = y; } l.lp += (u - l.lp) * this.kl; l.d.push(l.lp); l.back = -0.84 * l.d.at(l.t); const o = l.back * gain; L[n] += j ? 0.35 * o : o; R[n] += j ? o : 0.35 * o; } this.i = (this.i + 1) % this.k;
    }
  }
}
/** What the player hears of the keys themselves, beside the amplifier: rubber on metal, and the key landing on its felt. */
class Knock {
  constructor(sr) { this.sr = sr; this.m = [[130, 0.05], [410, 0.03], [1750, 0.012]].map(([f, t]) => { const r = Math.exp(-LN / t / sr); return { c: Math.cos(TAU * f / sr) * r, s: Math.sin(TAU * f / sr) * r, a: 0, b: 0 }; }); this.left = 0; }
  hit(...g) { g.forEach((x, i) => { this.m[i].b += x * (1 + 0.3 * rnd()); }); this.left = 0.15; }
  run(L, R, g) { if (this.left <= 0) return; this.left -= N / this.sr; for (const o of this.m) { for (let i = 0; i < N; i++) { const a = o.a * o.c + o.b * o.s; o.b = o.b * o.c - o.a * o.s; o.a = a; L[i] += a * g; R[i] += a * g * 0.85; } if (this.left <= 0) o.a = o.b = 0; } }
}

const buf = () => new Float32Array(N);
export class Clavinet extends Engine {
  constructor(sr) {
    super(sr); this.strings = Array.from({ length: 60 }, (_, i) => new Strand(sr, 29 + i)); this.act = []; this.stamp = 0; this.dirty = true; this.held = new Set(); this.lean = { bend: 0, press: 0, mute: -1 }; this.U = new Float64Array(N); this.V = new Float64Array(N); [this.A, this.B, this.M, this.L, this.R, this.S] = Array.from({ length: 6 }, buf); this.knock = new Knock(sr); this.awake = 0;
    this.mix = [0, 0]; this.volt = null; this.old = null; this.vol = 0; this.second = new Tube(); this.dc = 0; this.hp = 0; this.fade = { comp: 0, follow: 0, wah: 0, fuzz: 0, phaser: 0, swirl: 0, echo: 0 }; this.squeeze = 0; this.env = 0; this.sweep = 0; this.tread = 0.4; this.ff = new Svf(); this.wf = new Svf();
    this.fuzz = { t: [new Tube(), new Tube()], hp: new Biquad(), mid: new Biquad(), lp: new Biquad(), low: new Biquad() }; this.ph = { z: new Float64Array(6), p: 0, f: 0 }; this.chorus = new Chorus(sr); this.echo = new Echo(sr); this.tone = [0, 1, 2].map(() => new Biquad()); this.power = new Tube(); this.box = [0, 1, 2, 3].map(() => new Biquad()); this.spring = new Spring(sr); this.springs = 0; this.ht = 0; this.air = [0, 0];
  }
  changed(path) { this.stamp++; this.dirty = true; if (path === null) { this.model = MODELS[this.p.model]; this.lean.mute = this.p.mute / 10; this.vol = this.volume(); this.volt = this.old = null; this.pick(1); this.second.next(BIAS); this.dc = this.second.next(BIAS) / CLIP * 10e3 / (this.model.emitter + this.model.re); } }
  busy() { return this.act.length > 0 || this.knock.left > 0; }

  // ---------------------------------------------------------------- keys and pedals
  on(n, v) {
    const s = this.strings[n - 29]; if (!s) return; const u = clamp(v, 0.02, 1) ** [0.75, 1.1, 1.6][this.p.touch]; this.held.delete(n); if (!s.live) { this.act.push(s); s.d = 0; s.hz = 0; } if (s.seen !== this.stamp || !s.live) s.tune(this.p, this.lean.mute, this.stamp); this.aim(s); s.live = true; s.strike(u, this.p.voice.tips); this.knock.hit(0.4 * u, 0.35 * u, 0.3 * u + 0.04); this.awake = 4;
  }
  off(n) { const s = this.strings[n - 29]; if (!s?.key) return; if (this.pedal && this.p.foot.sustain) { this.held.add(n); return; } if (!s.live) { s.live = true; this.act.push(s); } s.lift(); this.knock.hit(0.05, 0.1, 0.12); }
  pedaled() { if (!this.pedal) { const h = [...this.held]; this.held.clear(); for (const n of h) this.off(n); } }
  release() { this.pedal = false; this.held.clear(); for (const s of this.strings) if (s.key) this.off(s.n); }
  /** Pitch: the tuning pins, the whammy bar some players bolt on (the bend wheel), and the finger pressing deeper after the blow. */
  aim(s) { const v = this.p.voice, { bend, press } = this.lean; s.pitch(mtof(s.n + 2 * bend + (v.tune + v.spread * s.odd[0] + (s.key ? v.press * press : 0)) / 100)); }

  // ---------------------------------------------------------------- the instrument's own electronics
  volume() { return this.p.power ? (this.p.vol / 5) ** this.model.taper : 0; }
  /**
   * The two pickup switches. C: one pickup, A the center one, B the bridge one. D: both side by side; A puts them against each other,
   * B adds them up (traced in the schematic: with A both coils run the same way, but one looks at the strings from above and one from below).
   */
  pick(k) { const { ab, cd } = this.p, goal = cd ? [ab ? 0.5 : -0.5, 0.5] : ab ? [0, 1] : [1, 0]; this.mix[0] += (goal[0] - this.mix[0]) * k; this.mix[1] += (goal[1] - this.mix[1]) * k; }
  preamp() {
    const { A, B, M, mix, model: m, sr, p } = this, a = mix[0], b = mix[1]; this.pick(0.12); const da = (mix[0] - a) / N, db = (mix[1] - b) / N; for (let i = 0; i < N; i++) M[i] = (a + da * i) * A[i] + (b + db * i) * B[i];
    if (p.voice.hum) { const g = (p.voice.hum / 10) ** 2 * m.hum * 0.004, k = 0.04 + Math.abs(mix[0] - mix[1]) * (p.cd ? 0.9 : 1) * (p.cd && p.ab ? 0 : 1); for (let i = 0; i < N; i++) { this.ht += 50 / sr; if (this.ht >= 1) this.ht -= 1; M[i] += g * (k * (sine(this.ht) + 0.5 * sine(3 * this.ht) + 0.3 * sine(5 * this.ht + 0.2) + 0.2 * sine(11 * this.ht)) + 0.5 * rnd()) * Math.min(1, this.awake); } }   // the coils that run against each other, D and B, cancel the hum
    const key = m.name + p.brilliant + p.treble + p.medium + p.soft; if (this.volt?.key !== key) { this.old = this.volt; this.volt = new Circuit(m, [p.brilliant, p.treble, p.medium, p.soft], sr, this.old); this.volt.key = key; this.turn = 0; }
    const { volt, old } = this, up = 10e3 / (m.emitter + m.re), goal = this.volume() * (p.foot.expr ? 1 : this.expr), dv = (goal - this.vol) / N, kd = reach(1 / (TAU * 12), sr); if (old) this.turn += N / sr / 0.005;
    for (let i = 0; i < N; i++) { const u = M[i]; let x = volt.next(u); if (old) { const k = clamp(this.turn + (i - N) / sr / 0.005, 0, 1); x = old.next(u) * (1 - k) + x * k; } const y = this.second.next(x * CLIP + BIAS) / CLIP * up; this.dc += (y - this.dc) * kd; this.vol += dv; M[i] = (y - this.dc) * this.vol; } if (this.turn >= 1) this.old = null;
  }

  // ---------------------------------------------------------------- pedals and amplifier
  /** Fades a pedal in or out so that its switch does not click; true while it is heard. */
  step(k) { const on = this.p[k].on, f = this.fade; f[k] += (+on - f[k]) * 0.05; if (!on && f[k] < 1e-3) f[k] = 0; return f[k] > 0; }
  /** Filters follow the settings only when one has changed. */
  settle() {
    this.dirty = false; const { p, sr } = this, a = p.amp, z = p.fuzz, small = a.sel === 2, F = this.fuzz; F.hp.set('hp', z.kind ? 90 : 220, sr); F.mid.set('peak', 620, sr, z.kind ? -4 : 3, 0.7); F.lp.set('lp', (z.kind ? 1300 : 1700) * 2 ** (z.tone * 0.24), sr); F.low.set('lp', 300, sr);
    const [low, mid, high] = this.tone; low.set('low', 130, sr, (a.bass - 5) * 2.2 + 2); mid.set('peak', small ? 700 : 480, sr, (a.mid - 5) * 1.7 - (small ? 1 : 3.5), 0.6); high.set('high', 2300, sr, (a.treble - 5) * 2.2 + (small ? 1 : 2));
    const [b0, b1, b2, b3] = this.box; if (small) { b0.set('hp', 95, sr, 0, 0.9); b1.set('peak', 160, sr, 3, 0.9); b2.set('peak', 1900, sr, 4, 0.9); b3.set('lp', 4600, sr, 0, 0.8); } else { b0.set('hp', 75, sr); b1.set('peak', 120, sr, 2, 1); b2.set('peak', 2700, sr, 4, 1); b3.set('lp', 5600, sr, 0, 0.9); }
  }
  render(L, R) {
    const p = this.p, sr = this.sr, { A, B, M, U, V, lean } = this; if (this.dirty) this.settle(); this.awake = this.act.length ? 4 : Math.max(0, this.awake - N / sr);
    const near = (k, goal, rate) => { const d = goal - lean[k]; if (!d) return false; lean[k] = Math.abs(d) < 1e-3 ? goal : lean[k] + d * reach(rate, sr, N); return true; }; const bent = near('bend', this.bend, 0.012); near('press', this.press, 0.03); if (near('mute', p.mute / 10, 0.03)) this.stamp++;
    A.fill(0); B.fill(0); let dead = false; for (const s of this.act) { if (s.seen !== this.stamp) s.tune(p, lean.mute, this.stamp); this.aim(s); s.render(A, B, U, V); if (!s.live) dead = true; } if (dead) this.act = this.act.filter((s) => s.live);
    this.preamp(); this.pedals(M); const wl = this.L, wr = this.R; if (p.amp.sel) this.speak(M, wl, wr); else { wl.set(M); wr.set(M); } this.space(wl, wr);
    const g = (p.trim ?? 1) * LOUD; for (let i = 0; i < N; i++) { wl[i] *= g; wr[i] *= g; } if (p.voice.noise) this.knock.run(wl, wr, 0.0016 * p.voice.noise ** 1.6); else this.knock.left = 0; for (let i = 0; i < N; i++) { L[i] += sat(wl[i] * 0.8) * 1.25; R[i] += sat(wr[i] * 0.8) * 1.25; }
  }
  /** Compressor, envelope filter, wah, drive, phaser, one after the other. */
  pedals(M) {
    const p = this.p, sr = this.sr, f = this.fade;
    if (this.step('comp')) { const c = p.comp, w = f.comp, up = reach(0.004, sr), down = reach(0.2, sr), th = 0.3 * 2 ** (-0.4 * c.sustain), g = 1.3 * 2 ** (0.34 * c.sustain) * (c.level / 5) ** 1.5; for (let i = 0; i < N; i++) { const a = Math.abs(M[i]); this.squeeze += (a - this.squeeze) * (a > this.squeeze ? up : down); const y = 0.6 * sat(M[i] * g * (this.squeeze > th ? (th / this.squeeze) ** 0.75 : 1) / 0.6); M[i] += (y - M[i]) * w; } }
    const up = reach(0.006, sr), down = reach(0.11, sr); for (let i = 0; i < N; i++) { const a = Math.abs(M[i]); this.env += (a - this.env) * (a > this.env ? up : down); }
    if (this.step('follow')) { const o = p.follow, w = f.follow, goal = 1 - Math.exp(-this.env * 2 ** (0.65 * o.sens - 0.6)), was = this.sweep; this.sweep += (goal - was) * 0.35; const F = (k) => Math.tan(Math.PI * Math.min(0.4 * sr, 170 * 2 ** (0.16 * o.range + (o.down ? 1 - k : k) * (2.6 + 0.12 * o.range))) / sr), g0 = F(was), dg = (F(this.sweep) - g0) / N, r = 0.75 * 2 ** (-0.3 * o.peak), q = this.ff; for (let i = 0; i < N; i++) { q.next(M[i], g0 + dg * i, r); M[i] += (q.bp * (0.5 + 0.4 * r) + q.lp * 0.55 - M[i]) * w; } }
    if (this.step('wah')) { const w = f.wah, goal = clamp((p.foot.expr ? this.expr : p.wah.pos / 10) + this.mod, 0, 1), was = this.tread; this.tread += (goal - was) * reach(0.018, sr, N); const F = (k) => Math.tan(Math.PI * 390 * 2 ** (2.5 * k) / sr), g0 = F(was), dg = (F(this.tread) - g0) / N, q = this.wf; for (let i = 0; i < N; i++) { q.next(M[i], g0 + dg * i, 0.22); M[i] += (q.bp * 0.75 + q.lp * 0.25 + 0.06 * M[i] - M[i]) * w; } }
    if (this.step('fuzz')) { const o = p.fuzz, w = f.fuzz, { t, hp, mid, lp, low } = this.fuzz, post = (o.level / 5) ** 1.5; if (o.kind) { const pre = 5 * 2 ** (0.62 * o.gain); for (let i = 0; i < N; i++) { const x = M[i], y = t[0].next(hp.next(x) * pre + 0.35) - 0.336, z = t[1].next(y * 2.6 - 0.25) + 0.245; M[i] += (lp.next(mid.next(z)) * 0.5 * post - x) * w; } } else { const pre = 2 * 2 ** (0.5 * o.gain); for (let i = 0; i < N; i++) { const x = M[i], y = (t[0].next(hp.next(x) * pre + 0.16) - 0.1586) * 0.55 + low.next(x) * 0.8; M[i] += (lp.next(mid.next(y)) * post - x) * w; } } }
    if (this.step('phaser')) { const o = p.phaser, w = f.phaser, h = this.ph; h.p = (h.p + o.speed * N / sr) % 1; const t = Math.tan(Math.PI * 560 * 2 ** (1.8 * sine(h.p)) / sr), a = (t - 1) / (t + 1), feed = 0.075 * o.feed; for (let i = 0; i < N; i++) { let x = M[i] + feed * h.f; for (let s = 0; s < 4; s++) { const y = a * x + h.z[s]; h.z[s] = x - a * y; x = y; } h.f = x; M[i] += (0.58 * (M[i] + x) - M[i]) * w; } if (Math.abs(h.f) < 1e-15) h.f = 0; }
  }
  /** The amplifier and its loudspeaker, heard a little from both sides. */
  speak(M, L, R) {
    const a = this.p.amp, small = a.sel === 2, pre = (small ? 0.9 : 0.35) * 2 ** (0.42 * a.gain) * Math.min(1, 2 * a.gain), post = (small ? 0.8 : 1.15) / pre ** 0.55, bias = small ? 0.22 : 0.08, rest = Math.tanh(bias), S = this.S; for (const q of this.tone) q.run(M); for (let i = 0; i < N; i++) S[i] = M[i] = (this.power.next(M[i] * pre + bias) - rest) * post; for (const q of this.box) q.run(M);
    L.set(M); R.set(M); const goal = (a.reverb / 10) ** 1.5 * 0.6; this.springs += (goal - this.springs) * 0.02; if (goal || this.springs > 1e-4) this.spring.run(S, L, R, this.springs);
  }
  /** Chorus or flanger and the tape echo come last, in stereo, as if mixed in later. */
  space(L, R) {
    const p = this.p, f = this.fade;
    if (this.step('swirl')) { const o = p.swirl, w = f.swirl; this.chorus.run(L, R, o.kind ? { rate: o.rate, ms: 2.6, depth: 0.5 + 0.075 * o.depth, feed: 0.075 * o.depth, wet: 0.7 * w, spread: 0.12 } : { rate: o.rate, ms: 9, depth: 0.05 + 0.04 * o.depth, wet: 0.7 * w, spread: 0.5 }); }
    if (this.step('echo')) { const o = p.echo; this.echo.run(L, R, { time: o.time, feed: o.feed * 0.088, wet: 0.095 * o.mix * f.echo, tone: 2700, low: 140, wow: 1 }); }
  }
  status() { const s = []; for (const o of this.act) if (o.level > 1e-5) s.push(o.n, +Math.min(1, (o.level * 11 * 2 ** (-0.4 * o.x)) ** 0.5).toFixed(3)); return { strings: s, wah: this.tread, sweep: this.p.follow?.down ? 1 - this.sweep : this.sweep, squeeze: this.squeeze }; }
}
