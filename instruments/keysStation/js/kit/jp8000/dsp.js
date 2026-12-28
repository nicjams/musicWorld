// The Roland JP-8000: eight voices shared by two parts, each part with its own patch, tone control,
// delay and chorus; an arpeggiator, a phrase on every key (RPS) and recorded slider movements (Motion).
// What is known of the original is followed: the super saw's detune and mix curves and its high-pass
// that follows the pitch (measured by Adam Szabo), the ranges and routings of the owner's manual. The
// times of its envelopes, the triangle modulation and the feedback oscillator are our own reading.
import { Biquad, clamp, Delay, Engine, Env, mtof, N, Phaser, reach, rnd, sat, sine, Svf, TAU } from '../../dsp/common.js';
import { BAR, BEATS, KEYS, MOTIONS, MOVES, params, phrase, QUANTS, SYNCS, TICKS } from './data.js';

const X = Object.fromEntries(KEYS.map((k, i) => [k, i])), LO = KEYS.map((k) => params['u.' + k].min), HI = KEYS.map((k) => params['u.' + k].max);
const EASED = MOVES.filter((k) => k !== 'rng').map((k) => X[k]);   // these glide to a new value, so that no step is heard
const attack = (x) => 0.0015 * 2 ** (x / 10), fall = (x) => 0.003 * 2 ** (x / 10.2), rate = (x) => 0.05 * 2 ** (x / 13.6);
const pit = (a, most) => Math.sign(a) * (a / 64) ** 2 * most;
/** Szabo's measurements: how far the super saw's detune slider spreads the saws, and how loud its mix makes them. */
export const spread = (x) => (((((((((((10028.7312891634 * x - 50818.8652045924) * x + 111363.4808729368) * x - 138150.6761080548) * x + 106649.6679158292) * x - 53046.9642751875) * x + 17019.951858008) * x - 3425.0836591318) * x + 404.2703938388) * x - 24.1878824391) * x + 0.6717417634) * x + 0.0030115596);
export const SAWS = [-0.11002313, -0.06288439, -0.01952356, 0, 0.01991221, 0.06216538, 0.10745242];
const middle = (x) => 0.99785 - 0.55366 * x, sides = (x) => 0.044372 + 1.2841 * x - 0.73764 * x * x;

/** A jump rounded over four samples (a cubic B-spline): what is left of it y samples away. Keeps even the highest saws clean. */
const round = (y) => { if (y >= 1) { y = 2 - y; y *= y; return y * y / 24; } return 0.5 + y * (-2 / 3 + y * y * (1 / 3 - y / 8)); };
/** Saw, square, triangle and modulated triangle, two samples late. a shapes the wave. */
class Wave {
  constructor() { this.p = Math.random(); this.z0 = this.z1 = this.z2 = 0; this.wrapped = -1; }
  shape(p, kind, a) {
    if (kind === 0) return 2 * p - 1 + (a ? a * sine(p) : 0); if (kind === 1) return p < a ? 1 : -1; const t = p < 0.5 ? 4 * p - 1 : 3 - 4 * p; if (kind === 2) return a ? t * (1 - a) + a * sine(t * (0.25 + 0.5 * a)) : t;
    const u = (1.5 + 0.3 * a) * t + 0.5 * a; return u > 1 ? u - 2 : u < -1 ? u + 2 : u;   // a triangle too tall for its space comes in again at the other side
  }
  /** dt: turns per sample; sync: how long ago (in samples) this wave was made to start again, or -1. */
  next(dt, kind, a, sync = -1) {
    let out = this.z0, near = this.z1, now = this.z2, soon = 0; const was = this.p; let p = was + dt; this.wrapped = -1; const jump = (h, d) => { out += h * round(2 - d); near += h * round(1 - d); now -= h * round(d); soon -= h * round(1 + d); };
    if (sync >= 0) { const at = p - sync * dt; jump(this.shape(0, kind, a) - this.shape(at - Math.floor(at), kind, a), sync); p = sync * dt; }
    else {
      if (kind === 1 && was < a && p >= a) jump(-2, (p - a) / dt);
      if (kind === 3) { const g = 1.5 + 0.3 * a, o = 0.5 * a, s = 4 * g * dt, u = g * (was < 0.5 ? 4 * was - 1 : 3 - 4 * was) + o, q = p >= 1 ? p - 1 : p, v = g * (q < 0.5 ? 4 * q - 1 : 3 - 4 * q) + o; for (const e of ENDS) if ((u > e) !== (v > e)) jump(v > e ? -2 : 2, Math.min(1, Math.abs(v - e) / s)); }
      if (p >= 1) { p -= 1; const d = p / dt; this.wrapped = d; if (kind === 0) jump(-2, d); else if (kind === 1) { jump(2, d); if (p >= a) jump(-2, (p - a) / dt); } }
    }
    this.p = p; this.z0 = near; this.z1 = now + this.shape(p, kind, a); this.z2 = soon; return out;
  }
}
const ENDS = [1, -1];

