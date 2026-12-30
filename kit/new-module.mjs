// Host example: read() => {inputs:{y},outputs:{ifW},locked}, subscribe(fn) => dispose.
// Coordinates are PUBLIC chamber coordinates. Send a patch only to the host.
import {parameter} from '../study/components.mjs'
let serial=0
export function mountBeamPanel(root,{read,subscribe,commit}){
 const uid='lab-beam-'+(++serial)
 root.classList.add('ui')
 root.innerHTML=`<div class="uiPanel">
  <div class="panelHead">主光指向 · Y<button type="button" class="link">指向归零</button></div>
  <div class="uiParameter">
   <label for="${uid}">水平 Y</label><input type="range" aria-label="Y 指向，微弧度">
   <span class="unit"><input id="${uid}" type="number" step="any" data-step="5" min="-500" max="500" value="0" aria-describedby="${uid}-error">µrad</span>
   <div id="${uid}-error" role="alert"></div>
  </div>
  <div class="row"><span>IF 功率</span><output class="numRead"></output><span class="tagState"></span></div>
 </div>`
 const field=root.querySelector('.uiParameter'),btn=root.querySelector('button')
 function send(y){
  if(read().locked)return render()
  commit({y})
 }
 const control=parameter(field,send)
 function render(){
  const {inputs,outputs,locked}=read()
  if(!field.contains(document.activeElement)||locked)control.set(inputs.y)
  field.inert=!!locked;btn.disabled=!!locked||inputs.y===0
  root.querySelector('output').textContent=Number.isFinite(outputs?.ifW)?outputs.ifW.toFixed(2)+' W':'—'
  root.querySelector('.tagState').textContent=locked?'只读':'仿真'
 }
 btn.onclick=()=>send(0)
 const off=subscribe(render)
 render()
 return ()=>{off();control.destroy();root.replaceChildren()}
}
