import { drumInput } from './drum-input.js';
import { noteRoll } from './note-roll.js';
import { playerControls, startOctave } from './player-controls.js';
import {WILD} from '../venues/js/venues/index.js';
import {isPlace} from './mind/places.js';
import {natureMixer} from './sound/nature.js';
import {menu} from './sessions/home.js';
import {workspace} from './sessions/workspace.js';
import {gallery} from './gallery.js';
import {guide} from './guide.js';
const landing=!location.hash&&!new URLSearchParams(location.search).has('song')&&!new URLSearchParams(location.search).has('v');
import {Concert} from './mind/concert.js';
import {SETS} from '../data/setlists.js';
import {SONGS} from '../data/originals.js';
import {lineup,chart,songBand} from './mind/songbook.js';
// Music World: the page. Venues runs underneath as it is; its house band is replaced by ours, its clock follows our
// music, and its controls live in the Room tab.
import studios from '../venues/js/venues/studios.js';
import { INSTRUMENTS } from './instruments.js';
import { Band } from './mind/band.js';
import { PROTOCOLS, SIGNS } from './mind/protocols.js';
import { keyOf, MODE_NAMES, NAMES } from './mind/theory.js';
import { STYLES } from './mind/styles.js';
import { ACCEPT, deal, jamOn, readScore, Reading, wants } from './mind/score.js';
import { Sound } from './sound/sound.js';
import { Show } from './show.js';
import { Stage } from './stage.js';
import { You } from './you.js';
import { Camera } from './camera.js';
import { PLAYERS } from '../data/players.js';
import { BANDS } from '../data/bands.js';
import { HOUSE } from '../data/house.js';

