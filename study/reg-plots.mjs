const fixed=(n,k=2)=>Number.isFinite(n)?n.toFixed(k):'—'
export function graph(canvas,lines,range,where,unit,time=false){
 const w=canvas.clientWidth,h=canvas.clientHeight,g=canvas.getContext('2d')
 canvas.width=w*2;canvas.height=h*2;g.scale(2,2)
 const values=lines.flatMap(l=>l.points.map(p=>p.v)).filter(Number.isFinite)
 if(!values.length)return
 const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1
 const [left,right]=range,L=58,R=w-18,T=17,H=h-41
 const X=t=>L+(R-L)*(right===left?.5:(t-left)/(right-left)),Y=v=>T+H*(1-(v-lo)/span)
 g.font='11px Arial';g.textAlign='right'
 for(let i=0;i<=3;i++){
  const v=lo+span*i/3,y=Y(v)
  g.fillStyle='#4b6681';g.fillText(Math.abs(v)>9999?v.toExponential(1):fixed(v,span>=20?1:span>=.5?2:3),L-7,y+3)
  g.fillStyle='#e0e8f0';g.fillRect(L,y,R-L,1)
 }
 g.textAlign='left';g.fillStyle='#4b6681';g.fillText(unit,6,10)
 const steps=right===left?0:4
 for(let i=0;i<=steps;i++){
  const t=left+(right-left)*i/(steps||1)
  g.textAlign=i===0?'left':i===steps?'right':'center'
  g.fillText(time?(right-left<1?Math.round(t*1e6)+' ns':new Date(Number(time.epoch/1000000n)+t).toISOString().slice(11,23)):fixed(t,1),X(t),h-6)
 }
 for(const [i,line] of lines.entries()){
  g.beginPath();g.lineWidth=1.8;g.strokeStyle=line.color;g.fillStyle=line.color
  let move=true
  g.setLineDash(i?[5,3]:[])
  for(const p of line.points){
   if(!Number.isFinite(p.v)){move=true;continue}
   const x=X(p.t),y=Y(p.v)
   if(move)g.moveTo(x,y);else g.lineTo(x,y)
   if(time){g.fillRect(x-2.3,y-2.3,4.6,4.6)}
   move=false
  }
  g.stroke()
 }
 g.setLineDash([])
 if(where!=null&&where>=left&&where<=right){
  const x=X(where);g.fillStyle='#465e79';g.fillRect(x,T,1,H)
  for(const l of lines){
   const p=l.points.find(p=>p.t===where&&Number.isFinite(p.v))
   if(p){g.beginPath();g.arc(x,Y(p.v),4,0,Math.PI*2);g.fillStyle=l.color;g.fill();g.strokeStyle='white';g.stroke()}
  }
 }
 const locate=e=>{
  const t=left+(right-left)*Math.min(1,Math.max(0,(e.offsetX-L)/(R-L)))
  return lines[0].points.reduce((a,b)=>Math.abs(a.t-t)<=Math.abs(b.t-t)?a:b)
 }
 canvas.onmousemove=e=>{
  const p=locate(e)
  canvas.title=time?'#'+p.seq+'   '+fixed(p.v,3)+' '+unit:fixed(p.t,2)+' ns   '+lines.map(l=>fixed(l.points.find(b=>b.t===p.t)?.v,3)).join(' / ')+' '+unit
 }
 return locate
}
