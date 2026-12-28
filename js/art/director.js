// The lighting designer: runs the console and the pictures from what the band is doing.
//
//   const director = new Director({ venues, art });
//   director.hear(state)     once per bar, on the bar line, and at events: the form, who leads, the key. `bar` counts bars, `beat`
//                            is the place in the bar from 0; between two calls the beat runs on by itself
//   director.note({ who, m, v, d, answers })   when a note sounds; also reaches the art
//   director.update(dt)      every frame
//   director.mode = 'auto' | 'follow the notes' | 'by hand'      director.strobe = false      director.pictures = 'keep' (as chosen) | 'auto' (changes with the form)
//
// How it thinks: a look belongs to a part of the form and stays for whole phrases; brightness, movement and color come
// from the energy and grow slowly, so that there is something left for the peak; the key is a hue, and a fifth moves it
// one step round the wheel; whoever leads stands in the follow spot. Rooms without a show of their own (halls, gardens,
// the inside of a cello) keep their light.
import { SCENES } from '../../venues/vendor/lightDesigner/scenes.js';
import { keyHue } from './roll.js';

const LOOKS = {
  intro: ['hush', 'aurora', 'starfield', 'twinMoons'], space: ['starfield', 'aurora', 'hush', 'sixtyseven', 'twinMoons'], ballad: ['encore', 'sunset', 'fireflies', 'cathedral'],
  head: ['goldSweep', 'curtain', 'diamonds', 'sunset', 'smiles'], solo: ['curtain', 'searchlight', 'dome', 'cathedral', 'magentaX'], trade: ['smiles', 'magentaX', 'ringTilt', 'diamonds'],
  build: ['columns', 'cathedral', 'portal', 'hourglass', 'sphere'], peak: ['rainbowPeak', 'supernova', 'crossfire', 'wallSplit', 'laserSky'], drop: ['co2Drop', 'popWall', 'neonRain', 'acidWash'], groove: ['magentaX', 'popWall', 'disco', 'ringTilt', 'neonRain', 'goldSweep'], end: ['encore', 'hush'],
};
const HAVE = new Set(SCENES.map((s) => s.id)), LIVELY = new Set(['rainbowPeak', 'co2Drop', 'wallSplit', 'cyberPulse']); // these bring strobes of their own
// pictures that suit a part of the form; the roll keeps coming back, because it shows who answers whom
const PICTURES = { space: ['gyroidSmoke', 'smoke', '3dGyroidSmoke', 'origins', 'iceWall'], ballad: ['passiflora2', 'penrose', 'indrasPearls', 'smoke'], solo: ['roll', 'mandelbrot', 'penrose', '3dFractal'], groove: ['hexKnot', 'cyclicCellularAutomaton', 'infiniteZ3lattice', 'fire'], build: ['mandelbrot', 'newtonFractals', 'droneShow', '3dFractal'], head: ['roll'], trade: ['roll'], intro: ['roll'], end: ['roll'] };
const HOLD = { intro: 16, space: 16, head: 8, solo: 12, trade: 8, build: 6, peak: 8, drop: 8, groove: 8, end: 99, ballad: 16 }; // bars before a look may change within its part
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), still = matchMedia('(prefers-reduced-motion: reduce)');

export class Director {
  constructor({ venues, art }) {
    Object.assign(this, { venues, art, strobe: true, pictures: 'keep', state: null, t: 0, bars: 0, since: 99, part: '', nth: {}, level: 0.7, held: 0, flashed: -9, strobed: -99, cut: 0, _mode: 'auto', kicks: 0, off: [] }); this.pal = null;
    this.stop = venues.on?.('venue', () => { this.part = ''; this.since = 99; this.lead = null; if (this.plain && this._mode === 'auto') venues.lights.set('encore', 0); if (this.state) this.hear({ ...this.state, event: null }); }); // a quiet room must not inherit the last show
  }
  get mode() { return this._mode; }
  set mode(m) { if (m === this._mode) return; this._mode = m; this.release(); this.part = ''; this.since = 99; this.lead = null; if (m === 'follow the notes') this.venues.lights.notes?.(true); if (this.state && m !== 'by hand') this.hear({ ...this.state, event: null }); }

  // ---- what there is ----
  get world() { return window.__venues?.world; }
  get desk() { return this.world?.rig?.e?.m; }
  /** A room with house light only: hushed, steady or without a single lamp of its own. */
  get plain() { const w = this.world, k = w?.k; return !k || !!k.steady || !!w.v?.hush || !w.rig?.L?.length; }

