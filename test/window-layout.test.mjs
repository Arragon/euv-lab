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

test('editor state round-trips separately from measurements and cannot inject control values',()=>{
 const l=row()
 l.editor={place:'float',width:440,hidden:false,rect:{x:1020,y:20,w:390,h:780},meterHeight:144,compact:false}
 const draft=structuredClone(l)
 draft.editor.inputs={MP:700}
 draft.editor.rect.color='#abc'
 assert.deepEqual(parseLayout(draft),l)
 assert.deepEqual(parseLayout(row()),row())
 for(const invalid of [{place:'none'},{width:-1},{hidden:'true'},{meterHeight:Infinity},{rect:{x:-1,y:0,w:370,h:490}},{compact:0}]){
  assert.throws(()=>parseLayout({...l,editor:{...l.editor,...invalid}}),/格式/)
 }
})
test('full workspace supports overlap in float mode but restricts side docks to the article',()=>{
 const article={width:1051,height:838,top:48,base:490}
 const workspace={w:1440,h:838}
 const rect={x:948,y:216,w:478,h:402}
 assert.deepEqual(floatBox(rect,workspace),rect)
 const pane=entry('DP','right')
 pane.rect=rect
 const layout={...emptyLayout(),windows:[pane]}
 const {positions:{DP:box}}=arrange(layout,article)
 assert.equal(box.x+box.w,article.width)
 assert.deepEqual(pane.rect,rect)
 const smaller=floatBox(rect,{w:1280,h:610})
 assert.equal(smaller.x+smaller.w,1280)
 assert.equal(smaller.y+smaller.h,610)
})

import {joinTabs,selectTab,separateTab,reorderTab,groupOf} from '../study/window-tabs.mjs'
test('group switches transfer one shared slot but never swap sensor settings',()=>{
 const state=row(),[a,b,c]=state.windows
 a.place='right';a.side=448
 b.view={choice:'P2',mag:2};c.view={tab:'wave',selected:'E3'}
 assert.ok(joinTabs(state,b.kind,a.kind))
 assert.ok(joinTabs(state,c.kind,b.kind))
 assert.equal(c.place,'right');assert.equal(c.side,448)
 const slot=arrange(state,wide).positions.EPD
 selectTab(state,a.kind)
 assert.deepEqual(arrange(state,wide).positions.SCAM,slot)
 assert.deepEqual(b.view,{choice:'P2',mag:2});assert.equal(c.view.selected,'E3')
 reorderTab(state,b.kind,0)
 assert.deepEqual(groupOf(state,a.kind).tabs,['PCAM','SCAM','EPD'])
 assert.deepEqual(parseLayout(state),state)
 assert.equal(separateTab(state,a.kind),'EPD')
 assert.equal(a.place,'float');assert.equal(c.place,'right')
 assert.equal(separateTab(state,b.kind),'EPD');assert.equal(state.groups.length,0)
})
test('layout rejects duplicate, missing, hidden-docked or alien tab members',()=>{
 const l=row()
 joinTabs(l,'SCAM','PCAM')
 assert.equal(joinTabs(l,'SCAM','PCAM'),false)
 for(const mutate of [g=>g.tabs.push('SCAM'),g=>g.tabs.push('missing'),g=>g.active='EPD',
  g=>g.tabs=['SCAM'],(g,l)=>l.groups.push({...g}),(g,l)=>l.windows.find(w=>w.kind==='PCAM').place='left']){
  const bad=structuredClone(l);mutate(bad.groups[0],bad)
  assert.throws(()=>parseLayout(bad),/格式/)
 }
})
