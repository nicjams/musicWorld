// Guitar Pro file -> song. alphaTab (in the local vendor directory) reads every Guitar Pro format
// (.gp3 .gp4 .gp5 .gpx .gp) and expands repeats, tempo changes and playing techniques into a
// playback timeline; this module turns that into what the player needs:
//
//   song.tabs   one entry per fretted-instrument track: notes with string, fret and time
//   song.audio  MIDI-like events for every track (notes, bends, program and controller changes)
//   song.bars   bar starts in playback order (a repeated bar appears again with its number)
//
// Times are seconds at the written tempo. Strings are numbered from 0, the lowest-pitched.

export const VENDOR = new URL('../../../../vendor/', import.meta.url);
export const loadAlphaTab = () => import(new URL('alphatab.core.min.js', VENDOR).href);

const PPQ = 960;            // alphaTab's ticks per quarter note
const BEND_VOICES = 6;      // synth channels given to a track whose notes bend independently
const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** Parse the bytes of a Guitar Pro file. `at` is the alphaTab module. */
export function parseSong(at, bytes, fallbackTitle = '') {
  const score = at.importer.ScoreLoader.loadScoreFromBytes(bytes);

  // ---- 1. let alphaTab generate the performance, and collect it
  const raw = [];          // { tick, k, track, ch, a, b, len }
  const tempos = [];
  let endTick = 0, tickShift = 0;
  const handler = {
    addTimeSignature() {}, addMetronome() {}, addRest() {},
    addTickShift(shift) { tickShift = shift || 0; },
    finishTrack(track, tick) { endTick = Math.max(endTick, tick); },
    addTempo(tick, bpm) { tempos.push([tick, bpm]); },
    addControlChange(track, tick, ch, cc, value) { raw.push({ tick, k: 'cc', track, ch, a: cc, b: value }); },
    addProgramChange(track, tick, ch, program) { raw.push({ tick, k: 'pc', track, ch, a: program }); },
    addNote(track, tick, len, key, vel, ch) { raw.push({ tick, k: 'on', track, ch, a: key, b: vel, len }); },
    addNoteBend(track, tick, ch, key, value) { raw.push({ tick, k: 'nb', track, ch, a: key, b: value }); },
    addBend(track, tick, ch, value) { raw.push({ tick, k: 'pb', track, ch, a: value }); },
  };
  const gen = new at.midi.MidiFileGenerator(score, new at.Settings(), handler);
  gen.generate();

  // ---- 2. ticks -> seconds through the tempo map
  tempos.sort((a, b) => a[0] - b[0]);
  const map = [];           // { tick, sec, bpm }: the last tempo given at a tick wins
  for (const [tick, bpm] of tempos) {
    if (!(bpm > 0)) continue;
    const last = map[map.length - 1];
    if (last && last.tick === tick) { last.bpm = bpm; continue; }
    const sec = last ? last.sec + (tick - last.tick) / PPQ * 60 / last.bpm : 0;
    map.push({ tick, sec, bpm });
  }
  if (!map.length || map[0].tick > 0) map.unshift({ tick: 0, sec: 0, bpm: score.tempo || 120 });
  const sec = (tick) => {
    let lo = 0, hi = map.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (map[mid].tick <= tick) lo = mid; else hi = mid - 1; }
    const m = map[lo];
    return m.sec + (tick - m.tick) / PPQ * 60 / m.bpm;
  };

  // ---- 3. audio events
  const audio = buildAudio(score, raw, sec);

  // ---- 4. bars and tab tracks, in playback order (repeats unrolled by alphaTab's tick lookup)
  const lookup = gen.tickLookup.masterBars;
  const bars = lookup.map((b) => ({ n: b.masterBar.index + 1, t: sec(b.start + tickShift),
    section: b.masterBar.section?.text || b.masterBar.section?.marker || '' }));
  const tabs = [];
  for (const track of score.tracks) {
    const staff = track.staves[0];
    if (!staff || staff.isPercussion || !staff.showTablature) continue;
    const tuning = [...staff.tuning].reverse();          // low string first
    if (tuning.length < 4 || tuning.length > 8 || tuning.some((m) => !(m > 0))) continue;
    const capo = staff.capo || 0;
    const notes = [];
    const lastOnString = new Array(tuning.length).fill(null);
    for (const lb of lookup) {
      const bar = staff.bars[lb.masterBar.index];
      if (!bar) continue;
      for (const voice of bar.voices) {
        for (const beat of voice.beats) {
          if (!beat.notes.length) continue;
          const tick = lb.start + tickShift + beat.playbackStart;
          const t = sec(tick), end = sec(tick + Math.max(1, beat.playbackDuration));
          for (const n of beat.notes) {
            const s = n.string - 1;                        // alphaTab: string 1 is the lowest
            if (s < 0 || s >= tuning.length) continue;
            const prev = lastOnString[s];
            // the bend's course over the note: [time, semitones]
            const curve = n.bendType && n.bendPoints && n.bendPoints.length
              ? n.bendPoints.map((p) => [t + (end - t) * p.offset / 60, p.value / 2]) : [];
            if (n.isTieDestination && prev) {
              prev.d = Math.max(prev.d, end - prev.t);
              if (curve.length) prev.curve = [...(prev.curve || []), ...curve];
              if (n.vibrato || beat.vibrato) prev.vib = true;
              continue;
            }
            const note = {
              t, d: end - t, s, fret: n.fret, pos: n.fret > 0 ? n.fret + capo : capo,   // pos: where on the neck
              open: n.fret === 0, m: tuning[s] + capo + n.fret, lh: n.leftHandFinger >= 1 ? n.leftHandFinger : 0,
              ring: !!(n.isLetRing || beat.isLetRing),
            };
            if (n.isDead) note.dead = true;
            if (n.isGhost) note.ghost = true;
            if (n.isPalmMute || beat.isPalmMute) note.pm = true;
            if (n.harmonicType) note.harm = true;
            if (n.vibrato || beat.vibrato) note.vib = true;
            if (n.hammerPullOrigin) note.legato = n.hammerPullOrigin.fret < n.fret ? 'H' : 'P';
            if (n.slideOrigin) note.slide = n.slideOrigin.fret <= n.fret ? 'up' : 'down';
            if (n.slideInType) note.slideIn = n.slideInType === 1 ? 'below' : 'above';
            if (n.slideOutType >= 3) note.slideOut = n.slideOutType === 3 || n.slideOutType === 6 ? 'up' : 'down';
            if (n.bendType && n.bendPoints && n.bendPoints.length) {
              note.bend = Math.max(...n.bendPoints.map((p) => p.value)) / 4;   // whole tones
              note.curve = curve;
            }
            notes.push(note);
            lastOnString[s] = note;
          }
        }
      }
    }
    if (!notes.length) continue;
    notes.sort((a, b) => a.t - b.t || a.s - b.s);
    tabs.push({
      track: track.index, name: (track.name || `Track ${track.index + 1}`).trim(), tuning, capo,
      strings: tuning.length, bass: tuning.length <= 5 && tuning[0] < 36,
      // the top string is written small when it shares the bottom string's name: E A D G B e
      stringNames: tuning.map((m, i) => (i === tuning.length - 1 && i > 0 && m % 12 === tuning[0] % 12
        ? NOTE_NAMES[m % 12].toLowerCase() : NOTE_NAMES[m % 12])),
      notes, maxPos: Math.max(...notes.map((n) => n.pos)), given: notes.filter((n) => n.lh).length,
    });
  }

  const duration = Math.max(sec(endTick), ...audio.events.slice(-1).map((e) => e.t), 0.1);
  return {
    title: (score.title || '').trim() || fallbackTitle, artist: (score.artist || '').trim(),
    tempo: score.tempo, duration, bars, tabs, audio, tempos: map,
    tracks: score.tracks.map((t) => ({
      index: t.index, name: (t.name || `Track ${t.index + 1}`).trim(),
      drums: !!(t.staves[0] && t.staves[0].isPercussion), program: t.playbackInfo.program,
      tab: tabs.findIndex((x) => x.track === t.index),
    })),
  };
}

