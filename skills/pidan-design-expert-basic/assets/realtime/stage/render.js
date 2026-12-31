function stageRenderer(canvas,o){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
 if(!gl)throw Error('WebGL 2 unavailable')
 const T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER
 const hdr=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float')
 const buffers=[],arrays=[],pipes=[],maps={},fb=[]
 const seed=o.seed??11382,lite=o.quality==='lite'||matchMedia('(pointer:coarse)').matches
 let W=0,H=0,angle=0,clearance=false,triangles=0
 function compiled(source,type){
  const id=gl.createShader(type)
  gl.shaderSource(id,source);gl.compileShader(id)
  if(!gl.getShaderParameter(id,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(id))
  return id
 }
 function program(v,f){
  const p=gl.createProgram(),loc={}
  pipes.push(p)
  for(const s of [compiled(v,gl.VERTEX_SHADER),compiled(f,gl.FRAGMENT_SHADER)]){gl.attachShader(p,s);gl.deleteShader(s)}
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const tex=['noiseMap','frame','localHalo','midHalo','haze']
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   const {name,type}=gl.getActiveUniform(p,i)
   const dest=gl.getUniformLocation(p,name)
   if(type===gl.SAMPLER_2D)gl.uniform1i(dest,tex.indexOf(name))
   else loc[name]=dest
  }
  return u=>{
   gl.useProgram(p)
   for(const k in loc){
    const v=u[k],l=loc[k]
    if(typeof v==='number')gl.uniform1f(l,v)
    else if(v.length===2)gl.uniform2fv(l,v)
    else if(v.length===3)gl.uniform3fv(l,v)
    else gl.uniform4fv(l,v)
   }
  }
 }
 function tex(id,t){gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(T,t)}
 function texture(w,h,data=null){
  const id=gl.createTexture()
  tex(0,id)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,data?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,data?gl.REPEAT:gl.CLAMP_TO_EDGE)
  const half=!data&&hdr
  gl.texImage2D(T,0,half?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,half?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,data)
  return id
 }
 const geometry=program(SHADERS.geometry,SHADERS.surface)
 const blur=program(SHADERS.screen,SHADERS.blur)
 const finish=program(SHADERS.screen,SHADERS.finish)
 const noise=new Uint8Array(256*256*4)
 let r=seed
 for(let i=0;i<noise.length;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;noise[i]=r>>>24}
 maps.noise=texture(256,256,noise)
 const chunks=makeHouse(seed,lite).map((a,i)=>{
  const b=gl.createBuffer(),vao=gl.createVertexArray()
  buffers.push(b);arrays.push(vao)
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW)
  for(let j=0;j<3;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,[3,2,4][j],gl.FLOAT,false,36,[0,12,20][j])}
  const size=a.length/9
  if(i!==1)triangles+=size/3
  return ()=>{gl.bindVertexArray(vao);gl.drawArrays(i===1?gl.POINTS:gl.TRIANGLES,0,size)}
 })
 function clearTargets(){
  fb.forEach(t=>{gl.deleteTexture(t.c);gl.deleteFramebuffer(t.f);if(t.dep)gl.deleteRenderbuffer(t.dep)})
  fb.length=0
 }
 function resize(w,h){
  if(W===w&&H===h)return
  canvas.width=W=w;canvas.height=H=h
  clearTargets()
  for(let i=0;i<6;i++){
   const sx=Math.max(1,w>>i),sy=Math.max(1,h>>i)
   const c=texture(sx,sy),f=gl.createFramebuffer()
   gl.bindFramebuffer(F,f);gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,c,0)
   let dep
   if(!i){
    dep=gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER,dep);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,sx,sy)
    gl.framebufferRenderbuffer(F,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dep)
   }
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Stage buffer unavailable')
   fb.push({f,c,sx,sy,dep})
  }
  tex(0,maps.noise)
 }
 function dest(q){gl.bindFramebuffer(F,q?q.f:null);gl.viewport(0,0,q?q.sx:W,q?q.sy:H)}
 function tint(h,s=.98){
  return [0,4,2].map(j=>mix(1,Math.pow(clamp(Math.abs(((h%360+360)%360/60+j)%6-3)-1),1.93),s))
 }
 function frame(s,aspect){
  const t=clamp(number(s.progress,.16)),phase=number(s.time,t*16)
  const view=clamp(number(s.view,0),0,2),fix=clamp(number(s.fix,0))
  let e=view<=1?[0,6.12,32].map((n,i)=>mix(n,sideSeat[i],view)):sideSeat.map((n,i)=>mix(n,[0,29.5,21.8][i],view-1))
  const theta=number(s.yaw,0),zoom=clamp(number(s.zoom,1),.6,1.83)
  const x=e[0],z=e[2];e[0]=x*Math.cos(theta)+z*Math.sin(theta);e[2]=z*Math.cos(theta)-x*Math.sin(theta)
  e[1]=clamp(e[1]+number(s.pitch,0)*23,1.77,39)
  const target=[0,mix(4.51,3.56,view)-clamp(view-1)*1.75,1.+Math.min(1,view)*.8+clamp(view-1)*1.3]
  const fov=(38.6+clamp(view-1)*2.2+clamp(1.74-aspect,0,1.45)*27.)/zoom
  if(Array.isArray(s.seatEye)&&s.seatEye.length===3&&s.seatEye.every(Number.isFinite)){e=[...s.seatEye];target[1]=number(s.seatAim,2.34)}
  const cam=o.pose?.(e,target,fov,aspect,s)||lib.camera(e,target,fov,aspect,number(s.roll,0))
  clearance=!occlusion(cam.eye,actor,fix)
  const w=wing(fix),p=number(s.angle,34)
  angle=p
  const beat=.92+.08*Math.pow(.5+.5*Math.cos(t*50.265),4)
  const mode=number(s.bank,0)
  const color=number(s.hue,27),saturation=clamp(number(s.saturation,.978))
  const params={...cam,screen:[W,H],wingPos:[w.center[0],w.center[2]],wingAxis:[w.tangent[0],w.tangent[2]],
   cue:[phase,clamp(p/34,.33,2.3),clamp((p-34)/26,-1.3,1.3),clamp(number(s.level,1),.04,2.1)*beat],
   light:tint(color,saturation),secondary:tint(color+(mode===1?56:186),mode===2?.82:.62),
   gains:[number(s.led,1),number(s.floor,1),number(s.rig,1),clamp(number(s.haze,1))]}
  dest(fb[0]);tex(0,maps.noise)
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true)
  gl.clearColor(.001,.002,.006,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  geometry(params)
  chunks[0]();chunks[1]()
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false)
  chunks[2]();chunks[3]()
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(null)
  for(let i=1;i<fb.length;i++){
   const src=fb[i-1];tex(1,src.c);dest(fb[i]);blur({stepUV:[1.02/src.sx,1.02/src.sy]})
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
  dest(null)
  tex(1,fb[0].c);tex(2,fb[1].c);tex(3,fb[3].c);tex(4,fb[5].c)
  finish({time:phase,stepUV:[1/W,1/H]})
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
 function destroy(){
  clearTargets()
  for(const b of buffers)gl.deleteBuffer(b)
  for(const a of arrays)gl.deleteVertexArray(a)
  for(const p of pipes)gl.deleteProgram(p)
  gl.deleteTexture(maps.noise)
 }
 return {frame,resize,destroy,stats:()=>({triangles,width:W,height:H,angle,clearance,hdr})}
}
