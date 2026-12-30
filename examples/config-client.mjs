// Node 24, no extra dependencies. This client never posts frames or actuator commands.
import {readFile} from 'node:fs/promises'
import {parseArgs} from 'node:util'
import {checkedStatic,scope,unpackConfig} from '../src/config.mjs'

async function main(){
 const {values:opt}=parseArgs({options:{
  file:{type:'string'},name:{type:'string'},select:{type:'string',multiple:true},
  set:{type:'string',multiple:true},base:{type:'string'},publish:{type:'boolean'},
  refresh:{type:'string'},favorite:{type:'boolean'}
 }})
 const {CONFIG_TOKEN,CONFIG_URL='http://127.0.0.1:4317'}=process.env
 const url=new URL(CONFIG_URL)
 if(!CONFIG_TOKEN)throw Error('请通过环境变量提供 CONFIG_TOKEN')
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||
    !(url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))
  throw Error('CONFIG_URL 需为本机 HTTP 或受信任的 HTTPS 服务根地址')
 async function api(path='',method='GET',data){
  const r=await fetch(url.origin+'/v1/config'+path,{method,redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{Authorization:'Bearer '+CONFIG_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(data)})
  const v=await r.json()
  if(!r.ok)throw Error('HTTP '+r.status+' '+v.error+(v.latest!=null?' · 最新版本 '+v.latest:''))
  return v
 }
 function version(s){
  if(!/^(0|[1-9]\d*)$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error('版本号需为非负整数')
  return Number(s)
 }
 if(opt.refresh!==undefined){
  if(Object.keys(opt).length!==1)throw Error('--refresh 需单独指定已保存的版本号')
  const {name,version:v,generation}=await api('/refresh','POST',{version:version(opt.refresh)})
  return console.log({name,activeVersion:v,generation})
 }
 if(opt.file&&opt.set)throw Error('--file 与 --set 只选一个')
 if(!opt.file&&!opt.set){
  if(Object.keys(opt).length)throw Error('请指定 --file 或 --set')
  return console.log(await api('/history'))
 }
 const head=await api()
 const doc=opt.file?JSON.parse(await readFile(opt.file,'utf8')):null
 const raw=opt.file?unpackConfig(doc).values:Object.fromEntries(opt.set.map(pair=>{
  const i=pair.indexOf('=')
  if(i<1||!pair.slice(i+1).trim())throw Error('需要 --set 参数路径=数值')
  return [pair.slice(0,i),Number(pair.slice(i+1))]
 }))
 const patch=scope(raw,opt.select)
 checkedStatic(patch,head.values)
 console.log('最新保存版本',head.version)
 console.table(Object.entries(patch).map(([id,value])=>({id,current:head.values[id],value})))
 if(opt.base===undefined){
  if(opt.publish||opt.favorite)throw Error('保存需明确指定 --base 版本号')
  return console.log('仅预览，未写入')
 }
 const data={baseVersion:version(opt.base),name:opt.name??doc?.name,select:opt.select,
  favorite:!!opt.favorite,refresh:!!opt.publish}
 if(!data.name)throw Error('请指定 --name 配置名称')
 const {version:v,changed,activeVersion,generation}=opt.file?
  await api('/import','POST',{...data,config:doc}):await api('','PATCH',{...data,values:raw})
 console.log({version:v,changed,activeVersion,generation})
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
