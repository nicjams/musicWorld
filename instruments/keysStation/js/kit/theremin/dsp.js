// The Etherwave's sound: the beat of two coupled oscillators, bent by an overdriven amplifier stage the
// way Moog describes it, then a small amplifier, echo and room. One voice, for a hand or for keys.
import { Biquad, clamp, Delay, Echo, Engine, mix, mtof, N, reach, Reverb, rnd, sine, TAU } from '../../dsp/common.js';
import { snapped } from './data.js';

const OVER = 4, TAPS = 96;                                 // the bent waves are made at four times the sample rate
const FIR = (() => { const h = new Float32Array(TAPS), c = 0.107, m = (TAPS - 1) / 2; let s = 0; for (let i = 0; i < TAPS; i++) { const x = i - m, w = 0.42 + 0.5 * Math.cos(Math.PI * x / (m + 1)) + 0.08 * Math.cos(TAU * x / (m + 1)); s += h[i] = Math.sin(TAU * c * x) / (Math.PI * x) * w; } return h.map((x) => x / s); })();
const BODY = [null,
  [['hp', 55, 0, 0.7], ['peak', 230, 5, 1.6], ['peak', 480, 6, 2.4], ['peak', 1150, -4, 1.4], ['peak', 2400, 5, 1.6], ['high', 5200, -9, 0.7]],
  [['peak', 760, 12, 3], ['peak', 1180, 9, 4], ['peak', 2850, 10, 4], ['peak', 1900, -6, 2], ['high', 4500, -10, 0.7], ['low', 220, -3, 0.7]],
  [['peak', 340, 9, 2.4], ['peak', 820, 6, 3], ['peak', 2700, 4, 4], ['high', 1500, -13, 0.7]],
  [['low', 190, -12, 0.7], ['peak', 420, 3, 1.4], ['peak', 1900, 7, 1.3], ['high', 4200, -14, 0.7]]];
const ROOM = [null, { size: 0.55, damp: 6800, pre: 0.004, low: 160, gain: 0.95 }, { size: 1.5, damp: 4300, pre: 0.028, low: 110, gain: 0.9 }];

/** Two long springs: the high tones travel slower than the low ones, so every sound comes back as a chirp. */
class Spring {
  constructor(sr) { this.sr = sr; this.s = [[0.0361, 0.59], [0.0427, 0.55]].map(([t, a]) => ({ t: t * sr, a, x: new Float32Array(160), d: new Delay(sr * 0.06), lp: 0, l2: 0, hp: 0 })); this.i = 0; this.p = 0; }
  run(inp, L, R, time, gain) {
    this.p = (this.p + 0.23 * N / this.sr) % 1; const c = reach(1 / (TAU * 4200), this.sr), h = reach(1 / (TAU * 130), this.sr);
    this.s.forEach((s, side) => {
      const out = side ? R : L, g = -(10 ** (-3 * (s.t / this.sr + 0.006) / time)), t = s.t + 3 * sine(this.p + side / 3), z = s.x, a = s.a;
      for (let i = 0; i < N; i++) {
        let v = inp[i] + g * s.d.at(t); for (let k = 0; k < 160; k += 2) { const y = a * v + z[k]; z[k] = z[k + 1]; z[k + 1] = v - a * y; v = y; }   // 80 stretched all-pass links
        s.lp += (v - s.lp) * c; s.l2 += (s.lp - s.l2) * c; s.hp += (s.l2 - s.hp) * h; const y = s.l2 - s.hp; s.d.push(y); out[i] += y * gain;
      }
    });
  }
}

