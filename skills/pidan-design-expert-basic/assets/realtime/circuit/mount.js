function circuitShot(path,s,focus,aspect,state){
 const view=clamp(number(state.view,0),0,3),k=path.sign
 const [lat,back,h,lead,aim,fov,roll]=state.shot||lib.rail([
  [0,-6.25*k,11.7,5.45,1.55,.55,32,-.029*k],
  [1,3.45*k,6,23.6,.6,.45,35,0],
  [2,6.41*k,-12.,3.25,-.3,.50,29,.014*k],
  [3,-4.23*k,8.2,1.56,.8,.72,35,-.024*k]
 ],view)
 const tangent=path.tangent(s),side=path.normal(s),yaw=number(state.yaw,0)
 const p=along(along(focus,side,lat*co(yaw)-back*si(yaw)),tangent,-back*co(yaw)-lat*si(yaw))
 p[1]=clamp(h+number(state.pitch,0)*10.,.52,72)
 const target=along(along(focus,tangent,lead),side,number(state.offset,0))
 target[1]=aim
 const hf=1+clamp((1.45-aspect)/1.45,0,1)*.79+.67*clamp((.89-aspect)/.465,0,1)
 const lens=clamp(fov*hf/number(state.zoom,1),14,90)
 return lib.camera(p,target,lens,aspect,number(state.roll,roll||0))
}
lib.circuit=(canvas,options)=>attach(canvas,options,motor)
lib.showcase=(canvas,options={})=>lib.circuit(canvas,{...options,showcase:true})
lib.circuitPoint=(metres,lane=0,bend=1)=>circuitPath(clamp(Math.round(bend),0,2)).align(clamp(metres,-225,226),lane?1:0)
