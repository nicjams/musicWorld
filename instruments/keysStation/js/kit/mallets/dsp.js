// Xylophone, marimba and vibraphone, computed. A bar is the sum of its own modes; a mallet with weight and spring meets it
// and is thrown back, so hard strokes are brighter, soft heads leave high bars dull, and a stroke on a ringing bar adds to
// what is there. The lowest mode shares its energy with the column of air in the tube below, which makes it louder and
// shorter; on a vibraphone discs turn in the mouths of the tubes and open and close that way out.
// Every mode is kept as (a, b) with a² + b² its energy, so what a bar loses to the air is what the microphones hear.
import { Biquad, clamp, Engine, mix, N, Reverb, rnd, sine, TAU } from '../../dsp/common.js';
import { ahead, HEADS, odd, STUFF } from './bars.js';

const PI = Math.PI, SPLIT = 4, AIR = 415, SPEED = 343, M = 7, TWIST = 6, SPAN = 128;      // SPLIT: steps in a sample while mallet and bar touch; AIR: density times speed of sound; modes 0 to 5 bend the bar, the last one twists it
const F64 = (n) => new Float64Array(n), LOOSE = [1, 3, 6, 9.8, 14.2, 19.6];
/** The bending shapes of a free bar at s (0 the middle, 1 or -1 the ends), scaled so that their mean square is 1. */
const ROOTS = [4.73004, 7.8532, 10.9956, 14.1372, 17.2788, 20.4204];
export const SHAPES = ROOTS.map((r, i) => {
  const h = r / 2, even = i % 2 === 0, f = even ? (s) => Math.cos(h * s) + Math.cos(h) / Math.cosh(h) * Math.cosh(h * s) : (s) => Math.sin(h * s) + Math.sin(h) / Math.sinh(h) * Math.sinh(h * s); let q = 0; for (let k = 0; k < 400; k++) q += f((k + 0.5) / 400) ** 2 / 400; const g = 1 / Math.sqrt(q); return (s) => g * f(s);
});
const LEAN = { yarn: 0.42, cord: 0.36, ball: 0.14, shaft: 0.2 };   // what a head loses when it is squeezed

