import { chooseView, drumLanes, fallingKeys } from './roll-views.js';
// The playhead leaves 0.35 seconds on the right, within Show's scheduling horizon.
const pitches = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
const drums = ('Kick Kick Rim Snare Clap Snare Tom Hat Tom Hat Tom Open-hat Tom Tom Crash Tom Ride China Bell Tamb Splash Cowbell Crash Slap Ride ' +
  'Bongo Bongo Conga Conga Conga Timbale Timbale Agogo Agogo Cabasa Maracas Whistle Whistle Güiro Güiro Claves Block Block Cuíca Cuíca Triangle Triangle Shaker').split(' ');

export function noteName(m, drum) {
  return drum ? drums[m - 35] || '#' + m : pitches[m % 12] + (Math.floor(m / 12) - 1);
}

export function noteRoll(player, color, mode, saveMode) {
  const info = player.info;
  const panel = document.createElement('button'), label = document.createElement('span');
  panel.className = 'roll';
  panel.type = 'button';
  panel.hidden = true;
  panel.title = 'Change note display for ' + player.name;
  panel.setAttribute('aria-label', panel.title);
  panel.setAttribute('aria-controls', 'rollPicker');
  panel.onclick = () => chooseView(panel, player, mode, id => { setup(id); saveMode(id); });
  const [lo, hi] = info.range;
  let pen, render;
  function setup(id) {
    mode = panel.dataset.mode = id;
    pen = render = null;
    panel.replaceChildren(label);
    if (id === 'names') return;
    const canvas = document.createElement('canvas');
    panel.append(canvas);
    if (id === 'drums') render = drumLanes(canvas, info);
    else if (id === 'ember' || id === 'ocean') render = fallingKeys(canvas, info, id);
    else {
      canvas.width = 252;
      canvas.height = 56;
      pen = canvas.getContext('2d');
      pen.scale(2, 2);
    }
  }
  setup(mode);
  function draw(notes = [], now, prop, bars) {
    const sounding = [];
    let visible = false;
    pen?.clearRect(0, 0, 126, 28);
    for (const n of notes || []) {
      if (n.t > now + 0.35) break;
      const end = n.t + n.d;
      if (end < now - 1.75) continue;
      visible = true;
      const active = n.t <= now && now < end;
      const m = Math.round(n.m);
      if (active) sounding.push({ m, drum: n.drum || info.sound.drums });
      if (!pen) continue;
      const x = 105 + (n.t - now) * 60;
      const y = 24 * (1 - Math.max(0, Math.min(1, (m - lo) / (hi - lo))));
      pen.fillStyle = active ? '#fff' : color;
      pen.globalAlpha = active ? 1 : end <= now ? 0.64 : 0.4;
      pen.fillRect(x, y, Math.max(2, n.d * 60 - 1), 3);
    }
    if (pen && visible) {
      pen.globalAlpha = 1;
      pen.fillStyle = color;
      pen.fillRect(105, 0, 1, 28);
    }
    const names = sounding.sort((a, b) => a.m - b.m).map(n => noteName(n.m, n.drum));
    const text = [...new Set(names)].join(' ') || '·';
    if (label.textContent !== text) label.textContent = text;
    panel.hidden = !visible && player.id !== 'you' && !panel.matches(':focus') && mode !== 'drums';
    if (!panel.hidden) render?.(notes, now, prop, bars);
  }
  return { panel, draw };
}
