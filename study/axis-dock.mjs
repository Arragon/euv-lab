import {axes,physical,radians,gestures} from './camera.mjs'

export function axisDock(canvas,lab,{pick,manual,reset}){
 const $=s=>document.querySelector(s),dock=$('#axisDock')
 const controls=lab.controls,panel=$('#axisPanel'),menu=$('#axisMenu')
 const choices=[...dock.querySelectorAll('[data-lock-axis]')]
 const views=[...dock.querySelectorAll('[data-align-axis]')]
 const colors={x:'#b73b3b',y:'#087554',z:'#155fbc'}
 const names={x:'锡滴下落方向',y:'沿 +Y 看剖面，光路从左向右',z:'PF 到 IF 的方向'}
 const glyph=$('#axisGlyph')
 let previous=''
 const svg=(name,attrs)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',name)
  for(const key in attrs)node.setAttribute(key,attrs[key])
  glyph.append(node)
  return node
 }
 const limbs=Object.entries(axes).map(([key,axis])=>({
   key,axis,
   back:svg('line',{x1:18,y1:16,stroke:colors[key],'stroke-width':1,'stroke-dasharray':'2 2',opacity:.55}),
   line:svg('line',{x1:18,y1:16,stroke:colors[key],'stroke-width':1.65}),
   dot:svg('circle',{r:3,fill:colors[key],stroke:'white','stroke-width':.8})
 }))
 function draw(){
  const {direction,up,right}=controls.basis()
  const xyz=v=>physical(v).map(x=>+x.toFixed(9)).join(',')
  const dir=xyz(direction),top=xyz(up),lock=controls.lock
  const hash=dir+'|'+top+'|'+lock
  if(previous===hash)return
  previous=hash
  const facing=controls.facing()
  Object.assign(dock.dataset,{direction:dir,up:top,right:xyz(right),facing,lock})
  for(const {line,back,dot,axis} of limbs.sort((a,b)=>a.axis.dot(direction)-b.axis.dot(direction))){
   const u=12*axis.dot(right),v=-12*axis.dot(up)
   line.setAttribute('x2',18+u);line.setAttribute('y2',16+v)
   back.setAttribute('x2',18-u);back.setAttribute('y2',16-v)
   dot.setAttribute('cx',18+u);dot.setAttribute('cy',16+v)
   glyph.append(back,line,dot)
  }
  for(const b of views){
   const k=b.dataset.alignAxis,c=k.toUpperCase(),here=facing[1]===k
   b.textContent=here?(facing[0]==='+'?'+':'−')+c:c
   b.setAttribute('aria-pressed',here)
   const reverse=here&&controls.snapSide(k)!==(facing[0]==='+'?1:-1)
   b.title=(reverse?'反向观察':'沿 '+c+' 轴回正')+'（'+names[k]+'） · '+c+' / Shift+'+c
   b.setAttribute('aria-label',c+' 轴回正'+(here?'，当前'+(facing[0]==='+'?'正':'负')+'向'+(reverse?'，再按翻面':'，点击恢复上方向'):''))
  }
  for(const b of choices)b.setAttribute('aria-pressed',b.dataset.lockAxis===lock)
  const free=lock==='free',label=free?'绕轴':'绕 '+lock.toUpperCase()
  menu.querySelector('span').textContent=label
  menu.setAttribute('aria-label',free?'绕轴旋转，当前自由旋转':label+' 轴旋转，切换旋转轴')
  $('#unlockAxis').hidden=free
  $('#axisTip').textContent=free?'拖动旋转。下方角度绕视线旋转。':
     (Math.abs(axes[lock].dot(direction))>.95?'绕画面中心拖动。':'沿垂直于轴的方向拖动。')+'角度遵循右手定则。'
  canvas.style.cursor=free?'':'move'
 }
 function open(on){
  if(on){
   const bounds=dock.getBoundingClientRect(),scene=canvas.getBoundingClientRect()
   const space=dock.parentElement.id==='switches'?innerHeight-bounds.bottom:bounds.top-scene.top
   panel.style.maxHeight=Math.max(152,space-16)+'px'
  }
  panel.hidden=!on
  menu.setAttribute('aria-expanded',on)
 }
 function place(){
  // An embedding page can replace the document while a resize is queued.
  if(!canvas.isConnected){observer.disconnect();return}
  const header=matchMedia('(max-width:1050px)').matches&&!canvas.parentElement.classList.contains('big')
  const host=header?$('#switches'):$('#viewTools')
  if(!host||dock.parentElement===host)return
  open(false)
  if(header)host.append(dock)
  else host.prepend(dock)
 }
 const observer=new ResizeObserver(place)
 observer.observe(canvas);place()
 function setLock(id){controls.lock=id;draw()}
 function align(id,negative=false){
  manual();open(false)
  const sign=controls.snapSide(id,negative)
  if(id==='y'&&sign===1){
   const cut=$('#cutaway')
   cut.setAttribute('aria-pressed','true')
   lab.shell=false
  }
  controls.align(id,sign);draw()
 }
 function turn(degrees){manual();controls.turn(radians(degrees));draw()}
 function restore(){
  open(false);controls.lock='free';reset();draw()
 }
 menu.onclick=()=>open(panel.hidden)
 for(const b of views)b.onclick=e=>align(b.dataset.alignAxis,e.shiftKey)
 for(const b of choices)b.onclick=()=>setLock(b.dataset.lockAxis)
 $('#unlockAxis').onclick=()=>{setLock('free');open(false);menu.focus({preventScroll:true})}
 for(const b of dock.querySelectorAll('[data-turn]'))b.onclick=()=>turn(Number(b.dataset.turn))
 const input=$('#axisAngle')
 input.required=true
 $('#applyAngle').onclick=()=>{if(input.reportValidity())turn(input.valueAsNumber)}
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#applyAngle').click()}}
 $('#cameraReset').onclick=restore
 document.addEventListener('pointerdown',e=>{if(!dock.contains(e.target))open(false)},true)
 document.addEventListener('focusin',e=>{if(!dock.contains(e.target))open(false)})
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!panel.hidden){
    e.preventDefault();e.stopPropagation()
    open(false);menu.focus({preventScroll:true})
   }
 },true)
 gestures(canvas,lab,manual,pick)
 canvas.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const k=e.key.toLowerCase()
  if(Object.hasOwn(axes,k)){if(!e.repeat)align(k,e.shiftKey)}
  else if(k==='t'&&lab.view===12){if(!e.repeat)$('#fuTargetLock').click()}
  else if(lab.view===12&&/^[123]$/.test(k)){if(!e.repeat)$('#fuPulsePick').children[Number(k)-1].click()}
  else if(k==='home')restore()
  else if(['+','-','='].includes(k))lab.zoom(k==='-'?.8:1.25)
  else if(['[',']'].includes(k))turn(k==='['?-15:15)
  else if(k.startsWith('arrow')){
    const sign=['arrowleft','arrowdown'].includes(k)?-1:1
    const degrees=sign*(e.shiftKey?15:5)
    const horizontal=['arrowleft','arrowright'].includes(k)
    if(controls.lock!=='free'){
     const a=axes[controls.lock],{up,right}=controls.basis()
     const tangent=horizontal?-a.dot(up):a.dot(right)
     turn((tangent< -1e-6?-1:1)*degrees)
    }else{
     const step=degrees/252
     manual()
     controls.drag(horizontal?step:0,horizontal?0:-step,1);draw()
    }
  }else return
  e.preventDefault()
 }
 draw()
 return {draw,place}
}
