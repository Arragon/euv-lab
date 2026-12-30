import {Vector3,Quaternion} from 'three'

// Display frame, independent of the solver's legacy (right, up, axial)
// coordinates. +X is the falling drop, +Z runs from PF to IF, Y = Z × X.
// In the Three.js scene these directions are −Y, −Z and +X respectively.
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const axes={x:V(0,-1,0),y:V(0,0,-1),z:V(1,0,0)}
export const physical=v=>[-v.y,-v.z,v.x].map(n=>Math.abs(n)<1e-10?0:n)
const upright=axes.x.clone().negate()
export const radians=deg=>deg*Math.PI/180

// Orthographic camera. Transport both basis vectors during a turn so going
// over a pole or rotating directly about the sight line never loses roll.
export function viewpoint(camera,redraw=()=>{}){
 const target=V(),offset=()=>camera.position.clone().sub(target)
 const basis=()=>({
   direction:V(0,0,1).applyQuaternion(camera.quaternion),
   up:V(0,1,0).applyQuaternion(camera.quaternion),
   right:V(1,0,0).applyQuaternion(camera.quaternion)
 })
 let lock='free'
 function update(){
  camera.lookAt(target)
  camera.updateMatrixWorld(true)
  redraw()
 }
 function setPose(center,direction){
  lock='free'
  target.copy(center)
  camera.position.copy(target).addScaledVector(direction.clone().normalize(),34)
  camera.up.copy(upright)
  update()
 }
 // A moving pivot translates both ends of the view vector. Keep the
 // physical camera basis (including roll) and the selected rotation axis.
 function centerAt(point){
  if(target.equals(point))return
  camera.position.add(point.clone().sub(target))
  target.copy(point)
  update()
 }
 // Looking down the vertical axis, keep the long optical path (+Z)
 // horizontal. An explicit up vector handles both poles without epsilon.
 // +Y is the direction of sight into the open section. The camera
 // stands on the -Y side so +Z is right and +X is down. This convention
 // changes the Y preset, never the physical basis or signed orbit angles.
 const sideSign=id=>id==='y'?-1:1
 const normalUp=(id,sign)=>id==='x'?axes.y.clone().multiplyScalar(-sign):upright
 function align(id,sign=1){
  const d=Math.max(1,offset().length())
  camera.position.copy(target).addScaledVector(axes[id],sideSign(id)*sign*d)
  camera.up.copy(normalUp(id,sign))
  update()
 }
 function rotate(worldAxis,angle){
  const q=new Quaternion().setFromAxisAngle(worldAxis,angle)
  const o=offset().applyQuaternion(q)
  camera.up.copy(basis().up.applyQuaternion(q).normalize())
  camera.position.copy(target).add(o)
  update()
 }
 function turn(angle){rotate(lock==='free'?basis().direction:axes[lock],angle)}
 function drag(dx,dy,height,spin){
  const factor=Math.PI*1.4/Math.max(1,height)
  const {up,right,direction}=basis()
  // Grab the near side of the object. Browser y increases downwards and
  // moving the camera applies the inverse rotation to the displayed object.
  if(lock!=='free'){
   const a=axes[lock],depth=a.dot(direction)
   // Project mouse motion onto the visible tangent of the constrained
   // orbit. Both components change sign after rolling the camera by 180°.
   const across=-dx*a.dot(up)-dy*a.dot(right)
   const projected=Math.hypot(a.dot(up),a.dot(right))
   const orbit=across/Math.max(.01,projected)*factor
   // A sight-line axis produces pure roll. Blend near a pole, where the
   // projected tangent is undefined, using the arc about the pivot.
   const weight=Math.max(0,1-projected/.33)
   const roll=spin??(Math.abs(dx)>=Math.abs(dy)?dx:-dy)*factor
   turn(orbit*(1-weight)+Math.sign(depth)*roll*weight)
   return
  }
  const axis=right.multiplyScalar(-dy).addScaledVector(up,-dx)
  const step=axis.length()*factor
  if(step)rotate(axis.normalize(),step)
 }
 function pan(dx,dy,width,height){
  const {right,up}=basis()
  const delta=right.multiplyScalar(-dx*(camera.right-camera.left)/(camera.zoom*width))
     .addScaledVector(up,dy*(camera.top-camera.bottom)/(camera.zoom*height))
  camera.position.add(delta);target.add(delta)
  update()
 }
 function facing(){
  const {direction}=basis()
  for(const k in axes){
   const dot=direction.dot(axes[k])
   if(Math.abs(dot)>1-1e-9)return (dot*sideSign(k)>0?'+':'-')+k
  }
  return 'oblique'
 }
 function snapSide(id,negative=false){
  if(negative)return -1
  const side=facing()
  if(side[1]!==id)return 1
  const sign=side[0]==='+'?1:-1
  // If the view has rolled, level it first. Flip a level view on repeat.
  return basis().up.dot(normalUp(id,sign))>1-1e-9?-sign:sign
 }
 return {target,setPose,centerAt,align,snapSide,update,basis,facing,drag,turn,pan,
  set lock(id){if(id==='free'||Object.hasOwn(axes,id))lock=id},
  get lock(){return lock}}
}