class Bar {
  constructor(k, sr, kind, rig) {
    this.k = k; this.sr = sr; this.kind = kind; for (const n of ['a', 'b', 'w', 'loss', 'rate', 'c', 's', 'c4', 's4', 'g', 'goal', 'at', 'far', 'push']) this[n] = F64(M);
    this.ta = F64(2); this.tb = F64(2); this.tc = F64(2); this.ts = F64(2); this.tr = F64(2); this.join = F64(2); this.tg = F64(2); this.tgoal = F64(2);
    // beyond the ends of the real instrument the scale goes on
    const e = clamp(k, rig.lo, rig.hi), q = rig.bars[e], grow = 2 ** ((e - k) / 36); this.size = { ...q, l: q.l * grow, w: q.w * grow ** 0.4, x: q.x };
    this.mid = Math.min(72, (rig.lo + rig.hi) / 2 - 4); this.on = this.touching = this.held = false; this.level = this.press = this.pressed = this.mute = this.damp = this.bow = this.bowed = 0; this.was = -1; this.open = 1; this.seen = -1; this.head = { v: 0, y: 0, m: 1, K: 0, p: 2, lean: 0, t: 0, tick: 0 };
  }
  /** Take over the settings. f: the pitch of this bar. */
  tune(p, f, stamp) {
    const { k, sr, kind, size, w } = this, fresh = this.seen < 0, stuff = STUFF[kind.bars[p.bar]], old = p.age / 100, loose = clamp((k - kind.loosens[0]) / (kind.loosens[1] - kind.loosens[0]), 0, 1); this.seen = stamp; this.f = f;
    const mass = stuff.rho * size.w * size.l * size.t * 0.74, wood = !stuff.metal; this.root = Math.sqrt(mass); this.metal = !wood;      // the hollow underneath takes a quarter of the bar away
    for (let i = 0; i < M; i++) {
      const bent = i < TWIST, own = i ? (i === 1 ? 0.0015 : 0.008) * (1 + 4 * old) * odd(k, i) : 0, free = i === 1 ? mix(3.2, 2.85, +(kind.ratios[1] < 3.5)) : LOOSE[i];
      const r = bent ? mix(kind.ratios[i], i ? free : 1, loose * (i === 1 ? 0.6 : 1)) * (1 + own) : (wood ? 3.1 : 4.6) * (1 + 0.05 * odd(k, 9)), hz = f * r, x = TAU * hz * size.w / 2 / SPEED, ok = hz < 0.45 * sr; w[i] = TAU * hz;
      const out = ok ? 0.35 * AIR / (2 * mass / (size.w * size.l)) * x ** 3 / (1 + x ** 3) / (1 + 0.3 * i * i) : 0;      // the bar's own way into the air: poor while it is narrow for the wave, and where parts that move opposite ways cancel
      this.loss[i] = out + stuff.air * (1 + 1.2 * i) + PI * hz * stuff.loss * (1 + hz / 9000) * (1 + 0.9 * old); this.goal[i] = Math.sqrt(2 * out) * (i ? stuff.firm : 1); if (!ok) this.a[i] = this.b[i] = 0;
      this.c[i] = Math.cos(w[i] / sr); this.s[i] = Math.sin(w[i] / sr); this.c4[i] = Math.cos(w[i] / sr / SPLIT); this.s4[i] = Math.sin(w[i] / sr / SPLIT); this.far[i] = ok ? 1 : 0;
    }
    // the tube: its loss is radiation and friction, its share of the bar's energy depends on how close it stands
    const warm = Math.sqrt((273.15 + p.temp) / 294.15), rr = 0.41 * size.w; for (let j = 0; j < 2; j++) {
      const own = f * (j ? 3 : 1), hz = own * warm * (1 + 0.0012 * odd(k, 20 + j)), kr = TAU * hz * rr / SPEED, rad = hz * kr * kr, all = rad + 0.03 * Math.sqrt(hz) / rr + 0.012 * TAU * hz, share = p.tubes && (!j || kind.twelfth) && own < 0.4 * sr ? (0.25 + p.fit / 93) * (j ? 0.45 : 1) : 0;
      this.tc[j] = Math.cos(TAU * hz / sr); this.ts[j] = Math.sin(TAU * hz / sr); this.tr[j] = Math.exp(-all / sr); this.join[j] = Math.sqrt(share * (wood ? 0.3 + 0.42 * this.loss[j] : 0.22 + 0.9 * this.loss[j]) * all) / sr; this.tgoal[j] = share ? Math.sqrt(2 * all * 0.5 + 0.2 * rad / all + 0.25 * clamp((60 - k) / 24, 0, 1)) : 0;
    }
    if (fresh) { this.g.set(this.goal); this.tg.set(this.tgoal); } this.was = -1;
  }
  /** Where something touches the bar: s along it, from the middle (0) to an end (1); across: -1 .. 1. */
  spot(s, across, to) { for (let i = 0; i < TWIST; i++) to[i] = SHAPES[i](s) * this.far[i]; to[TWIST] = 1.7 * across * Math.sin(PI * s / 2) * this.far[TWIST]; }
  /** A narrow bar meets less of the head than a wide one, so the touch is shorter up there. */
  strike(head, speed, s, across, dead) {
    this.spot(s, across, this.at); const h = this.head, m = head.g / 1000, T = head.ms / 1000 * 2 ** ((this.mid - this.k) / (this.k < this.mid ? 60 : head.p > 2 ? 26 : 34)), deep = 1.5 * T / 2.94; h.m = m; h.p = head.p; h.K = 0.5 * m * 2.25 * (h.p + 1) / deep ** (h.p + 1); h.lean = LEAN[head.kind]; h.tick = head.tick; h.v = speed; h.t = 0; h.y = this.bend(); this.touching = this.on = true; this.press = dead ? 1 : 0; this.pressed = 0; if (dead) for (let i = 0; i < M; i++) this.push[i] = this.at[i] ** 2;
  }
  /** How far the struck spot is from rest. */
  bend() { let y = 0; for (let i = 0; i < M; i++) y += this.a[i] * this.at[i] / this.w[i]; return y / this.root; }
  /** Losses for this block: the bar's own, the damper's felt, a mallet lying on it. */
  settle() {
    const { loss, rate, sr } = this, key = this.damp + 1000 * this.press + this.mute * 7; if (key === this.was) return; this.was = key;
    for (let i = 0; i < M; i++) rate[i] = Math.exp(-(loss[i] + this.damp * (1 + 0.25 * i) + this.mute * 26 * (1 + 0.4 * i) + this.press * (this.metal ? 16 : 34) * (0.15 + this.push[i])) / sr);
  }
  /** Adds a block: out for the microphones, wire for the pickup, knock for the noise of contact. open: how free the tube's mouth is. */
  render(out, wire, knock, open) {
    const { a, b, c, s, g, goal, rate, tg, tgoal } = this, o0 = this.open, od = (open - o0) / N; this.open = open; this.settle(); let sum = 0;
    if (this.touching || this.bow || this.bowed) { this.contact(out, wire, knock, o0, od); sum = 1e-9; for (let m = 0; m < M; m++) sum += Math.abs(a[m]) + Math.abs(b[m]); }
    else for (let m = 0; m < M; m++) {
      let x = a[m], y = b[m], q = g[m]; const C = c[m] * rate[m], S = s[m] * rate[m], d = (goal[m] - q) * 0.1 / N, J = m < 2 ? this.join[m] : 0;
      if (J || (m < 2 && this.ta[m] !== 0)) {
        let u = this.ta[m], v = this.tb[m], o = o0, h = tg[m]; const TC = this.tc[m] * this.tr[m], TS = this.ts[m] * this.tr[m], e = (tgoal[m] - h) * 0.1 / N;
        for (let i = 0; i < N; i++) { o += od; q += d; h += e; const k = J * o, z = x * C + y * S, t = u * TC + v * TS, Y = y * C - x * S, V = v * TC - u * TS; x = z + k * V; y = Y - k * t; u = t + k * Y; v = V - k * z; out[i] += y * q + u * h * o; if (wire) wire[i] += y; }
        if (Math.abs(u) + Math.abs(v) < 1e-7) u = v = 0; this.ta[m] = u; this.tb[m] = v; sum += Math.abs(u) + Math.abs(v); tg[m] = h;
      } else if (x !== 0 || y !== 0) for (let i = 0; i < N; i++) { q += d; const z = x * C + y * S; y = y * C - x * S; x = z; out[i] += y * q; if (wire) wire[i] += y; }
      if (Math.abs(x) + Math.abs(y) < 1e-7) x = y = 0; a[m] = x; b[m] = y; g[m] = goal[m] - (goal[m] - g[m]) * 0.9; sum += Math.abs(x) + Math.abs(y);
    }
    this.level = sum; if (sum === 0 && !this.touching && !this.bow && !this.bowed) { this.on = false; this.press = this.mute = 0; }
  }
  /** While a mallet or a bow touches the bar both are followed in quarter samples. */
  contact(out, wire, knock, o, od) {
    const { a, b, c4, s4, at, w, root, head: h, rate, g, tg, ta, tb, join } = this, dt = 1 / this.sr / SPLIT, far = this.far;
    for (let i = 0; i < N; i++) {
      let hit = 0; o += od; if (this.bow || this.bowed) this.bowed += (this.bow - this.bowed) * this.sweep; if (!this.bow && this.bowed < 1e-3) this.bowed = 0;
      for (let n = 0; n < SPLIT; n++) {
        let F = 0, B = 0; if (this.touching) { const d = h.y - this.bend(); if (d > 0) { let u = 0; for (let m = 0; m < M; m++) u += b[m] * at[m]; F = Math.max(0, h.K * d ** h.p * (1 + h.lean * (h.v - u / root))); } h.v -= F / h.m * dt; h.y += h.v * dt; hit += F; }
        if (this.bowed) { let u = 0; for (let m = 0; m < TWIST; m++) u += b[m] * TIP[m] * far[m]; const r = this.bowed - u / root; B = this.grip * Math.tanh(r / 0.004) * (0.2 + 0.6 / (1 + Math.abs(r) / 0.12)); }      // rosin holds while the hair moves with the bar and lets go when it slides
        for (let m = 0; m < M; m++) { const x = a[m], y = b[m] + (F * at[m] + (m < TWIST ? B * TIP[m] * far[m] : 0)) / root * dt; a[m] = x * c4[m] + y * s4[m]; b[m] = y * c4[m] - x * s4[m]; }
      }
      knock[i] += hit * h.tick; let y = 0, v = 0; for (let m = 0; m < M; m++) { a[m] *= rate[m]; b[m] *= rate[m]; y += b[m] * g[m]; v += b[m]; }
      for (let j = 0; j < 2; j++) if (join[j]) { const k = join[j] * o, r = this.tr[j], C = this.tc[j] * r, S = this.ts[j] * r, u = ta[j] * C + tb[j] * S, q = tb[j] * C - ta[j] * S, x = a[j], z = b[j]; a[j] += k * q; b[j] -= k * u; ta[j] = u + k * z; tb[j] = q - k * x; y += ta[j] * tg[j] * o; }
      out[i] += y; if (wire) wire[i] += v; if (this.touching && ((h.v < 0 && h.y < this.bend() - 1e-4) || (h.t += 1 / this.sr) > 0.03)) this.touching = false;      // the mallet has been thrown back
    }
  }
}
const TIP = SHAPES.map((f, i) => f(0.98) * (i ? 0.5 : 1));  // the hair is as wide as a finger, which the short waves feel

