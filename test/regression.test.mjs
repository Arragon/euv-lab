import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {segment,stereo,carve} from '../src/recognition.mjs'
import {regress,series} from '../connect/regression.mjs'
import {unpack,checkFrame} from '../connect/protocol.mjs'
const {frames,...run}=JSON.parse(readFileSync(new URL('../fixtures/stereo.json',import.meta.url)))
// Independent pin-parallel projection of a sphere or Gaussian, not a lab frame.
function target(channel,C=[8,12,-17],noise=0){
 const w=180,h=140,sc=channel[0]==='S'
 const [u,z]=({S1:[0,1],S2:[Math.sqrt(.75),-.5],P1:[Math.SQRT1_2,-Math.SQRT1_2],P2:[Math.SQRT1_2,Math.SQRT1_2]})[channel]
 const data=Array.from({length:w*h},(_,i)=>{
  const x=i%w+.5-w/2-u*C[1]-z*C[2],y=Math.floor(i/w)+.5-h/2-C[0]
  const d=x*x+y*y
  return Math.round((sc?236-210*(d<24*24):8+220*Math.exp(-d/360))+noise*Math.sin(14.5*i))
 })
 return {channel,width:w,height:h,data,spanUm:w,registration:sc?'fixed-shadow-v1':'fixed-broad-v1'}
}
const detect=m=>({...segment(m),origin:[0,0,0]})
const pair=(prefix,C,noise=3)=>stereo([1,2].map(i=>detect(target(prefix+i,C,noise))))
const near=(a,b,t)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
test('Analytic noisy orthographic shadows and luminous projections recover PF coordinates, without scene fields',()=>{
 for(const id of ['S','P'])for(const C of [[8,12,-17],[-12,8,6],[0,0,0]]){
  const s=pair(id,C)
  assert.ok(s.valid,s.reason)
  s.center.forEach((v,i)=>near(v,C[i],.2))
  if(id==='S'){near(s.diameter,48,.5);assert.equal(s.tilt,null)}
 }
})
test('Same-grid Dice, translated target and missing views',()=>{
 const a=pair('S'),b=pair('S',[13,14,0])
 assert.equal(carve(a,a).dice,1)
 const q=carve(a,b)
 assert.ok(q.dice<.95&&q.dice>0)
 near(q.dice,2*q.iou/(1+q.iou),1e-6)
 assert.equal(carve(a,null).dice,null)
 assert.equal(carve(null,null),null)
})
test('SCAM rejects blank, impulse, clipped and inconsistent stereo gates, PCAM rejects saturation',()=>{
 const m=target('S1');m.data.fill(230);m.data[10000]=0
 assert.equal(segment(m).valid,false)
 assert.equal(segment(target('S1',[60,0,0])).reason,'轮廓触边')
 const pair=stereo([detect(target('S1')),detect(target('S2',[-14,2,6]))])
 assert.equal(pair.reason,'双视图垂向不一致')
 const p=target('P2');p.data=p.data.map(v=>v>60?255:0)
 assert.equal(segment(p).valid,false)
})
test('Image-only run: no geometry leakage, per-shot deduplication, full time-varying and frozen input paths',()=>{
 assert.equal(unpack({frames,...run}).frames.length,24)
 assert.ok(frames.every(f=>!f.scene))
 const solved=f=>regress({run,f,inputs:f.inputs}).summary
 const sums=frames.map(solved)
 for(const s of sums){
  assert.equal(s.issue,'','#'+s.seq+' '+s.issue);assert.ok(s.dice>0&&s.dice<1)
  assert.ok(s.channels.every(c=>c.n>0))
 }
 const f=frames.at(-1),a=sums.at(-1),b=regress({run,f,inputs:frames[0].inputs}).summary
 assert.deepEqual(solved({...f,scene:{center:[900,900,900]}}),a)
 assert.equal(series(sums,'if').n,6)
 assert.equal(series(sums,'dice').n,24)
 assert.notEqual(a.rows[0].b,b.rows[0].b)
 assert.equal(sums[0].rows[0].b,b.rows[0].b)
 assert.equal(a.rows[0].a,b.rows[0].a)
})
test('Real frame requires an explicit optical origin; invalid camera times and missing EPD excluded',()=>{
 const f=structuredClone(frames[3]),inputs=f.inputs
 const m=f.measurements[2]
 m.originUm=[0,Infinity,0];assert.throws(()=>checkFrame(run,f))
 delete m.originUm
 assert.equal(regress({run:{...run,source:'device'},f,inputs}).a.valid,false)
 m.originUm=[0,0,0]
 m.timeNs=String(BigInt(m.timeNs)+500n)
 f.measurements=f.measurements.slice(0,4)
 const a=regress({run,f,inputs})
 assert.equal(a.a.reason,'超时差')
 assert.equal(a.summary.dice,null)
 assert.equal(a.epds.length,0)
})
test('Out-of-time model gates never use a clamped endpoint or wrong phase',()=>{
 const f=frames[3],s=regress({run,f,inputs:{...f.inputs,delay:1}}).summary
 assert.equal(s.rows[0].b,null);assert.equal(s.dice,null)
 const a=regress({run,f,inputs:{...f.inputs,delay:2.1}})
 assert.equal(a.b.valid,false)
 assert.equal(a.summary.dice,null)
})
test('Two noisy oblique views of an oblate sheet recover the independent plane tilt',()=>{
 for(const azimuth of [44,105,145]){
 const theta=32*Math.PI/180,phi=azimuth*Math.PI/180
 const N=[Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta)]
 const views=[[0,1],[Math.sqrt(.75),-.5]].map(([u,z],j)=>{
  const m=target('S'+(j+1)),U=u*N[0]+z*N[2],V=N[1]
  const a=35**2,b=4**2-a,xx=a+b*U*U,yy=a+b*V*V,xy=b*U*V
  m.data=m.data.map((_,i)=>{
   const x=i%180-89.5,y=69.5-Math.floor(i/180)
   return Math.round(232+4*Math.sin(i)-(yy*x*x+xx*y*y-2*xy*x*y<=xx*yy-xy*xy?210:0))
  })
  return detect(m)
 })
 const result=stereo(views)
 if(azimuth===44){assert.equal(result.tilt,null);assert.equal(result.reason,"轴差小");continue}
 assert.ok(Number.isFinite(result.tilt),result.reason)
 near(result.tilt,32,1.5)
 }
})
import {matchedGate} from '../connect/shot.mjs'
test('Keep the selected event across shots without inventing missing gates',()=>{
 assert.equal(matchedGate(frames,2,4,0,23),6)
 assert.equal(matchedGate(frames,3,4,1,6),4)
 assert.equal(matchedGate(frames,4,3,0,23),0)
})
import {emission} from '../src/emission.mjs'
test('PCAM preserves separated lobes and their relative intensity, including below 25%',()=>{
 const solve=ratio=>stereo([1,2].map(j=>{
  const m=target('P'+j,[0,0,0],0)
  m.data=m.data.map((_,i)=>{
   const u=i%180-89.5,v=Math.floor(i/180)-69.5
   const gauss=x=>Math.exp(-((u-x)**2+v*v)/82)
   return Math.round(8+213*Math.sqrt(gauss(-19)+ratio*gauss(19)))
  })
  return detect(m)
 }))
 const a=solve(.14),b=solve(.75)
 assert.ok(a.valid&&b.valid)
 const vol=emission(a,b,92)
 for(const v of vol.errors.flat())assert.ok(v<.09,'camera-grid TV '+v)
 const rightFraction=k=>{
  const {fields,n,center,step}=vol
  let mass=0
  for(let i=0;i<n**3;i++)if(center[1]+(Math.floor(i/n)%n-(n-1)/2)*step>0)mass+=fields[k][i]
  return mass
 }
 assert.ok(rightFraction(0)>.06&&rightFraction(1)>rightFraction(0)*2)
 assert.ok(vol.overlap<.8)
 near(emission(a,a).overlap,1,1e-6)
 assert.equal(emission(null,null),null)
})
test('PCAM recovers analytic Gaussian 4σ and reports reprojection error per view',()=>{
 const a=pair('P',[0,0,0],0),v=emission(a,null)
 for(const d of v.spans[0])near(d,4*Math.sqrt(90),.45)
 assert.ok(v.errors[0].every(e=>e>=0&&e<.03))
 assert.equal(v.errors[1],null);assert.equal(v.dice,null)
})
test('Optional outlet measurements stay independent and never substitute a model value for missing A',()=>{
 const f=structuredClone(frames[3])
 f.outputs={...f.outputs,plasma:400,through:.88}
 checkFrame(run,f)
 const r=regress({run,f,inputs:f.inputs})
 assert.deepEqual(r.summary.performance.map(v=>v.a),[400,88])
 assert.ok(r.summary.performance.every(v=>Number.isFinite(v.b)&&v.d===v.a-v.b))
 f.outputs.through=1.01
 assert.throws(()=>checkFrame(run,f))
})
