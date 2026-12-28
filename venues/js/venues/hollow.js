import * as T from 'three';
import {heavens,ground,grass,flowers,woods,water,boulders,specks,butterflies,ember,rug,boards,ferns,canes,limb,NOISE,AIR,PEBBLES} from '../wild.js';
import {rng} from '../tex.js';

// A pond under a mossy cliff with a waterfall, in a bamboo wood where it has just rained.
const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function height(x,z){
  const u=(x-1)/9.5,v=(z+11.6)/4.6,d=Math.sqrt(u*u+v*v)+.09*Math.sin(x*.9)+.07*Math.sin(z*1.3+x*.4),pond=1-step(.82,1.08,d);
  const back=step(-15.6,-18.4,z+1.1*Math.sin(x*.33)+.5*Math.sin(x*.9))*(5.6+1.3*Math.sin(x*.21+.6)+.7*Math.sin(x*.52))-.9*Math.exp(-(((x-2.4)/1.1)**2))*step(-15,-18,z);
  const knoll=step(9,26,Math.hypot(x*.9,z+1))*(2.1+1.2*Math.sin(x*.23+z*.11)+.7*Math.sin(z*.31-x*.12));
  return -.85*pond+(back+knoll*step(-18,-12,z)+.5*knoll*step(-12,-18,z))*(1-pond)+.07*Math.sin(x*1.1+z*.7)*step(6,9,Math.hypot(x,z+2.5));
}
const land=`
float land(vec2 p){
  float d=length(vec2((p.x-1.)/9.5,(p.y+11.6)/4.6))+.09*sin(p.x*.9)+.07*sin(p.y*1.3+p.x*.4),pond=1.-smoothstep(.82,1.08,d);
  float w=(p.x-2.4)/1.1,back=(1.-smoothstep(-18.4,-15.6,p.y+1.1*sin(p.x*.33)+.5*sin(p.x*.9)))*(5.6+1.3*sin(p.x*.21+.6)+.7*sin(p.x*.52))-.9*exp(-w*w)*(1.-smoothstep(-18.,-15.,p.y));
  float knoll=smoothstep(9.,26.,length(vec2(p.x*.9,p.y+1.)))*(2.1+1.2*sin(p.x*.23+p.y*.11)+.7*sin(p.y*.31-p.x*.12)),m=smoothstep(-18.,-12.,p.y);
  return -.85*pond+(back+knoll*(.5+.5*m))*(1.-pond)+.07*sin(p.x*1.1+p.y*.7)*smoothstep(6.,9.,length(p+vec2(0.,2.5)));
}`;

