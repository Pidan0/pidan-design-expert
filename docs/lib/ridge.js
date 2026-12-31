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
const SHADERS={"common": "// All distances are in model kilometres. +z is the route direction.\nprecision highp float;\nprecision highp int;\nuniform highp sampler2D uNoise;\nuniform highp sampler2D uElevation;\nuniform highp sampler2D uLand;\nuniform highp sampler2D uMirror;\nuniform highp sampler2D uPine;\nuniform vec2 size;\nuniform vec3 eye;\nuniform vec3 axisX;\nuniform vec3 axisY;\nuniform vec3 axisZ;\nuniform vec2 fov;\nuniform float course;\nuniform float night;\nuniform float contour;\nuniform float clockTime;\nuniform float reflectPass;\nuniform float texel;\nuniform float altitude;\nuniform float quality;\nuniform float photo;\nconst vec2 mapScale=vec2(24.,32.);\nconst vec2 mapMin=vec2(-12.,-5.);\nconst vec3 sun=vec3(-.846,.488,-.206);\nconst vec3 moonVector=vec3(.768,.512,.384);\nconst float PI=3.14159265;\nconst mat2 spin=mat2(.8,-.6,.6,.8);\nfloat sat(float x){return clamp(x,0.,1.);}\nfloat sq(float x){return x*x;}\nfloat range01(float a,float b,float x){return sat((x-a)/(b-a));}\nfloat quintic(float t){return t*t*t*(10.+t*(6.*t-15.));}\nfloat hash12(vec2 p) {\n vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));\n p3+=dot(p3,p3.yzx+19.19);\n return fract((p3.x+p3.y)*p3.z);\n}\nvec4 noise4(vec2 p){\n vec2 f=fract(p);\n return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/512.,0.);\n}\nfloat noise(vec2 p){return noise4(p).r;}\nfloat fbm(vec2 p){\n float x=.532*noise(p);p=spin*p*2.08;\n x+=.264*noise(p);p=spin*p*2.15;\n x+=.134*noise(p);p=spin*p*2.05;\n x+=.070*noise(p);return x;\n}\nfloat lineX(float z){\n return .55*sin(.70*(z-.15))+.28*sin(1.12*z+.6)+.086*sin(2.04*z-.2);\n}\nvec2 coord(vec2 p){return (p-mapMin)/mapScale;}\nvec4 encodeElev(float h,float material,float ridge){\n float v=sat((h+1.)/8.)*255.;\n return vec4(floor(v)/255.,fract(v),material,ridge);\n}\nfloat readH(vec4 v){return (v.x+v.y/255.)*8.-1.;}\nfloat heightAt(vec2 p){return readH(textureLod(uElevation,coord(p),0.));}\nvec3 normalAt(vec4 e){\n vec2 q=(e.xy-.5)*2.;\n float m=dot(q,q);\n return vec3(2.*q.x,1.-m,2.*q.y)/(1.+m);\n}\nvec4 projectWorld(vec3 p){\n vec3 s=p-eye;\n float d=dot(s,axisZ);\n const float far=48.,near=.005;\n return vec4(dot(s,axisX)/fov.x,dot(s,axisY)/fov.y,((far+near)*d-2.*far*near)/(far-near),d);\n}\nvec3 through(vec2 uv){return normalize(axisZ+(2.*uv.x-1.)*axisX*fov.x+(2.*uv.y-1.)*axisY*fov.y);}\nvec3 glowDir(){return normalize(vec3(-.525,.172,.968));}\nvec3 airColour(vec3 ray){\n float f=pow(sat(dot(ray,glowDir())),3.);\n return mix(mix(vec3(.72,.796,.84),vec3(1.0,.819,.645),f),mix(vec3(.178,.286,.419),vec3(.256,.403,.565),f),night);\n}\n// Integrate localised mist. Sample short, thin layers in *world* space so parallax\n// and obscuration remain consistent when the camera moves through a pocket.\nfloat veil(vec3 rd,float d,float centre,float breadth,float scale){\n // Clip a viewing ray to the whole cloud bank. The interval is still valid\n // near the horizontal and also when the camera itself is inside the mist.\n float a=eye.y-centre;\n float halfSpan=breadth*1.96;\n float farEdge=min(d,16.);\n float lo=0.,hi=farEdge;\n if(abs(rd.y)<.0001){\n  if(abs(a)>halfSpan)return 0.;\n }else{\n  vec2 t=(vec2(-halfSpan,halfSpan)-a)/rd.y;\n  lo=max(lo,min(t.x,t.y));hi=min(hi,max(t.x,t.y));\n }\n if(hi<=lo)return 0.;\n vec2 drift=vec2(-.007,.0015)*clockTime;\n float cloud=0.;\n vec2 k=vec2(centre*49.3,centre*81.);\n for(int i=0;i<3;i++){\n  float dist=mix(lo,hi,.186+.314*float(i));\n  vec2 q=(eye.xz+dist*rd.xz)*scale+drift+k;\n  float shape=fbm(q+noise4(q*.87).xy*.77);\n  float high=(a+dist*rd.y)/breadth+(shape-.5)*1.19;\n  float shapeAlpha=smoothstep(.328,.73,shape);\n  cloud+=exp(-2.24*high*high)*shapeAlpha*(1.-smoothstep(8.,16.,dist));\n }\n return cloud*.644*(1.-exp(-.98*(hi-lo)/breadth))*smoothstep(.0,.41,farEdge);\n}\nvec3 atmosphere(vec3 colour,vec3 dir,float d,float h){\n float a=max(.0,eye.y);\n float r=max(.0,h);\n float t=exp(-.94*r);\n float integral=abs(a-r)>.008?(exp(-.94*a)-t)/(.94*(r-a)):t;\n float mass=.026*d+.13*d*integral+.004*max(0.,d-7.)*d;\n float haze=1.-exp(-mass);\n float l=pow(sat(dot(dir,glowDir())),4.);\n vec3 mist=airColour(dir);\n vec3 mixFog=mix(mix(vec3(.365,.495,.61),vec3(.934,.67,.50),l),vec3(.09,.168,.267),night);\n vec3 air=mix(mixFog,mist,smoothstep(.25,1.,haze));\n colour=mix(colour,air,haze);\n if(reflectPass<.5){\n  float v=.215*veil(dir,d,.074,.072,5.36)+.136*veil(dir,d,.49,.171,2.3)+.244*veil(dir,d,1.42,.31,1.17);\n  vec3 ghost=mix(mix(vec3(.58,.70,.782),vec3(1.,.838,.627),l),vec3(.264,.34,.501),night);\n  colour=mix(colour,ghost,v*(.97-.67*haze)*(1.-.65*contour));\n  float beam=pow(sat(dot(dir,glowDir())),12.);\n  colour+=beam*(1.-night)*(.021+.12*haze)*vec3(1.,.53,.17);\n }\n return mix(colour,mist,smoothstep(15.,30.,d));\n}\nfloat grain(vec2 pos){return (hash12(pos*1.4)-.5)*.011;}\n", "sky": "in vec2 uv;\nout vec4 frag;\nfloat cirrus(vec2 q) {\n q=q*vec2(.54,1.75);\n float w=.011*clockTime;\n q+=vec2(w*.5,-w*.22);\n q+=noise4(q*.27).ag*.84;\n return .67*fbm(q)+.25*fbm(q*3.26)+.08*fbm(q*10.4);\n}\nvoid main(){\n vec3 rd=through(uv);\n float up=pow(sat(rd.y*1.52),.79);\n float halo=pow(sat(dot(rd,glowDir())),4.);\n float soft=pow(sat(dot(rd,glowDir())),15.);\n vec3 horizon=airColour(rd);\n vec3 mid=mix(vec3(.254,.422,.584),vec3(.105,.197,.346),night);\n vec3 high=mix(vec3(.105,.252,.387),vec3(.026,.048,.114),night);\n vec3 air=mix(horizon,mid,smoothstep(.0,.52,up));\n air=mix(air,high,smoothstep(.12,1.1,up));\n air+=halo*vec3(.213,.054,-.022)*(1.-night)*(.95-.62*up);\n air+=soft*vec3(.092,.065,.044)*(1.-night);\n vec2 q=rd.xz/(max(.018,rd.y)+.029);\n float clouds=cirrus(q*.89+vec2(-.24,1.)+eye.xz*.071);\n float steppe=smoothstep(.16,.27,up)*(1.-smoothstep(.26,.84,up));\n float filigree=smoothstep(.54,.735,clouds)*(.15+.42*steppe);\n air=mix(air,mix(mix(vec3(.984,.916,.844),vec3(1.07,.82,.615),halo),vec3(.268,.367,.482),night),filigree);\n vec2 pts=rd.xz/(abs(rd.y)+.25)*78.;\n float star=smoothstep(.996,1.,hash12(floor(pts)))*(1.-smoothstep(.02,.33,length(fract(pts)-.5)));\n air+=star*night*up*(.28+.45*hash12(floor(pts)*2.37));\n vec3 moon=normalize(vec3(.635,.285,.98));\n float rad=length(rd-moon);\n float disk=length(rd-glowDir());\n air+=vec3(.204,.198,.136)*(1.-night)*(exp(-disk*8.)+exp(-disk*18.));\n air=mix(air,vec3(1.,1.,.971),(1.-night)*(1.-smoothstep(.020,.022,disk)));\n air+=vec3(.116,.036,.004)*(1.-night)*exp(-disk*11.);\n air+=night*vec3(.86,.95,1.)*(.52*exp(-rad*6.)+.36*exp(-rad*20.));\n air=mix(air,vec3(1.,1.,.944),night*(1.-smoothstep(.026,.027,rad)));\n air=mix(horizon,air,smoothstep(-.04,.055,rd.y));\n frag=vec4(air+grain(gl_FragCoord.xy),1.);\n}\n", "terrain": "layout(location=0) in vec2 grid;\nuniform vec2 layer; // grid spacing and half extent\nout vec3 wp;\nout float floorY;\nout float glint;\nvoid main(){\n float stepSize=layer.x;\n vec2 base=2.*floor(eye.xz/(2.*stepSize)+.5);\n vec2 worldGrid=grid+base;\n vec2 p=worldGrid*stepSize;\n float h=heightAt(p);\n float edge=max(abs(grid.x),abs(grid.y));\n float w=smoothstep(layer.y-14.,layer.y-1.,edge);\n if(w>.0){\n  vec2 rem=mod(grid,vec2(2.));\n  vec2 off=stepSize*rem;\n  off.x*=-1.;\n  float coarse=(heightAt(p+off)+heightAt(p-off))*.5;\n  h=mix(h,coarse,w);\n }\n wp=vec3(p.x,max(h,0.),p.y);\n floorY=h;\n glint=1.;\n if(night>.0001&&wp.y>.0){\n  float march=stepSize*1.27;\n  for(int i=0;i<11;i++){\n   float rise=heightAt(p+moonVector.xz*march);\n   glint=min(glint,smoothstep(-.13,.145,(h+.018+march*moonVector.y-rise)/march));\n   march=march*1.59+.018;\n  }\n }\n gl_Position=projectWorld(wp);\n}\n", "stone": "in vec3 wp;\nin float floorY;\nin float glint;\nout vec4 frag;\n\nvec3 lake(vec3 p,vec3 rd,float d,float h,vec4 field) {\n vec2 xz=p.xz;\n vec2 view=gl_FragCoord.xy/size;\n vec2 xy=vec2(view.x,1.-view.y);\n float a=(.00047*clockTime);\n vec2 wind=vec2(.006,.029)*clockTime;\n vec2 small=noise4(xz*vec2(44.,155.)+wind*10.).gb-.5;\n vec2 ripple=noise4(xz*vec2(97.,640.)-wind*12.).br-.5;\n vec2 wave=(small+noise4(xz*vec2(31.,32.)-wind*6.).ag-.5)*.004+ripple*.0035;\n vec3 reflection=texture(uMirror,xy+vec2(1.,2.)*wave*(1./max(.66,d*.32))).rgb;\n float fresnel=pow(1.-sat(-rd.y),3.25);\n vec3 shelf=mix(vec3(.127,.446,.462),vec3(.114,.313,.365),night);\n vec3 deep=mix(vec3(.027,.222,.251),vec3(.021,.159,.234),night);\n float edge=1.-smoothstep(-.006,.045,-h+.009*small.x);\n float shoal=fbm(xz*vec2(21.,24.)+small*.15);\n float shimmer=noise(xz*vec2(417.,269.)+vec2(.052,-.163)*clockTime);\n shelf*=.58+.55*shoal+.17*shimmer;\n vec3 body=mix(deep,shelf,edge*.85+small.y*.1);\n vec3 reflected=mix(reflection,body,.055);\n vec3 outRgb=mix(body,reflected,.08+.86*fresnel);\n outRgb+=vec3(.98,.82,.65)*pow(sat(1.-5.*abs(wave.y*9.+rd.y+.107)),12.)*pow(sat(-rd.x),4.)*(1.-night)*.52;\n outRgb+=vec3(.024,.072,.078)*(.55+shimmer*.45)*(1.-smoothstep(.1,1.85,d))*(1.-.72*night);\n outRgb+=pow(shimmer,5.)*smoothstep(.53,.91,ripple.x+.5)*vec3(.054,.088,.094)*(.84-.61*night);\n float riverLight=.032+.081*fresnel+.054*edge;\n outRgb+=night*(riverLight+.028*shimmer)*vec3(.43,.715,1.);\n return outRgb;\n}\nvoid main(){\n if(reflectPass>.5&&floorY<.0003)discard;\n vec3 ray=wp-eye;\n float dist=length(ray);vec3 rd=ray/dist;\n vec2 p=wp.xz;\n vec2 tc=coord(p);\n vec4 info=textureLod(uElevation,tc,0.);\n float h=readH(info);\n vec4 field=textureLod(uLand,tc,0.);\n vec3 n=normalAt(field);\n float north=field.w;\n float ao=field.b;\n float rock=h;\n vec3 colour;\n if(floorY<0.&&reflectPass<.5){\n  colour=lake(wp,rd,dist,h,field);\n } else {\n  // Directional strata and broken stone on the same surface at every distance.\n  vec2 planar=vec2(p.x+p.y*.54,p.y*.46-p.x*.51+h*1.42);\n  float slope=n.y;\n  float climb=1.-slope;\n  float patches=noise(p*11.2);\n  vec4 g=noise4(planar*vec2(48.,18.));\n  vec4 g1=noise4(planar*vec2(106.,74.));\n  vec4 g2=noise4(planar*vec2(359.,296.));\n  float talus=.54*g.x+.29*g1.r+.17*g2.b;\n  float dark=abs(talus-.42);\n  float crease=1.-sat(abs(noise(planar*vec2(134.,65.)+g.r*1.6)-.53)*7.);\n  float rib=sin(h*312.+p.x*93.-p.y*28.+noise(p*17.)*5.);\n  float nearCrack=noise(planar*vec2(295.,410.)+g2.xy*1.7);\n  float fragments=fbm(planar*610.+g1.bg*2.);\n  float grit=(.22*nearCrack+.24*fragments+.12*g.r-.285)*(1.-smoothstep(.35,2.35,dist));\n  float variation=.50*patches+.24*info.z+.26*g.b;\n  float frost=variation-.47+(.42*(g.r-.5)+.28*(g1.b-.5)+.20*(g2.g-.5));\n  float snowline=1.45+(info.z-.5)*.72+.17*n.x;\n  float snowDepth=h-snowline+frost*.52;\n  float ice=smoothstep(.0,.32,snowDepth);\n  float exposed=slope+.48*frost-.024*crease+.013*rib;\n  float snow=ice*smoothstep(.445,.56,exposed+sat(snowDepth*.47)*.22);\n  float vegetation=smoothstep(.0,.23,h)*(1.-smoothstep(.58,1.41,h+frost*.48))*smoothstep(.38,.84,slope);\n  float treeLine=vegetation*smoothstep(.04,.28,h)*(1.-smoothstep(.48,.93,h+variation*.18));\n  vec3 n2=normalize(n+vec3(g.g+g1.r-1.,g1.b+g2.g-1.,g1.g+g2.b-1.)*mix(.222,.11,snow));\n  float diff=max(.0,dot(n2,sun));\n  float shadow=smoothstep(.01,.99,north);\n  float spec=mix(sat(dot(n2,normalize(sun-rd))),sat(dot(n2,normalize(moonVector-rd))),night);\n  vec3 shale=mix(vec3(.165,.179,.204),vec3(.462,.427,.394),sat(.14+.66*variation+.19*rib*.15+.18*(slope-.5)));\n  shale*=.62+.76*talus+(.06*rib-.155*crease)*climb;\n  vec3 meadow=mix(vec3(.12,.192,.162),vec3(.438,.418,.235),sat(.04+.55*patches+.42*g.x));\n  vec3 forest=mix(vec3(.068,.137,.122),vec3(.15,.224,.174),g1.r);\n  vec3 stone=mix(shale,meadow,vegetation);\n  stone*=.97+.095*(g.g+g2.r-.95);\n  stone=mix(stone,forest,smoothstep(.34,.74,treeLine+.32*frost));\n  float sand=(1.-smoothstep(.0,.065,h))*smoothstep(.34,.94,slope);\n  stone=mix(stone,vec3(.4,.36,.304)*(.7+.49*g.r),sand);\n  vec3 snowCol=mix(vec3(.664,.816,.909),vec3(1.0,.984,.92),sat(.2+.4*slope+.43*patches));\n  vec3 albedo=mix(stone,snowCol,snow)*(1.+grit*2.28);\n  float skyview=(.61+.37*slope)*(.63+.37*ao);\n  vec3 sunLight=mix(vec3(1.51,.895,.512),vec3(.29,.455,.746),night);\n  vec3 bounce=mix(vec3(.392,.563,.786),vec3(.084,.173,.322),night);\n  vec3 fill=mix(vec3(.16,.102,.085),vec3(.058,.103,.142),night)*sat(dot(n2,vec3(.75,-.25,.324)));\n  vec3 amb=(bounce*skyview+fill)*(.68+.32*ao);\n  vec3 radiance=albedo*(amb+sunLight*mix(diff*shadow,max(.0,dot(n2,moonVector))*glint,night)*(.76+.24*ao));\n  radiance+=pow(spec,22.)*mix(shadow,glint,night)*sunLight*(.07+.05*snow);\n  // Smooth highlight roll-off preserves detail on lit snow.\n  colour=mix(radiance,1.-exp(-radiance*1.68),smoothstep(.33,1.,radiance));\n  colour+=vec3(.012,.023,.031)*(.60+.4*(1.-night));\n  if(reflectPass>.5&&h<=0.)colour=mix(vec3(.27,.43,.46),vec3(.07,.13,.18),night);\n }\n colour=atmosphere(colour,rd,dist,wp.y);\n // Evaluate derivatives for every visible fragment before contour masking.\n float height=(wp.y+1.2)*10.;\n vec2 gradient=vec2(dFdx(height),dFdy(height));\n if(contour>.0001&&floorY>.0001&&reflectPass<.5){\n  float thin=abs(fract(height+.5)-.5);\n  float bold=abs(fract(height/5.+.5)-.5)*5.;\n  float px=max(.00025,length(gradient));\n  float width=clamp(size.y/990.,1.,1.74);\n  float fine=1.-smoothstep(.12*px*width,1.20*px*width,thin);\n  float key=1.-smoothstep(.31*px*width,1.61*px*width,bold);\n  float k=1.-smoothstep(.27,.8,px*width);\n  float w=smoothstep(.0,1.,contour*1.55+.42-.063*min(10.,dist)-.38);\n  float relief=.39+.61*sat(dot(n,normalize(vec3(-.38,.72,-.54))))+.13*n.y;\n  float facing=sat(-dot(n,rd));\n  vec3 topo=mix(vec3(.068,.252,.279),vec3(.071,.191,.287),night)*relief*(.43+.57*ao);\n  vec3 ink=mix(vec3(.794,.914,.88),vec3(1.,.777,.418),key);\n  float u=sat(.806*fine*k+.97*key*(1.-smoothstep(.9,2.2,px)));\n  vec3 base=colour*.33+topo*(.74+.38*facing);\n  base+=vec3(.026,.039,.048)*sat(height*.032);\n  vec3 map=mix(base,ink,u);\n  colour=mix(colour,map,w*(1.-smoothstep(9.,18.,dist)));\n }\n frag=vec4(colour+grain(gl_FragCoord.xy),1.);\n}\n", "bake": "in vec2 uv;\nout vec4 frag;\n// Curved, intersecting hogbacks. A single field supplies water, land, trees and isohypses.\nfloat summit(vec2 q,vec2 origin,float tip,vec2 k,float rake){\n vec2 p=q-origin;\n vec2 r=vec2(p.x+p.y*rake,p.y-p.x*rake)*k;\n float m=max(max(abs(r.x)*.87+abs(r.y)*.42,abs(r.y)),length(r)*.8);\n return tip-m;\n}\nfloat spine(vec2 p){\n float a=0.,w=.56;\n float gain=1.;\n for(int i=0;i<7;i++){\n  float n=1.-abs(2.*noise(p)-1.);\n  float v=n*n*gain;\n  a+=v*w;\n  gain=clamp(.42+1.28*v,0.,1.);\n  w*=.46;\n  p=spin*p*2.086+vec2(2.92,1.05);\n }\n return a;\n}\nvoid main(){\n vec2 p=uv*mapScale+mapMin;\n float z=p.y;\n vec2 warp=noise4(p*.64+12.).gb-.5;\n vec2 q=p+.37*warp+.105*(noise4(p*2.5).ab-.5)+.034*(noise4(p*8.3).gb-.5);\n float rid=spine(q*.92+23.72);\n float slope=fbm(q*.57+3.71);\n float distant=.68+1.69*spine(q*.30+6.3)+1.14*slope;\n float cap=summit(q,vec2(2.17,4.05),3.39,vec2(1.06,.62),-.38);\n cap=max(cap,summit(q,vec2(2.90,3.44),3.05,vec2(1.24,.66),-.02));\n cap=max(cap,summit(q,vec2(4.36,3.28),2.65,vec2(.72,.89),.50));\n cap=max(cap,summit(q,vec2(1.76,1.35),2.15,vec2(1.26,.67),.25));\n cap=max(cap,summit(q,vec2(-2.27,3.25),2.67,vec2(.88,.66),.39));\n cap=max(cap,summit(q,vec2(-3.17,5.63),2.91,vec2(.74,.88),-.13));\n cap=max(cap,summit(q,vec2(-2.29,7.56),3.11,vec2(.88,.7),-.43));\n cap=max(cap,summit(q,vec2(2.54,7.98),2.32,vec2(1.12,.74),-.53));\n cap=max(cap,summit(q,vec2(-3.99,9.94),3.61,vec2(.88,.62),-.37));\n cap=max(cap,summit(q,vec2(3.82,12.72),2.43,vec2(.69,.76),.56));\n cap=max(cap,summit(q,vec2(-3.28,17.82),3.42,vec2(.84,.59),-.56));\n cap=max(cap,summit(q,vec2(-2.16,17.16),2.76,vec2(.94,.97),.77));\n cap=max(cap,summit(q,vec2(.75,20.33),3.59,vec2(.96,.6),-.14));\n cap=max(cap,summit(q,vec2(1.64,19.43),3.17,vec2(.72,.57),.3));\n cap=max(cap,summit(q,vec2(3.32,18.08),3.66,vec2(.81,.85),-.18));\n float sharp=spine(q*3.46+p*1.16+5.61);\n float spineBase=max(.22,max(cap,distant*(.67+.55*smoothstep(2.1,6.5,abs(p.x))+.42*smoothstep(12.,17.,z))));\n float bend=abs(p.x-lineX(z));\n float canyon=smoothstep(2.0,4.7,z)*(1.-smoothstep(7.2,9.5,z));\n float lake=exp(-sq((z-10.87)/1.67));\n float lower=.10+.035*sin(z*1.65)+.04*sin(z*2.9);\n float waterWidth=.13+lower*.79+.87*lake-.076*canyon;\n float edge=bend-waterWidth+(fbm(p*5.8)-.5)*(.083+.14*sat(bend))+.062*warp.x;\n float bank=max(0.,edge);\n float cliffs=(.5+.5*sin(z*2.4+2.4*p.x+1.2*slope));\n float shelf=(1.-smoothstep(.26,1.65,bank))*(1.-.58*cliffs);\n float rise=(1.-exp(-bank*(.70+.46*canyon)))*(.77+.26*slope);\n float relief=mix(rise,1.,smoothstep(.62,2.54,bank))*(1.-.75*shelf);\n float erosion=((rid-.45)*.58+(slope-.5)*.54+(sharp-.43)*.118)*(.55+.22*spineBase);\n float mountain=(spineBase+erosion)*relief;\n float detail=(sharp-.46)*.046+(noise(p*72.)-.5)*.005;\n float ledge=cliffs*canyon*(1.-smoothstep(.37,.97,bank))*(.14+.24*rid)*smoothstep(.03,.27,bank);\n float ground=mountain+ledge+detail*smoothstep(-.016,.1,edge);\n ground+=min(0.,edge)*.61-.012;\n // A high basin and a chain of peaks close the view beyond the outlet.\n ground=mix(ground,spineBase+erosion,smoothstep(12.8,16.7,z));\n float start=1.-smoothstep(-1.85,2.0,z);\n ground*=1.-start*.24;\n frag=encodeElev(ground,slope,rid);\n}\n", "basis": "in vec2 uv;\nout vec4 frag;\nvoid main(){\n vec2 p=uv*mapScale+mapMin;\n float H=heightAt(p);\n vec2 d=vec2(texel,0.);\n vec2 s=vec2(heightAt(p-d.xy)-heightAt(p+d.xy),heightAt(p-d.yx)-heightAt(p+d.yx));\n vec3 n=normalize(vec3(s.x,texel*2.,s.y));\n vec2 stereo=n.xz/(1.+n.y);\n float shade=1.;\n float march=texel*1.4;\n for(int j=0;j<29;j++){\n  float h=heightAt(p+sun.xz*march);\n  float margin=(H+.008+march*sun.y-h)/march;\n  shade=min(shade,smoothstep(-.076,.128,margin));\n  march=march*1.212+.004;\n }\n float ao=0.;\n float dist=.035;\n vec2 e=vec2(1.,0.);\n for(int i=0;i<3;i++){\n  float sum=0.;\n  for(int j=0;j<5;j++){\n   float h=heightAt(p+e*dist);\n   sum+=max(0.,(h-H)/dist);\n   e=mat2(.30901699,-.95105652,.95105652,.30901699)*e;\n  }\n  ao+=sum/15.;\n  e=spin*e;dist*=3.22;\n }\n frag=vec4(stereo*.5+.5,1.-sat(ao*.67),shade);\n}\n", "pine": "out vec2 leaf;\nout vec3 pineTint;\nout vec3 pinePosition;\nout float tintStrength;\nvec2 jitter(vec2 v){\n vec2 k=mod(v*vec2(79.,113.),512.);\n return textureLod(uNoise,(k+.5)/512.,0.).ab;\n}\nvoid main(){\n int cells=quality>.5?336:206;\n float cellsf=float(cells);\n float spacing=quality>.5?.0084:.0107;\n vec2 slot=vec2(float(gl_InstanceID%cells),float(gl_InstanceID/cells));\n vec2 id=floor(eye.xz/spacing)+slot-.5*cellsf;\n vec2 r=jitter(id);\n vec2 base=(id+r)*spacing;\n float dist=length(base-eye.xz);\n vec3 offset=vec3(base.x-eye.x,0.,base.y-eye.z);\n vec4 sampleH=textureLod(uElevation,coord(base),0.);\n float h=readH(sampleH);\n vec4 light=textureLod(uLand,coord(base),0.);\n vec3 normal=normalAt(light);\n float patchiness=noise(base*7.5);\n vec2 k=jitter(id+vec2(9.,132.));\n float ok=smoothstep(.35,.75,normal.y+.16*(r.x-.5))*(1.-smoothstep(.38,.98,h+.2*(sampleH.z-.45)));\n float freq=ok*mix(.2,1.,smoothstep(.14,.53,patchiness));\n float rim=1.-smoothstep(.34,.48,dist/(cellsf*spacing));\n float rise=.014+.024*k.x+.006*patchiness;\n float scale=rim*(1.-smoothstep(.06,.66,contour))*smoothstep(.003,.032,h)*smoothstep(.0,.08,freq-k.y);\n if(scale<.03||h<.002||h>1.06||dot(offset+vec3(0.,h-eye.y,0.),axisZ)<-.06){\n  gl_Position=vec4(2.,2.,2.,1.);return;\n }\n vec2 square=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));\n vec2 w=vec2(square.x-.5,1.-square.y);\n float width=rise*.437;\n vec2 horizontal=normalize(axisX.xz);\n vec2 p=base+horizontal*width*w.x*scale;\n pinePosition=vec3(p.x,h+rise*w.y*scale-max(.0045,(1.-normal.y)*.012),p.y);\n gl_Position=projectWorld(pinePosition);\n float type=floor(r.y*3.999);\n leaf=vec2((type+mix(.005,.995,square.x))*.25,square.y);\n vec3 needles=mix(vec3(.084,.115,.105),vec3(.167,.225,.156),.72*k.x+.27*r.y);\n float side=1.-smoothstep(.1,.97,square.x);\n vec3 moonlight=mix(vec3(.58,.81,1.08),vec3(.22,.409,.664),night);\n vec3 rimLight=mix(vec3(.98,.72,.41),vec3(.128,.225,.45),night);\n float lambert=max(dot(sun,normal),0.);\n pineTint=needles*(moonlight*(.48+.52*light.b)+rimLight*light.a*(.48+side*.75+lambert*.75));\n pineTint*=.42+.77*w.y;\n tintStrength=rim*scale;\n}\n", "conifer": "in vec2 leaf;\nin vec3 pineTint;\nin vec3 pinePosition;\nin float tintStrength;\nout vec4 frag;\nvoid main(){\n vec4 t=texture(uPine,leaf);\n if(t.a*min(1.,3.*tintStrength)<.24)discard;\n vec3 dir=pinePosition-eye;\n vec3 rgb=pineTint*(.38+1.32*t.r);\n rgb=atmosphere(rgb,normalize(dir),length(dir),pinePosition.y);\n frag=vec4(rgb+grain(gl_FragCoord.xy),1.);\n}\n"};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const mix=(x,y,t)=>x+(y-x)*t
const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)}

