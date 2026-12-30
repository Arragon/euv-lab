// Orthographic volume rendering shared by WebGL and the Canvas fallback.
// Each pixel integrates the actual 3-D field, in the current camera frame.
// Optical escape is already in the source term; using a second opacity law
// along the line of sight would double-count self-absorption.
import * as T from 'three'
import {plumeValue} from '../src/plume.mjs'
const depth=49
const cache=new WeakMap()

// Field components are kept separate to distinguish the density tail, hot
// plasma, 13.5 nm light and CO₂ deposition in a false-colour projection.
export function volumeData(field){
 if(cache.has(field))return cache.get(field)
 const {side,columns,point,frame,hMin,hMax}=field
 const voxels=new Float32Array(side*side*depth*4)
 const peak=[0,0,0,0],emission=new T.Vector3(),absorption=new T.Vector3()
 let se=0,sa=0
 for(let k=0;k<depth;k++){
   const h=hMin+k*(hMax-hMin)/(depth-1)
   for(let i=0;i<columns.length;i++){
     const c=columns[i]
     if(c.w<1e-5)continue
     const {density,broad,euv,absorb}=plumeValue(c,h)
     const j=(k*columns.length+i)*4
     // Fade out the outermost cells to avoid a visible integration boundary.
     const edge=Math.min(1,k/3,(depth-1-k)/6)
     voxels[j]=edge*density;voxels[j+1]=edge*broad;voxels[j+2]=edge*euv;voxels[j+3]=edge*absorb
     for(let a=0;a<4;a++)peak[a]=Math.max(peak[a],voxels[j+a])
     const z=h*frame.length
     emission.x+=euv*c.u;emission.y+=euv*c.v;emission.z+=euv*z;se+=euv
     absorption.x+=absorb*c.u;absorption.y+=absorb*c.v;absorption.z+=absorb*z;sa+=absorb
   }
 }
 const centroid=(v,total)=>point(...v.divideScalar(total||1).toArray())
 const data={voxels,peak,emission:centroid(emission,se),absorption:centroid(absorption,sa)}
 cache.set(field,data)
 return data
}

const det=(a,b)=>a.x*b.y-a.y*b.x
const sat=x=>Math.min(1,Math.max(0,x))
function project(ctx,m,field,data,showDensity){
 const {frame,side}=field,{voxels,peak}=data
 const e=m.elements,counts=[side,side,depth]
 const axes=counts.map((count,i)=>({
   x:e[i*4]/(count-1),y:e[i*4+1]/(count-1),n:count,
   stride:[4,4*side,4*side*side][i]
 }))
 // Traverse slices perpendicular to the largest component of the viewing
 // direction, to bound interpolation error even for near-grazing views.
 const areas=axes.map((a,i)=>Math.abs(det(a,axes[(i+1)%3])))
 const main=areas.indexOf(Math.max(...areas))
 const A=axes[main],B=axes[(main+1)%3],C=axes[(main+2)%3],d=det(A,B)
 const sx=Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8])
 const sy=Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9])
 const W=152,H=152
 if(ctx.canvas.width!==W||ctx.canvas.height!==H){ctx.canvas.width=W;ctx.canvas.height=H}
 const out=ctx.createImageData(W,H)
 const columns=new Float32Array(W*H*4)
 let maximum=0
 const da=-det(C,B)/d,db=-det(A,C)/d
 const displacement=Math.hypot(da,db,1)/9
 const heat=sat(Math.sqrt(frame.internalMJ/8)),light=sat(Math.sqrt(frame.euvMW/.45))
 const norms=peak.map(k=>displacement/(k||1))
 const x0=(C.n-1)*C.x/2,y0=(C.n-1)*C.y/2
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const u=x0+((x+.5)/W-.5)*sx,v=y0+(.5-(y+.5)/H)*sy
   let a=(u*B.y-v*B.x)/d+(A.n-1)/2,b=(v*A.x-u*A.y)/d+(B.n-1)/2
   let den=0,broad=0,euv=0,abs=0
   for(let k=0;k<C.n;k++,a+=da,b+=db){
     if(a<0||a>=A.n-1||b<0||b>=B.n-1)continue
     const i=Math.floor(a),j=Math.floor(b)
     const s=a-i,t=b-j
     const n=i*A.stride+j*B.stride+k*C.stride
     const p=n+A.stride,q=n+B.stride,r=p+B.stride
     const wn=(1-s)*(1-t),wp=s*(1-t),wq=(1-s)*t,wr=s*t
     den+=wn*voxels[n]+wp*voxels[p]+wq*voxels[q]+wr*voxels[r]
     broad+=wn*voxels[n+1]+wp*voxels[p+1]+wq*voxels[q+1]+wr*voxels[r+1]
     euv+=wn*voxels[n+2]+wp*voxels[p+2]+wq*voxels[q+2]+wr*voxels[r+2]
     abs+=wn*voxels[n+3]+wp*voxels[p+3]+wq*voxels[q+3]+wr*voxels[r+3]
   }
   den*=norms[0];broad*=norms[1];euv*=norms[2];abs*=norms[3]
   const o=(y*W+x)*4
   columns[o]=den;columns[o+1]=broad;columns[o+2]=euv;columns[o+3]=abs
   maximum=Math.max(maximum,euv)
 }
 // A half-maximum contour gives the projected in-band footprint a
 // quantitative boundary independent of viewing angle and colour scale.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const o=(y*W+x)*4
   const den=columns[o],broad=columns[o+1],euv=columns[o+2],abs=columns[o+3]
   const shade=1-Math.exp(-2.6*broad)
   const front=sat(1.9*abs)
   const fraction=euv/(maximum||1)
   const hot=sat(Math.pow(fraction,1.22)*1.7)*light
   const bright=sat((fraction-.5)*2)*light
   // Timeline keeps a separate density layer visible during cooling.
   // Do not amplify the EUV or total radiated power in the afterglow.
   const alpha=1-Math.exp(-heat*(.68*den+2.2*broad+abs)-light*euv-showDensity*.42*den)
   const slope=.5*Math.hypot(columns[o+6]-columns[o-2],columns[o+4*W+2]-columns[o-4*W+2])
   const contour=slope>0?sat(1-Math.abs(euv-maximum*.5)/slope)*light:0
   // Cool plume, indigo shoulders, cyan deposition sheet, warm in-band core.
   out.data[o]=(28+26*shade)*(1-hot)+hot*255
   out.data[o+1]=(160-105*shade+83*front)*(1-hot)+hot*(116+126*bright)+100*contour
   out.data[o+2]=(184+7*shade+19*front)*(1-hot)+hot*(47+150*bright)+145*contour
   out.data[o+3]=255*alpha
 }
 ctx.putImageData(out,0,0)
 return new T.Vector4(e[12]-sx/2,e[13]-sy/2,sx,sy)
}

