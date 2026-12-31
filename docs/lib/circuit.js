// The host owns time and the UI. The scene only paints when requested.
// Each canvas has its own lifetime. Loading more than one module is safe.
(function(lib){
"use strict";
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const number=(x,fallback)=>Number.isFinite(x)?x:fallback
function camera(eye,target,verticalFov,aspect,roll=0) {
 const unit=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d)}
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const view=unit(target.map((n,i)=>n-eye[i]))
 const x=unit(cross(view,Math.abs(view[1])>.9999?[0,0,1]:[0,1,0]))
 const y=cross(x,view)
 const c=Math.cos(roll),s=Math.sin(roll)
 const h=Math.tan(clamp(verticalFov,5,150)*Math.PI/360)
 return {eye,axisZ:view,axisX:x.map((v,i)=>c*v+s*y[i]),axisY:y.map((v,i)=>c*v-s*x[i]),fov:[h*aspect,h]}
}
// Time-keyed C1 continuous rail; path, target, vertical field and bank are independent.
function rail(keys,t){
 if(!keys.length)throw Error('No camera keys')
 if(t<=keys[0][0])return keys[0].slice(1)
 let i=1;while(i<keys.length&&keys[i][0]<t)i++
 if(i>=keys.length)return keys[i-1].slice(1)
 const a=keys[i-1],b=keys[i],l=keys[Math.max(0,i-2)],r=keys[Math.min(keys.length-1,i+1)]
 const len=b[0]-a[0],k=clamp((t-a[0])/len)
 return a.slice(1).map((x,j)=>{j++
  const left=(b[j]-l[j])/(b[0]-l[0]),right=(r[j]-x)/(r[0]-a[0])
  return mix(x,b[j],ease(k))+len*k*(1-k)*(left*(1-k)-right*k)
 })
}
function attach(canvas,options={},make){
 let api=null,closed=false,frame=0,cache={},valid=false,visible=true,bounds=[1,1]
 let RO,IO
 const state=(name,issue)=>{canvas.dataset.scene=name;options.status?.(name,issue)}
 const dims=()=>{
  const cw=canvas.clientWidth||1,ch=canvas.clientHeight||1
  const factor=Math.min(number(options.dpr,window.devicePixelRatio||1),Math.sqrt((options.pixels||1900000)/(cw*ch)),2)
  bounds=[Math.max(1,Math.round(cw*factor)),Math.max(1,Math.round(ch*factor))]
 }
 function paint(patch={}){
  Object.assign(cache,patch)
  if(!valid||!visible||closed)return false
  try{api.resize(...bounds);api.frame(cache,bounds[0]/bounds[1]);return true}
  catch(e){valid=false;state('error',e);return false}
 }
 function resize(){dims();return paint()}
 function schedule(){if(!frame&&!closed)frame=requestAnimationFrame(()=>{frame=0;resize()})}
 function lost(event){event.preventDefault();valid=false;api=null;state('lost')}
 function boot(){
  if(closed)return
  try{
   api=make(canvas,options)
   valid=true
   if(resize())state('ready')
   else if(valid)state('ready')
  }catch(e){valid=false;state('unavailable',e)}
 }
 function dispose(){
  if(closed)return
  closed=true;valid=false
  if(frame)cancelAnimationFrame(frame)
  RO?.disconnect();IO?.disconnect()
  canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',boot)
  window.removeEventListener('resize',schedule)
  api?.destroy?.();api=null
 }
 canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',boot)
 window.addEventListener('resize',schedule)
 if(window.ResizeObserver){RO=new ResizeObserver(schedule);RO.observe(canvas)}
 if(window.IntersectionObserver&&options.observe!==false){
  IO=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)schedule()},{rootMargin:'120px'})
  IO.observe(canvas)
 }
 boot()
 return {draw:paint,resize,dispose,stats:()=>api?.stats?.()||{},get ready(){return valid},get visible(){return visible}}
}
Object.assign(lib,{camera,rail,version:'1.2.0'});
(() => {
const SHADERS={"v": "#version 300 es\nprecision highp float;\nlayout(location=0)in vec3 point;\nlayout(location=1)in vec3 normal;\nlayout(location=2)in vec2 textureUV;\nlayout(location=3)in vec3 surface;\nuniform vec3 base,forward,right,eye,axisX,axisY,axisZ,shadeOrigin,axisLight,axisTop,solar;\nuniform vec2 fov;\nuniform float pass,car;\nout vec3 world,n,local,shadow;\nout vec2 uv;\nflat out vec3 id;\nvec3 rotate(vec3 p){return right*p.x+vec3(0,p.y,0)-forward*p.z;}\nvoid main(){\n local=point;id=surface;uv=textureUV;\n world=base+rotate(point);\n n=rotate(normal);\n vec3 m=world-shadeOrigin;\n shadow=vec3(dot(m,axisLight)/42.,dot(m,axisTop)/44.,-dot(m,solar)/94.);\n if(pass>.5)gl_Position=vec4(shadow,1.);\n else{\n  vec3 d=world-eye;\n  float z=dot(d,axisZ);\n  gl_Position=vec4(dot(d,axisX)/fov.x,dot(d,axisY)/fov.y,z*1.00029-.22,z);\n }\n}\n", "f": "#version 300 es\nprecision highp float;\nprecision highp sampler2DShadow;\nuniform sampler2D grain,signmap;\nuniform sampler2DShadow depthMap;\nuniform vec3 eye,solar,bodyColor,rivalColor,herePos,therePos,hereF,thereF;\nuniform float car,spin,pass,trace,brake,shadowSize,station;\nin vec3 world,n,local,shadow;\nin vec2 uv;\nflat in vec3 id;\nout vec4 color;\nconst vec3 hot=vec3(1.,.86,.64);\nconst vec3 cold=vec3(.55,.755,1.);\nfloat sq(float q){return q*q;}\nvec4 tex(vec2 u){return texture(grain,u);}\nfloat h(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}\nfloat aostrip(vec3 d,vec3 f){\n float a=dot(d,f)*.46,b=dot(d,vec3(-f.z,0.,f.x))*.94;\n return 1.-.88*exp(-.82*sq(a*a)-.88*sq(b*b));\n}\nfloat shade(float dotNL){\n vec3 p=shadow*.5+.5;\n p.z-=max(.000092,.00095*(1.-dotNL));\n float edge=smoothstep(.78,1.,max(abs(shadow.x),abs(shadow.y)));\n if(edge>=1.)return 1.;\n vec2 s=vec2(.78/shadowSize,0.);\n float d=texture(depthMap,p+vec3(s.xy,0.))+texture(depthMap,p-vec3(s.xy,0.));\n d+=texture(depthMap,p+vec3(s.yx,0.))+texture(depthMap,p-vec3(s.yx,0.));\n return mix(d*.25,1.,edge);\n}\nvec3 env(vec3 r,vec3 p){\n float y=r.y;\n vec3 sky=mix(vec3(.86,.91,.92),vec3(.27,.47,.69),smoothstep(0.,.74,y));\n sky+=hot*pow(max(dot(r,solar),0.),90.)*1.85;\n float deck=texture(grain,vec2(r.x*.126+r.z*.04+p.z*.004,.324)).g;\n float wall=smoothstep(.0,.008,y-.39*deck+.036);\n float band=smoothstep(.0,.014,y)*smoothstep(-.07,-.01,-y);\n sky=mix(vec3(.038,.047,.06)+vec3(.12,.18,.23)*band,sky,wall);\n sky+=vec3(.42,.48,.53)*.53*smoothstep(.948,.98,sin(39.*y+r.z*2.1))*smoothstep(.2,.32,y);\n return sky;\n}\nvec3 label(float line,vec2 k){return textureLod(signmap,vec2(clamp(k.x,.001,.999),(line+clamp(k.y,.02,.98))*.125),clamp(log2(max(1.,length(world-eye)*(line>5.?1.46:.058))),.05,4.)).rgb;}\nvoid main(){\n int m=int(id.x+.5);\n float b=id.y;\n vec3 q=world-eye,V=normalize(-q);\n float d=length(q);\n vec3 N=normalize(n+vec3(1e-7));if(dot(N,V)<0.)N=-N;\n if(m==6){\n   vec2 mesh=vec2(uv.y*5.3,uv.x*15.);\n   vec2 u=vec2(mesh.x+mesh.y,mesh.x-mesh.y);\n   vec2 cells=abs(fract(u)-.5)/max(fwidth(u),vec2(.001));\n   if(min(cells.x,cells.y)>.18||d>35.||h(gl_FragCoord.xy)<.42)discard;\n }\n vec4 foliage=vec4(0.);\n if(m==22){\n  foliage=tex(uv*.144+b);\n  vec2 p=(uv-.5)*vec2(2.5,2.1);p.y+=.06;\n  if(dot(p,p)>.49+foliage.g*.69+foliage.r*.22)discard;\n }\n if(pass>.5){color=vec4(1.);return;}\n vec3 L=solar;\n float land=max(0.,dot(N,L)),s=shade(land),ao=1.;\n vec3 albedo=vec3(.28),light=vec3(0.);\n vec3 sheen=vec3(0.);\n vec3 R=reflect(-V,N);\n float facing=max(dot(N,V),0.);\n float fres=pow(1.-clamp(facing,0.,1.),3.7);\n float glint=max(dot(R,L),0.);\n float lateral=abs(local.x);\n if(m==0||m==3||m==7){\n  vec4 f=tex(world.xz*.168);\n  vec4 g=tex(world.xz*.026);\n  vec4 t=tex(vec2(uv.x*.58,uv.y*.0013));\n  float a=abs(uv.x-.5)*2.;\n  float rubber=exp(-sq((a-.36)*4.2))*(.14+.66*t.g);\n  float streaks=(sin(uv.x*324.+uv.y*.015)*.037+t.r*.19)*smoothstep(.0,.82,1.-d*.025);\n  vec2 seam=abs(fract(world.xz*vec2(.092,.067)+g.g*.03)-.5);\n  float grit=(f.r-.46)*.20+(f.g-.49)*.131+(g.g-.5)*.14+(g.b-.5)*.072;\n  vec3 salt=vec3(.38,.39,.415)+vec3(grit);\n  albedo=salt*(1.04-rubber*.50-streaks*.25);\n  albedo*=1.-.25*step(min(seam.x,seam.y),.001);\n  albedo+=.076*smoothstep(.68,.89,a)*.57;\n  if(m==3){\n   albedo=mix(vec3(.205,.35,.305),vec3(.25,.255,.27),b)+grit;\n   if(b>.5&&uv.x<.057)albedo=vec3(.66,.22,.16)+grit;\n   if(b>.5&&fract(uv.y*.0833+uv.x*.23)<.05)albedo+=.085;\n  }\n  if(m==7)albedo=vec3(.98,.91,.76)+grit;\n  ao=aostrip(world-herePos,hereF)*aostrip(world-therePos,thereF);\n  albedo*=.81;\n  sheen=hot*(.32*pow(glint,15.)+.07*pow(glint,5.))*s*(.55+f.r)+cold*.3*fres;\n }else if(m==1||m==2){\n  vec4 r=tex(world.xz*.25);\n  float a=fract(uv.y);\n  float w=step(.5,a);\n  albedo=m==2?mix(vec3(.922),vec3(.68),b):mix(vec3(.78,.07,.046),vec3(.953,.933,.88),w);\n  albedo*=(.751+r.r*.261+r.b*.046);\n  if(m==1){\n    albedo*=1.-.47*step(.934,fract(uv.y*2.));\n    albedo+=.093*step(.932,fract(uv.y*2.+.067));\n    albedo*=.90+.13*sin(uv.x*3.14);\n  }\n }else if(m==4){\n  vec4 r=tex(world.xz*.107),g=tex(world.xz*.014);\n  albedo=mix(vec3(.30,.341,.22),vec3(.52,.546,.31),r.g)+(r.r-.5)*.21+.059*cos(world.z*.59)+.146*(g.g-.5);\n  if(b>.9)albedo*=.85;\n }else if(m==5||m==6){\n  albedo=vec3(.36,.37,.39)*(.85+.24*cos(world.y*39.));\n  sheen=vec3(.28,.308,.327)*s*(.5+.5*fres);\n }else if(m==8){\n  if(trace<.005)discard;\n  vec3 dye=b>.5?vec3(.29,.824,1.):vec3(1.,.12,.07);\n  float p=abs(uv.x),dashes=b<.5?1.:1.-smoothstep(.60,.64,fract((uv.y-station)*.47));\n  float alpha=(.29*exp(-p*p*5.)+(1.-smoothstep(.092,.18,p))*dashes)*(.44+.57*smoothstep(-8.,.7,station-uv.y))*trace;\n  color=vec4(dye+vec3(.29)*step(p,.072)*dashes,alpha);return;\n }else if(m>=10&&m<=18){\n  vec3 envMap=env(R,world);\n  float bevel=pow(1.-clamp(facing,0.,1.),2.);\n  float bodyAO=smoothstep(.06,.32,local.y);\n  ao=.58+.42*bodyAO;\n  if(m==10){\n   vec3 carPaint=car<1.5?bodyColor:rivalColor;\n   albedo=carPaint*(.64+.39*sqrt(facing));\n   if(b>.85&&lateral<.098&&local.y>.19)albedo=vec3(.91,.915,.913);\n   if(b>.85&&abs(lateral-.124)<.008)albedo=vec3(.095);\n   if(local.y<.24&&lateral>.39)albedo*=.49;\n   sheen=envMap*(.13+.765*fres)+hot*(pow(glint,188.)*1.1+pow(glint,15.)*.15)*s;\n   if(local.y<.28)sheen*=.50;\n  }else if(m==11){\n   albedo=vec3(.014,.022,.038);\n   sheen=envMap*(.29+bevel*.64)*vec3(.72,.89,1.0)+hot*pow(glint,240.)*1.21;\n  }else if(m==12){\n   float weave=.022*step(.5,fract(local.x*151.+local.z*114.));\n   albedo=vec3(.068,.069,.082)+weave;\n   sheen=envMap*(.087+.35*bevel)+pow(glint,74.)*.42;\n  }else if(m==13||m==15||m==16){\n   albedo=vec3(.091,.087,.096);\n   float v=uv.y;\n   if(m==15)albedo=vec3(.617);\n   else if(m==16){\n    float f=abs(sin(uv.x*31.41593+b*spin*5.));\n    albedo=mix(vec3(.068,.069,.075),vec3(.42,.458,.51),1.-smoothstep(.14,.32,f));\n    if(v<.259)albedo=vec3(.735,.45,.064);\n    if(v<.125)albedo=vec3(.073);\n   }else if(b!=0.&&v>.745&&v<.81)albedo=vec3(.71,.491,.22);\n   sheen=envMap*.078;\n  }else if(m==14){albedo=vec3(.83,.022,.007);light=vec3(.65,.066,.022)*(1.+brake);}\n  else if(m==17){albedo=vec3(.58);light=vec3(.749,.911,1.04);}\n  else if(m==18){albedo=label(car<1.5?6.:7.,vec2(b>0.?1.-uv.x:uv.x,uv.y));}\n }else if(m==22){\n  albedo=mix(vec3(.104,.148,.116),vec3(.257,.319,.144),clamp(foliage.g*2.6-.85+foliage.r*.2,0.,1.))*(1.-uv.y*.72);\n  land=.89;\n }else if(m==23){\n  vec2 seat=uv*vec2(21.,1.);\n  vec2 a=fract(seat)-.5;\n  float shade0=h(floor(seat)+b*35.);\n  if(a.y<-.06&&length((a+vec2(0.,.235))*vec2(1.,1.3))>.232)discard;\n  if(abs(a.x)>.382&&a.y<.257)discard;\n  if(shade0<.162)discard;\n  albedo=mix(vec3(.11,.157,.22),vec3(.84,.786,.73),shade0);\n  if(shade0<.32)albedo=vec3(.59,.11,.03);\n  if(a.y<-.07)albedo=vec3(.68,.42,.26)*(.65+shade0*.35);ao=.43+.21*(.5-a.x);\n }else if(m==24)albedo=vec3(.28,.294,.328)*(.64+.33*b);\n else if(m==25)albedo=dot(n,eye-world)>0.?vec3(.39,.42,.43):label(b,uv);\n else if(m==26){\n  vec2 rect=fract(vec2(uv.x*3.,uv.y*.66));\n  albedo=(rect.x<.918&&rect.y<.83)?vec3(.156,.202,.239):vec3(.67);\n  sheen=vec3(.074);\n }else if(m==27){light=.33*cold;}\n vec3 ambient=vec3(.394,.466,.557)*(.76+.24*N.y);\n vec3 rgb=(albedo*(ambient+vec3(.738,.609,.465)*land*s)+sheen)*ao+light;\n float fog=1.-exp(-d*.00195-d*d*.0000056);\n rgb=mix(rgb,vec3(.793,.806,.827),min(.98,fog));\n rgb+=hot*.162*pow(max(dot(-V,L),0.),21.);\n rgb=clamp((rgb-.23)*1.062+.236,0.,1.);\n color=vec4(rgb,1.);\n}\n", "sv": "#version 300 es\nprecision highp float;\nout vec2 pos;\nvoid main(){\n vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);\n gl_Position=vec4(p,.99995,1.);\n pos=p;\n}\n", "sf": "#version 300 es\nprecision highp float;\nin vec2 pos;\nuniform vec3 axisX,axisY,axisZ,solar;\nuniform vec2 fov;\nuniform sampler2D grain;\nout vec4 color;\nvoid main(){\n vec3 r=normalize(axisZ+pos.x*fov.x*axisX+pos.y*fov.y*axisY);\n float sun=clamp(dot(r,solar),0.,1.);\n float h=max(r.y,.0);\n vec3 sky=mix(vec3(.93,.85,.76),vec3(.23,.405,.58),1.-exp(-h*3.45));\n vec2 uv=r.xz/(.092+h);\n float clouds=texture(grain,uv*.022).g*.58+texture(grain,uv*.045).g*.34+texture(grain,uv*.091).r*.08;\n sky=mix(sky,vec3(1.,.97,.915),smoothstep(.46,.64,clouds)*.76);\n float a=atan(r.z,r.x)/6.2831853;\n for(int i=0;i<4;i++){\n   float u=float(i);\n   float summit=texture(grain,vec2(a+u*.41,.3+u*.13)).g*.151+texture(grain,vec2(a*3.,u*.2)).r*.013;\n   summit+=.045-.042*u;\n   vec3 c=mix(vec3(.629,.63,.63),vec3(.108,.161,.208),u*.29);\n   sky=mix(sky,c,1.-smoothstep(summit,summit+.003,r.y));\n }\n sky+=vec3(1.,.76,.42)*(pow(sun,14.)*.36+pow(sun,260.)*.76);\n color=vec4(sky,1.);\n}\n", "lens": "#version 300 es\nprecision highp float;\nuniform sampler2D shot;\nuniform vec2 fov,size;\nuniform vec3 eye,axisZ,axisX,axisY,hereF;\nuniform float pace;\nin vec2 pos;\nout vec4 color;\nvec3 pixel(vec2 q){return texture(shot,q).rgb;}\nvoid main(){\n vec2 uv=pos*.5+.5,px=1./size;\n vec3 ray=axisZ+axisX*pos.x*fov.x+axisY*pos.y*fov.y;\n float invZ=-ray.y/max(eye.y,.5);\n float defocus=clamp((abs(invZ+axisZ.y/max(eye.y-.48,.8))-.036)*13.,0.,1.);\n float front=smoothstep(.09,.54,invZ);\n float lens=defocus*(2.08+front*.7);\n float dist=length(pos);\n vec2 motion=vec2(dot(hereF,axisX),dot(hereF,axisY))-dot(hereF,axisZ)*pos*fov;\n vec2 v=(.018*pace*defocus*clamp(abs(invZ)*17.,.7,3.)*motion)/fov;\n vec3 rgb=pixel(uv)*1.45;\n float s=1.45;\n for(int j=0;j<12;j++){\n   float f=(float(j)+.5)/12.,a=f*28.822;\n   vec2 delta=vec2(cos(a),sin(a))*sqrt(f)*px*lens+v*(f-.5);\n   vec3 c=pixel(uv+delta);\n   float k=.75+.85*smoothstep(.68,.96,max(c.r,max(c.g,c.b)));\n   rgb+=c*k;s+=k;\n }\n rgb/=s;\n float lum=dot(rgb,vec3(.235,.665,.10));\n rgb=mix(rgb,vec3(lum),.081);\n rgb+=vec3(.002,.008,.014)*(1.-lum);\n rgb*=1.07-.218*dot(pos,pos);\n rgb+=vec3(1.,.645,.34)*pow(max(0.,uv.x*.56+uv.y*.56-.51),3.)*.44;\n color=vec4(rgb,1.);\n}\n", "beautyV": "#version 300 es\nprecision highp float;\nlayout(location=0)in vec3 point;\nlayout(location=1)in vec3 normal;\nlayout(location=2)in vec2 textureUV;\nlayout(location=3)in vec3 surface;\nuniform vec3 eye,axisX,axisY,axisZ;\nuniform vec2 fov,shift;\nuniform float mirror;\nout vec3 local,n;\nout vec2 uv;\nflat out vec3 id;\nvoid main(){\n id=surface;n=normal;uv=textureUV;local=point;\n vec3 d=(point+vec3(0,.009,0))*vec3(1.,mirror,1.)-eye;\n float z=dot(d,axisZ);\n gl_Position=vec4(dot(d,axisX)/fov.x+shift.x*z,dot(d,axisY)/fov.y+shift.y*z,z*1.00029-.06,z);\n}\n", "beautyF": "#version 300 es\nprecision highp float;\nuniform sampler2D signmap;\nuniform vec3 eye,paint;\nuniform float mirror,sweep;\nin vec3 local,n;\nin vec2 uv;\nflat in vec3 id;\nout vec4 color;\nconst vec3 overhead=vec3(.91,.938,1.),warm=vec3(1.,.258,.14);\nfloat sat(float x){return clamp(x,0.,1.);}\nfloat sq(float x){return x*x;}\nfloat strip(float x,float r){return 1.-smoothstep(.0,r,abs(x));}\nfloat wing(float x,float r){return exp(-abs(x)/r);}\nvec3 cyc(vec3 r,vec3 p){\n // Moving strip lights, two key softboxes, a long back kicker and a warm floor bounce.\n float side=r.x+p.x*.11+sin(p.z*1.35)*.028;\n float far=r.z+p.z*.12;\n float h=r.y+p.y*.18;\n float x=far+sweep*.7-.58;\n float key=strip(h-.2*side-.71,.088)*smoothstep(.19,1.1,side+.58);\n float sc=strip(r.x+.16*far+.32,.104)*smoothstep(.01,1.,h);\n float longKey=wing(h+far*.084-.32,.034)*smoothstep(-1.,-.23,side);\n float sun=strip(x+.22*r.y,.19)*smoothstep(.12,.6,h);\n float farSide=wing(h-.13*side+.05,.052)*smoothstep(.08,.68,side);\n float crest=pow(sat(far-.06*side),9.)*2.;\n return overhead*(.018+.26*sat(h)+2.4*key+.91*sc+4.12*longKey+1.56*sun+.33*crest)\n     +warm*(farSide*2.3+.55*wing(side-.61,.078)*(.49+.51*h));\n}\nvoid main(){\n int m=int(round(id.x));\n float b=id.y;\n vec3 v=normalize(eye*vec3(1.,mirror,1.)-local),N=normalize(n+1e-7);\n if(dot(N,v)<0.)N=-N;\n vec3 R=reflect(-v,N);\n float facing=sat(dot(N,v)),F=pow(1.-facing,3.);\n float key=sat(dot(N,normalize(vec3(.4,.86,-.37))));\n float edge=sat(dot(N,normalize(vec3(-.74,.36,.47))));\n float limb=smoothstep(.18,.95,N.y);\n float side=sat(N.x);\n vec3 shell=paint;\n vec3 e=cyc(R,local),result;\n float rise=smoothstep(.03,.34,local.y);\n float ribbon=strip(local.z+local.x*.66+sweep*4.-2.,.96);\n float stripe=abs(local.x);\n vec3 lit=.13*vec3(.69,.78,1.)+.87*key*overhead+.78*edge*warm+.28*limb+.23*side+.51*ribbon;\n vec3 rim=vec3(.77,.82,.9)*(.44*F*sat(.09+N.y));\n if(m==10){\n  if(b>.88&&local.y>.19&&stripe<.10)shell=vec3(.94,.94,.89);\n  if(b>.88&&abs(stripe-.12)<.008)shell=vec3(.074);\n  if(local.y<.24&&stripe>.39)shell*=.29;\n  result=shell*(lit*vec3(1.02,.82,.81))*(.95-.18*F)*(.54+.46*rise)+e*(.078+.85*F)+rim*.36;\n  result+=vec3(.058,.012,.009)*sat(N.y);\n }else if(m==11){\n  result=vec3(.014,.019,.028)+e*mix(.25,.87,F)*vec3(.83,.91,1.)+rim*.26;\n  result+=strip(local.x+.142,.017)*smoothstep(.75,1.1,local.y)*vec3(.31,.34,.38);\n }else if(m==12){\n  float weave=.022*step(.5,fract(local.x*142.+local.z*110.));\n  result=(.03+weave)*lit+e*(.068+.48*F)+rim*.27;\n }else if(m==13||m==15||m==16){\n  float f=uv.y;\n  vec3 rubber=vec3(.062,.066,.082);\n  if(m==15){\n    rubber=vec3(.19,.20,.23)+.2*smoothstep(.973,1.,f);\n  }else if(m==16){\n    float a=uv.x*6.28318;\n    float spoke=abs(sin(a*7.+f*2.7));\n    float vent=step(.3,sin(a*28.))*step(.54,f);\n    rubber=vec3(.07,.076,.094)+vec3(.12,.13,.14)*(1.-vent*.6);\n    if(cos(a)>.67&&f>.49&&f<.79)rubber=vec3(.63,.045,.005);\n    rubber=mix(rubber,vec3(.019,.023,.027),1.-smoothstep(.19,.3,spoke));\n    rubber+=vec3(.36)*strip(spoke-.19,.042);\n    if(f<.32)rubber=vec3(.052)+.42*strip(f-.28,.016);\n    if(f<.16)rubber=vec3(.61,.51,.38);\n  }else if(b!=0.){\n    rubber+=vec3(.64,.45,.27)*strip(f-.841,.014);\n    if(f>.853&&f<.938&&abs(cos(uv.x*6.28318))>.87)rubber+=.29*step(.22,sin(uv.x*439.));\n    rubber+=vec3(.061)*strip(f-.751,.03);\n  }\n  result=rubber*(.42+.83*rise)*(.16+.61*lit)+e*.084+rim*.44;\n }else if(m==17)result=vec3(.838,.941,1.1);\n else if(m==14)result=vec3(1.41,.012,.022);\n else if(m==18){\n  vec2 t=vec2(b>0.?1.-uv.x:uv.x,uv.y);\n  result=textureLod(signmap,vec2(t.x,(6.+t.y)/8.),.69).rgb*(.41+.74*lit);\n }else result=(.06+e*.24)*lit;\n float alpha=1.;\n if(mirror<0.){\n   alpha=.36*exp(-4.6*max(0.,local.y));\n   result=mix(result,vec3(.053,.045,.055),.47);\n }else{\n   result*=.48+.52*smoothstep(-.03,.115,local.y);\n   result+=.035*warm*pow(sat(1.-key),2.);\n }\n result=clamp(result,vec3(.002),vec3(1.));\n result=pow(result,vec3(1.16));\n color=vec4(result*alpha,alpha);\n}\n", "floor": "#version 300 es\nprecision highp float;\nin vec2 pos;\nuniform vec3 eye,axisX,axisY,axisZ;\nuniform vec2 fov,shift;\nuniform float sweep;\nout vec4 color;\nfloat sat(float f){return clamp(f,0.,1.);}\nfloat foot(vec2 p,float a,float b){\n vec2 r=p*vec2(a,b);\n return pow(r.x*r.x,2.)+pow(r.y*r.y,2.);\n}\nvoid main(){\n vec2 s=(pos-shift)*fov;\n vec3 v=axisZ+axisX*s.x+axisY*s.y;\n if(v.y>-.0005)discard;\n vec3 p=eye-v*(eye.y/v.y);\n vec2 x=p.xz;\n float diffuse=.30*exp(-foot(x,.61,.39));\n float shadow=exp(-foot(x,.911,.449));\n float ao=exp(-foot(abs(x)-vec2(.91,1.46),3.7,3.1));\n float shine=.26*exp(-dot(x-vec2(sweep*3.-1.5,2.8),x-vec2(sweep*3.-1.5,2.8))*.075);\n float veil=diffuse+.87*shadow+.68*ao;\n float lateral=exp(-abs(p.z+2.18)*2.18);\n vec3 rgb=vec3(.371,.363,.39)*shine*(1.-sat(veil));\n rgb+=vec3(.62,.019,.006)*lateral*.147*exp(-abs(p.x)*.46);\n float a=sat(.08*exp(-dot(x,x)*.054)+veil+shine);\n color=vec4(min(rgb,vec3(a)),a);\n}\n"};
// Right-handed coordinates, metres. A car's forward direction is local -Z.
// Circuit geometry uses the same curvilinear coordinate as the data cursor.
const PI=Math.PI,TAU=PI*2,si=Math.sin,co=Math.cos,ab=Math.abs
const plus=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l)}
const along=(p,v,s)=>p.map((x,i)=>x+v[i]*s)
const mul=(p,s)=>p.map(x=>x*s)
const blend=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k))
const up=[0,1,0],side=[1,0,0],front=[0,0,-1]
function mesh(){
 // xyz, normal, uv, material, variation, spare
 let buffer=new Float32Array(11*3072),id=0
 const vertex=(p,n,u,v,m,a=0,b=0)=>{
  if(id+11>buffer.length){const old=buffer;buffer=new Float32Array(old.length*2);buffer.set(old)}
  buffer[id++]=p[0];buffer[id++]=p[1];buffer[id++]=p[2]
  buffer[id++]=n[0];buffer[id++]=n[1];buffer[id++]=n[2]
  buffer[id++]=u;buffer[id++]=v;buffer[id++]=m;buffer[id++]=a;buffer[id++]=b
 }
 const face=(p,q,r,s,m,a=0,u=0,v=0,w=1,h=1,b=0,n=null)=>{
  n=n||unit(cross(sub(q,p),sub(s,p)))
  vertex(p,n,u,v,m,a,b);vertex(q,n,u+w,v,m,a,b);vertex(r,n,u+w,v+h,m,a,b)
  vertex(p,n,u,v,m,a,b);vertex(r,n,u+w,v+h,m,a,b);vertex(s,n,u,v+h,m,a,b)
 }
 const local=(p,x,y,z)=>(a,b,c)=>[0,1,2].map(i=>p[i]+a*x[i]+b*y[i]+c*z[i])
 const box=(p,w,h,l,m,a=0,x=side,y=up,z=front)=>{
  const P=local(p,mul(x,w*.5),mul(y,h*.5),mul(z,l*.5))
  const v=[[-1,-1],[-1,1],[1,1],[1,-1]]
  for(const k of [1,-1]){
   face(...v.map(([i,j])=>P(k,i,j)),m,a,0,0,1,1,0,mul(x,k))
   face(...v.map(([i,j])=>P(i,k,j)),m,a,0,0,1,1,0,mul(y,k))
   face(...v.map(([i,j])=>P(i,j,k)),m,a,0,0,1,1,0,mul(z,k))
  }
 }
 function beam(p,q,w,h,m,a=0){
  const z=unit(sub(q,p)),x=unit(cross(z,ab(z[1])>.99?front:up)),y=cross(x,z)
  box(blend(p,q,.5),w,h,Math.hypot(...sub(q,p)),m,a,x,y,z)
 }
 function surface(fn,U,V,mat,a=0,b=0){
  let prev=[]
  for(let j=0;j<=V;j++){
   const row=[]
   for(let i=0;i<=U;i++){
    const u=i/U,v=j/V,pt=fn(u,v),e=.0005
    const n=unit(cross(sub(fn(u+e,v),fn(u-e,v)),sub(fn(u,v+e),fn(u,v-e))))
    const t=[pt,n,u,v,mat,a,b]
    row.push(t)
    if(i&&j){
     const r=prev[i-1],s=prev[i],q=row[i-1]
     vertex(...r);vertex(...s);vertex(...t)
     vertex(...r);vertex(...t);vertex(...q)
    }
   }
   prev=row
  }
 }
 const finish=()=>buffer.slice(0,id)
 return {surface,face,box,beam,finish}
}
const bell=(d,s)=>Math.exp(-d*d/(s*s))
function circuitPath(index=1){
 const radius=[92,54,80][index],sign=[-1,1,-1][index],swing=[1.49,1.94,1.28][index],extent=radius*swing*.5
 const angle=d=>{
  const x=ab(d),ramp=20
  const a=x<extent-ramp?x:x>extent+ramp?extent:extent-((extent+ramp-x)**2)/(4*ramp)
  return sign*Math.sign(d)*a/radius
 }
 const tangent=d=>[si(angle(d)),0,-co(angle(d))]
 const normal=d=>[co(angle(d)),0,si(angle(d))]
 const table=[[0,0,0]]
 for(let i=1;i<=660;i++)table.push(plus(table[i-1],tangent(i-.5)))
 const pos=(s,w=0,y=0)=>{
  let d=clamp(ab(s),0,659),i=Math.floor(d),p=blend(table[i],table[i+1],d-i)
  const a=angle(s)
  return [p[0]+co(a)*w,y,p[2]*Math.sign(s)+si(a)*w]
 }
 // Both runs are inspected at the same centreline station, never a fabricated time lead.
 const offset=(s,lane)=>sign*(5.62*bell(s-(lane?-6:3),radius*1.07)-2.49)+sign*(lane?1.74:-1.74)
 const point=(s,lane,y=.02)=>pos(s,offset(s,lane),y)
 const align=(s,lane)=>{
  const p=point(s,lane,0)
  const f=unit(sub(point(s+1.5,lane),point(s-1.5,lane)))
  const r=cross(f,up)
  return {p,f,r,steer:angle(s+1.6)-angle(s-1.6)}
 }
 return {pos,point,normal,tangent,align,angle,offset,index,sign,extent}
}
function prototypeShape(lite,beauty=false){
 const {surface,face,beam,box,finish}=mesh()
 const pow=(x,e)=>Math.sign(x)*Math.pow(ab(x),e)
 // Sections are [longitudinal station, lateral centre, height, half width, upper radius, lower radius].
 function loft(profile,m=10,a=0,exp=.75,long=4,around=24){
  const n=profile.length-1
  function interpolate(u){
   let q=clamp(u)*n,i=Math.min(Math.floor(q),n-1),t=q-i
   const r=profile[Math.max(0,i-1)],s=profile[i],p=profile[i+1],e=profile[Math.min(n,i+2)]
   return s.map((x,k)=>mix(x,p[k],t*t*(3-2*t))+.5*t*(1-t)*((p[k]-r[k])*(1-t)-(e[k]-s[k])*t))
  }
  surface((u,v)=>{
   const [z,x,y,rx,ry,bot]=interpolate(u),theta=v*TAU
   return [x+pow(si(theta),exp)*rx,y+pow(co(theta),exp)*(co(theta)>0?ry:bot),-z]
  },n*(lite?2:beauty?long+1:long),lite?Math.min(16,around):beauty?around+10:around,m,a)
  for(const end of [0,n]){
   const [z,x,y,rx,ry,bot]=profile[end]
   surface((u,v)=>[x+pow(si(u*TAU),exp)*rx*v,y+pow(co(u*TAU),exp)*(co(u*TAU)>0?ry:bot)*v,-z],lite?12:24,1,m===10&&z>2.22?12:m,a)
  }
 }
 // Carbon floor and splitter. Fenders and the monocoque are separate volumes.
 loft([[-2.37,0,.133,.87,.052,.05],[-1.7,0,.11,.994,.08,.05],[0,0,.105,.85,.06,.042],[1.65,0,.099,.992,.045,.044],[2.26,0,.10,1.015,.045,.05],[2.43,0,.10,.62,.034,.034]],12,0,.32)
 loft([[-2.22,0,.425,.74,.15,.25],[-1.76,0,.44,.73,.21,.29],[-1.01,0,.50,.65,.22,.32],[-.2,0,.51,.685,.19,.31],[.76,0,.45,.64,.18,.28],[1.25,0,.37,.52,.15,.20],[1.88,0,.30,.37,.12,.15],[2.31,0,.218,.34,.092,.094],[2.41,0,.174,.25,.026,.03]],10,1,.64)
 // Roof surround, curved laminated glass, central intake and fin.
 loft([[-1.84,0,.63,.32,.05,.1],[-1.2,0,.72,.43,.115,.21],[-.6,0,.72,.545,.246,.24],[-.22,0,.70,.545,.28,.22],[.38,0,.64,.579,.212,.16],[.99,0,.556,.48,.07,.08]],10,1,.78,5)
 loft([[-1.04,0,.69,.48,.14,.03],[-.60,0,.714,.566,.277,.05],[-.23,0,.689,.598,.391,.06],[.17,0,.657,.597,.373,.050],[.61,0,.645,.566,.211,.043],[.88,0,.62,.506,.092,.018],[1.02,0,.59,.44,.026,.017]],11,0,.81,7,32)
 loft([[-1.18,0,.813,.29,.022,.07],[-.83,0,.913,.36,.033,.08],[-.46,0,1.02,.378,.052,.048],[-.22,0,1.06,.36,.038,.026],[-.032,0,1.051,.315,.034,.02],[.07,0,1.032,.264,.027,.022]],10,1,.76)
 loft([[-1.85,0,.68,.12,.036,.05],[-1.05,0,.87,.164,.05,.084],[-.54,0,1.002,.15,.11,.055],[-.3,0,1.076,.135,.056,.055]],12,0,.7)
 face([-.01,.631,2.13],[-.01,.856,2.20],[-.01,1.09,.48],[-.01,.59,.20],10,.7)
 beam([0,.856,2.20],[0,1.09,.48],.035,.019,12)
 beam([0,.88,.8],[0,1.19,.34],.021,.021,12)
 // Rear deck gills, antenna mount and rear illuminated strip.
 for(let k of [-1,1])for(let j=0;j<6;j++)
  beam([k*.15,.721-j*.009,1.02+j*.109],[k*.366,.673-j*.012,1.0+j*.109],.034,.023,12)
 // Tail tunnel, wing, diffuser vanes, rain light.
 box([0,.385,2.217],1.809,.334,.093,12)
 box([0,.935,2.226],2.04,.045,.346,12)
 box([0,.908,2.130],2.036,.031,.243,10)
 box([0,.974,2.407],2.03,.086,.031,12)
 box([0,.688,2.17],1.83,.036,.107,12)
 box([0,.429,2.286],.077,.085,.047,14)
 for(let j=-4;j<=4;j++)box([.177*j,.205,2.167],.022,.207,.406,12)
 for(const k of [-1,1]){
  const w=x=>k*x
  function shape(rows,m=10,a=0,e=.70){loft(rows.map(([z,x,...args])=>[z,w(x),...args]),m,a,e)}
  shape([[-2.298,.684,.478,.282,.079,.09],[-2.12,.721,.474,.293,.18,.18],[-1.74,.756,.534,.255,.211,.30],[-1.47,.792,.540,.238,.263,.29],[-1.06,.768,.471,.257,.204,.275],[-.65,.761,.391,.239,.091,.242],[.20,.821,.39,.14,.109,.213],[.665,.78,.413,.194,.135,.246],[1.1,.798,.497,.211,.188,.225],[1.43,.797,.53,.227,.247,.181],[1.78,.794,.468,.22,.218,.16],[2.07,.774,.377,.205,.122,.173],[2.24,.75,.264,.18,.116,.10],[2.28,.72,.213,.12,.052,.06]],10,0,.64)
  shape([[-1.26,.67,.367,.192,.125,.14],[-.90,.713,.342,.261,.175,.153],[-.64,.74,.325,.236,.149,.129],[-.42,.80,.305,.176,.091,.1],[.33,.81,.297,.103,.071,.095],[.79,.787,.333,.16,.098,.092]],12)
  // Pronounced wheel apertures, aero slats, brake ducts.
  for(const l of [-1.462,1.472]){
   const r=l<0?.357:.346,x=w(.884),z=-l
   surface((u,v)=>[x+w((v-.5)*.300),.355+(r+.024)*co(PI*(u-.5)),z+(r+.024)*si(PI*(u-.5))],22,1,12)
   surface((u,v)=>[x+w((v-.5)*.28),.35+r*si(TAU*u),z+r*co(TAU*u)],28,1,13)
   for(const [h,radius,mat] of [[.146,r*1.018,13],[.15,r*.737,15],[.154,r*.668,16]]){
    const ring=c=>[x+w(h),.35+radius*co(c),z+radius*si(c)]
    surface((u,v)=>[x+w(h),.35+radius*co(u*TAU)*v,z+radius*si(u*TAU)*v],beauty?76:36,1,mat,k)
   }
   if(beauty){
    const pt=(rad,a,dep=0)=>[x+w(.156+dep),.35+rad*co(a),z+rad*si(a)]
    for(let j=0;j<9;j++){
     const a=j*TAU/9
     for(const y of [-1,1]){
      beam(pt(.049,a),pt(.226,a+y*.142,.018),.018,.027,12)
      beam(pt(.079,a),pt(.222,a+y*.151,.027),.007,.011,15)
     }
     box(pt(.046,a,.023),.018,.013,.013,15)
    }
    surface((u,v)=>pt(.245+.011*co(v*TAU),TAU*u,.014+.009*si(v*TAU)),64,8,15,k)
    surface((u,v)=>pt(.049,TAU*u,v*.029),44,1,12,k)
    surface((u,v)=>pt(.047*v,TAU*u,.029),44,1,15,k)
   }
   for(let j=0;j<6;j++)box([w(.8),.762-.0105*j,z-.05+j*.04],.244,.014,.017,12)
  }
  // Side skirts and sponsor-free identification panels.
  box([w(.967),.154,-.01],.10,.042,2.19,10)
  beam([w(.976),.304,.74],[w(.974),.15,-.47],.039,.052,10)
  shape([[1.03,.752,.273,.25,.04,.054],[1.63,.727,.247,.21,.06,.04],[1.93,.745,.218,.235,.162,.097],[2.18,.766,.205,.174,.112,.079],[2.268,.748,.213,.159,.033,.035]],12)
  shape([[1.48,.398,.197,.18,.19,.063],[1.99,.405,.19,.15,.087,.049],[2.28,.443,.136,.169,.038,.022]],12)
  for(let j=0;j<3;j++)box([w(.658+j*.087),.208,-2.248],.017,.143,.035,12)
  beam([w(.69),.169,-2.28],[w(.83),.169,-2.269],.018,.011,10)
  shape([[-.981,.861,.473,.031,.014,.123],[-.837,.895,.486,.071,.071,.261],[-.6,.91,.496,.064,.121,.228],[.038,.91,.478,.058,.136,.242],[.48,.902,.475,.071,.143,.222],[.69,.871,.453,.065,.09,.159]],10,.22,.43)
  face([w(.99),.562,.485],[w(1.012),.599,.898],[w(1.013),.35,.968],[w(.99),.317,.558],12)
  for(let j=0;j<4;j++)beam([w(1.002),.548-j*.048,.576],[w(1.018),.568-j*.048,.862],.012,.012,12)
  beam([w(.968),.285,.334],[w(.981),.267,-.948],.018,.038,12)
  beam([w(.977),.276,.434],[w(.981),.248,-.928],.012,.013,10)
  face([w(.979),.587,-.084],[w(.979),.587,.35],[w(.979),.329,.35],[w(.979),.329,-.084],18,k)
  shape([[1.90,.808,.589,.11,.010,.022],[2.027,.804,.50,.168,.036,.041],[2.199,.782,.389,.149,.016,.035]],11)
  for(let j=0;j<3;j++)beam([w(.697),.538-j*.036,-2.034-j*.05],[w(.932),.545-j*.036,-2.010-j*.05],.015,.014,17)
  for(let j=0;j<2;j++)beam([w(.43),.132+.076*j,-2.291+.022*j],[w(.98),.133+.065*j,-2.138+.022*j],.074,.026,12)
  beam([w(.474),.69,-.28],[w(.88),.799,-.493],.036,.036,12)
  shape([[.38,.868,.804,.056,.033,.033],[.47,.865,.825,.122,.054,.044],[.58,.88,.813,.058,.024,.034]],10)
  beam([w(.538),.703,1.059],[w(.56),.74,.09],.035,.038,12)
  beam([w(.28),1.042,.019],[w(.544),.65,-.529],.038,.034,10)
  beam([w(.34),1.008,.421],[w(.576),.651,.224],.031,.027,10)
  // Swan neck supports, end plates, brake lights.
  beam([w(.388),.54,1.942],[w(.388),.973,2.045],.058,.06,12)
  box([w(.388),.973,2.172],.043,.042,.259,12)
  box([w(1.018),.898,2.211],.029,.279,.478,12)
  box([w(1.036),.886,2.211],.008,.035,.447,10)
  box([w(.661),.58,2.293],.605,.096,.033,12)
  for(let i=0;i<2;i++)box([w(.66),.56+i*.045,2.313],.532,.017,.012,14)
  box([w(.68),.667,2.267],.545,.036,.033,10)
  box([w(.884),.235,2.25],.05,.29,.14,12)
  for(let j=0;j<3;j++)box([w(.542+.11*j),.38,2.286],.023,.184,.04,12)
 }
 return finish()
}
;
function environment(path,lite,seed){
 const {pos:P,point:L,normal:R,tangent:F,index,sign}=path
 const {face,beam,box,finish}=mesh(), overlay=mesh()
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // The run-off slopes and the orientation of each stripe are built in metres.
 function road(s,e,a,b,ya,yb,m,k=0,t=1){
  face(P(s,a,ya),P(s,b,yb),P(e,b,yb),P(e,a,ya),m,k,0,s/t,1,(e-s)/t)
 }
 function plate(s,e,j,lo,hi,code=0){
  for(let t=0;t<5;t++){
   const a=mix(e,s,t/5),b=mix(e,s,(t+1)/5)
   face(P(a,j,hi),P(b,j,hi),P(b,j,lo),P(a,j,lo),25,code,t/5,0,.2,1)
  }
 }
 const step=lite?2:1
 for(let s=-400;s<400;s+=step){
  const e=s+step
  road(s,e,-6.8,6.8,0,0,0)
  for(const k of [-1,1]){
   const inside=k===sign
   const curb=inside?ab(s)<67:ab(s)>57&&ab(s)<156
   road(s,e,k*6.8,k*7,0,.002,2,.22)
   road(s,e,k*7,k*8.3,.002,curb?.113:.002,curb?1:2,k*sign,2.15)
   road(s,e,k*8.3,k*8.62,curb?.113:.002,.002,2,.7)
   road(s,e,k*8.62,k*10.4,.002,0,3,inside?0:1)
   road(s,e,k*10.4,k*15.4,0,-.055,inside?4:3,1)
   road(s,e,k*15.4,k*18.4,-.055,.06,4)
   road(s,e,k*18.4,k*41.,.06,.16,4,1)
   road(s,e,k*18.5,k*18.5,.05,1.07,5)
   road(s,e,k*18.5,k*18.99,1.07,1.08,5,1)
   road(s,e,k*18.84,k*18.8,1.08,3.92,6)
   if(s%4===0){
    box(P(s,k*18.84,2.47),.092,3,.079,5,.2,R(s),up,F(s))
    if(!lite)beam(P(s,k*18.8,3.9),P(s+4,k*18.8,3.9),.048,.038,5)
   }
   if(s%12===0&&(inside||ab(s)<70||ab(s)>186))plate(k>0?s:s+11.84,k>0?s+11.84:s,k*18.415,.1,1.18,(Math.floor(s/36)%2)?1:0)
   // Direction change marshals, timing bars and braking distance signs.
   if(s%50===0&&ab(s)<200&&s!==0){
    const signM=ab(s)>0?Math.floor(ab(s)/50)+2:2
    const base=P(s,k*13,1.11)
    box(P(s,k*13,.83),.082,1.66,.085,5,.7,R(s),up,F(s))
    face(P(s-.09,k*13-.98,1.85),P(s-.09,k*13+.98,1.85),P(s-.09,k*13+.98,.75),P(s-.09,k*13-.98,.75),25,signM)
   }
   if(s%16===0&&ab(s)<206&&s!==0){
    const from=13.3*k,end=16.1*k
    road(s,s+.19,from,end,.02,.025,7,1)
    road(s,s+3,12.64*k,13.02*k,.01,.02,2,.3)
   }
  }
  if(ab(s)<=256)for(let j=0;j<2;j++){
   const curve=(d,z)=>P(d,path.offset(d,j)+z,.034+j*.001)
   overlay.face(curve(s,-.61),curve(s,.61),curve(e,.61),curve(e,-.61),8,j,-1,s,2,e-s)
  }
 }
 // Outside grandstand, canopy, terraces and a raised marshal box
 for(let k of [-sign,sign]){
  for(let x=-180;x<=180;x+=12){
   const s=x+5,side=k*19.8
   if(k===-sign&&x>=-111&&x<98){
    const bands=12
    for(let j=0;j<bands;j++){
     const t=j/bands,b0=side+k*(2+13*t),b1=b0+k*13/bands,y=1+7*t
     road(x,x+12,b0,b1,y,y+.02,24,t)
     road(x,x+12,b0,b0,y-7/bands,y,24,t+.15)
     face(P(x,b0,y+.82),P(x+12,b0,y+.82),P(x+12,b0,y),P(x,b0,y),23,t)
    }
    const a=side+20*k
    road(x,x+12,a,a,0,11,26,.1)
    face(P(x,side,12),P(x+12,side,12),P(x+12,a,10),P(x,a,10),24,1)
    road(x,x+12,side,side,12,12.54,2,1)
    plate(k>0?x:x+12,k>0?x+12:x,side,11.93,12.82,0)
    beam(P(x,side+k*2,.02),P(x,side+k*3,11.7),.12,.17,5)
    beam(P(x,a,8.6),P(x,side,11.95),.35,.34,5)
    beam(P(x,a,10.55),P(x,side,11.95),.14,.13,5)
   }else if((k===sign&&x>=56&&x<144)||(k!==sign&&x<-111)){
    const high=3+Math.floor(rand()*3)*3
    const j=k*25
    road(x,x+12,j,j,0,high,26)
    road(x,x+12,j,j+k*7,high,high,5)
    beam(P(x,j,0),P(x,j,high),.29,.36,5)
   }
   if(x%48===0&&ab(x)>0){
    const y=k*(k===sign?17.3:19.7)
    const pole=P(s,y,14.5)
    beam(P(s,y,.02),pole,.175,.175,5)
    box(pole,.55,1.08,3.22,5,.2,R(s),up,F(s))
    for(let a=0;a<7;a++)box(P(s+a*.475-1.5,y-k*.28,14.51),.027,.92,.34,27,0,R(s),up,F(s))
   }
  }
 }
 // Distant trees are alpha-cut canopies, distributed on the outside of the turn.
 for(let i=0;i<(lite?290:630);i++){
  const s=rand()*620-310,k=rand()>.25?-sign:sign
  let dist=k===sign?25+rand()*10:42+rand()*95
  if(k===sign&&ab(s)<126)continue
  let w=3+rand()*5,y=7+rand()*13,mid=P(s,k*dist,0)
  const dir=[si(i),0,co(i)]
  const l=along(mid,dir,-w),r=along(mid,dir,w)
  face(along(l,up,y),along(r,up,y),r,l,22,rand())
 }
 for(const s of [-180,-87,105,191]){
  for(const k of [-1,1]){
   const j=k*16.9
   for(let t of [-.75,.75])beam(P(s+t,j,.01),P(s+t,j,7.46),.29,.28,5)
   for(let y=0;y<8;y++)beam(P(s-.75,j,y),P(s+.75,j,y+1),.06,.08,5)
  }
  box(P(s,0,7.08),34.2,1.81,1.47,5,0,R(s),up,F(s))
  for(let a=-1;a<=1;a++){
   for(let k of [-1,1]){
    let v=s+.751*k
    face(P(v,10.9*a+5.45*k,7.98),P(v,10.9*a-5.45*k,7.98),P(v,10.9*a-5.45*k,6.21),P(v,10.9*a+5.45*k,6.21),25,ab(a))
   }
  }
 }
 return [finish(),overlay.finish()]
}
;
function textures(seed,brand){
 const W=512,raw=new Uint8Array(W*W*4)
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24}
 const octaves=[4,16,64,128].map(n=>[n,new Uint8Array(n*n).map(()=>rnd())])
 const lookup=(i,x,y)=>{
  const [n,p]=octaves[i],px=x*n/W,py=y*n/W,u=Math.floor(px),v=Math.floor(py),a=ease(px-u),b=ease(py-v)
  const get=(dx,dy)=>p[((v+dy)%n)*n+(u+dx)%n]
  return mix(mix(get(0,0),get(1,0),a),mix(get(0,1),get(1,1),a),b)
 }
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){
  const q=(j*W+i)*4
  raw[q]=rnd();raw[q+1]=Math.round(.44*lookup(0,i,j)+.28*lookup(1,i,j)+.19*lookup(2,i,j)+.09*lookup(3,i,j))
  raw[q+2]=lookup(2,i,j);raw[q+3]=255
 }
 const map=document.createElement('canvas');map.width=1024;map.height=1024
 const g=map.getContext('2d'),white='#f7f7f3',red='#db161b',dark='#12131a'
 for(let j=0;j<8;j++){
  g.save();g.translate(0,j*128)
  g.fillStyle=j===0?dark:j===1?red:white;g.fillRect(0,0,1024,129)
  g.fillStyle=j>=2&&j<=5?dark:white
  g.textBaseline='middle';g.textAlign='center';g.font='italic 950 106px Helvetica Neue, Arial, sans-serif'
  if(j<=1){
   for(let i=0;i<2;i++){
    g.fillStyle=white;g.fillText(brand,306+512*i,71,344)
    g.fillStyle=j?white:red
    for(let k=0;k<3;k++){
     g.setTransform(1,0,-.54,1,92+i*512+k*29,j*128);g.fillRect(0,24,17,80);g.resetTransform();g.translate(0,j*128)
    }
   }
  }else{
   g.scale(j>=6?5:3.6,1)
   g.fillStyle=dark
   g.fillText(j>=6?(j===6?'08':'06'):['APEX','50','100','150'][j-2],512/(j>=6?5:3.6),70,216)
  }
  g.restore()
 }
 return {raw,map,W}
}
function motor(canvas,o){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:!!o.showcase,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'})
 if(!gl)throw Error('WebGL 2 unavailable')
 const buffers=[],pipes=[],tex=[],arrays=[]
 const lite=o.quality==='lite'||matchMedia('(pointer:coarse)').matches
 const sidePx=lite?768:1536,T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER
 function program(v,f){
  const p=gl.createProgram(),locations={},textures=['grain','signmap','depthMap','shot']
  pipes.push(p)
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   const {name}=gl.getActiveUniform(p,i),loc=gl.getUniformLocation(p,name)
   if(textures.includes(name))gl.uniform1i(loc,textures.indexOf(name))
   else locations[name]=loc
  }
  return obj=>{
   gl.useProgram(p)
   for(const k of Object.keys(obj)){
    const u=locations[k],v=obj[k]
    if(!u)continue
    if(typeof v==='number')gl.uniform1f(u,v)
    else if(v.length===2)gl.uniform2fv(u,v)
    else gl.uniform3fv(u,v)
   }
  }
 }
 const draw=o.showcase?program(SHADERS.beautyV,SHADERS.beautyF):program(SHADERS.v,SHADERS.f)
 const sky=o.showcase?program(SHADERS.sv,SHADERS.floor):program(SHADERS.sv,SHADERS.sf)
 const bind=(j,x)=>{gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(T,x)}
 const initTexture=(j,depth=false)=>{
  const t=gl.createTexture();tex.push(t);bind(j,t)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,depth?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,j?gl.CLAMP_TO_EDGE:gl.REPEAT)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,j?gl.CLAMP_TO_EDGE:gl.REPEAT)
  return t
 }
 const grade=o.showcase?null:program(SHADERS.sv,SHADERS.lens)
 const {raw,map,W}=textures(o.seed??13587,String(o.label||'APEX').slice(0,16))
 initTexture(0);gl.texImage2D(T,0,gl.RGBA,W,W,0,gl.RGBA,gl.UNSIGNED_BYTE,raw);gl.generateMipmap(T)
 initTexture(1);gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);gl.generateMipmap(T)
 const screen=initTexture(3)
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 const z=initTexture(2,true)
 gl.texParameteri(T,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
 gl.texParameteri(T,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
 gl.texImage2D(T,0,gl.DEPTH_COMPONENT24,sidePx,sidePx,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
 const fb=gl.createFramebuffer()
 gl.bindFramebuffer(F,fb);gl.framebufferTexture2D(F,gl.DEPTH_ATTACHMENT,T,z,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow map not supported')
 gl.bindFramebuffer(F,null)
 function part(data){
  const v=gl.createVertexArray(),b=gl.createBuffer();arrays.push(v);buffers.push(b)
  let count=0
  gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b)
  for(let j=0;j<4;j++){
   gl.enableVertexAttribArray(j)
   gl.vertexAttribPointer(j,[3,3,2,3][j],gl.FLOAT,false,44,[0,12,24,32][j])
  }
  function fill(a){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);count=a.length/11}
  if(data)fill(data)
  return {fill,paint:()=>{gl.bindVertexArray(v);gl.drawArrays(gl.TRIANGLES,0,count)},get tris(){return Math.round(count/3)}}
 }
 const shell=part(prototypeShape(lite&&!o.showcase,!!o.showcase)),scene=part(),line=part()
 let path=null,count=0,pose=null,sw=0,sh=0
 const cache=new Map()
 function set(index){
  if(path?.index===index)return
  path=circuitPath(index)
  if(!cache.has(index))cache.set(index,environment(path,lite,o.seed??13587))
  const [solid,stripe]=cache.get(index)
  scene.fill(solid);line.fill(stripe)
 }
 function resize(w,h){if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}}
 function studio(state,aspect){
  const tilt=clamp(number(state.height,1.74),.07,12),angle=number(state.angle,.96),radius=number(state.radius,7.72)
  const eye=[si(angle)*radius,tilt,-co(angle)*radius]
  const fov=clamp(number(state.fov,26),8,106)
  const target=state.focus||[0,.48,-.08]
  const c=pose=lib.camera(eye,target,fov,aspect,number(state.roll,0))
  const sweep=clamp(number(state.sweep,.52))
  const u={...c,paint:state.paint||o.paint||[.639,.012,.009],shift:state.shift||[0,0],sweep}
  gl.bindFramebuffer(F,null)
  gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);sky(u);gl.drawArrays(gl.TRIANGLES,0,3)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  draw({...u,mirror:-1});shell.paint()
  gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT)
  draw({...u,mirror:1});shell.paint()
  gl.bindVertexArray(null);count++
 }
 function frame(state,aspect){
  if(o.showcase)return studio(state,aspect)
  const idx=clamp(Math.round(number(state.bend,1)),0,2)
  set(idx)
  const progress=clamp(number(state.progress,.5))
  const station=clamp(number(state.metres,mix(-164,192,progress)),-225,226),gap=clamp(number(state.gap,0),-12,12)
  const a=path.align(station,0),b=path.align(station+gap,1)
  const eyes=[a,b],mid=blend(a.p,b.p,.5)
  const c=pose=circuitShot(path,station,mid,aspect,state)
  const solar=unit(o.sun||[-.6,.749,-.639])
  const axisLight=unit(cross(up,solar)),axisTop=cross(solar,axisLight)
  const u={...c,solar,axisLight,axisTop,shadeOrigin:mid,
   shadowSize:sidePx,herePos:a.p,therePos:b.p,hereF:a.f,thereF:b.f,station,
   trace:clamp(number(state.trace,.93)),bodyColor:o.bodyColor||[.958,.059,.02],rivalColor:o.rivalColor||[.60,.828,1.]}
  const env={base:[0,0,0],forward:front,right:side,spin:0,brake:0,car:0}
  gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  for(const j of [1,0]){
   gl.bindFramebuffer(F,j?fb:null)
   bind(2,j?null:z)
   gl.viewport(0,0,j?sidePx:canvas.width,j?sidePx:canvas.height)
   gl.clear(gl.DEPTH_BUFFER_BIT)
   if(!j){
    sky(u);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
   }
   draw({...u,pass:j,...env})
   scene.paint()
   for(let k=0;k<2;k++){
    let car=eyes[k]
    draw({base:car.p,forward:car.f,right:car.r,car:k+1,spin:(station+gap*k)/.35,brake:clamp(number(k?state.otherBrake:state.brake,0))})
    shell.paint()
   }
  }
  if(u.trace>.001){
   draw(env);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
   line.paint();gl.depthMask(true);gl.disable(gl.BLEND)
  }
  gl.bindVertexArray(null)
  if(!lite||o.cinema){
   bind(3,screen)
   const width=canvas.width,height=canvas.height
   if(sw!==width||sh!==height){
    gl.texImage2D(T,0,gl.RGB,sw=width,sh=height,0,gl.RGB,gl.UNSIGNED_BYTE,null)
   }
   gl.copyTexSubImage2D(T,0,0,0,0,0,width,height)
   grade({...u,size:[width,height],pace:clamp(number(state.pace,0))})
   gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3)
  }
  count++
 }
 function destroy(){
  for(const v of arrays)gl.deleteVertexArray(v)
  for(const b of buffers)gl.deleteBuffer(b)
  for(const p of pipes)gl.deleteProgram(p)
  for(const t of tex)gl.deleteTexture(t)
  gl.deleteFramebuffer(fb);cache.clear()
 }
 return {frame,resize,destroy,stats:()=>({width:canvas.width,height:canvas.height,triangles:o.showcase?shell.tris*2:scene.tris+line.tris+shell.tris*2,carTris:shell.tris,pose,count})}
}
;
function circuitShot(path,s,focus,aspect,state){
 const view=clamp(number(state.view,0),0,3),k=path.sign
 const [lat,back,h,lead,aim,fov,roll]=state.shot||lib.rail([
  [0,-6.25*k,11.7,5.45,1.55,.55,32,-.029*k],
  [1,3.45*k,6,23.6,.6,.45,35,0],
  [2,6.41*k,-12.,3.25,-.3,.50,29,.014*k],
  [3,-4.23*k,8.2,1.56,.8,.72,35,-.024*k]
 ],view)
 const tangent=path.tangent(s),side=path.normal(s),yaw=number(state.yaw,0)
 const p=along(along(focus,side,lat*co(yaw)-back*si(yaw)),tangent,-back*co(yaw)-lat*si(yaw))
 p[1]=clamp(h+number(state.pitch,0)*10.,.52,72)
 const target=along(along(focus,tangent,lead),side,number(state.offset,0))
 target[1]=aim
 const hf=1+clamp((1.45-aspect)/1.45,0,1)*.79+.67*clamp((.89-aspect)/.465,0,1)
 const lens=clamp(fov*hf/number(state.zoom,1),14,90)
 return lib.camera(p,target,lens,aspect,number(state.roll,roll||0))
}
lib.circuit=(canvas,options)=>attach(canvas,options,motor)
lib.showcase=(canvas,options={})=>lib.circuit(canvas,{...options,showcase:true})
lib.circuitPoint=(metres,lane=0,bend=1)=>circuitPath(clamp(Math.round(bend),0,2)).align(clamp(metres,-225,226),lane?1:0)

})();
})(globalThis.PidanScene=globalThis.PidanScene||{});
