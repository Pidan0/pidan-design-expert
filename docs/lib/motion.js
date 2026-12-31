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

;
/* Independent art-directed moves. Only an opening frame uses time.
 * A chapter maps continuous document position to its own state. */
(function(M){
 'use strict'
 const {cap,mix,smooth:S,range:R,curve:keys,out:O,put}=M
 const xy=(x,y,s=1,r=0)=>'translate3d('+x+'%,'+y+'%,0) rotate('+r+'deg) scale('+s+')'
 const float=(el,t,dir='up',amount=60)=>{
  if(!el)return
  t=cap(t)
  const q=1-O(t),h=dir==='up'?-amount:dir==='down'?amount:0,w=dir==='right'?amount:dir==='left'?-amount:0
  put(el,t>=1?{transform:'',opacity:'',willChange:''}:{transform:xy(w*q,h*q),opacity:Math.min(1,t*3.5),willChange:'transform,opacity'})
 }
 function dock(frame,port,q,curve=0){
  if(q===0||!port)return put(frame,{transform:'',clipPath:'',transformOrigin:'',borderRadius:''})
  const r=port.getBoundingClientRect(),p=frame.offsetParent?.getBoundingClientRect()||{left:0,top:0}
  const w=frame.clientWidth,h=frame.clientHeight
  if(!(w*h*r.width*r.height))return
  const fit=Math.max(r.width/w,r.height/h)
  const k=mix(1,fit,q),x=q*(r.left-p.left+r.width/2-w/2),y=q*(r.top-p.top+r.height/2-h/2)
  const j=100*cap(1-r.height/(fit*h))*.5*q,l=100*cap(1-r.width/(fit*w))*.5*q
  put(frame,{transformOrigin:'50% 50%',transform:'translate3d('+x+'px,'+y+'px,0) scale('+k+')',clipPath:'inset('+j+'% '+l+'% round '+curve*q+'px)'})
 }
 function shutter(el,q,slope=18){
  const a=-slope+(100+slope)*q,b=a+slope
  el.style.clipPath='polygon('+b+'% 0,100% 0,100% 100%,'+a+'% 100%)'
 }
 function raceState(t){
  // An arc above the bonnet, overhead crossing, then a descending pursuit shot.
  const phase=R(t,0,.78)
  const shot=keys(phase,[
   [0,3.46,-8.23,1.54,.0,.43,28.8,-.096],
   [.25,5.91,-10.62,3.37,-.96,.5,31,-.014],
   [.54,8.42,-1.65,15.1,0,.48,34,.082],
   [.79,1.38,12.1,8.13,1.25,.5,34,.026],
   [1,-4.79,9.13,2.46,1.6,.52,36,-.024]
  ])
  return {shot,metres:mix(-97,11,phase),bend:1,trace:S(phase,.16,.62),pace:.86,brake:S(phase,.12,.69)}
 }
 function chase(t,{frame,scene,logo,rule,blades=[],headline,info,panels=[],background}){
  if(t<.824){
   scene?.draw(raceState(t))
   shutter(frame,S(t,.518,.819),24)
   put(logo,{transform:xy(0,0,1.04-.08*S(t,0,.38))})
   put(rule,{transform:'scaleX('+(.035+.965*R(t,0,.59))+')'})
  }
  frame.style.visibility=t>=.82?'hidden':''
  for(const [i,n] of blades.entries()){
   const x=R(t,.479+i*.029,.778+i*.03)
   const a=(1.22*S(x)-.16)*100
   put(n,{transform:'translate3d('+a+'vw,0,0) skewX(-22deg)',opacity:x===0||x===1?0:1})
  }
  if(background)put(background,{transform:t===1?'':xy((1-O(t,.55,.945))*12,0,1+(1-O(t,.53,1))*.64)})
  float(headline,R(t,.58,.893),'left',90)
  float(info,R(t,.648,.98),'left',60)
  panels.forEach((n,i)=>float(n,R(t,.661+i*.025,.875+i*.025),'down',93))
 }
 function stageState(t){
  const v=R(t,0,.8),sweep=S(v,0,.79)
  return {progress:v*.158,time:2.94*v+.24,hue:(213+175*S(v,.125,.58))%360,angle:18+34*S(v,.23,.54)-16*S(v,.62,.94),
    led:.88+.26*S(v,.14,.42),rig:.09+1.06*S(v,.14,.47),floor:1.1*S(v,.144,.337),
    pitch:mix(-.141,.0,sweep)+.153*Math.sin(PI*sweep),yaw:mix(-.54,.0,sweep),
    roll:-.08*(1-sweep),zoom:1.81-.81*sweep,level:mix(.73,1.,S(v,0,.42))}
 }
 const PI=Math.PI
 function concert(t,{frame,scene,port,rings=[],titles=[],word,desktop,tablet,finishPose}){
  const close=S(t,.409,.829)
  if(t<=.924){
   let state=stageState(t)
   const q=S(t,.63,.83),target=finishPose?.()
   if(target)for(const k of Object.keys(target))state[k]=mix(state[k]??0,target[k],q)
   scene?.draw(state)
  }
  put(frame,{visibility:t>=.923?'hidden':'',opacity:1-S(t,.799,.917)})
  float(tablet,R(t,.68,1),'right',126)
  float(desktop,R(t,.361,.71),'down',29)
  for(let i=0;i<titles.length;i++)float(titles[i],R(t,.576+i*.045,.846+i*.045),'down',113)
  dock(frame,port,close,8)
  for(const [i,n] of rings.entries()){
   const k=S(t,.059*i,.46+.053*i)
   put(n,{transform:'translate(-50%,-50%) scale('+(1.18+k*4.2)+')',opacity:(1-k)*(.51-.10*i)})
  }
  if(word)put(word,{transform:xy(0,-53*S(t,.32,.57)),opacity:1-S(t,.27,.46)})
 }
 // Each image is its own unwarped film frame. Progress can be scrubbed backwards.
 function stripPose(t,mobile=false){
  const a=S(t,0,.49),b=S(t,.51,1)
  const x=mobile?79:56
  return [0,1,2].map(i=>{
   const k=i===0?1-a:i===1?a-b:b
   const offset=i-a-b
   return {x:x*offset,y:ab(offset)*6,tilt:-offset*21,z:mix(-160,0,k),weight:k}
  })
 }
 const ab=Math.abs
 function develop(t,{frame,port,plates=[],bars=[],caption,edge,panel,titles=[],punched=[],exposure}){
  // A continuous three-frame pull, then a colour reveal, then a true crop into the application window.
  const scan=S(t,.263,.584),advance=S(t,.015,.197)+S(t,.146,.339),retreat=S(t,.54,.915)
  for(let i=0;i<plates.length;i++){
   const delta=(i-2+advance)*101.34
   put(plates[i],{transform:xy(0,delta)})
  }
  const x=100*scan
  if(edge)put(edge,{transform:'translate3d('+x+'%,0,0)',opacity:S(t,.26,.3)*(1-S(t,.52,.593))})
  bars.forEach(n=>put(n,{clipPath:'inset(0 '+(100-x)+'% 0 0)'}))
  const fade=1-S(t,.401,.579)
  put(caption,{transform:xy(0,0,1-.067*S(t,0,.396)),opacity:fade})
  for(let i=0;i<punched.length;i++)put(punched[i],{backgroundPositionY:(advance*250)+'px',opacity:1-S(t,.38,.58)})
  put(exposure,{opacity:.46*(Math.sin(advance*Math.PI)**6)+.25*Math.sin(scan*Math.PI),transform:xy(35*scan,0,1)})
  float(panel,R(t,.475,.81),'down',35)
  titles.forEach((n,i)=>float(n,R(t,.635+i*.041,.922+i*.041),'down',115))
  dock(frame,port,retreat,22)
  put(frame,{visibility:t>=.968?'hidden':'',opacity:1-S(t,.815,.964)})
 }
 Object.assign(M,{float,dock,shutter,raceState,chase,stageState,concert,stripPose,develop})
})(globalThis.PidanMotion)

