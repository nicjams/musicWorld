// The Akai EWI 5000 in numbers: where every key, roller and plate sits, and the fingering charts of its manual.
// Plain data and small functions, no drawing: the fingering, the hands, the 3D model and the tests all use it.
//
// The frame is the instrument's own: x to the right of someone facing the player, y along the body toward the
// mouthpiece (0 at the bottom end), z out of the front, 0 on the front face. Millimeters here; M turns them to meters.
//
// Places are measured off the front and back drawings on page 9 of Akai's User Guide, scaled to the 676 mm of its
// technical specifications; depths come from a photograph of the side.
export const LENGTH = 676, WIDTH = 43, DEPTH = 45;
export const M = ([x, y, z]) => [x / 1000, y / 1000 - 0.335, z / 1000];   // meters, y centered on the body

const bar = (k, a, b, press, top = 3.2) => ({ k, kind: 'bar', a, b, press, top });
const round = (k, x, y) => ({ k, kind: 'round', at: [x, y], press: [x, y], top: 3.4 });
/** Keys K1 to K13 as the manual numbers them. press: where the finger lands; top: height above the front face. */
export const KEYS = [
  round(1, 0, 432.6),
  { k: 2, kind: 'bis', at: [0, 421], press: [0, 421], top: 2.6 },
  round(3, 0, 407.3),
  round(4, 0, 384.1),
  bar(5, [-5.9, 363], [15.8, 367], [7, 365.4]),
  bar(6, [-5.9, 348.6], [24, 354.2], [13, 352.2]),
  bar(7, [6, 313.4], [-16.5, 316.6], [-6, 315]),
  round(8, 0, 295.4),
  round(9, 0, 272.4),
  round(10, -2.1, 249.2),
  bar(11, [1.1, 230], [-16.5, 234.6], [-11, 233.2], 5.5),
  bar(12, [1.1, 217.2], [-25, 224], [-15, 221.4], 5.5),
  bar(13, [1.1, 203.8], [-33, 212.7], [-18, 208.8], 5.5),
];
export const keyOf = (k) => KEYS[k - 1];
export const KEY_NAME = ['', 'B', 'bis', 'A', 'G', 'G♯', 'low B', 'side B♭', 'F', 'E', 'D', 'E♭', 'low C♯', 'low C'];

/** The eight octave rollers from the top, 5 and 6 knurled; the thumb lies in one of the seven gaps between them. */
export const ROLLERS = Array.from({ length: 8 }, (_, i) => 463.2 - i * 11.53);
export const ROLLER_X = 1.6, ROLLER_BACK = -46.5;          // their middle, and how far back the thumb touches them
export const gapY = (oct) => (ROLLERS[4 - oct] + ROLLERS[5 - oct]) / 2;   // oct: +4 at the top, 0 between the knurled two, -2
export const GROUND_X = 12.6, GLIDE_X = -10;               // plates beside the rollers (seen from the front)
export const THUMB_REST = [1.5, 285.5, -45.5], BEND_UP = 301, BEND_DOWN = 270;    // right thumb: ground plate, bend plates
export const OCTAVES = [-2, -1, 0, 1, 2, 3, 4];

// ---------------------------------------------------------------- which finger covers which keys
// Fingers: L1 L2 L3 L4 (index to pinky of the left hand) = 0-3, R1-R4 = 4-7.
export const FINGERS = ['L1', 'L2', 'L3', 'L4', 'R1', 'R2', 'R3', 'R4'];
const FINGER_OF = [, 0, 0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7, 7];
export const fingerOf = (k) => FINGER_OF[k];
/** Neighboring keys that one finger can cover together. */
export const PAIRS = [[1, 2], [7, 8], [12, 13]];
/** keys -> what each of the eight fingers holds: 0, a key, or 100 a + b for a covered pair. */
export function hold(keys) {
  const h = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const k of keys) { const f = fingerOf(k); h[f] = h[f] ? h[f] * 100 + k : k; }
  return h;
}
export const keysOf = (held) => (held > 100 ? [Math.floor(held / 100), held % 100] : held ? [held] : []);
/** Where the middle of the fingertip goes for what it holds: [x, y, top]. */
export function pressAt(held) {
  const ks = keysOf(held).map(keyOf);
  if (held === 102) return [0, 426.6, 3.4];
  if (held === 708) return [-3.5, 306, 3.4];
  return [0, 1].map((i) => ks.reduce((s, k) => s + k.press[i], 0) / ks.length).concat(Math.max(...ks.map((k) => k.top)));
}

