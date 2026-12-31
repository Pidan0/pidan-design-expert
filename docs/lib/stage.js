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
const SHADERS={"geometry": "#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 at;\nlayout(location=1) in vec2 coords;\nlayout(location=2) in vec4 attr;\nuniform vec3 eye,axisX,axisY,axisZ;\nuniform vec2 fov,screen,wingPos,wingAxis;\nuniform vec4 cue;\nout vec2 uv;\nout vec3 P;\nflat out vec4 M;\nout float fade;\nvoid main(){\n float tm=cue.x;\n P=at;M=attr;uv=coords;fade=1.;\n if(attr.x==3.){\n  P.x=attr.y*(wingPos.x+at.x*wingAxis.x);\n  P.y=at.y+4.42;P.z=wingPos.y+at.x*wingAxis.y;\n }\n if(attr.x==6.){\n  float n=abs(attr.y),s=sign(attr.y),b=attr.z;\n  float arc=sin(tm*1.12+n*.29),phase=cue.z;\n  vec3 end=vec3(0.);\n  float rad=1.;\n  if(b==0.){\n   end=vec3(s*(at.x*s+(-4.+n*1.84)+phase*8.+arc*3.1),16.+n*.72,-6.+n*1.8);\n   rad=.8+n*.10;\n  }else if(b==1.){\n   end=vec3(s*(n*.36+phase*6.2+arc*1.1),14.,1.8+sin(tm+n*1.1)*4.);\n   rad=1.16;\n  }else if(b==2.){\n   end=vec3(s*(-1.82+n*1.19+sin(tm*.73+n*.2)*5.+phase*10.),-.55,4.6+cos(tm*.84+n*.34)*4.8);\n   rad=1.32;\n  }else{\n   end=vec3(.21*attr.y,-.08,1.03);rad=.42+abs(attr.y)*.53;\n  }\n  float u=coords.y;\n  vec3 across=normalize(cross(end-at,eye-at));\n  float radius=mix(.055,rad*cue.y,u);\n  P=mix(at,end,u)+across*(2.*coords.x-1.)*radius;\n  uv=vec2((2.*coords.x-1.)*radius,u);fade=radius;\n }\n if(attr.x==7.)P+=((coords.x-.5)*axisX+(coords.y-.5)*axisY)*attr.y;\n vec3 V=P-eye;\n float z=dot(V,axisZ);\n gl_Position=vec4(vec2(dot(V,axisX),dot(V,axisY))/fov,z*1.00625-1.,z);\n gl_PointSize=1.;\n if(attr.x==8.){\n  float size=attr.y*screen.y/(2.*fov.y*max(z,.01));\n  gl_PointSize=clamp(size,1.,96.);\n  fade=clamp(size,0.,1.);\n }\n}\n", "surface": "#version 300 es\nprecision highp float;\nin vec2 uv;\nin vec3 P;\nflat in vec4 M;\nin float fade;\nuniform vec3 eye,light,secondary;\nuniform vec4 cue,gains;\nuniform vec2 screen;\nuniform sampler2D noiseMap;\nout vec4 color;\nconst vec3 white=vec3(1.,.98,.94);\nconst vec3 steel=vec3(.34,.51,.83);\nfloat sat(float a){return clamp(a,0.,1.);}\nfloat sq(float a){return a*a;}\nfloat noise(vec2 p){\n vec2 f=fract(p); f=f*f*(3.-2.*f);\n return textureLod(noiseMap,(floor(p)+f+.5)/256.,0.).x;\n}\nfloat fb(vec2 p){\n mat2 A=mat2(1.61,1.29,-1.29,1.61);\n float v=.51*noise(p);p=A*p+3.7;\n v+=.265*noise(p);p=A*p-11.;\n v+=.136*noise(p);p=A*p;\n return v+.089*noise(p);\n}\nfloat speck(vec2 p){\n vec2 cell=floor(p);float r=noise(cell);\n return smoothstep(.922,.992,r)*(1.-smoothstep(.03,.24,length(fract(p)-.5)));\n}\nvec3 eclipse(vec2 st,float t){\n vec2 q=st-vec2(0,6.76);\n float r=length(q);\n float d=r-5.36;\n float aa=clamp(fwidth(d),.012,.18);\n vec2 a=q/(r+.0001);\n float knot=fb(a*3.4+vec2(.16*t,-.32*t)+r*.08);\n float wisps=fb(a*12.8+1.62*knot+vec2(-r*.412,t*.108));\n float fire=fb(a*46.+.51*t-r*.73+wisps*1.68);\n float dust=fb(st*.36+wisps+vec2(t*.105,0.));\n float flow=fb(a*160.+r*2.+t*.19);\n float D=d+.093*(fire-.5)+.048*(flow-.4);\n float plasma=pow(sat(wisps*.72+.51*knot+.34*fire-.31),2.);\n float glow=1.2*pow(max(.12,knot*1.61),1.6)*(.42+wisps);\n float mask=smoothstep(-aa*.6,aa*.72,D);\n vec3 base=light*(.008+.018*dust)+steel*.003;\n vec3 corona=light*(.56*exp(-.66*abs(D))*glow+2.22*exp(-3.25*abs(D))*plasma);\n corona+=mix(light,vec3(.94),.35)*(.66+glow*glow*1.32)*exp(-22.*abs(D));\n corona+=light*pow(1.55*max(.05,fire),3.)*exp(-max(.0,D)*3.57)*mask;\n corona+=light*max(0.,1.42*flow-.2)*.34*pow(wisps*1.36,3.5)*exp(-.87*abs(D))*mask;\n base+=corona*mix(.04,1.,mask);\n base+=light*vec3(1.,.85,.76)*.3*exp(-.21*abs(D))*dust*mask;\n base+=light*(speck(st*8.+vec2(0.,-t*.75))*.79+speck(st*14.+3.)*.19)*mask*(.12+dust);\n float flicker=.75+.42*pow(sat(.5-.5*a.y),2.);\n return base*flicker;\n}\nvec3 screenPrint(vec2 p,float t){\n float u=abs(p.x),y=p.y;\n float X=u*.46+1.64*fb(vec2(u*.21-t*.067,y*.16)+40.);\n float w=y*.5+fb(vec2(X*.7,y*.66+t*.3))*.72;\n float line=w+sin(X*.7+t*.28)*1.13-X*.45+fb(vec2(X*.83,w*.63)+6.1)*.8;\n float fibre=abs(sin((line)*48.));\n float sparks=speck(vec2(p.x,p.y-t*.09)*12.)*2.;\n float bands=exp(-abs(line+1.37)*2.63)+.33*exp(-abs(line+.26)*1.35);\n float ridge=pow(fb(vec2(X,line*19.+t*.27))*1.61,3.3);\n return light*(.05+bands*ridge*(1.7+fibre)+sparks*.58)*(.095+.92*pow(fb(vec2(X*.43,y*.2)),2.));\n}\nvoid main(){\n int m=int(M.x+.5);\n vec3 c=vec3(.001);\n float t=cue.x;\n vec2 v=gl_FragCoord.xy/screen;\n vec3 dir=normalize(P-eye);\n vec3 whiteBeam=mix(steel,white,.42);\n float energy=cue.w;\n if(m==2){\n  c=eclipse(P.xy,t);\n  c+=screenPrint(P.xy+vec2(0.,-.3),t)*smoothstep(5.,14.,abs(P.x))*.5;\n  c*=1.-smoothstep(10.8,16.,P.y);\n  c*=1.-smoothstep(17.,25.,abs(P.x));\n  c*=gains.x;\n }else if(m==3||m==9){\n\n  float rim=min(min(uv.x,1.-uv.x),.5*min(uv.y,1.-uv.y));\n  vec2 tile=uv*vec2(7.,16.);\n  float seam=step(.016,min(fract(tile.x),fract(tile.y)));\n  vec2 co=vec2((uv.x-.5)*3.4+(m==3?10.2:13.+M.z*1.83),P.y+1.5);\n  c=(screenPrint(co,t)+light*.051*uv.y)*mix(.58,1.,seam)*gains.x;\n  c*=.89+.11*cos(co.y*301.);\n  if(rim<.006)c=vec3(.006);\n  if(m==3&&uv.y<.016)c+=light*.38;\n }else if(m==1){\n  vec3 mirrored=dir*vec3(1.,-1.,1.);\n  float k=(-8.8-P.z)/min(-.025,mirrored.z);\n  vec2 pt=P.xy+mirrored.xy*k;\n  float micro=noise(P.xz*vec2(7.,143.));\n  float swell=fb(P.xz*vec2(.45,16.)+.23*t);\n  vec2 refl=pt-vec2(0,6.76)+vec2(1.3*(micro-.5),2.77*(swell-.5));\n  float line=abs(length(refl)-5.36);\n  float sheen=max(0.,.76-abs(dir.y)*.5);\n  float haze=exp(-abs(P.x)*.26)*.24;\n  float runway=float(P.z>4.&&abs(P.x)<2.18);\n\n  float mottle=(.39+.9*micro)*(.42+swell);\n  vec2 marks=abs(fract(P.xz*vec2(.98,.72))-.5);\n  float seam=smoothstep(.48,.5,max(marks.x,marks.y));\n  c=light*(.011+.29*exp(-line*.84)+.33*exp(-line*4.)+haze+runway*.09)*gains.x;\n  c+=whiteBeam*.12*exp(-abs(P.x)*1.5)*gains.z;\n  c+=secondary*.083*pow(.5+.5*sin(4.*P.x),14.)*gains.y;\n  c*=mottle*sheen*(1.-.67*seam)*(.16+.84*(1.-M.y));\n  // A local follow spot helps identify the sightline target when preview haze is low.\n  float spotRadius=length(P.xz-vec2(0.,1.8));\n  c+=vec3(.66,.72,.84)*(1.-gains.w)*(.06*exp(-spotRadius)+.29*(1.-smoothstep(.66,1.18,spotRadius)))*mottle;\n  float shadow=exp(-sq(P.x*5.))*smoothstep(1.7,2.,P.z)*(1.-smoothstep(2.,9.,P.z));\n  c*=1.-.84*shadow;\n }else if(m==0){\n  c=light*.002+steel*abs(.018*sin(P.y*90.))*M.y;\n }else if(m==4){c=(M.z>.5?whiteBeam:light)*M.y*(.52+.32*sin(P.x*.64+t))*gains.x;\n }else if(m==5){\n  vec3 N=normalize(cross(dFdx(P),dFdy(P)));\n  c=mix(vec3(.0015),light*.38,pow(1.-abs(dot(dir,N)),3.8));\n  c+=.008*whiteBeam;\n  float rim=pow(1.-min(1.,abs(dot(dir,N))),2.);\n  c+=(1.-gains.w)*vec3(.69,.8,.98)*(rim*.67+.48*max(0.,N.y)*max(0.,N.y));\n }else if(m==6){\n  float band=M.z;\n  float n=abs(M.y);\n  float x=abs(uv.x/max(fade,.001));\n  float depth=uv.y;\n  float intensity=exp(-x*x*(band==1.?9.:5.2))+.12*(1.-smoothstep(.3,1.,x));\n  float smoke=fb(v*vec2(12.,7.)+vec2(t*.27,-t*.18)+M.y*.09);\n  float ramp=(1.-smoothstep(.66,1.,depth))/(1.+3.47*depth);\n  float flicker=.82+.18*sin(t*1.65+n*.64+M.z*2.);\n  vec3 tint=band==2.?secondary:light;\n  if(band==3.){tint=whiteBeam;ramp=.14+.77*depth;}\n  float power=band<1.5?gains.y:gains.z;\n  c=tint*power*(band==1.?.61:1.)*intensity*ramp*M.w*flicker*(.2+1.55*smoke*smoke);\n  color=vec4(c*energy*gains.w,1.);return;\n }else if(m==7){\n  vec2 pos=uv*2.-1.;\n  float rad=length(pos);\n  float spot=pow(1.-sat(rad),3.)*.53+exp(-rad*16.)*1.62+5.*(1.-smoothstep(.0,.063,rad));\n  float flare=exp(-abs(pos.y)*80.-abs(pos.x)*4.)*.39;\n  vec3 tint=M.w==1.?secondary:light;\n  float blink=.83+.17*sin(P.x*.8+P.y*2.+t*1.8);\n  c=M.z*(tint*(spot+flare)+vec3(1.08)*exp(-rad*35.))*energy*blink;\n  color=vec4(c*mix(.48,1.,gains.w),1.);return;\n }else if(m==8){\n  vec2 pt=gl_PointCoord*2.-1.;\n  float r=length(pt);\n  if(M.w<.5){\n   float a=length(vec2(pt.x*1.78,(pt.y+.38)*1.55));\n   float b=length(vec2(pt.x*.94,(pt.y-1.35)*1.23));\n   if(a>1.&&b>1.)discard;\n   c=(light*.064+steel*.044)*pow(sat(min(a,b)),4.)*M.z*(1.-smoothstep(-.82,.47,pt.y));\n   c+=vec3(.0011);\n  }else{\n   if(r>1.)discard;\n   c=mix(light,whiteBeam,step(2.16,M.z))*M.z*(1.-.64*r)*(.65+.33*cos(t*2.+P.z*7.+P.x));\n   c*=fade;\n  }\n }\n float fog=clamp((length(P-eye)-5.)*.003,0.,.16);\n c+=mix(steel*.058,light*.091,.5+.5*sin(P.x*.25))*fog;\n color=vec4(c*energy,1.);\n}\n", "screen": "#version 300 es\nout vec2 uv;\nvoid main(){\n vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));\n uv=p;gl_Position=vec4(p*2.-1.,0.,1.);\n}\n", "finish": "#version 300 es\nprecision highp float;\nuniform sampler2D frame,localHalo,midHalo,haze,noiseMap;\nuniform vec2 stepUV;\nuniform float time;\nin vec2 uv;\nout vec4 color;\nvec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}\nfloat n(vec2 p){\n vec2 f=fract(p);return texture(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).x;\n}\nvoid main(){\n vec3 a=texture(frame,uv).rgb;\n vec3 b=texture(localHalo,uv).rgb;\n vec3 c=texture(midHalo,uv).rgb;\n vec3 d=texture(haze,uv).rgb;\n vec2 p=uv*vec2(10.5,6.)+vec2(time*.16,time*.08);\n float smoke=n(p)*.51+n(p*2.25-time*.2)*.30+n(p*4.6)*.15+n(p*9.8)*.04;\n // Thin the aerial light near the crowd in the foreground.\n vec3 source=a+b*.18+c*.17+d*(.11+.23*smoothstep(.12,.42,uv.y))*(.28+1.27*smoke);\n float vignette=1.-.68*dot(uv-.5,uv-.5);\n source=film(max(vec3(.0),.94*source*vignette-vec3(.002)));\n source=pow(source,vec3(.48))*.99+vec3(.009,.012,.021);\n float grain=texture(noiseMap,gl_FragCoord.xy/256.).y-.5;\n color=vec4(source+grain*.024,1.);\n}\n", "blur": "#version 300 es\nprecision highp float;\nuniform sampler2D frame;\nuniform vec2 stepUV;\nin vec2 uv;\nout vec4 color;\nvoid main(){\n vec3 c=texture(frame,uv).rgb*4.;\n c+=texture(frame,uv+stepUV).rgb+texture(frame,uv-stepUV).rgb;\n c+=texture(frame,uv+vec2(stepUV.x,-stepUV.y)).rgb+texture(frame,uv+vec2(-stepUV.x,stepUV.y)).rgb;\n color=vec4(c*.125,1.);\n}\n"};
// A metre-scale stage, Y up. The camera from the central stalls faces -Z.
// Each vertex = XYZ / horizontal,vertical UV / material and three group parameters.
const actor=[0,1.46,1.8],sideSeat=[23,6.2,15.5]
function wing(fix,sign=1){
 const a=mix(-.16,-.66,fix)
 return {center:[9.25*sign,4.42,7.3-5.15*fix],tangent:[Math.cos(a)*sign,0,Math.sin(a)],size:[3.4,8.5]}
}
function occlusion(eye=sideSeat,aim=actor,fix=0){
 const w=wing(fix,eye[0]>=0?1:-1),T=w.tangent
 const D=aim.map((v,i)=>v-eye[i]),P=w.center.map((v,i)=>v-eye[i])
 const cross=(x,y)=>x[0]*y[2]-x[2]*y[0],den=cross(D,T)
 if(Math.abs(den)<1e-6)return false
 const q=cross(P,T)/den,delta=cross(P,D)/den
 return q>0&&q<1&&Math.abs(delta)<w.size[0]/2&&Math.abs(D[1]*q-P[1])<w.size[1]/2
}
function makeHouse(seed=11382,lite=false){
 let group=[]
 const O=group,A=[],B=[],G=[]
 const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const TAU=2*Math.PI
 const vertex=(p,u,v,material)=>group.push(...p,u,v,...material)
 const quad=(a,b,c,d,k,u=1,v=1)=>{
  vertex(a,0,0,k);vertex(b,u,0,k);vertex(c,u,v,k)
  vertex(a,0,0,k);vertex(c,u,v,k);vertex(d,0,v,k)
 }
 const face=(x,y,z,w,h,k)=>quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],k)
 const tile=(x,y,z,w,d,k)=>quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],k)
 const side=(x,y,z,d,h,k)=>quad([x,y,z-d/2],[x,y,z+d/2],[x,y+h,z+d/2],[x,y+h,z-d/2],k)
 const box=(x,y,z,w,h,d,k)=>{
  face(x,y,z+d/2,w,h,k);face(x,y,z-d/2,w,h,k)
  side(x-w/2,y,z,d,h,k);side(x+w/2,y,z,d,h,k)
  tile(x,y+h,z,w,d,k);tile(x,y,z,w,d,k)
 }
 const dot=(x,y,z,size,power=1,kind=0)=>{
  const old=group;group=G
  const p=[x,y,z]
  quad(p,p,p,p,[7,size,power,kind]);group=old
 }
 const beam=(x,y,z,no,bank,strength)=>{
  const old=group;group=B
  const p=[x,y,z];quad(p,p,p,p,[6,no,bank,strength])
  group=old
 }
 const black=[0,.065,0,0],deck=[1,0,0,0],edge=(p=1,c=0)=>[4,p,c,0]
 // Rear screen, central riser and three stair runs.
 face(0,-1,-8.82,51,21,[2,0,0,0])
 tile(0,-1.24,6,77,69,[1,1,0,0])
 box(0,-1.2,-2.25,38,1.15,13,black)
 tile(0,0,-2.25,38,13,deck)
 tile(0,.012,4.16,38,.055,edge(.9))
 tile(0,.01,-3,38,.05,edge(.66))
 for(let i=0;i<5;i++){
  const h=.182*(i+1),z=-3.5-i*.55
  box(0,.001,z,28-i*.84,h,.54,black)
  tile(0,h+.015,z,28-i*.84,.52,deck)
  face(0,h-.03,z+.272,28-i*.84,.024,edge(.68))
 }
 box(0,-1.22,9.75,4.15,1.16,11.04,black)
 tile(0,0,9.75,4.15,11.04,deck)
 for(const sign of [-1,1]){
  for(let i=0;i<12;i++){
   tile(2.02*sign,.005,4.7+i*.91,.075,.84,edge(1.5))
   side(2.078*sign,-.12,4.7+i*.91,.84,.055,edge(.7))
   if(i%2===0)dot(2*sign,.08,4.7+i*.91,.8,.33)
  }
  for(let i=0;i<28;i++)face(sign*(2.34+i*.61),-.16,4.258,.52,.043,edge(.58))
  // Rotating LED wing. Same dimensions are used by the line-of-sight test.
  const w=wing(0,sign)
  face(0,-w.size[1]/2,0,w.size[0],w.size[1],[3,sign,0,0])
  for(let j=0;j<4;j++){
   const x=sign*(11.5+j*2.8),h=10.8-j*1.63
   box(x,0,-3+j*1.22,2.18,h,.16,black)
   face(x,0,-2.90+j*1.22,2.15,h,[9,sign,j,0])
  }
  for(let j=0;j<9;j++){
   box(14*sign,10.8-.59*j,2.2+.015*j*j,1.27,.56,1.3,black)
   face(14*sign,10.8-.59*j,2.88+.015*j*j,1.2,.035,[0,.15,0,0])
  }
  for(let i=0;i<8;i++){
   const x=sign*(4.85+i*1.33),z=-3.02+Math.pow(i/7,2)*5
   box(x,.02,z,.43,.18,.45,black)
   dot(x,.234,z,2.8,1.9,1)
   beam(x,.22,z,sign*(i+1),0,.68+.35*(i%2))
  }
  for(let i=0;i<9;i++){
   const x=sign*(.84+i*1.05)
   box(x,.03,-5.96,.31,1.1,.35,black)
   dot(x,1.2,-5.96,2.4,.94)
   if(i%2===0)beam(x,1.14,-5.96,sign*(i+1),1,.8)
  }
  // In-air fixtures under a curved bridge.
  for(let i=0;i<47;i++){
   const x=sign*(i+.5)*.48,y=13.62-x*x*.011,z=4.25-x*x*.017
   box(x,y,z,.51,.40,.34,[0,.072,0,0])
   face(x,y+.16,z+.192,.5,.034,edge(.46,1))
   if(i%3===1){
    box(x,y-.48,z,.36,.51,.42,black)
    dot(x,y-.5,z,1.96,.84,i%2)
    if(i%6===1)beam(x,y-.51,z,sign*(1+(i-1)/6),2,.64)
   }
  }
  for(let i=0;i<33;i++){
   const t=(i+.4)*Math.PI/33,rad=7.04,x=sign*rad*Math.sin(t),y=6.76+rad*Math.cos(t)
   dot(x,y,-8.62,.42,.55,0)
  }
  for(let i=0;i<19;i++){
   let x=sign*(i+.5)*1.15
   dot(x,12.59-x*x*.01,-6.87,.68,.47,i%4===0?1:0)
  }
 }
 // Singer model: tapered solids, head, sleeves, legs, microphone and stand.
 const singer=[5,0,0,0]
 const segment=(a,b,ra,rb,mat=singer)=>{
  const axis=b.map((q,i)=>q-a[i]),n=Math.hypot(...axis),T=axis.map(z=>z/n)
  let nx=[T[1],-T[0],0],d=Math.hypot(...nx)
  nx=d<1e-6?[1,0,0]:nx.map(x=>x/d)
  const ny=[T[1]*nx[2]-T[2]*nx[1],T[2]*nx[0]-T[0]*nx[2],T[0]*nx[1]-T[1]*nx[0]]
  const pos=(p,r,i)=>p.map((q,j)=>q+r*(Math.cos(TAU*i/10)*nx[j]+Math.sin(TAU*i/10)*ny[j]))
  for(let i=0;i<10;i++)quad(pos(a,ra,i),pos(a,ra,i+1),pos(b,rb,i+1),pos(b,rb,i),mat)
 }
 for(const s of [-1,1]){
  segment([s*.21,.04,1.8],[s*.115,.54,1.82],.055,.078)
  segment([s*.115,.54,1.82],[s*.078,.96,1.81],.078,.10)
  box(s*.21,0,1.85,.126,.093,.265,singer)
 }
 segment([0,.80,1.8],[0,1.17,1.8],.188,.142)
 segment([0,1.17,1.8],[0,1.45,1.8],.142,.21)
 segment([0,1.45,1.8],[0,1.55,1.8],.21,.058)
 segment([0,1.54,1.8],[0,1.68,1.81],.055,.114)
 segment([0,1.68,1.81],[0,1.785,1.81],.12,.101)
 segment([0,1.785,1.81],[0,1.817,1.81],.104,.012)
 segment([-.146,1.4,1.8],[-.315,1.23,1.83],.079,.054)
 segment([-.315,1.23,1.83],[-.14,1.585,1.98],.053,.038)
 segment([-.147,1.59,1.98],[.0,1.635,1.91],.025,.035)
 segment([.156,1.405,1.8],[.40,1.38,1.86],.087,.057)
 segment([.40,1.38,1.86],[.705,1.56,1.88],.056,.031)
 segment([.705,1.56,1.88],[.77,1.655,1.85],.035,.017)
 segment([-.18,0,2],[-.18,1.57,2],.012,.013)
 for(let i=0;i<3;i++){
  beam(0,14.2,1.12+i*.082,i-1,3,[.12,.34,.12][i])
 }
 group=A
 // Each spectator is a depth-tested point sprite. Wrist lights are a separate draw.
 for(let i=0;i<(lite?8500:17500);i++){
  const x=(rnd()-.5)*59,z=4.6+rnd()*24.3
  if((Math.abs(x)<2.54&&z<15.9)||Math.hypot(x-23,z-15.5)<3)continue
  const y=.05+rnd()*.36+Math.max(0,Math.abs(x)-15)*.32
  const bright=rnd()
  vertex([x,y,z],0,0,[8,.345+.16*rnd(),Math.min(1,.05+bright*.6),0])
  if(bright>.899){
   const Y=y+.3+rnd()*.35
   vertex([x+.16,Y,z],0,0,[8,.05+.057*rnd(),1+rnd()*1.7,1])
   if(bright>.985)dot(x+.16,Y,z,.38,.54,rnd()>.65?1:0)
  }
 }
 return [O,A,B,G].map(a=>new Float32Array(a))
}
;
function stageRenderer(canvas,o){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
 if(!gl)throw Error('WebGL 2 unavailable')
 const T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER
 const hdr=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float')
 const buffers=[],arrays=[],pipes=[],maps={},fb=[]
 const seed=o.seed??11382,lite=o.quality==='lite'||matchMedia('(pointer:coarse)').matches
 let W=0,H=0,angle=0,clearance=false,triangles=0
 function compiled(source,type){
  const id=gl.createShader(type)
  gl.shaderSource(id,source);gl.compileShader(id)
  if(!gl.getShaderParameter(id,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(id))
  return id
 }
 function program(v,f){
  const p=gl.createProgram(),loc={}
  pipes.push(p)
  for(const s of [compiled(v,gl.VERTEX_SHADER),compiled(f,gl.FRAGMENT_SHADER)]){gl.attachShader(p,s);gl.deleteShader(s)}
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const tex=['noiseMap','frame','localHalo','midHalo','haze']
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   const {name,type}=gl.getActiveUniform(p,i)
   const dest=gl.getUniformLocation(p,name)
   if(type===gl.SAMPLER_2D)gl.uniform1i(dest,tex.indexOf(name))
   else loc[name]=dest
  }
  return u=>{
   gl.useProgram(p)
   for(const k in loc){
    const v=u[k],l=loc[k]
    if(typeof v==='number')gl.uniform1f(l,v)
    else if(v.length===2)gl.uniform2fv(l,v)
    else if(v.length===3)gl.uniform3fv(l,v)
    else gl.uniform4fv(l,v)
   }
  }
 }
 function tex(id,t){gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(T,t)}
 function texture(w,h,data=null){
  const id=gl.createTexture()
  tex(0,id)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,data?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,data?gl.REPEAT:gl.CLAMP_TO_EDGE)
  const half=!data&&hdr
  gl.texImage2D(T,0,half?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,half?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,data)
  return id
 }
 const geometry=program(SHADERS.geometry,SHADERS.surface)
 const blur=program(SHADERS.screen,SHADERS.blur)
 const finish=program(SHADERS.screen,SHADERS.finish)
 const noise=new Uint8Array(256*256*4)
 let r=seed
 for(let i=0;i<noise.length;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;noise[i]=r>>>24}
 maps.noise=texture(256,256,noise)
 const chunks=makeHouse(seed,lite).map((a,i)=>{
  const b=gl.createBuffer(),vao=gl.createVertexArray()
  buffers.push(b);arrays.push(vao)
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW)
  for(let j=0;j<3;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,[3,2,4][j],gl.FLOAT,false,36,[0,12,20][j])}
  const size=a.length/9
  if(i!==1)triangles+=size/3
  return ()=>{gl.bindVertexArray(vao);gl.drawArrays(i===1?gl.POINTS:gl.TRIANGLES,0,size)}
 })
 function clearTargets(){
  fb.forEach(t=>{gl.deleteTexture(t.c);gl.deleteFramebuffer(t.f);if(t.dep)gl.deleteRenderbuffer(t.dep)})
  fb.length=0
 }
 function resize(w,h){
  if(W===w&&H===h)return
  canvas.width=W=w;canvas.height=H=h
  clearTargets()
  for(let i=0;i<6;i++){
   const sx=Math.max(1,w>>i),sy=Math.max(1,h>>i)
   const c=texture(sx,sy),f=gl.createFramebuffer()
   gl.bindFramebuffer(F,f);gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,c,0)
   let dep
   if(!i){
    dep=gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER,dep);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,sx,sy)
    gl.framebufferRenderbuffer(F,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dep)
   }
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Stage buffer unavailable')
   fb.push({f,c,sx,sy,dep})
  }
  tex(0,maps.noise)
 }
 function dest(q){gl.bindFramebuffer(F,q?q.f:null);gl.viewport(0,0,q?q.sx:W,q?q.sy:H)}
 function tint(h,s=.98){
  return [0,4,2].map(j=>mix(1,Math.pow(clamp(Math.abs(((h%360+360)%360/60+j)%6-3)-1),1.93),s))
 }
 function frame(s,aspect){
  const t=clamp(number(s.progress,.16)),phase=number(s.time,t*16)
  const view=clamp(number(s.view,0),0,2),fix=clamp(number(s.fix,0))
  let e=view<=1?[0,6.12,32].map((n,i)=>mix(n,sideSeat[i],view)):sideSeat.map((n,i)=>mix(n,[0,29.5,21.8][i],view-1))
  const theta=number(s.yaw,0),zoom=clamp(number(s.zoom,1),.6,1.83)
  const x=e[0],z=e[2];e[0]=x*Math.cos(theta)+z*Math.sin(theta);e[2]=z*Math.cos(theta)-x*Math.sin(theta)
  e[1]=clamp(e[1]+number(s.pitch,0)*23,1.77,39)
  const target=[0,mix(4.51,3.56,view)-clamp(view-1)*1.75,1.+Math.min(1,view)*.8+clamp(view-1)*1.3]
  const fov=(38.6+clamp(view-1)*2.2+clamp(1.74-aspect,0,1.45)*27.)/zoom
  if(Array.isArray(s.seatEye)&&s.seatEye.length===3&&s.seatEye.every(Number.isFinite)){e=[...s.seatEye];target[1]=number(s.seatAim,2.34)}
  const cam=o.pose?.(e,target,fov,aspect,s)||lib.camera(e,target,fov,aspect,number(s.roll,0))
  clearance=!occlusion(cam.eye,actor,fix)
  const w=wing(fix),p=number(s.angle,34)
  angle=p
  const beat=.92+.08*Math.pow(.5+.5*Math.cos(t*50.265),4)
  const mode=number(s.bank,0)
  const color=number(s.hue,27),saturation=clamp(number(s.saturation,.978))
  const params={...cam,screen:[W,H],wingPos:[w.center[0],w.center[2]],wingAxis:[w.tangent[0],w.tangent[2]],
   cue:[phase,clamp(p/34,.33,2.3),clamp((p-34)/26,-1.3,1.3),clamp(number(s.level,1),.04,2.1)*beat],
   light:tint(color,saturation),secondary:tint(color+(mode===1?56:186),mode===2?.82:.62),
   gains:[number(s.led,1),number(s.floor,1),number(s.rig,1),clamp(number(s.haze,1))]}
  dest(fb[0]);tex(0,maps.noise)
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true)
  gl.clearColor(.001,.002,.006,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  geometry(params)
  chunks[0]();chunks[1]()
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false)
  chunks[2]();chunks[3]()
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(null)
  for(let i=1;i<fb.length;i++){
   const src=fb[i-1];tex(1,src.c);dest(fb[i]);blur({stepUV:[1.02/src.sx,1.02/src.sy]})
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
  dest(null)
  tex(1,fb[0].c);tex(2,fb[1].c);tex(3,fb[3].c);tex(4,fb[5].c)
  finish({time:phase,stepUV:[1/W,1/H]})
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
 function destroy(){
  clearTargets()
  for(const b of buffers)gl.deleteBuffer(b)
  for(const a of arrays)gl.deleteVertexArray(a)
  for(const p of pipes)gl.deleteProgram(p)
  gl.deleteTexture(maps.noise)
 }
 return {frame,resize,destroy,stats:()=>({triangles,width:W,height:H,angle,clearance,hdr})}
}
;
lib.stage=(canvas,options={})=>attach(canvas,options,stageRenderer)
lib.blocked=(seat=sideSeat,fix=0,target=actor)=>occlusion(seat,target,fix)
lib.sideSeat=[...sideSeat]

// Seat sampling is deterministic. The sight line and the preview share one eye.
lib.seating=({rows=11,columns=23,origin=sideSeat,rise=[.64,.24,0],across=[0,0,.48],target=actor}={})=>{
 if(![rows,columns].every(n=>Number.isInteger(n)&&n>0&&n<=150))throw RangeError('Invalid row or column count')
 const at=(r,c)=>Math.round(clamp(Math.round(r),0,rows-1))*columns+Math.round(clamp(Math.round(c),0,columns-1))
 const seats=Array.from({length:rows*columns},(_,i)=>{
  const row=Math.floor(i/columns),column=i%columns
  const eye=origin.map((n,k)=>n+(row-(rows-1)*.5)*rise[k]+(column-(columns-1)*.5)*across[k])
  const code=(row<26?String.fromCharCode(row+65):String(row+1)+'-')+String(column+1).padStart(2,'0')
  return {index:i,row,column,eye,code}
 })
 function test(fix=0){
  const blocked=seats.map(({eye})=>occlusion(eye,target,clamp(fix)))
  return {total:seats.length,count:blocked.filter(Boolean).length,blocked}
 }
 return {at,seats,rows,columns,test}
}

})();
})(globalThis.PidanScene=globalThis.PidanScene||{});