  // ---- the form ----
  hear(state) {
    state = this.state = { ...state, bpm: state.bpm > 0 ? state.bpm : 90, energy: clamp(state.energy || 0) }; // free time has no pulse of its own
    this.at = this.t; this.art?.hear(state); if (this._mode === 'by hand') return; const s = state, ev = s.event, bar = !ev || ev.kind === 'key'; if (this.cut && this.t - this.cutAt > 0.2) this.dark(false); if (this._mode === 'follow the notes') return;
    const ballad = s.bpm < 84 && s.energy < 0.5 && (s.phase === 'head' || s.phase === 'solo'), part = ballad ? 'ballad' : LOOKS[s.phase] ? s.phase : 'groove', fresh = part !== this.part; if (bar) { this.bars++; this.since++; }
    if (fresh || this.since >= HOLD[part] && bar) this.look(part, fresh); if (ev) this.event(ev, s); this.spot(s, ev);
    // another picture when a new part begins, at most every 16 bars, or after 48 in one part
    const age = this.bars - (this.pictured ?? -99), P = PICTURES[part]; if (this.pictures === 'auto' && this.art?.current && P && bar && (fresh ? age >= 16 : age >= 48)) { this.pictured = this.bars; const have = new Set(this.art.list().map((x) => x.id)); const id = this.pick('picture ' + part, P.filter((x) => have.has(x))); if (id) this.art.show(id); }
  }
  /** The next of a list, or nothing if the list is empty. */
  pick(name, list) { if (!list.length) return null; const i = this.nth[name] = (this.nth[name] ?? (this.bars * 7 + (this.state?.key || 0)) % list.length) + 1; return list[i % list.length]; }
  look(part, fresh) {
    this.part = part; this.since = 0; if (this.plain) return; const calm = still.matches || !this.strobe, list = LOOKS[part].filter((id) => HAVE.has(id) && !(calm && LIVELY.has(id))), bar = 240 / this.state.bpm, quick = part === 'peak' || part === 'drop'; const id = this.pick(part, list); if (!id) return; this.scene = id;
    this.venues.lights.set(id, still.matches ? Math.max(2, bar) : fresh && quick ? 0.12 : part === 'space' || part === 'intro' || part === 'end' ? bar * 3 : bar);
  }
  event({ kind }, s) {
    if (this.plain) return; const calm = still.matches;
    if (kind === 'peak') { this.look('peak', true); this.flash(calm ? 0 : 1, 0.16); if (this.strobe && !calm && s.energy > 0.8 && this.t - this.strobed > 45) { this.strobed = this.t; this.later(0.2, () => this.venues.lights.strobe?.(true)); this.later(0.75, () => this.venues.lights.strobe?.(false)); } }
    else if (kind === 'hit') this.flash(calm ? 0 : 0.55, 0.09); else if (kind === 'stop') this.dark(true); else if (kind === 'hey') this.flash(calm ? 0 : 0.35, 0.3); else if (kind === 'key') this.turn = 2.5; else if (kind === 'end') { this.flash(calm ? 0 : 0.7, 0.12); this.look('end', true); }
  }
  /** The follow spot, a beat after the hand-off, as the operator on the balcony would. */
  spot(s, ev) { const to = ev?.kind === 'handoff' && ev.who ? s.players?.find((p) => p.id === ev.who) : s.lead, name = ['space', 'drop'].includes(s.phase) || this.plain ? null : to?.spot || null; if (name === this.lead) return; this.lead = name; this.later(this.lead ? 30 / s.bpm : 0, () => { if (this.lead === name) try { this.aim(name); } catch { /* nobody stands on that spot in this room */ } }); }
  /** `follow` aims from the console's own rig. Where a room has lamps of its own, take three in front of the player; `keep` aims each from where it really hangs. */
  aim(name) {
    this.own = null; const rig = this.world?.rig, at = name && this.venues.spots().find((q) => q.name === name)?.at, n = new Map(), L = at && rig?.L && rig.s ? rig.L.filter((l) => !l.kin && !l.up) : []; for (const l of L) n.set(l.i, (n.get(l.i) || 0) + 1); const far = (l) => Math.abs(l.x - at[0]) + 2 * Math.abs(l.z - at[2] - 2), own = L.filter((l) => n.get(l.i) === 1).sort((a, b) => far(a) - far(b)).slice(0, 3);
    this.venues.lights.follow(name, own.length ? own.map((l) => l.i) : undefined); if (own.length) this.own = { at, own, rig };
  }
  /** Every frame, because the console's heads ride on moving trusses while the lamps of the room do not. */
  keep() { const { at, own, rig } = this.own; if (rig !== this.world?.rig) { this.own = null; return; } for (const l of own) { const p = rig.e.prog?.get(l.i), h = rig.e.render?.[l.i]; if (p && h) p.aim = [h.x + (at[0] - l.x) / rig.s, h.y + (at[1] + 1.1 - l.y) / rig.s / (l.sy || 1), h.z + (at[2] - l.z) / rig.s]; } }
  /** At most two flashes a second, whatever the band does. */
  flash(k, time) { const D = this.desk; if (!D || !k || this.t - this.flashed < 0.5) return; this.flashed = this.t; D.flash = k; this.later(time, () => { D.flash = 0; }); }
  dark(v) { this.cut = v; this.cutAt = this.t; this.venues.lights.blackout?.(v); }
  later(s, f) { this.off.push([this.t + s, f]); }

