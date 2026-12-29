// Canvas renderer: falling notes above a keyboard, sparks over sounding notes, and optional
// simulated hands on the keys.
import { isBlack, whiteIndex, keyU, noteName } from './score.js';
import { buildHands, drawHand, drawFingerLabels } from './hands.js';
import { Hands3D } from './hands3d.js';
import { Sparks } from './sparks.js';

// Ember follows the Rousseau videos (black stage, glowing ember notes); Ocean is the cooler look.
export const THEMES = {
  ember: {
    R: '#ff4a36', L: '#ffb23e', Rb: '#d8183c', Lb: '#e46a12', bg: ['#000000', '#070303'], under: '#000000', felt: '#2a0606',
    guide: 'rgba(255,255,255,.085)', guideSoft: 'rgba(255,255,255,0)', bar: 'rgba(255,255,255,.10)',
    barText: 'rgba(255,255,255,.32)', strike: '#ff5a3c',
  },
  ocean: {
    R: '#8f9bff', L: '#2bd4bd', Rb: '#5560e8', Lb: '#109a8a', bg: ['#0a0e1d', '#141a35'], under: '#0a0d1b', felt: '#161b38',
    guide: 'rgba(160,175,255,.16)', guideSoft: 'rgba(160,175,255,.06)', bar: 'rgba(160,175,255,.22)',
    barText: 'rgba(190,200,255,.45)', strike: '#818cf8',
  },
};

const MAX_W = 30;     // widest a white key may get, so hands keep a believable size
const KEY_H = 5;      // keyboard height in white-key widths
const PALM_H = 3.6;   // room under the keyboard for palms and wrists
const FOLLOW_W = 24;  // white-key width Follow mode aims for
const NOTE_W = { white: 0.86, black: 0.5 };   // falling-note widths, in white keys

