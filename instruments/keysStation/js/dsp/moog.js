// The Subsequent 37: two oscillators, sub, pink noise and feedback into a ladder filter, MultiDrive and
// an amplifier; two modulation busses, two looping envelopes, arpeggiator and 64-step sequencer.
// Runs at twice the sample rate, since a driven ladder makes many overtones.
import { clamp, Engine, Env, Ladder, Lfo, mtof, N, Osc, reach, rnd, sat } from './common.js';

export const DIVISIONS = [['4 whole', 16], ['3 whole', 12], ['2 whole', 8], ['WH + 1/2', 6], ['Whole', 4], ['1/2 dot', 3], ['WH T', 8 / 3], ['1/2', 2], ['1/4 dot', 1.5], ['1/2 T', 4 / 3], ['1/4', 1], ['1/8 dot', 0.75], ['1/4 T', 2 / 3], ['1/8', 0.5], ['1/16 dot', 0.375], ['1/8 T', 1 / 3], ['1/16', 0.25], ['1/16 T', 1 / 6], ['1/32', 0.125], ['1/32 T', 1 / 12], ['1/64 T', 1 / 24]];   // in quarter notes
const SHAPES = ['tri', 'square', 'saw', 'ramp', 'random'];
const cube = (x, top) => Math.sign(x) * (Math.abs(x) / 5) ** 2.5 * top;

export class Moog extends Engine {
  constructor(sr) {
    super(sr); const s2 = this.s2 = 2 * sr; this.o1 = new Osc(); this.o2 = new Osc(); this.sub = 1; this.ladder = new Ladder(); this.fe = new Env(sr); this.ae = new Env(sr); this.l1 = new Lfo(sr); this.l2 = new Lfo(sr);
    this.held = []; this.pitch = [60, 60]; this.goal = [60, 60]; this.vel = 0.8; this.gate = false; this.pk = [0, 0, 0]; this.fb = 0; this.dc = this.dx = 0; this.h = new Float32Array(12); this.hi = 0; this.g = 0.1; this.k = 0; this.amp = 0; this.lv = new Float32Array(5); this.w = [1, 1]; this.arp = { t: 0, i: -1, list: [], order: [], on: false }; this.step = -1; this.drift = 0; this.mute = false; this.rate = [0, 0];
  }
  changed(path) { if (path === null) { this.release(true); this.arp.i = -1; } if (path === null || /^arpOn|^pattern|^latch/.test(path)) { if (!this.p.arpOn && this.arp.on) { this.arp.on = false; this.arp.list = []; this.drop(); if (this.held.length) this.play(this.held.map((h) => h.n), this.vel, false); } } }
  busy() { return this.ae.stage > 0 || this.p.aLatch || (this.p.arpOn && this.arp.list.length > 0) || this.gate; }

