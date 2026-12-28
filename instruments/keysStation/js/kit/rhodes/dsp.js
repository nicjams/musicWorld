// The electric piano, computed: every key owns a tine, which keeps ringing until it dies or is damped, so
// striking it again adds to what is already there. A hammer with a soft tip meets the tine, the tip of the
// tine swings past its pickup, and the pickup's uneven field turns that into anything from bell to bark.
import { Biquad, Chorus, clamp, Delay, Echo, Engine, N, mtof, reach, rnd, sat, sine, Svf, TAU } from '../../dsp/common.js';
import { MODELS } from './data.js';

const LN = Math.LN10 * 3, STEPS = 4, HAMMER = 0.011, BEND = 2.2, GAIN = 3.9;                    // LN: natural log of 60 dB; hammer in kg; BEND: how the tip stiffens as it is squeezed
const shape = (b, s, x) => (Math.cosh(b * x) - Math.cos(b * x) - s * (Math.sinh(b * x) - Math.sin(b * x)));
/** A clamped rod's first three shapes at x (0 clamp, 1 tip), as a part of the tip's own movement. */
const SHAPES = [[1.8751, 0.7341], [4.6941, 1.01847], [7.8548, 0.99922]].map(([b, s]) => { const tip = shape(b, s, 1); return (x) => shape(b, s, x) / tip; });
/** Four numbers -1..1 that always belong to key n: no two tines of a real piano are quite alike. */
const quirks = (n) => { let s = 1 + n * 7919; return [0, 0, 0, 0, 0].map(() => { for (let i = 0; i < 3; i++) s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; }); };