class Voice {
  constructor(sr) {
    this.sr = sr; this.m = new Float32Array(KEYS.length); this.ae = new Env(sr); this.fe = new Env(sr); this.pe = new Env(sr); this.o1 = new Wave(); this.o2 = new Wave(); this.saws = new Float64Array(7); this.buf = new Float32Array(N); this.wr = new Float32Array(N);
    this.hp = new Svf(); this.nf = new Svf(); this.f1 = new Svf(); this.f2 = new Svf(); this.loop = new Delay(sr / 14); this.bf = new Svf(); this.n = this.pitch = 60; this.k = 0; this.t = 0; this.amp = this.g = this.b = this.x1 = this.x2 = 0; this.wait = false; this.down = false; this.age = 0; this.part = null;
  }
  get live() { return this.ae.stage > 0 || this.wait; }
  begin(part, n, vel, from, age) {
    const fresh = !this.live; this.part = part; this.n = n; this.pitch = from; this.age = age; this.down = true; this.wait = false; this.force(vel); if (fresh) { this.amp = 0; this.g = 0; for (const f of [this.hp, this.nf, this.f1, this.f2, this.bf]) f.a = f.b = f.bp = 0; for (let i = 0; i < 7; i++) this.saws[i] = Math.random(); this.loop.b.fill(0); }
  }
  /** How hard: 0 is the standard force (80), 1 the hardest, -1 the softest. */
  force(vel) { const v = this.part.b[X.vel] ? vel * 127 : 80; this.k = v > 80 ? (v - 80) / 47 : (v - 80) / 80; }
  strike(amp = true, filter = true) { this.t = 0; this.pe.on(true); if (filter) this.fe.on(); if (amp) this.ae.on(); }
  off() { this.down = this.wait = false; this.ae.off(); this.fe.off(); }

  render(out, e) {
    const q = this.part, m = this.m, sr = this.sr, kind = q.b[X.wave]; for (let i = 0; i < m.length; i++) { const v = q.c[i] + this.k * q.vd[i]; m[i] = v < LO[i] ? LO[i] : v > HI[i] ? HI[i] : v; }
    this.t += N / sr; const fade = m[X.lf] < 1 ? 1 : Math.min(1, this.t / (0.02 * 2 ** (m[X.lf] / 14))), l1 = q.l1 * fade, l2 = q.l2, dest = m[X.dest];
    this.ae.set(attack(m[X.aA]), fall(m[X.aD]), m[X.aS] / 127, fall(m[X.aR])); this.fe.set(attack(m[X.fA]), fall(m[X.fD]), m[X.fS] / 127, fall(m[X.fR])); this.pe.set(attack(m[X.oA]), fall(m[X.oD]), 0, 0.05); const fe = this.fe.block(), pe = this.pe.block();
    if (this.pitch !== this.n) { this.pitch += (this.n - this.pitch) * reach(0.003 * 2 ** (m[X.pt] / 15), sr, N); if (Math.abs(this.n - this.pitch) < 0.003) this.pitch = this.n; }
    // pitch of both oscillators, and how much the second shakes the first
    const note = this.pitch + q.shift, mod = pit(m[X.olfo], 12) * l1 + pit(m[X.oenv], 48) * pe, base = note + q.bend + pit(m[X.l2p], 12) * l2, n1 = base + (dest === 0 ? mod : 0), rng = Math.round(m[X.rng]), far = Math.abs(rng) > 24, n2 = base + (dest < 2 ? mod : 0) + (far ? Math.sign(rng) * 24 + m[X.fine] * 0.48 : rng + m[X.fine] / 100);
    const xm = clamp(m[X.xmod] + (dest === 2 ? 2 * (m[X.olfo] * l1 + m[X.oenv] * pe) : 0), 0, 127) / 127, cross = kind !== 0 && kind !== 2 ? 7 * xm * xm : 0, d1 = clamp(mtof(n1) / sr, 1e-6, 0.45), d2 = clamp(mtof(n2) / sr, 1e-6, 0.45);
    const k1 = m[X.c1] / 127, k2 = m[X.c2] / 127, buf = this.buf, wr = this.wr, sync = q.b[X.sync]; let w = 0, a = 0;
    if (kind === 0) this.superSaw(d1, k1, k2); else if (kind === 2) this.noise(k1, k2, n1); else if (kind === 3) this.feedback(d1, clamp(k1, 0, 1), k2);
    else { const s = clamp(k1 + (kind === 4 ? 0 : k2 * l1), 0, 1); if (kind === 1) { w = 3; a = s; } else if (kind === 4) { w = 1; a = clamp(0.5 + 0.47 * k1 + 0.47 * k2 * l1, 0.03, 0.97); } else if (kind === 5) a = s < 0.063 ? (s - 0.063) * 6 : 1.46 * (s - 0.063); else { w = 2; a = s; } }
    const o2w = q.b[X.o2w], w2 = o2w === 0 ? 1 : o2w === 1 ? 0 : 2, a2 = o2w === 0 ? clamp(0.5 + 0.47 * m[X.pw] / 127 + 0.47 * m[X.pwm] / 127 * l1, 0.03, 0.97) : 0, ready = kind === 0 || kind === 2 || kind === 3, ring = q.b[X.ring], bal = m[X.bal] / 64, g1 = Math.min(1, Math.max(0, 2 - bal)), g2 = Math.min(1, bal), one = g1 > 0.001 || ring || sync, two = g2 > 0.001 || cross > 0;
    // filter: the cutoff is a note, 64 an octave above middle C; one step is a semitone
    const G = Math.tan(Math.PI * Math.min(0.46 * sr, mtof(8 + m[X.cut] + (note - 60) * m[X.key] / 32 + 2 * m[X.fenv] * fe + m[X.flfo] * l1 + m[X.l2f] * l2)) / sr); if (!this.g) this.g = G; const dg = (G - this.g) / N, steep = q.b[X.slope], type = q.b[X.type], r = m[X.res] / 127, ra = 1.848 - 0.7 * r, rb = (steep ? 0.765 : 1.414) * (1 - r) ** 2.4 - 0.012 * r, inp = 1 / (1 + r), f1 = this.f1, f2 = this.f2;
    const level = (m[X.lvl] / 127) ** 1.5 * (q.b[X.pan] === 0 ? swell(m[X.alfo], l1) : 1) * swell(m[X.l2a], l2); let g = this.g, y2 = this.b;
    for (let i = 0; i < N; i++) {
      let x1 = 0; if (ready) x1 = buf[i]; else if (one) { x1 = this.o1.next(cross ? clamp(d1 * (1 + cross * y2), 1e-6, 0.45) : d1, w, a); wr[i] = this.o1.wrapped; }
      if (two) y2 = this.o2.next(d2, w2, a2, sync && kind !== 2 ? wr[i] : -1); const x0 = (x1 * g1 + (ring ? x1 * y2 * 1.3 : y2) * g2) * inp * 0.5, x = 1.45 * this.x1 - 0.225 * (x0 + this.x2); this.x2 = this.x1; this.x1 = x0;   // gives back the treble the rounding took
      g += dg; const rn = rb + 0.35 * f2.bp * f2.bp; let y;   // a loud resonance damps itself, so it can ring forever without running away
      if (steep) { f1.next(x, g, ra); y = type === 2 ? f1.lp : type === 1 ? f1.bp * ra : f1.hp; } else y = x;
      f2.next(y, g, rn); y = type === 2 ? f2.lp : type === 1 ? f2.bp * (rn + 0.25) : f2.hp;
      this.amp += (this.ae.next() * level - this.amp) * e.soft; out[i] += y * this.amp;
    }
    this.g = G; this.b = y2;
  }
  superSaw(dt, k1, k2) {
    const b = this.buf, s = this.saws, y = spread(k1), wr = this.wr, gm = middle(k2) * 0.75, gs = sides(k2) * 0.75; b.fill(0);
    for (let j = 0; j < 7; j++) {
      const h = Math.min(0.45, dt * (1 + SAWS[j] * y)), k = j === 3 ? gm : gs, inv = 1 / h; let p = s[j];
      for (let i = 0; i < N; i++) { p += h; if (p >= 1) p -= 1; let v = 2 * p - 1; if (p < 2 * h) v += 2 * round(p * inv); else if (p > 1 - 2 * h) v -= 2 * round((1 - p) * inv); if (j === 3) wr[i] = p < h ? p * inv : -1; b[i] += v * k; }
      s[j] = p;
    }
    const g = Math.tan(Math.PI * dt), f = this.hp; for (let i = 0; i < N; i++) { f.next(b[i], g, 1.414); b[i] = f.hp; }
  }
  noise(k1, k2, n) { const g = Math.tan(Math.PI * Math.min(0.46 * this.sr, mtof(8 + 127 * k1 + n - 60)) / this.sr), r = 1.6 * (1 - k2) ** 2.2 + 0.004, k = Math.min(3, 0.9 + 0.35 / Math.sqrt(r)) * (1 - k2) + k2 * 0.09 / Math.sqrt(r * Math.min(1, g)), f = this.nf, b = this.buf; for (let i = 0; i < N; i++) b[i] = sat(f.next(rnd(), g, r) * k); }
  /** A string and its amplifier: a saw rings a loop one period long, and a band-pass in the loop chooses which harmonic howls. */
  feedback(dt, k1, k2) {
    const b = this.buf, h = 1 + 8 * k1 * k1 + 1.2 * k1, g = Math.tan(Math.PI * Math.min(0.4, dt * h)), len = Math.max(2, 1 / dt - 1), amt = 1.9 * k2, f = this.bf, dry = 0.75 * (1 - 0.72 * k2), wr = this.wr;
    for (let i = 0; i < N; i++) { const s = this.o1.next(dt, 0, 0); wr[i] = this.o1.wrapped; f.next(this.loop.at(len), g, 0.55); const y = sat(s * 0.4 + amt * f.bp * 0.55 * 1.05); this.loop.push(y); b[i] = s * dry + y * (0.35 + 0.65 * k2); }
  }
}
/** The loudness an LFO leaves over: full at its top; a negative depth turns it around. */
const swell = (a, l) => 1 - Math.abs(a) / 64 * (0.5 - 0.5 * Math.sign(a) * l);

