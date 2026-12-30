// The two registered views are parallel projections sharing v = -X.
// At each X, observed U1 and U2 are marginals, not a unique joint map.
// The maximum entropy coupling is their product after row normalization.
// We combine unequal line fluxes by the geometric mean (KL barycenter).
function profile(m,u,lo,dx,n){
 const {w,h,origin:o,pitch:p,pixels}=m
 const u0=o[1]*u[0]+o[2]*u[2]
 const cols=new Float32Array(n*n),rows=new Float32Array(n)
 const mass=new Float64Array(h),back=new Float32Array(w*h)
 let sum=0
 for(let i=0;i<pixels.length;i++){mass[Math.floor(i/w)]+=pixels[i];sum+=pixels[i]}
 for(let i=0;i<n;i++){
  rows[i]=(lo[0]+i*dx-o[0])/p+h/2-.5
  for(let j=0;j<n;j++)cols[i*n+j]=((lo[1]+i*dx)*u[0]+(lo[2]+j*dx)*u[2]-u0)/p+w/2-.5
 }
 function line(i){
  const r=rows[i],y=Math.floor(r),b=r-y
  if(y<0||y>=h-1)return null
  const total=mass[y]*(1-b)+mass[y+1]*b
  if(total<1e-12)return null
  const a=new Float32Array(w)
  for(let k=0;k<w;k++)a[k]=(pixels[y*w+k]*(1-b)+pixels[(y+1)*w+k]*b)/total
  return {flux:total/sum/p,get(j){
   const c=cols[j],l=Math.floor(c)
   return l<0||l>=w-1?0:a[l]*(1-c+l)+a[l+1]*(c-l)
  }}
 }
 // Project the resulting Cartesian grid, including discretization error,
 // rather than reporting an analytic zero from the fitted marginals.
 // Project the whole voxel, not a point sample. Its X footprint is
 // uniform and its U footprint is the convolution of two box functions.
 function weights(pos,a,b,size){
  const half=(a+b)/2,parts=[]
  const sq=t=>Math.max(0,t)**2
  function cdf(t){
   if(t<=0)return 0
   if(t>=a+b)return 1
   if(b<1e-10)return t/a
   return (sq(t)-sq(t-a)-sq(t-b))/(2*a*b)
  }
  const i0=Math.max(0,Math.floor(pos-half+.5))
  const i1=Math.min(size-1,Math.floor(pos+half+.5))
  for(let k=i0;k<=i1;k++)parts.push(k,cdf(k+.5-pos+half)-cdf(k-.5-pos+half))
  return parts
 }
 const width=dx/p
 const vertical=Array.from(rows,y=>weights(y,width,0,h))
 const horizontal=Array.from(cols,x=>weights(x,width*Math.abs(u[0]),width*Math.abs(u[2]),w))
 function project(i,j,v){
  const V=vertical[i],U=horizontal[j]
  for(let y=0;y<V.length;y+=2)for(let x=0;x<U.length;x+=2)back[V[y]*w+U[x]]+=v*V[y+1]*U[x+1]
 }
 function residual(){
  const total=back.reduce((s,v)=>s+v,0)
  if(!total)return null
  let err=0
  for(let k=0;k<back.length;k++)err+=Math.abs(pixels[k]/sum-back[k]/total)
  return err/2
 }
 return {line,project,residual}
}
function bounds(s){
 const widths=s.images.map(m=>{
  const a=[0,0]
  let mass=0
  for(let i=0;i<m.pixels.length;i++){
   const v=m.pixels[i]
   if(!v)continue
   a[0]+=v*((i%m.w+.5-m.w/2)*m.pitch-m.cu)**2
   a[1]+=v*((m.h/2-.5-Math.floor(i/m.w))*m.pitch-m.cv)**2
   mass+=v
  }
  return a.map(x=>Math.sqrt(x/mass))
 })
 const [u,v]=s.axes,D=Math.abs(u[0]*v[2]-v[0]*u[2])
 const [[p,x],[q,y]]=widths
 return [Math.max(x,y),Math.hypot(p*v[2],q*u[2])/D,Math.hypot(p*v[0],q*u[0])/D].map(z=>z*3.85)
}
export function emission(a,b,n=96){
 const valid=[a,b].filter(s=>s?.valid)
 if(!valid.length)return null
 const widths=valid.map(bounds)
 const low=[0,1,2].map(i=>Math.min(...valid.map((s,j)=>s.center[i]-widths[j][i])))
 const high=low.map((_,i)=>Math.max(...valid.map((s,j)=>s.center[i]+widths[j][i])))
 const center=low.map((x,i)=>(x+high[i])/2),step=Math.max(...high.map((v,i)=>v-low[i]))/(n-3)
 const lo=center.map(x=>x-(n-1)*step/2),nn=n*n
 const fields=[new Float32Array(n**3),new Float32Array(n**3)],spans=[null,null],errors=[null,null],peaks=[0,0]
 for(const [k,s] of [a,b].entries()){
  if(!s?.valid)continue
  const views=s.images.map((m,i)=>profile(m,s.axes[i],lo,step,n)),field=fields[k]
  const first=[0,0,0],second=[0,0,0]
  let total=0,peak=0
  for(let i=0;i<n;i++){
   const [l,r]=views.map(g=>g.line(i))
   if(!l||!r)continue
   const weight=Math.sqrt(l.flux*r.flux)
   for(let j=0;j<nn;j++){
    const value=l.get(j)*r.get(j)*weight
    if(value<=0)continue
    field[i*nn+j]=value
    peak=Math.max(peak,value);total+=value
    for(const view of views)view.project(i,j,value)
    const y=Math.floor(j/n),z=j%n
    first[0]+=i*value;first[1]+=y*value;first[2]+=z*value
    second[0]+=i*i*value;second[1]+=y*y*value;second[2]+=z*z*value
   }
  }
  if(!total)continue
  for(let i=0;i<field.length;i++)field[i]/=total
  peaks[k]=peak/total
  spans[k]=first.map((v,j)=>4*step*Math.sqrt(Math.max(0,second[j]/total-(v/total)**2)))
  errors[k]=views.map(v=>v.residual())
 }
 let x=0,y=0,z=0,overlap=0
 const ok=spans.every(Boolean)
 if(ok)for(let i=0;i<n**3;i++){
  const l=fields[0][i],r=fields[1][i]
  overlap+=Math.min(l,r)
  const inside=l>=peaks[0]*.25,other=r>=peaks[1]*.25
  if(inside)x++
  if(other)y++
  if(inside&&other)z++
 }
 return {kind:'light',n,step,center,fields,spans,errors,peaks,overlap:ok?Math.min(1,overlap):null,
  dice:ok?2*z/(x+y):null,iou:ok?z/(x+y-z):null}
}
