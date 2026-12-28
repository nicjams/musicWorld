import * as T from 'three';

// One strip batch per neck. Expand across the projected wire in drawing-buffer
// pixels so even the thinnest string covers a sample as the camera pulls away.
export function strings({model,score},day){
  const {lines,scale}=model.userData;
  const solid=model.children.find(o=>o.userData.wires);
  if(!solid)return null; // Older instruments have the strings baked into the hardware.
  const geo=new T.BufferGeometry(),xyz=[],params=[],idx=[],segments=40;
  const hits=lines.map(()=>new T.Vector3(0,0,1));
  lines.forEach(([x,z,X,Z],i)=>{
    const gauge=(lines.length===4?.0012:.00065)*(1-.72*i/(lines.length-1));
    for(let j=0;j<=segments;j++){
      const u=j/segments,k=xyz.length/3;
      for(const side of [-1,1]){
        xyz.push(x+(X-x)*u,scale*u,z+(Z-z)*u);
        params.push(side,u,i,gauge);
      }
      if(j<segments)idx.push(k,k+1,k+2,k+1,k+3,k+2);
    }
  });
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('wire',new T.Float32BufferAttribute(params,4));geo.setIndex(idx);
  geo.computeBoundingSphere();
  const resolution=new T.Vector2();
  const mat=new T.ShaderMaterial({
    uniforms:{hits:{value:hits},pixels:{value:resolution},day},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 wire;
      uniform vec3 hits[${lines.length}];
      uniform vec2 pixels;
      varying vec2 profile;
      varying float shimmer;
      void main(){
        vec3 note=hits[int(wire.z)];
        float t=clamp(wire.y/note.z,0.,1.);
        float wave=sin(3.141593*t)*note.y;
        vec3 p=position;
        p.x+=.0029*wave*sin(91.*note.x+wire.z);
        p.z+=.0013*wave*cos(78.*note.x);
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
        vec4 next=projectionMatrix*modelViewMatrix*vec4(p+vec3(0.,.012,0.),1.);
        vec2 dir=(next.xy*clip.w-clip.xy*next.w)*pixels;
        vec2 across=vec2(-dir.y,dir.x)/max(.000001,length(dir));
        float radius=wire.w*projectionMatrix[1][1]*pixels.y*.5/max(.01,clip.w);
        float dist=wire.x*(max(.43,radius)+1.);
        clip.xy+=2.*dist*clip.w*across/pixels;
        gl_Position=clip;
        profile=vec2(dist,radius);
        shimmer=wave;
      }`,
    fragmentShader:`
      varying vec2 profile;
      varying float shimmer;
      uniform float day;
      void main(){
        float r=max(.43,profile.y);
        float aa=clamp(fwidth(profile.x),.7,1.5)*.55;
        float alpha=1.-smoothstep(r-aa,r+aa,abs(profile.x));
        float sheen=exp(-4.*pow(abs(profile.x/r+.23),2.));
        vec3 steel=mix(vec3(.17,.15,.11),vec3(.96,.94,.83),sheen);
        gl_FragColor=vec4(steel*(.36+.7*day+.54*shimmer),alpha*clamp(.25+profile.y,.28,.96));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const wire=new T.Mesh(geo,mat);
  wire.onBeforeRender=r=>r.getDrawingBufferSize(resolution);
  solid.visible=false;model.add(wire);
  return {
    update(now,calm){
      for(const h of hits)h.set(0,0,1);
      if(calm)return;
      for(const e of score.known){
        const age=now-e.t;
        if(age<0||age>1.5)continue;
        for(const n of e.notes)hits[n.s].set(age,e.v*Math.exp(-4.7*age),2**(-n.f/12));
      }
    },
    dispose(){solid.visible=true;model.remove(wire);mat.dispose();geo.dispose();}
  };
}
