import {aimKeys,aimState} from '../src/pointing.mjs'

// One command span, looking toward the incoming beam. All marks use the same frame.
// This control is a geometric overlay, not a fifth detector.
export function aimPad(canvas,read,apply,which) {
  const c=canvas.getContext('2d')
  const size=300
  canvas.width=canvas.height=size
  let pointer=null
  function point(e){
    const rect=canvas.getBoundingClientRect()
    const p=read(),[x,y]=aimKeys(p,which())
    const {limit,bx,by,x0,y0,multiplier}=state
    const step=state.keys[0]==='x'?5:1
    const quantize=v=>Math.max(-limit,Math.min(limit,Math.round(v/step)*step))
    const a=quantize(limit*(2*(e.clientX-rect.left)/rect.width-1)-(bx-x0)/multiplier),b=quantize(limit*(1-2*(e.clientY-rect.top)/rect.height)-(by-y0)/multiplier)
    if(a!==p[x]||b!==p[y])apply({...p,[x]:a,[y]:b})
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||pointer!==null)return
    pointer=e.pointerId
    canvas.setPointerCapture(pointer)
    point(e)
  }
  canvas.onpointermove=e=>{if(e.pointerId===pointer)point(e)}
  canvas.onpointerup=e=>{if(e.pointerId===pointer){point(e);pointer=null}}
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{pointer=null}
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
    if(!d&&e.key!=='Home')return
    e.preventDefault()
    const p=read(),step=(e.shiftKey?5:1)*(state.keys[0]==='x'?5:1),[x,y]=state.keys
    const clip=v=>Math.max(-state.limit,Math.min(state.limit,v))
    apply({...p,[x]:d?clip(p[x]+d[0]*step):0,[y]:d?clip(p[y]+d[1]*step):0})
  }
  function circle(x,y,r,fill,stroke,width=2){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  function line(x,y,u,v,color,w=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  let state
  return r=>{
    state=aimState(read(),r,which())
    const {color,scale,short,long,waist,power}=state
    const x=150+state.bx*scale,y=150-state.by*scale,tx=150+state.tx*scale,ty=150-state.ty*scale
    c.fillStyle='#f7faff';c.fillRect(0,0,size,size)
    for(let i=30;i<size;i+=30){
      const color=i===150?'#9caebe':'#dce4ee'
      line(0,i,300,i,color,i===150?2:1)
      line(i,0,i,300,color,i===150?2:1)
    }
    c.fillStyle='#536d89';c.font='500 21px Arial';c.fillText('+Y',268,141);c.fillText('+X',158,291)
    c.beginPath();c.ellipse(tx,ty,short*scale,long*scale,-r.azimuth,0,Math.PI*2)
    c.fillStyle='rgba(49,105,191,.088)';c.fill();c.strokeStyle='#3976b6';c.lineWidth=2.5;c.stroke()
    line(tx-10,ty,tx+10,ty,'#245d9e',3)
    line(tx,ty-10,tx,ty+10,'#245d9e',3)
    if(x!==tx||y!==ty){
      c.setLineDash([5,4]);line(tx,ty,x,y,'#996341',2.5);c.setLineDash([])
    }
    if(power>0){
      const g=c.createRadialGradient(x,y,0,x,y,waist*scale)
      g.addColorStop(0,color+'59');g.addColorStop(1,color+'00')
      circle(x,y,waist*scale,g,color+'98',2)
    const u=150+state.x0*scale,v=150-state.y0*scale
    if(Math.hypot(u-x,v-y)>3){
      c.setLineDash([5,5]);line(u,v,x,y,'#2f4b65',2);c.setLineDash([])
      circle(u,v,8,null,'#3e5874',2.5)
    }
    }
    circle(x,y,11,color,'#ffffff',3)
    circle(x,y,3.6,'#ffffff')
    canvas.title=state.name+'指向。蓝色十字为靶心，实心点为光轴，空心点为入瞳归零的位置。点击或拖动调整横移，指令范围 ±'+state.limit+(state.keys[0]==='x'?' µrad':' µm')
    canvas.setAttribute('aria-label',state.name+'指向靶面。相对靶心 X '+((y-ty)/scale).toFixed(2)+' 微米，Y '+((x-tx)/scale).toFixed(2)+' 微米。方向键调节，Home 归零。')
  }
}
