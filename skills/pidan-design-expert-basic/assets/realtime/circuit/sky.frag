#version 300 es
precision highp float;
in vec2 pos;
uniform vec3 axisX,axisY,axisZ,solar;
uniform vec2 fov;
uniform sampler2D grain;
out vec4 color;
void main(){
 vec3 r=normalize(axisZ+pos.x*fov.x*axisX+pos.y*fov.y*axisY);
 float sun=clamp(dot(r,solar),0.,1.);
 float h=max(r.y,.0);
 vec3 sky=mix(vec3(.93,.85,.76),vec3(.23,.405,.58),1.-exp(-h*3.45));
 vec2 uv=r.xz/(.092+h);
 float clouds=texture(grain,uv*.022).g*.58+texture(grain,uv*.045).g*.34+texture(grain,uv*.091).r*.08;
 sky=mix(sky,vec3(1.,.97,.915),smoothstep(.46,.64,clouds)*.76);
 float a=atan(r.z,r.x)/6.2831853;
 for(int i=0;i<4;i++){
   float u=float(i);
   float summit=texture(grain,vec2(a+u*.41,.3+u*.13)).g*.151+texture(grain,vec2(a*3.,u*.2)).r*.013;
   summit+=.045-.042*u;
   vec3 c=mix(vec3(.629,.63,.63),vec3(.108,.161,.208),u*.29);
   sky=mix(sky,c,1.-smoothstep(summit,summit+.003,r.y));
 }
 sky+=vec3(1.,.76,.42)*(pow(sun,14.)*.36+pow(sun,260.)*.76);
 color=vec4(sky,1.);
}
