// Audio-rate textures and scattered, independently panned calls. No recordings.
export const landscapes=[
  ['brook','Running brook'],['rain','Light rain'],['drips','Dripping leaves'],['surf','Breaking waves'],
  ['birds','Songbirds'],['dove','Distant doves'],['terns','Terns'],['wind','Wind'],
  ['crickets','Field crickets'],['fire','Campfire'],['ice','Singing lake ice']
];
// What each place sounds like before anybody touches the sliders. Rooms without a mix of their own start with the meadow's.
export const MIXES={
  meadow:{brook:42,birds:24,dove:12,wind:29,crickets:9},
  cove:{surf:46,terns:26,wind:16},
  canyon:{fire:38,wind:24,crickets:22,dove:7},
  tarn:{wind:34,ice:30},
  hollow:{brook:34,rain:15,drips:42,birds:13}
};
const rand=(a,b)=>a+Math.random()*(b-a);
export class Nature{
  constructor(ctx,out){
    this.ctx=ctx;this.layers={};this.out=ctx.createGain();this.out.connect(out);
    this.out.gain.value=0;this.out.gain.setTargetAtTime(1,ctx.currentTime,.65);
    this.sources=new Set();
    for(const [id] of landscapes){
      const gain=ctx.createGain();gain.gain.value=0;gain.connect(this.out);
      this.layers[id]={gain,next:ctx.currentTime+rand(.3,4)};
    }
    // Offset the channels of a seamless noise bed. Filters and slow modulation
    // have independent rates so the water and foliage never pulse together.
    const noise=ctx.createBuffer(2,ctx.sampleRate*7,ctx.sampleRate);
    for(let j=0;j<2;j++){
      const a=noise.getChannelData(j);
      for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1;
    }
    for(const [id,f,q,level,rate] of [
      ['brook',1050,.68,.19,.091],['brook',370,.8,.16,.127],
      ['rain',4200,.61,.12,.062],['surf',340,.58,.36,.108],
      ['surf',1730,.8,.13,.103],['fire',240,.7,.13,.21],['fire',950,.6,.035,.33],['wind',560,.95,.22,.046],['wind',1800,.6,.075,.084]
    ]){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      src.buffer=noise;src.loop=true;filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q;
      gain.gain.value=level;src.connect(filter).connect(gain).connect(this.layers[id].gain);
      const lfo=ctx.createOscillator(),depth=ctx.createGain();
      lfo.frequency.value=rate;depth.gain.value=level*(id==='surf'?.85:.32);
      lfo.connect(depth).connect(gain.gain);lfo.start();src.start(0,rand(0,6));
      this.sources.add(src);this.sources.add(lfo);
    }
    this.timer=setInterval(()=>this.tick(),140);
  }
  mix(levels){
    for(const [id,l] of Object.entries(this.layers)){
      l.level=levels[id]/100;
      l.gain.gain.setTargetAtTime(l.level,this.ctx.currentTime,.14);
    }
  }
  tone(id,t,hz,end,d,volume,pan){
    const c=this.ctx,o=c.createOscillator(),a=c.createGain(),p=c.createStereoPanner();
    p.pan.value=pan;
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
    a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(volume,t+d*.23);
    a.gain.exponentialRampToValueAtTime(.00001,t+d);
    o.connect(a).connect(p).connect(this.layers[id].gain);o.start(t);o.stop(t+d);
    this.sources.add(o);o.onended=()=>this.sources.delete(o);
  }
  tick(){
    const now=this.ctx.currentTime;
    for(const id of ['brook','birds','crickets','dove','terns','drips','fire','ice']){
      const layer=this.layers[id];
      if(!layer.level||layer.next>now+.25)continue;
      const t=Math.max(now+.03,layer.next),pan=rand(-.88,.88);
      const call=(...args)=>this.tone(id,...args,pan);
      if(id==='brook'){
        const f=rand(350,990);call(t,f,f*1.7,.093,.013);layer.next=t+rand(.09,.46);
      }else if(id==='birds'){
        const f=rand(1450,2300);
        call(t,f,f*1.4,.18,.055);call(t+.22,f*1.28,f*.84,.22,.047);
        if(Math.random()<.6)call(t+.52,f*.94,f*1.16,.12,.035);
        layer.next=t+rand(5,16);
      }else if(id==='dove'){
        const f=rand(330,425);call(t,f,f*.96,.36,.07);call(t+.35,f*1.1,f,.85,.085);
        layer.next=t+rand(13,30);
      }else if(id==='terns'){
        // Two or three rasping, falling cries.
        const f=rand(2300,3100),n=2+Math.floor(rand(0,2));
        for(let i=0;i<n;i++){call(t+i*.27,f*1.12,f*.74,.19,.036);call(t+i*.27,f*1.68,f*1.15,.15,.011);}
        layer.next=t+rand(4,14);
      }else if(id==='drips'){
        const f=rand(620,2100);call(t,f*.72,f*1.35,.075,.06);
        if(Math.random()<.35)call(t+rand(.09,.2),f*.9,f*1.6,.06,.032);
        layer.next=t+rand(.12,1.3);
      }else if(id==='fire'){
        for(let i=0,n=1+Math.floor(rand(0,4));i<n;i++){const f=rand(900,4200);call(t+rand(0,.12),f,f*.4,rand(.008,.022),rand(.03,.12));}
        layer.next=t+rand(.05,.55);
      }else if(id==='ice'){
        // A crack runs across the lake: high to low, with its echo.
        const f=rand(900,1900);call(t,f,f*.11,.62,.075);call(t+.34,f*.8,f*.1,.8,.03);call(t+.02,f*.21,f*.05,1.5,.06);
        layer.next=t+rand(9,26);
      }else{
        const f=rand(3600,4400);
        for(let i=0;i<5;i++)call(t+i*.059,f,f*1.015,.053,.029);
        layer.next=t+rand(.7,2.5);
      }
    }
  }
  dispose(){
    clearInterval(this.timer);
    const t=this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0,t,.05);
    for(const s of this.sources)s.stop(t+.32);
    setTimeout(()=>this.out.disconnect(),400);
  }
}

