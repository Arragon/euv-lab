// A CPU orthographic depth buffer keeps the same reconstructed surface in
// WebGL and fallback sessions. Rendering does not modify the occupancy grid.
import {integrate} from './reg-field.mjs'
import {Vector3} from 'three'
const V=(...a)=>new Vector3(...a)
const A=[215,106,23],B=[15,104,201],both=[15,146,129]
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
export const modes={overlay:'叠加',a:'A 实 B 虚',b:'B 实 A 虚',diff:'差异',joint:'交集'}
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
let mesh
function surface(grid,key){
 const {n,fields:[a,b]}=grid
 if(mesh?.size!==n)mesh=new MarchingCubes(n,undefined,false,false,48000)
 const f=mesh.field
 if(key==='A'||key==='B')f.set(key==='A'?a:b)
 else for(let i=0;i<f.length;i++)f[i]=Math.min(a[i],b[i])
 mesh.isolation=0
 mesh.update()
 const idx=mesh.indexArray.slice(0,mesh.geometry.drawRange.count)
 let max=0
 for(const i of idx)max=Math.max(max,i)
 return {idx,v:mesh.positionArray.slice(0,3*max+3),norm:mesh.normalArray.slice(0,3*max+3)}
}
function layers(mode){
 return mode==='a'?[.96,.21]:mode==='b'?[.21,.96]:[.66,.66]
}
export function volumeView(canvas){
 const ctx=canvas.getContext('2d'),buf=document.createElement('canvas'),cx=buf.getContext('2d')
 let grid,mode='overlay',dir,up,zoom,grab,pan=[0,0],points
 function reset(axis){
  zoom=1;pan=[0,0]
  dir=V(...({x:[1,0,0],y:[0,-1,0],z:[0,0,1]})[axis]||[-.26,.75,.76]).normalize()
  up=axis==='x'?V(0,1,0):V(-1,0,0)
  const rt=up.clone().cross(dir).normalize()
  up=dir.clone().cross(rt).normalize()
  paint()
 }
 function paint(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const dpr=Math.min(2,window.devicePixelRatio||1)
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr)
  if(!grid)return
  const rt=up.clone().cross(dir).normalize(),n=grid.n
  const pp=Math.min(w,h)*.81/n*zoom,scale=pp/grid.step
  const factor=Math.min(1.6,1070/Math.max(w,h)),k=pp*factor
  const W=Math.max(1,Math.round(w*factor)),H=Math.max(1,Math.round(h*factor))
  buf.width=W;buf.height=H
  const image=cx.createImageData(W,H),rgba=image.data
  const [wa,wb]=layers(mode)
  const draw=(key,color,alpha)=>{
   const {idx,v,norm}=points[key]??=surface(grid,key)
   if(!idx.length)return null
   const dep=new Float32Array(W*H).fill(-100),shades=new Float32Array(W*H)
   const screen=new Float32Array(v.length/3*4)
   const light=dir.clone().multiplyScalar(.68).addScaledVector(up,.6).addScaledVector(rt,-.42).normalize()
   for(let j=0,i=0;j<v.length;j+=3,i+=4){
    // X is the outer grid index and therefore the z component of the mesh.
    const X=v[j+2]*n/2+.5,Y=v[j+1]*n/2+.5,Z=v[j]*n/2+.5
    screen[i]=(W-1)*.5+pan[0]*factor+k*(rt.x*X+rt.y*Y+rt.z*Z)
    screen[i+1]=(H-1)*.5+pan[1]*factor-k*(up.x*X+up.y*Y+up.z*Z)
    screen[i+2]=dir.x*X+dir.y*Y+dir.z*Z
    screen[i+3]=.62+.54*Math.max(0,norm[j+2]*light.x+norm[j+1]*light.y+norm[j]*light.z)
   }
   for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*4,b=idx[i+1]*4,c=idx[i+2]*4
    const x=screen[a],y=screen[a+1],u=screen[b]-x,v=screen[b+1]-y,s=screen[c]-x,t=screen[c+1]-y
    const det=u*t-s*v
    if(Math.abs(det)<1e-8)continue
    const left=Math.max(0,Math.ceil(x+Math.min(0,u,s))),right=Math.min(W-1,x+Math.max(0,u,s))
    const top=Math.max(0,Math.ceil(y+Math.min(0,v,t))),bottom=Math.min(H-1,y+Math.max(0,v,t))
    for(let r=top;r<=bottom;r++)for(let l=left;l<=right;l++){
     const q=((l-x)*t-(r-y)*s)/det,p=((r-y)*u-(l-x)*v)/det,e=1-p-q
     if(Math.min(p,q,e)<-1e-6)continue
     const z=e*screen[a+2]+q*screen[b+2]+p*screen[c+2],j=r*W+l
     if(z>dep[j]){dep[j]=z;shades[j]=e*screen[a+3]+q*screen[b+3]+p*screen[c+3]}
    }
   }
   if(alpha===0)return {dep,shades}
   for(let i=0;i<dep.length;i++)if(dep[i]>-100){
    const old=rgba[i*4+3]/255*(1-alpha),total=old+alpha
    for(let j=0;j<3;j++)rgba[i*4+j]=(rgba[i*4+j]*old+shades[i]*color[j]*alpha)/total
    rgba[i*4+3]=255*total
   }
  }
  if(grid.kind==='light'){
   integrate(ctx,grid,mode,w*.5+pan[0],h*.5+pan[1],rt.toArray(),up.clone().negate().toArray(),pp)
  }else{
  if((mode==='diff'||mode==='joint')&&grid.spans.every(Boolean)){
   if(mode==='diff'){
    // Compare the two visible surfaces instead of meshing the XOR of two
    // sub-voxel sheets, which produces holes even when both fronts are solid.
    const a=draw('A',A,0),b=draw('B',B,0)
    if(a&&b)for(let i=0;i<W*H;i++){
     const u=a.dep[i],v=b.dep[i]
     if(u===-100&&v===-100)continue
     const d=u-v,c=d>0?A:B,shade=d>0?a.shades[i]:b.shades[i]
     const mix=Math.min(1,Math.abs(d)/2.5)
     for(let j=0;j<3;j++)rgba[4*i+j]=shade*(204*(1-mix)+mix*c[j])
     rgba[4*i+3]=130+125*mix
    }
   }else{draw('B',B,.13);draw('A',A,.13);draw('AB',both,.95)}
  }else{
   const a=()=>draw('A',A,wa),b=()=>draw('B',B,wb)
   if(wa>=wb){b();a()}else{a();b()}
  }
  cx.putImageData(image,0,0)
  ctx.drawImage(buf,0,0,w,h)
  }
  ctx.font='11px Arial';ctx.lineWidth=1.5
  for(const [i,id] of ['X','Y','Z'].entries()){
   const x=40+22*rt.getComponent(i),y=h-40-22*up.getComponent(i)
   ctx.fillStyle=ctx.strokeStyle=['#b73d2e','#047269','#075eb5'][i]
   ctx.beginPath();ctx.moveTo(40,h-40);ctx.lineTo(x,y);ctx.stroke()
   ctx.fillText(id,x-4+8*rt.getComponent(i),y+4-8*up.getComponent(i))
  }
  const span=[.5,1,2,5,10,20,50,100,200,500,1000].filter(n=>n*scale<=w*.22).at(-1)||.2
  ctx.fillStyle=ctx.strokeStyle='#37526d';ctx.textAlign='right';ctx.fillText(span+' µm',w-17,h-21)
  ctx.fillRect(w-17-span*scale,h-16,span*scale,1.5)
  canvas.dataset.pose=[...dir.toArray(),zoom].join(',')
 }
 function orbit(dx,dy){
  const rt=up.clone().cross(dir).normalize()
  dir.applyAxisAngle(up,-dx*.009).applyAxisAngle(rt,-dy*.009)
  up.applyAxisAngle(rt,-dy*.009);paint()
 }
 function magnify(f){zoom=clamp(zoom*f,.3,6);paint()}
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{grab=[e.clientX,e.clientY,e.button===2||e.shiftKey];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!grab)return
  const x=e.clientX-grab[0],y=e.clientY-grab[1];grab[0]+=x;grab[1]+=y
  if(grab[2]){pan[0]+=x;pan[1]+=y;paint()}else orbit(x,y)
 }
 canvas.onlostpointercapture=()=>grab=null
 canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0015))}
 canvas.onkeydown=e=>{
  const a={ArrowLeft:[-9,0],ArrowRight:[9,0],ArrowUp:[0,-9],ArrowDown:[0,9]}[e.key]
  if(a)orbit(...a)
  else if(['x','y','z','home'].includes(e.key.toLowerCase()))reset(e.key.toLowerCase())
  else if(['+','=','-'].includes(e.key))magnify(e.key==='-'?.8:1.25)
  else return
  e.preventDefault();e.stopPropagation()
 }
 reset()
 return {reset,magnify,paint,pose:()=>[...dir.toArray(),...up.toArray(),zoom,...pan],restore(v){
  if(!v)return
  dir=V(...v.slice(0,3)).normalize();up=V(...v.slice(3,6)).normalize();zoom=clamp(v[6],.3,6);pan=v.slice(7);paint()
 },set(g,m){
  if(grid!==g){
   grid=g;points={}
  }
  mode=m;canvas.dataset.style=m;paint()
 }}
}
const scratch=document.createElement('canvas')
export function imagePair(canvas,c,a,b,layer,mode,zoom,edges,limit=100){
 const w=canvas.clientWidth,h=canvas.clientHeight,ctx=canvas.getContext('2d')
 canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2)
 const m=layer===1?c?.b:c?.m
 const compare=layer===2
 if(!m||compare&&!c.stats){
  ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#607692'
  ctx.fillText(c?.issue||'缺少图像',w/2,h/2);return
 }
 const sc=m.channel[0]==='S',W=m.width,H=m.height,n=W*H
 let cx=W/2,cy=H/2,fit=Math.min(w/W,h/H)*(zoom||1)
 if(!zoom&&c.stats){
  const boxes=[a,b].filter(v=>v?.valid).map(v=>v.box)
  if(boxes.length){
   const bounds=[0,1,2,3].map((_,j)=>(j%2?Math.max:Math.min)(...boxes.map(v=>v[j])))
   cx=(bounds[0]+bounds[1]+1)/2;cy=(bounds[2]+bounds[3]+1)/2
   fit=Math.min(w/(bounds[1]-bounds[0]+3),h/(bounds[3]-bounds[2]+3))*.70
  }
 }
 Object.assign(canvas.dataset,{cx,cy,fit})
 scratch.width=W;scratch.height=H
 const g=scratch.getContext('2d'),out=g.createImageData(W,H),data=out.data
 const [wa,wb]=layers(mode),valid=a?.valid&&b?.valid
 const inside=(z,i)=>z?.valid&&z.pixels[i]>=z.cut
 const contour=(z,i)=>inside(z,i)&&(!inside(z,i+1)||!inside(z,i-1)||!inside(z,i-W)||!inside(z,i+W))
 const msk=layer===0?a:b
 for(let i=0;i<n;i++){
  const t=m.data[i]
  let color
  if(!compare){
   color=edges&&contour(msk,i)?(layer===0?A:B):[t,t,t]
  }else{
   const u=c.base[i],d=t-u
   if(mode==='diff'||mode==='joint'&&!valid){
    const v=Math.min(1,Math.abs(d)/limit)
    color=(d>0?A:B).map(k=>249*(1-v)+v*k)
   }else if(mode==='joint'){
    color=inside(a,i)&&inside(b,i)?both:inside(a,i)||inside(b,i)?[200,210,222]:[248,250,253]
   }else{
    const x=(sc?255-t:t)/255*wa,y=(sc?255-u:u)/255*wb
    color=A.map((v,j)=>249*(1-Math.max(x,y))+(x*v+y*B[j])*Math.max(x,y)/Math.max(.01,x+y))
    if(edges&&valid){
     const left=contour(a,i),right=contour(b,i)
     if(left||right)color=left&&right?both:left?A:B
    }
   }
  }
  data.set(color,i*4);data[i*4+3]=255
 }
 g.putImageData(out,0,0)
 ctx.imageSmoothingEnabled=fit<4
 ctx.fillStyle=compare?'#f8fafd':sc?'#f6f6f6':'#070809'
 ctx.fillRect(0,0,w,h)
 ctx.drawImage(scratch,w/2-cx*fit,h/2-cy*fit,W*fit,H*fit)
 canvas.dataset.fit=fit
}
