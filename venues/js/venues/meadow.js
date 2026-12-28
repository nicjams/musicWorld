import * as T from 'three';
import {heavens,ground,grass,flowers,willows,woods,water,boulders,specks,butterflies,ember,rug} from '../wild.js';
import {rng} from '../tex.js';

const channel=x=>-10+1.7*Math.sin(x*.26);
function height(x,z){
  const d=Math.hypot(x,z+2),valley=Math.min(1,Math.max(0,(d-12)/32));
  const hill=valley*(5+3*Math.sin(.14*x+.09*z)+2.4*Math.cos(.19*z)+2*Math.sin(.22*x-.07*z));
  return hill-(.92+hill)*Math.exp(-(((z-channel(x))/2.35)**2));
}
// The same shape for the graphics card.
const land=`
float channel(float x){ return -10.+1.7*sin(x*.26); }
float land(vec2 p){
  float valley=clamp((length(p+vec2(0.,2.))-12.)/32.,0.,1.);
  float hill=valley*(5.+3.*sin(.14*p.x+.09*p.y)+2.4*cos(.19*p.y)+2.*sin(.22*p.x-.07*p.y));
  float c=(p.y-channel(p.x))/2.35; return hill-(.92+hill)*exp(-c*c);
}
float deck(vec2 p){ vec2 q=abs(p-vec2(0.,-2.5))-vec2(4.3,2.5); return length(max(q,0.))+min(max(q.x,q.y),0.); }`;
// Late August: green by the water, straw on the rises.
const lawn=`
  float a=fbm(p*.11+3.),b=fbm(p*.45+9.),bank=max(smoothstep(6.5,2.4,abs(p.y-channel(p.x))),.75*smoothstep(1.2,.5,length((p-vec2(0.,3.5))/vec2(6.,4.5))));
  vec3 c=mix(vec3(.115,.205,.035),vec3(.30,.315,.075),smoothstep(.32,.62,a));
  c=mix(c,vec3(.50,.40,.15),smoothstep(.5,.74,b)*.55*(1.-bank));
  return mix(c,vec3(.10,.225,.045),bank*.6);`;
const turf=`
  float off=abs(p.y-channel(p.x)),d=deck(p);
  float h=.27+.3*fbm(p*.38+5.)+.22*smoothstep(4.6,2.5,off);
  // People sit here: the grass in front of the deck is trodden short.
  float seat=1.-smoothstep(.6,1.15,length((p-vec2(0.,4.6))/vec2(5.2,4.)));
  h=mix(h,.085+.05*vn(p*2.),seat);
  h*=mix(.62,1.,smoothstep(0.,1.6,d));
  vec2 rug=mat2(.949,.315,-.315,.949)*(p-vec2(-2.35,1.95)); h*=smoothstep(-.05,.12,max(abs(rug.x)-.86,abs(rug.y)-.64));
  return h*smoothstep(1.55,2.15,off)*smoothstep(-.02,.05,d);`;

