// Living landscapes: sky, ground, grass, flowers, willows, woods, water and rocks that share one wind and one sun.
// Each place supplies its shape twice, as a function here and as GLSL `float land(vec2 p)`, so that grass can grow
// wherever the visitor walks and water knows how deep it is.
import * as T from 'three';
import {NOISE} from './kit.js';
import {rng,picture} from './tex.js';

const media=q=>typeof matchMedia==='function'&&matchMedia(q).matches;
const calm=media('(prefers-reduced-motion: reduce)'), small=media('(pointer: coarse)');
const V=(...a)=>new T.Vector3(...a), C=c=>({value:new T.Color(c)}), TAU=Math.PI*2;
const uBreeze={value:calm?.1:1};
// Leaves and blades: the light show's rays and the visitor's clicks pass through them.
const loose=o=>{o.userData.solid=o.userData.merged=true;o.raycast=()=>{};return o;};

const WIND=`
uniform float uT,uBreeze;
vec2 breeze(vec2 p){
  float gust=.5+.5*sin(p.x*.13-p.y*.08-uT*.6+1.3*sin(p.y*.06+uT*.14));
  float flutter=sin(uT*1.9+p.x*.9+p.y*.6)+.5*sin(uT*3.1+p.x*1.7-p.y*1.3);
  return uBreeze*vec2(.9,.38)*(.2+1.1*gust*gust+.2*flutter);
}`;

// ---- one material for everything that grows: soft light, sun shining through, optional cut-out leaves ----
function living(k,{map=null,side=T.DoubleSide,vertexColors=false,color='#ffffff',uniforms={},head='',normal='',place='',
  fhead='',paint='',through=.6,cut=0,fill=.3,name='leaf'}={}){
  const m=new T.MeshLambertMaterial({map,side,vertexColors,color});
  if(cut)m.alphaToCoverage=true;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uT:k.u.uT,uDay:k.u.uDay,uBreeze},uniforms);
    s.vertexShader=WIND+'\n'+head+'\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>',normal||'#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+place);
    s.fragmentShader='uniform float uT,uDay;\n'+fhead+'\n'+s.fragmentShader
      .replace('#include <normal_fragment_begin>','float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <color_fragment>','#include <color_fragment>\n'+paint+(cut?`
        { vec2 tx=vMapUv*vec2(${cut.toFixed(1)}),dx=dFdx(tx),dy=dFdy(tx);
          float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
          float a=diffuseColor.a*(1.+${fill.toFixed(2)}*mip);
          diffuseColor.a=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);
          if(diffuseColor.a<.03)discard; }`:''))
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
          totalEmissiveRadiance+=diffuseColor.rgb*directLight.color*RECIPROCAL_PI*${through.toFixed(3)}
            *(.3+1.5*pow(saturate(dot(-geometryViewDir,directLight.direction)),3.));
        #endif`)
      .replace('#include <opaque_fragment>',cut?'gl_FragColor=vec4(outgoingLight,diffuseColor.a);':'#include <opaque_fragment>');
  };
  const id=[name,head,normal,place,fhead,paint,through,cut,fill].join('|');
  m.customProgramCacheKey=()=>id;
  return m;
}

// ---- leaves drawn once: colour and outline kept apart, so edges never pick up a dark fringe ----
function leaves(k,w,h,draw){
  const layer=mask=>{
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const c=cv.getContext('2d',{willReadFrequently:true});
    c.fillStyle=mask?'#000':'#a9b39a';c.fillRect(0,0,w,h);
    draw(c,rng(77),v=>c.fillStyle=c.strokeStyle=mask?'#fff':v);
    return c.getImageData(0,0,w,h).data;
  };
  const rgb=layer(false),mask=layer(true),data=new Uint8Array(w*h*4);
  for(let i=0;i<data.length;i+=4){data[i]=rgb[i];data[i+1]=rgb[i+1];data[i+2]=rgb[i+2];data[i+3]=mask[i];}
  const t=new T.DataTexture(data,w,h,T.RGBAFormat);
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  (k.trash||=[]).push(t);return t;
}
function leaf(c,x,y,l,w,a){
  c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(l*.38,-w,l,0);c.quadraticCurveTo(l*.38,w,0,0);c.fill();c.restore();
}
const shade=(r,lo=.68,hi=1)=>{const v=lo+(hi-lo)*r();return `rgb(${255*v|0},${255*v*(.94+.06*r())|0},${255*v*(.74+.18*r())|0})`;};
const ART={
  strand:[128,512,(c,r,ink)=>{
    ink('#9b9168');c.lineWidth=3;c.beginPath();
    for(let y=-8;y<=520;y+=8)c.lineTo(64+5*Math.sin(y/512*TAU*2),y);c.stroke();
    for(let y=0;y<512;y+=8.4)for(const s of [-1,1]){
      const l=44+20*r(),w=6+3.5*r(),a=Math.PI/2-s*(.36+.36*r()),yy=y+7*r(),x=64+5*Math.sin(yy/512*TAU*2);
      ink(shade(r));for(const o of [-512,0,512])leaf(c,x,yy+o,l,w,a);
    }
  }],
  cluster:[256,256,(c,r,ink)=>{
    for(let i=0;i<120;i++){
      const a=r()*TAU,d=100*Math.sqrt(r()),x=128+d*Math.cos(a),y=128+d*Math.sin(a);
      ink(shade(r,.52+.3*i/120,.75+.25*i/120));leaf(c,x,y,24+17*r(),9+5*r(),a+(r()-.5)*2.2);
    }
  }],
  bough:[256,128,(c,r,ink)=>{
    ink('#8c7a5c');c.lineWidth=4;c.beginPath();c.moveTo(0,48);c.quadraticCurveTo(130,40,246,74);c.stroke();
    for(let i=0;i<330;i++){
      const t=r(),x=t*244,y=48-12*Math.sin(t*2.4)+26*t*t,l=(20+30*r())*(1-.5*t);
      ink(shade(r,.45,1));c.lineWidth=2.2;c.beginPath();c.moveTo(x,y);
      c.lineTo(x+l*.55,y+(r()<.3?-.34:1)*l*(.5+.5*r()));c.stroke();
    }
  }]
};
const art=(k,name)=>(k.leafArt||={})[name]||=leaves(k,...ART[name]);
const shadowOf=map=>new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.45,side:T.DoubleSide});

function geometry(attrs,index){
  const g=new T.BufferGeometry();
  for(const [name,[data,n]] of Object.entries(attrs))g.setAttribute(name,new T.Float32BufferAttribute(data,n));
  if(index)g.setIndex(index);return g;
}
/** A limb: a round tube through points, thinner toward the end. */
function limb(k,mat,points,r0,r1,round=7,flare=0){
  const curve=new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p))),n=Math.max(5,points.length*4);
  const g=new T.TubeGeometry(curve,n,1,round),P=g.attributes.position,U=g.attributes.uv,c=V(),v=V(),length=curve.getLength();
  for(let i=0;i<=n;i++){
    const t=i/n;curve.getPointAt(t,c);
    const r=r0+(r1-r0)*t**.8+flare*Math.exp(-t*9);
    for(let j=0;j<=round;j++){const q=i*(round+1)+j;v.fromBufferAttribute(P,q).sub(c).multiplyScalar(r).add(c);P.setXYZ(q,v.x,v.y,v.z);U.setXY(q,j/round*TAU*r0,t*length);}
  }
  g.userData.uv=true;g.userData.thin=r0<.12;k.add(mat,g);return curve;
}

