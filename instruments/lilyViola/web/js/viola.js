// The viola as numbers, for the violin's own code (../../../lilyViolin/web/js/violin.js says what each entry means).
// A 16 inch instrument, in meters. Sizes are Alan Goldblatt's and Hans Johannsson's tables for this size (see README):
// body 406, bouts 190 / 130 / 236, stop 220, neck 148, string 372, ribs 38, bridge 49 wide and 37.5 high.
// It is not a violin made larger: the body is too small for its pitch, so it is broad and deep and the neck is long for it,
// while the hand stays the same size.
import { setup } from '../../../lilyViolin/web/js/violin.js';

export const VIOLA = {
  program: 41, L: 0.3726,
  body: { from: 0.148, to: 0.554, long: 0.406, ribs: 0.0380, edge: 0.0042, over: 0.0028, arch: 0.0172, back: 0.0162 },
  bridgeX: 0.3685, boardEnd: 0.305, tailX: 0.4300,
  slope: 0.1340, scoop: 0.0008, radius: 0.0385,
  crown: [0.0547, 0.0425, 0.0009], tail: 0.0362,
  sets: { 4: { open: [48, 55, 62, 69], names: ['C', 'G', 'D', 'A'], nut: 0.0170, bridge: 0.0370, gauge: [0.00058, 0.00047, 0.00039, 0.00034], board: [0.0245, 0.0205] } },
  outline: [[0, 0], [0, 46, 20, 95, 77, 95], [102, 95, 118, 84.5, 133, 91], [134.8, 91.6, 139.4, 89.8, 140.4, 87.6], [144, 72.5, 162, 65, 185, 65],
    [209, 65, 228, 79, 232.6, 104.4], [233.2, 107.2, 238.4, 108.8, 240, 106.6], [254, 99.5, 279, 118, 321, 118], [368, 118, 406, 71, 406, 0]],
  corners: [0.1365, 0.2365],
  waist: [0.0945, 0.0235, 0.148, 0.137, 0.041, 0.185, 0.041],
  ff: [1.12, 1.16, 1.5],
  clefs: [['alto', 48, 77], ['treble', 60, 110]],
  reachBow: 1.13,                                          // the bow keeps a little farther from the bridge than on the violin
  // a viola bow is no longer than a violin's but heavier: a thicker stick, a taller frog with a rounded heel, more hair
  bow: { length: 0.740, hair: 0.635, frog: 0.0535, screw: 0.069, stick: 0.0198, low: 0.0095, head: 0.0228, width: 0.0112, fat: 1.06, round: true },
  look: {
    head: 1.17, headAt: 0.1045, neck: 0.0148, button: 0.0113,
    bridge: [[24.4, 0], [24.2, 1.8], [19.6, 4.1], [16.6, 7.2], [15.3, 11.0], [16.9, 14.2], [20.6, 15.8], [21.8, 18.6], [20.4, 21.6], [19.4, 24.8], [19.7, 28.0], [20.9, 30.6]], bridgeTop: 0.0213, cut: [1.17, 1.13], thick: 0.0046,
    tail: { long: 0.124, wide: 0.0232, end: 0.0120, top: 0.0378, low: 0.0118 }, chin: [-0.0405, -0.0640, 0.001], tuners: [-1], plain: 0,
    silk: [0x6a2430, 0x24503c, 0x2b4a86, 0xa8842f],
  },
  shoulder: { L: [0.528, -0.075, -0.135], R: [0.790, 0.18, -0.01] },
  // how the left hand is held along the neck and over the shoulder (see left.js there), found again for this deeper body
  hold: {
    A: { low: [-0.016, 0.023, 0.022], alongLow: [-0.106, -0.35, 0.93], at: [-0.046, 0.049, 0.030], along: [0.039, -0.933, 0.357], far: [-0.044, -0.002, 0.030], alongFar: [-0.321, -0.799, 0.509], end: [-0.008, -0.002, -0.022], alongEnd: [0.029, -0.757, 0.653] },
    up: [0.101, 0.055], far: [0.168, 0.091], end: [0.228, 0.043],
  },
  /**
   * The left hand on a string 14% longer: first to fourth finger is 84 mm in first position, where a violin has 73. So a
   * fourth finger on a long note and every reach beyond the frame cost more, half and second position less (they put stronger
   * fingers on the note and save a stretch), a step to the next position less, and the low strings high up more, where the
   * arm has to come around the broad upper bout. Open strings are welcome except on long notes, which want vibrato (`sing`).
   */
  touch: {
    reach: [null, [[0, 0], [-1, 0.6]], [[2, 0], [1, 0.05], [3, 1.3]], [[3, 0], [4, 0.12], [2, 0.7], [5, 1.7]], [[5, 0.12], [4, 0.2], [6, 1.25], [3, 1.3], [7, 3.6]]],
    places: [0, 0.26, 0, 0.4, 0.38, 0.22, 0.42, 0.4, 0.62], up: 0.06, open: 0, sing: [0.42, 0.45], weak: [0.44, 0.12], low: 0.05, shift: 0.95, near: 0.5,
  },
};
export const makeViola = () => setup(4, VIOLA);
