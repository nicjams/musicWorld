// The show: turns the band's bars into time. Each bar is thought up less than half a second before it sounds, so that
// whatever a person plays or asks for is heard by the band almost at once.
const AHEAD = 0.42;
// a clock of its own: browsers slow the page's timers down as soon as its window is not in front
const ticker = (f) => { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 40)'], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const i = setInterval(f, 40); return () => clearInterval(i); } };

export class Show {
  /** sound: Sound; on: { bar(state, at), note(n, at), cue(c, at), say(text), over() } */
  constructor(sound, on) { this.sound = sound; this.on = on; this.band = null; this.playing = false; this.queue = []; this.notes = new Map(); this.bars = []; this.ticks = 0; this.idle = performance.now() / 1000; }
  get ctx() { return this.sound.ctx; } now() { return this.ctx ? this.ctx.currentTime - (this.ctx.outputLatency || 0) * 0.8 : performance.now() / 1000; }
  play(band) { this.stop(true); this.band = band; this.playing = true; this.next = this.ctx.currentTime + 0.25; this.bars = []; this.halt = ticker(() => this.think()); this.think(); }
  stop(quiet) { this.halt?.(); if (this.playing && !quiet) this.sound.hush(); this.playing = false; this.queue = []; this.notes.clear(); this.bars = []; }
  think() {
    if (++this.ticks % 9 === 0) this.sound.balance(); const now = this.ctx.currentTime; if (this.next < now - 0.4 && !this.band.done) this.next = now + 0.1;            // the computer slept: go on from here
    while (this.playing && this.next < now + AHEAD) {
      if (this.band.done) { if (now > this.next + 1.2) { const b = this.band; this.playing = false; this.halt(); this.on.over(b); } return; } let b; try { b = this.band.bar(); } catch (e) { console.error(e); this.band.done = true; return; } const sec = 60 / b.bpm, t0 = this.next, bar = { parts: b.notes, t: t0, sec, beats: b.beats, at: b.t0, bpm: b.bpm, energy: b.state.energy, state: b.state }; if (Math.abs((this.bpm || 0) - b.bpm) > 1) { this.bpm = b.bpm; this.sound.tempo(b.bpm); }
      for (const n of b.notes) { const at = t0 + (n.at - b.t0) * sec, d = n.d * sec; this.sound.play(n.who, n, at, sec); let l = this.notes.get(n.who); if (!l) this.notes.set(n.who, (l = [])); const x = { t: at, d, m: n.m, v: n.v, art: n.art, drum: n.drum }; l.push(x); this.queue.push({ at, f: () => this.on.note(n, at) }); } for (const l of this.notes.values()) { l.sort((a, c) => a.t - c.t); while (l.length && l[0].t + l[0].d < now - 2.2) l.shift(); }
      this.bars.push(bar); while (this.bars.length > 6) this.bars.shift(); this.queue.push({ at: t0, f: () => this.on.bar(b.state, t0) }); b.say.forEach((s, i) => this.queue.push({ at: t0 + i * 0.35, f: () => this.on.say(s) })); for (const c of b.cues) this.queue.push({ at: t0 - 0.1, f: () => this.on.cue(c, t0) }); this.queue.sort((a, c) => a.at - c.at); this.next = t0 + b.beats * sec;
    }
  }
  /** Once a frame: whatever has just begun to sound. */
  tick() { const now = this.now(); while (this.queue.length && this.queue[0].at <= now) this.queue.shift().f(); }
  bar(now = this.now()) { let b = null; for (const x of this.bars) if (x.t <= now) b = x; return b || this.bars[0] || null; }
  beat() { const now = this.now(), b = this.bar(now); if (!this.playing || !b) return (performance.now() / 1000 - this.idle) * 1.3; return b.at + (now - b.t) / b.sec; }
  energy() { return this.playing ? this.bar()?.energy ?? 0.4 : 0.2; }
  /** A person's note, on the band's clock. */
  heard(m, v) { const b = this.bar(); if (!b) return null; const n = { t: b.at + (this.ctx.currentTime - b.t) / b.sec, d: 0.3, m, v }; this.band.hear?.(n); return n; }
}
