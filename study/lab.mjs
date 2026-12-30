import {chamberLife,chamberScale} from './chamber-life.mjs'
import {sensorRig} from './probes.mjs'
import {initialHeight,effectiveRP} from '../src/controls.mjs'
import {sector,zones} from '../src/evolution.mjs'
import {appearance} from './visibility.mjs'
import {projectField} from './reg-bridge.mjs'
import * as T from 'three'
import {viewpoint} from './camera.mjs'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {compatibleRenderer} from './compat.mjs'
import {timeScene} from './time-scene.mjs'
import {focusScene} from './focus-scene.mjs'
import {sections} from './sections.mjs'
import {assembly,positions} from './assembly.mjs'
import {collectorPoint,optics,exit,source} from '../src/optics.mjs'
import {reference as ref} from '../src/model.mjs'
const V=p=>new T.Vector3(...p), PI=Math.PI, tau=PI*2
export function laboratory(canvas){
 const opt={antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true}
 const context=canvas.getContext('webgl2',opt)
 const renderer=context?new T.WebGLRenderer({canvas,context,...opt}):compatibleRenderer(canvas)
 canvas.dataset.renderer=context?'webgl2':'canvas2d'
 if(!context){
  const badge=document.createElement('span')
  badge.className='compat'
  badge.textContent='兼容投影 · 简化轮廓'
  badge.title='浏览器未启用 WebGL 2，使用同一场景的轮廓投影。数值计算不变。'
  canvas.after(badge)
 }
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
 const scene=new T.Scene()
 if(context){
 const generator=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 const env=generator.fromScene(room,.03);scene.environment=env.texture;scene.environmentIntensity=.74
 generator.dispose();room.dispose()
 }
 const {machine,parts,shell,dynamic}=assembly()
 scene.add(machine)
 const probes=sensorRig(scene,canvas)
 const micro=focusScene(scene),film=timeScene(scene)
 let beforePaint=null
 let shot=null,paths={before:true,inside:true,euv:false,curtains:true,physical:true,trail:true,ghosts:true}
 let beamName='mp',beamView=0,beamData,beamFrame=null,tracking=false
 function refreshBeam(){
  if(view!==12||!settings)return
  const prev=beamData
  micro.root.visible=beamView!==3;film.root.visible=beamView===3
  const enabled=lightOn&&paths.inside
  beamData=beamView===3?film.draw(settings,result,shot,mode,enabled,beamFrame):
    micro.draw(settings,result,beamName,beamView,mode,enabled,beamFrame,lightOn&&paths.euv)
  if(prev===beamData)return
  if(tracking){
   // An invalid RP has no impact event. Hold the last camera pose until
   // there is another valid centre, keeping the user's tracking preference.
   if(beamData.valid)controls.centerAt(beamData.center)
  }else if(!beamFrame&&prev){
   // The free overview starts in waist coordinates. Keep a manual pan intact.
   controls.centerAt(controls.target.clone().add(beamData.origin).sub(prev.origin))
  }
 }
 function lockTarget(on){
  if(view!==12||!beamData)return
  tracking=!!on
  // Detaching freezes the current frame as well, so the pose does not jump
  // and a user may compare the targets from a fixed chamber location.
  beamFrame={scale:beamData.scale,ax:beamData.ax}
  if(tracking&&beamData.valid)controls.centerAt(beamData.center)
  update()
 }
 const detail=sections(scene);detail.select(-1)
 const appearanceFor=appearance([machine,...detail.roots.slice(0,2)])
 let mode='solid',lightOn=true
 shell.visible=false
 const key=new T.DirectionalLight(0xfff8f2,1.45);key.position.set(2,9,6)
 const rim=new T.DirectionalLight(0xc4ddff,1.6);rim.position.set(-5,3,-4)
 const back=new T.DirectionalLight(0xe7efff,.7);back.position.set(5,-1,7)
 scene.add(key,rim,back)
 const camera=new T.OrthographicCamera(-11,11,7,-7,.1,170)
 const controls=viewpoint(camera,update)
 const grid=new T.GridHelper(42,42,0xb8c9db,0xb8c9db)
 grid.material.transparent=true;grid.material.opacity=.125;grid.position.y=-3.3;grid.material.depthWrite=false
 scene.add(grid)
 scene.fog=new T.FogExp2(0xf7faff,.003)
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128
 const c=glowCanvas.getContext('2d'),grad=c.createRadialGradient(64,64,0,64,64,64)
 for(let [r,a] of [[0,1],[.065,.98],[.16,.55],[.3,.2],[.6,.065],[1,0]])grad.addColorStop(r,'rgba(255,255,255,'+a+')')
 c.fillStyle=grad;c.fillRect(0,0,128,128)
 const tex=new T.CanvasTexture(glowCanvas)
 const glows=new T.Group();scene.add(glows)
 const shadows=new T.Group();scene.add(shadows)
 // Separate soft contact shadows for the six support tables.
 for(const [x,y,w,d] of [[-8.75,-1.18,5,4],[-5.75,-1.33,8.5,4.5],[-2.66,-1.38,4.8,3.5],[.75,-2.8,7.7,5.8],[3.65,-1.68,4.6,4.3],[7.95,-3.08,9.4,7]]){
   const shadow=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,color:0x273951,transparent:true,opacity:.24,depthWrite:false}))
   shadow.rotation.x=-Math.PI/2
   shadow.position.set(x,y,0);shadows.add(shadow)
 }
 const orange=0xf05b18,blue=0x196bdb
 function sprite(pos,color,size){
  let o=new T.Sprite(new T.SpriteMaterial({map:tex,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  o.position.copy(V(pos));o.scale.set(size,size,1);glows.add(o);return o
 }
 const flash=sprite(source,0x257eee,1.65),core=sprite(source,0xffb97a,.65),ifFlash=sprite(exit,0x579bed,.7)
 function lamp(p,color,dist){
  let light=new T.PointLight(color,1,dist,1.5);light.position.copy(V(p));scene.add(light);return light
 }
 const plasma=lamp([.62,.05,.18],0x1371e7,5.5),drive=lamp([-2.48,0,.24],orange,3.5),stage=lamp([8,-1.87,.21],blue,2.6)
 const rays=new T.Group();scene.add(rays)
 const ir=new T.Group(),euv=new T.Group(),uvOut=new T.Group()
 rays.add(ir,euv,uvOut)
 
 const geo=new T.CylinderGeometry(1,1,1,8,1,true)
 const dir=V([0,1,0])
 function beam(parent,A,B,color,r,alpha,skin=false){
   const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,blending:T.NormalBlending,depthWrite:false,depthTest:!skin,fog:false})
   const o=new T.Mesh(geo,mat)
   const adjust=(a,b,size)=>{
    const v=V(b).sub(V(a));o.position.copy(V(a)).addScaledVector(v,.5)
    o.scale.set(size,v.length(),size);o.quaternion.setFromUnitVectors(dir,v.normalize())
   }
   adjust(A,B,r);o.renderOrder=skin?5:2
   parent.add(o);return {o,mat,r,alpha,adjust}
 }
 function rod(parent,a,b,color,r,skin=false){
  return [[color,3,.045],[color,1.45,.38],[color,1,.97]].map(([t,k,alpha])=>beam(parent,a,b,t,r*k,alpha,skin))
 }
 const curtains=new T.Group();rays.add(curtains)
 for(const y of [.84,1.13])beam(curtains,[.64,y,-1.04],[.64,y,1.04],0x008b85,.007,.68,true)
 const rareLine=beam(rays,[-1.35,0,0],source,0x7448a8,.014,.78,true)
 const preLine=beam(rays,[-1.35,0,0],source,0x00847f,.014,.89,true)
 const initial=rod(ir,[-9.47,.06,.43],[-7.82,0,0],orange,.019,true)
 const initialPP=rod(ir,[-9.47,0,-.43],[-7.82,0,0],0x00847f,.015,true)
 const commonPP=rod(ir,[-7.82,0,0],[-1.35,0,0],0x00847f,.021,true)
 const ampBeam=rod(ir,[-7.82,0,0],[-3.65,0,0],orange,.033,true)
 const bts=rod(ir,[-3.65,0,0],[-1.35,0,0],orange,.044,true)
 const last=rod(ir,[-1.35,0,0],source,orange,.032,true)
 const cones=[]
 for(let j=0;j<8;j++){
  const t=tau*j/8
  const start=[-1.34,.195*Math.cos(t),.195*Math.sin(t)]
  cones.push({start,line:beam(ir,start,source,orange,.009,.46)})
 }
 const bundle=[]
 for(let j=0;j<12;j++){
  const t=tau*j/12+.04
  const hit=collectorPoint(j%2?1.28:1.88,t)
  const a=beam(euv,source,hit,0x297bda,.009,.65)
  const b=beam(euv,hit,exit,blue,.014,j%2?.46:.8)
  const halo=beam(euv,hit,exit,blue,.031,.05)
  bundle.push({a,b,halo,hit,zone:Math.floor(t/tau*zones)})
 }
 const pass=[]
 for(let i=1;i<optics.length;i++){
  const beams=rod(uvOut,optics[i-1],optics[i],blue,i<6?.023:.031)
  const glow=sprite(optics[i],0x3b86f1,i===optics.length-1?1.15:.57)
  pass.push({beams,glow})
 }
 const tin=new T.Mesh(new T.SphereGeometry(1,36,20),new T.MeshStandardMaterial({color:0xe9edff,metalness:.88,roughness:.18}))
 const drops=Array.from({length:8},()=>new T.Mesh(new T.SphereGeometry(1,16,12),tin.material))
 const waferSpot=new T.Mesh(new T.BoxGeometry(1.15,.015,.123),new T.MeshBasicMaterial({color:0x3885ec,transparent:true,blending:T.AdditiveBlending}))
 tin.userData.matter='tin'
 drops.forEach(o=>o.userData.matter='drops')
 scene.add(tin,...drops,waferSpot)
 const preflash=sprite([.64,.3,0],orange,.5)
 const spots=[-7.68,-6.65,-5.73,-4.81,-3.86,-3.14,-2.27,-1.43].map(x=>sprite([x,0,0],0xff5920,.69))
 const motion=[sprite([0,0,0],0xff7c21,.52),sprite([0,0,0],0x2b74ff,.72)]
 // Transverse coordinates map +X to -Z and +Y to +Y for the target view.
 const scale=chamberScale
 const cross=new T.Group()
 const contour=new T.Mesh(new T.TorusGeometry(1,.014,6,72).rotateY(Math.PI/2),new T.MeshBasicMaterial({color:orange,transparent:true,depthTest:false,depthWrite:false}))
 contour.renderOrder=10
 const centerSpot=new T.Mesh(new T.SphereGeometry(.043,16,12),new T.MeshBasicMaterial({color:orange,transparent:true,depthTest:false,depthWrite:false}))
 centerSpot.renderOrder=11
 cross.add(centerSpot,contour);rays.add(cross)
 const nominal=new T.Line(new T.BufferGeometry().setFromPoints([V([-1.35,0,0]),V(source)]),new T.LineDashedMaterial({color:0x526071,dashSize:.07,gapSize:.045,transparent:true,depthWrite:false,depthTest:false}))
 nominal.computeLineDistances();nominal.renderOrder=8;rays.add(nominal)
 const mainScene=new T.Group()
 mainScene.add(machine,glows,rays,tin,...drops,waferSpot,shadows,plasma,drive,stage)
 scene.add(mainScene)
 let skin=false
 const sectionBeam=beam(rays,[-1.46,0,0],source,orange,.024,.9,true)
 sectionBeam.o.visible=false
 const life=chamberLife(scene,canvas,drops)
 const curtainParts=parts[3].children.filter(o=>o.userData.curtain)
 const raycaster=new T.Raycaster()
 let follow=false,pose
 let width=0,height=0,dirty=true,frame,animate=false,clock=0,prev=0,view=-1,settings,result,onframe=()=>{}
 function render(){
   if(beforePaint)beforePaint()
   const location=life.draw(view,settings,result,shot,mode,paths,lightOn&&paths.inside)
   probes.update(view,mode,beamData,beamView,project,pose,view===9?V(source):location||tin.position,!!beforePaint)
   if(view===12&&beamView!==3)micro.orient(controls.basis().direction)
   // Non-destructive layer mask. Restore visibility immediately after painting
   // so a frame can't turn a disabled source back on or affect model state.
   const pure=mode==='pure',saved=[]
   const omit=o=>{if(o.visible){saved.push(o);o.visible=false}}
   const before=paths.before&&lightOn,inside=paths.inside&&lightOn,blue=paths.euv&&lightOn
   if(pure){
     for(const o of [machine,shadows,grid,glows,cross,waferSpot,nominal,...motion])omit(o)

   }
   if(location){
    omit(tin)
    if(view===9)for(const o of [preLine.o,rareLine.o,sectionBeam.o,cross,nominal,core,flash,preflash])omit(o)
   }
   if(!paths.curtains){omit(curtains);curtainParts.forEach(omit)}
   if(view===9){
    if(!(shot?.frame?.euvMW>1e-7))omit(euv)
    if(blue&&euv.visible){
     const center=[.64+(result.advance-70)*chamberScale,result.sy*chamberScale,-result.sx*chamberScale]
     for(const {a,hit} of bundle)a.adjust(center,hit,a.r)
    }
   }
   canvas.dataset.curtains=!!(paths.curtains&&inside&&mainScene.visible&&view!==11)
   canvas.dataset.collector=!!(mode!=='minimal'&&mode!=='pure'&&mainScene.visible&&parts[3].visible)
   canvas.dataset.euv=!!blue
   if(!before||view===9){
    for(const items of [initial,initialPP,commonPP,ampBeam,bts])for(const b of items)omit(b.o)
    for(const o of spots)omit(o)
   }
   if(!inside){
    for(const o of [rareLine.o,preLine.o,sectionBeam.o,curtains,cross,nominal,core,preflash])omit(o)
    for(const it of [...last,...cones.map(c=>c.line)])omit(it.o)
   }
   if(!before||!inside)omit(motion[0])
   if(!blue)for(const o of [film.uv,euv,uvOut,flash,ifFlash,waferSpot,motion[1],...pass.map(b=>b.glow)])omit(o)
   if(view>=7&&view<=10)for(const [idx,group] of detail.roots.entries()){
    if(!group.visible)continue
    group.traverse(o=>{
     if(!o.geometry)return
     if(!o.userData.beam){if(pure&&!o.userData.matter)omit(o)}
     else if(!(o.userData.euv?blue:idx===2?inside:before))omit(o)
    })
   }
   // Count only luminous paths in the masked scene. A retained tin sheet,
   // a plasma volume and a channel sightline must not count as laser paths.
   if(pure||mode==='minimal'){
    let count=0,bodies=0
    const matter=new Set()
    scene.traverseVisible(o=>{
      if(o.userData.matter)matter.add(o.userData.matter)
      if(o.userData.port)bodies++
      if(!o.geometry||!(o.material?.opacity>0))return
      if(o.userData.beam||o.parent?.userData.rayGroup||o.parent===rays||
        o.parent===ir||o.parent===euv||o.parent===uvOut||o.parent===curtains)count++
    })
    canvas.dataset.paths=count
    canvas.dataset.matter=[...matter].join(' ')
    canvas.dataset.probeBodies=bodies
   }else{
    delete canvas.dataset.paths;delete canvas.dataset.matter;delete canvas.dataset.probeBodies
   }
   try{renderer.render(scene,camera);projectField(canvas,scene,camera)}finally{
    for(const o of saved)o.visible=true

   }
   probes.labels(project);onframe();dirty=false
 }
 function tick(now){
   const elapsed=Math.min(100,now-prev)
   if(animate&&elapsed>41&&!document.hidden){
    prev=now;clock+=elapsed*.001
    const u=-9.46+10.1*((clock*.36*settings.freq/50)%1),f=Math.max(0,(u+1.35)/1.99)
    motion[0].position.set(u,f*result.by*scale,-f*result.bx*scale)
    motion[1].position.copy(V(bundle[2].hit)).lerp(ifFlash.position,(clock*.5)%1)
    const z=Math.sin(clock*1.7*settings.speed/300)*.74
    waferSpot.position.z=z

    dirty=true
   }
   if(dirty)render()
   if(animate)frame=requestAnimationFrame(tick);else frame=0
 }
 function update(){
   dirty=true
   if(!frame)frame=requestAnimationFrame(tick)
 }
 function project(p){
   const v=V(p).project(camera)
   return [(v.x*.5+.5)*width,(-v.y*.5+.5)*height,v.z]
 }
 function resize(){
  const magnification=(view===12||view===9)&&width&&height?camera.zoom/fitZoom(framing[view]):1
  width=canvas.clientWidth;height=canvas.clientHeight
  if(width<1||height<1)return
  renderer.setSize(width,height,false)
  const w=Math.max(21.95,10.65*width/height)
  camera.left=-w/2;camera.right=w/2;camera.top=w*height/width/2;camera.bottom=-camera.top;fitDetail()
  if(view===12||view===9)camera.zoom*=magnification
  camera.updateProjectionMatrix()
  update()
 }
 const ro=new ResizeObserver(resize);ro.observe(canvas)
 const framing={
   7:[[0,0,0],[.21,.49,1],18,8.3],
   8:[[0,.2,0],[.1,.76,1],18,9],
   9:[[.54,.15,0],[.29,.075,1],9,5.95],
   10:[[0,.20,0],[.87,.25,1],11,7.3],
   11:[[-.05,0,0],[1,.12,.38],9.25,6.8],
   12:[[0,.05,0],[.39,.16,1],13.95,7.12]
 }
 function fitZoom(f){return Math.min((camera.right-camera.left)/f[2],(camera.top-camera.bottom)/f[3])}
 function autoFrame(){
   if(view!==-1||mode!=='pure')return
   const {before,inside,euv}=paths
   if(!before&&!inside&&!euv)return
   const a=before?-9.6:inside?-1.5:-.5,b=euv?9.5:inside?1.1:-1
   const f=Math.min((camera.right-camera.left)/Math.max((b-a)*1.23,4.9),
     (camera.top-camera.bottom)/(euv?8.7:inside?4.6:4.2))
   controls.centerAt(V([(a+b)/2,.22,0]))
   camera.zoom=f;camera.updateProjectionMatrix()
 }
 function fitDetail(){
   const f=framing[view]
   if(view===10&&follow&&pose){
     const delta=V(pose.center).sub(controls.target)
     camera.position.add(delta);controls.target.add(delta)
     const span=Math.max(1.5,pose.R*.0125*4.4)
     camera.zoom=Math.min(13,(camera.right-camera.left)/span,(camera.top-camera.bottom)/span)
   }else if(f)camera.zoom=fitZoom(f)
 }
 function focus(i=-1){
  view=i;follow=false
  const dz=-70*scale
  for(const [o,x] of dynamic.feed)o.position.x=x+dz
  curtains.position.x=dz
  tracking=false;beamFrame=null;beamData=undefined
  mainScene.visible=i<7||i===9||i===11
  micro.root.visible=film.root.visible=false;refreshBeam()
  detail.select(i)
  parts.forEach((o,j)=>o.visible=(i!==9&&i!==11)||j===3)
  if(i===11||machine.userData.solo){
    appearanceFor(mode,i===11)
    if(i===11)parts[3].children.forEach(o=>o.visible=mode!=='minimal'&&o.userData.role==='collector')
    machine.userData.solo=i===11
  }
  tin.visible=i!==11
  rays.visible=lightOn&&i!==11;glows.visible=rays.visible&&mode!=='minimal'
  drops.forEach((o,j)=>o.visible=i!==11&&o.position.y>0&&o.position.y<1.33)
  shell.visible=skin&&i!==11
  shadows.visible=mode==='solid'&&i!==9&&i!==11
  uvOut.visible=waferSpot.visible=i!==9&&i!==11
  sectionBeam.o.visible=i===9
  ir.visible=i!==9
  pass.forEach(({glow})=>glow.visible=i!==9)
  spots.forEach(o=>o.visible=i!==9)
  motion.forEach(o=>o.visible=i!==9&&animate)
  grid.visible=i!==10&&i!==11&&i!==12&&mode!=='minimal'
  resetView()
 }
 function resetView(){
  follow=false
  const i=view
  if(framing[i]){
   const [center,dir]=framing[i]
   const aim=V(center)
   if(i===12){
    tracking=false;beamFrame=null;refreshBeam()
    aim.add(beamData.origin)
    if(beamView!==0)lockTarget(true)
   }
   controls.setPose(aim,V(dir))
   fitDetail();camera.updateProjectionMatrix();controls.update();update();return
  }
  const center=i<0?[0,.06,0]:i===6?source:positions[i]
  const direction=i===6?[1.25,.15,1]:i===3?[.58,.22,1]:i===5?[.08,.15,1]:[.265,.32,1]
  controls.setPose(V(center),V(direction))
  camera.zoom=i===-1?1:Math.min((camera.right-camera.left)/[4.5,6,4.4,8,5.1,8,3.9][i],(camera.top-camera.bottom)/[3.6,4.4,4,7.7,4.5,8.2,2.3][i])
  autoFrame();camera.updateProjectionMatrix();controls.update();update()
 }
 function moveDetail(){
   pose=detail.set(settings,result)
   if(follow){fitDetail();camera.updateProjectionMatrix();controls.update()}
 }
 function set(p,r){
  settings=p;result=r;if(beamView!==3)refreshBeam();moveDetail();dynamic.paint(p,r)
  const power=(x)=>Math.min(1.38,Math.sqrt(Math.max(0,x)))
  const laser=power(r.drive/ref.drive),q=power(r.plasma/ref.plasma),out=power(r.ifW/ref.ifW)
  const pos=[.64,r.by*scale,-r.bx*scale],tar=[.64,r.ty*scale,-r.tx*scale]
  sectionBeam.adjust([-1.46,0,0],pos,.024);sectionBeam.mat.opacity=.9*laser
  cross.position.copy(V(pos))
  cross.visible=r.drive>0
  contour.scale.setScalar(r.waist*scale)
  nominal.visible=r.drive>0 && !!(r.bx||r.by)
  dynamic.focus.quaternion.setFromUnitVectors(dir,V([1,p.y*.00042,-(p.x+r.axis)*.00042]).normalize())
  const src=[.64,r.sy*scale,-r.sx*scale]
  const focus=[.64+p.z*.083,(r.by-r.mpWalkY)*scale,-(r.bx-r.mpWalkX)*scale]
  tin.position.copy(V(tar));tin.scale.set(Math.min(.11,.016+.009*r.thickness),r.radius*scale,r.radius*scale)
  const n=V([r.uz,r.uy,-r.ux])
  tin.quaternion.setFromUnitVectors(V([1,0,0]),n.lengthSq()>1e-8&&p.delay?n.normalize():V([1,0,0]))
  if(!p.delay||r.expansion<.01)tin.scale.x=tin.scale.y
  drops.forEach((o,i)=>{o.position.set(.64-70*scale,(i+1)*r.pitch*scale,-p.err*scale);o.scale.setScalar(p.tin*scale/2);o.visible=view!==11&&o.position.y<1.33})
  rareLine.adjust([-1.35,0,0],[.64,r.rpBy*scale,-r.rpBx*scale],.014)
  rareLine.o.visible=!!effectiveRP(p,r)
  rareLine.mat.opacity=.78*power(effectiveRP(p,r)/4)
  preLine.adjust([-1.35,0,0],[.64,(initialHeight(p)+p.ppY+r.ppWalkY)*scale,-(p.err+r.ppDx)*scale],.014)
  preLine.mat.opacity=.79*power(r.ppMJ/2)
  preflash.position.set(.64,(initialHeight(p)+p.ppY+r.ppWalkY)*scale,-(p.err+r.ppDx)*scale);preflash.material.opacity=r.ppMJ/5
  dynamic.focus.position.x=-1.27+p.z*.032
  dynamic.stop.scale.set(1,.07+.93*p.stop/4,.07+.93*p.stop/4)
  dynamic.stop.scale.z=dynamic.stop.scale.y
  for(const [group,weight] of [[commonPP,r.seedW?0:power(r.ppAmp/ref.ppAmp)],[initialPP,power(p.ppSeed/2)],[initial,power(r.seedW/ref.seedW)],[ampBeam,power(r.ampW/ref.ampW)],[bts,laser],[last,laser]]){
    for(const b of group){
      b.mat.opacity=b.alpha*weight
      const size=b.r*(.65+.35*weight)*(group===bts?p.expand/2.5:1)
      if(group===last)b.adjust([-1.35,0,0],pos,size*Math.sqrt(r.waist/ref.waist))
      else b.o.scale.x=b.o.scale.z=size
    }
  }
  cones.forEach(({start,line})=>{line.adjust(start,focus,line.r);line.mat.opacity=line.alpha*laser})
  spots.forEach((o,i)=>o.material.opacity=(i<5?power(r.ampW/ref.ampW):laser)*.25)
  for(const o of [flash,core]){
    o.position.copy(V(src));o.material.opacity=q
    o.scale.setScalar((o===flash?1.65:.65)*(.5+.5*q))
  }
  const to=[exit[0],r.iy*.11,-r.ix*.11]
  for(const {a,b,halo,hit,zone} of bundle){
    const local=sector(p,r.deposition,p.hours,zone).remaining
    a.adjust(src,hit,a.r);a.mat.opacity=a.alpha*q
    for(const o of [b,halo]){
      o.adjust(hit,to,o.r);o.mat.opacity=o.alpha*power(r.beforeIF/ref.beforeIF*local/r.retention)
    }
  }
  ifFlash.position.copy(V(to));ifFlash.material.opacity=out
  pass.forEach(({beams,glow},i)=>{
    const value=i<4?r.ifW/ref.ifW*(p.r/68)**i:i===4?r.illum/ref.illum:r.reflected/ref.reflected*(p.r/68)**(i-5)
    const w=i===11?power(r.wafer/ref.wafer):power(value)
    for(const b of beams){b.mat.opacity=w*b.alpha;if(!i)b.adjust(to,optics[1],b.r)}
    glow.material.opacity=w
  })
  drive.intensity=laser*.7;plasma.intensity=q*1.25;stage.intensity=power(r.wafer/ref.wafer)*1.1
  waferSpot.position.set(8,-2.052,Math.min(.76,(p.speed-300)*.0015))
  waferSpot.material.opacity=power(r.dose/ref.dose)
  waferSpot.scale.x=p.na/.33
  motion[0].material.opacity=laser;motion[1].material.opacity=power(r.beforeIF/ref.beforeIF)
  update()
 }
 function run(on){animate=on;motion.forEach(o=>o.visible=on&&view!==9);update()}
 function zoom(scale){
  const z=view===12?fitZoom(framing[12]):1
  camera.zoom=Math.max(view===12?.08*z:.52,Math.min(view===12?32*z:view===9?42:13,camera.zoom*scale))
  camera.updateProjectionMatrix();update()
 }
 function pick(x,y){
   raycaster.setFromCamera(new T.Vector2(x/width*2-1,-y/height*2+1),camera)
   if(probes.pick(raycaster)||view>=7||mode==='pure')return -1
   const hit=raycaster.intersectObjects(parts,true).find(h=>h.object.visible&&h.object.parent.visible)
   return hit?parts.indexOf(hit.object.parent):-1
 }
 // Keep the original lens frame, including any axial compression, independent
 // of the temporary 1:1 object-space view. Zoom is relative to the viewport.
 function saveView(){
   return {frame:beamFrame,tracking,lock:controls.lock,up:camera.up.clone(),
     offset:camera.position.clone().sub(controls.target),center:controls.target.clone(),
     zoom:camera.zoom,fit:fitZoom(framing[12])}
 }
 function restoreView(previous){
   beamFrame=previous.frame;tracking=previous.tracking;refreshBeam()
   controls.target.copy(tracking&&beamData?.valid?beamData.center:previous.center)
   camera.position.copy(controls.target).add(previous.offset)
   camera.up.copy(previous.up);controls.lock=previous.lock
   const fit=fitZoom(framing[12])
   camera.zoom=fit===previous.fit?previous.zoom:previous.zoom*(fit/previous.fit)
   camera.updateProjectionMatrix();controls.update()
 }
 resize();focus();run(false)
 return {layout(v){probes.setup(v);update()},selectPort(id){probes.select(id);update()},portLayers(v){probes.configure(v);update()},resize,set,run,focus,resetView,project,zoom,pick,render,controls,camera,positions,lockTarget,
  saveView,restoreView,
  roomView(){
   if(view!==9)return
   const {direction,up}=controls.basis()
   return {port:'free',dir:direction.toArray(),up:up.toArray(),axis:controls.lock,
    offset:controls.target.toArray(),mag:camera.zoom/fitZoom(framing[9]),tracking:false,frame:true,light:true}
  },
  restoreRoom(v){
   controls.target.fromArray(v.offset)
   camera.position.copy(controls.target).addScaledVector(V(v.dir),34)
   camera.up.fromArray(v.up);controls.lock=v.axis
   camera.zoom=v.mag*fitZoom(framing[9])
   camera.updateProjectionMatrix();controls.update();update()
  },
  set beforePaint(fn){beforePaint=fn;update()},
  get targetLocked(){return view===12&&tracking},
  set onframe(fn){onframe=fn;update()},
  set mode(v){
    if(mode==='pure'&&v!=='pure'&&view===-1){controls.centerAt(V([0,.06,0]));camera.zoom=1;camera.updateProjectionMatrix()}
    mode=v;refreshBeam();appearanceFor(v,view===11);detail.mode=v;moveDetail()
    if(view===11)parts[3].children.forEach(o=>o.visible=mode!=='minimal'&&o.userData.role==='collector')
    grid.visible=view!==10&&view!==11&&view!==12&&mode!=='minimal'
    shadows.visible=mode==='solid'&&view!==9&&view!==11
    glows.visible=rays.visible&&v!=='minimal'
    update()
  },
  set shell(show){skin=shell.visible=show;update()},
  set phase(v){detail.phase=v;moveDetail();update()},
  set rays(show){lightOn=show;refreshBeam();rays.visible=show&&view!==11;glows.visible=show&&mode!=='minimal';detail.light=show;detail.set(settings,result);update()},
  set targetCamera(i){
    follow=i===3
    if(follow){fitDetail();camera.updateProjectionMatrix();controls.update();update();return}
    controls.setPose(V([0,.2,0]),V([[.87,.33,1],[1,0,0],[0,0,1],null,[-.54,.24,1]][i]))
    fitDetail();camera.updateProjectionMatrix();controls.update();update()
  },
  release(){follow=false},
  get beamData(){return beamData},
  set paths(next){paths={...next};autoFrame();refreshBeam();update()},
  get shotMarks(){return life.marks},
  sample(item){shot=item;if(beamView===3&&view===12){refreshBeam();render()}else update()},
  setFocusUp(id,v,reset){
    beamView=v;beamName=id
    if(reset){
      framing[12]=v===3?[[0,0,0],[.67,.22,1],9.8,6.3]:v===2?[[0,0,0],[1,0,0],6,6]:v===1?[[0,0,0],[.59,.14,1],9.8,6.3]:[[0,.05,0],[.39,.16,1],13.95,7.12]
      focus(12)
    }else refreshBeam()
    update()
  },
  get view(){return view}}
}
