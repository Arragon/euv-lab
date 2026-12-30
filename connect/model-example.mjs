// Example adapter for a trusted, local, separate model service. Activation is explicit.
// The model process must itself understand euv-model/1, including echoed request IDs.
import {response} from './protocol.mjs'
export async function solve(q,internal,{signal}){
 const endpoint=process.env.SOLVER_URL
 if(!endpoint)throw Error('未设置 SOLVER_URL')
 const url=new URL(endpoint)
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))throw Error('仅允许本机或 HTTPS 求解服务')
 const headers={'Content-Type':'application/json'}
 if(process.env.SOLVER_TOKEN)headers.Authorization='Bearer '+process.env.SOLVER_TOKEN
 const res=await fetch(url,{method:'POST',headers,body:JSON.stringify(q),signal,redirect:'error'})
 if(!res.ok)throw Error('外部求解失败 · HTTP '+res.status)
 return response(await res.json(),q)
}
