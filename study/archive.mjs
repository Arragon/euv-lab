import {unpack,same,requireThat} from '../connect/protocol.mjs'

// Append frames by (record, sequence). Readers never observe a half-written batch.
const finish=tx=>new Promise((ok,no)=>{
 tx.oncomplete=()=>ok()
 tx.onabort=()=>no(tx.error||new Error('本机记录写入失败'))
})
const request=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})
export function archive(warn){
 const cache=new Map(),catalog=new Map()
 let db,last=Promise.resolve(),failed=false
 function fallback(){
  if(failed)return
  failed=true;warn('浏览器存储不可用，仅本页保留。请及时导出记录。')
 }
 const ready=(async()=>{
  try{
   const q=indexedDB.open('euv.lab.history.v1',1)
   q.onupgradeneeded=()=>{
    q.result.createObjectStore('catalog',{keyPath:'id'})
    q.result.createObjectStore('frames',{keyPath:['id','seq']}).createIndex('run','id')
   }
   db=await request(q)
   for(const entry of await request(db.transaction('catalog').objectStore('catalog').getAll()))if(!catalog.has(entry.id))catalog.set(entry.id,entry)
  }catch{fallback()}
 })()
 function write(r,added){
  if(!added.length)return
  const entry={...r.meta,count:r.frames.length,updated:Date.now(),timeNs:r.frames[0].timeNs}
  catalog.set(r.id,entry);cache.set(r.id,r)
  last=last.then(async()=>{
   await ready
   if(failed)return
   const tx=db.transaction(['catalog','frames'],'readwrite')
   const done=finish(tx)
   const store=tx.objectStore('frames')
   tx.objectStore('catalog').put(entry)
   for(const f of added)store.add({id:r.id,seq:f.seq,f})
   await done
   if(cache.size>3)cache.delete(cache.keys().next().value)
  }).catch(fallback)
 }
 async function read(id){
  await ready
  if(cache.has(id))return cache.get(id)
  const entry=catalog.get(id)
  requireThat(entry&&db,'无法读取这次记录')
  const {updated,count,timeNs,...meta}=entry
  const data=await request(db.transaction('frames').objectStore('frames').index('run').getAll(id))
  requireThat(data.length===count,'记录不完整，请重新导入')
  const r=unpack({...meta,frames:data.map(v=>v.f)})
  cache.set(id,r)
  return r
 }
 async function merge(batch){
  const candidate=unpack(batch)
  await ready
  if(!catalog.has(candidate.id)){write(candidate,candidate.frames);return candidate}
  const r=await read(candidate.id)
  requireThat(same(r.meta,candidate.meta),'此编号已用于其他数据源')
  const added=r.add(batch);write(r,added);return r
 }
 return {ready,read,write,merge,has:id=>catalog.has(id),list:()=>Array.from(catalog.values()).sort((a,b)=>b.updated-a.updated),get failed(){return failed}}
}
