// The tuba in numbers: fingering charts, the way the tube is wound, the rotary valves with their levers, and the hands.
// Millimeters in the instrument's own upright frame: x toward the audience, y up along the bell, z to the player's right.
// The foot of the bell's axis is the origin; LEAN tips it over to the player's left, as it is held. Runs in node.
import { Horn, shifted } from '../../../lilyTrumpet/web/js/brass/horn.js';
import { depthAt, pullTargets, targetAt, valveSpans } from '../../../lilyTrumpet/web/js/brass/motion.js';
import { mm, solidOf, touch, unit } from '../../../lilyTrumpet/web/js/brass/reach.js';

// Micah Everett, Chromatic Fingering Charts for BB-flat, CC and F tuba (University of Mississippi): sounding pitch -> valves, the
// usual way first; ways that need a fifth valve or are marked as false tones are left out.
const BBB = {
  24: '1234', 25: '134', 26: '234', 27: '124 14', 28: '24 123', 29: '4 13', 30: '23', 31: '12 3', 32: '1', 33: '2', 34: '0 124 14', 35: '24 123',
  36: '4 13', 37: '23', 38: '12 3', 39: '1', 40: '2 24 123', 41: '0 4 13', 42: '23', 43: '12 3', 44: '1', 45: '2', 46: '0 23', 47: '12 24 123', 48: '1 4 13', 49: '2 23',
  50: '0 12', 51: '1', 52: '2', 53: '0', 54: '23', 55: '12', 56: '1', 57: '2', 58: '0 1', 59: '2 12 123 24', 60: '0 1 13', 61: '2 23', 62: '0 12', 63: '1', 64: '2', 65: '0',
};
const PEDAL = { 17: '4 13', 18: '23', 19: '12 3', 20: '1', 21: '2', 22: '0' };          // the fundamentals of the B♭ chart
const CC = {
  24: '0', 27: '134', 28: '234', 29: '124 14', 30: '24 123', 31: '4 13', 32: '23', 33: '12 3', 34: '1', 35: '2', 36: '0 124 14', 37: '24 123', 38: '4 13', 39: '23', 40: '12 3', 41: '1', 42: '2 24 123', 43: '0 4 13',
  44: '23', 45: '12 3', 46: '1', 47: '2', 48: '0 23', 49: '12 24 123', 50: '1 4 13', 51: '2 23', 52: '0 12', 53: '1', 54: '2', 55: '0', 56: '23', 57: '12', 58: '1', 59: '2', 60: '0 1', 61: '2 12 123 24', 62: '0 1 13', 63: '2 23', 64: '0 12', 65: '1', 66: '2', 67: '0',
};
const read = (c) => Object.fromEntries(Object.entries(c).map(([m, w]) => [m, w.split(' ')]));
/** scale: height of the horn against the B♭ one; tube: acoustic length. The F chart is the B♭ one a fifth up, note for note. */
export const SIZES = {
  bbb: { label: 'BB♭ tuba', base: 22, chart: read({ ...PEDAL, ...BBB }), tube: 5480, rim: 945, R: 225, top: 700 }, cc: { label: 'CC tuba', base: 24, chart: read(CC), tube: 4890, rim: 915, R: 222, top: 672 },
  f: { label: 'F tuba', base: 29, chart: { 29: ['0'], ...shifted(read(BBB), 7) }, tube: 3660, rim: 860, R: 200, top: 625 },
};
const horns = {};
export const hornOf = (size) => horns[size] ||= new Horn({ base: SIZES[size].base, valves: [205, 105, 321, 500], chart: SIZES[size].chart, tube: SIZES[size].tube, pulls: [{ valve: 0, max: 70 }], partials: [1, 2, 3, 4, 5, 6, 8, 9, 10, 12] });

// ---------------------------------------------------------------- layout
export const LEAN = -0.52, BORE = 9.75, PRESS = 0.3, ARM = 8;                 // lean, radians; radius of the bore; how far a lever turns; length of a rotor's arm
export const MOUTH = [-165, 610, 92];
export function layout(size = 'bbb') {
  const S = SIZES[size], T = S.top, zR = -152, xR = 70;
  const rotors = [0, 1, 2, 3].map((i) => [xR, 352 - 46 * i, zR]), px = xR + 15 + 3.4 + 37, pz = -106, levers = [0, 1, 2, 3].map((i) => [px, 322 - 22.5 * i, pz]);
  return {
    size, R: S.R, rim: S.rim, top: T, rotors, levers, paddle: 52,             // paddle: from the hinge to where the finger presses
    bell: [[0, 45, -145.5], [0, 45, 0, 144.9], [0, S.rim, 0]], form: [S.R, 60, 0.55, 20],
    // the tube from the valves to the bell bow, growing all the way
    body: [[xR, 200, zR], [xR, 118, zR, 32], [44, 118, -246, 40], [44, T - 70, -246, 34], [0, T - 70, -188, 34], [0, 128, -188, 28.9], [0, 128, -130, 28.9], [0, T, -130, 79.9], [0, T, -290, 79.9], [0, 45, -290, 144.9], [0, 45, -144, 0]],
    ...(size === 'f' ? { body: [[xR, 200, zR], [xR, 118, zR, 34], [0, 118, -130, 34], [0, T, -130, 79.9], [0, T, -290, 79.9], [0, 45, -290, 144.9], [0, 45, -144, 0]] } : {}),      // two branches fewer
    lead: [[MOUTH[0] + 62, 607, 92], [84, 596, 92, 62], [104, 540, -30, 70], [xR, 440, zR, 44], [xR, 372, zR]],
    // valve slides: legs left and right (z), from the rotor up or down to the crook
    slides: [{ z: [-190, -226], from: 352, to: 560, x: 78 }, { z: [-182, -212], from: 306, to: 250, x: 100 }, { z: [-196, -232], from: 260, to: 60, x: 84 }, { z: [-120, -90], from: 214, to: 40, x: 82 }],
    ring: [px - 6, 338, pz + 62], mouth: MOUTH,
  };
}
export const bodyRadius = (s, all) => 10.4 + 28.5 * Math.min(1, s / all) ** 1.5;
export function rodsOf(L, pull = 0) {
  const t = (a, b, r) => [mm(a), mm(b), r / 1000], T = L.top;
  return [t([0, 100, 0], [0, 420, 0], 56), t([0, 420, 0], [0, 560, 0], 70), t([0, 560, 0], [0, 660, 0], 88), t([0, 60, -290], [0, T - 80, -290], 38), t([0, T, -270], [0, T, -160], 34), t([44, 130, -246], [44, T - 110, -246], 14), t([0, 130, -130], [0, T - 80, -130], 28),
    ...L.rotors.map(([x, y, z]) => t([x - 12, y, z], [x + 14, y, z], 20)), ...L.slides[0].z.map((z) => t([78, 352, z], [78, 560 + pull, z], 11)), t([84, 590, 92], [104, 540, -30], 10), t([104, 540, -30], [L.rotors[0][0], 440, -152], 10)];
}