/**
 * The chorus section. voices, turns per second, sweep and middle in ms, feedback, and for the last column how high the
 * effect starts in Hz. Phasers: stages, speed, sweep, feedback, middle in Hz.
 */
const CH = [[3, 0.32, 5, 14, 0, 0], [2, 0.75, 3, 11, 0, 0], [3, 2.9, 0.9, 9, 0, 0], [2, 0.45, 1.6, 8, 0, 1100], [1, 0.11, 1.8, 2.6, 0.55, 0], [1, 0.19, 3.6, 4.2, 0.82, 0], [1, 1.3, 0.9, 1.6, 0.6, 0], { stages: 8, rate: 0.12, depth: 0.85, feed: 0.55, freq: 800 }, { stages: 12, rate: 0.17, depth: 1.05, feed: 0.8, freq: 1100 }, { stages: 6, rate: 2.2, depth: 0.55, feed: 0.4, freq: 900 }, [1, 0, 0, 3.4, 0.86, 0], [1, 0, 0, 7.9, 0.86, 0]];
const LONG = [0.625, 0.625, 0.156, 0.156, 1.25];

class Part {
  constructor(sr, id) {
    this.sr = sr; this.id = id; const f = () => new Float32Array(KEYS.length); this.b = f(); this.c = f(); this.vd = f(); this.rib = f(); this.out = new Float32Array(N); this.L = new Float32Array(N); this.R = new Float32Array(N); this.held = []; this.last = 60; this.l1 = this.l2 = 0; this.p1 = Math.random(); this.p2 = 0; this.hold = rnd(); this.shift = this.bend = 0; this.ribBend = 0;
    this.lo = new Biquad(); this.hi = new Biquad(); this.d = new Delay(sr * 1.3); this.dn = 0; this.damp = 0; this.cl = new Delay(sr * 0.04); this.cr = new Delay(sr * 0.04); this.cp = 0; this.fl = this.fr = this.hl = this.hr = 0; this.ph = new Phaser(sr); this.pl = this.pr = 1; this.A = new Float32Array(N); this.B = new Float32Array(N); this.quiet = 9; this.wet = this.cw = 0;
  }
  load(p) { KEYS.forEach((k, i) => { this.b[i] = +(p[k] ?? params['u.' + k].def); }); this.assign(p); this.c.set(this.b); }
  assign(p) { for (const k of KEYS) { this.vd[X[k]] = p.vd?.[k] || 0; this.rib[X[k]] = p.rib?.[k] || 0; } this.ribBend = p.rib?.bend || 0; }
  /** The settings as they stand in this block: motion, pedal and ribbon included. */
  update(e, touched) {
    const { b, c } = this, bpm = e.bpmNow, rib = touched ? e.ribbon : 0; e.goal.set(b); if (e.p.motion && e.main === this) for (const t of e.tracks) if (!t.free) e.goal[t.i] = t.v; if (touched && e.footI >= 0) e.goal[e.footI] = LO[e.footI] + (HI[e.footI] - LO[e.footI]) * e.expr;
    if (rib) for (let i = 0; i < c.length; i++) e.goal[i] = clamp(e.goal[i] + rib * this.rib[i], LO[i], HI[i]);
    for (let i = 0; i < c.length; i++) if (!GLIDES[i]) c[i] = e.goal[i]; for (const i of EASED) c[i] += (e.goal[i] - c[i]) * e.ease;
    const s = SYNCS[b[X.ls]][1]; this.p1 += (s ? bpm / 60 / s : rate(c[X.lr])) * N / this.sr; if (this.p1 >= 1) { this.p1 -= Math.floor(this.p1); this.hold = rnd(); } const p = this.p1, w = b[X.lw];
    this.l1 = w === 0 ? (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4) : w === 1 ? 1 - 2 * p : w === 2 ? (p < 0.5 ? 1 : -1) : this.hold;
    this.p2 = (this.p2 + rate(c[X.l2r]) * N / this.sr) % 1; const t = this.p2; this.l2 = touched ? e.lever * (t < 0.25 ? 4 * t : t < 0.75 ? 2 - 4 * t : 4 * t - 4) : 0; if (!e.lever) this.p2 = 0;
    const turn = touched ? clamp(e.bend + rib * this.ribBend, -1, 1) : 0; this.bend = turn * (turn > 0 ? b[X.bu] : b[X.bd]); this.shift = 12 * (b[X.oct] + e.kbd) + b[X.tr] + e.tune + (e.p.mode === 1 ? (this.id === 'u' ? 1 : -1) * e.p.detune / 200 : 0);
  }
  /** Tone control, delay, chorus, pan; the plain signal goes around the chorus as in the manual's drawing. */
  effects(e, L, R) {
    const { c, b, out, sr } = this, bpm = e.bpmNow; let top = 0; for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(out[i])); this.quiet = top > 1e-6 ? 0 : this.quiet + N / sr; if (this.quiet > 12) return;
    const bs = Math.round(c[X.bass]) / 64 * 13, tr = Math.round(c[X.treb]) / 64 * 13; if (bs) this.lo.set('low', 180, sr, bs).run(out); if (tr) this.hi.set('high', 3800, sr, tr).run(out);
    const l = this.L, r = this.R, A = this.A, B = this.B, type = b[X.dT], most = LONG[type], beat = SYNCS[b[X.ds]][1], goal = Math.min(most, beat ? beat * 60 / bpm : 0.001 + most * (c[X.dt] / 127) ** 1.6) * sr, fb = (c[X.df] / 127) * 0.96, dw = (c[X.dl] / 127) ** 1.3 * 0.9, pan = type < 3; if (!this.dn) this.dn = goal;
    for (let i = 0; i < N; i++) { this.dn += (goal - this.dn) * 0.0006; this.wet += (dw - this.wet) * 0.002; const one = this.d.at(this.dn), two = pan ? this.d.at(2 * this.dn - 1) : one; this.damp += ((pan ? two : one) - this.damp) * 0.55; this.d.push(sat(out[i] + this.damp * fb)); const x = this.wet * one, y = this.wet * two; l[i] = out[i] + (type === 1 ? y : x); r[i] = out[i] + (type === 1 ? x : y); }
    const cw = (c[X.cl] / 127) ** 1.2; if (cw > 0.001 || this.cw > 0.001) {
      const q = CH[b[X.cT]], k = b[X.cs], hz = k === SYNCS.length ? rate(c[X.lr]) : k ? bpm / 60 / SYNCS[k][1] : 0;
      if (q.stages) { A.set(l); B.set(r); this.ph.run(A, B, { ...q, rate: hz || q.rate, wet: 0.5 }); for (let i = 0; i < N; i++) { this.cw += (cw - this.cw) * 0.002; l[i] += (A[i] * 1.25 - l[i]) * this.cw; r[i] += (B[i] * 1.25 - r[i]) * this.cw; } }
      else {
        const [voices, spd, sweep, mid, feed, low] = q, d0 = mid * sr / 1000, dd = sweep * sr / 1000 * (q === CH[0] ? 1 : 0.95), dp = (spd && hz ? hz : spd) / sr, gain = 0.95 / Math.sqrt(voices), h = low ? 1 - Math.exp(-TAU * low / sr) : 0;
        for (let i = 0; i < N; i++) {
          this.cp += dp; if (this.cp >= 1) this.cp -= 1; this.cl.push(l[i] + this.fl * feed); this.cr.push(r[i] + this.fr * feed); let x = 0, y = 0; for (let v = 0; v < voices; v++) { const t = this.cp + v / voices; x += this.cl.at(Math.max(1, d0 + dd * sine(t))); y += this.cr.at(Math.max(1, d0 + dd * sine(t + (voices === 1 ? 0.12 : 0.28)))); }
          this.fl = sat(x * gain); this.fr = sat(y * gain); if (h) { this.hl += (x - this.hl) * h; this.hr += (y - this.hr) * h; x -= this.hl; y -= this.hr; } this.cw += (cw - this.cw) * 0.002; const dry = 1 - 0.3 * this.cw, w = this.cw * gain * (spd ? 1 : 0.7); l[i] = l[i] * dry + x * w; r[i] = r[i] * dry + y * w;
        }
      }
    }
    const at = e.p.out ? 0 : clamp((b[X.pan] === 1 ? c[X.alfo] / 64 * this.l1 : b[X.pan] === 2 ? c[X.alfo] / 63.5 : 0) + e.pan, -1, 1), pl = Math.min(1, 1 - at), pr = Math.min(1, 1 + at);
    for (let i = 0; i < N; i++) { this.pl += (pl - this.pl) * 0.006; this.pr += (pr - this.pr) * 0.006; if (e.p.out) { const x = 0.5 * (l[i] + r[i]); if (this.id === 'l') L[i] += x; else R[i] += x; } else { L[i] += l[i] * this.pl; R[i] += r[i] * this.pr; } }
  }
}
const GLIDES = KEYS.map((_, i) => EASED.includes(i));

