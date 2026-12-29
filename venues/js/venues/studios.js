import * as T from 'three';
import { rng } from '../tex.js';
import {hillside,glass,DOOR} from './hillside.js';
import {ember} from '../wild.js';

const wood='wood#9e603a', post='grain#9e603a', dark='plain#201e20', brass='plain#bd935b@0.3^0.6';
const sessions = [
  ['atrium','Glass Garden','Neo-soul','A living room inspired by FKJ’s home sessions. Tall panes look over a pond to jungle cliffs and waterfalls across the valley, and a door on the left opens onto the terrace. Turn House lights down for lanterns and fireflies.',[.64,.49,.38],4.7],
  ['lockout','Room 24','Garage rock','Inspired by the hourly rehearsal room at Secret Studios SF. A half-room stage, drum riser and twin stacks in a 24-foot square.',[.39,.32,.24],3.66],
  ['ribbon','Ribbon Sound','Jazz','A compact tracking room with a walnut console, nearfields, a tape deck and a short, warm decay suited to a small jazz group.',[.51,.38,.29],5.1],
  ['scoring','Alder Hall','Chamber','A double-height scoring stage with suspended reflectors, a stereo microphone pair and a long natural tail for strings.',[1.85,1.51,1.22],7.2]
];
export default sessions.map(([id,name,short,blurb,rt,w])=>{
  const rock=id==='lockout', hall=id==='scoring', garden=id==='atrium';
  const d=rock?3.66:hall?6:4.7,h=rock?3.55:hall?7:4.65,y=rock?.24:.055;
  return {id,name,short,place:short+' · Studio sessions',group:'studio',music:rock?'rock':'jam',pal:'Lilac',
    blurb,haze:0,day:garden?.93:hall?.72:.54,ac:{rt,v:2*w*(d+w)*h,near:3},
    facts:[['Session',short],['Room decay',rt[1]+' seconds'],['Ceiling',h+' m']],
    views:[{name:'Live room',at:[0,1.6,w-.6],look:[0,1.2,-2],fov:65},
      {name:'Left wing',at:[-w+.5,1.7,.1],look:[.6,1,-2],fov:80},
      {name:'On the floor',at:[1,1.7,-d+.6],look:[0,1,1],fov:85},
      ...(garden?[{name:'The terrace',at:[-7.9,1.62,.5],look:[-4.2,1,-8],fov:70},{name:'By the pond',at:[-.6,1.4,-9.4],look:[.2,1.7,-2],fov:62}]:[])],
    build(k){
      const box=k.box.bind(k),bar=k.bar.bind(k),r=rng(102);
      k.reach=7;k.key={y:h-.2,w:w*2,d:d+w,cz:0,E:1};
      k.wash={y:h-.5,z:1.8,w:2,back:-d+.6,E:.76,aud:2,ay:h-.4,aw:2,Ea:.36};
      k.amb={sky:garden?'#fff3ce':'#f7dcc3',ground:'#b99379',dark:.44,lit:1.45};
      const wall=garden?'plaster#d0ac82':rock?'plaster#2d4d54':hall?'panel#aa714b':'brick#7e4231';
      k.floor(rock?'plain#3e3b3d':'wood#8f5e40',-w,w,-d,w);
      for(const z of garden?[w+.09]:[-d-.09,w+.09])box(wall,2*w,h,.17,0,0,z);
      box('plaster#47352f',w*2,.12,d+w,0,h,(w-d)/2);
      k.stage(2*w-(rock?.08:1.55),d-.18,y,{mat:rock?'plain#343235':'wood#b37a51',lip:false});
      // The concert application supplies the musicians. A single anchor fixes the camera aim.
      k.spot('center',0,y,-d*.46,0,null);
      for(let z=-d+.4;z<w;z+=1.45) {
        box(wood,w*2,.17,.15,0,h-.17,z);
        if(hall)box('wood#dcab69',8,.1,.98,0,h-1+r()*.35,z,{rx:.18});
      }
      for(const side of [-1,1]){
        if(garden)gardenSide(k,side,w,h,d,wall);
        else box(wall,.16,h,d+w,side*(w+.08),0,(w-d)/2);
        for(let z=-d+.85;z<w-.55;z+=1.38){
          if(garden&&z<.3){box(post,.15,h,.13,side*(w+.03),0,z);continue;}
          box(garden?wood:hall?'velvet#672832':dark,.13,h*.63,garden?.13:1.12,side*(w-.08),.62,z);
          if(!garden)box(rock?'glow#ec6243*.85':brass,.14,.044,1.18,side*(w-.09),h*.63+.65,z);
        }
        const x=side*(w-.91);
        bar(dark,[x,h,0],[x,h-1,0],.012);
        k.cyl(brass,.11,.32,.23,x,h-1.2,0);
        k.cyl('glow#ffcf83*2',.3,.28,.025,x,h-1.21,0);
      }
      if(garden){
        gardenWindow(k,w,h,d,r);
        for(const s of [-1,1]) {
          plant(k,s*(w-.75),-d+.86,r);
          plant(k,s*(w-.5),-.56,r);
        }
        // Upholstered bench and a record shelf on the listener's side.
        box('velvet#95472b',.87,.46,2.55,-w+.62,0,1.88);
        box('velvet#b55a32',.26,.54,2.55,-w+.29,.42,1.88);
        for(let i=0;i<3;i++) box('velvet#de9b5e',.67,.14,.82,-w+.53,.45,1.03+i*.85);
        box(wood,.46,1.2,2.48,w-.27,0,1.75);
        for(let i=0;i<58;i++)box(['plain#cba57d',dark,'plain#8c3431'][i%3],.32,.34,.036,w-.51,1.2,.6+i*.04);
      } else if(rock){
        box('plain#232225',2.44,.16,2.44,0,y,-d+1.24);k.walk(-1.22,1.22,-d,-d+2.46,y+.16);
        box('glow#e55236*.82',2*w,.11,.08,0,2.7,-d+.06);
        k.sign('ROOM   24',2.15,.53,0,2.35,-d+.12,{color:'#ffdb96',bg:'#18191c',glow:.75});
        for(const s of [-1,1]){
          k.gear('stack',s*2.87,y,-2.91,-s*.25,{},.96);
          k.gear('wedge',s*1.76,0,.4,0,{},.86);
          k.pa(s*3.25,2.85,-.15,3,{s:.49});
          for(let i=0;i<3;i++)box(dark,.48,1.65,.16,s*(1.31+i*.64),.74,-d+.12);
        }
        k.lightTruss([-3,3.32,.12],[3,3.32,.12],6,{size:.39,s:.14});
      } else {
        for(let i=0;i<85;i++){
          const x=(i-42)*w/43;
          box(i%3?wood:'wood#b5875d',.073,h,.1+.14*r(),x,0,-d+.1);
        }
        if(hall){
          for(const s of [-1,1]){
            for(let i=0;i<4;i++)box('velvet#722029',.33,h-.8,.39,s*(w-.4-i*.28),0,-d+.4+i%2*.12);
            bar(dark,[0,h,-1],[s*.74,3,-1],.009);
            bar(brass,[s*.74,3,-1],[s*.83,2.76,-1.07],.045);
            for(let i=0;i<3;i++)mic(k,s*(2.7+.9*i),-.5-i*.6,y);
          }
        }else tracking(k,d,y);
      }
      // Woven border and repeated diamonds, set just above the stage.
      const rw=Math.min(6,w*1.55),depth=d-.78;
      for(const [i,m] of ['plain#69232b','plain#cb995d','plain#852f2b','plain#4f2830'].entries())
        box(m,rw-i*.085,.001,depth-i*.085,0,y+.001*i,-d/2);
      for(let i=-5;i<=5;i++)for(const s of [-1,1])
        box('plain#c68b4b',.105,.001,.105,i*rw/12,y+.005,-d/2+s*(depth/2-.25),{ry:.785});
      if(!rock)k.heads_(4,[-2.9,h-.24,1],[2.9,h-.24,1],{size:.27});
    }};
});

