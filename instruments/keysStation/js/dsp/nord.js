// The Electro 6D: an organ section (91 tone wheels with key contacts, two transistor organs and two pipe
// organs), a piano section (bank samples plus tine, reed, clavinet and FM models), a sample synth, and
// the effects chain with its rotary speaker.
import { Biquad, Chorus, clamp, Comp, db, Delay, Echo, Engine, Env, mtof, N, Phaser, reach, Reverb, rnd, sat, sine, Svf } from './common.js';
import { Rotary } from './rotary.js';
import { Sampled, Store } from './sampler.js';
import { fromSpectrum, level, read } from './waves.js';
import { GLOBAL, PIANOS, SAMPLES, SPLITS } from '../synths/nord.js';

const FEET = [-12, 7, 0, 12, 19, 24, 28, 31, 36], ROWS = 10, CELLS = 128 * ROWS, VOX = [[[-12, 1]], [[0, 1]], [[12, 1]], [[24, 1]], [[19, 0.7], [24, 0.6]], [[24, 0.5], [28, 0.5], [31, 0.5]], [[31, 0.45], [36, 0.4], [40, 0.35], [43, 0.35]]], FARF = [[4, -12], [3, -12], [0, 0], [1, 0], [2, 0], [3, 0], [0, 12], [3, 12], [0, 19]];
const GEAR = [85 / 104, 71 / 82, 67 / 73, 105 / 108, 103 / 100, 84 / 77, 74 / 64, 98 / 80, 96 / 74, 88 / 64, 67 / 46, 108 / 70], wheel = (w) => (w > 84 ? 3840 * GEAR[w - 80] : 20 * GEAR[(w - 1) % 12] * 2 ** (1 + Math.floor((w - 1) / 12)));
const W = { sine: fromSpectrum((h) => (h === 1 ? 1 : 0)), flute: fromSpectrum((h) => [0, 1, 0.06, 0.22, 0.02, 0.07, 0, 0.03][h] || 0), voxF: fromSpectrum((h) => (h & 1 ? 1 / h ** 2.2 : 0.25 / h ** 2)), voxR: fromSpectrum((h) => 1 / h ** 0.9 * (h < 40 ? 1 : 0)), oboe: fromSpectrum((h) => [0, 0.5, 0.8, 1, 0.8, 0.5, 0.4, 0.35, 0.3, 0.2, 0.15, 0.1][h] || 0.6 / h ** 1.6), trumpet: fromSpectrum((h) => (h < 24 ? 1 / h ** 0.55 : 0)), string: fromSpectrum((h) => (h < 60 ? 1 / h ** 0.5 : 0)), bass: fromSpectrum((h) => 1 / h ** 1.7), prin: fromSpectrum((h) => (h < 14 ? Math.exp(-(h - 1) * 0.42) * (h === 2 ? 1.2 : 1) : 0)), stop: fromSpectrum((h) => (h & 1 ? 1 / h ** 2.4 : 0.05 / h)) };

