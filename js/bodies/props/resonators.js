import * as T from 'three';
import {V} from '../body.js';
import {pose,S} from './hands.js';

export function make({body,group,instrument,seed}){
  const bowls=instrument==='bowls';
  const wood=new T.MeshStandardMaterial({color:0x71412a});
  const brass=new T.MeshStandardMaterial({color:0xe9ac52,metalness:.48,roughness:.32,side:T.DoubleSide});
  const enamel=new T.MeshStandardMaterial({color:0x286164,metalness:.28,roughness:.34});
  const felt=new T.MeshStandardMaterial({color:0xffecd3});
  function add(geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);mesh.castShadow=true;group.add(mesh);return mesh;
  }
  for(const x of [-.39,.39])for(const z of [.25,.56])add(new T.CylinderGeometry(.027,.018,.82,10),wood,x,.41,z);
  add(new T.BoxGeometry(.94,.06,.48),wood,0,.82,.405);
  const spots=[];
  if(bowls){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.224,r=.116-i*.009;
      const profile=[[0,0],[.56,0],[.85,.2],[1,.72],[.97,.96],[.91,.95],[.94,.72],[.78,.24],[.49,.09],[0,.09]];
      add(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*r,b*r)),40),brass,x,.856,.41);
      add(new T.TorusGeometry(.94*r,.004,6,36),felt,x,.856+.95*r,.41).rotation.x=Math.PI/2;
      spots.push(V(x,.86+r,.41));
    }
  }else{
    add(new T.SphereGeometry(.235,48,24),enamel,0,.94,.41).scale.y=.46;
    add(new T.TorusGeometry(.235,.007,8,48),brass,0,.94,.41).rotation.x=Math.PI/2;
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,x=.133*Math.cos(a),z=.133*Math.sin(a);
      const tongue=add(new T.SphereGeometry(.041,18,12),brass,x,1.023,z+.41);
      tongue.rotation.order='YXZ';tongue.rotation.y=-a;tongue.rotation.z=-.31;tongue.scale.set(1.32,.12,.55);
      spots.push(V(x,1.042,z+.41));
    }
  }
  const mallets=[-1,1].map(()=>[add(new T.CylinderGeometry(.007,.007,.205),wood,0,0,0),add(new T.SphereGeometry(.023,12,10),felt,0,0,0)]);
  const target=m=>spots[Math.floor((m%12)*spots.length/12)];
  return {play(dt,perf){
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
