// The MODX: up to 16 parts, each playing samples (AWM2, eight elements), eight-operator FM (FM-X) or
// three analog-style oscillators (AN-X), through its own filter, envelopes, two insert effects and
// equalizer; arpeggios and a motion sequencer per performance; and one Super Knob that moves them all.
import { Arpeggio, bend, Biquad, Chorus, clamp, Comp, Echo, Engine, Env, Ladder, Lfo, mtof, N, Osc, reach, Reverb, rnd, sat, sine, Svf } from './common.js';
import { Unit } from './fxunit.js';
import { Sampled, Store } from './sampler.js';
import { fromSpectrum, level, read, wave64 } from './waves.js';
import { ALGS, ARPS, PART, RESV, WAVES } from '../synths/modx.js';

const LFOW = ['tri', 'square', 'saw', 'ramp', 'random', 'sine', 'glide'], tm = (x) => 0.004 * 2 ** (x / 9.5), at = (x) => 0.0008 * 2 ** (x / 8.8), op99 = (x) => 0.004 * 2 ** (x / 7.2);
const ALG = ALGS.map((s) => { const [c, m] = s.split('|'), mods = Array.from({ length: 8 }, () => []); for (const e of m.split(' ').filter(Boolean)) { const [a, b] = e.split(':'); mods[a - 1] = b.split(',').map((x) => x - 1); } return { out: [...c].map((x) => x - 1), mods }; });
const FORM = {}; const form = (f, k) => (FORM[f * 8 + k] ||= fromSpectrum((h) => { const w = Math.exp(-(h - 1) * (1.5 / (1 + k * 1.2))); return f === 1 ? w : f === 2 ? w * (h % 2 ? 1 : 0.75) * h ** 0.3 : f === 3 ? (h & 1 ? w : 0) : (h & 1 ? w * h ** 0.35 : 0); }));
const RANGE = Object.fromEntries(Object.entries(PART).map(([k, s]) => [k, s.max - s.min]));

