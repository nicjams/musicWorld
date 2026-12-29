import {Resonance} from './resonance.js';
import {Electronic} from './electronic.js';
// Everybody's sound. Players of Keys Station's instruments use its engines; guitars and basses use plucked strings. Others play the GeneralUser GS sound bank
// through one synthesizer, each on a channel with an output of its own, so that everyone has an amp.
import { VENDOR } from '../../instruments/lilyGuitar/web/js/gp.js';
import { Rack, Voice } from '../../instruments/keysStation/js/rack.js';
import { KIT, loadKit } from '../../instruments/keysStation/js/kit/index.js';
import { fits } from '../../instruments/keysStation/js/choose.js';
import { Bass } from './bass.js';
import { Guitar } from './guitar.js';
import { Amp } from './amp.js';

const BASE = { drums: 0.95, bass: 1.05, strings: 0.9, bowed: 0.85, winds: 0.8, brass: 0.75, voice: 0.8, keys: 0.9, mallets: 0.9 }, OLD = ['modx', 'moog', 'nord', 'virus'];
// how loud everybody should come out while playing at medium strength, in dB; struck things are quieter on average for the same effect
const AIM = { drums: -22, bass: -19, strings: -21, bowed: -21, winds: -20, brass: -20, voice: -20, keys: -21, mallets: -23 };
const LIKE = { chords: 4, pad: 89, lead: 81, bass: 38 };      // when a synthesizer needs a sound for what it is asked to do

