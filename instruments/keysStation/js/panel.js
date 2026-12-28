// Front panels as SVG: knobs, buttons, sliders, lamps and screens that show and change the settings of
// an instrument. The same drawing covers the 3D model in the room, so only system fonts are used.
import { norm, read, value } from './spec.js';
const FONT = 'Helvetica, Arial, sans-serif', NS = 'http://www.w3.org/2000/svg';
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f1 = (x) => Math.round(x * 100) / 100, polar = (x, y, r, a) => [f1(x + r * Math.sin(a * Math.PI / 180)), f1(y - r * Math.cos(a * Math.PI / 180))];
export const text = (x, y, s, size = 7, color = '#e6e6e8', o = {}) => `<text x="${f1(x)}" y="${f1(y)}" font-size="${size}" fill="${color}" text-anchor="${o.at || 'middle'}" font-weight="${o.w || 700}"${o.i ? ' font-style="italic"' : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.font ? ` font-family="${o.font}"` : ''}${o.max ? ` textLength="${o.max}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(s)}</text>`;
export const rect = (x, y, w, h, fill = 'none', o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${o.r ?? 2}" fill="${fill}"${o.s ? ` stroke="${o.s}" stroke-width="${o.sw || 0.8}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`;
export const line = (pts, color = '#888', w = 0.8) => `<polyline points="${pts.map((p) => p.map(f1).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
export const circle = (x, y, r, fill, o = {}) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${fill}"${o.s ? ` stroke="${o.s}" stroke-width="${o.sw || 0.8}"` : ''}/>`;
/** One cycle of a wave as a small symbol, h high and w wide around x, y. */
export function waveIcon(kind, x, y, w = 9, h = 5, color = '#e6e6e8') { const p = { tri: [[0, 1], [0.5, -1], [1, 1]], saw: [[0, 1], [1, -1], [1, 1]], ramp: [[0, 1], [0, -1], [1, 1]], square: [[0, 1], [0, -1], [0.5, -1], [0.5, 1], [1, 1]], pulse: [[0, 1], [0.4, 1], [0.4, -1], [0.6, -1], [0.6, 1], [1, 1]], sh: [[0, 0.4], [0.25, 0.4], [0.25, -1], [0.5, -1], [0.5, 1], [0.75, 1], [0.75, -0.3], [1, -0.3]], sine: Array.from({ length: 13 }, (_, i) => [i / 12, -Math.sin(i / 12 * 6.283)]) }[kind]; return line(p.map(([a, b]) => [x + (a - 0.5) * w, y + b * h / 2]), color, 0.8); }
const scallop = (x, y, r, n = 16) => { let d = ''; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * 360, q = r * (1 + 0.035 * Math.cos(i * Math.PI / 2)); d += (i ? 'L' : 'M') + polar(x, y, q, a).join(' '); } return d + 'Z'; };

const DEFS = `<defs>
<radialGradient id="gBlack" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#4b4d53"/><stop offset=".55" stop-color="#232428"/><stop offset="1" stop-color="#0c0c0e"/></radialGradient>
<linearGradient id="gSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".45" stop-color="#b9bcc3"/><stop offset=".6" stop-color="#e9eaee"/><stop offset="1" stop-color="#8e9198"/></linearGradient>
<radialGradient id="gChrome" cx=".35" cy=".28" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c2c5cb"/><stop offset="1" stop-color="#7a7d85"/></radialGradient>
<linearGradient id="gKey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3c42"/><stop offset="1" stop-color="#1b1c20"/></linearGradient>
<linearGradient id="gPale" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd3da"/></linearGradient>
<linearGradient id="gGray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b8f97"/><stop offset="1" stop-color="#565a62"/></linearGradient>
<linearGradient id="gCap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0f1f4"/><stop offset=".48" stop-color="#a9adb6"/><stop offset=".52" stop-color="#3b3d43"/><stop offset=".56" stop-color="#c9ccd3"/><stop offset="1" stop-color="#83878f"/></linearGradient>
<filter id="glow" x="-1.5" y="-1.5" width="4" height="4"><feGaussianBlur stdDeviation="2.2"/></filter>
</defs>`;

/** A control whose setting depends on what is selected: path() says which. */
export const alt = (dev, path, name) => ({ loose: true, get path() { return path(); }, get spec() { return dev.spec(path()); }, get name() { return name?.() || dev.spec(path())?.name || ''; }, get: () => +dev.get(path()), set: (v) => dev.set(path(), v) });

