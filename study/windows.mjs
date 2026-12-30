import {groupOf,selectTab,joinTabs,separateTab,reorderTab} from './window-tabs.mjs'
import {editorDock} from './editor-dock.mjs'
import {panels,comparisonWindow,regLayer} from './reg-bridge.mjs'
import {slots,isViewport,newCamera} from './viewport-state.mjs'
import {viewRenderer} from './view-renderer.mjs'
import {viewport} from './viewport.mjs'
import {signalScope} from './scope.mjs'
import {imager} from './imager.mjs'
import {layoutMenu} from './window-menu.mjs'
import {instruments,entry,emptyLayout,arrange,moveDock,floatBox,clamp} from './window-layout.mjs'

const $=s=>document.querySelector(s)
const titles={SCAM:'锡靶阴影',PCAM:'发光投影',EPD:'带内波形'}
const links={SCAM:'timeLarge',PCAM:'pcBig',EPD:'epdBig'}
const sides={float:['popup','浮动'],left:['dockLeft','左侧'],right:['dockRight','右侧'],bottom:['dockBottom','底部']}
const styleBox=(el,b)=>{
 const {x,y,w,h}=b
 el.style.left=x+'px';el.style.top=y+'px';el.style.width=w+'px';el.style.height=h+'px'
}
const keyMoves={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}