export class Theremin extends Engine {
  constructor(sr) {
    super(sr); this.eq = [new Biquad(), new Biquad()]; this.bodies = Array.from({ length: 6 }, () => new Biquad()); this.echo = new Echo(sr); this.rev = new Reverb(sr); this.spring = new Spring(sr); this.ring = new Float32Array(TAPS * 2); this.ri = 0; this.dry = new Float32Array(N); this.wide = new Float32Array(N);
    const w = (hz) => 1 - Math.exp(-TAU * hz / sr / OVER); this.c = [w(10600), w(10300), w(6800), w(17)]; this.z = new Float64Array(6); this.th = 0; this.half = 0; this.out = 0; this.outX = 0;
    this.hand = { on: false, id: null, goal: 60, now: 60, step: 0, z: 0, zGoal: 0, zStep: 0, y: 0, last: 0, still: 0 }; this.held = []; this.kept = new Set(); this.key = { from: 60, to: 60, t: 1, T: 1, env: 0, since: 0, v: 0 };
    this.a = this.b = 60; this.g1 = this.g2 = 0; this.gate = 1; this.f = 0; this.pull = 0; this.gain = 0; this.vibD = 0; this.vibP = 0; this.bendS = 0; this.exprS = 1; this.drift = [0, 0, 0, 0]; this.keyDown = 0; this.vibKey = 0; this.clock = 0; this.k = this.edge = this.e = 0; this.shown = 60;
  }
  busy() { return this.gain > 1e-5 || this.g1 > 1e-5 || this.held.length > 0 || (this.hand.on && this.hand.zGoal > 0); }
  status() { return { pitch: this.shown, hz: this.f, level: this.gain, loud: Math.max(this.g2, this.key.env), y: this.hand.y, hand: this.hand.on, keys: this.held.length > 0 || this.key.env > 0.01, vib: this.vibD }; }
  other(k, v) { if (k === 'key') this.keyDown = v; else if (k === 'vib') this.vibKey = v; }

  // ---------------------------------------------------------------- the hand in the field
  /** pitch: where the pitch hand is; z: loudness; y: height of the volume hand, only shown (y and z both 0: no hands).
   *  Positions come 8 to 16 ms apart, so each is reached in a straight line over the time since the one before;
   *  the single-pixel steps of a very slow mouse get longer, or they would be heard as a staircase. */
  touch(n, pitch, y, z) {
    const h = this.hand; if (z <= 0 && h.id !== null && h.id !== n) return;
    const blocks = clamp(this.clock - h.last, 0.004, Math.abs(pitch - h.goal) < 0.35 ? 0.07 : 0.026) * this.sr / N; h.last = this.clock; h.id = z > 0 ? n : null; h.y = y; h.zGoal = Math.max(0, z); h.zStep = (h.zGoal - h.z) / (z > 0 ? blocks : Math.max(blocks, 0.012 * this.sr / N)); h.on = z > 0 || y > 0; if (!h.on) return;
    if (h.z === 0 && this.g2 < 1e-4 && !this.key.env) { h.now = pitch; this.a = this.b = snapped(this.p, pitch); }      // out of silence there is no slide from where the hand was before
    h.goal = pitch; h.step = (pitch - h.now) / blocks;
  }
  /** One block of the hand's way. */
  follow(dt) {
    const h = this.hand, was = h.now; if (h.step) { h.now += h.step; if ((h.goal - h.now) * h.step <= 0) { h.now = h.goal; h.step = 0; } } if (h.zStep) { h.z += h.zStep; if ((h.zGoal - h.z) * h.zStep <= 0) { h.z = h.zGoal; h.zStep = 0; } } h.z = Math.max(0, h.z);
    h.still = Math.abs(h.now - was) > 1.5 * dt || h.z < 0.01 ? Math.max(0, h.still - 6 * dt) : Math.min(1, h.still + dt / 0.7);                            // grows while the hand rests
  }