/** The other bars answer a little: a blow runs through the frame and shakes the near ones most, and the air carries the rest. */
class Hum {
  constructor(sr) { this.sr = sr; for (const n of ['a', 'b', 'c', 's', 'g', 'r']) this[n] = F64(SPAN); this.lo = 0; this.hi = -1; this.top = 0; }
  tune(bars, lo, hi) { this.lo = lo; this.hi = hi; for (let k = lo; k <= hi; k++) { const q = bars[k], C = q.c[0], S = q.s[0]; this.c[k] = C; this.s[k] = S; this.r[k] = q.loss[0] * 1.8; this.g[k] = 1 / Math.sqrt(q.root); } }
  run(air, blow, out, amount, last, bars, damp) {
    let top = 0; const { a, b, c, s, sr } = this; for (let k = this.lo; k <= this.hi; k++) { if (bars[k].on) { a[k] = b[k] = 0; continue; } const r = Math.exp(-(this.r[k] + damp) / sr), C = c[k] * r, S = s[k] * r, g = this.g[k] * amount, near = 0.03 * g / (1 + Math.abs(k - last) / 6) / sr; let x = a[k], y = b[k]; for (let i = 0; i < N; i++) { const z = x * C + y * S; y = y * C - x * S + air[i] * g * 0.0002 + blow[i] * near; x = z; out[i] += y; } a[k] = x; b[k] = y; top = Math.max(top, Math.abs(x) + Math.abs(y)); }
    this.top = top; if (top < 1e-6) { a.fill(0); b.fill(0); }
  }
}

