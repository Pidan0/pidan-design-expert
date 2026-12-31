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