/** The keyboards that are computed rather than sampled. */
export class Model {
  constructor(sr) { this.sr = sr; this.on = false; this.line = null; }
  start(o, n, v) {
    this.o = o; this.n = n; this.v = v; this.t = 0; this.p = 0; this.p2 = 0; this.e1 = this.e2 = this.e3 = 1; this.rel = false; this.on = true; this.out = 0; this.f = mtof(n); this.at = 0; this.q = undefined; this.g = 1; this.hp = 0; const x = (n - 60) / 12;
    if (o.m === 'clav') { this.line ||= new Delay(1500); this.line.b.fill(0); const P = this.sr / this.f, br = 0.12 + 0.8 * v; let z = 0; for (let i = 0; i < P + 2; i++) { const w = i / P, s = w < 0.09 ? w / 0.09 : (1 - w) / 0.91; z += ((s - 0.5) * 2 + rnd() * 0.05 - z) * br; this.line.push(z * (0.25 + 0.75 * v)); } this.lp = 0; this.k = 0.25 + 0.5 * v; this.loss = 10 ** (-3 / (this.f * 9 * 2 ** (-x * 0.7))); }
    this.d1 = Math.exp(-1 / (this.sr * (o.m === 'reed' ? 1.1 : 2.1) * 2 ** (-x * 0.55))); this.d2 = Math.exp(-1 / (this.sr * (o.m === 'fm' ? 0.22 : 0.09) * 2 ** (-x * 0.3))); this.d3 = Math.exp(-1 / (this.sr * 0.9 * 2 ** (-x * 0.4)));
  }
  off() { this.rel = true; }
  render(L, R, note, soft) {
    const o = this.o, sr = this.sr, v = this.v, f = mtof(note), dt = f / sr, w = 2 * Math.PI * dt; let top = 0; const kr = Math.exp(-1 / (sr * (soft ? 0.16 : 0.045)));
    if (o.m === 'tine') {
      const bell = o.bell * (0.02 + 0.13 * v * v) * clamp(1.4 - (note - 60) / 40, 0.2, 2), A = 0.22 + 0.95 * v ** 1.4, k = 0.8 + 1.7 * o.bark * v, c = 0.28, r = 7.1 - (note - 40) * 0.02, G = 0.95 / (0.55 + 0.45 * k) / w * (0.35 + 0.65 * v);
      for (let i = 0; i < N; i++) { this.p += dt; this.p2 += dt * r; if (this.p2 > 1) this.p2 -= 1; if (this.p > 1) this.p -= 1; this.e1 *= this.d1; this.e2 *= this.d2; if (this.at < 1) this.at = Math.min(1, this.at + 0.012); const x = A * sine(this.p) * (0.55 * this.e1 + 0.45 * this.e1 * this.e1 * this.e1), y = (x + c) * k, s = y / Math.sqrt(1 + y * y) * (1 / (1 + 0.6 * y * y)); if (this.q === undefined) this.q = s; const u = (s - this.q) * G + bell * sine(this.p2) * this.e2; this.q = s; if (this.rel) this.g *= kr; const z = u * this.g * this.at * 0.5; L[i] += z; R[i] += z; } top = this.e1 * this.g;
    } else if (o.m === 'reed') {
      const A = 0.3 + 0.62 * v; for (let i = 0; i < N; i++) { this.p += dt; if (this.p > 1) this.p -= 1; this.p2 += dt * 6.3; if (this.p2 > 1) this.p2 -= 1; this.e1 *= this.d1; this.e2 *= this.d2; if (this.at < 1) this.at = Math.min(1, this.at + 0.006); const x = A * sine(this.p) * this.e1 + 0.05 * v * sine(this.p2) * this.e2, y = x / (1.06 - 0.92 * x); this.hp += (y - this.hp) * 0.012; if (this.rel) this.g *= kr; const z = sat((y - this.hp) * 0.75) * this.g * this.at * (0.25 + 0.5 * v); L[i] += z; R[i] += z; } top = this.e1 * this.g;
    } else if (o.m === 'clav') {
      const P = sr / f - 0.5, l = this.line, a = P * 0.18, b = P * 0.36, h = this.rel ? 0.93 : 1; for (let i = 0; i < N; i++) { const y = l.at(P - 1); this.lp += (y - this.lp) * (0.55 + 0.4 * this.k); const z0 = (0.5 * (y + this.lp)); l.push(z0 * this.loss * h); const t1 = l.at(a), t2 = l.at(b), x = o.pick === 0 ? t1 : o.pick === 1 ? t2 - y * 0.6 : t1 - t2; this.hp += (x - this.hp) * 0.02; const u = (x - this.hp) * (o.pick === 2 ? 0.75 : 0.5); if (this.at < 1) this.at = Math.min(1, this.at + 0.02); L[i] += u * this.at; R[i] += u * this.at; top = Math.max(top, Math.abs(u)); } if (this.t < 0.05) top = 1;
    } else {
      const I = o.i * (0.15 + 0.95 * v * v), J = 0.1 + 0.32 * v; for (let i = 0; i < N; i++) { this.p += dt; if (this.p > 1) this.p -= 1; this.p2 += dt * 1.0015; if (this.p2 > 1) this.p2 -= 1; this.e1 *= this.d1; this.e2 *= this.d2; this.e3 *= this.d3; if (this.at < 1) this.at = Math.min(1, this.at + 0.01); if (this.rel) this.g *= kr; const m = I * 0.3 * sine(this.p * o.r) * this.e2, x = sine(this.p + J * 0.3 * sine(this.p2) * this.e3), y = sine(this.p2 + m), g = this.g * this.at * this.e1 * (0.18 + 0.4 * v); L[i] += (x * 0.6 + y * 0.5) * g; R[i] += (x * 0.5 + y * 0.6) * g; } top = this.e1 * this.g;
    }
    this.t += N / sr; if (top < 4e-4) this.on = false; return this.on;
  }
}

