const colors=['#115fad','#027969','#a95012','#8056a5','#bc455a','#556432']
const heat=[[6,23,43],[14,51,94],[12,107,174],[47,176,196],[255,197,88],[255,245,199]]
const rgb=t=>{
 const f=Math.min(.99999,t)*5,i=Math.floor(f)
 return heat[i].map((x,j)=>x+(heat[i+1][j]-x)*(f-i))
}
const size=(el)=>{
 el.width=920;el.height=612
 const c=el.getContext('2d');c.scale(2,2);c.textBaseline='middle';c.font='12px Arial,sans-serif';return c
}
export function cameraImage(el,im,shadow,id){
 const ctx=size(el),{width:w,height:h,pixels,peak,pitch}=im
 const off=document.createElement('canvas')
 off.width=w;off.height=h
 const c=off.getContext('2d'),data=c.createImageData(w,h)
 for(let i=0;i<w*h;i++){
  const g=241-pixels[i]*219
  const color=shadow?[g-5,g,g+4]:rgb(peak?Math.sqrt(pixels[i]/peak):0)
  data.data.set([...color,255],i*4)
 }
 c.putImageData(data,0,0)
 ctx.drawImage(off,0,0,460,306)
 const fg=shadow?'#22384e':'#e5eff8',d=460/w/pitch
 const label=(s,x,y)=>{ctx.fillStyle=fg;ctx.fillText(s,x,y)}
 ctx.font='bold 12px Arial,sans-serif'
 label(id+'   /   '+(shadow?'560 nm':'REL'),16,20)
 ctx.font='12px Arial,sans-serif';label('↑ v',422,21);label('u →',421,39)
 // Field center and the measured centroid are distinct overlays.
 ctx.strokeStyle=shadow?'#57799a99':'#b9c9dd66';ctx.lineWidth=.75
 ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(230,0);ctx.lineTo(230,306)
 ctx.moveTo(0,153);ctx.lineTo(460,153);ctx.stroke();ctx.setLineDash([])
 if(peak){
  const x=230+d*im.cu,y=153-im.cv*306/h/pitch
  ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2)
  ctx.moveTo(x-11,y);ctx.lineTo(x+11,y);ctx.moveTo(x,y-11);ctx.lineTo(x,y+11)
  ctx.lineWidth=2.8;ctx.strokeStyle='#ffffffdd';ctx.stroke()
  ctx.lineWidth=1.45;ctx.strokeStyle='#bb421c';ctx.stroke()
 }
 const unit=pitch*w>=420?100:pitch*w>=220?50:25
 ctx.fillStyle=fg;ctx.fillRect(16,287,unit*d,2);label(unit+' µm',16,275)
 ctx.textAlign='right';label(shadow?'透射率':'相对强度',335,282)
 ctx.textAlign='center';label('0',346,282);label('1',438,282)
 for(let i=0;i<=76;i++){
  const g=22+219*i/76
  ctx.fillStyle='rgb('+(shadow?[g-5,g,g+4]:rgb(Math.sqrt(i/76))).join(',')+')'
  ctx.fillRect(354+i,278,1,8)
 }
 if(!peak){ctx.font='15px sans-serif';label(shadow?'视场内无靶影':'无发光信号',230,116)}
}
export function responseGraph(el,results,selected,shot=null){
 const ctx=size(el)
 ctx.fillStyle='#f6f9fc';ctx.fillRect(0,0,460,306)
 const t0=results[0].samples[0][0],t1=results[0].samples.at(-1)[0],top=Math.max(...results.map(a=>a.peak))||1
 const x=t=>55+(t-t0)*381/(t1-t0),y=v=>257-184*v/top
 ctx.fillStyle='#354f69';ctx.fillText('带内辐射强度  /  MW·sr⁻¹',15,23)
 ctx.fillText('相对 MP 峰值  /  ns',180,292)
 ctx.lineWidth=1;ctx.strokeStyle='#d4dee8'
 for(let j=0;j<=4;j++){
  ctx.textAlign='right'
  ctx.fillText((top*j/4).toPrecision(3),47,y(top*j/4))
  ctx.beginPath();ctx.moveTo(55,y(top*j/4));ctx.lineTo(436,y(top*j/4));ctx.stroke()
  ctx.textAlign='center'
  const t=t0+(t1-t0)*j/4
  ctx.fillText(t.toFixed(1),x(t),271)
 }
 ctx.setLineDash([4,4]);ctx.strokeStyle='#da8b54';ctx.beginPath();ctx.moveTo(x(0),65);ctx.lineTo(x(0),257);ctx.stroke();ctx.setLineDash([])
 ctx.textAlign='left'
 for(const i of results.map((a,i)=>i).sort((a,b)=>+(results[a].id===selected)-+(results[b].id===selected))){
  const a=results[i],on=a.id===selected
  ctx.strokeStyle=ctx.fillStyle=colors[i];ctx.lineWidth=on?2.5:1.5
  ctx.fillRect(56+i*(388/results.length),44,16,on?3:2);ctx.fillText(a.id,78+i*(388/results.length),46)
  if(!on)ctx.setLineDash([5+i*2,4])
  ctx.beginPath()
  for(const [t,v] of a.samples)ctx.lineTo(x(t),y(v))
  ctx.stroke();ctx.setLineDash([])
 }
 if(shot&&shot.dt>=0){
  const current=Math.min(t1,Math.max(t0,shot.plasmaTime)),u=x(current)
  ctx.strokeStyle='#183857';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(u,58);ctx.lineTo(u,257);ctx.stroke()
  const samples=results.find(a=>a.id===selected).samples
  const i=Math.round((current-t0)*(samples.length-1)/(t1-t0))
  ctx.fillStyle='#183857';ctx.beginPath();ctx.arc(u,y(shot.dt===0?0:samples[i][1]),3.5,0,Math.PI*2);ctx.fill()
 }
 if(!results.some(a=>a.hasTrace)){ctx.fillStyle='#435976';ctx.fillText('无带内波形',202,163)}
}
