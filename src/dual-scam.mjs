import {cal,calibrationRevision} from './calibration.mjs'
// Orthographic SCAM images in sensor u (+right), v (+up). Neither a
// chamber-axis relabeling nor a change of the 3D viewpoint rotates a camera.
import {setups,project,shadow,dot} from './metrology.mjs'
import {initialHeight} from './controls.mjs'
const cameras=setups.schupp.filter(a=>a.kind==='SCAM')
const deg=180/Math.PI
const cache=new WeakMap()
let recent

// Extents are taken on the 50%-of-peak *attenuation* contour. Interpolate
// the edge between pixel centres, so a narrow, partially opaque edge-on
// silhouette does not vanish at an absolute transmission threshold of 0.5.
function halfHeight(im){
 const {width:w,height:h,pitch:p,pixels,peak}=im,cut=peak*.5
 const edge=[]
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=j*w+i,a=pixels[k]
   const u=(i+.5-w/2)*p,v=(h/2-j-.5)*p
   if(i+1<w&&(a>=cut)!==(pixels[k+1]>=cut))edge.push([u+p*(cut-a)/(pixels[k+1]-a),v])
   if(j+1<h&&(a>=cut)!==(pixels[k+w]>=cut))edge.push([u,v-p*(cut-a)/(pixels[k+w]-a)])
 }
 return edge
}
function interval(edge,x,y){
 let lo=Infinity,hi=-Infinity
 for(const [u,v] of edge){
   const a=x*u+y*v
   lo=Math.min(lo,a);hi=Math.max(hi,a)
 }
 return {lo,hi,span:hi-lo}
}

// Orientation is a line, modulo 180°. atan2 uses the v axis first, so
// a clockwise rotation from up to right is positive. The reliability flag
// is a geometric separation test, not a statistical confidence interval.
export function measureShadow(im){
 const {width:w,height:h,pitch:p,pixels,total,cu,cv}=im
 const empty=reason=>({valid:false,reason,angle:null,reliability:'none'})
 if(!total||!im.peak)return empty('无靶影')
 if(im.clipped)return empty('视场截断')
 let uu=0,uv=0,vv=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const z=pixels[j*w+i]
   if(!z)continue
   const u=(i+.5-w/2)*p-cu,v=(h/2-j-.5)*p-cv
   uu+=u*u*z;uv+=u*v*z;vv+=v*v*z
 }
 const edge=halfHeight(im)
 if(edge.length<4)return empty('采样不足')
 const a=.5*Math.atan2(2*uv,vv-uu)
 let x=Math.sin(a),y=Math.cos(a)
 let long=interval(edge,x,y),short=interval(edge,y,-x)
 // Near a circle the half-height and moment axes can exchange order.
 if(long.span<short.span){
   ;[x,y]=[y,-x]
   ;[long,short]=[short,{lo:-long.hi,hi:-long.lo,span:long.span}]
 }
 const width=interval(edge,1,0).span,height=interval(edge,0,1).span
 const ratio=short.span/long.span,gap=long.span-short.span
 const circular=ratio>.97||gap<Math.max(1.5,2*p)
 const reliability=circular?'none':ratio>.92||gap<Math.max(6,4*p)?'weak':'clear'
 const angle=circular?null:((Math.atan2(x,y)*deg+270)%180)-90
 const obliquity=circular?null:Math.acos(ratio)*deg
 const point=(a,b)=>[x*a+y*b,y*a-x*b]
 const mc=(long.lo+long.hi)/2,sc=(short.lo+short.hi)/2
 return {valid:true,width,height,major:long.span,minor:short.span,ratio,
   angle,obliquity,reliability,reason:circular?'近圆':reliability==='weak'?'轴差小':'',
   axes:circular?null:[[point(long.lo,sc),point(long.hi,sc)],[point(mc,short.lo),point(mc,short.hi)]]}
}

