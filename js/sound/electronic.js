// Synthesized from oscillators and a short noise buffer. No external records or loops.
export class Electronic {
  constructor(ctx,out,id){
    Object.assign(this,{ctx,out,id,active:new Set(),held:new Map()});
  }
  live(m,v,on){
    this.held.get(m)?.release();
    if(on){
      const voice=this.play(m,{v},this.ctx.currentTime+.003,30);
      this.held.set(m,voice);
    }
  }
  hush(){
    for(const voice of this.active)voice.release();
    this.held.clear();
  }
  play(m,n,t,d){
    const {ctx:c,id}=this, sources=[],amp=c.createGain(),filter=c.createBiquadFilter();
    filter.connect(amp).connect(this.out);
    const f=440*2**((m-69)/12),v=Math.min(1,n.v);
    let level=.075,attack=.006,tail=.13,decay=0;
    const sweep=(p,a,b,time)=>{
      p.setValueAtTime(a,t);
      p.exponentialRampToValueAtTime(b,t+time);
    };
    const osc=(wave,hz,dest=filter)=>{
      const s=c.createOscillator();
      s.type=wave;s.frequency.value=hz;s.connect(dest);sources.push(s);
      return s.frequency;
    };
    const noise=()=>{
      if(!this.buffer){
        this.buffer=c.createBuffer(1,Math.floor(c.sampleRate*.6),c.sampleRate);
        const a=this.buffer.getChannelData(0);
        for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      }
      const s=c.createBufferSource();
      s.buffer=this.buffer;s.loop=true;s.connect(filter);sources.push(s);
    };
    filter.frequency.value=8000;
    if(id==='beatbox'){
      // GM percussion, with a second playable row starting at middle C.
      const key=m>=60?[36,37,38,39,42,45,46,49,51,50,56,41][m%12]:m;
      attack=.002;tail=.025;level=.16;
      if(key<=36){
        sweep(osc('sine',52),172,49,.085);d=.46;
      }else if([41,43,45,47,48,50].includes(key)){
        sweep(osc('sine',f),f*2,f,.06);d=.29;
      }else if(key<=40){
        noise();osc('triangle',key===37?530:185);
        filter.type='bandpass';filter.frequency.value=1200;filter.Q.value=.38;d=key===37?.06:.19;
      }else{
        noise();filter.type='highpass';filter.frequency.value=6400;
        d=[42,44].includes(key)?.065:.38;level=.085;
      }
      decay=d;
    }else if(id==='vinyl'){
      const p=osc('sawtooth',f);
      noise();filter.type='bandpass';filter.Q.value=2;
      d=Math.min(.36,d);tail=.045;level=.115;
      sweep(p,f*.36,f*1.9,d*.38);
      p.exponentialRampToValueAtTime(f*.22,t+d);
      sweep(filter.frequency,580,3100,d*.38);
      filter.frequency.exponentialRampToValueAtTime(470,t+d);
    }else if(id==='push'){
      const carrier=osc('sine',f),index=c.createGain();
      osc('sine',2*f,index);index.connect(carrier);
      sweep(index.gain,f*3*v,8,.29);decay=1.6;tail=.29;
    }else if(id==='acid'){
      osc('sawtooth',f);filter.Q.value=12;
      sweep(filter.frequency,Math.min(7500,f*(10+25*v)),f*1.4,.19);
      level=.105;tail=.055;
    }else if(id==='cdj'){
      for(const detune of [-9,0,9])osc('sawtooth',f*2**(detune/1200));
      sweep(filter.frequency,6200,Math.max(580,f*2),.22);
      level=.038;decay=.85;
    }else{
      osc('triangle',f);osc('square',f*1.004);
      sweep(filter.frequency,390,2800,.35);attack=Math.min(.07,d*.45);tail=.37;level=.046;
    }
    const g=amp.gain;
    g.setValueAtTime(0,t);g.linearRampToValueAtTime(level*v,t+attack);
    if(decay)g.setTargetAtTime(.00001,t+attack,decay/4);
    g.setTargetAtTime(0,t+d,tail/5);
    const voice={release:()=>{
      const now=c.currentTime;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0,now,.008);
      for(const s of sources)s.stop(now+.05);
    }};
    this.active.add(voice);
    sources[0].onended=()=>{
      this.active.delete(voice);
      if(this.held.get(m)===voice)this.held.delete(m);
      amp.disconnect();
    };
    for(const s of sources){s.start(t);s.stop(t+d+tail);}
    return voice;
  }
}
