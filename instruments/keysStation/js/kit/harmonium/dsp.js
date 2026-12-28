// The harmonium's sound, computed from how it works. A brass tongue swings almost like a pendulum through
// a close-fitting slot and chops the air: one large puff and one small one each turn. The swing itself is a
// sine, so the sound of every reed is that chopping, worked out once for ten sizes of swing and played
// back between them. Bellows fill a reservoir; its pressure drives, brightens and slightly flattens all reeds.
import { Biquad, clamp, Engine, mix, N, reach, Reverb, rnd, sine, Svf, TAU } from '../../dsp/common.js';
import { DRONES, JUST, PUMP_NOTE, PYTH, rig, SHRUTI } from './data.js';

// ---------------------------------------------------------------- one turn of a reed
const LEVELS = 10, U0 = 0.1, DU = 0.17, MIPS = 9, SIZE = 2048;
/** In-place fast Fourier transform; sign −1 to the spectrum, 1 back. */
function fft(re, im, sign) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1; for (let k = 0; k < h; k++) { const a = sign * TAU * k / len, c = Math.cos(a), s = Math.sin(a); for (let i = k; i < n; i += len) { const q = i + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[i] - x; im[q] = im[i] - y; re[i] += x; im[i] += y; } } }
}
/**
 * How each kind of reed is made, in units of a normal swing. gap: how far the resting tongue stands off its slot;
 * thick: the plate it passes through; clear: air that slips by inside the slot (rounds the corners); edge: how
 * strongly fast changes of the flow are heard, 1 being its plain derivative. With more air the swing soon stops growing
 * but the slot is shut faster, which brightens the sound (how much is set by ear and measurement, not derived).
 */
const REEDS = {
  bass: { gap: 0.26, thick: 0.5, clear: 0.05, edge: 1 }, male: { gap: 0.24, thick: 0.45, clear: 0.045, edge: 0.96 }, female: { gap: 0.22, thick: 0.4, clear: 0.05, edge: 0.92 },
  round: { gap: 0.4, thick: 0.6, clear: 0.16, edge: 0.75 }, plain: { gap: 0.32, thick: 0.5, clear: 0.1, edge: 0.88 }, bright: { gap: 0.2, thick: 0.4, clear: 0.05, edge: 1 }, thin: { gap: 0.06, thick: 0.75, clear: 0.035, edge: 1.12 }, soft: { gap: 0.45, thick: 0.6, clear: 0.2, edge: 0.7 },
};
const ALONG = [[1, 0.55], [0.86, 0.19], [0.7, 0.13], [0.5, 0.08], [0.3, 0.05]];   // the tongue bends: its tip swings widest and passes most air, the sides near the rivet little
const MADE = {};
/** Works out one more size of swing for this kind of reed; true once all are there. A step takes about a millisecond, so the audio thread can fit them in. */
function shape(kind) {
  const { gap, thick, clear, edge } = REEDS[kind], made = (MADE[kind] ||= { all: [], set: null }), all = made.all, l = all.length; if (made.set) return true;
  const u = U0 + l * DU, swing = u < 1 ? u : 1 + 0.4 * (u - 1), sharp = edge + 0.3 * (u - 1), re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  for (let i = 0; i <= SIZE / 2; i++) { const z = gap - 0.08 * swing + swing * Math.cos(TAU * i / SIZE); let sum = 0; for (const [s, part] of ALONG) { const x = s * z, out = x > 0 ? x : x < -thick ? -thick - x : 0, a = Math.sqrt(clear * clear + out * out); sum += part * a / (1 + 0.35 * a); } re[i] = re[(SIZE - i) % SIZE] = sum; }   // out and back are the same path
  fft(re, im, -1); const w = (h) => h ** sharp / SIZE; let e = 0; for (let h = 1; h <= 256; h++) e += 2 * (re[h] ** 2 + im[h] ** 2) * w(h) ** 2; all[l] = { e: Math.sqrt(e), mips: [] };
  for (let m = 0; m < MIPS; m++) {
    const H = 256 >> m, n = Math.min(SIZE, Math.max(64, 8 * H)), a = new Float64Array(n), b = new Float64Array(n); for (let h = 1; h <= H; h++) { const k = w(h) * (h > H * 0.7 && m < 4 ? 1 - 0.6 * (h / H - 0.7) / 0.3 : 1); a[h] = re[h] * k; b[h] = im[h] * k; a[n - h] = a[h]; b[n - h] = -b[h]; }
    fft(a, b, 1); const t = new Float32Array(n + 1); for (let i = 0; i <= n; i++) t[i] = a[i % n]; all[l].mips.push(t);
  }
  if (all.length < LEVELS) return false; const unit = 1 / all[5].e; for (const x of all) for (const t of x.mips) for (let i = 0; i < t.length; i++) t[i] *= unit; made.set = all.map((x) => x.mips); return true;
}