const {sin,cos,abs,PI,atan2}=Math
const TAU=PI*2
const bed=z=>.55*sin(.7*(z-.15))+.28*sin(1.12*z+.6)+.086*sin(2.04*z-.2)
const courseZ=t=>-2.25+14.55*t
function pathHeight(t) {
 // Cubic Hermite tangents, in km per unit of route.
 const pts=[[0,2.70,-.48],[.105,2.43,-5.7],[.30,.69,-5.4],[.44,.218,-1.30],[.57,.128,-.1],[.66,.159,.82],[.74,.36,5.14],[.86,1.626,13.4],[.96,2.785,6.64],[1,2.928,.6]]
 for(let i=1;i<pts.length;i++)if(t<=pts[i][0]){
  const [x,a,da]=pts[i-1],[y,b,db]=pts[i],d=y-x,r=(clamp(t,x,y)-x)/d
  return a+(b-a)*r*r*(3-2*r)+d*r*(1-r)*(da*(1-r)-db*r)
 }
 return pts.at(-1)[1]
}
function curve(t,pts){
 let i=1
 while(i<pts.length-1&&pts[i][0]<t)i++
 const a=pts[i-1],b=pts[i],l=pts[Math.max(0,i-2)],r=pts[Math.min(pts.length-1,i+1)]
 const d=b[0]-a[0],u=clamp((t-a[0])/d)
 const da=(b[1]-l[1])/(b[0]-l[0]),db=(r[1]-a[1])/(r[0]-a[0])
 return a[1]+(b[1]-a[1])*u*u*(3-2*u)+d*u*(1-u)*((1-u)*da-u*db)
}
function flight(t,ratio,yawDelta=0,pitchDelta=0,bankDelta=0){
 let z=courseZ(t)
 let x=bed(z)
 const height=pathHeight(t)
 const ahead=mix(2.3,.62,smooth(.11,.36,t))+smooth(.65,.87,t)*2.4
 const yaw0=atan2(bed(z+ahead)-x,ahead)
 let yaw=mix(.076,yaw0,smooth(.045,.24,t))
 const arc=smooth(.704,.994,t)
 yaw=mix(yaw,-.046,smooth(.675,.84,t))-3.010*arc+yawDelta
 const pitch=curve(t,[[0,-.054],[.06,-.112],[.185,-.41],[.295,-.218],[.44,-.072],[.565,.002],[.678,.022],[.731,.072],[.807,.131],[.875,.053],[.963,-.274],[1,-.311]])+pitchDelta
 const dx=(bed(z+.86)-2*bed(z+.16)+bed(z-.54))/.49
 const bank=clamp(-dx*.119,-.10,.10)*smooth(.13,.36,t)*(1-smooth(.70,.91,t))+.115*sin(PI*arc)+bankDelta
 const pitchC=cos(pitch),pitchS=sin(pitch),rollC=cos(bank),rollS=sin(bank)
 const yawC=cos(yaw),yawS=sin(yaw)
 const f=[yawS*pitchC,pitchS,yawC*pitchC]
 const r=[yawC,0,-yawS],u=[-yawS*pitchS,pitchC,-yawC*pitchS]
 const right=r.map((v,i)=>v*rollC+u[i]*rollS)
 const up=u.map((v,i)=>v*rollC-r[i]*rollS)
 const vfov=(52+7.6*smooth(.04,.34,t)+4.5*smooth(.29,.55,t)-5*smooth(.68,1,t)+14*(1-smooth(.43,1.24,ratio))) /180*PI
 const half=Math.max(.279/ratio,Math.tan(vfov*.5))
 return {eye:[x,height,z],axisX:right,axisY:up,axisZ:f,fov:[ratio*half,half],altitude:Math.round(1200+height*1000),course:t,yaw,pitch,bank}
}
function reflected(c){
 const flip=([x,y,z])=>[x,-y,z]
 return {...c,eye:flip(c.eye),axisX:flip(c.axisX),axisY:flip(c.axisY).map(n=>-n),axisZ:flip(c.axisZ)}
}
;
// Four silhouettes drawn at start-up. The picture is a coverage map, not a photographed asset.
function evergreen(){
 const crown=document.createElement('canvas'),s=crown.getContext('2d')
 crown.width=768;crown.height=512
 const r=seedRandom(82507)
 function twig(x,y,dx,dy,w,value){
  const gray=Math.floor(value*255)
  s.strokeStyle='rgb('+gray+','+gray+','+gray+')'
  s.lineWidth=w
  s.beginPath()
  s.moveTo(x,y)
  s.lineTo(x+dx,y+dy)
  s.stroke()
 }
 for(let j=0;j<4;j++){
  s.save()
  s.translate(96+j*192,0)
  s.fillStyle='#655c56'
  s.beginPath();s.moveTo(0,7);s.lineTo(-3,505);s.lineTo(3.5,505);s.fill()
  const radius=[79,53,67,76][j],n=[100,138,103,120][j],droop=[.31,.65,.28,.54][j]
  const top=[372,421,454,390][j]
  for(let i=n;i>=1;i--){
   const t=i/n,side=i%2?1:-1
   const y=7+top*t
   const mass=Math.pow(t,.77)
   const reach=side*radius*mass*(.32+.66*r())
   const down=(droop+.07+.50*r())*Math.abs(reach)
   const light=(.35+.36*r()+.16*(1.-t))
   const layers=Math.floor(24*mass)+7
   const k=1+r()*1.5
   twig(0,y,reach,down,k,light*.6)
   for(let m=0;m<layers;m++){
    const f=m/layers
    const x=reach*f,by=y+down*f
    const width=(r()*.6+.4)*(3+(1-f)*19*mass)
    const a=-1.25+r()*2.8
    const bx=side*width*Math.cos(a),dy=width*Math.sin(a)+width*.56
    twig(x,by,bx,dy,k+1,light*(.6+.46*r()))
    for(let z=0;z<3;z++){
     const up=r()
     twig(x+bx*up,by+dy*up,side*(2.+5*r()),(r()-.36)*11,1+r()*2,light*(.55+.60*r()))
    }
   }
  }
  s.restore()
 }
 return crown
}
;
const quadSrc='out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0.,1.); }'
const tag='#version 300 es\n'
const seedRandom=(seed=11382)=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}

