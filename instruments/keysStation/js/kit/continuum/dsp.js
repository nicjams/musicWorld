// The Continuum's sound: a small patchable matrix for every finger, steered by where the finger is (x, y),
// how hard it presses (z) and how fast those change; then a body, an echo or a room for all of them.
import { clamp, Comp, Echo, Engine, mtof, N, reach, Reverb, sat, sine, TAU } from '../../dsp/common.js';
import { COLS, curve, FORMS, PIN_VALUES, RATIOS, ROWS, SCALES, snap, SPECTRA } from './data.js';

const MODES = 32, LINE = 4096, HELD = 16, POOL = 20;       // modes a bank can have, waveguide length, voices, voices with those fading out
const NR = ROWS.length, NC = COLS.length, DIR = NR - 1, col = Object.fromEntries(COLS.map(([k], i) => [k, i])), FIRST_NUMBER = FORMS.length + 5;
const MODULE = COLS.map(([k]) => (/^(out|dry|pan)$/.test(k) ? DIR : k[0] === 'x' ? -1 : { o: 1 + +k[1], f: 4 + +k[1], a: 7, b: 8, w: 9 }[k[0]]));   // which row's module a column belongs to
const AUDIO = COLS.map(([k]) => /^(o\dp|o\df|f\di|[abw]i|out|dry)$/.test(k));
const SETS = Object.values(RATIOS);
const SPECS = Object.values(SPECTRA).map((p) => p.map((f) => { const a = Float64Array.from({ length: MODES }, (_, i) => f(i + 1) * (i + 1) ** 0.7), top = Math.max(...a); return a.map((x) => x / top); }));   // lifted toward the highs, because the saw that drives a bank already falls
// five vowels from dark to bright, u o a e i: formant frequencies, strengths, widths
const VOWEL = [[325, 700, 2700, 3800, 4950], [400, 800, 2600, 3800, 4950], [800, 1150, 2900, 3900, 4950], [400, 1700, 2600, 3500, 4950], [290, 2050, 2800, 3650, 4950]], VAMP = [[1, 0.5, 0.1, 0.06, 0.03], [1, 0.6, 0.12, 0.08, 0.03], [1, 0.8, 0.25, 0.18, 0.06], [1, 0.7, 0.5, 0.3, 0.1], [1, 0.6, 0.5, 0.35, 0.1]], VWIDE = [60, 80, 110, 130, 160];
const bent = (k, v) => { const a = Math.abs(v); switch (k) { case 1: return v * a; case 2: return v * a * a; case 3: return Math.sqrt(a); case 4: return a * a * (3 - 2 * a); case 5: return Math.sin(Math.PI * Math.min(1, a)); default: return v; } };

/** One finger (or one key): its movement, its matrix and all its oscillators, filters and banks. */
class Voice {
  // named here so the object keeps a fixed layout: added later in one go, they would make every access slow
  id; key; off = 0; lvl = 1; twin; down; held; kept; age = 0; gone = 0; peak = 0; fade = 1; dying = 0; x = 0; lx = 0; tx = 0; avg = 0; note = null; fix = null; round = 0; porta = 0; portaStep = 0; jump = null; hz = 0; pitch = 0; y = 0; ly = 0; ty = 0; z = 0; lz = 0; tz = 0; ramp = 1; since = 0;
  low = 0; high = 0; quiet = 0; wait = 0; ready; vel = 0; strike = 0; slide = 0; push = 0; imp = 0; impAt = 0; wob = 0; wobTo = 0; noise = 0; wl = 0; wi = 0; lp = 0; dc = 0; seed = 1; surf = 0; base = 0; pL = 0; pR = 0;
  constructor(E) {
    this.E = E; this.live = false; this.out = Array.from({ length: NR }, () => new Float32Array(N)); this.in = COLS.map((_, i) => (AUDIO[i] ? new Float32Array(N) : null)); this.ctl = new Float64Array(NC); this.fed = new Uint8Array(NC); this.gain = new Float64Array(NR * NC); this.val = Float64Array.from(PIN_VALUES); this.mod = new Float64Array(17).fill(1);
    this.osc = [0, 1, 2].map(() => ({ p: 0, q: new Float64Array(5), dt: 0, a: 0, R: 0, last: 0 })); this.filt = [0, 1].map(() => ({ a: 0, b: 0, c: 0, d: 0, g: 0, p: 0 }));
    this.bank = [0, 1].map(() => ({ re: new Float64Array(MODES), im: new Float64Array(MODES), amp: new Float64Array(MODES), goal: new Float64Array(MODES), r: new Float64Array(MODES), c: new Float64Array(MODES), s: new Float64Array(MODES), key: 0, hz: 0, tuned: 0, kind: -1 }));
    this.line = [new Float32Array(LINE), new Float32Array(LINE)]; this.sg = [0, 1].map(() => ({ p: 0, a: 0, b: 0, done: false }));
  }
  /** from: where the finger first touches, already on the instrument's own scale of pitches. */
  start(id, from, y, z, key, off, lvl) {
    Object.assign(this, {
      live: true, id, key, off, lvl, twin: false, down: true, held: false, kept: false, age: 0, gone: 0, peak: 0, fade: 1, dying: 0, x: from, lx: from, tx: from, avg: from, note: null, fix: null, round: 0, porta: 0, portaStep: 0, jump: null, hz: 0, pitch: from, y, ly: y, ty: y, z: 0, lz: 0, tz: z, ramp: 1, since: 0,
      low: 0, high: 0, quiet: 0, wait: Math.round(0.004 * this.E.sr / N), ready: key, vel: key ? z : 0, strike: 0, slide: 0, push: 0, imp: 0, impAt: 1e9, wob: 0, wobTo: 0, noise: 0, wl: 0, wi: 0, lp: 0, dc: 0,
    });
    this.seed = (Math.random() * 2 ** 31) | 0; for (const o of this.osc) { o.p = o.last = o.dt = o.a = o.R = 0; for (let i = 0; i < 5; i++) o.q[i] = Math.random(); } for (const f of this.filt) f.a = f.b = f.c = f.d = f.g = f.p = 0; for (const b of this.bank) { b.kind = -1; b.key = b.hz = 0; }
    this.line[0].fill(0); this.line[1].fill(0); for (const s of this.sg) { s.p = this.E.p[s === this.sg[0] ? 's1' : 's2'].mode ? 0 : Math.random(); s.a = this.rnd(); s.b = this.rnd(); s.done = false; } if (key) this.hit(z); return this;
  }
  rnd() { return (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0) / 2147483648; }
  /** A new position. Events come every few milliseconds at best, so the way there is spread over the usual gap between them. */
  move(x, y, z) { const gap = clamp(this.since, 4 * this.E.ms, 26 * this.E.ms); this.ramp = Math.max(1, Math.round(gap / N)); this.since = 0; this.tx = x; this.ty = y; this.tz = z; }
  hit(v) { this.strike = this.vel = clamp(v, 0, 1); this.imp = this.strike; this.impAt = 0; for (const [i, s] of this.sg.entries()) if (this.E.p[i ? 's2' : 's1'].mode === 3) { s.p = 0; s.done = false; } }
  /** The finger of this voice is now another one at x (mono): slide there from the pitch that sounds, in sec seconds. */
  jumpTo(x, y, z, sec) { this.jump = this.x + this.round + this.porta; this.portaStep = N / (sec * this.E.sr); this.x = this.lx = this.tx = this.avg = x; this.ty = y; this.tz = z; this.fix = this.note = null; this.ramp = Math.round(0.006 * this.E.sr / N); this.down = true; }

