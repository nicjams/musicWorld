// The Nord Stage 3: two panels, each an organ, a piano and a synth with its own chain of effects, and one
// rotary speaker for both. The B3, the rotary speaker and the tine pianos are the ones of the Hammond and
// Rhodes in this studio, the transistor and pipe organs those of the Electro; the synth section is made here.
import { Arpeggio, Biquad, Chorus, clamp, db, Delay, Engine, Env, Ladder, Lfo, mtof, N, Phaser, reach, Reverb, rnd, sat, sine, Svf, TAU } from '../../dsp/common.js';
import { Model, Nord } from '../../dsp/nord.js';
import { Sampled, Store } from '../../dsp/sampler.js';
import { fromSpectrum, level, read, WN } from '../../dsp/waves.js';
import { copy } from '../../spec.js';
import { blank as organ } from '../hammond/data.js';
import { Hammond, Leslie } from '../hammond/dsp.js';
import { INIT as TINE } from '../rhodes/data.js';
import { Rhodes } from '../rhodes/dsp.js';
import { allowed, arpBpm, attack, cutoff, decay, delaySec, DIGITAL, div, fineSemis, FORMANT, fx1Hz, fx2Hz, lfoHz, morphed, MORPHS, PIANOS, ringHz, SAMPLES, semis, share, SUPER, SYS } from './data.js';

const two = () => [new Float32Array(N), new Float32Array(N)], loud = (x) => (x / 10) ** 1.8, VOICES = 34, KEYS = 48;
/** Sets an equalizer band and runs it; its curve is only worked out again when something changed. */
function band(b, x, sr, type, f, g = 0, q = 0.7) { if (b.t !== type || b.f !== f || b.g !== g || b.q !== q) { b.t = type; b.f = f; b.g = g; b.q = q; b.set(type, f, sr, g, q); } b.run(x); }
const [T, U] = two(), [A, B] = two(), X = new Float64Array(N);   // scratch: blocks that never outlive a step

// ---------------------------------------------------------------- organ
/** Keys in a crossfade are played on quieter copies of the drawbars: two organs with two manuals give four levels. */
const PARTS = [1, 0.89, 0.71, 0.45], part = (g) => (g > 0.95 ? 0 : g > 0.8 ? 1 : g > 0.59 ? 2 : g > 0.2 ? 3 : -1);
class B3 extends Hammond {
  constructor(sr, parts) { super(sr); this.load(organ()); this.parts = parts; this.p.expr = 1; this.rest = 0; }
  draw(bars, vib, type, perc, sys) {
    const p = this.p; p.up.b = bars.map((d) => this.fade(d, 0)); p.lo.b = bars.map((d) => this.fade(d, 1)); p.vib.up = p.vib.lo = vib; p.vib.mode = type; p.perc = perc; const age = [0.4, 3.5, 7][sys.wheels]; p.gen.click = [2, 5, 8][sys.click]; if (age !== p.gen.age) { p.gen.age = age; this.changed('gen.age'); } this.dirty = true;
  }
  fade(d, i) { return d > 0 ? Math.max(0.01, d + Math.log10(this.parts[i]) / 0.15) : 0; }
  /** Adds the organ up to its preamplifier, with the pitch as the speed of its motor. */
  sound(out, speed) {
    if (this.keys.size || this.moving.length) this.rest = 0.4; else if ((this.rest -= N / this.sr) < 0) return false; const { p, bus, sr } = this; this.spin = speed; if (this.dirty) this.wire(); for (const b of bus) b.fill(0); this.tones(); this.contacts();
    const fall = Math.exp(-1 / (sr * (p.perc.fast ? 0.145 : 0.6))), held = this.held > 0; for (let i = 0; i < N; i++) { bus[2][i] *= this.charge; if (held) this.charge *= fall; } if (!held) this.charge += (1 - this.charge) * reach(0.012, sr, N);
    if (p.vib.up) this.scan.run(bus[0], p.vib.mode, 1); this.preamp(bus, p); for (let i = 0; i < N; i++) out[i] += bus[0][i] * 0.3; return true;
  }
}
/** Vox, Farfisa and pipes. */
class Combo extends Nord {
  constructor(sr) { super(sr); this.p = { organ: { on: true, model: 1, db: Array(9).fill(0), lo: Array(9).fill(0), vib: 0, vibOn: false, oct: 0, zone: 0 }, split: { on: false } }; this.sys = { fine: 0, click: 1, wheels: 0 }; this.part = this.was = 1; this.rest = 0; }
  share() { return this.part; }
  tune() { super.tune(); this.was = 1; this.dirty = true; }
  sound(out, speed) {
    if (this.con.length || this.act.length) this.rest = 0.1; else if ((this.rest -= N / this.sr) < 0) return false; if (this.model !== this.p.organ.model) this.tune(); if (speed !== this.was) { const k = speed / this.was; for (let i = 0; i < this.dt.length; i++) this.dt[i] *= k; this.was = speed; }
    A.fill(0); this.organ(A, B); const g = [0, 0.62, 1.05, 0.62, 0.95][this.p.organ.model]; for (let i = 0; i < N; i++) out[i] += A[i] * g; return true;
  }
}

