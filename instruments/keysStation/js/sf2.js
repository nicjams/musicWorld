// Reads a SoundFont file: which sample plays for which key and velocity, and how. A "wave" here is one
// preset of the bank, named "bank:program", with its zones flattened and its samples as 16-bit numbers.
const GEN = { 0: 'so', 1: 'eo', 2: 'ls', 3: 'le', 4: 'soC', 8: 'fc', 9: 'q', 11: 'mf', 12: 'eoC', 25: 'mdl', 26: 'ma', 27: 'mh', 28: 'md', 29: 'ms', 30: 'mr', 17: 'pan', 34: 'a', 35: 'h', 36: 'd', 37: 's', 38: 'r', 33: 'dl', 43: 'key', 44: 'vel', 45: 'lsC', 48: 'att', 50: 'leC', 51: 'semi', 52: 'cent', 54: 'mode', 56: 'scale', 58: 'root', 41: 'inst', 53: 'smp' }, SIGNED = new Set(['key', 'vel']);
const sec = (tc) => (tc === undefined || tc <= -12000 ? 0.001 : 2 ** (tc / 1200));
export class Bank {
  constructor(buffer) {
    this.d = new DataView(buffer); this.buf = buffer; const d = this.d, c = this.c = {}, id = (o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
    const walk = (o, end) => { while (o < end) { const n = d.getUint32(o + 4, true), k = id(o); if (k === 'RIFF' || k === 'LIST') walk(o + 12, o + 8 + n); else c[k] = [o + 8, n]; o += 8 + n + (n & 1); } }; walk(0, buffer.byteLength);
    const str = (o) => { let s = ''; for (let i = 0; i < 20; i++) { const x = d.getUint8(o + i); if (!x) break; s += String.fromCharCode(x); } return s.trim(); }; this.presets = {}; const [po, pn] = c.phdr; for (let i = 0; i < pn / 38 - 1; i++) { const o = po + i * 38; this.presets[`${d.getUint16(o + 22, true)}:${d.getUint16(o + 20, true)}`] = { name: str(o), bag: [d.getUint16(o + 24, true), d.getUint16(o + 62, true)] }; }
    const [io, inn] = c.inst; this.inst = []; for (let i = 0; i < inn / 22 - 1; i++) this.inst.push([d.getUint16(io + i * 22 + 20, true), d.getUint16(io + i * 22 + 42, true)]);
  }
  bags(kind, [a, b]) {
    const d = this.d, [bo] = this.c[kind + 'bag'], [go] = this.c[kind + 'gen'], out = [];
    for (let i = a; i < b; i++) { const g0 = d.getUint16(bo + i * 4, true), g1 = d.getUint16(bo + i * 4 + 4, true), z = {}; for (let g = g0; g < g1; g++) { const o = go + g * 4, k = GEN[d.getUint16(o, true)]; if (k) z[k] = SIGNED.has(k) ? [d.getUint8(o + 2), d.getUint8(o + 3)] : k === 'inst' || k === 'smp' ? d.getUint16(o + 2, true) : d.getInt16(o + 2, true); } const m0 = d.getUint16(bo + i * 4 + 2, true), m1 = d.getUint16(bo + i * 4 + 6, true), [mo] = this.c[kind + 'mod']; for (let m = m0; m < m1; m++) { const o = mo + m * 10, src = d.getUint16(o, true); if ((src & 127) === 2 && !(src & 128) && d.getUint16(o + 2, true) === 8) z.vf = [src & 256 ? 1 : 0, d.getInt16(o + 4, true)]; } out.push(z); } return out;   // vf: how velocity moves the filter
  }
  zones(id) {
    const p = this.presets[id]; if (!p) return []; const ps = this.bags('p', p.bag), out = [], pg = ps[0] && ps[0].inst === undefined ? ps.shift() : {}, both = (a, b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])], all = [0, 127];
    for (const pz of ps) {
      if (pz.inst === undefined) continue; const pp = { ...pg, ...pz }, is = this.bags('i', this.inst[pz.inst]), ig = is[0] && is[0].smp === undefined ? is.shift() : {};
      for (const iz of is) {
        if (iz.smp === undefined) continue; const z = { ...ig, ...iz }, key = both(z.key || all, pp.key || all), vel = both(z.vel || all, pp.vel || all); if (key[0] > key[1] || vel[0] > vel[1]) continue;
        const add = (k, def = 0) => (z[k] ?? def) + (pp[k] || 0), o = this.c.shdr[0] + z.smp * 46, d = this.d, st = d.getUint32(o + 20, true), rate = d.getUint32(o + 36, true), s0 = st + (z.so || 0) + 32768 * (z.soC || 0), root = z.root >= 0 ? z.root : d.getUint8(o + 40);
        out.push({ key, vel, s: z.smp, from: s0 - st, end: d.getUint32(o + 24, true) + (z.eo || 0) + 32768 * (z.eoC || 0) - st, ls: d.getUint32(o + 28, true) + (z.ls || 0) + 32768 * (z.lsC || 0) - st, le: d.getUint32(o + 32, true) + (z.le || 0) + 32768 * (z.leC || 0) - st, loop: (z.mode || 0) & 1, rate, root, tune: add('semi') + (add('cent') + d.getInt8(o + 41)) / 100, scale: add('scale', 100) / 100, att: add('att') * 0.04, pan: Math.max(-1, Math.min(1, add('pan') / 500)), fc: Math.min(13500, add('fc', 13500)), q: add('q') / 10, mf: add('mf'), ma: sec(add('ma', -12000)), mh: sec(add('mh', -12000)), md: sec(add('md', -12000)), ms: Math.min(1000, Math.max(0, add('ms'))) / 1000, vf: z.vf || pp.vf || null, a: sec(add('a', -12000)), h: sec(add('h', -12000)), d: sec(add('d', -12000)), sus: Math.min(100, Math.max(0, add('s') / 10)), r: sec(add('r', -12000)) });
      }
    }
    return out;
  }
  pcm(i) { const o = this.c.shdr[0] + i * 46, a = this.d.getUint32(o + 20, true), b = this.d.getUint32(o + 24, true), at = this.c.smpl[0] + a * 2; return new Int16Array(this.buf.slice(at, at + (b - a) * 2)); }
  /** Everything a player needs for one preset. have: samples it already has. */
  wave(id, have = new Set()) { const zones = this.zones(id), pcm = {}; for (const z of zones) if (!have.has(z.s)) { have.add(z.s); pcm[z.s] = this.pcm(z.s); } return { id, zones, pcm }; }
}
