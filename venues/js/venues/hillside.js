// What lies outside Glass Garden: a terrace, a planted bed under the glass and a pond on a ledge in the jungle. Past the
// pond the ledge breaks off, and jungle cliffs stand on the far side of the valley (gorge.js) with the late sun between them. Everything stands at its real distance, so the view shifts as the visitor moves, and one can walk out into it.
import * as T from 'three';
import {heavens,ground,grass,flowers,willows,woods,water,boulders,specks,butterflies,birds,ember,ferns,canes,palms,garland} from '../wild.js';
import {gorge} from './gorge.js';
import {rng} from '../tex.js';

const HOUSE=4.79, POND=[-1.6,-13.4], LEVEL=-.74, TERRACE=[-8.6,-4.99,-4.7,1];
export const DOOR=[-2.42,-1.14];
const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const away=(x,z)=>Math.hypot(Math.max(0,Math.abs(x)-HOUSE),Math.max(0,Math.abs(z)-HOUSE));
const shore=(x,z)=>Math.hypot((x-POND[0])/7.2,(z-POND[1])/3.9)+.1*Math.sin(x*.9+1)+.07*Math.sin(z*1.7+x*.4);
// Meters past the break of the ledge: negative on the lawn.
const brink=(x,z)=>-z-(20.6+2.3*Math.sin(.13*x+.5)+1.2*Math.sin(.31*x+2));
export function height(x,z){
  const o=away(x,z),e=brink(x,z),hill=step(12,58,o)*(17+4*Math.sin(.085*x+.06*z+1)+3*Math.cos(.11*z-.05*x)+1.6*Math.sin(.19*x+.4))*(1-step(-13,1,e));
  return -.2-.42*step(1.5,8,o)+hill-1.2*(1-step(.5,1.16,shore(x,z)))-23*step(-.4,8,e)-15*step(7,58,e);
}
// The same shape for the graphics card.
const land=`
float away(vec2 p){ return length(max(abs(p)-${HOUSE},0.)); }
float shore(vec2 p){ return length((p-vec2(${POND.map(v=>v.toFixed(1))}))/vec2(7.2,3.9))+.1*sin(p.x*.9+1.)+.07*sin(p.y*1.7+p.x*.4); }
float brink(vec2 p){ return -p.y-(20.6+2.3*sin(.13*p.x+.5)+1.2*sin(.31*p.x+2.)); }
float land(vec2 p){ float o=away(p),e=brink(p),hill=smoothstep(12.,58.,o)*(17.+4.*sin(.085*p.x+.06*p.y+1.)+3.*cos(.11*p.y-.05*p.x)+1.6*sin(.19*p.x+.4))*(1.-smoothstep(-13.,1.,e));
  return -.2-.42*smoothstep(1.5,8.,o)+hill-1.2*(1.-smoothstep(.5,1.16,shore(p)))-23.*smoothstep(-.4,8.,e)-15.*smoothstep(7.,58.,e); }
float path(vec2 p){ float z=-p.y; return abs(p.x-(-6.4+4.1*smoothstep(4.,9.6,z)))+9.*step(z,3.8)+9.*step(10.2,z); }`;
const lawn=`
  float a=fbm(p*.12+4.),b=fbm(p*.5+2.);
  vec3 c=mix(vec3(.10,.215,.035),vec3(.235,.315,.06),smoothstep(.3,.66,a));
  c=mix(c,vec3(.045,.105,.022),smoothstep(9.,20.,away(p))*.85);
  return mix(c,vec3(.085,.215,.05),.55*smoothstep(1.7,1.1,shore(p)));`;
const turf=`
  float o=away(p),s=shore(p),h=.11+.11*fbm(p*.6+5.)+.34*smoothstep(8.,18.,o)*(.5+fbm(p*.3))+.32*smoothstep(1.4,1.12,s)*smoothstep(-11.6,-14.,p.y);
  h*=smoothstep(1.7,2.5,o+.5*fbm(p*1.4)); h*=smoothstep(.98,1.1,s)*smoothstep(.34,.62,path(p))*smoothstep(1.2,-.6,brink(p));
  vec2 q=abs(p-vec2(-6.8,-1.85))-vec2(1.9,2.95); return h*smoothstep(0.,.3,max(q.x,q.y));`;

