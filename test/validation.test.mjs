import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {budget,attribution,radiusStats,sensitivity,shotAtSpeed,centered,currentCSV} from '../src/validation.mjs'
import {simulate,defaults,reference,disk} from '../src/model.mjs'
import {parseFile} from '../src/records.mjs'
const read=name=>readFileSync(new URL('../docs/validation/'+name,import.meta.url),'utf8')
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t, a+' vs '+b)
test('archived defaults and centered analytic reconstruction separate CE and aperture',()=>{
 const a=attribution()
 for(const [i,s] of [[2,a.before],[3,a.after]]){
  const data=read('v'+i+'-baseline.json')
  assert.deepEqual(parseFile(data),defaults)
  const r=JSON.parse(data).output
  close(s.ifW,r.ifW,.0001);close(s.sigma,r.sigma,1e-7);close(s.through,r.through,3e-7)
  close(s.overlap,r.overlap,3e-7);close(s.hFactor,1)
 }
 close(a.apertureChange+a.sourceChange,a.difference)
 close(a.difference,-175.90,.001)
 close(a.after.ifW,shotAtSpeed(50).ifW,1e-5)
})
test('truncated Gaussian closed forms independently agree with numerical moments',()=>{
 for(const x of [.1,.5,1,1.7,3,6]){
  const r=disk(x,1,0,0),q=centered(x,1)
  close(r.fraction,q.fraction,3e-7);close(r.sigma,q.sigma,1e-5)
 }
})
test('40 experimental points and within-diameter subset use published velocities',()=>{
 const data=read('liu-fig4a.csv').trim().split(/\r?\n/).slice(1).map(row=>row.split(',').map(Number))
 const a=radiusStats(data),b=radiusStats(data.filter(v=>v[0]<=35))
 assert.equal(a.n,40);assert.equal(b.n,20);close(a.linear.mape,.4962403,1e-6);close(a.capillary.mape,.0501044,1e-6)
 close(b.capillary.mae,5.23425,1e-4);assert.ok(b.capillary.bias>0)
})
test('paired CE and transfer definitions hold with misalignment, contamination, stop and scanner losses',()=>{
 for(const q of [{},{x:100,ppX:30,hours:48},{bias:0,film:2,stop:1},{speed:503,mask:20,pel:71,na:.30}]){
  const p={...defaults,...q},r=simulate(p),a=budget(p,r)
  close(a.transfer,r.ifW/r.plasma);close(a.mirror,r.collect/r.plasma)
  close(a.ifAtTotalCE(r.ce),r.ifW);close(a.inferredCe(r.ifW),r.ce)
  close(a.waferDoseFromIF(r.ifW),r.dose);close(a.laserWafer,r.wafer/r.drive)
  close(a.requiredTransfer(r.ifW),a.transfer)
 }
 const v=budget(defaults,reference)
 close(v.ifAtTotalCE(.05),459.69891,.0001)
 close(v.inferredCe(250),.02719171,1e-7)
})
test('no division by zero in power audit or silent finite inverse at zero response',()=>{
 for(const q of [{seed:0},{stop:0},{rc:0},{spf:0}]){
  const p={...defaults,...q},r=simulate(p)
  assert.ok(sensitivity(p,r).every(row=>row.requiredCE===null))
  assert.doesNotMatch(currentCSV(p,r),/NaN|Infinity/)
 }
})
