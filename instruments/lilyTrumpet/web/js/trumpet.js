// The trumpet in numbers: fingering chart, tube layout and where the hands go. Millimeters, seen by the player: x toward the
// bell, y up, z to the right; the origin is the middle valve at the height of the leadpipe. Plain math, runs in node.
import { Horn, shifted } from './brass/horn.js';
import { depthAt, pullTargets, targetAt, valveSpans } from './brass/motion.js';
import { mm, solidOf, touch, unit } from './brass/reach.js';

/** Written pitch -> valves, the usual way first (Yamaha's chart to high C; above it the open and nearly open harmonics). */
export const WRITTEN = {
  54: ['123'], 55: ['13'], 56: ['23'], 57: ['12', '3'], 58: ['1'], 59: ['2'], 60: ['0'], 61: ['123'], 62: ['13'], 63: ['23'], 64: ['12', '3'], 65: ['1'],
  66: ['2'], 67: ['0', '13'], 68: ['23'], 69: ['12', '3'], 70: ['1'], 71: ['2'], 72: ['0', '23'], 73: ['12'], 74: ['1', '13'], 75: ['2', '23'], 76: ['0', '12', '3'], 77: ['1'],
  78: ['2'], 79: ['0', '13'], 80: ['23'], 81: ['12', '3'], 82: ['1'], 83: ['2'], 84: ['0'], 85: ['2'], 86: ['0', '1'], 87: ['2'], 88: ['0'],
};
// each valve alone comes out a little flat, so that the pairs are not too sharp (Brass Techniques and Pedagogy, ch. 4)
const VALVES = [205, 105, 321];
/** size: sounding pitch below written, acoustic length. The third slide goes out first, the first helps when that is not enough. */
export const SIZES = { bb: { label: 'B♭ trumpet', down: 2, tube: 1480 }, c: { label: 'C trumpet', down: 0, tube: 1320 } };
const horns = {};
export const hornOf = (size) => horns[size] ||= new Horn({ base: 48 - SIZES[size].down, valves: VALVES, chart: shifted(WRITTEN, -SIZES[size].down), tube: SIZES[size].tube, pulls: [{ valve: 2, max: 13 }, { valve: 0, max: 14 }], partials: [2, 3, 4, 5, 6, 8, 9, 10, 12] });

// ---------------------------------------------------------------- layout
export const BORE = 5.84, TUBE = 6.35, SLEEVE = 7.05, STROKE = 17, SPACE = 24.5;
export function layout(size = 'bb') {
  const c = size === 'c', front = c ? 168 : 214, back = c ? -126 : -151, mouth = -183, rim = 322;
  return {
    size, front, back, rim, mouth, valves: [-SPACE, 0, SPACE].map((x) => [x, 14, 0]), deep: 127, rise: 24,
    lead: [[mouth, 0, 17], [front, 0, 17, 30], [front, -71, 9, 30], [SPACE + 9, -71, 9]],
    tail: [[-SPACE - 9, -71, -8], [back, -71, -8, 31], [back, 0, -17, 31], [rim, 0, -17]],
    form: [61.5, 10.8, 0.62, BORE],
    // the valve slides: their two legs and how far out they reach
    first: { y: [-55, -75], z: 9, from: -SPACE - 9, to: c ? -84 : -96 }, second: { y: [-55, -75], x: 0, from: 9, to: c ? 27 : 33 }, third: { y: [-50, -72], z: -9, from: SPACE + 9, to: c ? 137 : 156 },
    ring: [66, -30.5, -9], saddle: [-62, -41, 9], hook: [54, 23, 17], right: RIGHT, grip: GRIP,
    fixed: [[[mouth, 0, 17], [front - 25, 0, 17], 6.8], [[back + 25, 0, -17], [rim - 130, 0, -17], 6.8], [[rim - 130, 0, -17], [rim - 60, 0, -17], 12], [[SPACE, -71, 9], [front - 20, -71, 9], 6.8], [[-SPACE, -71, -8], [back + 20, -71, -8], 6.8]],
  };
}
/** Rods the hands must stay out of, for the solver: valves, fixed tubes, and the slides as far out as they are. */
export function rodsOf(L, pull = [0, 0]) {
  const t = (a, b, r) => [mm(a), mm(b), r / 1000];
  return [...L.valves.map(([x, , z]) => t([x, 6, z], [x, -108, z], 11.2)), ...L.fixed.map(([a, b, r]) => t(a, b, r)),
    ...L.third.y.map((y) => t([SPACE, y, L.third.z], [L.third.to + pull[0], y, L.third.z], 7.4)), ...L.first.y.map((y) => t([-SPACE, y, L.first.z], [L.first.to - pull[1], y, L.first.z], 7.4))];
}