export default {
  id:'meadow',name:'Willow Meadow',group:'wild',short:'Ambient · Still August',
  place:'A wildflower clearing by a stream',music:'jam',day:.7,haze:0,
  blurb:'A low cedar deck in the long grass, with willows trailing in the stream. Walk to the water or listen from the hill. Turn Time of day down for lanterns and fireflies.',
  ac:{rt:[1.8,1.45,1.05],v:18000,near:8,wet:.48},
  seats:[[.72,-2.95,-.1],[-2.55,-2.28,.26],[-.88,-1.5,.09],[2.5,-1.85,-.28]],
  facts:[['Resident band','Still August'],['Stage','Open air']],
  views:[
    {name:'On the grass',at:[0,1.42,5.4],look:[0,1.25,-2],fov:59},
    {name:'By the stream',at:[6.6,1.6,-7.2],look:[-6,.2,-10.4],fov:66},
    {name:'From the hill',at:[-10,4,15],look:[1,1.6,-4],fov:52},
    {name:'On the deck',at:[-3,1.83,-3.6],look:[1,1.3,-1],fov:76}
  ],
  build(k){
    const r=rng(2718);
    k.limit=58;k.reach=14;k.cap=0;
    k.key={w:78,d:78,cz:-3,E:4.6,color:'#ffdfae'};
    k.wash={y:6,z:4,w:3,back:-5,E:.16,aud:6,ay:5,aw:4,Ea:.08};
    k.amb={sky:'#f3ead6',ground:'#b9bd84',dark:.34,lit:3.5};
    k.fog=['#18222f',.0085];k.fogDay='#d3dbcf';k.bloom=.5;k.exposure=1.08;
    heavens(k,{sun:[-.86,0,-.5],zenith:'#3474c4',horizon:'#cbdde3',glow:'#ffb765',cloud:.72,
      ridges:[[.075,'#5b7a45'],[.105,'#5f8569'],[.135,'#7596a0'],[.19,'#8fa9c0']]});
    ground(k,{land,f:height,soil:`
      vec2 p=w.xz; ${lawn.replace(/return ([^;]+);/,'c=$1;')}
      float off=abs(p.y-channel(p.x)),g=vn(p*23.),d=deck(p);
      c*=.5+.4*g;
      float worn=1.-smoothstep(.5,1.1,length((p-vec2(0.,2.4))/vec2(2.7,3.2)));
      c=mix(c,vec3(.235,.205,.09)*(.75+.5*g),worn*.4*smoothstep(.35,.65,fbm(p*1.7)));
      // The bed: rounded pebbles and silt, dark where it is wet.
      vec2 q=p*5.2,i=floor(q),f=fract(q); float near=9.,id=0.;
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y),s=o+.2+.6*vec2(h21(i+o),h21(i+o+7.))-f; float l=dot(s,s); if(l<near){ near=l; id=h21(i+o+3.); } }
      vec3 pebble=mix(vec3(.23,.2,.16),vec3(.5,.46,.38),id)*(1.05-1.25*near)*(.8+.3*vn(p*41.));
      float bed=smoothstep(2.35,1.75,off+.55*(fbm(p*1.3)-.5)); c=mix(c,pebble*mix(.5,1.,smoothstep(-.36,-.1,w.y)),bed);
      c*=mix(.38,1.,smoothstep(-.1,.75,d));
      return c;`});

    const stream=new T.PlaneGeometry(170,5.6,170,2).rotateX(-Math.PI/2),P=stream.attributes.position;
    for(let i=0;i<P.count;i++)P.setZ(i,P.getZ(i)+channel(P.getX(i)));
    water(k,stream,{land,y:-.32,deep:'#1d4a40',shallow:'#8c9466',bank:'#5c7434',flow:[.42,.05],amp:.85,fog:.0085});

    const wet=(x,z,m)=>Math.abs(z-channel(x))<m;
    willows(k,[
      [-7.4,height(-7.4,-7),-7,8.6],[8.3,height(8.3,-12.7),-12.7,9.4],[-16.4,height(-16.4,-13),-13,9],
      [19,height(19,-7.6),-7.6,8.4],[-25,height(-25,-7.8),-7.8,9],[8.8,height(8.8,.6),.6,7.4]
    ],{clear:(x,z)=>Math.abs(x)<4.6&&z<.5&&z>-5.3?2.75:.25});

    // Woods on three sides, thinner where the hill looks down on the deck.
    const oaks=[],pines=[],poplars=[];
    for(let i=0;i<230&&oaks.length<74;i++){
      const a=r()*6.283,d=19+r()*30,x=d*Math.sin(a),z=d*Math.cos(a);
      if(wet(x,z,4)||(z>0&&Math.abs(x+4)<11)||(z<0&&d<25&&Math.abs(x)<9)||oaks.some(t=>Math.hypot(t[0]-x,t[2]-z)<3.1))continue;
      oaks.push([x,height(x,z),z,5+r()*4.6]);
    }
    for(let i=0;i<105;i++){const a=r()*6.283,d=38+r()*40,x=d*Math.sin(a),z=d*Math.cos(a);if(!wet(x,z,4))pines.push([x,height(x,z),z,8+r()*8]);}
    for(const [x,z] of [[-12,-24],[-9.8,-25.5],[-7.4,-24.6],[15,-26],[17.2,-24.8],[24,-20]])poplars.push([x,height(x,z),z,11+r()*3]);
    woods(k,oaks,{kind:'oak',tones:['#7d9a40','#5f8238','#93a045','#b09a43'],cards:360});
    woods(k,pines,{kind:'conifer',tones:['#48704a','#3b6250','#5b7c4c'],cards:150,through:.35});
    woods(k,poplars,{kind:'poplar',tones:['#a3ac48','#8aa245'],cards:420});

    const stones=[];
    for(let i=0;i<64;i++){const x=r()*44-22,z=channel(x)+(r()<.5?-1:1)*(1.45+r()*1.1),s=.09+.42*r()**2.4;stones.push([x,height(x,z)+s*.12,z,s,.62]);}
    for(const [x,o,s] of [[-3.4,.5,.34],[-2.4,-.3,.27],[3.6,.2,.4],[4.7,-.6,.25],[-10.5,.3,.45],[12.2,-.2,.5],[-5.4,1.9,.62],[5.3,2.05,.55],[1.1,-2,.72]])stones.push([x,-.42+(Math.abs(o)>1.5?.25:0),channel(x)+o,s,.72]);
    boulders(k,stones,{wet:-.27,cover:.75});

    // Flowers come in drifts, each kind where it likes to be.
    const drift=(kind,n,spots,{h=[.34,.24],s=.055,colors,spread=2.2,low=0})=>{
      const list=[];
      for(let i=0;i<n;i++){
        const c=spots[Math.floor(r()*spots.length)],a=r()*6.283,d=(c[2]||spread)*Math.sqrt(-Math.log(1-.93*r()))*.75,x=c[0]+d*Math.cos(a),z=c[1]+d*Math.sin(a)*.7;
        if((Math.abs(x)<4.42&&z<.1&&z>-5.1)||wet(x,z,2.05))continue;
        const seat=Math.hypot(x/4.5,(z-4.6)/3.6)<1;if(seat&&r()<.76)continue;
        list.push([x,height(x,z)-.02,z,(h[0]+h[1]*r())*(seat?.45:z>0&&z<1.5&&Math.abs(x)<4.6?.72:1)+low,s,colors[Math.floor(r()*colors.length)]]);
      }
      flowers(k,kind,list);
    };
    const field=Array.from({length:16},()=>{const a=r()*6.283,d=8+r()*17;return [d*Math.sin(a),d*Math.cos(a)-2,3];});
    drift('daisy',1500,[[-3.4,.75,1],[2.7,.8,1.1],[-6.5,1.6],[6.6,2.6],[-9,7,3],[7.4,8,3],...field],{colors:['#ffffff','#fff8ea']});
    drift('poppy',520,[[-1,.55,.8],[5.7,1.1,1.3],[-7.4,3.6],[-11,10,3],...field.slice(0,6)],{h:[.4,.22],s:.075,colors:['#e8482a','#f0632f','#e2502f']});
    drift('aster',780,[[.9,.6,1],[-5.4,-1.7,1.2],[6.2,-3.4,1.5],[-8,.5],...field.slice(5,12)],{s:.052,colors:['#a98be0','#8f7bd6','#c7a5ea']});
    drift('cup',900,[[-2.2,1.2,1.4],[3.9,.7,1.2],[-4,-6.6,1.6],[2.6,-6.4,1.8],...field.slice(8)],{h:[.24,.2],s:.048,colors:['#ffd23c','#ffbf2f']});
    drift('spike',420,[[-5.7,.3,.9],[5.4,-.6,.8],[-6.4,-3.2,1.1],[6.8,-5,1.4],[-1,-6.8,1.8],...field.slice(2,6)],{h:[.38,.26],s:.052,colors:['#6f63c9','#8e6fd2','#b77fc8']});
    drift('plume',1700,[[-6.2,2.4,2],[6.7,.6,2],[-9.4,4,3],[9,6,3],[-4.8,-6.4,2],[5.6,-6.6,2],...field],{h:[.5,.32],s:.046,colors:['#d9c07a','#c9b06b','#e3cf95']});
    const reeds=[],tails=[];
    for(let i=0;i<620;i++){
      const [cx,side]=[[-11.6,1],[-3.1,-1],[2.2,-1],[7,1],[12.4,1],[-15,-1],[15.6,-1],[-7.6,-1]][i%8],x=cx+(r()-.5)*2.6,z=channel(x)+side*(1.5+.55*r());
      (i%5?reeds:tails).push([x,height(x,z)-.02,z,.7+.75*r(),i%5?.05:.06,'#c8b77c']);
    }
    flowers(k,'plume',reeds,{stem:'#6d8c42'});flowers(k,'tail',tails,{stem:'#64833c'});
    grass(k,{land,turf,lawn});
    butterflies(k,[[-2.2,.75,1.4,'#ffb13d'],[2.9,.7,1.7,'#f6f1dc'],[-5.6,.95,1.2,'#8fb4ff'],[5.7,.9,.7,'#ff9a45'],[-7.8,1,4,'#f6f1dc'],[.6,.7,-6.6,'#ffb13d'],[6.4,.9,-6.2,'#8fb4ff']]);
    k.house(0,2.6,1.6,.42,3,'#ffcf96',1);
    specks(k,240,[-11,11,.3,3.6,-11,6],{size:.014,gain:.5});
    specks(k,170,[-15,15,.15,2.3,-13,9],{by:'night',color:'#d8ff7a',size:.07,gain:2.6,drift:.9});

    deck(k,r);
  }
};

