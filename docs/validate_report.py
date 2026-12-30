"""Run from project root after node qa/validation.mjs. Uses locally rendered data only."""
import os, json,csv,subprocess,html
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('docs/validation')
s=json.loads((root/'summary.json').read_text())
src=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{sources}from'./src/sources.mjs';console.log(JSON.stringify(sources))"]))
doc="""<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><title>从 382 W 到 206 W · EUV Lab 全链路物理校验</title>
<style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:10.5pt/1.69 "Noto Sans CJK SC",sans-serif;color:#192d43;background:#e6edf3}section{background:white;margin:auto;height:297mm;width:210mm;padding:14mm 16mm;position:relative;break-after:page}section:last-child{break-after:auto}
header,footer{display:flex;align-items:center;justify-content:space-between;font-size:9pt;color:#586c80;border-top:1px solid #cfdae5;padding-top:3mm}header b{font:bold 10pt Arial;letter-spacing:1.1pt;color:#10569e}footer{position:absolute;bottom:10mm;left:16mm;right:16mm}
h1{font-size:22pt;line-height:1.32;margin:8mm 0 3mm;letter-spacing:-.2pt}h2{font-size:13pt;margin:5.2mm 0 1.2mm}p{margin:1.6mm 0 3.5mm}small,.sub,figcaption{display:block;font-size:9.2pt;color:#4e6278;margin:1.5mm 0 3.5mm}a,b{color:#085da7}a{text-decoration:none}aside{border-left:3px solid #1467ae;background:#f0f6fc;margin:4mm 0;padding:3.4mm 4mm}table{width:100%;font-size:9.65pt;border-collapse:collapse;margin:3mm 0;font-variant-numeric:tabular-nums}th,td{padding:1.9mm 2mm;text-align:right;vertical-align:top;border-bottom:1px solid #dde5ed}th{background:#eff4f8;color:#415871;font-weight:500}td:first-child,th:first-child{text-align:left}td:last-child{color:#154c7f}.words td,.words th{text-align:left}.words td:first-child{white-space:nowrap}.stats{display:flex;gap:6mm;margin:6mm 0}.stats div{flex:1;border-left:2px solid #c6dbee;padding-left:3mm;font-size:9pt;color:#53677f}.stats b{display:block;font:bold 18pt/1.45 Arial;color:#123a61}.two{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.two h2{margin-top:0}.eq{padding:2.4mm 3mm;background:#f1f5fa;font-size:10pt;color:#164979}svg{display:block;width:100%;margin:2mm 0 0}.ref{margin-bottom:2.2mm;font-size:9pt;line-height:1.5}code{font-size:9pt} @media print{body{background:white}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>"""
pages=[]
def page(title,sub,c):pages.append((title,sub,c))
def ref(k,txt=None):
 r=src[k-1]
 return f'<a href="{html.escape(r[2])}">{html.escape(txt or ("S"+str(k)))} ↗</a>'
def table(head,rows,style=''):
 return f'<table class="{style}"><tr>'+''.join('<th>'+str(t)+'</th>' for t in head)+'</tr>'+''.join('<tr>'+''.join('<td>'+str(t)+'</td>' for t in row)+'</tr>' for row in rows)+'</table>'
