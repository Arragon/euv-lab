import {readGroups,groupOf} from './window-tabs.mjs'
import {slots,isViewport,readCamera} from './viewport-state.mjs'
// Workspace geometry is independent of the optical model. Use CSS pixels
// for dock sizes, and retain the last floating rect when a panel is docked.
export const analysisKinds=['DS','DP','DE','RESULT','SHAPE','TREND']
export const instruments=['SCAM','PCAM','EPD']
export const emptyLayout=()=>({version:2,bottom:0,split:.55,stack:.5,windows:[]})
export const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export const minimum=kind=>kind==='EPD'?304:256
export function entry(kind,place='float'){
 return {kind,place,side:0,weight:kind==='EPD'?1.18:1,rect:null}
}
export function parseLayout(input){
 const fail=()=>{throw Error('布局格式无效，请使用本工作台导出的布局文件')}
 const valid=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b?v:fail()
 if(!input||![1,2].includes(input.version)||!Array.isArray(input.windows)||input.windows.length>(input.version===1?3:slots.length+4+analysisKinds.length))fail()
 const seen=new Set()
 const windows=input.windows.map(item=>{
  const {kind,place,rect,side,weight,view}=item||{}
  const viewer=input.version===2&&isViewport(kind)
  const target=input.version===2&&kind==='TARGET'
  const analysis=input.version===2&&analysisKinds.includes(kind)
  if(!(viewer||target||analysis||instruments.includes(kind))||seen.has(kind)||!['left','right','bottom','float'].includes(place)&&!(input.version===2&&place==='stage'))fail()
  seen.add(kind)
  if(['left','right'].includes(place)){
   if(seen.has(place))fail()
   seen.add(place)
  }
  const w={kind,place,side:valid(side,0,20000),weight:valid(weight,.05,10),rect:null}
  if(rect)w.rect={x:valid(rect.x,0,50000),y:valid(rect.y,0,50000),w:valid(rect.w,100,20000),h:valid(rect.h,100,20000)}
  if(analysis){
   if(view){
    if(!['overlay','a','b','joint','diff'].includes(view.layer)||!['0','1','1.5','2','4'].includes(view.zoom)||typeof view.flag!=='boolean'||typeof view.key!=='string'||!/^\w{0,24}$/.test(view.key))fail()
    w.view={layer:view.layer,zoom:view.zoom,flag:view.flag,key:view.key}
    if(kind==='SHAPE'&&view.pose){
     if(!Array.isArray(view.pose)||view.pose.length!==9)fail()
     w.view.pose=view.pose.map(n=>valid(n,-1e5,1e5))
     const a=view.pose.slice(0,3),b=view.pose.slice(3,6)
     if(Math.abs(Math.hypot(...a)-1)>.001||Math.abs(Math.hypot(...b)-1)>.001||Math.abs(a.reduce((s,v,i)=>s+v*b[i],0))>.001)fail()
    }
   }
  }else if(target){
   const camera=readCamera(view)
   if(camera.port!=='free'||!['trail','ghosts','contacts'].every(key=>typeof view[key]==='boolean'))fail()
   w.view={...camera,trail:view.trail,ghosts:view.ghosts,contacts:view.contacts}
  }else if(viewer)w.view=readCamera(view)
  else if(view){
   if(kind==='EPD'){
    if(!['wave','values'].includes(view.tab)||typeof view.selected!=='string'||!/^E[1-6]$/.test(view.selected))fail()
    w.view={tab:view.tab,selected:view.selected}
   }else{
    if(![1,2,4].includes(view.mag)||!['pair',kind[0]+'1',kind[0]+'2'].includes(view.choice))fail()
    w.view={mag:view.mag,choice:view.choice}
   }
  }
  return w
 })
 const out={...emptyLayout(),windows,bottom:valid(input.bottom,0,20000)}
 if(input.version===2){
  out.split=valid(input.split,.1,.9);out.stack=valid(input.stack,.1,.9)
  const groups=readGroups(input.groups===undefined?[]:input.groups,windows,fail)
  if(input.groups!==undefined)out.groups=groups
  if(input.editor!==undefined){
   const {place,hidden,width,rect,meterHeight=0,compact=false}=input.editor||{}
   if(!['left','right','float'].includes(place)||typeof hidden!=='boolean'||typeof compact!=='boolean')fail()
   out.editor={place,hidden,width:valid(width,0,20000),meterHeight:valid(meterHeight,0,20000),compact,rect:null}
   if(rect)out.editor.rect={x:valid(rect.x,0,50000),y:valid(rect.y,0,50000),w:valid(rect.w,100,20000),h:valid(rect.h,100,20000)}
  }
  if(input.sceneComparison!==undefined){
   if(!['native','off','overlay','a','b','diff','joint'].includes(input.sceneComparison))fail()
   out.sceneComparison=input.sceneComparison
  }
  if(input.main)out.main=readCamera(input.main)
  if(input.chamber){
   out.chamber=readCamera(input.chamber)
   if(!seen.has('TARGET')||out.chamber.port!=='free'||out.chamber.tracking)fail()
  }
 }
 return out
}
export function moveDock(state,item,place,index){
 const prev=item.place,items=state.windows
 const other=items.find(o=>o!==item&&o.place===place)
 if(other&&['left','right'].includes(place))other.place=prev==='float'||prev==='stage'?'bottom':prev
 item.place=place
 if(['stage','bottom'].includes(place)&&index!=null){
  items.splice(items.indexOf(item),1)
  const next=items.filter(w=>w.place===place)[index]
  items.splice(next?items.indexOf(next):items.length,0,item)
 }
}
export function floatBox(rect,bounds){
 const w=clamp(Math.round(rect.w),Math.min(350,bounds.w),bounds.w)
 const h=clamp(Math.round(rect.h),Math.min(254,bounds.h),bounds.h)
 return {x:clamp(Math.round(rect.x),0,bounds.w-w),y:clamp(Math.round(rect.y),0,bounds.h-h),w,h}
}
// Docks stay in the article. Floating windows use the full workspace. Narrow views temporarily move side panels to the tray.
export function arrange(state,{width,height,top,base}){
 const positions={},tray=[],stage=[],gap=6
 let left=0,right=0
 const sides=state.windows.filter(o=>['left','right'].includes(o.place))
 const allowance=width-526
 const fit=allowance>=sides.length*348&&base>=278
 for(const item of state.windows){
  const {kind,place}=item
  if(place==='float')continue
  if(place==='stage'){stage.push(item);continue}
  if(place==='bottom'||!fit){if(tray.length<3)tray.push(item);continue}
  const n=clamp(item.side||Math.round(width*.4),348,Math.floor(allowance/sides.length))
  if(place==='left')left=n
  else right=n
  positions[kind]={x:place==='left'?0:width-n+gap,y:top,w:n-gap,h:0,place}
 }
 const bottom=tray.length?Math.round(clamp(state.bottom||height*.372,228,Math.max(228,base-(left||right?278:246)))):0
 for(const b of Object.values(positions))b.h=base-bottom
 const available=width-gap*(tray.length-1)
 const total=tray.reduce((s,o)=>s+o.weight,0)
 const minWidth=o=>Math.max(...(groupOf(state,o.kind)?.tabs||[o.kind]).map(minimum))
 const limit=tray.reduce((s,o)=>s+minWidth(o),0)
 const space=available-limit
 let x=0
 tray.forEach((item,j)=>{
  const w=j===tray.length-1?width-x:Math.round(space<0?available*minWidth(item)/limit:minWidth(item)+space*item.weight/total)
  positions[item.kind]={x,y:height-bottom+gap,w,h:bottom-gap,place:'bottom'}
  x+=w+gap
 })
 // In a shallow workspace keep each viewport in one row. In a taller
 // workspace give the first camera a full-height pane next to two locks.
 const w=width-left-right,h=base-bottom,n=stage.length
 const row=n===3&&h<400&&w>=825
 const cols=n<=1?1:row?3:2
 const mid=Math.round(clamp(w*state.split,Math.min(w/2,290),Math.max(w/2,w-290)))
 const splitY=Math.round(clamp(h*state.stack,Math.min(h/2,180),Math.max(h/2,h-180)))
 const splitX=row?Math.round(clamp(w*state.split,255,w-530)):mid
 const second=row?Math.round(clamp((w-splitX)*state.stack,255,w-splitX-255)):w-splitX
 stage.forEach((item,i)=>{
  const col=row?i:n===3?Math.min(i,1):i%2
  const stacked=!row&&(n===4||n===3&&col===1),down=stacked&&i>=2
  const x=col===0?0:col===1?splitX:splitX+second
  const span=cols===1?w:col===0?splitX:col===1?second:w-x
  const y=down?splitY:0,spanY=stacked&&!down?splitY:h-y
  positions[item.kind]={place:'stage',x:left+x,y:top+y,w:span-(col<cols-1?gap:0),h:spanY-(stacked&&!down?gap:0),
    divider:col<cols-1?col+1:0,stacked:stacked&&!down}
 })
 return {left,right,bottom,positions,tray,space,total,stage,stageWidth:w,stageHeight:h,splitX,second,splitY,row}
}
