// Additive partials: frequency ratio, amplitude, fraction of decay time.
const timbres={
  bamboo:[.24,.43,[[1,1,1],[2,.13,.9],[3,.065,.75],[4,.018,.5]]],
  windharp:[.085,2.5,[[1,.85,1],[1.002,.26,1],[2,.26,.64],[3,.12,.45],[5,.04,.23]]],
  bowls:[.65,3.8,[[1,.78,1],[1.003,.34,1],[2.01,.17,.77],[2.98,.07,.46],[5.24,.024,.33]]],
  tongue:[.022,2.25,[[1,1,1],[2,.24,.63],[3.01,.14,.5],[4.18,.065,.23],[6.31,.025,.13]]]
};
export class Resonance{
  constructor(ctx,out,id){
    this.ctx=ctx;this.out=out;this.id=id;this.active=new Set();
  }
  play(m,n,t,d){
    const {ctx,id}=this,[attack,tail,partials]=timbres[id];
    const f=440*2**((m-69)/12),a=Math.min(attack,d*.55);
    const amp=ctx.createGain(),sources=[];
    amp.connect(this.out);
    const hit={m,sources,amp};
    this.active.add(hit);
    const held=id==='bamboo'||id==='bowls';
    for(const [ratio,weight,decay] of partials){
      if(f*ratio>ctx.sampleRate*.42)continue;
      const o=ctx.createOscillator(),g=ctx.createGain();
      const peak=.28*weight*n.v;
      o.frequency.value=f*ratio;
      if(id==='bamboo'){
        o.detune.setValueAtTime(-7,t);
        o.detune.linearRampToValueAtTime(0,t+a);
      }
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(peak,t+a);
      if(held)g.gain.linearRampToValueAtTime(peak*.76,t+d);
      const end=t+(held?d:a)+tail*decay;
      g.gain.exponentialRampToValueAtTime(.00001,end);
      o.connect(g).connect(amp);o.start(t);o.stop(end+.02);
      sources.push(o);
    }
    sources[0].onended=()=>{amp.disconnect();this.active.delete(hit);};
    if(this.active.size>20)this.release(this.active.values().next().value);
  }
  release(hit){
    const t=this.ctx.currentTime;
    hit.amp.gain.setTargetAtTime(0,t,.055);
    for(const o of hit.sources)o.stop(t+.35);
    this.active.delete(hit);
  }
  live(m,v,on){
    for(const h of this.active)if(h.live&&h.m===m)this.release(h);
    if(on){this.play(m,{v},this.ctx.currentTime,12);[...this.active].at(-1).live=true;}
  }
  hush(){for(const h of this.active)this.release(h);}
}
