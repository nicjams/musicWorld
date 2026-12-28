// The Virus TI2: per voice three oscillators, sub, noise and ring modulator, two filters with a
// saturation stage between them, two envelopes, three LFOs and a six-slot matrix that can move nearly
// every setting; then distortion, chorus, phaser, equalizer, delay and reverb.
import { Arpeggio, bend, Biquad, Chorus, clamp, Delay, Echo, Engine, Env, Ladder, mtof, N, Osc, Phaser, reach, Reverb, rnd, sat, sine, Svf } from './common.js';
import { level, read, table, wave64 } from './waves.js';
import { CLOCKS, DELAYS, DESTS, params, RES, SOURCES } from '../synths/virus.js';

const IDS = Object.keys(params), X = Object.fromEntries(IDS.map((k, i) => [k, i])), LO = IDS.map((k) => params[k].min), HI = IDS.map((k) => params[k].max), DIX = DESTS.map((d) => (d ? X[d] : -1));
const SPAN = IDS.map((k) => { const s = params[k]; return s.min === -48 ? 48 / 64 : s.max > 127 || s.max - s.min < 100 ? (s.max - s.min) / 128 : 1; });   // how far one step of a modulation amount moves it
const cutHz = (c) => 16.35 * 2 ** (c / 12.2), atk = (a) => 0.0006 * 2 ** (a / 8.6), rate = (r) => 0.03 * 2 ** (r / 10.6), pit = (a) => Math.sign(a) * (Math.abs(a) / 64) ** 2.2 * 24;
/** Preset rhythms 2 to 64: pulses spread as evenly as possible, turned, and accented. 1 is the user's own. */
export function rhythm(i, own) { if (i === 1) return own?.length ? { steps: own, length: 16 } : { steps: Array.from({ length: 16 }, (_, k) => ({ at: k, len: 0.5, v: 1 })), length: 16 }; const j = i - 2, n = [16, 16, 16, 12, 16, 32][j % 6], k = [5, 7, 9, 11, 3, 6, 13, 10, 4, 8, 12][j % 11], turn = j % 5, steps = []; for (let s = 0; s < n; s++) if (((s + turn) * k) % n < k) steps.push({ at: s, len: 0.35 + 0.9 * (((s * 7 + j) % 5) / 5), v: (s + j) % 4 === 0 ? 1 : (s * 3 + j) % 3 ? 0.55 : 0.8 }); if (steps[0].at) steps.forEach((x, q, a) => { if (q) x.at -= a[0].at; }), (steps[0].at = 0); return { steps, length: n }; }

class Voice {
  constructor(sr) { this.sr = sr; this.m = new Float32Array(IDS.length); this.ae = new Env(sr); this.fe = new Env(sr); this.o = [new Osc(), new Osc(), new Osc()]; this.sub = new Osc(); this.ph = [new Float64Array(9), new Float64Array(9)]; this.hs = [null, null]; this.tp = new Float64Array(6); this.f1 = new Svf(); this.f1b = new Svf(); this.f2 = new Svf(); this.f2b = new Svf(); this.lad = new Ladder(); this.l = [0, 1, 2].map(() => ({ p: 0, a: 0, b: 0, done: false, v: 0 })); this.st = [{ t: 0, h: 0, l: 0 }, { t: 0, h: 0, l: 0 }]; this.pitch = 60; this.amp = 0; this.pl = this.pr = 0.7; this.g1 = this.g2 = 0.1; this.nl = 0; this.age = 0; this.lead = false; this.lv = new Float32Array(6); }
}

