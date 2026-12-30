import {gates} from './gates.mjs'
import {solve as demoSolve} from '../connect/synthetic.mjs'
import {segmented} from './components.mjs'
import {floating} from './time-console.mjs'
import {compare,grid,sampleAt} from '../connect/compare.mjs'
import {timeOf,stamp,readInputs} from '../connect/protocol.mjs'
import {simulate} from '../src/model.mjs'
import {origins} from './receiver.mjs'
const $=s=>document.querySelector(s)
const fixed=(x,k=2)=>Number.isFinite(x)?x.toFixed(k):'—'
const sign=(x,k)=>Number.isFinite(x)?(x>0?'+':'')+fixed(x,k):'—'
const labels={local:'本地',source:'源端',blend:'叠加',diff:'偏差'}
let pending=false,remoteError='',pair=null,mode='blend',weight=.55,local=null,solver,ticket,store,render
const names=()=>origins[pair.run.source]+' − '+(pending?'等待模型':remoteError?'模型不可用':pair.reference.provider||'本地仿真')
// Only compare against a reference at the requested gate. An external
// solution for the master frame cannot stand in for another exposure.
const byExposure=new Map()
function pairFor(kind){
 const g=gates[kind]
 if(!g||!pair||mode==='local')return pair
 const f=g.frame
 if(!f)return null
 if(f===pair.f)return pair
 const useLocal=pair.reference===local
 const cached=byExposure.get(f)
 if(cached?.local===useLocal)return cached.data
 const p=readInputs(f.inputs),layout=f.measurements?.find(m=>m.layout)?.layout||$('#liveLayout').value
 const data=compare(pair.run,f,grid(p,simulate(p),f.ppNs,layout),useLocal?null:{provider:'未计算该门'})
 byExposure.set(f,{local:useLocal,data})
 if(byExposure.size>3)byExposure.delete(byExposure.keys().next().value)
 return data
}
export const fusion={
 recalibrate(){
  byExposure.clear()
  if(!pair)return
  const {run,f,reference}=pair,p=readInputs(f.inputs)
  const layout=f.measurements?.find(m=>m.layout)?.layout||$('#liveLayout').value
  const useLocal=local===reference
  local=grid(p,simulate(p),f.ppNs,layout)
  if(useLocal){pair=compare(run,f,local);update()}
 },
 get data(){return pair},get weight(){return weight},
 get mode(){return pair?mode:'local'},
 get waveOn(){return !!pair&&mode!=='local'&&!!(gates.E||pair.f.measurements?.some(m=>m.channel.startsWith('E')))},
 at(ns){return !!pair&&Math.abs(ns-pair.f.ppNs)<.0005&&mode!=='local'},
 set(run,f,reference=null){
  ticket?.abort();ticket=null
  const p=readInputs(f.inputs)
  const layout=f.measurements?.find(m=>m.layout)?.layout||$('#liveLayout').value
  if(f!==pair?.f)local=grid(p,simulate(p),f.ppNs,layout)
  if(pair?.run.id!==run.id)$('#refChoice').value='local'
  const auto=$('#refChoice').value==='gateway'&&run.source!=='model'
  pending=auto&&!reference;remoteError=''
  pair=compare(run,f,local,pending?{provider:'pending'}:reference)
  if(f.measurements?.some(m=>m.layout))$('#liveLayout').value=layout
  $('#compareTools').inert=false;$('#compareTools').hidden=false
  $('#compareStatus').textContent=''
  update()
  if(pending)void gatewayReference(run,f)
  if(!reference&&$('#refChoice').value==='example'&&run.source!=='model')void exampleReference(run,f,p)
 },
 clear(transient=false){
  byExposure.clear()
  ticket?.abort();ticket=null;pair=local=null
  $('#sampleResults').hidden=true
  pending=false;remoteError=''
  $('#liveCSV').disabled=false
  if(transient&&!$('#compareTools').hidden){
   $('#compareTools').inert=true
   $('#compareRows').replaceChildren();$('#compareStamp').textContent='';$('#devWarning').textContent=''
   $('#compareName').textContent='等待模型';$('#deltaCSV').disabled=true
   return
  }
  $('#refChoice').value='local';$('#compareTools').hidden=true;$('#deviation').classList.remove('opened')
  $('#showDelta').setAttribute('aria-expanded','false')
 },
 canExport(kind){
  const g=gates[kind]
  return !g||(pair&&mode!=='local'?!!g.frame&&!pending&&!remoteError:!g.localError)
 },
 export(kind){
  if(!this.canExport(kind))return
  const sample=pairFor(kind)
  if(!sample||pending||remoteError)return
  const {run,f,channels,values}=sample
  const rows=[['run','seq','utc_ns','pp_ns','reference','metric','unit','sample','source','reference_value','source_minus_reference','issue','channel_dt_ns','width','height']]
  const add=(...rest)=>rows.push([run.id,f.seq,timeOf(run,f),f.ppNs,sample.reference.provider||'local',...rest])
  values.forEach(v=>add(v.label,v.unit,'',v.a,v.b,v.d,'','','',''))
  for(const {id,m,valid,issue,base,stats} of Object.values(channels)){
   if(!valid){add(id,m.unit||'DN','','','','',issue,channels[id].dt,m.width,m.height);continue}
   m.data.forEach((v,i)=>add(id,m.unit||'DN',m.unit?(m.startNs==null?i:m.startNs+i*m.periodNs):i,v,base?.[i],stats?.diff[i],issue,channels[id].dt,m.width,m.height))
  }
  store('\uFEFF'+rows.map(a=>a.join(',')).join('\r\n'),run.id+'-'+f.seq+'-comparison.csv','text/csv;charset=utf-8')
 }
}
async function gatewayReference(run,f){
 const ac=ticket=new AbortController()
 try{
  const answer=await solver(run,f,ac.signal,true)
  if(ticket===ac&&pair?.f===f) {fusion.set(run,f,answer);render()}
 }catch(e){
  if(ticket!==ac)return
  ticket=null;pending=false;remoteError=e.message
  $('#compareStatus').textContent='参考计算失败 · '+e.message+'。可切换参考或重试。'
  update()
 }
}
async function exampleReference(run,f,p){
 const active=pair
 const answer=await demoSolve({timeNs:String(timeOf(run,f)),ppNs:f.ppNs,requestId:'offline-'+f.seq},p)
 if(pair!==active)return
 fusion.set(run,f,answer);render()
}
export function initFusion({repaint,solve,save}){
 render=repaint;solver=solve;store=save
 $('header nav').insertAdjacentHTML('beforeend','<div id="compareTools" hidden role="group" aria-label="三维与量测数据显示">'+Object.entries(labels).map(([k,v])=>'<button data-layer="'+k+'" aria-pressed="'+(k===mode)+'">'+v+'</button>').join('')+'<button id="showDelta">分析 ↗</button></div>')
 document.body.insertAdjacentHTML('beforeend',`<section class="ui floatTool" id="deviation" aria-label="同工况偏差分析">
 <div class="barHead"><button class="barGrip" title="拖动或按方向键移动">⠿　同工况偏差分析</button><button class="barPin"></button><button class="barClose">收起</button></div>
 <div class="barRow"><b id="compareName"></b><select id="refChoice" aria-label="参考求解器"><option value="local">本地仿真</option><option value="example">演示模型 · 逐帧</option><option value="gateway">网关模型 · 逐帧</option></select><button id="chooseRef" title="向已配置的网关发送本帧工况，换帧后恢复所选参考">外部模型算本帧</button><button id="deltaCSV">导出 CSV</button></div>
 <div id="compareStamp"></div><div id="compareStatus" role="status"></div><div id="devWarning"></div>
 <div class="barRow" id="alphaRow"><span>蓝 · 参考</span><input type="range" aria-label="源端叠加强度" id="alpha" min="5" max="95" value="55"><span>橙 · 源端 <output>55%</output></span></div>
 <div id="compareRows"></div><p>Δ = 源端 − 参考，CE 差值为百分点。图像按灰度值 DN 统计，EPD 按源端采样时刻插值，超出重叠范围的样本不计入。</p>
 </section>`)
 const show=floating($('#deviation'),$('#showDelta'))
 $('#sampleDetail').onclick=()=>$('#showDelta').click()
 $('#returnGate').onclick=()=>$('#frameGate').click()
 $('#deviation').addEventListener('reveal',update)
 $('#refChoice').title='选择网关模型将逐帧发送完整工况、采样 UTC 与 PP 时刻。切换记录后恢复本地。'
 if(!location.protocol.startsWith('http')){
  $('#refChoice option[value=gateway]').disabled=true
  $('#refChoice option[value=gateway]').textContent='网关模型（需同源）'
 }
 segmented($('#compareTools'),b=>{
  mode=b.dataset.layer
  for(const el of document.querySelectorAll('[data-layer]'))el.setAttribute('aria-pressed',el===b)
  update();repaint()
 })
 $('#alpha').oninput=e=>{weight=e.target.value/100;$('#alphaRow output').textContent=e.target.value+'%';repaint()}
 $('#deltaCSV').onclick=()=>fusion.export()
 $('#refChoice').onchange=()=>{if(pair){fusion.set(pair.run,pair.f);render()}}
 $('#chooseRef').onclick=async()=>{
  if(!pair)return
  const {run,f,reference}=pair
  if(remoteError){fusion.set(run,f);render();return}
  if(reference!==local&&!reference.requestId?.startsWith('offline-')){fusion.set(run,f);repaint();return}
  const controller=ticket=new AbortController()
  const b=$('#chooseRef');b.disabled=true;$('#compareStatus').textContent='正在按本帧工况和 PP 时刻求解…'
  try{
   const v=await solver(run,f,controller.signal)
   if(controller!==ticket||pair?.f!==f)return
   fusion.set(run,f,v);repaint()
  }catch(e){if(controller===ticket)$('#compareStatus').textContent='未更换参考 · '+e.message}
  finally{if(!ticket||controller===ticket)b.disabled=false}
 }
 return show
}
// The same three rows and signed, unrounded deltas as the detailed comparison.
// Keep the local panel mounted so changing feed cannot move the scene or inputs.
function sampleResults(){
 const box=$('#sampleResults')
 box.hidden=!pair||mode==='local'
 if(box.hidden)return
 const values=pair.values.slice(0,3)
 const state=$('#sampleMode')
 state.textContent=names()
 state.title=state.textContent
 const display=(x,k,delta=false)=>{
  if(!Number.isFinite(x))return '—'
  const v=Math.abs(x)>99999||(x!==0&&Math.abs(x)<.5*10**-k)?x.toExponential(1):x.toFixed(k)
  return (delta&&x>0?'+':'')+v
 }
 box.querySelector('tbody').innerHTML=values.map(({unit,k,a,b,d},i)=>{
   const name=['IF','CE','剂量'][i]
   return '<tr><th scope="row">'+name+' <small>'+unit+'</small></th><td>'+display(a,k)+'</td><td>'+display(b,k)+'</td><td>'+display(d,k,true)+(i===1&&Number.isFinite(d)?' 点':'')+'</td></tr>'
 }).join('')
 const channels=Object.values(pair.channels),missing=channels.filter(c=>!c.stats),summary=$('#sampleQuality')
 const issue=missing.map(c=>c.id+' '+c.issue)
 const status=remoteError?'参考求解失败':pending?'等待参考结果':!channels.length?'未上报量测':('量测匹配 '+(channels.length-missing.length)+' / '+channels.length)
 summary.classList.toggle('warn',!!(remoteError||missing.length&&!pending))
 summary.textContent=status+(issue.length&&!pending&&!remoteError?'　'+issue[0]+(issue.length>1?' 等':''):'')
 summary.title=issue.join(' · ')||'按同一工况、时间和配准检查每个上报通道'
 $('#returnGate').hidden=true
}
function update(){
 if(!pair)return
 const {run,f,reference,channels,values}=pair
 sampleResults()
 const el=$('#deviation')
 const bad=Object.values(channels).filter(c=>!c.stats).length
 $('#showDelta').textContent=remoteError?'未求解':pending?'求解中':bad?'分析 · '+bad:'分析 ↗'
 $('#showDelta').classList.toggle('outlier',bad>0)
 $('#showDelta').title=names()+(bad?' · '+bad+' 路不可比':'')
 $('#liveCSV').disabled=$('#deltaCSV').disabled=(pending||!!remoteError)&&mode!=='local'
 if(!el.classList.contains('opened'))return
 $('#compareName').textContent=names()
 $('#refChoice').hidden=run.source==='model'
 $('#deltaCSV').disabled=pending||!!remoteError
 $('#chooseRef').hidden=!location.protocol.startsWith('http')||run.source==='model'||$('#refChoice').value==='gateway'&&!remoteError
 $('#chooseRef').disabled=!!ticket
 $('#chooseRef').textContent=remoteError?'重试':reference!==local&&!reference.requestId?.startsWith('offline-')?'恢复逐帧参考':'外部模型算本帧'
 $('#devWarning').textContent=pending?'已提交本帧，参考未到达，不计算偏差。':[!f.scene?'未提供几何，场景为本地估计':'',reference!==local&&!reference.scene?'参考缺少空间数据':'',bad?bad+' 路不可比，见下表':'',!Object.keys(channels).length?'未提供量测':''].filter(Boolean).join(' · ')
 $('#compareStamp').textContent='#'+f.seq+'　'+stamp(timeOf(run,f))+' UTC　·　PP '+fixed(f.ppNs)+' ns'
 $('#alphaRow').hidden=mode!=='blend'
 const table=(headers,rows)=>'<table><thead><tr>'+headers.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>(String(x).startsWith('<span')?'<td colspan="5">':'<td>')+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 $('#compareRows').innerHTML=table(['指标','源端','参考','Δ','相对偏差'],values.map(v=>[v.label+' / '+v.unit,fixed(v.a,v.k),fixed(v.b,v.k),sign(v.d,v.k),v.percent==null?'—':sign(v.percent,2)+'%']))+
 (Object.keys(channels).length?table(['通道','Δt / ns','有效点','平均偏差','MAE','RMSE','最大 |Δ|'],Object.values(channels).map(c=>{
  const t=c.stats
  return [c.id+' / '+(c.m.unit||'DN'),c.dt,...(t?[t.n,sign(t.bias,3),fixed(t.mae,3),fixed(t.rmse,3),fixed(t.max,3)]:['<span class="fault">'+c.issue+'</span>'])]
 })):'<p>本帧没有量测数据，量测窗口保留本地计算。</p>')
}
export function imageLayer(id,ns){
 const g=gates[id[0]]
 if(g){
  if(pair&&mode!=='local')return pairFor(id[0])?.channels[id]||{id,issue:g.error||g.issue||'未上报'}
  return g.localError?{id,issue:g.localError}:null
 }
 if(!fusion.at(ns)||!pair.f.measurements?.some(m=>m.channel[0]===id[0]))return null
 return pair.channels[id]||{id,issue:'未上报'}
}
export function paintImages(ns){
 const active=fusion.at(ns)
 $('#returnGate').hidden=!pair||mode==='local'||active||!document.body.classList.contains('receiving')
 const flags=['S','P','E'].filter(k=>!pair?.f.measurements?.some(c=>c.channel[0]===k))
 for(const id of ['S1','S2','P1','P2']){
  const sc=id.startsWith('S'),el=$('#timePanel [data-port='+id+'] canvas')
  const caption=el.parentElement.querySelector(sc?'.tRead strong':'span')
  if(!sc&&caption.dataset.normal)caption.textContent=caption.dataset.normal
  caption.removeAttribute('title')
  const item=imageLayer(id,ns)
  const lock=gates[id[0]]
  delete el.dataset.missing
  if(lock&&item)el.dataset.time=lock.t??''
  el.dataset.shot=gates.shot?.id||''
  el.dataset.display=item?mode:'local'
  if(!item){
   if(pair&&mode!=='local')el.parentElement.dataset.feed='本地'
   else delete el.parentElement.dataset.feed
   continue
  }
  const {m,base,stats,valid,issue}=item
  const buf=document.createElement('canvas'),ctx=buf.getContext('2d')
  const w=buf.width=m?.width||40,h=buf.height=m?.height||26
  const img=ctx.createImageData(w,h)
  const usable=valid&&(mode==='source'||stats)
  if(!usable)el.dataset.missing=issue
  el.parentElement.dataset.feed=usable?labels[mode]:'异常'
  for(let i=0;i<w*h;i++){
   let r=230,g=235,b=241
   if(usable){
    const a=sc?255-m.data[i]:m.data[i],v=base&&(sc?255-base[i]:base[i])
    if(mode==='diff'){
     const d=stats.diff[i],k=Math.min(1,Math.abs(d)/100)
     r=246-(d<0?232:21)*k;g=248-151*k;b=251-(d>0?231:47)*k
    }else if(mode==='blend'){
     const A=weight*2*a,B=(1-weight)*2*v
     r=10+A;g=26+.56*A+.55*B;b=44+.94*B
    }else r=g=b=m.data[i]
   }
   img.data.set([r,g,b,255],i*4)
  }
  ctx.putImageData(img,0,0)
  if(sc)el._source=buf;else el._radiance=img
  const c=el.getContext('2d')
  c.fillStyle='#e8edf4';c.fillRect(0,0,el.width,el.height)
  const scale=Math.min(el.width/w,el.height/h)
  c.drawImage(buf,(el.width-w*scale)/2,(el.height-h*scale)/2,w*scale,h*scale)
  if(!usable){c.fillStyle='#964507';c.font='bold 26px sans-serif';c.textAlign='center';c.fillText(issue,el.width/2,el.height/2,el.width-14);c.textAlign='left'}
  el.setAttribute('aria-label',id+' · '+(usable?labels[mode]:issue))
  if(!sc)caption.dataset.normal??=caption.textContent
  const read=usable?(mode==='source'?'Δt '+item.dt+' ns':'RMSE '+fixed(stats?.rmse,1)+' DN'):issue
  caption.textContent=id+'　'+read
  caption.title=id+' · '+labels[mode]+' · '+read+(stats?'　Δt '+item.dt+' ns':'')
  el.setAttribute('aria-label',caption.title)
  if(sc)for(const node of el.parentElement.querySelectorAll('.tRead div'))node.remove()
 }
 for(const k of ['timeWide','timeROI','pcBand','liveLayout'])$('#'+k).disabled=k==='liveLayout'?fusion.waveOn:!!imageLayer(k==='pcBand'?'P1':'S1',ns)
 $('#liveCSV').disabled=!fusion.canExport('E')||!!(pair&&(pending||remoteError)&&mode!=='local')
 if(pair){
  $('#liveNote').textContent=(active&&flags.length?'本地 '+flags.map(k=>({S:'SCAM',P:'PCAM',E:'EPD'}[k])).join('/') :active?origins[pair.run.source]+' · '+(mode==='blend'?'橙源 / 蓝参考':mode==='diff'?'橙正 / 蓝负':labels[mode]):mode==='local'?'本地仿真':'非采样门 · 本地图像')
  if(mode!=='local')$('#livePower').textContent='本地 '+$('#livePower').textContent
  if(gates.enabled&&mode!=='local')$('#liveNote').textContent=origins[pair.run.source]+' · '+labels[mode]
  if(active&&pair.f.scene&&!gates.S){
   const model=$('#timeImages .tModel')
   if(model)model.innerHTML='<strong>源端包络</strong><div>半径 '+fixed(pair.f.scene.radius)+' µm</div><div>轴向 '+fixed(pair.f.scene.depth)+' µm</div>'
  }
 }
}
export function wave(canvas,v,{left,right,height,ids,range,small=false}){
 canvas.dataset.display=fusion.waveOn?mode:'local'
 const g=gates.E
 const actual=fusion.waveOn
 const problem=g?.localError
 canvas.dataset.shot=gates.shot?.id||''
 canvas.dataset.missing=problem||(actual?g?.issue:'')||''
 const ctx=canvas.getContext('2d')
 if(problem){
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#914709';ctx.textAlign='center';ctx.font='24px sans-serif';ctx.fillText(problem,canvas.width/2,canvas.height/2);ctx.restore()
  canvas.dataset.time='';canvas.dataset.values='';canvas.setAttribute('aria-valuetext',problem)
  return []
 }
 if(!actual)return
 const channels=pairFor('E')?.channels||{}
 const dt=g?g.dt:v.ns-v.q.c.mp
 if(g)canvas.dataset.time=g.t
 const [a,b]=range||[0,v.q.c.end-v.q.c.mp],X=t=>left+(right-left)*(t-a)/(b-a)
 const h=height/ids.length,out=[]
 const level=Object.values(channels).filter(c=>c.id[0]==='E'&&c.valid&&c.stats).reduce((prev,c)=>Math.max(prev,...(mode==='diff'?c.stats.diff.map(Math.abs):[...c.m.data,...c.base].map(Math.abs))),1e-9)
 ctx.save();ctx.font='11px Arial';ctx.textBaseline='middle'
 ids.forEach((id,i)=>{
  if(!i)return
  const c=channels[id],m=c?.m,stats=c?.stats
  const ok=c?.valid&&m.startNs!=null&&m.layout===v.q.layout&&m.unit==='kW/sr'&&(mode==='source'||stats)
  const y=h*i
  ctx.clearRect(left,y,right-left+(small?52:0),h)
  ctx.textAlign='left'
  if(!ok){
   ctx.fillStyle='#914709'
   ctx.fillText(c?.issue||g?.issue||(!c?'未上报':'需校准'),left+5,y+h*.5,right-left-10)
   return
  }
  const data=mode==='diff'?stats.diff:m.data
  const peak=Math.max(...data.filter(Number.isFinite).map(Math.abs)),max=Math.max(peak,level,1e-9)
  const neg=mode==='diff'||data.some(d=>d<0)||c.base?.some(d=>d<0)
  const Y=x=>y+h*(neg?.5:.9)-x/max*h*(neg?.42:.8)
  ctx.fillStyle='#dce5ee';ctx.fillRect(left,Y(0),right-left,1)
  ctx.save();ctx.beginPath();ctx.rect(left,y,right-left,h);ctx.clip()
  const line=(samples,col,dash)=>{
   ctx.strokeStyle=col;ctx.lineWidth=1.6;ctx.beginPath();ctx.setLineDash(dash)
   let started=false
   samples.forEach((n,j)=>{
    if(!Number.isFinite(n)){started=false;return}
    const x=X(m.startNs+j*m.periodNs)
    if(started)ctx.lineTo(x,Y(n));else ctx.moveTo(x,Y(n))
    started=true
   });ctx.stroke()
  }
  if(mode==='blend')line(c.base,'#1266bf',[4,3])
  line(data,'#bf580d',[])
  const val=sampleAt({...m,data},dt)
  if(val!=null){ctx.fillStyle='#b45713';ctx.beginPath();ctx.arc(X(dt),Y(val),2.2,0,Math.PI*2);ctx.fill()}
  ctx.restore()
  if(small){ctx.textAlign='right';ctx.fillStyle='#984611';ctx.fillText(fixed(val,1),right+50,y+h*.5)}
  out[i]=[val,peak,stats?.rmse]
 })
 if(dt>=a&&dt<=b){ctx.fillStyle='#203e59';ctx.fillRect(X(dt),0,1,height)}
 ctx.restore()
 canvas.dataset.values=[v.power,...ids.slice(1).map((_,i)=>out[i+1]?.[0])].join(',')
 canvas.setAttribute('aria-valuetext','MP '+fixed(dt)+' ns · '+labels[mode]+' · '+canvas.dataset.values)
 return out
}