class Voice {
  constructor(sr) { this.s = Array.from({ length: 8 }, () => new Sampled(sr)); this.ae = new Env(sr); this.fe = new Env(sr); this.op = Array.from({ length: 8 }, () => new Env(sr)); this.pp = new Float64Array(8); this.pv = new Float32Array(8); this.fb = 0; this.os = Array.from({ length: 12 }, () => new Osc()); this.lfo = new Lfo(sr); this.f = [0, 1, 2, 3].map(() => new Svf()); this.lad = [new Ladder(), new Ladder()]; this.live = false; this.age = 0; this.g = 0.1; this.amp = 0; this.ms = 0; this.buf = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new Float32Array(N)); }
}
export class Modx extends Engine {
  constructor(sr) {
    super(sr); this.store = new Store(); this.v = Array.from({ length: 64 }, () => new Voice(sr)); this.age = 0; this.keys = new Set(); this.kept = new Set(); this.T = new Float32Array(N); this.U = new Float32Array(N); this.sys = { fine: 0, transpose: 0 };
    this.ch = Array.from({ length: 16 }, (_, i) => ({ L: new Float32Array(N), R: new Float32Array(N), a: null, b: null, eq: null, idle: 9, x: {}, last: 60, cyc: 0, arp: new Arpeggio(sr, (n, v) => this.start(i, n, v), (n) => this.stop(i, n)), sum: 0 })); this.rs = new Float32Array(N); this.vl = new Float32Array(N); this.vr = new Float32Array(N); this.rv = new Reverb(sr); this.ec = new Echo(sr); this.vc = new Chorus(sr); this.meq = [0, 1].map(() => [0, 1, 2].map(() => new Biquad())); this.mc = new Comp(sr); this.beat = 0; this.lane = []; this.lamp = [];
  }
  needs(p) { return [...new Set(p.parts.flatMap((q) => (q.type === 0 ? q.els.filter((e) => e.on).map((e) => WAVES[e.w].w) : [])))]; }
  changed(path) { if (path === null) { for (const v of this.v) v.live = false; for (const c of this.ch) { c.arp.clear(); c.idle = 0; } this.beat = 0; } else { const m = path.match(/^parts\.(\d+)\.(arp|arpT|on|mute)$/); if (m) { const c = this.ch[m[1]], q = this.p.parts[m[1]]; if (m[2] === 'arp') { c.arp.clear(); if (q.arp) for (const n of this.keys) this.on1(+m[1], n, 0.8); } if (m[2] === 'arpT') { c.arp.quiet(); c.arp.i = 0; } } } }
  other(k, v) { if (k.startsWith('sys.')) this.sys[k.slice(4)] = v; }
  busy() { return this.v.some((v) => v.live) || this.p.parts?.some((q, i) => q.arp && this.p.arpM && this.ch[i].arp.list.length) || false; }
  // ---------------------------------------------------------------- keys
  on(n, v) { this.keys.add(n); this.kept.delete(n); for (let i = 0; i < this.p.parts.length; i++) this.on1(i, n, v); }
  on1(i, n, v) { const q = this.p.parts[i], k = Math.round(v * 127); if (!q.on || q.mute || n < q.lo || n > q.hi || k < q.vlo || k > q.vhi) return; if (q.arp && this.p.arpM) this.ch[i].arp.press(n, v, q.arpH); else this.start(i, n, v); }
  off(n) { this.keys.delete(n); if (this.pedal) { this.kept.add(n); return; } this.let(n); }
  let(n) { this.p.parts.forEach((q, i) => { this.ch[i].arp.lift(n, q.arpH); if (!(q.arp && this.p.arpM)) this.stop(i, n); }); }
  pedaled() { if (!this.pedal) { for (const n of this.kept) this.let(n); this.kept.clear(); } }
  release() { this.keys.clear(); this.kept.clear(); for (const c of this.ch) c.arp.clear(); for (const v of this.v) if (v.live) this.end(v); }
  end(v) { v.ae.off(); v.fe.off(); v.op.forEach((e) => e.off()); }
  stop(i, n) { const c = this.ch[i], q = this.p.parts[i]; if (q?.mono) { c.held = (c.held || []).filter((x) => x !== n); if (c.held.length) { const m = c.held[c.held.length - 1]; for (const v of this.v) if (v.live && v.i === i && v.n === n && v.ae.stage < 6) v.n = c.last = m; return; } } for (const v of this.v) if (v.live && v.i === i && v.n === n && v.ae.stage < 6) this.end(v); }
  start(i, n, vel) {
    const q = this.p.parts[i], c = this.ch[i]; if (!q || q.mute) return; c.idle = 0;
    if (q.mono) { c.held = (c.held || []).filter((x) => x !== n); c.held.push(n); const v = this.v.find((x) => x.live && x.i === i && x.ae.stage && x.ae.stage < 6); if (v && q.type !== 0) { v.n = n; if (q.mono === 1) { v.ae.on(); v.fe.on(); v.op.forEach((e) => e.on()); v.vel = vel; } if (!q.porta) v.pitch = n; c.last = n; return; } if (v) this.end(v), v.ae.set(0.001, 0.1, 0, 0.01), (v.cut = true); }
    let v = null, low = 1e18; for (const x of this.v) { const s = !x.live ? -1 : x.ae.stage === 6 ? x.age : x.age + 1e9; if (s < low) { low = s; v = x; } }
    v.live = true; v.cut = false; v.i = i; v.n = n; v.vel = vel; v.age = ++this.age; v.type = q.type; v.pitch = q.porta ? c.last : n; c.last = n; v.t = 0; v.amp = 0; v.fresh = true; v.drift = [rnd(), rnd(), rnd()]; for (const f of v.f) f.a = f.b = 0; for (const l of v.lad) l.a = l.b = l.c = l.d = 0; v.ae.kill(); v.fe.kill(); v.ae.on(true); v.fe.on(true); v.lfo.reset(); c.cyc++;
    if (q.type === 0) { v.els = []; const kn = n + q.coarse, live = q.els.filter((e) => e.on), cyc = live.filter((e) => e.xa === 3), ran = live.filter((e) => e.xa === 4), k = Math.round(vel * 127); q.els.forEach((e, j) => { if (!e.on || n < e.lo || n > e.hi || k < e.vlo || k > e.vhi || e.xa === 2) return; if (e.xa === 3 && cyc[c.cyc % cyc.length] !== e) return; if (e.xa === 4 && ran[Math.floor((rnd() * 0.5 + 0.5) * ran.length * 0.999)] !== e) return; if (e.xa === 5 && !this.sw1) return; if (e.xa === 6 && !this.sw2) return; if (e.xa === 7 && (this.sw1 || this.sw2)) return; const w = WAVES[e.w], drum = w.cat === 'Drum' && w.w.startsWith('128'); if (v.s[j].start(this.store, w.w, drum ? n : kn + e.coarse, vel, 0.25)) v.els.push([v.s[j], e, drum, j]); }); if (!v.els.length) v.live = false; }
    else if (q.type === 1) { v.fb = 0; v.pv.fill(0); v.pp.fill(0); v.op.forEach((e) => { e.kill(); e.on(true); }); } else for (const o of v.os) o.p = Math.random();
  }
  // ---------------------------------------------------------------- moving the settings
  /** Settings of part i after the knobs and the motion sequencer have had their say. */
  effective(i) {
    const q = this.p.parts[i], x = this.ch[i].x; for (const k in q) { const v = q[k]; if (typeof v !== 'object') x[k] = +v; } const add = (k, a) => { x[k] = clamp(x[k] + a * RANGE[k], PART[k].min, PART[k].max); };
    for (const kn of this.p.knobs) for (const l of kn.links) if ((l.part === i || l.part < 0) && l.to in RANGE) add(l.to, l.amt * kn.v / 127);
    if (q.ms && this.p.msM) this.p.lanes.forEach((l, j) => { if (l.on && l.part === i && l.to in RANGE) add(l.to, this.lane[j] * l.amt / 64); }); if (this.mod) x.lfoP = Math.min(127, x.lfoP + this.mod * 24); return x;
  }
  motion(dt) { this.beat += dt * this.p.tempo / 60; this.p.lanes.forEach((l, j) => { const s = this.beat / RESV[l.res], n = Math.max(1, Math.round(l.len)), a = l.steps[Math.floor(s) % n] / 127, k = l.smooth / 127; this.lamp[j] = Math.floor(s) % n; const cur = this.lane[j] ?? a; this.lane[j] = cur + (a - cur) * (k < 0.02 ? 1 : reach(k * RESV[l.res] * 60 / this.p.tempo * 0.7, 1 / dt)); }); }

