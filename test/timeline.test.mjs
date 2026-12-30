import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate,workbenchDefaults} from '../src/model.mjs'
import {focusExample} from '../src/focus-scan.mjs'
import {clock,coldState,shotAt} from '../src/timeline.mjs'
import {pairedGate,deflection} from '../src/sequence-scam.mjs'
import {image} from '../src/metrology.mjs'
import {trace} from '../src/plasma.mjs'
const inputs={...workbenchDefaults,...focusExample()}
const run=(opts={})=>{const p={...inputs,...opts},r=simulate(p);return [p,r,clock(p,r)]}
const near=(x,y,d=1e-8)=>assert.ok(Math.abs(x-y)<=d,x+' vs '+y)
test('linear and segmented times invert even with coincident events and inactive RP',()=>{
 for(const param of [{},{rp:0},{delay:0},{delay:.001,rpLead:1},{rpLead:0},{delay:3,rpLead:800},{width:40,tail:80}]){
  const [p,r,c]=run(param)
  assert.equal(c.rp!==null,!!r.rpValid)
  for(const linear of [false,true]){
   let prev=-Infinity
   for(let i=0;i<=200;i++){
    const q=c.time(i/200,linear)
    assert.ok(q>prev);prev=q
    near(c.percent(q,linear),i/200)
   }
   for(const [,t] of c.marks)near(c.time(c.percent(t,linear),linear),t)
  }
  assert.equal(shotAt(p,r,c.start-50).ns,c.start)
  assert.equal(shotAt(p,r,c.end+50).ns,c.end)
 }
})
test('no PP recoil before PP, no RP mass transfer before RP, no emission before MP',()=>{
 const [p,r,c]=run(),pre=shotAt(p,r,-200),pp=shotAt(p,r,0)
 near(pp.xyz[0]-pre.xyz[0],14);near(pp.xyz[1],pre.xyz[1]);near(pp.xyz[2],pre.xyz[2])
 assert.equal(pp.angle,null);near(pp.diameter,p.tin)
 near(shotAt(p,r,c.rp).gas.cloudMass,0);assert.ok(shotAt(p,r,c.rp+1).gas.cloudMass>0)
 assert.equal(shotAt(p,r,c.mp-.001).frame,null)
 assert.equal(shotAt(p,r,c.mp).frame,c.data.frames[0])
 for(const id of ['pp','rp','mp']){
   const s=shotAt(p,r,id==='pp'?0:c[id])
   near(s.beam.dx,r[id+'Dx']);near(s.beam.dy,r[id+'Dy']);near(s.beam.w,r[id+'Spot'])
 }
})
test('MP position and mass are identical to the single-shot initial condition',()=>{
 for(const o of [{},{delay:2.48,trigger:51,ppY:-15},{rp:0},{sync:0,delay:1.2},{ppSeed:0}]){
  const [p,r,c]=run(o),s=shotAt(p,r,c.mp)
  near(s.xyz[0],-r.ty);near(s.xyz[1],r.tx);near(s.xyz[2],r.advance-70)
  near(s.gas.cloudMass,r.cloudMass);near(s.shape.radius,r.radius)
  for(let j=0;j<=25;j++){
   const {shape:q,gas:g,round,cap}=coldState(p,r,c.mp*j/25)
   near(q.rim+q.fragments+q.ligaments+g.residual+g.cloudMass,1)
   near(Math.PI*q.radius**2*(4*round/3+2*cap),Math.PI*p.tin**3/6*g.residual)
  }
 }
})
test('timeline uses the actual trace peak and cooling, without changing IF',()=>{
 const [p,r,c]=run(),original=JSON.stringify(r)
 assert.equal(c.data,trace(p,r))
 near(c.absorbed.at(-1),c.data.summary.absorbedJ)
 near(shotAt(p,r,c.euv).frame.euvMW,c.data.summary.peakBandMW)
 assert.ok(shotAt(p,r,c.end).frame.length>shotAt(p,r,c.peak).frame.length)
 assert.equal(shotAt(p,r,c.peak).diameter,null)
 assert.equal(JSON.stringify(r),original)
})
test('two fixed ports see a ball, a spreading tilted sheet, then no cold-angle inference',()=>{
 const [p,r,c]=run({ppY:20})
 const gate=t=>pairedGate(p,r,shotAt(p,r,t))
 const pre=gate(-100),at=gate(c.mp),mix=gate(c.mp+2),after=gate(c.euv)
 assert.equal(pre.span,at.span)
 assert.deepEqual(pre.views.map(v=>v.port.theta),[90,150])
 for(const v of pre.views){assert.equal(v.measure.angle,null);near(v.measure.major,p.tin,1)}
 assert.ok(at.views[0].measure.major>p.tin*2)
 assert.ok(at.views[1].measure.minor>at.views[0].measure.minor)
 assert.ok(at.views.every(v=>v.measure.angle!==null))
 assert.equal(at.hot,false);near(mix.after,2);near(after.after,6)
 for(const v of after.views){
   assert.ok(v.image.peak>0&&v.image.peak<=1)
   assert.equal(v.measure.valid,false)
 }
 assert.equal(after.pair.tilt,null)
 const again=gate(c.mp)
 assert.equal(again.views[0].image.total,at.views[0].image.total)
})
test('a disabled MP cannot heat, generate EUV or invalidate the cold view',()=>{
 const [p,r,c]=run({seed:0})
 assert.equal(c.euv,null)
 const q=shotAt(p,r,c.end)
 assert.ok(!q.heated&&q.diameter>0)
 assert.equal(pairedGate(p,r,q).hot,false)
})
test('axisymmetric projected probe response has no deflection on axis and is even',()=>{
 const a=image(51,51,200),g={xx:484,yy:484,xy:0,u:0,v:0,electrons:2e13}
 deflection(a,g)
 const mid=25*51+25
 near(a.pixels[mid],0);assert.ok(a.pixels[mid+4]>0)
 near(a.pixels[mid+4],a.pixels[mid-4]);near(a.pixels[mid+4],a.pixels[mid+4*51])
})
