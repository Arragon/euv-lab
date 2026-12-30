import {newCamera,opticalViews} from './viewport-state.mjs'
import {clamp} from './window-layout.mjs'
import {observation} from '../src/observation.mjs'
import {Vector3} from 'three'

function reference(lab,movie,port,tracking){
 const {camera,beamData}=lab,scale=beamData.scale
 const frame=port==='free'?null:observation(port,movie.pair)
 const origin=new Vector3()
 if(frame){
  const [x,y,z]=frame.origin
  origin.set(z,y,-x).multiplyScalar(scale)
 }else if(tracking)origin.copy(beamData.center)
 const fit=Math.min((camera.right-camera.left)/(frame?.width||610),(camera.top-camera.bottom)/(frame?.height||406))/scale
 return {scale,origin,fit}
}
export function captureMain(lab,movie,observer){
 const port=opticalViews.includes(observer.id)?observer.id:'free'
 const tracking=lab.targetLocked
 const {origin,scale,fit}=reference(lab,movie,port,tracking)
 const {direction,up}=lab.controls.basis()
 const round=a=>a.map(x=>+x.toFixed(10))
 return {...newCamera(port),dir:round(direction.toArray()),up:round(up.toArray()),
  axis:lab.controls.lock,tracking,mag:clamp(+(lab.camera.zoom/fit).toFixed(8),.05,64),
  offset:round(lab.controls.target.clone().sub(origin).divideScalar(scale).toArray())}
}
export function applyMain(lab,movie,observer,v){
 if(observer.id)observer.leave(false)
 lab.resize()
 if(v.port!=='free')observer.choose(v.port)
 else lab.lockTarget(v.tracking)
 const {origin,scale,fit}=reference(lab,movie,v.port,v.tracking)
 const {camera,controls}=lab
 controls.target.copy(origin).addScaledVector(new Vector3(...v.offset),scale)
 camera.position.copy(controls.target).addScaledVector(new Vector3(...v.dir),34)
 camera.up.set(...v.up);controls.lock=v.axis
 camera.zoom=fit*v.mag
 camera.updateProjectionMatrix();controls.update()
}
