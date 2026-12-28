// What is held straight in front of the player: soprano saxophone, clarinet, oboe and the EWI.
import { V } from '../body.js';
import { change, clay, lighten, lily, mm, strap, turn, winds, woodwind } from './sax.js';

// tilt: how far the bell stands out from the body; longer horns that go in at a flatter angle are held higher
const KIND = {
  soprano: { tilt: 0.86, look: 0.02, away: [0.02, 0.41, 0.25], down: 0.5, async load() { const [{ sax }, { sax3d }] = await Promise.all([lily('lilySax/web/js/sax.js'), lily('lilySax/web/js/body.js')]), sys = sax({ horn: 'soprano' }); return { ...await woodwind(sys, () => sax3d(sys, { finish: 'gold' }), { key: 'soprano', goal: 17000 }), lips: mm(sys.neck.end).add(V(0, 0.049, 0)) }; } },
  clarinet: { tilt: 0.66, look: 0.1, away: [0.02, 0.41, 0.25], down: 0.35, async load() { const [{ clarinet }, { clarinet3d }] = await Promise.all([lily('lilyClarinet/web/js/clarinet.js'), lily('lilyClarinet/web/js/body.js')]), sys = clarinet({ kind: 'Bb' }); return { ...await woodwind(sys, () => clarinet3d(sys, { finish: 'silver' }), { key: 'clarinet', goal: 15000 }), lips: V(0, (sys.body.y0 - 13) / 1000, 0) }; } },
  oboe: { tilt: 0.78, look: 0.08, away: [0.02, 0.41, 0.25], down: 0.4, async load() { const [{ oboe }, { oboe3d }] = await Promise.all([lily('lilyOboe/web/js/oboe.js'), lily('lilyOboe/web/js/body.js')]), sys = oboe(); return { ...await woodwind(sys, () => oboe3d(sys, { finish: 'silver' }), { key: 'oboe', goal: 14000 }), lips: V(0, (sys.body.y0 + 58) / 1000, 0) }; } },
  ewi: { tilt: 0.52, look: 0.06, away: [0.0, 0.42, 0.24], down: 0.2, load: ewi },
};
async function ewi() {
  const [{ ewi3d }, E, { solid }] = await Promise.all([lily('lilyEWI/web/js/model.js'), lily('lilyEWI/web/js/ewi.js'), lily('lilyEWI/web/js/motion.js')]), { root, finish } = ewi3d(), HOME = [1, 3, 4, 5, 8, 9, 10, 11], ways = new Map(); finish('black'); await lighten(root, { key: 'ewi', goal: 9000 });
  const way = (n) => { if (!n) return null; if (!ways.has(n.m)) ways.set(n.m, E.waysOf(n.m).sort((a, b) => a.alt - b.alt || Math.abs(a.oct) - Math.abs(b.oct))[0] || null); return ways.get(n.m); }, at = (h, up) => { const [x, y, z] = E.pressAt(h); return mm([x, y, z + up + 7.4]).add(V(0, -0.335, 0)); };
  const tip = (w, f, idle) => (w?.hold[f] ? at(w.hold[f], 0) : at(HOME[f], idle)), thumb = (w) => mm([E.ROLLER_X, E.gapY(w?.oct ?? 0), E.ROLLER_BACK - 8.6]).add(V(0, -0.335, 0)), rest = mm(E.THUMB_REST).add(V(0, -0.335, -0.0086));
  const tips = (h) => (s) => { const c = s.change || { k: 0, ease: 1 }, a = c.ease < 1 ? way(c.from) : null, b = way(c.to), o = h === 'L' ? 0 : 4; return [h === 'L' ? thumb(a || way(c.from)).lerp(thumb(b), c.to ? c.k : 0) : rest, ...[0, 1, 2, 3].map((i) => { const p = tip(a, o + i, 8 * (1 - c.ease)).lerp(at(HOME[o + i], 0), a?.hold[o + i] ? c.ease : 0); return c.k ? p.lerp(tip(b, o + i, 8), c.k) : p; })]; };
  return { root, lips: V(0, 0.332, -0.0405), ring: V(0, 0.022, -0.054), move: (s) => { s.change = change(s.perf.notes, s.perf.now); }, solid: (p) => solid([p.x, p.y, p.z], 1, 4)[0] + 0.0045, hands: { L: { at: [0.075, 0.062, 0.02], along: [-0.9, 0.36, -0.26], back: [0.3, 0.05, 0.95], tips: tips('L') }, R: { at: [-0.075, -0.073, 0.02], along: [0.9, 0.36, -0.26], back: [-0.3, 0.05, 0.95], tips: tips('R') } } };
}
export async function make({ body, group, instrument, info, seed }) {
  const K = KIND[instrument]; let I;
  try { I = await K.load(); } catch (e) { console.warn(instrument + ': clay instead', e); I = clay('#2a2622', [[0.006, 0.34], [0.013, 0.24], [0.014, -0.2], [0.035, -0.3]], { pads: [0.13, 0.1, 0.07, 0.04, -0.04, -0.07, -0.1, -0.13], lips: V(0, 0.33, 0) }); }
  const hang = I.ring && strap(group, body), at = V();
  return winds({
    body, info, seed, ...I, face: 0.55, swing: instrument === 'soprano' ? 0.5 : 0.34, look: [0, K.look], turn: turn(-K.tilt), stance: () => ({ lean: 0.02 }),
    away: { at: K.away, turn: turn(-K.down, 0.12, 0.1) }, frame: hang ? () => hang(at.copy(I.ring).applyMatrix4(I.root.matrix)) : null,
  });
}
