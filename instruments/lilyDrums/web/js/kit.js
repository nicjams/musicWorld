// The drum kit as plain data, and everything that follows from where its pieces stand: which piece
// plays each sound of a song, where on it the stick lands, and what is in the way.
//
// Meters, y up. The player sits at x = z = 0 facing -z, so +x is the player's right.
//   piece  { id, type, name?, x, z, y, d, depth?, tilt, turn?, sound?, look? }
//   y is the height of the middle of the head (or cymbal); for a kick it follows from its size.
//   d and depth are inches, as drums are sold. tilt is degrees toward the player;
//   turn is degrees away from facing the player, counterclockwise from above.
//   kit    { name, finish, double, pieces: [...], map: { midiNote: pieceId }, front?: words on the kick, rug?, frame?, behind? }

export const INCH = 0.0254;

/** kind: how it is drawn and struck. notes: the General MIDI sounds it makes itself, first = its own. */
const HEAD = { skin: 'Natural head', mesh: 'Mesh head' }, BRONZE = { dark: 'Dark' }, SHELL = { sunburst: 'Sunburst', red: 'Red', black: 'Black' };
export const TYPES = {
  kick:   { label: 'Kick drum',  kind: 'kick',   d: 22, depth: 18, y: 0.28, tilt: 0,  notes: [36, 35], sizes: [16, 28], depths: [10, 22] },
  snare:  { label: 'Snare',      kind: 'drum',   d: 14, depth: 5.5, y: 0.66, tilt: 3, notes: [38, 40, 37, 39], sizes: [10, 15], depths: [3, 8] },
  tom:    { label: 'Tom',        kind: 'drum',   d: 12, depth: 8,  y: 0.84, tilt: 18, notes: [48, 50, 47, 45, 43, 41], sizes: [6, 16], depths: [2, 14] },
  floor:  { label: 'Floor tom',  kind: 'drum',   d: 16, depth: 15, y: 0.66, tilt: 4,  notes: [43, 41, 45, 47, 48, 50], sizes: [12, 20], depths: [2, 18] },
  hihat:  { label: 'Hi-hat',     kind: 'cymbal', d: 14, y: 0.90, tilt: 0,  notes: [42, 46, 44], sizes: [10, 16] },
  crash:  { label: 'Crash',      kind: 'cymbal', d: 16, y: 1.16, tilt: 16, notes: [49, 57], sizes: [12, 20] },
  ride:   { label: 'Ride',       kind: 'cymbal', d: 20, y: 0.98, tilt: 14, notes: [51, 59, 53], sizes: [16, 24] },
  splash: { label: 'Splash',     kind: 'cymbal', d: 10, y: 1.08, tilt: 14, notes: [55], sizes: [6, 12] },
  china:  { label: 'China',      kind: 'cymbal', d: 18, y: 1.22, tilt: 22, notes: [52], sizes: [12, 22] },
  cowbell:{ label: 'Cowbell',    kind: 'bell',   d: 7,  y: 0.92, tilt: 0,  notes: [56], sizes: [4, 10] },
  block:  { label: 'Jam block',  kind: 'bell',   d: 6.5, y: 0.92, tilt: 0, notes: [76, 77, 75], sizes: [4, 10], step: 0.5, thick: 0.05 },
  tamb:   { label: 'Tambourine', kind: 'bell',   d: 9,  y: 1.00, tilt: 0,  notes: [54], sizes: [6, 12] },
  roto:   { label: 'Rototom',    kind: 'roto',   d: 8,  y: 0.98, tilt: 14, notes: [65, 66, 50, 48, 47, 45], sizes: [6, 18], thick: 0.09 },
  conga:  { label: 'Conga',      kind: 'skin',   d: 11.75, y: 0.762, tilt: 0, notes: [63, 64, 62], sizes: [9, 14], step: 0.25, depth: 30, depths: [22, 32], wide: 1.13 },
  // a sample pad: nine pads that play anything, one for each of these and shared by the rest
  multi:  { label: 'Sample pad', kind: 'multi',  d: 14, y: 0.94, tilt: 14, notes: [54, 39, 58, 69, 70, 81, 80, 82, 75], sizes: [12, 16], thick: 0.08 },
  bongo:  { label: 'Bongo',      kind: 'skin',   d: 7.25, y: 0.88, tilt: 6, notes: [60, 61], sizes: [6, 10], step: 0.125, thick: 0.165 },
};