  // ---------------------------------------------------------------- keys: the newest held one sounds
  on(n, v) { this.held = this.held.filter((h) => h.n !== n); this.held.push({ n, v }); this.kept.delete(n); this.go(n, v, this.held.length > 1); }
  off(n) { if (this.pedal) { this.kept.add(n); return; } const top = this.held[this.held.length - 1]?.n; this.held = this.held.filter((h) => h.n !== n); if (top === n && this.held.length) { const h = this.held[this.held.length - 1]; this.go(h.n, h.v, true); } }
  pedaled() { if (!this.pedal) { const k = [...this.kept]; this.kept.clear(); for (const n of k) this.off(n); } }
  release() { this.held = []; this.kept.clear(); const h = this.hand; h.on = false; h.id = null; h.zGoal = 0; h.zStep = -h.z / (0.012 * this.sr / N); this.keyDown = this.vibKey = 0; }
  go(n, v, legato) {
    const k = this.key, sounding = this.gain > 0.004, gap = Math.abs(n - this.a); k.from = sounding ? this.a : n; k.to = n; k.t = 0; k.T = Math.max(0.004, (legato ? this.p.glide : Math.min(0.045, this.p.glide)) * (0.65 + 0.35 * Math.min(2, gap / 7))); k.dip = legato && gap > 0.6 ? 0.28 : 0; k.v = 1 - this.p.velo / 100 * (1 - v) * 1.15; if (!sounding) this.a = this.b = n; k.since = legato ? k.since * 0.4 : 0;
  }

