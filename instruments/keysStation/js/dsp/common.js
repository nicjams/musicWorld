// Building blocks shared by the four sound engines. Plain code without imports from the page, so the
// same files run in the browser's audio thread and in node, where the tests listen to them.
export const N = 16;                                       // everything is computed in blocks of this many samples
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
export const db = (x) => 10 ** (x / 20);
export const mix = (a, b, k) => a + (b - a) * k;
/** A smooth limiter: nearly tanh, and exact at the ends. */
export const sat = (x) => (x < -3 ? -1 : x > 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x));
const TS = 4096, SINE = new Float32Array(TS + 1); for (let i = 0; i <= TS; i++) SINE[i] = Math.sin(TAU * i / TS);
/** sin(2 pi p) for any p. */
export const sine = (p) => { p = (p - Math.floor(p)) * TS; const i = p | 0; return SINE[i] + (SINE[i + 1] - SINE[i]) * (p - i); };
let seed = 22222; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;   // -1 .. 1
/** How far a one-pole filter moves in n samples toward its goal, for a time constant in seconds. */
export const reach = (sec, sr, n = 1) => 1 - Math.exp(-n / Math.max(1e-6, sec * sr));

/** Delay, attack, hold, decay, sustain, release. Times in seconds; slope: what the sustain does (-1 falls, 1 rises). */
export class Env {
  constructor(sr) { this.sr = sr; this.v = 0; this.stage = 0; this.left = 0; this.set(0.005, 0.2, 1, 0.1); }
  set(a, d, s, r, delay = 0, hold = 0, slope = 0, loop = false, fast = false) {
    if (a !== this.A) { this.A = a; this.ka = reach(a / 1.5, this.sr); } if (d !== this.D) { this.D = d; this.kd = reach(d / 4.5, this.sr); } if (r !== this.R) { this.R = r; this.kr = reach(r / 4.5, this.sr); }
    this.s = s; this.delay = delay; this.hold = hold; this.slope = slope; this.ks = slope ? reach(12 * (1 - Math.abs(slope)) ** 2 + 0.05, this.sr) : 0; this.loop = loop; this.fast = fast; this.level = undefined;
  }
  on(reset = false) { if (reset) this.v = 0; this.held = this.s; this.stage = this.delay > 0 ? 1 : 2; this.left = this.delay * this.sr; }
  off() { if (this.stage) this.stage = 6; }
  kill() { this.stage = 0; this.v = 0; }
  next() {
    switch (this.stage) {
      case 0: return 0;
      case 1: if (--this.left <= 0) this.stage = 2; return this.v;
      case 2: this.v += (1.285 - this.v) * this.ka; if (this.v >= 1) { this.v = 1; this.stage = this.hold > 0 ? 3 : 4; this.left = this.hold * this.sr; } return this.v;
      case 3: if (--this.left <= 0) this.stage = 4; return this.v;
      case 4: this.v += (this.s - this.v) * this.kd; if (Math.abs(this.v - this.s) < (this.loop ? 0.02 : 0.0008)) { if (this.loop) { this.on(); } else { this.stage = 5; this.held = this.s; } } return this.v;
      case 5: if (this.slope) this.held += ((this.slope > 0 ? 1 : 0) - this.held) * this.ks; else this.held += (this.s - this.held) * 0.002; this.v += (this.held - this.v) * 0.01; return this.v;
      default: this.v += (-0.0004 - this.v) * this.kr; if (this.v <= 0) { this.v = 0; this.stage = 0; } return this.v;
    }
  }
  /** The value after a whole block. */
  block() { let v = 0; for (let i = 0; i < N; i++) v = this.next(); return v; }
}