/** A tube's soft limit without audible aliasing: the average of tanh over each step of the wave. */
class Tube {
  constructor() { this.x = this.f = 0; }
  next(x) { const a = Math.abs(x), f = a + Math.log1p(Math.exp(-2 * a)) - Math.LN2, d = x - this.x, y = Math.abs(d) < 1e-4 ? Math.tanh((x + this.x) / 2) : (f - this.f) / d; this.x = x; this.f = f; return y; }
}
const knee = (x) => { const a = Math.abs(x); return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.4 * Math.tanh((a - 0.6) / 0.4)); };

const RING = 1024, PAIRS = ['close', 'player', 'over', 'hall'];
/** Microphones: half the distance between the two (as a part of the instrument's half width), height and depth in meters; tone: what the way through the air takes from the highs, dB. */
const SPOTS = [[0.62, 0.42, 0.12, 0], [0.12, 0.62, 0.78, -1.5], [0.42, 1.35, 0.1, -1], [0.7, 1.6, -4.6, -5]];
const HALLS = [null, { size: 0.55, time: 0.5, damp: 6000, pre: 0.004, gain: 1.1 }, { size: 0.95, time: 1.3, damp: 5600, pre: 0.013, gain: 1 }, { size: 1.5, time: 2.4, damp: 5000, pre: 0.026, gain: 1 }];
/** How open the mouth of a tube is when the disc stands at this angle (0 across it): the free part of the opening, and some leak around the rim. */
export const mouth = (turn) => { const g = 1 - Math.abs(Math.cos(turn)) + 0.18; return Math.min(1, 1.3 * g / (g + 0.34)); };

