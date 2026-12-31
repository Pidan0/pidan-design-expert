lib.stage=(canvas,options={})=>attach(canvas,options,stageRenderer)
lib.blocked=(seat=sideSeat,fix=0,target=actor)=>occlusion(seat,target,fix)
lib.sideSeat=[...sideSeat]

// Seat sampling is deterministic. The sight line and the preview share one eye.
lib.seating=({rows=11,columns=23,origin=sideSeat,rise=[.64,.24,0],across=[0,0,.48],target=actor}={})=>{
 if(![rows,columns].every(n=>Number.isInteger(n)&&n>0&&n<=150))throw RangeError('Invalid row or column count')
 const at=(r,c)=>Math.round(clamp(Math.round(r),0,rows-1))*columns+Math.round(clamp(Math.round(c),0,columns-1))
 const seats=Array.from({length:rows*columns},(_,i)=>{
  const row=Math.floor(i/columns),column=i%columns
  const eye=origin.map((n,k)=>n+(row-(rows-1)*.5)*rise[k]+(column-(columns-1)*.5)*across[k])
  const code=(row<26?String.fromCharCode(row+65):String(row+1)+'-')+String(column+1).padStart(2,'0')
  return {index:i,row,column,eye,code}
 })
 function test(fix=0){
  const blocked=seats.map(({eye})=>occlusion(eye,target,clamp(fix)))
  return {total:seats.length,count:blocked.filter(Boolean).length,blocked}
 }
 return {at,seats,rows,columns,test}
}
