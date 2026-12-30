// Local development fixture uploader. The token is never passed to the UI.
import {readFile} from 'node:fs/promises'
import {unpack,maxBatch} from './protocol.mjs'
const token=process.env.INGEST_TOKEN
if(!token)throw Error('请在本地终端设置 INGEST_TOKEN')
const file=process.argv[2]||new URL('../fixtures/lab-run.json',import.meta.url)
const r=unpack(JSON.parse(await readFile(file,'utf8')))
for(const f of r.frames){
 const body=JSON.stringify({...r.meta,frames:[f]})
 if(Buffer.byteLength(body)>maxBatch)throw Error('需减小单帧尺寸')
 const res=await fetch('http://127.0.0.1:'+Number(process.env.PORT||4317)+'/v1/frames',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body})
 const v=await res.json()
 if(!res.ok)throw Error(v.error||'写入失败')
 console.log(v.id,'seq',f.seq,'added',v.added,'total',v.count)
 if(process.env.PACE_MS)await new Promise(ok=>setTimeout(ok,Number(process.env.PACE_MS)))
}
