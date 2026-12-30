import * as T from 'three'
import {describe,widthAt} from '../src/focus.mjs'
import {morphology} from '../src/evolution.mjs'
import {beams} from '../src/pointing.mjs'
import {position} from '../src/pulses.mjs'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const range=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
const circle=(fn,n=80)=>range(n,k=>fn(Math.cos(k*Math.PI*2),Math.sin(k*Math.PI*2)))
// Axial window on each side of the target in the uncompressed lenses, µm.
// A window based only on droplet size would reduce the PP to a thin disk.
const localSpan=(R,w)=>Math.max(42,3.6*R,1.9*w)
// Choose a common scale for the three snapshots when entering a close-up.
// Taking the largest target prevents clipping when PP is viewed first.
// The face view also includes the incident beam's 1/e² contour.
function comparisonScale(p,r,face){
 const active=['pp','rp','mp'].map(id=>describe(p,r,id)).filter(b=>b.valid)
 const radius=Math.max(9,...active.map(b=>b.R))
 if(face){
  const span=Math.max(radius,...active.map(b=>Math.max(b.w+b.offset,b.w0*Math.SQRT2+Math.max(b.R*.65,b.zr*4))))
  return 2.04/span
 }
 return Math.min(1.5/radius,...active.map(b=>{
  // Include both 1/e² end rings for the default camera. Reserve space for
  // the ±zR shortcuts without changing magnification on every adjustment.
  const beam=Math.max(b.w,b.w0*Math.SQRT2),length=localSpan(b.R,beam)
  const spread=widthAt(b.w0,b.zr,Math.max(b.zr,Math.abs(b.s))+length*.001)
  const extent=spread+length*.001*Math.hypot(b.slopeX,b.slopeY)
  return Math.min(2.56/(extent+Math.abs(b.dy)),4.57/Math.hypot(length,extent+b.offset))
 }))
}
// +X = propagation, +Y = vertical, -Z = transverse horizontal.
// The overview scale is anisotropic. Micro and face use identical xyz units.
export function focusScene(scene){
 const root=new T.Group()
 root.visible=false
 scene.add(root)
 let labels=[],meta,prior,envelopes=[]
 let optical=false
 const put=(obj,order=0)=>{if(optical)obj.userData.beam=true;root.add(obj);obj.renderOrder=order;return obj}
 function line(pts,color,opacity=1,dash=false,order=4){
   const attr={color,transparent:true,opacity,depthWrite:false}
   const mat=dash?new T.LineDashedMaterial({...attr,dashSize:.07,gapSize:.055}):new T.LineBasicMaterial(attr)
   const obj=put(new T.Line(new T.BufferGeometry().setFromPoints(pts),mat),order)
   if(dash)obj.computeLineDistances()
 }
 function skin(pts,n,m,color,opacity,order){
   const geo=new T.BufferGeometry().setFromPoints(pts)
   const faces=[]
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const k=i*(m+1)+j,d=k+m+1
    faces.push(k,k+1,d,d,d+1,k+1)
   }
   geo.setIndex(faces)
   const mat=new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false})
   mat.forceSinglePass=true
   put(new T.Mesh(geo,mat),order)
 }
 function draw(p,r,id,view,mode,light,fixed,euv){
  const key=[id,view,mode,light,euv,fixed?.scale,fixed?.ax].join('/')
  if(prior?.r===r&&prior.key===key)return meta
  prior={r,key}
  root.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
  root.clear();labels=[];envelopes=[]
  const b=describe(p,r,id),full=view===0,face=view===2
  const color=beams[id].color,valid=b.valid&&b.energy>0
  const R=b.R,shape=morphology(p.tin,r.expansion,b.time)
  const tilt=(id==='pp'?0:r.tiltDeg)*Math.PI/180,az=r.azimuth
  const axis=V(Math.cos(tilt),-Math.sin(tilt)*Math.sin(az),Math.sin(tilt)*Math.cos(az))
  const turn=new T.Quaternion().setFromUnitVectors(V(1,0,0),axis)
  const half=full?Math.max(1.68,Math.abs(b.n)*1.47)*b.zr:localSpan(R,b.w)*.001
  const mid=full?0:b.s,first=mid-half,last=mid+half
  // Scene units per µm transversely (scale), per mm axially (ax).
  // A lock retains both scales, even when the new beam has a different zR.
  const scale=fixed?.scale??(full?Math.min(1.03/Math.max(b.w0,b.w0*half/b.zr/1.8,R*.82),2.1/(R+Math.hypot(b.x0,b.y0)),2/(b.w+half*Math.hypot(b.slopeX,b.slopeY))):comparisonScale(p,r,face))
  const ax=fixed?.ax??(full?5.86/half:1000*scale)
  const x=z=>(z-mid)*ax
  const cy=z=>full?b.slopeY*z:b.dy+b.slopeY*(z-b.s)
  const cx=z=>full?b.slopeX*z:b.dx+b.slopeX*(z-b.s)
  const ray=(z,u=0,v=0)=>V(x(z),scale*(cy(z)+v),-scale*(cx(z)+u))
  const ring=(z,k=1)=>circle((u,v)=>{const w=k*widthAt(b.w0,b.zr,z);return ray(z,u*w,v*w)})
  const center=full?V(x(b.s),-b.y0*scale,b.x0*scale):V(0,0,0)
  // Draw locally about the current waist (overview) or tin centre (close-up).
  // Place that snapshot in a single chamber frame. A fixed observer now sees
  // the fall and recoil, while a tracked observer follows the material centre.
  const point=position(p,r,b.time)
  const pivot=V(.001*point.z*ax,point.y*scale,-point.x*scale)
  root.position.copy(pivot).sub(center)
  const fromTarget=(u,v,d=0)=>V(d,v,-u).applyQuaternion(turn).multiplyScalar(scale).add(center)
  const mark=(point,text,side,type='')=>labels.push({point:point.clone().add(root.position).toArray(),text,side,type})
  const focusPlate=(z,rad,opacity,col)=>{
   skin([ray(z),...Array(80).fill(ray(z)),...ring(z,rad)],1,80,col,opacity,2)
  }
  if(mode!=='pure'&&mode!=='minimal'&&!face){
   const base=-2.55
   for(let i=-6;i<=6;i++)line([V(i,base,-3.2),V(i,base,3.2)],0xb2c8dc,.37,false,0)
   for(let i=-3;i<=3;i++)line([V(-6.3,base,i),V(6.3,base,i)],0xb2c8dc,.35,false,0)
  }
  optical=true
  if(light){
   if(full){
    line([V(x(first),0,0),V(x(last),0,0)],0x536e89,.62,true)
    for(const j of [-1,0,1]){
      const z=j*b.zr
      line(ring(z),j?0x6085ad:0x194776,j?.76:.95,!!j,6)
      if(j===0)focusPlate(z,1,.074,0x2580cb)
      mark(ray(z,0,widthAt(b.w0,b.zr,z)),j?(j<0?'−zᵣ':'+zᵣ'):'束腰  w₀','top',j?'range':'waist')
    }
   }
   if(valid){
    const envelope=(a,c,after)=>{
     if(c-a<1e-8)return
     // These are two segments of the *same* Gaussian. A dashed continuation
     // beyond the centre plane is the no-target solution. Its line style
     // and display opacity do not encode a transmitted energy fraction.
     const start=root.children.length
     const opacity=(after?.64:1)*(mode==='minimal'?.72:1)
     const steps=full?48:14,rit=range(steps,k=>a+k*(c-a))
     for(const [width,alpha] of [[1,.053],[.7,.065],[.48,.073],[.29,.08],[.14,.087]]){
       const points=rit.flatMap(z=>ring(z,width))
       skin(points,steps,80,color,alpha*opacity,1)
     }
     for(let j=0;j<8;j++){
       const angle=2*Math.PI*j/8
       line(rit.map(z=>{const w=widthAt(b.w0,b.zr,z);return ray(z,w*Math.sin(angle),w*Math.cos(angle))}),
         color,(j%2?.33:.93)*(after?.84:1),after,3)
     }
     line([ray(a),ray(c)],color,after?.86:1,after,5)
     line(ring(after?c:a),color,after?.77:.72,after,4)
     for(const obj of root.children.slice(start)){
      obj.userData.segment=after?'reference':'incident'
      envelopes.push({obj,opacity:obj.material.opacity})
     }
    }
    envelope(first,b.s,false);envelope(b.s,last,true)
   }
  }
  if(light&&valid){
   const z=b.s
   line(ring(z),color,.97,false,8)
   // Sample the incident Gaussian in the target-centre plane. Neither this
   // texture nor the unperturbed field downstream is fed into the solver.
   const power=full?.105:face?.49:.075
   for(let j=0;j<14;j++){
    const k=j/13+.02
    focusPlate(z,k,power*(.05+.36*k*Math.exp(-2*k*k)),color)
   }
  }
  const dia=R*scale
  if(euv&&id==='mp'&&r.plasma>0&&mode==='pure'){
   const from=center.clone().add(V(0,(r.sy-r.ty)*scale,(r.tx-r.sx)*scale))
   for(let i=0;i<12;i++){
    const a=i*2.4,k=.42+.5*i/12,z=Math.sqrt(1-k*k)
    line([from,from.clone().addScaledVector(V(-k,z*Math.cos(a),z*Math.sin(a)),4.3)],0x1466cd,.66,false,7)
   }
  }
  optical=false
  if(b.valid){
   const bead=id==='pp'||shape.flat<.8
   const bodyMat=new T.MeshStandardMaterial({color:0x99b3cc,metalness:.52,roughness:.29,side:T.DoubleSide})
   if(mode==='minimal'||mode==='ghost'||face){bodyMat.transparent=true;bodyMat.opacity=mode==='minimal'?.18:face?.48:.45;bodyMat.depthWrite=false}
   const tin=put(new T.Mesh(bead?new T.SphereGeometry(1,48,32):new T.CylinderGeometry(1,1,1,80),bodyMat),5)
   tin.userData.matter='tin'
   tin.position.copy(center)
   tin.quaternion.copy(turn)
   if(bead)tin.scale.set(Math.min(dia,scale*p.tin/2),dia,dia)
   else {
    tin.quaternion.multiply(new T.Quaternion().setFromUnitVectors(V(0,1,0),V(1,0,0)))
    tin.scale.set(dia,Math.max(.005,Math.min(dia,shape.thickness*scale)),dia)
    const rim=put(new T.Mesh(new T.TorusGeometry(dia,Math.max(.008,shape.rimDiameter*scale/2),14,96),bodyMat.clone()),6)
    rim.quaternion.copy(turn).multiply(new T.Quaternion().setFromUnitVectors(V(0,0,1),V(1,0,0)))
    rim.position.copy(center)
   }
   if(id==='mp'&&r.cloudMass>0){
     const cloudPos=V((r.cloudZ-r.advance)*scale,(r.cloudY-r.ty)*scale,-(r.cloudX-r.tx)*scale).add(center)
     for(let j=1;j<=3;j++){
      const cloud=put(new T.Mesh(new T.SphereGeometry(1,36,20),new T.MeshBasicMaterial({color:0x815bbd,
        transparent:true,opacity:Math.min(1,r.columnUM/.17)*(.15-.036*j),depthWrite:false})),3)
      cloud.userData.matter='mist'
      cloud.position.copy(cloudPos)
      cloud.scale.set(r.cloudDepth,r.cloudSigma,r.cloudSigma).multiplyScalar((.48+.53*j)*scale)
     }
   }
   if(face||!full){
    // Orthographic target contour and the actual central-plane separation.
    line(circle((u,v)=>fromTarget(R*u,R*v)),0x155b9a,.88,false,7)
    const markSpot=(a,k,c)=>{
     for(const v of [V(0,k,0),V(0,0,k)])line([a.clone().sub(v),a.clone().add(v)],c,1,false,12)
    }
    if(face){
     markSpot(center,.15,0x155b9a)
     if(light&&valid)line([center,ray(b.s)],0x254763,.87,true,10)
    }
   }
   if(light&&valid){
    const inside=!!r[id+'Inside']
    const depth=id==='pp'?r.ppSurface:r[id+'Depth']
    const impact=ray(b.s+(inside&&!face&&!full?depth*.001:0))
    const hit=put(new T.Mesh(new T.SphereGeometry(.058,18,12),new T.MeshBasicMaterial({color,depthTest:false,transparent:true})),15)
    hit.position.copy(impact)
    if(face){
     const o=V(0,scale*b.y0,-scale*b.x0)
     line([o,impact],0x143652,.95,false,11)
     line(circle((u,v)=>o.clone().add(V(0,v*.07,u*.07))),0x3c526d,1,false,11)
    }
    if(!full&&!face)mark(impact,inside?'光轴交点':b.frac>1e-6?'光轴偏出 · 部分截获':'光轴偏出','top','waist')
   }
   mark(fromTarget(0,-R),id==='pp'?'PP · 锡滴':id==='rp'?'RP · 展开靶':r.cloudMass?'MP · 稀化靶':'MP · 锡靶','bottom','target')
   if(!full&&face)mark(fromTarget(0,R),(id==='pp'?'滴径 ':'靶径 ')+(2*R).toFixed(1)+' µm','top','waist')
  }
  // Thin surface annotations should stay visible over the target.
  root.children.forEach(o=>{if(o.renderOrder>=8)o.material.depthTest=false})
  meta={labels,scale,ax,ratio:scale*1000/ax,origin:root.position.clone(),center:pivot,point,valid:b.valid,id,R,
   bounds:envelopes.length?[first,b.s,last]:null}
  return meta
 }
 function orient(direction){
  // In an exact axial projection a long volume would obscure the incident
  // target-plane profile. Keep the end rings visible and continuously reveal
  // the linework as soon as the user orbits away from either pole.
  const side=Math.min(1,Math.hypot(direction.y,direction.z)/.24)
  for(const {obj,opacity} of envelopes){
   const axial=obj.renderOrder===4?.23:obj.isLine?.08:.04
   obj.material.opacity=opacity*(axial+(1-axial)*side)
  }
 }
 return {root,draw,orient}
}