export class Nord extends Engine {
  constructor(sr) {
    super(sr); this.sys = { ...GLOBAL }; this.store = new Store(); this.key = []; this.keys = new Map(); this.kept = new Set(); this.pv = Array.from({ length: 36 }, () => ({ s: [new Sampled(sr), new Sampled(sr)], m: [new Model(sr), new Model(sr)], live: false, n: 0, age: 0 })); this.sv = Array.from({ length: 24 }, () => ({ s: new Sampled(sr), e: new Env(sr), live: false, n: 0, age: 0, f: [new Svf(), new Svf()], g: 0.5 })); this.age = 0;
    this.ph = new Float64Array(CELLS); this.dt = new Float64Array(CELLS); this.goal = new Float32Array(CELLS); this.gn = new Float32Array(CELLS); this.act = []; this.con = []; this.perc = 0; this.percReady = true; this.model = -1; this.vb = [new Delay(400), new Delay(400)]; this.vp = 0; this.ow = [new Float32Array(N), new Float32Array(N)];
    const two = () => [new Float32Array(N), new Float32Array(N)]; this.bus = [two(), two(), two()]; this.eq = [0, 1].map(() => [0, 1, 2].map(() => new Biquad())); this.pq = [new Biquad(), new Biquad()]; this.am = [0, 1].map(() => [0, 1, 2].map(() => new Biquad())); this.ch = new Chorus(sr); this.phz = new Phaser(sr); this.rot = new Rotary(sr); this.comp = new Comp(sr); this.echo = new Echo(sr); this.rv = new Reverb(sr); this.rin = new Float32Array(N); this.rl = 0; this.we = 0; this.wf = [new Svf(), new Svf()]; this.rmp = 0; this.res = Array.from({ length: 12 }, (_, i) => ({ d: new Delay(sr / 60), n: sr / mtof(36 + i), l: 0 })); this.rs = 0; this.tail = 0;
  }
  needs(p) { const a = PIANOS[p.piano.sel], out = []; if (p.piano.on && a.w) out.push(...a.w); if (p.synth.on) out.push(SAMPLES[p.synth.sel].w); return out; }
  other(k, v) { if (k.startsWith('sys.')) { this.sys[k.slice(4)] = v; this.dirty = true; if (/wheels|click/.test(k)) this.model = -1; } }
  changed(path) { if (path === null) { this.model = -1; } if (path === null || path.startsWith('organ')) { this.dirty = true; if (path === 'organ.model' || path === 'organ.on' || path === 'organ.oct' || path === null) this.rewire(); } if (path === 'piano.sel') this.last = null; }
  busy() { return this.con.length > 0 || this.act.length > 0 || this.pv.some((v) => v.live) || this.sv.some((v) => v.live); }