  /** Where the finger is now: smoothed, rounded, with the speeds and the shape generators. */
  steer() {
    const E = this.E, p = E.p, ms = E.ms; this.age += N; this.since += N; const k = 1 / this.ramp, x0 = this.x, z0 = this.z, near = E.near; if (this.ramp > 1) this.ramp--;
    this.lx += (this.tx - this.lx) * k; this.ly += (this.ty - this.ly) * k; this.x += (this.lx - this.x) * near; this.y += (this.ly - this.y) * near; let goal;
    if (this.key) {                                        // a key: swell, settle a little, and never be quite still
      if (this.age % 4096 < N) this.wobTo = this.rnd(); this.wob += (this.wobTo - this.wob) * 0.004; const t = this.age / E.sr; goal = this.down || this.held ? this.vel * (0.84 + 0.16 * Math.exp(-3 * t)) * (1 + 0.035 * this.wob) : 0; goal += (goal > 0 ? E.press : 0) * (1 - goal) * 0.9; this.y = clamp(p.keyY + (1 - p.keyY) * E.mod + 0.02 * this.wob, 0, 1);
      this.z += (goal - this.z) * reach(this.down || this.held ? p.keyA * (1.35 - this.vel) : p.release, E.sr, N);
    } else if (this.down) { this.lz += (this.tz - this.lz) * k; this.z += (this.lz - this.z) * near; this.high = Math.max(this.z, this.high * 0.985); } else this.z += ((this.held ? this.high : 0) - this.z) * reach(this.held ? 0.02 : p.release, E.sr, N);
    // a quick press is a strike: how far the pressure rose within a few milliseconds
    if (!this.key && this.down) { this.low += (this.z - this.low) * 0.035; if (!this.ready) { if (this.wait-- <= 0) { this.ready = true; this.hit(Math.min(1, Math.max(this.tz, this.z))); this.low = this.z; this.quiet = 90 * ms; } } else if ((this.quiet -= N) < 0 && this.z - this.low > 0.14) { this.hit(Math.min(1, (this.z - this.low) * 2.2)); this.quiet = 90 * ms; this.low = this.z; } }
    const s = E.slow; this.slide += (Math.min(1, Math.abs(this.x - x0) * E.sr / N / 40) - this.slide) * s; this.push += (Math.min(1, Math.max(0, this.z - z0) * E.sr / N / 6) - this.push) * s; this.strike *= E.fall;
    // rounding: the slow average of the finger's path is drawn to the scale, so a vibrato around it stays whole
    const amt = clamp(E.rounding * (p.roundMode === 2 ? this.y : 1), 0, 1); this.avg += (this.x - this.avg) * E.avg; let want = 0;
    if (amt > 0 || this.key) { const a = p.roundMode === 0 || this.key ? (this.fix ??= this.x) : this.avg, q = snap(a, p.table, p.center); if (this.note === null || Math.abs(a - q) + 0.1 < Math.abs(a - this.note)) this.note = q; want = (this.note - a) * (this.key ? (E.twelve ? 1 : amt) : amt); }
    if (this.age <= N || this.jump !== null) this.round = want; else this.round += (want - this.round) * (p.roundMode === 0 ? near : E.pull); if (this.jump !== null) { this.porta = this.jump - this.x - this.round; this.portaStep *= Math.abs(this.porta); this.jump = null; }
    this.porta = Math.abs(this.porta) <= this.portaStep ? 0 : this.porta - Math.sign(this.porta) * this.portaStep; this.pitch = clamp(this.x + this.round + this.porta + this.off + E.bend * p.bendR + p.fine / 100, 0, 136);
    this.hz = mtof(this.pitch);
    const m = this.mod, z = clamp(this.z, 0, 1), y = this.y; m[1] = E.mac[0]; m[2] = E.mac[1]; m[3] = E.mac[2]; m[4] = E.mac[3]; m[5] = E.mac[4]; m[6] = E.mac[5]; m[7] = this.shape(0, p.s1); m[8] = this.shape(1, p.s2); m[9] = this.down || this.held ? 1 : 0; m[10] = z; m[11] = z * z; m[12] = y; m[13] = 1 - y; m[14] = this.strike; m[15] = this.slide; m[16] = this.push;
    const v = this.val, X = (this.pitch - 60) / 12; for (const i of E.forms) { const f = p.F[FORMS[i]]; v[i + 1] = SCALES[f.mul] * m[f.m2] * (f.w * m[f.m1] + f.x * X + (f.y ? f.y * bent(f.yc, y) : 0) + (f.z ? f.z * bent(f.zc, z) : 0)); }
    const g = FORMS.length; v[g + 1] = m[9]; v[g + 2] = X; v[g + 3] = y; v[g + 4] = z * z;
  }
  shape(i, s) {
    if (!this.E.shapes[i]) return 0; const g = this.sg[i]; if (g.done) return s.shape === 2 || s.shape === 4 ? 1 : 0; g.p += s.rate * N / this.E.sr; if (g.p >= 1) { if (s.mode > 1) { g.done = true; g.p = 1; } else g.p %= 1; g.a = g.b; g.b = this.rnd(); }
    const p = g.p, f = s.fade > 0 ? Math.min(1, this.age / (s.fade * this.E.sr)) : 1; let v; switch (s.shape) { case 0: v = sine(p); break; case 1: v = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4; break; case 2: v = p; break; case 3: v = 1 - p; break; case 4: v = p < 0.5 ? 1 : 0; break; case 5: v = g.a; break; case 6: v = g.a + (g.b - g.a) * p * p * (3 - 2 * p); break; default: v = 0.5 - 0.5 * Math.cos(TAU * p); } return v * f;
  }

