#version 300 es
precision highp float;
layout(location=0) in vec4 home;
layout(location=1) in vec4 style;
layout(location=2) in vec4 orbit;
uniform vec4 screen; // aspect, height in physical pixels, camera scale, principal point
uniform vec4 motion; // seconds, yaw, pitch, dispersion
uniform vec3 hues[6]; // shade, leaf, tip, ribbon, pearl, glass
uniform float uZoom, thinning;
out vec3 vLight;
out float vType;
out float vSpike;
const float TAU=6.28318530718;
mat2 rot(float a) {
  float s=sin(a),c=cos(a);
  return mat2(c,s,-s,c);
}
void main(){
  float kind=home.w,t=motion.x,seed=style.w,tag=orbit.w;
  vec3 p=home.xyz;
  float tone=style.x,r=style.y,power=style.z;
  float phi=seed*TAU;
  float wave=sin(phi*13.+t*(1.8+1.6*seed));
  float glitter=pow(max(wave,0.),12.);
  float ratio=screen.x,scale=screen.z*uZoom;
  float yaw=motion.y, tilt=motion.z;
  float m=motion.w;
  vec2 ndc; vec3 col;
  float h=screen.y;
  float dpr=h/960.;
  float mult=1.;
  float spike=0.;
  float outKind=0.;
  float zBuffer=0.;
  if(kind==11.){
    p.xz=rot(-yaw)*p.xz;p.yz=rot(tilt)*p.yz;
    float mag=scale*4.8/(4.8-p.z);
    ndc=vec2(0.,1.-2.*screen.w)+vec2(p.x/ratio,p.y)*2.*mag;
    r=2.*r*mag*h*(1.-smoothstep(0.,.23,m));
    zBuffer=-p.z/5.; outKind=4.;
    col=tone==2.?hues[5]*.22:hues[3]*.07;
    if(p.z<-.10){ ndc=vec2(4.); }
  } else if(kind==12.){
    float d=p.x;
    float u=fract(.112*t+p.y+.23)-d*.227;
    float theta=u*TAU*2.53+t*.092-yaw-.73;
    float rad=(1.-u)*1.23+.08;
    float width=.003+.117*d*d;
    float y=-1.06+u*2.20+width*p.z*cos(phi*3.)+.068*sin(theta*1.7+yaw);
    p=vec3((rad+width*sin(phi))*cos(theta),y,(rad+width*sin(phi))*sin(theta));
    p.yz=rot(tilt)*p.yz;
    zBuffer=-p.z/5.;
    float mag=scale*4.8/(4.8-p.z);
    ndc=vec2(0.,1.-2.*screen.w)+vec2(p.x/ratio,p.y)*2.*mag;
    col=mix(hues[3],hues[4],tone*tone);
    power*=smoothstep(-.12,.29,sin(theta))*.75+.21;
    power*=smoothstep(.0,.09,u)*(1.-smoothstep(.84,.99,u))*(1.-smoothstep(0.,.48,m));
    if(d==0.) {outKind=1.;r=84.;power*=5.;}
    else power*=pow(1.-d,1.16)*.89*(.82+.48*wave);
    r*=mag*h/330.;
  } else if(kind==8. || kind==9.){
    zBuffer=.93;
    // The background uses viewport rather than tree coordinates.
    ndc=p.xy;
    if(kind==8.) {
      ndc.y=fract((p.y+1.)*.5-t*(.007+.017*p.z)) *2.16-1.08;
      ndc.x+=.055*sin(t*.43+phi)+.047*sin(t*.26+ndc.y*3.);
      power*=(.51+.4*wave)*(1.-smoothstep(.69,1.,p.z)*.79);
      col=mix(hues[4],hues[3],step(.83,tone));
      outKind=2.;
    }else{
      ndc.x+=.012*sin(yaw+phi)*p.z;
      ndc.y+=.021*sin(tilt+phi)*p.z;
      power*=(.49+.36*wave+.2*glitter)*(.42+.58*p.z);
      col=mix(vec3(.34,.46,.79),hues[4],tone*.78);
      if(tag==1.) {outKind=1.;power*=.85;}
    }
    power*=kind==9.?(.32+.32*min(1.,ratio)):.73;
    r*=dpr*max(.53,min(.94,ratio));
  }else {
    bool isStar=(kind==6.||kind==10.);
    bool ball=tag>=3.;
    float glow=0.;
    float a=0.;
    float f=0.;
    if(kind==7.) {
      // Orbiting motes at the foot of the tree.
      p.xz=rot(t*.038-yaw*.27)*p.xz;
      p.y+=.005*sin(phi+t*1.5);
      float roll=sin(atan(p.z,p.x)*4.-t*1.28);
      power*=mix(.7,1.3,glitter)*(.65+.32*roll);
      power*=(1.-smoothstep(.0,.67,m))*.65;
      col=mix(hues[1],hues[3],smoothstep(.22,.76,tone));
      if(tag==1.)col=mix(hues[3],hues[4],tone*.24);
    }else{
      if(kind==0.) col=mix(mix(hues[0],hues[1],smoothstep(.07,.75,tone)),hues[2],smoothstep(.68,1.,tone));
      else if(kind==1.||kind==6.)col=mix(hues[3]*vec3(.87,.59,.41),hues[4],pow(tone,2.3)*.8);
      else if(kind==2.) col=hues[5]*(.77+.33*tone);
      else if(kind==3.) col=mix(hues[2],hues[4],.56+.42*tone);
      else col=mix(hues[3],hues[4],tone*.85);
      if(kind==4.)power*=.87+.35*wave+1.1*glitter;
      if(kind==1.&&tag==1.) {col*=vec3(1.,.83,.65);power*=1.11;r*=1.17;}
      if(kind==5.) {outKind=1.;power*=.47+.25*wave+2.06*glitter;r*=.9+.5*glitter;}
      if(kind==10.){outKind=3.;col=hues[3];power*=.83+.12*sin(t*2.25);}
      if(kind==6.)power*=.94+.41*glitter;
      if(tag==-1.) {
        p.xz=rot(-.038*t)*p.xz;
        p.y+=.043*sin(phi+t*.68);
        power*=.36+.26*wave;
        if(seed>.976) {outKind=1.;r*=10.;}
      }
      if(kind<4.)power*=.83+.16*wave+.78*glitter;

      // View-dependent highlight on the facing part of an ornament shell.
      if(ball){
        float normal=tag-3.;
        float ny=floor(normal/TAU)/150.-1.;
        float nz=sin(normal-yaw)*sqrt(max(0.,1.-ny*ny));
        float nx=cos(normal-yaw)*sqrt(max(0.,1.-ny*ny));
        float spec=pow(max(0.,-.42*nx+.57*ny+.71*nz),16.);
        power*=mix(.09,.26+.44*max(ny,0.)+.25*nz,smoothstep(-.12,.19,nz));
        if(kind==2.)power*=2.26;
        r*=1.16;
        col+=hues[4]*spec*1.92;
      }
      // Every point has a slightly different release time. Both directions
      // trace the same curve, including when the user interrupts the flight.
      a=smoothstep(0.,1.,clamp((m-seed*.145)/.855,0.,1.));
      f=4.*a*(1.-a);
      if(isStar){
        p.y-=1.067;
        p.xz=rot(-.31*sin(yaw*1.4+t*.34))*p.xz;
        p.yz=rot(-tilt*.85)*p.yz;
        p.y+=1.067;
      }else p.xz=rot(-yaw)*p.xz;
      float nearSide=p.z/max(.09,length(p.xz));
      float coverage=smoothstep(-.74,.48,nearSide);
      float density=kind==0.?mix(.066,.97,coverage):mix(.032,1.,smoothstep(-.35,.34,nearSide));
      if(tag==-1.||isStar)density=1.;
      if(kind==0.)density*=.32+.69*smoothstep(.35,1.,tone);
      if(kind==1.&&tag==0.)density*=.3;
      power*=mix(density,1.,smoothstep(0.,.49,a));
      if(kind<4.&&tag!=-1.)power*=thinning;

      // Unfurl into a rotating five-arm spiral. A broad radial impulse
      // separates the boughs mid-flight without losing the original point IDs.
      float small=min(.91,ratio/(screen.z*4.71));
      float diskScale=.97*small;
      float radius=orbit.x*diskScale;
      float angle=orbit.y-yaw+.22+.95*(1.-a);
      vec3 disk=vec3(radius*cos(angle),orbit.z*mix(.78,1.,small),radius*sin(angle));
      disk.yz=rot(.43+.51*(1.-small))*disk.yz;
      vec3 launch=vec3(cos(phi*9.2),sin(phi*5.7),sin(phi*9.2));
      vec3 dir=normalize(p+launch*.43+vec3(.0001));
      vec3 mid=mix(p,disk,a*a)+f*(dir*(.22+.35*seed)*(.37+.63*small)+launch*.095);
      mid.y=mix(p.y,disk.y,a)+f*(dir.y*.21+launch.y*.087);
      mid.xz=rot(f*(2.32+.43*seed+1.5*p.y))*mid.xz;
      p=mid;
      if(kind==10.){
        power*=1.-smoothstep(0.,.28,m)+1.58*smoothstep(.81,1.,m);
        p=mix(p,vec3(0.),smoothstep(.52,.79,m));
      }
      if(kind==6.)power*=1.-.56*a;
      if(ball)col=mix(col,hues[3],a*.43);
      if(kind==0.)col=mix(col,mix(hues[1],hues[2],tone),a*.28);
      if(kind<4.)power*=1.+f*.32;
      if(kind<4.&&glitter>.35&&seed>.963)spike=.65*glitter;
      power*=mix(1.,(.36+.52*small)*(.46+.58*smoothstep(.0,.44,orbit.x))*(1.-.94*smoothstep(1.45,2.05,orbit.x)),a);
      if(kind==1.||kind==3.)power*=1.+f*.88;
      r*=mix(1.,(.55+.33*small)*(.82+.39*seed),a);
    }
    p.yz=rot(tilt)*p.yz;
    p.xy=rot((-.18-.27*clamp(1.-ratio,0.,1.))*smoothstep(.31,.97,m))*p.xy;
    zBuffer=-p.z/5.;
    float depth=4.8-p.z;
    float persp=4.8/max(.25,depth);
    float center=mix(screen.w,.488,smoothstep(.09,.97,m));
    ndc=vec2(0.,1.-2.*center)+vec2(p.x/ratio,p.y)*2.*scale*persp;
    float sizeScale=clamp(screen.z/.34,.46,1.05)*dpr*pow(uZoom,.84);
    r*=persp*sizeScale;
    if(kind==7.) {
      power*=1.-smoothstep(1.15,2.1,p.z);
      power*=1.-smoothstep(.26,.63,-tilt);
    }else{
      power*=clamp(.86+p.z*.28,.25,1.5);
    }
    if(depth<.3)power=0.;
  }
  float pixel=max(1.48,r);
  mult=min(1.,r*r/(pixel*pixel));
  gl_Position=vec4(ndc,zBuffer,1.);
  gl_PointSize=min(pixel,720.);
  vLight=col*max(0.,power)*mult;
  vType=outKind;
  vSpike=spike;
}
