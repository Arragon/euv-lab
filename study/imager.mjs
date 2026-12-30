import {imageLayer,fusion} from './fusion.mjs'
import {cameras} from '../src/live-diagnostics.mjs'
const fix=(n,dp=1)=>Number.isFinite(n)?(Math.abs(n)<.5*10**-dp?0:n).toFixed(dp):'—'
const clamp=(n,x)=>Math.min(x,Math.max(-x,n))
const title={S1:'侧视',S2:'前视',P1:'发光投影',P2:'发光投影'}
const text=(node,s)=>{if(node.textContent!==s)node.textContent=s}
function readings(sc,im,m,pair,s){
 const pos=v=>fix(v)
 if(sc&&!im?.total)return [['宽 × 高 / µm','—'],['长 × 短 / µm','—'],['长轴 α / °','—'],['视线 β / °','—']]
 if(!im?.total)return [['质心 u / µm','—'],['质心 v / µm','—'],['宽度 u / µm','—'],['宽度 v / µm','—']]
 if(!sc)return [['质心 u / µm',pos(im.cu)],['质心 v / µm',pos(im.cv)],['4σ 宽 u / µm',pos(im.du)],['4σ 宽 v / µm',pos(im.dv)]]
 if(pair.hot)return [['峰值损失 / %',fix(im.peak*100,2)],['曝光 / ns','6.0'],['MP 后 / ns',pos(pair.after)],['成像',pair.after<6?'混合门':'偏折估计']]
 return [['宽 × 高 / µm',m.valid?pos(m.width)+' × '+pos(m.height):'—'],['长 × 短 / µm',m.valid?pos(m.major)+' × '+pos(m.minor):'—'],['长轴 α / °',pos(m.angle)],['视线 β / °',s.shape.flat>=.99&&m.angle!=null?pos(m.obliquity):'—']]
}
// Use unannotated thumbnails, with a fresh object-space scale for each zoom.
// Each view maps its own u/v coordinates. Pixels in a second view represent
// different rays, so the probe cursor is local to a single sensor.
export function imager(root,{kind,movie,read,openPort,icon,save,prefix='',onView=()=>{}}){
 const key=id=>prefix+id
 const $=id=>document.getElementById(id.startsWith('mi')?key(id):id)
 const sc=kind==='SCAM',ports=sc?movie.pair.views.map(v=>v.port):cameras,ids=ports.map(p=>p.id)
 let mag=1,choice='pair',hover
 const visible=()=>choice==='pair'?ids:[choice]
 const clear=()=>{hover=null;for(const a of views)a.cross.hidden=true}
 const toggle=(id,label)=>'<label><input type="checkbox" data-switch="'+id+'" '+($(id).checked?'checked':'')+'>'+label+'</label>'
 root.innerHTML=`<div class="miTools">
  <div class="miSelect">${['pair',...ids].map(k=>'<button data-img="'+k+'" aria-pressed="'+(choice===k)+'">'+(k==='pair'?'双路对照':k)+'</button>').join('')}</div>
  ${sc?toggle('timeROI','跟靶取景')+toggle('timeWide','宽视场'):'<select id="'+key('miPcBand')+'" aria-label="发光波段">'+$('pcBand').innerHTML+'</select>'}
  <div class="miSelect miScale">${[1,2,4].map(n=>'<button data-zoom="'+n+'" aria-pressed="'+(mag===n)+'">'+n+'×</button>').join('')}</div>
  <button id="${key('miOrigin')}" title="恢复原始画幅">${icon('reset',15)}复位</button>
  <button id="${key('miImageCSV')}">${icon('download',15)}导出读数</button></div>
  <div class="miPair ${sc?'shadowPair':'zoomPC'}" ${sc&&!prefix?'id="timeEnlarged"':''}>
    ${ports.map(({id,theta,phi})=>`<div class="miCamera" data-camera="${id}">
     <div class="miCaption"><b>${id}　${title[id]}</b><span>θ ${theta}°　 φ ${(phi+90)%360}°</span><button data-aim="${id}" class="accent">三维视角  ↗</button></div>
     <div class="miFrame"><canvas tabindex="0" aria-label="${id} 物方图像，方向键读点，按住 Shift 加方向键平移"></canvas><i hidden></i><output></output></div>
     <div class="miStats"></div></div>`).join('')}
  </div><div class="miStatus"><span id="${key('miQuality')}"></span><strong id="${key('miRead')}"></strong></div>`
 const views=ports.map((port,i)=>{
  const card=root.querySelector('[data-camera='+port.id+']'),canvas=card.querySelector('canvas')
  const a={i,port,card,canvas,cross:card.querySelector('i'),frame:card.querySelector('.miFrame'),note:card.querySelector('output'),
    base:document.createElement('canvas'),x:0,y:0,stats:card.querySelector('.miStats')}
  card.querySelector('[data-aim]').onclick=()=>openPort(port.id)
  let drag
  const point=e=>{
   const b=canvas.getBoundingClientRect()
   if(!b.width)return
   const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
   if(drag&&mag>1){
    a.x=clamp(drag.a-(x-drag.x)/mag,.5-.5/mag)
    a.y=clamp(drag.b-(y-drag.y)/mag,.5-.5/mag)
    paint(a)
   }
   inspect(a,x,y)
  }
  canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true})
   const b=canvas.getBoundingClientRect()
   drag={x:(e.clientX-b.x)/b.width,y:(e.clientY-b.y)/b.height,a:a.x,b:a.y}
   point(e)
  }
  canvas.onpointermove=point
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointerleave=canvas.onblur=()=>{clear();status()}
  canvas.onkeydown=e=>{
   const d={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
   if(!d)return
   e.preventDefault()
   if(e.shiftKey){
    a.x=clamp(a.x+.08*d[0]/mag,.5-.5/mag);a.y=clamp(a.y+.08*d[1]/mag,.5-.5/mag);paint(a)
   }
   const prev=hover?.a===a?hover:{x:.5,y:.5}
   inspect(a,prev.x+d[0]*.0125,prev.y+d[1]*.0125)
  }
  return a
 })
 function inspect(a,u,v){
  const x=clamp(u-.5,.49999)+.5,y=clamp(v-.5,.49999)+.5
  clear();hover={a,x,y}
  const {canvas,cross}=a
  cross.hidden=false;cross.style.left=canvas.offsetLeft+x*canvas.clientWidth+'px';cross.style.top=canvas.offsetTop+y*canvas.clientHeight+'px'
  status()
 }
 function status(){
  const pair=read().pair||movie.pair,s=read().state||movie.state
  if(views.some(v=>v.layer)){
   text($('miQuality'),'源端灰度 DN · 按帧配准　/　橙色源端 · 蓝色参考　/　差值为源端减参考')
   let msg='移动指针读取源端与参考像素'
   if(hover){
    const {a,x,y}=hover,c=a.layer,m=c?.m
    if(c?.valid){
     const i=Math.min(m.width-1,Math.floor((.5+a.x+(x-.5)/mag)*m.width))+m.width*Math.min(m.height-1,Math.floor((.5+a.y+(y-.5)/mag)*m.height))
     msg=a.port.id+'　源端 '+m.data[i]+'　参考 '+(c.base?.[i]??'—')+'　Δ '+(c.stats?.diff[i]??'—')+' DN'
    }else msg=c?.issue||'未上报'
   }
   text($('miRead'),msg);return
  }
  const info=sc?(pair.hot?(pair.after<6?'跨 MP 曝光':'偏折估计')+' · 残锡未知':'560 nm 背光 · 6 ns 曝光'):'固定 PF · '+fix(read().q.dt,3)+' ns 分箱 · 双机共用色标'
  const target=sc&&!pair.hot?'靶径 '+fix(s.diameter)+' µm　法向倾角 '+(s.angle==null?'未定':fix(s.angle)+'°'):'瞬时 EUV '+(read().q.available?fix(read().power,2)+' kW':'无分时解')
  text($('miQuality'),info+'　·　水平视场 '+fix(views[0].span/mag,1)+' µm　·　'+(mag===1?'移动指针读点':'拖动平移'))
  let msg=target
  if(hover){
   const {a,x,y}=hover,im=a.im,U=(a.x+(x-.5)/mag)*a.span,V=-(a.y+(y-.5)/mag)*a.span*.65
   const i=im&&Math.floor((U/a.span+.5)*im.width),j=im&&Math.floor((.5-V/(.65*a.span))*im.height)
   const z=im?.pixels[j*im.width+i]
   msg=a.port.id+'　u '+fix(U)+'　v '+fix(V)+' µm　'+(sc?'损失 '+fix(z*100,2)+'%':'相对峰值 '+(im?.peak?fix(z/im.peak*100,2)+'%':'—'))
  }
  text($('miRead'),msg)
  $('miRead').title=$('miQuality').textContent
 }
 function paint(a){
  if(!visible().includes(a.port.id)||!a.frame.clientWidth)return
  const {base,canvas,frame,im,span,measure}=a
  const aspect=a.layer?.m?a.layer.m.height/a.layer.m.width:.65
  const width=Math.min(frame.clientWidth,frame.clientHeight/aspect),height=width*aspect
  canvas.style.width=width+'px';canvas.style.height=height+'px'
  const ratio=Math.max(1.4,devicePixelRatio)
  const W=Math.round(width*ratio),H=Math.round(height*ratio)
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const ctx=canvas.getContext('2d')
  ctx.setTransform(W/width,0,0,H/height,0,0)
  const dx=(.5+a.x-.5/mag)*base.width,dy=(.5+a.y-.5/mag)*base.height
  if(base.width)ctx.drawImage(base,dx,dy,base.width/mag,base.height/mag,0,0,width,height)
  else{ctx.fillStyle=sc?'#eaf1f7':'#081a2f';ctx.fillRect(0,0,width,height)}
  const map=(u,v)=>[width*(.5+mag*(u/span-a.x)),height*(.5+mag*(-v/(.65*span)-a.y))]
  const line=(p,q,color,thick=1)=>{ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.stroke()}
  const ink=a.layer?(fusion.mode==='diff'||sc&&fusion.mode==='source'?'#183958':'#fff'):sc?'#183958':'#e8f1ff'
  if(im?.total){
   const [cx,cy]=map(im.cu,im.cv)
   ctx.setLineDash([3,5])
   line([cx,0],[cx,height],ink+'65');line([0,cy],[width,cy],ink+'65');ctx.setLineDash([])
   if(measure?.axes)measure.axes.forEach(([p,q],i)=>line(map(...p),map(...q),i?'#d8791b':'#00a996',1.6))
   else{line([cx-5,cy],[cx+5,cy],ink);line([cx,cy-5],[cx,cy+5],ink)}
  }
  if(a.layer&&(!a.layer.m?.spanUm||!a.layer.valid||fusion.mode!=='source'&&!a.layer.stats))return
  const len=[1,2,5,10,20,25,50,100,200,500].filter(k=>k<=span/mag*.235).at(-1)??1
  const small=height<105||width<153
  ctx.font='600 '+(small?10:12)+'px Arial';ctx.fillStyle=ink
  ctx.strokeStyle=ink==='#183958'?'#f6f9fd':'#081a2f';ctx.lineWidth=3
  const left=small?5:13,baseline=height-(small?6:12)
  ctx.strokeText(len+' µm',left,baseline-5);ctx.fillText(len+' µm',left,baseline-5)
  line([left+1,baseline],[left+1+len*width*mag/span,baseline],ink,2)
  if(width>105){ctx.fillText('+u →',width-(small?31:48),baseline);ctx.fillText('↑ +v',width-(small?31:48),baseline-(small?13:18))}
 }
 function draw(){
  const v=read(),pair=v.pair||movie.pair,s=v.state||movie.state
  if(sc)for(const el of root.querySelectorAll('[data-switch]'))el.checked=$(el.dataset.switch).checked
  else if($('miPcBand').value!==v.band)$('miPcBand').value=v.band
  for(const a of views){
   const {i,base}=a
   a.span=sc?pair.span:600
   a.im=sc?pair.views[i].image:v.images[i]
   a.measure=sc?pair.views[i].measure:null
   const im=a.im
   const raw=sc?document.querySelector('#timeImages [data-port='+a.port.id+'] canvas')._source:document.querySelector('#pcams [data-port='+a.port.id+'] canvas')._radiance
   if(base.width!==(raw?.width||0))base.width=raw?.width||0
   if(base.height!==(raw?.height||0))base.height=raw?.height||0
   if(raw){
    const c=base.getContext('2d')
    if(sc)c.drawImage(raw,0,0);else c.putImageData(raw,0,0)
   }
   a.canvas.dataset.time=v.ns
   a.layer=imageLayer(a.port.id,v.ns)
   a.canvas.dataset.display=a.layer?fusion.mode:'local'
   if(a.layer){a.im=a.measure=null;a.span=a.layer.m?.spanUm||1}
   for(const el of root.querySelectorAll('[data-switch],select[id$=miPcBand]'))el.disabled=!!a.layer
   const why=a.layer?(!a.layer.valid||fusion.mode!=='source'?a.layer.issue:''):!im?.total?(sc?'当前视场无靶影':(s.dt<0?'MP 前 · 无主光发射':s.dt===0?'MP 到达 · 尚未发光':'当前视场无信号')):im.clipped?'视场截断':sc&&!pair.hot&&!a.measure.valid?a.measure.reason:''
   text(a.note,why);a.note.hidden=!why
   a.note.classList.toggle('noLight',!im?.total)
   a.values=a.layer?[['Δt / ns',a.layer.dt??'—'],['偏差 / DN',fix(a.layer.stats?.bias,2)],['RMSE / DN',fix(a.layer.stats?.rmse,2)]]:readings(sc,im,a.measure,pair,s)
   const fields=a.values.map(([name,value])=>'<div>'+name+'<strong>'+value+'</strong></div>').join('')
   if(a.fields!==fields){a.stats.innerHTML=fields;a.fields=fields}
   paint(a)
  }
  $('miImageCSV').disabled=!fusion.canExport(kind[0])
  if(hover)inspect(hover.a,hover.x,hover.y);else status()
 }
 function scale(n){
  mag=n;clear()
  for(const a of views){a.x=a.y=0;a.canvas.style.cursor=n===1?'crosshair':'grab'}
  for(const b of root.querySelectorAll('[data-zoom]'))b.setAttribute('aria-pressed',+b.dataset.zoom===n)
  draw();onView()
 }
 for(const el of root.querySelectorAll('[data-img]'))el.onclick=()=>{
  choice=el.dataset.img;clear()
  root.querySelector('.miPair').classList.toggle('single',choice!=='pair')
  for(const b of root.querySelectorAll('[data-img]'))b.setAttribute('aria-pressed',b===el)
  for(const a of views)a.card.hidden=!visible().includes(a.port.id)
  draw();onView()
 }
 for(const el of root.querySelectorAll('[data-zoom]'))el.onclick=()=>scale(+el.dataset.zoom)
 $('miOrigin').onclick=()=>scale(1)
 for(const el of root.querySelectorAll('[data-switch]'))el.onchange=()=>{
  const origin=$(el.dataset.switch)
  origin.checked=el.checked;origin.dispatchEvent(new Event('change'));scale(1)
 }
 if(!sc){
  $('miPcBand').value=$('pcBand').value
  $('miPcBand').onchange=()=>{$('pcBand').value=$('miPcBand').value;$('pcBand').dispatchEvent(new Event('change'));draw()}
 }
 $('miImageCSV').title='导出双路读数 CSV'
 $('miImageCSV').onclick=()=>{
  if(views.some(a=>a.layer))return fusion.export(kind[0])
  const csv=['t_PP_ns,t_MP_ns,channel,band,span_um,metric,value']
  for(const a of views)for(const [label,value] of a.values)csv.push([read().ns,(read().state||movie.state).dt,a.port.id,sc?((read().pair||movie.pair).hot?'deflection':'shadow'):read().band,a.span,label,value].join(','))
  save('\uFEFF'+csv.join('\r\n'),kind+'-'+fix(read().ns,3)+'ns.csv','text/csv;charset=utf-8')
 }
 const resize=new ResizeObserver(()=>{if(root.isConnected){clear();draw()}})
 resize.observe(root)
 function restore(v){
  if(!v)return
  if(ids.includes(v.choice)||v.choice==='pair')root.querySelector('[data-img='+v.choice+']').click()
  if([1,2,4].includes(v.mag))scale(v.mag)
  if(v.origins){
   views.forEach((a,i)=>{a.x=v.origins[i].x;a.y=v.origins[i].y})
   draw()
  }
 }
 return {draw,restore,view:temporary=>({choice,mag,...(temporary?{origins:views.map(({x,y})=>({x,y}))}:{})}),dispose:()=>resize.disconnect()}
}