export function natureMixer(root,sound,store){
  let running=false,room,place='meadow',enabled=false,engine=null,levels={};
  const defaults=()=>Object.fromEntries(landscapes.map(([id])=>[id,MIXES[place][id]||0]));
  // The meadow keeps the key it always had, so that nobody loses a mix.
  const key=()=>place==='meadow'?'nature':'nature.'+place;
  root.innerHTML='<h2>Nature sounds</h2><label class="tick"><input type="checkbox"> Mix with the music</label><p class="hint">Generated live during playback. Your levels stay in this browser, one mix for each landscape.</p>';
  const toggle=root.querySelector('input'),rows=new Map();
  function sync(){
    if(running&&enabled&&sound.ctx){
      engine??=new Nature(sound.ctx,sound.out);engine.mix(levels);
    }else{engine?.dispose();engine=null;}
    toggle.checked=enabled;
  }
  function draw(){for(const [id,[input,value]] of rows){input.value=levels[id];value.textContent=input.value+'%';}}
  toggle.onchange=()=>{enabled=toggle.checked;sync();};
  for(const [id,label] of landscapes){
    const row=document.createElement('label');
    row.innerHTML='<span>'+label+'</span><input type="range" min="0" max="100"><output></output>';
    const input=row.querySelector('input'),value=row.querySelector('output');
    rows.set(id,[input,value]);
    input.oninput=()=>{
      levels[id]=+input.value;value.textContent=input.value+'%';
      enabled=true;sync();store.set(key(),levels);
    };
    root.append(row);
  }
  const reset=document.createElement('button');
  reset.textContent='Restore this mix';reset.className='quiet';
  reset.onclick=()=>{levels=defaults();enabled=true;draw();sync();store.set(key(),levels);};
  root.append(reset);
  function load(id){place=MIXES[id]?id:'meadow';levels={...defaults(),...store.get(key(),{})};draw();}
  load('meadow');
  return {room(id){if(room!==id){room=id;load(id);enabled=!!MIXES[id];sync();}},
    playing(on){running=on;sync();}};
}
