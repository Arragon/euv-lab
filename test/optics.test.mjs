import {optics,normalAt,source,exit,collectorNormal,collectorPoint} from '../src/optics.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
const unit=d=>d.map(x=>x/Math.hypot(...d))
const diff=(a,b)=>a.map((v,i)=>v-b[i])
function check(A,B,C,normal){
 const n=unit(normal),inc=unit(diff(B,A)),out=unit(diff(C,B))
 const dot=inc.reduce((t,v,i)=>t+v*n[i],0)
 const bounce=inc.map((v,i)=>v-2*dot*n[i])
 assert.ok(Math.hypot(...diff(bounce,out))<1e-10)
}
test('ellipsoidal collector sends nominal plasma rays to IF',()=>{
 for(const r of [.23,.55,1,1.8,2.08])for(let t=0;t<6.28;t+=.2){
   const b=collectorPoint(r,t);check(source,b,exit,collectorNormal(b))
 }
})
test('four illumination mirrors, reticle and six projection mirrors obey central-ray reflection',()=>{
 assert.equal(optics.length,13)
 for(let i=1;i<optics.length-1;i++)check(...optics.slice(i-1,i+2),normalAt(i))
})
