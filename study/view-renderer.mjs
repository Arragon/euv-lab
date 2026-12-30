import {projectField} from './reg-bridge.mjs'
import * as T from 'three'
import {compatibleRenderer} from './compat.mjs'
import {chamberLife} from './chamber-life.mjs'
import {timeScene} from './time-scene.mjs'

// The comparison cameras share a single timeScene and one drawing surface.
// A camera pass is copied to its own visible canvas before changing lenses.
// This avoids allocating one WebGL context per panel, and avoids mutating
// the primary camera or forcing the main scene to show a specific lens.
export const scale=.012
export const world=([x,y,z])=>new T.Vector3(z,y,-x).multiplyScalar(scale)
const fixed={scale}
export function viewRenderer(read){
 const buffer=document.createElement('canvas')
 const opt={alpha:true,antialias:true}
 const context=buffer.getContext('webgl2',opt)
 const renderer=context?new T.WebGLRenderer({...opt,canvas:buffer,context}):compatibleRenderer(buffer)
 const scene=new T.Scene(),targetScene=new T.Scene()
 let film,chamber
 for(const [color,intensity,x,y,z] of [[0xfff8f2,1.45,2,9,6],[0xc4ddff,1.6,-5,3,-4],[0xe7efff,.7,5,-1,7]]){
  const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);targetScene.add(l.clone())
 }
 for(const s of [scene,targetScene])s.add(new T.HemisphereLight(0xffffff,0xd1e3f3,1.7))
 const paint=(canvas,camera,light,size,target=false)=>{
  const {p,r,state,mode,inside,euv}=read()
  const draw=()=>{
   if(target){
    chamber??=chamberLife(targetScene,buffer,[],scale)
    const obs=chamber.draw(9,p,r,state,mode,{},false)
    canvas.dataset.observed=obs?obs.center.join(','):''
    canvas.dataset.rays=[Number(inside&&light),0].join(',')
    renderer.render(targetScene,camera)
    return
   }
   film??=timeScene(scene)
   film.root.visible=true
   const obs=film.draw(p,r,state,mode,inside&&light,fixed).observed
   canvas.dataset.observed=obs?obs.center.join(','):''
   const laser=film.laser.visible,uv=film.uv.visible
   film.laser.visible=laser&&light;film.uv.visible=uv&&light&&euv
   canvas.dataset.rays=[Number(film.laser.visible),Number(film.uv.visible)].join(',')
   try{renderer.render(scene,camera)}finally{film.laser.visible=laser;film.uv.visible=uv}
  }
  const {w,h}=size,ratio=Math.min(1.6,devicePixelRatio,1600/w,1250/h)
  const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio))
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const ctx=canvas.getContext('2d')
  if(context){
   // Grow the scratch buffer only when necessary. Its origin for WebGL
   // is bottom left, whereas drawImage uses the upper-left pixel.
   if(buffer.width<W||buffer.height<H)renderer.setSize(Math.max(buffer.width,W),Math.max(buffer.height,H),false)
   renderer.setViewport(0,0,W,H)
   renderer.setScissor(0,0,W,H);renderer.setScissorTest(true)
  }else if(buffer.width!==W||buffer.height!==H||!buffer.dataset.ready){
   renderer.setSize(W,H);buffer.dataset.ready='1'
  }
  draw()
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H)
  ctx.drawImage(buffer,0,buffer.height-H,W,H,0,0,W,H)
  projectField(canvas,target?targetScene:scene,camera,ctx)
  ctx.setTransform(W/w,0,0,H/h,0,0)
  canvas.dataset.renderer=context?'webgl2':'canvas2d'
  canvas.dataset.time=state.ns
  return ctx
 }
 return {paint}
}
