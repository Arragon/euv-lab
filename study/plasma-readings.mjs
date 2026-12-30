import {cal} from '../src/calibration.mjs'
import {trace,spectrum,angular,effectiveTemperature} from '../src/plasma.mjs'
import {instant,windowNS} from './emission.mjs'
import {simulate} from '../src/model.mjs'
import {sources} from '../src/sources.mjs'
export const nstabs=['单发时序','能量分配','带内光谱','角分布']
export const plasmaCase={resolved:1,rp:1,z:3,ppRadius:60,ppSeed:4}
export const inRange=r=>r.fluence>=300-1e-8&&r.fluence<=780+1e-8
const num=(x,j=2)=>x&&Math.abs(x)<.005?x.toExponential(1):x.toFixed(j)
const pct=x=>num(100*x,1)+'%'
const mj=x=>num(x*1000)+' mJ'
const colors=['#cf5614','#008279','#175fbb','#93a9c0','#5a6398']
const key=(...items)=>'<div class="nsKey">'+items.map((s,i)=>'<span style="--ink:'+colors[i]+'">'+s+'</span>').join('')+'</div>'
const rows=items=>'<div class="nsRows">'+items.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>'
function plot(a,b,lines,ticks,cursor,band){
 const x=v=>10+440*(v-a)/(b-a)
 const line=(v,c)=>'<path stroke="'+c+'" stroke-dasharray="3 3" d="M'+x(v)+' 3v66"/>'
 return '<svg width="100%" viewBox="0 0 460 90" preserveAspectRatio="none" role="img" aria-label="归一化曲线，时序图按各线峰值缩放，角分布图使用共同峰值">'+
 [4,36,68].map(y=>'<path stroke="#d6e1eb" d="M10 '+y+'h440"/>').join('')+
 (band?'<rect x="'+x(13.365)+'" width="'+(x(13.635)-x(13.365))+'" y="3" height="66" fill="#deefff"/>':'')+
 ticks.map(([v,s],j)=>'<text x="'+x(v)+'" y="86" font-size="13" fill="#51687e" text-anchor="'+(j===0?'start':j===ticks.length-1?'end':'middle')+'">'+s+'</text>').join('')+
 lines.map(([arr,k])=>{
 const max=Math.max(...(b===180?lines.flatMap(([a])=>a):arr).map(z=>z[1]))||1
 return '<polyline fill="none" stroke="'+colors[k]+'" stroke-width="2" vector-effect="non-scaling-stroke" points="'+arr.filter(([v])=>v>=a&&v<=b).map(([v,y])=>x(v).toFixed(2)+','+(68-64*y/max).toFixed(2)).join(' ')+'"/>'
 }).join('')+(cursor!=null?line(cursor,'#213c5a'):'')+'</svg>'
}
export function readingsNS(p,r,phase,i){
 const {frames}=trace(p,r),f=instant(p,r,phase),[a,b]=windowNS(p)
 let graph,values
 if(i===0){
   graph=key('主光','吸收','EUV · 各自归一')+plot(a,b,['laserMW','absMW','euvMW'].map((k,i)=>[frames.map(s=>[s.t,s[k]]),i]),[[a,num(a,1)], [0,0],[b*.5,num(b*.5,1)],[b,num(b,1)+' ns']],f.t)
   values=[['主光',num(f.laserMW)+' MW'],['吸收',num(f.absMW)+' MW'],['带内 2π',num(f.euvMW,3)+' MW'],['累计',num(f.cumulativeMJ)+' mJ']]
 }else if(i===1){
   const bar=(name,items)=>'<div class="nsBar"><span>'+name+'</span><div>'+items.map(([e,j,k])=>'<i title="'+k+' '+mj(e)+'" style="width:'+pct(e/(items.reduce((s,a)=>s+a[0],0)||1))+';background:'+colors[j]+'"></i>').join('')+'</div></div>'
   graph=key('未吸收','吸收','辐射','未耦合','膨胀')+bar('主光',[[r.uncoupledJ,3,'未耦合'],[r.unabsorbedJ,0,'已耦合未吸收'],[r.absorbedJ,1,'吸收']])+bar('吸收',[[r.radiatedJ,2,'辐射'],[r.kineticJ,4,'膨胀'],[r.thermalJ,1,'余热']])
   values=[['吸收率',pct(r.absorbedFraction)],['总辐射',mj(r.radiatedJ)],['带内 4π',mj(r.band4J)],['带内 2π',mj(r.band2J)]]
 }else if(i===2){
   graph='<div class="nsKey">13.5 nm ± 1%　·　S42 谱形'+(inRange(r)?'插值':'端点')+'　·　单发归一</div>'+plot(12.9,15.725,[[spectrum(r).points,2]],[[12.9,'12.9'],[13.5,'13.5'],[14,'14'],[14.5,'14.5'],[15,'15'],[15.725,'15.73 nm']],null,true)
   values=[['能量密度',num(r.fluence,0)+' J/cm²'],['加权 Tₑ',num(r.meanTe,1)+' eV'],['带内占比',pct(r.bandShare)],['带内 2π',mj(r.band2J)]]
 }else{
   const A=angular(r.tiltDeg,r.azimuth,p.contrast/100,cal['collector.omega'])
   const phis=[1,2,3].map(i=>cal['angular.phi'+i])
   graph=key(...phis.map((n,i)=>(i?'':'虚拟采样 ')+n+'°'))+plot(0,180,[0,1,2].map(j=>[Array.from({length:91},(_,k)=>[k*2,A.relative(Math.cos(k*Math.PI/90),(phis[j]-90)*Math.PI/180)]),j]),[0,55,90,135,180].map(v=>[v,v+'°']),cal['angular.theta'])
   values=[...[1,2,3].map(j=>['虚拟点 '+j,num(r['port'+j],3)+' mJ/sr']),['锥内 / 2π',pct(r.angularAcceptance)]]
 }
 return '<div class="nsChart"><div class="nsGraph">'+graph+'</div>'+rows(values)+'</div>'
}
const references=ids=>ids.map(i=>'<a href="'+sources[i-1][2]+'" target="_blank" rel="noreferrer">S'+i+' ↗</a>').join('　')
export function reportNS(p,r,phase,i){
 const f=instant(p,r,phase)
 const header='<div class="tabrow">'+nstabs.map((t,j)=>'<button data-nsreport="'+j+'" class="'+(i===j?'active':'')+'">'+t+'</button>').join('')+'</div>'
 const panels=[
  ['主光峰值为 0 ns　·　当前采样 '+num(f.t)+' ns',
   '时间条只改变观察时刻。右侧 CE、IF 和剂量来自整发积分。橙线为入射主光，吸收后能量暂存，释放过程与有效温度共同决定带内发射。调节后沿比例或释放时间可观察峰位变化。',
   [['带内峰时刻',r.peakBandMW?num(r.timePeak)+' ns':'—'],['有效电子温度 Tₑ',num(f.Te,1)+' eV'],['平均电荷代理 Z̄',num(f.Z,1)],['电子密度上限模型',num(f.ne/1e24)+' × 10²⁴ m⁻³'],['密度标长',num(f.length,1)+' µm'],['激光光学厚度',num(f.tauL)],['瞬时储能',num(f.internalMJ)+' mJ'],['带内逸出率',pct(f.escape)]],
   '采用指数密度层和逆轫致吸收标度。迎光侧密度取质量上限与 10.6 µm 临界密度的较小值。温度用时间包络扩展实验标度，未求解电子动力学。', [42,43,44,45]],
  ['单发预算　·　耦合、吸收和辐射分开计算',
   '主光能量分为未耦合、已耦合但未吸收、吸收三项。吸收能量流向膨胀、辐射和余热。重分配的带内能量已经计入总辐射。',
   [['入射主光',mj(r.joules)],['未耦合',mj(r.uncoupledJ)],['已耦合未吸收',mj(r.unabsorbedJ)],['吸收',mj(r.absorbedJ)],['膨胀',mj(r.kineticJ)],['末态余热',mj(r.thermalJ)],['带内重分配',mj(r.reprocessedJ)],['迎光半球 / 4π',pct(r.backFraction)],['分时 CE',pct(r.ceTime)],['同输入快速 CE',pct(r.ceQuick)],['分时 IF',num(r.ifW)+' W'],['同输入快速 IF',num(simulate({...p,resolved:0}).ifW)+' W']],
   'CE 分母仅取主光到靶能量。分时模型同时更新发光尺寸和角分布。两套响应均未标定，差值反映模型选择。',[27,43,46]],
  ['锡离子的密集谱线如何形成带内光',
   '多个高电荷态的单激发和多重激发态贡献重叠的跃迁阵列。这里用有效温度窗口估计发射，用 (1−e⁻ᵗ)/t 表示均匀层的逸出率，t 为带内光学厚度。加大厚度会降低逸出能量。图形取自 90° 观察方向的归一化谱，不解析单条谱线。',
   [['有效面能量密度',num(r.fluence,1)+' J/cm²'],['温度标度',inRange(r)?'图内插值区间':'超出图示范围，外推'],['S42 标度 T₀',num(effectiveTemperature(r.fluence),1)+' eV'],['发射峰时 Tₑ',num(r.peakTe,1)+' eV'],['峰时 Z̄ 代理',num(r.meanCharge,1)],['峰时带内厚度',num(r.peakTau)],['IF 单发',num(r.mj)+' mJ'],['S42 报告的 IF 单发','2.5–2.8 mJ']],
   'S42 约 500 mJ 主光、约 300 µm 锡片、固定时间波形、改变焦斑。此处取等效面积再作偏心修正，条件与实验不同。图 3 两条谱形按 300–780 J/cm² 插值，区间外固定端点。谱形仅作展示，绝对能量来自预算。Torretti 等，CC BY 3.0，已数字化并缩放。',[42,45,47]],
  ['靶片倾斜如何改变集光',
   '横轴为相对入射光反方向的极角，虚线为三个虚拟采样点的 '+cal['angular.theta']+'° 位置。三条曲线按共同峰值归一。预光偏心改变靶面法向，发射轴随之转动。将方向性调至零，可核对各向同性极限。',
   [['靶片倾角',num(r.tiltDeg)+'°'],['方向性',p.contrast+'%'],['迎光半球 / 4π',pct(r.backFraction)],['接收锥 / 2π',pct(r.angularAcceptance)],['源端 2π',num(r.plasma)+' W'],['集光镜入射',num(r.incident)+' W'],['镜后',num(r.collect)+' W'],['IF',num(r.ifW)+' W']],
   '沿用 S46 的函数形式并固定指数 4。其 2 µm 实验没有给出本机的 CO₂ 拟合系数。'+cal['collector.omega']+' sr 用同轴圆锥近似。S48 提供多方向测量构型。此处仅用三个虚拟角度采样，探测器布置见顶部「腔内量测」。',[46,48,49,50]]
 ]
 const [name,body,items,note,ids]=panels[i]
 return header+'<h3>'+name+'</h3><div class="nsLarge">'+readingsNS(p,r,phase,i)+'</div><p>'+body+'</p><div class="nsTable">'+rows(items)+'</div><p>'+note+'</p><div class="nsFooter">'+references(ids)+'<button class="sub" id="saveTrace">导出分时 CSV</button></div>'
}
