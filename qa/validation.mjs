import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {reference,defaults,proxy,simulate} from '../src/model.mjs'
import {shotAtSpeed,attribution,radiusStats,budget,sensitivity,massPoints,diameterPoints,referencePair,currentCSV} from '../src/validation.mjs'
const folder=new URL('../docs/validation/',import.meta.url)
const read=f=>readFileSync(new URL(f,folder),'utf8')
const write=(f,s)=>writeFileSync(new URL(f,folder),s)
const dump=(name,rows)=>write(name,[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).join(','))].join('\n')+'\n')
const series=read('liu-fig4a.csv').trim().split(/\r?\n/).slice(1).map(row=>row.split(',').map(Number))
const {comparisons,...all}=radiusStats(series)
const {comparisons:_,...subset}=radiusStats(series.filter(x=>x[0]<=35))
const {comparisons:__,...late}=radiusStats(series.filter(x=>x[0]<=35&&x[3]>=1.6))
const change=attribution()
for(const [version,caseName] of [[2,'before'],[3,'after']]){
 const original=JSON.parse(read('v'+version+'-baseline.json'))
 const calc=change[caseName],out=original.output
 for(const [k,v] of Object.entries(original.inputs))assert.equal(v,defaults[k],k)
 for(const key of ['drive','waist','ppMJ','response','expansion'])assert.ok(Math.abs(reference[key]-out[key])<1e-8,key)
 for(const [key,value] of Object.entries({diameter:2*out.radius,sheet:out.sheet??1,h:out.thickness,transfer:out.ifW/out.plasma,...out}))
   if(key in calc)assert.ok(Math.abs(calc[key]-value)<3e-7*Math.max(1,Math.abs(value)),key)
}
const b=budget(defaults,reference)
const speed=[30,40,50,60,75,90,100,116.268,125,150].map(shotAtSpeed)
const results={change,all,subset,late,speed,net:b,required:sensitivity(defaults,reference),
 benchmarkIF:[reference.ce,.037,.045,.05,.06].map(ce=>({ce,modelEta:b.ifAtTotalCE(ce),historicalEta:reference.drive*ce*referencePair})),
 shape:diameterPoints.map(([diameter,readCE_pct])=>({diameter,readCE_pct,proxyNoThickness_pct:100*proxy.ceScale*reference.response*(-Math.expm1(-(diameter**2)/(2*reference.waist**2)))})),
 thickness:massPoints.map(([h,ce])=>({nm:h,fig5CE_pct:ce,relativePublished:ce/massPoints[0][1],relativeProxy:h/100})),
 aged:[0,48].map(hours=>{const p={...defaults,hours};const r=simulate(p);return {hours,film:r.filmNm,relativeLoss:1-r.retention,ifW:r.ifW}})}
write('summary.json',JSON.stringify(results,null,2)+'\n')
write('baseline-budget.csv',currentCSV(defaults,reference))
dump('liu-residuals.csv',comparisons.map(r=>({D0_um:r.diameter,Epp_mJ:r.energy,v0_mps:r.speed,t_us:r.time,observedRadius_um:r.measured,linearRadius_um:r.linear,capillaryRadius_um:r.capillary,errorLinear_um:r.linear-r.measured,errorCapillary_um:r.capillary-r.measured})))
dump('speed-sweep.csv',speed);dump('required.csv',results.required);dump('ce-compare.csv',results.shape);dump('mass-compare.csv',results.thickness)
console.log(JSON.stringify({change,net:b,required:results.required,all,subset,late,shape:results.shape},null,1))
for(const v of speed)console.log(v.speed,...[v.diameter,v.h*1000,v.overlap*100,v.ce*100,v.ifW].map(x=>x.toFixed(2)))
