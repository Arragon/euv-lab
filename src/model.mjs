import {cal,bindCalibration} from './calibration.mjs'
// UI, CSV, JSON and the numerical model share these units. All distances on
// the target plane are micrometres. Positive y points up, droplets fall down.
import {prepare,couple} from './pulses.mjs'
import {target,ellipse} from './interaction.mjs'
import {contamination} from './evolution.mjs'
import {solvePlasma} from './plasma.mjs'
import {validRP} from './pulses.mjs'
import {FOCAL_MM,propagate,recordFocus,opticsKeys} from './focus.mjs'
export {FOCAL_MM,opticsKeys}
import {sameBeam,benchDefaults} from './controls.mjs'
export const VERSION = '5.2.0'
export const plasmaKeys=['resolved','tail','gradient','opacity','relax','contrast']
// F = 500 mm. One microradian produces F/1000 micrometres at the focal plane.
export let UM_PER_URAD
bindCalibration(c=>UM_PER_URAD=c['ffa.focal']/1000)
export const specs = {
  seed: ['主脉冲种子能量','µJ',0,160,1,80],
  ppSeed: ['预脉冲种子能量','µJ',0,6,0.05,2],
  freq: ['重复频率','kHz',10,50,1,50],
  width: ['主脉冲宽度 FWHM','ns',8,40,1,15],
  pre: ['预放大增益','×',5,35,1,25],
  gain: ['功放小信号增益','×',100,1000,10,720],
  g1: ['功放 1 级增益修正','%',50,120,1,100],
  g2: ['功放 2 级增益修正','%',50,120,1,100],
  g3: ['功放 3 级增益修正','%',50,120,1,100],
  g4: ['功放 4 级增益修正','%',50,120,1,100],
  tip: ['共路折镜水平转角','µrad',-180,180,1,0],
  expand: ['扩束倍率','×',1.5,4,0.05,2.5],
  aperture: ['扩束前净孔半径','mm',6,32,0.5,32],
  transport: ['其余光路透过率','%',40,100,1,88],
  x: ['水平指向','µrad',-500,500,5,0],
  y: ['垂直指向','µrad',-500,500,5,0],
  z: ['主光束腰偏移','mm',-25,25,.01,0],
  m2: ['光束质量 M²','',1,2.4,0.05,1.4],
  tin: ['初始锡滴直径','µm',20,35,1,25],
  ppX: ['预光水平跟踪残差','µm',-120,120,1,0],
  ppY: ['预光垂直跟踪残差','µm',-120,120,1,0],
  trigger: ['触发偏晚量','ns',-800,800,5,0],
  delay: ['预光至主光间隔','µs',0,3,0.05,2],
  err: ['锡滴横向偏差','µm',-160,160,2,0],
  ppRadius: ['预光束腰半径','µm',45,140,1,80],
  rp: ['稀化脉冲开关','',0,1,1,0],
  rpMJ: ['稀化到靶能量','mJ',0,20,.1,4],
  rpLead: ['稀化至主光间隔','ns',0,800,5,160],
  rpX: ['稀化水平偏移','µm',-180,180,1,0],
  rpY: ['稀化垂直偏移','µm',-180,180,1,0],
  rpWaist: ['稀化束腰半径','µm',30,160,1,80],
  ppZ:['预光束腰偏移','mm',-120,120,.01,0],
  rpZ:['稀化束腰偏移','mm',-200,200,.01,0],
  ppM2:['预光束质 M²','',1,2.4,.05,1.4],
  rpM2:['稀化束质 M²','',1,2.4,.05,1.4],
  ...Object.fromEntries(['pp','rp','mp'].flatMap(name=>['X','Y'].map(axis=>[
    name+'H'+axis,[name.toUpperCase()+' 入瞳平移 '+axis,'mm',-3,3,.05,0]
  ]))),
  resolved: ['等离子体分时模型','',0,1,1,0],
  tail: ['主光后沿半高宽占比','%',25,85,1,65],
  gradient: ['初始密度标长','µm',5,180,1,55],
  opacity: ['带内参考光学厚度','',0,4,.05,.5],
  relax: ['能量释放时间','ns',.25,8,.25,2],
  contrast: ['发射方向性','%',0,100,1,70],
  hours: ['累计运行时间','h',0,120,1,0],
  capture: ['有效到镜比例','ppm',0,200,1,45],
  clean: ['等效清洗速率','nm/h',0,.6,.005,0],
  film: ['初始锡膜厚度','nm',0,20,.1,0],
  bias: ['沉积方位不均匀度','%',0,95,1,45],
  rc: ['洁净集光镜反射率','%',0,70,1,60],
  gas: ['气路光学厚度','',0,0.5,0.01,0.12],
  spf: ['光谱纯化透过率','%',0,100,1,85],
  stop: ['IF 孔径直径','mm',0,6,0.1,4],
  r: ['光学镜单面反射率','%',40,72,1,68],
  mask: ['掩模亮区反射率','%',0,72,1,65],
  pel: ['保护膜单程透过率','%',60,100,1,90],
  speed: ['晶圆扫描速度','mm/s',100,800,10,300],
  na: ['有效数值孔径 NA','',0.25,0.33,0.01,0.33],
}
export const stages = [
  ['激光种子源','HPSM',['seed','ppSeed','freq','width']],
  ['功率放大','HPAC',['pre','gain','g1','g2','g3','g4']],
  ['光束传输','BTS / FFA',['x','y','tip','expand','z','m2','aperture','transport']],
  ['EUV 腔体','LPP',['ppX','ppY','ppRadius','delay','trigger','tin','err','rp','rpMJ','rpLead','rpX','rpY','rpWaist',...plasmaKeys,...opticsKeys]],
  ['集光与中间焦点','IF',['hours','capture','clean','film','bias','rc','gas','spf','stop']],
  ['扫描曝光','Scanner',['r','mask','pel','speed','na']]
]
export const defaults = Object.freeze(Object.fromEntries(Object.entries(specs).map(([k,a])=>[k,a[5]])))
// 5.1 inputs stay reproducible. New sessions explicitly select both modes.
export const workbenchDefaults=Object.freeze({...defaults,...benchDefaults})
export function validate(p) {
  if (!p || typeof p !== 'object' || Object.keys(p).some(k=>!Object.hasOwn(specs,k)&&k!=='link'&&k!=='sync')) throw new Error('需要完整的工况参数')
  for(const [k,[label,,min,max]] of Object.entries(specs))
    if(!Number.isFinite(p[k]) || p[k]<min || p[k]>max) throw new Error(label+' 超出范围 '+min+' – '+max)
  if(('link' in p||'sync' in p)&&(![0,1,2].includes(p.link)||![0,1].includes(p.sync)))throw new Error('需要有效的光路与时序模式')
  if(!Number.isInteger(p.resolved))throw new Error('分时开关只能为 0 或 1')
  if(!Number.isInteger(p.rp))throw new Error("稀化开关只能为 0 或 1")
  return p
}