  /** Adds up what arrives at one module's columns. */
  gather(edges) {
    const C = this.ctl;
    for (const e of edges.cols) { C[e] = 0; const d = this.in[e]; if (d && (this.fed[e] || edges.fed[e])) { for (let i = 0; i < N; i++) d[i] = 0; this.fed[e] = edges.fed[e]; } }
    for (const e of edges.list) {
      const v = this.val[e.pin];
      if (!e.audio) { if (e.row === DIR) C[e.col] += v; else { const s = this.out[e.row]; let q = 0; for (let i = 0; i < N; i++) q += s[i]; C[e.col] += v * q / N; } continue; }
      const d = this.in[e.col], g0 = this.age <= N ? (e.pin >= FIRST_NUMBER ? v : 0) : this.gain[e.at], dg = (v - g0) / N; let g = g0; this.gain[e.at] = v;
      if (e.row === DIR) for (let i = 0; i < N; i++) d[i] += (g += dg); else { const s = this.out[e.row]; if (e.back) for (let i = 0; i < N; i++) d[i] += clamp(s[i], -2, 2) * (g += dg); else for (let i = 0; i < N; i++) d[i] += s[i] * (g += dg); }
    }
  }
  run(r) {
    const p = this.E.p, o = this.out[r];
    if (r === 0) { const w = this.E.impW; if (this.impAt >= w) { o.fill(0); return; } for (let i = 0; i < N; i++) { const t = this.impAt++; o[i] = t < w ? this.imp * (0.5 - 0.5 * Math.cos(TAU * (t + 0.5) / w)) * 2 : 0; } }
    else if (r === 1) { const c = this.E.noiseC; let z = this.noise; for (let i = 0; i < N; i++) o[i] = z += (this.rnd() - z) * c; this.noise = z; }
    else if (r < 5) this.oscillate(this.osc[r - 2], r - 1, p['o' + (r - 1)], o); else if (r < 7) this.filter(this.filt[r - 5], r - 4, p['f' + (r - 4)], o); else if (r < 9) this.modes(this.bank[r - 7], r - 7, r === 7 ? p.a : p.b, o); else this.guide(p.w, o);
  }
  oscillate(q, n, o, out) {
    const sr = this.E.sr, base = 3 * (n - 1), C = this.ctl, pm = this.in[base], fm = this.in[base + 1], self = this.E.self[n - 1] ? this.val[this.E.self[n - 1]] : 0;
    const hz = (o.track ? this.hz : 261.6256) * o.ratio * 2 ** (o.fine / 1200 + C[base + 1]), dt1 = Math.min(0.45, hz / sr); let dt = q.dt || dt1; const ddt = (dt1 - dt) / N; let p = q.p, last = q.last; const S = clamp(o.shape + C[base + 2], 0, 1), deep = 1 + 5 * Math.abs(self) + this.E.deep[n - 1];
    if (o.type === 3) {                                    // five saws, each jump rounded over two samples
      const w = S * S * 0.035, Q = q.q; out.fill(0); for (let k = 0; k < 5; k++) { let a = Q[k]; const r = 1 + w * [0, -0.83, 0.71, -0.37, 0.29][k]; let d = dt * r; const dd = ddt * r; for (let i = 0; i < N; i++) { d += dd; a += d * (1 + fm[i]); a -= Math.floor(a); let t = a + pm[i]; t -= Math.floor(t); let y = 2 * t - 1; if (t < d) { t = t / d - 1; y += t * t; } else if (t > 1 - d) { t = (t - 1) / d + 1; y -= t * t; } out[i] -= y * 0.42; } Q[k] = a; } q.dt = dt1; return;
    }
    if (o.type === 4) {                                    // a burst of a higher sine in every period: a ringing formant
      let R = q.R || 1 + S * 15; const R1 = Math.min(1 + S * 15, Math.max(1, 0.3 / dt1)), dR = (R1 - R) / N; for (let i = 0; i < N; i++) { dt += ddt; R += dR; p += dt * (1 + fm[i]); p -= Math.floor(p); let t = p + pm[i] + self * last; t -= Math.floor(t); out[i] = last = sine(t * R) * (0.5 - 0.5 * sine(t + 0.25)) * 1.6; } q.R = R1; q.p = p; q.dt = dt1; q.last = last; return;
    }
    // sums of overtones in closed form: a is how much weaker each one is than the last, held back near the top so none folds over
    const top = 10 ** (-2.1 * hz * deep / (0.5 * sr)), a1 = clamp(o.type ? 1 - (1 - S) ** 2.2 : S * 0.94, 0.0005, Math.min(0.9995, top)), a0 = q.a || a1, da = (a1 - a0) / N; let a = a0;
    for (let i = 0; i < N; i++) {
      dt += ddt; a += da; p += dt * (1 + fm[i]); p -= Math.floor(p); const t = p + pm[i] + self * last, s = sine(t); let y;
      if (o.type === 0) y = s / (1 - 2 * a * sine(t + 0.25) + a * a) * Math.sqrt(1 - a * a); else if (o.type === 1) y = Math.atan(a * s / (1 - a * sine(t + 0.25))) / a * (1 - 0.28 * a * a); else y = Math.atan(2 * a * s / (1 - a * a)) / (2 * a) * (1 - 0.12 * a * a); out[i] = last = y;
    } q.a = a1; q.p = p; q.dt = dt1; q.last = last;
  }
  filter(q, n, f, out) {
    const sr = this.E.sr, base = 9 + 3 * (n - 1), C = this.ctl, x = this.in[base], hz = clamp(f.freq * 2 ** (f.track * (this.pitch - 60) / 12 + C[base + 1]), 16, 0.42 * sr), res = clamp(f.res + C[base + 2], 0, 1);
    if (f.type === 5) { const d = hz / sr; for (let i = 0; i < N; i++) { q.p += d; q.p -= Math.floor(q.p); out[i] = x[i] * sine(q.p) * (1 + 0.4 * res); } return; }
    const g1 = Math.tan(Math.PI * hz / sr), g0 = q.g || g1, dg = (g1 - g0) / N, r = 1.9 - 1.86 * Math.sqrt(res), two = f.type === 1, cut = 1 / (1 + 1.2 * res); let g = g0, { a, b, c, d } = q; q.g = g1;
    for (let i = 0; i < N; i++) {
      g += dg; const h = 1 / (1 + g * (g + r)), v = x[i] * cut, hp = (v - (r + g) * a - b) * h, bp = g * hp + a, lp = g * bp + b; a = g * hp + bp; b = g * bp + lp;
      if (two) { const R = 1.5, H = 1 / (1 + g * (g + R)), hp2 = (lp - (R + g) * c - d) * H, bp2 = g * hp2 + c, lp2 = g * bp2 + d; c = g * hp2 + bp2; d = g * bp2 + lp2; out[i] = lp2; } else out[i] = f.type === 0 ? lp : f.type === 2 ? hp : f.type === 3 ? bp * r * 1.3 : lp + hp;
    } q.a = a; q.b = b; q.c = c; q.d = d;
  }
  /** A bank of up to 32 ringing modes (or sines): each is a small rotation, so its pitch can glide without a click. */
  modes(q, i, b, out) {
    const sr = this.E.sr, base = 15 + 4 * i, C = this.ctl, x = this.in[base], mouth = b.type === 1, sines = b.type === 3, n = mouth ? 5 : Math.round(b.n), cen = clamp(b.centre + C[base + 3], 0, 1), ring = b.ring * 2 ** clamp(C[base + 2], -8, 4), hz = (mouth ? 1000 : this.hz) * b.ratio * 2 ** C[base + 1], kind = b.type * 100 + n, fresh = q.kind !== kind; out.fill(0);
    if (fresh) { q.kind = kind; for (let m = 0; m < MODES; m++) { const a = sines ? this.rnd() * Math.PI : 0; q.re[m] = sines ? Math.cos(a) : 0; q.im[m] = Math.sin(a); } }
    const key = cen * 7 + ring * 131 + this.E.stamp * 1013; if (key !== q.key || Math.abs(hz - q.hz) > 1e-7 * hz) {
      const tones = fresh || ((q.key !== key || Math.abs(hz - q.tuned) > 0.01 * hz) && this.age / N % 4 < 1); q.hz = hz; if (tones) { q.key = key; q.tuned = hz; }   // strengths need not follow every block
      if (mouth) { const at = cen * 4, j = Math.min(3, at | 0), k = at - j; for (let m = 0; m < 5; m++) { const f = Math.min(0.45 * sr, (VOWEL[j][m] * (1 - k) + VOWEL[j + 1][m] * k) * hz / 1000), w = TAU * f / sr, r = Math.exp(-Math.PI * VWIDE[m] * (0.5 / Math.max(0.05, ring)) / sr); q.c[m] = r * Math.cos(w); q.s[m] = r * Math.sin(w); q.goal[m] = (VAMP[j][m] * (1 - k) + VAMP[j + 1][m] * k) * (1 - r) * 3; } }
      else {
        const set = SETS[b.set], A = SPECS[b.spec], mid = cen * (n - 1);
        for (let m = 0; m < n; m++) {
          const ratio = set ? (set[m % set.length] * (1 + 0.37 * Math.floor(m / set.length)) - 1) * b.spread + 1 : (1 + m * b.spread) * Math.sqrt(1 + b.stretch * m * (m + 2)), f = hz * ratio, w = TAU * Math.min(0.49, f / sr);
          if (tones) { q.r[m] = sines ? 1 : Math.exp(-6.9 / (sr * ring / (1 + b.damp * m * (m > 0 ? 0.6 : 1)))); const near = clamp((0.46 * sr - f) / (0.06 * sr), 0, 1), odd = m & 1 ? 1 - Math.max(0, b.even) : 1 + Math.min(0, b.even); q.goal[m] = near * odd * (b.type === 2 ? (A[0][m] ** (1 - cen)) * (A[1][m] ** cen) * 10 ** (-b.slope * 0.05 * m) : 10 ** (-b.slope * 0.9 * Math.abs(Math.log2((m + 1) / (mid + 1))))) * (sines ? 0.5 : Math.sqrt(1 - q.r[m]) * 2.2); }
          q.c[m] = q.r[m] * Math.cos(w); q.s[m] = q.r[m] * Math.sin(w);
        }
      }
    }
    if (fresh) { for (let m = 0; m < n; m++) q.amp[m] = sines ? 0 : q.goal[m]; }
    let lev = 0, d1 = 0; if (sines) { for (let j = 0; j < N; j++) lev += x[j]; lev = clamp(lev / N, -4, 4); d1 = clamp(b.ring > 0 ? 0.5 + C[base + 2] * 0.5 : 0, 0, 1); }
    for (let m = 0; m < n; m++) {
      let u = q.re[m], v = q.im[m], g = q.amp[m]; const c = q.c[m], s = q.s[m], goal = sines ? q.goal[m] * lev * (1 - d1 * (0.5 + 0.5 * sine(this.age / sr * (0.11 + 0.053 * ((m * 7) % 11)) + m * 0.618))) : q.goal[m], dg = (goal - g) / N;
      if (sines) { const k = 1.5 - 0.5 * (u * u + v * v); u *= k; v *= k; for (let j = 0; j < N; j++) { const t = u * c - v * s; v = u * s + v * c; u = t; out[j] += v * (g += dg); } }
      else for (let j = 0; j < N; j++) { const t = u * c - v * s + x[j]; v = u * s + v * c; u = t; out[j] += v * (g += dg); }
      q.re[m] = Math.abs(u) < 1e-18 ? 0 : u; q.im[m] = v; q.amp[m] = goal;
    }
  }
  /** Reads a delay line between samples (third-order), so the length can glide. */
  tap(b, at, d) { const k = d | 0, f = d - k, a = b[(at - k + 1) & (LINE - 1)], x = b[(at - k) & (LINE - 1)], y = b[(at - k - 1) & (LINE - 1)], z = b[(at - k - 2) & (LINE - 1)], c = 0.5 * (y - a), e = a - 2.5 * x + 2 * y - 0.5 * z, h = 0.5 * (z - a) + 1.5 * (x - y); return ((h * f + e) * f + c) * f + x; }
  /** A string or a tube as a travelling wave: plucked, bowed or blown. The upper half of the damping stops the string, too. */
  guide(w, out) {
    const sr = this.E.sr, C = this.ctl, x = this.in[col.wi], f = clamp(this.hz * w.ratio * 2 ** C[col.wf], 14, 0.2 * sr), om = TAU * f / sr, damp = clamp(w.damp + C[col.wd], 0, 1), pos = clamp(w.pos + C[col.wp], 0, 1), type = w.type, half = type === 1 || type === 3;
    // the filters inside the loop delay the wave too: that is taken off its length, so the pitch stays true
    const k = Math.min(0.93, (type > 1 ? 0.35 + 0.5 * damp : 0.02 + 0.75 * damp * damp) * Math.exp(-om * (type > 1 ? 1.2 : 0.8))), a = Math.exp(-TAU * 0.3 / sr), late = (q) => Math.atan2(q * Math.sin(om), 1 - q * Math.cos(om)) / om, lead = type < 2 ? (Math.PI / 2 - om / 2) / om - late(a) : 0;
    const D1 = Math.min(LINE - 8, Math.max(4, sr / f * (half ? 0.5 : 1) - late(k) + lead - (type === 2 ? 2 : 1))), D0 = this.wl || D1, dD = (D1 - D0) / N, A = this.line[0], B = this.line[1], loss = 10 ** (-3 / (f * w.ring * 10 ** (-4 * Math.max(0, damp - 0.5)))); let D = D0, i = this.wi, { lp, dc } = this; this.wl = D1;
    if (type < 2) {
      const sign = half ? -Math.sqrt(loss) : loss, h = 1 - a, pick = 0.03 + 0.47 * pos; for (let j = 0; j < N; j++) { D += dD; lp = this.tap(A, i, D) * (1 - k) + lp * k; dc += (lp - dc) * h; const y = (lp - dc) * sign + x[j]; i = (i + 1) & (LINE - 1); A[i] = y; out[j] = 0.7 * (y - this.tap(A, i, Math.max(2, D * pick))); }
    } else if (type === 3) {                               // the reed closes as the breath pushes against it
      const stiff = 0.2 + 0.4 * pos; for (let j = 0; j < N; j++) { D += dD; const v = this.tap(A, i, D), b = clamp(x[j], -1.6, 1.6); lp = v * (1 - k) + lp * k; const d = -0.95 * lp - b; i = (i + 1) & (LINE - 1); A[i] = clamp(b + d * clamp(0.7 - stiff * d, -1, 1), -4, 4); out[j] = v; }
    } else {                                               // bow: friction that lets go when the string slips
      const beta = 0.127, slope = 5 - 4 * pos; for (let j = 0; j < N; j++) { D += dD; const nut = -this.tap(A, i, D * (1 - beta)), br = this.tap(B, i, Math.max(2, D * beta)); lp = br * (1 - k) + lp * k; const back = -0.985 * lp, dv = clamp(x[j], -1, 1) * 0.3 - (back + nut), t = Math.abs(dv * slope) + 0.75, q = t * t, slip = dv * Math.min(0.98, 1 / (q * q)); i = (i + 1) & (LINE - 1); A[i] = back + slip; B[i] = nut + slip; out[j] = br * 2.4; }
    }
    this.wi = i; this.lp = Math.abs(lp) < 1e-18 ? 0 : lp; this.dc = dc;
  }

