import {cal} from '../src/calibration.mjs'
import * as T from 'three'
import {clock,coldState} from '../src/timeline.mjs'
import {describe} from '../src/focus.mjs'
import {sameBeam} from '../src/controls.mjs'
import {plumeField} from '../src/plume.mjs'
import {makeVolume} from './plume-volume.mjs'
import {observations} from './observed.mjs'
import {fusion} from './fusion.mjs'

// PF is at .64 in assembly space. The nozzle is on the incoming drop line,
// 70 µm upstream of PF along Z. All geometry below it uses one local scale.
export const chamberScale=.00085
const V=(...a)=>new T.Vector3(...a)
const world=q=>V(q.z,q.y,-q.x)
const ids=['pp','rp','mp'],colors=[0x007f77,0x7542aa,0xce4909]
const axis=V(1,0,0)
const normal=(tilt,r)=>{
 const t=(tilt||0)*Math.PI/180
 return V(Math.cos(t),-Math.sin(t)*Math.sin(r.azimuth),Math.sin(t)*Math.cos(r.azimuth))
}
export const chamberXYZ=v=>[-v.y,-v.z,v.x-70].map(n=>Math.abs(n)<1e-9?0:n)
const snapshots=new WeakMap()

// Evaluate the chief ray at the target centre plane of each individual pulse.
// Using shotAt(0).beam would return MP for a simultaneous PP/MP event.
export function chamberPulses(p,r){
 if(snapshots.has(r))return snapshots.get(r)
 const c=clock(p,r)
 const events=[0,c.rp,c.mp].map((t,i)=>{
  if(t==null)return null
  const id=ids[i],b=describe(p,r,id),q=coldState(p,r,t),target=world(q.point)
  const hit=target.clone().add(V(0,b.dy,-b.dx))
  const direction=V(1,b.slopeY*.001,-b.slopeX*.001)
  // Keep the old centre-plane offset independent of the surface contact.
  // The PP sphere and the later tilted midplanes use the solver's geometry.
  // If the drop never flattened, it still presents a sphere to the next ray.
  const radius=q.shape.radius,depth=q.round+q.cap
  let shift=id==='pp'?r.ppSurface:r[id+'Depth'],inside=!!r[id+'Inside']
  if(id!=='pp'&&q.tilt==null){
    const v=hit.clone().sub(target),d=direction.lengthSq(),m=v.dot(direction)
    const disc=m*m-d*(v.lengthSq()-radius*radius)
    inside=disc>=0
    shift=inside?(-m-Math.sqrt(disc))/d:0
  }
  const contact=hit.clone().addScaledVector(direction,shift)
  return {id,t,target,hit,direction,enabled:b.energy>0,offset:b.offset,dx:-b.dy,dy:b.dx,
    normal:normal(q.tilt,r),tilt:q.tilt,radius,depth,inside,contact,centerXYZ:chamberXYZ(target),contactXYZ:chamberXYZ(contact)}
 })
 snapshots.set(r,events)
 return events
}

