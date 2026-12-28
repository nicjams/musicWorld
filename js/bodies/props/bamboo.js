import {V} from '../body.js';
import {axes,clay,turn,winds} from './sax.js';

export function make({body,info,instrument,seed}){
  let tube,color='#cb8943';
  if(instrument==='shellhorn'){
    // A long shell: a narrow mouth, ridges, and a wide pink lip at the end.
    color='#e2b49a';tube=[[.009,.39],[.013,.375]];
    for(let i=0;i<13;i++){const t=i/12,y=.35-.6*t,r=.0135+.05*t**2.6;tube.push([r*1.09,y+.012],[r,y-.012]);}
    tube.push([.078,-.275],[.092,-.3],[.074,-.296],[.05,-.25]);
  }else if(instrument==='canyonflute'){
    color='#8a4a2c';tube=[[.011,.39],[.0155,.36],[.0155,.31],[.0205,.3],[.0205,.265],[.0155,.255],[.0155,.02],[.0185,.012],[.0185,-.006],[.0155,-.014],[.0155,-.25],[.021,-.29],[.019,-.292]];
  }else{
    tube=[[.013,.39]];
    for(const y of [.34,.24,.11,-.03,-.16,-.26])tube.push([.013,y+.005],[.0145,y],[.013,y-.005]);
    tube.push([.013,-.29]);
  }
  const flute=clay(color,tube,{pads:[.195,.16,.125,.09,-.015,-.055,-.095,-.135],lips:V(-.011,.31,.005)});
  return winds({body,info,seed,...flute,face:.85,swing:.13,look:[.42,.05],
    turn:turn(.12,0,.16).multiply(axes([0,0,1],[1,0,0],[0,1,0])),
    stance:()=>({lean:.02,twist:-.12,side:-.01}),
    away:{at:[.21,.32,.27],turn:turn(.1,.1,.75).multiply(axes([0,0,1],[1,0,0],[0,1,0]))}});
}