export class Jp8000 extends Engine {
  constructor(sr) {
    super(sr); this.v = Array.from({ length: 8 }, () => new Voice(sr)); this.u = new Part(sr, 'u'); this.l = new Part(sr, 'l'); this.main = this.u; this.goal = new Float32Array(KEYS.length); this.soft = reach(0.0009, sr); this.ease = reach(0.008, sr, N); this.age = 0;
    this.ribbon = this.lever = this.kbd = this.tune = this.pan = 0; this.footI = -1; this.synced = false; this.snap = 0; this.keys = new Map(); this.kept = new Set(); this.tracks = []; this.phrases = {}; this.motions = {}; this.rec = null; this.made = null; this.moved = null; this.dc = [0, 0, 0, 0]; this.tick = { t: 9, beat: -1, first: false };
    this.arp = { list: [], down: new Set(), on: [], i: 0, n: 0, t: 0, last: null, step: -1 }; this.rps = { key: 0, t: 0, on: [], want: 0, pat: null, down: [] }; this.mt = 0;
  }
  get bpmNow() { return this.synced ? this.bpm : this.p.tempo; }
  busy() { return this.v.some((v) => v.live) || !!this.rps.key || !!this.rec || (this.p.arp && this.arp.list.length > 0); }
  changed(path, v) {
    const p = this.p; if (path === null) { this.release(true); this.u.load(p.u); this.l.load(p.l); this.mt = 0; this.cue(); } else if (path[1] === '.') {
      const q = this[path[0]], k = path.slice(2); if (k in X) { const i = X[k], was = q.b[i]; q.b[i] = +v; if (q === this.main) this.moving(k, i, was, +v); if (k === 'mono') this.hush(q); } else q.assign(p[path[0]]);
    } else if (path === 'mode' || path === 'voices') this.release(); else if (path === 'arp' || path === 'amode' || path === 'hold') this.still(path === 'hold'); else if (path === 'motion' || path === 'mset') { this.mt = 0; this.cue(); }
    if (!path || path === 'sel' || path === 'mode') this.main = p.sel === 0 ? this.l : this.u; const f = p.foot; this.footI = f > 5 ? X[MOVES[f - 6]] : -1; this.beat = BEATS[p.beat];
  }
  other(k, v) {
    if (k === 'ribbon') this.ribbon = v; else if (k === 'sys.kbd') this.kbd = v; else if (k === 'sys.tune') this.tune = v; else if (k === 'sys.sync') this.synced = !!v; else if (k === 'sys.snap') this.snap = v; else if (k === 'sys.rps') this.phrases = v || {}; else if (k === 'sys.motions') { this.motions = v || {}; this.cue(); } else if (k === 'rec') this.record(v);
  }
  /** Which parts the lever, the ribbon and the pedal reach. */
  touched(q) { return this.p.mode === 1 || q === this.main; }