/** One tine with its tone bar, hammer, damper and pickup. Modes: tine, tone bar (nearly the same pitch, so they beat), and two overtones. */
class Tine {
  constructor(sr, n) {
    this.sr = sr; this.n = n; this.x = n - 60; this.odd = quirks(n); this.q = new Float64Array(4); this.p = new Float64Array(4); this.w = new Float64Array(4); this.push = new Float64Array(4); this.lose = new Float64Array(4);
    this.c = new Float64Array(4); this.s = new Float64Array(4); this.c4 = new Float64Array(4); this.s4 = new Float64Array(4); this.rate = new Float64Array(4); this.key = false; this.damp = 1; this.live = false; this.hit = false; this.level = 0; this.seen = -1;
    const f = mtof(n), long = 0.87 * Math.sqrt(1.345 / f), at = 0.17 + 0.07 * clamp((100 - n) / 72, 0, 1), mass = 0.0267 * long / 4 * (1 + 1.3 * clamp((76 - n) / 48, 0, 1) ** 1.5); this.at = SHAPES.map((g) => g(at)); this.mass = mass;   // 1.9 mm steel wire, thicker at the root, which counts most in the bass; the tuning spring shortens it
  }
  /** Take over the settings: pitch, losses, tip hardness and where the tip stands before its pickup. */
  tune(p, m, bend, stamp) {
    this.seen = stamp; const { x, odd, sr } = this, v = p.voice, wear = v.wear / 10, f = mtof(this.n + (p.tune + v.spread * odd[0]) / 100 + bend), up = clamp((this.n - 28) / 72, 0, 1), bar = clamp(v.bar * 0.032 * (1 + 0.4 * wear * odd[4]), 0, 0.5);
    const hz = [f, f + (0.25 + 0.55 * Math.abs(odd[1])) * (odd[1] < 0 ? -1 : 1) * (0.7 + 0.6 * up), f * (7.11 - 0.8 * up) * (1 + 0.012 * odd[2]), f * (20.25 - 2.6 * up) * (1 + 0.015 * odd[3])];
    const ring = 2 ** (3 - 0.04 * x - 0.00035 * x * x), t60 = [ring * (0.8 + 0.03 * v.bar), ring * 1.15, 1.05 * m.bell * 2 ** (-0.04 * x), 0.36 * m.bell * 2 ** (-0.04 * x)];
    for (let i = 0; i < 4; i++) {
      const ok = hz[i] < 0.44 * sr, w = TAU * hz[i], g = this.at[Math.max(0, i - 1)] * (i === 0 ? 1 - bar : i === 1 ? bar : 1); this.w[i] = w; this.push[i] = ok ? g / this.mass / w : 0; this.lose[i] = LN / t60[i]; if (!ok) this.q[i] = this.p[i] = 0;
      this.c[i] = Math.cos(w / sr); this.s[i] = Math.sin(w / sr); this.c4[i] = Math.cos(w / sr / STEPS); this.s4[i] = Math.sin(w / sr / STEPS);
    }
    this.felt = LN / (0.12 * 2 ** (-x / 40) * 2 ** ((6 - v.damper * (1 - 0.5 * wear * Math.max(0, odd[1]))) / 2)); this.was = -1;
    const T = 0.0034 * 2 ** (-(this.n - 28) * m.even / 15) * m.tip * 2 ** (-(v.tips - 5 + 2 * wear * odd[2]) * 0.24), deep = T * 2 / 2.9; this.stiff = 0.5 * HAMMER * 4 * (BEND + 1) / deep ** (BEND + 1);   // so that a blow at 2 m/s lasts T seconds
    const gap = clamp(v.gap * (1 + 0.45 * wear * odd[3]) * (1.12 - 0.24 * up), 0.35, 4); const low = 1 - up; this.off = (v.timbre + 0.08) * (1 + 1.1 * low * low) + 0.7 * wear * odd[4]; this.wide = 1000 / ((0.8 + 0.8 * gap) * (1 + 0.9 * low * low)); this.gain = (2.6 / (1 + gap)) ** 2 * sr / 3400 * 2 ** (GAIN * low) * 0.5; this.flux = undefined;
  }
  strike(speed) { this.live = this.hit = true; this.t = 0; this.v = speed; this.h = this.bend(); }
  /** How far the tine is from rest where the hammer meets it. */
  bend() { const { q, at } = this; return at[0] * (q[0] + q[1]) + at[1] * q[2] + at[2] * q[3]; }
  /** Adds a block to out. lift: how far the pedal holds the damper away. */
  render(out, X, lift) {
    const { q, p, c, s, rate, w, sr } = this, goal = this.key ? 0 : 1 - lift; this.damp += (goal - this.damp) * (goal > this.damp ? 0.05 : 0.16); if (Math.abs(goal - this.damp) < 1e-3) this.damp = goal;
    if (this.damp !== this.was) { for (let i = 0; i < 4; i++) rate[i] = Math.exp(-(this.lose[i] + this.damp ** 3 * this.felt * (i > 1 ? 1.5 : 1)) / sr); if (goal > this.damp && this.was >= 0) { const a = Math.hypot(q[0], p[0]) * 0.006 * (1 - this.damp); p[2] += a * rnd(); p[3] += 0.4 * a * rnd(); } this.was = this.damp; }   // the felt lands on a moving tine and makes it chirp
    if (this.flux === undefined) { const y = (q[0] + q[1] + q[2] + q[3] + this.off * 0.001) * this.wide; this.flux = (1 + y * y) ** -1.5; }
    if (this.hit) this.contact(X); else {
      X.fill(0); for (let m = 0; m < 4; m++) { let a = q[m], b = p[m]; if (a === 0 && b === 0) continue; const C = c[m] * rate[m], S = s[m] * rate[m]; for (let i = 0; i < N; i++) { const d = a * C + b * S; b = b * C - a * S; a = d; X[i] += a; } if ((Math.abs(a) + Math.abs(b)) * w[m] < 2e-6) a = b = 0; q[m] = a; p[m] = b; }
    }
    // the coil's voltage is how fast the magnetic flux changes: a plain difference, which also keeps the overtones below the audible limit
    const { wide, gain } = this, off = this.off * 0.001; let f = this.flux;
    for (let i = 0; i < N; i++) { const y = (X[i] + off) * wide, k = 1 / (1 + y * y), g = k * Math.sqrt(k); out[i] += (f - g) * gain; f = g; } this.flux = f;
    this.level = (Math.abs(q[0]) + Math.abs(p[0]) + Math.abs(q[1]) + Math.abs(p[1])); if (!this.hit && q[0] === 0 && q[1] === 0 && q[2] === 0 && q[3] === 0) { this.live = false; }
  }
  /** While hammer and tine touch, both are followed in quarter samples. */
  contact(X) {
    const { q, p, c4, s4, push, at, w, stiff } = this, dt = 1 / this.sr / STEPS;
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < STEPS; k++) {
        const d = this.h - this.bend(); let F = 0; if (d > 0) { const u = at[0] * (p[0] * w[0] + p[1] * w[1]) + at[1] * p[2] * w[2] + at[2] * p[3] * w[3]; F = Math.max(0, stiff * d ** BEND * (1 + 0.28 * (this.v - u))); }
        this.v -= F / HAMMER * dt; this.h += this.v * dt; for (let m = 0; m < 4; m++) { const b = p[m] + push[m] * F * dt, a = q[m]; q[m] = a * c4[m] + b * s4[m]; p[m] = b * c4[m] - a * s4[m]; }
      }
      X[i] = q[0] + q[1] + q[2] + q[3];
    }
    if ((this.t += N / this.sr) > 0.02 || (this.v < 0 && this.h < -0.002)) this.hit = false;       // the hammer has fallen back
  }
}

