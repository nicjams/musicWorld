// Any score file -> song. Guitar Pro (.gp .gp3 .gp4 .gp5 .gpx), MusicXML (.xml .musicxml .mxl) and
// alphaTex (.alphatex, text) are read by alphaTab through the guitar player's parseSong; MIDI (.mid)
// is read here, with the slurs, bowings and fingerings our own files carry in text events. Either way the result has the guitar player's shape (audio, bars, tempos, tracks,
// tabs) plus what a melody instrument needs:
//
//   song.parts   one per pitched track that has notes: { track, name, program, tab, lo, hi, voices, notes }
//     note: { t, d (seconds), m (MIDI pitch), v (0..1 loudness) } and, where the score says so:
//           slur (notes under one slur share this number), stacc, accent, tenuto, vib, trill, grace, harm,
//           dead, ghost, stroke ('down' | 'up'), lh (finger 1-4), s and fret (string from the lowest, on
//           tab tracks), curve ([[time, semitones]...] of a bend), slide ('up' | 'down' into this note)
//
// Works in the browser and in node (see ../tools/load.mjs).
import { parseSong } from '../../lilyGuitar/web/js/gp.js';

export const ACCEPT = '.gp,.gp3,.gp4,.gp5,.gpx,.gp7,.mid,.midi,.xml,.musicxml,.mxl,.alphatex,.atex';

/** `at` is the alphaTab module (loadAlphaTab() in gp.js); bytes a Uint8Array; name the title to use if the file has none. */
export function readSong(at, bytes, name = '') {
  const is = (s) => [...s].every((c, i) => bytes[i] === c.charCodeAt(0));
  if (is('MThd')) return readMidi(bytes, name);
  const settings = new at.Settings();
  let score;
  const head = new TextDecoder().decode(bytes.subarray(0, 400)).trimStart();
  if (/^(\\|\/\/|\/\*)/.test(head)) {
    const tex = new at.importer.AlphaTexImporter();
    tex.initFromString(new TextDecoder().decode(bytes), settings);
    try { score = tex.readScore(); } catch (e) {
      const all = ['lexerDiagnostics', 'parserDiagnostics', 'semanticDiagnostics'].flatMap((k) => [...(e[k]?.items || e[k] || [])]);
      throw new Error('alphaTex: ' + (all.map((x) => `line ${x.start?.line}: ${x.message}`).slice(0, 6).join('; ') || e.message));
    }
  } else score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, settings);

  // parseSong generates the performance; look over its shoulder for the bars in playback order
  let gen = null, shift = 0;
  const Generator = class {
    constructor(sc, set, h) { gen = this.g = new at.midi.MidiFileGenerator(sc, set, { ...h, addTickShift(s) { shift = s || 0; h.addTickShift(s); } }); }
    generate() { this.g.generate(); }
    get tickLookup() { return this.g.tickLookup; }
  };
  const song = parseSong({ importer: { ScoreLoader: { loadScoreFromBytes: () => score } }, midi: { MidiFileGenerator: Generator }, Settings: at.Settings }, null, name);
  song.key = Number(score.tracks[0]?.staves[0]?.bars[0]?.keySignature) || 0;      // sharps (+) or flats (-)
  song.parts = partsOf(song);
  const marks = readMarks(score, gen.tickLookup.masterBars, shift, clock(song.tempos));
  for (const p of song.parts) mark(p, marks[p.track] || []);
  return song;
}

/** Seconds of a tick (960 to the quarter) from the tempo map of a song. */
function clock(map) {
  return (tick) => {
    let lo = 0, hi = map.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (map[m].tick <= tick) lo = m; else hi = m - 1; }
    return map[lo].sec + (tick - map[lo].tick) / 960 * 60 / map[lo].bpm;
  };
}

/** Pitched parts, from what sounds: trills, repeats and ties are already worked out there. */
function partsOf(song) {
  const by = new Map();
  for (const e of song.audio.events) {
    if (e.k !== 'on') continue;
    const c = song.audio.channels[e.c];
    if (c.drums) continue;
    if (!by.has(c.track)) by.set(c.track, []);
    by.get(c.track).push({ t: e.t, d: Math.max(0.02, e.end - e.t), m: e.a, v: e.b / 127, ...e.marks });
  }
  return [...by].map(([track, notes]) => {
    notes.sort((a, b) => a.t - b.t || a.m - b.m);
    let voices = 1; const live = [];
    for (const n of notes) {
      for (let i = live.length - 1; i >= 0; i--) if (live[i] <= n.t + 0.03) live.splice(i, 1);
      live.push(n.t + n.d); voices = Math.max(voices, live.length);
    }
    const t = song.tracks[track];
    return { track, name: t.name, program: t.program, tab: t.tab, notes, voices, lo: Math.min(...notes.map((n) => n.m)), hi: Math.max(...notes.map((n) => n.m)) };
  }).sort((a, b) => a.track - b.track);
}

