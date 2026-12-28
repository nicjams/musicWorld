// The violin as numbers: where strings, fingerboard, bridge and body are. Plain math, runs in node.
// VIOLIN holds what is particular to it; another fiddle (the viola of ../../../lilyViola) gives setup() its own such
// list, and everything that takes a V then works for it too.
//
// The violin's own frame, in meters: x along it from the nut toward the chin, y across it toward the E string,
// z out of the top. z = 0 is the edge of the top, so the neck starts at 0 and the strings rise toward the bridge.
// Measurements are the usual modern ones: body 356 mm, string 328 mm, bouts 168 / 112 / 208 mm, bridge 33 mm.
export const mm = (x) => x / 1000, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const NAMES = ['C', 'G', 'D', 'A', 'E'];
export const VIOLIN = {
  L: 0.328,                                                // sounding length of an open string
  body: { from: 0.130, to: 0.486, long: 0.356, ribs: 0.0305, edge: 0.0040, over: 0.0028, arch: 0.0155, back: 0.0145 },
  bridgeX: 0.3245, boardEnd: 0.268, tailX: 0.379,          // bridge, end of the fingerboard, tailpiece's front
  slope: 0.1305, scoop: 0.0005, radius: 0.042,             // of the fingerboard
  crown: [0.0487, 0.0415, 0.0011], tail: 0.0322,           // the bridge's top: height, roundness, how much lower the highest string is; the strings' ends
  // the tuning and the spacing that go with it, by the number of strings; board = its width at the nut, and what it gains
  sets: {
    4: { open: [55, 62, 69, 76], names: NAMES.slice(1), nut: 0.0165, bridge: 0.0335, gauge: [0.00041, 0.00039, 0.00034, 0.00014], board: [0.024, 0.018] },
    5: { open: [48, 55, 62, 69, 76], names: NAMES, nut: 0.0205, bridge: 0.0415, gauge: [0.00054, 0.00041, 0.00039, 0.00034, 0.00014], board: [0.0275, 0.0225] },
  },
  // half the outline, from the upper edge and out from the middle, in mm; each row is a Bezier curve to its last point
  outline: [[0, 0], [0, 40, 17, 84, 68, 84], [90, 84, 104, 73, 117.5, 79.5], [119, 80, 123, 78.5, 124, 76.5], [127, 63, 143, 55.7, 163, 55.7],
    [184, 55.7, 201, 68, 205, 91.5], [205.5, 94, 210, 95.5, 211.5, 93.5], [224, 87, 246, 104, 283, 104], [324, 104, 356, 62, 356, 0]],
  corners: [0.1205, 0.2085],
  waist: [0.0835, 0.021, 0.13, 0.12, 0.036, 0.163, 0.036], // the same without corners, for the arching: upper half width, how much wider below, from where, over what length; depth, place and length of the waist
};
export const { L, body: BODY, bridgeX: BRIDGE_X, boardEnd: BOARD_END, tailX: TAIL_X } = VIOLIN;

