import {clamp,floatBox} from './window-layout.mjs'

const $=s=>document.querySelector(s)
const defaultDock=()=>({place:'right',hidden:false,rect:null,width:0,meterHeight:0,compact:false})
const px=n=>Math.round(n)+'px'
const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}

// Keep the actual control elements mounted. Docking changes geometry only.
export function editorDock({icon,persist,relayout}){
 const main=$('main'),panel=$('main>aside'),handle=$('#point h2'),menu=$('#layoutMenu')
 const root=document.createElement('div')
 root.id='panelChrome'
 root.innerHTML=`<div class="winBar"><div class="winMove" tabindex="0">${icon('grip',15)}<b>控制与结果</b></div>
 <button data-editor-place="left" title="停靠左侧" aria-label="停靠左侧">${icon('dockLeft',16)}</button>
 <button data-editor-place="right" title="停靠右侧" aria-label="停靠右侧">${icon('dockRight',16)}</button>
 <button data-editor-place="hidden" title="收起控制栏" aria-label="收起控制栏">${icon('close',16)}</button></div>
 ${['w','e','n','s','nw','ne','sw','se'].map(dir=>'<div class="winGrip" data-edge="'+dir+'"></div>').join('')}`
 document.body.append(root)
 document.body.insertAdjacentHTML('beforeend','<div id="paneHint" hidden></div>')
 const hint=$('#paneHint'),move=root.querySelector('.winMove')
 $('#layoutToggle').insertAdjacentHTML('afterend','<button id="panelToggle" aria-controls="controlPane"></button>')
 const toggle=$('#panelToggle')
 if(!panel.id)panel.id='controlPane'
 toggle.setAttribute('aria-controls',panel.id)
 $('#sensors').insertAdjacentHTML('afterbegin','<div id="meterSplit" role="separator" tabindex="0" aria-label="调整量测区高度" aria-orientation="horizontal" title="拖动调整量测高度，双击复位"></div>')
 $('#meterTitle b').insertAdjacentHTML('beforebegin','<button id="metersFold" aria-label="收起底部量测">'+icon('down',14)+'</button>')
 const bar=$('#meterSplit'),fold=$('#metersFold')
 let settings=defaultDock(),drag,box
 const snapshot=()=>structuredClone(settings)
 const view=()=>{
  const {top,left,width:w,height:h}=main.getBoundingClientRect()
  const min=innerWidth<1150?335:350
  return {top,left,w,h,min,max:Math.max(min,Math.min(720,w-(w>1350?932:840))),normal:innerWidth<=1150?335:clamp(Math.round(w*.27),350,430)}
 }
 const bounds=(r,v)=>floatBox({...r,w:Math.max(360,r.w),h:Math.max(Math.min(480,v.h),r.h)},v)
 function render(){
  const v=view(),s=settings
  const place=s.hidden?'hidden':s.place,isFloat=place==='float'
  const size=clamp(s.width||v.normal,v.min,v.max)
  main.dataset.editorPlace=place
  main.style.setProperty('--editSize',px(size))
  main.classList.toggle('compactMeters',s.compact)
  const maxMeter=Math.max(58,v.h-508)
  const meter=clamp(s.meterHeight||clamp(Math.round(innerHeight*.115),94,135),58,maxMeter)
  if(s.meterHeight)main.style.setProperty('--meterHeight',px(meter))
  else main.style.removeProperty('--meterHeight')
  main.classList.toggle('manualMeters',!!s.meterHeight)
  bar.setAttribute('aria-valuenow',meter)
  bar.setAttribute('aria-valuemin','58');bar.setAttribute('aria-valuemax',maxMeter)
  fold.title=s.compact?'展开底部量测':'收起底部量测'
  fold.setAttribute('aria-label',fold.title);fold.setAttribute('aria-expanded',!s.compact)
  panel.inert=s.hidden
  root.dataset.place=place;root.hidden=s.hidden
  box=isFloat?bounds(s.rect||{x:v.w-size-16,y:12,w:Math.max(390,size),h:v.h-24},v):{x:place==='left'?0:v.w-size,y:0,w:size,h:v.h}
  const css={left:px(box.x+v.left),top:px(box.y+v.top),width:px(box.w),height:px(box.h)}
  Object.assign(root.style,css)
  if(isFloat)Object.assign(panel.style,{...css,top:px(box.y+v.top+34),height:px(box.h-34)})
  else for(const k in css)panel.style.removeProperty(k)
  toggle.title=s.hidden?'显示控制栏':'收起控制栏'
  toggle.setAttribute('aria-label',toggle.title)
  toggle.setAttribute('aria-expanded',!s.hidden)
  const side=s.place==='left'?'dockLeft':'dockRight'
  if(toggle.dataset.side!==side){toggle.innerHTML=icon(side,17);toggle.dataset.side=side}
  for(const b of menu.querySelectorAll('[data-editor-place]'))b.setAttribute('aria-pressed',b.dataset.editorPlace===place)
  for(const b of menu.querySelectorAll('[data-meter-place]'))b.setAttribute('aria-pressed',s.compact===(b.dataset.meterPlace==='compact'))
  for(const g of root.querySelectorAll('.winGrip')){
   const active=!isFloat&&g.dataset.edge===(place==='left'?'e':'w')
   g.tabIndex=active?0:-1
   if(active){
    g.setAttribute('role','separator');g.setAttribute('aria-orientation','vertical')
    g.setAttribute('aria-label','调整控制栏宽度')
    g.setAttribute('aria-valuemin',v.min);g.setAttribute('aria-valuemax',v.max);g.setAttribute('aria-valuenow',size)
    g.title='拖动调整控制栏宽度，双击复位'
   }else{
    for(const a of ['role','aria-label','aria-orientation','aria-valuemin','aria-valuemax','aria-valuenow','title'])g.removeAttribute(a)
   }
  }
 }
 function commit(){render();relayout();persist()}
 function front(active=true){document.body.classList.toggle('editorFront',active&&settings.place==='float'&&!settings.hidden)}
 function change(place){
  settings.hidden=place==='hidden'
  if(!settings.hidden)settings.place=place
  front();commit()
  if(settings.hidden&&!menu.matches(':focus-within'))toggle.focus({preventScroll:true})
 }
 toggle.onclick=()=>change(settings.hidden?settings.place:'hidden')
 fold.onclick=()=>{settings.compact=!settings.compact;commit()}
 for(const b of document.querySelectorAll('[data-editor-place]:is(button)'))b.onclick=()=>change(b.dataset.editorPlace)
 for(const b of menu.querySelectorAll('[data-meter-place]'))b.onclick=()=>{settings.compact=b.dataset.meterPlace==='compact';commit()}
 $('#restorePanes').onclick=()=>{settings=defaultDock();front(false);commit()}
 function begin(e,action){
  if(e.button!==0||drag||e.target.closest('button'))return
  e.preventDefault();front()
  const target=e.currentTarget
  target.setPointerCapture(e.pointerId)
  drag={target,action,x:e.clientX,y:e.clientY,box,id:e.pointerId,initial:snapshot(),meter:+bar.getAttribute('aria-valuenow')}
 }
 function slide(e){
  if(!drag||e.pointerId!==drag.id)return
  const {box:b,x,y,action:a,initial,meter}=drag
  const dx=e.clientX-x,dy=e.clientY-y
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  drag.moved=true
  const v=view()
  if(a==='meter')settings.meterHeight=clamp(meter-dy,58,Math.max(58,v.h-508))
  else if(a==='move'){
   const r=initial.place==='float'?b:{...b,h:v.h-20,y:0}
   const side=e.altKey?null:e.clientX<32?'left':e.clientX>v.w-32?'right':null
   drag.side=side;hint.hidden=!side
   if(side){
    const size=clamp(settings.width||v.normal,v.min,v.max)
    Object.assign(hint.style,{left:px(side==='left'?0:v.w-size),width:px(size),top:px(v.top),height:px(v.h)})
    hint.textContent='停靠到'+(side==='left'?'左侧':'右侧')
   }
   settings.place='float'
   settings.rect=bounds({...r,x:r.x+dx,y:r.y+dy},v)
   front()
  }else if(initial.place!=='float')settings.width=clamp(b.w+(initial.place==='left'?dx:-dx),v.min,v.max)
  else{
   const l=a.includes('w')?clamp(b.x+dx,0,b.x+b.w-360):b.x
   const t=a.includes('n')?clamp(b.y+dy,0,b.y+b.h-480):b.y
   settings.rect=bounds({x:l,y:t,w:a.includes('e')?clamp(b.w+dx,360,v.w-l):b.w+b.x-l,
    h:a.includes('s')?clamp(b.h+dy,480,v.h-t):b.h+b.y-t},v)
  }
  render()
 }
 function end(cancel){
  if(!drag)return
  const {target,id,initial,moved,side}=drag;drag=null
  if(target.hasPointerCapture(id))target.releasePointerCapture(id)
  hint.hidden=true
  if(!moved)return
  if(cancel)settings=initial
  else if(side)settings.place=side
  front();commit()
 }
 document.addEventListener('pointermove',slide)
 document.addEventListener('pointerup',e=>{if(e.pointerId===drag?.id)end(false)})
 document.addEventListener('pointercancel',e=>{if(e.pointerId===drag?.id)end(true)})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&drag){e.preventDefault();e.stopImmediatePropagation();end(true)}
 },true)
 const toggleFloat=()=>change(settings.place==='float'?'right':'float')
 for(const el of [handle,move]){
  el.title='拖动弹出或停靠，双击切换浮动'
  el.tabIndex=0
  el.onpointerdown=e=>begin(e,'move')
  el.ondblclick=toggleFloat
  el.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();toggleFloat();return}
   if(!directions[e.key])return
   const [dx,dy]=directions[e.key].map(v=>v*12)
   e.preventDefault()
   settings.place='float'
   settings.rect=bounds(e.shiftKey?{...box,w:box.w+dx,h:box.h+dy}:{...box,x:box.x+dx,y:box.y+dy},view())
   front();commit()
  }
 }
 for(const g of root.querySelectorAll('.winGrip')){
  g.onpointerdown=e=>begin(e,g.dataset.edge)
  g.ondblclick=()=>{if(settings.place==='float')settings.rect=null;else settings.width=0;commit()}
  g.onkeydown=e=>{
   if(!directions[e.key])return
   e.preventDefault()
   const v=view()
   settings.width=clamp(box.w+(settings.place==='left'?1:-1)*directions[e.key][0]*12,v.min,v.max)
   commit()
  }
 }
 bar.onpointerdown=e=>begin(e,'meter')
 bar.ondblclick=()=>{settings.meterHeight=0;commit()}
 bar.onkeydown=e=>{
  if(!directions[e.key])return
  e.preventDefault()
  settings.meterHeight=clamp(+bar.getAttribute('aria-valuenow')-directions[e.key][1]*12,58,+bar.getAttribute('aria-valuemax'))
  commit()
 }
 for(const node of [root,panel]){
  node.addEventListener('pointerdown',()=>front(),true)
  node.addEventListener('focusin',()=>front())
 }
 window.addEventListener('resize',render)
 window.addEventListener('blur',()=>end(true))
 window.addEventListener('scroll',render,{passive:true})
 return {snapshot,lower:()=>front(false),restore:s=>{settings=s?structuredClone(s):defaultDock();front(false);render()}}
}
