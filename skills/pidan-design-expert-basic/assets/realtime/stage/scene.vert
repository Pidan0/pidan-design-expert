#version 300 es
precision highp float;
layout(location=0) in vec3 at;
layout(location=1) in vec2 coords;
layout(location=2) in vec4 attr;
uniform vec3 eye,axisX,axisY,axisZ;
uniform vec2 fov,screen,wingPos,wingAxis;
uniform vec4 cue;
out vec2 uv;
out vec3 P;
flat out vec4 M;
out float fade;
void main(){
 float tm=cue.x;
 P=at;M=attr;uv=coords;fade=1.;
 if(attr.x==3.){
  P.x=attr.y*(wingPos.x+at.x*wingAxis.x);
  P.y=at.y+4.42;P.z=wingPos.y+at.x*wingAxis.y;
 }
 if(attr.x==6.){
  float n=abs(attr.y),s=sign(attr.y),b=attr.z;
  float arc=sin(tm*1.12+n*.29),phase=cue.z;
  vec3 end=vec3(0.);
  float rad=1.;
  if(b==0.){
   end=vec3(s*(at.x*s+(-4.+n*1.84)+phase*8.+arc*3.1),16.+n*.72,-6.+n*1.8);
   rad=.8+n*.10;
  }else if(b==1.){
   end=vec3(s*(n*.36+phase*6.2+arc*1.1),14.,1.8+sin(tm+n*1.1)*4.);
   rad=1.16;
  }else if(b==2.){
   end=vec3(s*(-1.82+n*1.19+sin(tm*.73+n*.2)*5.+phase*10.),-.55,4.6+cos(tm*.84+n*.34)*4.8);
   rad=1.32;
  }else{
   end=vec3(.21*attr.y,-.08,1.03);rad=.42+abs(attr.y)*.53;
  }
  float u=coords.y;
  vec3 across=normalize(cross(end-at,eye-at));
  float radius=mix(.055,rad*cue.y,u);
  P=mix(at,end,u)+across*(2.*coords.x-1.)*radius;
  uv=vec2((2.*coords.x-1.)*radius,u);fade=radius;
 }
 if(attr.x==7.)P+=((coords.x-.5)*axisX+(coords.y-.5)*axisY)*attr.y;
 vec3 V=P-eye;
 float z=dot(V,axisZ);
 gl_Position=vec4(vec2(dot(V,axisX),dot(V,axisY))/fov,z*1.00625-1.,z);
 gl_PointSize=1.;
 if(attr.x==8.){
  float size=attr.y*screen.y/(2.*fov.y*max(z,.01));
  gl_PointSize=clamp(size,1.,96.);
  fade=clamp(size,0.,1.);
 }
}