  // ---------------------------------------------------------------- one voice
  voice(v, x, q) {
    const sr = this.sr, T = this.T, U = this.U, c = this.ch[v.i]; T.fill(0); U.fill(0); v.t += N / sr;
    if (v.pitch !== v.n) { v.pitch += (v.n - v.pitch) * reach(0.004 * 2 ** (x.portaT / 13), sr, N); if (Math.abs(v.n - v.pitch) < 0.01) v.pitch = v.n; }
    const lf = v.lfo.step(0.05 * 2 ** (x.lfoRate / 11.5), LFOW[x.lfoW]) * (x.lfoD ? clamp(v.t / (x.lfoD / 30) - 0.3, 0, 1) : 1), base = v.pitch + x.coarse + x.pitch / 100 + this.bend * x.bendR + (x.lfoP / 127) ** 2 * 7 * lf + (this.sys.fine || 0) / 100;
    if (!v.cut) v.ae.set(at(x.aA), tm(x.aD), x.aS / 127, tm(x.aR)); v.fe.set(at(x.fA), tm(x.fD), x.fS / 127, tm(x.fR)); const fe = v.fe.block(); let live = true, stereo = false;
    if (v.type === 0) { stereo = true; live = false; const xf = x.elX / 127; for (const [s, e, drum, j] of v.els) { const g = (e.lvl / 100) ** 1.6 * 1.7 * (v.els.length > 1 && xf ? clamp(1 - Math.abs(xf * (v.els.length - 1) - j) * (xf > 0 ? 1 : 0), 0, 1) : 1), a = this.ta ||= new Float32Array(N), b = this.tb ||= new Float32Array(N); a.fill(0); b.fill(0); if (s.render(a, b, drum ? v.n + this.bend * x.bendR : base + e.coarse + e.fine / 100, drum ? 1 : 0)) live = true; if (drum && v.ae.stage === 6) s.off(); const p = e.pan / 64, gl = g * Math.min(1, 1 - p), gr = g * Math.min(1, 1 + p); for (let i = 0; i < N; i++) { T[i] += a[i] * gl; U[i] += b[i] * gr; } } }
    else if (v.type === 1) this.fm(v, x, q, base, T); else this.an(v, x, q, base, T, fe);
    // filter
    const ft = x.ft; if (ft !== 14) {
      const ct = clamp(x.cut + x.fegD * 2.4 * fe + x.cutKey / 32 * (v.n - 60) * 2.1 + x.cutVel * 2 * (v.vel - 1) + x.lfoF * 1.6 * lf, 0, 255), hz = Math.min(sr * 0.45, 20 * 2 ** (ct / 25.5)), G = Math.tan(Math.PI * hz / sr); if (v.fresh) v.g = G; const st = (G - v.g) / N; let g = v.g; v.g = G; const res = x.res / 127, r = 2 * (1 - res) ** 1.5 + 0.03, cp = 1 / (1 + res * 0.7), d = 2 ** (x.dist / 12), two = ft === 0 || ft === 6;
      if (!(ft <= 6 && ft !== 6 && ct >= 254 && res < 0.02)) for (let k = 0; k < (stereo ? 2 : 1); k++) {
        const b = k ? U : T, f = v.f[k * 2], h = v.f[k * 2 + 1], l = v.lad[k]; g = G - st * N;
        for (let i = 0; i < N; i++) {
          g += st; let y = b[i]; switch (ft) { case 0: y = h.next(f.next(y, g, r), g, 1.3) * cp; break; case 1: y = l.next(y * 1.8, g, res * 4.2, 4) * 0.62; break; case 2: case 3: y = l.next(y * (ft === 3 ? 1 : 1.5), g, res * (ft === 3 ? 6 : 5), 3) * (ft === 3 ? 0.95 : 0.7); break; case 4: y = f.next(y, g, r) * cp; break; case 5: y = l.next(y, g, 0, 1); break; case 6: f.next(y, g, r); h.next(f.hp, g, 1.3); y = h.hp * cp; break; case 7: f.next(y, g, r); y = f.hp * cp; break; case 8: f.next(y, g, r); y = f.bp * (0.4 + r); break; case 9: f.next(y, g, 1.2 + r); y = f.bp * (1.2 + r); break; case 10: f.next(y, g, r); y = f.lp + f.hp; break; case 11: y = 0.6 * (f.next(y, g, r) + h.next(y, Math.min(9, g * d), r)) * cp; break; case 12: f.next(y, g, r); h.next(y, Math.min(9, g * d), r); y = 0.6 * (f.hp + h.hp) * cp; break; case 13: h.next(f.next(y, g, r), Math.min(9, g / d), 1.2); y = h.hp * cp; break; } b[i] = y;
        }
      }
    }
    const vv = x.aVel / 100, lvl = clamp(1 + (v.vel ** 1.5 - 1) * vv, 0, 1) * (1 - (x.lfoA / 127) * (0.5 + 0.5 * lf)); for (let i = 0; i < N; i++) { const e = v.ae.next() * lvl; v.amp += (e - v.amp) * 0.25; const a = T[i] * v.amp; c.L[i] += a; c.R[i] += stereo ? U[i] * v.amp : a; } v.fresh = false; if (!live || !v.ae.stage) v.live = false;
  }
  fm(v, x, q, base, T) {
    const sr = this.sr, alg = ALG[clamp(Math.round(x.fmAlg), 0, ALG.length - 1)], idx = x.fmIdx / 64, f0 = mtof(base), used = this.used ||= new Uint8Array(8); used.fill(0); for (const o of alg.out) used[o] = q.ops[o].lvl > 0 ? 2 : 0; for (let o = 0; o < 8; o++) if (used[o]) for (const m of alg.mods[o]) if (q.ops[m].lvl > 0) used[m] ||= 1; let alive = false; const norm = 0.4 / Math.sqrt(Math.max(1, alg.out.filter((o) => used[o]).length)); const fbk = x.fmFb > 0 ? 2 ** (x.fmFb - 9) * 1.4 : 0;
    for (let o = 7; o >= 0; o--) {
      const e = v.op[o], s = q.ops[o]; if (!used[o]) continue; e.set(op99(s.a) * 0.3, op99(s.d) * (s.d >= 99 ? 4 : 1), s.s / 99, op99(s.r)); const a0 = v.pv[o], env = e.block(); if (env > 1e-4 && used[o] === 2) alive = true;
      const lv = 2 ** ((s.lvl - 99) / 9) * (1 - s.vel / 7 * (1 - v.vel ** 1.2)) * 2 ** (s.key / 32 * (v.n - 60) / 12), a1 = env * (used[o] === 2 ? lv : clamp(lv * 2 ** (idx * 3), 0, 1.4)); v.pv[o] = a1; const st = (a1 - a0) / N; let a = a0;
      const f = s.fixed ? Math.max(0.1, 8 * 2 ** (s.ratio / 3.2) * (1 + s.fine / 99)) : f0 * (s.ratio < 0.5 ? 0.5 : s.ratio) * (1 + s.fine / 100) * 2 ** (s.det * 0.9 / 1200), d = Math.min(0.49, f / sr), mods = alg.mods[o], out = v.buf[o], w = s.form === 0 ? null : s.form < 5 ? form(s.form, s.skirt)[Math.max(level(d), 1)] : null, rz = 1 + s.rz / 5; let p = v.pp[o];
      for (let i = 0; i < N; i++) { a += st; p += d; let m = 0; for (let k = 0; k < mods.length; k++) if (used[mods[k]]) m += v.buf[mods[k]][i]; m *= 1.9; if (o === 7 && fbk) m += v.fb * fbk; let y; if (s.form === 0) y = sine(p + m); else if (w) y = read(w, p + m) * 0.7; else { const h = p - Math.floor(p), z = s.form === 5 ? (0.5 - 0.5 * sine(h + 0.25)) : (1 - h); y = z * sine(h * rz + m); } y *= a; if (o === 7) v.fb = (v.fb + y) * 0.5 * 1.0; out[i] = y; }
      v.pp[o] = p % 1; if (used[o] === 2) for (let i = 0; i < N; i++) T[i] += out[i] * norm;
    } if (!alive && v.t > 0.03) v.live = false;
  }
  an(v, x, q, base, T, fe) {
    const sr = this.sr, n = [1, 2, 4][x.uni], pw = 0.5 - (x.pw - 64) / 64 * 0.45, A = v.buf[0], B = v.buf[1], C = v.buf[2], drift = (x.voltage / 127) * 0.14; let o1 = null;
    for (let k = 0; k < 3; k++) {
      const o = q.oscs[k], buf = v.buf[k]; buf.fill(0); if (!o.on || !o.lvl) continue; const g = (o.lvl / 511) ** 1.4 * 0.5 / Math.sqrt(n), pt = base + 12 * (o.oct - 3) + o.fine / 100 + v.drift[k] * drift, up = o.semi + (o.mod / 64) * 48 * fe;
      for (let u = 0; u < n; u++) { const s = v.os[k * 4 + u], det = n > 1 ? (u / (n - 1) - 0.5) * (x.uniD / 127) ** 1.5 * 1.4 : 0, hz = mtof(pt + det + (x.sync ? 0 : up)), d = Math.min(0.45, hz / sr);
        if (o.wave === 4) for (let i = 0; i < N; i++) { s.p += d * (1 + (x.xfm && k === 0 && o1 ? 0 : 0)); if (s.p >= 1) s.p -= 1; buf[i] += sine(s.p) * g * 1.2; } else { const w = [1, 1, 0, 2][o.wave], sl = Math.min(0.45, d * 2 ** (up / 12)); if (x.sync && k === 0) { let m = v.ms; for (let i = 0; i < N; i++) { m += d; let r = -1; if (m >= 1) { m -= 1; r = m / d; } buf[i] += s.next(sl, w, pw, r) * g; } v.ms = m; } else if (x.xfm && k === 0) for (let i = 0; i < N; i++) buf[i] += s.next(clamp(d * (1 + x.xfm / 127 * 6 * (v.xm || 0)), 1e-6, 0.45), w, pw) * g, (v.xm = q.oscs[1].on ? sine(v.os[4].p) : 0); else for (let i = 0; i < N; i++) buf[i] += s.next(d, w, pw) * g; if (o.wave === 0) for (let i = 0; i < N; i++) { v.sm = (v.sm || 0) + (buf[i] - (v.sm || 0)) * 0.5; buf[i] = v.sm; } } }
    }
    const nz = (x.noise / 127) ** 1.6 * 0.5, nk = (x.noiseT / 127) ** 2, rg = x.ring / 127 * 4, fo = x.fold / 127, dr = x.drive / 127; for (let i = 0; i < N; i++) { let y = A[i] + B[i] + C[i] + rg * A[i] * B[i]; if (nz) { v.nl = (v.nl || 0) + (rnd() - (v.nl || 0)) * nk; y += v.nl * nz; } if (fo) y = y * (1 - fo) + 0.5 * sine(y * (0.35 + 2.4 * fo)) * fo; if (dr) y = sat(y * (1 + 9 * dr * dr)) / (1 + 2.2 * dr); T[i] = y; }
  }

