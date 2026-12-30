import {cal,gateRefs} from '../src/calibration.mjs'
import {alignment} from '../connect/protocol.mjs'
import {phaseGate,phaseTime} from '../connect/shot.mjs'
const $=q=>document.querySelector(q)
const names={S:'SCAM',P:'PCAM',E:'EPD'}
const nodes={pp:'PP',rp:'RP',mp:'MP',peak:'主峰',euv:'EUV 峰'}
const kinds=Object.keys(names)
const fix=n=>+n.toFixed(4)
const label=({ref,offset})=>nodes[ref]+(offset?' '+(offset<0?'−':'+')+Math.abs(offset)+' ns':'')
let source,clock,now,redraw,commit
const settings={}
export const gates={
 syncConfiguration(){
  let changed=false
  for(const k of kinds){
   const ref=gateRefs[cal['gate.'+k+'.ref']],offset=cal['gate.'+k+'.offset']
   if(ref!==(settings[k]?.ref||'')||ref&&offset!==settings[k]?.offset){
    settings[k]=ref?{ref,offset}:null;changed=true
   }
  }
  if(changed)commit?.()
 },
 source(run,f,bounds){source=f?{run,f,bounds}:null},
 get enabled(){return kinds.some(k=>settings[k])},
 get shot(){return source?.f.shot},
 update(c,s){
  clock=c;now=s.ns
  for(const k of kinds){
   const lock=settings[k],g=phaseGate(k,lock,c,source)
   this[k]=g
   if(g){
    g.label=label(lock)
    const channels=g.frame?.measurements.filter(m=>m.channel[0]===k)
    if(channels){
     const bad=channels.find(m=>!alignment(source.run,g.frame,m).valid)
     g.warning=bad?bad.channel+' '+alignment(source.run,g.frame,bad).status:
       k!=='E'&&channels.length<2?'仅单路曝光':''
    }
    g.localError=g.error||(g.t<c.start||g.t>c.end?'超出循环':'')
   }
  }
  redraw?.()
 },
 // Only the offline generator may acquire an extra camera exposure on demand.
 exposures(shot,c){
  const times=[]
  for(const k of ['S','P'])if(settings[k]){
   const t=phaseTime(settings[k],shot,c)
   if(t!=null&&t>=c.start&&t<=c.end&&!times.some(x=>Math.abs(x-t)<.0005))times.push(t)
  }
  return times
 },
 moveEPD(dt){
  if(!settings.E)return false
  settings.E={ref:'mp',offset:fix(dt)}
  commit()
  return true
 }
}
export function initGates(repaint){
 const trigger=document.createElement('button')
 trigger.id='gateOpen';trigger.type='button';trigger.setAttribute('aria-label','量测时刻')
 trigger.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><span>量测时刻</span>'
 $('#livePower').before(trigger)
 const panel=document.createElement('section')
 panel.id='gatePanel';panel.className='ui';panel.popover='auto';panel.setAttribute('aria-label','量测时刻设置')
 panel.innerHTML=`<div class="gateHead"><b>量测时刻</b><span id="gateShot"></span><button class="link" id="gateClose" aria-label="关闭量测时刻">关闭</button></div>
  <div class="gateGrid"><span>量测</span><span>参考事件</span><span>偏移 / ns</span><span>本发采样</span>
  ${kinds.map(k=>`<label for="gateRef${k}">${names[k]}</label>
   <select id="gateRef${k}" aria-label="${names[k]} 参考事件"><option value="">跟随游标</option>${Object.entries(nodes).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')}</select>
   <input id="gateNs${k}" type="number" step="any" value="0" disabled aria-label="${names[k]} 偏移纳秒">
   <output id="gateStatus${k}"></output>`).join('')}</div>
  <div class="gateFoot"><button id="gateHere" title="按本发游标距 MP 的时间锁定。无 MP 时改用 PP">锁定当前时刻</button><button id="gatePreset" title="SCAM 锁定 MP，PCAM 与 EPD 锁定 MP 后 21 ns">中靶与发光</button><button id="gateReset" class="link">全部跟随</button></div>
  <p>逐发重算，负值为提前。相机仅读同发曝光，EPD 在波形内插值。锁定后，拖动波形仅调整 EPD 相对 MP 的偏移。</p>`
 document.body.append(panel)
 trigger.popoverTargetElement=panel
 trigger.setAttribute('aria-expanded','false')
 $('#gateClose').onclick=()=>{panel.hidePopover();trigger.focus()}
 const place=()=>{
  if(!panel.matches(':popover-open'))return
  const b=trigger.getBoundingClientRect(),above=b.top-panel.offsetHeight-8
  panel.style.left=Math.max(10,Math.min(b.right-panel.offsetWidth,innerWidth-panel.offsetWidth-10))+'px'
  panel.style.top=Math.max(10,Math.min(above<10?b.bottom+8:above,innerHeight-panel.offsetHeight-10))+'px'
 }
 panel.ontoggle=()=>{
  const shown=panel.matches(':popover-open')
  trigger.setAttribute('aria-expanded',shown)
  if(shown){place();$('#gateRefS').focus({preventScroll:true})}
 }
 window.addEventListener('resize',place)
 document.addEventListener('scroll',place,true)
 function apply(){
  for(const k of kinds){
   const ref=$('#gateRef'+k),num=$('#gateNs'+k)
   ref.value=settings[k]?.ref||'';num.disabled=!ref.value;num.value=settings[k]?.offset??0
   cal['gate.'+k+'.ref']=gateRefs.indexOf(ref.value)
   if(ref.value)cal['gate.'+k+'.offset']=+num.value
  }
  repaint()
 }
 commit=apply
 for(const k of kinds){
  const ref=$('#gateRef'+k),num=$('#gateNs'+k)
  const change=()=>{
   if(ref.value&&(!Number.isFinite(num.valueAsNumber)||Math.abs(num.valueAsNumber)>1e6)){num.value=settings[k]?.offset??0;return}
   settings[k]=ref.value?{ref:ref.value,offset:num.valueAsNumber}:null
   apply()
  }
  ref.onchange=num.onchange=change
  num.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();change();num.select()}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault()
    num.value=fix((num.valueAsNumber||0)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:e.altKey?0.1:1))
    change()
   }
  }
 }
 $('#gateReset').onclick=()=>{for(const k of kinds)settings[k]=null;apply()}
 $('#gateHere').onclick=()=>{
  const mp=phaseTime({ref:'mp',offset:0},gates.shot,source?null:clock)
  for(const k of kinds)settings[k]={ref:mp==null?'pp':'mp',offset:fix(now-(mp??0))}
  apply()
 }
 $('#gatePreset').onclick=()=>{for(const k of kinds)settings[k]={ref:'mp',offset:k==='S'?0:21};apply()}
 redraw=()=>{
  const locks=kinds.filter(k=>gates[k])
  trigger.classList.toggle('locked',!!locks.length)
  const state=locks.length?'已锁 '+locks.length+' 组':'量测时刻'
  if(trigger.querySelector('span').textContent!==state)trigger.querySelector('span').textContent=state
  trigger.title=locks.map(k=>names[k]+' · '+gates[k].label).join('　')||'按发次锁定相机曝光和波形游标'
  $('#gateShot').textContent=gates.shot?'第 '+gates.shot.id+' 发':source?'无发次':'本地模型'
  for(const k of kinds){
   const g=gates[k],el=$('#gateStatus'+k)
   const problem=g?.error||g?.issue||g?.warning
   const status=problem||(!g?'跟随':'PP '+fix(g.t)+' ns')
   if(el.textContent!==status)el.textContent=status
   el.title=g?.t!=null?'PP '+fix(g.t)+' ns'+(g.frame?' · 帧 '+g.frame.seq:''):''
   el.classList.toggle('warn',!!problem)
   const b=$('#timePanel [data-w-open="'+names[k]+'"].miniPop')
   if(g){b.dataset.lock=g.label;b.title=names[k]+' · 锁定 '+g.label+' · 弹出独立窗口'}
   else if(b.dataset.lock){delete b.dataset.lock;b.title='弹出 '+names[k]+' 独立窗口'}
  }
 }
 redraw()
}
