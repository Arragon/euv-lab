// Assembly coordinates in layout units. +X along the drive axis, +Y up.
// Direction/length are only geometrically meaningful within one subsection.
export const source=[.64,0,0], exit=[4.62,0,0]
const center=(source[0]+exit[0])/2, c=(exit[0]-source[0])/2, a=center+1.04
const b=Math.sqrt(a*a-c*c)
export function collectorX(radius){return center-a*Math.sqrt(1-(radius/b)**2)}
export function collectorPoint(radius,t){return [collectorX(radius),radius*Math.sin(t),radius*Math.cos(t)]}
export function collectorNormal([x,y,z]){return [(x-center)/(a*a),y/(b*b),z/(b*b)]}
export const illumination=[[5.16,-.16,0],[5.94,1.55,.18],[5.10,1.16,-.23],[6.60,2.02,-.1]]
export const reticle=[7.32,3.09,0]
export const projection=[[8.04,1.75,.05],[7.23,1.08,.12],[8.91,.55,-.05],[7.12,-.04,-.16],[8.86,-.65,.12],[8.15,-1.16,0]]
export const waferCenter=[8.00,-2.07,0]
export const optics=[exit,...illumination,reticle,...projection,waferCenter]
export function normalAt(index){
 const point=optics[index]
 const unitTo=v=>{
  const d=v.map((x,i)=>x-point[i])
  return d.map(x=>x/Math.hypot(...d))
 }
 const a=unitTo(optics[index-1]), b=unitTo(optics[index+1])
 const d=a.map((v,i)=>v+b[i])
 return d.map(v=>v/Math.hypot(...d))
}
