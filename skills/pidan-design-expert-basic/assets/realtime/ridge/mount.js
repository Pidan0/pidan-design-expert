lib.ridge=(canvas,options={})=>attach(canvas,options,(canvas,o)=>{
 const world=createWorld(canvas,o)
 return {resize:world.resize,destroy:world.destroy,stats:world.stats,frame(s,aspect){
  const c=flight(clamp(number(s.progress,.16)),aspect,number(s.yaw,0),clamp(number(s.pitch,0),-1.2,1.2),number(s.roll,0))
  const pose=o.pose?.(c,s,aspect)||c
  world.draw(pose,{night:clamp(number(s.night,0)),contour:clamp(number(s.contour,0)),clockTime:number(s.time,0),photo:0})
 }}
})
