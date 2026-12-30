import {regLayer} from './reg-bridge.mjs'
import * as T from 'three'
import {fusion} from './fusion.mjs'
const V=(...a)=>new T.Vector3(...a),rad=Math.PI/180
function shell(root,color){
 const group=new T.Group(),body=new T.Group(),spot=new T.Group()
 root.add(group);group.add(body,spot)
 const solid=new T.Mesh(new T.SphereGeometry(1,32,20),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}))
 body.add(solid)
 const circle=new T.BufferGeometry().setFromPoints(Array.from({length:81},(_,i)=>V(0,Math.cos(i*Math.PI/40),Math.sin(i*Math.PI/40))))
 const stroke=new T.LineBasicMaterial({color,transparent:true,opacity:.95,depthTest:false})
 const ring=g=>{const o=new T.Line(circle,stroke);o.renderOrder=28;g.add(o);return o}
 ring(body);ring(body).rotation.y=Math.PI/2;ring(body).rotation.z=Math.PI/2
 ring(spot)
 const cross=new T.Line(new T.BufferGeometry().setFromPoints([V(-22,0,0),V(22,0,0)]),stroke)
 spot.add(cross)
 return (a,center,opacity,light)=>{
  group.visible=!!a
  if(!a)return
  const [x,y,z]=a.center,t=rad*a.tilt,h=rad*a.azimuth
  body.position.set(z+70,-x,-y).sub(center)
  body.scale.set(a.depth/2,a.radius,a.radius)
  body.quaternion.setFromUnitVectors(V(1,0,0),V(Math.cos(t),-Math.sin(t)*Math.cos(h),-Math.sin(t)*Math.sin(h)))
  solid.material.opacity=opacity
  spot.visible=light;spot.position.set(z+70,-a.beam[0],-a.beam[1]).sub(center)
  spot.scale.set(1,a.beam[2],a.beam[2])
 }
}
export function observations(root){
 const field=new T.Group();root.add(field)
 const source=shell(root,0xd56816),ref=shell(root,0x0863c3)
 const delta=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:0xa04e0a,depthTest:false,transparent:true}))
 delta.renderOrder=29;root.add(delta)
 return (s,center,light)=>{
  field.visible=!!regLayer.at(s.ns)
  field.userData.registered=field.visible?center.clone():null
  const p=fusion.data,active=fusion.at(s.ns)&&p.f.scene
  const a=active||null,b=a&&fusion.mode!=='source'?p.reference.scene:null
  const solo=!!a&&(fusion.mode!=='blend'||!!p.reference.provider)
  source(fusion.mode==='diff'&&!b?null:a,center,fusion.mode==='source'?.44:fusion.weight*.44,light)
  ref(b,center,(1-fusion.weight)*.35,light)
  delta.visible=!!b&&fusion.mode==='diff'
  if(delta.visible){
   delta.geometry.setFromPoints([a,b].map(({center:[x,y,z]})=>V(z+70,-x,-y).sub(center)))
   delta.geometry.computeBoundingSphere()
  }
  return {a,solo,registered:field.visible&&regLayer.mode!=='native'}
 }
}
