import {cal,bindCalibration} from './calibration.mjs'
// S6: direction of the impulse. S33 p31: PP → RP → MP ordering.
// RP is an independent incident pulse at the target. Its spatial / temporal
// constitutive laws below are illustrative. No vendor calibration is implied.
import {initialHeight,sameBeam} from './controls.mjs'
import {ellipse} from './interaction.mjs'
import {morphology,rho} from './evolution.mjs'
const pi=Math.PI, sq=x=>x*x, clamp=x=>Math.max(0,Math.min(1,x))
export let rarefaction
bindCalibration(c=>rarefaction=Object.freeze({fluence:c['rp.fluence'],formation:c['rp.formation'],
 lateral:c['rp.lateral'],axial:c['rp.axial']}))
export function validRP(p){return p.rp===1&&p.rpLead>0&&p.rpLead<p.delay*1000}
export function phaseTime(p,phase){
  if(!validRP(p))return p.delay*clamp((phase-1)/2)
  const lead=p.rpLead/1000
  return (p.delay-lead)*clamp((phase-1)/1.5)+lead*clamp((phase-2.5)*2)
}
export function position(p,r,t){
  return {x:p.err+r.ux*t,y:initialHeight(p)-cal['drop.speed']/1000*p.trigger+(r.uy-cal['drop.speed'])*t,z:r.uz*t}
}
function minorAt(p,r,R){
  const t=r.tiltDeg*pi/180
  return Math.hypot(R*Math.cos(t),p.tin/2*Math.sin(t))
}
// Intersection of the oblique chief ray with the extended sheet midplane.
// A hit on the finite disk, on the projected silhouette and a nonzero
// intercepted fraction are distinct questions, especially near the rim.
function plane(r,x,y,R,ray){
  const c=Math.cos(r.azimuth),s=Math.sin(r.azimuth),t=r.tiltDeg*pi/180
  const z0=(x*c+y*s)*Math.tan(t)/(1-(ray.slopeX*c+ray.slopeY*s)*Math.tan(t))
  x+=ray.slopeX*z0;y+=ray.slopeY*z0
  const u=(x*c+y*s)/Math.cos(t),v=y*c-x*s
  return {z:u*Math.sin(t),distance:Math.hypot(u,v),u,v,inside:+(Math.hypot(u,v)<=R)}
}
// Local depletion is a Gaussian on a homologous sheet. Advection preserves
// normalized ellipse coordinates. Depleted mass is part of the sheet, never
// an extra source of tin. The rim and detached material are left untouched.
export function prepare(p,r,ppMJ,bx,by,disk,erf,fields){
  const pp=disk(p.tin/2,fields.pp.spot/2,r.ppDx,r.ppDy)
  // First physical intersection with the incident sphere, relative to
  // its centre. If the axis misses, use the central plane for the marker.
  const {slopeX,slopeY}=fields.pp
  const a0=1+slopeX*slopeX+slopeY*slopeY,b0=r.ppDx*slopeX+r.ppDy*slopeY
  const disc=b0*b0+a0*(sq(p.tin/2)-sq(r.ppDelta))
  const ppInside=+(disc>=0),ppSurface=ppInside?(-b0-Math.sqrt(disc))/a0:0
  const mpDx=bx-r.tx,mpDy=by-r.ty,mp=plane(r,mpDx,mpDy,r.radius,fields.mp)
  const rpValid=+validRP(p),rpTime=rpValid?p.delay-p.rpLead/1000:0
  const a=position(p,r,rpTime),shape=morphology(p.tin,r.expansion,rpTime)
  const rpRadius=shape.radius,rpMinor=minorAt(p,r,rpRadius)
  // Linked commands include the common mirror walk. One beam has one
  // chief ray at both times. Two-colour tracking retains its lead offset.
  const rpBx=(p.link?bx-fields.mp.walkX:p.rpX)+fields.rp.walkX
  const rpBy=(sameBeam(p)?0:cal['drop.speed']/1000*p.rpLead)+(p.link?by-fields.mp.walkY:p.rpY)+fields.rp.walkY
  const rpDx=rpBx-a.x,rpDy=rpBy-a.y,rpPlane=plane(r,rpDx,rpDy,rpRadius,fields.rp)
  const sig=fields.rp.spot/2
  const hit=ellipse(rpMinor,rpRadius,r.azimuth,sig,rpDx,rpDy,erf)
  const rpOverlap=rpValid*hit.fraction,rpCaptured=p.rpMJ*rpOverlap
  // mJ/µm² × 1e9 -> J/m². Convert normal mean thickness to column mass.
  const column=rho*shape.thickness*1e-6*rpRadius/rpMinor
  const strength=rpValid*p.rpMJ*1e9/(2*pi*sig*sig*column*rarefaction.fluence)
  const depletion=shape.flat*(-Math.expm1(-strength))
  const fill=clamp(hit.fraction*2*sig*sig/(rpMinor*rpRadius))
  const rpDrive=rpCaptured>0?depletion*fill:0
  const out={ppOverlap:pp.fraction,ppCaptured:ppMJ*pp.fraction,
    ppCx:pp.x,ppCy:pp.y,ppInside,ppSurface,
    pushX:r.ux*p.delay,pushY:r.uy*p.delay,
    mpDx,mpDy,mpU:mp.u,mpV:mp.v,mpDepth:mp.z,mpDistance:mp.distance,mpInside:mp.inside,
    rpValid,rpTime,rpBx,rpBy,rpTx:a.x,rpTy:a.y,rpRadius,rpMinor,rpDx,rpDy,
    rpDepth:rpPlane.z,rpInside:rpPlane.inside,rpOverlap,rpCaptured,rpCx:hit.x,rpCy:hit.y,
    rpDrive,depletion,patchSigma:hit.sigma}
  return {...out,...cloudAt(p,{...r,...out,rpSpot:fields.rp.spot},p.delay,r)}
}
export function cloudAt(p,r,t,shape=morphology(p.tin,r.expansion,t)){
  const dt=Math.max(0,t-r.rpTime),a=position(p,r,t)
  const grow=r.rpDrive>0?-Math.expm1(-dt*1000/rarefaction.formation):0
  const cloudMass=shape.sheet*r.rpDrive*grow
  const areaScale=minorAt(p,r,shape.radius)/r.rpMinor
  const scale=shape.radius/r.rpRadius
  const c=Math.cos(r.azimuth),s=Math.sin(r.azimuth)
  const u=(r.rpCx*c+r.rpCy*s)*areaScale,v=(r.rpCy*c-r.rpCx*s)*scale
  const cloudX=a.x+u*c-v*s,cloudY=a.y+u*s+v*c
  const cloudZ=a.z+u*Math.tan(r.tiltDeg*pi/180)
  // Circular moment approximation in projection. The centroid follows
  // the heated patch. The velocity dispersions do not add net momentum.
  const span=dt*Math.sqrt(r.rpDrive)
  const cloudSigma=cloudMass?Math.hypot(r.patchSigma*Math.sqrt(areaScale*scale),span*rarefaction.lateral):0
  const cloudDepth=cloudMass?Math.hypot(shape.thickness/Math.sqrt(12),span*rarefaction.axial):0
  const volume=pi*p.tin**3/6*cloudMass
  const columnUM=cloudMass?volume/(2*pi*cloudSigma**2):0
  const cloudDensity=cloudMass?rho*columnUM/(Math.sqrt(2*pi)*cloudDepth):0
  const residual=shape.sheet-cloudMass
  return {cloudMass,residual,cloudX,cloudY,cloudZ,cloudSigma,cloudDepth,cloudDensity,columnUM,
    coreThickness:shape.thickness*(1-r.rpDrive*grow),patchDepth:r.depletion*grow,
    patchU:(r.rpDx*c+r.rpDy*s)*areaScale,patchV:(r.rpDy*c-r.rpDx*s)*scale,
    patchA:(p.link?r.rpSpot:p.rpWaist)/2*areaScale,patchB:(p.link?r.rpSpot:p.rpWaist)/2*scale}
}

