// Rotate a complex oscillator by one sample and attenuate it at the same time.
export function mode(out, rate, hz, amp, tau, phase) {
  const w = 2 * Math.PI * hz / rate, loss = Math.exp(-1 / (rate * tau));
  const c = Math.cos(w) * loss, s = Math.sin(w) * loss;
  let x = amp * Math.cos(phase), y = amp * Math.sin(phase);
  const end = Math.min(out.length, Math.ceil(rate * tau * Math.log(Math.abs(amp) / 0.0001)));
  for (let i = 0; i < end; i++) {
    out[i] += y;
    const next = x * c - y * s;
    y = y * c + x * s;
    x = next;
  }
}

// Per-note playback, pitch gestures and damping shared by guitars and basses.
export class PluckedStrings {
  constructor(ctx, profile, render) {
    this.ctx = ctx;
    this.p = profile;
    this.render = render;
    this.notes = new Set();
    this.held = new Map();
    this.input = ctx.createGain();
  }

  connect(output, resonances = []) {
    let end = this.input;
    for (const [hz, q, db] of resonances) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = hz;
      filter.Q.value = q;
      filter.gain.value = db;
      end = end.connect(filter);
    }
    end.connect(output);
  }

  play(midi, n, at, duration) {
    const { ctx, p } = this, src = ctx.createBufferSource(), gate = ctx.createGain();
    const mute = n.art === 'mute', d = mute ? Math.min(duration, 0.085) : duration;
    const rate = Math.min(32000, ctx.sampleRate);
    const buffer = ctx.createBuffer(1, Math.ceil(rate * Math.min(8, d + 0.32)), rate);
    this.render(buffer.getChannelData(0), rate, p, midi, n.v, n.art);
    src.buffer = buffer;
    src.connect(gate).connect(this.input);

    const slide = n.art === 'slide' && Math.abs(this.last - midi) < 8;
    const from = slide ? this.last - midi : n.art === 'bend' ? n.from ?? -2 : 0;
    const pitch = src.detune, stretch = (p.stretch ?? 8) * n.v;
    pitch.setValueAtTime(from * 100 + stretch, at);
    pitch.linearRampToValueAtTime(0, at + Math.min(slide ? 0.07 : from ? 0.16 : 0.044, d * 0.45));
    if (n.art === 'vib' && d > 0.3) {
      for (let t = 0.18; t < Math.min(8, d); t += 0.01)
        pitch.linearRampToValueAtTime(22 * Math.min(1, (t - 0.18) / 0.2) * Math.sin(33 * (t - 0.18)), at + t);
    }
    if (!n.under) this.last = midi;

    const note = { pitch, release: (time, tail = 0.026) => {
      gate.gain.cancelScheduledValues(time);
      if (time <= at) gate.gain.setValueAtTime(0, time);
      else gate.gain.setTargetAtTime(0, time, tail);
      src.stop(time + 7 * tail);
    } };
    this.notes.add(note);
    src.onended = () => {
      this.notes.delete(note);
      if (this.held.get(midi) === note) this.held.delete(midi);
      src.disconnect();
      gate.disconnect();
    };
    src.start(at);
    if (Number.isFinite(d)) note.release(at + d, mute ? 0.009 : p.release ?? 0.023);
    return note;
  }

  live(midi, v, on) {
    const now = this.ctx.currentTime;
    this.held.get(midi)?.release(now);
    this.held.delete(midi);
    if (on) this.held.set(midi, this.play(midi, { v }, now, Infinity));
  }

  hush() {
    for (const note of this.notes) note.release(this.ctx.currentTime, 0.004);
    this.held.clear();
    this.last = undefined;
  }
}
