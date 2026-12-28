// The trombone in numbers: slide positions from the length of the tube, the published positions of every note, the layout,
// the motion of the slide and where the hands go. Millimeters, seen by the player: the origin is the rim of the mouthpiece,
// x toward the bell, y up, z to the right, with the slide upright; ROLL turns it as it is held. Plain math, runs in node.
import { PARTIAL, PARTIALS, added, centsOf, cheapest } from '../../../lilyTrumpet/web/js/brass/horn.js';
import { lastAt } from '../../../lilyTrumpet/web/js/brass/plan.js';
import { mix, mix3, smooth } from '../../../lilyTrumpet/web/js/brass/motion.js';
import { mm, solidOf, touch, unit } from '../../../lilyTrumpet/web/js/brass/reach.js';
export { cheapest };

export const BASE = 34, TUBE = 2960, HOME = 12, REACH = 670;    // B♭1; acoustic length; first position is kept a little out, so that the flat fifth partial can be raised
/** valves: cents each lowers. D is both of the bass trombone's valves together. */
export const KINDS = {
  f: { label: 'Tenor + F', about: 'Tenor trombone with an F attachment: the left thumb adds the tubing (T before a position).', valves: { '': 0, F: 505 }, range: [34, 77], bell: 108 },
  tenor: { label: 'Straight tenor', about: 'Tenor trombone without a valve; its low notes end at E in seventh position.', valves: { '': 0 }, range: [40, 77], bell: 104 },
  bass: { label: 'Bass, F + G♭', about: 'Bass trombone with two independent valves: F (T), G♭ (G) under the middle finger, and D (D) with both.', valves: { '': 0, F: 500, G: 395 }, range: [34, 74], bell: 121 },
};
const RATIO = (kind, v) => { const V = KINDS[kind].valves; return v === 'D' ? 1 + added(V.F) + added(V.G) : 1 + added(V[v] || 0); };
/** How far out position k (a real number) is, on the open horn: every semitone is a longer step than the last. */
export const POS = (k) => HOME + TUBE / 2 * (2 ** ((k - 1) / 12) - 1);
export const posOf = (x) => 1 + 12 * Math.log2(Math.max(0.5, 1 + (x - HOME) * 2 / TUBE));

// Micah Everett, Chromatic Slide Position Chart for Tenor and Bass Trombones (University of Mississippi): the usual way first.
// F: with the F valve, G: G♭ valve, D: both. ~ is his "short": a flat seventh partial, raised. False tones are left out.
export const CHART = {
  29: '6 F1 G2', 30: '5 G1', 31: '4', 32: '3', 33: '2', 34: '1 D5', 35: 'D4',
  36: 'D3 F6', 37: 'D2 F5 G6', 38: 'D1 F4 G5', 39: 'F3 G4', 40: '7 F2 G3', 41: '6 F1 G2', 42: '5 G1',
  43: '4 F6', 44: '3 F5 G6', 45: '2 F4 G5', 46: '1 F3 G4', 47: '7 F2 G3', 48: '6 F1 G2', 49: '5 G1',
  50: '4', 51: '3', 52: '2 7', 53: '1 6', 54: '5', 55: '4', 56: '3 7', 57: '2 6', 58: '1 5', 59: '4 7', 60: '3 6', 61: '2 5', 62: '1 4', 63: '3 ~6',
  64: '2 ~5', 65: '1 ~4 6', 66: '~3 5', 67: '~2 4', 68: '3 5', 69: '2 4', 70: '1 3', 71: '2 4', 72: '1 3', 73: '2 5', 74: '1 ~3 4', 75: '~2 3', 76: '2', 77: '1',
};
const memo = new Map();
/**
 * Every published way to play MIDI note m on this kind of trombone: { valve, pos (nominal), x: how far the slide is out (mm) for
 * the note to be in tune, p: partial, lip: cents left for the lips, name, alt }.
 */