// Integrated Gaussian products, preserving the first and radial second
// moments. All positions below are relative to the coasting target centre.
export function couple(r,a,bx,by,w,hit,h0,erf){
  const h=Math.min(1,r.thickness/h0)
  const geometric=hit.fraction
  if(!a.cloudMass)return {coldCoupling:h*geometric,cloudCoupling:0,intercept:geometric,
    opacitySigma:0,cloudPeak:0,coupling:h*geometric,emitSigma:hit.sigma,sx:r.tx+hit.x,sy:r.ty+hit.y}
  const s=w/2,c=Math.cos(r.azimuth),d=Math.sin(r.azimuth)
  const x=bx-r.tx,y=by-r.ty
  // Match both peak and integrated area of 1-exp(-tau*exp(-r²/2σ²)).
  // Radius variable u=exp(-r²/2σ²). Smooth integrand incl. the tail at u=0.
  const tau=a.columnUM/h0
  let integral=0
  for(let j=0;j<128;j++){
    const u=(j+.5)/128
    integral-=Math.expm1(-tau*u)/(128*u)
  }
  const g2=a.cloudSigma**2*integral/(-Math.expm1(-tau)), sum=g2+s*s
  // Peak response proxy from the column of a Gaussian cloud. Effective
  // covered rays are counted once, evaluating the cloud before the core.
  const cloudPeak=-Math.expm1(-a.columnUM/h0)
  const cx=a.cloudX-r.tx,cy=a.cloudY-r.ty
  const q=cloudPeak*g2/sum*Math.exp(-.5*(sq(x-cx)+sq(y-cy))/sum)
  const mx=(x*g2+cx*s*s)/sum,my=(y*g2+cy*s*s)/sum,ms=s*Math.sqrt(g2/sum)
  const disk=(x,y,s)=>ellipse(r.minor,r.radius,r.azimuth,s,x,y,erf)
  const weighted=(x,y,s)=>{
    const u=x*c+y*d,v=y*c-x*d
    const axis=(offset,center,sig)=>{
      const sum=s*s+sig*sig
      return [(offset*sig**2+center*s*s)/sum,s*sig/Math.sqrt(sum),
        sig/Math.sqrt(sum)*Math.exp(-.5*sq(offset-center)/sum)]
    }
    const [i,si,wi]=axis(u,a.patchU,a.patchA),[j,sj,wj]=axis(v,a.patchV,a.patchB)
    const m=ellipse(r.minor,r.radius,r.azimuth,si,i*c-j*d,i*d+j*c,erf,sj)
    return {...m,fraction:m.fraction*a.patchDepth*wi*wj}
  }
  // ∫ G [q + (1−q) h (1−depletion) 1_disk] over the entire MP footprint.
  const parts=[[hit,1],[weighted(x,y,s),-1],[disk(mx,my,ms),-q],[weighted(mx,my,ms),q]]
  let cold=0,fx=q*mx,fy=q*my,m2=q*(2*ms*ms+mx*mx+my*my)
  for(const [v,k] of parts){
    const z=k*v.fraction*h
    cold+=z;fx+=z*v.x;fy+=z*v.y;m2+=z*(v.x*v.x+v.y*v.y+2*v.sigma*v.sigma)
  }
  const coldCoupling=Math.max(0,Math.min(1-q,cold)),coupling=q+coldCoupling
  const intercept=clamp(geometric+q*(1-parts[2][0].fraction))
  const xx=coupling>1e-13?fx/coupling:0,yy=coupling>1e-13?fy/coupling:0
  const emitSigma=coupling>1e-13?Math.sqrt(Math.max(0,(m2/coupling-xx*xx-yy*yy)/2)):0
  return {opacitySigma:Math.sqrt(g2),cloudPeak,cloudCoupling:q,coldCoupling,coupling,intercept,emitSigma,sx:r.tx+xx,sy:r.ty+yy}
}
