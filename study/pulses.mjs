import {effectiveRP} from '../src/controls.mjs'
import {simulate} from '../src/model.mjs'
import {centerBeam} from '../src/pointing.mjs'
const n=(v,d=1)=>Math.abs(v)<.5*10**(-d)?(0).toFixed(d):v.toFixed(d)
const pct=v=>n(v*100,2)+'%'
const xy=(x,y,d=1)=>n(-y,d)+' / '+n(x,d)
export const pulseLabel=(p,r)=>!p.rp?'稀化未开启':!r.rpValid?'时序无效，RP 未触发':
 !effectiveRP(p,r)?'稀化能量为零':!r.rpDrive?'未形成可稀化靶片':'云质量 '+pct(r.cloudMass)
const axis=(hit,power)=>!power?'无光':hit?'轴在靶内':'轴在靶外'
// Face-on views. Axis and energy centroid share a scale within each frame.
function diagram(r,rad,minor,dx,dy,mx,my,w,color,cloud=false){
 const scale=32/Math.max(w+Math.hypot(dx,dy)/2,rad+Math.hypot(dx,dy)/2,1)
 const x=40-dx*scale/2,y=40+dy*scale/2
 const b=x+scale*dx,a=y-scale*dy
 const spot=(x,y,r,col)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+col+'" stroke="white" stroke-width="1"/>'
 return '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M3 40h74M40 3v74" stroke="#d9e2ef"/>'+
 '<ellipse cx="'+x+'" cy="'+y+'" rx="'+minor*scale+'" ry="'+rad*scale+'" transform="rotate('+(-r.azimuth*180/Math.PI)+' '+x+' '+y+')" stroke="#52789f" fill="#d8e6f2"/>'+
 (cloud&&r.cloudMass?'<circle cx="'+(x+(r.cloudX-r.tx)*scale)+'" cy="'+(y-(r.cloudY-r.ty)*scale)+'" r="'+(r.cloudSigma*2*scale)+'" fill="#7556c42b" stroke="#8d72bc" stroke-dasharray="3 2"/>':'')+
 '<circle cx="'+b+'" cy="'+a+'" r="'+w*scale+'" fill="'+color+'12" stroke="'+color+'"/>'+
 '<path d="M'+x+' '+y+'L'+b+' '+a+'" stroke="'+color+'"/>'+spot(b,a,3.5,color)+
 (mx===null?'':spot(x+mx*scale,y-my*scale,2.1,'#172939'))+'</svg>'
}
export function chain(p,r,phase){
 const cell=(t,title,svg,line1,line2,last)=>'<button data-jump="'+t+'"'+(phase===t?' class="now"':'')+'><b>'+title+'</b><div>'+svg+'<div><span>'+line1+'</span><span>'+line2+'</span><small>'+last+'</small></div></div></button>'
 const shift=(x,y)=>xy(x,y,1)
 const angle=r.tiltDeg
 const tilt='<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M6 40H74M40 7V73" stroke="#adbed2" stroke-dasharray="3 3"/><g transform="rotate('+angle+' 40 40)"><ellipse cx="40" cy="40" rx="'+(3+16*(1-r.flat))+'" ry="30" fill="#c1d5e9" stroke="#557a9c"/><path d="M40 40H74m-6 -4 6 4-6 4" fill="none" stroke="#1468b2" stroke-width="2"/></g></svg>'
 return '<div class="chainGrid">'+
 cell(1,'预光落点 · PP',diagram(r,p.tin/2,p.tin/2,r.ppDx,r.ppDy,r.ppMJ?r.ppCx:null,r.ppCy,r.ppSpot,'#00837c'),axis(r.ppInside,r.ppMJ),'偏心 '+n(r.ppDelta)+' µm',shift(r.ppDx,r.ppDy))+
 cell(2,'反冲与倾角',tilt,'推进 '+n(r.advance)+' µm','倾角 '+n(angle,2)+'°',shift(r.pushX,r.pushY))+
 (p.rp?cell(2.5,'稀化落点 · RP',r.rpValid?diagram(r,r.rpRadius,r.rpMinor,r.rpDx,r.rpDy,r.rpCaptured?r.rpCx:null,r.rpCy,r.rpSpot,'#7653b6'):'',r.rpValid?'截获 '+n(100*r.rpOverlap)+'%':'未触发','云占 '+n(100*r.cloudMass)+'%',r.rpValid?shift(r.rpDx,r.rpDy):'—'):'')+
 cell(3,'主光落点 · MP',diagram(r,r.radius,r.minor,r.mpDx,r.mpDy,r.plasma?r.sx-r.tx:null,r.sy-r.ty,r.waist,'#d95d19',true),axis(r.mpInside,r.drive),'面内 '+n(r.mpDistance)+' µm',shift(r.mpDx,r.mpDy))+
 '</div><div class="chainNote">末行为 X / Y（µm），依次为相对落点、反冲推移和后续相对落点。色点为光轴，黑点为质心。各图独立缩放。</div>'
}
export function compareShots(p,r){
 const shot=beam=>{const a=centerBeam(p,r,beam);return a?simulate(a):null}
 const cols=[['当前',r],['预光居中',shot('pp')],...(p.rp?[['关闭 RP',simulate({...p,rp:0})],['RP 居中',shot('rp')]]:[]),['主光居中',shot('mp')]]
 const released=p.rp?simulate({...p,rp:0}):null
 const result=released?'<p>相对关闭 RP，云层增加 '+pct(r.cloudCoupling)+' 的入射主光耦合，残片耦合由 '+pct(released.coldCoupling)+' 变为 '+pct(r.coldCoupling)+'，总耦合由 '+pct(released.coupling)+' 变为 '+pct(r.coupling)+'。IF 从 '+n(released.ifW,2)+' W 变为 '+n(r.ifW,2)+' W。</p>':''
 const fields=[
  ['预光偏心 X / Y',v=>xy(v.ppDx,v.ppDy)],['滴面受光质心 X / Y',v=>v.ppMJ?xy(v.ppCx,v.ppCy,2):'—'],
  ['预光几何截获 · µJ',v=>n(v.ppCaptured*1000,2)],
  ['横向反冲 X / Y · m/s',v=>xy(v.ux,v.uy,2)],['法向倾角 · °',v=>n(v.tiltDeg,2)],
  ['横向推移 X / Y',v=>xy(v.pushX,v.pushY,2)],['轴向推进',v=>n(v.advance,2)],
  ['靶心 X / Y',v=>xy(v.tx,v.ty,2)],['靶片直径',v=>n(v.radius*2)],
  ...(p.rp?[
   ['RP 相对落点 X / Y',v=>v.rpValid?xy(v.rpDx,v.rpDy):'—'],
   ['RP 截获 · mJ',v=>n(v.rpCaptured,3)],['云质量 / 全滴',v=>pct(v.cloudMass)],
   ['云中心 X / Y',v=>v.cloudMass?xy(v.cloudX,v.cloudY):'—'],
   ['云横向 / 轴向 σ',v=>v.cloudMass?xy(v.cloudSigma,v.cloudDepth):'—'],
   ['峰值质量密度 · kg/m³',v=>v.cloudMass?n(v.cloudDensity,2):'—']]:[]),
  ['主光相对落点 X / Y',v=>xy(v.mpDx,v.mpDy,2)],
  ['靶面坐标 U / V',v=>v.flat?xy(v.mpU,v.mpV,2):'—'],
  ['轴线交点深度 ΔZ',v=>v.flat?n(v.mpDepth,2):'—'],
  ['光轴在有限靶面内',v=>!v.flat?'—':v.mpInside?'是':'否'],
  ['冷靶投影重叠',v=>pct(v.overlap)],['残片 / 云耦合',v=>pct(v.coldCoupling)+' / '+pct(v.cloudCoupling)],
  ['有效耦合',v=>pct(v.coupling)],['带内 CE',v=>pct(v.ce)],
  ['发光质心 X / Y',v=>v.plasma?xy(v.sx,v.sy,2):'—'],
  ['源端 · W',v=>n(v.plasma,2)],['IF 孔前 X / Y · mm',v=>v.beforeIF?xy(v.ix,v.iy,3):'—'],
  ['IF 功率 · W',v=>n(v.ifW,2)],['相对当前 · W',v=>n(v.ifW-r.ifW,2)],['晶圆剂量 · mJ/cm²',v=>n(v.dose,2)]
 ]
 return '<p class="guide">联动时 RP 或 MP 居中都会移动同一组指向。同束模式关闭 RP 会将能量归还主峰。位置单位为 µm，X 向下、Y 向右、Z 从 PF 指向 IF。</p>'+
 (p.rp?'<p>PP → RP '+(r.rpValid?n(r.rpTime,3)+' µs':'—')+'　·　RP → MP '+p.rpLead+' ns　·　'+pulseLabel(p,r)+'。稀化与发光均为未标定估算。</p>':'')+
 result+'<div class="matrix"><table><thead><tr><th>同工况对照</th>'+cols.map(([k])=>'<th>'+k+'</th>').join('')+
 '</tr></thead><tbody>'+fields.map(([k,f])=>'<tr><td>'+k+'</td>'+cols.map(([,v])=>'<td>'+(v?f(v):'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
 '<p>滴面质心相对原滴心，RP 和主光落点各自相对到达时的靶心。推移只含反冲，不含自由下落。U 轴沿预光偏心方向抬升，V 轴与其正交。交点超出靶面时列出延长面的坐标，光束边缘仍可能照到锡。未成片或校正超出行程时显示 —。</p>'+
 '<p>稀化层从主体锡量中扣除。主光先与稀化云耦合，剩余光再与局部减薄的靶片耦合。'+(p.resolved?'分时模型对带内半球光积分得到 CE':'有效耦合乘峰值强度响应和 4.5% 系数给出 CE')+'，分母只计主光。几何居中不保证 IF 最大。</p>'+
 '<p class="foot">S6、S31、S33 第 31 页、S38、S39。沿用双脉冲基线，加入独立到靶 RP。公开路线中的 1 µm PP / RP 和约 10 µm MP 仅作时序参考。云扩散、质量分配和光学响应为假设，未求解电离或辐射输运。</p>'
}