  // ---------------------------------------------------------------- keys
  /** How much of a key a section gets: 0 when the split sends it elsewhere. */
  share(zone, n) { const s = this.p.split; if (!s.on || !zone) return 1; const at = SPLITS[s.at], w = [0, 6, 12][s.width], up = w ? clamp((n - at + w) / (2 * w), 0, 1) : n >= at ? 1 : 0; return zone === 2 ? up : 1 - up; }
  on(n, v) {
    const p = this.p, m = n + p.transpose + this.sys.transpose; this.kept.delete(n); this.keys.set(n, { m, v }); this.age++;
    if (p.organ.on) this.contact(n, m);
    if (p.piano.on) { const g = this.share(p.piano.zone, n); if (g > 0) this.piano(n, m + 12 * p.piano.oct, v, g); }
    if (p.synth.on) { const g = this.share(p.synth.zone, n); if (g > 0) this.synth(n, m + 12 * p.synth.oct, v, g); }
  }
  off(n) { this.keys.delete(n); if (this.con.length && !(this.pedal && this.p.organ.sust)) this.lift(n); if (this.pedal) { this.kept.add(n); return; } this.let(n); }
  let(n) { this.lift(n); for (const v of this.pv) if (v.live && v.n === n) { v.up = true; v.s.forEach((s) => s.off()); v.m.forEach((s) => s.off()); } for (const v of this.sv) if (v.live && v.n === n) v.e.off(); }
  pedaled() { if (!this.pedal) { for (const n of this.kept) this.let(n); this.kept.clear(); } }
  release() { for (const n of [...this.keys.keys(), ...this.kept]) this.let(n); this.keys.clear(); this.kept.clear(); this.con = []; this.dirty = true; }
  piano(n, m, v, g) {
    const p = this.p.piano, d = PIANOS[p.sel], u = [v, v ** 0.75, v ** 0.55][p.touch]; if (p.mono) for (const x of this.pv) if (x.live) { x.s.forEach((s) => s.off()); x.m.forEach((s) => s.off()); }
    const x = this.free(this.pv); x.live = true; x.n = n; x.m0 = m; x.age = this.age; x.g = g; x.up = false; x.d = d; x.on = []; x.lp = [0, 0]; x.v = u;
    if (d.w) d.w.forEach((w, i) => { if (x.s[i].start(this.store, w, m, d.felt ? u * 0.6 : u, d.felt ? 0.7 : 0.8)) x.on.push([x.s[i], d.g ? d.g[i] : 1, 0]); }); else { x.m[0].start(d, m, u); x.on.push([x.m[0], 1, 1]); if (d.also) { x.m[1].start(d.also, m, u); x.on.push([x.m[1], 0.5, 1]); } } if (!x.on.length) x.live = false;
  }
  synth(n, m, v, g) { const p = this.p.synth, x = this.free(this.sv), sens = [0, 0.4, 0.75, 1][p.dyn]; if (!x.s.start(this.store, SAMPLES[p.sel].w, m, 0.35 + 0.65 * v, 0.2)) return; x.live = true; x.n = n; x.m0 = m; x.age = this.age; x.g = g * (1 - sens + sens * v ** 1.4); x.v = v; x.e.kill(); x.e.on(true); }
  free(list) { let b = list[0], low = 1e18; for (const v of list) { const s = v.live ? (v.up || v.e?.stage === 6 ? v.age : v.age + 1e9) : -1; if (s < low) { low = s; b = v; } } return b; }