  // ---------------------------------------------------------------- keys
  on(n, vel) {
    const p = this.p, r = this.rec; if (r?.kind === 'rps' && r.state === 'erase') { r.gone.push(n); return; } if (p.again && !this.keys.size && !this.arp.down.size) this.mt = 0;
    const phrases = p.arp && p.amode === 4, all = p.mode === 0 ? [this.main] : p.mode === 1 ? [this.l, this.u] : r?.kind === 'rps' || n < p.split ? [this.l] : [this.u], auto = p.arp && r?.kind !== 'rps' ? all.filter((q) => (p.mode === 1 ? p.adest === 0 || (p.adest === 1) === (q === this.l) : p.mode === 0 || q === this.l)) : [];
    if (auto.length) { if (phrases) this.choose(n); else { const a = this.arp; if (p.hold && !a.down.size) a.list = []; if (!a.list.length) { a.t = a.i = a.n = 0; a.last = null; } a.down.add(n); a.list = a.list.filter((x) => x.n !== n); a.list.push({ n, v: vel }); a.list.sort((x, y) => x.n - y.n); } }
    const direct = all.filter((q) => !auto.includes(q)); this.kept.delete(n); if (direct.length || !this.keys.has(n)) this.keys.set(n, direct); for (const q of direct) this.start(q, n, vel); if (r?.kind === 'rps' && r.state === 'rec') this.note(n, vel);
  }
  off(n) {
    if (this.rec?.gone) this.rec.gone = this.rec.gone.filter((x) => x !== n); if (this.pedal) { this.kept.add(n); return; } const a = this.arp; if (a.down.delete(n) && !this.p.hold) a.list = a.list.filter((x) => x.n !== n);
    if (this.rps.down.includes(n)) { this.rps.down = this.rps.down.filter((x) => x !== n); if (!this.p.hold && !this.rps.down.length) this.halt(); } const d = this.keys.get(n); if (d) { this.keys.delete(n); for (const q of d) this.stop(q, n); } if (this.rec?.open) this.close(n);
  }
  pedaled() { if (!this.pedal) { for (const n of [...this.kept]) this.off(n); this.kept.clear(); } }
  release(now) { this.kept.clear(); this.keys.clear(); this.still(); for (const q of [this.u, this.l]) q.held = []; for (const v of this.v) if (v.live) { v.off(); if (now) v.ae.set(0.01, 0.01, 0, 0.004); } }
  hush(q) { q.held = []; for (const v of this.v) if (v.live && v.part === q) v.off(); }
  /** Stop what plays by itself. When only Hold went off, what the fingers still hold goes on. */
  still(kind) { const a = this.arp; if (kind && this.p.hold) return; if (kind) { a.list = a.list.filter((x) => a.down.has(x.n)); if (!this.rps.down.length) this.halt(); return; } for (const x of a.on) this.stop(x.q, x.n); a.on = []; a.list = []; a.down.clear(); a.step = -1; this.halt(); this.rps.down = []; }