export class Virus extends Engine {
  constructor(sr) {
    super(sr); this.v = Array.from({ length: 24 }, () => new Voice(sr)); this.b = new Float32Array(IDS.length); this.g = new Float32Array(IDS.length); this.held = []; this.kept = new Set(); this.last = 60; this.age = 0; this.a1 = new Float32Array(N); this.a2 = new Float32Array(N); this.a3 = new Float32Array(N); this.fmb = new Float32Array(N); this.wr = new Float32Array(N); this.voff = 0.5; this.xl = [0, 1, 2].map(() => ({ p: 0, a: 0, b: 0, v: 0 }));
    this.ch = new Chorus(sr); this.phz = new Phaser(sr); this.dl = [new Delay(sr * 1.1), new Delay(sr * 1.1)]; this.dz = { t: 0, r: 0, a: 0, b: 0, c: 0, d: 0, p: 0 }; this.rv = new Reverb(sr); this.eq = [0, 1].map(() => [0, 1, 2, 3].map(() => new Biquad())); this.ds = [{ t: 0, h: 0, l: 0 }, { t: 0, h: 0, l: 0 }]; this.rin = new Float32Array(N); this.rf = new Float32Array(N); this.pre = new Delay(sr * 0.7); this.dc = [0, 0]; this.dx = [0, 0]; this.sleep = 0; this.ap = new Arpeggio(sr, (n, v) => this.start(n, v), (n) => this.stop(n));
  }
  changed(path) {
    if (path === null) { for (const v of this.v) v.ae.kill(); this.ap.clear(); this.held = []; IDS.forEach((k, i) => { this.b[i] = +(this.p[k] ?? params[k].def); }); this.g.set(this.b); } else if (path in X) this.b[X[path]] = +this.p[path];
    this.slots = []; for (let s = 1; s < 7; s++) { const src = this.p[`s${s}Src`]; if (src) for (let d = 1; d < 4; d++) { const to = DIX[this.p[`s${s}D${d}`]]; if (to >= 0) this.slots.push([src, to, X[`s${s}A${d}`]]); } }
    this.beat = rhythm(Math.round(this.p.arpPat || 1), this.p.steps); if (path === 'arp') { this.ap.quiet(); if (!this.p.arp) { this.ap.clear(); for (const v of this.v) if (v.ae.stage) this.stop(v.n); } }
  }
  busy() { return this.v.some((v) => v.ae.stage) || (this.p.arp && this.ap.list.length > 0); }
  on(n, vel) { if (this.p.arp) { this.ap.press(n, vel, this.p.arpHold); return; } this.start(n, vel); }
  off(n) { if (this.pedal) { this.kept.add(n); return; } if (this.p.arp) { this.ap.lift(n, this.p.arpHold); return; } this.stop(n); }
  pedaled() { if (!this.pedal) { for (const n of this.kept) this.off(n); this.kept.clear(); } }
  release() { this.ap.clear(); this.kept.clear(); this.held = []; for (const v of this.v) if (v.ae.stage) { v.ae.off(); v.fe.off(); } }
  start(n, vel) {
    const p = this.p, mono = p.keyMode >= 1 && p.keyMode <= 4, was = this.held.length; if (p.keyMode === 5 && !this.held.length) for (const v of this.v) if (v.ae.stage) { v.ae.off(); v.fe.off(); } this.held = this.held.filter((h) => h !== n); this.held.push(n); this.kept.delete(n);
    const count = Math.round(p.uni), live = this.v.filter((v) => v.ae.stage && v.ae.stage < 6 && v.mono);
    if (mono && was && live.length) { for (const v of live) { v.n = n; if (p.keyMode === 1 || p.keyMode === 2) { v.vel = vel; v.ae.on(); v.fe.on(); } if (!p.porta) v.pitch = n; } this.last = n; return; }
    for (const v of this.v) if (v.ae.stage && (mono || v.n === n)) { v.ae.off(); if (mono) v.ae.set(0.001, 0.1, 0, 0.004); v.cut = mono; }
    const group = []; for (let i = 0; i < count; i++) { let best = null, low = 1e9; for (const v of this.v) { if (group.includes(v)) continue; const s = v.ae.stage === 0 ? -2e9 : v.ae.stage === 6 ? v.ae.v - 1e6 + v.age * 1e-3 : v.age; if (s < low) { low = s; best = v; } } group.push(best); }
    this.age++; group.forEach((v, i) => this.begin(v, n, vel, i, count, mono, was)); this.last = n;
  }
  begin(v, n, vel, i, count, mono, was) {
    const p = this.p; v.n = n; v.vel = vel; v.age = this.age; v.mono = mono; v.cut = false; v.k = count > 1 ? 2 * i / (count - 1) - 1 : 0; v.count = count; v.rand = rnd(); v.pitch = p.porta && (!mono || p.keyMode === 1 || p.keyMode === 3 || was) ? this.last : n; v.det = rnd() * 0.012; v.lead = i === 0; v.t = 0;
    if (!v.ae.stage) { v.amp = 0; v.f1.a = v.f1.b = v.f1b.a = v.f1b.b = v.f2.a = v.f2.b = v.f2b.a = v.f2b.b = 0; v.lad = new Ladder(); } v.ae.on(!v.ae.v); v.fe.on(true); v.fresh = true;
    const ph = Math.round(p.phase); if (ph) { v.o[0].p = 0; v.o[1].p = (ph / 128) % 1; v.o[2].p = (1 - ph / 128) % 1; v.sub.p = 0; v.tp.fill(0); v.tp[1] = v.tp[3] = ph / 128; for (const a of v.ph) a.forEach((_, j) => { a[j] = (j * ph / 128 / 4) % 2; }); } else { for (const o of v.o) o.p = Math.random(); v.sub.p = Math.random(); for (let j = 0; j < 6; j++) v.tp[j] = Math.random(); for (const a of v.ph) for (let j = 0; j < 9; j++) a[j] = Math.random() * 2; }
    for (let j = 0; j < 3; j++) { const l = v.l[j], q = 'l' + (j + 1), trig = j < 2 ? p[q + 'Trig'] : 0; l.done = false; l.p = j < 2 && p[q + 'Env'] ? (trig ? (trig - 1) / 127 : 0) : trig ? (trig - 1) / 127 : (this.xl[j].p + (p[q + 'Mode'] ? 0 : 0)) % 1; l.p = (l.p + (i ? p.uniLfo / 128 * v.k : 0) + 1) % 1; l.start = l.p; l.a = rnd(); l.b = rnd(); l.slow = 1 + (p[q + 'Mode'] ? 0 : rnd() * 0.04); }
  }
  stop(n) {
    this.held = this.held.filter((h) => h !== n); if (this.p.keyMode === 5) return;
    for (const v of this.v) if (v.ae.stage && v.ae.stage < 6 && v.n === n) { if (v.mono && this.held.length) { v.n = this.held[this.held.length - 1]; this.last = v.n; if (!this.p.porta) v.pitch = v.n; } else { v.ae.off(); v.fe.off(); } }
  }

