#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec2 stepSize;
uniform bool up;
in vec2 uv;
out vec4 color;
void main(){
  vec2 d=stepSize;
  vec3 sum=texture(image,uv+vec2(-d.x,d.y)).rgb+
           texture(image,uv+vec2(d.x,-d.y)).rgb+
           texture(image,uv-d).rgb+texture(image,uv+d).rgb;
  if(up){
    sum+=4.*texture(image,uv).rgb;
    sum+=2.*(texture(image,uv+vec2(0.,d.y)).rgb+texture(image,uv-vec2(0.,d.y)).rgb
        +texture(image,uv-vec2(d.x,0.)).rgb+texture(image,uv+vec2(d.x,0.)).rgb);
    sum*=.052;
  }else sum*=.25;
  color=vec4(sum,1.);
}