export function windows({meter,movie,icon,notify,save,ensure,makeLive,openPort,pick,readScene,mainView,restoreMain,roomView,restoreRoom,layers}){
 let state=emptyLayout(),comparison,geometry,area,active,drag,restoring=false,level=1,pending
 const views=new Map(),article=$('article'),scene=$('.scene')
 const layer=document.createElement('div')
 layer.id='winLayer'
 layer.innerHTML='<div id="winPreview" hidden></div>'
 document.body.append(layer)
 layer.hidden=true
 const preview=$('#winPreview')
 let pool,lastCamera='',saveTimer,revealMain=false
 const hasStage=()=>state.windows.some(w=>w.place==='stage')
 const cameras=()=>state.windows.filter(w=>isViewport(w.kind))
 const snapshot=()=>({...state,groups:state.groups?.map(g=>({tabs:[...g.tabs],active:g.active})),editor:editor.snapshot(),sceneComparison:document.body.classList.contains('regression')?regLayer.mode:state.sceneComparison,chamber:views.has('TARGET')?roomView():undefined,main:cameras().length?mainView()||state.main:state.windows.some(w=>Object.hasOwn(panels,w.kind))?mainView()||undefined:undefined,windows:state.windows.map(w=>({...w,rect:w.rect&&{...w.rect},view:views.get(w.kind)?.widget.view()||w.view}))})
 const menu=layoutMenu({icon,snapshot,load,launch,save,notify,addView,triad,locate})
 const editor=editorDock({icon,persist,relayout:layout})
 const iconBtn=(action,ico,label)=>'<button data-action="'+action+'" title="'+label+'" aria-label="'+label+'">'+icon(ico,15)+'</button>'
 const btns=instruments.map(k=>'<button data-w-open="'+k+'">'+k+icon('popup',13)+'</button>').join('')
 $('#showProbe').insertAdjacentHTML('beforebegin','<div id="winQuick">'+btns+'<button id="winArrange">'+icon('columns',14)+'并排</button><button id="winHide">收起</button></div>')
 $('#winArrange').onclick=()=>{
  const next=snapshot()
  for(const group of [...next.groups||[]])for(const k of [...group.tabs])if(!isViewport(k)&&k!=='TARGET')separateTab(next,k)
  next.windows=[...next.windows.filter(w=>isViewport(w.kind)||w.kind==='TARGET'),...instruments.map(k=>({...entry(k,'bottom'),view:views.get(k)?.widget.view()}))]
  load(next)
 }
 $('#expand').insertAdjacentHTML('beforebegin','<button id="popScene" title="弹出独立三维视图" aria-label="弹出独立三维视图">'+icon('popup',16)+'<span>新视图</span></button>')
 $('#popScene').onclick=()=>addView('copy')
 $('#winArrange').insertAdjacentHTML('beforebegin','<button id="winNew3D" title="添加独立三维视图">'+icon('plus',13)+'三维</button><button id="winMain">主视图</button>')
 $('#winNew3D').onclick=()=>addView('copy')
 $('#winMain').onclick=()=>{
  if(!document.querySelector('main').classList.contains('timeView')){revealMain=false;makeLive()}
  else revealMain=!revealMain
  layout();refresh()
  if(revealMain)$('#space').focus({preventScroll:true})
 }

 $('#winHide').onclick=()=>{load({...emptyLayout(),editor:editor.snapshot()});notify('已收起全部窗口，命名布局仍可恢复')}
 for(const kind of instruments){
  const old=$('#'+links[kind])
  old.title=kind+' · 暂停并全屏联查'
  old.setAttribute('aria-label',old.title)
  old.innerHTML=icon('enlarge',13)+'<span>联查</span>'
  const heading=old.parentElement
  const label=document.createElement('button')
  label.dataset.wOpen=kind;label.className='miniPop'
  label.innerHTML=(kind==='EPD'?'EUV · EPD':kind)+icon('popup',13)
  if(kind==='PCAM')heading.firstChild.replaceWith(label)
  else heading.querySelector('b').replaceWith(label)
  if(kind==='EPD')label.insertAdjacentHTML('afterend','<small class="winUnit">kW · kW/sr</small>')
  for(const b of document.querySelectorAll('[data-w-open="'+kind+'"]')){
   b.onclick=()=>launch(kind)
   b.title='弹出 '+kind+' 独立窗口 · '+titles[kind]
   b.setAttribute('aria-label',b.title)
  }
 }
 for(const b of document.querySelectorAll('#timePanel [data-port]')){
  b.ondblclick=()=>launch(b.dataset.port[0]==='S'?'SCAM':'PCAM')
  b.title=b.title.replace('双击放大','双击弹出量测窗口')
 }
 // Keep the old full-size inspector as a separate, deliberate pause action.
 document.querySelector('dialog').addEventListener('close',()=>{if(views.size)refresh()})
 function refresh(){
  if(!views.size)return
  const v=meter.current
  if(!v)return
  for(const [k,{el,stamp,widget}] of views){
   const sensor=meter.read(({DS:'SCAM',DP:'PCAM',DE:'EPD'})[k]||k)
   el.dataset.time=sensor.ns
   const delta=v.ns-v.q.c.mp
   stamp.textContent='MP '+(delta<0?'−':'+')+Math.abs(delta).toFixed(2)+' ns'
   stamp.title='PP 后 '+v.ns.toFixed(4)+' ns · '+movie.state.stage
   if(sensor.gate){
    stamp.textContent='锁定 · '+sensor.gate.label
    stamp.title=stamp.textContent+' · '+(sensor.gate.error||sensor.gate.issue||'PP '+sensor.ns.toFixed(4)+' ns')
   }
   widget.draw()
  }
 }
 meter.subscribe(refresh)
 function persist(){
  if(restoring||comparison)return
  menu.persist();menu.update()
 }
 function raise(k){
  active=k
  if(k)editor.lower()
  for(const [id,v] of views){
   v.el.classList.toggle('front',id===k)
   if(id===k)v.el.style.zIndex=++level
  }
 }
 function focusLive(){
  if(scene.classList.contains('big'))$('#expand').click()
  if(comparison){
   const k=comparison.kind,view=views.get(k).widget.view(true)
   exitLink(false)
   if(!views.has(k)){
    const w=entry(k)
    moveDock(state,w,'right')
    state.windows.push(w);mount(w).widget.restore(view)
   }
  }
  makeLive()
 }
 function toggleTarget(){
  if(views.has('TARGET')){remove('TARGET');return}
  if(comparison)exitLink(false)
  if(scene.classList.contains('big'))$('#expand').click()
  const side=['right','left'].find(place=>!state.windows.some(w=>w.place===place))
  const item=entry('TARGET',side&&article.clientWidth>=874&&scene.clientHeight>=278?side:'float')
  state.windows.push(item)
  const v=mount(item)
  layout();raise(item.kind);refresh();persist()
  v.el.querySelector('canvas').focus({preventScroll:true})
 }
 function locate(k){
  if(k!=='TARGET')focusLive()
  else if(comparison)exitLink(false)
  revealMain=false;selectWindow(k)
  views.get(k).el.querySelector('canvas').focus({preventScroll:true})
 }
 function addView(port='free',copy){
  const k=slots.find(id=>!views.has(id))
  if(!k){notify('已打开四个三维视图，可在窗口左上角切换机位');return}
  const linked=comparison?.kind
  focusLive()
  const inherited=port==='copy'&&(isViewport(active)&&!linked&&hasStage()&&!revealMain?views.get(active)?.widget.view():mainView())
  const item=entry(k,linked?'stage':'float')
  if(linked)place(views.get(linked),'right')
  item.view=copy||inherited||newCamera(port==='copy'?'free':port)
  state.windows.push(item);mount(item);locate(k);refresh();persist()
 }
 function triad(){
  focusLive()
  const view=mainView()
  const first=view?.port==='free'?view:newCamera()
  const next={...emptyLayout(),editor:editor.snapshot()}
  next.windows=[first,newCamera('S1'),newCamera('S2')].map((v,i)=>({...entry(slots[i],'stage'),view:v}))
  load(next)
 }
 function syncCameras(){
  if(restoring||comparison||!cameras().length&&!views.has('TARGET'))return
  for(const [id,v] of views)if(isViewport(id)||id==='TARGET')v.widget.draw()
  const primary=views.has('TARGET')&&roomView()||mainView()
  if(!primary)return
  const key=JSON.stringify(primary)
  if(key===lastCamera)return
  lastCamera=key;if(!roomView())state.main=primary
  clearTimeout(saveTimer);saveTimer=setTimeout(persist,180)
 }
 window.addEventListener('pagehide',()=>{if(cameras().length||views.has('TARGET'))persist()})
 const label=k=>panels[k]||(k==='TARGET'?'打靶区':isViewport(k)?'三维 '+k:k)
 function selected(k){
  const g=groupOf(state,k)
  return !g||g.active===k
 }
 function selectWindow(k,focusTab=false){
  const prev=selectTab(state,k),v=views.get(k)
  if(!v)return
  if(prev&&views.get(prev)?.prior){
   v.prior=views.get(prev).prior;clearGrow(views.get(prev))
   const b=v.el.querySelector('[data-action=grow]')
   b.title='还原窗口';b.setAttribute('aria-label',b.title);b.innerHTML=icon('shrink',15)
  }
  if(v.item.place==='stage')revealMain=false
  raise(k);layout();refresh();persist()
  const button=focusTab&&v.el.querySelector('[aria-selected=true]')
  ;(button||v.move).focus({preventScroll:true})
 }
 function merge(k,target){
  if(!joinTabs(state,k,target))return
  for(const id of groupOf(state,k).tabs){
   const v=views.get(id);clearGrow(v);resetMenu(v)
  }
  selectWindow(k,true)
 }
 function detach(k,rect){
  const v=views.get(k),group=groupOf(state,k)
  if(!group)return
  const box=views.get(group.active).box
  const remaining=separateTab(state,k)
  const peer=views.get(remaining)
  if(!peer.item.rect&&peer.item.place==='float')peer.item.rect=floatBox(box,area.surface)
  v.item.rect=rect||floatBox({...box,x:box.x+36,y:box.y+42},area.surface)
  v.item.place='float'
  clearGrow(v);resetMenu(v);selectWindow(k)
 }
 function updateTabs(v){
  const {item,el,move}=v,k=item.kind
  const g=!comparison&&groupOf(state,k)
  const key=g?g.tabs.join(','):''
  if(v.tabKey===key&&v.group===g)return
  v.group=g
  v.tabKey=key
  el.classList.toggle('tabbed',!!g)
  const action=el.querySelector('[data-action=close]')
  action.title=(g?'关闭当前标签 · ':'关闭 ')+label(k)
  action.setAttribute('aria-label',action.title)
  const zone=el.querySelector('.winBody')
  if(g){zone.setAttribute('role','tabpanel');zone.setAttribute('aria-label',label(k))}
  else zone.removeAttribute('role')
  const tabs=move.querySelector('.winTabs')
  tabs.replaceChildren();tabs.hidden=!g
  if(!g)return
  for(const kind of g.tabs){
   const b=document.createElement('button')
   b.type='button';b.dataset.tab=kind;b.textContent=label(kind)
   b.title=label(kind)+' · 拖出拆分，拖至其他窗口合并'
   b.setAttribute('role','tab');b.setAttribute('aria-selected',kind===k)
   b.setAttribute('aria-controls','windowBody-'+kind);b.tabIndex=kind===k?0:-1
   b.onclick=()=>{if(!drag)selectWindow(kind,true)}
   b.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End','Delete'].includes(e.key))return
    e.stopPropagation();e.preventDefault()
    if(e.key==='Delete'){remove(kind);return}
    const n=g.tabs.length,index=g.tabs.indexOf(kind)
    const next=e.key==='Home'?0:e.key==='End'?n-1:(index+(e.key==='ArrowLeft'?-1:1)+n)%n
    if(e.shiftKey)reorderTab(state,kind,next)
    selectWindow(g.tabs[next],true)
   }
   tabs.append(b)
  }
  const button=tabs.querySelector('[aria-selected=true]')
  tabs.scrollLeft=Math.max(0,button.offsetLeft-tabs.clientWidth/2+button.offsetWidth/2)
 }
 function tabActions(v){
  const k=v.item.kind,menu=v.positions
  const candidates=[...views.values()].filter(w=>w!==v&&!w.el.hidden)
  const targets=menu.querySelector('[data-join]')
  targets.replaceChildren(new Option('合并到标签组…',''),...candidates.map(w=>{
   const id=w.item.kind
   return new Option((groupOf(state,id)?.tabs||[id]).map(label).join(' / '),id)
  }))
  targets.hidden=!candidates.length
  menu.querySelector('[data-detach]').hidden=!groupOf(state,k)
 }
 function mount(item){
  const k=item.kind,el=document.createElement('div')
  const analysis=Object.hasOwn(panels,k),target=k==='TARGET',cam=isViewport(k)||target,name=analysis?panels[k]:target?'打靶区':cam?'三维 '+k:k
  if(target)el.id='targetWindow'
  el.dataset.window=k;el.className=cam?'measureWin viewWin':'measureWin'
  el.setAttribute('role','region');el.setAttribute('aria-label',cam?name+' 视图':k+' 独立量测')
  el.innerHTML=`<div class="winBar">
   <div class="winMove" tabindex="0" title="拖到工作区边缘停靠，按住 Alt 保持浮动，拖到窗口标题栏合并。方向键移动，Shift + 方向键调整大小。" aria-label="${name} 窗口，方向键移动，Shift 加方向键调整大小">
   ${icon('grip',15)}<b>${name}</b><span>${titles[k]||""}</span><div class="winTabs" role="tablist" aria-label="窗口标签" hidden></div><time></time></div>
   <button data-action="pair" title="并排操作主三维视图" aria-label="三维联看">${icon('cube',15)}<span>三维联看</span></button>
   ${iconBtn('inspect','enlarge','暂停并全屏联查')}${iconBtn('place','dockRight','停靠位置')}${iconBtn('grow','expand','放大窗口')}${iconBtn('close','close','关闭 '+name)}
   </div>
   <div class="winPositions" hidden>${Object.entries(isViewport(k)?{...sides,stage:['workspace','主区']}:sides).map(([p,[i,label]])=>'<button data-where="'+p+'">'+icon(i,17)+label+'</button>').join('')}</div>
   <div id="windowBody-${k}" class="winBody miDisplay" data-kind="${k}"></div>
   ${['n','s','e','w','sw','se','nw','ne'].map(d=>'<div class="winGrip" data-edge="'+d+'"></div>').join('')}`
  layer.append(el)
  const root=el.querySelector('.winBody'),move=el.querySelector('.winMove'),positions=el.querySelector('.winPositions')
  const options={kind:k,prefix:'win'+k,movie,icon,save,openPort:id=>{
    if(hasStage()){revealMain=true;layout()}
    openPort(id)
   },read:()=>meter.read(k),seek:t=>movie.go(t),onView:persist,pick,
    exportCSV:()=>$('#liveCSV').click()}
  let widget
  if(analysis){
   el.classList.add('analysisWin')
   for(const b of el.querySelectorAll('[data-action=pair],[data-action=inspect]'))b.remove()
   widget=comparisonWindow(k,root,item.view,persist)
  }else if(cam){
   pool??=viewRenderer(readScene)
   root.className='winBody viewBody'
   for(const b of el.querySelectorAll('[data-action=pair],[data-action=inspect]'))b.remove()
   widget=viewport(root,{id:k,initial:item.view,target:target?{movie,layers}:null,read:readScene,icon,paint:pool.paint,onView:persist,duplicate:copy=>addView('free',copy)})
  }else widget=k==='EPD'?signalScope(root,options):imager(root,options)
  if(k==='EPD'){
   root.querySelector('.miStatus').insertAdjacentHTML('afterbegin','<b class="winUnits">EUV kW · EPD kW/sr</b>')
  }else if(!cam&&!analysis){
   const prefs=document.createElement('div')
   prefs.className='winCameraPrefs'
   const first=root.querySelector('.miTools label,.miTools select')
   first.before(prefs)
   for(const opt of root.querySelectorAll('.miTools label,.miTools select'))prefs.append(opt)
   prefs.insertAdjacentHTML('beforebegin',iconBtn('prefs','sliders',k==='SCAM'?'取景设置':'发光波段'))
   const btn=root.querySelector('[data-action=prefs]')
   btn.setAttribute('aria-expanded','false')
   btn.onclick=()=>btn.setAttribute('aria-expanded',btn.getAttribute('aria-expanded')!=='true')
  }
  if(!analysis){
   const anchor=el.querySelector('[data-action=place]')
   anchor.insertAdjacentHTML('beforebegin','<button class="regLaunch" data-reg="'+(cam?'scene':{SCAM:'DS',PCAM:'DP',EPD:'DE'}[k])+'">对比</button>')
  }
  const v={el,widget,item,move,positions,stamp:el.querySelector('time'),box:null}
  views.set(k,v)
  const button=action=>el.querySelector('[data-action='+action+']')
  if(!cam&&!analysis)button('pair').onclick=()=>comparison?exitLink(true):link(k)
  button('place').setAttribute('aria-expanded','false')
  positions.insertAdjacentHTML('beforeend','<div class="winTabActions"><select data-join aria-label="合并到标签组" hidden></select><button data-detach hidden>拆出标签</button></div>')
  positions.querySelector('[data-join]').onchange=e=>{if(e.target.value)merge(k,e.target.value)}
  positions.querySelector('[data-detach]').onclick=()=>detach(k)
  button('place').onclick=()=>{if(positions.hidden)tabActions(v);positions.hidden=!positions.hidden;button('place').setAttribute('aria-expanded',!positions.hidden)}
  button('close').onclick=()=>remove(k)
  button('grow').onclick=()=>grow(v)
  if(!cam&&!analysis)button('inspect').onclick=()=>$('#'+links[k]).click()
  for(const b of positions.querySelectorAll('[data-where]'))b.onclick=()=>{place(v,b.dataset.where);move.focus({preventScroll:true})}
  move.ondblclick=e=>!e.target.closest('[data-tab]')&&!comparison&&place(v,item.place==='float'?'right':'float')
  el.addEventListener('focusin',()=>{if(active!==k)raise(k)})
  el.addEventListener('pointerdown',e=>{
   raise(k)
   if(e.button!==0)return
   const grip=e.target.closest('.winGrip')
   if(!grip&&!move.contains(e.target)||comparison&&!grip)return
   start(e,v,grip?.dataset.edge||'move',e.target.closest('[data-tab]')?.dataset.tab)
  })
  move.onkeydown=e=>{
   if(comparison||e.target.closest('[data-tab]'))return
   if(e.key==='Enter'){button('place').click();return}
   const shift=keyMoves[e.key]
   if(!shift)return
   e.preventDefault()
   const [x,y]=shift.map(n=>n*12),before=v.box
   if(item.place!=='float')moveDock(state,item,'float')
   item.rect=floatBox({x:before.x+(e.shiftKey?0:x),y:before.y+(e.shiftKey?0:y),w:before.w+(e.shiftKey?x:0),h:before.h+(e.shiftKey?y:0)},area.surface)
   clearGrow(v);layout();persist()
  }
  return v
 }
 function resetMenu(v){
  v.positions.hidden=true
  v.el.querySelector('[data-action=place]').setAttribute('aria-expanded','false')
 }
 function clearGrow(v){
  v.prior=null
  const b=v.el.querySelector('[data-action=grow]')
  b.title='放大窗口';b.setAttribute('aria-label',b.title);b.innerHTML=icon('expand',15)
 }
 function grow(v){
  if(v.prior){
   const {place,rect}=v.prior;moveDock(state,v.item,place);v.item.rect=rect;clearGrow(v)
  }else{
   v.prior={place:v.item.place,rect:v.item.rect}
   moveDock(state,v.item,'float')
   const w=Math.min(area.surface.w,Math.max(460,Math.round(area.surface.w*.65)))
   v.item.rect=floatBox({w,h:Math.max(315,area.base-18),x:area.surface.w-w-5,y:area.top+7},area.surface)
   const b=v.el.querySelector('[data-action=grow]')
   b.title='还原窗口';b.setAttribute('aria-label',b.title);b.innerHTML=icon('shrink',15)
  }
  layout();persist()
 }
 function place(v,where,index){
  resetMenu(v);clearGrow(v)
  if(where==='stage')revealMain=false
  if(where==='float'&&v.item.kind!=='TARGET'&&!v.item.rect)v.item.rect=initial(v.item.kind)
  moveDock(state,v.item,where,index)
  layout();persist()
  if(v.box.place!==where)notify(v.box.place==='float'?'底部已排满，此窗口暂时浮动':'当前视图较窄，暂时停靠到底部')
 }
 function initial(kind){
  if(kind==='TARGET'){
   const w=clamp(Math.round(area.w*.435),374,560),h=clamp(area.base-16,258,462)
   return floatBox({w,h,x:area.offset+area.w-w-9,y:area.top+8},area.surface)
  }
  const n=views.size-1
  if(Object.hasOwn(panels,kind)){
   const w=Math.min(620,Math.max(398,Math.round(area.w*.455)))
   const h=Math.min(460,Math.max(262,area.base-86))
   const y=area.top+Math.min(68,Math.max(5,area.base-h-8))
   return floatBox({w,h,x:area.offset+(n%2?10:area.w-w-10),y:y+Math.floor(n/2)*19},area.surface)
  }
  const w=Math.min(690,Math.max(410,Math.round(area.w*.46)))
  const h=Math.min(470,Math.max(326,Math.round(area.base*.66)))
  return floatBox({w,h,x:area.offset+Math.max(0,area.w-w-14-34*n),y:area.top+18+36*n},area.surface)
 }
 function layout(){
  const on=!!views.size
  article.classList.toggle('withLinked3D',!!comparison)
  // A side magnifier leaves the existing time rail and sensor row in place.
  const keepRow=state.windows.every(w=>(w.kind==='TARGET'||Object.hasOwn(panels,w.kind))&&w.place!=='bottom')
  const opened=views.has('TARGET')
  const room=$('#zoomChamber')
  room.setAttribute('aria-pressed',opened)
  if(opened)room.setAttribute('aria-controls','targetWindow')
  else room.removeAttribute('aria-controls')
  room.title=opened?'关闭打靶区窗口':'打开独立打靶区窗口'
  article.classList.toggle('usingWindows',on&&!keepRow)
  article.classList.toggle('targetOpen',opened)
  layer.hidden=!on
  for(const b of document.querySelectorAll('[data-w-open]'))b.setAttribute('aria-pressed',comparison?comparison.kind===b.dataset.wOpen:views.has(b.dataset.wOpen))
  const timeline=document.querySelector('main').classList.contains('timeView')
  const staged=!revealMain&&!comparison&&hasStage()&&timeline
  scene.classList.toggle('stageCovered',staged)
  scene.inert=staged
  $('#winMain').hidden=!!comparison||!hasStage()
  $('#winMain').textContent=revealMain||!timeline?'返回多视图':'主视图'
  $('#winMain').title=revealMain||!timeline?'恢复主区的三维窗口':'暂时查看原始主视图，再次点击可返回'
  $('#popScene').title=comparison?'将三维和量测拆为两个独立窗口':'弹出独立三维视图'
  $('#winNew3D').disabled=cameras().length>=slots.length
  if(!on){
   article.style.removeProperty('padding-bottom')
   scene.style.removeProperty('margin-left');scene.style.removeProperty('margin-right')
   scene.classList.remove('sideDocked');return
  }
  const top=$('#topLayers').offsetHeight,height=article.clientHeight,width=article.clientWidth
  const base=height-top-$('#sensors').offsetHeight-$('#guide').offsetHeight
  const workspace=$('main').getBoundingClientRect()
  const offset=article.getBoundingClientRect().left-workspace.left
  area={w:width,h:height,top,base,offset,surface:{w:workspace.width,h:height}}
  if(comparison){
   const side=clamp(comparison.width||Math.round(width*.49),Math.min(width*.4,350),Math.max(350,width-495))
   geometry={left:0,right:side,bottom:0,tray:[],positions:{
    [comparison.kind]:{x:width-side+6,y:top,w:side-6,h:base,place:'right'}
   }}
  }else geometry=arrange(state,{width,height,top,base})
  const {left,right,bottom,positions,tray}=geometry
  article.style.paddingBottom=bottom+'px'
  scene.style.marginLeft=left+'px';scene.style.marginRight=right+'px'
  scene.classList.toggle('sideDocked',!!(left||right))
  const bounds=article.getBoundingClientRect()
  layer.style.top=scrollY+bounds.top+'px';layer.style.left=scrollX+workspace.left+'px'
  layer.style.width=workspace.width+'px';layer.style.height=height+'px'
  for(const [k,v] of views){
   const {item,el}=v
   const linked=comparison?.kind===k
   el.hidden=comparison?!linked:!selected(k)||item.place==='stage'&&!staged
   if(el.classList.contains('linked3D')!==linked){
    el.classList.toggle('linked3D',linked)
    const toggle=el.querySelector('[data-action=pair]')
    const title=linked?(comparison.back?'返回联查':'返回布局'):'三维联看'
    toggle.title=title;toggle.setAttribute('aria-label',title);toggle.setAttribute('aria-pressed',linked)
    toggle.innerHTML=icon(linked?'shrink':'cube',15)+'<span>'+title+'</span>'
    v.move.title=linked?'拖动左右分隔线调整宽度':'拖到工作区边缘停靠，按住 Alt 保持浮动，拖到窗口标题栏合并。方向键移动，Shift + 方向键调整大小。'
   }
   if(el.hidden)continue
   const pos=positions[k]
   if(!pos&&!item.rect)item.rect=initial(k)
   el.classList.toggle('hasRight',!!pos?.divider)
   el.classList.toggle('hasBelow',!!pos?.stacked)
   const box=pos?{...pos,x:pos.x+offset}:{...floatBox(item.rect,area.surface),place:'float'}
   v.box=box;el.dataset.place=box.place
   el.classList.toggle('lastDock',tray.at(-1)===item)
   for(const b of v.positions.querySelectorAll('[data-where]'))b.setAttribute('aria-pressed',b.dataset.where===box.place)
   styleBox(el,box);updateTabs(v)
  }
 }
 // A temporary split uses the real scene and its one camera/controller.
 // Other windows stay mounted so their probe state survives the round trip.
 function link(k,cache=new Map(),back=null){
  if(!comparison){
   if(scene.classList.contains('big'))$('#expand').click()
   makeLive()
   comparison={kind:k,cache,back,temporary:new Set(),width:0}
  }
  if(!views.has(k)){
   mount(entry(k));comparison.temporary.add(k)
  }
  comparison.kind=k
  const v=views.get(k)
  const next=comparison.cache.get(k)
  if(next){v.widget.restore(next);comparison.cache.delete(k)}
  resetMenu(v);raise(k);layout();refresh()
  $('#space').focus({preventScroll:true})
 }
 function exitLink(returnToInspector=false){
  if(!comparison)return
  const {kind,cache,back,temporary}=comparison
  for(const [k,v] of views){
   if(!cache.has(k))cache.set(k,v.widget.view(true))
   if(temporary.has(k))destroy(v)
  }
  comparison=null
  for(const v of views.values())v.el.hidden=false
  raise(views.has(kind)?kind:state.windows.at(-1)?.kind)
  layout();refresh();persist()
  if(back&&returnToInspector)back(kind,cache)
  else $('#space').focus({preventScroll:true})
 }
 function launch(k){
  if(comparison&&Object.hasOwn(panels,k))exitLink(false)
  if(comparison){link(k);return}
  if(!Object.hasOwn(panels,k)&&(!meter.current||!views.size))ensure()
  if(views.has(k)){
   selectWindow(k);return
  }
  const item=entry(k,hasStage()&&!Object.hasOwn(panels,k)?'bottom':'float')
  state.windows.push(item);mount(item);raise(k)
  layout();refresh();persist()
  if(Object.hasOwn(panels,k))views.get(k).move.focus({preventScroll:true})
 }
 function groupSignals(focus){
  if(comparison)exitLink(false)
  const ids=['DS','DP','DE']
  const target=ids.find(k=>views.has(k)&&selected(k))||ids.find(k=>views.has(k))||focus
  for(const k of ids){
   if(!views.has(k)){
    const item=entry(k);state.windows.push(item);mount(item)
   }
   const group=groupOf(state,k)
   if(group?.tabs.some(t=>!ids.includes(t)))separateTab(state,k)
   resetMenu(views.get(k));clearGrow(views.get(k))
  }
  for(const k of ids)if(k!==target)joinTabs(state,k,target)
  const g=groupOf(state,target)
  g.tabs=ids
  selectWindow(focus,true)
 }
 function destroy(v){
  v.widget.dispose();v.el.remove()
  views.delete(v.item.kind)
 }
 function remove(k){
  const remaining=separateTab(state,k)
  destroy(views.get(k))
  state.windows=state.windows.filter(i=>i.kind!==k)
  if(remaining){selectWindow(remaining,true);return}
  layout();persist()
  if(k==='TARGET') {($('#zoomChamber').hidden?$('#layoutToggle'):$('#zoomChamber')).focus({preventScroll:true});return}
  if(isViewport(k)){$('#layoutToggle').focus({preventScroll:true});return}
  if(Object.hasOwn(panels,k)){
   const opener=Array.from(document.querySelectorAll('[data-reg="'+k+'"]')).find(b=>b.offsetWidth)
   ;(opener||$('#regOpen')).focus({preventScroll:true});return
  }
  const target=$('[data-w-open="'+k+'"]')
  ;(target?.offsetWidth?target:$('#layoutToggle')).focus({preventScroll:true})
 }
 function load(newState,initializing=false){
  if(comparison)exitLink(false)
  restoring=true;revealMain=false
  try{
   editor.restore(newState.editor)
   const camerasOn=newState.windows.some(w=>isViewport(w.kind))
   if(newState.chamber)restoreRoom(newState.chamber)
   else if(camerasOn)makeLive()
   else if(newState.windows.some(w=>!Object.hasOwn(panels,w.kind)))ensure()
   for(const v of views.values())destroy(v)
   state=newState
   for(const item of state.windows)mount(item)
   layout()
   for(const v of views.values())v.widget.restore(v.item.view)
   if(state.main&&!state.chamber&&(camerasOn||mainView()))restoreMain(state.main)
   if(state.sceneComparison){
    regLayer.mode=state.sceneComparison
    regLayer.restore?.(state.sceneComparison)
   }
   raise(state.windows.findLast(w=>selected(w.kind))?.kind);refresh()
  }finally{restoring=false}
  if(initializing)menu.update();else persist()
 }
 function start(e,v,edge,tab){
  e.preventDefault()
  v.move.focus({preventScroll:true})
  e.target.setPointerCapture(e.pointerId)
  drag={v,edge,tab,dragWidth:comparison?.width,capture:e.target,id:e.pointerId,x:e.clientX,y:e.clientY,box:v.box,geo:geometry,
    original:snapshot(),origin:layer.getBoundingClientRect(),moved:false}
 }
 function slide(e){
  if(!drag||drag.id!==e.pointerId)return
  const {v,edge,box,geo,origin}=drag,item=v.item
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved){
   if(Math.hypot(dx,dy)<4)return
   drag.moved=true;if(!drag.tab)v.el.classList.add('moving')
  }
  if(edge==='move'){
   const x=e.clientX-origin.left,y=e.clientY-origin.top
   const w=box.place==='float'?box.w:clamp(box.w,410,630)
   const h=box.place==='float'?box.h:clamp(box.h,320,490)
   const candidate={x:x-clamp(drag.x-origin.left-box.x,15,w-60),y:box.y+dy,w,h}
   drag.rect=floatBox(candidate,area.surface)
   const hit=!e.altKey&&[...views.values()].filter(w=>w!==v&&!w.el.hidden).sort((a,b)=>+b.el.style.zIndex-+a.el.style.zIndex)
    .find(w=>x>=w.box.x&&x<=w.box.x+w.box.w&&y>=w.box.y&&y<=w.box.y+36)
   drag.join=hit?.item.kind
   if(!drag.tab)styleBox(v.el,drag.rect)
   if(hit){
    styleBox(preview,{...hit.box,h:36});preview.hidden=false
    preview.textContent='合并到 '+label(drag.join)+' 标签组';return
   }
   if(drag.tab){
    const tab=[...v.move.querySelectorAll('[data-tab]')].find(b=>{
     const r=b.getBoundingClientRect()
     return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom
    })
    drag.reorder=tab?.dataset.tab
    styleBox(preview,tab?{...v.box,h:34}:drag.rect);preview.hidden=false
    preview.textContent=tab?'调整标签顺序':'拆出 '+label(drag.tab);return
   }
   const localX=x-area.offset
   drag.where=e.altKey?null:y>area.h-42?'bottom':x<32?'left':x>area.surface.w-32?'right':null
   if(!e.altKey&&!drag.where&&isViewport(item.kind)&&Math.abs(y-(area.top+area.base/2))<60&&Math.abs(localX-area.w/2)<85)drag.where='stage'
   if(drag.where){
    const test=structuredClone(state),copy=test.windows.find(o=>o.kind===item.kind)
    drag.index=geo.tray.filter(o=>o!==item&&localX>geo.positions[o.kind].x+geo.positions[o.kind].w/2).length
    if(drag.where==='stage'){
     drag.index=geo.stage.filter(o=>o!==item&&localX>geo.positions[o.kind].x+geo.positions[o.kind].w/2).length
    }
    moveDock(test,copy,drag.where,drag.index)
    const dest=arrange(test,{width:area.w,height:area.h,top:area.top,base:area.base}).positions[item.kind]
    if(!dest){drag.where=null;preview.hidden=true;return}
    styleBox(preview,{...dest,x:dest.x+area.offset});preview.textContent='停靠到'+(dest.place==='stage'?'主区':sides[dest.place][1]);preview.hidden=false
   }else preview.hidden=true
   return
  }
  if(comparison){
   comparison.width=clamp(geo.right-dx,350,Math.max(350,area.w-495));layout();return
  }
  if(box.place==='stage'){
   if(edge==='s')state.stack=clamp((geo.splitY+dy)/geo.stageHeight,.1,.9)
   else if(box.divider===2)state.stack=clamp((geo.second+dx)/(geo.stageWidth-geo.splitX),.1,.9)
   else state.split=clamp((geo.splitX+dx)/geo.stageWidth,.1,.9)
  }else if(box.place==='bottom'){
   if(edge==='n')state.bottom=clamp(geo.bottom-dy,228,Math.max(228,area.base-246))
   else if(geo.space>0){
    const peer=geo.tray[geo.tray.indexOf(item)+1]
    const pair=drag.original.windows.filter(w=>[item.kind,peer.kind].includes(w.kind))
    const total=pair[0].weight+pair[1].weight
    item.weight=clamp(pair[0].weight+dx*geo.total/geo.space,Math.max(.05,total-10),Math.min(10,total-.05))
    peer.weight=clamp(total-item.weight,.05,10)
   }
  }else if(box.place!=='float'){
   const left=box.place==='left'
   item.side=clamp((left?geo.left:geo.right)+(left?dx:-dx),348,Math.max(348,area.w-526))
  }else{
   const x=edge.includes('w')?clamp(box.x+dx,0,box.x+box.w-350):box.x
   const y=edge.includes('n')?clamp(box.y+dy,0,box.y+box.h-254):box.y
   item.rect=floatBox({x,y,w:edge.includes('e')?clamp(box.w+dx,350,area.surface.w-x):box.w+box.x-x,
    h:edge.includes('s')?clamp(box.h+dy,254,area.h-y):box.h+box.y-y},area.surface)
  }
  layout()
 }
 function end(cancel=false){
  if(!drag)return
  const {v,moved,edge,rect,where,index,original,id,capture,dragWidth,tab,join,reorder}=drag
  drag=null
  if(capture.hasPointerCapture(id))capture.releasePointerCapture(id)
  preview.hidden=true;v.el.classList.remove('moving')
  if(!moved)return
  if(tab){
   // Pointer capture can synthesize a click after a completed tab drag.
   const stop=e=>{e.preventDefault();e.stopPropagation()}
   capture.addEventListener('click',stop,{once:true,capture:true})
   setTimeout(()=>capture.removeEventListener('click',stop,true),0)
  }
  if(!cancel&&join){
   if(tab)separateTab(state,tab)
   merge(tab||v.item.kind,join);return
  }
  if(!cancel&&tab){
   if(reorder){
    reorderTab(state,tab,groupOf(state,tab).tabs.indexOf(reorder));selectWindow(tab,true)
   }else detach(tab,rect)
   return
  }
  if(comparison){
   if(cancel)comparison.width=dragWidth
   layout();return
  }
  if(cancel){
   state.bottom=original.bottom;state.split=original.split;state.stack=original.stack
   for(const item of state.windows)Object.assign(item,original.windows.find(o=>o.kind===item.kind))
  }else if(edge==='move'){
   clearGrow(v)
   if(!where)v.item.rect=rect
   if(where==='stage')revealMain=false
   moveDock(state,v.item,where||'float',index)
  }
  if(!cancel&&edge!=='move')clearGrow(v)
  layout();persist()
 }
 layer.onpointermove=slide
 layer.onpointerup=e=>{if(drag?.id===e.pointerId)end()}
 layer.onpointercancel=()=>end(true)
 document.addEventListener('pointerdown',e=>{
  for(const v of views.values()){
   const own=v.el.contains(e.target)
   if(!own||!e.target.closest('.winPositions,[data-action=place]'))resetMenu(v)
   if(!own||!e.target.closest('.winCameraPrefs,[data-action=prefs]'))v.el.querySelector('[data-action=prefs]')?.setAttribute('aria-expanded','false')
  }
 },true)
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||$('dialog').open)return
  const camMenu=layer.querySelector('.camOptions:not([hidden])')
  if(camMenu){
   e.preventDefault();e.stopImmediatePropagation()
   const btn=camMenu.closest('.viewBody').querySelector('[data-cam=settings]')
   btn.click();btn.focus();return
  }
  const prefs=layer.querySelector('[data-action=prefs][aria-expanded=true]')
  if(prefs){e.preventDefault();e.stopImmediatePropagation();prefs.setAttribute('aria-expanded','false');prefs.focus();return}
  const open=[...views.values()].find(v=>!v.positions.hidden)
  if(comparison&&!drag&&!open&&!scene.dataset.observer&&!scene.classList.contains('big')&&$('#axisPanel').hidden&&$('#rayPicker').hidden&&!e.target.matches('input,select')){
   e.preventDefault();e.stopImmediatePropagation();exitLink(true);return
  }
  if(drag||open||e.target.closest('.measureWin')){
   e.preventDefault();e.stopImmediatePropagation()
   if(drag)end(true)
   else if(open)resetMenu(open)
   else if(views.get(active)?.prior)grow(views.get(active))
   else $('#space').focus({preventScroll:true})
  }
 },true)
 const ro=new ResizeObserver(()=>{
  if(!views.size||pending)return
  pending=requestAnimationFrame(()=>{pending=0;if(!drag)layout()})
 })
 for(const node of [article,$('header'),$('#topLayers'),$('#guide'),$('#sensors')])ro.observe(node)
 new MutationObserver(()=>{if(hasStage())layout()}).observe(document.querySelector('main'),{attributes:true,attributeFilter:['class']})
 return {launch,groupSignals,persist,closeAnalysis:()=>{for(const k of Object.keys(panels))if(views.has(k))remove(k)},link,toggleTarget,syncCameras,readViews:()=>new Map([...views].map(([k,v])=>[k,v.widget.view(true)])),restore:menu.restore,active:()=>!!views.size,select:id=>views.get('EPD')?.widget.setPort(id)}
}
