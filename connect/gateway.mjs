import {configService,localSolve} from './config-service.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Journal} from './journal.mjs'
import {requireThat,request,response,maxBatch} from './protocol.mjs'
import {solve,demoHeader,virtualFrame,wall} from './synthetic.mjs'

import {previewActuator,virtualControl} from './actuators.mjs'
import {deviceService} from './actuator-service.mjs'
export {previewActuator}
async function body(req){
 requireThat(req.headers['content-type']?.split(';')[0]==='application/json','需要 application/json')
 const parts=[];let bytes=0
 for await(const c of req){bytes+=c.length;requireThat(bytes<=maxBatch,'请求过大');parts.push(c)}
 return JSON.parse(Buffer.concat(parts).toString())
}
export function gateway({journal=new Journal(),model=solve,token='',configToken='',actuatorToken='',actuator=null,liveRun='',demoMs=500}={}){
 if(configToken&&configToken===token)throw Error('CONFIG_TOKEN 与 INGEST_TOKEN 必须不同')
 if(actuatorToken&&[configToken,token].includes(actuatorToken))throw Error('ACTUATOR_TOKEN 必须独立')
 if(actuator&&(!liveRun||!actuatorToken||!token))throw Error('设备下发需指定 LIVE_RUN、INGEST_TOKEN、ACTUATOR_TOKEN')
 const device=actuator?deviceService(journal,liveRun,actuator):null
 const config=configService(journal.db,configToken)
 let demo=null,seq=0,timer,virtual,lastFrame
 const tick=()=>{
  if(!demo||seq===600){
   virtual=virtualControl()
   demo={...demoHeader('gw-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)),clock:'UTC-gateway-ms'};seq=0
  }
  const next=virtualFrame(seq,wall(),undefined,null,virtual.state)
  journal.append({...demo,frames:[next]});lastFrame=next;seq++
 }
 const srv=createServer(async(req,res)=>{
  const send=(code,data)=>{
   if(res.destroyed)return
   res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
   res.end(JSON.stringify(data))
  }
  try{
   const {pathname,searchParams:params}=new URL(req.url,'http://localhost')
   const method=req.method
   if(req.headers.origin&&!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))return send(403,{error:'请从同源工作台访问'})
   if(method==='GET'&&['/','/index.html','/EUV-Lab-Metrology.html'].includes(pathname)){
    const html=await readFile(new URL('../preview/EUV-Lab-Metrology.html',import.meta.url))
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'})
    return res.end(config?html.toString().replace('<body ','<body data-config-gateway '):html)
   }
   if(pathname==='/v1/config'||pathname.startsWith('/v1/config/')){
    if(!config)return send(403,{error:'未启用配置服务'})
    return await config.handle(req,pathname.slice('/v1/config'.length),params,body,send)
   }
   if(method==='GET'&&pathname==='/v1/history'){
    const id=params.get('id')
    return send(200,id?journal.read(id):{runs:journal.list()})
   }
   if(method==='GET'&&pathname==='/v1/stream'){
    if(!liveRun&&!demo){
     tick()
     if(demoMs)timer=setInterval(()=>{try{tick()}catch(err){clearInterval(timer);console.error(err.message)}},demoMs)
    }
    const id=liveRun||demo.id
    const after=params.get('run')===id?Number(params.get('after')||0):0
    const batch=journal.read(id,after,true)
    const control=!liveRun?{kind:'virtual'}:device&&batch.run.source==='device'?
     {kind:'device',writable:device.writable}:{kind:'readonly'}
    return send(200,{...batch,control})
   }
   if(method==='POST'&&pathname==='/v1/frames'){
    if(!token||req.headers.authorization!=='Bearer '+token)return send(403,{error:'未开放写入或无授权'})
    return send(200,journal.append(await body(req)))
   }
   if(method==='POST'&&pathname==='/v1/model'){
    const q=await body(req),p=request(q)
    const profile=config?.active()
    const answer=profile&&model===solve?await localSolve(solve,q,p,profile.values):
     await model(q,p,{signal:AbortSignal.timeout(8000),configuration:profile})
    return send(200,response(answer,q))
   }
   if(method==='POST'&&pathname==='/v1/actuators/apply'){
    if(liveRun){
     if(!device)return send(403,{error:'未接入设备下发驱动'})
     if(req.headers.authorization!=='Bearer '+actuatorToken)return send(403,{error:'需要独立的执行器授权'})
     return send(202,await device.submit(await body(req)))
    }
    const v=await body(req)
    requireThat(demo&&seq<600,'请连接当前虚拟流')
    const ack=virtual.send(v,demo.id,lastFrame)
    if(!demoMs)tick()
    return send(202,ack)
   }
   if(method==='POST'&&pathname==='/v1/actuators/preview')return send(200,previewActuator(await body(req)))
   send(404,{error:'接口不存在'})
  }catch(e){
   const safe=e instanceof SyntaxError?'请求 JSON 无效':e.code?'网关读写失败':e.message
   send(400,{error:safe})
  }
 })
 srv.on('close',()=>{clearInterval(timer);journal.close()})
 return srv
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const env=process.env
 const model=env.MODEL_MODULE?(await import(pathToFileURL(resolve(env.MODEL_MODULE)))).solve:solve
 requireThat(typeof model==='function','模型模块必须导出 solve')
 const actuator=env.ACTUATOR_MODULE?await import(pathToFileURL(resolve(env.ACTUATOR_MODULE))):null
 const journal=new Journal(env.LAB_DB||'euv-lab.sqlite')
 const port=Number(env.PORT||4317)
 gateway({journal,model,actuator,actuatorToken:env.ACTUATOR_TOKEN||'',configToken:env.CONFIG_TOKEN||'',liveRun:env.LIVE_RUN||'',token:env.INGEST_TOKEN||''}).listen(port,'127.0.0.1',()=>console.log('EUV Lab http://127.0.0.1:'+port+' · '+(env.LIVE_RUN?'接收指定记录':'虚拟流')+(actuator?' · 已接入执行器驱动':env.LIVE_RUN?' · 设备只读':' · 虚拟下发')))
}
