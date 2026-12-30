import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate,defaults} from '../src/model.mjs'
import {comparePointing,zeroPointing,atTarget,fromPad} from '../src/pointing.mjs'

test('steering pad maps screen up to positive Y, corners to ±500 µrad',()=>{
 const q=fromPad(defaults,.6,.42)
 assert.equal(q.x,100);assert.equal(q.y,80)
 const {bx,by}=simulate(q)
 assert.equal(bx,50);assert.equal(by,40)
 assert.deepEqual(fromPad(q,-1,2),{...q,x:-500,y:-500})
 assert.deepEqual(fromPad(q,.5,.5),defaults)
})
test('isolating pointing holds scanner, pulse and target settings fixed',()=>{
 const p={...defaults,x:100,y:20,speed:510,seed:48,delay:2.1,err:-30}
 const {zero,current,difference:d}=comparePointing(p)
 assert.deepEqual(zero,simulate({...p,x:0,y:0}))
 for(const field of ['seedW','drive','tx','ty','radius','intensity','waist','cd'])assert.equal(d[field],0)
 for(const field of ['overlap','ce','ifW','dose'])assert.ok(d[field]<0)
 assert.equal(d.dose,current.dose-zero.dose)
})
test('pointing reset and target centering differ for a moving target',()=>{
 const p={...defaults,x:70,y:20,err:60,delay:1.25}
 const q=atTarget(p)
 assert.equal(q.x,120);assert.equal(q.y,105)
 assert.equal(simulate(q).delta,0)
 assert.ok(simulate(zeroPointing(q)).delta>0)
 const {difference}=comparePointing(q)
 assert.ok(difference.overlap>0)
 assert.ok(difference.ifW>0)
 assert.deepEqual(zeroPointing(q),{...p,x:0,y:0})
})
test('different signs give opposite IF offsets at fixed throughput',()=>{
 const a=simulate({...defaults,x:80,y:-60}),b=simulate({...defaults,x:-80,y:60})
 assert.equal(a.delta,50)
 assert.equal(a.ifW,b.ifW);assert.equal(a.ix,-b.ix);assert.equal(a.iy,-b.iy)
 assert.ok(a.ix<0 && a.iy>0)
})