function planeGrid(radius,hole) {
 const list=[],idx=[]
 const row=radius*2+1
 for(let z=-radius;z<=radius;z++)for(let x=-radius;x<=radius;x++){
  list.push(x,z)
  if(z===radius||x===radius||hole&&x>=-hole&&x<hole&&z>=-hole&&z<hole)continue
  let n=(z+radius)*row+x+radius
  idx.push(n,n+1,n+row,n+row,n+1,n+row+1)
 }
 return {pos:new Float32Array(list),index:new Uint32Array(idx)}
}

function createWorld(canvas,options={}){
 const gl=canvas.getContext('webgl2',{antialias:false,depth:true,alpha:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
 if(!gl)throw new Error('WebGL2 unavailable')
 const {TEXTURE_2D:TEXTURE,FRAMEBUFFER:FB,ARRAY_BUFFER:VBO,ELEMENT_ARRAY_BUFFER:IBO}=gl
 const high=options.quality!=='lite'&&!matchMedia('(pointer: coarse)').matches&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096
 const table=high?128:Math.min(80,Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE)/32))
 const range=high?152:100
 const step=1/table
 let counts={draws:0,triangles:0}
 const tex=[],programs=[],buffers=[],arrays=[]
 let back=null,w=0,h=0
 const compile=(type,code)=>{
  const sh=gl.createShader(type)
  gl.shaderSource(sh,tag+SHADERS.common+'\n'+code)
  gl.compileShader(sh)
  return sh
 }
 function link(vert,frag,name){
  const a=compile(gl.VERTEX_SHADER,vert)
  const b=compile(gl.FRAGMENT_SHADER,frag)
  const pipe=gl.createProgram()
  gl.attachShader(pipe,a);gl.attachShader(pipe,b);gl.linkProgram(pipe)
  const p={a,b,pipe,name,bind:[]}
  programs.push(p)
  return p
 }
 function finish(p){
  const {a,b,pipe,name}=p
  if(!gl.getProgramParameter(pipe,gl.LINK_STATUS))throw new Error(name+': '+gl.getShaderInfoLog(a)+' '+gl.getShaderInfoLog(b)+' '+gl.getProgramInfoLog(pipe))
  gl.deleteShader(a);gl.deleteShader(b)
  gl.useProgram(pipe)
  const units=['uNoise','uElevation','uLand','reserved','uMirror','uPine']
  for(let i=0;i<gl.getProgramParameter(pipe,gl.ACTIVE_UNIFORMS);i++){
   const {name,type}=gl.getActiveUniform(pipe,i)
   const l=gl.getUniformLocation(pipe,name)
   if(type===gl.SAMPLER_2D)gl.uniform1i(l,units.indexOf(name))
   else if(type===gl.FLOAT)p.bind.push(v=>gl.uniform1f(l,v[name]))
   else if(type===gl.FLOAT_VEC2)p.bind.push(v=>gl.uniform2fv(l,v[name]))
   else if(type===gl.FLOAT_VEC3)p.bind.push(v=>gl.uniform3fv(l,v[name]))
  }
  return p
 }
 function use(p,state){gl.useProgram(p.pipe);for(const bind of p.bind)bind(state)}
 function texture(width,height,data,repeat=false,unit=0){
  const t=gl.createTexture()
  tex.push(t)
  slot(unit,t)
  gl.texParameteri(TEXTURE,gl.TEXTURE_WRAP_S,repeat===2?gl.MIRRORED_REPEAT:repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(TEXTURE,gl.TEXTURE_WRAP_T,repeat===2?gl.MIRRORED_REPEAT:repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(TEXTURE,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(TEXTURE,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texImage2D(TEXTURE,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return t
 }
 function slot(unit,texture){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(TEXTURE,texture)}
 function bitmap(unit,t,element,mip=false){
  slot(unit,t)
  gl.texImage2D(TEXTURE,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,element)
  if(mip){gl.generateMipmap(TEXTURE);gl.texParameteri(TEXTURE,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
 }
 function target(w,h,depth,unit){
  const t=texture(w,h,null,depth?false:2,unit)
  const fb=gl.createFramebuffer()
  gl.bindFramebuffer(FB,fb);gl.framebufferTexture2D(FB,gl.COLOR_ATTACHMENT0,TEXTURE,t,0)
  let rb
  if(depth){
   rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h)
   gl.framebufferRenderbuffer(FB,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)
  }
  if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Offscreen pass failed')
  return {w,h,fb,t,rb}
 }
 function vao(){let a=gl.createVertexArray();gl.bindVertexArray(a);arrays.push(a);return a}
 function attr(data,loc=0,n=2,divisor=0){
  const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(VBO,b);gl.bufferData(VBO,data,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(loc,divisor)
 }
 function grid(hole){
  const {pos,index}=planeGrid(range,hole)
  const a=vao();attr(pos)
  const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(IBO,b);gl.bufferData(IBO,index,gl.STATIC_DRAW)
  return {a,count:index.length}
 }
 function select(t){
  gl.bindFramebuffer(FB,t?t.fb:null)
  gl.viewport(0,0,t?t.w:w,t?t.h:h)
 }
 function quad(p,v){
  use(p,v);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
  counts.draws++;counts.triangles++
 }
 const land=link(SHADERS.terrain,SHADERS.stone,'land')
 const forest=link(SHADERS.pine,SHADERS.conifer,'pine')
 const skylight=link(quadSrc,SHADERS.sky,'sky')
 const bake=link(quadSrc,SHADERS.bake,'mountain')
 const basis=link(quadSrc,SHADERS.basis,'lighting')
 const rand=seedRandom(options.seed),noise=new Uint8Array(512*512*4)
 for(let i=0;i<noise.length;i++)noise[i]=Math.floor(rand()*256)
 const white=texture(512,512,noise,true,0)
 const center=grid(0),frame=grid(range/2-2)

 const state={size:[1,1],texel:step,quality:high?1:0,layer:[step,range],intro:0,photo:0}
 const field=target(24*table,32*table,false,1)
 finish(bake);select(field);quad(bake,state)
 const slope=target(24*table,32*table,false,2)
 finish(basis);select(slope);quad(basis,state)
 finish(land);finish(skylight);finish(forest)
 const fir=texture(1,1,null,false,5);bitmap(5,fir,evergreen(),true)
 select(null)
 function resize(width,height){
  const same=width===w&&height===h
  if(!same){
   w=canvas.width=width;h=canvas.height=height

   if(back){tex.splice(tex.indexOf(back.t),1);gl.deleteTexture(back.t);gl.deleteFramebuffer(back.fb);gl.deleteRenderbuffer(back.rb)}
   back=target(Math.max(64,Math.round(w*.45)),Math.max(64,Math.round(h*.45)),true,4)
   select(null)
  }
 }
 function drawPass(v,mirror){
  select(mirror?back:null)
  slot(4,mirror?white:back.t)
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  quad(skylight,v)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  for(let i=mirror?1:0;i<6;i++){
   const gr=i===(mirror?1:0)?center:frame
   v.layer=[step*(1<<i),range];use(land,v)
   gl.bindVertexArray(gr.a);gl.drawElements(gl.TRIANGLES,gr.count,gl.UNSIGNED_INT,0)
   counts.draws++;counts.triangles+=gr.count/3
  }
  gl.bindVertexArray(null)
  if(Math.abs(v.eye[1])<1.56&&v.contour<.66){
   const trees=high?336*336:206*206
   use(forest,v)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,trees)
   counts.draws++;counts.triangles+=trees*2
  }
 }
 function draw(camera,opts){
  if(!back)return
  counts={draws:0,triangles:0}

  const v={...state,...camera,...opts,size:[w,h],reflectPass:0}
  drawPass({...v,...reflected(camera),size:[back.w,back.h],reflectPass:1},true)
  drawPass(v,false)
 }
 function destroy(){
  for(const p of programs)gl.deleteProgram(p.pipe)
  for(const t of tex)gl.deleteTexture(t)
  for(const b of buffers)gl.deleteBuffer(b)
  for(const a of arrays)gl.deleteVertexArray(a)
  for(const target of [field,slope,back].filter(Boolean)){
   gl.deleteFramebuffer(target.fb)
   if(target.rb)gl.deleteRenderbuffer(target.rb)
  }
 }
 return {gl,draw,resize,destroy,stats:()=>({...counts,w,h,table,range}),field}
}
;
lib.ridge=(canvas,options={})=>attach(canvas,options,(canvas,o)=>{
 const world=createWorld(canvas,o)
 return {resize:world.resize,destroy:world.destroy,stats:world.stats,frame(s,aspect){
  const c=flight(clamp(number(s.progress,.16)),aspect,number(s.yaw,0),clamp(number(s.pitch,0),-1.2,1.2),number(s.roll,0))
  const pose=o.pose?.(c,s,aspect)||c
  world.draw(pose,{night:clamp(number(s.night,0)),contour:clamp(number(s.contour,0)),clockTime:number(s.time,0),photo:0})
 }}
})

})();
})(globalThis.PidanScene=globalThis.PidanScene||{});
