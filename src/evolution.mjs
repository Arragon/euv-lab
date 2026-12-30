import {cal,bindCalibration} from './calibration.mjs'
// Two different capillary-time conventions: Liu 2020 (R0) and Liu 2022/23
// (D0 with a factor 6). Do not substitute one for the other.
export let rho,surface
export function morphology(diameter,v,t) {
  const d=diameter*1e-6, R0=diameter/2
  const capTime=1e6*Math.sqrt(rho*(d/2)**3/surface)
  const breakupTime=capTime*Math.sqrt(8/6)
  const weber=rho*v*v*d/surface
  const z=Math.sqrt(3)/2*t/capTime
  const radius=R0+v*t*(1-z)**2
  const radialSpeed=v*(1-z)*(1-3*z)
  // Adapted from S24 (9,10). Weak deformation is blended to a sphere.
  const flat=Math.min(1,Math.max(0,(radius/R0-1)/1.5))
  const sheet=1-flat*(1-(1-z)**2)
  // S25 onset fit. Partition outside its study range is illustrative.
  const onset=weber>0?cal['impact.fragment']*breakupTime/weber:0
  const shed=weber>0?Math.max(0,1-onset/Math.max(1e-12,t)):0
  // S25 eq (7) is limited to t/tau_c <= 0.5. Freeze its coefficient
  // beyond the fitted domain, then bound the rim by remaining mass.
  const u=Math.min(.5,t/breakupTime)
  const rim=Math.min(1-sheet,flat*.26/(.93-u)*(u**3-2.79*u*u+1.72*u+.11))
  const outside=Math.max(0,1-sheet-rim)
  const fragments=outside*shed,ligaments=outside-fragments
  const volume=Math.PI*diameter**3/6
  const thickness=volume*sheet/(Math.PI*radius*radius)
  const rimDiameter=Math.sqrt(2*rim*volume/(Math.PI**2*radius))
  const dropNg=rho*Math.PI*d**3/6*1e12
  return {capTime,breakupTime,weber,peakTime:2*capTime/(3*Math.sqrt(3)),radius,radialSpeed,
    flat,sheet,rim,ligaments,fragments,thickness,rimDiameter,dropNg}
}

// Effective layer on collector sectors. Henke/CXRO Sn table, bracketing
// 13.5 nm. f2 -> linear intensity attenuation coefficient 2 re lambda n f2.
const photonEV=1239.841984/13.5
const f2=24.0449+(photonEV-91.5395)/(93.0201-91.5395)*(23.6857-24.0449)
let solid
export let attenuationNm,area
export const zones=36
bindCalibration(c=>{
 solid=c['collector.density'];area=c['collector.area']
 rho=c['drop.density'];surface=c['drop.tension']
 const atoms=solid/.11871*6.02214076e23
 attenuationNm=1e9/(2*2.8179403262e-15*13.5e-9*atoms*f2*c['collector.absorption'])
})

export function sector(p,rate,hour,i){
 const az=(i+.5)*2*Math.PI/zones
 const nm=Math.max(0,p.film+hour*(rate*(1+p.bias*.01*Math.cos(az))-p.clean))
 return {nm,remaining:Math.exp(-2*nm/attenuationNm)}
}
export function coating(p,rate,hour=p.hours){
 let remaining=0,filmNm=0,minNm=Infinity,maxNm=0
 for(let i=0;i<zones;i++){
  const {nm,remaining:ratio}=sector(p,rate,hour,i)
  remaining+=ratio;filmNm+=nm;minNm=Math.min(minNm,nm);maxNm=Math.max(maxNm,nm)
 }
 return {retention:remaining/zones,filmNm:filmNm/zones,minNm,maxNm,rcEffective:p.rc*.01*remaining/zones}
}

export function contamination(p,state,captured,hz){
 // Bookkeeping proxy, not an ablation calculation. An intact missed drop
 // goes to the catcher. Dispersed material never gets counted twice.
 const free=state.fragments+(state.cloudMass||0)
 const mobilized=free+(1-free)*(-Math.expm1(-captured/cal['collector.mobilize']))
 const tinFeed=state.dropNg*hz*3.6e-6 // ng x Hz -> g/h
 const toMirror=tinFeed*mobilized*p.capture*.001 // mg/h
 const deposition=toMirror*1e3/(area*solid) // nm/h
 return {mobilized,tinFeed,toMirror,deposition,...coating(p,deposition)}
}
// Hold inputs fixed for a hypothetical time trace. Include clean-reference
// power explicitly so an entirely obscured mirror requires no inverse division.
export function history(p,r,count=49){
 return Array.from({length:count},(_,i)=>{
  const t=count>1?p.hours*i/(count-1):p.hours
  const c=coating(p,r.deposition,t)
  return {hours:t,filmNm:c.filmNm,reflectance:c.rcEffective,ifW:r.cleanIF*c.retention,dose:r.cleanDose*c.retention}
 })
}
