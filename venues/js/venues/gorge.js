// The far side of the valley: jungle cliffs that stand round the house in three ranks, waterfalls down their faces, and
// mist that drifts between the ranks. Angles are measured from straight ahead (-z), positive to the right.
import * as T from 'three';
import {living,woods,NOISE,AIR} from '../wild.js';
import {rng} from '../tex.js';

const mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=step(0,1,x-i),v=step(0,1,y-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);};
const fbm=(x,y)=>noise(x,y)*.52+noise(x*2.1+7,y*2.1+3)*.27+noise(x*4.3+2,y*4.3+9)*.14+noise(x*8.7+5,y*8.7+1)*.07;
const SUN=-.326; // the way the evening light comes in; the cliffs leave it open

/** One rank. rise(a): height of the rim at angle a. Returns the surface, so that water and trees can sit on it. */
function rank(k,{R,from,to,base,rise,cols,rows,seed,lean=24,flute=15,haze=0,trees:n=0,size=[8,6],tones}){
  const FACE=.76;
  const at=(a,t)=>{
    const q=a*R,rim=rise(a)*(.84+.3*fbm(q/31+seed,2.7))+3.2*(noise(q/6+seed,8)-.5);
    const s=Math.min(1,t/FACE),back=Math.max(0,(t-FACE)/(1-FACE)),y=base+(rim-base)*s;
    // Buttresses run up the face; ledges step it back where the jungle can hold on.
    const rib=Math.abs(2*fbm(q/38+seed*3,y/130)-1),ledge=s+.075*Math.sin(s*Math.PI*7+5*fbm(q/44,seed)+1);
    const r=R-flute*(1-2.2*rib)+lean*ledge+4.6*(fbm(q/8+seed,y/10)-.5)+46*back;
    return [Math.sin(a)*r,y+back*(6+15*fbm(q/24,back*2+seed)),-Math.cos(a)*r];
  };
  const pos=[],idx=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)pos.push(...at(from+(to-from)*i/cols,j/rows));
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const q=j*(cols+1)+i,p=q+cols+1;idx.push(q,q+1,p,p,q+1,p+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=living(k,{through:.22,side:T.DoubleSide,name:'cliff'+seed,uniforms:{uHaze:{value:haze},uFar:{value:R}},head:'varying vec3 vW,vUp;\n',place:'vW=transformed; vUp=objectNormal;',
    fhead:`varying vec3 vW,vUp; uniform float uHaze,uFar; ${NOISE}\n`,
    paint:`{ vec3 n=normalize(vUp); float far=length(vW.xz),along=atan(vW.x,-vW.z)*uFar; vec2 f=vec2(along,vW.y);
      // Pale limestone, stained in long streaks.
      float streak=fbm(vec2(along*.42,vW.y*.035)),grain=fbm(f*vec2(.5,.9));
      vec3 rock=mix(vec3(.10,.095,.07),vec3(.40,.365,.28),smoothstep(.25,.75,grain*.6+streak*.5)); rock*=mix(.5,1.08,smoothstep(.3,.62,streak));
      // Canopy: crowns with light tops and dark gaps between them.
      vec2 c=vec2(along,vW.y+.8*far)*.21,i=floor(c),q=fract(c); float near=9.,id=0.;
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),s=o+.15+.7*vec2(h21(i+o),h21(i+o+7.))-q; float l=dot(s,s); if(l<near){ near=l; id=h21(i+o+3.); } }
      vec3 green=mix(vec3(.022,.066,.018),vec3(.075,.155,.032),id); green=mix(green,vec3(.15,.20,.045),step(.86,id)*.7);
      green*=mix(1.25,.32,smoothstep(.05,.75,near))*(.72+.5*vn(vec2(along,vW.y+far)*1.3));
      float hold=smoothstep(.02,.4,abs(n.y)+.95*(fbm(f*vec2(.06,.045)+3.)-.40)+.22*(fbm(f*.4)-.5));
      vec3 col=mix(rock,green,hold); col=mix(col,vec3(.03,.078,.022)*(.6+.8*vn(f*vec2(2.2,.5))),(1.-hold)*smoothstep(.5,.66,fbm(vec2(along*.3+9.,vW.y*.05)))*.85);
      diffuseColor.rgb=mix(col,vec3(.17,.255,.27),uHaze); }`});
  const o=new T.Mesh(g,m);o.userData.solid=o.userData.merged=true;o.raycast=()=>{};o.receiveShadow=false;o.renderOrder=.6;k.put(o);
  if(n){
    const N=g.attributes.normal,r=rng(seed*97+5),list=[];let guard=0;
    // Flip-proof: a ledge is a ledge whichever way the triangles were wound.
    while(list.length<n&&guard++<n*40){const q=Math.floor(r()*N.count);if(Math.abs(N.getY(q))<.16+.34*r())continue;const y=pos[q*3+1];if(y<base+14)continue;
      // Sunk to the crown, so that they close into one canopy; a few stand clear of it.
      const h=size[0]+size[1]*r()**1.6;list.push([pos[q*3]+4*(r()-.5),y-h*(r()<.12?.12:.44),pos[q*3+2]+4*(r()-.5),h]);}
    woods(k,list,{kind:'oak',tones,cards:62,through:.5,seed});
  }
  return {at,FACE};
}

