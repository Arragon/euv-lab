import {cal} from '../src/calibration.mjs'
import {dualScam} from '../src/dual-scam.mjs'

const camera=(id,name,interactive)=>`<div class="ds-camera" data-ds-camera="${id}">
 <canvas width="400" height="260" role="img" aria-label="SCAM ${id} 靶影"></canvas>
 <div class="ds-data">
  <div class="ds-label"><b>${interactive?'<button class="ds-view" aria-label="按 '+id+' 观察 MP 到靶前的锡靶">'+id+'</button>':id}　${name}</b><span data-ds="theta"></span></div>
  <div><span>宽 × 高</span><strong data-ds="wh"></strong></div>
  <div><span>长 × 短</span><strong data-ds="axes"></strong></div>
  <div><span>轴倾角 α</span><strong data-ds="angle"></strong></div>
  <div><span>视线角 β</span><strong data-ds="beta"></strong></div>
 </div>
</div>`

// No shared IDs. The workbench and an open instrument dialog can each own
// a panel without sharing a canvas or losing the expanded method note.
export function dualHTML(interactive=false){
 return `<section class="dual-scam" aria-label="MP 到靶时双 SCAM 锡靶尺寸与角度">
  <div class="ds-heading"><b>MP 到靶前 · 双 SCAM</b><span data-ds="field"></span></div>
  <div class="ds-grid">
   ${camera('S1','侧视',interactive)}${camera('S2','前视',interactive)}
   <div class="ds-data ds-summary">
    <div class="ds-label"><b>三维锡靶</b><span>MP 时刻</span></div>
    <div><span>模型直径</span><strong data-ds="diameter"></strong></div>
    <div><span>含边外径</span><strong data-ds="outer"></strong></div>
    <div><span>法向 ∠+Z</span><strong data-ds="tilt"></strong></div>
    <div><span>双视估角</span><strong data-ds="pair"></strong></div>
   </div>
  </div>
  <div class="ds-caption"><span><i></i>长轴 α 从 ↑v 顺时针为正</span><span><i></i>短轴</span><span>β 由短长轴比估算法向与视线夹角</span></div>
  <details class="ds-method">
   <summary>读图方法</summary>
   <div>两机在 MP 前 6 ns 同步曝光，560 nm 背光。相机角度 θ 从 −Z 计，布置参考 Schupp 等的实验图 1(b)。两图水平视场相同。冷锡按不透明投影，忽略云消光和离散碎滴。</div>
   <div>宽高为阴影遮光量半峰轮廓沿 u、v 的跨度。长短轴为同一轮廓沿二阶矩主方向的跨度，区别于单通道的 4σ 宽度。α 从画面上方向右为正，按 180° 周期显示。β ≈ arccos(短轴 / 长轴)，仅对薄圆片成立，边缘厚度和成像模糊会产生偏差。</div>
   <div>短长轴比超过 0.97，或轴差不足 1.5 µm 与 2 像素中的较大值时，角度未定。轴比超过 0.92 或轴差不足 6 µm 与 4 像素中的较大值时标为偏弱。其余标为清晰。该判据只描述几何可辨性。</div>
   <div>模型直径取 2R，外径计入环缘。法向倾角相对 +Z。双视交会用两条长轴的三维叉积估计法向与 +Z 的锐角。长轴夹角不足 10° 时停用交会。未成片或方向不清时不反演。</div>
   <div>若两路 α 均在 ±0.5° 内，近似法向 N 位于两视线所在平面。由两路轴比 q ≈ h + (1 − h)|N·n| 联立估角，n 为对应视线，h 是两路共用的边缘展宽比例，限 0 至 15%。多解或无有效解时不报角度。两机模糊、环缘投影及曝光运动不完全一致，轴比估角会有偏差。</div>
  </details>
 </section>`
}

const num=n=>n==null?'—':(Math.abs(n)<.05?0:n).toFixed(1)
const degrees=n=>n==null?'未定':num(n)+'°'
const label=(el,k,t)=>{el.querySelector('[data-ds="'+k+'"]').textContent=t}