  // ---------------------------------------------------------------- the whole instrument
  render(L, R) {
    const p = this.p, sr = this.sr, dt = N / sr, { rs, vl, vr } = this; this.motion(dt); rs.fill(0); vl.fill(0); vr.fill(0);
    p.parts.forEach((q, i) => { const c = this.ch[i]; c.L.fill(0); c.R.fill(0); if (c.idle > 6 && !(q.arp && c.arp.list.length)) return; this.effective(i); if (q.arp && p.arpM) { const a = ARPS[q.arpT]; c.arp.run({ mode: a.mode, octaves: a.oct, steps: a.steps, length: a.length, res: a.res || 0.25, len: c.x.gate / 100, swing: 0.5 + c.x.swing / 240 }, p.tempo); } });
    for (const v of this.v) if (v.live) { const c = this.ch[v.i], q = p.parts[v.i]; if (!q || q.type !== v.type) { v.live = false; continue; } c.idle = 0; this.voice(v, c.x, q); }
    p.parts.forEach((q, i) => {
      const c = this.ch[i], x = c.x; if (c.idle > 6) return; c.idle += dt; const { L: a, R: b } = c; if (x.insA) (c.a ||= new Unit(sr)).run(x.insA, a, b, x.insA1, x.insA2, p.tempo); if (x.insB) (c.b ||= new Unit(sr)).run(x.insB, a, b, x.insB1, x.insB2, p.tempo);
      if (x.eqL || x.eqM || x.eqH) { c.eq ||= [0, 1].map(() => [0, 1, 2].map(() => new Biquad())); for (const [k, d] of [[0, a], [1, b]]) { if (x.eqL) c.eq[k][0].set('low', 160, sr, x.eqL).run(d); if (x.eqM) c.eq[k][1].set('peak', x.eqMF, sr, x.eqM, 0.8).run(d); if (x.eqH) c.eq[k][2].set('high', 4500, sr, x.eqH).run(d); } }
      const g = q.mute ? 0 : (x.vol / 100) ** 1.7, pn = x.pan / 64, gl = g * Math.min(1, 1 - pn), gr = g * Math.min(1, 1 + pn), dry = x.dry / 127, sv = (x.vari / 127) ** 1.4, sr2 = (x.rev / 127) ** 1.4 * 1.4; let top = 0; c.gl ??= gl; c.gr ??= gr;
      for (let k = 0; k < N; k++) { c.gl += (gl - c.gl) * 0.01; c.gr += (gr - c.gr) * 0.01; const y = a[k] * c.gl, z = b[k] * c.gr; L[k] += y * dry; R[k] += z * dry; rs[k] += (y + z) * 0.5 * sr2; vl[k] += y * sv; vr[k] += z * sv; top = Math.max(top, Math.abs(y), Math.abs(z)); } c.sum = Math.max(top, c.sum * 0.97);
    });
    const vt = p.varT, tt = [0.25, 0.375, 0.5, 0.75, 1][Math.min(4, p.varTime / 25.5 | 0)] * 60 / p.tempo, fb = p.varFb / 127 * 0.85; if (vt < 3) this.ec.run(vl, vr, { time: vt === 2 ? 0.02 + p.varTime / 127 * 0.7 : tt, feed: fb, dry: 0, wet: 1, pong: vt === 0, ratio: vt === 2 ? 1.27 : 1, tone: 5200, low: 140 }); else this.vc.run(vl, vr, [{ rate: 0.1 + p.varTime / 60, ms: 13, depth: 0.4, wet: 1 }, { rate: 0.2 + p.varTime / 30, ms: 8, depth: 0.5, wet: 1, voices: 2 }, { rate: 0.05 + p.varTime / 160, ms: 2.2, depth: 0.9, feed: fb, wet: 1 }][vt - 3]);
    const vg = p.varRet / 64, vq = (p.varRev / 127) ** 1.4; for (let k = 0; k < N; k++) { L[k] += vl[k] * vg; R[k] += vr[k] * vg; rs[k] += (vl[k] + vr[k]) * 0.5 * vq; } const [size, time, damp, pre] = [[1.3, 1, 5200, 0.024], [0.45, 0.35, 6500, 0.004], [0.85, 0.7, 6000, 0.012], [0.7, 0.9, 9500, 0.002], [0.6, 0.5, 4200, 0.008], [1.9, 1.9, 4400, 0.04]][p.revT]; this.rv.run(rs, L, R, { size, damp, pre, time: time * 0.6 * 2 ** (p.revTime / 40), gain: p.revRet / 64 * 1.5 });
    [[p.mEqL, 'low', 120], [p.mEqM, 'peak', 1000], [p.mEqH, 'high', 5000]].forEach(([g, t, f], i) => { if (g) { this.meq[0][i].set(t, f, sr, g).run(L); this.meq[1][i].set(t, f, sr, g).run(R); } }); if (p.mComp > 0) this.mc.run(L, R, p.mComp / 127 * 0.8); const g = (p.vol / 100) ** 1.7 * this.expr * (p.trim ?? 1); for (let k = 0; k < N; k++) { L[k] = sat(L[k] * g * 0.8) * 1.25; R[k] = sat(R[k] * g * 0.8) * 1.25; }
  }
  status() { return { beat: this.beat, lanes: [...this.lamp], meters: this.ch.map((c) => +c.sum.toFixed(3)), voices: this.v.filter((v) => v.live).length, playing: this.ch.flatMap((c, i) => (this.p.parts?.[i]?.arp ? c.arp.on.map((x) => x.n) : [])) }; }
}