def stats(*items):return '<div class="stats">'+''.join(f'<div>{k}<b>{v}</b></div>' for k,v in items)+'</div>'
def draw(points,xt,yt,width=660,height=210,xlabel='',ylabel=''):
 def x(v):return 48+(width-72)*v/xt[-1]
 def y(v):return height-36-(height-64)*v/yt[-1]
 result=f'<svg viewBox="0 0 {width} {height}" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Noto Sans CJK SC" font-size="12" fill="#39516b">'
 for v in yt:result+=f'<path d="M48 {y(v)} H{width-24}" stroke="#d8e2ec"/><text x="40" text-anchor="end" y="{y(v)+4}">{v}</text>'
 for v in xt:result+=f'<text x="{x(v)}" text-anchor="middle" y="{height-18}">{v}</text>'
 result+=f'<text x="4" y="15">{ylabel}</text><text x="{width-24}" text-anchor="end" y="{height-2}">{xlabel}</text>'
 for j,(pairs,name,col,mode) in enumerate(points):
  tx=width-24-(len(points)-j)*112
  result+=f'<circle cx="{tx}" cy="11" r="4" fill="{col}"/><text x="{tx+10}" y="15">{name}</text>'
  if mode=='line':result+='<polyline fill="none" stroke="'+col+'" stroke-width="2.3" points="'+' '.join(f'{x(a)},{y(b)}' for a,b in pairs)+'"/>'
  else:result+=''.join(f'<circle cx="{x(a)}" cy="{y(b)}" r="4" fill="{col}" stroke="white"/>' for a,b in pairs)
 return result+'</svg>'
c=s['change']
old,new=c['before'],c['after']
rows=[(lab,fmt.format(old[k]*m),fmt.format(new[k]*m)) for lab,k,m,fmt in [('靶径 / µm','diameter',1,'{:.2f}'),('主体质量占比','sheet',100,'{:.1f}%'),('主体等效厚度 / nm','h',1000,'{:.1f}'),('几何截获 H','overlap',100,'{:.2f}%'),('带内 CE · 2π','ce',100,'{:.3f}%'),('源端带内功率 / W','plasma',1,'{:.2f}'),('IF 光阑透过率','through',100,'{:.2f}%'),('源端至 IF 总传递率','transfer',100,'{:.2f}%'),('IF 带内功率 / W','ifW',1,'{:.2f}'),('亮区剂量 / (mJ/cm²)','dose',1,'{:.2f}')]]
page('从 382 W 到 206 W，发生了什么？','0.33 NA 锡滴 LPP　/　两个版本的默认工况　/　13.5 nm，2% 全带宽',f"""
{stats(('2.0 · 线性展开','382.17 W'),('3.0 / 3.1 · 毛细模型','206.27 W'),('模型给出的降幅','46.03%'))}
<aside><b>判定</b>　在现有方程下，这个差额可以复现。实验支持锡靶随时间减速，尚无证据把 46% 解释为实际机台的降幅。两版的绝对功率都未经过同工况机台数据校准。</aside>
{table(['基准量','2.0','3.0 / 3.1'],rows)}
<h2>用两步分离功率差额</h2>
<p>两版到靶主光均为 30.527 kW，名义脉宽、时序、气路和洁净镜相同。固定旧版源端至 IF 传递率，只换入新版源功率，IF 从 382.17 降到 202.42 W，减少 179.75 W。源像缩小，IF 光阑透过率上升，补回 3.85 W，净减 175.90 W。分项取决于替换顺序，净差额固定。</p>
<p>两种靶厚都高于模型的 140 nm 阈值，厚度因子均取 1。主要变化来自把几何截获比例直接乘入 CE。两版初始锡膜厚度均为零，差额与污染累积无关。</p>
<small>核算方式　独立解析积分复算两个归档工况，IF 与历史输出的差异均小于 0.0001 W。该精度只代表数值复算的一致性。详见第 7 页的文件和来源索引。</small>""")
page('主光功率和靶面光斑','按参考面核算平均功率、单发能量与峰值强度。功放由外部供能。',f"""
{table(['参考面','基准读数','判定'],[
('主种子 → 预放大','4 W → 100 W','80 µJ × 50 kHz，再乘 25。'),
('四级放大出口','34.69 kW','0.694 J/发。与 TRUMPF 公开 40 kW 量级相符。'),
('主光到靶','30.53 kW','传输约 88%，0.611 J/发。透过率为假设。'),
('预光到靶','2.00 mJ/发','共享增益和软饱和关系为示例，缺少同机测量。'),
('锡滴来流','25 µm，70 m/s','50 kHz 对应 1.40 mm 滴距，与 ASML 披露一致。'),
('主光焦斑','94.47 µm','1/e² 半径。强度半高全宽直径为 111.24 µm。')],'words')}
<small>依据　{ref(1,'ASML 光源原理')}　{ref(2,'TRUMPF 驱动激光')}　{ref(31,'Fomenkov 等，表 1')}。表 1 典型滴径 20–30 µm、频率 40–100 kHz、速度 60–120 m/s。未查到可联合复原本例全部输入的机台数据。</small>
<h2>光斑大小决定几何截获对靶径的敏感性</h2>
<div class="eq">w₀ = M² λ f / (π W)　　 H = 1 − exp[−D靶² / (2 w₀²)]</div>
<p>用 λ = 10.6 µm、M² = 1.4、焦距 500 mm、入瞳半径 25 mm，可复算腰斑。圆盘居中且束形为高斯时，靶径接近强度半高全宽就只截获约一半能量。新版靶径为 111.01 µm，计算 H = 49.86%，几何截获 304.41 mJ。旧版为 94.13%。偏心或倾斜时工作台对投影域积分。</p>
<h2>同为 CO₂ 激光，强度定义仍需统一</h2>
<p>假定 15 ns 时间高斯脉冲，模型给出峰值 38.24 MW，束心峰值 2.73 × 10¹¹ W/cm²。{ref(27,'González 等')} 采用半径 175 µm 平顶光束，在 400 mJ 下以 31 ns 为等效时间定义平均强度 1.34 × 10¹⁰ W/cm²。两者的空间、时间定义不同，不能直接相除作为偏差倍数。</p>
<aside>本例强度恰好接近人为设定的响应峰 2.7 × 10¹¹ W/cm²，强度因子约 0.99996。这种接近不能独立验证响应峰。需要同参考面的时域波形、焦斑能量分布和到靶能量。</aside>""")
obs=list(csv.DictReader((root/'liu-residuals.csv').open()))
samples=[r for r in obs if r['D0_um']=='27' and r['Epp_mJ']=='10']
chart=draw([([(float(r['t_us']),float(r[k])) for r in samples],lab,col,style) for k,lab,col,style in [('linearRadius_um','旧线性公式','#ba661f','line'),('capillaryRadius_um','毛细模型','#086abe','line'),('observedRadius_um','实验读图','#192d43','dot')]],[0,.5,1,1.5,2,2.5,3],[0,50,100,150,200,250],height=208,xlabel='时间 / µs',ylabel='液环半径 / µm')
def tab(label,k):
 a=s[k]
 return [label,a['n'],f"{a['linear']['mape']*100:.1f}%",f"{a['capillary']['mape']*100:.1f}%",f"{a['capillary']['mae']:.2f} µm"]