// ---------------------------------------------------------------- piano
class Key extends Model {
  /** The clavinet's string runs past two pickups, which are heard alone, in phase or against each other. */
  render(L, R, note, soft) {
    const o = this.o; if (o.m !== 'clav') return super.render(L, R, note, soft); const P = this.sr / mtof(note) - 0.5, l = this.line, a = P * 0.16, b = P * 0.33, stop = this.rel ? (soft ? 0.975 : 0.93) : 1; let top = this.t < 0.05 ? 1 : 0;
    for (let i = 0; i < N; i++) {
      const y = l.at(P - 1); this.lp += (y - this.lp) * (0.55 + 0.4 * this.k); l.push(0.5 * (y + this.lp) * this.loss * stop); const neck = l.at(b) + 0.35 * y, bridge = l.at(a) - 0.35 * y, x = [neck, bridge, 0.75 * (neck + bridge), neck - bridge][o.pick];
      this.hp += (x - this.hp) * 0.02; const u = (x - this.hp) * 0.55; if (this.at < 1) this.at = Math.min(1, this.at + 0.02); L[i] += u * this.at; R[i] += u * this.at; top = Math.max(top, Math.abs(u));
    }
    this.t += N / this.sr; return (this.on = top > 4e-4);
  }
}
class Tines extends Rhodes {
  constructor(sr) { super(sr); this.load(copy(TINE.p)); this.g = new Map(); this.lp1 = this.lp2 = this.hp1 = 0; }
  use(d, soft) { const p = this.p; p.model = d.tine; Object.assign(p.voice, { bar: 4, timbre: 0.6, tips: 5, gap: 1.6 }, d.voice, { damper: soft ? 2.5 : 6 }); this.changed('model'); }
  strike(n, v, g) { this.g.set(n, g); this.on(n, v); }
  sound(L, R, tune, lift) {
    if (!this.act.length) { this.lp1 = this.lp2 = this.hp1 = 0; return false; } if (tune !== this.held) { this.held = tune; this.stamp++; } A.fill(0); let dead = false;
    for (const t of this.act) { if (t.seen !== this.stamp) t.tune(this.p, this.model, tune, this.stamp); const g = this.g.get(t.n) ?? 1, out = g < 1 ? B.fill(0) : A; t.render(out, X, lift); if (g < 1) for (let i = 0; i < N; i++) A[i] += B[i] * g; dead ||= !t.live; } if (dead) this.act = this.act.filter((t) => t.live);
    const k1 = reach(1 / (TAU * 6500), this.sr), k2 = reach(1 / (TAU * 32), this.sr); for (let i = 0; i < N; i++) { this.lp1 += (A[i] - this.lp1) * k1; this.lp2 += (this.lp1 - this.lp2) * Math.min(1, 2 * k1); this.hp1 += (this.lp2 - this.hp1) * k2; const y = (this.lp2 - this.hp1) * 0.3; L[i] += y; R[i] += y; } return true;
  }
}
const EQ = [[], [['high', 1700, -8]], [['peak', 1000, 5]], [['high', 2600, 7]], [['high', 2200, 9], ['low', 250, -4]], [['high', 1700, 12], ['low', 320, -7]]];
/** What the clavinet's rocker switches do: each lets through another part of the sound. */
const CLAV = [[], [['lp', 900, 0]], [['peak', 1100, 7], ['high', 3500, -5]], [['hp', 700, 0], ['high', 2500, 3]], [['peak', 1500, 5], ['low', 400, -5]], [['hp', 1500, 0], ['high', 3000, 6]]];
class Piano {
  constructor(sr, store, box) { this.sr = sr; this.store = store; this.box = box; this.v = Array.from({ length: KEYS }, () => ({ s: [new Sampled(sr), new Sampled(sr)], k: new Key(sr), live: false, n: -1, age: 0, lp: [0, 0], on: [] })); this.tines = new Tines(sr); this.eq = two().map(() => [new Biquad(), new Biquad(), new Biquad()]); this.thump = new (this.tines.knock.constructor)(sr); this.age = 0; this.air = 0; this.al = 0; this.sos = new Set(); this.lift = 0; }
  get busy() { return this.tines.act.length > 0 || this.v.some((v) => v.live) || this.thump.left > 0; }
  on(q, n, m, vel, g, una) {
    const d = PIANOS[q.sel], v = clamp(vel, 0.01, 1) ** [1, 0.78, 0.6, 0.45][q.touch] * (una ? 0.8 : 1); this.sos.delete(n); if (d.tine !== undefined) { if (this.d !== d || this.soft !== q.soft) { this.tines.use(d, q.soft); this.soft = q.soft; } this.d = d; this.tines.strike(m, v, g); this.held(n, m); return; } this.d = d;
    for (const o of this.v) if (o.live && o.n === n) { o.key = false; o.cut = true; } let x = this.v[0], low = Infinity; for (const o of this.v) { const s = o.live ? o.age + (o.key ? 1e9 : 0) : -1; if (s < low) { low = s; x = o; } }
    Object.assign(x, { live: true, n, m, g, d, v: v * (una ? 0.8 : 1), key: true, cut: false, age: ++this.age }); x.lp.fill(0); x.on.length = 0; d.w?.forEach((w, i) => { if (x.s[i].start(this.store, w, m, v, d.plain ? 0.6 : 0.8)) x.on.push([x.s[i], (d.g?.[i] ?? 1) * 1.05, false]); }); if (d.m) { x.k.start(d, m, d.bite ? v * d.bite : v); x.on.push([x.k, (d.mix ?? 1) * { reed: 0.62, clav: 0.7, fm: 0.95 }[d.m], true]); } if (!x.on.length) x.live = false;
  }
  held(n, m) { (this.notes ||= new Map()).set(n, m); }
  off(n) { if (this.sos.has(n)) return; for (const v of this.v) if (v.n === n) v.key = false; const m = this.notes?.get(n); if (m !== undefined) { this.tines.off(m); this.notes.delete(n); } }
  /** The dampers leave the strings, or come back to them. */
  pedal(to, q, g) { if (!to !== !this.lift && q.on && q.noise) { this.thump.hit(0.4 * g, 0.16 * g, 0.03 * g); this.air = 0.05 * g * (to ? 1 : 0.5); } this.lift = to; }
  render(q, L, R, tune, sys) {
    const { sr, lift } = this; this.tines.sound(L, R, tune, lift);
    for (const v of this.v) if (v.live) {
      T.fill(0); U.fill(0); let live = false; const up = !v.key && lift < 1 || v.cut, d = v.d; for (const [s, g, model] of v.on) { if (!s.on) continue; s.rel = up; A.fill(0); B.fill(0); if (model ? s.render(A, B, v.m + tune, q.soft || lift > 0.3) : s.render(A, B, v.m + tune, 1, v.cut ? 0.25 : (d.plain ? 0 : (q.soft ? 1.1 : 0.42) * (1 + 60 * lift * lift)))) live = true; for (let i = 0; i < N; i++) { T[i] += A[i] * g; U[i] += B[i] * g; } }
      if (d.dark) { const k = d.dark * (0.3 + 0.7 * v.v), z = v.lp; for (let i = 0; i < N; i++) { z[0] += (T[i] - z[0]) * k; z[1] += (U[i] - z[1]) * k; T[i] = z[0] * 1.2; U[i] = z[1] * 1.2; } } if (d.box) for (let i = 0; i < N; i++) { const m = 0.5 * (T[i] + U[i]); T[i] = m + 0.3 * (T[i] - m); U[i] = m + 0.3 * (U[i] - m); }
      for (let i = 0; i < N; i++) { L[i] += T[i] * v.g; R[i] += U[i] * v.g; } v.live = live;
    }
    const d = this.d; if (!d) return; if (q.res && d.w && !d.plain && d.w[0] !== '0:2') this.sing(L, R, lift, db(sys.res));
    if (this.thump.left > 0) { const k = reach(1 / (TAU * 900), sr); for (let i = 0; i < N; i++) { this.air *= 1 - 9 / sr; this.al += (rnd() * this.air - this.al) * k; L[i] += this.al; R[i] += this.al; } this.thump.run(L, R, 0.11, sr); }
    for (const [c, x] of [L, R].entries()) { const list = d.m === 'clav' ? CLAV : EQ, e = this.eq[c]; list[q.timbre].forEach(([t, f, g], i) => band(e[i], x, sr, t, f, g)); if (d.box) band(e[2], x, sr, 'peak', 420, 3.5, 0.6); }
  }
  /** The other strings answer, faintly those of the open top octaves, all of them when the pedal frees them. */
  sing(L, R, lift, g) { const b = this.box, to = (0.16 + 0.84 * lift) * g * 0.045; b.rs += (to - b.rs) * 0.02; for (let i = 0; i < N; i++) { const x = (L[i] + R[i]) * b.rs; let y = 0; for (const r of b.res) { r.l += (r.d.at(r.n) - r.l) * 0.35; r.d.push(x + r.l * 0.975); y += r.l; } L[i] += y * 0.5; R[i] += y * 0.5; } }
}