// ---------------------------------------------------------------- the banks
/** on: the stop that opens it; oct: semitones from the key; side: −1 or 1 for a stop of half the keys; tint: which resonances it sits in. */
const SPLIT = 65, BANKS = [
  { on: 'bass', voice: 0, kind: 'bass', oct: -12, lvl: 'bassLvl', gain: 1, off: 0, tint: 0 }, { on: 'male', voice: 0, kind: 'male', oct: 0, lvl: 'maleLvl', gain: 1, off: 1, tint: 1 }, { on: 'female', voice: 0, kind: 'female', oct: 12, lvl: 'thirdLvl', gain: 1.25, off: -0.6, tint: 2 },
  { on: 'cor', voice: 1, side: -1, kind: 'plain', oct: 0, lvl: 'maleLvl', gain: 0.85, off: 0, tint: 1 }, { on: 'flute', voice: 1, side: 1, kind: 'plain', oct: 0, lvl: 'maleLvl', gain: 0.85, off: 0, tint: 1 }, { on: 'bourdon', voice: 1, side: -1, kind: 'round', oct: -12, lvl: 'bassLvl', gain: 1, off: 0.4, tint: 0 }, { on: 'clarinette', voice: 1, side: 1, kind: 'round', oct: -12, lvl: 'bassLvl', gain: 1, off: 0.4, tint: 0 },
  { on: 'clairon', voice: 1, side: -1, kind: 'bright', oct: 12, lvl: 'thirdLvl', gain: 0.55, off: -0.5, tint: 2 }, { on: 'fifre', voice: 1, side: 1, kind: 'bright', oct: 12, lvl: 'thirdLvl', gain: 0.5, off: -0.5, tint: 2 }, { on: 'basson', voice: 1, side: -1, kind: 'thin', oct: 0, lvl: 'maleLvl', gain: 0.6, off: -0.4, tint: 4 }, { on: 'hautbois', voice: 1, side: 1, kind: 'thin', oct: 0, lvl: 'maleLvl', gain: 0.6, off: -0.4, tint: 4 },
  { on: 'celeste', voice: 1, side: 1, kind: 'soft', oct: -12, lvl: 'bassLvl', gain: 0.75, off: 1, tint: 0 }, { on: 'celeste', voice: 1, side: 1, kind: 'soft', oct: -12, lvl: 'bassLvl', gain: 0.75, off: -1, tint: 0 },
];
const DRONE = BANKS.length, TINTS = 5;
/** Resonances of the reed cells and chambers: [Hz, dB, Q] twice for each tint. */
const TINT = [[[[420, 5, 1.1], [1500, 4, 0.9]], [[850, 5, 1], [2500, 5, 1]], [[1500, 4, 1], [3600, 4, 1.1]], [[480, 4, 1], [1700, 3, 1]], [[1000, 0, 1], [2000, 0, 1]]], [[[350, 3, 0.9], [1100, 2, 1]], [[650, 3, 0.9], [1900, 2, 1]], [[1300, 2, 1], [3000, 3, 1]], [[480, 4, 1], [1700, 3, 1]], [[1150, 7, 1.6], [2900, 5, 1.4]]]];
const BOX = [[165, 3, 1.4], [390, 2.5, 1.6], [1150, -2.5, 1.2]];            // the wooden case itself
const ROOMS = [{ size: 0.7, time: 0.75, damp: 4500, pre: 0.006, gain: 1.1 }, { size: 1.3, time: 2.3, damp: 4000, pre: 0.02, gain: 0.9 }, { size: 1.9, time: 4.2, damp: 3200, pre: 0.035, gain: 0.8 }];   // as SPACES in data.js
const PN = 0.8, LEAST = 0.2, STROKE = 5;                                    // normal pressure and the least that moves a reed, in kPa; litres in one full stroke
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return 2 * (s - Math.floor(s)) - 1; };

