import {plasmaKeys,opticsKeys} from '../src/model.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate,reference} from '../src/model.mjs'
import {morphology,history,attenuationNm,coating,zones,sector} from '../src/evolution.mjs'
import {parseFile} from '../src/records.mjs'
import {chartData} from '../study/readings.mjs'
const run=(x={})=>simulate({...defaults,...x})
const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance, a+' vs '+b)
test('capillary formula has analytic speed and a peak at 2τ/(3√3)',()=>{
 const f=t=>morphology(25,50,t),m=f(0)
 close(m.radius,12.5);close(m.radialSpeed,50)
 close(f(m.peakTime).radialSpeed,0);assert.ok(f(3).radialSpeed<0)
 for(const t of [.01,1,2,2.9])close((f(t+.00001).radius-f(t-.00001).radius)/.00002,f(t).radialSpeed,1e-6)
 close(m.weber,7000*50**2*25e-6/.54);close(m.breakupTime**2,7000*(25e-6)**3/(6*.54)*1e12)
})
test('mass, sheet volume and rim volume agree across diameter, speed and phase',()=>{
 for(const d of [20,25,35])for(const v of [0,.5,50,100])for(let k=0;k<=60;k++){
  const s=morphology(d,v,k/20),a=[s.sheet,s.rim,s.ligaments,s.fragments]
  assert.ok(a.every(x=>x>=0&&x<=1))
  close(a.reduce((x,y)=>x+y),1)
  close(s.radius**2*s.thickness,d**3*s.sheet/6)
  close(Math.PI**2*s.radius*s.rimDiameter**2/2,Math.PI*d**3*s.rim/6)
  if(v===0||k===0)close(s.sheet,1)
 }
 assert.ok(run({delay:3,ppSeed:5}).fragments>reference.fragments)
})
test('feed, collection and deposition units, no double counting',()=>{
 const a=run(),b=run({freq:25})
 close(a.dropNg,7000*Math.PI*(25e-6)**3/6*1e12)
 close(a.tinFeed,a.dropNg*1e-9*50000*3600);close(b.deposition,a.deposition/2)
 close(a.toMirror,a.tinFeed*1e3*a.mobilized*45e-6);assert.ok(a.mobilized<=1)
 close(a.deposition*1e-9*.5*7310*1e6,a.toMirror)
 close(run({seed:0,ppSeed:0}).deposition,0)
 close(run({seed:0}).mobilized,a.fragments)
})
test('double pass at 13.5 nm, no backwards influence, dose and photons fall together',()=>{
 assert.ok(attenuationNm>14.7&&attenuationNm<14.9)
 const a=run({film:attenuationNm/2})
 close(a.retention,Math.exp(-1))
 for(const k of ['ifW','wafer','photons','dose','collect'])close(a[k]/reference[k],a.retention)
 for(const k of ['plasma','incident','through','ce','radius','drive'])close(a[k],reference[k])
 close(a.cleanIF,a.ifW+a.ifLost);close(a.cleanDose,a.dose+a.doseLost)
 close(a.scanStep,6);close(a.ifWidth,2.354820045*a.sigma)
})
test('sector averaging and cleaning bounds',()=>{
 const p={...defaults,hours:48},a=simulate(p),u=run({hours:48,bias:0})
 close(a.filmNm,u.filmNm);assert.ok(a.retention>u.retention)
 const ratio=Array.from({length:zones},(_,i)=>sector(p,a.deposition,48,i).remaining)
 close(a.retention,ratio.reduce((x,y)=>x+y)/zones)
 assert.ok(a.maxNm>a.minNm);close(coating(p,a.deposition,0).retention,1)
 const b=run({hours:48,clean:.1}),c=run({hours:48,clean:.6})
 close(b.minNm,0);assert.ok(b.maxNm>0&&b.dose>a.dose)
 close(c.filmNm,0);close(c.ifW,reference.ifW)
 close(run({hours:120,capture:0}).ifW,reference.ifW)
})
test('trend samples, chart domains and results agree',()=>{
 const p={...defaults,hours:48},r=simulate(p),rows=history(p,r)
 close(rows[0].ifW,reference.ifW);close(rows.at(-1).ifW,r.ifW)
 close(history(p,r,1)[0].dose,r.dose)
 for(let i=1;i<rows.length;i++)assert.ok(rows[i].dose<rows[i-1].dose)
 close(chartData(3,p,r).values.at(-1),r.ifW)
 close(chartData(2,p,r,2).at,p.delay/2)
 close(chartData(2,p,r,0).values[0],p.tin)
 for(const x of history(defaults,reference))close(x.ifW,reference.ifW)
})
test('version 2 migrates strict inputs, ignores cached metrics and starts at zero age',()=>{
 const old={...defaults,x:100}
 for(const key of ['capture','clean','hours','film','bias','rp','rpX','rpY','rpMJ','rpLead','rpWaist','ppRadius',...plasmaKeys,...opticsKeys])delete old[key]
 const read=()=>parseFile(JSON.stringify({version:'2.0.0',inputs:old,output:{ifW:336.68}}))
 close(simulate(read()).ifW,run({x:100}).ifW);close(read().hours,0)
 delete old.tip;assert.throws(read)
})
