import { mode, PluckedStrings } from './plucked.js';

// A plucked string rendered into a short mono buffer. Each mode decays independently.
// Pick and pickup positions are fractions of the speaking length measured from the bridge.
const electric = {
  showcase: [0.13, 0.115, 3400], performer: [0.15, 0.13, 4400], ultra2: [0.14, 0.1, 4800], meteora: [0.135, 0.09, 3600],
  lespaul: [0.17, 0.16, 2950], es335: [0.19, 0.21, 2600], jem7v: [0.12, 0.075, 3900]
};
function profile(kind, tone) {
  if (kind === 'electric') {
    const [pick, pickup, cutoff] = tone.gm === 26 ? [0.23, 0.24, 1550] : electric[tone.guitar] || [0.16, 0.14, 3800];
    return { pick, pickup, cutoff, sustain: 1.48 };
  }
  if (kind === 'nylon') return { pick: 0.22, cutoff: 2150, sustain: 0.77, body: 94, nylon: true };
  return { pick: 0.155, cutoff: 5100, sustain: 1.02, body: ({ bt2: 122, sc10e: 101, tag3c: 109 })[tone.guitar] || 105 };
}

function pluck(out, rate, p, midi, v, art) {
  const muted = art === 'mute', harmonic = art === 'harm', slide = art === 'slide';
  const f = 440 * 2 ** ((midi - 69) / 12) * (harmonic ? 2 : 1);
  const pick = p.pick + (Math.random() - 0.5) * 0.036;
  const cutoff = p.cutoff * (0.38 + v * 0.83) * (muted ? 0.48 : slide ? 0.65 : 1);
  const stiff = (p.nylon ? 0.000012 : 0.000045) * Math.max(1, f / 300);
  let energy = 0;
  for (let k = 1; k <= 64; k++) {
    const hz = f * k * Math.sqrt(1 + stiff * (k * k - 1));
    if (hz > Math.min(11500, rate * 0.44)) break;
    const pickup = p.pickup ? Math.sin(Math.PI * p.pickup * k) : 1;
    const a = Math.sin(Math.PI * k * pick) * pickup / (k ** 1.16 * (1 + (hz / cutoff) ** 2)) / (harmonic ? k : 1);
    const tau = muted ? 0.052 / Math.sqrt(k) : p.sustain / (1 + hz / 1450 + 0.04 * (k - 1) ** 1.55);
    const phase = Math.random() * 0.28;
    mode(out, rate, hz, a, tau, phase);
    // Slower transverse vibration gives the tail a slight beat.
    if (k <= 4 && !muted) mode(out, rate, hz * 1.00087, a * 0.26, tau * 1.34, phase + 0.55);
    energy += a * a;
  }
  const level = 0.19 * v ** 0.86 * (muted ? 0.86 : 1);
  const gain = level / Math.sqrt(energy || 1);
  const attack = rate * (slide ? 0.009 : p.nylon ? 0.003 : 0.0012);
  const contact = level * (slide ? 0.045 : p.nylon ? 0.09 : p.body ? 0.32 : 0.15) * v;
  let noise = 0, edge = 1;
  for (let i = 0; i < out.length; i++) {
    let tick = 0;
    if (i < rate * 0.045) {
      noise += 0.55 * (Math.random() * 2 - 1 - noise);
      tick = noise * edge * contact;
      edge *= 1 - 170 / rate;
    }
    out[i] = (out[i] * gain + tick) * Math.min(1, i / attack, (out.length - i) / (rate * 0.025));
  }
}

export class Guitar extends PluckedStrings {
  constructor(ctx, output, kind, tone) {
    const p = profile(kind, tone);
    super(ctx, { ...p, stretch: p.nylon ? 3 : 8, release: p.body ? 0.036 : 0.023 }, pluck);
    // The sound hole and top plate stay at fixed frequencies even during bends.
    const air = p.body;
    if (air) this.input.gain.value = 0.8;
    this.connect(output, air ? [[air, 4, 5], [air * 1.9, 5, 4], [air * 3.6, 3, 3], [air * 7, 2, -2]] : []);
  }
}
