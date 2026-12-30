import {test} from 'node:test'
import assert from 'node:assert/strict'
import {check,review} from '../tools/guides.mjs'
test('Agent handoff: implementation and guides are synchronized',()=>check())
test('Guide drift includes new or removed components, styles, data adapters and model fields',()=>{
 const old={files:{'study/old.css':'v1'},guides:{}}
 const next={files:{'study/new.css':'v2','connect/feed.mjs':'v2','src/model.mjs':'v3'},guides:{}}
 const r=review(old,next)
 assert.ok(r.changed.includes('study/old.css'))
 assert.deepEqual(r.missing,['docs/FRONTEND.md','DESIGN.md','docs/DATA_CONNECT.md','docs/PHYSICS.md'])
 next.guides=Object.fromEntries(r.missing.map(d=>[d,'updated']))
 assert.deepEqual(review(old,next).missing,[])
})
