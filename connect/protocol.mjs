// The wire format uses chamber axes and integer strings for absolute time.
// Do not pass wire inputs directly to the solver.
import {VERSION,validate} from '../src/model.mjs'
import {importInputs} from '../src/controls.mjs'
export const FORMAT='euv-run/1', MODEL='euv-model/1'
export const maxFrames=2000, maxBytes=32*1024*1024, maxBatch=4*1024*1024
export function requireThat(condition,message){if(!condition)throw new Error(message)}
const object=v=>v!=null&&typeof v==='object'&&!Array.isArray(v)
function shape(v,keys,label){
 requireThat(object(v)&&Object.keys(v).every(k=>keys.split(' ').includes(k)),label+' 字段不符合协议')
}
export function key(v){
 requireThat(typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/.test(v),'记录或请求编号无效')
 return v
}
export function ns(v,signed=false){
 requireThat(typeof v==='string'&&/^-?(0|[1-9]\d{0,18})$/.test(v)&&(signed||!v.startsWith('-')),'纳秒时间必须是十进制整数字符串')
 const t=BigInt(v)
 requireThat(t>=-9223372036854775807n&&t<=9223372036854775807n,'时间超出范围')
 return t
}
export function timeOf(run,frame){
 const t=ns(frame.timeNs)+ns(run.offsetNs,true)
 requireThat(t>=0n&&t<=9223372036854775807n,'校正时间超出范围')
 return t
}
export function stamp(t){
 const iso=new Date(Number(t/1000000n)).toISOString()
 return iso.slice(0,10)+' '+iso.slice(11,19)+'.'+(t%1000000000n).toString().padStart(9,'0')
}
export function alignment(run,f,m){
 const dt=ns(m.timeNs)+ns(m.offsetNs??'0',true)-timeOf(run,f)
 const ok=(dt<0n?-dt:dt)<=ns(run.toleranceNs)
 return {dt,valid:ok&&m.quality==='ok',status:!ok?'超时差':m.quality==='ok'?'已对齐':'质量异常'}
}
export function readInputs(inputs){
 requireThat(object(inputs)&&Object.hasOwn(inputs,'link')&&Object.hasOwn(inputs,'sync'),'需要完整的 5.2 工况')
 return validate(importInputs(inputs))
}
export function header(r){
 shape(r,'format id source clock offsetNs toleranceNs inputVersion frames','记录')
 key(r.id)
 requireThat(r.format===FORMAT&&r.inputVersion===VERSION,'需要 '+FORMAT+' 及工况 '+VERSION)
 requireThat(['demo','simulation','device','model'].includes(r.source),'未知数据来源')
 requireThat(typeof r.clock==='string'&&/^[\w .:/+-]{1,64}$/.test(r.clock),'时钟标识无效')
 ns(r.offsetNs,true);ns(r.toleranceNs)
 return {format:FORMAT,id:r.id,source:r.source,clock:r.clock,offsetNs:r.offsetNs,toleranceNs:r.toleranceNs,inputVersion:VERSION}
}
export function outputs(o){
 shape(o,'ifW ce dose delta overlap coupling plasma collect beforeIF through mj photons illum reflected wafer','输出')
 requireThat(Object.keys(o).length&&Object.values(o).every(v=>Number.isFinite(v)&&v>=0)&&['ce','overlap','coupling','through'].every(k=>!(o[k]>1)),'指标须非负，CE、重叠、耦合及透过率使用 0–1 比值')
 return o
}
export function metrics({ifW,ce,dose}){return {ifW,ce,dose}}
function checkChannel(m){
 shape(m,m?.channel?.[0]==='E'?'channel timeNs offsetNs quality data periodNs unit startNs layout':'channel timeNs offsetNs quality width height data spanUm registration originUm','量测')
 requireThat(typeof m.channel==='string'&&/^(?:[SP][12]|E[1-6])$/.test(m.channel),'未知量测通道')
 requireThat(['ok','bad'].includes(m.quality),'缺少通道质量')
 const at=ns(m.timeNs)+ns(m.offsetNs??'0',true)
 requireThat(at>=0n&&at<=9223372036854775807n,'量测时间超出范围')
 requireThat(Array.isArray(m.data)&&m.data.length>0,'缺少量测数据')
 if(m.channel[0]==='E'){
  requireThat((m.startNs===undefined||Number.isFinite(m.startNs))&&(m.layout===undefined||['cymer','asml','schupp'].includes(m.layout)),'EPD 时基或布置无效')
  requireThat(['V','mV','a.u.','kW/sr'].includes(m.unit)&&Number.isFinite(m.periodNs)&&m.periodNs>0&&m.data.length<=8192&&m.data.every(Number.isFinite),'EPD 需要采样周期、单位和有效波形')
 }else{
  if(m.originUm!==undefined)requireThat(Array.isArray(m.originUm)&&m.originUm.length===3&&m.originUm.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e5),'物方原点需要三个有效坐标')
  if(m.registration!==undefined)key(m.registration)
  if(m.spanUm!==undefined)requireThat(Number.isFinite(m.spanUm)&&m.spanUm>0,'视场无效')
  requireThat([m.width,m.height].every(n=>Number.isInteger(n)&&n>0&&n<=1024)&&m.data.length===m.width*m.height&&m.data.every(v=>Number.isInteger(v)&&v>=0&&v<=255),'相机尺寸或灰度值无效')
 }
}
// The MP trace begins at -4*rise, ends at 4*fall+9*relax. See src/plasma.mjs.
function checkGate(p,t){
 requireThat(Number.isFinite(t)&&t>=-200&&t<=p.delay*1000+4*p.width+9*p.relax+1e-8,'单发时间超出模拟区间')
}
export function checkScene(s){
 shape(s,'kind center radius depth tilt azimuth beam','空间数据')
 const vector=a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e5)
 requireThat(['tin','plasma'].includes(s.kind)&&vector(s.center)&&vector(s.beam)&&s.beam[2]>0&&
  [s.radius,s.depth].every(v=>Number.isFinite(v)&&v>0&&v<1e5)&&Number.isFinite(s.tilt)&&Math.abs(s.tilt)<=90&&Number.isFinite(s.azimuth)&&Math.abs(s.azimuth)<=360,'空间坐标或尺度无效')
}
export function checkShot(r,f,p=readInputs(f.inputs)){
 const h=f.shot
 shape(h,'id ppTimeNs eventsNs','发次')
 key(h.id)
 const gate=Number(timeOf(r,f)-timeOf(r,{timeNs:h.ppTimeNs}))
 requireThat(Math.abs(gate-f.ppNs)<=.500001,'发次 PP 原点与采样门不一致')
 const times=h.eventsNs
 if(times===undefined)return
 shape(times,'rp mp peak euv','发次节点')
 for(const t of Object.values(times)){checkGate(p,t);requireThat(t>=0,'节点早于 PP')}
 const {rp,mp,peak,euv}=times
 requireThat((rp==null||rp>0&&rp<(mp??p.delay*1000))&&(peak==null||peak>=(mp??0))&&(euv==null||euv>=(mp??0)),'脉冲事件顺序无效')
}
export function checkFrame(r,f){
 shape(f,'seq timeNs ppNs inputs outputs measurements actuators provider scene shot','采样帧')
 requireThat(Number.isSafeInteger(f.seq)&&f.seq>=0,'帧序号无效')
 timeOf(r,f)
 const p=readInputs(f.inputs)
 checkGate(p,f.ppNs)
 if(f.shot!==undefined)checkShot(r,f,p)
 if(f.outputs!==undefined)outputs(f.outputs)
 if(f.provider!==undefined)key(f.provider)
 if(f.scene!==undefined)checkScene(f.scene)
 if(f.measurements!==undefined){
  const ms=f.measurements
  requireThat(Array.isArray(ms)&&ms.length<=10,'每帧最多十个量测通道')
  ms.forEach(checkChannel)
  const layouts=new Set(ms.map(m=>m.layout).filter(Boolean))
  requireThat(layouts.size<=1,'同帧 EPD 布置不一致')
  requireThat(!layouts.size||layouts.has('asml')||!ms.some(m=>/^E[56]$/.test(m.channel)),'探头编号超出布置')
  requireThat(new Set(ms.map(m=>m.channel)).size===ms.length,'同一帧含重复通道')
 }
 if(f.actuators!==undefined){
  shape(f.actuators,'x y z interlock requestId','执行器反馈')
  if(f.actuators.requestId!==undefined)key(f.actuators.requestId)
  requireThat(['open','blocked','unknown'].includes(f.actuators.interlock)&&['x','y','z'].every(k=>f.actuators[k]===undefined||Number.isFinite(f.actuators[k])),'执行器反馈无效')
 }
 return f
}
export function same(a,b){
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
// Keep insertion cursor independent from source sequence and UTC order.
// Stage a whole batch before changing the known-good run.
export class RecordSet{
 constructor(meta){Object.assign(this,header(meta));this.frames=[];this.bySeq=new Map();this.shots=new Map();this.bytes=0}
 get meta(){return headerOf(this)}
 pack(){return {...this.meta,frames:this.frames}}
 add(batch){
  requireThat(same(this.meta,header(batch)),'记录编号或时钟变化，请重新连接')
  requireThat(Array.isArray(batch.frames)&&batch.frames.length<=maxFrames,'记录帧数不符合限制')
  const pending=new Map(),shots=new Map()
  let bytes=this.bytes
  for(const f of batch.frames){
   checkFrame(this,f)
   if(f.shot){
    const previous=shots.get(f.shot.id)??this.shots.get(f.shot.id)
    requireThat(!previous||same(previous.shot,f.shot)&&same(previous.inputs,f.inputs),'同一发次的工况或时刻冲突')
    shots.set(f.shot.id,f)
   }
   const old=this.bySeq.get(f.seq)??pending.get(f.seq)
   if(old){requireThat(same(old,f),'同一帧序号的内容冲突 · '+f.seq);continue}
   bytes+=JSON.stringify(f).length+1
   requireThat(bytes<maxBytes-512&&this.frames.length+pending.size<maxFrames,'记录已达分段上限，请切换新记录')
   pending.set(f.seq,f)
  }
  if(pending.size){
   this.bytes=bytes
   for(const [id,f] of shots)this.shots.set(id,f)
   for(const [seq,f] of pending){
    let i=this.frames.length
    while(i&&compareFrames(this.frames[i-1],f)>0)i--
    this.frames.splice(i,0,f);this.bySeq.set(seq,f)
   }
  }
  return Array.from(pending.values())
 }
 nearest(target){
  let lo=0,hi=this.frames.length
  while(lo<hi){
   const m=(lo+hi)>>1
   if(timeOf(this,this.frames[m])<target)lo=m+1
   else hi=m
  }
  if(!lo)return 0
  if(lo===this.frames.length||target-timeOf(this,this.frames[lo-1])<=timeOf(this,this.frames[lo])-target)return lo-1
  return lo
 }
}
const headerOf=({format,id,source,clock,offsetNs,toleranceNs,inputVersion})=>({format,id,source,clock,offsetNs,toleranceNs,inputVersion})
const compareFrames=(a,b)=>BigInt(a.timeNs)<BigInt(b.timeNs)?-1:BigInt(a.timeNs)>BigInt(b.timeNs)?1:a.seq-b.seq
export function unpack(batch){
 const r=new RecordSet(batch)
 r.add(batch);requireThat(r.frames.length,'记录没有采样帧')
 return r
}
export function request(v){
 shape(v,'format requestId inputVersion inputs ppNs timeNs','模型请求')
 requireThat(v.format===MODEL&&v.inputVersion===VERSION&&Number.isFinite(v.ppNs),'模型请求版本或时刻无效')
 key(v.requestId);if(v.timeNs!==undefined)ns(v.timeNs)
 const p=readInputs(v.inputs);checkGate(p,v.ppNs);return p
}
export function response(v,q){
 shape(v,'format requestId provider outputs measurements scene shot','模型响应')
 requireThat(v.format===MODEL&&v.requestId===q.requestId,'模型响应未匹配当前请求')
 key(v.provider);outputs(v.outputs)
 if(v.shot!==undefined)checkShot({offsetNs:'0'},{shot:v.shot,inputs:q.inputs,timeNs:q.timeNs,ppNs:q.ppNs})
 if(v.scene)checkScene(v.scene)
 if(v.measurements!==undefined){
  requireThat(q.timeNs!==undefined,'量测模型必须关联 UTC 时间')
  checkFrame({offsetNs:'0'},{seq:0,inputs:q.inputs,timeNs:q.timeNs,ppNs:q.ppNs,measurements:v.measurements,scene:v.scene})
 }
 return v
}