export class Sound {
  constructor() { this.voices = new Map(); this.free = Array.from({ length: 16 }, (_, i) => i); this.volume = 1; try { this.known = JSON.parse(localStorage.getItem('musicWorld.public.levels')) || {}; } catch { this.known = {}; } }
  /** ctx: the room's audio; bus: its input, dry and echo. */
  start(ctx, bus) { return this.starting ||= (async () => { this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = 0.9; this.out.connect(bus); this.rack = new Rack(); this.rack.start(ctx, this.out); return true; })(); }
  /** The shared synthesizer, the first time somebody needs it. */
  bank() { return this.banking ||= (async () => { const { ctx } = this, [{ WorkletSynthesizer }, bytes] = await Promise.all([import(new URL('spessasynth.js', VENDOR).href), fetch(new URL('generaluser-gs.sf2', VENDOR)).then((r) => { if (!r.ok) throw new Error('sound bank: HTTP ' + r.status); return r.arrayBuffer(); }), ctx.audioWorklet.addModule(new URL('spessasynth-processor.js', VENDOR))]); const s = new WorkletSynthesizer(ctx, { eventsEnabled: false }); await s.isReady; await s.soundBankManager.addSoundBank(bytes, 'GeneralUser GS'); const dead = ctx.createGain(); dead.gain.value = 0; s.connect(dead); dead.connect(ctx.destination); return (this.synth = s); })(); }
  /** Give a player a voice. who: { id, instrument, info, tone, roles }. */
  async join(who, { x = 0, bpm = 100 } = {}) {
    this.leave(who.id); const { info, tone = {} } = who, v = { id: who.id, who, amp: new Amp(this.ctx, tone, info.family, this.out, bpm), last: null, until: 0, db: 0, soft: [], heard: 0 }; this.voices.set(who.id, v); v.gain = (BASE[who.roles?.[0] === 'bass' ? 'bass' : info.family] || 0.85) * (who.gain ?? 1); v.amp.place(x, v.gain);
    const { guitar, bass } = info.sound;
    if(info.sound.ambient){
      v.patch=info.sound.ambient;
      v.engine=new Resonance(this.ctx,v.amp.in,v.patch);
    } else if (info.sound.electronic) {
      v.patch = info.sound.electronic;
      v.engine = new Electronic(this.ctx, v.amp.in, v.patch);
      this.recall(v);
    } else if (guitar || bass) {
      v.engine = bass ? new Bass(this.ctx, v.amp.in, bass, tone, who.habits)
        : new Guitar(this.ctx, v.amp.in, guitar, tone);
      // Feed the existing pedals at the same level as the bank, then compensate after the amp.
      v.engine.input.gain.value *= 0.25;
      const drive = Math.max(tone.drive || 0, (tone.fuzz || 0) * 1.1);
      v.db = 12 - (drive > 0.08 ? Math.min(22, 36 * drive) : 0);
      v.amp.trim.gain.value = 10 ** (v.db / 20);
      v.patch = bass ? 'bass-' + v.engine.style : 'pluck-' + guitar + '-' + (tone.guitar || tone.gm || 'default');
      this.recall(v);
    }
    else if (info.sound.kit) { const k = info.sound.kit; v.kit = k; const old = OLD.includes(k), data = old ? await import(`../../instruments/keysStation/js/synths/${k}.js`) : null, kit = old ? null : await loadKit(k), D = data || kit.data; await this.rack.starting; if (kit) this.rack.engines[k] = kit.Engine; await this.rack.module(k); if (this.voices.get(who.id) !== v) return null; const dev = old ? { LEVELS: (await import('../../instruments/keysStation/js/synths/levels.js')).LEVELS[k] } : D; v.data = D; v.levels = dev.LEVELS || {}; v.box = new Voice(this.rack, k, v.amp.in); this.patch(who.id, who.patch ?? this.guess(v)); this.rack.live.set(who.id, v.box); this.recall(v); }
    else { const s = await this.bank(); if (this.voices.get(who.id) !== v) return null; v.ch = this.free.shift(); if (v.ch === undefined) throw new Error('more than sixteen players'); s.connectChannel(v.amp.in, v.ch); s.midiChannels[v.ch].setDrums(!!info.sound.drums); this.program(v, tone.gm ?? info.sound.gm); this.cc(v, 101, 0); this.cc(v, 100, 0); this.cc(v, 6, 12); this.cc(v, 7, 110); this.cc(v, 91, 0); this.cc(v, 93, 0); v.db = 13; v.amp.trim.gain.value = 10 ** (13 / 20); this.recall(v); }
    if (this.voices.get(who.id) !== v) return null;
    for (const [m, velocity] of v.pendingKeys || []) this.live(who.id, m, velocity);
    delete v.pendingKeys;
    return v;
  }
  program(v, n) { v.gm = n; this.synth.programChange(v.ch, n); }
  guess(v) { const role = v.who.roles?.[0] || 'chords', name = { steinway: 'piano', rhodes: 'rhodes', hammond: 'organ' }[v.kit] || ''; return OLD.includes(v.kit) ? fits(v.kit, v.data, LIKE[role] ?? 4, name) : 0; }
  patches(id) { const v = this.voices.get(id); return v?.data ? v.data.patches.map((p, i) => ({ i, name: p.name, cat: p.cat })) : []; }
  patch(id, i) { const v = this.voices.get(id), p = v?.data.patches[i]; if (!p) return; v.patch = i; v.box.load(JSON.parse(JSON.stringify({ ...p.p, trim: v.levels[p.name] ?? p.p.trim ?? 1 }))); }
  cc(v, c, x, at) { this.synth.controllerChange(v.ch, c, Math.round(x), at === undefined ? undefined : { time: at }); }
  leave(id) { const v = this.voices.get(id); if (!v) return; this.voices.delete(id); v.engine?.hush(); if (v.box) { v.box.end(); this.rack.live.delete(id); } if (v.ch !== undefined) { this.synth.controllerChange(v.ch, 120, 0); this.synth.disconnectChannel(v.amp.in, v.ch); this.free.unshift(v.ch); } setTimeout(() => v.amp.dispose(), 200); }
  key(v) { return `${v.who.id}|${v.who.instrument}|${v.gm ?? v.patch}`; } learn(v) { this.known[this.key(v)] = +v.db.toFixed(1); try { localStorage.setItem('musicWorld.public.levels', JSON.stringify(this.known)); } catch { /* a private window */ } } recall(v) { const db = this.known[this.key(v)]; if (db === undefined) return; v.db = db; v.heard = 30; v.amp.trim.gain.value = 10 ** (db / 20); }
  /** Every voice listens to itself and settles at the loudness it ought to have: sounds and amps differ by 25 dB. */
  balance() { const now = this.ctx?.currentTime, b = (this.buf ||= new Float32Array(16384)); for (const v of this.voices.values()) { if(v.who.info.sound.ambient)continue; while (v.soft.length && v.soft[0].t < now - 0.45) v.soft.shift(); const l = v.soft.filter((x) => x.t < now); if (!l.length) continue; v.amp.ear.getFloatTimeDomainData(b); let e = 0; for (let i = 0; i < b.length; i++) e += b[i] * b[i]; const db = 10 * Math.log10(e / b.length + 1e-12); if (db < -75) continue; const loud = l.reduce((a, x) => a + x.v, 0) / l.length, few = Math.min(0, 10 * Math.log10(l.reduce((a, x) => a + Math.min(0.4, x.d), 0) / 0.4)), want = (AIM[v.who.roles?.[0] === 'bass' ? 'bass' : v.who.info.family] ?? -21) + 14 * Math.log10(loud / 0.55) + 0.7 * few; v.heard++; v.db += Math.max(-4, Math.min(4, (want - db - v.db))) * Math.max(0.07, 0.8 / v.heard ** 0.5); v.db = Math.max(-24, Math.min(28, v.db)); if (v.heard % 25 === 0) this.learn(v); v.amp.trim.gain.setTargetAtTime(10 ** (v.db / 20), now, 0.15); } }
  /** One note at an exact time. n: from the band, with bends, slides and so on; sec: seconds a beat. */
  play(id, n, at, sec) {
    const v = this.voices.get(id); if (!v) return; const now = this.ctx.currentTime; at = Math.max(at, now + 0.002); const d = Math.max(0.03, n.d * sec), vel = Math.max(1, Math.min(127, Math.round(127 * n.v ** 0.85))), { info } = v.who, m = Math.round(n.m); v.amp.note(at, n.v); v.soft.push({ t: at, v: n.v, d }); if (v.soft.length > 400) v.soft.shift();
    if (v.engine) { v.engine.play(m, n, at, d); return; }
    if (v.box) { const b = v.box, bend = v.data && info.voices === 1 && (n.art === 'slide' || n.art === 'bend'); b.send({ k: 'on', n: m, v: n.v, t: at }); b.send({ k: 'off', n: m, t: at + d * (info.hold ? 1 : 0.98) }); void bend; if (n.art === 'vib' && info.hold) { b.send({ k: 'ctl', c: 'mod', v: 0, t: at }); b.send({ k: 'ctl', c: 'mod', v: 0.35, t: at + Math.min(0.3, d * 0.5) }); b.send({ k: 'ctl', c: 'mod', v: 0, t: at + d }); } if (n.swell && v.kit === 'hammond') for (let i = 0; i <= 6; i++) b.send({ k: 'ctl', c: 'expr', v: 0.5 + 0.5 * i / 6, t: at + d * i / 8 }); return; }
    const s = this.synth, ch = v.ch, o = { time: at }; if (v.ch === undefined || !s) return; if (n.drum) { s.noteOn(ch, m, vel, o); s.noteOff(ch, m, { time: at + Math.max(0.05, d) }); return; }
    const key = m + (info.sound.up || 0) + (n.art === 'harm' ? 12 : 0), wheel = (semi, t) => s.pitchWheel(ch, Math.max(0, Math.min(16383, Math.round(8192 + 8192 * semi / 12))), { time: t }), solo = !n.under && (info.voices === 1 || at > v.until - 0.02);
    if (solo) { if (n.art === 'bend') { const from = n.from ?? -2, T = Math.min(0.16, d * 0.45); for (let i = 0; i <= 8; i++) { const u = i / 8; wheel(from * (1 - u * u * (3 - 2 * u)), at + T * u); } } else if (n.art === 'slide' && v.last !== null && Math.abs(v.last - m) < 8) { const T = Math.min(0.07, d * 0.4); for (let i = 0; i <= 5; i++) wheel((v.last - m) * (1 - i / 5), at + T * i / 5); } else if (v.bent) wheel(0, at - 0.001); v.bent = n.art === 'bend' || n.art === 'slide'; }
    if (n.art === 'vib' && solo && d > 0.35) { this.cc(v, 1, 0, at); this.cc(v, 1, info.family === 'winds' || info.family === 'brass' ? 40 : 62, at + Math.min(0.35, d * 0.4)); this.cc(v, 1, 0, at + d); } if (n.swell && info.hold) { const k = Math.max(4, Math.min(14, Math.round(d * 6))); for (let i = 0; i <= k; i++) this.cc(v, 11, 127 * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.85 * i / k)) ** 0.7), at + d * i / k); v.swelled = true; } else if (v.swelled) { this.cc(v, 11, 127, at); v.swelled = false; }
    s.noteOn(ch, key, n.art === 'mute' ? Math.round(vel * 0.8) : vel, o); s.noteOff(ch, key, { time: at + (n.art === 'mute' ? Math.min(d, 0.07) : d) }); if (!n.under) v.last = m; v.until = Math.max(v.until, at + d);
  }
  /** Notes from a person at the keyboard: down and up as they come. */
  live(id, m, v, on = true) { const x = this.voices.get(id); if (!x) return;
    // A keyboard module or sound bank can still be loading when the first key goes down.
    if (!x.engine && !x.box && x.ch === undefined) {
      if (on) (x.pendingKeys ||= new Map()).set(m, v);
      else x.pendingKeys?.delete(m);
      return;
    }
    const t = this.ctx.currentTime; if (x.engine) x.engine.live(m, v, on); else if (x.box) x.box.send(on ? { k: 'on', n: m, v } : { k: 'off', n: m }); else if (on) this.synth.noteOn(x.ch, m + (x.who.info.sound.up || 0), Math.round(127 * v)); else this.synth.noteOff(x.ch, m + (x.who.info.sound.up || 0)); if (on) x.amp.note(t, v); }
  tempo(bpm) { for (const v of this.voices.values()) v.amp.tempo(bpm); for (const v of this.voices.values()) v.box?.send({ k: 'bpm', v: bpm }); }
  hush() { for (const v of this.voices.values()) { v.pendingKeys?.clear(); if (v.engine) v.engine.hush(); else if (v.box) { v.box.send({ k: 'flush' }); } else if (v.ch !== undefined) { this.synth.controllerChange(v.ch, 120, 0); this.synth.pitchWheel(v.ch, 8192); } } }
  mix(id, x, g) { const v = this.voices.get(id); if (v) v.amp.place(x, v.gain * g); }
}
void KIT;
