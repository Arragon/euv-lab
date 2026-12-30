import {cal} from './calibration.mjs'
// Spatial reconstruction of a single time bin from plasma.mjs. This module
// redistributes that bin's light. It does not calculate another CE or add
// emission to the energy budget. Distances are in µm in the chamber frame.
//
// Physical constraints: the intercepted MP profile in pulses.couple, a
// finite tin column, and the front/back ordering in Hemminga et al. (S43,
// Fig. 1d). The stand-off, compression and temperature profiles below are
// illustrative closures, not measurements or a radiation-hydrodynamic solve.
import {constants,escape,timeFrame,trace} from './plasma.mjs'

const sq=x=>x*x
const side=29, centre=(side-1)/2
const fields=new WeakMap()

// Reconstruct the projected sheet and cloud separately before lateral
// expansion. A separable Gaussian applies the same 15 µm floor and the
// same time-dependent broadening as the scalar second-moment model.
function footprint(r,frame,point,step,ca,sa){
 const cold=new Float64Array(side*side),cloud=cold.slice()
 let sumCold=0,sumCloud=0
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const m=i+side*j
   // Subcell integration across the sharp sheet edge.
   for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
     const {x,y}=point((i-centre+u/3)*step,(j-centre+v/3)*step,0)
     const a=(x-r.tx)*ca+(y-r.ty)*sa,b=(y-r.ty)*ca-(x-r.tx)*sa
     const G=Math.exp(-2*(sq(x-r.bx)+sq(y-r.by))/sq(r.waist))
     const q=r.cloudMass?r.cloudPeak*Math.exp(-.5*(sq(x-r.cloudX)+sq(y-r.cloudY))/sq(r.opacitySigma)):0
     const hollow=r.cloudMass?r.patchDepth*Math.exp(-.5*(sq((a-r.patchU)/r.patchA)+sq((b-r.patchV)/r.patchB))):0
     if(sq(a/r.minor)+sq(b/r.radius)<=1)cold[m]+=G*(1-q)*(1-hollow)
     cloud[m]+=G*q
   }
   sumCold+=cold[m];sumCloud+=cloud[m]
 }
 // Preserve the continuous fit's cold and rarefied fractions despite grid
 // truncation. Resolve subpixel hits at the known interception centroid.
 const blur=Math.sqrt(Math.max(0,sq(frame.spot)-sq(r.emitSigma)))/step
 const kernel=Array.from({length:side},(_,i)=>Math.exp(-.5*sq(i/blur)))
 const smooth=(a,sum,share)=>{
   const result=new Float64Array(a.length)
   if(!share)return result
   if(!sum){a[centre*(side+1)]=1;sum=1}
   const tmp=result.slice()
   for(let j=0;j<side;j++)for(let i=0;i<side;i++)for(let k=0;k<side;k++)
     tmp[i+j*side]+=kernel[Math.abs(k-i)]*a[k+j*side]*share/sum
   for(let j=0;j<side;j++)for(let i=0;i<side;i++)for(let k=0;k<side;k++)
     result[i+j*side]+=kernel[Math.abs(k-j)]*tmp[i+k*side]
   return result
 }
 const sheet=smooth(cold,sumCold,r.coldCoupling),gas=smooth(cloud,sumCloud,r.cloudCoupling)
 const peak=sheet.reduce((v,a,i)=>Math.max(v,a+gas[i]),0)
 return Array.from(sheet,(v,i)=>({w:(v+gas[i])/peak,cloud:gas[i]/(v+gas[i]||1)}))
}

