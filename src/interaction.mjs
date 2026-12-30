import {cal,bindCalibration} from './calibration.mjs'
import {initialHeight,effectiveRP} from '../src/controls.mjs'
import {propagate} from './focus.mjs'
import {morphology} from './evolution.mjs'
// Reijers et al. (2018), Eqs. 1–4 and 8. Integrate a normal pressure
// impulse over the illuminated hemisphere in mu=cos(theta), phi.
// The law is transferred as a *relative* shape model, not a CO2 fit.
const tau=2*Math.PI
let exponent
export let ppWaist
bindCalibration(c=>{ppWaist=c['impact.waist'];exponent=c['impact.exponent']}) // independently formatted pre-pulse, µm
export function impulse(diam,dx,dy,waist=ppWaist,effective=diam) {
  const d=Math.hypot(dx,dy)
  if(!d&&waist===ppWaist)return {radial:0,axial:1}
  // Workbench assumes a critical surface radius of twice the drop radius.
  // S6 reconstruction passes the paper-specific radius directly.
  const k=2*exponent/(waist**2),k0=2*exponent/(ppWaist**2)
  let lateral=0,forward=0,norm=0
  for(let i=0;i<48;i++){
    const mu=(i+.5)/48, s=Math.sqrt(1-mu*mu), a=effective*s
    const base=mu**exponent*Math.exp(-k*a*a)
    norm+=mu**exponent*Math.exp(-k0*a*a)*mu*48
    for(let j=0;j<48;j++){
      const u=s*Math.cos(tau*(j+.5)/48)
      const weight=base*Math.exp(k*(2*d*effective*u-d*d))
      forward+=mu*weight
      lateral+=u*weight
    }
  }
  // Ablation pushes the mass away from the more brightly lit edge.
  const gain=(ppWaist/waist)**(2*exponent)/norm
  return {radial:d?-lateral*gain:0,axial:forward*gain}
}
export function target(p,ppMJ,walk,pp=propagate(p,'pp',0,p.ppRadius)) {
  const dx=p.ppX+walk+pp.walkX,dy=p.ppY+cal['drop.speed']/1000*p.trigger+pp.walkY,d=Math.hypot(dx,dy)
  const {radial,axial}=impulse(p.tin,dx,dy,pp.spot)
  const scale=(ppMJ/cal['impact.energy'])**exponent*(cal['impact.diameter']/p.tin)**1.5
  // Rotate the local impulse from +Z to the incident chief ray. The spot
  // integral is evaluated in the droplet's central transverse plane.
  const x=d?radial*dx/d:0,y=d?radial*dy/d:0
  const nz=1/Math.hypot(1,pp.slopeX,pp.slopeY)
  const nx=nz*pp.slopeX,ny=nz*pp.slopeY
  const dot=x*nx+y*ny,term=axial-dot/(1+nz)
  const ux=cal['impact.push']*scale*(x+nx*term),uy=cal['impact.push']*scale*(y+ny*term),uz=cal['impact.push']*scale*(nz*axial-dot)
  const expansion=cal['impact.expand']*scale*Math.hypot(radial,axial)
  const shape=morphology(p.tin,expansion,p.delay),{radius}=shape
  const trans=Math.hypot(ux,uy)
  const tilt=trans?Math.atan2(trans,uz):0
  const azimuth=trans?Math.atan2(-uy,-ux):d?Math.atan2(dy,dx):0
  const minor=Math.hypot(radius*Math.cos(tilt),p.tin/2*Math.sin(tilt))
  const tx=p.err+ux*p.delay,ty=initialHeight(p)-cal['drop.speed']/1000*p.trigger+(uy-cal['drop.speed'])*p.delay
  return {ppDx:dx,ppDy:dy,ppDelta:d,ux,uy,uz,expansion,...shape,minor,
          tiltDeg:tilt*180/Math.PI,azimuth,tx,ty,advance:uz*p.delay}
}

// Project an isotropic Gaussian onto the principal axes of the tin silhouette.
// Integrate across its short axis; the long axis uses truncated-normal moments.
export function ellipse(A,B,angle,s,x,y,erf,sB=s) {
  const u=Math.cos(angle),v=Math.sin(angle),a=x*u+y*v,b=-x*v+y*u
  const left=Math.max(-A,a-9*s),right=Math.min(A,a+9*s)
  const none={fraction:0,x:0,y:0,sigma:0}
  if(right<=left||Math.abs(b)>B+9*sB)return none
  const pdf=z=>Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)
  const mid=(left+right)/2,half=(right-left)/2,step=Math.PI/256
  let mass=0,mx=0,my=0,m2=0
  for(let i=0;i<256;i++){
    const t=(i+.5)*step,l=mid-half*Math.cos(t)
    const h=B*Math.sqrt(Math.max(0,1-(l/A)**2)),lo=(-h-b)/sB,hi=(h-b)/sB
    const weight=pdf((l-a)/s)*half*Math.sin(t)*step/s
    const slice=(erf(hi/Math.SQRT2)-erf(lo/Math.SQRT2))/2
    const mu=pdf(lo)-pdf(hi),second=slice+lo*pdf(lo)-hi*pdf(hi)
    mass+=weight*slice
    mx+=weight*l*slice
    my+=weight*(b*slice+sB*mu)
    m2+=weight*((l*l+b*b)*slice+2*b*sB*mu+sB*sB*second)
  }
  if(mass<1e-13)return none
  mx/=mass;my/=mass
  return {fraction:Math.min(1,mass),x:u*mx-v*my,y:v*mx+u*my,
          sigma:Math.sqrt(Math.max(0,(m2/mass-mx*mx-my*my)/2))}
}