/** The colors a piece can have besides its usual one. */
for (const [looks, types] of [[HEAD, ['snare', 'tom', 'floor']], [BRONZE, ['hihat', 'crash', 'ride', 'splash', 'china']], [SHELL, ['conga', 'bongo']], [{ blue: 'Blue', red: 'Red', orange: 'Orange', green: 'Green' }, ['block']]]) for (const t of types) TYPES[t].looks = looks;

export const NOTE_NAMES = { 35: 'Kick 2', 36: 'Kick', 37: 'Side stick', 38: 'Snare', 39: 'Clap', 40: 'Snare 2', 41: 'Low floor tom', 42: 'Closed hat',
  43: 'Floor tom', 44: 'Pedal hat', 45: 'Low tom', 46: 'Open hat', 47: 'Low-mid tom', 48: 'High-mid tom', 49: 'Crash', 50: 'High tom', 51: 'Ride',
  52: 'China', 53: 'Ride bell', 54: 'Tambourine', 55: 'Splash', 56: 'Cowbell', 57: 'Crash 2', 58: 'Vibraslap', 59: 'Ride 2', 60: 'High bongo',
  61: 'Low bongo', 62: 'Muted conga', 63: 'High conga', 64: 'Low conga', 65: 'High timbale', 66: 'Low timbale', 67: 'High agogo', 68: 'Low agogo',
  69: 'Cabasa', 70: 'Maracas', 75: 'Claves', 76: 'High block', 77: 'Low block', 80: 'Muted triangle', 81: 'Triangle', 82: 'Shaker' };

const TOMS = [50, 48, 47, 45, 43, 41];                      // high to low
const PITCH = [65, 66, ...TOMS];                            // with the rototoms, which sound like timbales
const isTom = (p) => p.type === 'tom' || p.type === 'floor', tuned = (p) => isTom(p) || p.type === 'roto';
// up to this many inches across, this sound
const TOM_SIZES = [[10.9, 50], [12.7, 48], [13.7, 47], [14.9, 45], [16.9, 43], [99, 41]];
const BY_SIZE = { tom: TOM_SIZES, floor: TOM_SIZES, roto: [[7, 65], [9, 66], [11, 50], [13, 48], [15, 47], [99, 45]], conga: [[11.4, 63], [99, 64]], bongo: [[7.9, 60], [99, 61]], block: [[7, 76], [99, 77]] };
export const bySize = (p) => p.type in BY_SIZE;

/** The sound a piece makes when struck plainly. For drums and blocks it follows from the size: bigger is lower. */
export function soundOf(p) {
  if (p.sound) return p.sound;
  if (bySize(p)) return BY_SIZE[p.type].find(([d]) => p.d <= d)[1];
  return TYPES[p.type].notes[0];
}
export const nameOf = (p) => p.name || TYPES[p.type].label;

// ---------------------------------------------------------------- ready-made kits
// [type, x, z, height, inches across, tilt, depth, name, more]; anything left out is the type's usual
const make = (name, finish, rows, extra = {}) => ({
  name, finish, double: false, map: {}, ...extra,
  pieces: rows.map(([type, x, z, y, d, tilt, depth, label, more], i) => tidy({ id: 'p' + (i + 1), type, x, z, y, d, tilt, depth, ...(label ? { name: label } : {}), ...more })),
});

/** Fill in what a piece leaves out, and keep everything within its limits. */
export function tidy(p) {
  const T = TYPES[p.type] || TYPES.tom, num = (v, or) => (Number.isFinite(+v) && v !== null && v !== '' && v !== undefined ? +v : or);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const out = { id: String(p.id), type: TYPES[p.type] ? p.type : 'tom', x: clamp(num(p.x, 0), -1.6, 1.6), z: clamp(num(p.z, -0.7), -2, 0.5),
    d: clamp(num(p.d, T.d), ...T.sizes), tilt: T.kind === 'kick' ? 0 : clamp(num(p.tilt, T.tilt), -30, 60) };
  if (T.depths) out.depth = clamp(num(p.depth, T.depth), ...T.depths);
  out.y = T.kind === 'kick' ? out.d * INCH / 2 : clamp(num(p.y, T.y), 0.35, 1.7);
  const turn = Math.round(num(p.turn, 0)) % 360; if (turn && T.kind !== 'kick') out.turn = turn > 180 ? turn - 360 : turn < -180 ? turn + 360 : turn;
  if (p.name) out.name = String(p.name).slice(0, 24);
  if (T.notes.includes(+p.sound)) out.sound = +p.sound;
  if (T.looks && Object.hasOwn(T.looks, p.look)) out.look = p.look;
  return out;
}

