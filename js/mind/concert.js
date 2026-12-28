import {drift,isPlace} from './places.js';
// One band and one beat timeline for the entire set, including all tempo and meter changes.
import {Band} from './band.js';
import {chart,arrangement} from './songbook.js';
import {keyOf,make,near} from './theory.js';
import {STYLES} from './styles.js';
import {SETS} from '../../data/setlists.js';

function chairs(b,song,index){
  const players=b.players.filter(p=>p.roles.includes('lead') && p.roles[0]!=='bass');
  const melodic=players.length?players:b.players.filter(p=>p.info.family!=='drums');
  const native=melodic.filter(p=>p.instrument===song.instruments[0]);
  const pool=native.length?native:melodic;
  const front=pool[index%pool.length];
  const reply=b.r.pick(melodic.filter(p=>p!==front));
  return {front,reply};
}

export class Concert extends Band {
  constructor(band,cast,seed=1,start=0){
    const set=SETS[band.id],first=set[start];
    super({cast,seed,style:first.style,key:first.key,mode:first.mode,tempo:first.bpm});
    this.set=set;
    this.index=start;
    this.bandName=band.name;
    this.protocol={name:band.name+' live'};
    this.ambient=isPlace(band.id);
    this.story=this.ambient?drift(this,band.id):this.perform();
    this.destination=null;
    this.crossing=false;
  }
  // Never cancel scheduled notes. Honor a new cue on the next four-bar boundary.
  segue(to=this.ambient?(this.index+1)%this.set.length:this.index+1){
    if(this.done||this.crossing||!this.set[to]||to===this.index)return false;
    this.destination=to;
    return true;
  }
  bar(){
    const result=super.bar();
    // Snapshot the transport here. The scheduler may already be planning the next tune when this is displayed.
    result.state.concert={index:this.index,to:this.crossing?this.destination:null,
      section:this.last.section??'Final chord',beatCount:this.beats};
    return result;
  }
  *perform(){
    while(true){
      const index=this.index, song=this.set[index], bars=chart(song);
      const live={...chairs(this,song,index),closer:index===this.set.length-1,
        stretch:index===2||this.r.chance(song.style==='jam'?.65:.18),
        trade:['swing','bluegrass','second-line'].includes(song.style)||this.r.chance(.32),
        level:[.93,1,.98,.82,1.04,1.12][index]??1,lift:-1};
      this.tune({style:song.style,key:song.key,mode:song.mode,tempo:song.bpm,form:bars.map(x=>x.chord)});
      this.song=song;
      let exit=bars.at(-1).chord;
      for(const plan of arrangement(this,bars,live)){
        yield plan;
        if(plan.end)return;
        if(this.asked('key')&&this.destination===null)this.segue();
        if(this.destination!==null&&(plan.sectionBar+1)%4===0){
          exit=this.now?.[0]??this.form[(this.n-1-this.formAt)%this.form.length];
          break;
        }
      }
      this.destination??=index+1;
      this.crossing=true;
      yield* bridge(this,exit,live.front);
      this.index=this.destination;
      this.destination=null;
      this.crossing=false;
    }
  }
}

// Reharmonize a fragment the outgoing lead actually played, then preview the next hook.
// The rhythm section carries the pulse across the midpoint while the new groove comes in.
function* bridge(b,exit,front){
  const next=b.set[b.destination], incoming=chart(next), target=incoming[0].chord;
  const lead=b.by.get(b.lead)??front;
  const source=b.room.of(lead?.id??null,b.t-2*b.beats,b.t).filter(n=>!n.drum).slice(-4);
  const nextLead=chairs(b,next,b.destination).front;
  const swing=b.swing;
  const start=b.bpm, difference=Math.abs(start-next.bpm);
  const meterChange=b.beats!==STYLES[next.style].beats;
  // Use whole four-bar phrases and limit the pulse change per bar to about 6%.
  const length=4*Math.max(meterChange||difference>20?2:1,
    Math.ceil(Math.abs(Math.log(next.bpm/start))/(4*Math.log(1.06))));
  const half=length/2;
  const dominant=make(target.root+7,'7');
  const pivot=[make(target.root+2,target.minor?'hdim':'m7'),make(target.root+5,'maj7'),make(exit.root,'sus')]
    .sort((a,c)=>overlap(c,exit,target)-overlap(a,exit,target))[0];
  const changes=Array.from({length},(_,i)=>i<half-1?exit:i<half+1?pivot:i<length-1?dominant:target);
  // Four-bar links still need a dominant before the downbeat.
  changes[length-2]=dominant;
  b.formAt=b.n;b.form=changes;
  for(let i=0;i<length;i++){
    const x=(i+1)/(length+1),bpm=Math.round(start*(next.bpm/start)**x);
    if(i===half){
      b.tune({style:next.style,key:keyOf(next.key),mode:next.mode,tempo:bpm,form:changes.slice(i)});
      if(lead&&nextLead)b.cue(lead.id,nextLead.id,'nod');
    }
    b.swing=swing+(STYLES[next.style].swing-swing)*x;
    const singer=i<half?lead:nextLead;
    const energy=.37+.38*Math.abs(2*x-1),parts=b.support(singer?.id,energy);
    if(i===0)b.say('Into '+next.title);
    if(i===0&&source.length&&singer){
      const span=Math.max(1,source.at(-1).t-source[0].t+.5);
      const scale=Math.min(1,b.beats/span);
      parts[singer.id]={role:'lead',play:source.map(n=>({
        m:near(n.m,exit.tones),t:(n.t-source[0].t)*scale,d:Math.min(n.d,.45)*scale,v:n.v*.87
      }))};
    }
    if(i===length-1&&singer){
      const fragment=incoming[0].notes.slice(0,3);
      parts[singer.id]={role:'lead',play:fragment.map(n=>({...n,d:Math.min(n.d,.55),v:.56}))};
    }
    if(i===half-1)for(const p of b.players){
      if(p.roles.includes('drums'))parts[p.id]={role:'drums',only:'time'};
      else if(p!==singer&&!p.roles.includes('bass'))parts[p.id].gain=.38;
    }
    yield {phase:'segue',section:'Segue',energy,bpm,parts,lead:singer?.id,
      chords:[changes[i]],why:'Into '+next.title+' · '+(i+1)+'/'+length};
  }
}
function overlap(c,a,b){
  return c.tones.reduce((sum,n)=>sum+Number(a.tones.includes(n))+Number(b.tones.includes(n)),0);
}
