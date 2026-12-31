/* Share a single position across graphs, maps, controls and exported data. */
;(()=>{
 const cap=(x,a,b)=>Math.max(a,Math.min(b,x))
 function series(rows,key='x',keys=null){
  if(!Array.isArray(rows)||rows.length<2)throw new RangeError('Supply at least two samples')
  keys=keys||Object.keys(rows[0]).filter(k=>k!==key)
  const points=rows.map((r,i)=>{
   const p={[key]:r[key]}
   for(const k of keys)p[k]=r[k]
   if(Object.values(p).some(n=>!Number.isFinite(n)))throw new TypeError('Non-numeric sample at '+i)
   if(i&&rows[i-1][key]>=p[key])throw new RangeError('Provide strictly increasing '+key)
   return Object.freeze(p)
  })
  const last=points.length-1,lo=points[0][key],hi=points[last][key]
  function read(x){
   if(!Number.isFinite(x))throw new TypeError('Expected a numeric coordinate')
   if(x<=lo)return points[0]
   if(x>=hi)return points[last]
   let i=0,j=last
   while(i+1<j){const mid=(i+j)>>1;if(points[mid][key]<=x)i=mid;else j=mid}
   const a=points[i],b=points[j],k=(x-a[key])/(b[key]-a[key]),out={[key]:x}
   for(const name of keys)out[name]=a[name]+(b[name]-a[name])*k
   return out
  }
  return Object.freeze({read,lo,hi,rows:Object.freeze(points)})
 }
 // Metres and km/h. Integrate average inverse speed, yielding elapsed seconds.
 function lap(rows){
  let elapsed=0
  return series(rows.map((r,i)=>{
   if(!(r.speed>0))throw new RangeError('Use positive speed in km/h')
   if(i){const prev=rows[i-1];elapsed+=1.8*(r.m-prev.m)*(1/r.speed+1/prev.speed)}
   return {...r,elapsed}
  }),'m')
 }
 function pair(a,b){
  const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi)
  if(!(lo<hi))throw new RangeError('Samples need a shared interval')
  function at(x){
   x=cap(x,lo,hi)
   const first=a.read(x),second=b.read(x)
   const difference=k=>first[k]-second[k]
   return {x,first,second,difference}
  }
  function change(k,x0,x1){return at(x1).difference(k)-at(x0).difference(k)}
  return Object.freeze({lo,hi,at,change})
 }
 globalThis.PidanSeries=Object.freeze({series,lap,pair})
})()