  // ---------------------------------------------------------------- organ
  rewire() { this.con = []; if (this.p.organ?.on) for (const [n, k] of this.keys) this.contact(n, k.m, true); this.dirty = true; }
  contact(n, m, quiet) {
    const o = this.p.organ, s = this.p.split, g = this.share(o.dual && s.on ? 0 : o.zone, n), low = o.dual && s.on && n < SPLITS[s.at] ? 1 : 0; if (g <= 0) return; let k = m + 12 * o.oct + (low ? 12 : 0); const add = (cell, bar, w = 1) => this.con.push({ n, cell, bar, w: w * g, low, t: quiet ? 0 : Math.floor((rnd() * 0.5 + 0.5) * (o.model === 0 ? (this.sys.trigger ? 5 : 9) : 1)) }), clampN = (x) => { while (x > 127) x -= 12; while (x < 0) x += 12; return x; };
    if (o.model === 0 || o.model === 5) { const f = (x, lo) => { let w = k - 36 + x + 13; while (w < lo) w += 12; while (w > 91) w -= 12; return w; }; for (let i = 0; i < (o.model ? 2 : 9); i++) add(o.model ? f([-12, 0][i] - 12, 1) : f(FEET[i], 13), i); if (!o.model && !low) { add(128 + f(o.third ? 19 : 12, 13), 9); if (this.percReady) this.perc = 1; this.percReady = false; } }
    else if (o.model === 1) VOX.forEach((l, i) => l.forEach(([x, w]) => { add(clampN(k + x), i, w); add(128 + clampN(k + x), 10 + i, w); })); else if (o.model === 2) FARF.forEach(([r, x], i) => add(r * 128 + clampN(k + x), i)); else FEET.forEach((x, i) => add(i * 128 + clampN(k + x), i)); this.dirty = true;
  }
  lift(n) { const a = this.con.length; this.con = this.con.filter((c) => c.n !== n); if (this.con.length !== a) this.dirty = true; if (!this.con.length) this.percReady = true; }
  tune() {
    const m = this.model = this.p.organ.model, sr = this.sr, f = 2 ** (this.sys.fine / 1200), wob = this.p.organ.vibOn ? 1 : 0.35; this.act = []; this.gn.fill(0); this.wv = [];
    for (let r = 0; r < ROWS; r++) for (let n = 0; n < 128; n++) { const c = r * 128 + n; this.dt[c] = (m === 0 || m === 5 ? (n ? wheel(n) : 1) : m <= 2 ? mtof(n) : mtof(n + wob * 0.07 * Math.sin(n * 7.3 + r * 2.1))) * f / sr; this.ph[c] = m === 1 || m === 2 ? 0 : (n * 0.618 + r * 0.31) % 1; }
    this.wv = m === 0 || m === 5 ? [W.sine, W.sine] : m === 1 ? [W.voxF, W.voxR] : m === 2 ? [W.flute, W.oboe, W.trumpet, W.string, W.bass] : FEET.map((_, i) => (m === 3 ? W.prin : W.stop)); this.lev = Array.from({ length: CELLS }, (_, c) => (this.dt[c] < 0.5 ? level(this.dt[c]) : -1));
  }
  organ(L, R) {
    const o = this.p.organ, sr = this.sr; if (this.model !== o.model) this.tune(); for (const c of this.con) if (c.t > 0 && --c.t === 0) this.dirty = true;
    if (this.dirty) {
      this.dirty = false; const pipe = o.model === 3 || o.model === 4, L8 = (a) => a.map((d) => (d > 0 ? (o.model === 2 ? (d > 4 ? 1 : 0) : 10 ** ((d - 8) * 0.15)) : 0)), up = L8(o.db), lo = L8(o.lo), b3 = o.model === 0; for (const l of [up, lo]) { if (o.model === 1) { const m = l[8] ? o.db[8] / 8 : 0; for (let i = 0; i < 7; i++) { l[10 + i] = l[i] * m * 0.55; l[i] *= 1 - 0.65 * m; } } if (b3 && o.perc && l === up) { l[8] = 0; if (!o.soft) for (let i = 0; i < 8; i++) l[i] *= 0.75; } l[9] = b3 && o.perc && l === up ? 1 : 0; if (pipe) for (let i = 0; i < 9; i++) l[i] *= [0.8, 0.4, 1, 0.75, 0.5, 0.5, 0.35, 0.35, 0.35][i]; }
      const g = this.goal; g.fill(0); for (const c of this.con) if (c.t <= 0) g[c.cell] += (c.low ? lo : up)[c.bar] * c.w || 0; if (b3 && this.sys.wheels) { const k = this.sys.wheels === 1 ? 0.006 : 0.018, q = Float32Array.from(g.subarray(0, 92)); for (let w = 1; w < 91; w++) if (q[w] > 0) { g[w - 1] += k * q[w]; g[w + 1] += k * q[w]; if (w > 12) g[w - 12] += k * 0.5 * q[w]; } } g[0] = 0;
      const a = new Set(this.act); for (let c = 0; c < CELLS; c++) if (g[c] > 0) a.add(c); this.act = [...a];
    }
    const [A, B] = this.ow; A.fill(0); B.fill(0); const m = o.model, pipe = m === 3 || m === 4, k0 = pipe ? 0 : reach(m === 1 || m === 2 ? 0.0012 : [0.0022, 0.0007, 0.00018][this.sys.click], sr), perc0 = this.perc, fall = Math.exp(-1 / (sr * (o.fast ? 0.16 : 0.55))); let dead = false; const G = m === 2 ? 0.1 : m === 1 ? 0.12 : pipe ? 0.13 : 0.14;
    for (const c of this.act) {
      const r = c >> 7, goal = this.goal[c]; let g = this.gn[c], p = this.ph[c]; const d = this.dt[c], out = A, k = pipe ? reach(goal > g ? 0.03 + 0.05 * (r === 0 ? 1 : 0.3) : 0.07, sr) : k0;
      if (r === 1 && m === 0) { let e = perc0; const u = G * (o.soft ? 0.7 : 1.5); for (let i = 0; i < N; i++) { g += (goal - g) * k; p += d; e *= fall; B[i] += sine(p) * g * e * u; } }
      else if (m === 0 || m === 5) for (let i = 0; i < N; i++) { g += (goal - g) * k; p += d; out[i] += sine(p) * g * G; } else { const l = this.lev[c]; if (l >= 0) { const w = this.wv[r][l]; for (let i = 0; i < N; i++) { g += (goal - g) * k; p += d; out[i] += read(w, p) * g * G; } } }
      this.ph[c] = p - Math.floor(p); this.gn[c] = g; if (goal === 0 && g < 1e-5) { this.gn[c] = 0; dead = true; }
    }
    this.perc *= fall ** N; if (dead) this.act = this.act.filter((c) => this.goal[c] > 0 || this.gn[c] > 0);
    // vibrato: a pickup sweeping along a chain of small delays
    const v = o.vib, dep = pipe || !o.vibOn ? 0 : [0.35, 0.35, 0.65, 0.65, 1, 1][v] * 0.00055 * sr, ch = v & 1, vd = this.vb[0]; for (let i = 0; i < N; i++) { const x = A[i] + B[i]; vd.push(x); let y = x; if (dep) { this.vp += 6.85 / sr; if (this.vp > 1) this.vp -= 1; const q = this.vp < 0.5 ? this.vp * 2 : 2 - this.vp * 2, s = q * q * (3 - 2 * q), z = vd.at(1 + 2 * dep * s); y = ch ? 0.62 * (x + z) : z; } L[i] += y; R[i] += y; }
  }

