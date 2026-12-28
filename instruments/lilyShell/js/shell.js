// The page around a melody instrument: song menu, transport, sections, practice, tracks, recordings, note lanes and
// a 3D stage. An instrument is one object given to createPlayer(); README.md describes it.
import { loadAlphaTab } from '../../lilyGuitar/web/js/gp.js';
import { Recording } from '../../lilyGuitar/web/js/recording.js';
import { Player, Synth } from '../../lilyGuitar/web/js/synth.js';
import { ACCEPT, readSong, sortEvents } from './song.js';
import { Lanes } from './lanes.js';

const $ = (id) => document.getElementById(id);
export const FAMILY = [['lilypond', 'Piano'], ['lilyGuitar', 'Guitar'], ['lilyDrums', 'Drums'], ['lilyViolin', 'Violin'], ['lilyViola', 'Viola'], ['lilyCello', 'Cello'], ['lilyBass', 'Double bass'], ['lilyHarp', 'Harp'],
  ['lilyFlute', 'Flute'], ['lilyOboe', 'Oboe'], ['lilyClarinet', 'Clarinet'], ['lilySax', 'Saxophone'], ['lilyTrumpet', 'Trumpet'], ['lilyFlugelhorn', 'Flugelhorn'], ['lilyTrombone', 'Trombone'], ['lilyTuba', 'Tuba'], ['lilySteel', 'Steel guitar'], ['lilyEWI', 'EWI'], ['lilyHarmonica', 'Harmonica']];
// colors: [open or neutral, index, middle, ring, pinky, thumb], the finger colors of the guitar player
export const THEMES = {
  ember: { bg: '#060404', floor: '#1c130e', band: 'rgba(255,255,255,.03)', line: 'rgba(255,255,255,.08)', bar: 'rgba(255,255,255,.24)', label: 'rgba(255,244,232,.7)', now: '#ffb8a6', glow: '#ff5a3c', colors: ['#efe8dc', '#ffb23e', '#ff7636', '#ff4763', '#c97bff', '#6fd3c1'] },
  ocean: { bg: '#090d1b', floor: '#121830', band: 'rgba(160,175,255,.05)', line: 'rgba(160,175,255,.11)', bar: 'rgba(170,185,255,.3)', label: 'rgba(205,214,255,.75)', now: '#c9d0ff', glow: '#818cf8', colors: ['#e3e9f6', '#2bd4bd', '#5cc8ff', '#8f9bff', '#d68bff', '#ffd07a'] },
};

/**
 * Synth events for notes played one after another on one channel. notes: { t, d, m, v }; each on/off plus the
 * extra events you add. `bend` is the pitch wheel's range in semitones (see wheel()).
 */
export function voiceOf(notes, { program = 0, bend = 2, volume = 108, reverb = 46, extra = [], subs = 1, legato = 0 } = {}) {
  const start = [[7, volume], [10, 64], [91, reverb], [93, 0], [1, 0], [101, 0], [100, 0], [6, bend], [38, 0]].map(([a, b]) => ({ t: 0, k: 'cc', a, b }));
  const list = [];
  for (const n of notes) {
    const sub = n.sub || 0, vel = Math.max(1, Math.min(127, Math.round((n.v ?? 0.7) * 127)));
    list.push({ t: n.t, end: n.t + n.d, k: 'on', sub, a: n.m, b: vel }, { t: Math.max(n.t + 0.02, n.t + n.d - 0.004 + (n.over ?? legato)), k: 'off', sub, a: n.m });
  }
  return { program, subs, events: [...start, ...list, ...extra] };
}
/** The pitch wheel value for a bend of `semis` when its range is `bend` semitones. */
export const wheel = (semis, bend = 2) => Math.max(0, Math.min(16383, Math.round(8192 + 8192 * semis / bend)));

/** The octave shift (in semitones) that puts most of a part's notes in [lo, hi]; no shift if that is as good. */
export function bestOctave(notes, lo, hi) {
  let best = 0, most = -1;
  for (const o of [0, 12, -12, 24, -24, 36, -36]) { let k = 0; for (const n of notes) if (n.m + o >= lo && n.m + o <= hi) k += n.d + 0.1; k *= 1 - Math.abs(o) / 4000; if (k > most + 1e-6) { most = k; best = o; } }
  return best;
}

