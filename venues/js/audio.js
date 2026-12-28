// The house band, synthesized live, and the sound of the room: an impulse response is generated for each venue from its
// reverberation time and size, and the balance of direct to reverberant sound follows where you stand.
import { rng } from './tex.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12), pick = (r, a) => a[(r() * a.length) | 0];

export const STYLES = {
  jam: { name: 'Jam band', bpm: 104 }, rock: { name: 'Arena rock', bpm: 124 }, blues: { name: 'Slow-burn blues', bpm: 92, swing: 0.32 }, jazz: { name: 'Jazz quintet', bpm: 138, swing: 0.3 }, folk: { name: 'String band', bpm: 112 },
  strings: { name: 'Orchestra: canon', bpm: 58 }, piano: { name: 'Piano: Bach, Prelude in C', bpm: 66 }, cello: { name: 'Cello: Bach, Suite No. 1 (opening)', bpm: 66 }, space: { name: 'Slow drift', bpm: 72 },
};

export class Sound {
  constructor() { this.on = false; this.style = 'jam'; this.vol = 0.8; this.t0 = performance.now() / 1000; this.kicks = []; this.bands = { x: 0.2, y: 0.2, z: 0.2, w: 0.2 }; this.r = rng((Math.random() * 1e9) | 0); this.room = { rt: [1.5, 1.4, 1], v: 5000, near: 8 }; this.buf = new Map(); }
  get bpm() { return STYLES[this.style].bpm; }
  init() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.lim = c.createDynamicsCompressor(); this.lim.threshold.value = -10; this.lim.ratio.value = 5; this.master = G(this.vol, this.lim); this.lim.connect(c.destination); this.an = c.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = 0.75; this.fft = new Uint8Array(512); this.lim.connect(this.an);
    this.pan = c.createStereoPanner(); this.air = c.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 16000; this.dry = G(0.8, this.air); this.air.connect(this.pan); this.pan.connect(this.master); this.wet = G(0.5, this.master); this.pre = c.createDelay(0.5); this.conv = c.createConvolver(); this.pre.connect(this.conv); this.conv.connect(this.wet);
    this.bus = G(1); this.bus.connect(this.dry); this.bus.connect(this.pre); const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    // drive for the lead guitar
    this.fz = c.createWaveShaper(); const w = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; w[i] = Math.tanh(3.2 * x); } this.fz.curve = w; this.fzo = c.createBiquadFilter(); this.fzo.type = 'lowpass'; this.fzo.frequency.value = 3400; this.fz.connect(this.fzo); this.fzo.connect(G(0.3, this.bus));
    // audience murmur and cheers
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6; this.crowdG = G(0, this.pre); s.connect(f); f.connect(this.crowdG); this.crowdG.connect(G(0.35, this.master)); s.start(); this.impulse();
  }
  setRoom(room) { this.room = room; if (this.c) this.impulse(); }
  setStyle(s) { if (this.style === s) return; const b = this.beat(); this.style = s; this.rebase(b); }
  rebase() { if (this.on) { this.t0 = this.c.currentTime + 0.12; this.step = 0; } else this.t0 = performance.now() / 1000; this.kicks = []; this.mem = {}; }
  impulse() {
    const { rt, v } = this.room, c = this.c, sr = c.sampleRate, T = Math.max(0.25, Math.max(...rt)), n = Math.floor(sr * Math.min(7, T * 1.15)), b = c.createBuffer(2, n, sr), r = rng(5), mfp = Math.min(60, 0.7 * Math.cbrt(v)); // mean free path sets how sparse the first echoes are
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l1 = 0, l2 = 0, e = 0; const kl = Math.exp(-6.91 / (rt[0] * sr)), km = Math.exp(-6.91 / (rt[1] * sr)), kh = Math.exp(-6.91 / (rt[2] * sr)); let gl = 1, gm = 1, gh = 1, ta = mfp / 343; for (let i = 0; i < n; i++) { const x = r() * 2 - 1; l1 += 0.045 * (x - l1); l2 += 0.42 * (x - l2); const build = Math.min(1, i / (sr * ta * 2.2)); d[i] = (l1 * 3.2 * gl + (l2 - l1) * gm + (x - l2) * 0.6 * gh) * build * build; gl *= kl; gm *= km; gh *= kh; }
      for (let k = 0; k < 14; k++) { const t = ta * (0.35 + 0.33 * k * (0.8 + 0.4 * r())), i = Math.floor(t * sr); if (i < n - 8) for (let j = 0; j < 8; j++) d[i + j] += (r() < 0.5 ? -1 : 1) * 1.7 * Math.exp(-6.91 * t / rt[1]) / (1 + 0.35 * k) * (1 - j / 8); } for (let i = 0; i < n; i++) e += d[i] * d[i]; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g * 0.8; }
    this.conv.normalize = false; this.conv.buffer = b; this.pre.delayTime.value = Math.min(0.12, 0.25 * mfp / 343);
  }
  async play() { if (!this.c) this.init(); await this.c.resume(); this.on = true; this.master.gain.setTargetAtTime(this.vol, this.c.currentTime, 0.05); this.rebase(); this.cheer(0.8); clearInterval(this.iv); this.iv = setInterval(() => this.sched(), 40); }
  stop() { this.on = false; clearInterval(this.iv); this.master?.gain.setTargetAtTime(0, this.c.currentTime, 0.15); this.t0 = performance.now() / 1000; this.kicks = []; setTimeout(() => { if (!this.on) this.c?.suspend(); }, 900); }
  volume(v) { this.vol = v; if (this.on) this.master.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  now() { return this.on ? this.c.currentTime : performance.now() / 1000; }
  beat() { return Math.max(0, (this.now() - this.t0) * this.bpm / 60); }
  /** Build-up and release over 32 bars. */
  energy() { const b = this.beat() / 128 % 1, s = this.style; if (s === 'piano' || s === 'cello' || s === 'strings') return 0.25 + 0.3 * b; if (s === 'space') return 0.3 + 0.3 * Math.sin(b * 6.28) ** 2; return 0.3 + 0.7 * Math.min(1, b * 1.12) ** 1.4; }
  kick() { const t = this.now(); if (!this.on) { const b = this.beat() % 1; return ['piano', 'cello', 'strings', 'space'].includes(this.style) ? 0.3 * Math.exp(-b * 3) : Math.exp(-b * 5); } while (this.kicks.length > 1 && this.kicks[1] <= t) this.kicks.shift(); return this.kicks.length && this.kicks[0] <= t ? Math.exp(-(t - this.kicks[0]) * 8) : 0; }
  cheer(a = 1) { if (!this.on || !this.crowd) return; const g = this.crowdG.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.16 * a * this.crowd, t, 0.4); g.setTargetAtTime(0.012 * this.crowd, t + 2.2, 1.4); }
  /** Listener: distance to the band and its angle to the right of where you look. */
  hear(dist, side) { if (!this.on) return; const { rt, v, near } = this.room, t = this.c.currentTime, rc = 0.057 * Math.sqrt(v / Math.max(0.2, rt[1])) * 3.2, d = Math.max(1.5, dist), dry = Math.min(1.1, near / (near * 0.35 + d)); this.dry.gain.setTargetAtTime(dry * 0.85, t, 0.1); this.wet.gain.setTargetAtTime(Math.min(1.1, 0.62 * near / rc) * (this.room.wet ?? 1), t, 0.1); this.air.frequency.setTargetAtTime(18000 / (1 + d / 60), t, 0.1); this.pan.pan.setTargetAtTime(side * Math.min(0.7, 6 / d), t, 0.1); this.an.getByteFrequencyData(this.fft); const a = (i, j) => { let s = 0; for (let k = i; k < j; k++) s += this.fft[k]; return s / (j - i) / 255; }; this.bands.x = a(1, 5); this.bands.y = a(5, 16); this.bands.z = a(16, 60); this.bands.w = a(60, 200) * 1.5; }

  sched() {}
}
