// Swap materials only on the optical assembly. Keep the encoded light and
// measured target state independent of any display choice.
import * as T from 'three'
export function appearance(roots) {
 const meshes=[],cache=new Map()
 for(const root of roots)root.traverse(o=>{
  if(!o.isMesh||o.userData.beam)return
  const m=o.material
  const role=o.userData.role||'body'
  const map=role==='collector'?new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}):null
  if(map)map.color=m.color
  meshes.push({o,m,role,map})
 })
 function ghost(m,role){
  const key=m.uuid+role
  if(!cache.has(key)){
   const g=m.clone()
   g.transparent=true;g.opacity=role==='optic'?.62:.16
   g.depthWrite=false;g.side=T.FrontSide
   cache.set(key,g)
  }
  return cache.get(key)
 }
 return (mode,showMap=false)=>{
  for(const {o,m,role,map} of meshes){
    o.visible=mode!=='minimal'||!['body','collector','collectorRim'].includes(role)
    if(role==='collector'){
      o.material=showMap?map:m
      m.transparent=mode!=='solid'
      m.depthWrite=mode==='solid'
      m.opacity=mode==='ghost'?.48:mode==='minimal'?.32:1
      m.needsUpdate=true
    }else o.material=mode==='ghost'?ghost(m,role):m
  }
 }
}