const page = (I) => `
<div class="app">
  <main class="main">
    <div class="navigator">
      <div class="seg" id="view" role="group" aria-label="Camera" style="--views:${Object.keys(I.views).length}">${Object.entries(I.views).map(([k, v]) => `<button data-view="${k}">${v.label}</button>`).join('')}</div>
      <select id="sections" aria-label="Jump to section" disabled></select>
      <button class="btn" id="repeatSection" disabled>Loop section</button>
      <output id="tempo"></output>
    </div>
    <div class="stage" id="stage">
      <canvas id="view3d"></canvas><canvas id="fx" aria-label="The ${I.noun}. Drag to look around, scroll to zoom."></canvas><canvas id="lanes" aria-label="Scrolling notes. Click to seek."></canvas>
      <div class="titleCard"><div class="t" id="title">${I.name}</div><div class="c" id="artist"></div></div><div class="badge" id="badge"></div>
      <div class="drop">Drop a score to play it</div><div class="toast" id="toast" role="status"></div>
    </div>
    <div class="transport">
      <button class="btn restart" id="restart" title="Back to the start (Home)" aria-label="Restart"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 5h2.4v14H6zM20 5v14L9.5 12z" fill="currentColor"/></svg></button>
      <button class="btn play" id="play" title="Play / pause (Space)"><svg id="icoPlay" viewBox="0 0 24 24" width="20" height="20"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg><svg id="icoPause" viewBox="0 0 24 24" width="20" height="20" hidden><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z" fill="currentColor"/></svg><span id="playLabel">Play</span></button>
      <input class="scrub" id="scrub" type="range" min="0" max="1000" value="0" aria-label="Position">
      <div class="time"><span id="bar">Bar 1</span><span id="clock">0:00 / 0:00</span></div>
    </div>
  </main>
  <aside class="side">
    <section><h3>Song</h3><select id="song" aria-label="Choose a song"></select>
      <div class="row"><button class="btn soft" id="open">Open a score…</button></div>
      <input type="file" id="file" accept="${ACCEPT}" hidden><p class="hint" id="songHint">Guitar Pro, MIDI, MusicXML or alphaTex.</p></section>
    ${I.panel || ''}
    <section><h3>Tracks</h3><p class="hint" style="margin:0 0 6px">Choose the part the ${I.noun} plays. S solos a track, the switch turns its sound on or off.</p><div id="tracks"></div>
      <label class="field"><span>Octave</span><select id="octave"><option value="auto">Automatic</option><option value="24">2 higher</option><option value="12">1 higher</option><option value="0">As written</option><option value="-12">1 lower</option><option value="-24">2 lower</option></select></label>
      <p class="hint" id="fitHint"></p></section>
    <section><h3>Playback</h3>
      <label class="rng"><span>Speed</span><input type="range" id="speed" min="25" max="150" step="5"><output id="speedOut"></output></label>
      <label class="rng"><span>Look-ahead</span><input type="range" id="look" min="1.5" max="10" step="0.5"><output id="lookOut"></output></label>
      <label class="rng"><span>Volume</span><input type="range" id="vol" min="0" max="100"><output id="volOut"></output></label>
      <label class="sw"><input type="checkbox" id="sound"><i></i><span>Sound</span></label>
      <label class="sw"><input type="checkbox" id="band"><i></i><span>The other parts</span></label>
      <label class="field"><span>Sound of it</span><select id="program"></select></label><p class="hint" id="soundHint"></p></section>
    <section><h3>Practice</h3>
      <label class="sw"><input type="checkbox" id="loop"><i></i><span>Repeat a passage</span></label>
      <div class="bars" id="loopBars"><label>Bar <input type="number" id="loopFrom" min="1" inputmode="numeric" aria-label="First bar to repeat"></label><label>to <input type="number" id="loopTo" min="1" inputmode="numeric" aria-label="Last bar to repeat"></label><button class="btn soft" id="loopHere" title="Start the passage at the bar playing now">From here</button></div>
      <label class="sw"><input type="checkbox" id="ramp"><i></i><span>Speed up each time</span></label><p class="hint">Set a slow speed; each time round adds 5%, up to full speed.</p></section>
    <section><h3>Show</h3>
      <div class="seg twoUp" id="theme" role="group" aria-label="Style"><button data-theme="ember">Ember</button><button data-theme="ocean">Ocean</button></div>
      <div id="switches"></div><div class="legend" id="legend" aria-label="Colors"></div><p class="hint" id="partHint"></p></section>
    <section><h3>Recording</h3>
      <div id="modes" class="seg" role="group" aria-label="Playback source"><button data-mode="midi" aria-pressed="true">MIDI</button><button data-mode="recording" disabled>Recording</button><button data-mode="both" disabled>Both</button></div>
      <div id="recOptions" hidden><div id="recName" class="hint"></div><label class="rng"><span>Recording</span><input type="range" id="recGain" min="0" max="100" value="90"><output id="recOut">90%</output></label><label class="bars">Offset (s) <input id="offset" type="number" value="0" step="0.05"></label><p class="hint">Positive skips ahead in the recording. Track controls affect MIDI only.</p></div>
      <button class="btn soft" id="attach">Choose audio file…</button><input type="file" id="recordingFile" accept="audio/*,.mp3,.opus,.m4a,.wav,.flac" hidden></section>
    <section class="keys"><h3>Keys</h3>
      <p><kbd>Space</kbd> play · <kbd>←</kbd><kbd>→</kbd> bar · <kbd>↑</kbd><kbd>↓</kbd> speed · <kbd>L</kbd> repeat</p>
      <p>${Object.values(I.views).map((v, i) => `<kbd>${i + 1}</kbd> ${v.label.toLowerCase()}`).join(' · ')}</p>
      <p>${[['H', 'hands'], ['F', 'labels'], ...(I.keys || []).map((k) => [k[0].toUpperCase(), k[1]])].map(([k, n]) => `<kbd>${k}</kbd> ${n}`).join(' · ')}</p>
      <div class="family">${FAMILY.filter(([d]) => d !== I.id).map(([d, n]) => `<a class="btn soft" href="../../${d}/web/">${n}</a>`).join('')}</div></section>
  </aside>
</div>`;

