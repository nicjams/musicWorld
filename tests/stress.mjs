// Every band of the book in every protocol, each bar against the clock: nothing may hang, fail or stay empty.
//   node tests/stress.mjs [part of parts]
import { Band } from '../js/mind/band.js';
import { PROTOCOLS } from '../js/mind/protocols.js';
import { STYLES } from '../js/mind/styles.js';
import { INSTRUMENTS } from '../js/instruments.js';
import { PLAYERS } from '../data/players.js';
import { BANDS } from '../data/bands.js';
const [part = 0, parts = 1] = process.argv.slice(2).map(Number), styles = Object.keys(STYLES); let bad = 0, bars = 0, slow = 0, where = '', k = 0;
for (const b of BANDS) for (const protocol of Object.keys(PROTOCOLS)) {
  if (k++ % parts !== part) continue; const seed = k * 13 + 1, style = k % 3 ? b.tune?.style || 'jam' : styles[k % styles.length], mode = Object.keys(STYLES[style].forms)[k % 5] || 'major', cast = b.players.map((id) => { const p = PLAYERS[id], instrument = b.seats?.[id] || p.plays[0]; return { id, ...p, instrument, info: INSTRUMENTS[instrument] }; }), tag = `${b.name}, ${protocol}, ${style} ${mode}, seed ${seed}`;
  try { const B = new Band({ cast, style, mode, key: k % 12, protocol, seed }); B.you = k % 4 ? null : { id: 'you', T: { lead: 0.7 }, roles: ['lead'], info: INSTRUMENTS.rhodes }; let n = 0, empty = 0; while (!B.done && n < 420) { process.stdout.isTTY; globalThis.now = tag; const t = performance.now(), r = B.bar(), ms = performance.now() - t; if (ms > slow) { slow = ms; where = `${tag}, bar ${r.n}`; } empty = r.notes.length ? 0 : empty + 1; if (empty > 4) throw new Error('silent for five bars at ' + r.n); if (r.notes.some((q) => !Number.isFinite(q.at + q.m + q.v + q.d))) throw new Error('a broken note at ' + r.n); if (n % 9 === 4) B.signal(['peak', 'key', 'solo', 'louder', 'stop'][n % 5], cast[n % cast.length].id); n++; } bars += n; if (n >= 420) throw new Error('never ends'); } catch (e) { bad++; console.log('FAIL', tag, '|', e.message, (e.stack || '').split('\n')[1]?.trim()); }
}
console.log(`${k} combinations, ${bars} bars here, ${bad} bad, slowest bar ${slow.toFixed(0)} ms (${where})`); process.exit(bad ? 1 : 0);