// ---------------------------------------------------------------- synth
const made = {}, wave = (k, f) => (made[k] ||= fromSpectrum(f)), odd = (h) => h & 1;
const PURE = [(h) => +(h === 1), (h) => (odd(h) ? (h & 2 ? -1 : 1) / h / h : 0), (h) => 1 / h, (h) => (odd(h) ? 1 / h : 0), (h) => Math.sin(Math.PI * h * 0.33) / h, (h) => Math.sin(Math.PI * h * 0.1) / h, (h) => 1 / h ** 1.4, (h) => (odd(h) ? 1 / h ** 1.4 : 0)];
/** The bands of a vowel stay where they are while the note moves, so every third of an octave has its own wave. */
const waveOf = (s, i, note) => (s === 0 ? wave('p' + i, PURE[i]) : s === 1 ? wave('w' + i, DIGITAL[i][1]) : s === 2 ? ((z) => wave(`f${i}/${z}`, (h) => FORMANT[i][1](h * mtof(4 * z) / 130)))(clamp(Math.round(note / 4), 5, 30)) : wave('p' + (SUPER[i][1] ? 3 : 2), PURE[SUPER[i][1] ? 3 : 2]));
/** Adds a wave from phase p to L and R (or to L alone, without r) and returns where it stops. */
function pour(w, p, d, L, l, R, r) { for (let i = 0; i < N; i++) { p += d; if (p >= 1) p -= 1; const x = p * WN, k = x | 0, y = w[k] + (w[k + 1] - w[k]) * (x - k); L[i] += y * l; if (r !== undefined) R[i] += y * r; } return p; }
const MANY = [[0], [-1, 1], [-1, 0.07, 1], [-1, -0.36, 0.31, 1]], WIDE = [0, 0.055, 0.1, 0.15], STACK = [-1, -0.57, -0.18, 0, 0.18, 0.56, 0.97], SHAPES = ['tri', 'saw', 'ramp', 'square', 'random'], TRACK = [0, 1 / 3, 2 / 3, 1], PRE = [1, 1.9, 3.6, 7];
class Voice {
  constructor(sr) { this.sr = sr; this.amp = new Env(sr); this.env = new Env(sr); this.p = Float64Array.from({ length: 28 }, () => 0.5 + 0.5 * rnd()); this.q = this.r = this.m = 0; this.z = new Float32Array(4); this.f = [0, 1].map(() => ({ a: new Svf(), b: new Svf(), l: new Ladder() })); this.nf = new Svf(); this.s = [new Sampled(sr), new Sampled(sr)]; this.g = this.c = 0; this.live = false; this.age = 0; this.n = -1; }
  /** Fills T and U with the oscillators for this block; true if left and right differ. c: Osc Ctrl, 0 to 1. */
  tone(q, note, c1) {
    const sr = this.sr, src = q.source, cfg = allowed(src, q.config) ? q.config : 0, w = q.wave[src], c0 = this.fresh ? c1 : this.c, dc = (c1 - c0) / N, uni = MANY[q.unison], hi = (x) => Math.min(0.45, mtof(x) / sr); this.c = c1; T.fill(0); U.fill(0); let wide = true;
    const low = q.pitch2 < 0 ? -12 : q.pitch2, n2 = note + low, main = cfg === 1 ? note + semis(c1) : note, blend = cfg >= 5 && cfg <= 8 || cfg === 10 || cfg === 11;
    if (src === 4) { let any = false; for (const [i, s] of this.s.entries()) if (s.on && s.render(T, U, note + (q.unison ? (i ? 1 : -1) * WIDE[q.unison] : 0), 0)) any = true; if (!any) this.gone = true; const g = this.s[1].on ? 1.05 : 1.5; for (let i = 0; i < N; i++) { T[i] *= g; U[i] *= g; } }
    else if (src === 3) { const [, , spread, set = [0]] = SUPER[w], tab = waveOf(3, w), g = 0.62 / Math.sqrt(7 * uni.length); let j = 0; for (const u of uni) for (let k = 0; k < 7; k++, j++) { const d = hi(main + STACK[k] * spread + u * WIDE[q.unison] + set[k % set.length]), t = tab[level(d)], x = (k & 1 ? 1 : -1) * (k === 3 ? 0 : 0.62), l = g * (1 - x * 0.7), r = g * (1 + x * 0.7); this.p[j] = pour(t, this.p[j], d, T, l, U, r); } }
    else {
      wide = uni.length > 1; const g = 0.85 / Math.sqrt(uni.length), fm = cfg === 12 || cfg === 13, tab = waveOf(src, w, main), d2 = hi(n2), d3 = hi(note + 0.02), deep = 0.9 * c1 ** 1.5;
      if (fm) { let { q: a, r: b } = this; for (let i = 0; i < N; i++) { const c = c0 + dc * i, I = 0.9 * c * Math.sqrt(c); a += d2; b += d3; A[i] = I * sine(a + (cfg === 13 ? 0.7 * I * sine(b) : 0)); } this.q = a % 1; this.r = b % 1; }
      for (const [j, u] of uni.entries()) {
        const d = hi(main + u * WIDE[q.unison]), l = wide ? g * (1 - 0.6 * u) : g, r = wide ? g * (1 + 0.6 * u) : undefined; let p = this.p[j]; if (!fm && cfg !== 2 && cfg !== 3) { this.p[j] = pour(tab[level(d)], p, d, T, l, U, r); continue; }
        if (fm) { const t = tab[level(d * (1 + 5 * deep))]; for (let i = 0; i < N; i++) { p += d; B[i] = read(t, p + A[i]); } }
        else if (cfg === 2) this.shape(B, src, w, tab, p, d, c0, dc);
        else p = this.sync(B, tab, j, p, d, hi(main + u * WIDE[q.unison] + 48 * c1));
        if (cfg === 2) p += d * N; this.p[j] = p - Math.floor(p); if (wide) for (let i = 0; i < N; i++) { T[i] += B[i] * l; U[i] += B[i] * r; } else for (let i = 0; i < N; i++) T[i] += B[i] * l;
      }
    }
    // the second oscillator, and how the two meet
    if (cfg === 4) { const d = hi(n2 + fineSemis(c1)), t = waveOf(src, w, n2)[level(d)]; let p = this.q; for (let i = 0; i < N; i++) { p += d; const y = read(t, p) * 0.62; T[i] = T[i] * 0.72 + y; U[i] = U[i] * 0.72 + y; } this.q = p % 1; }
    else if (blend || cfg === 9 || cfg === 14) {
      const d = hi(n2); let p = this.q, r = this.r;
      if (cfg <= 8) { const t = wave('p' + (cfg - 5), PURE[cfg - 5])[level(d)]; for (let i = 0; i < N; i++) { p += d; B[i] = 0.85 * read(t, p); } } else if (cfg === 9) { const m = hi(n2 + 7 + 36 * c1); for (let i = 0; i < N; i++) { p += d; r += m; B[i] = 0.62 * sine(p) * (0.35 + 0.95 * sine(r)); } }   // a bell: a sine whose loudness is modulated far up
      else if (cfg === 10) for (let i = 0; i < N; i++) B[i] = 0.6 * rnd(); else if (cfg === 11) { const k = Math.tan(Math.PI * d); for (let i = 0; i < N; i++) { this.nf.next(rnd(), k, 0.05); B[i] = this.nf.bp * 0.055 / Math.sqrt(d + 1e-4); } } else for (let i = 0; i < N; i++) { p += d; B[i] = 1.4 * sine(p); }
      this.q = p % 1; this.r = r % 1;
      if (cfg === 14) for (let i = 0; i < N; i++) { const c = c0 + dc * i, m = 1 - c + c * B[i]; T[i] *= m; U[i] *= m; } else for (let i = 0; i < N; i++) { const c = cfg === 9 ? 0.5 : c0 + dc * i, a = Math.sqrt(1 - c), b = Math.sqrt(c) * B[i]; T[i] = T[i] * a + b; U[i] = U[i] * a + b; }
    }
    return wide;
  }
  /** Osc Ctrl bends the wave itself: narrower or wider pulses, a second saw, a leaning sine, or bands that move up. */
  shape(out, src, w, tab, p, d, c0, dc) {
    if (src === 0 && w !== 0 && w !== 1) { const s = wave('p2', PURE[2])[level(d)], t = tab[level(d)], pure = wave('p0', PURE[0])[0]; for (let i = 0; i < N; i++) { p += d; const c = c0 + dc * i; if (w === 2) out[i] = 0.62 * (read(s, p) + read(s, p + 0.5 * c)); else if (w < 6) out[i] = 0.62 * (read(s, p) - read(s, p + [0.5 - 0.4 * c, 0.33 + 0.17 * c, 0.1 + 0.4 * c][w - 3])); else out[i] = read(t, p) * (1 - c) + read(pure, p) * c; } return; }
    if (src === 0) { const t = tab[level(d * 1.5)]; for (let i = 0; i < N; i++) { p += d; const a = 0.5 - 0.44 * (c0 + dc * i), x = p - Math.floor(p); out[i] = read(t, 0.25 + (x < a ? 0.5 * x / a : 0.5 + 0.5 * (x - a) / (1 - a))); } return; }
    const t = tab[level(d * (1 + 2.5 * c0))]; for (let i = 0; i < N; i++) { p += d; const c = c0 + dc * i, x = p - Math.floor(p), k = Math.min(1, 4 * c); out[i] = read(t, x * (1 + 2.5 * c)) * (1 - k + k * (1.25 - 1.25 * Math.cos(TAU * x))); }
  }
  /** The wave starts over with every turn of a second, unheard oscillator at the note's pitch; the jump is rounded over two samples. */
  sync(out, tab, j, p, d, ds) {
    const t = tab[level(ds)]; let m = this.p[8 + j], z = this.z[j]; for (let i = 0; i < N; i++) { let y = z; z = 0; m += d; p += ds; if (m >= 1) { m -= 1; const f = m / d, h = read(t, 0) - read(t, p - f * ds); p = f * ds; y += h * 0.5 * f * f; z = -h * 0.5 * (1 - f) * (1 - f); } out[i] = y; z += read(t, p); } this.p[8 + j] = m; this.z[j] = z; return p;
  }
  filter(x, f, type, g0, g1, res, high) {
    const d = (g1 - g0) / N, r = 1.41 * (1 - res) ** 1.4 + 0.07; let g = g0;
    switch (type) {
      case 0: for (let i = 0; i < N; i++) x[i] = f.a.next(x[i], g += d, r); break; case 1: { const q = 0.76 * (1 - res) ** 1.4 + 0.06; for (let i = 0; i < N; i++) { g += d; x[i] = f.b.next(f.a.next(x[i], g, 1.85), g, q); } break; } case 2: for (let i = 0; i < N; i++) x[i] = f.l.next(x[i] * 0.8, g += d, 3.95 * res, 4) * 1.25; break;
      case 3: for (let i = 0; i < N; i++) { f.b.next(f.a.next(x[i], g += d, 1.2), high, 1.2); x[i] = f.b.hp; } break; case 4: { const q = 1.5 * (1 - res) ** 1.3 + 0.12, k = Math.sqrt(q) * 1.1; for (let i = 0; i < N; i++) { g += d; f.a.next(x[i], g, q); f.b.next(f.a.bp * k, g, q); x[i] = f.b.bp * k; } break; }
      default: { const q = 0.76 * (1 - res) ** 1.4 + 0.06; for (let i = 0; i < N; i++) { g += d; f.a.next(x[i], g, 1.85); f.b.next(f.a.hp, g, q); x[i] = f.b.hp; } }
    }
  }
}
class Synth {
  constructor(sr, store, own) { this.sr = sr; this.store = store; this.own = own; this.v = Array.from({ length: VOICES }, () => new Voice(sr)); this.lfo = new Lfo(sr); this.down = new Map(); this.kept = new Set(); this.vib = 0; this.age = 0; this.fk = -1; this.free = 0; this.arp = new Arpeggio(sr, (n, v) => this.start(n, v), (n) => this.stop(n)); this.lit = 0; }
  get busy() { return this.v.some((v) => v.live) || this.arp.list.length > 0; }
  /** Key n, sounding as m, with share g of a crossfade. */
  on(q, n, m, v, g, sync) {
    const first = !this.down.size, was = this.down.get(n); if (was) this.let(q, n, was); this.kept.delete(n); if (q.hold && first && !q.arp) for (const [k, x] of this.latched || []) { this.latched.delete(k); this.stop(x); } this.down.set(n, { m, g }); if (first && sync) { this.lfo.reset(); }
    if (q.arp) { const fresh = !this.arp.list.length; this.arp.press(m, v, q.hold); (this.part ||= new Map()).set(m, g); if (fresh && !q.arpSync) this.arp.t = this.free; } else { this.latched?.delete(n); this.gain = g; this.start(m, v); }
  }
  off(q, n, pedal) { const k = this.down.get(n); if (!k) return; if (pedal) { this.kept.add(n); return; } this.let(q, n, k); }
  let(q, n, k) { this.down.delete(n); this.kept.delete(n); this.arp.lift(k.m, q.hold); if (q.hold && !q.arp) (this.latched ||= new Map()).set(n, k.m); else if (!q.arp) this.stop(k.m); }
  pedal(q) { for (const n of [...this.kept]) this.let(q, n, this.down.get(n)); }
  /** Lets go of what only KB Hold or the arpeggiator still holds. */
  unhold(q) { for (const [n, m] of this.latched || []) { this.latched.delete(n); this.stop(m); } this.arp.list = this.arp.list.filter((x) => this.arp.keys.includes(x.n)); if (!q.arp) this.arp.clear(); }
  release() { this.down.clear(); this.kept.clear(); this.latched?.clear(); this.arp.clear(); this.line = []; for (const v of this.v) if (v.live) { v.amp.off(); v.env.off(); v.up = true; } }
  start(n, vel) {
    const q = this.q, solo = q.voice > 0, a = q.arp ? this.part?.get(n) ?? this.part?.get(n - 12) ?? this.part?.get(n - 24) ?? this.part?.get(n - 36) ?? 1 : this.gain; let v = solo && this.v.find((x) => x.live && !x.up); if (solo) (this.line ||= []).push({ n, vel, a });
    if (v) { v.n = n; v.to = n; if (!q.glide) v.at = n; if (q.voice === 1) { v.vel = vel; v.amp.on(); v.env.on(true); v.t = 0; if (q.source === 4) this.sample(v, n, vel); } return; }
    if (solo) for (const x of this.v) if (x.live) { x.amp.R = -1; x.choke = true; } else ; else for (const x of this.v) if (x.live && !x.up && x.n === n) { x.amp.off(); x.env.off(); x.up = true; }
    v = this.own(this); const from = q.voice === 1 && q.glide && this.last !== undefined ? this.last : n; Object.assign(v, { live: true, up: false, choke: false, fresh: true, gone: false, n, to: n, at: from, vel, a, t: 0, age: ++this.age, g: 0 }); v.amp.kill(); v.env.kill(); v.amp.on(true); v.env.on(true); for (const f of v.f) { f.a = new Svf(); f.b = new Svf(); f.l = new Ladder(); } if (q.source !== 3) { const start = q.source === 4 ? 0 : 0.5 + 0.5 * rnd(); v.p.fill(start, 0, 8); if (q.unison) for (let i = 1; i < 8; i++) v.p[i] = 0.5 + 0.5 * rnd(); v.p.fill(0, 8, 12); } v.q = v.r = 0; v.z.fill(0); if (q.source === 4) this.sample(v, n, vel);
  }
  sample(v, n, vel) { const q = this.q, id = SAMPLES[q.wave[4]].w; v.s[1].on = false; for (let i = 0; i < (q.unison ? 2 : 1); i++) if (v.s[i].start(this.store, id, n, 0.35 + 0.65 * vel, 0.2)) { for (const z of v.s[i].z) { if (i) z.x += 300; if (q.fast) { z.e = z.z.a; z.x += 0.035 * z.z.rate; } } } }
  stop(n) {
    if (this.q.voice > 0 || this.line?.length) { const l = this.line = (this.line || []).filter((x) => x.n !== n), v = this.v.find((x) => x.live && !x.up); if (!v) return; if (l.length) { const o = l[l.length - 1]; if (v.n !== o.n) { v.n = v.to = o.n; if (!this.q.glide) v.at = o.n; if (this.q.voice === 1) { v.amp.on(); v.env.on(true); if (this.q.source === 4) this.sample(v, o.n, o.vel); } } return; } this.last = v.at; }
    for (const v of this.v) if (v.live && !v.up && v.n === n) { v.up = true; v.amp.off(); v.env.off(); }
  }
  render(q, L, R, tune, e) {
    this.q = q; const { sr } = this, dt = N / sr, bpm = e.tempo, hz = q.lfoClk ? bpm / 60 / div('slow', q.lfo)[1] : lfoHz(q.lfo), lfo = this.lfo.step(hz, SHAPES[q.shape]); this.lit = this.lfo.p; const step = q.arpClk ? div('arp', q.arpRate)[1] : 1, pace = q.arpClk ? bpm : arpBpm(q.arpRate); this.free -= dt; if (this.free <= 0) this.free += step * 60 / pace; if (q.arp) this.arp.run({ mode: [0, 1, 2, 4][q.arpDir], octaves: q.arpOct + 1, steps: BEAT, length: 1, res: step, len: 0.55, swing: 0.5 }, pace);
    this.vib = (this.vib + e.sys.vibRate / 10 * dt) % 1; const vib = sine(this.vib), wait = [0, 0.3, 0.7, 1.3][q.vib] || 0, most = e.sys.vibAmt / 100, k = clamp(q.freq / 10, 0, 1), first = this.fk < 0; this.fk = first ? k : this.fk + (k - this.fk) * 0.12; this.rk = first ? q.res / 10 : this.rk + (q.res / 10 - this.rk) * 0.12; this.ck = first ? q.ctrl / 10 : this.ck + (q.ctrl / 10 - this.ck) * 0.12;
    const A0 = attack(q.aA), Dy = q.aD > 9.94 ? 30 : decay(q.aD), Rl = decay(q.aR), sens = [0, 0.45, 0.75, 1][q.aVel], pre = PRE[q.drive], post = 1 / pre ** 0.72, base = cutoff(10 * this.fk), high = Math.tan(Math.PI * Math.min(0.4, cutoff(10 * this.rk) / sr)), o = q.omod / 10, bends = q.fmod > 0 || o > 0, rate = q.glide ? dt * 12 / (0.004 * 900 ** (q.glide / 10)) : 0;
    for (const v of this.v) {
      if (!v.live) continue; v.t += dt; if (v.at !== v.to) v.at = rate ? (v.at < v.to ? Math.min(v.to, v.at + rate) : Math.max(v.to, v.at - rate)) : v.to; const deep = q.vib === 0 ? 0 : q.vib === 4 ? e.press * most : q.vib === 5 ? e.mod * most : most * clamp((v.t - wait) / 0.5, 0, 1), note = v.at + tune + vib * deep;
      v.env.set(attack(q.mA), q.mD > 9.94 ? 30 : decay(q.mD), q.mD > 9.94 ? 1 : 0, decay(q.mR)); v.amp.set(A0, Dy, q.aD > 9.94 ? 1 : 0, v.choke ? 0.01 : Rl); const m = (bends ? v.env.block() : 0) * (q.mVel ? v.vel ** 1.3 : 1), c = clamp(this.ck + (o < 0 ? -o * lfo * 0.5 : o * m), 0, 1), wide = v.tone(q, note, c);
      const oct = TRACK[q.track] * (note - 60) / 12 + 4 * q.lfoAmt / 10 * lfo + (q.fmod < 0 ? -q.fmod * 0.6 * (v.vel - 0.2) : q.fmod * 0.9 * m), g1 = Math.tan(Math.PI * clamp(base * 2 ** oct, 14, 0.44 * sr) / sr), g0 = v.fresh ? g1 : v.g; v.g = g1; if (pre > 1) for (const x of wide ? [T, U] : [T]) for (let i = 0; i < N; i++) x[i] = sat(x[i] * pre) * post;
      v.filter(T, v.f[0], q.ftype, g0, g1, this.rk, high); if (wide) v.filter(U, v.f[1], q.ftype, g0, g1, this.rk, high); v.fresh = false; const G = 0.32 * v.a * (1 - sens + sens * v.vel ** 1.5); for (let i = 0; i < N; i++) { const a = v.amp.next() * G; L[i] += T[i] * a; R[i] += (wide ? U[i] : T[i]) * a; } if (!v.amp.stage || v.gone || q.aD <= 9.94 && v.amp.stage === 5 && v.amp.v < 1e-3) v.live = false;
    }
  }
}
const BEAT = [{ at: 0, len: 1, v: 1 }];

