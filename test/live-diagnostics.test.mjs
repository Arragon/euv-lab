import test from 'node:test'
import assert from 'node:assert/strict'
import {benchDefaults} from '../src/controls.mjs'
import {simulate} from '../src/model.mjs'
import {focusExample} from '../src/focus-scan.mjs'
import {clock,shotAt} from '../src/timeline.mjs'
import {cameras,profile,liveSample,liveCSV} from '../src/live-diagnostics.mjs'
import {dot,emissionImage} from '../src/metrology.mjs'
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const p={...focusExample(),...benchDefaults},r=simulate(p),c=clock(p,r)
test('5.4 · no main-pulse radiation at or before MP, including RP and a disabled seed',()=>{
 for(const opt of [{},{seed:0},{delay:0}]){
   const a={...p,...opt},b=simulate(a),k=clock(a,b)
   for(const t of [k.start,k.rp??0,k.mp,...(b.joules?[]:[k.peak,k.end])]){
    const v=liveSample(a,b,shotAt(a,b,t))
    assert.equal(v.power,0);assert.equal(v.scale,0)
    assert.deepEqual(v.images,[null,null]);assert.ok(v.ports.every(z=>z===0))
   }
 }
})
test('5.4 · power, solid angle and unit conversions close in both models and 3 arrangements',()=>{
 for(const resolved of [0,1])for(const layout of ['cymer','asml','schupp']){
  const a={...p,resolved},b=simulate(a),q=profile(a,b,layout)
  const mJ=kw=>kw.reduce((sum,z)=>sum+z,0)*q.dt*.001
  near(mJ(q.sourceKW)*b.hz*.001,b.plasma)
  near(mJ(q.sourceKW),q.shotMJ)
  q.portKW.forEach((kw,j)=>near(mJ(kw),q.epd[j].energy))
  assert.equal(q.portKW.length,layout==='asml'?6:4)
  near(q.peakKW,resolved?300.18834644:297.68804324,1e-6)
  if(!resolved&&layout==='cymer')near(q.maxPort,39.024244449,1e-6)
  if(resolved)near(q.peakKW,q.c.data.summary.peakBandMW*1000)
  assert.equal(liveCSV(q).split('\r\n').length,385)
 }
})
test('5.4 · two orthogonal views use one brightness reference over time and one 3D origin',()=>{
 near(dot(cameras[0].n,cameras[1].n),0)
 const state=shotAt(p,r,c.euv),a=liveSample(p,r,state),late=liveSample(p,r,shotAt(p,r,c.end))
 assert.ok(a.scale>late.scale)
 assert.equal(a.power,a.q.peakKW)
 for(const [i,port] of cameras.entries()){
   const m=emissionImage(p,r,port,'broad',state.frame.t,600)
   const d=[r.ux,r.uy-70,r.uz].map(u=>u*state.dt*.001)
   near(a.images[i].cu-m.cu,dot(d,port.u),.05)
   near(a.images[i].cv-m.cv,dot(d,port.v),.05)
   assert.ok(a.images[i].total>.98)
 }
 const uv=liveSample(p,r,state,'asml','euv')
 assert.equal(uv.power,a.power)
 assert.notEqual(uv.images[0].du,a.images[0].du)
 assert.equal(uv.ports.length,6)
})
test('5.4 · backward scrubbing, moving the trigger and changing pointing never reuse a stale gate',()=>{
 const first=liveSample(p,r,shotAt(p,r,c.euv))
 const p2={...p,x:100,delay:2.4},r2=simulate(p2)
 const old=liveSample(p2,r2,shotAt(p2,r2,c.euv))
 assert.equal(old.power,0)
 const next=liveSample(p2,r2,shotAt(p2,r2,clock(p2,r2).euv))
 assert.notEqual(next.power,first.power)
 assert.notEqual(next.images[0].cu,first.images[0].cu)
 const back=liveSample(p,r,shotAt(p,r,c.euv))
 assert.deepEqual(back.ports,first.ports);near(back.images[1].cv,first.images[1].cv)
})
