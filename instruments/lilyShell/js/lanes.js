// Scrolling lanes above the instrument: notes run right to left into the "now" line. What a lane is (a
// string, a hole, a pitch) is up to the instrument.
//
//   rows:  [{ name, sub }] from top to bottom
//   notes: sorted by t, each { t, d, row (index; may be a fraction), label, color (index into theme.colors, or
//          a CSS #rrggbb), v (0..1 loudness), and optionally tag (small text above), mark ('down' | 'up' bow or
//          arrow, or any short text, above the note), path ([[time, row]...] when the pitch travels),
//          wave (vibrato), hollow, dim (cannot be played), slur (notes sharing this number get an arc) }
import { Sparks } from '../../lilypond/web/js/sparks.js';

const HEAD = 26;
export const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const rgba = (h, a) => `rgba(${rgb(h)},${a})`;
export const mixed = (h, to, k) => `rgb(${rgb(h).map((x, i) => Math.round(x + (to[i] - x) * k))})`;

export class Lanes {
  constructor(canvas, seek) {
    this.canvas = canvas; this.rows = []; this.notes = []; this.sparks = new Sparks(); this.last = null; this.long = 1;
    canvas.addEventListener('click', (e) => { if (this.scale && e.offsetX >= this.left) seek(Math.max(0, this.start + (e.offsetX - this.left) / this.scale)); });
  }

  set(song, plan) {
    this.song = song; this.rows = plan.rows || []; this.notes = plan.notes || []; this.last = null; this.sparks.clear();
    this.gap = plan.laneHeight || 30;
    this.long = Math.min(20, this.notes.reduce((m, n) => Math.max(m, n.d), 0.2));
    const next = new Map();
    for (let i = this.notes.length - 1; i >= 0; i--) { const n = this.notes[i], k = Math.round(n.row); n.nextT = next.get(k) ?? Infinity; next.set(k, n.t); }
    this.beats = [];
    song.bars.forEach((b, i) => {
      const end = song.bars[i + 1]?.t ?? song.duration;
      for (let t = b.t, k = 0; t < end - 0.05 && k < 64; k++) { if (k) this.beats.push(t); t += 60 / (song.tempos.findLast((m) => m.sec <= t + 1e-6)?.bpm || 120); }
    });
  }

  want(h) { return this.rows.length ? Math.round(Math.min(h * 0.44, HEAD + 14 + this.rows.length * this.gap)) : 0; }

  draw(now, { look, bars, labels, effects, loop, theme }) {
    const cv = this.canvas, c = cv.getContext('2d'), w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h || !this.rows.length) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = theme.bg; c.fillRect(0, 0, w, h);
    const left = this.left = Math.min(104, w * 0.18), step = (h - HEAD - 10) / this.rows.length;
    const scale = this.scale = Math.max(90, (w - left) * 0.88 / look), start = this.start = now - (w - left) * 0.12 / scale, end = start + (w - left) / scale;
    const x = (t) => left + (t - start) * scale, y = (r) => HEAD + (r + 0.5) * step, X0 = x(now);
    const color = (n) => (typeof n.color === 'string' ? n.color : theme.colors[n.color ?? 0] || theme.colors[0]);
    const wall = performance.now(), was = this.last, dt = was ? Math.min(0.05, (wall - was.wall) / 1000) : 0;
    const on = was && now > was.now && now - was.now < 0.4;
    if (was && (now < was.now - 1e-4 || now - was.now > 0.5)) this.sparks.clear();
    this.last = { now, wall };

