import {cal} from '../src/calibration.mjs'
import {gates} from './gates.mjs'
import {marksFor} from '../connect/shot.mjs'
import {fusion} from './fusion.mjs'
import {clock,shotAt} from '../src/timeline.mjs'
import {pairedGate} from '../src/sequence-scam.mjs'
import {sources} from '../src/sources.mjs'
const $=s=>document.querySelector(s)
const num=(x,d=1)=>x==null?'—':(Math.abs(x)<.5*10**-d?0:x).toFixed(d)
const deg=x=>x==null?'未定':num(x)+'°'
const ns=x=>num(x,2).replace(/\.?0+$/,'')+' ns'
const rows=a=>a.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')
const cards=()=>['S1','S2'].map(id=>'<div class="gate" data-port="'+id+'"><canvas width="480" height="312" role="img"></canvas><div class="tRead"></div></div>').join('')+'<div class="tRead tModel"></div>'
const hue={start:'#6582a2',pp:'#007b75',rp:'#7454a3',mp:'#b95010',peak:'#b95010',euv:'#155fbc',end:'#526983'}
function paint(canvas,v,hot){
 const {width:w,height:h,pixels,pitch}=v.image,m=v.measure
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h)
 for(let i=0;i<pixels.length;i++){
   const g=pixels[i],j=i*4
   img.data[j]=234-218*g;img.data[j+1]=241-(hot?181:216)*g;img.data[j+2]=247-(hot?143:214)*g;img.data[j+3]=255
 }
 const small=canvas._source??=document.createElement('canvas')
 small.width=w;small.height=h
 small.getContext('2d').putImageData(img,0,0)
 ctx.drawImage(small,0,0,2*w,2*h)
 const line=(x,y,a,b,c,width)=>{
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()
 }
 if(m.axes)for(const [i,[[x,y],[u,t]]] of m.axes.entries()){
  line(w+2*x/pitch,h-2*y/pitch,w+2*u/pitch,h-2*t/pitch,i?'#e18e32':'#089e98',3)
 }
 const len=[10,20,25,50,100,200].filter(k=>k<=w*pitch*.23).at(-1)??10
 ctx.font='600 24px Arial';ctx.lineWidth=5;ctx.strokeStyle='#f7fbff'
 ctx.strokeText(len+' µm',15,2*h-28);ctx.fillStyle='#26405d';ctx.fillText(len+' µm',15,2*h-28)
 line(17,2*h-15,17+2*len/pitch,2*h-15,'#203c5a',4)
}
function readGate(root,pair,s){
 const {hot,views}=pair
 for(const v of views){
   const {port,measure:m,image:im}=v
   const card=root.querySelector('[data-port='+port.id+']'),canvas=card.querySelector('canvas')
   paint(canvas,v,hot)
   const title=port.id+(port.id==='S1'?'　侧视':'　前视')+' · '+port.theta+'°'
   const axes=hot?[['峰值损失',num(100*im.peak)+'%'],['成像',pair.after<cal['scam.gate']?'混合门':'偏折估计'],['视场',im.clipped?'边界截断':'完整']]:
    [['宽 × 高',m.valid?num(m.width)+' × '+num(m.height):m.reason],['长 × 短',m.valid?num(m.major)+' × '+num(m.minor):'—'],['长轴 α',deg(m.angle)],['视线 β',s.shape.flat>=.99&&m.angle!=null?'≈ '+deg(m.obliquity):'未定']]
   card.querySelector('.tRead').innerHTML='<strong>'+title+'</strong>'+rows(axes)
   canvas.setAttribute('aria-label',title+'，'+ns(s.ns)+'，'+axes[0].join(' '))
   canvas.dataset.time=s.ns
 }
 const data=hot?[['标长 L',num(s.frame.length)+' µm'],['横向 σ',num(s.frame.spot)+' µm'],['电子温度',num(s.frame.Te)+' eV'],['电子密度',s.frame.ne.toExponential(2)+' m⁻³']]:
  [['直径',num(s.diameter)+' µm'],['法向 ∠Z',deg(s.angle)],['双视估角',s.shape.flat<.99?'未成片':pair.pair.tilt==null?pair.pair.reason:'≈ '+deg(pair.pair.tilt)],['稀化占比',num(100*s.massCloud)+'%']]
 root.querySelector('.tModel').innerHTML='<strong>'+(hot?'等离子体 · 分时':'三维锡靶')+'</strong>'+rows(data)
}
export function timeline({icon,show,sample,visible,followMP,selectGate}){
 let shot=null,kind='',events=[],loop=false
 let home=false,p,r,c,s,pair,raf=0,last=0,active=false,linear=false,pin='start'
 const rail=$('#timeRail'),field=$('#timeNumber'),play=$('#timePlay')
 const deck=$('#timeDeck'),stamp=$('#shotStamp'),images=$('#timeImages')
 images.innerHTML=cards()
 const updatePlay=()=>{
  play.innerHTML=icon(active?'pause':'play',15)+(active?'暂停':s&&s.ns>=c.end?'重播':'播放')
  play.setAttribute('aria-pressed',active)
  deck.dispatchEvent(new Event('transport'))
 }
 function stop(){
  active=false;cancelAnimationFrame(raf);raf=0;last=0;updatePlay()
 }
 function markers(){
   const list=events=marksFor(c,shot)
   const source=shot?kind+' · 第 '+shot.id+' 发':kind||'固定工况'
   $('#shotID').textContent=source
   $('#shotID').title=shot?'PP 时刻 '+shot.ppTimeNs+' ns · 源时钟，带 ◆ 的节点来自源端。其余为模型估计':source+' · 事件由本地模型计算'
   $('#shotID').dataset.shot=shot?.id||''
   const bars=$('#timeBars')
   bars.innerHTML=list.slice(0,-1).map(([k,t],i)=>{
    const width=100*(c.percent(list[i+1][1],linear)-c.percent(t,linear))
    return '<i style="width:'+width+'%;background:'+hue[k]+'"></i>'
   }).join('')
   const ticks=$('#eventPins')
   ticks.innerHTML=list.slice(1,-1).map(([k,t])=>
    '<i style="left:'+100*c.percent(t,linear)+'%;--col:'+hue[k]+'"></i>').join('')
   const slot=$('#timeTicks')
   slot.innerHTML=list.map(([k,t,name,known])=>'<button data-mark="'+k+'" style="--col:'+hue[k]+'" title="跳到 '+name+' · '+ns(t)+(known?' · '+kind:' · 模型估计')+'"><b>'+(known?'◆ ':'')+name+'</b> <span>'+ns(t)+'</span></button>').join('')
   slot.querySelectorAll('button').forEach(b=>b.onclick=()=>jump(b.dataset.mark))
   field.min=c.start;field.max=c.end
 }
 function draw(nsValue,mark=''){
   s=shotAt(p,r,nsValue);pin=mark
   pair=pairedGate(p,r,s,$('#timeROI').checked,$('#timeWide').checked)

   const u=c.percent(s.ns,linear)
   if(!home)for(const b of document.querySelectorAll('[data-fu-pulse]'))b.setAttribute('aria-pressed',b.dataset.fuPulse===s.id)
   $('#timeBasis').title='1× 回放约 14 秒。当前每秒 '+num((c.time(Math.min(1,u+.001),linear)-c.time(Math.max(0,u-.001),linear))/(Math.min(1,u+.001)-Math.max(0,u-.001))/14*Number($('#timeSpeed').value))+' ns'
   rail.value=Math.round(u*100000);rail.setAttribute('aria-valuetext',s.stage+'，'+ns(s.ns))
   field.value=+s.ns.toFixed(3)
   deck.dataset.ns=s.ns
   deck.style.setProperty('--progress',u*100+'%')
   const current=events.filter(o=>o[1]<=s.ns+1e-6).at(-1)
   for(const el of $('#timeTicks').children)el.setAttribute('aria-pressed',el.dataset.mark===(pin||current[0]))
   const hot=pair.hot
   stamp.querySelector('strong').textContent=s.stage
   stamp.querySelector('span').textContent='t = '+ns(s.ns)
   stamp.querySelector('small').textContent=hot?'MP +'+ns(s.dt):s.ns<0?'PP 前 '+ns(-s.ns):'距 MP '+ns(-s.dt)
   if(!home)$('#fuLegend').innerHTML='<span>'+(hot?'惯性参考':'靶心')+' · µm</span>'+s.xyz.map((q,i)=>'<span>'+'XYZ'[i]+' <b>'+num(q)+'</b></span>').join('')+
     '<span class="shapeRead">'+(hot?'L '+num(s.frame.length)+' µm':'Ø '+num(s.diameter)+' µm　'+(s.angle==null?'近球形':deg(s.angle)))+'</span>'
   $('#gateInfo').textContent=(hot?(pair.after<cal['scam.gate']?'跨 MP 曝光':'偏折估计')+' · 残锡未知':'背光阴影 · 尺寸 µm')+'　/　'+cal['scam.gate']+' ns · 视场 '+pair.span+' µm'
   gates.update(c,s)
   const gate=gates.S
   const state=gate&&!gate.localError&&gate.t!==s.ns?shotAt(p,r,gate.t):s
   const shadow=state===s?pair:pairedGate(p,r,state,$('#timeROI').checked,$('#timeWide').checked)
   if(gate)gate.pair=shadow
   readGate(images,shadow,state)
   const a=fusion.at(s.ns)&&fusion.data.f.scene
   $('#space').dataset.observed=a?a.center.join(','):''
   if(a){
    if(!home)$('#fuLegend').innerHTML='<span>源端 · µm</span>'+a.center.map((q,i)=>'<span>'+'XYZ'[i]+' <b>'+num(q)+'</b></span>').join('')+'<span class="shapeRead">'+(a.kind==='tin'?'Ø '+num(2*a.radius):'L '+num(a.depth))+' µm</span>'
    if(fusion.mode==='source')stamp.querySelector('strong').textContent=a.kind==='tin'?'锡靶包络':'等离子体包络'
   }
   if(!home&&visible()&&$('main').classList.contains('timeView')){
    const title=$('#view span'),phase=stamp.querySelector('strong').textContent
    if(title.textContent!==phase)title.textContent=phase
    $('.hint').textContent=stamp.querySelector('small').textContent
    $('#view').title='FocusUp · 视图定位 · '+s.id.toUpperCase()+(hot?' 主光分时':' 光路参考')
   }
   sample(s)
   if(!active)updatePlay()
 }
 function go(t,mark=''){stop();if(!selectGate?.(t))draw(t,mark)}
 function jump(id){
   const a=events.find(m=>m[0]===id)
   if(a)go(a[1],id)
 }
 function tick(now){
   if(document.hidden||!active){stop();return}
   if(!last)last=now
   const elapsed=now-last
   if(elapsed>=31){
     last=now
     const u=Math.min(1,c.percent(s.ns,linear)+Math.min(100,elapsed)*Number($('#timeSpeed').value)/14000)
     draw(c.time(u,linear))
     if(u===1){if(!loop){stop();return}draw(c.start,'start');last=now}
   }
   raf=requestAnimationFrame(tick)
 }
 function toggle(){
  if(active){stop();return}
  if(s.ns>=c.end-1e-6)draw(c.start,'start')
  active=true;updatePlay();raf=requestAnimationFrame(tick)
 }
 rail.addEventListener('pointerdown',stop)
 rail.oninput=()=>go(c.time(rail.valueAsNumber/100000,linear))
 rail.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();go(s.ns+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))
  }
 }
 field.onfocus=stop
 field.onchange=()=>{if(Number.isFinite(field.valueAsNumber))go(field.valueAsNumber);field.value=+s.ns.toFixed(3)}
 field.onkeydown=e=>{if(e.key==='Enter')field.blur();if(e.key==='Escape'){field.value=+s.ns.toFixed(3);field.blur()}}
 play.onclick=toggle
 $('#timeBack').onclick=()=>go(s.ns-1)
 $('#timeNext').onclick=()=>go(s.ns+1)
 $('#timeWide').onchange=$('#timeROI').onchange=()=>draw(s.ns,pin)
 $('#timeBasis').onchange=e=>{linear=e.target.value==='linear';markers();draw(s.ns,pin)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 document.addEventListener('keydown',e=>{
  if(!visible()||$('dialog').open||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='Space'&&!e.repeat&&['space','timeRail',''].includes(e.target.id)&&!e.target.matches('button,select,input[type=number],input[type=checkbox]')){
   e.preventDefault();toggle()
  }
 })
 $('#timeHelp').onclick=()=>{
   stop()
   const refs=[6,24,25,33,43,46,58,62,63,64,65,66,67,57,60,68,69,70,71,72].map(i=>{
    const a=sources[i-1]
    return a?'<p><a href="'+a[2]+'" target="_blank" rel="noopener">S'+i+'　'+a[1]+'</a><br>'+a[3]+'</p>':''
   }).join('')
   show('单发时间轴 · 读图与物理依据','<h3>一只时钟，两种刻度</h3><p>以 PP 冲量为零，向前看 200 ns。分段慢放放大 RP 和 MP 附近的时间，等时慢放的每格对应相同纳秒数。1× 约 14 秒播完一发。用空格播放、左右键步进 1 ns，按住 Shift 步进 10 ns。下方事件可直接跳转。改变调参光束与调整回放位置可以独立进行。</p><p>PP → MP 指 PP 至 MP 积分起点的间隔。本工况的主光峰在 MP 后 '+ns(-c.data.begin)+'。与“等离子体演化”对照时，减去主峰时刻 '+ns(c.peak)+'。整发功率不随回放进度改变。PP 和 RP 采用冲量近似，持续可见的光路表示瞄准参考，虚线表示无靶延拓。</p><h3>从锡滴到等离子体</h3><p>锡滴按 70 m/s 下落，预光偏心决定反冲和展开方向。采用长脉冲成片近似，近球形没有可辨认的靶面法向。初始冲量后未引入额外力矩。稀化云从 RP 后开始增长，紫色表示空间范围。主光加热后原靶心只作惯性参考，冷靶轮廓在首个 6 ns 门宽淡出。蓝绿色为羽流，暖色为带内发射。L 是密度标长，不是等离子体边界。</p><h3>SCAM 阴影与探针偏折</h3><p>两个机位使用结束于游标的同一个 6 ns 曝光门。跟靶取景采用跟随靶心的固定小视场，宽视场可查看膨胀后的完整羽流。冷锡取不透明投影，未包含碎滴和稀化气体消光。MP 后显示 560 nm 探针在模拟电子柱上的小角偏折损失，假设高斯角接受宽度 1.5 mrad。跨界曝光按各时段长度混合。此时未知残锡遮挡、自发光和标定参数，不能读取真实靶径和倾角。该图不表示 EUV 强度。</p><h3>PCAM、EPD 与瞬时带内功率</h3><p>双 PCAM 取 S57 的正交关系。观察方向与安装距离为示意。宽带图按总辐射的相对强弱显示，切换到 EUV 时改用带内发射分布，属于理想选带投影。两幅图使用相同亮度标尺，重算工况或切换波段时更新标尺。MP 到达前没有模拟 PP 和 RP 的自发光，空白仅表示没有 MP 信号。</p><p>波形的横轴从 MP 起算，灰色为本次仿真的后续轨迹。按左右键步进一个分箱，拖动波形可精调。源端功率取 13.5 nm、2% 带宽、入射侧 2π，单位 kW。EPD 取同一时间的方向辐射强度，单位 kW/sr。所有 EPD 共用纵标，EUV 单独缩放。单发内角权重固定，未模拟传播延迟、二极管电响应及动态各向异性。快速模型按整发功率归一。右侧 IF 为重复曝光平均值。</p><p>当前组合了 S46 阴影机位、S57 相机和所选 EPD 方案。S57 为四路，S60 为三对，S46 为四个实验极角。探头视线沿模型方向布置，微观镜头将器件移到画面边缘。各来源并不描述同一台光刻机。</p><h3>相机视角与物方观察面</h3><p>点击 S1、S2、P1、P2 或下方对应图像切换机位，再点同一编号或按 Esc 返回。边框表示与视线垂直的物方参考平面，框内范围与下方图像一致。+u 向右，+v 向上，图像像素行号向下。拖动可以从侧面查看观察面，点“对正”恢复相机方向。叠图沿整条视线投影，不是等离子体切片。</p><p>S46 图 1(b) 和第 2 节给出双路靶影角度与背光条件。S72 给出两台同步 DFC 从不同角度观测同一燃料靶的例子。S57 图 2、3 和 3A 及正文描述了可互成 90° 的两路 CCD。模型取 −Z 为极角起点，按物方正像显示。绝对方位、画幅、采样和光学传递为仿真假设，未经实机标定。</p><h3>论文与专利</h3>'+refs,true)
 }
 function set(a,b,meter=false){
   if(!s&&meter)pin='euv'
   home=meter
   if(r===b){if(!home)draw(s.ns,pin);return}
   p=a;r=b;c=clock(a,b);markers()
   const mark=events.find(o=>o[0]===pin)||(pin==='euv'?c.marks.find(o=>o[0]==='peak'):null)
   // A free EPD cursor is measured relative to MP. Keeping the PP
   // timestamp here silently jumps to a different plasma phase on delay edits.
   const cursor=s&&followMP?.()?c.mp+s.dt:s?.ns
   draw(mark?mark[1]:cursor??c.start,mark?pin:'')
 }
 function source(value,description=''){
  shot=value||null;kind=description
  if(c)markers()
 }
 $('#shotLoop').onclick=()=>{loop=!loop;$('#shotLoop').setAttribute('aria-pressed',loop)}
 return {set,stop,jump,go,toggle,source,get events(){return events},get c(){return c},get running(){return active},get linear(){return linear},repaint:()=>{if(s)draw(s.ns,pin)},get pair(){return pair},get state(){return s}}
}
