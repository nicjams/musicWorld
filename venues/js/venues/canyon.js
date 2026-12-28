import * as T from 'three';
import {heavens,ground,grass,flowers,woods,water,boulders,specks,birds,ember,rug,limb,living,NOISE,PEBBLES} from '../wild.js';
import {rng} from '../tex.js';

// A sandy floor walled in by terraces, open to the west (-x) where the sun goes down.
const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const terrace=t=>{let y=0;for(const [a,h] of [[.06,2.6],[.3,3.4],[.52,4.2],[.76,4.6]])y+=h*step(a,a+.055,t);return y+2.2*t;};
function height(x,z){
  const a=x+3.2*Math.sin(z*.17)+1.4*Math.sin(z*.41+1),b=z+3*Math.sin(x*.15+2)+1.2*Math.sin(x*.47),back=(-19-b)/26,right=(a-17)/26,front=(b-24)/36;
  const t=Math.max(Math.min(1,back)*step(-46,-24,x),Math.min(1,right),Math.min(1,front)*.55,0);
  const wash=-.55*Math.exp(-(((z+11.4-1.5*Math.sin(x*.2))/1.9)**2))*step(24,14,x);
  const d=Math.hypot(x,z+2);
  return terrace(t)+wash+step(8,18,d)*(.24*Math.sin(x*.32+z*.12)+.16*Math.sin(z*.5-x*.21));
}
const land=`
float shelf(float a,float h,float t){ return h*smoothstep(a,a+.055,t); }
float land(vec2 p){
  float a=p.x+3.2*sin(p.y*.17)+1.4*sin(p.y*.41+1.),b=p.y+3.*sin(p.x*.15+2.)+1.2*sin(p.x*.47);
  float t=max(max(min(1.,(-19.-b)/26.)*smoothstep(-46.,-24.,p.x),min(1.,(a-17.)/26.)),max(min(1.,(b-24.)/36.)*.55,0.));
  float c=(p.y+11.4-1.5*sin(p.x*.2))/1.9,wash=-.55*exp(-c*c)*(1.-smoothstep(14.,24.,p.x));
  return shelf(.06,2.6,t)+shelf(.3,3.4,t)+shelf(.52,4.2,t)+shelf(.76,4.6,t)+2.2*t+wash
    +smoothstep(8.,18.,length(p+vec2(0.,2.)))*(.24*sin(p.x*.32+p.y*.12)+.16*sin(p.y*.5-p.x*.21));
}`;

