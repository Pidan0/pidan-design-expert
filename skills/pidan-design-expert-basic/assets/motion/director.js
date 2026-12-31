/* Pidan Motion · offline, dependency-free chapter and entrance controller. */
(function(M){
'use strict'
const cap=t=>Math.max(0,Math.min(1,t)),mix=(a,b,q)=>a+(b-a)*q
const range=(t,a,b)=>a===b?+(t>=b):cap((t-a)/(b-a))
const soft=t=>{const u=cap(t);return u*u*(3-2*u)}
const smooth=(t,a=0,b=1)=>soft(range(t,a,b))
const out=(t,a=0,b=1)=>1-(1-range(t,a,b))**4
const curve=(time,keys)=>{
 if(!keys.length)throw Error('No keys provided')
 let k=1;while(k<keys.length&&keys[k][0]<time)k++
 if(k>=keys.length)return keys.at(-1).slice(1)
 const a=keys[k-1],b=keys[k]
 if(!(a[0]<b[0]))throw RangeError('Expected strictly increasing times')
 return a.slice(1).map((v,i)=>mix(v,b[i+1],smooth(time,a[0],b[0])))
}
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
function put(node,f){
 if(!node)return
 for(const k in f){const v=f[k];if(v===undefined)continue;node.style[k]=v}
}
function live(target,type,fn,options){
 target.addEventListener(type,fn,options)
 return ()=>target.removeEventListener(type,fn,options)
}
// Progress can be sampled by a recorder as well as a live browser.
function opening({root,render,duration=3000,button,action,onEnd,autoplay=true}){
 if(!(root instanceof Element)||typeof render!=='function'||!Number.isFinite(duration)||duration<=0)throw TypeError('Choose a hero and a finite duration')
 let raf=0,going=false,progress=1,origin,disposed=false,wait=false,clean=[],jumped=false
 const draw=t=>{
  progress=cap(t)
  const active=progress<1
  if(root.dataset.opening!==(active?'playing':'ready')){
   root.dataset.opening=active?'playing':'ready'
   action?.(active)
  }
  render(progress,active)
 }
 function halt(){going=false;cancelAnimationFrame(raf);raf=0;wait=false}
 function finish(reason='end'){
  if(disposed)return
  halt();draw(1);onEnd?.(reason)
 }
 function frame(ms){
  if(!going||disposed)return
  if(origin===undefined)origin=ms
  const t=(ms-origin)/duration
  if(t>=1)return finish()
  draw(t);raf=requestAnimationFrame(frame)
 }
 function replay({explicit=true}={}){
  if(disposed)return
  halt()
  if(reduce.matches&&!explicit||!explicit&&(scrollY>24||jumped||location.hash.length>1))return finish('skipped')
  origin=undefined
  draw(0);going=true;raf=requestAnimationFrame(frame)
 }
 function interrupt(reason){if(going||wait)finish(reason)}
 function onKey(e){
  if(e.key==='Escape'||e.key==='Tab'||e.key==='PageDown'||e.key==='End'||e.key==='ArrowDown'||e.key===' ')interrupt('keyboard')
 }
 function onScroll(){if(scrollY>24){jumped=true;interrupt('scroll')}}
 function seek(t){if(disposed)return;halt();draw(Number.isFinite(t)?t:1)}
 function dispose(){if(disposed)return;finish('disposed');disposed=true;clean.forEach(off=>off());clean=[];delete root.dataset.opening}
 clean=[
  live(window,'scroll',onScroll,{passive:true}),
  live(window,'keydown',onKey,true),
  live(window,'pointerdown',e=>{if(!button?.contains(e.target))interrupt('pointer')},{capture:true,passive:true}),
  live(document,'visibilitychange',()=>{if(document.hidden)interrupt('background')}),
  live(reduce,'change',()=>{if(reduce.matches)interrupt('reduced')}),
  live(window,'pagehide',()=>interrupt('hidden')),
  live(window,'resize',()=>{if(!disposed&&progress<1)render(progress,true)},{passive:true})
 ]
 if(button)clean.push(live(button,'click',()=>{if(progress<1)finish('skip');else replay()}))
 const controls={finish,replay,seek,dispose,duration,get progress(){return progress},get playing(){return going}}
 if(autoplay===true)replay({explicit:false})
 else if(autoplay&&typeof autoplay.then==='function'){
   wait=true;draw(0)
   autoplay.then(()=>{if(wait)replay({explicit:false})},()=>{if(wait)finish('fallback')})
 }else finish('paused')
 return controls
}
// Every scroll consumer reads a stable, untransformed anchor before writing. No wheel, touch
// or keyboard traps. Large visitors and scroll restoration get the right frame immediately.
function book({top=0}={}){
 let dirty=true,id=0,disposed=false,manual=false,stamp=0
 const rows=new Set(),clean=[]
 const ro=window.ResizeObserver?new ResizeObserver(layout):null
 const px=v=>typeof v==='function'?v():v
 function layout(){dirty=true;queue()}
 function queue(){if(!id&&!disposed&&!manual&&!document.hidden)id=requestAnimationFrame(()=>{id=0;paint()})}
 function paint(force=false){
  if(disposed)return
  const H=innerHeight,Y=scrollY,T=px(top),quiet=reduce.matches
  const todo=[]
  for(const item of rows){
   const {node,sticky,from=.95,to=.47,travel=0,once=false,quietAt=1}=item
   if(item.finished&&!dirty&&!force)continue
   if(force||dirty||!item.bounds){
    const box=node.getBoundingClientRect(),y=box.top+Y
    item.bounds={y,h:box.height,fixed:sticky?sticky.offsetHeight:0}
   }
   const {y,h,fixed}=item.bounds
   const lo=sticky?y-T-H*px(item.leadIn||0):y-H*px(from)
   const hi=sticky?y-T+Math.max(0,h-fixed):Math.max(lo+1,y-H*px(to)+h*px(travel))
   const value=quiet?quietAt:item.finished?1:range(Y,lo,hi)
   const visible=Y+H>=y-60&&Y<=y+h+48
   if(force||dirty||item.prev!==value||item.visible!==visible){
    item.prev=value;item.visible=visible
    if(once&&value>=1&&!quiet)item.finished=true
    todo.push([item,value,{quiet,visible,lo,hi,Y,H,stamp,progress:value}])
   }
  }
  dirty=false;stamp++
  for(const [item,p,g] of todo)item.draw(p,g)
 }
 function add(node,spec){
  if(!node||!spec||typeof spec.draw!=='function')throw TypeError('Chapter needs a stable anchor and draw(t)')
  const item={node,...spec}
  ro?.observe(node);if(item.sticky)ro?.observe(item.sticky)
  rows.add(item);layout()
  return {get value(){return item.prev},get bounds(){return item.bounds},invalidate:layout,dispose(){rows.delete(item);layout()}}
 }
 function enter(anchor,elements,options={}){
  const {style='rise',spread=.22,from=.96,to=.52,distance=100,once=true}=options
  const nodes=Array.from(elements).filter(Boolean)
  const draw=(p,{quiet})=>nodes.forEach((n,i)=>{
   const span=nodes.length<=1?0:spread*i/(nodes.length-1)
   const t=quiet?1:range(p,span,span+1-spread)
   const q=1-out(t)
   if(t>=1){put(n,{transform:'',clipPath:'',opacity:'',willChange:''});return}
   let transform='',clipPath=''
   if(style==='cut')clipPath='inset(0 '+(100*(1-soft(t)))+'% 0 0)'
   else if(style==='lens')transform='translate3d(0,'+q*distance+'px,0) scale('+(1+q*.25)+')'
   else if(style==='side')transform='translate3d('+q*distance+'px,0,0)'
   else if(style==='fan')transform='perspective(1450px) translate3d(0,'+q*distance+'px,0) rotateX('+q*34+'deg) rotateZ('+q*(i%2?7:-7)+'deg)'
   else transform='translate3d(0,'+q*distance+'px,0)'
   put(n,{transform,clipPath,opacity:Math.min(1,t*3.1),willChange:t>0?'transform, opacity':''})
  })
  const control=add(anchor,{from,to,once,draw})
  for(const n of nodes)clean.push(live(n,'focusin',()=>{draw(1,{quiet:true});control.dispose()}))
  return control
 }
 function sample(manualMode=true,force=false){
  manual=manualMode
  if(id){cancelAnimationFrame(id);id=0}
  paint(force)
 }
 function dispose(){disposed=true;if(id)cancelAnimationFrame(id);ro?.disconnect();rows.clear();clean.forEach(off=>off())}
 clean.push(live(window,'scroll',queue,{passive:true}),live(window,'resize',layout,{passive:true}),live(window,'pageshow',layout),
  live(document,'visibilitychange',layout),live(reduce,'change',()=>{for(const item of rows)item.finished=false;layout()}))
 if(document.body)ro?.observe(document.body)
 return {add,enter,sample,refresh:layout,dispose}
}
Object.assign(M,{cap,mix,range,smooth,out,curve,put,opening,book,reduce,version:'1.2.0'})
})(globalThis.PidanMotion=globalThis.PidanMotion||{})
