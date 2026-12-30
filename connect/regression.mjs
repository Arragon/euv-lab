import {cal} from '../src/calibration.mjs'
import {emission} from '../src/emission.mjs'
import {segment,stereo,carve,calibrated} from '../src/recognition.mjs'
import {simulate} from '../src/model.mjs'
import {fieldOfView} from '../src/sequence-scam.mjs'
import {ports} from '../src/observation.mjs'
import {clock} from '../src/timeline.mjs'
import {grid,compareChannel,channelData} from './compare.mjs'
import {alignment,readInputs,timeOf} from './protocol.mjs'

const finite=Number.isFinite
const zero=[0,0,0]
function origin(p,r,sc){
 if(!sc)return zero
 const [x,y,z]=fieldOfView(p,r).origin
 return [-y,x,z-70]
}
// Sample the model on the sensor grid in physical units. Never shift the
// image by fitting the target: doing so would erase the measured residual.
function sample(g,m,ref){
 const sc=m.channel[0]==='S',i=Number(m.channel[1])-1
 if(!m.spanUm||!calibrated(sc,m.registration)||!m.originUm)return null
 const {width:w,height:h,originUm:o,spanUm:span}=m
 const image=sc?g.pair.views[i].image:g.v.images[i],port=ports[m.channel]
 const shift=[o[1]-ref[1],ref[0]-o[0],o[2]-ref[2]]
 const offset=u=>u.reduce((v,x,j)=>v+x*shift[j],0)
 const x=offset(port.u),y=offset(port.v)
 const width=sc?g.pair.span:cal['pcam.span']
 if(Math.abs(x)+span/2>width/2+1e-5||Math.abs(y)+span*h/w/2>width*.325+1e-5)return null
 if(o.every((v,i)=>Math.abs(v-ref[i])<1e-6)&&span===width&&w*13===h*20)return {...channelData(g,m.channel,w,h,m.registration),originUm:o}
 const data=new Uint8Array(w*h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let v=0
  if(image){
   const col=Math.floor(image.width/2+(x+(i+.5-w/2)*span/w)/image.pitch)
   const row=Math.floor(image.height/2-(y+(h/2-j-.5)*span/w)/image.pitch)
   v=image.pixels[row*image.width+col]||0
  }
  data[j*w+i]=Math.round(255*Math.max(0,Math.min(1,sc?1-v:Math.sqrt(Math.max(0,v*g.v.scale*(m.registration==='fixed-broad-quarter-v1'?.25:1))))))
 }
 return {...m,data}
}
const invalid=reason=>({valid:false,reason})
function extract(pair,side,disabled){
 const views=pair.map(c=>{
  if(!c)return invalid('缺少相机')
  if(side==='a'&&!c.valid||side==='b'&&!c.b)return invalid(c.issue||'未上报')
  const m=side==='a'?c.m:c.b
  if(!m.originUm)return invalid('缺少物方原点')
  if(disabled)return invalid(disabled)
  return {...segment(m),origin:m.originUm}
 })
 const s=stereo(views)
 return {...s,images:views}
}
function dice(a,b){
 if(!a.valid||!b.valid)return null
 let n=0
 for(let i=0;i<a.pixels.length;i++)if(a.pixels[i]>=a.cut&&b.pixels[i]>=b.cut)n++
 return 2*n/(a.count+b.count)
}
function row(name,unit,a,b,k=2){
 return {name,unit,a:finite(a)?a:null,b:finite(b)?b:null,d:finite(a)&&finite(b)?a-b:null,k}
}
export function regress({run,f,inputs,external,detail=true,choice='auto'}){
 const p=readInputs(inputs),r=simulate(p),t=f.ppNs
 const mpA=f.shot?.eventsNs?.mp??f.inputs.delay*1000,mpB=external?.shot?.eventsNs?.mp??p.delay*1000
 const sc=choice==='auto'?t<=mpA:choice==='S'
 const hot=t>mpA,reason=hot===sc?(hot?'受热后靶影不可解算':'尚未发光'):''
 const off=!external&&t>clock(p,r).end+1e-8
 const layout=f.measurements?.find(v=>v.layout)?.layout||'cymer'
 const g=external||(off?null:grid(p,r,t,layout))
 const reported=readInputs(f.inputs)
 let src
 const channels={}
 for(const m0 of f.measurements||[]){
  const id=m0.channel,s=id[0]==='S',epd=id[0]==='E'
  let m=m0,b
  if(!epd&&!m.originUm&&run.source!=='device'&&calibrated(s,m.registration)){
   m={...m,originUm:origin(reported,src??=simulate(reported),s)}
  }
  if(external){
   b=external.measurements?.find(v=>v.channel===id)
   if(b&&!alignment(run,f,b).valid)b=null
   if(b&&!epd&&!b.originUm&&calibrated(s,b.registration))b={...b,originUm:origin(p,r,s)}
  }else if(!off)b=epd?channelData(g,id):sample(g,m,origin(p,r,s))
  if(epd&&b&&finite(b.startNs))b={...b,startNs:b.startNs+mpB-mpA}
  const c=compareChannel(run,f,m,b)
  if(c.valid&&!b&&off)c.issue='超出模型时间窗'
  else if(c.valid&&!b&&!epd&&!external)c.issue=!m.originUm?'缺少物方原点':!calibrated(s,m.registration)?'缺少配准':'视场不匹配'
  channels[id]=c
 }
 const pair=[1,2].map(i=>channels[(sc?'S':'P')+i])
 const a=extract(pair,'a',reason),b=extract(pair,'b',(t>mpB)===sc?'模型相位不同':'')
 const match=pair.every(c=>c?.stats)
 const vol=(sc?carve:emission)(a,match||!a.valid?b:null)
 const shape=vol?.spans||[]
 const scores=pair.map((c,i)=>c?.stats?dice(a.images[i],b.images[i]):null)
 const left=f.outputs,right=g?.outputs
 const performance=[
  ['delta','焦靶偏移','µm'],['overlap','光靶重叠率','%'],['coupling','有效耦合','%'],
  ['plasma','源端带内','W'],['collect','集光镜后','W'],['beforeIF','IF 孔前','W'],['through','孔径透过率','%'],
  ['mj','IF 单脉冲','mJ'],['photons','IF 光子通量','s⁻¹'],['illum','掩模入射','W'],['reflected','掩模反射','W'],['wafer','晶圆亮区','W']
 ].filter(([id])=>finite(left?.[id])).map(([id,name,unit])=>{
  const factor=unit==='%'?100:1
  return {id,...row(name,unit,left[id]*factor,(external?right:off?null:r)?.[id]*factor)}
 })
 const rows=[row('IF 功率','W',left?.ifW,right?.ifW),row('带内 CE','%',left?.ce*100,right?.ce*100,3),row('剂量','mJ/cm²',left?.dose,right?.dose,3)]
 for(const [i,k] of ['X','Y','Z'].entries())rows.push(row('中心 '+k,'µm',a.center?.[i],b.center?.[i],1))
 if(sc)rows.push(row('投影长径','µm',a.diameter,b.diameter,1),row('靶面倾角','°',a.tilt,b.tilt,1))
 for(const [i,k] of ['X','Y','Z'].entries())rows.push(row((sc?'包络 ':'4σ ')+k,'µm',shape[0]?.[i],shape[1]?.[i],1))
 if(!match)for(const row of rows.slice(3))row.d=null
 const epds=Object.values(channels).filter(c=>c.id[0]==='E')
 const distance=a.valid&&b.valid&&match?Math.hypot(...rows.slice(3,6).map(v=>v.d)):null
 const issue=off?'模型时间窗外':!a.valid?'A · '+a.reason:!b.valid?'B · '+b.reason:!match?'配准不匹配':!vol?.dice&&vol?.dice!==0?'交会采样不足':''
 const summary={seq:f.seq,shot:f.shot?.id,utc:String(timeOf(run,f)),t,sc,mpA,mpB,provider:external?.provider||'local',rows,performance,
  dice:match?vol?.dice??null:null,iou:match?vol?.iou??null:null,distance,scores,issue,overlap:vol?.overlap,errors:vol?.errors,
  channels:Object.values(channels).map(c=>({id:c.id,dt:c.dt,issue:c.issue,n:c.stats?.n,rmse:c.stats?.rmse,bias:c.stats?.bias,unit:c.m.unit||'DN'}))}
 if(!detail)return {summary}
 return {summary,a,b,vol,pair,epds,match,channels}
}
export const metricList=[['if','IF 功率','W'],['ce','带内 CE','百分点'],['dose','剂量','mJ/cm²'],['distance','中心距离','µm'],['dice','三维 Dice','%'],...['S1','S2','P1','P2','E1','E2','E3','E4','E5','E6'].map(id=>[id,id+' RMSE',id[0]==='E'?'':'DN'])]
export function series(summaries,key){
 const k=metricList.findIndex(a=>a[0]===key),data=[],seen=new Set()
 let sum=0,sq=0,max=-1,worst,unit=metricList[k][2]
 for(const s of summaries){
  if(!s?.rows)continue
  if(k<=2&&s.shot!=null&&seen.has(s.shot))continue
  const c=s.channels.find(c=>c.id===key)
  const v=k<3?s.rows[k].d:k===3?s.distance:k===4?(finite(s.dice)?s.dice*100:null):c?.rmse
  if(!finite(v))continue
  if(!unit)unit=c.unit
  if(c&&c.unit!==unit)continue
  if(s.shot!=null)seen.add(s.shot)
  data.push({v,seq:s.seq,t:s.utc});sum+=v;sq+=v*v
  const rank=k===4?100-v:Math.abs(v)
  if(rank>max){max=rank;worst=s.seq}
 }
 const n=data.length
 return {n,unit,mean:n?sum/n:null,rms:n?Math.sqrt(sq/n):null,worst,data}
}
