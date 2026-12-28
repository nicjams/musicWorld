// A band: players with ears and a temperament, a tune, and a protocol that says how they deal with each other.
//
//   const band = new Band({ cast, style, key, mode, tempo, protocol, seed });
//   band.bar()          the next bar: { n, t0, beats, bpm, notes, cues, say, state }; times in beats from the start
//   band.hear(note)     what a person played: { t, d, m, v }; band.signal('peak' | 'solo' | ..., who)   what a person wants
//
// A bar is thought through just before it sounds: first those who lead, then bass, chords and colors, last the drums, so
// that everybody can answer what is already in the air. Nobody sees the future of the others, only what a good listener
// would hear coming.
import { chord, clamp, dice, keyOf, lerp, make, MODE_NAMES, mod, NAMES, near, scaleOn, step, VAMPS } from './theory.js';
import { formOf, STYLES, warp } from './styles.js';
import { Room } from './ears.js';
import { idea, line } from './line.js';
import { bass, chords, drums, perc, texture } from './rhythm.js';
import { PROTOCOLS } from './protocols.js';

const PLAIN = { density: 0.5, space: 0.5, syncopation: 0.5, chromatic: 0.4, repeat: 0.5, leap: 0.4, register: 0.5, span: 0.5, dynamics: 0.5, lead: 0.5, listen: 0.6, mimic: 0.4, contrast: 0.4, daring: 0.4, legato: 0.5, bend: 0.4, vibrato: 0.5, triplets: 0.3, polyrhythm: 0.3, ghost: 0.4, chordal: 0.4, patience: 0.5, humor: 0.3, groove: 0.6 };
const DO = { lead: line, bass, chords, pad: texture, drums, perc }, ORDER = ['lead', 'bass', 'chords', 'pad', 'perc', 'drums'], GAIN = { lead: 1, bass: 0.94, chords: 0.76, pad: 0.66, perc: 0.74, drums: 0.86 };

/** One player's head. p: a character of data/players.js with { id, instrument, info }. */
export function mind(p, seed) { const r = dice(seed); return { ...p, T: { ...PLAIN, ...p.traits }, H: new Set(p.habits || []), feel: { push: 0, swing: null, loose: 0.3, ...p.feel }, r, level: 0.4, roles: p.info.roles }; }