export class Panel {
  /** dev: the instrument (get, set, spec). w, h: size in the drawing's own units. */
  constructor(dev, w, h, back = '#17181b') { this.dev = dev; this.w = w; this.h = h; this.back = back; this.art = ''; this.items = []; this.frame = null; }
  draw(...s) { this.art += s.join(''); return this; }
  add(c) { c.i = this.items.length; this.items.push(c); return c; }
  /** Ties a control to a setting. on: { get, set, spec } instead of a path when it is something else. */
  bind(on) {
    if (typeof on !== 'string') return on; const d = this.dev; return { path: on, get: () => +d.get(on), set: (v) => d.set(on, v), get spec() { return d.spec(on); }, get name() { return d.spec(on)?.name || on; } };
  }
  /** ticks: how many, or a list of [0..1, label]; look: moog, silver, dark, chrome, chicken (a pointer for switches). */
  knob(x, y, r, on, o = {}) {
    const b = this.bind(on), look = o.look || 'dark', span = o.span || 270, s = (k) => -span / 2 + k * span, ink = o.ink || '#d9dade', c = this.add({ kind: 'knob', x, y, r, b, o, span });
    const list = Array.isArray(o.ticks) ? o.ticks : o.ticks ? Array.from({ length: o.ticks }, (_, i) => [i / (o.ticks - 1)]) : []; let a = ''; for (const [k, l, big] of list) { const p = polar(x, y, r + (o.gap ?? 1.8), s(k)), q = polar(x, y, r + (o.gap ?? 1.8) + (l || big ? 4 : 2.6), s(k)); if (o.look !== 'none') a += line([p, q], ink, 0.8); if (l) { const t = polar(x, y, r + (o.tl || 11), s(k)); a += typeof l === 'string' ? text(t[0], t[1] + 2, l, o.ts || 5.4, ink, { w: 600 }) : l(t[0], t[1]); } } if (o.label) a += text(x, y + (o.ly ?? -r - 13), o.label, o.size || 7, ink); this.draw(a);
    let g = ''; if (look === 'moog') g = `<path d="${scallop(x, y, r)}" fill="url(#gBlack)" stroke="#000" stroke-width=".6"/>` + circle(x, y, r * 0.66, 'url(#gSilver)', { s: '#55575c', sw: 0.5 }) + `<rect x="${f1(x - 1)}" y="${f1(y - r * 0.98)}" width="2" height="${f1(r * 0.62)}" rx=".6" fill="#fff"/>`;
    else if (look === 'chicken') g = circle(x, y, r, 'url(#gBlack)', { s: '#000', sw: 0.6 }) + `<path d="M${f1(x - r * 0.3)} ${f1(y + r * 0.9)}L${f1(x - r * 0.13)} ${f1(y - r * 0.98)}h${f1(r * 0.26)}L${f1(x + r * 0.3)} ${f1(y + r * 0.9)}Z" fill="#2f3136" stroke="#0a0a0b" stroke-width=".5"/><rect x="${f1(x - 0.8)}" y="${f1(y - r * 0.95)}" width="1.6" height="${f1(r * 0.8)}" fill="#fff"/>`;
    else if (look === 'silver') g = circle(x, y, r, 'url(#gChrome)', { s: '#5a5d64', sw: 0.6 }) + circle(x, y, r * 0.72, 'url(#gSilver)', { s: '#9a9da4', sw: 0.4 }) + `<rect x="${f1(x - 0.9)}" y="${f1(y - r * 0.98)}" width="1.8" height="${f1(r * 0.6)}" fill="#17181b"/>`;
    else if (look === 'dial') g = circle(x, y, r, 'url(#gBlack)', { s: '#000', sw: 0.8 }) + circle(x, y - r * 0.55, r * 0.2, '#0c0d10', { s: '#4a4d55', sw: 0.5 });
    else g = circle(x, y, r, 'url(#gBlack)', { s: '#000', sw: 0.6 }) + circle(x, y, r * 0.74, '#25262b', { s: '#3d3f46', sw: 0.5 }) + `<rect x="${f1(x - 0.9)}" y="${f1(y - r * 0.98)}" width="1.8" height="${f1(r * 0.62)}" fill="${o.mark || '#fff'}"/>`;
    c.svg = `<g class="ctl knob" data-c="${c.i}" tabindex="0" role="slider">${circle(x, y + r * 0.13, r * 1.05, 'rgba(0,0,0,.32)')}${o.ring ? `<g class="ring"></g>` : ''}<g class="m">${g}</g></g>`;
    c.show = (el, v) => { const sp = b.spec, k = o.endless ? (v / (o.endless || 1)) % 1 : norm(sp, v); c.m ||= el.querySelector('.m'); c.m.setAttribute('transform', `rotate(${f1(o.endless ? k * 360 : s(k))} ${x} ${y})`); if (o.ring) { const n = o.ring; let q = ''; for (let i = 0; i < n; i++) { const p = polar(x, y, r + 6, s(i / (n - 1))), on = i / (n - 1) <= k + 1e-6; q += circle(p[0], p[1], 1.5, on ? o.ringColor || '#ff5a4a' : '#2a2b30'); } (c.g ||= el.querySelector('.ring')).innerHTML = q; } el.setAttribute('aria-label', b.name); el.setAttribute('aria-valuetext', o.read ? o.read(v) : read(sp, v)); }; return c;
  }
  /** lit: a setting, or a function giving false, true or a brightness; press, hold: what it does. */
  button(x, y, w, h, on, o = {}) {
    const b = typeof on === 'string' ? this.bind(on) : null, d = this.dev, c = this.add({ kind: 'button', x, y, w, h, b, o, press: o.press || (b ? () => d.set(on, b.spec.flag ? !d.get(on) : (Math.round(d.get(on)) + 1) % b.spec.list.length) : () => {}), hold: o.hold }), ink = o.ink || '#d9dade'; c.lit = o.lit || (b ? () => (b.spec.flag ? !!d.get(on) : false) : () => false); c.name = o.name || o.label || b?.name || '';
    if (o.label) this.draw(text(x + (o.lx || 0), y + (o.ly ?? h / 2 + 8), o.label, o.size || 6.4, ink, { at: o.at })); if (o.sub) this.draw(text(x + (o.lx || 0), y + (o.sy ?? h / 2 + 14), o.sub, (o.size || 6.4) - 0.8, o.subInk || '#e06a5a', { i: true, w: 600, at: o.at }));
    const look = { dark: ['url(#gKey)', '#000'], pale: ['url(#gPale)', '#7d818a'], gray: ['url(#gGray)', '#26282c'] }[o.look || 'dark'], color = o.color || '#ffb04a', shape = o.round ? (q, f, s) => circle(x, y, w / 2 + q, f, { s }) : (q, f, s) => rect(x - w / 2 - q, y - h / 2 - q, w + 2 * q, h + 2 * q, f, { r: o.r ?? 2.4, s });
    c.svg = `<g class="ctl btn" data-c="${c.i}" tabindex="0" role="button">${shape(1.6, 'rgba(0,0,0,.35)')}${shape(0, look[0], look[1])}<g class="lit" opacity="0">${o.lamp ? '' : shape(1.5, color).replace('/>', ' filter="url(#glow)" opacity=".55"/>') + shape(-0.6, color)}</g>${o.face ? text(x, y + 2.4, o.face, o.fs || 6.4, o.faceInk || '#fff') : ''}</g>`; if (o.lamp) this.led(x + o.lamp[0], y + o.lamp[1], c.lit, color, o.lamp[2]);
    c.value = () => { const v = c.lit(); return v === true ? 1 : v === false || v === undefined ? 0 : v; }; c.show = (el, v) => { (c.g ||= el.querySelector('.lit')).setAttribute('opacity', f1(v)); el.setAttribute('aria-label', c.name); el.setAttribute('aria-pressed', v > 0); }; return c;
  }
  led(x, y, fn, color = '#ff4a3a', r = 2.4) { const c = this.add({ kind: 'led', x, y }); c.svg = `<g data-c="${c.i}">${circle(x, y, r + 0.7, '#0b0b0d')}${circle(x, y, r, '#4a2622')}<g class="lit" opacity="0">${circle(x, y, r * 1.8, color).replace('/>', ' filter="url(#glow)" opacity=".7"/>')}${circle(x, y, r, color)}</g></g>`; c.value = () => { const v = fn(); return v === true ? 1 : v ? +v : 0; }; c.show = (el, v) => (c.g ||= el.querySelector('.lit')).setAttribute('opacity', f1(Math.min(1, v))); return c; }
  /** A slider from y0 (one end) to y1 (other end); a drawbar has its zero at the top. */
  slider(x, y0, y1, on, o = {}) {
    const b = this.bind(on), c = this.add({ kind: 'slider', x, y0, y1, b, o }), w = o.w || 12, h = o.h || 16, top = Math.min(y0, y1), len = Math.abs(y1 - y0), cap = o.cap || 'url(#gCap)'; if (o.label) this.draw(text(x, o.ly ?? top - 6, o.label, o.size || 6, o.ink || '#d9dade'));
    c.svg = `<g class="ctl slide" data-c="${c.i}" tabindex="0" role="slider">${rect(x - 1.6, top - 2, 3.2, len + 4, '#050506', { r: 1.6 })}${rect(x - w / 2, top - h / 2, w, len + h, 'transparent')}${o.shaft ? `<rect class="shaft" x="${x - o.shaft / 2}" y="${top}" width="${o.shaft}" height="0" fill="${o.shaftFill || '#d9d6cc'}"/>` : ''}<g class="m">${rect(x - w / 2, -h / 2 + 1.5, w, h, 'rgba(0,0,0,.35)', { r: 2 })}${rect(x - w / 2, -h / 2, w, h, cap, { r: 2, s: '#1b1c1f', sw: 0.6 })}${o.line === false ? '' : rect(x - w / 2 + 1, -0.6, w - 2, 1.2, o.lineInk || '#111', { r: 0 })}</g></g>`;
    c.show = (el, v) => { const k = norm(b.spec, v), y = y0 + (y1 - y0) * k; (c.m ||= el.querySelector('.m')).setAttribute('transform', `translate(0 ${f1(y)})`); if (o.shaft) (c.s ||= el.querySelector('.shaft')).setAttribute('height', f1(Math.max(0, y - top))); el.setAttribute('aria-label', b.name); el.setAttribute('aria-valuetext', read(b.spec, v)); }; return c;
  }
  /** Something redrawn whenever its text changes. paint() returns SVG in the box's own coordinates; touch(x, y, kind) gets clicks. */
  screen(x, y, w, h, paint, o = {}) { const c = this.add({ kind: 'screen', x, y, w, h, o, paint, touch: o.touch }); c.svg = `<g class="ctl screen" data-c="${c.i}"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${o.vw || w} ${o.vh || h}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="transparent"/><g class="m"></g></svg></g>`; c.value = () => paint(); c.show = (el, v) => { (c.g ||= el.querySelector('.m')).innerHTML = v; }; if (!this.main) this.main = c; return c; }
  /** A playing surface for several fingers or a hovering hand. paint() gives SVG in the pad's own coordinates (redrawn when it
   *  changes); touch(id, x, y, kind, e) gets down, move and up for every pointer, and hover when nothing is pressed. */
  pad(x, y, w, h, paint, touch, o = {}) { const c = this.add({ kind: 'pad', x, y, w, h, o, touch }); c.svg = `<g class="ctl pad" data-c="${c.i}"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="transparent"/>${o.back || ''}<g class="m" pointer-events="none"></g></svg></g>`; c.value = () => paint(); c.show = (el, v) => { (c.g ||= el.querySelector('.m')).innerHTML = v; }; return c; }
  hot(x, y, w, h, press, name) { const c = this.add({ kind: 'button', x, y, w, h, press, name, o: {} }); c.svg = `<g class="ctl btn" data-c="${c.i}" role="button" tabindex="0" aria-label="${esc(name)}">${rect(x, y, w, h, 'transparent')}</g>`; c.value = () => 0; c.show = () => {}; return c; }