  render(S, L, R) {
    const E = this.E; this.steer(); for (const r of E.order) { if (r > 1) this.gather(E.edges[r]); this.run(r); } this.gather(E.edges[DIR]);
    const a = this.in[col.out], b = this.in[col.dry], pan = clamp(this.ctl[col.pan] + (this.pitch - 62) / 47 * E.p.spread, -1, 1), l = Math.sqrt(0.5 - 0.5 * pan) * this.lvl * 1.414, r = Math.sqrt(0.5 + 0.5 * pan) * this.lvl * 1.414, l0 = this.age <= N ? l : this.pL, r0 = this.age <= N ? r : this.pR; this.pL = l; this.pR = r; let top = 0;
    const step = this.dying ? 1 / (this.dying * E.sr) : 0, SL = S[0], SR = S[1], dl = (l - l0) / N, dr = (r - r0) / N, dry = E.edges[DIR].fed[col.dry]; let f = this.fade, gl = l0, gr = r0;
    for (let i = 0; i < N; i++) {
      if (step) f = Math.max(0, f - step); gl += dl; gr += dr; let x = a[i] * f; x = x > 6 ? 6 : x < -6 ? -6 : x; SL[i] += x * gl; SR[i] += x * gr; x = x < 0 ? -x : x; if (x > top) top = x;
      if (dry) { x = clamp(b[i] * f, -6, 6); L[i] += x * gl; R[i] += x * gr; top = Math.max(top, Math.abs(x)); }
    } this.fade = f; this.peak = Math.max(top, this.peak * 0.97);
    if (this.dying) { if (f <= 0) this.live = false; } else if (!this.down && !this.held) { this.gone += N; if (this.peak < 2e-5 && this.gone > 40 * E.ms) this.live = false; else if (this.gone > E.tail) this.dying = 0.4; }
  }
}

