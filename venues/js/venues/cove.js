import * as T from 'three';
import {heavens,ground,grass,flowers,water,boulders,specks,birds,ember,rug,boards,garland,limb,PEBBLES} from '../wild.js';
import {rng} from '../tex.js';

// A shelving beach between two headlands. The sea is toward -z.
const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
function height(x,z){
  const sea=-3.4*step(-5.2,-34,z),dune=step(7,26,z)*(3.4+1.5*Math.sin(x*.19+1)+1.1*Math.sin(x*.11-z*.17));
  const side=Math.abs(x)+2.6*Math.sin(z*.19)+1.7*Math.sin(z*.43+x*.02),cliff=step(17,24,side)*step(-47,-30,z)*(8.5+2.2*Math.sin(z*.13)+.05*side);
  return sea*(1-step(17,22,side)*step(-47,-34,z))+dune*(1-step(17,24,side)*.6)+cliff+.05*Math.sin(x*1.3+z*.4)*step(6,9,Math.hypot(x,z+2.5));
}
const land=`
float land(vec2 p){
  float sea=-3.4*(1.-smoothstep(-34.,-5.2,p.y)),dune=smoothstep(7.,26.,p.y)*(3.4+1.5*sin(p.x*.19+1.)+1.1*sin(p.x*.11-p.y*.17));
  float side=abs(p.x)+2.6*sin(p.y*.19)+1.7*sin(p.y*.43+p.x*.02),cliff=smoothstep(17.,24.,side)*smoothstep(-47.,-30.,p.y)*(8.5+2.2*sin(p.y*.13)+.05*side);
  return sea*(1.-smoothstep(17.,22.,side)*smoothstep(-47.,-34.,p.y))+dune*(1.-smoothstep(17.,24.,side)*.6)+cliff+.05*sin(p.x*1.3+p.y*.4)*smoothstep(6.,9.,length(p+vec2(0.,2.5)));
}`;
const LEVEL=-.42;

