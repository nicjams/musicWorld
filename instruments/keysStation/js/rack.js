// The instruments' sound: one audio worklet for each instrument that plays, live or for a song track.
import { KIT } from './kit/index.js';
import { Bank } from './sf2.js';
import { Nord } from './dsp/nord.js';
import { Modx } from './dsp/modx.js';
const NEEDS = { nord: (p) => Nord.prototype.needs.call(null, p), modx: (p) => Modx.prototype.needs.call(null, p) }, BANK = new URL('../../../vendor/generaluser-gs.sf2', import.meta.url);
const plain = (x) => JSON.parse(JSON.stringify(x));

/** One playing instrument. */
export class Voice {
  constructor(rack, id, out) {
    this.rack = rack; this.id = id; this.gain = rack.ctx.createGain(); this.gain.connect(out || rack.out); this.have = new Set(); this.sent = new Set(); this.status = {}; this.last = 0;
    this.node = new AudioWorkletNode(rack.ctx, KIT[id] ? 'keys-' + id : 'keys', { processorOptions: { kind: id }, numberOfInputs: 0, outputChannelCount: [2] }); this.node.connect(this.gain); this.node.port.onmessage = ({ data }) => { this.status = data; this.onstatus?.(data); }; this.node.onprocessorerror = () => { this.broken = true; console.error(id, 'stopped sounding'); };
  }
  send(m) { this.node.port.postMessage(m); }
  /** The recorded waves a sound needs, once each. */
  waves(p) { for (const w of this.rack.needs(this.id, p)) if (!this.sent.has(w)) { if (!this.rack.bank) return false; this.sent.add(w); this.send({ k: 'wave', wave: this.rack.bank.wave(w, this.have) }); } return true; }
  load(p, t) { this.p = p; this.waves(p); this.send({ k: 'load', p: plain(p), t }); }
  system(sys) { for (const [k, v] of Object.entries(sys)) this.send({ k: 'ctl', c: 'sys.' + k, v }); }
  end() { this.send({ k: 'end' }); this.gain.gain.setTargetAtTime(0, this.rack.ctx.currentTime, 0.01); setTimeout(() => { this.node.disconnect(); this.gain.disconnect(); }, 80); }
}

export class Rack {
  /** ctx and out: the page's audio; the live instruments and the song share them. */
  constructor() { this.ctx = null; this.live = new Map(); this.devs = new Map(); this.engines = {}; this.state = 'idle'; }
  needs(id, p) { const f = NEEDS[id] || this.engines[id]?.prototype.needs; return f ? f.call(null, p) : []; }
  start(ctx, out) {
    return this.starting ||= (async () => {
      this.state = 'loading'; this.onstate?.(); this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = 0.45; this.out.connect(out || ctx.destination);
      this.fetching = fetch(BANK).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then((b) => { this.bank = new Bank(b); for (const v of this.all()) if (v.p) v.waves(v.p); }).catch((e) => console.warn('No sampled sounds:', e));
      await ctx.audioWorklet.addModule(new URL('./dsp/processor.js', import.meta.url)); this.state = 'ready'; this.onstate?.(); for (const [id, d] of this.devs) await this.plug(id, d); return true;
    })().catch((e) => { console.error(e); this.state = 'failed'; this.onstate?.(); return false; });
  }
  *all() { yield* this.live.values(); if (this.song) yield* this.song.values(); }
  /** Make an instrument playable: its worklet, then its voice. */
  async plug(id, dev, Engine) {
    this.devs.set(id, dev); if (Engine) this.engines[id] = Engine; if (this.state !== 'ready') return; await this.module(id); if (this.live.has(id)) return; const v = new Voice(this, id); this.live.set(id, v); v.onstatus = (s) => { if (!this.busy?.(dev) || dev.held.size) dev.status = s; }; v.system(dev.sys); v.load(dev.p); this.level(dev); v.send({ k: 'bpm', v: this.bpm || 120 });
  }
  module(id) { return KIT[id] ? (this.mods ||= {})[id] ||= this.ctx.audioWorklet.addModule(new URL(`./kit/${id}/worklet.js`, import.meta.url)) : Promise.resolve(); }
  unplug(id) { this.live.get(id)?.end(); this.live.delete(id); this.devs.delete(id); }
  // ---------------------------------------------------------------- what an instrument asks for
  *of(d) { const v = this.live.get(d.id); if (v) yield v; if (this.song) for (const q of this.song.values()) if (q.dev === d) yield q; }      // with the song parts that follow its panel
  load(d, p) { for (const v of this.of(d)) v.load(p); } set(d, path, x) { for (const v of this.of(d)) { v.p = d.p; if (/sel$|\.w$|\.on$|wave|source|model/i.test(path)) v.waves(d.p); v.send({ k: 'set', path, v: x }); } }
  note(d, n, v) { this.live.get(d.id)?.send(v ? { k: 'on', n, v } : { k: 'off', n }); }
  /** A finger or hand on something without keys: pitch in semitones (MIDI, fractional), y 0..1, z 0..1; z = 0 lifts it. */
  touch(d, n, pitch, y, z) { this.live.get(d.id)?.send({ k: 'touch', n, pitch, y, z }); }
  ctl(d, c, v) { for (const q of this.of(d)) if (q === this.live.get(d.id) || c.startsWith('sys.')) q.send({ k: 'ctl', c, v }); }
  flush(d) { this.live.get(d.id)?.send({ k: 'flush' }); } seq(d, v) { for (const q of this.of(d)) q.send({ k: 'seq', v: plain(v) }); } sw(d, n, v) { for (const q of this.of(d)) q.send({ k: 'sw', n, v }); }
  steps(d, v) { for (const q of this.of(d)) q.send({ k: 'steps', v: plain(v) }); } tempo(v) { this.bpm = v; for (const q of this.all()) q.send({ k: 'bpm', v }); }
  level(d) { const x = this.live.get(d.id); if (x) x.gain.gain.setTargetAtTime(d.muted ? 0 : d.id === 'modx' ? d.sget('master', 100) / 100 : 1, this.ctx.currentTime, 0.01); }
}
