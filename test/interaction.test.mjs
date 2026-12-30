import {plasmaKeys,opticsKeys} from '../src/model.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {simulate,specs,defaults,reference} from '../src/model.mjs'
import {atTarget,zeroPointing} from '../src/pointing.mjs'
import {parseFile} from '../src/records.mjs'
import {detector} from '../src/diagnostics.mjs'
const calc=q=>simulate({...defaults,...q})
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
test('power reference planes and independent seed extinction',()=>{
 const r=calc({g2:60})
 near(r.preW,reference.preW);near(r.pa1,reference.pa1)
 near(r.pa2,.6*reference.pa2);near(r.pa3,.6*reference.pa3)
 assert.ok(r.ampW<reference.ampW&&r.ppMJ<reference.ppMJ)
 assert.equal(calc({seed:0}).ppMJ,reference.ppMJ)
 near(calc({ppSeed:0}).ampW,reference.ampW)
 assert.equal(calc({ppSeed:0,ppX:45}).tiltDeg,0)
 near(calc({ppSeed:0}).advance,0)
})
test('mechanical mirror turn, afocal expansion and residual MP steering',()=>{
 const p={...defaults,tip:100,x:-80},r=simulate(p)
 near(r.axis,80);near(r.walk,40);near(r.pupilX,2)
 near(r.bx,0);near(r.ppDx,40)
 assert.equal(simulate(zeroPointing(p)).walk,r.walk)
 near(simulate(atTarget(p)).delta,0)
 near(calc({expand:2}).waist/reference.waist,1.25)
 const s=calc({aperture:8})
 near(s.pupil,1-Math.exp(-2*.8**2))
 near(s.drive/s.ampW,s.transmission)
 near(s.ppMJ/s.ppAmp,s.transmission)
})
test('misaligned pre-pulse is not a main-beam shift',()=>{
 const a=calc({ppX:60}),b=calc({ppX:-60})
 assert.ok(a.tiltDeg>0&&a.ux<0&&a.uz<reference.uz)
 near(a.ux,-b.ux);near(a.radius,b.radius)
 assert.ok(a.minor<a.radius&&a.radius<reference.radius)
 near(a.ifW,b.ifW);near(a.ix,-b.ix)
 near(a.drive,reference.drive)
 const c=calc({ppX:60,x:150})
 for(const k of ['radius','minor','uz','tx','ty','tiltDeg'])near(a[k],c[k])
 const q=calc({ppX:36,ppY:48})
 near(q.tiltDeg,a.tiltDeg);near(q.ifW,a.ifW)
 near(q.ux,.6*a.ux);near(q.uy,.8*a.ux)
})
test('common trigger error vs pulse delay, including exact cancellation',()=>{
 const a=calc({trigger:400,ppY:-28})
 near(a.ppDelta,0);near(a.ty,-28);near(a.radius,reference.radius)
 const b=calc({delay:2.4})
 near(b.ppDelta,0);near(b.ty,-28);assert.ok(b.radius<a.radius&&b.radialSpeed<0)
 near(calc({trigger:400}).ppDelta,28)
 near(calc({delay:0,ppX:60}).minor,defaults.tin/2)
})
test('projected tilted ellipse, centroid and energy vs independent polar quadrature',()=>{
 const p={...defaults,ppX:55,ppY:-29,x:80,y:-60}
 const r=simulate(p)
 let w=0,mx=0,my=0,m2=0
 const N=210,c=Math.cos(r.azimuth),s=Math.sin(r.azimuth)
 for(let i=0;i<N;i++)for(let j=0;j<2*N;j++){
    const t=Math.PI*j/N,rho=(i+.5)/N,a=rho*r.minor*Math.cos(t),b=rho*r.radius*Math.sin(t)
    const x=c*a-s*b+r.tx,y=s*a+c*b+r.ty
    const d=2*rho*r.minor*r.radius/(r.waist*N)**2*Math.exp(-2*((x-r.bx)**2+(y-r.by)**2)/r.waist**2)
    w+=d;mx+=d*x;my+=d*y;m2+=d*(x*x+y*y)
 }
 near(w,r.overlap,5e-6);near(mx/w,r.sx,.001);near(my/w,r.sy,.001)
 near((m2/w-(mx/w)**2-(my/w)**2)/2+225,r.sourceSigma**2,.015)
 near(r.captured+r.missed,r.joules)
 const shadow=detector(1,p,r)
 near(shadow.sample(r.tx+c*r.minor,r.ty+s*r.minor),.51)
 near(shadow.sample(r.tx-s*r.radius,r.ty+c*r.radius),.51)
})
test('legacy PP target values map to reference seed settings, outputs ignored',()=>{
 const legacy={...defaults,pp:2}
 for(const k of ['ppSeed','g1','g2','g3','g4','tip','expand','aperture','ppX','ppY','trigger','film','hours','capture','clean','bias','rp','rpX','rpY','rpMJ','rpLead','rpWaist','ppRadius',...plasmaKeys,...opticsKeys])delete legacy[k]
 const load=p=>parseFile(JSON.stringify({version:'1.0.0',inputs:p,output:{ifW:1}}))
 assert.deepEqual(load(legacy),defaults)
 near(simulate(load({...legacy,pp:4})).ppMJ,4)
 assert.throws(()=>load({...legacy,pp:6}))
 assert.throws(()=>load({...legacy,tip:0}))
 assert.equal(Object.keys(specs).length,61)
})
