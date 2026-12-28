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
  let index=0,pos=0,until=0,replay=false,exam=false;
  const complete=new Set();
  root.innerHTML=`<h2>Learning studio</h2><h3></h3><p class="hint">${info.name} · ${drums?'Theme rhythm on percussion':'Main melody'} · ${song.bpm} bpm</p>
    <div class="line"><button data-prev>‹ Back</button><b data-bar></b><button data-next>Next ›</button></div>
    <progress max="${bars.length}" value="0"></progress>
    <div class="lessonPaper"><svg viewBox="0 0 600 104" aria-label="Practice notation"></svg></div>
    <div class="notes"></div><p class="feedback" role="status"></p>
    <div class="line"><button data-demo>Hear bar</button><button data-repeat>Try again</button>
    <select aria-label="Practice speed"><option value=".5">50%</option><option value=".75" selected>75%</option><option value="1">100%</option></select></div>
    <label class="tick"><input type="checkbox" data-slow>Loop demonstration</label>
    <label class="tick"><input type="checkbox" data-test>Hide keyboard hints</label>`;
  const get=s=>root.querySelector(s);
  get('h3').textContent=song.title;
  function target(){
    const bar=bars[index],m=bar.notes[pos]?.m;
    get('progress').value=complete.size;
    get('.notes').innerHTML=bar.notes.map((n,i)=>`<span class="${i<pos?'hit':i===pos?'goal':''}">${label(n.m)}</span>`).join('');
    if(m===undefined){
      keyboard(null);
      get('.feedback').textContent=complete.size===bars.length?'Theme complete! Try it at full speed.':'Bar complete! Move on or play it again.';
    }else{
      const key=keyboard(m,!exam);
      get('.feedback').textContent='Play '+label(m)+(exam?'':' · Press '+key+' or tap the lit key');
    }
  }
  function reset(){
    if(until||pos)hush();
    until=0;pos=0;
    const bar=bars[index];
    get('[data-bar]').textContent=(index+1)+' / '+bars.length+' · '+bar.chord;
    get('[data-prev]').disabled=!index;
    get('[data-next]').disabled=index===bars.length-1;
    get('[data-demo]').textContent='Hear bar';
    get('svg').innerHTML=notation(bar.notes,beats,drums?'roll':'staff');
    if(!bar.notes.length)complete.add(index);
    target();
  }
  function demo(){
    const sec=60/song.bpm/+get('select').value;
    const start=now()+.09;
    until=start+beats*sec;
    for(const n of bars[index].notes)play(0,n,start+n.t*sec,sec);
    get('[data-demo]').textContent='Stop demo';
  }
  get('[data-prev]').onclick=()=>{index--;reset();};
  get('[data-next]').onclick=()=>{index++;reset();};
  get('[data-repeat]').onclick=reset;
  get('[data-demo]').onclick=()=>{if(until)reset();else demo();};
  get('[data-slow]').onchange=e=>{replay=e.target.checked;};
  get('[data-test]').onchange=e=>{exam=e.target.checked;target();};
  get('select').onchange=e=>{e.target.blur();if(until){reset();demo();}};
  reset();
  return {
    current:()=>0,
    press(m){
      const goal=bars[index].notes[pos]?.m;
      if(goal===undefined)return;
      if(m!==goal){
        get('.feedback').textContent='You played '+(drumName[m]&&drums?drumName[m]:pitch(m))+'. Try '+label(goal)+' again.';
        return;
      }
      if(++pos===bars[index].notes.length)complete.add(index);
      target();
    },
    tick(){
      if(until&&now()>=until){
        until=0;get('[data-demo]').textContent='Hear bar';
        if(replay)demo();
      }
    },
    dispose(){hush();keyboard(null);}
  };
}
