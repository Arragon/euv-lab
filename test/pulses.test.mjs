import {plasmaKeys,opticsKeys} from '../src/model.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,simulate,proxy} from '../src/model.mjs'
import {validRP,phaseTime,cloudAt} from '../src/pulses.mjs'
import {morphology,rho} from '../src/evolution.mjs'
import {centerBeam} from '../src/pointing.mjs'
import {detector} from '../src/diagnostics.mjs'
import {parseFile} from '../src/records.mjs'
const input=q=>({...defaults,rp:1,...q}),run=q=>simulate(input(q))
const close=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<t,x+' ≠ '+y)
test('projected surface centroid, recoil, tilted plane and signed landing coordinates',()=>{
 const r=run({ppX:60,ppY:-20,x:150,y:60}),m=run({ppX:-60,ppY:20,x:-150,y:-60})
 assert.ok(!r.ppInside&&r.ppCaptured>0&&r.ppCx>0&&r.ppCx<12.5&&r.ux<0&&r.uy>0)
 close(r.mpDx*r.ux+r.mpDy*r.uy+r.mpDepth*r.uz,0)
 close(Math.hypot(r.mpDx,r.mpDy,r.mpDepth),r.mpDistance)
 assert.ok(!r.mpInside&&r.coupling>0)
 for(const k of ['pushX','pushY','sx','sy','ix','iy','cloudX','cloudY'])close(r[k],-m[k])
 for(const k of ['mpDepth','rpCaptured','tiltDeg','ce','ifW','dose'])close(r[k],m[k])
})
test('timing uses nominal flight and moves the tin under all pulses',()=>{
 const p=input({ppY:-28,trigger:400})
 const a=simulate(p)
 close(a.ppDy,0);close(a.rpDy,28);close(a.mpDy,28)
 close(phaseTime(p,1),0);close(phaseTime(p,2.5),1.84);close(phaseTime(p,3),2)
 close(phaseTime(p,2.85),1.952)
 close(a.rpBy,.07*p.rpLead);close(a.rpTime*1000+p.rpLead,p.delay*1000)
 const u=run({delay:2.4});close(u.rpDy,28);close(u.mpDy,28)
})
test('turning RP off, zero energy, no sheet or invalid order removes RP effects',()=>{
 for(const q of [{rpMJ:0},{rpLead:0},{delay:.16},{delay:.1},{delay:0},{ppSeed:0}]){
  const u=run(q),v=run({...q,rp:0})
  if(q.rpLead===0||q.delay!==undefined)assert.equal(validRP(input(q)),false)
  assert.equal(u.cloudMass,0)
  for(const k of ['sx','sy','sourceSigma','ce','through','ifW','dose','deposition'])assert.equal(u[k],v[k])
 }
 const noMain=run({seed:0})
 assert.ok(noMain.cloudMass>0&&noMain.ifW===0&&noMain.dose===0)
 assert.throws(()=>run({rp:.4}))
})
test('aim corrections are independent and centering MP does not undo prior recoil',()=>{
 const p=input({ppX:60,ppY:5,tip:12,trigger:100,err:13,rpX:15})
 const a=simulate(p)
 for(const k of ['rp','mp','pp']){
  const b=simulate(centerBeam(p,a,k))
  close(b[k+'Dx'],0,1e-6);close(b[k+'Dy'],0,1e-6)
  if(k!=='pp')for(const j of ['ppDx','ppDy','tiltDeg','ux','tx','ty','radius'])close(a[j],b[j])
  if(k==='mp')close(a.rpCaptured,b.rpCaptured)
  if(k==='pp')close(b.tiltDeg,0)
 }
 assert.equal(centerBeam(input({delay:0}),run({delay:0}),'rp'),null)
})
test('plume formation conserves tin and the density integral at every observed time',()=>{
 const p=input({ppX:35,rpY:-20}),r=simulate(p)
 for(let j=0;j<=100;j++){
  const t=p.delay*j/100,s=morphology(p.tin,r.expansion,t)
  const a=cloudAt(p,r,t,s)
  if(t<=r.rpTime)close(a.cloudMass,0)
  close(a.cloudMass+a.residual+s.rim+s.ligaments+s.fragments,1)
  close(a.cloudDensity*(2*Math.PI)**1.5*a.cloudDepth*a.cloudSigma**2*1e-6,a.cloudMass*s.dropNg)
  close(a.coreThickness*Math.PI*s.radius**2*rho*1e-6,a.residual*s.dropNg)
 }
 close(cloudAt(p,r,p.delay).cloudSigma,r.cloudSigma)
})
test('independent 2-D cubature of local RP thinning, residual × unclaimed light, source moments',()=>{
 const p=input({ppX:42,ppY:-15,rpX:20,rpY:19,x:54,y:-21,rpWaist:52})
 const r=simulate(p)
 // Polar cells on the material sheet. Add cloud over an independent
 // Cartesian grid spanning the full main Gaussian to ±7σ.
 const c=Math.cos(r.azimuth),s=Math.sin(r.azimuth),w=r.waist/2
 const g=(x,y)=>Math.exp(-.5*((x-r.bx)**2+(y-r.by)**2)/w**2)/(2*Math.PI*w*w)
 const cloud=(x,y)=>r.cloudPeak*Math.exp(-.5*((x-r.cloudX)**2+(y-r.cloudY)**2)/r.opacitySigma**2)
 let hot=0,cold=0,mass=0,X=0,Y=0,m2=0
 const add=(x,y,k)=>{X+=k*x;Y+=k*y;m2+=k*(x*x+y*y)}
 const N=300,step=14*w/N
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){
  const x=r.bx+(i+.5-N/2)*step,y=r.by+(j+.5-N/2)*step
  const q=g(x,y)*cloud(x,y)*step**2
  hot+=q;add(x,y,q)
  const a=(i+.5)/N,t=2*Math.PI*j/N,u=a*Math.cos(t),v=a*Math.sin(t)
  const xx=r.tx+c*r.minor*u-s*r.radius*v,yy=r.ty+s*r.minor*u+c*r.radius*v
  const rx=c*r.rpMinor*u-s*r.rpRadius*v-r.rpDx,ry=s*r.rpMinor*u+c*r.rpRadius*v-r.rpDy
  const removed=r.patchDepth*Math.exp(-2*(rx*rx+ry*ry)/r.rpSpot**2)
  const d=2*Math.PI*r.minor*r.radius*a/N**2
  mass+=removed*r.sheet*2*a/N**2
  const k=g(xx,yy)*(1-removed)*(1-cloud(xx,yy))*Math.min(1,r.thickness/proxy.thicknessUM)*d
  cold+=k;add(xx,yy,k)
 }
 close(hot,r.cloudCoupling,1e-7);close(cold,r.coldCoupling,2e-6);close(mass,r.cloudMass,2e-6)
 const z=hot+cold
 close(X/z,r.sx,.001);close(Y/z,r.sy,.001)
 close(Math.sqrt((m2/z-(X/z)**2-(Y/z)**2)/2),r.emitSigma,.001)
 close(r.ce,z*proxy.ceScale*r.response,2e-7)
})
test('RP delay, pointing and drive alter the shadow and propagate to IF and wafer',()=>{
 const r=run({ppX:60}),p=input({ppX:60})
 for(const q of [{rpX:50},{rpY:-64},{rpMJ:1},{rpLead:550},{rpWaist:40}]){
  const b=run({...q,ppX:60})
  for(const k of ['ppCaptured','mpDistance','tx','ty','drive','overlap'])close(r[k],b[k])
  for(const k of ['cloudMass','cloudDensity','coupling','ifW','dose'])assert.notEqual(r[k],b[k])
  assert.notEqual(detector(1,p,r).sample(0,0),detector(1,{...p,...q},b).sample(0,0))
 }
 assert.ok(run({rpLead:800}).cloudDensity<run({rpLead:160}).cloudDensity)
})
test('RP does not imply a fixed sign of the estimated IF change',()=>{
 for(const q of [{},{ppX:60}]){
  const r=run(q),b=run({...q,rp:0})
  assert.ok(q.ppX?r.ifW>b.ifW:r.ifW<b.ifW)
  close(r.plasma,r.drive*r.ce)
  close(r.coupling,r.coldCoupling+r.cloudCoupling)
  assert.ok(r.coupling<=r.intercept+1e-9&&r.intercept<=1)
 }
})
test('3.x files migrate with independent RP disabled and stale values ignored',()=>{
 const old=Object.fromEntries(Object.entries(defaults).filter(([k])=>!opticsKeys.includes(k)&&!plasmaKeys.includes(k)&&k!=='ppRadius'&&!k.startsWith('rp')))
 for(const version of ['3.0.0','3.1.0']){
  const read=inputs=>parseFile(JSON.stringify({version,inputs,output:{ifW:1}}))
  assert.deepEqual(read(old),defaults)
  assert.throws(()=>read({...old,rp:1}))
  close(simulate(read(old)).ifW,206.2714,.0001)
 }
})
test('changing PP width at fixed energy alters the surface weighting and tilt sensitivity',()=>{
 const a=run({ppX:25,ppRadius:50}),b=run({ppX:25,ppRadius:120})
 close(a.ppMJ,b.ppMJ);close(a.drive,b.drive)
 assert.ok(a.tiltDeg>b.tiltDeg&&a.ppCx>b.ppCx&&a.ppCaptured>b.ppCaptured)
 assert.ok(a.ifW!==b.ifW)
 assert.equal(run({ppRadius:50}).tiltDeg,0)
})
