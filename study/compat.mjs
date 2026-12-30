// A software projection of the same scene graph for browsers with WebGL 2
// disabled. Outlines are approximate (convex hulls, painter's depth order).
// The optics, controls, projected landmarks and simulation stay unchanged.
import {Matrix4,Vector3} from 'three'
export function compatibleRenderer(canvas){
 const ctx=canvas.getContext('2d')
 let ratio=1,w,h
 const v=new Vector3(),m=new Matrix4(),view=new Matrix4()
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 function hull(points){
  const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const edge=items=>{
    const a=[]
    for(const p of items){
     while(a.length>1&&cross(a.at(-2),a.at(-1),p)<=0)a.pop()
     a.push(p)
    }
    a.pop()
    return a
  }
  return edge(sorted).concat(edge(sorted.reverse()))
 }
 function render(scene,camera){
  camera.updateMatrixWorld();scene.updateMatrixWorld()
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  const list=[]
  scene.traverseVisible(o=>{
   const g=o.geometry?.attributes?.position,mat=Array.isArray(o.material)?o.material[0]:o.material
   if(!g||!mat?.visible||mat.opacity===0||(!o.isMesh&&!o.isLine&&!o.isPoints))return
   m.multiplyMatrices(view,o.matrixWorld)
   const pts=[]
   let depth=0
   // Prime sampling stride avoids aliasing with the azimuthal grid.
   const step=o.isLine||g.count<420?1:g.count<3000?7:17
   for(let i=0;i<g.count;i+=step){
    v.fromBufferAttribute(g,i).applyMatrix4(m)
    pts.push([(1+v.x)*w*.5,(1-v.y)*h*.5]);depth+=v.z
   }
   if(!pts.length)return
   list.push({o,mat,pts,depth:depth/pts.length})
  })
  list.sort((a,b)=>a.o.renderOrder-b.o.renderOrder||b.depth-a.depth)
  for(const {o,mat,pts} of list){
   if(o.userData.drawVolume){o.userData.drawVolume(ctx,view,w,h);continue}
   const col=mat.color?.getStyle()||'#96a6b5'
   ctx.globalAlpha=mat.opacity
   ctx.fillStyle=ctx.strokeStyle=col
   if(o.isPoints){for(const [x,y] of pts)ctx.fillRect(x,y,1.5,1.5);continue}
   const trace=o.isLine?pts:hull(pts)
   if(trace.length<2)continue
   ctx.beginPath();ctx.moveTo(...trace[0])
   for(let i=1;i<trace.length;i++)ctx.lineTo(...trace[i])
   if(o.isLine){
    ctx.setLineDash(mat.isLineDashedMaterial?[4,4]:[]);ctx.lineWidth=1.15;ctx.stroke()
   }else{
    ctx.closePath();ctx.fill()
    if(mat.opacity>.48){
     ctx.setLineDash([]);ctx.lineWidth=.7;ctx.strokeStyle='rgba(32,72,110,.65)';ctx.stroke()
    }
   }
  }
  ctx.globalAlpha=1
 }
 return {render,setPixelRatio(n){ratio=n},setSize(x,y){w=x;h=y;canvas.width=w*ratio;canvas.height=h*ratio}}
}
