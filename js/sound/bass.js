import { mode, PluckedStrings } from './plucked.js';

// Picking position, magnetic pickup position, treble rolloff, attack and decay (seconds).
const styles = {
  finger:   { position: 0.235, pickup: 0.205, cutoff: 1650, attack: 0.0038, decay: 1.65 },
  pick:     { position: 0.145, pickup: 0.145, cutoff: 3800, attack: 0.0012, decay: 1.48 },
  slap:     { position: 0.31,  pickup: 0.16,  cutoff: 4900, attack: 0.0008, decay: 1.06 },
  fretless: { position: 0.19,  pickup: 0.105, cutoff: 1750, attack: 0.006,  decay: 1.22 },
  upright:  { position: 0.285, pickup: 0,     cutoff: 1250, attack: 0.007,  decay: 0.55 }
};

function pluck(out, rate, p, midi, velocity, art) {
  const muted = art === 'mute', harmonic = art === 'harm', slide = art === 'slide';
  const slap = p.style === 'slap' && velocity > 0.73 && !slide && !muted && !harmonic;
  const { position, pickup, cutoff, attack, decay } = styles[p.style === 'slap' && !slap ? 'finger' : p.style];
  const f = 440 * 2 ** ((midi - 69) / 12) * (harmonic ? 2 : 1);
  const pos = position + 0.04 * (Math.random() - 0.5);
  const bright = cutoff * (0.35 + velocity ** 1.6) * (slide || muted ? 0.58 : 1);
  const stiff = (p.upright ? 0.00012 : 0.000055) * Math.max(1, f / 130);
  let energy = 0;
  for (let k = 1; k <= 80; k++) {
    const hz = f * k * Math.sqrt(1 + stiff * (k * k - 1));
    if (hz > Math.min(8500, rate * 0.44)) break;
    const shape = Math.sin(Math.PI * pos * k) * (pickup ? Math.sin(Math.PI * pickup * k) : 1);
    const a = shape / (k ** (harmonic ? 2.1 : slap ? 0.95 : 1.28) * (1 + (hz / bright) ** 2));
    const tau = muted ? 0.038 / Math.sqrt(k) : decay / (1 + hz / 950 + 0.065 * (k - 1) ** 1.42);
    const phase = 0.22 * Math.random();
    mode(out, rate, hz, a, tau, phase);
    // String contact with a fretless fingerboard brings out the singing midrange after the attack.
    if (p.fretless && !muted && k >= 2 && k <= 6) {
      mode(out, rate, hz, 0.65 * a, tau, phase);
      mode(out, rate, hz, -1.38 * a, 0.07, phase);
    }
    if (k <= 3 && !muted) mode(out, rate, hz * 1.0016, 0.16 * a, 1.24 * tau, phase + 0.7);
    energy += a * a;
  }

  // The fingerboard knock is short and almost unpitched. The upright bridge also excites the body.
  const level = (p.upright ? 0.255 : 0.225) * velocity ** 0.86 * (muted ? 0.68 : 1);
  const gain = level / Math.sqrt(energy || 1);
  const impact = (slide || harmonic ? 0.08 : muted ? 0.84 : slap ? 1.1 : p.upright ? 0.56 : p.style === 'pick' ? 0.43 : 0.2);
  const rise = rate * (slide ? 0.012 : attack);
  const color = p.upright ? 0.18 : slap ? 0.78 : 0.46;
  let noise = 0, edge = 1;
  for (let i = 0; i < out.length; i++) {
    let contact = 0;
    if (i < 0.085 * rate) {
      noise += color * (Math.random() * 2 - 1 - noise);
      contact = noise * edge * impact * level * Math.min(1, i / (rate * 0.0006));
      edge *= 1 - (p.upright ? 70 : 120) / rate;
    }
    out[i] = out[i] * gain * Math.min(1, i / rise, (out.length - i) / (rate * 0.035)) + contact;
  }
  if (p.upright) {
    mode(out, rate, 98, level * impact * 0.52, 0.044, 0);
    mode(out, rate, 233, level * impact * 0.29, 0.026, 0);
  } else if (slap || muted) {
    mode(out, rate, 1150 + 250 * Math.random(), level * impact * 0.44, 0.009, 0);
  }
}

export class Bass extends PluckedStrings {
  constructor(ctx, output, kind, tone, habits = []) {
    const upright = kind === 'upright', fretless = kind === 'fretless';
    const style = kind !== 'electric' ? kind : tone.gm === 34 ? 'pick' : habits.includes('slap') ? 'slap' : 'finger';
    super(ctx, { style, upright, fretless, stretch: upright ? 15 : 9, release: upright ? 0.032 : 0.018 }, pluck);
    this.style = style;
    // Keep the air cavity and wooden plates fixed as the player shifts position.
    if (upright) this.input.gain.value = 0.76;
    this.connect(output, upright ? [[61, 3, 4], [102, 4, 4], [175, 3, 2.5], [330, 2, -2], [690, 2, 2]] : []);
  }
}
