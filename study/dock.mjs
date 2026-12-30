import {gates} from './gates.mjs'
import {fusion,wave,paintImages} from './fusion.mjs'
import {shotAt} from '../src/timeline.mjs'
import {cameras,liveSample,liveCSV,span} from '../src/live-diagnostics.mjs'
const $=q=>document.querySelector(q)
const colors=['#075fb8','#007769','#a04b0a','#78509a','#b03d5a','#486638']
const format=n=>n===0?'0':n<.001?'<0.001':n<1?n.toFixed(3):n.toFixed(1)
function paint(el,im,scale,state){
 const ctx=el.getContext('2d'),W=el.width,H=el.height
 const pixels=ctx.createImageData(W,H)
 for(let i=0;i<W*H;i++){
  const v=(im?.pixels[i]||0)*scale
  const g=Math.sqrt(v/(v+.28))
  pixels.data[4*i]=8+Math.max(0,Math.min(247,(g-.42)*630))
  pixels.data[4*i+1]=26+Math.min(210,g*243)
  pixels.data[4*i+2]=47+Math.min(168,g*296)-Math.max(0,(g-.62)*340)
  pixels.data[4*i+3]=255
 }
 // Preserve the unannotated radiance image for the registered plane.
 el._radiance=im?pixels:null
 ctx.putImageData(pixels,0,0)
 ctx.fillStyle='#f6faff';ctx.font='26px sans-serif';ctx.fillRect(14,H-16,W*100/span,3)
 ctx.fillText('100 µm',12,H-24)
 if(!im){ctx.textAlign='center';ctx.fillText(state,W/2,H/2);ctx.textAlign='left'}
 else if(im.clipped){ctx.fillStyle='#ffcd7d';ctx.fillText('视场截断',12,34)}
}
function plot(scope,v,selected){
 const {q,i,ports,power}=v
 const ns=v.axisNs==null?v.ns:q.c.mp+v.axisNs
 const rect=scope.getBoundingClientRect(),W=Math.max(rect.width,240),H=Math.max(rect.height,104)
 scope.width=Math.round(W*2);scope.height=Math.round(H*2)
 const ctx=scope.getContext('2d');ctx.scale(2,2)
 const left=33,right=W-52,base=H-17,height=base/(q.epd.length+1)
 const cursor=left+(right-left)*Math.max(0,Math.min(1,(ns-q.c.mp)/(q.c.end-q.c.mp)))
 ctx.font='600 11px Arial';ctx.textBaseline='middle'
 const row=(index,id,color,arr,max,value)=>{
  const y=height*(index+1)-1,mid=y-height*.46
  if(id===selected){ctx.fillStyle='#edf5ff';ctx.fillRect(0,y-height+1,W,height)}
  ctx.strokeStyle='#d5e2ed';ctx.lineWidth=.7
  ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke()
  ctx.fillStyle=ctx.strokeStyle=color;ctx.textAlign='left'
  if(index===0)ctx.fillText(id,1,mid)
  ctx.textAlign='right';ctx.fillText(q.available?format(value):'—',W-2,mid)
  ctx.beginPath()
  arr.forEach((a,j)=>ctx.lineTo(left+(right-left)*(j+.5)/arr.length,y-a/(max||1)*height*.81))
  ctx.lineWidth=id===selected?2.1:1.45
  ctx.globalAlpha=.3;ctx.stroke();ctx.globalAlpha=1
  if(i>=0){
   ctx.save();const path=new Path2D();path.rect(left,0,cursor-left,H);ctx.clip(path);ctx.stroke();ctx.restore()
   ctx.beginPath();ctx.arc(cursor,y-value/(max||1)*height*.81,2.35,0,2*Math.PI);ctx.fill()
  }
 }
 row(0,'EUV','#153759',q.sourceKW,q.peakKW,power)
 q.epd.forEach((a,k)=>row(k+1,a.id,colors[k],q.portKW[k],q.maxPort,ports[k]))
 ctx.fillStyle='#47627c';ctx.font='11px Arial';ctx.textAlign='left'
 ctx.fillText('MP',left-6,H-6)
 ctx.textAlign='center';ctx.fillText(ns<q.c.mp?'距 MP '+(q.c.mp-ns).toFixed(1)+' ns':'+'+(ns-q.c.mp).toFixed(2)+' ns',(left+right)/2,H-6)
 ctx.textAlign='right';ctx.fillText('+'+(q.c.end-q.c.mp).toFixed(1)+' ns',right+12,H-6)
 if(ns>=q.c.mp){
  ctx.strokeStyle='#1c3e5b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cursor,0);ctx.lineTo(cursor,base);ctx.stroke()
 }
 scope.dataset.values=[power,...ports].join(',')
 scope.dataset.time=v.ns
 scope.setAttribute('aria-valuenow',Math.max(0,ns-q.c.mp).toFixed(4))
 scope.setAttribute('aria-valuemax',(q.c.end-q.c.mp).toFixed(4))
 scope.setAttribute('aria-valuetext','PP 后 '+ns.toFixed(2)+' ns，EUV '+format(power)+' kW，'+q.epd.map((v,j)=>v.id+' '+format(ports[j])+' kW/sr').join('，'))
 wave(scope,v,{left,right,height:base,ids:['EUV',...q.epd.map(e=>e.id)],small:true})
}
export function dock({seek,onLayout,onPick,beforeLayout,onCamera,open,show,save}){
 let previous,now,selected='',v
 const views={}
 function read(k){return views[k]||v}
 const buttons=document.createElement('div')
 buttons.id='epdButtons'
 const pick=id=>{
  for(const b of buttons.children)b.setAttribute('aria-pressed',b.textContent===id)
  selected=id;onPick(id)
  for(const el of document.querySelectorAll('#timePanel [data-port]')){el.classList.toggle('chosen',el.dataset.port===selected);el.setAttribute('aria-pressed',el.dataset.port===selected)}
  if(v)plot($('#epdscope'),read('EPD'),id)
 }
 $('#timePanel').insertAdjacentHTML('beforeend',`<div id="pcams"><div class="metersLabel">PCAM<select id="pcBand" aria-label="PCAM 成像波段"><option value="broad">宽带自发光</option><option value="euv">带内 EUV 投影</option></select><button class="link accent" id="pcBig">放大</button></div><div class="pcPair">${cameras.map(a=>'<button data-port="'+a.id+'" title="选择 '+a.id+'，双击放大"><canvas width="400" height="260"></canvas><span>'+a.id+'　'+a.theta+'°</span></button>').join('')}</div></div>
 <div id="liveEPD"><div class="metersLabel"><b>EUV <small>kW</small>　EPD <small>kW/sr</small></b><select id="liveLayout" aria-label="EPD 探头布局"><option value="cymer">4 路 · S57</option><option value="asml">6 路 · S60</option><option value="schupp">4 路 · S46</option></select><button id="liveCSV" class="link accent" title="导出当前整发波形">CSV</button><button id="epdBig" class="accent link">放大</button></div><canvas id="epdscope" role="slider" aria-label="拖动查看 MP 后瞬时功率和各路 EPD" aria-valuemin="0" tabindex="0"></canvas></div>`)
 $('#timePanel').insertAdjacentHTML('afterbegin','<div id="meterTitle"><b>腔内量测</b><strong id="livePower"></strong><span>13.5 nm · 2% 带宽 · 回向 2π</span><span id="liveNote">模拟 · 组合视线</span><button class="link accent" id="liveFocus">进入时间轴 ↗</button><button class="link accent" aria-pressed="true" id="showProbe">观测辅助</button><button class="link" id="moreMeter">仪器详情 ›</button></div>')
 const layout=$('#liveLayout'),scope=$('#epdscope')
 $('#liveEPD').append(buttons)
 buttons.onclick=e=>{
  if(e.target.dataset.epd){pick(e.target.dataset.epd);onCamera(e.target.dataset.epd)}
 }
 $('#moreMeter').onclick=()=>open(selected||'P1',layout.value)
 layout.onchange=()=>{beforeLayout();if(selected.startsWith('E'))pick('');update(...now)}
 $('#pcBand').onchange=()=>update(...now)
 $('#liveCSV').onclick=()=>fusion.waveOn?fusion.export('E'):save(liveCSV(v.q),'MP-'+v.q.layout+'.csv','text/csv;charset=utf-8')
 for(const el of document.querySelectorAll('#timePanel [data-port]')){
   el.onclick=e=>{if(e.detail<2){pick(el.dataset.port);onCamera(el.dataset.port)}}
   el.title='选择 '+el.dataset.port+' · 在 FocusUp 中切换视角，再点返回。双击放大' 
   el.ondblclick=()=>$(el.classList.contains('gate')?'#timeLarge':'#pcBig').click()
   if(el.tagName!=='BUTTON'){el.setAttribute('role','button');el.tabIndex=0;el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.click()}}}
 }
 function drag(e,first){
  const rect=scope.getBoundingClientRect(),{c,epd}=v.q,dx=e.clientX-rect.left
  if(first){
   const j=Math.floor((e.clientY-rect.top)/(rect.height-17)*(epd.length+1))
   if(j>0&&j<=epd.length){
    const id=epd[j-1].id
    pick(id);onCamera(id,dx>=30)
   }
  }
  if(first&&(dx<30||dx>rect.width-48))return
  if(first)scope.setPointerCapture(e.pointerId)
  const dt=Math.max(0,Math.min(1,(dx-33)/(rect.width-85)))*(c.end-c.mp)
  if(!gates.moveEPD(dt))seek(c.mp+dt)
 }
 scope.onpointerdown=e=>drag(e,true)
 scope.onpointermove=e=>{if(scope.hasPointerCapture(e.pointerId))drag(e,false)}
 scope.onkeydown=e=>{
  const {c,dt}=v.q
  const signal=read('EPD'),at=signal.axisNs==null?signal.ns:c.mp+signal.axisNs
  const next={ArrowRight:Math.min(c.end,Math.max(c.mp,at)+dt),ArrowLeft:Math.max(c.mp,at-dt),Home:c.mp,End:c.end}[e.key]
  if(next!=null){e.preventDefault();if(!gates.moveEPD(next-c.mp))seek(next)}
 }
 const fitButtons=()=>{buttons.style.top=scope.offsetTop+'px';buttons.style.height=Math.max(0,scope.offsetHeight-17)+'px';buttons.style.bottom='auto'}
 new ResizeObserver(fitButtons).observe(scope)
 new ResizeObserver(()=>{if(scope.offsetWidth&&v)plot(scope,read('EPD'),selected)}).observe(scope)
 function update(p,r,s){
  if(fusion.waveOn){
   const packet=gates.E?gates.E.frame:fusion.data.f
   const reported=packet?.measurements?.find(m=>m.layout)?.layout
   if(reported)layout.value=reported
  }
  now=[p,r,s];v=liveSample(p,r,s,layout.value,$('#pcBand').value)
  const samples=new Map([[s.ns,{...v,state:s}]])
  for(const k of ['SCAM','PCAM','EPD']){
   const gate=gates[k[0]]
   if(!gate){views[k]=null;continue}
   const t=gate.localError?s.ns:gate.t
   if(!samples.has(t)){
    const state=shotAt(p,r,t)
    samples.set(t,{...liveSample(p,r,state,layout.value,$('#pcBand').value),state})
   }
   views[k]={...samples.get(t),pair:gate.pair,gate}
   if(k==='EPD'&&fusion.waveOn)views[k].axisNs=gate.dt
  }
  const pc=read('PCAM'),state=pc.state||s
  if(previous!==layout.value){
   onLayout(layout.value);previous=layout.value
   buttons.innerHTML='<i></i>'+v.q.epd.map(({id},i)=>'<button data-epd="'+id+'" aria-pressed="'+(selected===id)+'" style="color:'+colors[i]+'" aria-label="查看 EPD '+id+' 的接收范围与信号贡献">'+id+'</button>').join('')
  }
  document.querySelectorAll('#pcams canvas').forEach((el,i)=>{
    const title=cameras[i].id+'　'+cameras[i].theta+'°'
    if(el.nextElementSibling.textContent!==title)el.nextElementSibling.textContent=title
    const msg=state.dt<0?'MP 前':state.dt===0?'MP 到达':'无发光'
    paint(el,pc.images[i],pc.scale,msg);el.dataset.time=pc.ns
    el.setAttribute('aria-label',cameras[i].id+'，'+pc.ns.toFixed(2)+' ns，'+(pc.images[i]?.total?'自发光投影':msg))
  })
  $('#liveNote').textContent=document.querySelector('main.homeMeters')?'t = '+s.ns.toFixed(2)+' ns':'模拟 · 组合视线'
  const text=$('#livePower'),ep=read('EPD')
  text.textContent='瞬时 EUV　'+(ep.gate?.localError?'—':ep.q.available?format(ep.power)+' kW':'无分时解')
  text.setAttribute('aria-label',text.textContent+' · 查看放大波形')
  text.dataset.time=ep.gate?.localError?'':ep.ns;text.dataset.kw=ep.gate?.localError?'':ep.power
  text.title='点击放大波形。单发带内能量 '+v.q.shotMJ.toFixed(3)+' mJ，源端平均 '+r.plasma.toFixed(2)+' W，IF 平均 '+r.ifW.toFixed(2)+' W'
  plot(scope,read('EPD'),selected)
  paintImages(s.ns);changed?.()
 }
 let changed
 return {update,pick,read,layout,subscribe:fn=>{changed=fn},get current(){return v}}
}