// ---------------------------------------------------------------- effects
/** Echoes with a filter in their way around, clean or like old tape: fuller, rounder and duller each time. */
class Repeat {
  constructor(sr) { this.sr = sr; this.d = [new Delay(sr * 2.1), new Delay(sr * 2.1)]; this.t = 0; this.f = [new Svf(), new Svf()]; this.h = [0, 0]; this.w = 0; }
  run(L, R, sec, q) {
    const { sr, d, f, h } = this, goal = clamp(sec, 0.005, 2) * sr, feed = q.feed / 10 * 1.02, wet = q.wet / 10, dry = Math.min(1, 2 - 2 * wet), out = Math.min(1, 2 * wet), hz = [0, 1700, 900, 1100][q.filter], g = Math.tan(Math.PI * (hz || (q.analog ? 3400 : 12000)) / sr), k = reach(1 / (TAU * 25), sr); if (!this.t) this.t = goal;
    for (let i = 0; i < N; i++) {
      this.t += (goal - this.t) * 0.0004; if (q.analog) this.w += 0.8 / sr; const t = this.t * (q.analog ? 1 + 0.0012 * sine(this.w) : 1), y = [0, 0]; for (let c = 0; c < 2; c++) { const s = f[c], x = d[c].at(t); s.next(x, g, 1.4); let z = q.filter === 2 ? s.hp : q.filter === 3 ? s.bp * 1.4 : s.lp; h[c] += (z - h[c]) * k; z -= h[c]; y[c] = q.analog ? sat(z * 1.5) / 1.5 : z; }
      if (q.pong) { d[0].push(sat(((L[i] + R[i]) * 0.5 + y[1] * feed) * 0.5) * 2); d[1].push(y[0]); } else { d[0].push(sat((L[i] + y[0] * feed) * 0.5) * 2); d[1].push(sat((R[i] + y[1] * feed) * 0.5) * 2); } L[i] = L[i] * dry + y[0] * out; R[i] = R[i] * dry + y[1] * out;
    }
  }
}
/** A tube's soft limit; averaging it between samples keeps the added overtones from folding back. */
class Tube { constructor() { this.x = this.f = 0; } next(x) { const a = Math.abs(x), f = a + Math.log1p(Math.exp(-2 * a)) - Math.LN2, d = x - this.x, y = Math.abs(d) < 1e-4 ? Math.tanh((x + this.x) / 2) : (f - this.f) / d; this.x = x; this.f = f; return y; } }
/** gain, a lopsidedness, and the cabinet: small speaker, clean transistor combo, large tube combo. */
const CABS = [null, { g: 2.2, a: 0.22, eq: [['hp', 170, 0], ['peak', 1200, 5], ['lp', 4300, 0]] }, { g: 0.8, a: 0, eq: [['hp', 60, 0], ['high', 3000, 3], ['lp', 8200, 0]] }, { g: 1.3, a: 0.1, eq: [['hp', 65, 0], ['peak', 420, -4], ['lp', 5600, 0]] }];
const ROOM = [[0.42, 0.45, 0.003, 5200], [0.6, 0.8, 0.006, 4600], [0.85, 1.2, 0.012, 4600], [1.05, 1.8, 0.018, 4200], [1.35, 2.7, 0.024, 3900], [1.7, 4.3, 0.034, 3500]];

