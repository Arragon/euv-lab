import test from 'node:test'
import assert from 'node:assert/strict'
import {instruments,entry,emptyLayout,arrange,parseLayout,moveDock,floatBox} from '../study/window-layout.mjs'
const row=()=>({...emptyLayout(),windows:instruments.map(k=>entry(k,'bottom'))})
const wide={width:1400,height:830,base:630,top:42}
test('layout files round-trip only panel geometry and view choices',()=>{
 const layout=row()
 layout.windows[1].view={mag:2,choice:'P2'}
 layout.windows[2].view={tab:'wave',selected:'E5'}
 layout.windows[0].rect={x:40,y:20,w:500,h:260}
 const json=structuredClone(layout)
 json.parameters={angle:65};json.windows[2].view.profile={};json.windows[2].view.ref=245
 assert.deepEqual(parseLayout(json),layout)
})
test('bad channels, revisions and competing side docks cannot replace a workspace',()=>{
 for(const mutate of [
  l=>l.version=0,l=>l.windows.push(entry('SCAM')),l=>l.windows[2].rect={x:NaN},
  l=>l.windows[2].view={tab:'values',selected:['E5']},l=>l.windows[0].view={mag:4,choice:'P1'},
  l=>l.windows[0].place=l.windows[2].place='left',l=>l.windows[2].kind='SCAM',l=>l.bottom=-25,
  l=>l.windows[0].weight=0,l=>l.windows[1].side=Infinity]){
  const l=row();mutate(l);assert.throws(()=>parseLayout(l),/格式/)
 }
})
test('the bottom row leaves the timeline free and conserves available width',()=>{
 const layout=row();layout.windows[0].weight=2
 for(const width of [875,982,1333,1610]){
  const {positions:p,bottom}=arrange(layout,{...wide,width})
  assert.ok(p.SCAM.w>p.PCAM.w)
  assert.equal(p.SCAM.x,0)
  assert.equal(p.SCAM.w+6,p.PCAM.x)
  assert.equal(p.PCAM.x+p.PCAM.w+6,p.EPD.x)
  assert.equal(p.EPD.x+p.EPD.w,width)
  assert.equal(p.EPD.h+p.EPD.y,wide.height)
  assert.ok(bottom<=wide.base-246)
 }
})
test('competing side panels swap, collapse temporarily and restore on a wider screen',()=>{
 const l=row(),[s,p,e]=l.windows
 moveDock(l,s,'left');moveDock(l,e,'right');moveDock(l,e,'left')
 assert.equal(s.place,'right')
 const saved=structuredClone(l)
 const d=arrange(l,wide)
 assert.ok(wide.width-d.left-d.right>=526)
 assert.equal(d.positions.EPD.h,wide.base-d.bottom)
 assert.deepEqual(d.tray,[p])
 assert.equal(arrange(l,{...wide,width:900}).tray.length,3)
 assert.deepEqual(arrange(l,wide),d);assert.deepEqual(l,saved)
 moveDock(l,e,'bottom',0);assert.deepEqual(arrange(l,wide).tray,[e,p])
})
test('clamping preserves a visible title bar, including after moving to a smaller monitor',()=>{
 assert.deepEqual(floatBox({x:1600,y:300,w:600,h:400},{w:980,h:640}),{x:380,y:240,w:600,h:400})
 assert.deepEqual(floatBox({x:-10,y:-20,w:100,h:910},{w:880,h:604}),{x:0,y:0,w:350,h:604})
})
test('Comparison windows restore independent layers without persisting experimental data',()=>{
 const shape={layer:'joint',flag:false,key:'',zoom:'0',pose:[0,0,1,-1,0,0,1.7,-6,2]}
 const layout={...emptyLayout(),sceneComparison:'native',windows:[
  {...entry('SHAPE','right'),view:shape},
  {...entry('DS'),view:{layer:'a',flag:true,key:'',zoom:'1.5'}},
  {...entry('DP'),view:{layer:'diff',flag:false,key:'',zoom:'2'}},
  {...entry('DE'),view:{layer:'b',flag:true,key:'E3',zoom:'0'}},
  entry('TREND'),entry('RESULT')
 ]}
 const copy=structuredClone(layout)
 copy.windows[0].view.inputs={seed:80}
 copy.overrides={seed:30}
 assert.deepEqual(parseLayout(copy),layout)
 for(const bad of [v=>v.sceneComparison='off-grid',v=>v.windows[0].view.pose[0]=1,v=>v.windows[2].view.zoom='7',v=>v.windows[2].view.layer='stale']){
  const obj=structuredClone(layout);bad(obj);assert.throws(()=>parseLayout(obj))
 }
})
