// Registered object-space gates. No simulated target position, pose or reported
// scene is an input to the silhouette extraction or stereo reconstruction.
import {setups} from './metrology.mjs'
import {measureShadow,intersectAxes} from './dual-scam.mjs'
const cameras=Object.fromEntries([...setups.schupp,...setups.cymer].map(v=>[v.id,v]))
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
const empty=reason=>({valid:false,reason})
export const signature=sc=>sc?'fixed-shadow-v1':'fixed-broad-v1'
export const calibrated=(sc,key)=>key===signature(sc)||(!sc&&key==='fixed-broad-quarter-v1')
export function segment(m,fraction){
 const {width:w,height:h,data,spanUm,channel:id}=m
 const sc=id.startsWith('S')
 if(!spanUm||!calibrated(sc,m.registration))return empty('无物方配准')
 if(w<12||h<10)return empty('分辨率不足')
 const pitch=spanUm/w,border=[]
 for(let i=0;i<w;i++)border.push(data[i],data[(h-1)*w+i])
 for(let j=1;j<h-1;j++)border.push(data[j*w],data[j*w+w-1])
 const bg=median(border),noise=1.4826*median(border.map(x=>Math.abs(x-bg)))
 const n=w*h,raw=new Float32Array(n),smooth=new Float32Array(n)
 // Suppress isolated readout spikes without erasing a narrow edge-on shadow.
 for(let i=0;i<n;i++)raw[i]=Math.max(0,sc?bg-data[i]:data[i]-bg)
 let peak=0
 for(let i=0;i<n;i++){
  const at=i%w===0||i%w===w-1||i<w||i>=n-w
  smooth[i]=at?raw[i]:(4*raw[i]+raw[i-1]+raw[i+1]+raw[i-w]+raw[i+w])/8
  peak=Math.max(peak,smooth[i])
 }
 if(peak<Math.max(10,6*noise))return empty('对比度不足')
 const floor=Math.max(5,4*noise)
 const flood=new Int32Array(n),labels=new Int32Array(n)
 const components=[]
 for(let k=0;k<n;k++){
  if(labels[k]||smooth[k]<floor)continue
  const label=components.length+1
  labels[k]=label;flood[0]=k
  let total=0,high=0,count=1
  for(let j=0;j<count;j++){
   const i=flood[j],v=smooth[i]
   total+=v;high=Math.max(high,v)
   for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
    const a=i+y*w+x
    if(i%w+x<0||i%w+x>=w||a<0||a>=n||labels[a]||smooth[a]<floor)continue
    labels[a]=label;flood[count++]=a
   }
  }
  components.push({label,count,total,high})
 }
 const [best,other]=components.filter(c=>c.count>=6).sort((a,b)=>b.total-a.total)
 if(!best||best.high<Math.max(10,6*noise))return empty('有效像素不足')
 if(sc&&other?.total>best.total*.45)return empty('多个候选区域')
 // PCAM lobes may be disconnected. Preserve every resolved bright component.
 const keep=new Set((sc?[best]:components.filter(c=>c.count>=6&&c.high>=Math.max(10,6*noise)&&c.total>=best.total*.003)).map(c=>c.label))
 const maxLevel=sc?best.high:components.reduce((a,c)=>keep.has(c.label)?Math.max(a,c.high):a,best.high)
 const cut=fraction??(sc?.5:.25),pixels=new Float32Array(n)
 let total=0,cu=0,cv=0,count=0,saturated=0,clipped=false
 const box=[w,-1,h,-1]
 for(let i=0;i<n;i++){
  if(!keep.has(labels[i]))continue
  const v=smooth[i]/maxLevel,z=sc?v:v*v
  pixels[i]=z
  const x=i%w,y=(i/w)|0
  if(z>=cut){
   if(!x||!y||x===w-1||y===h-1)clipped=true
   count++;if(!sc&&data[i]===255)saturated++
   box[0]=Math.min(box[0],x);box[1]=Math.max(box[1],x)
   box[2]=Math.min(box[2],y);box[3]=Math.max(box[3],y)
  }
  total+=z;cu+=z*(x+.5-w/2);cv+=z*(h/2-y-.5)
 }
 if(clipped)return empty('轮廓触边')
 if(count<5)return empty('采样不足')
 if(saturated>count*.2)return empty('发光区饱和')
 cu*=pitch/total;cv*=pitch/total
 const measure=measureShadow({width:w,height:h,pixels,pitch,total,peak:1,cu,cv,clipped})
 return {valid:true,w,h,pitch,id,pixels,box,cut,cu,cv,count,noise,bg,contrast:best.high,measure,
  low:count<25||Math.min(box[1]-box[0],box[3]-box[2])<3}
}
// v is the common vertical (-X). Solve the other two coordinates in the
// independent horizontal camera bases. Internal (x,y,z) = (Y,-X,Z+70).
export function stereo(images){
 const [a,b]=images
 if(!a?.valid||!b?.valid)return empty(a?.reason||b?.reason||'缺少同步双视图')
 if(a.id[1]!=='1'||b.id!==a.id[0]+'2')return empty('相机配对错误')
 // The fixed-v1 calibration only supports coplanar, upright images.
 if(images.some(m=>Math.abs(cameras[m.id].v[1]-1)>1e-8))return empty('视轴已变更，需重新标定双视图')
 const A=cameras[a.id],B=cameras[b.id],d=A.u[0]*B.u[2]-A.u[2]*B.u[0]
 if(Math.abs(d)<.2)return empty('视线夹角过小')
 const refs=images.map(v=>v.origin)
 if(!refs.every(o=>o?.length===3&&o.every(Number.isFinite)))return empty('缺少物方原点')
 images=images.map((m,i)=>{
  const p=cameras[m.id],o=refs[i]
  return {...m,origin:[o[0]-p.offsetV,o[1]+p.u[0]*p.offsetU,o[2]+p.u[2]*p.offsetU]}
 })
 const [u,v]=images.map((m,i)=>m.cu+m.origin[1]*cameras[m.id].u[0]+m.origin[2]*cameras[m.id].u[2])
 const X=images.map((m,i)=>m.origin[0]-m.cv)
 const gap=Math.abs(X[0]-X[1]),pitch=Math.max(a.pitch,b.pitch)
 const spans=images.map(m=>m.pitch*(m.box[3]-m.box[2]+1))
 if(gap>Math.max(2*pitch,.18*Math.min(...spans)))return empty('双视图垂向不一致')
 const center=[(X[0]+X[1])/2,(u*B.u[2]-v*A.u[2])/d,(v*A.u[0]-u*B.u[0])/d]
 const sizes=images.map(m=>m.measure.ratio>.97?2*m.pitch*Math.sqrt(m.count/Math.PI):m.measure.major)
 const low=images.some(m=>m.low)
 const sc=a.id[0]==='S'
 const pose=!sc||low?{tilt:null,reason:low?'低采样':''}:intersectAxes(images.map(m=>({measure:m.measure,port:cameras[m.id]})))
 return {valid:true,center,gap,low,diameter:sc&&sizes.every(Number.isFinite)?(sizes[0]+sizes[1])/2:null,
  tilt:pose.tilt,reason:pose.reason,images,axes:[A.u,B.u]}
}
// Orthographic shape from silhouettes. Intersect two thresholded projection
// cylinders per side. Both sides share a single isotropic PF-space voxel grid.
function limits(s){
 const [a,b]=s.images,[u,v]=s.axes,d=Math.abs(u[0]*v[2]-v[0]*u[2])
 const bounds=(a,k)=>Math.max(...a.box.slice(k,k+2).map(p=>Math.abs((p+.5-(k?a.h:a.w)/2)*a.pitch-(k?-a.cv:a.cu))))+2*a.pitch
 const p=bounds(a,0),q=bounds(b,0)
 return [Math.max(bounds(a,2),bounds(b,2)),(p*Math.abs(v[2])+q*Math.abs(u[2]))/d,(p*Math.abs(v[0])+q*Math.abs(u[0]))/d]
}
function projection(m,u,lo,step,n){
 const x=new Float64Array(n),yz=new Float64Array(n*n)
 for(let i=0;i<n;i++){
  x[i]=(lo[0]+step*i-m.origin[0])/m.pitch+m.h/2-.5
  for(let j=0;j<n;j++)yz[i*n+j]=((lo[1]+step*i-m.origin[1])*u[0]+(lo[2]+step*j-m.origin[2])*u[2])/m.pitch+m.w/2-.5
 }
 const {w,h,pixels,cut}=m
 return (i,j)=>{
  const a=x[i],b=yz[j],r=Math.floor(a),c=Math.floor(b)
  if(r<0||c<0||r>=h-1||c>=w-1)return -cut
  const k=r*w+c,y=a-r,xp=b-c
  return (1-y)*((1-xp)*pixels[k]+xp*pixels[k+1])+y*((1-xp)*pixels[k+w]+xp*pixels[k+w+1])-cut
 }
}
export function carve(a,b,n=64){
 const valid=[a,b].filter(v=>v?.valid)
 if(!valid.length)return null
 const widths=valid.map(limits)
 const lo=[0,1,2].map(i=>Math.min(...valid.map((s,j)=>s.center[i]-widths[j][i])))
 const hi=lo.map((_,i)=>Math.max(...valid.map((s,j)=>s.center[i]+widths[j][i])))
 const center=lo.map((v,i)=>(v+hi[i])/2),step=Math.max(...lo.map((v,i)=>hi[i]-v))/(n-3)
 const start=center.map(c=>c-step*(n-1)/2)
 const cells=new Uint8Array(n**3),counts=[0,0,0,0]
 const spans=[null,null],nn=n*n,fields=[0,1].map(()=>new Float32Array(n**3).fill(-1))
 for(const [k,s] of [a,b].entries()){
  if(!s?.valid)continue
  const [l,r]=s.images.map((m,i)=>projection(m,s.axes[i],start,step,n))
  const min=[n,n,n],max=[-1,-1,-1]
  for(let i=0;i<n;i++)for(let j=0;j<nn;j++){
   const value=Math.min(l(i,j),r(i,j))
   fields[k][i*nn+j]=value
   if(value<0)continue
   cells[i*nn+j]|=1<<k
   const y=(j/n)|0,z=j%n
   min[0]=Math.min(min[0],i);min[1]=Math.min(min[1],y);min[2]=Math.min(min[2],z)
   max[0]=Math.max(max[0],i);max[1]=Math.max(max[1],y);max[2]=Math.max(max[2],z)
  }
  if(max[0]!==-1)spans[k]=max.map((t,i)=>(1+t-min[i])*step)
 }
 for(const c of cells)counts[c]++
 const [,x,y,z]=counts,ok=spans.every(Boolean)
 return {n,step,center,fields,cells,spans,counts,dice:ok?2*z/(x+y+2*z):null,iou:ok?z/(x+y+z):null}
}