  // ---------------------------------------------------------------- keys
  on(n, v) {
    this.held = this.held.filter((h) => h.n !== n); const first = !this.held.length; this.held.push({ n, v });
    if (this.p.arpOn) { const a = this.arp; if (this.p.latch ? first : !a.list.length) { a.list = []; if (!this.p.latch || !a.on) { a.t = 0; a.i = -1; } } a.on = true; if (!a.list.some((h) => h.n === n)) a.list.push({ n, v }); return; }
    this.play(this.held.map((h) => h.n), v, !first);
  }
  off(n) {
    this.held = this.held.filter((h) => h.n !== n); if (this.pedal) { (this.kept ||= new Set()).add(n); if (this.held.length === 0) return; }
    if (this.p.arpOn) { if (!this.p.latch) { this.arp.list = this.arp.list.filter((h) => h.n !== n); if (!this.arp.list.length) { this.arp.on = false; this.drop(); } } return; }
    if (this.held.length) this.play(this.held.map((h) => h.n), this.vel, true, true); else this.drop();
  }
  pedaled() { if (!this.pedal && !this.held.length && !this.p.arpOn) this.drop(); }
  release(hard = false) { this.held = []; this.arp.list = []; this.arp.on = false; this.step = -1; this.drop(); if (hard) { this.ae.kill(); this.fe.kill(); } }
  /** Sound these keys: one note, or two when each oscillator follows its own. */
  play(keys, v, legato, back = false) {
    const p = this.p, s = [...keys].sort((a, b) => a - b), pick = p.priority === 1 ? s[0] : p.priority === 2 ? s[s.length - 1] : keys[keys.length - 1]; let a = pick, b = pick;
    if (p.duo && s.length > 1) { a = p.duoKeys === 2 ? s[s.length - 1] : s[0]; b = p.duoKeys === 2 ? s[0] : s[s.length - 1]; }
    this.goal = [a + p.transpose, b + p.transpose]; const slide = p.glideOn && p.glide > 0 && (!p.glideLegato || legato); this.sliding = [slide && p.glideOsc !== 1, slide && p.glideOsc !== 0]; this.from = [...this.pitch];
    for (const i of [0, 1]) if (!this.sliding[i]) this.pitch[i] = this.goal[i];
    if (!back) this.vel = v; if (!legato || (p.fMulti && !back)) this.fe.on(p.fReset); if (!legato || (p.aMulti && !back)) this.ae.on(p.aReset);
    if (!legato) { if (p.oscReset) { this.o1.p = this.o2.p = 0; } if (p.m1Reset) this.l1.reset(); if (p.m2Reset) this.l2.reset(); } this.gate = true;
  }
  drop() { this.gate = false; if (!this.p.fLatch) this.fe.off(); if (!this.p.aLatch) this.ae.off(); if (this.p.glideGated) this.sliding = [false, false]; }

  // ---------------------------------------------------------------- arpeggiator and sequencer
  notes() {
    const p = this.p, a = this.arp, list = p.pattern >= 2 ? a.list.map((h) => h.n) : a.list.map((h) => h.n).sort((x, y) => x - y); if (p.pattern === 1) list.reverse(); const oct = p.range > 0 ? [0, 1, 2].slice(0, p.range + 1) : p.range < 0 ? [0, -1, -2].slice(0, 1 - p.range) : [0];
    let out = p.invert ? list.flatMap((n) => oct.map((o) => n + 12 * o)) : oct.flatMap((o) => list.map((n) => n + 12 * o)); if (p.backForth && out.length > 2) out = [...out, ...out.slice(1, -1).reverse()]; return out;
  }
  clock() {
    const p = this.p, a = this.arp; if (!p.arpOn || !a.list.length) { if (this.step >= 0) this.step = -1; return; }
    const beat = 60 / (p.arpSync ? this.bpm : p.arpRate), len = beat * (DIVISIONS[p.arpDiv] || DIVISIONS[13])[1]; a.t -= N / this.sr; if (a.off !== undefined) { a.off -= N / this.sr; if (a.off <= 0) { a.off = undefined; this.drop(); } }
    if (a.next !== undefined) { a.next -= N / this.sr; if (a.next <= 0 && a.rat > 0) { a.rat--; a.next = a.rat ? a.rl : undefined; this.play(a.last, this.vel, false); a.off = a.rl * 0.5; } }
    if (a.t > 0) return; a.i++; a.t += len * (1 + (a.i % 2 ? -1 : 1) * (p.swing - 50) / 50); const v = a.list[a.list.length - 1].v;
    if (p.pattern >= 4) {
      const s = p.seq || []; if (!s.length) return; this.step = a.i % s.length; const q = s[this.step], shift = a.list[a.list.length - 1].n - 60, tied = a.tie; a.tie = q.tie; this.seqMod = q.mod || 0; if (!q.n || !q.n.length) { if (!tied) this.drop(); a.off = undefined; return; }
      a.last = q.n.map((n) => n + shift); this.play(a.last, q.v ?? v, tied); a.off = q.tie ? undefined : len * p.arpGate / 100; if (q.rat > 1) { a.rat = q.rat - 1; a.rl = len / q.rat; a.next = a.rl; a.off = a.rl * 0.5; }
    } else { const l = this.notes(); this.step = a.i % l.length; const n = p.pattern === 3 ? l[Math.floor((rnd() * 0.5 + 0.5) * l.length * 0.9999)] : l[this.step]; this.play([n], v, p.arpGate >= 100); a.off = p.arpGate >= 100 ? undefined : len * p.arpGate / 100; }
  }

