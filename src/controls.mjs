import {cal} from './calibration.mjs'
// Integration frame (horizontal, up, propagation) -> chamber coordinates.
// Right-handed X = fall, Y = transverse right, Z = PF to IF.
export const benchDefaults={link:2,sync:1}
export const architectures=['独立支路','双色共指向','CO₂ 同束双峰']
export const initialHeight=p=>p.sync?cal['drop.speed']*p.delay:cal['drop.height']
export const sameBeam=p=>p.link===2
export const shared=(p,id)=>id==='rp'&&!!p.link
export const opticalId=(p,id)=>id==='rp'&&sameBeam(p)?'mp':id
export const commandId=(p,id)=>shared(p,id)?'mp':id
export const effectiveRP=(p,r)=>!r.rpValid?0:sameBeam(p)?Math.min(p.rpMJ,r.ampJ*r.transmission*1000):p.rpMJ
export const axisSign=k=>['y','rpY','ppY','ppHY','rpHY','mpHY'].includes(k)?-1:1
const pairs=s=>s.split(' ').map(w=>w.split('/'))
const inputPairs=pairs('x/y ppX/ppY rpX/rpY ppHX/ppHY rpHX/rpHY mpHX/mpHY')
const outputPairs=pairs('ppCx/ppCy pushX/pushY mpDx/mpDy rpBx/rpBy rpTx/rpTy rpDx/rpDy rpCx/rpCy cloudX/cloudY ppDx/ppDy ux/uy bx/by tx/ty sx/sy ix/iy ppSlopeX/ppSlopeY ppWalkX/ppWalkY rpSlopeX/rpSlopeY rpWalkX/rpWalkY mpSlopeX/mpSlopeY mpWalkX/mpWalkY')
function rotate(v,pairs,dir=1){
 const a={...v}
 for(const [h,u] of pairs){a[h]=-dir*v[u]+0;a[u]=dir*v[h]+0}
 return a
}
export const exportInputs=p=>rotate(p,inputPairs)
export const importInputs=p=>rotate(p,inputPairs,-1)
export function chamberOutput(r){
 const o=rotate(r,outputPairs)
 o.cloudZ=r.cloudZ-70
 o.azimuth=Math.atan2(Math.cos(r.azimuth),-Math.sin(r.azimuth))
 // The single-axis pupil walk is horizontal in the legacy record.
 o.pupilY=r.pupilX;delete o.pupilX
 return o
}
export function spacing(p,r){
 const h=initialHeight(p)
 const ppH=p.err+r.ppDx,ppV=h-cal['drop.speed']/1000*p.trigger+r.ppDy
 const deltaX=ppV-r.by,deltaY=r.bx-ppH,deltaZ=r.advance
 return {deltaX,deltaY,deltaZ,transverse:Math.hypot(deltaX,deltaY),
  distance:Math.hypot(deltaX,deltaY,deltaZ),flightX:cal['drop.speed']*p.delay-r.pushY,
  flightY:r.pushX,flightZ:r.advance}
}
