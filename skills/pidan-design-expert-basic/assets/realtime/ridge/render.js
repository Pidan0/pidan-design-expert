const quadSrc='out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0.,1.); }'
const tag='#version 300 es\n'
const seedRandom=(seed=11382)=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}

function planeGrid(radius,hole) {
 const list=[],idx=[]
 const row=radius*2+1
 for(let z=-radius;z<=radius;z++)for(let x=-radius;x<=radius;x++){
  list.push(x,z)
  if(z===radius||x===radius||hole&&x>=-hole&&x<hole&&z>=-hole&&z<hole)continue
  let n=(z+radius)*row+x+radius
  idx.push(n,n+1,n+row,n+row,n+1,n+row+1)
 }
 return {pos:new Float32Array(list),index:new Uint32Array(idx)}
}

function createWorld(canvas,options={}){
 const gl=canvas.getContext('webgl2',{antialias:false,depth:true,alpha:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
 if(!gl)throw new Error('WebGL2 unavailable')
 const {TEXTURE_2D:TEXTURE,FRAMEBUFFER:FB,ARRAY_BUFFER:VBO,ELEMENT_ARRAY_BUFFER:IBO}=gl
 const high=options.quality!=='lite'&&!matchMedia('(pointer: coarse)').matches&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096
 const table=high?128:Math.min(80,Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE)/32))
 const range=high?152:100
 const step=1/table
 let counts={draws:0,triangles:0}
 const tex=[],programs=[],buffers=[],arrays=[]
 let back=null,w=0,h=0
 const compile=(type,code)=>{
  const sh=gl.createShader(type)
  gl.shaderSource(sh,tag+SHADERS.common+'\n'+code)
  gl.compileShader(sh)
  return sh
 }
 function link(vert,frag,name){
  const a=compile(gl.VERTEX_SHADER,vert)
  const b=compile(gl.FRAGMENT_SHADER,frag)
  const pipe=gl.createProgram()
  gl.attachShader(pipe,a);gl.attachShader(pipe,b);gl.linkProgram(pipe)
  const p={a,b,pipe,name,bind:[]}
  programs.push(p)
  return p
 }
 function finish(p){
  const {a,b,pipe,name}=p
  if(!gl.getProgramParameter(pipe,gl.LINK_STATUS))throw new Error(name+': '+gl.getShaderInfoLog(a)+' '+gl.getShaderInfoLog(b)+' '+gl.getProgramInfoLog(pipe))
  gl.deleteShader(a);gl.deleteShader(b)
  gl.useProgram(pipe)
  const units=['uNoise','uElevation','uLand','reserved','uMirror','uPine']
  for(let i=0;i<gl.getProgramParameter(pipe,gl.ACTIVE_UNIFORMS);i++){
   const {name,type}=gl.getActiveUniform(pipe,i)
   const l=gl.getUniformLocation(pipe,name)
   if(type===gl.SAMPLER_2D)gl.uniform1i(l,units.indexOf(name))
   else if(type===gl.FLOAT)p.bind.push(v=>gl.uniform1f(l,v[name]))
   else if(type===gl.FLOAT_VEC2)p.bind.push(v=>gl.uniform2fv(l,v[name]))
   else if(type===gl.FLOAT_VEC3)p.bind.push(v=>gl.uniform3fv(l,v[name]))
  }
  return p
 }
 function use(p,state){gl.useProgram(p.pipe);for(const bind of p.bind)bind(state)}
 function texture(width,height,data,repeat=false,unit=0){
  const t=gl.createTexture()
  tex.push(t)
  slot(unit,t)
  gl.texParameteri(TEXTURE,gl.TEXTURE_WRAP_S,repeat===2?gl.MIRRORED_REPEAT:repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(TEXTURE,gl.TEXTURE_WRAP_T,repeat===2?gl.MIRRORED_REPEAT:repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(TEXTURE,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(TEXTURE,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texImage2D(TEXTURE,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return t
 }
 function slot(unit,texture){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(TEXTURE,texture)}
 function bitmap(unit,t,element,mip=false){
  slot(unit,t)
  gl.texImage2D(TEXTURE,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,element)
  if(mip){gl.generateMipmap(TEXTURE);gl.texParameteri(TEXTURE,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
 }
 function target(w,h,depth,unit){
  const t=texture(w,h,null,depth?false:2,unit)
  const fb=gl.createFramebuffer()
  gl.bindFramebuffer(FB,fb);gl.framebufferTexture2D(FB,gl.COLOR_ATTACHMENT0,TEXTURE,t,0)
  let rb
  if(depth){
   rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb)
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h)
   gl.framebufferRenderbuffer(FB,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)
  }
  if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Offscreen pass failed')
  return {w,h,fb,t,rb}
 }
 function vao(){let a=gl.createVertexArray();gl.bindVertexArray(a);arrays.push(a);return a}
 function attr(data,loc=0,n=2,divisor=0){
  const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(VBO,b);gl.bufferData(VBO,data,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(loc,divisor)
 }
 function grid(hole){
  const {pos,index}=planeGrid(range,hole)
  const a=vao();attr(pos)
  const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(IBO,b);gl.bufferData(IBO,index,gl.STATIC_DRAW)
  return {a,count:index.length}
 }
 function select(t){
  gl.bindFramebuffer(FB,t?t.fb:null)
  gl.viewport(0,0,t?t.w:w,t?t.h:h)
 }
 function quad(p,v){
  use(p,v);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)
  counts.draws++;counts.triangles++
 }
 const land=link(SHADERS.terrain,SHADERS.stone,'land')
 const forest=link(SHADERS.pine,SHADERS.conifer,'pine')
 const skylight=link(quadSrc,SHADERS.sky,'sky')
 const bake=link(quadSrc,SHADERS.bake,'mountain')
 const basis=link(quadSrc,SHADERS.basis,'lighting')
 const rand=seedRandom(options.seed),noise=new Uint8Array(512*512*4)
 for(let i=0;i<noise.length;i++)noise[i]=Math.floor(rand()*256)
 const white=texture(512,512,noise,true,0)
 const center=grid(0),frame=grid(range/2-2)

 const state={size:[1,1],texel:step,quality:high?1:0,layer:[step,range],intro:0,photo:0}
 const field=target(24*table,32*table,false,1)
 finish(bake);select(field);quad(bake,state)
 const slope=target(24*table,32*table,false,2)
 finish(basis);select(slope);quad(basis,state)
 finish(land);finish(skylight);finish(forest)
 const fir=texture(1,1,null,false,5);bitmap(5,fir,evergreen(),true)
 select(null)
 function resize(width,height){
  const same=width===w&&height===h
  if(!same){
   w=canvas.width=width;h=canvas.height=height

   if(back){tex.splice(tex.indexOf(back.t),1);gl.deleteTexture(back.t);gl.deleteFramebuffer(back.fb);gl.deleteRenderbuffer(back.rb)}
   back=target(Math.max(64,Math.round(w*.45)),Math.max(64,Math.round(h*.45)),true,4)
   select(null)
  }
 }
 function drawPass(v,mirror){
  select(mirror?back:null)
  slot(4,mirror?white:back.t)
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  quad(skylight,v)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  for(let i=mirror?1:0;i<6;i++){
   const gr=i===(mirror?1:0)?center:frame
   v.layer=[step*(1<<i),range];use(land,v)
   gl.bindVertexArray(gr.a);gl.drawElements(gl.TRIANGLES,gr.count,gl.UNSIGNED_INT,0)
   counts.draws++;counts.triangles+=gr.count/3
  }
  gl.bindVertexArray(null)
  if(Math.abs(v.eye[1])<1.56&&v.contour<.66){
   const trees=high?336*336:206*206
   use(forest,v)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,trees)
   counts.draws++;counts.triangles+=trees*2
  }
 }
 function draw(camera,opts){
  if(!back)return
  counts={draws:0,triangles:0}

  const v={...state,...camera,...opts,size:[w,h],reflectPass:0}
  drawPass({...v,...reflected(camera),size:[back.w,back.h],reflectPass:1},true)
  drawPass(v,false)
 }
 function destroy(){
  for(const p of programs)gl.deleteProgram(p.pipe)
  for(const t of tex)gl.deleteTexture(t)
  for(const b of buffers)gl.deleteBuffer(b)
  for(const a of arrays)gl.deleteVertexArray(a)
  for(const target of [field,slope,back].filter(Boolean)){
   gl.deleteFramebuffer(target.fb)
   if(target.rb)gl.deleteRenderbuffer(target.rb)
  }
 }
 return {gl,draw,resize,destroy,stats:()=>({...counts,w,h,table,range}),field}
}