// The WebGL mesh bounds the same local (u,v,h) grid as the CPU integrator.
// Re-project only on a change of field or camera, never on an idle frame.
export function makeVolume(root,world,density=false){
 const ctx=document.createElement('canvas').getContext('2d')
 const map=new T.CanvasTexture(ctx.canvas)
 map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const bounds=new T.Vector4()
 const volume=new T.Mesh(new T.BoxGeometry(),new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.BackSide,
   uniforms:{map:{value:map},bounds:{value:bounds}},
   vertexShader:'varying vec2 screen;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);screen=gl_Position.xy;}',
   fragmentShader:'varying vec2 screen;uniform sampler2D map;uniform vec4 bounds;void main(){gl_FragColor=texture2D(map,(screen-bounds.xy)/bounds.zw);}'
 }))
 volume.renderOrder=4;root.add(volume)
 let field,last
 const projection=new T.Matrix4(),local=new T.Matrix4()
 const draw=view=>{
   local.multiplyMatrices(view,volume.matrixWorld)
   if(last?.equals(local))return
   bounds.copy(project(ctx,local,field,volumeData(field),density?sat(Math.sqrt(field.frame.internalMJ/.9)+Math.min(1,field.frame.Z/5)*.65):0))
   map.needsUpdate=true
   last=local.clone()
 }
 volume.onBeforeRender=(renderer,scene,camera)=>draw(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 volume.userData.drawVolume=(canvas,view,w,h)=>{
   draw(view)
   canvas.globalAlpha=1
   canvas.drawImage(ctx.canvas,(bounds.x+1)*w/2,(1-bounds.y-bounds.w)*h/2,bounds.z*w/2,bounds.w*h/2)
 }
 return next=>{
   if(field===next)return
   field=next;last=null
   const {point,side,step,hMin,hMax,frame}=field
   const centre=world(point(0,0,(hMin+hMax)*frame.length/2))
   const edge=(side-1)*step
   const zero=world(point(0,0,0))
   const u=world(point(edge,0,0)).sub(zero)
   const v=world(point(0,edge,0)).sub(zero)
   const z=world(point(0,0,(hMax-hMin)*frame.length)).sub(zero)
   volume.matrixAutoUpdate=false
   volume.matrix.makeBasis(u,v,z).setPosition(centre)
   volume.matrixWorldNeedsUpdate=true
 }
}
