// Configuration transport uses the same public XYZ convention as protocol 5.2.
// Only static fields can be activated by a gateway. Model inputs can be restored
// in an editable browser session. Outputs are observations, never setpoints.
import {systems,staticFields,cal,factory} from './calibration.mjs'
import {specs,stages,workbenchDefaults,validate} from './model.mjs'
import {exportInputs,importInputs,architectures} from './controls.mjs'
import {snapshot} from './records.mjs'

export const CONFIG='euv-lab/config@1',STATE='euv-lab/state@1'
export const sections={...systems,output:'本地计算结果',source:'源端回读'}
const baseline=snapshot(workbenchDefaults)
const inputGroups=[
 ['laser','种子源'],['laser','功率放大'],['beam','传输与指向'],['tin','锡滴与时序'],['collector','集光与污染'],['scanner','扫描参数']]
const remap={x:'下落 X 指向',y:'水平 Y 指向',ppX:'PP 跟踪残差 X',ppY:'PP 跟踪残差 Y',rpX:'RP 指向 X',rpY:'RP 指向 Y'}
const choices={link:architectures,sync:['固定高度','按速度跟随'],rp:['关闭','开启'],resolved:['快速模型','分时模型']}
const inputs=Object.keys(baseline.inputs).map(key=>{
 const [label,unit,min,max]=specs[key]||[key==='link'?'光路模式':'时序模式','',0,choices[key].length-1]
 const stage=stages.findIndex(g=>g[2].includes(key))
 let [system,title]=inputGroups[stage]||['beam','光路与时序']
 if(['resolved','tail','gradient','opacity','relax','contrast'].includes(key))[system,title]=['plasma','分时模型输入']
 else if(stage===3&&/^(pp|mp|rp)/.test(key))title=key.slice(0,2).toUpperCase()+' 光束与时序'
 return {id:'inputs.'+key,kind:'input',system,title,part:'input.'+title,label:remap[key]||label,unit,min,max,
  value:baseline.inputs[key],integer:!!choices[key],choices:choices[key]}
})
const labels={ifW:'IF 带内功率',ce:'带内 CE',dose:'曝光剂量',drive:'主光功率',collect:'集光功率',plasma:'等离子体带内功率',
 radius:'锡靶半径',tiltDeg:'锡靶倾角',thickness:'锡靶厚度',advance:'推靶位移',overlap:'光靶几何重叠',coupling:'光靶耦合',
 rcEffective:'有效反射率',wafer:'晶圆功率',cd:'特征尺寸',pitch:'锡滴间距',waist:'主光到靶半径',zr:'瑞利距离',
 ppMJ:'PP 到靶能量',rpDelivered:'RP 到靶能量',joules:'MP 到靶能量',peakTe:'峰值电子温度',through:'IF 孔径透过率'}
