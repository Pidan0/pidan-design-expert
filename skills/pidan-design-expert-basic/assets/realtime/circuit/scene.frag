#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform sampler2D grain,signmap;
uniform sampler2DShadow depthMap;
uniform vec3 eye,solar,bodyColor,rivalColor,herePos,therePos,hereF,thereF;
uniform float car,spin,pass,trace,brake,shadowSize,station;
in vec3 world,n,local,shadow;
in vec2 uv;
flat in vec3 id;
out vec4 color;
const vec3 hot=vec3(1.,.86,.64);
const vec3 cold=vec3(.55,.755,1.);
float sq(float q){return q*q;}
vec4 tex(vec2 u){return texture(grain,u);}
float h(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float aostrip(vec3 d,vec3 f){
 float a=dot(d,f)*.46,b=dot(d,vec3(-f.z,0.,f.x))*.94;
 return 1.-.88*exp(-.82*sq(a*a)-.88*sq(b*b));
}
float shade(float dotNL){
 vec3 p=shadow*.5+.5;
 p.z-=max(.000092,.00095*(1.-dotNL));
 float edge=smoothstep(.78,1.,max(abs(shadow.x),abs(shadow.y)));
 if(edge>=1.)return 1.;
 vec2 s=vec2(.78/shadowSize,0.);
 float d=texture(depthMap,p+vec3(s.xy,0.))+texture(depthMap,p-vec3(s.xy,0.));
 d+=texture(depthMap,p+vec3(s.yx,0.))+texture(depthMap,p-vec3(s.yx,0.));
 return mix(d*.25,1.,edge);
}
vec3 env(vec3 r,vec3 p){
 float y=r.y;
 vec3 sky=mix(vec3(.86,.91,.92),vec3(.27,.47,.69),smoothstep(0.,.74,y));
 sky+=hot*pow(max(dot(r,solar),0.),90.)*1.85;
 float deck=texture(grain,vec2(r.x*.126+r.z*.04+p.z*.004,.324)).g;
 float wall=smoothstep(.0,.008,y-.39*deck+.036);
 float band=smoothstep(.0,.014,y)*smoothstep(-.07,-.01,-y);
 sky=mix(vec3(.038,.047,.06)+vec3(.12,.18,.23)*band,sky,wall);
 sky+=vec3(.42,.48,.53)*.53*smoothstep(.948,.98,sin(39.*y+r.z*2.1))*smoothstep(.2,.32,y);
 return sky;
}
vec3 label(float line,vec2 k){return textureLod(signmap,vec2(clamp(k.x,.001,.999),(line+clamp(k.y,.02,.98))*.125),clamp(log2(max(1.,length(world-eye)*(line>5.?1.46:.058))),.05,4.)).rgb;}
void main(){
 int m=int(id.x+.5);
 float b=id.y;
 vec3 q=world-eye,V=normalize(-q);
 float d=length(q);
 vec3 N=normalize(n+vec3(1e-7));if(dot(N,V)<0.)N=-N;
 if(m==6){
   vec2 mesh=vec2(uv.y*5.3,uv.x*15.);
   vec2 u=vec2(mesh.x+mesh.y,mesh.x-mesh.y);
   vec2 cells=abs(fract(u)-.5)/max(fwidth(u),vec2(.001));
   if(min(cells.x,cells.y)>.18||d>35.||h(gl_FragCoord.xy)<.42)discard;
 }
 vec4 foliage=vec4(0.);
 if(m==22){
  foliage=tex(uv*.144+b);
  vec2 p=(uv-.5)*vec2(2.5,2.1);p.y+=.06;
  if(dot(p,p)>.49+foliage.g*.69+foliage.r*.22)discard;
 }
 if(pass>.5){color=vec4(1.);return;}
 vec3 L=solar;
 float land=max(0.,dot(N,L)),s=shade(land),ao=1.;
 vec3 albedo=vec3(.28),light=vec3(0.);
 vec3 sheen=vec3(0.);
 vec3 R=reflect(-V,N);
 float facing=max(dot(N,V),0.);
 float fres=pow(1.-clamp(facing,0.,1.),3.7);
 float glint=max(dot(R,L),0.);
 float lateral=abs(local.x);
 if(m==0||m==3||m==7){
  vec4 f=tex(world.xz*.168);
  vec4 g=tex(world.xz*.026);
  vec4 t=tex(vec2(uv.x*.58,uv.y*.0013));
  float a=abs(uv.x-.5)*2.;
  float rubber=exp(-sq((a-.36)*4.2))*(.14+.66*t.g);
  float streaks=(sin(uv.x*324.+uv.y*.015)*.037+t.r*.19)*smoothstep(.0,.82,1.-d*.025);
  vec2 seam=abs(fract(world.xz*vec2(.092,.067)+g.g*.03)-.5);
  float grit=(f.r-.46)*.20+(f.g-.49)*.131+(g.g-.5)*.14+(g.b-.5)*.072;
  vec3 salt=vec3(.38,.39,.415)+vec3(grit);
  albedo=salt*(1.04-rubber*.50-streaks*.25);
  albedo*=1.-.25*step(min(seam.x,seam.y),.001);
  albedo+=.076*smoothstep(.68,.89,a)*.57;
  if(m==3){
   albedo=mix(vec3(.205,.35,.305),vec3(.25,.255,.27),b)+grit;
   if(b>.5&&uv.x<.057)albedo=vec3(.66,.22,.16)+grit;
   if(b>.5&&fract(uv.y*.0833+uv.x*.23)<.05)albedo+=.085;
  }
  if(m==7)albedo=vec3(.98,.91,.76)+grit;
  ao=aostrip(world-herePos,hereF)*aostrip(world-therePos,thereF);
  albedo*=.81;
  sheen=hot*(.32*pow(glint,15.)+.07*pow(glint,5.))*s*(.55+f.r)+cold*.3*fres;
 }else if(m==1||m==2){
  vec4 r=tex(world.xz*.25);
  float a=fract(uv.y);
  float w=step(.5,a);
  albedo=m==2?mix(vec3(.922),vec3(.68),b):mix(vec3(.78,.07,.046),vec3(.953,.933,.88),w);
  albedo*=(.751+r.r*.261+r.b*.046);
  if(m==1){
    albedo*=1.-.47*step(.934,fract(uv.y*2.));
    albedo+=.093*step(.932,fract(uv.y*2.+.067));
    albedo*=.90+.13*sin(uv.x*3.14);
  }
 }else if(m==4){
  vec4 r=tex(world.xz*.107),g=tex(world.xz*.014);
  albedo=mix(vec3(.30,.341,.22),vec3(.52,.546,.31),r.g)+(r.r-.5)*.21+.059*cos(world.z*.59)+.146*(g.g-.5);
  if(b>.9)albedo*=.85;
 }else if(m==5||m==6){
  albedo=vec3(.36,.37,.39)*(.85+.24*cos(world.y*39.));
  sheen=vec3(.28,.308,.327)*s*(.5+.5*fres);
 }else if(m==8){
  if(trace<.005)discard;
  vec3 dye=b>.5?vec3(.29,.824,1.):vec3(1.,.12,.07);
  float p=abs(uv.x),dashes=b<.5?1.:1.-smoothstep(.60,.64,fract((uv.y-station)*.47));
  float alpha=(.29*exp(-p*p*5.)+(1.-smoothstep(.092,.18,p))*dashes)*(.44+.57*smoothstep(-8.,.7,station-uv.y))*trace;
  color=vec4(dye+vec3(.29)*step(p,.072)*dashes,alpha);return;
 }else if(m>=10&&m<=18){
  vec3 envMap=env(R,world);
  float bevel=pow(1.-clamp(facing,0.,1.),2.);
  float bodyAO=smoothstep(.06,.32,local.y);
  ao=.58+.42*bodyAO;
  if(m==10){
   vec3 carPaint=car<1.5?bodyColor:rivalColor;
   albedo=carPaint*(.64+.39*sqrt(facing));
   if(b>.85&&lateral<.098&&local.y>.19)albedo=vec3(.91,.915,.913);
   if(b>.85&&abs(lateral-.124)<.008)albedo=vec3(.095);
   if(local.y<.24&&lateral>.39)albedo*=.49;
   sheen=envMap*(.13+.765*fres)+hot*(pow(glint,188.)*1.1+pow(glint,15.)*.15)*s;
   if(local.y<.28)sheen*=.50;
  }else if(m==11){
   albedo=vec3(.014,.022,.038);
   sheen=envMap*(.29+bevel*.64)*vec3(.72,.89,1.0)+hot*pow(glint,240.)*1.21;
  }else if(m==12){
   float weave=.022*step(.5,fract(local.x*151.+local.z*114.));
   albedo=vec3(.068,.069,.082)+weave;
   sheen=envMap*(.087+.35*bevel)+pow(glint,74.)*.42;
  }else if(m==13||m==15||m==16){
   albedo=vec3(.091,.087,.096);
   float v=uv.y;
   if(m==15)albedo=vec3(.617);
   else if(m==16){
    float f=abs(sin(uv.x*31.41593+b*spin*5.));
    albedo=mix(vec3(.068,.069,.075),vec3(.42,.458,.51),1.-smoothstep(.14,.32,f));
    if(v<.259)albedo=vec3(.735,.45,.064);
    if(v<.125)albedo=vec3(.073);
   }else if(b!=0.&&v>.745&&v<.81)albedo=vec3(.71,.491,.22);
   sheen=envMap*.078;
  }else if(m==14){albedo=vec3(.83,.022,.007);light=vec3(.65,.066,.022)*(1.+brake);}
  else if(m==17){albedo=vec3(.58);light=vec3(.749,.911,1.04);}
  else if(m==18){albedo=label(car<1.5?6.:7.,vec2(b>0.?1.-uv.x:uv.x,uv.y));}
 }else if(m==22){
  albedo=mix(vec3(.104,.148,.116),vec3(.257,.319,.144),clamp(foliage.g*2.6-.85+foliage.r*.2,0.,1.))*(1.-uv.y*.72);
  land=.89;
 }else if(m==23){
  vec2 seat=uv*vec2(21.,1.);
  vec2 a=fract(seat)-.5;
  float shade0=h(floor(seat)+b*35.);
  if(a.y<-.06&&length((a+vec2(0.,.235))*vec2(1.,1.3))>.232)discard;
  if(abs(a.x)>.382&&a.y<.257)discard;
  if(shade0<.162)discard;
  albedo=mix(vec3(.11,.157,.22),vec3(.84,.786,.73),shade0);
  if(shade0<.32)albedo=vec3(.59,.11,.03);
  if(a.y<-.07)albedo=vec3(.68,.42,.26)*(.65+shade0*.35);ao=.43+.21*(.5-a.x);
 }else if(m==24)albedo=vec3(.28,.294,.328)*(.64+.33*b);
 else if(m==25)albedo=dot(n,eye-world)>0.?vec3(.39,.42,.43):label(b,uv);
 else if(m==26){
  vec2 rect=fract(vec2(uv.x*3.,uv.y*.66));
  albedo=(rect.x<.918&&rect.y<.83)?vec3(.156,.202,.239):vec3(.67);
  sheen=vec3(.074);
 }else if(m==27){light=.33*cold;}
 vec3 ambient=vec3(.394,.466,.557)*(.76+.24*N.y);
 vec3 rgb=(albedo*(ambient+vec3(.738,.609,.465)*land*s)+sheen)*ao+light;
 float fog=1.-exp(-d*.00195-d*d*.0000056);
 rgb=mix(rgb,vec3(.793,.806,.827),min(.98,fog));
 rgb+=hot*.162*pow(max(dot(-V,L),0.),21.);
 rgb=clamp((rgb-.23)*1.062+.236,0.,1.);
 color=vec4(rgb,1.);
}