/** One of the two panels: three sections, each on its own stereo bus, and the effects. */
class Side {
  constructor(sr, store, own) {
    this.sr = sr; this.b3 = [new B3(sr, PARTS.slice(0, 2)), new B3(sr, PARTS.slice(2))]; this.combo = new Combo(sr); this.piano = new Piano(sr, store, this.combo); this.synth = new Synth(sr, store, own); this.bus = [two(), two(), two()]; this.dc = [0, 0, 0, 0]; this.g = [0, 0, 0]; this.keys = new Map(); this.kept = new Set(); this.fx = {}; this.spun = [0, 0, 0]; this.wah = 0; this.pf = this.pe = this.p1 = this.rp = 0; this.wf = [new Svf(), new Svf()]; this.pl = this.pr = 1;
    this.phaser = new Phaser(sr); this.chorus = new Chorus(sr); this.echo = new Repeat(sr); this.tube = [new Tube(), new Tube()]; this.cab = two().map(() => [new Biquad(), new Biquad(), new Biquad()]); this.eq = two().map(() => [new Biquad(), new Biquad(), new Biquad()]); this.dcut = two().map(() => new Biquad()); this.af = [0, 1].map(() => [new Svf(), new Svf()]); this.ag = 0; this.room = new Reverb(sr); this.inp = new Float32Array(N); this.wet = 0; this.ce = 0; this.cw = 0; this.awake = 0; this.dirty = true; this.foot = 1;
  }
  get busy() { return this.keys.size > 0 && this.q?.organ.on || this.piano.busy || this.synth.busy; }
  // ---------------------------------------------------------------- keys
  on(e, n, base, v) {
    const { q } = this, l = this.l, part = (s) => share(l.split, q[s].zone, n), at = (s) => base + 12 * q[s].oct; this.awake = 3; this.kept.delete(n);
    if (q.organ.on) { const g = part('organ'); if (g > 0) { if (this.keys.has(n)) this.lift(n); this.keys.set(n, { m: at('organ'), g }); this.pull(n); } }
    if (q.piano.on) { const g = part('piano'); if (g > 0) this.piano.on(q.piano, n, at('piano'), v, g, e.una); } if (q.synth.on) { const g = part('synth'); if (g > 0) { this.synth.q = q.synth; this.synth.on(q.synth, n, at('synth'), v, g, l.kbs > 0); } }
  }
  off(e, n) { const { q } = this, down = e.lift > 0.9; if (this.keys.has(n)) { if (down && q.organ.sus) this.kept.add(n); else this.lift(n); } this.piano.off(n); this.synth.off(q.synth, n, down && q.synth.sus); }
  pedal(e) { const { q } = this; this.piano.pedal(q.piano.sus ? e.lift : 0, q.piano, db(e.sys.noise)); if (e.lift < 0.9) { for (const n of this.kept) this.lift(n); this.kept.clear(); this.synth.pedal(q.synth); } }
  release() { for (const n of [...this.keys.keys()]) this.lift(n); this.kept.clear(); this.piano.sos.clear(); this.piano.lift = 0; for (const v of this.piano.v) v.key = false; this.piano.tines.release(); this.synth.release(); }
  /** Closes the organ contacts of a held key, or opens them. */
  pull(n) { const k = this.keys.get(n), m = this.q.organ.model; if (m) { this.settle(); this.combo.part = k.g; this.combo.contact(n, k.m); return; } if (this.dirty) this.settle(); const i = part(k.g); if (i < 0) return; k.at = [i >> 1, k.m + (i & 1) * 128]; k.at[1] = fold(k.m) + (i & 1) * 128; this.b3[k.at[0]].on(k.at[1], 0.8); }
  lift(n) { const k = this.keys.get(n); this.keys.delete(n); if (k?.at) { if (![...this.keys.values()].some((o) => o.at?.[0] === k.at[0] && o.at[1] === k.at[1])) this.b3[k.at[0]].off(k.at[1]); } else this.combo.lift(n); }
  /** The organ takes over its drawbars and switches. */
  settle() {
    this.dirty = false; const o = this.q.organ, s = o.preset ? '2' : '1', bars = o['d' + s], vib = o['v' + s], c = this.combo.p.organ; if (o.model !== this.model) { const held = [...this.keys]; for (const [n] of held) this.lift(n); this.model = o.model; for (const [n, k] of held) { this.keys.set(n, { m: k.m, g: k.g }); this.pull(n); } }
    if (!o.model) for (const b of this.b3) b.draw(bars, vib, this.l.vib, { on: o['p' + s], soft: o.soft, fast: o.fast, third: o.third, keep: false }, this.sys); else { c.db = bars; c.vib = this.l.vib; if (c.vibOn !== vib && o.model > 2) this.combo.model = -1; c.vibOn = vib; c.model = o.model; this.combo.dirty = true; }
  }
  /** After a setting changed. */
  changed(path) {
    const { q } = this, k = path?.slice(2); if (!path || k.startsWith('organ') || path === 'vib') this.dirty = true; if (!path || k === 'synth.source' || k.startsWith('synth.wave')) waveOf(Math.min(3, q.synth.source), q.synth.source > 3 ? 0 : q.synth.wave[q.synth.source], 60);
    if (k === 'synth.hold' && !q.synth.hold || k === 'synth.arp') { this.synth.q = q.synth; this.synth.unhold(q.synth); } if (k === 'synth.source' || k === 'synth.wave.4') for (const v of this.synth.v) if (v.live && (q.synth.source === 4) !== (v.s[0].on === true)) { v.choke = true; v.up = true; v.amp.off(); }
  }
  // ---------------------------------------------------------------- sound
  /** Adds this panel to L and R, and what turns to spin (mono); asleep once its last echo is gone. active: whether the panel is switched on. */
  render(e, L, R, spin, active) {
    const { q, bus, sr, sys } = this, l = this.l; if (this.busy) this.awake = 3; else if (this.awake <= 0) return; this.awake -= N / sr; if (this.dirty) this.settle(); for (const b of bus) { b[0].fill(0); b[1].fill(0); }
    const fine = sys.fine / 100, stick = (s) => (q[s].stick ? e.bend * (s === 'synth' ? sys.range : 2) : 0), both = l.act === 2 && l.a.piano.on && l.b.piano.on ? [0, 0.02, 0.045, 0.09][l.detune] * this.sign : 0, O = bus[0][0], speed = 2 ** ((fine + stick('organ')) / 12);
    this.b3[0].expr = this.b3[1].expr = e.swell; for (const b of this.b3) b.sound(O, speed); const old = this.foot; this.foot += (e.swell - this.foot) * 0.03; T.fill(0); if (this.combo.sound(T, speed)) for (let i = 0; i < N; i++) O[i] += T[i] * (old + (this.foot - old) * i / N) ** 1.6; bus[0][1].set(O);
    this.piano.render(q.piano, bus[1][0], bus[1][1], fine + stick('piano') + both, sys); this.synth.render(q.synth, bus[2][0], bus[2][1], fine + stick('synth'), e);
    for (let k = 0; k < 4; k++) { const x = bus[1 + (k >> 1)][k & 1], h = reach(1 / (TAU * 9), sr); let z = this.dc[k]; for (let i = 0; i < N; i++) { z += (x[i] - z) * h; x[i] -= z; } this.dc[k] = z; }   // some FM leaves an offset
    ['organ', 'piano', 'synth'].forEach((s, k) => { const to = active && q[s].on ? loud(q[s].level) * 1.5 : 0, g = this.g[k], d = (to - g) * 0.06 / N, [a, b] = bus[k]; let x = g; for (let i = 0; i < N; i++) { x += d; a[i] *= x; b[i] *= x; } this.g[k] = x; });
    this.modulate(q, e); this.speak(q.amp); this.fade('delay', q.delay, (a, b) => this.echo.run(a, b, q.delay.clk ? div('delay', q.delay.tempo)[1] * 60 / e.tempo : delaySec(q.delay.tempo), q.delay));
    // the rotary speaker takes one section away; it also gets the room, when nothing else is in the room
    const src = q.rotary.src, alone = ['organ', 'piano', 'synth'].every((s, k) => k === src || !q[s].on); A.fill(0); B.fill(0); let turned = 0; for (let k = 0; k < 3; k++) { const to = q.rotary.on && k === src ? 1 : 0, was = this.spun[k], d = (to - was) * 0.08 / N; let w = was; const [a, b] = bus[k]; if (!to && w < 1e-3) this.spun[k] = 0; else { for (let i = 0; i < N; i++) { w += d; spin[i] += (a[i] + b[i]) * 0.5 * w; this.inp[i] = 0; a[i] *= 1 - w; b[i] *= 1 - w; } this.spun[k] = w; turned = Math.max(turned, w); } for (let i = 0; i < N; i++) { A[i] += a[i]; B[i] += b[i]; } }
    const wet = q.reverb.on ? (q.reverb.wet / 10) ** 1.4 : 0, was = this.wet; this.wet += (wet - was) * 0.05; if (this.wet < 1e-5) this.wet = 0; this.squeeze(q.comp, A, B);
    if (this.wet || was) { const [size, time, pre, damp] = ROOM[q.reverb.type]; for (let i = 0; i < N; i++) this.inp[i] = (A[i] + B[i]) * 0.5 * (was + (this.wet - was) * i / N); if (turned && alone) for (let i = 0; i < N; i++) this.inp[i] += spin[i] * this.wet; T.fill(0); U.fill(0); this.room.run(this.inp, T, U, { size, time, pre, damp: q.reverb.bright ? 11000 : damp, gain: 1.9 }); const dry = 1 - 0.55 * this.wet; if (turned && alone) for (let i = 0; i < N; i++) spin[i] += 0.5 * (T[i] + U[i]); else for (let i = 0; i < N; i++) { A[i] = A[i] * dry + T[i]; B[i] = B[i] * dry + U[i]; } }
    let top = 0; for (let i = 0; i < N; i++) { top = Math.max(top, Math.abs(A[i])); L[i] += A[i]; R[i] += B[i]; } if (top > 1e-5) this.awake = Math.max(this.awake, 2.2);
  }
  /** Runs an effect on its section. Switching it, its type or its section goes by way of the dry sound, so nothing clicks. */
  fade(k, q, run) {
    const s = this.fx[k] ||= { w: 0, src: q.src, type: q.type }, same = s.src === q.src && s.type === q.type, to = q.on && same ? 1 : 0, was = s.w; s.w += (to - was) * 0.1; if (!to && s.w < 0.003) { s.w = 0; s.src = q.src; s.type = q.type; if (!was) return; } const [l, r] = this.bus[s.src]; A.set(l); B.set(r); run(A, B, s.type); const d = (s.w - was) / N; let w = was; for (let i = 0; i < N; i++) { w += d; l[i] += (A[i] - l[i]) * w; r[i] += (B[i] - r[i]) * w; }
  }
  modulate(q, e) {
    const sr = this.sr, x = q.fx1, y = q.fx2;
    this.fade('fx1', x, (L, R, t) => {
      const a = x.amt / 10, slow = x.clk ? e.tempo / 60 / div('slow', x.rate)[1] : fx1Hz(x.rate);
      if (t < 2) { const still = !t && x.rate < 0.05 && !x.clk; this.p1 = (this.p1 + slow * N / sr) % 1; const m = still ? 2 * a - 1 : a * sine(this.p1), l = t ? 1 - a * (0.5 + 0.5 * sine(this.p1)) : Math.cos((m + 1) * Math.PI / 4) * Math.SQRT2, r = t ? l : Math.sin((m + 1) * Math.PI / 4) * Math.SQRT2, dl = (l - this.pl) / N, dr = (r - this.pr) / N; for (let i = 0; i < N; i++) { L[i] *= this.pl += dl; R[i] *= this.pr += dr; } }
      else if (t === 2) { const d = ringHz(x.rate) / sr; for (let i = 0; i < N; i++) { this.rp += d; const m = 1 - a + a * 1.3 * sine(this.rp); L[i] *= m; R[i] *= m; } this.rp %= 1; }
      else {
        const up = reach(0.006, sr), down = reach(t === 4 ? 0.12 : 0.28, sr); let v = this.pe; for (let i = 0; i < N; i++) { const z = Math.max(Math.abs(L[i]), Math.abs(R[i])); v += (z - v) * (z > v ? up : down); } this.pe = v; const goal = t === 3 ? x.rate / 10 : 1 - Math.exp(-v * 1.4 * 2 ** (x.rate * 0.55 - 1)); this.pf += (goal - this.pf) * (t === 3 ? 0.06 : 0.35);
        const g = Math.tan(Math.PI * (t === 5 ? 260 : 380) * 2 ** ((t === 5 ? 3.4 : 2.6) * this.pf) / sr), w = Math.min(1, 1.25 * a), res = 0.42 - 0.22 * a; [L, R].forEach((b, c) => { const f = this.wf[c]; for (let i = 0; i < N; i++) { f.next(b[i], g, res); b[i] += ((t === 5 ? f.lp * 0.5 + f.bp * 0.45 : f.bp * 0.95 + 0.1 * b[i]) - b[i]) * w; } });
      }
    });
    this.fade('fx2', y, (L, R, t) => {
      const a = y.amt / 10, hz = fx2Hz(y.rate); if (t < 2) this.phaser.run(L, R, { rate: hz, stages: t ? 6 : 4, depth: 0.35 + 0.6 * a, feed: t ? 0.3 + 0.4 * a : 0.1 + 0.25 * a, freq: t ? 620 : 800, spread: t ? 0.2 : 0.04, wet: 0.5 * Math.min(1, 0.3 + a) }); else if (t === 3) this.phaser.run(L, R, { rate: hz, stages: 4, depth: 0.25 + 0.6 * a, feed: 0.08, freq: 520, vibe: true, spread: 0.08, wet: 0.5 * Math.min(1, 0.3 + a) });
      else this.chorus.run(L, R, t === 2 ? { rate: hz * 0.5, ms: 2.4, depth: 0.5 + 0.5 * a, feed: 0.72 * a, wet: 0.72 * Math.min(1, 0.3 + a) } : { rate: hz * 0.6, ms: t === 4 ? 9 : 14, depth: (t === 4 ? 0.25 : 0.32) * (0.4 + a), wet: 0.85 * Math.min(1, 0.25 + a), voices: t === 4 ? 1 : 3, spread: 0.25 });
    });
  }
  speak(q) {
    const sr = this.sr; this.fade('amp', q, (L, R, t) => {
      const c = CABS[t], cab = c || CABS[2], d = q.drive / 10, pre = (c ? cab.g * 1.6 : 1) * (1 + 14 * d * d + 2.5 * d), post = 1 / pre ** (c ? 0.72 : 0.78), tilt = 0.5 * cab.a * d, off = Math.tanh(tilt); [L, R].forEach((x, k) => {
        if (t < 4) { const e = this.eq[k]; band(e[0], x, sr, 'low', 110, q.bass); band(e[1], x, sr, 'peak', Math.round(q.freq), q.mid, 0.8); band(e[2], x, sr, 'high', 3600, q.treble); }
        if (c || d > 0) { const u = this.tube[k]; for (let i = 0; i < N; i++) x[i] = (u.next(x[i] * pre + tilt) - off) * post; band(this.dcut[k], x, sr, 'hp', 24); }
        if (c) c.eq.forEach(([type, f, g], i) => band(this.cab[k][i], x, sr, type, f, g, 0.75)); if (t > 3) { const g = Math.tan(Math.PI * clamp(cutoff(q.cut), 20, 0.42 * sr) / sr); if (!k) { this.a0 = this.ag || g; this.ag = this.a0 + (g - this.a0) * 0.2; } const [a, b] = this.af[k], r = 0.76 * (1 - q.res / 10) ** 1.4 + 0.07, w = q.wet / 10; for (let i = 0; i < N; i++) { const z = this.a0 + (this.ag - this.a0) * i / N; a.next(x[i], z, 1.85); b.next(t === 4 ? a.lp : a.hp, z, r); x[i] += ((t === 4 ? b.lp : b.hp) - x[i]) * w; } }
      });
    });
  }
  /** Evens out the panel. Fast mode lets go sooner, which pumps. */
  squeeze(q, L, R) {
    const was = this.cw, a = q.amt / 10, sr = this.sr, up = reach(0.003, sr), down = reach(q.fast ? 0.05 : 0.22, sr), th = db(-14 - 24 * a), g = db(2 + 11 * a), k = 0.5 + 0.38 * a; this.cw += ((q.on ? 1 : 0) - was) * 0.03; if (this.cw < 1e-4) this.cw = 0; const d = (this.cw - was) / N; let w = was, e = this.ce;
    for (let i = 0; i < N; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); e += (x - e) * (x > e ? up : down); if (!w && !d) continue; w += d; const m = 1 + (g * (e > th ? (th / e) ** k : 1) - 1) * w; L[i] *= m; R[i] *= m; } this.ce = e;
  }
}
/** The B3 has 61 keys here from C2 to C7; notes beyond play the nearest octave. */
const fold = (m) => { while (m < 36) m += 12; while (m > 96) m -= 12; return m; };