export function chamberLife(scene,canvas,drops,localScale=0){
 const frame=new T.Group(),material=new T.Group(),mist=new T.Group(),plasma=new T.Group()
 const ball=new T.SphereGeometry(1,32,18)
 const tin=new T.Mesh(ball,new T.MeshStandardMaterial({color:0x3d6384,roughness:.42,metalness:.15,transparent:true}))
 const rim=new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({length:64},(_,i)=>V(0,Math.cos(i*Math.PI/32),Math.sin(i*Math.PI/32)))),
  new T.LineBasicMaterial({color:0x193e61,transparent:true}))
 tin.add(rim);tin.userData.matter='tin';mist.userData.matter='mist';plasma.userData.matter='plasma'
 frame.add(material);material.add(tin,mist,plasma);scene.add(frame)
 for(const k of [.85,1.6]){
  const gas=new T.Mesh(ball,new T.MeshBasicMaterial({color:0x7154a1,transparent:true,depthWrite:false}))
  gas.scale.setScalar(k);mist.add(gas)
 }
 const volume=makeVolume(plasma,world,true),observe=observations(frame)
 function line(color,dash=false){
  const style={color,transparent:true,depthWrite:false}
  const m=dash?new T.LineDashedMaterial({...style,dashSize:31,gapSize:22}):new T.LineBasicMaterial(style)
  const o=new T.Line(new T.BufferGeometry(),m)
  frame.add(o);o.frustumCulled=false
  return o
 }
 const rail=colors.map(color=>{const o=line(color);o.userData.beam=true;return o})
 const path=line(0x557591,true)
 const outlines=colors.map(color=>{
  const ring=new T.LineLoop(rim.geometry,new T.LineBasicMaterial({color,transparent:true,opacity:.72,depthWrite:false}))
  frame.add(ring);return ring
 })
 const k=localScale||chamberScale
 let prior,events=[]
 function draw(view,p,r,q,mode,paths,inside){
  const detail=view===9
  frame.visible=!!q&&[9,-1,3,6].includes(view)
  if(!frame.visible)return null
  frame.position.set(localScale?0:.64-70*k,0,0);frame.scale.setScalar(k)
  if(r!==prior){
   events=chamberPulses(p,r);prior=r
   const lead=events[0].target.clone();lead.y=1.33/k
   path.geometry.setFromPoints([lead,events[0].target,events[2].target])
   path.computeLineDistances();path.material.opacity=.53
   for(const [i,a] of events.entries())if(a){
    const start=a.contact.clone().addScaledVector(a.direction,(-1.50-frame.position.x)/k-a.contact.x)
    rail[i].geometry.setFromPoints([start,a.contact])
    const ring=outlines[i]
    ring.position.copy(a.target);ring.scale.setScalar(a.radius)
    ring.quaternion.setFromUnitVectors(axis,a.tilt==null?V(0,0,1):a.normal)
   }
  }
  // No beam radii, waist surfaces or post-target envelopes in this view.
  // Coincident peaks use one line. A change of phase changes its colour only.
  const shared=sameBeam(p)&&events[1]?.enabled&&events[2].enabled
  const hot=q.heated&&q.dt>0,center=world(q.point)
  const observed=observe(q,V(0,0,0),false)
  const source=observed.a&&fusion.mode==='source'
  material.visible=!observed.solo&&!observed.registered
  path.visible=detail&&!localScale&&paths.trail&&!source
  outlines.forEach((o,i)=>o.visible=!!(detail&&!localScale&&paths.ghosts&&!source&&events[i]?.enabled))
  rail.forEach((o,i)=>{
   const a=events[i],active=q.id===a?.id
   o.visible=!!(!localScale&&detail&&inside&&!source&&a?.enabled&&(!shared||i===0||i===(q.id==='rp'?1:2)))
   o.renderOrder=active?7:2
   o.material.opacity=active?1:.54
  })
  const fade=hot?Math.max(0,1-q.dt/6):1
  tin.visible=fade>0
  if(tin.visible){
   tin.position.copy(center)
   tin.quaternion.setFromUnitVectors(axis,normal(q.tilt,r))
   tin.scale.set(Math.max(.001,q.round+q.cap),q.shape.radius,q.shape.radius)
   tin.material.opacity=fade;rim.visible=q.shape.flat>.05;rim.material.opacity=fade*q.shape.flat
  }
  const g=q.gas
  mist.visible=fade>0&&g.cloudMass>0
  if(mist.visible){
   mist.position.set(g.cloudZ,g.cloudY,-g.cloudX)
   mist.scale.set(g.cloudDepth,g.cloudSigma,g.cloudSigma)
   mist.children.forEach(o=>o.material.opacity=Math.min(.21,Math.sqrt(g.cloudMass)*.52)*fade)
  }
  const field=hot&&!observed.solo?plumeField(p,r,q.frame.t):null
  plasma.visible=!!field
  if(field)volume(field)
  if(localScale)return observed.a
  const pitch=paths.physical?r.pitch*k:Math.min(r.pitch*k,.27*50/p.freq)
  const diameter=p.tin*k
  const y0=(events[0].target.y-q.ns*cal['drop.speed']/1000)*k
  drops.forEach((o,i)=>{
    const y=y0+(i+1)*pitch
    o.position.set(frame.position.x,y,-p.err*k)
    o.scale.setScalar(diameter/2)
    o.visible=y<1.33&&y>0
  })
  if(source){
   const [x,y,z]=observed.a.center
   center.set(z+70,-x,-y)
  }
  const pos=center.multiplyScalar(k).add(frame.position)
  Object.assign(canvas.dataset,{dropScale:paths.physical?'physical':'compressed',diameterUm:p.tin,
   pitchUm:r.pitch,dropDiameter:diameter,dropPitch:pitch,shotTime:q.ns,pulse:q.id,stage:q.stage,center:pos.toArray(),
   trail:path.visible,ghosts:outlines.filter(o=>o.visible).length,chamberAxes:rail.filter(o=>o.visible).length,commonAxis:!!shared,sourceAnchor:!!source})
  return pos
 }
 return {draw,get marks(){return events.map(a=>a&&({...a,at:a.hit.clone().multiplyScalar(k).add(frame.position).toArray()}))}}
}