// A cedar deck: boards with gaps, a frame under them, a woven rug, a step, posts with bulbs and paper lanterns.
function deck(k,r){
  k.stage(8.6,5,.24,{mat:'plain#2e2016',skirt:'plain#20170f',lip:false});
  k.spot('center',0,.24,-2.5,0,null);
  const tones=['wood#c08a5c','wood#b27c50','wood#a87248','wood#bd8f68'];
  for(let i=0;i<34;i++)k.box(tones[Math.floor(r()*4)],8.66,.026,.138,0,.216,-.074-i*.1467);
  for(const z of [.012,-5.012])k.box('grain#8d5f3d',8.72,.17,.045,0,.05,z);
  for(const x of [-4.345,4.345])k.box('grain#8d5f3d',.045,.17,5.02,x,.05,-2.5);
  k.box('wood#a87248',2.3,.045,.36,0,.085,.24);for(const x of [-.95,.95])k.box('grain#7c5335',.09,.09,.3,x,0,.24);

  rug(k,{colours:['#a8492f','#2f4a52','#e7c583','#d98a4a','#7d2f26']});

  // Two posts at the back, with a string of bulbs from one to the other and out into the willow.
  const paper=ember(k,'#ffc27a',{day:.62,night:2.6}),bulb=ember(k,'#ffd9a0',{day:.7,night:5});
  const string=(a,b,sag,n)=>{
    const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t];
    k.tube('plain#2b241d',Array.from({length:9},(_,i)=>at(i/8)),.006,28,4);
    for(let i=1;i<n;i++){const [x,y,z]=at(i/n);k.sph(bulb,.032,x,y-.05,z,{seg:8});}
  };
  const posts=[[-4.1,-4.8],[4.1,-4.8],[-4.1,-.2],[4.1,-.2]];
  for(const [x,z] of posts){
    const back=z<-3,h=back?2.95:.62;
    k.box('grain#a06f48',.095,h,.095,x,.24,z);k.box('grain#6f492e',.135,.03,.135,x,.24+h,z);
    if(back)k.house(x*.7,2.5,z+.9,.9,3,'#ffb868',1);
    else{ // a lantern on each front post
      k.cyl(paper,.085,.085,.2,x,.24+h+.05,z,{seg:12});k.cyl('plain#3a2c20',.1,.1,.018,x,.24+h+.03,z);k.cyl('plain#3a2c20',.04,.105,.05,x,.24+h+.25,z);
    }
  }
  string([-4.1,3.17,-4.8],[4.1,3.17,-4.8],.34,15);
  string([-4.1,3.17,-4.8],[-7.1,4.3,-6.7],.25,6);
  for(const [x,y,s] of [[-2.7,2.42,1],[2.7,2.42,1],[0,2.3,1.2]]){
    k.sph(paper,.17*s,x,y,-4.8,{seg:18});k.cyl('plain#3a2c20',.05*s,.05*s,.02,x,y+.16*s,-4.8);k.cyl('plain#3a2c20',.05*s,.05*s,.02,x,y-.18*s,-4.8);
    k.bar('plain#2b241d',[x,y+.17*s,-4.8],[x,3.17-.34*4*((x+4.1)/8.2)*(1-(x+4.1)/8.2),-4.8],.004);
  }

  // A blanket and a basket for whoever came to listen.
  k.at(-2.35,.02,1.95,.32,()=>{
    k.box('plain#d9cba9',1.75,.014,1.3,0,0,0);
    for(let i=-3;i<=3;i++)k.box('plain#5f7f86',.09,.0035,1.3,i*.24,.0135,0);
    for(let i=-2;i<=2;i++)k.box('plain#a9543c',1.75,.0035,.07,0,.0155,i*.25);
    k.cyl('slat#a87b45',.2,.16,.2,-.5,.02,-.28,{seg:18});k.tube('plain#7d582f',[[-.7,.2,-.28],[-.62,.4,-.28],[-.38,.4,-.28],[-.3,.2,-.28]],.013,16,6);
    k.sph('plain#c4452e@0.4',.042,-.1,.055,.12);k.sph('plain#d9a53a@0.4',.04,.02,.053,.2);
  });
}