/** A whole program: its settings as they stand now, morphs included, and the two panels that play it. */
class Program {
  constructor(sr, store) { this.sides = [0, 1].map((i) => { const s = new Side(sr, store, (y) => this.own(y)); s.sign = i ? 1 : -1; return s; }); this.at = { w: 0, t: 0, c: 0 }; this.list = []; }
  /** A free synth voice; when all 34 sound, the one that will be missed least. */
  own(y) { let used = 0, best = null, low = Infinity; for (const s of this.sides) for (const v of s.synth.v) if (v.live) { used++; const k = v.age + (v.up ? 0 : 1e9); if (k < low) { low = k; best = [s.synth, v]; } } if (used >= VOICES) best[1].live = false; return y.v.find((v) => !v.live); }
  load(p, sys, at) { this.p = p; this.l = copy(p); this.at = { ...at }; this.sides.forEach((s, i) => { s.q = this.l[i ? 'b' : 'a']; s.l = this.l; s.sys = sys; s.g = [0, 0, 0]; s.fx = {}; s.model = undefined; s.synth.fk = -1; s.synth.arp.clear(); s.synth.last = undefined; s.synth.lfo.reset(0.5 + 0.5 * rnd()); s.awake = 0; }); this.gather(); for (const s of this.sides) s.changed(null); }
  static spot(o, path) { const k = path.split('.'), last = k.pop(); for (const x of k) o = o[x]; return [o, last]; }
  put(path, v) { const [o, k] = Program.spot(this.l, path); if (o[k] === v) return; o[k] = v; if (path === 'vib') for (const s of this.sides) s.dirty = true; else if (path[1] === '.') this.sides[path[0] === 'b' ? 1 : 0].changed(path); }
  changed(path) { if (path.startsWith('morph')) { for (const [k] of this.list) this.put(k, this.value(k)); this.gather(); return; } const v = this.value(path); this.put(path, typeof v === 'object' ? copy(v) : v); if (this.list.some(([k]) => k === path)) this.gather(); }
  value(path) { const [o, k] = Program.spot(this.p, path); return o[k]; }
  gather() { const m = this.p.morph || {}; this.list = [...new Set(Object.keys(MORPHS).flatMap((s) => Object.keys(m[s] || {})))].map((k) => [k, this.value(k)]); this.move(); }
  /** Moves what the wheel, the pedal and the pressure on the keys take along. */
  move() { for (const [k, v] of this.list) this.put(k, morphed(k, v, this.p.morph, this.at)); }
  follow(e) { if (!this.list.length) return; let moved = false; for (const k in MORPHS) { const d = e.to[k] - this.at[k]; if (d) { this.at[k] = Math.abs(d) < 0.002 ? e.to[k] : this.at[k] + d * e.ease; moved = true; } } if (moved) this.move(); }
  get busy() { return this.sides.some((s) => s.busy); }
}

