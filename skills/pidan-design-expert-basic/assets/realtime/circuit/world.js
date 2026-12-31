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
