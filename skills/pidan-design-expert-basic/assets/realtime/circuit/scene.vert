#version 300 es
precision highp float;
layout(location=0)in vec3 point;
layout(location=1)in vec3 normal;
layout(location=2)in vec2 textureUV;
layout(location=3)in vec3 surface;
uniform vec3 base,forward,right,eye,axisX,axisY,axisZ,shadeOrigin,axisLight,axisTop,solar;
uniform vec2 fov;
uniform float pass,car;
out vec3 world,n,local,shadow;
out vec2 uv;
flat out vec3 id;
vec3 rotate(vec3 p){return right*p.x+vec3(0,p.y,0)-forward*p.z;}
void main(){
 local=point;id=surface;uv=textureUV;
 world=base+rotate(point);
 n=rotate(normal);
 vec3 m=world-shadeOrigin;
 shadow=vec3(dot(m,axisLight)/42.,dot(m,axisTop)/44.,-dot(m,solar)/94.);
 if(pass>.5)gl_Position=vec4(shadow,1.);
 else{
  vec3 d=world-eye;
  float z=dot(d,axisZ);
  gl_Position=vec4(dot(d,axisX)/fov.x,dot(d,axisY)/fov.y,z*1.00029-.22,z);
 }
}
