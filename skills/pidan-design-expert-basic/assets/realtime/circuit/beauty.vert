#version 300 es
precision highp float;
layout(location=0)in vec3 point;
layout(location=1)in vec3 normal;
layout(location=2)in vec2 textureUV;
layout(location=3)in vec3 surface;
uniform vec3 eye,axisX,axisY,axisZ;
uniform vec2 fov,shift;
uniform float mirror;
out vec3 local,n;
out vec2 uv;
flat out vec3 id;
void main(){
 id=surface;n=normal;uv=textureUV;local=point;
 vec3 d=(point+vec3(0,.009,0))*vec3(1.,mirror,1.)-eye;
 float z=dot(d,axisZ);
 gl_Position=vec4(dot(d,axisX)/fov.x+shift.x*z,dot(d,axisY)/fov.y+shift.y*z,z*1.00029-.06,z);
}