  // ---------------------------------------------------------------- modulators
  wave(shape, p, c, l) {
    if (shape === 4) return l.a; if (shape === 5) return l.a + (l.b - l.a) * p * p * (3 - 2 * p); if (shape > 5) return clamp(read(wave64(shape - 4)[0], c < 0 ? p * (1 + c / 66) : p), -1.6, 1.6);
    const tri = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4, k = c / 64;
    if (shape === 0) { const s = sine(p); return k < 0 ? s + (tri - s) * -k : k > 0 ? s + ((p < 0.5 ? 1 : -1) - s) * k : s; } if (shape === 1) { const m = clamp(0.5 + 0.5 * k, 0.004, 0.996), q = (p + 0.25) % 1; return q < m ? 2 * q / m - 1 : 1 - 2 * (q - m) / (1 - m); }
    if (shape === 2) { const s = 1 - p; return 2 * (k < 0 ? s ** (1 - 3 * k) : k > 0 ? s ** (1 / (1 + 3 * k)) : s) - 1; } return p < 0.5 + 0.49 * k ? 1 : -1;
  }
  lfo(v, j, m) {
    const p = this.p, q = 'l' + (j + 1), l = v.l[j], clock = CLOCKS[p[q + 'Clock']][1], env = j < 2 && p[q + 'Env'], c = j < 2 ? m[X[q + 'Cont']] : 0; let hz = clock ? p.tempo / 60 / clock : rate(m[X[q + 'Rate']]) * 2 ** (m[X[q + 'Key']] / 127 * (v.n - 60) / 12) * l.slow;
    if (p[q + 'Mode'] && !env && !(j < 2 && p[q + 'Trig'])) { const s = this.xl[j]; return (l.v = this.wave(p[q + 'Shape'], s.p, c, s)); }
    if (env) { if (!l.done) { l.p += hz * N / this.sr; if (l.p >= l.start + 1) { l.done = true; l.p = l.start; } } return (l.v = 0.5 + 0.5 * this.wave(p[q + 'Shape'], l.p % 1, c, l)); }
    l.p += hz * N / this.sr; if (l.p >= 1) { l.p -= Math.floor(l.p); l.a = l.b; l.b = rnd(); } return (l.v = this.wave(p[q + 'Shape'], l.p, c, l));
  }
  source(s, v) {
    switch (s) { case 1: return this.bend; case 2: return this.press; case 3: return this.mod; case 4: return this.expr; case 5: return this.pedal ? 1 : 0; case 6: return v.ae.v; case 7: return v.fe.v; case 8: case 9: case 10: return v.l[s - 8].v; case 11: case 12: case 13: return 0.5 + 0.5 * v.l[s - 11].v; case 14: return v.vel; case 15: return this.voff; case 16: return (v.n - 60) / 64; case 17: return v.rand; case 18: return 1; } return 0;
  }

