import {cal} from '../src/calibration.mjs'
import {opticalId} from '../src/controls.mjs'
import {describe} from '../src/focus.mjs'
import {series,scanFocus,paperTilt} from '../src/focus-scan.mjs'
import {chain} from './pulses.mjs'
import {sources} from '../src/sources.mjs'
const n=(v,k=2)=>Math.abs(v)<.5*10**-k?(0).toFixed(k):Math.abs(v)>1e5?v.toExponential(2):v.toFixed(k)
const sign=(v,d=2)=>(v>.5*10**-d?'+':'')+n(v,d)
const xy=(x,y)=>sign(-y)+' / '+sign(x)
const pct=v=>n(100*v,2)+'%'
const loc=b=>Math.abs(b.s)<1e-8?'束腰':b.s<0?'腰前':'腰后'
export const condition=b=>!b.valid?'RP 时序无效':!b.energy?'光束已关闭':loc(b)+(b.s===0?' · 平波前':b.s<0?' · 会聚':' · 发散')
export const fieldsFor=(id,p={})=>{
 const opt=opticalId(p,id)
 return [opt+'HX',opt+'HY',...(id==='pp'?['ppRadius','ppM2','ppSeed','tin','trigger','delay']:id==='rp'?(opt==='mp'?['m2','expand','rpLead','rpMJ','delay']:['rpWaist','rpM2','rpLead','rpMJ','delay']):['m2','expand','seed','width','delay',...(p.rp?['rpLead','rpMJ']:[])])]
}
const unitName=b=>b.id.toUpperCase()
const blank='<div class="fuWarning">稀化未触发。请把稀化提前量设在 0 与 PP 至 MP 的间隔之间。</div>'
function comparison(p,r,id){
 const data=scanFocus(p,r,id)
 return '<div class="fuCompare"><div class="fuRow head"><span>中靶位置</span><span>半径 / µm</span><span>入瞳引起 ΔX / Y (µm)</span><span>落点 X / Y (µm)</span><span>截获率</span><span>CE</span><span>IF / W</span></div>'+
 data.map((a,i)=>'<button class="fuRow" data-jumpz="'+a.n+'" aria-pressed="'+(Math.abs(r[id+'S']-a.s)<1e-7)+'">'+
 '<span>'+['腰前 −zᵣ','束腰 0','腰后 +zᵣ'][i]+'</span><span>'+n(a.w,1)+'</span><span>'+xy(a.hx,a.hy)+'</span><span>'+xy(a.dx,a.dy)+'</span><span>'+pct(a.frac)+'</span><span>'+pct(a.ce)+'</span><span>'+n(a.ifW)+'</span></button>').join('')+'</div>'
}
function chart(p,r,id,data=series(p,r,id)){
 const max=Math.max(...data.map(b=>b.ifW)),z=r[id+'S']/r[id+'ZR']
 const x=v=>15+(v+2)*145
 const line=(fn,col)=>'<polyline points="'+data.map(a=>x(a.n)+','+(80-72*fn(a)).toFixed(2)).join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2" vector-effect="non-scaling-stroke"/>'
 return '<div class="fuChart"><svg viewBox="0 0 610 104" role="img" aria-label="改变束腰位置时，束宽和 IF 的独立归一化曲线" preserveAspectRatio="none">'+
 [8,44,80].map(y=>'<path d="M15 '+y+'h580" stroke="#d2dfeb"/>').join('')+
 [-2,-1,0,1,2].map(k=>'<text x="'+x(k)+'" y="99" font-size="13" fill="#456183" text-anchor="middle">'+(k>0?'+':'')+k+(k?'zᵣ':'')+'</text>').join('')+
 line(a=>a.w/a.w0/Math.sqrt(5),'#cf611d')+line(a=>max?a.ifW/max:0,'#1962b5')+
 (Math.abs(z)<=2?'<path d="M'+x(z)+' 3 v78" stroke="#34485f" stroke-dasharray="4 3"/>':'')+'</svg>'+
 '<div><div class="fuScale"><b>靶面半径</b>　'+n(r[id+'Spot'],1)+' µm</div><div class="fuScale"><b>IF 功率</b>　'+n(r.ifW)+' W</div><small>各自按扫描最大值归一<br>固定其余参数 · 81 个采样点</small></div></div>'
}
export function focusPanel(p,r,id,i){
 if(i===1)return chain(p,r,id==='pp'?1:id==='rp'?2.5:3)
 if(id==='rp'&&!r.rpValid)return blank
 return i===2?chart(p,r,id):comparison(p,r,id)
}
const field=(a,b)=>'<div><span>'+a+'</span><b>'+b+'</b></div>'
export function focusReport(p,r,id,i){
 const b=describe(p,r,id),name=unitName(b)
 const nav='<div class="tabrow">'+['光学参数','腰前后对照','轴向扫描','论文与专利'].map((v,j)=>'<button data-freport="'+j+'" class="'+(i===j?'active':'')+'">'+v+'</button>').join('')+'</div>'
 if(i===3)return nav+
 '<h3>为什么光斑会反向移动</h3><p>以传播方向为 +Z，s = Z靶 − Z腰。主光线平行入射，在等效末级透镜上平移 h，经透镜和 f + s 的自由传播，附加位移 ΔX = h − (f + s) h/f = −sh/f。以 f = 500 mm、h = +1 mm 为例，s 从 −1 mm 改为 +1 mm，附加位移从 +2 µm 变为 −2 µm。整束平移则在两侧同向。束宽由 zᵣ = πw₀²/(M²λ) 决定，单独改变曲率符号不会自动引入功率差。见 S51–S56。</p>'+
 '<h3>锡滴偏心与倾角　·　Reijers 等，图 3a</h3><p>按 S6 式 (1)–(4) 独立重算。实验使用约 43 µm 锡滴、1064 nm、10 ns。取 R₀ = 21.5 µm，有效半径 29.5 µm，压力指数 0.6。表内是倾角绝对值，单位为度。两种光斑均按半高全宽直径标注。</p>'+
 '<table class="fuResearch"><thead><tr><th>偏心 / R₀</th><th>60 µm<br>读图</th><th>60 µm<br>积分</th><th>115 µm<br>读图</th><th>115 µm<br>积分</th></tr></thead><tbody>'+
 paperTilt().map(a=>'<tr>'+[a.d,a.narrow,a.angle60,a.broad,a.angle115].map((x,k)=>'<td>'+n(x,k?1:2)+'</td>').join('')+'</tr>').join('')+
 '</tbody></table><p>实验点为蓝色圆点和绿色菱形（115 µm 取高于 40 mJ 组）的近似读数。小光斑对偏心更敏感。偏心约 1.09 R₀ 时，60 µm 组重算低约 6°。主工作台采用独立的锡滴尺寸、有效半径和驱动能量，未用这三个点拟合 CE 或 IF。</p>'+
 '<h3>光路与脉冲依据</h3><p>同束双峰借鉴 S63 的先导峰与主峰，RP 是本工具的功能标记。S33 的 1 µm RP 属另一条技术路线。S62 区分光斑间距和触发时差。S54 区分焦前、焦上、焦后，S55 说明相对指向的测量，S33 给出三脉冲技术路径。下列摘要已内置，原文链接需联网。</p>'+[63,62,61,6,54,55,33,49,50,51,52,53,56,42].map(k=>{
  const [kind,title,url,desc]=sources[k-1]
  return '<h3>S'+k+'　'+kind+'</h3><a href="'+url+'" rel="noreferrer" target="_blank">'+title+' ↗</a><p>'+desc+'</p>'
 }).join('')
 if(!b.valid)return nav+blank
 const intro='<p class="guide">'+name+'　'+condition(b)+'　｜　靶面 s = '+sign(b.s,3)+' mm　｜　s / zᵣ = '+sign(b.n,3)+'　｜　'+(p.resolved?'分时':'快速')+'模型 · 未标定</p>'
 const scan='<div class="nsFooter"><button class="sub" id="saveFocus">导出 '+name+' 扫描 CSV</button></div>'
 if(i===1)return nav+intro+comparison(p,r,id)+'<p>点击一行可载入该位置。同束双峰模式下 RP 和 MP 共用束腰。X 顺落滴向下，Y 水平向右。截获率为冷靶几何投影内的光能占比，稀化云另行参与主光耦合。无光时仍可查看几何关系。</p><p>在两侧一个瑞利长度处，靶面半径均为 √2 w₀，峰值能量密度各为腰处的一半。对称的靶面在镜像偏心下可能产生相同的 IF。若要看到差异，可给束腰增加小幅横移，再比较两侧。</p>'+scan
 if(i===2)return nav+intro+'<div id="scanExplore"></div><p>拖动曲线或滑杆，查看 81 个采样点的重算结果。横轴为 s / zᵣ，步长 0.05。两条曲线分别按各自最大值归一，虚线标记范围内的当前工况，实线标记预览位置。</p>'+scan
 const values=[
  ['波长 / M²',b.lambda+' µm / '+n(b.m2)],['等效焦距',cal['ffa.focal']+' mm'],
  ['束腰半径 w₀',n(b.w0,3)+' µm'],['瑞利长度 zᵣ',n(b.zr,4)+' mm'],
  ['靶心 Z',n(b.zT*1000-70,2)+' µm'],['束腰 Z',n(b.zF*1000-70,2)+' µm'],
  ['靶面半径 w',n(b.w,2)+' µm'],['靶面 FWHM 直径',n(b.w*Math.sqrt(2*Math.log(2)))+' µm'],
  ['波前曲率半径',b.invR?sign(1/b.invR,3)+' mm':'∞ · 平面'],['远场半发散角',n(b.w0/b.zr,2)+' mrad'],
  ['入瞳偏移 X / Y',xy(p[opticalId(p,id)+'HX'],p[opticalId(p,id)+'HY'])+' mm'],['光轴斜率 X / Y',xy(b.slopeX,b.slopeY)+' mrad'],
  ['入瞳引起 ΔX / Y',xy(b.hx,b.hy)+' µm'],['相对靶心 X / Y',xy(b.dx,b.dy)+' µm'],
  ['轴上峰值能量密度',n(b.peak)+' J/cm²'],['靶心能量密度',n(b.center)+' J/cm²'],
  ['脉冲时刻（相对 PP）',n(b.time,3)+' µs'],['光轴相交',!b.energy?'无光':r[id+'Inside']?'命中':'偏出'],
  ['几何截获',pct(b.frac)],['截获能量',n(b.frac*b.energy,3)+' mJ'],
  ['靶片倾角',n(r.tiltDeg)+'°'],['MP 面内偏心',r.flat?n(r.mpDistance)+' µm':'—'],
  ['推靶 X / Y',xy(r.pushX,r.pushY)+' µm'],['轴向推进 Z',n(r.advance)+' µm'],
  ['稀化云质量占比',pct(r.cloudMass)],['主光 X / Y',xy(r.mpDx,r.mpDy)+' µm'],
  ['主光有效耦合',pct(r.coupling)],['IF 功率',n(r.ifW)+' W']]
 return nav+intro+'<div class="nsTable"><div class="nsRows">'+values.map(x=>field(...x)).join('')+'</div></div>'+
 '<h3>Z 从 PF 指向 IF，预光时的滴心在 Z = −70 µm</h3><p>s = Z靶 − Z腰。负值对应腰前会聚，正值对应腰后发散。滑杆移动束腰，靶面位置按该束光到达时刻重算。zᵣ = πw₀²/(M²λ)，w = w₀ √[1+(s/zᵣ)²]，R = s + zᵣ²/s。半径采用高斯 1/e²，实束按等效 M² 近似。</p>'+
 '<h3>两种横向移动</h3><p>束腰横移会让两侧光轴同向平移。MP 指令通过等效焦距换算，每 1 µrad 对应 0.5 µm。入瞳平移 h 保持入射束平行，在薄透镜后产生斜率 −h/f。靶面附加位移为 −s h/f，经过束腰时变号。入瞳数值以理想平移后的光轴为基准，不含截光和像差。</p>'+
 '<p>束宽和落点取过靶心、垂直于标称光轴的截面。倾斜靶面另求交点，忽略薄靶范围内光斑随深度的变化。总览压缩轴向，省略受靶遮挡和等离子体折射，靶后虚线为自由传播参考。靶面正视中，空心点标记零入瞳平移时的轴心，实心点标记当前光轴。PP、RP 用 1.064 µm 示例，MP 用 10.6 µm。PP、RP 独立束腰和光路系数未实测。</p>'
}

