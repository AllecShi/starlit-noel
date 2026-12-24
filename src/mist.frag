#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float aspect;
// One-time sky texture. The turbulence is fixed in sky coordinates to keep
// it from swimming between frames when a phone drops to a lower resolution.
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
         mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  float v=0.,s=.5;
  for(int i=0;i<7;i++){
    v+=s*noise(p);
    p=mat2(1.66,-1.28,1.28,1.66)*p+1.77;s*=.5;
  }
  return v;
}
void main(){
  vec2 p=(uv-.5)*vec2(aspect,1.);
  float band=p.y-.39*p.x-.053*sin(p.x*6.1);
  vec2 q=vec2(p.x*2.4,band*5.2);
  float w=cloud(q-3.24),fold=cloud(q*1.9+w*2.8);
  float body=exp(-abs(band+.36*(w-.52))*7.);
  float vein=pow(cloud(q*4.+4.3*w+1.8*fold),2.);
  float mist=body*(.16+1.24*vein+1.07*pow(fold,4.));
  float dust=pow(hash(gl_FragCoord.xy),13.)*mist*.41;
  float glint=pow(hash(gl_FragCoord.yx+300.),123.)*mist;
  color=vec4(mist+dust,.76*w*w+body*fold*.38,glint,1.);
}
