// All distances are in model kilometres. +z is the route direction.
precision highp float;
precision highp int;
uniform highp sampler2D uNoise;
uniform highp sampler2D uElevation;
uniform highp sampler2D uLand;
uniform highp sampler2D uMirror;
uniform highp sampler2D uPine;
uniform vec2 size;
uniform vec3 eye;
uniform vec3 axisX;
uniform vec3 axisY;
uniform vec3 axisZ;
uniform vec2 fov;
uniform float course;
uniform float night;
uniform float contour;
uniform float clockTime;
uniform float reflectPass;
uniform float texel;
uniform float altitude;
uniform float quality;
uniform float photo;
const vec2 mapScale=vec2(24.,32.);
const vec2 mapMin=vec2(-12.,-5.);
const vec3 sun=vec3(-.846,.488,-.206);
const vec3 moonVector=vec3(.768,.512,.384);
const float PI=3.14159265;
const mat2 spin=mat2(.8,-.6,.6,.8);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float range01(float a,float b,float x){return sat((x-a)/(b-a));}
float quintic(float t){return t*t*t*(10.+t*(6.*t-15.));}
float hash12(vec2 p) {
 vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));
 p3+=dot(p3,p3.yzx+19.19);
 return fract((p3.x+p3.y)*p3.z);
}
vec4 noise4(vec2 p){
 vec2 f=fract(p);
 return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/512.,0.);
}
float noise(vec2 p){return noise4(p).r;}
float fbm(vec2 p){
 float x=.532*noise(p);p=spin*p*2.08;
 x+=.264*noise(p);p=spin*p*2.15;
 x+=.134*noise(p);p=spin*p*2.05;
 x+=.070*noise(p);return x;
}
float lineX(float z){
 return .55*sin(.70*(z-.15))+.28*sin(1.12*z+.6)+.086*sin(2.04*z-.2);
}
vec2 coord(vec2 p){return (p-mapMin)/mapScale;}
vec4 encodeElev(float h,float material,float ridge){
 float v=sat((h+1.)/8.)*255.;
 return vec4(floor(v)/255.,fract(v),material,ridge);
}
float readH(vec4 v){return (v.x+v.y/255.)*8.-1.;}
float heightAt(vec2 p){return readH(textureLod(uElevation,coord(p),0.));}
vec3 normalAt(vec4 e){
 vec2 q=(e.xy-.5)*2.;
 float m=dot(q,q);
 return vec3(2.*q.x,1.-m,2.*q.y)/(1.+m);
}
vec4 projectWorld(vec3 p){
 vec3 s=p-eye;
 float d=dot(s,axisZ);
 const float far=48.,near=.005;
 return vec4(dot(s,axisX)/fov.x,dot(s,axisY)/fov.y,((far+near)*d-2.*far*near)/(far-near),d);
}
vec3 through(vec2 uv){return normalize(axisZ+(2.*uv.x-1.)*axisX*fov.x+(2.*uv.y-1.)*axisY*fov.y);}
vec3 glowDir(){return normalize(vec3(-.525,.172,.968));}
vec3 airColour(vec3 ray){
 float f=pow(sat(dot(ray,glowDir())),3.);
 return mix(mix(vec3(.72,.796,.84),vec3(1.0,.819,.645),f),mix(vec3(.178,.286,.419),vec3(.256,.403,.565),f),night);
}
// Integrate localised mist. Sample short, thin layers in *world* space so parallax
// and obscuration remain consistent when the camera moves through a pocket.
float veil(vec3 rd,float d,float centre,float breadth,float scale){
 // Clip a viewing ray to the whole cloud bank. The interval is still valid
 // near the horizontal and also when the camera itself is inside the mist.
 float a=eye.y-centre;
 float halfSpan=breadth*1.96;
 float farEdge=min(d,16.);
 float lo=0.,hi=farEdge;
 if(abs(rd.y)<.0001){
  if(abs(a)>halfSpan)return 0.;
 }else{
  vec2 t=(vec2(-halfSpan,halfSpan)-a)/rd.y;
  lo=max(lo,min(t.x,t.y));hi=min(hi,max(t.x,t.y));
 }
 if(hi<=lo)return 0.;
 vec2 drift=vec2(-.007,.0015)*clockTime;
 float cloud=0.;
 vec2 k=vec2(centre*49.3,centre*81.);
 for(int i=0;i<3;i++){
  float dist=mix(lo,hi,.186+.314*float(i));
  vec2 q=(eye.xz+dist*rd.xz)*scale+drift+k;
  float shape=fbm(q+noise4(q*.87).xy*.77);
  float high=(a+dist*rd.y)/breadth+(shape-.5)*1.19;
  float shapeAlpha=smoothstep(.328,.73,shape);
  cloud+=exp(-2.24*high*high)*shapeAlpha*(1.-smoothstep(8.,16.,dist));
 }
 return cloud*.644*(1.-exp(-.98*(hi-lo)/breadth))*smoothstep(.0,.41,farEdge);
}
vec3 atmosphere(vec3 colour,vec3 dir,float d,float h){
 float a=max(.0,eye.y);
 float r=max(.0,h);
 float t=exp(-.94*r);
 float integral=abs(a-r)>.008?(exp(-.94*a)-t)/(.94*(r-a)):t;
 float mass=.026*d+.13*d*integral+.004*max(0.,d-7.)*d;
 float haze=1.-exp(-mass);
 float l=pow(sat(dot(dir,glowDir())),4.);
 vec3 mist=airColour(dir);
 vec3 mixFog=mix(mix(vec3(.365,.495,.61),vec3(.934,.67,.50),l),vec3(.09,.168,.267),night);
 vec3 air=mix(mixFog,mist,smoothstep(.25,1.,haze));
 colour=mix(colour,air,haze);
 if(reflectPass<.5){
  float v=.215*veil(dir,d,.074,.072,5.36)+.136*veil(dir,d,.49,.171,2.3)+.244*veil(dir,d,1.42,.31,1.17);
  vec3 ghost=mix(mix(vec3(.58,.70,.782),vec3(1.,.838,.627),l),vec3(.264,.34,.501),night);
  colour=mix(colour,ghost,v*(.97-.67*haze)*(1.-.65*contour));
  float beam=pow(sat(dot(dir,glowDir())),12.);
  colour+=beam*(1.-night)*(.021+.12*haze)*vec3(1.,.53,.17);
 }
 return mix(colour,mist,smoothstep(15.,30.,d));
}
float grain(vec2 pos){return (hash12(pos*1.4)-.5)*.011;}
