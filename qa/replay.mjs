import {strict as assert} from "node:assert"
import {readFileSync,readdirSync} from "node:fs"
import {parseFile,snapshot,csv} from "../src/records.mjs"
const dir=new URL("../examples/",import.meta.url)
const read=name=>readFileSync(new URL(name,dir),"utf8")
const eq=(x,y,key)=>assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=1e-10*Math.max(1,Math.abs(x),Math.abs(y)),key)
const names=readdirSync(dir).filter(f=>f.endsWith(".json"))
assert.equal(names.length,17)
for(const f of names){
 const text=read(f),data=JSON.parse(text),inputs=parseFile(text),current=snapshot(inputs)
 for(const key of ['version','model','inputs','inputUnits','outputUnits'])assert.deepEqual(data[key],current[key])
 assert.deepEqual(Object.keys(data.output).sort(),Object.keys(current.output).sort())
 for(const [key,value] of Object.entries(current.output))eq(value,data.output[key],f+'/'+key)
 const rows=s=>s.trim().split(/\r?\n/).map(line=>line.split(','))
 const stored=rows(read(f.replace('.json','.csv'))),generated=rows(csv(inputs))
 assert.equal(stored.length,generated.length)
 for(const [i,[section,k,v,unit]] of generated.entries()){
  const [s0,k0,v0,u0]=stored[i]
  assert.deepEqual([section,k,unit],[s0,k0,u0])
  if(i===0)assert.equal(v,v0)
  else eq(+v,+v0,f+'/CSV/'+k)
 }
 console.log(f,current.output.ifW.toFixed(2),'W')
}
