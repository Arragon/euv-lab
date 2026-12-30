import test from 'node:test'
import assert from 'node:assert/strict'
import {newCamera,readCamera,slots} from '../study/viewport-state.mjs'
import {emptyLayout,entry,moveDock,arrange,parseLayout} from '../study/window-layout.mjs'
const trio=()=>({...emptyLayout(),windows:['free','S1','S2'].map((id,k)=>({...entry(slots[k],'stage'),view:newCamera(id)}))})
test('legacy measurement layouts migrate without synthesizing a main camera',()=>{
 const w=entry('SCAM','bottom')
 const v1={version:1,bottom:245,windows:[w]}
 const v2=parseLayout(v1)
 assert.equal(v2.version,2);assert.equal(v2.main,undefined)
 assert.deepEqual(v2.windows,[w]);assert.deepEqual(parseLayout(v2),v2)
 assert.throws(()=>parseLayout({...trio(),version:1}))
})
test('layout camera vectors and independent offsets are finite, orthogonal and deep copied',()=>{
 const original=trio()
 original.main=newCamera()
 original.windows[1].view.offset=[1,-5,20]
 original.windows[1].view.mag=4
 original.windows[2].view.light=false
 const state=parseLayout(original);assert.deepEqual(state,original)
 state.windows[1].view.offset[1]=30
 assert.equal(original.windows[1].view.offset[1],-5)
 for(const bad of [{port:'E0'},{axis:'constructor'},{dir:[0,0,0]},{dir:[0,1,0],up:[0,1,0]},
  {offset:[NaN,0,0]},{mag:Infinity},{tracking:'yes'},{frame:null},{light:[]}]){
  assert.throws(()=>readCamera({...newCamera(),...bad}))
 }
})
test('one to four central camera panes tile without intersecting the time rail or instrument tray',()=>{
 for(const width of [924,1050,1450])for(const base of [510,630,815])for(const count of [1,2,3,4])for(const split of [.1,.55,.9]){
  const state={...emptyLayout(),split,stack:1-split,windows:slots.slice(0,count).map(id=>entry(id,'stage'))}
  state.windows.push(entry('SCAM','bottom'),entry('EPD','bottom'))
  const top=40,height=base+top+162
  const {positions,bottom}=arrange(state,{width,base,height,top})
  const boxes=Object.values(positions)
  for(const [i,b] of boxes.entries()){
   assert.ok(b.x>=0&&b.y>=top&&b.w>0&&b.h>0&&b.x+b.w<=width&&b.y+b.h<=height)
   if(b.place==='stage')assert.ok(b.y+b.h<=top+base-bottom)
   for(const a of boxes.slice(0,i))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y)
  }
 }
})
test('moving cameras through an occupied side cannot put a measurement into the 3D-only stage',()=>{
 const state=trio(),pc=entry('PCAM','right')
 state.windows.push(pc)
 moveDock(state,state.windows[1],'right')
 assert.equal(pc.place,'bottom')
 assert.deepEqual(parseLayout(state),state)
 pc.place='stage';assert.throws(()=>parseLayout(state))
})
test('four cameras and three instruments are supported, duplicate identities are rejected',()=>{
 const state=trio()
 state.windows.push({...entry('V4'),view:newCamera('P1')},...['SCAM','PCAM','EPD'].map(k=>entry(k,'bottom')))
 assert.deepEqual(parseLayout(state),state)
 state.windows[3].kind='V1';assert.throws(()=>parseLayout(state))
})
test('The chamber inset retains its independent pose, toggles and full-chamber pose without consuming V1–V4',()=>{
 const l=trio(),v={...newCamera(),tracking:false,mag:2,trail:false,ghosts:true,contacts:true}
 l.windows.push({...entry('V4','stage'),view:newCamera()},{...entry('TARGET','right'),view:v})
 l.chamber={...newCamera(),tracking:false}
 const saved=parseLayout(JSON.parse(JSON.stringify(l)))
 assert.deepEqual(saved,l)
 const boxes=arrange(saved,{width:1400,height:900,top:48,base:600}).positions
 assert.equal(boxes.TARGET.place,'right')
 assert.ok(boxes.V4.x+boxes.V4.w<=boxes.TARGET.x)
 for(const bad of [{trail:0},{ghosts:'true'},{contacts:null},{port:'S1'},{offset:[0,0,Infinity]}]){
  const copy=structuredClone(l)
  Object.assign(copy.windows.at(-1).view,bad)
  assert.throws(()=>parseLayout(copy))
 }
 for(const place of ['stage','other']){
  const copy=structuredClone(l);copy.windows.at(-1).place=place
  assert.throws(()=>parseLayout(copy))
 }
})
