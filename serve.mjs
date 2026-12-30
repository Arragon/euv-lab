import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const host=process.env.HOST||'127.0.0.1', port=Number(process.env.PORT||3000)
createServer(async(req,res)=>{
 if(!['/','/index.html'].includes(req.url.split('?')[0])){res.writeHead(404);res.end();return}
 try{const file=await readFile(new URL('./preview/index.html',import.meta.url))
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(file)}
 catch{res.writeHead(503);res.end('Run npm run build first')}
}).listen(port,host,()=>console.log('EUV Lab on http://'+host+':'+port))