export class Band {
  constructor({ cast, style = 'jam', key = 9, mode = 'mixolydian', tempo, protocol = 'peak', options = {}, seed = 1, info = {} }) {
    this.r = dice(seed); this.seed = seed; this.room = new Room(); this.players = cast.map((p, i) => mind(p, seed * 31 + i * 7 + 1)); this.by = new Map(this.players.map((p) => [p.id, p])); this.n = 0; this.t = 0; this.signals = []; this.info = info; this.you = null;
    this.tune({ style, key, mode, tempo }); this.begin(protocol, options);
  }
  // ---------------------------------------------------------------- the tune and the protocol
  tune({ style = this.styleId, key = this.key, mode = this.mode, tempo, form }) { this.styleId = style; this.style = STYLES[style]; this.key = keyOf(key); this.mode = this.style.forms[mode] ? mode : Object.keys(this.style.forms)[0]; this.bpm = tempo || this.style.bpm; this.beats = this.style.beats; this.swing = this.style.swing; this.free = !!this.style.free; this.form = form || formOf(style, this.key, this.mode, this.r); this.formAt = this.n; this.melody = null; for (const p of this.players) p.line = p.low = p.hands = undefined; }
  begin(id, options = {}) { this.protocol = PROTOCOLS[id]; this.options = { ...Object.fromEntries(Object.entries(this.protocol.options || {}).map(([k, o]) => [k, o.value])), ...options }; this.since = this.n; this.story = this.protocol.play(this, this.options); this.done = false; this.lead = null; }
  get keyName() { return `${NAMES[this.key]} ${MODE_NAMES[this.mode] || this.mode}`; }
  // ---------------------------------------------------------------- who can do what
  has(role) { return this.players.filter((p) => p.roles.includes(role)); }
  /** The players who can carry a melody, the most eager first; a person playing along is one of them. */
  leaders() { const l = this.players.filter((p) => p.roles.includes('lead')).sort((a, b) => (b.roles[0] === 'lead') - (a.roles[0] === 'lead') || b.T.lead - a.T.lead); return this.you ? [this.you, ...l] : l; }
  /** Everyone's ordinary job while somebody leads (or nobody). over: { id: wishes }. */
  support(lead, level = 0.5, over = {}) {
    const out = {}, free = this.players.filter((p) => p.id !== lead); let low = null, harm = 0; const drummers = free.filter((p) => p.roles.includes('drums')), bassy = free.filter((p) => p.roles.includes('bass')).sort((a, b) => (b.roles[0] === 'bass') - (a.roles[0] === 'bass'));
    if (lead && this.by.has(lead)) out[lead] = { role: this.by.get(lead).roles.includes('drums') ? 'drums' : 'lead' }; for (const p of drummers) out[p.id] = { role: 'drums', only: drummers.indexOf(p) ? undefined : undefined, dense: drummers.length > 1 ? 0.7 : 1 }; if (bassy.length) { low = bassy[0]; out[low.id] = { role: 'bass' }; }
    for (const p of free) { if (out[p.id]) continue; if (p.roles.includes('perc')) out[p.id] = { role: 'perc' }; else if (p.roles.includes('chords') && harm < 2) { out[p.id] = { role: 'chords', level: harm ? level * 0.7 : undefined }; harm++; } else if (p.roles.includes('pad')) out[p.id] = { role: harm && p.info.breath && this.r.chance(0.5) ? 'rest' : 'pad' }; else out[p.id] = { role: p.roles.includes('chords') ? 'chords' : 'rest' }; }
    for (const [id, o] of Object.entries(over)) if (this.by.has(id)) out[id] = { ...out[id], ...o }; return out;
  }
  // ---------------------------------------------------------------- talking to each other
  cue(from, to, kind, text) { this.cues.push({ from, to, kind }); if (text) this.say(text); }
  say(text) { this.lines.push(text); }
  name(id) { return id === 'you' ? 'you' : this.by.get(id)?.short || this.by.get(id)?.name.split(' ').pop() || id; }
  signal(kind, who = null, more = {}) { this.signals.push({ kind, who, ...more }); }
  /** A wish that has been waiting, if any: protocols look here once a bar. */
  asked(...kinds) { const i = this.signals.findIndex((s) => kinds.includes(s.kind)); return i < 0 ? null : this.signals.splice(i, 1)[0]; }
  hear(n) { this.room.add([{ who: 'you', d: 0.4, v: 0.7, ...n }]); }
  /** How hard everybody has been playing lately, 0 to 1: the band's own measure of where it stands. */
  heat(bars = 2) { const h = this.room.hear(null, this.t - bars * this.beats, this.t); return clamp(0.55 * h.loud + 0.045 * h.density * 60 / Math.max(60, this.bpm) * 1.6); }
  // ---------------------------------------------------------------- melodies made beforehand
  /** A tune of our own to begin and end with: two or three ideas over the form, the first one coming back. */
  head() {
    if (this.melody) return this.melody; const r = dice(this.seed * 977 + this.key * 13 + this.styleId.length), F = this.form, N = F.length, singer = mind({ id: 'tune', info: { range: [60, 81], voices: 1, hold: true, family: 'x' }, traits: { density: 0.42, space: 0.35, syncopation: 0.55, chromatic: 0.2, repeat: 0.95, leap: 0.45, span: 0.45, daring: 0.12, legato: 0.75, triplets: this.swing > 0.6 ? 0.3 : 0.1, bend: 0, vibrato: 0.2, mimic: 0 }, habits: ['chord-tones'] }, this.seed * 5 + 3), out = [];
    const part = (bars, at) => { const l = []; for (let b = 0; b < bars; b++) l.push(...line(singer, { t0: b * this.beats, beats: this.beats, chordAt: (t) => F[(at + Math.floor(t / this.beats + 1e-6)) % N], key: this.key, mode: this.mode, energy: 0.5, bpm: this.bpm, swing: this.swing, div: this.style.div, room: this.room, D: { level: 0.45 + 0.15 * Math.sin(b) } })); return l; }, half = N % 3 === 0 && N > 5 ? N / 3 : N >= 8 ? Math.floor(N / 4) : Math.max(2, Math.min(4, N)), plan = N % 3 === 0 && N > 5 ? ['A', 'A', 'B'] : N >= 8 || N === 1 ? ['A', 'A', 'B', 'A'] : ['A', 'B', 'A', 'C'], fit = (l, at) => l.map((n) => ({ ...n, m: near(n.m, scaleOn(F[(at + Math.floor(n.t / this.beats + 1e-6)) % N], this.key, this.mode)) })), A = part(half, 0), B1 = part(half, half); let bar = 0;
    for (const s of plan) { const src = s === 'A' ? A : s === 'B' ? B1 : part(half, bar % N); for (const n of fit(src, bar % N)) out.push({ ...n, t: n.t + bar * this.beats, art: n.d > 1 ? 'vib' : undefined }); bar += half; } while (bar % N) { const k = Math.min(half, N - bar % N); for (const n of fit(part(k, bar % N), bar % N)) out.push({ ...n, t: n.t + bar * this.beats }); bar += k; } void r; const len = Math.ceil(bar / N) * N; return (this.melody = { bars: len, notes: out });
  }
  /** Bar b of the tune for a player: in his range, or a sixth or third under it for a second voice. */
  sing(b, p, second = false) { const H = this.head(), a = (b % H.bars) * this.beats, L = H.notes.filter((n) => n.t >= a - 1e-6 && n.t < a + this.beats - 1e-6), mid = (p.info.range[0] + p.info.range[1]) / 2 + 3, up = 12 * Math.round((mid - 70) / 12); return L.map((n) => { let m = n.m + up; if (second) m = step(m, -2, scaleOn(this.chordAt(this.t + n.t - a), this.key, this.mode)); while (m > p.info.range[1]) m -= 12; while (m < p.info.range[0]) m += 12; return { ...n, t: n.t - a, m, v: 0.62 + 0.12 * p.r() }; }); }
  chordAt(t) { const i = Math.floor((t - this.t) / this.beats + 1e-6); if (i === 0 && this.now) return this.now.length > 1 ? this.now[Math.min(this.now.length - 1, Math.floor((t - this.t) / this.beats * this.now.length + 1e-6))] : this.now[0]; return this.form[mod(this.n + i - this.formAt, this.form.length)]; }

