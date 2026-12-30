import {clock} from '../src/timeline.mjs'
import {simulate,workbenchDefaults,VERSION} from '../src/model.mjs'
import {exportInputs,importInputs} from '../src/controls.mjs'
import {FORMAT,MODEL} from './protocol.mjs'
import {channelData,grid} from './compare.mjs'
export const demoHeader=(id,source='demo')=>({format:FORMAT,id,source,inputVersion:VERSION,clock:'UTC-browser-ms',offsetNs:'0',toleranceNs:'200'})
export const wall=()=>String(BigInt(Date.now())*1000000n)
// Known perturbations exercise the data plane only. They are not a device calibration.
function synth(p,ppNs,timeNs,seq,model=false){
 const g=grid(p,simulate(p),ppNs)
 const a=seq*.19,d=model?-3:9+4*Math.sin(a)
 const o=g.outputs,s=g.scene
 const scene={...s,center:[s.center[0]+d,s.center[1]-d*.6,s.center[2]+d*.3],radius:s.radius*(1+d*.01),
  beam:[s.beam[0]-d,s.beam[1]+d,s.beam[2]*1.03],tilt:s.kind==='tin'?Math.min(89,s.tilt+2):0}
 const measurements=['S1','S2','P1','P2','E1','E2','E3','E4'].map((id,i)=>{
  const delta=model?0:seq%12===5&&i===2?430:i*21-48
  const m=channelData(g,id)
  const common={...m,timeNs:String(BigInt(timeNs)+BigInt(delta)),quality:!model&&seq%17===7&&i===6?'bad':'ok'}
  if(i<4){
   const dx=model?-1:i%2?-2:2
   const data=m.data.map((_,j)=>{
    const v=j%m.width+dx<0||j%m.width+dx>=m.width?(i<2?255:0):m.data[j+dx]
    return Math.max(0,Math.min(255,Math.round(v*(model?.96:.91)+3)))
   })
   return {...common,data}
  }
  const step=Math.ceil(m.data.length/64)
  return {...common,periodNs:m.periodNs*step,data:m.data.filter((_,j)=>j%step===0).map(n=>+(n*(1+.006*d)).toFixed(6))}
 })
 return {scene,measurements,outputs:{ifW:o.ifW*(1+.003*d),ce:o.ce*(1+.002*d),dose:o.dose*(1+.003*d)}}
}
export function virtualFrame(seq,timeNs,seed=workbenchDefaults,phase=null,control=null){
 const a=seq*.19
 let p={...seed,rp:1,link:2,resolved:1,x:Math.round(65*Math.sin(a)),y:Math.round(30*Math.cos(a)),ppX:Math.round(11*Math.sin(a*.63)),seed:Math.round(78+8*Math.sin(a*.71))}
 if(control?.requestId)p=importInputs({...exportInputs(p),...control.overrides})
 const ppNs=phase??1000*p.delay+18+Math.sin(a)*6,inputs=exportInputs(p)
 const c=clock(p,simulate(p))
 const eventsNs={mp:c.mp,peak:c.peak,...(c.rp==null?{}:{rp:c.rp}),...(c.euv==null?{}:{euv:c.euv})}
 const shot={id:String(810000+seq),ppTimeNs:String(BigInt(timeNs)-BigInt(Math.round(ppNs))),eventsNs}
 return {seq,timeNs,ppNs,inputs,shot,...synth(p,ppNs,timeNs,seq),actuators:{x:inputs.x,y:inputs.y,z:inputs.z,interlock:'unknown',...(control?.requestId?{requestId:control.requestId}:{})}}
}
export async function solve(q,p){
 const payload=synth(p,q.ppNs,q.timeNs||wall(),0,true)
 if(!q.timeNs)delete payload.measurements
 return {format:MODEL,requestId:q.requestId,provider:'demo-local-5.2',...payload}
}