export function createPlayer(I) {
  document.title = I.name;
  document.body.innerHTML = page(I);
  const SW = [['hand', 'Hands'], ['labels', 'Note labels'], ['lanesOn', 'Note lanes'], ['bars', 'Bar and beat lines'], ['effects', 'Sparks and glow'], ...(I.switches || [])];
  $('switches').innerHTML = SW.map(([k, n, tip]) => `<label class="sw"${tip ? ` title="${tip}"` : ''}><input type="checkbox" id="${k}"><i></i><span>${n}</span></label>`).join('');
  for (const [v, n] of [...I.sounds, ['score', 'As written']]) $('program').add(new Option(n, v));
  const defaults = { hand: true, labels: true, lanesOn: true, bars: true, effects: true, theme: 'ember', view: Object.keys(I.views)[0], octave: 'auto', sound: true, band: true, program: String(I.sounds[0][0]), speed: 100, look: 4, vol: 80, ramp: false, song: '', ...I.defaults };
  const S = { ...defaults };
  try { Object.assign(S, JSON.parse(localStorage.getItem(I.id) || '{}')); } catch (e) { /* private window */ }
  if (!(S.theme in THEMES)) S.theme = 'ember';
  if (!(S.view in I.views)) S.view = defaults.view;
  if (![...$('program').options].some((o) => o.value === String(S.program))) S.program = defaults.program;
  const save = () => { try { localStorage.setItem(I.id, JSON.stringify(S)); } catch (e) { /* ignore */ } };
  const themeOf = () => ({ ...THEMES[S.theme], ...(I.themes?.[S.theme] || {}) });
  const query = new URLSearchParams(location.search);

  const synth = new Synth(), player = new Player(synth), lanes = new Lanes($('lanes'), (t) => player.seek(t)), recordings = new Map(), levels = new Map();
  const recording = new Recording(player, synth, { modes: document.querySelectorAll('#modes button'), offset: $('offset'), file: $('recordingFile'), attach: $('attach'), options: $('recOptions'), label: $('recName'), level: $('recGain'), output: $('recOut') }, toast);
  player.follow = (force) => recording.sync(force);
  let song = null, part = null, plan = null, solo = null, silent = new Set(), sections = [], loop = { on: false, from: 0, to: 3 }, ready = Promise.resolve();
  const app = { S, synth, player, toast, apply, refresh, save, get song() { return song; }, get part() { return part; }, get plan() { return plan; }, get theme() { return themeOf(); }, setPlaying, $ };
  const stage = app.stage = I.make($('view3d'), app), s3 = stage.stage3d;

  // ---------------------------------------------------------------- the part on the instrument
  /** Work out how the instrument plays the chosen part. Call after changing a setting that matters for it. */
  function refresh() {
    if (!song) return;
    const pos = player.pos, playing = player.playing;
    if (playing) player.pause();
    let { part: up = 0, all = 0, note = '' } = I.fit ? I.fit(part, S, song) : {};
    if (!I.fit) up = S.octave === 'auto' ? bestOctave(part.notes, ...I.range(S)) : +S.octave;
    const moved = part.notes.map((n) => ({ ...n, m: n.m + up + all }));
    plan = I.arrange({ ...part, notes: moved, shift: up + all, lo: part.lo + up + all, hi: part.hi + up + all }, S, song);
    lanes.set(song, plan); stage.setPlan(plan, song);
    // the sound: this part in the instrument's own voice, the others as written
    const base = song.written, own = S.program !== 'score' && plan.voice;
    const channels = base.channels.slice(); let events = base.events;
    if (all) events = events.map((e) => ((e.k === 'on' || e.k === 'off') && !channels[e.c].drums ? { ...e, a: e.a + all } : e));
    if (own) {
      const c = channels.length;
      channels.push({ track: part.track, ch: 0, drums: false, program: own.program, subs: own.subs || 1, notes: moved.length });
      events = sortEvents([...events.filter((e) => channels[e.c].track !== part.track), ...own.events.map((e) => ({ sub: 0, ...e, c }))]);
    } else if (up) events = events.map((e) => ((e.k === 'on' || e.k === 'off') && channels[e.c].track === part.track ? { ...e, a: e.a + up } : e));
    song.audio = { channels, events }; player.events = events;
    ready = synth.setSong(song.audio).then(() => { for (const [t, v] of levels) synth.setLevel(t, v); mutes(); });
    player.seek(pos);
    if (playing) ready.then(() => { player.play(); showPlaying(); });
    const oct = Math.abs(up / 12), auto = up && up % 12 === 0 && S.octave === 'auto' ? `Moved ${oct > 1 ? oct + ' octaves' : 'an octave'} ${up > 0 ? 'up' : 'down'} to fit the ${I.noun}.` : '';
    const played = plan.count ?? plan.notes.length, dim = plan.dimmed ?? plan.notes.filter((n) => n.dim).length;
    $('fitHint').textContent = [note || auto, dim ? `${dim} of ${played} notes cannot be played here and are dimmed.` : ''].filter(Boolean).join(' ');
    $('partHint').textContent = plan.hint || '';
    layout(); showTracks(); mutes();
  }

  // ---------------------------------------------------------------- stage
  let W = 0, HH = 0, laneH = 0, dpr = 1, lastNow = 0;
  function layout() {
    const r = $('stage').getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.max(200, Math.floor(r.width)); HH = Math.max(200, Math.floor(r.height));
    laneH = S.lanesOn && plan ? lanes.want(HH) : 0; $('lanes').hidden = !laneH; $('lanes').style.height = laneH + 'px';
    const h = HH - laneH;
    for (const id of ['view3d', 'fx']) { $(id).style.top = laneH + 'px'; $(id).style.height = h + 'px'; }
    $('fx').width = W * dpr; $('fx').height = h * dpr; s3.resize(W, h, dpr);
  }
  new ResizeObserver(layout).observe($('stage'));
  const fx = $('fx'); let moved = 0;
  fx.onpointerdown = (e) => { moved = 0; try { fx.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } s3.down(e); };
  fx.onpointermove = (e) => { moved += Math.abs(e.movementX) + Math.abs(e.movementY); s3.move(e); };
  fx.onpointerup = (e) => { s3.up(); if (moved < 5 && stage.click) stage.click(e.offsetX, e.offsetY); };
  fx.onpointercancel = () => s3.up(); fx.oncontextmenu = (e) => e.preventDefault();
  fx.addEventListener('wheel', (e) => s3.wheel(e), { passive: false });
  fx.ondblclick = () => s3.view(S.view);

  // ---------------------------------------------------------------- settings
  function apply() {
    const t = themeOf();
    s3.setTheme(t); stage.setTheme?.(t); player.mute = !S.sound; player.setSpeed(S.speed / 100); synth.setVolume(S.vol / 100); recording.mix();
    for (const k of [...SW.map((x) => x[0]), 'sound', 'band', 'ramp']) $(k).checked = !!S[k];
    for (const [id, key] of [['theme', 'theme'], ['view', 'view']]) document.querySelectorAll(`#${id} button`).forEach((b) => { const on = b.dataset[id] === S[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('speed').value = S.speed; $('speedOut').textContent = S.speed + '%'; $('look').value = S.look; $('lookOut').textContent = (+S.look).toFixed(1) + ' s'; $('vol').value = S.vol; $('volOut').textContent = S.vol;
    $('program').value = S.program; $('octave').value = S.octave;
    $('legend').innerHTML = I.legend(S, t).map(([c, n]) => `<span><i style="--c:${typeof c === 'number' ? t.colors[c] : c}"></i>${n}</span>`).join('');
    I.show?.(app); mutes(); soundHint(); showLoop(); save();
  }
  for (const [k, , , again] of [...SW, ['sound'], ['band'], ['ramp']]) $(k).addEventListener('change', (e) => { S[k] = e.target.checked; if (k === 'band') solo = null; apply(); if (k === 'lanesOn') layout(); if (again) refresh(); });
  for (const k of ['speed', 'look', 'vol']) $(k).oninput = (e) => { S[k] = +e.target.value; apply(); };
  $('program').onchange = (e) => { S.program = e.target.value; apply(); refresh(); e.target.blur(); };
  $('octave').onchange = (e) => { S.octave = e.target.value; apply(); refresh(); e.target.blur(); };
  document.querySelectorAll('#theme button').forEach((b) => { b.onclick = () => { S.theme = b.dataset.theme; apply(); }; });
  document.querySelectorAll('#view button').forEach((b) => { b.onclick = () => { S.view = b.dataset.view; s3.view(S.view); apply(); }; });

  // ---------------------------------------------------------------- tracks
  function mutes() {
    if (!song) return;
    const before = synth.muted, now = new Set(song.tracks.filter((t) => (solo !== null ? t.index !== solo : silent.has(t.index) || (!S.band && t.index !== part.track))).map((t) => t.index));
    synth.muted = now; recording.mix();
    for (const t of now) if (!before.has(t)) synth.hush(t);
    document.querySelectorAll('#tracks .trk').forEach((row) => {
      const i = +row.dataset.track;
      row.querySelector('.sw input').checked = !now.has(i); row.querySelector('.solo').setAttribute('aria-pressed', solo === i); row.querySelector('.pick').classList.toggle('on', i === part.track);
      if (before.has(i) !== now.has(i)) synth.setLevel(i, levels.get(i) ?? 1);
    });
  }
  let shown = null;
  function showTracks() {
    if (shown === song) return; shown = song;
    $('tracks').replaceChildren(...song.tracks.map((t) => {
      const row = document.createElement('div'); row.className = 'trk'; row.dataset.track = t.index;
      row.innerHTML = '<button class="pick" type="button"></button><button class="solo" type="button">S</button><label class="sw"><input type="checkbox" checked><i></i></label><input type="range" class="level" min="0" max="100" value="100"><output>100%</output>';
      const [pick, only, sw, level, out] = row.children, mine = song.parts.find((p) => p.track === t.index), box = sw.querySelector('input');
      pick.textContent = t.name; pick.disabled = !mine; if (mine) { pick.title = `Play ${t.name} on the ${I.noun}`; pick.onclick = () => { part = mine; refresh(); }; }
      only.title = 'Solo ' + t.name; only.setAttribute('aria-label', only.title); only.onclick = () => { solo = solo === t.index ? null : t.index; mutes(); };
      box.setAttribute('aria-label', 'Sound of ' + t.name); box.onchange = () => { solo = null; if (box.checked) { silent.delete(t.index); if (!S.band && t.index !== part.track) S.band = true; } else silent.add(t.index); apply(); };
      level.setAttribute('aria-label', t.name + ' volume'); level.oninput = () => { levels.set(t.index, level.value / 100); synth.setLevel(t.index, level.value / 100); recording.mix(); out.textContent = level.value + '%'; };
      return row;
    }));
  }
  /** The part this instrument would most likely play: its own kind of track, else a tune in its range. */
  function choose() {
    const [lo, hi] = I.range(S);
    const score = (p) => {
      const o = bestOctave(p.notes, lo, hi), inside = p.notes.filter((n) => n.m + o >= lo && n.m + o <= hi).length / p.notes.length, tune = p.voices <= (I.voices || 1) ? 1 : p.voices <= (I.voices || 1) + 1 ? 0.6 : 0.25;
      const own = I.programs.includes(p.program) || I.likes?.test(p.name) ? 4 : /vocal|voice|vox|lead|melod|sing|solo/i.test(p.name) ? 1.7 : /bass/i.test(p.name) && lo > 40 ? 0.4 : 1;
      return own * inside * tune * Math.min(1, p.notes.length / 60 + 0.3) * (1 - Math.abs(o) / 200);
    };
    return song.parts.map((p) => [p, score(p)]).sort((a, b) => b[1] - a[1])[0][0];
  }

  // ---------------------------------------------------------------- songs
  async function useBytes(bytes, name) {
    $('songHint').textContent = 'Reading the score…';
    await new Promise((r) => setTimeout(r, 30));
    const parsed = readSong(await loadAlphaTab(), new Uint8Array(bytes), name);
    if (!parsed.parts.length) throw new Error('This file has no pitched notes.');
    setPlaying(false); recording.load();
    parsed.written = parsed.audio; song = app.current = parsed; solo = null; silent = new Set(); levels.clear(); loop = { on: false, from: 0, to: 3 }; lastNow = 0;
    part = choose(); player.setSong(song); refresh(); await ready;
    $('title').textContent = song.title || name; $('artist').textContent = song.artist; $('songHint').textContent = '';
    buildSections(); showLoop(); updateTransport();
  }
  async function openUrl(url) {
    try {
      const r = await fetch(url); if (!r.ok) throw new Error(`Could not load ${url}`);
      await useBytes(await r.arrayBuffer(), decodeURIComponent(url.split('/').pop().replace(/\.[^.]+$/, '')));
      const it = recordings.get(url) || {}, { audio, stems } = it;
      if (url.includes('/sheetMusic/') && it.title) { $('title').textContent = song.title = it.name || it.title; $('artist').textContent = song.artist = it.artist; }      // tidier than what the files say
      if (it.pdf) $('songHint').innerHTML = `<a href="${it.pdf}" target="_blank" rel="noopener">Open the sheet music (PDF)</a>`;
      if (stems?.length) recording.loadStems(stems); else if (audio) recording.load(audio, decodeURIComponent(audio.split('/').pop()));
      S.song = url; save();
    } catch (e) { console.error(e); $('songHint').textContent = ''; toast(e.message); }
  }
  async function openFile(f) {
    try {
      await useBytes(await f.arrayBuffer(), f.name.replace(/\.[^.]+$/, ''));
      $('song').querySelector('[data-local]')?.remove();
      const o = new Option(song.title || f.name, '', true, true); o.dataset.local = 'true'; o.disabled = true; $('song').prepend(o); o.selected = true;
    } catch (e) { console.error(e); $('songHint').textContent = ''; toast(e.message || 'Could not read this file.'); }
  }
  async function loadLibrary() {
    let items = []; try { items = await (await fetch('library.json')).json(); } catch (e) { /* none yet */ }
    for (const g of new Set(items.map((i) => i.group))) { const og = document.createElement('optgroup'); og.label = g; for (const it of items.filter((i) => i.group === g)) { recordings.set(it.url, it); og.append(new Option(it.title, it.url)); } $('song').append(og); }
    const want = query.get('song') || S.song, all = [...$('song').options], first = all.find((o) => o.value === want || decodeURIComponent(o.value).includes(want || '\0')) || all[0];
    if (first) { first.selected = true; await openUrl(first.value); } else $('songHint').textContent = 'Open a score, or drop one on the stage.';
  }
  $('song').onchange = (e) => { if (e.target.value) { $('song').querySelector('[data-local]')?.remove(); openUrl(e.target.value); } e.target.blur(); };
  $('open').onclick = () => $('file').click();
  $('file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); };
  const el = $('stage');
  for (const ev of ['dragenter', 'dragover']) el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.add('dragging'); });
  for (const ev of ['dragleave', 'drop']) el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.remove('dragging'); });
  el.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) openFile(f); });

  // ---------------------------------------------------------------- sections and repeats
  function buildSections() {
    const bars = song.bars; sections = [];
    bars.forEach((b, i) => { if (b.section) sections.push({ i, label: b.section }); });
    if (!sections.length) for (let i = 0; i < bars.length; i += 8) sections.push({ i, label: 'Bars' }); else if (sections[0].i) sections.unshift({ i: 0, label: 'Intro' });
    $('sections').replaceChildren(...sections.map((s, k) => { s.last = (sections[k + 1]?.i ?? bars.length) - 1; return new Option(`${s.label}  ·  ${bars[s.i].n}–${bars[s.last].n}`, k); }));
    $('sections').disabled = $('repeatSection').disabled = !sections.length;
  }
  $('sections').onchange = (e) => { if (loop.on) setLoop(false); player.seek(song.bars[sections[+e.target.value].i].t); e.target.blur(); };
  $('repeatSection').onclick = () => { if (loop.on) { setLoop(false); return; } const s = sections[+$('sections').value]; loop = { from: s.i, to: s.last, on: true, set: true }; showLoop(); player.seek(song.bars[s.i].t); };
  function showLoop() {
    if (!song || !song.bars.length) return;
    const b = song.bars, last = b.length - 1; loop.from = Math.max(0, Math.min(last, loop.from)); loop.to = Math.max(loop.from, Math.min(last, loop.to));
    player.loop = loop.on ? { a: b[loop.from].t, b: loop.to < last ? b[loop.to + 1].t : song.duration } : null;
    $('loop').checked = loop.on; $('loopBars').classList.toggle('off', !loop.on); $('repeatSection').textContent = loop.on ? 'Stop loop' : 'Loop section'; $('loopFrom').value = b[loop.from].n; $('loopTo').value = b[loop.to].n;
  }
  function setLoop(on, here = false) {
    if (!song || !song.bars.length) return;
    if (here) { const len = loop.to - loop.from; loop.from = barIndex(player.pos); loop.to = loop.from + len; }
    loop.on = on; showLoop(); if (on && (player.pos < player.loop.a || player.pos >= player.loop.b)) player.seek(player.loop.a);
  }
  const placeOf = (n, near) => { let best = -1; song.bars.forEach((b, i) => { if (b.n === n && (best < 0 || Math.abs(i - near) < Math.abs(best - near))) best = i; }); return best; };
  $('loop').onchange = (e) => setLoop(e.target.checked, e.target.checked && !loop.set);
  $('loopHere').onclick = () => { loop.set = true; setLoop(true, true); };
  $('loopFrom').onchange = (e) => { const i = placeOf(+e.target.value, loop.from), len = loop.to - loop.from; if (i >= 0) { loop.from = i; if (loop.to < i) loop.to = i + len; loop.set = true; setLoop(true); } else showLoop(); };
  $('loopTo').onchange = (e) => { const i = placeOf(+e.target.value, loop.to); if (i >= 0) { loop.to = i; if (loop.from > i) loop.from = i; loop.set = true; setLoop(true); } else showLoop(); };
  player.onloop = () => { if (S.ramp && S.speed < 100) { S.speed = Math.min(100, S.speed + 5); apply(); toast(`${S.speed}% speed`); } };

  // ---------------------------------------------------------------- transport
  function soundHint() { $('soundHint').textContent = !S.sound ? '' : { loading: 'Loading the instrument sounds…', failed: 'The instrument sounds could not be loaded, so playback is silent.' }[synth.state] || ''; }
  synth.onstate = soundHint;
  const warmUp = () => { if (S.sound && synth.state === 'idle') synth.load(); };
  addEventListener('pointerdown', warmUp, { capture: true }); addEventListener('keydown', warmUp, { capture: true });
  function showPlaying() { $('stage').classList.toggle('playing', player.playing); $('icoPlay').toggleAttribute('hidden', player.playing); $('icoPause').toggleAttribute('hidden', !player.playing); $('playLabel').textContent = player.playing ? 'Pause' : 'Play'; }
  let starting = 0, waiting = false;
  async function setPlaying(on) {
    const turn = ++starting; waiting = false;
    if (on && song) {
      const need = recording.pending && recording.mode !== 'midi' ? recording.pending : recording.mode !== 'recording' && S.sound && ['idle', 'loading'].includes(synth.state) ? synth.load() : null;
      if (need) { waiting = true; $('playLabel').textContent = 'Loading…'; await need; if (turn !== starting) return; waiting = false; }
      player.play();
    } else player.pause();
    showPlaying();
  }
  const playPause = () => setPlaying(!player.playing && !waiting);
  $('play').onclick = playPause; $('restart').onclick = () => player.seek(0); player.onend = () => setPlaying(false);
  let scrubbing = false;
  $('scrub').oninput = (e) => { scrubbing = true; player.seek(e.target.value / 1000 * player.duration); }; $('scrub').onchange = () => { scrubbing = false; };
  function barIndex(t) { const b = song.bars; let i = 0; while (i + 1 < b.length && b[i + 1].t <= t + 1e-6) i++; return i; }
  const mmss = (t) => { t = Math.max(0, Math.round(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  function updateTransport() {
    if (!song) return;
    const t = Math.min(player.pos, player.duration);
    if (!scrubbing) $('scrub').value = player.duration ? t / player.duration * 1000 : 0;
    const s = sections.findLastIndex((q) => song.bars[q.i].t <= t + 1e-5); if (s >= 0 && $('sections').selectedIndex !== s && document.activeElement !== $('sections')) $('sections').selectedIndex = s;
    $('tempo').textContent = Math.round((song.tempos.findLast((m) => m.sec <= t)?.bpm || song.tempo) * player.speed) + ' BPM';
    $('clock').textContent = `${mmss(t)} / ${mmss(player.duration)}`; $('bar').textContent = song.bars.length ? `Bar ${song.bars[barIndex(t)].n}` : '';
  }
  function jumpBar(dir) { if (!song?.bars.length) return; const b = song.bars, t = player.pos, i = barIndex(t + 0.05); player.seek((dir > 0 ? b[Math.min(b.length - 1, i + 1)] : t - b[i].t > 0.4 ? b[i] : b[Math.max(0, i - 1)]).t); }
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input[type=text],input[type=number],select') || (e.target.matches('input[type=range]') && /^(Arrow|Page|Home|End)/.test(e.key)) || e.metaKey || e.ctrlKey || e.altKey) return;
    const flip = (k) => { S[k] = !S[k]; apply(); }, key = e.key.toLowerCase(), extra = (I.keys || []).find((k) => k[0].toLowerCase() === key), tabs = document.querySelectorAll('#view button');
    if (extra) { e.preventDefault(); extra[2](app); return; }
    if (/^[1-9]$/.test(key) && tabs[key - 1]) { tabs[key - 1].click(); return; }
    switch (key) {
      case ' ': e.preventDefault(); if (document.activeElement?.matches('button')) document.activeElement.blur(); playPause(); break;
      case 'arrowright': e.preventDefault(); jumpBar(1); break; case 'arrowleft': e.preventDefault(); jumpBar(-1); break;
      case 'arrowup': e.preventDefault(); S.speed = Math.min(150, S.speed + 5); apply(); break; case 'arrowdown': e.preventDefault(); S.speed = Math.max(25, S.speed - 5); apply(); break;
      case 'home': player.seek(0); break; case 'h': flip('hand'); break; case 'f': flip('labels'); break; case 'l': setLoop(!loop.on, !loop.on && !loop.set); break;
    }
  });
  let toastTimer;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200); }

  // ---------------------------------------------------------------- frames
  let lastFrame = 0;
  function frame() {
    lastFrame = performance.now();
    const now = player.tick(), theme = themeOf(), jumped = now < lastNow - 1e-4 || now - lastNow > 0.5;
    stage.draw(now, { S, theme, playing: player.playing, jumped });
    s3.render();
    const c = fx.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, HH);
    if (plan) stage.overlay?.(c, now, { S, theme, w: W, h: HH - laneH, project: (p) => s3.project(p) });
    if (laneH) lanes.draw(now, { look: +S.look, bars: S.bars, labels: S.labels, effects: S.effects, loop: player.loop, theme });
    const say = plan && stage.badge ? stage.badge(now) : ''; if ($('badge').textContent !== say) $('badge').textContent = say;
    lastNow = now; updateTransport(); requestAnimationFrame(frame);
  }
  // a background tab gets no animation frames: keep the music going from a timer, queued further ahead
  setInterval(() => { if (player.playing && performance.now() - lastFrame > 65) { player.tick(document.hidden ? 1.7 : 0.25); updateTransport(); } }, 50);

  window.__lily = app;                                     // for debugging and tests
  I.setup?.(app); s3.view(S.view, true); apply(); layout();
  loadLibrary(); requestAnimationFrame(frame);
  return app;
}
