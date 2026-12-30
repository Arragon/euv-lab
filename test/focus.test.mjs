import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate,validate,reference} from '../src/model.mjs'
import {atPosition,wave,opticsKeys} from '../src/focus.mjs'
import {focusExample,scanFocus,series,focusCSV,paperTilt} from '../src/focus-scan.mjs'
import {aimState,centerBeam} from '../src/pointing.mjs'
import {parseFile,snapshot} from '../src/records.mjs'
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e*Math.max(1,Math.abs(b)),a+' != '+b)
const p={...focusExample(),ppHY:-.5,rpHY:-1,mpHY:-1.5}
const base=simulate(p)
for(const id of ['pp','rp','mp']){
 test(id+' · ±zR, curvature, unit conversion and conserved pulse energy',()=>{
  const [l,c,r]=scanFocus(p,base,id)
  near(c.zr,Math.PI*c.w0**2/(1000*c.m2*wave[id]))
  near(c.w,c.w0);near(c.invR,0)
  near(c.peak*Math.PI*(c.w/10000)**2/2,c.energy*.001)
  for(const b of [l,r]){
   near(b.zT,c.zT);near(b.zF+b.s,c.zT);near(b.w,c.w*Math.SQRT2)
   near(b.peak,.5*c.peak);near(b.energy,c.energy);near(b.invR,.5/b.s)
   for(const axis of ['X','Y']){
    const h=p[id+'H'+axis]
    const u=-h/500
    const d=1000*(h+(500+b.s)*u)
    near(b['slope'+axis],1000*u)
    near(b['h'+axis.toLowerCase()],d)
    near(b['d'+axis.toLowerCase()]-c['d'+axis.toLowerCase()],d)
   }
  }
  near(l.hx,-r.hx);near(l.hy,-r.hy)
  near(c.hx,0);near(c.hy,0)
 })
 test(id+' · moving the whole beam is distinct from shifting its entrance pupil',()=>{
  for(const s of [-1,0,1]){
    const q=atPosition(p,base,id,s*base[id+'ZR'])
    const r=simulate(q),a=aimState(q,r,id)
    const moved={...q,[a.keys[0]]:q[a.keys[0]]+10/a.multiplier}
    near(simulate(moved)[id+'Dx']-r[id+'Dx'],10)
    const zero={...q,[id+'HX']:0,[id+'HY']:0}
    const b=aimState(zero,simulate(zero),id)
    near(a.tx,b.tx);near(a.ty,b.ty)
    near(a.bx-b.bx,r[id+'WalkX']);near(a.by-b.by,r[id+'WalkY'])
    near(a.bx-a.tx,r[id+'Dx']);near(a.by-a.ty,r[id+'Dy'])
    const aligned=simulate(centerBeam(q,r,id))
    near(aligned[id+'Dx'],0,1e-6);near(aligned[id+'Dy'],0,1e-6)
  }
 })
}
test('PP recoil, RP patch and MP output follow their incident fields in time order',()=>{
 const [a,b]=scanFocus(p,base,'pp',[-1,1])
 for(const k of ['tilt','advance','cloud','mpX','ce','ifW','dose'])assert.notEqual(a[k],b[k])
 const [l,r]=scanFocus(p,base,'rp',[-1,1])
 for(const k of ['tilt','advance','mpX','mpY'])near(l[k],r[k])
 for(const k of ['cloud','coupling','ifW'])assert.notEqual(l[k],r[k])
 const [m,n]=scanFocus(p,base,'mp',[-1,1])
 near(m.cloud,n.cloud);near(m.advance,n.advance)
 assert.notEqual(m.ifW,n.ifW)
})
test('spherical near surface and oblique thin-sheet intersections lie on their rays',()=>{
 const a=simulate({...p,ppX:6,ppY:2})
 for(const id of ['pp','rp','mp']){
  const z=id==='pp'?a.ppSurface:a[id+'Depth']
  const x=a[id+'Dx']+.001*a[id+'SlopeX']*z
  const y=a[id+'Dy']+.001*a[id+'SlopeY']*z
  if(id==='pp'){assert.ok(z<0);near(Math.hypot(x,y,z),p.tin/2)}
  else near(x*a.ux+y*a.uy+z*a.uz,0)
 }
 const normal=simulate({...defaults,ppHX:2})
 near(normal.ppDx,0);near(normal.ux/normal.uz,-2/500);assert.ok(normal.tiltDeg>0)
})
test('a symmetric MP case has no spurious before/after IF penalty',()=>{
 for(const resolved of [0,1]){
  const q={...defaults,resolved,mpHX:3}
  const [l,r]=scanFocus(q,simulate(q),'mp',[-1,1])
  near(l.dx,-r.dx);near(l.frac,r.frac);near(l.ce,r.ce);near(l.ifW,r.ifW)
 }
 near(reference.ifW,206.27,3e-5)
})
test('closed beams, invalid RP, and full-range 81-point sweep',()=>{
 const dark=simulate({...p,rpMJ:0,seed:0,ppSeed:0})
 near(dark.ifW,0)
 const no={...p,rpLead:0}
 assert.deepEqual(series(no,simulate(no),'rp'),[])
 for(const id of ['pp','rp','mp']){
  near(dark[id+'Fluence'],0)
  const q={...p,ppM2:1,rpM2:1,ppRadius:140,rpWaist:160,expand:1.5,m2:2.4}
  const r=simulate(q)
  for(const n of [-2,2])validate(atPosition(q,r,id,n*r[id+'ZR']))
  const data=series(q,r,id)
  assert.equal(data.length,81);near(data[40].s,0)
  for(const a of data)assert.ok([a.ifW,a.s,a.peak,a.center,a.zr,a.frac].every(Number.isFinite))
  const csv=focusCSV(q,r,id).trim().split(/\r?\n/)
  assert.equal(csv.length,82);assert.ok(csv.every(a=>a.split(',').length===30))
 }
})
test('independent S6 Fig. 3a reconstruction checks both widths without tuning',()=>{
 const rows=paperTilt()
 assert.equal(rows.length,3)
 for(const row of rows){assert.ok(row.narrow>row.broad);assert.ok(row.angle60>row.angle115)}
 near(rows[1].angle60,14.36,.001);near(rows[1].angle115,4.35,.002)
})
test('v5.0 migration, ignoring stale outputs, units, exact v5.1 replay',()=>{
 const inputs={...defaults}
 for(const k of opticsKeys)delete inputs[k]
 assert.equal(Object.keys(inputs).length,51)
 const old=parseFile(JSON.stringify({inputs,version:'5.0.0',output:{ifW:0}}))
 near(simulate(old).ifW,reference.ifW)
 const file=snapshot(p)
 assert.deepEqual(parseFile(JSON.stringify(file)),p)
 assert.deepEqual(Object.keys(file.output).sort(),Object.keys(file.outputUnits).sort())
 assert.equal(file.outputUnits.ppZR,'mm');assert.equal(file.outputUnits.mpFluence,'J/cm²')
 assert.equal(file.outputUnits.rpSlopeY,'mrad')
})
