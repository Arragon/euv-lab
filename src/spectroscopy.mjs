// Independent of the active UI. Approximate two stated boundary conditions
// (energy and target diameter) before comparing a defocus scan with S42.
// Never use the published IF range to choose constants or normalize results.
import {defaults,simulate} from './model.mjs'
import {table,effectiveTemperature} from './plasma.mjs'
export const comparisonCase=Object.freeze({...defaults,seed:22,pre:35,gain:1000,transport:99,ppSeed:6,ppRadius:47,resolved:1})
export function scan(){
 const a=simulate(comparisonCase)
 return table.map(([F,T])=>{
  const w=Math.sqrt(a.joules*1e8/(Math.PI*F))
  const z=a.zr*Math.sqrt((w/a.w0)**2-1)-a.defocus
  const r=simulate({...comparisonCase,z})
  return {F,T,fit:effectiveTemperature(F),z,w,fluence:r.fluence,energy:r.joules*1000,diameter:2*r.radius,
    temperature:r.meanTe,ce:r.ce*100,ifMJ:r.mj,ifW:r.ifW}
 })
}
export const scanCSV=()=>{
 const rows=scan()
 return '\uFEFFS42_F_Jcm-2,S42_T_eV,fit_eV,z_mm,waist_um,F_model_Jcm-2,MP_mJ,diameter_um,T_EUV_eV,CE_percent,IF_mJ,IF_W\r\n'+rows.map(r=>Object.values(r).map(v=>Number(v.toPrecision(10))).join(',')).join('\r\n')
}
