import {test} from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,parseFile,csv} from '../src/records.mjs'
import {defaults} from '../src/model.mjs'
test('export/import roundtrip, unit coverage and invalid records',()=>{
 const p={...defaults,x:105},a=snapshot(p)
 assert.deepEqual(Object.keys(a.output).sort(),Object.keys(a.outputUnits).sort())
 a.output.ifW=-100
 assert.deepEqual(parseFile(JSON.stringify(a)),p)
 assert.ok(csv(p).includes('inputs,x,105,µrad'))
 for(const t of [null,'{',JSON.stringify({...a,version:'0'}),JSON.stringify({...a,inputs:{...p,seed:NaN}})])assert.throws(()=>parseFile(t))
})
