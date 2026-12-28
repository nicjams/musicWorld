// The front rail of the electric piano, a look under its lid with a technician's adjustments, the pedalboard
// and the amplifier. The rail changes with the version of the piano, so its parts can be shown and hidden.
import { circle, line, Panel, rect, text } from '../../panel.js';
import { MODELS, rig } from './data.js';

const W = 1600, H = 768, SILVER = '#d4d6da', INK = '#e9e9ea', BRASS = '#c9a24e', ON = '#ff4a3a', LID = [12, 146, 1576, 306], PEDALS = [12, 464, 896, 292], AMP = [920, 464, 668, 292];
const ticks = (from, to, n) => Array.from({ length: n }, (_, i) => [i / (n - 1), String(from + (to - from) * i / (n - 1))]), TEN = ticks(1, 10, 10);
const poly = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" ${extra}/>`;

export function build(dev) {
  const p = new Panel(dev, W, H, '#161618'), rail = () => MODELS[dev.p.model].rail, st = () => dev.status || {};
  /** A drawing that changes; it lies under whatever is added after it. */
  const paint = (fn) => { const c = p.add({ kind: 'led' }); c.svg = `<g data-c="${c.i}" pointer-events="none"><g class="m"></g></g>`; c.value = fn; c.show = (el, v) => { (c.g ||= el.querySelector('.m')).innerHTML = v; }; return c; };
  /** Show a control only while test() holds. */
  const only = (test, ...cs) => { for (const c of cs) { const value = c.value || (() => +c.b.get()), show = c.show; c.value = () => (test() ? value() : 'hidden'); c.show = (el, v) => { el.setAttribute('display', v === 'hidden' ? 'none' : 'inline'); if (v !== 'hidden') show(el, v); }; } };
  /** A slider that runs from left to right. */
  const across = (x0, x1, y, on, cap) => { const b = p.bind(on), c = p.add({ kind: 'knob', x: (x0 + x1) / 2, y, b, o: {} }); c.svg = `<g class="ctl slide" data-c="${c.i}" tabindex="0" role="slider">${rect(x0 - 12, y - 12, x1 - x0 + 24, 24, 'transparent')}${rect(x0 - 3, y - 2, x1 - x0 + 6, 4, '#020203')}<g class="m">${rect(-6, y - 11, 12, 22, cap, { s: '#111' })}${rect(-0.7, y - 10, 1.4, 20, '#111', { r: 0 })}</g></g>`; c.show = (el, v) => { const s = b.spec; (c.m ||= el.querySelector('.m')).setAttribute('transform', `translate(${(x0 + (x1 - x0) * (v - s.min) / (s.max - s.min)).toFixed(1)} 0)`); el.setAttribute('aria-label', b.name); }; return c; };

  // ---------------------------------------------------------------- the name rail
  const is = (...r) => () => r.includes(rail()), suit = is('knobs', 'sliders');
  paint(() => {
    const r = rail(), five = r === 'five', o = rect(0, 0, W, 132, five ? '#26272a' : '#0e0e10', { r: 0 }) + (five ? rect(0, 126, W, 2, '#6d7076', { r: 0 }) : r === 'two' ? rect(0, 5, W, 1.4, '#5d6066', { r: 0 }) + rect(0, 125, W, 1.4, '#5d6066', { r: 0 }) : rect(0, 3, W, 5, 'url(#gSilver)', { r: 0 }) + rect(0, 124, W, 5, 'url(#gSilver)', { r: 0 }));
    const t = (x, y, s, size = 9, c = INK, q) => text(x, y, s, size, c, q), name = r === 'knobs' ? 'Fender Rhodes' : 'Rhodes', sub = { stage: ['MARK I', 'STAGE PIANO', 'SEVENTY THREE'], knobs: ['ELECTRIC PIANO', 'SUITCASE', 'SEVENTY THREE'], sliders: ['MARK I', 'SUITCASE PIANO', 'SEVENTY THREE'], two: ['MARK II', 'STAGE PIANO', 'SEVENTY THREE'], five: ['MARK V', 'STAGE PIANO', 'SEVENTY THREE'] }[r];
    let s = o + t(1552, 82, name, 46, r === 'two' || five ? '#f4f4f5' : SILVER, { at: 'end', w: 800, i: !five, ls: -1.5 }) + sub.map((q, i) => t(r === 'knobs' ? 1150 : 1330, 52 + 18 * i, q, 11, i ? '#a9abb1' : INK, { at: 'end', w: i ? 500 : 700, ls: 1.6 })).join('');
    const marks = (x, r0) => TEN.map(([k, n]) => { const a = (-135 + 270 * k) * Math.PI / 180; return t(x + (r0 + 9) * Math.sin(a), 64 - (r0 + 9) * Math.cos(a) + 2.6, n, 7, '#b9bbc0', { w: 500 }); }).join('');
    if (r === 'knobs') s += t(90, 113, 'VOLUME') + t(230, 113, 'TREBLE  ·  BASS') + t(230, 28, 'INNER          OUTER', 6, '#8b8e95') + t(385, 113, 'INTENSITY  ·  SPEED') + t(385, 28, 'INNER          OUTER', 6, '#8b8e95') + t(490, 113, 'VIBRATO') + marks(90, 25);
    else if (r === 'sliders') s += t(90, 113, 'VOLUME') + marks(90, 25) + t(262, 30, 'EQUALIZER', 9) + t(168, 57, 'BASS', 8, INK, { at: 'end' }) + t(168, 91, 'TREBLE', 8, INK, { at: 'end' }) + [0, 1, 2, 3, 4].map((i) => rect(181.5 + 42.5 * i, 70, 1, 4, '#9a9da4', { r: 0 })).join('') + t(434, 113, 'VIBRATO') + t(520, 113, 'SPEED') + t(620, 113, 'INTENSITY') + marks(520, 21) + marks(620, 21);
    else s += t(90, 113, 'VOLUME') + t(200, 113, 'BASS BOOST') + marks(90, 25) + marks(200, 25);
    return s;
  });
  const K = (x, r, on, o) => p.knob(x, 64, r, on, { look: 'silver', ...o });
  K(90, 24, 'vol'); only(() => !suit(), K(200, 24, 'boost'));
  only(is('knobs'), K(230, 27, 'bass', { look: 'dark' }), K(230, 15, 'treble'), K(385, 27, 'vib.speed', { look: 'dark' }), K(385, 15, 'vib.depth'));
  only(is('sliders'), across(182, 352, 54, 'bass', '#d9dadd'), across(182, 352, 88, 'treble', '#d9dadd'), K(520, 20, 'vib.speed'), K(620, 20, 'vib.depth'));
  const lamp = (x, test) => { const c = p.button(x, 64, 24, 24, 'vib.on', { round: true, color: '#ff3b2e', name: 'Vibrato on', lit: () => (dev.p.vib.on ? 0.45 + 0.55 * (st().pan?.[0] ?? 1) / 1.4 : 0) }); only(test, c); }; lamp(490, is('knobs')); lamp(434, is('sliders'));

  // ---------------------------------------------------------------- under the lid: the harp
  const [LX, LY, LW, LH] = LID, n = rig.hi - rig.lo + 1, barX = (k) => 52 + 11.35 * (k - rig.lo), barTop = 246, tineEnd = 262, bar = (k) => 304 - 18 * ((k - rig.lo) / 72), root = (k) => 398 - 34 * ((k - rig.lo) / 72);
  p.draw(rect(LX, LY, LW, LH, '#222225', { r: 6 }), rect(28, 208, 858, 234, '#a8763f', { r: 3 }), rect(34, 214, 846, 222, '#1b1a19', { r: 2 }), rect(34, barTop - 14, 846, 26, '#9da1a8', { r: 1 }), poly([[34, 384], [880, 350], [880, 382], [34, 420]], '#b58550'));
  p.draw(text(44, 168, 'PIANO', 8, '#9b9da3', { at: 'start', ls: 1.2 }), text(1290, 168, 'ADJUSTMENTS', 8, '#9b9da3', { at: 'start', ls: 1.2 }));
  for (let k = rig.lo; k <= rig.hi; k++) { const x = barX(k), t = bar(k), r = root(k); p.draw(rect(x - 3.6, barTop - 11, 7.2, 20, '#7a3a22', { r: 1 }), rect(x - 1.6, barTop + 9, 3.2, 5, '#dfe1e5', { r: 0 }), line([[x, tineEnd], [x, r]], '#8d9096', 1), rect(x - 3.5, t - 4, 7, r - t + 22, BRASS, { r: 1.4, s: '#6e5320', sw: 0.6 }), circle(x, r - 4, 1.7, '#5e4a20'), circle(x, r + 12, 1.7, '#5e4a20')); }
  MODELS.forEach((m, i) => p.button(150 + 152 * i, 172, 136, 22, null, { face: `${m.name}  ·  ${m.year}`, fs: 8, look: 'dark', color: '#8b6a2a', press: () => { dev.set('model', i); dev.set('amp.sel', m.suit ? 2 : dev.p.amp.sel === 2 ? 1 : dev.p.amp.sel); }, lit: () => (dev.p.model === i ? 1 : 0), name: `${m.name}, ${m.year}` }));
  const plucked = new Map(), let_go = (id) => { if (plucked.has(id)) { dev.off(plucked.get(id)); plucked.delete(id); } };
  p.pad(34, 214, 846, 222, () => { const t = st().tines || []; let s = ''; for (let i = 0; i < t.length; i += 2) { const k = t[i], a = t[i + 1]; if (k < rig.lo || k > rig.hi) continue; const x = barX(k) - 34, y = tineEnd - 214, w = (1 + 5 * a).toFixed(1), o = Math.min(1, 0.25 + a).toFixed(2); s += `<path d="M${(x - w).toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${(root(k) - 214).toFixed(1)}L${(x + +w).toFixed(1)} ${y.toFixed(1)}Z" fill="#fff3cf" opacity="${o}"/>${rect(x - 3.6, 21, 7.2, 20, '#ff9b52', { r: 1, o })}`; } return s; },
    (id, x, y, kind) => { if (kind === 'up') let_go(id); else if (kind === 'down' || (kind === 'move' && plucked.has(id))) { const k = Math.max(rig.lo, Math.min(rig.hi, Math.round((x + 34 - 52) / 11.35) + rig.lo)); if (plucked.get(id) === k) return; let_go(id); plucked.set(id, k); dev.on(k, Math.max(0.12, Math.min(1, 0.15 + y / 222))); } });

  // ---------------------------------------------------------------- one tine from the side
  const SX = 900, MM = 24, TX = 258, TY = 84; p.draw(rect(SX, 208, 372, 234, '#0d0e11', { r: 3 }), text(SX + 6, 200, 'HAMMER, TINE AND PICKUP   drag the pickup', 7, '#9b9da3', { at: 'start', w: 600 }));
  const wave = (A) => { const v = dev.p.voice, w = 0.8 + 0.8 * v.gap, g = (t) => (1 + ((A * Math.sin(t) + v.timbre) / w) ** 2) ** -1.5, f = []; for (let i = 0; i <= 60; i++) { const t = i / 60 * 12.566; f.push((g(t) - g(t + 0.05)) / 0.05); } return f; };
  p.screen(SX, 208, 372, 234, () => {
    const v = dev.p.voice, t = st().tines || [], sw = 26 * t.reduce((m, a, i) => (i & 1 ? Math.max(m, a) : m), 0), px = TX + 6 + MM * v.gap, py = TY + MM * v.timbre, hard = ['#d8c9a8', '#8a8d95', '#4b4d54', '#2b2c31', '#b48a55'][Math.min(4, Math.floor(v.tips / 2.01))]; let s = '';
    for (const q of [1, 2, 3, 4]) s += `<path d="M${(px + 4).toFixed(1)} ${(py - 5 * q).toFixed(1)}q${(-9 * q).toFixed(1)} ${5 * q} 0 ${10 * q}" fill="none" stroke="#3c6ea8" stroke-width=".7" opacity="${(0.9 - 0.18 * q).toFixed(2)}"/>`;   // the field in front of the pole
    s += rect(20, 40, 178, 9, BRASS, { r: 2 }) + rect(20, 40, 24, 54, '#8c8f96', { r: 2 }) + circle(32, 52, 4, '#55585f') + `<path d="M44 ${TY}Q150 ${TY} ${TX} ${(TY - sw).toFixed(1)}M44 ${TY}Q150 ${TY} ${TX} ${(TY + sw).toFixed(1)}" stroke="#cfd2d8" stroke-width="1" fill="none" opacity=".5"/>` + rect(44, TY - 1.6, TX - 44, 3.2, '#eceef1', { r: 1 }) + rect(206, TY - 4, 12, 8, '#a5a8ae', { r: 1 });
    s += rect(70, 108, 13, 12 + v.tips * 0.4, hard, { r: 1.5, s: '#0008' }) + rect(66, 120, 21, 20, '#c39a61', { r: 2 }) + rect(140, 98, 30, 5 + 0.7 * v.damper, '#b9b2a2', { r: 1.5 }) + line([[155, 108], [130, 126], [96, 132]], '#8d9096', 1.6);
    s += poly([[px, py], [px + 16, py - 9], [px + 16, py + 9]], '#c5c8ce') + rect(px + 16, py - 17, 26, 34, '#7a3a22', { r: 2 }) + rect(px + 42, py - 8, 14, 16, '#c5c8ce', { r: 1 }) + line([[px, py], [px, 30]], '#5b6b80', 0.6) + line([[TX, TY], [TX, 30]], '#5b6b80', 0.6) + text((px + TX) / 2, 26, `${v.gap.toFixed(2)} mm`, 7, '#9fc4ee') + line([[TX - 14, py], [px, py]], '#5b6b80', 0.6) + text(TX - 18, py + 10, `${v.timbre.toFixed(2)} mm`, 7, '#9fc4ee', { at: 'end' });
    s += rect(0, 158, 372, 76, '#08090b', { r: 0 }); [['SOFT', 0.5, '#7fc4a0'], ['FIRM', 1.7, '#e6c15a'], ['HARD', 3.4, '#ff7a4a']].forEach(([w, A, c], i) => { const f = wave(A), m = Math.max(...f.map(Math.abs), 1e-3), x = 10 + 122 * i; s += line([[x, 194], [x + 108, 194]], '#2c2f36', 0.6) + line(f.map((y, j) => [x + 108 * j / 60, 194 - 25 * y / m]), c, 1.3) + text(x, 229, w, 6.6, c, { at: 'start' }); }); return s;
  }, { touch: (x, y, k) => { if (k === 'up' || y > 156) return; dev.set('voice.gap', (x - TX - 6) / MM); dev.set('voice.timbre', (y - TY) / MM); } });

  // ---------------------------------------------------------------- what a technician turns
  [['voice.gap', 'PICKUP DISTANCE'], ['voice.timbre', 'TIMBRE SCREW'], ['voice.bar', 'TONE BAR'], ['voice.tips', 'HAMMER TIPS'], ['voice.damper', 'DAMPER FELT'], ['voice.wear', 'UNEVENNESS'], ['voice.spread', 'TUNING SPREAD'], ['tune', 'TUNING'], ['voice.noise', 'ACTION NOISE']].forEach(([k, label], i) => p.knob(1336 + 100 * (i % 3), 214 + 74 * Math.floor(i / 3), 18, k, { look: 'silver', ticks: 11, label, ly: 33, size: 6.8, ink: '#c9cbd0' }));
  p.draw(text(1290, 428, 'KEY TOUCH', 6.8, '#c9cbd0', { at: 'start' })); ['LIGHT', 'MEDIUM', 'HEAVY'].forEach((t, i) => p.button(1384 + 66 * i, 426, 58, 17, null, { face: t, fs: 6.8, color: '#8b6a2a', press: () => dev.set('touch', i), lit: () => dev.p.touch === i, name: `Touch ${t.toLowerCase()}` }));

  // ---------------------------------------------------------------- the pedalboard
  p.draw(rect(...PEDALS, '#1d1e21', { r: 6 }), ...Array.from({ length: 5 }, (_, i) => rect(20, 480 + 57 * i, 880, 32, '#141517', { r: 2 })));
  const box = (i, name, color, ink, key, knobs) => {
    const x = 22 + 147 * i, y = 478, w = 136, h = 264; p.draw(rect(x + 3, y + 5, w, h, 'rgba(0,0,0,.45)', { r: 9 }), rect(x, y, w, h, color, { r: 9, s: '#0007' }), rect(x + 3, y + 3, w - 6, 2, 'rgba(255,255,255,.3)', { r: 1 }), text(x + w / 2, y + 172, name, 17, ink, { w: 800, i: true }));
    knobs.forEach(([k, label], j) => { const two = knobs.length === 2, X = two ? x + 38 + 60 * j : x + [34, 102, 68][j], Y = two || j < 2 ? y + 44 : y + 98; p.knob(X, Y, 18, k, { look: 'dark', ticks: 11, label, ly: 33, size: 7, ink }); }); p.led(x + w / 2, y + 192, () => dev.p[key].on, ON, 3.4);
    p.button(x + w / 2, y + 228, 34, 34, null, { round: true, look: 'pale', color: 'transparent', press: () => dev.set(key + '.on', !dev.p[key].on), lit: () => dev.p[key].on, name: name + ' on' }); return [x, y];
  };
  box(0, 'Squash', '#8e2430', '#f8e9e4', 'comp', [['comp.sustain', 'SUSTAIN'], ['comp.level', 'LEVEL']]);
  { const x = 169, y = 478; p.draw(rect(x + 3, y + 5, 136, 264, 'rgba(0,0,0,.45)', { r: 9 }), rect(x, y, 136, 264, '#101113', { r: 9, s: '#3a3c42' }), text(x + 68, y + 254, 'Talker', 15, '#e8e8ea', { w: 800, i: true }));
    p.screen(x + 14, y + 12, 74, 222, () => { const o = dev.p.wah, k = o.on && st().wah !== undefined ? st().wah : o.pos / 10, d = 14 * k; let s = rect(0, 0, 74, 222, '#2a2b2f', { r: 6 }) + rect(3, 4 + d, 68, 214 - d, '#17181b', { r: 6 }); for (let i = 0; i < 15; i++) s += rect(9, 12 + d + i * (13.6 - d * 0.055), 56, 6.4, '#303238', { r: 1.5 }); return s + rect(0, 218 - 214 * k, 3, 214 * k, o.auto ? '#7fc4a0' : '#e6c15a', { r: 1 }); }, { touch: (x, y, k) => { if (k !== 'up') { dev.set('wah.auto', false); dev.set('wah.pos', 10 * (1 - y / 222)); } } });
    p.led(x + 112, y + 26, () => dev.p.wah.on, ON, 3.4); p.button(x + 112, y + 56, 28, 28, null, { round: true, look: 'pale', color: 'transparent', press: () => dev.set('wah.on', !dev.p.wah.on), lit: () => dev.p.wah.on, name: 'Talker on' }); p.button(x + 112, y + 112, 30, 16, 'wah.auto', { label: 'FOLLOW', size: 6.4, color: '#7fc4a0' }); p.knob(x + 112, y + 172, 15, 'wah.sens', { ticks: 11, label: 'SENS', ly: 29, size: 6.6 }); }
  box(2, 'Ember', '#d8a227', '#241a05', 'drive', [['drive.gain', 'DRIVE'], ['drive.level', 'LEVEL'], ['drive.tone', 'TONE']]);
  { const [x, y] = box(3, 'Orbit', '#d9682a', '#231004', 'phaser', [['phaser.speed', 'SPEED']]); p.button(x + 102, y + 44, 26, 26, 'phaser.color', { label: 'COLOR', ly: 33, size: 7, ink: '#231004', color: '#ffe08a' }); }
  box(4, 'Tide', '#2f6f9f', '#eaf4fb', 'chorus', [['chorus.rate', 'RATE'], ['chorus.depth', 'DEPTH']]);
  box(5, 'Lagoon', '#d9d2bd', '#26241c', 'echo', [['echo.time', 'TIME'], ['echo.mix', 'MIX'], ['echo.feed', 'REPEATS']]);

  // ---------------------------------------------------------------- the amplifier
  const [AX, AY, AW, AH] = AMP; p.draw(rect(AX, AY, AW, AH, '#0f0f11', { r: 8, s: '#2b2c30' }), rect(AX + 14, AY + 12, AW - 28, 104, 'url(#gSilver)', { r: 2 }), rect(AX + 14, AY + 126, AW - 28, 152, 'url(#gSilver)', { r: 3 }), rect(AX + 20, AY + 132, AW - 40, 140, '#8f959c', { r: 2 }));
  for (let i = 0; i < 78; i++) p.draw(rect(AX + 21 + i * 8.05, AY + 132, 2.6, 140, i % 2 ? '#7a828c' : '#aeb4bb', { r: 0 })); for (const x of [AX + 190, AX + 478]) p.draw(circle(x, AY + 202, 62, 'rgba(20,24,30,.22)'), circle(x, AY + 202, 20, 'rgba(20,24,30,.2)'));
  const BLUE = '#1d4f86'; p.draw(text(AX + 640, AY + 28, 'TWIN AMPLIFIER WITH REVERB', 7.6, BLUE, { at: 'end', ls: 0.6 })); [['amp.vol', 'VOLUME'], ['amp.treble', 'TREBLE'], ['amp.mid', 'MIDDLE'], ['amp.bass', 'BASS'], ['amp.reverb', 'REVERB'], ['amp.speed', 'SPEED'], ['amp.trem', 'INTENSITY']].forEach(([k, label], i) => p.knob(AX + 122 + 74 * i, AY + 66, 18, k, { look: 'dark', ticks: TEN, tl: 9, ts: 5.6, label, ly: 41, size: 7.4, ink: BLUE }));
  p.button(AX + 56, AY + 62, 14, 28, 'amp.bright', { label: 'BRIGHT', ly: 45, size: 7.4, ink: BLUE, look: 'pale', color: '#4f8fd0' }); p.led(AX + 636, AY + 66, () => (dev.p.amp.sel === 1 ? 0.35 + 0.65 * (st().trem ?? 1) : 0), '#ff3d2e', 6);
  p.draw(rect(AX + 134, AY + 222, 400, 42, '#0f0f11', { r: 6 }), text(AX + 334, AY + 233, 'HEARD THROUGH', 6.6, '#b9bbc0', { ls: 1 })); ['DIRECT BOX', 'TWIN AMPLIFIER', 'SUITCASE CABINET'].forEach((t, i) => p.button(AX + 204 + 130 * i, AY + 248, 122, 20, null, { face: t, fs: 8, color: '#b23a2c', press: () => dev.set('amp.sel', i), lit: () => dev.p.amp.sel === i, name: 'Heard through the ' + t.toLowerCase() }));

  p.home = [0, 0, W, H]; p.views = [['Name rail', [0, 0, 800, 140]], ['Under the lid', LID], ['Pedalboard', PEDALS], ['Amplifier', AMP]]; return p;
}