// Bind to the same 81 model evaluations that make the plot. Inspecting a
// sample is local to the dialog. Only data-jumpz commits a new focus.
export function bindScan(host,p,r,id,canApply){
 const data=series(p,r,id)
 host.innerHTML=chart(p,r,id,data)+
  '<div class="scanScrub"><button id="scanPrev" aria-label="上一个扫描点">−</button>'+
  '<input type="range" aria-label="扫描点，单位瑞利长度" min="0" max="80" step="1">'+
  '<button id="scanNext" aria-label="下一个扫描点">+</button><b id="scanStep"></b></div>'+
  '<div class="scanRead">'+['预览位置 s / mm','半径 / µm','落点 X / Y / µm','几何截获','带内 CE','IF / W'].map(t=>'<div>'+t+'<b></b></div>').join('')+'</div>'+
  '<div class="scanAction"><span></span><button class="sub" data-jumpz="">应用此位置</button></div>'
 const svg=host.querySelector('svg'),rail=host.querySelector('input'),vals=host.querySelectorAll('.scanRead b')
 const back=host.querySelector('#scanPrev'),next=host.querySelector('#scanNext')
 const accept=host.querySelector('[data-jumpz]'),msg=host.querySelector('.scanAction span')
 svg.insertAdjacentHTML('beforeend','<g id="scanPointer"><path d="M0 3v78" stroke="#075fb8" stroke-width="1.25"/><circle r="3.8" fill="#cf611d" stroke="white"/><circle r="3.8" fill="#1962b5" stroke="white"/></g>')
 const marker=svg.querySelector('#scanPointer')
 host.querySelector('.fuScale').insertAdjacentHTML('beforebegin','<strong>当前工况</strong>')
 host.querySelector('.scanRead').setAttribute('aria-label','扫描预览值')
 function select(index){
  const j=Math.min(80,Math.max(0,index)),row=data[j]
  const label=sign(row.n,2)+' zᵣ'
  rail.value=j;rail.setAttribute('aria-valuetext',label)
  host.querySelector('#scanStep').textContent=label
  marker.setAttribute('transform','translate('+(15+j*7.25)+' 0)')
  svg.querySelectorAll('polyline').forEach((line,k)=>marker.children[k+1].setAttribute('cy',line.points[j].y))
  const readings=[sign(row.s,4),n(row.w),xy(row.dx,row.dy),pct(row.frac),pct(row.ce),n(row.ifW)]
  vals.forEach((el,k)=>el.textContent=readings[k])
  back.disabled=j===0;next.disabled=j===80
  accept.dataset.jumpz=row.n
  accept.disabled=!canApply(row.s)
  msg.textContent=accept.disabled?'超出束腰调节范围，仅供查看':'相对当前工况　Δ IF '+sign(row.ifW-r.ifW)+' W　·　预览期间保持主界面参数不变'
 }
 const scrub=e=>{
  const b=svg.getBoundingClientRect()
  select(Math.round(((e.clientX-b.left)*610/b.width-15)/7.25))
 }
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);scrub(e)}
 svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))scrub(e)}
 rail.oninput=()=>select(+rail.value)
 back.onclick=()=>select(+rail.value-1)
 next.onclick=()=>select(+rail.value+1)
 select(Math.round(r[id+'S']/r[id+'ZR']*20)+40)
}