// Plain drag rotates. Right/modified drag pans, middle drag zooms.
// A second touch switches to simultaneous pinch and pan until release.
export function gestures(canvas,lab,manual,pick){
 const controls=lab.controls,active=new Map()
 let moved=false,gesture='',origin
 const pair=()=>{
  const [a,b]=active.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)}
 }
 const pos=e=>({x:e.clientX,y:e.clientY})
 canvas.style.touchAction='none'
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('pointerdown',e=>{
  if(e.button>2)return
  canvas.focus({preventScroll:true})
  canvas.setPointerCapture(e.pointerId)
  active.set(e.pointerId,pos(e))
  if(active.size===1){
   origin=pos(e);moved=false
   gesture=e.button===1?'zoom':e.button===2||e.shiftKey||e.ctrlKey||e.metaKey?'pan':'orbit'
  }else{gesture='pinch';moved=true;manual()}
 })
 canvas.addEventListener('pointermove',e=>{
  const prev=active.get(e.pointerId)
  if(!prev)return
  const cur=pos(e),w=canvas.clientWidth,h=canvas.clientHeight
  if(active.size>1){
   const a=pair();active.set(e.pointerId,cur);const b=pair()
   // Finger positions arrive separately. Ignore the apparent centre drift
   // of a pinch while following a tin target.
   if(!lab.targetLocked)controls.pan(b.x-a.x,b.y-a.y,w,h)
   if(a.d>1&&b.d>1)lab.zoom(b.d/a.d)
   return
  }
  if(gesture==='pinch')return
  if(!moved){
   const x=cur.x-origin.x,y=cur.y-origin.y
   if(Math.hypot(x,y)<4)return
   moved=true
   manual()
  }
  active.set(e.pointerId,cur)
  const dx=cur.x-prev.x,dy=cur.y-prev.y
  if(gesture==='orbit'){
   let spin
   if(controls.lock!=='free'){
    // +angle moves the object clockwise with the pointer for a +axis
    // view. A drag starting at the pivot has no arc, use a linear gesture.
    const r=canvas.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2
    const a=prev.x-cx,b=prev.y-cy,rad=Math.hypot(a,b)
    if(Math.hypot(origin.x-cx,origin.y-cy)>18){
     spin=rad<16?0:Math.atan2(a*dy-b*dx,a*a+b*b+a*dx+b*dy)
     if(Math.abs(spin)>Math.PI/2)spin=0
    }
   }
   controls.drag(dx,dy,h,spin)
  }
  else if(gesture==='pan'){
   if(lab.targetLocked)lab.lockTarget(false)
   controls.pan(dx,dy,w,h)
  }
  else lab.zoom(Math.exp(-dy*.01))
 })
 const finish=e=>{
  if(!active.delete(e.pointerId))return
  if(e.type==='pointerup'&&!moved&&gesture==='orbit'&&!active.size&&
    Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<4)pick(e)
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finish)
 canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
  if(!dy)return
  manual(false)
  lab.zoom(Math.exp(-Math.max(-420,Math.min(420,dy*(e.ctrlKey?8:1)))*.00114))
 },{passive:false})
}
