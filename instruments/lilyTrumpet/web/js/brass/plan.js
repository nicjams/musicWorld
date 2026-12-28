// A part -> everything a brass player's page shows and plays: one line of notes, breaths, the partial and the valves (or
// the slide) of each, the lanes and the sound. Pure: the same part and settings give the same plan; runs in node.
//
// The instrument I = { ways(S) -> (note) => [way], change, alone, breath: { longest, easy } (seconds), up(S) (written pitch
//   minus sounding), noun, hands(plan, S) -> { rows, notes } (lanes of the hands), motion(plan, S) (adds what moves), sound(S) -> program }
import { voiceOf, wheel } from '../../../../lilyShell/js/shell.js';
import { articulate, breathe, glides, pressure, sample, topLine } from '../../../../lilyShell/js/breath.js';
import { PARTIAL, cheapest, colorOf, keyUp, noteName, ordinal } from './horn.js';

export const AIR = '#a9d8ff';
const BEND = 12, RATE = 5.3;

/** breathe() of the shell, which gives up on a part that never pauses; then a note is left out wherever the air would be gone. */
function inhale(line, bars, limits) {
  try { return breathe(line, bars, limits); } catch {
    const out = [], keep = []; let from = line[0].t, end = from;
    line.forEach((n, i) => {
      if (n.t - end > 0.4) from = n.t; end = Math.max(end, n.t + n.d); const next = line[i + 1];
      if (n.t - from > limits.easy && next && n.d < 1 && next.t - n.t > 0.12) { out.push(n); from = next.t; } else keep.push(n);
    });
    const r = breathe(keep, bars, limits); return { ...r, left: [...out, ...r.left].sort((a, b) => a.t - b.t) };
  }
}

