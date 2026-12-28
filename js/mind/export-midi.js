// A repeatable multitrack take. MIDI players use their own General MIDI sounds.
import {songBand} from './songbook.js';
const ppq=480;
function vlq(x){
  const out=[x&127];
  while((x>>>=7)>0)out.unshift((x&127)|128);
  return out;
}
const bytes=s=>[...new TextEncoder().encode(s)];
const word=n=>[n>>8&255,n&255];
function text(type,s){const b=bytes(s);return [255,type,...vlq(b.length),...b];}
function track(events,end){
  const data=[];
  let last=0;
  for(const [tick,...msg] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
    data.push(...vlq(tick-last),...msg); last=tick;
  }
  data.push(...vlq(Math.max(0,end-last)),255,47,0);
  return [...bytes('MTrk'),...word(data.length>>>16),...word(data.length),...data];
}
const patches={steinway:0,rhodes:4,hammond:16,clavinet:7,virus:81,prophet:89,jp8000:80,vibraphone:11};
export function midi(song,cast){
  const b=songBand(song,cast,51),us=Math.round(60000000/song.bpm);
  const meta=[[0,...text(3,song.title)],[0,...text(2,'CC0-1.0')],[0,255,81,3,us>>16,...word(us)],[0,255,88,4,b.beats,2,24,8]];
  const parts=new Map(cast.map((p,i)=>{
    const drum=p.info.family==='drums',ch=drum?9:i>=9?i+1:i;
    const events=[[0,...text(3,p.info.name)]];
    if(!drum)events.push([0,192+ch,patches[p.instrument]??p.info.sound.gm??0]);
    return [p.id,{ch,events,tails:new Map()}];
  }));
  while(!b.done){
    const bar=b.bar();
    meta.push([bar.t0*ppq,...text(6,bar.state.why+'  '+bar.state.chord)]);
    for(const n of bar.notes){
      const {ch,events,tails}=parts.get(n.who);
      const m=Math.round(n.m),tick=Math.round(n.at*ppq),prev=tails.get(m);
      if(prev&&prev[0]>tick)prev[0]=tick;
      const off=[tick+Math.max(1,Math.round(n.d*ppq)),128+ch,m,0];
      events.push([tick,144+ch,m,Math.max(1,Math.round(n.v*118))],off);
      tails.set(m,off);
    }
  }
  const tracks=[meta,...Array.from(parts.values(),p=>p.events)];
  return Uint8Array.from([...bytes('MThd'),0,0,0,6,0,1,...word(tracks.length),...word(ppq),...tracks.flatMap(t=>track(t,b.t*ppq))]);
}

// User performances retain their own authorship. Export one full loop per track.
export function loopMidi({bpm,bars,tracks},library){
  const us=Math.round(60000000/bpm),end=bars*4*ppq;
  const parts=[[[0,255,81,3,us>>16,...word(us)],[0,255,88,4,4,2,24,8]]];
  tracks.forEach(({instrument,notes},i)=>{
    const info=library[instrument],ch=info.family==='drums'?9:i;
    const events=[[0,...text(3,info.name)]];
    if(ch!==9)events.push([0,192+ch,patches[instrument]??info.sound.gm??80]);
    for(const n of notes){
      const t=Math.round(n.t*ppq);
      events.push([t,144+ch,n.m,Math.max(1,Math.round(n.v*127))],
        [Math.min(end,Math.max(t+1,Math.round((n.t+n.d)*ppq))),128+ch,n.m,0]);
    }
    parts.push(events);
  });
  return Uint8Array.from([...bytes('MThd'),0,0,0,6,0,1,...word(parts.length),...word(ppq),...parts.flatMap(t=>track(t,end))]);
}