export function waysOf(m, kind = 'f') {
  const id = kind + m; if (memo.has(id)) return memo.get(id);
  const out = [];
  for (const [alt, w] of (CHART[m] || '').split(' ').filter(Boolean).entries()) {
    const [, short, valve, k] = w.match(/^(~?)([FGD]?)(\d)$/); if (valve && !(valve === 'D' ? 'G' in KINDS[kind].valves : valve in KINDS[kind].valves)) continue;
    const R = RATIO(kind, valve), pos = +k, want = 2 ** ((pos - 1) / 12) * R;                // the length this position stands for
    const p = PARTIALS.reduce((a, b) => { const off = (q) => Math.abs(BASE + PARTIAL[q][0] + PARTIAL[q][1] / 100 - centsOf(want) / 100 - m); return off(b) < off(a) ? b : a; });
    const need = 2 ** ((BASE + PARTIAL[p][0] + PARTIAL[p][1] / 100 - m) / 12), free = HOME + (need - R) * TUBE / 2, x = Math.max(0, Math.min(REACH, free));
    const at = R + (x - HOME) * 2 / TUBE, lip = centsOf(need) - centsOf(at), off = posOf(HOME + ((need - R) * TUBE / 2) / R) - pos;
    out.push({ valve, pos, x, p, lip, semis: BASE + PARTIAL[p][0] - m, alt, name: (valve === 'F' ? 'T' : valve) + (short || off < -0.18 ? '♯' : off > 0.18 ? '♭' : '') + pos });
  }
  memo.set(id, out); return out;
}
/** The pitch the horn gives with the slide at x (MIDI, a real number). */
export const pitchOf = (kind, valve, p, x) => BASE + PARTIAL[p][0] + PARTIAL[p][1] / 100 - centsOf(RATIO(kind, valve) + (x - HOME) * 2 / TUBE) / 100;

/** From one position to another: the slide's way, more so when there is little time; the thumb; the jump of the lips. */
export function change(a, b, { quick, gap, slurred, slide }) {
  const far = Math.abs(a.x - b.x), speed = far / 1000 / Math.max(0.05, gap * 0.5); let cost = far / 100 * (0.42 + 0.75 * quick) + Math.max(0, speed - 2) * 2.2;
  if (a.valve !== b.valve) cost += 0.45 * (1 + quick);
  cost += 0.08 * Math.abs(a.p - b.p) * (slurred ? 1.4 : 1);
  if (slurred && a.p === b.p && far > 20) cost += 0.25;                   // no natural slur: it has to be tongued softly
  if (slide && (a.p !== b.p || a.valve !== b.valve)) cost += 9;           // a glissando stays on one partial
  return cost;
}
export const alone = (w, n) => 0.4 * Math.min(w.alt, 2) + Math.abs(w.lip) / 20 * Math.min(1, 0.25 + n.d) + (w.valve ? (n.m > 48 ? 0.8 : 0.12) : 0) + 0.10 * w.x / 100;

// ---------------------------------------------------------------- motion
/** Puts into the plan: slide = [{ t0, t1, a, b }] moves of the slide (mm), triggers per valve, and the real glissandi (note.lead). */
const RUSH = 3200;          // mm/s on average: my guess at the fastest an arm can throw the slide; faster ones are counted and said
export function motion(plan, S) {
  const { line, ways } = plan, moves = []; let last = null, li = -1; plan.kind = S.kind; plan.gliss = 0; plan.slurs = 0; plan.missed = 0; plan.rushed = 0;
  line.forEach((n, i) => {
    const w = ways[i]; n.lead = null; if (!w) return;
    if (!last) { moves.push({ t0: -9, t1: -8.9, a: w.x, b: w.x }); last = w; li = i; return; }
    const p = line[li], gap = n.t - p.t, free = n.t - (p.t + p.d), far = Math.abs(w.x - last.x), one = last.p === w.p && last.valve === w.valve;
    if (n.slide && far > 5 && one && free < 0.12) {                       // a glissando: the slide draws through the second half of the note before
      const t0 = p.t + Math.min(gap * 0.45, Math.max(gap * 0.25, gap - 0.9)), g = { t0, t1: n.t, a: last.x, b: w.x, gliss: true }, q = last; moves.push(g); plan.gliss++;
      p.end = n.t; n.slurred = true; p.lead = (t) => (t <= t0 ? 0 : pitchOf(S.kind, q.valve, q.p, atMove(g, t)) - pitchOf(S.kind, q.valve, q.p, q.x));
    } else {
      if (n.slide) plan.missed++;
      if (far > 0.5) { const len = Math.min(Math.max(0.07, far / 2600 + 0.03, Math.min(free * 0.7, 0.4)), gap * 0.55); if (far / len > RUSH) plan.rushed++; moves.push({ t0: n.t - len, t1: n.t, a: last.x, b: w.x, gap }); }
    }
    last = w; li = i;
  });
  if (!moves.length) moves.push({ t0: -9, t1: -8.9, a: HOME, b: HOME });
  plan.moves = moves;
  plan.triggers = ['F', 'G'].map((v) => {
    const out = []; line.forEach((n, i) => { const w = ways[i]; if (!w || !(w.valve === v || w.valve === 'D')) return; const next = line[i + 1], t1 = next && next.t - n.t - n.d < 0.6 ? next.t : n.t + n.d + 0.1, l = out[out.length - 1]; if (l && l.t1 >= n.t - 1e-6) l.t1 = t1; else out.push({ t0: n.t, t1 }); });
    return out;
  });
}
const atMove = (g, t) => { const k = Math.max(0, Math.min(1, (t - g.t0) / (g.t1 - g.t0))); return mix(g.a, g.b, g.gliss ? k * k * (3 - 2 * k) : smooth(k)); };
/** How far out the slide is at t, mm. */
export const slideAt = (plan, t) => { const M = plan.moves, i = Math.max(0, lastAt(M, t, 't0')); return atMove(M[i], t); };