export default {
  id:'hollow',name:'Fern Hollow',group:'wild',short:'Ambient · Slow Rain',
  place:'A bamboo wood, just after the rain',music:'jam',day:.66,haze:0,
  blurb:'Water comes off the cliff, off the leaves, off the eaves of everything. The band started by copying the drips and never quite stopped.',
  ac:{rt:[1.2,1.05,.85],v:9000,near:7,wet:.45},
  facts:[['Resident band','Slow Rain'],['Stage','A cedar veranda over the moss']],
  seats:[[.75,-2.95,-.1],[-2.5,-2.2,.28],[-.88,-1.55,.09],[2.45,-1.8,-.28]],
  views:[
    {name:'On the moss',at:[0,1.42,5.6],look:[0,1.55,-3],fov:61},
    {name:'By the pond',at:[8.2,1.6,-8],look:[-1,1.7,-17],fov:68},
    {name:'In the bamboo',at:[-7.5,3,11.5],look:[1.5,1.7,-7],fov:54},
    {name:'On the veranda',at:[-3.3,1.83,-3.9],look:[2,1.4,-.4],fov:76}
  ],
  build(k){
    const r=rng(3141);
    k.limit=40;k.reach=13;k.cap=0;
    k.key={w:60,d:60,cz:-4,E:5.4,color:'#fff0cc'};
    k.wash={y:6,z:4,w:3,back:-5,E:.16,aud:6,ay:5,aw:4,Ea:.08};
    k.amb={sky:'#e3f0df',ground:'#9fb87a',dark:.34,lit:4.4};
    k.fog=['#0f1c1c',.026];k.fogDay='#c5d6c0';k.bloom=.6;k.exposure=1.04;
    heavens(k,{sun:[-.75,0,-.32],zenith:'#8fb0b6',horizon:'#d8e3d4',glow:'#ffdf9e',dark:'#12211f',cloud:.95,rough:1.4,ridges:[[.2,'#6f9474'],[.3,'#8dac97']]});
    ground(k,{land,f:height,half:60,n:200,soil:`
      vec2 p=w.xz; ${PEBBLES(5,'.13,.14,.13','.40,.41,.36')}
      float a=fbm(p*.8),g=vn(p*29.),b=fbm(p*2.6+4.);
      vec3 moss=mix(vec3(.06,.14,.025),vec3(.19,.29,.055),smoothstep(.25,.7,a))*(.42+.55*b+.42*g),litter=mix(vec3(.20,.14,.07),vec3(.42,.33,.16),g)*(.7+.4*b);
      vec3 c=mix(moss,litter,smoothstep(.55,.7,fbm(p*.55+11.))*smoothstep(2.5,7.,length(p))*.85);
      vec3 rock=mix(vec3(.10,.11,.10),vec3(.32,.31,.27),fbm(vec2(p.x*.8+p.y*.5,w.y*1.7)))*(.7+.5*vn(vec2(p.x,w.y)*4.));
      rock=mix(rock,moss*.9,smoothstep(.42,.6,fbm(vec2(p.x*.7,w.y*.9)+3.))); c=mix(c,rock,smoothstep(.82,.58,n.y));
      c=mix(c,pebble*mix(.45,.9,smoothstep(-.5,-.1,w.y)),smoothstep(-.1,-.28,w.y));
      vec2 q2=abs(p-vec2(0.,-2.5))-vec2(4.3,2.5); c*=mix(.4,1.,smoothstep(-.1,.8,length(max(q2,0.))));
      return c;`});
    const pond=new T.PlaneGeometry(26,13,40,20).rotateX(-Math.PI/2).translate(1,0,-11.8);
    water(k,pond,{land,y:-.3,deep:'#12352c',shallow:'#6d8a58',bank:'#476b33',banks:.95,flow:[.02,.1],amp:.32,scale:1.1,glint:.3,foam:.4,fog:.018,clear:.8});
    waterfall(k,2.4,-15.9,5.0,-.3,1.75);

    // Bamboo in groves, open in front so that the light gets in.
    const cane=[];
    for(let i=0;i<2400&&cane.length<250;i++){const x=r()*56-28,z=r()*50-27,d=Math.hypot(x,z+2.5);if(d<7.2||height(x,z)<-.05||(z>-1&&Math.abs(x)<5.6)||(z<-6&&z>-19&&Math.abs(x-1)<9.6)||Math.sin(x*.55+1)+Math.sin(z*.6)<-.35)continue;cane.push([x,height(x,z)-.05,z,6.5+4*r()]);}
    for(const [cx,cz,n] of [[-6.6,-4.2,13],[7,-3.8,12],[-7.4,1.4,9],[7.6,2.2,8]])for(let i=0;i<n;i++){const x=cx+(r()-.5)*2.2,z=cz+(r()-.5)*2.4;cane.push([x,height(x,z)-.05,z,6+3*r()]);}
    canes(k,cane,{});
    const maples=[[-9.6,-9.6,5.6],[10.8,-9.2,6],[-3.6,-17.8,4.6],[7.4,-18.4,5]].map(([x,z,h])=>[x,height(x,z)-.1,z,h]);
    woods(k,maples,{kind:'oak',tones:['#c9552f','#d8793a','#b8432f'],bark:'bark#4b3f38',cards:620,through:1});

    const stones=[];
    for(let i=0;i<66;i++){const a=i/66*6.283+.1*r(),x=1+9.7*Math.cos(a)*(1+.06*r()),z=-11.6+4.75*Math.sin(a)*(1+.08*r()),q=.14+.55*r()**1.8;if(Math.abs(x)<4.5&&z>-5.6)continue;stones.push([x,Math.max(-.34,height(x,z))+q*.08,z,q,.7]);}
    for(const [x,z,q,s] of [[1.1,-15.6,.8,.8],[3.8,-15.5,.95,.9],[2.5,-14.7,.5,.5],[-1,-13.2,.62,.55],[5.4,-13,.7,.5],[-5.7,-5.9,.8,.75],[5.9,-6.1,.7,.8],[-5.4,1.3,.52,.6],[5.6,1.1,.6,.6]])stones.push([x,Math.max(-.36,height(x,z))+q*.12,z,q,s]);
    boulders(k,stones,{tone:'#77786c',dark:'#33352f',moss:'#6f8f2f',cover:1,wet:-.22,seed:12});
    // Stepping stones from the visitor to the veranda.
    for(const [x,z,q] of [[.15,.62,.36],[-.35,1.4,.33],[.2,2.2,.37],[-.2,3.05,.34],[.32,3.9,.36],[-.12,4.8,.38]])boulders(k,[[x,.0,z,q,.2]],{tone:'#8b8c80',dark:'#4d4f47',moss:'#7a9436',cover:.45,wet:-9,seed:Math.round(z*10),sharp:.05});

    const fern=[];
    for(let i=0;i<900&&fern.length<440;i++){const x=r()*36-18,z=r()*34-20,y=height(x,z);if(y<-.02||(Math.abs(x)<4.7&&z<.4&&z>-5.4)||(Math.abs(x)<2.3&&z>0)||(z>1&&Math.abs(x)<2.7))continue;fern.push([x,y-.02,z,.34+.5*r()]);}
    for(const [x,z,s] of [[-4.95,.35,.62],[4.95,.3,.66],[-4.9,-1.8,.55],[4.95,-2.4,.6],[-5.1,-4.6,.72],[5.2,-4.9,.7],[-3.7,.95,.42],[3.5,1.05,.46]])fern.push([x,height(x,z)-.02,z,s]);
    ferns(k,fern,{});
    const buds=[],iris=[];for(let i=0;i<340;i++){const a=r()*6.283,x=1+9.2*Math.cos(a)*(1.03+.12*r()),z=-11.6+4.6*Math.sin(a)*(1.03+.14*r());if((Math.abs(x)<4.5&&z>-5.7)||height(x,z)<-.4)continue;(i%3?iris:buds).push([x,height(x,z)-.02,z,i%3?.42+.25*r():.16+.1*r(),i%3?.075:.05,i%3?['#7f74d6','#a48be4','#f3eefc'][i%3]:['#ffffff','#ffd9e6'][i%2]]);}
    flowers(k,'poppy',iris,{stem:'#5d8b3a'});flowers(k,'aster',buds,{stem:'#5d8b3a'});
    lilies(k,r);
    grass(k,{land,turf:`float d=length(max(abs(p-vec2(0.,-2.5))-vec2(4.3,2.5),0.)); return (.075+.05*vn(p*1.7)+.2*smoothstep(.5,.7,fbm(p*.7+3.)))*smoothstep(0.,.3,d)*smoothstep(-.25,-.08,land(p));`,
      lawn:`return mix(vec3(.09,.20,.03),vec3(.26,.37,.075),fbm(p*.9));`,layers:[[24,90000,.0075]],lean:.6});
    butterflies(k,[[-3.6,1,1.6,'#6fb7ff'],[4.2,.9,.9,'#f6f1dc'],[-2,.8,-7.6,'#6fb7ff']]);
    specks(k,340,[-11,11,0,7,-15,7],{by:'both',color:'#e6f5ea',size:.011,gain:.5,drift:.03,fall:2.6});
    specks(k,120,[-11,11,.2,2.4,-12,7],{by:'night',color:'#c9ff8a',size:.06,gain:2.4,drift:.8});
    mist(k);

    // The veranda: dark cedar, a low rail at the back, rain chains and stone lanterns.
    boards(k,{w:8.6,d:5,y:.24,tones:['grain#6f4d36','grain#65452f','grain#7c5840','grain#5b3e2b'],edge:'grain#46301f',seed:15});
    rug(k,{colours:['#40604a','#22352c','#d9dfc0','#a9b86b','#7c9a86'],motif:'drop'});
    const paper=ember(k,'#ffd694',{day:.72,night:2.7}),copper='plain#b0653c@0.35^0.7',post='grain#4c3524';
    for(const s of [-1,1]){const x=s*4.12;k.box(post,.12,2.95,.12,x,.24,-4.82);k.box(post,.12,.62,.12,x,.24,-.18);k.house(x*.7,2.3,-3.8,.85,3,'#ffc27a',1);}
    k.box(post,9.3,.13,.13,0,3.1,-4.82);k.box(post,9,.08,.08,0,2.72,-4.82);
    k.box(post,8.2,.05,.06,0,.78,-4.82);for(let i=-7;i<=7;i++)k.box(post,.035,.5,.035,i*.54,.28,-4.82);
    k.house(0,2.5,1.7,.45,3,'#ffdca8',1);
    for(const x of [-2.6,0,2.6]){const w=x?.24:.29;k.bar('plain#2b241d',[x,2.72,-4.82],[x,2.55,-4.82],.005);k.box(paper,w,.36,w,x,2.17,-4.82);for(const y of [2.15,2.53])k.box(post,w+.05,.022,w+.05,x,y,-4.82);for(const a of [-1,1])for(const b of [-1,1])k.box(post,.016,.36,.016,x+a*w/2,2.17,-4.82+b*w/2);}
    for(const s of [-1,1])for(let i=0;i<13;i++)k.cyl(copper,.052,.022,.075,s*4.52,2.94-i*.205,-4.82,{seg:10,open:true});
    for(const [x,z,s] of [[-4.75,1.05,1],[5.0,-6.2,1.15]])lantern(k,x,height(x,z),z,s,paper);
  }
};
function lantern(k,x,y,z,s,paper){
  const m='concrete#7d8074';k.at(x,y-.03,z,.4,()=>{k.cyl(m,.2,.24,.12,0,0,0,{seg:6});k.cyl(m,.085,.11,.46,0,.12,0,{seg:10});k.cyl(m,.22,.12,.1,0,.57,0,{seg:6});k.cyl(paper,.115,.115,.2,0,.67,0,{seg:6});
    for(let i=0;i<6;i++){const a=i/6*6.283+.52;k.box(m,.045,.2,.045,.135*Math.sin(a),.67,.135*Math.cos(a),{ry:a});}k.cyl(m,.07,.32,.16,0,.87,0,{seg:6});k.sph(m,.055,0,1.07,0,{seg:10});k.cyl('plain#74922f',.06,.3,.04,0,.985,0,{seg:6});},s);
}
function lilies(k,r){
  for(let i=0;i<46;i++){const a=r()*6.283,d=.25+.5*r(),x=1+9*d*Math.cos(a)+(i%2?-2.6:3),z=-11.4+4.3*d*Math.sin(a),s=.13+.16*r();if(height(x,z)>-.55||(Math.abs(x-2.4)<1.6&&z<-13))continue;
    k.cyl(['plain#4f7f3a@0.5','plain#5f9142@0.5','plain#7d8f42@0.5'][i%3],s,s*.96,.008,x,-.292,z,{seg:18,a0:r()*360,arc:332});
    if(i%5===0)for(let j=0;j<12;j++){const b=j/12*6.283,o=j%2?.055:.034;k.sph(j%2?'plain#f7c6d6':'plain#fdf1f3',.034,x+o*Math.cos(b),-.25+(j%2?0:.02),z+o*Math.sin(b),{seg:8,s:[1.1,.4,.55],ry:-b,rz:.6});}}
}
// Falling water: a curved sheet of streaks, white where it breaks, and rings where it lands.
function waterfall(k,x,z,top,low,w){
  const h=top-low,g=new T.PlaneGeometry(w,h,12,24),P=g.attributes.position;
  for(let i=0;i<P.count;i++){const t=Math.max(0,.5-P.getY(i)/h),u=P.getX(i)/w;P.setXYZ(i,P.getX(i)*(1+.35*t),top-h*t,1.15*Math.sqrt(t)*.9-.35+.12*Math.cos(u*3)-.1*Math.sin(u*9));}
  const o=(frag,geo,extra={})=>{const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...k.air,uT:k.u.uT},vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',fragmentShader:`varying vec2 v; uniform float uT; ${NOISE} ${AIR} void main(){ float lit=.1+.85*daylight()+.25*dusk(); ${frag} }`,...extra}),q=new T.Mesh(geo,m);q.renderOrder=3;q.frustumCulled=false;return k.put(q);};
  o(`float t=1.-v.y,y=pow(t,.62); float s=vn(vec2(v.x*22.,y*7.-uT*2.6))*.55+vn(vec2(v.x*52.,y*13.-uT*4.4))*.45,b=vn(vec2(v.x*7.+2.,y*2.-uT*1.1)); float edge=smoothstep(0.,.16,v.x+.1*(s-.5))*smoothstep(1.,.84,v.x+.1*(s-.5));
     float a=edge*(.3+.75*smoothstep(.3,.75,s*.7+b*.4)+.35*t); gl_FragColor=vec4(mix(vec3(.62,.78,.76),vec3(.97,1.,.98),smoothstep(.35,.8,s))*lit,clamp(a,0.,.94));`,g).position.set(x,0,z);
  const rings=o(`vec2 p=(v-.5)*2.; float d=length(p*vec2(1.,1.25)),n=fbm(p*5.+vec2(0.,uT*.6)); float a=smoothstep(.55,.0,d)*smoothstep(.25,.6,n+.25)+.35*smoothstep(.75,.95,sin(d*26.-uT*3.4+n*2.))*smoothstep(1.,.25,d); gl_FragColor=vec4(vec3(.95,.99,.97)*lit,clamp(a*.85,0.,.9));`,new T.PlaneGeometry(4.8,3.8).rotateX(-Math.PI/2));
  rings.position.set(x+.05,low+.015,z+.95);
}
// Slow banks of mist over the pond and between the canes.
function mist(k){
  for(const [x,y,z,w,h,q] of [[0,1,-14.4,26,3.2,.5],[-3,.55,-10,22,1.7,.32],[4,2.6,-19,34,6,.55],[-12,1.6,-6,14,4,.3],[13,1.6,-5,14,4,.3]]){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...k.air,uT:k.u.uT,uQ:{value:q},uO:{value:x*.37+z}},
      vertexShader:'varying vec2 v; varying float vF; void main(){ v=uv; vec4 q=modelViewMatrix*vec4(position,1.); vF=smoothstep(1.,6.,-q.z); gl_Position=projectionMatrix*q; }',
      fragmentShader:`varying vec2 v; varying float vF; uniform float uT,uQ,uO; ${NOISE} ${AIR} void main(){ float n=fbm(vec2(v.x*3.5+uO-uT*.018,v.y*1.6+uT*.01)); vec2 e=smoothstep(0.,.3,v)*smoothstep(1.,.55,v); gl_FragColor=vec4(vec3(.86,.93,.88)*(.06+.94*daylight())+uGlow*.12*dusk(),uQ*vF*e.x*e.y*smoothstep(.25,.75,n)); }`});
    const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.renderOrder=3;k.put(o);
  }
}
