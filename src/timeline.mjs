import {cal} from './calibration.mjs'
// One time base in nanoseconds. PP is the impulse origin. The precomputed
// MP target is the initial condition of the finite main-pulse integration.
// Its first boundary, NOT the peak, is aligned to the MP arrival marker.
import {morphology} from './evolution.mjs'
import {position,cloudAt} from './pulses.mjs'
import {trace,timeFrame} from './plasma.mjs'
import {describe,widthAt} from './focus.mjs'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const clocks=new WeakMap()
export function clock(p,r){
 if(clocks.has(r))return clocks.get(r)
 const data=trace(p,r),start=-200,mp=p.delay*1000,rp=r.rpValid?mp-p.rpLead:null
 const peak=mp-data.begin,end=peak+data.end
 const euv=data.summary.peakBandMW>0?peak+data.summary.timePeak:null
 const marks=[['start',start,'入场'],['pp',0,'PP'],['rp',rp,'RP'],['mp',mp,'MP'],['peak',peak,'主峰'],['euv',euv,'EUV 峰'],['end',end,'末帧']].filter(([,t])=>t!=null).sort((a,b)=>a[1]-b[1])
 // Segmented playback allocates viewing time, never stretches the physics.
 const times=[start,0,...(rp===null?[]:[rp]),mp,peak,end].filter((v,i,a)=>!i||v>a[i-1])
 const widths=times.map((v,i)=>!i?0:v===0?12:v===rp?33:v===mp?(rp===null?51:18):v===peak?14:23)
 const sum=widths.reduce((a,b)=>a+b)
 let running=0
 const positions=widths.map(x=>(running+=x)/sum)
 function lerp(a,b,x){
   const i=Math.max(1,a.findIndex(v=>v>=x))
   const k=(x-a[i-1])/(a[i]-a[i-1])
   return b[i-1]+(b[i]-b[i-1])*k
 }
 const percent=(ns,linear=false)=>linear?(clamp(ns,start,end)-start)/(end-start):lerp(times,positions,clamp(ns,start,end))
 const time=(u,linear=false)=>linear?start+clamp(u,0,1)*(end-start):lerp(positions,times,clamp(u,0,1))
 let heatJ=0
 const absorbed=data.frames.map(v=>(heatJ+=v.absMW*data.dt*.001))
 const out={data,absorbed,start,rp,mp,peak,euv,end,marks,times,positions,percent,time}
 clocks.set(r,out)
 return out
}
export function coldState(p,r,ns){
 const t=Math.max(0,ns)*.001
 const point=position(p,r,t)
 if(ns<0)point.y-=cal['drop.speed']/1000*ns
 const shape=morphology(p.tin,r.expansion,t),gas=cloudAt(p,r,t,shape)
 // A convex rounded disk (oblate spheroid + normal segment). The axial
 // thickness profile integrates exactly to the surviving core volume.
 const round=.75*(1-shape.flat)*gas.coreThickness
 const cap=.5*shape.flat*gas.coreThickness
 const tilt=shape.flat>1e-5?r.tiltDeg:null
 return {point,shape,gas,round,cap,tilt}
}
export function shotAt(p,r,timeNS){
 const c=clock(p,r),ns=clamp(timeNS,c.start,c.end),dt=ns-c.mp
 const frame=dt>=0?timeFrame(c.data,ns-c.peak):null
 const heated=!!(frame&&c.data.summary.absorbedJ>0)
 const q=coldState(p,r,heated?c.mp:ns)
 // Free-flight reference after MP, not an estimate of residual tin mass.
 if(heated)q.point=position(p,r,ns*.001)
 const {point,shape,gas}=q
 const id=ns>=c.mp?'mp':c.rp!=null&&ns>=c.rp?'rp':'pp'
 const b=describe(p,r,id)
 const ref=position(p,r,b.time)
 const dz=point.z-ref.z
 const beam={...b,dx:b.dx+(ref.x-point.x)+dz*b.slopeX*.001,
  dy:b.dy+(ref.y-point.y)+dz*b.slopeY*.001,
  w:widthAt(b.w0,b.zr,b.s+dz*.001)}
 // PP/RP have no calibrated temporal pulse shape. Their wider windows
 // highlight the axes, and are never used as the laser power envelope.
 const emphasis=id==='mp'?Math.sqrt(frame.laserMW/(c.data.maxLaser||1)):Math.exp(-Math.abs(ns-b.time*1000)/(id==='pp'?40:16))
 const stage=ns<0?'锡滴入场':ns===0&&c.mp>0?'PP 到达':ns>=c.mp?
   (!r.joules?'主光关闭':!heated?'主光未耦合':dt===0?'MP 到达':ns<c.peak?'主光加热':ns<c.peak+p.width*p.tail/100?'等离子体膨胀':'膨胀与冷却'):
   id==='rp'?(r.rpDrive?'RP 稀化':'RP 未稀化'):!r.ppCaptured?'锡滴飞行':shape.flat<.99?'锡滴变形':shape.radialSpeed>=0?'锡片展开':'锡片回缩'
 return {...q,ns,dt,frame,heated,id,stage,beam,emphasis,xyz:[-point.y,point.x,point.z-70],
   diameter:heated&&dt>0?null:2*shape.radius,angle:heated&&dt>0?null:q.tilt,
   massCloud:heated&&dt>0?null:gas.cloudMass,plasmaTime:ns-c.peak}
}
