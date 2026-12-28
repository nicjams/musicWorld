// The audio thread: one instrument, played from a list of timed events.
import { Host } from './common.js';
export function register(name, make) {
  registerProcessor(name, class extends AudioWorkletProcessor {
    constructor({ processorOptions: o }) {
      super(); this.host = new Host(make(o.kind, sampleRate)); this.t = 0; this.ready = false; this.live = true;
      this.port.onmessage = ({ data: m }) => {
        const h = this.host, e = h.e; if (m.k === 'wave') { e.store.add(m.wave); return; } if (m.k === 'flush') { h.flush(); return; } if (m.k === 'end') { this.live = false; return; } if (m.k === 'bpm') { e.bpm = m.v; return; } if (m.k === 'seq') { e.p.seq = m.v; return; } if (m.k === 'steps') { e.p.steps = m.v; e.changed('arpPat'); return; }
        if (m.k === 'sw') { e[m.n] = m.v; return; } if (m.k === 'load') this.ready = true; if (m.t === undefined) m.t = 0; h.push(m);
      };
    }
    process(_, [out]) {
      if (!this.live) return false; if (!this.ready || !out[0]) return true; const L = out[0], R = out[1] || (this.r ||= new Float32Array(L.length)); this.host.process(L, R, currentTime);
      if ((this.t += L.length) >= sampleRate / 30) { this.t = 0; const s = this.host.e.status(); s.peak = this.host.peak; this.host.peak *= 0.6; if (this.host.sick) s.sick = this.host.sick; this.port.postMessage(s); } return true;
    }
  });
}
