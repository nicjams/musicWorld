// The Hammond: 91 tone wheels that never stop, nine contacts under every key, the scanner vibrato,
// one tube preamplifier, and a Leslie cabinet with its two rotors in front of two microphones.
import { Biquad, clamp, db, Delay, Engine, N, reach, Reverb, rnd, sat, Svf, TAU } from '../../dsp/common.js';
import { barsOf, wheelFor, wheelHz } from './data.js';

const WHEELS = 92, SOUND = 343;                            // wheels count from 1; meters per second
// ---------------------------------------------------------------- contacts
/** What each pedal switch joins: [semitones above 16', level], for the 16' and the 8' drawbar. */
const PEDAL = [[0, 0, 1], [0, 12, 0.24], [0, 19, 0.12], [1, 12, 1], [1, 24, 0.2], [1, 31, 0.09]];
const MANUAL = 61 * 9, CONTACTS = 2 * MANUAL + 25 * PEDAL.length;
/** The wheel, drawbar (0-8 upper, 9-17 lower, 18-19 pedals) and share of every contact. */
const WHEEL = new Uint8Array(CONTACTS), BAR = new Uint8Array(CONTACTS), SHARE = new Float32Array(CONTACTS).fill(1);
for (let m = 0; m < 2; m++) for (let k = 0; k < 61; k++) for (let h = 0; h < 9; h++) {
  const c = m * MANUAL + k * 9 + h; WHEEL[c] = wheelFor(k, h); BAR[c] = m * 9 + h;
  SHARE[c] = db(h < 2 ? -1.8 * k / 60 : h > 4 ? -1.6 + 1.6 * k / 60 : 0);                 // resistance wires even out the ends of the keyboard
}
for (let k = 0; k < 25; k++) PEDAL.forEach(([b, up, g], i) => { const c = 2 * MANUAL + k * PEDAL.length + i; WHEEL[c] = 1 + k + up; BAR[c] = 18 + b; SHARE[c] = 1.25 * g; });
/** The contacts of note n (see rig.manuals) as [first, how many]; notes off the end play the nearest octave. */
function contactsOf(n) {
  const ped = n >= 256, m = ped ? 2 : n >= 128 ? 1 : 0, size = ped ? 25 : 61; let k = n - 128 * m - (ped ? 24 : 36);
  while (k < 0) k += 12; while (k >= size) k -= 12; return ped ? [2 * MANUAL + k * PEDAL.length, PEDAL.length] : [m * MANUAL + k * 9, 9];
}

// ---------------------------------------------------------------- scanner vibrato
/** Where the rotor of the scanner finds the line in half a turn, for depths 1, 2 and 3 (it comes back the same way). */
const TAPS = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [0, 1, 2, 4, 6, 8, 10, 11, 12], [0, 1, 3, 6, 9, 12, 15, 17, 18]].map((t) => [...t, ...t.slice(0, 8).reverse()]);
/** The first taps are read through dividers, [series, shunt] in kilohms. */
const DIVIDE = [[27, 68], [56, 150], [39, 150], [33, 180], [18, 180], [12, 180]];
class Scanner {
  constructor(sr) {
    this.sr = sr; this.steps = Math.ceil(33000 / sr); const dt = 1 / (sr * this.steps), L = 0.5, C = 4e-9; this.v = new Float64Array(20); this.i = new Float64Array(20); this.at = 0;
    this.kl = dt / L; this.loss = 1 - 200 * this.kl; this.kc = new Float64Array(20).fill(dt / C); this.kc[18] = dt / 1e-9; this.leak = new Float64Array(20); this.gain = new Float64Array(20).fill(1);
    DIVIDE.forEach(([a, b], k) => { this.leak[k] = 1e-3 / (a + b); this.gain[k] = b / (a + b); }); this.leak[18] = 1 / 15000; this.leak = this.leak.map((g, k) => 1 / (1 + g * this.kc[k]));   // solved for the new value, so it is stable at any sample rate
  }
  /** Sends x down 18 coils and capacitors and reads them with the turning pickup. mode: V1 C1 V2 C2 V3 C3. */
  run(x, mode, spin) {
    const { v, i, kl, kc, loss, leak, gain } = this, taps = TAPS[mode >> 1], chorus = mode & 1, turn = 16 * 412 / 60 * spin / this.sr;
    for (let n = 0; n < N; n++) {
      v[0] = x[n] + 1e-18;
      for (let s = 0; s < this.steps; s++) { for (let k = 1; k < 19; k++) i[k] = i[k] * loss + kl * (v[k - 1] - v[k]); for (let k = 1; k < 19; k++) v[k] = (v[k] + kc[k] * (i[k] - i[k + 1])) * leak[k]; }
      this.at += turn; if (this.at >= 16) this.at -= 16; const p = this.at | 0, f = this.at - p, a = taps[p], b = taps[p + 1], y = v[a] * gain[a] * (1 - f) + v[b] * gain[b] * f;
      x[n] = chorus ? 0.66 * (0.85 * x[n] + y) : y * 1.08;
    }
  }
}