/** The body the sound goes through before the room: two sets of fixed resonances, one for each ear. */
class Body {
  constructor(sr) { this.sr = sr; this.type = -1; this.n = 0; for (const k of ['c', 's', 'l', 'r', 're', 'im']) this[k] = new Float64Array(40); }
  set(type) {
    if (type === this.type) return; this.type = type; this.re.fill(0); this.im.fill(0); let q = 77; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, list = [];
    const known = [[], [[275, 1, 30], [450, 1, 28], [540, 1.1, 26], [700, 0.5, 40], [1000, 0.5, 80]], [[102, 1, 14], [176, 1.1, 14], [220, 1, 18], [330, 0.5, 40], [600, 0.5, 80]], [[104, 1.2, 9], [196, 1, 14], [220, 0.8, 16], [390, 0.5, 25], [520, 0.4, 40]], [], [], [[88, 1.4, 14], [141, 0.8, 18], [190, 0.6, 22]], []][type];
    for (const m of known) list.push(m); const [n, lo, hi, wide, loud, tilt] = [[0], [30, 1200, 7500, 0.11, 0.62, 0.35], [30, 700, 5000, 0.12, 0.55, 0.5], [28, 650, 5200, 0.07, 0.4, 0.6], [36, 170, 9000, 0.002, 0.42, 0.2], [32, 900, 13000, 0.0011, 0.4, 0.1], [24, 240, 2600, 0.1, 0.5, 0.9], [0]][type];
    for (let i = 0; i < n; i++) { const f = lo * (hi / lo) ** ((i + 0.8 * rnd()) / n); list.push([f, loud * (0.5 + rnd()) * (lo / f) ** tilt, Math.max(2, f * wide)]); } if (type === 7) for (let i = 0; i < 36; i++) list.push([mtof(36 + i * 2 - (i % 7 > 2 ? 1 : 0)), 0.5, 0.6]);
    this.n = Math.min(40, list.length); for (let i = 0; i < this.n; i++) { const [f, a, bw] = list[i], r = Math.exp(-Math.PI * bw / this.sr), w = TAU * f / this.sr, g = a * (bw < 8 ? (1 - r) ** 0.62 * 0.16 : (1 - r) * 2), side = (rnd() - 0.5) * 1.1; this.c[i] = r * Math.cos(w); this.s[i] = r * Math.sin(w); const sign = i & 1 ? -1 : 1; this.l[i] = sign * g * (1 - side); this.r[i] = sign * g * (1 + side); }
  }
  run(L, R, mix) {
    const x = this.x ||= new Float32Array(N), dry = 1 - 0.75 * mix; for (let i = 0; i < N; i++) { x[i] = (L[i] + R[i]) * 0.7 * mix; L[i] *= dry; R[i] *= dry; }
    for (let m = 0; m < this.n; m++) { let u = this.re[m], v = this.im[m]; const c = this.c[m], s = this.s[m], a = this.l[m], b = this.r[m]; for (let i = 0; i < N; i++) { const t = u * c - v * s + x[i]; v = u * s + v * c; u = t; L[i] += v * a; R[i] += v * b; } this.re[m] = Math.abs(u) < 1e-18 ? 0 : u; this.im[m] = v; }
  }
}