/** A tube's soft limit without audible aliasing: the average of tanh over each step of the wave. */
class Tube {
  constructor() { this.x = 0; this.f = 0; }
  next(x) { const a = Math.abs(x), f = a + Math.log1p(Math.exp(-2 * a)) - Math.LN2, d = x - this.x, y = Math.abs(d) < 1e-4 ? Math.tanh((x + this.x) / 2) : (f - this.f) / d; this.x = x; this.f = f; return y; }
}
/** Two springs in a tank. Chains of all-pass filters make the highs arrive late, which is the drip of a spring. */
class Spring {
  constructor(sr) { this.k = clamp(Math.round(sr / 12000), 1, 8); this.lines = [[0.0331, 0.62], [0.0413, 0.66]].map(([t, a]) => ({ d: new Delay(sr * 0.06), t: t * sr, a, z: new Float64Array(22 * 8), lp: 0, hp: 0, back: 0 })); this.i = 0; this.dc = 0; this.kl = 1 - Math.exp(-TAU * 4200 / sr); this.kh = 1 - Math.exp(-TAU * 160 / sr); }
  run(x, L, R, gain) {
    const K = this.k; for (let n = 0; n < N; n++) {
      this.dc += (x[n] - this.dc) * this.kh; const inp = x[n] - this.dc; for (let j = 0; j < 2; j++) {
        const l = this.lines[j], z = l.z, a = l.a; let u = inp + l.back; for (let s = 0; s < 22; s++) { const at = s * 8 + this.i, y = z[at] - a * u; z[at] = u + a * y; u = y; }
        l.lp += (u - l.lp) * this.kl; l.d.push(l.lp); l.back = -0.86 * l.d.at(l.t); const o = l.back * gain; if (j) { L[n] += 0.35 * o; R[n] += o; } else { L[n] += o; R[n] += 0.35 * o; }
      } this.i = (this.i + 1) % K;
    }
  }
}
/** What the player hears of the action itself: keys landing, dampers and pedal. */
class Knock {
  constructor(sr) { this.m = [[84, 0.11], [205, 0.07], [660, 0.03]].map(([f, t]) => { const r = Math.exp(-LN / t / sr); return { c: Math.cos(TAU * f / sr) * r, s: Math.sin(TAU * f / sr) * r, a: 0, b: 0 }; }); this.left = 0; }
  hit(...g) { g.forEach((x, i) => { this.m[i].b += x * (1 + 0.3 * rnd()); }); this.left = 0.3; }
  run(L, R, g, sr) { if (this.left <= 0) return; this.left -= N / sr; for (const o of this.m) for (let i = 0; i < N; i++) { const a = o.a * o.c + o.b * o.s; o.b = o.b * o.c - o.a * o.s; o.a = a; L[i] += a * g; R[i] += a * g * 0.8; } if (this.left <= 0) for (const o of this.m) o.a = o.b = 0; }
}