/** Read a kit from a file or from storage; throws if it is not one. */
export function readKit(k) {
  if (!k || !Array.isArray(k.pieces)) throw new Error('This file is not a drum kit.');
  const ids = new Set();
  const pieces = k.pieces.slice(0, 40).filter((p) => p && TYPES[p.type]).map((p, i) => {
    let id = String(p.id || 'p' + (i + 1));
    while (ids.has(id)) id += 'b';
    ids.add(id);
    return tidy({ ...p, id });
  });
  const map = {};
  for (const [n, id] of Object.entries(k.map || {})) if (ids.has(String(id)) && +n > 0) map[+n] = String(id);
  return { name: String(k.name || 'My kit').slice(0, 40), finish: k.finish in FINISHES ? k.finish : 'red', double: !!k.double, map, pieces, ...(k.front ? { front: String(k.front).slice(0, 16) } : {}), ...(k.rug === 'charcoal' ? { rug: k.rug } : {}), ...(k.frame === 'rack' ? { frame: k.frame } : {}), ...(PRESETS.some((q) => q.name === k.behind) ? { behind: k.behind } : {}) };
}

export const FINISHES = {
  butterscotch: { label: 'Butterscotch satin', shell: '#dba95c', satin: true }, caramel: { label: 'Caramel satin', shell: '#e58c3d', satin: true },
  candy: { label: 'Candy apple satin', shell: '#a01d22', satin: true }, chocolate: { label: 'Chocolate satin', shell: '#5a3220', satin: true },
  licorice: { label: 'Licorice satin', shell: '#25242a', satin: true },
  red: { label: 'Red', shell: '#8d1420' }, blue: { label: 'Blue', shell: '#1c3f8f' }, maple: { label: 'Maple', shell: '#b9793c' },
  black: { label: 'Black', shell: '#17181c' }, pearl: { label: 'Pearl', shell: '#dfe0e4' }, green: { label: 'Green', shell: '#14563f' },
  pads: { label: 'Electronic pads', shell: '#1b1c20' },
};

