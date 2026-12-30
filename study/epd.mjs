import {cal,installCalibration,portSpecs} from '../src/calibration.mjs'
import {Vector3} from 'three'
import {detector,limits,standardReceiver,receiver,receive,detectorCSV,coneFraction} from '../src/epd.mjs'
const $=s=>document.querySelector(s)
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const power=n=>n===0?'0 W':n<.001?(n*1e6).toPrecision(3)+' µW':n<1?(n*1000).toPrecision(3)+' mW':n.toPrecision(4)+' W'
const pct=x=>(x*100).toFixed(1)+'%'
const title={diameter:'等效孔径 D · mm',distance:'PF 到孔径 L · mm',field:'PF 圆形视场直径 · µm'}
const profileName={asml:'S60 · 六路',cymer:'S57 · 四路',schupp:'S46 · 四路'}
const scene=([x,y,z])=>new Vector3(z,y,-x)
const atPF=(source,n,k)=>source.map((v,i)=>v+k*n[i])
const zones=['全部','内圈','外环','近侧','远侧']
const papers=[
 ['S46','Schupp 等，2021 · 四角度测量与立体角校正','https://doi.org/10.1088/1361-6463/ac0b70'],
 ['S48','US12669756B2 · 受光面距离和立体角','https://patents.justia.com/patent/12669756'],
 ['S57','US20070125970A1 图 3A · 集光镜外四探头','https://patents.justia.com/patent/20070125970'],
 ['S60','US10210963B2 图 1–4 · 六模块与杂散反射','https://patents.justia.com/patent/10210963']]
