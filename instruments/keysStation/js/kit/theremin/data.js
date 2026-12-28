// The Etherwave Standard as data: its controls, the laws of its two fields, and a set of sounds.
// The laws follow the circuit description in Moog's "Understanding, Customizing, and Hot-Rodding Your
// Etherwave Theremin". Distances are in millimeters, pitches in MIDI semitones.
import { defaults, flag, num, pick } from '../../spec.js';
export const rig = { name: 'Moog Etherwave Theremin', short: 'Etherwave', lo: 36, hi: 96, octaves: [0, 0], keysAt: 0, height: 1.10, size: [0.70, 0.52, 0.16], sounds: [[78, 'Theremin'], [79, 'Ocarina'], [82, 'Solo lead'], [85, 'Voice lead'], [54, 'Synth voice'], [40, 'Violin'], [42, 'Cello'], [96, 'Science fiction']], play: 'touch', mono: true };

const pct = (name, def, o) => num(name, 0, 100, def, { unit: '%', step: 1, ...o }), sec = (name, min, max, def, o) => num(name, min, max, def, { unit: 's', log: true, ...o });
export const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const SCALES = [['Chromatic', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], ['Major', [0, 2, 4, 5, 7, 9, 11]], ['Minor', [0, 2, 3, 5, 7, 8, 10]], ['Harmonic minor', [0, 2, 3, 5, 7, 8, 11]], ['Dorian', [0, 2, 3, 5, 7, 9, 10]], ['Mixolydian', [0, 2, 4, 5, 7, 9, 10]], ['Major pentatonic', [0, 2, 4, 7, 9]], ['Minor pentatonic', [0, 3, 5, 7, 10]], ['Blues', [0, 3, 5, 6, 7, 10]], ['Whole tone', [0, 2, 4, 6, 8, 10]]];
export const BODIES = ['None', 'Cello', 'Voice ah', 'Voice oo', 'Old speaker'], ROOMS = ['Spring', 'Plate', 'Hall'], RANGES = ['4 octaves', '5 octaves', '6 octaves'], BAR = ['Mutes', 'Plays', 'Does nothing'], CLICK = ['Same as space', 'Vibrato', 'Does nothing'];
export const params = {
  // the four knobs of the front, 0 to 10
  volume: num('Volume tuning', 0, 10, 5), pitch: num('Pitch tuning', 0, 10, 5), waveform: num('Waveform', 0, 10, 5), brightness: num('Brightness', 0, 10, 5),
  // inside the cabinet: how it is trimmed
  range: pick('Pitch range', RANGES, 1), lock: num('Zero-beat coupling', 1, 30, 7, { unit: 'Hz', log: true }), wander: pct('Wander', 20), sub: pct('Octave below', 0),
  // amplifier and room
  body: pick('Body', BODIES), bodyAmt: pct('Body amount', 60), bass: num('Bass', -12, 12, 0, { unit: 'dB' }), treble: num('Treble', -12, 12, 0, { unit: 'dB' }), drive: pct('Amp drive', 0),
  echo: pct('Echo', 0), echoTime: sec('Echo time', 0.05, 1.5, 0.38), echoFeed: pct('Echo repeats', 35, { max: 90 }), room: pick('Reverb', ROOMS, 1), reverb: pct('Reverb amount', 22), decay: sec('Reverb time', 0.4, 8, 2),
  // helps for the hand
  even: pct('Even spacing', 0), octave: num('Field octave', -2, 1, 0, { step: 1 }), smooth: sec('Hand smoothing', 0.001, 0.5, 0.001), snap: pct('Snap to scale', 0), scale: pick('Scale', SCALES.map((s) => s[0])), root: pick('Root', ROOTS), bar: pick('Space bar', BAR), click: pick('Mouse button', CLICK), steady: flag('Steady volume'),
  vib: pct('Vibrato depth', 35, { show: (v) => `±${Math.round(v * 1.5)} cents` }), vibRate: num('Vibrato speed', 2, 9, 5.6, { unit: 'Hz' }), still: pct('Vibrato when still', 0),
  // for keyboards and songs
  glide: sec('Glide', 0.005, 1, 0.09), attack: sec('Attack', 0.005, 1.5, 0.07), release: sec('Release', 0.01, 2, 0.14), late: pct('Late vibrato', 60), velo: pct('Velocity', 40), bendRange: num('Bend range', 1, 24, 2, { step: 1 }),
};