page('锡靶半径能否复现实验趋势？','Liu 等，Physical Review Fluids 7, 083601 (2022)　/　图 4a 与表 I',f"""
{chart}
<small>图 1　27 µm 液滴、10 mJ、1064 nm、10 ns。初始展开速度 77.8 m/s 取自论文表 I。点为图中近似读数，线连接相同时间的公式输出。只比较液环半径。</small>
{table(['纳入范围','点数','旧式 MAPE','新式 MAPE','新式 MAE'],[tab('全部 8 组','all'),tab('27 与 34 µm','subset'),tab('上行且 t ≥ 1.60 µs','late')])}
<p>用 27、34、39、43 µm 四种滴径，每种两档能量，按 0.5–3 µs 窗口读取 40 点。67 µm 已远离工作台范围且采样时间不同，未纳入。半径平均绝对百分误差按各点等权计算。全部样本新式平均有符号误差为 +4.59 µm，仍有高估。</p>
<div class="eq">R(t) = R₀ + v₀ t [1 − √3 t / (2 τ₈)]²　　 τ₈ = √(ρ R₀³ / σ)</div>
<p>{ref(24,'S24 式 9')} 原文的 Weber 数采用质心推进速度。本模型借用其时间函数，用初始展开速度 v₀ 作幅度，参考 {ref(26,'S26 图 4c')} 的形变标度。论文用早期点拟合 v₀，此处复用 v₀ 有数据重叠，因而另列较晚的子集。图示读数有取整和标记中心误差，未按实验误差条加权。</p>
<aside><b>支持程度</b>　给定实测初速度后，毛细减速明显优于持续线性展开。这个比较没有验证 2 mJ 预光一定产生 50 m/s 的初速。默认推进速度 35 m/s 换算为 S24 的 We ≈ 198，低于其报告的 2000–20000。S25 的形变 We 使用初始展开速度和滴径，默认约 810，两者不能混用。</aside>""")
import math
curve=draw([([(x,4.5*(1-math.exp(-x*x/(2*94.474**2)))) for x in range(0,421,5)],'模型 · 固定焦斑','#086abe','line'),([(x['diameter'],x['readCE_pct']) for x in s['shape']],'图 7 近似读数','#b75c23','dot')],[0,70,140,210,280,350,420],[0,1,2,3,4,5],height=190,xlabel='靶径 / µm',ylabel='带内 CE / %')
page('几何重叠不能单独决定 CE','CE 的分母取到靶主脉冲能量，分子取朝向集光镜半球的 13.5 nm 带内能量。',f"""
{curve}
<small>图 2　{ref(31,'ASML-Cymer，图 7')} 中 NXE:3100 独立光源的预光实验，选取 5 个易辨认的数据点。约 205 µm 处标记重叠，未取。原图的误差条为连续 1500 发的标准差，此图只示中心趋势。蓝线固定本例光斑、令厚度项为 1，未拟合实验。</small>
<p>靶径约 118 µm 和 256 µm 时，论文图上的 CE 约为 2.4% 和 2.6%，本例固定焦斑曲线给出 2.44% 和 4.39%。小靶附近部分数值接近，更大靶径出现偏离。两组光束与密度条件没有匹配，不能把这组差值当成误差校正系数。</p>
<h2>薄靶的质量效应</h2>
{table(['厚度','S27 图 5 模拟 CE','相对 100 nm','模型厚度项相对值'],[[str(j['nm'])+' nm','约 %.2f%%'%j['fig5CE_pct'],f"{j['relativePublished']:.0%}",f"{j['relativeProxy']:.0%}"] for j in s['thickness']])}
<p>{ref(27,'S27')} 采用均匀圆盘，半径 200 µm、密度 6.9 g/cm³、400 mJ 平顶束。薄靶供料不足会提前终止发光，但该算例的下降幅度远小于本例线性厚度项。文章还讨论了半径 200–300 µm、厚 20–50 nm 的薄片。默认半径 55.5 µm、平均厚度 364 nm 落在不同条件下。</p>
<p>{ref(31,'S31 图 13–14')} 区分盘靶与低密度云靶。图示盘靶 CE 约 2.5% 和 3.7%，云靶可达约 6%。{ref(38,'S38')} 的同步测量表明长延时下自吸收也会降低 CE。本模型没有求解稀化、吸收和再吸收。</p>
<aside><b>计算约束</b>　4.5% 来自其他实验的最高 CE 量级，本例借它作响应系数，缺少标定。若已知按入射能量定义的总 CE，直接用 P源 = P到靶 × CE，不能再乘 H 或厚度惩罚。</aside>""")
page('从等离子体到 IF 的功率预算','单位立体角发射均匀是本模型的假设。遮挡、角向发射与镜面反射率均可能改变结果。',f"""
{table(['参考面','该段保留率','带内功率','证据与限制'],[
('等离子体半球','—','684.90 W','CE = 2.244%，未标定'),
('接收立体角','66.85%','457.82 W','4.2 sr / 2π，有效角假设'),
('集光镜后','60.00%','274.69 W','假设的带内平均反射率'),
('缓冲气体后','88.69%','243.63 W','光学厚度 0.12'),
('光谱纯化后','85.00%','207.08 W','等效带内效率'),
('IF 孔径后','99.61%','206.27 W','中心对准，4 mm 孔径')],'words')}
{stats(('镜后 / 半球','40.11%'),('IF / 半球','30.12%'),('IF / 主光','0.676%'))}
<h2>公开量级对照</h2>
<p>{ref(31,'S31 图 16、§7')} 的示例镜面收集角为 5.5 sr。它描述几何覆盖，无法直接约束扣除遮挡后的有效角。公开文中还提到气体吸收预算上限通常为 20–30%，并未给出本例 11.31% 的实测依据。</p>
<p>{ref(36,'Gigaphoton Proto #2')} 披露同一 100 kHz 工况下，等离子体 200 W 对应洁净 IF 43 W，比值 21.5%。同文的 3.9% CE 来自另一组 20 kHz 实验。摘要未详列半球口径，21.5% 只能作历史参照。若只替换总传递率，当前 684.90 W 源端对应约 147.25 W。</p>
<p>{ref(31,'S31 第 175 页')} 以约 5% CE、超过 20 kW 激光得到约 200 W IF 说明功率需求。这一粗略算例隐含的总传递率约 20% 或更低，受激光参考面与控制余量影响。本例的 30.12% 偏乐观的可能性值得优先核查。</p>
<aside>污染演示需单独解读。50 kHz 连续 48 h 为 86.4 亿发，默认无清洗时模型损失 43.35%。{ref(37,'S37')} 的另一台约 125 W 光源披露低于 0.15%/十亿发的反射率退化。设备、治理方案与指标口径不同，不能把默认 45 ppm 当成真实到镜率。</aside>""")
page('对照机台功率与扫描输出','同为 0.33 NA，光源架构、频率、光学传输和控制余量仍可能不同。',f"""
{table(['披露对象','功率','原文口径'],[
(ref(31,'改装 NXE:3300B'),'210 W','图 8，剂量受控连续 1 小时。'),
(ref(34,'ASML 客户现场，2023'),'约 250 W','现场运行。同一摘要的 600 W 属研发。'),
(ref(33,'NXE:3800E，2024'),'500 W','第 6 页，较高滴频和新锡管理架构。'),
(ref(39,'ASML 论文，2026'),'600 / 1000 W','摘要分别报告当时产品与研发演示。'),
(ref(37,'Gigaphoton Pilot #1'),'117 / 111 W','脉冲串内与时间平均，95% 占空比。')],'words')}
<p>206 W 靠近早期的 210 W，数值接近不足以证明同一工况。{ref(33,'S33 第 31 页')} 与 {ref(39,'S39')} 指出后续技术路线还涉及 1 µm 预脉冲、稀化脉冲和约 10 µm 主脉冲，无法由双脉冲致密盘靶的参数缩放完整覆盖。</p>
<h2>反算与可辨识性</h2>
{table(['假设 IF 功率','固定传递率 30.12% 所需 CE','固定模型 CE 所需总传递率'],[[str(r['watts'])+' W',f"{r['requiredCE']:.2%}",f"{r['requiredTransfer']:.2%}"] for r in s['required']])}
<p>每列独立，主光到靶固定为 30.53 kW。功率仅约束 CE × 传递率。例如 500 W 对应的 73.00% 已超过当前几何接收比例，光靠改善后级透过无法达到。5.44% 也超过本模型人为设定的 4.5% 上限。不能用贴合某个 IF 读数同时验证 CE 和集光。</p>
<h2>晶圆侧只核对能量与单位</h2>
<p>206.27 W 在 50 kHz 下对应 4.125 mJ/发、1.40 × 10¹⁹ 光子/s。假设十次镜面反射、保护膜双程、亮区掩模及几何损失，IF 至晶圆亮区为 0.5565%，折合 1.148 W。按 26 mm × 300 mm/s 得 14.72 mJ/cm²。{ref(40,'3800E')} 的 30 mJ/cm² 是生产率测试条件。模型缺少照明瞳、掩模图形、曝光时序和平台开销，不能从这里推算吞吐量。</p>""")
page('如何复验与继续校准','EUV Lab 3.1　/　可回放数据与公开资料',f"""
<h2>最值得补测的三个量</h2>
<p>同一批次记录两路到靶能量、主光二维能量密度与同步侧视和正视阴影。独立测量带内 2π 能量或说明角度外推方法。最后同步测 IF 孔前、孔后与占空比，注明镜面状态、纯化元件和剂量余量。保留不同工况做独立验证。</p>
<h2>本项目的复算方法</h2>
<p>运行 <code>node qa/validation.mjs</code> 与 <code>npm test</code>。归档工况、40 个实验读数、逐点残差、功率表和扫描结果在 <code>docs/validation/</code>。版本对照按圆形高斯解析积分，不读取旧结果反填。网页“物理校验”可在不改变主工况的情况下进行试算。</p>
<p>仅改变模型初始展开速度，从 40 到 50 再到 60 m/s，IF 依次为 161.23、206.27、248.51 W。其余参数和推进速度固定。这个试算展示对输入的依赖，不能当作统计置信区间。</p>
<h2>主要证据　点击条目访问原文</h2>
"""+''.join(f'<p class="ref">{ref(i,"S"+str(i)+"　"+label)}　{detail}</p>' for i,label,detail in [
 (1,'ASML · Light & lasers','锡滴大小、速度、重复频率。'),(2,'TRUMPF · EUV Drive Laser','放大链与平均功率量级。'),
 (24,'Liu 等，Phys. Rev. Applied 13，024035 (2020)','式 9–10，半径与体积。'),
 (25,'Liu 等，Phys. Rev. Applied 20，014048 (2023)','34–67 µm，形变 We 约 1000–5500。默认 We 约 810，液环、液丝与碎滴比例处于外推区。'),
 (26,'Liu 等，Phys. Rev. Fluids 7，083601 (2022)','表 I、图 4，液环时序。'),
 (27,'González 等，Phys. Plasmas 31，050701 (2024)','图 3、5，模拟。'),
 (31,'Fomenkov 等，Adv. Opt. Techn. 6，173–186 (2017)','图 7、8、13–16。'),
 (33,'ASML Investor Day 2024 · EUV products and business opportunity','第 6、9、31 页。'),
 (36,'Mizoguchi 等，SPIE (2014)','Proto #2 同工况功率，摘要。'),
 (38,'Matsukuma 等，Appl. Phys. Lett. (2015)','吸收与 CE 同步测量，摘要。'),
 (39,'Wang 等，SPIE (2026)','区分产品功率与演示功率，摘要。')])+'''<small>详细 40 条资料及适用条件见 docs/SOURCES.md。实验图近似读数与辐射流体计算分别标示，未访问未公开的设备日志。</small>''')
for i,(title,sub,c) in enumerate(pages,1):
 doc+=f'<section><header><b>EUV LAB　 /　 PHYSICS VALIDATION</b><span>光源与扫描曝光　 ·　 3.1</span></header><main><h1>{title}</h1><p class="sub">{sub}</p>{c}</main><footer><span>公开资料复核　 /　 开环模型，未作机台标定</span><span>{i:02d}　/　{len(pages):02d}</span></footer></section>'
doc+='</body></html>'
Path('docs/Validation.html').write_text(doc)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
 p=b.new_page();p.set_content(doc);p.evaluate('document.fonts.ready')
 margins=p.evaluate("[...document.querySelectorAll('section')].map(e=>Math.floor(e.querySelector('footer').getBoundingClientRect().top-e.querySelector('main').getBoundingClientRect().bottom))")
 print(margins)
 p.pdf(path='docs/EUV-Validation.pdf',print_background=True,prefer_css_page_size=True)
 b.close()
 assert min(margins)>4
