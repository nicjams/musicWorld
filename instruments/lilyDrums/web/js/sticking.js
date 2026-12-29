// Which hand or foot plays each note. Drum parts almost never say, so it is worked out for the kit
// at hand: the cheapest way through the song for two hands that take time to travel and to strike
// again, where the leading hand keeps time on the hi-hat and ride and runs alternate.
// Move a drum and the sticking changes with it.
import { assign, hitPoint, TYPES, voiced } from './kit.js';

const BEAM = 40;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The side that plays the kick, and leads: right, unless the kit is set up the other way round. */
export function leadOf(kit) {
  const kick = kit.pieces.find((p) => p.type === 'kick'), hat = kit.pieces.find((p) => p.type === 'hihat'), snare = kit.pieces.find((p) => p.type === 'snare');
  const other = hat || snare;
  if (kick && other) return kick.x >= other.x ? 'R' : 'L';
  return hat && hat.x > 0.1 ? 'L' : 'R';
}

/**
 * events: the drum track's notes [{ t, end, a: midi note, b: velocity }] in time order.
 * Returns { hits, plays, missing, extra, lead }; a hit is { t, end, note, v, piece, limb, sound }
 * with limb 'R' | 'L' | 'RF' | 'LF', or null when there is no piece or no hand free for it.
 */
export function stick(kit, events) {
  const plays = assign(kit, new Set(events.map((e) => e.a)));
  const lead = leadOf(kit), off = lead === 'R' ? 'L' : 'R';
  const hits = events.map((e) => {
    const piece = plays.get(e.a) || null;
    return { t: e.t, end: e.end, note: e.a, v: Math.min(1, e.b / 127), piece, limb: null, sound: voiced(e.a, piece) };
  });

  // ---- feet
  const kicks = kit.pieces.filter((p) => p.type === 'kick'), twoFeet = kit.double || kicks.length > 1;
  const pedal = new Set(hits.filter((h) => h.note === 44 && h.piece).map((h) => Math.round(h.t * 200)));
  let last = null;
  for (const h of hits) {
    if (!h.piece) continue;
    if (h.note === 44) h.limb = off + 'F';
    else if (h.piece.type === 'kick') {
      let foot = lead;
      if (twoFeet && last && h.t - last.t > 0.005 && h.t - last.t < 0.19 && last.foot === lead && !pedal.has(Math.round(h.t * 200))) foot = off;
      if (kicks.length > 1 && kit.map[h.note] == null) h.piece = foot === lead ? kicks[0] : kicks[1];
      h.limb = foot + 'F';
      last = { t: h.t, foot };
    }
  }

  // ---- hands: group what sounds together
  const groups = [];
  for (const h of hits) {
    if (!h.piece || h.limb) continue;
    const g = groups[groups.length - 1];
    if (g && h.t - g.t < 0.004) g.hits.push(h); else groups.push({ t: h.t, hits: [h] });
  }
  const weight = (h) => h.v + ({ crash: 0.6, china: 0.6, snare: 0.5, splash: 0.4, ride: 0.3 }[h.piece.type] || 0) + (h.note === 46 ? 0.2 : 0);
  for (const g of groups) {
    const one = [];                                        // one stroke per piece, even if two notes are written
    for (const h of [...g.hits].sort((a, b) => weight(b) - weight(a))) {
      const same = one.find((x) => x.piece === h.piece);
      if (same) h.twin = same; else one.push(h);
    }
    g.play = one.slice(0, 2);
    for (const h of one.slice(2)) if (h.note === 42) h.limb = off + 'F';       // the foot can close the hat
  }

  const spot = new Map();
  const at = (h, hand) => { const k = h.piece.id + h.note + hand; if (!spot.has(k)) spot.set(k, hitPoint(h.piece, h.note, hand).p); return spot.get(k); };
  const strike = (h, hand, st) => {
    const p = at(h, hand), was = st[hand], other = st[hand === 'R' ? 'L' : 'R'], dt = Math.max(0.004, h.t - was.t), side = hand === 'R' ? 1 : -1;
    let c = (dist(p, was.p) / dt / 3) ** 2;                                    // hurry
    if (dt < 0.2) c += 6 * ((0.2 - dt) / 0.2) ** 2;                            // striking again soon
    if (dt < 0.09) c += 3 * (0.09 / dt) ** 2;
    c += 1.6 * Math.max(0, -side * p[0] - 0.12);                               // reaching across the body
    if (hand !== lead) c += { hihat: 0.75, ride: 0.9 }[h.piece.type] || 0;
    if (hand === lead && h.piece.type === 'snare') c += 0.2;
    if (hand !== lead && dt > 0.3 && h.t - other.t > 0.3) c += 0.12;           // a fill starts with the leading hand
    // arms crossed: fine if one is well above the other, as on hi-hat and snare
    if (h.t - other.t < 0.25) {
      const over = side * (other.p[0] - p[0]);
      if (over > 0.03) c += Math.abs(p[1] - other.p[1]) > 0.12 ? 0.15 : 0.5 + 2 * over;
    }
    return Math.min(c, 400);
  };
  let states = [{ cost: 0, R: { p: [0.12, 0.75, -0.4], t: -5 }, L: { p: [-0.12, 0.75, -0.4], t: -5 }, back: null, pick: null }];
  for (const g of groups) {
    const next = new Map();
    const add = (st, hands) => {
      let cost = st.cost; const s = { R: st.R, L: st.L };
      hands.forEach((hand, i) => { cost += strike(g.play[i], hand, i ? { ...st, [hands[0]]: s[hands[0]] } : st); s[hand] = { p: at(g.play[i], hand), t: g.t }; });
      const key = `${s.R.t}|${s.R.p[0].toFixed(3)}${s.R.p[1].toFixed(3)}|${s.L.t}|${s.L.p[0].toFixed(3)}${s.L.p[1].toFixed(3)}`;
      const old = next.get(key);
      if (!old || cost < old.cost) next.set(key, { cost, ...s, back: st, pick: hands });
    };
    for (const st of states) for (const hands of g.play.length === 2 ? [['R', 'L'], ['L', 'R']] : [['R'], ['L']]) add(st, hands);
    states = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, BEAM);
  }
  for (let st = states[0], i = groups.length - 1; st && st.back; st = st.back, i--) st.pick.forEach((hand, k) => { groups[i].play[k].limb = hand; });
  for (const h of hits) if (h.twin) h.limb = h.twin.limb;

  return { hits, plays, lead, missing: hits.filter((h) => !h.piece).length, extra: hits.filter((h) => h.piece && !h.limb).length };
}
export const isCymbal = (p) => TYPES[p.type].kind === 'cymbal';