/** One brass reed and the pallet under its key. */
class Reed {
  constructor(bank, m) { this.bank = bank; this.m = m; this.held = false; this.most = 1; this.open = 0; this.rate = 0; this.a = 0; this.g = 0; this.at = 0; this.ph = 0.25 + 0.25 * hash(m, bank); this.ver = -1; this.busy = false; this.w = hash(m + 3, bank + 7); this.d = hash(m, bank + 29); }
}

export class Harmonium extends Engine {
  constructor(sr) {
    super(sr); this.keys = new Map(); this.kept = new Set(); this.reeds = new Map(); this.act = []; this.want = new Map(); this.air = new Float32Array(DRONE + 5); this.ver = 0;
    this.fill = 0.8; this.pr = PN; this.b = 0.2; this.ph = 0; this.jit = 1; this.used = 0; this.cons = 0; this.inflow = 0; this.linger = 0; this.awake = false; this.hand = 0; this.goal = 0.2; this.stroke = -1; this.was = false; this.size = 1; this.boost = 0; this.exp = 1; this.tp = 0; this.P = 0; this.count = 0;
    const two = () => [new Float32Array(N), new Float32Array(N)]; this.bus = Array.from({ length: TINTS }, two); this.live = new Uint8Array(TINTS); this.rest = new Uint16Array(TINTS); this.tf = this.bus.map(() => [0, 1, 2, 3].map(() => new Biquad())); this.out = two(); this.bf = [0, 1].map(() => Array.from({ length: BOX.length + 2 }, () => new Biquad())); this.send = new Float32Array(N); this.rv = new Reverb(sr);
    this.hiss = new Svf(); this.whoosh = new Svf(); this.knock = [new Svf(), new Svf()]; this.hit = 0; this.puff = 0; this.kick = 0; this.side = 0; this.h0 = this.w0 = 0; this.vol = 0; this.todo = []; this.beat = 0; for (const k of ['bass', 'male', 'female']) while (!shape(k));
  }

  // ---------------------------------------------------------------- settings
  changed(path) {
    const p = this.p; this.ver++; if (!this.act.length) this.vol = (p.volume / 80) ** 1.5 * (p.trim ?? 1); if (path === null || path === 'voice' || path === 'third') { this.banks = BANKS.map((b) => (b.on === 'female' && p.third ? { ...b, kind: 'male', oct: 0, off: -1, tint: 1, gain: 1 } : b)); this.todo = [...new Set(this.banks.filter((b) => b.voice === p.voice).map((b) => b.kind))].filter((k) => !MADE[k]?.set); }   // the European reeds are made while playing, one step at a time
    if (path === null || /^(voice|third|coupler|scale)$/.test(path)) this.rekey();
    if (path && (path in STOPS || path === 'coupler')) { this.bump(0.8, 0.3); if (/^d\d$/.test(path)) this.wake(2.5); }        // a knob knocks; a drone pulled with no key down is heard for a moment
  }
  other(k, v) {
    if (k === 'bellows') { this.hand = 1.4; this.goal = clamp(v, 0, 1); this.wake(1.5); } else if (k === 'pump') { this.stroke = 0; this.wake(1.5); }
  }
  control(k, v) { if (k === 'mod' && !this.p.auto) { this.hand = 1.4; this.goal = v; this.wake(1.5); } super.control(k, v); }   // with nobody pumping, the wheel is the bellows
  wake(sec) { if (!this.awake && this.p.auto) this.fill = Math.max(this.fill, 0.78); this.awake = true; this.linger = Math.max(this.linger, sec); }