  render(L, R) {
    const p = this.p, sr = this.sr, dt = N / sr, h = this.hand, k = this.key, keys = this.held.length > 0, ear = keys || k.env > 0.003; this.clock += dt; this.follow(dt);
    // where the pitch is going
    let goal, tau = 0.003; if (ear) { k.t += dt; const x = Math.min(1, k.t / k.T); goal = k.from + (k.to - k.from) * x * x * x * (x * (6 * x - 15) + 10); k.since += dt; } else { goal = snapped(p, h.now); tau += p.smooth * 0.5 + p.snap * 0.00012; }
    const q = reach(tau, sr, N); this.a += (goal - this.a) * q; this.b += (this.a - this.b) * q;
    // how loud it should be
    const x = k.t / k.T, to = keys ? k.v * (1 - (x < 1 ? k.dip * Math.sin(Math.PI * x) : 0)) : 0; k.env += (to - k.env) * reach((to > k.env ? p.attack : p.release) / 2.3, sr, N); if (!keys && k.env < 1e-5) k.env = 0;
    const open = p.bar === 1 ? this.keyDown : p.bar === 0 ? 1 - this.keyDown : 1; this.gate += (open - this.gate) * reach(p.bar === 1 ? (open ? p.attack : p.release) / 2.3 : open ? 0.012 : 0.008, sr, N);
    this.g1 += ((ear ? 0 : h.z * this.gate) - this.g1) * reach(0.004, sr, N); this.g2 += (this.g1 - this.g2) * reach(0.004, sr, N); this.exprS += (this.expr - this.exprS) * reach(0.02, sr, N);
    // vibrato, bend and the wander of a body that never stands quite still
    const auto = keys ? p.late / 100 * clamp((k.since - 0.28) / 0.6, 0, 1) : ear ? 0 : p.still / 100 * h.still * h.still; this.vibD += (Math.min(1.6, this.vibKey + this.mod + this.press + auto) * p.vib * 0.015 - this.vibD) * reach(0.07, sr, N);
    const D = this.drift; D[3] -= dt; if (D[3] <= 0) { D[3] = 0.11; D[0] = rnd(); } D[1] += (D[0] - D[1]) * reach(0.16, sr, N); D[2] += (D[1] - D[2]) * reach(0.5, sr, N); this.vibP = (this.vibP + p.vibRate * (1 + 0.12 * D[1]) * dt) % 1; this.bendS += (this.bend * p.bendRange - this.bendS) * reach(0.006, sr, N);
    const wob = p.wander / 100 * (0.35 * D[2] + 0.12 * D[1]) * (1 + clamp((58 - this.b) / 14, 0, 3)), m = this.b + this.vibD * sine(this.vibP) + wob + this.bendS; this.shown = m;
    // the coupled oscillators: f is the beat, e says how unevenly they slip past each other when they nearly lock
    const f1 = Math.min(9000, mtof(m) * clamp((m + 20) / 24, 0, 1)), e1 = p.lock / Math.sqrt(f1 * f1 + p.lock * p.lock), g1 = Math.max(k.env, this.g2) * (0.15 + 0.85 * this.exprS) * (this.exprS > 0.001 ? Math.min(1, this.exprS * 8) : 0) * (1 + 0.04 * p.wander / 100 * D[2]);
    const k1 = 0.9 * 9 ** (p.brightness / 10), w = 0.29 + 0.32 * p.waveform / 10, c1 = Math.cos(Math.PI * w), edge1 = (Math.sqrt(1.64 + 1.6 * c1) - 1) / 0.8; if (!this.k) { this.k = k1; this.edge = edge1; }
    let f = this.f || f1, e = this.e, g = this.gain, kk = this.k, ed = this.edge; const df = (f1 - f) / N, de = (e1 - e) / N, dg = (g1 - g) / N, dk = (k1 - kk) * 0.2 / N, dd = (edge1 - ed) * 0.2 / N, z = this.z, [cp, ca, cb, ch] = this.c, sub = p.sub / 100, main = 1 - 0.45 * sub, drive = p.drive / 100, push = 1 + 9 * drive * drive + 2 * drive, back = drive ? 1 / Math.tanh(push * 0.75) * 0.75 : 1, ring = this.ring, dry = this.dry;
    for (let i = 0; i < N; i++) {
      f += df; e += de; g += dg; kk += dk; ed += dd; const dth = f / sr / OVER, r = Math.sqrt(1 - e * e), level = 0.62 / Math.tanh(kk * 0.8);
      for (let o = 0; o < OVER; o++) {
        this.th += dth; if (this.th >= 1) { this.th -= 1; this.half ^= 1; } const c0 = sine(this.th + 0.25), n = 1 / (1 - e * c0), c = (c0 - e) * n, s = r * sine(this.th) * n;                     // the slip between the two, from its average
        z[0] += ((Math.sqrt(1.64 + 1.6 * c) - 1) / 0.8 + 0.16 * s * c - z[0]) * cp; let y = Math.tanh(kk * (z[0] - ed)) * level * main;                                                              // diode detector, then the overdriven stage
        if (sub) { const a = sine((this.th + this.half) / 2 + 0.25); y += Math.tanh(kk * 0.5 * (a + 0.12)) * sub * 0.62; }
        z[1] += (y - z[1]) * ca; z[2] += (z[1] - z[2]) * cb; z[3] += (z[2] - z[3]) * ch; y = (z[2] - z[3]) * g; if (drive) y = Math.tanh(y * push) * back; ring[this.ri] = ring[this.ri + TAPS] = y; this.ri = (this.ri + 1) % TAPS;
      }
      let a = 0; const at = this.ri; for (let t = 0; t < TAPS; t++) a += FIR[t] * ring[at + t]; dry[i] = a;
    }
    this.f = f1; this.e = e1; this.gain = g1; this.k = kk; this.edge = ed;
    // amplifier
    if (p.bass) this.eq[0].set('low', 260, sr, p.bass).run(dry); if (p.treble) this.eq[1].set('high', 2400, sr, p.treble).run(dry);
    const B = BODY[p.body]; if (B && p.bodyAmt) B.forEach(([t, hz, gain, qq], i) => this.bodies[i].set(t, hz, sr, gain * p.bodyAmt / 60, qq).run(dry));
    const trim = 0.3 * (p.trim ?? 1); for (let i = 0; i < N; i++) { const x = dry[i]; this.out += (x - this.out) * 0.0016; L[i] = R[i] = dry[i] = (x - this.out) * trim; }
    if (p.echo) this.echo.run(L, R, { time: p.echoTime, feed: p.echoFeed / 100, wet: p.echo / 100 * 0.8, tone: 3400, ratio: 1.02, wow: 0.6 });
    if (p.reverb) { const amt = (p.reverb / 100) ** 1.4 * 1.1, s = this.wide; for (let i = 0; i < N; i++) s[i] = (L[i] + R[i]) * 0.5; if (p.room) this.rev.run(s, L, R, { ...ROOM[p.room], time: p.decay, gain: amt * ROOM[p.room].gain }); else this.spring.run(s, L, R, p.decay, amt * 0.9); }
  }
}
