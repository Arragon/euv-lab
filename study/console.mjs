import {segmented} from './components.mjs'
const $=s=>document.querySelector(s)
export function consoleUI({icon,mode,onEdit}){
 const header=$('header'),nav=$('header nav'),aside=$('main>aside')
 header.classList.add('benchHeader')
 aside.classList.add('beamEditor')
 const home=$('#home'),brand=$('.brand')
 brand.replaceWith(home);home.replaceChildren(brand);home.title='返回系统全景';home.setAttribute('aria-label',home.title)
 const panel=document.createElement('div')
 panel.id='analysisPanel';panel.hidden=true
 panel.innerHTML='<b>结果与对照</b><div id="resultLinks"></div><b>验证与参考</b><div id="docLinks"></div>'
 document.body.append(panel)
 for(const [id,title,key] of [['report','当前视图报告','chart'],['compareChain','全链路对照','columns'],['audit','物理校验','activity'],['docs','模型与资料','book']]){
  const b=$('#'+id);b.innerHTML=icon(key,16)+title
  $(['audit','docs'].includes(id)?'#docLinks':'#resultLinks').append(b)
 }
 const tools=document.createElement('div');tools.className='toolsLinks'
 for(const [id,title] of [['metrology','腔内仪器详情'],['diagnose','传感器总览']]){
  const b=$('#'+id);b.textContent=title;tools.append(b)
 }
 $('.wmTools').after(tools)
 nav.innerHTML='<div id="sourceMode" role="group" aria-label="数据工作模式">'+[['sim','仿真调参'],['live','实时接入'],['replay','历史回放']].map(([k,n])=>'<button data-source="'+k+'" aria-pressed="'+(k==='sim')+'">'+n+'</button>').join('')+'</div><button id="sourceSetup" aria-expanded="false"><span>模型与记录</span>'+icon('down',14)+'</button>'
 segmented($('#sourceMode'),b=>mode(b.dataset.source))
 $('#layoutToggle').insertAdjacentHTML('beforebegin','<button id="analysisToggle" aria-expanded="false" aria-controls="analysisPanel">结果分析'+icon('down',14)+'</button>')
 const toggle=$('#analysisToggle')
 function menu(open){
  toggle.setAttribute('aria-expanded',open);panel.hidden=!open
  if(!open)return
  const r=toggle.getBoundingClientRect()
  panel.style.top=r.bottom+8+'px';panel.style.left=Math.max(8,r.right-panel.offsetWidth)+'px'
  panel.querySelector('button').focus({preventScroll:true})
 }
 toggle.onclick=()=>menu(panel.hidden)
 panel.onclick=e=>{if(e.target.closest('button'))menu(false)}
 tools.onclick=()=>{if(!$('#layoutMenu').hidden)$('#layoutToggle').click()}
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))menu(false)},true)
 document.addEventListener('focusin',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))menu(false)})
 document.addEventListener('keydown',e=>{
  if(panel.hidden)return
  if(e.key==='Escape'){menu(false);toggle.focus();e.preventDefault();e.stopImmediatePropagation()}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   const all=Array.from(panel.querySelectorAll('button'))
   all[(all.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1)+all.length)%all.length].focus()
   e.preventDefault()
  }
 },true)
 window.addEventListener('resize',()=>menu(false))
 aside.append($('#metrics'))
 $('#sourceSetup').setAttribute('aria-haspopup','dialog')
 $('#zero').title='当前光束指向归零'
 const toolbar=document.createElement('div')
 toolbar.id='editTabs';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','光束参数分组')
 toolbar.innerHTML='<button data-edit="optics" aria-pressed="true">光学参数</button><button data-edit="timing" aria-pressed="false">脉冲与时序</button>'
 $('#settings').prepend(toolbar)
 const connections=$('#linkRow')
 $('#localReset').title='复位当前光束的指向、入瞳、束腰与束宽'
 const pulseKeys=new Set(['ppSeed','seed','width','trigger','delay','rpLead','rpMJ','tin'])
 function group(){
  const selected=aside.dataset.editor||'optics'
  const focused=$('main').classList.contains('focusUp')
  $('#pointDetails').hidden=focused||$('#nsPanels').hidden===false

  $('#controls').querySelectorAll('.slider').forEach(row=>{
   const key=row.querySelector('input[type=number]').id.slice(2)
   row.classList.toggle('timedParam',pulseKeys.has(key))
  })
  if(focused&&connections.parentNode!==$('#scrollFields'))$('#scrollFields').prepend(connections)
  if(!focused&&connections.parentNode!==$('#point'))$('#pulseBar').after(connections)
  for(const b of toolbar.children)b.setAttribute('aria-pressed',selected===b.dataset.edit)
 }
 function edit(name){
  aside.dataset.editor=name;group();$('#scrollFields').scrollTop=0;onEdit()
 }
 segmented(toolbar,b=>edit(b.dataset.edit))
 const ro=new MutationObserver(group)
 ro.observe($('#controls'),{childList:true});ro.observe($('main'),{attributes:true,attributeFilter:['class']});ro.observe($('#nsPanels'),{attributes:true,attributeFilter:['hidden']})
 edit('optics')
 return {group,edit}
}