export class Continuum extends Engine {
  constructor(sr) {
    super(sr); this.ms = sr / 1000; this.voices = []; this.touches = new Map(); this.mac = new Float64Array(6); this.macTo = [0, 0, 0, 0, 0, 0]; this.slow = reach(0.03, sr, N); this.near = reach(0.0015, sr, N); this.stamp = 0; this.ped = [0, 0]; this.used = [false, false]; this.S = [new Float32Array(N), new Float32Array(N)]; this.D = [new Float32Array(N), new Float32Array(N)]; this.W = [new Float32Array(N), new Float32Array(N)]; this.M = new Float32Array(N);
    this.body = new Body(sr); this.hall = new Reverb(sr); this.echo = new Echo(sr); this.squeeze = new Comp(sr); this.z = new Float64Array(6); this.ringing = 0; this.turn = 0;
  }
  // ---------------------------------------------------------------- settings
  changed(path) {
    const p = this.p, all = path === null; this.stamp = (this.stamp + 1) % 9973; if (all || path.startsWith('m.') || path.startsWith('F.')) this.compile();
    this.macTo = [p.mac.i, p.mac.ii, p.mac.iii, p.mac.iv, p.mac.g1, p.mac.g2]; if (all) this.mac.set(this.macTo); this.fall = Math.exp(-N / (p.imp.t * this.sr)); this.impW = Math.max(4, p.imp.w * this.ms); this.noiseC = reach(1 / (TAU * p.noi.tone), this.sr);
    const sec = 1.2 * 0.004 ** p.roundRate; this.avg = reach(sec * 0.6, this.sr, N); this.pull = reach(sec, this.sr, N); this.twelve = [0, 1, 2, 3, 4].includes(p.table); this.body.set(p.body); this.tail = (0.6 + 4 * p.release + 1.3 * Math.max(this.uses(7) && p.a.type % 2 === 0 ? p.a.ring : 0, this.uses(8) && p.b.type % 2 === 0 ? p.b.ring : 0, this.uses(9) && p.w.type < 2 ? p.w.ring : 0, p.imp.t)) * this.sr;
  }
  uses(r) { return this.order.includes(r); }
  /** Reads the matrix: which modules are heard, in what order, and what feeds what. A loop between modules is one block (0.3 ms) late. */
  compile() {
    const m = this.p.m, edges = Array.from({ length: NR }, (_, r) => ({ list: [], cols: [], fed: new Uint8Array(NC) })); this.self = [0, 0, 0]; this.deep = [0, 0, 0];
    this.master = []; COLS.forEach(([c], k) => { if (MODULE[k] < 0) { if (m.dir[c]) this.master.push([k, m.dir[c]]); return; } edges[MODULE[k]].cols.push(k); ROWS.forEach(([r], i) => { const pin = m[r][c]; if (!pin) return; if (i > 1 && i < 5 && c === r + 'p') { this.self[i - 2] = pin; return; } edges[MODULE[k]].fed[k] = 1; edges[MODULE[k]].list.push({ row: i, col: k, pin, audio: AUDIO[k] && !(i === DIR && /^o\df$/.test(c)), at: i * NC + k }); if (/^o\d[pf]$/.test(c) && i !== DIR) this.deep[+c[1] - 1] += pin < FIRST_NUMBER ? 1.5 : 5 * Math.abs(PIN_VALUES[pin]); }); });
    const seen = new Set(), order = [], visit = (r) => { if (seen.has(r)) return; seen.add(r); for (const e of edges[r].list) if (e.row !== DIR) visit(e.row); if (r !== DIR) order.push(r); }; visit(DIR); this.order = order; this.edges = edges;
    edges.forEach((e, r) => { for (const q of e.list) q.back = r !== DIR && q.row !== DIR && order.indexOf(q.row) >= order.indexOf(r); });   // where a loop closes the sound is held within bounds
    const used = new Set(), mods = new Set(); for (const r of [...order, DIR]) for (const e of edges[r].list) if (e.pin && e.pin <= FORMS.length) used.add(e.pin - 1); for (const s of this.self) if (s && s <= FORMS.length) used.add(s - 1); this.forms = [...used]; for (const i of used) { const f = this.p.F[FORMS[i]]; mods.add(f.m1).add(f.m2); } this.shapes = [mods.has(7), mods.has(8)];
  }
  /** What the matrix adds to a control of the last section. No finger has a say here, so only the W part of a formula counts. */
  steered(c) {
    let v = 0; for (const [k, pin] of this.master) if (k === c) { if (pin > FORMS.length) { v += pin === FORMS.length + 1 ? 1 : PIN_VALUES[pin]; continue; } const f = this.p.F[FORMS[pin - 1]], by = (m) => (m === 0 || m === 9 ? 1 : m < 7 ? this.mac[m - 1] : 0); v += SCALES[f.mul] * f.w * by(f.m1) * by(f.m2); } return v;
  }
  // ---------------------------------------------------------------- pedals and wheels
  control(k, v) {
    if (k === 'sustain') this.foot(0, v); else if (k === 'expr') this.foot(1, v); else if (k === 'bend') this.bend = v; else if (k === 'mod') this.mod = v; else if (k === 'press') this.press = v;
  }
  foot(i, v) { this.ped[i] = v; this.used[i] = true; const down = this.pedalOf(1) > 0.5; if (down && !this.sos) for (const o of this.voices) if (o.down) o.kept = true; this.sos = down; }
  /** The strongest of the pedals doing job j, 0..1. */
  pedalOf(j) { const p = this.p; return Math.max(p.ped1 === j ? this.ped[0] : 0, p.ped2 === j ? this.ped[1] : 0); }

