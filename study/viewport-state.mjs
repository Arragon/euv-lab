// Directions use the existing Three.js world basis. Offsets are in object µm,
// relative to the active tracking origin (or to the chamber when untracked).
export const slots=['V1','V2','V3','V4']
export const isViewport=kind=>slots.includes(kind)
export const opticalViews=['S1','S2','P1','P2']
export function newCamera(port='free'){
 const length=Math.hypot(.67,.22,1)
 const dir=[.67/length,.22/length,1/length],u=Math.hypot(.67,1)
 return {port,dir,up:[-.67*.22/(length*u),u/length,-.22/(length*u)],offset:[0,0,0],
   axis:'free',tracking:true,mag:1,frame:true,light:true}
}
export function readCamera(v){
 const fail=()=>{throw Error('三维视角格式无效')}
 const vector=(a,bound)=>{
  if(!Array.isArray(a)||a.length!==3||!a.every(n=>Number.isFinite(n)&&Math.abs(n)<=bound))fail()
  return [...a]
 }
 if(!v||!['free',...opticalViews].includes(v.port)||!['free','x','y','z'].includes(v.axis)||
   !Number.isFinite(v.mag)||v.mag<.05||v.mag>64||['tracking','frame','light'].some(k=>typeof v[k]!=='boolean'))fail()
 const dir=vector(v.dir,1.000001),up=vector(v.up,1.000001),offset=vector(v.offset,1e6)
 if([dir,up].some(a=>Math.abs(Math.hypot(...a)-1)>1e-5)||Math.abs(dir.reduce((s,n,i)=>s+n*up[i],0))>1e-5)fail()
 return {port:v.port,dir,up,offset,axis:v.axis,tracking:v.tracking,mag:v.mag,frame:v.frame,light:v.light}
}
