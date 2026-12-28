import {Band} from './band.js';
import {chord,keyOf,MODES,mod} from './theory.js';
import {STYLES} from './styles.js';
import {INSTRUMENTS} from '../instruments.js';

// Pick specialists where possible, with a different player for every chair.
export function lineup(song,people){
  const available=new Set(Object.keys(people));
  return song.instruments.map(i=>{
    const ids=[...available];
    const id=ids.find(k=>people[k].plays[0]===i) ?? ids.find(k=>people[k].plays.includes(i)) ??
      ids.find(k=>INSTRUMENTS[people[k].plays[0]].family===INSTRUMENTS[i].family) ?? ids[0];
    available.delete(id);
    return [id,i];
  });
}
export function chart(song){
  const key=keyOf(song.key),scale=MODES[song.mode],beats=STYLES[song.style].beats;
  const root=key>6?48+key:60+key;
  return song.theme.map((word,i)=>{
    const notes=[],step=beats/word.length;
    for(let j=0;j<word.length;j++){
      if(word[j]==='.'||word[j]==='_')continue;
      const degree=parseInt(word[j],16)-1;
      const m=root+12*Math.floor(degree/7)+scale[mod(degree,7)];
      let k=j+1;
      while(word[k]==='_')k++;
      const length=(k-j)*step;
      notes.push({m,t:j*step,d:length*(length>=1?.96:.82),v:j===0?.84:.73,
        art:length>=1.5?'vib':undefined});
    }
    return {chord:chord(song.changes[i],key),notes};
  });
}

export function songBand(song,cast,seed=1){
  const b=new Band({cast,seed,style:song.style,key:song.key,mode:song.mode,tempo:song.bpm});
  const bars=chart(song);
  b.song=song;
  b.protocol={name:song.title};
  b.story=arrangement(b,bars);
  return b;
}
function* arrangement(b,bars){
  const {song}=b;
  const players=b.players.filter(p=>p.roles.includes('lead'));
  const front=players[0]??b.players.find(p=>!p.info.kit&&p.info.family!=='drums');
  const reply=players.find(p=>p!==front&&p.roles[0]!=='bass');
  const sections=[...song.form].flatMap(c=>Array.from({length:4},(_,i)=>4*(c.charCodeAt(0)-65)+i));
  const cycle=bars.map((_,i)=>i);
  const plan=[
    ['Theme',sections,.55],['Solo',cycle,.78],['Return',cycle,.68]
  ];
  let solo=reply??front;
  for(const [label,order,level] of plan){
    b.formAt=b.n;
    b.form=order.map(i=>bars[i].chord);
    b.melody={bars:order.length,notes:order.flatMap((i,j)=>bars[i].notes.map(n=>({...n,t:n.t+j*b.beats})))};
    for(const [j,i] of order.entries()){
      const request=b.asked('solo');
      if(request)solo=b.by.get(request.who)??solo;
      const open=label==='Solo',back=label==='Return',phrase=Math.floor(j/4);
      const singer=open?solo:(!back&&phrase%2===1&&reply?reply:front);
      const energy=level+.07*(j%4)/3;
      const parts=b.support(singer?.id,energy);
      if(singer&&!open){
        parts[singer.id]={role:'lead',play:b.sing(j,singer),gain:1.14};
        if(reply&&back&&i>=4&&reply.info.family!=='drums'){
          parts[reply.id]={role:'lead',play:b.sing(j,reply,true),gain:.64};
        }
      }
      if(!j)b.say(open?(singer?b.name(singer.id)+' takes a chorus':'Open chorus'):back?'Back to the theme':song.title);
      yield {parts,lead:singer?.id,energy,phase:open?'solo':'head',
        why:label+' · '+String.fromCharCode(65+Math.floor(i/4))+' · '+(j+1)+'/'+order.length};
    }
  }
  // Land on the closing harmony together, with space for the room to decay.
  const home=bars.at(-1).chord, parts={};
  for(const p of b.players){
    const drum=p.info.family==='drums',bass=p.roles[0]==='bass';
    const notes=drum?[{m:p.instrument==='drums'?49:64,drum:true}]:
      (p===front||bass?[home.root]:home.tones.slice(0,p.info.voices)).map((pc,i)=>({m:(bass?36:60)+pc+(i&&pc<home.root?12:0)}));
    parts[p.id]={role:p===front?'lead':p.roles[0],play:notes.map(n=>({...n,t:0,d:drum?.25:b.beats*.84,v:.63}))};
  }
  yield {parts,energy:.4,phase:'end',end:true,event:{kind:'end'},chords:[home],why:'Final chord'};
}
