import * as T from 'three';
import {dress,shade} from './materials.js';
import {strings} from './strings.js';

function air(day,time,calm){
  const group=new T.Group();
  const uniforms={day,time:calm?{value:0}:time};
  const points=new Float32Array(3*580);
  let seed=813;
  for(let i=0;i<points.length;i++)points[i]=(seed=seed*16807%2147483647)/2147483647;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  const motes=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float day,time;
      varying float strength;
      void main(){
        vec3 p=position*vec3(8.,3.9,6.6)-vec3(4.,0.,4.36);
        p.x+=.09*sin(time*.32+11.*p.z);
        p.y+=.13*sin(time*.47+p.x*7.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(6./max(.1,-mv.z),1.5,4.);
        float height=p.y+.72*(p.z+4.51);
        strength=day*day*.37*(1.-smoothstep(3.7,4.4,height))*smoothstep(.25,1.,-mv.z);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        float a=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.84,.51,a*strength);
      }`
  }));
  motes.frustumCulled=false;
  group.add(motes);
  // Broad translucent shafts run from the upper panes down to the floor.
  const beam=new T.Mesh(new T.PlaneGeometry(8.55,4.3),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        vec3 p=vec3(position.x,3.86,-4.37)+vec3(2.94,-3.72,5.16)*(1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float day;
      void main(){
        float x=v.x*8.-4.;
        float width=.32+.12*(1.-v.y);
        float pane=1.-smoothstep(.025,width,abs(fract(x)-.5));
        float fade=smoothstep(0.,.64,v.y)*(1.-smoothstep(.82,1.,v.y));
        float a=.095*day*day*pane*fade*(1.-smoothstep(-1.,3.9,x));
        gl_FragColor=vec4(1.,.73,.36,a);
      }`
  }));
  beam.frustumCulled=false;
  group.add(beam);
  return group;
}

// A soft occlusion footprint under the two shoes and their immediate surroundings.
// Positions are body-local so side-facing and seated rigs stay aligned.
function contact(body){
  const feet={value:[new T.Vector2(),new T.Vector2()]};
  const mat=new T.ShaderMaterial({
    uniforms:{feet},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local;
      void main(){
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 local;
      uniform vec2 feet[2];
      void main(){
        float a=.24*exp(-7.*dot(local,local));
        for(int i=0;i<2;i++){
          vec2 d=(local-feet[i])*vec2(8.,5.);
          a+=.41*exp(-dot(d,d));
        }
        gl_FragColor=vec4(.015,.006,.009,a);
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2.,2.),mat);
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.008;
  body.group.add(mesh);
  return {
    update(){
      const l=body.limb.L.shoe.position,r=body.limb.R.shoe.position;
      feet.value[0].set(l.x,-l.z);feet.value[1].set(r.x,-r.z);
    },
    dispose(){body.group.remove(mesh);mesh.geometry.dispose();mat.dispose();}
  };
}

export function garden(k,calm){
  // Previous room builds do not expose the window. Check before changing any materials.
  if(!k.gardenView?.material||!k.u?.uDay||!k.u.uT)return null;
  const day=k.u.uDay, undo=[],originalAmb=k.amb,originalKey=k.key;
  k.amb={sky:'#fff0ce',ground:'#be8775',dark:.44,lit:1.06};
  k.key={...k.key,E:2.35,color:'#ffd19b',source:[-2.37,3.06,-4.36]};
  const atmosphere=air(day,k.u.uT,calm);
  k.group.add(atmosphere);
  for(const [label,material] of k.mats){
    const kind=label.startsWith('wood#')?'wood':label==='plain#4f2830'?'rug':
      label.startsWith('plaster#')?'plaster':null;
    if(kind)undo.push(shade(material,kind,day));
  }
  const sky=k.gardenView.material;
  const original=sky.onBeforeCompile;
  sky.onBeforeCompile=s=>{
    s.uniforms.ggDay=day;
    s.fragmentShader='uniform float ggDay;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float radius=length((vMapUv-vec2(.195,.761))*vec2(2.16,1.));
      float glow=exp(-5.1*radius);
      diffuseColor.rgb*=mix(vec3(.045,.081,.155),vec3(.94,1.,1.02),ggDay);
      diffuseColor.rgb+=vec3(1.,.65,.26)*ggDay*(1.4*glow+2.*(1.-smoothstep(.046,.051,radius)));
    `);
  };
  sky.needsUpdate=true;
  return {
    apply(fig){
      const restore=dress(fig,day);
      let shadow,wire;
      try{
        shadow=contact(fig.body);
        if(fig.prop.strings)wire=strings(fig.prop.strings,day);
      }catch(error){
        shadow?.dispose();restore();throw error;
      }
      return {
        update(now,reduced){shadow.update();wire?.update(now,reduced);},
        dispose(){shadow.dispose();wire?.dispose();restore();}
      };
    },
    dispose(){
      for(const revert of undo)revert();
      sky.onBeforeCompile=original;sky.needsUpdate=true;
      k.amb=originalAmb;k.key=originalKey;
      k.group.remove(atmosphere);
      for(const o of atmosphere.children){o.geometry.dispose();o.material.dispose();}
    }
  };
}