// ---- sky ----
const AIR=`
uniform float uDay,uCloud,uHush; uniform vec3 uZen,uHor,uGlow,uDark,uSunAt;
vec3 sunward(){ return normalize(vec3(uSunAt.x,-.28+1.03*uDay,uSunAt.z)); }
float daylight(){ return smoothstep(.24,.6,uDay); }
float dusk(){ return exp(-pow((uDay-.42)/.17,2.)); }
vec3 air(vec3 d){
  float y=max(d.y,0.),day=daylight(),du=dusk(); vec3 s=sunward(); float mu=max(dot(d,s),0.);
  vec3 c=mix(mix(uDark*.32,uZen,day),mix(uDark,uHor,day),exp(-y*4.2));
  float side=pow(.5+.5*dot(normalize(d.xz+1e-4),normalize(s.xz)),3.);
  c+=uGlow*exp(-y*5.)*side*(.2*day+.85*du)+du*vec3(.13,.07,.2)*exp(-y*2.);
  return c+uGlow*(pow(mu,7.)*.12+pow(mu,48.)*.2)*max(day,du);
}`;
/** options: sun [x,,z], zenith, horizon, glow, dark (night), cloud 0..1, ridges [[height, colour], ...] near to far, aurora 0..1 */
export function heavens(k,{sun=[-.8,0,-.6],zenith='#3f78bd',horizon='#cfdfe4',glow='#ffc07a',dark='#141d33',cloud=.6,ridges=[],
  rough=1,aurora=0,stars=1,moon=[-.35,.42,-.7]}={}){
  k.outdoor='earth';k.sun=sun;
  k.air={uDay:k.u.uDay,uCloud:{value:cloud},uHush:{value:0},uZen:C(zenith),uHor:C(horizon),uGlow:C(glow),uDark:C(dark),uSunAt:{value:V(...sun)}};
  const L=ridges.slice(0,4);
  const layers=[...L].reverse().map(([h,color],j)=>{
    const c=new T.Color(color),i=L.length-1-j,f=(3+i*2.1).toFixed(2);
    return `{ float h=${h.toFixed(3)}*(.42+1.05*fbm(ring*${f}+${(i*7.3).toFixed(1)}))+${(.0065*rough).toFixed(4)}*(vn(ring*${(150-24*i).toFixed(1)})-.5);
      vec3 q=mix(vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})*(.05+.95*day)+uGlow*.05*du,hz,${(.16+.17*i).toFixed(2)}+.34*exp(-max(e,0.)*${(9/h).toFixed(1)}*.3));
      c=mix(q,c,smoothstep(-.0011,.0011,e-h)); }`;
  }).join('\n');
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{...k.air,uT:k.u.uT,uMoon:{value:V(...moon).normalize()},uAurora:{value:aurora},uStars:{value:stars}},
    // At the far plane and after everything solid, so that only the sky one can see is worked out.
    vertexShader:'varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=vec4(q.xy,q.w*.999999,q.w); }',
    fragmentShader:`varying vec3 vD; uniform float uT,uAurora,uStars; uniform vec3 uMoon; ${NOISE} ${AIR}
    vec3 stars(vec3 d,float s,float th){ vec3 a=abs(d); vec2 p=a.x>a.y&&a.x>a.z?d.yz/a.x:a.y>a.z?d.xz/a.y:d.xy/a.z; p=p*s+a.zx*3.;
      vec2 i=floor(p); float h=h21(i); vec2 o=vec2(h21(i+2.),h21(i+5.))*.7+.15;
      return step(th,h)*smoothstep(.13,0.,length(fract(p)-o))*(.35+.65*fract(h*91.))*(.75+.25*sin(uT*1.6+h*90.))*mix(vec3(.75,.85,1.),vec3(1.,.86,.68),fract(h*37.)); }
    void main(){
      vec3 d=normalize(vD),s=sunward(); float day=daylight(),du=dusk(),night=1.-smoothstep(.16,.46,uDay),mu=max(dot(d,s),0.),up=max(d.y,0.);
      vec3 c=air(d);
      c+=night*uStars*(stars(d,60.,.86)*.9+stars(d,130.,.9)*.6)*smoothstep(0.,.16,d.y);
      float q=dot(d,uMoon); c+=night*(smoothstep(.99955,.9997,q)*vec3(1.2,1.15,1.)*(.7+.3*vn(d.xy*160.))+pow(max(q,0.),220.)*.13);
      if(uAurora>0.&&night>0.){ vec3 a=vec3(0.); for(int i=0;i<18;i++){ float f=(float(i)+h21(gl_FragCoord.xy*.37))/18.; vec2 p=d.xz/max(d.y,.05)*(.55+f*.7);
        float n=fbm(p*.55+vec2(uT*.022,uT*.009)); a+=smoothstep(.06,0.,abs(n-.5))*mix(vec3(.06,1.,.5),vec3(.6,.14,.95),f)*exp(-f*2.2)*.16; }
        c+=a*night*uAurora*smoothstep(.02,.32,d.y); }
      c+=(vec3(1.,.95,.84)*day+uGlow*du)*pow(mu,2600.)*7.;
      if(uCloud>0.){ vec2 p=d.xz/(up+.2)*1.25+vec2(uT*.0045,uT*.002); float n=fbm(p),l=fbm(p+s.xz*.2);
        float a=smoothstep(.62-.3*uCloud,.9-.22*uCloud,n)*smoothstep(.015,.22,d.y);
        float lit=clamp(.55+2.6*(n-l),0.,1.);
        vec3 w=mix(mix(uZen,uHor,.62)*.92,vec3(1.,.965,.9)*1.16,lit)*day+uGlow*du*(.2+.7*lit)+uDark*.5*night;
        c=mix(c,w+uGlow*.4*pow(mu,10.)*day,a*(.9-.35*night)); }
      vec3 hz=air(normalize(vec3(d.x,.03,d.z))); float e=d.y; vec2 ring=normalize(d.xz);
      ${layers}
      gl_FragColor=vec4(c,1.);
    }`});
  const o=new T.Mesh(new T.SphereGeometry(900,48,32),m);
  o.renderOrder=1;o.frustumCulled=false;k.tick((t,at)=>o.position.set(at.x,0,at.z));return k.put(o);
}

// ---- ground ----
/** soil: GLSL body of `vec3 soil(vec3 w, vec3 n)`; f the same shape as `land`. Finer near the middle, where people stand. */
export function ground(k,{land,f,soil,half=90,n=190,walk=half,fine=.3}){
  const mat=living(k,{through:0,side:T.FrontSide,name:'ground',head:'varying vec3 vW,vUp;\n',
    place:'vW=transformed; vUp=objectNormal;',
    fhead:`varying vec3 vW,vUp; ${NOISE}\n${land}\nvec3 soil(vec3 w,vec3 n){${soil}}\n`,
    paint:'diffuseColor.rgb=soil(vW,normalize(vUp));'});
  const warp=u=>{const s=2*u-1;return half*s*(fine+(1-fine)*s*s);};
  const g=new T.PlaneGeometry(1,1,n,n),P=g.attributes.position;
  for(let i=0;i<P.count;i++){const x=warp(P.getX(i)+.5),z=warp(.5-P.getY(i));P.setXYZ(i,x,f(x,z),z);}
  g.computeVertexNormals();
  // Drawn after what grows on it; most of it is hidden by grass.
  const o=new T.Mesh(g,mat);o.castShadow=o.receiveShadow=true;o.renderOrder=.5;o.userData.solid=true;k.put(o);
  k.walk(-walk,walk,-walk,walk,f);
}

// ---- grass that is always thickest around the visitor ----
/** turf: GLSL body of `float turf(vec2 p)`, blade height in meters (0: bare). lawn: body of `vec3 lawn(vec2 p)`, its colour. */
export function grass(k,{land,turf,lawn,layers=[[26,68000,.013],[78,42000,.042]],lean=.42,through=.75}){
  for(const [span,count,width] of layers){
    const N=Math.round(count*(small?.45:1)),r=rng(span*7+1),seed=new Float32Array(N*4),more=new Float32Array(N*3);
    for(let i=0;i<N;i++){seed.set([r(),r(),r(),r()],i*4);more.set([r(),r(),r()],i*3);}
    const rows=span<40?4:2,pos=[],idx=[];
    for(let i=0;i<rows;i++)pos.push(-1,i/rows,0,1,i/rows,0);pos.push(0,1,0);
    for(let i=0;i<rows-1;i++)idx.push(2*i,2*i+1,2*i+2,2*i+2,2*i+1,2*i+3);idx.push(2*rows-2,2*rows-1,2*rows);
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));
    g.setIndex(idx);g.setAttribute('aSeed',new T.InstancedBufferAttribute(seed,4));g.setAttribute('aMore',new T.InstancedBufferAttribute(more,3));
    g.instanceCount=N;
    const uMid={value:new T.Vector2()},uEye={value:V()};
    const mat=living(k,{through,name:'grass'+span,uniforms:{uMid,uEye,uSpan:{value:span}},
      head:`attribute vec4 aSeed; attribute vec3 aMore; uniform vec2 uMid; uniform vec3 uEye; uniform float uSpan; varying vec3 vTint;
        ${NOISE}\n${land}\nfloat turf(vec2 p){${turf}}\nvec3 lawn(vec2 p){${lawn}}\n`,
      normal:`
        vec2 gp=mod(aSeed.xy*uSpan-uMid+.5*uSpan,uSpan)-.5*uSpan+uMid;
        float rim=1.-smoothstep(.4,.5,length(gp-uMid)/uSpan), gt=position.y, turn=aSeed.z*6.2832;
        ${span<40?'':'rim*=smoothstep(7.,13.,length(gp-uEye.xz));'}
        float gh=turf(gp)*(.55+.75*aSeed.w)*rim*smoothstep(.35,1.1,length(gp-uEye.xz)); gh*=step(.02,gh);
        vec2 face=vec2(cos(turn),sin(turn)),push=breeze(gp)*gh*.55+face*gh*${lean.toFixed(2)}*(.3+aMore.x);
        vec3 objectNormal=normalize(vec3(face.x*.35,1.,face.y*.35));
        #ifdef USE_TANGENT
          vec3 objectTangent=vec3(tangent.xyz);
        #endif
        vTint=lawn(gp)*(.72+.56*aMore.y)*mix(.42,1.16,gt); vTint=mix(vTint,vTint*vec3(1.28,1.14,.66),gt*gt*aMore.z*.8);`,
      place:`
        float gw=gh>0.?${width.toFixed(4)}*(.7+.6*aMore.z)*(1.-pow(gt,1.6)):0.;
        transformed=vec3(gp.x-face.y*gw*position.x+push.x*gt*gt,land(gp)-.03+gh*gt*(1.-.18*gt),gp.y+face.x*gw*position.x+push.y*gt*gt);`,
      fhead:'varying vec3 vTint;\n',paint:'diffuseColor.rgb*=vTint;'});
    const o=new T.Mesh(g,mat);o.frustumCulled=false;o.receiveShadow=true;const d=V();
    o.onBeforeRender=(_,__,cam)=>{cam.getWorldDirection(d);uEye.value.setFromMatrixPosition(cam.matrixWorld);const l=Math.hypot(d.x,d.z)||1;uMid.value.set(uEye.value.x+d.x/l*span*.36,uEye.value.z+d.z/l*span*.36);};
    // The light show traces rays against plain meshes only; blades are placed on the graphics card.
    o.isInstancedMesh=false;loose(o);k.put(o);
  }
}

