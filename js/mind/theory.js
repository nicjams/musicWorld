// Chords, scales and voices. Pitch classes are 0..11 (C = 0), pitches are MIDI numbers, times are beats.
export const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const mod = (a, n = 12) => ((a % n) + n) % n, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const MODES = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], blues: [0, 2, 3, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], altered: [0, 1, 3, 4, 6, 8, 10], whole: [0, 2, 4, 6, 8, 10], dim: [0, 2, 3, 5, 6, 8, 9, 11] };
export const MODE_NAMES = { major: 'major', lydian: 'Lydian', mixolydian: 'Mixolydian', dorian: 'Dorian', minor: 'minor', phrygian: 'Phrygian', blues: 'blues' };
export const PENTA = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };

/** 'A', 'Bb', 'F♯' or 9 -> 9; anything else is C. */
export function keyOf(k) { if (Number.isFinite(k)) return mod(Math.round(k)); const m = /^\s*([A-Ga-g])\s*([#♯b♭]?)/.exec(k ?? ''); return m ? mod({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()] + (/[#♯]/.test(m[2]) ? 1 : m[2] ? -1 : 0)) : 0; }

/** A repeatable source of chance. */
export function dice(seed = 1) {
  let a = (seed * 2654435761) >>> 0 || 1; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (n) => Math.floor(r() * n); r.pick = (list) => list[Math.floor(r() * list.length)]; r.chance = (p) => r() < p; r.range = (x, y) => x + (y - x) * r();
  r.weigh = (list, f) => { let s = 0; const w = list.map((x, i) => { const q = Math.max(0, f(x, i)); s += q; return q; }); if (!s) return r.pick(list); let u = r() * s; for (let i = 0; i < list.length; i++) if ((u -= w[i]) <= 0) return list[i]; return list[list.length - 1]; };
  r.shuffle = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return r;
}

// kind: [chord tones, tones that color it, name]
const KINDS = { maj: [[0, 4, 7], [2, 9], ''], maj7: [[0, 4, 7, 11], [2, 9], 'maj7'], 6: [[0, 4, 7, 9], [2], '6'], 7: [[0, 4, 7, 10], [2, 9], '7'], 9: [[0, 4, 7, 10, 2], [9], '9'], 13: [[0, 4, 10, 9], [2, 7], '13'], alt: [[0, 4, 10, 3], [8, 1], '7alt'], sus: [[0, 5, 7, 10], [2, 9], '7sus'], m: [[0, 3, 7], [2, 10], 'm'], m7: [[0, 3, 7, 10], [2, 5], 'm7'], m6: [[0, 3, 7, 9], [2], 'm6'], m9: [[0, 3, 7, 10, 2], [5], 'm9'], hdim: [[0, 3, 6, 10], [5], 'ø'], dim: [[0, 3, 6, 9], [2], '°7'], 5: [[0, 7], [], '5'], add9: [[0, 4, 7, 2], [9], 'add9'], aug: [[0, 4, 8], [10], '+'] };
const NUM = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
/** 'ii7', 'bVII', 'V7alt', 'Imaj7', 'iv', '#iv°' ... in a key -> { root, kind, pcs, color, name } */
export function chord(text, key = 0) {
  const m = /^([b#]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/.exec(text); if (!m) throw new Error('What chord is ' + text + '?'); const low = m[2] === m[2].toLowerCase(), root = mod(key + NUM[m[2].toUpperCase()] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0));
  const kind = { '': low ? 'm' : 'maj', 7: low ? 'm7' : '7', maj7: 'maj7', 6: low ? 'm6' : '6', 9: low ? 'm9' : '9', 13: '13', alt: 'alt', '7alt': 'alt', sus: 'sus', '7sus': 'sus', 'ø': 'hdim', '°': 'dim', '°7': 'dim', 5: '5', add9: 'add9', '+': 'aug' }[m[3]] || (low ? 'm' : 'maj'); return make(root, kind, text);
}
export function make(root, kind, text = '') { const [t, c, n] = KINDS[kind]; return { root: mod(root), kind, minor: t.includes(3) && !t.includes(4), tones: t.map((x) => mod(root + x)), color: c.map((x) => mod(root + x)), name: NAMES[mod(root)] + n, text }; }
export const same = (a, b) => !!a && !!b && a.root === b.root && a.kind === b.kind;

/** The notes that go with a chord in a key: the key's own mode, bent to hold the chord's tones. */
export function scaleOn(ch, key, mode) {
  const home = MODES[mode].map((x) => mod(key + x)); if (ch.kind === 'alt') return MODES.altered.map((x) => mod(ch.root + x)); if (ch.kind === 'dim') return MODES.dim.map((x) => mod(ch.root + x)); if (ch.kind === 'aug') return MODES.whole.map((x) => mod(ch.root + x));
  if (ch.tones.every((p) => home.includes(p))) return home; const out = home.filter((p) => ch.tones.includes(p) || !ch.tones.some((q) => mod(q - p) === 1 || mod(p - q) === 1)); for (const t of ch.tones) if (!out.includes(t)) out.push(t); return out.sort((a, b) => mod(a - key) - mod(b - key));
}
/** The nearest pitch to p whose class is in pcs; way: 1 up, -1 down, 0 either. */
export function near(p, pcs, way = 0) { for (let d = 0; d < 13; d++) { if (way >= 0 && pcs.includes(mod(Math.round(p) + d))) return Math.round(p) + d; if (way <= 0 && pcs.includes(mod(Math.round(p) - d))) return Math.round(p) - d; } return Math.round(p); }
/** n steps along a scale from p (which need not be in it). */
export function step(p, n, scale) { let q = near(p, scale); const s = Math.sign(n); for (let i = 0; i < Math.abs(n); i++) for (let k = 0; k < 12; k++) { q += s; if (scale.includes(mod(q))) break; } return q; }
/** How many scale steps from a to b. */
export function steps(a, b, scale) { let n = 0, q = near(a, scale); const s = Math.sign(b - q); while (s && (b - q) * s > 0 && n < 40) { for (let k = 0; k < 12; k++) { q += s; if (scale.includes(mod(q))) break; } n++; } return n * s; }

const ROUGH = [0, 1, 0.55, 0.1, 0.05, 0.12, 0.6, 0, 0.1, 0.05, 0.4, 0.8];
/** How rough two pitches sound together, 0 to 1; low and close is rougher. */
export const rough = (a, b) => { const d = Math.abs(a - b); return ROUGH[mod(d)] * (d > 12 ? 0.7 : 1) * (Math.min(a, b) < 48 && d < 5 && d ? 1.5 : 1); };

/** Chord voicing for n voices in [lo, hi], moving as little as it can from the last one. style: 'close' | 'open' | 'shell' | 'quartal' | 'triad' */
export function voicing(ch, { n = 4, lo = 48, hi = 76, was = null, top = null, rootless = false, style = 'close', r = null } = {}) {
  let tones = [...ch.tones]; if (style === 'shell') tones = [ch.root, ...ch.tones.slice(1).filter((t) => mod(t - ch.root) !== 7)].slice(0, 3); else if (style === 'triad') tones = ch.tones.slice(0, 3); if (rootless && tones.length > 3) tones = tones.filter((t) => t !== ch.root); const all = [...tones]; for (const c of ch.color) if (all.length < n) all.push(c);
  const mid = was ? was.reduce((a, b) => a + b, 0) / was.length : (lo + hi) / 2, best = { c: 1e9, v: null }, must = ch.tones.filter((t) => [3, 4, 10, 11].includes(mod(t - ch.root)));
  const go = (v, from) => {
    if (v.length === n) {
      let c = 0.5 * Math.abs(v.reduce((a, b) => a + b, 0) / n - mid); if (was) for (const p of v) c += 0.55 * Math.min(...was.map((q) => Math.abs(q - p))); for (const m of must) if (!v.some((p) => mod(p) === m)) c += 7; for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1]; c += (d < 2 ? 2.5 : 0) + (d > (style === 'open' ? 12 : 9) ? 3 : 0) + (v[i - 1] < 50 && d < 5 ? 3 : 0) + (style === 'open' && d < 4 ? 1.5 : 0) + (style === 'quartal' && d !== 5 ? 1.2 : 0); } if (new Set(v.map((p) => mod(p))).size < Math.min(n, all.length)) c += 3; if (top !== null) c += 1.4 * Math.abs(v[n - 1] - top); if (r) c += 1.5 * r(); if (c < best.c) { best.c = c; best.v = v; } return;
    }
    for (let p = from; p <= hi && p < from + 14; p++) if (all.includes(mod(p))) go([...v, p], p + 1);
  };
  const base = clamp(Math.round(mid - (style === 'open' ? 9 : 6)), lo, Math.max(lo, hi - 10)); for (let p = Math.max(lo, base - 5); p <= Math.min(hi - 7, base + 6); p++) if (all.includes(mod(p))) go([p], p + 1); return best.v || all.slice(0, n).map((t) => near(mid, [t])).sort((a, b) => a - b);
}

/** The key and mode that fit a weighted set of pitch classes best (12 weights); with a guess, prefer to stay there. */
export function findKey(w, stay = null) {
  const total = w.reduce((a, b) => a + b, 0) || 1; let best = null; for (const mode of ['major', 'mixolydian', 'dorian', 'minor', 'lydian', 'phrygian']) for (let key = 0; key < 12; key++) { const s = MODES[mode].map((x) => mod(x + key)); let c = 0; for (const p of s) c += w[p]; c = c / total + 0.55 * w[key] / total + 0.22 * w[mod(key + 7)] / total + 0.12 * w[mod(key + MODES[mode][2])] / total + (stay && stay.key === key ? 0.05 : 0) + (stay && stay.mode === mode ? 0.02 : 0); if (!best || c > best.fit) best = { key, mode, fit: c }; } return best;
}
/** Chords of a mode that go round without a goal, for playing on one color. */
export const VAMPS = { major: ['I', 'IV'], mixolydian: ['I7', 'bVII'], dorian: ['i7', 'IV7'], minor: ['i7', 'bVI'], lydian: ['Imaj7', 'II'], phrygian: ['i7', 'bII'], blues: ['I7', 'IV7'] };
/** Where a pitch class lies on the circle of fifths, as a hue from 0 to 360. */
export const hueOf = (pc) => mod(pc * 7) * 30;
