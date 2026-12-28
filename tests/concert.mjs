import assert from 'node:assert/strict';
import {Concert} from '../js/mind/concert.js';
import {STYLES} from '../js/mind/styles.js';
import {BANDS} from '../data/bands.js';
import {SETS} from '../data/setlists.js';
import {SONGS} from '../data/originals.js';
import {PLAYERS} from '../data/players.js';
import {INSTRUMENTS} from '../js/instruments.js';
import {PLACES,isPlace} from '../js/mind/places.js';
const cast=b=>b.players.map(id=>{
  const p=PLAYERS[id],instrument=b.seats?.[id]??p.plays[0];
  return {...p,id,instrument,info:INSTRUMENTS[instrument]};
});
assert.deepEqual(new Set(Object.values(SETS).flat().filter(s=>!s.contour)),new Set(SONGS));
assert.equal(new Set(Object.values(SETS).map(x=>x.map(s=>s.id).join())).size,BANDS.length);
let bars=0,transitions=0;
for(const [i,band] of BANDS.entries()){
  const set=SETS[band.id];
  assert.equal(new Set(set).size,6);
  assert(set.some(s=>s.style===band.tune.style),band.name);
  if(isPlace(band.id)){
    // Every landscape: an endless cycle of six themes, soft, in its own scale, with something sounding in every bar.
    const place=PLACES[band.id],pitches=new Set([...place.scale,...place.drone].map(m=>m%12)),heard=new Set();
    const b=new Concert(band,cast(band),571);
    assert.equal(b.players.length,4);
    for(let j=0;j<432;j++){
      const bar=b.bar(),c=bar.state.concert;
      assert.equal(c.index,Math.floor(j/36)%6);
      assert.equal(c.to,j%36<24?null:(c.index+1)%6);
      assert.equal(bar.bpm,set[0].bpm);
      assert(!b.done&&bar.notes.length&&bar.notes.length<=11,band.name+' bar '+j+' has '+bar.notes.length+' notes');
      for(const n of bar.notes){
        heard.add(n.who);
        const [lo,hi]=b.by.get(n.who).info.range;
        assert(pitches.has(n.m%12)&&n.m>=lo&&n.m<=hi&&n.v<=.4&&n.d>0&&Number.isFinite(n.at),band.name+' '+JSON.stringify(n));
      }
    }
    assert.equal(heard.size,4,band.name+' has a silent player');
    assert.equal(b.bar().state.concert.index,0);
    assert(b.segue(4));
    for(let j=0;j<3;j++)assert.equal(b.bar().state.concert.to,null);
    for(let j=0;j<12;j++)assert.equal(b.bar().state.concert.to,4);
    assert.equal(b.bar().state.concert.index,4);
    continue;
  }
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
