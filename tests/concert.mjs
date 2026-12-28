import assert from 'node:assert/strict';
import {Concert} from '../js/mind/concert.js';
import {STYLES} from '../js/mind/styles.js';
import {BANDS} from '../data/bands.js';
import {SETS} from '../data/setlists.js';
import {SONGS} from '../data/originals.js';
import {PLAYERS} from '../data/players.js';
import {INSTRUMENTS} from '../js/instruments.js';
const cast=b=>b.players.map(id=>{
  const p=PLAYERS[id],instrument=b.seats?.[id]??p.plays[0];
  return {...p,id,instrument,info:INSTRUMENTS[instrument]};
});
assert.deepEqual(new Set(Object.values(SETS).flat()),new Set(SONGS));
assert.equal(new Set(Object.values(SETS).map(x=>x.map(s=>s.id).join())).size,BANDS.length);
let bars=0,transitions=0;
for(const [i,band] of BANDS.entries()){
  const set=SETS[band.id];
  assert.equal(new Set(set).size,6);
  assert(set.some(s=>s.style===band.tune.style),band.name);
  for(const seed of [1,27+i]){
    const b=new Concert(band,cast(band),seed),room=b.room;
    let t=0,previous,solos=new Set(),themes=[],links=[],lastTempo;
    while(!b.done){
      const bar=b.bar(),s=bar.state,c=s.concert;
      assert.equal(b.room,room);
      assert.equal(bar.t0,t);t+=bar.beats;
      assert(bar.n<540&&bar.notes.every(n=>Number.isFinite(n.at+n.d+n.m+n.v)&&band.players.includes(n.who)));
      if(c.section==='Solo')solos.add(c.index);
      if(c.section==='Segue'){
        assert.equal(c.to,c.index+1);
        assert(bar.notes.length,band.name+' silent bridge '+s.why);
        if(previous.section!=='Segue'){links.push(c.to);transitions++;}
      }else{
        assert.equal(bar.bpm,set[c.index].bpm);assert.equal(bar.beats,STYLES[set[c.index].style].beats);
        if(previous?.index!==c.index){assert.equal(c.section,'Theme');themes.push(c.index);}
      }
      if(lastTempo)assert(Math.abs(bar.bpm-lastTempo)<14,band.name+' tempo discontinuity');
      lastTempo=bar.bpm;
      previous=c;bars++;
    }
    assert.deepEqual(themes,[0,1,2,3,4,5]);assert.equal(solos.size,6);
    assert.deepEqual(links,[1,2,3,4,5]);assert.equal(previous.section,'Final chord');
  }
  const b=new Concert(band,cast(band),i+1,2);
  b.bar(); assert(b.segue(5));let j=0;
  while(!b.done){
    const r=b.bar();assert(++j<100);
    if(r.n===4)assert.equal(r.state.concert.to,5);
    if(b.crossing)assert(!b.segue(0));
  }
  assert.equal(b.index,5);
}
console.log(BANDS.length+' bands, '+bars+' bars, '+transitions+' continuous segues, all closers and manual cues passed');
