import {isViewport} from './viewport-state.mjs'
import {parseLayout,instruments,emptyLayout,entry} from './window-layout.mjs'
const storeKey='EUVLab.measure.layout.v1'
const $=id=>document.getElementById(id)
const clean=name=>typeof name==='string'?name.trim().slice(0,36):''
export function layoutMenu({icon,snapshot,load,launch,save,notify,addView,triad,locate}){
 let named=[],last=emptyLayout(),local=true
 try{
  const data=JSON.parse(localStorage.getItem(storeKey)||'null')
  if(data){
   last=parseLayout(data.current)
   named=data.named.slice(0,30).map(n=>({name:clean(n.name),layout:parseLayout(n.layout)}))
  }
 }catch{local=false}
 const toggle=document.createElement('button')
 toggle.id='layoutToggle';toggle.className='sub';toggle.setAttribute('aria-expanded','false')
 toggle.setAttribute('aria-controls','layoutMenu');toggle.setAttribute('aria-label','工作区布局')
 toggle.innerHTML=icon('workspace',16)+'<span>工作区布局</span>'+icon('down',13)
 document.querySelector('.actions').prepend(toggle)
 const menu=document.createElement('div')
 menu.id='layoutMenu';menu.hidden=true;menu.setAttribute('role','region');menu.setAttribute('aria-label','管理工作区布局')
 menu.innerHTML=`<div class="wmHead"><b>工作区布局</b><button id="clearWindows">关闭子窗</button></div>
 <div class="wmEditor"><span>控制栏</span><div role="group" aria-label="控制栏位置">${[['left','左侧'],['right','右侧'],['float','浮动'],['hidden','收起']].map(([key,name])=>'<button type="button" data-editor-place="'+key+'">'+name+'</button>').join('')}</div></div>
 <div class="wmEditor"><span>底部量测</span><div role="group" aria-label="底部量测显示"><button data-meter-place="normal">展开</button><button data-meter-place="compact">收起</button></div><button id="restorePanes">重置分区</button></div>
 <div class="wmTriad"><button id="triad" data-preset="triad">${icon('cube',17)}三视联看<span>自由 + S1 + S2</span></button></div>
 <div class="wmSection">添加独立三维视图 <span id="camCount"></span></div>
 <div class="wmOpen wmCameras">${[['free','自由视角'],['S1','SCAM S1'],['S2','SCAM S2']].map(([id,title])=>'<button data-add-view="'+id+'">'+icon('plus',13)+title+'</button>').join('')}</div>
 <div id="camList"></div>
 <div class="wmSection">量测窗口</div>
 <div class="wmOpen">${instruments.map(k=>'<button data-launch="'+k+'"><i></i>'+k+'</button>').join('')}</div>
 <div class="wmSection">快速布局</div><div class="wmTools">
 ${[['row','三窗并排','columns'],['mix','右侧波形','dockRight'],['pair','双相机','pair']].map(([key,label,ico])=>'<button data-preset="'+key+'">'+icon(ico,22)+label+'</button>').join('')}</div>
 <div class="wmSection">我的布局</div>
 <div id="myLayouts"></div>
 <form id="saveLayout"><input id="layoutName" placeholder="输入布局名称" aria-label="布局名称" maxlength="36" required autocomplete="off">
 <button class="primary">保存</button></form>
 <div id="layoutStatus" role="status"></div>
 <div class="wmFoot"><button id="winImport">${icon('up',14)}导入布局</button><button id="winExport">${icon('download',14)}导出布局</button></div>
 <input id="layoutFile" type="file" accept="application/json,.json" hidden>`
 document.body.append(menu)
 const status=$('layoutStatus'),field=$('layoutName')
 function hint(msg){
  status.textContent=msg||(local?'自动记住上次布局。已命名的布局需手动更新。':'当前仅在本页保留，请导出布局文件。')
 }
 function persist(){
  last=snapshot()
  try{
   localStorage.setItem(storeKey,JSON.stringify({current:last,named}));local=true
  }catch{local=false}
 }
 function update(){
  const active=snapshot().windows
  for(const b of menu.querySelectorAll('[data-launch]')){
   const k=b.dataset.launch,on=active.some(o=>o.kind===k)
   b.setAttribute('aria-pressed',on);b.title=on?'定位 '+k+' 窗口':'弹出 '+k+' 窗口'
  }
  const cams=active.filter(w=>isViewport(w.kind))
  const target=active.find(w=>w.kind==='TARGET')
  $('camCount').textContent=cams.length+' / 4'
  for(const b of menu.querySelectorAll('[data-add-view]'))b.disabled=cams.length>=4
  const list=target?[target,...cams]:cams
  const keys=list.map(o=>[o.kind,o.view.port]).join()
  if($('camList').dataset.cams!==keys){
   $('camList').dataset.cams=keys
   $('camList').replaceChildren(...list.map(o=>{
    const b=document.createElement('button')
    b.textContent=o===target?'打靶区':o.kind+' · '+(o.view.port==='free'?'自由':o.view.port)
    b.title='定位 '+b.textContent+' 窗口'
    b.onclick=()=>{locate(o.kind);show(false)}
    return b
   }))
  }
  $('clearWindows').disabled=!active.length
  toggle.classList.toggle('lit',!!active.length)
 }
 function show(on){
  menu.hidden=!on;toggle.setAttribute('aria-expanded',on)
  if(on){
   const b=toggle.getBoundingClientRect()
   menu.style.top=b.bottom+8+'px';menu.style.left=Math.max(8,Math.min(b.right-menu.offsetWidth,innerWidth-menu.offsetWidth-8))+'px'
   render();update();hint()
  }
 }
 function render(){
  const host=$('myLayouts')
  host.replaceChildren()
  for(const record of named){
   const row=document.createElement('div')
   row.innerHTML='<button class="wmRecall"></button><button class="wmUpdate">更新</button><button class="wmDelete">删除</button>'
   const [open,replace,remove]=row.children
   open.textContent=record.name;open.title='恢复 '+record.name
   open.onclick=()=>{load(structuredClone(record.layout));field.value=record.name;show(false);notify('已恢复布局 · '+record.name)}
   function confirmAction(button,op,action){
    if(button.dataset.armed){action();persist();render();hint(local?'已'+op+' · '+record.name:'本页已'+op+'，请导出布局文件');return}
    button.dataset.armed='1';button.textContent='确认'+op
    const reset=()=>{delete button.dataset.armed;button.textContent=op}
    button.onblur=reset;setTimeout(reset,4000)
   }
   replace.onclick=()=>confirmAction(replace,'更新',()=>record.layout=snapshot())
   remove.onclick=()=>confirmAction(remove,'删除',()=>{named=named.filter(v=>v!==record)})
   host.append(row)
  }
 }
 $('saveLayout').onsubmit=e=>{
  e.preventDefault()
  const name=clean(field.value)
  if(!name||named.some(o=>o.name===name)){hint(name?'名称已使用，请选择上方的更新或更改名称。':'请填写布局名称。');field.focus();return}
  if(named.length>=30){hint('已保存 30 个布局，请先删除不再使用的布局。');return}
  named.unshift({name,layout:snapshot()});field.value='';persist();render()
  hint(local?'已保存 · '+name:'仅在本次会话保存，请另行导出。')
 }
 $('winImport').onclick=()=>$('layoutFile').click()
 $('layoutFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>65536)throw Error()
   const layout=parseLayout(JSON.parse(await file.text()))
   load(layout);update();hint('已应用导入的布局。可输入名称保存。')
  }catch{hint('无法读取此布局，请选择工作区布局 JSON。原布局已保留。')}
 }
 $('winExport').onclick=()=>save(JSON.stringify(snapshot(),null,2),'EUV-Lab-layout.json','application/json')
 toggle.onclick=()=>show(menu.hidden)
 menu.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.launch){launch(b.dataset.launch);show(false);return}
  if(b.dataset.addView){addView(b.dataset.addView);show(false);return}
  const preset=b.dataset.preset
  if(preset==='triad'){triad();show(false);return}
  if(!preset&&b.id!=='clearWindows')return
  const state={...emptyLayout(),editor:snapshot().editor}
  if(preset)state.windows=instruments.slice(0,preset==='pair'?2:3).map(k=>entry(k,k==='EPD'&&preset==='mix'?'right':'bottom'))
  load(state);show(false)
 }
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!toggle.contains(e.target))show(false)},true)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopImmediatePropagation();show(false);toggle.focus()}
 },true)
 window.addEventListener('resize',()=>{if(!menu.hidden)show(true)})
 return {restore:()=>load(last,true),persist,update}
}
