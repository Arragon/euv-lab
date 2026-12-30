// A tab group owns exactly one layout slot. Activating a tab moves the slot,
// never the sensor, camera, source, layer or measurement state of either view.
import {isViewport} from './viewport-state.mjs'
export const groupOf=(state,k)=>state.groups?.find(g=>g.tabs.includes(k))
const item=(state,k)=>state.windows.find(w=>w.kind===k)
const fields=['place','weight','side','rect']
function swapSlot(state,a,b){
 const i=state.windows.indexOf(a),j=state.windows.indexOf(b)
 state.windows[i]=b;state.windows[j]=a
 for(const key of fields)[a[key],b[key]]=[b[key],a[key]]
}
export function selectTab(state,k){
 const g=groupOf(state,k)
 if(!g||g.active===k)return
 const prev=g.active
 swapSlot(state,item(state,prev),item(state,k))
 g.active=k
 return prev
}
export function joinTabs(state,k,target){
 const a=groupOf(state,k),b=groupOf(state,target)
 if(!item(state,k)||!item(state,target)||k===target||a&&a===b)return false
 const dest=b||{tabs:[target],active:target}
 const added=a?.tabs||[k]
 item(state,a?.active||k).place='float'
 dest.tabs.push(...added)
 state.groups=(state.groups||[]).filter(g=>g!==a)
 if(!b)state.groups.push(dest)
 selectTab(state,k)
 return true
}
export function separateTab(state,k){
 const g=groupOf(state,k)
 if(!g)return
 const index=g.tabs.indexOf(k)
 if(g.active===k)selectTab(state,g.tabs[index+1]||g.tabs[index-1])
 g.tabs.splice(index,1)
 if(g.tabs.length<2)state.groups=state.groups.filter(t=>t!==g)
 const next=item(state,g.active)
 if(next.place==='stage'&&!g.tabs.some(isViewport))next.place='float'
 return g.active
}
export function reorderTab(state,k,index){
 const g=groupOf(state,k)
 if(!g||index<0||index>=g.tabs.length)return
 g.tabs.splice(g.tabs.indexOf(k),1);g.tabs.splice(index,0,k)
}
export function readGroups(groups,windows,fail){
 if(!Array.isArray(groups)||groups.length>Math.floor(windows.length/2))fail()
 const used=new Set()
 const parsed=groups.map(g=>{
  if(!Array.isArray(g?.tabs)||g.tabs.length<2||g.tabs.length>windows.length||!g.tabs.includes(g.active))fail()
  for(const k of g.tabs){
   const w=windows.find(x=>x.kind===k)
   if(!w||used.has(k)||k!==g.active&&w.place!=='float')fail()
   used.add(k)
  }
  return {active:g.active,tabs:[...g.tabs]}
 })
 for(const w of windows){
  if(w.place==='stage'&&!isViewport(w.kind)&&!parsed.some(g=>g.active===w.kind&&g.tabs.some(isViewport)))fail()
 }
 return parsed
}
