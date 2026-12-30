import {regLayer} from './reg-bridge.mjs'
import {fusion} from './fusion.mjs'
import {observations} from './observed.mjs'
import * as T from 'three'
import {beams} from '../src/pointing.mjs'
import {widthAt} from '../src/focus.mjs'
import {shotAt,clock} from '../src/timeline.mjs'
import {plumeField} from '../src/plume.mjs'
import {makeVolume,volumeData} from './plume-volume.mjs'
import {position} from '../src/pulses.mjs'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const world=q=>V(q.z,q.y,-q.x)
const pi=Math.PI,N=64,K=12
// Local dimensions are all micrometres. A single root transform freezes
// magnification even as the target falls, flattens, and changes pulse.
export function timeScene(scene){
 const root=new T.Group(),tin=new T.Group(),mist=new T.Group(),plasma=new T.Group(),laser=new T.Group(),uv=new T.Group()
 tin.userData.matter='tin';mist.userData.matter='mist';plasma.userData.matter='plasma'
 laser.userData.rayGroup=true;uv.userData.rayGroup=true
 root.add(tin,mist,plasma,laser,uv);scene.add(root);root.visible=false
 const mat=new T.MeshStandardMaterial({color:0x79a0c1,roughness:.31,metalness:.36,side:T.DoubleSide})
 const surface=new T.BufferGeometry(),rows=2*K+2
 const attr=new T.BufferAttribute(new Float32Array(rows*N*3),3)
 surface.setAttribute('position',attr)
 const indices=[]
 for(let i=0;i<rows-1;i++)for(let j=0;j<N;j++){
  const a=i*N+j,b=i*N+(j+1)%N
  indices.push(a,b,a+N,b,b+N,a+N)
 }
 surface.setIndex(indices)
 const core=new T.Mesh(surface,mat)
 tin.add(core)
 const rim=new T.Mesh(new T.TorusGeometry(1,.05,10,N),mat.clone())
 rim.rotation.y=pi/2;tin.add(rim)
 function wire(group,n,color,order,dash=false){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3))
  const args={color,transparent:true,depthWrite:false}
  const o=new T.Line(g,dash?new T.LineDashedMaterial({...args,dashSize:5,gapSize:4}):new T.LineBasicMaterial(args))
  o.renderOrder=order;o.frustumCulled=false;group.add(o)
  return o
 }
 const observed=observations(root)
 const path=wire(root,3,0x5e8aaa,1,true),edge=wire(tin,N+1,0x244f78,6)
 const ball=new T.SphereGeometry(1,40,22)
 const gas=[.7,1.22,1.8,2.25].map(k=>{
   const o=new T.Mesh(ball,new T.MeshBasicMaterial({color:0x7548af,transparent:true,depthWrite:false}))
   o.renderOrder=3;mist.add(o);return {o,k}
 })
 const beamsides=[-1,1].map(sign=>{
   const lines=Array.from({length:9},()=>wire(laser,13,0,2,sign>0))
   const skin=new T.Mesh(new T.CylinderGeometry(1,1,1,56,1,true),new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}))
   laser.add(skin)
   return {lines,skin,sign}
 })
 const ring=wire(laser,N+1,0,6)
 const light=Array.from({length:14},()=>wire(uv,2,0x1167c9,5))
 const setVolume=makeVolume(plasma,q=>world(q).sub(V(advance,ty,-tx)),true)
 let advance=0,ty=0,tx=0,prior=null,meta
 function draw(p,r,state,mode,visible,fixed){
   const s=state??shotAt(p,r,0)
   const key=mode+'/'+visible+'/'+regLayer.rev
   if(prior?.s===s&&prior.r===r&&prior.key===key&&prior.fixed===fixed)return meta
   prior={s,r,key,fixed}
   const {shape,point,beam:b,gas:g,id,heated,dt}=s,R=shape.radius
   const pure=mode==='pure',hot=heated&&dt>0
   const scale=fixed?.scale??Math.min(.018,1.48/Math.max(24,r.radius),2.7/Math.max(r.waist,90))
   const pivot=world(point).multiplyScalar(scale)
   root.position.copy(pivot);root.scale.setScalar(scale)
   const center=world(point),labels=[]
   const mark=(o,text,side,type='target')=>labels.push({point:o.clone().multiplyScalar(scale).add(pivot).toArray(),text,side,type})
   path.visible=!pure&&mode!=='minimal'
   const pp=position(p,r,0);pp.y+=14
   path.geometry.setFromPoints([pp,position(p,r,0),position(p,r,clock(p,r).end*.001)].map(a=>world(a).sub(center)))
   path.computeLineDistances();path.material.opacity=.46
   tin.visible=!hot||dt<6
   const tilt=r.tiltDeg*pi/180
   tin.quaternion.setFromUnitVectors(V(1,0,0),V(Math.cos(tilt),-Math.sin(tilt)*Math.sin(r.azimuth),Math.sin(tilt)*Math.cos(r.azimuth)))
   if(tin.visible){
     for(let i=0;i<rows;i++){
      const a=i<=K?i/K*pi/2:(i-1)/K*pi/2
      const x=Math.cos(a)*s.round+(i<=K?s.cap:-s.cap),y=R*Math.sin(a)
      for(let j=0;j<N;j++)attr.setXYZ(i*N+j,x,y*Math.cos(2*pi*j/N),y*Math.sin(2*pi*j/N))
     }
     attr.needsUpdate=true;surface.computeVertexNormals();surface.computeBoundingSphere()
     const fade=hot?1-dt/6:1
     for(const a of [mat,rim.material]){
      a.opacity=fade*(mode==='minimal'?.3:mode==='ghost'?.52:1)
      a.transparent=a.opacity<1;a.depthWrite=!a.transparent
     }
     const tube=shape.rimDiameter/2
     rim.visible=tube>1e-4
     if(rim.visible){
      const g=rim.geometry.attributes.position
      for(let i=0;i<=10;i++)for(let j=0;j<=N;j++){
        const a=2*pi*j/N,y=R+tube*Math.cos(2*pi*i/10)
        g.setXYZ(i*(N+1)+j,y*Math.cos(a),y*Math.sin(a),tube*Math.sin(2*pi*i/10))
      }
      g.needsUpdate=true;rim.geometry.computeBoundingSphere()
     }
     const e=edge.geometry.attributes.position
     for(let i=0;i<=N;i++)e.setXYZ(i,0,R*Math.cos(2*pi*i/N),R*Math.sin(2*pi*i/N))
     e.needsUpdate=true;edge.material.opacity=shape.flat*fade*.83
   }
   mist.visible=g.cloudMass>0&&(!hot||dt<6)
   if(mist.visible){
    mist.position.set(g.cloudZ-(hot?r.advance:point.z),g.cloudY-(hot?r.ty:point.y),(hot?r.tx:point.x)-g.cloudX)
    for(const {o,k} of gas){
     o.scale.set(g.cloudDepth,g.cloudSigma,g.cloudSigma).multiplyScalar(k)
     o.material.opacity=Math.min(.24,Math.sqrt(g.cloudMass)*.68)*(1-.31*k)*(hot?1-dt/6:1)
    }
   }
   // Beam width and chief-ray coordinates are evaluated at each axial slice.
   const col=beams[id].color,len=Math.max(218,1.7*b.w),lum=(pure?.68:.36)+(pure?.32:.64)*s.emphasis
   laser.visible=visible&&b.energy>0
   const at=(z,k=0,a=0)=>{
     const w=k*widthAt(b.w0,b.zr,b.s+(point.z-b.zT*1000+z)*.001)
     return V(z,b.dy+.001*z*b.slopeY+w*Math.cos(a),-b.dx-.001*z*b.slopeX+w*Math.sin(a))
   }
   if(laser.visible){
    ring.material.color.set(col);ring.material.opacity=.86*lum
    ring.geometry.setFromPoints(Array.from({length:N+1},(_,i)=>at(0,1,2*pi*i/N)))
    for(const {lines,skin,sign} of beamsides){
      lines.forEach((o,i)=>{
        o.material.color.set(col);o.material.opacity=lum*(i===8?.98:i%2?.44:.85)*(sign>0?.73:1)
        o.geometry.setFromPoints(Array.from({length:13},(_,j)=>at(sign*j*len/12,i===8?0:1,i*pi/4)))
        if(sign>0)o.computeLineDistances()
      })
      const m=skin.geometry.attributes.position
      for(let i=0;i<2;i++)for(let j=0;j<=56;j++){
        const a=at(sign*len*i,1,sign*j*pi/28)
        m.setXYZ(i*57+j,a.x,a.y,a.z)
      }
      m.needsUpdate=true;skin.geometry.computeBoundingSphere()
      skin.material.color.set(col);skin.material.opacity=lum*(sign>0?.042:.094)
    }
   }
   const field=hot?plumeField(p,r,s.frame.t):null
   plasma.visible=!!field
   advance=r.advance;ty=r.ty;tx=r.tx
   if(plasma.visible)setVolume(field)
   uv.visible=!!field&&s.frame.euvMW>1e-7
   if(uv.visible){
    const a=world(volumeData(field).emission).sub(V(advance,ty,-tx))
    light.forEach((ray,i)=>{
     const phi=i*2.4,cos=.36+.6*(i+.5)/light.length,sin=Math.sqrt(1-cos*cos)
     ray.geometry.setFromPoints([a,a.clone().addScaledVector(V(-cos,sin*Math.sin(phi),sin*Math.cos(phi)),270)])
     ray.material.opacity=(pure?.82:.32)*Math.sqrt(s.frame.euvMW/clock(p,r).data.summary.peakBandMW)
    })
   }
   if(!pure){
    if(!hot)mark(V(0,-R,0),s.ns<=0?'锡滴':shape.flat<.99?'变形靶':g.cloudMass?'稀化靶':'锡片','bottom')
    else if(field)mark(world(field.point(0,0,.5*s.frame.length)).sub(V(advance,ty,-tx)),'等离子体 · 相对分布','bottom')
    if(mist.visible&&!hot)mark(mist.position,'稀化云','top','waist')
   }
   const measured=observed(s,center,visible)
   if(measured.registered)for(const g of [tin,mist,plasma])g.visible=false
   if(measured.solo){
    for(const g of [path,tin,mist,plasma,uv,laser])g.visible=false
    labels.length=0
   }
   if(measured.a&&!pure){
    const a=measured.a,[x,y,z]=a.center
    mark(V(z+70,-x-a.radius,-y).sub(center),'源端 · '+(a.kind==='tin'?'锡靶':'等离子体')+'包络','bottom')
   }
   const [x,y,z]=measured.a?.center||s.xyz
   const trackingCenter=measured.a&&fusion.mode==='source'?V(z+70,-x,-y).multiplyScalar(scale):pivot
   meta={observed:measured.a,labels,scale,ax:1000*scale,ratio:1,origin:pivot,center:trackingCenter,point,valid:true,id,R,
     bounds:laser.visible?[-len,0,len]:null}
   return meta
 }
 return {root,draw,laser,uv}
}
