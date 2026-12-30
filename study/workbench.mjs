import {controlCenter} from './control-center.mjs'
import {cal} from '../src/calibration.mjs'
import {chamberScale} from './chamber-life.mjs'
import {nudgeNumber} from './components.mjs'
import {shotInfo} from './shot-info.mjs'
import {consoleUI} from './console.mjs'
import {dataLink} from './data-link.mjs'
import {captureMain,applyMain} from './main-camera.mjs'
import {windows} from './windows.mjs'
import {inspector} from './inspector.mjs'
import {chainPanel} from './chain.mjs'
import {comparison} from './observation.mjs'
import {layerControls} from './layers.mjs'
import {dock} from './dock.mjs'
import {timeline} from './timeline.mjs'
import {spacing,axisSign,architectures,benchDefaults,sameBeam,opticalId,effectiveRP,chamberOutput,initialHeight} from '../src/controls.mjs'
import {dualHTML,renderDual} from './dual-scam.mjs'
import {instruments} from './metrology.mjs'
import {axisDock} from './axis-dock.mjs'
import {describe,atPosition,opticsKeys,keyZ,focusUnits} from '../src/focus.mjs'
import {focusExample,focusCSV} from '../src/focus-scan.mjs'
import {fieldsFor,condition,focusPanel,focusReport,bindScan} from './focus-readings.mjs'
import {plasmaKeys} from '../src/model.mjs'
import {trace,traceCSV} from '../src/plasma.mjs'
import {instant,emissionNodes,windowNS} from './emission.mjs'
import {readingsNS,reportNS,nstabs,plasmaCase,inRange} from './plasma-readings.mjs'
import {auditPage} from './validation.mjs'
import {phaseTime,cloudAt} from '../src/pulses.mjs'
import {pulseLabel,chain,compareShots} from './pulses.mjs'
import {history,morphology} from '../src/evolution.mjs'
import {readings,panels,summary} from './readings.mjs'
import {names,pages,steps,nodes} from './guide.mjs'
import {aimPad} from './aim.mjs'
import {beams,aimKeys,centerBeam,comparePointing} from '../src/pointing.mjs'
import {Settings,Star,Search,Check,Pin,LayoutDashboard,PanelLeft,PanelRight,PanelBottom,Columns2,Columns3,GripVertical,AppWindow,createElement,Box,Crosshair,Activity,BookOpen,Layers,ChevronDown,ChevronRight,RotateCcw,Download,Tag,ScanLine,Slice,Maximize,Minimize,Play,Pause,Plus,Minus,Scan,SlidersHorizontal,Info,ArrowRight,ChartNoAxesColumn,X,Expand,FileJson,FileSpreadsheet,Upload,Camera,Focus,CircleDot,Waypoints} from 'lucide'
import {VERSION,specs,stages,workbenchDefaults as defaults,reference,validate,simulate} from '../src/model.mjs'
import {sources} from '../src/sources.mjs'
import {snapshot,csv,parseFile} from '../src/records.mjs'
import {cameras} from '../src/diagnostics.mjs'
import {laboratory} from './lab.mjs'
import {gradient,paint} from './plots.mjs'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const embeddedCode=document.currentScript.textContent
const icons={settings:Settings,star:Star,search:Search,check:Check,pin:Pin,workspace:LayoutDashboard,columns:Columns3,pair:Columns2,dockLeft:PanelLeft,dockRight:PanelRight,dockBottom:PanelBottom,grip:GripVertical,popup:AppWindow,target:Crosshair,activity:Activity,book:BookOpen,layers:Layers,down:ChevronDown,right:ChevronRight,reset:RotateCcw,download:Download,cube:Box,tag:Tag,ray:Waypoints,cut:Slice,expand:Maximize,shrink:Minimize,play:Play,pause:Pause,plus:Plus,minus:Minus,fit:Scan,sliders:SlidersHorizontal,info:Info,arrow:ArrowRight,chart:ChartNoAxesColumn,close:X,enlarge:Expand,json:FileJson,csv:FileSpreadsheet,up:Upload,png:Camera,focus:Focus,dot:CircleDot,scan:ScanLine}
const icon=(key,size=17)=>createElement(icons[key],{width:size,height:size,'stroke-width':1.75,'aria-hidden':'true'}).outerHTML
all('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i,['down','right','arrow'].includes(i.dataset.i)?14:18))
const id=i=>'0'+(i+1), label=i=>stages[i][0]
let dataDesk,consolePanel
let p={...defaults},r=simulate(p),idx=2,lab,playing=false,hide=false
let toastTimer
function notify(s){
 const a=$('#toast');a.textContent=s;a.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>a.hidden=true,2800)
}
const hints=[
 ['两路种子经整形、保护和预放大进入共路放大链。时间和波长分工取自公开实施例。','主光种子功率 = 单发能量 × 频率。预光种子也按增益和透过率传播，参考工况 2 µJ 对应约 2 mJ 到靶。','S1、S2、S13–S15'],
 ['四级 CO₂ 功放由射频激励。可单独调节各级增益修正，并查看每级主光平均功率。','小信号总增益均分成四级后逐级乘修正量。前三级线性，整体软饱和集中在末级，主光能量上限 0.85 J，预光 6 mJ。','S2、S13、S14'],
 ['共路折转、扩束和净孔影响两束光。预光直通，主光经独立分支整形和转向后再合束。','共路折镜转角乘 2 后除以扩束倍率，再叠加主光指令。默认等效焦距 500 mm。净孔位于扩束前，仅计能量截断。','S2、S4、S16、S17'],
 ['光幕给出触发参考，预光在锡滴表面产生反冲并使靶片展开。稀化脉冲使部分主体变为稀化云，主光驱动带内发射。余滴由带挡片的捕集器接收。','按半球压力积分估计偏转，按毛细时间模拟展开与回缩，按倾斜投影计算光靶重叠。快速模型用 4.5% 系数乘耦合和强度响应，分时模型积分带内能量。两者均未标定。S6 为 1 µm 实验，压力指数 0.6 作为示例，35 与 50 m/s 的速度和有效半径均未标定。','S1、S5–S7、S18–S27、S31、S33、S38、S39'],
 ['带孔椭球镜将带内光收集至中间焦点。气体衰减、碎屑引起的反射损耗、光谱纯化和光阑截断决定送入扫描机的功率。','按 36 区估算锡膜双程吸收，去锡率独立输入。默认采用 4.2 sr、均匀半球、倒像倍率 12、附加 RMS 模糊 0.48 mm 估算。IF 光阑对偏离标称轴的光斑截断更明显。','S4、S8、S11、S28–S32'],
 ['照明镜组将光送至反射掩模。光双程通过保护膜，经投影镜组四倍缩小至晶圆。掩模台、晶圆台同步扫描。','示例使用四次照明和六次投影反射。亮区剂量 = 10⁵ × 晶圆功率 / (26 × 扫描速度)。工艺因子 k₁ 取 0.32。','S9–S12']
]
const added=[
 ['毛细时间 R₀','capTime','µs',1],['碎滴时间标度','breakupTime','µs',1],['形变 Weber 数','weber','',1],['最大靶径时刻','peakTime','µs',1],['径向速度','radialSpeed','m/s',1],
 ['单滴质量','dropNg','ng',1],['主体含稀化云','sheet','%',100],['液环质量占比','rim','%',100],['液丝质量占比','ligaments','%',100],['碎滴质量占比','fragments','%',100],['等效液环直径','rimDiameter','µm',1],
 ['锡供给量','tinFeed','g/h',1],['可迁移锡占比','mobilized','%',100],['到镜锡质量流率','toMirror','mg/h',1],['平均沉积速率','deposition','nm/h',1],['平均锡膜厚度','filmNm','nm',1],['最低膜厚','minNm','nm',1],['最高膜厚','maxNm','nm',1],['反射率保留比例','retention','%',100],['有效反射率','rcEffective','%',100],
 ['集光镜入射','incident','W',1],['洁净镜 IF 功率','cleanIF','W',1],['IF 污染损失','ifLost','W',1],['洁净镜剂量','cleanDose','mJ/cm²',1],['剂量损失','doseLost','mJ/cm²',1],
 ['孔前像 FWHM','ifWidth','mm',1],['扫描每脉冲位移','scanStep','µm',1],['主光至晶圆效率','waferEfficiency','%',100]]
const focusNames={S:'靶面相对束腰 s',ZR:'瑞利长度',Spot:'靶面半径',SlopeX:'轴线斜率 X',SlopeY:'轴线斜率 Y',
 WalkX:'入瞳引起 ΔX',WalkY:'入瞳引起 ΔY',Curvature:'波前曲率',Fluence:'轴上峰值能量密度'}
const focusMetrics=['pp','rp','mp'].flatMap(id=>Object.entries(focusUnits).map(([k,u])=>[id.toUpperCase()+' '+focusNames[k],id+k,u,1]))
const metrics=[
 ['种子平均功率','seedW','W',1],['放大器输出','ampW','kW',.001],['靶面主光功率','drive','kW',.001],
 ['预放大主光功率','preW','W',1],['功放 1 级','pa1','W',1],['功放 2 级','pa2','W',1],['功放 3 级','pa3','W',1],
 ['预光放大后能量','ppAmp','mJ',1],['预光到靶能量','ppMJ','mJ',1],['孔前走移 Y','pupilX','mm',1],['净孔透过','pupil','%',100],['总传输效率','transmission','%',100],
 ['扩束后半径','beamRadius','mm',1],['共路光束偏角','axis','µrad',1],['共路焦斑偏移','walk','µm',1],['主光腰相对靶面 −s','defocus','mm',1],['瑞利长度','zr','mm',1],
 ['预光投影截获率','ppOverlap','%',100],['预光投影截获','ppCaptured','mJ',1],['滴面受光质心 X','ppCx','µm',1],['滴面受光质心 Y','ppCy','µm',1],
 ['反冲推移 X','pushX','µm',1],['反冲推移 Y','pushY','µm',1],['主光相对落点 X','mpDx','µm',1],['主光相对落点 Y','mpDy','µm',1],['倾斜面交点深度','mpDepth','µm',1],['面内偏心','mpDistance','µm',1],
 ['预光至稀化','rpTime','µs',1],['稀化相对落点 X','rpDx','µm',1],['稀化相对落点 Y','rpDy','µm',1],['稀化截获率','rpOverlap','%',100],['稀化截获能量','rpCaptured','mJ',1],['稀化云质量占比','cloudMass','%',100],['残片质量占比','residual','%',100],['残片等效厚度','coreThickness','µm',1],['云横向 σ','cloudSigma','µm',1],['云轴向 σ','cloudDepth','µm',1],['峰值质量密度','cloudDensity','kg/m³',1],['云耦合','cloudCoupling','%',100],['残片耦合','coldCoupling','%',100],['有效耦合','coupling','%',100],
 ['预光偏心','ppDelta','µm',1],['预光偏心 X','ppDx','µm',1],['预光偏心 Y','ppDy','µm',1],['轴向推进速度','uz','m/s',1],['横向反冲 X','ux','m/s',1],['横向反冲 Y','uy','m/s',1],['展开速度','expansion','m/s',1],['轴向推进','advance','µm',1],
 ['靶片倾角','tiltDeg','°',1],['靶心 X','tx','µm',1],['靶心 Y','ty','µm',1],['投影短半轴','minor','µm',1],['等效厚度','thickness','µm',1],['冷靶投影内主光','captured','mJ',1000],['冷靶投影外主光','missed','mJ',1000],
 ['主光单发能量','joules','mJ',1000],['靶面峰值功率','peak','MW',1e-6],['焦斑 1/e² 半径','waist','µm',1],
 ['焦斑中心 X','bx','µm',1],['焦斑中心 Y','by','µm',1],['锡滴间距','pitch','µm',1],['锡靶半径','radius','µm',1],
 ['焦靶偏移','delta','µm',1],['光靶重叠率','overlap','%',100],['峰值强度','intensity','W/cm²',1],
 ['带内转换效率','ce','%',100],['源像质心 X','sx','µm',1],['源像质心 Y','sy','µm',1],['源端带内功率','plasma','W',1],['集光镜后','collect','W',1],
 ['IF 孔前功率','beforeIF','W',1],['孔前中心 X','ix','mm',1],['孔前中心 Y','iy','mm',1],['孔径透过率','through','%',100],
 ['IF 带内功率','ifW','W',1],['IF 单脉冲能量','mj','mJ',1],['IF 光子通量','photons','s⁻¹',1],
 ['掩模入射功率','illum','W',1],['掩模反射后','reflected','W',1],['晶圆亮区功率','wafer','W',1],['晶圆曝光剂量','dose','mJ/cm²',1],['瑞利尺度','cd','nm',1],...added,...focusMetrics]
const nPower=x=>x>=1000?val(x/1000,2)+' kW':val(x,1)+' W'
const byKey=k=>metrics.find(m=>m[1]===k)
const val=(v,d=2)=>Math.abs(v)>1e5||(Math.abs(v)>0&&Math.abs(v)<.005)?v.toExponential(2):v.toFixed(d)
const signed=(v,d=2)=>Math.abs(v)<1e-6?'0':(v>0?'+':'−')+val(Math.abs(v),d)
let desk,observer,beam='mp',axes=beams.mp.keys
const fuOn=()=>lab?.view===12
let fuView=0,fuPanel=0,railSpan=null
const isTimeline=()=>fuOn()&&fuView===3
const explainShot=shotInfo()
const movie=timeline({icon,show,selectGate:t=>dataDesk?.sampleGate(t),visible:()=>isTimeline()||[9,10].includes(lab?.view),followMP:()=>observer?.id.startsWith('E'),sample:q=>{
 displayMeter.update(p,r,q)
 lab?.sample(q)
 if(lab?.view===10){
   phase=phaseFromShot(q);lab.phase=phase
   renderGuide();refreshPanel()
 }
 if(lab?.view===9)chamberStatus(q)
 dataDesk?.onClock()
}})
// One-way projection into the legacy geometry parameter. No separate timer.
function phaseFromShot(q){
 const {ns,dt}=q,c=displayMeter.current.q.c
 if(ns<0)return 1+ns/200
 if(dt>0)return 5+dt/(c.end-c.mp)
 if(!dt)return 3
 if(c.rp==null)return 1+2*ns/c.mp
 return ns<c.rp?1+1.5*ns/c.rp:2.5+.5*(ns-c.rp)/(c.mp-c.rp)
}
function chamberStatus(q){
 const n=q.diameter==null?'L '+val(q.frame.length,1):'Ø '+val(q.diameter,1)
 const legend=$('.legend')
 if(!legend.querySelector('.chamberNow'))legend.innerHTML='<div class="chamberNow"></div><div class="chamberXYZ"></div>'
 legend.firstElementChild.textContent='模型　'+q.stage+'　·　'+n+' µm'
 legend.lastElementChild.textContent='X '+signed(q.xyz[0],1)+'　Y '+signed(q.xyz[1],1)+'　Z '+signed(q.xyz[2],1)+' µm'
 $('.hint').textContent=($('#physicalDrops').checked?'等比滴距':'压缩滴距')+' · PP '+signed(q.ns,2)+' ns'
}
const displayMeter=dock({beforeLayout:()=>{if(observer?.id.startsWith('E'))observer.leave()},
 onCamera:(id,row=false)=>{
  if(!fuOn()&&id.startsWith('E')&&!row)detailedTimeline()
  if(fuOn()&&(!row||observer.id.startsWith('E')&&observer.id!==id))observer.choose(id)
 },seek:t=>movie.go(t),onLayout:l=>{lab.layout(l);layers.changeLayout(l)},onPick:id=>{lab.selectPort(id);desk?.select(id)},open:openPort,show,save})
