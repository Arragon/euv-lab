// Adjustable physical inputs of the local surrogate. No renderer dimensions,
// numerical quadrature or firmware commands are addressable through this map.
export const systems={laser:'激光源与放大',beam:'光束传输',tin:'腔内打靶',plasma:'等离子体',collector:'集光与 IF',scanner:'扫描曝光',sensor:'腔内量测',diagnostic:'诊断成像'}
export const staticFields=[]
function group(system,part,title,rows){
 for(const [key,label,unit,value,min,max,integer=false] of rows)
  staticFields.push({id:part+'.'+key,system,part,title,label,unit,value,min,max,integer,kind:'static'})
}
group('laser','amp','放大链',[
 ['ceiling','MP 提取能量上限','J',.85,.01,3],
 ['ppCeiling','PP 提取能量上限','mJ',6,2.5,40],
 ['preRef','预放标定增益','×',25,5,35],
 ['powerRef','功放标定增益','×',720,100,1000],
 ['ppSeedRef','PP 参考种子能量','µJ',2,.1,6],
 ['ppRef','PP 标定到靶能量','mJ',2,.05,10],
 ['efficiency','标定传输效率','',.88,.1,1]])
group('beam','ffa','末级聚焦',[
 ['focal','等效焦距','mm',500,100,2000],['radius','扩束前光束半径','mm',10,2,30],
 ['length','折镜至入瞳传播距离','m',10,.1,200],
 ...['pp','rp','mp'].flatMap((k,i)=>[[k+'Wave',k.toUpperCase()+' 波长','µm',[1.064,1.064,10.6][i],.2,15],
 [k+'Focus',k.toUpperCase()+' 标称束腰 Z（自 PP 起）','mm',[0,.0644,.07][i],-2,2]])])
group('tin','drop','锡滴发生器',[
 ['speed','下落速度','m/s',70,10,200],['height','固定模式初始高度','µm',140,-500,1000],
 ['density','液态锡密度','kg/m³',7000,4000,9000],['tension','表面张力','N/m',.54,.1,1.5]])
group('tin','impact','预脉冲 · 反冲与扩展',[
 ['exponent','冲量标度指数','',.6,.1,1.5],['waist','参考束腰','µm',80,25,180],
 ['energy','参考能量','mJ',2,.5,10],['diameter','参考滴径','µm',25,15,45],
 ['push','参考反冲速度','m/s',35,0,120],['expand','参考径向速度','m/s',50,0,150],
 ['fragment','破碎起始系数','',263,1,1000]])
group('tin','rp','稀化脉冲 · 解体',[
 ['fluence','耗尽比能','J/kg',8e7,1e5,1e10],['formation','成云时间','ns',45,1,800],['lateral','径向膨胀速度','m/s',185,0,1200],['axial','轴向膨胀速度','m/s',390,0,2400]])
group('plasma','ce','光靶耦合与快速 CE',[
 ['ceScale','快速模型 CE 系数','',.045,0,.3],['thicknessUM','耦合特征厚度','µm',.14,.001,5],
 ['intensity','最佳峰值强度','W/cm²',2.7e11,1e9,1e14],['logWidth','对数响应宽度','',1.2,.05,5],
 ['sigma','源像展宽 σ','µm',15,1,100]])
group('plasma','radiation','分时辐射模型',[
 ['tauLaser','吸收系数','',1,.01,10],['radShare','辐射份额','',.72,0,1],
 ['thinShare','光薄带内份额','',.18,0,1],['tempPeak','峰值温度','eV',36,1,120],
 ['tempWidth','温度宽度','eV',10,.5,60],['expansion','轴向膨胀系数','',.19,0,1],['lateral','横向膨胀系数','',.12,0,1],
 ['coreArea','核心截面系数','',2*Math.PI,.1,25],['tempScale','温度标度乘数','×',1,.1,5]])
group('plasma','thermal','电离与吸收标度',[
 ['width','参考脉宽','ns',15,1,80],['charge','参考平均电荷态','',12.5,1,50],
 ['temperature','电荷参考温度','eV',36,5,100],['floor','吸收温度下限','eV',5,1,30],
 ['excitation','激发饱和温度','eV',25,1,100],['depth','光学厚度参考长度','µm',100,1,500]])
group('plasma','plume','等离子体空间分布',[
 ['front','临界面位置系数','',.55,0,1.5],['mix','稀化层修正','',.22,0,1],
 ['compression','致密侧压缩系数','',1.15,0,5],['scale','压缩层相对厚度','',.12,.01,2],
 ['corona','冕区温度衰减','',.42,.01,3],['back','致密侧温度衰减','',2.1,.01,10],
 ['density','致密侧密度衰减','',3.8,.01,15],['frontAbs','迎光侧吸收标长比','',.14,.01,2],
 ['backAbs','背光侧吸收衰减','',8,.01,30]])