;
/* Chapters fit uninterrupted native prose. Each chapter can be interrupted or read statically. */
(function(M){
 'use strict'
 const {cap,smooth:S,range:R,out:O,mix,put}=M
 // Choose a leg to compare. When two readings are present progress only affects presentation.
 function lapSample(t,points){
  const n=points.length
  if(n<2)throw RangeError('A run needs at least two samples')
  const q=cap(t)*(n-1),i=Math.min(n-2,Math.floor(q))
  return mix(points[i],points[i+1],q-i)
 }
 function follow(q,info={}){
  const ks=info.knots||[-104,-54,0,78],d=lapSample(q,ks)
  const tilt=S(q,0,.35),high=S(q,.33,.68),last=S(q,.69,1)
  const bank=info.sign||1
  const side=(-4-5*tilt+12*high+2*last)*bank
  return {metres:d,bend:info.bend??1,shot:[side,9.2+tilt*1.7-5*high+6*last,2.16+4.6*tilt+14*high-16.4*last,-.88-.62*high,.09,36,-.046*bank*(1-high)],pace:.59,trace:1}
 }
 function lighting(t){
  const top=1-S(t,0,.38),orbit=S(t,.28,.976)
  return {view:0,yaw:-.45*(1-orbit)+.936*orbit,pitch:.925*top+.04-.169*S(t,.27,.69)+.25*S(t,.72,1),
   roll:-.09*Math.sin(t*6.28318),zoom:.78+.26*S(t,0,.32)+.30*S(t,.41,.69)-.24*S(t,.69,.96),
   time:t*12.56+1.14,progress:t*.78+.072,angle:23+27*Math.sin(t*3.1416),
   hue:(212+126*S(t,.18,.40)-104*S(t,.46,.64)+153*S(t,.68,.935))%360,fix:S(t,.85,.977),
   level:.97,bank:1}
 }
 // Move related elements into one instrument. No positional changes are applied to the parent anchor.
 function assemble(t,items,stagger=.082){
  const delta=Math.min(stagger,.46/Math.max(1,items.length-1))
  for(const [i,[n,x,y,turn=0,scale=1]] of items.entries()){
   const p=R(t,i*delta,1-(items.length-1-i)*delta)
   const d=1-O(p)
   put(n,p>=1?{transform:'',opacity:'',willChange:''}:{transform:'translate3d('+x*d+'%,'+y*d+'%,0) rotate('+turn*d+'deg) scale('+mix(1,scale,d)+')',opacity:S(p,0,.49),willChange:p>.02?'transform,opacity':''})
  }
 }
 function track(node,{frames,select,pin,draw,desktop,book,quietAt=0}){
  const buttons=Array.from(frames)
  const end=buttons.length-1
  if(!end)throw Error('Chapter needs more than one stop')
  let active=-1,override=null,station=null,prev=null,manual=false,flags=[]
  function render(t,memo){
   const q=cap(t)
   const index=Math.round(q*end)
   if(index!==active){active=index;select?.(index)}
   draw(q,index,memo)
  }
  function choose(i,{scroll=false}={}){
   override=cap(i/end)
   station=scrollY;manual=true
   render(override,{quiet:M.reduce.matches,manual,visible:true})
   if(scroll&&prev&&prev.hi>prev.lo)window.scrollTo({top:mix(prev.lo,prev.hi,override),behavior:'instant'})
  }
  const axis=book.add(node,{sticky:pin,quietAt,draw(q,g){
   prev=g
   if(manual&&Math.abs(scrollY-station)>10&&!g.quiet&&g.hi>g.lo)manual=false
   const v=manual?override:(desktop&&!desktop()?quietAt:q)
   if(g.visible)render(v,{...g,manual})
  }})
  for(const [i,b] of buttons.entries()){
   const pick=()=>choose(i)
   b.addEventListener('click',pick);flags.push(()=>b.removeEventListener('click',pick))
  }
  return {axis,choose,get index(){return active},dispose(){flags.forEach(x=>x());axis.dispose()}}
 }
 // Start in the bodywork, lift over the bonnet, then settle in a three-quarter product view.
 function showroom(t,{aspect=2,drag=0,small=false}={}){
  const q=S(t,.012,.854),s=S(t,.016,.709),m=S(t,.4,.91)
  const yaw=-.052-.91*q-.131*Math.sin(4.68*s)+.149*Math.sin(3.1416*s)
  const distance=mix(4.27,8.5,q),height=mix(1.08,2.53,q)+2.41*Math.sin(3.1416*s)
  const width=mix(2.54,small?5.78:7.70,q)
  const frame=Math.max(small?2.9:2.57,width/Math.max(.33,aspect))
  const fov=Math.atan(frame/(2*distance))*360/Math.PI
  return {angle:yaw+drag,radius:distance,height,fov,focus:[mix(-.35,0,q),.58,mix(-1.53,0,q)],
   roll:mix(-.139,0,q),shift:[(small?.01:.185)*s,.04-.21*m],sweep:cap(.13+.82*t)}
 }
 Object.assign(M,{showroom,follow,lighting,assemble,track,lapSample})
})(globalThis.PidanMotion)
