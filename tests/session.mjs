import assert from 'node:assert/strict';
import {Loop,newProject} from '../js/sessions/loop.js';
import {lessonBars} from '../js/sessions/lesson.js';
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