function lookThrough(id){
 const ns=displayMeter.current.ns
 if(!isTimeline()){detailedTimeline();movie.go(ns)}
 if(observer.id!==id){displayMeter.pick(id);observer.choose(id)}
}
inspector({movie,meter:displayMeter,show,save,icon,readViews:()=>desk.readViews(),link3D:(...args)=>desk.link(...args),openPort:id=>{
 document.querySelector('dialog').close()
 lookThrough(id)
}})
desk=windows({movie,meter:displayMeter,icon,notify,save,openPort:lookThrough,
 readScene:()=>{
  const [,inside,euv]=layers.flags(),enabled=$('#light').getAttribute('aria-pressed')==='true'
  return {p,r,state:movie.state,pair:movie.pair,mode:display,inside:inside&&enabled,euv:euv&&enabled}
 },
 roomView:()=>lab?.roomView(),
 restoreRoom:v=>{
  if(lab.view!==9){choose(3,true);focus(9)}
  lab.restoreRoom(v)
 },
 layers:{
  read:()=>({trail:$('#shotTrail').checked,ghosts:$('#shotGhosts').checked}),
  write:v=>{$('#shotTrail').checked=v.trail;$('#shotGhosts').checked=v.ghosts;layers.apply()}
 },
 mainView:()=>isTimeline()&&lab.beamData&&movie.pair?captureMain(lab,movie,observer):null,
 restoreMain:v=>applyMain(lab,movie,observer,v),
 ensure:()=>{if(!isTimeline())movie.set(p,r,true)},
 makeLive:()=>{
  if(isTimeline())return
  const ns=displayMeter.current?.ns
  detailedTimeline()
  if(ns!=null)movie.go(ns)
 },
 pick:id=>{
  displayMeter.pick(id)
  if(observer?.id.startsWith('E')&&observer.id!==id)observer.choose(id)
 }})
function openPort(id,scheme){
 if(id.startsWith('S')){$('#timeLarge').click();return}
 openMeters({layout:id.startsWith('P')?'cymer':scheme,id,band:$('#pcBand').value,ns:()=>Number($('#timeDeck').dataset.ns)})
}
$('#space').addEventListener('pickprobe',e=>{
 displayMeter.pick(e.detail)
 if(fuOn()&&/^[SPE]/.test(e.detail)){observer.choose(e.detail);return}
 if(!isTimeline()){
   if(fuOn()||lab.view===10){
     const id=e.detail
     openMeters({layout:id[0]==='P'?'cymer':id[0]==='S'?'schupp':displayMeter.layout.value,id})
   }else{setPanel(5);mobile(1)}
 }
})
const layers=layerControls({lab:()=>lab,redraw:()=>{if(fuOn())renderBeam();else if(lab?.view===9)renderGuide(true)},system:()=>focus(-1)})
function detailedTimeline(){
 if(!fuOn())openFu()
 $('#timeModeOpen').click()
}
$('#liveEntry').onclick=()=>[-1,3,9].includes(lab?.view)?setPanel(5):detailedTimeline()
$('#liveFocus').onclick=detailedTimeline
$('#shotSetup').onclick=()=>{
 movie.stop()
 if(!consolePanel||dataDesk?.blocked()||!fuOn()){timing();return}
 consolePanel.edit('timing')
 const field=$('#n-delay')
 if(field){field.focus();field.select()}
}
const nsOn=()=>lab?.view===10&&plasmaTab
let nsPanel=0,plasmaTab=false
const moduleKeys=()=>{
 if(fuOn())return [...fieldsFor(beam,p),...(isTimeline()?[keyZ[opticalId(p,beam)]]:[])]
 const keys=stages[idx][2].filter(k=>!(p.link&&['rpX','rpY'].includes(k))&&!(sameBeam(p)&&k==='rpWaist')&&!opticsKeys.includes(k)&&!axes.includes(k)&&k!=='rp'&&k!=='resolved'&&(p.resolved||!plasmaKeys.includes(k))&&(p.rp||!k.startsWith('rp')))
 if(idx===3&&p.rp&&beam==='rp')keys.sort((x,y)=>Number(y.startsWith('rp'))-Number(x.startsWith('rp')))
 if(idx===3&&nsOn())keys.sort((x,y)=>Number(plasmaKeys.includes(y))-Number(plasmaKeys.includes(x)))
 return keys
}
const drawPad=aimPad($('#pad'),()=>p,apply,()=>beam)
function controlName(k){
 if(k==='link')return '光路联动'
 if(k==='sync')return '滴速补偿'
 const title=specs[k][0]
 if(k.endsWith('HX'))return title.replace(' X',' Y')
 if(k.endsWith('HY'))return title.replace(' Y',' X')
 return title.replace('垂直','下落 X ').replace('水平指向','水平 Y 指向').replace('水平跟踪','水平 Y 跟踪')
}
function updateLink(chamber){
 const visible=chamber||lab?.view===9
 $('#linkRow').hidden=!visible&&idx!==3
 $('#pulseStrip').hidden=!visible
 $('#linkMode').disabled=!p.rp
 $('#linkMode').value=p.link;$('#flightMode').value=p.sync
 if(!visible)return
 const d=spacing(p,r)
 $('#shotTime').value=p.delay;$('#shotNumber').value=p.delay
 $('#flightRead').textContent='光轴间距 '+val(d.transverse,1)+' µm'
 $('#flightRead').title='PP → MP　'+coordinates(d.deltaX,d.deltaY)+'　Z '+signed(d.deltaZ,1)+' µm。点击查看三维间距、时序与靶心运动。'
 $('#scamOpen').innerHTML='<span>MP 双 SCAM</span>　Ø '+val(2*r.radius,1)+' µm　'+(r.flat>=.99?val(r.tiltDeg,1)+'°':'未成片')+'　›'
 $('#scamOpen').title='模型直径与法向倾角。点开查看 MP 前两路相机的可见宽高、方向及交会估计。'
}
$('#linkMode').onchange=e=>apply({...p,link:+e.target.value})
$('#flightMode').onchange=e=>apply({...p,sync:+e.target.value})
$('#shotTime').oninput=e=>edit('delay',e.target.valueAsNumber)
$('#shotNumber').onchange=e=>{const t=e.target.valueAsNumber;if(!Number.isFinite(t)||t<0||t>3){notify('间隔范围为 0–3 µs');e.target.value=p.delay;return}edit('delay',t)}
$('#shotNumber').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
function timing(){
 show('脉冲间距与锡靶运动',`<div id="clockView">
 <div id="timeMode"><b>PP → MP</b><input aria-label="调节 PP 到 MP 延时" id="clockSlide" type="range" min="0" max="3" step=".01" value="${p.delay}"><output></output>
 <select id="clockFollow" aria-label="时序联动"><option value="1">按滴速联动</option><option value="0">固定焦点</option></select></div>
 <div id="timeData"></div>
 ${dualHTML()}
 <div id="linkDoc"></div></div>`,true)
 const update=()=>{
  const f=spacing(p,r),pos=initialHeight(p)
  $('#clockFollow').value=p.sync
  $('#timeMode output').textContent=p.delay.toFixed(3)+' µs'
  const row=(name,t,h,v,z)=>'<tr><td>'+name+'</td><td>'+t+'</td><td>'+signed(-v,2)+'</td><td>'+signed(h,2)+'</td><td>'+signed(z,2)+'</td></tr>'
  $('#timeData').innerHTML='<table><tr><th>光轴和靶心</th><th>t / µs</th><th>X / µm</th><th>Y / µm</th><th>Z / µm</th></tr>'+
   row('PP 光轴',0,p.err+r.ppDx,pos-cal['drop.speed']/1000*p.trigger+r.ppDy,-70)+
   (r.rpValid?row('RP 光轴',val(r.rpTime,3),r.rpBx,r.rpBy,r.rpTime*r.uz-70):'')+
   row('MP 光轴',val(p.delay,3),r.bx,r.by,r.advance-70)+row('MP 靶心',val(p.delay,3),r.tx,r.ty,r.advance-70)+'</table>'+
   '<p class="guide">光轴横向间距 <b>'+val(f.transverse)+' µm</b>　 三维间距 <b>'+val(f.distance)+' µm</b>　 靶心沿 X 移动 '+val(f.flightX)+' µm　 MP 脱靶量 '+val(r.delta)+' µm　 IF '+val(r.ifW)+' W</p>'
  renderDual($('#clockView'),p,r)
  $('#linkDoc').innerHTML='<h3>光路　·　'+(p.rp?architectures[p.link]:'RP 已关闭')+'</h3>'+
   '<p>'+(sameBeam(p)?'同束双峰共用 10.6 µm 光源、指向、入瞳和焦平面。以先导峰近似稀化。能量按到靶总量分配，先导 '+val(effectiveRP(p,r))+' mJ，主峰 '+val(r.joules*1000)+' mJ。弱先导峰受可用总能量限制。':p.link?'双色光束采用共同转向指令，焦面与入瞳分别控制。RP 有按提前量计算的标称位置补偿。':'RP 独立瞄准和调焦，按 1.064 µm 支路近似。名义位置按 RP 提前量补偿。')+
   ' 表内光轴取各时刻过靶心、垂直 +Z 的平面。无光时只列几何位置。+X 沿落滴，+Y 向右，+Z 从 PF 到 IF，PF 为原点。</p>'+
   '<p>按滴速联动固定 MP 时钟，随间隔提前 PP 并将其标称位置向上游移 70 µm/µs。固定焦点保留标称间距 140 µm，只推迟或提前 MP 和 RP。两个模式都保留反冲、偏心和触发残差。移动时间不保证主光居中。</p>'+
   '<p>S33 披露 1 µm 的 PP 和 RP 以及 10 µm 主光。S61 有三激光器方案。S63 图 3 的先导与主峰属于同一脉冲，本工具采用两段近似，未复原电光整形波形。S62 分别调节间距与时延。补偿增益和具体时序为示例。</p>'+
   [33,61,62,63].map(i=>'<a href="'+sources[i-1][2]+'" target="_blank" rel="noreferrer">S'+i+' ↗</a>').join('　')
 }
 $('#clockSlide').oninput=e=>{edit('delay',e.target.valueAsNumber);update()}
 $('#clockFollow').onchange=e=>{apply({...p,sync:+e.target.value});update()}
 update()
}
$('#scamOpen').onclick=$('#linkHelp').onclick=$('#flightRead').onclick=timing

function compare(){show('腔内落点与输出对照',compareShots(p,r),true)}
function syncBeam(name){
 if(beam===name&&axes===aimKeys(p,name))return
 beam=name;axes=aimKeys(p,name)
 inputControls('#controls',[])
 inputControls('#axes',axes);inputControls('#controls',moduleKeys())
 $('#scrollFields').scrollTop=0
}
function observe(name){
 stopSequence()
 if(idx!==3)choose(3,true)
 if(![9,10].includes(lab.view)&&!fuOn())focus(10)
 if(name==='rp'&&!p.rp)apply({...p,rp:1})
 syncBeam(name);apply(p)
 if(!nsOn()&&(!fuOn()||isTimeline())&&!dataDesk?.receiving()){active=0;movie.jump(name)}mobile(0)
}
all('[data-beam]').forEach(b=>b.onclick=()=>observe(b.dataset.beam))
$('#rpToggle').onchange=e=>{
 const enabled=e.target.checked
 if(enabled){observe('rp');if(lab?.view!==9&&!nsOn()&&!fuOn())setPanel(4)}
 else {apply({...p,rp:0});if(lab?.view===10)observe('mp')}
}
const coordinates=(x,y,d=1)=>'X '+signed(-y,d)+'　Y '+signed(x,d)
const changed=()=>Object.keys(p).filter(k=>p[k]!==defaults[k])
const experiments=[
 ['基准工况','所有输入恢复到示例基线',{},2],
 ['指向偏移','水平 +100 µrad，观察焦斑与 IF 像的反向移动',{x:100},2],
 ['种子衰减','种子能量减半，观察功放饱和与剂量变化',{seed:40},0],
 ['双脉冲失配','预脉冲后 1 µs 触发，观察锡靶展开和重叠',{delay:1,sync:0},3],
 ['集光镜退化','反射率从 60% 降至 45%，源端功率保持不变',{rc:45},4],
 ['扫描加速','速度翻倍，同一光功率下曝光剂量减半',{speed:600},5],
 ['主光失靶','两个方向各偏转 500 µrad，检查极弱信号',{x:500,y:500},2],
 ['预光偏心','预光偏右 60 µm，比较靶片倾斜与横向反冲',{ppX:60},3,10],
 ['共路折镜扰动','镜面偏转 +100 µrad，两束光同时偏移',{tip:100},2,8],
 ['触发延迟','两束光晚到 400 ns，锡滴多下落 28 µm',{trigger:400},3,9],
 ['二级增益下降','第二级增益修正为 60%，观察两路能量',{g2:60},1,7],
 ['锡膜累积','运行 48 小时，比较洁净镜与当前出口',{hours:48},4,11],
 ['同步清洗','运行 48 小时，等效清洗 0.10 nm/h',{hours:48,clean:.1},4,11],
 ['边缘碎滴','预光种子 5 µJ，间隔 3 µs，查看靶面回缩与质量分配',{ppSeed:5,delay:3,sync:0},3,10],
 ['三脉冲稀化','在主峰前 160 ns 分出弱先导峰，对比关闭稀化',{rp:1},3,10],
 ['偏心与稀化','预光偏右 60 µm，比较独立支路的反冲、云位置与主光交点',{ppX:60,rp:1,link:0},3,10],
 ['稀化偏移','仅稀化光向右偏 55 µm，观察发光质心',{rp:1,rpX:55,link:0},3,10],
 ['等离子体演化','分时模型，比较主光峰和带内峰',{...plasmaCase,link:0},3,10],
 ['增强自吸收','只把带内参考光学厚度从 0.5 调至 2',{...plasmaCase,opacity:2,link:0},3,10],
 ['倾斜发射','仅预光向右偏 38 µm，观察三路探头与集光',{...plasmaCase,ppX:38,link:0},3,10],
 ['FocusUp 微观对焦','三脉冲 · 预光偏心，主光位于腰前一个瑞利长度',linkedFocus(),3,12]]
