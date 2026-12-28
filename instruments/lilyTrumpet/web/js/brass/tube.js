// Tubes along paths. A path is a list of corners [x, y, z, r]: straight between them, rounded with radius r at each. The
// same numbers give the drawing and the length of the air column that the test compares with the pitch. Millimeters.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.sqrt(dot(a, a)), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Points along the path: [{ p, d (direction), s (distance from its start) }]. step: degrees per point in a bend; line: most mm between points. */
export function along(corners, { step = 7, line = 40 } = {}) {
  const out = []; let s = 0, last = null;
  const put = (p, d) => { if (last) { const l = len(sub(p, last)); if (l < 1e-4) { out[out.length - 1].d = d; return; } s += l; } out.push({ p, d, s }); last = p; };
  const run = (a, b) => { const l = len(sub(b, a)); if (l < 1e-6) return; const d = unit(sub(b, a)), n = Math.max(1, Math.ceil(l / line)); for (let i = 0; i <= n; i++) put(add(a, d, l * i / n), d); };
  let from = corners[0].slice(0, 3);
  for (let i = 1; i < corners.length; i++) {
    const c = corners[i].slice(0, 3), r = corners[i][3] || 0, next = corners[i + 1];
    if (!next || !r) { run(from, c); from = c; continue; }
    const a = unit(sub(c, corners[i - 1])), b = unit(sub(next, c)), cos = Math.max(-1, Math.min(1, dot(a, b))), turn = Math.acos(cos); if (turn < 1e-3) continue;
    const back = r * Math.tan(turn / 2), p = add(c, a, -back), q = add(c, b, back), n = Math.max(2, Math.ceil(turn * 180 / Math.PI / step)), side = unit(sub(b, [a[0] * cos, a[1] * cos, a[2] * cos])), mid = add(p, side, r);
    run(from, p);
    for (let k = 1; k <= n; k++) { const th = turn * k / n, d = add([a[0] * Math.cos(th), a[1] * Math.cos(th), a[2] * Math.cos(th)], side, Math.sin(th)); put(add(add(mid, side, -r * Math.cos(th)), a, r * Math.sin(th)), d); }
    from = q;
  }
  return out;
}
export const length = (corners) => { const a = along(corners); return a[a.length - 1].s; };
/** The point at distance s of a path given by along(). */
export function pointAt(path, s) { let i = 1; while (i < path.length - 1 && path[i].s < s) i++; const a = path[i - 1], b = path[i], k = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return { p: add(a.p, sub(b.p, a.p), k), d: unit(add(a.d, sub(b.d, a.d), k)) }; }

/**
 * The bore of a bell: radius at distance d from the rim, a Bessel horn R / (1 + d / d0)^a, which real bells follow closely.
 * R: rim radius; least: the radius of the tube it grows out of.
 */
export const bell = (R, d0, a, least = 0) => (d) => Math.max(least, R / (1 + Math.max(0, d) / d0) ** a);
/** Distances from the rim at which to put rings, close together where the bell flares. */
export function flareStops(total, R, n = 46) { return Array.from({ length: n + 1 }, (_, i) => total * (i / n) ** 2.6); }
export { add, cross, dot, len, sub, unit };
