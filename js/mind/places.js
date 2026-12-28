// How the landscapes teach their bands to play. Every place has five or seven pitches that agree with one another, a low
// drone, and a manner: a function that decides one bar at a time what the four chairs do. The chairs are always in the
// order voice, strings, resonance, pulse, so a manner can be tried by another band.
//
// All places share one clock: 24 bars of a theme, then 12 in which its contour melts into the next one.
// A shared drone and scale keep every possible manual transition compatible.
export const PLACES={
  meadow:{scale:[62,64,66,69,71,74,76],drone:[50,57],name:'D major pentatonic',manner:meadow},
  cove:{scale:[60,62,64,67,69,72,74],drone:[48,55],name:'C major pentatonic, in waves',manner:tide},
  canyon:{scale:[57,60,62,64,67,69,72],drone:[45,52],name:'A minor pentatonic, with echoes',manner:echo},
  tarn:{scale:[64,66,68,71,73,76,78],drone:[52,59],name:'E major pentatonic, held long',manner:aurora},
  hollow:{scale:[62,65,67,69,72,74,77],drone:[50,57],name:'D minor pentatonic, in drops',manner:rain}
};
export const isPlace=id=>Object.hasOwn(PLACES,id);

export function* drift(b,id){
  const place=PLACES[id],memory={};
  let bar=0,blend=0;
  for(;;){
    if(b.asked('key'))b.segue();
    b.signals.length=0;
    if(!b.crossing&&bar%4===0&&(bar>=24||b.destination!==null)){
      b.destination??=(b.index+1)%b.set.length;
      b.crossing=true;
    }
    const a=b.set[b.index],z=b.set[b.destination]||a;
    const mix=b.crossing?(1-Math.cos(Math.PI*(blend+1)/12))/2:0;
    const from=a.contour[bar%8],to=z.contour[blend%8],parts={};
    const degree=Math.round(from+(to-from)*mix),root=b.r()<mix?z.root:a.root;
    const note=(m,t,d,v)=>({m,t,d,v:v*(.89+.11*b.r()),raw:true});
    const voice=(player,role,play)=>{if(player&&play.length)parts[player.id]={role,play};};
    const at=d=>place.scale[Math.max(0,Math.min(6,d))];
    const {lead,energy}=place.manner({b,bar,i:bar%8,degree,root,at,note,voice,memory,drone:place.drone,players:b.players});
    yield {parts,lead:lead?.id,energy,chords:['I6'],
      section:b.crossing?'Drift':'Theme',why:b.crossing?'Drifting into '+z.title:place.name};
    bar++;
    if(b.crossing&&++blend===12){
      b.index=b.destination;b.destination=null;b.crossing=false;bar=blend=0;
    }
  }
}

// Long grass: one breath to a bar, and room for somebody to answer.
function meadow({b,bar,i,degree,root,at,note,voice,drone,players:[flute,harp,bowls,drum]}){
  const breath=.32+.055*Math.sin(b.n*.36),answer=b.r()<.36,lead=answer||i===7?harp:flute;
  // Avoid repeated attacks on the long resonances. Leave room for the tails.
  if(bar%2===0)voice(bowls,'pad',[note(drone[0],0,6.8,.42),note(drone[1],.48,6.2,.29)]);
  const strings=[note(at(root)-12,.14+b.r()*.25,3.8,.36)];
  if(answer||b.r()<.48)strings.push(note(at(degree),1.5+b.r()*.5,2.1,breath));
  if(b.r()<.32)strings.push(note(at(degree+1),3.1,1.4,.23));
  voice(harp,answer?'lead':'chords',strings);
  if(!answer&&i!==7){
    const turn=b.r()<.32,line=[note(at(degree),.55+b.r()*.55,turn?1.35:2.3+b.r()*.52,breath)];
    if(turn)line.push(note(at(degree+(degree&&b.r()<.5?-1:1)),2.6,.95,.26));
    voice(flute,'lead',line);
  }
  if(b.r()<.58)voice(drum,'chords',[note(at(degree)-12,2+b.r()*1.5,1.75,.31)]);
  return {lead,energy:.19+.04*Math.sin(b.n*.2)};
}

// The sea: everybody rises for four bars and draws back for four. The horn only calls from the top of the wave.
function tide({b,i,degree,root,at,note,voice,drone,players:[horn,harp,glass,wood]}){
  const wave=Math.sin(Math.PI*(i+.5)/8),up=i<4,crest=i>=2&&i<=5;
  const n=2+Math.round(2*wave),run=[];
  for(let q=0;q<n;q++){
    const d=up?root+q*(1+(q>1&&b.r()<.4)):degree+n-1-q;
    run.push(note(at(d)-(q===0&&up?12:0),q*(up?.72:.86)+.05*b.r(),2.6,.2+.16*wave*(up?(q+1)/n:1-q/n/2)));
  }
  voice(harp,crest?'chords':'lead',run);
  if(i%4===0)voice(glass,'pad',[note(drone[0]+12,.1,6,.27),note(drone[1]+12,.9,5.6,.2)]);
  else if(crest&&b.r()<.6)voice(glass,'pad',[note(at(3+Math.floor(b.r()*4)),2.2+b.r(),3,.17)]);
  if(crest){
    const long=i===2||i===4;
    voice(horn,'lead',[note(at(degree),long?.5:1.1,long?3.1:2.1,.24+.12*wave)]);
  }
  // Boards knocking under the deck.
  if(i%2===0||b.r()<.35)voice(wood,'chords',[note(at(root)-12,0,1.2,.2+.1*wave),...(b.r()<.6?[note(drone[1],1.5,1,.17)]:[])]);
  return {lead:crest?horn:harp,energy:.15+.14*wave};
}