function linkedFocus(){return {...focusExample(),...benchDefaults}}
let panel=0,display='solid'
$('#panelNav').innerHTML=panels.map(name=>'<button>'+name+'</button>').join('')
$('#nsPanels').innerHTML=nstabs.map(n=>'<button>'+n+'</button>').join('')
all('#nsPanels button').forEach((b,i)=>b.onclick=()=>{nsPanel=i;refreshPanel()})
function refreshPanel(){
 if(fuOn()){
  if(isTimeline())return
  all('#fuPanelNav button').forEach((b,j)=>b.setAttribute('aria-pressed',fuPanel===j))
  if(fuPanel===3){
   const slot=$('#summary')
   if(!slot.querySelector('.dual-scam'))slot.innerHTML=dualHTML(true)
   renderDual(slot,p,r)
  }else $('#summary').innerHTML=focusPanel(p,r,beam,fuPanel)
  return
 }
 if(nsOn()){
  all('#nsPanels button').forEach((b,j)=>b.setAttribute('aria-pressed',j===nsPanel))
  $('#summary').innerHTML=phase>=5?readingsNS(p,r,phase,nsPanel):'<div class="awaitMP">主光加热尚未展开　·　距 MP '+val(Math.max(0,-movie.state.dt),2)+' ns <button class="link accent" data-jump="4">查看发射峰</button></div>'
  return
 }
 if(panel===5){movie.set(p,r,true);return}
 if(panel)$('#summary').innerHTML=panel===4?chain(p,r,lab?.view===10?phase:-1):readings(panel,p,r,lab?.view===10?phase:3)
}
$('#summary').onclick=e=>{
 const port=e.target.closest('[data-ds-camera]')
 if(port&&fuOn()){
   const key=port.dataset.dsCamera
   displayMeter.pick(key);observer.choose(key,true);return
 }
 const row=e.target.closest('[data-jumpz]')
 if(row){setZ(+row.dataset.jumpz*r[beam+'ZR']);return}
 const b=e.target.closest('[data-jump]')
 if(!b||!lab)return
 const t=+b.dataset.jump
 if(fuOn()&&t!==2){observe(t===1?'pp':t===2.5?'rp':'mp');return}
 if(lab.view!==10){choose(3,true);focus(10)}
 jump(t)
}
function setPanel(i){
 panel=i
 $('main').classList.toggle('homeMeters',i===5)
 $('#liveEntry').setAttribute('aria-pressed',i===5)
 all('#panelNav button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
 $('#tiles').hidden=i!==0;$('#summary').hidden=i===0||i===5
 refreshPanel()
 if(!i)requestAnimationFrame(paintTiles)
}
all('#panelNav button').forEach((b,j)=>b.onclick=()=>setPanel(j))
all('#modes button').forEach(b=>b.onclick=()=>{
 if(!lab)return
 const from=display
 display=b.dataset.mode
 lab.mode=display
 layers.changeMode(from,display)
 $('#label').disabled=display==='pure'
 $('main').classList.toggle('pure',display==='pure')
 $('.scene').dataset.mode=display
 if(lab.view===11)$('.legend').innerHTML=['minimal','pure'].includes(display)?'集光镜已隐藏 · 切换结构或半透明查看':'<b class="heatkey">损失 0%</b><i class="heat"></i><b class="heatkey">100%</b>'
 all('#modes button').forEach(k=>k.setAttribute('aria-pressed',b===k))
 $('#cutaway').disabled=display==='minimal'||display==='pure'
 tagsLayout()
})
$('#ageRange').oninput=e=>apply({...p,hours:+e.target.value})
$('#aged').onclick=()=>apply({...p,hours:p.hours===48?0:48})
let fixedA=null,backupB=null
function selectReference(a){
 fixedA=a&&{p:a,r:simulate(a)};backupB=null
 const pin=$('#quickA')
 pin.setAttribute('aria-pressed',!!a)
 pin.title=a?'取消 A，恢复各视图原有的比较基准':'保存当前整套仿真参数，与全链路对照共用 A'
 pin.querySelector('span').textContent=a?'取消 A':'固定 A'
 $('#returnA').hidden=!a
 renderResults()
}
function markChanges(a){
 const restore=$('#returnA')
 const changed=a&&Object.keys(p).some(k=>p[k]!==a.p[k])
 if(a&&changed)backupB=null
 restore.textContent=backupB?'返回 B':'恢复 A'
 restore.title=backupB?'返回刚才的调参结果':'把仿真输入恢复到 A 工况'
 restore.disabled=!a||!changed&&!backupB
 for(const row of document.querySelectorAll('#axes .slider,#controls .slider')){
  const input=row.querySelector('[type=number]'),key=input.id.slice(2)
  const edited=!!a&&p[key]!==a.p[key]
  row.classList.toggle('different',edited)
  const field=row.querySelector('.field')
  if(edited)field.title='A　'+Number((axisSign(key)*a.p[key]).toFixed(6))+' '+specs[key][1]
  else field.removeAttribute('title')
  input.title=(edited?field.title+'　·　':'')+'↑ ↓ 微调，Shift ×10，Esc 还原'
 }
}
$('#returnA').onclick=()=>{
 if(!fixedA||dataDesk?.receiving())return
 if(backupB){const q=backupB;backupB=null;apply(q)}
 else{backupB={...p};apply(fixedA.p)}
}
const timedBase=simulate({...defaults,resolved:1})
function renderOutputs(){
 const match=experiments.find(e=>Object.keys(p).every(k=>p[k]===(e[2][k]??defaults[k])))
 $('#scenario').textContent=match?.[0]||'自定义工况'
 const chamber=lab?.view===10||fuOn()
 updateLink(chamber)
 $('#pulseBar').hidden=!(lab&&(chamber||lab.view===9||idx===3))
 $('#rpToggle').checked=!!p.rp
 $('#sourceSwitch').hidden=idx!==3&&!p.resolved
 $('#resolvedToggle').checked=!!p.resolved
 if(lab?.view===9)$('.legend').innerHTML='<span class="ppKey">预光</span>'+(p.rp?'<span class="rpKey">稀化</span>':'')+'<span class="mpKey">主光</span><span class="uvKey">EUV</span>'
 all('[data-beam]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.beam===beam))
 $('[data-beam=rp]').textContent=p.rp?'稀化 RP':'+ 稀化 RP'
 $('#point h2').innerHTML=icon('target',18)+(p.rp&&p.link&&beam!=='pp'&&chamber?'联动指向':fuOn()?'束腰横移':chamber?'腔内瞄准':'主光指向')
 $('#near').textContent=fuOn()?'落点对照':nsOn()?'落点对照':chamber?'落点对照':lab?.view===6?'返回全景':'靶面近景'
 $('#pointDetails').innerHTML=(fuOn()?'对焦详解':nsOn()?'分时详解':chamber?'逐项对照':'指向链路')+icon('right',14)
 $('.aimHelp>span').innerHTML=chamber?(!r.rpValid&&beam==='rp'?'时序无效，请缩短稀化间隔':'相对靶心　'+coordinates(r[beam+'Dx'],r[beam+'Dy'])+' µm'):'拖动<span class="orange">橙点</span>瞄准<span class="blue">蓝色锡靶</span>'
 refreshReset()
 drawPad(r)
 $('#ageText').textContent=p.hours+' h';$('#aged').textContent=p.hours===48?'归零':'48 h';$('#ageRange').value=p.hours
 const tagLabels=[nPower(r.seedW),nPower(r.ampW),nPower(r.drive),nPower(r.plasma),nPower(r.ifW),val(r.dose,1)+' mJ/cm²']
 tags.forEach((b,i)=>b.querySelector('small').textContent=tagLabels[i])
 refreshPanel()
 renderResults()
}
function signedChange(d,digits=2){
 if(Math.abs(d)>=.5*10**-digits)return signed(d,digits)
 return (d>0?'+':'−')+Math.abs(d).toExponential(1)
}
function renderResults(){
 const full=lab?.view>=7||idx===4
 const a=dataDesk?.receiving()?null:fixedA
 markChanges(a)
 const labelA=a?(a.p.resolved===p.resolved?'Δ 对 A':'Δ 对 A · 跨模型'):''
 const base=a?.r??(p.resolved?timedBase:reference)
 const difference=full||a?Object.fromEntries(Object.keys(r).map(k=>[k,r[k]-base[k]])):comparePointing(p,r).difference
 $('#metrics h2').textContent=fuOn()?beam.toUpperCase()+' · 整发':lab?.view===10?'整发结果':full?'全链路影响':'指向影响'
 if(fuOn()){
   const b=describe(p,r,beam),centre=a?.r??simulate(atPosition(p,r,beam,0)),b0=describe(a?.p??p,centre,beam)
   const lines=[['光斑半径',b.w,b0.w,'µm'],['偏心距离',b.offset<1e-6?0:b.offset,b0.offset<1e-6?0:b0.offset,'µm'],['几何截获率',b.frac*100,b0.frac*100,'%'],['带内 CE',r.ce*100,centre.ce*100,'%'],['IF 带内功率',r.ifW,centre.ifW,'W']]
   $('#results').innerHTML='<div class="metric columnNames"><span>指标</span><span>当前值</span><span>'+(labelA||'较本束在腰处')+'</span></div>'+lines.map(([label,a,c,u],j)=>{
    const d=a-c,delta=j<3&&(!b0.valid||!b.valid)?'—':Math.abs(d)<(labelA?1e-10:.005)?(labelA?'0':'—'):signedChange(d)+' '+(u==='%'?'百分点':u)
    const empty=!b.valid&&j<3
    return '<div class="metric" data-metric="'+['spot','offset','frac','ce','ifW'][j]+'"><span>'+label+'</span><span class="value">'+(empty?'—':val(a)+' <small>'+u+'</small>')+'</span><span class="change '+(j<2||delta==='—'||delta==='0'?'same':d>0?'gain':'loss')+'">'+delta+'</span></div>'
   }).join('')
 }else{
 const lines=(lab?.view===11?['filmNm','rcEffective','ifLost','ifW','dose']:['delta',p.rp?'coupling':'overlap','ce','ifW','dose']).map(k=>{
   const [name,,unit,scale]=byKey(k),d=difference[k]*scale
   const change=Math.abs(d)<1e-10?(a?'0':'—'):signedChange(d,k==='delta'?1:2)+' '+(unit==='%'?'百分点':unit)
   const meaning=Math.abs(d)<1e-10?'same':(['delta','filmNm','ifLost'].includes(k)?d>0:d<0)?'loss':'gain'
   return '<div class="metric" data-metric="'+k+'"><span>'+name+'</span><span class="value">'+val(r[k]*scale,k==='delta'?1:2)+' <small>'+unit+'</small></span><span class="change '+meaning+'" title="'+(unit==='%'?'百分点':unit)+'">'+change+'</span></div>'
 })
 $('#results').innerHTML='<div class="metric columnNames"><span>指标</span><span>当前值</span><span>'+(labelA||(full?p.resolved?'较分时基准':'较基准工况':'较主光归零'))+'</span></div>'+lines.join('')
 }
 dataDesk?.inlineResults()
 const msg=r.rpValid&&sameBeam(p)&&p.rpMJ>effectiveRP(p,r)?'先导峰已受总能量限制，主峰能量为零':p.rp&&!r.rpValid?'RP 未触发，请检查间隔':!r.drive?'主激光关闭':r.coupling<.01?'严重失靶，耦合不足 1%':!r.ifW?'IF 无光输出':!r.dose?'晶圆无曝光':p.rp&&!r.rpDrive?pulseLabel(p,r):''
 $('#readout').textContent=msg||(p.resolved?('同参快速 IF '+val(simulate({...p,resolved:0}).ifW)+' W · '+(inRange(r)?'未标定':'温度外推')):p.rp?'较关闭 RP '+signed(r.ifW-simulate({...p,rp:0}).ifW)+' W · 估算':r.walk?'共路 Y '+signed(r.walk,1)+' µm':'开环估算 · 未标定')
 if(fuOn()&&!msg)$('#readout').textContent=!describe(p,r,beam).energy?'所选激光已关闭':(p.resolved?'分时模型'+(inRange(r)?'':' · 温度外推'):'快速模型')+' · 未标定'
 if(!msg&&fuOn()&&sameBeam(p)&&r.rpValid&&beam!=='pp')$('#readout').textContent=(p.resolved?'分时':'快速')+' · RP '+val(effectiveRP(p,r),1)+' / MP '+val(r.joules*1000,1)+' mJ'
 $('#readout').classList.toggle('warn',!!msg||!!p.resolved&&!inRange(r))
 const observations=[r.drive?coordinates(r.bx,r.by)+' µm':'无主光', '靶径 '+val(2*r.radius,1)+' µm',r.plasma?coordinates(r.sx,r.sy)+' µm':'无带内光',r.ifW?'孔前 '+coordinates(r.ix,r.iy,2)+' mm':'无出口光']
 all('.tile .observation').forEach((c,i)=>c.textContent=observations[i])
}
$('#tiles').innerHTML=cameras.map(([name,ch],i)=>'<button class="tile" data-cam="'+i+'"><canvas aria-label="'+name+'模拟图"></canvas><div class="sensorName">'+name+icon('enlarge',13)+'</div><div class="observation"></div></button>').join('')
function paintTiles(){
 all('.tile canvas').forEach((c,i)=>{if(c.clientWidth)paint(c,i,p,r)})
}
new ResizeObserver(paintTiles).observe($('#tiles'))
let next
function apply(q){
 if(dataDesk?.blocked()&&q!==p&&Object.keys(p).some(k=>q[k]!==p[k])){
  notify('当前为只读数据，点击“以此仿真”后可编辑');return
 }
 validate(q);p={link:0,sync:0,...q};r=simulate(p)
 if(axes!==aimKeys(p,beam))syncBeam(beam)
 if(nsOn()&&!p.resolved&&!dataDesk?.receiving()){active=0;switchClock(false);markDirection(0);lab.targetCamera=0}
 if(!p.rp&&beam==='rp')syncBeam('mp')
 if($('#controls').dataset.keys!==moduleKeys().join())inputControls('#controls',moduleKeys())
 
 $('#error').textContent=$('#axisError').textContent=''
 for(const k of [...axes,...moduleKeys()]){
  const [, ,lo,hi]=specs[k],s=$('#s-'+k)
  const shown=axisSign(k)*p[k]
  s.value=shown;s.style.setProperty('--fill',100*(shown-lo)/(hi-lo)+'%')
  if(axes.includes(k)){
   s.style.setProperty('--start',Math.min(50,50+50*shown/hi)+'%')
   s.style.setProperty('--end',Math.max(50,50+50*shown/hi)+'%')
  }
  $('#n-'+k).value=axes.includes(k)?+shown.toFixed(3):Object.values(keyZ).includes(k)?+shown.toFixed(4):shown
 }
 renderOutputs();lab?.set(p,r);if(lab?.view>=7)renderGuide()
 if(lab&&!isTimeline()&&panel!==5)movie.set(p,r,true)
 cancelAnimationFrame(next);next=requestAnimationFrame(paintTiles)
 dataDesk?.model();if(dataDesk?.blocked())dataDesk.lock()
}
function edit(k,v){
 const [name,unit,lo,hi]=specs[k]
 if(!Number.isFinite(v)||v<lo||v>hi){
  $(axes.includes(k)?'#axisError':'#error').textContent=name+'范围为 '+lo+' 至 '+hi+' '+unit+'，已保留原值。'
  $('#n-'+k).value=axisSign(k)*p[k];return
 }
 apply({...p,[k]:axisSign(k)*v})
}
const group=$('#group')
group.innerHTML=stages.map(([name,key],i)=>'<option value="'+i+'">'+name+' · '+key+'</option>').join('')
$('#tags').innerHTML=stages.map((e,i)=>'<button class="tag" aria-label="选择'+e[0]+'" data-id="'+i+'"><span>'+id(i)+'</span>'+e[0]+'<small></small></button>').join('')
const tags=all('.tag')
function inputControls(parent,keys){
 $(parent).dataset.keys=keys.join()
 $(parent).innerHTML=keys.map(k=>{
  const [name,unit,min,max,step]=specs[k]
  const title=axes.includes(k)?(k===axes[0]?'水平 Y':'下落 X'):fuOn()&&Object.values(keyZ).includes(k)?'束腰偏移 Z':controlName(k)
  const limits=' min="'+min+'" max="'+max+'" step="'+step+'"'
  return '<div class="slider"><div class="sliderTop"><label for="n-'+k+'">'+title+'</label><div class="field"><input type="number" aria-label="'+title+'数值 '+unit+'" id="n-'+k+'"'+limits+'><span>'+unit+'</span></div></div><input title="'+min+' – '+max+' '+unit+'" id="s-'+k+'" aria-label="'+title+' '+unit+'" type="range"'+limits+'></div>'
 }).join('')
 keys.forEach(k=>{
  const n=$('#n-'+k)
  nudgeNumber(n,()=>axisSign(k)*p[k],v=>edit(k,v),specs[k][4])
  if(axes.includes(k))n.step='any'
  $('#s-'+k).oninput=e=>edit(k,+e.target.value)
 })
} 
inputControls('#axes',axes)
$('#zero').onclick=()=>{apply({...p,[axes[0]]:0,[axes[1]]:0});notify(beams[beam].name+'指令已归零，联动模式下两束指向同步')}
$('#align').onclick=()=>{
 const q=centerBeam(p,r,beam)
 if(!q){notify(beam==='rp'&&!r.rpValid?'稀化脉冲未触发':'靶心超出指向范围');return}
 apply(q);notify('已将'+beams[beam].name+'光轴对准该时刻的靶心')
}
function choose(i,keep=false){
 idx=i;group.value=i;$('#gid').textContent=id(i)
 tags.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)})
 inputControls('#controls',moduleKeys())
 apply(p);mobile(0);$('#scrollFields').scrollTop=0
 if(!keep&&lab?.view>=0&&lab.view!==i&&lab.view<7)focus(i)
}
group.onchange=()=>{choose(+group.value); revealModule()}
function revealModule(){
 $('#scrollFields').scrollTop=0
 if(matchMedia('(max-width:820px)').matches)$('#settings').scrollIntoView({block:'nearest'})
}
tags.forEach((b,i)=>{b.onclick=()=>{choose(i);if(i!==2)revealModule()};b.ondblclick=()=>focus(i)})
function mobile(i){
 $('main').classList.toggle('diagnostics',!!i)
 all('#mobile button').forEach((b,j)=>b.classList.toggle('active',i===j))
}
all('#mobile button').forEach((b,i)=>b.onclick=()=>mobile(i))
$('#reset').onclick=()=>{apply(defaults);notify('已恢复全部基准参数')}
const editingTiming=()=>fuOn()&&$('main>aside').dataset.editor==='timing'
const resetKeys=()=>editingTiming()?fieldsFor(beam,p).slice(4):[...axes,...fieldsFor(beam,p).slice(0,4),keyZ[opticalId(p,beam)]]
function refreshReset(){
 const reset=$('#localReset')
 const text=editingTiming()?'脉冲复位':fuOn()?'光学复位':'参数复位'
 if(reset.textContent!==text)reset.innerHTML=icon('reset',15)+text
 reset.title=editingTiming()?'复位当前脉冲的能量、时序与本组数值，保留光路模式':fuOn()?'复位当前光束的指向、入瞳、束腰与束宽':'当前模块复位'
 reset.disabled=fuOn()?!resetKeys().some(k=>p[k]!==defaults[k]):!stages[idx][2].some(k=>p[k]!==defaults[k]&&(!axes.includes(k)||idx===3))
}
$('#localReset').onclick=()=>{
 if(fuOn()){const q={...p};for(const k of resetKeys())q[k]=defaults[k];apply(q);notify(editingTiming()?'本组脉冲数值已复位，光路联动不变':'已重置所选光束的横移、入瞳、束腰位置与束宽参数');return}
 const q={...p};for(const k of idx===3?stages[3][2]:moduleKeys())q[k]=defaults[k]
 apply(q);notify(label(idx)+'已复位')
}
const space=$('#space')
function tagsLayout(){
 const blank=$('#noPaths')
 blank.hidden=display!=='pure'||space.dataset.paths!=='0'
 if(!blank.hidden){
   const scope=lab.view===7||lab.view===8?'本视图展示入腔前光路':!layers.flags()[1]&&!layers.flags()[2]?'入腔前光路在镜头外':'当前时刻或视野无所选光路'
   blank.textContent=$('#light').getAttribute('aria-pressed')==='false'?'光路总开关已关闭':!layers.flags().some(Boolean)?'光路已隐藏，可在图层中恢复':scope
 }
 layers.syncView()
 if(fuOn()){layoutBeam();return}
 if(lab.view>=7){positionGuide();return}
 const w=space.clientWidth,h=space.clientHeight
 $('.scene').classList.toggle('closeView',lab.view>=0||lab.camera.zoom>1.1)
 const anchors=[[-8.8,.58,0],[-5.93,-.86,.8],[-2.65,.62,0],[.66,-2.18,.28],[4.05,.65,0],[8.05,-2,.12]]
 const occupied=[]
 for(const i of [idx,...[0,1,2,3,4,5].filter(x=>x!==idx)]){
  const b=tags[i];b.hidden=true;b.style.display='none'
  if(lab.view===6||hide||(lab.view>=0&&i!==idx))continue
  const [x,y,z]=lab.project(anchors[i]),below=i%2===1
  if(x<12||x>w-12||z>1||z< -1||y<53||y>h-45)continue
  b.style.display='inline-flex';b.hidden=false
  const bh=b.offsetHeight,bw=b.offsetWidth
  const cy=below?Math.min(h-56-bh/2,y+Math.max(46,h*.125)):Math.max(64+bh/2,y-Math.max(48,h*.138))
  const stem=(below?cy-y:y-cy)-bh/2
  if(stem<4||occupied.some(([tx,ty])=>Math.abs(x-tx)<bw+4&&Math.abs(cy-ty)<bh+4)){b.style.display='none';continue}
  occupied.push([x,cy])
  b.classList.toggle('below',below)
  b.style.left=Math.round(x)+'px';b.style.top=Math.round(cy)+'px';b.style.setProperty('--stem',stem+'px')
 }
}
function markDirection(i){
 all('#direction button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
}
all('#direction button').forEach((b,i)=>b.onclick=()=>{lab.targetCamera=i;markDirection(i)})
let phase=3,active=0,points=[]
$('#sections').innerHTML=names.map((name,i)=>'<button aria-pressed="'+(i===0)+'">'+name+'</button>').join('')
all('#sections button').forEach((b,j)=>b.onclick=()=>{
 if(!lab)return
 if(j>0)choose([2,0,2,3,3,4][j],true)
 focus(pages[j])
})
$('#sections').insertAdjacentHTML('beforeend','<button id="enterNs" aria-pressed="false" title="启用分时模型，查看等离子体和带内发射">等离子体</button>')
$('#sections').insertAdjacentHTML('beforeend','<button id="enterFu" aria-pressed="false" title="三束光微观对焦">FocusUp</button>')
const fuName={pp:'预光',rp:'稀化',mp:'主光'}
$('#enterFu').onclick=()=>{
 const cycle=[9,10].includes(lab?.view)||movie.running
 openFu()
 if(cycle)setLens(3)
}
function openFu(q=null){
 if(!lab)return
 const original=q?'mp':beam
 if(q)apply(q)
 fuPanel=3;fuView=0
 choose(3,true);focus(12)
 if(original!=='mp')observe(original)
 $('#scrollFields').scrollTop=0
}
function syncFu(enabled){
 $('#view').title='视图定位'
 $('main').classList.toggle('timeView',enabled&&fuView===3)
 $('main').classList.toggle('focusUp',enabled)
 for(const k of ['#fuControls','#fuScene','#fuPanelNav','#fuQuick'])$(k).hidden=!enabled
 for(const k of ['.guideText','#panelNav','#settings .select','.legend'])$(k).hidden=enabled
 $('#settings h2').innerHTML=icon('sliders',18)+(enabled?'对焦参数':'模块参数')
 $('#localReset').innerHTML=icon('reset',15)+(enabled?'光学复位':'参数复位')
 $('#zero').innerHTML=icon('reset',15)+'指向归零'
}
function focusInput(s){
 const k=keyZ[opticalId(p,beam)],q=atPosition(p,r,beam,s),[,,lo,hi]=specs[k]
 return Number.isFinite(s)&&q[k]>=lo&&q[k]<=hi?q:null
}
function setZ(s){
 const q=focusInput(s)
 if(!q){
  notify('超出束腰调节范围，已保留上次位置')
  $('#fuZ').value=r[beam+'S'].toFixed(4);return
 }
 apply(q)
}
$('#fuZ').onchange=e=>setZ(e.target.valueAsNumber)
$('#fuZ').onkeydown=e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){e.target.value=r[beam+'S'].toFixed(4);e.target.blur()}}
$('#fuRail').onpointerdown=e=>railSpan=+e.target.max
$('#fuRail').onpointerup=$('#fuRail').onpointercancel=()=>{railSpan=null;renderBeam()}
$('#fuRail').oninput=e=>setZ(Number(e.target.value)*r[beam+'ZR'])
all('[data-stepz]').forEach(b=>b.onclick=()=>setZ(+b.dataset.stepz*r[beam+'ZR']))
all('#fuViews button').forEach((b,i)=>b.onclick=()=>{
 if(observer.id)observer.leave(i===fuView)
 if(fuView!==i)setLens(i)
})
function setLens(i){
 if(fuView===i)return
 if(i!==3)movie.stop()
 fuView=i
 $('main').classList.toggle('timeView',i===3)
 if(i===3)$('#timeModeOpen').blur()
 lab.setFocusUp(beam,i,true)
 apply(p);lab.resize()
}
all('[data-fu-pulse]').forEach(b=>b.onclick=()=>{
 if(!fuOn())return
 // Camera shortcuts may select an existing snapshot only. Enabling RP
 // changes the physical shot, so keep that action on the main control.
 if(b.dataset.fuPulse==='rp'&&!p.rp){notify('稀化脉冲已关闭，请先在参数栏启用 RP');return}
 if(isTimeline()){movie.jump(b.dataset.fuPulse);return}
 observe(b.dataset.fuPulse)
})
$('#fuTargetLock').onclick=()=>{
 if(!fuOn())return
 if(observer.id){observer.leave();return}
 lab.lockTarget(!lab.targetLocked)
 layoutBeam()
 notify(lab.targetLocked?lab.beamData.valid?'靶心居中 · 切换脉冲时保持视角和物理比例':'等待有效的稀化脉冲 · 已保留视角':'已解除靶心跟踪 · 右键或 Shift 拖动平移')
}
all('#fuPanelNav button').forEach((b,i)=>b.onclick=()=>{fuPanel=i;refreshPanel()})
$('#pupilZero').onclick=()=>apply({...p,[opticalId(p,beam)+'HX']:0,[opticalId(p,beam)+'HY']:0})
$('#pupilTest').onclick=()=>apply({...p,[opticalId(p,beam)+'HX']:1})
function saveFocus(){
 if(beam==='rp'&&!r.rpValid){notify('稀化未触发，无法导出');return}
 save(focusCSV(p,r,beam),beam+'-focus.csv','text/csv')
}
function showFocus(i=0){
 show('FocusUp · '+fuName[beam]+' '+beam.toUpperCase(),focusReport(p,r,beam,i),true)
 all('[data-freport]').forEach((b,j)=>b.onclick=()=>{
  showFocus(j);$('[data-freport="'+j+'"]').focus({preventScroll:true})
 })
 if($('#scanExplore'))bindScan($('#scanExplore'),p,r,beam,s=>!!focusInput(s))
 all('#content [data-jumpz]').forEach(b=>b.onclick=()=>{dialog.close();setZ(+b.dataset.jumpz*r[beam+'ZR'])})
 if($('#saveFocus'))$('#saveFocus').onclick=saveFocus
}
$('#fuCite').onclick=()=>showFocus(3)
function renderBeam(){
 lab.setFocusUp(beam,fuView,false)
 all('[data-fu-pulse]').forEach(b=>{
  b.setAttribute('aria-pressed',b.dataset.fuPulse===beam)
  b.setAttribute('aria-disabled',b.dataset.fuPulse==='rp'&&!p.rp)
 })
 const b=describe(p,r,beam)
 const mm=v=>v.toFixed(3)+' mm'
 const m=b.valid
 if(!isTimeline()){$('#view span').textContent='FocusUp';$('#view').title='视图定位'}
 $('.hint').textContent=beam.toUpperCase()+'　'+b.lambda+' µm　·　M² '+b.m2.toFixed(2)
 $('#fuState').textContent=condition(b)
 $('#fuFaceKey').hidden=fuView!==2||!b.energy||$('#light').getAttribute('aria-pressed')==='false'
 $('#fuFaceKey').innerHTML='<span style="color:#175b9a">＋　靶心</span><span>○　入瞳归零</span><span style="color:'+beams[beam].color+'">●　当前光轴</span><span>ΔX　'+signed(-b.hy)+' µm</span><span>ΔY　'+signed(b.hx)+' µm</span>'
 $('#fuRail').disabled=$('#fuZ').disabled=!m
 const span=railSpan??Math.max(2,Math.ceil(Math.abs(b.n)-1e-7))
 $('#fuRail').min=-span;$('#fuRail').max=span;$('#fuRail').step=span/2000
 $('#fuRail').value=b.n
 $('#fuRail').style.setProperty('--pos',Math.min(100,Math.max(0,(span+b.n)*50/span))+'%')
 $('#fuRail').setAttribute('aria-valuetext',m?b.s.toFixed(4)+' 毫米':'未触发')
 $('#fuZ').value=m?+b.s.toFixed(4):''
 $('#fuZ').title='s = 靶心 Z − 束腰 Z。当前为 '+b.n.toFixed(3)+' 倍瑞利长度'
 all('[data-stepz]').forEach(o=>{o.disabled=!m;o.setAttribute('aria-pressed',m&&Math.abs(b.n-Number(o.dataset.stepz))<1e-6)})
 all('#fuViews button').forEach((o,j)=>o.setAttribute('aria-pressed',j===fuView))
 $('#fuExplain').textContent=!m?'请检查稀化脉冲时序。':'入瞳 Y 每平移 +1 mm，光斑 Y '+(Math.abs(b.s)<1e-7?'不变':('移动 '+signed(-2*b.s)+' µm'))+'。束腰横移始终同向。'
 if(isTimeline()){
  $('#point h2').innerHTML=icon('target',18)+(beam!=='pp'&&p.link&&p.rp?'RP / MP 联动':'激光指向')
  movie.set(p,r);return
 }
 $('#fuLegend').innerHTML='<span>束腰 <b>'+b.w0.toFixed(1)+' µm</b></span><span>瑞利长度 <b>'+mm(b.zr)+'</b></span><span>靶面 <b>'+(m?signedFixed(b.n)+' zᵣ':'—')+'</b></span>'
 layoutBeam()
}
const signedFixed=v=>(v>0?'+':'')+v.toFixed(2)
function layoutBeam(){
 const d=lab.beamData,box=$('#fuLabels')
 box.hidden=hide||!d
 if(!d)return
 const w=space.clientWidth,h=space.clientHeight
 const track=lab.targetLocked,lock=$('#fuTargetLock'),scene=$('#fuScene'),pivot=$('#fuPivot')
 const [cx,cy]=lab.project(d.center.toArray())
 const scale=w*d.scale*lab.camera.zoom/(lab.camera.right-lab.camera.left)
 const state=track?(d.valid?'tracking':'pending'):'free'
 if(scene.dataset.tracking!==state){
   scene.dataset.tracking=state
   lock.setAttribute('aria-pressed',track)
   lock.querySelector('span').textContent=track?(d.valid?'已锁靶心':'等待靶心'):'锁定靶心'
   lock.title=track?'解除靶心跟踪（T）。右键或 Shift 拖动可平移并解锁。':'以锡靶为旋转和缩放中心（T）。切换 PP、RP、MP 保持观察方向和物理比例。'
 }
 // Keep the physical reference, projected pivot and ruler in the same frame.
 scene.dataset.target=d.valid?[-d.point.y,d.point.x,d.point.z-70].join(','):''
 scene.dataset.pivot=d.valid?[cx,cy].join(','):''
 scene.dataset.pixelsPerUm=scale
 scene.dataset.compression=d.ratio
 scene.dataset.beamBounds=d.bounds?.join(',')||''
 let key=$('#fuBeamKey')
 if(!key){
  key=document.createElement('div')
  key.id='fuBeamKey'
  key.innerHTML='<span>入射</span><span>靶后自由传播参考</span>'
  key.title='以靶心平面为界。虚线按移除锡靶后的高斯束延拓，未计算实际透过能量。沿光轴观察时前后重叠，拖动可从侧面查看。'
  $('#fuLegend').append(key)
 }
 key.hidden=!d.bounds
 key.style.setProperty('--beam',beams[d.id].color)
 pivot.hidden=hide||!track||!d.valid||fuView===2
 if(!pivot.hidden){pivot.style.left=cx+'px';pivot.style.top=cy+'px'}
 const narrow=w<=650
 const compactFull=narrow&&space.parentElement.classList.contains('big')
 const windowed=!!space.closest('.usingWindows')&&!space.parentElement.classList.contains('big')
 const docked=windowed&&space.parentElement.classList.contains('sideDocked')
 const top=narrow?106:Math.max(75,h*.19),bottom=h-(docked&&w<=700?126:compactFull?120:narrow?83:82)
 const occupied=[]
 const probes=[...document.querySelectorAll('#livePorts:not([hidden]) .probeLabel:not([hidden])')].map(el=>[parseFloat(el.style.left),parseFloat(el.style.top)])
 const a=d.labels.slice().sort((a,b)=>Number(a.type==='range')-Number(b.type==='range')).map(({point,side,type,text})=>{
  const [u,v,depth]=lab.project(point)
  const first=side==='top',y=first?top:bottom
  if(depth< -1||depth>1||u<0||u>w||v<0||v>h)return ''
  // At low scene heights the sensor IDs and toolbars take precedence.
  if(windowed&&h<355)return ''
  const half=Math.max(28,9+6*text.length),x=Math.max(half,Math.min(w-half,u))
  if(probes.some(([px,py])=>Math.abs(py-y)<29&&Math.abs(px-x)<half+20))return ''
  if(occupied.some(t=>t.y===y&&Math.abs(t.x-x)<t.half+half+3))return ''
  occupied.push({x,y,half})
  return '<div class="fuMark '+type+'" style="left:'+x+'px;top:'+y+'px">'+text+'</div><div class="fuLeader" style="left:'+u+'px;top:'+Math.min(v,y)+'px;height:'+Math.abs(v-y)+'px"></div>'
 }).join('')
 box.innerHTML=a
 const um=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000].filter(u=>u*scale<90).at(-1)||.01
 $('#ruler').textContent=fuView===0?'轴向压缩':um+' µm'
 $('#ruler').style.width=fuView===0?'auto':(scale*um)+'px'
 $('#ruler').classList.toggle('isNote',fuView===0)
}
function switchClock(ns){
 plasmaTab=ns
 $('#panelNav').hidden=ns;$('#nsPanels').hidden=!ns
 $('#view span').textContent=ns?'等离子体':'光锡交互'
 $('#play').innerHTML=icon('play',15)+(ns?'分时播放':'分步演示')
 all('#sections button').forEach((b,j)=>b.setAttribute('aria-pressed',ns?b.id==='enterNs':j===4))
}
function enterNs(){
 if(!lab)return
 const changed=!p.resolved&&!dataDesk?.blocked()
 if(changed)apply({...p,resolved:1})
 choose(3,true);focus(10)
 active=0
 lab.targetCamera=4;markDirection(-1)
 switchClock(true);apply(p);renderGuide(true)
 if(changed)notify('已启用分时模型，IF 已重算。取消勾选可恢复快速模型。')
}
$('#resolvedToggle').onchange=e=>apply({...p,resolved:+e.target.checked})
$('#enterNs').onclick=()=>{nsPanel=0;enterNs()}
function saveTrace(){save(traceCSV(trace(p,r)),'plasma.csv','text/csv')}
function nsReport(i=nsPanel){
 show('等离子体与带内发射 · 分时估算',reportNS(p,r,Math.max(phase,5),i),true)
 all('[data-nsreport]').forEach((b,j)=>b.onclick=()=>nsReport(j))
 $('#saveTrace').onclick=saveTrace
}
const milestones=()=>p.rp?[0,1,2,2.5,2.85,3,4]:[0,1,2,3,4]
function jump(v){
 stopSequence()
 active=v===2.85?1:0
 const name=v===1||v===2?'pp':v===2.5||v===2.85?'rp':v===3||v===4?'mp':null
 if(name){if(idx!==3)choose(3,true);syncBeam(name);apply(p)}
 setPhase(v)
}
function setPhase(v){
 const c=displayMeter.current.q.c
 const k=({0:'start',1:'pp',2.5:'rp',3:'mp',4:c.euv==null?'peak':'euv'})[v]
 if(k&&c.marks.some(m=>m[0]===k))movie.jump(k)
 else movie.go(phaseTime(p,v)*1000)
}
function stopSequence(){movie.stop()}
function selectPart(i){
 if(!points[i])return
 active=i
 const {key}=points[i]
 const j=stages.findIndex(a=>a[2].includes(key))
 if(j!==idx)choose(j,true)
 else mobile(0)
 const slider=$('#n-'+key)?.closest('.slider')
 all('.slider.picked').forEach(o=>o.classList.remove('picked'))
 if(slider){
  if(matchMedia('(max-width:820px)').matches)slider.scrollIntoView({block:'nearest'})
  slider.classList.add('picked')
  if(!axes.includes(key)){
   const wrap=$('#scrollFields')
   wrap.scrollTop+=slider.getBoundingClientRect().top-wrap.getBoundingClientRect().top-6
  }
 }
 renderGuide()
}
function renderGuide(fresh=false){
 if(fuOn()){renderBeam();return}
 const view=lab.view
 if(view<7)return
 points=nsOn()&&phase>=5?emissionNodes(p,r,phase):nodes(view,p,r,Math.min(4,phase))
 if(view===9){
  if(!$('#showCurtains').checked)points=points.filter(o=>o.key!=='trigger')
  if(['minimal','pure'].includes(display))points=points.filter(o=>o.key!=='rc')
 }
 if(active>=points.length)active=0
 if(fresh||points.length!==$('#keys').children.length){
   $('#keys').innerHTML=points.map(()=>'<button class="key"><b></b><span></span></button>').join('')
   $('#leaders svg').innerHTML=points.map(()=>'<path/><circle r="3"/>').join('')
   all('.key').forEach((b,i)=>b.onclick=()=>selectPart(i))
 }
 all('.key').forEach((b,j)=>{
   b.firstChild.textContent=points[j].name
   b.lastChild.textContent=points[j].value
   b.setAttribute('aria-pressed',j===active)
 })
 const a=points[active]
 $('#partName').textContent=a.name
 $('#explain').textContent=a.info
 $('#citation').textContent='依据 S'+a.ids.join(' · S')
 $('#citation').onclick=()=>show(a.name+' · 公开依据','<p>'+a.info+'</p>'+a.ids.map(i=>{
    const [kind,name,url,desc]=sources[i-1]
    return '<h3>S'+i+'　'+kind+'</h3><a href="'+url+'" target="_blank" rel="noreferrer">'+name+' ↗</a><p>'+desc+'</p>'
 }).join('')+'<p class="foot">采用公开实施例组合。结构比例、标称增益和靶片动力学参数均为示例。</p>')
 if(view===9&&movie.state){chamberStatus(movie.state);positionGuide();return}
 if(view===10&&phase>=5){
  const f=instant(p,r,phase)
  $('.legend').textContent='Tₑ '+f.Te.toFixed(1)+' eV　·　Z̄ '+f.Z.toFixed(1)+'　·　EUV '+f.euvMW.toFixed(3)+' MW'
  $('.hint').textContent=movie.state.stage+'　/　MP +'+val(movie.state.dt,2)+' ns'
  positionGuide();return
 }
 if(view===10){
  const shape=morphology(p.tin,r.expansion,phaseTime(p,phase)),R=shape.radius
  const readings=[
    '下落 '+cal['drop.speed']+' m/s　·　滴距 '+val(r.pitch/1000,2)+' mm',
    '预光偏心 '+val(r.ppDelta,1)+' µm　·　到靶 '+val(r.ppMJ,2)+' mJ',
    '靶径 '+val(2*R,1)+' µm　·　倾角 '+val(p.delay?r.tiltDeg:0,1)+'°　·　厚度 '+val(shape.thickness,2)+' µm',
    '靶径 '+val(2*r.radius,1)+' µm　·　截获 '+val(r.captured*1000,1)+' mJ',
    '带内 '+val(r.plasma,1)+' W　·　IF '+val(r.ifW,1)+' W']
  const a=milestones(),i=a.findLastIndex(t=>t<=phase)
  $('.legend').textContent=a[i]===2.85?'横向 σ '+val(cloudAt(p,r,phaseTime(p,phase)).cloudSigma,1)+' µm　·　距主光 '+Math.round((p.delay-phaseTime(p,phase))*1000)+' ns':a[i]===2.5?(r.rpValid?'RP 截获 '+val(r.rpCaptured,2)+' mJ　·　距主光 '+Math.round((p.delay-phaseTime(p,phase))*1000)+' ns':pulseLabel(p,r)):phase>=3&&phase<4&&p.rp?'残片耦合 '+val(100*r.coldCoupling,1)+'%　·　云耦合 '+val(100*r.cloudCoupling,1)+'%':readings[Math.floor(phase)]
 }
 $('.hint').textContent=({7:'MOPA　/　双种子 · 四级放大',8:'BTS　/　FFA　·　共路与分束',9:'LPP　/　光幕触发与集光',11:'13.5 nm　/　等效锡膜 · 36 分区',10:phase<1?'预光到达前':phase===4?'脉冲后 · 辐射示意':'预光后 '+phaseTime(p,phase).toFixed(3)+' µs　·　'+(p.rp&&phase>=2.5&&phase<3?(phase>=2.85?'稀化云':'稀化脉冲'):steps[Math.floor(phase)])})[view]
 positionGuide()
}
const pathMarks=document.createElement('div')
pathMarks.id='lifeMarks'
pathMarks.innerHTML='<div><span>轴心偏差</span>'+['pp','rp','mp'].map(id=>'<button data-life="'+id+'"><b>'+id.toUpperCase()+'</b><span></span></button>').join('')+'</div>'
space.after(pathMarks)
const pulseLines=['#007975','#7342a0','#b24308']
pathMarks.onclick=e=>{
 const id=e.target.closest('[data-life]')?.dataset.life
 if(id)movie.jump(id)
}
const roomButton=$('#zoomChamber')
$('#label').before(roomButton)
roomButton.onclick=()=>{if(lab.view===9)desk.toggleTarget()}
function positionEvents(){
 pathMarks.hidden=lab.view!==9||hide||!$('#rayInside').checked||$('#light').getAttribute('aria-pressed')!=='true'||space.dataset.sourceAnchor==='true'
 if(pathMarks.hidden)return
 const marks=lab.shotMarks
 for(const [i,b] of all('[data-life]').entries()){
   const a=marks[i]
   if(!a?.enabled){b.hidden=true;continue}
   b.hidden=false
   const on=a.id===movie.state?.id
   b.style.color=pulseLines[i]
   b.setAttribute('aria-pressed',on)
   b.querySelector('span').textContent=val(a.offset,1)+' µm'
   b.title='模型 · '+a.id.toUpperCase()+' 轴心相对靶心　X '+signed(a.dx,1)+' µm　Y '+signed(a.dy,1)+' µm　·　'+val(a.t,2)+' ns'
 }
 pathMarks.lastElementChild.hidden=!marks.some(a=>a?.enabled)
}
function positionGuide(){
 if(lab.view===9){
   const scale=space.clientWidth*chamberScale*lab.camera.zoom/(lab.camera.right-lab.camera.left)
   const um=[5,10,20,50,100,200,500,1000,2000,5000].filter(x=>x*scale<=92).at(-1)||5
   $('#ruler').hidden=hide||space.clientHeight<395
   $('#ruler').textContent=um>=1000?um/1000+' mm':um+' µm'
   $('#ruler').style.width=(um*scale)+'px'
   $('#ruler').title='打靶区局部比例尺'
 }
 if(lab.view===10){
   const zoom=space.clientWidth*.0125*lab.camera.zoom/(lab.camera.right-lab.camera.left)
   const um=zoom>3?20:zoom>1.4?50:100
   $('#ruler').textContent=um+' µm';$('#ruler').style.width=(um*zoom)+'px'
 }
 positionEvents()
 $('#leaders').hidden=hide
 if(hide)return
 const w=space.clientWidth,h=space.clientHeight,n=points.length/2,tall=h>435
 const keys=all('.key'),paths=all('#leaders path'),dots=all('#leaders circle')
 const leftKeys=['tin','trigger','rc'],rightKeys=['delay','gas','err']
 const columns=[leftKeys,rightKeys].map(col=>col.filter(key=>points.some(pt=>pt.key===key)))
 keys.forEach((b,i)=>{
   const chamber=lab.view===9
   const anchor=points[i].point.slice()
   if(chamber&&['tin','trigger','err'].includes(points[i].key))anchor[0]-=70*chamberScale
   let [x,y,z]=lab.project(anchor)
   const side=chamber?rightKeys.includes(points[i].key):i>=n
   const cx=chamber?w*(side?.885:.115):lab.view===11?w*(i%2?.803:.197):n===1?w*(i?.74:.26):w*((i%n)+.55)/(n+.1)
   const col=columns[+side],row=col.indexOf(points[i].key)
   const cy=chamber?h*.5+(row-(col.length-1)/2)*Math.max(43,Math.min(76,(h-171)/2)):side?h-(lab.view===11&&w<850?116:tall?99:80):(tall?108:85)
   const lineY=lab.view===9?cy:cy+(side?-1:1)*b.offsetHeight/2
   const off=x<0||y<0||x>w||y>h||z>1||z< -1
   if(lab.view===10){
     const distance=Math.hypot(cx-x,lineY-y)
     if(distance>16){x+=(cx-x)*12/distance;y+=(lineY-y)*12/distance}
   }
   b.style.left=cx+'px';b.style.top=cy+'px'
   paths[i].setAttribute('d',off?'':lab.view===9?('M'+cx+','+cy+' L'+x+','+y):('M'+cx+','+lineY+' L'+cx+','+(lineY+(y-lineY)*.36)+' L'+x+','+y))
   dots[i].style.display=off||lab.view===10?'none':''
   dots[i].setAttribute('cx',x);dots[i].setAttribute('cy',y)
 })
}