export class Mallets extends Engine {
  /** kind, rig: from the instrument's data.js. */
  constructor(sr, kind, rig) {
    super(sr); this.kind = kind; this.rig = rig; this.bars = Array.from({ length: SPAN }, (_, k) => new Bar(k, sr, kind, rig)); this.act = []; this.stamp = 0; this.held = new Map(); this.queue = []; this.roll = { t: 0, n: 0 }; this.lift = 0; this.turn = PI / 2; this.spin = 0; this.age = 0; this.last = -1;
    this.out = F64(N); this.wire = F64(N); this.knock = F64(N); this.air = F64(N); this.humOut = F64(N); this.hum = new Hum(sr); this.X = new Float32Array(N); this.Y = new Float32Array(N); this.rin = new Float32Array(N); this.body = [new Biquad().set('bp', 330, sr, 0, 1.1), new Biquad().set('bp', 1150, sr, 0, 1), new Biquad().set('bp', 3600, sr, 0, 0.8)]; this.thump = { g: 0, k: Math.exp(-1 / (0.035 * sr)), lp: 0 };
    const half = Math.max(...Object.values(rig.bars).map((b) => b.x + b.w / 2)); this.half = half;
    this.mics = SPOTS.flatMap(([x, y, z, tone]) => [-1, 1].map((side) => ({ ring: new Float32Array(RING), shelf: new Biquad().set('high', 2600, sr, tone, 0.6), level: 0, gain: new Float32Array(SPAN), late: new Int16Array(SPAN), at: [side * Math.max(0.09, x * half), y, z] })));
    for (let n = 0; n < this.mics.length; n += 2) { const pair = [this.mics[n], this.mics[n + 1]], far = pair.map((m) => this.bars.map(({ size }) => Math.hypot(m.at[0] - size.x, m.at[1], m.at[2] - size.c))), path = pair.map((m) => this.bars.map(({ size }) => Math.hypot(m.at[0] - size.x, m.at[1], m.at[2] - 0.2 * size.c))), near = Math.min(...path.flat()), rig = this.rig, mid = pair.flatMap((_, j) => far[j].slice(rig.lo, rig.hi + 1)).reduce((a, d) => a + 1 / d ** 2, 0) / (2 * (rig.hi - rig.lo + 1)); pair.forEach((m, j) => far[j].forEach((d, k) => { m.gain[k] = 1 / d / Math.sqrt(mid); m.late[k] = Math.min(RING - 64, (path[j][k] - near) / SPEED * sr); })); }      // both rows arrive nearly together, so that pairs of microphones do not thin out one of them
    this.w = 0; this.low = [new Biquad().set('hp', 32, sr), new Biquad().set('hp', 32, sr)]; this.room = new Reverb(sr); this.amp = { lp: new Biquad(), low: new Biquad().set('peak', 120, sr, 4, 0.9), hp: new Biquad().set('hp', 75, sr), high: new Biquad(), tube: new Tube(), t: 0, mix: 0 };
  }
  changed(path) {
    this.stamp++; const p = this.p, all = path === null; if (all) { this.level = undefined; if (this.kind.motor && this.spin < 0.1) { this.turn = p.disc * PI / 180; this.spin = p.motor ? PI * p.speed : 0; } } if (all || path === 'room') this.hall = HALLS[p.room]; if (path === 'roll' && !p.roll) this.roll.n = 0; if (this.kind.motor) { this.amp.high.set('high', 1700, this.sr, (p.tone - 5) * 2.4); this.amp.lp.set('lp', 4600, this.sr, 0, 0.8); }
    // all idle bars learn the new settings only when they are struck, but the humming ones need theirs now
    if (all || HUMS.has(path)) { for (let k = this.rig.lo; k <= this.rig.hi; k++) this.bars[k].tune(p, this.pitch(k), this.stamp); this.hum.tune(this.bars, this.rig.lo, this.rig.hi); }
  }
  pitch(k) { const p = this.p, d = (k - 69) / 24; return p.a4 * 2 ** ((k - 69) / 12 + (p.stretch / 100 * 3 * d * Math.abs(d) + p.age / 100 * 9 * odd(k, 40) + this.sag) / 1200); }
  /** A hard mallet pressed on the bar near the cord lowers it: the bend wheel, downwards, up to a semitone. */
  get sag() { return this.kind.motor ? Math.min(0, this.bend) * 100 : 0; }
  control(k, v) {
    if (k === 'sustain') { const was = this.lift, p = this.p; this.lift = clamp((v - 0.12) / 0.7, 0, 1); if (this.kind.damper && !was !== !this.lift) this.thump.g += (this.lift ? 0.5 : 0.8) * (p.noise ?? 0) / 100; }
    super.control(k, v); if (k === 'bend' && this.kind.motor) this.stamp++;
  }
  /** muffle: a hand or a mallet laid on that bar. */
  other(k, v) { if (k === 'muffle' && this.bars[v]?.on) this.bars[v].mute = 1; }
  busy() { return this.act.length > 0 || this.queue.length > 0 || this.held.size > 0 || this.hum.top > 1e-5 || this.thump.g > 1e-5; }