export default {
  id:'canyon',name:'Ember Canyon',group:'wild',short:'Ambient · Long Shadow',
  place:'A sandstone bowl at the end of the day',music:'jam',day:.46,haze:0,
  blurb:'Red walls that hold the heat and hand every note back a moment later. The band leaves room for the answer. Turn Time of day down for stars and firelight.',
  ac:{rt:[3.1,2.6,1.7],v:42000,near:9,wet:.62},
  facts:[['Resident band','Long Shadow'],['Stage','A sandstone shelf by the fire']],
  seats:[[.8,-2.95,-.1],[-2.5,-2.2,.28],[-.85,-1.7,.1],[2.45,-1.85,-.28]],
  views:[
    {name:'By the fire',at:[0,1.42,5.8],look:[0,1.35,-3],fov:60},
    {name:'In the wash',at:[7.6,1.6,-9.8],look:[-12,2.2,-12.4],fov:66},
    {name:'From the ledge',at:[17.5,6,9],look:[-3,.8,-4],fov:52},
    {name:'On the shelf',at:[-3.3,1.83,-3.9],look:[2,1.4,-.4],fov:76}
  ],
  build(k){
    const r=rng(808);
    k.limit=58;k.reach=14;k.cap=0;
    k.key={w:80,d:80,cz:-3,E:8.5,color:'#ffd2a0'};
    k.wash={y:6,z:4,w:3,back:-5,E:.16,aud:6,ay:5,aw:4,Ea:.08};
    k.amb={sky:'#e9cfe0',ground:'#e08a5a',dark:.3,lit:5.2};
    k.fog=['#1a1426',.0062];k.fogDay='#e6b08c';k.bloom=.55;k.exposure=1.02;
    heavens(k,{sun:[-.95,0,-.42],zenith:'#3f6bb0',horizon:'#f0c9a0',glow:'#ff7a3c',dark:'#1a1a3c',cloud:.62,rough:.25,
      ridges:[[.05,'#a8523a'],[.075,'#a3605a'],[.09,'#8f6a86']]});
    const strata=`
      float bed=w.y*1.15+.5*fbm(p*.12)+.1*sin(p.x*.4),band=vn(vec2(bed*2.6,3.)),thin=vn(vec2(bed*11.,7.));
      vec3 rock=mix(vec3(.47,.135,.055),vec3(.74,.33,.15),smoothstep(.2,.8,band)); rock=mix(rock,vec3(.83,.58,.38),smoothstep(.72,.9,thin)*.55); rock=mix(rock,vec3(.27,.075,.05),smoothstep(.28,.12,thin)*.5);
      rock*=.78+.4*vn(vec2(p.x+p.y,w.y*3.)*2.2);`;
    ground(k,{land,f:height,fine:.34,n:220,soil:`
      vec2 p=w.xz; ${PEBBLES(6,'.36,.17,.1','.66,.44,.3')} ${strata}
      float a=fbm(p*.5),g=vn(p*33.),wind=.5+.5*sin(p.y*9.+p.x*3.+5.*fbm(p*.4));
      vec3 sand=mix(vec3(.60,.27,.12),vec3(.77,.44,.23),a)*(.9+.18*g)*(.95+.08*wind);
      sand=mix(sand,pebble,smoothstep(.55,.68,fbm(p*.9+8.))*.75);
      float c0=(p.y+11.4-1.5*sin(p.x*.2)); sand=mix(sand,pebble*.8,smoothstep(1.7,.9,abs(c0))*(1.-smoothstep(14.,20.,p.x)));
      vec3 c=mix(sand,rock,smoothstep(.95,.74,n.y)); c=mix(c,rock*1.06,smoothstep(1.6,3.,w.y)*.55);
      vec2 q2=abs(p-vec2(0.,-2.5))-vec2(4.4,2.6); c*=mix(.45,1.,smoothstep(-.1,.7,length(max(q2,0.))));
      c*=mix(.32,1.,smoothstep(.25,.75,length(p-vec2(-3.15,1.55))));
      return c;`});
    // A little snowmelt still runs in the wash.
    const creek=new T.PlaneGeometry(64,3.4,120,2).rotateX(-Math.PI/2).translate(-14,0,0),P=creek.attributes.position;
    for(let i=0;i<P.count;i++)P.setZ(i,P.getZ(i)-11.4+1.5*Math.sin(P.getX(i)*.2));
    water(k,creek,{land,y:-.36,deep:'#3c3a35',shallow:'#a8744c',bank:'#a34f2e',banks:.85,flow:[-.25,0],amp:.5,foam:.35,fog:.006});

    // Hoodoos: banded columns, pinched where the stone is soft, each under a harder cap. And the blocks that fell.
    const stone={tone:'#d68a5e',dark:'#a34f31',moss:'#e0ab7c',cover:.35,wet:-9,sharp:.13};
    const banded=living(k,{through:0,side:T.FrontSide,name:'hoodoo',head:'varying vec3 vW;\n',place:'vW=transformed;',fhead:`varying vec3 vW; ${NOISE}\n`,paint:`{ vec3 w=vW; vec2 p=w.xz; ${strata} diffuseColor.rgb=rock*1.12; }`});
    for(const [x,z,h,w] of [[-13.5,-17,6.2,.95],[-16.4,-19.4,8.6,1.25],[-10.4,-20.8,4.6,.8],[12.6,-14.8,5.4,.9],[-24,-14,7.6,1.15],[-20.5,-24,9.8,1.4],[14.6,-16.6,3.6,.7]]){
      const y=height(x,z)-.3,rows=34,round=22,g=new T.CylinderGeometry(1,1,h,round,rows),P=g.attributes.position,o=r()*9;
      for(let i=0;i<P.count;i++){const t=Math.min(1,Math.max(0,P.getY(i)/h+.5)),a=Math.atan2(P.getZ(i),P.getX(i)),edge=Math.hypot(P.getX(i),P.getZ(i));
        const neck=.62+.5*(1-t)**2.2+.13*Math.sin(t*15+o)+.07*Math.sin(t*37+o*2),cap=step(.86,.89,t)*(.5-.32*step(.95,1,t)),R=w*(neck+cap)*(1+.12*Math.sin(a*2+o+t*2)+.07*Math.sin(a*5-o))*Math.min(1,edge);
        P.setXYZ(i,x+Math.cos(a)*R+.16*w*Math.sin(t*4+o),y+t*h,z+Math.sin(a)*R+.12*w*Math.cos(t*3+o));}
      g.computeVertexNormals();k.add(banded,g);
    }
    const blocks=[];for(let i=0;i<78;i++){const a=r()*6.283,d=9+r()*22,x=d*Math.sin(a),z=d*Math.cos(a)-2,q=.12+.85*r()**2.8;if((z>1&&Math.abs(x)<5)||height(x,z)>1.2)continue;blocks.push([x,height(x,z)+q*.12,z,q,.7]);}
    for(const [x,z,q] of [[-6.6,-5.6,.95],[-7.9,-4.7,.6],[6.8,-5.9,1.15],[8.1,-4.6,.55],[5.9,1.5,.42],[-6.2,2.2,.5]])blocks.push([x,height(x,z)+q*.15,z,q,.72]);
    boulders(k,blocks,{...stone,seed:2});

    saguaros(k,[[-7.8,-8.2,3.9],[9.2,-8.4,4.6],[11.5,-2.2,3.2],[-11.5,-3.5,4.3],[-14.6,6,3.6],[14.5,5,4.2],[-18,-9,4.8],[4.4,-14.8,3.4],[-3.6,-15.6,2.7],[17,-9,3.6]].map(([x,z,h])=>[x,height(x,z),z,h]),r);
    agaves(k,[[-5.5,-.9,.62],[5.6,-1.4,.7],[-5.9,-3.4,.5],[6.3,-3.2,.55],[7.6,1.6,.66],[-8.3,1.6,.72],[-4.9,-7,.55],[3.4,-7.4,.62],[9.8,-6,.6],[-10.2,-6.4,.7],[-5.2,3.4,.45],[5.5,3.6,.48]].map(([x,z,s])=>[x,height(x,z),z,s]),r);
    const scrub=[];for(let i=0;i<190;i++){const a=r()*6.283,d=8+r()*30,x=d*Math.sin(a),z=d*Math.cos(a)-2;if((z>0&&Math.abs(x)<6)||height(x,z)>.8||Math.abs(z+11.4-1.5*Math.sin(x*.2))<2.6)continue;const s=.7+.9*r();scrub.push([x,height(x,z)-.32*s,z,s]);}
    woods(k,scrub,{kind:'oak',tones:['#c0c79f','#adb992','#cfc58d'],bark:'bark#7d6552',cards:240,through:.5});
    const tufts=[],gold=[];
    for(let i=0;i<900;i++){const a=r()*6.283,d=5.5+r()*21,x=d*Math.sin(a),z=d*Math.cos(a)-2;if((z>-.2&&Math.abs(x)<4.4)||Math.sin(x*.8+2)+Math.cos(z*.7)<.15)continue;(i%5?tufts:gold).push([x,height(x,z)-.02,z,i%5?.36+.34*r():.2+.18*r(),i%5?.04:.055,i%5?['#e8cf97','#d9b878'][i%2]:['#ffc62e','#ff8f3a','#f26a86'][i%3]]);}
    flowers(k,'plume',tufts,{stem:'#b5a058'});flowers(k,'cup',gold,{stem:'#8d9a55'});
    grass(k,{land,turf:`float d=length(p+vec2(0.,2.5)); return .34*smoothstep(.56,.68,fbm(p*.7+3.))*smoothstep(5.4,7.5,d)*(1.-smoothstep(1.2,2.4,land(p)));`,lawn:`return mix(vec3(.46,.36,.14),vec3(.62,.46,.22),fbm(p*.6));`,layers:[[30,38000,.009]],lean:.7});
    birds(k,[[-10,19,-26,12,1.7,'#2c211d'],[-4,23,-34,16,1.8,'#2c211d']]);
    specks(k,170,[-12,12,.2,3.4,-12,6],{size:.013,gain:.6,color:'#ffcf9a'});

    // The shelf: flat slabs, a rug, a fire in a ring of stones, lanterns cut from tin.
    k.stage(8.6,5,.24,{mat:'plain#8e4a2e',skirt:'plain#6c321e',lip:false});k.spot('center',0,.24,-2.5,0,null);
    slabs(k,r);
    rug(k,{colours:['#7b2d26','#2c2a3d','#f0d3a0','#d9823d','#3f6f74'],motif:'step'});
    fire(k,-3.15,1.55,r);
    const tin=ember(k,'#ffa24e',{day:.75,night:3.2,flicker:.12});
    for(const [x,z,y] of [[-4,-4.7,.24],[4,-4.7,.24],[4.05,-.35,.24],[1.9,.75,0],[4.9,.6,0]]){
      k.cyl(tin,.07,.07,.17,x,y+.03,z,{seg:10});k.cyl('plain#4a3528^0.6',.09,.09,.02,x,y+.01,z,{seg:10});k.cyl('plain#4a3528^0.6',.012,.1,.07,x,y+.2,z,{seg:10});
      for(let i=0;i<5;i++){const a=i*1.257;k.bar('plain#4a3528^0.6',[x+.083*Math.cos(a),y+.02,z+.083*Math.sin(a)],[x+.083*Math.cos(a),y+.21,z+.083*Math.sin(a)],.006);}
    }
    k.house(-3.15,.75,1.6,1.5,2.6,'#ff8a3a',1);k.house(-3.6,1.5,-4.1,.6,2.4,'#ffa050',1);k.house(3.6,1.5,-4.1,.7,2.4,'#ffa050',1);k.house(.8,2.4,1.8,.5,3,'#ffb070',1);
  }
};