  // ---------------------------------------------------------------- fingers and keys
  get shift() { return Math.round(this.pedalOf(4)) - Math.round(this.pedalOf(3)); }
  /** From a place on the surface to a pitch, and how loud that side is. */
  map(x) { const p = this.p, left = p.split && x < p.splitAt; return [x + 12 * (p.octave + this.shift + (left ? p.splitOct : 0)) + p.transpose, left ? p.splitLvl : 1]; }
  /** A voice for a new finger. When all are taken the quietest one that was let go stops, or else the oldest. */
  voice() {
    const on = this.voices.filter((o) => o.live && !o.dying); if (on.length >= HELD) { const up = on.filter((o) => !o.down); (up.length ? up.reduce((a, b) => (a.peak < b.peak ? a : b)) : on.reduce((a, b) => (a.age > b.age ? a : b))).dying = 0.005; }
    const free = this.voices.find((o) => !o.live); if (free) return free; if (this.voices.length < POOL) { this.voices.push(new Voice(this)); return this.voices[this.voices.length - 1]; } return this.voices.reduce((a, b) => (a.fade < b.fade ? a : b));
  }
  begin(id, x, y, z, key) {
    const p = this.p, [m, lvl] = this.map(x), made = [this.voice().start(id, m, y, z, key, 0, lvl)]; if (p.dbl && p.dblLvl > 0) { const v = this.voice().start(id, m, y, z, key, p.dbl + p.dblDet / 100, lvl * p.dblLvl); v.twin = true; made.push(v); } for (const v of made) { v.surf = x; v.base = m - x; } return made;
  }
  touch(n, pitch, y, z) {
    if (!this.p.m) return; if (![pitch, y, z].every(Number.isFinite)) return; y = clamp(y, 0, 1); const s = clamp(curve(clamp(z, 0, 1), this.p.zCurve) * this.p.zGain, 0, 1), id = 't' + n, t = this.touches.get(id);
    if (s <= 0) { if (t) this.up(id); return; } if (t) { t.x = pitch; t.y = y; t.z = s; if (t.voices) for (const v of t.voices) { if (v.id !== id || !v.live || v.dying) continue; v.surf = pitch; v.move(pitch + v.base, y, s); } } else this.down(id, { x: pitch, y, z: s, key: false });
  }
  on(n, v) { if (!this.p.m) return; const id = 'k' + n; if (this.touches.has(id)) this.up(id); this.down(id, { x: n, y: this.p.keyY, z: 0.16 + 0.84 * curve(clamp(v, 0, 1), this.p.vCurve), key: true }); }
  off(n) { this.up('k' + n); }
  /** A new finger. In mono it takes over the voice of the fingers near it. */
  down(id, t) {
    const p = this.p; this.touches.set(id, t); if (p.mono) { const near = [...this.touches].reverse().find(([k, o]) => k !== id && o.voices && Math.abs(o.x - t.x) <= (p.monoInt > 95 ? 999 : p.monoInt)); if (near) { const o = near[1]; t.under = [near[0], o]; t.voices = o.voices; o.voices = null; this.take(id, t, true); return; } } t.voices = this.begin(id, t.x, t.y, t.z, t.key);
  }
  take(id, t, fresh) {
    const p = this.p, m = this.map(t.x)[0]; for (const v of t.voices) { v.jumpTo(m, t.y, t.z, p.mono === 3 ? p.glide : 0.006); v.id = id; v.surf = t.x; v.base = m - t.x; v.key = t.key; if (t.key) v.vel = t.z; if (p.mono === 2 && fresh) { v.z = v.lz = v.z * 0.3; v.age = N; v.hit(t.z); } }
  }
  up(id) {
    const t = this.touches.get(id); if (!t) return; this.touches.delete(id);
    if (!t.voices) { for (const o of this.touches.values()) if (o.under?.[1] === t) o.under = t.under; return; }   // a covered finger: nothing to hear
    if (t.under && this.touches.has(t.under[0])) { const [k, o] = t.under; o.voices = t.voices; this.take(k, o, false); return; } for (const v of t.voices) if (v.id === id) { v.down = false; v.held = !!v.kept || this.pedalOf(0) > 0.5; }
  }
  release() { this.touches.clear(); for (const v of this.voices) { v.down = v.held = v.kept = false; } }
  busy() { return this.ringing > 0 || this.voices.some((v) => v.live); }
  status() { return { mac: [...this.mac], shift: this.shift, pedals: [...this.ped], touches: this.voices.filter((v) => v.live && !v.dying && !v.twin && (v.down || v.held || v.z > 0.01)).map((v) => ({ id: v.id, x: v.surf + (v.x - v.tx), pitch: v.pitch, y: v.y, z: v.z, key: v.key, down: v.down })) }; }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    const p = this.p; if (!p.m) return; const [A, B] = this.S, [dl, dr] = this.D, [wl, wr] = this.W, M = this.M, sr = this.sr; A.fill(0); B.fill(0); dl.fill(0); dr.fill(0);
    for (let i = 0; i < 6; i++) this.mac[i] += ((i === 0 && this.pedalOf(6) > 0 ? this.pedalOf(6) : i === 4 && this.pedalOf(7) > 0 ? this.pedalOf(7) : this.macTo[i]) - this.mac[i]) * this.slow; this.rounding = Math.max(p.round, this.pedalOf(2)); const sus = this.pedalOf(0) > 0.5, sos = this.pedalOf(1) > 0.5; let any = false;
    for (const v of this.voices) { if (!v.live) continue; if (v.kept && !sos) v.kept = false; if (v.held && !sus && !v.kept) v.held = false; v.render(this.S, dl, dr); any = true; }
    this.ringing = any ? Math.round((p.space > 2 ? 2 + p.time : p.time) * sr * 1.2) : Math.max(0, this.ringing - N);
    if (p.dist > 0) { const d = 1 + 11 * p.dist * p.dist, g = 1 / d ** 0.55; for (let i = 0; i < N; i++) { A[i] = sat(A[i] * d + 0.08 * p.dist) * g; B[i] = sat(B[i] * d + 0.08 * p.dist) * g; } } const wood = p.body ? clamp(p.bodyMix + this.steered(col.xb), 0, 1) : 0, mix = clamp(p.mix + this.steered(col.xm), 0, 1), long = clamp(p.time * 2 ** this.steered(col.xt), 0.1, 20); if (wood > 0) this.body.run(A, B, wood);
    if (mix > 0) {
      wl.fill(0); wr.fill(0); for (let i = 0; i < N; i++) M[i] = (A[i] + B[i]) * 0.5; const k = p.space, big = 0.5 + 1.4 * p.size;
      if (k > 2) { for (let i = 0; i < N; i++) { wl[i] = A[i]; wr[i] = B[i]; } this.echo.run(wl, wr, { time: 0.06 + 0.94 * p.size, feed: clamp(10 ** (-3 * (0.06 + 0.94 * p.size) / long), 0, 0.93), wet: 0.9, dry: 0, tone: p.tone, pong: true, wow: 0.6 }); if (k === 4) { for (let i = 0; i < N; i++) M[i] = (wl[i] + wr[i]) * 0.6 + M[i] * 0.5; this.hall.run(M, wl, wr, { size: 1.3, time: Math.max(1.5, long * 0.7), damp: p.tone, pre: 0.02, gain: 0.8 }); } }
      else this.hall.run(M, wl, wr, { size: (k ? 1 : 0.45) * big, time: long * (k ? 1 : 0.5), damp: p.tone, pre: k === 0 ? 0.002 : 0.012 + 0.03 * p.size, gain: 1 });
      if (k === 2) { this.turn = (this.turn + 0.23 * N / sr) % 1; const m = 0.5 + 0.35 * sine(this.turn); for (let i = 0; i < N; i++) { const a = wl[i], b = wr[i]; wl[i] = a * m + b * (1 - m); wr[i] = b * m + a * (1 - m); } }
      const g = mix * 1.1, d = 1 - 0.55 * mix; for (let i = 0; i < N; i++) { A[i] = A[i] * d + wl[i] * g; B[i] = B[i] * d + wr[i] * g; }
    }
    const vol = p.level * (p.trim ?? 1) * ((p.ped1 === 5 && this.used[0]) || (p.ped2 === 5 && this.used[1]) ? this.pedalOf(5) : 1) * 0.5, v0 = this.vol ?? vol, dv = (vol - v0) / N, z = this.z, h = 1 - Math.exp(-TAU * 9 / sr), t = 1 - Math.exp(-TAU * 900 / sr), lo = 10 ** (-p.tilt * 0.35), hi = 10 ** (p.tilt * 0.35); this.vol = vol; for (let i = 0; i < N; i++) { A[i] += dl[i]; B[i] += dr[i]; } if (p.comp > 0) this.squeeze.run(A, B, p.comp);
    for (let i = 0; i < N; i++) { const g = v0 + dv * i; let a = A[i] * g, b = B[i] * g; z[0] += (a - z[0]) * h; z[1] += (b - z[1]) * h; a -= z[0]; b -= z[1]; z[2] += (a - z[2]) * t; z[3] += (b - z[3]) * t; a = z[2] * lo + (a - z[2]) * hi; b = z[3] * lo + (b - z[3]) * hi; L[i] += Math.abs(a) < 0.5 ? a : Math.sign(a) * (0.5 + 0.5 * sat((Math.abs(a) - 0.5) * 2)); R[i] += Math.abs(b) < 0.5 ? b : Math.sign(b) * (0.5 + 0.5 * sat((Math.abs(b) - 0.5) * 2)); }
  }
}