  // ---------------------------------------------------------------- playing
  on(n, v) { this.play(n, v, this.p.pos / 100, 0.35 * odd(n, this.age++)); }
  off(n) { this.let(n, n); }
  /** A finger on a bar of the panel: pitch the bar (its fraction: how far across it), y along it from far (0) to near (1), z how hard. */
  touch(id, pitch, y, z) { const key = 'f' + id, was = this.held.get(key); if (z <= 0) { this.let(key, was?.k); return; } const k = Math.round(pitch); if (was?.k === k) return; if (was) this.let(key, was.k); this.play(k, z, 2 * y - 1, clamp((pitch - k) * 2.5, -1, 1), key); }
  play(k, v, s, across, key = k) {
    if (k < 0 || k >= SPAN || !(v > 0)) return; const p = this.p, first = !this.held.size, h = { k, v, s, across, side: 0 }; this.held.set(key, h); this.bars[k].held = true;
    if (p.clear && this.kind.damper) for (const b of this.act) if (b.k !== k && (p.clear === 2 || Math.abs(b.k - k) < 3) && ![...this.held.values()].some((o) => o.k === b.k)) b.mute = 1;
    if (p.stroke === 2) { const b = this.wake(k); b.bow = (0.03 + 0.24 * clamp(v, 0, 1) ** 1.4) * p.bow / 5; b.grip = 1.6 + 6 * v; b.sweep = 1 / (0.09 * this.sr); return; }
    const slip = p.human / 100; if (p.roll) { if (first || !this.roll.n) this.roll = { t: 0.35 / p.rate, n: 1 }; h.side = 1; } this.stroke(h, 1, slip * 0.012 * (0.5 + 0.5 * rnd()));
  }
  let(key, k) { this.held.delete(key); const b = this.bars[k]; if (!b || [...this.held.values()].some((h) => h.k === k)) return; b.held = false; b.bow = b.bowed = 0; if (b.press) b.pressed = Math.max(b.pressed, 0.0001); }
  release() { for (const h of this.held.values()) { this.bars[h.k].held = false; this.bars[h.k].bow = this.bars[h.k].bowed = 0; } this.held.clear(); this.queue.length = 0; this.lift = 0; this.pedal = false; }
  wake(k) { const b = this.bars[k]; if (b.seen !== this.stamp) b.tune(this.p, this.pitch(k), this.stamp); if (!b.on) { b.on = true; this.act.push(b); b.open = this.gap(b); b.damp = this.felt(b); } return b; }
  /** One stroke, after a moment. force: a part of the note's strength; hands do not repeat themselves exactly. */
  stroke(h, force, delay = 0) { const loose = this.p.human / 100; this.queue.push({ t: delay * this.sr, k: h.k, v: clamp(h.v * force * (1 + 0.14 * loose * rnd()), 0.004, 1), s: clamp(h.s + 0.10 * loose * rnd(), -1, 1), across: clamp(h.across + 0.4 * loose * rnd(), -1, 1) }); }
  strike(q) { const p = this.p, b = this.wake(q.k); b.mute = 0; b.strike(HEADS[this.kind.mallets[p.mallet]], 0.16 + 4.6 * q.v ** (1.7 * 2 ** (0.16 * p.touch)), q.s, q.across, p.stroke === 1); this.last = q.k; }
  /** Rolls: the two hands (or four mallets) go on striking what is held. */
  rolls() {
    const p = this.p, r = this.roll; if (!p.roll || p.stroke === 2 || !this.held.size || !r.n) return; r.t -= N / this.sr; if (r.t > 0) return; const u = p.uneven / 100, list = [...this.held.values()].sort((a, b) => a.k - b.k), hand = r.n++ & 1, swell = clamp(1 + 0.9 * this.mod + 0.9 * this.press, 0, 2.2);
    const now = list.length === 1 || p.feel === 0 ? list : p.feel === 1 ? list.filter((_, i) => (i < list.length / 2) === !hand) : [list[(r.n - 1) % list.length]]; for (const h of now) this.stroke({ ...h, s: h.s + (hand ? 0.06 : -0.05), across: hand ? 0.4 : -0.4 }, 0.86 * swell * (hand ? 1 : 1 - 0.16 * u) * (1 + 0.3 * u * rnd()), u * 0.012 * (1 + rnd()));
    r.t += 1 / p.rate * (1 + 0.22 * u * rnd() + (hand ? 0.12 : -0.12) * u);
  }

