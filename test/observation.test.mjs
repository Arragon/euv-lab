import test from 'node:test'
import assert from 'node:assert/strict'
import {observation,ports} from '../src/observation.mjs'
import {dot,project} from '../src/metrology.mjs'
import {focusExample} from '../src/focus-scan.mjs'
import {benchDefaults} from '../src/controls.mjs'
import {simulate} from '../src/model.mjs'
import {pairedGate} from '../src/sequence-scam.mjs'
import {timedImage} from '../src/live-diagnostics.mjs'
import {plumeSamples} from '../src/plume.mjs'
import {clock,shotAt} from '../src/timeline.mjs'

const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
const p={...focusExample(),...benchDefaults,ppX:30,ppY:12}
const r=simulate(p),c=clock(p,r),s=shotAt(p,r,c.mp)
const xy=({x,y,z})=>[x,y,z]

test('Observation frames use the right-handed object view with falling X down',()=>{
 assert.deepEqual(Object.keys(ports),['S1','S2','P1','P2'])
 assert.throws(()=>observation('E1'),RangeError)
 // Independent predictions in the user XYZ frame. u points to image right.
 const right={S1:[0,0,1],S2:[0,Math.sqrt(3)/2,-.5],P1:[0,Math.SQRT1_2,-Math.SQRT1_2],P2:[0,Math.SQRT1_2,Math.SQRT1_2]}
 for(const [id,port] of Object.entries(ports)){
   const world=([x,y,z])=>[-y,x,z]
   const [a,b,d]=world(port.u)
   ;[a,b,d].forEach((v,i)=>near(v,right[id][i]))
   world(port.v).forEach((v,i)=>near(v,i===0?-1:0))
   // u cross v = n in physical coordinates
   world(port.n).forEach((v,i)=>near(v,[0,-d,b][i]))
 }
})
test('Frame corners are projected onto the actual raster edges in all crops',()=>{
 for(const track of [false,true])for(const wide of [false,true]){
   const pair=pairedGate(p,r,s,track,wide)
   for(const id in ports){
     const {port,origin,width,height,corners,cols,rows}=observation(id,pair)
     if(port.kind==='SCAM'){
       assert.deepEqual(origin,track?xy(s.point):pair.origin)
       const im=pair.views.find(a=>a.port===port).image
       near(width,im.width*im.pitch);near(height,im.height*im.pitch)
       assert.equal(im.width,cols);assert.equal(im.height,rows)
     }else{
       assert.deepEqual(origin,[0,0,70]);assert.deepEqual([width,height],[600,390])
     }
     corners.forEach((a,i)=>{
       const [u,v]=project(port,a,origin)
       near(u,(i===1||i===2?1:-1)*width/2);near(v,(i<2?1:-1)*height/2)
       near(dot(port.n,a.map((q,k)=>q-origin[k])),0)
     })
   }
 }
})
test('Off-axis MP tin positions agree with the two independently rasterized exposure centroids',()=>{
 const pair=pairedGate(p,r,s)
 for(const {port,image} of pair.views){
   const [u,v]=project(port,xy(s.point),pair.origin)
   // Six-nanosecond motion blur is real. Compare within one object pixel.
   near(image.cu,u,image.pitch);near(image.cv,v,image.pitch)
 }
 assert.ok(pair.views[0].image.cu>0&&pair.views[1].image.cu<0)
})
test('Moving plume projected into orthogonal PCAMs has the same sign and centroid as the measured pixels',()=>{
 const t=shotAt(p,r,c.euv)
 for(const band of ['broad','euv']){
   const samples=plumeSamples(p,r,t.frame.t,band)
   const mean=['x','y','z'].map(k=>samples.reduce((s,q)=>s+q.w*q[k],0)/samples.reduce((s,q)=>s+q.w,0))
   const actual=mean.map((x,i)=>x+xy(t.point)[i]-xy(s.point)[i])
   for(const id of ['P1','P2']){
     const {port,origin}=observation(id)
     const im=timedImage(p,r,t,port,band)
     const [u,v]=project(port,actual,origin)
     assert.ok(im.total>.999)
     near(im.cu,u,.15);near(im.cv,v,.15)
   }
 }
})
