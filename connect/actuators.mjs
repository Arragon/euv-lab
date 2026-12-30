// The browser demo and the gateway validate the same public, sparse command.
// Only an acquired frame can confirm an actuator value.
import {key,ns,readInputs,requireThat,same} from './protocol.mjs'
import {byId,checkValues,record} from '../src/config.mjs'

export function previewActuator(v){
 requireThat(v?.dryRun===true,'仅支持预演')
 key(v.requestId);readInputs(v.inputs)
 return {requestId:v.requestId,dryRun:true,executed:false,reason:'NO_ACTUATOR_DRIVER',
  setpoint:{x:v.inputs.x,y:v.inputs.y,z:v.inputs.z}}
}

export function inputPatch(values){
 checkValues(values)
 const patch={}
 for(const [id,n] of Object.entries(values)){
  requireThat(byId.get(id)?.kind==='input','实时下发只接受 inputs.* 设定值')
  patch[id.slice(7)]=n
 }
 return patch
}

export function command(v,run,frame,device=false){
 requireThat(record(v)&&Object.keys(v).every(k=>['requestId','run','values','expected'].includes(k)),'下发字段无效')
 key(v.requestId)
 requireThat(frame&&key(v.run)===run,'实时记录已变化，请重新读取')
 const patch=inputPatch(v.values)
 if(device){
  const expected=inputPatch(v.expected)
  requireThat(same(Object.keys(expected).sort(),Object.keys(patch).sort()),'需提供与下发范围一致的原设定')
  for(const [id,n] of Object.entries(expected))requireThat(frame.inputs[id]===n,'设备设定已变化，请重新预览 · '+id)
 }
 previewActuator({requestId:v.requestId,dryRun:true,inputs:{...frame.inputs,...patch}})
 return patch
}

// A response to POST is only acceptance. Never use an earlier sample,
// another command or an axis setpoint as a substitute for position feedback.
export function verifyEcho(ticket,run,frames){
 if(run!==ticket.run)return null
 const hit=frames.findLast(f=>f.actuators?.requestId===ticket.requestId&&ns(f.timeNs)>ns(ticket.afterNs))
 if(!hit)return null
 const fields={}
 for(const [id,want] of Object.entries(ticket.values)){
  const k=id.slice(7)
  const value=['x','y','z'].includes(k)?hit.actuators[k]:hit.inputs[k]
  const status=ticket.device&&hit.actuators.interlock!=='open'?'联锁未放行':
   !Number.isFinite(value)?'缺少回读':value!==want?'回读偏差':'已确认'
  fields[id]={value,status}
 }
 return {fields,seq:hit.seq,timeNs:hit.timeNs,ok:Object.values(fields).every(f=>f.status==='已确认')}
}

export function virtualControl(){
 let overrides={},requestId
 return {
  get state(){return {overrides,requestId}},
  send(v,run,frame){
   const delta=command(v,run,frame)
   overrides={...overrides,...delta};requestId=v.requestId
   return {requestId,run,afterNs:frame.timeNs,accepted:true}
  }
 }
}
