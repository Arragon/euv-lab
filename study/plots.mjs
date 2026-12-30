import {imageData,cameras} from '../src/diagnostics.mjs'
const ramps=[
 ['#0c2036','#173c64','#1075a5','#26adc2','#92d9bb','#ffe47e','#ff862d','#fff5dc'],
 ['#161a26','#bec6d4'],
 ['#0c2036','#163053','#235089','#3f74bc','#7babe2','#ffcd89','#ff9951','#fff5dd'],
 ['#0c2036','#173356','#235e9f','#2c8fc4','#55bdd8','#ace5f5','#ffffff']
]
export const gradient=i=>'linear-gradient(90deg,'+ramps[i].join(',')+')'
const tables=ramps.map(stops=>{
 let rgb=stops.map(v=>v.slice(1).match(/../g).map(t=>parseInt(t,16)))
 return Array.from({length:256},(_,i)=>{
  let j=i/255*(stops.length-1),k=Math.min(Math.floor(j),stops.length-2)
  return rgb[k].map((x,n)=>x+(rgb[k+1][n]-x)*(j-k))
 })
})
export function paint(canvas,i,p,r,large=false){
 const w=large?940:Math.max(270,Math.min(520,Math.ceil(canvas.clientWidth*1.5)))
 const h=large==='reference'?Math.round(w*canvas.clientHeight/canvas.clientWidth):large?Math.round(w*(canvas.clientWidth<500?.9:.8)):Math.round(w*canvas.clientHeight/(canvas.clientWidth||1))||160
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d'),img=c.createImageData(w,h),buf=img.data
 const {pixels,span}=imageData(i,p,r,w,h)
 // Fixed scale and deterministic display grain. No shot-to-shot random data.
 let noise=1234
 for(let j=0;j<pixels.length;j++){
  let value=pixels[j]
  let t=i===1?value:Math.pow(Math.min(1,value),.45)
  const [a,b,d]=tables[i][Math.round(t*255)]
  const grain=((noise=Math.imul(16807,noise)>>>0)/4294967296-.5)*(i===1?16:3+8*t)
  const k=j*4;buf[k]=a+grain;buf[k+1]=b+grain;buf[k+2]=d+grain;buf[k+3]=255
 }
 c.putImageData(img,0,0)
 const pix=w/span,sc=large?2:1.35
 c.save();c.translate(w/2,h/2)
 function line(x1,y1,x2,y2,color,width=1){
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 const L=i===1?'#f4f7ff99':'#deeaff80'
 c.setLineDash([3*sc,3*sc])
 line(-w/2,0,w/2,0,L);line(0,-h/2,0,h/2,L)
 c.setLineDash([])
 for(let q=-10;q<=10;q++){
  const a=q*w/20
  line(a,-3*sc,a,3*sc,L);line(-3*sc,a,3*sc,a,L)
 }
 if(i===0||i===3){
  c.setLineDash([4*sc,4*sc]);c.beginPath()
  if(i===0)c.ellipse(r.tx*pix,-r.ty*pix,r.minor*pix,r.radius*pix,-r.azimuth,0,Math.PI*2)
  else c.arc(0,0,p.stop/2*pix,0,Math.PI*2)
  c.strokeStyle='#f3f4ffae';c.lineWidth=sc;c.stroke();c.setLineDash([])
 }
 if((i===0||i===1)&&r.cloudMass){
  c.setLineDash([4*sc,3*sc]);c.beginPath()
  c.arc(r.cloudX*pix,-r.cloudY*pix,2*r.cloudSigma*pix,0,Math.PI*2)
  c.strokeStyle=i===0?'#e1bcff':'#724fb1';c.lineWidth=sc;c.stroke();c.setLineDash([])
 }
 if(i===1&&r.drive>0){
  const x=r.bx*pix,y=-r.by*pix
  line(x-7*sc,y,x+7*sc,y,'#ff9e50',1.6*sc);line(x,y-7*sc,x,y+7*sc,'#ff9e50',1.6*sc)
 }
 c.restore()
 const len=i===3?1:100,end=w-10*sc
 c.textAlign='right';c.font=(10*sc)+'px Arial';c.fillStyle='#fff'
 c.shadowColor='#000';c.shadowBlur=4;c.shadowOffsetY=1
 c.fillText(len+' '+cameras[i][3],end,h-14*sc)
 line(end-len*pix,h-9*sc,end,h-9*sc,'#ffffff',1.6*sc)
}