const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (hex, to, a) => { const c = rgbOf(hex).map((v) => Math.round(v + (to - v) * a)); return `rgb(${c[0]},${c[1]},${c[2]})`; };
const lighten = (hex, a) => mix(hex, 255, a);
const darken = (hex, a) => mix(hex, 0, a);
const rgba = (hex, a) => { const c = rgbOf(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

export class Stage {
  constructor(canvas, { compact = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.layer = document.createElement('canvas').getContext('2d');   // hands are composed here
    this.opts = {
      hands: true, numbers: true, names: false, bars: true, effects: true, theme: 'ember',
      show: { R: true, L: true }, range: 'fit', lookahead: 3,
    };
    this.follow = null;   // in Follow mode: { n, min, max } in white-key units
    this.panAt = null;    // last (song time, wall time) the pan was eased at
    this.score = null;
    this.hands = null;
    this.sparks = new Sparks();
    this.hands3d = compact ? null : new Hands3D();   // loads the hand models; 2D hands are drawn until then
    this.last = null;     // { now, wall } of the previous frame
    if (compact) {
      this.setOptsForRoll(canvas);
      return;
    }
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }

  // Standalone, fixed-size canvas for a live part above a player.
  setOptsForRoll(canvas) {
    Object.assign(this.opts, { hands: false, numbers: false, effects: false, bars: false, lookahead: 1 });
    this.dpr = 2;
    this.w = canvas.width / this.dpr;
    this.h = canvas.height / this.dpr;
  }

  get theme() { return THEMES[this.opts.theme] || THEMES.ember; }
  setScore(score) { this.score = score; this.hands = buildHands(score); this.sparks.clear(); this.layout(); }
  refreshHands() { if (this.score) this.hands = buildHands(this.score); }
  setOpts(o) { Object.assign(this.opts, o); this.layout(); }

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(200, Math.floor(r.width));
    this.h = Math.max(200, Math.floor(r.height));
    this.canvas.width = this.layer.canvas.width = this.w * this.dpr;
    this.canvas.height = this.layer.canvas.height = this.h * this.dpr;
    this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
    this.layout();
  }

  layout() {
    const { w, h } = this;
    let lo = 21, hi = 108;
    this.follow = null;
    if (this.opts.range !== 'all' && this.score) {
      lo = this.score.range.lo - 2; hi = this.score.range.hi + 2;
      const minWhite = Math.ceil(w / MAX_W);
      // widen symmetrically until enough keys are shown, staying inside the 88
      const white = () => whiteIndex(hi + (isBlack(hi) ? 1 : 0)) - whiteIndex(lo) + 1;
      let flip = 0;
      while (white() < minWhite && (lo > 21 || hi < 108)) {
        if ((flip++ % 2 === 0 && lo > 21) || hi >= 108) lo--; else hi++;
      }
    }
    lo = Math.max(21, lo); hi = Math.min(108, hi);
    while (isBlack(lo)) lo--;
    while (isBlack(hi)) hi++;
    this.lo = lo; this.hi = hi;
    this.uLo = whiteIndex(lo);
    this.nWhite = whiteIndex(hi) - this.uLo + 1;
    // Follow: if the piece needs small keys, show a window of comfortable keys and pan it
    if (this.opts.range === 'follow' && this.score) {
      const n = Math.max(Math.ceil(w / MAX_W), 15, Math.round(w / FOLLOW_W));
      if (n < this.nWhite) {
        this.follow = { n, min: this.uLo, max: this.uLo + this.nWhite - n };
        this.nWhite = n;
        this.panAt = null;
      }
    }
    const W = this.W = w / this.nWhite;
    this.K = KEY_H * W;
    const below = this.opts.hands ? PALM_H * W : W * 0.35;
    this.kbTop = Math.max(60, h - this.K - below);
  }

  X(u) { return (u - this.uLo) * this.W; }

  /** Index of the first note starting at or after t. */
  firstNote(t) {
    const notes = this.score.notes;
    let lo = 0, hi = notes.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (notes[mid].t < t) lo = mid + 1; else hi = mid; }
    return lo;
  }

  /** Follow mode: center the window on the notes sounding now or arriving in the next seconds. */
  pan(now) {
    const F = this.follow;
    if (!F) return;
    const notes = this.score.notes, ahead = Math.min(this.opts.lookahead, 2.5);
    let lo = Infinity, hi = -Infinity;
    for (let i = this.firstNote(now - this.score.maxDur - 0.1); i < notes.length && notes[i].t <= now + ahead; i++) {
      const n = notes[i];
      if (!this.opts.show[n.h] || n.t + n.d < now - 0.2) continue;
      const u = keyU(n.m); lo = Math.min(lo, u); hi = Math.max(hi, u);
    }
    let target = this.panTarget ?? F.min;
    if (lo <= hi) target = (lo + hi) / 2 - F.n / 2;
    target = this.panTarget = Math.min(F.max, Math.max(F.min, target));
    const wall = performance.now();
    if (!this.panAt || Math.abs(now - this.panAt.t) > 1) this.uLo = target;   // first frame or a seek: jump
    else this.uLo += (target - this.uLo) * (1 - Math.exp(-(wall - this.panAt.wall) / 450));
    this.panAt = { t: now, wall };
  }

  draw(now) {
    const { ctx, w, h, opts } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!this.score) return;
    this.pan(now);
    const { W, K, kbTop } = this;
    const th = this.theme;
    const fx = opts.effects;

    // frame timing: wall-clock for particle physics, song time for what was struck
    const wall = performance.now();
    const prev = this.last;
    const dtw = prev ? Math.min(0.05, (wall - prev.wall) / 1000) : 0;
    const jumped = !prev || now < prev.now - 1e-4 || now - prev.now > 0.5;
    if (jumped) this.sparks.clear();
    const advancing = !jumped && now > prev.now;
    this.last = { now, wall };

    // ---- stage background and octave guides
    const bg = ctx.createLinearGradient(0, 0, 0, kbTop);
    bg.addColorStop(0, th.bg[0]); bg.addColorStop(1, th.bg[1]);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (let m = this.lo; m <= this.hi; m++) {
      if (m % 12 === 0 || m % 12 === 5) {
        const x = Math.round(this.X(whiteIndex(m))) + 0.5;
        if (x < 0 || x > w) continue;
        ctx.strokeStyle = m % 12 === 0 ? th.guide : th.guideSoft;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, kbTop); ctx.stroke();
      }
    }

    const pps = kbTop / opts.lookahead;
    const yOf = (t) => kbTop - (t - now) * pps;

    // ---- bar lines
    if (opts.bars) {
      ctx.font = `500 ${Math.max(10, Math.min(W * 0.42, 13))}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'bottom'; ctx.textAlign = 'left';
      for (const b of this.score.bars) {
        const y = yOf(b.t);
        if (y < -4 || y > kbTop) continue;
        ctx.strokeStyle = th.bar;
        ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(w, Math.round(y) + 0.5); ctx.stroke();
        ctx.fillStyle = th.barText;
        ctx.fillText(String(b.n), 8, y - 3);
      }
    }

    // ---- collect visible notes; strike and sustain events feed the sparks
    const notes = this.score.notes;
    const visible = [], active = new Map();
    for (let i = this.firstNote(now - this.score.maxDur - 0.1); i < notes.length; i++) {
      const n = notes[i];
      if (n.t > now + opts.lookahead) break;
      if (!opts.show[n.h]) continue;
      if (yOf(n.t + n.d) >= kbTop) continue;
      visible.push(n);
      const on = n.t <= now && now < n.t + n.d;
      if (on) active.set(n.m, n);
      if (fx && advancing) {
        const x = this.X(keyU(n.m)), bw = W * (isBlack(n.m) ? NOTE_W.black : NOTE_W.white);
        const col = th[n.h];
        if (n.t > prev.now && n.t <= now) this.sparks.burst(x, kbTop, col, W, bw);
        if (on) this.sparks.emit(x, kbTop, col, W, bw, dtw, n.t + n.d - now < 0.15 ? 0.3 : 1);
      }
    }

    // light columns rising from sounding keys
    if (fx && active.size) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const n of active.values()) {
        const x = this.X(keyU(n.m)), bw = W * 1.3, col = th[n.h];
        const g = ctx.createLinearGradient(0, kbTop, 0, kbTop - 4.5 * W);
        g.addColorStop(0, rgba(col, 0.32)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.fillRect(x - bw / 2, kbTop - 4.5 * W, bw, 4.5 * W);
      }
      ctx.restore();
    }

    // ---- notes: white-key notes first, black-key notes (narrower, darker, rimmed) on top
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, kbTop); ctx.clip();
    const fs = Math.max(9, Math.min(W * 0.5, 15));
    for (const black of [false, true]) {
      for (const n of visible) {
        if (isBlack(n.m) !== black) continue;
        const yb = yOf(n.t), yt = yOf(n.t + n.d);
        const on = n.t <= now && now < n.t + n.d;
        const bw = W * (black ? NOTE_W.black : NOTE_W.white);
        const x = this.X(keyU(n.m)) - bw / 2;
        if (x > w || x + bw < 0) continue;
        const top = Math.max(yt, -20), hgt = Math.max(5, Math.min(yb, kbTop + 8) - top - 1.5);
        const col = th[n.h + (black ? 'b' : '')];
        const r = Math.min(bw * 0.3, hgt / 2, 8);
        const grad = ctx.createLinearGradient(x, 0, x + bw, 0);   // rounded, lit from the middle
        grad.addColorStop(0, darken(col, 0.15));
        grad.addColorStop(0.5, lighten(col, on ? 0.5 : 0.25));
        grad.addColorStop(1, darken(col, 0.15));
        if (fx || on) { ctx.shadowColor = col; ctx.shadowBlur = on ? 22 : 9; }
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.roundRect(x, top, bw, hgt, r); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1;
        ctx.strokeStyle = black ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.45)';   // black-key notes: dark edge
        ctx.stroke();
        // labels
        if (opts.numbers && n.f && hgt >= fs + 4 && bw >= fs * 0.7) {
          ctx.font = `700 ${fs}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = black ? (n.auto ? 'rgba(255,255,255,.65)' : '#fff') : (n.auto ? 'rgba(10,6,4,.5)' : '#120806');
          ctx.fillText(String(n.f), x + bw / 2, top + hgt - fs * 0.85);
        }
        if (opts.names && hgt >= fs * 2.6) {
          ctx.font = `500 ${Math.max(8, fs * 0.72)}px "Atkinson Hyperlegible", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillStyle = black ? 'rgba(255,255,255,.8)' : 'rgba(10,6,4,.7)';
          ctx.fillText(noteName(n.m), x + bw / 2, top + 4);
        }
      }
    }
    ctx.restore();

    // ---- sparks (above the keys only)
    this.sparks.step(dtw, W);
    if (fx) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, kbTop); ctx.clip();
      this.sparks.draw(ctx);
      ctx.restore();
    }

    this.drawKeyboard(active);

    // ---- area under the keyboard
    ctx.fillStyle = th.under; ctx.fillRect(0, kbTop + K, w, h - kbTop - K);

    // ---- hands
    if (opts.hands && this.hands) {
      const X = (u) => this.X(u);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, kbTop - W, w, h - kbTop + W); ctx.clip();
      const poses = {};
      for (const hand of ['L', 'R']) poses[hand] = opts.show[hand] ? this.hands[hand].pose(now) : null;
      if (this.hands3d.ready) {
        const labels = this.hands3d.render({ w, h, dpr: this.dpr, W, X, kbTop, poses, colors: th, active });
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = W * 0.5; ctx.shadowOffsetY = W * 0.25;  // shadow on the keys
        ctx.drawImage(this.hands3d.canvas, 0, 0, w, h);
        ctx.shadowColor = 'transparent';
        for (const hand of ['L', 'R']) {
          if (labels[hand]) drawFingerLabels(ctx, labels[hand], { W, color: th[hand], showNumbers: opts.numbers });
        }
      } else {
        for (const hand of ['L', 'R']) {
          if (!poses[hand]) continue;
          drawHand(ctx, poses[hand], { W, X, kbTop, color: th[hand], showNumbers: opts.numbers,
                                       layer: this.layer, dpr: this.dpr, w, h });
        }
      }
      ctx.restore();
    }
  }

  drawKeyboard(active) {
    const { ctx, w, W, K, kbTop } = this;
    const th = this.theme;
    ctx.fillStyle = '#050507'; ctx.fillRect(0, kbTop - 1, w, K + 2);
    for (let m = this.lo; m <= this.hi; m++) {
      if (isBlack(m)) continue;
      const x = this.X(whiteIndex(m));
      if (x > w || x + W < 0) continue;
      const a = active.get(m);
      const g = ctx.createLinearGradient(0, kbTop, 0, kbTop + K);
      if (a) {
        const c = th[a.h];
        g.addColorStop(0, c); g.addColorStop(0.55, lighten(c, 0.45)); g.addColorStop(1, lighten(c, 0.25));
      } else {
        g.addColorStop(0, '#d9d9de'); g.addColorStop(0.08, '#f7f7f9'); g.addColorStop(1, '#e4e4e9');
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(x + 0.6, kbTop, W - 1.2, K - 1, [0, 0, W * 0.12, W * 0.12]); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.13)';   // front lip
      ctx.fillRect(x + 0.6, kbTop + K - 1 - W * 0.14, W - 1.2, W * 0.14);
      if (m % 12 === 0) {
        ctx.fillStyle = a ? 'rgba(20,8,6,.7)' : 'rgba(40,40,50,.5)';
        ctx.font = `500 ${Math.max(8, Math.min(W * 0.36, 11))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(noteName(m), x + W / 2, kbTop + K - W * 0.25);
      }
    }
    for (let m = this.lo; m <= this.hi; m++) {
      if (!isBlack(m)) continue;
      const a = active.get(m);
      const bw = W * 0.6, bh = K * 0.62;
      const x = this.X(keyU(m)) - bw / 2;
      if (x > w || x + bw < 0) continue;
      const g = ctx.createLinearGradient(0, kbTop, 0, kbTop + bh);
      if (a) { const c = th[a.h + 'b']; g.addColorStop(0, darken(c, 0.4)); g.addColorStop(1, lighten(c, 0.15)); }
      else { g.addColorStop(0, '#0c0c0f'); g.addColorStop(1, '#26262c'); }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(x, kbTop, bw, bh, [0, 0, bw * 0.18, bw * 0.18]); ctx.fill();
      // top face (bevel) with a sheen
      ctx.fillStyle = a ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)';
      ctx.fillRect(x + bw * 0.14, kbTop, bw * 0.72, bh * 0.86);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(x + bw * 0.2, kbTop + bh * 0.86, bw * 0.6, Math.max(1, bh * 0.03));
    }
    // felt strip and the glowing strike line
    ctx.fillStyle = th.felt; ctx.fillRect(0, kbTop - W * 0.2, w, W * 0.2);
    const glow = ctx.createLinearGradient(0, kbTop - 16, 0, kbTop);
    glow.addColorStop(0, rgba(th.strike, 0)); glow.addColorStop(1, rgba(th.strike, 0.4));
    ctx.fillStyle = glow; ctx.fillRect(0, kbTop - 16, w, 16);
    ctx.save();
    ctx.shadowColor = th.strike; ctx.shadowBlur = 10;
    ctx.fillStyle = lighten(th.strike, 0.25); ctx.fillRect(0, kbTop - 2, w, 2);
    ctx.restore();
    // light spilling up from sounding keys
    if (active.size) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const n of active.values()) {
        const x = this.X(keyU(n.m)), r = W * 1.4;
        const g = ctx.createRadialGradient(x, kbTop, 0, x, kbTop, r);
        g.addColorStop(0, rgba(th[n.h], 0.75)); g.addColorStop(1, rgba(th[n.h], 0));
        ctx.fillStyle = g; ctx.fillRect(x - r, kbTop - r, 2 * r, 2 * r);
      }
      ctx.restore();
    }
  }
}
