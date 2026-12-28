// You in the band: typing keys or a MIDI keyboard, heard by the others like anybody else.
const SIGN = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k', 'o', 'l', 'p', ';', "'"];
export class You {
  /** on(m, v), off(m): what to do with a key; active(): are you sitting in? typing(): do the letters play? */
  constructor({ on, off, active, typing }) {
    Object.assign(this, { on, off, active, typing }); this.down = new Map(); this.octave = 60; this.lead = true;
    addEventListener('keydown', (e) => { if (!active() || !typing() || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'x') { this.octave = Math.max(24, Math.min(84, this.octave + (k === 'x' ? 12 : -12))); e.stopImmediatePropagation(); e.preventDefault(); return; } const i = SIGN.indexOf(k); if (i < 0) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat || this.down.has(k)) return; const m = this.octave + i; this.down.set(k, m); on(m, e.shiftKey ? 0.95 : 0.7); }, true);
    addEventListener('keyup', (e) => { const k = e.key.toLowerCase(), m = this.down.get(k); if (m === undefined) return; this.down.delete(k); off(m); e.stopImmediatePropagation(); }, true); addEventListener('blur', () => { for (const m of this.down.values()) off(m); this.down.clear(); });
  }
  async midi() { if (!navigator.requestMIDIAccess) throw new Error('This browser cannot reach MIDI keyboards. Chrome and Edge can.'); const a = await navigator.requestMIDIAccess(), bind = () => { this.inputs = [...a.inputs.values()]; for (const i of this.inputs) i.addEventListener('midimessage', ({ data: [s, m, v] }) => { if (!this.active()) return; const t = s & 0xf0; if (t === 0x90 && v) this.on(m, v / 127); else if (t === 0x80 || t === 0x90) this.off(m); }); }; a.onstatechange = bind; bind(); return this.inputs.length; }
}
