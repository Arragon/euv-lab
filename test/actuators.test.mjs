import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {gateway} from '../connect/gateway.mjs'
import {Journal} from '../connect/journal.mjs'
import {demoHeader,virtualFrame,wall} from '../connect/synthetic.mjs'
import {verifyEcho,virtualControl,inputPatch} from '../connect/actuators.mjs'
import {fields,splitSelection} from '../src/config.mjs'
import {readInputs,checkFrame} from '../connect/protocol.mjs'

const inputs=Object.fromEntries(fields.filter(f=>f.kind==='input').map(f=>[f.id,f.value]))
const cmd={run:'A',requestId:'req1',values:{'inputs.x':42,'inputs.seed':52}}
test('Every live input has exactly one write route. Values in read-only sections never become commands',()=>{
 const current={'inputs.seed':77,'inputs.x':41}
 const data={...inputs,...cmd.values,'schupp.S1.theta':86,'source.ifW':300,'output.ifW':222}
 const split=control=>splitSelection(data,current,{mode:'live',control})
 const all=split({kind:'virtual'})
 assert.equal(Object.keys(all.live).length,63)
 assert.deepEqual(all.static,{'schupp.S1.theta':86})
 assert.deepEqual(all.archive,{'source.ifW':300,'output.ifW':222})
 assert.equal(Object.keys(split({kind:'readonly'}).blocked).length,63)
 assert.deepEqual(split({kind:'device',writable:['inputs.x']}).live,{'inputs.x':42})
 for(const k of ['source.readX','output.ce','schupp.S1.theta'])assert.throws(()=>inputPatch({[k]:1}))
 assert.throws(()=>inputPatch({'inputs.seed':200}))
 assert.equal(Object.keys(splitSelection(data,current,{mode:'replay'}).live).length,0)
 assert.equal(Object.keys(splitSelection(data,current,{mode:'live',regression:true,editable:true}).model).length,63)
})
test('Fresh, correlated stream echo required, no axis fallback or false confirmation from echoed setpoints',()=>{
 const ticket={...cmd,afterNs:'1800000000000000000',device:true}
 const f={timeNs:'1800000000000000001',seq:8,inputs:{x:42,seed:52},actuators:{interlock:'open',requestId:'req1',x:42}}
 const read=g=>verifyEcho(ticket,'A',[g])
 assert.equal(verifyEcho(ticket,'B',[f]),null)
 assert.equal(read({...f,timeNs:ticket.afterNs}),null)
 assert.equal(read({...f,actuators:{...f.actuators,requestId:'other'}}),null)
 assert.equal(read({...f,actuators:{...f.actuators,x:undefined}}).fields['inputs.x'].status,'缺少回读')
 assert.equal(read({...f,actuators:{...f.actuators,x:43}}).fields['inputs.x'].status,'回读偏差')
 assert.equal(read({...f,actuators:{...f.actuators,interlock:'unknown'}}).ok,false)
 assert.equal(read({...f,inputs:{seed:51}}).ok,false)
 assert.ok(read(f).ok)
})
test('Virtual dispatch changes subsequent shots only, including all gates, while unselected inputs continue to move',()=>{
 const ctl=virtualControl(),f=virtualFrame(0,'1800000000000000000'),copy=structuredClone(f)
 const ticket=ctl.send(cmd,'A',f)
 const g=virtualFrame(4,'1800000000010000000',undefined,null,ctl.state)
 const h=virtualFrame(4,String(BigInt(g.shot.ppTimeNs)+500n),undefined,500,ctl.state)
 assert.deepEqual(f,copy)
 assert.deepEqual(g.inputs,h.inputs)
 assert.equal(g.inputs.seed,52);assert.equal(g.inputs.x,42);assert.notEqual(g.inputs.y,f.inputs.y)
 assert.equal(readInputs(g.inputs).y,-42)
 assert.ok(verifyEcho({...ticket,values:cmd.values},'A',[g]).ok)
 checkFrame(demoHeader('A'),h)
 assert.throws(()=>checkFrame(demoHeader('A'),{...g,actuators:{...g.actuators,requestId:'bad!'}}))
})
async function open(t,opts){
 const srv=gateway(opts);srv.listen(0,'127.0.0.1');await once(srv,'listening');t.after(()=>srv.close())
 return async (path,body,token,status=200)=>{
  const r=await fetch('http://127.0.0.1:'+srv.address().port+'/v1/'+path,{method:body?(path==='config'?'PATCH':'POST'):'GET',
   body:JSON.stringify(body),headers:{'Content-Type':'application/json',Authorization:'Bearer '+token}})
  const value=await r.json()
  assert.equal(r.status,status,value.error)
  return value
 }
}
test('Device dispatch requires an independent credential, matching current inputs and open interlock. Only ingestion supplies the echo',async t=>{
 const calls=[],journal=new Journal(),run=demoHeader('A','device')
 const device={writable:['inputs.x','inputs.seed'],dispatch:async v=>{calls.push(v);return {requestId:v.requestId,accepted:true}}}
 const req=await open(t,{token:'ing',actuatorToken:'act',configToken:'cfg',actuator:device,liveRun:'A',journal})
 const apply=(data,status=400,token='act')=>req('actuators/apply',data,token,status)
 const f=virtualFrame(2,wall())
 const v={...cmd,expected:{'inputs.x':f.inputs.x,'inputs.seed':f.inputs.seed}}
 const add=(seq,interlock,timeNs=wall(),values={})=>req('frames',{...run,frames:[
  {seq,timeNs,ppNs:500,inputs:f.inputs,actuators:{interlock},...values}]},'ing')
 await add(0,'open','1000')
 await apply(v)
 await add(1,'blocked')
 await apply(v)
 await add(2,'open')
 await apply(v,403,'ing')
 await apply(v,403,'cfg')
 await req('config',{name:'bad',baseVersion:0,values:v.values},'cfg',400)
 await apply({...v,expected:{...v.expected,'inputs.seed':147}})
 await apply({...v,values:{'inputs.y':5},expected:{'inputs.y':f.inputs.y}})
 await apply({...v,run:'other'})
 await apply({...v,values:{...v.values,'schupp.S1.theta':45}})
 assert.equal(calls.length,0)
 const ack=await apply(v,202)
 assert.deepEqual(calls,[v])
 await apply(v)
 assert.equal(calls.length,1)
 const ticket={...ack,values:v.values,device:true},stream=()=>req('stream')
 assert.equal(verifyEcho(ticket,'A',(await stream()).run.frames),null)
 await add(3,'open',wall(),{inputs:{...f.inputs,x:42,seed:52},actuators:{x:41,interlock:'open',requestId:cmd.requestId}})
 assert.equal(verifyEcho(ticket,'A',(await stream()).run.frames).ok,false)
 await add(4,'open',wall(),{inputs:{...f.inputs,x:42,seed:52},actuators:{x:42,interlock:'open',requestId:cmd.requestId}})
 assert.ok(verifyEcho(ticket,'A',(await stream()).run.frames).ok)
 assert.equal((await req('config',undefined,'cfg')).version,0)
})
test('An unconnected device has no write path, demo gateway updates through the next stream frame',async t=>{
 const off=await open(t,{liveRun:'A'})
 await off('actuators/apply',cmd,undefined,403)
 const req=await open(t,{demoMs:0})
 const v=await req('stream')
 assert.equal(v.control.kind,'virtual')
 const ack=await req('actuators/apply',{...cmd,run:v.run.id},undefined,202)
 const next=await req('stream?run='+v.run.id+'&after='+v.cursor)
 assert.ok(verifyEcho({...ack,values:cmd.values},v.run.id,next.run.frames).ok)
})
