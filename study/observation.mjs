import {epdView} from './epd.mjs'
import {Vector3} from 'three'
import {observation,ports} from '../src/observation.mjs'
import {physical} from './camera.mjs'
const $=s=>document.querySelector(s)
const scene=([x,y,z])=>new Vector3(z,y,-x)
const direction=a=>physical(scene(a)).map((n,i)=>{
 if(Math.abs(n)<1e-8)return ''
 const c=Math.abs(n)
 return (n<0?'−':'+')+(c>.999999?'':c.toFixed(3))+'XYZ'[i]
}).join(' ')
const number=x=>(+x.toFixed(1)).toString()
const label=(el,s)=>{if(el.textContent!==s)el.textContent=s}
const point=(a,x,y)=>[a[0]+x,a[1]+y]
const path=points=>'M'+points.map(p=>p.join(',')).join('L')
const bounds=el=>{
 // Thumbnails use object-fit:contain. Ignore the letterbox, including on
 // short displays, when matching a pixel to the observation plane.
 const rect=el.getBoundingClientRect()
 const width=Math.min(rect.width,rect.height*el.width/el.height)
 const height=width*el.height/el.width
 return {x:rect.x+(rect.width-width)/2,y:rect.y+(rect.height-height)/2,width,height}
}

export function comparison({lab,movie,view,setView,pulse,meter,read,show,save}){
 const main=$('.scene'),space=$('#space'),box=$('#observer'),back=$('#leavePlane')
 const svg=$('#sightPlane'),info=$('#planeInfo'),rack=$('#planeRack')
 const blend=$('#blendPlane'),picture=$('#planePicture'),cursor=$('#planeProbe')
 const epd=epdView({lab,meter,read,show,save,reset,seek:t=>movie.go(t)})
 const pixel=document.createElement('i')
 pixel.id='mappedPixel';pixel.hidden=true
 let saved,id='',geometry,center,lastFit='',sample,transform,card
 const clear=()=>{cursor.hidden=pixel.hidden=true;sample=null}
 function reset(){
   lastFit='';center=null;clear()
   const {controls,camera}=lab()
   const port=epd.port(id)||ports[id],n=scene(port.n)
   controls.lock='free';controls.target.set(0,0,0)
   camera.position.copy(n).multiplyScalar(34)
   camera.up.copy(scene(port.v))
   controls.update()
 }
 function prepare(){
   const {controls,camera,beamData:beam}=lab()
   geometry=epd.port(id)?epd.geometry:observation(id,movie.pair)
   const {origin,width,height}=geometry,w=space.clientWidth,h=space.clientHeight
   const next=scene(origin).multiplyScalar(beam.scale)
   if(!center)controls.centerAt(next)
   else if(!next.equals(center))controls.centerAt(controls.target.clone().add(next).sub(center))
   center=next
   const stamp=[w,h,width,beam.scale].join(',')
   if(stamp!==lastFit){
     // Physical scale is isotropic in this lens. Reserve room for the
     // toolbars, the source readout and the stable channel selector.
     const toolbar=$('#fuCameraBar')
     const clearance=Math.max(65,toolbar.offsetTop+toolbar.offsetHeight+11)
     const fit=Math.min(Math.max(130,w-394)/width,Math.max(96,h-2*clearance)/height)
     camera.zoom=fit*(camera.right-camera.left)/(w*beam.scale)
     camera.updateProjectionMatrix()
     lastFit=stamp
   }
 }
 function draw(){
   if(!id||!geometry)return
   const {project,beamData:beam,controls}=lab()
   const {port,width,height,corners,shutter}=geometry
   const w=space.clientWidth,h=space.clientHeight
   const pts=corners.map(v=>project(scene(v).multiplyScalar(beam.scale).toArray()).slice(0,2))
   const [tl,tr,,bl]=pts
   // The orthographic projection of a plane is affine even after orbiting.
   const a=tr[0]-tl[0],b=tr[1]-tl[1],c=bl[0]-tl[0],d=bl[1]-tl[1],det=a*d-b*c
   const at=(i,j)=>point(tl,a*i+c*j,b*i+d*j)
   transform={a,b,c,d,tl,det,at}
   const u=Math.hypot(a,b),v=Math.hypot(c,d)
   const detector=port.kind==='EPD'
   const rim=path(detector?Array.from({length:120},(_,j)=>at(.5+.5*Math.cos(j*Math.PI/60),.5+.5*Math.sin(j*Math.PI/60))):pts)+'Z'
   $('#planeRim').setAttribute('d',rim)
   $('#planeShade').setAttribute('d','M0,0H'+w+'V'+h+'H0Z'+rim)
   $('#planeGrid').setAttribute('d',path([at(.5,0),at(.5,1)])+path([at(0,.5),at(1,.5)]))
   const axis=(el,x,y,len)=>{
     const ok=len>47&&Math.abs(det)>120
     el.style.display=ok?'':'none'
     if(!ok)return ''
     const dx=x/len,dy=y/len,L=Math.min(len*.36,56)
     const tip=point(bl,dx*L,dy*L)
     const sign=el.id==='uArrow'?-1:1
     el.setAttribute('x',tip[0]+dx*13+sign*dy*9)
     el.setAttribute('y',tip[1]+dy*13-sign*dx*9+4)
     return path([bl,tip,point(tip,-dx*7-dy*3,-dy*7+dx*3),tip,point(tip,-dx*7+dy*3,-dy*7-dx*3)])
   }
   $('#planeAxis').setAttribute('d',axis($('#uArrow'),a,b,u)+axis($('#vArrow'),-c,-d,v))
   const axisAligned=controls.basis().direction.dot(scene(port.n))>1-1e-8&&controls.basis().up.dot(scene(port.v))>1-1e-8
   const view=axisAligned?'物方正视':'观察面斜视'
   const source=shutter?($('#timeROI').checked?'跟靶':'固定')+($('#timeWide').checked?' · 宽视场':'')+' · '+shutter+' ns':
     '固定 PF · '+(movie.state.dt<=0?'无 MP 发光':$('#pcBand').value==='euv'?'带内投影':'宽带发光')
   label($('#planeTitle'),port.kind+' '+id+' · '+view)
   label($('#planeSize'),'视场 '+number(width)+' × '+number(height)+' µm')
   const image=card?.querySelector('canvas')
   const detached=image&&(Math.abs(Number(image.dataset.time)-movie.state.ns)>.0005||image.dataset.missing)
   label($('#planeLens'),detached?'相机与场景时刻不一致或缺测':source)
   label($('#planeBasis'),'u → '+direction(port.u)+'\nv ↑ '+direction(port.v))
   info.title='θ '+port.theta+'°（从 −Z 起算） · 物方正像，安装方位与视场为模拟值'
   const right=w<800?86:120
   rack.style.right=(right+21)+'px'
   rack.style.top=(Math.max(95,Math.min(h/2-56,h*.34))-15)+'px'
   rack.hidden=$('#livePorts').hidden||!$('#portNames').checked
   for(const [i,key] of ['S','P','E'].entries())rack.children[i].style.visibility=
     $('#livePorts [data-probe^='+key+']:not([hidden])')?'visible':'hidden'
   Object.assign(svg.dataset,{id,origin:geometry.origin.join(','),span:[width,height].join(','),corners:pts.flat().join(','),aligned:axisAligned})
   if(detector){picture.hidden=true;epd.draw({at,w,h,axisAligned});return}
   picture.hidden=!blend.checked||Math.abs(det)<1
   if(!picture.hidden){
     const src=shutter?image._source:image._radiance
     if(!src||detached){picture.hidden=true;clear();return}
     if(picture.width!==src.width||picture.height!==src.height){picture.width=src.width;picture.height=src.height}
     const ctx=picture.getContext('2d')
     if(shutter)ctx.drawImage(src,0,0)
     else ctx.putImageData(src,0,0)
     picture.style.transform='matrix('+[a/src.width,b/src.width,c/src.height,d/src.height,...tl].join(',')+')'
   }
   if(detached)clear();else if(sample)mark(...sample)
 }
 function mark(i,j){
   if(i<0||j<0||i>1||j>1||!Number.isFinite(i+j)){clear();return}
   sample=[i,j]
   const [x,y]=transform.at(i,j)
   const {width,height}=geometry
   const r=bounds(card.querySelector('canvas')),parent=card.getBoundingClientRect()
   cursor.style.left=x+'px';cursor.style.top=y+'px'
   cursor.dataset.read='u '+number((i-.5)*width)+'   v '+number((.5-j)*height)+' µm'
   pixel.style.left=(r.x-parent.x+i*r.width)+'px';pixel.style.top=(r.y-parent.y+j*r.height)+'px'
   cursor.hidden=pixel.hidden=false
 }
 function hover(e){
   if(!id)return
   if(!card||e.buttons||!transform){clear();return}
   const image=card.querySelector('canvas')
   if(image?.dataset.missing||Math.abs(Number(image?.dataset.time)-movie.state.ns)>.0005){clear();return}
   if(card.contains(e.target)){
     const r=bounds(card.querySelector('canvas'))
     mark((e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height)
   }else if(e.target===space){
     const {det,a,b,c,d,tl}=transform
     if(Math.abs(det)<1){clear();return}
     const r=space.getBoundingClientRect(),x=e.clientX-r.x-tl[0],y=e.clientY-r.y-tl[1]
     mark((d*x-c*y)/det,(a*y-b*x)/det)
   }else clear()
 }
 document.addEventListener('pointermove',hover,{passive:true})
 space.addEventListener('pointerleave',clear)
 $('#timePanel').addEventListener('pointerleave',clear)
 function leave(restore=true){
   if(!id)return
   const current=id
   clear();pixel.remove();card?.classList.remove('comparing');epd.choose('')
   main.classList.remove('observing')
   delete main.dataset.observer
   box.hidden=back.hidden=true
   id='';geometry=transform=null
   lab().beforePaint=null
   delete svg.dataset.id
   if(restore){
     if(saved.lens!==view())setView(saved.lens)
     lab().restoreView(saved.pose)
     lab().render()
     const b=$('[data-probe='+current+']')
     if(document.activeElement===document.body||box.contains(document.activeElement)||document.activeElement===back)
       (b?.offsetWidth?b:space).focus({preventScroll:true})
   }
   if(current.startsWith('E')){meter.pick('');$('#liveNote').textContent='模拟 · 组合视线'}
   saved=null
 }
 function choose(key,fromMP=false){
   if(!(ports[key]||epd.port(key))||lab()?.view!==12)return
   if(key===id){leave();return}
   if(!id){
     saved={lens:view(),pose:lab().saveView()}
     if(view()!==3){
       const mark=epd.port(key)?'euv':fromMP?'mp':pulse()
       setView(3);movie.jump(mark)
     }
     lab().lockTarget(false)
   }
   if(card)card.classList.remove('comparing')
   if(id.startsWith('E'))$('#liveNote').textContent='模拟 · 组合视线'
   id=key;epd.choose(key)
   main.classList.add('observing');main.dataset.observer=id
   box.hidden=back.hidden=false
   card=$('#timePanel [data-port='+id+']')
   if(card){card.classList.add('comparing');card.append(pixel)}
   lab().beforePaint=prepare
   reset();lab().render()
 }
 $('#pcBand').addEventListener('change',draw)
 blend.onchange=draw
 $('#alignPlane').onclick=reset
 back.onclick=()=>leave()
 document.addEventListener('keydown',e=>{
   if(!id||e.key!=='Escape'||e.defaultPrevented||$('dialog').open)return
   e.preventDefault();e.stopImmediatePropagation();leave()
 },true)
 return {choose,leave,draw,reset,epd,get id(){return id}}
}
