import {factory,cal,installCalibration} from '../src/calibration.mjs'
import {schema,CONFIG,pack,unpackConfig,scope,checkedStatic,record,nameOf} from '../src/config.mjs'

// Synchronous sections only. Neither an asynchronous plug-in nor a virtual
// acquisition source inherits a previous client's calibration.
export function localSolve(solve,q,p,values){
 const before={...cal}
 try{installCalibration(values);return solve(q,p)}
 finally{installCalibration(before)}
}
export function configService(db,token){
 if(!token)return null
 db.exec(`CREATE TABLE IF NOT EXISTS lab_config(
  version INTEGER PRIMARY KEY, name TEXT NOT NULL, created TEXT NOT NULL, favorite INTEGER NOT NULL, payload TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS lab_publication(singleton INTEGER PRIMARY KEY, version INTEGER NOT NULL, generation INTEGER NOT NULL);
  INSERT OR IGNORE INTO lab_publication VALUES (1,0,0);`)
 const latest=()=>db.prepare('SELECT COALESCE(max(version),0) AS version FROM lab_config').get().version
 function read(v){
  if(v===0)return {...pack('出厂静态参数',factory),created:null,version:0,favorite:false}
  const row=number(v)&&db.prepare('SELECT * FROM lab_config WHERE version=?').get(v)
  if(!row)throw Error('找不到配置版本')
  return {format:CONFIG,version:v,created:row.created,name:row.name,favorite:!!row.favorite,values:JSON.parse(row.payload)}
 }
 const number=x=>Number.isSafeInteger(x)&&x>0
 const publication=()=>db.prepare('SELECT version,generation FROM lab_publication').get()
 const active=()=>{const p=publication();return {...read(p.version),generation:p.generation}}
 const broadcast=v=>db.prepare('UPDATE lab_publication SET version=?,generation=generation+1 WHERE singleton=1').run(v)
 const transaction=fn=>{
  db.exec('BEGIN IMMEDIATE')
  try{const a=fn();db.exec('COMMIT');return a}catch(e){db.exec('ROLLBACK');throw e}
 }
 async function handle(req,path,query,body,send){
  const method=req.method
  if(method==='GET'&&path==='/active'){
   const p=publication()
   return send(200,query.get('since')===String(p.generation)?{...p,unchanged:true}:active())
  }
  if(req.headers.authorization!=='Bearer '+token)return send(403,{error:'需要独立的配置授权'})
  if(method==='GET'){
   if(path==='/schema')return send(200,schema())
   if(path==='/history'){
    const before=Number(query.get('before')||Number.MAX_SAFE_INTEGER)
    if(!number(before))throw Error('before 需为版本号')
    const rows=db.prepare('SELECT version,name,created,favorite FROM lab_config WHERE version<? AND favorite>=? ORDER BY version DESC LIMIT 100').all(before,Number(query.get('favorite')==='1'))
    return send(200,{items:rows.map(r=>({...r,favorite:!!r.favorite})),...publication(),latest:latest()})
   }
   if(path===''){
    const v=read(query.has('version')?Number(query.get('version')):latest())
    if(query.has('select'))v.values=scope(v.values,query.getAll('select'))
    return send(200,v)
   }
  }
  const routes={'PATCH ':['name','baseVersion','values','select','refresh','favorite'],
    'POST /import':['name','baseVersion','config','select','refresh','favorite','fromVersion'],
    'POST /refresh':['version'],'POST /favorite':['version','favorite']}
  const keys=routes[method+' '+path]
  if(!keys)return send(404,{error:'配置接口不存在'})
  const x=await body(req)
  if(!record(x)||Object.keys(x).some(k=>!keys.includes(k)))throw Error('请求字段不符合接口约定')
  for(const k of ['favorite','refresh'])if(k in x&&typeof x[k]!=='boolean')throw Error(k+' 必须是布尔值')
  const result=transaction(()=>{
   const head=latest()
   if(path==='/favorite'){
    if(!number(x.version)||typeof x.favorite!=='boolean')throw Error('需要配置版本和收藏状态')
    read(x.version)
    db.prepare('UPDATE lab_config SET favorite=? WHERE version=?').run(+x.favorite,x.version)
    return read(x.version)
   }
   if(path==='/refresh'){
    if(!Number.isSafeInteger(x.version)||x.version<0)throw Error('请指定发布版本 version')
    read(x.version);broadcast(x.version)
    return active()
   }
   if(x.baseVersion!==head)return {conflict:true,latest:head,error:'配置版本已变化，重新读取后合并'}
   if(path==='/import'&&('config' in x)===('fromVersion' in x))throw Error('仅指定 config 或 fromVersion 之一')
   const source=path==='/import'?('fromVersion' in x?read(x.fromVersion):unpackConfig(x.config)):x
   const name=nameOf(x.name??source.name),base=read(head).values
   if(!record(source.values))throw Error('需要 values 对象')
   const patch=scope(source.values,x.select)
   const values=checkedStatic(patch,base)
   const v=head+1
   db.prepare('INSERT INTO lab_config VALUES (?,?,?,?,?)').run(v,name,new Date().toISOString(),Number(x.favorite===true),JSON.stringify(values))
   if(x.refresh===true)broadcast(v)
   return {...read(v),activeVersion:publication().version,generation:publication().generation,changed:Object.keys(patch).filter(k=>values[k]!==base[k])}
  })
  return send(result.conflict?409:200,result)
 }
 return {active,handle}
}
