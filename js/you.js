// You in the band: typing keys or a MIDI keyboard, heard by the others like anybody else.
export const SIGN = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k', 'o', 'l', 'p', ';', "'"];
export class You {
  /** on(m, v), off(m): what to do with a key; active(): are you sitting in? typing(): do the letters play? */
  constructor({ on, off, active, typing, drumKeys, hit }) {
    Object.assign(this, { on, off, active, typing, drumKeys }); this.down = new Map(); this.octave = 60; this.lead = true;
    addEventListener('keydown', (e) => { if (!active() || !typing() || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key === ':' ? ';' : e.key === '"' ? "'" : e.key.toLowerCase(); const pads = drumKeys?.();
      if (pads) {
        const pad = pads[k];
        if (!pad) return;
        e.stopImmediatePropagation(); e.preventDefault();
        if (!e.repeat) hit(pad[0], e.shiftKey ? 0.98 : 0.78);
        return;
      }
      if (k === 'z' || k === 'x') { this.shift(k==='x'?12:-12); e.stopImmediatePropagation(); e.preventDefault(); return; } const i = SIGN.indexOf(k); if (i < 0) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat || this.down.has(k)) return; const m = this.octave + i; this.down.set(k, m); on(m, e.shiftKey ? 0.95 : 0.7); }, true);
    addEventListener('keyup', (e) => { const k = e.key === ':' ? ';' : e.key === '"' ? "'" : e.key.toLowerCase(), m = this.down.get(k); if (m === undefined) return; this.down.delete(k); off(m); e.stopImmediatePropagation(); }, true); addEventListener('blur', () => { for (const m of this.down.values()) off(m); this.down.clear(); });
  }
  shift(delta){
    this.octave=Math.max(24,Math.min(84,this.octave+delta));
    this.refresh?.();
  }
  bindKey(key,i){
      key.onpointerdown=e=>{
        if(!this.active()||key.hasPointerCapture(e.pointerId)||key.dataset.note)return;
        e.preventDefault();
        key.setPointerCapture(e.pointerId);
        const m=this.octave+i;
        key.dataset.note=m;
        this.on(m,e.shiftKey ? .95 : .78);
      };
      key.onlostpointercapture=()=>{
        if(key.dataset.note)this.off(+key.dataset.note);
        delete key.dataset.note;
      };
      key.onclick=e=>{
        if(e.detail||!this.active())return;
        const m=this.octave+i;
        this.on(m,e.shiftKey ? .95 : .78);setTimeout(()=>this.off(m),220);
      };
  }
  keyboard(root,held){
    let white=0;
    const keys=SIGN.map((letter,i)=>{
      const key=document.createElement('button');
      const sharp=[1,3,6,8,10].includes(i%12);
      key.className=sharp?'sharp':'natural';
      if(sharp)key.style.left=(100*white/11)+'%';
      else white++;
      key.textContent=letter.toUpperCase();
      this.bindKey(key,i);
      root.append(key);
      return key;
    });
    this.refresh=()=>{
      document.querySelector('#octave').textContent='Octave '+(this.octave/12-1);
      document.querySelector('#downOct').disabled=this.octave===24;
      document.querySelector('#upOct').disabled=this.octave===84;
      keys.forEach((key,i)=>{
        key.disabled=!this.active();
        key.classList.toggle('sounding',held.has(this.octave+i));
      });
    };
    document.querySelector('#downOct').onclick=()=>this.shift(-12);
    document.querySelector('#upOct').onclick=()=>this.shift(12);
    this.refresh();
  }
  async midi() { if (!navigator.requestMIDIAccess) throw new Error('This browser cannot reach MIDI keyboards. Chrome and Edge can.'); const a = await navigator.requestMIDIAccess(), bind = () => { this.inputs = [...a.inputs.values()]; for (const i of this.inputs) i.addEventListener('midimessage', ({ data: [s, m, v] }) => { if (!this.active()) return; const t = s & 0xf0; if (t === 0x90 && v) this.on(m, v / 127); else if (t === 0x80 || t === 0x90) this.off(m); }); }; a.onstatechange = bind; bind(); return this.inputs.length; }
}
