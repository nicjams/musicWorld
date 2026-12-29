import * as T from 'three';
import {V} from '../body.js';
import {pose,S} from './hands.js';

// The colour of the table each instrument stands on.
const TABLES={bowls:['#71412a'],tongue:['#71412a'],seaglass:['#7d6e5b'],driftwood:['#6f604f'],stones:['#5f3425'],claypots:['#7b4a2f'],glassharp:['#4a5a70'],icebells:['#3f4a5c'],chimes:['#5a4128'],raindrum:['#3f4a35']};

export function make({body,group,instrument,seed}){
  const kind=TABLES[instrument]?instrument:'tongue',[timber]=TABLES[kind];
  const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.7,...o});
  const wood=std(timber),brass=std('#e9ac52',{metalness:.48,roughness:.32,side:T.DoubleSide}),felt=std('#ffecd3');
  const glass=(color,opacity=.6)=>std(color,{transparent:true,opacity,roughness:.08,metalness:.1,side:T.DoubleSide,emissive:color,emissiveIntensity:.16});
  function add(geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);mesh.castShadow=!mat.transparent;group.add(mesh);return mesh;
  }
  const lathe=(profile,r,n=32)=>new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*r,b*r)),n);
  for(const x of [-.39,.39])for(const z of [.25,.56])add(new T.CylinderGeometry(.027,.018,.82,10),wood,x,.41,z);
  add(new T.BoxGeometry(.94,.06,.48),wood,0,.82,.405);
  const spots=[];
  const row=(n,wide,f)=>{for(let i=0;i<n;i++)f((i-(n-1)/2)*wide/(n-1),i/(n-1),i);};
  if(kind==='bowls'){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.224,r=.116-i*.009;
      const profile=[[0,0],[.56,0],[.85,.2],[1,.72],[.97,.96],[.91,.95],[.94,.72],[.78,.24],[.49,.09],[0,.09]];
      add(lathe(profile,r,40),brass,x,.856,.41);
      add(new T.TorusGeometry(.94*r,.004,6,36),felt,x,.856+.95*r,.41).rotation.x=Math.PI/2;
      spots.push(V(x,.86+r,.41));
    }
  }else if(kind==='tongue'||kind==='raindrum'){
    // The rain drum is hammered copper going green at the rim, with tongues cut like leaves.
    const rain=kind==='raindrum',shell=rain?std('#b8683f',{metalness:.62,roughness:.36}):std('#286164',{metalness:.28,roughness:.34}),rim=rain?std('#5fa08a',{metalness:.3}):brass,tip=rain?rim:brass;
    add(new T.SphereGeometry(.235,48,24),shell,0,.94,.41).scale.y=rain?.4:.46;
    add(new T.TorusGeometry(.235,rain?.012:.007,8,48),rim,0,.94,.41).rotation.x=Math.PI/2;
    const n=rain?8:10;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,x=.133*Math.cos(a),z=.133*Math.sin(a);
      const tongue=add(new T.SphereGeometry(.041,18,12),tip,x,rain?1.013:1.023,z+.41);
      tongue.rotation.order='YXZ';tongue.rotation.y=-a;tongue.rotation.z=-.31;tongue.scale.set(rain?1.5:1.32,.12,rain?.42:.55);
      spots.push(V(x,1.042,z+.41));
    }
  }else if(kind==='seaglass'){
    // Bottle-glass domes, tumbled by the surf, on pegs of driftwood.
    const tints=['#4fae9d','#7fd0bd','#4b86b8','#a9dfe0','#6fb07c','#e0b25e'];
    row(6,.8,(x,t,i)=>{const r=.083-.024*t;
      add(new T.CylinderGeometry(.012,.017,.075,8),wood,x,.885,.41);
      add(lathe([[.1,1.05],[.5,.98],[.82,.72],[.96,.3],[1.02,0],[.94,.02],[.86,.32],[.7,.66],[.4,.88],[0,.93]],r),glass(tints[i]),x,.905,.41);
      spots.push(V(x,.912+r*1.05,.41));});
  }else if(kind==='driftwood'){
    // Bleached branches, no two alike, laid on rope.
    for(const z of [.3,.52]){const rope=add(new T.CylinderGeometry(.013,.013,.88,8),std('#c9ab74'),0,.867,z);rope.rotation.z=Math.PI/2;}
    row(8,.8,(x,t,i)=>{const l=.4-.17*t,bar=add(new T.CapsuleGeometry(.034-.006*t,l,6,12),std(['#93816a','#7f6e59','#a5937b'][i%3]),x,.905,.41+.012*Math.sin(i*5));
      bar.rotation.set(Math.PI/2,0,.07*Math.sin(i*3.1));bar.scale.set(1.15,1,.72);spots.push(V(x,.935,.41));});
  }else if(kind==='stones'){
    // Slabs of ringing sandstone on two cords.
    for(const z of [.3,.52]){const cord=add(new T.CylinderGeometry(.011,.011,.88,8),std('#6a3b2a'),0,.864,z);cord.rotation.z=Math.PI/2;}
    row(7,.8,(x,t,i)=>{const slab=add(new T.DodecahedronGeometry(.1,1),std(['#c4643f','#8f4a38','#d99266','#a85a48'][i%4],{roughness:.86}),x,.893,.41);
      slab.scale.set(.52,.2,1.75-.75*t);slab.rotation.y=.12*Math.sin(i*4);spots.push(V(x,.918,.41));});
  }else if(kind==='claypots'){
    const pot=[[0,0],[.5,0],[.88,.28],[1,.72],[.86,1.12],[.5,1.38],[.36,1.5],[.4,1.68],[.52,1.76],[.44,1.76],[.32,1.66],[.27,1.5]];
    for(const [x,z,r,c] of [[-.3,.41,.135,'#b2603c'],[.02,.45,.11,'#8b4630'],[.29,.4,.09,'#cf8a5a']]){
      const clay=std(c,{side:T.DoubleSide,roughness:.82});add(lathe(pot,r,36),clay,x,.85,z);
      for(const h of [.62,.78]){const band=add(new T.TorusGeometry(r*1.003,.0045,6,40),std('#f0d9b0'),x,.85+h*r,z);band.rotation.x=Math.PI/2;}
      spots.push(V(x-r*.45,.86+r*1.32,z),V(x+r*.45,.86+r*1.32,z));
    }
  }else if(kind==='glassharp'){
    // Goblets filled to different heights.
    row(7,.82,(x,t,i)=>{const r=.052-.012*t,z=.41+(i%2?.05:-.05);
      add(lathe([[.75,0],[.7,.08],[.1,.2],[.09,1.15],[.55,1.5],[.95,2.2],[1,2.95],[.88,3.7],[.84,3.7],[.95,2.95],[.9,2.25],[.5,1.6],[0,1.5]],r),glass('#d9efff',.42),x,.85,z);
      const h=.35+.95*(1-t);add(new T.CylinderGeometry(r*.93,r*.6,r*h,20),glass(i%2?'#6fa9ea':'#8fd8e0',.7),x,.85+r*(1.62+h/2),z);
      spots.push(V(x,.855+r*3.72,z));});
  }else if(kind==='icebells'){
    // Bells of ice under a bar with frost on it.
    for(const x of [-.43,.43])add(new T.CylinderGeometry(.013,.016,.34,8),wood,x,1.02,.45);
    add(new T.CylinderGeometry(.014,.014,.9,8),wood,0,1.19,.45).rotation.z=Math.PI/2;add(new T.CapsuleGeometry(.012,.84,4,8),std('#f4f9ff'),0,1.205,.45).rotation.z=Math.PI/2;
    row(7,.74,(x,t,i)=>{const r=.052-.02*t,y=1.115-2.05*r;add(new T.CylinderGeometry(.002,.002,.075,4),felt,x,1.152,.45);
      add(lathe([[0,2.1],[.3,2.05],[.55,1.7],[.68,.9],[1,0],[.92,.02],[.58,.9],[.44,1.62],[0,1.9]],r),glass(i%2?'#bfe6ff':'#e4f5ff',.66),x,y,.45);
      spots.push(V(x,y+.03,.41));});
  }else{
    // Tubes of bamboo in falling lengths.
    for(const z of [.29,.53]){const rail=add(new T.CylinderGeometry(.013,.013,.9,8),std('#3f5a35'),0,.866,z);rail.rotation.z=Math.PI/2;}
    row(9,.82,(x,t,i)=>{const l=.44-.2*t,r=.03-.005*t,cane=std(i%3===1?'#b9b05a':'#8fae58',{roughness:.45});
      add(new T.CylinderGeometry(r,r,l,14),cane,x,.905,.41).rotation.x=Math.PI/2;
      for(const e of [-.28,.24])add(new T.TorusGeometry(r*1.02,.004,6,18),std('#5f7a3c'),x,.905,.41+e*l);
      spots.push(V(x,.938,.41));});
  }
  const mallets=[-1,1].map(()=>[add(new T.CylinderGeometry(.007,.007,.205),wood,0,0,0),add(new T.SphereGeometry(.023,12,10),felt,0,0,0)]);
  const target=m=>spots[Math.floor((m%12)*spots.length/12)];
  return {notePoint:m=>group.localToWorld(target(m).clone()),play(dt,perf){
    const goals=['L','R'].map((h,i)=>{
      const s=S(h);
      const hit=perf.notes.find(n=>Math.abs(n.t-perf.now)<.4&&(target(n.m).x<0?-1:1)===s);
      const head=hit?target(hit.m).clone():V(s*.19,1.15,.44);
      if(hit)head.y+=.018+.14*Math.sin(Math.abs(hit.t-perf.now)*3.9);
      const way=V(-s*.38,-.65,.72).normalize(),at=head.clone().addScaledVector(way,-.18);
      const [stick,tip]=mallets[i];tip.position.copy(head);
      stick.position.copy(head).addScaledVector(way,-.102);
      stick.quaternion.setFromUnitVectors(V(0,1,0),way);
      return [h,at,way];
    });
    pose(body,perf,seed,{hips:[0,0,0],lean:.13,twist:0,move:.35,look:V(0,1,.4),slide:.04},goals);
    for(const [h,at,along] of goals){
      body.reach(h,at,{along,palm:[-S(h),-.3,0],out:[S(h)*.45,-.9,-.3]});
      body.fingers(h,[.74,.8,.79,.74],.6);
    }
  }};
}
