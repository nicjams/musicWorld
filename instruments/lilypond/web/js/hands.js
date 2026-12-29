// Simulated hands, seen from above and lit by the keys. Everything is a pure function of the song
// time, so scrubbing and speed changes just work.
// Units: x in white-key units (u), y in white-key widths below the keyboard's top edge.
// Hand-local geometry is written for the right hand (thumb at -x) and mirrored for the left.
import { keyU, isBlack } from './score.js';

const Y_WHITE = 3.3;   // fingertip on a white key (keys are 5 deep)
const Y_BLACK = 1.7;   // fingertip on a black key
const Y_HOVER = 3.7;   // fingertip resting just above its key
// Fingers 1..5 do not reach equally far: the thumb plays near the front edge, the pinky a bit forward.
const TIP_DY = [1.4, 0.1, 0, 0.1, 0.5];
// Natural fingertip offset from the middle finger, in white keys (C D E F G = 1 2 3 4 5).
const OFF = [-2, -1, 0, 1, 2];
// Middle-knuckle height: curved fingers reach about 2.6 key-widths forward of the knuckles.
const BASE_WHITE = 5.9, BASE_BLACK = 4.7, BASE_REST = 6.2;

// Base joints relative to the middle knuckle (the thumb's is its knuckle at the side of the palm).
const JOINT = [[-2.45, 1.3], [-0.85, 0.1], [0, 0], [0.82, 0.12], [1.55, 0.5]];
// What each finger can physically do, measured from its base joint:
//   LAT  sideways tip offset toward the pinky (+) or the thumb (-), in white keys
//   FWD  how far forward of the joint the tip can be (curled .. extended)
//   REACH  straight-line limit
const LAT = [[-1.4, 2.7], [-1.0, 0.6], [-0.6, 0.6], [-0.5, 0.7], [-0.4, 1.3]];
export const FWD = [[1.2, 2.35], [1.7, 3.0], [1.7, 3.1], [1.7, 3.0], [1.5, 2.9]];
const REACH = [3.1, 3.15, 3.25, 3.15, 2.95];
// An open hand, for octaves and other wide chords: the fingers straighten and fan out, the hand
// turns a little (thumb forward, wrist out), moves in toward the black keys and flattens.
// pose() blends from the relaxed limits above to these as the stretch grows. (These numbers, and the
// thumb's in hands3d.js, were fitted together so the 3D fingertips land on the chords in the scores.)
export const OPEN = {
  LAT: [[-2.1, 2.7], [-1.5, 0.6], [-0.8, 0.9], [-0.5, 1.4], [-0.4, 2.3]],
  FWD: [[1.35, 1.6], [1.0, 3.2], [1.2, 3.3], [1.0, 3.2], [0.4, 3.15]],
  REACH: [3.4, 3.35, 3.4, 3.35, 3.2],
  thumbOnBlack: 0.6, yaw: 0.26, inward: 1.4, height: 0.041,   // (height: of the middle knuckle, meters; relaxed is in hands3d.js)
};
const YAW = 0.06;      // the hand's usual slight turn, radians
// Where along a key (from the back edge) a fingertip can play it: a finger slides in between the
// black keys when the hand has to be further in.
const ON_WHITE = [1.0, 4.85], ON_BLACK = [0.6, 2.9];

const WIDTH = [0, 0.74, 0.78, 0.72, 0.62];
// Width profile along a finger: knuckle, proximal, middle joint, middle, end joint, tip.
const PROFILE = [[0, 1.12], [0.35, 0.95], [0.6, 1.0], [0.75, 0.9], [0.86, 0.92], [1, 0.84]];
// The thumb grows out of the thenar mass at the side of the palm, has two visible segments
// and is shorter and wider than the fingers.
const THUMB = { root: [-1.55, 2.6], a: 1.45, b: 1.25, rad: [0.95, 0.52, 0.47, 0.42] };
// Back of the hand, wrist and forearm (smoothed closed outline).
const PALM = [[-1.25, 0.25], [-0.45, -0.15], [0.45, -0.1], [1.25, 0.15], [1.95, 0.6], [2.15, 1.6], [2.0, 2.9],
              [1.7, 4.2], [1.55, 8.5], [-1.45, 8.5], [-1.6, 4.4], [-2.05, 3.3], [-2.55, 2.1], [-2.4, 1.2], [-1.75, 0.55]];

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// black keys are short, so on them the thumb and pinky reach in about as far as the others
const mixTo = (a, b, k) => a + (b - a) * k;
const keyY = (m, f) => (isBlack(m) ? Y_BLACK + 0.45 * TIP_DY[f - 1] : Y_WHITE + TIP_DY[f - 1]);