// ---------------------------------------------------------------- fingering charts, User Guide pages 39-43
// 'note semitones: keys', semitones counted from the C# that the open instrument plays. "alt" marks the manual's alternatives.
const ALL = '1 3 4 8 9 10';
const chart = (rows) => rows.trim().split('\n').map((r) => {
  const [head, keys] = r.split(':'), [name, semi, alt] = head.trim().split(/\s+/);
  return { name, semi: +semi, alt: !!alt, keys: keys.replace('ALL', ALL).trim().split(/\s+/).filter(Boolean).map(Number).sort((a, b) => a - b) };
});
export const MODES = {
  ewi: { label: 'EWI', code: 'EI', about: 'Akai’s standard, close to a recorder or a sax.', rows: chart(`
    A# -15: ALL 6 12 13
    B -14: ALL 6 13
    C -13: ALL 13
    C# -12: ALL 5 13
    D -11: ALL
    D# -10: ALL 11
    E -9: 1 3 4 8 9
    F -8: 1 3 4 8
    F# -7: 1 3 4 9
    G -6: 1 3 4
    G# -5: 1 3 4 5
    A -4: 1 3
    A# -3: 1 3 7
    A# -3 alt: 1 2
    B -2: 1
    C -1: 3
    C# 0:
    D 1: 5`) },
  sax: { label: 'Saxophone', code: 'SA', about: 'As on a sax, with its bis, side and 1+1 B♭.', rows: chart(`
    A# -15: ALL 6 12 13
    B -14: ALL 6 13
    B -14 alt: ALL 12 13
    C -13: ALL 13
    C -13 alt: ALL 6 12
    C# -12: ALL 5 13
    C# -12 alt: ALL 12
    D -11: ALL
    D# -10: ALL 11
    E -9: 1 3 4 8 9
    F -8: 1 3 4 8
    F# -7: 1 3 4 9
    G -6: 1 3 4
    G# -5: 1 3 4 5
    A -4: 1 3
    A# -3: 1 3 7
    A# -3 alt: 1 8
    A# -3 alt: 1 2
    B -2: 1
    C -1: 3
    C# 0:
    D 1: 7`) },
  flute: { label: 'Flute', code: 'FL', about: 'As on a C flute, except the C.', rows: chart(`
    C -13: ALL 13
    C# -12: ALL 12
    D -11: ALL
    D# -10: ALL 11
    E -9: 1 3 4 8 9
    F -8: 1 3 4 8
    F# -7: 1 3 4 10
    F# -7 alt: 1 3 4 9
    G -6: 1 3 4
    G# -5: 1 3 4 5
    A -4: 1 3
    A -4 alt: 1 5 8
    A# -3: 1 8
    A# -3 alt: 1 7
    B -2: 1
    C -1: 3
    C# 0:`) },
  oboe: { label: 'Oboe', code: 'Ob', about: 'As on an oboe, with the half-hole C♯ to E♭.', rows: chart(`
    A# -15: ALL 6 11
    B -14: ALL 5 11
    C -13: ALL 11
    C# -12: ALL 12
    D -11: ALL
    D# -10: ALL 13
    D# -10 alt: ALL 6
    E -9: 1 3 4 8 9
    F -8: 1 3 4 7 8 9
    F -8 alt: 1 3 4 8 10
    F -8 alt: 1 3 4 6 8 9
    F# -7: 1 3 4 9
    G -6: 1 3 4
    G# -5: 1 3 4 5
    G# -5 alt: 1 3 4 7
    A -4: 1 3
    A# -3: 1 3 8
    B -2: 1
    C -1: 1 8
    C# 0: ALL 2 12
    C# 0 alt: 1 5 8
    D 1: ALL 2
    D# 2: ALL 2 13`) },
  evi: { label: 'EVI (valves)', code: 'Eu', about: 'Trumpet valves in the right hand; the left index lowers a fourth.', rows: chart(`
    C# -12: ALL
    D -11: 1 3 4 8 10
    D# -10: 1 3 4 9 10
    E -9: 1 3 4 8 9
    F -8: 1 3 4 8
    F# -7: 1 3 4 9
    G -6: 1 3 4
    G# -5: 3 4 9 10
    A -4: 3 4 8 9
    A# -3: 3 4 8
    B -2: 3 4 9
    C -1: 3 4`) },
};

/**
 * The note of the open instrument with the thumb between the knurled rollers. The 5000's guide calls it only
 * "standard pitch". The guide of the EWI4000s, whose keys and rollers are the same, gives the whole range as MIDI
 * 22 to 111; with 15 semitones below the open C# and 2 above, and 2 octaves down and 4 up, that makes it C#4 = 61.
 */
export const OPEN = 61;
export const homeOf = (S) => OPEN + (+S?.home || 0);
/** Every documented way to finger a MIDI pitch: { row, oct, keys, hold, alt }. */
export function waysOf(m, mode = 'ewi', open = OPEN) {
  const out = [];
  MODES[mode].rows.forEach((r, row) => {
    const oct = (m - open - r.semi) / 12;
    if (Number.isInteger(oct) && oct >= -2 && oct <= 4) out.push({ row, oct, keys: r.keys, hold: r.hold ||= hold(r.keys), alt: r.alt });
  });
  return out;
}
/** The pitch of a set of keys and an octave, from the chart; null when the chart does not have it. */
export function pitchOf(keys, oct, mode = 'ewi', open = OPEN) {
  const id = [...keys].sort((a, b) => a - b).join(), r = MODES[mode].rows.find((x) => x.keys.join() === id);
  return r ? open + r.semi + 12 * oct : null;
}
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'], SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Note name, spelled for a key signature (sharps > 0, flats < 0). */
export const noteName = (m, key = 0, oct = true) => (key < -1 ? FLAT : key > 2 ? SHARP : NAMES)[((m % 12) + 12) % 12] + (oct ? Math.floor(m / 12) - 1 : '');
export const octName = (o) => (o > 0 ? '+' + o : o < 0 ? '−' + -o : '0');