// ---------------------------------------------------------------- twice the sample rate, for the tubes
const HALF = [1, 3, 5, 7, 9, 11].map((k) => (k % 4 === 1 ? 1 : -1) / (Math.PI * k) * (0.54 + 0.46 * Math.cos(Math.PI * k / 13))), EVEN = 1 / (2 * HALF.reduce((a, b) => a + b, 0));
class HalfBand {
  constructor() { this.z = new Float64Array(24); this.p = 0; }
  push(x) { this.p = (this.p + 11) % 12; this.z[this.p] = this.z[this.p + 12] = x; }
  /** The value 5.5 samples ago, between two that were pushed; whole() is half a sample later. */
  between() { const { z, p } = this; let s = 0; for (let k = 0; k < 6; k++) s += HALF[k] * (z[p + 5 - k] + z[p + 6 + k]); return s * EVEN; }
  whole() { return this.z[this.p + 5]; }
}

// ---------------------------------------------------------------- the Leslie
/** wide, deep: the cabinet inside, in meters; bass: the drum's bay [Hz, dB]; hot: how early the amplifier gives in. */
const CABINET = [{ wide: 0.70, deep: 0.48, bass: [78, 3.5], top: 6200, hot: 1 }, { wide: 0.70, deep: 0.48, bass: [78, 3], top: 6900, hot: 1.45 }, { wide: 0.70, deep: 0.48, bass: [104, 5], top: 6900, hot: 1.45 }];
const HORN = 0.18, DRUM = 0.14;                            // from the axis to where the sound comes out
/** One rotor: its speed follows the motor at a steady rate, then settles. */
class Rotor {
  constructor(at) { this.at = at; this.hz = -1; }
  turn(goal, span, up, down, dt) {
    if (this.hz < 0) this.hz = goal; const d = goal - this.hz, sec = d > 0 ? up : down, step = Math.min(Math.abs(d) * Math.min(1, dt / (0.15 * sec)), span * dt / (0.98 * sec));
    this.hz += Math.sign(d) * step; this.at = (this.at + this.hz * dt) % 1;
  }
}
/** One way of the sound from a rotor to a microphone; what it is at the end of a block is reached in a straight line. */
class Path {
  constructor() { this.d = -1; this.g = this.k = this.z = 0; }
  aim(d, g, k) { if (this.d < 0) { this.d = d; this.g = g; this.k = k; } this.dd = (d - this.d) / N; this.dg = (g - this.g) / N; this.dk = (k - this.k) / N; }
  add(line, out) { for (let i = 0; i < N; i++) { this.d += this.dd; this.g += this.dg; this.k += this.dk; this.z += (line.at(this.d + N - 1 - i) - this.z) * this.k; out[i] += this.z * this.g; } }
}
export class Leslie {
  constructor(sr) {
    this.sr = sr; this.horn = new Rotor(0.1); this.drum = new Rotor(0.6); this.hl = new Delay(sr * 0.04); this.dl = new Delay(sr * 0.04); this.ways = [0, 1].map(() => ({ horn: [0, 1, 2, 3].map(() => new Path()), drum: [0, 1].map(() => new Path()) }));
    this.up = new HalfBand(); this.down = new HalfBand(); this.side = new HalfBand(); this.dc = this.dc2 = this.sag = this.heat = 0; this.cross = new Svf(); this.bass = new Biquad(); this.floor = new Biquad(); this.voice = new Biquad(); this.top = new Biquad(); this.low = new Float32Array(N); this.high = new Float32Array(N); this.mic = null;
  }
  /** Moves the rotors by one block. speed: 0 slow, 1 brake, 2 fast. */
  turn(l, speed) {
    const dt = N / this.sr, go = (r, slow, fast, up, down) => r.turn([slow, 0, fast][speed] / 60, (fast - slow) / 60, up, down, dt);
    go(this.horn, l.hornSlow, l.hornFast, l.hornUp, l.hornDown); go(this.drum, l.drumSlow, l.drumFast, l.drumUp, l.drumDown);
  }
  /** Two triodes and a push-pull pair, at twice the sample rate. */
  amplifier(x, drive) {
    const pre = 0.2 * 2 ** (drive * 0.52), post = 0.75 * (1 + 0.5 * pre) / pre, off = sat(0.18), ks = reach(0.05, this.sr), kd = TAU * 18 / (2 * this.sr); let top = 0;
    const tube = (v) => { let y = sat(v * pre + 0.18) - off; this.dc += (y - this.dc) * kd; y = (y - this.dc) * 1.35 / (1 + 0.3 * this.sag); y = sat(y + 0.05 * y * y); this.dc2 += (y - this.dc2) * kd; return y - this.dc2; };
    for (let i = 0; i < N; i++) { this.up.push(x[i]); const a = tube(this.up.between()), b = tube(this.up.whole()); this.down.push(b); this.side.push(a); x[i] = 0.5 * (this.down.between() + this.side.whole()) * post; const e = Math.abs(b); this.sag += (e - this.sag) * ks; top = Math.max(top, e); }
    this.heat += (top - this.heat) * 0.004;
  }
  run(x, l, L, R) {
    const sr = this.sr, c = CABINET[l.model], g = Math.tan(Math.PI * 800 / sr), { low, high } = this; this.amplifier(x, l.drive * c.hot ** 0.5 + (c.hot - 1));
    this.floor.set('hp', 42, sr, 0, 0.8).run(x); for (let i = 0; i < N; i++) { this.cross.next(x[i], g, 1.414); low[i] = this.cross.lp; high[i] = this.cross.hp; }
    this.bass.set('peak', c.bass[0], sr, c.bass[1], 0.9).run(low); this.voice.set('peak', 2100, sr, 3.5, 0.8).run(high); this.top.set('lp', c.top, sr, 0, 0.75).run(high);
    for (let i = 0; i < N; i++) { this.hl.push(high[i]); this.dl.push(low[i]); }
    this.aim(l, c); for (let m = 0; m < 2; m++) { const out = m ? R : L, w = this.ways[m]; for (const p of w.horn) p.add(this.hl, out); for (const p of w.drum) p.add(this.dl, out); }
  }
  /** Follows the sound from the turning mouths to both microphones: straight, and by way of the walls. */
  aim(l, c) {
    const m = this.mic ||= { d: l.dist, a: l.angle, s: l.spread, b: l.bal }, k = 0.01; m.d += (l.dist - m.d) * k; m.a += (l.angle - m.a) * k; m.s += (l.spread - m.s) * k; m.b += (l.bal - m.b) * k;
    const far = m.d + c.deep / 2, near = Math.max(0, far - 0.42), unit = this.sr / SOUND, W = c.wide / 2, D = c.deep / 2, bh = Math.min(1, 1 + m.b) * 1.5, bd = Math.min(1, 1 - m.b) * 1.15;
    const ah = TAU * this.horn.at, hx = HORN * Math.sin(ah), hy = HORN * Math.cos(ah), ad = -TAU * this.drum.at, dx = DRUM * Math.sin(ad), dy = DRUM * Math.cos(ad);
    for (let s = 0; s < 2; s++) {
      const a = (m.a + (s ? 0.5 : -0.5) * m.s) * TAU / 360, mx = far * Math.sin(a), my = far * Math.cos(a), w = this.ways[s], side = Math.sin(a);
      const way = (p, x, y, ux, uy, r, gain, horn) => {      // from (x, y), sent out in the direction (ux, uy)
        // only the wall across from a microphone can send it anything
        const vx = mx - x, vy = my - y, d = Math.hypot(vx, vy), f = 0.5 + 0.5 * (vx * ux + vy * uy) / (d * r), late = Math.max(0, d - near) * unit;
        if (horn) p.aim(late, gain * far / d * (0.4 + 0.6 * f), 1 - Math.exp(-TAU * (1300 + 9500 * f * f) / this.sr)); else p.aim(late, gain * far / d * (0.42 + 0.58 * f), 1 - Math.exp(-TAU * (320 + 1300 * f) / this.sr));
      };
      way(w.horn[0], hx, hy, hx, hy, HORN, bh, true); way(w.horn[1], 2 * W - hx, hy, -hx, hy, HORN, bh * 0.55 * clamp(0.5 - side, 0, 1), true); way(w.horn[2], -2 * W - hx, hy, -hx, hy, HORN, bh * 0.55 * clamp(0.5 + side, 0, 1), true); way(w.horn[3], hx, -2 * D - hy, hx, -hy, HORN, bh * 0.42, true);
      way(w.drum[0], dx, dy, dx, dy, DRUM, bd, false); way(w.drum[1], dx, -2 * D - dy, dx, -dy, DRUM, bd * 0.35, false);
    }
  }
}

