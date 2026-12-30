import {cal} from '../src/calibration.mjs'
import {dot} from '../src/metrology.mjs'
const mul=(a,b)=>a.map(x=>x*b)
const place=(a,b,s=1)=>a.map((x,i)=>x+s*b[i])
const pi=Math.PI,zero=[0,0,0],z=[0,0,1],y=[0,1,0]
const ink={SCAM:'#007d73',PCAM:'#165db2',EPD:'#81511a'}
// Orthographic cutaway schematic. Lengths denote directions; the depicted
// distances, aperture sizes and the azimuths are not dimensional CAD data.
export function instrumentMap(canvas,select){
 const ctx=canvas.getContext('2d'),W=460,H=306
 let yaw=-.94,pitch=.50,ports,current,tilt,points=[],drag
 canvas.width=W*2;canvas.height=H*2;ctx.scale(2,2)
 function draw(){
  const c=Math.cos(yaw),s=Math.sin(yaw),h=Math.sin(pitch),k=Math.cos(pitch)
  const u=[c,0,-s],v=[-s*h,k,-c*h],n=[s*k,h,c*k]
  const xy=a=>[W/2+dot(a,u)*119,H/2-dot(a,v)*119]
  ctx.fillStyle='#f6f9fc';ctx.fillRect(0,0,W,H)
  function path(vs,stroke,width=1,fill){
   ctx.beginPath()
   for(const a of vs)ctx.lineTo(...xy(a))
   if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
   if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function circle(at,x,y,r){
   return Array.from({length:49},(_,i)=>place(place(at,x,r*Math.cos(i*pi/24)),y,r*Math.sin(i*pi/24)))
  }
  function label(str,x,y,color,size=12){
   ctx.fillStyle=color;ctx.font='500 '+size+'px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,x,y)
  }
  function tube({n,u,v},t,len,rad,a,b,edge){
   const f=circle(mul(n,t),u,v,rad),g=circle(mul(n,t+len),u,v,rad)
   const pieces=f.slice(1).map((q,i)=>[f[i],q,g[i+1],g[i]])
   pieces.sort((a,b)=>dot(a[0],view)-dot(b[0],view))
   for(const part of pieces){
    const blend=.4+.6*Math.sin(Math.atan2(dot(part[0],v),dot(part[0],u)))
    const col='hsl(210,22%,'+(73+17*blend)+'%)'
    path(part,col,.4,col)
   }
   path(f,edge,.9,dot(n,view)<0?a:null);path(g,edge,.9,dot(n,view)>=0?b:null)
  }
  const view=n,x=[1,0,0],l=1.06
  for(const r of [.48,.91])path(circle(zero,x,z,r),'#d2dfea')
  ctx.setLineDash([4,4])
  path(circle(zero,x,y,.91),'#d2dfea');path(circle(zero,y,z,.91),'#d2dfea')
  path([mul(y,-.94),mul(y,.94)],'#9baec2')
  ctx.setLineDash([])
  if(ports[0].kind==='PCAM'){
   // 4.2 sr acceptance boundary. EPD is outside this cone.
   const m=1-cal['collector.omega']/(2*pi),ring=circle(mul(z,-m*.81),x,y,.81*Math.sqrt(1-m*m))
   path(ring,'#abc4dc',1,'#e1edf873')
   for(let j=0;j<48;j+=6)path([zero,ring[j]],'#c2d5e7',.8)
  }
  path([mul(z,-1.3),zero],'#ef8c49',2.7)
  ctx.setLineDash([4,3]);path([zero,mul(z,1.26)],'#e78e50',1.4);ctx.setLineDash([])
  const [lx,ly]=xy(mul(z,-1.38)),[zx,zy]=xy(mul(z,1.38))
  label('−Z',lx,ly,'#a04f1a');label('+Z',zx,zy,'#a04f1a')
  for(const a of ports){
   if(current!==a)ctx.setLineDash([4,3])
   path([zero,mul(a.n,.86)],current===a?ink[a.kind]:'#8198ad',current===a?2.5:1.2)
   ctx.setLineDash([])
  }
  if(current.kind==='SCAM'){
   path([mul(current.n,-.90),zero],'#52aaa0',2)
   path(circle(mul(current.n,-.90),current.u,current.v,.065),'#188a7b',1,'#cff3ed')
  }
  for(const a of [...ports,null].sort((a,b)=>dot(view,a?.n||zero)-dot(view,b?.n||zero))){
   if(!a){
    // Exaggerated angular marker. Orientation follows the actual tin sheet.
    const {angle,azimuth,droplet}=tilt,ca=Math.cos(azimuth),sa=Math.sin(azimuth)
    const axisU=[ca*Math.cos(angle),sa*Math.cos(angle),Math.sin(angle)]
    const axisV=[-sa,ca,0]
    const a=droplet?u:axisU,b=droplet?v:axisV
    path(circle(zero,a,b,droplet?.058:.117),'#465f80',1.6,'#7398bf')
    if(!droplet)path(circle(zero,a,b,.076),'#cedfec',1.1)
    const [i,j]=xy(zero)
    ctx.beginPath();ctx.arc(i,j,3.4,0,pi*2);ctx.fillStyle='#073e75';ctx.fill()
    continue
   }
   const cam=a.kind!=='EPD',edge=ink[a.kind],active=current===a
   tube(a,.78,.055,cam?.056:.05,edge,edge,edge)
   tube(a,.838,cam?.17:.112,cam?.081:.067,'#b9c9db',active?edge:'#d5e1eb',active?edge:'#7c91a6')
   if(cam)tube(a,1.01,.03,.051,edge,'#6f88a1','#6e8397')
  }
  const chosen=[]
  for(const a of [current,...ports.filter(a=>a!==current)]){
   const [p,q]=xy(mul(a.n,l)),edge=ink[a.kind],active=current===a
   let i=p,j=q
   const angle=Math.atan2(q-H/2,p-W/2)
   const fit=(x,y)=>x>=25&&x<W-25&&y>16&&y<H-16&&Math.hypot(x-W/2,y-H/2)>41&&
    chosen.every(b=>Math.abs(b.i-x)>45||Math.abs(b.j-y)>27)&&
    ports.every(b=>{const [i,j]=xy(mul(b.n,.9));return Math.hypot(i-x,j-y)>29})
   seek:for(let r=24;r<260;r+=7)for(const f of [0,.5,-.5,1,-1,1.57,-1.57,2,-2,3.14]){
    i=p+r*Math.cos(f+angle);j=q+r*Math.sin(f+angle)
    if(fit(i,j))break seek
   }
   chosen.push({a,i,j,p,q,edge,active})
   ctx.lineWidth=1;ctx.strokeStyle=active?edge:'#b2c1d0';ctx.beginPath();ctx.moveTo(p,q);ctx.lineTo(i,j);ctx.stroke()
  }
  for(const {a,i,j,edge,active} of chosen){
   ctx.beginPath();ctx.roundRect(i-19,j-11,38,22,4)
   ctx.fillStyle=active?edge:'#fff';ctx.fill();ctx.strokeStyle=active?edge:'#c2d1df';ctx.stroke()
   label(a.id,i,j+.6,active?'#fff':edge,13)
  }
  points=chosen
  // Instrument vectors use the native solver basis (right, up, axial).
  // Display the same falling-X, transverse-Y, PF-to-IF-Z triad as #axisDock.
  for(const [a,t,col] of [[mul(y,-1),'X','#bb594a'],[x,'Y','#2c8058'],[z,'Z','#1c66b6']]){
   const dx=dot(a,u),dy=-dot(a,v)
   ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(42,H-38);ctx.lineTo(42+dx*24,H-38+dy*24);ctx.stroke()
   label(t,42+dx*33,H-38+dy*33,col,11)
  }
 }
 function target(e){
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height
  return points.find(p=>Math.hypot(p.i-x,p.j-y)<23||Math.hypot(p.p-x,p.q-y)<20)
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
 canvas.onpointermove=e=>{
  canvas.style.cursor=drag?'grabbing':target(e)?'pointer':'grab'
  if(!drag)return
  // Use the same grab direction and scale per displayed height as #space.
  const step=1.4*pi/Math.max(1,canvas.getBoundingClientRect().height)
  yaw=drag[2]-(e.clientX-drag[0])*step
  pitch=Math.max(-1.4,Math.min(1.4,drag[3]+(e.clientY-drag[1])*step));draw()
 }
 canvas.onpointerup=e=>{
  const hit=target(e)
  if(drag&&hit&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<4)select(hit.a)
  drag=null
 }
 canvas.onpointercancel=()=>{drag=null}
 const reset=()=>{yaw=-.94;pitch=.50;draw()}
 canvas.onkeydown=e=>{
  if(e.key==='Home')return reset()
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  const step=(e.shiftKey?15:5)*pi/180
  yaw+=e.key==='ArrowLeft'?step:e.key==='ArrowRight'?-step:0
  pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)));draw()
 }
 return {set(list,item,result,droplet){ports=list;current=item;tilt={angle:result.tiltDeg*pi/180,azimuth:result.azimuth,droplet};draw()},reset}
}
