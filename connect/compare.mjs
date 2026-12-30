import {cal} from '../src/calibration.mjs'
// Shared comparison grid. Public axes are X down, Y right and Z towards IF.
import {shotAt} from '../src/timeline.mjs'
import {pairedGate} from '../src/sequence-scam.mjs'
import {liveSample} from '../src/live-diagnostics.mjs'
import {metrics,alignment} from './protocol.mjs'

export function imageDN(im,shadow,scale,width,height){
 const pixels=[]
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const v=im?.pixels[Math.floor((j+.5)*im.height/height)*im.width+Math.floor((i+.5)*im.width/width)]||0
  pixels.push(Math.round(255*Math.max(0,Math.min(1,shadow?1-v:Math.sqrt(Math.max(0,v*scale))))))
 }
 return pixels
}
export function geometry(s,r){
 const hot=s.heated&&s.dt>0
 const center=[...s.xyz]
 const radius=hot?s.frame.spot:s.shape.radius
 const normal=hot?0:s.tilt||0
 return {kind:hot?'plasma':'tin',center,radius:Math.max(.001,radius),
  depth:Math.max(.001,hot?s.frame.length:2*(s.round+s.cap)),tilt:normal,
  azimuth:hot?0:Math.atan2(-Math.cos(r.azimuth),Math.sin(r.azimuth))*180/Math.PI,
  beam:[s.xyz[0]-s.beam.dy,s.xyz[1]+s.beam.dx,s.beam.w]}
}
export function grid(p,r,ppNs,layout='cymer'){
 const s=shotAt(p,r,ppNs)
 return {s,scene:geometry(s,r),outputs:metrics(r),pair:pairedGate(p,r,s),v:liveSample(p,r,s,layout,'broad')}
}
export function channelData(g,id,w=40,h=26,registration=''){
 const i=Number(id.slice(1))-1,sc=id[0]==='S'
 if(id[0]==='E'){
  const q=g.v.q
  if(!q.portKW[i])return null
  return {channel:id,startNs:q.time[0]-q.c.mp,periodNs:q.dt,unit:'kW/sr',layout:q.layout,data:q.portKW[i]}
 }
 if(w*13!==h*20)return null
 const quarter=!sc&&registration==='fixed-broad-quarter-v1'
 const image=sc?g.pair.views[i].image:g.v.images[i]
 return {channel:id,width:w,height:h,spanUm:sc?g.pair.span:cal['pcam.span'],registration:sc?'fixed-shadow-v1':quarter?registration:'fixed-broad-v1',
  data:imageDN(image,sc,g.v.scale*(quarter?.25:1),w,h)}
}
export function residual(a,b){
 let n=0,sum=0,sum2=0,abs=0,peak=0
 const diff=a.map((v,i)=>{
  if(!Number.isFinite(v)||!Number.isFinite(b[i]))return null
  const d=v-b[i];n++;sum+=d;sum2+=d*d;abs+=Math.abs(d);peak=Math.max(peak,Math.abs(d));return d
 })
 return n?{n,bias:sum/n,rmse:Math.sqrt(sum2/n),mae:abs/n,max:peak,diff}:null
}
export function sampleAt(w,t){
 const pos=(t-w.startNs)/w.periodNs
 if(pos< -1e-7||pos>w.data.length-1+1e-7)return null
 const x=Math.min(w.data.length-1,Math.max(0,pos)),i=Math.floor(x)
 if(w.data[i]==null||x>i&&w.data[i+1]==null)return null
 return w.data[i]+((w.data[i+1]??w.data[i])-w.data[i])*(x-i)
}
export function compareChannel(run,f,m,b){
 const status=alignment(run,f,m)
 const output={id:m.channel,m,b,dt:String(status.dt),valid:status.valid,issue:status.valid?'':status.status}
 if(!status.valid)return output
 const epd=m.channel.startsWith('E')
 if(!b)return {...output,issue:'缺少参考'}
 if(epd){
  if(!m.layout||!b.layout)return {...output,issue:'缺少探头布置'}
  if(m.unit!==b.unit||m.layout!==b.layout||m.startNs==null||b.startNs==null)return {...output,issue:'单位、布置或时基不匹配'}
  output.base=m.data.map((_,i)=>sampleAt(b,m.startNs+i*m.periodNs))
 }else{
  if((m.originUm||b.originUm)&&(!m.originUm||!b.originUm||m.originUm.some((a,i)=>Math.abs(a-b.originUm[i])>1e-5)))return {...output,issue:'物方原点不匹配'}
  if(!m.registration||m.registration!==b.registration||!m.spanUm||Math.abs(m.spanUm-b.spanUm)>.00001||m.width!==b.width||m.height!==b.height)return {...output,issue:'视场或配准不一致'}
  output.base=b.data
 }
 output.stats=residual(m.data,output.base)
 if(!output.stats)output.issue='无重合区间'
 return output
}
export function compare(run,f,g,reference=null){
 const ref=reference||g,channels={}
 for(const m of f.measurements||[]){
  let b=reference?reference.measurements?.find(x=>x.channel===m.channel):channelData(g,m.channel,m.width,m.height,m.registration)
  if(!reference&&b&&m.originUm){
   const [x,y,z]=g.pair.origin
   b.originUm=m.channel[0]==='S'?[-y,x,z-70]:[0,0,0]
  }
  if(reference&&b&&!alignment(run,f,b).valid)b=null
  channels[m.channel]=compareChannel(run,f,m,b)
 }
 const values=[]
 function row(label,a,b,unit,k=2){
  const good=Number.isFinite(a)&&Number.isFinite(b)
  values.push({label,a,b,unit,k,d:good?a-b:null,percent:good&&b!==0?(a-b)/Math.abs(b)*100:null})
 }
 row('IF 功率',f.outputs?.ifW,ref.outputs?.ifW,'W')
 row('带内 CE',f.outputs?.ce*100,ref.outputs?.ce*100,'%',3)
 row('剂量',f.outputs?.dose,ref.outputs?.dose,'mJ/cm²',3)
 const a=f.scene,b=ref.scene
 if(a&&b&&a.kind===b.kind){
  for(const [i,key] of ['X','Y','Z'].entries())row('中心 '+key,a.center[i],b.center[i],'µm')
  row(a.kind==='tin'?'靶半径':'发射区 σ',a.radius,b.radius,'µm')
  row(a.kind==='tin'?'靶厚':'等离子体标长',a.depth,b.depth,'µm')
  if(a.kind==='tin')row('法向倾角',a.tilt,b.tilt,'°')
  row('光斑半径',a.beam[2],b.beam[2],'µm')
 }
 return {run,f,reference:ref,channels,values}
}
