import {cal} from './calibration.mjs'
import {VERSION,plasmaKeys, defaults,validate,simulate,specs} from './model.mjs'
import {opticsKeys,focusUnits} from './focus.mjs'
export const units={
  ...Object.fromEntries(['pp','rp','mp'].flatMap(name=>Object.entries(focusUnits).map(([key,u])=>[name+key,u]))),
  fluence:'J/cm²',critical:'m⁻³',flowLength:'µm',meanTe:'eV',peakTe:'eV',meanCharge:'1',peakNe:'m⁻³',peakTau:'1',
  availableJ:'J',uncoupledJ:'J',unabsorbedJ:'J',absorbedJ:'J',absorbedFraction:'1',thermalJ:'J',kineticJ:'J',
  radiatedJ:'J',reprocessedJ:'J',band4J:'J',band2J:'J',bandShare:'1',backFraction:'1',angularAcceptance:'1',
  timePeak:'ns',timeMean:'ns',peakBandMW:'MW',plasmaSigma:'µm',ceTime:'1',ceQuick:'1',acceptance:'1',
  port1:'mJ/sr',port2:'mJ/sr',port3:'mJ/sr',
  ppOverlap:'1',ppCaptured:'mJ',ppCx:'µm',ppCy:'µm',ppInside:'1',ppSurface:'µm',
  pushX:'µm',pushY:'µm',mpDx:'µm',mpDy:'µm',mpU:'µm',mpV:'µm',mpDepth:'µm',mpDistance:'µm',mpInside:'1',
  rpValid:'1',rpTime:'µs',rpBx:'µm',rpBy:'µm',rpTx:'µm',rpTy:'µm',rpRadius:'µm',rpMinor:'µm',
  rpDx:'µm',rpDy:'µm',rpDepth:'µm',rpInside:'1',rpOverlap:'1',rpCaptured:'mJ',rpCx:'µm',rpCy:'µm',
  rpDrive:'1',depletion:'1',patchSigma:'µm',cloudMass:'1',residual:'1',cloudX:'µm',cloudY:'µm',cloudZ:'µm',
  cloudSigma:'µm',cloudDepth:'µm',cloudDensity:'kg/m³',columnUM:'µm',coreThickness:'µm',
  patchDepth:'1',patchU:'µm',patchV:'µm',patchA:'µm',patchB:'µm',
  opacitySigma:'µm',cloudPeak:'1',cloudCoupling:'1',coldCoupling:'1',coupling:'1',intercept:'1',emitSigma:'µm',
  capTime:'µs',breakupTime:'µs',weber:'1',peakTime:'µs',radialSpeed:'m/s',flat:'1',sheet:'1',rim:'1',ligaments:'1',fragments:'1',rimDiameter:'µm',dropNg:'ng',
  mobilized:'1',tinFeed:'g/h',toMirror:'mg/h',deposition:'nm/h',retention:'1',filmNm:'nm',minNm:'nm',maxNm:'nm',rcEffective:'1',
  incident:'W',cleanIF:'W',cleanDose:'mJ/cm²',ifLost:'W',doseLost:'mJ/cm²',ifWidth:'mm',scanStep:'µm',waferEfficiency:'1',
  ppDx:'µm',ppDy:'µm',ppDelta:'µm',ux:'m/s',uy:'m/s',uz:'m/s',expansion:'m/s',minor:'µm',tiltDeg:'°',azimuth:'rad',advance:'µm',
  preW:'W',pa1:'W',pa2:'W',pa3:'W',ppAmp:'mJ',ppMJ:'mJ',axis:'µrad',walk:'µm',pupilX:'mm',pupil:'1',transmission:'1',beamRadius:'mm',defocus:'mm',captured:'J',missed:'J',
  hz:'Hz',seedW:'W',preJ:'J',ampJ:'J',ampW:'W',joules:'J',drive:'W',peak:'W',w0:'µm',zr:'mm',waist:'µm',
  bx:'µm',by:'µm',intensity:'W/cm²',tx:'µm',ty:'µm',radius:'µm',thickness:'µm',delta:'µm',overlap:'1',sx:'µm',sy:'µm',
  response:'1',ce:'1',plasma:'W',sourceSigma:'µm',collect:'W',beforeIF:'W',ix:'mm',iy:'mm',sigma:'mm',
  through:'1',ifW:'W',mj:'mJ',photons:'s⁻¹',illum:'W',reflected:'W',wafer:'W',dose:'mJ/cm²',cd:'nm',pitch:'µm'
}
import {exportInputs,importInputs,chamberOutput,spacing,effectiveRP} from './controls.mjs'
export function snapshot(p){
  if('link' in p){
    const r=simulate(p)
    const output={...chamberOutput(r),...spacing(p,r),rpDelivered:effectiveRP(p,r)}
    const outputUnits={...units,pupilY:'mm',rpDelivered:'mJ',...Object.fromEntries(Object.keys(spacing(p,r)).map(k=>[k,'µm']))}
    delete outputUnits.pupilX
    return {version:VERSION,model:'EUV Lab / LPP 0.33 / uncalibrated',
      axes:'X fall, Y transverse right, Z PF to IF. Absolute positions relative to PF, advances from PP. Azimuth from +X toward +Y.',
      controls:'link 0 independent, 1 two-colour common steering, 2 CO2 double peak. sync 0 fixed, 1 '+cal['drop.speed']+' m/s feed-forward',
      inputs:exportInputs(p),inputUnits:{...Object.fromEntries(Object.entries(specs).map(([k,v])=>[k,v[1]||'1'])),link:'1',sync:'1'},
      output,outputUnits}
  }
  return {version:'5.1.0',model:'EUV Lab / LPP 0.33 / uncalibrated',inputs:{...p},
    inputUnits:Object.fromEntries(Object.entries(specs).map(([k,v])=>[k,v[1]||'1'])),
    output:simulate(p),outputUnits:units}
}
export function parseFile(text){
  let d
  try {d=JSON.parse(text)} catch { throw new Error('文件格式错误，请使用本工具导出的 JSON') }
  if(d?.version==='1.0.0'){
    const legacy=['seed','freq','width','pre','gain','transport','x','y','z','m2','tin','pp','delay','err','rc','gas','spf','stop','r','mask','pel','speed','na']
    const v=d.inputs
    if(!v||Object.keys(v).length!==legacy.length||!legacy.every(k=>Number.isFinite(v[k]))||v.pp<0||v.pp>4)throw new Error('旧工况参数无效')
    const {pp,...rest}=v
    // Nominal PP energy is mapped to a seed setting on the reference chain.
    const ppSeed=2*Math.log1p(-pp/(6*.88))/Math.log1p(-2/(6*.88))
    if(ppSeed>specs.ppSeed[3])throw new Error('旧工况的预脉冲能量超出新版种子能量范围')
    return validate({...defaults,...rest,ppSeed})
  }
  if(['2.0.0','3.0.0','3.1.0','4.0.0','5.0.0'].includes(d?.version)){
    const prev=Object.keys(defaults).filter(k=>!opticsKeys.includes(k)&&(d.version==='5.0.0'||!plasmaKeys.includes(k))&&(['4.0.0','5.0.0'].includes(d.version)||(k!=='ppRadius'&&!k.startsWith('rp')))&&(d.version!=='2.0.0'||!['hours','capture','clean','film','bias'].includes(k)))
    if(!d.inputs||Object.keys(d.inputs).length!==prev.length||prev.some(k=>!Number.isFinite(d.inputs[k])))throw new Error('旧工况参数无效')
    return validate({...defaults,...d.inputs})
  }
  if(d?.version==='5.1.0'){
    if(d.inputs&&('link' in d.inputs||'sync' in d.inputs))throw new Error('旧工况参数无效')
    return {...validate(d.inputs)}
  }
  if(d?.version!==VERSION)throw new Error('需要 EUV Lab '+VERSION+' 版本工况')
  if(!d?.inputs||![0,1,2].includes(d.inputs.link)||![0,1].includes(d.inputs.sync)||Object.values(d.inputs).some(v=>!Number.isFinite(v)))throw new Error('工况或坐标不完整')
  return {...validate(importInputs(d.inputs))}
}
export function csv(p){
  const a=snapshot(p)
  return '\uFEFFsection,key,value,unit\r\n'+['inputs','output'].flatMap(section=>Object.entries(a[section]).map(([key,value])=>[section,key,value,section==='inputs'?a.inputUnits[key]:a.outputUnits[key]].join(','))).join('\r\n')
}
