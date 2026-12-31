// Right-handed coordinates, metres. A car's forward direction is local -Z.
// Circuit geometry uses the same curvilinear coordinate as the data cursor.
const PI=Math.PI,TAU=PI*2,si=Math.sin,co=Math.cos,ab=Math.abs
const plus=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l)}
const along=(p,v,s)=>p.map((x,i)=>x+v[i]*s)
const mul=(p,s)=>p.map(x=>x*s)
const blend=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k))
const up=[0,1,0],side=[1,0,0],front=[0,0,-1]
function mesh(){
 // xyz, normal, uv, material, variation, spare
 let buffer=new Float32Array(11*3072),id=0
 const vertex=(p,n,u,v,m,a=0,b=0)=>{
  if(id+11>buffer.length){const old=buffer;buffer=new Float32Array(old.length*2);buffer.set(old)}
  buffer[id++]=p[0];buffer[id++]=p[1];buffer[id++]=p[2]
  buffer[id++]=n[0];buffer[id++]=n[1];buffer[id++]=n[2]
  buffer[id++]=u;buffer[id++]=v;buffer[id++]=m;buffer[id++]=a;buffer[id++]=b
 }
 const face=(p,q,r,s,m,a=0,u=0,v=0,w=1,h=1,b=0,n=null)=>{
  n=n||unit(cross(sub(q,p),sub(s,p)))
  vertex(p,n,u,v,m,a,b);vertex(q,n,u+w,v,m,a,b);vertex(r,n,u+w,v+h,m,a,b)
  vertex(p,n,u,v,m,a,b);vertex(r,n,u+w,v+h,m,a,b);vertex(s,n,u,v+h,m,a,b)
 }
 const local=(p,x,y,z)=>(a,b,c)=>[0,1,2].map(i=>p[i]+a*x[i]+b*y[i]+c*z[i])
 const box=(p,w,h,l,m,a=0,x=side,y=up,z=front)=>{
  const P=local(p,mul(x,w*.5),mul(y,h*.5),mul(z,l*.5))
  const v=[[-1,-1],[-1,1],[1,1],[1,-1]]
  for(const k of [1,-1]){
   face(...v.map(([i,j])=>P(k,i,j)),m,a,0,0,1,1,0,mul(x,k))
   face(...v.map(([i,j])=>P(i,k,j)),m,a,0,0,1,1,0,mul(y,k))
   face(...v.map(([i,j])=>P(i,j,k)),m,a,0,0,1,1,0,mul(z,k))
  }
 }
 function beam(p,q,w,h,m,a=0){
  const z=unit(sub(q,p)),x=unit(cross(z,ab(z[1])>.99?front:up)),y=cross(x,z)
  box(blend(p,q,.5),w,h,Math.hypot(...sub(q,p)),m,a,x,y,z)
 }
 function surface(fn,U,V,mat,a=0,b=0){
  let prev=[]
  for(let j=0;j<=V;j++){
   const row=[]
   for(let i=0;i<=U;i++){
    const u=i/U,v=j/V,pt=fn(u,v),e=.0005
    const n=unit(cross(sub(fn(u+e,v),fn(u-e,v)),sub(fn(u,v+e),fn(u,v-e))))
    const t=[pt,n,u,v,mat,a,b]
    row.push(t)
    if(i&&j){
     const r=prev[i-1],s=prev[i],q=row[i-1]
     vertex(...r);vertex(...s);vertex(...t)
     vertex(...r);vertex(...t);vertex(...q)
    }
   }
   prev=row
  }
 }
 const finish=()=>buffer.slice(0,id)
 return {surface,face,box,beam,finish}
}
const bell=(d,s)=>Math.exp(-d*d/(s*s))
function circuitPath(index=1){
 const radius=[92,54,80][index],sign=[-1,1,-1][index],swing=[1.49,1.94,1.28][index],extent=radius*swing*.5
 const angle=d=>{
  const x=ab(d),ramp=20
  const a=x<extent-ramp?x:x>extent+ramp?extent:extent-((extent+ramp-x)**2)/(4*ramp)
  return sign*Math.sign(d)*a/radius
 }
 const tangent=d=>[si(angle(d)),0,-co(angle(d))]
 const normal=d=>[co(angle(d)),0,si(angle(d))]
 const table=[[0,0,0]]
 for(let i=1;i<=660;i++)table.push(plus(table[i-1],tangent(i-.5)))
 const pos=(s,w=0,y=0)=>{
  let d=clamp(ab(s),0,659),i=Math.floor(d),p=blend(table[i],table[i+1],d-i)
  const a=angle(s)
  return [p[0]+co(a)*w,y,p[2]*Math.sign(s)+si(a)*w]
 }
 // Both runs are inspected at the same centreline station, never a fabricated time lead.
 const offset=(s,lane)=>sign*(5.62*bell(s-(lane?-6:3),radius*1.07)-2.49)+sign*(lane?1.74:-1.74)
 const point=(s,lane,y=.02)=>pos(s,offset(s,lane),y)
 const align=(s,lane)=>{
  const p=point(s,lane,0)
  const f=unit(sub(point(s+1.5,lane),point(s-1.5,lane)))
  const r=cross(f,up)
  return {p,f,r,steer:angle(s+1.6)-angle(s-1.6)}
 }
 return {pos,point,normal,tangent,align,angle,offset,index,sign,extent}
}
function prototypeShape(lite,beauty=false){
 const {surface,face,beam,box,finish}=mesh()
 const pow=(x,e)=>Math.sign(x)*Math.pow(ab(x),e)
 // Sections are [longitudinal station, lateral centre, height, half width, upper radius, lower radius].
 function loft(profile,m=10,a=0,exp=.75,long=4,around=24){
  const n=profile.length-1
  function interpolate(u){
   let q=clamp(u)*n,i=Math.min(Math.floor(q),n-1),t=q-i
   const r=profile[Math.max(0,i-1)],s=profile[i],p=profile[i+1],e=profile[Math.min(n,i+2)]
   return s.map((x,k)=>mix(x,p[k],t*t*(3-2*t))+.5*t*(1-t)*((p[k]-r[k])*(1-t)-(e[k]-s[k])*t))
  }
  surface((u,v)=>{
   const [z,x,y,rx,ry,bot]=interpolate(u),theta=v*TAU
   return [x+pow(si(theta),exp)*rx,y+pow(co(theta),exp)*(co(theta)>0?ry:bot),-z]
  },n*(lite?2:beauty?long+1:long),lite?Math.min(16,around):beauty?around+10:around,m,a)
  for(const end of [0,n]){
   const [z,x,y,rx,ry,bot]=profile[end]
   surface((u,v)=>[x+pow(si(u*TAU),exp)*rx*v,y+pow(co(u*TAU),exp)*(co(u*TAU)>0?ry:bot)*v,-z],lite?12:24,1,m===10&&z>2.22?12:m,a)
  }
 }
 // Carbon floor and splitter. Fenders and the monocoque are separate volumes.
 loft([[-2.37,0,.133,.87,.052,.05],[-1.7,0,.11,.994,.08,.05],[0,0,.105,.85,.06,.042],[1.65,0,.099,.992,.045,.044],[2.26,0,.10,1.015,.045,.05],[2.43,0,.10,.62,.034,.034]],12,0,.32)
 loft([[-2.22,0,.425,.74,.15,.25],[-1.76,0,.44,.73,.21,.29],[-1.01,0,.50,.65,.22,.32],[-.2,0,.51,.685,.19,.31],[.76,0,.45,.64,.18,.28],[1.25,0,.37,.52,.15,.20],[1.88,0,.30,.37,.12,.15],[2.31,0,.218,.34,.092,.094],[2.41,0,.174,.25,.026,.03]],10,1,.64)
 // Roof surround, curved laminated glass, central intake and fin.
 loft([[-1.84,0,.63,.32,.05,.1],[-1.2,0,.72,.43,.115,.21],[-.6,0,.72,.545,.246,.24],[-.22,0,.70,.545,.28,.22],[.38,0,.64,.579,.212,.16],[.99,0,.556,.48,.07,.08]],10,1,.78,5)
 loft([[-1.04,0,.69,.48,.14,.03],[-.60,0,.714,.566,.277,.05],[-.23,0,.689,.598,.391,.06],[.17,0,.657,.597,.373,.050],[.61,0,.645,.566,.211,.043],[.88,0,.62,.506,.092,.018],[1.02,0,.59,.44,.026,.017]],11,0,.81,7,32)
 loft([[-1.18,0,.813,.29,.022,.07],[-.83,0,.913,.36,.033,.08],[-.46,0,1.02,.378,.052,.048],[-.22,0,1.06,.36,.038,.026],[-.032,0,1.051,.315,.034,.02],[.07,0,1.032,.264,.027,.022]],10,1,.76)
 loft([[-1.85,0,.68,.12,.036,.05],[-1.05,0,.87,.164,.05,.084],[-.54,0,1.002,.15,.11,.055],[-.3,0,1.076,.135,.056,.055]],12,0,.7)
 face([-.01,.631,2.13],[-.01,.856,2.20],[-.01,1.09,.48],[-.01,.59,.20],10,.7)
 beam([0,.856,2.20],[0,1.09,.48],.035,.019,12)
 beam([0,.88,.8],[0,1.19,.34],.021,.021,12)
 // Rear deck gills, antenna mount and rear illuminated strip.
 for(let k of [-1,1])for(let j=0;j<6;j++)
  beam([k*.15,.721-j*.009,1.02+j*.109],[k*.366,.673-j*.012,1.0+j*.109],.034,.023,12)
 // Tail tunnel, wing, diffuser vanes, rain light.
 box([0,.385,2.217],1.809,.334,.093,12)
 box([0,.935,2.226],2.04,.045,.346,12)
 box([0,.908,2.130],2.036,.031,.243,10)
 box([0,.974,2.407],2.03,.086,.031,12)
 box([0,.688,2.17],1.83,.036,.107,12)
 box([0,.429,2.286],.077,.085,.047,14)
 for(let j=-4;j<=4;j++)box([.177*j,.205,2.167],.022,.207,.406,12)
 for(const k of [-1,1]){
  const w=x=>k*x
  function shape(rows,m=10,a=0,e=.70){loft(rows.map(([z,x,...args])=>[z,w(x),...args]),m,a,e)}
  shape([[-2.298,.684,.478,.282,.079,.09],[-2.12,.721,.474,.293,.18,.18],[-1.74,.756,.534,.255,.211,.30],[-1.47,.792,.540,.238,.263,.29],[-1.06,.768,.471,.257,.204,.275],[-.65,.761,.391,.239,.091,.242],[.20,.821,.39,.14,.109,.213],[.665,.78,.413,.194,.135,.246],[1.1,.798,.497,.211,.188,.225],[1.43,.797,.53,.227,.247,.181],[1.78,.794,.468,.22,.218,.16],[2.07,.774,.377,.205,.122,.173],[2.24,.75,.264,.18,.116,.10],[2.28,.72,.213,.12,.052,.06]],10,0,.64)
  shape([[-1.26,.67,.367,.192,.125,.14],[-.90,.713,.342,.261,.175,.153],[-.64,.74,.325,.236,.149,.129],[-.42,.80,.305,.176,.091,.1],[.33,.81,.297,.103,.071,.095],[.79,.787,.333,.16,.098,.092]],12)
  // Pronounced wheel apertures, aero slats, brake ducts.
  for(const l of [-1.462,1.472]){
   const r=l<0?.357:.346,x=w(.884),z=-l
   surface((u,v)=>[x+w((v-.5)*.300),.355+(r+.024)*co(PI*(u-.5)),z+(r+.024)*si(PI*(u-.5))],22,1,12)
   surface((u,v)=>[x+w((v-.5)*.28),.35+r*si(TAU*u),z+r*co(TAU*u)],28,1,13)
   for(const [h,radius,mat] of [[.146,r*1.018,13],[.15,r*.737,15],[.154,r*.668,16]]){
    const ring=c=>[x+w(h),.35+radius*co(c),z+radius*si(c)]
    surface((u,v)=>[x+w(h),.35+radius*co(u*TAU)*v,z+radius*si(u*TAU)*v],beauty?76:36,1,mat,k)
   }
   if(beauty){
    const pt=(rad,a,dep=0)=>[x+w(.156+dep),.35+rad*co(a),z+rad*si(a)]
    for(let j=0;j<9;j++){
     const a=j*TAU/9
     for(const y of [-1,1]){
      beam(pt(.049,a),pt(.226,a+y*.142,.018),.018,.027,12)
      beam(pt(.079,a),pt(.222,a+y*.151,.027),.007,.011,15)
     }
     box(pt(.046,a,.023),.018,.013,.013,15)
    }
    surface((u,v)=>pt(.245+.011*co(v*TAU),TAU*u,.014+.009*si(v*TAU)),64,8,15,k)
    surface((u,v)=>pt(.049,TAU*u,v*.029),44,1,12,k)
    surface((u,v)=>pt(.047*v,TAU*u,.029),44,1,15,k)
   }
   for(let j=0;j<6;j++)box([w(.8),.762-.0105*j,z-.05+j*.04],.244,.014,.017,12)
  }
  // Side skirts and sponsor-free identification panels.
  box([w(.967),.154,-.01],.10,.042,2.19,10)
  beam([w(.976),.304,.74],[w(.974),.15,-.47],.039,.052,10)
  shape([[1.03,.752,.273,.25,.04,.054],[1.63,.727,.247,.21,.06,.04],[1.93,.745,.218,.235,.162,.097],[2.18,.766,.205,.174,.112,.079],[2.268,.748,.213,.159,.033,.035]],12)
  shape([[1.48,.398,.197,.18,.19,.063],[1.99,.405,.19,.15,.087,.049],[2.28,.443,.136,.169,.038,.022]],12)
  for(let j=0;j<3;j++)box([w(.658+j*.087),.208,-2.248],.017,.143,.035,12)
  beam([w(.69),.169,-2.28],[w(.83),.169,-2.269],.018,.011,10)
  shape([[-.981,.861,.473,.031,.014,.123],[-.837,.895,.486,.071,.071,.261],[-.6,.91,.496,.064,.121,.228],[.038,.91,.478,.058,.136,.242],[.48,.902,.475,.071,.143,.222],[.69,.871,.453,.065,.09,.159]],10,.22,.43)
  face([w(.99),.562,.485],[w(1.012),.599,.898],[w(1.013),.35,.968],[w(.99),.317,.558],12)
  for(let j=0;j<4;j++)beam([w(1.002),.548-j*.048,.576],[w(1.018),.568-j*.048,.862],.012,.012,12)
  beam([w(.968),.285,.334],[w(.981),.267,-.948],.018,.038,12)
  beam([w(.977),.276,.434],[w(.981),.248,-.928],.012,.013,10)
  face([w(.979),.587,-.084],[w(.979),.587,.35],[w(.979),.329,.35],[w(.979),.329,-.084],18,k)
  shape([[1.90,.808,.589,.11,.010,.022],[2.027,.804,.50,.168,.036,.041],[2.199,.782,.389,.149,.016,.035]],11)
  for(let j=0;j<3;j++)beam([w(.697),.538-j*.036,-2.034-j*.05],[w(.932),.545-j*.036,-2.010-j*.05],.015,.014,17)
  for(let j=0;j<2;j++)beam([w(.43),.132+.076*j,-2.291+.022*j],[w(.98),.133+.065*j,-2.138+.022*j],.074,.026,12)
  beam([w(.474),.69,-.28],[w(.88),.799,-.493],.036,.036,12)
  shape([[.38,.868,.804,.056,.033,.033],[.47,.865,.825,.122,.054,.044],[.58,.88,.813,.058,.024,.034]],10)
  beam([w(.538),.703,1.059],[w(.56),.74,.09],.035,.038,12)
  beam([w(.28),1.042,.019],[w(.544),.65,-.529],.038,.034,10)
  beam([w(.34),1.008,.421],[w(.576),.651,.224],.031,.027,10)
  // Swan neck supports, end plates, brake lights.
  beam([w(.388),.54,1.942],[w(.388),.973,2.045],.058,.06,12)
  box([w(.388),.973,2.172],.043,.042,.259,12)
  box([w(1.018),.898,2.211],.029,.279,.478,12)
  box([w(1.036),.886,2.211],.008,.035,.447,10)
  box([w(.661),.58,2.293],.605,.096,.033,12)
  for(let i=0;i<2;i++)box([w(.66),.56+i*.045,2.313],.532,.017,.012,14)
  box([w(.68),.667,2.267],.545,.036,.033,10)
  box([w(.884),.235,2.25],.05,.29,.14,12)
  for(let j=0;j<3;j++)box([w(.542+.11*j),.38,2.286],.023,.184,.04,12)
 }
 return finish()
}
