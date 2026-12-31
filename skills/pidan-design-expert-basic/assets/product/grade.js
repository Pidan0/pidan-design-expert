/* Reusable offline colour lab. Input is an sRGB ImageData. ROI coordinates are normalized.
   This helper uses declared anchors, not detection. Return raw pixels on a zero adjustment. */
;(()=>{
 const clamp=(a,lo=0,hi=1)=>Math.min(hi,Math.max(lo,a))
 const luma=([r,g,b])=>r*.2126+g*.7152+b*.0722
 function pixels(frame,region){
  const {width:w,height:h}=frame
  const [u,v,radius]=region
  const x=Math.round((w-1)*u),y=Math.round((h-1)*v),n=Math.max(1,Math.round(radius*h))
  const offsets=[]
  for(let j=Math.max(0,y-n);j<=Math.min(h-1,y+n);j++)
   for(let i=Math.max(0,x-n);i<=Math.min(w-1,x+n);i++)if((i-x)**2+(j-y)**2<=n*n)offsets.push((j*w+i)*4)
  return offsets
 }
 function mean(image,points){
  let r=0,g=0,b=0
  for(const i of points){r+=image.data[i];g+=image.data[i+1];b+=image.data[i+2]}
  return [r/points.length,g/points.length,b/points.length]
 }
 function prepare(image,region={}){
  const {width:w,height:h,data}=image
  if(!(data instanceof Uint8ClampedArray)||w*h*4!==data.length||!w||!h)throw new Error('Provide valid 8 bit RGBA ImageData')
  const {sample=[.5,.5,.02],ellipse=null}=region
  if(sample.length!==3||sample.some(x=>!Number.isFinite(x)||x<0||x>1)||sample[2]===0)throw new Error('Check normalized sample centre and radius')
  if(ellipse&&(ellipse.length!==4||ellipse.some(x=>!Number.isFinite(x)||x<0||x>1)||!ellipse[2]||!ellipse[3]))throw new Error('Check mask centre and radii')
  const points=pixels(image,sample),avg=mean(image,points),weights=new Float32Array(w*h)
  if(ellipse){
   const [cx,cy,rx,ry]=ellipse
   for(let y=Math.max(0,Math.floor((cy-ry)*h));y<Math.min(h,(cy+ry)*h);y++){
    const dy=(y/h-cy)/ry
    for(let x=Math.max(0,Math.floor((cx-rx)*w));x<Math.min(w,(cx+rx)*w);x++){
     const d=((x/w-cx)/rx)**2+dy*dy
     if(d>=1)continue
     const i=y*w+x,j=i*4
     const r=data[j],g=data[j+1],b=data[j+2]
     const a=r-g-avg[0]+avg[1],c=b-g-avg[2]+avg[1]
     const shape=clamp((1-d)*1.58),skin=Math.exp(-(a*a+c*c)*.00038)
     weights[i]=shape*shape*(3-2*shape)*skin*clamp((r+g+b-65)*.006)
    }
   }
  }
  return {image,weights,points,avg,luminance:luma(avg)}
 }
 const finite=(n,d)=>Number.isFinite(n)?n:d
 function grade(frame,settings={},reuse){
  const {image,weights,points,avg}=frame,{width:w,height:h,data}=image
  const target=reuse||new ImageData(w,h)
  if(target.width!==w||target.height!==h||data.buffer===target.data.buffer)throw new Error('Use an independent output of the same size')
  const out=target.data
  const gain=Math.pow(2,clamp(finite(settings.exposure,0),-3,3)*.64)
  const temp=clamp(finite(settings.temp,0),-100,100)*.54
  const sat=clamp(finite(settings.saturation,1),0,2.5)
  const curve=clamp(finite(settings.contrast,1),.5,2)
  const lift=settings.shadows||[0,0,0],high=settings.lights||[0,0,0]
  const match=clamp(finite(settings.match,0)),ref=settings.reference||avg
  const carry=clamp(finite(settings.protect,0))
  const adjust=clamp(finite(settings.face,0),-100,100)*.46
  const intensity=clamp(finite(settings.mix,1)),contrast=curve-1
  const dr=clamp(ref[0]-avg[0],-86,86)*match,dg=clamp(ref[1]-avg[1],-86,86)*match,db=clamp(ref[2]-avg[2],-86,86)*match
  const [sr,sg,sb]=lift,[hr,hg,hb]=high,[pr,pg,pb]=settings.balance||[0,0,0]
  for(let j=0,i=0;j<data.length;j+=4,i++){
   const k=weights[i],l=.14+.86*k
   const rawR=data[j],rawG=data[j+1],rawB=data[j+2]
   const r=rawR+dr*l,g=rawG+dg*l,b=rawB+db*l
   const y=r*.2126+g*.7152+b*.0722,n=clamp(y/255),m=1-n
   const nd=(y-105)*contrast*(1.01-(2*n-1)**2*.57)
   const diffuse=.30+.70*(1-Math.abs(2*n-1)**2)
   const base=y+nd,shadow=m*m,lit=n*n
   const protect=1-carry*k
   const hot=(temp*protect+adjust*k)*diffuse
   const localSat=1+(sat-1)*protect
   const lr=((r-y)*localSat+base)*gain+(sr*shadow+hr*lit+pr*diffuse)*protect+hot
   const lg=((g-y)*localSat+base)*gain+(sg*shadow+hg*lit+pg*diffuse)*protect+hot*.09
   const lb=((b-y)*localSat+base)*gain+(sb*shadow+hb*lit+pb*diffuse)*protect-hot*.92
   out[j]=rawR+(lr-rawR)*intensity
   out[j+1]=rawG+(lg-rawG)*intensity
   out[j+2]=rawB+(lb-rawB)*intensity
   out[j+3]=data[j+3]
  }
  const rgb=mean(target,points)
  return {image:target,avg:rgb,luminance:luma(rgb)}
 }
 globalThis.PidanColor=Object.freeze({prepare,grade,mean,luma})
})()