/** Lanes: the seven positions with the slide drawn through them, and the thumb. */
export function slideLanes(plan, colorOf) {
  const two = KINDS[plan.kind].valves, th = [...('F' in two ? [['Thumb', 'F', 0]] : []), ...('G' in two ? [['Middle', 'G♭', 1]] : [])], rows = [...[1, 2, 3, 4, 5, 6, 7].map((k) => ({ name: k + (['st', 'nd', 'rd'][k - 1] || 'th'), sub: 'pos' })), ...th.map(([name, sub]) => ({ name, sub }))];
  const notes = [], row = (x) => posOf(x) - 1;
  plan.line.forEach((n, i) => {
    const w = plan.ways[i]; if (!w) return; let j = i + 1; while (j < plan.line.length && !plan.ways[j]) j++; const next = plan.line[j], t1 = next && next.t - n.end < 0.6 ? next.t : n.end, path = [];
    const step = Math.max(0.012, (t1 - n.t) / 60); for (let t = n.t; t < t1; t += step) path.push([t, row(slideAt(plan, t))]); path.push([t1, row(slideAt(plan, t1 - 1e-4))]);
    // the ribbon keeps its corners only: straight stretches need two points
    const thin = path.filter((q, k) => !k || k === path.length - 1 || Math.abs(path[k - 1][1] - q[1]) > 0.004 || Math.abs(path[k + 1][1] - q[1]) > 0.004);
    notes.push({ t: n.t, d: Math.max(0.03, t1 - n.t), row: row(w.x), path: thin.length > 1 ? thin : path, color: colorOf(w.p), v: 0.5, label: w.name });
  });
  th.forEach(([, sub, k], r) => plan.triggers[k].forEach((s) => notes.push({ t: s.t0, d: Math.max(0.03, s.t1 - s.t0 - 0.015), row: 7 + r, color: k ? 2 : 5, v: 0.6, label: sub })));
  return { rows, notes };
}