export default {
  id:'cove',name:'Tern Cove',group:'wild',short:'Ambient · Slack Tide',
  place:'A driftwood deck at the turn of the tide',music:'jam',day:.57,haze:0,
  blurb:'Early light, low water, terns over the stacks. The band plays on boards the sea brought in, and lets its phrases rise and draw back with the waves.',
  ac:{rt:[1.3,1.0,.7],v:26000,near:8,wet:.4},
  facts:[['Resident band','Slack Tide'],['Stage','Driftwood, above the tide line']],
  seats:[[.75,-2.95,-.1],[-2.55,-2.35,.26],[-.85,-1.5,.09],[2.4,-1.75,-.28]],
  views:[
    {name:'On the sand',at:[0,1.42,5.6],look:[0,1.35,-3],fov:60},
    {name:'At the water',at:[7.4,1.6,-7.4],look:[-9,1.6,-24],fov:66},
    {name:'From the dunes',at:[-7,4,18],look:[1,1.4,-8],fov:50},
    {name:'On the deck',at:[3.2,1.83,-4],look:[-2,1.3,-.6],fov:76}
  ],
  build(k){
    const r=rng(1492);
    k.limit=60;k.reach=14;k.cap=0;
    k.key={w:74,d:74,cz:-4,E:5,color:'#ffdcb0'};
    k.wash={y:6,z:4,w:3,back:-5,E:.16,aud:6,ay:5,aw:4,Ea:.08};
    k.amb={sky:'#e6ecf6',ground:'#d8c4a2',dark:.32,lit:3.9};
    k.fog=['#141e2c',.0075];k.fogDay='#d8d5cf';k.bloom=.55;k.exposure=.95;
    heavens(k,{sun:[-.3,0,-1],zenith:'#4d86bd',horizon:'#e3d9cd',glow:'#ff9f62',cloud:.8,dark:'#15203a',
      ridges:[[.012,'#7d93a3']],rough:.4});
    ground(k,{land,f:height,soil:`
      vec2 p=w.xz; ${PEBBLES(4.2,'.17,.18,.19','.52,.48,.42')}
      float a=fbm(p*.6),g=vn(p*31.),lines=.5+.5*sin(p.y*7.+3.*fbm(p*.5)+sin(p.x*.7));
      vec3 sand=mix(vec3(.60,.45,.28),vec3(.76,.61,.41),a)*(.88+.2*g)*(.93+.09*lines);
      float tide=smoothstep(${(LEVEL+.34).toFixed(2)},${(LEVEL+.02).toFixed(2)},w.y+.09*sin(p.x*.8)+.1*(a-.5));
      sand=mix(sand,sand*vec3(.46,.45,.46),tide);
      float line=smoothstep(.62,.72,fbm(p*vec2(.8,1.5)+4.))*smoothstep(-6.,-6.8,p.y)*smoothstep(-9.5,-7.6,p.y);
      vec3 c=mix(sand,pebble*mix(1.,.6,tide),line);
      // Headlands: tilted beds of slate and ochre, green on top.
      float bed=fbm(vec2((w.y+.22*w.x+.12*w.z)*1.9,.3*(w.x+w.z))),steep=smoothstep(.86,.6,n.y);
      vec3 rock=mix(vec3(.17,.16,.16),vec3(.46,.37,.27),smoothstep(.3,.68,bed))*(.75+.45*vn(w.xy*3.+w.z*2.));
      rock*=mix(.5,1.,smoothstep(${(LEVEL).toFixed(2)},${(LEVEL+1).toFixed(2)},w.y));
      vec3 turfy=mix(vec3(.17,.25,.07),vec3(.36,.34,.13),fbm(p*.4));
      c=mix(c,turfy,smoothstep(2.2,3.8,w.y)*.85); c=mix(c,rock,steep*smoothstep(-.6,.4,abs(p.x)-13.));
      vec2 q2=abs(p-vec2(0.,-2.5))-vec2(4.3,2.5); c*=mix(.42,1.,smoothstep(-.1,.8,length(max(q2,0.))));
      return c;`});

    const sea=new T.PlaneGeometry(900,440,150,150).rotateX(-Math.PI/2).translate(0,0,-222),P=sea.attributes.position;
    // Finer waves near the shore.
    for(let i=0;i<P.count;i++){const t=(-2-P.getZ(i))/440;P.setZ(i,-2-440*t**2.2);const s=P.getX(i)/450;P.setX(i,450*s*(.25+.75*s*s));}
    water(k,sea,{land,y:LEVEL,deep:'#12424f',shallow:'#5f9c94',bank:'#6b675c',banks:.12,flow:[.08,.2],scale:.62,amp:1.15,swell:.05,foam:1.25,shore:3.2,swash:1.1,glint:.8,fog:.0042,clear:1.8});

    // Sea stacks, the fallen blocks round them, and boulders at the foot of the headlands.
    boulders(k,[
      [-15,-2.6,-37,4.6,1.95],[-20.5,-2.6,-41,3.4,2.6],[-9.6,-2.8,-46,2.3,1.9],[13.5,-2.6,-44,3.9,2.35],[19,-2.5,-39,3.1,1.5],[7.6,-2.9,-55,2.1,2.9],[-29,-2.6,-50,5.4,1.7],[31,-2.6,-54,6.2,1.9]
    ],{tone:'#8f7d67',dark:'#3d3833',moss:'#6f7a3c',cover:.95,wet:.35,seed:7,sharp:.2});
    const blocks=[];
    for(let i=0;i<70;i++){const s=r()<.5?-1:1,z=-30+r()*32,x=s*(12.5+r()*5.5),q=.16+.9*r()**2.6;if(height(x,z)>.9)continue;blocks.push([x,height(x,z)+q*.1,z,q,.68]);}
    for(const [x,z,q] of [[-7.4,-9.6,.62],[-8.6,-10.4,.95],[-6.3,-10.6,.4],[8.8,-10,.8],[10.2,-11.2,1.15],[7.7,-11.4,.42],[-3.2,-13.6,.5],[4.6,-15,.7]])blocks.push([x,height(x,z)+q*.08,z,q,.66]);
    boulders(k,blocks,{tone:'#847a6d',dark:'#38352f',moss:'#4e5e35',cover:.55,wet:-.12,seed:3});

    // Marram on the dunes and the cliff tops, thrift where it can hold on.
    const turf=`float y=land(p),sl=abs(land(p+vec2(.5,0.))-y)+abs(land(p+vec2(0.,.5))-y); float s=smoothstep(.62,.34,sl)*smoothstep(.55,1.5,y)*smoothstep(.34,.52,fbm(p*.35+2.)+.12*smoothstep(1.5,4.,y)); return s*(.42+.35*fbm(p*.5));`;
    grass(k,{land,turf,lawn:`return mix(vec3(.24,.30,.10),vec3(.55,.49,.24),fbm(p*.3+5.));`,layers:[[30,46000,.012],[84,42000,.045]],lean:.75});
    const pick=(n,h,s,colors,test)=>{const L=[];for(let i=0;i<n*4&&L.length<n;i++){const x=r()*60-30,z=r()*46-16,y=height(x,z);if(!test(x,z,y))continue;L.push([x,y-.02,z,h[0]+h[1]*r(),s,colors[Math.floor(r()*colors.length)]]);}return L;};
    flowers(k,'aster',pick(420,[.12,.12],.05,['#ef8fb4','#f2a9c2','#e27aa6'],(x,z,y)=>y>1.1&&Math.abs(height(x+.5,z)-y)<.25&&Math.sin(x*.9)+Math.cos(z*.8)>.5),{stem:'#75904e'});
    flowers(k,'plume',pick(900,[.62,.35],.055,['#dfcf9c','#cfbd86'],(x,z,y)=>y>.7&&Math.abs(height(x+.5,z)-y)<.3),{stem:'#9a9a57'});
    // A few tufts have seeded themselves round the deck.
    const tufts=[];for(const [cx,cz,n] of [[-5.3,.7,46],[5.4,.5,50],[-5,-5.6,30],[5.6,-4.4,34],[-4.4,1.9,18],[7.4,3.2,30]])for(let i=0;i<n;i++){const a=r()*6.283,d=.75*Math.sqrt(r()),x=cx+d*Math.cos(a),z=cz+d*Math.sin(a);if(Math.abs(x)<4.45&&z<.1&&z>-5.1)continue;tufts.push([x,height(x,z)-.03,z,.34+.4*r(),.036,['#dfcf9c','#c9bb80'][i%2]]);}
    flowers(k,'plume',tufts,{stem:'#a3a45e'});flowers(k,'aster',tufts.filter((_,i)=>i%4===0).map(([x,y,z])=>[x+.12,y,z+.1,.13+.09*r(),.045,'#f093b8']),{stem:'#7f9a58'});

    // What the tide left: logs, a net float or two, shells.
    const log='bark#b3a898';
    for(const [a,b,R] of [[[-9.2,.14,2.6],[-6.4,.12,4.4],.15],[[5.2,.13,3.1],[8.1,.2,1.5],.17],[[8.9,.05,-5.6],[6.2,.08,-6.6],.11],[[-9.4,.15,-3.3],[-7,.1,-4.9],.13]])
      {const m=a.map((v,i)=>(v+b[i])/2+(i===1?.05:.12));limb(k,log,[a,m,b],R,R*.6,9,.05);limb(k,log,[m,[m[0]+.3,m[1]+.42,m[2]-.2]],R*.4,R*.12,6);}
    for(let i=0;i<120;i++){const x=(r()-.5)*15,z=1.2+r()*3.6-(i%4?0:10);if(Math.abs(x)<4.6&&z<.4&&z>-5.3)continue;k.sph(['plain#f3e4d3@0.4','plain#e8b9a0@0.4','plain#cfc3b8@0.4'][i%3],.018+.02*r(),x,height(x,z)+.006,z,{seg:8,s:[1,.45,.8],ry:r()*6});}
    boat(k,-2.95,1.75);
    for(const [x,z,c] of [[-5.5,1.2,'#3f8f86'],[5.9,1.1,'#c9763e'],[6.25,1.35,'#4a7fa0']])k.sph(`plain${c}@0.15^0.1`,.15,x,.14,z,{seg:18});

    birds(k,[[-9,9.5,-30,7,1,'#f7f7f4'],[-13,12,-38,9,1.05,'#f7f7f4'],[5,8,-26,6,.95,'#f7f7f4'],[14,13,-42,11,1.1,'#eef1f2'],[-2,15,-48,14,1.1,'#f7f7f4'],[9,6.4,-19,5,.9,'#f7f7f4'],[-17,7,-24,6,.95,'#eef1f2']]);
    specks(k,260,[-14,14,.1,3.4,-16,4],{size:.012,gain:.35,drift:.5,color:'#e8f4ff'});

    // The deck, bleached and uneven, with leaning posts, rope and glass-float lanterns.
    boards(k,{w:8.6,d:5,y:.24,tones:['grain#b8ab98','grain#a89a86','grain#c6b9a4','grain#9b8f80'],edge:'grain#8d8172',seed:4,ragged:.34});
    rug(k,{colours:['#4f8791','#1f4654','#e9dcc0','#a9cfc6','#d98f62'],motif:'wave'});
    const glass=[ember(k,'#8fe0cf',{day:.5,night:1.9}),ember(k,'#ffc98a',{day:.55,night:2.4}),ember(k,'#8fc4ef',{day:.5,night:1.9})],bulb=ember(k,'#ffe0b0',{day:.6,night:4.6});
    const tops=[];
    for(const [x,z,lx,h] of [[-4.15,-4.85,-.18,3.15],[4.2,-4.75,.2,2.95],[-4.3,-.15,-.12,1.02],[4.3,-.2,.1,1.1]]){
      limb(k,log,[[x,.0,z],[x+lx*.35,h*.5,z+.05],[x+lx,h,z-.04]],.075,.05,8,.02);tops.push([x+lx,h,z-.04]);
      if(h>2)k.house(x*.7,2.4,z+1,.8,3,'#ffc890',1);
    }
    k.house(0,2.6,1.7,.4,3,'#ffd9b0',1);
    garland(k,tops[0],tops[1],.42,17,bulb,.028);
    for(let i=0;i<5;i++){const t=(i+1)/6,x=tops[0][0]+(tops[1][0]-tops[0][0])*t,y=3.05-.42*4*t*(1-t),R=.1+.035*(i%2);k.bar('plain#5c5040',[x,y,-4.8],[x,y-.28,-4.8],.005);k.sph(glass[i%3],R,x,y-.28-R,-4.8,{seg:18});}
    for(const [a,b] of [[2,0],[3,1]]){const p=tops[a],q=[tops[b][0],1.0,tops[b][2]];k.tube('plain#a08a68',[p,[(p[0]+q[0])/2,.74,(p[2]+q[2])/2],q],.017,20,6);}
    for(const i of [2,3])k.sph(glass[1],.1,tops[i][0],tops[i][1]+.1,tops[i][2],{seg:16});
  }
};

