#version 300 es
precision highp float;
in vec2 uv;
in vec3 P;
flat in vec4 M;
in float fade;
uniform vec3 eye,light,secondary;
uniform vec4 cue,gains;
uniform vec2 screen;
uniform sampler2D noiseMap;
out vec4 color;
const vec3 white=vec3(1.,.98,.94);
const vec3 steel=vec3(.34,.51,.83);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float noise(vec2 p){
 vec2 f=fract(p); f=f*f*(3.-2.*f);
 return textureLod(noiseMap,(floor(p)+f+.5)/256.,0.).x;
}
float fb(vec2 p){
 mat2 A=mat2(1.61,1.29,-1.29,1.61);
 float v=.51*noise(p);p=A*p+3.7;
 v+=.265*noise(p);p=A*p-11.;
 v+=.136*noise(p);p=A*p;
 return v+.089*noise(p);
}
float speck(vec2 p){
 vec2 cell=floor(p);float r=noise(cell);
 return smoothstep(.922,.992,r)*(1.-smoothstep(.03,.24,length(fract(p)-.5)));
}
vec3 eclipse(vec2 st,float t){
 vec2 q=st-vec2(0,6.76);
 float r=length(q);
 float d=r-5.36;
 float aa=clamp(fwidth(d),.012,.18);
 vec2 a=q/(r+.0001);
 float knot=fb(a*3.4+vec2(.16*t,-.32*t)+r*.08);
 float wisps=fb(a*12.8+1.62*knot+vec2(-r*.412,t*.108));
 float fire=fb(a*46.+.51*t-r*.73+wisps*1.68);
 float dust=fb(st*.36+wisps+vec2(t*.105,0.));
 float flow=fb(a*160.+r*2.+t*.19);
 float D=d+.093*(fire-.5)+.048*(flow-.4);
 float plasma=pow(sat(wisps*.72+.51*knot+.34*fire-.31),2.);
 float glow=1.2*pow(max(.12,knot*1.61),1.6)*(.42+wisps);
 float mask=smoothstep(-aa*.6,aa*.72,D);
 vec3 base=light*(.008+.018*dust)+steel*.003;
 vec3 corona=light*(.56*exp(-.66*abs(D))*glow+2.22*exp(-3.25*abs(D))*plasma);
 corona+=mix(light,vec3(.94),.35)*(.66+glow*glow*1.32)*exp(-22.*abs(D));
 corona+=light*pow(1.55*max(.05,fire),3.)*exp(-max(.0,D)*3.57)*mask;
 corona+=light*max(0.,1.42*flow-.2)*.34*pow(wisps*1.36,3.5)*exp(-.87*abs(D))*mask;
 base+=corona*mix(.04,1.,mask);
 base+=light*vec3(1.,.85,.76)*.3*exp(-.21*abs(D))*dust*mask;
 base+=light*(speck(st*8.+vec2(0.,-t*.75))*.79+speck(st*14.+3.)*.19)*mask*(.12+dust);
 float flicker=.75+.42*pow(sat(.5-.5*a.y),2.);
 return base*flicker;
}
vec3 screenPrint(vec2 p,float t){
 float u=abs(p.x),y=p.y;
 float X=u*.46+1.64*fb(vec2(u*.21-t*.067,y*.16)+40.);
 float w=y*.5+fb(vec2(X*.7,y*.66+t*.3))*.72;
 float line=w+sin(X*.7+t*.28)*1.13-X*.45+fb(vec2(X*.83,w*.63)+6.1)*.8;
 float fibre=abs(sin((line)*48.));
 float sparks=speck(vec2(p.x,p.y-t*.09)*12.)*2.;
 float bands=exp(-abs(line+1.37)*2.63)+.33*exp(-abs(line+.26)*1.35);
 float ridge=pow(fb(vec2(X,line*19.+t*.27))*1.61,3.3);
 return light*(.05+bands*ridge*(1.7+fibre)+sparks*.58)*(.095+.92*pow(fb(vec2(X*.43,y*.2)),2.));
}
void main(){
 int m=int(M.x+.5);
 vec3 c=vec3(.001);
 float t=cue.x;
 vec2 v=gl_FragCoord.xy/screen;
 vec3 dir=normalize(P-eye);
 vec3 whiteBeam=mix(steel,white,.42);
 float energy=cue.w;
 if(m==2){
  c=eclipse(P.xy,t);
  c+=screenPrint(P.xy+vec2(0.,-.3),t)*smoothstep(5.,14.,abs(P.x))*.5;
  c*=1.-smoothstep(10.8,16.,P.y);
  c*=1.-smoothstep(17.,25.,abs(P.x));
  c*=gains.x;
 }else if(m==3||m==9){

  float rim=min(min(uv.x,1.-uv.x),.5*min(uv.y,1.-uv.y));
  vec2 tile=uv*vec2(7.,16.);
  float seam=step(.016,min(fract(tile.x),fract(tile.y)));
  vec2 co=vec2((uv.x-.5)*3.4+(m==3?10.2:13.+M.z*1.83),P.y+1.5);
  c=(screenPrint(co,t)+light*.051*uv.y)*mix(.58,1.,seam)*gains.x;
  c*=.89+.11*cos(co.y*301.);
  if(rim<.006)c=vec3(.006);
  if(m==3&&uv.y<.016)c+=light*.38;
 }else if(m==1){
  vec3 mirrored=dir*vec3(1.,-1.,1.);
  float k=(-8.8-P.z)/min(-.025,mirrored.z);
  vec2 pt=P.xy+mirrored.xy*k;
  float micro=noise(P.xz*vec2(7.,143.));
  float swell=fb(P.xz*vec2(.45,16.)+.23*t);
  vec2 refl=pt-vec2(0,6.76)+vec2(1.3*(micro-.5),2.77*(swell-.5));
  float line=abs(length(refl)-5.36);
  float sheen=max(0.,.76-abs(dir.y)*.5);
  float haze=exp(-abs(P.x)*.26)*.24;
  float runway=float(P.z>4.&&abs(P.x)<2.18);

  float mottle=(.39+.9*micro)*(.42+swell);
  vec2 marks=abs(fract(P.xz*vec2(.98,.72))-.5);
  float seam=smoothstep(.48,.5,max(marks.x,marks.y));
  c=light*(.011+.29*exp(-line*.84)+.33*exp(-line*4.)+haze+runway*.09)*gains.x;
  c+=whiteBeam*.12*exp(-abs(P.x)*1.5)*gains.z;
  c+=secondary*.083*pow(.5+.5*sin(4.*P.x),14.)*gains.y;
  c*=mottle*sheen*(1.-.67*seam)*(.16+.84*(1.-M.y));
  // A local follow spot helps identify the sightline target when preview haze is low.
  float spotRadius=length(P.xz-vec2(0.,1.8));
  c+=vec3(.66,.72,.84)*(1.-gains.w)*(.06*exp(-spotRadius)+.29*(1.-smoothstep(.66,1.18,spotRadius)))*mottle;
  float shadow=exp(-sq(P.x*5.))*smoothstep(1.7,2.,P.z)*(1.-smoothstep(2.,9.,P.z));
  c*=1.-.84*shadow;
 }else if(m==0){
  c=light*.002+steel*abs(.018*sin(P.y*90.))*M.y;
 }else if(m==4){c=(M.z>.5?whiteBeam:light)*M.y*(.52+.32*sin(P.x*.64+t))*gains.x;
 }else if(m==5){
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  c=mix(vec3(.0015),light*.38,pow(1.-abs(dot(dir,N)),3.8));
  c+=.008*whiteBeam;
  float rim=pow(1.-min(1.,abs(dot(dir,N))),2.);
  c+=(1.-gains.w)*vec3(.69,.8,.98)*(rim*.67+.48*max(0.,N.y)*max(0.,N.y));
 }else if(m==6){
  float band=M.z;
  float n=abs(M.y);
  float x=abs(uv.x/max(fade,.001));
  float depth=uv.y;
  float intensity=exp(-x*x*(band==1.?9.:5.2))+.12*(1.-smoothstep(.3,1.,x));
  float smoke=fb(v*vec2(12.,7.)+vec2(t*.27,-t*.18)+M.y*.09);
  float ramp=(1.-smoothstep(.66,1.,depth))/(1.+3.47*depth);
  float flicker=.82+.18*sin(t*1.65+n*.64+M.z*2.);
  vec3 tint=band==2.?secondary:light;
  if(band==3.){tint=whiteBeam;ramp=.14+.77*depth;}
  float power=band<1.5?gains.y:gains.z;
  c=tint*power*(band==1.?.61:1.)*intensity*ramp*M.w*flicker*(.2+1.55*smoke*smoke);
  color=vec4(c*energy*gains.w,1.);return;
 }else if(m==7){
  vec2 pos=uv*2.-1.;
  float rad=length(pos);
  float spot=pow(1.-sat(rad),3.)*.53+exp(-rad*16.)*1.62+5.*(1.-smoothstep(.0,.063,rad));
  float flare=exp(-abs(pos.y)*80.-abs(pos.x)*4.)*.39;
  vec3 tint=M.w==1.?secondary:light;
  float blink=.83+.17*sin(P.x*.8+P.y*2.+t*1.8);
  c=M.z*(tint*(spot+flare)+vec3(1.08)*exp(-rad*35.))*energy*blink;
  color=vec4(c*mix(.48,1.,gains.w),1.);return;
 }else if(m==8){
  vec2 pt=gl_PointCoord*2.-1.;
  float r=length(pt);
  if(M.w<.5){
   float a=length(vec2(pt.x*1.78,(pt.y+.38)*1.55));
   float b=length(vec2(pt.x*.94,(pt.y-1.35)*1.23));
   if(a>1.&&b>1.)discard;
   c=(light*.064+steel*.044)*pow(sat(min(a,b)),4.)*M.z*(1.-smoothstep(-.82,.47,pt.y));
   c+=vec3(.0011);
  }else{
   if(r>1.)discard;
   c=mix(light,whiteBeam,step(2.16,M.z))*M.z*(1.-.64*r)*(.65+.33*cos(t*2.+P.z*7.+P.x));
   c*=fade;
  }
 }
 float fog=clamp((length(P-eye)-5.)*.003,0.,.16);
 c+=mix(steel*.058,light*.091,.5+.5*sin(P.x*.25))*fog;
 color=vec4(c*energy,1.);
}