function focus(i){
 if(!lab)return
 observer?.leave(false)
 if(nsOn())switchClock(false)
 roomButton.hidden=i!==9
 pathMarks.hidden=i!==9
 const wasFu=fuOn()
 if(playing)$('#play').click()
 if(i===9&&$('#cutaway').getAttribute('aria-pressed')==='false')$('#cutaway').click()
 active=0
 if(beam!=='mp'){syncBeam('mp');apply(p)}
 const fine=i>=7
 all('.slider.picked').forEach(o=>o.classList.remove('picked'))
 $('#direction').hidden=$('#ruler').hidden=i!==10
 markDirection(0)
 $('#guide').hidden=$('#leaders').hidden=!fine
 $('#tags').style.display=fine?'none':''
 $('article').classList.toggle('study',fine)
 explainShot(i===9||i===10)
 $('main').classList.toggle('sharedShot',i===9||i===10)
 $('#play').hidden=fine
 $('#age').hidden=i!==11
 $('#light').hidden=i===11
 $('#cutaway').hidden=fine&&i!==9
 syncFu(i===12)
 $('#ruler').removeAttribute('title');$('#ruler').classList.remove('isNote')
 if(i===12){
   $('#leaders').hidden=true;$('#ruler').hidden=false
   $('.scene').dataset.view=i
   all('#sections button').forEach(b=>b.setAttribute('aria-pressed',b.id==='enterFu'))
   $('#view span').textContent='FocusUp'
   lab.resize();lab.setFocusUp(beam,fuView,true)
   setPanel(4);apply(p);return
 }
 setPanel(i===11?3:i===10?4:i===7||i===8?1:[9,-1,3].includes(i)?5:0)
 $('.legend').innerHTML=fine?(i===9?'<span>检测光幕</span><span class="euvKey">EUV 光路</span>':'<span>主脉冲</span><span>预脉冲</span>'):'<span>主光</span><span class="ppKey">预光</span><span class="euvKey">EUV 光路</span>'
 if(i===11)$('.legend').innerHTML='<b class="heatkey">损失 0%</b><i class="heat"></i><b class="heatkey">100%</b>'
 if(i===11&&['minimal','pure'].includes(display))$('.legend').textContent='集光镜已隐藏 · 切换结构或半透明查看'
 $('.scene').dataset.view=i
 all('#sections button').forEach((b,j)=>b.setAttribute('aria-pressed',pages[j]===i||j===0&&!fine))
 lab.resize();lab.focus(i);if(wasFu)apply(p);else renderOutputs()
 if(i===10||i===9)movie.repaint()
 if(fine)renderGuide(true)
 else $('.hint').textContent='LPP　/　13.5 nm　/　0.33 NA'
 $('#play').innerHTML=icon('play',15)+(i===10?'分步演示':'光路演示')
 $('#view span').textContent=i===-1?'全系统视图':i===6?'靶面近景':fine?names[pages.indexOf(i)]:label(i)

}
$('#near').onclick=()=>lab?.view===10||fuOn()?compare():focus(lab?.view===6?-1:6)
function toggle(el,callback){
 $(el).onclick=e=>{const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);callback(on)}
}
function setup(){
 try{
  lab=laboratory(space)
  lab.set(p,r);lab.render();$('#load').hidden=true
 }catch(e){
  console.error(e);$('#load').innerHTML='当前浏览器无法启动 WebGL 2。参数与诊断仍可使用。<br><button onclick="location.reload()">重新加载</button>'
  $('#tags').hidden=true;$('#tags').style.display='none';all('.tools button,#play,#view,#near,#sections button').forEach(b=>b.disabled=true);return
 }
 toggle('#label',on=>{hide=!on;tagsLayout()})
 toggle('#cutaway',on=>lab.shell=!on)
 toggle('#light',on=>{lab.rays=on;layers.masterChanged(on);if(fuOn())renderBeam()})
 observer=comparison({meter:displayMeter,read:()=>({p,r}),show,save,lab:()=>lab,movie,view:()=>fuView,setView:setLens,pulse:()=>beam})
 const orientation=axisDock(space,lab,{
   pick:e=>{
    const i=lab.pick(e.offsetX,e.offsetY)
    if(i!==-1){choose(i);if(i!==2)revealModule()}
   },
   manual:()=>{if(lab.view===10){lab.release();markDirection(-1)}},
   reset:()=>{
    if(observer.id){observer.reset();return}
    if(nsOn()){lab.targetCamera=4;markDirection(-1)}
    else{lab.resetView();if(lab.view===10)markDirection(0)}
   }
 })
 lab.onframe=()=>{tagsLayout();orientation.draw();observer.draw();desk.syncCameras()}
 $('#plus').onclick=()=>lab.zoom(1.25)
 $('#minus').onclick=()=>lab.zoom(.8)
 $('#play').onclick=()=>{
  playing=!playing;lab.run(playing);$('#play').innerHTML=icon(playing?'pause':'play',15)+(playing?'暂停演示':'光路演示')
  if(playing)notify('慢放示意 · 非真实时间尺度')
 }
 $('#expand').onclick=()=>{
  const big=$('.scene').classList.toggle('big')
  orientation.place()
  $('#expand').innerHTML=icon(big?'shrink':'expand')
  $('#expand').title=big?'退出展开':'展开视图'
  $('#expand').setAttribute('aria-label',$('#expand').title)
 }
 space.ondblclick=e=>{const i=lab.pick(e.offsetX,e.offsetY);if(i!==-1)focus(i)}
 space.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#load').hidden=false;$('#load').innerHTML='图形上下文已中断，调参仍可用。请先导出工况，再重新加载。'})
 space.addEventListener('webglcontextrestored',()=>{$('#load').hidden=true;lab.render()})
}
const dialog=$('dialog'),content=$('#content')
function show(name,html,wide=false){
 movie.stop()
 $('#dialogTitle').textContent=name
 content.innerHTML=html;dialog.classList.toggle('wide',wide)
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0;$('#close').focus({preventScroll:true})
}
function options(title,items){
 show(title,items.map(([ic,name,text])=>'<button class="option">'+icon(ic,20)+'<span>'+name+(text?'<small>'+text+'</small>':'')+'</span>'+icon('right',16)+'</button>').join(''))
 all('.option').forEach((b,i)=>b.onclick=()=>{dialog.close();items[i][3]()})
}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}}
document.addEventListener('keydown',e=>{if(!dialog.open&&e.key==='Escape'&&$('.scene').classList.contains('big'))$('#expand').click()})
$('#home').onclick=()=>{focus(-1);mobile(0)}
$('#view').onclick=()=>options('视图定位',[['cube','全系统视图','旋转与缩放复位，保留所有参数',()=>focus(-1)],...stages.map(([name,k],j)=>['focus',id(j)+'　'+name,k,()=>{choose(j);focus(j)}]),['target','靶面近景','放大焦斑、锡靶和偏离标称轴的光路',()=>focus(6)]])
$('#scenarios').onclick=()=>options('切换工况 · 替换全部参数',experiments.map(([name,hint,q,i,v])=>['layers',name,hint,()=>{if(v===12){openFu(q);return}p={...defaults,...q};if(q.resolved){nsPanel=q.ppX?3:q.opacity?2:0;enterNs();movie.jump('euv');notify('已载入'+name);return}choose(i,true);if(v){focus(v);if(v===10&&q.rp){observe('rp');notify('已载入'+name);return}
 if(v===10){setPhase(q.ppSeed?2.99:2.85);if(q.ppSeed)setPanel(2)}selectPart(({7:2,8:0,9:2,10:1,11:0})[v])}notify('已载入'+name)}]).concat([['up','载入本地工况','仅接收 EUV Lab 导出的 JSON',()=>$('#file').click()]]))
