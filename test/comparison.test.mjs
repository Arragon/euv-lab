import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compareChannel,compare,sampleAt,residual,grid} from '../connect/compare.mjs'
import {unpack,readInputs,checkFrame,timeOf} from '../connect/protocol.mjs'
import {simulate} from '../src/model.mjs'
const run=unpack(JSON.parse(readFileSync('fixtures/midnight.json','utf8')))
const f=run.frames[0],p=readInputs(f.inputs)
test('UTC midnight + 123 ns, geometry and virtual scalar bias survive roundtrip',()=>{
 assert.equal(timeOf(run,run.frames[10]),BigInt(Date.UTC(2026,0,2))*1000000n+123n)
 const g=grid(p,simulate(p),f.ppNs)
 const state=compare(run,f,g)
 assert.ok(Math.abs(state.values[0].percent-2.7)<1e-9)
 assert.ok(Math.abs(state.values[3].d-9)<1e-9)
 assert.equal(state.channels.P1.stats.n,1040)
 assert.equal(state.channels.E1.stats.n,64)
 const self=compare(run,f,g,f)
 assert.equal(self.channels.E1.stats.rmse,0)
 assert.equal(self.channels.S1.stats.mae,0)
})
test('Cross-clock and registered grids only. Reject invalid/missing reference instead of zero-filling',()=>{
 const a=f.measurements[0],e=f.measurements[4]
 for(const patch of [{quality:'bad'},{timeNs:String(timeOf(run,f)+201n)},{registration:'other'},{spanUm:a.spanUm+1}]){
  assert.ok(!compareChannel(run,f,{...a,...patch},a).stats)
 }
 assert.ok(!compareChannel(run,f,e,{...e,unit:'mV'}).stats)
 assert.ok(!compareChannel(run,f,e,{...e,startNs:1e6}).stats)
 assert.throws(()=>checkFrame(run,{...f,measurements:[e,{...e,channel:'E6'}]}))
 assert.throws(()=>checkFrame(run,{...f,scene:{...f.scene,depth:0}}))
 assert.throws(()=>checkFrame(run,{...f,scene:{...f.scene,center:[0,NaN,1]}}))
 assert.equal(sampleAt({startNs:3,periodNs:2,data:[2,4]},4),3)
 assert.equal(sampleAt({startNs:3,periodNs:2,data:[2,4]},6),null)
 assert.equal(sampleAt({startNs:3,periodNs:2,data:[2,null]},4),null)
 const q=residual([1,10,3],[4,6,null])
 assert.equal(q.n,2);assert.equal(q.bias,.5);assert.equal(q.max,4);assert.equal(q.mae,3.5);assert.equal(q.rmse,Math.sqrt(12.5))
})
