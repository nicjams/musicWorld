// The flute: across the lips, out to the player's right, its foot a little lower and forward; the head turns to the left for it.
import { V } from '../body.js';
import { axes, clay, lily, mm, turn, winds, woodwind } from './sax.js';

const ALONG = axes([0, 0, 1], [1, 0, 0], [0, 1, 0]); // the head end to the player's left, keys up
export async function make({ body, group, info, seed }) {
  let I;
  try {
    const [{ flute }, { flute3d }] = await Promise.all([lily('lilyFlute/web/js/flute.js'), lily('lilyFlute/web/js/body.js')]), sys = flute({ kind: 'flute', foot: 'C', holes: 'open' }); I = await woodwind(sys, () => flute3d(sys, { finish: 'silver' }), { key: 'flute', goal: 15000, hang: { L: { out: [0.7, -1, 0.35] }, R: { out: [-0.8, -0.9, -0.1] } } });
    I.lips = mm(sys.body.at(sys.head, -62, 4.2).p);                                              // the near edge of the hole, against the lower lip
  } catch (e) { console.warn('flute: clay instead', e); I = clay('#d5d7db', [[0.0095, 0.43], [0.0095, -0.24]], { pads: [0.18, 0.13, 0.1, 0.07, -0.04, -0.07, -0.1, -0.14], lips: V(-0.009, 0.36, 0.004) }); }
  return winds({
    body, info, seed, ...I, face: 0.85, swing: 0.16, look: [0.42, 0.05], turn: turn(0.12, 0.0, 0.16).multiply(ALONG), stance: () => ({ lean: 0.02, twist: -0.12, side: -0.01 }),
    away: { at: [0.21, 0.32, 0.27], turn: turn(0.1, 0.1, 0.75).multiply(ALONG) },
  });
}
