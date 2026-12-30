import {bindCalibration} from './calibration.mjs'
// All four cameras use a fixed object-space field. No automatic per-frame
// rescaling: a dark signal must remain dark. y increases upwards.
import {reference} from './model.mjs'
export const cameras=[
  ['激光焦斑','FFA',720,'µm','靶面主脉冲峰值强度。虚线圈为展开锡靶轮廓，十字线为标称轴。'],
  ['锡靶阴影','Shadow',480,'µm','沿主光轴观察预脉冲后的等效投影。短轴沿预光失准方向，暗区为锡，稀化时按局部残片和云柱量估计背光衰减，橙色标记为主光轴。边缘液丝和碎滴数量为示意，不参与能量积分。背光独立于主激光。'],
  ['EUV 源像','Plasma',720,'µm','带内发光分布的高斯矩近似。失靶时发光变弱，发光质心向受照一侧移动。'],
  ['IF 近场','IF',8,'mm','倒像与孔径截断后的等效辐照度。虚线为有效孔径，标称轴以外的光较易被截断。']
]
bindCalibration(c=>['laser','shadow','source','focus'].forEach((key,i)=>cameras[i][2]=c['camera.'+key]))
export function detector(i,p,r){
  const [, ,span,unit]=cameras[i]
  const [cx,cy,s,total]=[
    [r.bx,r.by,r.waist/2,r.intensity/reference.intensity],
    [r.tx,r.ty,0,1],
    [r.sx,r.sy,r.sourceSigma,(r.plasma/reference.plasma)*(reference.sourceSigma/r.sourceSigma)**2],
    [r.ix,r.iy,r.sigma,(r.beforeIF/reference.beforeIF)*(reference.sigma/r.sigma)**2]
  ][i]
  const cos=Math.cos(r.azimuth),sin=Math.sin(r.azimuth)
  function sample(x,y){
    const d2=(x-cx)**2+(y-cy)**2
    if(i===1){
      const a=((x-cx)*cos+(y-cy)*sin)*r.radius/r.minor,b=(y-cy)*cos-(x-cx)*sin
      const edge=Math.sqrt(a*a+b*b)-r.radius
      const cover=1/(1+Math.exp(edge/1.55))
      let light=.96-.9*cover
      if(r.cloudMass>0){
        const u=a*r.minor/r.radius,v=b
        const removed=r.patchDepth*Math.exp(-.5*(((u-r.patchU)/r.patchA)**2+((v-r.patchV)/r.patchB)**2))
        const column=r.columnUM*Math.exp(-.5*((x-r.cloudX)**2+(y-r.cloudY)**2)/r.cloudSigma**2)
        light=(.96-.9*cover*(1-removed))*Math.exp(-column/.45)
      }
      // Render an equivalent opaque rim with representative extrusions.
      // No change to the interception integral or its geometric boundary.
      if(edge<=0 || !r.flat || edge>r.radius*.87)return light
      const angle=Math.atan2(b,a),wave=16*angle+.36*Math.sin(5*angle)
      const gap=r.radius*Math.sin(wave/2)/8
      const length=r.radius*(.08+.54*r.ligaments)*(.8+.25*Math.sin(7*angle))
      const strand=Math.min(1,4*r.ligaments)*Math.exp(-gap*gap/3.6)/(1+Math.exp((edge-length)/1.1))
      const dist=r.radius*(.41+.17*Math.sin(9*angle))
      const satellite=Math.min(1,6*r.fragments)*Math.exp(-((edge-dist)**2+gap*gap)/10)
      return light*(1-.93*Math.max(strand,satellite)*Math.min(1,edge/2))
    }
    if(i===3 && (p.stop===0||x*x+y*y>(p.stop/2)**2))return 0
    return total*Math.exp(-.5*d2/s**2)
  }
  return {cx,cy,span,unit,s,total,sample}
}
export function imageData(i,p,r,nx,ny){
  const sensor=detector(i,p,r), pixels=new Float32Array(nx*ny)
  for(let y=0;y<ny;y++){
    const v=(ny/2-y-.5)*sensor.span/nx
    for(let x=0;x<nx;x++) pixels[y*nx+x]=sensor.sample((x+.5-nx/2)*sensor.span/nx,v)
  }
  return {pixels,...sensor}
}
