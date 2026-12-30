import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fields,byId,checkedStatic,checkValues,readings,scope,pack,liveInputs,unpackConfig,sourceFields} from '../src/config.mjs'
import {factory,cal,installCalibration} from '../src/calibration.mjs'
import {simulate,workbenchDefaults as p} from '../src/model.mjs'
import {snapshot} from '../src/records.mjs'
import {detector,receiver} from '../src/epd.mjs'
import {ports,observation} from '../src/observation.mjs'
import {grid} from '../connect/compare.mjs'
import {gateway} from '../connect/gateway.mjs'
import {Journal} from '../connect/journal.mjs'
import {virtualFrame} from '../connect/synthetic.mjs'
import {MODEL} from '../connect/protocol.mjs'
const bad=(x)=>assert.throws(()=>checkValues(x))
test('Configuration catalog is exhaustive for public inputs, outputs and ports, preserves public X/Y',()=>{
 const s=snapshot({...p,x:31,y:-47})
 const values=readings(s)
 assert.equal(byId.size,fields.length)
 assert.equal(values['inputs.x'],47)
 assert.equal(values['inputs.y'],31)
 assert.equal(Object.keys(scope(values,['kind:input'])).length,Object.keys(s.inputs).length)
 assert.equal(Object.keys(scope(values,['kind:output'])).length,Object.keys(s.output).length)
 assert.deepEqual(scope(values,['kind:static']),factory)
 assert.equal(Object.keys(scope(values,['part:schupp.S1'])).length,6)
 assert.deepEqual(liveInputs(p,values),{...p,x:31,y:-47})
 assert.deepEqual(unpackConfig(JSON.parse(JSON.stringify(pack('A',values)))),{name:'A',values})
 for(const k of ['x','__proto__','unknown.thing'])bad({[k]:1})
 for(const x of [null,NaN,'80',Infinity,161])bad({'inputs.seed':x})
 bad({'inputs.link':.2});bad({'scam.span':2})
 assert.throws(()=>checkedStatic({'amp.ppRef':8}))
 assert.throws(()=>checkedStatic({'inputs.x':7}))
 assert.throws(()=>scope(values,null))
 assert.throws(()=>scope(values,[]))
 assert.throws(()=>scope(values,['schupp.S1.notFound']))
 assert.throws(()=>checkedStatic({'output.ce':7}))
 assert.throws(()=>checkedStatic({'source.ifW':7}))
 assert.deepEqual(sourceFields({outputs:{ifW:0}}),{'source.ifW':0})
 assert.equal(sourceFields({})['source.ifW'],undefined)
})
test('Calibration changes physical observables, projection and independent EPD geometry, then restores baseline',()=>{
 const r=simulate(p),a=grid(p,r,p.delay*1000+17)
 const port=ports.S1,prior=[...port.n],old=receiver(detector('cymer','E1'))
 try{
  installCalibration(checkedStatic({'schupp.S1.theta':72,'schupp.S1.phi':240,'schupp.S1.roll':9,
   'schupp.S1.offsetU':22,'cymer.E1.distance':600,'cymer.P1.theta':100,'pcam.span':700,
   'ffa.focal':450,'collector.omega':3.2,'drop.speed':60,'scam.gate':3}))
  const b=simulate(p),g=grid(p,b,p.delay*1000+17)
  assert.equal(port,ports.S1);assert.notDeepEqual(port.n,prior)
  for(const v of [port.u,port.v,port.n])assert.ok(Math.abs(Math.hypot(...v)-1)<1e-10)
  assert.equal(b.pitch,60*1000/p.freq);assert.ok(Math.abs(b.w0/r.w0-.9)<1e-10)
  assert.notEqual(b.ifW,r.ifW)
  assert.notEqual(a.pair.views[0].image.total,g.pair.views[0].image.total)
  assert.equal(observation('P1',g.pair).width,700)
  assert.equal(observation('S1',g.pair).shutter,3)
  assert.notDeepEqual(observation('S1',g.pair).origin,g.pair.origin)
  assert.ok(receiver(detector('cymer','E1')).omega<old.omega)
  assert.equal(receiver(detector('schupp','E1')).omega,old.omega)
 }finally{installCalibration(factory)}
 assert.deepEqual(simulate(p),r)
})
test('Configuration gateway separates tokens, static staging, publishing, rollback and live ownership',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'euv-config-')),path=join(dir,'temp.sqlite')
 let server,root
 async function open(){
  server=gateway({journal:new Journal(path),configToken:'config',token:'frames'})
  server.listen(0,'127.0.0.1');await once(server,'listening')
  root='http://127.0.0.1:'+server.address().port+'/v1'
 }
 async function close(){server.close();await once(server,'close')}
 await open()
 t.after(async()=>{if(server.listening)await close();rmSync(dir,{recursive:true,force:true})})
 const req=async (path='',method='GET',data,status=200,token='config')=>{
  const res=await fetch(root+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(data)})
  const v=await res.json();assert.equal(res.status,status,JSON.stringify(v).slice(0,210));return v
 }
 const c='/config',data={name:'标定 01',baseVersion:0,values:{'collector.omega':3}}
 await req(c,'PATCH',data,403,'frames')
 await req('/frames','POST',{},403)
 assert.equal((await req(c+'/schema')).fields.length,fields.length)
 for(const id of ['inputs.x','output.ifW','source.ifW','bogus']){
  await req(c,'PATCH',{...data,values:{'collector.omega':.5,[id]:1}},400)
 }
 assert.equal((await req(c)).version,0)
 const f=virtualFrame(1,'1800000000000000000')
 const solve=()=>req('/model','POST',{format:MODEL,requestId:'cfg-test',inputVersion:'5.2.0',inputs:f.inputs,ppNs:f.ppNs})
 const a=await solve()
 assert.equal((await req(c,'PATCH',data)).version,1)
 assert.deepEqual((await solve()).outputs,a.outputs)
 await req(c,'PATCH',data,409)
 assert.equal((await req(c+'/refresh','POST',{version:1})).generation,1)
 assert.notEqual((await solve()).outputs.ifW,a.outputs.ifW)
 assert.deepEqual(cal,factory)
 assert.equal((await req(c+'/active?since=1')).unchanged,true)
 const config=pack('mixed',{'inputs.x':111,'collector.omega':4,'cymer.E1.diameter':6})
 await req(c+'/import','POST',{baseVersion:1,config},400)
 const b=await req(c+'/import','POST',{baseVersion:1,config,select:['part:cymer.E1'],favorite:true,refresh:true})
 assert.equal(b.values['collector.omega'],3);assert.equal(b.values['cymer.E1.diameter'],6)
 assert.equal(b.activeVersion,2)
 assert.deepEqual((await req(c+'?select=cymer.E1.diameter')).values,{'cymer.E1.diameter':6})
 assert.equal((await req(c+'/history?favorite=1')).items.length,1)
 await close();await open()
 assert.equal((await req(c+'/active')).generation,2)
 await req(c+'/favorite','POST',{version:2,favorite:false})
 assert.equal((await req(c+'/history?favorite=1')).items.length,0)
 await req(c+'/import','POST',{name:'recover',baseVersion:2,fromVersion:0,select:['system:collector'],refresh:true})
 assert.deepEqual((await solve()).outputs,a.outputs)
})
