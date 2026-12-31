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