// ---------------------------------------------------------------- the pitch field
// The rod's circuit (40 mH and about 8 pF) pulls the variable oscillator (285 kHz) up by s, where s (s + g) = PULL and
// g is how far the two are out of tune. A nearing hand adds capacitance, widens g and lets the oscillator fall back.
const PULL = 48e6, up = (g) => (Math.sqrt(g * g + 4 * PULL) - g) / 2, gap = (s) => PULL / s - s;
const TOUCH = [1500, 3000, 5000], NEAR = 20, FAR = 720, HAND = 787e3 * NEAR * NEAR;   // Hz with a finger on the rod; mm
const LOW = -20;                                           // "no tone": zero beat, as a pitch
const hz = (f) => 69 + 12 * Math.log2(f / 440);
/** The beat for a hand d mm from the rod, before the oscillators lock. The Pitch knob moves the fixed oscillator. */
function beat(p, d) { const g = gap(TOUCH[p.range]), k = p.pitch / 5 - 1, trim = k < 0 ? 260 * k * k : -90 * k ** 1.5; return up(g + HAND / (FAR + NEAR) ** 2) + trim - up(g + HAND / (d + NEAR) ** 2); }
/** What is heard: two oscillators closer than the coupling pull into step, and the tone stops. */
function real(p, d) { const b = beat(p, d), f2 = b * b - p.lock * p.lock; return f2 > 0.25 ? Math.max(LOW, hz(Math.sqrt(f2))) : LOW; }
/** The pitch of a hand d mm from the rod. Even spacing trades the real law for a straight one through the same two notes. */
export function pitchAt(p, d) {
  const a = real(p, d); if (!p.even || a <= LOW) return a <= LOW ? LOW : a + 12 * p.octave;
  const hi = real(p, 60), lo = Math.max(24, real(p, 560)), line = hi + (lo - hi) * (d - 60) / 500, k = p.even / 100 * Math.min(1, Math.max(0, (FAR - 40 - d) / 80)); return a + (line - a) * k + 12 * p.octave;
}
/** How far the hand is for a pitch, or null when it is outside the field. */
export function placeOf(p, m) { let a = 0, b = FAR; if (m > pitchAt(p, a)) return null; while (b > 300 && pitchAt(p, b) > pitchAt(p, b - 10)) b -= 10; if (m < pitchAt(p, b)) return null; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (pitchAt(p, c) > m) a = c; else b = c; } return a; }

// ---------------------------------------------------------------- the volume field
// The loop's circuit is a resonance that the hand detunes; its voltage opens the amplifier, and below a threshold there is none.
const SHUT = 0.35;
/** Loudness 0..1 for a hand h mm above the loop: silent at 6 cm, soft at 10, nearly full at 35. */
export function loudAt(p, h) { const q = 1.2 * (1 - p.volume / 10) ** 2 + 26200 / (Math.max(0, h) + 40) ** 2, v = (1 / Math.sqrt(1 + q * q) - SHUT) / (1 - SHUT); return v > 0 ? v : 0; }
export function heightOf(p, v) { let a = 0, b = 420; for (let i = 0; i < 20; i++) { const c = (a + b) / 2; if (loudAt(p, c) < v) a = c; else b = c; } return a; }

/** A pitch drawn toward the notes of the scale. Partial snap leaves room to bend; full snap makes steps. */
export function snapped(p, m) {
  if (!p.snap) return m; const s = SCALES[p.scale][1], note = (n) => s.includes((((n - p.root) % 12) + 12) % 12); let a = Math.floor(m), b = a + 1; while (!note(a)) a--; while (!note(b)) b++;
  const u = (m - a) / (b - a), g = 1 / (1.02 - p.snap / 100), x = u ** g, y = (1 - u) ** g; return a + (b - a) * x / (x + y);
}

