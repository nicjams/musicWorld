// Stage plots for every band on stages from a tiny bar to an arena.   node tests/plot.mjs
import { judge, plot } from '../js/plot.js';
import { BANDS } from '../data/bands.js';
import { PLAYERS } from '../data/players.js';
let bad = 0, ms = 0; const sizes = { bar: [4.4, 2.6], club: [6.1, 4.3], hall: [9, 5.5], big: [14, 7] };
for (const [n, [w, d]] of Object.entries(sizes)) { const sum = { over: 0, off: 0, hidden: 0 }; let worst = ''; for (const b of BANDS) { const l = b.players.map((id) => ({ id, instrument: b.seats?.[id] || PLAYERS[id].plays[0] })), room = { w, z0: -0.35, z1: -d }, t = performance.now(), at = plot(l, room), j = judge(l, at, room); ms = Math.max(ms, performance.now() - t); if (j.over > sum.over) worst = `${b.name} (${l.length})`; sum.over = Math.max(sum.over, j.over); sum.off += j.off; sum.hidden += j.hidden; if (n !== 'bar' && j.over > 0.55) { bad++; console.log('crowded', n, b.name, j); } } console.log(`${n} ${w} x ${d} m: worst overlap ${sum.over.toFixed(2)} m (${worst}), off the stage ${sum.off}, faces in line ${sum.hidden}`); }
console.log(`slowest ${ms.toFixed(0)} ms`); process.exit(bad ? 1 : 0);