// A small clinker rowing boat, drawn up on the sand and leaning on its keel.
function boat(k,x,z){
  const L=2.5,paint=['#2f6f7c','#2f6f7c','#e9e0cc','#c4572f'],lie=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,.5,.2,'YXZ')).setPosition(x,.0,z);
  const at=(t,q,side)=>{const u=2*t-1,b=.52*(1-Math.abs(u)**2.6*(u>0?1:.45)),h=.44+.13*u*u,y=.03+h*q**1.5;return [side*b*Math.sin(Math.min(1.45,q*1.5))/Math.sin(1.45),y,u*L/2*(1+.05*q)];};
  k.frame=lie;
  for(const side of [-1,1])for(let j=0;j<4;j++){const A=[],B=[],q0=j/4,q1=(j+1.12)/4;for(let i=0;i<=18;i++){const a=at(i/18,q0,side),b=at(i/18,Math.min(1,q1),side);b[0]+=side*.012;A.push(a);B.push(b);}k.strip(`grain${paint[j]}`,side>0?B:A,side>0?A:B,{smooth:true});}
  for(const side of [-1,1])k.tube('grain#8a6a48',Array.from({length:13},(_,i)=>{const p=at(i/12,1,side);p[1]+=.01;return p;}),.022,30,6);
  k.tube('grain#7a5c3e',Array.from({length:9},(_,i)=>{const p=at(i/8,0,1);return [0,p[1]-.02,p[2]];}),.025,16,6);
  for(const t of [.3,.55,.8]){const w=at(t,.72,1);k.box('grain#a5835c',2*w[0]-.02,.03,.2,0,w[1],w[2]);}
  k.box('grain#a5835c',.5,.3,.03,0,.24,-L/2+.06);
  for(const s of [-1,1])k.bar('grain#c9a877',[s*.16,.42,-1],[s*.24,.44,1.2],.018);
  for(let i=0;i<5;i++)k.tube('plain#c9b083',Array.from({length:13},(_,j)=>{const a=j/12*6.283;return [.12*Math.cos(a)*(1+.03*i),.32+.022*i,.62+.12*Math.sin(a)*(1+.03*i)];}),.012,24,5);
  k.frame=null;
}
