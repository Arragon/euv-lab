import {alignment,stamp,timeOf} from '../connect/protocol.mjs'
const channels=['S1','S2','P1','P2','E1','E2','E3','E4','E5','E6']
const $=s=>document.querySelector(s)
export const origins={demo:'虚拟数据',device:'设备上报',simulation:'本地仿真',model:'模型输出'}
export function receiver(toggle){
 const pane=document.createElement('div')
 pane.id='sourcePane';pane.hidden=true
 pane.innerHTML='<div class="rxHead"><b></b><span></span><button class="link accent">返回联看</button></div><div class="rxGrid">'+channels.map((k,i)=>
  '<div data-channel="'+k+'"><b>'+['SCAM','SCAM','PCAM','PCAM','EPD','EPD','EPD','EPD','EPD','EPD'][i]+' '+k+'</b><div><canvas aria-label="'+k+' 上报数据"></canvas><span></span></div><small></small></div>').join('')+'</div><div class="rxFoot"></div>'
 $('#sensors').append(pane)
 toggle.setAttribute('aria-controls',pane.id)
 let last
 function draw(r,f){
  last=[r,f]
  const ms=f.measurements||[],a=f.actuators
  const ok=ms.filter(m=>alignment(r,f,m).valid).length
  toggle.textContent='源信号 '+ok+'/'+ms.length
  toggle.title='已对齐通道 / 上报通道 · 查看图像、波形和执行器回读'
  toggle.classList.toggle('outlier',ok<ms.length)
  if(pane.hidden)return
  $('.rxHead b').textContent=origins[r.source]+' · '+r.id
  $('.rxHead span').textContent=r.clock+'  |  Δt 容差 ±'+r.toleranceNs+' ns   ·   PP '+f.ppNs.toFixed(2)+' ns'
  const six=ms.some(m=>['E5','E6'].includes(m.channel))
  pane.classList.toggle('sixEPD',six)
  for(const el of pane.querySelectorAll('[data-channel]')){
   el.hidden=!six&&['E5','E6'].includes(el.dataset.channel)
   const m=ms.find(x=>x.channel===el.dataset.channel)
   const status=m?alignment(r,f,m):null
   const can=el.querySelector('canvas'),hint=el.querySelector('span')
   can.hidden=!status?.valid;hint.hidden=!can.hidden
   hint.textContent=status?.status??'未上报'
   el.classList.toggle('outlier',!!m&&!status.valid)
   el.title=m?'UTC '+stamp(timeOf(r,f)+status.dt)+' · '+status.status:'未上报'
   const dt=status?(status.dt>0n?'+':'')+status.dt+' ns':'—'
   el.querySelector('small').textContent=dt
   if(can.hidden)continue
   const ctx=can.getContext('2d')
   if(m.width){
    can.width=m.width;can.height=m.height
    const img=ctx.createImageData(m.width,m.height)
    for(let i=0;i<m.data.length;i++){
     const v=m.data[i];img.data.set([v,v,v,255],i*4)
    }
    ctx.putImageData(img,0,0)
    el.querySelector('small').textContent=dt+' · '+m.width+'×'+m.height
   }else{
    const w=can.width=350,h=can.height=128
    const lo=Math.min(...m.data,0),hi=Math.max(...m.data,0),span=hi-lo||1
    ctx.fillStyle='#f1f6fc';ctx.fillRect(0,0,w,h)
    ctx.strokeStyle='#b9cde2';ctx.lineWidth=2
    ctx.beginPath();ctx.moveTo(0,h-8+lo/span*(h-16));ctx.lineTo(w,h-8+lo/span*(h-16));ctx.stroke()
    ctx.beginPath();ctx.lineWidth=4;ctx.strokeStyle='#095fae'
    m.data.forEach((v,i)=>ctx.lineTo(i/(m.data.length-1||1)*w,h-8-(v-lo)/span*(h-16)));ctx.stroke()
    el.querySelector('small').textContent=dt+' · '+Number(Math.max(...m.data).toPrecision(3))+' '+m.unit
    el.title+=' · 峰值 '+Math.max(...m.data)+' '+m.unit+' · '+m.data.length+' 点，周期 '+m.periodNs+' ns'
   }
  }
  const numeric=v=>v==null?'—':+v.toFixed(4)
  $('.rxFoot').textContent='执行器回读　'+(a?'X '+numeric(a.x)+' µrad　Y '+numeric(a.y)+' µrad　Z '+numeric(a.z)+' mm　联锁 '+({open:'允许',blocked:'阻断',unknown:'未知'}[a.interlock]):'未上报')+'　｜　仅查看　·　EPD 各自缩放，下标为时差与峰值'
 }
 function open(visible){
  pane.hidden=!visible;toggle.setAttribute('aria-pressed',visible)
  if(visible&&last)draw(...last)
 }
 toggle.onclick=()=>open(pane.hidden)
 $('.rxHead button').onclick=()=>{open(false);toggle.focus()}
 return {draw,close:()=>open(false)}
}