/** White water down a rank's face at angle a; it follows every ledge. w: width in meters at the top. */
function fall(k,{at,FACE},a,R,w,seed,low=.12){
  const rows=70,pos=[],uv=[],idx=[],half=w/2/R;
  for(let j=0;j<=rows;j++){const t=mix(FACE*.985,FACE*low,j/rows),v=j/rows,sway=.35*half*Math.sin(v*5+seed);
    for(let i=0;i<=4;i++){const u=i/4,p=at(a+sway,t),e=(u-.5)*2*half*R*(1+.9*v),l=Math.hypot(p[0],p[2]),out=1-(2.6+1.2*Math.cos((u-.5)*3))/l;
      pos.push(p[0]*out+Math.cos(a)*e,p[1]+.3,p[2]*out+Math.sin(a)*e);uv.push(u,v);
      if(j&&i){const q=j*5+i;idx.push(q-6,q-5,q-1,q-1,q-5,q);}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...k.air,uT:k.u.uT,uO:{value:seed}},
    vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec2 v; uniform float uT,uO; ${NOISE} ${AIR} void main(){
      float s=.55*vn(vec2(v.x*9.+uO,v.y*34.-uT*2.1))+.45*vn(vec2(v.x*23.,v.y*70.-uT*3.4)),b=vn(vec2(v.x*4.,v.y*9.-uT*.8+uO));
      float edge=smoothstep(0.,.3,v.x+.16*(s-.5))*smoothstep(1.,.7,v.x+.16*(s-.5));
      float a=edge*(.42+.62*smoothstep(.25,.75,.65*s+.35*b))*smoothstep(1.,.8,v.y);
      vec3 c=mix(vec3(.60,.71,.71),vec3(.98,1.,.97),smoothstep(.3,.75,s)); gl_FragColor=vec4(c*(.07+.93*daylight()+.2*dusk()),clamp(a,0.,.95)); }`});
  const o=new T.Mesh(g,m);o.renderOrder=2;o.raycast=()=>{};k.put(o);
}

/** Banks of mist that hang in the valley. [angle, distance, height, width, tallness, strength] */
function mist(k,list){
  for(const [a,d,y,w,h,q] of list){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...k.air,uT:k.u.uT,uQ:{value:q},uO:{value:a*17+d}},
      vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:`varying vec2 v; uniform float uT,uQ,uO; ${NOISE} ${AIR} void main(){
        float n=fbm(vec2(v.x*4.2+uO-uT*.007,v.y*2.1+uT*.004)),l=fbm(vec2(v.x*9.-uT*.011,v.y*4.+uO)); vec2 e=smoothstep(0.,.32,v)*smoothstep(1.,.42,v);
        vec3 c=mix(uDark*.55,vec3(.90,.925,.86),daylight())+uGlow*.4*dusk()+uGlow*.13*daylight()*smoothstep(.55,.1,v.x);
        gl_FragColor=vec4(c,.62*uQ*e.x*e.y*smoothstep(.3,.72,.68*n+.4*l)); }`});
    const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(Math.sin(a)*d,y,-Math.cos(a)*d);o.rotation.y=-a;o.renderOrder=2.2+(200-d)*.001;o.raycast=()=>{};k.put(o);
  }
}

export function gorge(k){
  const gap=(a,w)=>1-Math.exp(-(((a-SUN)/w)**2)),jungle=['#3f6d2c','#2f5b2b','#557c34','#254e28','#6c8440'];
  // Far: a long wall in the haze, lowest where the sun goes down.
  rank(k,{R:250,from:-1.75,to:1.75,base:-170,rise:a=>30+58*gap(a,.34)+20*step(.1,.6,a),cols:300,rows:84,seed:7,lean:60,flute:30,haze:.42});
  // Middle: the big cliff ahead and to the right, a lower shoulder on the left.
  const main=rank(k,{R:128,from:-.16,to:1.9,base:-64,rise:a=>-14+58*step(-.16,.16,a)+20*step(.3,.8,a),cols:330,rows:120,seed:3,lean:26,flute:17,haze:.07,trees:760,size:[8,6],tones:jungle});
  const left=rank(k,{R:112,from:-1.95,to:-.4,base:-64,rise:a=>-20+58*step(-.42,-.72,a)+16*step(-.8,-1.3,a),cols:250,rows:110,seed:5,lean:24,flute:15,haze:.05,trees:520,size:[8,6],tones:jungle});
  // Near: two spurs that run down into the valley from either side, dark against the rest.
  rank(k,{R:66,from:.5,to:1.75,base:-50,rise:a=>-26+38*step(.5,.95,a),cols:150,rows:70,seed:11,lean:26,flute:9,trees:270,size:[7,5],tones:jungle});
  rank(k,{R:60,from:-1.8,to:-.62,base:-50,rise:a=>-28+36*step(-.62,-1.05,a),cols:140,rows:70,seed:13,lean:26,flute:9,trees:240,size:[7,5],tones:jungle});
  fall(k,main,.135,128,6.5,1);fall(k,main,.43,128,3.4,4);fall(k,main,.175,128,1.8,8,.3);fall(k,left,-.79,112,3.6,2);
  mist(k,[[.12,196,2,210,44,.8],[-.5,186,-4,200,40,.7],[.3,104,-14,150,30,.62],[-.42,92,-17,130,26,.6],[.05,74,-19,120,20,.55],[.62,58,-14,70,15,.34],[-.7,52,-15,66,14,.34],[.24,118,17,80,10,.3],[-.72,103,14,70,10,.28]]);
}