export const LFO_SHAPES = ['tri', 'square', 'saw', 'ramp', 'random', 'sine', 'glide'];
/** One low-frequency oscillator, stepped once per block. */
export class Lfo {
  constructor(sr) { this.sr = sr; this.p = Math.random(); this.a = rnd(); this.b = rnd(); }
  reset(p = 0) { this.p = p; }
  step(hz, shape, contour = 0) {
    this.p += hz * N / this.sr; if (this.p >= 1) { this.p -= Math.floor(this.p); this.a = this.b; this.b = rnd(); } let p = this.p;
    if (contour) { const m = 0.5 + 0.49 * contour; p = p < m ? 0.5 * p / m : 0.5 + 0.5 * (p - m) / (1 - m); }
    switch (shape) { case 'tri': return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4; case 'square': return p < 0.5 ? 1 : -1; case 'saw': return 1 - 2 * p; case 'ramp': return 2 * p - 1; case 'random': return this.a; case 'glide': return this.a + (this.b - this.a) * p * p * (3 - 2 * p); default: return sine(p); }
  }
}

/**
 * An analog-style oscillator without audible aliasing: every jump of the wave is rounded over the two
 * samples around it. w runs triangle (0), sawtooth (1), square (2), narrow pulse (3).
 */
export class Osc {
  constructor() { this.p = Math.random(); this.z = 0; this.wrapped = -1; }
  shape(p, w, pw) {
    const tri = p < 0.5 ? 4 * p - 1 : 3 - 4 * p, saw = 2 * p - 1;
    if (w <= 0) return tri; if (w < 1) return tri + (saw - tri) * w; const sq = p < pw ? 1 : -1; if (w < 2) return saw + (sq - saw) * (w - 1); return sq;
  }
  /** dt: turns per sample; sync: when another oscillator restarted this one, as a fraction of a sample ago, or -1. */
  next(dt, w, pw, sync = -1) {
    let out = this.z, z = 0, p = this.p + dt; this.wrapped = -1; const s = w < 1 ? Math.max(0, w) : w < 2 ? 2 - w : 0, q = w > 1 ? Math.min(1, w - 1) : 0;
    const jump = (h, d) => { const e = 1 - d; out += h * 0.5 * d * d; z -= h * 0.5 * e * e; };   // d: how long ago, in samples
    if (sync >= 0) { const at = p - sync * dt, a = this.shape(at - Math.floor(at), w, pw); p = sync * dt; jump(this.shape(0, w, pw) - a, sync); }
    else {
      if (q && this.p < pw && p >= pw) jump(-2 * q, (p - pw) / dt);
      if (p >= 1) { p -= 1; const d = p / dt; this.wrapped = d; jump(2 * q - 2 * s, d); if (q && p >= pw) jump(-2 * q, (p - pw) / dt); }
    }
    this.p = p; this.z = z + this.shape(p, w, pw); return out;
  }
}

/** Four-pole ladder. Resonance k: 4 and up rings by itself. Taps after 1 to 4 poles. */
export class Ladder {
  constructor() { this.a = this.b = this.c = this.d = 0; }
  static g(hz, sr) { return Math.tan(Math.PI * Math.min(0.46, hz / sr)); }
  next(x, g, k, poles) {
    const G = g / (1 + g), h = 1 / (1 + g), S = ((this.a * G + this.b) * G + this.c) * G * h + this.d * h;
    let u = sat((x * (1 + 0.45 * k) - k * S) / (1 + k * G * G * G * G)), v, y1, y2, y3, y4;
    v = (u - this.a) * G; y1 = v + this.a; this.a = y1 + v; v = (y1 - this.b) * G; y2 = v + this.b; this.b = y2 + v;
    v = (y2 - this.c) * G; y3 = v + this.c; this.c = y3 + v; v = (y3 - this.d) * G; y4 = v + this.d; this.d = y4 + v;
    return poles === 4 ? y4 : poles === 3 ? y3 : poles === 2 ? y2 : y1;
  }
}
/** Two-pole filter with low, band and high outputs. */
export class Svf {
  constructor() { this.a = this.b = 0; this.lp = this.bp = this.hp = 0; }
  next(x, g, r) { const h = 1 / (1 + g * (g + r)); this.hp = (x - (r + g) * this.a - this.b) * h; const v = g * this.hp; this.bp = v + this.a; this.a = this.bp + v; const u = g * this.bp; this.lp = u + this.b; this.b = u + this.lp; return this.lp; }
}

