(() => {
'use strict';
const icons={"sun": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2m7 1-1.6 1.6M22 12h-2m-1 7-1.6-1.6M12 22v-2m-7-1 1.6-1.6M2 12h2m1-7 1.6 1.6\"/></svg>", "moon": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20.8 14a9 9 0 0 1-10.7-10.8 9 9 0 1 0 10.7 10.9Z\"/></svg>", "stop": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"5\" y=\"5\" width=\"14\" height=\"14\" rx=\"1\" stroke=\"none\" fill=\"currentColor\"/></svg>", "play": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path fill=\"currentColor\" stroke=\"none\" d=\"M5 4.6c0-1.22 1.33-1.94 2.36-1.32L20.1 10.7a1.5 1.5 0 0 1 0 2.6L7.36 20.72C6.33 21.34 5 20.62 5 19.4z\"/></svg>", "pause": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path stroke-width=\"3.6\" d=\"M8.6 6v12M15.4 6v12\"/></svg>", "menu": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 8h18M3 16h18\"/></svg>", "close": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m5 5 14 14M19 5 5 19\"/></svg>", "replay": "<svg aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.72\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.2 9A8.3 8.3 0 1 1 4.7 16M4 4v5.6h5.7\"/></svg>"}, $=q=>document.querySelector(q), all=q=>Array.from(document.querySelectorAll(q));
const html=document.documentElement, M=PidanMotion, S=PidanScene, DS=DeskScenes;
const {cap,mix,smooth,out,range,reduce}=M;
const params=new URLSearchParams(location.search);
const en=()=>html.lang==='en',tx=(a,b)=>en()?b:a;
const mobile=()=>innerWidth<=740;
const works=[
 ['lumen','33','拖动舞台换视角','Drag to orbit','灯光预演。调一道光，换到侧席看看主唱有没有被挡住。','Relight the stage, then check the view from a side seat.'],
 ['apex','32','拖动切换追拍视角','Drag to change camera angle','赛车复盘。入弯快了 12 km/h，为什么出弯却慢了 16 km/h？','The car entered 12 km/h faster. Why did it exit 16 km/h slower?'],
 ['chroma','35','拖动画面对比调色','Drag to compare grades','电影调色。车窗、雨街、便利店，三种光线下匹配同一张脸的肤色。','Match the same face across three shots, from a rainy street to a brightly lit shop.'],
 ['veyra','26','拖动画面环顾山谷','Drag to look around','山地航拍。滚动穿过山谷，拖动环顾群峰，叠加等高线看地势。','Fly the valley, turn to look around and reveal the contours beneath the peaks.']
];
const samples=[
 ['chase','让两辆车跑过同一个弯，滚动时从低位跟拍升到俯拍，回滚能回到刚才的位置。','Follow two cars around a bend. Lift the camera as I scroll and reverse it when I scroll back.'],
 ['showroom','先看轮毂和车漆，再拉远看到整辆车。让访客横向拖动，观察棚灯反光怎么移动。','Pull back from the paintwork to reveal the entire car. Let me rotate it under the studio lights.'],
 ['concert','打开网页就是演出现场。灯光亮起后，镜头拉远，让我看到灯光控制台。','Open on a live stage. Bring the lights up and pull back to reveal the lighting desk.'],
 ['develop','让三张图像胶片一样走过画面，滚动切换焦点。选中一帧时，逐渐显出调色效果。','Run three stills through a filmstrip. Scroll to change focus and reveal the grade on the selected frame.'],
 ['ui','开场先看一天的订单变化，图表收进工作台。拖动到不同时间，数值跟着变化。','Open with a day of orders, dock the graph into the dashboard and update the reading as I scrub.']
];
const shots=all('.print'), switches=all('[data-work]'), hero=$('.bill'), pad=$('#drag'), intro=$('#introFilm');
const pieces=Array(4),timings=[13,14,10,39],pointer=[0,0,0,0],timeline=[0,.118,0,0],broken=[false,false,false,false];
let current=Math.max(0,works.findIndex(w=>w[0]===params.get('work'))),moving=!reduce.matches,front=true,capped=false;
let tick=0,then=0,drag=null,generation=0,duration=2600,introProgress=1,newest=null,nowLoading=null,toastTimer,storyState=0,focusLab=0;
const uid=(key,el,cn,eng)=>{el.dataset[key==='aria-label'?'label':'name']=cn+'|'+eng;el.setAttribute(key,tx(cn,eng));if(key==='aria-label')el.title=tx(cn,eng)};
function heading(button,what,cn,eng){
 if(button.dataset.picture!==what){button.innerHTML=icons[what];button.dataset.picture=what}
 uid('aria-label',button,cn,eng)
}
function notify(message){
 clearTimeout(toastTimer);const t=$('#toast');t.textContent=message;t.hidden=false;
 toastTimer=setTimeout(()=>{t.hidden=true},2700)
}
function store(key,value){try{sessionStorage.setItem(key,value)}catch{}}
function labelHero(){
 const [name,d,z,e,c,ec]=works[current];
 const key=name.toUpperCase(),fail=broken[current];
 $('#summary').textContent=tx(c,ec);
 $('#openWork span').textContent=tx('体验 '+key,'Try '+key);
 $('#openWork').href='work/'+name+'/index.html';
 $('#clipLabel').textContent=key+tx(' 实录',' demo');
 uid('aria-label',$('#filmClip'),'播放 '+key+' 操作实录','Play the '+key+' demo');
 $('#filmClip').dataset.film=name;$('#filmClip time').textContent='0:'+d;
 $('#cue').textContent=fail?tx('静态预览 · 可看演示','Still preview · See demo'):tx(z,e);
 $('.hint svg').style.display=fail?'none':'';
 pad.setAttribute('aria-disabled',String(fail));pad.tabIndex=fail?-1:0;
 $('#playPause').hidden=fail;
 uid('aria-label',pad,z,e);pauseLabel();
}
function pauseLabel(){heading($('#playPause'),moving?'pause':'play',moving?'暂停动态':'播放动态',moving?'Pause movement':'Play movement')}
function appearance(){
 const light=html.dataset.appearance==='light';heading($('#mode'),light?'moon':'sun',light?'切换深色':'切换浅色',light?'Use dark theme':'Use light theme');
 $('meta[name=theme-color]').content=light?'#fafaf9':'#0e0f12'
}
// One brief, different decisions. All examples are local and deterministic.
const formatChoices = {
 web:[
   ['先选想留的','Choose what stays'],
   ['访客最担心的是一次点错。让他在网页上试着留下照片、再撤销，第一次体验就回答这个问题。','People fear a mistake. Give them a chance to keep a photo and change their mind before they trust the app with their own pictures.'],
   ['用两张示例图做一个可交互的首屏。我能选中要留的照片，也能撤销。不要读取我的相册。','Build a working hero with two sample shots. Let me choose the one to keep and undo my choice. Leave my library untouched.']
 ],
 poster:[
   ['让人多看一秒','Make them look twice'],
   ['并排放两张极像的照片，让人自己发现太阳不见了。这个差别比一串功能词更能解释产品。','Two similar frames sit side by side. The missing sun gives the viewer a reason to look twice and to care about the choice.'],
   ['给相册工具做竖版招募海报。两张图里只有一张拍到了日出。让这处差别成为主视觉，缩成手机封面也能读清。','Design a portrait poster for a photo app. Only one of two shots captures the sun. Make that difference clear even in a small thumbnail.']
 ],
 slides:[
   ['把一次误选讲清楚','Show what recovery takes'],
   ['给团队提案，三页只走一遍真实操作。先看到损失，再决定撤销应该放在哪里。','Walk the team through one mistake in three slides. Once everyone sees what might be lost, they can decide where Undo belongs.'],
   ['把选错照片的过程拆成三页提案。每页只给一个关键状态，标出误选后能恢复的位置，保留可编辑标题。','Make a three-slide pitch about a mistaken choice. Show one state per slide, mark where recovery is possible and keep the headings editable.']
 ],
 film:[
   ['从犹豫的手指开始','Open on hesitation'],
   ['开场不讲原理。停顿给人时间想起自己的相册，再让观众跟着画面发现少了什么。','The pause gives viewers time to think of their own camera roll. Then the missing sunrise makes the stakes clear.'],
   ['写一份 8 秒短片分镜，用停顿、误选和恢复三个镜头讲清怕删错的心情。写出景别、时长和字幕，先给提案。','Write an eight-second storyboard. Use a pause, a mistake and a recovery. Give each shot a framing, duration and caption. Return the treatment only.']
 ],
 review:[
   ['一个按钮，两个理解','One label, two meanings'],
   ['请第一次使用的人指出点完后留下哪张。若回答不一致，就把动作改成「保留 A」，紧接着显示结果和撤销。','Ask a first-time user which photo will remain. If answers differ, change the button to “Keep A” and put Undo next to the result.'],
   ['请评审这张截图。用户如何判断勾选的是想保留还是要删除的照片？给出一处最小改动和验证办法，保留现有风格。','Review my screenshot. Does selecting a photo keep or delete it? Suggest one small change and a way to test it. Keep the current style.']
 ]
};
let format='web',keep='',copyDelay;
function showChoice() {
 const pair=$('.explore-ui');
 pair.dataset.keep=keep;
 $('#photoMsg').textContent=keep ? tx('保留 '+keep+'，另一张移至待整理','Keeping '+keep+'. The other is set aside.') : tx('用示例图试试，点选任意一张','Sample photos only. Try either shot.');
 $('#recoverPic').hidden=!keep;
 for(const b of all('[data-photo]'))b.setAttribute('aria-pressed',String(b.dataset.photo===keep));
}
function showFormat(){
 clearTimeout(copyDelay);
 for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===format));
 for(const p of all('[data-sheet]'))p.hidden=p.dataset.sheet!==format;
 const data=formatChoices[format];
 ['decision','reason','brief-text'].forEach((id,i)=>{ $('#'+id).textContent=tx(...data[i]) });
 $('#copy-brief').textContent=tx('复制这段需求','Copy request');
 showChoice();
}
for(const b of all('[data-mode]')) b.onclick=()=>{format=b.dataset.mode;showFormat()};
for(const b of all('[data-photo]')) b.onclick=()=>{keep=b.dataset.photo;showChoice()};
$('#recoverPic').onclick=()=>{const target=$('[data-photo="'+keep+'"]');keep='';showChoice();target?.focus({preventScroll:true})};
$('#copy-brief').onclick=async function(){
 clearTimeout(copyDelay);
 const text=$('#brief-text');
 try{
  await navigator.clipboard.writeText(text.textContent);
  this.textContent=tx('已复制','Copied');
 }catch{
  const r=document.createRange();r.selectNodeContents(text);
  getSelection().removeAllRanges();getSelection().addRange(r);
  this.textContent=tx('已选中，请复制','Selected. Copy the text.');
 }
 copyDelay=setTimeout(()=>{this.textContent=tx('复制这段需求','Copy request')},2200);
};


