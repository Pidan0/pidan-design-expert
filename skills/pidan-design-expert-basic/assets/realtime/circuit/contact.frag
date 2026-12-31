#version 300 es
precision highp float;
in vec2 pos;
uniform vec3 eye,axisX,axisY,axisZ;
uniform vec2 fov,shift;
uniform float sweep;
out vec4 color;
float sat(float f){return clamp(f,0.,1.);}
float foot(vec2 p,float a,float b){
 vec2 r=p*vec2(a,b);
 return pow(r.x*r.x,2.)+pow(r.y*r.y,2.);
}
void main(){
 vec2 s=(pos-shift)*fov;
 vec3 v=axisZ+axisX*s.x+axisY*s.y;
 if(v.y>-.0005)discard;
 vec3 p=eye-v*(eye.y/v.y);
 vec2 x=p.xz;
 float diffuse=.30*exp(-foot(x,.61,.39));
 float shadow=exp(-foot(x,.911,.449));
 float ao=exp(-foot(abs(x)-vec2(.91,1.46),3.7,3.1));
 float shine=.26*exp(-dot(x-vec2(sweep*3.-1.5,2.8),x-vec2(sweep*3.-1.5,2.8))*.075);
 float veil=diffuse+.87*shadow+.68*ao;
 float lateral=exp(-abs(p.z+2.18)*2.18);
 vec3 rgb=vec3(.371,.363,.39)*shine*(1.-sat(veil));
 rgb+=vec3(.62,.019,.006)*lateral*.147*exp(-abs(p.x)*.46);
 float a=sat(.08*exp(-dot(x,x)*.054)+veil+shine);
 color=vec4(min(rgb,vec3(a)),a);
}