  markup(extra = '') { return `<svg xmlns="${NS}" viewBox="0 0 ${this.w} ${this.h}" font-family="${FONT}"${extra}>${DEFS}${rect(0, 0, this.w, this.h, this.back, { r: 0 })}<g pointer-events="none">${this.art}</g>${this.items.map((c) => c.svg).join('')}</svg>`; }
  /** Puts the panel on the page and listens to it. */
  mount(host, tip) {
    this.host = host; this.tip = tip; const t = document.createElement('div'); t.innerHTML = this.markup(' class="panel"'); this.el = t.firstChild; host.replaceChildren(this.el); this.els = []; for (const e of this.el.querySelectorAll('[data-c]')) this.els[+e.dataset.c] = e; for (const c of this.items) { c.last = undefined; c.m = c.g = c.s = null; } this.frame ||= { x: 0, y: 0, w: this.w, h: this.h }; this.listen(); this.refresh(); this.look();
  }
  refresh() { if (!this.els) return; for (const c of this.items) { const v = c.value ? c.value() : +c.b.get(), key = c.b?.loose ? c.b.path + '|' + v : v; if (key !== c.last) { c.last = key; c.show(this.els[c.i], v); } } }
  /** The panel as it looks now, as text, for the 3D model. */
  picture() { const e = this.el.cloneNode(true); e.setAttribute('width', this.w * 1.6); e.setAttribute('height', this.h * 1.6); e.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`); return new XMLSerializer().serializeToString(e); }

  // ---------------------------------------------------------------- looking around
  look() { const { x, y, w, h } = this.frame; this.el.setAttribute('viewBox', `${f1(x)} ${f1(y)} ${f1(w)} ${f1(h)}`); }
  /** Show this part of the panel, as large as fits. */
  fit(x = 0, y = 0, w = this.w, h = this.h) { this.want = [x, y, w, h]; this.frame = { x, y, w, h }; this.look(); }
  at(e) { const m = this.el.getScreenCTM(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; }
  zoom(k, e) { const f = this.frame, [x, y] = e ? this.at(e) : [f.x + f.w / 2, f.y + f.h / 2], w = Math.max(this.w / 12, Math.min(this.w * 1.02, f.w * k)), q = w / f.w; f.x = x - (x - f.x) * q; f.y = y - (y - f.y) * q; f.w = w; f.h *= q; this.hold(); this.look(); }
  hold() { const f = this.frame; f.x = f.w >= this.w ? (this.w - f.w) / 2 : Math.max(-f.w * 0.1, Math.min(this.w - f.w * 0.9, f.x)); f.y = f.h >= this.h ? (this.h - f.h) / 2 : Math.max(-f.h * 0.1, Math.min(this.h - f.h * 0.9, f.y)); }

  // ---------------------------------------------------------------- hands on the controls
  say(c, still = false) { if (!this.tip || !c || !c.b?.spec) return; const s = c.b.spec, r = this.els[c.i].getBoundingClientRect(), p = (this.tip.hidden = false, this.tip.offsetParent || this.host).getBoundingClientRect(); this.tip.innerHTML = `<b>${esc(c.o.name || c.b.name)}</b> ${esc(c.o.read ? c.o.read(c.b.get()) : read(s, c.b.get()))}`; this.tip.hidden = false; const w = this.tip.offsetWidth; this.tip.style.left = Math.max(6, Math.min(p.width - w - 6, r.left - p.left + r.width / 2 - w / 2)) + 'px'; this.tip.style.top = Math.max(6, r.top - p.top - 34) + 'px'; clearTimeout(this.tipT); if (!still) this.tipT = setTimeout(() => { this.tip.hidden = true; }, 1100); }
  nudge(c, d, fine) { const s = c.b.spec, v = +c.b.get(); if (s.step && (s.max - s.min) / s.step < 40) { const a = (c.acc || 0) + d * (fine ? 12 : 40) / 40; const n = Math.trunc(a * 1.0001); c.acc = a - n; if (n) c.b.set(s.flag ? n > 0 : Math.max(s.min, Math.min(s.max, v + n * s.step))); } else if (c.o.endless) c.b.set(v + d); else c.b.set(value(s, norm(s, v) + d * (fine ? 0.004 : 0.02))); this.refresh(); this.say(c); }
  listen() {
    const el = this.el; let drag = null; const find = (e) => { const g = e.target.closest?.('[data-c]'); return g ? this.items[+g.dataset.c] : null; };
    const pads = new Map(), pad = (c, e, kind) => { const [x, y] = this.at(e); c.touch(e.pointerId, x - c.x, y - c.y, kind, e); };
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return; const c = find(e); if (c?.kind === 'pad') { e.preventDefault(); el.setPointerCapture(e.pointerId); pads.set(e.pointerId, c); pad(c, e, 'down'); return; } el.setPointerCapture(e.pointerId); if (c && c.kind !== 'led') e.preventDefault();
      if (!c || c.kind === 'led') { drag = { pan: true, x: e.clientX, y: e.clientY, f: { ...this.frame }, far: 0 }; return; } this.els[c.i].focus?.({ preventScroll: true });
      if (c.kind === 'screen') { const [x, y] = this.at(e); drag = { c }; const q = [(x - c.x) * (c.o.vw || c.w) / c.w, (y - c.y) * (c.o.vh || c.h) / c.h]; c.touch?.(...q, 'down'); this.refresh(); return; }
      if (c.kind === 'button') { const d = drag = { c, held: false }; this.els[c.i].classList.add('down'); if (c.hold) d.timer = setTimeout(() => { d.held = true; c.hold(); this.refresh(); }, 650); return; }
      const sp = c.b.spec; drag = { c, x: e.clientX, y: e.clientY, k: norm(sp, +c.b.get()), v: +c.b.get(), moved: 0 }; if (c.kind === 'slider') { const m = el.getScreenCTM(); drag.len = Math.abs(c.y1 - c.y0) * m.d; drag.way = Math.sign(c.y1 - c.y0); } this.say(c, true);
    });
    el.addEventListener('pointermove', (e) => {
      if (pads.has(e.pointerId)) { pad(pads.get(e.pointerId), e, 'move'); return; }
      if (!drag) { const c = find(e); if (c?.kind === 'pad') { c.hot = true; pad(c, e, 'hover'); return; } if (c?.b?.spec && c.kind !== 'button') this.say(c); return; } if (drag.pan) { const f = this.frame, m = el.getScreenCTM(); f.x = drag.f.x - (e.clientX - drag.x) / m.a; f.y = drag.f.y - (e.clientY - drag.y) / m.d; this.hold(); this.look(); return; }
      const c = drag.c; if (c.kind === 'screen') { const [x, y] = this.at(e); c.touch?.((x - c.x) * (c.o.vw || c.w) / c.w, (y - c.y) * (c.o.vh || c.h) / c.h, 'move'); this.refresh(); return; } if (c.kind === 'button') return; const s = c.b.spec, dy = drag.y - e.clientY, dx = e.clientX - drag.x;
      if (c.o.endless) { const n = Math.trunc((dy + dx) / 14) - (drag.n || 0); if (n) { drag.n = (drag.n || 0) + n; c.b.set(+c.b.get() + n); } } else if (c.kind === 'slider') c.b.set(value(s, drag.k - drag.way * dy / drag.len)); else c.b.set(value(s, drag.k + (dy + dx * 0.7) / (e.shiftKey ? 900 : s.step && (s.max - s.min) / s.step < 12 ? 120 : 190))); this.refresh(); this.say(c, true);
    });
    const up = (e) => { if (pads.has(e.pointerId)) { pad(pads.get(e.pointerId), e, 'up'); pads.delete(e.pointerId); return; } if (!drag) return; const d = drag; drag = null; if (d.c?.kind === 'button') { clearTimeout(d.timer); this.els[d.c.i].classList.remove('down'); if (!d.held && e.type === 'pointerup') { d.c.press(e); } this.refresh(); } if (d.c?.kind === 'screen') { d.c.touch?.(0, 0, 'up'); this.refresh(); } if (d.c?.b) this.say(d.c); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', (e) => { for (const c of this.items) if (c.kind === 'pad' && c.hot && !pads.has(e.pointerId)) { c.hot = false; pad(c, e, 'leave'); } if (!drag && this.tip) this.tip.hidden = true; });
    el.addEventListener('dblclick', (e) => { const c = find(e); if (!c) { this.fit(...(this.want || [])); return; } if (c.b?.spec && c.kind !== 'button' && c.b.spec.def !== undefined) { c.b.set(c.b.spec.def); this.refresh(); this.say(c); } });
    el.addEventListener('wheel', (e) => { e.preventDefault(); const c = find(e), d = -(e.deltaY || e.deltaX) / (e.deltaMode ? 3 : 60); if (c && (c.kind === 'knob' || c.kind === 'slider' || (c.kind === 'screen' && c.b?.spec)) && !e.ctrlKey) { this.nudge(c, Math.max(-1, Math.min(1, d)) * (c.kind === 'slider' && c.y1 > c.y0 ? -1 : 1), e.shiftKey); return; } this.zoom(2 ** (-d * 0.12), e); }, { passive: false });
    el.addEventListener('keydown', (e) => { const c = find(e); if (!c) return; const up = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (up && (c.kind === 'knob' || c.kind === 'slider' || (c.kind === 'screen' && c.b?.spec))) { e.preventDefault(); e.stopPropagation(); this.nudge(c, up, e.shiftKey); } else if (e.key === 'Enter' && c.kind === 'button') { e.preventDefault(); e.stopPropagation(); c.press(e); this.refresh(); } });
  }
}
