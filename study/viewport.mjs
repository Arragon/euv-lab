import {targetPanel} from './target-view.mjs'
import {fusion} from './fusion.mjs'
import {regLayer} from './reg-bridge.mjs'
import {OrthographicCamera,Vector3} from 'three'
import {observation,ports} from '../src/observation.mjs'
import {axes,physical,viewpoint,gestures,radians} from './camera.mjs'
import {newCamera} from './viewport-state.mjs'
import {scale,world} from './view-renderer.mjs'
import {clamp} from './window-layout.mjs'

const fmt=v=>physical(v).map(n=>+n.toFixed(9)).join(',')
const options=[['free','自由视角'],['S1','SCAM S1'],['S2','SCAM S2'],['P1','PCAM P1'],['P2','PCAM P2']]
const names={x:'X',y:'Y',z:'Z'}
const white='#ffffffdf'
const colors={x:'#b63536',y:'#007163',z:'#125fab'}
function compass(c,basis,h){
 const x=33,y=h-31
 c.font='bold 10px Arial';c.textAlign='center';c.textBaseline='middle'
 for(const [id,v] of Object.entries(axes)){
  const dx=v.dot(basis.right),dy=-v.dot(basis.up)
  if(Math.hypot(dx,dy)<.19)continue
  c.strokeStyle=c.fillStyle=colors[id];c.lineWidth=1.5
  c.beginPath();c.moveTo(x,y);c.lineTo(x+17*dx,y+17*dy);c.stroke()
  c.fillText(names[id],x+24*dx,y+24*dy)
 }
}
function overlay(ctx,geometry,cam,w,h,show,basis){
 if(!geometry){if(show)compass(ctx,basis,h);return}
 const corners=geometry.corners.map(p=>world(p).project(cam)).map(v=>[(1+v.x)*w/2,(1-v.y)*h/2])
 if(show){
  const [[x,y],[x2],,[,y2]]=corners
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(x,y,x2-x,y2-y)
  ctx.fillStyle='#e5edf787';ctx.fill('evenodd')
  ctx.strokeStyle=geometry.port.kind==='SCAM'?'#128679':'#3276c5'
  ctx.lineWidth=1;ctx.strokeRect(x,y,x2-x,y2-y)
  ctx.setLineDash([3,5]);ctx.globalAlpha=.53
  ctx.beginPath();ctx.moveTo(x,(y+y2)/2);ctx.lineTo(x2,(y+y2)/2)
  ctx.moveTo((x+x2)/2,y);ctx.lineTo((x+x2)/2,y2);ctx.stroke()
  ctx.setLineDash([]);ctx.globalAlpha=1
  ctx.fillStyle=white;ctx.fillRect(5,5,71,18)
  ctx.fillStyle=ctx.strokeStyle;ctx.font='600 11px Arial';ctx.textAlign='left';ctx.textBaseline='middle'
  ctx.fillText('+u →   ↑ +v',9,14)
 }
 return corners.flat().map(n=>+n.toFixed(3)).join(',')
}
export function viewport(root,{read,paint,icon,onView,initial,id,duplicate,target}){
 const camera=new OrthographicCamera(-5,5,3,-3,.01,300)
 const controls=viewpoint(camera)
 const defaults=port=>target?{...newCamera(),tracking:false}:newCamera(port)
 let state=initial||defaults(),lastW=0,lastH=0,lastShot,lastStyle,lastPair,geometry,disposed=false
 const btn=(key,label,body)=>'<button data-cam="'+key+'" title="'+label+'" aria-label="'+label+'">'+body+'</button>'
 root.innerHTML='<div class="camBar"><select aria-label="三维观察方向">'+options.map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select>'+
  '<div class="camAxes">'+Object.keys(names).map(k=>btn(k,'沿 '+names[k]+' 轴观察，再点看反向',names[k])).join('')+'</div>'+
  '<span class="camLock">方向锁定</span>'+
  btn('light','显示当前视图的光路',icon('ray',15))+btn('settings',target?'打靶区视图设置':'视图设置与复制',icon('sliders',14))+'</div>'+
  '<div class="cameraSurface"><canvas tabindex="0" aria-label="独立三维视图 '+id.slice(1)+'"></canvas>'+
  '<div class="camTools">'+btn('minus','缩小',icon('minus',13))+btn('zoom','恢复 1 倍显示','1×')+btn('plus','放大',icon('plus',13))+btn('reset','当前机位复位',icon('reset',14))+'</div>'+
  '<div class="camScale"><span></span><i></i></div>'+
  '<div class="camOptions" hidden><label class="freeOpt"><input type="checkbox" data-track> 跟踪靶心</label><label><input type="checkbox" data-frame> <span></span></label>'+
  '<label class="freeOpt">绕轴旋转<select aria-label="绕轴旋转" data-axis><option value="free">自由</option><option value="x">X 轴</option><option value="y">Y 轴</option><option value="z">Z 轴</option></select></label>'+
  btn('duplicate','复制此视图',icon('popup',14)+'复制此视图')+'</div></div>'
 const el=s=>root.querySelector(s),canvas=el('canvas'),select=el('select'),menu=el('.camOptions')
 const button=k=>el('[data-cam='+k+']')
 const sensor=()=>state.port!=='free'
 const panel=target&&targetPanel(root,target,commit)
 function showMenu(on){
  menu.hidden=!on;button('settings').setAttribute('aria-expanded',on)
 }
 function updateUI(){
  const locked=sensor()
  root.classList.toggle('camFixed',locked)
  select.value=state.port
  el('[data-track]').checked=state.tracking
  el('[data-frame]').checked=state.frame
  el('.camOptions span').textContent=locked?'显示视场与坐标':'显示方向坐标'
  el('select[data-axis]').value=state.axis
  canvas.title=locked?'方向已锁定。拖动平移，滚轮缩放。选自由视角可旋转。':'拖动旋转，右键平移，滚轮缩放。X / Y / Z 回正。'
  button('light').setAttribute('aria-pressed',state.light)
  button('zoom').textContent=+state.mag.toFixed(2)+'×'
  for(const key in names)button(key).setAttribute('aria-pressed',controls.facing().slice(1)===key)
 }
 const zero=new Vector3()
 function base(){
  if(geometry)return world(geometry.origin)
  const {point,ns}=read().state
  if(state.tracking&&fusion.at(ns)&&fusion.mode==='source'&&fusion.data.f.scene){
   const [x,y,z]=fusion.data.f.scene.center
   return world([y,-x,z+70])
  }
  return state.tracking?world([point.x,point.y,point.z]):panel?panel.bounds(read()).center:zero
 }
 function applyPose(){
  const port=ports[state.port]
  controls.target.copy(base()).addScaledVector(new Vector3(...state.offset),scale)
  const d=port?world(port.n).normalize():new Vector3(...state.dir)
  camera.position.copy(controls.target).addScaledVector(d,34)
  camera.up.copy(port?world(port.v).normalize():new Vector3(...state.up))
  controls.lock=port?'free':state.axis
  controls.update()
 }
 function draw(force=false){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(disposed||!w||!h)return
  const info=read(),shot=info.state,pair=info.pair
  const style=[regLayer.rev,info.mode,info.inside,info.euv,globalThis.devicePixelRatio,fusion.mode,fusion.weight,panel&&JSON.stringify(panel.flags())].join()
  if(!force&&lastW===w&&lastH===h&&lastShot===shot&&lastStyle===style&&lastPair===pair)return
  lastW=w;lastH=h;lastShot=shot;lastStyle=style;lastPair=pair
  geometry=sensor()?observation(state.port,pair):null
  // Keep object space isotropic. Lock direction and the detector's v axis,
  // but allow the user to inspect another part of the field by panning.
  const fit=panel?Math.min(w*.93,h*.96)/panel.bounds(info).span:geometry?Math.min((w-20)/geometry.width,(h-26)/geometry.height):Math.min(w/610,h/406)
  const px=Math.max(.003,fit)*state.mag
  camera.zoom=state.mag
  camera.right=w*scale*state.mag/(2*px);camera.left=-camera.right
  camera.top=h*scale*state.mag/(2*px);camera.bottom=-camera.top
  camera.updateProjectionMatrix()
  applyPose()
  const ctx=paint(canvas,camera,state.light,{w,h},!!panel)
  const b=controls.basis()
  if(geometry){state.dir=b.direction.toArray();state.up=b.up.toArray()}
  panel?.draw(ctx,camera,b,w,h,px,info,state.light)
  const corners=overlay(ctx,geometry,camera,w,h,state.frame,b)
  const um=[.1,.2,.5,1,2,5,10,20,50,100,200,500,1000,2000].filter(n=>n*px<=64).at(-1)||.1
  el('.camScale span').textContent=um+' µm'
  el('.camScale i').style.width=um*px+'px'
  Object.assign(canvas.dataset,{port:state.port,direction:fmt(b.direction),up:fmt(b.up),right:fmt(b.right),pivot:fmt(controls.target.clone().divideScalar(scale)),
   tracking:sensor()?'sensor':state.tracking?'target':'fixed',mag:state.mag,pixelsPerUm:px,axis:controls.lock,
   span:geometry?[geometry.width,geometry.height].join(','):'',corners:corners||'',origin:geometry?.origin.join(',')||'',point:shot.xyz.join(','),radius:shot.shape.radius,beam:[shot.beam.dx,shot.beam.dy].join(',')})
  updateUI()
 }
 function commit(){
  draw(true);onView()
 }
 function capture(){
  const b=controls.basis()
  state.dir=b.direction.toArray();state.up=b.up.toArray()
  state.offset=controls.target.clone().sub(base()).divideScalar(scale).toArray().map(n=>clamp(n,-1e6,1e6))
  commit()
 }
 const zoom=amount=>{state.mag=clamp(state.mag*amount,.05,64);commit()}
 function reset(){
  state={...defaults(state.port),frame:state.frame,light:state.light}
  commit()
 }
 function align(k,negative){
  if(sensor())return
  controls.align(k,controls.snapSide(k,negative));capture()
 }
 function rotate(dx,dy,height,spin){
  if(sensor())controls.pan(dx,dy,lastW,lastH)
  else controls.drag(dx,dy,height,spin)
  capture()
 }
 const pan=(...args)=>{controls.pan(...args);capture()}
 // A secondary view owns only its camera. No gesture calls the global
 // observer, simulation seek or the controls of another surface.
 gestures(canvas,{controls:{get lock(){return controls.lock},drag:rotate,pan},zoom,targetLocked:false},()=>showMenu(false),()=>{})
 select.onchange=()=>{
  const next=select.value
  if(next==='free'){
   const b=controls.basis(),px=Number(canvas.dataset.pixelsPerUm)
   state={...newCamera(),dir:b.direction.toArray(),up:b.up.toArray(),light:state.light,frame:state.frame,
    mag:clamp(px/Math.min(lastW/610,lastH/406),.05,64)}
   geometry=null;capture()
  }else{
   state={...newCamera(next),light:state.light,frame:state.frame};commit()
  }
 }
 for(const k in names)button(k).onclick=e=>align(k,e.shiftKey)
 button('light').onclick=()=>{state.light=!state.light;commit()}
 button('settings').onclick=()=>showMenu(menu.hidden)
 button('minus').onclick=()=>zoom(.8);button('plus').onclick=()=>zoom(1.25)
 button('zoom').onclick=()=>{state.mag=1;commit()}
 button('reset').onclick=reset
 if(!target)button('duplicate').onclick=()=>{showMenu(false);duplicate(structuredClone(state))}
 el('select[data-axis]').onchange=e=>{state.axis=e.target.value;commit()}
 el('[data-frame]').onchange=e=>{state.frame=e.target.checked;commit()}
 el('[data-track]').onchange=e=>{state.tracking=e.target.checked;if(state.tracking){state.offset=[0,0,0];commit()}else capture()}
 const dismiss=e=>{if(!menu.hidden&&!menu.contains(e.target)&&!button('settings').contains(e.target))showMenu(false)}
 document.addEventListener('pointerdown',dismiss,true)
 canvas.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const k=e.key.toLowerCase()
  if(Object.hasOwn(names,k)&&!sensor())align(k,e.shiftKey)
  else if(k==='home')reset()
  else if(['+','-','='].includes(k))zoom(k==='-'?.8:1.25)
  else if(k==='t'&&!sensor())el('[data-track]').click()
  else if(k===' '){e.stopPropagation();document.querySelector('#timePlay').click()}
  else if(['[',']'].includes(k)&&!sensor()){controls.turn(radians(k==='['?-15:15));capture()}
  else if(k.startsWith('arrow')){
   const n=e.shiftKey?28:10
   rotate(k==='arrowleft'?-n:k==='arrowright'?n:0,k==='arrowup'?-n:k==='arrowdown'?n:0,lastH)
  }else return
  e.preventDefault()
 }
 showMenu(false)
 const ro=new ResizeObserver(()=>draw())
 ro.observe(canvas)
 return {draw,restore:v=>{if(v)state=structuredClone(v);panel?.set(v);draw(true)},view:()=>structuredClone(panel?{...state,...panel.flags()}:state),
  dispose(){disposed=true;ro.disconnect();document.removeEventListener('pointerdown',dismiss,true)}}
}
