// The clock with a pretend sound: every bar is on time, and what comes to an end does end.   node tests/show.mjs
import { Show } from '../js/show.js';
globalThis.Worker = undefined; const ctx = { currentTime: 0, outputLatency: 0 }; let heard = 0, late = 0, ended = 0; const show = new Show({ ctx, play: (id, n, at) => { heard++; if (at < ctx.currentTime) late++; }, tempo() {}, balance() {}, hush() {} }, { bar() {}, note() {}, cue() {}, say() {}, over() { ended++; } });
let n = 0; const band = { done: false, bar() { const b = { n, t0: n * 4, beats: 4, bpm: 120, say: [], cues: [], state: { energy: 0.5 }, notes: [0, 1, 2, 3].map((k) => ({ who: 'a', at: n * 4 + k, t: n * 4 + k, d: 0.5, m: 60, v: 0.5 })) }; if (++n === 6) this.done = true; return b; } };
show.play(band); clearInterval(show.halt); for (let k = 0; k < 600 && !ended; k++) { ctx.currentTime += k === 100 ? 5 : 0.04; if (show.playing) show.think(); show.tick(); } show.halt?.();
const good = heard === 24 && ended === 1 && !show.playing && !show.queue.length && late === 0; console.log(good ? 'ok' : 'FAIL', { heard, late, ended, seconds: ctx.currentTime.toFixed(1) }); process.exit(good ? 0 : 1);
