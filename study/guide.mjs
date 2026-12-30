import {cal} from '../src/calibration.mjs'
import {initialHeight,effectiveRP} from '../src/controls.mjs'
import {peakPoint} from './emission.mjs'
import {phaseTime,cloudAt} from '../src/pulses.mjs'
import {morphology} from '../src/evolution.mjs'
// Labels belong to 3D points, not pixels. Leaders are projected on every camera move.
const n=(x,d=1)=>x.toFixed(d)
export const names=['全系统','激光架构','光束传输','腔体内部','光锡交互','集光污染']
export const pages=[-1,7,8,9,10,11]
export const steps=['锡滴入射','预脉冲','靶片展开','主脉冲','带内辐射']
export function nodes(view,p,r,phase){
 const item=(name,point,value,key,info,ids)=>({name,point,value,key,info,ids})
 const w=v=>n(v/1000,2)+' kW'
 if(view===7)return [
   item('双种子源',[-6.48,.43,0],n(p.ppSeed,2)+' / '+n(p.seed,0)+' µJ','ppSeed','预光与主光分别设定种子能量，两路脉冲在不同时间经过共用放大链。',[2,13]),
   item('预放大器',[-2.53,.46,0],n(r.preW)+' W','pre','预放大后的主光平均功率等于种子单发能量乘预增益和重复频率。',[2,14]),
   item('功放 2',[1,.56,0],w(r.pa2),'g2','先查看上一级功率，再调本级增益。四个修正量同时作用于预光与主光。',[2,13]),
   item('功放 4',[5.23,.68,0],w(r.ampW),'g4','末级输出包含整链软饱和。小信号增益翻倍时，输出通常达不到原来的两倍。',[2]),
   item('整形与隔离',[-3.66,0,.3],n(p.width)+' ns','width','电光调制控制主光时宽，保护单元抑制回光。固定单发能量时，压缩脉宽提高峰值强度。',[14,15]),
   item('功放 1',[-1.12,0,.66],n(r.pa1,0)+' W','g1','射频激励提供增益。剖面显示电极与放电体积。各级增益分配是示例。',[2]),
   item('功放 3',[3.12,0,.8],w(r.pa3),'g3','前三级按小信号增益传播。调整第三级不会回写第一、二级功率。',[2]),
   item('在线取样',[6.73,0,-.65],n(r.ampJ*1000)+' mJ','gain','此处读取放大链出口的主光单发能量，尚未扣除光束传输损耗。',[2])]
 if(view===8)return [
   item('折转镜组',[-6.45,1.42,.7],n(r.axis)+' µrad','tip','反射光偏角是镜面转角的两倍。扩束后角偏差缩小，两束光在靶面共同偏移 '+n(r.walk)+' µm。',[2,16]),
   item('反射扩束',[-2.1,.11,-.88],n(r.beamRadius)+' mm','expand','发散镜和准直镜扩大光束。标注为末级入射半径。增大倍率会缩小标称束腰并缩短瑞利长度。',[16]),
   item('预光直通',[1.22,.1,-.88],n(r.ppMJ,2)+' mJ','ppSeed','两片分色元件间，预光走直通支路。此处显示计入共路损耗后的到靶能量。',[2,17]),
   item('最终聚焦',[4.4,.34,-.88],n(r.waist)+' µm','z','标注为靶面主光半径。靶心相对束腰 s = '+n(r.mpS,3)+' mm，含锡靶轴向推进。',[4,16]),
   item('净孔',[-4.04,0,.72],n(r.pupil*100,2)+' %','aperture','折转角引起孔前走移 '+n(r.pupilX,2)+' mm。高斯截光只计功率，未重算衍射。',[16]),
   item('主光整形',[0,0,.99],n(p.m2,2)+' M²','m2','主光走反射支路。用 M² 表示合成光束质量，未计算变形镜面形或闭环校正。',[17]),
   item('主光转向',[2.52,0,.99],n(p.x)+' µrad','x','此处只调主光。水平焦斑位置等于共路位移加主光偏角乘焦距。',[17]),
   item('双焦斑',[7,0,-.88],n(r.delta)+' µm','ppX','预光瞄准先到达的锡滴，主光瞄准延时后的靶片。标注为主光与靶心的距离。',[1,6])]
 if(view===9)return [
   item('椭球集光镜',[-.55,.85,1.27],n(r.collect)+' W','rc','驱动光穿过中心孔，带内光由第一焦点发出，经反射会聚到 IF。标注为集光镜后功率。',[4]),
   item('锡滴发生器',[.64,2.42,0],n(r.pitch/1000,2)+' mm','tin','按 '+cal['drop.speed']+' m/s 下落，滴距等于速度除以触发频率。平移误差与预光跟踪误差可分别设置。',[1,18]),
   item('检测光幕',[.64,1.1,1.05],n(p.trigger,0)+' ns','trigger','光幕提供到达时间参考。正值表示各束光一起晚到，锡滴在预光到达前额外下落 '+n(cal['drop.speed']/1000*p.trigger)+' µm。',[18]),
   item('氢气入口',[-.72,-.32,.19],n(Math.exp(-p.gas)*100,2)+' %','gas','环形供气与抽气口示意缓冲气路。这里只算带内透过，不从光学厚度推算离子能量或镜面寿命。',[20,22]),
   item('锡滴捕集器',[.64,-1.49,.1],'回收余滴','err','未命中的锡滴沿来流方向进入捕集器，斜置挡片用于抑制回溅。未计算碎屑轨迹或回收率。',[19]),
   item('等离子体',[.64,0,0],n(r.plasma)+' W','delay','预光展开锡滴，主光驱动等离子体。标注为 13.5 nm、2% 带宽、集光侧半球的估计功率。',[5,6,21])]
 if(view===11)return [
   item('沉积速率',[-.56,.67,1.12],n(r.deposition,3)+' nm/h','capture','从滴流和分散锡量估算沉积。到镜比例是外部输入，不代表厂家实测。',[25,28]),
   item('等效清洗',[-.56,.67,-1.12],n(p.clean,3)+' nm/h','clean','各区独立扣除去锡量，膜厚最低为零。清洗和气体光程可独立改变。',[28,29]),
   item('平均锡膜',[-.56,-.67,1.12],n(r.filmNm,2)+' nm','film','当前分区膜厚 '+n(r.minNm,2)+' – '+n(r.maxNm,2)+' nm。改变方位不均匀度可比较同等沉积量的不同分布。',[28,32]),
   item('有效反射率',[-.56,-.67,-1.12],n(r.rcEffective*100,2)+'%','rc','按纯锡 13.5 nm 双程吸收估算。洁净镜对照只移除锡膜，保留当前光路、气路和源功率。',[28,32])]
 const i=Math.floor(phase),t=phaseTime(p,phase),K=.0125
 const at=[(-70+r.uz*t)*K,(initialHeight(p)-cal['drop.speed']/1000*p.trigger+(r.uy-cal['drop.speed'])*t+Math.max(0,1-phase)*14)*K,-(p.err+r.ux*t)*K]
 const start=[-70*K,(initialHeight(p)-cal['drop.speed']/1000*p.trigger)*K,-p.err*K]
 const spot=[at[0],r.by*K,-r.bx*K]
 const shape=morphology(p.tin,r.expansion,t),R=shape.radius
 const coord=(x,y)=>'('+n(-y,2)+', '+n(x,2)+') µm'
 if(p.rp&&phase>=2.5&&phase<3){
   const a=cloudAt(p,r,t,shape)
   const loc=r.rpValid?[(r.rpTime*r.uz-70+r.rpDepth)*K,r.rpBy*K,-r.rpBx*K]:at
   return [item('稀化脉冲 RP',loc,r.rpValid?n(r.rpCaptured,2)+' mJ':'未触发','rpMJ',r.rpValid?
    '紫色光轴相对移动靶心 '+coord(r.rpDx,r.rpDy)+'，截获 '+n(100*r.rpOverlap)+'%。能量与指向按当前光路计算。':
    '稀化须在预光之后、主光之前。请把稀化至主光间隔调到 0 与 '+n(p.delay*1000,0)+' ns 之间。',[33,39,63]),
    item(phase===2.5?'稀化起点':'稀化云',a.cloudMass?[(a.cloudZ-70)*K,a.cloudY*K,-a.cloudX*K]:at,phase===2.5&&r.rpValid?'距主光 '+n(p.rpLead,0)+' ns':n(a.cloudMass*100,1)+' %','rpLead',
    '从主体转入云的质量占全滴比例。沿时间条向右拖动，观察稀化云扩展。云横向 σ '+n(a.cloudSigma)+' µm，轴向 σ '+n(a.cloudDepth)+' µm。',[31,33,38])]
 }
 return [
  [item('液态锡滴',at,n(p.tin)+' µm','tin','下落速度假设为 '+cal['drop.speed']+' m/s。竖线是未受激时的飞行方向。',[1]),item('触发残差',start,n(p.trigger,0)+' ns','trigger','晚触发 100 ns 会让锡滴额外下落 7 µm，同时改变预光和主光的相对位置。',[18])],
  [item('预脉冲',[-3.6,(initialHeight(p)-cal['drop.speed']/1000*p.trigger+r.ppDy)*K,-(p.err+r.ppDx)*K],n(r.ppMJ,2)+' mJ','ppSeed',!r.ppMJ?'预光已关闭。':(r.ppInside?'光轴落在滴内。':'光轴落在滴外，束翼仍可照到锡。')+'青绿点为光轴，黑点为滴面受光质心 '+coord(r.ppCx,r.ppCy)+'。',[6,17]),item('预光偏心',at,n(r.ppDelta)+' µm','ppX','相对滴心 '+coord(r.ppDx,r.ppDy)+'。反冲速度 X '+n(r.ux,2)+'、Y '+n(r.uy,2)+' m/s，箭头指向反冲方向。',[6,21])],
  [item('轴向推进',start,n(r.uz*t)+' µm','delay','虚点为飞行轨迹，蓝箭头为法向。反冲推移 '+coord(t*r.ux,t*r.uy)+'，另下落 '+n(70*t)+' µm。',[6,21]),item('锡靶直径',at,n(2*R)+' µm','ppX','表面张力使液膜减速并回缩。靶倾角 '+n(t?r.tiltDeg:0,2)+'°，当前等效厚度 '+n(shape.thickness,3)+' µm。',[24,25])],
  [item('主光面内偏心',[at[0]+r.mpDepth*K,spot[1],spot[2]],n(r.mpDistance,2)+' µm','x',!r.drive?'主光关闭，仅显示几何落点。':!r.flat?'锡滴尚未成片，面内距离仅作参考。':(r.mpInside?'轴在片内。':'轴在片外，束翼仍可能中靶。')+'橙点相对靶心 '+coord(r.mpDx,r.mpDy)+'，交点深度 '+n(r.mpDepth,2)+' µm。黑点为发光质心。',[6,7]),p.rp?item('有效耦合',at,n(100*r.coupling,2)+' %','rpLead','稀化云占全滴质量 '+n(100*r.cloudMass)+'%，云耦合 '+n(100*r.cloudCoupling)+'%，残片耦合 '+n(100*r.coldCoupling)+'%。仅计未被云耦合的剩余光。',[31,33,38]):item('光靶重叠',at,n(100*r.overlap,2)+' %','delay','对倾斜靶片的椭圆投影积分，几何截获 '+n(r.captured*1000)+' mJ，漏过 '+n(r.missed*1000)+' mJ。截获量不等于吸收量。',[6,7])],
  [item('带内发射',i===4?peakPoint(p,r,true):at,n(100*r.ce,2)+' %','width','蓝线表示朝集光镜半球发射的方向。转换效率的分母仅含到靶主脉冲能量。',[5,7]),item('等效源像',i===4?peakPoint(p,r):at,n(r.plasma)+' W','rc',r.plasma?'虚线为原靶轮廓，暖色为带内发射峰时刻的空间分布。功率为脉冲列平均值。分层模型未求解辐射流体动力学。':'当前无带内辐射。检查主光能量与光靶重叠。',[42,43,58])]
 ][i]
}