  start(q, n, vel, slide = false) {
    if (this.p.trig && this.p.mode === 2 && q === this.l) { for (const v of this.v) if (v.down && v.part === this.u) { v.force(vel); v.wait = false; v.strike(this.p.tdest > 0, this.p.tdest !== 1); } return; }
    const b = q.b, lo = this.p.mode === 0 || q === this.l ? 0 : 6 - this.p.voices, hi = this.p.mode === 0 || q === this.u ? 8 : 6 - this.p.voices, mono = b[X.mono] || b[X.wave] === 3, was = q.held.length > 0, glide = slide || (b[X.porta] && (!mono || !b[X.legato] || was)); q.held = q.held.filter((x) => x !== n); q.held.push(n); let best = null;
    if (mono) for (let i = lo; i < hi; i++) { const v = this.v[i]; if (v.live && v.part === q && (!best || v.age > best.age)) { best?.off(); best = v; } }
    if (best && mono) { const tied = best.down && was && b[X.legato]; best.n = n; if (!glide) best.pitch = n; if (!tied) { best.down = true; best.age = ++this.age; best.force(vel); this.fire(best); } q.last = n; return; }
    let low = Infinity; for (let i = lo; i < hi; i++) { const v = this.v[i], s = !v.live ? -2e9 + v.age : v.down ? v.age : v.age - 1e9; if (v.live && v.part === q && v.n === n && v.down) v.off(); if (s < low) { low = s; best = v; } }
    best.begin(q, n, vel, glide ? q.last : n, ++this.age); this.fire(best); q.last = n;
  }
  /** Start the envelopes, unless Individual Trigger leaves them to the Lower keys. */
  fire(v) { const p = this.p, by = p.trig && p.mode === 2 && v.part === this.u; v.strike(!by || p.tdest === 0, !by || p.tdest === 1); if (by && p.tdest) v.wait = true; }
  stop(q, n) {
    if (this.p.trig && this.p.mode === 2 && q === this.l) { for (const v of this.v) if (v.down && v.part === this.u) { if (this.p.tdest > 0) { v.wait = true; v.ae.off(); } if (this.p.tdest !== 1) v.fe.off(); } return; }
    q.held = q.held.filter((x) => x !== n); for (const v of this.v) if (v.live && v.down && v.part === q && v.n === n) { if ((q.b[X.mono] || q.b[X.wave] === 3) && q.held.length) { v.n = q.held[q.held.length - 1]; q.last = v.n; if (!q.b[X.porta]) v.pitch = v.n; } else v.off(); }
  }

  // ---------------------------------------------------------------- arpeggiator
  parts() { const p = this.p; return p.mode === 0 ? [this.main] : p.mode === 2 ? [this.l] : p.adest === 0 ? [this.l, this.u] : [p.adest === 1 ? this.l : this.u]; }
  arpeggiate() {
    const a = this.arp, dt = N / this.sr, p = this.p; for (const x of a.on) x.t -= dt; for (const x of a.on) if (x.t <= 0) { if (x.v) { this.start(x.q, x.n, x.v); x.t = x.len; x.v = 0; } else { this.stop(x.q, x.n); x.dead = true; } } if (a.on.some((x) => x.dead)) a.on = a.on.filter((x) => !x.dead);
    if (!a.list.length) { a.step = -1; return; } a.t -= dt; if (a.t > 0) return; const [, res, s, gate = 0.92] = this.beat, len = 60 / this.bpmNow / res, i = a.i % s.length; let ch = s[i], ties = 1; while (s[(i + ties) % s.length] === '-' && ties < s.length) ties++;
    if (ch === '?') { const r = rnd(); ch = r < -0.6 ? '.' : r < 0 ? 'o' : r < 0.6 ? 'x' : 'X'; } a.t += len; a.step = i; a.i++; if (ch === '.' || ch === '-') return;
    const L = a.list, total = L.length * p.arng, dbl = p.amode === 2 && total > 2 ? 2 * total - 2 : total, hold = len * (ties - 1 + gate), play = (x, v, slide, wait = 0) => { for (const q of this.parts()) { const n = x.n + 12 * x.o; if (n > 127) continue; const same = a.on.find((y) => y.q === q && y.n === n); if (same) { this.stop(q, n); a.on = a.on.filter((y) => y !== same); } const f = clamp(x.v * v, 0.05, 1); if (wait) a.on.push({ q, n, t: wait, v: f, len: hold - wait }); else { this.start(q, n, f, slide); a.on.push({ q, n, t: hold, v: 0 }); } } };
    const pick = (k) => ({ ...L[k % L.length], o: Math.floor(k / L.length) }); if (ch === 'C' || ch === 'D') { const all = Array.from({ length: Math.min(8, total) }, (_, k) => pick(k)); if (ch === 'D') all.reverse(); all.forEach((x, k) => play(x, ch === 'C' ? 1 : 0.75, false, k * Math.min(0.014, hold / 12))); return; }
    let x; if (ch === 'b') x = pick(0); else if ((ch === 'r') && a.last) x = a.last; else { let k = a.n++ % dbl; if (p.amode === 1) k = total - 1 - k; else if (p.amode === 2 && k >= total) k = dbl - k; else if (p.amode === 3) k = Math.floor((rnd() * 0.5 + 0.5) * total * 0.9999); x = pick(k); }
    if (ch === 'r') x = { ...x, v: x.v * 0.72 }; a.last = x; play(x, { X: 1, x: 0.8, o: 0.55, s: 0.8, r: 1, b: 1 }[ch], ch === 's');
  }

