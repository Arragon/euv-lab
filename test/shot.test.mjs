import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unpack,timeOf,readInputs} from '../connect/protocol.mjs'
import {adjacent,marksFor} from '../connect/shot.mjs'
import {clock} from '../src/timeline.mjs'
import {simulate} from '../src/model.mjs'
const load=()=>JSON.parse(readFileSync('fixtures/shots.json','utf8'))
test('Step among actual shot IDs while keeping all sample gates and UTC precision',()=>{
 const r=unpack(load()),f=r.frames
 assert.equal(r.shots.size,3)
 assert.equal(f.length,15)
 assert.equal(timeOf(r,f[2])-BigInt(f[0].shot.ppTimeNs),2000n)
 assert.equal(adjacent(f,0,1,0,14),5)
 assert.equal(adjacent(f,8,-1,0,14),4)
 assert.equal(adjacent(f,8,10,0,12),12)
 const p=readInputs(f[0].inputs),c=clock(p,simulate(p))
 assert.equal(marksFor(c,f[0].shot).find(m=>m[0]==='rp')[3],true)
 assert.equal(marksFor(c,f[5].shot).find(m=>m[0]==='euv')[3],false)
})
test('Reject inconsistent gate, unordered pulses and conflicting events, allow legacy frames',()=>{
 for(const change of [h=>h.ppTimeNs='0',h=>h.eventsNs.rp=2001,h=>h.eventsNs.mp=1999,h=>h.eventsNs.peak=NaN,h=>h.eventsNs.euv=9999,h=>h.id='']){
  const run=load();change(run.frames[1].shot)
  assert.throws(()=>unpack(run))
 }
 const run=load();for(const f of run.frames)delete f.shot
 assert.equal(unpack(run).shots.size,0)
 assert.equal(adjacent(run.frames,0,1,0,14),1)
})
import {Journal} from '../connect/journal.mjs'
test('Gateway rolls back a whole batch when an existing shot is inconsistent',()=>{
 const journal=new Journal()
 try{
  const r=load()
  journal.append({...r,frames:r.frames.slice(0,1)})
  r.frames[2].shot.eventsNs.mp=1999
  assert.throws(()=>journal.append({...r,frames:r.frames.slice(1,3)}),/冲突/)
  assert.equal(journal.read(r.id).frames.length,1)
 }finally{journal.close()}
})
test('Linear and segmented rails address the same shot times with measured and estimated gates',()=>{
 const frames=unpack(load()).frames
 for(const f of [frames[0],frames[5]]){
  const p=readInputs(f.inputs),c=clock(p,simulate(p))
  for(const [key,t,,real] of marksFor(c,f.shot)){
   assert.equal(real,key==='pp'||Object.hasOwn(f.shot.eventsNs,key))
   for(const linear of [false,true])assert.ok(Math.abs(c.time(c.percent(t,linear),linear)-t)<1e-7)
  }
 }
})
import {chamberPulses} from '../study/chamber-life.mjs'
import {shotAt} from '../src/timeline.mjs'
test('The comparison silhouettes match the instantaneous cold state at each nominal event, including retimed shots',()=>{
 const f=unpack(load()).frames[0]
 for(const delay of [1.65,2,2.75]){
  const p={...readInputs(f.inputs),delay},r=simulate(p)
  for(const event of chamberPulses(p,r).filter(Boolean)){
   const q=shotAt(p,r,event.t)
   assert.equal(q.diameter,2*event.radius)
   assert.equal(q.angle,event.tilt)
   assert.ok(q.xyz.every((v,i)=>Math.abs(event.centerXYZ[i]-v)<1e-8))
  }
 }
})
import {phaseTime,phaseGate} from '../connect/shot.mjs'
import {sampleAt} from '../connect/compare.mjs'
test('Locks use the selected shot event, not model MP, UTC arrival, nearest frame or seq',()=>{
 const run=unpack(load()),f=run.frames[5],src={run,f},c={mp:1950,start:-200,end:2200}
 const lock={ref:'mp',offset:21}
 assert.equal(phaseTime(lock,null,c),1971)
 assert.equal(phaseGate('P',lock,c,src).frame,run.frames[8])
 assert.equal(phaseGate('P',lock,c,{...src,bounds:()=>[5,7]}).issue,'同发缺测')
 assert.equal(phaseGate('S',{ref:'rp',offset:0},c,src).frame,run.frames[6])
 assert.equal(phaseGate('S',{ref:'mp',offset:-160},c,src).frame,run.frames[6])
 assert.equal(phaseGate('P',{ref:'euv',offset:0},c,src).error,'未报节点')
 assert.equal(phaseGate('P',lock,c,{run,f:{ppNs:2021}}).error,'无发次')
 assert.equal(phaseGate('S',{ref:'pp',offset:-202},c,null).error,'超出循环')
 assert.equal(phaseGate('P',null,c,src),null)
 const missing=run.frames.splice(8,1)[0]
 assert.equal(phaseGate('P',lock,c,src).issue,'同发缺测')
 run.frames.push({...missing,ppNs:2021.01})
 assert.equal(phaseGate('P',lock,c,src).issue,'同发缺测')
 run.frames.push(missing)
 assert.equal(phaseGate('P',lock,c,src).frame,missing)
})
test('EPD samples use the same shot, measured MP and the waveform support, independently of exposure',()=>{
 const m={channel:'E1',startNs:1,periodNs:2,data:[1,3,8]}
 const f={shot:{id:'x',ppTimeNs:'120000',eventsNs:{mp:1981}},ppNs:0}
 const w={...f,measurements:[m]},src={f,run:{frames:[f,w]}},c={mp:2000}
 const v=phaseGate('E',{ref:'pp',offset:1985},c,src)
 assert.equal(v.frame,w)
 assert.equal(v.dt,4)
 assert.equal(sampleAt(m,v.dt),5.5)
 assert.equal(phaseGate('E',{ref:'mp',offset:6},c,src).issue,'超出波形')
 assert.equal(sampleAt(m,6),null)
 delete f.shot.eventsNs.mp
 assert.equal(phaseGate('E',{ref:'pp',offset:1985},c,src).error,'未报 MP')
})
