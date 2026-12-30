import {defaults,simulate} from './model.mjs'
import {atPosition,describe} from './focus.mjs'
export function focusExample(){
 const p={...defaults,ppX:24,x:30,rp:1,ppHX:1,rpHX:1,mpHX:2}
 const r=simulate(p)
 return atPosition(p,r,'mp',-r.zr)
}
export function scanFocus(p,r,id,locations=[-1,0,1]){
 if(id==='rp'&&!r.rpValid)return []
 return locations.map(n=>{
  const q=atPosition(p,r,id,n*r[id+'ZR'])
  const m=simulate(q)
  return {...describe(q,m,id),tilt:m.tiltDeg,advance:m.advance,cloud:m.cloudMass,mpX:m.mpDx,mpY:m.mpDy,
   coupling:m.coupling,ce:m.ce,ifW:m.ifW,dose:m.dose}
 })
}
export const series=(p,r,id)=>scanFocus(p,r,id,Array.from({length:81},(_,j)=>(j-40)/20))
export function focusCSV(p,r,id){
 const fields=['id','s','n','zT','zF','lambda','m2','w0','zr','w','invR','slopeX','slopeY','hx','hy','dx','dy','energy','peak','center','frac','tilt','advance','cloud','mpX','mpY','coupling','ce','ifW','dose']
 const captions='pulse,s_mm,s_over_zR,target_z_mm,waist_z_mm,lambda_um,M2,w0_um,zR_mm,w_um,curvature_mm-1,slope_x_mrad,slope_y_mrad,walk_x_um,walk_y_um,delta_x_um,delta_y_um,energy_mJ,Fpeak_J_cm-2,Fcenter_J_cm-2,geometric_fraction,tilt_deg,advance_um,cloud_mass_fraction,mp_dx_um,mp_dy_um,coupling,CE_2pi,IF_W,dose_mJ_cm-2'
 return '\uFEFF'+[captions,...series(p,r,id).map(a=>fields.map(k=>{
  if(!('link' in p))return a[k]
  const b={zT:a.zT-.07,zF:a.zF-.07,slopeX:-a.slopeY,slopeY:a.slopeX,hx:-a.hy,hy:a.hx,dx:-a.dy,dy:a.dx,mpX:-a.mpY,mpY:a.mpX}
  return b[k]??a[k]
 }).join(','))].join('\r\n')
}

// Independent reconstruction of S6 Fig. 3a. Absolute angles estimated
// visually from circular blue and diamond green symbols, not fit targets.
import {impulse} from './interaction.mjs'
export function paperTilt(){
 return [[.55,10,2.9],[1.09,20.4,1.7],[1.64,24.4,9.4]].map(([d,narrow,broad])=>{
  const prediction=fwhm=>{
   const w=fwhm/Math.sqrt(2*Math.log(2))
   const f=impulse(43,d*21.5,0,w,29.5)
   return Math.atan2(Math.abs(f.radial),f.axial)*180/Math.PI
  }
  return {d,narrow,broad,angle60:prediction(60),angle115:prediction(115)}
 })
}