  /** Three colors for the rig: the key, its neighbor (its fifth), and a contrast or the leader's own. */
  colors() {
    const s = this.state, h = keyHue(s.key) * 360, minor = /min|dor|phr|loc|blues/.test(s.mode || ''), hsl = (a, b, c) => `hsl(${((a % 360) + 360) % 360},${b}%,${c}%)`; if (this.part === 'space' || this.part === 'intro') return ['hsl(228,95%,52%)', hsl(h, 75, 50), 'hsl(262,85%,48%)']; if (this.part === 'ballad' || this.part === 'end') return ['hsl(32,95%,56%)', hsl(h, 70, 56), 'hsl(14,85%,50%)'];
    return [hsl(h, minor ? 78 : 92, 52), hsl(h + (minor ? -48 : 34), 88, 50), s.lead?.color || hsl(h + 180, 75, 52)];
  }

  // ---- the notes ----
  note(n) {
    this.art?.note(n); const p = this.state?.players?.find((q) => q.id === n.who), drum = /drum|perc/i.test(p?.role || ''); if (drum && n.m < 37) this.kicked = this.t; if (this._mode !== 'follow the notes' || this.plain) return;
    const ch = drum ? 9 : (this.state?.players?.indexOf(p) ?? 0) % 9, m = Math.round(n.m); this.venues.lights.midi([0x90 | ch, m, clamp(Math.round(n.v * 127), 1, 127)]); this.later(clamp(n.d || 0.2, 0.06, 6), () => this._mode === 'follow the notes' && this.venues.lights.midi([0x80 | ch, m, 0]));
  }

  update(dt) {
    this.t += dt; if (this.off.length) { const now = this.off.filter((x) => x[0] <= this.t); this.off = this.off.filter((x) => x[0] > this.t); for (const x of now) x[1](); } const s = this.state; if (!s || this._mode === 'by hand') return; this.pulse();
    if (this.cut && this.t - this.cutAt > 240 / s.bpm) this.dark(false); // a break never leaves the room dark for longer than a bar
    const D = this.desk, rig = this.world?.rig; if (!D || this.plain) return; if (this.own) this.keep(); const e = s.energy, build = s.phase === 'build' ? 0.08 : 0, to = s.phase === 'end' ? 0.5 : s.phase === 'space' || s.phase === 'intro' ? 0.4 + 0.35 * e : 0.42 + 0.58 * clamp(e + build), ease = Math.min(1, dt / (to > this.level ? 2.2 : 3.5));
    this.level += (to - this.level) * (s.phase === 'peak' || s.phase === 'drop' ? Math.min(1, dt * 8) : ease); D.grand = this.level * (this.art?.current ? 0.75 : 1); // beams give way to a picture
    if (this._mode !== 'auto') return; rig.e.speed = (0.55 + 0.75 * e) * (still.matches ? 0.35 : 1);
    // colors glide; the great scenes of a peak keep their own
    if (!rig.palette || !window.__venues.THREE) return; const C = window.__venues.THREE.Color, want = this.colors().map((c) => new C(c)); this.pal ||= want; const own = this.part === 'peak', v = Math.min(1, dt * (this.turn > 0 ? 3 : 0.7)); this.turn = Math.max(0, (this.turn || 0) - dt); this.pal.forEach((c, i) => c.lerp(want[i], v)); if (own) rig.palette(null); else if (rig.pal) rig.pal.forEach((c, i) => c.copy(this.pal[i])); else rig.palette(this.pal);
  }
  /** The console, the crowd and the old screens pulse with this band instead of the venue's own, which is silent here. */
  pulse() { const S = window.__venues?.sound; if (!S || S.on || S.world === this || Object.hasOwn(S, 'beat')) return; S.world = this; // the page may have done it already
    const me = this, own = (k, d) => Object.defineProperty(S, k, { configurable: true, ...d }); own('bpm', { get: () => me.state.bpm }); own('beat', { value: () => me.beat() }); own('energy', { value: () => me.state.energy }); own('kick', { value: () => Math.exp(-(me.t - (me.kicked ?? -9)) * 7) }); }
  /** The beat of the piece now, counted from the last thing heard. */
  beat() { const s = this.state; return Math.max(0, (s.bar || 0) * (s.meter || 4) + (s.beat || 0) + (this.t - this.at) * s.bpm / 60); }

  release() { const S = window.__venues?.sound; if (S?.world === this) for (const k of ['world', 'bpm', 'beat', 'energy', 'kick']) delete S[k]; const D = this.desk, rig = this.world?.rig, L = this.venues.lights; this.off = []; if (D) { D.grand = 1; D.flash = 0; } if (rig) { rig.e.speed = 1; rig.palette?.(null); } this.pal = this.own = this.lead = null; this.level = 1; this.dark(false); L.strobe?.(false); L.notes?.(false); try { L.follow(null); } catch { /* no venue yet */ } }
  dispose() { this.release(); this.stop?.(); this._mode = 'by hand'; }
}
