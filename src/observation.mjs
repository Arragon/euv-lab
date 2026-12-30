// Virtual, upright object-space images. The detector is at +n looking down
// -n. These are not physical chip positions or a calibrated relay model.
import {setups,focalPoint,axisOrigin} from './metrology.mjs'
import {span as pcamWidth} from './live-diagnostics.mjs'
import {shutter} from './sequence-scam.mjs'

export const ports=Object.fromEntries([...setups.schupp,...setups.cymer]
 .filter(p=>p.kind!=='EPD').map(p=>[p.id,p]))

export function observation(id,pair){
 const port=ports[id]
 if(!port)throw new RangeError('Unknown imaging port')
 const shadow=port.kind==='SCAM'
 // Use the very same gate origin and span as the paired shadow images,
 // including the moving crop and the optional wide field.
 const origin=axisOrigin(port,shadow?pair.origin:focalPoint)
 const width=shadow?pair.span:pcamWidth
 const cols=shadow?240:400,rows=shadow?156:260
 const height=width*rows/cols
 const point=(x,y)=>origin.map((c,i)=>c+x*port.u[i]+y*port.v[i])
 const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>point(a*width/2,b*height/2))
 return {port,origin,width,height,cols,rows,corners,shutter:shadow?shutter:null}
}
