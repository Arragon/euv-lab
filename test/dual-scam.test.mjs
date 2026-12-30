import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate} from '../src/model.mjs'
import {dualScam,measureShadow,intersectAxes} from '../src/dual-scam.mjs'
import {shadow,setups} from '../src/metrology.mjs'
import {dualHTML} from '../study/dual-scam.mjs'

const run=edits=>{
 const p={...defaults,...edits},r=simulate(p)
 return dualScam(p,r)
}
const near=(a,b,tol=.1)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)

test('MP-shadow panel reuses both S46 projections at a common physical scale',()=>{
 const r=simulate(defaults),pair=dualScam(defaults,r)
 assert.equal(dualScam(defaults,r),pair)
 assert.deepEqual(pair.views.map(v=>v.port.id),['S1','S2'])
 assert.equal(pair.views[0].image.pitch,pair.views[1].image.pitch)
 for(const {port,image,measure} of pair.views){
   assert.equal(image.t,defaults.delay)
   assert.equal(image.peak,shadow(defaults,r,port,defaults.delay,pair.span).peak)
   assert.equal(measure.valid,true)
   assert.ok(measure.major>=measure.minor)
   near(measure.angle,0,.03)
   near(measure.major,pair.model.outer,.65)
   near(measure.axes.map(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1]))[0],measure.major)
 }
 near(pair.views[0].measure.obliquity,90,2.5)
 near(pair.views[1].measure.obliquity,30,.6)
 assert.equal(pair.model.tilt,0)
 assert.equal(pair.pair.method,'ratio')
 near(pair.pair.tilt,0,.5)
 assert.equal((dualHTML().match(/<canvas/g)||[]).length,2)
})

test('signed apparent angle reverses with vertical PP offset and the two views recover the 3D normal',()=>{
 const q={ppSeed:4,ppRadius:60,rp:1}
 const a=run({...q,ppY:38}),b=run({...q,ppY:-38})
 for(let i=0;i<2;i++){
   const m=a.views[i].measure,k=b.views[i].measure
   assert.equal(m.reliability,'clear')
   near(m.angle,-k.angle,.08)
   near(m.major,k.major,.2)
   near(m.minor,k.minor,.2)
 }
 near(a.views[0].measure.angle,15)
 near(a.views[1].measure.angle,-28.2)
 for(const {pair,model} of [a,b]){
   assert.equal(pair.method,'cross')
   near(pair.tilt,model.tilt,.08)
 }
 // An in-plane tilt leaves both long axes vertical while changing their
 // aspect ratios. Recover the angle from the two ratios alone.
 const c=run({...q,ppX:38})
 near(c.model.tilt,15)
 near(c.views[1].measure.obliquity,45,.6)
 assert.equal(c.pair.method,'ratio')
 near(c.pair.tilt,15,.2)
 const d=run({...q,ppX:38,ppY:3})
 assert.equal(d.pair.tilt,null)
 assert.equal(d.pair.reason,'长轴近平行')
 const invalid=c.views.map(v=>({...v,measure:{...v.measure,ratio:.12}}))
 assert.equal(intersectAxes(invalid).tilt,null)
})

test('spheres, unresolved axes and cropped exposures do not report a spurious angle',()=>{
 for(const q of [{ppSeed:0},{delay:0}]){
  const result=run(q)
  assert.equal(result.model.tilt,null)
  assert.equal(result.pair.tilt,null)
  for(const {measure:m} of result.views){
    near(m.major,defaults.tin,.5)
    assert.equal(m.angle,null)
    assert.equal(m.axes,null)
    assert.equal(m.obliquity,null)
  }
 }
 const s=shadow(defaults,simulate(defaults),setups.schupp[1],defaults.delay,100)
 assert.equal(measureShadow(s).reason,'视场截断')
 assert.equal(measureShadow({...s,total:0}).reason,'无靶影')
 const pair=run({ppY:38})
 const weak=pair.views.map(v=>({...v,measure:{...v.measure,reliability:'weak'}}))
 assert.equal(intersectAxes(weak).tilt,null)
})

test('field selection fits displaced, tilted and strongly expanded targets',()=>{
 for(const q of [{err:160,trigger:-800,ppY:24},{ppRadius:45,ppSeed:6,tin:20,rp:1,delay:3},{err:-160,ppX:50,ppY:-55,delay:3}]){
   const data=run(q)
   for(const v of data.views){
     assert.equal(v.image.clipped,false)
     assert.equal(v.measure.valid,true)
     assert.ok(v.measure.width>0&&v.measure.height>0)
     assert.ok(v.measure.major>=v.measure.minor)
   }
 }
})

test('changing the MP alone leaves both pre-impact exposures unchanged',()=>{
 const a=run({rp:1,ppY:32,rpX:12}),b=run({rp:1,ppY:32,rpX:12,x:-320,y:140,z:21,seed:0})
 assert.equal(a,b)
 assert.notEqual(a,run({rp:1,ppY:32,rpX:55}))
})

test('reference centre follows timing compensation and shared MP steering can change prior RP exposure',()=>{
 const a=run({delay:1,link:2,sync:1,rp:1})
 const b=run({delay:1,link:2,sync:0,rp:1})
 assert.equal(a.views[0].image.origin[1],0)
 assert.equal(b.views[0].image.origin[1],70)
 const c=run({delay:1,link:2,sync:1,rp:1,x:155})
 assert.notEqual(a,c)
})
