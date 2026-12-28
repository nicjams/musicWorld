// Embers and sparks above sounding notes (the Rousseau look). Physics runs on wall-clock time so
// particles keep drifting and fading while paused; emission follows song time.

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

export class Sparks {
  constructor() {
    this.p = [];
    this.sprites = new Map();
    this.max = 2200;
  }

  /** A soft glowing dot: white-hot core fading through the color to transparent. */
  sprite(color) {
    let s = this.sprites.get(color);
    if (s) return s;
    const N = 64, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    const [r, gr, b] = rgb(color);
    const rad = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    rad.addColorStop(0, 'rgba(255,250,235,1)');
    rad.addColorStop(0.18, `rgba(${Math.min(255, r + 90)},${Math.min(255, gr + 90)},${Math.min(255, b + 70)},.95)`);
    rad.addColorStop(0.45, `rgba(${r},${gr},${b},.45)`);
    rad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    g.fillStyle = rad; g.fillRect(0, 0, N, N);
    this.sprites.set(color, c);
    return c;
  }

  clear() { this.p.length = 0; }

  add(q) { if (this.p.length < this.max) this.p.push(q); }

  /** A note just struck: a quick fan of sparks. */
  burst(x, y, color, W, bw) {
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, v = W * (5 + Math.random() * 9);
      this.add({ k: 0, x: x + (Math.random() - 0.5) * bw, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        age: 0, life: 0.25 + Math.random() * 0.45, r: W * (0.08 + Math.random() * 0.1), c: color, ph: Math.random() * 6 });
    }
    this.add({ k: 2, x, y: y - W * 0.3, vx: 0, vy: -W * 2, age: 0, life: 0.35, r: W * 1.6, c: color, ph: 0 });  // flash
  }

  /** A held note: embers and flame wisps rising from the key, `dt` seconds' worth. */
  emit(x, y, color, W, bw, dt, strength = 1) {
    let n = 46 * dt * strength;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      n -= 1;
      const wisp = Math.random() < 0.35;
      this.add({
        k: wisp ? 1 : 0, x: x + (Math.random() - 0.5) * bw * 0.9, y: y - Math.random() * W * 0.3,
        vx: (Math.random() - 0.5) * W * 1.2, vy: -W * (wisp ? 3 + Math.random() * 3 : 2 + Math.random() * 6),
        age: 0, life: wisp ? 0.35 + Math.random() * 0.35 : 0.6 + Math.random() * 0.9,
        r: W * (wisp ? 0.35 + Math.random() * 0.35 : 0.05 + Math.random() * 0.12), c: color, ph: Math.random() * 6,
      });
    }
  }

  step(dt, W) {
    const p = this.p;
    let j = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[i];
      q.age += dt;
      if (q.age >= q.life) continue;
      if (q.k === 0) {           // ember/spark: sways, slows, a little buoyancy
        q.vx += Math.sin(q.ph + q.age * 9) * W * 6 * dt;
        q.vx *= 1 - 1.6 * dt; q.vy = q.vy * (1 - 1.1 * dt) - W * 1.5 * dt;
      } else if (q.k === 1) {    // wisp: rises fast, widens
        q.vx *= 1 - 3 * dt; q.r *= 1 + 0.8 * dt;
      }
      q.x += q.vx * dt; q.y += q.vy * dt;
      p[j++] = q;
    }
    p.length = j;
  }

  draw(ctx) {
    if (!this.p.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const q of this.p) {
      const t = q.age / q.life;
      let a;
      if (q.k === 0) a = (1 - t) * (0.65 + 0.35 * Math.sin(q.ph * 3 + q.age * 40));   // flicker
      else if (q.k === 1) a = 0.16 * Math.sin(Math.PI * t);
      else a = 0.5 * (1 - t);
      if (a <= 0.01) continue;
      const r = q.k === 0 ? q.r * (1 - 0.5 * t) * 2.6 : q.r;
      ctx.globalAlpha = a;
      ctx.drawImage(this.sprite(q.c), q.x - r, q.y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }
}