Object.assign(labels,{
 ppDelta:'预光偏心距',expansion:'初始径向速度',capTime:'毛细时间',breakupTime:'破碎特征时间',weber:'韦伯数',
 peakTime:'最大展开时刻',radialSpeed:'径向速度',flat:'展平系数',sheet:'薄片质量分数',rim:'轮缘质量分数',ligaments:'液丝质量分数',
 fragments:'碎片质量分数',rimDiameter:'轮缘直径',dropNg:'单滴质量',minor:'投影短半轴',azimuth:'方位角',
 ppOverlap:'PP 几何重叠',ppCaptured:'PP 截获能量',ppInside:'PP 光轴命中',ppSurface:'PP 表面交点',
 mpU:'MP 靶面坐标 u',mpV:'MP 靶面坐标 v',mpDepth:'MP 轴向交点',mpDistance:'MP 靶面偏心',mpInside:'MP 光轴命中',
 rpValid:'有效稀化时序',rpTime:'稀化时刻',rpRadius:'RP 靶半径',rpMinor:'RP 投影短半轴',
 rpDepth:'RP 轴向交点',rpInside:'RP 光轴命中',rpOverlap:'RP 几何重叠',rpCaptured:'RP 截获能量',rpDrive:'稀化驱动系数',
 depletion:'局部耗尽率',patchSigma:'耗尽区 σ',cloudMass:'云团质量分数',residual:'残留质量分数',cloudSigma:'云团 σ',cloudDepth:'云团轴向厚度',
 cloudDensity:'云团密度',columnUM:'等效柱厚',coreThickness:'核心厚度',patchDepth:'耗尽深度',patchU:'耗尽区中心 u',patchV:'耗尽区中心 v',
 patchA:'耗尽区半轴 a',patchB:'耗尽区半轴 b',coldCoupling:'残靶耦合',cloudCoupling:'稀化云耦合',intercept:'截获比例',opacitySigma:'光学厚度分布 σ',
 cloudPeak:'云团峰值',emitSigma:'发射区 σ',fluence:'局部能量面密度',critical:'临界电子密度',flowLength:'有效流动长度',meanTe:'平均电子温度',
 meanCharge:'平均电荷态',peakNe:'峰值电子密度',peakTau:'峰值光学厚度',availableJ:'耦合能量',uncoupledJ:'未耦合能量',
 unabsorbedJ:'未吸收能量',absorbedJ:'吸收能量',absorbedFraction:'吸收率',thermalJ:'剩余热能',kineticJ:'动能',radiatedJ:'辐射能',
 reprocessedJ:'再吸收能量',band4J:'全空间带内能量',band2J:'回向半球带内能量',bandShare:'带内份额',backFraction:'回向半球份额',
 angularAcceptance:'角分布接收率',timePeak:'峰值相对时刻',timeMean:'发射平均时刻',peakBandMW:'带内峰值功率',plasmaSigma:'等离子体 σ',
 ceTime:'分时模型 CE',ceQuick:'快速模型 CE',acceptance:'集光角份额',mobilized:'可迁移比例',tinFeed:'锡供给速率',toMirror:'到镜质量流率',
 deposition:'沉积速率',retention:'反射保持率',filmNm:'平均膜厚',minNm:'最小膜厚',maxNm:'最大膜厚',incident:'集光镜入射功率',
 cleanIF:'洁净 IF 功率',cleanDose:'洁净曝光剂量',ifLost:'膜层引起的 IF 损失',doseLost:'剂量损失',ifWidth:'IF 半高全宽',
 scanStep:'每发扫描步距',waferEfficiency:'到晶圆效率',preW:'预放大功率',pa1:'一级输出功率',pa2:'二级输出功率',pa3:'三级输出功率',
 ppAmp:'PP 放大后能量',axis:'共路偏转角',walk:'共路偏移',pupil:'净孔通过率',transmission:'光路传输效率',beamRadius:'光束半径',
 defocus:'离焦量',captured:'截获能量',missed:'未截获能量',hz:'发次频率',seedW:'种子功率',preJ:'预放大能量',ampJ:'功放脉冲能量',
 ampW:'功放平均功率',peak:'峰值功率',w0:'主光束腰半径',intensity:'峰值强度',delta:'主光偏心',response:'强度响应',sourceSigma:'源像 σ',
 beforeIF:'IF 孔前功率',sigma:'IF 像斑 σ',mj:'IF 单发能量',photons:'光子通量',illum:'掩模入射功率',reflected:'掩模反射功率',
 pupilY:'入瞳横移 Y',transverse:'PP 至 MP 横向间距',distance:'PP 至 MP 空间距离'
})
for(const i of [1,2,3])labels['port'+i]='虚拟角采样 '+i
for(const [k,label] of Object.entries({u:'反冲速度',t:'靶心',s:'发射中心',b:'光束中心',i:'IF 像心',ppD:'PP 偏心',ppC:'PP 落点',
 push:'推靶位移',mpD:'MP 偏心',rpB:'RP 光轴',rpT:'RP 靶心',rpD:'RP 偏心',rpC:'RP 落点',cloud:'云团中心',delta:'两脉冲间隔',flight:'飞行位移'})){
 for(const a of 'XYZ')labels[k+(k.length===1||k.length===3?a.toLowerCase():a)]=label+' '+a
}
for(const [suffix,label] of Object.entries({S:'距束腰',ZR:'瑞利距离',Spot:'光斑半径',SlopeX:'斜率 X',SlopeY:'斜率 Y',
 WalkX:'光轴平移 X',WalkY:'光轴平移 Y',Curvature:'波前曲率',Fluence:'能量面密度'}))
 for(const k of ['pp','rp','mp'])labels[k+suffix]=k.toUpperCase()+' '+label
