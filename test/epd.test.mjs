import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate,workbenchDefaults as p} from '../src/model.mjs'
import {profile} from '../src/live-diagnostics.mjs'
import {detector,receiver,integrate,coneFraction,receive,standardReceiver as opt,detectorCSV} from '../src/epd.mjs'
const r=simulate(p),g=receiver(detector('cymer','E1'))
const close=(a,b,t=1e-11)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`)
test('pupil solid angle, isotropic limit, independent field and invalid geometry',()=>{
 close(g.omega,2*Math.PI*(1-400/Math.hypot(400,2)))
 close(coneFraction({...p,contrast:0},r,g),g.omega/(2*Math.PI))
 close(receiver(g.port,{...opt,field:60}).omega,g.omega)
 assert.throws(()=>receiver(g.port,{...opt,distance:0}))
 assert.throws(()=>receiver(detector('cymer','E6')))
})
test('all 14 lines of sight approach their existing directional intensities',()=>{
 for(const name of ['cymer','asml','schupp']){
  const q=profile(p,r,name)
  for(const [k,port] of q.epd.entries()){
   const geom=receiver(port,{diameter:.5,distance:900,field:360})
   close(coneFraction(p,r,geom)/geom.omega,q.portKW[k][100]/q.sourceKW[100],2e-8)
  }
 }
})
test('fixed PF clips transverse samples independently of depth, partitions conserve W',()=>{
 const z=(u,n,w)=>({x:u*g.port.u[0]+n*g.port.n[0],y:0,z:70+u*g.port.u[2]+n*g.port.n[2],w})
 const a=integrate([z(0,97,.1),z(95,-325,.3),z(-181,0,.6)],[0,0,0],g,12)
 close(a.fraction,.4);close(a.near,.1);close(a.inner,.1);close(a.watts,4.8)
 close(a.cells.reduce((s,c)=>s+c.w*a.fullW,0),a.watts)
})
test('single shot, no pre-MP contribution, stops monotonic, CSV uses absolute source clock',()=>{
 const q=profile(p,r),k=q.sourceKW.indexOf(q.peakKW)
 assert.equal(receive(p,r,q,-1,g).watts,0)
 const s=receive(p,r,q,k,g)
 const small=receive(p,r,q,k,receiver(g.port,{...opt,field:60}))
 assert.ok(s.watts>small.watts&&small.watts>0&&s.watts<=s.fullW+1e-10)
 const row=detectorCSV(q,g,q.time.map(()=>s)).split('\r\n')[k+1].split(',')
 close(+row[8],q.time[k]);close(+row[13],+row[14]+ +row[15]);close(+row[13],+row[16]+ +row[17])
 const off={...p,seed:0},offR=simulate(off)
 assert.equal(receive(off,offR,profile(off,offR),k,g).watts,0)
})
test('finite cone agrees with direct pupil-area quadrature for a tilted source',()=>{
 const port=detector('schupp','E2'),a=receiver(port,{diameter:12,distance:200,field:160})
 const tilt=.48,az=-1.03,C=.87
 const axis=[Math.sin(tilt)*Math.cos(az),Math.sin(tilt)*Math.sin(az),-Math.cos(tilt)]
 const weight=v=>1-C+C*((1+v.reduce((s,x,i)=>s+x*axis[i],0))/2)**2
 let num=0,den=0
 const N=240,M=96
 for(let j=0;j<M;j++){
  const phi=2*Math.PI*j/M,x=Math.cos(phi),y=Math.sin(phi)
  for(let i=0;i<N;i++){
   const t=(i+.5)/N,rho=6*t,L=Math.hypot(200,rho)
   const ray=port.n.map((n,k)=>(200*n+rho*(x*port.u[k]+y*port.v[k]))/L)
   num+=weight(ray)*rho*200*6/L**3
   const c=Math.sqrt(1-t*t)
   den+=weight([c*x,c*y,-t])
  }
 }
 close(coneFraction({contrast:C*100},{tiltDeg:tilt*180/Math.PI,azimuth:az},a),num/den,1e-9)
})
