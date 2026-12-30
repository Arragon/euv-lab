// Development check only. A hash detects drift, not whether a human explanation is good.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {examples} from '../kit/examples.mjs'
import {specs,VERSION} from '../src/model.mjs'
import {FORMAT,MODEL} from '../connect/protocol.mjs'
const file='docs/guide-lock.json',index='docs/GUIDE_STATUS.md'
const load=name=>readFileSync(name,'utf8').replaceAll('\r\n','\n')
const hash=s=>createHash('sha256').update(s).digest('hex')
const pkg=JSON.parse(load('package.json'))
const rules=[
 ['docs/FRONTEND.md','前端部件、导航与交互',/^(study\/|kit\/|build\.mjs)/],
 ['DESIGN.md','色彩、样式和模板',/^(study\/.+\.css$|study\/(components|console|time-console|gates|fusion)\.mjs|kit\/)/],
 ['docs/DATA_CONNECT.md','实时、记录、回放和接入',/^(connect\/|study\/(data-link|archive|receiver|time-console|gates|fusion|observed)\.|src\/(controls|records|model)\.mjs)/],
 ['docs/PHYSICS.md','物理计算与坐标',/^(src\/|study\/(timeline|gates|chamber-life|emission|time-scene)\.mjs|connect\/shot\.mjs)/],
 ['docs/CONFIG.md','配置、参数目录和远程发布',/^(src\/(config|calibration)\.|study\/control-center\.|connect\/(config-service|gateway|actuator-service|actuators)\.)/],
 ['docs/AGENT_HANDOFF.md','开发工作流和版本',/^(AGENTS\.md|build\.mjs|package\.json|serve\.mjs|tools\/guides\.mjs)$/]
]
export function snapshot(){
 const paths=['AGENTS.md','package.json','build.mjs','serve.mjs','tools/guides.mjs']
 for(const dir of ['study','kit','connect','src']){
  for(const p of readdirSync(dir,{recursive:true,withFileTypes:true})){
   // Unbundled historical standalone spike retained only in the original workspace.
   if(p.parentPath==='study'&&['demo.js','demo.mjs','index.html'].includes(p.name))continue
   if(p.isFile()&&/\.(css|js|mjs|html|json|tsx?|jsx|vue|svg)$/.test(p.name))paths.push((p.parentPath+'/'+p.name).replaceAll('\\','/'))
  }
 }
 return {version:pkg.version,files:Object.fromEntries(paths.sort().map(p=>[p,hash(load(p))])),
  guides:Object.fromEntries(rules.map(([p])=>[p,hash(load(p))]))}
}
export function review(prev,next){
 const changed=Array.from(new Set([...Object.keys(prev.files),...Object.keys(next.files)])).filter(p=>prev.files[p]!==next.files[p])
 const missing=rules.filter(([d,,pattern])=>changed.some(p=>pattern.test(p))&&prev.guides[d]===next.guides[d]).map(([p])=>p)
 const edits=Object.keys(next.guides).filter(p=>next.guides[p]!==prev.guides[p])
 return {changed,missing,edits}
}
function summary(s){
 return `# 本地 Agent 指南索引 · ${s.version}

本页由 tools/guides.mjs 生成。项目有 ${Object.keys(s.files).length} 个纳入跟踪的实现文件。每次变更先读目标指南，更新后运行同步和检查。指纹只判断对应文件是否有变更，内容是否正确仍需对照界面和协议验收。

| 影响范围 | 对应文档 | 文档指纹前 12 位 |
| --- | --- | --- |
${rules.map(([p,title])=>'| '+title+' | ['+p+']('+(p.startsWith('docs/')?p.slice(5):'../'+p)+') | '+s.guides[p].slice(0,12)+' |').join('\n')}

## 当前契约

- 工况 ${VERSION} 包含 ${Object.keys(specs).length} 个模型参数，另有 link 和 sync 两个控制字段。
- 历史记录使用 ${FORMAT}。外部求解使用 ${MODEL}。传输示例见 [lab-run.json](../fixtures/lab-run.json)，跨日对照用 [midnight.json](../fixtures/midnight.json)，同发多帧用 [shots.json](../fixtures/shots.json)。
- [前端模板](../preview/EUV-Frontend-Kit.html) 共 ${examples.length} 组，入口与下载都可离线使用。

| 模板 ID | 示例 |
| --- | --- |
${examples.map(([k,title])=>'| '+k+' | ['+title+'](../preview/EUV-Frontend-Kit.html#'+k+') |').join('\n')}
`
}
export function check(sync=false){
 const now=snapshot(),prior=existsSync(file)?JSON.parse(load(file)):null
 const report=prior?review(prior,now):{changed:[],edits:[],missing:[]}
 if(report.missing.length)throw Error('实现已变化，请同步以下指南、模板与验收记录后执行 npm run guides:sync。\n'+report.missing.join('\n')+'\n涉及 '+report.changed.join(', '))
 const content=summary(now)
 if(sync){
  writeFileSync(file,JSON.stringify(now,null,2)+'\n')
  writeFileSync(index,content)
 }else if(!prior||report.changed.length||report.edits.length||prior.version!==now.version||!existsSync(index)||load(index)!==content){
  throw Error('接管资料版本待刷新，请复核变更后执行 npm run guides:sync。'+[...report.changed,...report.edits].join(', '))
 }
 return now
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  if(!existsSync(file)&&!process.argv.includes('--init'))throw Error('缺少指南基线。请从同版本源码包恢复 docs/guide-lock.json。')
  const result=check(process.argv.includes('--sync')||process.argv.includes('--init'))
  console.log('指南检查通过 · '+result.version+' · '+Object.keys(result.files).length+' 个实现文件')
 }catch(e){console.error(e.message);process.exitCode=1}
}
