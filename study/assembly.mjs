import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {collectorPoint,collectorX,optics,normalAt} from '../src/optics.mjs'
import {zones,sector} from '../src/evolution.mjs'
const V=p=>new T.Vector3(...p), up=V([0,1,0]), X=[1,0,0],Y=[0,1,0],Z=[0,0,1],pi=Math.PI,tau=2*pi
export const positions=[[-8.68,0,0],[-5.87,0,0],[-2.58,0,0],[.83,0,0],[4.12,0,0],[7.55,.12,0]]
// "body" = housings and frames. "optic" = functional interfaces.
// Nothing here defines the physics. All ray normals use src/optics.mjs.
export function assembly(){
 const machine=new T.Group(),parts=positions.map(()=>new T.Group()),shell=new T.Group()
 machine.add(...parts,shell)
 let parent=parts[0]
 const dynamic={},zones3d=[]
 const material=(c,metalness=.18,roughness=.65)=>new T.MeshStandardMaterial({color:c,metalness,roughness,side:T.DoubleSide})
 const pale=material(0xdde5ed),base=material(0xb9c7d6),graphite=material(0x64798c),rim=material(0x8aa1b6),optic=material(0x456484,.4,.34)
 function add(g,p,m,n=Y,role='body'){
  const o=new T.Mesh(g,m);o.position.copy(V(p));o.quaternion.setFromUnitVectors(up,V(n).normalize())
  o.userData.role=role;parent.add(o);return o
 }
 const plate=(p,d,m,n=Y,role)=>add(new RoundedBoxGeometry(...d,2,Math.min(.055,Math.min(...d)/3)),p,m,n,role)
 const cyl=(p,r,h,m,n=X,role)=>add(new T.CylinderGeometry(r,r,h,64),p,m,n,role)
 const ring=(p,r,t,m,n=X,role)=>add(new T.TorusGeometry(r,t,8,64).rotateX(-pi/2),p,m,n,role)
 const shellArc=(p,r,h,m,a=0,b=tau)=>add(new T.CylinderGeometry(r,r,h,96,1,true,a,b),p,m,X)
 const beamline=(x,w,y,d)=>plate([x,y,0],[w,.12,d],base)
 beamline(-8.8,2.22,-.54,1.84)
 for(const z of [-.43,.43]){
  plate([-9.13,0,z],[1.48,.92,.79],pale)
  cyl([-8.37,0,z],.27,.12,graphite);cyl([-8.27,0,z],.16,.09,optic,X,'optic')
 }
 cyl([-7.95,0,0],.36,.4,base);ring([-7.73,0,0],.29,.034,optic,X,'optic')
 parent=parts[1];beamline(-5.71,3.93,-.74,1.52)
 for(let i=0;i<4;i++){
  const x=-7.13+i*.93,r=.42+.05*i
  plate([x,-.47,0],[.64,.44,1],base)
  cyl([x,0,0],r,.73,pale)
  cyl([x,0,0],r*.46,.78,optic,X,'optic')
  ring([x-.35,0,0],r,.021,graphite,X,'optic')
  ring([x+.35,0,0],r,.021,graphite,X,'optic')
 }
 parent=parts[2];beamline(-2.58,2.22,-.74,1.25)
 for(const x of [-3.46,-2.65,-1.87]){
  plate([x,-.44,0],[.17,.47,.75],base)
  shellArc([x,0,0],.44,.18,base)
  ring([x+.09,0,0],.42,.033,graphite,X,'optic')
 }
 dynamic.focus=ring([-1.27,0,0],.275,.035,optic,X,'optic')
 parent=parts[3]
 beamline(.87,3.12,-2.4,2.15)
 for(const x of [-.25,1.92])plate([x,-2.17,0],[.25,.45,1.97],base)
 shellArc([.86,0,0],2.13,2.55,pale,pi*.5,pi)
 for(const x of [-.44,2.15])shellArc([x,0,0],2.17,.075,rim,pi*.5,pi)
 for(const y of [-2.13,2.13])plate([.85,y,0],[2.7,.08,.12],base)
 // Equal-azimuth collector zones. The joint is numerical only.
 for(let j=0;j<zones;j++){
  const pts=[]
  for(let k=0;k<18;k++)for(let l=0;l<3;l++){
   const a=(j+l/3)*tau/zones,b=a+tau/(3*zones),r=.28+1.71*k/18,R=r+1.71/18
   for(const [d,t] of [[r,a],[R,a],[r,b],[r,b],[R,a],[R,b]])pts.push(...collectorPoint(d,t))
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals()
  const face=add(g,[0,0,0],material(0x7391b2,.25,.58),Y,'collector')
  zones3d.push(face)
 }
 const low=new T.Color(0x7699bd).convertLinearToSRGB(),high=new T.Color(0xb55d2f).convertLinearToSRGB()
 dynamic.paint=(p,r)=>{
  zones3d.forEach((o,j)=>{
   const {remaining}=sector(p,r.deposition,p.hours,j)
   o.material.color.copy(low).lerp(high,1-remaining).convertSRGBToLinear()
  })
 }
 for(const r of [.28,1.99])ring([collectorX(r),0,0],r,.033,optic,X,'collectorRim')
 ring([-.81,0,0],.41,.041,rim,X,'optic')
 const firstFeed=parent.children.length
 for(const [y,r,h,m] of [[2.47,.285,1.01,base],[2.08,.37,.09,rim],[1.74,.16,.48,graphite],[1.42,.068,.19,optic],[-1.78,.237,.61,base]])cyl([.64,y,0],r,h,m,Y,y===1.42?'optic':'body')
 ring([.64,-1.42,0],.265,.044,graphite,Y,'optic')
 for(let i=0;i<3;i++)plate([.64+.05*(-1)**i,-1.52-i*.12,.07],[.28,.042,.31],graphite,[.4*(-1)**i,1,0])
 for(const y of [.84,1.13])for(const k of [-1,1]){
  cyl([.64,y,k*1.32],.11,.55,base,Z).userData.curtain=true
  cyl([.64,y,k*1.04],.091,.046,optic,Z,'optic').userData.curtain=true
 }
 dynamic.feed=parent.children.slice(firstFeed).map(o=>[o,o.position.x])
 cyl([1.63,-2.3,-.69],.35,.95,base,Y)
 parent=shell;shellArc([.86,0,0],2.13,2.55,pale,-pi*.5,pi)
 parent=parts[4]
 for(const [x,r] of [[2.76,1.24],[3.46,.88],[4.35,.50]]){
  shellArc([x,0,0],r,.14,base)
  ring([x+.07,0,0],r,.03,rim,X,'optic')
 }
 dynamic.stop=ring([4.62,0,0],.285,.035,optic,X,'optic')
 parent=parts[5]
 beamline(7.88,4.08,-2.48,3.23)
 for(const x of [6.21,9.52])plate([x,.39,-1.34],[.13,5.7,.15],base)
 plate([7.84,3.42,-.07],[3.68,.17,2.58],pale)
 for(let k=1;k<optics.length-1;k++){
  const p=optics[k],n=normalAt(k),q=p.map((x,i)=>x-n[i]*.085)
  if(k===5){plate(q,[1.56,.13,1.17],base,n);plate(p,[1.45,.044,1.06],optic,n,'optic')}
  else{
   const r=k<5?.31:.46
   cyl(q,r+.02,.12,base,n);cyl(p,r,.055,optic,n,'optic')
   cyl([q[0],q[1],(q[2]-1.32)/2],.047,q[2]+1.32,base,Z)
  }
 }
 cyl([8,-2.26,0],1.46,.29,base,Y)
 cyl([8,-2.09,0],1.32,.04,optic,Y,'optic')
 return {machine,parts,shell,dynamic}
}
