import {gates} from './gates.mjs'
import {fusion,wave} from './fusion.mjs'
// Waveforms are samples on the existing clock. Labels and numbers stay in
// the DOM, so changing the time does not replace focused controls.
const hues=['#234567','#1167bd','#007f75','#b8540d','#76509f','#ad426b','#507191']
const f=n=>n==null?'—':n===0?'0':Math.abs(n)<.01?n.toExponential(2):n.toFixed(2)
const signed=n=>n==null?'—':(n>0?'+':'')+f(n)
const change=(el,s)=>{if(el.textContent!==s)el.textContent=s}
export function signalScope(root,{read,seek,openPort,icon,exportCSV,prefix='',onView=()=>{},pick=()=>{}}){
 const key=id=>prefix+id
 const $=id=>document.getElementById(id.startsWith('mi')?key(id):id)
 let q,rows,selected,ref=null,range,tab='wave',canvas,focus,px
 const move=t=>{if(!gates.moveEPD(t-q.c.mp))seek(t);else if(!prefix)draw()}
 const getStart=()=>Math.max(0,read().axisNs??read().ns-q.c.mp)
 root.innerHTML=`<div class="miTools">
  <div class="miSelect" aria-label="信号显示"><button data-plot="wave" aria-pressed="true">波形</button><button data-plot="values" aria-pressed="false">分箱数据</button></div>
  <select id="${key('miLayout')}" aria-label="EPD 布局">${$('liveLayout').innerHTML}</select><span id="${key('miBand')}" class="muted">13.5 nm · 2% 带宽</span>
  <button id="${key('miSpan')}" aria-pressed="false">${icon('scan',15)}放大至 10 ns</button>
  <button id="${key('miRef')}" aria-pressed="false">${icon('plus',15)}固定参考</button>
  <button id="${key('miExport')}">${icon('download',15)}导出 CSV</button></div>
 <div class="miWork"><div id="${key('miLanes')}"></div><div id="${key('miTable')}" hidden></div></div>
 <div class="miStatus"><span id="${key('miNote')}"></span><button id="${key('miSee')}" class="accent"></button></div>`
 const lanes=$('miLanes'),table=$('miTable'),scheme=$('miLayout')
 scheme.value=$('liveLayout').value
 scheme.onchange=()=>{
  $('liveLayout').value=scheme.value
  $('liveLayout').dispatchEvent(new Event('change'))
  if(read().q!==q)mount()
 }
 $('miSee').onclick=()=>openPort(selected)
 $('miExport').onclick=()=>fusion.waveOn?fusion.export('E'):exportCSV()
 function pin(){
  const v=read()
  ref=ref?null:{i:v.i,ns:v.ns,values:[v.power,...v.ports]}
  $('miRef').setAttribute('aria-pressed',!!ref)
  $('miRef').innerHTML=ref?icon('close',15)+'清除参考':icon('plus',15)+'固定参考'
  draw()
 }
 $('miRef').onclick=pin
 function zoom(){
  const length=q.c.end-q.c.mp
  if(range)range=null
  else{
   const start=Math.min(Math.max(0,getStart()-5),length-10)
   range=[start,start+10]
  }
  $('miSpan').setAttribute('aria-pressed',!!range)
  $('miSpan').innerHTML=icon('scan',15)+(range?'完整时窗':'放大至 10 ns')
  draw()
 }
 $('miSpan').onclick=zoom
 function setPort(id){
  selected=id
  for(const el of lanes.querySelectorAll('[data-signal]'))el.setAttribute('aria-pressed',el.dataset.signal===id)
  change($('miSee'),id+' · 查看三维贡献  ↗')
  draw()
 }
 function mount(){
  const v=read(),retain=range&&q?.layout===v.q.layout
  q=v.q;scheme.value=q.layout;range=ref=null
  const peak=q.peakKW
  rows=[{id:'EUV',data:q.sourceKW,peak,max:peak,energy:q.shotMJ},
   ...q.epd.map((p,j)=>({...p,data:q.portKW[j],max:q.maxPort,peak:p.peak*1000}))]
  lanes.style.setProperty('--n',rows.length)
  lanes.innerHTML=`<div class="miAxis"><b>通道</b><div>相对 MP 时间　ns</div><div class="miNums"><b>游标值</b><b>峰值</b><b id="${key('miLast')}">单发能量</b></div></div>
   <div id="${key('miLines')}">${rows.map(({id,theta},j)=>`<div class="miLane" style="--series:${hues[j]}">
    ${j?`<button data-signal="${id}" title="选中 ${id}"><i></i><b>${id}</b><small>${theta}°</small></button>`:'<strong><i></i>EUV <small>2π</small></strong>'}
    <div class="miNums"><span></span><span></span><span></span></div></div>`).join('')}
    <canvas id="${key('miWave')}" tabindex="0" role="slider" aria-label="拖动同步各通道，方向键移动一个分箱"></canvas></div>
   <div class="miAxis miUnits"><b>单位</b><div id="${key('miLabels')}"></div><div class="miNums"><span id="${key('miUnits')}"></span></div></div>`
  px=null;canvas=$("miWave")
  focus=Array.from(lanes.querySelectorAll('.miLane .miNums'),el=>Array.from(el.children))
  for(const b of lanes.querySelectorAll('[data-signal]'))b.onclick=()=>{setPort(b.dataset.signal);pick(selected);onView()}
  const scrub=e=>{
   const rect=canvas.getBoundingClientRect()
   const [a,b]=range||[0,q.c.end-q.c.mp]
   const t=a+Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width))*(b-a)
   move(q.c.mp+t)
  }
  canvas.onpointerdown=e=>{canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);scrub(e)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))scrub(e)}
  canvas.onkeydown=e=>{
   const sample=read(),ns=sample.axisNs==null?sample.ns:q.c.mp+sample.axisNs,step=q.dt*(e.shiftKey?10:1)
   const t={ArrowLeft:Math.max(q.c.mp,ns-step),ArrowRight:Math.min(q.c.end,Math.max(q.c.mp,ns)+step),Home:q.c.mp,End:q.c.end}[e.key]
   if(t!=null){e.preventDefault();move(t)}
  }
  $('miRef').setAttribute('aria-pressed','false');$('miRef').innerHTML=icon('plus',15)+'固定参考'
  $('miSpan').setAttribute('aria-pressed','false');$('miSpan').innerHTML=icon('scan',15)+'放大至 10 ns'
  const sel=document.querySelector('#epdButtons [aria-pressed=true]')?.dataset.epd
  setPort(sel||(q.epd.some(a=>a.id===selected)?selected:'E1'))
  if(retain)zoom()
  if(tab==='values')grid()
 }
 function grid(){
  table.innerHTML='<table><thead><tr><th>分箱</th><th>PP 后 ns</th><th>MP 后 ns</th><th>EUV　kW</th>'+q.epd.map(v=>'<th>'+v.id+'　kW/sr</th>').join('')+'</tr></thead><tbody>'+
    q.time.map((t,k)=>'<tr data-bin="'+k+'"><td><button tabindex="-1" title="定位到第 '+(k+1)+' 个分箱">'+(k+1)+'</button></td><td>'+t.toFixed(4)+'</td><td>'+(t-q.c.mp).toFixed(4)+'</td>'+rows.map(row=>'<td>'+(q.available?row.data[k].toPrecision(5):'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
  table.onkeydown=e=>{
   const tr=e.target.closest('tr[data-bin]')
   if(!tr)return
   const k=+tr.dataset.bin
   const next={ArrowUp:k-1,ArrowDown:k+1,Home:0,End:q.time.length-1,PageUp:k-10,PageDown:k+10}[e.key]
   if(next==null)return
   e.preventDefault()
   move(q.time[Math.max(0,Math.min(q.time.length-1,next))])
   table.querySelector('.atBin button')?.focus({preventScroll:true})
  }
  table.onclick=e=>{
   const tr=e.target.closest('tr[data-bin]')
   if(tr){move(q.time[+tr.dataset.bin]);tr.querySelector('button').focus({preventScroll:true})}
  }
  draw()
 }
 function trace(v){
  const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height
  if(!w||!h)return
  const ratio=Math.max(1,devicePixelRatio)
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
   canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
  }
  const ctx=canvas.getContext('2d'),H=h/rows.length
  const foot=Math.min(6,H*.13),span=H-Math.min(H*.29,13)
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h)
  const dt=v.axisNs??v.ns-q.c.mp,T=q.c.end-q.c.mp
  if(range&&(dt<range[0]||dt>range[1])){
   const lo=Math.min(T-10,Math.max(0,dt-5));range=[lo,lo+10]
  }
  const [a,b]=range||[0,T],x=t=>w*(t-a)/(b-a)
  const line=(X,color,dash=[])=>{
   ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=1
   ctx.moveTo(X,.5);ctx.lineTo(X,h);ctx.stroke();ctx.setLineDash([])
  }
  const stamp=[w,a,b].join()
  const tickCount=w<170?2:w<320?3:6
  if(stamp!==px){
   px=stamp
   $('miLabels').innerHTML=Array.from({length:tickCount+1},(_,i)=>'<span style="left:'+i/tickCount*100+'%">'+(+(a+(b-a)*i/tickCount).toFixed(2))+'</span>').join('')
  }
  for(let i=0;i<=tickCount;i++)line(w*i/tickCount,'#cedbe9',[3,4])
  rows.forEach(({data,max,id},j)=>{
   const y=val=>(j+1)*H-foot-val/(max||1)*span
   ctx.fillStyle='#cfdbea';ctx.fillRect(0,y(0),w,.85)
   if(!q.available)return
   ctx.beginPath()
   for(let k=0;k<q.time.length;k++)ctx.lineTo(x(q.time[k]-q.c.mp),y(data[k]))
   ctx.lineWidth=(id===selected?2.6:1.75)*Math.min(1,H/24+.17);ctx.strokeStyle=hues[j];ctx.stroke()
   ctx.lineTo(x(T),y(0));ctx.lineTo(x(0),y(0));ctx.closePath()
   ctx.fillStyle=hues[j]+(id===selected?'27':'12');ctx.fill()
  })
  if(ref)line(x(ref.ns-q.c.mp),'#885426',[4,3])
  if(dt>=0){
   line(x(dt),'#0a5fb8')
   if(q.available)rows.forEach(({data,max},j)=>{
    ctx.beginPath();ctx.arc(x(dt),(j+1)*H-foot-(data[v.i]||0)/(max||1)*span,Math.min(4,H*.18),0,2*Math.PI)
    ctx.fillStyle=hues[j];ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.3;ctx.stroke()
   })
  }
  for(const [k,n] of Object.entries({min:q.c.mp,max:q.c.end,now:Math.max(v.ns,q.c.mp),text:'MP '+signed(dt)+' ns'}))canvas.setAttribute('aria-value'+k,n)
 }
 function draw(){
  if(!q||!root.isConnected)return
  const v=read(),curr=[v.power,...v.ports]
  if(v.q!==q){mount();return}
  scheme.disabled=fusion.waveOn
  if(fusion.waveOn&&tab==='values'){root.querySelector('[data-plot=wave]').click();return}
  root.querySelector('[data-plot=values]').disabled=fusion.waveOn
  root.classList.toggle('hasReference',!!ref)
  canvas.dataset.time=v.ns
  canvas.dataset.bin=v.i
  $('miRef').disabled=fusion.waveOn||tab!=='wave'||!q.available||(!ref&&v.i<0)
  $('miSpan').disabled=tab!=='wave'||!q.available
  $('miRef').title=v.i<0&&!ref?'请先选择 MP 到达后的分箱':'以这个时刻的各路读数为参考'
  if(tab==='wave'){
   const source=fusion.waveOn
   if(source&&ref){ref=null;$('miRef').setAttribute('aria-pressed',false);$('miRef').innerHTML=icon('plus',15)+'固定参考'}
   const label=root.querySelector('.miLane strong')
   if(label)label.innerHTML=source?'<i></i>EUV <small>本地</small>':'<i></i>EUV <small>2π</small>'
   change($('miLast'),ref?'Δ 参考':'单发能量')
   change($('miUnits'),ref?'EUV　kW　 ·　 EPD　kW/sr':'EUV　kW / mJ　 ·　 EPD　kW/sr / mJ/sr')
   rows.forEach((row,k)=>{
    const [a,b,c]=focus[k]
    change(a,q.available?f(curr[k]):'—');change(b,q.available?f(row.peak):'—')
    change(c,ref?q.available?signed(curr[k]-ref.values[k]):'—':f(row.energy))
   })
   trace(v)
   const out=wave(canvas,v,{left:0,right:canvas.getBoundingClientRect().width,height:canvas.getBoundingClientRect().height,ids:rows.map(r=>r.id),range})
   if(out){
    if(!out.length)for(const el of focus[0])change(el,'—')
    change($('miLast'),'RMSE');change($('miUnits'),'EUV 本地 kW　·　EPD kW/sr')
    rows.forEach((row,i)=>focus[i].forEach((el,j)=>{if(i||j===2)change(el,f(out[i]?.[j]))}))
   }
  }else{
   table.querySelector('button[tabindex="0"]')?.setAttribute('tabindex','-1')
   const last=table.querySelector('.atBin')
   if(last){last.classList.remove('atBin');last.removeAttribute('aria-current')}
   const tr=table.querySelector('[data-bin="'+v.i+'"]')
   const anchor=tr||table.querySelector('tr[data-bin]')
   if(anchor)anchor.querySelector('button').tabIndex=0
   if(tr){
    tr.classList.add('atBin');tr.setAttribute('aria-current','true')
    if(tr.offsetTop<table.scrollTop+35||tr.offsetTop+tr.offsetHeight>table.scrollTop+table.clientHeight)
     table.scrollTop=tr.offsetTop-table.clientHeight*.45
   }else table.scrollTop=0
  }
  const note=!q.available?'当前工况无分时解':v.ns<q.c.mp?'MP 前 · 当前值为零，曲线显示本发预测':!q.peakKW?'本发无带内信号':tab==='values'?'单击行定位　·　↑ ↓ 逐箱移动　·　每行对应分箱中心':ref?'虚线参考 MP '+signed(ref.ns-q.c.mp)+' ns　·　Δ 为当前值减去参考值':'拖动波形同步游标　·　EPD 各路同一量程，EUV 独立量程'
  change($('miNote'),v.gate?.localError||v.gate?.issue||(v.gate?'锁定 · '+v.gate.label+'　拖动只调整 EPD 采样时刻':fusion.waveOn?'EPD · 橙线源端，蓝虚线参考。偏差显示源端减参考。峰值为绝对峰值。':note))
  $('miSpan').title=range?'恢复完整时窗':'放大至 10 ns'
  $('miSpan').setAttribute('aria-label',$('miSpan').title)
  $('miRef').setAttribute('aria-label',ref?'清除参考':'固定参考')
  $('miExport').disabled=!fusion.canExport('E')
  $('miExport').title=fusion.waveOn?'导出本帧偏差 CSV':'导出整发 CSV'
  if(prefix){
   const cap=root.querySelector('.miUnits>b')
   change(cap,'')
   change(root.querySelector('.miAxis:not(.miUnits)>div'),'MP 后　ns')
  }
  $('miNote').title=$('miNote').textContent
 }
 root.querySelectorAll('[data-plot]').forEach(b=>b.onclick=()=>{
  tab=b.dataset.plot
  for(const el of root.querySelectorAll('[data-plot]'))el.setAttribute('aria-pressed',el===b)
  lanes.hidden=tab!=='wave';table.hidden=!lanes.hidden
  if(lanes.hidden)grid();else draw()
  onView()
 })
 mount()
 const resize=new ResizeObserver(draw);resize.observe(root)
 function restore(v){
  if(!v)return
  if(q.epd.some(o=>o.id===v.selected))setPort(v.selected)
  if(v.profile===q){
   ref=v.ref;range=v.range
   $('miRef').setAttribute('aria-pressed',!!ref)
   $('miRef').innerHTML=ref?icon('close',15)+'清除参考':icon('plus',15)+'固定参考'
   $('miSpan').setAttribute('aria-pressed',!!range)
   $('miSpan').innerHTML=icon('scan',15)+(range?'完整时窗':'放大至 10 ns')
  }
  if(v.tab==='values'||v.tab==='wave')root.querySelector('[data-plot='+v.tab+']').click()
 }
 return {draw,restore,view:temporary=>({selected,tab,...(temporary?{profile:q,ref,range}:{})}),setPort:id=>{if(q.epd.some(a=>a.id===id)&&id!==selected)setPort(id)},dispose:()=>resize.disconnect()}
}
