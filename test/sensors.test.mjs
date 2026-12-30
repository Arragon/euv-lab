import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults as p,simulate,reference as ref} from '../src/model.mjs'
import {detector,imageData} from '../src/diagnostics.mjs'
test('near-field integral scales with IF output',()=>{
  const integral=(v)=>imageData(3,v,simulate(v),512,512).pixels.reduce((s,x)=>s+x,0)
  const a=integral(p)
  for(const q of [{x:150},{delay:1.6},{stop:2},{stop:0},{gas:.35},{seed:65}]){
    const v={...p,...q}
    assert.ok(Math.abs(integral(v)/a-simulate(v).ifW/ref.ifW)<.002)
  }
})
test('diagnostic coordinates and dark state',()=>{
  const v={...p,x:100,y:50},b=simulate(v)
  const f=detector(0,v,b)
  assert.equal(f.sample(50,25),1);assert.ok(f.sample(0,0)<1)
  assert.ok(b.sx>0 && b.sy>0 && b.ix<0 && b.iy<0)
  const q={...v,seed:0},c=simulate(q)
  for(const i of [0,2,3])assert.ok(imageData(i,q,c,64,64).pixels.every(x=>x===0))
  assert.ok(detector(1,q,c).sample(0,0)<.1 && detector(1,q,c).sample(200,0)>.9)
})