  // ---------------------------------------------------------------- keys
  on(n, v) {
    if (n === PUMP_NOTE[this.p.pumpKey]) { this.other('pump', 1); return; }
    this.kept.delete(n); this.keys.set(n, v); this.wake(2); this.rekey(); this.bump(0.35 + 0.65 * v, (n - 66) / 40);
  }
  off(n) { if (this.pedal && this.keys.has(n)) this.kept.add(n); else if (this.keys.delete(n)) { this.rekey(); this.bump(0.35, (n - 66) / 40); } }
  pedaled() { if (this.pedal) return; for (const n of this.kept) this.keys.delete(n); this.kept.clear(); this.rekey(); }
  release() { this.keys.clear(); this.kept.clear(); this.rekey(); this.awake = false; this.linger = 0; this.stroke = -1; }
  /** Which reeds the keys now open. The scale changer slides the keys along the reeds; the coupler pulls down a second key, if there is one. */
  rekey() {
    const p = this.p, want = this.want, add = (k, v) => { for (let b = 0; b < DRONE; b++) { const q = this.banks[b]; if (q.voice !== p.voice || (q.side && (k >= SPLIT) !== q.side > 0)) continue; const id = b * 256 + clamp(k + p.scale + q.oct, 0, 140); if (!(want.get(id) >= v)) want.set(id, v); } };
    want.clear(); for (const [n, v] of this.keys) { add(n, v); const c = n + [0, -12, 12][p.coupler]; if (p.coupler && n >= rig.lo && n <= rig.hi && c >= rig.lo && c <= rig.hi) add(c, v); }
    for (const r of this.act) if (r.bank < DRONE) r.held = want.has(r.bank * 256 + r.m);
    for (const [id, v] of want) { const r = this.reed(id >> 8, id & 255); if (r.held && r.open > 0) continue; r.held = true; const t = p.touch / 100; r.rate = N / this.sr / mix(0.014, 0.05 - 0.044 * v, t); r.most = 1 - 0.65 * t * (1 - v); r.a = Math.max(r.a, 0.02 * (1 + 7 * t * v)); this.start(r); }
  }
  reed(bank, m) { const id = bank * 256 + m; let r = this.reeds.get(id); if (!r) this.reeds.set(id, r = new Reed(bank, m)); return r; }
  start(r) { if (!r.busy) { r.busy = true; this.act.push(r); } }
  /** Wood knocking on felt. */
  bump(k, x) { const v = k * this.p.keyNoise / 100; this.hit = Math.min(1.5, this.hit + v); this.kick += v * 0.5; this.side = clamp(x, -1, 1); }