// ---------------------------------------------------------------- layout
export const WIDE = 90, ACROSS = 158, GRIP = 138, TIP = 118, SPAN = 815;   // slide tubes apart; bell from the lower tube; right-hand brace, start of the outer slide, end of the inner one
export function layout(kind = 'f') {
  const R = KINDS[kind].bell, rim = 378, back = -182, W = WIDE, A = ACROSS;
  return {
    kind, R, rim, back, bow: SPAN + 14,
    upper: [[58, 0, 0], [SPAN, 0, 0]], turn: [[SPAN, 0, 0], [SPAN + 58, 0, 0, W / 2 - 0.01], [SPAN + 58, -W, 0, W / 2 - 0.01], [SPAN, -W, 0]], lower: [[SPAN, -W, 0], [86, -W, 0]],
    neck: [[86, -W, 0], [back, -W, 0]], tail: [[back, -W, 0], [back - A / 2, -W, 0, A / 2 - 0.01], [back - A / 2, -W, -A, A / 2 - 0.01], [rim, -W, -A]],
    form: kind === 'bass' ? [R, 30, 0.7, 9.6] : [R, 26, 0.7, 9.2],
    lever: [58, -W + 20, -27], brace: 97, paddle: [111, -24, 4], rotors: kind === 'tenor' ? [] : kind === 'f' ? [[-34, -W, 0]] : [[-34, -W, 0], [-92, -W, 0]],
  };
}
/** The tubing behind a rotor at [x, y, z]: a coil inside the bell bow, on one side of its plane (up = 1 or -1). */
export const COIL = 7.6;
export function coil([x, y, z], up, long) {
  const a = y + up * 13, b = y + up * 30, zs = [-34, -124, -106, -52], r = (p, q) => Math.abs(p - q) / 2 - 0.01, back = x - long, front = x + 6;
  return [[x, y + up * 8, z - 14], [x, a, -34, 16], [back, a, zs[0], r(zs[0], zs[1])], [back, a, zs[1], r(zs[0], zs[1])], [front, a, zs[1], 17], [front, b, zs[1] + 9, 8.4], [front - 40, b, zs[2], 14], [back + 26, b, zs[2], r(zs[2], zs[3])], [back + 26, b, zs[3], r(zs[2], zs[3])], [x - 22, b, zs[3], 16], [x - 14, y + up * 9, z - 13]];
}
export const ROLL = 0.5, DROOP = -0.2;                                   // held turned so that the bell is up beside the head, and pointing a little down; radians
/** A place in the room (mm from the lips: x forward, y up, z right) in the instrument's own frame. */
export const into = ([x, y, z]) => { const c = Math.cos(-DROOP), s = Math.sin(-DROOP), X = x * c - y * s, Y = x * s + y * c, a = Math.cos(-ROLL), b = Math.sin(-ROLL); return [X, Y * a - z * b, Y * b + z * a]; };
const rod = (a, b, r) => [mm(a), mm(b), r];
const fixedRods = (L) => [rod([30, 0, 0], [SPAN, 0, 0], 0.0082), rod([L.back, -WIDE, 0], [SPAN, -WIDE, 0], 0.0088), rod([L.brace, 0, 0], [L.brace, -WIDE, 0], 0.0045), rod([64, -WIDE, 0], [64, -WIDE, -ACROSS], 0.004), rod([L.back, -WIDE, -ACROSS], [190, -WIDE, -ACROSS], 0.014), rod([190, -WIDE, -ACROSS], [300, -WIDE, -ACROSS], 0.026)];