// ---------------------------------------------------------------- the organ
const VIBRATO = 0, STRAIGHT = 1, STRUCK = 2;               // where a contact sends its tone: through the scanner, past it, or to the percussion
export class Hammond extends Engine {
  constructor(sr) {
    super(sr); this.keys = new Map(); this.phase = Float64Array.from({ length: WHEELS }, () => 0.5 + 0.5 * rnd()); this.even = Float32Array.from({ length: WHEELS }, rnd); this.level = new Float32Array(WHEELS); this.wave = new Float32Array(WHEELS * N); this.turning = new Uint8Array(WHEELS);
    this.gate = new Uint8Array(CONTACTS); this.want = new Uint8Array(CONTACTS); this.env = new Float32Array(CONTACTS); this.flips = new Uint8Array(CONTACTS); this.count = new Int32Array(CONTACTS); this.moving = []; this.order = Float32Array.from({ length: CONTACTS }, () => 0.5 + 0.5 * rnd());
    const three = () => [0, 1, 2].map(() => new Float32Array(WHEELS)); this.gain = three(); this.goal = three(); this.bus = [0, 1, 2].map(() => new Float32Array(N)); this.rob = new Float32Array(WHEELS).fill(1); this.sum = new Float32Array(WHEELS); this.bars = new Float32Array(20); this.struck = new Float32Array(9); this.route = [1, 1, 1];
    this.charge = 1; this.held = 0; this.crowd = this.eased = 1; this.spin = 1; this.motor = true; this.starter = 0; this.scan = new Scanner(sr); this.leslie = new Leslie(sr); this.shelf = new Biquad(); this.air = new Biquad(); this.tilt = [new Biquad(), new Biquad()]; this.block = new Biquad(); this.foot = -1; this.room = new Reverb(sr); this.inp = new Float32Array(N); this.pressed = this.wheel = false; this.wet = 0;
  }
  other(k, v) { if (k === 'sys.run') this.motor = !!v; else if (k === 'sys.start') this.starter = v ? 4.5 : 0; }
  control(k, v) { super.control(k, v); if (k === 'mod') this.wheel = this.wheel ? v > 0.4 : v > 0.6; }
  pedaled() { const m = this.p.leslie?.pedal; if (m === 1) this.pressed = this.pedal; else if (m === 2 && this.pedal) this.pressed = !this.pressed; }
  changed(path) {
    if (path === null || path === 'leslie.pedal' || path === 'leslie.speed') this.pressed = this.p.leslie.pedal === 1 && this.pedal;
    if (path === null || path === 'gen.age') { const a = this.p.gen.age / 10; for (let w = 1; w < WHEELS; w++) this.level[w] = db(this.even[w] * (0.4 + 2.6 * a) - 0.05 * Math.max(0, w - 48)); }
    if (path === null || !/^(leslie|reverb|amp)/.test(path)) this.dirty = true;
  }
  /** 0 slow, 1 brake, 2 fast: the half-moon switch, turned over by the mod wheel or the foot. */
  get speed() { const l = this.p.leslie; return (this.wheel && l.wheel) !== this.pressed ? (l.speed === 2 ? 0 : 2) : l.speed; }

