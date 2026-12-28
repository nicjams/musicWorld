import {V} from '../body.js';
import {axes,clay,turn,winds} from './sax.js';

export function make({body,info,seed}){
  const tube=[[.013,.39]];
  for(const y of [.34,.24,.11,-.03,-.16,-.26])tube.push([.013,y+.005],[.0145,y],[.013,y-.005]);
  tube.push([.013,-.29]);
  const flute=clay('#cb8943',tube,{pads:[.195,.16,.125,.09,-.015,-.055,-.095,-.135],lips:V(-.011,.31,.005)});
  return winds({body,info,seed,...flute,face:.85,swing:.13,look:[.42,.05],
    turn:turn(.12,0,.16).multiply(axes([0,0,1],[1,0,0],[0,1,0])),
    stance:()=>({lean:.02,twist:-.12,side:-.01}),
    away:{at:[.21,.32,.27],turn:turn(.1,.1,.75).multiply(axes([0,0,1],[1,0,0],[0,1,0]))}});
}