  // ---------------------------------------------------------------- one bar
  bar() {
    this.cues = []; this.lines = []; this.now = null; const step1 = this.story.next(), plan = step1.done || !step1.value ? { ...(this.last || {}), phase: 'end', parts: this.support(null, 0.2) } : step1.value; if (step1.done) this.done = true;
    if (plan.bpm) this.bpm = plan.bpm; const free = plan.free ?? this.free, { t: t0, beats, n } = this, e = clamp(plan.energy ?? 0.5), lead = plan.lead ?? null; this.now = plan.chords ? plan.chords.map((c) => (typeof c === 'string' ? chord(c, this.key) : c)) : null; const F = this.form.length, place = mod(n - this.formAt, F), long = Math.max(4, F % 4 ? F : 4), out = [], parts = plan.parts || this.support(lead, e), ids = this.players.filter((p) => parts[p.id] && parts[p.id].role !== 'rest');
    const base = { t0, beats, bpm: this.bpm, key: this.key, mode: this.mode, energy: e, style: this.style, swing: this.swing, div: this.style.div, free, room: this.room, chordAt: (t) => this.chordAt(t), first: place % long === 0, phraseEnd: mod(place + 1, long) === 0, last: place === F - 1, hasBass: ids.some((p) => parts[p.id].role === 'bass'), leadId: lead }; const said = {};
    ids.sort((a, b) => ORDER.indexOf(parts[a.id].role) - ORDER.indexOf(parts[b.id].role) || (b.id === lead) - (a.id === lead));
    for (const p of ids) {
      const D = parts[p.id], role = D.role || p.roles[0], aim = D.level ?? e * (role === 'lead' ? 1.06 : 1); p.level = lerp(p.level, aim, D.now ? 1 : 0.35 + 0.5 * p.T.listen); const top = lead && said[lead] ? said[lead] : lead === 'you' ? this.room.of('you', t0 - beats, t0).map((q) => ({ ...q, t: q.t + beats })) : [], end = top.length ? Math.max(...top.map((q) => q.t + q.d)) : t0;
      const c = { ...base, energy: p.level, D: { ...D, level: p.level }, key: D.key ?? this.key, mode: D.mode ?? this.mode, others: ids.map((q) => q.id).concat(this.you ? ['you'] : []).filter((id) => id !== p.id && (D.hears ? D.hears.includes(id) : true)), leadBusy: clamp(top.length / (beats * 3)), leadRest: lead && lead !== p.id ? clamp((t0 + beats - end) / beats) : 0, leadHigh: top.length && Math.max(...top.map((q) => q.m)) < 76, accents: top.filter((q) => q.v > 0.62 && (q.t % 1 > 0.2 || q.d > 0.9)).map((q) => q.t) };
      let notes = D.play ? D.play.map((q) => ({ v: 0.6, d: 0.5, ...q, t: q.t + t0 })) : (DO[role] || texture)(p, c); if (D.add) notes = [...notes, ...D.add.map((q) => ({ ...q, t: q.t + t0 }))]; const max = p.info.voices, g = (GAIN[role] ?? 0.8) * (D.gain ?? 1);
      // no more notes at once than the instrument has voices, and none outside its range
      notes = notes.filter((q) => q.t < t0 + beats - 1e-6 || D.play).map((q) => { let m = q.m; if (!q.drum) { while (m < p.info.range[0]) m += 12; while (m > p.info.range[1]) m -= 12; } return { ...q, m, who: p.id, v: clamp(q.v * g, 0.03, 1), role }; }).sort((a, b) => a.t - b.t || b.m - a.m); if (!notes[0]?.drum && !p.info.kit) for (let i = 0; i < notes.length; i++) { const q = notes[i]; let k = 1; for (let j = i + 1; j < notes.length; j++) { if (notes[j].t < q.t + 0.03) { if (++k > max && !notes[j].drum) notes.splice(j--, 1); } else { if (max === 1 && !q.drum) q.d = Math.min(q.d, notes[j].t - q.t + (q.art === 'slide' || p.T.legato > 0.7 ? 0.02 : -0.01)); break; } } }
      said[p.id] = notes; const swing = this.swing * (p.feel.swing === null ? 1 : 0.75 + 0.5 * p.feel.swing), msec = this.bpm / 60000; for (const q of notes) { const x = q.t - Math.floor(q.t + 1e-6), w = free || q.raw ? q.t : Math.floor(q.t + 1e-6) + warp(Math.max(0, x), swing, this.style.div); q.at = Math.max(t0 - 0.02, w + (p.feel.push * (free ? 0 : 1) + (4 + 14 * p.feel.loose) * (p.r() + p.r() - 1)) * msec); q.at = Math.max(0, q.at); }
      out.push(...notes);
    }
    this.room.add(out); this.room.forget(t0 - 24 * beats); const loud = Object.fromEntries(this.players.map((p) => [p.id, clamp((said[p.id] || []).reduce((s, q) => s + q.v, 0) / beats / 2)])); if (plan.end) { this.done = true; }
    this.last = plan; this.lead = lead; const state = { bar: n, beat: t0, bpm: this.bpm, energy: e, heat: this.heat(), phase: plan.phase || 'groove', lead, key: this.key, mode: this.mode, keyName: this.keyName, chord: this.chordAt(t0).name, free, loud, roles: Object.fromEntries(this.players.map((p) => [p.id, parts[p.id]?.role || 'rest'])), event: plan.event || null, form: { at: place, of: F }, why: plan.why || null }; const res = { n, t0, beats, bpm: this.bpm, notes: out.sort((a, b) => a.at - b.at), cues: this.cues, say: this.lines, state }; this.t += beats; this.n++; return res;
  }
}
export { idea };
export const vampOf = (key, mode, bars = 4) => { const v = VAMPS[mode] || VAMPS.major; return Array.from({ length: bars }, (_, i) => chord(v[Math.floor(i / bars * v.length)], key)); };
export { make };
