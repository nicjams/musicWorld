import assert from 'node:assert/strict';
import {SONGS} from '../data/originals.js';
import {INSTRUMENTS} from '../js/instruments.js';
import {STYLES} from '../js/mind/styles.js';
import {PLAYERS} from '../data/players.js';
import {HOUSE} from '../data/house.js';
import {chart,lineup,songBand} from '../js/mind/songbook.js';
const people={...PLAYERS,...HOUSE};
assert.equal(new Set(SONGS.map(s=>s.theme.join())).size,51);
assert.equal(new Set(SONGS.map(s=>s.id)).size,51);
for(const k of Object.keys(STYLES))assert.equal(SONGS.filter(s=>s.style===k).length,3);
let count=0;
for(const s of SONGS){
  const cast=lineup(s,people).map(([id,instrument])=>({...people[id],id,instrument,info:INSTRUMENTS[instrument]}));
  assert.equal(cast.length,new Set(cast.map(p=>p.id)).size);
  assert.equal(s.theme.length,s.changes.length);
  assert(STYLES[s.style].forms[s.mode]);
  assert(cast[0].info.roles.includes('lead'),s.title);
  for(const w of s.theme)assert(/^[0-9abc._]+$/.test(w));
  const song=chart(s);
  for(const seed of [18,84]){
    const b=songBand(s,cast,seed);
    const expected=4*s.form.length+2*song.length+1;
    while(!b.done){
      const bar=b.bar();
      assert(bar.n<expected&&bar.notes.length,s.title+' '+bar.n);
      assert(bar.notes.every(q=>Number.isFinite(q.at+q.d+q.m+q.v)&&q.d>0&&q.m>=0&&q.m<128));
      if(bar.state.phase==='head'){
        const line=bar.notes.filter(q=>q.who===bar.state.lead);
        const index=bar.state.why.split(' · ')[1].charCodeAt(0)-65;
        const target=song[index*4+bar.n%4];
        assert.deepEqual(line.map(q=>q.m%12),target.notes.map(q=>q.m%12),s.title+' '+bar.n);
      }
      count++;
    }
    assert.equal(b.n,expected);
  }
}
console.log(SONGS.length,'originals across',Object.keys(STYLES).length,'styles,',count,'bars verified');
import {midi} from '../js/mind/export-midi.js';
import {readScore} from '../js/mind/score.js';
for(const s of SONGS){
  const cast=lineup(s,people).map(([id,instrument])=>({...people[id],id,instrument,info:INSTRUMENTS[instrument]}));
  const data=midi(s,cast);
  const parsed=readScore(data,s.title);
  assert(parsed.parts.length>=2&&parsed.bars.length>=28,s.title);
  assert.equal(parsed.bars[0].beats,STYLES[s.style].beats,s.title);
}
console.log('Reopened all 51 MIDI arrangements');
