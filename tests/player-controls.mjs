import assert from 'node:assert/strict';
import { INSTRUMENTS } from '../js/instruments.js';
import { SIGN, You } from '../js/you.js';
import { instructions, startOctave } from '../js/player-controls.js';

const all = Object.entries(INSTRUMENTS).filter(([id])=>id!=='conductor');
for (const [id,info] of all) {
  const base = startOctave(info);
  assert.equal(base%12,0,id);
  assert(base>=24 && base<=84, id);
  assert(base>=info.range[0] && base<=info.range[1], id);
  const guide = instructions(id,!!info.sound.drums);
  assert(guide.includes(info.name) && !guide.includes('undefined'),id);
}
const listeners = {}, notes = [];
globalThis.addEventListener = (name,listener)=>listeners[name]=listener;
const input = new You({active:()=>true,typing:()=>true,on:m=>notes.push(m),off:m=>notes.push(-m)});
const event = key=>({key,target:{tagName:'BODY'},stopImmediatePropagation(){},preventDefault(){}});
for (const [i,key] of SIGN.entries()) {
  listeners.keydown(event(key));
  listeners.keyup(event(key));
  assert.deepEqual(notes.splice(0),[60+i,-60-i]);
}
listeners.keydown(event('a'));
input.shift(-12);
listeners.keyup(event('a'));
assert.deepEqual(notes,[60,-60]);
console.log('Checked',all.length,'instrument guides and',SIGN.length,'computer keys');
