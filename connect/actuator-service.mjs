import {command} from './actuators.mjs'
import {timeOf,requireThat} from './protocol.mjs'
import {byId} from '../src/config.mjs'

// No physical driver is bundled. The bridge only accepts a server-provided
// allowlist and never gives a plug-in the config, ingest or actuator token.
export function deviceService(journal,run,driver){
 const writable=driver.writable
 requireThat(Array.isArray(writable)&&writable.length&&writable.every(id=>byId.get(id)?.kind==='input')&&
  typeof driver.dispatch==='function','执行器模块需导出 writable 和 dispatch')
 const db=journal.db
 db.exec('CREATE TABLE IF NOT EXISTS actuator_requests(request TEXT PRIMARY KEY, run TEXT, created TEXT)')
 const claim=db.prepare('INSERT OR IGNORE INTO actuator_requests VALUES (?,?,?)')
 let busy=false
 return {writable:[...writable],async submit(v){
  requireThat(!busy,'上一次下发尚未返回')
  const meta=journal.list().find(r=>r.id===run)
  requireThat(meta?.source==='device','仅允许写入配置的设备流')
  const f=journal.latest(run)
  command(v,run,f,true)
  requireThat(Object.keys(v.values).every(id=>writable.includes(id)),'所选参数超出设备授权范围')
  requireThat(f.actuators?.interlock==='open','设备联锁未放行')
  const age=BigInt(Date.now())*1000000n-timeOf(meta,f)
  requireThat(age>=-100000000n&&age<=5000000000n,'设备帧过期或时钟异常')
  requireThat(claim.run(v.requestId,run,new Date().toISOString()).changes===1,'请求号已使用，请检查原请求回读')
  busy=true
  try{
   const signal=AbortSignal.timeout(5000)
   const ack=await Promise.race([Promise.resolve().then(()=>driver.dispatch(structuredClone(v),{signal})),
    new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error()),{once:true}))])
   requireThat(ack?.accepted===true&&ack.requestId===v.requestId,'未受理')
   return {accepted:true,requestId:v.requestId,run,afterNs:f.timeNs}
  }catch{throw Error('未获设备受理确认，请检查回读，勿重复下发')}
  finally{busy=false}
 }}
}