    c.textBaseline = 'middle';
    this.rows.forEach((r, i) => {
      if (i % 2 === 0) { c.fillStyle = theme.band; c.fillRect(0, HEAD + i * step, w, step); }
      c.fillStyle = theme.line; c.fillRect(left, Math.round(y(i)), w - left, 1);
      if (!r.name) return;
      c.textAlign = 'right'; c.fillStyle = theme.label;
      c.font = `700 ${Math.max(9, Math.min(14, step * 0.56))}px "Atkinson Hyperlegible", system-ui`; c.fillText(r.name, left - (r.sub ? 44 : 16), y(i) + 0.5, left - 22);
      if (r.sub) { c.globalAlpha = 0.65; c.font = `500 ${Math.max(8, Math.min(11, step * 0.42))}px "JetBrains Mono", monospace`; c.fillText(r.sub, left - 14, y(i) + 0.5, 30); c.globalAlpha = 1; }
    });
    c.save(); c.beginPath(); c.rect(left, 0, w - left, h); c.clip();
    if (loop) { c.fillStyle = 'rgba(129,140,248,.15)'; c.fillRect(x(loop.a), HEAD, (loop.b - loop.a) * scale, h); }
    if (bars) {
      c.fillStyle = theme.line; for (const t of this.beats) if (t > start && t < end) c.fillRect(x(t), HEAD, 1, h - HEAD - 10);
      c.font = '500 11px "JetBrains Mono", monospace'; c.textAlign = 'left';
      for (const b of this.song.bars) if (b.t > start - 1 && b.t < end) { c.fillStyle = theme.bar; c.fillRect(x(b.t), HEAD - 6, 1, h - HEAD - 4); c.fillStyle = theme.label; c.fillText(b.n, x(b.t) + 5, HEAD - 12); }
    }
    const list = this.notes, H = Math.min(26, step * 0.74), seen = [];
    let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].t < start - this.long - 0.1) a = m + 1; else b = m; }
    for (let i = a; i < list.length && list[i].t < end + 0.1; i++) if (list[i].t + list[i].d > start - 0.1) seen.push(list[i]);
    // slurs, behind the notes
    const slurs = new Map();
    for (const n of seen) if (n.slur) { const s = slurs.get(n.slur); if (s) s.push(n); else slurs.set(n.slur, [n]); }
    c.lineWidth = 1.5; c.strokeStyle = theme.label;
    for (const s of slurs.values()) {
      if (s.length < 2) continue;
      const p = s[0], q = s[s.length - 1], top = Math.min(...s.map((n) => y(n.row))) - H * 0.72, xa = x(p.t) + 6, xb = x(q.t) + 8;
      c.globalAlpha = q.t + q.d < now ? 0.25 : 0.7;
      c.beginPath(); c.moveTo(xa, y(p.row) - H * 0.56); c.bezierCurveTo(xa + (xb - xa) * 0.2, top - 7, xb - (xb - xa) * 0.2, top - 7, xb, y(q.row) - H * 0.56); c.stroke();
    }
    c.globalAlpha = 1;
    for (const n of seen) {
      const xa = x(n.t), room = (n.nextT - n.t) * scale - 1.5, wid = Math.max(Math.min(H, Math.max(5, room)), n.d * scale - 2.5), Y = y(n.row), col = color(n);
      const live = n.t <= now && now < n.t + n.d, past = now >= n.t + n.d;
      c.globalAlpha = past ? 0.3 : n.dim ? 0.45 : 1;
      if (effects && live) { c.shadowColor = col; c.shadowBlur = 16; }
      if (n.path && n.path.length > 1) {                       // a pitch that travels: a ribbon through the rows
        c.strokeStyle = col; c.lineWidth = H * 0.62; c.lineCap = c.lineJoin = 'round';
        c.beginPath(); n.path.forEach(([t, r], k) => (k ? c.lineTo(x(t), y(r)) : c.moveTo(xa + H * 0.31, y(r)))); c.stroke();
      } else {
        const g = c.createLinearGradient(0, Y - H / 2, 0, Y + H / 2);
        g.addColorStop(0, mixed(col, [255, 255, 255], live ? 0.5 : 0.2)); g.addColorStop(1, mixed(col, live ? [255, 255, 255] : [0, 0, 0], 0.12));
        c.beginPath(); c.roundRect(xa, Y - H / 2, wid, H, Math.min(H / 2, 9, wid / 2));
        if (n.hollow) { c.fillStyle = rgba(col, live ? 0.4 : 0.16); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); }
        else { c.fillStyle = g; c.fill(); }
      }
      c.shadowBlur = 0;
      if (n.wave && n.d > 0.2) {
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.3; c.beginPath();
        for (let X = xa + H; X < xa + wid - 4; X += 2) { const q = Y + Math.sin((X - xa) * 0.55) * H * 0.13; X === xa + H ? c.moveTo(X, q) : c.lineTo(X, q); }
        c.stroke();
      }
      const wide = Math.min(wid, H * 1.6);
      if (labels && n.label !== undefined && n.label !== '' && wid > 7) {
        const text = String(n.label);
        c.fillStyle = n.hollow ? '#fff' : '#140a06'; c.textAlign = 'center';
        c.font = `700 ${Math.max(8, Math.round(H * Math.min(0.66, 0.9 * wide / H / Math.max(1, text.length * 0.62))))}px "JetBrains Mono", monospace`;
        c.fillText(text, xa + Math.min(wide, H * (text.length > 2 ? 1.6 : text.length > 1 ? 1.3 : 1)) / 2, Y + 0.5, Math.max(6, wid - 3));
      }
      if (n.mark || n.tag) {
        c.strokeStyle = c.fillStyle = past ? theme.label : rgba('#ffffff', 0.85); c.lineWidth = 1.6; c.lineCap = 'butt';
        const mx = xa + 5, my = Y - H / 2 - 3, r = Math.max(3, Math.min(4.5, step * 0.16));
        let after = xa + 1;
        if (n.mark === 'down') { c.beginPath(); c.moveTo(mx - r, my); c.lineTo(mx - r, my - r * 1.7); c.lineTo(mx + r, my - r * 1.7); c.lineTo(mx + r, my); c.stroke(); c.fillRect(mx - r - 0.8, my - r * 1.7 - 1, 2 * r + 1.6, 2.4); after += 13; }
        else if (n.mark === 'up') { c.beginPath(); c.moveTo(mx - r, my - r * 2); c.lineTo(mx, my); c.lineTo(mx + r, my - r * 2); c.stroke(); after += 13; }
        const text = [n.mark && !['down', 'up'].includes(n.mark) ? n.mark : '', n.tag || ''].filter(Boolean).join(' ');
        if (text) { c.font = `700 ${Math.max(9, Math.min(12, step * 0.38))}px "JetBrains Mono", monospace`; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(text, after, my + 2); c.textBaseline = 'middle'; }
      }
      c.globalAlpha = 1;
      if (effects && on && !n.dim) {
        const Yn = n.path ? y(rowAt(n.path, now)) : Y;
        if (n.t > was.now && n.t <= now) this.sparks.burst(X0, Yn, col, H * 0.9, H * 0.5);
        if (live) this.sparks.emit(X0, Yn, col, H * 0.9, H * 0.5, dt, 0.25 + 0.4 * (n.v ?? 0.6));
      }
    }
    c.fillStyle = theme.now; c.shadowColor = theme.glow; c.shadowBlur = 10; c.fillRect(X0 - 1, HEAD - 6, 2, h - HEAD - 4); c.shadowBlur = 0;
    this.sparks.step(dt, H * 0.9); if (effects) this.sparks.draw(c);
    c.restore();
  }
}
/** Where a travelling note is at time t. */
export function rowAt(path, t) {
  let i = 0; while (i + 2 < path.length && path[i + 1][0] <= t) i++;
  const [a, ra] = path[i], [b, rb] = path[i + 1] || path[i];
  return b <= a ? rb : ra + (rb - ra) * Math.min(1, Math.max(0, (t - a) / (b - a)));
}