// u and v in the local tangent plane. h is directed toward the laser,
// along the surface normal, opposite to the target recoil. The origin is
// the footprint's first moment on the tilted plane, not the MP axis.
export function plumeField(p,r,tNS=r.timePeak){
 const data=trace(p,r)
 if(!Number.isFinite(tNS)||tNS<data.begin||tNS>data.end)return null
 const f=timeFrame(data,tNS)
 if(!(f.radMW>0&&r.coupling>0&&f.ratio>0))return null
 const prior=fields.get(r)
 if(prior?.frame===f)return prior
 const ca=Math.cos(r.azimuth),sa=Math.sin(r.azimuth)
 const t=r.tiltDeg*Math.PI/180,ct=Math.cos(t),st=Math.sin(t)
 const z0=r.advance+((r.sx-r.tx)*ca+(r.sy-r.ty)*sa)*st/ct
 const point=(u,v,h)=>({
  x:r.sx+ca*(u*ct+h*st)+sa*v,
  y:r.sy+sa*(u*ct+h*st)-ca*v,
  z:z0+u*st-h*ct
 })
 const step=f.spot*3.5/centre
 const weights=footprint(r,f,point,step,ca,sa)
 const M=r.dropNg*1e-12*r.sheet*f.Z/(constants.tinMass*r.critical*constants.coreArea*sq(f.spot)*f.length*1e-18)
 const columns=Array.from(weights,({w,cloud},i)=>{
   const u=(i%side-centre)*step,v=(Math.floor(i/side)-centre)*step
   const {x,y}=point(u,v,0)
   const flux=Math.exp(-2*(sq(x-r.bx)+sq(y-r.by)-sq(r.sx-r.bx)-sq(r.sy-r.by))/sq(r.waist))
   // Only columns with a dense reservoir can reach the CO₂ cutoff.
   const capacity=M*w,ratio=Math.min(1,capacity),cut=capacity>=1
   const mix=cloud*r.cloudDepth/f.length
   const height=cut?(cal['plume.front']+cal['plume.mix']*mix)*Math.sqrt(w)*(1-1/capacity):0
   const Te=f.Te*flux**.2
   return {u,v,w,ratio,cut,height,Te,mix,tau:f.tau*ratio/f.ratio}
 })
 const field={point,frame:f,columns,step,side,hMin:-.68,hMax:2.6}
 fields.set(r,field)
 return field
}

// d>0 is the incident side. In the corona ne ~ exp(-d) with d in
// density scale lengths. Direct CO₂ deposition stops at the cutoff, but
// redistributed heat and 13.5 nm emission extend into the denser side.
export function plumeValue(c,h){
 const d=h-c.height,out=Math.max(0,d),back=Math.max(0,-d)/(1+c.mix)
 const ne=c.ratio*Math.exp(-out)*(c.cut?1+cal['plume.compression']*(-Math.expm1(-back/cal['plume.scale'])):1)
 const T=c.Te*Math.exp(-cal['plume.corona']*out-cal['plume.back']*sq(back))
 const excitation=Math.min(1,T/cal['thermal.excitation'])
 const density=ne*Math.sqrt(c.w)*Math.exp(-cal['plume.density']*sq(back))
 const broad=sq(density)*Math.sqrt(T)
 const band=Math.exp(-.5*sq((T-constants.tempPeak)/constants.tempWidth))*excitation
 const euv=broad*band*escape(c.tau*Math.exp(-out)*(1+back))
 const absorb=c.cut&&d<0?0:c.w*sq(ne)*Math.exp(-out/cal['plume.frontAbs']-cal['plume.backAbs']*sq(back))
 return {broad,euv,density,absorb}
}

// Normalized quadrature for a projected image. Multiply each w by the
// requested frame's euvMW (2π in-band) or radMW (total radiation proxy).
// Neither band is a calibrated camera response. Midpoint strata in depth
// resolve the layer while avoiding a regular lattice in an oblique view.
export function plumeSamples(p,r,tNS=r.timePeak,band='euv'){
 if(band!=='euv'&&band!=='broad')throw new RangeError('Unknown radiation band')
 const field=plumeField(p,r,tNS)
 if(!field||!(band==='euv'?field.frame.euvMW:field.frame.radMW))return []
 const {columns,step,point,frame}=field
 const result=[]
 // Target a spacing of about 6 µm in the emitting layers for the
 // diagnostic's 4 µm RMS PSF. Stagger only the transverse subcell, never
 // the physical depth, and conserve each column's first moment.
 const across=Math.min(6,Math.ceil(step/7))
 const count=Math.max(20,Math.min(80,Math.ceil(1.8*frame.length/Math.min(6,12/across))))
 const nodes=Array.from({length:count+1},(_,k)=>-.6+k*1.8/count)
 nodes.push(1.35,1.55,1.85,2.25)
 const weights=new Float64Array(nodes.length-1)
 const offsets=Array.from(weights,(_,k)=>step*((k%across+.5)/across-.5))
 let total=0
 for(const c of columns){
   if(c.w<1e-5)continue
   let sum=0,moment=0
   for(let k=0;k<weights.length;k++){
     const h=c.height+(nodes[k]+nodes[k+1])/2
     const w=plumeValue(c,h)[band]*(nodes[k+1]-nodes[k])
     weights[k]=w
     sum+=w;moment+=w*offsets[k]
   }
   if(!(sum>0))continue
   const shift=moment/sum,flip=Math.round(c.u/step)%2?-1:1
   for(let k=0;k<weights.length;k++){
     const w=weights[k]
     if(!(w>0))continue
     const h=c.height+(nodes[k]+nodes[k+1])/2
     const q=point(c.u,c.v+flip*(offsets[k]-shift),h*frame.length)
     result.push({...q,w})
   }
   total+=sum
 }
 for(const s of result)s.w/=total
 return result
}
