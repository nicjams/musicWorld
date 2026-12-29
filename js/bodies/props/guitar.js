// The electric guitar: one of the user's own (tone.guitar), on a strap, played with a plectrum.
import { electric } from './electric.js';

import { clamp, hash } from '../motion.js';
import { Grip, Held, NECK, Score, Strap, fret, fretting, frets, glance, guitarModel, pickMesh, picking, plectrum, sign, stance, swell } from './strings.js';

export async function make({ body, group, tone = {}, seed }) {
  const g = (await guitarModel(tone.guitar || 'performer')) || electric(false, false, tone.guitar), { scale, lines, horn, tail, back } = g.userData, w = body.o.build, held = new Held(group, g), L = new Grip(body, 'L'), R = new Grip(body, 'R');
  const geo = frets(scale, lines), score = new Score({ open: [40, 45, 50, 55, 59, 64], top: 21, home: tone.role === 'chords' ? 3 : 6, loose: 0.45 }), strap = new Strap(group, tone.strap || ['#2a1d16', '#1b1b1f', '#6b3a22', '#7a1f24'][Math.floor(hash(seed) * 4)], { build: w });
  pickMesh(R); const low = (hash(seed + 5) - 0.5) * 0.05;                 // some wear it higher
  return {
    notePoint: m => score.notePoint(m,held,geo),
    strings: {model:g,score},
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, up = swell(g, 'raise'), lead = perf.lead && !perf.calm ? 1 : 0;
      stance(body, perf, seed, { lean: 0.03, foot: 'R', twist: -0.06 }); score.read(perf);
      const h = fretting(score, perf.now), s = picking(score, perf, (q) => geo.line(q, 0.1)[0]), lift = 0.42 + 0.06 * lead + 0.5 * up + 0.06 * swell(g, 'nod');
      held.place(body.at(-0.12, 0.06 + low + 0.03 * up, 0.112 * w - back + 0.008), [Math.cos(lift), Math.sin(lift), 0.2 + 0.1 * up], [-0.15, 0.13, 1], body.q);
      fret(L, held, geo, h, NECK, [0.55, -0.8, -0.1], { across: true });
      plectrum(R, held, geo, s, 0.1, [-1, 0.1, -0.35]); strap.draw(body, held, { horn, tail });
      glance(body, perf, seed, held.p(geo.at(2.5, h.p + 1, 0))); sign(body, perf, R, 1 - clamp(s.busy * 1.4));
    },
  };
}
