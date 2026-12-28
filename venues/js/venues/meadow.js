import * as T from 'three';
import {sky,terrain,trees,bushes,water,motes,rocks} from '../nature.js';
import {rng} from '../tex.js';

const channel=x=>-10+1.7*Math.sin(x*.26);
function height(x,z){
  const d=Math.hypot(x,z+2),valley=Math.min(1,Math.max(0,(d-12)/32));
  const hill=valley*(5+3*Math.sin(.14*x+.09*z)+2.4*Math.cos(.19*z)+2*Math.sin(.22*x-.07*z));
  return hill-(.92+hill)*Math.exp(-(((z-channel(x))/2.35)**2));
}

// Draw the whole field in two batches. Stems and petals share a wind displacement.
function flowers(k,r){
  const blades=[],colors=[],heads=[],tints=[];
  const palette=['#fff4c0','#ffbd38','#ff8153','#be96eb','#fffcef'];
  for(let i=0;i<25500;i++){
    const edge=i<1800;
    const x=(r()-.5)*(edge?10:50),z=edge?.26+r()*1.28:r()*36-19;
    if((Math.abs(x)<4.4&&z<.25&&z>-5.3)||Math.abs(z-channel(x))<2.15)continue;
    const y=height(x,z)-.04,near=!edge&&Math.abs(x)<2.7&&z>0&&z<6.5;
    const h=(.21+r()*.43)*(near?.42:1),w=.015+r()*.026;
    const dx=.09*Math.sin(x*4+z)+.15*r()-.08;
    blades.push(x-w,y,z,x+w,y,z+.024,x+dx,y+h,z);
    const c=new T.Color(r()<.48?'#8aab47':'#c3c95c').multiplyScalar(.68+r()*.6);
    colors.push(...c.clone().multiplyScalar(.44).toArray(),...c.toArray(),...c.toArray());
    if(near||r()>.36+.19*Math.sin(x*2)*Math.sin(z*1.8))continue;
    const tint=new T.Color(palette[Math.floor(r()*5)]);
    for(let p=0;p<5;p++){
      const a=p*1.257,rx=Math.cos(a)*.075,rz=Math.sin(a)*.068;
      heads.push(x+dx,y+h,z,x+dx+rx-rz*.47,y+h+.028,z+rz+rx*.47,x+dx+rx+rz*.47,y+h+.045,z+rz-rx*.47);
      tints.push(1,.48,.04,...tint.toArray(),...tint.toArray());
    }
  }
  for(const [points,rgb] of [[blades,colors],[heads,tints]]){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
    mat.onBeforeCompile=s=>{
      s.uniforms.uBreeze=k.u.uT;
      s.vertexShader='uniform float uBreeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.x+=.045*sin(uBreeze*1.23+position.z*.84+position.x*.35)
          +.02*sin(uBreeze*2.05+position.x*1.56);
      `);
    };
    k.put(new T.Mesh(g,mat));
  }
}

export default {
  id:'meadow',name:'Willow Meadow',group:'big',short:'Ambient · Still August',
  place:'A wildflower clearing by a stream',music:'jam',day:.84,haze:0,
  blurb:'A low cedar platform in the long grass. Walk to the water or listen from the hill. Mix the stream, the wind and the birds in Room.',
  ac:{rt:[1.8,1.45,1.05],v:18000,near:8,wet:.48},
  facts:[['Resident band','Still August'],['Stage','Open air']],
  views:[
    {name:'On the grass',at:[0,1.42,5.4],look:[0,1.25,-2],fov:59},
    {name:'By the stream',at:[6,1.6,-6],look:[-3,.65,-10],fov:68},
    {name:'From the hill',at:[-8,4,10],look:[0,1,-3],fov:64},
    {name:'On the deck',at:[-3,1.83,-3.6],look:[1,1.3,-1],fov:76}
  ],
  build(k){
    const r=rng(2718);
    k.limit=58;k.reach=14;k.cap=0;
    k.key={w:90,d:90,cz:0,E:2.2};
    k.wash={y:6,z:4,w:3,back:-5,E:.16,aud:6,ay:5,aw:4,Ea:.08};
    k.amb={sky:'#ffecc9',ground:'#bbcd87',dark:.42,lit:1.38};
    k.fog=['#273c47',.018];k.fogDay='#ffedc7';
    sky(k,{sun:[-.62,.24,-.9],glow:'#ffd190'});
    terrain(k,'grass#849d48',-90,90,-90,90,height,220);
    const stream=new T.PlaneGeometry(150,3.9,180,4).rotateX(-Math.PI/2);
    const p=stream.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+channel(p.getX(i)));
    water(k,stream,{y:-.32,deep:'#286464',sheen:'#a4d6d3',amp:.38});
    for(let band=0;band<3;band++){
      const list=[];
      for(let i=0;i<50;i++){
        const a=r()*6.283,d=17+band*13+r()*13,x=d*Math.sin(a),z=d*Math.cos(a);
        if(Math.abs(z-channel(x))>3)list.push([x,height(x,z)-.15,z,4+r()*7]);
      }
      trees(k,list,{kind:band?'conifer':'oak',leaf:['#83994f','#547551','#38605a'][band]});
    }
    trees(k,[[-6.4,-.05,-4,7.2],[7,-.1,-2,6],[8,-.1,6,7.2],[-9,-.1,5,7]],{kind:'oak',leaf:'#739947'});
    const bank=Array.from({length:88},()=>{
      const x=r()*32-16,z=channel(x)+(r()<.5?-1:1)*(2.2+r()*1.15);
      return [x,height(x,z),z,.26+r()*.44];
    });
    bushes(k,bank.slice(0,38),{leaf:'#92a94c'});
    rocks(k,bank.slice(38),'stone#979386');
    flowers(k,r);
    motes(k,175,[-10,10,.25,3,-8,5],{color:'#fff8bf',size:.027,k:1.1,drift:.18});
    k.stage(8.6,5,.24,{mat:'wood#b4825e',skirt:'wood#71492f',lip:false});
    k.spot('center',0,.24,-2.5,0,null);
    for(let i=0;i<19;i++)k.box('wood#755339',8.6,.002,.009,0,.24,-.25*(i+1));
    k.box('plain#b76643',5.9,.008,3.45,0,.243,-2.48);
    for(const z of [-.88,-4.08])k.box('plain#f6c982',5.7,.003,.045,0,.252,z);
  }
};