  // ---------------------------------------------------------------- damper and motor
  /** How strongly the felt holds this bar. With "every key", a held key lifts it from its own bar. */
  felt(b) { if (!this.kind.damper) return 0; const free = b.held && !this.p.damps ? 1 : this.lift; return (1 - free) ** 2 * 3.6 * 2 ** (0.42 * this.p.felt) * (1.25 / b.root) ** 0.6; }
  gap(b) { if (!this.kind.motor) return 1; return mouth(this.turn + ahead(b.k, b.size.x / this.half, this.p.line / 100)); }
  /** The shaft: two beats in a turn, since a disc closes its tube twice. Switched off it coasts to where the player left it. */
  motor() {
    const p = this.p, dt = N / this.sr, goal = p.motor ? PI * (p.speed + 5 * this.mod) : 0; this.spin += (goal - this.spin) * dt / (goal ? 0.5 : 0.35); if (!p.motor && this.spin < 1.5) { const rest = p.disc * PI / 180, off = ((rest - this.turn) / PI % 1 + 1.5) % 1 * PI - PI / 2; this.turn += off * Math.min(1, dt / 0.25); this.spin *= 0.99; } this.turn = (this.turn + this.spin * dt) % TAU;
  }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    const p = this.p, sr = this.sr, { out, knock, air, X, Y, kind } = this, wire = kind.motor && (p.pickup > 0 || this.amp.mix > 1e-4) ? this.wire : null; X.fill(0); Y.fill(0); knock.fill(0); if (wire) wire.fill(0);
    if (this.queue.length) { let any = false; for (const q of this.queue) if ((q.t -= N) <= 0) { this.strike(q); any = true; } if (any) this.queue = this.queue.filter((q) => q.t > 0); } this.rolls(); if (kind.motor) this.motor();
    // the bars, each on its own way to the microphones; what they give off together reaches the others in the next block
    const hum = this.hum, D = this.drive ||= F64(N); D.set(air); air.fill(0); let gone = false;
    for (const b of this.act) {
      if (b.seen !== this.stamp) b.tune(p, this.pitch(b.k), this.stamp); const felt = this.felt(b); if (felt > b.damp + 1 && b.damp < 2 && p.noise) { const e = (Math.abs(b.a[0]) + Math.abs(b.b[0])) * 0.010 * p.noise / 100; for (let m = 2; m < 5; m++) b.b[m] += e * rnd() * b.far[m]; }      // felt on a moving bar
      b.damp += (felt - b.damp) * 0.06; if (Math.abs(felt - b.damp) < 0.02) b.damp = felt; if (b.press && !b.held) b.pressed += N / sr; if (b.pressed > 0.12) b.press = b.pressed = 0;
      out.fill(0); b.render(out, wire, knock, this.gap(b)); for (let i = 0; i < N; i++) air[i] += out[i]; this.send(b.k, out); if (!b.on) gone = true;
    }
    if (gone) this.act = this.act.filter((b) => b.on);
    if (p.hum > 0 && (this.act.length || hum.top > 1e-6)) { const h = this.humOut; h.fill(0); hum.run(D, knock, h, 1.3 * (p.hum / 50) ** 1.5, this.last, this.bars, kind.damper ? this.felt(IDLE) : 0); this.send(this.rig.lo + this.rig.hi >> 1, h); }
    this.noises(); this.listen(X, Y); if (wire) this.amplify(wire, X, Y); this.finish(X, Y, L, R);
  }
  send(k, x) { const w = this.w; for (let n = 0; n < this.mics.length; n++) { const m = this.mics[n]; if (!m.level && !this.p[PAIRS[n >> 1]]) continue; const g = m.gain[k], o = w + m.late[k], r = m.ring; for (let i = 0; i < N; i++) r[(o + i) & (RING - 1)] += x[i] * g; } }
  /** The knock of the mallets in head, bar and frame; the pedal's rod and felt; the motor. */
  noises() {
    const p = this.p, K = this.knock, [a, b, c] = this.body, t = this.thump, g = p.knock / 50 * 0.0016, out = this.out, noise = (p.noise ?? 0) / 100, turn = this.spin * noise * 0.00016; for (let i = 0; i < N; i++) { const x = K[i] * (1 + 0.25 * rnd()); let y = g * (0.42 * a.next(x) + 0.2 * b.next(x) + 0.17 * c.next(x)); if (t.g || turn) { t.g *= t.k; t.lp += (rnd() * (t.g + turn) - t.lp) * 0.035; y += t.lp * 0.35; } out[i] = y; } if (t.g < 1e-5) t.g = 0;
    this.send(this.last < 0 ? 69 : clamp(this.last, 0, 127), out);
  }
  listen(X, Y) {
    const w = this.w; for (let n = 0; n < this.mics.length; n++) { const m = this.mics[n], goal = (this.p[PAIRS[n >> 1]] / 100) ** 1.5; if (!goal && !m.level) continue; let g = m.level; const d = (goal - g) * 0.06 / N, to = n & 1 ? Y : X, r = m.ring, f = m.shelf; for (let i = 0; i < N; i++) { const j = (w + i) & (RING - 1), x = r[j]; r[j] = 0; g += d; to[i] += f.next(x) * g; } m.level = Math.abs(goal - g) < 1e-5 ? goal : g; if (!m.level) r.fill(0); } this.w = (w + N) & (RING - 1);
  }
  /** The pickup feels only the bars, not the tubes, so the fans are silent in it; the amp's tremolo takes their place. */
  amplify(x, X, Y) {
    const p = this.p, a = this.amp, sr = this.sr, pre = 0.55 * 2 ** (0.62 * p.drive), post = 0.18 / (0.35 + 0.08 * p.drive); let g = a.mix; const d = (p.pickup / 100 - g) * 0.06 / N, t0 = a.g ?? 1; a.t = (a.t + p.tremRate * N / sr) % 1; const t1 = a.g = 1 - p.tremDepth / 100 * 0.85 * (0.5 + 0.5 * sine(a.t));
    for (let i = 0; i < N; i++) { g += d; const y = a.lp.next(a.low.next(a.high.next(a.hp.next((a.tube.next(x[i] * pre + 0.15) - 0.1489) * post)))) * g * (t0 + (t1 - t0) * i / N); X[i] += y; Y[i] += y; } a.mix = g;
  }
  finish(X, Y, L, R) {
    const p = this.p, [a, b] = this.low, g0 = this.level ?? this.volume(), g1 = this.level = g0 + (this.volume() - g0) * 0.05, s0 = this.wide ?? p.width / 60, s1 = this.wide = s0 + (p.width / 60 - s0) * 0.02, wet = p.wet / 100, rin = this.rin; a.run(X); b.run(Y);
    for (let i = 0; i < N; i++) { const g = g0 + (g1 - g0) * i / N, m = (X[i] + Y[i]) / 2 * g, d = (X[i] - Y[i]) / 2 * g * (s0 + (s1 - s0) * i / N); rin[i] = m; X[i] = m + d; Y[i] = m - d; }
    if (this.hall && wet) this.room.run(rin, X, Y, { ...this.hall, gain: this.hall.gain * (1.5 * wet * wet + 0.25 * wet) }); const t = p.trim ?? 1; for (let i = 0; i < N; i++) { L[i] += knee(X[i] * t); R[i] += knee(Y[i] * t); }
  }
  volume() { return (this.p.vol / 80) ** 2 * 1.4 * (0.15 + 0.85 * this.expr); }
  status() { const ring = []; for (const b of this.act) { const v = clamp((Math.log10(b.level + 1e-9) + 3.6) / 3.4, 0, 1); if (v > 0.02) ring.push(b.k, Math.round(v * 100) / 100); } return { ring, lift: Math.round(this.lift * 100) / 100, turn: this.turn, spin: this.spin, last: this.last }; }
}
const IDLE = { held: false, root: 1.1 }, HUMS = new Set(['bar', 'age', 'a4', 'stretch', 'tubes', 'temp', 'fit']);