  // ---------------------------------------------------------------- oscillators
  /** One main oscillator into buf. sync: buffer of restart times from oscillator 1; fm: buffer of -1..1. */
  osc(v, k, n, semi, buf, m, fm, fmA, sync) {
    const q = 'o' + n, i = n - 1, dt = clamp(mtof(semi) / this.sr, 1e-6, 0.45), mode = this.p[q + 'Mode'], o = v.o[k], wr = n === 1 && k === 0 ? this.wr : null;
    if (mode === 0) {
      const s = clamp(m[X[q + 'Shape']] / 63, -1, 1), pw = 0.5 - m[X[q + 'Pw']] / 127 * 0.49, wv = s < 0 ? wave64(m[X[q + 'Wave']])[level(dt * (1 + fmA * 3))] : null, w = 1 + Math.max(0, s), c = -s;
      if (wv) { const pm = fmA * 1.6; for (let j = 0; j < N; j++) { const p0 = o.p, y = c < 1 ? o.next(dt, 1, 0.5, sync ? sync[j] : -1) : (sync && sync[j] >= 0 ? (o.p = sync[j] * dt) : (o.p += dt) >= 1 ? ((o.wrapped = (o.p - 1) / dt), (o.p -= 1)) : (o.wrapped = -1), 0); buf[j] = c * read(wv, o.p + (fm ? fm[j] * pm : 0)) * 1.1 + (1 - c) * y; if (wr) wr[j] = o.wrapped; } }
      else for (let j = 0; j < N; j++) { buf[j] = o.next(fm ? clamp(dt * (1 + fm[j] * fmA * 9), 1e-6, 0.45) : dt, w, pw, sync ? sync[j] : -1); if (wr) wr[j] = o.wrapped; }
      return;
    }
    if (wr) wr.fill(-1);
    if (mode === 1) {
      const dens = clamp(m[X[q + 'Dens']], 1, 9), sp = (m[X[q + 'Spread']] / 127) ** 1.6 * 0.72, ph = v.ph[i], top = Math.ceil(dens), sub = n === 1 || this.p.o1Mode !== 1 ? m[X.subVol] / 127 : m[X.subVol] / 127, hs = this.p['hsync' + n]; let sum = 0; buf.fill(0);
      if (hs && !v.hs[i]) v.hs[i] = Array.from({ length: 9 }, () => new Osc());
      for (let s = 0; s < top; s++) {
        const lv = Math.min(1, dens - s); sum += lv * lv; const d = s === 0 ? 0 : (s & 1 ? 1 : -1) * (Math.ceil(s / 2) / 4) * sp * (1 + 0.07 * Math.sin(s * 5.1)), h = dt * 2 ** (d / 12); let x = ph[s];
        if (hs) { const f = h * (1 + 7 * clamp(m[X.fm] / 127 + m[X.envFm] / 64 * v.fe.v, 0, 1)), os = v.hs[i][s]; for (let j = 0; j < N; j++) { x += h; let r = -1; if (x >= 1) { x -= 1; r = x / h; } buf[j] += lv * os.next(Math.min(0.45, f), 1, 0.5, r); } ph[s] = x; continue; }
        const a = lv * (1 - sub), b = lv * sub * 0.9;
        for (let j = 0; j < N; j++) { x += h; if (x >= 2) x -= 2; const f = x >= 1 ? x - 1 : x; let y = 2 * f - 1, z = x < 1 ? 1 : -1; if (f < h) { const t = f / h - 1; y += t * t; z += x < 1 ? -t * t : t * t; } else if (f > 1 - h) { const t = (f - 1) / h + 1; y -= t * t; z += x < 1 ? -t * t : t * t; } buf[j] += a * y + b * z; }
        ph[s] = x;
      }
      const g = 1 / Math.sqrt(0.6 + 0.55 * (sum - 0.4)); for (let j = 0; j < N; j++) buf[j] *= g; return;
    }
    const T = table(this.p[q + 'Table']), at = clamp(m[X[q + 'Index']], 0, 127) / 127 * (T.length - 1), i0 = Math.min(T.length - 1, at | 0), i1 = Math.min(T.length - 1, i0 + 1), k0 = 1 - 0.985 * m[X[q + 'Interp']] / 127, f = clamp((at - i0 - 0.5) / k0 + 0.5, 0, 1), form = m[X[q + 'Form']], P = v.tp, a = i * 2; let p = P[a], p2 = P[a + 1]; const pm = fm ? fmA * 1.4 : 0;
    if (mode === 2 || mode === 3) { const l = level(dt * (1 + pm * 2)), A = T[i0][l], B = T[i1][l], pw = mode === 3 ? 0.5 * (1 - m[X[q + 'Pw']] / 127) : 0, d2 = dt * 2 ** (m[X[q + 'Local']] / 127 * 0.3 / 12); for (let j = 0; j < N; j++) { p += dt; if (p >= 1) { if (wr) wr[j] = (p - 1) / dt; p -= 1; } const x = p + (fm ? fm[j] * pm : 0); let y = read(A, x) * (1 - f) + read(B, x) * f; if (mode === 3) { p2 += d2; if (p2 >= 1) p2 -= 1; const z = p2 + pw; y = 0.75 * (y - read(A, z) * (1 - f) - read(B, z) * f); } buf[j] = y; } P[a] = p; P[a + 1] = p2; return; }
    // grain and formant: the wave is read at its own speed inside a window that repeats at the note's pitch
    const base = mode < 6 ? 1 : 130.8 / this.sr / dt, r1 = base * 2 ** (form / 12), sp = m[X[q + 'FSpread']] / 127 * 24, cx = mode & 1, r2 = cx ? base * 2 ** ((form + sp) / 12) : r1, d2 = dt * (cx ? 2 ** (m[X[q + 'Local']] / 127 * 0.35 / 12) : 1), l = level(dt * Math.max(r1, r2)), A = T[i0][l], B = T[i1][l];
    for (let j = 0; j < N; j++) { p += dt; if (p >= 1) { if (wr) wr[j] = (p - 1) / dt; p -= 1; } p2 += d2; if (p2 >= 1) p2 -= 1; const z = p2 < 0.5 ? p2 + 0.5 : p2 - 0.5, w1 = 0.5 - 0.5 * sine(p + 0.25), w2 = 0.5 - 0.5 * sine(z + 0.25), x1 = p * r1, x2 = z * r2; buf[j] = w1 * (read(A, x1) * (1 - f) + read(B, x1) * f) + (cx ? 1 : 0.8) * w2 * (read(A, x2) * (1 - f) + read(B, x2) * f) + (cx ? 0 : 0.3 * sine(p)); } P[a] = p; P[a + 1] = p2;
  }

