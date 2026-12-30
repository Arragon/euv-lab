import {installCalibration} from '../src/calibration.mjs'
// Bundle into the local HTML. Keep the exact spatial quadrature off the UI thread.
import {simulate} from '../src/model.mjs'
import {profile} from '../src/live-diagnostics.mjs'
import {detector,receiver,receive} from '../src/epd.mjs'
onmessage=({data:{p,layout,id,opt,calibration}})=>{
 installCalibration(calibration)
 const r=simulate(p),q=profile(p,r,layout),g=receiver(detector(layout,id),opt)
 // Interleave for early coverage. Only evaluated points may appear on the plot.
 for(let step=16;step>=1;step/=2){
  let batch=[]
  for(let i=step===16?0:step;i<q.time.length;i+=step===16?step:step*2){
   const {watts,inner,near,fullW}=receive(p,r,q,i,g,false)
   batch.push([i,{watts,inner,near,fullW}])
   if(batch.length===8){postMessage(batch);batch=[]}
  }
  if(batch.length)postMessage(batch)
 }
}
