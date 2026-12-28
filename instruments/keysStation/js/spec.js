// How a setting behaves: its range, the way its knob turns, and how it reads.
export const num = (name, min, max, def, o = {}) => ({ name, min, max, def, ...o });
export const pick = (name, list, def = 0, o = {}) => ({ name, list, min: 0, max: list.length - 1, def, step: 1, ...o });
export const flag = (name, def = false, o = {}) => ({ name, flag: true, min: 0, max: 1, def, step: 1, ...o });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** Where the knob stands (0 to 1) for a value, and the value where it stands. */
export function norm(s, v) { v = +v; if (s.log) { const lo = Math.max(s.min, s.max / 1e6); return clamp(Math.log(Math.max(lo, v) / lo) / Math.log(s.max / lo), 0, 1); } return clamp((v - s.min) / (s.max - s.min), 0, 1); }
export function value(s, k) { k = clamp(k, 0, 1); let v; if (s.log) { const lo = Math.max(s.min, s.max / 1e6); v = lo * (s.max / lo) ** k; } else v = s.min + (s.max - s.min) * k; if (s.step) v = Math.round(v / s.step) * s.step; return s.flag ? v > 0.5 : v; }
export function read(s, v) {
  if (s.flag) return v ? 'On' : 'Off'; if (s.list) return String(s.list[clamp(Math.round(v), 0, s.list.length - 1)]); if (s.show) return s.show(v);
  if (s.unit === 's') return v < 1 ? `${v < 0.01 ? (v * 1000).toFixed(1) : Math.round(v * 1000)} ms` : `${v.toFixed(2)} s`;
  if (s.unit === 'Hz') return v >= 1000 ? `${(v / 1000).toFixed(2)} kHz` : v >= 100 ? `${Math.round(v)} Hz` : v >= 10 ? `${v.toFixed(1)} Hz` : `${v.toFixed(2)} Hz`;
  const t = s.step >= 1 ? String(Math.round(v)) : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(s.digits ?? 1); return (s.min < 0 && v > 0 ? '+' : '') + t + (s.unit ? ' ' + s.unit : '');
}
export const defaults = (params) => Object.fromEntries(Object.entries(params).map(([k, s]) => [k, s.def]));
export const copy = (x) => JSON.parse(JSON.stringify(x));
