import { SIGN } from './you.js';
import { INSTRUMENTS } from './instruments.js';
import { noteName, isBlack } from '../instruments/lilypond/web/js/score.js';

const tips = {
  drums: 'Start with A for kick and S for snare. Add D for closed hi-hat or F for open hi-hat.',
  controller: 'Layer several notes on the controller. Release them together for a clean break.',
  cdj: 'Alternate notes to switch decks. Hold two or three together to layer the sounds.',
  push: 'Tap the performance pads one at a time or hold several for a chord.',
  steel: 'Hold a note and add a second pitch to let the steel ring in harmony.',
  trombone: 'Hold one pitch, release it, then move to the next slide position.',
  trumpet: 'Play short single notes, then hold one for a sustained brass tone.',
  flute: 'Try a light single note. Hold it to sustain the air and leave gaps between phrases.',
  reed: 'Play one pitch at a time. Alternate a long held note with two short attacks.',
  sax: 'Hold one note for a sustained reed tone, then use shorter taps for accents.',
  resonators: 'Tap different surfaces and listen to the decay. Leave space between strikes.',
  percussion: 'Alternate A and S on the congas. Add F and G for bongos or H for shaker.',
  keys: 'Try A, D and G together for a chord. The upper row plays the black keys.',
  strings: 'Pluck one note at a time or roll across A, D and G for a broken chord.',
  bowed: 'Hold a note for a long bow. Release and press again for a fresh stroke.',
  winds: 'Play one note at a time. Hold for a steady tone and leave small gaps for breaths.',
  brass: 'Hold a note for a sustained tone. Tap and release for a short accent.',
  voice: 'Each key sings a pitch. Hold a vowel, then release between phrases.',
  mallets: 'Tap for a strike. Alternate two keys for a roll and let the notes ring.',
  electronic: 'Tap the pads for short attacks. Hold a key to stretch the sound.',
  vinyl: 'Tap at different pitches for scratch variations and alternate short and long holds.',
  beatbox: 'In octave 2, A triggers kick, S snare and T hi-hat. Tap to build a beat.',
  acid: 'Try a low repeating pattern. Alternate short taps with held bass notes.',
  theremin: 'The letters select pitches in the air. Hold one at a time to sustain a tone.',
  continuum: 'Press two notes together or move between pitches on the touch surface.',
  harmonica: 'Try single notes and pairs. Leave gaps to give the line a breathing rhythm.',
  harp: 'Tap from left to right to sweep up the strings. Let the notes overlap.',
  bass: 'Play a low note on the beat, release, then try a higher answer.',
  moog: 'Play a bass line one note at a time. Use X for a higher lead register.'
};
export function startOctave(info) {
  const [lo, hi] = info.range;
  const base = info.roles.includes('bass') || info.family === 'drums' ? 36 : 60;
  return Math.max(Math.ceil(lo / 12)*12, Math.min(base, Math.floor((hi - 17)/12)*12));
}
export function instructions(id, pads) {
  const info = INSTRUMENTS[id];
  const tip = pads ? tips[id] : info.sound.drums ? 'Use the pitch keys for drum sounds. In a performance, choose My kit for the drum layout.' :
    tips[id] || tips[info.prop] || (info.voices === 1 && info.family === 'keys' ? tips.moog : tips[info.family]);
  return info.name + ' · ' + tip + (pads ? ' Tap a pad or click your kit. Shift hits harder.' :
    ' Type or tap the letters. Z and X move an octave. Hold Shift for a stronger attack.');
}

const offsets = Array.from({length:35}, (_,i) => [i%5-2,Math.floor(i/5)-3])
  .sort(([x,y],[a,b]) => 2*x*x+y*y-2*a*a-b*b);

export function playerControls(stage, you, held, instrument) {
  const layer = document.querySelector('#playKeys'), canvas = document.querySelector('#stage');
  const help = document.querySelector('#playHelp'), manual = document.querySelector('#keyDock .manual');
  const label = document.querySelector('#directKeys').parentElement;
  const keys = SIGN.map((letter,i) => {
    const button = document.createElement('button');
    button.type = 'button';
    const tether = document.createElement('i');
    const key = document.createElement('kbd'), pitch = document.createElement('small');
    key.textContent = letter.toUpperCase();
    button.append(key,pitch);
    // Reuse the piano's pointer capture, release and keyboard activation handlers.
    const source = document.querySelector('#ivories').children[i];
    you.bindKey(button,i);
    layer.append(tether,button);
    return {button,key,pitch,source,tether};
  });
  let last, octave;
  function update() {
    last = instrument();
    const pads = !!you.drumKeys();
    manual.hidden = pads;
    label.hidden = document.body.classList.contains('working') && !document.body.classList.contains('performer');
    help.textContent = last ? instructions(last,pads || (!you.active() && INSTRUMENTS[last].sound.drums)) : 'Select an instrument to see its controls.';
    octave = null;
  }
  function draw(visible) {
    if (instrument() !== last) update();
    const figure = stage.figures.get('you')?.fig;
    layer.hidden = !visible || !figure || !last;
    if (layer.hidden) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const width = Math.min(40,(w-16)/11);
    const points = keys.map((_,i) => {
      const p = figure.prop.notePoint?.(you.octave+i);
      const q = p && stage.screen(p);
      return q && { x:q[0]*w, y:q[1]*h };
    });
    const fits = p => p && p.x > 10 && p.x < w-10 && p.y > 12 && p.y < h-52;
    // Keep one continuous keyboard when the instrument is cropped or has no fixed pitches.
    const mapped = points.filter(fits).length >= 12;
    const size = Math.max(15, Math.min(24, Math.round(w/68)));
    const placed = [];
    let white = 0;
    keys.forEach(({button,key,pitch,source,tether},i) => {
      const m = you.octave + i, sharp = isBlack(m);
      if (octave !== you.octave) {
        pitch.textContent = noteName(m);
        button.title = key.textContent + ' · ' + pitch.textContent;
        button.classList.toggle('sharp',sharp);
      }
      const sounding = held.has(m);
      button.classList.toggle('lit',sounding);
      button.classList.toggle('target',source.classList.contains('target'));
      const spot = points[i];
      let x = w/2 + (white + (sharp ? 0 : 0.5) - 5.5)*width;
      let y = h - (sharp ? 123 : 79);
      if (!sharp) white++;
      let direct = false;
      if (mapped && fits(spot)) {
        // Fan out nearby keys, keeping a line to their exact string, bar or pad.
        for (const [u,v] of offsets) {
          const dx = u*(size+1), dy = v*(size+1);
          const a = spot.x+dx, b = spot.y+dy;
          if (!fits({x:a,y:b}) || placed.some(p=>Math.abs(p.x-a)<size && Math.abs(p.y-b)<size)) continue;
          x=a; y=b; direct=true;
          placed.push({x,y});
          break;
        }
      }
      button.classList.toggle('mapped',direct);
      button.style.width = direct ? size+'px' : '';
      button.style.transform = 'translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      tether.hidden = !direct || (spot.x===x && spot.y===y);
      if (!tether.hidden) {
        tether.style.width = Math.hypot(spot.x-x,spot.y-y)+'px';
        tether.style.transform = 'translate('+x+'px,'+y+'px) rotate('+Math.atan2(spot.y-y,spot.x-x)+'rad)';
        tether.classList.toggle('lit',sounding);
      }
    });
    octave = you.octave;
  }
  return {draw,update};
}
