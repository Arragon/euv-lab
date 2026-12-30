import {cal} from '../src/calibration.mjs'
import * as T from 'three'
import {plumeField} from '../src/plume.mjs'
import {makeVolume,volumeData} from './plume-volume.mjs'
import {trace,timeFrame,angular} from '../src/plasma.mjs'
// Plasma detail uses a linear ns window. phase 5..6 is isolated from the
// µs flight clock and never feeds the source solver.
export function windowNS(p){
 const lead=p.width*(1-p.tail/100)
 return [-4*lead,4*(p.width-lead)+9*p.relax]
}
export function instant(p,r,phase){
 const data=trace(p,r)
 return timeFrame(data,data.begin+(data.end-data.begin)*(phase-5))
}
export const K=.0125
export function axis(r){
 const t=r.tiltDeg*Math.PI/180
 return new T.Vector3(-Math.cos(t),Math.sin(t)*Math.sin(r.azimuth),-Math.sin(t)*Math.cos(r.azimuth))
}
function origin(r){
 const dz=((r.sx-r.tx)*Math.cos(r.azimuth)+(r.sy-r.ty)*Math.sin(r.azimuth))*Math.tan(r.tiltDeg*Math.PI/180)
 return new T.Vector3(r.advance+dz-70,r.sy,-r.sx).multiplyScalar(K)
}
const world=({x,y,z})=>new T.Vector3(z-70,y,-x).multiplyScalar(K)
function rayAt(j){
 const mu=.3+.65*((j%3)/2),b=Math.sqrt(1-mu*mu),phi=j*2.399963
 return {direction:new T.Vector3(-mu,b*Math.sin(phi),-b*Math.cos(phi)),mu,phi}
}
export function peakPoint(p,r,ray=false){
 const field=plumeField(p,r)
 if(!field)return origin(r).toArray()
 const source=world(volumeData(field).emission)
 if(ray)source.addScaledVector(rayAt(1).direction,2.8)
 return source.toArray()
}
export function emissionNodes(p,r,phase){
 const f=instant(p,r,phase),field=plumeField(p,r,f.t)
 const data=field&&volumeData(field)
 const at=key=>data?world(data[key]).toArray():origin(r).toArray()
 return [
  {name:!field?'主光吸收':f.ratio>=1?'临界层 · 吸收':'欠临界区 · 吸收',point:at('absorption'),key:'gradient',
   value:!field?'无吸收':f.absMW.toFixed(2)+' MW',
   info:!field?'未形成有效吸收。检查激光、锡靶和瞄准。':'橙色为入射主光，青蓝色为迎光膨胀区。'+(f.ratio>=1?'青色曲线沿临界面剖线，10.6 µm 临界密度约 9.92×10²⁴ m⁻³。':'此时密度低于临界值。')+'激光光学厚度 '+f.tauL.toFixed(2)+'。',ids:[43,44,58]},
  {name:'带内发射 · 2π',point:at('emission'),key:'opacity',value:f.euvMW.toFixed(3)+' MW',
   info:'暖色为 13.5 nm 带内发射，浅色细线标示投影峰值的 50%。蓝紫为宽带辐射，蓝线为角分布。颜色为相对强度伪彩。带内光学厚度 '+f.tau.toFixed(2)+'，均匀层逸出率 '+(100*f.escape).toFixed(1)+'%。',ids:[42,43,45,46]}
 ]
}

export function plasmaScene(parent){
 const root=new T.Group();parent.add(root)
 const setVolume=makeVolume(root,world)
 root.children.forEach(o=>o.userData.matter='plasma')
 const cylinder=(color,r=1)=>{
   const m=new T.Mesh(new T.CylinderGeometry(r,1,1,32,1,true),
     new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}))
   root.add(m);return m
 }
 const vector=(a,b,m,r,opacity)=>{
   const v=b.clone().sub(a)
   m.position.copy(a).lerp(b,.5);m.scale.set(r,v.length(),r)
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
   m.material.opacity=opacity
 }
 const beam=cylinder(0xe07222),spine=cylinder(0xd6510b)
 beam.userData.beam=spine.userData.beam=true
 const rays=Array.from({length:10},()=>cylinder(0x2876cc,.26))
 for(const ray of rays){ray.userData.beam=true;ray.userData.euv=true}
 const rim=new T.Line(new T.BufferGeometry().setFromPoints(
   Array.from({length:129},(_,i)=>new T.Vector3(Math.cos(i*Math.PI/64),Math.sin(i*Math.PI/64),0))),
   new T.LineDashedMaterial({color:0x5d7795,dashSize:.07,gapSize:.05,transparent:true,opacity:.6,depthWrite:false}))
 rim.computeLineDistances();root.add(rim)
 // Two true sections through the curved cutoff, stopping wherever the
 // available mass can no longer support a critical density.
 const cuts=Array.from({length:2},()=>{
   const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({
     color:0x087b89,transparent:true,depthWrite:false
   }))
   line.renderOrder=5;root.add(line);return line
 })
 let previous=null
 return (p,r,phase,light)=>{
   const flash=phase===4
   root.visible=phase>=5||(flash&&r.plasma>0)
   if(!root.visible)return
   const data=trace(p,r)
   const f=flash?data.frames[data.peakIndex]:instant(p,r,phase)
   const field=plumeField(p,r,f.t)
   const n=axis(r)
   const target=world({x:r.tx,y:r.ty,z:r.advance})
   rim.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n)
   rim.position.copy(target);rim.scale.setScalar(r.radius*K)
   const laser=light&&!flash&&data.maxLaser?Math.sqrt(f.laserMW/data.maxLaser):0
   const blue=light?Math.min(1,Math.sqrt(f.euvMW/.45)):0
   const pointOnRay=z=>world({z,x:r.bx+.001*(z-r.advance)*r.mpSlopeX,y:r.by+.001*(z-r.advance)*r.mpSlopeY})
   const start=pointOnRay(-7/K+70)
   const end=pointOnRay(field?volumeData(field).absorption.z:r.advance+r.mpDepth)
   vector(start,end,beam,r.waist*K,.095*laser)
   vector(start,end,spine,.012,.85*laser)
   if(!field){
     for(const a of root.children)a.visible=[rim,beam,spine].includes(a)
     return
   }
   for(const a of root.children)a.visible=true
   setVolume(field)
   cuts.forEach((line,i)=>{
     if(field!==previous){
       const {columns,side,point}=field,mid=(side-1)/2
       const section=columns.filter((c,k)=>c.cut&&c.w>.07&&(i?k%side===mid:Math.floor(k/side)===mid))
       const points=section.map(c=>world(point(c.u,c.v,c.height*f.length)))
       line.geometry.dispose()
       line.geometry=new T.BufferGeometry().setFromPoints(points)
     }
     line.visible=line.geometry.attributes.position.count>1
     line.material.opacity=Math.min(.64,.56*Math.sqrt(f.absMW/7))
   })
   previous=field
   const A=angular(r.tiltDeg,r.azimuth,p.contrast/100,cal['collector.omega'])
   const source=world(volumeData(field).emission)
   rays.forEach((m,j)=>{
     const {mu,phi,direction}=rayAt(j)
     const v=A.relative(mu,phi)
     vector(source,source.clone().addScaledVector(direction,3.25+.48*v),m,.009,Math.min(.58,blue*.34*v))
   })
 }
}
