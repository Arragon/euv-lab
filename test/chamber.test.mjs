import {test} from 'node:test'
import assert from 'node:assert/strict'
import {benchDefaults} from '../src/controls.mjs'
import {simulate} from '../src/model.mjs'
import {focusExample} from '../src/focus-scan.mjs'
import {chamberPulses,chamberScale} from '../study/chamber-life.mjs'

function shot(changes={}){
 const p={...focusExample(),...benchDefaults,...changes},r=simulate(p)
 const [pp,rp,mp]=chamberPulses(p,r)
 return {p,r,pp,rp,mp}
}
test('Shared RP and MP have one line of sight even with pupil offset and a displaced target',()=>{
 const {rp,mp}=shot({mpHX:2,mpHY:-1})
 assert.notEqual(rp.t,mp.t)
 assert.ok(rp.target.distanceTo(mp.target)>1)
 assert.ok(rp.hit.clone().addScaledVector(rp.direction,mp.hit.x-rp.hit.x).distanceTo(mp.hit)<1e-6)
 assert.notEqual(mp.offset,rp.offset)
 for(const a of [rp,mp]){
  assert.ok(Math.abs(a.target.distanceTo(a.hit)-a.offset)<1e-7)
  assert.equal(a.target.x,a.hit.x)
  assert.ok(Math.abs(a.target.y-a.hit.y-a.dx)<1e-8)
  assert.ok(Math.abs(a.target.z-a.hit.z-a.dy)<1e-8)
 }
})
test('Coincident events resolve independently and a disabled pulse does not draw a ray',()=>{
 const {pp,rp,mp}=shot({delay:0})
 assert.equal(rp,null)
 assert.equal(pp.t,mp.t)
 assert.ok(pp.hit.distanceTo(mp.hit)>.1)
 assert.equal(shot({ppSeed:0}).pp.enabled,false)
})
test('Target drift responds to steering, retiming translates the PP origin, and droplet spacing follows repetition rate',()=>{
 const b=shot(),c=shot({ppX:0}),d=shot({delay:2.5}),e=shot({freq:40})
 assert.ok(b.mp.target.distanceTo(c.mp.target)>1)
 assert.ok(Math.abs(d.pp.target.y-b.pp.target.y-35)<1e-6)
 assert.equal(chamberScale*b.r.pitch/chamberScale,1400)
 assert.ok(Math.abs(e.r.pitch*chamberScale/(e.p.tin*chamberScale)-1750/e.p.tin)<1e-6)
})
test('Pulse markers distinguish the first PP surface from a centre-plane miss with nonzero intercepted energy',()=>{
 const a=shot({ppX:8,ppY:1,ppHX:1.5,ppHY:-.4})
 const drop=a.pp
 assert.equal(drop.tilt,null)
 assert.ok(drop.inside)
 assert.ok(Math.abs(drop.contact.distanceTo(drop.target)-a.p.tin/2)<1e-7)
 assert.ok(drop.contact.x<drop.hit.x)
 const b=shot({ppX:24,ppY:0})
 assert.ok(!b.pp.inside&&b.r.ppCaptured>0)
 assert.deepEqual(b.pp.contactXYZ,[ -140,24,-70 ])
 assert.deepEqual(b.pp.centerXYZ,[ -140,0,-70 ])
})
test('RP and MP land on their own tilted midplanes on a common ray, in PF coordinates',()=>{
 const a=shot({mpHX:3,mpHY:-2})
 const {rp,mp}=a
 for(const k of [rp,mp]){
  const radius=k.id==='mp'?a.r.radius:a.r.rpRadius
  assert.equal(k.radius,radius)
  assert.equal(k.tilt,a.r.tiltDeg)
  const d=k.contact.clone().sub(k.target)
  assert.ok(Math.abs(d.dot(k.normal))<1e-7)
  assert.equal(k.inside,d.length()<=radius)
  assert.equal(k.centerXYZ[2],k.target.x-70)
 }
 assert.ok(rp.contact.clone().addScaledVector(rp.direction,mp.contact.x-rp.contact.x).distanceTo(mp.contact)<1e-7)
 const miss=shot({x:450})
 assert.ok(!miss.mp.inside&&!miss.rp.inside)
 assert.equal(shot({rp:0}).rp,null)
})
