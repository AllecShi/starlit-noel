#version 300 es
precision highp float;
in vec3 vLight;
in float vType;
in float vSpike;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  if(d>=1.)discard;
  float k=0.;
  if(vType==4.) {
    k=.21+.35*d+.54*max(0.,-p.y);
  } else if(vType==0.) {
    float f=1.-d;k=f*f*(1.1+.45*vSpike);
  }else if(vType==2.) {
    k=.46*exp(-4.7*d)+.09*(1.-d);
  }else{
    vec2 q=abs(p);
    float edge=1.-sqrt(d);
    float axis=exp(-min(q.x,q.y)*(vType==3.?235.:64.));
    float diag=exp(-abs(q.x-q.y)*83.);
    k=exp(-94.*d)+.21*exp(-13.*d);
    k+=(axis+.38*diag)*edge*edge;
    if(vType==3.) {
      float angle=atan(p.y,p.x);
      float rays=pow(.5+.5*cos(angle*34.+1.9*sin(angle*13.)),6.);
      k=exp(-320.*d)*2.37+.34*exp(-10.*d)
          +edge*edge*(axis*1.49+diag*.25+rays*.18);
    }
  }
  color=vec4(vLight*k,1.);
}
