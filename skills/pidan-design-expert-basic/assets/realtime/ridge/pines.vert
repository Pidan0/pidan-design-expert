out vec2 leaf;
out vec3 pineTint;
out vec3 pinePosition;
out float tintStrength;
vec2 jitter(vec2 v){
 vec2 k=mod(v*vec2(79.,113.),512.);
 return textureLod(uNoise,(k+.5)/512.,0.).ab;
}
void main(){
 int cells=quality>.5?336:206;
 float cellsf=float(cells);
 float spacing=quality>.5?.0084:.0107;
 vec2 slot=vec2(float(gl_InstanceID%cells),float(gl_InstanceID/cells));
 vec2 id=floor(eye.xz/spacing)+slot-.5*cellsf;
 vec2 r=jitter(id);
 vec2 base=(id+r)*spacing;
 float dist=length(base-eye.xz);
 vec3 offset=vec3(base.x-eye.x,0.,base.y-eye.z);
 vec4 sampleH=textureLod(uElevation,coord(base),0.);
 float h=readH(sampleH);
 vec4 light=textureLod(uLand,coord(base),0.);
 vec3 normal=normalAt(light);
 float patchiness=noise(base*7.5);
 vec2 k=jitter(id+vec2(9.,132.));
 float ok=smoothstep(.35,.75,normal.y+.16*(r.x-.5))*(1.-smoothstep(.38,.98,h+.2*(sampleH.z-.45)));
 float freq=ok*mix(.2,1.,smoothstep(.14,.53,patchiness));
 float rim=1.-smoothstep(.34,.48,dist/(cellsf*spacing));
 float rise=.014+.024*k.x+.006*patchiness;
 float scale=rim*(1.-smoothstep(.06,.66,contour))*smoothstep(.003,.032,h)*smoothstep(.0,.08,freq-k.y);
 if(scale<.03||h<.002||h>1.06||dot(offset+vec3(0.,h-eye.y,0.),axisZ)<-.06){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 vec2 square=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
 vec2 w=vec2(square.x-.5,1.-square.y);
 float width=rise*.437;
 vec2 horizontal=normalize(axisX.xz);
 vec2 p=base+horizontal*width*w.x*scale;
 pinePosition=vec3(p.x,h+rise*w.y*scale-max(.0045,(1.-normal.y)*.012),p.y);
 gl_Position=projectWorld(pinePosition);
 float type=floor(r.y*3.999);
 leaf=vec2((type+mix(.005,.995,square.x))*.25,square.y);
 vec3 needles=mix(vec3(.084,.115,.105),vec3(.167,.225,.156),.72*k.x+.27*r.y);
 float side=1.-smoothstep(.1,.97,square.x);
 vec3 moonlight=mix(vec3(.58,.81,1.08),vec3(.22,.409,.664),night);
 vec3 rimLight=mix(vec3(.98,.72,.41),vec3(.128,.225,.45),night);
 float lambert=max(dot(sun,normal),0.);
 pineTint=needles*(moonlight*(.48+.52*light.b)+rimLight*light.a*(.48+side*.75+lambert*.75));
 pineTint*=.42+.77*w.y;
 tintStrength=rim*scale;
}
