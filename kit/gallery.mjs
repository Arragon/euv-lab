import {examples} from './examples.mjs'
import {download} from '../study/components.mjs'
const $=s=>document.querySelector(s)
const css=$('#tokens').textContent,js=$('#primitives').textContent
function standalone(entry){
 const [key,title,note,html,init]=entry
 return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EUV Lab · ${title}</title>
<style>${css}
body{margin:0;background:var(--panel)}main{max-width:720px;margin:36px auto}
h1{font-size:16px;color:var(--ink);margin:0 0 18px}.row{flex-wrap:wrap}#demo>div+div{margin-top:12px}
</style></head>
<body class="ui">
<main class="uiPanel"><h1>${title}</h1><div id="demo">${html}</div><p class="help">${note}</p></main>
<script>
${js.replaceAll('export function ','function ')}
${init.toString()}
const dispose=init(document.getElementById('demo'))
window.addEventListener('pagehide',e=>{if(!e.persisted)dispose?.()},{once:true})
<\/script></body></html>`
}
function deliver(item){download('EUV-'+item[0]+'.html',standalone(item),'text/html;charset=utf-8')}
$('#css').onclick=()=>download('ui-kit.css',css,'text/css;charset=utf-8')
$('#js').onclick=()=>download('components.mjs',js,'text/javascript;charset=utf-8')
$('#start').onclick=()=>deliver(examples.find(v=>v[0]==='module'))
const styles=getComputedStyle(document.documentElement)
for(const name of ['ink','body','dim','edge','line','panel','paper','accent','hover','active','ok','caution','danger','focus','pp','rp','mp','euv']){
 const el=document.createElement('div')
 const color=styles.getPropertyValue('--'+name).trim()
 el.innerHTML='<i></i><b>--'+name+'</b>'+color
 el.firstElementChild.style.background=color
 $('#swatches').append(el)
}
let timer
const destroy=[]
for(const [i,item] of examples.entries()){
 const [key,title,note,html,init]=item
 const section=document.createElement('section')
 section.id=key;section.className='uiPanel'
 section.innerHTML=`<div class="kHead"><span class="name">${String(i+1).padStart(2,'0')}</span><h2>${title}</h2>
 <button class="link" data-code aria-expanded="false">源码</button><button class="link" data-download>独立 HTML ↓</button></div>
 <div class="preview">${html}</div><div class="notes">${note}</div>
 <div hidden class="raw"><p class="help">依赖 ui-kit.css 和 components.mjs。复制后请为重复实例分配唯一 ID。</p><button class="sub" data-copy>复制片段</button><pre tabindex="0"></pre></div>`
 $('#samples').append(section)
 const link=document.createElement('a')
 link.href='#'+key;link.textContent=title.split(' · ')[0];$('nav').append(link)
 const panel=section.querySelector('.raw'),source=section.querySelector('pre'),code=section.querySelector('[data-code]')
 const fragment=html.trim()+'\n\n'+init.toString()+'\n// init(root) 返回的清理函数由卸载方调用。'
 source.textContent=fragment
 code.onclick=()=>{panel.hidden=!panel.hidden;code.textContent=panel.hidden?'源码':'收起';code.setAttribute('aria-expanded',!panel.hidden)}
 section.querySelector('[data-copy]').onclick=async()=>{
  try{await navigator.clipboard.writeText(fragment);$('#notice').textContent='已复制 '+title}
  catch{const range=document.createRange();range.selectNodeContents(source);getSelection().removeAllRanges();getSelection().addRange(range);$('#notice').textContent='已选中代码，请按 Ctrl / ⌘ + C 复制'}
  clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',2800)
 }
 section.querySelector('[data-download]').onclick=()=>deliver(item)
 const cleanup=init(section.querySelector('.preview'))
 if(cleanup)destroy.push(cleanup)
}
function highlight(){
 for(const a of document.querySelectorAll('nav a'))a.setAttribute('aria-current',a.hash===(location.hash||'#theme')?'true':'false')
}
highlight();window.addEventListener('hashchange',highlight)
window.addEventListener('pagehide',e=>{if(!e.persisted)destroy.forEach(fn=>fn())})
