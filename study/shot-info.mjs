// Keep the existing citation links and the current module's live explanation.
// The popover is attached to body, outside the dock and scene layout.
export function shotInfo(){
 const $=s=>document.querySelector(s)
 const button=$('#shotAbout'),panel=$('#shotInfo'),detail=$('.guideText')
 const native=typeof panel.showPopover==='function'
 let shown=false
 function position(){
  if(!shown)return
  const a=button.getBoundingClientRect()
  if(!a.width){close();return}
  const x=Math.max(8,Math.min(innerWidth-panel.offsetWidth-8,a.right-panel.offsetWidth))
  const y=a.top-panel.offsetHeight-8
  panel.style.left=x+'px'
  panel.style.top=Math.max(8,Math.min(innerHeight-panel.offsetHeight-8,y>=8?y:a.bottom+8))+'px'
 }
 function close(focus=false){
  if(!shown)return
  shown=false
  button.setAttribute('aria-expanded','false')
  if(native&&panel.matches(':popover-open'))panel.hidePopover()
  panel.hidden=true
  if(focus)button.focus({preventScroll:true})
 }
 button.onclick=e=>{
  if(shown){close(true);return}
  shown=true
  panel.hidden=false
  if(native)panel.showPopover()
  button.setAttribute('aria-expanded','true')
  position()
  if(!e.detail)$('#shotDismiss').focus({preventScroll:true})
 }
 $('#shotDismiss').onclick=()=>close(true)
 panel.addEventListener('click',e=>{if(e.target.closest('#citation,#timeHelp'))close()})
 document.addEventListener('pointerdown',e=>{
  if(shown&&!panel.contains(e.target)&&!button.contains(e.target))close()
 },true)
 document.addEventListener('keydown',e=>{
  if(shown&&e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();close(true)
  }
 },true)
 document.addEventListener('focusin',e=>{
  if(shown&&!panel.contains(e.target)&&e.target!==button)close()
 })
 new ResizeObserver(position).observe(panel)
 window.addEventListener('resize',position)
 window.addEventListener('scroll',position,true)
 return shared=>{
  close()
  if(shared)$('#shotContext').append(detail)
  else $('#guide').append(detail)
  $('#shotContext').hidden=!shared
  $('#shotBasics').hidden=shared
 }
}
