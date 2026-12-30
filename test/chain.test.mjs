import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate,workbenchDefaults as p,validate,specs} from '../src/model.mjs'
import {tests,ledger,allocate,compareChain,perturb,comparisonCSV} from '../src/chain.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`)
test('power closure with and without shared lobes, depleted input, zero mirror, both plasma models',()=>{
 for(const resolved of [0,1])for(const link of [0,1,2])for(const seed of [0,.1,80])for(const rc of [0,60]){
  const q={...p,link,resolved,rp:1,seed,rc}
  const v=ledger(q)
  assert.ok(v.ok,v.errors.toString())
  if(rc===0||seed===0)close(v.rows.find(a=>a[0]==='dose')[3],0)
 }
})
test('allocation has symmetry, null factors and conservation for finite changes',()=>{
 const v=allocate([1,3,4],[2,6,4])
 close(v[0],18);close(v[1],18);close(v[2],0)
 const zero={...p,seed:0,film:5,stop:1,gas:.3}
 const d=compareChain(p,zero),inv=compareChain(zero,p)
 d.effects.forEach((e,i)=>close(e,-inv.effects[i]))
 close(d.effects.reduce((s,x)=>s+x),-simulate(p).ifW)
 assert.ok(d.ok&&inv.ok)
})
test('individual experiments are bounded, reversible and isolated',()=>{
 for(const [i,[k]] of tests.entries()){
  for(const val of [p[k],specs[k][2],specs[k][3]]){
   const a={...p,[k]:val},b=validate(perturb(a,i)),d=compareChain(a,b)
   assert.deepEqual(d.changes,[k])
   assert.ok(d.ok);assert.equal(a[k],val)
   if(k==='speed'){
    close(d.rows.find(row=>row.key==='ifW').delta,0)
    assert.ok(d.rows.find(row=>row.key==='dose').delta!==0)
   }
   if(k==='film')close(d.rows.find(row=>row.key==='plasma').delta,0)
   assert.ok(comparisonCSV(d).includes('百分点'))
  }
 }
})
import {importPair,exportPair,compareReceiver} from '../src/experiment.mjs'
test('A/B replays independent snapshots and validates EPD before applying either side',()=>{
 const B={...p,y:-60,delay:1.8},epd={layout:'asml',id:'E6',dt:22,diameter:4,distance:400,field:260}
 const text=exportPair(p,B,epd)
 assert.deepEqual(importPair(text),{A:p,B,epd})
 assert.throws(()=>importPair(text.replace('"asml"','"cymer"')))
 assert.throws(()=>importPair(exportPair(p,B,{...epd,field:0})))
 assert.throws(()=>importPair(exportPair(p,B,{...epd,dt:200})))
 assert.equal(compareReceiver(p,{...epd,dt:-1}).watts,0)
 assert.equal(compareReceiver(p,{...epd,dt:200}),null)
 const initial=compareReceiver(p,epd),scan=compareReceiver({...p,speed:600},epd)
 assert.deepEqual(initial,scan)
 assert.ok(initial.watts>0)
})