$('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
  if(f.size>1024*1024)throw new Error('工况文件不可超过 1 MB')
  const text=await f.text(),q=parseFile(text);apply(q);if(lab&&opticsKeys.some(k=>q[k]!==defaults[k]))openFu();else if(q.resolved&&lab)enterNs();notify(JSON.parse(text).version!==VERSION?'已按新版模型迁移输入并重算，数值可能变化':'已载入并重新计算')
 }catch(err){notify(err.message)}finally{e.target.value=''}
}
function save(data,name,type){
 const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}))
 const a=document.createElement('a');a.href=url;a.download='EUV-Lab-'+name;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2500)
}
$('#export').onclick=()=>options('导出当前工况',[
 ['json','可回放工况 · JSON','含模型版本、全部参数、输出与单位',()=>save(JSON.stringify(snapshot(p),null,2),'case.json','application/json')],
 ['csv','计算结果 · CSV','输入与输出，可供电子表格或本地脚本分析',()=>save(csv(p),'data.csv','text/csv')],
 ['png','四路诊断图 · PNG','固定色标，包含物理刻度与工况摘要',()=>{
   const a=document.createElement('canvas');a.width=1980;a.height=1510
   const ctx=a.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,a.width,a.height)
   ctx.fillStyle='#182637';ctx.font='26px sans-serif'
   ctx.fillText('EUV Lab  v'+VERSION+'   /   模拟诊断    IF '+val(r.ifW)+' W    X '+(-p.y)+' µrad    Y '+p.x+' µrad    剂量 '+val(r.dose)+' mJ/cm²    PP '+(-p.ppY)+' / '+p.ppX+' µm    RP '+(r.rpValid?val(effectiveRP(p,r),2)+' mJ · '+p.rpLead+' ns':'关闭'),40,48)
   cameras.forEach(([name],i)=>{
    const c=document.createElement('canvas');c.style.width='940px';document.body.append(c);paint(c,i,p,r,true);c.remove()
    const x=35+i%2*970,y=110+Math.floor(i/2)*696
    ctx.fillText(name,x,y);ctx.drawImage(c,x,y+14)
   })
   a.toBlob(b=>save(b,'sensors.png'))
 }],
 ['csv','污染趋势 · CSV','固定工况下，从 0 到当前小时数。0 h 时以 24 h 演示。',()=>{
  const series=history({...p,hours:p.hours||24},r)
  save('\uFEFFtime_h,tin_nm,reflectance_ratio,IF_W,dose_mJ_cm2\r\n'+series.map(o=>Object.values(o).join(',')).join('\r\n'),'aging.csv','text/csv')
 }],
 ['csv','等离子体分时 · CSV','主光、吸收、温度、电荷和带内发射，按分时模型计算',saveTrace],
 ['csv','FocusUp 对焦扫描 · CSV',beam.toUpperCase()+' · 从腰前至腰后，各两倍瑞利长度',saveFocus],
 ['download','下载离线版 · HTML','内置三维场景和计算，默认打开 FocusUp 示例。当前参数可另存为 JSON。',()=>save((isTimeline()?__OFFLINE_HEAD__.replace('<body data-open-focus>',document.body.hasAttribute('data-live')?'<body data-open-focus data-timeline data-live>':'<body data-open-focus data-timeline>'):__OFFLINE_HEAD__)+embeddedCode+__OFFLINE_TAIL__,isTimeline()?'Timeline.html':'FocusUp.html','text/html;charset=utf-8')]
])
function table(items=metrics,base=reference,comparison='基准'){
 const convert=o=>({...o,...chamberOutput(o)})
 const current=convert(r);base=convert(base)
 const format=(v,k,f)=>((k.startsWith('rp')&&!v.rpValid)||(['ppCx','ppCy'].includes(k)&&!v.ppMJ)||(['mpDepth','mpDistance'].includes(k)&&!v.flat)||(['sx','sy'].includes(k)&&!v.plasma)||(['ix','iy','ifWidth'].includes(k)&&!v.beforeIF))?'—':val(v[k]*f)
 return '<table><thead><tr><th>指标</th><th>'+comparison+'</th><th>当前</th></tr></thead><tbody>'+items.map(([name,k,unit,f])=>'<tr><td>'+name+' <small>'+unit+'</small></td><td>'+format(base,k,f)+'</td><td>' +format(current,k,f)+'</td></tr>').join('')+'</tbody></table>'
}
const nsMetrics=[['有效能量密度','fluence','J/cm²',1],['带内峰时刻','timePeak','ns',1],['峰时电子温度','peakTe','eV',1],['峰时平均电荷代理','meanCharge','',1],['峰时电子密度','peakNe','m⁻³',1],['峰时带内光学厚度','peakTau','',1],['主光吸收率','absorbedFraction','%',100],['总辐射','radiatedJ','mJ',1000],['带内 4π','band4J','mJ',1000],['带内 2π','band2J','mJ',1000],['接收锥 / 2π','angularAcceptance','%',100],['同输入快速 CE','ceQuick','%',100]]
$('#details').onclick=()=>{
 const items=p.resolved?[...nsMetrics,...metrics]:metrics
 const t=p.resolved?table(items,timedBase,'分时基准'):table(items)
 show('全链路指标',`<section id="metricList">
  <div class="metricSearch"><input type="search" aria-label="筛选指标" placeholder="搜索指标或单位，如 IF、功率、µm">
   <label><input type="checkbox"> 仅看变化</label><span role="status"></span><button class="link accent">清除</button></div>
  <div class="metricRows">${t}<p hidden>没有符合条件的指标。请修改关键词或清除筛选。</p></div>
  <div>13.5 nm · 2% 全带宽。功率为平均值，瑞利尺度为几何参考。无光时仍可计算几何重叠。按显示精度比较。</div>
 </section>`,true)
 const filter=$('.metricSearch input'),toggle=$('.metricSearch [type=checkbox]'),rows=all('.metricRows tbody tr')
 function update(){
  const word=filter.value.toLowerCase().replace(/μ/g,'µ').trim()
  let n=0
  for(const row of rows){
   const [name,a,b]=row.cells
   const changed=a.textContent!==b.textContent
   row.hidden=(toggle.checked&&!changed)||!name.textContent.toLowerCase().replace(/μ/g,'µ').includes(word)
   row.classList.toggle('different',changed)
   if(!row.hidden)n++
  }
  $('.metricRows').scrollTop=0;$('.metricRows p').hidden=n>0
  $('.metricSearch span').textContent=n+' / '+rows.length+' 项'
 }
 filter.oninput=toggle.onchange=update
 $('.metricSearch button').onclick=()=>{filter.value='';toggle.checked=false;update();filter.focus()}
 update();filter.focus()
}
const paths=[
 ['seedW','preW','ampW','ppAmp','ppMJ','drive','radius','intensity','ce','plasma'],
 ['preW','pa1','pa2','pa3','ampW','ppAmp','ppMJ','drive','ce','plasma'],
 ['axis','walk','pupilX','pupil','transmission','beamRadius','bx','by','waist','ppDelta','delta','overlap','ce','plasma','through'],
 ['ppMJ','ppDelta','ux','uy','uz','expansion','radialSpeed','sheet','rim','ligaments','fragments','tiltDeg','advance','radius','minor','thickness','tx','ty','rpTime','rpDx','rpDy','rpCaptured','cloudMass','cloudDensity','mpDx','mpDy','mpDepth','delta','overlap','coldCoupling','cloudCoupling','coupling','captured','ce','plasma','through'],
 ['plasma','tinFeed','deposition','filmNm','rcEffective','collect','beforeIF','through','cleanIF','ifLost'],
 ['ifW','illum','reflected','wafer','dose','cd']
]
$('#pointDetails').onclick=()=>{
 if(fuOn())return showFocus()
 if(nsOn())return nsReport()
 if(lab?.view===10)return compare()
 const {zero,difference}=comparePointing(p,r)
 const chain=['axis','ppDelta','bx','by','delta','overlap','coupling','ce','plasma','sx','sy','ix','iy','through','ifW','mj','dose']
 const state='主光指令 X '+(-p.y)+' µrad、Y '+p.x+' µrad，共路另加水平 '+val(r.axis)+' µrad。按 ' +cal['ffa.focal']+' mm 焦距，靶面坐标为 ('+val(-r.by)+', '+val(r.bx)+') µm。锡靶中心为 ('+val(-r.ty)+', '+val(r.tx)+') µm。'
 const transfer=r.drive?'焦斑与锡靶的重叠影响带内发光。发光质心经集光镜倒像，偏离光阑中心会改变孔径透过率。':'主激光已关闭。此时只显示几何瞄准关系，光学输出为零。'
 const sum='相对零指向，IF 功率变化 '+signed(difference.ifW)+' W，晶圆剂量变化 '+signed(difference.dose)+' mJ/cm²。'
 show('激光指向与下游影响','<p class="guide">'+state+'</p><p>'+transfer+sum+'</p><p>对照组仅将 X、Y 角度设为零，共指向时同时移动 RP 与 MP。靶心移动时，指向归零和对准靶心会得到不同结果。</p>'+table(chain.map(byKey),zero,'零指向')+'<p class="foot">主光角度在末级聚焦组件处定义，预光偏心由跟踪残差、共路折镜和触发偏差共同决定。角度为光束偏角。无光时不显示对应质心，孔径透过率仅为几何估算。</p>')
}
$('#flow').onclick=()=>{
 const keys=idx===5?paths[5]:[...paths[idx],'ifW','wafer','dose']
 const diff=changed().map(k=>controlName(k)+' '+(axisSign(k)*defaults[k])+' → '+(axisSign(k)*p[k])+' '+(specs[k]?.[1]||''))
 const desc=diff.length?diff.join('，'):'当前为基准工况。调参后可逐级核对变化。'
 show(label(idx)+' · 影响链路','<p class="guide">'+desc+'</p><p>'+hints[idx][1]+'</p>'+table(keys.map(byKey))+
 '<p class="foot">同时改变多项时，此表显示合成影响。要隔离单项作用，请先重置，再修改一个参数。</p>')
}
$('#info').onclick=()=>{
 show(id(idx)+'　'+label(idx)+' · '+stages[idx][1],'<p>'+hints[idx][0]+'</p><h3>本组关系</h3><p>'+hints[idx][1]+'</p><p>依据见 '+hints[idx][2]+'</p><div class="tabrow"><button id="here" class="active">聚焦部件</button><button id="via">查看资料</button></div>'+table(paths[idx].map(byKey)))
 $('#here').disabled=!lab;$('#here').onclick=()=>{dialog.close();focus(idx)};$('#via').onclick=()=>docs(2)
}
function camSummary(i){
 return [
  '光斑半径 '+val(r.waist)+' µm　中心 ('+val(-r.by)+', '+val(r.bx)+') µm',
  (p.rp?'紫色虚线为稀化云 2σ　':'')+'靶径 '+val(r.radius*2)+' µm　偏心 '+val(r.delta)+' µm　重叠 '+val(r.overlap*100)+'%',
  '带内 '+val(r.plasma)+' W'+(r.plasma?'　质心 ('+val(-r.sy)+', '+val(r.sx)+') µm':''),
  '孔后 '+val(r.ifW)+' W'+(r.beforeIF?'　孔前中心 ('+val(-r.iy)+', '+val(r.ix)+') mm':'')
 ][i]
}
function openMeters(initial){
 stopSequence()
 instruments({show,save,initial,read:()=>({p,r}),edit,beam:fuOn()?beam:'mp'})
}
$('#metrology').onclick=openMeters
function gallery(i=-1){
 const tabs=['四图对照',...cameras.map(c=>c[0])].map((s,k)=>'<button data-s="'+(k-1)+'" aria-pressed="'+(k-1===i)+'">'+s+'</button>').join('')
 const head='<div class="snapHead"><div class="miSelect">'+tabs+'</div><button class="link accent" id="meterJump">腔内量测　↗</button></div>'
 const allPlots=i===-1
 const grid=allPlots?'<div class="snapGrid">'+cameras.map(([name,,span,unit],j)=>
  '<button data-s="'+j+'"><div class="snapCaption"><b>'+name+'</b><span>视场 '+span+' '+unit+'</span>'+icon('enlarge',15)+'</div><canvas aria-label="'+name+'"></canvas></button>').join('')+'</div>':detail()
 function detail(){
  const cam=cameras[i],dark=[!r.drive,false,!r.plasma,!r.ifW][i]
  return '<div class="snapSingle"><canvas aria-label="'+cam[0]+'"></canvas><div><b>'+cam[0]+'</b><h3>'+camSummary(i)+'</h3><p>'+(dark?'当前通道无光信号。':'')+cam[4]+'</p><p>水平视场　'+cam[2]+' '+cam[3]+'</p><div class="scale">0 <i style="background:'+gradient(i)+'"></i> 1</div><p>'+(i===1?'相对背光':'基准峰值 · γ 0.45')+'</p><button data-s="-1" class="sub">'+icon('shrink',14)+'返回四图</button></div></div>'
 }
 show('传感器诊断 · 模拟图像','<section id="snapshots">'+head+grid+'<div>固定色标 · 等效参考面。EUV 源像采用高斯矩近似，查看不同观测方向的投影请打开腔内量测。</div></section>',true)
 $('#meterJump').onclick=()=>{dispose();openMeters()}
 const plots=all('#snapshots canvas')
 const render=()=>plots.forEach((c,j)=>{if(c.isConnected&&c.clientWidth)paint(c,allPlots?j:i,p,r,'reference')})
 if(allPlots)$('#snapshots').classList.add('overview')
 render()
 const ro=new ResizeObserver(render)
 ro.observe($('#snapshots'))
 const dispose=()=>{ro.disconnect();dialog.removeEventListener('close',dispose)}
 dialog.addEventListener('close',dispose,{once:true})
 all('#snapshots [data-s]').forEach(b=>b.onclick=()=>{
  const next=+b.dataset.s
  if(i===next)return
  dispose();gallery(next)
  $('.snapHead [data-s="'+next+'"]').focus({preventScroll:true})
 })
}
$('#diagnose').onclick=()=>gallery()
$('#openAll').onclick=()=>fuOn()?(fuPanel===3?timing():fuPanel===1?compare():showFocus(fuPanel===2?2:1)):nsOn()?nsReport():panel===5?detailedTimeline():panel?report(panel):gallery()
$('#audit').onclick=()=>auditPage(show,save,p,r,0,lab?q=>{
 if(dataDesk?.blocked()){notify('请先点击“以此仿真”');return}
 dialog.close();p=q;nsPanel=2;enterNs()
 notify('已载入 S42 对照 · '+r.fluence.toFixed(0)+' J/cm²')
}:null)
$('#report').onclick=()=>fuOn()?showFocus():nsOn()?nsReport():report(panel>=4?1:panel||1)
function report(i){
 if(i===4)return compare()
 const keys=[[],['seedW','preW','ampW','drive','ce','plasma','incident','collect','beforeIF','through','ifW','mj','photons','ifWidth','illum','reflected','wafer','dose','scanStep','waferEfficiency'],
 ['tinFeed','dropNg','ppMJ','expansion','radialSpeed','capTime','peakTime','weber','radius','minor','thickness','rimDiameter','sheet','cloudMass','residual','coreThickness','rim','ligaments','fragments','tiltDeg','delta','overlap','captured','plasma'],
 ['tinFeed','mobilized','toMirror','deposition','minNm','maxNm','filmNm','rcEffective','retention','cleanIF','ifW','ifLost','cleanDose','dose','doseLost']]
 const text=['','分段条形表示相对上一级的功率比例。IF 采用 13.5 nm、2% 带宽。孔前像宽度取等效高斯半高全宽。CE 以入射主光为分母。几何重叠不等于等离子体吸收率。无脉冲稳定性实测输入。','此处按主光到达时刻计算。液环和碎滴分配是等效估算，默认滴径与形变 Weber 数低于 S25 的实验范围，主体含中心残留。初始质量按液态锡密度估算。参考 S24–S27。','横轴是假设保持当前工况不变的累计运行时间，每次调参重新计算。洁净镜对照只扣除锡膜影响。沉积和清洗速率未标定，不能据此安排维护。参考 S28、S29、S32。']
 const nav='<div class="tabrow">'+panels.slice(1).map((t,j)=>'<button data-report="'+(j+1)+'" class="'+(i===j+1?'active':'')+'">'+t+'</button>').join('')+'</div>'
 show('关键输出 · 开环估算',nav+(i===1?'':summary(p,r))+'<div class="chartReport">'+readings(i,p,r)+'</div><p>'+text[i]+'</p>'+table(keys[i].map(byKey)),true)
 all('[data-report]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.report
  report(+id);$('[data-report="'+id+'"]')?.focus({preventScroll:true})
 })
}
all('.tile').forEach((b,i)=>b.onclick=()=>gallery(i))
function docs(n=0){
 const tabs='<div class="tabrow">'+['使用指南','模型边界','参考资料'].map((s,j)=>'<button data-doc="'+j+'" class="'+(n===j?'active':'')+'">'+s+'</button>').join('')+'</div>'
 const tutorial='<h3>量测详情</h3><p>点击 SCAM、PCAM、EPD 标题旁的放大按钮，在同一时刻核对靶影、发光和波形。选择固定参考后移动时间轴查看差值。分箱表可用上下键逐行定位。按 Esc 返回主屏，保留所选时刻。关于视线与设备布局，在参考资料中查找 S46、S57、S60 或 S72。</p><h3>全链对照与接收功率</h3><p>在“全链对照”里设当前为 A，再调参或预览单参试验。查看 B 相对 A 的 IF 差额与剂量，点表中模块定位。保存 A/B 可复现两组仿真参数，在 EPD 视角下还会保存探头布局、几何和相对 MP 时刻。</p><p>从三维编号或波形左侧点 E1 等通道，检查接收方向、视场和模拟贡献。可分区高亮，拖动左侧接收功率曲线或下方方向强度波形。几何设置只影响接收估算。再次点编号或按 Esc 返回。</p><h3>单发时间轴与光路筛选</h3><p>在 FocusUp 选择“时间轴”，播放或拖动，从 PP 前到 MP 后对照两机位。读数以 PP 为零，分段慢放会延长最后的纳秒阶段。选择“纯净”隐藏硬件，保留锡滴、锡靶和等离子体，光路默认只开腔内。“极简”保留主要光学件，两种模式均隐藏传感器机身。点“图层”分别选择光路、观测视线、编号或单个通道。关闭观测辅助不改变仪器读数。查看完整跨段路径请切到全系统。按 Y 沿 +Y 看入剖面，+Z 向右，锡滴向下。</p><h3>坐标和脉冲联动</h3><p>+X 顺着锡滴下落，+Y 为沿 +Z 端看向靶心时的右方，+Z 从 PF 指向 IF。同束双峰共用指向、入瞳、调焦和可用总能量。双色共指向保留各自焦面与按提前量计算的标称位置。独立支路可分别瞄准。调节 PP → MP 滑杆，点光轴间距或双 SCAM 看三维位置与两路靶影。按滴速联动移动预光标称位置，固定焦点保留 140 µm 标称间距。</p><h3>锁定锡靶</h3><p>FocusUp 中选择锡靶微距或靶面正视，点锁定靶心或按 T。滚轮缩放，拖动旋转。切换 PP、RP、MP 时保留角度和倍率。右键或 Shift 拖动平移可退出跟踪。全屏中可直接切换脉冲。</p><h3>腔内量测</h3><p>从上方打开量测，选择阴影、发光或带内能量。拖动左图旋转布置，点编号切换视线。调节下方指向将同步修改主工况。切换布置只改变观测方式。</p><h3>三维视角</h3><p>点 X、Y、Z 分别从滴流下游、横向正端及 IF 一侧观察，再点同一轴切到反向。点“绕轴”选择旋转轴，拖动画面或输入角度旋转。选择“自由”可恢复自由旋转。视角复位仅还原当前镜头。</p><p>点击画布后，可按 X、Y、Z 回正，Shift 加轴键看反面。方向键每次转 5°，Shift 加方向键转 15°。按 Home 恢复当前视角。</p><h3>FocusUp 微观对焦</h3><p>在工况下拉菜单中选择 FocusUp 微观对焦。选择 PP、RP 或 MP，拖动轴向滑杆，切换腰前、腰处、腰后。调节入瞳 Y，观察腰前后反向移动。再把入瞳归零，拖动右侧瞄准盘，比较束腰横移。双击数值可精确输入。锡靶微距显示局部光路和靶片。靶面正视时，空心点为入瞳归零的光斑中心，实心点为当前落点。过靶心平面后的虚线按无靶传播延拓，不代表实际透过能量。</p><h3>从主光到 EUV</h3><p>工况菜单里选择等离子体演化。从主光峰值切到 EUV 峰值，比较吸收和带内功率。拖动时间条观察迎光层与发射区。点击能量分配、带内光谱或角分布，再放大查看物理假设。切换视图保留分时模型，右侧显示相同输入的快速 IF。取消勾选即可恢复快速计算。</p><h3>腔体内部</h3><p>细线是入射光轴，灰虚线是靶心轨迹。点击 PP、RP、MP 查看对应的轴心偏差。点“打靶区”打开独立窗口，拖动标题栏或停靠到边缘，拖动内部旋转，滚轮缩放。轨迹与残影可以分别开关。点表头切换靶心和落点坐标，点行定位到对应脉冲。实心为轴线相交，空心为轴线偏出，偏出时光束仍可能截获。关闭“等比滴距”只压缩邻滴间距。束腰和靶后延拓在 FocusUp 查看。</p><h3>腔内三脉冲</h3><p>打开光锡交互，在右侧选择预光、稀化或主光调节落点。勾选稀化脉冲后，先看 RP 到达时的截获，再沿时间条观察云展开。落点对照可隔离各束光的影响。稀化至主光间隔须大于 0 且短于预光至主光间隔。</p><h3>结构、半透明与极简</h3><p>切换显示模式不会改变工况。半透明弱化外壳，极简保留光学界面和光束。选择“集光污染”，拖动运行时长观察双程吸收，点“关键输出”比较同工况洁净镜。右栏结果始终对应主光到达时刻。三维锡靶显示液环、液丝和代表性碎滴，数量和细部厚度仅作示意。</p><h3>五个结构视图</h3><p>从上方选择激光架构、光束传输、腔体内部、光锡交互或集光污染。点击标注定位参数和查阅依据。光锡交互可逐步切换，也可拖动阶段条查看展开过程。右栏和诊断图始终报告同一发的最终结果。五个结构视图及集光与中间焦点参数组对比基准工况。其余视图的“指向影响”和“指向链路”仅对照主光 X/Y 归零。交互图中蓝箭头是推进方向，底部网格间距为 50 µm，极薄靶片作厚度放大。正视从下游向上游看。工况菜单提供预光偏心、共路折镜扰动等案例。</p><h3>从一次指向偏移开始</h3><p>在「激光指向」拖动橙点，或将水平 Y 改为 100 µrad。基准下焦斑右移 50 µm，IF 孔前像向左移动。点「指向链路」逐项对照。数值输入回车生效。靶面按共路中心显示，横纵范围均为 ±250 µm，正 X 沿滴流向下、正 Y 向右。点「靶面近景」放大三维光斑。<br>橙点为主光轴，蓝圈为锡靶轮廓。方向键每次 5 µrad，配合 Shift 每次 25 µrad。指向归零将两轴设为零，对准靶心按当前靶心位置计算偏角。对准靶心仅消除几何偏差，不保证 IF 功率最大。</p><h3>观察与调参</h3><p>单击部件或标签选中模块，双击聚焦。拖动旋转，右键拖动平移，滚轮或双指缩放。聚焦三维画布后可用方向键旋转，用 + / − 缩放，Home 恢复全景。关闭剖视会显示腔体外壳。左上视图菜单中的「靶面近景」可以放大查看指向。橙圈为光斑 1/e² 边界，偏转时灰色虚线标记原光轴。</p><p>点选图像查看尺度与诊断说明。可直接编辑数值，回车确认。工况菜单可载入已导出的 JSON。重置只恢复参数，视图复位保留工况。</p>'
 const model='<h3>分时模型</h3><p>5.0 引入 384 步能量预算和角积分。S42 提供 300–780 J/cm² 的有效温度参考与归一化谱形，超出范围显示温度外推提示。参考面、脉形、温度随时间的变化、平均电荷、吸收及辐射比例均有简化。三维发光云用于解释结构，颜色和亮度并非测量结果。</p><h3>三脉冲的假设</h3><p>4.0 保持原双脉冲增益链，支持独立稀化、双色共指向和同束双峰。S33 的 PP、RP 顺序与波长用于辨认角色。稀化质量和扩散速度没有机台标定，未模拟电离、辐射输运及自吸收。S41 的方向性结果不能代替半球积分。点“落点对照”可核对残片和云各自贡献。</p><p class="guide">公开资料支持原理和典型量级。所有输出均来自未标定的开环示例，不能作为具体机台工艺窗口、控制指令或实测报告。</p>'+hints.map(([a,b,s],i)=>'<h3>'+id(i)+'　'+label(i)+'</h3><p>'+a+' '+b+'　'+s+'</p>').join('')+'<h3>如何解读画面</h3><p>光束采用伪色。主光、预脉冲靶形和发光状态为同时展示的不同阶段。装配尺度和指向扰动经过视觉放大。中心光线按标称结构折转，旁轴偏移不重新求解每块镜面的光线。动画为慢放示意。</p>'
 const refs='<div class="sourceFind"><input type="search" aria-label="查找参考资料" placeholder="查找编号、作者或关键词，如 S57、Tao、锡滴"><span role="status"></span><button class="link accent">清除</button></div><div id="sourceResults">'+sources.map(([kind,name,url,desc],i)=>'<div><h3>S'+(i+1)+'　'+kind+'</h3><a href="'+url+'" target="_blank" rel="noreferrer">'+name+' ↗</a><p>'+desc+'</p></div>').join('')+'<p hidden>没有匹配的资料。请修改关键词或清除筛选。</p></div>'
 show('模型与资料',tabs+[tutorial,model,refs][n]+'<p class="foot">EUV Lab　·　研究原型　·　模型 v'+VERSION+'</p>',true)
 all('[data-doc]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.doc
  docs(+id);$('[data-doc="'+id+'"]').focus({preventScroll:true})
 })
 if(n===2){
  const field=$('.sourceFind input'),rows=all('#sourceResults>div')
  function filter(){
   const q=field.value.trim().toLowerCase()
   let count=0
   for(const [i,row] of rows.entries()){
    row.hidden=/^s[0-9]+$/.test(q)?q!=='s'+(i+1):!row.textContent.toLowerCase().includes(q)
    if(!row.hidden)count++
   }
   $('.sourceFind span').textContent=count+' / '+rows.length+' 条'
   $('#sourceResults>p').hidden=!!count
   content.scrollTop=0
  }
  field.oninput=filter
  $('.sourceFind button').onclick=()=>{field.value='';filter();field.focus()}
  filter()
 }
}
$('#docs').onclick=()=>docs()
const chainCompare=chainPanel({read:()=>({p,r}),show,save,apply,controlName,onReference:selectReference,
 locate:stage=>{focus([7,7,8,10,11,5][stage]);choose(stage,true);revealModule()},
 detector:()=>observer?.epd.snapshot(),
 rewind:dt=>movie.go(displayMeter.current.q.c.mp+dt),
 diagnose:epd=>{
  if(epd===undefined&&observer.id.startsWith('E'))return
  if(epd!==undefined&&observer.id.startsWith('E'))observer.leave()
  if(epd===null)return
  if(!isTimeline())detailedTimeline()
  if(epd){
    displayMeter.layout.value=epd.layout;displayMeter.layout.onchange()
    observer.epd.configure(epd)
    movie.go(displayMeter.current.q.c.mp+epd.dt)
  }
  const id=epd?.id||'E1'
  displayMeter.pick(id);observer.choose(id)
 }})