/** Second-order equalizer bands (after the well-known audio EQ cookbook). */
export class Biquad {
  constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.type = ''; this.f = this.gain = this.q = 0; }
  set(type, f, sr, gain = 0, q = 0.7) {
    if (type === this.type && f === this.f && gain === this.gain && q === this.q) return this; this.type = type; this.f = f; this.gain = gain; this.q = q;
    const A = 10 ** (gain / 40), w = TAU * Math.min(0.49 * sr, f) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), r = 2 * Math.sqrt(A) * al; let b0, b1, b2, a0, a1, a2;
    if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
    else if (type === 'low') { b0 = A * (A + 1 - (A - 1) * c + r); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - r); a0 = A + 1 + (A - 1) * c + r; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - r; }
    else if (type === 'high') { b0 = A * (A + 1 + (A - 1) * c + r); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - r); a0 = A + 1 - (A - 1) * c + r; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - r; }
    else if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  next(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
  run(b) { for (let i = 0; i < N; i++) b[i] = this.next(b[i]); }
}

export class Delay {
  constructor(size) { let n = 2; while (n < size) n *= 2; this.b = new Float32Array(n); this.m = n - 1; this.i = 0; }
  push(x) { this.i = (this.i + 1) & this.m; this.b[this.i] = x; }
  at(d) { const k = d | 0, f = d - k, a = this.b[(this.i - k) & this.m]; return a + (this.b[(this.i - k - 1) & this.m] - a) * f; }
}