// ---- flowers ----
function bloom(kind){
  const pos=[],nor=[],col=[],part=[],idx=[];
  const v=(p,n,c,s)=>{pos.push(...p);nor.push(...n);col.push(...c);part.push(s);return pos.length/3-1;};
  const petals=(n,l,w,rise,cup,tone,y=0,off=0)=>{for(let i=0;i<n;i++){
    const a=(i+off)/n*TAU,c=Math.cos(a),s=Math.sin(a),at=(d,u,h)=>[c*d-s*u,y+h,s*d+c*u],nn=[c*.25,1,s*.25];
    const A=v(at(.1,0,0),nn,tone.map(q=>q*.72),1),B=v(at(l*.6,-w,rise*.7),nn,tone,1),D=v(at(l*.6,w,rise*.7),nn,tone,1),E=v(at(l,0,rise+cup),nn,tone.map(q=>q*1.06),1);
    idx.push(A,B,D,D,B,E);
  }};
  const button=(R,h,tone,y=0)=>{const top=v([0,y+h,0],[0,1,0],tone,1),b=[];for(let i=0;i<7;i++){const a=i/7*TAU;b.push(v([R*Math.cos(a),y,R*Math.sin(a)],[Math.cos(a),.6,Math.sin(a)],tone.map(q=>q*.7),1));}for(let i=0;i<7;i++)idx.push(top,b[i],b[(i+1)%7]);};
  const W=[1,1,1];
  if(kind==='daisy'){petals(13,1,.17,.02,-.1,W);button(.3,.2,[1.05,.62,.06],.01);}
  else if(kind==='poppy'){petals(5,.85,.52,.42,.16,W);petals(4,.6,.4,.5,.1,W.map(q=>q*.86),0,.5);button(.17,.25,[.16,.12,.05],.06);}
  else if(kind==='aster'){petals(17,1,.1,.18,.02,W);button(.24,.16,[.95,.72,.16],.05);}
  else if(kind==='cup'){petals(6,.62,.34,.3,.14,W);button(.16,.12,[.9,.62,.1],.04);}
  else if(kind==='spike'){for(let j=0;j<9;j++){const y=j*.42,s=1-j*.085;petals(5,.56*s,.21*s,-.12,.12,W.map(q=>q*(.76+.045*j)),y,j*.37);}}
  else if(kind==='plume'){for(let j=0;j<9;j++){const y=j*.5,s=.42*Math.sin((j+1.6)/10.6*Math.PI);petals(4,s+.12,.09,.42,.1,W.map(q=>q*(.72+.04*j)),y,j*.31);}}
  else if(kind==='tail'){for(let j=0;j<3;j++){const a=j*2.09;const p=[[-.2,0],[.2,0],[.2,3.1],[-.2,3.1]].map(([x,y])=>v([x*Math.cos(a),y,x*Math.sin(a)],[Math.sin(a),.3,-Math.cos(a)],[.34,.19,.09],1));idx.push(p[0],p[1],p[2],p[0],p[2],p[3]);}}
  for(let i=0;i<=4;i++)for(const s of [-1,1])v([s,i/4,0],[0,1,0],[1,1,1],0);
  const b=pos.length/3-10;for(let i=0;i<4;i++)idx.push(b+2*i,b+2*i+1,b+2*i+2,b+2*i+2,b+2*i+1,b+2*i+3);
  return {pos,nor,col,part,idx};
}
/** list: [x, y, z, height, head size, colour]. kinds: daisy, poppy, aster, cup, spike, plume (grass in seed), tail (cattail). */
export function flowers(k,kind,list,{stem='#6f8a3c',through=.7}={}){
  const {pos,nor,col,part,idx}=bloom(kind),r=rng(list.length+kind.length),N=list.length;if(!N)return;
  const g=new T.InstancedBufferGeometry();
  for(const [n,d,s] of [['position',pos,3],['normal',nor,3],['aCol',col,3],['aPart',part,1]])g.setAttribute(n,new T.Float32BufferAttribute(d,s));
  g.setIndex(idx);const root=new Float32Array(N*3),form=new Float32Array(N*4),tint=new Float32Array(N*3),c=new T.Color();
  list.forEach(([x,y,z,h,s,color],i)=>{root.set([x,y,z],i*3);form.set([h,s*(.8+.4*r()),r()*TAU,r()],i*4);c.set(color).multiplyScalar(.86+.28*r());tint.set([c.r,c.g,c.b],i*3);});
  g.setAttribute('aRoot',new T.InstancedBufferAttribute(root,3));g.setAttribute('aForm',new T.InstancedBufferAttribute(form,4));g.setAttribute('aTint',new T.InstancedBufferAttribute(tint,3));
  g.instanceCount=N;
  const tall=['spike','plume','tail'].includes(kind),mat=living(k,{through,name:'flower',uniforms:{uStem:C(stem)},
    head:'attribute vec3 aCol,aRoot,aTint; attribute vec4 aForm; attribute float aPart; uniform vec3 uStem; varying vec3 vTint;\n',
    normal:`
      float ca=cos(aForm.z),sa=sin(aForm.z); mat2 spin=mat2(ca,sa,-sa,ca);
      vec2 bow=vec2(ca,sa)*aForm.x*(.08+.2*aForm.w)+breeze(aRoot.xz)*aForm.x*.42;
      vec3 objectNormal=normalize(mix(vec3(0.,1.,0.),normal,.5*aPart)); objectNormal.xz=spin*objectNormal.xz;
      vTint=aPart>.5?aCol*(aCol.g<.7&&aCol.r>.5&&aCol.b<.4||aCol.r<.4?vec3(1.):aTint):uStem*(.5+.6*position.y);`,
    place:`
      if(aPart>.5){ vec3 q=position*aForm.y; q.xz=spin*q.xz; float t=${tall?'.12':'.55'}*(.5+aForm.w); q.xy=mat2(cos(t),sin(t),-sin(t),cos(t))*q.xy;
        ${tall?'q.xz+=bow*q.y*.8/max(aForm.x,.1);':''} transformed=aRoot+vec3(bow.x,aForm.x,bow.y)+q; }
      else { float t=position.y; transformed=aRoot+vec3(bow.x*t*t-sa*.006*position.x,aForm.x*t,bow.y*t*t+ca*.006*position.x); }`,
    fhead:'varying vec3 vTint;\n',paint:'diffuseColor.rgb*=vTint;'});
  const o=new T.Mesh(g,mat);o.frustumCulled=false;o.receiveShadow=true;loose(o);return k.put(o);
}