choose(idx)
setPanel(0)
requestAnimationFrame(()=>requestAnimationFrame(()=>{
 setup()
 if(lab&&(['#focusup','#focus'].includes(location.hash.toLowerCase())||(!location.hash&&document.body.hasAttribute('data-open-focus'))))openFu(linkedFocus())
 if(lab&&(['#timeline','#live','#regression'].includes(location.hash)||(!location.hash&&document.body.hasAttribute('data-timeline')))){
  if(!fuOn())openFu(linkedFocus())
  $('#timeModeOpen').click()
  if(location.hash==='#live'||(!location.hash&&document.body.hasAttribute('data-live')))movie.jump('euv')
  else movie.jump('start')
 }
 if(lab&&lab.view===-1&&!['#chamber','#plasma'].includes(location.hash))setPanel(5)
 if(lab&&location.hash==='#plasma'){apply({...defaults,...plasmaCase,link:0});enterNs();movie.jump('euv')}
 if(lab&&location.hash==='#chamber'){
   apply({...defaults,ppX:60,rp:1,link:0})
   choose(3,true);focus(10);jump(3)
   lab.targetCamera=3;markDirection(3)
 }
 const openTarget=location.hash==='#target'||(!location.hash&&document.body.hasAttribute('data-open-target'))
 if(lab&&(openTarget||location.hash==='#vessel'||(!location.hash&&document.body.hasAttribute('data-open-vessel')))){
   if(!fuOn())openFu(linkedFocus())
   if(!isTimeline())$('#timeModeOpen').click()
   choose(3,true);focus(9);movie.jump('mp')
 }
 if(lab)desk.restore()
 if(lab&&openTarget){
  if(lab.view!==9){choose(3,true);focus(9)}
  if(roomButton.getAttribute('aria-pressed')!=='true')desk.toggleTarget()
 }
 if($('#layoutToggle')){
  $('#quickA').onclick=()=>{if(!dataDesk?.receiving())chainCompare.toggle()}
  consolePanel=consoleUI({icon,onEdit:refreshReset,mode:k=>dataDesk.change(k)})
  dataDesk=dataLink({desk,icon,show,notify,save,movie,activateShot:()=>{if(fuOn()&&!isTimeline())setLens(3)},repaint:()=>movie.repaint(),focusGate:()=>{if(lab&&!isTimeline())detailedTimeline()},
   read:()=>({p,r,ns:movie.state?.ns??p.delay*1000}),
   put:(q,ns)=>{
    movie.stop();apply(q)
    movie.go(ns)
   }
  })
  controlCenter({icon,notify,save,source:dataDesk.currentSource,prepareWrite:dataDesk.prepareWrite,readback:dataDesk.readback,
   read:()=>({p,r,ns:movie.state?.ns??p.delay*1000}),
   fork:()=>dataDesk.change('sim',true),
   refresh:(next,calibrated)=>{
    if(calibrated)observer?.epd.recalibrate()
    apply(next)
    if(calibrated){
     if(observer?.id)observer.reset()
     dataDesk.recalibrate()
    }
    lab?.render()
   }})
 }
}))
