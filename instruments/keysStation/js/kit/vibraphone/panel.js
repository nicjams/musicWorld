// The vibraphone's panel: what all mallet instruments show (../mallets/panel.js), and below it the motor, the damper pedal and the amp.
import { build as draw } from '../mallets/panel.js';
import * as data from './data.js';

export const build = (dev) => draw(dev, data, ({ p, st, choice, knob, light, group, top, rect, text }) => {
  const y = top + 66, s = 'start', INK = '#e6e2da', DIM = '#a39e96';
  group(12, top, 404, 140, 'MOTOR AND FANS'); light(62, top + 52, 72, 26, 'motor', 'Motor'); knob(160, y, 'speed', 'Speed', { r: 24, look: 'silver', ticks: [0, 2, 4, 6, 8, 10].map((v) => [v / 10, String(v)]), tl: 13, mark: '#222' }); knob(256, y, 'disc', 'Fans at rest', { ticks: [[0, 'shut'], [1, 'open']], tl: 13 }); knob(344, y, 'line', 'Out of line');
  group(422, top, 640, 140, 'DAMPER');
  // the pedal: held down it works like the real one, a short click leaves it down; the lower part presses it all the way, the upper part half
  let since = 0, stay = false; const press = (v) => dev.ctl('sustain', v);
  p.screen(440, top + 26, 104, 108, () => { const v = Math.max(st().lift ?? 0, dev.wheels.sustain ? 0.02 : 0), drop = 7 * v; return rect(46, 0, 12, 34 + drop, '#8d939b', { r: 2 }) + rect(4, 32 + drop, 96, 50 - drop * 0.6, '#0006', { r: 7 }) + rect(4, 28 + drop, 96, 48 - drop * 0.6, v > 0.02 ? '#d9b06a' : '#a9aeb6', { r: 7, s: '#3b3e44' }) + [0, 1, 2, 3].map((i) => rect(14, 34 + drop + i * 9.5, 76, 3, '#0003', { r: 1.5 })).join('') + text(52, 101, v > 0.98 ? 'Pedal down' : v > 0.02 ? 'Half pedal' : 'Pedal', 8.4, INK, { w: 600 }); },
    { name: 'Damper pedal', touch: (x, py, kind) => { if (kind === 'down') { if (stay) { stay = false; press(0); since = 0; return; } since = performance.now(); press(py > 48 ? 1 : 0.45); } else if (kind === 'up' && since) { if (performance.now() - since < 260) stay = true; else press(0); since = 0; } } });
  p.draw(text(562, top + 40, 'Without the pedal', 8.4, DIM, { at: s, w: 400 }), text(782, top + 40, 'Mallet dampening', 8.4, DIM, { at: s, w: 400 })); choice(560, top + 48, 200, 20, 'damps', { say: ['Every key damps its own bar', 'Bars stay damped, as on the real one'] }); choice(780, top + 48, 96, 20, 'clear', { say: ['Off', 'Neighbors', 'All others'] }); knob(916, y, 'felt', 'Pressure'); knob(972, y, 'noise', 'Noises'); knob(1028, y, 'bow', 'Bow speed');
  group(1068, top, 560, 140, 'PICKUP AND SMALL AMP'); [['pickup', 'Pickup'], ['drive', 'Volume'], ['tone', 'Tone'], ['tremRate', 'Tremolo speed'], ['tremDepth', 'Tremolo depth']].forEach(([k, t], i) => knob(1122 + i * 98, y, k, t, { look: 'chicken' })); p.draw(text(1614, top + 17, 'It feels the bars only: the fans do not reach it.', 8.4, DIM, { at: 'end', w: 400 }));
});