export class HandTrack {
  constructor(notes, hand) {
    this.hand = hand;
    this.sign = hand === 'R' ? 1 : -1;
    const fingered = notes.filter((n) => n.f >= 1 && n.f <= 5).sort((a, b) => a.t - b.t);
    this.fingers = [[], [], [], [], []];
    for (const n of fingered) {   // (a finger given two notes at once plays the first)
      const list = this.fingers[n.f - 1], last = list[list.length - 1];
      if (!last || n.t - last.t >= 0.03) list.push(n);
    }
    // onset events (chords grouped) carry the hand-center and knuckle-height targets
    this.ev = [];
    for (const n of fingered) {
      const last = this.ev[this.ev.length - 1];
      if (last && n.t - last.t < 0.03) last.notes.push(n);
      else this.ev.push({ t: n.t, notes: [n] });
    }
    for (const e of this.ev) {
      let c = 0, y = 0;
      for (const n of e.notes) {
        c += keyU(n.m) - this.sign * OFF[n.f - 1];
        y += isBlack(n.m) ? BASE_BLACK : BASE_WHITE;
      }
      e.c = c / e.notes.length;
      e.y = y / e.notes.length;
    }
  }

  /** Index of the last element with t <= now, or -1. */
  static last(arr, now) {
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid].t <= now) { r = mid; lo = mid + 1; } else hi = mid - 1; }
    return r;
  }

  pose(now) {
    const s = this.sign;
    // 1. hand center + knuckle height: hold the last onset, glide to the next just before it
    let cU = 37, baseY = BASE_REST;
    const i = HandTrack.last(this.ev, now);
    const a = this.ev[i], b = this.ev[i + 1];
    if (a && b) {
      const lead = Math.min(0.55, b.t - a.t);   // never longer than the gap, or the hand would jump at a.t
      const k = smooth(1 - (b.t - now) / lead);
      cU = a.c + (b.c - a.c) * k; baseY = a.y + (b.y - a.y) * k;
    } else if (a) { cU = a.c; baseY = a.y; } else if (b) { cU = b.c; baseY = b.y; }

    // 2. where each fingertip wants to be: on its held key, gliding to its next key, or resting
    const fingers = [];
    for (let f = 0; f < 5; f++) {
      const list = this.fingers[f];
      const nat = cU + s * OFF[f];
      const j = HandTrack.last(list, now);
      const prev = list[j], next = list[j + 1];
      let wp = 0, wn = 0, press = 0, uP = 0, uN = 0, yP = 0, yN = 0, down = null;
      // the finger lets go in time to be on its next key exactly when that one sounds
      let hold = -Infinity;
      if (prev) {
        hold = prev.t + Math.max(prev.d, 0.14);
        if (next) hold = Math.min(hold, next.t - Math.min(0.1, 0.35 * (next.t - prev.t)));
        const rel = now < hold ? 0 : now - hold;
        wp = now < hold ? 1 : 1 - smooth(rel / (next ? Math.min(0.3, next.t - hold) : 0.3));
        press = smooth((now - prev.t) / 0.05) * (1 - smooth(rel / (next ? Math.min(0.12, next.t - hold) : 0.12)));
        uP = keyU(prev.m); yP = keyY(prev.m, f + 1);
        if (now < hold) down = prev;
      }
      if (next) {
        const lead = Math.min(0.35, next.t - hold);
        wn = smooth(1 - (next.t - now) / lead);
        uN = keyU(next.m); yN = keyY(next.m, f + 1);
      }
      const wN = 0.001 + Math.max(0, 1 - Math.max(wp, wn));
      const sum = wp + wn + wN;
      const u = (wp * uP + wn * uN + wN * nat) / sum;
      const yPrev = yP + (1 - press) * 0.2;   // a released finger lifts and draws back a little
      const y = (wp * yPrev + wn * (yN + 0.2) + wN * (Y_HOVER + TIP_DY[f])) / sum;
      const want = Math.max(wp, wn * wn);   // 1 the moment a key goes down, so nothing jumps there
      // how far the tip may slide along its key, fading in as the finger arrives on it
      const rP = prev && isBlack(prev.m) ? ON_BLACK : ON_WHITE, rN = next && isBlack(next.m) ? ON_BLACK : ON_WHITE;
      const on = [0, 1].map((e) => (wp + wn > 0 ? (wp * rP[e] + wn * rN[e]) / (wp + wn) : rP[e]));
      fingers.push({ f: f + 1, u, y, press, down, want,
                     // height, as shares: over a black key, lifted off a key, hovering with nothing to do
                     black: (wp * (prev && isBlack(prev.m) ? 1 : 0) + wn * (next && isBlack(next.m) ? 1 : 0)) / sum,
                     air: (wp * (1 - press) + wn) / sum, idle: wN / sum,
                     lo: y - want * Math.max(0, y - on[0]), hi: y + want * Math.max(0, on[1] - y),
                     target: down || (next && wn > 0.2 ? next : null) });
    }

    // 3. fingers 2..5 never cross each other (only the thumb passes under): a lifted finger
    //    heading for its next key waits beside the fingers still holding theirs
    const GAP = 0.62;
    const v = fingers.map((fg) => s * fg.u);
    const free = fingers.map((fg) => 1 - smooth((fg.want - 0.5) / 0.5));   // 0 on its key .. 1 lifted
    for (let k = 2; k < 5; k++) v[k] += free[k] * Math.max(0, v[k - 1] + GAP - v[k]);
    for (let k = 3; k >= 1; k--) v[k] += free[k] * Math.min(0, v[k + 1] - GAP - v[k]);
    for (let k = 1; k < 5; k++) fingers[k].u = s * v[k];

    // 4. how far the hand has to open: the thumb and any other busy finger further apart than
    //    they rest, 0 (relaxed) .. 1 (an octave between thumb and little finger)
    let open = 0;
    for (let f = 1; f < 5; f++) {
      const busy = Math.min(1, 2 * Math.min(fingers[0].want, fingers[f].want));
      const extra = s * (fingers[f].u - fingers[0].u) - (OFF[f] - OFF[0]);
      open = Math.max(open, busy * smooth((extra - 0.4) / 2.4));
    }
    // a thumb on a black key needs the hand further in, too, even in a close position
    open = Math.max(open, OPEN.thumbOnBlack * fingers[0].want * smooth((ON_WHITE[1] - fingers[0].hi) / (ON_WHITE[1] - ON_BLACK[1])));
    const lat = LAT.map((r, f) => r.map((x, i) => mixTo(x, OPEN.LAT[f][i], open)));
    const fwd = FWD.map((r, f) => r.map((x, i) => mixTo(x, OPEN.FWD[f][i], open)));
    const yaw = YAW + OPEN.yaw * open;
    const cos = Math.cos(yaw - YAW), sin = Math.sin(yaw - YAW);
    const joint = JOINT.map(([x, y]) => [x * cos - y * sin, y * cos + x * sin]);

    // 5. the hand moves to keep busy fingers within reach (a weighted projection, so it stays
    //    smooth as fingers start and stop asking)
    const c0 = s * cU, y0 = baseY - OPEN.inward * open;
    let c = c0, by = y0;
    for (let it = 0; it < 4; it++) {
      let sc = c0, sy = y0, wsum = 1;
      for (let f = 0; f < 5; f++) {
        const fg = fingers[f], wt = 20 * fg.want;
        if (wt <= 0) continue;
        const tip = s * fg.u - joint[f][0];
        sc += wt * clamp(c, tip - lat[f][1], tip - lat[f][0]);
        sy += wt * clamp(by, fg.lo + fwd[f][0] - joint[f][1], fg.hi + fwd[f][1] - joint[f][1]);
        wsum += wt;
      }
      c = sc / wsum; by = sy / wsum;
    }
    cU = s * c; baseY = by;

    // 6. no finger ever stretches past what a hand can do. A finger whose key is well out of
    //    reach (a long note held through the pedal while the hand moved on) lets go and relaxes.
    for (let f = 0; f < 5; f++) {
      const fg = fingers[f];
      const jx = c + joint[f][0], jy = by + joint[f][1];
      const reach = mixTo(REACH[f], OPEN.REACH[f], open);
      const wx = s * fg.u - jx, wy = jy - fg.y;
      let dx = clamp(wx, lat[f][0], lat[f][1]);
      let dy = clamp(wy, fwd[f][0], fwd[f][1]);
      // too far for a straight line: slide back along the key before giving up any width
      if (Math.hypot(dx, dy) > reach) {
        dy = Math.max(fwd[f][0], Math.sqrt(Math.max(0, reach * reach - dx * dx)));
        const len = Math.hypot(dx, dy);
        if (len > reach) dx *= Math.sqrt(Math.max(0, reach * reach - dy * dy)) / Math.abs(dx);
      }
      // sliding along the key is no miss as long as the tip is still on it
      const miss = Math.hypot(wx - dx, Math.max(0, fg.lo - (jy - dy), jy - dy - fg.hi));
      if (miss > 0.25) {
        const k = smooth((miss - 0.25) / 0.6);
        dx += (OFF[f] - joint[f][0] - dx) * k;
        dy += (jy - Y_HOVER - TIP_DY[f] - dy) * k;
        fg.press *= 1 - k; fg.black *= 1 - k; fg.air *= 1 - k; fg.idle += (1 - fg.idle) * k;
        if (k > 0.5) fg.down = null;
      }
      fg.u = s * (jx + dx); fg.y = jy - dy;
    }
    return { cU, baseY, fingers, sign: s, open, yaw };
  }
}

