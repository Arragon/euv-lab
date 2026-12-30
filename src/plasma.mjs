import {cal,bindCalibration} from './calibration.mjs'
// S42 Fig. 6, lower panel. An effective temperature inferred from line
// ratios, NOT an instantaneous Thomson measurement. See PHYSICS §9.
import spectra from './torretti.json' with {type:'json'}
const electronMass=9.1093837e-31,charge=1.602176634e-19,epsilon=8.8541878128e-12,
 c=299792458,tinMass=118.71*1.6605390666e-27
export const criticalDensity=um=>epsilon*electronMass*(2*Math.PI*c/(um*1e-6)/charge)**2
export let constants
let critical
bindCalibration(values=>{
 const laserUM=values['ffa.mpWave']
 constants=Object.freeze({electronMass,charge,epsilon,c,tinMass,laserUM,
  ...Object.fromEntries(Object.entries(values).filter(([k])=>k.startsWith('radiation.')).map(([k,v])=>[k.split('.')[1],v]))})
 critical=criticalDensity(laserUM)
})
export const table=spectra.temp
const coefficient=Math.exp(table.reduce((s,[F,T])=>s+Math.log(T/F**.2),0)/table.length)
export const effectiveTemperature=F=>constants.tempScale*coefficient*F**.2
const sat=x=>Math.min(1,Math.max(0,x))
export const escape=tau=>tau>0?-Math.expm1(-tau)/tau:1
// S46 Eq.1 with gamma=4. Polar axis is opposite the recoil direction.
// The integral over all azimuths at fixed cos(theta) is quadratic in mu.
export function angular(tiltDeg,azimuth,contrast,omega){
 const tilt=tiltDeg*Math.PI/180,a=Math.cos(tilt),b=Math.sin(tilt)
 const base=1-contrast
 const c0=base+contrast*(1+b*b/2)/4,c1=contrast*a/2,c2=contrast*(a*a-b*b/2)/4
 const primitive=u=>u*(c0+u*(c1/2+u*c2/3))
 const full=primitive(1)-primitive(-1),back=primitive(1)
 const intensity=(mu,phi)=>base+contrast*((1+mu*a+b*Math.sqrt(Math.max(0,1-mu*mu))*Math.cos(phi-azimuth))/2)**2
 return {backFraction:back/full,angularAcceptance:(back-primitive(1-omega/(2*Math.PI)))/back,
  relative:(mu,phi)=>intensity(mu,phi)*2/full}
}
// A reduced energy balance for a single effective column. The step clock is
// independent of the UI. Energies in J, time in ns, lengths in µm.
export function solvePlasma(p,r,omega=cal['collector.omega'],steps=384){
 const drive=r.joules
 const nominalF=drive*1e8/(Math.PI*r.waist**2)
 const available=drive*r.coupling
 const F=nominalF*Math.exp(-2*((r.sx-r.bx)**2+(r.sy-r.by)**2)/r.waist**2)
 const T0=effectiveTemperature(F)
 const angle=angular(r.tiltDeg,r.azimuth,p.contrast/100,omega)
 const {backFraction,angularAcceptance}=angle
 const rise=p.width*(1-p.tail/100),fall=p.width*p.tail/100
 const begin=-4*rise,end=4*fall+9*p.relax,dt=(end-begin)/steps
 const pulse=t=>Math.exp(-Math.LN2*(t/(t<0?rise:fall))**2)
 const times=Array.from({length:steps},(_,j)=>begin+(j+.5)*dt)
 const norm=times.reduce((s,t)=>s+pulse(t),0)
 const s0=Math.hypot(cal['ce.sigma'],r.emitSigma)
 const cloudWeight=r.coupling?r.cloudCoupling/r.coupling:0
 const L0=p.gradient+cloudWeight*r.cloudDepth
 const mass=r.dropNg*1e-12*r.sheet
 const frames=[]
 let deposited=0,rejected=0,stored=0,radiated=0,kinetic=0,escaped=0,trapped=0
 let expansion=0,signal=0,prior=0,maxLaser=0,peakIndex=0
 let sumT=0,sumWidth=0,sumDepth=0,sourceTime=0
 for(const t of times){
   const I=pulse(t),E=drive*I/norm,incident=available*I/norm
   // A finite response time for the driving envelope. The time-dependent
   // extension of the S42 fluence scaling is an explicit hypothesis.
   const release=-Math.expm1(-dt/p.relax)
   const mid=signal+(I-signal)*(-Math.expm1(-.5*dt/p.relax))
   signal+=(I-signal)*release
   const Te=available?T0*(mid*cal['thermal.width']/p.width)**.2:0
   const Z=Math.min(50,cal['thermal.charge']*Math.sqrt(Te/cal['thermal.temperature']))
   const cs=Math.sqrt(Z*Te*charge/tinMass)*.001 // µm/ns
   const growth=constants.expansion*cs*dt*sat(Te/cal['thermal.excitation']),distance=expansion+.5*growth
   const length=L0+distance,spot=Math.hypot(s0,constants.lateral*distance)
   expansion+=growth
   const area=constants.coreArea*spot*spot
   // Charge/mass budget of an exponential underdense corona. A denser
   // reservoir may exist behind the cut-off. No propagation above cutoff.
   const maxRatio=mass*Z/(tinMass*critical*area*length*1e-18)
   const ratio=sat(maxRatio),ne=ratio*critical
   const tauL=constants.tauLaser*length/cal['thermal.depth']*ratio**2*(Z/cal['thermal.charge'])*(cal['thermal.temperature']/Math.max(Te,cal['thermal.floor']))**1.5
   const abs=incident*(-Math.expm1(-tauL))
   deposited+=abs;rejected+=incident-abs
   // Exact bin update for uniform absorbed power and first-order cooling.
   const loss=stored*release+abs*(1-release*p.relax/dt)
   stored+=abs-loss
   const rad=loss*constants.radShare
   radiated+=rad;kinetic+=loss-rad
   // Tin charge-state window, then homogeneous-slab escape. The trapped
   // share is redistributed within the radiation budget, never added twice.
   const tau=p.opacity*ratio*length/cal['thermal.depth']
   const eta=constants.thinShare*Math.exp(-.5*((Te-constants.tempPeak)/constants.tempWidth)**2)*sat(Te/cal['thermal.excitation'])
   const thin=rad*eta,ib=thin*escape(tau)
   trapped+=thin-ib;escaped+=ib
   sumT+=ib*Te;sumWidth+=ib*spot**2;sumDepth+=ib*length;sourceTime+=ib*t
   const euvMW=ib*backFraction*1000/dt,laserMW=E*1000/dt
   if(euvMW>prior){prior=euvMW;peakIndex=frames.length}
   maxLaser=Math.max(maxLaser,laserMW)
   frames.push({t,laserMW,absMW:abs*1000/dt,Te,Z,ne,length,spot,
     ratio,tauL,tau,escape:escape(tau),euvMW,internalMJ:stored*1000,
     radMW:rad*1000/dt,cumulativeMJ:escaped*backFraction*1000})
 }
 const peak=frames[peakIndex],ib2=escaped*backFraction
 const summary={fluence:F,critical,flowLength:escaped?sumDepth/escaped:0,
   meanTe:escaped?sumT/escaped:0,peakTe:prior?peak.Te:0,meanCharge:prior?peak.Z:0,
   peakNe:prior?peak.ne:0,peakTau:prior?peak.tau:0,
   availableJ:available,uncoupledJ:drive-available,unabsorbedJ:rejected,absorbedJ:deposited,
   absorbedFraction:drive?deposited/drive:0,thermalJ:stored,kineticJ:kinetic,
   radiatedJ:radiated,reprocessedJ:trapped,band4J:escaped,band2J:ib2,
   bandShare:radiated?escaped/radiated:0,backFraction,angularAcceptance,
   timePeak:prior?peak.t:0,timeMean:escaped?sourceTime/escaped:0,peakBandMW:prior,
   plasmaSigma:escaped?Math.sqrt(sumWidth/escaped):s0,ceTime:drive?ib2/drive:0}
 // Equal-solid-angle ideal monitors at 55°, spaced by 120°. Report radiant
 // energy per solid angle (mJ/sr), not a detector voltage or the IF power.
 for(let j=0;j<3;j++)summary['port'+(j+1)]=1000*escaped/(4*Math.PI)*angle.relative(Math.cos(cal['angular.theta']*Math.PI/180),(cal['angular.phi'+(j+1)]-90)*Math.PI/180)
 return {frames,summary,peakIndex,maxLaser,dt,begin,end}
}
// Scalar state snapshots stay serializable. Reuse the trace when rendering
// the same snapshot instead of integrating again for each camera change.
const cache=new WeakMap()
export function trace(p,r){
 if(!cache.has(r))cache.set(r,solvePlasma(p,r))
 return cache.get(r)
}
export function timeFrame(data,value){
 const index=Math.min(data.frames.length-1,Math.max(0,Math.floor((value-data.begin)/data.dt)))
 return data.frames[index]
}
export function traceCSV(data){
 const keys=Object.keys(data.frames[0])
 const labels=['time_ns','laser_MW','absorbed_MW','Te_eV','mean_charge','ne_m-3','scale_um','spot_sigma_um','ne_over_nc','tau_laser','tau_EUV','escape','band_2pi_MW','thermal_mJ','radiated_MW','cumulative_2pi_mJ']
 return '\uFEFF'+[labels.join(','),...data.frames.map(row=>keys.map(k=>row[k]).join(','))].join('\r\n')
}
// Conditional spectrum anchored to the *integrated* 2π energy. Only the
// normalized shape 12.9–15.725 nm is borrowed from S42 Fig.3 (90° port).
export function spectrum(r){
 const mix=sat((r.fluence-300)/480)
 const points=spectra.low.map((v,j)=>[12.9+j*.025,v+(spectra.high[j]-v)*mix])
 const integral=(a,b)=>points.slice(1).reduce((s,[x,y],j)=>{
   const [x0,y0]=points[j],lo=Math.max(a,x0),hi=Math.min(b,x)
   const val=t=>y0+(y-y0)*(t-x0)/(x-x0)
   return hi>lo?s+(hi-lo)*(val(lo)+val(hi))/2:s
 },0)
 const factor=1000*r.band2J/integral(13.365,13.635)
 return {points:points.map(([x,v])=>[x,v*factor]),bandMJ:factor*integral(13.365,13.635),mix}
}
