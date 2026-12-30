import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate} from '../src/model.mjs'
import {trace} from '../src/plasma.mjs'
import {plumeField,plumeSamples,plumeValue} from '../src/plume.mjs'
import {volumeData} from '../study/plume-volume.mjs'

const p={...defaults,resolved:1,rp:1,z:3,ppRadius:60,ppSeed:4}
const r=simulate(p)
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`)
const mean=(samples,key)=>samples.reduce((a,q)=>a+q.w*q[key],0)

test('both camera bands redistribute the time-bin signal without changing the source',()=>{
 const before=JSON.stringify(r)
 const t=r.timePeak,g=plumeField(p,r,t)
 assert.equal(g.frame,trace(p,r).frames[trace(p,r).peakIndex])
 for(const [band,power] of [['euv',g.frame.euvMW],['broad',g.frame.radMW]]){
   const a=plumeSamples(p,r,t,band)
   assert.ok(a.length>1000&&a.every(q=>q.w>0&&Object.values(q).every(Number.isFinite)))
   close(a.reduce((sum,q)=>sum+q.w*power,0),power)
   close(mean(a,'x'),0);close(mean(a,'y'),0)
 }
 assert.equal(before,JSON.stringify(r))
 assert.throws(()=>plumeSamples(p,r,t,'invalid'))
})

test('unpowered and out-of-window frames are dark',()=>{
 const off={...p,seed:0},zero=simulate(off)
 assert.equal(plumeField(off,zero,0),null)
 for(const band of ['euv','broad']){
   assert.deepEqual(plumeSamples(off,zero,0,band),[])
   assert.deepEqual(plumeSamples(p,r,trace(p,r).end+1,band),[])
   assert.deepEqual(plumeSamples(p,r,NaN,band),[])
 }
})

test('curved cutoff blocks direct laser but leaves a denser emitting side',()=>{
 const g=plumeField(p,r)
 const centre=g.columns[(g.columns.length-1)/2]
 assert.ok(centre.cut&&centre.height>0)
 assert.ok(g.columns.some(c=>c.cut&&c.height<centre.height*.5))
 const front=plumeValue(centre,centre.height+.1)
 const back=plumeValue(centre,centre.height-.1)
 assert.equal(back.absorb,0)
 assert.ok(front.absorb>0&&back.euv>front.euv)
 assert.ok(plumeValue(centre,centre.height+1).density<front.density)
 const v=volumeData(g)
 assert.ok(v.absorption.z<v.emission.z&&v.emission.z<r.advance)
 const thin={...p,tin:20,ppRadius:45,ppSeed:6,delay:3,width:40,gradient:180,rpMJ:20,rpLead:800,z:-25}
 const tail=plumeField(thin,simulate(thin),105)
 assert.ok(tail.frame.ratio<1&&!tail.columns.some(c=>c.cut))
})

test('integrated 3D emission agrees with independently sampled camera centroids through the pulse',()=>{
 for(const q of [p,{...p,ppX:38},{...p,rpX:55},{...p,x:180}]){
   const state=simulate(q)
   const centres=[]
   for(const t of [-7,state.timePeak,19]){
     const v=volumeData(plumeField(q,state,t))
     const points=plumeSamples(q,state,t)
     for(const key of ['x','y','z'])close(mean(points,key),v.emission[key],.65)
     centres.push(v.emission)
   }
   assert.ok(centres[0].z>centres[1].z&&centres[1].z>centres[2].z)
   if(q.x)assert.ok(centres[1].x>15)
   if(q.rpX)assert.ok(centres[1].x<-1)
 }
})

test('mirroring prepulse offset mirrors the plume and preserves the longitudinal coordinate',()=>{
 const q={...p,ppX:38},m={...p,ppX:-38}
 const a=plumeField(q,simulate(q)),b=plumeField(m,simulate(m))
 const e=volumeData(a).emission,f=volumeData(b).emission
 close(e.x,-f.x);close(e.y,f.y);close(e.z,f.z)
 assert.ok(a.point(0,0,50).x>a.point(0,0,0).x)
 assert.ok(b.point(0,0,50).x<b.point(0,0,0).x)
})