// The canyon: a call, then what the walls make of it, then nothing much.
function echo({b,i,degree,root,at,note,voice,memory,drone,players:[flute,slide,stones,pots]}){
  const q=i%4;
  if(q===0){
    const steps=b.r()<.5?[0,1,-1]:[1,0,2],line=[];let t=.25+.3*b.r();
    for(const [j,s] of steps.entries()){const d=[.8,.7,1.7][j]*(.9+.25*b.r());line.push(note(at(degree+s),t,d,.34-.02*j));t+=d+.06;}
    memory.call=line;voice(flute,'lead',line);
    voice(slide,'pad',[note(drone[0]+12,0,3.8,.2)]);
    voice(pots,'chords',[note(drone[0],0,1.8,.36)]);
    return {lead:flute,energy:.24};
  }
  if(q===1){
    // First from the near wall, then fainter from the far one.
    const call=memory.call||[note(at(degree),.4,1.4,.3)];
    voice(slide,'lead',call.map(n=>({...n,m:n.m-12,t:n.t+.1,v:n.v*.72})));
    voice(stones,'pad',call.slice(-2).map((n,j)=>({...n,t:2.3+j*.8,d:2.4,v:n.v*.42})));
    return {lead:slide,energy:.18};
  }
  if(q===2){
    voice(pots,'chords',[note(drone[0],0,1.6,.31),note(drone[1],1.5+(b.r()<.5?.5:0),1.2,.22),...(b.r()<.5?[note(drone[0],3,1,.18)]:[])]);
    voice(stones,'pad',[note(at(root),.9,3,.23),...(b.r()<.5?[note(at(root+2),2.4,2.4,.17)]:[])]);
    return {lead:stones,energy:.16};
  }
  voice(stones,'pad',[note(drone[1]+12,.2+.4*b.r(),4.5,.17)]);
  if(b.r()<.4)voice(slide,'lead',[note(at(degree)-12,1.8,2.4,.2)]);
  return {lead:slide,energy:.1};
}

// Northern lights: long curtains that overlap, one bright bell now and then, the same contour returning late.
function aurora({b,bar,i,degree,root,at,note,voice,memory,drone,players:[singer,cello,glass,bells]}){
  const slow=.5+.5*Math.sin(b.n*.23),trail=memory.trail||=[];
  trail.push(degree);if(trail.length>4)trail.shift();
  if(bar%2===0)voice(cello,'pad',[note(bar%4?at(root)-12:drone[0],.1,7.4,.24+.08*slow)]);
  else voice(singer,'lead',[note(at(degree),.4+.4*b.r(),i===7?2.6:5.2,.21+.09*slow)]);
  if(i%4===1)voice(glass,'pad',[note(drone[1],.3,6.6,.22),note(at(root+2),1.1,5.6,.16)]);
  // The bell remembers what was sung three bars ago.
  if(trail.length>3&&b.r()<.62)voice(bells,'chords',[note(at(trail[0])+12,[1,1.5,2.5][Math.floor(b.r()*3)],3.4,.2+.06*slow),...(b.r()<.28?[note(at(trail[0]+2)+12,3.2,2.6,.14)]:[])]);
  return {lead:bar%2?singer:cello,energy:.12+.07*slow};
}

// After the rain: single drops, until enough of them fall together to make a pattern; then it clears again.
function rain({b,bar,i,degree,root,at,note,voice,drone,players:[reed,guitar,chimes,drum]}){
  const wet=Math.sin(Math.PI*((bar%12)+.5)/12)**2,drops=[],taps=[];
  const grid=[0,.75,1.5,2.5,3.25];
  for(const t of grid)if(drops.length<3&&b.r()<.16+.42*wet)drops.push(note(at(Math.floor(b.r()*7)),wet>.6?t:t+.3*b.r(),1.8,.16+.12*b.r()));
  voice(chimes,'pad',drops);
  if(wet>.45){taps.push(note(drone[0]+12,0,1.6,.24),note(at(root),1.5,1.4,.2));if(wet>.8)taps.push(note(drone[1]+12,3,1.2,.18));}
  else if(b.r()<.5)taps.push(note(drone[0]+12,2*b.r(),2,.23));
  voice(drum,'chords',taps);
  const reply=i===3||i===7,strings=[note(at(root)-12,.05,3.4,.29)];
  if(reply||b.r()<.5)strings.push(note(at(degree-1),1+.5*b.r(),2.2,.24));
  if(reply)strings.push(note(at(degree+1),2.25,1.7,.22));
  voice(guitar,reply?'lead':'chords',strings);
  if(!reply&&(wet<.7||i%2===0))voice(reed,'lead',[note(at(degree),.6+.4*b.r(),2.4,.27),...(b.r()<.3?[note(at(degree+1),3.1,.8,.2)]:[])]);
  return {lead:reply?guitar:reed,energy:.13+.13*wet};
}
