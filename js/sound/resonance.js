// Attack, tail in seconds, additive partials: frequency ratio, amplitude, fraction of decay time.
// held: sounds as long as the note lasts; bend: cents it starts away from the pitch; waver: vibrato in cents;
// gain: evens out how loud the sounds seem; air: how much breath or bow noise comes with the tone; knock: a short thud of wood, clay or a finger.
const timbres={
  shellhorn:[.34,.7,[[1,1,1],[2,.36,.8],[3,.17,.6],[4,.07,.5],[5,.03,.4]],{held:true,bend:-32,waver:7,air:.05}],
  tideharp:[.03,3.1,[[1,.9,1],[1.003,.3,1],[2,.22,.55],[3,.1,.4],[4.01,.03,.25]]],
  seaglass:[.012,3.4,[[1,.62,1],[1.004,.24,.95],[2.76,.17,.42],[5.4,.055,.2],[8.9,.02,.1]],{gain:1.55}],
  driftwood:[.006,.85,[[1,1,1],[3.93,.16,.28],[9.2,.04,.1]],{knock:.34}],
  canyonflute:[.13,.5,[[1,1,1],[2,.2,.8],[3,.05,.6]],{held:true,bend:-46,waver:15,air:.085}],
  slide:[.018,2.1,[[1,.8,1],[2,.42,.7],[3,.2,.5],[4,.12,.35],[5,.07,.25],[7,.02,.15]],{gain:1.3,bend:-120,waver:13}],
  stones:[.004,2.3,[[1,.85,1],[2.68,.2,.5],[5.15,.07,.2],[1.006,.2,.9]],{gain:1.55,knock:.16}],
  claypots:[.008,.8,[[1,1.1,1],[1.52,.22,.5],[2.4,.06,.2]],{gain:1.15,bend:210,knock:.42}],
  airvoice:[.62,1.5,[[1,.85,1],[1.004,.3,1],[2,.3,.8],[3,.15,.6],[4,.03,.5]],{held:true,bend:-22,waver:19,air:.035}],
  frostcello:[.75,1.7,[[1,.62,1],[2,.42,.85],[3,.27,.7],[4,.15,.6],[5,.08,.5],[6,.04,.4]],{gain:1.2,held:true,waver:9,air:.05}],
  glassharp:[.9,2.6,[[1,.9,1],[1.002,.35,1],[2,.1,.7],[3.01,.03,.5]],{held:true,waver:4,air:.012}],
  icebells:[.003,4.2,[[1,.5,1],[2.004,.24,.7],[3.01,.09,.4],[5.43,.05,.22],[9.1,.015,.1]],{gain:1.8}],
  rainreed:[.12,.45,[[1,.9,1],[3,.3,.8],[5,.1,.6],[2,.07,.7],[7,.03,.5]],{held:true,bend:-14,waver:8,air:.03}],
  mossguitar:[.005,2.2,[[1,.9,1],[2,.34,.6],[3,.15,.4],[4,.07,.28],[5,.03,.2]],{knock:.09}],
  chimes:[.004,.7,[[1,.95,1],[2.8,.17,.3],[5.1,.05,.14]],{gain:1.4,knock:.24}],
  raindrum:[.008,1.9,[[1,1,1],[2.01,.3,.6],[3.02,.1,.42],[4.4,.05,.2]],{gain:1.3,knock:.07}],
  bamboo:[.24,.43,[[1,1,1],[2,.13,.9],[3,.065,.75],[4,.018,.5]],{held:true,bend:-7}],
  windharp:[.085,2.5,[[1,.85,1],[1.002,.26,1],[2,.26,.64],[3,.12,.45],[5,.04,.23]]],
  bowls:[.65,3.8,[[1,.78,1],[1.003,.34,1],[2.01,.17,.77],[2.98,.07,.46],[5.24,.024,.33]],{held:true}],
  tongue:[.022,2.25,[[1,1,1],[2,.24,.63],[3.01,.14,.5],[4.18,.065,.23],[6.31,.025,.13]]]
};
export class Resonance{
  constructor(ctx,out,id){
    this.ctx=ctx;this.out=out;this.id=id;this.active=new Set();
  }
  play(m,n,t,d){
    const {ctx,id}=this,[attack,tail,partials,{held=false,bend=0,waver=0,air=0,knock=0,gain=1}={}]=timbres[id];
    const f=440*2**((m-69)/12),a=Math.min(attack,d*.55);
    const amp=ctx.createGain(),sources=[];
    let main=null;
    amp.connect(this.out);
    const hit={m,sources,amp};
    this.active.add(hit);
    // One slow vibrato for all partials, arriving late as it does with players.
    let wave=null;
    if(waver&&d>.7){
      wave=ctx.createGain();wave.gain.setValueAtTime(0,t);wave.gain.setValueAtTime(0,t+a);
      wave.gain.linearRampToValueAtTime(waver,t+a+Math.min(1.1,d*.5));
      const lfo=ctx.createOscillator();lfo.frequency.value=4.3+.9*Math.random();
      lfo.connect(wave);lfo.start(t);lfo.stop(t+d+tail+.1);sources.push(lfo);
    }
    if(air||knock)this.breath(hit,f,t,held?d:.09,air*n.v,knock*n.v,a);
    for(const [ratio,weight,decay] of partials){
      if(f*ratio>ctx.sampleRate*.42)continue;
      const o=ctx.createOscillator(),g=ctx.createGain();
      const peak=.28*gain*weight*n.v;
      o.frequency.value=f*ratio;
      if(bend){
        o.detune.setValueAtTime(bend,t);
        o.detune.linearRampToValueAtTime(0,t+Math.max(.045,Math.min(.16,a)));
      }
      wave?.connect(o.detune);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(peak,t+a);
      if(held)g.gain.linearRampToValueAtTime(peak*.76,t+d);
      const end=t+(held?d:a)+tail*decay;
      g.gain.exponentialRampToValueAtTime(.00001,end);
      o.connect(g).connect(amp);o.start(t);o.stop(end+.02);
      sources.push(o);main??=o;
    }
    main.onended=()=>{amp.disconnect();this.active.delete(hit);};
    if(this.active.size>20)this.release(this.active.values().next().value);
  }
  // Filtered noise: breath and bow while a note is held, or the tap that starts it.
  breath(hit,f,t,d,air,knock,a){
    const {ctx}=this;
    if(!this.noise){
      this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const x=this.noise.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=2*Math.random()-1;
    }
    for(const [level,hz,q,rise,long] of [[air,f*2,.9,a,d],[knock,Math.min(1800,f*1.6),1.1,.002,.05]]){
      if(!level)continue;
      const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
      s.buffer=this.noise;s.loop=true;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+rise);
      g.gain.setTargetAtTime(0,t+Math.max(rise,long),.05);
      s.connect(filter).connect(g).connect(hit.amp);s.start(t,Math.random());s.stop(t+Math.max(rise,long)+.4);
      hit.sources.push(s);
    }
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