const $ = (s) => document.querySelector(s), esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; }, pick = (l) => l[Math.floor(Math.random() * l.length)];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('musicWorld.public.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('musicWorld.public.' + k, JSON.stringify(v)); } catch { /* a private window */ } } }, ALL = { ...PLAYERS, ...HOUSE };
const S = { tab: 'band', band: BANDS[0].id, cast: null, mode: 'concert', protocol: 'peak', options: {}, style: 'jam', key: 9, scale: 'mixolydian', tempo: 0, on: true, after: true, speed: 1, art: '', lights: 'auto', names: true, noteRolls: true, rollModes: {}, directKeys: true, talk: true, typing: true, mine: 'rhodes', ...store.get('settings', {}) }, save = () => store.set('settings', { ...S, sit: undefined });
let sitting = false, studio = null, kitView = false;
const home=$('#home');
document.addEventListener('keydown',e=>{
  if($('#gallery').open||!home.hidden||(studio&&!e.key.startsWith('Arrow')))e.stopPropagation();
},true);
function homeScreen(active){
  home.hidden=!active;
  document.body.classList.toggle('landing',active);
  $('#hall').inert=active;
  $('#hall').toggleAttribute('data-covered',active&&!$('#doors').hidden);
  if(active)history.replaceState(null,'',location.pathname+location.search);
}
homeScreen(landing);

// ---------------------------------------------------------------- the room: Venues, with its own page's elements in ours
const doc = new DOMParser().parseFromString(await (await fetch('venues/index.html')).text(), 'text/html'); { const hall = $('#hall'), v = $('#venue'); for (const n of [...doc.querySelector('main').children].reverse()) hall.prepend(document.adoptNode(n)); const aside = doc.querySelector('aside'); for (const n of [...aside.children]) v.append(document.adoptNode(n)); const head = v.querySelector('header'); if (head) { const s = document.createElement('section'); s.append(...head.childNodes); head.replaceWith(s); } }
await import('../venues/js/main.js'); const H = window.__venues, venues = window.venues; for (const i of document.querySelectorAll('#venue img')) { const s = i.getAttribute('src'); if (s?.startsWith('vendor/')) i.src = 'venues/' + s; } const houseButton = $('#play'); houseButton.hidden = true; if (document.body.classList.contains('folded')) $('#fold').click(); { const r = $('#style')?.closest('.r'); if (r) r.hidden = true; const n = $('#notes')?.closest('.tick'); if (n) n.hidden = true; }

// ---------------------------------------------------------------- sound, time, figures
const sound = new Sound(), app = { get garden(){return S.garden!==false;}, relight:()=>H.relight?.(), gardenUnavailable:()=>{
  const toggle=$('#gardenFinish');
  if(toggle){toggle.checked=false;toggle.disabled=true;toggle.title='Using original materials for this visit';}
}, get world() { return H.world; }, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, onfigure: (id, bad) => { if (id === 'you' && kitView && !bad) camera.go('kit'); const c = document.querySelector(`.who[data-id="${id}"]`); if (c && bad) c.querySelector('small').innerHTML = '<span class="bad">This instrument could not be put in their hands yet; it still sounds.</span>'; } };
const show = (app.show = new Show(sound, { bar: onBar, note: onNote, cue: (c) => { stage.cue(c); if (c.kind === 'hey') bubble(c.from, 'Hey!'); }, say, over })), stage = (app.stage = new Stage(app)); let art = null, director = null, state = null; const camera = new Camera({ stage, venues: H });
const partGuide=guide(show);
const narrow=matchMedia('(max-width:760px), (max-height:560px)');
function dockGuide(){
  if(narrow.matches)$('#side').prepend($('#guide'));
  else $('#hall').insertBefore($('#guide'),$('#now'));
}
narrow.addEventListener('change',dockGuide);
dockGuide();
const nature=natureMixer($('#natureMix'),sound,store);
const R = H.sound; R.sched = () => {}; R.beat = () => show.beat(); R.energy = () => show.energy(); R.setStyle = () => {}; Object.defineProperty(R, 'bpm', { get: () => show.bar()?.bpm || 96, configurable: true });
async function audio() { if (!R.on) { houseButton.click(); for (let i = 0; i < 60 && !(R.c && R.on); i++) await new Promise((r) => setTimeout(r, 20)); } await sound.start(R.c, R.bus); }

// ---------------------------------------------------------------- who plays
const person = (id, instrument) => { const p = ALL[id], i = instrument && INSTRUMENTS[instrument] ? instrument : p.plays[0]; return { ...p, id, instrument: i, info: INSTRUMENTS[i], tone: { ...(p.tone || {}), gm: i === p.plays[0] ? p.tone?.gm : undefined }, short: p.name.split(' ').pop() }; };
let cast = []; const bandOf = (id) => BANDS.find((b) => b.id === id);
function call(list, { keep = false } = {}) { cast = list.map(([id, i]) => person(id, i)); S.cast = cast.map((p) => [p.id, p.instrument]); if (!keep) {
    S.band = null;
    if(S.mode==='concert')S.mode='jam';
  }
  save(); drawCast(); drawSet(); seat(); if (show.playing) restart(); }
const extra = () => { const l = []; if (S.mode === 'jam' && S.protocol === 'conduct') l.push({ id: 'conductor', name: 'Conductor', instrument: 'conductor', info: INSTRUMENTS.conductor, look: { style: 'wild', hair: '#cfcac2', shirt: '#101116', pants: '#101116', jacket: '#101116' }, tone: {} }); if (sitting) l.push({ id: 'you', name: 'You', instrument: S.mine, info: INSTRUMENTS[S.mine], look: { style: 'short', hair: '#3a2a1e', shirt: '#2f6fde' }, tone: {}, plays: [S.mine] }); return l; };
function seat() { stage.arrange([...cast, ...extra()]); for (const [i, p] of stage.list.entries()) { const s = stage.world?.k.spots; if (!s || !stage.room) continue; const at = stage.places(stage.list.filter((q) => q.instrument !== 'conductor')).get(p.id); if (!at) continue; const n = 'world-' + p.id, had = s.find((x) => x.name === n), o = { name: n, role: n, at: [at.x, at.y, at.z], face: at.face, scale: stage.room.scale }; if (had) Object.assign(had, o); else s.push(o); void i; } voices(); tags(); drums.update(); controls.update();
  if (kitView) watch(drumMode() ? 'kit' : sitting ? 'eyes' : S.view);
}
async function voices() { if (!R.c) return; await sound.start(R.c, R.bus); const list = stage.list.filter((p) => p.instrument !== 'conductor'), at = stage.room ? stage.places(list) : new Map(); for (const id of [...sound.voices.keys()]) { const p = list.find((x) => x.id === id); if (!p || p.instrument !== sound.voices.get(id).who.instrument) sound.leave(id); } await Promise.all(list.map(async (p) => { const x = (at.get(p.id)?.x || 0) / Math.max(3, (stage.room?.w || 8) / 2) * 0.75; if (sound.voices.has(p.id)) return sound.mix(p.id, x, 1); try { await sound.join({ ...p, roles: p.info.roles }, { x, bpm: show.bpm || 100 }); } catch (e) { console.error(p.name, e); } })); }
function drawCast() {
  partGuide.setup(cast);
  const b = bandOf(S.band); $('#bands').value = S.band || ''; $('#bandnote').textContent = b?.note || (cast.length ? 'Your own line-up.' : ''); $('#cast').replaceChildren(...cast.map((p, i) => { const c = el(`<div class="who" data-id="${p.id}"><i style="background:${stage.color(i)}"></i><b>${esc(p.name)}</b><button type="button" aria-label="${esc(p.name)} leaves">×</button><small>${esc(p.note || '')}</small><select aria-label="Instrument of ${esc(p.name)}">${options(p)}</select></div>`); c.querySelector('button').onclick = () => call(cast.filter((q) => q !== p).map((q) => [q.id, q.instrument])); c.querySelector('select').onchange = (e) => call(cast.map((q) => [q.id, q === p ? e.target.value : q.instrument]), { keep: true }); return c; }));
}
const FAM = { drums: 'Drums', strings: 'Strings', bowed: 'Bowed', winds: 'Winds', brass: 'Brass', voice: 'Voice', keys: 'Keyboards', mallets: 'Mallets', electronic: 'DJ & Electronic' }, instruments = (now, first = []) => (first.length ? `<optgroup label="Their own">${first.map((i) => `<option value="${i}"${i === now ? ' selected' : ''}>${esc(INSTRUMENTS[i].name)}</option>`).join('')}</optgroup>` : '') + Object.entries(FAM).map(([f, n]) => `<optgroup label="${n}">${Object.entries(INSTRUMENTS).filter(([i, x]) => (x.sound.electronic ? 'electronic' : x.family) === f && i !== 'conductor' && !first.includes(i)).map(([i, x]) => `<option value="${i}"${i === now ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join(''), options = (p) => instruments(p.instrument, p.plays);
$('#bands').innerHTML = '<option value="">Your own</option>' + [['Bands', (b) => !b.imagined], ['Special ensembles', (b) => b.imagined]].map(([n, f]) => `<optgroup label="${n}">${BANDS.filter(f).map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</optgroup>`).join('');
$('#bands').onchange = (e) => { const b = bandOf(e.target.value); if (b) hire(b); }; function hire(b, quiet) { firstTune=0; S.mode='concert'; S.band = b.id; const t = b.tune || {}; if (!quiet && STYLES[t.style]) { S.style = t.style; S.key = keyOf(t.key ?? S.key); S.scale = t.mode || S.scale; S.tempo = t.tempo || 0; if (b.protocols?.[0] && PROTOCOLS[b.protocols[0]]) { S.protocol = b.protocols[0]; S.options = {}; } } call(b.players.map((id) => [id, b.seats?.[id]]), { keep: true }); drawMusic(); }
const GENRE = { jam: 'Jam', jazz: 'Jazz', rock: 'Rock', blues: 'Blues', 'funk-soul': 'Funk and soul', 'bluegrass-country': 'Bluegrass and country', classical: 'Classical', electronic: 'Electronic', house: 'House players', meadow: 'Willow Meadow', cove: 'Tern Cove', canyon: 'Ember Canyon', tarn: 'Aurora Tarn', hollow: 'Fern Hollow' }; $('#add').innerHTML = '<option value="">a musician…</option>' + Object.entries(GENRE).map(([g, n]) => `<optgroup label="${n}">${Object.entries(ALL).filter(([, p]) => p.folder === g).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, p]) => `<option value="${id}">${esc(p.name)} · ${esc(INSTRUMENTS[p.plays[0]].name.toLowerCase())}</option>`).join('')}</optgroup>`).join('');
$('#add').onchange = (e) => { const id = e.target.value; e.target.value = ''; if (id && !cast.some((p) => p.id === id) && cast.length < 10) call([...cast.map((p) => [p.id, p.instrument]), [id]]); };
$('#surprise').onclick = () => { if(S.mode==='original')S.mode='jam'; const by = (r) => Object.keys(PLAYERS).filter((id) => INSTRUMENTS[PLAYERS[id].plays[0]].roles[0] === r), l = [pick(by('drums')), pick(by('bass')), pick(by('chords')), pick(by('lead'))]; if (Math.random() < 0.6) { const x = pick(by('lead')); if (!l.includes(x)) l.push(x); } const s = pick(Object.keys(STYLES).filter((k) => k !== 'free' && k !== 'chamber')); S.style = s; S.key = Math.floor(Math.random() * 12); S.scale = pick(Object.keys(STYLES[s].forms)); S.tempo = 0; S.protocol = pick(Object.keys(PROTOCOLS)); S.options = {}; call(l.map((id) => [id])); drawMusic(); };

// ---------------------------------------------------------------- what they play
$('#protocols').replaceChildren(...Object.entries(PROTOCOLS).map(([id, p]) => { const b = el(`<button type="button" data-p="${id}"><b>${esc(p.name)}</b><span>${esc(p.line)}</span></button>`); b.onclick = () => { S.protocol = id; S.options = {}; save(); drawMusic(); seat(); if (show.playing && S.mode === 'jam') restart(); }; return b; }));
$('#mstyle').innerHTML = Object.entries(STYLES).map(([k, s]) => `<option value="${k}">${esc(s.name)}</option>`).join(''); $('#mkey').innerHTML = NAMES.map((n, i) => `<option value="${i}">${n}</option>`).join(''); $('#mmode').innerHTML = Object.entries(MODE_NAMES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
// The songbook has its own arrangement. Switching back to a jam leaves jam settings intact.
const songLink = new URLSearchParams(location.search).get('song');
const linked=SONGS.find(s=>s.id===songLink);
let selected=linked||SONGS.find(s=>s.id===S.original)||SONGS[0];
const genre=$('#songGenre');
genre.innerHTML=Object.entries(STYLES).map(([k,v])=>`<option value="${k}">${esc(v.name)}</option>`).join('');
function drawSongs(){
  genre.value=selected.style;
  const list=SONGS.filter(s=>s.style===genre.value);
  $('#tunes').replaceChildren(...list.map(song=>{
    const row=el(`<button type="button" aria-pressed="${song===selected}"><b>${esc(song.title)}</b><small>${esc(INSTRUMENTS[song.instruments[0]].name)} · ${song.key} ${song.mode} · ${song.bpm} bpm</small></button>`);
    row.onclick=()=>choose(song);
    return row;
  }));
  $('#songTitle').textContent=selected.title;
  $('#songParts').textContent=selected.instruments.map(i=>INSTRUMENTS[i].name).join(' · ');
  $('#changes').replaceChildren(...chart(selected).map(({chord})=>el(`<span>${esc(chord.name)}</span>`)));
  $('#songForm').textContent=selected.form+' · Solo · Return · Final chord';
  $('#linkSong').href='?song='+selected.id+location.hash;
}
function choose(song){
  selected=song;
  S.original=song.id;
  S.mode='original';
  queued=null;
  drawMusic();
  call(lineup(song,ALL));
}
genre.onchange=()=>choose(SONGS.find(s=>s.style===genre.value));
$('#downloadSong').onclick=async()=>{
  const {midi}=await import('./mind/export-midi.js');
  const take=midi(selected,lineup(selected,ALL).map(pair=>person(...pair)));
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([take],{type:'audio/midi'}));
  link.download=selected.id+'.mid';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
};
function nextSong(){
  choose(SONGS[(SONGS.indexOf(selected)+1)%SONGS.length]);
}

// Setlist selection changes the program, never the musicians during a song.
let firstTune=0;
const setPanel=$('#setPanel'),setRows=$('#runningOrder'),setCue=$('#setCue');
function drawSet(){
  if(!show.playing)$('#bill').textContent=bandOf(S.band)?.name||'Custom lineup';
  const set=SETS[S.band];
  setPanel.hidden=!set;
  $('#setMode').disabled=!set;
  $('#setHelp').hidden=S.mode!=='concert';
  const active=S.mode==='concert'&&!!set;
  $('#skip').textContent='Next';
  $('#skip').title=active?'Select the next opener':'On to something else';
  $('#skip').disabled=false;
  $('#useSet').checked=active;
  if(!set)return;
  if(setRows.dataset.band!==S.band){
    firstTune=0;
    setRows.dataset.band=S.band;
    setRows.replaceChildren(...set.map((song,i)=>{
      const row=el(`<button type="button"><span>${String(i+1).padStart(2,'0')}</span><b>${esc(song.title)}</b><small>${esc(song.contour?'Ambient':STYLES[song.style].name)}</small></button>`);
      row.onclick=()=>cueSong(i);
      return row;
    }));
  }
  reflectSet();
}
function reflectSet(c=null){
  const set=SETS[S.band];
  if(!set||S.mode!=='concert'){
    setCue.textContent='Choose a song to start the set there.';
    for(const row of setRows.children){row.removeAttribute('aria-current');row.classList.remove('queued');row.disabled=false;}
    return;
  }
  $('#skip').textContent=c?'Segue':'Next';
  $('#skip').title=c?'Finish the phrase and move to the next song':'Select the next opener';
  const current=c?.index??firstTune;
  const queued=c?.to??(c?show.band.destination:null);
  for(const [i,row] of [...setRows.children].entries()){
    row.setAttribute('aria-current',i===current?'true':'false');
    row.classList.toggle('queued',i===queued);
    row.disabled=c?.to!=null||c?.section==='Final chord';
  }
  $('#skip').disabled=(current===set.length-1&&!isPlace(S.band))||queued!=null||c?.section==='Final chord';
  setCue.textContent=!c?'Play from '+set[current].title+' · Select a different opener below.':
    c.to!=null?(isPlace(S.band)?'Drifting into ':'Segue into ')+set[c.to].title:
    queued!=null?'Queued for the next phrase · '+set[queued].title:
    c.section+' · '+(current+1)+' of '+set.length+(current===set.length-1&&!isPlace(S.band)?' · Closer':'');
}
function setMode(active){
  if(active&&!SETS[S.band])return;
  S.mode=active?'concert':'jam';
  queued=null;
  save();drawMusic();seat();
  if(show.playing)restart();
}
function cueSong(i){
  if(show.playing&&show.band instanceof Concert){
    if(show.band.segue(i))reflectSet(state?.concert??{index:show.band.index,section:'Theme'});
    return;
  }
  firstTune=i;
  setMode(true);
}
$('#useSet').onchange=e=>setMode(e.target.checked);
$('#seeSet').onclick=()=>{tabTo('band');setPanel.scrollIntoView({block:'nearest'});};

function drawMusic() {
  drawSet();
  $('#original').hidden=S.mode!=='original';
  if(S.mode==='original')drawSongs();
  for (const b of document.querySelectorAll('#mode button')) { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', b.dataset.m === S.mode); } $('#jam').hidden = S.mode !== 'jam'; $('#score').hidden = S.mode !== 'score'; for (const b of document.querySelectorAll('#protocols button')) b.setAttribute('aria-pressed', b.dataset.p === S.protocol); const p = PROTOCOLS[S.protocol];
  $('#how').replaceChildren(el(`<div><p>${esc(p.how)}</p><p class="from">${esc(p.from)}</p></div>`), ...Object.entries(p.options || {}).map(([k, o]) => { const v = S.options[k] ?? o.value, r = o.flag ? el(`<label class="tick"><input type="checkbox"${v ? ' checked' : ''}> ${esc(o.name)}</label>`) : el(`<label class="r"><span>${esc(o.name)}</span><span style="display:flex;gap:8px;align-items:center"><input type="range" min="${o.min}" max="${o.max}" step="${o.step}" value="${v}"><output style="min-width:26px;text-align:right">${v}</output></span></label>`), i = r.querySelector('input'); i.oninput = () => { S.options[k] = o.flag ? i.checked : +i.value; const out = r.querySelector('output'); if (out) out.textContent = i.value; save(); }; return r; }));
  $('#mstyle').value = S.style; $('#mkey').value = S.key; const F = STYLES[S.style].forms; if (!F[S.scale]) S.scale = Object.keys(F)[0]; $('#mmode').value = S.scale; $('#mtempo').value = S.tempo || STYLES[S.style].bpm; $('#on').checked = S.on; $('#after').checked = S.after; signs();
}
for (const b of document.querySelectorAll('#mode button')) b.onclick = () => { if(b.dataset.m==='concert'){setMode(true);return;} if (b.dataset.m==='original') {choose(selected);return;}
  if((S.mode==='original'||S.mode==='concert')&&show.playing)stop();
  S.mode = b.dataset.m; save(); drawMusic(); seat(); if (S.mode === 'score') shelf(); };
$('#mstyle').onchange = (e) => { S.style = e.target.value; S.tempo = 0; save(); drawMusic(); live(); }; $('#mkey').onchange = (e) => { S.key = +e.target.value; save(); live(); }; $('#mmode').onchange = (e) => { S.scale = e.target.value; save(); drawMusic(); live(); }; $('#mtempo').oninput = (e) => { S.tempo = +e.target.value; save(); if (show.band?.tune) show.band.bpm = S.tempo; }; $('#on').onchange = (e) => { S.on = e.target.checked; save(); }; $('#after').onchange = (e) => { S.after = e.target.checked; save(); };
const live = () => { if (show.playing && S.mode === 'jam') show.band.tune?.({ style: S.style, key: S.key, mode: S.scale, tempo: S.tempo || undefined }); };

// ---------------------------------------------------------------- sheet music
let catalog = null, score = null, piece = null; async function shelf() { catalog ||= await (await fetch('sheetMusic/catalog.json')).json(); const q = $('#find').value.toLowerCase().split(/\s+/).filter(Boolean), l = catalog.filter((p) => p.play && q.every((w) => `${p.title} ${p.composer} ${p.instruments.join(' ')} ${(p.parts || []).length === 3 ? 'trio' : (p.parts || []).length === 4 ? 'quartet' : (p.parts || []).length === 1 ? 'solo' : ''}`.toLowerCase().includes(w))); $('#shelf').replaceChildren(...l.slice(0, 80).map((p) => { const b = el(`<button type="button"><span>${esc(p.title)}</span><small>${esc(p.composer.replace(/\s*\(.*/, ''))} · ${p.parts?.length || 1} ${p.parts?.length > 1 ? 'parts' : 'part'} · ${Math.max(1, Math.round((p.seconds || 60) / 60))} min</small></button>`); b.onclick = () => openPiece(p, b); return b; }), ...(l.length > 80 ? [el(`<p class="hint">${l.length - 80} more. Search to narrow it down.</p>`)] : l.length ? [] : [el('<p class="hint">Nothing by that name. You can also drop a score file on the page.</p>')])); } $('#find').oninput = shelf;
let tab = null; const alpha = async () => (tab ||= await (await import('../instruments/lilyGuitar/web/js/gp.js')).loadAlphaTab());
async function openPiece(p, button) { for (const b of document.querySelectorAll('#shelf button')) b.setAttribute('aria-current', b === button); try { const bytes = p.bytes || new Uint8Array(await (await fetch('sheetMusic/' + p.play)).arrayBuffer()), midi = bytes[0] === 77 && bytes[1] === 84; score = readScore(bytes, p.title, midi ? null : await alpha()); piece = p; score.title = p.title; score.artist = (p.composer || score.artist || '').replace(/\s*\(.*/, ''); drawPiece(); if (show.playing) restart(); } catch (e) { console.error(e); say('That score could not be read'); } }
function drawPiece() { $('#piece').hidden = !score; if (!score) return; const d = deal(score, cast), who = score.parts.map((_, i) => cast.find((p) => d.deal[p.id].includes(i))); $('#ptitle').textContent = score.title; $('#pinfo').textContent = `${score.artist ? score.artist + '. ' : ''}${score.keyName}, ${score.bars.length} bars.${d.left.length ? ` ${d.left.length === 1 ? 'One part has' : d.left.length + ' parts have'} no player.` : ''}`; $('#parts').replaceChildren(...score.parts.map((p, i) => el(`<div><span>${esc(p.name)}</span><span>${who[i] ? esc(`${who[i].name}, ${who[i].info.name.toLowerCase()}`) : 'nobody'}</span></div>`))); $('#speed').value = S.speed; }
$('#castit').onclick = () => { const used = new Set(), stars = Object.keys(PLAYERS).filter((id) => ['classical', 'jazz'].includes(PLAYERS[id].folder)), list = []; for (const w of wants(score)) { if (list.length >= 10) break; if (INSTRUMENTS[w].voices > 4 && list.some(([, i]) => i === w)) continue; const id = [...stars, ...Object.keys(HOUSE)].find((x) => !used.has(x) && ALL[x].plays[0] === w) || [...Object.keys(HOUSE)].find((x) => !used.has(x) && INSTRUMENTS[ALL[x].plays[0]].family === INSTRUMENTS[w].family); if (id) { used.add(id); list.push([id, w]); } } call(list); drawPiece(); }; $('#speed').oninput = (e) => { S.speed = +e.target.value; save(); if (show.band instanceof Reading) show.band.tempo = S.speed; };
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', async (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (!f || !new RegExp(`(${ACCEPT.split(',').join('|').replaceAll('.', '\\.')})$`, 'i').test(f.name)) return; if(show.playing)stop(); S.mode = 'score'; drawMusic(); shelf(); tabTo('music'); openPiece({ title: f.name.replace(/\.[^.]+$/, ''), composer: '', bytes: new Uint8Array(await f.arrayBuffer()) }); });

// ---------------------------------------------------------------- playing
const seed = () => Math.floor(Math.random() * 1e6) + 1, jammers = () => cast.filter((p) => p.info.roles.length); let queued = null;
function make() {
  if(S.mode==='concert'&&SETS[S.band])return new Concert(bandOf(S.band),jammers(),seed(),firstTune);
  if (S.mode==='original') return songBand(selected,jammers(),seed()); if (S.mode === 'score' && score) return new Reading({ players: cast, score, seed: seed(), tempo: S.speed }); const b = new Band({ cast: jammers(), style: S.style, key: S.key, mode: S.scale, tempo: S.tempo || undefined, protocol: S.protocol, options: S.options, seed: seed() }); b.you = sitting ? { id: 'you', T: { lead: 0.7 }, roles: ['lead'], info: INSTRUMENTS[S.mine] } : null; return b; }
async function start() { if (!cast.length) { tabTo('band'); return; } $('#start').disabled = true; $('#start span').textContent = 'Tuning up…'; try { await audio(); await voices(); play(queued || make()); queued = null; } catch (e) { console.error(e); say('The sound did not start'); } $('#start').disabled = false; mark(); }
function play(b) {
  if(sitting&&!(b instanceof Reading))b.you={id:'you',T:{lead:.7},roles:['lead'],info:INSTRUMENTS[S.mine]};
  state=null; feed.replaceChildren(); show.play(b); nature.playing(true); mark(); bill(b); } function restart() { play(make()); } function stop() { for(const c of document.querySelectorAll('#changes .current'))c.classList.remove('current'); show.stop(); nature.playing(false); if (R.on) houseButton.click(); state = null; reflectSet(); mark(); $('#what').textContent = $('#why').textContent = ''; }
function over(b) {
  nature.playing(false);
  if(b instanceof Concert){firstTune=0; stop(); $('#bill').textContent=b.bandName+' · End of set'; return;} if (b instanceof Reading && S.after && jammers().length) { say('And now without the page'); const j = new Band({ cast: jammers(), style: S.jamStyle && STYLES[S.jamStyle] ? S.jamStyle : jamStyle(b.score), protocol: S.protocol === 'conduct' ? 'peak' : S.protocol, options: {}, seed: seed() }), J = jamOn(b.score); j.tune({ style: j.styleId, key: J.key, mode: J.mode, form: J.form, tempo: J.tempo }); j.you = sitting ? { id: 'you', T: { lead: 0.7 }, roles: ['lead'], info: INSTRUMENTS[S.mine] } : null; setTimeout(() => play(j), 900); return; } if (b.song || !S.on || S.mode === 'score') { setTimeout(() => { if (!show.playing) stop(); }, 1500); return; } setTimeout(() => { if (!show.playing) another(); }, 2200); }
const jamStyle = (s) => (cast.some((p) => p.info.roles.includes('drums')) ? (s.bars[0].beats === 3 ? 'waltz' : 'jam') : s.bars[0].beats === 3 ? 'waltz' : 'chamber');
/** Something else that suits the same people. */
function another() {
  if(S.mode==='original'){nextSong();return;} const b = bandOf(S.band), l = (b?.protocols || []).filter((x) => PROTOCOLS[x] && x !== S.protocol); S.protocol = l.length && Math.random() < 0.6 ? pick(l) : pick(Object.keys(PROTOCOLS).filter((x) => x !== S.protocol && x !== 'conduct')); S.options = {}; S.key = (S.key + pick([5, 7, 2, 10])) % 12; if (Math.random() < 0.5) { const near = Object.keys(STYLES).filter((k) => k !== S.style && k !== 'free' && Math.abs(STYLES[k].bpm - STYLES[S.style].bpm) < 45); S.style = pick(near.length ? near : [S.style]); S.tempo = 0; S.scale = pick(Object.keys(STYLES[S.style].forms)); } S.mode = 'jam'; save(); drawMusic(); seat(); play(make()); }
$('#start').onclick = () => (show.playing ? stop() : start()); $('#skip').onclick = async () => {
  if(S.mode==='concert'){
    if(show.playing)cueSong((show.band.index+1)%SETS[S.band].length);
    else if(isPlace(S.band))cueSong((firstTune+1)%SETS[S.band].length);
    else if(firstTune+1<SETS[S.band].length)cueSong(firstTune+1);
    return;
  }
  if(S.mode==='original'&&!show.playing){nextSong();await start();return;} if (!show.playing) { await start(); return; } another(); }; const mark = () => { $('#start').setAttribute('aria-pressed', show.playing); $('#start span').textContent = show.playing ? 'Stop' : 'Play'; }, bill = (b) => { $('#bill').textContent = b instanceof Concert ? b.bandName+' · '+b.set[state?.concert?.index??b.index].title : b.song ? b.song.title : b instanceof Reading ? `${b.score.title}` : `${b.protocol.name}, ${b.style.name.toLowerCase()} in ${b.keyName}`; };

// ---------------------------------------------------------------- what is going on
const feed = $('#feed'); function say(t) { if (!S.talk) return; const li = el(`<li>${esc(t)}</li>`); feed.append(li); const l = [...feed.children]; l.slice(0, -1).forEach((x) => x.classList.add('old')); if (l.length > 4) l[0].remove(); setTimeout(() => li.classList.add('gone'), 11000); setTimeout(() => li.remove(), 12500); }
function onBar(s) { state = s;
  if(s.concert)reflectSet(s.concert);
  if(!s.concert&&show.band.song)for(const [i,cell] of [...$('#changes').children].entries()){
    const [,section]=s.why.split(' · ');
    const at=section?(section.charCodeAt(0)-65)*4+s.bar%4:0;
    cell.classList.toggle('current',i===at);
  } camera.bar(s); const b = show.band; if (S.talk) { $('#what').textContent = s.concert ? b.set[s.concert.index].title : b instanceof Reading ? b.score.title : b.protocol.name; $('#why').textContent = [s.why, `${s.chord} in ${s.keyName}`, s.free ? 'no beat' : `${Math.round(s.bpm)} bpm`].filter(Boolean).join(' · '); } bill(b); for (const c of document.querySelectorAll('.who')) c.classList.toggle('lead', c.dataset.id === s.lead); const L = stage.list.map((p, i) => ({ id: p.id, name: p.name, spot: 'world-' + p.id, color: stage.color(i), role: s.roles[p.id] || 'rest', loud: s.loud[p.id] || 0 })), lead = L.find((p) => p.id === s.lead) || null, m = { ...s, beat: 0, meter: s.concert?.beatCount??b.beats, lead, players: L }; try { director?.hear(m); } catch (e) { fail(e); } if (s.event?.kind === 'peak' || s.event?.kind === 'end') R.cheer(s.event.kind === 'end' ? 1 : 0.6); }
let failed = 0; const fail = (e) => { if (failed++ < 3) console.error('lights and pictures:', e); };
function onNote(n, at) { if (n.drum && (n.m === 36 || n.m === 35)) { R.kicks.push(at); if (R.kicks.length > 60) R.kicks.shift(); } try { const x = { who: n.who, m: n.m, v: n.v, d: n.d, answers: n.answers || null, drum: !!n.drum }; director?.note?.(x); } catch (e) { fail(e); } }
function tags() {
  $('#tags').replaceChildren(...stage.list.map((p, i) => {
    const d = el(`<div data-id="${p.id}" style="--c:${stage.color(i)}"><b>${esc(p.id === 'you' ? 'You' : p.name)}</b></div>`);
    if (p.instrument !== 'conductor') {
      const key = p.id + '/' + p.instrument;
      const mode = S.rollModes[key] || (app.calm ? 'names' : 'roll');
      d.roll = noteRoll(p, stage.color(i), mode, id => { S.rollModes[key] = id; save(); });
      d.prepend(d.roll.panel);
    }
    return d;
  }));
}
const bubble = (id, t) => { const d = document.querySelector(`#tags [data-id="${id}"]`); if (!d) return; d.dataset.say = t; d.classList.add('say'); clearTimeout(d.off); d.off = setTimeout(() => d.classList.remove('say'), 1500); };
function overlay() {
  requestAnimationFrame(overlay);
  if (!home.hidden) return;
  drums.draw(S.directKeys && (kitView || camera.eyes && !!drumMode()));
  controls.draw(S.directKeys && camera.eyes && !drumMode());
  const tags = $('#tags');
  tags.hidden = !S.names && !S.noteRolls;
  if (tags.hidden) return;
  const c = $('#stage'), w = c.clientWidth, h = c.clientHeight, now = show.now(), visible = [];
  for (const d of tags.children) {
    const id = d.dataset.id;
    if (kitView && id !== 'you' || camera.eyes && id === 'you') { d.hidden = true; continue; }
    const p = stage.head(id), q = p && (kitView ? [0.5, 0.23] : stage.screen(p));
    const far = q ? stage.camera.position.distanceTo(p) : 99;
    if (!q || q[0] < -0.05 || q[0] > 1.05 || q[1] <= 0 || q[1] >= 1 || far >= 45) {
      d.hidden = true;
      continue;
    }
    d.lastElementChild.hidden = !S.names;
    if (d.roll) {
      if (S.noteRolls) d.roll.draw(show.notes.get(id), now, stage.figures.get(id)?.fig.prop, show.bars);
      else d.roll.panel.hidden = true;
    }
    d.hidden = !S.names && (!d.roll || d.roll.panel.hidden);
    if (d.hidden) continue;
    d.style.opacity = far > 26 ? 0.55 : 1;
    d.classList.toggle('lead', show.playing && state?.lead === id);
    visible.push({ d, x: q[0] * w, y: q[1] * h });
  }
  // Place the front row first so overlapping labels stack towards the back.
  const taken = [];
  for (const { d, x, y } of visible.sort((a, b) => b.y - a.y)) {
    const width = d.offsetWidth, height = d.offsetHeight;
    const left = Math.max(0, Math.min(w - width, x - width / 2));
    let bottom = y;
    for (;;) {
      const hit = taken.find(o => left < o.right && left + width > o.left && bottom > o.top && bottom - height < o.bottom);
      if (!hit || hit.top < height) break;
      bottom = hit.top;
    }
    bottom = Math.max(height, bottom);
    taken.push({ left: left - 3, right: left + width + 3, top: bottom - height - 3, bottom: bottom + 3 });
    d.style.transform = `translate(${left.toFixed(1)}px,${(bottom - height).toFixed(1)}px)`;
  }
}
requestAnimationFrame(overlay);

// ---------------------------------------------------------------- wishes and signs
const WISH = { peak: 'Build it up', key: 'Go somewhere else' }; $('#wishes').replaceChildren(...Object.entries(WISH).map(([k, n]) => { const b = el(`<button type="button">${n}</button>`); b.onclick = () => { show.band?.signal(k); say(n); }; return b; })); let aim = null;
function signs() { const on = S.mode === 'jam' && S.protocol === 'conduct', box = $('#signs'); box.hidden = !on; if (on && !box.children.length) box.replaceChildren(...Object.entries(SIGNS).map(([k, n]) => { const b = el(`<button type="button" data-s="${k}">${n}</button>`); b.onclick = () => show.band?.signal(k, ['all', 'hit'].includes(k) ? null : aim); return b; })); }
$('#hall').addEventListener('click', (e) => { if (e.target.closest('button, #rollPicker')) return;
  if (e.target === $('#stage') && drums.struck()) { e.stopPropagation(); return; }
  const c = $('#stage'), r = c.getBoundingClientRect(); let best = null, near = 46; for (const f of stage.figures.values()) for (const y of [0.2, -0.3, -0.75]) { const p = stage.head(f.id); if (!p) continue; p.y += y * 0.9; const q = stage.screen(p); if (!q) continue; const d = Math.hypot(q[0] * r.width - (e.clientX - r.left), q[1] * r.height - (e.clientY - r.top)); if (d < near) { near = d; best = f.id; } } if (!best || best === 'conductor') return; e.stopPropagation(); if (S.protocol === 'conduct' && S.mode === 'jam') { aim = aim === best ? null : best; say(aim ? `Signs go to ${best === 'you' ? 'you' : ALL[best].name}` : 'Signs go to everybody'); } else if (show.playing) { show.band.signal('solo', best); bubble(best, '…'); say(best === 'you' ? 'You ask for a solo' : `You look at ${ALL[best].name}`); } }, true);

// ---------------------------------------------------------------- where to watch from
function watch(v) {
  kitView = !!drumMode() && v === 'kit';
  const eyes=sitting&&v==='eyes';
  camera.firstPerson(eyes);
  document.body.classList.toggle('performer',eyes);
  if(!eyes && !kitView){S.view=v;save();} for (const b of document.querySelectorAll('#views2 button')) b.setAttribute('aria-pressed', b.dataset.v === v); if (v === 'auto') { camera.follow = true; if (state && show.playing) camera.bar({ ...state, event: null }); else { camera.go('front'); camera.follow = true; } } else if (v&&!eyes) camera.go(v); } for (const b of document.querySelectorAll('#views2 button')) b.onclick = () => watch(b.dataset.v); { const c = $('#stage'); let from = null; const mine = () => { if(studio)return; if (kitView || camera.eyes || camera.on || S.view) { camera.follow = false; watch(null); } }; c.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; }); c.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) { from = null; mine(); } }); addEventListener('pointerup', () => { from = null; }); c.addEventListener('wheel', mine, { passive: true }); $('#views')?.addEventListener('click', mine); addEventListener('keydown', (e) => { if (/^(w|arrowup|arrowdown|arrowleft|arrowright)$/i.test(e.key) && !sitting && !/INPUT|SELECT/.test(e.target.tagName)) mine(); }); }