  // ---------------------------------------------------------------- pitch
  cents(i) { const p = this.p; switch (p.tune) { case 0: return 0; case 2: { const s = SHRUTI[i]; return 1200 * Math.log2(s ? s[p['s' + i] ? 2 : 1] : i ? 1.5 : 1) - 100 * i; } case 3: { const f = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5][i], q = f > 6 ? f - 12 : f; return -q * 3.4216; } default: return 1200 * Math.log2((p.tune === 1 ? JUST : PYTH)[i]) - 100 * i; } }   // meantone: every fifth 5.4 cents narrow, so 3.42 below an equal one
  hz(m, off) { const p = this.p, i = (((m - p.sa) % 12) + 12) % 12; return p.a4 * 2 ** ((m - 69) / 12 + (this.cents(i) + off) / 1200); }
  droneAt(i) { const d = DRONES[this.p.droneSet]; return d.at ? d.at[i] : 48 + this.p.sa + d.sa[i]; }

  // ---------------------------------------------------------------- air
  breathe(dt) {
    const p = this.p, V = p.voice && p.express ? 0.7 : p.reserve, hold = this.keys.size > 0 || (p.droneRun === 1 && this.awake && !p.voice && (p.d0 || p.d1 || p.d2 || p.d3 || p.d4)); if (!hold && this.awake && (this.linger -= dt) <= 0) this.awake = false; if (hold) this.linger = Math.max(this.linger, 2);
    this.cons += (this.used - this.cons) * reach(0.35, this.sr, N); let q = 0; const was = this.b; this.hand = Math.max(0, this.hand - dt);
    if (this.stroke >= 0) { this.stroke += dt / 0.7; const s = this.stroke; this.b = s < 0.3 ? this.b * (1 - reach(0.05, this.sr, N)) : s < 1 ? Math.max(this.b, 0.5 - 0.5 * Math.cos(Math.PI * (s - 0.3) / 0.7)) : 1; if (s >= 1) this.stroke = -1; this.hand = Math.max(this.hand, 0.6); }
    else if (this.hand > 0 || !p.auto) this.b += (this.goal - this.b) * reach(0.035, this.sr, N);
    else if (this.awake) {
      // someone pumping: each stroke brings what was used plus what is missing, a little unevenly, faster when much air is needed
      const need = clamp(this.cons + (0.8 - this.fill) * V * 1.3, 0, 6), d = p.depth / 100; this.ph += dt * p.speed * this.jit * (1 + 0.25 * Math.max(0, need - 1.5)); if (this.ph >= 1) { this.ph -= 1; this.jit = 1 + 0.12 * rnd(); this.size = 1 + 0.12 * rnd(); this.puff += 0.5; } const down = this.ph < 0.6, k = down ? this.ph / 0.6 : (this.ph - 0.6) / 0.4;
      const shape = p.voice ? 1 + 0.5 * sine(2 * this.ph) : down ? Math.sin(Math.PI * k) * 2.618 : 0, much = clamp(0.25 + 0.6 * d + need / p.speed / STROKE * 0.5, 0.2, 1); q = need * (1 + (shape - 1) * d) * mix(1, this.size, d); const c = 0.5 - 0.5 * Math.cos(Math.PI * k), goal = 1 - much * (down ? 1 - c : c); this.b += (goal - this.b) * reach(0.03, this.sr, N);
    } else this.b += (0.92 - this.b) * reach(0.5, this.sr, N);
    if (this.hand > 0 || !p.auto) { const v = Math.max(0, this.b - was) / dt; q = STROKE * v; if ((v > 0.05) !== this.was) { this.was = v > 0.05; this.puff += 0.4; } } else this.goal = this.b;
    this.inflow += (q - this.inflow) * reach(0.02, this.sr, N); this.fill = clamp(this.fill + (q - this.used - p.leak / 100 * 0.6 * Math.sqrt(this.pr / PN)) * dt / V, 0, 1.15);
    // the spring presses harder on a fuller reservoir; full, the hand pushes on the air itself
    const f = this.fill, goal = p.force * Math.min(1, f / 0.08) * (0.32 + 0.6 * f) + 5 * Math.max(0, f - 1) + 0.06 * Math.min(4, this.inflow); this.pr += (goal - this.pr) * reach(0.012, this.sr, N);
    this.boost += ((p.auto ? this.mod : 0) * 0.6 + this.press * 0.5 - this.boost) * reach(0.05, this.sr, N); this.exp += (this.expr - this.exp) * reach(0.03, this.sr, N);
    return this.fill > 0.02 ? (this.pr + this.boost) * (0.2 + 0.8 * this.exp ** 1.5) : this.pr;
  }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    const p = this.p, sr = this.sr, dt = N / sr; if (this.todo.length && (this.beat = (this.beat + 1) & 7) === 0 && shape(this.todo[0])) this.todo.shift(); let P = this.breathe(dt), used = 0; if (p.trem) { this.tp += p.tremRate * Math.sqrt(clamp(P / PN, 0.1, 2)) * dt; if (this.tp > 1) this.tp -= 1; } const flap = p.trem ? 1 - p.tremDepth / 100 * 0.75 * (0.5 + 0.5 * sine(this.tp)) ** 1.4 : 1;
    this.P = P; const stop = dt / 0.07;
    for (let b = 0; b < DRONE; b++) { const q = this.banks[b], on = q.voice === p.voice && p[q.on] ? 1 : 0; this.air[b] = clamp(this.air[b] + (on ? stop : -stop), 0, 1); }
    for (let i = 0; i < 5; i++) { const on = p['d' + i] && this.awake && !p.voice ? 1 : 0, k = DRONE + i; this.air[k] = clamp(this.air[k] + (on ? dt / 0.12 : -dt / 0.35), 0, 1); if (on) { const r = this.reed(k, this.droneAt(i)); if (!r.held) { r.held = true; r.rate = 0.02; r.most = 1; r.a = Math.max(r.a, 0.02); this.start(r); } } }
    this.live.fill(0); const act = this.act, bend = this.bend * p.bend; let n = 0, count = 0;
    for (let i = 0; i < act.length; i++) {
      const r = act[i], b = r.bank, drone = b >= DRONE, q = drone ? null : this.banks[b]; if (drone && r.m !== this.droneAt(b - DRONE)) r.held = false; else if (drone && this.air[b] === 0) r.held = false;
      r.open = r.held ? Math.min(r.most, r.open + r.rate) : Math.max(0, r.open - dt / 0.035); if (r.ver !== this.ver) this.trim(r, q);
      const o = r.open * this.air[b], s = 9 * o * o, pe = P * (drone ? 1 : flap) * s / (s + 1) * 1.11, over = pe - LEAST;
      // a swing grows from almost nothing by a fixed part each turn, more with more air: low reeds are slow to speak
      const top = over > 0 ? 1 - Math.exp(-over / 0.13) : 0, grow = over > 0 ? r.grow * Math.min(1.6, (over / (PN - LEAST)) ** 0.6) * (1 - (r.a / Math.max(0.05, top)) ** 2) : -r.ring; r.a = Math.max(r.held && o > 0 ? 0.015 : 0, r.a * Math.exp(clamp(grow * dt, -0.12, 0.12)));
      const u = r.a * (0.5 + 0.55 * pe / PN) * r.tone, x = clamp((u - U0) / DU, 0, LEVELS - 1.001), g = !r.set ? 0 : r.gain * Math.max(0, pe / PN) ** 0.6 * Math.min(1, u / U0); used += r.flow * r.a * Math.sqrt(Math.max(0, pe) / PN); if (r.a > 0.3 && o > 0.3) count++;
      if (g < 1e-5 && r.g < 1e-5) { r.g = 0; r.at = x; if (!r.held) { r.busy = false; r.a = 0; continue; } act[n++] = r; continue; }
      const f = r.hz * 2 ** ((-r.sag * (pe - PN) - 5 * (1 - o) * p.sag + (drone ? 0 : bend)) / 1200), inc = f / sr, mip = clamp(Math.ceil(Math.log2(256 * f / 22000)), 0, MIPS - 1), l = x | 0, A = r.set[l][mip], B = r.set[l + 1][mip], size = A.length - 1, t = r.drone ? 3 : r.tint, [bl, br] = this.bus[t]; this.live[t] = 1;
      let ph = r.ph, w = r.at - l, a = r.g; const dw = (x - r.at) / N, da = (g - r.g) / N, gl = r.gl, gr = r.gr;
      for (let k = 0; k < N; k++) { ph += inc; if (ph >= 1) ph -= 1; w += dw; a += da; const y = ph * size, j = y | 0, z = y - j, s0 = A[j] + (A[j + 1] - A[j]) * z, s1 = B[j] + (B[j + 1] - B[j]) * z, v = (s0 + (s1 - s0) * w) * a; bl[k] += v * gl; br[k] += v * gr; }
      r.ph = ph; r.at = x; r.g = g; act[n++] = r;
    }
    act.length = n; this.used = used; this.count = count; this.finish(L, R, P);
  }
  /** What of a reed depends only on the settings. */
  trim(r, q) {
    const p = this.p, b = r.bank; r.drone = !q; r.set = MADE[q ? q.kind : 'bass']?.set; r.ver = r.set ? this.ver : -1; const off = (q ? q.off * p.beat * 0.5 : 0) + r.d * p.age, f = r.hz = this.hz(r.m, off), k = f / 262; r.tint = q ? q.tint : 3; r.grow = 85 * k ** 0.77 * p.speak * (1 + 0.15 * r.w); r.ring = 30 * k ** 0.4; r.flow = 0.05 * k ** -0.5; r.sag = 10 * k ** -0.35 * p.sag; r.tone = 1 + 0.035 * p.buzz + 0.06 * r.w;
    const lvl = q ? p[q.lvl] / 80 * q.gain : p.droneLvl / 80 * 0.8; r.gain = 0.022 * lvl ** 1.3 * clamp(k, 0.25, 6) ** -0.12 * (1 + 0.1 * r.w); const x = clamp((r.m - 66) / 34, -1, 1) * p.width / 100 * 0.6; r.gl = Math.sqrt(0.5 * (1 - x)) * 1.414; r.gr = Math.sqrt(0.5 * (1 + x)) * 1.414;
  }
  finish(L, R, P) {
    const p = this.p, sr = this.sr, [ol, or] = this.out; ol.fill(0); or.fill(0);
    for (let t = 0; t < TINTS; t++) {
      if (this.live[t]) this.rest[t] = 0; else if (this.rest[t] > 300) continue; else this.rest[t]++;      // a silent bank's filters ring out, then stop costing anything
      const [a, b] = this.bus[t], f = this.tf[t], [x, y] = TINT[p.voice][t]; f[0].set('peak', x[0], sr, x[1], x[2]).run(a); f[1].set('peak', y[0], sr, y[1], y[2]).run(a); f[2].set('peak', x[0], sr, x[1], x[2]).run(b); f[3].set('peak', y[0], sr, y[1], y[2]).run(b); for (let i = 0; i < N; i++) { ol[i] += a[i]; or[i] += b[i]; } a.fill(0); b.fill(0);
    }
    // the air itself: hiss at the reeds and leaks, the rush into the reservoir, the flap valves, and knocks of keys and stops
    const air = p.airNoise / 100, hiss = this.awake || this.act.length ? air * 0.011 * Math.sqrt(this.used + p.leak / 100 * 0.5) * Math.min(1.5, P / PN) : 0, rush = p.pumpNoise / 100 * 0.05 * Math.min(1, this.inflow * 0.22), kn = this.knock, gh = Math.tan(Math.PI * 2600 / sr), gw = Math.tan(Math.PI * 420 / sr), g0 = Math.tan(Math.PI * 128 / sr), g1 = Math.tan(Math.PI * 540 / sr), fall = Math.exp(-1 / (0.006 * sr)), soft = Math.exp(-1 / (0.03 * sr)), pl = 0.5 - 0.3 * this.side;
    const dh = (hiss - this.h0) / N, dw = (rush - this.w0) / N, kick = this.kick; this.kick = 0; this.puff = Math.min(1, this.puff);
    for (let i = 0; i < N; i++) {
      this.h0 += dh; this.w0 += dw; const e = rnd(), h = (this.hiss.next(e, gh, 1.3), this.hiss.bp), w = this.whoosh.next(e, gw, 1.2), z = i ? 0 : kick; kn[0].next(z, g0, 0.22); kn[1].next(z * 0.6, g1, 0.3); this.hit *= fall; this.puff *= soft;
      const k = 0.5 * kn[0].bp + 0.22 * kn[1].bp + 0.02 * this.hit * h, air = h * this.h0 + w * (this.w0 + 0.016 * this.puff * p.pumpNoise / 100); ol[i] += air + k * 2 * pl; or[i] += air + k * 2 * (1 - pl);
    }
    this.h0 = hiss; this.w0 = rush;
    // the case, and how much of the top the closed lid keeps in
    const lid = p.lid / 100, cut = Math.round(2600 * 2 ** (2.3 * lid)); for (const [c, x] of [[0, ol], [1, or]]) { const f = this.bf[c]; BOX.forEach((q, i) => f[i].set('peak', q[0], sr, q[1], q[2]).run(x)); f[BOX.length].set('lp', cut, sr, 0, 0.6).run(x); f[BOX.length + 1].set('high', 3000, sr, -7 + 8 * lid, 0.6).run(x); }
    const loud = (p.volume / 80) ** 1.5 * (p.trim ?? 1), dg = (loud - this.vol) / N * 0.1; for (let i = 0; i < N; i++) { const g = this.vol += dg; L[i] += ol[i] *= g; R[i] += or[i] *= g; this.send[i] = 0.5 * (ol[i] + or[i]); }
    if (p.room > 0) this.rv.run(this.send, L, R, { ...ROOMS[p.space], gain: ROOMS[p.space].gain * (p.room / 100) ** 1.3 });
    for (let i = 0; i < N; i++) { L[i] = soft1(L[i]); R[i] = soft1(R[i]); }
  }
  busy() { return this.awake || this.act.length > 0 || this.hand > 0 || (!this.p.auto && this.fill > 0.03); }
  status() { return { p: this.P, fill: this.fill, b: this.b, inflow: this.inflow, reeds: this.count, awake: this.awake, tp: this.p.trem && this.awake ? this.tp : 0 }; }
}
/** Straight through up to 0.7, then bending over, so that nothing passes 1.2. */
const soft1 = (x) => { const a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.5 * (1 - Math.exp(-(a - 0.7) / 0.5))); };
const STOPS = Object.fromEntries([...new Set(BANKS.map((b) => b.on)), 'trem', 'express', 'd0', 'd1', 'd2', 'd3', 'd4'].map((k) => [k, 1]));
