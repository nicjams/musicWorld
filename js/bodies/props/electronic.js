import * as THREE from 'three';
import {Lump,V} from '../body.js';
import {center,pair,pose,S,tap,tip} from './hands.js';
import {smooth} from '../motion.js';

const black=0x15161e,steel=0xa1a6b1,red=0xff5338,mint=0x36ebbd,blue=0x4987ff,gold=0xffb238;
export function make({body,group,instrument:id,seed}){
  const rig=new THREE.Group(),desk=new THREE.Group(),base=new Lump(),wheels=[],pads=[];
  group.add(rig);rig.add(body.group,desk);rig.rotation.y=.34;
  const vinyl=id==='vinyl',club=id==='cdj',dual=club||id==='controller',push=id==='push',acid=id==='acid';
  const width=dual?1.04:vinyl?.8:push?.48:.62;
  const box=(c,x,z,w,d,y=.008,h=.016)=>base.box(c,w,h,d,[x,y,z]);
  const knob=(x,z,c=steel)=>{
    base.add(new THREE.CylinderGeometry(.012,.014,.03,12),black,{at:[x,.016,z]});
    box(c,x,z-.006,.003,.011,.032,.002);
  };
  const display=(x,z,w,c)=>{
    box(0x060914,x,z,w,.068);
    for(let i=0;i<32;i++)box(i===19?red:c,x+(i-15.5)*w/34,z,w/46,.008+.044*Math.abs(Math.sin(i*8)*Math.cos(i*.4)),.017,.002);
  };
  const grid=(x,z,cols,rows,step,colors)=>{
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const p=new THREE.Mesh(new THREE.BoxGeometry(step*.87,.014,step*.87),
        new THREE.MeshStandardMaterial({color:colors[(i+2*j)%colors.length],emissive:colors[(i+2*j)%colors.length],emissiveIntensity:.28}));
      p.position.set(x+(i-(cols-1)/2)*step,.01,z+j*step);
      desk.add(p);pads.push(p);
    }
  };
  const wheel=(x,r,c)=>{
    const disc=new Lump();
    const layer=(color,radius,y,h)=>disc.add(new THREE.CylinderGeometry(radius,radius,h,64),color,{at:[0,y,0]});
    layer(steel,r,.018,.034);layer(0x090912,r*.97,.037,.006);
    for(let j=1;j<=5;j++)disc.ring(0x272731,r*(.38+j*.1),.00085,[0,.041,0],[Math.PI/2,0,0]);
    layer(c,r*.32,.042,.004);layer(steel,.005,.047,.009);
    disc.box(0xffffff,.009,.002,r*.22,[0,.045,r*.17]);
    const part=disc.mesh(.33);
    part.position.set(x,0,club?-.018:.01);desk.add(part);wheels.push(part);
  };
  desk.position.set(0,1.01,.475);
  box(black,0,0,width+.07,.56,-.095,.05);
  for(const s of [-1,1]){
    box(black,s*width*.43,0,.038,.05,-.55,.9);
    box(steel,s*width*.43,0,.056,.51,-.99,.04);
    box(steel,s*(width/2+.012),0,.014,.54,-.06,.08);
  }
  box(acid?steel:0x30313a,0,0,width,.49,-.035,.07);
  box(vinyl?red:mint,0,.282,width*.64,.003,-.09,.006);
  let fader;
  if(vinyl||dual){
    const mx=vinyl?.225:0;
    for(const s of [-1,1]){
      const x=mx+s*.058;
      for(let i=0;i<4;i++)knob(x,.036+i*.05,i?steel:red);
      box(black,x,-.063,.011,.115);box(steel,x,-.064+.016*s,.038,.016,.021);
      if(dual){
        const dx=.324*s,c=s>0?mint:blue;
        box(black,dx,0,.38,.48,.001,.002);
        wheel(dx,club?.135:.105,c);display(dx,.18,.29,c);
        grid(dx,-.202,club?4:8,club?1:2,.034,[red,gold,c,blue]);
        for(let i=0;i<4;i++)knob(s*.163,.04*i,c);
      }
    }
    box(black,mx,-.176,.155,.009);
    fader=new Lump().box(steel,.017,.022,.046,[0,0,0]).mesh();
    fader.position.set(mx,.02,-.176);desk.add(fader);
    if(vinyl){
      wheel(-.147,.19,red);
      knob(.059,.184);
      base.pill(steel,.005,.182,[.012,.072,.099],[Math.PI/2,-.51,0]);
      box(red,-.036,.016,.023,.04,.056,.023);
      box(mint,-.35,-.186,.045,.037);
    }
  }else if(push){
    grid(0,-.195,8,8,.041,[mint,blue,blue,0xa78cff,gold,blue,blue,0xa78cff]);
    display(0,.145,.34,mint);
    for(let i=0;i<8;i++){
      knob((i-3.5)*.042,.211);
      for(const s of [-1,1])box(i===7?red:steel,s*.2,-.195+i*.041,.033,.026);
    }
  }else{
    for(let i=0;i<8;i++){
      knob((i-3.5)*.071,.177,i<2?red:steel);
      knob((i-3.5)*.071,.099,gold);
    }
    display(0,.026,.32,acid?red:gold);
    grid(0,-.16,16,1,.035,acid?[0xffffff,black,0xffffff,black,0xffffff,0xffffff,black]:
      Array.from({length:16},(_,i)=>[red,0xff8426,gold,0xffefd2][i>>2]));
    for(let i=0;i<16;i++)box(i%4?black:red,(i-7.5)*.035,-.105,.012,.012);
  }
  desk.add(base.mesh(.46));center(rig);
  const padFor=n=>pads[Math.abs(Math.round(n.m)-(push?36:35))%pads.length];
  const target=(n,h)=>{
    if(vinyl)return h==='R'?V(-.21,.048,-.067):fader.position.clone();
    if(n&&pads.length&&(!dual||n.m%2))return padFor(n).position.clone();
    return V(S(h)*(dual?.32:.105),dual?.046:.037,dual?-.063:.098);
  };
  return {notePoint:m=>pads.length ? desk.localToWorld(padFor({m}).position.clone()) : null,play(dt,perf){
    const {notes,now}=perf;
    const [last]=pair(notes,now),age=last?now-last.t:9;
    const scratch=vinyl&&!perf.calm&&age<.36?Math.sin(Math.PI*age/.36):0;
    for(const w of wheels)if(perf.playing&&!perf.calm)w.rotation.y-=dt*3.49;
    if(vinyl){
      wheels[0].rotation.y+=1.32*(scratch-(wheels[0].userData.prev||0));
      wheels[0].userData.prev=scratch;
      fader.position.x=.225+.058*scratch;
    }
    const lit=new Set();
    for(const n of notes)if(pads.length&&n.t<=now&&now<n.t+Math.max(.11,n.d))lit.add(padFor(n));
    for(const p of pads)p.material.emissiveIntensity=lit.has(p)?2.8:.28;
    const goals=['R','L'].map(h=>{
      const [a,b]=pair(notes.filter(n=>vinyl||target(n,h).x*S(h)>0),now);
      const spot=target(a,h),till=b?b.t-now:9;
      if(b)spot.lerp(target(b,h),smooth(1-till/.16));
      spot.y+=.009+.051*smooth(Math.min(till,a?now-a.t-.07:1)/.14);
      if(vinyl&&h==='R')spot.z-=scratch*.056;
      spot.add(desk.position);
      return [h,spot.clone().add(V(0,.04,-.078)),V(0,-.1,1),spot];
    });
    pose(body,perf,seed,{hips:[0,0,0],lean:.19,move:.8,look:V(0,1,.5)},goals);
    for(const [h,at,along,spot] of goals){
      body.reach(h,at,{along,palm:V(0,-1,0),out:[S(h),-.7,-.3]});
      body.fingers(h,[.29,.3,.35,.4],.28);tip(body,h,1,spot);
      tap(body,h,S(h)*.15,0,0,V(S(h)*.15,0,1));
    }
  }};
}