function readMarks(score, bars, shift, sec) {
  let slurs = 0;
  return score.tracks.map((track) => {
    const out = [];
    for (const staff of track.staves) {
      if (staff.isPercussion) continue;
      const tuning = staff.showTablature ? [...staff.tuning].reverse() : [];
      const open = [];
      for (const lb of bars) {
        const bar = staff.bars[lb.masterBar.index];
        if (bar) bar.voices.forEach((voice, vi) => {
          for (const beat of voice.beats) {
            if (!beat.notes.length) continue;
            const t = sec(lb.start + shift + beat.playbackStart), end = sec(lb.start + shift + beat.playbackStart + Math.max(1, beat.playbackDuration));
            const starts = beat.notes.some((n) => n.isSlurOrigin || n.isHammerPullOrigin) || beat.isLegatoOrigin;
            const ends = beat.notes.some((n) => n.isSlurDestination || n.isHammerPullDestination) || beat.isLegatoDestination;
            if (starts && !open[vi]) open[vi] = ++slurs;
            for (const n of beat.notes) {
              const k = { t, m: n.realValue, tie: n.isTieDestination };
              if (lb.masterBar.tripletFeel) k.swung = true;                    // it sounds up to a sixth of a beat later than written
              if (open[vi]) k.slur = open[vi];
              if (n.isStaccato) k.stacc = true;
              if (n.accentuated === 1 || n.accentuated === 2) k.accent = true;
              if (n.accentuated === 3) k.tenuto = true;
              if (n.vibrato || beat.vibrato) k.vib = true;
              if (n.isTrill || n.ornament) k.trill = true;
              if (beat.graceType) k.grace = true;
              if (n.harmonicType) k.harm = true;
              if (n.isDead) k.dead = true;
              if (n.isGhost) k.ghost = true;
              if (beat.pickStroke) k.stroke = beat.pickStroke === 2 ? 'down' : 'up';
              if (n.leftHandFinger >= 1) k.lh = n.leftHandFinger;
              if (tuning.length && n.string > 0) { k.s = n.string - 1; k.fret = n.fret; }
              if (n.bendType && n.bendPoints?.length) k.curve = n.bendPoints.map((p) => [t + (end - t) * p.offset / 60, p.value / 2]);
              if (n.slideOrigin) k.slide = n.slideOrigin.realValue <= n.realValue ? 'up' : 'down';
              out.push(k);
            }
            if (ends && !starts) open[vi] = 0;
          }
        });
      }
    }
    return out.sort((a, b) => a.t - b.t);
  });
}

/** Give each sounding note the marks of the written note it comes from. */
function mark(part, marks) {
  let i = 0;
  for (const n of part.notes) {
    while (i < marks.length && marks[i].t < n.t - 0.5) i++;
    let best = null, near = 9;
    for (let j = i; j < marks.length && marks[j].t < n.t + 0.03; j++) {
      const k = marks[j], far = Math.abs(k.t - n.t);
      if (k.tie || Math.abs(k.m - n.m) % 12) continue;             // (a clef or capo may move it by octaves)
      if (far < near && far < (k.swung ? 0.24 : 0.03)) { near = far; best = k; }
    }
    if (best) { const { t, m, tie, swung, ...rest } = best; if (swung && rest.curve) rest.curve = rest.curve.map(([a, b]) => [a + n.t - t, b]); Object.assign(n, rest); }
  }
}

