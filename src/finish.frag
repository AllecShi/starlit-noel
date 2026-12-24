#version 300 es
precision highp float;
uniform sampler2D scene;
uniform sampler2D bloom;
uniform sampler2D sky;
uniform vec3 hues[6];
uniform vec4 lens; // aspect, foot, opacity of ground effects, scale
uniform float t;
uniform float intensity;
in vec2 uv;
out vec4 color;
float noise(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
void main(){
  vec2 p=(uv-.5)*vec2(lens.x,1.);
  vec3 cloud=texture(sky,uv).rgb;
  vec3 space=mix(vec3(.003,.010,.034),hues[0]*.26,.16);
  space+=hues[1]*.03*cloud.y;
  space+=mix(vec3(.034,.087,.218),hues[1]*.134,.24)*pow(cloud.r,1.41);
  space+=vec3(.043,.062,.11)*cloud.b;
  space+=hues[1]*.018*exp(-dot(p,p)*7.9);
  float falloff=clamp(1.16-.84*length(uv-.5),.47,1.);
  float y=uv.y-lens.y;
  float footX=p.x/(.001+lens.w);
  float ground=exp(-abs(y)*19.-footX*footX*.66)*lens.z;
  space+=mix(hues[1]*.028,hues[3]*.047,exp(-footX*footX*3.3))*ground;
  space*=falloff;
  vec3 light=texture(scene,uv).rgb;
  vec3 blur=texture(bloom,uv).rgb;
  if(y<0.&&lens.z>.0){
    float wave=.004*sin(651.*y+t*.81+5.*p.x)+.003*cos(347.*y-t*1.04+5.*p.x);
    vec2 refl=vec2(uv.x+wave/lens.x,lens.y-y*1.64+wave*.52);
    vec3 mir=texture(bloom,clamp(refl,0.,1.)).rgb;
    float fade=smoothstep(.0,.058,-y)*exp(y*11.)*lens.z;
    space+=mir*.17*fade*(.77+wave*31.);
  }
  vec3 raw=(light+blur*.54)*intensity;
  raw+=space;
  // Filmic highlights retain gold in the fringes, with a white central spark.
  vec3 film=1.-exp(-raw*1.17);
  film=pow(max(film,vec3(.0)),vec3(.795));
  film+=vec3(.021,.036,.047)*smoothstep(.95,4.,max(raw.r,max(raw.g,raw.b)));
  film+=(noise(gl_FragCoord.xy)-.5)*.008;
  color=vec4(film,1.);
}
