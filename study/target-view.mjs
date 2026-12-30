// A second camera on the chamber model. All marker points remain in object µm
// until the last orthographic projection. Only the symbol sizes use pixels.
import {Vector3} from 'three'
import {chamberPulses,chamberScale} from './chamber-life.mjs'
import {sameBeam} from '../src/controls.mjs'
import {fusion} from './fusion.mjs'
import {scale} from './view-renderer.mjs'

const ids=['pp','rp','mp']
const ink={pp:'#00776e',rp:'#7440ad',mp:'#c74909'}
const number=(n,d=1)=>Math.abs(n)<.5*10**-d?'0':n.toFixed(d).replace('-','−')
const xyz=a=>a.map(v=>number(v)).join('  ')
const header='靶心 XYZ'
const up=new Vector3(0,1,0)
// Keep the hit at its projected position. Only the labels are separated.
function markNames(ctx,points,w,h){
 const visible=points.filter(({x,y})=>x>=0&&x<=w&&y>=0&&y<=h).sort((a,b)=>a.y-b.y)
 if(!visible.length||h<96)return
 const gap=20,edge=h-46
 let y=13
 for(const a of visible){
  a.ly=Math.max(y,a.y-8)
  y=a.ly+gap
 }
 for(let i=visible.length-1;i>=0;i--){
  const a=visible[i]
  a.ly=Math.min(a.ly,i===visible.length-1?edge:visible[i+1].ly-gap)
 }
 ctx.font='600 11px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
 for(const {x,y,ly,id} of visible){
  const sign=x>w-90?-1:1,tx=x+sign*Math.min(62,w*.18)
  const c=ink[id]
  line(ctx,[x+sign*6,y],[tx-sign*12,ly],c+'ad',1)
  ctx.fillStyle='#ffffffec';ctx.fillRect(tx-12,ly-7,24,14)
  ctx.fillStyle=c;ctx.fillText(id.toUpperCase(),tx,ly)
 }
}
const line=(ctx,a,b,color,width=1,dashes=[])=>{
 ctx.beginPath();ctx.setLineDash(dashes);ctx.strokeStyle=color;ctx.lineWidth=width
 ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.setLineDash([])
}
export function targetPanel(root,{layers,movie},commit){
 const bar=root.querySelector('.camBar'),surface=root.querySelector('.cameraSurface'),canvas=surface.querySelector('canvas')
 bar.querySelector('select').hidden=true
 bar.insertAdjacentHTML('afterbegin','<label><input type="checkbox" data-toggle-trail>轨迹</label><label><input type="checkbox" data-toggle-ghosts>残影</label>')
 root.querySelector('[data-cam=duplicate]').remove()
 root.classList.add('targetBody')
 canvas.setAttribute('aria-label','打靶区，拖动旋转，滚轮缩放，右键平移，Home 复位')
 const footer=document.createElement('div')
 footer.className='targetTable'
 footer.innerHTML='<div class="targetHead"><span>模型</span><button type="button" data-coords title="切换靶心与光轴落点坐标，单位为微米"></button><span class="otherXYZ"></span><span>直径 µm</span><span>倾角</span><span title="光轴在靶心横截面上的偏差">偏心 µm</span></div>'+
  ids.map(id=>'<button class="targetRow" data-impact="'+id+'" style="--pulse:'+ink[id]+'"><b>'+id.toUpperCase()+'</b><span class="posXYZ"></span><span class="otherXYZ posXYZ"></span><span></span><span></span><span></span></button>').join('')+
  '<div class="targetEmpty" hidden>源端单帧 · 切换到叠加查看模型残影</div>'
 root.append(footer)
 const rows=Array.from(footer.querySelectorAll('[data-impact]')),label=footer.querySelector('[data-coords]'),empty=footer.lastElementChild
 const trail=bar.querySelector('[data-toggle-trail]'),ghosts=bar.querySelector('[data-toggle-ghosts]')
 const key=document.createElement('div');key.className='targetKey'
 key.innerHTML='<span>● 相交</span><span>○ 偏出</span>'
 key.title='PP 取迎光球面，RP、MP 取靶片中面。空心表示中心光轴偏出靶面，仍可能有光束能量被截获。'
 root.closest('.measureWin').querySelector('.winMove time').before(key)
 let contacts=false,prior,events,extent,cache=''
 const flags=()=>({...layers.read(),contacts})
 function set(state){
  if(state){
   contacts=state.contacts
   layers.write(state)
  }
 }
 function switchPath(){
  layers.write({trail:trail.checked,ghosts:ghosts.checked});commit()
 }
 trail.onchange=ghosts.onchange=switchPath
 label.onclick=()=>{contacts=!contacts;commit()}
 for(const row of rows)row.onclick=()=>movie.jump(row.dataset.impact)
 function bounds(info){
  if(prior===info.r)return extent
  prior=info.r;events=chamberPulses(info.p,info.r);cache=''
  const low=new Vector3(Infinity,Infinity,Infinity),high=low.clone().negate()
  // Fit the entire shot once. The cursor, visibility toggles and hovering
  // never move the camera or change the scale of the comparison.
  for(const a of events)if(a){
   const R=a.radius
   low.min(a.target.clone().addScalar(-R));high.max(a.target.clone().addScalar(R))
   if(a.enabled){low.min(a.contact);high.max(a.contact)}
  }
  const center=low.clone().lerp(high,.5)
  const radius=Math.max(...events.filter(Boolean).map(a=>Math.max(center.distanceTo(a.target)+a.radius,a.enabled?center.distanceTo(a.contact):0)))
  extent={center:center.multiplyScalar(scale),span:Math.max(175,radius*2.30)}
  return extent
 }
 function table(shot,source){
  const stamp=[contacts,source].join()
  if(stamp!==cache){
   label.textContent=(contacts?'落点 XYZ':header)+' · µm ⇄'
   label.setAttribute('aria-pressed',contacts)
   label.disabled=source
   label.nextElementSibling.textContent=(contacts?header:'落点 XYZ')+' · µm'
   empty.hidden=!source
   footer.classList.toggle('sourceOnly',source)
   for(const [i,row] of rows.entries()){
    const a=events[i],enabled=!!a?.enabled
    row.disabled=!enabled||source
    row.dataset.inside=enabled?a.inside?'in':'out':'off'
    row.dataset.center=enabled?a.centerXYZ.join(','):''
    row.dataset.contact=enabled?a.contactXYZ.join(','):''
    row.dataset.tilt=enabled?a.tilt??'':''
    row.dataset.diameter=enabled?2*a.radius:''
    row.dataset.ns=enabled?a.t:''
    const fields=enabled?[number(2*a.radius),a.tilt==null?'—':number(a.tilt)+'°',number(a.offset)]:['—','—','—']
    fields.forEach((v,j)=>row.children[j+3].textContent=v)
    for(const index of [1,2]){
     const cell=row.children[index]
     if(!enabled){cell.textContent=index===1?(a?'无能量':'未触发'):'—';continue}
     const values=contacts===(index===1)?a.contactXYZ:a.centerXYZ
     cell.replaceChildren(...values.map(v=>{
      const part=document.createElement('span');part.textContent=number(v);return part
     }))
    }
    row.title=!enabled?row.children[1].textContent:a.id.toUpperCase()+' · PP '+(a.t?'+':'')+number(a.t,2)+' ns\n靶心 XYZ '+xyz(a.centerXYZ)+' µm\n'+
     (a.inside?'轴线交点':'轴外参考点')+' XYZ '+xyz(a.contactXYZ)+' µm\n'+
     (a.tilt==null?'近球形，无可辨认的靶面倾角':'倾角相对 +Z，取靶片中面')+(a.inside?'':'。光轴偏出不代表截获能量为零')
   }
   cache=stamp
  }
  for(const [i,b] of rows.entries()){
   const on=!!events[i]?.enabled&&Math.abs(shot.ns-events[i].t)<.0005
   if(b.getAttribute('aria-pressed')!==String(on))b.setAttribute('aria-pressed',on)
  }
 }
 function draw(ctx,camera,basis,w,h,px,info,localLight){
  const q=info.state,source=!!(fusion.at(q.ns)&&fusion.mode==='source'&&fusion.data.f.scene)
  const f=flags(),light=info.inside&&localLight&&!source
  trail.checked=f.trail;ghosts.checked=f.ghosts
  trail.disabled=ghosts.disabled=source
  const past=f.ghosts&&!source,showPath=f.trail&&!source
  const samples=events.filter(a=>a?.enabled&&(past||a.id===q.id))
  Object.assign(canvas.dataset,{trail:showPath,ghosts:past?samples.length:0,markers:light?samples.map(a=>a.id).join(' '):'',sourceOnly:source})
  key.style.visibility=!light||!samples.length?'hidden':''
  table(q,source)
  if(source)return
  const project=point=>{
   const p=point.clone().multiplyScalar(scale).project(camera)
   return [(1+p.x)*w/2,(1-p.y)*h/2]
  }
  ctx.save()
  if(showPath){
   const pp=events[0].target,mp=events[2].target
   line(ctx,project(pp.clone().addScaledVector(up,14)),project(pp),'#647f98',1.15,[4,3])
   line(ctx,project(pp),project(mp),'#536e88',1.35,[4,3])
   const mid=project(pp.clone().lerp(mp,.48)),end=project(mp)
   const length=Math.hypot(end[0]-mid[0],end[1]-mid[1])
   if(length>20){
    const u=(end[0]-mid[0])/length,v=(end[1]-mid[1])/length
    for(const sign of [1,-1])line(ctx,mid,[mid[0]-6*u+sign*3*v,mid[1]-6*v-sign*3*u],'#536e88',1.35)
   }
  }
  if(past)for(const a of samples){
   // Exact orthographic silhouette of the same tilted spheroid as the
   // live chamber tin. The projected normal is the minor-axis direction.
   const [x,y]=project(a.target),R=a.radius*px
   const angle=Math.atan2(-a.normal.dot(basis.up),a.normal.dot(basis.right))
   const z=a.normal.dot(basis.direction)
   const minor=px*Math.hypot(a.radius*z,a.depth*Math.sqrt(Math.max(0,1-z*z)))
   ctx.beginPath();ctx.ellipse(x,y,minor,R,angle,0,2*Math.PI)
   ctx.fillStyle=ink[a.id]+'16';ctx.fill()
   ctx.setLineDash(a.id==='rp'?[4,2]:[]);ctx.lineWidth=1.45;ctx.strokeStyle=ink[a.id];ctx.stroke()
   ctx.setLineDash([])
   line(ctx,[x-3,y],[x+3,y],ink[a.id],1.4);line(ctx,[x,y-3],[x,y+3],ink[a.id],1.4)
  }
  if(light){
   const points=[]
   const both=sameBeam(info.p)&&samples.includes(events[1])&&samples.includes(events[2])
   for(const a of samples){
    if(both&&a.id==='rp')continue
    const far=both&&a.id==='mp'&&events[1].contact.x>a.contact.x?events[1]:a
    const high=both&&a.id==='mp'?(q.id==='rp'?'rp':'mp'):a.id
    const end=project(far.contact),start=project(far.contact.clone().addScaledVector(a.direction,70-2.14/chamberScale-far.contact.x))
    if(Math.hypot(start[0]-end[0],start[1]-end[1])>1)line(ctx,start,end,ink[high],high===q.id?1.4:1)
   }
   for(const a of samples){
    const [x,y]=project(a.contact)
    const color=ink[a.id]
    points.push({x,y,id:a.id})
    if(past)line(ctx,project(a.target),[x,y],color,1,[2,2])
    ctx.beginPath()
    if(a.id==='rp'){ctx.moveTo(x-5,y);ctx.lineTo(x,y-5);ctx.lineTo(x+5,y);ctx.lineTo(x,y+5);ctx.closePath()}
    else ctx.arc(x,y,3.3,0,2*Math.PI)
    ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke()
    ctx.fillStyle=a.inside?color:'#ffffff';ctx.fill()
    ctx.lineWidth=1.4;ctx.strokeStyle=color;ctx.stroke()
   }
   markNames(ctx,points,w,h)
  }
  ctx.restore()
 }
 return {draw,flags,set,bounds}
}