// ---------------------------------------------------------------- effects, stereo, on blocks L and R
export const smooth = (sr, sec = 0.03) => reach(sec, sr, N);
/** One to four moving taps: chorus, flanger, and the thick ensemble of a string machine. */
export class Chorus {
  constructor(sr) { this.sr = sr; this.l = new Delay(sr * 0.06); this.r = new Delay(sr * 0.06); this.p = 0; this.fl = this.fr = 0; }
  run(L, R, { rate = 0.6, depth = 0.5, ms = 12, feed = 0, wet = 0.5, spread = 0.25, voices = 1 }) {
    const d0 = ms * this.sr / 1000, dd = d0 * 0.75 * depth, dp = rate / this.sr, g = 1 / Math.sqrt(voices);
    for (let i = 0; i < N; i++) {
      this.p += dp; if (this.p >= 1) this.p -= 1; this.l.push(L[i] + this.fl * feed); this.r.push(R[i] + this.fr * feed); let a = 0, b = 0;
      for (let v = 0; v < voices; v++) { const q = v / voices; a += this.l.at(d0 + dd * sine(this.p + q)); b += this.r.at(d0 + dd * sine(this.p + q + spread)); }
      this.fl = a * g; this.fr = b * g; L[i] = L[i] * (1 - 0.5 * wet) + this.fl * wet; R[i] = R[i] * (1 - 0.5 * wet) + this.fr * wet;
    }
  }
}
export class Phaser {
  constructor(sr) { this.sr = sr; this.z = [new Float32Array(16), new Float32Array(16)]; this.p = 0; this.f = [0, 0]; }
  /** vibe: the stages are staggered and there is a little pitch movement, like the old light-bulb pedal. */
  run(L, R, { rate = 0.5, depth = 0.8, stages = 4, freq = 700, feed = 0.3, wet = 0.5, spread = 0.25, vibe = false }) {
    this.p = (this.p + rate * N / this.sr) % 1;
    for (let c = 0; c < 2; c++) {
      const b = c ? R : L, z = this.z[c], m = sine(this.p + c * spread), base = freq * 2 ** (depth * 2.2 * (vibe ? m * Math.abs(m) ** 0.3 : m)); let f = this.f[c]; const A = [];
      for (let s = 0; s < stages; s++) { const g = Math.tan(Math.PI * Math.min(0.45, base * (vibe ? [0.35, 1.6, 0.7, 3.4][s & 3] : 1) / this.sr)); A.push((g - 1) / (g + 1)); }
      for (let i = 0; i < N; i++) { let x = b[i] + f * feed; const dry = b[i]; for (let s = 0; s < stages; s++) { const y = A[s] * x + z[s]; z[s] = x - A[s] * y; x = y; } f = x; b[i] = dry * (1 - wet) + x * wet; }
      this.f[c] = Math.abs(f) < 1e-15 ? 0 : f;
    }
  }
}
/** Echoes. Changing the time bends the pitch for a moment, as tape would. */
export class Echo {
  constructor(sr) { this.sr = sr; this.l = new Delay(sr * 2.1); this.r = new Delay(sr * 2.1); this.t = 0; this.dl = this.dr = this.hl = this.hr = 0; this.p = 0; }
  run(L, R, { time = 0.35, feed = 0.35, wet = 0.3, tone = 6000, pong = false, ratio = 1, low = 80, wow = 0, dry = 1 }) {
    const goal = clamp(time, 0.001, 2) * this.sr; if (!this.t) this.t = goal; const c = 1 - Math.exp(-TAU * tone / this.sr), h = 1 - Math.exp(-TAU * low / this.sr);
    for (let i = 0; i < N; i++) {
      this.t += (goal - this.t) * 0.0004; this.p += 0.7 / this.sr; const t = this.t * (1 + wow * 0.002 * sine(this.p)), a = this.l.at(t), b = this.r.at(t * ratio);
      this.dl += (a - this.dl) * c; this.dr += (b - this.dr) * c; this.hl += (this.dl - this.hl) * h; this.hr += (this.dr - this.hr) * h; const fa = this.dl - this.hl, fb = this.dr - this.hr;
      if (pong) { this.l.push(sat((L[i] + R[i]) * 0.5 + fb * feed)); this.r.push(sat(fa)); } else { this.l.push(sat(L[i] + fa * feed)); this.r.push(sat(R[i] + fb * feed)); }
      L[i] = L[i] * dry + fa * wet; R[i] = R[i] * dry + fb * wet;
    }
  }
}
/** A room: eight delay lines feeding each other, slowly moving so no tone rings out. */
export class Reverb {
  constructor(sr) {
    this.sr = sr; this.len = [1117, 1277, 1493, 1621, 1847, 2053, 2297, 2539].map((n) => n * sr / 44100); this.d = this.len.map((n) => new Delay(n * 2.4 + 64)); this.f = new Float32Array(8); this.h = new Float32Array(8); this.v = new Float32Array(8); this.g = new Float64Array(8); this.t = new Float64Array(8); this.pre = new Delay(sr * 0.2); this.p = 0;
    this.ap = [142, 107, 379, 277].map((n) => ({ d: new Delay(n * 1.2 * sr / 44100 + 8), n: n * sr / 44100 }));
  }
  /** Adds the room's sound for the given input block. size 0.5 .. 2, time in seconds. */
  run(inp, L, R, { size = 1, time = 2, damp = 5500, pre = 0.01, gain = 1, low = 120 }) {
    const c = 1 - Math.exp(-TAU * damp / this.sr), h = 1 - Math.exp(-TAU * low / this.sr), v = this.v, { g, t, len } = this; for (let k = 0; k < 8; k++) g[k] = 10 ** (-3 * len[k] * size / this.sr / time); this.p += 0.31 * N / this.sr; if (this.p > 1) this.p -= 1;
    for (let k = 0; k < 8; k++) t[k] = len[k] * size + 6 * sine(this.p + k / 8); const pd = pre * this.sr;
    for (let i = 0; i < N; i++) {
      this.pre.push(inp[i]); let x = this.pre.at(pd); for (const a of this.ap) { const z = a.d.at(a.n), y = z - 0.6 * x; a.d.push(x + 0.6 * y); x = y; }
      let sum = 0; for (let k = 0; k < 8; k++) { const y = this.d[k].at(t[k]); this.f[k] += (y - this.f[k]) * c; this.h[k] += (this.f[k] - this.h[k]) * h; v[k] = (this.f[k] - this.h[k]) * g[k]; sum += v[k]; }
      sum *= 0.25; for (let k = 0; k < 8; k++) this.d[k].push(x * (k & 1 ? -0.35 : 0.35) + v[(k + 1) & 7] - sum); L[i] += gain * (v[0] + v[2] + v[4] - v[6]); R[i] += gain * (v[1] + v[3] - v[5] + v[7]);
    }
  }
}
/** Keeps loud passages in line; amount 0 .. 1. */
export class Comp {
  constructor(sr) { this.sr = sr; this.e = 0; }
  run(L, R, amount) { const a = reach(0.004, this.sr), r = reach(0.12, this.sr), th = db(-8 - 26 * amount), up = db(3 + 13 * amount); for (let i = 0; i < N; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); this.e += (x - this.e) * (x > this.e ? a : r); const g = up * (this.e > th ? (th / this.e) ** (0.45 + 0.4 * amount) : 1); L[i] *= g; R[i] *= g; } }
}

