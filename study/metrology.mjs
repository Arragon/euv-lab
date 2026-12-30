import {cal} from '../src/calibration.mjs'
import {shotAt} from '../src/timeline.mjs'
import {timedImage,span as frameSpan} from '../src/live-diagnostics.mjs'
import {dualHTML,renderDual} from './dual-scam.mjs'
import {axisSign,initialHeight} from '../src/controls.mjs'
import {setups,shadow,emissionImage,directions} from '../src/metrology.mjs'
import {trace} from '../src/plasma.mjs'
import {specs} from '../src/model.mjs'
import {sources} from '../src/sources.mjs'
import {instrumentMap} from './port-map.mjs'
import {cameraImage,responseGraph} from './sensor-image.mjs'
const num=(n,d=1)=>n==null?'—':n.toFixed(d).replace(/^-0\.0+$/,'0.0')
const links=ids=>ids.map(i=>'<a href="'+sources[i-1][2]+'" target="_blank" rel="noreferrer" title="'+sources[i-1][1]+'">S'+i+' ↗</a>').join('　')
const layouts={
 schupp:['Schupp · 2 影像 / 4 探头','两路阴影 + 四路带内探头','S46 图 1(b) · 1 和 2 µm 实验。相机 θ 90° / 150°，探头 θ 30° / 42° / 64° / 115°。另有光谱仪未绘出。'],
 cymer:['Fomenkov · 2 影像 / 4 探头','两路发光 + 四路带内探头','S57 图 2–3A。两相机相互垂直，四探头位于集光镜外。取相机 θ = 135°、探头 θ = 80°，浅蓝锥表示 4.2 sr 集光范围。'],
 asml:['ASML · 6 探头','三对带内探头','S60 图 1–3。六个保护管瞄准辐照区，同一横截面内上下一对、侧向两对，方位相差 180°。本例取 θ = 90°，与滴流错开 15°，三对方位均分。']
}
const controls={ppX:'PP · Y',ppY:'PP · X',rpX:'RP · Y',rpY:'RP · X',x:'MP · Y',y:'MP · X'}
const opts=list=>list.map(([a,b])=>'<option value="'+a+'">'+b+'</option>').join('')
const button=(k,str)=>'<button type="button" data-channel="'+k+'"><b>'+k+'</b><span>'+str+'</span></button>'
const originText=im=>' 参考中心 ('+[-im.origin[1],im.origin[0],im.origin[2]-70].map(a=>num(a)).join(', ')+') µm'
const readings=values=>values.map(([k,s])=>'<div>'+k+'<strong>'+s+'</strong></div>').join('')
const html=`<div id="meters">
 <div class="mtLine" id="mtTop">
  <div id="mtKinds">${button('SCAM','锡靶阴影')}${button('PCAM','等离子体')}${button('EPD','带内能量')}</div>
  <label>参考布置 <select id="mtLayout">${opts(['schupp','cymer','asml'].map(k=>[k,layouts[k][0]]))}</select></label>
 </div>
 <div id="mtGrid">
  <div id="mtPhysical">
   <div class="mtLine"><b id="mtLayoutName"></b><button id="mtPair" aria-pressed="false" class="link accent">双 SCAM 对照</button><button id="mtReset" class="link accent">视角复位</button></div>
   <div id="mtDual" hidden>${dualHTML()}</div>
   <canvas id="mtMap" tabindex="0" aria-label="三维量测视线，拖动或按方向键转动，点编号选择通道"></canvas>
   <div class="mtLine"><span>拖动旋转 · 点编号查看</span><span id="mtAngles"></span></div>
   <div id="mtMount"></div>
  </div>
  <div id="mtProbe">
   <div class="mtLine"><div id="mtPorts"></div>
   <div id="mtField"><select aria-label="相机水平视场" id="mtSpan">${opts([160,240,320,480,720,1200].map(k=>[k,k+' µm']))}</select></div>
   <span id="mtBand">13.5 nm · 2%</span></div>
   <canvas id="mtResult" aria-label="模拟量测图"></canvas>
   <div class="mtLine" id="mtReadControls">
    <div id="mtTiming"><button data-time="pp">PP 前</button><button data-time="rp">RP 前</button><button data-time="mp">MP 前</button></div>
    <div id="mtSpectral">
     <select aria-label="发光观测波段" id="mtMode"><option value="broad">宽带发光</option><option value="euv">带内投影</option></select>
     <select aria-label="主光时间门" id="mtGate"><option value="full">整发积分</option><option value="0">MP 峰值</option><option value="peak">发光峰值</option><option value="18">+18 ns</option></select>
    </div>
    <span id="mtTime"></span>
   </div>
   <div id="mtValues" aria-live="polite"></div>
  </div>
 </div>
 <div id="mtNote"></div>
 <div class="mtLine" id="mtAdjust"><select aria-label="同步修改工况指向" id="mtAxis">${opts(Object.entries(controls))}</select><input id="mtLever" type="range" aria-label="指向微调"><output id="mtValue"></output><button class="link accent" id="mtUndo">撤销调参</button><strong id="mtPower"></strong><button class="sub" id="mtSave">导出 CSV</button></div>
 <div id="mtSource">指向调节同步到主工况。设备缩写为功能名，量产机布局未确认。<details><summary>坐标、计算方法与来源</summary><div id="mtDetails"></div></details></div>
</div>`
export function instruments({show,save,read,edit,beam,initial}){
 show('腔内量测　·　模拟信号',html,true)
 const $=k=>document.getElementById('mt'+k),before={...read().p}
 let {p,r}=read(),layout=initial?.layout||'schupp',port=setups[layout].find(a=>a.id===initial?.id)||setups.schupp[1],phase=beam,span={SCAM:240,PCAM:720}
 const linked=typeof initial?.ns==='function'
 if(linked){
   $('Gate').add(new Option('主屏游标','cursor'),0);$('Gate').value='cursor'
   $('Mode').value=initial.band;span.PCAM=frameSpan
   $('Span').add(new Option(frameSpan+' µm',frameSpan),4)
 }
 let im,rows
 const pair=on=>{
   $('Dual').hidden=!on
   $('Pair').setAttribute('aria-pressed',on)
   $('Pair').textContent=on?'返回视线图':'双 SCAM 对照'
   $('Reset').disabled=on
   $('Physical').classList.toggle('paired',on)
 }
 $('Pair').onclick=()=>pair($('Dual').hidden)
 $('Source').querySelector('details').onkeydown=e=>{
  if(e.key==='Escape'&&e.currentTarget.open){
   e.preventDefault();e.stopPropagation()
   e.currentTarget.open=false;$('Source').querySelector('summary').focus()
  }
 }
 const map=instrumentMap($('Map'),item=>{port=item;choose()})
 const all=sel=>document.querySelectorAll('#meters '+sel)
 const press=(sel,k,val)=>all(sel).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]===val))
 function choose(){
  const {kind,id,theta,phi}=port
  $('Layout').value=layout
  $('LayoutName').textContent=layouts[layout][1]
  $('Mount').innerHTML=layouts[layout][2]+' <strong>方位与距离示意。</strong>'
  $('Angles').textContent=id+'　θ '+theta+'°　φ '+((phi+90)%360)+'°'
  $('Ports').innerHTML=setups[layout].filter(a=>a.kind===kind).map(a=>'<button data-id="'+a.id+'">'+a.id+'</button>').join('')
  all('[data-id]').forEach(el=>el.onclick=()=>{port=setups[layout].find(a=>a.id===el.dataset.id);choose();$('Ports').querySelector('[aria-pressed=true]').focus({preventScroll:true})})
  press('[data-channel]','channel',kind);press('[data-id]','id',id)
  $('Field').hidden=kind==='EPD';$('Band').hidden=kind!=='EPD'
  if(kind!=='EPD')$('Span').value=span[kind]
  $('Timing').hidden=kind!=='SCAM';$('Spectral').hidden=kind!=='PCAM'
  update()
 }
 const update=()=>{
  ;({p,r}=read())
  const {kind,id}=port,axis=$('Axis').value
  $('Lever').value=axisSign(axis)*p[axis]
  $('Value').value=+(p[axis]*axisSign(axis)).toFixed(3)+' '+specs[axis][1]
  $('Power').textContent='IF　'+num(r.ifW,2)+' W'
  const sim='工况采用'+(p.resolved?'分时模型':'快速模型')
  const gateShot=linked?shotAt(p,r,initial.ns()):null
  let note,details,refs
  im=rows=null
  if(kind==='EPD'){
   rows=directions(p,r,layout)
   const active=rows.find(a=>a.id===id),idx=rows.indexOf(active)
   const base=rows[(idx+rows.length/2)%rows.length],sum=active.energy+base.energy
   const delta=sum?100*(active.energy-base.energy)/sum:null
   $('Time').textContent='单发角分布　'+rows.map(a=>a.id+' '+num(a.energy,3)).join('　')+' mJ/sr'
   $('Values').innerHTML=readings([[id+' · mJ/sr',num(active.energy,3)],['峰值 MW/sr',active.energy&&!active.hasTrace?'—':num(active.peak,3)],layout==='schupp'?['θ · 极角',active.theta+'°']:[id+' / '+base.id+' 差比',delta==null?'—':num(delta,2)+'%'],['回向 2π · mJ',num(r.plasma*1000/r.hz,2)]])
   if(linked){
    const k=gateShot.dt>0?trace(p,r).frames.indexOf(gateShot.frame):-1
    const kw=(active.samples[k]?.[1]||0)*1000
    $('Time').textContent='主屏 t = '+num(gateShot.ns,2)+' ns　'+id+'　'+num(kw,3)+' kW/sr'
   }
   responseGraph($('Result'),rows,id,gateShot)
   note='各探头直视辐照区。曲线可重合，实线为所选通道。'+(p.resolved?'分时模型对 4π 归一后按方向采样。':'快速模型提供回向 2π 总能量，时形与角分布借用分时模型。')
   details='理想窄视场的入射量。S46 使用多层镜和 Si/Zr 滤光。沿固定方向的功率对时间积分得到 mJ/sr，和 IF 功率参考面不同。未折算管壁掠反、透过率、探头立体角或电子增益。差比为方位相对两路之差除以两路之和，信号均为零时无定义。'
   refs=[46,57,60,68,69]
  }else{
   const isS=kind==='SCAM',mode=$('Mode').value,gate=$('Gate').value
   if(isS){
    if(!r.rpValid&&phase==='rp')phase='mp'
    $('Timing').querySelector('[data-time=rp]').disabled=!r.rpValid
    press('[data-time]','time',phase)
    const t=phase==='pp'?0:phase==='rp'?r.rpTime:p.delay
    im=shadow(p,r,port,t,span[kind])
    $('Time').textContent='t = '+num(t,3)+' µs'
    note=Math.round(cal['scam.wave']*1000)+' nm 背光，曝光窗口为所选时刻前 '+cal['scam.gate']+' ns。十字为靶影质心，虚线为标称轨迹中心。宽度按遮光量的 4σ 计算。'
    details='以 PP 为零时刻，曝光前 '+cal['scam.gate']+' ns 内取三个时间点。球滴过渡到倾斜薄片及环状边缘，取冷锡不透明投影。RP 改变残片的平均厚度，忽略云的可见光消光和离散碎滴。物方点扩散 σ = 1.5 µm 为假设。标称中心按 (70t − '+num(initialHeight(p))+', 0, 35t − 70) µm 移动。'
    refs=[46,42,24,25]
   }else{
    im=gate==='cursor'?timedImage(p,r,gateShot,port,mode,span[kind]):emissionImage(p,r,port,mode,gate,span[kind])
    $('Time').textContent=gate==='cursor'?'t = '+num(gateShot.ns,2)+' ns':gate==='full'?'整发':(!im.total&&gate==='peak'?'无峰值':num(im.times[0],2)+' ns')
    note=(mode==='euv'?'13.5 nm 带内投影以针孔成像为参照。':'宽带辐射作为自发光代理。')+'十字为发光质心，宽度按强度的 4σ 计算。强度按本帧峰值归一。'
    details='按物方正像显示，以 MP 峰值为时间零点。宽带或带内体场沿视线投影，整发取 10 个等发射能量分位，瞬时门宽取一个分时步长 '+num(trace(p,r).dt,3)+' ns。物方点扩散 σ = 4 µm。忽略沿视线的二次吸收、针孔衍射与芯片光谱响应。门控和带内模式为独立计算，S57 未指定这些能力。'
    if(gate==='cursor')details='主屏游标相对 PP 计时，保留与三维场景相同的惯性平移。详情亮度按此图归一。其余门控以主光峰为零点。'+details
    refs=[57,59,43,58,70,71]
   }
   cameraImage($('Result'),im,isS,id)
   $('Values').innerHTML=readings([['质心 u',im.cu],['质心 v',im.cv],['宽度 u',im.du],['宽度 v',im.dv]].map(([label,n])=>[label,n==null?'—':num(n)+' µm']))
   if(!im.total)note=(!isS&&(!r.drive||!r.radiatedJ)?'主光未产生发光。':'当前视场或时间门内无信号。请扩大视场或更改时刻。')+note
   if(im.clipped)note='<b>视场截断，建议放大视场。</b> '+note
   details+=originText(im)+'。图像矩取自线性像素，发光图用平方根色标。'
  }
  map.set(setups[layout],port,r,kind==='SCAM'&&phase==='pp')
  $('Result').setAttribute('aria-label',kind+' '+id+' 模拟信号')
  $('Note').innerHTML=note
  $('Pair').hidden=kind!=='SCAM'||phase!=='mp'
  if($('Pair').hidden)pair(false)
  else renderDual($('Dual'),p,r)
  $('Details').innerHTML=sim+'，量测未标定。SCAM、PCAM、EPD 在此分别指阴影、等离子体自发光与带内辐射探测。S1 / S2 是侧视与前视。P1 / P2 对应 CCD 60 / 62。六探头布置中 E1 至 E6 对应 PD-1 至 PD-6。原始方案与当前 CO₂ 工况分开，图中安装半径无尺寸含义。θ 为源到探头方向与 −Z 的夹角，φ 从 +X 朝 +Y 计，u 向右、v 向上。'+details+' '+links(refs)
 }
 const configure=()=>{
  const k=$('Axis').value,[,,min,max,step]=specs[k]
  Object.assign($('Lever'),{min,max,step})
 }
 $('Axis').value='ppX'
 for(const el of $('Axis').options)if(el.value.startsWith('rp'))el.disabled=!r.rpValid||!!p.link
 if(p.link&&p.rp)for(const el of $('Axis').options)if(['x','y'].includes(el.value))el.textContent='RP + '+el.textContent
 configure()
 $('Axis').onchange=()=>{configure();update()}
 $('Lever').oninput=e=>{edit($('Axis').value,+e.target.value);update()}
 $('Undo').onclick=()=>{for(const k in controls)if(read().p[k]!==before[k])edit(k,before[k]*axisSign(k));update()}
 $('Reset').onclick=map.reset
 $('Layout').onchange=()=>{layout=$('Layout').value;port=setups[layout].find(a=>a.kind===port.kind)||setups[layout][0];choose()}
 all('[data-channel]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.channel
  if(port.kind===k)return
  if(k!=='EPD')layout=k==='SCAM'?'schupp':'cymer'
  port=setups[layout].find(a=>a.kind===k);choose()
 })
 all('[data-time]').forEach(b=>b.onclick=()=>{phase=b.dataset.time;update()})
 $('Span').onchange=()=>{span[port.kind]=+$('Span').value;update()}
 $('Mode').onchange=$('Gate').onchange=update
 $('Save').onclick=()=>{
  const name=layout+'-'+port.kind+'-'+port.id
  if(rows){
   const csv=['time_ns,'+rows.map(a=>a.id+'_MW_per_sr_theta'+a.theta+'_phi'+((a.phi+90)%360)).join(','),
     ...rows[0].samples.map(([t],i)=>[t,...rows.map(a=>a.samples[i][1])].join(','))]
   save(csv.join('\r\n'),name+'.csv','text/csv');return
  }
  const shadow=port.kind==='SCAM',mode=shadow?phase:$('Mode').value+'-'+$('Gate').value
  const csv=['v_um/u_um,'+Array.from({length:im.width},(_,i)=>num((i+.5-im.width/2)*im.pitch,3)).join(',')]
  for(let j=0;j<im.height;j++){
   const values=im.pixels.slice(j*im.width,(j+1)*im.width)
   csv.push(num((im.height/2-j-.5)*im.pitch,3)+','+Array.from(values,a=>(shadow?Math.max(0,1-a):im.peak?a/im.peak:0).toPrecision(7)).join(','))
  }
  save(csv.join('\r\n'),name+'-'+mode+(mode.endsWith('cursor')?'-'+initial.ns().toFixed(3)+'ns':'')+(shadow?'-transmission':'-relative')+'.csv','text/csv')
 }
 choose()
}
