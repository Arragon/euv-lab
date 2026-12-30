import {writeFile,readFile} from 'node:fs/promises'
export async function buildKit(){
 const read=file=>readFile(file,'utf8')
 const [base,styles,lib,examples,gallery]=await Promise.all(['kit/template.html','study/ui-kit.css','study/components.mjs','kit/examples.mjs','kit/gallery.mjs'].map(read))
 // Keep function names and example source inspectable for copy and standalone download.
 const script=[lib,examples,gallery].join('\n').replace(/^import .*$/gm,'').replace(/^export /gm,'').replace(/<\/script/gi,'<\\/script')
 const html=base.replace('/*TOKENS*/',()=>styles).replace('/*LIBRARY*/',()=>lib).replace('/*SCRIPT*/',()=>script)
 await writeFile('preview/EUV-Frontend-Kit.html',html)
}