/** What every engine shares: its settings, the held keys and the pedals. */
export class Engine {
  constructor(sr) { this.sr = sr; this.p = {}; this.bend = 0; this.mod = 0; this.press = 0; this.expr = 1; this.pedal = false; this.bpm = 120; }
  load(p) { this.p = p; this.changed?.(null); }
  set(path, v) { const k = path.split('.'); let o = this.p; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; this.changed?.(path, v); }
  control(k, v) { if (k === 'bend') this.bend = v; else if (k === 'mod') this.mod = v; else if (k === 'press') this.press = v; else if (k === 'expr') this.expr = v; else if (k === 'sustain') { this.pedal = v > 0.5; this.pedaled?.(); } else this.other?.(k, v); }
}

/** Runs an engine from a list of timed events; used by the audio thread and by the tests. */
export class Host {
  constructor(engine) { this.e = engine; this.q = []; this.quiet = 0; this.l = new Float32Array(N); this.r = new Float32Array(N); this.peak = 0; }
  push(ev) { const q = this.q; let i = q.length; while (i && q[i - 1].t > ev.t) i--; q.splice(i, 0, ev); }
  /** Forget what is still to come and let go of all keys. */
  flush() {
    // An immediate patch can still be queued when Stop arrives before the first render.
    for (const event of this.q) if (event.k === 'load' && event.t === 0) this.apply(event);
    this.q.length = 0;
    this.e.release();
  }
  apply(ev) {
    const e = this.e; this.quiet = 0;
    if (ev.k === 'on') e.on(ev.n, ev.v); else if (ev.k === 'off') e.off(ev.n); else if (ev.k === 'touch') e.touch?.(ev.n, ev.pitch, ev.y, ev.z); else if (ev.k === 'ctl') e.control(ev.c, ev.v); else if (ev.k === 'set') e.set(ev.path, ev.v); else if (ev.k === 'load') e.load(ev.p);
  }
  process(L, R, time) {
    const dt = N / this.e.sr;
    for (let o = 0; o < L.length; o += N) {
      while (this.q.length && this.q[0].t <= time + o / this.e.sr + dt / 2) this.apply(this.q.shift());
      if (this.quiet > 4 && !this.e.busy()) { this.e.idle?.(); L.fill(0, o, o + N); R.fill(0, o, o + N); continue; }
      this.l.fill(0); this.r.fill(0); this.e.render(this.l, this.r); let top = 0;
      for (let i = 0; i < N; i++) { let a = this.l[i], b = this.r[i]; if (!(Math.abs(a) < 40)) { a = this.l[i] = 0; this.sick = (this.sick || 0) + 1; } if (!(Math.abs(b) < 40)) { b = 0; this.sick = (this.sick || 0) + 1; } top = Math.max(top, Math.abs(a), Math.abs(b)); L[o + i] = a; R[o + i] = b; }
      this.peak = Math.max(this.peak, top); this.quiet = top < 2e-5 ? this.quiet + dt : 0;
    }
  }
}

/**
 * Turns held keys into a rhythm. o: mode (0 up, 1 down, 2 up and down, 3 as played, 4 random, 5 chord), octaves,
 * steps [{ at, len, v }] and their total length in steps, res (quarter notes per step), len (note length factor), swing 0.5 .. 0.75, hold.
 */
