// One instrument as the page sees it: its settings, its memory of sounds, and the way to its engine.
import { copy } from './spec.js';
import { LEVELS } from './synths/levels.js';
const KEY = 'keysStation.';
export class Device {
  /** data: a module of js/synths. size: how many memories the real one has. */
  constructor(id, data, size, rack) {
    this.id = id; this.data = data; this.size = size; this.rack = rack; this.slots = {}; this.sys = {}; try { const k = JSON.parse(localStorage.getItem(KEY + id) || '{}'); this.slots = k.slots || {}; this.sys = k.sys || {}; } catch (e) { /* fresh */ }
    this.i = 0; this.touched = false; this.last = null; this.status = {}; this.octave = 0; this.wheels = { bend: 0, mod: 0, press: 0 }; this.held = new Map(); this.undos = []; this.redos = []; this.onchange = () => {};
  }
  // ---------------------------------------------------------------- memory
  /** The sound in memory i: the user's, else one that came with this instrument, else an empty one. */
  slot(i) { if (this.slots[i]) return this.slots[i]; const f = this.data.patches[i]; if (f) return { ...f, p: { ...f.p, trim: (this.data.LEVELS || LEVELS[this.id])?.[f.name] ?? f.p.trim ?? 1 } }; return this.data.INIT; }
  empty(i) { return !this.slots[i] && !this.data.patches[i]; }
  keep() { try { localStorage.setItem(KEY + this.id, JSON.stringify({ slots: this.slots, sys: this.sys })); return true; } catch (e) { return false; } }
  load(i, quiet) { const s = this.slot(this.i = ((i % this.size) + this.size) % this.size); this.name = s.name; this.cat = s.cat; this.p = this.fresh(copy(s.p)); this.touched = false; this.compared = null; this.undos = []; this.redos = []; this.last = null; this.push(); this.loaded?.(); if (!quiet) this.onchange('load'); }
  fresh(p) { return p; }
  push() { this.rack?.load(this, this.p); }
  use(name, cat, p) { this.name = name; this.cat = cat; this.p = this.fresh(copy(p)); this.touched = true; this.push(); this.loaded?.(); this.onchange('load'); }
  store(i = this.i, name = this.name, cat = this.cat) { this.slots[i] = { name, cat, p: copy(this.p) }; this.i = i; this.name = name; this.cat = cat; this.touched = false; const ok = this.keep(); this.onchange('store'); return ok; }
  restore(i = this.i) { delete this.slots[i]; this.keep(); this.load(i); }
  /** Turn many settings at once. */
  many(o) { for (const [k, v] of Object.entries(o)) this.write(k, v); }
  compare() { if (this.compared) { this.p = this.compared; this.compared = null; } else { this.compared = this.p; this.p = this.fresh(copy(this.slot(this.i).p)); } this.push(); this.onchange('compare'); }
  /** A setting of the whole instrument, kept apart from its sounds. */
  sget(k, def) { return this.sys[k] ?? def; }
  sset(k, v) { this.sys[k] = v; this.keep(); this.rack?.ctl(this, 'sys.' + k, v); this.onchange('sys', k); }
  // ---------------------------------------------------------------- settings
  spec(path) { return this.data.params[path]; }
  get(path) { let o = this.p; for (const k of path.split('.')) o = o?.[k]; return o; }
  set(path, v) {
    const s = this.spec(path); if (s && !s.flag) { v = Math.max(s.min, Math.min(s.max, +v)); if (s.step) v = Math.round(v / s.step) * s.step; } const was = this.get(path); if (was === v) { this.last = { path, t: performance.now() }; return; }
    if (this.compared) this.compare(); const u = this.undos[this.undos.length - 1], now = performance.now(); if (u && u.path === path && now - u.t < 900) { u.t = now; u.v = v; } else { this.undos.push({ path, was, v, t: now }); if (this.undos.length > 200) this.undos.shift(); } this.redos = []; this.write(path, v);
  }
  write(path, v) { const k = path.split('.'); let o = this.p; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = v; this.touched = true; this.last = { path, t: performance.now() }; this.rack?.set(this, path, v); this.wrote?.(path, v); this.onchange('set', path); }
  undo() { const u = this.undos.pop(); if (!u) return false; this.redos.push(u); this.write(u.path, u.was); return true; }
  redo() { const u = this.redos.pop(); if (!u) return false; this.undos.push(u); this.write(u.path, u.v); return true; }
  // ---------------------------------------------------------------- playing. k: the key pressed, before the octave switch
  on(k, v = 0.8) { if (this.catch?.(k, v)) return; const n = k + 12 * this.octave; this.held.set(k, n); this.rack?.note(this, n, v); this.onchange('key'); }
  off(k) { const n = this.held.get(k); if (n === undefined) return; this.held.delete(k); this.rack?.note(this, n, 0); this.onchange('key'); }
  /** A finger on a surface without keys (see Rack.touch). */
  touch(n, pitch, y, z) { this.rack?.touch(this, n, pitch, y, z); this.onchange('touch'); }
  allOff() { for (const k of [...this.held.keys()]) this.off(k); this.rack?.flush(this); }
  ctl(c, v) { this.wheels[c] = v; this.rack?.ctl(this, c, v); }
}
