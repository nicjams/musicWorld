// Smooth diagonal stair steps after tone mapping. Sample along, never across, the edge.
export const edges = {
  uniforms:{tDiffuse:{value:null}},
  vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  uniform sampler2D tDiffuse;
  varying vec2 uv0;
  float lightAt(vec2 uv){return dot(texture2D(tDiffuse,uv).rgb,vec3(.2126,.7152,.0722));}
  void main(){
    vec2 px=1./vec2(textureSize(tDiffuse,0));
    vec3 center=texture2D(tDiffuse,uv0).rgb;
    float a=lightAt(uv0-px), b=lightAt(uv0+vec2(px.x,-px.y));
    float c=lightAt(uv0+vec2(-px.x,px.y)), d=lightAt(uv0+px);
    vec2 tangent=vec2(a+b-c-d,b+d-a-c);
    float contrast=length(tangent);
    vec2 dir=tangent/max(.001,contrast);
    vec2 off=dir*px*.82;
    vec3 neighbors=(texture2D(tDiffuse,uv0+off).rgb+texture2D(tDiffuse,uv0-off).rgb)*.5;
    float mixAmount=.86*abs(dir.x*dir.y)*smoothstep(.08,.42,contrast);
    gl_FragColor=vec4(mix(center,neighbors,mixAmount),1.);
  }`
};