  // ---------------------------------------------------------------- one voice
  voice(v, L, R) {
    const p = this.p, m = v.m, b = this.b, sr = this.sr, A = this.a1, B = this.a2, C = this.a3; m.set(b); v.t += N / sr;
    for (const [s, to, amt] of this.slots) { m[to] += this.source(s, v) * m[amt] * 2 * SPAN[to]; }
    const l1 = this.lfo(v, 0, m), l2 = this.lfo(v, 1, m), l3 = this.lfo(v, 2, m) * (m[X.l3Fade] ? Math.min(1, v.t / (40 * (m[X.l3Fade] / 127) ** 2.5 + 0.01)) : 1) * m[X.l3Amt], vel = v.vel - 1;
    if (DIX[p.l1Dest] >= 0) m[DIX[p.l1Dest]] += l1 * m[X.l1Amt] * 2 * SPAN[DIX[p.l1Dest]]; if (DIX[p.l2Dest] >= 0) m[DIX[p.l2Dest]] += l2 * m[X.l2Amt] * 2 * SPAN[DIX[p.l2Dest]];
    let p1 = pit(m[X.l1Osc1]) * l1, p2 = pit(m[X.l1Osc2]) * l1, w1 = m[X.l1Pw] * l1 * 2, w2 = w1; const d3 = p.l3Dest, x3 = pit(l3 / 2); if (d3 < 2) p1 += x3; if (d3 === 1 || d3 === 2) p2 += x3; if (d3 === 3 || d3 === 4) w1 += l3; if (d3 === 4 || d3 === 5) w2 += l3;
    m[X.o1Pw] += w1 + m[X.vPw] * 2 * vel; m[X.o2Pw] += w2 + m[X.vPw] * 2 * vel; m[X.o1Spread] += w1; m[X.o2Spread] += w2; const sh = m[X.l2Shape] * l2; for (const n of [1, 2]) { const s = sh + m[X['vSh' + n]] * vel; m[X[`o${n}Shape`]] += s; m[X[`o${n}Dens`]] += s / 16; m[X[`o${n}Index`]] += s * 2; }
    for (let i = 0; i < m.length; i++) m[i] = m[i] < LO[i] ? LO[i] : m[i] > HI[i] ? HI[i] : m[i];
    if (v.lead && v.age === this.age) this.g.set(m);
    v.ae.set(atk(m[X.aA]), 0.004 * 2 ** (m[X.aD] / 9.5), m[X.aS] / 127, 0.004 * 2 ** (m[X.aR] / 9.5), 0, 0, Math.abs(m[X.aT]) > 0.5 ? clamp(m[X.aT] / 64, -0.99, 0.99) : 0); if (v.cut) v.ae.set(0.001, 0.1, 0, 0.004);
    v.fe.set(atk(m[X.fA]), 0.004 * 2 ** (m[X.fD] / 9.5), m[X.fS] / 127, 0.004 * 2 ** (m[X.fR] / 9.5), 0, 0, Math.abs(m[X.fT]) > 0.5 ? clamp(m[X.fT] / 64, -0.99, 0.99) : 0); const fe = v.fe.block();
    // pitch
    if (v.pitch !== v.n) { const t = 0.004 * 2 ** (m[X.porta] / 13); v.pitch += (v.n - v.pitch) * reach(t, sr, N); if (Math.abs(v.n - v.pitch) < 0.004) v.pitch = v.n; }
    const bd = p.bendScale ? this.bend * Math.abs(this.bend) : this.bend, whole = m[X.transpose] + (bd > 0 ? p.bendUp : -p.bendDown) * bd + v.det + (v.count > 1 ? v.k * (m[X.uniDet] / 127) ** 1.8 * 0.9 : 0), key = (q) => 60 + (v.pitch - 60) * (Math.round(m[X[q]]) === 32 ? 1 : m[X[q]] / 32), n1 = key('o1Key') + m[X.o1Semi] + whole + p1, dt2 = (m[X.o2Detune] / 127) ** 1.6 * 0.9, n2 = key('o2Key') + m[X.o2Semi] + whole + p2 + dt2 + pit(m[X.envPitch]) * 2 * fe;
    const fmA = clamp((m[X.fm] + m[X.l2Fm] * l2 * 2 + m[X.envFm] * 2 * fe + m[X.vFm] * 2 * vel) / 127, 0, 1) ** 1.6, sync = p.sync && !p.o2Mode, needFm = fmA > 0.0004 && p.o2Mode !== 1, bal = m[X.bal] / 63.5, ring = m[X.ring], g1 = Math.min(1, 1 - bal), g2 = Math.min(1, 1 + bal), split = p.routing === 3;
    if (g1 > 0.001 || ring || needFm || sync) this.osc(v, 0, 1, n1, A, m, null, 0, null); else A.fill(0);
    let fm = null; if (needFm) { fm = this.fmb; const o = v.o[0].p, d = mtof(n1) / sr, md = p.fmMode; if (md === 3) for (let j = 0; j < N; j++) fm[j] = rnd(); else if (md === 2 || p.o1Mode) for (let j = 0; j < N; j++) fm[j] = A[j] * 0.8; else for (let j = 0; j < N; j++) { let x = o - d * (N - 1 - j); x -= Math.floor(x); const t = p.o1Shape < -40 ? sine(x) : x < 0.5 ? 4 * x - 1 : 3 - 4 * x; fm[j] = md ? t : 0.5 + 0.5 * t; } }
    if (g2 > 0.001 || ring) this.osc(v, 1, 2, n2, B, m, fm, fmA, sync ? this.wr : null); else B.fill(0);
    const o3 = p.o3Mode, g3 = o3 ? (m[X.o3Vol] / 127) ** 1.5 : 0; if (o3) { const n3 = o3 === 1 ? n2 - 2 * dt2 : key('o2Key') + m[X.o3Semi] + whole + p2 - (m[X.o3Detune] / 127) ** 1.6 * 0.9; if (o3 === 1 && !p.o2Mode) this.osc(v, 2, 2, n3, C, m, fm, fmA, null); else if (o3 <= 3) { const d = clamp(mtof(n3) / sr, 1e-6, 0.45), w = o3 === 3 ? 2 : 1, pw = 0.5 - m[X.o2Pw] / 127 * 0.49; for (let j = 0; j < N; j++) C[j] = v.o[2].next(d, w, pw); } else { const d = mtof(n3) / sr, w = wave64(o3 - 4)[level(d)]; let q = v.tp[4]; for (let j = 0; j < N; j++) { q += d; C[j] = read(w, q); } v.tp[4] = q % 1; } } else C.fill(0);
    // into the filters
    const sub = p.o1Mode === 1 || p.o2Mode === 1 ? 0 : (m[X.subVol] / 127) ** 1.4, sd = Math.min(0.45, mtof(n1 - 12) / sr), sw = p.subShape ? 0 : 2, nz = (m[X.noise] / 127) ** 1.8 * 0.9, nc = m[X.color] / 64, nk = nc < 0 ? (1 + nc) ** 2 * 0.9 + 0.01 : 1, rg = (ring / 127) ** 1.4 * 1.3, ov = m[X.oscVol], og = (ov <= 0 ? ((ov + 64) / 64) ** 1.6 : 1) * 0.34 * Math.max(0, 1 + m[X.l1Gain] / 64 * l1), drive = Math.max(0, ov) / 63;
    const key1 = v.pitch - p.keyBase, link = p.link, c1 = m[X.f1Cut], envA = (n) => { const e = m[X[`f${n}Env`]]; return clamp(e + m[X['vEnv' + n]] * 2 * vel, 0, 127) * (p[`f${n}Pol`] ? 1 : -1); }, res = (n) => clamp(m[X[`f${n}Res`]] + m[X['vRes' + n]] * 2 * vel + m[X.l1Res] * 2 * l1, 0, 127) / 127;
    const h1 = clamp(cutHz(c1 + envA(1) * fe + m[X.f1Key] / 32 * key1 + m[X.l2Cut1] * 2 * l2), 10, sr * 0.46), h2 = clamp(cutHz((link ? c1 + (m[X.f2Cut] - 64) : m[X.f2Cut]) + (link ? envA(1) : envA(2)) * fe + m[link ? X.f1Key : X.f2Key] / 32 * key1 + m[X.l2Cut2] * 2 * l2), 10, sr * 0.46);
    const G1 = Math.tan(Math.PI * h1 / sr), G2 = Math.tan(Math.PI * h2 / sr); if (v.fresh) { v.g1 = G1; v.g2 = G2; } const s1 = (G1 - v.g1) / N, s2 = (G2 - v.g2) / N; let gg1 = v.g1, gg2 = v.g2; const q1 = res(1), q2 = res(2), r1 = 2 * (1 - q1) ** 1.5 + 0.03, r2 = 2 * (1 - q2) ** 1.5 + 0.03, md1 = p.f1Mode, md2 = p.f2Mode, six = p.routing === 1, par = p.routing >= 2, st = p.satType, follow = (x) => clamp(drive + (v.n - 60) / 127 * -1, 0, 1), fb = m[X.fBal] / 63.5, ma = Math.max(0, -fb), mb = Math.max(0, fb), comp = 1 / (1 + q1 * 0.6);
    const map = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 10, 10, 11, 11][st], dr = st === 10 || st === 12 || st === 14 ? follow() : drive;
    const pch = m[X.punch] / 127, vv = m[X.vVol] / 64, amp = clamp(1 + vel * vv, 0, 1.6) * (v.count > 1 ? 1 / Math.sqrt(0.5 + 0.5 * v.count) : 1), pan = clamp((m[X.pan] + m[X.vPan] * vel + m[X.l2Pan] * l2) / 64 + v.k * m[X.panSpread] / 127, -1, 1), PL = Math.sqrt(0.5 * (1 - pan)), PR = Math.sqrt(0.5 * (1 + pan)), wide = split ? m[X.panSpread] / 127 : 0; if (v.fresh) { v.pl = PL; v.pr = PR; v.fresh = false; }
    for (let j = 0; j < N; j++) {
      const s = sub ? v.sub.next(sd, sw, 0.5) * sub : 0; let nn = 0; if (nz) { nn = rnd(); v.nl += (nn - v.nl) * nk; nn = (nc < 0 ? v.nl * (1 - nc) : nc > 0 ? nn - v.nl * nc * 0 - (v.nh = (v.nh || 0) + (nn - (v.nh || 0)) * 0.3) * nc : nn) * nz; }
      const a = A[j] * g1, c = B[j] * g2 + C[j] * g3; let x = (a + s + c) * og + nn * 0.34 + (rg ? A[j] * B[j] * rg * 0.34 : 0), x1, x2; gg1 += s1; gg2 += s2;
      if (split) x = (a + s) * og;
      if (md1 > 3) x1 = v.lad.next(x * (1.5 + 3 * drive), gg1, q1 * 4.25, md1 - 3) * (1 + 0.4 * drive) * 0.8 / (1 + 0.6 * drive);
      else { v.f1.next(x, gg1, r1); x1 = md1 === 0 ? v.f1.lp : md1 === 1 ? v.f1.hp : md1 === 2 ? v.f1.bp * (r1 + 0.35) : v.f1.lp + v.f1.hp; x1 *= comp; if (six) { v.f1b.next(x1, gg1, 1.2); x1 = md1 === 0 ? v.f1b.lp : md1 === 1 ? v.f1b.hp : md1 === 2 ? v.f1b.bp * 1.2 : v.f1b.lp + v.f1b.hp; } if (st) x1 = bend(map, x1 * 1.8, dr, v.st[0]) * 0.55; }
      const inp = split ? (c * og + nn * 0.34) : par ? x : x1 + (x - x1) * mb; v.f2.next(inp, gg2, r2); x2 = md2 === 0 ? v.f2.lp : md2 === 1 ? v.f2.hp : md2 === 2 ? v.f2.bp * (r2 + 0.35) : v.f2.lp + v.f2.hp; x2 /= 1 + q2 * 0.6;
      let e = v.ae.next(); if (pch && v.t < 0.06) e *= 1 + pch * 1.6 * Math.exp(-(v.t + j / sr) * 90); v.amp += (e * amp - v.amp) * (pch ? 0.4 : 0.2); v.pl += (PL - v.pl) * 0.01; v.pr += (PR - v.pr) * 0.01;
      if (split || par) { const u1 = x1 * Math.min(1, 1 - fb), u2 = x2 * Math.min(1, 1 + fb), y = split ? 1 : 0.6; if (wide) { L[j] += (u1 + u2 * (1 - wide)) * v.amp * v.pl * y; R[j] += (u2 + u1 * (1 - wide)) * v.amp * v.pr * y; } else { const z = (u1 + u2) * v.amp * y; L[j] += z * v.pl; R[j] += z * v.pr; } } else { const y = (x2 + (x1 - x2) * ma) * v.amp; L[j] += y * v.pl; R[j] += y * v.pr; }
    }
    v.g1 = G1; v.g2 = G2;
  }

  // ---------------------------------------------------------------- the whole instrument
  render(L, R) {
    const p = this.p, sr = this.sr, bpm = p.tempo;
    if (p.arp) this.ap.run({ mode: Math.round(p.arp) - 1, octaves: Math.round(p.arpOct), steps: this.beat.steps, length: this.beat.length, res: RES[p.arpRes][1], len: 2 ** (p.arpLen / 28), swing: p.arpSwing / 100 }, bpm);
    for (let j = 0; j < 3; j++) { const q = 'l' + (j + 1), c = CLOCKS[p[q + 'Clock']][1], l = this.xl[j]; l.p += (c ? bpm / 60 / c : rate(this.g[X[q + 'Rate']])) * N / sr; if (l.p >= 1) { l.p -= Math.floor(l.p); l.a = l.b; l.b = rnd(); } }
    let live = false; for (const v of this.v) if (v.ae.stage) { this.voice(v, L, R); live = true; } if (!live) this.g.set(this.b);
    const g = this.g, G = (k) => g[X[k]], pong = p.dlMode; for (const [c, x] of [[0, L], [1, R]]) for (let j = 0; j < N; j++) { const y = x[j] - this.dx[c] + 0.9985 * this.dc[c]; this.dx[c] = x[j]; this.dc[c] = y; x[j] = y * 1.5; }
    if (p.dist) { const d = clamp(G('distInt') / 127, 0, 1), up = p.dist < 6 ? 1 / (1 + 1.1 * d) : 0.9; for (const [c, x] of [[0, L], [1, R]]) for (let j = 0; j < N; j++) x[j] = bend(p.dist, x[j] * 1.4, d, this.ds[c]) * up; }
    if (G('chMix') >= 1) this.ch.run(L, R, { rate: rate(G('chRate')) * 0.5, depth: (G('chDepth') / 127) ** 1.3, ms: 0.6 + (G('chDelay') / 127) ** 1.6 * 34, feed: G('chFeed') / 68, wet: Math.min(1, G('chMix') / 64) * (G('chMix') > 64 ? 1 : 0.9), spread: 0.25 });
    if (G('phMix') >= 1) this.phz.run(L, R, { rate: rate(G('phRate')) * 0.5, depth: G('phDepth') / 127, stages: Math.round(p.phStages) * 2, freq: 90 * 2 ** (G('phFreq') / 18), feed: G('phFeed') / 72, wet: Math.min(0.9, G('phMix') / 128), spread: G('phSpread') / 254 });
    const eqs = [['low', G('loF'), G('loG'), 0.7], ['peak', G('midF'), G('midG'), G('midQ')], ['high', G('hiF'), G('hiG'), 0.7], ['peak', 40 * 2 ** (G('boostF') / 26), G('boost') / 127 * 12, 0.6]]; for (const [c, x] of [[0, L], [1, R]]) eqs.forEach(([t, f, d, q], i) => { if (Math.abs(d) > 0.05) this.eq[c][i].set(t, Math.round(f), sr, Math.round(d * 10) / 10, Math.round(q * 100) / 100).run(x); }); if (G('boost') >= 1) { const y = 1 - 0.3 * G('boost') / 127; for (let j = 0; j < N; j++) { L[j] *= y; R[j] *= y; } }
    if (pong) this.echo(L, R, G); if (p.rvMode) this.room(L, R, G);
    const vol = (G('volume') / 127) ** 1.6 * 0.9 * this.expr * (p.trim ?? 1); for (let j = 0; j < N; j++) { L[j] = sat(L[j] * vol * 0.8) * 1.25; R[j] = sat(R[j] * vol * 0.8) * 1.25; }
  }
  echo(L, R, G) {
    const p = this.p, sr = this.sr, z = this.dz, [a, b] = this.dl, name = DELAYS[p.dlMode], beat = 60 / p.tempo; let tl, tr; const clock = CLOCKS[p.dlClock][1], t = clock ? clock * beat : G('dlTime') / 1000; tl = tr = t; const r = name.match(/(\d)([:+])(\d)/); if (r && r[2] === ':') tr = t * r[3] / r[1]; if (r && r[2] === '+') { tl = beat / 4 * r[1]; tr = beat / 4 * r[3]; if (r[1] === r[3]) tr = tl; }
    tl = clamp(tl, 0.002, 1.05) * sr; tr = clamp(tr, 0.002, 1.05) * sr; if (!z.t) { z.t = tl; z.r = tr; } z.p += rate(G('dlRate')) * 0.4 * N / sr; const mod = this.wave(p.dlShape, z.p % 1, 0, { a: Math.sin(Math.floor(z.p) * 78.2), b: Math.sin(Math.floor(z.p + 1) * 78.2) }) * (G('dlDepth') / 127) ** 2 * 0.012 * sr, w = G('dlSend') / 127, fd = G('dlFeed') / 127 * 0.98, co = G('dlColor') / 64, lp = co < 0 ? (1 + co) ** 2 * 0.85 + 0.04 : 0.9, hp = co > 0 ? co * 0.35 : 0.004, wet = Math.min(1, w * 2), dry = Math.min(1, 2 - 2 * w);
    for (let j = 0; j < N; j++) { z.t += (tl - z.t) * 0.0005; z.r += (tr - z.r) * 0.0005; const x = a.at(Math.max(1, z.t + mod)), y = b.at(Math.max(1, z.r - mod)); z.a += (x - z.a) * lp; z.b += (y - z.b) * lp; z.c += (z.a - z.c) * hp; z.d += (z.b - z.d) * hp; const u1 = z.a - z.c, u2 = z.b - z.d; a.push(sat(L[j] + u1 * fd)); b.push(sat(R[j] + u2 * fd)); L[j] = L[j] * dry + u1 * wet; R[j] = R[j] * dry + u2 * wet; }
  }
  room(L, R, G) {
    const p = this.p, inp = this.rin, f = this.rf, w = G('rvSend') / 127, dry = Math.min(1, 2 - 2 * w), type = p.rvType, clock = CLOCKS[p.rvClock][1], pre = clamp(clock ? clock * 60 / p.tempo : G('rvPre') / 1000, 0.001, 0.68), back = p.rvMode > 1 ? G('rvFeed') / 127 * 0.8 : 0; for (let j = 0; j < N; j++) { this.pre.push((L[j] + R[j]) * 0.5 + f[j] * back); inp[j] = p.rvMode === 3 ? (L[j] + R[j]) * 0.5 + this.pre.at(pre * this.sr) * 0.5 : this.pre.at(pre * this.sr); L[j] *= dry; R[j] *= dry; }
    const a = this.wl ||= new Float32Array(N), b = this.wr2 ||= new Float32Array(N); a.fill(0); b.fill(0); this.rv.run(inp, a, b, { size: [0.35, 0.6, 1, 1.5][type], time: [0.25, 0.35, 0.6, 0.8][type] * 2 ** (G('rvTime') / 127 * 5), damp: 14000 * 2 ** (-G('rvDamp') / 32) * (G('rvColor') < 0 ? 2 ** (G('rvColor') / 24) : 1), low: G('rvColor') > 0 ? 100 * 2 ** (G('rvColor') / 16) : 100, pre: 0.001, gain: 1.5 });
    const wet = Math.min(1, w * 2) * 0.9; for (let j = 0; j < N; j++) { f[j] = (a[j] + b[j]) * 0.5; L[j] += a[j] * wet; R[j] += b[j] * wet; }
  }
  status() { return { step: this.ap.step, lamps: this.xl.map((l) => l.p < 0.5), voices: this.v.filter((v) => v.ae.stage).length, playing: this.p.arp ? this.ap.on.map((x) => x.n) : null }; }
}