function language(){
 showFormat();
 document.title=tx('皮蛋设计专家 · Pidan Design Expert','Pidan Design Expert · Design, refine and review with AI');
 for(const el of all('[data-en]')){if(!el.dataset.cn)el.dataset.cn=el.textContent;el.textContent=tx(el.dataset.cn,el.dataset.en)}
 for(const el of all('[data-label]')){
   const v=tx(...el.dataset.label.split('|'));el.setAttribute('aria-label',v);if(el.tagName==='BUTTON')el.title=v
 }
 $('#locale').textContent=tx('EN','中');
 appearance();labelHero();describeTool();describeStudy();describeFilm();
}
function togglemenu(open){
 const target=$('#menuPanel');target.hidden=!open;$('#menu').setAttribute('aria-expanded',String(open));
 heading($('#menu'),open?'close':'menu',open?'收起菜单':'导航菜单',open?'Close menu':'Navigation')
}
$('#mode').onclick=()=>{html.dataset.appearance=html.dataset.appearance==='dark'?'light':'dark';store('pe-mode',html.dataset.appearance);appearance()}
$('#locale').onclick=()=>{html.lang=en()?'zh-CN':'en';store('pe-lang',html.lang);language()}
$('#menu').onclick=()=>togglemenu($('#menuPanel').hidden);
document.addEventListener('click',e=>{if(!e.composedPath().includes($('#menu'))&&!$('#menuPanel').hidden)togglemenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#menuPanel').hidden){togglemenu(false);$('#menu').focus()}});
for (const anchor of all('a[href="#projects"]'))anchor.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  if(location.hash!=='#projects')try{history.pushState(null,'','#projects')}catch{}
  showProjects(reduce.matches?'instant':'smooth',true)
});
function showProjects(behavior,focus=false){
 const block=$('#projects').getBoundingClientRect();
 const mast=$('.mast').offsetHeight;
 // Keep the entire stage on screen when the four links already fit.
 // In landscape, align the links just below the fixed navigation.
 const start=block.top+scrollY, end=start+block.height;
 const above=start-mast-12;
 const target=end+12<=innerHeight ? 0 : innerHeight<=510 ? above : Math.min(above,end+24-innerHeight);
 scrollTo({top:Math.max(0,target),behavior});
 if(focus)switches[current].focus({preventScroll:true})
}
function makeRenderer(i){
 if(pieces[i])return pieces[i].promise;
 const el=document.createElement('canvas');el.setAttribute('aria-hidden','true');shots[i].append(el);
 const state=pieces[i]={el,instance:null};el.dataset.scene='loading';
 state.promise=DS.make(i,el,{pixels:mobile()?730000:1610000,status:s=>{
    broken[i]=['error','lost','unavailable'].includes(s);if(i===current)labelHero()
 }}).then(fn=>{
   state.instance=fn;
   if(i===current){paint();wake()}
 }).catch(()=>{broken[i]=true;el.dataset.scene='unavailable';if(current===i)labelHero()});
 return state.promise
}
function paint(){
 const part=pieces[current];if(!part?.instance||broken[current])return
 const box=part.el;
 const w=box.clientWidth/Math.max(1,box.clientHeight),state=DS.pose(current,timeline[current],pointer[current],w);
 if(current===0&&introProgress<1){
   const t=introProgress,p=smooth(t,.22,1);
   const start=M.stageState(.149+.602*p);
   const target=state;
   for(const k of ['yaw','zoom','angle','pitch','roll','hue','level','led','rig','time'])if(start[k]!=null)state[k]=mix(start[k],target[k]??1,smooth(t,.62,1));
   state.zoom+=.28*(1-p)
 }
 if(current===2)state.wipe=pointer[2]!==0?cap(.36+pointer[2]):state.wipe;
 part.instance.draw(state);
 const fraction=current===2?state.wipe:.5+pointer[current]/1.6
 const old=pad.getAttribute('aria-valuenow'),n=String(Math.round(cap(fraction)*100));
 if(old!==n)pad.setAttribute('aria-valuenow',n);
}
function eligible(){
 return !document.hidden&&front&&!$('#cinema').open&&introProgress>=1&&!broken[current]&&moving&&!drag
}
function animate(t){
 tick=0;if(!eligible()){then=0;return}
 const dt=then?Math.min(.086,(t-then)/1000):0;
 if(then&&dt<.023){wake();return}
 then=t;
 if(current===1||current===3){
  const key=current===1?13:33,limit=current===1?.968:.956
  const f=timeline[current],delta=Math.acos(Math.min(1,Math.max(-1,1-f*2/limit)))
  const phase=(shots[current].dataset.way==='back'?Math.PI*2-delta:delta)+dt*Math.PI/key;
  timeline[current]=limit*(.5-.5*Math.cos(phase));
  shots[current].dataset.way=Math.sin(phase)<0?'back':'forth'
 }else timeline[current]=(timeline[current]+dt/timings[current])%1;
 paint();wake()
}
function wake(){if(eligible()&&!tick)tick=requestAnimationFrame(animate)}
function flip(value){
 moving=value;then=0;
 if(current===2&&value){timeline[2]=Math.asin(Math.max(-1,Math.min(1,pointer[2]/.265)))/(Math.PI*2);pointer[2]=0}
 pauseLabel();wake()
}
$('#playPause').onclick=()=>flip(!moving)
function choose(i,play=true){
 const old=current;
 current=i;const version=++generation;
 switches.forEach((n,j)=>n.toggleAttribute('data-preview',j===i))
 shots.forEach((n,j)=>{n.getAnimations().forEach(f=>f.cancel());n.style.zIndex='';n.classList.toggle('selected',j===i)})
 hero.dataset.show=works[i][0];
 then=0;labelHero();makeRenderer(i);paint();
 if(play&&old!==i&&!reduce.matches){
   const sign=i>old?1:-1;
   const from=sign>0?'inset(0 0 0 100%)':'inset(0 100% 0 0)'
   const last=shots[old],next=shots[i];last.classList.add('selected');next.style.zIndex='1';
   const spin={duration:835,easing:'cubic-bezier(.16,.72,.16,1)',fill:'both'}
   last.animate([{transform:'scale(1)'},{transform:'translate3d('+(-sign*17)+'%,0,0) scale(.93)',opacity:.3}],spin)
   const f=next.animate([{clipPath:from,transform:'translate3d('+(sign*9)+'%,0,0) scale(1.19)'},{clipPath:'inset(0)',transform:'none'}],spin);
   f.onfinish=()=>{if(generation===version){last.classList.remove('selected');next.style.zIndex='';last.getAnimations().forEach(a=>a.cancel());f.cancel()}}
 }
 wake()
}
$('#previousWork').onclick=()=>choose((current+works.length-1)%works.length);
$('#nextWork').onclick=()=>choose((current+1)%works.length);
switches.forEach((b,i)=>{
 b.onkeydown=e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault()
  const j=e.key==='Home'?0:e.key==='End'?works.length-1:(i+(e.key==='ArrowRight'?1:works.length-1))%works.length;switches[j].focus();choose(j)}
})
function changeAngle(value){
 if(broken[current])return
 pointer[current]=current===2?cap(value+.36)-.36:Math.min(.8,Math.max(-.8,value));
 if(current===2)flip(false);paint()
}
pad.onpointerdown=e=>{
 if(e.button!==0||drag||broken[current])return;
 drag={x:e.clientX,start:current===2?Number(pad.getAttribute('aria-valuenow'))/100-.36:pointer[current],id:e.pointerId};pad.setPointerCapture(e.pointerId)
}
pad.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return
 const mult=current===2?1:1.44;
 changeAngle(drag.start+mult*(e.clientX-drag.x)/pad.clientWidth)
}
pad.onpointercancel=pad.onlostpointercapture=pad.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;drag=null;then=0;wake()}
pad.onkeydown=e=>{
 if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault();changeAngle(e.key==='Home'?-1:e.key==='End'?1:pointer[current]+(['ArrowLeft','ArrowDown'].includes(e.key)?-.08:.08))
}
const introCuts=all('.intro-film i');
function prologue(t){
 introProgress=t;const q=smooth(t,.17,.86),active=t<1;
 intro.style.visibility=active?'visible':'hidden';
 M.put($('.openingName'),{opacity:1-smooth(t,.18,.42),transform:'scale('+(1+.66*t)+')'});
 introCuts.forEach((node,i)=>{
    const u=out(t,.23+i*.053,.88+i*.038)
    const drift=(1-out(t,.0,.34))*(i%2?7:-7)
    M.put(node,{transform:'translate3d(0,'+(i%2?1:-1)*(u*102+drift)+'%,0)'})
 })
 M.assemble(range(t,.34,.94),[[$('.intro h1 span'),-18,68,-5,1.3],[$('.intro h1 em'),40,41,10,1.44],[$('.promise'),0,118,0,1],[$('.introActions'),0,92,0,1]],.088)
 M.put($('.field'),{transform:t===1?'':'translate3d('+((1-q)*-17)+'%,0,0) scale('+(1+.34*(1-q))+')'})
 M.put($('.caption'),{opacity:smooth(t,.62,1)})
 paint();if(!active)wake()
}

