import {DatabaseSync} from 'node:sqlite'
import {header,same,requireThat,key,maxBytes,maxFrames,maxBatch,checkFrame} from './protocol.mjs'

// Append order drives resumption. Event time drives playback in RecordSet.
export class Journal{
 constructor(path=':memory:'){
  this.db=new DatabaseSync(path)
  this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
   CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, meta TEXT, n INTEGER DEFAULT 0, bytes INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS events(cursor INTEGER PRIMARY KEY, run TEXT, seq INTEGER, body TEXT, UNIQUE(run,seq));
   CREATE INDEX IF NOT EXISTS events_run ON events(run,cursor)`)
 }
 close(){this.db.close()}
 list(){
  return this.db.prepare('SELECT * FROM runs ORDER BY rowid DESC').all().map(r=>({...JSON.parse(r.meta),count:r.n,bytes:r.bytes}))
 }
 append(batch){
  const db=this.db,meta=header(batch),id=meta.id
  requireThat(Array.isArray(batch.frames)&&batch.frames.length&&batch.frames.length<=maxFrames,'批次为空或过大')
  db.exec('BEGIN IMMEDIATE')
  try{
   const old=db.prepare('SELECT * FROM runs WHERE id=?').get(id)
   if(old)requireThat(same(JSON.parse(old.meta),meta),'记录元数据冲突')
   else db.prepare('INSERT INTO runs(id,meta) VALUES(?,?)').run(id,JSON.stringify(meta))
   const stored=db.prepare('SELECT body FROM events WHERE run=? AND seq=?')
   const first=db.prepare("SELECT body FROM events WHERE run=? AND json_extract(body,'$.shot.id')=? LIMIT 1")
   const put=db.prepare('INSERT INTO events(run,seq,body) VALUES(?,?,?)')
   let n=old?.n??0,bytes=old?.bytes??0
   for(const f of batch.frames){
    checkFrame(meta,f)
    if(f.shot){
     const row=first.get(id,f.shot.id)
     if(row){
      const other=JSON.parse(row.body)
      requireThat(same(other.shot,f.shot)&&same(other.inputs,f.inputs),'同一发次的工况或时刻冲突')
     }
    }
    const prev=stored.get(id,f.seq)
    if(prev){requireThat(same(JSON.parse(prev.body),f),'同序号内容冲突');continue}
    const body=JSON.stringify(f)
    requireThat(body.length<maxBatch-1024,'单帧超出限制')
    bytes+=body.length+1;n++
    requireThat(bytes<maxBytes-512&&n<=maxFrames,'记录已满，请新建分段')
    put.run(id,f.seq,body)
   }
   db.prepare('UPDATE runs SET n=?,bytes=? WHERE id=?').run(n,bytes,id)
   db.exec('COMMIT')
   return {id,added:n-(old?.n??0),count:n,bytes}
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 latest(id){
  const row=this.db.prepare(`SELECT body FROM events WHERE run=?
   ORDER BY CAST(json_extract(body,'$.timeNs') AS INTEGER) DESC,seq DESC LIMIT 1`).get(key(id))
  return row?JSON.parse(row.body):null
 }
 read(id,after=0,stream=false){
  const row=this.db.prepare('SELECT meta FROM runs WHERE id=?').get(key(id))
  requireThat(row,'找不到记录')
  requireThat(Number.isSafeInteger(after)&&after>=0,'游标无效')
  const run={...JSON.parse(row.meta),frames:[]}
  let cursor=after,bytes=0
  for(const item of this.db.prepare('SELECT cursor,body FROM events WHERE run=? AND cursor>? ORDER BY cursor').iterate(id,after)){
   bytes+=item.body.length+1
   if(stream&&(bytes>maxBatch-512||run.frames.length>=64))break
   run.frames.push(JSON.parse(item.body));cursor=item.cursor
  }
  return stream?{cursor,run}:run
 }
}
