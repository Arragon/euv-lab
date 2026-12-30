import {gates} from './gates.mjs'
import {shotAt} from '../src/timeline.mjs'
import {geometry} from '../connect/compare.mjs'
import {fields,sections,byId,readings,sourceFields,checkValues,checkedStatic,liveInputs,pack,unpackConfig,staticOnly,scope,STATE,destination,splitSelection} from '../src/config.mjs'
import {cal,factory,installCalibration} from '../src/calibration.mjs'
import {snapshot} from '../src/records.mjs'
const key='euv.control.1'
const entries=Object.entries
const fmt=n=>typeof n==='number'?String(+n.toPrecision(10)):'—'
const display=(f,n)=>f.choices?.[n]??fmt(n)
const target=(ids,v)=>Object.fromEntries([...ids].map(k=>[k,v[k]]))
const fileName=s=>s.replace(/[^\p{L}\p{N} _.-]/gu,'_')
const setText=(el,s)=>{if(el.textContent!==s)el.textContent=s}
function el(tag,parent,text,cls){
 const e=document.createElement(tag)
 if(cls)e.className=cls
 if(text!==undefined)e.textContent=text
 parent.append(e)
 return e
}
export function controlCenter({icon,notify,save,source,read,fork,refresh,prepareWrite,readback}){
 const button=el('button',document.querySelector('.benchHeader .actions'),undefined,'sub')
 button.id='configOpen';button.title='控制后台';button.setAttribute('aria-label',button.title)
 button.setAttribute('aria-haspopup','dialog');button.innerHTML=icon('settings',18)
 const dialog=el('dialog',document.body,undefined,'ui')
 dialog.id='configPanel';dialog.setAttribute('aria-labelledby','cfgTitle')
 dialog.innerHTML=`
 <div class="cfgTop"><h2 id="cfgTitle">${icon('settings',18)} 控制后台</h2>
 <button id="cfgParams">系统参数</button><button id="cfgLibrary">配置库</button>
 <span class="cfgSpace"></span><button id="cfgImport" class="sub">${icon('up')}载入本地配置</button>
 <input type="file" id="cfgFile" accept=".json,application/json" hidden>
 <button class="sub" id="cfgLive">${icon('download')}导出实时状态</button>
 <button id="cfgClose" aria-label="关闭控制后台">${icon('close')}</button></div>
 <div class="cfgTools">
 <div id="cfgDomains" role="group" aria-label="参数分类">
 <button id="cfgStatic">${icon('sliders',16)}静态参数</button><button id="cfgRuntime">${icon('activity',16)}实时状态</button></div>
 <label>${icon('search',16)}<input id="cfgQuery" type="search" placeholder="搜索参数、部件或 API 路径" aria-label="搜索参数、部件或 API 路径"></label>
 <span class="cfgSpace"></span><span id="cfgSummary"></span>
 <button data-scope="static" class="sub" title="全局静态参数，不包括运行状态">全选静态</button><button data-scope="all" class="sub" title="全部参数，含实时状态">全部参数</button>
 <button id="cfgSelected">已选 0</button><button id="cfgClear">清空</button></div>
 <div class="cfgBody"><div id="cfgTree"></div><div class="cfgRight">
 <div class="cfgBar"><b id="cfgPath"></b><span id="cfgCount"></span><span id="cfgFrame"></span><span class="cfgSpace"></span><button id="cfgFork" class="sub">复制到仿真</button><button id="cfgDefaults">恢复默认值</button></div>
 <div id="cfgList"></div><div id="cfgNote"></div></div></div>
 <div class="cfgFoot"><span id="cfgMessage" role="status"></span><button id="cfgDiscard">放弃草稿</button>
 <label id="cfgAuth" hidden>执行器令牌 <input id="cfgToken" type="password" autocomplete="off" spellcheck="false"></label>
 <button id="cfgReceipt" class="sub" hidden>导出回执</button><button id="cfgRetry" class="sub" hidden>重新回读</button>
 <button id="cfgDone" class="primary" hidden>完成</button>
 <label id="cfgNameBox">名称 <input maxlength="80" id="cfgName" placeholder="配置名称"></label>
 <button id="cfgStar" title="收藏配置" aria-label="收藏配置">${icon('star',18)}</button>
 <button id="cfgExport" class="sub">${icon('download',16)}导出所选</button>
 <button id="cfgPreview" class="primary">预览差异</button>
 <button id="cfgBack" class="sub">返回编辑</button><button id="cfgApply" class="primary">保存并刷新</button></div>`
 const $=s=>dialog.querySelector('#cfg'+s),tree=$('Tree'),list=$('List'),query=$('Query'),name=$('Name')
 const presets=[...dialog.querySelectorAll('[data-scope]')]
 let context,plan,receipt,busy=false
 const count=v=>Object.keys(v).length
 const route=f=>destination(f,context)
 const label={static:'静态配置',live:'实时下发',model:'模型输入',blocked:'下发受限',archive:'仅存档'}
 const touched=new Set()
 let domain='static',latest={},lastFrame=null,clockTimer
 const belongs=(f,d=domain)=>(f.kind==='static')===(d==='static')
 const mixed=()=>part==='selected'||!!query.value.trim()
 const result=()=>mode==='result'
 const reviewing=()=>mode==='review'||result()
 let memoryOnly=false
 try{localStorage.getItem(key)}catch{memoryOnly=true}
 const store=()=>JSON.parse(localStorage.getItem(key)||'{"items":[],"static":{},"inputs":{}}')
 let db={items:[],static:{},inputs:{}},broken='',revision=0,pending,remoteName=''
 let mode='edit',part='schupp.S1',system='sensor',selected=new Set(),current,draft,available=fields
 let view=[],changed=false,review,origin='',favorite=false,library='history',savedQuery='',locked=false,held=''
 const tell=(s,error=false)=>{setText($('Message'),s);$('Message').classList.toggle('wrong',error);$('Message').title=s}
 function attempt(fn){try{return fn()?.catch?.(e=>tell(e.message,true))}catch(e){tell(e.message,true)}}
 const download=(v,label)=>save(JSON.stringify(v,null,2),fileName(label)+'.json','application/json')
 const snap=()=>{
  const {p,r,ns}=read(),provider=structuredClone(source())
  const samples={}
  for(const k of ['S','P','E']){
   const g=gates[k]
   if(g)samples[k]={ppNs:g.t,mpNs:g.dt,seq:g.frame?.seq,timeNs:g.frame?.timeNs,
    issue:g.error||g.issue||g.warning||g.localError||null,
    measurements:structuredClone(g.frame?.measurements?.filter(m=>m.channel.startsWith(k)))}
  }
  return {format:STATE,created:new Date().toISOString(),ppNs:ns,...provider,samples,scene:geometry(shotAt(p,r,ns),r),model:snapshot(p),calibration:{...cal}}
 }
 function install(v,input={}){
  const next=liveInputs(read().p,input),before={...cal},old=read().p
  const updated=installCalibration(v)
  try{refresh(next,updated)}
  catch(e){installCalibration(before);refresh(old,true);throw e}
 }
 function persist(next){
  if(broken)throw Error(broken)
  if(memoryOnly){db=next;return}
  if((store().serial||0)!==(db.serial||0))throw Error('其他页面已修改配置，请导出草稿后刷新页面')
  next.serial=(db.serial||0)+1
  try{localStorage.setItem(key,JSON.stringify(next))}
  catch{throw Error('本地存储不可写或已满，请先导出所选')}
  db=next
 }
 function sample(){
  const s=snap()
  latest={};lastFrame=null;domain='static'
  context={mode:s.mode,regression:s.regression,editable:s.editable,control:s.control}
  current={...readings(s.model),...sourceFields(s.frame)};locked=!s.editable
  held=(s.regression?'模型 B':s.mode==='sim'?'本地仿真':s.mode==='live'?(s.control?.kind==='virtual'?'虚拟实时流':s.control?.kind==='device'?'实时设备':'实时快照'):'历史快照')+
   (s.frame?' · 帧 '+s.frame.seq:'')+' · PP '+fmt(s.ppNs)+' ns'
 }
 function edit(f){return !['archive','blocked'].includes(route(f))}
 function reset(){
  receipt=plan=null;touched.clear();$('Token').value=''
  sample();draft={...current};changed=false;selected.clear();available=fields.filter(f=>Object.hasOwn(current,f.id))
  name.value='配置 '+new Date().toLocaleString('sv-SE').slice(0,19)
  favorite=false;origin='';query.value='';part='schupp.S1';system='sensor';mode='edit'
 }
 function toggleStar(){
  $('Star').setAttribute('aria-pressed',favorite)
  $('Star').title=favorite?'取消收藏':'收藏配置'
 }
 function mark(items){
  const n=items.reduce((a,f)=>a+Number(selected.has(f.id)),0)
  return n===0?'none':n===items.length?'all':'some'
 }
 function checkbox(parent,items,title,fn){
  const b=el('input',parent);b.type='checkbox';b.setAttribute('aria-label',title)
  b.onchange=()=>{for(const f of items)b.checked?selected.add(f.id):selected.delete(f.id);changed=true;sync();fn?.()}
  b.update=()=>{const status=mark(items);b.checked=status==='all';b.indeterminate=status==='some';b.disabled=!items.length}
  b.update()
 }
 function sync(){
  for(const b of dialog.querySelectorAll('input[type=checkbox]'))b.update()
  const n=selected.size
  $('Selected').textContent='已选 '+n
  $('Selected').setAttribute('aria-pressed',part==='selected')
  $('Export').disabled=$('Preview').disabled=!n
  $('Discard').hidden=!(changed||origin)||mode!=='edit'
  toggleStar()
  if(mode!=='library')tell((reviewing()?'已选 '+n+' 项 · ':'')+(mode==='edit'&&context.control&&lastFrame?'采样基准 · '+held:held))
  if(memoryOnly)tell('配置仅在本页有效，请导出 JSON。',true)
  if(pending)tell('网关有新配置。请关闭后同步，可先导出草稿。',true)
 }
 function jump(s,k){
  system=s;part=k;query.value='';render();list.scrollTop=0;tree.querySelector('.chosen button')?.focus({preventScroll:true})
 }
 function nav(label,on,fn,items){
  const row=el('div',tree,undefined,'cfgNav'+(on?' chosen':''))
  if(items)checkbox(row,items,'选择 '+label)
  const b=el('button',row,label)
  b.setAttribute('aria-pressed',on);b.onclick=fn
  return row
 }
 function navigation(){
  const y=tree.scrollTop
  tree.replaceChildren()
  if(mode==='library'){
   for(const [id,title] of [['history','历史配置'],['saved','我的收藏']])nav(title,library===id,()=>{library=id;render()})
  }else if(reviewing()){
   const tabs=[['diff',result()?'执行结果':'有变化'],...['static','live','model','blocked'].map(k=>[k,label[k]]),
    ['same','未变化'],['archive','仅存档'],['all','全部所选']]
   for(const [id,title] of tabs){
    const n=review.filter(f=>matches(f,id)).length
    if(n||id==='all')nav(title+'　'+n,filter===id,()=>{filter=id;render()})
   }
  }else{
   const runtime=domain==='runtime'
   el('b',tree,runtime?'运行输入':'系统与部件','cfgMini')
   const inputs=available.filter(f=>f.kind==='input')
   if(runtime&&inputs.length)nav('全部设定值',part==='inputs',()=>jump('','inputs'),inputs)
   for(const [id,title] of entries(sections)){
    const items=available.filter(f=>belongs(f)&&f.system===id)
    if(runtime&&id==='output'&&available.some(f=>f.readOnly))el('b',tree,'结果与回读','cfgMini')
    if(!items.length)continue
    const open=id===system
    const row=nav(title,!part&&open,()=>jump(id,''),items)
    row.querySelector('button').insertAdjacentHTML('afterbegin',icon(open?'down':'right',14))
    if(open)for(const k of new Set(items.map(f=>f.part))){
     const a=items.filter(f=>f.part===k)
     nav(a[0].title,part===k,()=>jump(id,k),a).classList.add('branch')
    }
   }
  }
  tree.scrollTop=y
 }
 let filter='diff'
 const category=f=>route(f)==='archive'?'archive':draft[f.id]===current[f.id]?'same':route(f)
 const matches=(f,id)=>id==='all'||(id==='diff'?!['archive','same'].includes(category(f)):category(f)===id)
 function routeCell(row,f){
  const id=f.id,k=category(f),action=el('td',row)
  action.dataset.route=k
  if(k==='same'){action.textContent='未变化';return}
  if(k==='archive'){action.textContent=label.archive;return}
  const report=receipt?.items[id]
  if(!report){
   const d=draft[id]-current[id]
   action.textContent=k==='blocked'?'未授权':f.choices||!Number.isFinite(d)?'—':(d>0?'+':'')+fmt(d)
   action.classList.add('cfgNum')
   return
  }
  action.dataset.state=report.status==='已确认'?'ok':report.status==='等待读回'?'waiting':'warning'
  el('span',action,report.status)
  if(Number.isFinite(report.value))el('small',action,display(f,report.value)+' '+f.unit)
 }
 function valueControl(f,parent){
  const id=f.id
  const b=el(f.choices?'select':'input',parent)
  if(f.choices)f.choices.forEach((s,i)=>b.add(new Option(s,i)))
  else{b.type='number';b.step=f.integer?'1':'any';b.min=f.min;b.max=f.max}
  b.dataset.field=id;b.setAttribute('aria-label',f.title+' · '+f.label);b.value=draft[id]??''
  b.oninput=()=>{
   draft[id]=b.value===''?null:Number(b.value);selected.add(id);touched.add(id);changed=true
   b.closest('tr').classList.toggle('modified',draft[id]!==current[id])
   b.setAttribute('aria-invalid',!b.value||!b.validity.valid);sync()
  }
 }
 function table(){
  const reviewMode=reviewing(),term=query.value.toLowerCase().trim()
  const rows=reviewMode?review.filter(f=>matches(f,filter)):
    part==='selected'?available.filter(f=>selected.has(f.id)):available
  view=rows.filter(f=>term?term.split(/\s+/).every(t=>[f.label,f.title,f.id,f.unit,sections[f.system]].join(' ').toLowerCase().includes(t)):
   reviewMode||part==='selected'||belongs(f)&&(part==='inputs'?f.kind==='input':part?f.part===part:f.system===system))
  const title=result()?'保存后回读':reviewMode?'保存前核对':term?'搜索结果':part==='selected'?'已选参数':part==='inputs'?'全部设定值':sections[system]+(part?'　/　'+(view[0]?.title||''):'')
  setText($('Path'),title);$('Count').textContent=view.length+' 项'
  const live=!!context.control&&view.some(f=>f.kind!=='static')
  $('Frame').hidden=!live||reviewMode
  const table=el('table',list),head=el('tr',el('thead',table))
  if(!reviewMode)checkbox(el('th',head),view,'全选当前结果')
  for(const t of ['参数',reviewMode?'原值':live?'当前读数':domain==='static'&&!mixed()?'标定值':'当前值',reviewMode?'目标值':'设定值','单位',result()?'状态与回读':reviewMode?'变化量':'允许范围'])el('th',head,t)
  const groups=new Map()
  for(const f of view){
   const group=reviewMode?category(f):!mixed()?'single':f.kind
   if(!groups.has(group))groups.set(group,[])
   groups.get(group).push(f)
  }
  const titles=reviewMode?{...label,same:'未变化'}:{static:'静态参数',input:'实时状态 · 运行输入',output:'实时状态 · 计算结果',source:'实时状态 · 源端回读'}
  for(const [group,items] of groups){
   const body=el('tbody',table)
   body.dataset.scopeGroup=group
   if(group!=='single'){
    const heading=el('tr',body,undefined,'cfgGroup'),cell=el('td',heading)
    cell.colSpan=reviewMode?5:6
    cell.innerHTML=icon(group==='static'?'sliders':group==='same'?'check':group==='archive'?'book':'activity',16)
    el('b',cell,titles[group]);el('span',cell,String(items.length))
   }
   for(const f of items){
   const row=el('tr',body),id=f.id;row.dataset.key=id
   row.classList.toggle('modified',draft[id]!==current[id]&&edit(f))
   if(!reviewMode)checkbox(el('td',row),[f],f.label,part==='selected'?render:null)
   const label=el('td',row)
   el('div',label,f.label);el('small',label,id)
   const value=el('td',row,display(f,reviewMode?current[id]:latest[id]??current[id]),'cfgNum')
   if(!reviewMode&&f.kind!=='static')value.dataset.latest=id
   value.title=String(current[id])
   const dest=el('td',row)
   if(reviewMode||!edit(f)){dest.textContent=!reviewMode&&f.readOnly&&!origin?'—':display(f,draft[id]);dest.className='cfgNum';dest.title=String(draft[id])}
   else valueControl(f,dest)
   el('td',row,f.unit==='1'?'':f.unit)
   if(reviewMode)routeCell(row,f)
   else{
    const cell=el('td',row,!edit(f)?(f.kind==='output'?'计算值 · 只读':route(f)==='blocked'?'下发受限':'源端 · 只读'):
     f.choices?'枚举':fmt(f.min)+' – '+fmt(f.max))
    if(/^source.read[XYZ]$/.test(id)){
     const to='inputs.'+id.at(-1).toLowerCase()
     if(available.some(x=>x.id===to&&edit(x)))el('button',cell,'调设定','link').onclick=()=>{
      part='';query.value=to;render();list.querySelector('[data-field]')?.focus()
     }
    }
   }
  }
  }
  if(live&&!reviewMode)refreshValues(true)
  if(!view.length)el('p',list,term?'无匹配参数，请更换搜索词。':'此范围没有参数。','cfgEmpty')
  $('Defaults').hidden=reviewMode||!view.some(edit)
  $('Defaults').textContent='本页恢复默认'
  $('Fork').hidden=!locked||reviewMode
  const c=context.control
  $('Note').textContent=result()?receipt.note:
   reviewMode&&count(plan.blocked)?(c?.reason||'部分参数未获设备授权')+'。返回编辑并取消受限项后再保存。':
   reviewMode&&count(plan.live)?(c.kind==='device'?'将向设备下发':'将向虚拟流下发')+'，以新帧回读为准。下发失败时已保存的静态配置仍保留。':
   reviewMode?'仅更新有变化的可写项。计算结果和源端记录仅随配置存档。':
   c?.kind==='readonly'?c.reason+'。可复制到仿真后修改。':
   c&&live?'当前读数随帧更新。改过的设定值保持不变，预览时固定对比帧。':
   locked?'当前为只读记录。静态设置可调，运行输入需复制到仿真后修改。':
   system==='sensor'?'球坐标以 PF 为原点，θ 从 −Z 起算，φ 从 +X 朝 +Y 起算。视场偏移沿图像 u、v 轴。':
   '参数路径与 API 一致。X 沿锡滴下落，Y 为横向，Z 从 PF 指向 IF。修改会自动勾选对应参数。'
 }
 function refreshValues(force=false){
  if(mode!=='edit'||!context.control||$('Frame').hidden||!dialog.open&&!force)return
  const s=source(),f=s.frame
  if(!f||s.run!==context.control.run){$('Frame').textContent='数据源已变更';return}
  if(!force&&lastFrame===f){if(s.control?.kind==='readonly')$('Frame').textContent='快照  '+f.seq;return}
  lastFrame=f
  $('Frame').textContent=(s.control?.kind==='readonly'?'快照':'当前帧')+'  '+f.seq
  latest={...readings(snapshot(read().p)),...sourceFields(f)}
  for(const cell of list.querySelectorAll('[data-latest]')){
   const id=cell.dataset.latest,v=latest[id]
   cell.textContent=display(byId.get(id),v);cell.title=v==null?'未上报':String(v)
   if(touched.has(id)||v==null)continue
   const input=cell.nextElementSibling.firstElementChild
   if(input===document.activeElement)continue
   current[id]=draft[id]=v
   if(input)input.value=v
  }
 }
 function switchDomain(next){
  domain=next
  const a=available.filter(f=>belongs(f))
  if(!a.length)return
  const showInputs=next==='runtime'&&a.some(f=>f.kind==='input')
  const first=a.find(f=>f.part==='schupp.S1')||a[0]
  jump(showInputs?'':first.system,showInputs?'inputs':first.part)
  tree.scrollTop=0
  $(next==='runtime'?'Runtime':'Static').focus()
 }
 function load(config){
  const v=unpackConfig(config)
  if(changed&&!confirm('载入将替换当前未保存的草稿，是否继续？'))return
  reset();name.value=v.name;origin=v.name;favorite=config.favorite===true
  draft={...current,...v.values};selected=new Set(Object.keys(v.values))
  for(const id of selected)touched.add(id)
  available=fields.filter(f=>selected.has(f.id))
  domain=available[0].kind==='static'?'static':'runtime'
  part='selected';system=available[0].system;render()
 }
 function libraryList(){
  const items=db.items.filter(v=>(library!=='saved'||v.favorite)&&v.name.toLowerCase().includes(query.value.toLowerCase().trim()))
  $('Path').textContent=library==='saved'?'我的收藏':'历史配置';$('Count').textContent=items.length+' 项'
  $('Defaults').hidden=$('Fork').hidden=true
  $('Note').textContent='载入后可重新选择范围。预览并确认前，工作台保持原值。'
  if(!items.length)el('p',list,query.value?'没有匹配的配置。':'暂无配置。保存当前参数或载入本地 JSON。','cfgEmpty')
  for(const item of items){
   const row=el('div',list,undefined,'cfgRecord')
   const star=el('button',row);star.innerHTML=icon('star');star.setAttribute('aria-pressed',item.favorite)
   star.setAttribute('aria-label',(item.favorite?'取消收藏 ':'收藏 ')+item.name)
   star.onclick=()=>attempt(()=>{
    persist({...db,items:db.items.map(v=>v===item?{...v,favorite:!v.favorite}:v)})
    render();tell(item.favorite?'已取消收藏':'已收藏')
   })
   const meta=el('div',row);el('b',meta,item.name);el('small',meta,new Date(item.created).toLocaleString()+' · '+Object.keys(item.values).length+' 项')
   el('button',row,'导出','sub').onclick=()=>download(item,item.name)
   el('button',row,'载入','sub').onclick=()=>attempt(()=>load(item))
  }
 }
 function render(){
  const lib=mode==='library',check=reviewing()
  const done=result(),device=context.control?.kind==='device'
  $('Done').hidden=$('Receipt').hidden=!done
  $('Retry').hidden=!done||busy||receipt.ok
  $('Done').disabled=$('Close').disabled=$('Receipt').disabled=busy
  $('Auth').hidden=!(mode==='review'&&device&&count(plan.live))
  $('Apply').disabled=!!(check&&count(plan.blocked))
  $('Apply').textContent=check&&count(plan.live)?'保存并下发':'保存并刷新'
  $('Summary').textContent=check?['static','model','live','blocked','archive'].filter(k=>count(plan[k])).map(k=>label[k]+' '+count(plan[k])).join('　'):''

  dialog.dataset.mode=mode
  dialog.dataset.domain=!check&&!lib&&!mixed()?domain:'all'
  $('Frame').hidden=true
  for(const [b,d] of [['Static','static'],['Runtime','runtime']]){
   $(b).disabled=!available.some(f=>belongs(f,d))
   $(b).setAttribute('aria-pressed',dialog.dataset.domain===d)
  }
  const fixed=domain==='static'
  presets[0].dataset.scope=domain
  presets[0].disabled=$(fixed?'Static':'Runtime').disabled
  presets[0].textContent=fixed?'全选静态':'全选实时'
  presets[0].title=fixed?'全局静态参数，不包括运行状态':'全部运行输入、计算结果和可用回读'

  $('Params').setAttribute('aria-pressed',!lib);$('Library').setAttribute('aria-pressed',lib)
  $('Params').disabled=$('Library').disabled=$('Import').disabled=check
  query.placeholder=lib?'搜索配置名称':'搜索参数、部件或 API 路径'
  navigation();list.replaceChildren()
  if(lib){libraryList();tell('配置库 · 当前浏览器')}
  else{table();sync()}
  if(done)tell(receipt.message+(!busy&&pending?' · 关闭后同步新配置':''),!busy&&!receipt.ok)
  else if(broken)tell(broken,true)
  else if(memoryOnly)tell('浏览器不提供本地存储，配置仅在本页有效。可导出 JSON。',true)
 }
 function selection(){
  // Freeze a single frame at the boundary, including fields outside the
  // scrolled/filter view. A checkbox alone must never issue a drifting setpoint.
  if(mode==='edit'&&context.control){
   const s=source()
   if(s.run!==context.control.run||s.control?.cycle!==context.control.cycle||!s.frame)throw Error('数据源已变更，请重新读取')
   const now={...readings(snapshot(read().p)),...sourceFields(s.frame)}
   for(const id of selected){
    if(!touched.has(id)&&!Object.hasOwn(now,id))throw Error('当前帧缺少 '+id+'，请取消勾选或等待新帧')
    current[id]=now[id]
    if(!touched.has(id))draft[id]=now[id]
   }
   held=(s.control.kind==='virtual'?'虚拟实时流':s.control.kind==='device'?'实时设备':'实时快照')+' · 帧 '+s.frame.seq+' · PP '+fmt(s.frame.ppNs)+' ns'
  }
  const values=checkValues(target(selected,draft))
  return pack(name.value,values,{favorite,context:held})
 }
 function preview(){
  const v=selection(),a=staticOnly(v.values)
  if(Object.keys(a).length)checkedStatic(a,cal)
  plan=splitSelection(v.values,current,context)
  if(count(plan.model))liveInputs(read().p,plan.model)
  if(count(plan.live)&&!count(plan.blocked))prepareWrite(context.control,plan.live,target(Object.keys(plan.live),current))
  review=fields.filter(f=>selected.has(f.id));filter=review.some(f=>matches(f,'diff'))?'diff':'all'
  savedQuery=query.value;query.value='';mode='review';render();$('Back').focus()
 }
 function back(){$('Token').value='';query.value=savedQuery;mode='edit';render();$('Preview').focus()}
 async function confirmLive(send){
  busy=true
  const {ticket}=receipt
  receipt.message=send?'正在下发，等待新帧…':'正在重新读取，未重复下发…'
  receipt.note='请求 '+ticket.requestId+' · 记录 '+ticket.run
  render()
  try{
   if(send)await send()
   receipt.message='等待匹配请求号的新帧…';render()
   const end=Date.now()+6000
   let echo
   do{
    echo=readback(ticket)
    if(echo?.ok)break
    await new Promise(resolve=>setTimeout(resolve,150))
   }while(Date.now()<end)
   if(echo){
    Object.assign(receipt.items,echo.fields)
    receipt.note='帧 '+echo.seq+' · '+echo.timeNs+' ns · '+ticket.requestId
    receipt.frame={seq:echo.seq,timeNs:echo.timeNs}
   }
   for(const id of Object.keys(plan.live))if(!echo)receipt.items[id]={status:'回读超时'}
   receipt.ok=!!echo?.ok
   const verified=Object.values(receipt.items).filter(v=>v.status==='已确认').length
   receipt.message='已确认 '+verified+' / '+count(receipt.items)+' 项'+(receipt.ok?' · 已生效':echo?' · 请核对差异':' · 未收到匹配帧')
  }catch(e){
   for(const id of Object.keys(plan.live))receipt.items[id]={status:'未确认'}
   receipt.message='实时下发未确认 · '+e.message
  }finally{busy=false;render();$('Done').focus()}
 }
 async function apply(){
  if(busy||mode!=='review')return
  if(pending)throw Error('网关已发布新版本。请先导出草稿，关闭后同步。')
  if(count(plan.blocked))throw Error('存在受限项，请重新选择')
  const v=selection(),a=checkedStatic({...cal,...plan.static}),before=db
  const prior={...cal},priorInputs=target(Object.keys(plan.model),readings(snapshot(read().p)))
  const live=count(plan.live),model=count(plan.model)
  const now=source()
  if(context.mode!==now.mode||context.regression!==now.regression)throw Error('数据源已变更，请重新预览')
  if(model){
   const fresh=readings(snapshot(read().p))
   if(!now.editable||Object.keys(plan.model).some(id=>fresh[id]!==current[id]))throw Error('模型输入已变化，请重新读取当前工况再预览')
  }
  const write=live?prepareWrite(context.control,plan.live,target(Object.keys(plan.live),current)):null
  const token=write?.ticket.device?$('Token').value:''
  if(write?.ticket.device&&!token){$('Token').focus();throw Error('请填写独立的执行器令牌')}
  $('Token').value=''
  const input=now.mode==='sim'?Object.fromEntries(entries(v.values).filter(([id])=>byId.get(id).kind==='input')):{}
  persist({...db,items:[v,...db.items],static:a,inputs:{...db.inputs,...input}})
  const items={}
  try{
   install(a,plan.model)
   const actual=readings(snapshot(read().p)),saved=memoryOnly?db:store()
   for(const [id,n] of entries({...plan.static,...plan.model})){
    if(actual[id]!==n||(byId.get(id).kind==='static'?saved.static[id]!==n:now.mode==='sim'&&saved.inputs[id]!==n))
     throw Error(id+' 本地回读不一致，未下发')
    items[id]={value:actual[id],status:'已确认'}
   }
  }catch(e){try{install(prior,priorInputs)}finally{persist(before)}throw e}
  changed=false
  if(write){
   for(const id of Object.keys(plan.live))items[id]={status:'等待读回'}
   receipt={name:v.name,created:new Date().toISOString(),ticket:write.ticket,items,ok:false,targets:{...plan.static,...plan.live}}
   mode='result';filter='diff';query.value=''
   return confirmLive(()=>write.send(token))
  }
  dialog.close()
  notify((memoryOnly?'仅本页有效 · 「':'已保存「')+v.name+'」 · 已回读确认 '+count(items)+' 项')
 }
 function close(){
  if(busy)return
  if(changed&&!confirm('放弃未保存的配置草稿并关闭？'))return
  dialog.close()
 }
 $('Static').onclick=()=>switchDomain('static')
 $('Runtime').onclick=()=>switchDomain('runtime')
 button.onclick=()=>{
  reset()
  if(context.control){domain='runtime';system='';part='inputs'}
  render();dialog.showModal();query.focus()
  clockTimer=setInterval(refreshValues,300)
 }
 dialog.oncancel=e=>{e.preventDefault();mode==='review'?back():close()}
 dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&e.target===query)e.preventDefault()}
 dialog.onclose=()=>{clearInterval(clockTimer);$('Token').value='';button.focus();if(pending)publish(pending)}
 $('Close').onclick=$('Done').onclick=close
 $('Retry').onclick=()=>{if(result()&&!busy)confirmLive()}
 $('Receipt').onclick=()=>download(receipt,receipt.name+'-下发回执')
 $('Live').onclick=()=>attempt(()=>{const s=snap();download(s,(name.value.trim()||'当前')+'-实时状态');tell('已导出当前状态 · '+s.created)})
 $('Import').onclick=()=>$('File').click()
 $('File').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  try{
   if(f.size>4*1024*1024)throw Error('配置文件超过 4 MiB')
   const data=JSON.parse(await f.text())
   if(dialog.open&&!reviewing())load(data)
  }catch(e){tell(e instanceof SyntaxError?'JSON 格式错误，已保留原草稿':e.message,true)}
 }
 $('Library').onclick=()=>{if(mode!=='library')savedQuery=query.value;mode='library';query.value='';render()}
 $('Params').onclick=()=>{if(mode==='library'){mode='edit';query.value=savedQuery;render()}}
 $('Selected').onclick=()=>jump('','selected')
 $('Clear').onclick=()=>{selected.clear();changed=true;if(part==='selected')switchDomain(domain);else sync()}
 $('Defaults').onclick=()=>{
  for(const f of view)if(edit(f)){draft[f.id]=f.value;selected.add(f.id);touched.add(f.id)}
  changed=true;render()
 }
 $('Defaults').title='将当前列表的可编辑项设为默认值并选中'
 $('Discard').onclick=()=>{if(confirm('放弃当前草稿并重新读取参数？')){reset();render()}}
 $('Star').onclick=()=>{favorite=!favorite;toggleStar()}
 $('Export').onclick=()=>attempt(()=>{const v=selection();download(v,v.name);tell('已导出 '+v.name)})
 $('Fork').onclick=()=>{if(!changed||confirm('将当前记录复制到仿真并重新读取参数，是否放弃草稿？')){fork();reset();render()}}
 $('Preview').onclick=()=>attempt(preview);$('Apply').onclick=()=>attempt(apply);$('Back').onclick=back
 for(const b of presets)b.onclick=()=>{
  selected=new Set(available.filter(f=>b.dataset.scope==='all'||belongs(f,b.dataset.scope)).map(f=>f.id))
  changed=true;jump('','selected')
 }
 query.oninput=()=>{render();list.scrollTop=0}
 try{
  if(!memoryOnly)db=store()
  if(!Array.isArray(db.items))throw Error()
  db.items.forEach(unpackConfig)
  if(Object.keys(db.inputs).some(k=>byId.get(k)?.kind!=='input'))throw Error()
  if(Object.keys(db.inputs).length)checkValues(db.inputs)
  if(db.items.length)install(checkedStatic({...factory,...db.static}),source().mode==='sim'?db.inputs:{})
 }catch{broken='配置存储不可读，请先导出所选配置';db={items:[],static:{},inputs:{}};notify(broken)}
 function publish(data){
  const v=checkedStatic(unpackConfig(data).values)
  install(v);revision=data.generation;remoteName=data.name;pending=null
  notify('已刷新网关配置 · '+remoteName+' · v'+data.version)
 }
 async function poll(){
  try{
   const r=await fetch('/v1/config/active?since='+revision,{cache:'no-store',signal:AbortSignal.timeout(4500)})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(!data.unchanged){
    if(dialog.open){if(pending?.generation!==data.generation){pending=data;sync()}}else publish(data)
   }
   button.title='控制后台'+(remoteName?' · 网关 '+remoteName:'')
  }catch{button.title='控制后台 · 网关配置同步失败，保留当前配置'}
  finally{setTimeout(poll,1800)}
 }
 if(document.body.hasAttribute('data-config-gateway')&&/^https?:$/.test(location.protocol))poll()
 // Browser automation uses the same preview/selection workflow as file import.
 window.EUVConfig=Object.freeze({
  schema:()=>structuredClone(fields),state:snap,
  capture:(name,select)=>pack(name,scope({...readings(snapshot(read().p)),...sourceFields(source().frame)},select)),
  stage:(config,select)=>{
   if(dialog.open&&(busy||result()))throw Error('请先关闭回读结果')
   const v=unpackConfig(config)
   if(!dialog.open)button.click()
   load({...config,values:scope(v.values,select)})
  }
 })
}