// ---------------------------------------------------------------- motion and hands
export function motion(plan, S) { plan.spans = valveSpans(plan.line, plan.ways, 4); plan.pulls = pullTargets(plan.line, plan.ways, 1); plan.layout = layout(S.size); }
/** A place in the room, mm from the mouthpiece: x forward, y up, z right; in the instrument's frame. */
export const into = ([x, y, z]) => { const c = Math.cos(-LEAN), s = Math.sin(-LEAN); return [MOUTH[0] + x, MOUTH[1] + y * c - z * s, MOUTH[2] + y * s + z * c]; };
/** Where the finger presses lever i when it is down by d (0..1). */
export const pressAt = (L, i, d) => { const [x, y, z] = L.levers[i], a = PRESS * d; return [x + 3.4 - L.paddle * Math.sin(a), y, z + L.paddle * Math.cos(a)]; };
// (these places were found by search: least bent wrist, fingers on their levers, forearm clear of the bell)
const RIGHT = { at: [8, 13, 61], along: [-0.30, 0.02, -0.95], back: [0.95, 0.11, -0.30], hint: [0.29, 0.17, 0.94] };
/** Right hand: round the front of the bell to the four levers; thumb in its ring. */
export function leverHand(L, depth) {
  const p = depth.map((d, i) => pressAt(L, i, d)), G = L.right || RIGHT, [x, , z] = L.levers[0], y = (L.levers[1][1] + L.levers[2][1]) / 2, mean = depth.reduce((a, b) => a + b, 0) / 4, R = L.ring;
  return {
    at: mm([x + G.at[0] - 5 * mean, y + G.at[1], z + L.paddle + G.at[2]]), along: unit(G.along), back: unit(G.back), move: [0.012, 0.010, 0.012], turn: [0.22, 0.2, 0.22],
    fingers: [touch([R[0], R[1] - 9, R[2]], [0, 1, 0], { aim: unit([-0.75, 0.2, -0.6]), aimW: 0.7, rest: [0.2, 0.2, 0.25, 0.3] }), ...p.map((q) => touch(q, [1, 0, 0.1], { aim: unit([-0.62, 0, -0.78]), aimW: 1, rest: [0, 0.45, 0.6, 0.35] }))],
    solid: solidOf(rodsOf(L)), shoulder: mm(into([-130, -270, 190])), hint: G.hint,
  };
}
const LEFT = { at: [-3, 23, 6], along: [0.12, 0.21, 0.97], back: [0.52, 0.83, -0.21], hint: [-0.01, -0.42, -0.91] };
/** Left hand: over the crook of the first slide, which it draws when a note needs it. pull: mm. */
export function slideHand(L, pull) {
  const S = L.slides[0], G = L.left || LEFT, top = S.to + pull, zm = (S.z[0] + S.z[1]) / 2, x = S.x;
  return {
    at: mm([x - 30 + G.at[0], top + G.at[1], S.z[1] + G.at[2] - 10]), along: unit(G.along), back: unit(G.back), move: [0.014, 0.012, 0.014], turn: [0.3, 0.3, 0.3],
    fingers: [touch([x - 9, top - 26, S.z[1] + 2], [-1, 0, -0.2], { aim: unit([0.1, -0.75, 0.65]), aimW: 0.7, rest: [0.4, 0.2, 0.2, 0.2] }),
      touch([x + 6, top + 9, zm + 14], [0.4, 0.9, 0.2], { want: 0.8, aim: unit([0.1, -0.7, 0.7]), aimW: 0.7, rest: [0, 0.5, 0.7, 0.4] }), touch([x + 11, top - 9, zm + 13], [1, 0.3, 0.1], { aim: unit([-0.2, -0.75, 0.62]), aimW: 0.7, rest: [0, 0.6, 0.8, 0.4] }),
      touch([x + 11, top - 25, zm + 16], [1, 0, 0.1], { aim: unit([-0.2, -0.75, 0.62]), aimW: 0.7, rest: [0, 0.6, 0.8, 0.4] }), { rest: [0, 0.6, 0.8, 0.4] }],
    solid: solidOf(rodsOf(L, pull)), shoulder: mm(into([-130, -270, -190])), hint: G.hint,
  };
}
export function poseAt(plan, t) {
  const L = plan.layout, depth = plan.spans.map((s) => depthAt(s, t)), pull = targetAt(plan.pulls[0], t, 0.2);
  return { depth, pull, L: slideHand(L, pull), R: leverHand(L, depth) };
}