// ---------------------------------------------------------------- MIDI files
export function readMidi(bytes, name = '') {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const division = v.getUint16(12);
  if (division & 0x8000) throw new Error('This MIDI file counts in film frames, which is not supported.');
  const scale = 960 / division, raw = [], tempo = [], meters = [], sections = [];
  let at = 8 + v.getUint32(4), end = 0, title = '', by = '', key = 0, chunk = 0;
  while (at + 8 <= bytes.length) {
    const id = v.getUint32(at), stop = Math.min(bytes.length, at + 8 + v.getUint32(at + 4));
    let p = at + 8, tick = 0, status = 0, named = '', marks = null;
    at = stop;
    if (id !== 0x4d54726b) continue;
    const vlq = () => { let x = 0, b; do { b = bytes[p++]; x = (x << 7) | (b & 127); } while (b & 128 && p < stop); return x; };
    while (p < stop) {
      tick += vlq() * scale;
      if (bytes[p] & 128) status = bytes[p++];
      if (status === 0xff) {
        const type = bytes[p++], len = vlq(), d = bytes.subarray(p, p + len); p += len; status = 0;
        const text = () => new TextDecoder().decode(d).replace(/\0/g, '').trim();
        if (type === 0x51) tempo.push([tick, 6e7 / ((d[0] << 16) | (d[1] << 8) | d[2])]);
        else if (type === 0x58) meters.push([tick, d[0], 2 ** d[1]]);
        else if (type === 0x59) key = (d[0] << 24) >> 24;
        else if (type === 3) { named ||= text(); if (chunk === 0) title = text(); }
        else if (type === 6) sections.push([tick, text()]);
        else if (type === 1 && d[0] === 108 && text().startsWith('lily {')) { try { marks = JSON.parse(text().slice(5)); } catch (e) { marks = null; } }   // (see ../../../sheetMusic/tools/midi.py)
        else if (type === 1 && /^composer: /i.test(text())) by = text().slice(10);
        else if (type === 0x2f) end = Math.max(end, tick);
      } else if (status === 0xf0 || status === 0xf7) { p += vlq(); status = 0; }
      else {
        const k = status >> 4, ch = status & 15, a = bytes[p++], b = k === 12 || k === 13 ? 0 : bytes[p++];
        raw.push({ tick, chunk, named, ch, k: k === 9 && b ? 'on' : k === 9 || k === 8 ? 'off' : k === 11 ? 'cc' : k === 12 ? 'pc' : k === 14 ? 'pw' : '', a: k === 14 ? a | (b << 7) : a, b });
        if (k === 9 && b && marks) { raw[raw.length - 1].marks = marks; marks = null; }
        end = Math.max(end, tick);
      }
    }
    for (const e of raw) if (e.chunk === chunk) e.named = named;
    chunk++;
  }
  // tempo map, bars
  tempo.sort((a, b) => a[0] - b[0]); meters.sort((a, b) => a[0] - b[0]);
  const tempos = [];
  for (const [tick, bpm] of tempo.length && tempo[0][0] === 0 ? tempo : [[0, tempo[0]?.[0] === 0 ? tempo[0][1] : 120], ...tempo]) {
    const l = tempos[tempos.length - 1];
    if (l && l.tick === tick) { l.bpm = bpm; continue; }
    tempos.push({ tick, bpm, sec: l ? l.sec + (tick - l.tick) / 960 * 60 / l.bpm : 0 });
  }
  const sec = clock(tempos), bars = [];
  for (let tick = 0, n = 1; tick < end - 1 && n < 5000; n++) {
    const m = meters.findLast((x) => x[0] <= tick + 1) || [0, 4, 4], len = m[1] * 3840 / m[2];
    const next = meters.find((x) => x[0] > tick + 1)?.[0] ?? Infinity;
    const to = Math.min(tick + len, next);
    bars.push({ n, t: sec(tick), section: sections.find((s) => s[0] >= tick - 1 && s[0] < to - 1)?.[1] || '' });
    tick = to;
  }
  // one track per chunk and channel that plays notes
  const channels = [], tracks = [], index = new Map(), events = [], live = new Map();
  for (const e of raw) if (e.k === 'on') {
    const id = e.chunk + ':' + e.ch;
    if (index.has(id)) continue;
    index.set(id, channels.length);
    const drums = e.ch === 9, program = raw.find((x) => x.k === 'pc' && x.ch === e.ch && x.chunk === e.chunk)?.a ?? raw.find((x) => x.k === 'pc' && x.ch === e.ch)?.a ?? 0;
    tracks.push({ index: channels.length, name: e.named || (drums ? 'Drums' : `Track ${channels.length + 1}`), drums, program, tab: -1 });
    channels.push({ track: channels.length, ch: e.ch, drums, program, subs: 1, notes: 0 });
  }
  raw.sort((a, b) => a.tick - b.tick || (a.k === 'off' ? 0 : 1) - (b.k === 'off' ? 0 : 1));
  const close = (id, tick) => { const n = live.get(id); if (!n) return; n.end = sec(tick); events.push({ t: Math.max(n.t + 0.02, n.end - 0.004), k: 'off', c: n.c, sub: 0, a: n.a }); live.delete(id); };
  for (const e of raw) {
    const c = index.get(e.chunk + ':' + e.ch), t = sec(e.tick);
    const all = e.k === 'on' || e.k === 'off' ? [c] : [...index].filter(([id]) => +id.split(':')[1] === e.ch).map((x) => x[1]);
    if (c === undefined && !all.length) continue;
    const id = c + ':' + e.a;
    if (e.k === 'off' && c !== undefined) close(id, e.tick);
    else if (e.k === 'on') { close(id, e.tick); const n = { t, end: t, k: 'on', c, sub: 0, a: e.a, b: e.b, marks: e.marks }; channels[c].notes++; live.set(id, n); events.push(n); }
    else if (e.k === 'cc' && ![120, 123].includes(e.a)) for (const i of all) events.push({ t, k: 'cc', c: i, a: e.a, b: e.b });
    else if (e.k === 'pc') for (const i of all) events.push({ t, k: 'pc', c: i, a: e.a });
    else if (e.k === 'pw') for (const i of all) events.push({ t, k: 'pw', c: i, sub: 0, a: e.a });
  }
  for (const id of [...live.keys()]) close(id, end);
  sortEvents(events);
  const song = { title: title && !/^(track|untitled|midi|control)/i.test(title) ? title : name, artist: by, tempo: tempos[0].bpm, duration: Math.max(sec(end), 0.1), bars, tabs: [], audio: { channels, events }, tempos, tracks, key };
  if (!channels.length) throw new Error('No notes in this MIDI file.');
  song.parts = partsOf(song);
  return song;
}

const RANK = { cc: 0, pc: 0, off: 1, pw: 2, on: 3 };
export const sortEvents = (list) => list.sort((a, b) => a.t - b.t || RANK[a.k] - RANK[b.k]);