export function arrange(I, part, S, song) {
  const limits = I.breath, { line, rest } = topLine(part.notes, part.voices); line.forEach((n, i) => { const p = line[i - 1]; if (n.slide && p && !n.slur) n.slur = p.slur ||= 'slide' + i; });   // no breath in the middle of a slide
  const { notes, left, phrases } = inhale(line, song.bars, limits);
  articulate(notes); if (I.slides) I.slides(notes, S); else glides(notes);
  vibrato(notes, S.sing !== false);
  const ways = cheapest(notes, I.ways(S), I.change, I.alone), up = S.pitch === 'concert' ? 0 : I.up(S);
  const plan = { notes: [], rows: [], line: notes, ways, phrases, air: pressure(notes, phrases), up, key: keyUp(song.key || 0, up), limits, rest, left, count: notes.length, dimmed: ways.filter((w) => !w).length };
  plan.name = (m, oct) => noteName(m + plan.up, plan.key, oct);
  slurMarks(notes);
  I.motion(plan, S);
  Object.assign(plan, S.lanes === 'pitch' ? pitchLanes(plan) : partialLanes(I, plan, S), { voice: sound(I, plan, S) });
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`, off = plan.dimmed;
  plan.hint = [
    `${n(phrases.length, 'breath', 'breaths')}, the longest ${Math.max(0, ...phrases.map((p) => p.t1 - p.t0)).toFixed(1)} s.`,
    I.says ? I.says(plan, S) : '',
    rest.length ? `The ${I.noun} plays one note at a time: ${n(rest.length, 'note', 'notes')} under the top line left out.` : '',
    left.length ? `${n(left.length, 'note', 'notes')} dropped to make room for a breath.` : '',
    off ? `${n(off, 'note is', 'notes are')} out of the ${I.noun}’s range.` : '',
  ].filter(Boolean).join(' ');
  return plan;
}

/** Vibrato of the lips and jaw: on both sides of the note, coming in late. { from, depth (semitones) } */
function vibrato(notes, all) {
  for (const n of notes) {
    n.shake = null;
    if (n.d < 0.28 || !(n.vib || (all && n.d > 0.9))) continue;
    n.shake = { from: n.t + (n.vib ? Math.min(0.15, n.d * 0.2) : Math.min(0.6, n.d * 0.42)), depth: n.vib ? 0.24 : 0.14 };
  }
}
export function shakeAt(n, t) {
  if (!n?.shake || t < n.shake.from || t > n.end) return 0;
  const u = t - n.shake.from; return n.shake.depth * Math.min(1, u / 0.4) * Math.min(1, Math.max(0, (n.end - t) / 0.1)) * Math.sin(u * RATE * 2 * Math.PI);
}
/** A slide into n: how far (semitones) it still is from its pitch at t. n.glide = { from, t0, t1 } */
export function glideAt(n, t) { if (!n?.glide || t > n.glide.t1) return 0; const a = n.glide.t0 ?? n.t, x = Math.max(0, (t - a) / (n.glide.t1 - a)); return n.glide.from * (1 - x * x * (3 - 2 * x)); }
export const pitchAt = (n, t) => (n ? (n.curve?.length ? sample(n.curve, Math.min(t, n.end)) : 0) + glideAt(n, t) + shakeAt(n, t) : 0);

// ---------------------------------------------------------------- lanes
const slurMarks = (notes) => { let k = 0; notes.forEach((n, i) => { if (n.slurred) n.group = notes[i - 1].group ||= ++k; else n.group = 0; }); };
const inhales = (plan, row) => plan.phrases.filter((p, i) => i || p.in0 >= 0).map((p) => ({ t: Math.max(0, p.in0), d: p.in1 - Math.max(0, p.in0), row, color: AIR, hollow: true, v: 0.2, air: true }));
const headOf = (plan, n, i, row) => ({ t: n.t, d: Math.max(0.03, n.end - n.t), row, color: plan.ways[i] ? colorOf(plan.ways[i].p) : 0, v: n.v, label: plan.name(n.m), wave: !!n.shake && n.d > 0.35, slur: n.group || undefined, dim: !plan.ways[i], ...(n.accent ? { mark: '>' } : {}) });
const ghosts = (plan, row) => plan.left.map((n) => ({ t: n.t, d: n.d, row: row(n), color: 0, v: n.v, dim: true, label: plan.name(n.m) }));

/** A row per harmonic, with the notes on it, and under them what the hands do. The two together make the pitch. */
function partialLanes(I, plan, S) {
  const used = plan.ways.filter(Boolean).map((w) => w.p); let lo = Math.min(...used, 3), hi = Math.max(...used, 4); if (!used.length) { lo = 2; hi = 6; }
  const list = Object.keys(PARTIAL).map(Number).filter((p) => p >= lo && p <= hi && (used.includes(p) || p < 9 && p !== 7)).reverse();
  const row = (p) => Math.max(0, list.indexOf(p)), open = I.open(S), rows = list.map((p) => ({ name: ordinal(p), sub: noteName(open + PARTIAL[p][0] + plan.up, plan.key) }));
  let near = row(used[0] ?? list[0]); const notes = plan.line.map((n, i) => headOf(plan, n, i, plan.ways[i] ? (near = row(plan.ways[i].p)) : near));
  const at = (t) => { const i = plan.line.findIndex((n) => n.t >= t - 1e-6); return i < 0 || !plan.ways[i] ? 0 : row(plan.ways[i].p); };
  for (const p of inhales(plan, 0)) notes.push({ ...p, row: at(p.t + p.d) });
  notes.push(...ghosts(plan, (n) => at(n.t)));
  const hands = I.hands(plan, S); hands.notes.forEach((n) => { n.row += rows.length; if (n.path) n.path = n.path.map(([t, r]) => [t, r + rows.length]); });
  const all = rows.length + hands.rows.length;
  return { rows: [...rows, ...hands.rows], notes: [...notes, ...hands.notes].sort((a, b) => a.t - b.t || a.row - b.row), laneHeight: all > 12 ? 16.5 : all > 9 ? 21 : 24 };
}
/** A row per pitch; the color says which harmonic. */
function pitchLanes(plan) {
  if (!plan.line.length) return { rows: [], notes: [] };
  let lo = Math.min(...plan.line.map((n) => n.m)) - 1, hi = Math.max(...plan.line.map((n) => n.m)) + 1;
  while (hi - lo < 13) { hi++; if (hi - lo < 13) lo--; }
  const all = hi - lo + 1, tall = Math.max(9, Math.min(20, 330 / all)), white = (m) => [0, 2, 4, 5, 7, 9, 11].includes((m + plan.up) % 12);
  const rows = Array.from({ length: all }, (_, i) => ({ name: all < 22 || white(hi - i) ? plan.name(hi - i) : '' })), row = (m) => hi - m;
  const notes = [...plan.line.map((n, i) => ({ ...headOf(plan, n, i, row(n.m)), ...pathOf(n, row) })), ...[...plan.rest, ...plan.left].filter((n) => n.m >= lo && n.m <= hi).map((n) => ({ t: n.t, d: n.d, row: row(n.m), color: 0, v: n.v, dim: true }))];
  plan.phrases.forEach((p) => { const n = notes.find((x) => !x.dim && Math.abs(x.t - p.t0) < 0.002); if (n) n.mark = '’'; });
  if (tall < 14) for (const n of notes) n.label = '';
  return { rows, notes: notes.sort((a, b) => a.t - b.t || a.row - b.row), laneHeight: tall };
}
function pathOf(n, row) {
  if (!n.curve?.length && !n.glide) return {};
  const still = { ...n, shake: null }, path = []; for (let t = n.t; t < n.end; t += 0.03) path.push([t, row(n.m + pitchAt(still, t))]);
  path.push([n.end, row(n.m + pitchAt(still, n.end - 1e-3))]);
  return path.some((p) => Math.abs(p[1] - path[0][1]) > 0.05) ? { path } : {};
}
/** Lanes for valves: a bar lasts while the valve stays down. A small note says how far its slide is pulled. */
export function valveLanes(names, { trims = [] } = {}) {
  return (plan) => ({
    rows: names.map((name, i) => ({ name, sub: 'V' + (i + 1) })),
    notes: plan.spans.flatMap((list, i) => list.map((s) => {
      const k = trims.indexOf(i), mm = k < 0 ? 0 : Math.max(0, ...(plan.pulls?.[k] || []).filter((q) => q.t > s.t0 - 0.02 && q.t < s.t1).map((q) => q.x));
      return { t: s.t0, d: Math.max(0.03, s.t1 - s.t0 - 0.015), row: i, color: i + 1, v: 0.6, label: i + 1, ...(mm > 3 ? { tag: `slide ${Math.round(mm)} mm` } : {}) };
    })),
  });
}

// ---------------------------------------------------------------- sound
/** The instrument's own MIDI: breath as cc 11, vibrato and slides as the pitch wheel. */
function sound(I, plan, S) {
  const extra = [], notes = plan.line.filter((_, i) => plan.ways[i]); let cc = -1, pw = 8192;
  const put = (t, k, a, b) => extra.push(k === 'cc' ? { t: Math.max(0, t), k, a, b } : { t: Math.max(0, t), k, a });
  const air = (t) => Math.round(18 + 109 * Math.min(1, sample(plan.air, t)) ** 0.85);
  put(0, 'cc', 11, air(0)); put(0, 'pw', 8192);
  plan.air.forEach(([t], i) => {
    const next = plan.air[i + 1], end = next ? next[0] : t + 0.01;
    for (let u = t; u < end - 1e-6; u += 0.03) { const v = air(u); if (Math.abs(v - cc) > (u === t ? 0 : 1)) put(u, 'cc', 11, cc = v); }
  });
  for (const n of notes) {
    if (!(n.shake || n.curve?.length || n.glide || n.lead)) { if (pw !== 8192) put(n.t, 'pw', pw = 8192); continue; }
    for (let t = n.t; t < n.end; t += 0.012) { const v = wheel(pitchAt(n, t) + (n.lead ? n.lead(t) : 0), BEND); if (v !== pw) put(t, 'pw', pw = v); }
  }
  return voiceOf(notes.map((n, i) => ({ t: n.t, d: n.end - n.t, m: n.m, v: 0.5 + 0.45 * (n.v ?? 0.7), over: notes[i + 1]?.slurred ? 0.025 : 0 })), { program: I.sound(S), bend: BEND, extra, reverb: 54, volume: 104 });
}

// ---------------------------------------------------------------- what happens at a moment
/** The number of the last thing in `list` that began at or before t; -1 before the first. */
export function lastAt(list, t, key = 't') { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m][key] <= t) a = m + 1; else b = m; } return a - 1; }
/** { i, n, way, sounding, air, pitch, inhale: 0..1, full (lungs), lips: { gap, wide, buzz } } at t. */
export function moment(plan, t) {
  const i = lastAt(plan.line, t), n = plan.line[i], sounding = !!n && t < n.end && !!plan.ways[i], P = plan.phrases, k = lastAt(P, t, 'in1') + 1;
  const p = P[k], q = P[k - 1], inhale = p && t >= p.in0 && t < p.in1 ? (t - p.in0) / (p.in1 - p.in0) : 0;
  const used = (x) => Math.min(0.9, (x.t1 - x.t0) / (plan.limits.longest * 1.05)), full = inhale ? 1 - (q ? used(q) : 0.4) * (1 - inhale) : q ? 1 - used(q) * Math.min(1, Math.max(0, (t - q.t0) / Math.max(0.1, q.t1 - q.t0))) : 0.6;
  return { i, n, way: plan.ways[i], sounding, air: sample(plan.air, t), pitch: sounding ? pitchAt(n, t) : 0, inhale, full, phrase: k - 1 };
}
