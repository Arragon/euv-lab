// Keep the version comparison separate from current controls. No empirical
// points are used for fitting the workbench. SI except where specified.
import {reference,defaults,proxy} from './model.mjs'
import {morphology} from './evolution.mjs'

const ratio=(n,d)=>d>0?n/d:null
export const referencePair=43/200 // S36, clean IF/plasma, angular basis not detailed
// S31 Fig 7. Approximate readings only, PP samples. D in µm, CE in %.
// Two symbols around 205 µm are not included because of superposition.
export const diameterPoints=[[48,2.0],[118,2.4],[149,2.5],[256,2.6],[390,4.0]]
// S27 Fig 5 at 400 mJ. Approximate simulation data. Not measurements.
export const massPoints=[[100,6.15],[50,5.60],[33,5.05]]

export function budget(p,r){
 const geometry=r.acceptance, mirror=geometry*r.rcEffective
 const gas=Math.exp(-p.gas),band=p.spf/100
 const transfer=mirror*gas*band*r.through
 const scanner=.5*(p.r/100)**10*(p.pel/100)**2*(p.mask/100)*(p.na/.33)**2
 const usable=r.plasma>0
 return {geometry,mirror,gas,band,transfer,scanner,
  laserIF:ratio(r.ifW,r.drive),laserWafer:ratio(r.wafer,r.drive),
  pulseJ:r.joules, fwhmUM:r.waist*Math.sqrt(2*Math.log(2)),
  thicknessResponse:Math.min(1,r.thickness/proxy.thicknessUM),
  pulseCount:p.hours*3600*r.hz, sheetNg:r.sheet*r.dropNg,
  inferredCe:watts=>usable?ratio(watts,r.drive*transfer):null,
  requiredTransfer:watts=>ratio(watts,r.plasma),
  ifAtTotalCE:fraction=>usable?r.drive*fraction*transfer:null,
  waferDoseFromIF:watts=>1e5*watts*scanner/(26*p.speed)}
}

// Exact centred Gaussian integration. z = R²/(2σ²).
// Var(X | circle) = σ² (1 - z / expm1(z)), from the radial second moment.
export function centered(radius,sigma){
 const z=radius*radius/(2*sigma*sigma)
 return {fraction:-Math.expm1(-z),sigma:sigma*Math.sqrt(z===0?0:1-z/Math.expm1(z))}
}
// Reconstruct JUST the two nominal shots, with the same optics as 2.0/3.0.
// Independent analytic aperture and spot integration, including IF image width.
export function nominalShot(radius,sheet){
 const p=defaults,r=reference
 const h=p.tin**3*sheet/(6*radius**2)
 const hFactor=Math.min(1,h/proxy.thicknessUM)
 const spot=centered(radius,r.waist/2)
 const ce=proxy.ceScale*spot.fraction*r.response*hFactor
 const plasma=ce*r.drive
 const sigma=Math.hypot(12e-3*Math.hypot(spot.sigma,15),.48)
 const through=centered(p.stop/2,sigma).fraction
 const transfer=proxy.omega/(2*Math.PI)*p.rc/100*Math.exp(-p.gas)*p.spf/100*through
 const ifW=plasma*transfer,dose=budget(p,r).waferDoseFromIF(ifW)
 return {diameter:2*radius,sheet,h,hFactor,overlap:spot.fraction,ce,plasma,sigma,through,transfer,ifW,dose}
}
export function attribution(){
 const p=defaults,r=reference
 const before=nominalShot(p.tin/2+r.expansion*p.delay,1)
 const after=nominalShot(r.radius,r.sheet)
 const intermediate=after.plasma*before.transfer
 return {before,after,intermediate,sourceChange:intermediate-before.ifW,
  apertureChange:after.ifW-intermediate,difference:after.ifW-before.ifW,
  reduction:1-after.ifW/before.ifW}
}
export function shotAtSpeed(speed){
 const shape=morphology(defaults.tin,speed,defaults.delay)
 return {speed,...nominalShot(shape.radius,shape.sheet)}
}
export function radiusStats(rows){
 const comparisons=rows.map(([diameter,energy,speed,time,measured])=>{
  const linear=diameter/2+speed*time
  const capillary=morphology(diameter,speed,time).radius
  return {diameter,energy,speed,time,measured,linear,capillary}
 })
 const errors=key=>{
  const mean=fn=>comparisons.reduce((sum,a)=>sum+fn(a[key]-a.measured,a.measured),0)/comparisons.length
  return {mape:mean((e,r)=>Math.abs(e/r)),mae:mean(e=>Math.abs(e)),bias:mean(e=>e),rmse:Math.sqrt(mean(e=>e*e))}
 }
 return {n:rows.length,comparisons,linear:errors('linear'),capillary:errors('capillary')}
}
// Independent CE budgets for externally specified net conversion efficiency.
// Never apply overlap, intensity or sheet penalties to the supplied ratio.
export function sensitivity(p,r){
 const b=budget(p,r)
 return [210,250,382.17,500].map(watts=>({watts,requiredCE:b.inferredCe(watts),requiredTransfer:b.requiredTransfer(watts)}))
}
export function currentCSV(p,r){
 const b=budget(p,r)
 const rows=[['quantity','value','unit'],['incident_main',r.drive,'W'],['cold_geometric_overlap',r.overlap,'1'],['CE_proxy_2pi',r.ce,'1'],['in_band_2pi',r.plasma,'W'],['accepted_angular_fraction',b.geometry,'1'],['effective_reflectivity',r.rcEffective,'1'],['after_collector',r.collect,'W'],['gas',b.gas,'1'],['SPF',b.band,'1'],['IF_stop',r.through,'1'],['model_transfer_2pi_IF',b.transfer,'1'],['IF_power',r.ifW,'W'],['IF_wafer_bright',b.scanner,'1'],['dose',r.dose,'mJ/cm2']]
 if(p.resolved)rows.push(['absorbed',r.absorbedJ,'J'],['band_4pi',r.band4J,'J'],['band_2pi',r.band2J,'J'],['F',r.fluence,'J/cm2'],['mean_Te',r.meanTe,'eV'],['tau_at_peak',r.peakTau,'1'])
 if(p.rp)rows.push(['rp_valid',r.rpValid,'1'],['rp_intercepted',r.rpCaptured,'mJ'],['residual_coupling',r.coldCoupling,'1'],['cloud_coupling',r.cloudCoupling,'1'],['combined_coupling',r.coupling,'1'])
 for(const row of sensitivity(p,r)){
  rows.push(['required_CE_at_'+row.watts+'W',row.requiredCE??'NA','1'],['required_transfer_at_'+row.watts+'W',row.requiredTransfer??'NA','1'])
 }
 return '\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')
}
