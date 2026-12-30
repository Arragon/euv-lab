import {history,morphology} from '../src/evolution.mjs'
import {phaseTime,cloudAt} from '../src/pulses.mjs'
const n=(v,d=2)=>Math.abs(v)>1e5||v!==0&&Math.abs(v)<.005?v.toExponential(2):v.toFixed(d)
const measure=(k,value,u='')=>'<div><span>'+k+'</span><b>'+value+' <small>'+u+'</small></b></div>'
const row=(items)=>'<div class="measures">'+items.map(x=>measure(...x)).join('')+'</div>'
export const panels=['传感器','功率传递','靶形与质量','污染趋势','光靶链路']
export function chartData(i,p,r,phase=3) {
 if(i===2){
   const t=phaseTime(p,phase)
   const sample=time=>morphology(p.tin,r.expansion,time)
   const count=81
   return {unit:'µm',xunit:'µs',header:'靶直径',max:3,at:t,
    values:Array.from({length:count},(_,j)=>2*sample(3*j/(count-1)).radius)}
 }
 const span=Math.max(24,Math.ceil(p.hours/24)*24)
 return {unit:'W',xunit:'h',header:'IF 功率',max:span,at:p.hours,values:history({...p,hours:span},r,97).map(o=>o.ifW)}
}
function curve(data){
 const {header,unit,xunit,at,max,values}=data
 const high=Math.max(1,Math.ceil(Math.max(...values)*1.12))
 const xs=i=>6+376*i/(values.length-1),ys=v=>84-76*v/high
 const path=values.map((v,i)=>[xs(i).toFixed(2),ys(v).toFixed(2)].join(',')).join(' ')
 const x=6+376*at/max,k=at/max*(values.length-1),lo=Math.floor(k),y=ys(values[lo]+((values[lo+1]??values[lo])-values[lo])*(k-lo))
 return '<div class="plot"><div><b>'+header+' / '+unit+'</b><span>当前 '+n(at,xunit==='h'?1:2)+' '+xunit+'</span></div>'+
 '<svg viewBox="0 0 390 91" role="img" preserveAspectRatio="none" aria-label="'+header+' 随时间的变化，纵轴范围 0 到 '+high+' '+unit+'">'+
 '<path d="M6 8H382 M6 46H382 M6 84H382" fill="none" stroke="#d7e0eb" stroke-width="1"/>'+
 '<polygon points="6,84 '+path+' 382,84" fill="#e3f0fc"/><polyline points="'+path+'" fill="none" stroke="#156eb8" stroke-width="2.2" vector-effect="non-scaling-stroke"/>'+
 '<path d="M'+x+' 6 V84" stroke="#456887" stroke-dasharray="4 3"/><circle cx="'+x+'" cy="'+y+'" r="4.2" stroke="white" fill="#064e96" stroke-width="1.5"/></svg>'+
 '<div><span>0 '+xunit+'</span><span>纵轴 0 – '+high+' '+unit+'</span><span>'+max+' '+xunit+'</span></div></div>'
}
export function readings(i,p,r,phase=3){
 if(i===1){
  const seq=[['放大出口',r.ampW],['靶面主光',r.drive],['源端带内',r.plasma],['集光镜后',r.collect],['IF 出口',r.ifW],['晶圆亮区',r.wafer]]
  return '<div class="powerRow">'+seq.map(([name,v],j)=>{
    const unit=v>=1000?'kW':'W',up=seq[j-1]?.[1],ratio=up?v/up:0
    return '<div><div class="src">'+name+'</div><b>'+n(v>=1000?v/1000:v)+' <small>'+unit+'</small></b><div class="level"><i style="width:'+(j===0&&v?100:100*ratio)+'%"></i></div><span>'+(j===0?'主光起点':up?'上级的 '+n(100*ratio)+'%':'上级无光')+'</span></div>'
  }).join('')+'</div>'+row([['IF 单发能量',n(r.mj,3),'mJ'],['IF 光子通量',n(r.photons),'s⁻¹'],['孔前像 FWHM',r.beforeIF?n(r.ifWidth):'—','mm'],['曝光剂量',n(r.dose),'mJ/cm²']])
 }
 const chart=curve(chartData(i,p,r,phase))
 if(i===2){
  const t=phaseTime(p,phase),s=morphology(p.tin,r.expansion,t)
  const cloud=cloudAt(p,r,t,s)
  const items=[[p.rp?'残片':'主体',cloud.residual],['液环',s.rim],['液丝',s.ligaments],['碎滴',s.fragments]]
  if(p.rp)items.push(['云',cloud.cloudMass])
  const meter=items.map(([name,v])=>'<i title="'+name+' '+n(v*100)+'%" style="width:'+100*v+'%"></i>').join('')
  return '<div class="splitRead">'+chart+'<div class="partsRead">'+row([['靶径',n(2*s.radius,1),'µm'],[p.rp?'残片厚度':'等效厚度',n(cloud.coreThickness*1000,0),'nm'],['径向速度',n(s.radialSpeed,1),'m/s']])+
  '<div class="massBar">'+meter+'</div><div class="massLabels">'+items.map(([name,v])=>'<span>'+name+' '+n(v*100,1)+'%</span>').join('')+'</div><div class="readingNote">'+
   (p.rp&&cloud.cloudMass?'云横向 σ '+n(cloud.cloudSigma,1)+' µm　·　峰值 '+n(cloud.cloudDensity,2)+' kg/m³':t>.5*s.breakupTime?'已超出液环拟合区间，质量分配为外推。':t===0||!r.expansion?'未展开时，厚度为等体积圆柱的平均厚度。':'质量分配估算　·　负速度表示回缩')+'</div></div></div>'
 }
 return '<div class="splitRead">'+chart+'<div class="partsRead">'+row([['平均锡膜',n(r.filmNm),'nm'],['有效反射率',n(100*r.rcEffective),'%'],['IF 污染损失',n(r.ifLost),'W']])+
 '<div class="comparison"><span>洁净镜　'+n(r.cleanIF)+' W</span><span>当前　'+n(r.ifW)+' W</span></div><div class="level"><i style="width:'+100*r.retention+'%"></i></div><div class="readingNote">同工况对照　·　剂量损失 '+n(r.doseLost)+' mJ/cm²</div></div></div>'
}
export function summary(p,r){
 return row([['源端带内功率',n(r.plasma),'W'],['IF 出口',n(r.ifW),'W'],['晶圆亮区',n(r.wafer),'W'],['晶圆剂量',n(r.dose),'mJ/cm²']])
}