const skin = { look: 'skin' }, mesh = { look: 'mesh' }, dark = { look: 'dark' };
export const PRESETS = [
  // a real one, after photos: a Yamaha Tour Custom Maple with rototoms over jam blocks beyond the hi-hat, and LP congas and bongos
  make('Tour Custom', 'caramel', [
    ['kick', 0.12, -0.64, 0, 22, 0, 16], ['snare', -0.175, -0.467, 0.66, 14, 3, 5.5, '', skin], ['hihat', -0.48, -0.52, 0.90, 14, 0, 0, '', dark],
    ['tom', -0.06, -0.83, 0.85, 10, 26, 7, 'High tom', skin], ['tom', 0.26, -0.83, 0.85, 12, 26, 8, 'Mid tom', skin], ['floor', 0.48, -0.42, 0.66, 16, 4, 15, '', skin],
    ['crash', -0.27, -0.98, 1.05, 18, 6, 0, '', dark], ['ride', 0.60, -0.92, 1.16, 20, 20, 0, '', dark],
    ['roto', -1.00, -0.21, 1.02, 6, 24, 0, 'High rototom'], ['roto', -0.96, -0.42, 1.02, 8, 24, 0, 'Mid rototom'], ['roto', -0.90, -0.67, 1.02, 10, 24, 0, 'Low rototom'],
    ['block', -0.84, -0.17, 0.84, 6.5, 0, 0, 'High jam block', { look: 'orange', turn: 89 }], ['block', -0.81, -0.40, 0.82, 7.5, 0, 0, 'Low jam block', { look: 'red', turn: 104 }],
    ['multi', -0.95, 0.13, 0.96, 14, 20, 0, 'Strike MultiPad', { turn: -14 }],
    ['conga', 0.75, -0.06, 0.79, 10, 0, 28, 'High conga', { look: 'sunburst' }], ['conga', 0.70, 0.26, 0.79, 11, 0, 28, 'Low conga', { look: 'sunburst', sound: 64 }],
    ['bongo', 0.95, -0.02, 1.02, 6.75, 16, 0, 'High bongo', { look: 'red' }], ['bongo', 0.93, 0.20, 1.02, 8, 16, 0, 'Low bongo', { look: 'red' }]],
  { front: 'YAMAHA', rug: 'charcoal', behind: 'Roland TD-17KV' }),
  make('Five-piece', 'red', [
    ['kick', 0.12, -0.64], ['snare', -0.10, -0.46], ['hihat', -0.48, -0.52], ['tom', -0.07, -0.84, 0.84, 12, 18, 8, 'High tom'],
    ['tom', 0.29, -0.84, 0.84, 13, 18, 9, 'Mid tom'], ['floor', 0.48, -0.42, 0.66, 16], ['crash', -0.44, -0.98, 1.16, 16],
    ['ride', 0.72, -0.82, 0.98, 20], ['crash', 0.40, -1.20, 1.24, 18, 16, 0, 'Crash 2']]),
  make('Four-piece', 'maple', [
    ['kick', 0.12, -0.64, 0, 22, 0, 14], ['snare', -0.10, -0.46], ['hihat', -0.48, -0.52], ['tom', 0.04, -0.84, 0.82, 13, 16, 9],
    ['floor', 0.48, -0.42, 0.66, 16], ['crash', -0.42, -0.98, 1.14, 18], ['ride', 0.56, -0.86, 0.96, 20]]),
  make('Jazz', 'pearl', [
    ['kick', 0.12, -0.62, 0, 18, 0, 14], ['snare', -0.08, -0.44, 0.65, 14, 0], ['hihat', -0.46, -0.48, 0.86], ['tom', 0.03, -0.80, 0.76, 12, 10, 8],
    ['floor', 0.44, -0.38, 0.64, 14, 0, 14], ['ride', 0.52, -0.78, 0.88, 22, 8], ['crash', -0.42, -0.94, 0.98, 18, 8, 0, 'Left crash']]),
  make('Big kit', 'black', [
    ['kick', 0.12, -0.66], ['snare', -0.10, -0.46], ['hihat', -0.50, -0.50], ['tom', -0.32, -0.86, 0.90, 8, 22, 7, 'Tom 1'],
    ['tom', -0.06, -0.92, 0.88, 10, 22, 7, 'Tom 2'], ['tom', 0.24, -0.92, 0.87, 12, 22, 8, 'Tom 3'], ['tom', 0.55, -0.80, 0.84, 14, 22, 10, 'Tom 4'],
    ['floor', 0.52, -0.36, 0.66, 16], ['floor', 0.76, 0.02, 0.66, 18, 4, 16, 'Low floor tom'], ['crash', -0.60, -1.02, 1.18, 16],
    ['crash', 0.40, -1.26, 1.26, 18, 18, 0, 'Crash 2'], ['ride', 0.94, -0.66, 1.02, 20], ['splash', 0.09, -1.10, 1.16], ['china', 0.78, -1.06, 1.36],
    ['cowbell', 0.30, -0.66, 0.80]], { double: true }),
  make('Essentials', 'green', [
    ['kick', 0.12, -0.60, 0, 20, 0, 14], ['snare', -0.10, -0.46], ['hihat', -0.48, -0.50], ['ride', 0.42, -0.70, 0.92, 20]]),
  make('Roland TD-17KV', 'pads', [
    ['kick', 0.12, -0.70, 0, 16, 0, 10], ['snare', -0.10, -0.46, 0.66, 12, 6, 3, '', mesh], ['hihat', -0.46, -0.50, 0.88, 10, 6],
    ['tom', -0.13, -0.80, 0.84, 8, 26, 3, 'Tom 1', mesh], ['tom', 0.16, -0.83, 0.84, 8, 26, 3, 'Tom 2', mesh], ['tom', 0.45, -0.60, 0.78, 8, 20, 3, 'Tom 3', mesh],
    ['crash', -0.42, -0.98, 1.10, 12, 18], ['ride', 0.60, -0.90, 1.04, 12, 18]], { frame: 'rack', behind: 'Tour Custom', rug: 'charcoal' }),
];
for (const [i, s] of [[3, 48], [4, 47], [5, 43]]) PRESETS.at(-1).pieces[i].sound = s;     // pads are all small: say how they sound

