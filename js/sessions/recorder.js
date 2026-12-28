import {Loop,lane,putNote} from './loop.js';
import {pitch} from './lesson.js';
import {loopMidi} from '../mind/export-midi.js';

export function recorder(api,p,mode){
  const {root,library,now,save,keyboard,hush}=api;
  let active=0,bar=0,base=36,lastStep=-1,lastPass=-1,ready=false,undo=null,disposed=false;
  const loop=new Loop(p,api),get=s=>root.querySelector(s);
  root.innerHTML=`<h2>Recording session</h2>
    <div class="line modes"><button data-mode="order">Live order</button><button data-mode="grid">MIDI editor</button><button data-mode="walk">Walk around</button></div>
    <p class="hint" data-tip></p>
    <div class="consoleStrip"><div class="line transport"><button data-play>Play loop</button><button data-rec>● Record</button><button data-stop>Stop</button></div>
    <div class="line clock"><label><input type="number" min="45" max="200" step="1" value="${p.bpm}"> bpm</label>
    <select aria-label="Loop length">${[1,2,4,8].map(n=>`<option value="${n}">${n} bar${n===1?'':'s'}</option>`).join('')}</select>
    <label><input type="checkbox" checked> Click</label></div>
    <progress max="1" value="0"></progress><p class="feedback" data-beat></p></div>
    <div class="lanes"></div>
    <div class="line edits"><button data-add>+ Track</button><button data-undo>Undo</button><button data-clear>Clear take</button><button data-remove>Remove</button></div>
    <div class="editor" hidden></div>
    <div class="line"><button data-midi>Export MIDI</button><span data-saved class="hint"></span></div>`;
  const tracks=p.tracks,editor=get('.editor'),length=get('.clock select'),tempo=get('[type=number]');
  length.value=p.bars;
  function persist(){
    get('[data-saved]').textContent=save(p)?'Saved in this browser':'Storage full · export MIDI';
  }
  function checkpoint(){undo=JSON.stringify(p);get('[data-undo]').disabled=loop.running;}
  function name(i){return library[tracks[i].instrument].name;}
  function choose(i,move=true){
    active=i;
    const inst=library[tracks[i].instrument];
    const m=tracks[i].notes[0]?.m??(inst.family==='drums'?36:inst.roles[0]==='bass'?36:60);
    base=12*Math.floor(m/12);
    keyboard(base,false,true);
    if(!loop.running)get('[data-beat]').textContent='Ready · '+name(i);
    if(move)api.focus(i,mode==='walk');
    highlight();drawGrid();
  }
  function highlight(){
    for(const [i,row] of [...get('.lanes').children].entries()){
      row.classList.toggle('armed',i===active);
      row.querySelector('small').textContent=tracks[i].notes.length+(tracks[i].notes.length===1?' note':' notes');
      row.querySelector('[data-mute]').setAttribute('aria-pressed',tracks[i].muted);
    }
  }
  function drawTracks(){
    const area=get('.lanes');
    area.replaceChildren();
    tracks.forEach((t,i)=>{
      const row=document.createElement('div');
      row.innerHTML=`<button data-pick aria-label="Select track ${i+1}">${i+1}</button>
        <div><select aria-label="Track ${i+1} instrument">${api.options(t.instrument)}</select><small></small></div>
        <button data-mute aria-label="Mute track ${i+1}">M</button>
        <button data-up aria-label="Move track ${i+1} earlier">↑</button>`;
      row.querySelector('[data-pick]').onclick=()=>{if(!isTaking())choose(i);};
      row.querySelector('[data-mute]').onclick=()=>{t.muted=!t.muted;highlight();persist();};
      const up=row.querySelector('[data-up]');
      up.disabled=!i;
      up.onclick=()=>{checkpoint();tracks.splice(i,1);tracks.splice(i-1,0,t);rebuild(i-1);};
      row.querySelector('select').onchange=e=>{checkpoint();t.instrument=e.target.value;rebuild(i);};
      area.append(row);
    });
    get('[data-undo]').disabled=!undo;
    highlight();
  }
  function isTaking(){return loop.running&&loop.order.length>0;}
  function locks(){
    const busy=loop.running||!ready;
    for(const b of root.querySelectorAll('.lanes select,[data-up],.clock select,[type=number],.edits button'))b.disabled=busy;
    get('[data-up]').disabled=true;
    get('[data-add]').disabled=busy||tracks.length===6;
    get('[data-undo]').disabled=busy||!undo;
    get('[data-remove]').disabled=busy||tracks.length===1;
    get('[data-play]').disabled=busy;
    get('[data-stop]').disabled=!loop.running;
    get('[data-rec]').disabled=!ready||isTaking();
    for(const b of root.querySelectorAll('[data-mode],[data-pick]'))b.disabled=isTaking();
  }
  function stop(){
    loop.stop(now());hush();lastStep=lastPass=-1;
    get('progress').value=0;
    get('[data-beat]').textContent='Ready · '+name(active);
    persist();highlight();drawGrid();locks();
  }
  async function rebuild(i){
    lastStep=lastPass=-1;ready=false;active=i;drawTracks();locks();persist();
    get('[data-beat]').textContent='Setting up instruments…';
    try{
      await api.arrange(tracks.map(t=>t.instrument));
      if(disposed)return;
      ready=true;choose(i);locks();
    }catch(e){get('[data-beat]').textContent=e.message;}
  }
  function setMode(next){
    mode=next;
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',mode===b.dataset.mode);
    get('[data-tip]').textContent={
      order:'Set the order with ↑. Record gives you four clicks, then one loop on each track. Earlier takes keep playing.',
      grid:'Pick a track number. Tap a cell to add a note. Select a note to edit its length and velocity or delete it.',
      walk:'Walk with the arrows or joystick and drag to look. Approach a player or tap a track number. Record layers one pass there.'
    }[mode];
    get('[data-rec]').textContent=mode==='order'?'● Record order':'● Record pass';
    api.walk(mode==='walk');
    if(ready)choose(active);
    drawGrid();
  }
  for(const b of root.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
  function drawGrid(){
    editor.hidden=mode!=='grid';
    if(editor.hidden)return;
    const track=tracks[active];
    editor.innerHTML=`<div class="line"><button data-before>‹</button>Bar ${bar+1} / ${p.bars}<button data-after>›</button>
      <button data-lower>− Oct</button><button data-higher>+ Oct</button></div>
      <div class="gridNotes"></div><div class="noteEdit"></div>`;
    for(const [selector,delta] of [['before',-1],['after',1]]){
      const b=get('[data-'+selector+']');
      b.disabled=bar+delta<0||bar+delta>=p.bars;
      b.onclick=()=>{bar+=delta;drawGrid();};
    }
    for(const [selector,delta] of [['lower',-12],['higher',12]]){
      const b=get('[data-'+selector+']');
      b.disabled=base+delta<0||base+delta>120;
      b.onclick=()=>{base+=delta;drawGrid();};
    }
    const grid=get('.gridNotes');
    for(let m=Math.min(base+11,127);m>=base;m--){
      const label=document.createElement('span');label.textContent=pitch(m);
      grid.append(label);
      for(let j=0;j<16;j++){
        const t=bar*4+j/4;
        const n=track.notes.find(n=>n.t===t&&n.m===m);
        const cell=document.createElement('button');
        cell.dataset.step=j;
        cell.setAttribute('aria-label',pitch(m)+' step '+(j+1));
        cell.setAttribute('aria-pressed',!!n);
        cell.classList.toggle('sustain',track.notes.some(q=>q.m===m&&q.t<t&&q.t+q.d>t));
        cell.onclick=()=>{
          if(isTaking()||!ready)return;
          if(n){inspect(n,cell);return;}
          checkpoint();
          const note={t,m,d:.25,v:.76};
          putNote(track,note);
          if(!loop.running)api.play(active,note,now()+.01,loop.sec);
          persist();highlight();drawGrid();
          inspect(note,gridCell(note));
        };
        grid.append(cell);
      }
    }
    function gridCell(n){return get('[aria-label="'+pitch(n.m)+' step '+((n.t%4)*4+1)+'"]');}
    function inspect(n,cell){
      const pane=get('.noteEdit');
      for(const b of editor.querySelectorAll('.picked'))b.classList.remove('picked');
      cell.classList.add('picked');
      pane.innerHTML=`<b>${pitch(n.m)}</b><label>Steps <input type="number" min="1" max="${(loop.length-n.t)*4}" value="${Math.max(1,Math.round(n.d*4))}"></label>
        <label>Velocity <input type="number" min="1" max="127" value="${Math.round(n.v*127)}"></label><button>Delete</button>`;
      pane.querySelector('button').onclick=()=>{checkpoint();track.notes.splice(track.notes.indexOf(n),1);persist();highlight();drawGrid();};
      for(const [i,input] of [...pane.querySelectorAll('input')].entries())input.onchange=()=>{
        checkpoint();const value=Math.max(1,Math.min(+input.max,Math.round(+input.value)));
        if(i)n.v=value/127;else n.d=value/4;
        persist();drawGrid();inspect(n,gridCell(n));
      };
    }
  }
  get('[data-add]').onclick=()=>{checkpoint();tracks.push(lane('push'));rebuild(tracks.length-1);};
  get('[data-remove]').onclick=()=>{checkpoint();tracks.splice(active,1);rebuild(Math.min(active,tracks.length-1));};
  get('[data-clear]').onclick=()=>{checkpoint();tracks[active].notes=[];stop();};
  get('[data-undo]').onclick=()=>{
    const prev=JSON.parse(undo);undo=null;
    tracks.splice(0,tracks.length,...prev.tracks);
    p.bars=prev.bars;p.bpm=prev.bpm;length.value=p.bars;tempo.value=p.bpm;bar=0;
    rebuild(Math.min(active,tracks.length-1));
  };
  tempo.onchange=()=>{p.bpm=Math.max(45,Math.min(200,Math.round(+tempo.value)));tempo.value=p.bpm;persist();};
  length.onchange=()=>{
    checkpoint();p.bars=+length.value;bar=0;
    for(const t of tracks)t.notes=t.notes.filter(n=>n.t<loop.length).map(n=>({...n,d:Math.min(n.d,loop.length-n.t)}));
    stop();
  };
  get('[data-play]').onclick=()=>{loop.start(now());locks();};
  get('[data-stop]').onclick=stop;
  get('[data-rec]').onclick=()=>{
    checkpoint();
    if(mode==='order'){stop();loop.start(now(),tracks.map((_,i)=>i));choose(0);}
    else loop.arm(now(),active);
    lastPass=-1;locks();
  };
  get('[data-midi]').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([loopMidi(p,library)],{type:'audio/midi'}));
    a.download='music-world-loop.mid';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  function tick(){
    const time=now();
    if(mode==='walk'&&!isTaking()&&ready){
      const nearby=api.near();
      if(nearby>=0&&nearby!==active)choose(nearby,false);
    }
    if(!loop.running)return;
    loop.tick(time,get('.clock [type=checkbox]').checked);
    const beat=loop.beat(time),i=loop.recording(beat),step=Math.floor(beat*4);
    if(step===lastStep)return;
    lastStep=step;
    if(i!==lastPass||(isTaking()&&beat>=loop.first+loop.order.length*loop.length)){
      if(i>=0){if(i!==active)choose(i,false);persist();}
      else if(isTaking()){loop.order=[];locks();persist();drawGrid();}
      lastPass=i;
    }
    const offset=Math.max(0,beat%loop.length);
    get('progress').value=offset/loop.length;
    const status=i>=0?'● '+name(i):isTaking()?'Count in · '+Math.ceil(loop.first-beat):'Playing';
    get('[data-beat]').textContent=isTaking()&&i<0?status:status+' · Bar '+(Math.floor(offset/4)+1)+' · Beat '+(Math.floor(offset%4)+1);
    if(mode==='grid')for(const cell of editor.querySelectorAll('[data-step]'))cell.classList.toggle('cursor',bar*16+Number(cell.dataset.step)===step% (loop.length*4));
  }
  drawTracks();locks();setMode(mode);rebuild(0);
  const timer=setInterval(tick,25);
  return {
    current:()=>ready?active:-1,
    press(m,v){loop.press(m,v,now());if(isTaking()){highlight();persist();}},
    release(m){loop.release(m,now());if(isTaking())persist();},
    dispose(){disposed=true;clearInterval(timer);stop();api.walk(false);}
  };
}
