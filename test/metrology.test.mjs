import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults as p,reference as r,simulate} from '../src/model.mjs'
import {trace} from '../src/plasma.mjs'
import {setups,dot,project,shadow,emissionImage,directions} from '../src/metrology.mjs'
const approx=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
test('S46 measured angles, S57 orthogonal receivers and S60 diametric pairs',()=>{
 assert.deepEqual(setups.schupp.map(a=>a.theta),[90,150,30,42,64,115])
 for(const ports of Object.values(setups)){
  for(const a of ports){
   for(const b of [a.u,a.v,a.n])approx(dot(b,b),1)
   approx(dot(a.u,a.v),0);approx(dot(a.u,a.n),0);approx(dot(a.n,a.v),0)
   approx(dot(a.n,[0,0,-1]),Math.cos(Math.PI*a.theta/180))
   const [x,y]=project(a,[a.n[0],a.n[1],a.n[2]+70])
   approx(x,0);approx(y,0)
  }
 }
 approx(dot(setups.cymer[0].n,setups.cymer[1].n),0)
 for(const a of setups.cymer.slice(2))assert.ok(2*Math.PI*(1+a.n[2])>4.2)
 for(let i=0;i<3;i++){
  const {n:a}=setups.asml[i],{n:b}=setups.asml[i+3]
  approx(a[0],-b[0]);approx(a[1],-b[1]);approx(dot(a,b),-1)
 }
})
test('SCAM finite disk seen edge-on, frontal silhouette, time gate and horizontal motion',()=>{
 const [a,b]=setups.schupp
 const side=shadow(p,r,a),front=shadow(p,r,b),tin=shadow(p,r,b,0)
 assert.ok(side.du>0&&side.du<front.du/8)
 approx(front.du/front.dv,Math.sqrt(3)/2,.02)
 approx(tin.dv,tin.du,.2);approx(tin.dv,Math.hypot(p.tin,6),.25)
 const q={...p,err:14}
 approx(shadow(q,simulate(q),b,0).cu-tin.cu,14*b.u[0],.1)
 const off={...p,ppX:40}
 assert.ok(shadow(off,simulate(off),a).du>side.du*2)
})
test('EPD recovered directional energy, including quick, resolved, zero and isotropic cases',()=>{
 for(const opt of [{},{resolved:1,ppX:25},{seed:0},{contrast:0}]){
  const q={...p,...opt},s=simulate(q)
  const {dt}=trace(q,s)
  for(const a of directions(q,s,'schupp')){
   approx(a.samples.reduce((sum,[,power])=>sum+power*dt,0),a.energy)
   if(!q.seed)assert.equal(a.energy,0)
   if(!q.contrast)approx(a.energy*2*Math.PI,s.plasma*1000/s.hz)
  }
 }
})
test('opposite detector pairs exchange under sign reversal with no change of total power',()=>{
 const at=x=>{const q={...p,ppX:x,resolved:1};return directions(q,simulate(q),'asml').map(a=>a.energy)}
 const a=at(30),b=at(-30)
 for(let i=0;i<3;i++)approx(a[i],b[i+3])
 assert.ok(Math.abs(a[0]-a[3])>.001);assert.ok(Math.abs(a[1]-a[4])>.01)
})
test('PCAM orthogonal projections, dark frames and widening the field preserve linear moments',()=>{
 const [a,b]=setups.cymer
 const u=emissionImage(p,r,a,'broad','peak',720),v=emissionImage(p,r,b,'broad','peak',720)
 approx(u.total,1,.002);approx(u.cu,-v.cu,.1);approx(u.cv,v.cv,.1)
 const q={...p,seed:0},dark=emissionImage(q,simulate(q),a)
 assert.equal(dark.peak,0);assert.equal(dark.cu,null)
 assert.ok(emissionImage(p,r,a,'broad','peak',160).clipped)
 const uv=emissionImage(p,r,a,'euv','full',720)
 assert.ok(uv.total>.98&&uv.total<=1.00001&&Math.abs(uv.cu-u.cu)>.1)
})