/** Outdoor surfaces get daylight at outdoor strength, while the room keeps its own exposure. */
function daylight(m,day,gain){
  const old=m.onBeforeCompile,key=m.customProgramCacheKey,base=key.call(m);
  m.customProgramCacheKey=()=>base+'|outside'+gain;
  m.onBeforeCompile=function(s,r){
    old.call(this,s,r);s.uniforms.outDay=day;
    s.fragmentShader='uniform float outDay;\n'+s.fragmentShader.replace(/vec3 outgoingLight = ([^;]+);/,
      `vec3 outgoingLight = ($1)*mix(vec3(.16,.23,.42),vec3(1.5,1.78,1.5)*${gain.toFixed(2)},smoothstep(.12,.82,outDay));`);
  };
}

export function hillside(k){
  const {fog:_,outdoor,sun}=k,had=new Set(k.group.children),known=new Set(k.geos.keys()),r=rng(4711);
  k.fog=['#121b2a',.0021];k.fogDay='#bccdbf';k.limit=52;
  heavens(k,{sun:[-.66,0,-1.95],zenith:'#4a8fc4',horizon:'#e9dfbd',glow:'#ffb35c',dark:'#111b33',cloud:.62,
    ridges:[[.1,'#34583f'],[.15,'#4c7468'],[.2,'#6b9093'],[.25,'#8caab2']]});
  // The room decides what counts as indoors: its lights, its camera and its labels.
  k.outdoor=outdoor;k.sun=sun;

  ground(k,{land,f:height,n:190,walk:0,soil:`
    vec2 p=w.xz; ${lawn.replace(/return ([^;]+);/,'c=$1;')}
    float g=vn(p*21.),o=away(p); c*=.5+.42*g;
    c=mix(c,vec3(.105,.066,.036)*(.65+.7*g),1.-smoothstep(1.7,2.4,o+.5*fbm(p*1.4)));
    c=mix(c,vec3(.33,.29,.21)*(.7+.5*vn(p*46.)),smoothstep(.55,.4,path(p)+.2*(fbm(p*3.)-.5)));
    vec3 bed=mix(vec3(.2,.18,.13),vec3(.42,.38,.29),vn(p*9.))*(.7+.4*g); c=mix(c,bed*mix(.4,1.,smoothstep(-1.1,-.7,w.y)),smoothstep(1.08,.96,shore(p)));
    // Where the ledge breaks off: wet rock, and green wherever it can hold.
    float steep=smoothstep(.86,.6,n.y),wet=fbm(vec2(p.x*.7,w.y*.5)); vec3 rock=mix(vec3(.11,.10,.075),vec3(.36,.33,.25),wet)*(.7+.5*g);
    c=mix(c,mix(rock,vec3(.045,.105,.025)*(.6+.8*g),smoothstep(.42,.6,fbm(vec2(p.x*.5+4.,w.y*.35)))),steep);
    return c;`});
  k.walkable((x,z)=>{
    const [x0,x1,z0,z1]=TERRACE;
    if(x>-4.99&&x<-4.6&&z>DOOR[0]&&z<DOOR[1])return 0;
    if(x>x0&&x<=x1+.02&&z>z0&&z<z1)return -.03;
    return away(x,z)>.38&&Math.hypot(x,z)<46&&brink(x,z)<-1.1&&shore(x,z)>.96?height(x,z):null;
  });
  water(k,new T.PlaneGeometry(18,10.4,2,2).rotateX(-Math.PI/2).translate(...[POND[0],0,POND[1]]),
    {land,y:LEVEL,deep:'#1d4640',shallow:'#7f8f5e',bank:'#4f7038',flow:[.05,.02],amp:.42,foam:.25,fog:.0075});

  // Trees: a red maple and bamboo close by, willows at the pond, woods on the slopes with a gap where the sun stands.
  woods(k,[[7.4,height(7.4,-10.6),-10.6,4.8],[-10.6,height(-10.6,-7.4),-7.4,4.2]],{kind:'oak',tones:['#b8472c','#c9632f'],bark:'bark#4c3a33',cards:620,through:.95,seed:6});
  willows(k,[[-13.2,height(-13.2,-14.6),-14.6,7.4],[13.4,height(13.4,-15.6),-15.6,7.8]],{strands:640});
  const reed=[];for(let i=0;i<17;i++)reed.push([5.9+2.3*r(),-.3,-5.2-2.5*r(),3.8+2*r()]);for(let i=0;i<11;i++)reed.push([5.9+1.4*r(),-.3,-3.6+4.6*r(),3.6+1.7*r()]);for(let i=0;i<9;i++)reed.push([-9.4-1.1*r(),-.3,-4.6+4.4*r(),3.6+1.6*r()]);
  canes(k,reed);
  // Jungle on the slopes beside and behind the house, and crowns that reach up from below the brink.
  const jungle=['#4a7a2f','#38652c','#638b38','#2d5829'],oaks=[],below=[],tall=[];
  for(let i=0;i<620&&oaks.length<150;i++){
    const a=r()*6.283,d=16+32*r(),x=d*Math.sin(a),z=d*Math.cos(a);
    if(shore(x,z)<1.6||brink(x,z)>-2.5||(z<0&&Math.abs(x)<13)||oaks.some(t=>Math.hypot(t[0]-x,t[2]-z)<2.4))continue;
    const h=5+5.5*r()**1.4;oaks.push([x,height(x,z)-(i%3?h*.36:0),z,h]);
  }
  for(let i=0;i<70;i++){const x=-46+92*r(),e=3+26*r(),z=-(20.6+2.3*Math.sin(.13*x+.5)+1.2*Math.sin(.31*x+2))-e,y=height(x,z);below.push([x,y-.5,z,Math.min(-1.6-y+(Math.abs(x)>12?3.4:.6)*r(),9+7*r())]);}
  woods(k,oaks,{kind:'oak',tones:jungle,cards:300});
  woods(k,below.filter(t=>t[3]>3),{kind:'oak',tones:jungle,cards:220,seed:12});
  // Palms at the glass, over the terrace and along the brink.
  for(const [x,z,h,dir] of [[-4.1,-7.6,4.4,2.2],[8.3,-6.6,5.6,2.6],[-9.9,-8.6,6.4,.3],[-10.6,1.8,5.2,.2],[4.9,-18.2,5.4,-1.2],[-6.6,-18.4,6.2,-1.9],[-9.2,-19,4.6,-1.4],[10.6,-19.4,6.8,-1.7],[16,-17,7.4,-2],[-17,-16.4,7.8,-1],[7.6,-2.2,4.8,.1],[1.4,-19.2,2.6,-1.5]])tall.push([x,height(x,z),z,h,dir]);
  palms(k,tall);
  const low=[];for(const [x,z] of [[-2.7,-7],[3.1,-7.1],[7.3,-4.4],[-5.8,-7.2],[6.3,-8.9],[-7.7,-15.6],[4.6,-16.6]])low.push([x,height(x,z)-.1,z,.35+.3*r()]);
  palms(k,low,{tone:'#4f8a3a',seed:21,fronds:12});
  gorge(k);

  // The bed below the glass, stones round the water, and flat steps across the grass.
  const frond=[];for(let i=0;i<34;i++){const s=.5+.45*r();frond.push([-4.7+9.6*r(),-.24,-4.85-s-.7*r(),s]);}for(let i=0;i<14;i++){const s=.45+.3*r();frond.push([4.98+s+.6*r(),-.24,-4.6+5*r(),s]);}for(let i=0;i<16;i++){const a=r()*6.283,x=POND[0]+8.2*Math.cos(a),z=POND[1]+4.7*Math.sin(a);frond.push([x,height(x,z),z,.5+.35*r()]);}
  ferns(k,frond,{tone:'#639a40'});
  const stones=[];for(let i=0;i<46;i++){const a=i/46*6.283+.1*r(),q=1.0+.13*r(),x=POND[0]+7.2*q*Math.cos(a),z=POND[1]+3.9*q*Math.sin(a),s=.12+.42*r()**2;stones.push([x,Math.max(height(x,z),LEVEL-.1)+s*.15,z,s,.62]);}
  for(const [x,z,s] of [[-3.9,-5.9,.3],[2.6,-6,.36],[4.6,-6.3,.52],[3.9,-9.9,.42],[-8.3,-11.5,.62],[5.6,-13.2,.72]])stones.push([x,height(x,z)+s*.2,z,s,.72]);
  boulders(k,stones,{wet:LEVEL+.04,cover:.8});
  const slabs=[];for(let i=0;i<9;i++){const z=-4.95-i*.66,x=-6.4+4.1*step(4,9.6,-z)+.12*(i%2?1:-1);slabs.push([x,height(x,z)-.015,z,.32,.14]);}
  boulders(k,slabs,{tone:'#a9a294',dark:'#7d776b',cover:.15,sharp:.07,seed:4});

  const plant=(kind,n,spots,{h,s,colors})=>{
    const list=[];for(let i=0;i<n;i++){const [cx,cz,q]=spots[Math.floor(r()*spots.length)],a=r()*6.283,d=q*Math.sqrt(r()),x=cx+d*Math.cos(a),z=cz+d*Math.sin(a)*.6;
      if(away(x,z)<.25||shore(x,z)<1.05||brink(x,z)>-.6||(x<-4.8&&x>-8.8&&z>-4.8&&z<1.1))continue;list.push([x,height(x,z)-.02,z,h[0]+h[1]*r(),s,colors[Math.floor(r()*colors.length)]]);}
    flowers(k,kind,list);
  };
  const far=Array.from({length:12},()=>{const a=r()*6.283,d=15+13*r();return [d*Math.sin(a),d*Math.cos(a),3];});
  plant('spike',330,[[-2.6,-6.1,1.3],[1.2,-6,1.2],[3.7,-6.6,1.1],[-9.5,-10,1.5]],{h:[.55,.4],s:.056,colors:['#7a6bd6','#9a76dc','#c088d0']});
  plant('daisy',520,[[-.8,-6.4,1.5],[2.7,-7.2,1.6],[-4.4,-7.4,1.4],...far],{h:[.36,.26],s:.055,colors:['#ffffff','#fff6e2']});
  plant('poppy',240,[[-3.6,-6.5,1.2],[.4,-6.8,1.2],[4.5,-7.8,1.4],...far.slice(0,5)],{h:[.42,.3],s:.074,colors:['#ef5a33','#f47a3c','#f2a23f']});
  plant('cup',340,[[4.4,-8.6,1.5],[-5.4,-9,1.3],...far.slice(4)],{h:[.24,.18],s:.048,colors:['#ffd23c','#ffbe35']});
  plant('plume',760,[[5.8,-11.6,2.2],[-8.8,-12.6,2],[-1.6,-18.2,4],[3.4,-17.6,2.6],...far],{h:[.6,.5],s:.046,colors:['#e0c98a','#d2b877']});
  grass(k,{land,turf,lawn,layers:[[22,46000,.011],[66,30000,.042]]});

  butterflies(k,[[-1.7,.75,-6.6,'#ffb13d'],[2.4,.9,-7.2,'#f6f1dc'],[-6.6,.8,-6,'#8fb4ff'],[4.1,.9,-6.7,'#ff9a45'],[.3,.5,-9.2,'#f6f1dc']]);
  birds(k,[[-7,10,-34,8,.95,'#4a4540'],[-4,11.5,-36,10,.95,'#4a4540'],[9,13,-44,13,1.1,'#4a4540']]);
  specks(k,150,[-9,9,-.1,3.4,-15,-5.1],{size:.014,gain:.55});
  specks(k,150,[-12,12,-.5,2.3,-19,-5.2],{by:'night',color:'#d8ff7a',size:.07,gain:2.6,drift:.9});
  terrace(k);

  for(const o of k.group.children){
    if(had.has(o))continue;
    // Nothing out here can shade the room; the sun's shadow map only covers the inside.
    o.castShadow=false;
    if(o.material?.isMeshLambertMaterial||o.material?.isMeshStandardMaterial)mark(o.material);
  }
  for(const m of k.geos.keys())if(!known.has(m)&&(m.isMeshLambertMaterial||m.isMeshStandardMaterial))mark(m);
  function mark(m){if(m.userData.outside)return;m.userData.outside=true;daylight(m,k.u.uDay,m.isMeshStandardMaterial?.68:1);}
}

