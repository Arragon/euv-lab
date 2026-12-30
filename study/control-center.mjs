import {gates} from './gates.mjs'
import {shotAt} from '../src/timeline.mjs'
import {geometry} from '../connect/compare.mjs'
import {fields,sections,byId,readings,sourceFields,checkValues,checkedStatic,liveInputs,pack,unpackConfig,staticOnly,scope,STATE} from '../src/config.mjs'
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
export function controlCenter({icon,notify,save,source,read,fork,refresh}){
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
 <div class="cfgTools"><label>${icon('search',16)}<input id="cfgQuery" type="search" placeholder="搜索参数、部件或 API 路径" aria-label="搜索参数、部件或 API 路径"></label>
 <span class="cfgSpace"></span><span id="cfgCaption">选择范围</span>
 <button data-scope="static" class="sub">全局静态参数</button><button data-scope="all" class="sub">全部参数</button>
 <button id="cfgSelected">已选 0</button><button id="cfgClear">清空</button></div>
 <div class="cfgBody"><div id="cfgTree"></div><div class="cfgRight">
 <div class="cfgBar"><b id="cfgPath"></b><span id="cfgCount"></span><span class="cfgSpace"></span><button id="cfgFork" class="sub">复制到仿真</button><button id="cfgDefaults">恢复默认值</button></div>
 <div id="cfgList"></div><div id="cfgNote"></div></div></div>
 <div class="cfgFoot"><span id="cfgMessage" role="status"></span><button id="cfgDiscard">放弃草稿</button>
 <label id="cfgNameBox">名称 <input maxlength="80" id="cfgName" placeholder="配置名称"></label>
 <button id="cfgStar" title="收藏配置" aria-label="收藏配置">${icon('star',18)}</button>
 <button id="cfgExport" class="sub">${icon('download',16)}导出所选</button>
 <button id="cfgPreview" class="primary">预览差异</button>
 <button id="cfgBack" class="sub">返回编辑</button><button id="cfgApply" class="primary">保存并刷新</button></div>`
 const $=s=>dialog.querySelector('#cfg'+s),tree=$('Tree'),list=$('List'),query=$('Query'),name=$('Name')
 const presets=[...dialog.querySelectorAll('[data-scope]')]
 let memoryOnly=false
 try{localStorage.getItem(key)}catch{memoryOnly=true}
 const store=()=>JSON.parse(localStorage.getItem(key)||'{"items":[],"static":{},"inputs":{}}')
 let db={items:[],static:{},inputs:{}},broken='',revision=0,pending,remoteName=''
 let mode='edit',part='schupp.S1',system='sensor',selected=new Set(),current,draft,available=fields
 let view=[],changed=false,review,origin='',favorite=false,library='history',savedQuery='',locked=false,held=''
 const tell=(s,error=false)=>{setText($('Message'),s);$('Message').classList.toggle('wrong',error);$('Message').title=s}
 function attempt(fn){try{return fn()}catch(e){tell(e.message,true)}}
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
  current={...readings(s.model),...sourceFields(s.frame)};locked=!s.editable
  held=(s.regression?'模型 B':s.mode==='sim'?'本地仿真':s.mode==='live'?'实时快照':'历史快照')+
   (s.frame?' · 帧 '+s.frame.seq:'')+' · PP '+fmt(s.ppNs)+' ns'
 }
 function edit(f){return !f.readOnly&&!(locked&&f.kind==='input')}
 function reset(){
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
  if(mode!=='library')tell((origin?'载入 '+origin+' · ':'')+'已选 '+n+' 项 · '+held)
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
  }else if(mode==='review'){
   for(const [id,title] of [['diff','有变化'],['same','未变化'],['readonly','仅存档'],['all','全部所选']]){
    nav(title+'　'+review.filter(f=>id==='all'||category(f)===id).length,filter===id,()=>{filter=id;render()})
   }
  }else{
   el('b',tree,'系统与部件','cfgMini')
   const all=available.filter(f=>f.kind!=='static')
   if(all.length)nav('实时状态',part==='runtime',()=>jump('','runtime'),all)
   const src=available.filter(f=>f.kind==='source')
   if(src.length)nav('源端回读',system==='source',()=>jump('source',''),src)
   for(const [id,title] of entries(sections)){
    if(id==='source')continue
    const items=available.filter(f=>f.system===id)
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
 const category=f=>!edit(f)?'readonly':draft[f.id]===current[f.id]?'same':'diff'
 function valueControl(f,parent){
  const id=f.id
  const b=el(f.choices?'select':'input',parent)
  if(f.choices)f.choices.forEach((s,i)=>b.add(new Option(s,i)))
  else{b.type='number';b.step=f.integer?'1':'any';b.min=f.min;b.max=f.max}
  b.dataset.field=id;b.setAttribute('aria-label',f.title+' · '+f.label);b.value=draft[id]??''
  b.oninput=()=>{
   draft[id]=b.value===''?null:Number(b.value);selected.add(id);changed=true
   b.closest('tr').classList.toggle('modified',draft[id]!==current[id])
   b.setAttribute('aria-invalid',!b.value||!b.validity.valid);sync()
  }
 }
 function table(){
  const reviewMode=mode==='review',term=query.value.toLowerCase().trim()
  const rows=reviewMode?review.filter(f=>filter==='all'||category(f)===filter):
    part==='selected'?available.filter(f=>selected.has(f.id)):available
  view=rows.filter(f=>term?term.split(/\s+/).every(t=>[f.label,f.title,f.id,f.unit,sections[f.system]].join(' ').toLowerCase().includes(t)):
   reviewMode||part==='selected'||(part==='runtime'?f.kind!=='static':part?f.part===part:f.system===system))
  const title=reviewMode?'保存前核对':term?'搜索结果':part==='selected'?'已选参数':part==='runtime'?'实时状态':sections[system]+(part?'　/　'+(view[0]?.title||''):'')
  setText($('Path'),title);$('Count').textContent=view.length+' 项'
  const table=el('table',list),head=el('tr',el('thead',table))
  if(!reviewMode)checkbox(el('th',head),view,'全选当前结果')
  for(const t of ['参数','当前值',reviewMode?'保存值':'设定值','单位',reviewMode?'处理':'范围'])el('th',head,t)
  const body=el('tbody',table)
  for(const f of view){
   const row=el('tr',body),id=f.id
   row.classList.toggle('modified',draft[id]!==current[id]&&edit(f))
   if(!reviewMode)checkbox(el('td',row),[f],f.label,part==='selected'?render:null)
   const label=el('td',row)
   el('div',label,f.label);el('small',label,id)
   const value=el('td',row,display(f,current[id]),'cfgNum')
   value.title=String(current[id])
   const dest=el('td',row)
   if(reviewMode||!edit(f)){dest.textContent=display(f,draft[id]);dest.className='cfgNum';dest.title=String(draft[id])}
   else valueControl(f,dest)
   el('td',row,f.unit==='1'?'':f.unit)
   el('td',row,reviewMode?({diff:'更新',same:'保留',readonly:'仅存档'})[category(f)]:
    !edit(f)?(f.kind==='output'?'计算值 · 只读':'源端 · 只读'):f.choices?'枚举':fmt(f.min)+' – '+fmt(f.max))
  }
  if(!view.length)el('p',list,term?'无匹配参数，请更换搜索词。':'此范围没有参数。','cfgEmpty')
  $('Defaults').hidden=reviewMode||!view.some(edit)
  $('Defaults').textContent='本页恢复默认'
  $('Fork').hidden=!locked||reviewMode
  $('Note').textContent=reviewMode?'仅更新所选且可写的差异项。计算结果和源端记录仅随配置存档，不会回写。':
   locked?'当前为只读记录。静态设置可调，运行输入需复制到仿真后修改。':
   system==='sensor'?'球坐标以 PF 为原点，θ 从 −Z 起算，φ 从 +X 朝 +Y 起算。视场偏移沿图像 u、v 轴。':
   '参数路径与 API 一致。X 沿锡滴下落，Y 为横向，Z 从 PF 指向 IF。修改会自动勾选对应参数。'
 }
 function load(config){
  const v=unpackConfig(config)
  if(changed&&!confirm('载入将替换当前未保存的草稿，是否继续？'))return
  reset();name.value=v.name;origin=v.name;favorite=config.favorite===true
  draft={...current,...v.values};selected=new Set(Object.keys(v.values))
  available=fields.filter(f=>selected.has(f.id))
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
  const lib=mode==='library',check=mode==='review'
  dialog.dataset.mode=mode
  $('Params').setAttribute('aria-pressed',!lib);$('Library').setAttribute('aria-pressed',lib)
  $('Params').disabled=$('Library').disabled=$('Import').disabled=check
  query.placeholder=lib?'搜索配置名称':'搜索参数、部件或 API 路径'
  navigation();list.replaceChildren()
  if(lib){libraryList();tell('配置库 · 当前浏览器')}
  else{table();sync()}
  if(broken)tell(broken,true)
  else if(memoryOnly)tell('浏览器不提供本地存储，配置仅在本页有效。可导出 JSON。',true)
 }
 function selection(){
  const values=checkValues(target(selected,draft))
  return pack(name.value,values,{favorite,context:held})
 }
 function preview(){
  const v=selection(),a=staticOnly(v.values)
  if(Object.keys(a).length)checkedStatic(a,cal)
  if(!locked)liveInputs(read().p,v.values)
  review=fields.filter(f=>selected.has(f.id));filter=review.some(f=>category(f)==='diff')?'diff':'all'
  savedQuery=query.value;query.value='';mode='review';render();$('Back').focus()
 }
 function back(){query.value=savedQuery;mode='edit';render();$('Preview').focus()}
 function apply(){
  if(pending)throw Error('网关已发布新版本。请先导出草稿，关闭后同步。')
  const v=selection(),patch=staticOnly(v.values),a=checkedStatic({...cal,...patch})
  const input=locked?{}:Object.fromEntries(entries(v.values).filter(([id])=>byId.get(id).kind==='input'))
  const before=db
  if(review.some(f=>f.kind==='input')&&!locked&&!source().editable)throw Error('数据源已变更，请重新预览')
  const changedInputs=review.some(f=>f.kind==='input'&&category(f)==='diff')
  if(changedInputs){
   const fresh=readings(snapshot(read().p))
   if(!source().editable||Object.keys(input).some(id=>fresh[id]!==current[id]))throw Error('模型输入已变化，请重新读取当前工况再预览')
  }
  persist({...db,items:[v,...db.items],static:a,inputs:source().mode==='sim'?{...db.inputs,...input}:db.inputs})
  try{install(a,changedInputs?input:{})}
  catch(e){persist(before);throw e}
  changed=false;dialog.close()
  notify((memoryOnly?'仅本页有效 · 「':'已保存「')+v.name+'」 · 更新 '+review.filter(f=>category(f)==='diff').length+' 项')
 }
 function close(){
  if(changed&&!confirm('放弃未保存的配置草稿并关闭？'))return
  dialog.close()
 }
 button.onclick=()=>{reset();render();dialog.showModal();query.focus()}
 dialog.oncancel=e=>{e.preventDefault();mode==='review'?back():close()}
 dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&e.target===query)e.preventDefault()}
 dialog.onclose=()=>{button.focus();if(pending)publish(pending)}
 $('Close').onclick=close
 $('Live').onclick=()=>attempt(()=>{const s=snap();download(s,(name.value.trim()||'当前')+'-实时状态');tell('已导出当前状态 · '+s.created)})
 $('Import').onclick=()=>$('File').click()
 $('File').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  try{
   if(f.size>4*1024*1024)throw Error('配置文件超过 4 MiB')
   const data=JSON.parse(await f.text())
   if(dialog.open)load(data)
  }catch(e){tell(e instanceof SyntaxError?'JSON 格式错误，已保留原草稿':e.message,true)}
 }
 $('Library').onclick=()=>{if(mode!=='library')savedQuery=query.value;mode='library';query.value='';render()}
 $('Params').onclick=()=>{if(mode==='library'){mode='edit';query.value=savedQuery;render()}}
 $('Selected').onclick=()=>jump('','selected')
 $('Clear').onclick=()=>{selected.clear();changed=true;if(part==='selected')jump(available[0].system,available[0].part);else sync()}
 $('Defaults').onclick=()=>{
  for(const f of view)if(edit(f)){draft[f.id]=f.value;selected.add(f.id)}
  changed=true;render()
 }
 $('Defaults').title='将当前列表的可编辑项设为默认值并选中'
 $('Discard').onclick=()=>{if(confirm('放弃当前草稿并重新读取参数？')){reset();render()}}
 $('Star').onclick=()=>{favorite=!favorite;toggleStar()}
 $('Export').onclick=()=>attempt(()=>{const v=selection();download(v,v.name);tell('已导出 '+v.name)})
 $('Fork').onclick=()=>{if(!changed||confirm('将当前记录复制到仿真并重新读取参数，是否放弃草稿？')){fork();reset();render()}}
 $('Preview').onclick=()=>attempt(preview);$('Apply').onclick=()=>attempt(apply);$('Back').onclick=back
 for(const b of presets)b.onclick=()=>{
  selected=new Set(available.filter(f=>b.dataset.scope==='all'||f.kind==='static').map(f=>f.id))
  changed=true;render()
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
   const v=unpackConfig(config)
   if(!dialog.open)button.click()
   load({...config,values:scope(v.values,select)})
  }
 })
}
