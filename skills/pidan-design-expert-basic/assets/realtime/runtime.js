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
/*__REGISTER__*/
})(globalThis.PidanScene=globalThis.PidanScene||{});
