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
