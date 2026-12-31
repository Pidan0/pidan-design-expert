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
