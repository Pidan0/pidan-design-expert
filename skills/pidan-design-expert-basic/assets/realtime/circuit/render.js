function textures(seed,brand){
 const W=512,raw=new Uint8Array(W*W*4)
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24}
 const octaves=[4,16,64,128].map(n=>[n,new Uint8Array(n*n).map(()=>rnd())])
 const lookup=(i,x,y)=>{
  const [n,p]=octaves[i],px=x*n/W,py=y*n/W,u=Math.floor(px),v=Math.floor(py),a=ease(px-u),b=ease(py-v)
  const get=(dx,dy)=>p[((v+dy)%n)*n+(u+dx)%n]
  return mix(mix(get(0,0),get(1,0),a),mix(get(0,1),get(1,1),a),b)
 }
 for(let j=0;j<W;j++)for(let i=0;i<W;i++){
  const q=(j*W+i)*4
  raw[q]=rnd();raw[q+1]=Math.round(.44*lookup(0,i,j)+.28*lookup(1,i,j)+.19*lookup(2,i,j)+.09*lookup(3,i,j))
  raw[q+2]=lookup(2,i,j);raw[q+3]=255
 }
 const map=document.createElement('canvas');map.width=1024;map.height=1024
 const g=map.getContext('2d'),white='#f7f7f3',red='#db161b',dark='#12131a'
 for(let j=0;j<8;j++){
  g.save();g.translate(0,j*128)
  g.fillStyle=j===0?dark:j===1?red:white;g.fillRect(0,0,1024,129)
  g.fillStyle=j>=2&&j<=5?dark:white
  g.textBaseline='middle';g.textAlign='center';g.font='italic 950 106px Helvetica Neue, Arial, sans-serif'
  if(j<=1){
   for(let i=0;i<2;i++){
    g.fillStyle=white;g.fillText(brand,306+512*i,71,344)
    g.fillStyle=j?white:red
    for(let k=0;k<3;k++){
     g.setTransform(1,0,-.54,1,92+i*512+k*29,j*128);g.fillRect(0,24,17,80);g.resetTransform();g.translate(0,j*128)
    }
   }
  }else{
   g.scale(j>=6?5:3.6,1)
   g.fillStyle=dark
   g.fillText(j>=6?(j===6?'08':'06'):['APEX','50','100','150'][j-2],512/(j>=6?5:3.6),70,216)
  }
  g.restore()
 }
 return {raw,map,W}
}
function motor(canvas,o){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:!!o.showcase,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'})
 if(!gl)throw Error('WebGL 2 unavailable')
 const buffers=[],pipes=[],tex=[],arrays=[]
 const lite=o.quality==='lite'||matchMedia('(pointer:coarse)').matches
 const sidePx=lite?768:1536,T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER
 function program(v,f){
  const p=gl.createProgram(),locations={},textures=['grain','signmap','depthMap','shot']
  pipes.push(p)
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   const {name}=gl.getActiveUniform(p,i),loc=gl.getUniformLocation(p,name)
   if(textures.includes(name))gl.uniform1i(loc,textures.indexOf(name))
   else locations[name]=loc
  }
  return obj=>{
   gl.useProgram(p)
   for(const k of Object.keys(obj)){
    const u=locations[k],v=obj[k]
    if(!u)continue
    if(typeof v==='number')gl.uniform1f(u,v)
    else if(v.length===2)gl.uniform2fv(u,v)
    else gl.uniform3fv(u,v)
   }
  }
 }
 const draw=o.showcase?program(SHADERS.beautyV,SHADERS.beautyF):program(SHADERS.v,SHADERS.f)
 const sky=o.showcase?program(SHADERS.sv,SHADERS.floor):program(SHADERS.sv,SHADERS.sf)
 const bind=(j,x)=>{gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(T,x)}
 const initTexture=(j,depth=false)=>{
  const t=gl.createTexture();tex.push(t);bind(j,t)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,depth?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,j?gl.CLAMP_TO_EDGE:gl.REPEAT)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,j?gl.CLAMP_TO_EDGE:gl.REPEAT)
  return t
 }
 const grade=o.showcase?null:program(SHADERS.sv,SHADERS.lens)
 const {raw,map,W}=textures(o.seed??13587,String(o.label||'APEX').slice(0,16))
 initTexture(0);gl.texImage2D(T,0,gl.RGBA,W,W,0,gl.RGBA,gl.UNSIGNED_BYTE,raw);gl.generateMipmap(T)
 initTexture(1);gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);gl.generateMipmap(T)
 const screen=initTexture(3)
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 const z=initTexture(2,true)
 gl.texParameteri(T,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
 gl.texParameteri(T,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
 gl.texImage2D(T,0,gl.DEPTH_COMPONENT24,sidePx,sidePx,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
 const fb=gl.createFramebuffer()
 gl.bindFramebuffer(F,fb);gl.framebufferTexture2D(F,gl.DEPTH_ATTACHMENT,T,z,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow map not supported')
 gl.bindFramebuffer(F,null)
 function part(data){
  const v=gl.createVertexArray(),b=gl.createBuffer();arrays.push(v);buffers.push(b)
  let count=0
  gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b)
  for(let j=0;j<4;j++){
   gl.enableVertexAttribArray(j)
   gl.vertexAttribPointer(j,[3,3,2,3][j],gl.FLOAT,false,44,[0,12,24,32][j])
  }
  function fill(a){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);count=a.length/11}
  if(data)fill(data)
  return {fill,paint:()=>{gl.bindVertexArray(v);gl.drawArrays(gl.TRIANGLES,0,count)},get tris(){return Math.round(count/3)}}
 }
 const shell=part(prototypeShape(lite&&!o.showcase,!!o.showcase)),scene=part(),line=part()
 let path=null,count=0,pose=null,sw=0,sh=0
 const cache=new Map()
 function set(index){
  if(path?.index===index)return
  path=circuitPath(index)
  if(!cache.has(index))cache.set(index,environment(path,lite,o.seed??13587))
  const [solid,stripe]=cache.get(index)
  scene.fill(solid);line.fill(stripe)
 }
 function resize(w,h){if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}}
 function studio(state,aspect){
  const tilt=clamp(number(state.height,1.74),.07,12),angle=number(state.angle,.96),radius=number(state.radius,7.72)
  const eye=[si(angle)*radius,tilt,-co(angle)*radius]
  const fov=clamp(number(state.fov,26),8,106)
  const target=state.focus||[0,.48,-.08]
  const c=pose=lib.camera(eye,target,fov,aspect,number(state.roll,0))
  const sweep=clamp(number(state.sweep,.52))
  const u={...c,paint:state.paint||o.paint||[.639,.012,.009],shift:state.shift||[0,0],sweep}
  gl.bindFramebuffer(F,null)
  gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);sky(u);gl.drawArrays(gl.TRIANGLES,0,3)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  draw({...u,mirror:-1});shell.paint()
  gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT)
  draw({...u,mirror:1});shell.paint()
  gl.bindVertexArray(null);count++
 }
 function frame(state,aspect){
  if(o.showcase)return studio(state,aspect)
  const idx=clamp(Math.round(number(state.bend,1)),0,2)
  set(idx)
  const progress=clamp(number(state.progress,.5))
  const station=clamp(number(state.metres,mix(-164,192,progress)),-225,226),gap=clamp(number(state.gap,0),-12,12)
  const a=path.align(station,0),b=path.align(station+gap,1)
  const eyes=[a,b],mid=blend(a.p,b.p,.5)
  const c=pose=circuitShot(path,station,mid,aspect,state)
  const solar=unit(o.sun||[-.6,.749,-.639])
  const axisLight=unit(cross(up,solar)),axisTop=cross(solar,axisLight)
  const u={...c,solar,axisLight,axisTop,shadeOrigin:mid,
   shadowSize:sidePx,herePos:a.p,therePos:b.p,hereF:a.f,thereF:b.f,station,
   trace:clamp(number(state.trace,.93)),bodyColor:o.bodyColor||[.958,.059,.02],rivalColor:o.rivalColor||[.60,.828,1.]}
  const env={base:[0,0,0],forward:front,right:side,spin:0,brake:0,car:0}
  gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  for(const j of [1,0]){
   gl.bindFramebuffer(F,j?fb:null)
   bind(2,j?null:z)
   gl.viewport(0,0,j?sidePx:canvas.width,j?sidePx:canvas.height)
   gl.clear(gl.DEPTH_BUFFER_BIT)
   if(!j){
    sky(u);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
   }
   draw({...u,pass:j,...env})
   scene.paint()
   for(let k=0;k<2;k++){
    let car=eyes[k]
    draw({base:car.p,forward:car.f,right:car.r,car:k+1,spin:(station+gap*k)/.35,brake:clamp(number(k?state.otherBrake:state.brake,0))})
    shell.paint()
   }
  }
  if(u.trace>.001){
   draw(env);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
   line.paint();gl.depthMask(true);gl.disable(gl.BLEND)
  }
  gl.bindVertexArray(null)
  if(!lite||o.cinema){
   bind(3,screen)
   const width=canvas.width,height=canvas.height
   if(sw!==width||sh!==height){
    gl.texImage2D(T,0,gl.RGB,sw=width,sh=height,0,gl.RGB,gl.UNSIGNED_BYTE,null)
   }
   gl.copyTexSubImage2D(T,0,0,0,0,0,width,height)
   grade({...u,size:[width,height],pace:clamp(number(state.pace,0))})
   gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3)
  }
  count++
 }
 function destroy(){
  for(const v of arrays)gl.deleteVertexArray(v)
  for(const b of buffers)gl.deleteBuffer(b)
  for(const p of pipes)gl.deleteProgram(p)
  for(const t of tex)gl.deleteTexture(t)
  gl.deleteFramebuffer(fb);cache.clear()
 }
 return {frame,resize,destroy,stats:()=>({width:canvas.width,height:canvas.height,triangles:o.showcase?shell.tris*2:scene.tris+line.tris+shell.tris*2,carTris:shell.tris,pose,count})}
}
