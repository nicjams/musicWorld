// Musical positions are in beats. Keep a single audio clock across overdubs.
export const lane=instrument=>({instrument,notes:[],muted:false});
export function newProject(){
  return {bpm:100,bars:2,tracks:['beatbox','bass','rhodes','guitar'].map(lane)};
}
export function putNote(track,n){
  const index=track.notes.findIndex(x=>x.m===n.m&&Math.abs(x.t-n.t)<.001);
  if(index<0)track.notes.push(n);
  else track.notes[index]=n;
  track.notes.sort((a,b)=>a.t-b.t||a.m-b.m);
}
export class Loop {
  constructor(project,output){
    this.p=project;
    this.out=output;
    this.pending=new Map();
    this.running=false;
  }
  get sec(){return 60/this.p.bpm;}
  get length(){return this.p.bars*4;}
  beat(now){return (now-this.origin)/this.sec;}
  start(now,order=[]){
    this.stop(now);
    this.captured=new WeakMap();
    this.running=true;
    this.cursor=order.length?-4:0;
    this.origin=now+.09-this.cursor*this.sec;
    this.first=0;
    this.order=order;
  }
  arm(now,index){
    if(!this.running)return this.start(now,[index]);
    const b=this.beat(now);
    this.first=Math.ceil((b+.001)/this.length)*this.length;
    this.order=[index];
  }
  recording(b){
    const pass=Math.floor((b-this.first)/this.length);
    return this.order[pass]??-1;
  }
  press(m,v,now){
    if(!this.running)return;
    const b=this.beat(now),i=this.recording(b);
    if(i<0)return;
    this.release(m,now);
    const local=b%this.length,t=Math.min(this.length-.25,Math.round(local*4)/4);
    const note={t,m,v,d:.24};
    this.captured.set(note,Math.floor(b/this.length));
    putNote(this.p.tracks[i],note);
    this.pending.set(m,{note,b});
  }
  release(m,now){
    const hit=this.pending.get(m);
    if(!hit)return;
    const {note,b}=hit;
    note.d=Math.min(this.length-note.t,Math.max(.1,this.beat(now)-b));
    this.pending.delete(m);
  }
  stop(now){
    for(const m of this.pending.keys())this.release(m,now);
    this.running=false;this.order=[];
  }
  tick(now,click){
    if(!this.running)return;
    const b=this.beat(now),end=b+.11/this.sec;
    const start=Math.max(this.cursor,b-.06);
    // Schedule half-open intervals, even across a loop boundary.
    for(let beat=Math.ceil(start);beat<end;beat++){
      if(click||beat<0)this.out.click(this.origin+beat*this.sec,beat%4===0);
    }
    for(let cycle=Math.max(0,Math.floor(start/this.length));cycle*this.length<end;cycle++){
      const base=cycle*this.length;
      this.p.tracks.forEach((track,i)=>{
        if(track.muted)return;
        for(const n of track.notes){
          // A live attack was already monitored, even if quantized slightly ahead.
          if(this.captured.get(n)===cycle)continue;
          const at=base+n.t;
          if(at>=start&&at<end)this.out.play(i,n,this.origin+at*this.sec,this.sec);
        }
      });
    }
    this.cursor=end;
  }
}
