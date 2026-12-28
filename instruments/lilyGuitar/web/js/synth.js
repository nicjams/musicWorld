// Sound and transport. Every track of the song plays through the GeneralUser GS SoundFont in
// SpessaSynth (an AudioWorklet); both are loaded from the local vendor directory.
//
// Events go to the worklet with exact time stamps a little ahead of the clock. They cannot be
// recalled once queued, so the synth channels come in two identical banks: a pause or seek mutes
// the bank in use, with whatever is still queued on it, and playing resumes on the other one
// after the song's state (programs, volumes, bend ranges) has been replayed into it.
import { VENDOR } from './gp.js';

const GAIN = 1.8;           // output level of the synth: a full band then peaks near 0.9 (measured)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Synth {
  constructor() {
    this.midiGain = 1;
    this.ctx = null; this.volume = 0.8;
    this.synth = null; this.audio = null; this.live = false;
    this.state = 'idle';     // 'idle' | 'loading' | 'ready' | 'failed'
    this.onstate = null;
    this.muted = new Set();  // track indices that stay silent
    this.levels = new Map();
    this.bank = 0;
    this.lastSched = [0, 0]; // latest event time queued on each bank
    this.chaseAt = [0, 0];   // when each bank's last state replay runs
    this.resumeAt = 0;       // nothing may sound before this
  }

  _state(s) { this.state = s; if (this.onstate) this.onstate(s); }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    this.master.connect(comp); comp.connect(ctx.destination);
    return ctx;
  }

  setMidiGain(v) {
    this.midiGain = v;
    if (this.out) this.out.gain.setTargetAtTime(GAIN * v, this.ctx.currentTime, .01);
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }

  /** Load the synthesizer and its sounds. Resolves true when ready, false if unavailable. */
  load() {
    if (this._loading) return this._loading;
    this._loading = (async () => {
      this._state('loading');
      try {
        const ctx = this.ensure();
        if (!ctx.audioWorklet) throw new Error('this browser has no AudioWorklet');
        const [{ WorkletSynthesizer }, response] = await Promise.all([
          import(new URL('spessasynth.js', VENDOR).href),
          fetch(new URL('generaluser-gs.sf2', VENDOR)),
          ctx.audioWorklet.addModule(new URL('spessasynth-processor.js', VENDOR)),
        ]);
        if (!response.ok) throw new Error(`sound bank: HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        const synth = new WorkletSynthesizer(ctx, { eventsEnabled: false });
        try {
          await synth.isReady;
          await synth.soundBankManager.addSoundBank(bytes, 'GeneralUser GS');
        } catch (e) { synth.destroy(); throw e; }
        const out = this.out = ctx.createGain(); out.gain.value = GAIN * this.midiGain;
        synth.connect(out); out.connect(this.master);
        this.synth = synth;
        if (this.audio) await this._allocate();
        this._state('ready');
        return true;
      } catch (e) {
        console.warn('Instrument sounds unavailable:', e);
        this._state('failed');
        return false;
      }
    })();
    return this._loading;
  }

  /** Give the synth a new song (the `audio` part of a parsed file). */
  async setSong(audio) {
    this.cut();
    this.live = false;
    this.audio = audio;
    this.levels.clear();
    if (this.synth) await this._allocate();
  }

  /** Two banks of synth channels, one channel per voice of every logical channel. */
  async _allocate() {
    const s = this.synth, audio = this.audio;
    const total = audio.channels.reduce((n, c) => n + c.subs, 0);
    for (let i = s.midiChannels.length; i < 2 * total; i++) s.addNewChannel();
    for (let i = 0; s.midiChannels.length < 2 * total && i < 250; i++) await sleep(20);
    if (this.audio !== audio) return;                       // another song arrived meanwhile
    if (s.midiChannels.length < 2 * total) throw new Error('could not create the instrument channels');
    let next = 0;
    this.map = [0, 1].map(() => audio.channels.map((c) => Array.from({ length: c.subs }, () => {
      s.midiChannels[next].setDrums(c.drums);
      return next++;
    })));
    this.flat = this.map.map((bank) => bank.flat());
    for (const ch of [...this.flat[0], ...this.flat[1]]) s.controllerChange(ch, 11, 0);
    this.bank = 0; this.lastSched = [0, 0]; this.chaseAt = [0, 0]; this.resumeAt = 0;
    this.live = true;
  }

  /** Silence everything, including what is already queued in the worklet. */
  cut() {
    this.rig?.cut();
    if (!this.live) return;
    const s = this.synth, now = this.ctx.currentTime, old = this.bank;
    s.stopAll(true);
    for (const ch of this.flat[old]) s.controllerChange(ch, 11, 0);
    if (this.chaseAt[old] > now) {                          // a queued state replay would unmute it again
      for (const ch of this.flat[old]) s.controllerChange(ch, 11, 0, { time: this.chaseAt[old] + 0.0003 });
    }
    this.bank = 1 - old;
    // the other bank may still have stale events queued from the cut before last
    this.resumeAt = Math.max(now, this.lastSched[this.bank], this.chaseAt[this.bank]) + 0.01;
  }

  /** Bring the bank in use to the song's state at `pos` seconds: programs, volumes, effects. */
  chase(pos) {
    if (!this.live) return;
    const s = this.synth, bank = this.map[this.bank];
    const t = Math.max(this.ctx.currentTime, this.resumeAt) + 0.001, o = { time: t };
    this.audio.channels.forEach((c, i) => {
      for (const ch of bank[i]) {
        s.controllerChange(ch, 120, 0, o);                  // all sound off: stragglers from before
        s.controllerChange(ch, 64, 0, o);
        s.pitchWheel(ch, 8192, o);
        s.programChange(ch, c.program, o);
        c.expression = 127;
        s.controllerChange(ch, 11, Math.round(127 * this.level(c.track)), o);
      }
    });
    for (const e of this.audio.events) {
      if (e.t > pos) break;
      if (e.k === 'cc') this.control(e, bank[e.c], o);
      else if (e.k === 'pc') for (const ch of bank[e.c]) s.programChange(ch, e.a, o);
    }
    this.chaseAt[this.bank] = t;
    this.lastSched[this.bank] = Math.max(this.lastSched[this.bank], t);
    this.resumeAt = t + 0.001;
  }

  control(e, chans, options) {
    const c = this.audio.channels[e.c];
    if (e.a === 11) c.expression = e.b;
    const value = e.a === 11 ? Math.round(e.b * this.level(c.track)) : e.b;
    for (const ch of chans) this.synth.controllerChange(ch, e.a, value, options);
  }

  /** Queue one song event for audio time `when`. */
  send(e, when) {
    if (!this.live) return;
    if (this.rig?.send(e,when,this.audio.channels[e.c])) return;
    const s = this.synth, chans = this.map[this.bank][e.c];
    if (e.k === 'on') {
      if (when < this.resumeAt || this.muted.has(this.audio.channels[e.c].track)) return;
      s.noteOn(chans[e.sub], e.a, e.b, { time: when });
    } else {
      when = Math.max(when, this.resumeAt);
      const o = { time: when };
      if (e.k === 'off') s.noteOff(chans[e.sub], e.a, o);
      else if (e.k === 'pw') s.pitchWheel(chans[e.sub], e.a, o);
      else if (e.k === 'cc') this.control(e, chans, o);
      else if (e.k === 'pc') for (const ch of chans) s.programChange(ch, e.a, o);
    }
    if (when > this.lastSched[this.bank]) this.lastSched[this.bank] = when;
  }

  // Scale expression separately from the volume and dynamics written in the score.
  level(track) { return this.muted.has(track) ? 0 : (this.levels.get(track) ?? 1); }

  setLevel(track, value) {
    this.levels.set(track, value);
    if (!this.live) return;
    this.audio.channels.forEach((c, i) => {
      if (c.track !== track) return;
      for (const ch of this.map[this.bank][i]) {
        this.synth.controllerChange(ch, 11, Math.round((c.expression ?? 127) * this.level(track)));
      }
    });
  }

  /** Stop the notes of one track now (when it is muted while playing). */
  hush(track) {
    if (this.rig?.activeTrack() === track) this.rig.cut();
    if (!this.live) return;
    this.audio.channels.forEach((c, i) => {
      if (c.track === track) for (const ch of this.map[this.bank][i]) this.synth.controllerChange(ch, 123, 0);
    });
  }
}

/** Transport: song time from the audio clock, with speed, seeking and event scheduling. */
export class Player {
  constructor(synth) {
    this.synth = synth;
    this.song = null; this.events = [];
    this.pos = 0; this.playing = false; this.speed = 1; this.mute = false;
    this._next = 0;
    this.onend = null;
    this.loop = null;        // { a, b }: play from a to b over and over
    this.onloop = null;      // called each time round
  }

  get duration() { return this.song ? this.song.duration : 0; }

  setSong(song) {
    this.pause();
    this.song = song; this.events = song.audio.events;
    this.pos = 0; this._next = 0;
  }

  _index(t) {
    const e = this.events; let lo = 0, hi = e.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (e[mid].t < t) lo = mid + 1; else hi = mid; }
    return lo;
  }

  _anchor() {
    const ctx = this.synth.ensure();
    this.synth.chase(this.pos);
    // song time `pos` falls on the moment the synth is ready to sound again
    this._ctxT0 = Math.max(ctx.currentTime, this.synth.resumeAt); this._pos0 = this.pos;
    this._next = this._index(this.pos - 1e-6);
    this.follow?.(true);
  }

  seek(t) {
    this.synth.cut();
    this.pos = Math.max(0, Math.min(t, this.duration + 0.5));
    if (this.playing) this._anchor();
  }

  play() {
    if (!this.song || this.playing) return;
    if (this.pos >= this.duration + 0.4) this.pos = 0;
    this.synth.ensure();
    this.playing = true; this._anchor();
  }

  pause() { this.playing = false; this.synth.cut(); this.follow?.(); }

  setSpeed(s) {
    if (s === this.speed) return;
    if (this.playing) { this.tick(); this.synth.cut(); }
    this.speed = s;
    if (this.playing) this._anchor();
  }

  /**
   * Call every animation frame. Returns the current song time. `ahead` is how far ahead of the
   * clock events are queued: longer when the frames stop coming (a background tab).
   */
  tick(ahead = 0.2) {
    if (!this.playing) return this.pos;
    const ctx = this.synth.ctx, was = this.pos;
    this.pos = this._pos0 + Math.max(0, ctx.currentTime - this._ctxT0) * this.speed;
    // round again when the end is passed (starting beyond it just plays on)
    const loop = this.loop && was < this.loop.b ? this.loop : null;
    if (loop && this.pos >= loop.b) {
      this.seek(loop.a);
      if (this.onloop) this.onloop();
      return this.pos;
    }
    this.follow?.();
    const horizon = Math.min(this.pos + ahead * this.speed, loop ? loop.b - 1e-4 : Infinity);
    const ev = this.events;
    while (this._next < ev.length && ev[this._next].t < horizon) {
      const e = ev[this._next++];
      if (this.mute && e.k === 'on') continue;
      this.synth.send(e, this._ctxT0 + (e.t - this._pos0) / this.speed);
    }
    if (this.pos > this.duration + 0.6) {
      this.playing = false; this.pos = this.duration + 0.6; this.synth.cut();
      if (this.onend) this.onend();
    }
    return this.pos;
  }
}
