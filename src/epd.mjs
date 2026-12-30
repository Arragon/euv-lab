import {cal} from './calibration.mjs'
// S46, S48, S57, S60. Equivalent entrance pupil and independent PF field stop.
// Shared far-field angular law, no directional self-absorption reconstruction.
import {axisOrigin, focalPoint, dot, setups} from './metrology.mjs'
import {plumeSamples} from './plume.mjs'
export const standardReceiver=Object.freeze({diameter:4,distance:400,field:360})
export const limits={diameter:[.5,12],distance:[200,900],field:[60,900]}
export const detector=(layout,id)=>setups[layout]?.find(a=>a.kind==='EPD'&&a.id===id)
export function receiver(port,opt=port?.diameter?port:standardReceiver){
 if(port?.kind!=='EPD')throw new RangeError('Unknown EPD')
 for(const [k,[min,max]] of Object.entries(limits))
   if(!Number.isFinite(opt[k])||opt[k]<min||opt[k]>max)throw new RangeError(k)
 const {diameter,distance,field}=opt
 const alpha=Math.atan(diameter/(2*distance)),cos=Math.cos(alpha)
 const omega=2*Math.PI*Math.sin(alpha)**2/(1+cos)
 const origin=axisOrigin(port,focalPoint)
 const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>
  origin.map((x,i)=>x+field/2*(port.u[i]*u+port.v[i]*v)))
 return {port,origin,width:field,height:field,corners,alpha,omega,cos,diameter,distance}
}
// Integral of the quadratic angular law over a circular cone, normalised
// to the incident hemisphere as in angular(). No small-angle division by I(0).
export function coneFraction(p,r,g){
 const {cos:c,omega,port:{n}}=g,C=p.contrast/100
 const t=r.tiltDeg*Math.PI/180,a=Math.cos(t),b=Math.sin(t)
 const m=dot(n,[b*Math.cos(r.azimuth),b*Math.sin(r.azimuth),-a])
 const c2=(1+c+c*c)/3
 const meanSquare=m*m*c2+(1-m*m)*(1-c2)/2
 const f=1-C+C*(1+m*(1+c)+meanSquare)/4
 return omega*f/(2*Math.PI*(1-C+C*(4/3+a)/4))
}
// u,v are transverse coordinates at PF. Positive depth is toward the receiver.
// Each weight represents a share of the in-band power escaping the source.
export function integrate(samples,shift,g,fullW,keep=true){
 const {port,width}=g,R2=width*width/4,cells=[]
 let fraction=0,inner=0,near=0
 if(fullW>0)for(const {x,y,z,w} of samples){
  const delta=[x+shift[0],y+shift[1],z+shift[2]-focalPoint[2]]
  const u=dot(delta,port.u)-(port.offsetU||0),v=dot(delta,port.v)-(port.offsetV||0),rho2=u*u+v*v
  if(rho2>R2)continue
  const depth=dot(delta,port.n),core=rho2<=R2/4
  fraction+=w
  if(core)inner+=w
  if(depth>=0)near+=w
  if(keep)cells.push({u,v,depth,w,core})
 }
 return {fraction,inner,near,fullW,watts:fullW*fraction,cells}
}
export function receive(p,r,q,i,g,keep=true){
 const us=(q.time[i]-q.c.mp)*.001
 const fullW=(q.sourceKW[i]||0)*1000*coneFraction(p,r,g)
 const samples=fullW>0?plumeSamples(p,r,q.c.data.frames[i].t,'euv'):[]
 return integrate(samples,[r.ux*us,(r.uy-cal['drop.speed'])*us,r.uz*us],g,fullW,keep)
}
export function detectorCSV(q,g,rows){
 const {port,diameter,distance,width,omega}=g
 const k=q.epd.findIndex(a=>a.id===port.id)
 const header='layout,id,theta_deg,phi_from_X_deg,D_mm,L_mm,field_um,omega_sr,t_PP_ns,t_MP_ns,source_2pi_kW,I_kW_sr,cone_W,received_W,core_W,rim_W,near_W,far_W'
 return '\uFEFF'+[header,...q.time.map((t,i)=>{
  const {watts,inner,near,fullW}=rows[i]
  return [q.layout,port.id,port.theta,(port.phi+90)%360,diameter,distance,width,omega,t,t-q.c.mp,
   q.sourceKW[i],q.portKW[k][i],fullW,watts,inner*fullW,watts-inner*fullW,near*fullW,watts-near*fullW].join(',')
 })].join('\r\n')
}
