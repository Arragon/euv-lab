import {cal,bindCalibration} from './calibration.mjs'
// A pair of synchronized probe gates. Same port axes as S46. A post-MP
// electron-refraction estimate is deliberately NOT reported as a tin mask.
import {setups,project,axisOrigin,shadowMask,image,finish} from './metrology.mjs'
import {clock,coldState} from './timeline.mjs'
import {measureShadow,intersectAxes} from './dual-scam.mjs'
import {plumeField,plumeValue} from './plume.mjs'
import {constants,criticalDensity} from './plasma.mjs'
import {position} from './pulses.mjs'
const ports=setups.schupp.filter(a=>a.kind==='SCAM')
const width=240,height=156
let nc
export let shutter,acceptance
bindCalibration(c=>{
 nc=criticalDensity(c['scam.wave']);shutter=c['scam.gate'];acceptance=c['scam.acceptance']
})
const frames=new WeakMap()
// Keep one common fixed field while scrubbing: no autozoom at pulse boundaries.
export function fieldOfView(p,r){
 if(frames.has(r))return frames.get(r)
 const c=clock(p,r)
 const samples=Array.from({length:41},(_,i)=>coldState(p,r,c.start+(c.end-c.start)*i/40))
 const lo=k=>Math.min(...samples.map(v=>v.point[k]-v.shape.radius))
 const hi=k=>Math.max(...samples.map(v=>v.point[k]+v.shape.radius))
 const origin=['x','y','z'].map(k=>(lo(k)+hi(k))/2)
 let half=0
 for(const {point,shape} of samples)for(const port of ports){
  const [u,v]=project(port,[point.x,point.y,point.z],origin)
  const size=shape.radius+shape.rimDiameter/2+9
  half=Math.max(half,Math.abs(u)+size,(Math.abs(v)+size)*width/height)
 }
 const span=cal['scam.span']||Math.ceil(half/10)*20
 const out={span,origin,tracked:Math.ceil((Math.max(...samples.map(s=>s.shape.radius+s.shape.rimDiameter/2))+12)*width/height/10)*20}
 frames.set(r,out)
 return out
}
// Integrate density over the 3D field using midpoint cells. Each sightline
// gets its own projected first and second moments. Bound Ne by available Sn.
function plasmaMoments(p,r,ns,origin){
 const field=plumeField(p,r,ns-clock(p,r).peak)
 if(!field)return null
 const {frame,columns,step,hMin,hMax,point}=field
 const dh=(hMax-hMin)/24
 const ref=position(p,r,ns*.001)
 const centre=origin.map((x,i)=>x-[ref.x-r.tx,ref.y-r.ty,ref.z-r.advance][i])
 const stats=ports.map(port=>{
   const z=point(0,0,1)
   const a=project(port,[z.x,z.y,z.z],[r.sx,r.sy,point(0,0,0).z])
   return {port,du:a[0],dv:a[1],u:0,v:0,x2:0,y2:0,xy:0}
 })
 let total=0
 for(const cell of columns){
   if(cell.w<1e-5)continue
   let m0=0,m1=0,m2=0
   for(let i=0;i<24;i++){
     const h=hMin+(i+.5)*dh,d=plumeValue(cell,h).density,z=h*frame.length
     m0+=d;m1+=d*z;m2+=d*z*z
   }
   total+=m0
   const pos=point(cell.u,cell.v,0)
   for(const a of stats){
     const [u,v]=project(a.port,[pos.x,pos.y,pos.z],axisOrigin(a.port,centre))
     a.u+=u*m0+a.du*m1;a.v+=v*m0+a.dv*m1
     a.x2+=u*u*m0+2*u*a.du*m1+a.du*a.du*m2
     a.y2+=v*v*m0+2*v*a.dv*m1+a.dv*a.dv*m2
     a.xy+=u*v*m0+(v*a.du+u*a.dv)*m1+a.du*a.dv*m2
   }
 }
 if(!total)return null
 const c=clock(p,r),index=Math.min(c.absorbed.length-1,Math.floor((ns-c.mp)/c.data.dt))
 // First ionization alone costs at least 7.34392 eV per electron
 // (neutral Sn, NIST). This is an upper bound, not an ionization model.
 const limit=(c.absorbed[index]||0)/(7.34392*constants.charge)
 const electrons=Math.min(limit,total*r.critical*step**2*dh*frame.length*1e-18,
   r.dropNg*1e-12*r.sheet*frame.Z/constants.tinMass)
 return stats.map(a=>{
  const u=a.u/total,v=a.v/total
  const xx=a.x2/total-u*u,yy=a.y2/total-v*v,xy=a.xy/total-u*v
  return {u,v,xx,yy,xy,electrons}
 })
}
// Small-angle deflection of a 560 nm collimated probe: |grad N_e|/(2 n_c).
// N_e is a moment-matched Gaussian column. Intensity acceptance is a
// Gaussian in angle. The angular width is an assumption, not a camera spec.
export function deflection(im,g){
 if(!g)return
 const {width:w,height:h,pitch,pixels}=im,{xx,yy,xy,electrons}=g
 const det=xx*yy-xy*xy
 if(det<=1e-10)return
 const norm=electrons*1e18/(2*Math.PI*Math.sqrt(det)*2*nc*acceptance)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=(i+.5-w/2)*pitch-g.u,y=(h/2-j-.5)*pitch-g.v
   const a=(yy*x-xy*y)/det,b=(xx*y-xy*x)/det
   const d=norm*norm*(a*a+b*b)*Math.exp(-x*a-y*b)
   pixels[i+j*w]+=-Math.expm1(-.5*d)
 }
}
export function pairedGate(p,r,state,tracking=false,wide=false){
 const lens=fieldOfView(p,r),c=clock(p,r),ns=state.ns
 const origin=tracking?[state.point.x,state.point.y,state.point.z]:lens.origin
 const span=wide?Math.max(lens.span,Math.ceil(6*c.data.frames.at(-1).length/100)*100):tracking?lens.tracked:lens.span
 const ims=ports.map(()=>image(width,height,span))
 const hi={width:2*width,height:2*height,pitch:span/(2*width)}
 const hot=state.heated&&state.dt>0
 // Split a shutter straddling the arrival boundary; never include future
 // light in the pre-MP frame. Three samples per nonempty subinterval.
 const after=hot?Math.min(shutter,state.dt):0,before=shutter-after
 if(before>0)for(let k=0;k<3;k++){
  const t=ns-after-(k+.5)*before/3,q=coldState(p,r,t)
  ports.forEach((port,i)=>{
   const mask=shadowMask(hi,port,p,r,t*.001,origin,q),out=ims[i].pixels
   for(let j=0;j<hi.height;j++)for(let x=0;x<hi.width;x++){
    if(mask[j*hi.width+x])out[(j>>1)*width+(x>>1)]+=before/(12*shutter)
   }
  })
 }
 if(after>0)for(let k=0;k<3;k++){
  const t=ns-(k+.5)*after/3
  const gas=plasmaMoments(p,r,t,origin)
  if(!gas)continue
  for(let i=0;i<2;i++){
   const tmp=image(width,height,span)
   deflection(tmp,gas[i])
   for(let m=0;m<tmp.pixels.length;m++)ims[i].pixels[m]+=tmp.pixels[m]*after/(3*shutter)
  }
 }
 const views=ports.map((port,i)=>{
   const image=finish(ims[i],cal['scam.blur'])
   const measure=hot?{valid:false,reason:'受热阶段'}:measureShadow(image)
   return {port,image,measure}
 })
 const pair=hot?{tilt:null,reason:'受热阶段'}:state.shape.flat<.99?{tilt:null,reason:'未成片'}:intersectAxes(views)
 return {views,span,origin,pair,hot,after,ns}
}