const buf = () => new Float32Array(N), taper = (v) => (v / 7) ** 1.8;
export class Rhodes extends Engine {
  constructor(sr) {
    super(sr); this.tines = Array.from({ length: 128 }, (_, n) => new Tine(sr, n)); this.act = []; this.stamp = 0; this.lift = 0; this.held = 0; this.X = new Float64Array(N); this.M = buf(); this.A = buf(); this.B = buf(); this.S = buf(); this.knock = new Knock(sr);
    this.lp = [0, 0]; this.hp = 0; this.on1 = { comp: 0, wah: 0, drive: 0, phaser: 0, chorus: 0, echo: 0, vib: 0 }; this.now = { vol: 0, hp: 0, trem: 0, vib: 0, spring: 0 }; this.eq = [new Biquad(), new Biquad()]; this.comp = 0; this.wahE = 0; this.wahF = new Svf(); this.wahP = 0; this.tube = new Tube(); this.dl = [new Biquad(), new Biquad(), new Biquad()];
    this.ph = { z: new Float64Array(4), p: 0, f: 0 }; this.chorus = new Chorus(sr); this.echo = new Echo(sr); this.vp = 0; this.vl = this.vr = 1; this.tp = 0; this.tg = 1; this.amp = [0, 1].map(() => ({ tone: [0, 1, 2, 3].map(() => new Biquad()), tube: new Tube(), box: [0, 1, 2, 3].map(() => new Biquad()) })); this.spring = new Spring(sr); this.rear = [new Delay(sr * 0.03), new Delay(sr * 0.03)]; this.rl = [0, 0]; this.dirty = true;
  }
  changed(path) { this.stamp++; this.dirty = true; if (path === null) { this.model = MODELS[this.p.model]; this.now.vol = this.volume(); } if (path === 'model') this.model = MODELS[this.p.model]; }
  busy() { return this.act.length > 0 || this.knock.left > 0; }

  // ---------------------------------------------------------------- keys and pedal
  on(n, v) {
    const t = this.tines[n]; if (!t) return; if (t.seen !== this.stamp) t.tune(this.p, this.model, this.held, this.stamp); const u = clamp(v, 0.01, 1) ** [1.15, 1.6, 2.15][this.p.touch]; t.key = true; if (!t.live) { t.damp = 0; this.act.push(t); } t.strike(0.16 + 2.9 * this.model.span * u);
    this.knock.hit(0.5 * u, 0.35 * u, 0.25 * u + 0.03);
  }
  off(n) { const t = this.tines[n]; if (!t?.key) return; t.key = false; this.knock.hit(0.05, 0.12, 0.08); }
  release() { for (const t of this.tines) t.key = false; this.lift = 0; this.pedal = false; }
  /** The pedal may stop half way, where the felts only brush the tines. */
  control(k, v) { if (k === 'sustain') { const was = this.lift; this.lift = clamp((v - 0.25) / 0.45, 0, 1); if (!was !== !this.lift) this.knock.hit(0.35, 0.12, 0.04); } super.control(k, v); }

