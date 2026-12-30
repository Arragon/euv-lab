import test from 'node:test'
import assert from 'node:assert/strict'
import {OrthographicCamera,Vector3,Scene} from 'three'
import {viewpoint,axes,physical,radians} from '../study/camera.mjs'
import {focusScene} from '../study/focus-scene.mjs'
import {simulate} from '../src/model.mjs'
import {focusExample} from '../src/focus-scan.mjs'
import {describe,widthAt} from '../src/focus.mjs'

function newRig(){
 const camera=new OrthographicCamera(-10,10,5,-5,.1,170)
 const controls=viewpoint(camera)
 controls.setPose(new Vector3(-3,1.25,4),new Vector3(.39,.16,1))
 return {camera,controls}
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
const same=(a,b)=>near(a.distanceTo(b),0)

test('physical axes and camera on both sides, including vertical poles',()=>{
 const {controls:c,camera}=newRig()
 same(axes.x.clone().cross(axes.y),axes.z)
 same(axes.x,new Vector3(0,-1,0))
 same(axes.y,new Vector3(0,0,-1))
 same(axes.z,new Vector3(1,0,0))
 const pivot=c.target.clone()
 camera.zoom=3.2
 for(const k in axes)for(const sign of [1,-1]){
  c.align(k,sign)
  const {direction,up,right}=c.basis()
  assert.equal(c.facing(),(sign===1?'+':'-')+k)
  same(direction,axes[k].clone().multiplyScalar(k==='y'?-sign:sign))
  if(k==='y'){same(right,axes.z.clone().multiplyScalar(sign));same(up,axes.x.clone().negate())}
  near(direction.dot(up),0);same(right.clone().cross(up),direction)
  near(camera.zoom,3.2);same(c.target,pivot)
  near(camera.position.distanceTo(pivot),34)
  if(k==='x')same(right,axes.z)
  else same(up,axes.x.clone().negate())
  if(k==='z'&&sign===1)assert.deepEqual(physical(right),[0,1,0])
  assert.equal(c.snapSide(k),-sign)
 }
})

test('arbitrary locked orbit preserves radius, centre and axial projection through a full turn',()=>{
 const {controls:c,camera}=newRig()
 for(const k in axes){
  c.lock=k
  const initial=c.basis(),origin=c.target.clone(),start=camera.position.clone()
  for(let j=0;j<720;j++){
   c.turn(radians(.5))
   const {direction,up}=c.basis()
   near(direction.dot(axes[k]),initial.direction.dot(axes[k]))
   near(up.dot(axes[k]),initial.up.dot(axes[k]))
   near(up.dot(direction),0);near(camera.position.distanceTo(origin),34)
  }
  same(c.target,origin);same(camera.position,start);same(c.basis().up,initial.up)
 }
})

test('pole crossing, roll, levelling before reversal, and pan preserve a valid camera basis',()=>{
 const {controls:c}=newRig()
 c.align('z');c.lock='y';c.turn(radians(-90))
 same(c.basis().direction,axes.x.clone().negate());same(c.basis().up,axes.z.clone().negate())
 c.turn(radians(-90));same(c.basis().direction,axes.z.clone().negate())
 c.align('z');c.lock='z';c.turn(radians(90))
 same(c.basis().up,axes.y.clone().negate())
 assert.equal(c.snapSide('z'),1)
 const pivot=c.target.clone()
 c.pan(100,50,1000,500)
 same(c.target,pivot.addScaledVector(axes.x,2).addScaledVector(axes.y,-1))
 same(c.basis().up,axes.y.clone().negate())
 c.align('z',c.snapSide('z'));same(c.basis().up,axes.x.clone().negate())
 assert.equal(c.snapSide('z'),-1)
})

test('near surface follows the pointer after any axis snap, flip or camera roll',()=>{
 const {controls:c,camera}=newRig()
 for(const k in axes)for(const sign of [1,-1])for(const roll of [0,45,180]){
  for(const [dx,dy] of [[14,0],[0,14],[-9,12]]){
   c.lock='free';c.align(k,sign);c.turn(radians(roll))
   const p=c.target.clone().add(c.basis().direction)
   c.drag(dx,dy,520)
   const image=p.project(camera)
   near(image.x*10*dy,-image.y*5*dx)
   assert.ok(image.x*dx-image.y*dy>0)
  }
 }
})

test('constrained orbit respects projected axis direction, and on-axis roll follows pointer arcs',()=>{
 const {controls:c,camera}=newRig()
 for(const sign of [1,-1])for(const roll of [0,45,180]){
  for(const k of ['x','y']){
   c.lock='free';c.align('z',sign);c.turn(radians(roll))
   c.lock=k
   const {up,right,direction}=c.basis()
   const p=c.target.clone().add(direction)
   const dx=-axes[k].dot(up),dy=-axes[k].dot(right)
   c.drag(20*dx,20*dy,520)
   const image=p.project(camera)
   assert.ok(image.x*dx-image.y*dy>0)
   near(axes[k].dot(c.basis().direction),0)
  }
  c.lock='z';c.align('z',sign)
  const p=c.target.clone().add(c.basis().right)
  c.drag(0,20,520,radians(15))
  near(p.project(camera).y,-Math.sin(radians(15))/5)
 }
})

test('PP, RP and MP volumes in each lens join at the tin plane and follow the free-space solution on both sides',()=>{
 const scene=focusScene(new Scene())
 for(const link of [0,1,2]){
  const p={...focusExample(),link,sync:1,delay:1.9,mpHY:1}
  const r=simulate(p),snapshot={...r}
  for(const id of ['pp','rp','mp'])for(const lens of [0,1,2]){
   const b=describe(p,r,id),d=scene.draw(p,r,id,lens,'solid',true)
   const [first,at,last]=d.bounds
   assert.ok(first<at&&at<last)
   near(at,b.s)
   if(lens!==0)near(d.ax,1000*d.scale)
   scene.orient(axes.y)
   const edge=segment=>scene.root.children.find(o=>
     o.isLine&&o.userData.segment===segment&&o.renderOrder===3)
   const before=edge('incident'),after=edge('reference')
   assert.ok(before.material.opacity>.5&&after.material.opacity>.5)
   assert.ok(!before.material.isLineDashedMaterial&&after.material.isLineDashedMaterial)
   const endpoint=(obj,i)=>{
    const pos=obj.geometry.attributes.position
    return new Vector3().fromBufferAttribute(pos,i?pos.count-1:0)
     .add(scene.root.position).sub(d.center)
   }
   const check=(pt,z)=>{
    assert.ok(Math.abs(pt.x-(z-at)*d.ax)<1e-5)
    const u=-pt.z/d.scale-b.dx-b.slopeX*(z-at)
    const v=pt.y/d.scale-b.dy-b.slopeY*(z-at)
    assert.ok(Math.abs(Math.hypot(u,v)-widthAt(b.w0,b.zr,z))<1e-3)
   }
   check(endpoint(before,0),first);check(endpoint(after,1),last)
   check(endpoint(before,1),at);check(endpoint(after,0),at)
   same(endpoint(before,1),endpoint(after,0))
   scene.orient(axes.z)
   assert.ok(after.material.opacity>0&&after.material.opacity<.2)
  }
  assert.deepEqual(r,snapshot)
 }
})

test('disabled light, invalid RP and zero pulse energy leave no phantom rays',()=>{
 const scene=focusScene(new Scene())
 for(const [light,lead,energy] of [[false,160,4],[true,0,4],[true,160,0]]){
  const p={...focusExample(),rpLead:lead,rpMJ:energy}
  const d=scene.draw(p,simulate(p),'rp',2,'solid',light)
  assert.equal(d.bounds,null)
  assert.ok(!scene.root.children.some(o=>o.userData.segment))
 }
})