// ---- weeping willows ----
/** list: [x, y, z, height]. clear(x, z): how low the hanging branches may come there. */
export function willows(k,list,{leaf:tone='#93ad4c',tip='#c3cc6c',bark='bark#6d5b49',clear=()=>.4,strands=820,seed=5}={}){
  const r=rng(seed),pos=[],nor=[],col=[],uv=[],sway=[],idx=[],A=new T.Color(tone),B=new T.Color(tip),c=new T.Color();
  for(const [x,y,z,H] of list){
    const twist=r()*TAU,lx=(r()-.5)*.09*H,lz=(r()-.5)*.09*H,fork=.3*H,base=V(x,y-.15,z),top=V(x+lx,y+fork,z+lz);
    limb(k,bark,[base,V(x+lx*.2,y+fork*.4,z+lz*.5),top,V(x+lx*1.5,y+fork*1.5,z+lz*1.4)],.047*H,.026*H,10,.03*H);
    const boughs=[];
    for(let i=0;i<8;i++){
      const a=twist+i/8*TAU+(r()-.5)*.5,R=H*(i%3?.36+.09*r():.2+.08*r()),h=H*(.8+.19*r()),at=(d,hh,t=0)=>V(top.x+Math.cos(a+t)*d,y+hh,top.z+Math.sin(a+t)*d);
      const curve=limb(k,bark,[top.clone().add(V(0,-.06*H,0)),at(R*.24,H*.5),at(R*.58,h*.93,.12),at(R*.94,h*.88,.2)],.02*H,.003*H,6);
      boughs.push([curve,a,1]);
      for(let j=0;j<2;j++){
        const t=.45+.22*j+.1*r(),s=curve.getPointAt(t),b=a+(j?1:-1)*(.65+.4*r()),l=R*(.38+.2*r());
        boughs.push([limb(k,bark,[s,s.clone().add(V(Math.cos(b)*l*.5,.05*H,Math.sin(b)*l*.5)),s.clone().add(V(Math.cos(b)*l,.03*H,Math.sin(b)*l))],.0085*H,.0025*H,5),b,.8]);
      }
    }
    for(let i=0;i<strands;i++){
      const [curve,a]=boughs[Math.floor(r()*boughs.length)],top_=i<strands*.36,p=curve.getPointAt(top_?.42+.58*r():.3+.7*Math.sqrt(r())),dir=a+(r()-.5)*(top_?5.4:2.4);
      p.x+=(r()-.5)*.5;p.z+=(r()-.5)*.5;p.y+=top_?.05+.045*H*r():.1*r();
      const reach=.3+.75*r(),ex=p.x+Math.cos(dir)*reach,ez=p.z+Math.sin(dir)*reach;
      const L=Math.min(H*(top_?.1+.2*r():.24+.52*r()**.8),p.y-Math.max(y+.12*H*r(),0)-clear(ex,ez));if(L<.5)continue;
      const face=r()*Math.PI,w=.13+.09*r(),v0=r(),phase=r()*9,b=pos.length/3,out=V(p.x-top.x,0,p.z-top.z),inner=Math.min(1,out.length()/(.4*H));
      out.normalize().multiplyScalar(.75).add(V(0,.62,0)).normalize();
      const n=6;for(let s=0;s<=n;s++){
        const t=s/n,o=reach*(1-Math.exp(-3.4*t)),yy=p.y+.32*Math.sin(Math.min(1,t*3.4)*Math.PI)*reach*(top_?.75:.5)-L*t**1.18,ww=w*(s===n?.45:1)*(s?1:.6);
        c.copy(A).lerp(B,Math.min(1,.1+.75*t*r()+.2*inner)).multiplyScalar((top_?1.06:.62+.42*inner)*(.84+.3*r())*(1-.12*t));
        for(const e of [-1,1]){pos.push(p.x+Math.cos(dir)*o+Math.cos(face)*ww*e,yy,p.z+Math.sin(dir)*o+Math.sin(face)*ww*e);nor.push(out.x,out.y,out.z);col.push(c.r,c.g,c.b);uv.push(e/2+.5,v0-t*L/1.15);sway.push(t*L,phase);}
        if(s){const q=b+2*s;idx.push(q-2,q-1,q,q,q-1,q+1);}
      }
    }
  }
  const map=art(k,'strand'),mat=living(k,{map,vertexColors:true,cut:256,through:.95,name:'willow',head:'attribute vec2 aSway;\n',
    place:'{ vec2 b=breeze(position.xz*.6+aSway.y); float h=pow(aSway.x,1.35); transformed.xz+=b*h*.085+vec2(.012,.02)*h*sin(uT*1.4+aSway.y*3.)*uBreeze; transformed.y+=dot(b,b)*h*.012; }'});
  const o=new T.Mesh(geometry({position:[pos,3],normal:[nor,3],color:[col,3],uv:[uv,2],aSway:[sway,2]},idx),mat);
  o.customDepthMaterial=shadowOf(map);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;loose(o);return k.put(o);
}

// ---- woods ----
function crown(kind,r,cards){
  const pos=[],nor=[],col=[],uv=[],idx=[];
  const card=(p,n,s,tw,shade,ax,ay)=>{
    const z=n.clone().normalize(),x=(ax||V(Math.cos(tw),Math.sin(tw)*.4,Math.sin(tw))).clone().addScaledVector(z,-z.dot(ax||V(Math.cos(tw),Math.sin(tw)*.4,Math.sin(tw)))).normalize(),y=ay||z.clone().cross(x),b=pos.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(p.x+(x.x*u+y.x*v)*s,p.y+(x.y*u+y.y*v)*s,p.z+(x.z*u+y.z*v)*s);nor.push(...n.toArray());col.push(shade,shade,shade);uv.push(u/2+.5,v/2+.5);}
    idx.push(b,b+1,b+2,b,b+2,b+3);
  };
  if(kind==='conifer'){
    const tiers=Math.round(cards/9);
    for(let i=0;i<tiers;i++){const t=i/(tiers-1),h=.1+.87*t**.92,R=.23*(1-t)**.85*(.8+.35*r())+.015,n=Math.max(4,Math.round(10*(1-.5*t)));
      for(let j=0;j<n;j++){const a=j/n*TAU+i*2.4+r()*.4,c=Math.cos(a),s=Math.sin(a),rr=R*(.8+.4*r()),b=pos.length/3,w=.42*rr+.012,drop=.3*rr,q=.5+.5*t;
        for(const [d,e] of [[0,-1],[1,-1],[1,1],[0,1]]){pos.push(c*rr*d-s*w*e*(.6+.4*d),h-drop*d-.12*rr*e*e,s*rr*d+c*w*e*(.6+.4*d));nor.push(c*.55,.8,s*.55);const k=(.4+.6*d)*(.65+.4*q);col.push(k,k,k);uv.push(d,e/2+.5);}
        idx.push(b,b+1,b+2,b,b+2,b+3);
        const m=pos.length/3;for(const [d,e] of [[0,.4],[1,.4],[1,-1],[0,-1]]){pos.push(c*rr*d,h-drop*d+w*.7*e,s*rr*d);nor.push(c*.6-s*.3,.6,s*.6+c*.3);const k=(.36+.55*d)*(.65+.4*q);col.push(k,k,k);uv.push(d,e/2+.5);}
        idx.push(m,m+1,m+2,m,m+2,m+3);}}
  }else{
    const blobs=kind==='poplar'?Array.from({length:7},(_,i)=>[(r()-.5)*.03,.2+i*.115,(r()-.5)*.03,.112*Math.sin(Math.PI*(.2+.115*i)**.8)+.022]):
      [[0,.74,0,.23],...Array.from({length:7},(_,i)=>{const a=i/7*TAU+r()*.5;return [Math.cos(a)*(.17+.08*r()),.5+.17*r(),Math.sin(a)*(.17+.08*r()),.13+.05*r()];}),[.06,.86,-.04,.12]];
    for(let i=0;i<cards;i++){const b=blobs[Math.floor(r()*blobs.length)],z=2*r()-1,a=r()*TAU,q=Math.sqrt(1-z*z),n=V(q*Math.cos(a),z,q*Math.sin(a)),d=b[3]*(.62+.42*r()),p=V(b[0]+n.x*d,b[1]+n.y*d*.82,b[2]+n.z*d);
      const N=n.clone().multiplyScalar(.6).add(V(p.x*2,(p.y-.5)*1.2,p.z*2)).add(V(0,.3,0)).normalize(),lit=Math.max(.5,Math.min(1.12,.68+.34*n.y+.45*(p.y-.45)+.3*(d/b[3]-.8)));
      card(p,n.clone().add(V(r()-.5,r()-.5,r()-.5).multiplyScalar(.9)),(kind==='poplar'?.048:.072)*(.75+.5*r()),r()*TAU,lit);
      for(let j=nor.length-12;j<nor.length;j+=3){nor[j]=N.x;nor[j+1]=N.y;nor[j+2]=N.z;}}
  }
  return geometry({position:[pos,3],normal:[nor,3],color:[col,3],uv:[uv,2]},idx);
}
/** list: [x, y, z, height]. kind: oak, poplar, conifer. tones: leaf colours to mix. */
export function woods(k,list,{kind='oak',tones=['#6f8f3d'],bark='bark#5d4b3c',cards=330,seed=3,through=.6,snow=0}={}){
  if(!list.length)return;const r=rng(seed+list.length),M=new T.Matrix4(),q=new T.Quaternion(),Y=V(0,1,0),c=new T.Color(),map=art(k,kind==='conifer'?'bough':'cluster');
  const trunk=new T.CylinderGeometry(.007,kind==='conifer'?.016:.026,kind==='conifer'?.9:.62,7,4).translate(0,kind==='conifer'?.45:.31,0);
  {const P=trunk.attributes.position;for(let i=0;i<P.count;i++){const y=P.getY(i);P.setX(i,P.getX(i)+.02*Math.sin(y*7)*(kind==='conifer'?.2:1));}}
  const t=new T.InstancedMesh(trunk,k.mat(bark),list.length);
  list.forEach(([x,y,z,h],i)=>t.setMatrixAt(i,M.compose(V(x,y-.1,z),q.setFromAxisAngle(Y,i),V(h,h,h))));t.castShadow=t.receiveShadow=true;t.frustumCulled=false;k.put(t);
  for(let v=0;v<2;v++){
    const L=list.filter((_,i)=>i%2===v);if(!L.length)continue;
    const mat=living(k,{map,vertexColors:true,cut:256,through,name:'wood',head:'varying vec3 vLie;\n',fhead:'varying vec3 vLie; uniform float uSnow;\n',uniforms:{uSnow:{value:snow}},paint:'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,1.)*(.55+.5*vLie.x),uSnow*smoothstep(.34,.8,vLie.x+.12*sin(vLie.y*31.+vLie.z*47.)));',place:`vLie=vec3(color.x,position.x,position.y); { vec3 at=instanceMatrix[3].xyz; float h=position.y*position.y; transformed.xz+=breeze(at.xz+position.y*3.)*h*.014+.0035*vec2(sin(uT*2.3+position.x*40.+at.x),cos(uT*2.7+position.z*40.+at.z))*uBreeze; }`});
    const o=new T.InstancedMesh(crown(kind,r,cards),mat,L.length);
    L.forEach(([x,y,z,h],i)=>{o.setMatrixAt(i,M.compose(V(x,y-.05,z),q.setFromAxisAngle(Y,r()*TAU),V(h*(.88+.3*r()),h,h*(.88+.3*r()))));o.setColorAt(i,c.set(tones[Math.floor(r()*tones.length)]).multiplyScalar(.84+.32*r()));});
    o.customDepthMaterial=shadowOf(map);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;k.put(o);
  }
}

