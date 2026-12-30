// Power accounting in watts at explicit reference planes. This observer
// deliberately never feeds back into the source, controller or scanner.
import {simulate,specs,workbenchDefaults} from './model.mjs'
import {effectiveRP,sameBeam} from './controls.mjs'
export const stagesIF=['到靶主光','带内 CE','集光立体角与方向性','集光镜有效反射','气路与光谱滤片','IF 孔径截取']
export const factors=(p,r)=>[r.drive,r.ce,r.acceptance,r.rcEffective,Math.exp(-p.gas)*p.spf/100,r.through]
export function ledger(p,r=simulate(p)){
 const delivered=r.ampW*r.transmission
 const split=sameBeam(p)?effectiveRP(p,r)*r.hz/1000:0
 const f=factors(p,r)
 const errors=[
  delivered-split-r.drive,
  f.reduce((a,b)=>a*b)-r.ifW,
  r.ifW*.5*(p.r/100)**10*(p.pel/100)**2*(p.mask/100)*(p.na/.33)**2-r.wafer,
  r.wafer*1e5/(26*p.speed)-r.dose
 ]
 const rows=[
  ['seedW','主光种子','W',r.seedW,0],['ampW','功放出口','W',r.ampW,1],
  ['transmission','传输效率','%',100*r.transmission,2],['delivered','传输后可用功率','W',delivered,2],
  ['split','同束 RP 分配','W',split,3],['drive','到靶主光','W',r.drive,2],
  ['ppMJ','PP 到靶','mJ',r.ppMJ,3],['rpMJ','有效 RP','mJ',effectiveRP(p,r),3],
  ['diameter','MP 时靶径','µm',2*r.radius,3],['tiltDeg','靶片倾角','°',r.flat>=.99?r.tiltDeg:null,3],
  ['delta','主光偏心','µm',r.delta,3],['coupling','光靶耦合','%',100*r.coupling,3],
  ['ce','带内 CE','%',100*r.ce,3],['plasma','回向 2π 带内功率','W',r.plasma,3],
  ['acceptance','集光角份额','%',r.acceptance*100,4],['incident','集光镜入射','W',r.incident,4],
  ['rcEffective','镜面有效反射率','%',r.rcEffective*100,4],['collect','集光镜反射后','W',r.collect,4],
  ['beforeIF','IF 孔前','W',r.beforeIF,4],['through','IF 孔通过率','%',r.through*100,4],
  ['ifW','IF 带内功率','W',r.ifW,4],['ifLost','锡膜引起的 IF 损失','W',r.ifLost,4],
  ['illum','掩模入射','W',r.illum,5],['reflected','掩模反射后','W',r.reflected,5],
  ['wafer','晶圆亮区','W',r.wafer,5],['speed','扫描速度','mm/s',p.speed,5],
  ['dose','曝光剂量','mJ/cm²',r.dose,5],['cd','分辨率估算','nm',r.cd,5]
 ]
 return {rows,f,errors,ok:errors.every(n=>Math.abs(n)<1e-8)}
}
// Exact Shapley allocation across six factors, including interaction terms.
// Enumerate subsets, not permutations. Valid with zero denominators.
export function allocate(a,b){
 const n=a.length,fac=[1]
 for(let i=1;i<=n;i++)fac.push(fac[i-1]*i)
 return a.map((v,i)=>{
  let x=0
  for(let mask=0;mask<1<<n;mask++){
   if(mask&(1<<i))continue
   let m=0,prod=1
   for(let j=0;j<n;j++)if(j!==i){
    const fromB=(mask&(1<<j))!==0
    prod*=fromB?b[j]:a[j]
    if(fromB)m++
   }
   x+=prod*fac[m]*fac[n-1-m]/fac[n]
  }
  return (b[i]-v)*x
 })
}
export function compareChain(a,b,r=simulate(b)){
 const A=ledger(a),B=ledger(b,r),effects=allocate(A.f,B.f)
 const rows=A.rows.map(([key,name,unit,left,stage],i)=>{
  const right=B.rows[i][3],delta=left==null||right==null?null:right-left
  return {key,name,unit,left,right,stage,delta}
 })
 const residual=effects.reduce((s,x)=>s+x,0)-rows.find(v=>v.key==='ifW').delta
 const changes=Object.keys(workbenchDefaults).filter(k=>a[k]!==b[k])
 return {rows,effects,residual,changes,ok:A.ok&&B.ok&&Math.abs(residual)<1e-8}
}
export const tests=[
 ['seed',-10,'主光种子'],['gain',-80,'放大增益'],['x',50,'主光指向 Y'],['ppX',12,'预光偏心 Y'],
 ['delay',-.2,'PP → MP'],['film',2,'镜面锡膜'],['stop',-.5,'IF 孔径'],['speed',50,'扫描速度']
]
export function perturb(p,index){
 const [k,d]=tests[index],[,,min,max]=specs[k]
 const v=p[k]+d
 const value=+(v>max||v<min?p[k]-d:v).toFixed(9)
 return {...p,[k]:value}
}
export function comparisonCSV(d){
 const line=(...fields)=>fields.join(',')
 return '\uFEFF'+[line('key','指标','单位','A','B','B−A','差值单位'),
  ...d.rows.map(v=>line(v.key,v.name,v.unit,v.left,v.right,v.delta,v.unit==='%'?'百分点':v.unit)),
  ...d.effects.map((e,i)=>line('IF_'+i,stagesIF[i]+' 的 IF 差额分摊','W','','',e,'W')),
  line('residual','IF 分摊余差','W','','',d.residual,'W')].join('\r\n')
}
