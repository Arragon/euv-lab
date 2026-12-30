// A/B sessions keep the existing, independently importable case schema.
// Use a common MP-relative delay, including when PP → MP differs.
import {snapshot,parseFile} from './records.mjs'
import {VERSION,simulate} from './model.mjs'
import {profile} from './live-diagnostics.mjs'
import {timeFrame} from './plasma.mjs'
import {detector,receiver,receive} from './epd.mjs'
const format='EUV-Lab-AB/1'
export function exportPair(A,B,epd){
 return JSON.stringify({format,A:snapshot(A),B:snapshot(B),epd},null,2)
}
export function importPair(text){
 const obj=JSON.parse(text)
 if(obj?.format!==format||obj.A?.version!==VERSION||obj.B?.version!==VERSION)throw Error('A/B 版本无效')
 const A=parseFile(JSON.stringify(obj.A)),B=parseFile(JSON.stringify(obj.B))
 if(obj.epd==null)return {A,B,epd:null}
 const {id,layout,dt,diameter,distance,field}=obj.epd
 if(!['asml','cymer','schupp'].includes(layout)||!Number.isFinite(dt))throw Error('EPD 布局或时间无效')
 const epd={id,layout,dt,diameter,distance,field}
 receiver(detector(layout,id),epd)
 const {c}=profile(B,simulate(B),layout)
 if(c.mp+dt<c.start-1e-8||c.mp+dt>c.end+1e-8)throw Error('时间超出 B 的单发范围')
 return {A,B,epd}
}
export function compareReceiver(p,epd,r=simulate(p)){
 const {id,layout,dt}=epd,q=profile(p,r,layout),{c}=q
 if(!q.available||c.mp+dt<c.start-1e-8||c.mp+dt>c.end+1e-8)return null
 const g=receiver(detector(layout,id),epd)
 const i=dt>0?c.data.frames.indexOf(timeFrame(c.data,c.mp+dt-c.peak)):-1
 const k=q.epd.findIndex(o=>o.id===id)
 const sample=receive(p,r,q,i,g,false)
 return {intensity:q.portKW[k][i]??0,watts:sample.watts}
}