/** The kit across the stool: the electronic one for an acoustic kit, and the other way round. */
export const acrossFrom = (kit) => (kit.frame ? 'Tour Custom' : 'Roland TD-17KV');
export const copyKit = (k) => JSON.parse(JSON.stringify(k));
/** Swap left and right, for a left-handed player. The hands and feet follow. */
export function mirror(kit) { for (const p of kit.pieces) { p.x = p.x ? -p.x : 0; if (p.turn) p.turn = -p.turn; } return kit; }

// ---------------------------------------------------------------- which piece plays what
const PREFER = {      // when a kit lacks the first, the next one stands in
  crash: ['crash', 'china', 'splash', 'ride', 'hihat'], ride: ['ride', 'crash', 'hihat', 'china'], hihat: ['hihat', 'ride', 'crash'],
  splash: ['splash', 'crash', 'china', 'ride', 'hihat'], china: ['china', 'crash', 'splash', 'ride', 'hihat'], cowbell: ['cowbell', 'block', 'multi', 'ride', 'hihat'],
  block: ['block', 'cowbell', 'multi', 'snare'], tamb: ['tamb', 'multi', 'hihat', 'ride'], snare: ['snare', 'tom', 'floor'], kick: ['kick'], shaker: ['multi', 'tamb', 'hihat', 'ride'], sample: ['multi', 'snare', 'tom', 'floor'],
};
const typeOfNote = (n) => (n === 35 || n === 36 ? 'kick' : [37, 38, 40].includes(n) ? 'snare' : [42, 44, 46].includes(n) ? 'hihat'
  : n === 49 || n === 57 ? 'crash' : [51, 53, 59].includes(n) ? 'ride' : n === 52 ? 'china' : n === 55 ? 'splash' : n === 54 ? 'tamb'
  : n === 56 || n === 67 || n === 68 ? 'cowbell' : [75, 76, 77].includes(n) ? 'block' : [69, 70, 80, 81, 82].includes(n) ? 'shaker' : n === 39 || n >= 58 ? 'sample' : 'snare');

/**
 * For the sounds a song uses, the piece that plays each: Map(note -> piece or null).
 * Your own choices in kit.map win. Toms keep their order from high to low; when the song has more of
 * them than the kit, the rototoms take the highest, and only then do two share a drum.
 */
