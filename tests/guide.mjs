import assert from 'node:assert/strict';
import {notation} from '../js/guide.js';
import {readdirSync,readFileSync} from 'node:fs';
const phrase=[{at:0,m:60,d:1},{at:.5,m:66,d:.5},{at:1,m:70,d:2}];
for(const mode of ['staff','names','roll']){
  const s=notation(phrase,3,mode);
  assert(!/NaN|undefined|Infinity/.test(s));
  assert.match(notation([],4,mode),/Rest/);
  if(mode==='names')assert.match(s,/F♯4/);
  if(mode==='roll')assert.equal(s.match(/<rect/g).length,3);
  if(mode==='staff'){
    assert.match(s,/𝄞/);
    assert.match(s,/♭/);
    assert.match(notation([{m:38,at:0,d:1}],4,mode),/𝄢/);
  }
}
const previews=readdirSync('venues/previews').filter(x=>x.endsWith('.webp'));
assert.equal(previews.length,45);
for(const f of previews)assert.equal(readFileSync('venues/previews/'+f).toString('ascii',8,12),'WEBP');
console.log('Guide modes and 45 WebP previews verified');
