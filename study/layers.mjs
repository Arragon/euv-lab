import {isProbeView,portsFor} from './probes.mjs'
const $=q=>document.querySelector(q)
export function layerControls({lab,redraw,system}){
 const trigger=$('#rayMenu'),panel=$('#rayPicker'),master=$('#light')
 const inputs=['#rayBefore','#rayInside','#rayEUV'].map($)
 const sight=$('#portLines'),names=$('#portNames'),probe=$('#showProbe')
 const flags=()=>inputs.map(e=>e.checked)
 const enabled=()=>master.getAttribute('aria-pressed')==='true'
 const pop=typeof panel.showPopover==='function'
 let saved,layout,items=[],muted=new Set(),restore=null,scope
 const anywhere=()=>items.some(a=>!muted.has(a.id))
 function place(){
   if(trigger.getAttribute('aria-expanded')!=='true')return
   const anchor=trigger.parentElement.getBoundingClientRect()
   // Keep all ray endpoints and the timeline exposed while editing on desktop.
   const edge=$('#space').getBoundingClientRect().right
   const beside=innerWidth-edge>=panel.offsetWidth+16
   const top=Math.max(8,Math.min(beside?anchor.top:anchor.bottom+7,innerHeight-250))
   panel.style.top=top+'px'
   panel.style.maxHeight=Math.max(96,innerHeight-top-9)+'px'
   panel.style.left=(beside?edge+8:Math.max(8,Math.min(innerWidth-8,anchor.right)-panel.offsetWidth))+'px'
 }
 function close(focus=false){
   if(trigger.getAttribute('aria-expanded')!=='true')return
   trigger.setAttribute('aria-expanded','false')
   if(pop){if(panel.matches(':popover-open'))panel.hidePopover()}else panel.hidden=true
   if(focus)trigger.focus({preventScroll:true})
 }
 function open(){
   syncView()
   trigger.setAttribute('aria-expanded','true')
   if(pop)panel.showPopover()
   else panel.hidden=false
   place()
   $('#closeLayers').focus({preventScroll:true})
 }
 if(pop){
   panel.hidden=false
   panel.addEventListener('beforetoggle',e=>{
     if(e.newState==='closed')trigger.setAttribute('aria-expanded','false')
   })
 }
 trigger.onclick=()=>trigger.getAttribute('aria-expanded')==='true'?close(true):open()
 $('#closeLayers').onclick=()=>close(true)
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&trigger.getAttribute('aria-expanded')==='true'){
     e.preventDefault();e.stopPropagation();close(true)
   }
 },true)
 function outside(e){
   if(!panel.contains(e.target)&&!trigger.contains(e.target))close()
 }
 document.addEventListener('pointerdown',outside,true)
 document.addEventListener('focusin',outside)
 window.addEventListener('resize',place)
 window.addEventListener('scroll',place,{passive:true})
 // One master for optical paths. The state of observation aids is independent.
 function refresh(){
   const fs=flags(),on=enabled()
   panel.dataset.filters=fs.map(Number).join('')
   $('#rayAll').textContent=on&&fs.every(Boolean)?'全关':'全选'
   $('#rayCount').textContent=on||!fs.some(Boolean)?fs.filter(Boolean).length+' / 3':'总开关已关'
   $('#rayCount').classList.toggle('paused',!on)
   trigger.setAttribute('aria-label','图层，分段筛选光路与观测辅助，已显示 '+(on?fs.filter(Boolean).length:0)+' 段光路')
   trigger.classList.toggle('filtered',!on||!fs.every(Boolean))
   master.setAttribute('aria-label',on?'关闭全部光路':'恢复光路')
   master.title=master.getAttribute('aria-label')
 }
 function masterChanged(on){
   if(on&&!flags().some(Boolean)){
     inputs.forEach((e,k)=>e.checked=saved?k===1:k!==2)
     apply()
   }else refresh()
 }
 function apply(){
   const [before,inside,euv]=flags()
   lab().paths={before,inside,euv,curtains:$('#showCurtains').checked,physical:$('#physicalDrops').checked,trail:$('#shotTrail').checked,ghosts:$('#shotGhosts').checked}
   refresh()
   redraw()
 }
 function load(fs,on){
   inputs.forEach((e,k)=>e.checked=fs[k])
   if((on&&fs.some(Boolean))!==enabled())master.click()
   apply()
 }
 function changeMode(from,to){
   if(to==='pure'&&from!=='pure'){
     saved={fs:flags(),on:enabled()}
     load([false,true,false],true)
   }else if(from==='pure'&&to!=='pure'&&saved){
     load(saved.fs,saved.on);saved=null
   }else apply()
 }
 $('#shotTrail').onchange=$('#shotGhosts').onchange=$('#showCurtains').onchange=$('#physicalDrops').onchange=apply
 for(const e of inputs)e.onchange=()=>{
   if(enabled()!==flags().some(Boolean))master.click()
   apply()
 }
 $('#rayAll').onclick=()=>{
   const on=!enabled()||!flags().every(Boolean)
   load([on,on,on],true)
 }
 $('#rayInsideOnly').onclick=()=>load([false,true,false],true)
 $('#raySystem').onclick=()=>{close(true);system()}
 function syncView(){
   const v=lab()?.view
   if(v===scope)return
   scope=v
   const local=[6,9,10,12].includes(v)
   const outside=[local||v===11,[7,8,11].includes(v),[7,8,11].includes(v)]
   inputs.forEach((input,j)=>{
     const note=input.parentElement.querySelector('small')
     note.textContent=outside[j]?'镜头外':''
     input.parentElement.classList.toggle('outOfFrame',outside[j])
   })
   $('#raySystem').hidden=v===-1
   $('#shotLayers').hidden=v!==9
   $('#probeControls').hidden=!isProbeView(v)
   $('#rayFooter').textContent=v===11?'当前为集光镜表面视图':local?'入腔前光路在镜头外':[7,8].includes(v)?'当前为入腔前视图':''
 }
 function updatePorts(){
   const shown=anywhere()&&(sight.checked||names.checked)
   for(const b of panel.querySelectorAll('[data-port-toggle]')){
     b.setAttribute('aria-pressed',!muted.has(b.dataset.portToggle))
   }
   probe.setAttribute('aria-pressed',shown)
   probe.title=shown?'隐藏全部观测辅助':'恢复观测辅助'
   $('#portAll').textContent=muted.size||!shown?'全选':'全关'
   lab()?.portLayers({lines:sight.checked,labels:names.checked,hidden:muted})
 }
 function changeLayout(id){
   if(layout===id)return
   const off=items.length>0&&!anywhere()
   layout=id;items=portsFor(id)
   muted=off?new Set(items.map(v=>v.id)):new Set([...muted].filter(key=>items.some(v=>v.id===key)))
   const groups=['SCAM','PCAM','EPD']
   $('#probeChoices').innerHTML=groups.map(kind=>'<div role="group" aria-label="'+kind+'"><b>'+kind+'</b>'+
     items.filter(v=>v.kind===kind).map(v=>'<button aria-label="'+kind+' '+v.id+' 观测辅助" data-port-toggle="'+v.id+'">'+v.id+'</button>').join('')+'</div>').join('')
   updatePorts()
 }
 function enableAids(){
   if(!sight.checked&&!names.checked){
     const [a,b]=restore||[true,true];sight.checked=a;names.checked=b
   }
 }
 probe.onclick=()=>{
   if(probe.getAttribute('aria-pressed')==='true'){
     restore=[sight.checked,names.checked];sight.checked=names.checked=false
   }else{
     if(!anywhere())muted.clear()
     enableAids()
   }
   updatePorts()
 }
 $('#portAll').onclick=()=>{
   if(muted.size||(!sight.checked&&!names.checked)){muted.clear();enableAids()}
   else muted=new Set(items.map(v=>v.id))
   updatePorts()
 }
 $('#probeChoices').onclick=e=>{
   const id=e.target.closest('[data-port-toggle]')?.dataset.portToggle
   if(!id)return
   if(!sight.checked&&!names.checked){enableAids();muted.delete(id)}
   else if(muted.has(id))muted.delete(id)
   else muted.add(id)
   updatePorts()
 }
 sight.onchange=names.onchange=()=>{
   if(!anywhere())muted.clear()
   restore=null;updatePorts()
 }
 changeLayout('cymer');refresh()
 return {changeMode,changeLayout,syncView,apply,masterChanged,flags}
}