// Integrate a circular Gaussian over a disk, and its conditional first and
// radial second moments. Midpoint slices along x, analytic truncated normal y.
// Axis aligned to displacement so the orthogonal first moment is exactly 0.
function erf(x) {
  if(x<0)return -erf(-x)
  const t=1/(1+0.3275911*x)
  return 1-(((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t)*Math.exp(-x*x)
}
export function disk(R, s, x, y) {
  const d=Math.hypot(x,y)
  if(!R || d>=R+9*s) return {fraction:0,x:0,y:0,sigma:0}
  const left=Math.max(-R,d-9*s), right=Math.min(R,d+9*s)
  const N=256, step=Math.PI/N, mid=(left+right)/2, half=(right-left)/2
  let sum=0, first=0, second=0
  for(let j=0;j<N;j++){
    const a=(j+.5)*step, u=mid-half*Math.cos(a), h=Math.sqrt(Math.max(0,R*R-u*u))/s
    const pdf=Math.exp(-.5*((u-d)/s)**2)*half*Math.sin(a)*step/(Math.sqrt(2*Math.PI)*s)
    const slice=erf(h/Math.SQRT2), w=pdf*slice
    sum+=w; first+=w*u
    second+=w*(u*u+s*s)-pdf*s*s*Math.sqrt(2/Math.PI)*h*Math.exp(-.5*h*h)
  }
  const mean=sum?first/sum:0, m=d?mean/d:0
  return {fraction:Math.min(1,sum), x:m*x, y:m*y, sigma:sum?Math.sqrt(Math.max(0,(second/sum-mean**2)/2)):0}
}
// Illustrative constants, not measured efficiencies. CE in published papers
// is defined per incident energy, so never multiply external CE by H again.
export let proxy
bindCalibration(c=>proxy=Object.freeze({omega:c['collector.omega'],ceScale:c['ce.ceScale'],
 thicknessUM:c['ce.thicknessUM'],intensity:c['ce.intensity'],logWidth:c['ce.logWidth']}))
export function simulate(p=defaults) {
  validate(p)
  const hz=p.freq*1000, seedW=p.seed*1e-6*hz, preJ=p.seed*1e-6*p.pre
  // Three linear stages, with a lumped extraction ceiling at the 4th.
  const g=Math.pow(p.gain,.25), gainStage=i=>g*p['g'+i]/100
  const e1=preJ*gainStage(1),e2=e1*gainStage(2),e3=e2*gainStage(3)
  const ampJ=-cal['amp.ceiling']*Math.expm1(-e3*gainStage(4)/cal['amp.ceiling']),ampW=ampJ*hz
  // The two pulses share the amplifier path, but have different effective
  // gains. Calibrate PP so 2 µJ -> 2 mJ on target at the example settings.
  const factor=p.pre/cal['amp.preRef']*(p.gain/cal['amp.powerRef'])*p.g1*p.g2*p.g3*p.g4/1e8
  const ppAmp=-cal['amp.ppCeiling']*Math.expm1(Math.log1p(-cal['amp.ppRef']/(cal['amp.ppCeiling']*cal['amp.efficiency']))*p.ppSeed/cal['amp.ppSeedRef']*factor) // mJ
  const axis=2*p.tip/p.expand,walk=axis*UM_PER_URAD
  const pupilX=2*p.tip*cal['ffa.length']/1000 // 10 m effective free propagation, mm
  const pupil=disk(p.aperture,cal['ffa.radius']/2,pupilX,0).fraction
  const transmission=pupil*p.transport/100,ppMJ=ppAmp*transmission
  // S63 double peak. Reserve a leading lobe from the common transmitted
  // pulse. Only the rest drives the main lobe. An invalid RP consumes zero.
  const rpMJ=sameBeam(p)&&validRP(p)?Math.min(ampJ*transmission*1000,p.rpMJ):p.rpMJ
  const joules=Math.max(0,ampJ*transmission-(sameBeam(p)&&validRP(p)?rpMJ*.001:0)),drive=joules*hz
  const peak=joules/(p.width*1e-9)*Math.sqrt(4*Math.log(2)/Math.PI)
  const pp=propagate(p,'pp',0,p.ppRadius)
  const state=target(p,ppMJ,walk,pp)
  const {tx,ty,radius,minor,thickness,azimuth,advance}=state
  const beamRadius=cal['ffa.radius']*p.expand,w0=p.m2*cal['ffa.mpWave']*FOCAL_MM/(Math.PI*beamRadius)
  const rpTime=validRP(p)?p.delay-.001*p.rpLead:0
  const rp=propagate(p,'rp',state.uz*rpTime*.001,sameBeam(p)?w0:p.rpWaist)
  const mp=propagate(p,'mp',advance*.001,w0)
  const defocus=-mp.s,zr=mp.zr,waist=mp.spot
  const bx=UM_PER_URAD*p.x+walk+mp.walkX,by=UM_PER_URAD*p.y+mp.walkY
  const intensity=2*peak/(Math.PI*(waist*1e-4)**2)
  const distance=Math.hypot(bx-tx,by-ty),delta=distance<3e-7?0:distance
  const hit=radius-minor<1e-10 ? disk(radius,waist/2,bx-tx,by-ty)
     : ellipse(minor,radius,azimuth,waist/2,bx-tx,by-ty,erf)
  const overlap=hit.fraction
  const prep=prepare({...p,rpMJ},state,ppMJ,bx,by,disk,erf,{pp,rp,mp})
  const light=couple(state,prep,bx,by,waist,hit,proxy.thicknessUM,erf)
  const {sx,sy}=light
  // In-band energy into 2π. The response law and its width are illustrative.
  const response=intensity?Math.exp(-.5*(Math.log(intensity/proxy.intensity)/proxy.logWidth)**2):0
  const ceQuick=proxy.ceScale*light.coupling*response
  const timed=solvePlasma(p,{...state,...prep,...light,waist,bx,by,joules},proxy.omega).summary
  const ce=p.resolved?timed.ceTime:ceQuick
  const plasma=drive*ce,sourceSigma=p.resolved?timed.plasmaSigma:Math.hypot(light.emitSigma,cal['ce.sigma'])
  const acceptance=p.resolved?timed.angularAcceptance:proxy.omega/(2*Math.PI)
  const dirt=contamination(p,{...state,cloudMass:prep.cloudMass},joules*light.intercept,hz)
  const incident=plasma*acceptance,collect=incident*dirt.rcEffective
  const beforeIF=collect*Math.exp(-p.gas)*p.spf/100
  const mag=cal['intermediate.magnification']/1000,ix=-mag*sx, iy=-mag*sy, sigma=Math.hypot(mag*sourceSigma,cal['intermediate.sigma'])
  const through=disk(p.stop/2,sigma,ix,iy).fraction
  const ifW=beforeIF*through, mj=ifW/hz*1000, photons=ifW*13.5e-9/(6.62607015e-34*299792458)
  const illum=ifW*(p.r/100)**cal['scanner.illum']*cal['scanner.efficiency'], reflected=illum*(p.pel/100)**2*p.mask/100
  const wafer=reflected*(p.r/100)**cal['scanner.projection']*(p.na/cal['scanner.fullNA'])**2
  const dose=1e5*wafer/(cal['scanner.field']*p.speed), cd=cal['scanner.k1']*13.5/p.na
  const cleanIF=incident*p.rc/100*Math.exp(-p.gas)*p.spf/100*through
  const cleanDose=1e5*cleanIF*cal['scanner.efficiency']*(p.r/100)**(cal['scanner.illum']+cal['scanner.projection'])*(p.pel/100)**2*p.mask/100*(p.na/cal['scanner.fullNA'])**2/(cal['scanner.field']*p.speed)
  const pitch=cal['drop.speed']*1000/p.freq
  return {...state,...prep,...light,...timed,
          ...recordFocus('pp',pp,ppMJ*.001),...recordFocus('rp',rp,prep.rpValid*rpMJ*.001),...recordFocus('mp',mp,joules),
          ceQuick,acceptance,...dirt,incident,cleanIF,cleanDose,ifLost:Math.max(0,cleanIF-ifW),
          doseLost:Math.max(0,cleanDose-dose),ifWidth:2*Math.sqrt(2*Math.log(2))*sigma,
          scanStep:p.speed*1000/hz,waferEfficiency:drive?wafer/drive:0,preW:preJ*hz,pa1:e1*hz,pa2:e2*hz,pa3:e3*hz,
          ppAmp,ppMJ,axis,walk,pupilX,pupil,transmission,beamRadius,defocus,
          captured:joules*overlap,missed:joules*(1-overlap),hz,seedW,preJ,ampJ,ampW,joules,drive,peak,w0,zr,waist,bx,by,intensity,delta,overlap,sx,sy,response,ce,plasma,sourceSigma,collect,beforeIF,ix,iy,sigma,through,ifW,mj,photons,illum,reflected,wafer,dose,cd,pitch}
}
export const reference=Object.freeze(simulate())