function terrace(k){
  const [x0,x1,z0,z1]=TERRACE,mx=(x0+x1)/2,paper=ember(k,'#ffc27a',{day:.62,night:2.6}),bulb=ember(k,'#ffd9a0',{day:.7,night:5});
  const board=['wood#b98a60','wood#ad7c53','wood#c1946b'];
  for(let i=0;i*.148<z1-z0;i++)k.box(board[(i*7)%3],x1-x0,.03,.139,mx,-.06,z0+.07+i*.148);
  k.box('grain#7d573a',x1-x0+.05,.2,.05,mx,-.25,z0-.02);k.box('grain#7d573a',x1-x0+.05,.2,.05,mx,-.25,z1+.02);k.box('grain#7d573a',.05,.2,z1-z0+.08,x0-.02,-.25,(z0+z1)/2);
  // Two chairs and a low table, a few pots, a lantern at the step.
  for(const [z,ry] of [[-3.5,1.15],[-.35,1.9]])k.at(-7.5,-.03,z,ry,()=>{const m='wood#8d6242@0.5';for(const s of [-1,1]){k.beam(m,[s*.27,0,.3],[s*.27,.42,.26],.045,.045);k.beam(m,[s*.27,0,-.3],[s*.27,.86,-.42],.045,.045);k.box(m,.06,.03,.72,s*.29,.6,-.04);k.beam(m,[s*.29,.4,.27],[s*.29,.6,.27],.04,.04);}k.box('velvet#d8cbb0',.52,.09,.56,0,.36,0);k.box('velvet#d8cbb0',.52,.5,.08,0,.44,-.33,{rx:-.2});});
  k.cyl('wood#a0714a@0.4',.32,.32,.04,-7.5,.34,-1.95,{seg:24});for(let i=0;i<3;i++)k.bar('plain#2a2724',[-7.5+.2*Math.sin(i*2.09),-.03,-1.95+.2*Math.cos(i*2.09)],[-7.5+.1*Math.sin(i*2.09),.34,-1.95+.1*Math.cos(i*2.09)],.012);
  k.lathe('plain#e9e2d2@0.3',[[.0,0],[.05,0],[.085,.05],[.09,.1],[.08,.1],[.07,.05]],-7.42,.38,-1.9);
  const pots=[[-5.4,-4.25,.24],[-5.35,.55,.28],[-8.2,.6,.22]];for(const [x,z,s] of pots)k.lathe('plain#a55c3a@0.8',[[s*.62,0],[s*.95,s*1.25],[s*1.05,s*1.25],[s*1.05,s*1.4],[s*.88,s*1.4],[s*.86,s*1.2]],x,-.03,z,{seg:22});
  ferns(k,pots.map(([x,z,s])=>[x,s*1.25-.03,z,s*2.6]),{tone:'#5f9a48',seed:3});
  k.box('grain#6f492e',.09,3.05,.09,x0+.08,-.05,z0+.08);k.box('grain#6f492e',.09,3.05,.09,x0+.08,-.05,z1-.08);
  garland(k,[-5,3.3,z0+.2],[x0+.08,2.95,z0+.08],.26,8,bulb);garland(k,[-5,3.3,z1-.2],[x0+.08,2.95,z1-.08],.26,8,bulb);garland(k,[x0+.08,2.95,z0+.08],[x0+.08,2.95,z1-.08],.36,12,bulb);
  // A stone lantern by the water and a paper one on the step.
  const lx=-4.3,lz=-9.3,y=height(lx,lz),stone='rock#9b968a';k.cyl(stone,.13,.19,.5,lx,y-.04,lz,{seg:8});k.cyl(stone,.23,.15,.09,lx,y+.45,lz,{seg:8});k.cyl(paper,.12,.12,.2,lx,y+.54,lz,{seg:8});for(let i=0;i<4;i++)k.box(stone,.05,.2,.05,lx+.13*Math.sin(i*1.571+.785),y+.54,lz+.13*Math.cos(i*1.571+.785));k.cyl(stone,.06,.31,.16,lx,y+.74,lz,{seg:8});k.sph(stone,.06,lx,y+.93,lz,{seg:8});
  k.cyl(paper,.09,.09,.22,-5.3,-.01,-2.75,{seg:14});k.cyl('plain#3a2c20',.1,.1,.018,-5.3,-.03,-2.75);k.cyl('plain#3a2c20',.05,.105,.04,-5.3,.21,-2.75);
}

/** Window glass: clear head-on, catching the light at a slant. a and b are opposite corners of an upright pane. */
export function glass(k,a,b){
  const w=Math.hypot(b[0]-a[0],b[2]-a[2]),h=b[1]-a[1];
  k.glazing ||= new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uDay:k.u.uDay},
    vertexShader:'varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:`varying vec3 vW,vN; uniform float uDay; void main(){ vec3 v=normalize(cameraPosition-vW),n=normalize(vN); float f=pow(1.-abs(dot(v,n)),4.); vec3 r=reflect(-v,n);
      float s=r.x*.9+r.y*1.3+r.z*.4, streak=smoothstep(.16,.2,abs(fract(s*1.7)-.5))*.5+smoothstep(.36,.4,abs(fract(s*1.7+.12)-.5))*.5;
      vec3 c=mix(vec3(.30,.20,.13),vec3(1.,.95,.84),uDay); gl_FragColor=vec4(c,.012+.3*f+.03*streak*(.35+uDay)); }`});
  const m=new T.Mesh(new T.PlaneGeometry(w,h),k.glazing);m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.rotation.y=-Math.atan2(b[2]-a[2],b[0]-a[0]);
  m.renderOrder=3;m.raycast=()=>{};return k.put(m);
}
