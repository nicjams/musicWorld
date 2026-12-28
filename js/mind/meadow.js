// A 120-second statement, then a minute of overlapping phrases.
// Shared pedal and scale keep every possible manual transition compatible.
const scale=[62,64,66,69,71,74,76];
export function* drift(b){
  const [flute,harp,bowls,drum]=b.players;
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
    const i=bar%8,j=blend%8;
    const from=a.contour[i],to=z.contour[j];
    const degree=Math.round(from+(to-from)*mix);
    const root=b.r()<mix?z.root:a.root;
    const note=(m,t,d,v)=>({m,t,d,v:v*(.89+.11*b.r()),raw:true});
    const parts={};
    function voice(player,role,play){if(player)parts[player.id]={role,play};}
    const breath=.32+.055*Math.sin(b.n*.36);
    const answer=b.r()<.36;
    const lead=answer||i===7?harp:flute;
    // Avoid repeated attacks on the long resonances. Leave room for the tails.
    if(bar%2===0)voice(bowls,'pad',[note(50,0,6.8,.42),note(57,.48,6.2,.29)]);
    const strings=[note(scale[root]-12,.14+b.r()*.25,3.8,.36)];
    if(answer||b.r()<.48)strings.push(note(scale[degree],1.5+b.r()*.5,2.1,breath));
    if(b.r()<.32)strings.push(note(scale[Math.min(6,degree+1)],3.1,1.4,.23));
    voice(harp,answer?'lead':'chords',strings);
    if(!answer&&i!==7){
      const turn=b.r()<.32;
      const line=[note(scale[degree],.55+b.r()*.55,turn?1.35:2.3+b.r()*.52,breath)];
      if(turn)line.push(note(scale[degree+(degree&&b.r()<.5?-1:1)],2.6,.95,.26));
      voice(flute,'lead',line);
    }
    if(b.r()<.58)voice(drum,'chords',[note(scale[degree]-12,2+b.r()*1.5,1.75,.31)]);
    yield {parts,lead:lead?.id,energy:.19+.04*Math.sin(b.n*.2),chords:['I6'],
      section:b.crossing?'Drift':'Theme',why:b.crossing?'Drifting into '+z.title:'D major pentatonic'};
    bar++;
    if(b.crossing&&++blend===12){
      b.index=b.destination;b.destination=null;b.crossing=false;bar=blend=0;
    }
  }
}
