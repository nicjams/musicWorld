import * as T from 'three';
import { rng } from '../tex.js';

const wood='wood#9e603a', dark='plain#201e20', brass='plain#bd935b@0.3^0.6';
const sessions = [
  ['atrium','Glass Garden','Neo-soul','A living room inspired by FKJ’s home sessions. Tall panes open onto a green hillside, with a Rhodes and saxophone at the heart of the group.',[.64,.49,.38],4.7],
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
      {name:'On the floor',at:[1,1.7,-d+.6],look:[0,1,1],fov:85}],
    build(k){
      const box=k.box.bind(k),bar=k.bar.bind(k),r=rng(102);
      k.reach=7;k.key={y:h-.2,w:w*2,d:d+w,cz:0,E:1};
      k.wash={y:h-.5,z:1.8,w:2,back:-d+.6,E:.76,aud:2,ay:h-.4,aw:2,Ea:.36};
      k.amb={sky:garden?'#fff3ce':'#f7dcc3',ground:'#b99379',dark:.44,lit:1.45};
      const wall=garden?'plaster#d0ac82':rock?'plaster#2d4d54':hall?'panel#aa714b':'brick#7e4231';
      k.floor(rock?'plain#3e3b3d':'wood#8f5e40',-w,w,-d,w);
      for(const z of [-d-.09,w+.09])box(wall,2*w,h,.17,0,0,z);
      box('plaster#47352f',w*2,.12,d+w,0,h,(w-d)/2);
      k.stage(2*w-(rock?.08:1.55),d-.18,y,{mat:rock?'plain#343235':'wood#b37a51',lip:false});
      // The concert application supplies the musicians. A single anchor fixes the camera aim.
      k.spot('center',0,y,-d*.46,0,null);
      for(let z=-d+.4;z<w;z+=1.45) {
        box(wood,w*2,.17,.15,0,h-.17,z);
        if(hall)box('wood#dcab69',8,.1,.98,0,h-1+r()*.35,z,{rx:.18});
      }
      for(const side of [-1,1]){
        box(wall,.16,h,d+w,side*(w+.08),0,(w-d)/2);
        for(let z=-d+.85;z<w-.55;z+=1.38){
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
function gardenWindow(k,w,h,d,r){
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=768;
  const c=canvas.getContext('2d'),sky=c.createLinearGradient(0,0,0,768);
  sky.addColorStop(0,'#a2d4d7');sky.addColorStop(.52,'#ffe2a6');sky.addColorStop(1,'#9abb7b');
  c.fillStyle=sky;c.fillRect(0,0,1536,768);
  for(let j=0;j<5;j++){
    c.fillStyle=['#9dbda1','#799d7b','#577c5a','#365841','#1e4131'][j];
    for(let i=0;i<1536;i+=3){
      const v=222+j*106+68*Math.sin(i*.006+j)+28*Math.sin(i*.013+j*3);
      c.fillRect(i,v,4,768-v);
      for(let b=0;b<6;b++){c.beginPath();c.arc(i,v-r()*j*13,r()*13,0,Math.PI*2);c.fill();}
    }
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const view=new T.Mesh(new T.PlaneGeometry(w*1.86,h-.6),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  k.gardenView=view;view.position.set(0,h/2,-d+.08);k.put(view);(k.trash ||= []).push(texture);
  for(let i=-4;i<=4;i++)k.box(wood,.084,h,.14,i*w*.23,0,-d+.19);
  for(const f of [.08,.68,.93])k.box(wood,2*w,.092,.16,0,h*f,-d+.19);
}