// ---------------------------------------------------------------- you
const held = new Map();
const drumMode = () => studio ? studio.lessonKit : sitting && INSTRUMENTS[S.mine].sound.drums ? S.mine : null;
const drums = drumInput(stage, drumMode, hitDrum);
function hitDrum(m, v = 0.85) {
  if (!drumMode() || !sound.ctx) return;
  if (studio) return studio.press(m,v);
  const x = { t: show.now(), d: 0.12, m, v, drum: true };
  const notes = (show.notes.get('you') || []).filter(n => n.t + n.d > x.t - 2.2);
  notes.push(x);
  show.notes.set('you', notes);
  drums.flash(m);
  sound.play('you', x, sound.ctx.currentTime, 1);
  if (show.playing) show.heard(m, v);
  onNote({ ...x, who: 'you' }, sound.ctx.currentTime);
}
const you = new You({ drumKeys: drums.keys, hit: hitDrum,  active: () => (sitting||!!studio)&&!$('#gallery').open, typing: () => !!studio||S.typing, on: (m, v) => { if(studio)return studio.press(m,v);
  if(drumMode())return hitDrum(m,v);
  if(!sitting||!sound.ctx)return;
  sound.live('you', m, v, true); const n = show.playing ? show.heard(m, v) : null;
  const x = { t: show.now(), d: 9, m, v };
  const recent = (show.notes.get('you') || []).filter(q => q.t + q.d > x.t - 2.2);
  show.notes.set('you', [...recent,x]); held.set(m, { n, x, t: performance.now() }); you.refresh(); if (n) onNote({ who: 'you', m, v, d: 0.4 }, sound.ctx.currentTime); }, off: (m) => { const h = held.get(m); if (!h) return;
  sound.live(h.id||'you', m, 0, false);
  if(h.id)studio?.release?.(m);
   held.delete(m); you.refresh(); const s = (performance.now() - h.t) / 1000; h.x.d = s; if (h.n) h.n.d = Math.max(0.1, s * (show.bpm || 100) / 60); } });
