import {cal} from '../src/calibration.mjs'
import {bindPanels,panels,regLayer} from './reg-bridge.mjs'
import {gates as locks} from './gates.mjs'
import {matchedGate} from '../connect/shot.mjs'
import {regress,metricList,series} from '../connect/regression.mjs'
import {readInputs,unpack,timeOf,stamp} from '../connect/protocol.mjs'
import {axisSign,exportInputs} from '../src/controls.mjs'
import {specs,stages} from '../src/model.mjs'
import {segmented} from './components.mjs'
import {modes,volumeView,imagePair} from './reg-view.mjs'
import {graph} from './reg-plots.mjs'
const $=s=>document.querySelector(s)
const fmt=(n,k=2)=>Number.isFinite(n)?Math.abs(n)>1e6?n.toExponential(2):n.toFixed(k):'—'
const pct=n=>Number.isFinite(n)?fmt(n*100,1)+'%':'—'
const delta=(v,k=2)=>(v>0?'+':'')+fmt(v,k)
const html=(id,v)=>{$('#reg'+id).innerHTML=v}
const text=(id,v)=>{$('#reg'+id).textContent=v}
function buttons(id,items,active){
 return '<div id="reg'+id+'" class="regButtons" role="group" aria-label="'+({Plan:'工况方式',Layer:'对比显示',Mix:'主视图对比图层'})[id]+'">'+Object.entries(items).map(([k,v])=>'<button data-k="'+k+'" aria-pressed="'+(k===active)+'">'+v+'</button>').join('')+'</div>'
}
function shell(icon){
 const options=Object.entries(modes).map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')
 const imager=key=>`<div class="regBox regPhoto" id="reg${key}">
 <div class="regHead"><select data-layer aria-label="图像对比方式">${options}</select>
 <label><input type="checkbox" data-edges checked>轮廓</label><div class="grow"></div>
 <select data-zoom aria-label="图像倍率"><option value="0">联动取景</option><option value="1">全幅</option><option value="1.5">1.5×</option><option value="2">2×</option><option value="4">4×</option></select></div>
 <div class="regBody regImages"><span class="regA" data-ref>A 基准</span><span class="regB" data-pred>B 模型</span><span data-mode-name>叠加</span>
 ${Array.from({length:6},(_,i)=>'<div><canvas data-img="'+i+'"></canvas><small></small><i hidden></i></div>').join('')}</div>
 <div class="regFoot"></div></div>`
 const arrow=icon('down',14)
 $('#sourceMode').insertAdjacentHTML('afterend',`
 <button id="regOpen" aria-pressed="false" aria-controls="regMenu" aria-expanded="false">
  <strong>仿测回归</strong>
  <span class="regScope"><b class="refMark">A</b><span class="refRole">基准</span><span id="regSourceName">待载入</span></span>
  <span class="regScope"><b class="modelMark">B</b><span id="regModelName">本地模型</span><span id="regPolicyName">逐帧</span></span>
  ${arrow}
 </button>
 <button id="regCompare" class="regLaunch" aria-controls="regViews" aria-expanded="false">${icon('pair',15)}对比视图${arrow}</button>`)
 const shortcuts=(items)=>items.map(([k,i,label])=>`<button data-reg="${k}">${icon(i,16)}${label}</button>`).join('')
 document.body.insertAdjacentHTML('beforeend',`<section id="regMenu" class="ui regDock" role="region" aria-label="仿测回归设置" hidden>
 <div class="regLine"><strong>回归设置</strong><button id="regHelp" class="regHelp" aria-label="回归与重建方法">i</button>
 <span class="grow"></span><button id="regExit">退出回归</button></div>
 <div class="regGroup">
 <div class="regLine"><b class="refMark">A</b><strong>基准数据</strong><span class="regQuiet">只读</span><div class="grow"></div>
 <select id="regChoose" aria-label="切换基准来源"><option value="">切换来源</option><option value="sample">内置虚拟样例</option><option value="live">实时接入</option><option value="history">本机历史记录</option><option value="gateway">网关历史记录</option></select>
 <button class="sub" id="regFile">${icon('up',14)}载入 JSON</button></div>
 <div class="regLine regRecord"><b id="regA" class="regA"></b><span id="regOrigin"></span><button class="sub" id="regLive" hidden>连接设置</button></div>
 <div class="regLine" id="regAt"><span id="regStamp"></span><div id="regGates" role="group" aria-label="同发采样门"></div></div>
 <div id="regEmpty" hidden><span>等待记录</span><button class="sub" id="regDemo">使用虚拟样例</button></div>
 </div>
 <div class="regGroup">
 <div class="regLine"><b class="modelMark">B</b><strong>模型计算</strong><span class="regQuiet">右栏可调</span><span class="grow"></span><select id="regEngine" aria-label="回归求解器"><option value="local">本地模型</option><option value="gateway">网关模型</option></select></div>
 <div class="regLine"><span>模型输入</span>${buttons('Plan',{follow:'逐帧跟随 A',fixed:'固定工况'},'follow')}<span class="grow"></span><button id="regParams" class="sub">查看输入</button></div>
 <div id="regPolicy"></div>
 <div id="regOverrides" hidden><div class="regLine"><b>参数覆盖</b><span class="grow"></span><button class="sub" id="regUnpin">全部跟随</button></div><div id="regOverrideRows"></div></div>
 </div>
 <span id="regStatus" role="status"></span>
 </section>
 <section class="ui regDock" id="regViews" aria-label="对比视图" hidden>
 <div class="regLine"><strong>对比视图</strong><span class="grow"></span><span>偏差 = <b class="regA">A 基准</b> − <b class="regB">B 模型</b></span></div>
 <div class="regShortcuts">${shortcuts([['RESULT','columns','指标与形貌'],['TREND','activity','区间偏差'],['SHAPE','cube','三维重建']])}</div>
 <div class="regShortcuts">${shortcuts([['DS','scan','SCAM'],['DP','png','PCAM'],['DE','activity','EPD']])}</div>
 <button id="regSignalTabs">${icon('layers',15)}合并三路量测为标签组</button>
 <button id="regCSV">${icon('download',15)}导出对比数据 CSV</button>
 </section>
 <section id="regBoard" hidden>
 <div class="regGrid">
 <div class="regBox" id="reg3D"><div class="regHead"><strong>三维重建</strong><div class="grow"></div>${buttons('Layer',modes,'overlay')}</div>
 <div class="regBody" id="regSpace"><canvas tabindex="0" id="regVolume" aria-label="重建分布。拖动旋转，右键平移，滚轮缩放，Home 复位"></canvas>
 <span id="regTag"></span><span id="regNotice"></span><div class="regPose">${['X','Y','Z','−','+','↺'].map((a,i)=>'<button data-axis="'+a+'" title="'+(['沿 X 观察','沿 Y 观察','沿 Z 观察','缩小','放大','复位视角'])[i]+'">'+a+'</button>').join('')}</div></div>
 <div class="regFoot" id="regFigures"></div></div>
 ${imager('DS')}${imager('DP')}
 <div class="regBox" id="regResult"><div class="regHead"><button data-reg="TREND" class="sub">区间偏差</button><div class="grow"></div><small>Δ = A − B</small><button id="regMore" class="sub">明细</button></div>
 <div class="regResults"><table><thead><tr><th>指标</th><th class="regA" data-ref>A 基准</th><th class="regB" data-pred>B 模型</th><th>Δ</th></tr></thead><tbody id="regRows"></tbody></table><div id="regQuality"></div></div></div>
 </div>
 <div class="regLower">
 <div class="regBox" id="regTrend"><div class="regHead"><strong>区间回归</strong>
 <select id="regMetric" aria-label="趋势指标">${metricList.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')}</select>
 <div class="grow"></div><span id="regProgress"></span><button class="sub" id="regWorst">定位最大偏差</button><button id="regBatch" class="sub">运行区间</button></div>
 <div class="regBody"><canvas id="regChart" aria-label="区间趋势，单击定位到对应帧"></canvas><span id="regChartEmpty"></span></div>
 <div class="regFoot" id="regRange"></div></div>
 <div class="regBox" id="regEPD"><div class="regHead"><strong>EPD 波形</strong>
 <select id="regChannel" aria-label="探测器通道"></select><div class="grow"></div>
 <span class="regA" data-ref>━ A</span><span class="regB" data-pred>┅ B</span><label><input type="checkbox" id="regResidual">仅偏差</label></div>
 <div class="regBody"><canvas id="regWave" aria-label="EPD 对齐波形"></canvas><span id="regWaveEmpty"></span></div>
 <div class="regFoot" id="regWaveStats"></div></div></div>
 </section><dialog id="regSetup" class="ui"></dialog>`)
 for(const [id,k] of Object.entries({timeLarge:'DS',pcBig:'DP',epdBig:'DE',details:'RESULT'})){
  $('#'+id).insertAdjacentHTML('beforebegin','<button class="regLaunch link accent" data-reg="'+k+'" aria-label="'+panels[k]+'">对比</button>')
 }
 $('#meterTitle b').insertAdjacentHTML('afterend','<em id="regLocal" class="regLaunch">B 本地模型</em>')
 $('#modes').insertAdjacentHTML('beforebegin',`<button type="button" class="regLaunch" id="regScene" data-reg="scene" aria-pressed="false" title="切换三维对比图层">三维对比</button>`)
 document.body.insertAdjacentHTML('beforeend',`<section class="ui regDock" id="regSceneMenu" aria-label="三维对比图层" hidden>
 <div class="regLine"><b>三维对比</b><span class="grow"></span><button id="regFocus" class="sub">FocusUp</button><button data-reg="SHAPE" class="sub">独立重建窗</button></div>
 <div class="regLine regLegend"><span class="regA" id="regLabelA">A 记录</span><span class="regB" data-pred>B 模型</span><span class="regCommon">交集</span></div>
 ${buttons('Mix',{off:'关',native:'A + 本地',...modes},'native')}<div id="regState"></div><button id="regBack" class="sub" hidden>回到采样门</button></section>`)
}
async function fixture(){
 const binary=Uint8Array.from(atob(__REG_DATA__),c=>c.charCodeAt(0))
 const stream=new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))
 return unpack(JSON.parse(await new Response(stream).text()))
}
function runner(){
 let worker,blocked=false,remove
 function cancel(){worker?.terminate();worker=null;remove?.();remove=null}
 function run(data){
  if(!worker&&!blocked)try{
   const url=URL.createObjectURL(new Blob([__REG_WORKER__],{type:'text/javascript'}))
   worker=new Worker(url);URL.revokeObjectURL(url)
  }catch{blocked=true}
  if(!worker)return new Promise((resolve,reject)=>setTimeout(()=>{try{resolve(regress(data))}catch(e){reject(e)}},0))
  return new Promise((resolve,reject)=>{
   remove=()=>reject(Error('已切换任务'))
   worker.onmessage=e=>{remove=null;e.data.error?reject(Error(e.data.error)):resolve(e.data)}
   worker.onerror=e=>{e.preventDefault();blocked=true;worker.terminate();worker=null;remove=null;run(data).then(resolve,reject)}
   worker.postMessage({...data,calibration:cal})
  })
 }
 return {run,cancel}
}
export function regression(api){
 shell(api.icon)
 const board=$('#regBoard'),setup=$('#regSetup'),volume=volumeView($('#regVolume'))
 let opened=false,source,active,detail,initial,baseName,plan='follow',style='overlay',choice='auto',batch=true
 let sceneMode='native',atGate=true,scheduled=0
 let version=0,job,latest,queued=false,cache=new Map(),extra=new Map(),saved,exampleId=0
 const compute=runner()
 const ctx=()=>api.state(),range=()=>{
  const [l,h]=api.bounds()
  return source?.frames.slice(l,h+1)||[]
 }
 let overrides={}
 function getInputs(f){
  if(plan==='fixed')return initial
  if(!Object.keys(overrides).length)return f.inputs
  return exportInputs({...readInputs(f.inputs),...overrides})
 }
 function identity(){
  const {run,mode,f}=ctx()
  const live=mode==='live'
  const label=!f?'等待数据':run?.id==='stereo-90-gates'&&run.source==='demo'&&!live?'虚拟样例':
   ({device:live?'实时实测':'实测记录',demo:live?'虚拟实时':'虚拟记录',simulation:live?'实时仿真':'仿真记录',model:live?'模型实时':'模型记录'})[run?.source]||'未知来源'
  const name=engine()==='local'?'本地模型':'网关模型'
  const count=Object.keys(overrides).length
  const policy=plan==='fixed'?'固定工况':count?'逐帧覆盖 '+count+' 项':'逐帧跟随 A'
  text('SourceName',label);text('ModelName',name);text('PolicyName',policy)
  text('A',label);text('Origin',run?.id||'')
  $('#regOrigin').title=run?.id||''
  $('#regAt').hidden=!f
  $('#regLive').hidden=!live
  $('#regPolicyName').classList.toggle('overrideCount',plan==='follow'&&!!count)
  $('#regOpen').title='A 基准 · '+label+(run?' · '+run.id:'')+'　B '+name+' · '+policy
  text('Local',!f?'本地预览 · 等待基准':engine()==='local'?'B 本地模型':'本地预览 · 非网关 B')
  for(const el of document.querySelectorAll('[data-ref],[data-pred]')){
   const ref=el.hasAttribute('data-ref')
   el.textContent=(el.closest('#regEPD')?ref?'━ ':'┅ ':'')+(ref?'A '+label:'B '+name)
  }
 }
 function badges(){
  const keys=plan==='follow'?Object.keys(overrides):[]
  const input=active?readInputs(active.inputs):{}
  const list=$('#regOverrideRows')
  $('#regOverrides').hidden=!keys.length
  text('Policy',plan==='fixed'?'各帧使用同一工况 · '+(baseName||'等待数据'):
   keys.length?'未覆盖的参数继续跟随 A。':'按帧读取 A 的工况。右栏调整只覆盖 B 的对应参数。')
  if(opened)identity()
  list.replaceChildren()
  for(const k of keys){
   const [name,unit]=specs[k]||[k==='link'?'光束联动':'时序跟随','']
   const row=document.createElement('div')
   const show=x=>Number.isFinite(x)?String(+(x*axisSign(k)).toFixed(6)):'—'
   row.innerHTML='<span></span><b></b><button class="sub">跟随</button>'
   row.firstChild.textContent=name
   row.children[1].textContent=show(input[k])+' → '+show(overrides[k])+' '+unit
   const btn=row.lastChild
   btn.title='恢复跟随记录 · '+name
   btn.setAttribute('aria-label',btn.title)
   btn.onclick=()=>{delete overrides[k];dirty();api.apply()}
   list.append(row)
  }
  markOverrides()
 }
 function markOverrides(){
  for(const el of document.querySelectorAll('#controls input[type=number],#axes input[type=number]')){
   const k=el.id.slice(2)
   el.classList.toggle('overridden',opened&&plan==='follow'&&Object.hasOwn(overrides,k))
  }
 }
 $('#regUnpin').onclick=()=>{overrides={};dirty();api.apply()}

 const engine=()=>$('#regEngine').value
 function clear(){
  version++;job?.abort();job=null;compute.cancel();active=null;latest=null;detail=null
  cache.clear();extra.clear();text('Status','');publish()
 }
 function dirty(){
  clear();batch=engine()==='local';update()
 }
 function status(v){text('Status',v);$('#regStatus').title=v}
 function update(){
  if(!opened)return
  const {run,f}=ctx()
  if(source!==run){overrides={};clear();source=run;$('#regEngine').value='local';batch=true}
  $('#regEmpty').hidden=!!f
  $('#regCSV').disabled=!f
  $('#regParams').disabled=!f
  if(f&&active===f)identity()
  if(!f){badges();text('Stamp','');$('#regGates').hidden=true;paint();trend();return}
  if(!initial){initial={...f.inputs};baseName='首个所选帧'}
  const stampText=stamp(timeOf(run,f))+' UTC  ·  '+(f.shot?'#'+f.shot.id+'  ·  ':'')+'PP '+fmt(f.ppNs,2)+' ns'
  text('Stamp',(f.shot?'#'+f.shot.id+'　':'')+'PP '+delta(f.ppNs,2)+' ns');$('#regStamp').title=run.id+' · '+stampText
  const gates=$('#regGates'),list=range().filter(v=>v===f||v.shot&&v.shot.id===f.shot?.id)
  const oldFocus=gates.contains(document.activeElement)
  const name=v=>{
   const h=v.shot?.eventsNs||{}
   const label=Object.keys(h).find(k=>Math.abs(h[k]-v.ppNs)<.001)
   return v.ppNs===0?'PP':label?({rp:'RP',mp:'MP',peak:'主峰',euv:'EUV 峰'})[label]:fmt(v.ppNs,1)+' ns'
  }
  gates.hidden=list.length<2
  if(list.length<=5){
   gates.className='regButtons'
   gates.innerHTML=list.map(v=>'<button title="PP '+fmt(v.ppNs,3)+' ns" aria-pressed="'+(v===f)+'" data-seq="'+v.seq+'">'+name(v)+'</button>').join('')
   gates.onclick=e=>{const el=e.target.closest('button');if(el)api.seek(run.frames.findIndex(v=>v.seq===+el.dataset.seq))}
  }else{
   gates.className=''
   const select=document.createElement('select')
   select.setAttribute('aria-label','同发采样门')
   select.replaceChildren(...list.map(v=>new Option(name(v)+' · '+fmt(v.ppNs)+' ns',v.seq,false,v===f)))
   select.onchange=()=>api.seek(run.frames.findIndex(v=>v.seq===+select.value))
   gates.replaceChildren(select)
  }
  if(oldFocus)gates.querySelector('button[aria-pressed=true],select')?.focus({preventScroll:true})
  if(active!==f){
   active=f;atGate=true;badges()
   detail=extra.get(f.seq)
   if(!detail&&engine()==='gateway'&&job&&latest?.f!==f&&latest?.detail&&!batch)job.abort()
   paint()
  }
  trend();schedule()
 }
 function schedule(){
  if(queued||!opened||job)return
  queued=true
  setTimeout(()=>{queued=false;pump()},0)
 }
 // Keep comparison windows on their selected exposure, independently
 // of the master-frame reconstruction and trend aggregation.
 function gatedDetail(id){
  const g=locks[id]
  if(!g)return id==='E'||atGate?detail:null
  if(!active||!g.frame||source.bySeq.get(g.frame.seq)!==g.frame||active.shot?.id!==g.frame.shot.id)return null
  return g.frame===active?detail:extra.get(g.frame.seq)
 }
 function lockedFrames(){
  return ['S','P','E'].filter(k=>$(k==='E'?'#regEPD':'#regD'+k).offsetWidth).map(k=>locks[k]?.frame)
    .filter(f=>f&&f!==active&&active?.shot?.id===f.shot.id&&source.bySeq.get(f.seq)===f)
 }
 async function pump(){
  if(!opened||!active||job)return
  const focus=!detail&&!cache.get(active.seq)?.error?active:lockedFrames().find(v=>!extra.has(v.seq)&&!cache.get(v.seq)?.error)
  const current=!!focus
  const f=focus||batch&&range().find(v=>!cache.has(v.seq))
  if(!f)return
  const ver=version,ac=job=new AbortController(),inputs=getInputs(f)
  const data=latest={run:source.meta,f,inputs,choice,detail:current}
  try{
   if(engine()==='gateway')data.external=await api.solve(source,f,inputs,ac.signal)
   if(ac.signal.aborted)return
   const answer=await compute.run(data)
   if(ver!==version||ac.signal.aborted)return
   cache.set(f.seq,answer.summary)
   if(current){
    extra.set(f.seq,answer)
    const pinned=[active,...lockedFrames()]
    if(extra.size>4)extra.delete([...extra.keys()].find(id=>!pinned.some(v=>v?.seq===id)))
    if(f===active)detail=answer
    if(pinned.includes(f))paint()
   }
  }catch(e){
   if(ver!==version||ac.signal.aborted)return
   cache.set(f.seq,{seq:f.seq,error:e.message})
   if(f===active||lockedFrames().includes(f))paint()
  }finally{
   if(job===ac){job=null;latest=null;trend();schedule()}
  }
 }
 function trend(){
  if(!opened||!active||!source){
   text('Progress','');text('Range','');text('ChartEmpty','等待记录')
   $('#regChart').width=$('#regChart').width;$('#regWorst').disabled=true
   return
  }
  const frames=range(),sums=frames.map(v=>cache.get(v.seq)).filter(Boolean)
  const key=$('#regMetric').value,result=series(sums,key),{n,unit,worst,mean,rms}=result
  const failures=sums.filter(s=>s.error).length
  text('Progress',sums.length+' / '+frames.length+' 帧'+(failures?' · '+failures+' 失败':''))
  const pending=batch&&sums.length<frames.length
  text('Batch',pending?'暂停计算':sums.length===frames.length?'重新计算':'运行区间')
  $('#regWorst').disabled=!n
  const shot=key==='if'||key==='dose'||key==='ce'
  if(!frames.length)return
  const epoch=timeOf(source,frames[0])
  const points=result.data.map(d=>({...d,t:Number(BigInt(d.t)-epoch)/1e6}))
  const c=$('#regChart')
  c.onclick=c.onmousemove=null;c.title=''
  const utc=f=>Number(timeOf(source,f)-epoch)/1e6
  const locate=graph(c,[{color:'#1265bc',points}],[utc(frames[0]),utc(frames.at(-1))],utc(active),unit,{epoch})
  text('ChartEmpty',n?'':pending?'正在计算…':'无可比较样本')
  function seek(seq){
   const i=source.frames.findIndex(o=>o.seq===seq)
   if(i>=0)api.seek(shot?matchedGate(source.frames,source.frames.indexOf(active),i,...api.bounds()):i)
  }
  if(locate)c.onclick=e=>seek(locate(e).seq)
  $('#regWorst').onclick=()=>seek(worst)
  html('Range','<span>'+(shot?'A − B · 每发一次':'逐门统计')+'　<b>'+n+'</b> 个样本</span><span>'+(shot?'偏差均值':'均值')+'　<b>'+fmt(mean,3)+'</b> '+unit+'</span><span>'+(shot?'RMSE':'RMS')+'　<b>'+fmt(rms,3)+'</b> '+unit+'</span>')
 }
 function wave(){
  const data=gatedDetail('E'),c=$('#regWave'),m=data?.epds.find(v=>v.id===$('#regChannel').value)
  const ok=m?.stats,res=$('#regResidual').checked
  text('WaveEmpty',ok?'':locks.E?.error||locks.E?.issue||m?.issue||'暂无有效波形')
  c.width=c.width;c.title='';c.onmousemove=c.onclick=null
  if(!ok){text('WaveStats','—');return}
  const start=m.m.startNs,end=start+m.m.periodNs*(m.m.data.length-1)
  const line=(data,color)=>({color,points:data.map((v,i)=>({v,t:start+i*m.m.periodNs}))})
  const lines=res?[line(m.stats.diff,'#475575')]:[line(m.m.data,'#c45b14'),line(m.base,'#176bc5')]
  const locate=graph(c,lines,[start,end],locks.E?.dt??api.time()-data.summary.mpA,m.m.unit)
  if(locate)c.onclick=e=>{const dt=locate(e).t;if(locks.moveEPD(dt))return;api.pause();api.goto(dt+data.summary.mpA)}
  html('WaveStats','<span>相对 A 的 MP · ns</span><span>RMSE <b>'+fmt(ok.rmse,3)+'</b></span><span>平均偏差 <b>'+delta(ok.bias,3)+'</b> '+m.m.unit+'</span>')
 }
 function imageWindow(id){
  const root=$('#regD'+id),all=[...root.querySelectorAll('canvas')],q=s=>root.querySelector(s)
  const label=q('.regFoot'),select=q('[data-layer]'),edges=q('[data-edges]'),zoom=q('[data-zoom]')
  function images(){
   if(!root.offsetWidth)return
   const d=gatedDetail(id),valid=d&&(d.summary.sc?'S':'P')===id,style=select.value
   const labels=[]
   for(const el of root.querySelectorAll('i'))el.hidden=true
   const limit=d?Math.max(8,Math.min(255,Math.ceil(3*Math.max(...[1,2].map(k=>d.channels?.[id+k]?.stats?.rmse||0))))):255
   q('[data-mode-name]').textContent=style==='diff'?'±'+limit+' DN':modes[style]
   q('[data-mode-name]').title=style==='diff'?'A − B，橙正蓝负。两路共用色阶，超限按端点着色。':''

   for(const [i,canvas] of all.entries()){
    const j=Math.floor(i/3),k=i%3,name=id+(j+1),c=d?.channels?.[name]
    canvas.nextElementSibling.textContent=name
    canvas.setAttribute('aria-label',name+' '+['量测','模型','对比'][k])
    canvas.dataset.fit=''
    if(!d||k===2&&style==='joint'&&(!valid||d.summary.issue)){
     canvas.width=canvas.width;continue
    }
    imagePair(canvas,c,valid?d.a.images[j]:null,valid?d.b.images[j]:null,k,style,+zoom.value,edges.checked,limit)
    if(k===0)labels.push('<span>'+name+'　<b>'+fmt(c?.stats?.rmse,1)+'</b> DN · '+pct(valid?d.summary.scores[j]:null)+'</span>')
   }
   label.textContent=''
   if(!d&&locks[id])label.textContent=locks[id].error||locks[id].issue||cache.get(locks[id].frame?.seq)?.error||'正在计算…'
   else if(!atGate&&!locks[id])label.append(backButton())
   else if(!d)label.textContent=errorMsg()
   else label.innerHTML='<span>RMSE / Dice</span>'+labels.join('')
   if(d&&!valid)label.title=id==='S'?'受热后无有效靶影，原图仍可核查':'尚未发光，原图仍可核查'
   else label.title=d?.summary.issue||''
  }
  for(const [i,canvas] of all.entries()){
   const j=Math.floor(i/3),row=all.slice(3*j,3*j+3)
   canvas.onmousemove=e=>{
    const c=gatedDetail(id)?.channels[id+(j+1)],fit=+canvas.dataset.fit
    if(!c?.stats||!fit)return
    const x=Math.floor((e.offsetX-canvas.clientWidth/2)/fit + +canvas.dataset.cx)
    const y=Math.floor((e.offsetY-canvas.clientHeight/2)/fit + +canvas.dataset.cy)
    if(x<0||x>=c.m.width||y<0||y>=c.m.height){images();return}
    for(const other of row){
     const dot=other.parentNode.querySelector('i')
     dot.hidden=!+other.dataset.fit
     dot.style.left=(other.clientWidth/2+(x+.5-other.dataset.cx)*other.dataset.fit)+'px'
     dot.style.top=(other.clientHeight/2+(y+.5-other.dataset.cy)*other.dataset.fit)+'px'
    }
    const k=y*c.m.width+x
    label.textContent=c.id+'　('+x+', '+y+') px　 A '+c.m.data[k]+'　 B '+c.base[k]+'　 Δ '+delta(c.stats.diff[k],0)+' DN'
   }
   canvas.onmouseleave=images
  }
  edges.onchange=zoom.onchange=select.onchange=images
  return images
 }
 const drawS=imageWindow('S'),drawP=imageWindow('P')
 function images(){drawS();drawP()}
 function errorMsg(){return cache.get(active?.seq)?.error||(!active?'等待记录':'正在计算…')}
 function backButton(){
  const b=document.createElement('button');b.className='sub';b.onclick=back
  b.textContent='当前无采样 · 返回 PP '+fmt(active?.ppNs)+' ns'
  return b
 }
 function back(){if(active)api.seek(source.frames.indexOf(active))}
 function publish(){
  const valid=opened&&atGate&&detail?.vol?.spans[0]
  const enabled=!!valid&&sceneMode!=='off'&&(!['diff','joint'].includes(sceneMode)||!detail.summary.issue)
  const changed=regLayer.enabled!==enabled||regLayer.detail!==detail||regLayer.mode!==sceneMode
  Object.assign(regLayer,{enabled,detail,mode:sceneMode})
  if(changed){
   regLayer.rev++
   if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;api.repaint()})
  }
  const state=!atGate?'当前时刻无采样':!detail?errorMsg():detail.summary.issue||(
   detail.summary.sc?'锡靶 · 双视图轮廓交会':'相对发光估计 · 重叠 '+pct(detail.vol?.overlap))
  text('State',state)
  text('LabelA','A '+$('#regA').textContent)
  $('#regBack').hidden=atGate||!active
  for(const el of document.querySelectorAll('[data-reg=scene]')){
   el.setAttribute('aria-pressed',enabled)
   el.title=state
  }
  text('Scene',enabled?sceneMode==='native'?'三维对比':'三维 · '+modes[sceneMode]:!atGate?'无采样':'三维对比')
  $('#regScene').dataset.layer=sceneMode
  $('#regScene').setAttribute('aria-label','三维对比 · '+state)
  text('State',!enabled?state:(sceneMode==='native'?'A 等值线 + 本地模型　':'')+state)
 }
 function tick(t){
  if(!opened||!active)return
  const at=Math.abs(t-active.ppNs)<.0005
  if(atGate!==at){atGate=at;paint()}
  else if($('#regWave').clientWidth)wave()
 }
 function space(){
  const {vol,summary:s}=(atGate&&detail)||{}
  const error=cache.get(active?.seq)?.error
  status(error||'')
  text('Notice',!atGate?'':!detail?errorMsg():!vol?'无可重建的双视图':'')
  if(!atGate)$('#regNotice').append(backButton())
  text('Tag',s?(s.sc?'SCAM · 锡靶':'PCAM · 发光区')+(vol?'　'+(s.issue?(vol.spans[0]?'仅 A':'仅 B'):!s.sc?'相对发光':style==='diff'?'前表面差':'')+'　'+fmt(vol.step,1)+' µm / 格':''):'')
  const mismatch=s?.issue&&['diff','joint'].includes(style)
  if(mismatch)text('Notice',s.issue)
  volume.set(mismatch?null:vol,style)
  html('Figures','<span>中心距　<b>'+fmt(s?.distance,1)+'</b> µm</span><span>Dice　<b>'+pct(s?.dice)+'</b></span><span>IoU　<b>'+pct(s?.iou)+'</b></span>')
 }
 function inlineResults(){
  if(!opened)return
  markOverrides()
  const list=$('#results')
  if(!list?.querySelector('.columnNames'))return
  const header=list.querySelector('.columnNames')
  const gateway=engine()==='gateway'
  const near=list.querySelector('[data-metric=spot]')
  if(near){
   const strip=document.createElement('div')
   strip.className='regLocalValues'
   const label=document.createElement('span')
   label.textContent='本地预览'
   strip.append(label)
   for(const k of ['spot','offset','frac']){
    const row=list.querySelector('[data-metric='+k+']')
    const sample=row.querySelector('.value')
    const item=document.createElement('span')
    item.append(row.firstElementChild,sample)
    strip.append(item);row.remove()
   }
   const dose=document.createElement('div')
   dose.dataset.metric='dose';dose.className='metric'
   dose.innerHTML='<span>曝光剂量</span><span class="value">— <small>mJ/cm²</small></span><span class="change"></span>'
   list.append(dose,strip)
  }
  if(!header.querySelector('.refValue')){
   header.children[1].insertAdjacentHTML('beforebegin','<span class="refValue">A 基准</span>')
   header.children[3].textContent='A − B'
  }
  header.children[2].textContent=gateway?'B 网关':'B 本地'
  for(const row of list.querySelectorAll('[data-metric]')){
   const k=row.dataset.metric
   const key={ifW:0,ce:1,dose:2}[k]
   const m=key!=null?detail?.summary.rows[key]:detail?.summary.performance?.find(v=>v.id===k)
   const change=row.querySelector('.change'),value=row.querySelector('.value')
   if(!row.querySelector('.refValue')){
    const unit=value.querySelector('small')
    row.dataset.unit=unit?.textContent||''
    unit?.remove()
    row.dataset.preview=value.textContent.trim()
    const caption=row.firstElementChild
    const u=document.createElement('small')
    u.textContent=' '+row.dataset.unit
    caption.append(u)
    value.insertAdjacentHTML('beforebegin','<span class="refValue"></span>')
   }
   const ref=row.querySelector('.refValue')
   const raw=active?.outputs?.[k]
   const a=m?.a??(Number.isFinite(raw)?raw*(row.dataset.unit==='%'?100:1):null)
   const dp=m?.k??(['ce','dose'].includes(k)?3:2)
   ref.textContent=fmt(a,dp)
   ref.title=Number.isFinite(a)?'A 基准 · '+$('#regSourceName').textContent:'基准未提供该指标'
   value.textContent=m?fmt(m.b,dp):gateway||!active?'—':row.dataset.preview
   change.className='change same'
   change.textContent=Number.isFinite(m?.d)?delta(m.d,dp):'—'
   if(Number.isFinite(m?.d)&&m.unit==='%'){
    const unit=document.createElement('small');unit.textContent=' 点';unit.title='百分点';change.append(unit)
   }
   change.title=!Number.isFinite(a)?'基准未提供该指标':!Number.isFinite(m?.d)?errorMsg():'A − B · '+(m.unit==='%'?'百分点':m.unit)
  }
 }
 function paint(){
  if(!opened)return
  publish();space();images();inlineResults()
  const s=detail?.summary,channels=gatedDetail('E')?.epds||[],select=$('#regChannel')
  const current=select.value||select.dataset.keep
  select.replaceChildren(...channels.map(m=>new Option(m.id+(m.issue?' · 异常':''),m.id)))
  if(channels.some(m=>m.id===current))select.value=current
  if(current)select.dataset.keep=current
  wave()
  const combined=s?[...s.rows.slice(0,3),...s.performance,...(atGate?s.rows.slice(3):[])]:[]
  html('Rows',s?combined.map((v,i)=>(i===3+s.performance.length?'<tr class="group"><td colspan="4">双视图解算 · '+(s.sc?'锡靶':'发光区')+'</td></tr>':'')+
   '<tr><td>'+v.name+'<small>'+v.unit+'</small></td><td>'+fmt(v.a,v.k)+'</td><td>'+fmt(v.b,v.k)+'</td><td>'+delta(v.d,v.k)+'</td></tr>').join(''):'')
  const warnings=s?.channels.filter(c=>c.issue).map(c=>c.id+' '+c.issue)||[]
  const reasons=s?.sc?[detail.a,detail.b].map((v,i)=>v.valid&&v.reason?('AB'[i]+' '+v.reason):'').filter(Boolean):[]
  const msg=[s?.issue,...reasons,...warnings].filter(Boolean)
  text('Quality',!s?'':msg.join(' · ')||(s.sc?'双视图轮廓交会 · 物方坐标':'相对发光重叠 '+pct(s.overlap)+'　·　重投影误差 A '+(s.errors?.[0]||[]).map(pct).join(' / ')+'　B '+(s.errors?.[1]||[]).map(pct).join(' / ')))
  $('#regQuality').classList.toggle('warn',!!msg.length)
  if(!atGate)$('#regQuality').replaceChildren(backButton())
  else if(!s)text('Quality',errorMsg())
  $('#regMore').disabled=!s||!atGate
 }
 function pop(title,body,extra=''){
  api.pause()
  setup.innerHTML='<h3>'+title+'</h3>'+body+'<div class="regLine">'+extra+'<button class="sub" id="regDismiss">关闭</button></div>'
  $('#regDismiss').onclick=()=>setup.close()
  setup.showModal()
 }
 function inputs(){
  const fixed=plan==='fixed'
  const data=readInputs(getInputs(active))
  pop(fixed?'设置初始工况':'逐帧输入 · 当前采样门',`<p id="regBase">${fixed?'来源　'+baseName+'。修改仅作用于模型 B。':'这里列出 B 的有效输入。可在工作台右栏覆盖单项，在回归设置中恢复跟随。'}</p>
  <select id="regStage" aria-label="工况模块">${stages.map(([v],i)=>'<option value="'+i+'">'+v+'</option>').join('')}</select>
  <div class="regFields"></div><p role="alert" id="regProblem"></p>`,fixed?'<button id="regTake">使用当前帧</button><button id="regUseSim">使用仿真工况</button><button class="primary" id="regApply">应用并重算</button>':'')
  let label=baseName
  function fields(){
   const keys=stages[+$('#regStage').value][2]
   $('.regFields').innerHTML=keys.map(k=>{
    const [name,unit,min,max]=specs[k]
    return '<label>'+name+' '+unit+'<input data-field="'+k+'" type="number" min="'+min+'" max="'+max+'" step="any" value="'+data[k]+'" '+(fixed?'':'readonly')+'></label>'
   }).join('')
   for(const input of $('.regFields').querySelectorAll('input'))input.oninput=()=>{
    data[input.dataset.field]=input.valueAsNumber;label='自定义输入'
   }
  }
  $('#regStage').onchange=fields;fields()
  if(!fixed)return
  function use(p,name){Object.assign(data,p);label=name;text('Base',name+' · 仅作用于模型 B');fields()}
  $('#regTake').onclick=()=>use(readInputs(active.inputs),'记录帧 '+active.seq)
  $('#regUseSim').onclick=()=>use(api.simulation(),'工作台仿真')
  $('#regApply').onclick=()=>{
   try{
    const next=exportInputs(data);readInputs(next)
    initial=next;baseName=label;setup.close();dirty();api.apply()
   }catch(e){text('Problem',e.message)}
  }
 }
 function exportCSV(){
  const rows=[['run','seq','shot','utc_ns','pp_ns','policy','provider','measurement','unit','A','B','A_minus_B','RMSE','n','dt_ns','issue','B_inputs','override_inputs_internal']]
  for(const f of range()){
   const s=cache.get(f.seq)
   const add=(...v)=>rows.push([source.id,f.seq,f.shot?.id,String(timeOf(source,f)),f.ppNs,plan,s?.provider||engine(),...v])
   if(!s?.rows){add('status','','','','','','','',s?.error||'尚未计算');continue}
   for(const [i,v] of s.rows.entries())add(v.name,v.unit==='%'?'percentage_points':v.unit,v.a,v.b,v.d,'','','',i>=3?s.issue:'',i===0?JSON.stringify(getInputs(f)):'',i===0&&plan==='follow'?JSON.stringify(overrides):'')
   for(const v of s.performance)add(v.name,v.unit==='%'?'percentage_points':v.unit,v.a,v.b,v.d)
   for(const v of s.channels)add(v.id,v.unit,'','',v.bias,v.rmse,v.n,v.dt,v.issue)
   for(const [label,value] of [['light_overlap',s.overlap],...[0,1].flatMap(j=>[0,1].map(i=>['TV_'+'AB'[j]+'_P'+(i+1),s.errors?.[j]?.[i]])),['center_distance_um',s.distance],['Dice_3D',s.dice],['IoU_3D',s.iou],['Dice_1',s.scores[0]],['Dice_2',s.scores[1]]])add(label,'',value,'','','','','',s.issue)
  }
  const field=v=>'"'+(typeof v==='string'&&/^[=+@-]/.test(v)&&!Number.isFinite(Number(v))?"'":'')+String(v??'').replaceAll('"','""')+'"'
  api.save('\uFEFF'+rows.map(a=>a.map(field).join(',')).join('\r\n'),source.id+'-'+plan+'-regression.csv','text/csv;charset=utf-8')
 }
 async function demo(){
  const token=++exampleId
  text('Origin','读取虚拟样例')
  try{
   const run=await fixture()
   if(opened&&token===exampleId&&ctx().mode==='replay'){
    api.openRun(run,3);api.hideClock()
   }
  }catch(e){status(e.message)}
 }
 const views=$('#regViews'),compare=$('#regCompare')
 const menu=$('#regMenu'),mix=$('#regSceneMenu'),openBtn=$('#regOpen')
 let anchor
 function close(){
  views.hidden=mix.hidden=menu.hidden=true
  compare.setAttribute('aria-expanded','false')
  openBtn.setAttribute('aria-expanded','false')
 }
 function popup(node,btn){
  const show=node.hidden||anchor!==btn
  close()
  if(!show)return
  anchor=btn;node.hidden=false
  compare.setAttribute('aria-expanded',!views.hidden)
  $('#regFocus').hidden=$('main').classList.contains('timeView')
  openBtn.setAttribute('aria-expanded',!menu.hidden)
  const r=btn.getBoundingClientRect()
  node.style.left=Math.max(8,Math.min(innerWidth-node.offsetWidth-8,r.left))+'px'
  node.style.top=Math.max(8,Math.min(innerHeight-node.offsetHeight-8,r.bottom+6))+'px'
 }
 function toggle(on,leaving=false){
  if(opened===on)return
  const st=ctx()
  opened=on;close()
  document.body.classList.toggle('regression',on);document.querySelectorAll('.analysisWin .regDock').forEach(suspend)
  openBtn.setAttribute('aria-pressed',on)
  $('#analysisToggle').firstChild.nodeValue=on?'工具与资料':'结果分析'
  $('#regChoose').value=''
  if(!on)openBtn.title='仿测回归'
  if(!on){
   ++exampleId;overrides={};clear();source=null;badges();api.desk.closeAnalysis()
   if(!leaving){
    if(saved&&st.run?.id==='stereo-90-gates')api.change('sim')
    else api.apply()
   }
   saved=false;openBtn.focus();return
  }
  saved=st.mode==='sim'
  if(saved){
   if(!initial){initial=exportInputs(api.simulation());baseName='工作台仿真'}
   api.change('replay',true);demo()
  }
  $('#regEngine').value='local'
  api.hideClock();update()
  if(!saved)api.apply()
 }
 openBtn.onclick=()=>{if(!opened)toggle(true);popup(menu,openBtn)}
 compare.onclick=()=>popup(views,compare)
 $('#regChoose').onchange=e=>{
  const k=e.target.value;e.target.value=''
  if(!k)return
  if(k==='sample'){$('#regDemo').click();return}
  close()
  if(k==='history')api.history()
  else api.sourceSettings(k==='live'?'live':'replay')
 }
 $('#regLive').onclick=()=>{close();api.sourceSettings('live')}
 $('#regExit').onclick=()=>toggle(false)
 $('#regBack').onclick=()=>{back();close()}
 $('#regFocus').onclick=()=>{close();api.focusGate();back()}
 regLayer.restore=m=>{
  sceneMode=m
  for(const b of $('#regMix').children)b.setAttribute('aria-pressed',b.dataset.k===m)
  publish()
 }
 regLayer.restore(regLayer.mode)
 segmented($('#regMix'),b=>{sceneMode=b.dataset.k;publish();api.desk.persist()})
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-reg]')
  if(!btn)return
  if(!opened)toggle(true)
  const k=btn.dataset.reg
  if(k==='scene'){popup(mix,btn);return}
  if(!Object.hasOwn(panels,k))return
  close();api.desk.launch(k)
 })
 document.addEventListener('pointerdown',e=>{
  if(!menu.contains(e.target)&&!mix.contains(e.target)&&!views.contains(e.target)&&!e.target.closest('#regOpen,#regCompare,[data-reg=scene],#regSetup'))close()
 },true)
 document.addEventListener('keydown',e=>{
  if(menu.hidden&&mix.hidden&&views.hidden||$('dialog[open]'))return
  if(e.key==='Tab'){
   const node=[menu,mix,views].find(n=>!n.hidden)
   const order=[anchor,...Array.from(node.querySelectorAll('button:enabled,select:enabled')).filter(b=>b.offsetWidth)]
   const next=order.indexOf(document.activeElement)+(e.shiftKey?-1:1)
   if(next>=0&&next<order.length){order[next].focus();e.preventDefault()}
   else{close();anchor.focus()}
  }
  if(e.key==='Escape'){
   close();anchor?.focus();e.stopImmediatePropagation()
  }
 },true)
 window.addEventListener('resize',close)
 $('#regDemo').onclick=()=>{if(source?.id==='stereo-90-gates'&&active)return;api.change('replay',true);demo()}
 $('#regFile').onclick=()=>$('#runFile').click()
 $('#regSignalTabs').onclick=()=>{close();api.desk.groupSignals(detail?.summary.sc?'DS':'DP')}
 $('#regCSV').onclick=()=>{exportCSV();close();compare.focus()}
 $('#regParams').onclick=inputs
 $('#regHelp').onclick=()=>pop('仿测回归与可辨识范围',`
  <p><b>A 基准</b>为所选记录或实时流，标为虚拟、模型或仿真的数据不能作为设备实测。<b>B 模型</b>为本地或网关求解结果。偏差为 A 减 B，百分比之差以百分点计。底部量测显示本地预览，网关输出见对比窗。</p>
  <p><b>固定初始工况</b>　B 使用同一组参数按各门相对 PP 的时刻重新计算。可从工作台或当前帧取值。内置模型独立计算每发，不模拟跨发热积累。</p>
  <p><b>逐帧输入</b>　B 读取 A 的工况与采样时间，右栏改动只覆盖对应参数。点「跟随」撤销单项，换记录时清空。左上角选择 UTC 范围，点击趋势定位。出口按发去重，CE 差值为百分点。波形按 A 的 MP 时间对齐。</p>
  <p><b>锡靶</b>　用双 SCAM 半高轮廓交会估计外包络。差异按可见前表面的深度差着色。内部孔隙和背面细节无法确定。</p>
  <p><b>相对发光</b>　PCAM 线性化后按 X 切片，匹配双视图行通量并作最大熵估计。两路不足以确定唯一体分布或电子密度。重投影误差是原图与体投影归一化后的总变差距离，越小越一致。4σ 为强度加权宽度。Dice / IoU 仅用于比较各自峰值 25% 以上的区域。</p>
  <p>橙色 A 为记录重建，蓝色 B 为模型投影经同法解算。三维交集取同位置较小值，差异分别累计 A、B 超出部分。图像差异为 A − B 的 DN 值。图像、形貌只在对应采样门显示。</p>`)
 $('#regMore').onclick=()=>{
  if(!detail)return
  const s=detail.summary
  pop('当前采样门 · 量测质量','<p>'+stamp(BigInt(s.utc))+' UTC　·　PP '+fmt(s.t,3)+' ns</p><div class="regResults"><table><thead><tr><th>通道</th><th>时差 ns</th><th>RMSE</th><th>均差</th><th>样本</th></tr></thead><tbody>'+
   s.channels.map(c=>'<tr><td>'+c.id+' '+c.unit+'</td><td>'+c.dt+'</td>'+(c.issue?'<td colspan="3">'+c.issue+'</td>':'<td>'+fmt(c.rmse,3)+'</td><td>'+delta(c.bias,3)+'</td><td>'+c.n+'</td>')+'</tr>').join('')+
   '</tbody></table></div><p>双视图垂向中心差　A '+fmt(detail.a.gap)+' µm　B '+fmt(detail.b.gap)+' µm</p><p>直径取两路半高轮廓长径的均值，近圆使用等面积直径。包络按共同体素网格计算，间距 '+fmt(detail.vol?.step)+' µm。偏差以未舍入值计算。</p>')
 }
 segmented($('#regPlan'),b=>{
  if(plan===b.dataset.k)return
  plan=b.dataset.k
  text('Params',plan==='fixed'?'设置工况':'查看输入')
  dirty();api.apply()
 })
 segmented($('#regLayer'),b=>{style=b.dataset.k;space();images()})

 for(const b of board.querySelectorAll('[data-axis]'))b.onclick=()=>{
  const k=b.dataset.axis
  if(k==='+'||k==='−')volume.magnify(k==='+'?1.3:1/1.3)
  else volume.reset(k.toLowerCase())
 }
 $('#regBatch').onclick=()=>{
  if(range().every(v=>cache.has(v.seq))){clear();batch=true;update()}
  else{batch=!batch;trend();schedule()}
 }
 $('#regMetric').onchange=trend

 $('#regChannel').onchange=$('#regResidual').onchange=wave

 $('#regEngine option[value=gateway]').disabled=!location.protocol.startsWith('http')
 $('#regEngine').onchange=()=>{
  if(engine()==='local'){dirty();api.apply();return}
  $('#regEngine').value='local'
  pop('使用网关模型','<p>将本帧输入、PP 相对时刻和校正 UTC 发至当前网关的 /v1/model。切换帧后继续发送，点击「运行区间」会逐帧计算所选范围。原始图像不会发送。</p><p id="regUrl"></p>','<button id="regGo" class="primary">连接并计算</button>')
  text('Url',api.address())
  $('#regGo').onclick=()=>{
   setup.close();$('#regEngine').value='gateway'
   if(sceneMode==='native')regLayer.restore('overlay')
   dirty()
  }
 }
 const boxes={DS:$('#regDS'),DP:$('#regDP'),RESULT:$('#regResult'),TREND:$('#regTrend'),SHAPE:$('#reg3D'),DE:$('#regEPD')}
 function suspend(root){
  root.querySelector('.regBox').hidden=!opened
  root.querySelector('.regResume').hidden=opened
 }
 bindPanels({mount(k,root,initial,persist){
  const el=boxes[k],layer=el.querySelector('[data-layer]'),zoom=el.querySelector('[data-zoom]'),flag=el.querySelector('input[type=checkbox]')
  const key=el.querySelector('#regMetric,#regChannel')
  root.innerHTML='<button class="regResume sub" data-reg="'+k+'">启用仿测回归</button>'
  root.append(el);suspend(root)
  function view(){
   return {layer:layer?.value||style,zoom:zoom?.value||'0',flag:!!flag?.checked,key:key?.value||key?.dataset.keep||'',...(k==='SHAPE'?{pose:volume.pose()}:{})}
  }
  function draw(){
   if(!opened)return
   if(locks.enabled)schedule()
   if(k==='TREND')trend()
   if(k==='SHAPE')space()
   if(k==='DS')drawS()
   if(k==='DP')drawP()
   if(k==='DE')wave()
  }
  function restore(v){
   if(!v)return
   if(layer)layer.value=v.layer
   if(zoom)zoom.value=v.zoom
   if(flag)flag.checked=v.flag
   if(key&&v.key){
    if([...key.options].some(o=>o.value===v.key))key.value=v.key
    key.dataset.keep=v.key
   }
   if(k==='SHAPE'){
    style=v.layer
    for(const b of el.querySelectorAll('[data-k]'))b.setAttribute('aria-pressed',b.dataset.k===style)
    volume.restore(v.pose)
   }
   draw()
  }
  const signal=new AbortController()
  for(const event of ['change','click','pointerup','wheel','keyup'])root.addEventListener(event,()=>queueMicrotask(persist),{signal:signal.signal})
  restore(initial)
  return {draw,view,restore,dispose(){signal.abort();board.append(el)}}
 }})
 return {update,recalibrate(){if(opened){dirty();tick(api.time())}},retime(){if(opened){paint();schedule()}},toggle,tick,inlineResults,getInputs,get active(){return opened},get editable(){return opened&&!!active},
  edited(p){
   if(!opened||!active)return
   const base=readInputs(getInputs(active)),raw=readInputs(active.inputs)
   const keys=Object.keys(p).filter(k=>p[k]!==base[k])
   if(!keys.length)return
   if(plan==='fixed'){initial=exportInputs(p);baseName='右栏模型参数'}
   else for(const k of keys){
    if(p[k]===raw[k])delete overrides[k]
    else overrides[k]=p[k]
   }
   dirty();tick(api.time())
  },cancelDemo:()=>{exampleId++}}
}