/**
 * Turn the generator's events into a flat, time-sorted list for the synth.
 * A "logical channel" is one (track, MIDI channel) pair of the file. A channel whose notes bend
 * independently gets several synth voices ("subs") so each note can carry its own pitch wheel.
 */
function buildAudio(score, raw, sec) {
  const order = { cc: 0, pc: 0, pb: 1, on: 2, nb: 3 };
  raw.sort((a, b) => a.tick - b.tick || order[a.k] - order[b.k]);
  const channels = [];
  const index = new Map();
  const lc = (track, ch) => {
    const key = `${track}:${ch}`;
    if (!index.has(key)) {
      const tr = score.tracks[track];
      index.set(key, channels.length);
      channels.push({ track, ch, drums: ch === 9 || !!(tr && tr.staves[0] && tr.staves[0].isPercussion),
                      program: tr ? tr.playbackInfo.program : 0, subs: 1, notes: 0 });
    }
    return index.get(key);
  };
  for (const e of raw) {
    const c = channels[lc(e.track, e.ch)];
    if (e.k === 'on') c.notes++;
    if (e.k === 'nb' && e.b !== 8192 && !c.drums) c.subs = BEND_VOICES;
  }
  const events = [];
  const state = channels.map((c) => ({ free: new Array(c.subs).fill(-1), wheel: new Array(c.subs).fill(8192), sounding: new Map() }));
  const wheel = (v) => Math.max(0, Math.min(16383, Math.round(v)));
  for (const e of raw) {
    const i = lc(e.track, e.ch), c = channels[i], st = state[i];
    const t = sec(e.tick);
    if (e.k === 'cc') events.push({ t, k: 'cc', c: i, a: e.a, b: e.b });
    else if (e.k === 'pc') events.push({ t, k: 'pc', c: i, a: e.a });
    else if (e.k === 'pb') {
      for (let s = 0; s < c.subs; s++) { st.wheel[s] = wheel(e.a); events.push({ t, k: 'pw', c: i, sub: s, a: st.wheel[s] }); }
    } else if (e.k === 'on') {
      // the voice that has been free the longest (or, if all are busy, the one that frees first)
      let sub = 0;
      for (let s = 1; s < c.subs; s++) if (st.free[s] < st.free[sub]) sub = s;
      const end = e.tick + Math.max(1, e.len);
      st.free[sub] = end;
      if (c.subs > 1 && st.wheel[sub] !== 8192) { st.wheel[sub] = 8192; events.push({ t, k: 'pw', c: i, sub, a: 8192 }); }
      st.sounding.set(e.a, { sub, end });
      events.push({ t, end: sec(end), k: 'on', c: i, sub, a: e.a, b: Math.max(1, Math.min(127, e.b)) });
      events.push({ t: Math.max(t + 0.02, sec(end) - 0.004), k: 'off', c: i, sub, a: e.a });
    } else if (e.k === 'nb' && c.subs > 1) {
      const n = st.sounding.get(e.a);
      if (!n || e.tick > n.end) continue;
      const v = wheel(e.b);
      if (st.wheel[n.sub] === v) continue;
      st.wheel[n.sub] = v;
      events.push({ t, k: 'pw', c: i, sub: n.sub, a: v });
    }
  }
  const rank = { cc: 0, pc: 0, off: 1, pw: 2, on: 3 };
  events.sort((a, b) => a.t - b.t || rank[a.k] - rank[b.k]);
  return { channels, events };
}
