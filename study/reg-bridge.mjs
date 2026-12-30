import {Vector3} from 'three'
import {integrate} from './reg-field.mjs'
export const regLayer={
 enabled:false,mode:'native',detail:null,rev:0,
 at(t){return this.enabled&&this.detail?.vol&&Math.abs(t-this.detail.summary.t)<.0005&&this.detail.vol.spans[0]}
}
export const panels={DS:'SCAM 对比',DP:'PCAM 对比',DE:'EPD 对比',RESULT:'出口与形貌',TREND:'区间偏差',SHAPE:'双视图重建'}
const hosts=new Map()
let owner
export function bindPanels(api){
 owner=api
 for(const v of hosts.values())v.attach()
}
export function comparisonWindow(k,root,initial,persist){
 root.className='winBody regDock ui'
 let panel,view=initial
 const resize=new ResizeObserver(()=>panel?.draw())
 const widget={
  attach(){panel=owner.mount(k,root,view,persist);resize.observe(root)},
  draw(){},view:()=>panel?.view()??view,
  restore(v){view=v;panel?.restore(v)},
  dispose(){resize.disconnect();panel?.dispose();hosts.delete(k)}
 }
 hosts.set(k,widget)
 if(owner)widget.attach()
 return widget
}
// The renderer is orthographic. Project four PF points with the *actual*
// rendered object's transform and camera. No independently fitted overlay.
export function projectField(canvas,scene,camera,ctx){
 let obj
 if(regLayer.enabled&&regLayer.detail?.vol)scene.traverseVisible(o=>{if(o.userData.registered)obj=o})
 let overlay
 if(!ctx){
  overlay=document.getElementById('registeredField')
  if(!overlay&&obj){
   overlay=document.createElement('canvas');overlay.id='registeredField'
   overlay.setAttribute('aria-hidden','true')
   canvas.after(overlay)
  }
  if(overlay)overlay.hidden=!obj
 }
 canvas.dataset.reconstruction=obj?(regLayer.detail.summary.sc?'SCAM':'PCAM'):''
 if(!obj)return
 if(overlay){
  overlay.width=canvas.width;overlay.height=canvas.height
  ctx=overlay.getContext('2d')
 }
 const {width:w,height:h}=canvas,grid=regLayer.detail.vol,[x,y,z]=grid.center
 const base=new Vector3(z+70,-x,-y).sub(obj.userData.registered)
 const project=v=>{
  const p=v.applyMatrix4(obj.matrixWorld).project(camera)
  return [(1+p.x)*w*.5,(1-p.y)*h*.5]
 }
 const center=project(base.clone())
 const xyz=[[0,-1,0],[0,0,-1],[1,0,0]].map(d=>project(new Vector3(...d).multiplyScalar(grid.step).add(base)))
 const axes=center.map((v,j)=>xyz.map(p=>p[j]-v))
 const scale=Math.hypot(...axes[0])
 if(scale<=0)return
 const [right,down]=axes.map(a=>a.map(v=>v/scale))
 integrate(ctx,grid,regLayer.mode,...center,right,down,scale,true)
}