export class Stage3 extends Engine {
  constructor(sr) {
    super(sr); this.sys = { ...SYS }; this.store = new Store(); this.two = [new Program(sr, this.store), new Program(sr, this.store)]; this.now = this.two[0]; this.leslie = new Leslie(sr); this.box = { model: 0, drive: 3, dist: 0.5, angle: 0, spread: 110, bal: 0 }; this.spin = new Float32Array(N); this.down = new Map(); this.to = { w: 0, t: 0, c: 0 }; this.ease = reach(0.018, sr, N); this.lift = 0; this.una = false; this.swell = 1; this.vol = 1; this.v = 0; this.rest = 9; this.last = [0, 0]; this.step = [0, 0]; this.beat = 0; this.cabinet();
  }
  /** Every recorded wave that either panel plays. */
  needs(p) { const out = new Set(); for (const q of [p.a, p.b]) { if (q.piano.on) for (const w of PIANOS[q.piano.sel].w || []) out.add(w); if (q.synth.on && q.synth.source === 4) out.add(SAMPLES[q.synth.wave[4]].w); } return [...out]; }
  /** A new program. The old one plays on until its keys are let go, or fades at once if Seamless is off. */
  load(p) {
    this.p = p; const old = this.now, other = this.two[old === this.two[0] ? 1 : 0]; if (!old.p) { old.load(p, this.sys, this.to); return; }
    if (other.p) { other.gone = true; for (const s of other.sides) { s.release(); this.hush(s); } this.step = [...this.last]; } this.now = other; other.gone = false; other.load(p, this.sys, this.to); for (const s of other.sides) s.piano.lift = this.lift; old.leaving = !this.sys.seamless; if (old.leaving) for (const s of old.sides) s.release();
  }
  /** Silences a side at once; the step this makes is smoothed at the output. */
  hush(s) { for (const v of s.piano.v) v.live = false; for (const t of s.piano.tines.act) { t.live = false; t.q.fill(0); t.p.fill(0); } s.piano.tines.act = []; for (const v of s.synth.v) v.live = false; for (const b of s.b3) b.rest = 0; s.combo.act = []; s.combo.gn.fill(0); s.awake = 0; }
  changed(path) { if (path) this.now.changed(path); }
  other(k, v) { if (k === 'sos') { for (const s of this.sides()) { if (v > 0.5) s.piano.sos = new Set(this.down.keys()); else { const held = s.piano.sos; s.piano.sos = new Set(); for (const n of held) if (!this.down.has(n)) s.piano.off(n); } } } else if (k === 'soft') this.una = v > 0.5; else if (k.startsWith('sys.')) { this.sys[k.slice(4)] = v; this.cabinet(); for (const s of this.sides()) s.dirty = true; } }
  *sides() { for (const t of this.two) if (t.p) yield* t.sides; }
  cabinet() { const s = this.sys, l = this.box, k = [0.88, 1, 1.13], a = [1.7, 1, 0.6]; Object.assign(l, { dist: s.speaker ? 0.12 : 0.55, spread: s.speaker ? 130 : 105, bal: (s.balance - 2) * 0.28, hornSlow: 48 * k[s.horn], hornFast: 400 * k[s.horn], drumSlow: 40 * k[s.rotor], drumFast: 342 * k[s.rotor], hornUp: a[s.hornAcc], hornDown: 1.2 * a[s.hornAcc], drumUp: 5.5 * a[s.rotorAcc], drumDown: 4.8 * a[s.rotorAcc] }); }
  control(k, v) {
    if (k === 'sustain') { const was = this.lift; this.lift = clamp((v - 0.25) / 0.45, 0, 1); super.control(k, v); if (this.sys.susFunc === 1) this.hold = v > 0.5; else { this.hold = false; if (this.sys.susFunc === 2 && this.lift > 0.5 && was <= 0.5) this.flip = !this.flip; } for (const s of this.sides()) if (s.q) s.pedal(this); return; }
    super.control(k, v); if (k === 'mod') this.to.w = v; else if (k === 'press') this.to.t = v; else if (k === 'expr') this.to.c = Math.min(1, v * (1 + (this.sys.gain - 1) / 6));
  }
  on(n, v) { const p = this.now.l; this.down.set(n, 1); if (this.down.size === 1 && p.kbs === 1) this.beat = 0; const base = n + (p.shift.on ? p.transpose : 0) + this.sys.transpose; for (const [i, s] of this.now.sides.entries()) if (p.act === 2 || p.act === i) s.on(this, n, base, v); }
  off(n) { this.down.delete(n); for (const s of this.sides()) s.off(this, n); }
  release() { this.down.clear(); this.lift = 0; this.pedal = false; for (const s of this.sides()) s.release(); }
  busy() { return this.two.some((t) => t.p && t.busy) || Math.abs(this.step[0]) > 1e-6; }
  idle() { this.leslie.turn(this.box, this.speed); this.beat = (this.beat + this.tempo / 60 * N / this.sr) % 4; this.now.follow(this); }
  get tempo() { return this.sys.clock ? this.bpm : this.now.l.bpm; }
  /** 0 slow, 1 stopped, 2 fast. */
  get speed() { const s = this.now.l.spin; return s.fast !== !!(this.hold || this.flip) ? 2 : s.stop ? 1 : 0; }
  render(L, R) {
    const { spin, sys, sr } = this; this.beat = (this.beat + this.tempo / 60 * N / sr) % 4; this.now.follow(this); this.swell = sys.foot === 1 ? this.expr : 1; spin.fill(0); for (const t of this.two) if (t.p) for (const [i, s] of t.sides.entries()) s.render(this, L, R, spin, !t.leaving && (t.l.act === 2 || t.l.act === i));
    this.leslie.turn(this.box, this.speed); for (let i = 0; i < N; i++) if (Math.abs(spin[i]) > 1e-6) { this.rest = 0; break; } if ((this.rest += N / sr) < 0.5) { const drive = this.now.l.spin.drive; this.box.drive += (drive * 0.95 - this.box.drive) * 0.05; for (let i = 0; i < N; i++) spin[i] *= 2.6; T.fill(0); U.fill(0); this.leslie.run(spin, this.box, T, U); for (let i = 0; i < N; i++) { L[i] += T[i] * 0.4; R[i] += U[i] * 0.4; } }
    const to = loud(sys.master) * 1.5 * (sys.foot === 2 ? this.expr ** 1.6 : 1) * (this.p.trim ?? 1), d = (to - this.v) * 0.05 / N, fall = 1 - 1 / (0.008 * sr); for (let i = 0; i < N; i++) { const g = this.v += d; let a = L[i] * g, b = R[i] * g; if (sys.mono) a = b = 0.5 * (a + b); a = sat(a * 0.8) * 1.25; b = sat(b * 0.8) * 1.25; if (this.step[0] || this.step[1]) { this.step[0] *= fall; this.step[1] *= fall; } L[i] = a + this.step[0]; R[i] = b + this.step[1]; }
    this.last = [L[N - 1], R[N - 1]]; if (Math.abs(this.step[0]) + Math.abs(this.step[1]) < 1e-6) this.step[0] = this.step[1] = 0;
  }
  status() { const l = this.leslie, [a, b] = this.now.sides, at = this.now.list.length ? this.now.at : this.to; return { rotor: [l.horn.at, l.drum.at, Math.max(0, l.horn.hz), Math.max(0, l.drum.hz)], speed: this.speed, beat: this.beat, lfo: [a.synth.lit, b.synth.lit], arp: [a, b].map((s) => s.synth.arp.on.length), morph: [at.w, at.t, at.c], voices: [...this.sides()].reduce((n, s) => n + s.piano.v.filter((v) => v.live).length + s.piano.tines.act.length + s.synth.v.filter((v) => v.live).length + s.keys.size, 0) }; }
}
