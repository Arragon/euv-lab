// +X right, +Y up in the camera. Only the two chief-ray angles change.
// Compare at the same droplet, focus, power, aperture and scanner settings.
import {commandId,shared,effectiveRP} from './controls.mjs'
import {simulate, specs, UM_PER_URAD} from './model.mjs'

export function zeroPointing(p) {
  return {...p, x:0, y:0}
}
export function atTarget(p, r=simulate(p)) {
  const angle=d => Math.round(d / UM_PER_URAD * 1e6)/1e6
  const x=angle(r.tx-r.walk-r.mpWalkX),y=angle(r.ty-r.mpWalkY)
  if(x<specs.x[2]||x>specs.x[3]||y<specs.y[2]||y>specs.y[3])return null
  return {...p,x,y}
}
export function fromPad(p,u,v){
  const quantize=(key,val)=>{
    const [,,min,max,step]=specs[key]
    return Math.max(min,Math.min(max,Math.round(val/step)*step))
  }
  return {...p,x:quantize('x',(u-.5)*1000),y:quantize('y',(.5-v)*1000)}
}
export function comparePointing(p, current=simulate(p)){
  const zero=p.x===0&&p.y===0?current:simulate(zeroPointing(p))
  const difference=Object.fromEntries(Object.keys(current).map(k=>[k,current[k]-zero[k]]))
  return {current,zero,difference}
}

// Commands use the independent references of each branch, not the transient
// target as the origin. Do not silently clip an out-of-range correction.
export const beams={
 pp:{keys:['ppX','ppY'],name:'预光',color:'#00837c',phase:1},
 rp:{keys:['rpX','rpY'],name:'稀化',color:'#7653b6',phase:2.5},
 mp:{keys:['x','y'],name:'主光',color:'#e65813',phase:3}
}
export const aimKeys=(p,id)=>beams[commandId(p,id)].keys
export function centerBeam(p,r,beam){
 if(beam==='mp')return atTarget(p,r)
 if(beam==='rp'&&!r.rpValid)return null
 const [x,y]=aimKeys(p,beam),m=shared(p,beam)?UM_PER_URAD:1
 const dx=p[x]-r[beam+'Dx']/m,dy=p[y]-r[beam+'Dy']/m
 return Math.max(Math.abs(dx),Math.abs(dy))>specs[x][3]?null:
   {...p,[x]:Math.round(dx*1e6)/1e6,[y]:Math.round(dy*1e6)/1e6}
}
export function aimState(p,r,beam){
 const {name,color}=beams[beam],keys=aimKeys(p,beam),[x,y]=keys
 const multiplier=commandId(p,beam)==='mp'?UM_PER_URAD:1
 const x0=p[x]*multiplier,y0=p[y]*multiplier
 const bx=x0+r[beam+'WalkX'],by=y0+r[beam+'WalkY']
 const [short,long,waist,power]=beam==='pp'?[p.tin/2,p.tin/2,r.ppSpot,r.ppMJ]:
   beam==='rp'?[r.rpMinor,r.rpRadius,r.rpSpot,effectiveRP(p,r)]:[r.minor,r.radius,r.waist,r.drive]
 const dx=r[beam+'Dx'],dy=r[beam+'Dy']
 return {name,color,keys,limit:specs[x][3],multiplier,x0,y0,bx,by,short,long,waist,power,
   scale:150/(specs[x][3]*multiplier),tx:bx-dx,ty:by-dy}
}