  // ---------------------------------------------------------------- sound
  volume() { return taper(this.p.vol); }
  /** Filters follow the settings only when one has changed. */
  settle() {
    this.dirty = false; const p = this.p, sr = this.sr, a = p.amp, cab = a.sel === 2; this.eq[0].set('low', 140, sr, p.bass * 1.3); this.eq[1].set('high', 1900, sr, p.treble * 1.4);
    this.dl[0].set('hp', 260, sr); this.dl[1].set('lp', 1100 * 2 ** (p.drive.tone * 0.28), sr); this.dl[2].set('lp', 420, sr);
    for (const { tone, box } of this.amp) {
      tone[0].set('low', 110, sr, (a.bass - 5) * 2.2 + 2); tone[1].set('peak', 480, sr, (a.mid - 5) * 1.7 - 4, 0.6); tone[2].set('high', 2400, sr, (a.treble - 5) * 2.2 + 2.5); tone[3].set('high', 1500, sr, a.bright ? 7 - 0.6 * a.vol : 0);
      if (cab) { box[0].set('hp', 55, sr); box[1].set('peak', 125, sr, 3, 0.9); box[2].set('peak', 1700, sr, 2.5, 0.8); box[3].set('lp', 5200, sr, 0, 0.75); } else { box[0].set('hp', 78, sr); box[1].set('peak', 130, sr, 2.5, 1); box[2].set('peak', 2600, sr, 4.5, 1); box[3].set('lp', 5400, sr, 0, 0.9); }
    }
  }
  /** Fades a pedal in or out so that its switch does not click; true while it is heard. */
  step(k) { const on = k === 'vib' ? this.p.vib.on && this.model.suit : this.p[k].on; this.on1[k] += ((on ? 1 : 0) - this.on1[k]) * 0.05; if (!on && this.on1[k] < 1e-3) this.on1[k] = 0; return this.on1[k] > 0; }
  render(L, R) {
    const p = this.p, sr = this.sr, { M, X, now, model } = this, bend = this.bend * 2; if (this.dirty) this.settle(); if (bend !== this.held) { this.held = bend; this.stamp++; }
    M.fill(0); let dead = false; for (const t of this.act) { if (t.seen !== this.stamp) t.tune(p, model, bend, this.stamp); t.render(M, X, this.lift); if (!t.live) dead = true; } if (dead) this.act = this.act.filter((t) => t.live);
    // the front: a bare volume control and bass cut on a Stage, a preamp on a Suitcase
    const vol = (this.volume() * this.expr - now.vol) / N, passive = !model.suit, k1 = reach(1 / (TAU * (passive ? 5000 : 7500)), sr), cut = passive ? 24 * 2 ** ((10 - p.boost) * 0.42) : 18, k2 = reach(1 / (TAU * cut), sr);
    for (let i = 0; i < N; i++) { now.vol += vol; this.lp[0] += (M[i] - this.lp[0]) * k1; this.lp[1] += (this.lp[0] - this.lp[1]) * Math.min(1, k1 * 2.2); this.hp += (this.lp[1] - this.hp) * k2; M[i] = (this.lp[1] - this.hp) * now.vol; } if (!passive) { this.eq[0].run(M); this.eq[1].run(M); }
    this.pedals(M); const { A, B } = this; A.set(M); B.set(M);
    if (this.step('chorus')) { const w = this.on1.chorus, c = p.chorus; this.chorus.run(A, B, { rate: c.rate, ms: 8.5, depth: 0.06 + 0.045 * c.depth, wet: 0.72 * w, spread: 0.5 }); }
    if (this.step('echo')) { const e = p.echo, w = this.on1.echo; this.echo.run(A, B, { time: e.time, feed: e.feed * 0.088, wet: 0.095 * e.mix * w, tone: 2800, low: 130, wow: 1, ratio: 1 }); }
    if (this.step('vib')) this.pan(A, B); else this.vl = this.vr = 1;
    if (p.amp.sel) this.speak(A, B); const g = (p.trim ?? 1) * 0.36; for (let i = 0; i < N; i++) { L[i] += A[i]; R[i] += B[i]; } if (p.voice.noise) this.knock.run(L, R, 0.012 * p.voice.noise ** 1.5 / g / 4, sr); else this.knock.left = 0;
    for (let i = 0; i < N; i++) { L[i] = sat(L[i] * g * 0.8) * 1.25; R[i] = sat(R[i] * g * 0.8) * 1.25; }
  }
  /** Compressor, wah, overdrive and phaser, one after the other. */
  pedals(M) {
    const p = this.p, sr = this.sr, on = this.on1;
    if (this.step('comp')) { const c = p.comp, w = on.comp, up = reach(0.003, sr), down = reach(0.28, sr), th = 0.32 * 2 ** (-0.42 * c.sustain), g = 1.4 * 2 ** (0.37 * c.sustain) * (c.level / 5) ** 1.5; for (let i = 0; i < N; i++) { const a = Math.abs(M[i]); this.comp += (a - this.comp) * (a > this.comp ? up : down); const y = 0.55 * sat(M[i] * g * (this.comp > th ? (th / this.comp) ** 0.72 : 1) / 0.55); M[i] += (y - M[i]) * w; } }
    if (this.step('wah')) { const o = p.wah, w = on.wah, up = reach(0.012, sr), down = reach(0.16, sr); for (let i = 0; i < N; i++) { const a = Math.abs(M[i]); this.wahE += (a - this.wahE) * (a > this.wahE ? up : down); } const goal = o.auto ? 1 - Math.exp(-this.wahE * 1.1 * 2 ** (0.55 * o.sens - 1)) : clamp(o.pos / 10 + this.mod, 0, 1); this.wahP += (goal - this.wahP) * (o.auto ? 0.3 : 0.03); const g = Math.tan(Math.PI * 380 * 2 ** (2.55 * this.wahP) / sr), f = this.wahF; for (let i = 0; i < N; i++) { f.next(M[i], g, 0.24); M[i] += (f.bp * 0.95 + f.lp * 0.3 + 0.08 * M[i] - M[i]) * w; } }
    if (this.step('drive')) { const o = p.drive, w = on.drive, pre = 1.5 * 2 ** (0.5 * o.gain), post = 0.95 * (o.level / 5) ** 1.5, [hp, lp, low] = this.dl; for (let i = 0; i < N; i++) { const x = M[i], y = (this.tube.next(hp.next(x) * pre + 0.18) - 0.178) * 0.72 + low.next(x) * 1.1; M[i] += (lp.next(y) * post - x) * w; } }
    if (this.step('phaser')) { const o = p.phaser, w = on.phaser, h = this.ph; h.p = (h.p + o.speed * N / sr) % 1; const tri = h.p < 0.5 ? 4 * h.p - 1 : 3 - 4 * h.p, t = Math.tan(Math.PI * 620 * 2 ** (1.75 * Math.sin(tri * 1.4)) / sr), a = (t - 1) / (t + 1), feed = o.color ? 0.62 : 0.12; for (let i = 0; i < N; i++) { let x = M[i] + feed * h.f; for (let s = 0; s < 4; s++) { const y = a * x + h.z[s]; h.z[s] = x - a * y; x = y; } h.f = x; M[i] += (0.56 * (M[i] + x) - M[i]) * w; } }
  }
  /** The Suitcase's vibrato, which passes the sound from side to side: round with the older lamps, squarer with the later ones. */
  pan(A, B) {
    const v = this.p.vib, d = 0.092 * v.depth * this.on1.vib, late = this.model.rail === 'sliders'; this.vp = (this.vp + v.speed * N / this.sr) % 1; const m = late ? 0.5 + 0.5 * Math.tanh(2.4 * sine(this.vp)) : (0.5 + 0.5 * sine(this.vp)) ** 1.25, up = 1 + 0.42 * d, l = (1 - d * m) * up, r = (1 - d * (1 - m)) * up, a = (l - this.vl) / N, b = (r - this.vr) / N;
    for (let i = 0; i < N; i++) { A[i] *= this.vl += a; B[i] *= this.vr += b; }
  }
  /** The amplifier and its loudspeakers. */
  speak(A, B) {
    const a = this.p.amp, sr = this.sr, twin = a.sel === 1, pre = twin ? 0.2 * 2 ** (0.58 * a.vol) * Math.min(1, 2 * a.vol) : 0.9, post = twin ? 1.05 : 1.15, S = this.S;
    if (twin) { this.tp = (this.tp + a.speed * N / sr) % 1; const goal = 1 - 0.085 * a.trem * (0.5 + 0.5 * sine(this.tp)) ** 0.8; this.now.trem = (goal - this.tg) / N; } S.fill(0);
    for (let c = 0; c < 2; c++) {
      const x = c ? B : A, q = this.amp[c]; if (twin) for (const f of q.tone) f.run(x); let g = this.tg; const dg = twin ? this.now.trem : 0; for (let i = 0; i < N; i++) { const y = (q.tube.next(x[i] * pre + 0.12) - 0.1194) * post; g += dg; S[i] += y * 0.5; x[i] = twin ? y * g : y; } if (c && twin) this.tg = g;
      for (const f of q.box) f.run(x);
    }
    if (twin && (a.reverb > 0 || this.now.spring > 1e-4)) { this.now.spring += ((a.reverb / 10) ** 1.5 * 0.75 - this.now.spring) * 0.02; this.spring.run(S, A, B, this.now.spring); }
    if (!twin) { const [r, s] = this.rear, k = reach(1 / (TAU * 1700), sr); for (let i = 0; i < N; i++) { r.push(A[i]); s.push(B[i]); this.rl[0] += (s.at(sr * 0.0087) - this.rl[0]) * k; this.rl[1] += (r.at(sr * 0.0117) - this.rl[1]) * k; A[i] += 0.34 * this.rl[0]; B[i] += 0.34 * this.rl[1]; } }   // two of the four speakers face away and come back from the wall
  }
  status() { const t = []; for (const o of this.act) if (o.level > 2e-6) t.push(o.n, +Math.min(1, (o.level * 1000 / (6 * 2 ** (-o.x / 14))) ** 0.6).toFixed(3)); return { tines: t, lift: this.lift, pan: [this.vl, this.vr], wah: this.wahP, trem: this.tg, squeeze: this.comp }; }
}