function slabs(k,r){
  const tones=['rock#c4704a','rock#b8623e','rock#d08158','rock#ab5a3a'],xs=[-4.42,-2.6,-.7,1.35,2.95,4.42],zs=[.08,-1.5,-3.15,-5.1];
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){const a=xs[i]+.018,b=xs[i+1]-.018,c=zs[j+1]+.018,d=zs[j]-.018,n=.07;
    k.prism(tones[Math.floor(r()*4)],[[a+n*r(),c+n*r()],[b-n*r(),c+n*r()],[b-n*r(),d-n*r()],[a+n*r(),d-n*r()]],.05,.193);}
}
function saguaros(k,list,r){
  const m='flute#93ab6c';
  for(const [x,y,z,h] of list){
    const R=.055*h**.7+.05;limb(k,m,[[x,y-.1,z],[x+.02,y+h*.5,z],[x+.05,y+h*.98,z]],R,R*.86,12);k.sph(m,R*.87,x+.05,y+h*.98,z,{seg:12});
    for(let i=0;i<(h>3.5?3:2);i++){const a=i*2.6+r()*1.4,t=.38+.17*i+.05*r(),o=R*2.7+.12,u=h*(.24+.14*r()),c=Math.cos(a),s=Math.sin(a)*.6,q=R*.62;
      limb(k,m,[[x+c*R*.5,y+h*t,z+s*R*.5],[x+c*o*.72,y+h*t+.02,z+s*o*.72],[x+c*o,y+h*t+.24,z+s*o],[x+c*o*1.02,y+h*t+u,z+s*o]],q,q*.9,10);k.sph(m,q*.91,x+c*o*1.02,y+h*t+u,z+s*o,{seg:10});}
    for(let i=0;i<5;i++){const a=i*1.257;k.sph('plain#fff0d8',.03,x+.05+Math.cos(a)*R*.6,y+h*.98+R*.72,z+Math.sin(a)*R*.6,{seg:6});}
  }
}
// Rosettes of thick pointed leaves, blue-green with a pale edge.
function agaves(k,list,r){
  const pos=[],nor=[],col=[],idx=[],c=new T.Color();
  for(const [x,y,z,s] of list)for(let i=0;i<34;i++){
    const t=i/34,a=i*2.4,up=.25+1.15*t,l=s*(1-.3*t),ca=Math.cos(a),sa=Math.sin(a),b=pos.length/3;c.set(i%2?'#7f9f8c':'#8fab8f').multiplyScalar(.7+.35*t+.15*r());
    for(let j=0;j<=4;j++){const q=j/4,d=l*q*Math.cos(up)+.02,h=l*q*Math.sin(up)+.05*s*Math.sin(q*3),w=s*.085*Math.sin(Math.PI*Math.min(1,.3+.7*q))**.8+(j<4?.003:0);
      for(const [e,lift,k2] of [[-1,.35*w,1.25],[0,-.25*w,.85],[1,.35*w,1.25]]){pos.push(x+ca*d-sa*w*e,y+h+lift,z+sa*d+ca*w*e);nor.push(-ca*Math.sin(up)*.6-sa*e*.5,.8,-sa*Math.sin(up)*.6+ca*e*.5);col.push(c.r*k2,c.g*k2,c.b*k2*(j===4?.6:1));}
      if(j){const q0=b+3*j;for(const o of [0,1])idx.push(q0+o-3,q0+o-2,q0+o,q0+o,q0+o-2,q0+o+1);}}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);
  const o=new T.Mesh(g,living(k,{vertexColors:true,through:.35,name:'agave'}));o.castShadow=o.receiveShadow=true;k.put(o);
}
function fire(k,x,z,r){
  for(let i=0;i<11;i++){const a=i/11*6.283;boulders(k,[[x+.44*Math.cos(a),.05,z+.44*Math.sin(a),.115+.03*r(),.8]],{tone:'#a86a4a',dark:'#4a2a20',cover:0,seed:i+20});}
  for(let i=0;i<6;i++){const a=i*1.05;limb(k,'bark#3a2820',[[x+.3*Math.cos(a),.03,z+.3*Math.sin(a)],[x-.03*Math.cos(a),.27,z-.03*Math.sin(a)]],.04,.03,6);}
  k.sph(ember(k,'#ff5a1e',{day:1.6,night:2.6,flicker:.3}),.17,x,.05,z,{seg:12,t1:90});
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
  const s=new Float32Array(9*3);for(let i=0;i<9;i++)s.set([r(),r(),r()],i*3);g.setAttribute('aS',new T.InstancedBufferAttribute(s,3));g.instanceCount=9;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uT:k.u.uT,uAt:{value:new T.Vector3(x,.1,z)}},
    vertexShader:`attribute vec3 aS; uniform float uT; uniform vec3 uAt; varying vec2 v; varying float vS; void main(){ v=vec2(position.x,position.y); vS=aS.x*9.; vec3 at=uAt+vec3((aS.x-.5)*.3,0.,(aS.y-.5)*.3); vec4 c=viewMatrix*vec4(at,1.);
      float h=.42+.42*aS.z; c.xy+=vec2(position.x*.15+position.y*position.y*.05*sin(uT*3.+vS),position.y*h); gl_Position=projectionMatrix*c; }`,
    fragmentShader:`varying vec2 v; varying float vS; uniform float uT; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ float y=v.y,w=(1.-y)*(.35+1.1*sqrt(y)); float q=n(vec2(v.x*2.2+vS,y*3.-uT*2.1+vS))*.6+n(vec2(v.x*5.,y*7.-uT*3.7+vS))*.4; float a=smoothstep(w,w*.25,abs(v.x+.35*(q-.5)))*smoothstep(1.,.35,y+.5*(q-.4))*smoothstep(0.,.1,y); gl_FragColor=vec4(mix(vec3(1.9,.35,.04),vec3(2.,1.15,.34),a*(1.-y))*a*.62,1.); }`});
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=5;k.put(o);
}
