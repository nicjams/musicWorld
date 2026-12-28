import * as T from 'three';
import {heavens,ground,flowers,woods,water,boulders,specks,ember,rug,boards,garland,limb} from '../wild.js';
import {rng} from '../tex.js';

// A frozen lake in a bowl of snow. The ice begins just behind the stage and runs back to the far shore.
const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function height(x,z){
  const u=x/27,v=(z+31)/24,d=Math.sqrt(u*u+v*v)+.05*Math.sin(x*.4)+.04*Math.sin(z*.5+x*.2),shore=step(.94,1.06,d);
  const far=Math.max(0,d-1.02),rise=far*far*6.5*step(4,-16,z)+step(9,30,z)*(3+1.4*Math.sin(x*.16))+step(15,34,Math.abs(x))*(4.5+1.6*Math.sin(z*.17+x*.05));
  return -.75*(1-shore)+rise*shore+.09*Math.sin(x*.5+z*.3)*step(6,10,Math.hypot(x,z+2.5))*shore;
}
const land=`
float land(vec2 p){
  float d=length(vec2(p.x/27.,(p.y+31.)/24.))+.05*sin(p.x*.4)+.04*sin(p.y*.5+p.x*.2),shore=smoothstep(.94,1.06,d),far=max(0.,d-1.02);
  float rise=far*far*6.5*(1.-smoothstep(-16.,4.,p.y))+smoothstep(9.,30.,p.y)*(3.+1.4*sin(p.x*.16))+smoothstep(15.,34.,abs(p.x))*(4.5+1.6*sin(p.y*.17+p.x*.05));
  return -.75*(1.-shore)+rise*shore+.09*sin(p.x*.5+p.y*.3)*smoothstep(6.,10.,length(p+vec2(0.,2.5)))*shore;
}`;

