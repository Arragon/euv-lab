import {bindCalibration} from './calibration.mjs'
// Axial z is positive along propagation. Beam and target centres are
// compared on the transverse plane through the target centre, not at IF.
// S6, S33, S49 and S51–S56. This is an equivalent final optic, not a
// prescription for the proprietary beam transport or its actuators.
import {opticalId,effectiveRP} from './controls.mjs'
export let FOCAL_MM
export const wave={}
export const keyZ={pp:'ppZ',rp:'rpZ',mp:'z'}
export const opticsKeys=['ppZ','rpZ','ppM2','rpM2','ppHX','ppHY','rpHX','rpHY','mpHX','mpHY']
export const defaultTarget={}
bindCalibration(c=>{
 FOCAL_MM=c['ffa.focal']
 for(const k of ['pp','rp','mp']){
  wave[k]=c['ffa.'+k+'Wave']
  defaultTarget[k]=c['ffa.'+k+'Focus']
 }
})
export const rayleigh=(waist,m2,lambda)=>Math.PI*waist*waist/(m2*lambda)*.001
export const widthAt=(w0,zr,s)=>w0*Math.hypot(1,s/zr)
export function propagate(p,name,targetZ,w0){
 name=opticalId(p,name)
 const m2=name==='mp'?p.m2:p[name+'M2']
 const zr=rayleigh(w0,m2,wave[name])
 const waistZ=defaultTarget[name]+p[keyZ[name]]
 const distance=targetZ-waistZ
 const s=Math.abs(distance)<1e-9?0:distance
 // ABCD for a decentre h (mm) on the final focusing element:
 // D(f+s) L(f) [h,0] -> [-h*s/f,-h/f]. Additional transverse
 // translation of the entire axis is represented by the old commands.
 const slopeX=-p[name+'HX']/FOCAL_MM,slopeY=-p[name+'HY']/FOCAL_MM
 return {s,zr,w0,spot:widthAt(w0,zr,s),slopeX,slopeY,
   walkX:1000*s*slopeX,walkY:1000*s*slopeY,curvature:s/(s*s+zr*zr)}
}
export const focusUnits={S:'mm',ZR:'mm',Spot:'µm',SlopeX:'mrad',SlopeY:'mrad',
 WalkX:'µm',WalkY:'µm',Curvature:'mm⁻¹',Fluence:'J/cm²'}
export function recordFocus(id,f,e){
 const fields=[f.s,f.zr,f.spot,1000*f.slopeX,1000*f.slopeY,f.walkX,f.walkY,
  f.curvature,2*e*1e8/(Math.PI*f.spot**2)]
 return Object.fromEntries(Object.keys(focusUnits).map((k,j)=>[id+k,fields[j]]))
}
export function describe(p,r,id){
 const pp=id==='pp',rp=id==='rp'
 const optic=opticalId(p,id)
 const w0=pp?p.ppRadius:optic==='rp'?p.rpWaist:r.w0
 const s=r[id+'S'],zr=r[id+'ZR'],w=r[id+'Spot']
 const dx=r[id+'Dx'],dy=r[id+'Dy']
 const hx=r[id+'WalkX'],hy=r[id+'WalkY']
 const R=pp?p.tin/2:rp?r.rpRadius:r.radius
 const minor=pp?R:rp?r.rpMinor:r.minor
 const time=pp?0:rp?r.rpTime:p.delay
 const energy=pp?r.ppMJ:rp?effectiveRP(p,r):1000*r.joules
 const valid=!rp||!!r.rpValid
 const frac=pp?r.ppOverlap:rp?r.rpOverlap:r.overlap
 const zF=defaultTarget[optic]+p[keyZ[optic]]
 return {id,w0,s,zr,w,hx,hy,dx,dy,time,R,minor,valid,frac,zF,zT:zF+s,
   x0:dx-hx,y0:dy-hy,slopeX:r[id+'SlopeX'],slopeY:r[id+'SlopeY'],
   energy,peak:r[id+'Fluence'],center:r[id+'Fluence']*Math.exp(-2*(dx*dx+dy*dy)/w**2),
   strength:(w0/w)**2,invR:r[id+'Curvature'],n:s/zr,lambda:wave[optic],
   m2:optic==='mp'?p.m2:p[optic+'M2'],offset:Math.hypot(dx,dy)}
}
// Scan by changing the *waist* position. The selected pulse's incident
// target and its location cannot be changed by that same pulse's focus.
export function atPosition(p,r,id,s){
 const key=keyZ[opticalId(p,id)]
 return {...p,[key]:p[key]+r[id+'S']-s}
}
