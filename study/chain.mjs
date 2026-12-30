import {specs,workbenchDefaults as defaults} from '../src/model.mjs'
import {exportPair,importPair,compareReceiver} from '../src/experiment.mjs'
import {axisSign} from '../src/controls.mjs'
import {compareChain,stagesIF,perturb,tests,comparisonCSV} from '../src/chain.mjs'
const $=k=>document.querySelector(k)
const fmt=x=>x==null?'未成片':Math.abs(x)<1e-10?'0':Math.abs(x)<.001?x.toExponential(2):(+x.toPrecision(5)).toLocaleString('en-US',{maximumSignificantDigits:5})
const sign=x=>x==null?'—':(x>1e-10?'+':'')+fmt(x)
const tone=x=>Math.abs(x||0)<1e-10?'zero':x>0?'up':'down'
const model=p=>p.resolved?'分时':'快速'
const entry=(v,d=false)=>v==null?'未成片':(d?sign(v):fmt(v))
const metric=(d,k)=>d.rows.find(a=>a.key===k)
export function chainPanel({read,show,save,apply,locate,diagnose,detector,rewind,controlName,onReference}){
 let A={...defaults},pinned=false,tab=0,undo
 const button=$('#compareChain')
 const title=()=>pinned?'已固定':'系统基准'
 function setA(next,active){
  A={...next};pinned=active
  button.dataset.pinned=pinned
  button.title=pinned?'对照已固定的 A 工况':'对照系统基准工况'
  onReference?.(pinned?A:null)
 }
 function paint(){
  const {p:B,r}=read(),d=compareChain(A,B,r),mismatch=A.resolved!==B.resolved
  const epd=detector()
  let sensor=''
  if(epd){
   const {id,dt,field}=epd
   const a=compareReceiver(A,epd),b=compareReceiver(B,epd,r)
   const label=v=>v?fmt(v.watts)+' W':'超出分时范围'
   sensor='<div class="abSensor">'+id+'　MP '+sign(dt)+' ns　Ø '+field+' µm　·　接收功率　A '+label(a)+'　→　B '+label(b)+'　·　相同几何与相对时刻</div>'
  }
  const info=d.changes.map(k=>controlName(k)+'　'+fmt(axisSign(k)*A[k])+' → '+fmt(axisSign(k)*B[k])+' '+(specs[k]?.[1]||''))
  const header=`<div class="abTools">
    <span>A　${title()} · ${model(A)}</span><span>B　当前 · ${model(B)}</span>
    <button id="abPin">设当前为 A</button><button id="abRestore">恢复 A</button>
    <button id="abUndo" ${undo?'':'disabled'}>撤销</button><button id="abDefault" ${pinned?'':'disabled'}>基准作 A</button></div>
    <div class="abKPIs">${['drive','ce','ifW','wafer','dose'].map(k=>{
      const v=metric(d,k)
      return '<div>'+v.name+' <small>'+v.unit+'</small><strong>'+fmt(v.right)+'</strong><span class="'+tone(v.delta)+'">'+sign(v.delta)+(v.unit==='%'?' 点':'')+'</span></div>'
    }).join('')}</div>
    <div class="abTabs">${['全链读数','IF 差额','单参试验'].map((s,i)=>'<button data-ab-tab="'+i+'" aria-pressed="'+(i===tab)+'">'+s+'</button>').join('')}
     <button id="abDiagnose">${epd?'返回 '+epd.id:'查看 EPD'} ↗</button><button id="abCsv">导出 CSV</button><button id="abSave">保存 A/B</button><button id="abLoad">载入 A/B</button></div>
    <div id="abNote" class="${mismatch||!d.ok?'warn':''}">${!d.ok?'核算未闭合，请检查工况。':mismatch?'两组模型不同，差值包含模型切换效应。':'B − A　·　功率链核算闭合　·　开环模拟'}${info.length?'<details><summary>'+info.length+' 项输入不同</summary>'+info.join('<br>')+'</details>':'<span>相同输入</span>'}</div>`
  const table=()=>`<table class="abRows"><thead><tr><th>参考面 / 指标</th><th>单位</th><th>A</th><th>当前 B</th><th>B − A</th><th>定位</th></tr></thead><tbody>${d.rows.map(v=>`<tr data-row="${v.key}" class="${['drive','ce','ifW','wafer','dose'].includes(v.key)?'important':''}"><td>${v.name}</td><td>${v.unit}</td><td>${entry(v.left)}</td><td>${entry(v.right)}</td><td class="${tone(v.delta)}">${sign(v.delta)}${v.unit==='%'?' 点':''}</td><td><button data-locate="${v.stage}">${['种子','功放','传输','腔体','集光','扫描'][v.stage]} ↗</button></td></tr>`).join('')}</tbody></table>
   <p>功率为重复频率下的平均值。百分数的差值用百分点表示。仅同束双峰从传输后功率扣除 RP，独立支路单列能量。光靶耦合已进入 CE，不能重复相乘。分辨率为固定 k₁ 估算。</p>`
  const budget=()=>{
   const peak=Math.max(1e-12,...d.effects.map(Math.abs))
   const total=metric(d,'ifW')
   return `<div class="abBudget"><div><b>IF　${fmt(total.left)} → ${fmt(total.right)} W</b><strong>Δ ${sign(total.delta)} W</strong></div>
    ${d.effects.map((e,i)=>`<div><span>${stagesIF[i]}</span><i><em class="${tone(e)}" style="left:${50+Math.min(0,e)*50/peak}%;width:${Math.abs(e)*50/peak}%"></em></i><b class="${tone(e)}" data-factor="${i}">${sign(e)} W</b></div>`).join('')}
   </div><p>差额合计 ${sign(d.effects.reduce((s,x)=>s+x,0))} W，未舍入余差 ${Math.abs(d.residual).toExponential(2)} W。按六个因子所有替换顺序的平均边际变化分摊，交互项平均分配。每项是对 IF 差额的数学分摊，不能单独证明上游故障原因。</p>
   <p>集光角份额来自快速模型的均匀近似或分时模型的角积分。EPD 视场和孔径只影响测量，不参与 IF 的能量分配。</p>`
  }
  const trial=()=>`<p>各行从 A 独立改一个输入。应用时将 B 替换为该试验工况，三维场景和全部输出随之更新。接近边界时自动反向，以表中数值为准。</p>
   <table class="abRows"><thead><tr><th>试验项</th><th>A → 试验值</th><th>ΔCE / 点</th><th>ΔIF / W</th><th>Δ剂量 / mJ/cm²</th><th></th></tr></thead><tbody>${tests.map(([k,,name],i)=>{
     const q=perturb(A,i),trial=compareChain(A,q)
     return '<tr><td>'+name+'</td><td>'+fmt(A[k])+' → '+fmt(q[k])+' '+specs[k][1]+'</td>'+['ce','ifW','dose'].map(key=>{
      const delta=metric(trial,key).delta
      return '<td class="'+tone(delta)+'">'+sign(delta)+'</td>'
     }).join('')+'<td><button data-try="'+i+'">应用到 B</button></td></tr>'
    }).join('')}</tbody></table>`
  show('全链对照　·　种子源至晶圆',`<section id="ab">${header}${sensor}<div id="abBody">${[table,budget,trial][tab]()}</div></section>`,true)
  button.dataset.pinned=pinned
  button.title=pinned?'对照已固定的 A 工况':'对照系统基准工况'
  const bind=(s,fn)=>$(s).onclick=fn
  const record=(replay=false)=>{undo={A,pinned,B:{...B},epd,replay}}
  function change(q){record();apply(q);paint()}
  bind('#abPin',()=>{record();setA(B,true);paint()})
  bind('#abDefault',()=>{record();setA(defaults,false);paint()})
  bind('#abUndo',()=>{const old=undo;undo=null;setA(old.A,old.pinned);apply(old.B);if(old.replay)diagnose(old.epd);else if(old.epd&&old.epd.dt!==detector()?.dt)rewind(old.epd.dt);paint()})
  bind('#abRestore',()=>change(A))
  bind('#abDiagnose',()=>{$('dialog').close();diagnose()})
  bind('#abCsv',()=>{
    let result=comparisonCSV(d)
    if(epd){
     const a=compareReceiver(A,epd),b=compareReceiver(B,epd,r)
     result+='\r\n'+['EPD','layout','MP_ns','D_mm','L_mm','field_um','A_kW_sr','B_kW_sr','A_W','B_W'].join(',')+'\r\n'+
      [epd.id,epd.layout,epd.dt,epd.diameter,epd.distance,epd.field,a?.intensity,b?.intensity,a?.watts,b?.watts].join(',')
    }
    save(result,'EUV-chain.csv','text/csv;charset=utf-8')})
  bind('#abSave',()=>save(exportPair(A,B,epd),'EUV-AB.json','application/json'))
  bind('#abLoad',()=>{
   const file=document.createElement('input');file.type='file';file.accept='.json'
   file.onchange=async()=>{
    const f=file.files[0];if(!f)return
    let pair
    try{pair=importPair(await f.text())}
    catch{$('#abNote').textContent='无法读取 A/B 文件，请使用“保存 A/B”生成的 JSON。两组工况均保留。';return}
    record(true);setA(pair.A,true);apply(pair.B);diagnose(pair.epd);tab=0;paint()
   }
   file.click()
  })
  $('#ab').onclick=e=>{
    const el=e.target.dataset
    if(el.abTab!=null){tab=+el.abTab;paint();$('[data-ab-tab="'+tab+'"]').focus({preventScroll:true})}
    if(el.locate!=null){$('dialog').close();locate(+el.locate)}
    if(el.try!=null){tab=1;change(perturb(A,+el.try))}
  }
 }
 button.onclick=()=>{undo=null;paint()}
 return {toggle(){setA(pinned?defaults:read().p,!pinned)}}

}