  // ---------------------------------------------------------------- sound
  render(L, R) {
    const p = this.p, sr = this.sr; this.clock();
    // the two modulation busses
    const src = (b, env) => { const l = b === 1 ? this.l1 : this.l2, q = 'm' + b, hz = p[q + 'Sync'] ? this.bpm / 60 / DIVISIONS[Math.round(clamp(Math.log10(p[q + 'Rate'] * 10) / 3, 0, 1) * (DIVISIONS.length - 1))][1] : p[q + 'Rate'] * (p[q + 'Hi'] ? 10 : 1) * (b === 1 && this.lm ? 2 ** (4 * this.lm) : 1), s = p[q + 'Src']; this.rate[b - 1] = hz; const v = l.step(Math.min(hz, sr / 40), SHAPES[Math.min(4, s)]); this['lamp' + b] = l.p < 0.5; return s === 5 ? env : s === 6 ? 1 : v; };
    let er = 1; if (this.egm) er = 2 ** (-3 * this.egm); const kf = (this.goal[0] - 60) / 12;
    const fv = clamp(1 + (this.vel - 1) * p.fVel / 10, 0, 1), T = (x, kb) => clamp(x * er * 2 ** (-kf * kb / 5), 0.001, 20);
    this.fe.set(T(p.fA, p.fKb), T(p.fD, p.fKb), p.fS / 10, T(p.fR, p.fKb), p.fDelay, p.fHold, 0, p.fLoop); this.ae.set(T(p.aA, p.aKb), T(p.aD, p.aKb), p.aS / 10, T(p.aR, p.aKb), p.aDelay, p.aHold, 0, p.aLoop);
    const f0 = this.fe.v, f1 = this.fe.block() || 0, depth = (b) => clamp((p['m' + b + 'Wheel'] ? this.mod : 1) + p['m' + b + 'Press'] * this.press / 5, 0, 1.5) * (1 - p['m' + b + 'Vel'] / 5 * (1 - this.vel));
    const a = src(1, f1) * depth(1), b = src(2, f1) * depth(2); let pit1 = 0, pit2 = 0, fm = 0, w1 = 0, w2 = 0, vca = 0, noi = 0; this.lm = 0; this.egm = 0;
    for (const [q, m] of [['m1', a], ['m2', b]]) {
      const x = cube(p[q + 'Pitch'], 36) * m, o = p[q + 'Osc']; if (o !== 1) pit1 += x; if (o !== 0) pit2 += x; fm += cube(p[q + 'Filter'], 5) * m; const y = p[q + 'Amt'] / 5 * m;
      switch (p[q + 'Dest']) { case 0: w1 += y; break; case 1: w1 += y; w2 += y; break; case 2: w2 += y; break; case 3: vca += y; break; case 4: noi += y * 5; break; case 5: if (q === 'm2') this.lm = y; else fm += 0; break; case 6: this.egm = y; break; }
    }
    // glide
    for (const i of [0, 1]) if (this.sliding?.[i]) {
      const d = this.goal[i] - this.pitch[i], t = 0.003 * 1000 ** (p.glide / 10), whole = this.goal[i] - this.from[i];
      if (p.glideType === 2) { this.pitch[i] += d * reach(t / 3, sr, N); if (Math.abs(d) < 0.01) this.pitch[i] = this.goal[i]; } else { const s = (p.glideType === 1 ? Math.abs(whole) : 12) / t * N / sr; this.pitch[i] = Math.abs(d) <= s ? this.goal[i] : this.pitch[i] + Math.sign(d) * s; }
    }
    this.drift += (rnd() * 0.02 - this.drift) * 0.001; const bend = (this.bend > 0 ? p.bendUp : p.bendDown) * this.bend, base = p.fine + this.drift;
    const n1 = this.pitch[0] + bend + base + 12 * (p.o1Oct - 1) + pit1, n2 = this.pitch[1] + bend + base + 12 * (p.o2Oct - 1) + pit2 + p.freq2, d1 = Math.min(0.24, mtof(n1) / this.s2), d2 = clamp((mtof(n2) + p.beat) / this.s2, 1e-6, 0.24);
    const wave = (k, m) => clamp(k + m, 0, 1) * 3, W1 = wave(p.o1Wave, w1), W2 = wave(p.o2Wave, w2), pw = (w) => (w > 2 ? 0.5 - 0.46 * (w - 2) : 0.5);
    const lv = [p.osc1On ? p.osc1 : 0, p.subOn ? p.sub : 0, p.osc2On ? p.osc2 : 0, p.noiseOn ? clamp(p.noise + noi, 0, 10) : 0, p.fbOn ? p.fb : 0].map((x) => (x / 5) ** 1.6 * 0.36);
    const cut = (f) => Math.log2(p.cutoff) + p.egAmt / 5 * 8.5 * f * fv + p.kbTrack * (this.pitch[0] - 48) / 12 * 1 + fm, g0 = Ladder.g(clamp(2 ** cut(f0), 12, 21000), this.s2), g1 = Ladder.g(clamp(2 ** cut(f1), 12, 21000), this.s2), gs = (g1 - g0) / (2 * N);
    const k = p.res <= 7 ? p.res / 7 * 3.9 : 3.9 + (p.res - 7) * 0.36, poles = p.slope + 1, dr = p.drive / 10, pre = 1 + 9 * dr * dr + 2 * dr, post = 1 / (1 + 3.4 * dr * (1.3 - 0.5 * dr)), av = clamp(1 + (this.vel - 1) * p.aVel / 10, 0, 1), out = (p.volume / 10) ** 2 * 3.0 * this.expr * (p.presetVol / 10) * (p.trim ?? 1) * (this.mute ? 0 : 1);
    let g = g0; const l = this.lv, h = this.h, lad = this.ladder;
    for (let i = 0; i < N; i++) {
      const env = this.ae.next() * av * clamp(1 + vca, 0, 2); this.amp += (env - this.amp) * 0.35;
      for (let j = 0; j < 2; j++) {
        for (let q = 0; q < 5; q++) l[q] += (lv[q] - l[q]) * 0.002; this.w[0] += (W1 - this.w[0]) * 0.004; this.w[1] += (W2 - this.w[1]) * 0.004;
        const a1 = this.o1.next(d1, this.w[0], pw(this.w[0])); if (this.o1.wrapped >= 0) this.sub = -this.sub; this.ss = (this.ss || 0) + (this.sub - (this.ss || 0)) * 0.55;
        const a2 = this.o2.next(d2, this.w[1], pw(this.w[1]), p.sync && this.o1.wrapped >= 0 ? this.o1.wrapped : -1);
        let x = a1 * l[0] + this.ss * l[1] + a2 * l[2]; if (l[3] > 1e-5) { const n = rnd(), z = this.pk; z[0] = 0.997 * z[0] + n * 0.0295; z[1] = 0.97 * z[1] + n * 0.032; z[2] = 0.7 * z[2] + n * 0.05; x += (z[0] + z[1] + z[2] + n * 0.02) * 6 * l[3]; }
        if (l[4] > 1e-5) x += sat(this.fb * 3.2) * l[4] * 1.4; this.fb = x * 0.62; g += gs;
        let y = lad.next(x * 1.15, g, k, poles) * 1.25; if (dr > 0) { y *= pre; y = sat(y + 0.16 * dr * y * y); if (dr > 0.5) y = clamp(y * (1 + 1.6 * (dr - 0.5)), -1, 1); y *= post * 1.15; }
        h[this.hi] = y; this.hi = (this.hi + 1) % 12;
      }
      // every second sample, after a short low-pass
      const q = this.hi, z = (n) => h[(q + n) % 12]; const y = 0.0102 * (z(0) + z(10)) - 0.0616 * (z(2) + z(8)) + 0.3013 * (z(4) + z(6)) + 0.5002 * z(5);
      const v = y * this.amp; this.dc = v - this.dx + 0.9988 * this.dc; this.dx = v; L[i] = R[i] = this.dc * out;
    }
  }
  status() { return { step: this.step, lamps: [this.lamp1, this.lamp2], arp: this.arp.on && this.arp.t > 0, gate: this.gate, playing: this.gate && this.p.arpOn ? [...new Set(this.goal)] : null }; }
}
