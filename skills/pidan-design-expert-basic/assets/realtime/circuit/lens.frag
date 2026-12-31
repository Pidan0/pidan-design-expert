#version 300 es
precision highp float;
uniform sampler2D shot;
uniform vec2 fov,size;
uniform vec3 eye,axisZ,axisX,axisY,hereF;
uniform float pace;
in vec2 pos;
out vec4 color;
vec3 pixel(vec2 q){return texture(shot,q).rgb;}
void main(){
 vec2 uv=pos*.5+.5,px=1./size;
 vec3 ray=axisZ+axisX*pos.x*fov.x+axisY*pos.y*fov.y;
 float invZ=-ray.y/max(eye.y,.5);
 float defocus=clamp((abs(invZ+axisZ.y/max(eye.y-.48,.8))-.036)*13.,0.,1.);
 float front=smoothstep(.09,.54,invZ);
 float lens=defocus*(2.08+front*.7);
 float dist=length(pos);
 vec2 motion=vec2(dot(hereF,axisX),dot(hereF,axisY))-dot(hereF,axisZ)*pos*fov;
 vec2 v=(.018*pace*defocus*clamp(abs(invZ)*17.,.7,3.)*motion)/fov;
 vec3 rgb=pixel(uv)*1.45;
 float s=1.45;
 for(int j=0;j<12;j++){
   float f=(float(j)+.5)/12.,a=f*28.822;
   vec2 delta=vec2(cos(a),sin(a))*sqrt(f)*px*lens+v*(f-.5);
   vec3 c=pixel(uv+delta);
   float k=.75+.85*smoothstep(.68,.96,max(c.r,max(c.g,c.b)));
   rgb+=c*k;s+=k;
 }
 rgb/=s;
 float lum=dot(rgb,vec3(.235,.665,.10));
 rgb=mix(rgb,vec3(lum),.081);
 rgb+=vec3(.002,.008,.014)*(1.-lum);
 rgb*=1.07-.218*dot(pos,pos);
 rgb+=vec3(1.,.645,.34)*pow(max(0.,uv.x*.56+uv.y*.56-.51),3.)*.44;
 color=vec4(rgb,1.);
}
