// Framework-free primitives. Return a cleanup function for every subscription.
export function segmented(root,onChange=()=>{}){
 const items=()=>Array.from(root.querySelectorAll('button[aria-pressed]')).filter(x=>!x.disabled&&!x.hidden)
 const ac=new AbortController(),opts={signal:ac.signal}
 root.addEventListener('click',e=>{
  const b=e.target.closest('button[aria-pressed]')
  if(!items().includes(b))return
  for(const item of items())item.setAttribute('aria-pressed',item===b)
  onChange(b)
 },opts)
 root.addEventListener('keydown',e=>{
  const all=items(),i=all.indexOf(e.target)
  if(i<0||!['Home','End','ArrowRight','ArrowLeft'].includes(e.key))return
  e.preventDefault()
  const next=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length
  all[next].focus();all[next].click()
 },opts)
 return ()=>ac.abort()
}
export function parameter(root,onChange=()=>{}){
 const number=root.querySelector('[type=number]'),slider=root.querySelector('[type=range]'),err=root.querySelector('[role=alert]')
 const ac=new AbortController(),opts={signal:ac.signal}
 const min=Number(number.min),max=Number(number.max)
 slider.min=number.min;slider.max=number.max;slider.step=number.dataset.step||number.step||'1'
 let current=number.valueAsNumber
 function render(value){
  if(!Number.isFinite(value)||value<min||value>max)throw Error('参数越界')
  current=value;slider.value=number.value=String(value)
  err.textContent='';number.removeAttribute('aria-invalid')
 }
 function commit(value){
  if(!Number.isFinite(value)||value<min||value>max){
   number.value=current
   err.textContent='范围 '+min+' 至 '+max+'，已保留上次值。'
   number.setAttribute('aria-invalid','true')
   return
  }
  const changed=value!==current
  render(value);if(changed)onChange(value)
 }
 render(current)
 slider.addEventListener('input',()=>commit(slider.valueAsNumber),opts)
 const detach=nudgeNumber(number,()=>current,commit,+slider.step||1)
 return {set:render,get value(){return current},destroy(){ac.abort();detach()}}
}
export function download(name,content,type='text/plain;charset=utf-8'){
 const href=URL.createObjectURL(new Blob([content],{type}))
 const el=document.createElement('a');el.href=href;el.download=name;el.click()
 setTimeout(()=>URL.revokeObjectURL(href),2000)
}

// Preserve the exact unrounded value on Escape. Steps use display coordinates.
// The host owns validation, state and updates to all dependent views.
export function nudgeNumber(input,read,commit,step){
 const controller=new AbortController(),opts={signal:controller.signal}
 let start,stepped=false
 input.title='↑ ↓ 微调，Shift ×10，Esc 还原'
 input.addEventListener('focus',()=>{start=read();stepped=false},opts)
 input.addEventListener('change',()=>commit(input.valueAsNumber),opts)
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'){input.blur();return}
  if(e.key==='Escape'){
   e.preventDefault();e.stopPropagation()
   input.value=start
   if(stepped)commit(start)
   input.blur()
   return
  }
  if(!['ArrowUp','ArrowDown'].includes(e.key)||e.ctrlKey||e.metaKey||e.altKey)return
  e.preventDefault()
  const x=Number.isFinite(input.valueAsNumber)?input.valueAsNumber:read()
  const value=x+(e.key==='ArrowUp'?1:-1)*step*(e.shiftKey?10:1)
  const next=Math.min(+input.max,Math.max(+input.min,+value.toFixed(9)))
  stepped=true;commit(next)
 },opts)
 return ()=>controller.abort()
}