// Accumulate actual 3-D weights in screen bins. Changing viewpoint alters
// occlusion along the display axis only; it never changes accepted power.
function heat(canvas,s,g,at,depth,w,h,zone,visible){
 const W=Math.ceil(w/3),H=Math.ceil(h/3)
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 const ctx=canvas.getContext('2d')
 ctx.clearRect(0,0,W,H)
 if(!visible||!s.watts)return
 const grid=new Float32Array(W*H),[cx,cy]=at(.5,.5)
 const [ux,uy]=at(.5+1/g.width,.5),[vx,vy]=at(.5,.5-1/g.width)
 for(const cell of s.cells){
  if(zone===1&&!cell.core||zone===2&&cell.core||zone===3&&cell.depth<0||zone===4&&cell.depth>=0)continue
  const x=((cx+cell.u*(ux-cx)+cell.v*(vx-cx)+cell.depth*depth[0])*W/w)-.5
  const y=((cy+cell.u*(uy-cy)+cell.v*(vy-cy)+cell.depth*depth[1])*H/h)-.5
  const i=Math.floor(x),j=Math.floor(y)
  if(i<0||i>=W-1||j<0||j>=H-1)continue
  const a=x-i,b=y-j,k=j*W+i
  grid[k]+=cell.w*(1-a)*(1-b);grid[k+1]+=cell.w*a*(1-b)
  grid[k+W]+=cell.w*(1-a)*b;grid[k+W+1]+=cell.w*a*b
 }
 // A display-only separable kernel suppresses sampling stripes. No smoothing
 // is applied to integrated powers, the angle, or the detector stop.
 const pitch=Math.hypot(ux-cx,uy-cy)/3
 const radius=Math.min(16,Math.ceil(2.5*Math.max(.83,4*pitch)))
 const kernel=Array.from({length:2*radius+1},(_,i)=>Math.exp(-.5*((i-radius)*2.5/radius)**2))
 const temp=new Float32Array(grid.length)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const n=grid[y*W+x]
  if(n>0)for(let j=Math.max(-x,-radius);j<=Math.min(W-x-1,radius);j++)temp[y*W+x+j]+=n*kernel[j+radius]
 }
 grid.fill(0)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const n=temp[y*W+x]
  if(n>0)for(let j=Math.max(-y,-radius);j<=Math.min(H-y-1,radius);j++)grid[(y+j)*W+x]+=n*kernel[j+radius]
 }
 const im=ctx.createImageData(W,H),data=im.data
 let peak=0
 for(const n of grid)peak=Math.max(n,peak)
 if(!peak)return
 for(let i=0;i<grid.length;i++){
  const z=Math.sqrt(grid[i]/peak)
  if(z<.015)continue
  data[4*i]=110+145*Math.min(1,2*z)
  data[4*i+1]=35+195*z*z
  data[4*i+2]=132*(1-z)+26
  data[4*i+3]=245*Math.min(1,2.7*z)
 }
 ctx.putImageData(im,0,0)
}
export function epdView({lab,meter,read,show,save,reset,seek}){
 const box=$('#observer')
 box.insertAdjacentHTML('beforeend',`<canvas id="epdHeat" hidden></canvas>
 <aside id="epdInfo" hidden aria-label="EPD 接收诊断">
 <div><b id="epdName"></b><button id="epdNormal">正视</button><button id="epdSettings">几何设置</button></div>
 <span id="epdAngles"></span><span id="epdSize"></span>
 <div class="epdValues"><strong id="epdPower"></strong><span id="epdClock"></span></div>
 <canvas id="epdTrace" width="380" height="66" aria-label="视场内接收功率，点击定位时间" role="slider" tabindex="0"></canvas>
 <div><span id="epdStatus"></span><button id="epdSave" disabled>接收 CSV</button></div>
 <div id="epdZones">${zones.map((z,i)=>'<button data-zone="'+i+'" aria-pressed="'+(!i)+'">'+z+'</button>').join('')}</div>
 <div><label><input id="epdPaint" type="checkbox" checked>相对贡献</label><i></i><span id="epdShare"></span></div>
 </aside>`)
 $('#sightPlane').insertAdjacentHTML('beforeend','<path id="epdInner"/><path id="epdRay"/><text id="epdTip"></text>')
 const panel=$('#epdInfo'),canvas=$('#epdHeat'),trace=$('#epdTrace'),csv=$('#epdSave')
 // The legacy 'apply to all' uses the same per-port calibration as the editor.
 function setAll(opt){
  const next={...cal}
  for(const [layout,kind,id] of portSpecs)if(kind==='EPD')
   for(const k of Object.keys(limits))next[layout+'.'+id+'.'+k]=opt[k]
  installCalibration(next)
 }
 let custom=false,opt={...standardReceiver},zone=0,active='',g,rows,count=0,worker,timer,cache,frame,stamp,job
 const port=id=>detector(meter.layout.value,id)
 function stop(){
  clearTimeout(timer)
  if(worker)worker.terminate()
  worker=null;job=null;cache=null;frame=null;stamp=null
 }
 function choose(id){
  stop()
  active=port(id)?id:''
  panel.hidden=canvas.hidden=!active
  if(active){
   const p=port(active)
   if(!custom)opt={diameter:p.diameter,distance:p.distance,field:p.field}
   g=receiver(p,opt)
  }
 }
 function plot(){
  if(!frame)return
  const {q,i,ns,s,max}=frame,c=trace.getContext('2d')
  const x=t=>3+184*Math.max(0,Math.min(1,(t-q.c.mp)/(q.c.end-q.c.mp)))
  const y=v=>29-26*v/(max||1)
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,190,33)
  c.fillStyle='#aabed4';c.fillRect(3,29,184,.7)
  c.beginPath();c.strokeStyle='#ae4a12';c.lineWidth=1.55
  rows.forEach(({watts},j)=>{
   if(rows[j-1])c.lineTo(x(q.time[j]),y(watts))
   else {c.moveTo(x(q.time[j]),y(watts));c.lineTo(x(q.time[j])+.7,y(watts))}
  })
  c.stroke();c.fillStyle='#145fae';c.fillRect(x(ns)-.5,1,1,31)
  if(i>=0){c.beginPath();c.arc(x(ns),y(s.watts),2.8,0,7);c.fill()}
  const ready=count===rows.length&&q.available
  csv.disabled=!ready
  text('#epdStatus',!q.available?'无时间分布':ready?'整发 '+(rows.reduce((sum,row)=>sum+row.watts,0)*q.dt).toPrecision(4)+' nJ':'积分 '+count+' / '+rows.length)
  Object.assign(trace.dataset,{time:ns,watts:s.watts,count,bin:i,layout:q.layout,id:active,omega:g.omega,fraction:s.fraction,inner:s.inner,near:s.near})
  for(const [k,v] of Object.entries({min:q.c.mp,max:q.c.end,now:Math.max(ns,q.c.mp),text:'MP 后 '+(ns-q.c.mp).toFixed(2)+' ns，'+power(s.watts)}))trace.setAttribute('aria-value'+k,v)
 }
 function compute(p,r,q){
  stop()
  rows=new Array(q.time.length);count=0
  job={r,q}
  const token=job
  const accept=batch=>{
   if(token!==job)return
   for(const [i,row] of batch){rows[i]=row;count++}
   if(count===rows.length){worker?.terminate();worker=null}
   plot()
  }
  // Local file policies may disallow blob workers. Keep the fallback interruptible.
  const fallback=()=>{
   if(job!==token)return
   worker?.terminate();worker=null
   let i=0
   const next=()=>{
    if(job!==token)return
    while(rows[i])i++
    if(i===rows.length)return
    accept([[i,receive(p,r,q,i,g,false)]])
    timer=setTimeout(next,12)
   }
   next()
  }
  if(!q.available)return
  timer=setTimeout(()=>{
   const url=URL.createObjectURL(new Blob([__EPD_WORKER__],{type:'text/javascript'}))
   try{
    worker=new Worker(url)
    worker.onmessage=e=>accept(e.data)
    worker.onerror=e=>{e.preventDefault();fallback()}
    worker.postMessage({p,layout:q.layout,id:active,opt,calibration:cal})
   }catch{fallback()}finally{URL.revokeObjectURL(url)}
  },190)
 }
 function draw({at,w,h,axisAligned}){
  const {p,r}=read(),{q,i,ns}=meter.current
  if(job?.r!==r||job?.q!==q)compute(p,r,q)
  if(cache?.i!==i){
   cache={i,s:receive(p,r,q,i,g)}
   stamp=null
  }
  const {s}=cache,{port,origin,width,omega}=g
  frame={s,q,i,ns,max:q.peakKW*1000*coneFraction(p,r,g)}
  const {project,beamData}=lab()
  const toScreen=v=>project(scene(v).multiplyScalar(beamData.scale).toArray())
  const [x,y]=at(.5,.5),point=toScreen(atPF(origin,port.n,width))
  const dx=point[0]-x,dy=point[1]-y,len=Math.hypot(dx,dy)
  const tip=$('#epdTip'),arrow=$('#epdRay')
  const side=len>35
  const k=side?Math.min(1,130/len):0
  const ax=x+k*dx,ay=y+k*dy
  arrow.setAttribute('d',side?'M'+x+','+y+'L'+ax+','+ay+'l'+[(-8*dx+4*dy)/len,(-8*dy-4*dx)/len]+'M'+ax+','+ay+'l'+[(-8*dx-4*dy)/len,(-8*dy+4*dx)/len]:'')
  tip.setAttribute('x',side?ax:x);tip.setAttribute('y',side?ay-9:Math.max(65,at(.5,0)[1]-10))
  text('#epdTip',side?'至 '+active:(axisAligned?'⊙ ':'')+active+' · Ø '+width+' µm')
  const curve=Array.from({length:81},(_,j)=>at(.5+.25*Math.cos(j*Math.PI/40),.5+.25*Math.sin(j*Math.PI/40)))
  $('#epdInner').setAttribute('d','M'+curve.join('L')+'Z')
  const showHeat=$('#epdPaint').checked
  const sig=[w,h,...at(0,0),...at(1,0),...at(1,1),dx,dy,zone,showHeat].join(',')
  if(stamp!==sig){heat(canvas,s,g,at,[dx/width,dy/width],w,h,zone,showHeat);stamp=sig}
  text('#epdName','EPD '+active)
  text('#epdAngles','PF → '+active+'　θ '+port.theta+'°　φ '+((port.phi+90)%360)+'°')
  text('#epdSize','Ω '+(omega*1e6).toPrecision(4)+' µsr　视场 Ø '+width+' µm')
  text('#epdClock','MP '+(ns<q.c.mp?'−':'+')+Math.abs(ns-q.c.mp).toFixed(2)+' ns')
  text('#epdPower',q.available?power(s.watts):'无时间分布')
  const part=[s.fraction,s.inner,s.fraction-s.inner,s.near,s.fraction-s.near][zone]
  text('#epdShare',s.watts?(zone?'占信号 '+pct(part/s.fraction):'视场内 '+pct(Math.min(1,s.fraction))):s.fullW?'视场外':ns<=q.c.mp?'MP 尚未发光':'无带内信号')
  text('#liveNote',p.resolved?'分时 · 模拟贡献':'快速 · 按整发归一')
  panel.title='方向从 PF 指向探头。颜色按所选区域本帧峰值归一化。内圈为半径的一半，近侧为朝向探头的半空间。'
  plot()
 }
 $('#epdNormal').onclick=()=>{reset();lab().render()}
 $('#epdPaint').onchange=()=>lab().render()
 $('#epdZones').onclick=e=>{
  if(!e.target.dataset.zone)return
  zone=+e.target.dataset.zone
  for(const b of $('#epdZones').children)b.setAttribute('aria-pressed',+b.dataset.zone===zone)
  $('#epdPaint').checked=true;lab().render()
 }
 csv.onclick=()=>save(detectorCSV(frame.q,g,rows),'EPD-'+frame.q.layout+'-'+active+'.csv','text/csv;charset=utf-8')
 function scrub(e){
  const rect=trace.getBoundingClientRect(),{c}=frame.q
  seek(c.mp+(c.end-c.mp)*Math.max(0,Math.min(1,((e.clientX-rect.x)*190/rect.width-3)/184)))
 }
 trace.onpointerdown=e=>{trace.setPointerCapture(e.pointerId);scrub(e)}
 trace.onpointermove=e=>{if(trace.hasPointerCapture(e.pointerId))scrub(e)}
 trace.onkeydown=e=>{
  const {q,ns}=frame
  const t={ArrowRight:Math.max(q.c.mp,ns)+q.dt,ArrowLeft:Math.max(q.c.mp,ns-q.dt),Home:q.c.mp,End:q.c.end}[e.key]
  if(t!=null){e.preventDefault();e.stopPropagation();seek(t)}
 }
 $('#epdSettings').onclick=()=>{
  const {port}=g
  show('EPD '+active+' · 接收几何',`<section id="receiver">
   <div class="aperture"><svg viewBox="0 0 236 100" aria-label="圆孔接收锥剖面，不按比例"><path d="M18 50L197 15V85Z" fill="#f9e6d4" stroke="#a3470a"/><path d="M18 50H206M18 42V58" stroke="#345475" stroke-dasharray="4 2"/><path d="M197 15V85" stroke-width="4" stroke="#a3470a"/><text x="1" y="40">PF</text><text x="208" y="55">D</text><text x="98" y="66">L</text><text x="56" y="48">α</text><text x="32" y="93">接收锥剖面 · 角度放大示意</text></svg>
   <div>${profileName[meter.layout.value]}　·　${active}<br>θ ${port.theta}° 自 −Z 起算，φ ${(port.phi+90)%360}° 自 +X 指向 +Y<br>PF → 探头　(X, Y, Z) = (${[-port.n[1],port.n[0],port.n[2]].map(x=>(+x.toFixed(4)).toString()).join(', ')})<br><b id="epdAngle"></b></div></div>
   <form>${Object.keys(limits).map(k=>'<label>'+title[k]+'<input required type="number" min="'+limits[k][0]+'" max="'+limits[k][1]+'" step="any" name="'+k+'" value="'+opt[k]+'"></label>').join('')}
   <div><button type="button" class="sub" id="defaultPupil">默认值</button><button class="primary">应用到各路 EPD</button></div></form>
   <p>几何为本次会话的模拟假设。接收半角 α = atan(D / 2L)，Ω = 2π(1 − cos α)。视场独立限定 PF 物方圆柱。内圈半径为视场半径的一半，近侧指 PF 朝探头的半空间。</p>
   <p>下方波形显示轴向强度 kW/sr。左侧显示圆孔锥角积分再经视场截取的带内功率 W。着色按本帧所选区域的投影峰值归一化，分区只影响高亮。EPD 为积分探头，三维贡献来自模型估计。时间按发光时刻，未计飞行延时、滤镜透射、杂散反射和电子响应。</p>
   ${papers.map(([k,n,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+k+'　'+n+' ↗</a>').join('')}</section>`,true)
  const form=$('#receiver form')
  const values=()=>Object.fromEntries(Object.keys(limits).map(k=>[k,form.elements[k].valueAsNumber]))
  form.oninput=()=>{
   if(!form.matches(':valid'))return text('#epdAngle','请检查孔径、距离与视场的取值范围')
   const a=receiver(port,values())
   text('#epdAngle','α '+(a.alpha*180/Math.PI).toFixed(4)+'°　 Ω '+(a.omega*1e6).toPrecision(5)+' µsr')
  }
  $('#defaultPupil').onclick=()=>{for(const k in opt)form.elements[k].value=standardReceiver[k];form.oninput()}
  form.onsubmit=e=>{
   e.preventDefault();custom=false;setAll(values());choose(active);$('dialog').close();lab().render()
  }
  form.oninput()
 }
 function snapshot(){
  if(!active||!frame)return null
  return {id:active,layout:frame.q.layout,dt:frame.ns-frame.q.c.mp,...opt}
 }
 function configure({diameter,distance,field}){
  custom=true;opt={diameter,distance,field};zone=0
  for(const b of $('#epdZones').children)b.setAttribute('aria-pressed',+b.dataset.zone===0)
  $('#epdPaint').checked=true
 }
 return {port,choose,draw,snapshot,configure,recalibrate(){custom=false;choose(active)},get geometry(){return g}}
}
