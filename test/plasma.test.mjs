import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {defaults,simulate,plasmaKeys,opticsKeys,reference} from '../src/model.mjs'
import {parseFile,snapshot} from '../src/records.mjs'
import {criticalDensity,table,trace,traceCSV,timeFrame,angular,spectrum,escape,solvePlasma,effectiveTemperature} from '../src/plasma.mjs'
import {scan,scanCSV} from '../src/spectroscopy.mjs'
import {budget} from '../src/validation.mjs'
const p={...defaults,resolved:1,rp:1,z:3,ppRadius:60,ppSeed:4}
const result=simulate(p),run=q=>simulate({...p,...q})
const near=(x,y,d=1e-11)=>assert.ok(Math.abs(x-y)<=d*Math.max(Math.abs(y),1),x+' ≠ '+y)
test('4.0 import defaults to quick CE and rejects partial or non-binary controls',()=>{
 const inputs=Object.fromEntries(Object.entries(defaults).filter(([k])=>!opticsKeys.includes(k)&&!plasmaKeys.includes(k)))
 const unpack=v=>parseFile(JSON.stringify({version:'4.0.0',inputs:v,output:{ifW:99}}))
 assert.deepEqual(unpack(inputs),defaults)
 assert.throws(()=>unpack({...inputs,resolved:1}))
 assert.throws(()=>run({resolved:.5}))
 near(simulate(unpack(inputs)).ifW,206.2714,1e-6)
 assert.deepEqual(parseFile(JSON.stringify(snapshot(p))),p)
 for(const k of ['ce','acceptance','ifW','sourceSigma','dose'])near(run({resolved:0,opacity:0,gradient:180,tail:45,contrast:1})[k],run({resolved:0})[k])
 assert.equal(Object.keys(result).length,211)
 assert.equal(Object.keys(p).length,61)
})
test('analytic cutoff, S42 temperature reference and limits',()=>{
 near(criticalDensity(10.6),9.92216e24,1e-6)
 near(criticalDensity(1.06)/criticalDensity(10.6),100)
 near(escape(0),1);near(escape(1),1-1/Math.E);near(escape(1e-10),1,1e-10)
 assert.equal(table.length,9)
 assert.ok(Math.sqrt(table.reduce((s,[F,T])=>s+(effectiveTemperature(F)-T)**2,0)/9)<.75)
})
test('incident, absorbed, kinetic, thermal and band energies close within each shot',()=>{
 for(const params of [{},{seed:0},{rp:0},{tail:25,width:40,relax:.25},{rpX:120,ppX:50,opacity:4},{z:-3,gradient:5,contrast:0},{rpMJ:20,gradient:180,tail:85,relax:8,width:8}]){
  const q={...p,...params},r=simulate(q),data=trace(q,r)
  const integral=k=>data.frames.reduce((s,x)=>s+x[k]*data.dt*.001,0)
  near(integral('laserMW'),r.joules)
  near(integral('absMW'),r.absorbedJ)
  near(integral('radMW'),r.radiatedJ)
  near(integral('euvMW'),r.band2J)
  near(r.absorbedJ+r.unabsorbedJ+r.uncoupledJ,r.joules)
  near(r.kineticJ+r.radiatedJ+r.thermalJ,r.absorbedJ)
  near(r.band2J,r.band4J*r.backFraction)
  near(r.ceTime*r.joules,r.band2J)
  near(r.ifW,r.band2J*r.hz*budget(q,r).transfer)
  assert.ok(r.band4J+r.reprocessedJ<=r.radiatedJ)
  let stored=0
  for(const x of data.frames){
   stored+=data.dt*(x.absMW-x.radMW/.72)
   near(stored,x.internalMJ,1e-9)
   assert.ok(x.ne>=0&&x.ne<=r.critical&&x.Z>=0&&x.Z<=50)
   assert.ok(x.euvMW>=0&&x.euvMW<=x.radMW&&x.absMW<=x.laserMW+1e-10)
  }
 }
})
test('no drive produces no hot charge, emission or detector signal',()=>{
 const q={...p,seed:0},r=simulate(q)
 for(const k of ['absorbedJ','peakTe','meanCharge','peakNe','port1','band4J','reprocessedJ','ifW'])assert.equal(r[k],0)
 assert.ok(trace(q,r).frames.every(x=>x.Te===0&&x.Z===0&&x.euvMW===0))
 assert.ok(spectrum(r).points.every(a=>a[1]===0))
})
test('384 time bins converge in integrated CE for the example, CSV rows match solver',()=>{
 const d=trace(p,result),fine=solvePlasma(p,result,4.2,1536)
 assert.ok(Math.abs(result.ceTime/fine.summary.ceTime-1)<.00002)
 assert.equal(timeFrame(d,result.timePeak).euvMW,result.peakBandMW)
 assert.equal(timeFrame(d,-500),d.frames[0]);assert.equal(timeFrame(d,500),d.frames.at(-1))
 const dump=traceCSV(d).trim().split('\r\n')
 assert.equal(dump.length,385);assert.equal(dump[0].split(',').length,16)
 near(+dump.at(-1).split(',').at(-1),1000*result.band2J)
 assert.ok(result.timePeak>0&&run({relax:5}).timePeak>result.timePeak)
 assert.ok(run({tail:25}).timePeak!==result.timePeak)
})
test('opacity redistributes radiation without changing absorbed power or upstream state',()=>{
 const a=run({opacity:0}),b=run({opacity:2}),c=run({opacity:4})
 for(const k of ['absorbedJ','coupling','radiatedJ','tiltDeg','joules'])near(a[k],c[k])
 near(a.reprocessedJ,0);near(a.band4J,c.band4J+c.reprocessedJ)
 assert.ok(a.ifW>result.ifW&&result.ifW>b.ifW&&b.ifW>c.ifW)
 assert.ok(run({gradient:110}).absorbedJ>result.absorbedJ)
 assert.ok(run({rp:0}).absorbedJ!==result.absorbedJ)
 near(run({rc:45}).ce,result.ce);near(run({rc:45}).ifW,result.ifW*.75)
})
test('tilted 4π distribution agrees with separate azimuth and polar quadrature',()=>{
 const omega=4.2
 const isotropic=angular(53,.71,0,omega)
 near(isotropic.backFraction,.5);near(isotropic.angularAcceptance,omega/(2*Math.PI))
 for(const t of [0,25,70]){
  const a=angular(t,.85,.86,omega)
  const count=960,N=72
  function integrate(lo,hi){
   let total=0
   for(let j=0;j<count;j++)for(let k=0;k<N;k++){
    const u=lo+(j+.5)*(hi-lo)/count
    const c=u*Math.cos(t*Math.PI/180)+Math.sqrt(1-u*u)*Math.sin(t*Math.PI/180)*Math.cos(2*Math.PI*k/N-.85)
    total+=.14+.86*Math.cos(Math.acos(c)/2)**4
   }
   return total*(hi-lo)/(N*count)
  }
  near(integrate(0,1)/integrate(-1,1),a.backFraction,1e-6)
  near(integrate(1-omega/(2*Math.PI),1)/integrate(0,1),a.angularAcceptance,1e-6)
 }
})
test('PP offset rotates the three-port pattern and changes MP and IF',()=>{
 const a=run({ppX:38}),b=run({ppX:-38})
 assert.ok(a.port1>a.port2&&b.port1<b.port2&&a.mpDx>0&&a.tiltDeg>0)
 near(a.port2,a.port3);near(a.ifW,b.ifW,1e-7);near(a.band4J,b.band4J,1e-7)
 assert.ok(a.angularAcceptance<result.angularAcceptance&&a.ifW<result.ifW)
 const c=run({contrast:0,ppX:38})
 near(c.port1,c.port2);near(c.band4J,a.band4J);near(c.port1*4*Math.PI,1000*c.band4J)
})
test('digitized shape integrates to modeled 2π band energy, clips only the shape outside S42',()=>{
 for(const r of [result,reference,run({z:6})]){
  const {points,mix}=spectrum(r)
  assert.ok(mix>=0&&mix<=1&&points.every(a=>a[1]>=0))
  let area=0
  for(let j=0;j<2700;j++){
   const x=13.365+.0001*(j+.5),k=Math.floor((x-12.9)/.025)
   area+=.0001*(points[k][1]+(x-points[k][0])/.025*(points[k+1][1]-points[k][1]))
  }
  near(area,r.band2J*1000,1e-8)
 }
})
test('S42 comparison varies defocus alone at fixed MP energy and target size, retains disagreement',()=>{
 const a=scan()
 for(const row of a){
  near(row.energy,501.38,1e-5);near(row.diameter,299.33,1e-5)
  near(row.F,row.fluence);near(row.ifW,row.ifMJ*50)
  assert.ok(row.ifMJ<2.5)
 }
 assert.equal(scanCSV(),readFileSync(new URL('../docs/validation/S42-scan.csv',import.meta.url),'utf8'))
})
