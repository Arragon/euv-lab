import {calibrationRevision} from '../src/calibration.mjs'
import * as T from 'three'
import {setups} from '../src/metrology.mjs'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const colours={SCAM:'#007568',PCAM:'#165fa9',EPD:'#935419'}
export const portsFor=id=>[...setups.schupp.slice(0,2),...setups.cymer.slice(0,2),...setups[id].filter(a=>a.kind==='EPD')]
export const isProbeView=view=>[-1,3,6,9,10,12].includes(view)
export function sensorRig(scene,canvas){
 const root=new T.Group()
 scene.add(root)
 const tags=document.createElement('div')
 tags.id='livePorts';canvas.after(tags)
 let revision,layout,items=[],active='',micro=false
 let options={lines:true,labels:true,hidden:new Set()}
 function emit(id){canvas.dispatchEvent(new CustomEvent('pickprobe',{detail:id}))}
 function select(id){
   active=id
   for(const a of items){
     const on=id===a.p.id
     a.line.classList.toggle('selected',on)
     a.tag.setAttribute('aria-pressed',on)
     a.shell.children[0].material.color.set(on?0x448bcc:0x9aabbe)
   }
 }
 function setup(id){
  if(layout===id&&revision===calibrationRevision)return
  revision=calibrationRevision
  layout=id;root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  root.clear();tags.replaceChildren()
  items=portsFor(id).map(p=>{
    const [x,y,z]=p.n,d=V(z,y,-x)
    const shell=new T.Group();root.add(shell)
    shell.quaternion.setFromUnitVectors(V(0,1,0),d)
    const radius=p.kind==='EPD'?.029:.039,col=colours[p.kind]
    const tube=(u,len,R,c)=>{
      const o=new T.Mesh(new T.CylinderGeometry(R,R,len,20),new T.MeshStandardMaterial({color:c,metalness:.24,roughness:.5}))
      o.position.y=u;o.userData.port=p.id;shell.add(o)
    }
    tube(.94,.132,radius,0x96a9bc);tube(.875,.026,radius*1.08,col);tube(.858,.01,radius*.76,0x10283e)
    const tag=document.createElement('button')
    tag.className='probeLabel';tag.style.color=col;tag.textContent=p.id;tag.dataset.probe=p.id
    tag.title=p.kind+' '+p.id+' · θ '+p.theta+'° · φ '+((p.phi+90)%360)+'° · 组合视线，距离示意'
    tag.setAttribute('aria-label',p.kind+' '+p.id+' 观测方向')
    tag.onclick=()=>emit(p.id)
    const lead=document.createElement('i'),line=document.createElement('i')
    lead.className='probeLead';line.className='probeLine';line.dataset.sight=p.id
    line.style.color=lead.style.color=col
    tags.append(line,lead,tag)
    return {p,d,tag,line,lead,shell}
  })
  select(active)
 }
 setup('cymer')
 let centre,observing=false,chamber=false
 function update(view,mode,beam,focus,project,pose,tin,looking){
   if(revision!==calibrationRevision)setup(layout)
   observing=looking;chamber=view===9
   micro=[6,10,12].includes(view)
   const bare=mode==='minimal'||mode==='pure'
   const present=isProbeView(view)&&(view!==12||!!beam?.valid)
   // Real housings only belong in assembly views and the existing timeline rig.
   // A hidden housing cannot intercept picking. Annotation geometry is separate.
   root.visible=present&&!observing&&!bare&&(options.labels||options.lines)&&(!micro||view===12&&focus===3)
   tags.hidden=!present||!(options.labels||options.lines)
   if(!present)return
   const pivot=view===12?beam.center:view===10?V(...pose.center):tin
   root.position.copy(pivot);root.scale.setScalar(micro?2.03:1.9)
   centre=project(pivot.toArray())
   const [cx,cy]=centre,w=canvas.clientWidth,h=canvas.clientHeight
   for(const a of items){
     const {shell,d,p}=a
     const enabled=!options.hidden.has(p.id)
     const title=view===12?p.kind+' '+p.id+' · 点击切换观察视角，再点返回':p.kind+' '+p.id+' 观测方向'
     if(a.tag.getAttribute('aria-label')!==title){
       a.tag.setAttribute('aria-label',title)
       a.tag.title=title+' · θ '+p.theta+'° · φ '+((p.phi+90)%360)+'° · 组合视线，距离示意'
     }
     shell.visible=enabled
     a.enabled=enabled
     // Apply the same axial compression as FocusUp overview before projection.
     const dir=d.clone()
     if(view===12)dir.x/=beam.ratio
     const [x,y]=project(pivot.clone().addScaledVector(dir,root.scale.x).toArray())
     const dx=x-cx,dy=y-cy,L=Math.hypot(dx,dy)
     // A sightline parallel to the camera projects to a point, never a made-up ray.
     const pole=L<.5
     const R=pole?0:micro||bare?1/Math.hypot(dx/(w*(chamber?.245:.337)),dy/(h*.306)):p.distance/400
     const scale=micro?Math.min(1.2,Math.max(.014,Math.min(w,h)/Math.max(1,L)*.35)):1
     shell.visible=enabled&&!pole
     shell.scale.setScalar(scale)
     shell.position.copy(d).multiplyScalar((R-scale)*.94)
     const u=root.visible?R*.94:R
     a.x=cx+dx*u;a.y=cy+dy*u;a.pole=pole
   }
 }
 function segment(el,x,y,X,Y){
   el.style.left=x+'px';el.style.top=y+'px'
   el.style.width=Math.hypot(X-x,Y-y)+'px'
   el.style.transform='rotate('+Math.atan2(Y-y,X-x)+'rad)'
 }
 function labels(){
  if(tags.hidden)return
  const w=canvas.clientWidth,h=canvas.clientHeight,placed=[]
  const [cx,cy]=centre
  for(const {tag,lead,line,x,y,pole,enabled} of items){
   const dx=x-cx,dy=y-cy,L=Math.hypot(dx,dy)
   const off=!enabled||(!observing&&(x<0||x>w||y<0||y>h))
   line.hidden=off||!options.lines
   if(!line.hidden){
    const pad=pole?0:Math.min(.15,12/L)
    if(pole){
      // The projected length vanishes. Use a real circular marker centred
      // at the pole instead of a zero-width line with a pseudo element.
      Object.assign(line.style,{left:(cx-5)+'px',top:(cy-5)+'px',width:'10px',transform:'none'})
    }else segment(line,cx+dx*pad,cy+dy*pad,x,y)
    line.classList.toggle('pole',pole)
   }
   tag.hidden=off||!options.labels;lead.hidden=tag.hidden||!options.lines
   if(tag.hidden)continue
   if(observing){
     // Keep all selectable channels in a stable strip even when the
     // selected line of sight projects to a point or leaves the viewport.
     const k=items.findIndex(a=>a.tag===tag)
     tag.style.left=(w-(w<800?86:120)+36*(k%2))+'px'
     tag.style.top=(Math.max(95,Math.min(h/2-56,h*.34))+Math.floor(k/2)*30)+'px'
     lead.hidden=true
     continue
   }
   const a=Math.atan2(dy,dx)
   let best=Infinity,tx,ty
   for(let k=0;k<5;k++)for(const angle of [0,.65,-.65,1.35,-1.35,2,-2,Math.PI]){
    const r=(micro?22:25)+k*25
    const X=Math.max(21,Math.min(w-21,x+r*Math.cos(a+angle)))
    const Y=Math.max(w<760?96:68,Math.min(h-64,y+r*Math.sin(a+angle)))
    const n=placed.filter(([px,py])=>Math.abs(px-X)<35&&Math.abs(py-Y)<25).length
    const blocked=chamber&&(X<.205*w||X>.795*w||Math.abs(X-w*.297)<44&&Math.abs(Y-h*.5)<80)
    const score=n*2000+(blocked?1000:0)+Math.abs(Math.hypot(X-x,Y-y)-22)+Math.abs(angle)*4+
      (X<143&&Y<145?800:0)+(micro&&Math.hypot(X-cx,Y-cy)<54?450:0)
    if(score<best){tx=X;ty=Y;best=score}
   }
   placed.push([tx,ty])
   tag.style.left=tx+'px';tag.style.top=ty+'px'
   if(!lead.hidden)segment(lead,x,y,tx,ty)
  }
 }
 function pick(ray){
   if(!root.visible)return false
   const hit=ray.intersectObjects(items.filter(a=>a.shell.visible).map(a=>a.shell),true)[0]
   if(!hit)return false
   emit(hit.object.userData.port);return true
 }
 return {setup,update,labels,select,pick,configure(v){options=v}}
}