  // ---------------------------------------------------------------- the rest
  render(L, R) {
    const p = this.p, sr = this.sr, S = this.sys, [O, P, Y] = this.bus; for (const b of this.bus) { b[0].fill(0); b[1].fill(0); } const fine = S.fine / 100, bend = this.bend * 2;
    if (p.organ.on || this.act.length) { this.organ(O[0], O[1]); const g = (p.organ.level / 7) ** 1.7 * (p.organ.on ? 1 : 0) * 0.8 * (0.25 + 0.75 * this.expr); for (let i = 0; i < N; i++) { O[0][i] *= g; O[1][i] *= g; } }
    const T = this.tl ||= new Float32Array(N), U = this.tr ||= new Float32Array(N);
    for (const v of this.pv) if (v.live) {
      T.fill(0); U.fill(0); let live = false; for (const [s, g, model] of v.on) { const a = this.ta ||= new Float32Array(N), b = this.tb ||= new Float32Array(N); a.fill(0); b.fill(0); const on = model ? s.render(a, b, v.m0 + fine + bend, p.piano.soft) : s.render(a, b, v.m0 + fine + bend, 1, p.piano.soft ? 1.4 : v.d.felt ? 0.6 : 0.45); if (on) live = true; for (let i = 0; i < N; i++) { T[i] += a[i] * g; U[i] += b[i] * g; } }
      if (v.d.dark) { const k = v.d.dark * (0.35 + 0.65 * v.v) * 0.6; for (let i = 0; i < N; i++) { v.lp[0] += (T[i] - v.lp[0]) * k; v.lp[1] += (U[i] - v.lp[1]) * k; T[i] = v.lp[0] * 1.3; U[i] = v.lp[1] * 1.3; } } const g = v.g * (v.d.w ? 1.9 : 0.8); for (let i = 0; i < N; i++) { P[0][i] += T[i] * g; P[1][i] += U[i] * g; } v.live = live;
    }
    if (p.piano.res) this.sympathy(P);
    const e = p.piano.eq; if (e && p.piano.on) { const [t, f, d] = [null, ['high', 1800, -7], ['peak', 1100, 5], ['high', 2400, 7], ['peak', 1900, 5], ['high', 3200, 9]][e]; for (const c of [0, 1]) this.pq[c].set(t, f, sr, d, 0.7).run(P[c]); }
    const sy = p.synth, A = sy.attack < 0.05 ? 0.002 : 0.002 * 2 ** (sy.attack * 1.1), D = sy.decay, dec = D < 4.88 ? 0.06 * 2 ** (D * 1.35) : 20, rel = D > 5.12 ? 0.05 * 2 ** ((D - 5) * 1.35) : D < 4.88 ? Math.min(0.5, dec) : 0.06;
    for (const v of this.sv) if (v.live) { T.fill(0); U.fill(0); const on = v.s.render(T, U, v.m0 + fine + bend, 0); v.e.set(A, dec, D < 4.88 ? 0 : 1, rel); const f = sy.filt ? Math.tan(Math.PI * Math.min(0.45, 300 * 2 ** (6 * v.v) / sr)) : 0; for (let i = 0; i < N; i++) { const g = v.e.next() * v.g * 1.5; let a = T[i], b = U[i]; if (f) { a = v.f[0].next(a, f, 1.4); b = v.f[1].next(b, f, 1.4); } Y[0][i] += a * g; Y[1][i] += b * g; } if (!on || !v.e.stage) v.live = false; }
    const lp = (p.piano.level / 7) ** 1.7 * this.expr, ls = (p.synth.level / 7) ** 1.7 * this.expr; for (let i = 0; i < N; i++) { P[0][i] *= lp; P[1][i] *= lp; Y[0][i] *= ls; Y[1][i] *= ls; }
    this.effects(p); for (const b of this.bus) for (let i = 0; i < N; i++) { L[i] += b[0][i]; R[i] += b[1][i]; }
    if (p.reverb.on && p.reverb.wet > 0) { const r = p.reverb, w = (r.wet / 10) ** 1.3; for (let i = 0; i < N; i++) { this.rin[i] = (L[i] + R[i]) * 0.5; } const dry = 1 - 0.6 * w; for (let i = 0; i < N; i++) { L[i] *= dry; R[i] *= dry; } this.rv.run(this.rin, L, R, { size: [0.45, 0.85, 1.4][r.type], time: [0.6, 1.5, 3.2][r.type], damp: r.bright ? 11000 : 4200, pre: [0.004, 0.012, 0.024][r.type], gain: w * 2.2 }); }
    const g = (p.master / 7) ** 1.7 * 1.05 * (p.trim ?? 1); for (let i = 0; i < N; i++) { let a = L[i] * g, b = R[i] * g; L[i] = sat(a * 0.8) * 1.25; R[i] = sat(b * 0.8) * 1.25; }
  }
  /** The other strings of a piano answering when the pedal lifts their dampers. */
  sympathy(P) { const to = (this.pedal ? 1 : 0.18) * db(this.sys.resLevel) * 0.05; this.rs += (to - this.rs) * 0.02; for (let i = 0; i < N; i++) { const x = (P[0][i] + P[1][i]) * this.rs; let y = 0; for (const r of this.res) { const z = r.d.at(r.n); r.l += (z - r.l) * 0.35; r.d.push(x + r.l * 0.975); y += r.l; } P[0][i] += y * 0.5; P[1][i] += y * 0.5; } }
  effects(p) {
    const sr = this.sr, B = this.bus, all = (s) => [B[s][0], B[s][1]];
    if (p.eq.on) { const [l, r] = all(p.eq.src), q = p.eq; [l, r].forEach((x, c) => { if (q.bass) this.eq[c][0].set('low', 100, sr, q.bass).run(x); if (q.gain) this.eq[c][1].set('peak', q.freq, sr, q.gain, 0.8).run(x); if (q.treble) this.eq[c][2].set('high', 4000, sr, q.treble).run(x); }); }
    if (p.fx1.on) {
      const [l, r] = all(p.fx1.src), t = p.fx1.type, hz = 0.6 * 2 ** (p.fx1.rate * 0.42); if (t < 6) { const d = [0.45, 0.75, 0.95][t % 3]; this.rl += hz * N / sr; if (this.rl > 1) this.rl -= 1; for (let i = 0; i < N; i++) { const a = sine(this.rl + i * hz / sr), m = t % 3 === 2 ? clamp(a * 2.5, -1, 1) : a; if (t < 3) { const g = 1 - d * (0.5 + 0.5 * m); l[i] *= g * 1.2; r[i] *= g * 1.2; } else { const x = 0.5 * (l[i] + r[i]); l[i] = l[i] * (1 - d * (0.5 + 0.5 * m)) * 1.2; r[i] = r[i] * (1 - d * (0.5 - 0.5 * m)) * 1.2; } } }
      else if (t === 6) { for (let i = 0; i < N; i++) { const x = Math.max(Math.abs(l[i]), Math.abs(r[i])); this.we += (x - this.we) * (x > this.we ? 0.006 : 0.0003); } const g = Math.tan(Math.PI * clamp(280 * 2 ** (clamp(this.we * (1 + p.fx1.rate), 0, 1) * 3), 200, 4000) / sr); for (let i = 0; i < N; i++) { this.wf[0].next(l[i], g, 0.28); this.wf[1].next(r[i], g, 0.28); l[i] = this.wf[0].bp * 0.55 + 0.12 * l[i]; r[i] = this.wf[1].bp * 0.55 + 0.12 * r[i]; } }
      else { const f = 24 * 2 ** (p.fx1.rate * 0.65) / sr; for (let i = 0; i < N; i++) { this.rmp += f; const m = sine(this.rmp); l[i] = l[i] * 0.25 + l[i] * m; r[i] = r[i] * 0.25 + r[i] * m; } this.rmp %= 1; }
    }
    if (p.fx2.on) { const [l, r] = all(p.fx2.src), t = p.fx2.type, hz = 0.12 * 2 ** (p.fx2.rate * 0.58), deep = p.fx2.deep; if (t < 2) this.phz.run(l, r, { rate: hz, stages: t ? 6 : 4, depth: deep ? 1 : 0.7, feed: t ? 0.55 : 0.25, freq: 700, spread: t ? 0.2 : 0 }); else if (t === 5) this.phz.run(l, r, { rate: hz * 2, stages: 4, depth: deep ? 0.8 : 0.5, feed: 0.1, freq: 520, vibe: true }); else this.ch.run(l, r, t === 2 ? { rate: hz * 0.6, ms: 2.2, depth: deep ? 1 : 0.8, feed: 0.6, wet: 0.7 } : { rate: hz, ms: t === 3 ? 9 : 14, depth: (t === 3 ? 0.22 : 0.34) * (deep ? 1.6 : 1), wet: 0.75, voices: t === 3 ? 1 : 3 }); }
    if (p.amp.on) {
      const [l, r] = all(p.amp.src), t = p.amp.type, d = p.amp.drive / 10, S = this.sys; if (t === 3) this.rot.run(l, r, p.rotary.fast ? 2 : p.rotary.stop ? 0 : 1, { drive: d, close: !!S.speaker, balance: (S.balance - 2) * 0.2, horn: S.horn, hornAcc: S.hornAcc, rotor: S.rotor, rotorAcc: S.rotorAcc }); else if (t === 4) this.comp.run(l, r, d);
      else { const eq = [[['low', 110, 4], ['peak', 480, -5], ['lp', 5600, 0]], [['low', 90, 2], ['high', 3000, 4], ['lp', 8500, 0]], [['hp', 130, 0], ['peak', 1100, 5], ['lp', 4200, 0]]][t], pre = 1 + [9, 6, 16][t] * d * d + [2, 1, 3][t] * d, post = 1 / (0.55 + 0.45 * pre ** 0.75); [l, r].forEach((x, c) => { for (let i = 0; i < N; i++) { const y = x[i] * pre; x[i] = (t === 1 ? clamp(y, -0.95, 0.95) : sat(y + 0.1 * d * y * y)) * post * 1.1; } eq.forEach(([k, f, g], i) => this.am[c][i].set(k, f, sr, g, 0.7).run(x)); }); }
    }
    if (p.delay.on) { const [l, r] = all(p.delay.src), w = p.delay.wet / 10; this.echo.run(l, r, { time: p.delay.time, feed: [0, 0.32, 0.55, 0.78][p.delay.feed], wet: Math.min(1, w * 1.6), dry: Math.min(1, 1.6 - 1.6 * w), tone: 4600, pong: p.delay.pong, low: 120 }); }
  }
  status() { return { rotor: [this.rot.ph, this.rot.pd, this.rot.vh], voices: this.pv.filter((v) => v.live).length + this.sv.filter((v) => v.live).length + (this.con.length ? 1 : 0) }; }
}