export function assign(kit, notes) {
  const out = new Map(), used = [...notes].sort((a, b) => a - b), by = (t) => kit.pieces.filter((p) => p.type === t);
  const step = (p) => PITCH.indexOf(soundOf(p)) - 2;         // 0 for the highest tom, less for what is higher still
  const toms = kit.pieces.filter(tuned).sort((a, b) => step(a) - step(b) || a.d - b.d || a.x - b.x), kitToms = toms.filter(isTom);
  const sized = (t) => by(t).sort((a, b) => a.d - b.d);      // high to low
  const written = TOMS.filter((n) => used.includes(n));
  if (toms.length && written.length) {
    let best = null;
    const go = (i, from, cost, pick) => {
      if (best && cost >= best.cost) return;
      if (i === written.length) { best = { cost, pick: [...pick] }; return; }
      for (let j = from; j < toms.length; j++) {
        const shared = (pick.length && pick[pick.length - 1] === j ? 10 : 0) + (isTom(toms[j]) ? 0 : 4);
        pick.push(j);
        go(i + 1, j, cost + shared + Math.abs(step(toms[j]) - TOMS.indexOf(written[i])), pick);
        pick.pop();
      }
    };
    go(0, 0, 0, []);
    written.forEach((n, i) => out.set(n, toms[best.pick[i]]));
  }
  for (const n of used) {
    const own = kit.map[n] && kit.pieces.find((p) => p.id === kit.map[n]);
    if (own && (n !== 44 || own.type === 'hihat')) { out.set(n, own); continue; }
    if (out.has(n)) continue;
    if (n === 44) { out.set(n, by('hihat')[0] || null); continue; }           // the pedal: there is no other
    if (TOMS.includes(n)) { out.set(n, by('snare')[0] || null); continue; }
    if (n >= 60 && n <= 66) {                                                // bongos, congas, timbales
      const low = [61, 64, 66].includes(n), own = [n < 62 ? 'bongo' : n < 65 ? 'conga' : 'roto', n < 62 ? 'conga' : 'bongo'].map(sized).find((c) => c.length);
      if (own) out.set(n, own[low ? (n === 66 ? Math.min(1, own.length - 1) : own.length - 1) : 0]);
      else { const c = kitToms.length ? kitToms : toms; out.set(n, c[low ? Math.min(1, c.length - 1) : 0] || by('snare')[0] || null); }
      continue;
    }
    const type = typeOfNote(n);
    let piece = null;
    for (const t of PREFER[type]) { const c = t === 'block' ? sized(t) : by(t); if (c.length) { piece = c[(t === type && [57, 59, 35].includes(n)) || (t === 'block' && [77, 68].includes(n)) ? Math.min(1, c.length - 1) : 0]; break; } }
    out.set(n, piece);
  }
  return out;
}

/** The sound to play for a written note on this piece: its own when the piece can make it. */
export function voiced(note, p) {
  if (!p || p.type === 'multi') return note;
  if (tuned(p) || !TYPES[p.type].notes.includes(note)) return soundOf(p);
  return note;
}

// ---------------------------------------------------------------- shape
/** How far a piece reaches down from its top. A conga stands on the floor, or in a stand above it. */
export const thick = (p) => { const T = TYPES[p.type]; return p.type === 'conga' ? Math.min(p.depth * INCH, p.y - 0.005) : T.depths ? p.depth * INCH : p.type === 'hihat' ? 0.05 : T.thick || 0.01; };
/** Radius, and a frame on the surface: n is its normal, u points at the player (but for its turn), w to the side. w x n = u. */
export function frameOf(p) {
  const l = Math.hypot(p.x, p.z) || 1, q = (p.turn || 0) * Math.PI / 180, C = Math.cos(q), S = Math.sin(q);
  const hx = (-p.x * C - p.z * S) / l, hz = (p.x * S - p.z * C) / l, a = p.tilt * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { r: p.d * INCH / 2, n: [hx * s, c, hz * s], u: [hx * c, -s, hz * c], w: [hz, 0, -hx] };
}
/** How far a cymbal's surface lies below its middle at a fraction q of its radius. */
export const bow = (p, q) => {
  if (TYPES[p.type].kind !== 'cymbal') return 0;
  const R = p.d * INCH / 2, bell = 0.2;
  return q < bell ? 0.055 * R * (q / bell) ** 2 - 0.055 * R : 0.10 * R * ((q - bell) / (1 - bell)) ** 1.5;
};
/** The piece's surface: a function giving its height over a point of the floor, or -Infinity beside it. */
export function surface(p, grow = 0) {
  const r0 = p.d * INCH / 2;
  if (TYPES[p.type].kind === 'kick') {
    const r = r0 + grow, z1 = p.z + grow, z0 = p.z - p.depth * INCH - grow;
    return (x, z) => { const dx = x - p.x; return Math.abs(dx) < r && z < z1 && z > z0 ? p.y + Math.sqrt(r * r - dx * dx) : -Infinity; };
  }
  const { n } = frameOf(p), a = n[0] / n[1], c = n[2] / n[1], far = (r0 + grow) ** 2;
  return (x, z) => {
    const dx = x - p.x, dz = z - p.z, flat = dx * dx + dz * dz;
    if (flat > far) return -Infinity;
    const y = -(a * dx + c * dz), q2 = flat + y * y;
    return q2 > far ? -Infinity : p.y + y - bow(p, Math.min(1, Math.sqrt(q2) / r0));
  };
}
export const topAt = (p, x, z, grow = 0) => surface(p, grow)(x, z);

