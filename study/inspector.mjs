import {imager} from './imager.mjs'
import {signalScope} from './scope.mjs'
const $=id=>document.getElementById(id)
const num=n=>n.toFixed(2)
export function inspector({movie,meter,show,save,icon,openPort,link3D,readViews}){
 const dialog=document.querySelector('dialog')
 function open(kind,session){
  const prior=document.activeElement
  movie.stop()
  show('量测详情',`<section id="inspector">
   <div id="miPanel"></div>
   <div id="miFooter"><div id="miTimes"><button id="miPrev" aria-label="后退一纳秒">−1 ns</button>
    <label>PP 后 <input id="miTime" type="number" step="any" aria-label="相对 PP 的时刻"> ns</label>
    <button id="miNext">+1 ns</button><span id="miDelay"></span>
    <div id="miMarks"></div></div>
   <input id="miRail" type="range" min="0" max="100000" aria-label="单发分段时间轴">
   </div></section>`,true)
  const read=()=>meter.current,c=read().q.c
  const nav=document.createElement('div')
  nav.id='miNav'
  nav.innerHTML='<div class="miTabs">'+['SCAM','PCAM','EPD'].map((a,i)=>'<button data-mi="'+a+'">'+a+' <span>'+['锡靶阴影','发光图像','带内波形'][i]+'</span></button>').join('')+'</div><span id="miPhase"></span><button id="mi3D" title="与主视图并排，保留当前量测画幅">'+icon('cube',16)+'三维联看</button><button id="miMax" aria-label="最大化详情" aria-pressed="false">'+icon('expand')+'</button>'
  $('close').before(nav)
  let widget
  const rail=$('miRail'),input=$('miTime')
  function draw(){
   const {ns}=read()
   if(document.activeElement!==input)input.value=+ns.toFixed(4)
   $('miDelay').textContent='MP '+(ns>=c.mp?'+':'−')+num(Math.abs(ns-c.mp))+' ns'
   $('miPhase').textContent=meter.read(active).gate?'锁定 · '+meter.read(active).gate.label:movie.state.stage
   rail.value=Math.round(c.percent(ns,movie.linear)*100000)
   rail.setAttribute('aria-valuetext',num(ns)+' ns')
   for(const b of $('miMarks').children)b.setAttribute('aria-pressed',Math.abs(ns-Number(b.value))<1e-6)
   widget?.draw()
  }
  function seek(t,mark){movie.go(t,mark);draw()}
  rail.oninput=()=>seek(c.time(+rail.value/100000,movie.linear))
  rail.onkeydown=e=>{
   const t={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[e.key]
   if(t){e.preventDefault();seek(read().ns+t*(e.shiftKey?10:1))}
  }
  input.min=c.start;input.max=c.end;input.required=true
  input.onkeydown=e=>{
   if(e.key==='Enter'){
    if(input.checkValidity())input.blur()
    else input.reportValidity()
   }
  }
  input.onchange=()=>{if(input.checkValidity())seek(input.valueAsNumber)}
  input.onblur=()=>{input.value=+read().ns.toFixed(4)}
  $('miPrev').onclick=()=>seek(read().ns-1)
  $('miNext').onclick=()=>seek(read().ns+1)
  $('miMarks').innerHTML=movie.events.map(([k,t,name])=>'<button data-event="'+k+'" value="'+t+'">'+name+'</button>').join('')
  $('miMarks').onclick=e=>{if(e.target.dataset.event)seek(+e.target.value,e.target.dataset.event)}
  $('mi3D').onclick=()=>{
   const cached=new Map(session?.cached)
   for(const [k,v] of widgets)cached.set(k,v.view(true))
   const full=dialog.classList.contains('miFull')
   dialog.addEventListener('close',()=>link3D(active,cached,(kind,states)=>open(kind,{full,cached:states})),{once:true})
   dialog.close()
  }
  $('miMax').onclick=e=>{
   const on=dialog.classList.toggle('miFull')
   $('miMax').setAttribute('aria-pressed',on);$('miMax').setAttribute('aria-label',on?'还原详情':'最大化详情')
   $('miMax').innerHTML=icon(on?'shrink':'expand')
  }
  const host=$('miPanel'),widgets=new Map()
  let active
  for(const b of nav.querySelectorAll('[data-mi]'))b.onclick=()=>switchTo(b.dataset.mi)
  function switchTo(k){
   if(active===k)return
   active=k
   for(const el of nav.querySelectorAll('[data-mi]'))el.setAttribute('aria-pressed',el.dataset.mi===k)
   if(!widgets.has(k)){
    const root=document.createElement('div')
    root.className='miDisplay';root.dataset.kind=k;host.replaceChildren(root)
    const item=k==='EPD'?signalScope(root,{read:()=>meter.read(k),seek,icon,openPort,exportCSV:()=>$('liveCSV').click()}):
     imager(root,{kind:k,movie,read:()=>meter.read(k),openPort,icon,save})
    widgets.set(k,{...item,root})
    item.restore(session?.cached.get(k))
   }
   widget=widgets.get(k)
   if(widget.root.parentNode!==host)host.replaceChildren(widget.root)
   draw()
  }
  switchTo(kind)
  if(session?.full)$('miMax').click()
  dialog.addEventListener('close',()=>{nav.remove();for(const w of widgets.values())w.dispose();dialog.classList.remove('miFull');if(document.activeElement===document.body&&prior?.isConnected)prior.focus({preventScroll:true})},{once:true})
 }
 const power=$('livePower')
 power.tabIndex=0;power.setAttribute('role','button')
 power.onclick=()=>open('EPD',{cached:readViews()})
 power.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();power.click()}}
 for(const [id,kind] of [['timeLarge','SCAM'],['pcBig','PCAM'],['epdBig','EPD']]){
  const b=$(id)
  b.innerHTML=icon('enlarge',14)+'<span>放大</span>'
  b.classList.add('miExpand')
  b.setAttribute('aria-label','放大 '+kind+(kind==='EPD'?' 波形':' 量测图'))
  b.title='放大 '+kind+' · 查看同一时刻的量测详情'
  b.onclick=()=>open(kind,{cached:readViews()})
 }
}