// Coplanar special case. Both major axes are vertical and the sheet
// normal N lies in the plane of the two sightlines. Approximate the common
// fractional rim / blur margin by h. The measured minor-to-major ratio is
// q_i = h + (1-h)|N·n_i|. Enforcing |N|=1 in this non-orthogonal basis
// yields a quadratic for each relative sign. Reject implausible margins,
// multiple distinct tilts and unobservable out-of-plane orientations.
function coplanarTilt(views){
 const [{port:A,measure:a},{port:B,measure:b}]=views
 if(Math.max(Math.abs(a.angle),Math.abs(b.angle))>.5)return {tilt:null,reason:'长轴近平行'}
 const c=dot(A.n,B.n),k=1-c*c,q=a.ratio,r=b.ratio
 const candidates=[]
 for(const s of [-1,1]){
   const U=(1-s*c)**2,V=2*k-2*(q+r)*(1-s*c),W=q*q+r*r-2*s*c*q*r-k
   const disc=V*V-4*U*W
   if(disc<0||!U||k<1e-8)continue
   for(const u of [-1,1]){
     const h=(-V+u*Math.sqrt(disc))/(2*U)
     if(h<0||h>Math.min(.15,q,r))continue
     const d1=s*(q-h)/(1-h),d2=(r-h)/(1-h)
     const nz=((d1-c*d2)*A.n[2]+(d2-c*d1)*B.n[2])/k
     const t=Math.acos(Math.min(1,Math.abs(nz)))*deg
     if(!candidates.some(v=>Math.abs(t-v)<1e-5))candidates.push(t)
   }
 }
 return candidates.length===1?{tilt:candidates[0],method:'ratio',reason:''}:
   {tilt:null,reason:candidates.length?'轴比多解':'无有效解'}
}

// A circular sheet's projected major axis is perpendicular to the 3D
// normal. Two non-parallel measured axes give it up to sign. This estimate
// uses no ground-truth tilt. Reject the poorly conditioned geometry rather
// than fill a missing measurement with information from the simulation.
export function intersectAxes(views){
 const missing=reason=>({tilt:null,reason})
 if(views.some(v=>!v.measure.valid))return missing('图像不全')
 if(views.some(v=>v.measure.angle==null))return missing('近圆')
 if(views.some(v=>v.measure.reliability==='weak'))return missing('轴差小')
 const [[a,b,c],[d,e,f]]=views.map(({port,measure})=>{
   const t=measure.angle/deg
   return port.u.map((u,j)=>u*Math.sin(t)+port.v[j]*Math.cos(t))
 })
 const x=b*f-c*e,y=c*d-a*f,z=a*e-b*d,n=Math.hypot(x,y,z)
 if(n<Math.sin(10/deg))return coplanarTilt(views)
 return {tilt:Math.atan2(Math.hypot(x,y),Math.abs(z))*deg,method:'cross',reason:''}
}

function pairedSpan(p,r){
 // Same object scale and nominal reference as shadow(). The envelope also
 // fits an offset recoiling sheet and protects the tails of the PSF.
 const origin=[0,initialHeight(p)-cal['drop.speed']*p.delay,cal['impact.push']*p.delay]
 const radius=r.radius+Math.max(r.rimDiameter,r.coreThickness*r.flat)/2+9
 let width=0
 for(const camera of cameras){
   const [u,v]=project(camera,[r.tx,r.ty,r.advance],origin)
   width=Math.max(width,2*(Math.abs(u)+radius),2*(Math.abs(v)+radius)*400/260)
 }
 return [80,120,160,200,240,320,400,480,640,720,960,1200].find(s=>s>=width)??Math.ceil(width/100)*100
}

export function dualScam(p,r){
 if(cache.has(r))return cache.get(r)
 // Steering or defocusing the MP alone cannot alter the preceding 6 ns
 // exposure. Avoid two supersampled camera integrations on every MP drag.
 const signature=[calibrationRevision,p.delay,initialHeight(p),p.err,p.trigger,p.tin,r.ux,r.uy,r.uz,r.expansion,r.azimuth,
   r.tiltDeg,r.rpDrive,r.rpTime,r.radius,r.rimDiameter,r.coreThickness,r.flat].join('/')
 if(recent?.signature===signature){
   cache.set(r,recent.result)
   return recent.result
 }
 const span=pairedSpan(p,r)
 const views=cameras.map(port=>{
   const image=shadow(p,r,port,p.delay,span)
   return {port,image,measure:measureShadow(image)}
 })
 const formed=r.flat>=.99
 const model={diameter:2*r.radius,outer:2*r.radius+r.rimDiameter,tilt:formed?r.tiltDeg:null}
 const pair=formed?intersectAxes(views):{tilt:null,reason:'尚未成片'}
 const result={span,views,model,pair}
 recent={signature,result}
 cache.set(r,result)
 return result
}