/* The design study has one venue and one set of seats throughout. */
const chapters=M.book({top:()=>$('.mast').offsetHeight}),venue=S.seating();
const ideas=all('.thought > div'),stops=all('.steps button'),desk=$('#labStage'),probe=$('#screenRange'),bar=$('#tone');
let rig,brokenRig=false,action=0,rigTime=1.74,focusIndex=0,moveId=0,ratio=0,working=false,studyVisible=false;
function planLabel(){
 const step=Number(probe.value),fx=step/515,occ=venue.test(fx),currentSeat=occ.blocked[venue.at(5,11)]
 $('#reading').textContent=String(occ.count)
 $('#distance').textContent=(step/100).toFixed(2)+' m'
 $('#solve span').textContent=step===515?tx('还原侧屏','Restore screen'):tx('试试建议位置','Try a new position');
 const text=currentSeat?tx('大屏正好挡住了主唱。把侧屏往后移，留在同一个座位看变化。','The screen blocks the performer. Move it back to check this same seat again.'):
 occ.count===0?tx('主唱出现了。这个模拟看台的 253 个座位，现在都能看到舞台中央。','The performer is visible. All 253 seats in this simulated section now have a clear sight line to centre stage.'):
 tx('F12 已经能看到主唱。继续后移侧屏，看看其他座位。','F12 has a clear view. Move the screen farther back to check the rest of the section.');
 if($('#seatText').textContent!==text)$('#seatText').textContent=text;
 const url=focusIndex<2?'media/lumen.webp':'media/seat'+(currentSeat?0:1)+'.webp'
 if($('#benchStill').getAttribute('src')!==url)$('#benchStill').src=url;
}
function describeStudy(){
 ideas.forEach((a,i)=>a.hidden=focusIndex!==i);
 stops.forEach((b,i)=>b.setAttribute('aria-pressed',String(focusIndex===i)));
 desk.dataset.step=String(focusIndex);
 $('.lamp').hidden=focusIndex!==1;$('.seat').hidden=focusIndex!==2;
 $('.cueName').textContent=focusIndex===2?tx('右侧看台','Right stand'):tx('舞台预演','Preview')
 $('#deskError').hidden=!brokenRig;
 all('.desk input,.desk button').forEach(x=>x.disabled=brokenRig);
 planLabel()
}
function displayStudy(){
 if(!studyVisible)return
 if(!rig){
  rig=S.stage($('#bench'),{pixels:1250000,observe:true,status:s=>{
    brokenRig=s!=='ready';describeStudy();
    if(!brokenRig)requestAnimationFrame(()=>{if(rig)displayStudy()})
  }})
 }
 if(brokenRig)return
 const x=ratio,q=smooth(x,0,.49),z=smooth(x,.535,.992)
 const key=+bar.value,heat=key+(215-key)*z
 const cam={
  progress:mix(rigTime/16,5.34/16,z),time:mix(rigTime,5.34,z),hue:heat,angle:34+19*z,view:z,
  yaw:-.16*(1-q),pitch:.12*(1-q),roll:0,zoom:1.16-.13*q+.4*z,
  seatEye:z>=.9999?venue.seats[venue.at(5,11)].eye:null,
  led:1,rig:1+.11*z,haze:1-.954*z,fix:z*(Number(probe.value)/515)
 }
 $('#labStage').style.setProperty('--tone',String(key));rig.draw(cam)
}
let glide=0,glideEnd=null;
function applyStudy(t,i,g){
 const compact=innerWidth<800||innerHeight<680
 const v=g.quiet||g.manual||compact?i/2:t
 studyVisible=g.visible||g.manual;
 if(glide&&Math.abs(v-glideEnd)<.004&&!g.quiet)return
 cancelAnimationFrame(glide);glide=0
 const from=ratio
 if(g.manual&&!g.quiet&&Math.abs(v-ratio)>.06){
   glideEnd=v;
   const start=performance.now(),span=460+Math.abs(v-ratio)*340;
   const fn=now=>{
     const a=reduce.matches?1:cap((now-start)/span);
     const x=mix(from,v,smooth(a,0,1))
     showStudyFrame(x,Math.round(x*2));
     if(a<1)glide=requestAnimationFrame(fn);else glide=0
   }
   glide=requestAnimationFrame(fn);return
 }
 showStudyFrame(v,i)
}
function showStudyFrame(v,i){
 ratio=v;
 const n=focusIndex;focusIndex=i
 if(i!==n){cancelAnimationFrame(moveId);describeStudy()}
 const level=smooth(v,.005,.48)
 desk.style.setProperty('--dock',String(level));
 const target=$('#deskTarget'), frame=$('.liveWindow');
 const d=desk.getBoundingClientRect(),r=target.getBoundingClientRect()
 desk.style.setProperty('--tag-top',(r.top-d.top+(innerWidth<741?9:14))+'px');
 const left=mix(0,r.left-d.left,level),top=mix(0,r.top-d.top,level);
 const width=mix(d.width,r.width,level),height=mix(d.height,r.height,level);
 const scaleX=width/d.width,scaleY=height/d.height
 M.put(frame,{transform:'translate3d('+left+'px,'+top+'px,0) scale('+scaleX+','+scaleY+')'})
 const ratioFix=scaleY/Math.max(.1,scaleX);
 M.put($('#bench'),{transform:'scaleX('+Math.max(1,ratioFix)+') scaleY('+Math.max(1,1/ratioFix)+')'})
 M.put($('#benchStill'),{transform:$('#bench').style.transform});
 displayStudy()
}
const story=M.track($('#sequence'),{book:chapters,frames:stops,pin:$('.anchor'),desktop:()=>innerWidth>=800&&innerHeight>=680,
 select:i=>{},draw:applyStudy})