// ---- water ----
/** Water at level y over `land`: clear at the edge, deep in the middle, foam where it touches, the sky and the sun on top.
    flow: [x, z] meters per second; swell: wave height for the shore; bank: colour reflected from what stands around it. */
export function water(k,geo,{land,y=0,deep='#174b4c',shallow='#6d9a7c',bank='#50683a',flow=[.35,0],scale=1,amp=1,foam=1,swell=0,banks=.7,fog=0,clear=1,shore=1,ice=0,swash=1.6,glint=1}={}){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{...k.air,uT:k.u.uT,uLevel:{value:y},uDeep:C(deep),uShallow:C(shallow),uBank:C(bank),uFlow:{value:new T.Vector2(...flow)},uSc:{value:scale},uAmp:{value:amp},uFoam:{value:foam},uSwell:{value:swell},uBanks:{value:banks},uFog:{value:fog},uClear:{value:clear},uShore:{value:shore},uIce:{value:ice},uSwash:{value:swash},uGlint:{value:glint}},
    vertexShader:`varying vec3 vW; uniform float uSwell,uT; void main(){ vec4 w=modelMatrix*vec4(position,1.);
      w.y+=uSwell*(sin(w.z*.42-uT*.85+w.x*.06)+.5*sin(w.x*.31+w.z*.2-uT*.6)); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader:`varying vec3 vW; uniform float uT,uLevel,uSc,uAmp,uFoam,uBanks,uFog,uClear,uShore,uIce,uSwash,uGlint; uniform vec2 uFlow; uniform vec3 uDeep,uShallow,uBank;
    ${NOISE} ${AIR} ${land}
    float ripple(vec2 p){ vec2 q=p*uSc-uFlow*uT*uSc; return .55*vn(q*vec2(1.6,2.6)+uT*.25)+.3*vn(q*4.7-uT*.35)+.15*vn(q*10.3+vec2(uT*.7,-uT*.5)); }
    void main(){
      vec2 p=vW.xz; float depth=vW.y-land(p); if(depth<-.03)discard;
      vec3 v=cameraPosition-vW; float far=length(v); v/=far;
      float e=.05/uSc,h=ripple(p),k=uAmp*.55/(1.+far*.045); vec3 n=normalize(vec3((h-ripple(p+vec2(e,0.)))*k,e*2.4,(h-ripple(p+vec2(0.,e)))*k));
      float F=.025+.975*pow(1.-clamp(dot(n,v),0.,1.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y)+.015; r=normalize(r);
      float day=daylight(),du=dusk(),lit=.09+.71*day+.3*du; vec3 s=sunward(),sky=air(r);
      float trees=smoothstep(.5,.06,r.y+.3*(vn(vec2(atan(r.x,r.z)*14.,r.y*5.))-.5)); sky=mix(sky,uBank*lit*(.7+.5*vn(r.xz*22.)),trees*uBanks);
      float clearness=exp(-max(depth,0.)*2.5/uClear); vec3 body=mix(uDeep,uShallow,clearness)*lit;
      vec3 c=mix(body,sky,F); float a=max(mix(.94,.22,clearness),F);
      vec3 sun=(vec3(1.,.9,.72)*day+uGlow*du*1.2); float g=max(dot(r,s),0.); c+=sun*uGlint*(pow(g,420.)*9.+pow(g,60.)*.28);
      vec2 q=p*uSc-uFlow*uT*uSc*1.15; float bubbles=vn(q*vec2(5.,8.))*.6+vn(q*17.)*.4,wash=.5+.5*sin(depth/uShore*34.+uT*uSwash+vn(p*(1.4/max(1.,uShore)))*5.);
      float f=.7*smoothstep(.12*uShore,.0,depth)*smoothstep(.42,.8,bubbles+.3*wash)+smoothstep(.71,.86,vn(q*vec2(1.1,5.))*.62+bubbles*.4)*.35; f=clamp(f*uFoam,0.,1.);
      if(uIce>0.){ // black ice: hairline cracks, trapped bubbles, wind-blown snow, and the lights above
        vec2 w=p*.32+.22*vec2(vn(p*.8),vn(p*.8+9.)),i=floor(w),j=fract(w); float a1=9.,a2=9.;
        for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),z=o+vec2(h21(i+o),h21(i+o+5.))-j; float l=dot(z,z); if(l<a1){a2=a1;a1=l;}else if(l<a2)a2=l; }
        float crack=smoothstep(.028,.0,sqrt(a2)-sqrt(a1))+.35*smoothstep(.02,0.,abs(vn(p*1.3)-.5)); vec2 b=p*6.; float bub=step(.86,h21(floor(b)))*smoothstep(.3,.1,length(fract(b)-.5));
        vec3 glow=vec3(0.); for(int q1=0;q1<6;q1++){ float g1=float(q1)/6.; vec2 u=r.xz/max(r.y,.08)*(.55+g1*.7); float m=fbm(u*.55+vec2(uT*.022,uT*.009)); glow+=smoothstep(.09,0.,abs(m-.5))*mix(vec3(.06,1.,.5),vec3(.6,.14,.95),g1)*exp(-g1*2.2)*.36; }
        c+=glow*(1.-smoothstep(.2,.5,uDay))*uIce*(.12+.88*F); c+=(crack*.5+bub*.3)*vec3(.55,.75,.85)*(lit+.06);
        f=max(f*.0,smoothstep(.56,.74,fbm(p*vec2(.16,.4)+2.))*(.7+.3*vn(p*7.))); c=mix(c,vec3(.72,.82,.95)*(lit+.07),f*.85); a=max(.93,a); f=0.;
      }
      c=mix(c,vec3(.93,.96,.92)*(lit+.04),f*.8); a=max(a,f*.85); a*=smoothstep(-.03,.03,depth);
      if(uFog>0.){ float o=1.-exp(-uFog*uFog*far*far); c=mix(c,air(normalize(vec3(-v.x,.03,-v.z))),o); a=mix(a,1.,o); }
      gl_FragColor=vec4(c,a);
    }`});
  const o=new T.Mesh(geo,m);o.position.y=y;o.renderOrder=1;o.userData.water=true;return k.put(o);
}

// ---- rocks ----
/** list: [x, y, z, size, squash]. moss: how much green grows on top; wet: below this height the stone is dark. */
export function boulders(k,list,{tone='#8d8a80',dark='#5b5850',moss='#74803c',cover=.6,wet=-9,seed=1,sharp=.16,snow=0}={}){
  const mat=living(k,{through:0,side:T.FrontSide,name:'rock',uniforms:{uTone:C(tone),uDarkRock:C(dark),uMoss:C(moss),uCover:{value:cover},uWet:{value:wet},uSnow:{value:snow}},
    head:'varying vec3 vW,vUp;\n',place:'vW=transformed; vUp=objectNormal;',
    fhead:`varying vec3 vW,vUp; uniform vec3 uTone,uDarkRock,uMoss; uniform float uCover,uWet,uSnow; ${NOISE}\n`,
    paint:`{ vec3 n=normalize(vUp),b=pow(abs(n),vec3(3.)); b/=b.x+b.y+b.z; float s=fbm(vW.zy*2.3)*b.x+fbm(vW.xz*2.3)*b.y+fbm(vW.xy*2.3)*b.z;
      float g=vn(vW.zy*19.)*b.x+vn(vW.xz*19.)*b.y+vn(vW.xy*19.)*b.z;
      vec3 c=mix(uDarkRock,uTone,smoothstep(.28,.66,s))*(.8+.36*g); float top=smoothstep(.35,.85,n.y+.5*(s-.5));
      c=mix(c,uMoss*(.62+.7*g),top*uCover*smoothstep(.36,.6,fbm(vW.xz*1.3+7.))); c=mix(c,vec3(.93,.95,1.),top*uSnow);
      c*=mix(.42,1.,smoothstep(uWet-.03,uWet+.1,vW.y)); diffuseColor.rgb=c; }`});
  const r=rng(seed);
  for(const [x,y,z,s,squash=.7] of list){
    const g=new T.IcosahedronGeometry(1,s>.7?5:3),P=g.attributes.position,v=V(),o=[r()*9,r()*9,r()*9];
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);
      const n=Math.sin(v.x*1.7+o[0])*Math.sin(v.y*2.1+o[1])*Math.sin(v.z*1.9+o[2])+.5*Math.sin(v.x*3.9+o[1])*Math.sin(v.z*4.3+o[0])+.22*Math.sin(v.y*8.3+o[2])*Math.sin(v.x*7.7);
      v.multiplyScalar(1+sharp*n*1.5);P.setXYZ(i,v.x,v.y,v.z);}
    smooth(g);k.add(mat,g,k.mtx(x,y,z,{ry:r()*TAU,rx:(r()-.5)*.3,s:[s*(.85+.4*r()),s*squash,s*(.8+.3*r())]}));
  }
}
// An icosphere has no shared corners; average the normals of corners that coincide.
function smooth(g){
  g.computeVertexNormals();const P=g.attributes.position,N=g.attributes.normal,m=new Map(),key=i=>[P.getX(i),P.getY(i),P.getZ(i)].map(q=>Math.round(q*1e4)).join();
  for(let i=0;i<P.count;i++){const q=key(i),v=m.get(q)||V();v.x+=N.getX(i);v.y+=N.getY(i);v.z+=N.getZ(i);m.set(q,v);}
  for(const v of m.values())v.normalize();for(let i=0;i<P.count;i++){const v=m.get(key(i));N.setXYZ(i,v.x,v.y,v.z);}
}

// ---- small lives and lights ----
/** Specks in the air. by: 'day' (pollen, spray), 'night' (fireflies, which blink) or 'both' (snow). fall: meters per second. */
export function specks(k,n,[x0,x1,y0,y1,z0,z1],{color='#fff2c0',size=.02,by='day',gain=1,drift=.3,fall=0}={}){
  const r=rng(n+3),p=new Float32Array(n*3),s=new Float32Array(n);
  for(let i=0;i<n;i++){p.set([x0+(x1-x0)*r(),y0+(y1-y0)*r(),z0+(z1-z0)*r()],i*3);s[i]=r();}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('aS',new T.BufferAttribute(s,1));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uT:k.u.uT,uDay:k.u.uDay,uPx:k.u.uPx,uCol:{value:new T.Color(color).multiplyScalar(gain)},uSize:{value:size},uDrift:{value:calm?0:drift},uFall:{value:calm?0:fall},uY:{value:new T.Vector2(y0,y1)}},
    vertexShader:`attribute float aS; uniform float uT,uDay,uSize,uDrift,uPx,uFall; uniform vec2 uY; varying float vA; void main(){ vec3 p=position; float a=aS*6.283;
      p+=uDrift*vec3(sin(uT*.31+a*3.)+.6*sin(uT*.17+a),.6*sin(uT*.43+a*5.),cos(uT*.27+a*7.)); if(uFall!=0.)p.y=uY.x+mod(p.y-uY.x-uFall*uT*(.6+.8*aS),uY.y-uY.x);
      vA=${by==='night'?'(1.-smoothstep(.34,.58,uDay))*pow(.5+.5*sin(uT*(.7+aS)+a*11.),5.)':by==='day'?'smoothstep(.36,.6,uDay)*(.4+.6*aS)':'(.4+.6*aS)*(.2+.8*uDay)'};
      vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; vA*=smoothstep(.4,1.6,-v.z); gl_PointSize=clamp(uSize*(.6+.8*aS)*uPx*projectionMatrix[1][1]/max(-v.z,.2),1.,40.); }`,
    fragmentShader:'varying float vA; uniform vec3 uCol; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uCol*vA*exp(-r*r*4.5),1.); }'});
  const o=new T.Points(g,m);o.frustumCulled=false;o.renderOrder=4;return k.put(o);
}
/** Butterflies: [x, y, z, colour], each wandering round its own patch. */
export function butterflies(k,list){
  const pos=[],idx=[0,1,2,0,2,3,4,6,5,4,7,6];for(const s of [-1,1])pos.push(0,0,-.35, s*1,0,-.85, s*.85,0,.1, 0,0,.3);
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));g.setIndex(idx);
  const at=[],tint=[],c=new T.Color();list.forEach(([x,y,z,color],i)=>{at.push(x,y,z,i*1.7);c.set(color);tint.push(c.r,c.g,c.b);});
  g.setAttribute('aAt',new T.InstancedBufferAttribute(new Float32Array(at),4));g.setAttribute('aTint',new T.InstancedBufferAttribute(new Float32Array(tint),3));g.instanceCount=list.length;
  const mat=living(k,{name:'butterfly',through:.8,head:'attribute vec4 aAt; attribute vec3 aTint; varying vec3 vTint;\n',
    place:`{ float t=uT*uBreeze*.42+aAt.w,flap=.25+.95*abs(sin(uT*uBreeze*8.5+aAt.w*5.)); vec3 q=position*.035; q=vec3(q.x*cos(flap),abs(q.x)*sin(flap),q.z);
      vec2 d=normalize(vec2(1.3*cos(t*1.3),-1.7*sin(t*1.7))+.001); q.xz=mat2(d.y,-d.x,d.x,d.y)*q.xz;
      transformed=aAt.xyz+q+vec3(1.1*sin(t*1.3),.22*sin(t*3.1)+.05*sin(uT*7.*uBreeze+aAt.w),cos(t*1.7)); vTint=aTint*(.55+.6*length(position.xz)); }`,
    fhead:'varying vec3 vTint;\n',paint:'diffuseColor.rgb*=vTint;'});
  const o=new T.Mesh(g,mat);o.frustumCulled=false;loose(o);return k.put(o);
}
/** A surface that glows as the light goes: lantern paper, embers, bulbs. */
export function ember(k,color,{day=.5,night=3,flicker=0}={}){
  const m=new T.ShaderMaterial({uniforms:{uDay:k.u.uDay,uT:k.u.uT,uCol:C(color)},side:T.DoubleSide,
    vertexShader:'varying vec3 vN,vV; varying float vY; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); vY=position.y; gl_Position=projectionMatrix*v; }',
    fragmentShader:`uniform float uDay,uT; uniform vec3 uCol; varying vec3 vN,vV; varying float vY; void main(){ float f=abs(dot(normalize(vN),vV)); float n=1.-smoothstep(.36,.66,uDay);
      gl_FragColor=vec4(uCol*mix(${day.toFixed(2)},${night.toFixed(2)},n)*(.62+.5*f)*(1.+${flicker.toFixed(2)}*sin(uT*9.+vY*7.)*sin(uT*5.3)),1.); }`});
  return m;
}
// ---- more plants ----
Object.assign(ART,{
  frond:[128,256,(c,r,ink)=>{ // a fern leaf, stem at the bottom
    ink('#8a8a50');c.lineWidth=3;c.beginPath();c.moveTo(64,256);c.lineTo(64,6);c.stroke();
    for(let i=0;i<34;i++){const y=250-i*7.2,l=58*Math.sin(Math.PI*Math.min(1,.16+i/38))**.8;for(const s of [-1,1]){ink(shade(r,.6,1));leaf(c,64,y,l,4.6,s>0?-.42:Math.PI+.42);}}
  }],
  cane:[256,256,(c,r,ink)=>{ // bamboo leaves: long, hanging, in fans
    for(let i=0;i<17;i++){const x=34+188*r(),y=14+140*r();for(let j=0;j<4;j++){ink(shade(r,.55,1));leaf(c,x,y,52+40*r(),4.6+1.6*r(),Math.PI/2+(j-1.5)*.5+(r()-.5)*.3);}}
  }]
});
/** Ferns: [x, y, z, size]. */
export function ferns(k,list,{tone='#5d8f3c',seed=8,through=.8}={}){
  const r=rng(seed),pos=[],nor=[],col=[],uv=[],sway=[],idx=[],c=new T.Color();
  for(const [x,y,z,s] of list){const n=9+Math.floor(r()*4),phase=r()*9;for(let i=0;i<n;i++){
    const a=i/n*TAU+r()*.5,l=s*(.75+.45*r()),w=l*.2,rise=.75+.5*r(),b=pos.length/3,ca=Math.cos(a),sa=Math.sin(a);
    c.set(tone).multiplyScalar(.7+.55*r());
    for(let j=0;j<=5;j++){const t=j/5,d=l*Math.sin(t*1.45)*.86,h=l*rise*(Math.sin(t*2.35)*.62)-l*.1*t*t;for(const e of [-1,1]){
      pos.push(x+ca*d-sa*w*e,y+h,z+sa*d+ca*w*e);nor.push(ca*.3,1,sa*.3);const q=.45+.6*t;col.push(c.r*q,c.g*q,c.b*q);uv.push(e/2+.5,t);sway.push(t*l,phase);}
      if(j){const q=b+2*j;idx.push(q-2,q-1,q,q,q-1,q+1);}}
  }}
  const map=art(k,'frond'),o=new T.Mesh(geometry({position:[pos,3],normal:[nor,3],color:[col,3],uv:[uv,2],aSway:[sway,2]},idx),
    living(k,{map,vertexColors:true,cut:128,through,name:'fern',head:'attribute vec2 aSway;\n',place:'transformed.y+=.06*aSway.x*sin(uT*1.3+aSway.y+aSway.x*3.)*uBreeze; transformed.xz+=breeze(position.xz+aSway.y)*aSway.x*.06;'}));
  o.customDepthMaterial=shadowOf(map);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;loose(o);return k.put(o);
}
/** Bamboo: [x, y, z, height]. Jointed canes that lean and hang their leaves near the top. */
export function canes(k,list,{tone='#7f9a45',leaf:lt='#7fa83f',seed=4}={}){
  const r=rng(seed),pos=[],nor=[],col=[],sway=[],idx=[],P2=[],N2=[],C2=[],U2=[],S2=[],I2=[],c=new T.Color(),d=new T.Color();
  for(const [x,y,z,h] of list){
    const a=r()*TAU,lean=h*(.05+.13*r()),R=.026+.0032*h,joints=Math.round(h/.36),phase=r()*9,at=t=>[x+Math.cos(a)*lean*t*t*t,y+h*t*(1-.06*t*t),z+Math.sin(a)*lean*t*t*t];
    c.set(tone).multiplyScalar(.7+.55*r());if(r()<.16)c.lerp(d.set('#b9a552'),.6);
    let b=null;for(let j=0;j<=joints;j++)for(const [dt,rr,q] of [[-.02,.96,.8],[0,1.13,1.25],[.02,.97,.74]]){
      const t=Math.min(1,Math.max(0,(j+dt*4)/joints)),[px,py,pz]=at(t),rad=R*(1-.62*t)*rr,n=pos.length/3;
      for(let i=0;i<=6;i++){const u=i/6*TAU;pos.push(px+Math.cos(u)*rad,py,pz+Math.sin(u)*rad);nor.push(Math.cos(u),.05,Math.sin(u));col.push(c.r*q,c.g*q,c.b*q);sway.push(t*t*h,phase);if(b!==null&&i){idx.push(b+i-1,n+i-1,b+i,b+i,n+i-1,n+i);}}
      b=n;}
    const fans=Math.round(9+h*3.6);for(let i=0;i<fans;i++){const t=.42+.58*r()**.75,[px,py,pz]=at(t),b2=r()*TAU,out=.15+.95*r()*(1.2-t),s=.21+.19*r(),cx=px+Math.cos(b2)*out,cz=pz+Math.sin(b2)*out,cy=py+.12-.18*r(),f=b2+(r()-.5)*1.4,n=P2.length/3,q=(.62+.5*r())*(.7+.4*t);
      d.set(lt).multiplyScalar(q);for(const [e,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P2.push(cx+Math.cos(f)*s*e,cy+s*v*.95,cz+Math.sin(f)*s*e);N2.push(Math.cos(b2)*.45,.8,Math.sin(b2)*.45);C2.push(d.r,d.g,d.b);U2.push(e/2+.5,v/2+.5);S2.push(t*t*h,phase);}I2.push(n,n+1,n+2,n,n+2,n+3);}
  }
  const place='{ vec2 b=breeze(vec2(aSway.y*4.)); transformed.xz+=b*aSway.x*.034+.006*aSway.x*vec2(sin(uT*.9+aSway.y),cos(uT*.7+aSway.y)); }',head='attribute vec2 aSway;\n',map=art(k,'cane');
  const stems=new T.Mesh(geometry({position:[pos,3],normal:[nor,3],color:[col,3],aSway:[sway,2]},idx),living(k,{vertexColors:true,side:T.FrontSide,through:.12,name:'cane',head,place}));
  const tops=new T.Mesh(geometry({position:[P2,3],normal:[N2,3],color:[C2,3],uv:[U2,2],aSway:[S2,2]},I2),living(k,{map,vertexColors:true,cut:256,fill:.12,through:.9,name:'canetop',head,place}));
  tops.customDepthMaterial=shadowOf(map);for(const o of [stems,tops]){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;loose(o);k.put(o);}
}
/** Palms: [x, y, z, height, lean direction]. A ringed trunk that leans, and long fronds that arch over and hang. */
export function palms(k,list,{tone='#5f8f35',bark='bark#8a7860',seed=9,through=.85,fronds=17}={}){
  const r=rng(seed),pos=[],nor=[],col=[],uv=[],sway=[],idx=[],c=new T.Color();
  for(const [x,y,z,h,dir=r()*TAU] of list){
    const lean=h*(.1+.12*r()),tx=x+Math.cos(dir)*lean,tz=z+Math.sin(dir)*lean,top=y+h,phase=r()*9;
    if(h>1.2)limb(k,bark,[[x,y-.2,z],[x+Math.cos(dir)*lean*.18,y+h*.35,z+Math.sin(dir)*lean*.18],[x+Math.cos(dir)*lean*.55,y+h*.72,z+Math.sin(dir)*lean*.55],[tx,top,tz]],.075+.011*h,.06+.006*h,9,.1);
    for(let i=0;i<fronds;i++){
      const a=i*2.4+r()*.4,age=i/(fronds-1),l=(1.55+.17*h)*(.8+.35*r()),lift=1.15-1.35*age,w=l*.17,b=pos.length/3,ca=Math.cos(a),sa=Math.sin(a),n=9;
      c.set(tone).multiplyScalar((.72+.5*r())*(1-.18*age));if(age>.9&&r()<.5)c.lerp(new T.Color('#a08a4a'),.6);
      for(let j=0;j<=n;j++){const t=j/n,d=l*(Math.sin(t*1.35)/1.35)*(1-.12*lift),hh=l*(lift*t*.72-t*t*(.46+.42*age)),q=.5+.55*t;
        for(const e of [-1,0,1]){const ww=w*Math.min(1,.25+t*5)*(1-.35*t*t);
          pos.push(tx+ca*d-sa*ww*e,top+hh-(e?ww*(.42+.5*age):0),tz+sa*d+ca*ww*e);nor.push(ca*.35-sa*e*.45,.85,sa*.35+ca*e*.45);col.push(c.r*q,c.g*q,c.b*q);uv.push(e/2+.5,t);sway.push(t*t*l,phase+i);}
        if(j){const q2=b+3*j;for(const s of [0,1])idx.push(q2+s-3,q2+s-2,q2+s,q2+s,q2+s-2,q2+s+1);}}
    }
  }
  const map=art(k,'frond'),o=new T.Mesh(geometry({position:[pos,3],normal:[nor,3],color:[col,3],uv:[uv,2],aSway:[sway,2]},idx),
    living(k,{map,vertexColors:true,cut:128,through,name:'palm',head:'attribute vec2 aSway;\n',place:'transformed.y+=.05*aSway.x*sin(uT*1.1+aSway.y)*uBreeze; transformed.xz+=breeze(position.xz*.5+aSway.y)*aSway.x*.07;'}));
  o.customDepthMaterial=shadowOf(map);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;loose(o);return k.put(o);
}
/** Things that fly in circles: [x, y, z, radius, span, colour]. */
export function birds(k,list){
  const pos=[],idx=[];for(const s of [-1,1]){const b=pos.length/3;pos.push(0,0,.16, 0,0,-.12, s*.5,.0,.1, s*.46,0,-.07, s*1,0,-.08);idx.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4);}
  {const b=pos.length/3;pos.push(0,.02,.42, .055,0,.05, -.055,0,.05, 0,0,-.45, .09,0,-.5, -.09,0,-.5);idx.push(b,b+1,b+2,b+1,b+3,b+2,b+3,b+4,b+5);}
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));g.setIndex(idx);
  const at=[],way=[],tint=[],c=new T.Color();list.forEach(([x,y,z,rad,span,color],i)=>{at.push(x,y,z,i*2.3);way.push(rad,span/2);c.set(color);tint.push(c.r,c.g,c.b);});
  g.setAttribute('aAt',new T.InstancedBufferAttribute(new Float32Array(at),4));g.setAttribute('aWay',new T.InstancedBufferAttribute(new Float32Array(way),2));g.setAttribute('aTint',new T.InstancedBufferAttribute(new Float32Array(tint),3));g.instanceCount=list.length;
  const o=new T.Mesh(g,living(k,{name:'bird',through:.5,head:'attribute vec4 aAt; attribute vec2 aWay; attribute vec3 aTint; varying vec3 vTint;\n',
    place:`{ float t=uT*uBreeze*(2.6/aWay.x)+aAt.w,rest=smoothstep(-.2,.5,sin(uT*.37*uBreeze+aAt.w*3.)),flap=.16+rest*.55*sin(uT*uBreeze*7.+aAt.w*5.); vec3 q=position*aWay.y; q.y+=abs(position.x)*aWay.y*flap*(1.-.35*abs(position.x));
      float bank=.42; q.xy=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*q.xy; vec2 d=vec2(-sin(t),cos(t)); q.xz=mat2(d.y,-d.x,d.x,d.y)*q.xz;
      transformed=aAt.xyz+q+vec3(cos(t)*aWay.x,.5*sin(t*1.7),sin(t)*aWay.x); vTint=aTint*(abs(position.x)>.8?.35:1.); }`,
    fhead:'varying vec3 vTint;\n',paint:'diffuseColor.rgb*=vTint;'}));
  o.frustumCulled=false;loose(o);return k.put(o);
}

// ---- things people bring ----
/** A woven rug. colours: [field, border, light, accent, deep]. motif: star, wave, step, snow or drop. */
export function rug(k,{w=5.9,d=3.45,y=.2475,z=-2.48,x=0,colours,motif='star',fringe=true}){
  const [field,border,light,accent,deep]=colours;
  const map=picture(1024,640,(c,W,H)=>{
    const q=rng(9),bars=(y0,n,a,b,s)=>{for(let i=-1;i<=W/s;i++){c.fillStyle=i%2?a:b;c.beginPath();c.moveTo(i*s,y0+n/2);c.lineTo(i*s+s/2,y0);c.lineTo(i*s+s,y0+n/2);c.lineTo(i*s+s/2,y0+n);c.fill();}};
    c.fillStyle=field;c.fillRect(0,0,W,H);
    for(const [y0,n,color] of [[0,34,border],[34,8,light],[92,8,light],[H-34,34,border],[H-42,8,light],[H-100,8,light],[196,5,accent],[H-201,5,accent]]){c.fillStyle=color;c.fillRect(0,y0,W,n);}
    bars(48,38,light,border,40);bars(H-86,38,light,border,40);
    const poly=(x0,y0,R,n,dip,color,turn=0)=>{c.fillStyle=color;c.beginPath();for(let j=0;j<=2*n;j++){const a=turn+j/(2*n)*TAU,m=R*(j%2?dip:1);c.lineTo(x0+m*Math.cos(a),y0+m*.92*Math.sin(a));}c.fill();};
    if(motif==='wave'){for(let j=0;j<7;j++){c.strokeStyle=[light,accent,border,deep][j%4];c.lineWidth=j%2?6:13;c.beginPath();for(let i=0;i<=W;i+=6)c.lineTo(i,222+j*33+15*Math.sin(i/W*TAU*4+j*.9));c.stroke();}}
    else for(let i=0;i<5;i++){const x0=(i+.5)*W/5,y0=H/2;
      if(motif==='star')for(const [R,color] of [[98,light],[86,deep],[62,accent],[42,border],[18,light]])poly(x0,y0,R,8,.74,color);
      if(motif==='step')for(const [R,color] of [[100,light],[88,deep],[64,accent],[40,border],[18,light]]){c.fillStyle=color;for(let s=0;s<4;s++){const a=R*(1-s/4),b=R*(s+1)/4;c.fillRect(x0-a,y0-b,2*a,2*b);}}
      if(motif==='snow'){for(let a=0;a<6;a++){c.save();c.translate(x0,y0);c.rotate(a*TAU/6);c.fillStyle=light;c.fillRect(-4,0,8,92);for(const t of [34,58,78]){c.save();c.translate(0,t);for(const s of [-1,1]){c.save();c.rotate(s*.95);c.fillRect(-3,0,6,28);c.restore();}c.restore();}c.restore();}poly(x0,y0,18,6,.8,accent);}
      if(motif==='drop')for(const [R,color] of [[92,deep],[74,accent],[56,field],[38,light],[20,border]]){c.fillStyle=color;c.beginPath();c.ellipse(x0,y0,R,R*.9,0,0,7);c.fill();}
    }
    for(let y0=0;y0<H;y0+=2){c.globalAlpha=.05+.1*q();c.fillStyle=q()<.5?'#1a100c':'#fff4dc';c.fillRect(0,y0,W,1);}
    for(let i=0;i<9000;i++){c.globalAlpha=.1*q();c.fillStyle=q()<.6?'#1a100c':'#fff';c.fillRect(q()*W,q()*H,3,1);}
  });
  (k.trash||=[]).push(map);
  const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map,roughness:.95}));o.position.set(x,y,z);o.receiveShadow=true;k.put(o);
  if(fringe){const r=rng(5),n=Math.round(d/.054);for(let i=0;i<n;i++)for(const s of [-1,1])k.box('plain#e4d9bd',.075+.03*r(),.004,.011,x+s*(w/2+.04),y-.0045,z-d/2+.03+i*.0537,{ry:(r()-.5)*.4});}
}
/** Boards laid side by side, w wide and d deep behind the front edge, their top at y. */
export function boards(k,{w,d,y,tones,edge,seed=6,gap=.0087,ragged=0}){
  const r=rng(seed),n=Math.round(d/.1467),s=d/n;
  k.stage(w,d,y,{mat:'plain#241a12',skirt:'plain#1a130d',lip:false});k.spot('center',0,y,-d/2,0,null);
  for(let i=0;i<n;i++)k.box(tones[Math.floor(r()*tones.length)],w+.06+ragged*r(),.026,s-gap,ragged*(r()-.5)*.5,y-.024,-s*(i+.5));
  if(edge){for(const z of [.012,-d-.012])k.box(edge,w+.12,y*.7,.045,0,y*.2,z);for(const x of [-1,1])k.box(edge,.045,y*.7,d+.02,x*(w/2+.045),y*.2,-d/2);}
}
/** A string of small lights from a to b. */
export function garland(k,a,b,sag,n,bulb,r=.032){
  const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t];
  k.tube('plain#2b241d',Array.from({length:9},(_,i)=>at(i/8)),.006,28,4);
  for(let i=1;i<n;i++){const [x,y,z]=at(i/n);k.sph(bulb,r,x,y-.05,z,{seg:8});}
}
/** Pebbles for a `soil` body: `pebble` is their colour at p, `near` 0 in the middle of a stone. */
export const PEBBLES=(size,a,b)=>`
      vec2 q=p*${size.toFixed(1)},i=floor(q),f=fract(q); float near=9.,id=0.;
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),s=o+.2+.6*vec2(h21(i+o),h21(i+o+7.))-f; float l=dot(s,s); if(l<near){ near=l; id=h21(i+o+3.); } }
      vec3 pebble=mix(vec3(${a}),vec3(${b}),id)*(1.05-1.25*near)*(.8+.3*vn(p*41.));`;
export {living,limb,NOISE,AIR,C};
