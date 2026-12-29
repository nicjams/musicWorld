// The part as scrolling lanes, one per piece of the kit it uses, in the order of drum notation:
// cymbals on top, kick and hi-hat pedal at the bottom. Notes run right to left into the white line.
import { nameOf } from './kit.js';
import { isCymbal } from './sticking.js';

const RANK = { crash: 0, splash: 1, china: 2, hihat: 3, ride: 4, tamb: 5, cowbell: 6, multi: 6.5, block: 7, roto: 8, tom: 9, snare: 10, floor: 11, bongo: 12, conga: 13, kick: 14 };
const PEDAL = 15, NONE = 16;
const HEAD = 24;                                           // room for the bar numbers

export class Lanes {
  constructor(canvas, seek) {
    this.canvas = canvas; this.rows = [];
    canvas.addEventListener('click', (e) => { if (this.scale && e.offsetX >= this.left) seek(this.start + (e.offsetX - this.left) / this.scale); });
  }

  setPart(song, part) {
    this.song = song; this.hits = part.hits;
    const rows = new Map();
    for (const h of part.hits) {
      const key = !h.piece ? 'none' : h.note === 44 ? 'pedal' : h.piece.id;
      if (!rows.has(key)) {
        const p = h.piece;
        rows.set(key, key === 'none' ? { name: 'Not on this kit', rank: NONE } : key === 'pedal' ? { name: 'Hat pedal', rank: PEDAL } : { name: nameOf(p), rank: RANK[p.type] + p.d / 100 + p.x / 1000, cym: isCymbal(p), kick: p.type === 'kick' });
      }
      h.row = rows.get(key);
    }
    this.rows = [...rows.values()].sort((a, b) => a.rank - b.rank);
    this.rows.forEach((r, i) => { r.i = i; });
    // beats: counted from each bar line at the tempo of the moment
    this.beats = [];
    song.bars.forEach((b, i) => {
      const end = song.bars[i + 1]?.t ?? song.duration;
      for (let t = b.t, k = 0; t < end - 0.05 && k < 64; k++) { if (k) this.beats.push(t); t += 60 / (song.tempos.findLast((m) => m.sec <= t + 1e-6)?.bpm || song.tempo || 120); }
    });
  }

  /** The height the lanes would like, in a stage h high. */
  want(h) { return Math.round(Math.min(h * 0.46, HEAD + 10 + this.rows.length * 30)); }

  draw(now, { look, bars, letters, loop, theme, playhead = 0.12 }) {
    const cv = this.canvas, c = cv.getContext('2d'), w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (!w || !h || !this.rows.length) return;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = theme.bg; c.fillRect(0, 0, w, h);
    const left = this.left = Math.min(118, w * 0.22), step = (h - HEAD - 8) / this.rows.length;
    const scale = this.scale = Math.max(120, (w - left) * 0.88 / look),      // a narrow window shows less time, not crowded notes
       start = this.start = now - (w - left) * playhead / scale, end = start + (w - left) / scale;
    const x = (t) => left + (t - start) * scale, y = (i) => HEAD + (i + 0.5) * step;
    const first = (list) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].t < start - 0.2) a = m + 1; else b = m; } return a; };

    c.textBaseline = 'middle'; c.font = `${Math.min(13, step * 0.6)}px "Atkinson Hyperlegible", system-ui`;
    this.rows.forEach((r, i) => {
      if (i % 2 === 0) { c.fillStyle = theme.band; c.fillRect(0, HEAD + i * step, w, step); }
      c.fillStyle = theme.label; c.textAlign = 'right'; c.fillText(r.name, left - 14, y(i), left - 22);
      c.fillStyle = theme.line; c.fillRect(left, y(i), w - left, 1);
    });
    c.save(); c.beginPath(); c.rect(left, 0, w - left, h); c.clip();
    if (loop) { c.fillStyle = 'rgba(129,140,248,.15)'; c.fillRect(x(loop.a), HEAD, (loop.b - loop.a) * scale, h); }
    if (bars) {
      c.fillStyle = theme.line; for (const t of this.beats) if (t > start && t < end) c.fillRect(x(t), HEAD, 1, h - HEAD - 8);
      c.font = '500 11px "JetBrains Mono", monospace'; c.textAlign = 'left';
      for (const b of this.song.bars) if (b.t > start - 1 && b.t < end) { c.fillStyle = theme.bar; c.fillRect(x(b.t), HEAD - 6, 1, h - HEAD - 2); c.fillStyle = theme.label; c.fillText(b.n, x(b.t) + 5, HEAD - 11); }
    }
    c.fillStyle = theme.now; c.fillRect(x(now) - 1, HEAD - 6, 2, h - HEAD - 2);

    const hits = this.hits, R = Math.min(11, step * 0.43);
    c.textAlign = 'center';
    for (let i = first(hits); i < hits.length && hits[i].t < end + 0.1; i++) {
      const n = hits[i], X = x(n.t), Y = y(n.row.i), past = n.t < now, since = now - n.t;
      const color = theme.limbs[n.limb] || theme.label, lit = since >= 0 && since < 0.12 ? 1 - since / 0.12 : 0;
      const ghost = n.v < 0.42, gap = n.next === undefined ? 99 : n.next * scale, r = Math.max(3.5, Math.min(R, gap * 0.62)) * (0.62 + 0.38 * Math.min(1, n.v * 1.15)) * (1 + 0.35 * lit);
      c.globalAlpha = past && !lit ? 0.28 : ghost ? 0.75 : 1;
      c.fillStyle = c.strokeStyle = color; c.lineWidth = Math.max(1.6, r * 0.24); c.lineCap = 'round';
      if (n.row.kick) { c.beginPath(); c.roundRect(X - r * 0.62, Y - r, r * 1.24, r * 2, r * 0.45); c.fill(); }
      else if (n.row.cym || n.row.rank === PEDAL || n.note === 37) {
        const k = r * 0.72;
        c.beginPath(); c.moveTo(X - k, Y - k); c.lineTo(X + k, Y + k); c.moveTo(X + k, Y - k); c.lineTo(X - k, Y + k); c.stroke();
        if (n.note === 46 || n.note === 37 || n.row.rank < 3) { c.lineWidth = Math.max(1.2, r * 0.15); c.beginPath(); c.arc(X, Y, r * 1.12, 0, 7); c.stroke(); }
        if (n.note === 53) { c.beginPath(); c.moveTo(X, Y - r); c.lineTo(X + r, Y); c.lineTo(X, Y + r); c.lineTo(X - r, Y); c.closePath(); c.fill(); }
      } else if (ghost) { c.beginPath(); c.arc(X, Y, r * 0.85, 0, 7); c.stroke(); }
      else { c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); }
      if (letters && n.limb && n.limb.length === 1 && R > 6.5 && gap > R * 1.5) {
        const inside = !n.row.cym && n.note !== 37 && !ghost;
        c.font = `700 ${Math.round(R * (inside ? 1.15 : 1))}px "Atkinson Hyperlegible", system-ui`;
        if (inside) { c.fillStyle = '#141414'; c.fillText(n.limb, X, Y + 0.5); }
        else if (gap > R * 2.7) c.fillText(n.limb, X + R * 1.7, Y + 0.5);
      }
    }
    c.restore(); c.globalAlpha = 1;
  }
}