// Along the slide the right hand turns: close in the wrist is bent and the palm faces the player, far out the arm is nearly straight.
// [slide mm, knuckles from the brace, fingers' direction, back of the hand, elbow's direction, shoulder forward mm]; found by search
// for the least bend of the wrist with the fingertips on the brace.
const REACHING = [
  [0, [22, -30, 43], [-0.12, 0.34, -0.93], [0.93, 0.36, 0.06], [0.18, -0.63, 0.76], 0], [120, [16, -46, 54], [0.14, 0.12, -0.98], [0.84, 0.50, 0.21], [0.30, -0.68, 0.67], 5],
  [250, [18, -60, 47], [0.29, 0.03, -0.96], [0.94, 0.23, 0.22], [0.22, -0.66, 0.72], 25], [400, [2, -63, 47], [0.58, 0.12, -0.80], [0.86, 0.15, 0.48], [0.36, -0.42, 0.83], 60], [670, [-6, -62, 50], [0.66, 0.16, -0.72], [0.72, 0.18, 0.66], [0.21, -0.70, 0.68], 110],
];
/** Right hand: thumb and two fingers on the brace of the slide, going out and in with it, the shoulder following. */
export function slideHand(x) {
  const b = GRIP + x, W = WIDE; let i = 1; while (i < REACHING.length - 1 && REACHING[i][0] < x) i++; const p = REACHING[i - 1], q = REACHING[i], k = Math.max(0, Math.min(1, (x - p[0]) / (q[0] - p[0]))), [off, along, back, hint] = [1, 2, 3, 4].map((j) => mix3(p[j], q[j], k));
  return {
    at: mm([b + off[0], off[1], off[2]]), along: unit(along), back: unit(back), move: [0.014, 0.012, 0.014], turn: [0.3, 0.25, 0.3],
    fingers: [
      touch([b - 3.6, -60, 3], [-1, 0, 0.3], { aim: unit([0.25, 0.1, -0.95]), aimW: 0.9, rest: [0.35, 0.2, 0.25, 0.3] }),
      touch([b + 3.4, -46, 1], [1, 0, 0.1], { aim: unit([-0.5, -0.12, -0.85]), aimW: 0.9, rest: [0, 0.6, 0.7, 0.35] }),
      touch([b + 3.4, -66, 1], [1, 0, 0.1], { aim: unit([-0.5, -0.1, -0.85]), aimW: 0.9, rest: [0, 0.65, 0.75, 0.35] }),
      touch([b + 6, -W - 8.5, 2], [0.2, -1, 0.1], { want: 0.7, aim: unit([-0.4, 0.25, -0.88]), aimW: 0.7, rest: [0, 0.7, 0.9, 0.4] }),
      { rest: [0.05, 0.75, 1.0, 0.5] },
    ],
    solid: solidOf([rod([b, 0, 0], [b, -W, 0], 0.0036), rod([b - 14, 0, 0], [SPAN + x, 0, 0], 0.0085), rod([b - 14, -W, 0], [SPAN + x, -W, 0], 0.0085)]),
    shoulder: mm(into([-150 + mix(p[5], q[5], k), -245, 195 - 0.25 * mix(p[5], q[5], k)])), hint: unit(hint),
  };
}
const HOLD = { at: [9, -60, -27], along: [0.63, 0.76, -0.14], back: [0.01, -0.04, -1], hint: [0.9, -0.12, -0.42] };
const HOLD_BASS = { at: [1, -79, -26], along: [0.49, 0.83, -0.28], back: [0.15, 0, -0.99], hint: [0.67, 0.20, -0.72] };       // the middle finger works a paddle too
/** Left hand: holds the whole horn. Index finger up along the mouthpiece pipe, three fingers around the brace, thumb on the lever (press 0..1). */
export function holdHand(L, press, second = 0) {
  const b = L.brace, [lx, ly, lz] = L.lever, H = L.hold || (L.kind === 'bass' ? HOLD_BASS : HOLD);
  return {
    at: mm([b + H.at[0], H.at[1], H.at[2]]), along: unit(H.along), back: unit(H.back), move: [0.014, 0.014, 0.012], turn: [0.3, 0.3, 0.3],
    fingers: [
      touch([lx, ly - 9 * press, lz], [0, 1, -0.15], { aim: unit([-0.45, -0.35, 0.8]), aimW: 0.8, rest: [0.1, 0.3, 0.3, 0.3] }),
      touch([b + 6, 7.5, -3], [0, 1, -0.3], { aim: unit([0.25, 0.1, 0.96]), aimW: 0.8, rest: [0, 0.45, 0.6, 0.3] }),
      touch(L.kind === 'bass' ? [L.paddle[0] + 1.5 - 7 * second, L.paddle[1], L.paddle[2]] : [b + 4.2, -24, 3], [1, 0, 0.3], { aim: unit([-0.45, 0, 0.89]), aimW: 0.9, rest: [0, 0.8, 1.1, 0.5] }),
      touch([b + 4.2, -43, 3], [1, 0, 0.3], { aim: unit([-0.45, 0, 0.89]), aimW: 0.9, rest: [0, 0.85, 1.15, 0.5] }),
      touch([b + 4.2, -62, 3], [1, 0, 0.3], { aim: unit([-0.45, 0.05, 0.89]), aimW: 0.8, rest: [0, 0.85, 1.1, 0.5] }),
    ],
    solid: solidOf([...fixedRods(L), rod([lx, ly - 3, lz - 14], [lx, ly - 3, lz + 14], 0.002)]), shoulder: mm(into([-150, -245, -195])), hint: unit(H.hint),
  };
}
const pressed = (list, t) => { const i = lastAt(list, t + 0.05, 't0'), s = list[i]; if (!s) return 0; return smooth((t - s.t0 + 0.05) / 0.05) * (1 - smooth((t - s.t1) / 0.06)); };
export function poseAt(plan, t) {
  const x = slideAt(plan, t), F = pressed(plan.triggers[0], t), G = pressed(plan.triggers[1], t), L = plan.layout ||= layout(plan.kind);
  return { x, F, G, L: holdHand(L, F, G), R: slideHand(x) };
}
