// Do the string players' hands know what to do? node tests/strings.mjs (a few seconds, no browser)
// Checks that every note gets a place that sounds its pitch, that chords are holdable, that the plectrum touches the strings at
// the note's time, that strokes alternate, and that bow strokes stay on the hair and turn around with the notes.
import { register } from 'node:module';
const three = new URL('../venues/vendor/three/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c));`));
const { Score, Bowing, Grip, Held, fingerpick, frets, fretting, picking } = await import('../js/bodies/props/strings.js'), { Body, V } = await import('../js/bodies/body.js'), { Group } = await import(three);

const rnd = (k, n) => { const v = Math.sin((k + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, bpm = 112, q = 15 / bpm;
const line = (lo, hi, step, len) => Array.from({ length: 160 }, (_, k) => ({ t: 1 + k * step, d: len, m: Math.round(lo + (hi - lo) * (0.5 + 0.4 * Math.sin(k * 0.21)) + 5 * (rnd(k, 1) - 0.5)), v: 0.4 + 0.5 * rnd(k, 2) }));
const chords = (lo) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((b) => [0, 3, 6, 8, 10, 14].flatMap((x) => [[0, 4, 7, 12, 16], [-3, 4, 9, 12, 16], [-7, 0, 5, 9, 12], [-5, 2, 7, 11, 14]][b % 4].map((m) => ({ t: 1 + (b * 16 + x) * q, d: q * 1.6, m: m + lo + 8, v: 0.7 }))));
const NECKS = {
  guitar: [{ open: [40, 45, 50, 55, 59, 64], top: 21 }, 40, 84], bass: [{ open: [28, 33, 38, 43], top: 20, home: 3, loose: 0.12 }, 28, 60], banjo: [{ open: [67, 50, 55, 59, 62], tops: [0, 22, 22, 22, 22], free: true, home: 2, loose: 0 }, 50, 84], mandolin: [{ open: [55, 62, 69, 76], top: 17, fing: [1, 2, 2, 3, 3, 4], home: 2, loose: 0.02 }, 55, 90],
  dobro: [{ open: [43, 47, 50, 55, 59, 62], top: 19, fing: [1], loose: 0.1, stay: 0.12 }, 43, 81], upright: [{ open: [28, 33, 38, 43], top: 24, fing: [1, 2, 4], home: 2, loose: 0.1 }, 28, 62], cello: [{ open: [36, 43, 50, 57], top: 24, bowed: true, home: 3 }, 36, 76], violin: [{ open: [55, 62, 69, 76], top: 24, fing: [1, 2, 2, 3, 3, 4], bowed: true, home: 2 }, 55, 93],
};
let bad = 0; const check = (name, ok, say) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${name}: ${say}`); };
for (const [name, [o, lo, hi]] of Object.entries(NECKS)) for (const [kind, notes] of [['line', line(lo, hi, 2 * q, 1.8 * q)], ['fast', line(lo, hi, q, 0.9 * q)], ['chords', chords(lo)]]) {
  const s = new Score(o), bow = new Bowing(0.6), seen = new Set(), x = (i) => i * 0.0105; let wrong = 0, lost = 0, wide = 0, shift = 0, off = 0, same = 0, hair = 0, turns = 0, prev = null; const t0 = performance.now();
  for (let now = 0.5; now < 20; now += 1 / 60) {
    const perf = { now, bpm, beat: (now - 1) / 60 * bpm, notes: notes.filter((n) => n.t > now - 2 && n.t < now + 1.2) }, E = s.read(perf).known; fretting(s, now); bow.read(s, perf).at(now); picking(s, perf, x);
    for (const e of E) { if (seen.has(e)) continue; seen.add(e); const P = e.notes.map((n) => o.open[n.s] + n.f); wrong += P.filter((p) => !e.pitches.some((m) => (m - p) % 12 === 0)).length; lost += e.pitches.length - P.length; const F = e.notes.filter((n) => n.f).map((n) => n.f); if (F.length && Math.max(...F) - Math.min(...F) > (o.fing?.length ?? 4) - 1) wide++; if (prev) shift += Math.abs(e.p - prev.p); prev = e; }
  }
  const E = [...seen], perfAt = (now) => ({ now, bpm, beat: (now - 1) / 60 * bpm, notes: notes.filter((n) => n.t > now - 2 && n.t < now + 1.2) }), S = new Score(o); let low = 0;
  for (const e of E.filter((e) => e.t > 2 && e.t < 12)) { let best = 1; for (let d = -0.03; d <= 0.03; d += 0.002) { const p = picking(S.read(perfAt(e.t + d)), perfAt(e.t + d), x); if (p.up < best - 1e-9) { best = p.up; low = d; } } off = Math.max(off, Math.abs(low)); }
  E.forEach((e, i) => { const b = e.bow, p = E[i - 1]?.bow; if (Math.min(b.a, b.b) < 0 || Math.max(b.a, b.b) > 1) hair++; if (p && p !== b) { turns++; if (p.dir === b.dir) same++; } });
  check(`${name} ${kind}`, !wrong && !wide && off < 0.01 && !same && !hair && (kind === 'chords' || !lost), `${E.length} events, ${lost} notes left out, ${(shift / E.length).toFixed(2)} stops moved per event, plectrum ${(off * 1000).toFixed(0)} ms off, ${turns} bow strokes, ${((performance.now() - t0) / 1170).toFixed(3)} ms per frame`);
}
// notes no neck has, silence, and a jump in time must not stop anybody
for (const [name, [o]] of Object.entries(NECKS)) { const s = new Score(o), notes = Array.from({ length: 60 }, (_, k) => ({ t: k * 0.2, d: 0.2, m: 12 + (k * 37) % 100, v: 0.6 })); let n = 0; for (const now of [0, 0.5, 1, 1.5, 9, 3, 3.2, 40]) { const perf = { now, bpm, beat: now, notes: notes.filter((x) => x.t > now - 2 && x.t < now + 1.2) }; const h = fretting(s.read(perf), now); n += h.F.every((f) => Number.isFinite(f.s + f.f + f.up)); picking(s, perf, (i) => i); } check(`${name} any note`, n === 8, 'finds a place or stays where it is'); }
// a real fingertip of the figure: nearest to its string at the note's time
{
  const body = new Body({}), held = new Held(new Group(), new Group()), R = new Grip(body, 'R'), geo = frets(0.65, Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 0.0116, 0, (i - 2.5) * 0.0086, 0])); held.place(body.at(-0.1, 0.12, 0.25), [0.86, 0.5, 0.15], [0, 0.1, 1], body.q);
  const P = [0, 1, 2, 3, 4, 5, 3, 1, 4, 5, 2, 3].map((s, k) => ({ t: 1 + k * 0.17, s, f: s < 3 ? 4 : k % 2, v: 0.7 })), tip = new Group(); let late = 0, gap = 0;
  for (const p of P) {
    let best = 1, when = 0; for (let d = -0.05; d <= 0.0501; d += 0.002) { fingerpick(R, held, geo, P, p.t + d, { y: 0.15 }); body.done(); R.F[p.f].q.add(tip); tip.position.set(0, 0, R.size[p.f][1]); body.group.updateMatrixWorld(true); const a = tip.getWorldPosition(V()), y = a.clone().applyMatrix4(held.m.clone().invert()).y, l = a.distanceTo(held.p(geo.line(p.s, y))); if (l < best) { best = l; when = d; } }
    late = Math.max(late, Math.abs(when)); gap = Math.max(gap, best);
  }
  check('plucking fingers', late <= 0.01 && gap < 0.009, `nearest to the string at most ${(late * 1000).toFixed(0)} ms from the note, ${(gap * 1000).toFixed(1)} mm from bone to string (a fingertip is 9 mm thick)`);
}
process.exit(bad ? 1 : 0);
