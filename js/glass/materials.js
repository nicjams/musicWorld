// Small additions to Three's physical lighting. Keep shadows, maps, skinning,
// environment lighting and the venue tone mapper intact.
import * as T from 'three';

const common = `
varying vec3 ggLocal;
varying vec3 ggWorld;
uniform float ggDay;
float ggHash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float ggNoise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(ggHash(i),ggHash(i+vec2(1,0)),f.x),
             mix(ggHash(i+vec2(0,1)),ggHash(i+1.),f.x),f.y);
}
float ggGrain(vec2 p){
  float phase=p.y*155.+9.*ggNoise(p*vec2(1.7,6.))+1.6*sin(p.x*3.+p.y*12.);
  float fine=1.-smoothstep(.6,3.,fwidth(phase));
  return .65*ggNoise(p*vec2(3.,35.))+.35*(.5+.5*sin(phase)*fine);
}
// Back-project onto the actual window at z=-4.51, including the two transoms.
float ggWindow(vec3 p){
  float depth=max(0.,p.z+4.51);
  vec2 q=p.xy+vec2(-.57,.72)*depth;
  float pen=.015+.024*depth;
  float x=abs(fract(q.x/1.081+.5)-.5)*1.081;
  float y=min(abs(q.y-3.208),abs(q.y-4.37));
  return smoothstep(.046-pen,.046+pen,min(x,y))*
    (1.-smoothstep(4.25,4.42,abs(q.x)))*(1.-smoothstep(4.08,4.42,q.y))*
    smoothstep(.28,.49,q.y);
}
`;
const color = {
  wood:`
    vec2 timber=abs(ggWorld.x)>4.48?ggWorld.zy:ggWorld.xz;
    if(ggWorld.z < -4.4)timber=ggWorld.yx;
    float grain=ggGrain(timber);
    diffuseColor.rgb*=vec3(1.04,.94,.82)*(.74+.54*grain);
  `,
  rug:`
    vec2 p=ggWorld.xz+vec2(0.,2.35);
    vec2 cell=abs(fract(p/.72+.5)-.5);
    float diamond=cell.x+cell.y;
    float band=min(2.83-abs(p.x),1.79-abs(p.y));
    float dist=min(abs(diamond-.36),abs(diamond-.27));
    float aa=clamp(fwidth(diamond),.002,.08);
    float motif=1.-smoothstep(.009,.009+aa,dist);
    float trim=1.-smoothstep(.008,.016,abs(band-.21));
    float stitch=sin(ggWorld.x*620.)*sin(ggWorld.z*680.)*(1.-smoothstep(.001,.006,length(fwidth(p))));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.18,.059),.26*motif+.54*trim);
    diffuseColor.rgb*=.9+.19*ggNoise(p*58.)+.10*stitch;
  `,
  plaster:`diffuseColor.rgb*=.925+.13*ggNoise(ggWorld.xy*9.+ggWorld.zy*5.);`,
  lacquer:`
    float grain=ggGrain(ggLocal.yx*3.);
    diffuseColor.rgb*=.8+.41*grain;
    diffuseColor.rgb*=1.0-.35*smoothstep(.065,.17,length((ggLocal.xy-vec2(0.,.067))*vec2(1.,.68)));
  `,
  chrome:`diffuseColor.rgb*=vec3(1.04,1.,.93);`,
  keys:`
    float dark=1.-smoothstep(.04,.17,dot(diffuseColor.rgb,vec3(.333)));
    diffuseColor.rgb*=mix(vec3(1.,.985,.91),vec3(.81+.37*ggNoise(ggLocal.xy*240.)),dark);
  `,
  player:`
    float skin=1.-smoothstep(.035,.13,distance(diffuseColor.rgb,ggSkin));
    float weave=sin(ggLocal.x*530.)*sin(ggLocal.y*480.);
    diffuseColor.rgb*=1.+.055*(1.-skin)*weave*(1.-smoothstep(.001,.005,length(fwidth(ggLocal))));
  `
};
const light = `
  vec3 ggN=normalize(inverseTransformDirection(normal,viewMatrix));
  vec3 ggV=normalize(cameraPosition-ggWorld);
  float ggRim=pow(1.-clamp(dot(ggV,ggN),0.,1.),3.);
  vec3 ggSun=normalize(vec3(-.57,.72,-1.));
  float ggGlow=ggDay*ggDay*ggWindow(ggWorld);
  float ggDirect=max(dot(ggN,ggSun),0.);
  vec3 ggGold=vec3(1.,.64,.31);
  outgoingLight+=ggGlow*ggGold*diffuseColor.rgb*ggDirect*1.72;
`;
const finish={
  player:`
    float wrap=smoothstep(-.48,.85,dot(ggN,ggSun));
    vec3 bounce=mix(vec3(.93,.47,.29),vec3(.69,.85,1.),.5+.5*ggN.y);
    outgoingLight+=ggDay*(diffuseColor.rgb*bounce*(.1+.23*wrap)+
      ggGold*ggRim*(.05+.34*wrap)+skin*vec3(.083,.031,.014)*(.4+wrap));
  `,
  wood:`
    outgoingLight+=ggGlow*ggGold*.088*max(0.,ggN.y);
  `,
  rug:`outgoingLight+=ggGlow*ggGold*.046;`,
  plaster:``,
};
const glint=`
  // Soft boxes and mullions reflected in clear coat and polished hardware.
  vec3 refl=reflect(-ggV,ggN);
  vec2 panel=refl.xy/max(.15,abs(refl.z));
  float soft=.025+min(.22,length(fwidth(panel)));
  float sky=(1.-smoothstep(.5,.5+soft,abs(panel.y-.22)))*
    (1.-smoothstep(.92,.92+soft,abs(panel.x)));
  float bars=smoothstep(.014,.014+soft,abs(fract(panel.x*4.+.5)-.5));
  float stripe=pow(max(0.,dot(refl,normalize(vec3(.42,.8,.2)))),24.);
  outgoingLight+=ggDay*ggPolish*(vec3(.9,.91,.8)*sky*bars*(.065+.38*ggRim)+
      ggGold*(.47*stripe+.24*ggRim));
`;
export function shade(mat,kind,day,skin){
  const old=mat.onBeforeCompile, key=mat.customProgramCacheKey, prev=key.call(mat);
  mat.customProgramCacheKey=()=>prev+'-glass-3-'+kind;
  mat.onBeforeCompile=function(s,r){
    old.call(this,s,r);
    s.uniforms.ggDay=day;
    s.uniforms.ggSkin={value:skin};
    s.vertexShader='varying vec3 ggLocal; varying vec3 ggWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      ggLocal=transformed;
      ggWorld=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
    `);
    const polish={chrome:1.,lacquer:.68,keys:.17}[kind];
    s.fragmentShader=common+'uniform vec3 ggSkin;\n'+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+color[kind])
      .replace('#include <opaque_fragment>',light+(polish?'float ggPolish='+polish.toFixed(2)+';'+glint:finish[kind])+'\n#include <opaque_fragment>');
  };
  mat.needsUpdate=true;
  return ()=>{mat.onBeforeCompile=old;mat.customProgramCacheKey=key;mat.needsUpdate=true;};
}

// Many props are cached across bands. Clone only the materials that receive
// a finish, share each clone within one player and restore originals on exit.
export function dress(fig,day){
  const originals=[],copies=new Map();
  const skin=new T.Color(fig.body.o.skin);
  fig.group.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material))return;
    const m=o.material;
    if(!m.isMeshStandardMaterial||m.transparent||o.userData.wires)return;
    const kind=o.userData.performer?'player':m.isMeshPhysicalMaterial&&m.clearcoat?'lacquer':
      m.metalness>.32?'chrome':'keys';
    let copy=copies.get(m);
    if(!copy){
      copy=m.clone();
      shade(copy,kind,day,skin);
      copies.set(m,copy);
    }
    originals.push([o,m]);
  });
  for(const [o,m] of originals)o.material=copies.get(m);
  return ()=>{for(const [o,m] of originals)o.material=m;for(const m of copies.values())m.dispose();};
}