you.keyboard($('#ivories'),held);
const controls = playerControls(stage, you, held, () => studio?.instrument() || S.mine);
function resetInput() {
  for (const m of held.keys()) you.off(m);
  you.down.clear();
  show.notes.delete('you');
  you.octave = startOctave(INSTRUMENTS[S.mine]);
  you.refresh();
  controls.update();
}
$('#mine').innerHTML = instruments(S.mine); $('#mine').onchange = (e) => { S.mine = e.target.value; resetInput(); save(); if (sitting) { seat(); if (show.band) show.band.you = { id: 'you', T: { lead: 0.7 }, roles: ['lead'], info: INSTRUMENTS[S.mine] }; } }; $('#sit').onchange = async (e) => { sitting = e.target.checked; resetInput(); if (sitting) await audio(); else for(const m of held.keys())you.off(m); seat(); you.refresh();
  $('#eyes').hidden=$('#followPart').hidden=!sitting;
  watch(sitting?'eyes':S.view||'auto');
  if(!$('#midinote').dataset.midi)$('#midinote').textContent=sitting?'Tap a key or play along on your keyboard.':'Turn on Play with the band, then tap the keys or type to join in.';
  if (show.band && !(show.band instanceof Reading)) show.band.you = sitting ? { id: 'you', T: { lead: 0.7 }, roles: ['lead'], info: INSTRUMENTS[S.mine] } : null; e.target.blur(); }; $('#typing').checked = S.typing; $('#typing').onchange = (e) => { S.typing = e.target.checked; save(); e.target.blur(); }; $('#midi').onclick = async () => { $('#midinote').dataset.midi='1'; try { const n = await you.midi(); $('#midinote').textContent = n ? `${n} MIDI ${n > 1 ? 'inputs' : 'input'} connected.` : 'No MIDI keyboard found. It will be picked up when you plug it in.'; } catch (e) { $('#midinote').textContent = e.message; } };
