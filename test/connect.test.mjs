import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {RecordSet,timeOf,alignment,readInputs,unpack,request,response,MODEL,stamp,ns} from '../connect/protocol.mjs'
import {demoHeader,virtualFrame} from '../connect/synthetic.mjs'
import {Journal} from '../connect/journal.mjs'
import {gateway} from '../connect/gateway.mjs'
const t=1767225600123456789n
const meta=demoHeader('abc')
const batch=(...frames)=>({...meta,frames})
const f=(seq,dt=seq)=>virtualFrame(seq,String(t+BigInt(dt)))
const q={format:MODEL,requestId:'t1',inputVersion:'5.2.0',inputs:f(1).inputs,ppNs:100}
test('Capture: ns precision, signed offsets, nearest event and repeat sequence',()=>{
 const r=new RecordSet(meta)
 r.add(batch(f(3,4),f(1),f(2),f(0),f(2)))
 assert.equal(r.frames.length,4)
 assert.deepEqual(r.frames.map(v=>v.seq),[0,1,2,3])
 assert.equal(r.nearest(t+3n),2)
 assert.equal(r.nearest(t+4n),3)
 assert.equal(timeOf(r,r.frames[0]),t)
 assert.equal(stamp(t),'2026-01-01 00:00:00.123456789')
 assert.throws(()=>ns(Number(t)))
 assert.throws(()=>ns('1.23e15'))
 assert.throws(()=>r.add(batch(f(5),f(1,3))))
 assert.equal(r.frames.length,4)
 assert.throws(()=>r.add({...batch(f(4)),clock:'different'}))
})
test('Capture: aligned time has per-instrument tolerance and quality gates',()=>{
 const r={...meta,offsetNs:'50'},frame=f(0)
 const m={...frame.measurements[0],timeNs:String(t+300n),offsetNs:'-50'}
 assert.equal(alignment(r,frame,m).dt,200n)
 assert.ok(alignment(r,frame,m).valid)
 assert.equal(alignment(r,frame,{...m,offsetNs:'-49'}).status,'超时差')
 assert.equal(alignment(r,frame,{...m,quality:'bad'}).valid,false)
 assert.equal(alignment(r,f(5),f(5).measurements[2]).valid,false)
})
test('Wire inputs use chamber axes, no silent clipping or default values',()=>{
 const frame=f(0),internal=readInputs(frame.inputs)
 assert.equal(internal.x,frame.inputs.y)
 assert.equal(internal.y,-frame.inputs.x)
 assert.throws(()=>readInputs({...frame.inputs,link:undefined}))
 assert.throws(()=>readInputs({...frame.inputs,x:9000}))
 assert.throws(()=>unpack(batch({...frame,outputs:{ce:1.02}})))
 assert.throws(()=>unpack(batch({...frame,measurements:[frame.measurements[0],frame.measurements[0]]})))
 assert.throws(()=>unpack(batch({...frame,measurements:[{...frame.measurements[0],width:5}]})))
 assert.throws(()=>unpack(batch({...frame,timeNs:1700000000000000001})))
 assert.throws(()=>request({...q,inputVersion:'6.0.0'}))
 assert.throws(()=>response({format:MODEL,requestId:'old',provider:'solver',outputs:{ifW:75}},q))
})
test('Journal: atomic append, late event, independent cursor and durable restart',()=>{
 const folder=mkdtempSync(join(tmpdir(),'euv-'))
 try{
  const file=join(folder,'rec.sqlite'),j=new Journal(file)
  j.append(batch(f(2)))
  const first=j.read('abc',0,true)
  assert.throws(()=>j.append(batch(f(9),f(2,4))))
  assert.equal(j.list()[0].count,1)
  j.append(batch(f(2),f(0)))
  assert.deepEqual(j.read('abc',first.cursor,true).run.frames.map(v=>v.seq),[0])
  j.close()
  const after=new Journal(file)
  assert.deepEqual(unpack(after.read('abc')).frames.map(v=>v.seq),[0,2]);after.close()
 }finally{rmSync(folder,{recursive:true,force:true})}
})
test('Gateway: read and append, no unauthorized write, real model seam and actuator dry run',async ctx=>{
 const server=gateway({demoMs:0,token:'test',liveRun:'abc',model:async(q,p)=>({requestId:q.requestId,format:MODEL,provider:'test-adapter',outputs:{ifW:p.seed}})})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 ctx.after(()=>server.close())
 const get=(path,body,headers={})=>fetch('http://127.0.0.1:'+server.address().port+'/v1/'+path,body?{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)}:{})
 assert.equal((await get('frames',batch(f(0)))).status,403)
 assert.equal((await get('frames',batch(f(0)),{authorization:'Bearer test'})).status,200)
 assert.equal((await (await get('history')).json()).runs[0].id,'abc')
 assert.deepEqual((await (await get('history?id=abc')).json()).frames,[f(0)])
 const live=await (await get('stream')).json()
 assert.equal(live.run.frames[0].timeNs,String(t))
 assert.equal((await (await get('stream?after='+live.cursor+'&run=abc')).json()).run.frames.length,0)
 assert.equal((await (await get('model',q)).json()).outputs.ifW,q.inputs.seed)
 assert.equal((await get('model',q,{origin:'http://other.test'})).status,403)
 assert.equal((await get('actuators/preview',q)).status,400)
 assert.equal((await (await get('actuators/preview',{...q,dryRun:true})).json()).executed,false)
 assert.equal((await get('actuators/write',q)).status,404)
})
