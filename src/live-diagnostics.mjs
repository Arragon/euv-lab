import {bindCalibration} from './calibration.mjs'
import {cal} from './calibration.mjs'
// The trace, SCAM pair and volume use shotAt's same source clock. Flight,
// detector response and electrical delay are not included in that clock.
import {clock} from './timeline.mjs'
import {directions,emissionImage,setups,sourceCurve,finish,image} from './metrology.mjs'
export const cameras=setups.cymer.filter(v=>v.kind==='PCAM')
export let span
bindCalibration(c=>span=c['pcam.span'])
const profiles=new WeakMap()
export function profile(p,r,layout='cymer'){
 if(!profiles.has(r))profiles.set(r,{})
 const store=profiles.get(r)
 if(store[layout])return store[layout]
 const c=clock(p,r),{frames,dt}=c.data
 const {source,available}=sourceCurve(p,r)
 const epd=directions(p,r,layout)
 const sourceKW=source.map(n=>n*1000)
 const portKW=epd.map(v=>v.samples.map(a=>a[1]*1000))
 const broadband=frames.map(f=>f.radMW),peakRad=Math.max(...broadband)
 const out={c,dt,layout,sourceKW,portKW,epd,available,peakRad,peakKW:Math.max(...sourceKW),
   maxPort:Math.max(...epd.map(v=>v.peak))*1000,
   time:frames.map(f=>f.t+c.peak),shotMJ:r.plasma*1000/r.hz}
 return store[layout]=out
}
export function timedImage(p,r,s,port,band,width=span){
 if(s.dt<=0)return {...finish(image(400,260,width),cal['pcam.blur']),origin:[0,0,70],times:[]}
 const us=s.dt*.001,shift=[r.ux*us,(r.uy-cal['drop.speed'])*us,r.uz*us]
 return emissionImage(p,r,port,band,s.frame.t,width,shift)
}
const imageCache=new WeakMap()
export function liveSample(p,r,s,layout='cymer',band='broad'){
 const q=profile(p,r,layout),i=s.dt>0?q.c.data.frames.indexOf(s.frame):-1
 const power=q.sourceKW[i]??0,ports=q.portKW.map(v=>v[i]??0)
 const current=band==='broad'?(i<0?0:s.frame.radMW):power
 const peak=band==='broad'?q.peakRad:q.peakKW
 let images=[null,null],scale=0
 if(current>0&&peak>0){
  let cache=imageCache.get(r)
  if(cache?.ns!==s.ns||cache?.band!==band){
   // Use the exact bin centre to avoid round-off at either integration edge.
   const pair=cameras.map(port=>timedImage(p,r,s,port,band))
   cache={ns:s.ns,band,pair};imageCache.set(r,cache)
  }
  images=cache.pair
  // One fixed radiance scale for both cameras and the entire shot. Reference
  // is a circular 50 µm RMS source at peak total power; no per-image stretch.
  scale=current/peak*2*Math.PI*(50/images[0].pitch)**2
 }
 return {q,ns:s.ns,i,power,ports,images,scale,band}
}
export function liveCSV(q){
 const header=['t_PP_ns','t_MP_ns','source_2pi_kW',...q.epd.map(v=>v.id+'_kW_sr')]
 return '\uFEFF'+[header,...q.time.map((t,i)=>[t,t-q.c.mp,q.available?q.sourceKW[i]:'',...q.portKW.map(v=>q.available?v[i]:'')])].map(a=>a.join(',')).join('\r\n')
}