  // ---------------------------------------------------------------- phrases on keys
  pattern(k) { return this.phrases[k] || phrase(k); }
  choose(n) {
    const r = this.rps; if (n === 36) { this.halt(); r.down = []; return; } if (n < 37 || n > 84) return; r.down.push(n); if (!r.key || !this.snap) this.cueUp(n); else r.want = n;
  }
  cueUp(n) { this.halt(); const r = this.rps; r.key = n; r.t = 0; r.pat = this.pattern(n); }
  halt() { const r = this.rps; for (const x of r.on) this.stop(x.q, x.n); r.on = []; r.key = 0; r.want = 0; }
  /** Plays the notes of a pattern that fall into this block. */
  run(r, pat, by) {
    const len = pat.len * BAR, a = r.t, b = a + by; for (const x of r.on) x.t -= by; for (const x of r.on) if (x.t <= 0) this.stop(x.q, x.n); if (r.on.some((x) => x.t <= 0)) r.on = r.on.filter((x) => x.t > 0);
    for (const [t, n, v, d, born] of pat.notes) if (t < len && ((t >= a && t < b) || t + len < b) && !(born > this.now)) for (const q of this.rec ? this.recParts() : this.parts()) { if (r.on.some((x) => x.q === q && x.n === n)) { this.stop(q, n); r.on = r.on.filter((x) => x.q !== q || x.n !== n); } this.start(q, n, v); r.on.push({ q, n, t: Math.max(1, d) }); }
    r.t = b >= len ? b - len : b;
  }
  recParts() { return this.p.mode === 1 ? [this.l, this.u] : this.p.mode === 2 ? [this.l] : [this.main]; }

  // ---------------------------------------------------------------- motions
  motion(slot) { return this.motions[slot] || MOTIONS[slot]; }
  /** Read the chosen motion; each setting it moves becomes a track. */
  cue() { const m = this.p.motion ? this.motion(2 * this.p.mset + this.p.motion - 1) : this.rec?.kind === 'motion' ? this.rec.data : null; this.mlen = (m?.len || 1) * BAR; this.tracks = m ? Object.entries(m.tracks).filter(([k]) => k in X).map(([k, e]) => ({ k, i: X[k], e, at: 0, v: e[1], free: false })) : []; }
  play(by) {
    this.mt += by; if (this.mt >= this.mlen) { this.mt %= this.mlen; for (const t of this.tracks) { t.at = 0; t.free = false; } }
    for (const t of this.tracks) { if (t.at && t.e[2 * t.at] > this.mt) t.at = 0; while (2 * t.at + 2 < t.e.length && t.e[2 * t.at + 2] <= this.mt) t.at++; t.v = t.e[2 * t.at + 1]; }
  }

