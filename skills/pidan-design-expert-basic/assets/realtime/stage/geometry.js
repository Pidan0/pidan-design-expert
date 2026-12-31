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
