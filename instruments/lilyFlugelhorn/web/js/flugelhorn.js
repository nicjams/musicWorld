// The flugelhorn in numbers. It has the trumpet's length and fingerings, so the chart and the hands come from
// ../../../lilyTrumpet/web/js/; its own are the wide conical bore and the way the tube is wound. Same frame as the trumpet:
// x toward the bell, y up, z to the player's right, the origin at the middle valve. Millimeters. Runs in node.
import { GRIP, RIGHT, SPACE, hornOf, motion as valveMotion, poseAt } from '../../../lilyTrumpet/web/js/trumpet.js';
export { poseAt };
export const horn = () => hornOf('bb');

export function layout() {
  const rim = 250, front = 205, back = -162, mouth = -170;
  return {
    front, back, rim, mouth, valves: [-SPACE, 0, SPACE].map((x) => [x, 14, 0]), deep: 127, rise: 24,
    lead: [[mouth, -84, 0], [-SPACE - 9, -84, 0]],
    tail: [[SPACE + 9, -100, 5], [front, -100, 5, 34.9], [front, -170, -4, 34.9], [back, -170, -4, 83.9], [back, -2, -30, 83.9], [rim, -2, -30]],
    form: [75.9, 30, 0.7, 5.25],
    first: { y: [-34, -56], z: 9, from: -SPACE - 9, to: -96 }, second: { y: [-40, -60], x: 0, from: 9, to: 33 }, third: { y: [-60, -82], z: -9, from: SPACE + 9, to: 150 },
    ring: [66, -40.5, -9], saddle: [-62, -20, 9], hook: [54, 23, 17],
    // no leadpipe up here: the thumb lies in the groove between the first two casings
    right: { ...RIGHT, thumb: [-12, -17, 9.5], thumbOut: [0.05, -0.1, 1] }, grip: { ...GRIP, at: [53.2, -67.7, -35.1], third: [-0.04, -0.44, -0.07], first: [-0.38, 0.09, 0.13], along: [0.61, 0.88, -0.03], back: [-0.21, 0.21, -0.98], hint: [-0.19, -0.93, 0.03], index: -29, middle: -45, pinky: [44, -92, -6] },
    fixed: [[[mouth, -84, 0], [-SPACE, -84, 0], 6.2], [[back + 60, -2, -30], [40, -2, -30], 15.5], [[40, -2, -30], [150, -2, -30], 21], [[SPACE, -100, 5], [front - 30, -100, 5], 7], [[front - 30, -170, -4], [back + 80, -170, -4], 9.5]],
  };
}
export const motion = (plan) => valveMotion(plan, layout());
