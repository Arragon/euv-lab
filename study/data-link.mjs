import {command,verifyEcho,virtualControl} from '../connect/actuators.mjs'
import {regression} from './regression.mjs'
import {transport} from './time-console.mjs'
import {fusion,initFusion} from './fusion.mjs'
import {archive} from './archive.mjs'
import {receiver,origins} from './receiver.mjs'
import {demoHeader,virtualFrame,wall,solve as simulateShot} from '../connect/synthetic.mjs'
import {MODEL,FORMAT,RecordSet,readInputs,metrics,ns,timeOf,stamp,requireThat,response,maxBytes,maxBatch} from '../connect/protocol.mjs'
import {gates,initGates} from './gates.mjs'
import {clock as shotClock} from '../src/timeline.mjs'
import {simulate,VERSION} from '../src/model.mjs'
import {exportInputs} from '../src/controls.mjs'
import {parseFile} from '../src/records.mjs'

const $=s=>document.querySelector(s)
const uid=prefix=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)
const fmt=(v,k=2)=>v==null?'—':v.toLocaleString('en-US',{minimumFractionDigits:k,maximumFractionDigits:k})
const info=err=>err.name==='TimeoutError'?'请求超时':err.name==='TypeError'?'连接失败，请检查网关地址和同源配置':err.message
const makeOption=(list,value,label)=>list.add(new Option(label,value))
const newRun=source=>new RecordSet(demoHeader(uid(source),source))
async function json(url,signal,data,limit=maxBatch,token=''){
 const res=await fetch(url,{method:data?'POST':'GET',signal:AbortSignal.any([signal,AbortSignal.timeout(9000)]),
  ...(data?{headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)}:{}),cache:'no-store',credentials:'omit',redirect:'error'})
 requireThat(Number(res.headers.get('Content-Length'))<=limit,'响应过大')
 const reader=res.body.getReader(),decoder=new TextDecoder()
 let text='',bytes=0
 for(;;){
  const part=await reader.read()
  if(part.done)break
  bytes+=part.value.byteLength
  if(bytes>limit){await reader.cancel();throw new Error('响应过大')}
  text+=decoder.decode(part.value,{stream:true})
 }
 let v
 try{v=JSON.parse(text+decoder.decode())}catch{throw new Error('网关未返回 JSON · HTTP '+res.status)}
 requireThat(res.ok,v?.error||'请求失败 · HTTP '+res.status)
 return v
}
function address(value){
 let u
 try{u=new URL(value)}catch{throw new Error('请填写网关根地址，如 http://127.0.0.1:4317')}
 const local=['127.0.0.1','localhost','[::1]'].includes(u.hostname)
 requireThat(!u.username&&!u.password&&!u.search&&!u.hash&&(u.protocol==='https:'||local&&u.protocol==='http:'),'请使用 HTTPS 或本机 HTTP 地址，不得携带凭据、查询或片段')
 return u.href.replace(/\/$/,'')
}
function shell(icon){
 $('header').insertAdjacentHTML('afterend',`
 <div id="dataBar" class="ui" hidden>
  <div class="ioTop">
   <span id="connState" role="status"></span><button id="stamp" title="按 UTC 纳秒定位" aria-label="按 UTC 纳秒定位"></button>
   <span id="origin"></span><button id="frameGate" title="让单发时间轴回到本帧的 PP 时刻"></button>
   <div id="sourceValues"><span>IF <b id="rxIf">—</b> W</span><span>CE <b id="rxCe">—</b> %</span><span>剂量 <b id="rxDose">—</b> mJ/cm²</span></div>
   <button id="rxToggle" aria-pressed="false">源信号</button>
   <button id="fork" class="sub" title="复制当前帧参数，进入可编辑仿真">以此仿真</button>
   <button id="finishRecord" class="sub">结束记录</button><button id="retryModel" class="sub">重试</button>
  </div>
  <div id="ioRail">
   <select id="historyList" aria-label="本机历史记录"></select>
   <button id="historyOpen" class="sub">${icon('up',14)}载入记录</button>
   <button id="liveStop" class="sub">停止接收</button>
   <button id="past" aria-label="上一帧" title="上一帧">${icon('right',16)}</button>
   <button id="recordPlay" class="primary">播放</button>
   <button id="future" aria-label="下一帧" title="下一帧">${icon('right',16)}</button>
   <select id="recordRate" aria-label="记录播放速度"><option>0.25×</option><option>0.5×</option><option selected>1×</option><option>2×</option><option>5×</option><option>10×</option></select>
   <input type="range" id="recordRail" aria-label="工况记录帧" min="0" max="0" value="0">
   <output id="frameNumber"></output>
   <button id="catchUp" class="sub">回到最新</button>
   <button id="recordSave" title="导出当前整段记录" aria-label="导出整段记录">${icon('download',16)}记录</button>
  </div>
  <div id="ioMessage" role="alert" hidden></div>
 </div>
 <input id="runFile" type="file" hidden accept=".json,application/json">`)
}
export function dataLink({desk,icon,read,put,show,save,notify,focusGate,repaint,movie,activateShot}){
 shell(icon)
 const rx=receiver($('#rxToggle'))
 let importId=0,issue='',storageError=''
 const storage=archive(s=>{storageError=s;message(issue)})
 const dialog=$('dialog'),bar=$('#dataBar'),rail=$('#recordRail'),history=$('#historyList')
 let mode='sim',feed='demo',remote=false,base=location.protocol.startsWith('http')?location.origin:'http://127.0.0.1:4317'
 let run=null,selected=null,sim=null,recording=null,following=false,running=false
 let cycle=0,fetcher=null,delay,playTimer,playing=false,job=0,jobTimer,solver=null,pendingRequest='',lastKey='',recordKey=''
 let pendingLive=0,lastFrameAt=0,mutating=false
 let reg,virtual,channel
 const clock=transport(()=>({mode,modelStream:mode==='live'&&feed==='model',run,selected,playing,following,recording,remote}),i=>{pause();frameAt(i)},movie,activateShot,()=>pause())
 initFusion({save,repaint,solve:async(r,f,signal,continuous=false)=>{
  if(!continuous)pause()
  const q={format:MODEL,inputVersion:VERSION,requestId:uid('ref'),timeNs:String(timeOf(r,f)),inputs:f.inputs,ppNs:f.ppNs}
  return response(await json(base+'/v1/model',signal,q),q)
 }})
 function message(text=''){
  issue=text
  const open=$('#clockOpen');if(open){open.dataset.fault=!!text;if(text)open.title=text}
  const area=$('#ioMessage')
  area.textContent=[text,storageError].filter(Boolean).join(' · ');area.hidden=!area.textContent
 }
 function status(text,kind=''){
  const el=$('#connState')
  if(el.textContent!==text)el.textContent=text
  el.dataset.kind=kind
  $('#sourceSetup').dataset.state=kind
 }
 function values(o,label){
  $('#origin').textContent=label;$('#origin').title=label
  $('#rxIf').textContent=fmt(o?.ifW)
  $('#rxCe').textContent=fmt(o?.ce!=null?100*o.ce:null,3)
  $('#rxDose').textContent=fmt(o?.dose)
 }
 function lock(){
  const locked=mode!=='sim'&&!reg?.editable
  if(locked&&$('#export').parentElement.id!=='resultLinks')$('#resultLinks').append($('#export'))
  if(!locked&&$('#export').parentElement.id==='resultLinks')$('.benchHeader .actions').append($('#export'))
  document.body.classList.toggle('receiving',mode!=='sim')
  document.body.classList.toggle('regEditable',!!reg?.editable)
  const selectors='#scenarios,#reset,#pad,#axes,#controls,#zero,#align,#rpToggle,#resolvedToggle,#localReset,#pupilTest,#pupilZero,#shotTime,#shotNumber,#linkMode,#flightMode,#fuSteps,#fuZ,#fuRail,#ageRange,#aged,#clockSlide,#clockFollow,[data-jumpz],[data-tune],#abRestore,#abUndo,#abLoad,[data-try]'
  document.querySelectorAll(selectors).forEach(el=>el.inert=locked)
  $('[data-beam=rp]').inert=locked&&!read().p.rp
  $('#results').setAttribute('aria-live',locked?'off':'polite')
 }
 function refresh(){
  const editing=mode==='sim',live=mode==='live',has=!!selected,empty=!has
  document.querySelectorAll('[data-source]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.source===mode))
  $('#sourceSetup span').textContent=editing?(remote?'外部模型':'模型与记录'):live?(feed==='demo'?'虚拟数据':feed==='model'?'时变模型':'数据网关'):'记录来源'
  $('#sourceSetup').title='数据源、模型与记录设置'
  bar.hidden=false;bar.dataset.model=editing&&remote
  const place=editing&&remote?$('#resultLinks'):$('header nav')
  if($('#scenarios').parentNode!==place)place.append($('#scenarios'),$('#reset'))
  bar.dataset.mode=mode
  $('#finishRecord').hidden=!recording
  $('#retryModel').hidden=!remote||!editing||!issue
  $('#rxToggle').hidden=$('#fork').hidden=editing
  $('#frameGate').hidden=editing||empty
  $('#rxToggle').disabled=$('#fork').disabled=empty
  history.hidden=$('#historyOpen').hidden=mode!=='replay'
  $('#liveStop').hidden=$('#catchUp').hidden=!live
  $('#liveStop').textContent=running?'停止接收':'重新连接'
  $('#stamp').disabled=editing||empty
  for(const id of ['recordRail','recordSave','recordPlay','past','future','recordRate'])$('#'+id).disabled=empty
  if(!editing&&empty){
   $('#stamp').removeAttribute('data-ns');rail.min=0
   $('#catchUp').disabled=true
   values(null,'下方保留上次工况');$('#stamp').textContent='UTC　—';$('#frameNumber').textContent='0 / 0'
   rail.value=rail.max=0;rx.close()
  }
  if(!editing&&has)position()
  else clock.update()
  lock();reg?.update()
 }
 function position(){
  if(!run||!selected)return
  const frames=run.frames,i=frames.indexOf(selected),n=frames.length
  const [lo,hi]=clock.bounds()
  rail.min=lo;rail.max=hi;rail.value=i
  rail.setAttribute('aria-valuetext','第 '+(i+1)+' 帧，共 '+n+' 帧')
  $('#frameNumber').textContent=(i+1)+' / '+n
  clock.update()
  $('#catchUp').disabled=following
  $('#catchUp').textContent=following?'跟随最新':'回到最新'+(pendingLive?' · '+pendingLive:'')
  if(mode==='live'){
   const stale=running&&feed==='gateway'&&Date.now()-lastFrameAt>5000
   status(!running?'接收已停':issue?'重连中':stale?'等待更新':following?'正在记录':'回看 · 仍在记录',!running||issue||stale?'warn':'ok')
  }else status(playing?'正在回放':'历史记录')
 }
 function frameAt(index){
  if(!run?.frames.length)return
  const [lo,hi]=clock.bounds()
  movie.stop()
  const f=run.frames[Math.max(lo,Math.min(index,hi))]
  gates.source(run,f,clock.bounds)
  if(reg?.active)fusion.clear()
  else fusion.set(run,f)
  selected=f;refresh()
  const utc=timeOf(run,f)
  $('#stamp').textContent=stamp(utc)+' UTC'
  $('#stamp').dataset.ns=String(utc);$('#stamp').title='帧 '+f.seq+' · '+run.clock+' · '+utc+' ns · 点击精确定位'
  values(f.outputs,origins[run.source]+(f.provider?' · '+f.provider:'')+(f.outputs?'':' · 未报结果'))
  rx.draw(run,f)
  mutating=true
  movie.source(f.shot,f.shot?({model:'模型',device:'实测',demo:'虚拟',simulation:'仿真'})[run.source]:'无发次 · 模型')
  try{put(readInputs(reg?.active?reg.getInputs(f):f.inputs),f.ppNs)}finally{mutating=false}
  reg?.tick(read().ns)
  lock();gate()
 }
 function gate(){
  if(!selected)return
  const b=$('#frameGate'),away=Math.abs(selected.ppNs-read().ns)>.0005
  b.textContent=away?'回到采样时刻':'PP '+selected.ppNs.toFixed(2)+' ns'
  b.classList.toggle('away',away)
 }
 $('#frameGate').onclick=()=>{if(selected){pause();focusGate();frameAt(run.frames.indexOf(selected))}}
 function pause(hold=true){
  clearTimeout(playTimer);playing=false
  if(hold)following=false
  position()
 }
 function play(){
  if(playing||following){pause();return}
  if(!selected)return
  pause()
  movie.stop()
  const [lo,hi]=clock.bounds()
  if(selected===run.frames[hi])frameAt(lo)
  playing=true;position()
  let deadline=performance.now()
  const tick=()=>{
   const next=run.frames[run.frames.indexOf(selected)+1]
   if(!next||run.frames.indexOf(next)>clock.bounds()[1]){pause();return}
   deadline+=Number(timeOf(run,next)-timeOf(run,selected))/1e6/parseFloat($('#recordRate').value)
   const wait=()=>{
    if(!playing)return
    const remain=deadline-performance.now()
    if(remain>3){playTimer=setTimeout(wait,Math.min(60000,remain));return}
    frameAt(run.frames.indexOf(next));tick()
   }
   playTimer=setTimeout(wait,Math.max(10,Math.min(60000,deadline-performance.now())))
  }
  tick()
 }
 function cancelModel(){
  ++job;clearTimeout(jobTimer);clearTimeout(clockTimer);solver?.abort();pendingRequest='';lastKey=''
 }
 function disconnect(){
  channel=virtual=null
  ++cycle;clearTimeout(delay);fetcher?.abort();running=false;pause();cancelModel()
 }
 function catalog(){
  history.replaceChildren()
  const list=storage.list()
  if(!list.length)makeOption(history,'','暂无记录 · 请载入')
  for(const item of list)makeOption(history,item.id,stamp(timeOf(item,item)).slice(5,19)+' · '+origins[item.source]+' · '+item.count+' 帧 · '+item.id)
  if(run)history.value=run.id
  history.disabled=!list.length
  history.title=history.selectedOptions[0]?.textContent||''
 }
 function change(k,copy=false,force=false,empty=false){
  if(k==='sim')reg?.toggle(false,true)
  if(mode===k&&!force){if(k==='replay')clock.open(true);return}
  const exiting=mode==='sim'
  if(exiting&&!copy)sim=read()
  const destination=copy?read():sim
  disconnect()
  const previousLayer=fusion.data
  gates.source();fusion.clear();clock.open(false);movie.stop();movie.source(null)
  recording=null;recordKey='';mode=k;run=selected=null;pendingLive=0;message();rx.close();refresh()
  if(k!=='sim'&&previousLayer)repaint()
  if(k==='sim'){
   if(!exiting&&destination)put(destination.p,destination.ns)
   if(remote)model(true)
   if(copy)notify('已复制当前帧到仿真，原记录保持不变')
  }else if(k==='live')start()
  else if(!empty){
   const token=cycle
   status('读取记录')
   storage.ready.then(()=>{
    if(cycle!==token)return
    catalog()
    if(history.value)loadLocal(history.value)
    else{clock.open(true);status('暂无记录');message('载入历史 JSON，或从实时接入开始记录。')}
   })
  }
 }
 async function loadLocal(id){
  pause();const token=++cycle
  try{
   const r=await storage.read(id)
   if(token!==cycle)return
   openRun(r)
  }catch(e){if(token===cycle){catalog();message(info(e))}}
 }
 function openRun(r,i=0){
  pause();run=r;message();catalog();clock.reset();frameAt(i)
 }
 function receive(batch,primary){
  if(!batch.frames.length){run.add(batch);position();return}
  const added=run.add(batch)
  storage.write(run,added)
  if(added.length){
   lastFrameAt=Date.now()
   if(following||!selected)frameAt(primary?run.frames.indexOf(primary):run.frames.length-1)
   else{
    pendingLive+=added.length;position()
    if(gates.enabled&&added.some(v=>v.shot?.id===selected.shot?.id)){
     repaint();reg?.retime()
    }
    reg?.update()
   }
  }
 }
 function start(){
  disconnect()
  const ticket=cycle
  fetcher=new AbortController()
  const signal=fetcher.signal
  running=following=true;pendingLive=0
  message();refresh();status('正在连接')
  let counter=0,seq=0,cursor=0,errors=0
  if(feed!=='gateway'){
   run=newRun(feed);virtual=virtualControl();channel={kind:'virtual'}
  }
  const poll=async()=>{
   try{
    if(feed!=='gateway'){
     if(counter>=600||run.bytes>maxBytes-maxBatch){run=newRun(feed);counter=seq=0;following=true;pause(false);notify('已保存前一段，开始下一段记录')}
     const n=counter++,primary=virtualFrame(n,wall(),sim.p,null,virtual.state),frames=[primary]
     const p=readInputs(primary.inputs)
     if(gates.enabled)for(const t of gates.exposures(primary.shot,shotClock(p,simulate(p)))){
      if(Math.abs(primary.ppNs-t)<.0005)continue
      const stamp=String(BigInt(primary.shot.ppTimeNs)+BigInt(Math.round(t)))
      frames.push(virtualFrame(n,stamp,sim.p,t,virtual.state))
     }
     for(const f of frames){
      f.seq=seq++
      if(feed!=='model')continue
      const v=await simulateShot(f,p)
      if(ticket!==cycle)return
      Object.assign(f,{outputs:v.outputs,provider:v.provider,scene:v.scene,measurements:v.measurements})
      if(!f.actuators?.requestId)delete f.actuators
     }
     receive({...run.meta,frames},primary)
    }else{
     const v=await json(base+'/v1/stream?after='+cursor+'&run='+encodeURIComponent(run?.id||''),signal)
     if(ticket!==cycle)return
     requireThat(Number.isSafeInteger(v.cursor)&&v.cursor>=0&&Array.isArray(v.run?.frames),'网关游标或批次无效')
     if(!run||run.id!==v.run.id){
      const id=v.run.id
      await storage.ready
      if(ticket!==cycle)return
      const next=storage.has(id)?await storage.read(id):new RecordSet(v.run)
      if(ticket!==cycle)return
      // Validate even the first frame of a new run before leaving the old one.
      if(!v.run.frames.length){delay=setTimeout(poll,300);return}
      requireThat(v.cursor>0,'首个批次缺少有效游标')
      const staged=new RecordSet(next.meta)
      staged.add(v.run)
      if(run){pause(false);following=true;notify('数据源已切换记录')}
      run=next;cursor=0
     }
     requireThat(v.cursor>=cursor&&(!v.run.frames.length||v.cursor>cursor),'网关游标未前进')
     channel=v.control
     receive(v.run)
     if((!selected||!run.frames.includes(selected))&&run.frames.length){lastFrameAt=Date.now();frameAt(run.frames.length-1)}
     cursor=v.cursor
    }
    errors=0;message();position()
    delay=setTimeout(poll,feed!=='gateway'?500:300)
   }catch(e){
    if(ticket!==cycle)return
    errors++;status('重连中','warn');message(info(e)+' · 未覆盖有效帧，将自动重试')
    delay=setTimeout(poll,Math.min(errors*1200,6000))
   }
  }
  poll()
 }
 function recordFrame(inputs,ppNs,o,provider,extra={}){
  if(!recording)return
  const fingerprint=JSON.stringify([inputs,ppNs,o,extra])
  if(recordKey===fingerprint)return
  const f={seq:recording.frames.length,timeNs:wall(),ppNs,inputs,outputs:o,...extra,...(provider?{provider}:{})}
  const added=recording.add({...recording.meta,frames:[f]})
  storage.write(recording,added);recordKey=fingerprint
  status('已记录 '+recording.frames.length+' 帧','ok')
  $('#stamp').textContent=stamp(timeOf(recording,f))+' UTC'
  if(f.seq>=1999||recording.bytes>maxBytes-maxBatch){recording=null;refresh();notify('本段已保存，请重新开始记录')}
 }
 function model(force=false){
  if(reg?.editable&&!mutating)reg.edited(read().p)
  if(mode!=='sim'||(!remote&&!recording)||mutating)return
  const {p,r,ns:ppNs}=read(),inputs=exportInputs(p)
  const fingerprint=JSON.stringify([inputs,ppNs])
  if(!force&&fingerprint===lastKey)return
  lastKey=fingerprint
  if(!remote){
   const o=metrics(r);values(o,'本地仿真')
   recordFrame(inputs,ppNs,o);return
  }
  clearTimeout(jobTimer);solver?.abort()
  const token=++job
  const q={format:MODEL,inputVersion:VERSION,requestId:uid('solve'),inputs,ppNs,timeNs:wall()}
  const stale=fusion.data;gates.source();fusion.clear(true);movie.source(null,'求解中')
  pendingRequest=q.requestId;lastGate=ppNs
  if(stale)repaint()
  status('正在求解');values(null,'外部模型');message()
  $('#stamp').textContent='PP '+ppNs.toFixed(2)+' ns'
  $('#retryModel').hidden=true
  jobTimer=setTimeout(async()=>{
   solver=new AbortController()
   try{
    const v=response(await json(base+'/v1/model',solver.signal,q),q)
    if(token!==job||pendingRequest!==q.requestId)return
    status('求解完成','ok');values(v.outputs,'模型 · '+v.provider)
    movie.source(v.shot,v.shot?'模型':'外部模型')
    const extra={timeNs:q.timeNs,...(v.shot?{shot:v.shot}:{}),...(v.scene?{scene:v.scene}:{}),...(v.measurements?{measurements:v.measurements}:{})}
    fusion.set(demoHeader('solution','model'),{...extra,seq:0,inputs,ppNs,outputs:v.outputs,provider:v.provider})
    gates.source(fusion.data.run,fusion.data.f)
    repaint()
    recordFrame(inputs,ppNs,v.outputs,v.provider,extra)
   }catch(e){
    if(token!==job)return
    fusion.clear();movie.source(null);status('求解失败','warn');values(null,'外部模型');message(info(e)+' · 右侧及三维仍为本地估算')
    $('#retryModel').hidden=false;clock.open(true)
   }
  },160)
 }
 function sourceSettings(requested=mode){
  const editing=requested==='sim',live=requested==='live'
  show(editing?'模型与记录':live?'实时数据源':'历史记录来源',`<form id="connection" class="ui">
   ${editing||live?`<label>选择${editing?'求解器':'数据源'}<select id="adapter"><option value="local">${editing?'本地模型 · 5.2':'虚拟流 · 2 Hz'}</option><option value="model">时变模型 · 虚拟发次流</option><option value="gateway">${editing?'外部物理模型':'实时数据网关'}</option></select></label>`:''}
   <div id="server"><label>网关根地址<input id="gateway" autocomplete="off" spellcheck="false"></label>
   <p>使用同源网关或已授权的 HTTPS 服务。${editing?'应用后会发送完整工况和单发时刻。':'时间以源端声明的 UTC 校正量为准。'}</p></div>
   ${editing?`<label class="recordOption"><input type="checkbox" id="recordToggle">记录本次调参过程</label><p>在本机保存每次参数提交。外部模型只记录返回成功的计算结果。</p>`:live?`<p>接入时自动在本机记录。拖动回看不影响接收。新数据覆盖画面前，先校验工况和通道。</p>`:`<button type="button" id="serverList" class="sub">查询网关记录</button><select id="remoteList" aria-label="网关记录" hidden></select>`}
   <p>${reg?.active?'切换基准后将清空逐帧覆盖，B 恢复为本地模型。':'源端几何和量测可在 FocusUp 与本地计算叠加。右栏显示本地估算，实时设定在控制后台按权限下发。'}</p>
   <div class="connError" role="alert"></div>
   <div class="connActions"><button type="button" id="cancelSource">取消</button><button class="primary" id="useSource">${editing?'应用':live?'连接并记录':'载入选中记录'}</button></div>
   </form>`)
  $('#sourceSetup').setAttribute('aria-expanded','true')
  const ac=new AbortController(),form=$('#connection'),pick=$('#adapter'),url=$('#gateway'),err=$('.connError'),apply=$('#useSource')
  dialog.addEventListener('close',()=>{ac.abort();$('#sourceSetup').setAttribute('aria-expanded','false')},{once:true})
  $('#cancelSource').onclick=()=>dialog.close()
  url.value=base
  if(pick){
   pick.value=(editing?remote:feed==='gateway')?'gateway':'local'
   if(live&&feed==='model')pick.value='model'
   pick.onchange=()=>{
    $('#server').hidden=pick.value!=='gateway'
    if(editing){
     const option=$('#recordToggle').parentElement
     option.hidden=pick.value==='model'
     option.nextElementSibling.textContent=option.hidden?'切换到实时接入并自动记录。用当前工况生成每秒两发的时变模型样本，指向与种子能量按演示序列变化。':'在本机保存每次参数提交。外部模型只记录成功返回的结果。'
    }
    err.textContent=''
   }
   pick.onchange()
   if(editing)$('#recordToggle').checked=!!recording
  }else{
   const list=$('#remoteList')
   apply.disabled=true
   url.oninput=()=>{list.hidden=apply.disabled=true;list.replaceChildren()}
   $('#serverList').onclick=async e=>{
    const b=e.currentTarget
    b.disabled=true;err.textContent='';url.oninput();url.disabled=true
    try{
     const v=await json(address(url.value)+'/v1/history',ac.signal)
     requireThat(Array.isArray(v.runs)&&v.runs.length,'网关暂无记录')
     for(const row of v.runs)makeOption(list,row.id,row.id+' · '+(origins[row.source]||'未知')+' · '+row.count+' 帧')
     list.hidden=apply.disabled=false
    }catch(e){err.textContent=info(e)}finally{url.disabled=b.disabled=false}
   }
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   if(apply.disabled)return
   try{
    const use=!pick||pick.value==='gateway'
    const next=use?address(url.value):base
    if(pick?.value==='model'){
     feed='model';change('live',false,true)
    }else if(editing){
     movie.source(null)
     const record=$('#recordToggle').checked
     cancelModel();message()
     gates.source();fusion.clear()
     if(!record||use!==remote||next!==base)recording=null
     base=next;remote=use
     if(record&&!recording){recording=newRun(remote?'model':'simulation');recordKey=''}
     refresh();repaint();model(true)
    }else if(live){
     base=next;feed=use?'gateway':'demo';change('live',false,true)
    }else{
     apply.disabled=true;url.disabled=true;$('#serverList').disabled=true
     const id=$('#remoteList').value
     const v=await json(next+'/v1/history?id='+encodeURIComponent(id),ac.signal,null,maxBytes)
     requireThat(v.id===id,'记录编号与请求不符')
     const r=await storage.merge(v)
     if(ac.signal.aborted)return
     if(mode!=='replay')change('replay',false,true,true)
     base=next;++cycle;openRun(r)
    }
    dialog.close()
   }catch(e){err.textContent=info(e);apply.disabled=false;url.disabled=false;if($('#serverList'))$('#serverList').disabled=false}
  }
 }
 $('#sourceSetup').onclick=()=>sourceSettings()
 $('#fork').onclick=()=>change('sim',true)
 $('#retryModel').onclick=()=>model(true)
 $('#finishRecord').onclick=()=>{recording=null;refresh();if(remote)model(true);else clock.open(false);notify('记录已结束，可在历史回放中查看')}
 $('#liveStop').onclick=()=>{
  if(!running){change('live',false,true);return}
  disconnect();message();refresh();status('接收已停')
 }
 $('#catchUp').onclick=()=>{pause();following=running;pendingLive=0;clock.reset();frameAt(run.frames.length-1)}
 rail.oninput=e=>{const index=e.currentTarget.valueAsNumber;pause();frameAt(index)}
 $('#recordPlay').onclick=()=>{if(clock.single()){activateShot();movie.toggle()}else play()}
 $('#recordRate').onchange=()=>{if(playing){pause();play()}}
 history.onchange=()=>loadLocal(history.value)
 $('#stamp').onclick=()=>{
  if(!selected)return
  pause()
  show('按记录时间定位','<form id="seekForm" class="ui"><label>UTC 时间戳 · Unix 纳秒<input id="seekNs" inputmode="numeric" autocomplete="off"></label><p>跳到时间最近的帧。等距时选择较早帧。</p><div class="connError" role="alert"></div><button class="primary">定位</button></form>')
  const field=$('#seekNs');field.value=String(timeOf(run,selected));field.select()
  $('#seekForm').onsubmit=e=>{
   e.preventDefault()
   try{const i=run.nearest(ns(field.value.trim()));clock.reset();frameAt(i);dialog.close()}catch(e){$('.connError').textContent=e.message}
  }
 }
 $('#historyOpen').onclick=()=>$('#runFile').click()
 $('#runFile').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  reg?.cancelDemo()
  e.target.value='';pause();const token=cycle,id=++importId
  try{
   requireThat(file.size<=maxBytes,'记录不能超过 32 MiB')
   const text=await file.text(),v=JSON.parse(text)
   let batch=v
   if(!v?.format&&v?.version){
    const inputs=exportInputs({link:0,sync:0,...parseFile(text)})
    batch={...demoHeader(uid('snapshot'),'simulation'),clock:'UTC-import-ms',frames:[{seq:0,timeNs:wall(),inputs,ppNs:inputs.delay*1000}]}
   }
   requireThat(batch?.format===FORMAT,'需要 EUV Lab 记录或工况 JSON')
   if(token!==cycle||id!==importId)return
   const r=await storage.merge(batch)
   if(token!==cycle||id!==importId)return
   if(mode!=='replay')change('replay',false,true,true)
   openRun(r)
   if(!v.format)message('单个旧工况没有时间戳，使用导入时刻。右侧为本地重算。')
  }catch(e){if(token===cycle&&id===importId)message('未载入 · '+(e instanceof SyntaxError?'JSON 文件格式错误':info(e)))}
 }
 $('#recordSave').onclick=()=>save(JSON.stringify(run.pack()),run.id+'.json','application/json')
 function hold(e){
  // Editing freezes the draft, not the acquisition cursor.
  if(e.target.closest('#configPanel'))return
  if(mode==='sim'||!selected)return
  if(e.target.closest('#timeDeck,#shotPane,#epdscope,[data-fu-pulse],[data-life],#space')&&(e.target.id!=='space'||e.code==='Space'))pause()
  else if((following||playing)&&e.target.closest('#analysisToggle,#details,#layoutToggle,dialog'))pause()
 }
 for(const event of ['pointerdown','keydown'])document.addEventListener(event,hold,true)
 dialog.addEventListener('close',lock)
 new MutationObserver(()=>{if(mode!=='sim'&&dialog.open){pause();lock()}}).observe(dialog,{attributes:true,attributeFilter:['open']})
 refresh()
 let clockTimer,lastGate=null
 function onClock(){
  clock.syncShot()
  if(!mutating)reg?.tick(read().ns)
  if(mode!=='sim'&&!mutating)gate()
  if(mode==='sim'&&remote&&!mutating&&read().ns!==lastGate){
   clearTimeout(clockTimer)
   const old=fusion.data;gates.source();fusion.clear(true);cancelModel();lastGate=read().ns
   if(old)movie.source(null,'模型待更新')
   if(old)queueMicrotask(()=>{if(!fusion.data&&remote&&mode==='sim')repaint(true)})
   values(null,'外部模型');status('时刻已变化')
   $('#stamp').textContent='PP '+lastGate.toFixed(2)+' ns'
   clockTimer=setTimeout(()=>model(),190)
  }
 }
 function sampleGate(t){
  if(mutating||mode==='sim'||!selected?.shot||Math.abs(selected.ppNs-t)<.0005)return false
  const [lo,hi]=clock.bounds()
  const i=run.frames.findIndex((v,k)=>k>=lo&&k<=hi&&v.shot?.id===selected.shot.id&&Math.abs(v.ppNs-t)<.0005)
  if(i<0)return false
  pause();frameAt(i);return true
 }
 reg=regression({icon,save,desk,repaint,focusGate,goto:t=>movie.go(t),time:()=>read().ns,apply:()=>{if(selected)frameAt(run.frames.indexOf(selected));else lock()},pause,openRun,simulation:()=>mode==='sim'?read().p:sim.p,
  sourceSettings,history:()=>{
   catalog()
   show('本机历史记录',`<form id="connection" class="ui"><label>选择基准记录<select id="regHistory"></select></label>
   <p>切换基准后将清空逐帧覆盖，B 恢复为本地模型。</p>
   <div class="connError" role="alert"></div>
   <div class="connActions"><button type="button" id="cancelSource">取消</button><button class="primary" id="useSource">载入记录</button></div></form>`)
   const pick=$('#regHistory'),apply=$('#useSource')
   pick.replaceChildren(...[...history.options].map(o=>o.cloneNode(true)))
   if(history.disabled){pick.disabled=apply.disabled=true;$('.connError').textContent='暂无记录。可载入 JSON 或先接入实时数据。'}
   $('#cancelSource').onclick=()=>dialog.close()
   $('#connection').onsubmit=async e=>{
    e.preventDefault();apply.disabled=true
    try{
     const r=await storage.read(pick.value)
     if(!dialog.open||!pick.isConnected)return
     if(mode!=='replay')change('replay',false,true,true)
     ++cycle;openRun(r);dialog.close()
    }catch(e){if(pick.isConnected){$('.connError').textContent=info(e);apply.disabled=false}}
   }
  },
  state:()=>({mode,run,f:selected}),address:()=>base,
  seek:i=>{pause();frameAt(i)},bounds:clock.bounds,hideClock:()=>clock.open(false),
  change:(k,empty=false)=>change(k,false,empty,empty),
  solve:async(r,f,inputs,signal)=>{
   const q={format:MODEL,inputVersion:VERSION,requestId:uid('reg'),timeNs:String(timeOf(r,f)),inputs,ppNs:f.ppNs}
   return response(await json(base+'/v1/model',signal,q),q)
  }})
 initGates(()=>{repaint();reg?.retime()})
 if(location.hash==='#regression'||(!location.hash&&document.body.hasAttribute('data-regression')))reg.toggle(true)
 function liveChannel(){
  if(mode!=='live'||reg?.active)return null
  const off=reason=>({kind:'readonly',reason})
  if(!running||!selected)return off('尚未连接实时流')
  if(!following)return off('回看中，返回最新帧后可下发')
  if(issue||Date.now()-lastFrameAt>5000)return off('数据更新中断')
  if(channel?.kind==='virtual'&&['demo','model'].includes(run.source))return {kind:'virtual'}
  if(channel?.kind==='device'&&run.source==='device'&&Array.isArray(channel.writable)){
   if(base!==location.origin)return off('请从设备网关同源页面打开')
   if(selected.actuators?.interlock!=='open')return off('设备联锁未放行')
   return {kind:'device',writable:channel.writable}
  }
  return off('未接入实时下发驱动')
 }
 function prepareWrite(context,values,expected){
  const c=liveChannel()
  requireThat(c&&c.kind===context.kind&&context.run===run?.id&&cycle===context.cycle&&c.kind!=='readonly',
   c?.reason||'实时源已变化，请重新预览')
  const device=c.kind==='device'
  if(device)requireThat(Object.keys(values).every(id=>c.writable.includes(id)),'参数不在设备授权范围')
  const request={requestId:uid('cmd'),run:run.id,values,expected}
  const frame=run.frames.at(-1)
  command(request,run.id,frame,device)
  const ticket={...request,device,cycle,afterNs:frame.timeNs}
  return {ticket,async send(token){
   const ack=virtual?virtual.send(request,run.id,frame):
    await json(base+'/v1/actuators/apply',fetcher.signal,request,maxBatch,token)
   requireThat(ack?.accepted===true&&ack.requestId===request.requestId&&ack.run===request.run,'实时请求未获确认')
   if(ns(ack.afterNs)>ns(ticket.afterNs))ticket.afterNs=ack.afterNs
  }}
 }
 function readback(ticket){
  requireThat(cycle===ticket.cycle&&run?.id===ticket.run,'实时源已切换，无法确认原请求')
  return verifyEcho(ticket,run.id,run.frames)
 }
 function currentSource(){
  const f=mode==='sim'?fusion.data?.f:selected
  const c=liveChannel()
  return {mode,...(c?{control:{...c,cycle,run:run?.id}}:{}),regression:!!reg?.active,editable:mode==='sim'||!!reg?.editable,
   ...(f?{source:mode==='sim'?'model':run.source,run:mode==='sim'?null:run.id,
    utcNs:mode==='sim'?f.timeNs:String(timeOf(run,f)),frame:f}:{})}
 }
 function recalibrate(){
  gates.syncConfiguration()
  if(reg?.active)reg.recalibrate()
  else if(mode!=='sim')fusion.recalibrate()
  else if(mode==='sim'&&remote)model(true)
 }
 return {currentSource,prepareWrite,readback,recalibrate,change,model,onClock,inlineResults:reg.inlineResults,sampleGate,receiving:()=>mode!=='sim',blocked:()=>mode!=='sim'&&!reg?.editable&&!mutating,lock}
}
