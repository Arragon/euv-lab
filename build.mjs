import {schema} from './src/config.mjs'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
const read=p=>readFile(p,'utf8')
const css=(await Promise.all(["style","target-lock","metrology","dual-scam","link","timeline","dock","layers","observation","epd","chain","inspector","windows","viewport","ui-kit","console","data-link","regression","editor-dock","control-center"].map(name=>read("study/"+name+".css")))).join("\n")
const licenses=await read("THIRD-PARTY.txt")
const template=(await read('study/workbench.html')).replace('/*STYLE*/',()=>css)+'\n<!--'+licenses+'-->'
const standalone=template.replace('<body>', '<body data-open-focus>')
 .replace('<title>EUV Lab · 极紫外光刻系统','<title>EUV Lab · FocusUp 微观对焦')
const token='/*SCRIPT*/'
const [head,tail]=standalone.split(token)
// Recreate the exact offline file in memory on Export. The script contains
// the static shell strings and reads its own source, never the user's DOM.
const worker=await build({entryPoints:["study/epd-worker.mjs"],bundle:true,minify:true,write:false,format:"iife",target:"es2022"})
const regWorker=await build({entryPoints:['study/reg-worker.mjs'],bundle:true,minify:true,write:false,format:'iife',target:'es2022'})
const regData=gzipSync(await read('fixtures/stereo.json'),{level:6}).toString('base64')
const bundle=await build({entryPoints:['study/workbench.mjs'],bundle:true,minify:true,write:false,format:'iife',
 target:'es2022',legalComments:'inline',define:{__REG_WORKER__:JSON.stringify(regWorker.outputFiles[0].text),__REG_DATA__:JSON.stringify(regData),__EPD_WORKER__:JSON.stringify(worker.outputFiles[0].text),__OFFLINE_HEAD__:JSON.stringify(head),__OFFLINE_TAIL__:JSON.stringify(tail)}})
const code=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
await mkdir('preview',{recursive:true})
await writeFile('preview/index.html',template.replace(token,()=>code))
await writeFile('preview/EUV-Lab-FocusUp.html',head+code+tail)
await writeFile('preview/EUV-Lab-Timeline.html',head.replace('<body data-open-focus>', '<body data-open-focus data-timeline>')+code+tail)
console.log('EUV Lab offline · '+Buffer.byteLength(head+code+tail)+' bytes')
await writeFile('preview/EUV-Lab-Metrology.html',head.replace('<body data-open-focus>', '<body data-open-focus data-timeline data-live>')+code+tail)

const vessel=head.replace('<body data-open-focus>', '<body data-open-focus data-open-vessel>').replace('FocusUp 微观对焦','腔体内部')
await writeFile('preview/EUV-Lab-Chamber.html',vessel+code+tail)
await writeFile('preview/EUV-Lab-Target.html',vessel.replace('data-open-vessel>', 'data-open-vessel data-open-target>')+code+tail)

await writeFile('preview/EUV-Lab-Regression.html',head.replace('data-open-focus>','data-open-focus data-timeline data-live data-regression>').replace('FocusUp 微观对焦','仿测回归')+code+tail)
import {buildKit} from './kit/build.mjs'
await buildKit()

await writeFile('docs/config-fields.json',JSON.stringify(schema(),null,2)+'\n')