/** The instrument with its strings: 4, or 5 with a low C. */
export function setup(strings = 4, spec = VIOLIN) {
  const { open, names, nut, bridge, gauge, board } = spec.sets[strings], n = strings, { L, bridgeX: BRIDGE_X, boardEnd: BOARD_END, tailX: TAIL_X, crown, slope: SLOPE, scoop: SCOOP, radius: RADIUS } = spec;
  const at = (i, w) => (i / (n - 1) - 0.5) * w;
  const V = {
    n, open, names, nutW: nut, bridgeW: bridge, gauge, spec, L, bridgeX: BRIDGE_X, boardEnd: BOARD_END, tailX: TAIL_X, radius: RADIUS, body: spec.body, shape: shapeOf(spec),       // (gauge: radius)
    boardW: (x) => board[0] + board[1] * clamp(x / BOARD_END, 0, 1),
    /** The fingerboard's surface: a cylinder, slightly hollow along its length. */
    boardZ: (x, y) => SLOPE * x - y * y / (2 * RADIUS) - SCOOP * Math.sin(Math.PI * clamp(x / BOARD_END, 0, 1)),
    /** Height of the bridge's top. */
    crownZ: (y) => crown[0] - y * y / (2 * crown[1]) - crown[2] * y / (bridge / 2),
  };
  V.nut = V.open.map((_, i) => { const y = at(i, nut); return [0, y, V.boardZ(0, y) + V.gauge[i] + 0.0003]; });
  // the bridge is round enough to bow one string at a time, and lower under the E string
  V.bridge = V.open.map((_, i) => { const y = at(i, bridge); return [BRIDGE_X, y, V.crownZ(y) + V.gauge[i]]; });
  V.tail = V.open.map((_, i) => [TAIL_X + 0.003, at(i, bridge * 0.8), spec.tail - (at(i, bridge * 0.8)) ** 2 / 0.09]);
  /** Distance from the nut of the place `semis` above the open string. */
  V.along = (semis) => L * (1 - 2 ** (-semis / 12));
  /** Where a finger presses string s, `semis` above the open one (any real number): on the fingerboard. */
  V.press = (s, semis) => {
    const k = semis <= 0 ? 0 : V.along(semis) / L, a = V.nut[s], b = V.bridge[s], x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
    return [x, y, Math.max(x < BOARD_END ? V.boardZ(x, y) + V.gauge[s] : -1, a[2] + (b[2] - a[2]) * k - (x < BOARD_END ? 1 : 0.004))];
  };
  /** The open string at distance x along the violin. */
  V.stringAt = (s, x) => { const a = V.nut[s], b = V.bridge[s], k = x / BRIDGE_X; return [x, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  /** The string between a finger at place q and the bridge: pressed down, it runs lower. */
  V.bent = (s, x, q) => { if (!q) return V.stringAt(s, x); const f = V.press(s, q), b = V.bridge[s], k = clamp((x - f[0]) / (b[0] - f[0]), 0, 1); return f.map((v, i) => v + (b[i] - v) * k); };
  /** Angle (radians, seen from the scroll; positive = the frog side raised) of a line over strings a and b at x. */
  V.slope = (a, b, x, held = []) => { const p = V.bent(a, x, held[a]), q = V.bent(b, x, held[b]); return Math.atan2(q[2] - p[2], q[1] - p[1]); };
  /** The bow's angle for each string at x: [lowest, middle, highest]; the ends are the double stops. held[s] = where a finger is. */
  V.angles = (x, held) => {
    const pair = V.open.slice(1).map((_, i) => V.slope(i, i + 1, x, held)), out = 0.3;
    return V.open.map((_, i) => { const lo = pair[i] ?? pair[i - 1] - out, hi = pair[i - 1] ?? pair[i] + out; return [lo, (lo + hi) / 2, hi]; });
  };
  return V;
}

// ---------------------------------------------------------------- the body's outline
/** The outline as points { t, w, s } (meters; s = distance walked), from the top of the body to its end. */
export function outline(steps = 46, OUTLINE = VIOLIN.outline) {
  const out = [{ t: 0, w: 0, s: 0 }]; let p = OUTLINE[0];
  for (const [a, b, c, d, e, f] of OUTLINE.slice(1)) {
    const n = Math.abs(e - p[0]) < 8 ? 8 : steps;
    for (let i = 1; i <= n; i++) {
      const u = i / n, v = 1 - u, at = (q, r, s, z) => v * v * v * q + 3 * v * v * u * r + 3 * v * u * u * s + u * u * u * z;
      const l = out[out.length - 1], t = mm(at(p[0], a, c, e)), w = mm(at(p[1], b, d, f));
      out.push({ t, w: Math.max(0, w), s: l.s + Math.hypot(t - l.t, w - l.w) });
    }
    p = [e, f];
  }
  return out;
}
const SHAPES = new Map();
/** The body of an instrument: { outline(steps), halfWidth(t), archZ(t, y, rise), topZ(x, y) }. */
export function shapeOf(spec) {
  if (SHAPES.has(spec)) return SHAPES.get(spec);
  const BODY = spec.body, BODY_L = BODY.long, N = Math.round(BODY_L * 2000), EDGE = outline(24, spec.outline), WIDTH = new Float32Array(N + 1), [upper, more, below, over, deep, middle, wide] = spec.waist;
  for (let i = 0, k = 0; i <= N; i++) { const t = i / 2000; while (k + 2 < EDGE.length && EDGE[k + 1].t < t) k++; const a = EDGE[k], b = EDGE[k + 1]; WIDTH[i] = b.t > a.t ? a.w + (b.w - a.w) * clamp((t - a.t) / (b.t - a.t), 0, 1) : b.w; }
  const soft = (t) => { const g = (c, s) => Math.exp(-((t - c) ** 2) / (2 * s * s)); const round = Math.sqrt(Math.max(0, 1 - ((t - BODY_L / 2) / (BODY_L / 2)) ** 8)); return round * (upper + more * smooth((t - below) / over) - deep * g(middle, wide)) + 0.0005; };
  const S = {
    outline: (steps) => outline(steps, spec.outline),
    /** Half width of the body at t (meters from its upper edge). */
    halfWidth: (t) => { const f = clamp(t * 2000, 0, N - 0.01), i = Math.floor(f); return WIDTH[i] + (WIDTH[i + 1] - WIDTH[i]) * (f - i); },
    /** Height of the arching over the edge at t, y; `rise` is its height in the middle. */
    archZ(t, y, rise = BODY.arch) {
      const w = soft(t) - 0.006, u = clamp(Math.abs(y) / w, 0, 1), k = (t - BODY_L / 2) / (BODY_L / 2 - 0.007);
      if (Math.abs(k) >= 1) return 0;
      return rise * (1 - Math.abs(k) ** 2.6) ** 0.85 * (0.5 + 0.5 * Math.cos(Math.PI * u ** 1.12));
    },
    /** Height of the top at x, y of the instrument's frame. */
    topZ: (x, y) => S.archZ(x - BODY.from, y),
  };
  SHAPES.set(spec, S); return S;
}

/**
 * How far a point is outside the instrument, and the way out: [distance, normal] (negative = inside), or null when it
 * is nowhere near. Neck and fingerboard are a rounded bar, the body a slab with the outline's width.
 */
export function outside(V, [x, y, z]) {
  const away = (d, n) => { const l = Math.hypot(...n) || 1; return [d, n.map((v) => v / l)]; };
  let best = null; const BODY = V.body, BODY_L = BODY.long, BOARD_END = V.boardEnd, { topZ, halfWidth } = V.shape;
  if (x > -0.03 && x < BODY.from + 0.03) {                 // the neck, an oval under the fingerboard
    const top = V.boardZ(x, 0), hw = V.boardW(Math.max(0, x)) / 2, half = 0.0098 + 0.0012 * clamp(x / 0.1, 0, 1), cz = top - half + 0.001, a = hw + 0.0005, b = half + 0.001;
    const q = Math.hypot(y / a, (z - cz) / b) || 1e-6; best = away((q - 1) * Math.min(a, b), [0, y / (a * a), (z - cz) / (b * b)]);
  } else if (x >= BODY.from + 0.03 && x < BOARD_END + 0.004) {
    const hw = V.boardW(x) / 2, top = V.boardZ(x, y); if (z < top && z > 0 && Math.abs(y) < hw) best = top - z < hw - Math.abs(y) ? [z - top, [0, 0, 1]] : [Math.abs(y) - hw, [0, Math.sign(y) || 1, 0]];
  }
  const t = x - BODY.from;
  if (t > -0.02 && t < BODY_L + 0.02) {
    const top = topZ(x, y), under = -BODY.ribs - BODY.edge * 2 - 0.004, w = halfWidth(clamp(t, 0.004, BODY_L - 0.004));
    const faces = [[z - top, [0, 0, 1]], [under - z, [0, 0, -1]], [Math.abs(y) - w, [-0.35 * (t < 0.06 ? 1 : 0), Math.sign(y) || 1, 0]], [-t, [-1, 0, 0]], [t - BODY_L, [1, 0, 0]]];
    const d = faces.reduce((m, f) => (f[0] > m[0] ? f : m));
    if (!best || d[0] < best[0]) best = away(...d);
  }
  return best;
}