for (const k of ['names', 'noteRolls', 'directKeys', 'talk']) { $('#' + k).checked = S[k]; $('#' + k).onchange = (e) => { S[k] = e.target.checked; save(); if (!S.talk) { $('#what').textContent = $('#why').textContent = ''; feed.replaceChildren(); } }; }

// ---------------------------------------------------------------- pictures and lights
async function visuals() { try { const [{ Art }, { Director }] = await Promise.all([import('./art/art.js'), import('./art/director.js')]); art = new Art({ THREE: H.THREE, R: H.R, scene: H.scene, venues }); await art.ready; director = new Director({ venues, art }); const L = art.list(), cats = [...new Set(L.map((x) => x.category))]; $('#art').innerHTML = '<option value="">None</option>' + cats.map((c) => `<optgroup label="${esc(c)}">${L.filter((x) => x.category === c).map((x) => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}</optgroup>`).join(''); $('#art').onchange = (e) => paint(e.target.value); paint(S.art); light(S.lights); } catch (e) { console.error(e); $('#artnote').textContent = 'Pictures are not available here. Try reloading this page.'; } }
function paint(id) { S.art = id || ''; save(); $('#art').value = S.art; const x = art.list().find((y) => y.id === S.art); $('#artnote').textContent = x?.blurb || (S.art === 'auto' ? 'It begins with the music itself and changes with the parts of the piece.' : ''); if (director) director.pictures = S.art === 'auto' ? 'auto' : 'keep'; Promise.resolve(art.show(S.art === 'auto' ? 'roll' : S.art || null)).catch((e) => { console.error(e); $('#artnote').textContent = 'That picture did not load.'; }); } function light(m) { S.lights = m; save(); if (director) director.mode = { auto: 'auto', notes: 'follow the notes', hand: 'by hand' }[m]; for (const b of document.querySelectorAll('#lighting button')) { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', b.dataset.l === m); } } for (const b of document.querySelectorAll('#lighting button')) b.onclick = () => light(b.dataset.l);
let lastArt = 0; const paintLoop = (ms) => { requestAnimationFrame(paintLoop); const dt = Math.min(0.1, (ms - lastArt) / 1000 || 0.016); lastArt = ms; if (document.hidden) return; try { const b = show.bar(), E = show.energy(); art?.update(dt, { beat: show.beat(), bpm: b?.bpm || 90, energy: E, loud: art.roll?.music?.loud, kick: R.kick(), playing: show.playing, state }); director?.update(dt); camera.update(dt); partGuide.update(sitting);studio?.tick?.(); } catch (e) { fail(e); } };

// ---------------------------------------------------------------- tabs, and in we go
function tabTo(t) { S.tab = t; save(); for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', b.dataset.t === t); for (const d of document.querySelectorAll('.tab')) d.classList.toggle('on', d.dataset.t === t); if (t === 'music' && S.mode === 'score') { shelf(); drawPiece(); } } for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => tabTo(b.dataset.t);
const sessions = $('#sessions');
const gardenToggle=$('#gardenFinish');
if(gardenToggle)gardenToggle.onchange=e=>{
  S.garden=e.target.checked;save();stage.finishRoom(S.garden);
};
function highlightRoom() {
  nature.room(stage.world.v.id);
  if(gardenToggle){
    $('#gardenSetting').hidden=stage.world.v.id!=='atrium';
    gardenToggle.disabled=false;
    gardenToggle.checked=app.garden;
  }
  for (const b of sessions.children) b.setAttribute('aria-pressed',b.dataset.room===stage.world.v.id);
}
for (const {id,name,short} of [...studios,...WILD]) {
  const b=el(`<button type="button" data-room="${id}"><b>${name}</b><small>${short}</small></button>`);
  if(isPlace(id)){b.dataset.wild=id;b.style.setProperty('--shot',`url(venues/previews/${id}.webp)`);}
  b.onclick=async()=>{
    for(const card of sessions.children)card.disabled=true;
    try{
      if(stage.world.v.id!==id)await venues.open(id);
      if(stage.world.v.id!==id)return;
      queued=null;
      if(isPlace(id)&&art)paint('');
      hire(bandOf(id));watch(sitting?'eyes':isPlace(id)?'front':'auto');
    }finally{for(const card of sessions.children)card.disabled=false;}
  };
  sessions.append(b);
}
function enterStudio(){
  homeScreen(false);
  history.replaceState(null,'','#'+stage.world.v.id);
  if(document.body.classList.contains('folded'))$('#fold').click();
  $('#side').scrollTop=0;
}
const refreshRooms=gallery(async id=>{
  if(stage.world.v.id!==id)await venues.open(id);
  if(isPlace(id)&&(!home.hidden||isPlace(S.band))){
    queued=null;if(art)paint('');hire(bandOf(id));
  }
  enterStudio(); tabTo('room');
  watch(sitting?'eyes':isPlace(id)?'front':'auto');
},()=>stage.world.v);
refreshRooms();
const keyParent=$('#keyDock').parentElement,originalHint=$('#midinote').textContent;
function workshop(active,learning=false){
  document.body.classList.toggle('working',active);
  document.body.classList.toggle('performer',learning);
  $('#workshop').hidden=!active;
  const dock=$('#keyDock');
  if(active&&!learning)$('#tools .consoleStrip').after(dock);
  else (active?$('#inputDock'):keyParent).append(dock);
  drums.update();
  if(!$('#midinote').dataset.midi)$('#midinote').textContent=studio?.lessonKit?'Play the kit, tap a pad or type its letter.':active?'Play the keys above or type the letters. Z and X shift octaves.':originalHint;
  controls.update(); you.refresh();
}
$('#backHome').onclick=()=>{
  if(studio){
    keyParent.append($('#keyDock'));
    studio.dispose();studio=null;you.octave=60;workshop(false);seat();drawSet();
  }
  if(show.playing||R.on)stop();
  if(sitting)$('#sit').click();
  homeScreen(true);resetMenu();
};
$('#resume').onclick=()=>{enterStudio();watch(S.view||'auto');};
const resetMenu=menu({
  options:()=>instruments(S.mine),preview:view=>camera.go(view),draft:()=>store.get('loop',null),
  async run(kind,config){
    const room=config.room||'atrium';
    await Promise.all([audio(),stage.world.v.id!==room?venues.open(room):null,artReady]);
    queued=null;
    S.names=S.talk=true;
    $('#names').checked=$('#talk').checked=true;
    if(art)paint(kind==='watch'&&!isPlace(room)?'roll':'');
    light('auto');
    if(kind==='learn'||kind==='record'){
      studio=await workspace({stage,sound,show,camera,cam:H.cam,you,drums,held,options:instruments,tags,voices},kind,config);
      workshop(true,kind==='learn');
      $('#bill').textContent=kind==='learn'?INSTRUMENTS[config.instrument].name:'Loop studio · Glass Garden';
      enterStudio();return;
    }
    hire(config.item||bandOf(room));
    if(kind==='perform'){
      S.mine=config.instrument;$('#mine').value=S.mine;
      S.typing=$('#typing').checked=true;
      you.octave=INSTRUMENTS[S.mine].family==='drums'||INSTRUMENTS[S.mine].roles.includes('bass')?36:60;
      $('#sit').checked=true;
      await $('#sit').onchange({target:$('#sit')});
      tabTo('you');
    }else{tabTo(isPlace(room)?'room':'band');watch(isPlace(room)?'front':'auto');}
    enterStudio();await start();
  }
});
highlightRoom();
venues.on('venue', () => { highlightRoom(); stage.enter(); seat(); refreshRooms(); if(camera.eyes||S.view)watch(camera.eyes?'eyes':S.view); }); stage.enter();
if(S.mode==='concert'&&!SETS[S.band])S.mode='jam';
tabTo(linked?'music':S.tab);
if(linked){
  const clean=new URL(location.href);clean.searchParams.delete('song');history.replaceState(null,'',clean);
  choose(linked);
} else if(isPlace(stage.world.v.id)){
  S.art='';S.view='front';hire(bandOf(stage.world.v.id));tabTo('room');
} else if(S.mode==='original'&&!S.cast?.length){tabTo('music');choose(selected);}
else if (S.cast?.length && S.cast.every(([id]) => ALL[id])) call(S.cast, { keep: true }); else hire(bandOf(stage.world.v.id) || bandOf(S.band) || BANDS[0]); drawMusic(); if (S.mode === 'score') shelf(); const artReady=visuals(); requestAnimationFrame(paintLoop); watch(S.view === undefined ? 'auto' : S.view);
window.world = { S, app, camera, show, stage, sound, get art() { return art; }, get director() { return director; }, get band() { return show.band; }, get cast() { return cast; }, start, stop, call, hire, play, openPiece, say, seat, get score() { return score; } }; document.body.classList.add('ready');

if(landing){homeScreen(true);camera.go('front');}

for(const b of home.querySelectorAll('button'))b.disabled=false;