// ---------------------------------------------------------------- hands
export function motion(plan, layoutOf) {
  plan.spans = valveSpans(plan.line, plan.ways, plan.ways.find(Boolean)?.valves.length || 3);
  plan.pulls = pullTargets(plan.line, plan.ways, 2); plan.layout = layoutOf;
}
/** Right hand: three fingertips on the pearls, which they never leave, thumb under the leadpipe between the first two valves, pinky on the hook. */
export function valveHand(L, depth, H) {
  const caps = L.valves.map(([x, y, z], i) => [x, y + L.rise - (L.stroke || STROKE) * depth[i], z]), mean = depth.reduce((a, b) => a + b, 0) / 3;
  return {
    at: mm([L.valves[1][0] + H.at[0], L.valves[1][1] + H.at[1] - 4 * mean, H.at[2]]), along: unit(H.along), back: unit(H.back), move: [0.009, 0.009, 0.009], turn: [0.16, 0.14, 0.16], caps,
    fingers: [touch(H.thumb, H.thumbOut, { aim: unit(H.thumbAim), aimW: 1.1, rest: [0.45, 0.25, 0.3, 0.35] }), ...caps.map((c, i) => touch([c[0] + H.slip[i][0], c[1], c[2] + H.slip[i][1]], [0, 1, 0.12], { aim: unit([0.02, -0.86, -0.5]), aimW: 1.3, rest: [0, 0.5, 0.95, 0.5] })),
      touch(H.pinky, H.pinkyOut, { want: 0.9, aim: unit([0.1, -0.7, -0.7]), aimW: 0.7, rest: [0, 0.4, 0.8, 0.4] })],
    solid: solidOf(rodsOf(L)), shoulder: mm(H.shoulder), hint: H.hint,
  };
}
export const RIGHT = { at: [3, 58, 62], along: [0.10, -0.02, -1], back: [-0.06, 0.97, 0.10], thumb: [-12, -15.5, 12], thumbOut: [0.1, -0.35, 1], thumbAim: [-0.25, 0.25, -0.93], slip: [[0, 2], [0, -1], [0, 2]], pinky: [55, 30, 17], pinkyOut: [0, 1, 0.1], shoulder: [-330, -205, 190], hint: [0.1, -0.55, 0.85] };
// knuckles and how they follow the third and first slide (per mm), fingers' direction, back of the hand, elbow; heights of index and
// middle finger on the third casing; where the pinky lies. Found by search: least bent wrist with the fingers where they belong.
export const GRIP = { at: [38, -38.4, -43.1], third: [-0.65, 0.05, -0.22], first: [0.41, -1.24, -1.22], along: [0.76, 0.33, 0.23], back: [-0.23, -0.01, -0.92], hint: [0.62, -0.72, 0], index: -16, middle: -35, pinky: [44, -82, -6], shoulder: [-330, -205, -190] };
/** Left hand: around the casings, thumb in the saddle of the first slide, ring finger in the ring of the third. pull: [third, first] mm. */
export function gripHand(L, pull) {
  const [third, first] = pull, S = L.saddle, R = L.ring, G = L.grip;
  return {
    at: mm(G.at.map((x, i) => x + third * G.third[i] + first * G.first[i])), along: unit(G.along), back: unit(G.back), move: [0.012, 0.010, 0.012], turn: [0.25, 0.25, 0.25],
    fingers: [
      touch([S[0] - first + 3, S[1] + 1, S[2] - 3], [0, 1, -0.3], { aim: unit([-0.35, 0.1, 0.93]), aimW: 0.8, rest: [0.3, 0.2, 0.25, 0.3] }),
      touch([SPACE + 10, G.index, 5], [0.9, 0.1, 0.4], { aim: unit([-0.35, -0.05, 0.93]), aimW: 0.9, rest: [0, 0.75, 1.1, 0.5] }),
      touch([SPACE + 10.5, G.middle, 5], [0.95, 0, 0.4], { aim: unit([-0.35, -0.05, 0.93]), aimW: 0.9, rest: [0, 0.8, 1.15, 0.5] }),
      touch([R[0] + third + 1, R[1] - 7, R[2] + 5], [0, 1, 0.1], { aim: unit([0.1, -0.25, 0.95]), aimW: 0.9, rest: [0, 0.75, 0.8, 0.4] }),
      touch([G.pinky[0] + third * 0.3, G.pinky[1], G.pinky[2]], [0.1, -1, 0.1], { want: 0.7, aim: unit([-0.1, 0.35, 0.93]), aimW: 0.6, rest: [0, 0.8, 1.0, 0.4] }),
    ],
    solid: solidOf(rodsOf(L, pull)), shoulder: mm(G.shoulder), hint: unit(G.hint),
  };
}
/** Everything that moves at time t: { depth: per valve, pull: [third, first] mm, L, R: hand goals }. */
export function poseAt(plan, t) {
  const L = plan.layout, depth = plan.spans.map((s) => depthAt(s, t)), pull = plan.pulls.map((p) => targetAt(p, t));
  return { depth, pull, L: gripHand(L, pull), R: valveHand(L, depth, L.right) };
}
