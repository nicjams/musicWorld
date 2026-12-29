import {chart} from '../mind/songbook.js';
import {STYLES} from '../mind/styles.js';
import {NAMES} from '../mind/theory.js';
import {notation} from '../guide.js';
export const pitch=m=>NAMES[m%12]+(Math.floor(m/12)-1);
const drumName={36:'Kick',38:'Snare',42:'Hat',46:'Open hat',45:'Tom',60:'High',64:'Low',70:'Shake'};
export function lessonBars(song,info){
  const [low,high]=info.range;
  const kit=info.roles.includes('drums')?[36,42,38,46,45]:[64,70,60,70,64];
  return chart(song).map(bar=>({
    chord:bar.chord.name,
    notes:bar.notes.map(n=>{
      let m=n.m;
      if(info.family==='drums')m=kit[m%kit.length];
      else{
        while(m>high)m-=12;
        while(m<low)m+=12;
      }
      return {...n,m,at:n.t};
    })
  }));
}
export function lesson(api,song,instrument){
  const {root,library,play,now,hush,keyboard}=api,info=library[instrument];
  const bars=lessonBars(song,info),beats=STYLES[song.style].beats,drums=info.family==='drums';
  const label=m=>drums?drumName[m]:pitch(m);
  let index=0,round=null,exam=false;
  const complete=new Set();
  root.innerHTML=`<h2>Learning studio</h2><h3></h3><p class="hint">${info.name} · ${drums?'Theme rhythm on percussion':'Main melody'} · ${song.bpm} bpm</p>
    <div class="line"><button data-prev>‹ Back</button><b data-bar></b><button data-next>Next ›</button></div>
    <progress max="${bars.length}" value="0"></progress>
    <div class="lessonPaper"><svg viewBox="0 0 600 104" aria-label="Practice notation"></svg></div>
    <div class="notes"></div><p class="feedback" role="status"></p>
    <div class="line"><button data-demo>Stop</button>
    <select aria-label="Practice speed"><option value=".5">50%</option><option value=".75" selected>75%</option><option value="1">100%</option></select></div>
    <label class="tick"><input type="checkbox" data-test>Hide playing hints</label>`;
  const get=s=>root.querySelector(s);
  get('h3').textContent=song.title;
  const feedback=get('.feedback'),button=get('[data-demo]');
  function start(){
    hush();
    const {notes,chord}=bars[index],sec=60/song.bpm/+get('select').value;
    const demo=now()+.15,count=demo+beats*sec,turn=count+beats*sec;
    const targets=notes.map(n=>({m:n.m,time:turn+n.t*sec}));
    round={count,turn,sec,end:turn+beats*sec,targets,extra:0};
    get('[data-bar]').textContent=(index+1)+' / '+bars.length+' · '+chord;
    get('[data-prev]').disabled=!index;
    get('[data-next]').disabled=index===bars.length-1;
    button.textContent='Stop';
    get('svg').innerHTML=notation(notes,beats,drums?'roll':'staff');
    for(const n of notes)play(0,n,demo+n.t*sec,sec);
    for(let i=0;i<3*beats;i++)api.click(demo+i*sec,i%beats===0);
    update(now());
  }
  function stop(message){
    round=null;
    hush();keyboard(null);
    button.textContent='Try again';
    feedback.textContent=message;
  }
  function update(time,m){
    if(!round)return;
    if(round.resumeAt!==undefined){
      if(time>=round.resumeAt){
        index=round.nextIndex;
        start();
      }
      return;
    }
    const {count,turn,sec,end,targets}=round;
    const done=time>=end;
    // Assign each attack to its closest onset, even if that slot was already played.
    // This prevents double taps from stealing a later note.
    const tolerance=Math.min(.16,.2*sec);
    if(m!==undefined&&!done&&time>=turn-tolerance){
      const nearest=targets.reduce((a,b)=>!a||Math.abs(b.time-time)<Math.abs(a.time-time)?b:a,null);
      if(!nearest||nearest.result||Math.abs(time-nearest.time)>.45*sec)round.extra++;
      else{
        const delta=time-nearest.time;
        nearest.result=m!==nearest.m?'wrong':Math.abs(delta)<=tolerance?'hit':delta<0?'early':'late';
      }
    }
    for(const n of targets)if(!n.result&&(done||time>n.time+.45*sec))n.result='missed';
    const beat=Math.floor((time-turn)/sec);
    const next=targets.find(n=>!n.result);
    const state=[Math.max(-beats-1,beat),exam,round.extra,...targets.map(n=>n.result)].join('|');
    if(round.state===state)return;
    round.state=state;
    get('.notes').innerHTML=targets.map(n=>{
      const result=n.result||(time>=count&&n===next?'goal':'');
      return '<span class="'+result+'">'+label(n.m)+(n.result&&result!=='hit'?' · '+result:'')+'</span>';
    }).join('');
    if(done){
      const hits=targets.filter(n=>n.result==='hit').length;
      const passed=hits===targets.length&&!round.extra;
      if(passed)complete.add(index);
      get('progress').value=complete.size;
      const score=targets.length?hits+' / '+targets.length+' on time':'Rest';
      const extra=round.extra?' · '+round.extra+' extra':'';
      const result=score+extra+' · ';
      if(passed&&index===bars.length-1){
        stop(result+(complete.size===bars.length?'Theme complete!':'Last bar complete!'));
        return;
      }
      keyboard(null);
      round.nextIndex=passed?index+1:index;
      round.resumeAt=time+1.5;
      feedback.textContent=result+(passed?'Bar complete! Next bar coming up':'Repeating this bar');
      return;
    }
    const key=keyboard(time>=count?next?.m:null,!exam);
    const hint=next?label(next.m)+(exam||!key?'':' ('+key+')'):'Rest';
    feedback.textContent=time<count?'Listen · '+Math.round(60/sec)+' bpm':
      time<turn?'Count in · '+(beats+beat+1)+' / '+beats+' · '+hint:
      'Play · '+(beat+1)+' / '+beats+' · '+hint;
  }
  get('[data-prev]').onclick=()=>{index--;start();};
  get('[data-next]').onclick=()=>{index++;start();};
  button.onclick=()=>round?stop('Stopped · Try again when ready.'):start();
  get('[data-test]').onchange=e=>{exam=e.target.checked;e.target.blur();update(now());};
  get('select').onchange=e=>{e.target.blur();start();};
  start();
  return {
    current:()=>0,
    press(m){update(now(),m);},
    tick(){update(now());},
    dispose(){round=null;hush();keyboard(null);}
  };
}
