import assert from 'node:assert/strict';
import {Loop,newProject} from '../js/sessions/loop.js';
import {lesson,lessonBars} from '../js/sessions/lesson.js';
import {loopMidi} from '../js/mind/export-midi.js';
import {SONGS} from '../data/originals.js';
import {INSTRUMENTS} from '../js/instruments.js';

for(const song of SONGS)for(const info of Object.values(INSTRUMENTS)){
  if(info===INSTRUMENTS.conductor)continue;
  const bars=lessonBars(song,info);
  assert(bars.length);
  for(const {notes} of bars)for(const n of notes){
    assert(n.d>0&&n.t>=0);
    assert(n.m>=info.range[0]&&n.m<=info.range[1],info.name+' '+n.m);
  }
}
const project=newProject(),hits=[],ticks=[];
const l=new Loop(project,{play:(i,n,t)=>hits.push([i,n.m,t]),click:t=>ticks.push(t)});
l.start(0,[1,0]);
const time=b=>l.origin+b*l.sec;
for(let t=0;t<time(0);t+=.025)l.tick(t,false);
assert.equal(ticks.length,4);
assert.equal(l.recording(-.01),-1);
l.press(40,.7,time(.04));l.release(40,time(.54));
const first=project.tracks[1].notes[0];
assert.equal(first.t,0);assert(Math.abs(first.d-.5)<.001);
l.press(36,.6,time(8.3));l.release(36,time(8.45));
assert.equal(project.tracks[0].notes[0].t,.25);
assert.equal(l.recording(16),-1);
for(let t=time(15);t<time(17);t+=.025)l.tick(t,false);
assert.deepEqual(hits,[[1,40,time(16)],[0,36,time(16.25)]]);
l.arm(time(17),2);assert.equal(l.recording(24),2);
l.stop(time(24));assert.equal(l.running,false);
const midi=loopMidi(project,INSTRUMENTS);
assert.equal(Buffer.from(midi.slice(0,4)).toString(),'MThd');
assert.equal(midi[11],project.tracks.length+1);
console.log('Session lessons, loop timing and MIDI export passed');

// Starting a lesson can silence pending notes before the first audio quantum.
import {Host} from '../instruments/keysStation/js/dsp/common.js';
import {Rhodes} from '../instruments/keysStation/js/kit/rhodes/dsp.js';
import {INIT} from '../instruments/keysStation/js/kit/rhodes/data.js';
const host=new Host(new Rhodes(48000)),buf=new Float32Array(128),right=new Float32Array(128);
host.push({k:'load',p:INIT.p,t:0});
host.push({k:'on',n:64,v:.72,t:1});
host.flush();
assert.equal(host.q.length,0);
host.push({k:'on',n:60,v:.72,t:0});
for(let i=0;i<20;i++)host.process(buf,right,i*128/48000);
assert(host.peak>.00001);
console.log('Rhodes plays after an immediate session reset');

// Use a simulated audio clock, including input between animation frames.
{
  const fields={select:{value:.75,blur(){}}},clicks=[],demo=[];
  const root={querySelector:s=>fields[s]??={}};
  const song=SONGS[0],instrument=song.instruments[0];
  let clock=0;
  const session=lesson({root,library:INSTRUMENTS,now:()=>clock,keyboard(){},hush(){},
    play:(_,n,t,sec)=>demo.push({n,t,sec}),click:(t,strong)=>clicks.push({t,strong})},song,instrument);
  const beats=clicks.length/3,sec=60/song.bpm/.75;
  assert.equal(demo.length,lessonBars(song,INSTRUMENTS[instrument])[0].notes.length);
  assert(demo.length>1&&beats>=2);
  for(const [i,c] of clicks.entries()){
    assert(Math.abs(c.t-clicks[0].t-i*sec)<1e-7);
    assert.equal(c.strong,i%beats===0);
  }
  const turn=()=>clicks[2*beats].t;
  function finish(){
    clock=turn()+beats*demo[0].sec+.01;
    session.tick();
    return fields.progress.value;
  }
  function retry(){
    clicks.length=demo.length=0;
    clock+=1.6;
    session.tick();
    assert.match(fields['[data-bar]'].textContent,/^1 \//);
    assert(demo.length);
  }
  assert(Math.abs(demo[0].t-demo[0].n.t*sec-clicks[0].t)<1e-7);
  clock=clicks[0].t;session.tick();
  assert.match(fields[".feedback"].textContent,/Listen/);
  clock=clicks[beats].t;session.tick();
  assert.match(fields['.feedback'].textContent,/Count in/);
  for(const {n} of demo)session.press(n.m);
  assert.equal(finish(),0);
  assert.match(fields['.notes'].innerHTML,/missed/);
  retry();
  clock=turn();
  for(const {n} of demo)session.press(n.m);
  assert.equal(finish(),0);
  assert.match(fields['.feedback'].textContent,/extra/);
  retry();
  for(const [i,{n}] of demo.entries()){
    clock=turn()+n.t*sec+(i===0?.22*sec:0);
    session.press(n.m);
  }
  assert.equal(finish(),0);
  assert.match(fields['.notes'].innerHTML,/late/);
  retry();
  for(const [i,{n}] of demo.entries()){
    clock=turn()+n.t*sec;
    session.press(n.m+(i===0?1:0));
  }
  assert.equal(finish(),0);
  assert.match(fields['.notes'].innerHTML,/wrong/);
  retry();
  for(const {n} of demo){
    clock=turn()+n.t*sec+.025;
    session.press(n.m);
  }
  assert.equal(finish(),1);
  assert.match(fields['.feedback'].textContent,/Bar complete/);
  clock+=1.6;
  session.tick();
  assert.match(fields['[data-bar]'].textContent,/^2 \//);
  fields['[data-demo]'].onclick();
  clock+=100;
  session.tick();
  assert.match(fields['.feedback'].textContent,/Stopped/);
  session.dispose();
}
