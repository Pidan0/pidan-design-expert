/* Design Expert gallery. Render commands are shared with the poster shoot. All graphics stay local. */
(() => {
'use strict';
const M = window.PidanMotion, S = window.PidanScene;
const {mix, smooth, cap} = M;
const plates = ['lumen','apex','chroma','veyra'];
const presets = [
  {time:2.15,progress:.135,hue:26,angle:33,view:0,pitch:.019,yaw:-.035,zoom:1.28,bank:0,led:1.16,rig:1.11,floor:1.04},
  {shot:[4.54,-9.46,2.1,-.05,.53,33,-.054],metres:-66,bend:1,trace:.14,pace:.76,brake:0},
  {wipe:.374},
  {progress:.061,night:0,contour:0,yaw:0,pitch:-.033,roll:-.02,time:3.1}
];
const presetsAt=i=>({...presets[i]});
/* The 3D surfaces have different aspect dependencies, so frame them independently. */
function pose(i, p, offset=0, w=1.6){
  const k=p*2*Math.PI, n=Math.sin(k);
  const narrow=cap((1.66-w)*1.54);
  switch(i){
    case 0:return {...presets[0],hue:26+4*n,angle:33+11*n,view:0,progress:(2.15+13*p)/16,time:2.15+13*p,
      yaw:-.035+.23*n+offset*.66,zoom:1.25+.06*Math.cos(2*k)+narrow*.3,pitch:.038-.043*Math.cos(k),roll:.012*Math.cos(k),saturation:.92};
    case 1:return {...presets[1],shot:[4.54+2.66*n,-9.46-(1-Math.cos(k))*.9,2.1+1.32*(1-Math.cos(k)),-.15,.58,32.3+10*narrow,-.057-.033*n],
      yaw:offset*.96,metres:-88+188*p,trace:.22,pace:.8,brake:.6*smooth(p,.04,.4)*(1-smooth(p,.45,.6))};
    case 2:return {wipe:cap(.36+.265*n+offset)};
    default:return {...presets[3],progress:cap(.003+.82*p),yaw:offset*.73+Math.sin(k)*.025,pitch:-.033,roll:.019*Math.sin(k),time:3.1+17*p,contour:.57*smooth(p,.65,.81)};
  }
}
let filmReady;
function getFilm(){
  return filmReady||(filmReady=new Promise((ok,fail)=>{
    const image=new Image();
    image.onload=()=>{
      try{
        const raw=document.createElement('canvas'),processed=document.createElement('canvas');
        raw.width=processed.width=1122;raw.height=processed.height=458;
        const g=raw.getContext('2d',{willReadFrequently:true});
        g.drawImage(image,0,4,1122,458,0,0,1122,458);
        const prepared=PidanColor.prepare(g.getImageData(0,0,1122,458),{sample:[.666,.425,.045],ellipse:[.605,.38,.172,.507]});
        const grade=PidanColor.grade(prepared,{temp:-22,exposure:.28,protect:.48,shadows:[-17,14,29],lights:[36,9,-12],saturation:1.31,contrast:1.22});
        processed.getContext('2d').putImageData(grade.image,0,0);
        ok({raw,processed});
      }catch(e){fail(e)}
    };
    image.onerror=()=>fail(Error('Missing colour plate'));
    const run=()=>{image.src=window.PidanGalleryPlate};
    if(window.PidanGalleryPlate)run();
    else {
      const js=document.createElement('script');
      js.src=new URL('media/plate.js',document.baseURI).href;
      js.onload=run;js.onerror=()=>fail(Error('Missing plate data'));
      document.head.append(js);
    }
  }));
}
function paintFilm(canvas, pair, {wipe},pixels=1500000){
  const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(pixels/Math.max(1,canvas.clientWidth*canvas.clientHeight)));
  const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const g=canvas.getContext('2d'),r=Math.max(w/1122,h/458);
  const x=(w-1122*r)*.663,y=(h-458*r)*.4;
  const cut=Math.round(w*cap(wipe));
  g.drawImage(pair.raw,x,y,1122*r,458*r);g.save();
  g.beginPath();g.rect(cut,0,w-cut,h);g.clip();g.drawImage(pair.processed,x,y,1122*r,458*r);
  g.restore();
  if(cut>0&&cut<w){
    g.fillStyle='rgba(250,249,236,.86)';g.fillRect(cut,0,Math.max(1,dpr),h);
    g.fillStyle='#f6f4ed';g.beginPath();g.roundRect(cut-3*dpr,h*.502-13*dpr,6*dpr,26*dpr,3*dpr);g.fill();
  }
}
async function make(index,canvas,{pixels=1550000,status=()=>{},observe=false,dpr=devicePixelRatio}={}){
  if(index===2){
    try {
      const pair=await getFilm();
      const draw=v=>paintFilm(canvas,pair,v,pixels);
      draw(presets[2]);canvas.dataset.scene='ready';status('ready');
      return {draw,dispose(){}};
    }catch(e){canvas.dataset.scene='unavailable';status('unavailable',e);return null}
  }
  const f=[S.stage,S.circuit,null,S.ridge][index];
  const instance=f(canvas,{seed:660,label:'APEX',pixels,dpr,observe,status,quality:innerWidth<780?'lite':'full'});
  instance.draw(presetsAt(index));
  return instance;
}
window.DeskScenes={make,pose,plates,presetsAt};
})();
