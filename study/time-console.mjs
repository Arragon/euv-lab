import {adjacent,matchedGate} from '../connect/shot.mjs'
import {stamp,timeOf} from '../connect/protocol.mjs'
const $=s=>document.querySelector(s)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const icon=d=>'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="'+d+'"/></svg>'
const play=icon('M6 4v16l14-8Z'),stop=icon('M5 4h5v16H5zm9 0h5v16h-5z')
const step=icon('M4 5v14l11-7zm12 0v14h2V5z'),jump=icon('M2 5v14l10-7zm10 0v14l10-7z')
const get=(k,d)=>{
 try{
  const v=JSON.parse(localStorage.getItem('euv8.'+k))
  if(typeof d==='boolean')return typeof v==='boolean'?v:d
  if(Array.isArray(v))return v.filter(m=>m&&typeof m.a==='string'&&typeof m.b==='string'&&[m.seq,m.x,m.y].every(Number.isSafeInteger))
 }catch{}
 return d
}
export function floating(panel,toggle){
 const grip=panel.querySelector('.barGrip'),pin=panel.querySelector('.barPin')
 let fixed=!!get(panel.id,false),drag
 function place(x,y){
  panel.style.left=clamp(x,6,innerWidth-panel.offsetWidth-6)+'px'
  panel.style.top=clamp(y,6,innerHeight-panel.offsetHeight-6)+'px'
 }
 function show(open,focus=false){
  panel.classList.toggle('opened',open);toggle.setAttribute('aria-expanded',open)
  if(open){panel.dispatchEvent(new Event('reveal'));const r=panel.getBoundingClientRect();place(r.left,r.top)}
  if(focus)(open?grip:toggle).focus({preventScroll:true})
 }
 toggle.onclick=e=>show(!panel.classList.contains('opened'),!e.detail)
 toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false')
 panel.querySelector('.barClose').onclick=()=>show(false,true)
 function mark(){
  pin.setAttribute('aria-pressed',fixed);pin.textContent=fixed?'已固定':'固定'
  pin.title=fixed?'解除固定，点击外部自动收起':'固定窗口，操作其他面板时保持展开'
 }
 pin.onclick=()=>{fixed=!fixed;mark();try{localStorage.setItem('euv8.'+panel.id,fixed)}catch{}}
 mark()
 grip.onpointerdown=e=>{if(e.button!==0)return;drag=[e.clientX-panel.offsetLeft,e.clientY-panel.offsetTop];grip.setPointerCapture(e.pointerId)}
 grip.onpointermove=e=>{if(drag&&grip.hasPointerCapture(e.pointerId))place(e.clientX-drag[0],e.clientY-drag[1])}
 grip.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();place(panel.offsetLeft+({ArrowLeft:-16,ArrowRight:16}[e.key]||0),panel.offsetTop+({ArrowUp:-16,ArrowDown:16}[e.key]||0))}}
 grip.ondblclick=()=>{panel.style.left=panel.style.top=''}
 document.addEventListener('pointerdown',e=>{
  if(!fixed&&!panel.contains(e.target)&&!toggle.contains(e.target)&&!e.target.closest('dialog')&&!(panel.id==='dataBar'&&e.target.closest('#mini')))show(false)
 },true)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&panel.offsetWidth&&!$('dialog[open]')&&(panel.contains(e.target)||toggle===e.target||!fixed)){
   e.preventDefault();e.stopImmediatePropagation();show(false,true)
  }
 },true)
 const fit=()=>{if(panel.offsetWidth&&panel.style.left)place(panel.offsetLeft,panel.offsetTop)}
 new ResizeObserver(fit).observe(panel);window.addEventListener('resize',fit)
 return show
}
export function transport(read,seek,movie,activate,hold){
 const panel=$('#dataBar')
 panel.classList.add('floatTool')
 panel.setAttribute('role','region');panel.setAttribute('aria-label','记录时间轴')
 panel.insertAdjacentHTML('afterbegin',`
 <div class="barHead"><button class="barGrip" title="拖动或按方向键移动，双击复位">⠿　记录时间轴　·　UTC</button><div id="clockStatus"></div><button class="barPin"></button><button class="barClose" aria-label="收起时间轴">收起</button></div>
 <div id="timeScope" class="barRow"><button id="utcScope">工况记录 · UTC</button><button id="nsScope">打靶循环 · ns</button><span id="eventOrigin"></span></div>
 <div id="shotPane">
 <div class="barRow"><b id="shotPhase"></b><select id="quickSpeed" aria-label="单发速度"></select><select id="quickBasis" aria-label="单发刻度"></select><label class="timeField">PP <input id="quickNS" type="number" step="any" aria-label="PP 相对时间，纳秒"> ns</label></div>
 <input type="range" id="quickRail" min="0" max="100000" aria-label="打靶时间，PP 为零">
 <div id="quickMarks"></div>
 </div>
 <div id="runTools" class="barRow"></div>
 <div id="rangePane">
 <form id="timeFilter" class="barRow"><input id="since" type="datetime-local" required step=".001" aria-label="起始时间 UTC"><span>至</span><input id="until" type="datetime-local" required step=".001" aria-label="结束时间 UTC"><button class="primary">应用</button></form>
 <div class="barRow" id="quickRanges"><button id="allFrames">全部</button><button data-secs="5">末 5 秒</button><button data-secs="60">末 1 分</button><button data-secs="3600">末 1 时</button><button id="zoomBack" aria-label="撤销时间范围">撤销</button><button id="zoomOut" aria-label="缩小时间轴">−</button><button id="zoomIn" aria-label="放大时间轴">＋</button></div>
 <canvas id="track" width="1056" height="132" aria-label="IF 功率趋势，单击定位，横拖缩放，滚轮缩放"></canvas>
 <div id="scaleLabels"></div><div id="cursorStrip" class="barRow"></div>
 <div id="cursorInfo" class="barRow"></div>
 <div class="barRow"><button id="starTime" title="保存当前范围和游标">☆ 收藏</button><select id="timeMarks" aria-label="最近使用和收藏的时间"></select><button id="removeTime">移除</button></div></div>
 <div id="rangeError" role="alert"></div><div id="ioFacts" class="barRow"></div><div class="barRow" id="ioOps"></div>`)
 $('.benchHeader .actions').insertAdjacentHTML('beforeend','<div id="mini" role="group" aria-label="记录快速控制"><button id="clockOpen" title="展开记录时间轴"></button><button id="back10" aria-label="快退十帧"></button><button id="next10" aria-label="快进十帧"></button></div>')
 $('header').insertAdjacentHTML('afterbegin','<div id="topContext"></div>')
 $('#topContext').append($('#home'),$('#mini'))
 $('header nav').append($('#scenarios'),$('#reset'))
 const move=(id,items)=>items.split(' ').forEach(k=>$('#'+id).append($('#'+k)))
 move('mini','past recordPlay future next10');move('clockStatus','connState')
 move('runTools','historyList historyOpen liveStop catchUp recordSave')
 move('cursorStrip','recordRail frameNumber recordRate')
 move('cursorInfo','stamp frameGate')
 move('ioFacts','origin sourceValues');move('ioOps','rxToggle fork finishRecord retryModel')
 $('#ioRail').remove();$('.ioTop').remove()
 const open=floating(panel,$('#clockOpen'))
 const track=$('#track'),marks=$('#timeMarks'),since=$('#since'),until=$('#until')
 let run,range,undo=[],cache='',edit=false,anchor=null,recent=get('recent',[]),stars=get('stars',[])
 const warn=s=>$('#rangeError').textContent=s
 const at=i=>timeOf(run,run.frames[i])
 const nz=i=>stamp(at(i)),field=i=>nz(i).slice(0,23).replace(' ','T')
 function bounds(){
  const r=read().run
  if(r!==run){run=r;range=null;undo=[];cache='';edit=false;warn('');list()}
  const n=run?.frames.length||0
  if(!range||!n)return [0,Math.max(0,n-1)]
  return [run.frames.indexOf(range[0]),run.frames.indexOf(range[1])]
 }
 function list(){
  marks.replaceChildren(new Option('最近使用与收藏 · 本段记录',''))
  for(const [name,items] of [['收藏',stars],['最近',recent]])items.forEach((m,i)=>{
   if(m.id===run?.id)marks.add(new Option(name+'  '+m.a.slice(5,19)+' – '+m.b.slice(5,19)+'  ·  #'+m.seq,name+i))
  })
  $('#removeTime').disabled=true
 }
 function store(){
  list()
  try{localStorage.setItem('euv8.recent',JSON.stringify(recent));localStorage.setItem('euv8.stars',JSON.stringify(stars))}catch{warn('浏览器禁止存储，收藏仅在本页有效')}
 }
 function remember(star){
  const [a,b]=bounds(),m={id:run.id,a:nz(a),b:nz(b),seq:read().selected.seq,x:run.frames[a].seq,y:run.frames[b].seq}
  const items=star?stars:recent
  const j=items.findIndex(t=>JSON.stringify(t)===JSON.stringify(m))
  if(j>=0)items.splice(j,1)
  items.unshift(m);items.length=Math.min(star?200:60,items.length)
  store()
 }
 const index=()=>run.frames.indexOf(read().selected)
 function set(a,b,i=index(),push=true){
  if(a<0||b<a||b>=run.frames.length){warn('此范围没有采样，请检查起止时间（UTC）');return}
  if(push){undo.push(range);if(undo.length>30)undo.shift()}
  range=[run.frames[a],run.frames[b]];warn('');edit=false;cache=''
  seek(clamp(i,a,b));remember(false)
 }
 function reset(){range=null;edit=false;cache='';warn('')}
 $('#allFrames').onclick=()=>set(0,run.frames.length-1)
 $('#zoomBack').onclick=()=>{const r=undo.pop();set(r?run.frames.indexOf(r[0]):0,r?run.frames.indexOf(r[1]):run.frames.length-1,index(),false)}
 $('#starTime').onclick=()=>{warn('');remember(true);marks.selectedIndex=1;$('#removeTime').disabled=false}
 marks.onchange=()=>{
  const key=marks.value;if(!key)return
  const m=(key.startsWith('收藏')?stars:recent)[+key.slice(2)],idx=n=>run.frames.findIndex(f=>f.seq===n)
  set(idx(m.x),idx(m.y),idx(m.seq));marks.value=key.startsWith('收藏')?key:'最近0';$('#removeTime').disabled=false
 }
 $('#removeTime').onclick=()=>{if(marks.value){(marks.value.startsWith('收藏')?stars:recent).splice(+marks.value.slice(2),1);store()}}
 function byTime(a,b){
  const i=run.frames.findIndex((f,k)=>at(k)>=a),j=run.frames.findLastIndex((f,k)=>at(k)<=b)
  set(i,j)
 }
 $('#timeFilter').onfocusin=()=>{edit=true}
 $('#timeFilter').oninput=()=>{edit=true}
 $('#timeFilter').onsubmit=e=>{e.preventDefault();byTime(BigInt(since.valueAsNumber)*1000000n,BigInt(until.valueAsNumber)*1000000n+999999n)}
 document.querySelectorAll('[data-secs]').forEach(b=>b.onclick=()=>{const end=at(run.frames.length-1);byTime(end-BigInt(b.dataset.secs)*1000000000n,end)})
 function zoom(scale,fraction){
  const [a,b]=bounds(),n=run.frames.length
  const count=clamp(Math.round((b-a+1)*scale),Math.min(2,n),n)
  const f=fraction==null?(index()-a)/Math.max(1,b-a):(nearest(fraction)-a)/Math.max(1,b-a)
  const x=clamp(Math.round(a+f*(b-a-count+1)),0,n-count)
  set(x,x+count-1)
 }
 $('#zoomIn').onclick=()=>zoom(.5);$('#zoomOut').onclick=()=>zoom(2)
 const frac=e=>clamp((e.clientX-track.getBoundingClientRect().left)/track.clientWidth,0,1)
 const nearest=x=>{const [a,b]=bounds();return clamp(run.nearest(at(a)+BigInt(Math.round(x*Number(at(b)-at(a))))),a,b)}
 track.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?.5:2,frac(e))}
 track.onpointerdown=e=>{if(e.button===0){seek(index());anchor=frac(e);track.setPointerCapture(e.pointerId)}}
 track.onpointermove=e=>{
  const i=nearest(frac(e));track.title=nz(i)+' · IF '+(run.frames[i].outputs?.ifW?.toFixed(2)??'—')+' W · 横拖缩放'
  if(anchor!=null)paint(frac(e))
 }
 track.onpointercancel=()=>{anchor=null;paint()}
 track.onpointerup=e=>{
  if(anchor==null)return
  const x=nearest(anchor),y=nearest(frac(e));anchor=null
  if(x===y)seek(y);else set(Math.min(x,y),Math.max(x,y))
 }
 for(const [id,d,s] of [['back10',-10,jump],['next10',10,jump],['past',-1,step],['future',1,step]]){
  const b=$('#'+id);b.innerHTML=s;b.title=b.getAttribute('aria-label');b.onclick=()=>{
   if(single()){activate();movie.go(movie.state.ns+d);return}
   const [lo,hi]=bounds()
   const next=adjacent(run.frames,index(),d,lo,hi)
   seek(document.body.classList.contains('regression')?matchedGate(run.frames,index(),next,lo,hi):next)
  }
 }
 function paint(end){
  if(!panel.offsetWidth||!read().selected)return
  const [a,b]=bounds(),i=index(),t=at(a),span=at(b)-t
  const key=[a,b,t,span].join()
  if(cache!==key){
   cache=key
   if(!edit){since.value=field(a);until.value=field(b)}
   const long=span>=86400n*1000000000n,cross=nz(a).slice(0,10)!==nz(b).slice(0,10)
   $('#scaleLabels').innerHTML=Array.from({length:5},(_,k)=>{
    const t1=stamp(t+span*BigInt(k)/4n)
    return '<span>'+((cross&&!long&&k===2)?t1.slice(5,10)+' '+t1.slice(11,19):long?t1.slice(5,16):span<1000000n?t1.slice(17):t1.slice(11,span<10000000000n?23:19))+'</span>'
   }).join('')
  }
  const c=track.getContext('2d'),W=528,H=66
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H)
  const X=k=>span?Number(at(k)-t)/Number(span)*W:(k-a)/Math.max(1,b-a)*W
  const data=run.frames.slice(a,b+1).map(f=>f.outputs?.ifW),ok=data.filter(Number.isFinite)
  const lo=Math.min(...ok),hi=Math.max(...ok)
  c.fillStyle='#e2eaf4'
  for(let j=0;j<=4;j++)c.fillRect(clamp(W*j/4,0,W-1),0,1,H)
  c.beginPath();let started=false
  data.forEach((y,k)=>{if(!Number.isFinite(y)){started=false;return}
   const x=X(k+a),z=hi===lo?41:58-33*(y-lo)/(hi-lo)
   if(started)c.lineTo(x,z);else c.moveTo(x,z)
   started=true;c.fillStyle='#146cca';c.fillRect(x-1,z-1,2,2)
  })
  c.lineWidth=1.6;c.strokeStyle='#146cca';c.stroke()
  c.fillStyle='#45607c';c.font='12px Arial'
  c.fillText(ok.length?'IF   '+lo.toFixed(2)+' – '+hi.toFixed(2)+' W':'本段未上报 IF',6,14)
  c.fillStyle='#b96015';c.fillRect(clamp(X(i),0,W-2),0,2,H)
  if(end!=null){c.fillStyle='#0a6fd12b';c.fillRect(anchor*W,0,(end-anchor)*W,H)}
 }
 const clock=$('#clockOpen')
 const formatClock=t=>stamp(t).slice(11,23)+' UTC'
 let inShot=false,lastMode,previousMarks
 const single=()=>read().mode==='sim'
 for(const [target,origin] of [['quickBasis','timeBasis'],['quickSpeed','timeSpeed']]){
  const a=$('#'+target),b=$('#'+origin)
  a.innerHTML=b.innerHTML
  a.onchange=()=>{b.value=a.value;b.dispatchEvent(new Event('change'))}
  b.addEventListener('change',()=>a.value=b.value)
 }
 const quick=$('#quickRail'),number=$('#quickNS')
 quick.oninput=()=>{activate();movie.go(movie.c.time(+quick.value/100000,movie.linear))}
 quick.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();activate();movie.go(movie.state.ns+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*(e.shiftKey?10:1))
  }
 }
 number.onfocus=movie.stop
 number.onchange=()=>{if(Number.isFinite(number.valueAsNumber)){activate();movie.go(number.valueAsNumber)}else syncShot()}
 number.onkeydown=e=>{if(e.key==='Enter')number.blur();if(e.key==='Escape'){number.value=movie.state.ns;number.blur()}}
 $('#quickMarks').onclick=e=>{const k=e.target.closest('[data-quick]')?.dataset.quick;if(k){activate();movie.jump(k)}}
 function scope(active){
   inShot=active
   if(active)hold()
   else movie.stop()
   update()
 }
 $('#utcScope').onclick=()=>scope(false);$('#nsScope').onclick=()=>scope(true)
 function syncShot(){
   if(!movie.state||!(single()||inShot))return
   const {ns,stage}=movie.state,c=movie.c,b=$('#recordPlay')
   if(single()){
   delete clock.dataset.utc;clock.dataset.following=false
   const id=$('#shotID').dataset.shot
   clock.textContent=id?'模型 · 第 '+id+' 发':'单发循环 LOOP ⌄'
   clock.title='模型 · '+stage+' · PP '+ns.toFixed(3)+' ns'
   clock.setAttribute('aria-label','打靶时间轴，'+stage+'，PP '+ns.toFixed(3)+' ns')
   b.disabled=false
   const label=movie.running?'暂停':ns>=c.end?'重播':'播放'
   if(b.title!==label||!b.querySelector('svg')){b.title=label;b.setAttribute('aria-label',label);b.innerHTML=movie.running?stop:play}
   $('#past').disabled=$('#back10').disabled=ns<=c.start
   $('#future').disabled=$('#next10').disabled=ns>=c.end
   }
   $('#shotPhase').textContent=stage
   number.min=c.start;number.max=c.end;number.value=+ns.toFixed(3)
   quick.value=Math.round(c.percent(ns,movie.linear)*100000)
   quick.setAttribute('aria-valuetext',stage+'，'+ns.toFixed(3)+' ns')
   if(previousMarks!==movie.events){
    previousMarks=movie.events
    $('#quickMarks').innerHTML=movie.events.map(([k,t,name,known])=>'<button data-quick="'+k+'">'+(known?'◆ ':'')+name+'<small>'+Number(t.toFixed(2))+'</small></button>').join('')
   }
   const current=movie.events.filter(o=>o[1]<=ns+1e-6).at(-1)
   for(const a of $('#quickMarks').children)a.setAttribute('aria-pressed',a.dataset.quick===current[0])
 }
 $('#timeDeck').addEventListener('transport',syncShot)
 function update(){
  const {mode,selected,following,playing,recording,remote}=read()
  if(lastMode!==mode){inShot=false;lastMode=mode}
  const [a,b]=bounds(),sim=mode==='sim',cycle=sim||inShot,shot=selected?.shot
  $('#mini').hidden=false
  $('#mini').setAttribute('aria-label',sim?'单发时间控制':'记录时间控制')
  $('#rangePane').hidden=cycle||!selected;$('#stamp').hidden=sim;$('#runTools').hidden=cycle
  const host=cycle?$('#timeScope'):$('#cursorInfo')
  if($('#frameGate').parentElement!==host)host.append($('#frameGate'))
  $('#timeScope').hidden=sim;$('#nsScope').disabled=!selected
  $('#shotPane').hidden=!cycle
  $('#nsScope').setAttribute('aria-pressed',cycle);$('#utcScope').setAttribute('aria-pressed',!cycle)
  $('#eventOrigin').textContent=shot?'第 '+shot.id+' 发　·　◆ 源端':selected?'无发次 · 模型节点':''
  for(const k of ['ioFacts','ioOps','clockStatus'])$('#'+k).hidden=sim&&!recording&&!remote
  panel.setAttribute('aria-label',sim?'打靶循环':'全局时间轴')
  panel.querySelector('.barGrip').textContent=sim?'⠿　打靶循环　·　PP = 0 ns':'⠿　时间轴　·　UTC'
  for(const [k,d] of [['back10',-10],['next10',10],['past',-1],['future',1]]){
    const b=$('#'+k)
    b.title=(d<0?'后退 ':'前进 ')+Math.abs(d)+(sim?' ns':shot?' 发':' 帧')
    b.setAttribute('aria-label',b.title)
  }
  if(cycle)syncShot()
  if(sim)return
  if(!selected){
   clock.removeAttribute('aria-label');clock.textContent='— UTC ⌄';delete clock.dataset.utc
   for(const k of ['back10','next10','past','future','recordPlay'])$('#'+k).disabled=true
   $('#recordPlay').title='';$('#recordPlay').setAttribute('aria-label','播放');$('#recordPlay').innerHTML=play
   return
  }
  const i=index(),active=following||playing,btt=$('#recordPlay')
  const label=active?'暂停':i===b?'重播':'播放'
  if(btt.title!==label||btt.disabled){btt.title=label;btt.setAttribute('aria-label',label);btt.innerHTML=active?stop:play}
  btt.disabled=b<=a&&!following
  $('#past').disabled=$('#back10').disabled=i<=a;$('#future').disabled=$('#next10').disabled=i>=b
  clock.textContent=read().modelStream&&shot?'模型 · 第 '+shot.id+' 发':formatClock(at(i))
  clock.dataset.utc=nz(i);clock.dataset.following=following
  clock.title=nz(i)+' UTC · PP '+selected.ppNs.toFixed(3)+' ns'
  $('#frameNumber').title=shot?'PP '+stamp(BigInt(shot.ppTimeNs)+BigInt(run.offsetNs))+' UTC':'未上报发次，按帧定位'
  clock.setAttribute('aria-label','记录时间轴，'+nz(i)+' UTC，'+(following?'跟随最新':playing?'正在回放':'已暂停'))
  $('#zoomBack').disabled=!undo.length;$('#zoomIn').disabled=b-a<=1;$('#zoomOut').disabled=b-a+1===run.frames.length
  paint()
 }
 panel.addEventListener('reveal',update)
 return {update,bounds,reset,open,single,syncShot,scope}
}
