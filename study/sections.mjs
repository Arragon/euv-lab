import {cal} from '../src/calibration.mjs'
import {initialHeight,effectiveRP} from '../src/controls.mjs'
import {plasmaScene} from './emission.mjs'
import {phaseTime,cloudAt} from '../src/pulses.mjs'
import {morphology} from '../src/evolution.mjs'
// Functional cutaways. Local layout units are independent between views.
// The interaction view alone uses one consistent scale for all positions.
import * as T from 'three'
import {reference} from '../src/model.mjs'
const V=(x,y,z)=>new T.Vector3(x,y,z),Y=V(0,1,0),X=V(1,0,0),Z=V(0,0,1)
const pi=Math.PI,ir=0xe75916,pp=0x008782
export function sections(scene){
 const laser=new T.Group(),delivery=new T.Group(),target=new T.Group()
 const roots=[laser,delivery,target];scene.add(...roots)
 let parent=laser
 const finish=(color,metalness=.18,roughness=.68)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
 const pale=finish(0xd1dae6),chrome=finish(0xf2f6ff,.88,.19),gray=finish(0xb8c6d7),dark=finish(0x8b9eb2),black=finish(0x62798e),glass=finish(0x5683a0,.57,.14),brass=finish(0x899eb4),copper=finish(0x99aabd),porcelain=finish(0xf0f4fa,.15,.39)
 function obj(g,m,p,n=Y){
   const o=new T.Mesh(g,m)
   if([glass,chrome,brass].includes(m))o.userData.role="optic"
   o.position.copy(p);o.quaternion.setFromUnitVectors(Y,n.clone().normalize());parent.add(o);return o
 }
 function box(x,y,z,a,b,c,m){return obj(new T.BoxGeometry(a,b,c),m,V(x,y,z))}
 function cyl(p,r,l,m,n=X){return obj(new T.CylinderGeometry(r,r,l,40),m,p,n)}
 function ring(p,r,d,m,n=X){return obj(new T.TorusGeometry(r,d,8,64).rotateX(-pi/2),m,p,n)}
 function run(a,b,r,m){return cyl(a.clone().lerp(b,.5),r,a.distanceTo(b),m,b.clone().sub(a))}
 function table(w,d){
   box(0,-.88,0,w,.12,d,pale)
 }
 function mount(x,z,h=0){
   cyl(V(x,(h-.81)/2,z),.069,h+.81,gray,Y)
 }
 function mirror(p,n,r=.39,split=false){
   mount(p.x,p.z,p.y)
   const d=n.clone().normalize()
   const point=l=>p.clone().addScaledVector(d,l)
   if(!split)cyl(point(-.1),r*1.14,.15,dark,n)
   cyl(point(-.025),r,.055,split?glass:chrome,n)
   ring(point(0),r,.029,split?brass:gray,n)
 }
 const tracks=[]
 function beam(a,b,color,r,energy,ratio=1,overlay=true){
   const m=new T.MeshBasicMaterial({color,transparent:true,opacity:.91,depthWrite:false,depthTest:!overlay})
   const t=obj(new T.CylinderGeometry(r*ratio,r,1,24,1,false),m,a)
   const place=(A,B)=>{
    const d=B.clone().sub(A)
    t.position.copy(A).lerp(B,.5);t.scale.y=d.length();t.quaternion.setFromUnitVectors(Y,d.normalize())
   }
   place(a,b);t.renderOrder=overlay?5:2;t.userData.beam=true
   tracks.push({t,energy})
   return {place,t}
 }
 const level=(name)=>r=>r[name]/reference[name]
 const mp=level('drive'),pl=level('ppMJ')
 // Common path MOPA. Dual seed sources feed an EOM and combine at the isolator.
 table(15.4,3.9)
 for(const k of [-1,1]){
   const z=k*1.02
   box(-6.56,-.19,z,1.8,1.08,1.12,pale)
   box(-6.56,.365,z,1.72,.08,1.04,dark)
   cyl(V(-5.63,0,z),.37,.28,dark);cyl(V(-5.46,0,z),.245,.14,brass)
   cyl(V(-5.38,0,z),.165,.04,black)
   mount(-4.97,z)
   box(-4.97,0,z,.36,.52,.47,glass)
   const turn=k>0?-4.72:-4.15
   mirror(V(turn,0,z),V(-1,0,-k),.24)
   if(k>0){
     mirror(V(turn,0,0),V(1,0,1),.23)
     beam(V(turn,0,0),V(-4.15,0,0),ir,.036,level('seedW'))
   }
   beam(V(-5.38,0,z),V(turn,0,z),k===1?ir:pp,.036,k===1?level('seedW'):r=>r.ppSeed/2)
   beam(V(turn,0,z),V(turn,0,0),k===1?ir:pp,.036,k===1?level('seedW'):r=>r.ppSeed/2)
 }
 // One seed bends to the common axis, the orthogonal input is transmitted.
 mirror(V(-4.15,0,0),V(1,0,-1),.26,true)
 for(let x of [-3.72,-3.24]){
   mount(x,0);cyl(V(x,0,0),.38,.26,black);ring(V(x+.132,0,0),.294,.05,brass)
   cyl(V(x,.41,0),.085,.12,chrome,Y)
 }
 box(-3.48,-.48,.86,.67,.49,.53,dark);cyl(V(-3.48,-.194,.86),.18,.1,copper,Y)
 for(const k of [-1,1])cyl(V(-2.55+k*.39,0,0),.51,.1,gray)
 cyl(V(-2.55,0,0),.43,.82,brass);mount(-2.55,0)
 beam(V(-4.15,0,0),V(-2.05,0,0),ir,.04,level('seedW'))
 // PP is drawn along the shared axis when it is the only live seed.
 beam(V(-4.15,0,0),V(7.86,0,0),pp,.033,r=>!r.seedW?r.ppAmp/reference.ppAmp:0)
 const amps=[]
 for(let j=0;j<4;j++){
   const x=-1.12+j*2.12,R=.49+j*.06
   box(x,-.59,0,1.51,.43,2.15,gray)
   box(x,.10,-.87,1.46,1.02,.38,dark)
   for(let k of [-1,1]){
    cyl(V(x+k*.73,0,0),R+.14,.16,pale)
    cyl(V(x+k*.85,0,0),R-.085,.115,dark)
    ring(V(x+k*.91,0,0),R-.21,.04,brass)
   }
   // Half-shell reveals paired electrodes and the discharge volume.
   obj(new T.CylinderGeometry(R,R,1.38,48,1,true,pi*.53,pi*.94),gray,V(x,0,0),X)
   for(const k of [-1,1])box(x,k*R*.64,0,1.3,.095,R*1.24,brass)
   const tube=cyl(V(x,0,0),R*.48,1.36,glass.clone());tube.userData.role='optic';amps.push(tube)
   beam(V(x-1.06,0,0),V(x+1.06,0,0),ir,.03+.013*j,level(['pa1','pa2','pa3','ampW'][j]))
 }
 mirror(V(6.73,0,0),V(-1,0,-1),.37,true)
 cyl(V(6.73,0,-1.25),.34,.58,black,Z);ring(V(6.73,0,-.95),.27,.032,brass,Z);mount(6.73,-1.25)
 beam(V(6.3,0,0),V(7.86,0,0),ir,.07,level('ampW'))
 beam(V(6.73,0,0),V(6.73,0,-.95),ir,.018,level('ampW'))
 // Transport view, folds followed by a reflective beam expander. In the FFA
 // PP transmits D1/D2 directly. MP reflects through a two-mirror detour.
 parent=delivery;table(15.4,4.4)
 const path=[V(-7.72,0,.72),V(-6.58,0,.72),V(-6.58,1.42,.72),V(-4.99,1.42,.72),V(-4.99,0,.72),V(-3.21,0,.72),V(-2.1,0,-.88),V(.02,0,-.88),V(.02,0,.99),V(2.52,0,.99),V(2.52,0,-.88),V(4.22,0,-.88)]
 for(let i=1;i<path.length-1;i++){
   const p=path[i],n=path[i-1].clone().sub(p).normalize().add(path[i+1].clone().sub(p).normalize())
   mirror(p,n,i===6?.61:i>=7?.51:.37,i===7||i===10)
 }
 for(let j of [5,6]){
   const p=path[j],n=path[j-1].clone().sub(p).normalize().add(path[j+1].clone().sub(p).normalize()).normalize()
   ring(p,j===5?.37:.61,.038,brass,n)
 }
 const aperture=ring(V(-4.04,0,.72),.4,.046,brass);mount(-4.04,.72)
 for(const x of [-6.58,-4.99]){
   for(const z of [.29,1.15])cyl(V(x-.22,.49,z),.067,2.49,gray,Y)
   box(x-.22,1.69,.72,.21,.1,1.16,pale)
 }
 const expanded=[]
 for(let i=1;i<path.length;i++){
   const energy=i<=4?level('ampW'):mp
   const b=beam(path[i-1],path[i],ir,i<=6?.049:.1225,energy,i===6?2.5:1)
   if(i<8)beam(path[i-1],path[i],pp,.035,r=>!r.seedW?r.ppAmp/reference.ppAmp:0)
   if(i>=6)expanded.push(b)
 }
 beam(path[7].clone().add(V(0,.1,0)),path[10].clone().add(V(0,.1,0)),pp,.048,pl)
 mount(4.22,-.88);ring(path[11],.49,.085,dark)
 const final=beam(path[11],V(7,0,-.88),ir,.12,mp,.16)
 const pre=beam(path[11],V(7,.4,-.88),pp,.05,pl,.3)
 const dot=cyl(V(7,0,-.88),.29,.045,chrome)
 // Stroboscopic view at a common micrometre scale. No temporal interpolation
 // of CE or dose. The slider selects the stage to observe within a shot.
 parent=target
 const corona=plasmaScene(target)
 const K=.0125
 const bead=obj(new T.SphereGeometry(1,64,36),finish(0xadc5d9,.84,.16),V(0,0,0))
 const edge=ring(V(0,0,0),1,.025,finish(0x6487a7))
 const liquid=new T.Group();target.add(liquid)
 const tin=finish(0x5b819d,.28,.36)
 const spokes=Array.from({length:28},(_,i)=>{
   const thread=new T.Mesh(new T.CylinderGeometry(.38,1,1,8),tin)
   const drop=new T.Mesh(new T.SphereGeometry(1,14,10),tin)
   const a=2*pi*(i+.15*Math.sin(i*35))/28
   liquid.add(thread,drop)
   return {thread,drop,dir:V(0,Math.sin(a),Math.cos(a)),w:.78+.22*Math.cos(i*11.4)}
 })
 const film=cyl(V(0,0,0),1,1,finish(0x94b5cd,.22,.51),X)
 const filmAxis=new T.Quaternion().setFromUnitVectors(Y,X)
 const far=V(-7,0,0),origin=V(0,0,0)
 const ppRay=beam(far,origin,pp,1,pl,.60,false)
 const rp=0x714cb2
 const rpRay=beam(far,origin,rp,1,()=>0,.60,false)
 const haze=[1,1.5,2].map(()=>obj(new T.SphereGeometry(1,48,32),new T.MeshBasicMaterial({color:0x7955c1,transparent:true,depthWrite:false}),origin))
 // Tag physical material separately from construction guides and optics.
 for(const o of [bead,film,edge,liquid])o.traverse(v=>{if(v.isMesh)v.userData.matter='tin'})
 for(const o of haze)o.userData.matter='mist'
 dot.userData.matter='tin'
 const overlay=color=>new T.MeshBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false})
 const axisDot=obj(new T.SphereGeometry(.049,20,14),overlay(ir),origin)
 const centroid=obj(new T.SphereGeometry(.033,18,12),overlay(0x0e2740),origin)
 const offset=run(origin,X,.011,overlay(0x4e677f))
 const guideAxis=run(origin,X,.009,overlay(ir))
 const centerRing=ring(origin,.075,.011,overlay(0x21639c),X)
 ;[offset,guideAxis,centerRing,axisDot,centroid].forEach((v,i)=>v.renderOrder=9+i)
 const mpRay=beam(far,origin,ir,1,mp,.57,false)
 const laserRim=ring(origin,1,.013,new T.MeshBasicMaterial({color:ir,transparent:true,depthTest:false}),X)
 laserRim.renderOrder=8;laserRim.userData.beam=true
 guideAxis.userData.beam=true
 const normal=new T.ArrowHelper(X,V(0,0,0),1,0x075ea8,.16,.1)
 target.add(normal)
 const floor=new T.GridHelper(12.5,20,0x9aafc6,0xb9c9db)
 floor.position.y=-3.18;floor.material.transparent=true;floor.material.opacity=.36;target.add(floor)
 const guide=run(V(0,-5,0),V(0,5,0),.009,gray)
 const trails=Array.from({length:15},()=>obj(new T.SphereGeometry(.026,8,8),gray,V(0,0,0)))
 let on=true,phase=3,ghost=false
 function set(p,r){
   corona(p,r,phase,on)
   const reading={...r,ppSeed:p.ppSeed}
   for(const {t,energy} of tracks){
     const k=energy(reading)
     t.visible=on&&k>0;t.material.opacity=Math.min(.96,Math.sqrt(k)*.92)
   }
   amps.forEach((o,j)=>o.material.color.setHex(0x37485a).lerp(new T.Color(0x71afca),Math.min(1,p['g'+(j+1)]/110*(p.seed>0?1:.15))))

   // Ring geometry has a local Y normal prior to rotation.
   aperture.scale.set(p.aperture/32,1,p.aperture/32)
   expanded.forEach((b,j)=>{b.t.scale.x=b.t.scale.z=p.expand/2.5})
   const mpos=V(7,r.by*.0025,-.88-r.bx*.0025)
   const ppos=V(7,.35+(r.ppDy-cal['drop.speed']/1000*p.trigger)*.0025,-.88-(p.err+r.ppDx)*.0025)
   final.place(path[11],mpos);pre.place(path[11],ppos)
   final.t.scale.x=final.t.scale.z=p.expand/2.5
   dot.position.set(7,r.ty*.0025,-.88-r.tx*.0025)
   dot.scale.x=dot.scale.z=Math.min(2,r.radius/reference.radius)
   const t=phaseTime(p,phase),f=p.delay?t/p.delay:0
   const shape=morphology(p.tin,r.expansion,t),R=shape.radius,s=shape.thickness
   const state=cloudAt(p,r,t,shape)
   const start=V(-70*K,(initialHeight(p)-cal['drop.speed']/1000*p.trigger)*K,-p.err*K)
   const center=start.clone().add(V(r.uz*t*K,((r.uy-cal['drop.speed'])*t+Math.max(0,1-phase)*14)*K,-r.ux*t*K))
   const norm=V(r.uz,r.uy,-r.ux)
   if(norm.lengthSq()<1e-8)norm.copy(X)
   bead.quaternion.setFromUnitVectors(X,norm.normalize())
   normal.visible=phase>=1&&phase<4&&r.expansion>0&&on
   normal.position.copy(center);normal.setDirection(norm);normal.setLength(.5+Math.min(1.5,r.uz/40),.17,.105)
   const alive=phase<4||!r.plasma
   bead.position.copy(center);bead.scale.set(((1-shape.flat)*p.tin/2+shape.flat*Math.min(p.tin/2,Math.max(.65,s*.5)))*K,R*K,R*K)
   bead.visible=alive&&shape.flat<.8
   film.visible=alive&&!bead.visible
   film.position.copy(center);film.quaternion.copy(bead.quaternion).multiply(filmAxis)
   film.scale.set(R*K,Math.max(1.25,state.coreThickness)*K,R*K)
   const alpha=(ghost?.42:1)*(1-.75*state.cloudMass/shape.sheet)
   if(film.material.transparent!==(alpha<1)){film.material.transparent=alpha<1;film.material.needsUpdate=true}
   film.material.opacity=alpha
   haze.forEach((o,i)=>{
     o.visible=alive&&state.cloudMass>0
     o.position.set((state.cloudZ-70)*K,state.cloudY*K,-state.cloudX*K)
     o.scale.set(state.cloudDepth,state.cloudSigma,state.cloudSigma).multiplyScalar(K*(1+.5*i))
     o.material.opacity=Math.min(1,state.columnUM/.17)*[.32,.19,.095][i]
   })
   edge.position.copy(center);edge.quaternion.copy(film.quaternion)
   const e=shape.rimDiameter*K/2
   if(edge.userData.thickness!==e||edge.userData.radius!==R){
     edge.geometry.dispose()
     edge.geometry=new T.TorusGeometry(R*K,Math.max(.001,e),10,96).rotateX(-pi/2)
     edge.userData.thickness=e
     edge.userData.radius=R
   }
   edge.visible=alive&&shape.rim>0
   liquid.position.copy(center);liquid.quaternion.copy(bead.quaternion)
   spokes.forEach(({thread,drop,dir,w},i)=>{
    const ll=K*R*w*Math.sqrt(shape.ligaments)*.43
    thread.quaternion.setFromUnitVectors(Y,dir)
    thread.position.copy(dir).multiplyScalar(K*R+ll*.5)
    const lrad=K*Math.min(1.3,Math.sqrt(shape.ligaments*p.tin**3/(6*28*Math.max(.01,ll/K))))*w
    thread.scale.set(lrad,ll,lrad);thread.visible=alive&&ll>.002
    drop.visible=alive&&shape.fragments>0&&i<Math.min(28,Math.ceil(28*Math.sqrt(shape.fragments*2)))
    drop.position.copy(dir).multiplyScalar(K*R+ll+K*R*(.07+shape.fragments*(1+w*1.2)))
    drop.scale.setScalar(K*w*(1.45+2.2*Math.sqrt(shape.fragments)))
   })
   guide.position.x=start.x;guide.position.z=start.z
   trails.forEach((o,i)=>{o.visible=phase<5&&f>0&&i/15<f;o.position.copy(start).addScaledVector(V(r.uz,r.uy-cal['drop.speed'],-r.ux),K*p.delay*i/15)})
   const preStage=phase<2,rare=p.rp&&phase>=2.5&&phase<3
   const spotPoint=(z,x,y,q)=>V(z*K,(y+r[q+'SlopeY']*.001*r[q+'Depth'])*K,-(x+r[q+'SlopeX']*.001*r[q+'Depth'])*K)
   const mpPoint=spotPoint(r.advance-70+r.mpDepth,r.bx,r.by,'mp')
   const ppPoint=V(start.x+r.ppSurface*K,start.y+(r.ppDy+.001*r.ppSlopeY*r.ppSurface)*K,start.z-(r.ppDx+.001*r.ppSlopeX*r.ppSurface)*K)
   const rpPoint=spotPoint(r.uz*r.rpTime-70+r.rpDepth,r.rpBx,r.rpBy,"rp")
   const pulse=preStage?ppRay:rare?rpRay:mpRay
   ppRay.t.visible=on&&phase>=1&&phase<1.22&&r.ppMJ>0
   rpRay.t.visible=on&&rare&&r.rpValid&&effectiveRP(p,r)>0&&phase<2.65
   mpRay.t.visible=on&&phase>=3&&phase<4&&r.drive>0
   const spot=preStage?ppPoint:rare?rpPoint:mpPoint,size=(preStage?r.ppSpot:rare?r.rpSpot:r.waist)*K
   const hue=preStage?pp:rare?rp:ir
   const id=preStage?'pp':rare?'rp':'mp',dzIn=-7-spot.x
   const startRay=V(-7,spot.y+dzIn*r[id+'SlopeY']*.001,spot.z-dzIn*r[id+'SlopeX']*.001)
   pulse.place(startRay,spot)
   pulse.t.scale.x=pulse.t.scale.z=size/((preStage||rare) ? .6 : .57)
   pulse.t.material.opacity=rare?.18*Math.min(1,Math.sqrt(effectiveRP(p,r)/4)):.145
   laserRim.visible=pulse.t.visible;laserRim.position.copy(spot);laserRim.scale.setScalar(size)
   laserRim.material.color.setHex(hue)
   const pivot=preStage?start:rare?V((r.uz*r.rpTime-70)*K,r.rpTy*K,-r.rpTx*K):center
   axisDot.position.copy(spot);axisDot.material.color.setHex(hue)
   centerRing.position.copy(pivot)
   const link=(o,a,b)=>{
     const dir=b.clone().sub(a)
     o.position.copy(a).lerp(b,.5);o.scale.y=dir.length()
     o.quaternion.setFromUnitVectors(Y,dir.normalize())
   }
   link(offset,pivot,spot);link(guideAxis,startRay,spot)
   guideAxis.material.color.setHex(hue);guideAxis.material.opacity=.85
   const mx=preStage?r.ppCx:rare?r.rpCx:r.sx-r.tx
   const my=preStage?r.ppCy:rare?r.rpCy:r.sy-r.ty
   const dz=preStage?-Math.sqrt(Math.max(0,(p.tin/2)**2-mx**2-my**2)):
     (mx*Math.cos(r.azimuth)+my*Math.sin(r.azimuth))*Math.tan(r.tiltDeg*pi/180)
   centroid.position.copy(pivot).add(V(dz*K,my*K,-mx*K))
   offset.visible=axisDot.visible=guideAxis.visible=centerRing.visible=pulse.t.visible
   centroid.visible=pulse.t.visible&&!!(preStage?r.ppCaptured:rare?r.rpCaptured:r.plasma)
   guide.visible=phase<4&&floor.visible
   return {R,center:center.toArray(),spot:spot.toArray()}
 }
 function select(view){roots.forEach((o,i)=>o.visible=[7,8,10][i]===view)}
 return {select,set,roots,set mode(v){
    ghost=v==='ghost'
    floor.visible=v!=='minimal'
    guide.visible=v!=='minimal'
    film.material.transparent=v==='ghost';film.material.opacity=v==='ghost'?.42:1
    bead.material.transparent=v==='ghost';bead.material.opacity=v==='ghost'?.5:1
    film.material.needsUpdate=bead.material.needsUpdate=true
   },set phase(v){phase=v},set light(v){on=v}}
}