// ---------------------------------------------------------------- sounds
const P = (name, cat, o) => ({ name, cat, p: { ...defaults(params), ...o } });
export const CATS = ['Classic', 'Voices and strings', 'Space', 'Amplified', 'Easy to play'], INIT = P('Init', 'Classic', { reverb: 0, wander: 0 });
export const patches = [
  P('Etherwave', 'Classic', {}),
  P('Concert Soloist', 'Classic', { waveform: 6.4, brightness: 3.4, body: 2, bodyAmt: 28, room: 2, reverb: 34, decay: 2.6, treble: -2, vibRate: 5.9, vib: 42, late: 60, attack: 0.09 }),
  P('Pure Whistle', 'Classic', { waveform: 5.6, brightness: 0, reverb: 28, decay: 2.4 }),
  P('Dark Hollow', 'Classic', { waveform: 6.6, brightness: 4.4, treble: -9, bass: 2, room: 2, reverb: 30, decay: 3 }),
  P('Cello Hand', 'Voices and strings', { waveform: 2.4, brightness: 5.2, body: 1, bodyAmt: 75, treble: -2, octave: -1, room: 2, reverb: 24, decay: 1.9, vibRate: 5.2, late: 55, attack: 0.11, glide: 0.11 }),
  P('Wordless Soprano', 'Voices and strings', { waveform: 5.2, brightness: 4, body: 2, bodyAmt: 85, room: 2, reverb: 36, decay: 3, vibRate: 5.8, vib: 48, late: 70, attack: 0.12, glide: 0.12 }),
  P('Humming Choirboy', 'Voices and strings', { waveform: 6, brightness: 2.6, body: 3, bodyAmt: 80, room: 1, reverb: 34, decay: 2.8, late: 35, attack: 0.1 }),
  P('Flying Saucer', 'Space', { waveform: 5.4, brightness: 7, vib: 100, vibRate: 7.2, still: 80, late: 100, echo: 34, echoTime: 0.31, echoFeed: 55, room: 0, reverb: 38, decay: 3.4, glide: 0.3 }),
  P('Haunted Attic', 'Space', { waveform: 4.2, brightness: 3, wander: 65, lock: 15, body: 4, bodyAmt: 70, room: 0, reverb: 55, decay: 4.2, vibRate: 5, still: 40, late: 70, glide: 0.18 }),
  P('Deep Space', 'Space', { waveform: 6, brightness: 3.6, sub: 45, smooth: 0.05, echo: 38, echoTime: 0.62, echoFeed: 62, room: 2, reverb: 50, decay: 7, attack: 0.35, release: 0.6, glide: 0.35 }),
  P('Bright Reed', 'Amplified', { waveform: 0, brightness: 10, treble: 6, bass: -2, room: 1, reverb: 18, decay: 1.6 }),
  P('Octave Below', 'Amplified', { waveform: 3.4, brightness: 6, sub: 90, bass: 3, drive: 15, room: 0, reverb: 20, decay: 2 }),
  P('Tube Combo', 'Amplified', { waveform: 5.2, brightness: 6.5, drive: 72, treble: -1, bass: 1, body: 4, bodyAmt: 45, room: 0, reverb: 32, decay: 2.4, echo: 14, echoTime: 0.36 }),
  P('Pentatonic Helper', 'Easy to play', { range: 0, even: 100, snap: 85, scale: 7, root: 9, smooth: 0.02, still: 30, brightness: 4, echo: 18, echoTime: 0.42, reverb: 30 }),
  P('First Steps in C', 'Easy to play', { range: 0, even: 100, snap: 65, scale: 1, smooth: 0.03, still: 35, wander: 8, waveform: 6, brightness: 3.6, reverb: 26 }),
  P('Space Bar Plays', 'Easy to play', { even: 60, snap: 35, steady: true, bar: 1, click: 0, still: 30, smooth: 0.015, attack: 0.06, release: 0.16, reverb: 26 }),
];
/** Turns each sound up or down so that all are equally loud (tools/levels.mjs). */
export const LEVELS = {"Etherwave":0.91,"Concert Soloist":0.93,"Pure Whistle":0.89,"Dark Hollow":0.83,"Cello Hand":0.57,"Wordless Soprano":0.7,"Humming Choirboy":0.54,"Flying Saucer":0.76,"Haunted Attic":0.83,"Deep Space":1.34,"Bright Reed":0.94,"Octave Below":0.65,"Tube Combo":0.52,"Pentatonic Helper":0.88,"First Steps in C":0.88,"Space Bar Plays":0.87};