  // ---------------------------------------------------------------- keys
  on(n, v) {
    const [c, len] = contactsOf(n), spread = 0.004 + 0.016 * (1 - v); if (!this.keys.has(c)) this.keys.set(c, new Set()); this.keys.get(c).add(n);
    let first = 1; for (let i = 0; i < len; i++) first = Math.min(first, this.order[c + i]); for (let i = 0; i < len; i++) this.move(c + i, 1, (this.order[c + i] - first) * spread);
  }
  off(n) { const [c, len] = contactsOf(n), by = this.keys.get(c); if (!by?.delete(n) || by.size) return; this.keys.delete(c); for (let i = 0; i < len; i++) this.move(c + i, 0, (1 - this.order[c + i]) * 0.006); }
  release() { for (const by of [...this.keys.values()]) for (const n of [...by]) this.off(n); }
  /** Starts a contact on its way to closed (1) or open (0), in so many seconds and with a few bounces. */
  move(c, to, wait) {
    if (this.want[c] === to) return; this.want[c] = to; this.dirty = true; const more = Math.round((0.5 + 0.5 * rnd()) * this.p.gen.click * (to ? 0.35 : 0.15)); this.flips[c] = 2 * more + (this.gate[c] !== to ? 1 : 0); this.count[c] = wait * this.sr;
    if (!this.moving.includes(c)) { this.moving.push(c); if (this.env[c] === 1) this.settle(c, -1); }
  }
  /** Hands a contact over to the steady part of the sound (1), or takes it out of there (-1). */
  settle(c, way) {
    const w = WHEEL[c], b = BAR[c], x = way * SHARE[c] * this.rob[w]; this.dirty = true; const r = this.route[b < 9 ? 0 : b < 18 ? 1 : 2]; this.gain[r][w] += x * this.bars[b]; if (b < 9) this.gain[STRUCK][w] += x * this.struck[b];
  }
  /** After any change: what every drawbar gives, and how much of every wheel goes where. */
  wire() {
    const p = this.p, age = p.gen.age / 10, out = (d) => (d > 0 ? 10 ** ((d - 8) * 0.15) : db(-62 + 22 * age)), L = this.bars, perc = p.perc.on && p.up.key === 11; this.dirty = false;
    barsOf(p.up, 'up').forEach((d, h) => { L[h] = out(d) * (perc && !p.perc.soft ? 0.7 : 1); }); barsOf(p.lo, 'lo').forEach((d, h) => { L[9 + h] = out(d); }); p.ped.forEach((d, h) => { L[18 + h] = out(d); }); if (perc && !p.perc.keep) L[8] = 0;
    this.struck.fill(0); if (perc) this.struck[p.perc.third ? 4 : 3] = p.perc.soft ? 0.65 : 1.3; this.route = [p.vib.up ? VIBRATO : STRAIGHT, p.vib.lo ? VIBRATO : STRAIGHT, STRAIGHT];
    // a wheel shared by several contacts gives each of them less, and many keys together weigh on all
    const S = this.sum.fill(0), r = 0.05 * p.gen.rob; let n = 0; this.held = 0; for (let c = 0; c < CONTACTS; c++) if (this.want[c]) { S[WHEEL[c]] += SHARE[c] * L[BAR[c]]; if (c < MANUAL) this.held++; if (c < 2 * MANUAL) n++; }
    this.crowd = 1 / (1 + 0.16 * r * Math.max(0, n / 9 - 1)); for (let w = 1; w < WHEELS; w++) this.rob[w] = 1 / (1 + r * Math.max(0, S[w] - 1) * 0.6);
    for (const g of this.goal) g.fill(0); for (let c = 0; c < CONTACTS; c++) if (this.env[c] === 1 && !this.moving.includes(c)) { const w = WHEEL[c], b = BAR[c], x = SHARE[c] * this.rob[w]; this.goal[this.route[b < 9 ? 0 : b < 18 ? 1 : 2]][w] += x * L[b]; if (b < 9) this.goal[STRUCK][w] += x * this.struck[b]; }
    // leakage: the other wheel on the same shaft, the neighbors in the bin, and the wires next to each other
    const k = db(-56 + 27 * age); for (const g of [this.goal[0], this.goal[1]]) { const q = S.set(g) || S; for (let w = 1; w < WHEELS; w++) if (q[w] > 0.01) for (const [d, a] of [[48, 1], [-48, 1], [1, 0.5], [-1, 0.5], [12, 0.6], [-12, 0.6], [5, 0.35], [-7, 0.35]]) if (w + d > 12 && w + d < WHEELS) g[w + d] += k * a * q[w]; }
  }
  busy() { const on = this.keys.size > 0 || this.moving.length > 0; if (!on) this.idle(); return on; }
  /** The rotors and the tone wheels go on turning while nothing sounds: then the host only asks busy(), once per block. */
  idle() { this.motors(); this.leslie.turn(this.p.leslie, this.speed); }
  /** The run motor only holds a generator that is already near its speed; the starter gets it there. */
  motors() {
    const dt = N / this.sr; if (this.starter > 0) { this.starter -= dt; if (!this.motor || this.spin < 0.97) this.spin = Math.min(1.04, this.spin + dt * 0.42); }
    if (this.motor && this.spin > 0.9) this.spin += (1 - this.spin) * Math.min(1, 5 * dt); else if (this.starter <= 0) this.spin = Math.max(0, this.spin - dt * (0.05 + 0.22 * this.spin));
  }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    const p = this.p, sr = this.sr, { bus } = this; this.motors(); if (this.dirty) this.wire(); for (const b of bus) b.fill(0); this.tones(); this.contacts();
    // the percussion decays while any upper key is down and needs a moment without keys to charge again
    const fall = Math.exp(-1 / (sr * (p.perc.fast ? 0.145 : 0.6))), low = this.held > 0; for (let i = 0; i < N; i++) { bus[2][i] *= this.charge; if (low) this.charge *= fall; } if (!low) this.charge += (1 - this.charge) * reach(0.012, sr, N);
    if (p.vib.up || p.vib.lo || this.wet > 1e-6) { let top = 0; for (const x of bus[0]) top = Math.max(top, Math.abs(x)); this.wet = Math.max(top, this.wet * 0.98); this.scan.run(bus[0], p.vib.mode, this.spin); }
    this.preamp(bus, p); const l = p.leslie; this.leslie.turn(l, this.speed);
    if (l.model < 3) this.leslie.run(bus[0], l, L, R); else for (let i = 0; i < N; i++) { L[i] = R[i] = bus[0][i] * 1.1; }
    if (p.reverb.wet > 0) { const w = (p.reverb.wet / 10) ** 1.4, t = p.reverb.time; for (let i = 0; i < N; i++) this.inp[i] = 0.5 * (L[i] + R[i]); this.room.run(this.inp, L, R, { size: clamp(0.45 + 0.28 * t, 0.5, 1.7), time: t, damp: 4800, pre: 0.006 + 0.006 * t, gain: 1.5 * w }); }
    const g = 0.34 * (p.trim ?? 1); for (let i = 0; i < N; i++) { L[i] = sat(L[i] * g * 0.8) * 1.25; R[i] = sat(R[i] * g * 0.8) * 1.25; }
  }
  /** Turns the wheels, and adds up those that are connected. */
  tones() {
    const { phase, wave, turning, gain, goal, bus } = this, step = this.spin / this.sr, k = reach(0.0025, this.sr, N); turning.fill(0); this.eased += (this.crowd - this.eased) * k; for (const c of this.moving) turning[WHEEL[c]] = 1;
    for (let w = 1; w < WHEELS; w++) {
      const d = HZ[w] * step, at = phase[w]; phase[w] = (at + d * N) % 1; if (!(turning[w] || goal[0][w] || goal[1][w] || goal[2][w] || gain[0][w] || gain[1][w] || gain[2][w])) continue;
      const o = w * N, cs = Math.cos(TAU * d), sn = Math.sin(TAU * d), a = this.level[w] * this.spin * this.eased; let x = Math.sin(TAU * at), y = Math.cos(TAU * at);
      for (let i = 0; i < N; i++) { const t = x * cs + y * sn; y = y * cs - x * sn; x = t; wave[o + i] = a * (w > 12 ? x : x * (1.6 - x * x * (2 - 1.2 * x * x))); }   // the lowest twelve are cut nearly square
      for (let b = 0; b < 3; b++) { let g = gain[b][w]; const to = goal[b][w]; if (!g && !to) continue; const dg = (to - g) * k / N, out = bus[b]; for (let i = 0; i < N; i++) { g += dg; out[i] += g * wave[o + i]; } gain[b][w] = !to && Math.abs(g) < 1e-6 ? 0 : g; }
    }
  }
  /** Contacts on their way: every one closes at its own moment, on whatever its wheel is doing then. */
  contacts() {
    if (!this.moving.length) return; const { moving, gate, want, env, flips, count, wave, bus } = this, sr = this.sr, k = reach(0.0025 * 0.001 ** (this.p.gen.click / 10), sr); let left = 0;
    for (const c of moving) {
      const o = WHEEL[c] * N, b = BAR[c], r = this.rob[WHEEL[c]] * SHARE[c], g = r * this.bars[b], s = b < 9 ? r * this.struck[b] : 0, out = bus[this.route[b < 9 ? 0 : b < 18 ? 1 : 2]]; let e = env[c];
      for (let i = 0; i < N; i++) { if (flips[c] && --count[c] < 0) { gate[c] ^= 1; flips[c]--; count[c] = sr * (0.0001 + 0.0003 * (1 + rnd())); } e += (gate[c] - e) * k; out[i] += wave[o + i] * e * g; if (s) bus[STRUCK][i] += wave[o + i] * e * s; }
      env[c] = e; if (!flips[c] && Math.abs(e - want[c]) < 5e-4) { env[c] = want[c]; if (want[c]) this.settle(c, 1); } else moving[left++] = c;
    }
    moving.length = left;
  }
  /** Mixes the buses into the first and sends them through the expression pedal and the tubes of the preamplifier. */
  preamp([x, dry, perc], p) {
    const sr = this.sr, foot = clamp(p.expr * this.expr, 0, 1); if (this.foot < 0) this.foot = foot; const was = 0.04 + 0.96 * this.foot ** 1.7; this.foot += (foot - this.foot) * reach(0.02, sr, N); const e = 0.04 + 0.96 * this.foot ** 1.7, q = Math.round((1 - this.foot) * 48) / 48;
    const w = p.amp.warm / 10, pre = 0.35 * (1 + 7 * w * w + w), post = 0.35 / pre + 0.36 * w * w, off = sat(0.3 * w), g = p.soft ? 0.5 : 1; for (let i = 0; i < N; i++) x[i] = (x[i] + dry[i] + perc[i]) * g * (was + (e - was) * i / N);
    this.shelf.set('low', 160, sr, 7 * q).run(x); this.air.set('high', 3500, sr, 3 * q).run(x);   // a quiet organ keeps its bass and its edge
    if (p.amp.tone) { this.tilt[0].set('low', 250, sr, -p.amp.tone).run(x); this.tilt[1].set('high', 1800, sr, p.amp.tone * 1.6).run(x); }
    for (let i = 0; i < N; i++) x[i] = (sat(x[i] * pre + 0.3 * w) - off) * post; this.block.set('hp', 25, sr).run(x);
  }
  status() { const l = this.leslie; return { rotor: [l.horn.at, l.drum.at, Math.max(0, l.horn.hz), Math.max(0, l.drum.hz)], speed: this.speed, heat: l.heat, spin: this.spin, run: this.motor, starting: this.starter > 0, struck: this.held ? this.charge : 0 }; }
}
const HZ = Float64Array.from({ length: WHEELS }, (_, w) => (w ? wheelHz(w) : 0));
