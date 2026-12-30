// All returned timestamps are relative to PP in ns. Source marks never
// stretch the solver trace. Unreported events retain a model label.
export function marksFor(c,shot){
 const known=shot?.eventsNs
 const base=c.marks.map(([k,t,label])=>[k,t,label,k==='pp'&&!!shot])
 if(!known)return base
 const result=base.map(([k,t,name,source])=>Object.hasOwn(known,k)?[k,known[k],name,true]:[k,t,name,source])
 if(known.rp!=null&&c.rp==null)result.push(['rp',known.rp,'RP',true])
 if(known.euv!=null&&c.euv==null)result.push(['euv',known.euv,'EUV 峰',true])
 return result.sort((a,b)=>a[1]-b[1])
}
export function adjacent(frames,index,dir,lo,hi){
 const id=frames[index]?.shot?.id
 if(!id)return Math.max(lo,Math.min(hi,index+dir))
 let i=index,remaining=Math.abs(dir),last=id
 while(remaining&&i+Math.sign(dir)>=lo&&i+Math.sign(dir)<=hi){
   i+=Math.sign(dir)
   const next=frames[i].shot?.id
   if(!next||next!==last)remaining--
   last=next
 }
 return i
}
// In regression keep the selected named gate when stepping between shots.
// Do not synthesize a missing exposure or step outside the UTC window.
export function matchedGate(frames,from,to,lo,hi){
 const a=frames[from],b=frames[to]
 if(!a?.shot||!b?.shot)return to
 const mark=Object.entries(a.shot.eventsNs||{}).find(([,ns])=>Math.abs(ns-a.ppNs)<.0005)?.[0]
 const target=mark?b.shot.eventsNs?.[mark]:a.ppNs
 if(target==null)return to
 for(let j=lo;j<=hi;j++){
  const f=frames[j]
  if(f.shot?.id===b.shot.id&&Math.abs(f.ppNs-target)<.0005)return j
 }
 return to
}

// Relative sensor gates are resolved afresh on each shot. UTC tolerance tests
// channel alignment within a packet. It is never a camera exposure search radius.
export function phaseTime({ref,offset},shot,c){
 const base=ref==='pp'?0:shot?shot.eventsNs?.[ref]:c?.[ref]
 return Number.isFinite(base)&&Number.isFinite(offset)?base+offset:null
}
export function phaseGate(kind,setting,c,source){
 if(!setting)return null
 const f=source?.f,shot=f?.shot
 if(source&&!shot)return {error:'无发次'}
 const t=phaseTime(setting,shot,c)
 if(t==null)return {error:'未报节点'}
 const mp=shot?shot.eventsNs?.mp:c.mp
 const dt=mp==null?null:t-mp
 if(kind==='E'&&dt==null)return {t,error:'未报 MP'}
 if(!source)return t<c.start||t>c.end?{error:'超出循环'}:{t,dt}
 const {frames=[f]}=source.run
 const [lo,hi]=source.bounds?.()||[0,frames.length-1]
 const list=frames.filter((a,i)=>i>=lo&&i<=hi&&a.shot?.id===shot.id&&a.shot.ppTimeNs===shot.ppTimeNs&&
   (kind==='E'||Math.abs(a.ppNs-t)<.0005)&&a.measurements?.some(m=>m.channel[0]===kind))
 if(!list.length)return {t,dt,issue:'同发缺测'}
 if(kind==='E'){
  const covers=a=>a.measurements.some(m=>m.channel[0]==='E'&&m.startNs!=null&&dt>=m.startNs-1e-8&&dt<=m.startNs+m.periodNs*(m.data.length-1)+1e-8)
  const frame=list.find(covers)
  return {t,dt,frame:frame||list[0],issue:frame?'':'超出波形'}
 }
 return {t,dt,frame:list[0]}
}