export class Arpeggio {
  constructor(sr, play, stop) { this.sr = sr; this.play = play; this.stop = stop; this.keys = []; this.list = []; this.t = 0; this.i = 0; this.n = 0; this.on = []; this.step = -1; }
  press(n, v, hold) { if (hold && !this.keys.length) this.list = []; if (!this.list.length) { this.t = 0; this.i = 0; this.n = 0; } this.keys = this.keys.filter((k) => k !== n); this.keys.push(n); this.list = this.list.filter((k) => k.n !== n); this.list.push({ n, v }); }
  lift(n, hold) { this.keys = this.keys.filter((k) => k !== n); if (!hold) this.list = this.list.filter((k) => k.n !== n); }
  clear() { this.keys = []; this.list = []; this.quiet(); }
  quiet() { for (const x of this.on) this.stop(x.n); this.on = []; this.step = -1; }
  run(o, bpm) {
    const dt = N / this.sr, beat = 60 / bpm; for (const x of this.on) x.t -= dt; const done = this.on.filter((x) => x.t <= 0); if (done.length) { this.on = this.on.filter((x) => x.t > 0); for (const x of done) this.stop(x.n); }
    if (!this.list.length) { this.step = -1; return; } this.t -= dt; if (this.t > 0) return; const s = o.steps[this.i % o.steps.length], sorted = o.mode === 3 ? this.list : [...this.list].sort((a, b) => a.n - b.n); let seq = [];
    for (let k = 0; k < o.octaves; k++) for (const x of sorted) seq.push({ n: x.n + 12 * k, v: x.v }); if (o.mode === 1) seq.reverse(); if (o.mode === 2 && seq.length > 2) seq = [...seq, ...seq.slice(1, -1).reverse()];
    let now; if (s.n) now = s.n.map((n) => ({ n, v: 1 })); else if (o.mode === 5) { const oc = this.n % o.octaves; now = sorted.map((x) => ({ n: x.n + 12 * oc, v: x.v })); } else now = [o.mode === 4 ? seq[Math.floor((rnd() * 0.5 + 0.5) * seq.length * 0.9999)] : seq[this.n % seq.length]];
    this.n++; this.step = s.at; const next = o.steps[(this.i + 1) % o.steps.length], gap = (next.at - s.at + (this.i % o.steps.length === o.steps.length - 1 ? o.length : 0)) * o.res, sw = (at) => (at & 1 ? (o.swing - 0.5) * 2 * o.res : 0);
    this.t += Math.max(0.01, gap + sw(next.at) - sw(s.at)) * beat; this.i++; for (const x of now) { for (const y of this.on) if (y.n === x.n) this.stop(y.n); this.on = this.on.filter((y) => y.n !== x.n); this.play(x.n, clamp(x.v * (0.4 + 0.6 * s.v), 0.05, 1)); this.on.push({ n: x.n, t: Math.max(0.01, s.len * o.res * beat * o.len) }); }
  }
}
/** The bent curves shared by filter saturation and distortion effects. d: drive 0 .. 1. */
export function bend(type, x, d, st) {
  switch (type) {
    case 1: x *= 1 + 3 * d; return sat(x) ; case 2: x *= 1 + 7 * d; return sat(x + 0.12 * x * x) ; case 3: x *= 1 + 14 * d; return sat(sat(x) * 1.6) ; case 4: x *= 1 + 30 * d; return x / (0.25 + Math.abs(x)) * 0.9; case 5: x *= 1 + 24 * d; return x < -0.9 ? -0.9 : x > 0.9 ? 0.9 : x;
    case 6: return sine(x * (0.16 + 1.5 * d)); case 7: { const y = x * (1 - d) + (Math.abs(x) * 2 - 0.5) * d; return y; } case 8: { const q = 2 ** (12 - 10.5 * d); return Math.round(x * q) / q; }
    case 9: st.t += 1; if (st.t >= 1 + 60 * d * d) { st.t = 0; st.h = x; } return st.h; case 10: st.l += (x - st.l) * (1 - d) ** 2.2 * 0.95 + (x - st.l) * 0.004; return st.l; case 11: st.l += (x - st.l) * d * d * 0.6; return x - st.l;
  }
  return x;
}