const outputGroups={ppDx:'锡滴与形貌',ppOverlap:'PP / RP / MP 耦合',fluence:'等离子体能量',ppS:'束腰与传播',ceQuick:'集光与污染',preW:'功放与传输',bx:'光靶与曝光',pupilY:'指向与位移'}
let group
const outputs=Object.keys(baseline.output).map(k=>{
 if(outputGroups[k])group=outputGroups[k]
 return {id:'output.'+k,kind:'output',system:'output',part:'result.'+group,title:group,
  label:labels[k]||k,unit:baseline.outputUnits[k],readOnly:true}
})
// Source fields are optional. Never substitute a simulated value for a missing observation.
const telemetry=[
 ['ifW','源端 IF 功率','W'],['ce','源端 CE',''],['dose','源端剂量','mJ/cm²'],
 ['ppNs','源端采样时刻','ns'],['seq','源端帧号',''],['centerX','中心 X','µm'],['centerY','中心 Y','µm'],
 ['centerZ','中心 Z','µm'],['radius','靶半径 / 发射区 σ','µm'],['depth','厚度 / 标长','µm'],['tilt','倾角','°'],
 ['readX','执行器 X 回读','µrad'],['readY','执行器 Y 回读','µrad'],['readZ','执行器 Z 回读','mm']
].map(([k,label,unit])=>({id:'source.'+k,kind:'source',system:'source',title:'当前采样',part:'telemetry',label,unit,readOnly:true}))
export function sourceFields(f){
 if(!f)return {}
 const s=f.scene,o=f.outputs,a=f.actuators
 const vals={ifW:o?.ifW,ce:o?.ce,dose:o?.dose,ppNs:f.ppNs,seq:f.seq,centerX:s?.center[0],centerY:s?.center[1],
  centerZ:s?.center[2],radius:s?.radius,depth:s?.depth,tilt:s?.kind==='tin'?s.tilt:null,readX:a?.x,readY:a?.y,readZ:a?.z}
 return Object.fromEntries(Object.entries(vals).filter(([,v])=>Number.isFinite(v)).map(([k,v])=>['source.'+k,v]))
}
export const fields=[...staticFields,...inputs,...outputs,...telemetry]
export const byId=new Map(fields.map(f=>[f.id,f]))
export function schema(){return {format:CONFIG,sections,fields:fields.map(f=>({...f,remoteWritable:f.kind==='static',writeChannel:f.kind==='input'?'actuators':f.kind==='static'?'config':null}))}}
const prefix=(s,o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[s+'.'+k,v===0?0:v]))
export const readings=s=>({...cal,...prefix('inputs',s.inputs),...prefix('output',s.output)})
export function liveInputs(p,values){
 const next=exportInputs(p)
 for(const f of inputs)if(Object.hasOwn(values,f.id))next[f.id.slice(7)]=values[f.id]
 return validate(importInputs(next))
}
export const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
export function nameOf(s){
 if(typeof s!=='string'||!s.trim()||s.trim().length>80||/[\u0000-\u001f]/.test(s))throw Error('配置名称需为 1 至 80 个字符')
 return s.trim()
}
export function checkValues(v,onlyStatic=false){
 if(!record(v)||!Object.keys(v).length)throw Error('请选择至少一个参数')
 for(const [id,n] of Object.entries(v)){
  const f=byId.get(id)
  if(!f)throw Error('未知参数 '+id.slice(0,100))
  if(onlyStatic&&f.kind!=='static')throw Error(id+' 属于运行状态，配置 API 仅发布静态参数')
  if(!Number.isFinite(n)||f.integer&&!Number.isInteger(n)||n<f.min||n>f.max)
   throw Error(f.label+' ('+id+') '+(f.readOnly?'需要有限数值':'范围 '+f.min+' – '+f.max+' '+f.unit+(f.integer?'，限整数':'')))
  if(id==='scam.span'&&n>0&&n<50)throw Error('SCAM 视宽为 0（自动）或至少 50 µm')
 }
 return v
}
export function checkedStatic(values,base=factory){
 const v={...base,...checkValues(values,true)}
 if(v['amp.ppRef']>=v['amp.ppCeiling']*v['amp.efficiency'])throw Error('PP 标定到靶能量必须小于提取上限 × 标定传输效率')
 return v
}
export const staticOnly=v=>Object.fromEntries(Object.entries(v).filter(([k])=>byId.get(k)?.kind==='static'))
export function pack(name,values,meta={}){
 return {format:CONFIG,name:nameOf(name),created:new Date().toISOString(),values:{...checkValues(values)},...meta}
}
export function unpackConfig(data){
 if(data?.format!==CONFIG)throw Error('需要 '+CONFIG+' 格式的配置文件')
 return {name:nameOf(data.name),values:checkValues(data.values)}
}
export function scope(values,selection){
 if(selection===undefined)return values
 if(!Array.isArray(selection)||!selection.length||selection.length>fields.length)throw Error('选择范围需为非空数组且不超过目录大小')
 const keys=new Set()
 for(const key of selection){
  const part=fields.filter(f=>Object.hasOwn(values,f.id)&&[f.id,'part:'+f.part,'system:'+f.system,'kind:'+f.kind,'all'].includes(key))
  if(!part.length)throw Error('找不到范围 '+String(key).slice(0,100))
  part.forEach(f=>keys.add(f.id))
 }
 return Object.fromEntries([...keys].map(k=>[k,values[k]]))
}

// One route per field. Snapshot contents are independent of the write set.
export function destination(f,context){
 if(f.kind==='static')return 'static'
 if(f.kind!=='input')return 'archive'
 if(context.regression)return context.editable?'model':'archive'
 if(context.mode==='sim')return 'model'
 if(context.mode!=='live')return 'archive'
 const c=context.control
 return c?.kind==='virtual'||c?.kind==='device'&&c.writable.includes(f.id)?'live':'blocked'
}
export function splitSelection(values,current,context){
 const groups={static:{},model:{},live:{},blocked:{},archive:{},same:{}}
 for(const [id,value] of Object.entries(checkValues(values))){
  const route=destination(byId.get(id),context)
  groups[route!=='archive'&&current[id]===value?'same':route][id]=value
 }
 return groups
}