function paint(canvas,{image:im,port,measure:m}){
 const {width:w,height:h,pixels,pitch:p}=im,ctx=canvas.getContext('2d')
 const img=ctx.createImageData(w,h)
 for(let i=0;i<pixels.length;i++){
   const g=241-pixels[i]*219,o=i*4
   img.data[o]=g-5;img.data[o+1]=g;img.data[o+2]=g+4;img.data[o+3]=255
 }
 ctx.putImageData(img,0,0)
 ctx.save()
 ctx.lineCap='round'
 const line=(a,b,color,width)=>{
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b)
   ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 const pixel=([u,v])=>[w/2+u/p,h/2-v/p]
 if(m.axes){
   if(Math.abs(m.angle)>3){
     const [a,b]=m.axes[0].map(pixel)
     const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
     const radius=Math.min(64,m.major/p*.35)
     ctx.setLineDash([5,4])
     line([x,y],[x,y-radius-6],'#ffffffdd',3)
     line([x,y],[x,y-radius-6],'#566a7c',1)
     ctx.setLineDash([])
     ctx.beginPath()
     ctx.arc(x,y,radius,-Math.PI/2,-Math.PI/2+m.angle*Math.PI/180,m.angle<0)
     ctx.strokeStyle='#079590';ctx.lineWidth=2.5;ctx.stroke()
   }
   for(let i=0;i<2;i++){
     const [a,b]=m.axes[i].map(pixel)
     const color=i?'#c45e0d':'#008884'
     line(a,b,'#ffffffdb',5)
     line(a,b,color,2.8)
   }
 }
 ctx.font='600 21px Arial,sans-serif'
 ctx.fillStyle='#274159';ctx.textBaseline='middle'
 const text=(s,x,y)=>{
   ctx.strokeStyle='#f3f7fb';ctx.lineWidth=4;ctx.strokeText(s,x,y);ctx.fillText(s,x,y)
 }
 text('↑v',16,24);text('u→',16,50)
 const bar=[10,20,25,50,100,200].filter(x=>x<=w*p*.23).at(-1)??10
 const x=16,y=h-18
 line([x,y],[x+bar/p,y],'#ffffffcc',8)
 line([x,y],[x+bar/p,y],'#274159',4)
 text(bar+' µm',x,y-22)
 ctx.restore()
 canvas.setAttribute('aria-label',port.id+' 模拟阴影。'+(m.valid?
   '宽 '+num(m.width)+' 微米，高 '+num(m.height)+' 微米，长轴倾角 '+degrees(m.angle):m.reason))
}

const last=new WeakMap()
export function renderDual(root,p,r){
 const panel=root.matches?.('.dual-scam')?root:root.querySelector('.dual-scam')
 if(!panel)return
 const data=dualScam(p,r)
 if(last.get(panel)===data)return data
 const {span,views,model,pair}=data
 label(panel,'field','曝光 '+cal['scam.gate']+' ns　·　水平视场 '+span+' µm　·　尺寸单位 µm')
 for(const view of views){
   const {port,measure:m}=view
   const el=panel.querySelector('[data-ds-camera="'+port.id+'"]')
   paint(el.querySelector('canvas'),view)
   label(el,'theta','θ '+port.theta+'°')
   label(el,'wh',m.valid?num(m.width)+' × '+num(m.height):m.reason)
   label(el,'axes',m.valid?num(m.major)+' × '+num(m.minor):'—')
   label(el,'angle',m.valid?degrees(m.angle):'—')
   const angle=el.querySelector('[data-ds="angle"]')
   const status=angle.ownerDocument.createElement('small')
   status.textContent=({clear:'清晰',weak:'偏弱',none:m.reason})[m.reliability]
   status.className='ds-'+m.reliability
   angle.append(status)
   label(el,'beta',!m.valid?'—':m.angle==null||model.tilt==null?'未定':'≈ '+degrees(m.obliquity))
 }
 label(panel,'diameter',num(model.diameter))
 label(panel,'outer',num(model.outer))
 label(panel,'tilt',model.tilt==null?'未成片':degrees(model.tilt))
 label(panel,'pair',pair.tilt==null?pair.reason:'≈ '+degrees(pair.tilt))
 if(pair.tilt!=null){
   const method=panel.ownerDocument.createElement('small')
   method.textContent=pair.method==='ratio'?'轴比':'交会'
   panel.querySelector('[data-ds=pair]').append(method)
 }
 last.set(panel,data)
 return data
}