/** On a sample pad: which of the nine a sound is on, and where that is as fractions of the radius [across, toward the player]. */
export const padOf = (note) => { const i = TYPES.multi.notes.indexOf(note); return i < 0 ? note % 9 : i; };
export const PADS = [0.10, 0.66, -0.78].flatMap((a) => [-0.62, 0, 0.62].map((b) => [b, a]));
/** Where the stick lands: { p, n }. Sticks landing together on one piece stay a little apart. */
export function hitPoint(piece, note, hand) {
  const { r, n, u, w } = frameOf(piece), side = hand === 'R' ? 1 : -1, kind = TYPES[piece.type].kind;
  // w points to the player's right or left depending on where the piece is: make +side the hand's side
  const s = side * (w[0] >= 0 ? 1 : -1);
  let a, b;
  if (kind === 'multi') { const [x, z] = PADS[padOf(note)]; return { n, p: [0, 1, 2].map((i) => [piece.x, piece.y, piece.z][i] + u[i] * z * r + w[i] * x * r) }; }
  if (piece.type === 'hihat') { a = 0.74 * r; b = 0.03; }
  else if (piece.type === 'ride') { a = note === 53 ? 0.17 * r : 0.56 * r; b = note === 53 ? 0.005 : 0.03; }
  else if (kind === 'cymbal') { a = 0.86 * r; b = 0.03; }
  else if (kind === 'bell') { a = 0.2 * r; b = 0.012; }
  else if (note === 37) { a = 0.7 * r; b = 0.04; }
  else { a = 0.16 * r; b = Math.min(0.045, 0.3 * r); }
  const q = Math.hypot(a, b) / r, down = bow(piece, q);
  return { n, p: [0, 1, 2].map((i) => [piece.x, piece.y, piece.z][i] + u[i] * a + w[i] * b * s - n[i] * down) };
}

// ---------------------------------------------------------------- is it playable?
const SHOULDER = { R: [0.19, 1.14, 0.02], L: [-0.19, 1.14, 0.02] };
export const REACH = 0.92;           // arm, a bit of lean, and most of a stick
export function outOfReach(p) {
  if (TYPES[p.type].kind === 'kick') return Math.hypot(p.x, p.z) > 0.95 || p.z > -0.3;
  return Math.min(...['R', 'L'].map((h) => { const { p: q } = hitPoint(p, 0, h), s = SHOULDER[h]; return Math.hypot(q[0] - s[0], q[1] - s[1], q[2] - s[2]); })) > REACH + 0.22;
}
/** Do two pieces run into each other? Cymbals may hang over drums if there is room between. */
export function clash(a, b) {
  const box = (p) => {
    const T = TYPES[p.type], r = p.d * INCH / 2 * (T.wide || 1);
    if (T.kind === 'kick') return null;
    const s = Math.abs(Math.sin(p.tilt * Math.PI / 180)) * r;
    return { r: r * Math.cos(p.tilt * Math.PI / 180), top: p.y, low: p.y - thick(p), s };
  };
  const A = box(a), B = box(b);
  if (!A && !B) return Math.abs(a.x - b.x) < (a.d + b.d) * INCH / 2 && Math.abs(a.z - b.z) < Math.max(a.depth, b.depth) * INCH;
  if (!A || !B) {                                          // something over, or in, a kick drum
    const k = A ? b : a, o = A ? a : b, O = A || B, over = surface(k);
    for (let i = 0; i < 48; i++) for (const q of [1, 0.5]) if (O.low < over(o.x + q * O.r * Math.cos(i * Math.PI / 24), o.z + q * O.r * Math.sin(i * Math.PI / 24)) - 0.005) return true;
    return O.low < over(o.x, o.z) - 0.005;
  }
  const dist = Math.hypot(a.x - b.x, a.z - b.z);
  if (dist > A.r + B.r - 0.004) return false;
  // heights of both where they meet: the point between the two centers
  const k = A.r / (A.r + B.r), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k;
  const ya = topAt(a, x, z, 1), yb = topAt(b, x, z, 1);
  const [hi, lo, HI] = ya > yb ? [ya, yb, A] : [yb, ya, B];
  return hi - (HI.top - HI.low) < lo + 0.004;
}