function mic(k,x,z,y){
  const m='plain#353034';
  for(const a of [0,2.09,4.19])k.bar(m,[x,y+.14,z],[x+.29*Math.sin(a),y,z+.29*Math.cos(a)],.012);
  k.bar(m,[x,y,z],[x,y+1.43,z],.013);
  k.bar(m,[x-.18,y+1.31,z],[x+.29,y+1.6,z],.011);
  k.bar(brass,[x+.28,y+1.57,z],[x+.28,y+1.76,z],.043);
}
function tracking(k,d,y){
  const z=-d+.34, box=k.box.bind(k);
  box(dark,4.98,2,.16,0,1.46,z);
  box('glow#31525d*.57',4.74,1.79,.12,0,1.56,z+.06);
  k.sign('ON AIR',.85,.22,0,3.7,z,{color:'#ff6550',bg:'#281f24',glow:1.8});
  box(wood,3.25,.82,.71,0,y,z+.33);
  box(dark,3.13,.28,.71,0,y+.82,z+.33);
  for(let i=0;i<30;i++){
    const x=(i-14.5)*.095;
    box('glow#f5af56*1.3',.06,.06+.12*Math.sin(i)**2,.02,x,y+.87,z+.69);
    box('plain#ddd3bb',.061,.025,.082,x,y+1.1,z+.2+.3*Math.cos(i));
  }
  for(const s of [-1,1]){
    const x=s*1.21;
    box(dark,.45,.63,.38,x,y+1.1,z+.32);
    for(const [a,b] of [[1.3,.148],[1.57,.065]])
      k.cyl('plain#c6b383',b,b,.05,x,y+a,z+.51,{rx:Math.PI/2});
    k.gear('amp',s*3.88,y,-d+.77,-s*.28,{},1);
  }
  box('plain#454449',.9,.68,.18,0,1.16,z+.29);
  for(const s of [-1,1]) {
    k.cyl('plain#c7b9a1',.2,.2,.07,s*.22,1.57,z+.38,{rx:Math.PI/2});
    k.cyl(dark,.067,.067,.08,s*.22,1.57,z+.39,{rx:Math.PI/2});
  }
}
function plant(k,x,z,r){
  k.cyl('plain#995130',.28,.19,.42,x,.06,z);
  for(let i=0;i<18;i++){
    const a=i*2.4,t=.88+r()*1.48,b=[x+.48*Math.sin(a),t,z+.42*Math.cos(a)];
    k.bar('plain#465432',[x,.4,z],b,.017,.006);
    const leaf=new T.SphereGeometry(1,10,6);
    k.add(i%2?'plain#547b38':'plain#264e38',leaf,k.mtx(...b,{ry:a,rx:t*.45,s:[.14,.37,.028]}));
  }
}
// The back of the room and the rear half of both sides are glass, with a sliding door on the left.
const SILL=.08,RAIL=.68,HEAD=.93;
function gardenSide(k,side,w,h,d,wall){
  const x=side*(w+.03),end=.29,back=-d-.1,long=end-back,mid=(end+back)/2;
  k.box(wall,.16,h,w-end,side*(w+.08),0,(w+end)/2);
  k.box('vwood#5f4636',.04,h,w-end+.2,side*(w+.18),0,(w+end)/2+.05);
  const low=(a,b)=>{k.box(wood,.15,h*SILL,b-a,x,0,(a+b)/2);k.box(wood,.17,.05,b-a,x,h*SILL,(a+b)/2);};
  if(side<0){low(back,DOOR[0]);low(DOOR[1],end);k.box(wood,.2,.03,DOOR[1]-DOOR[0]+.1,x,-.02,(DOOR[0]+DOOR[1])/2);}else low(back,end);
  k.box(wood,.15,.092,long,x,h*RAIL,mid);k.box(wood,.17,h*(1-HEAD)+.02,long,x,h*HEAD,mid);k.box(post,.17,h,.17,x,0,back+.03);
  const pane=(a,b,y0,y1)=>glass(k,[x,y0,a],[x,y1,b]);
  if(side<0){
    pane(back,DOOR[0],h*SILL,h*RAIL);pane(DOOR[1],end,h*SILL,h*RAIL);pane(back,end,h*RAIL,h*HEAD);
    // The door itself, slid back along the pane behind it.
    const z=DOOR[0]-.62,q=x-.13;for(const s of [-1,1])k.box('plain#3b2b22',.045,h*RAIL,.075,q,0,z+s*.6);for(const y of [0,1.05,h*RAIL-.08])k.box('plain#3b2b22',.045,.08,1.24,q,y,z);k.box(brass,.03,.3,.03,q-.04,1,z+.52);glass(k,[q,.06,z-.6],[q,h*RAIL-.06,z+.6]);
  }else pane(back,end,h*SILL,h*HEAD);
}
function gardenWindow(k,w,h,d){
  for(let i=-4;i<=4;i++)k.box(post,.084,h,.14,i*w*.23,0,-d+.19);
  for(const f of [SILL,RAIL,HEAD])k.box(wood,2*w,.092,.16,0,h*f,-d+.19);
  k.box(wood,2*w,h*SILL,.12,0,0,-d+.17);k.box(wood,2*w,h*(1-HEAD),.12,0,h*HEAD,-d+.17);
  glass(k,[-w,h*SILL,-d+.19],[w,h*HEAD,-d+.19]);
  // Where a projection should hang, now that there is no wall to find.
  k.backWall=-d+.19;k.glassScreen=true;
  // The house from outside: a deep roof and boarded walls.
  k.box('wood#54402f',2*w+1.5,.13,d+w+1.5,0,h+.12,(w-d)/2);k.box('plain#33302d@0.8',2*w+1.6,.05,d+w+1.6,0,h+.25,(w-d)/2);
  k.box('vwood#5f4636',2*w+.4,h,.04,0,0,w+.2);k.box('plain#3a322b',2*w+.2,.3,.1,0,-.32,-d-.02);for(const s of [-1,1])k.box('plain#3a322b',.1,.3,d+w,s*(w+.06),-.32,(w-d)/2);
  // Two shaded lamps, always lit.
  const shade=ember(k,'#ffb257',{day:.95,night:2.3});
  const lamp=(x,y,z,tall,s)=>{k.cyl(brass,.11*s,.13*s,.025,x,y,z,{seg:20});k.cyl(brass,.012,.012,tall,x,y,z,{seg:8});k.cyl(shade,.12*s,.2*s,.26*s,x,y+tall-.08,z,{seg:24,open:true});};
  lamp(-w+.42,.0,.42,1.5,1.15);lamp(w-.28,1.55,2.72,.34,.8);k.house(-w+.7,1.6,.5,.34,1.6,'#ffb060',1);k.house(w-.7,1.9,2.6,.3,1.5,'#ffb060',1);
  hillside(k);k.garden=true;
}
