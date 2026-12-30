import {cal,bindCalibration,portSpecs} from './calibration.mjs'
import {initialHeight,effectiveRP} from '../src/controls.mjs'
// Physical object space, µm. n points from source to receiver. The optical
// axis looks along -n. theta is measured from the incident side (-Z).
import {morphology} from './evolution.mjs'
import {position,cloudAt} from './pulses.mjs'
import {trace,angular} from './plasma.mjs'
import {plumeSamples} from './plume.mjs'
const pi=Math.PI,deg=pi/180
export const dot=([a,b,c],[x,y,z])=>a*x+b*y+c*z
export function basis(theta,phi) {
 const a=theta*deg,b=phi*deg,x=Math.sin(a)*Math.cos(b),y=Math.sin(a)*Math.sin(b),z=-Math.cos(a)
 const d=Math.hypot(x,z)
 if(d<1e-10)return {n:[0,Math.sign(y),0],u:[1,0,0],v:[0,0,Math.sign(y)]}
 return {n:[x,y,z],u:[z/d,0,-x/d],v:[-y*x/d,d,-y*z/d]}
}
// Preserve port identity: existing scene, observation and projection consumers
// share these objects. Public azimuth starts at +X, internal azimuth at +Y.
export const setups={asml:[],schupp:[],cymer:[]}
for(const [layout,kind,id] of portSpecs)setups[layout].push({layout,kind,id})
bindCalibration(c=>{
 for(const port of Object.values(setups).flat()){
  const {layout,id,kind}=port,key=layout+'.'+id+'.',read=k=>c[key+k]
  const theta=read('theta'),phi=(read('phi')+270)%360,roll=read('roll')*deg
  const {n,u,v}=basis(theta,phi),a=Math.cos(roll),b=Math.sin(roll)
  Object.assign(port,{theta,phi,n,u:u.map((x,i)=>x*a+v[i]*b),v:v.map((x,i)=>x*a-u[i]*b),
   offsetU:read('offsetU'),offsetV:read('offsetV'),distance:read('distance')})
  if(kind==='EPD')Object.assign(port,{field:read('field'),diameter:read('diameter')})
 }
})
export function axisOrigin(port,origin){
 return origin.map((x,i)=>x+port.u[i]*(port.offsetU||0)+port.v[i]*(port.offsetV||0))
}
export const focalPoint=[0,0,70]
export function project({u,v},point,origin=focalPoint){
 const a=point.map((val,i)=>val-origin[i])
 return [dot(a,u),dot(a,v)]
}
// Normalise once to the active model's in-band energy, including the fast model.
// A MW × ns is a mJ. Instantaneous values in this module are in MW.
const curveCache=new WeakMap()
export function sourceCurve(p,r){
 if(curveCache.has(r))return curveCache.get(r)
 const {frames,dt}=trace(p,r)
 const integral=frames.reduce((s,f)=>s+f.euvMW*dt,0)
 const factor=integral>0?r.plasma*1000/r.hz/integral:0
 const source=frames.map(f=>f.euvMW*factor)
 const out={source,available:integral>0||r.plasma===0}
 curveCache.set(r,out)
 return out
}
export function directions(p,r,layout) {
 const {frames}=trace(p,r)
 const model=angular(r.tiltDeg,r.azimuth,p.contrast/100,cal['collector.omega'])
 // The quick model supplies only an integral in the incident hemisphere.
 // Use the same directional shape for the diagnostic, scaled to that integral.
 const bandMJ=r.plasma*1000/r.hz
 const {source,available}=sourceCurve(p,r)
 return setups[layout].filter(a=>a.kind==='EPD').map(a=>{
   const k=model.relative(-a.n[2],a.phi*deg)/(4*pi*model.backFraction)
   const energy=bandMJ*k
   const samples=frames.map((f,i)=>[f.t,source[i]*k])
   return {...a,energy,samples,peak:Math.max(...samples.map(x=>x[1])),hasTrace:available&&energy>0}
 })
}
// Linear object-space response. The radiometric moments are evaluated
// before transfer to a display colormap. Widths = four standard deviations.
export function image(width,height,span){
 return {width,height,pitch:span/width,pixels:new Float64Array(width*height)}
}
export function finish(im,sigma){
 const {pixels:a,width:w,height:h,pitch:p}=im
 const b=new Float64Array(a.length),s=sigma/p,N=Math.ceil(s*3.8)
 const weights=Array.from({length:2*N+1},(_,k)=>Math.exp(-.5*((k-N)/s)**2))
 const d=weights.reduce((t,m)=>m+t,0)
 for(let l=-N;l<=N;l++){
  const m=weights[l+N]/d
  for(let j=0;j<h;j++)for(let i=Math.max(0,-l);i<Math.min(w,w-l);i++)b[j*w+i]+=a[j*w+i+l]*m
 }
 a.fill(0)
 for(let l=-N;l<=N;l++){
  const m=weights[l+N]/d
  for(let i=Math.max(0,-l)*w;i<Math.min(h,h-l)*w;i++)a[i]+=b[i+l*w]*m
 }
 let total=0,x=0,y=0,xx=0,yy=0,peak=0,border=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=(i+.5-w/2)*p,v=(h/2-j-.5)*p,z=a[j*w+i]
  total+=z;x+=u*z;y+=v*z;xx+=u*u*z;yy+=v*v*z;peak=Math.max(peak,z)
  if(!i||!j||i===w-1||j===h-1)border=Math.max(z,border)
 }
 const cu=total?x/total:null,cv=total?y/total:null
 return {...im,total,peak,cu,cv,clipped:border>peak*.003,
  du:total?4*Math.sqrt(Math.max(0,xx/total-cu*cu)):null,
  dv:total?4*Math.sqrt(Math.max(0,yy/total-cv*cv)):null}
}
// The probe integrates the 6 ns immediately preceding the selected sample.
// Opaque geometrical projection. The edge-on silhouette retains a finite
// thickness, plus a toroidal rim. Free vapor has no assumed visible opacity.
export function shadowMask(im,port,p,r,t,origin,state=null){
 const {width:w,height:h,pitch:px}=im,a=new Uint8Array(w*h)
 const q=state?.point??position(p,r,Math.max(t,0))
 if(t<0&&!state)q.y-=cal['drop.speed']*t
 const m=state?.shape??morphology(p.tin,r.expansion,Math.max(t,0)),g=state?.gas??cloudAt(p,r,Math.max(t,0),m)
 const [cx,cy]=project(port,[q.x,q.y,q.z],axisOrigin(port,origin))
 const b=r.azimuth,i=r.tiltDeg*deg,axis=[-Math.cos(b)*Math.sin(i),-Math.sin(b)*Math.sin(i),Math.cos(i)]
 const cos=Math.min(1,Math.abs(dot(axis,port.n))),sin=Math.sqrt(1-cos*cos)
 const U=dot(port.u,axis),V=dot(port.v,axis),len=Math.hypot(U,V)
 const ca=len?U/len:1,sa=len?V/len:0
 const R=m.radius,B=state?Math.hypot(R*cos,state.round*sin):R*(1-m.flat+cos*m.flat),half=.5*g.coreThickness*sin*m.flat
 const reach=R+half+m.rimDiameter
 const ix=w/2+cx/px,iy=h/2-cy/px
 for(let j=Math.max(0,Math.floor(iy-reach/px));j<Math.min(h,iy+reach/px);j++){
  for(let k=Math.max(0,Math.floor(ix-reach/px));k<Math.min(w,ix+reach/px);k++){
   const x=(k+.5-ix)*px,y=(iy-j-.5)*px
   const u=x*ca+y*sa,v=y*ca-x*sa
   if(Math.abs(v)<=R && Math.abs(u)<=half+B*Math.sqrt(1-(v/R)**2))a[j*w+k]=1
  }
 }
 const rr=m.rimDiameter/2/px
 if(rr>0){
  const steps=Math.ceil(2*pi*R/px*2)
  for(let k=0;k<steps;k++){
   const u=R*cos*Math.cos(2*pi*k/steps)/px,v=R*Math.sin(2*pi*k/steps)/px
   const x=ix+ca*u-sa*v,y=iy-sa*u-ca*v
   for(let j=Math.max(0,Math.floor(y-rr));j<Math.min(h,y+rr);j++)
    for(let i=Math.max(0,Math.floor(x-rr));i<Math.min(w,x+rr);i++)
     if((j+.5-y)**2+(i+.5-x)**2<=rr**2)a[j*w+i]=1
  }
 }
 return a
}
export function shadow(p,r,port,t=p.delay,span=320) {
 const im=image(400,260,span),factor=3,hi=image(1200,780,span)
 const origin=[0,initialHeight(p)-cal['drop.speed']*t,cal['impact.push']*t]
 for(let k=0;k<3;k++){
  const a=shadowMask(hi,port,p,r,t-(k+.5)*cal['scam.gate']/3000,origin)
  for(let j=0;j<hi.height;j++)for(let i=0;i<hi.width;i++)if(a[j*hi.width+i])im.pixels[Math.floor(j/factor)*im.width+Math.floor(i/factor)]+=1/27
 }
 return {...finish(im,cal['scam.blur']),origin,t}
}
// Integrate separate time bins by equal emitted-energy quantiles. A weak
// late-time bin contributes proportionally, not an equally bright frame.
function emissionFrames(p,r,band,gate){
 const data=trace(p,r),key=band==='euv'?'euvMW':'radMW'
 if(gate==='peak')return [data.frames.reduce((a,b)=>a[key]>b[key]?a:b).t]
 if(gate!=='full')return [Number(gate)]
 const sum=data.frames.reduce((s,f)=>s+f[key],0)
 if(!(sum>0))return []
 const ts=[],n=10
 let a=0
 for(const f of data.frames){
  a+=f[key]
  while(ts.length<n&&a>=(ts.length+.5)*sum/n)ts.push(f.t)
 }
 return ts
}
const pool=new WeakMap()
export function emissionImage(p,r,port,band='broad',gate='full',span=320,shift=null){
 const im=image(400,260,span),{width:w,height:h,pitch:pix,pixels:a}=im
 let samples=pool.get(r)
 if(!samples||samples.band!==band||samples.gate!==gate){
  const times=emissionFrames(p,r,band,gate)
  samples={band,gate,times,sets:times.map(t=>plumeSamples(p,r,t,band))}
  pool.set(r,samples)
 }
 const m=samples.times.length,offset=shift?[dot(shift,port.u),dot(shift,port.v)]:[0,0]
 for(const cloud of samples.sets)for(const point of cloud){
  const u=point.x*port.u[0]+point.y*port.u[1]+(point.z-70)*port.u[2]+offset[0]-(port.offsetU||0)
  const v=point.x*port.v[0]+point.y*port.v[1]+(point.z-70)*port.v[2]+offset[1]-(port.offsetV||0)
  const x=u/pix+w/2-.5,y=h/2-.5-v/pix,i=Math.floor(x),j=Math.floor(y)
  for(let l=j;l<=j+1;l++)for(let k=i;k<=i+1;k++){
   if(l>=0&&l<h&&k>=0&&k<w)a[l*w+k]+=(1-Math.abs(k-x))*(1-Math.abs(l-y))*point.w/m
  }
 }
 return {...finish(im,cal['pcam.blur']),origin:focalPoint,times:samples.times}
}
