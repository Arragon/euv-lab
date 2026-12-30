// Orthographic volume compositor. Integrate relative light at each voxel,
// never a projection of the binary isosurface. For tin only, accumulate
// soft silhouette coverage and outline the reconstructed visual hull.
const cache=new WeakMap()
function samples(g){
 if(cache.has(g))return cache.get(g)
 const {n,fields:[a,b]}=g,light=g.kind==='light'
 let count=0
 for(let i=0;i<a.length;i++)if(light?a[i]>0||b[i]>0:a[i]>-.125||b[i]>-.125)count++
 const point=new Float32Array(count*5),h=(n-1)/2
 let cursor=0
 for(let i=0;i<a.length;i++){
  const l=light?a[i]:Math.min(1,Math.max(0,.5+a[i]*4))
  const r=light?b[i]:Math.min(1,Math.max(0,.5+b[i]*4))
  if(!(l+r>0))continue
  point[cursor++]=Math.floor(i/(n*n))-h;point[cursor++]=Math.floor(i/n)%n-h
  point[cursor++]=i%n-h;point[cursor++]=l;point[cursor++]=r
 }
 cache.set(g,point)
 return point
}
let tile,ink
const smooth=(s,n)=>{
 const tmp=new Float32Array(n*n)
 for(let i=n+1;i<s.length-n-1;i++)tmp[i]=(s[i-1]+2*s[i]+s[i+1])*.25
 for(let i=n+1;i<s.length-n-1;i++)s[i]=(tmp[i-n]+2*tmp[i]+tmp[i+n])*.25
}
export function integrate(ctx,g,mode,x,y,right,down,scale,scene=false){
 const data=samples(g),n=2*g.n,h=n/2-.5,light=g.kind==='light'
 const p=new Float32Array(n*n),q=new Float32Array(n*n)
 const [rx,ry,rz]=right,[dx,dy,dz]=down
 for(let j=0;j<data.length;j+=5){
  const X=data[j],Y=data[j+1],Z=data[j+2]
  const u=h+rx*X+ry*Y+rz*Z,v=h+dx*X+dy*Y+dz*Z
  const a=Math.floor(u),b=Math.floor(v),i=b*n+a,s=u-a,t=v-b
  let l=data[j+3],r=data[j+4]
  if(mode==='diff'){const d=l-r;l=Math.max(d,0);r=Math.max(-d,0)}
  if(mode==='joint'){l=Math.min(l,r);r=0}
  p[i]+=l*(1-s)*(1-t);p[i+1]+=l*s*(1-t);p[i+n]+=l*(1-s)*t;p[i+n+1]+=l*s*t
  q[i]+=r*(1-s)*(1-t);q[i+1]+=r*s*(1-t);q[i+n]+=r*(1-s)*t;q[i+n+1]+=r*s*t
 }
 smooth(p,n);smooth(q,n)
 let peak=0
 for(let i=0;i<p.length;i++)peak=Math.max(peak,p[i],q[i])
 if(!peak)return
 tile??=document.createElement('canvas');ink??=tile.getContext('2d')
 tile.width=tile.height=n
 const image=ink.createImageData(n,n),out=image.data
 // An overlay on native model geometry uses iso-lines only. These are
 // camera-dependent projected intensity levels, not a fitted front surface.
 if(mode==='native'){
  const line=(data,color,levels)=>{
   let peak=0
   for(const v of data)peak=Math.max(peak,v)
   if(!peak)return
   ctx.save()
   ctx.strokeStyle=color;ctx.lineJoin='round';ctx.lineCap='round'
   for(const level of levels){
    const cut=peak*level
    ctx.beginPath()
    for(let i=0;i< n*(n-1);i++){
     if(i%n===n-1)continue
     const a=data[i],b=data[i+1],c=data[i+n+1],d=data[i+n]
     if(Math.min(a,b,c,d)>=cut||Math.max(a,b,c,d)<cut)continue
     const u=x+(i%n-h)*scale,v=y+(Math.floor(i/n)-h)*scale
     let count=0
     function cross(l,r,x0,y0,x1,y1){
      if((l>=cut)===(r>=cut))return
      const t=(cut-l)/(r-l),X=u+(x0+t*(x1-x0))*scale,Y=v+(y0+t*(y1-y0))*scale
      if(count++%2)ctx.lineTo(X,Y);else ctx.moveTo(X,Y)
     }
     cross(a,b,0,0,1,0);cross(b,c,1,0,1,1);cross(c,d,1,1,0,1);cross(d,a,0,1,0,0)
    }
    ctx.lineWidth=level>.45?1.6:1.15
    ctx.globalAlpha=mode==='native'?.94:.77
    ctx.stroke()
   }
   ctx.restore()
  }
  line(p,'#d4660d',light?[.1,.35,.72]:[.13])
  return
 }
 const joint=mode==='joint'
 for(let i=0;i<p.length;i++){
  let a=p[i]/peak,b=q[i]/peak
  if(a+b<.0003)continue
  if(mode==='a')b*=.12
  if(mode==='b')a*=.12
  const m=a+b,ratio=a/m
  const brightness=Math.min(1,Math.sqrt(Math.max(a,b)))
  const rim=!light?Math.min(1,Math.abs(p[i-1]-p[i+1])+Math.abs(p[i-n]-p[i+n])+Math.abs(q[i-1]-q[i+1])+Math.abs(q[i-n]-q[i+n])):0
  const alpha=light?Math.min(1,1.14*brightness):Math.min(1,.3+rim*.5+m*.2)
  const strength=light?1.18-.50*brightness:1.1-.26*rim
  if(light&&mode==='overlay'){
   // Common light uses a continuous perceptually ordered blue/teal ramp.
   const z=Math.min(1,Math.sqrt(Math.min(a,b))),w=Math.min(1,Math.abs(a-b)*6)
   const ramp=z<.62?[23,65+190*z,138+130*z]:[23+(z-.62)*570,183+(z-.62)*155,219-(z-.62)*320]
   const side=a>b?[225,96,15]:[0,70,182]
   for(let k=0;k<3;k++)out[4*i+k]=ramp[k]*(1-w)+w*side[k]
   out[4*i+3]=255*alpha
   continue
  }
  out[4*i]=(joint?13:10+231*ratio)*strength
  out[4*i+1]=(joint?149:111-17*ratio)*strength
  out[4*i+2]=(joint?127:217-203*ratio)*strength
  out[4*i+3]=255*alpha*(scene?.92:1)
 }
 ink.putImageData(image,0,0)
 ctx.save()
 ctx.imageSmoothingEnabled=true
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(tile,x-n*scale/2,y-n*scale/2,n*scale,n*scale)
 ctx.restore()
}
