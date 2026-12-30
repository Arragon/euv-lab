import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate,workbenchDefaults as d,defaults} from '../src/model.mjs'
import {initialHeight,spacing,effectiveRP} from '../src/controls.mjs'
import {snapshot,parseFile} from '../src/records.mjs'
import {atPosition,describe} from '../src/focus.mjs'
import {centerBeam} from '../src/pointing.mjs'
import {position} from '../src/pulses.mjs'
const p={...d,rp:1,ppX:17,x:20,y:-30,tip:40,mpHX:2,mpHY:1.5,z:3}
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
test('S63 both peaks travel on one chief ray at distinct depths',()=>{
 const r=simulate(p),mp=describe(p,r,'mp'),rp=describe(p,r,'rp')
 for(const k of ['lambda','m2','zr','w0','zF','slopeX','slopeY'])close(mp[k],rp[k])
 close(r.bx-r.rpBx,(mp.zT-rp.zT)*mp.slopeX)
 close(r.by-r.rpBy,(mp.zT-rp.zT)*mp.slopeY)
 const nf=atPosition(p,r,'rp',0),a=simulate(nf)
 close(a.rpS,0);close(a.mpS,mp.zT-rp.zT)
 const b=simulate({...p,x:p.x+60})
 close(b.rpBx-r.rpBx,30);close(b.bx-r.bx,30)
 const q=centerBeam(p,r,'rp'),s=simulate(q)
 close(s.rpDx,0,1e-6);close(s.rpDy,0,1e-6);assert.notEqual(s.bx,r.bx)
})
test('energy is split once, including no driver and invalid lead',()=>{
 for(const q of [p,{...p,seed:0},{...p,seed:.1},{...p,rpLead:0},{...p,rp:0}]){
  const r=simulate(q)
  close(r.joules*1000+effectiveRP(q,r),r.ampJ*r.transmission*1000)
  if(!r.rpValid||!q.seed)assert.equal(r.rpCaptured,0)
 }
})
test('separate and paired two-colour steering retain independent M² and waist',()=>{
 for(const link of [0,1]){
  const q={...p,link},r=simulate(q),s=simulate({...q,x:q.x+60})
  close(s.rpBx-r.rpBx,link?30:0);close(s.bx-r.bx,30)
  close(describe(q,r,'rp').lambda,1.064)
  close(r.rpSpot,simulate({...q,z:12}).rpSpot)
 }
})
test('S62 feed-forward and fixed pointing are distinct, signed distances include both axes',()=>{
 for(const sync of [0,1]){
  const q={...d,sync,delay:2.4},r=simulate(q)
  close(initialHeight(q),sync?168:140)
  close(r.ty,sync?0:-28)
  close(position(q,r,q.delay).y,r.ty)
  const b={...q,x:50,y:-40,ppX:10,ppY:12},s=simulate(b),c=spacing(b,s)
  close(c.deltaX,initialHeight(q)+32);close(c.deltaY,15)
  close(c.transverse,Math.hypot(c.deltaX,c.deltaY))
  close(c.distance,Math.hypot(c.transverse,s.advance))
 }
})
test('v5.2 right-handed export and inverse, legacy v5.1 unchanged',()=>{
 const a=snapshot(p),r=simulate(p)
 assert.equal(a.inputs.x,-p.y);assert.equal(a.inputs.y,p.x)
 close(a.output.mpDx,-r.mpDy);close(a.output.ty,r.tx)
 assert.deepEqual(Object.keys(a.output).sort(),Object.keys(a.outputUnits).sort())
 assert.deepEqual(parseFile(JSON.stringify(a)),p)
 assert.deepEqual(parseFile(JSON.stringify(snapshot(defaults))),{...defaults})
 assert.throws(()=>simulate({...p,link:3}))
})