export function buildHands(score) {
  return {
    R: new HandTrack(score.notes.filter((n) => n.h === 'R'), 'R'),
    L: new HandTrack(score.notes.filter((n) => n.h === 'L'), 'L'),
  };
}

// ---------------------------------------------------------------------------- drawing

/**
 * Glow under pressed fingertips and finger-number badges, drawn on top of the hands.
 * `labels`: [{ fg, x, y }] with (x, y) the nail position in canvas pixels.
 */
export function drawFingerLabels(ctx, labels, { W, color, showNumbers, tips = labels }) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const d of tips) {
    if (d.fg.press <= 0.01) continue;
    const r = W * 0.7;
    const gl = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, r);
    gl.addColorStop(0, rgba(color, 0.55 * d.fg.press)); gl.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gl; ctx.fillRect(d.x - r, d.y - r, 2 * r, 2 * r);
  }
  ctx.restore();
  if (!showNumbers) return;
  const r = Math.max(6.5, W * 0.27);
  ctx.font = `700 ${Math.round(r * 1.2)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const d of labels) {
    if (W < 16 && !d.fg.target) continue;             // tiny keys: label only the fingers in use
    const lit = d.fg.press > 0.5;
    ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
    ctx.fillStyle = lit ? color : 'rgba(12,8,8,.78)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, W * 0.05); ctx.stroke();
    ctx.fillStyle = lit ? '#120806' : '#fff';
    ctx.fillText(String(d.fg.f), d.x, d.y + 0.5);
  }
}

const unit =(x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

/**
 * A tube through `pts` with half-widths `rad`, round at both ends. Returns the closed outline
 * and the open side edges (from `edgeFrom` to the tip), for separation lines between fingers.
 */
function tube(pts, rad, edgeFrom = 1) {
  const n = pts.length;
  const nor = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const [tx, ty] = unit(b[0] - a[0], b[1] - a[1]);
    return [-ty, tx];
  });
  const L = pts.map((p, i) => [p[0] + nor[i][0] * rad[i], p[1] + nor[i][1] * rad[i]]);
  const R = pts.map((p, i) => [p[0] - nor[i][0] * rad[i], p[1] - nor[i][1] * rad[i]]);
  const along = (path, E, from, to) => { // smooth curve through E[from..to]
    const step = from < to ? 1 : -1;
    for (let i = from + step; i !== to; i += step) {
      const m = [(E[i][0] + E[i + step][0]) / 2, (E[i][1] + E[i + step][1]) / 2];
      path.quadraticCurveTo(E[i][0], E[i][1], m[0], m[1]);
    }
    path.lineTo(E[to][0], E[to][1]);
  };
  const angTip = Math.atan2(nor[n - 1][1], nor[n - 1][0]);
  const angBase = Math.atan2(nor[0][1], nor[0][0]);
  const outline = new Path2D();
  outline.moveTo(L[0][0], L[0][1]);
  along(outline, L, 0, n - 1);
  outline.arc(pts[n - 1][0], pts[n - 1][1], rad[n - 1], angTip, angTip - Math.PI, true);
  along(outline, R, n - 1, 0);
  outline.arc(pts[0][0], pts[0][1], rad[0], angBase + Math.PI, angBase, true);
  outline.closePath();
  const edges = new Path2D();
  edges.moveTo(L[edgeFrom][0], L[edgeFrom][1]);
  along(edges, L, edgeFrom, n - 1);
  edges.arc(pts[n - 1][0], pts[n - 1][1], rad[n - 1], angTip, angTip - Math.PI, true);
  along(edges, R, n - 1, edgeFrom);
  return { outline, edges };
}

/** Cylinder shading across the direction (dx, dy) at center c with half-width r. */
function cylinder(g, c, dx, dy, r) {
  const gr = g.createLinearGradient(c[0] - dy * r, c[1] + dx * r, c[0] + dy * r, c[1] - dx * r);
  gr.addColorStop(0, 'rgba(10,4,2,.55)');
  gr.addColorStop(0.4, 'rgba(255,214,190,.16)');
  gr.addColorStop(0.6, 'rgba(255,214,190,.08)');
  gr.addColorStop(1, 'rgba(10,4,2,.6)');
  return gr;
}

/**
 * Draw one hand: composed on `layer` (an offscreen canvas the size of the stage), lit from the
 * keys in the hand's color, then laid onto the stage with a soft rim glow.
 */
export function drawHand(ctx, pose, o) {
  const { W, X, kbTop, color, showNumbers, layer: g, dpr } = o;
  const s = pose.sign;
  const cx = X(pose.cU), by = kbTop + pose.baseY * W;
  const P = (x, y) => [cx + s * x * W, by + y * W];     // hand-local -> canvas

  // ---- geometry
  const palm = new Path2D();
  {
    const pts = PALM.map(([x, y]) => P(x, y)), n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    palm.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); palm.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
    palm.closePath();
  }

  // thumb: thenar root -> knuckle -> middle joint -> tip, a two-bone chain bent outward
  const fT = pose.fingers[0];
  const thumb = (() => {
    const tip = [X(fT.u), kbTop + fT.y * W];
    const root = P(...THUMB.root);
    let j = P(...JOINT[0]);
    const a = THUMB.a * W, b = THUMB.b * W, reach = 0.97 * (a + b);
    const D0 = Math.hypot(tip[0] - j[0], tip[1] - j[1]);
    if (D0 > reach) { const k = (D0 - reach) / D0; j = [j[0] + (tip[0] - j[0]) * k, j[1] + (tip[1] - j[1]) * k]; }
    const [dx, dy] = unit(tip[0] - j[0], tip[1] - j[1]);
    const D = Math.max(Math.hypot(tip[0] - j[0], tip[1] - j[1]), Math.abs(a - b) + 0.1 * W);
    const al = (D * D + a * a - b * b) / (2 * D), h = Math.sqrt(Math.max(0, a * a - al * al));
    let px = -dy, py = dx;
    if (px * -s + py * 0.4 < 0) { px = -px; py = -py; }
    const ip = [j[0] + dx * al + px * h, j[1] + dy * al + py * h];
    const rad = THUMB.rad.map((r) => r * W);
    const end = [tip[0] - dx * rad[3] * 0.6, tip[1] - dy * rad[3] * 0.6];
    const pts = [root, j, ip, end];
    return { fg: fT, pts, rad, tip, ip, dir: unit(end[0] - ip[0], end[1] - ip[1]), ...tube(pts, rad, 2) };
  })();

  const fingers = pose.fingers.slice(1).map((fg) => {
    const f = fg.f - 1;
    const k = P(...JOINT[f]);
    const tip = [X(fg.u), kbTop + fg.y * W];
    const w = WIDTH[f] * W;
    const [dx, dy] = unit(tip[0] - k[0], tip[1] - k[1]);
    const end = [tip[0] - dx * w * 0.42 * PROFILE[5][1], tip[1] - dy * w * 0.42 * PROFILE[5][1]];
    const pts = PROFILE.map(([t]) => [k[0] + (end[0] - k[0]) * t, k[1] + (end[1] - k[1]) * t]);
    const rad = PROFILE.map(([, r]) => (w / 2) * r);
    return { fg, k, pts, rad, tip, dir: [dx, dy], w, ...tube(pts, rad, 2) };
  });

  // ---- compose the hand on the layer
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const skin = g.createLinearGradient(0, kbTop + W, 0, by + 5 * W);
  skin.addColorStop(0, '#c08a6e'); skin.addColorStop(0.45, '#8a5a46'); skin.addColorStop(1, '#2a1912');
  const edge = 'rgba(28,12,8,.75)', thin = Math.max(1, W * 0.045);

  g.fillStyle = skin; g.fill(palm);
  const hi = P(0.15, 1.3);                          // soft sheen across the back of the hand
  const rg = g.createRadialGradient(hi[0], hi[1], 0, hi[0], hi[1], 2.2 * W);
  rg.addColorStop(0, 'rgba(255,214,190,.18)'); rg.addColorStop(1, 'rgba(255,214,190,0)');
  g.fillStyle = rg; g.fill(palm);

  // thumb, under the fingers
  g.fillStyle = skin; g.fill(thumb.outline);
  {
    const [j, ip, end] = thumb.pts.slice(1), [rj, rip, rend] = thumb.rad.slice(1);
    for (const [p, q, rp, rq] of [[j, ip, rj, rip], [ip, end, rip, rend]]) {
      const [sx, sy] = unit(q[0] - p[0], q[1] - p[1]);
      g.fillStyle = cylinder(g, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], sx, sy, (rp + rq) / 2);
      g.fill(tube([p, q], [rp, rq], 0).outline);
    }
    g.strokeStyle = edge; g.lineWidth = thin; g.stroke(thumb.edges);
  }
  // fingers 2..5
  for (const fi of fingers) {
    const [dx, dy] = fi.dir;
    g.fillStyle = skin; g.fill(fi.outline);
    g.fillStyle = cylinder(g, fi.pts[2], dx, dy, fi.w / 2); g.fill(fi.outline);
    g.strokeStyle = edge; g.lineWidth = thin; g.stroke(fi.edges);
    const kg = g.createRadialGradient(fi.k[0], fi.k[1], 0, fi.k[0], fi.k[1], fi.w * 0.5);  // knuckle
    kg.addColorStop(0, 'rgba(255,220,200,.22)'); kg.addColorStop(1, 'rgba(255,220,200,0)');
    g.fillStyle = kg; g.beginPath(); g.arc(fi.k[0], fi.k[1], fi.w * 0.5, 0, Math.PI * 2); g.fill();
  }
  // nails, seen end-on because the fingers curve down onto the keys
  const tips = [thumb, ...fingers];
  for (const d of tips) {
    const fw = d === thumb ? thumb.rad[3] * 2 : d.w;
    const [dx, dy] = d.dir;
    d.nail = [d.tip[0] - dx * fw * 0.38, d.tip[1] - dy * fw * 0.38];
    g.save(); g.translate(d.nail[0], d.nail[1]); g.rotate(Math.atan2(dy, dx) + Math.PI / 2);
    g.beginPath(); g.ellipse(0, 0, fw * 0.3, fw * 0.26, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,226,212,.32)'; g.fill();
    g.restore();
  }
  // light from the keys: strongest at the fingertips, gone by the wrist
  g.globalCompositeOperation = 'source-atop';
  const lg = g.createLinearGradient(0, kbTop, 0, kbTop + 7 * W);
  lg.addColorStop(0, rgba(color, 0.5)); lg.addColorStop(0.45, rgba(color, 0.2)); lg.addColorStop(1, rgba(color, 0));
  g.fillStyle = lg; g.fillRect(0, kbTop - 2 * W, o.w, 10 * W);
  g.globalCompositeOperation = 'source-over';

  // ---- onto the stage with a rim glow in the hand's color
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = rgba(color, 0.9); ctx.shadowBlur = Math.max(3, W * 0.12) * dpr;
  ctx.drawImage(g.canvas, 0, 0);
  ctx.shadowColor = rgba(color, 0.45); ctx.shadowBlur = Math.max(8, W * 0.5) * dpr;
  ctx.drawImage(g.canvas, 0, 0);
  ctx.restore();

  // ---- pressed fingertips glow; numbers on top of everything
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const d of tips) {
    if (d.fg.press <= 0.01) continue;
    const r = W * 0.75;
    const gl = ctx.createRadialGradient(d.tip[0], d.tip[1], 0, d.tip[0], d.tip[1], r);
    gl.addColorStop(0, rgba(color, 0.8 * d.fg.press)); gl.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gl; ctx.fillRect(d.tip[0] - r, d.tip[1] - r, 2 * r, 2 * r);
  }
  ctx.restore();
  if (showNumbers) {
    const r = Math.max(6.5, W * 0.29);
    ctx.font = `700 ${Math.round(r * 1.2)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const d of tips) {
      if (W < 16 && !d.fg.target) continue;            // tiny keys: label only the fingers in use
      const lit = d.fg.press > 0.5;
      ctx.beginPath(); ctx.arc(d.nail[0], d.nail[1], r, 0, Math.PI * 2);
      ctx.fillStyle = lit ? color : 'rgba(12,8,8,.82)'; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, W * 0.05); ctx.stroke();
      ctx.fillStyle = lit ? '#120806' : '#fff';
      ctx.fillText(String(d.fg.f), d.nail[0], d.nail[1] + 0.5);
    }
  }
}
