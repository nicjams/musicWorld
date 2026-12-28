// What everybody can hear: the notes of the last bars, by whom, and what they add up to. Players only ever react to
// what is in here, so a person playing along is heard like anybody else.
import { mod } from './theory.js';

export class Room {
  constructor() { this.notes = []; this.cache = new Map(); }
  add(list) { this.notes.push(...list); this.notes.sort((a, b) => a.t - b.t); this.cache.clear(); }
  forget(before) { this.notes = this.notes.filter((n) => n.t + n.d > before); this.cache.clear(); }
  of(who, from, to) { return this.notes.filter((n) => (who === null || n.who === who) && n.t >= from - 1e-6 && n.t < to - 1e-6); }
  /** One player's (or with null everyone's) playing between two beats, in numbers. */
  hear(who, from, to) {
    const id = `${who}|${from}|${to}`, was = this.cache.get(id); if (was) return was; const l = this.of(who, from, to), n = l.length, span = Math.max(1e-6, to - from), out = { n, density: n / span, loud: 0, center: 60, top: 0, pcs: new Array(12).fill(0), slots: new Array(16).fill(0), long: 0, list: l };
    if (n) { let v = 0, p = 0, c = 0; for (const q of l) { v += q.v; if (!q.drum) { p += q.m; c++; out.pcs[mod(q.m)] += q.v * Math.min(2, q.d) ** 0.6; out.top = Math.max(out.top, q.m); } out.long += q.d; } out.loud = v / n; out.center = c ? p / c : 60; for (const q of l) { const k = Math.round((q.t - from) / span * 16) % 16; out.slots[k] = Math.max(out.slots[k], q.v); } }
    this.cache.set(id, out); return out;
  }
  /** How much two players' accents fall together, 0 to 1. */
  lock(a, b, from, to) { const x = this.hear(a, from, to).slots, y = this.hear(b, from, to).slots; let s = 0, p = 0, q = 0; for (let i = 0; i < 16; i++) { s += x[i] * y[i]; p += x[i] ** 2; q += y[i] ** 2; } return p && q ? s / Math.sqrt(p * q) : 0; }
  /** The last thing somebody said: notes up to the last breath, as steps from the first and offsets in beats. */
  phrase(who, before, max = 8) {
    const l = this.of(who, before - 12, before).filter((n) => !n.drum && !n.under); if (l.length < 3) return null; let i = l.length - 1, out = [l[i]]; while (i > 0 && l[i].t - (l[i - 1].t + l[i - 1].d) < 0.9 && out.length < 16) out.unshift(l[--i]); if (out.length < 3 && i > 2) return null;
    out = out.slice(-max); const t0 = out[0].t; return { who, notes: out, steps: out.map((n) => n.m - out[0].m), on: out.map((n) => n.t - t0), d: out.map((n) => n.d), len: out[out.length - 1].t + out[out.length - 1].d - t0, end: out[out.length - 1].t + out[out.length - 1].d };
  }
}