for(const [i,b] of stops.entries()){
 b.addEventListener('click',()=>{
  if(innerWidth>=800&&innerHeight>=680&&!reduce.matches){
    const a=story.axis.bounds;
    if(a)scrollTo({top:a.y-$('.mast').offsetHeight+(a.h-a.fixed)*i/2,behavior:'instant'})
  }
 })
}
function tint(value){
 bar.value=value;
 all('.swatches button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.angle===+value)));
 displayStudy()
}
bar.addEventListener('input',()=>tint(bar.value))
all('.swatches button').forEach(b=>b.onclick=()=>tint(+b.dataset.angle))
function slide(value){
 probe.value=String(Math.round(value))
 planLabel();displayStudy()
}
probe.addEventListener('input',()=>{cancelAnimationFrame(moveId);slide(+probe.value)})
$('#solve').onclick=()=>{
 cancelAnimationFrame(moveId)
 const a=+probe.value,b=a===515?0:515,time=performance.now();
 const adjust=now=>{
  const f=reduce.matches?1:smooth((now-time)/720)
  slide(mix(a,b,f));if(f<1)moveId=requestAnimationFrame(adjust)
 }
 moveId=requestAnimationFrame(adjust)
}
chapters.enter($('.foreword'),all('.foreword>*'),{distance:62,from:.96,to:.67,once:false});
chapters.enter($('.sectionTitle'),all('.sectionTitle>*'),{distance:62,once:false});
chapters.enter($('.installArea'),all('.endTitle>*'),{distance:59,from:.95,to:.7});
/* Reusable examples, each built from a clean installation. */
const tabButtons=all('.effect')
let demoBody=null;
function describeTool(){
 const [k,zh,eng]=samples[focusLab];
 $('#example').textContent=tx(zh,eng);$('#launchDemo').href='lab/'+k+'.html';
 const target=$('#demoStill img');const next='media/'+k+'-lab.webp';if(target.getAttribute('src')!==next)target.src=next;
 tabButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(focusLab===i)));
 $('#resetDemo').hidden=!demoBody;
}
function closeDemo(){
 if(demoBody)demoBody.remove();demoBody=null;
 $('.frame').hidden=true;$('#demoStill').hidden=false;$('#stopDemo').hidden=true;describeTool()
}
function embed(){
 closeDemo();
 const [k]=samples[focusLab],box=$('.frame')
 const f=document.createElement('iframe');
 f.title=tabButtons[focusLab].innerText
 f.setAttribute('src','lab/'+k+'.html')
 f.setAttribute('loading','eager');
 box.hidden=false;$('#demoStill').hidden=true;$('#stopDemo').hidden=false;$('#resetDemo').hidden=false;
 box.replaceChildren(f);demoBody=f
}
$('#runDemo').onclick=embed
$('#stopDemo').onclick=()=>{closeDemo();$('#runDemo').focus({preventScroll:true})}
$('#resetDemo').onclick=embed;
function revealTab(i){
 const strip=$('#toolTabs'),target=tabButtons[i]
 if(strip.scrollWidth>strip.clientWidth+1){
  const start=target.getBoundingClientRect().left-strip.getBoundingClientRect().left+strip.scrollLeft
  strip.scrollTo({left:start-(strip.clientWidth-target.clientWidth)/2,behavior:reduce.matches?'instant':'smooth'})
 }
}
tabButtons.forEach((b,i)=>{b.onclick=()=>{const was=Boolean(demoBody);focusLab=i;closeDemo();revealTab(i);if(was)embed()}});
$('#copy').onclick=async()=>{
 const t=$('#example').textContent
 try{
  await navigator.clipboard.writeText(t);notify(tx('已复制需求','Request copied'));return
 }catch{}
 const r=document.createRange(),s=window.getSelection();r.selectNodeContents($('#example'));s.removeAllRanges();s.addRange(r);
 let ok=false;try{ok=document.execCommand('copy')}catch{}
 if(ok)s.removeAllRanges()
 notify(ok?tx('已复制需求','Request copied'):tx('文字已选中，请复制','Text selected. Copy to continue.'))
}
/* Play actual footage, with an exit to the corresponding working website. */
const theater=$('#cinema'), movie=$('#movie');
let movieTitle='',sequence=-1,shot='',filmRoute='';
function describeFilm(){
 if(!movieTitle)return;
 const isReel=movieTitle==='reel';
 $('#movieName').textContent=(sequence>=0?(sequence+1)+' / 4　':'')+(isReel?tx('Design Expert　精选','Design Expert　Highlights'):movieTitle.toUpperCase()+'　'+tx('操作演示','Walkthrough'));
 $('#playlist span').textContent=sequence>=0?tx('下一部','Next film'):tx('四部连播','Play all four');
 const url=movie.currentTime||0,section=isReel?(url<322/30?'apex':url<568/30?'lumen':'chroma'):movieTitle
 const part=$('#tryNow');if(shot!==section||part.lang!==html.lang){
    shot=section;part.lang=html.lang;part.href='work/'+section+'/index.html';
    $('#tryNow span').textContent=tx('体验 ','Explore ')+section.toUpperCase()
 }
}
function cueFilm(key,seq=-1){
 if(!['reel',...DS.plates].includes(key))return;
 filmRoute=location.hash;movieTitle=key;sequence=seq;shot='';movie.pause();
 movie.src='films/'+key+'.mp4';movie.setAttribute('aria-label',key);
 $('#errorText').hidden=true;movie.hidden=false;
 $('#saveFilm').href=movie.getAttribute('src');
 if(!theater.open){theater.showModal();html.classList.add('playing')}
 describeFilm();movie.play().catch(e=>{if(e.name!=='AbortError'&&!movie.error)movie.controls=true})
}
function nextFilm(){const j=(sequence+1)%4;cueFilm(works[j][0],j)}
movie.ontimeupdate=describeFilm;movie.onseeked=describeFilm;
movie.addEventListener('ended',()=>{if(sequence>=0&&sequence<3)nextFilm();else{sequence=-1;describeFilm()}})
movie.onerror=()=>{if(!movie.hasAttribute('src'))return;movie.hidden=true;$('#errorText').hidden=false;sequence=-1;describeFilm()}
for(const b of all('button[data-film]'))b.onclick=()=>cueFilm(b.dataset.film)
$('#playlist').onclick=nextFilm
$('#closeFilm').onclick=()=>theater.close()
theater.onclick=e=>{if(e.target!==theater)return;const box=theater.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)theater.close()}
theater.onclose=()=>{
 if(theater.open)return;
 movie.pause();movie.removeAttribute('src');movie.load();sequence=-1;movieTitle='';html.classList.remove('playing');then=0;wake();
 if(location.hash===filmRoute&&/^#film-/.test(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function hashRoute(){
 const flag=location.hash.slice(1)
 if(flag.startsWith('film-')){const name=flag.slice(5);if(name==='all'){sequence=-1;nextFilm()}else cueFilm(name)}
 else if(flag==='projects'){
  showProjects('instant')
 }
 else if(flag==='seat'){
  $('#sequence').scrollIntoView({block:'start',behavior:'instant'})
  chapters.sample(false,true)
  story.choose(2,{scroll:innerWidth>=800&&innerHeight>=680&&!reduce.matches})
 }
 else if(flag.startsWith('tool-')){
  const n=samples.findIndex(v=>v[0]===flag.slice(5))
  if(n>=0){focusLab=n;closeDemo();$('#tools').scrollIntoView({behavior:'instant'});revealTab(n)}
 }
}
addEventListener('hashchange',hashRoute)
const px=new IntersectionObserver(([e])=>{front=e.isIntersecting;then=0;if(front){paint();wake()}})
px.observe($('.theatre'))
const navLinks=all('.mast .wrap nav a')
const anchors=[hero,$('#brief'),$('#study'),$('#tools'),$('#install')]
let navFrame=0
function updateNav(){
 navFrame=0;
 const probe=Math.min(innerHeight*.42,360)
 const found=anchors.find(n=>n.getBoundingClientRect().bottom>probe)
 navLinks.forEach((b,i)=>{
  if(anchors[i]===found){if(!b.hasAttribute('aria-current'))b.setAttribute('aria-current','location')}
  else if(b.hasAttribute('aria-current'))b.removeAttribute('aria-current')
 })
}
function queueNav(){if(!navFrame)navFrame=requestAnimationFrame(updateNav)}
addEventListener('scroll',queueNav,{passive:true})
addEventListener('resize',queueNav)
updateNav()
document.addEventListener('visibilitychange',()=>{then=0;if(!document.hidden)wake()})
window.addEventListener('pageshow',()=>{then=0;paint();wake()})
window.addEventListener('pagehide',()=>{movie.pause()})
let resize;
addEventListener('resize',()=>{if(innerWidth>905&&!$('#menuPanel').hidden)togglemenu(false);cancelAnimationFrame(resize);resize=requestAnimationFrame(()=>{paint();chapters.sample(false,true)})})
reduce.addEventListener('change',()=>{flip(!reduce.matches);chapters.sample(false,true)})
choose(current,false);language();tint(27);chapters.sample(false,true);
const playIntro=M.opening({root:hero,duration:duration,render:prologue,button:$('#replay'),autoplay:!params.has('work')&&!location.hash,
 action:active=>heading($('#replay'),active?'close':'replay',active?'跳过开场':'重播开场',active?'Skip intro':'Replay intro')});
$('#again').onclick=()=>{window.scrollTo({top:0,behavior:'instant'});playIntro.replay()}
$('#replay').addEventListener('click',()=>{if(scrollY>20)window.scrollTo({top:0,behavior:'instant'})},true)
hashRoute()
if(location.hash==='#projects'&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'){
 window.addEventListener('load',()=>{if(location.hash==='#projects')showProjects('instant')},{once:true})
}
})();