export default {
  id:'tarn',name:'Aurora Tarn',group:'wild',short:'Ambient · Blue Hour',
  place:'A frozen lake, far north',music:'jam',day:.15,haze:0,
  blurb:'Black ice, snow to the knee, green light overhead. Every sound carries, so the band plays few of them and lets each one ring out. Turn Time of day up for the short noon.',
  ac:{rt:[2.5,2.3,1.9],v:36000,near:9,wet:.6},
  facts:[['Resident band','Blue Hour'],['Stage','A swept jetty on the ice']],
  seats:[[.75,-2.95,-.1],[-2.5,-2.1,.3],[-.9,-1.6,.08],[2.45,-1.8,-.28]],
  views:[
    {name:'On the shore',at:[0,1.42,5.7],look:[0,1.95,-4],fov:63},
    {name:'On the ice',at:[9.5,1.6,-16],look:[-6,4.6,-34],fov:68},
    {name:'From the slope',at:[-8,4,17],look:[1,2.6,-10],fov:54},
    {name:'On the jetty',at:[3.3,1.83,-4],look:[-2,1.4,-.4],fov:76}
  ],
  build(k){
    const r=rng(6677);
    k.limit=58;k.reach=14;k.cap=0;
    k.key={w:76,d:76,cz:-6,E:4.2,color:'#ffe6cf'};k.keyDark=.55;
    k.wash={y:6,z:4,w:3,back:-5,E:.16,aud:6,ay:5,aw:4,Ea:.08};
    k.amb={sky:'#a2d3e6',ground:'#8fb4d0',dark:.62,lit:2.6};
    k.fog=['#0d1a2e',.0075];k.fogDay='#cfdcea';k.bloom=.6;k.exposure=1.06;
    heavens(k,{sun:[.7,0,-.75],zenith:'#5b93cf',horizon:'#e2e4ea',glow:'#ffab84',dark:'#16263f',cloud:.4,aurora:.8,rough:1.1,moon:[.62,.36,-.75],
      ridges:[[.06,'#3d5a68'],[.15,'#8fa9c4'],[.21,'#b3c6dc']]});
    ground(k,{land,f:height,soil:`
      vec2 p=w.xz; float a=fbm(p*.35),g=vn(p*37.),drift=.5+.5*sin(p.y*2.3+p.x*.9+6.*fbm(p*.3));
      vec3 c=mix(vec3(.72,.80,.92),vec3(.93,.95,.98),smoothstep(.2,.7,a+.2*drift))*(.95+.07*g);
      c+=step(.985,h21(floor(p*70.)))*.5;
      c=mix(c,vec3(.24,.26,.30)*(.7+.6*g),smoothstep(.82,.6,n.y));
      // A trodden path to the jetty.
      float path=smoothstep(.95,.35,abs(p.x-.5*sin(p.y*.6))+.25*(g-.5))*smoothstep(-.2,.6,p.y); c*=mix(1.,.80+.14*vn(p*5.),path);
      vec2 q2=abs(p-vec2(0.,-2.5))-vec2(4.3,2.5); c*=mix(.5,1.,smoothstep(-.1,.7,length(max(q2,0.))));
      return c;`});
    const ice=new T.PlaneGeometry(64,56,60,60).rotateX(-Math.PI/2).translate(0,0,-31);
    water(k,ice,{land,y:-.16,deep:'#071a26',shallow:'#5c86a0',bank:'#243846',banks:.55,flow:[0,0],amp:.07,scale:.5,foam:0,ice:1,fog:.006,clear:.5});
    k.walk(-26,26,-54,-7.6,(x,z)=>height(x,z)<-.16?-.16:null);

    // Spruces under snow, thick on the slopes, a few old ones by the shore.
    const spruces=[];
    for(let i=0;i<900&&spruces.length<210;i++){const x=r()*110-55,z=r()*112-76,y=height(x,z);if(y<.12||Math.hypot(x,z+2)<9.5||(z>0&&Math.abs(x)<8&&z<26)||spruces.some(t=>Math.hypot(t[0]-x,t[2]-z)<2.1))continue;spruces.push([x,y,z,4.5+6.5*r()]);}
    spruces.push([-7.2,height(-7.2,-3.4),-3.4,7.6],[-9.6,height(-9.6,-1),-1,9.4],[8,height(8,-2.6),-2.6,8.4],[10.4,height(10.4,.8),.8,10],[-6.9,height(-6.9,2.4),2.4,4.2],[7.2,height(7.2,3),3,3.9]);
    woods(k,spruces,{kind:'conifer',tones:['#3c5a54','#34514f','#486660'],bark:'bark#4a3f38',cards:210,snow:.92,through:.2});
    const stones=[];for(let i=0;i<46;i++){const a=r()*6.283,x=27*1.01*Math.cos(a)+r(),z=-31+24*1.01*Math.sin(a)+r(),q=.2+.75*r()**2;if(Math.abs(x)<5&&z>-9)continue;stones.push([x,height(x,z)+q*.05,z,q,.62]);}
    for(const [x,z,q] of [[-5.9,-7.4,.75],[6.4,-7.9,.9],[5.4,-8.8,.4]])stones.push([x,height(x,z)+.05,z,q,.6]);
    boulders(k,stones,{tone:'#77808c',dark:'#363d49',cover:0,snow:.95,wet:-9,seed:5});
    const stalks=[];for(let i=0;i<460;i++){const x=(i%2?-1:1)*(4.9+r()*7),z=-6.6-r()*2+.02*x*x;if(height(x,z)<-.35)continue;stalks.push([x,height(x,z)-.04,z,.55+.6*r(),.05,['#d9cfae','#efe9da'][i%2]]);}
    flowers(k,'plume',stalks,{stem:'#a89a72'});

    cabin(k,-15.5,-50.5,r);
    specks(k,900,[-22,22,-.1,9,-26,9],{by:'both',color:'#dfeaff',size:.03,gain:.9,drift:.5,fall:.32});

    // A swept jetty with rails of snow, ice lanterns and a string of warm lights.
    boards(k,{w:8.6,d:5,y:.24,tones:['grain#6b5a4c','grain#5e4f44','grain#7a6858','grain#544840'],edge:'grain#43372f',seed:8});
    rug(k,{colours:['#24406a','#8a2f3a','#eef2f6','#9cc3dd','#16294a'],motif:'snow'});
    const warm=ember(k,'#ffb765',{day:.8,night:3.4,flicker:.06}),bulb=ember(k,'#ffd08a',{day:.8,night:5.2}),frost='plain#cfe6f5@0.12%0.34';
    const tops=[];
    for(const [x,z,h] of [[-4.15,-4.85,2.95],[4.15,-4.85,2.95],[-4.15,-.15,.8],[4.15,-.15,.8]]){
      k.box('grain#55463b',.11,h,.11,x,.24,z);k.sph('plain#f1f6fc',.095,x,.24+h,z,{seg:12,s:[1.05,.62,1.05]});tops.push([x,.2+h,z]);
      if(h>2)k.house(x*.72,2.3,z+1,.95,3,'#ffb25e',1);
    }
    k.house(0,2.5,1.7,.5,3,'#ffc890',1);
    garland(k,tops[0],tops[1],.4,18,bulb,.03);
    for(const s of [-1,1]){const x=s*4.15;k.box('grain#55463b',.06,.06,4.7,x,.86,-2.5);k.sph('plain#f1f6fc',.05,x,.93,-2.5,{seg:10,s:[1,.7,46]});}
    // Lanterns of ice with a candle in them.
    for(const [x,z,s] of [[-1.5,.62,1],[1.5,.62,1],[-2.7,1.15,.8],[2.7,1.15,.8],[-4.9,.9,1.2],[4.9,.9,1.2],[-1.25,3.1,.7],[1.35,3.3,.7]]){
      const y=height(x,z);k.cyl(warm,.034*s,.034*s,.13*s,x,y+.04,z,{seg:8});k.cyl(frost,.115*s,.135*s,.27*s,x,y,z,{seg:14});k.cyl('plain#f1f6fc',.16*s,.2*s,.03,x,y-.01,z,{seg:14});
    }
    // Skis stood in the snow, and a sled with blankets.
    for(const [x,z,c,t] of [[-5.5,.2,'#b5473a',.08],[-5.32,.16,'#b5473a',.12],[-5.95,.45,'#3d6f8f',-.06],[-5.78,.42,'#3d6f8f',-.1]])k.box(`plain${c}@0.35`,.075,1.75,.018,x,-.1,z,{rz:t,rx:-.06});
    k.at(5.6,.03,1.7,-.5,()=>{for(const s of [-1,1])k.tube('grain#8b5e3c',[[s*.26,.05,-.75],[s*.26,.05,.55],[s*.26,.16,.82],[s*.26,.34,.86]],.02,18,6);for(let i=0;i<5;i++)k.box('grain#a5734b',.56,.022,.13,0,.2,-.6+i*.24);k.box('velvet#8a2f3a',.5,.12,.5,0,.22,-.3);k.box('velvet#d8c7a6',.48,.1,.46,0,.33,-.28);k.box('plain#3d6f8f',.5,.018,.12,0,.43,-.28);});
  }
};
function cabin(k,x,z,r){
  const y=height(x,z)-.1,light=ember(k,'#ffab4e',{day:.7,night:3.4});
  k.at(x,y,z,.42,()=>{
    for(let i=0;i<11;i++){for(const s of [-1,1])k.cyl('grain#6b4a35',.13,.13,5,0,.13+i*.23,s*1.8,{rz:Math.PI/2,mid:true,seg:8});for(const s of [-1,1])k.cyl('grain#61422f',.13,.13,3.9,s*2.35,.24+i*.23,0,{rx:Math.PI/2,mid:true,seg:8});}
    for(const s of [-1,1]){k.box('grain#3f2f26',5.6,.1,2.75,0,3.05,s*1.12,{rx:s*.62,mid:true});k.box('plain#eaf1fa',5.7,.28,2.7,0,3.24,s*1.12,{rx:s*.62,mid:true});}
    for(const s of [-1,1])k.prism('grain#61422f',[[s*2.35-.08,-1.8],[s*2.35+.08,-1.8],[s*2.35+.08,1.8],[s*2.35-.08,1.8]],2.4,.45);
    for(const s of [-1.35,1.35]){k.box(light,.72,.72,.04,s,1.1,1.95);k.box('grain#3f2f26',.05,.78,.05,s,1.07,1.98);k.box('grain#3f2f26',.8,.05,.05,s,1.43,1.98);}
    k.box('grain#4a2f22',.85,1.75,.06,0,.1,1.95);k.box('rock#6f7580',.6,1.9,.6,1.4,3,-.5);k.box('plain#eaf1fa',.7,.14,.7,1.4,4.9,-.5);
  });
  void r;
}
