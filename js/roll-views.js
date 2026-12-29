import { Stage as Piano } from '../instruments/lilypond/web/js/stage.js';
import { Lanes } from '../instruments/lilyDrums/web/js/lanes.js';
import { rolled } from './bodies/props/hands.js';

export function fallingKeys(canvas, info, theme) {
  canvas.width = 480;
  canvas.height = 224;
  const piano = new Piano(canvas, { compact: true });
  const [lo, hi] = info.range;
  piano.score = { range: { lo, hi }, notes: [], maxDur: 0 };
  piano.setOpts({ theme });
  return (notes, now) => {
    const score = piano.score;
    score.notes = notes.map(n => ({ ...n, m: Math.round(n.m), h: n.m < 60 ? 'L' : 'R' }));
    score.maxDur = Math.max(0, ...notes.map(n => n.d));
    piano.draw(now);
  };
}

const theme = {
  bg: '#101420', band: '#192132', label: '#f0f4fb', line: '#ffffff21', bar: '#ffffff60', now: '#fff',
  limbs: { R: '#ffbb66', L: '#65d9ff', RF: '#ff7893', LF: '#89e8ac' }
};

export function drumLanes(canvas, info) {
  const lanes = new Lanes(canvas, () => {});
  const kit = info.prop === 'drums';
  const rate = kit ? 16 : 15;
  return (notes, now, prop, bars) => {
    if (!prop?.plays) return;
    const hands = new Map(prop.hits.map(h => [h.key, h.h]));
    const hits = rolled(notes, rate).filter(n => n.t >= now - 1.6 && n.t <= now + 1)
      .map(n => ({ t: n.t, v: n.v, note: n.m, piece: prop.plays.get(n.m), limb: hands.get(n.t.toFixed(4) + '|' + n.m) }));
    // Hold the core rows steady between hits, including while the visitor is learning the kit.
    const core = kit ? [49, 42, 51, 38, 36] : [60, 61, 63, 64];
    const rows = core.filter(m => prop.plays.get(m)).map(note => ({ note, piece: prop.plays.get(note) }));
    const last = bars.at(-1);
    lanes.setPart({
      bars: bars.map(b => ({ t: b.t, n: Math.floor(b.at / b.beats) + 1 })),
      tempos: bars.map(b => ({ sec: b.t, bpm: b.bpm })),
      duration: last ? last.t + last.sec * last.beats : now
    }, { hits: [...rows, ...hits] });
    lanes.hits = hits;
    const height = Math.min(200, 32 + Math.max(4, lanes.rows.length) * 19);
    canvas.style.height = height + 'px';
    lanes.draw(now, { theme, look: 1.8, playhead: 0.62, bars: true, letters: true });
  };
}

export function chooseView(panel, player, mode, select) {
  const picker = document.querySelector('#rollPicker');
  const modes = { roll: 'Piano roll', ember: 'Falling keys · Ember', ocean: 'Falling keys · Ocean', names: 'Note names' };
  if (player.info.sound.drums) modes.drums = 'LilyDrums · Drum lanes';
  const title = document.createElement('strong');
  title.textContent = player.name;
  picker.replaceChildren(title);
  for (const [id, text] of Object.entries(modes)) {
    const button = document.createElement('button');
    button.textContent = text;
    button.setAttribute('aria-pressed', mode === id);
    button.onclick = () => { picker.hidePopover(); select(id); panel.focus({ preventScroll: true }); };
    picker.append(button);
  }
  picker.showPopover();
  const rect = panel.getBoundingClientRect();
  picker.style.left = Math.max(6, Math.min(innerWidth - picker.offsetWidth - 6, rect.left)) + 'px';
  picker.style.top = Math.max(6, Math.min(innerHeight - picker.offsetHeight - 6, rect.bottom + 5)) + 'px';
  picker.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
}
