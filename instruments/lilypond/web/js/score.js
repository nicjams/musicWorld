// Score loading: LilyPond JSON (from tools/extract.py) or a Standard MIDI file.
// Normalized score: {title, composer, pdf, notes[{t,d,m,h,f,v,s,auto}], bars[{n,t}], duration, range}
// d = how long the key is down; s = how long it sounds, if the pedal holds it longer (else null).

const BLACK_PC = [false, true, false, true, false, false, true, false, true, false, true, false];
const WHITE_IDX = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // pitch class -> index of the white key at/below

export const isBlack = (m) => BLACK_PC[((m % 12) + 12) % 12];

/** Index of the white key at or below MIDI note m (C0 = 0). */
export const whiteIndex = (m) => {
  const oct = Math.floor(m / 12);
  return oct * 7 + WHITE_IDX[m - oct * 12];
};

/** Horizontal center of key m in white-key units: white keys at w+0.5, black keys on the seam. */
export const keyU = (m) => whiteIndex(m) + (isBlack(m) ? 1 : 0.5);

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const noteName = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

function finish(score) {
  const notes = score.notes;
  notes.sort((a, b) => a.t - b.t || a.m - b.m);
  let lo = 127, hi = 0, end = 0, maxD = 0;
  for (const n of notes) {
    lo = Math.min(lo, n.m); hi = Math.max(hi, n.m);
    end = Math.max(end, n.t + n.d); maxD = Math.max(maxD, n.d);
  }
  score.range = notes.length ? { lo, hi } : { lo: 48, hi: 84 };
  score.duration = end;
  score.maxDur = maxD;
  score.hasFingers = notes.some((n) => n.f);
  if (!score.bars || !score.bars.length) score.bars = [{ n: 1, t: 0 }];
  return score;
}

export async function loadScore(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  if (url.toLowerCase().endsWith('.json')) {
    const d = await res.json();
    return finish({
      title: d.title, composer: d.composer || '', pdf: d.pdf ? new URL(d.pdf, new URL(url, location.href)).href : null,
      notes: d.notes.map((n) => ({ t: n.t, d: n.d, m: n.m, h: n.h, f: n.f || null, v: n.v ?? 0.7, s: n.s || null })),
      bars: d.bars,
    });
  }
  const name = decodeURIComponent(url.split('/').pop().replace(/\.[^.]+$/, ''));
  return parseMidi(await res.arrayBuffer(), name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
}

// ---------------------------------------------------------------- MIDI ---

export function parseMidi(buf, title = 'MIDI file', options = {}) {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let p = 0;
  const str = (n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p++]); return s; };
  if (str(4) !== 'MThd') throw new Error('Not a MIDI file');
  p += 4;
  const format = dv.getUint16(p); p += 2;
  const ntrk = dv.getUint16(p); p += 2;
  const division = dv.getUint16(p); p += 2;
  if (division & 0x8000) throw new Error('SMPTE-timed MIDI is not supported');
  const ppq = division;
  if (!ppq) throw new Error('Invalid MIDI ticks per quarter note');

  const tempos = [[0, 500000]]; // [tick, µs per quarter]
  const sigs = [[0, 4, 4]];     // [tick, numerator, denominator]
  const tracks = [];
  let lastTick = 0;

  for (let t = 0; t < ntrk && p < u8.length; t++) {
    if (str(4) !== 'MTrk') break;
    const len = dv.getUint32(p); p += 4;
    const end = p + len;
    let tick = 0, status = 0;
    const open = new Map();
    const notes = [];
    let name = '';
    const vlq = () => { let v = 0, b; do { b = u8[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; };
    while (p < end) {
      tick += vlq();
      let b = u8[p];
      if (b & 0x80) { status = b; p++; }
      if (status === 0xff) {
        const type = u8[p++]; const l = vlq();
        if (type === 0x51) tempos.push([tick, (u8[p] << 16) | (u8[p + 1] << 8) | u8[p + 2]]);
        else if (type === 0x58) sigs.push([tick, u8[p], 2 ** u8[p + 1]]);
        else if (type === 0x03) { const s = p; name = String.fromCharCode(...u8.slice(s, s + l)); }
        p += l;
      } else if (status === 0xf0 || status === 0xf7) {
        p += vlq();
      } else {
        const kind = status & 0xf0, ch = status & 0x0f;
        const d1 = u8[p++];
        const d2 = (kind === 0xc0 || kind === 0xd0) ? 0 : u8[p++];
        if (kind === 0x90 && d2 > 0) {
          const k = ch * 128 + d1;
          if (open.has(k)) { const o = open.get(k); notes.push({ tick: o.tick, end: tick, m: d1, v: o.v }); }
          open.set(k, { tick, v: d2 / 127 });
        } else if (kind === 0x80 || kind === 0x90) {
          const k = ch * 128 + d1;
          const o = open.get(k);
          if (o) { notes.push({ tick: o.tick, end: tick, m: d1, v: o.v }); open.delete(k); }
        }
      }
    }
    for (const [k, o] of open) notes.push({ tick: o.tick, end: Math.max(tick, o.tick + ppq / 4), m: k % 128, v: o.v });
    lastTick = Math.max(lastTick, tick);
    p = end;
    if (notes.length) tracks.push({ name, notes });
  }

  // tick -> seconds through the tempo map
  tempos.sort((a, b) => a[0] - b[0]);
  const segs = [];
  let sec = 0;
  for (let i = 0; i < tempos.length; i++) {
    if (i > 0) sec += ((tempos[i][0] - tempos[i - 1][0]) * tempos[i - 1][1]) / ppq / 1e6;
    segs.push({ tick: tempos[i][0], sec, us: tempos[i][1] });
  }
  const toSec = (tick) => {
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (segs[mid].tick <= tick) lo = mid; else hi = mid - 1; }
    return segs[lo].sec + ((tick - segs[lo].tick) * segs[lo].us) / ppq / 1e6;
  };

  // hands: two note tracks -> higher one is the right hand; otherwise split at middle C
  const mean = (tr) => tr.notes.reduce((s, n) => s + n.m, 0) / tr.notes.length;
  let handOf;
  if (tracks.length === 2) {
    const rIdx = mean(tracks[0]) >= mean(tracks[1]) ? 0 : 1;
    handOf = (ti) => (ti === rIdx ? 'R' : 'L');
  } else {
    handOf = null;
  }
  const notes = [];
  tracks.forEach((tr, ti) => {
    for (const n of tr.notes) {
      const convert = options.beats ? (tick) => tick / ppq : toSec;
      const t = convert(n.tick), e = convert(n.end);
      notes.push({ t, d: Math.max(options.beats ? 1 / ppq : 0.04, e - t), m: n.m, h: handOf ? handOf(ti) : (n.m >= 60 ? 'R' : 'L'), f: null, v: Math.max(0.25, n.v) });
    }
  });

  // bar lines from the time-signature map
  sigs.sort((a, b) => a[0] - b[0]);
  const bars = [];
  let barNo = 1;
  for (let i = 0; i < sigs.length; i++) {
    const [t0, num, den] = sigs[i];
    const next = i + 1 < sigs.length ? sigs[i + 1][0] : lastTick + 1;
    const barTicks = (num * 4 * ppq) / den;
    for (let tk = t0; tk < next && bars.length < 2000; tk += barTicks) bars.push({ n: barNo++, t: options.beats ? tk / ppq : toSec(tk) });
  }
  return finish({ title, composer: '', pdf: null, notes, bars });
}
