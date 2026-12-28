// The harmonica's measures, in meters, and where things are on it. x runs along the holes (hole 1 at the player's
// left, -x), y is up, z points at the player: the holes are in the front, z = FRONT.
//
// Length 10 cm and plates of 0.9 mm are Hohner's figures. The hole spacing, 7.5 mm, the hole size and the covers are
// scaled from straight-on photos of a Marine Band by that length; the depth is 27 mm.
export const LENGTH = 0.1, DEPTH = 0.027, FRONT = DEPTH / 2, BACK = -FRONT;
export const PITCH = 0.0075, SLOT = 0.0047, COMB = 0.0063, PLATE = 0.0009;
export const DECK = COMB / 2 + PLATE;              // height of the reed plates' outer faces
export const COVER = 0.0412;                       // half the length of the raised part of a cover
export const holeX = (n) => (n - 5.5) * PITCH;     // n may be a fraction
/** How far back a hole's channel goes: the low reeds are long. */
export const channel = (n) => 0.0222 - 0.00068 * (n - 1);
export const reedLength = (n) => 0.0168 - 0.00079 * (n - 1);
export const reedWidth = (n) => 0.00225 - 0.00003 * (n - 1);

/** The outline of a cover from its foot at the front to its back edge: [z, height over the plate]. */
export const PROFILES = {
  marine: [[0.0106, 0], [0.01045, 0.0014], [0.0096, 0.0032], [0.0075, 0.0048], [0.0040, 0.0057], [0, 0.0061], [-0.0050, 0.0060], [-0.0086, 0.0055], [-0.0098, 0.0056], [-0.0106, 0.0063]],
  special: [[0.0100, 0], [0.0099, 0.0011], [0.0091, 0.0028], [0.0070, 0.0046], [0.0035, 0.0060], [-0.0005, 0.0068], [-0.0050, 0.0069], [-0.0085, 0.0064], [-0.0106, 0.0056], [-0.0114, 0.0050]],
};
/** Height of the harp's surface over its middle at depth z, used to rest fingers on it. */
export function skin(z, look = 'marine') {
  const p = PROFILES[look]; if (z > p[0][0] || z < p[p.length - 1][0]) return DECK;
  for (let i = 1; i < p.length; i++) if (z >= p[i][0]) { const [a, x] = p[i - 1], [b, y] = p[i]; return DECK + x + (y - x) * (z - a) / (b - a); }
  return DECK;
}