  // ---------------------------------------------------------------- recording
  /** r: { kind: 'rps' | 'motion', key | slot, state: 'stby' | 'rec' | 'erase', len, quant, gate, metro }, or null when done. */
  record(r) {
    const was = this.rec; if (!r) { this.rec = null; for (const x of this.rps.on) this.stop(x.q, x.n); this.rps.on = []; if (was?.kind === 'motion') this.cue(); return; }
    const same = was && was.kind === r.kind && was.key === r.key && was.slot === r.slot; this.rec = { ...r, gone: [], open: same ? was.open : [], data: same ? was.data : r.kind === 'rps' ? { len: r.len, notes: this.pattern(r.key).notes.map((x) => [...x]) } : { len: r.len, tracks: { ...this.motion(r.slot).tracks } }, take: same && was.take ? was.take : null };
    if (r.clear) this.rec.data[r.kind === 'rps' ? 'notes' : 'tracks'] = r.kind === 'rps' ? [] : {}; if (this.rec.data.len !== r.len || r.clear) { this.rec.data.len = r.len; this.give(); }
    if (r.kind === 'rps') { if (!same) this.still(); if (r.state === 'rec' && was?.state !== 'erase' && was?.state !== 'rec') { this.rps.t = 0; this.now = 0; } } else { if (!same) this.mt = 0; if (r.state === 'stby') this.rec.take = null; this.cue(); }
  }
  give() { const r = this.rec; this.made = { kind: r.kind, key: r.key ?? r.slot, data: r.kind === 'rps' ? { len: r.data.len, notes: r.data.notes.map((x) => x.slice(0, 4)) } : r.data }; }
  note(n, v) {
    const r = this.rec, q = QUANTS[r.quant][1], len = r.data.len * BAR, at = this.rps.t, t = q ? Math.round(at / q) * q % len : Math.floor(at); if (r.data.notes.filter((x) => x[0] === t).length >= 8) return;
    const x = [t, n, Math.round(v * 100) / 100, 3, t + 0.001 >= at || t < at - len / 2 ? this.now + len / 2 : 0]; r.data.notes.push(x); r.open.push({ x, from: this.now, q });
  }
  close(n) { const r = this.rec; r.open = r.open.filter((o) => { if (o.x[1] !== n) return true; const g = r.gate, len = r.data.len * BAR; o.x[3] = !g || (!o.q && g > 1) ? clamp(Math.round(this.now - o.from), 1, len - 1) : g === 1 ? 3 : Math.max(1, Math.round(o.q * [0.33, 0.5, 0.66, 1][g - 2] - 0.5)); return false; }); this.give(); }
  /** A slider or knob of the selected part was moved. */
  moving(k, i, was, v) {
    const r = this.rec, t = this.tracks.find((x) => x.i === i); if (t) t.free = true; if (r?.kind !== 'motion' || !MOVES.includes(k)) return; if (r.state === 'erase') { delete r.data.tracks[k]; this.cue(); this.give(); return; }
    if (!r.take) { r.take = {}; this.mt = 0; this.now = 0; r.state = 'rec'; } if (!r.take[k]) r.take[k] = r.data.tracks[k] = [0, was]; const e = r.take[k], at = Math.floor(this.mt); if (e[e.length - 2] === at) e[e.length - 1] = v; else e.push(at, v);
  }
  metronome(L, R) {
    const r = this.rec, m = r.metro, k = this.tick, beat = Math.floor(this.now / TICKS); if (beat !== k.beat) { k.beat = beat; k.t = 0; k.first = beat % 4 === 0; } k.t += N / this.sr; if (m === 4 || k.t > 0.06) return; const chirp = m < 4, g = 0.05 * 1.7 ** (chirp ? 3 - m : m - 5);
    for (let i = 0; i < N; i++) { const t = k.t + (i - N) / this.sr, y = g * Math.exp(-t * 70) * Math.min(1, t * 2000) * sine(chirp ? t * (k.first ? 2600 : 1900) * (1 - 5 * t) : t * (k.first ? 1500 : 1000)); L[i] += y; R[i] += y; }
  }

  // ---------------------------------------------------------------- everything together
  render(L, R) {
    const p = this.p, by = N / this.sr * this.bpmNow / 60 * TICKS, r = this.rec, f = p.foot; this.lever = f === 1 ? Math.max(this.mod, this.expr < 1 ? this.expr : 0) : this.mod; this.pan = f === 2 ? 2 * this.expr - 1 : 0; const rib = this.ribbon; if (f === 4 && this.expr < 1) this.ribbon = clamp(rib + this.expr, -1, 1); if (f === 5 && this.expr < 1) this.ribbon = clamp(rib - this.expr, -1, 1);
    if (r && r.kind === 'rps' && r.state !== 'stby') {
      if (r.gone.length) { const lo = Math.min(...r.gone), hi = Math.max(...r.gone), a = this.rps.t, n = r.data.notes.length, len = r.data.len * BAR; r.data.notes = r.data.notes.filter(([t, k]) => k < lo || k > hi || !((t >= a && t < a + by) || t + len < a + by)); if (r.data.notes.length !== n) this.give(); }
      this.now += by; this.run(this.rps, r.data, by); this.metronome(L, R);
    } else if (this.rps.key) { const q = this.rps, n = [0, TICKS, BAR][this.snap]; if (q.want && (!n || Math.floor((q.t + by) / n) > Math.floor(q.t / n))) { const down = q.down; this.cueUp(q.want); q.down = down; } this.run(q, q.pat, by); }
    if (p.arp && p.amode < 4 && r?.kind !== 'rps') this.arpeggiate();
    if (r?.kind === 'motion' && r.take) { this.now += by; this.metronome(L, R); if (this.mt + by >= this.mlen) { r.take = null; r.state = 'stby'; this.give(); this.cue(); } }
    if (this.tracks.length || r?.take) this.play(by);
    for (const q of [this.u, this.l]) { q.update(this, this.touched(q)); q.out.fill(0); } for (const v of this.v) if (v.live) v.render(v.part.out, this); this.u.effects(this, L, R); this.l.effects(this, L, R); this.ribbon = rib;
    const vol = (p.vol / 127) ** 1.6 * 1.1 * (f === 3 ? this.expr : 1) * (p.trim ?? 1), d = this.dc; for (let i = 0; i < N; i++) { const a = L[i] - d[0] + 0.9985 * d[1], b = R[i] - d[2] + 0.9985 * d[3]; d[0] = L[i]; d[2] = R[i]; d[1] = a; d[3] = b; L[i] = sat(a * vol * 0.8) * 1.25; R[i] = sat(b * vol * 0.8) * 1.25; }
  }
  status() {
    const r = this.rec, made = this.made; this.made = null; const pos = r ? (r.kind === 'rps' ? this.rps.t : r.take ? this.mt : 0) : 0;
    return { made, rec: r && { state: r.state, m: Math.floor(pos / BAR) + 1, b: Math.floor(pos / TICKS) % 4 + 1 }, step: this.arp.step, rps: this.rps.key, moved: this.tracks.length && this.p.motion ? Object.fromEntries(this.tracks.filter((t) => !t.free).map((t) => [t.k, t.v])) : null, voices: this.v.filter((v) => v.live).length, lfo: this.main.l1, playing: this.p.arp ? [...this.arp.on, ...this.rps.on].map((x) => x.n) : null };
  }
}