group('diagnostic','angular','角分布 · 虚拟采样环',[
 ['theta','采样环极角 θ','°',55,0,180],...['1','2','3'].map((n,i)=>['phi'+n,'方位角 φ'+n,'°',90+120*i,0,360])])
group('collector','collector','集光镜与沉积',[
 ['omega','接收立体角','sr',4.2,.01,2*Math.PI],['area','沉积面积','m²',.5,.01,10],
 ['density','固态锡密度','kg/m³',7310,4000,9000],['mobilize','溅射能量标度','J',.25,.001,10],
 ['absorption','锡膜吸收修正','×',1,.01,10]])
group('collector','intermediate','中间焦点',[
 ['magnification','源像放大率','×',12,.1,100],['sigma','附加展宽 σ','mm',.48,.01,4]])
group('scanner','scanner','照明与投影',[
 ['illum','照明镜面数','面',4,1,16,true],['projection','投影镜面数','面',6,1,16,true],
 ['efficiency','照明填充效率','',.5,0,1],['field','狭缝宽度','mm',26,1,60],
 ['k1','分辨率因子 k₁','',.32,.1,1],['fullNA','归一化孔径 NA','',.33,.33,.9]])
group('sensor','scam','SCAM · 成像',[
 ['gate','曝光门宽','ns',6,.1,50],['wave','探测光波长','µm',.56,.2,2],
 ['acceptance','接收半角','rad',.0015,.00001,.1],['blur','物方点扩散 σ','µm',1.5,.2,10],
 ['span','固定视宽（0 自动）','µm',0,0,3000]])
group('sensor','pcam','PCAM · 成像',[['span','物方视宽','µm',600,100,3000],['blur','物方点扩散 σ','µm',4,.2,12]])
export const layouts={schupp:'S46',cymer:'S57',asml:'S60'}
export const portSpecs=[
 ['schupp','SCAM','S1',90,180],['schupp','SCAM','S2',150,0],
 ['cymer','PCAM','P1',135,0],['cymer','PCAM','P2',135,180],
 ...[[30,0],[42,109],[64,224],[115,315]].map(([t,p],i)=>['schupp','EPD','E'+(i+1),t,p]),
 ...[0,90,180,270].map((p,i)=>['cymer','EPD','E'+(i+1),80,p]),
 ...[285,225,165,105,45,345].map((p,i)=>['asml','EPD','E'+(i+1),90,p])]
for(const [layout,kind,id,theta,phi] of portSpecs){
 const epd=kind==='EPD',part=layout+'.'+id
 group('sensor',part,kind+' · '+id+(epd?' / '+layouts[layout]:''),[
  ['distance','PF 至入瞳距离','mm',400,200,900],['theta','极角 θ','°',theta,0,180],
  ['phi','方位角 φ','°',(phi+90)%360,0,360],['roll','滚转角','°',0,-180,180],
  ['offsetU','视场偏移 u','µm',0,-500,500],['offsetV','视场偏移 v','µm',0,-500,500],
  ...epd?[['diameter','入瞳直径','mm',4,.5,12],['field','视场直径','µm',360,60,900]]:[]])
}
group('diagnostic','camera','诊断视场',[
 ['laser','FFA 焦斑','µm',720,20,4000],['shadow','锡靶阴影','µm',480,20,4000],
 ['source','等离子体源像','µm',720,20,4000],['focus','IF 近场','mm',8,.5,50]])
export const gateRefs=['','pp','rp','mp','peak','euv']
for(const [k,title] of [['S','SCAM'],['P','PCAM'],['E','EPD']]){
 group('sensor','gate.'+k,title+' · 采样时刻',[
  ['ref','参考事件','',0,0,5,true],['offset','相对偏移','ns',0,-1e6,1e6]])
 staticFields.at(-2).choices=['跟随游标','PP','RP','MP','主峰','EUV 峰']
}
export const factory=Object.freeze(Object.fromEntries(staticFields.map(f=>[f.id,f.value])))
export const cal={...factory}
export let calibrationRevision=0
const hooks=[]
export function bindCalibration(fn){hooks.push(fn);fn(cal)}
export function installCalibration(values){
 if(!Object.keys(factory).some(id=>values[id]!==cal[id]))return false
 for(const id of Object.keys(factory))cal[id]=values[id]??factory[id]
 calibrationRevision++
 for(const fn of hooks)fn(cal)
 return true
}
