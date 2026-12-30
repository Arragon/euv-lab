import {plasmaKeys} from '../src/model.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults as p,specs,reference as a,simulate,disk,stages} from '../src/model.mjs'
const run=diff=>simulate({...p,...diff})
const close=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<t, x+' ≠ '+y)
test('centered disk against analytic 1−exp(−R²/2σ²)',()=>{
  for(const r of [.1,.5,1,2,3,4,8,15])close(disk(r,1,0,0).fraction,1-Math.exp(-.5*r*r),3e-7)
})
test('offset disk matches independent radial/azimuthal integration',()=>{
  const R=112.5,D=87,s=45, n=240
  let sum=0,first=0
  for(let i=0;i<n;i++)for(let j=0;j<2*n;j++){
    const r=(i+.5)*R/n,x=r*Math.cos(Math.PI*j/n)
    const prob=Math.exp(-.5*(r*r+D*D-2*x*D)/s**2)*r*R/(2*s*s*n*n)
    sum+=prob;first+=x*prob
  }
  const b=disk(R,s,D,0)
  close(b.fraction,sum,4e-6);close(b.x,first/sum,.001)
})
test('zero seed or hard aperture extinguishes downstream channels',()=>{
  for(const diff of [{seed:0},{stop:0},{rc:0},{spf:0}]){
    const b=run(diff);assert.equal(b.ifW,0);assert.equal(b.dose,0)
  }
  assert.equal(run({mask:0}).dose,0)
  assert.equal(run({mask:0}).ifW,a.ifW)
})
test('seed, amplifier saturation and frequency',()=>{
  close(a.seedW,4);close(a.drive,a.hz*a.joules)
  assert.ok(run({seed:40}).ifW<a.ifW);assert.ok(run({seed:160}).ampW<2*a.ampW)
  const b=run({freq:25});close(b.drive,a.drive/2);close(b.mj,a.mj);close(b.dose,a.dose/2);close(b.pitch,2800)
})
test('pointing → displacement → overlap → emission → IF → dose',()=>{
  const b=run({x:100}),c=run({x:-100})
  close(b.delta,50);close(b.ifW,c.ifW);close(b.ix,-c.ix);assert.ok(b.ix<0)
  for(const k of ['overlap','ce','plasma','through','ifW','dose'])assert.ok(b[k]<a[k],k)
  assert.ok(run({x:500,y:-500}).ifW<a.ifW*.00001)
  const d=run({x:100,err:50});close(d.overlap,a.overlap);assert.ok(d.ifW<a.ifW)
})
test('defocus, target expansion and timing',()=>{
  close(run({z:1}).ifW,run({z:-1}).ifW)
  close(run({delay:2.2}).ty,-14)
  assert.ok(run({ppSeed:0}).plasma<a.plasma*.1)
  close(Math.PI*a.radius**2*a.thickness,Math.PI*25**3/6*a.sheet)
})
test('post-source changes have no upstream effect',()=>{
  const b=run({speed:600});close(b.dose,a.dose/2);close(b.ifW,a.ifW)
  const c=run({gas:.22});close(c.ifW/a.ifW,Math.exp(-.1));close(c.ce,a.ce)
  close(run({r:60}).dose/a.dose,(60/68)**10);close(run({pel:80}).dose/a.dose,(80/90)**2)
  close(a.cd,13.0909090909);close(a.wafer*1000/(2.6*30),a.dose)
})
test('every control has a measurable result and rejects invalid data',()=>{
  assert.deepEqual(stages.flatMap(e=>e[2]).sort(),Object.keys(p).sort())
  for(const [k,[,,lo,hi]] of Object.entries(specs)){
    assert.throws(()=>run({[k]:lo-1}));assert.throws(()=>run({[k]:NaN}))
    const base=k==='ppM2'||k.startsWith('ppH')?{ppZ:5}:k.startsWith('mpH')?{z:1}:k==='rpM2'||k.startsWith('rpH')?{rp:1,rpZ:4}:plasmaKeys.includes(k)&&k!=='resolved'?{resolved:1}:k.startsWith('rp')&&k!=='rp'?{rp:1}:['capture','bias','clean'].includes(k)?{hours:24}:{}
    assert.ok([lo,hi].some(v=>run({...base,[k]:v}).dose!==run(base).dose),k)
  }
})
test('500 deterministic states have bounded energy and finite results',()=>{
  let state=19
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/2**32)
  for(let j=0;j<500;j++){
    const b=simulate(Object.fromEntries(Object.entries(specs).map(([k,[,,lo,hi]])=>[k,['rp','resolved'].includes(k)?Math.round(rand()):lo+(hi-lo)*rand()])))
    assert.ok(Object.values(b).every(Number.isFinite))
    let prev=b.ampW
    for(const k of ['drive','plasma','collect','beforeIF','ifW','illum','reflected','wafer']){
      assert.ok(b[k]<=prev&&b[k]>=0,k);prev=b[k]
    }
    assert.ok(b.ceQuick<=.045&&b.ceTime<=.72*.18*b.backFraction+1e-10&&b.ce>=0&&b.through<=1&&b.overlap<=1)
  }
})
