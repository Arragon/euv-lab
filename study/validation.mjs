import {scan,scanCSV,comparisonCase} from '../src/spectroscopy.mjs'
import {reference,proxy} from '../src/model.mjs'
import {attribution,budget,sensitivity,shotAtSpeed,diameterPoints,massPoints,currentCSV} from '../src/validation.mjs'
import {sources} from '../src/sources.mjs'

const n=(x,d=2)=>x==null?'—':x>1e5||x>0&&x<.005?x.toExponential(2):x.toFixed(d)
const pct=x=>x==null?'—':n(x*100)+'%'
const cite=(i,title)=>'<a href="'+sources[i-1][2]+'" target="_blank" rel="noreferrer">'+title+' ↗</a>'
const table=(columns,rows)=>'<table><thead><tr>'+columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const stats=items=>'<div class="measures">'+items.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>'
function difference(){
 const c=attribution(),a=c.before,b=c.after
 return stats([['2.0 线性展开',n(a.ifW)+' W'],['源端变化','−'+n(-c.sourceChange)+' W'],['IF 孔径补回','+'+n(c.apertureChange)+' W'],['3.0 起 · 毛细模型',n(b.ifW)+' W']])+
 '<p class="guide">两个版本均取默认参数。到靶主光 30.53 kW，初始锡滴 25 µm，间隔 2 µs，镜面无锡膜。先替换源功率，再替换 IF 像宽，合计下降 '+pct(c.reduction)+'。这是模型修订造成的差额。</p>'+
 table(['两版基线','2.0','3.0 / 3.1'],[
 ['锡靶直径 / µm',n(a.diameter),n(b.diameter)],['主体质量占比',pct(a.sheet),pct(b.sheet)],['主体厚度 / nm',n(a.h*1000,1),n(b.h*1000,1)],['光靶几何重叠',pct(a.overlap),pct(b.overlap)],['带内 CE · 2π',pct(a.ce),pct(b.ce)],['源端带内功率 / W',n(a.plasma),n(b.plasma)],['IF 孔径透过率',pct(a.through),pct(b.through)],['源端至 IF 总传递率',pct(a.transfer),pct(b.transfer)],['IF 出口 / W',n(a.ifW),n(b.ifW)]])+
 '<h3>为什么功率几乎减半？</h3><p>模型把冷靶投影内的高斯光束能量占比直接乘入 CE。两版的厚度系数都为 1，几何重叠下降主导了结果。更小的等效源像使光阑截断减少，补回约 3.85 W。这组数值不能代表同一台机器的功率变化。</p>'+
 '<p class="foot">本页固定显示历史基线。调参后的结果见“当前预算”。</p>'
}
function experiment(speed){
 const h=shotAtSpeed(speed)
 return stats([['靶径',n(h.diameter,1)+' µm'],['平均厚度',n(h.h*1000,1)+' nm'],['几何重叠',pct(h.overlap)],['估算 IF',n(h.ifW)+' W']])
}
function tin(){
 return '<p class="guide">把论文实测的初始展开速度代入两个半径公式，可检验减速趋势。此方法无法验证工作台从预光能量推算的初速度。</p>'+
 '<h3>液环半径 · 平均绝对百分误差</h3>'+
 table(['实验图读数','线性展开','毛细模型'],[['4 种滴径 · 40 点','49.6%','5.0%'],['27、34 µm · 20 点','66.4%','5.5%'],['其中 1.60 µs 以后 · 12 点','93.0%','6.4%']])+
 '<p class="foot">'+cite(26,'S26 · Liu 等，图 4a 和表 I')+'。1064 nm、10 ns，0.60–2.58 µs。同组早期数据参与测定初速，非独立盲测。25 µm 默认滴径、50 m/s 展开速度和 2 mJ 预光没有对应实测组。</p>'+
 '<h3>隔离初速的不确定性</h3><label class="auditRange">初始展开速度<input type="range" min="30" max="150" step="1" value="50" id="auditSpeed"><output id="speedLabel">50 m/s</output></label>'+
 '<div id="speedAudit" aria-live="polite">'+experiment(50)+'</div>'+
 '<p>仅在这里替换基准展开速度，固定其他参数和 2 µs 间隔。靶径变大时几何截获增加，主体同时变薄。曲线拐点依赖假设的 140 nm 阈值，不能据此选取设备工况。</p>'+
 '<h3>两种 CE 关系的证据边界</h3><p>'+cite(31,'S31 · NXE:3100 独立光源，图 7')+' 给出靶径与 CE 的关系。下表保留默认焦斑与强度，令厚度系数为 1，只检查模型随靶径变化的趋势。实验光斑、预等离子体和靶密度未匹配，读图值为约数。</p>'+
 table(['靶径 / µm','图 7 的 CE','固定焦斑估算'],diameterPoints.map(([d,v])=>[d,n(v,1)+'%',pct(proxy.ceScale*reference.response*(-Math.expm1(-(d**2)/(2*reference.waist**2))))]))+
 '<p class="foot">'+cite(27,'S27 · CO₂ 辐射流体模拟，图 5')+' 的 400 mJ 平顶光照射半径 200 µm 锡片。厚度从 100 降至 33 nm，CE 仍有原值约 '+n(100*massPoints[2][1]/massPoints[0][1],0)+'%，本模型的线性厚度项只剩 33%。仅对照形状，不外推绝对值。</p>'
}
function total(p,r,ce,eta){
 const b=budget(p,r)
 const watts=r.drive*ce*eta
 return stats([['主光到靶',n(r.drive/1e3)+' kW'],['给定 CE 后的源端',n(r.drive*ce)+' W'],['条件 IF',n(watts)+' W'],['条件剂量',n(b.waferDoseFromIF(watts))+' mJ/cm²']])+
 (ce>r.intercept&&r.drive?'<p class="guide">给定 CE 高于当前模型的有效截获上限。条件值仅展示能量换算。</p>':'')
}
function current(p,r){
 const b=budget(p,r)
 return stats([['当前 IF',n(r.ifW)+' W'],['带内 CE · 2π',pct(r.ce)],['源端至 IF',r.plasma?pct(b.transfer):'—'],['主光至 IF',pct(b.laserIF)]])+
 '<p class="guide">当前到靶主光 '+n(r.drive/1000)+' kW。几何截获 '+pct(r.overlap)+'，'+(p.resolved?'分时估算吸收率 '+pct(r.absorbedFraction)+'。':'等离子体吸收率未知。')+'CE 为带内半球能量除以入射主光能量，暂用未标定的响应函数估算。</p>'+
 (p.rp?'<p>残片耦合 '+pct(r.coldCoupling)+'，稀化云耦合 '+pct(r.cloudCoupling)+'。合计 '+pct(r.coupling)+''+(p.resolved?'，经分时吸收、辐射、逸出及半球积分得到 CE。':'，再乘强度响应和 4.5% 系数得到 CE。')+'RP 属独立到靶输入，未计入 CE 分母。</p>':'')+
 table(['参考面','本段比例','输出 / W'],[
 ['主光传输',pct(r.transmission),n(r.drive)],['等离子体 · 2π',r.drive?pct(r.ce):'—',n(r.plasma)],['有效接收立体角',pct(b.geometry),n(r.incident)],['集光镜反射',pct(r.rcEffective),n(r.collect)],['气路和纯化',pct(b.gas*b.band),n(r.beforeIF)],['IF 光阑',r.beforeIF?pct(r.through):'—',n(r.ifW)],['晶圆亮区',pct(b.scanner),n(r.wafer)]])+
 '<h3>给定出口功率，分别倒算一个未知量</h3><p>左侧结果固定当前传递率，右侧固定当前 CE。两列是独立条件，不能同时反演两个未知量。无信号时不反推 CE。</p>'+
 table(['IF / W','所需 CE','所需传递率'],sensitivity(p,r).map(a=>[a.watts,pct(a.requiredCE),pct(a.requiredTransfer)]))+
 '<h3>独立功率预算</h3><p>沿用当前到靶主光与扫描参数。下方的总 CE 和总传递率取代当前光靶耦合、镜面、气路和孔径条件，独立试算不改变工作台。</p>'+
 '<label class="auditRange">总 CE<input type="range" id="testCE" min="0" max="10" value="5" step=".1"><output id="testCEval">5.0%</output></label>'+
 '<label class="auditRange">源端至 IF<input type="range" id="testEta" min="0" max="100" value="21.5" step=".1"><output id="testEtaval">21.5%</output></label>'+
 '<div id="testOutput" aria-live="polite">'+total(p,r,.05,.215)+'</div>'+
 '<p class="foot">初始的 5% 与 21.5% 取自不同公开示例，仅展示乘法关系。试算值独立于上表。导出保留实际工况和倒算结果。</p><button class="sub" id="exportAudit">导出当前预算 CSV</button>'
}
function machines(){
 return '<p class="guide">对照同一计量位置、时间窗口和机台代际。平均功率、脉冲串内功率、剂量受控功率和研发演示分别记录。</p>'+
 table(['披露','条件','功率'],[
 [cite(31,'ASML-Cymer 2017'),'改装 3300B · 剂量受控 1 h','210 W'],
 [cite(34,'ASML 2023'),'客户现场','约 250 W'],
 [cite(33,'ASML 2024'),'3800E · 产品光源','500 W'],
 [cite(39,'ASML 2026'),'论文所述产品 / 研发演示','600 / 1000 W']])+
 '<h3>集光镜反射率与源端到 IF 的传递率</h3><p>本模型的默认光路把 4.2 sr 视为有效接收角，按均匀半球折合 66.85%。再乘 60% 反射率、88.69% 气路透过、85% 纯化和 99.61% 光阑透过，合计约 30.12%。'+cite(31,'S31 图 16')+' 的 5.5 sr 为示例镜面的几何收集角，不能直接代入有效接收角。</p>'+
 '<p>'+cite(36,'S36 · Gigaphoton Proto #2')+' 披露同一 100 kHz 工况下的 200 W 等离子体功率与 43 W 洁净 IF，比例为 21.5%。摘要未充分定义角度口径，与当前模型只作量级对照。'+cite(37,'S37 · Pilot #1')+' 还给出串内 117 W、95% 占空比，对应平均约 111 W。</p>'+
 '<h3>机台差异</h3><p>'+cite(33,'S33 第 6、31 页')+' 把 3800E 的 500 W 与更高滴频和新锡管理架构联系起来，并展示带稀化脉冲的技术路线。工作台默认双脉冲，可在光锡交互加入 RP。稀化云使用质量守恒的高斯近似，未求解辐射流体、剂量控制或曝光占空比。'+cite(40,'3800E 产品规格')+' 所用的剂量是吞吐量测试条件。</p>'
}
function checkS42(){
 const data=scan(),a=data[0],b=data.at(-1)
 const rmse=Math.sqrt(data.reduce((s,v)=>s+(v.fit-v.T)**2,0)/data.length)
 return '<p class="guide">固定主光 '+n(a.energy,1)+' mJ，锡靶直径 '+n(a.diameter,1)+' µm。仅改变离焦量，复核 '+cite(42,'S42 工业光源实验')+' 的能量密度扫描。此表独立于右侧工况。</p>'+
 stats([['原文 IF / mJ','2.5–2.8'],['分时 IF / mJ',n(a.ifMJ)+'–'+n(b.ifMJ)],['温度拟合 RMSE',n(rmse)+' eV'],['频率','50 kHz']])+
 '<p>九点预测均偏低。文中只给出 IF 范围，没有各点绝对值。温度列取图 6 的有效温度与同组数据的幂律拟合，拟合误差不能验证瞬态温度或 IF。</p>'+
 '<div class="scanTable">'+table(['F / J·cm⁻²','图 6 / eV','拟合 / eV','CE / %','IF / mJ','工况'],data.map((v,j)=>[v.F,n(v.T),n(v.fit),n(v.ce),n(v.ifMJ),'<button class="link accent" data-scan="'+j+'">载入</button>']))+'</div>'+
 '<p>载入会替换工作台参数。实验采用约 500 mJ 主光、约 300 µm 的展开靶及固定时间波形。此处按 E/(πw²) 换算焦斑，预光和光路不同。140 nm 厚度响应、吸收、带内份额与收集角仍需独立测量。未使用 IF 区间回调系数。</p>'+
 '<button class="sub" id="saveScan">导出九点 CSV</button>'
}
export function auditPage(show,save,p,r,index=0,load){
 const titles=['功率差额','锡靶与 CE','当前预算','机台对照','光源实验']
 const nav=titles.map((title,i)=>'<button data-audit="'+i+'" aria-pressed="'+(i===index)+'" class="'+(i===index?'active':'')+'">'+title+'</button>').join('')
 show('物理校验','<div class="tabrow auditNav">'+nav+'</div><div class="auditBody">'+[difference,tin,current,machines,checkS42][index](p,r)+'</div>',true)
 const q=s=>document.getElementById(s)
 document.querySelectorAll('[data-audit]').forEach(el=>el.onclick=()=>auditPage(show,save,p,r,+el.dataset.audit,load))
 if(index===4){
   q('saveScan').onclick=()=>save(scanCSV(),'S42.csv','text/csv')
   document.querySelectorAll('[data-scan]').forEach((b,j)=>{b.disabled=!load;b.onclick=()=>load({...comparisonCase,z:scan()[j].z})})
 }
 if(index===1)q('auditSpeed').oninput=e=>{
  q('speedLabel').textContent=e.target.value+' m/s'
  q('speedAudit').innerHTML=experiment(+e.target.value)
 }
 if(index===2){
  q('testCE').oninput=q('testEta').oninput=()=>{
   const ce=+q('testCE').value,eta=+q('testEta').value
   q('testCEval').textContent=n(ce,1)+'%';q('testEtaval').textContent=n(eta,1)+'%'
   q('testOutput').innerHTML=total(p,r,ce/100,eta/100)
  }
  q('exportAudit').onclick=()=>save(currentCSV(p,r),'budget.csv','text/csv')
 }
}
