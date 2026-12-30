// Each initializer is self-contained. Only the primitives from components.mjs are shared.
export const examples=[
 ['actions','按钮与操作反馈','每个区域一个主操作。次操作、文本、图标、危险按钮、禁用与忙碌状态都有文字或可访问名称。',`
 <div class="row">
  <button class="primary">应用</button><button class="sub">还原</button><button>取消</button>
  <button class="link">查看依据</button><button class="danger">移除副本</button>
  <button class="icon sub" aria-label="新建视图" title="新建视图"><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.6"><path d="M8 1v14M1 8h14"/></svg></button>
 </div>
 <div class="row"><button class="sub" disabled>只读</button><button class="primary" disabled aria-busy="true">求解中…</button><output role="status">尚未操作</output></div>`,
 function init(root){
  const output=root.querySelector('output')
  root.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(b)output.textContent='示例操作 · '+(b.textContent||b.getAttribute('aria-label'))
  })
 }],
 ['segments','分组切换与开关','方向键、Home、End 可切换。一个分组只表达一个维度，RP / MP 联动由工况决定。',`
 <div class="row">
  <div class="seg" role="group" aria-label="光束">
   <button aria-pressed="false">预光 PP</button><button aria-pressed="false">稀化 RP</button><button aria-pressed="true">主光 MP</button>
  </div>
  <label class="uiInline"><input type="checkbox" checked>稀化脉冲</label>
 </div>
 <div class="row"><label class="uiInline">光路<select><option>同束双峰</option><option>双色共指向</option><option>独立支路</option></select></label><output role="status"></output></div>`,
 function init(root){
  const group=root.querySelector('.seg'),check=root.querySelector('input'),rp=group.children[1]
  function refresh(){
   root.querySelector('output').textContent=group.querySelector('[aria-pressed=true]').textContent+' · '+(check.checked?root.querySelector('select').value:'RP 已关闭')
  }
  const dispose=segmented(group,refresh)
  root.onchange=()=>{
   if(!check.checked&&rp.getAttribute('aria-pressed')==='true')group.lastElementChild.click()
   rp.disabled=root.querySelector('select').disabled=!check.checked
   refresh()
  }
  refresh();return dispose
 }],
 ['parameter','数值、单位与滑杆','↑ ↓ 微调，Shift 加速十倍，Enter 提交，Esc 回到聚焦前。固定 A 后对照差值。越界值不提交。主工程读取 specs，调用 edit，保留显示值与物理坐标变换。',`
 <div class="uiParameter">
  <label for="angle-y">水平 Y</label>
  <input type="range" aria-label="水平 Y，微弧度">
  <span class="unit"><input id="angle-y" type="number" value="30" min="-500" max="500" step="any" data-step="5" aria-describedby="angle-help">µrad</span>
  <div role="alert"></div>
 </div>
 <div class="row"><span class="help" id="angle-help">范围 ±500 µrad</span><button class="link">指向归零</button><button class="sub" data-pin aria-pressed="false">固定 A</button><output role="status"></output></div>`,
 function init(root){
  let a=null
  const pin=root.querySelector('[data-pin]')
  const show=v=>root.querySelector('output').textContent=a===null?'已应用 '+v+' µrad':'Δ 对 A '+(v>a?'+':'')+Number((v-a).toFixed(9))+' µrad'
  pin.onclick=()=>{
    a=a===null?input.value:null
    pin.textContent=a===null?'固定 A':'取消 A'
    pin.setAttribute('aria-pressed',a!==null)
    show(input.value)
  }
  const input=parameter(root.querySelector('.uiParameter'),show)
  root.querySelector('button').onclick=()=>{input.set(0);show(0)}
  show(input.value)
  return ()=>input.destroy()
 }],
 ['choice','选择器、单选和只读字段','选择器用于单选长列表。短选项并排显示。只读字段保留可复制的文本，禁用项说明原因。',`
 <div class="row"><label class="uiInline">通道<select><option>SCAM S1</option><option>SCAM S2</option><option>PCAM P1</option><option>PCAM P2</option></select></label>
  <label class="uiInline"><input type="radio" name="range" checked>窄视场</label><label class="uiInline"><input type="radio" name="range">宽视场</label>
 </div>
 <div class="row"><label class="uiInline">当前视图<input readonly value="SCAM S1 · 窄视场"></label><button class="sub" disabled>写入</button><span class="help">执行器仅回读</span></div>`,
 function init(root){
  root.onchange=()=>root.querySelector('[readonly]').value=root.querySelector('select').value+' · '+root.querySelector('input:checked').parentElement.textContent
 }],
 ['commands','场景工具条与二级菜单','使用独立按钮表达互不依赖的开关。弹层打开时移动焦点，Esc 后返回触发按钮。主视图直接使用 layerControls。',`
 <div class="row"><div class="uiToolbar" role="group" aria-label="观察工具">
  <button aria-pressed="true">标注</button><button aria-pressed="true">观测线</button><hr>
  <div style="position:relative"><button aria-expanded="false" aria-controls="sample-menu">图层 ▾</button>
   <div class="uiMenu" id="sample-menu" hidden>
    <button aria-pressed="false">入腔前</button><button aria-pressed="true">腔体内</button><button aria-pressed="false">EUV 光</button>
   </div>
  </div></div><button class="sub" data-reset>回正</button></div>
 <div class="help" role="status">已选择腔体内光路</div>`,
 function init(root){
  const toggle=root.querySelector('[aria-expanded]'),menu=root.querySelector('.uiMenu'),status=root.querySelector('[role=status]')
  function show(open){
   menu.hidden=!open;toggle.setAttribute('aria-expanded',open)
   if(open)menu.querySelector('button').focus()
  }
  toggle.onclick=()=>show(menu.hidden)
  root.onkeydown=e=>{if(e.key==='Escape'){show(false);toggle.focus()}}
  root.onfocusout=e=>{if(!root.contains(e.relatedTarget))show(false)}
  root.querySelectorAll('[aria-pressed]').forEach(b=>b.onclick=()=>{
   b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')
   status.textContent=Array.from(root.querySelectorAll('[aria-pressed=true]')).map(i=>i.textContent).join(' · ')||'没有选中图层'
  })
  root.querySelector('[data-reset]').onclick=()=>{show(false);status.textContent='视角已回正，图层设置不变'}
 }],
 ['dialog','设置、确认与撤销','使用原生 dialog 和有标题的表单。只在明确应用后提交，关闭或取消保留上次有效设置。',`
 <div class="row"><button class="sub" data-open>模型设置</button><output role="status">本地模型</output></div>
 <p class="help">外部模型需配置同源网关。这里仅演示提交与取消。</p>
 <dialog class="uiDialog" aria-labelledby="model-title">
  <form method="dialog">
   <strong id="model-title">模型设置</strong>
   <label class="uiInline">求解器<select><option>本地模型</option><option>外部模型</option></select></label>
   <div class="row"><button value="cancel">取消</button><button value="apply" class="primary">应用</button></div>
  </form>
 </dialog>`,
 function init(root){
  const modal=root.querySelector('dialog'),out=root.querySelector('output'),pick=root.querySelector('select')
  root.querySelector('[data-open]').onclick=()=>{modal.returnValue='';pick.value=out.textContent;modal.showModal()}
  modal.querySelector('form').onsubmit=e=>{if(e.submitter?.value==='apply')out.textContent=pick.value}
 }],
 ['status','数据质量与恢复','状态文字和图形同时出现。切换到超差或断流时，已校验样本仍可回看，异常读数不能替换为 0。',`
 <div class="row"><label class="uiInline">数据状态<select><option>正常</option><option>连接中</option><option>断流</option><option>时差超限</option><option>未上报</option><option>只读</option><option>导入失败</option></select></label></div>
 <div class="uiNotice" role="status"><span class="tagState"></span><span></span><button class="sub">重试</button></div>`,
 function init(root){
  const picker=root.querySelector('select'),note=root.querySelector('[role=status]')
  function draw(){
   const i=picker.selectedIndex
   note.dataset.kind=['ok','','warn','warn','','','error'][i]
   note.children[0].textContent=picker.value
   note.children[1].textContent=['P1 已对齐 · +12 ns','等待首帧','保留最后有效帧','+430 ns 超出 ±200 ns','信号缺失 · —','可复制工况到仿真','记录未替换，检查文件格式'][i]
   note.lastElementChild.hidden=![2,6].includes(i)
  }
  picker.onchange=draw
  note.lastElementChild.onclick=()=>{picker.selectedIndex=0;draw()}
  draw()
 }],
 ['table','结果表与筛选','指标名左对齐，数值和单位右对齐。列名说明比较基准，CE 的差值以百分点表示。未上报显示破折号。',`
 <div class="row"><input type="search" aria-label="搜索结果指标" placeholder="筛选 IF、CE 或剂量"><button class="link">清除</button><output role="status"></output></div>
 <table class="uiTable"><caption>整发结果 · 示例数据</caption><thead><tr><th>指标</th><th>本地估算</th><th>源端上报</th><th>源端 − 本地</th></tr></thead>
 <tbody><tr><td>IF 功率</td><td>80.00 W</td><td>82.00 W</td><td>+2.00 W</td></tr><tr><td>带内 CE</td><td>1.20 %</td><td>1.18 %</td><td>−0.02 点</td></tr><tr><td>剂量</td><td>5.70 mJ/cm²</td><td>—</td><td>—</td></tr></tbody></table>`,
 function init(root){
  const search=root.querySelector('input')
  function filter(){
   let n=0
   for(const tr of root.querySelectorAll('tbody tr')){
    tr.hidden=!tr.textContent.toLowerCase().includes(search.value.trim().toLowerCase())
    if(!tr.hidden)n++
   }
   root.querySelector('output').textContent=n?n+' 项':'没有匹配项'
  }
  search.oninput=filter;root.querySelector('button').onclick=()=>{search.value='';filter();search.focus()};filter()
 }],
 ['wave','EPD 波形与时间轴','图形、游标、文本读数只订阅一个时间状态。此处是界面样例，工程内用 timeline 和 liveSample 代替示例数组。',`
 <div class="uiCard">
  <div class="panelHead">EPD E1 · 示例波形 <span class="numRead"></span></div>
  <svg class="uiPlot" viewBox="0 0 500 115" role="img" aria-label="示例脉冲波形，横轴相对 MP 的时间，纵轴任意单位">
   <path stroke="var(--accent)" stroke-width="2"></path><line y1="0" y2="110"></line>
  </svg>
  <div class="uiBar"><button class="primary">播放</button><button class="sub" aria-label="前一采样">−1</button><input type="range" min="0" max="100" value="38" aria-label="相对 MP 纳秒"><button class="sub" aria-label="后一采样">+1</button><output></output></div>
 </div>`,
 function init(root){
  const samples=Array.from({length:101},(_,i)=>Math.exp(-(((i-39)/16)**2))),bar=root.querySelector('input')
  const [play,back,next]=root.querySelectorAll('button'),line=root.querySelector('line')
  root.querySelector('path').setAttribute('d',samples.map((v,i)=>(i?'L':'M')+5*i+' '+(109-v*98)).join(' '))
  let timer
  function draw(i){
   bar.value=i;const n=bar.valueAsNumber
   line.setAttribute('x1',5*n);line.setAttribute('x2',5*n)
   root.querySelector('.numRead').textContent=samples[n].toFixed(3)+' a.u.'
   root.querySelector('output').textContent='MP +'+n+' ns'
  }
  function stop(){clearInterval(timer);timer=null;play.textContent='播放'}
  bar.oninput=()=>{stop();draw(bar.value)}
  back.onclick=()=>{stop();draw(+bar.value-1)}
  next.onclick=()=>{stop();draw(+bar.value+1)}
  play.onclick=()=>{
   if(timer){stop();return}
   if(+bar.value===100)draw(0)
   play.textContent='暂停';timer=setInterval(()=>{draw(+bar.value+1);if(+bar.value===100)stop()},65)
  }
  draw(bar.value);return stop
 }],
 ['camera','相机卡片与观察方向','源图矩阵按行渲染，保持像素纵横比。选择编号切换观察方向，再点一次退出。正式机位请用 comparison 和 lookThrough。',`
 <div class="uiCard">
  <div class="panelHead">SCAM · 合成灰度示例 <div class="row"><button aria-pressed="false">S1</button><button aria-pressed="false">S2</button></div></div>
  <canvas width="300" height="162" class="uiCamera" role="img" aria-label="SCAM 合成图，向右为 u 正向，向上为 v 正向"></canvas>
  <div class="row"><span class="help">+u 向右　+v 向上</span><output role="status"></output></div>
 </div>`,
 function init(root){
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d')
  function draw(active){
   for(const b of root.querySelectorAll('button'))b.setAttribute('aria-pressed',b===active)
   ctx.fillStyle='#edf2f7';ctx.fillRect(0,0,300,162)
   ctx.fillStyle='#293d52';ctx.beginPath()
   ctx.ellipse(150,81,84,active?.textContent==='S1'?10:39,active?.textContent==='S2'?.19:-.12,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#182637';ctx.fillRect(16,139,58,3);ctx.font='12px Arial';ctx.fillText('58 px',17,134)
   root.querySelector('output').textContent=active?'观察方向 '+active.textContent:'自由视角'
  }
  for(const b of root.querySelectorAll('button'))b.onclick=()=>draw(b.getAttribute('aria-pressed')==='true'?null:b)
  draw(null)
 }],
 ['module','完整模块 · 参数、读数、复位与导出','可直接作为起始页。比例变换用于说明数据流。实际模块通过宿主读写全局工况，加载失败保留有效值。',`
 <div class="uiPanel">
  <div class="panelHead">光束转向 · 近轴示例<button class="link" data-reset>参数复位</button></div>
  <div class="uiParameter">
   <label for="cmd-y">角度 Y</label><input type="range" aria-label="水平微弧度">
   <span class="unit"><input type="number" id="cmd-y" min="-500" max="500" step="any" data-step="1" value="30">µrad</span>
   <div role="alert"></div>
  </div>
  <div class="row"><span>焦面平移 Y</span><output class="numRead"></output><span class="help">f = 500 mm · ΔY ≈ fθ</span></div>
  <div class="row"><label class="uiInline"><input type="checkbox">只读预览</label><button class="sub" data-save>导出示例 JSON</button></div>
 </div>`,
 function init(root){
  const field=root.querySelector('.uiParameter'),result=root.querySelector('output'),reset=root.querySelector('[data-reset]')
  function render(y){result.textContent=(y*.5).toFixed(2)+' µm'}
  const editor=parameter(field,render);render(editor.value)
  reset.onclick=()=>{editor.set(0);render(0)}
  root.querySelector('[type=checkbox]').onchange=e=>{field.inert=reset.disabled=e.target.checked}
  root.querySelector('[data-save]').onclick=()=>download('angle-example.json',JSON.stringify({example:true,yMicrorad:editor.value,shiftUm:editor.value*.5}),'application/json')
  return ()=>editor.destroy()
 }],
 ['window','窗口与标签组','用左右键切换标签。示例保留各标签的设置，可拖动标题栏、从右下角调整大小。完整工作台用 window-tabs.mjs 管理合组、拆出和排序。',`
 <div class="row"><button class="sub" data-open>打开视图</button><button class="link" data-reset>复位窗口</button></div>
 <div style="height:200px;position:relative;background:var(--panel);overflow:hidden;border:1px solid var(--line)">
  <div data-window style="position:absolute;left:12px;top:10px;width:265px;height:155px;min-width:212px;max-width:100%;min-height:105px;max-height:100%;resize:both;overflow:auto;background:white;border:1px solid var(--edge);border-radius:5px">
   <div class="panelHead" style="padding:5px 9px;background:var(--panel);cursor:move;touch-action:none;user-select:none" tabindex="0" aria-label="方向键移动窗口">
    <div role="tablist" aria-label="窗口标签" class="kitTabs"><button role="tab" aria-selected="true" data-view="target">打靶区</button><button role="tab" aria-selected="false" tabindex="-1" data-view="epd">EPD</button></div><div class="row"><button class="link" data-dock>右停靠</button><button class="icon" aria-label="关闭窗口">×</button></div>
   </div>
   <div role="tabpanel" aria-label="打靶区" data-page="target"><div class="row" style="padding:3px 9px"><label><input data-trail type="checkbox" checked>轨迹</label><label><input data-ghosts type="checkbox" checked>残影</label></div>
   <svg role="img" aria-label="三脉冲对照示意，位置仅用于展示交互" width="100%" height="76" viewBox="0 0 228 78" fill="none">
    <path data-path d="M96 12L119 64" stroke="#687f99" stroke-dasharray="4 3"/>
    <g data-outlines><circle cx="96" cy="12" r="5" stroke="#00776e"/><ellipse cx="117" cy="56" rx="12" ry="16" stroke="#7440ad" stroke-dasharray="4 2"/>
    <path d="M6 12H101" stroke="#00776e"/><text x="133" y="16" fill="#00776e">PP</text><text x="142" y="48" fill="#7440ad">RP</text></g>
    <ellipse cx="119" cy="61" rx="12" ry="16" fill="#435e783a" stroke="#c74909"/><path d="M6 61H124" stroke="#c74909"/><text x="142" y="68" fill="#c74909">MP</text>
   </svg></div>
   <div role="tabpanel" aria-label="EPD" data-page="epd" hidden style="padding:10px">
   <label class="uiInline">探测器<select aria-label="EPD 通道"><option>E1</option><option>E2</option><option>E3</option><option>E4</option></select></label>
   <p class="help">独立通道设置 · 与打靶区共用时刻</p></div>
  </div>
 </div>`,
 function init(root){
  const win=root.querySelector('[data-window]'),host=win.parentElement,bar=win.firstElementChild,dock=root.querySelector('[data-dock]')
  const tabs=[...win.querySelectorAll('[role=tab]')]
  for(const tab of tabs){
   tab.onclick=()=>{
    for(const button of tabs){
     button.tabIndex=button===tab?0:-1
     button.setAttribute('aria-selected',button===tab)
    }
    for(const page of win.querySelectorAll('[data-page]'))page.hidden=page.dataset.page!==tab.dataset.view
    tab.focus({preventScroll:true})
   }
   tab.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
    e.preventDefault()
    const i=tabs.indexOf(tab)
    tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length].click()
   }
  }
  for(const [control,layer] of [['trail','path'],['ghosts','outlines']]){
   const input=win.querySelector('[data-'+control+']')
   input.onchange=()=>win.querySelector('[data-'+layer+']').style.display=input.checked?'':'none'
  }
  let drag=null,fixed=false
  function place(x,y){
   const limit=(n,m)=>Math.min(Math.max(0,n),Math.max(0,m))
   win.style.left=limit(x,host.clientWidth-win.offsetWidth)+'px'
   win.style.top=limit(y,host.clientHeight-win.offsetHeight)+'px'
  }
  function reset(){
   win.hidden=false;fixed=false;dock.textContent='右停靠'
   Object.assign(win.style,{width:'265px',height:'155px',resize:'both'});place(12,10)
  }
  bar.onpointerdown=e=>{
   if(e.target.closest('button')||fixed)return
   bar.setPointerCapture(e.pointerId);drag=[e.clientX-win.offsetLeft,e.clientY-win.offsetTop]
  }
  bar.onpointermove=e=>{if(drag)place(e.clientX-drag[0],e.clientY-drag[1])}
  bar.onlostpointercapture=()=>{drag=null}
  bar.onkeydown=e=>{
   if(fixed||e.target!==bar||!e.key.startsWith('Arrow'))return
   e.preventDefault();place(win.offsetLeft+8*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),win.offsetTop+8*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
  }
  dock.onclick=()=>{
   if(fixed){reset();return}
   fixed=true;dock.textContent='浮动';win.style.resize='none';win.style.height='100%';place(host.clientWidth,0)
  }
  bar.querySelector('.icon').onclick=()=>{win.hidden=true;root.querySelector('[data-open]').focus()}
  root.querySelector('[data-open]').onclick=root.querySelector('[data-reset]').onclick=reset
  const observer=new ResizeObserver(()=>place(fixed?host.clientWidth:win.offsetLeft,win.offsetTop))
  observer.observe(host);observer.observe(win)
  return ()=>observer.disconnect()
 }],
 ['transport','左上角时间控制与浮窗','按帧步进与快进，点击时钟显示范围。固定后允许在外部继续操作，Esc 返回按钮。接入工作台时复用 time-console.mjs 的时钟与事件队列。',`
 <div class="row" role="group" aria-label="记录快速控制">
  <button class="sub" aria-expanded="false">00:00:00.0 ▾</button>
  <button data-move="-10">−10 帧</button><button data-move="-1">上帧</button>
  <button class="primary" data-play>播放</button><button data-move="1">下帧</button><button data-move="10">+10 帧</button>
  <output></output>
 </div>
 <div style="height:138px;position:relative">
  <section hidden class="uiPanel" style="position:absolute;left:0;top:4px;width:min(450px,100%);padding:10px;box-shadow:var(--popup-shadow)">
   <div class="row"><button data-drag style="cursor:move;touch-action:none">⠿　时间范围 · UTC</button><button data-pin aria-pressed="false">固定</button><button data-close>收起</button></div>
   <input type="range" min="0" max="39" value="0" style="width:100%" aria-label="单帧定位">
   <div class="row"><button data-zoom>前后 2 秒</button><button data-all>全部</button><output></output></div>
  </section>
 </div>`,
 function init(root){
  const find=s=>root.querySelector(s),bar=find('section'),toggle=find('[aria-expanded]'),pin=find('[data-pin]'),rail=find('input'),play=find('[data-play]')
  let i=0,timer=0,drag
  const time=n=>new Date(Date.UTC(2026,0,2)+n*500).toISOString().slice(11,21)
  function draw(n){
   i=Math.min(+rail.max,Math.max(+rail.min,n));rail.value=i
   toggle.textContent=time(i)+' ▾';find('output').textContent=(i+1)+' / 40'
   bar.querySelector('output').textContent=time(+rail.min)+' – '+time(+rail.max)
   for(const b of root.querySelectorAll('[data-move]'))b.disabled=+b.dataset.move<0?i===+rail.min:i===+rail.max
   if(i===+rail.max)stop()
  }
  function stop(){clearInterval(timer);timer=0;play.textContent='播放'}
  function show(v){bar.hidden=!v;toggle.setAttribute('aria-expanded',String(v))}
  play.onclick=()=>{if(timer)return stop();if(i===+rail.max)draw(+rail.min);timer=setInterval(()=>draw(i+1),500);play.textContent='暂停'}
  toggle.onclick=()=>show(bar.hidden)
  for(const b of root.querySelectorAll('[data-move]'))b.onclick=()=>{stop();draw(i+Number(b.dataset.move))}
  rail.oninput=()=>{stop();draw(+rail.value)}
  find('[data-zoom]').onclick=()=>{rail.min=Math.max(0,i-4);rail.max=Math.min(39,i+4);draw(i)}
  find('[data-all]').onclick=()=>{rail.min=0;rail.max=39;draw(i)}
  find('[data-close]').onclick=()=>{show(false);toggle.focus()}
  pin.onclick=()=>{const v=pin.getAttribute('aria-pressed')!=='true';pin.setAttribute('aria-pressed',v);pin.textContent=v?'已固定':'固定'}
  const grip=find('[data-drag]')
  const place=x=>bar.style.left=Math.max(0,Math.min(bar.parentElement.clientWidth-bar.offsetWidth,x))+'px'
  grip.onpointerdown=e=>{drag=e.clientX-bar.offsetLeft;grip.setPointerCapture(e.pointerId)}
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))place(e.clientX-drag)}
  grip.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();place(bar.offsetLeft+(e.key==='ArrowLeft'?-12:12))}}
  const events=new AbortController()
  document.addEventListener('pointerdown',e=>{if(!root.contains(e.target)&&pin.getAttribute('aria-pressed')==='false')show(false)},{signal:events.signal})
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!bar.hidden){show(false);toggle.focus()}},{signal:events.signal})
  draw(0)
  return ()=>{stop();events.abort()}
 }],
 ['shot','主时间与打靶循环','时间是主信息。已有发次时按同发采样门更新，未采样的时刻明确显示模型估计。接入工程时复用 movie.go 与 frameAt。',`
 <div class="row"><label class="uiInline">模式<select><option>历史回放</option><option>固定工况</option><option>时变模型</option></select></label>
 <b data-clock></b><button class="sub" data-prev>上一发</button><button class="sub" data-next>下一发</button></div>
 <div class="row"><output></output><span data-source></span></div>
 <div class="row"><button data-phase aria-pressed="false">锁定量测时刻</button><span data-sensor></span></div>
 <input type="range" aria-label="相对 PP，纳秒" style="width:100%" min="-200" max="2078" value="2000">
 <div class="row"><button data-t="0">PP</button><button data-t="1840">RP</button><button data-t="2000">MP</button><button data-t="2021">主峰</button><button data-t="2078">末帧</button>
 <button type="button" class="icon" aria-label="查看打靶说明" title="查看打靶说明" data-about style="margin-left:auto">
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 11v5 M12 7.5v.1"/></svg>
 </button></div>
 <div popover="auto" aria-label="打靶说明" style="margin:0;inset:auto;position:fixed;width:min(320px,calc(100vw - 16px));padding:12px;border:1px solid var(--edge);border-radius:6px;line-height:1.65;box-shadow:0 4px 16px #18385922;color:var(--body);background:var(--paper)">
  <div class="row"><b>打靶说明</b><button type="button" class="link" style="margin-left:auto" data-dismiss>关闭</button></div>
  PP 为 0 ns。打靶区各行与时间轴跳到同一节点。偏心指靶心截面的横向偏差。光轴偏出时仍可截获部分能量。点击节点定位，拖动滑杆查看两次采样之间的模型估计。历史模式下，左上时钟显示该发最近一次选中的采样时刻。
 </div>`,
 function init(root){
  const el=k=>root.querySelector(k),rail=el('input')
  const about=el('[data-about]'),note=el('[popover]'),dismiss=el('[data-dismiss]')
  about.popoverTargetElement=note
  dismiss.popoverTargetElement=note
  dismiss.popoverTargetAction='hide'
  function place(){
   if(!note.matches(':popover-open'))return
   const box=about.getBoundingClientRect(),above=box.top-note.offsetHeight-8
   note.style.left=Math.max(8,Math.min(innerWidth-8,box.right)-note.offsetWidth)+'px'
   note.style.top=Math.max(8,Math.min(innerHeight-note.offsetHeight-8,above<8?box.bottom+8:above))+'px'
  }
  note.ontoggle=place
  const controller=new AbortController()
  for(const name of ['resize','scroll'])window.addEventListener(name,place,{capture:true,signal:controller.signal})
  let i=0,gate=2000,locked=false
  const lock=el('[data-phase]')
  lock.onclick=()=>{
   locked=!locked;lock.setAttribute('aria-pressed',locked)
   lock.textContent=locked?'全部跟随':'锁定量测时刻'
   draw(+rail.value)
  }
  function draw(ns){
   const mode=el('select').selectedIndex
   if([0,1840,2000,2021].includes(ns))gate=ns
   el('[data-clock]').textContent=mode===0?'23:59:5'+(i+5)+'.000'+String(gate+123).padStart(6,'0')+' UTC':mode===1?'单发循环 LOOP':'模型 · 第 '+(810000+i)+' 发'
   el('output').textContent=(mode===1?'固定工况':'第 '+(810000+i)+' 发')+' · PP '+ns+' ns'
   el('[data-source]').textContent=mode===0&&gate===ns?'虚拟采样':'模型估计'
   // In production resolve every exposure by shot.id and source event via phaseGate.
   el('[data-sensor]').textContent=locked?'SCAM · MP　PCAM / EPD · MP +21 ns':'量测跟随游标 · '+ns+' ns'
   rail.value=ns
   el('[data-prev]').disabled=mode===1||!i
   el('[data-next]').disabled=mode===1||i===2
   for(const b of root.querySelectorAll('[data-t]'))b.setAttribute('aria-pressed',+b.dataset.t===ns)
  }
  el('select').onchange=()=>draw(+rail.value)
  el('[data-prev]').onclick=()=>{i--;draw(0)}
  el('[data-next]').onclick=()=>{i++;draw(0)}
  rail.oninput=()=>draw(+rail.value)
  for(const b of root.querySelectorAll('[data-t]'))b.onclick=()=>draw(+b.dataset.t)
  draw(+rail.value)
  return ()=>controller.abort()
 }],
 ['config','配置选择与差异预览','静态配置与实时设定分组展示。此模板用内存模拟新帧回读，产品调用执行器并核对原始流。',`
 <div class="row"><label>名称 <input data-name value="检测臂标定"></label>
 <button class="sub" data-all>选择全部</button><button class="sub" data-clear>清空</button></div>
 <div data-editor></div><div class="row">
 <button class="primary" data-review>预览差异</button>
 <button data-back hidden>返回编辑</button><button class="primary" data-save hidden>保存并刷新</button></div>
 <output role="status"></output>`,function init(root){
  const get=s=>root.querySelector(s),editor=get('[data-editor]'),out=get('output')
  const fields=[['schupp.S1.theta','S1 极角','°',90,0,180],['inputs.seed','MP 种子能量','µJ',80,0,160]]
  const items=fields.map(([id,label,unit,value,min,max])=>{
   const group=document.createElement('h4')
   const live=id.startsWith('inputs.')
   group.textContent=live?'实时状态':'静态参数'
   group.style.cssText='margin:12px 0 6px;padding:6px 10px;color:'+(live?'#07645e;background:#e8f6f4':'#1d538c;background:#edf4fd')
   editor.append(group)
   const row=document.createElement('div')
   row.className='row'
   row.innerHTML='<input type="checkbox"><b></b><span></span><input type="number" step="any" required><small></small>'
   const [box,title,old,input,range]=row.children
   title.textContent=label;old.textContent=value+' '+unit;range.textContent=min+' – '+max+' '+unit
   box.setAttribute('aria-label','选择 '+id)
   input.setAttribute('aria-label',label);input.min=min;input.max=max;input.value=value
   input.oninput=()=>{box.checked=true}
   editor.append(row)
   return {box,old,input,unit,id}
  })
  const view=review=>{
   for(const {box,input} of items)box.disabled=input.disabled=review
   get('[data-all]').disabled=get('[data-clear]').disabled=get('[data-review]').hidden=review
   get('[data-back]').hidden=get('[data-save]').hidden=!review
  }
  const chosen=()=>items.filter(i=>i.box.checked)
  get('[data-all]').onclick=()=>items.forEach(i=>i.box.checked=true)
  get('[data-clear]').onclick=()=>items.forEach(i=>i.box.checked=false)
  get('[data-review]').onclick=()=>{
   if(!chosen().length||chosen().some(i=>!i.input.validity.valid)){out.textContent='请选择参数并检查范围';return}
   out.textContent=chosen().map(i=>(i.id.startsWith('inputs.')?'实时下发':'静态配置')+'　'+i.old.textContent+' → '+i.input.value+' '+i.unit).join('　')
   view(true);get('[data-back]').focus()
  }
  get('[data-back]').onclick=()=>{view(false);out.textContent='已保留草稿'}
  get('[data-save]').onclick=()=>{
   const name=get('[data-name]').value.trim()
   if(!name){out.textContent='请填写配置名称';return}
   const saved=chosen(),live=saved.filter(i=>i.id.startsWith('inputs.'))
   const received=Object.fromEntries(saved.map(i=>[i.id,i.input.value]))
   const show=()=>{
    for(const i of saved)i.old.textContent=received[i.id]+' '+i.unit
    out.textContent=name+' · 已更新 '+saved.length+' 项 · 模拟回读一致'
    get('[data-save]').disabled=get('[data-back]').disabled=false;view(false)
   }
   if(!live.length)return show()
   out.textContent='等待虚拟帧…'
   get('[data-save]').disabled=get('[data-back]').disabled=true
   setTimeout(show,300)
  }
 }],
 ['regression','仿测回归与共同视场','A 是只读的虚拟记录，B 为本地示例模型。切换采样门可查看 A、B 和 A − B。本例仅演示二维掩膜。工作台中通过「对比视图」打开同一时刻的独立窗口。',`
 <div class="row kitPair"><b>仿测回归</b><span style="color:#99450a">A 基准 · 虚拟样例</span><span style="color:#075fb8">B 本地模型</span><span data-policy></span></div>
 <div class="row"><div class="seg" role="group" aria-label="模型输入">
 <button aria-pressed="false">固定工况</button><button aria-pressed="true">逐帧跟随 A</button></div>
 <select aria-label="对比方式"><option>叠加</option><option>突出 A</option><option>突出 B</option><option>差异</option><option>交集</option></select></div>
 <div class="row"><label class="uiInline">采样门<input type="range" min="0" max="4" value="3"></label>
 <span data-values></span></div>
 <div class="row"><label>模型 B 偏移 <input type="number" data-shift min="-80" max="80" step="1" style="width:72px" placeholder="跟随"></label>
 <button data-unpin>跟随</button><button data-compare aria-pressed="true">对比</button></div>
 <canvas width="430" height="130" style="width:100%;max-width:430px" aria-label="共同视场中的两套掩膜"></canvas>
 <output role="status"></output>`,
 function init(root){
  const select=root.querySelector('select'),group=root.querySelector('.seg'),range=root.querySelector('input')
  const g=root.querySelector('canvas').getContext('2d')
  const shift=root.querySelector('[data-shift]'),compare=root.querySelector('[data-compare]')
  shift.oninput=draw
  root.querySelector('[data-unpin]').onclick=()=>{shift.value='';draw()}
  compare.onclick=()=>{compare.setAttribute('aria-pressed',compare.getAttribute('aria-pressed')!=='true');draw()}
  function draw(){
   const active=compare.getAttribute('aria-pressed')==='true'
   const i=+range.value,mode=select.selectedIndex,fixed=group.firstElementChild.getAttribute('aria-pressed')==='true'
   const A=145+29*i,B=140+(fixed?0:26*i)+(shift.checkValidity()?+shift.value:0)
   root.querySelector('[data-policy]').textContent=fixed?'固定工况':shift.value!==''?'逐帧覆盖 1 项':'逐帧跟随 A'
   root.querySelector('[data-values]').textContent='A '+A+' px　B '+B+' px　A − B '+(A-B)+' px'
   g.clearRect(0,0,430,130)
   let n=0,k=0
   for(let x=0;x<430;x++)for(let y=0;y<130;y++){
    const a=active&&(x-A)**2+(y-65)**2<50**2,b=(x-B)**2+(y-65)**2<48**2
    n+=a+b;k+=a&&b?1:0
    if(!(a||b))continue
    g.fillStyle=a&&b?(mode===3?'#e2e9ef':mode===1?'#d3681e':mode===2?'#075fb8':'#087768'):mode===4?'#e5ebf2':a?(mode===2?'#f6d6bf':'#d3681e'):(mode===1?'#cde0f7':'#075fb8')
    g.fillRect(x,y,1,1)
   }
   root.querySelector('output').textContent=!active?'模型 B　'+B+' px':'门 '+i+'　Δu '+(A-B)+' px　Dice '+(200*k/n).toFixed(1)+'%'
  }
  select.onchange=range.oninput=draw;draw()
  return segmented(group,draw)
 }],
 ['residual','量测叠加与偏差','偏差为源端减参考。波形统一 MP 时间基准和单位。质量异常时不展示数值，参考缺失时不以零填充。正式数据从 fusion.data.channels 读取。',`
 <div class="row"><div class="seg" role="group" aria-label="信号图层">
  <button aria-pressed="false">源端</button><button aria-pressed="true">叠加</button><button aria-pressed="false">偏差</button>
 </div><label class="uiInline">质量<select><option>有效</option><option>超时差</option><option>缺少参考</option></select></label>
 <span style="color:#98400b">实线 · 源端</span><span style="color:#075fb8">虚线 · 参考</span></div>
 <canvas width="600" height="124" style="width:100%;max-width:600px" role="img" aria-label="EPD 对照波形"></canvas>
 <output role="status"></output>`,
 function init(root){
  const group=root.querySelector('.seg'),out=root.querySelector('output'),quality=root.querySelector('select'),ctx=root.querySelector('canvas').getContext('2d')
  const source=[0,3,11,25,32,25,16,9,2,0],ref=[0,4,12,24,28,24,13,7,2,0]
  const d=source.map((x,i)=>x-ref[i]),mean=x=>x.reduce((a,b)=>a+b,0)/x.length
  function draw(){
   const mode=group.querySelector('[aria-pressed=true]').textContent
   ctx.clearRect(0,0,600,124)
   if(quality.selectedIndex===1||quality.selectedIndex===2&&mode!=='源端'){out.textContent=quality.value+' · 不计算偏差';return}
   const y=x=>mode==='偏差'?54-10*x:98-x*2.6
   ctx.fillStyle='#cad8e6';ctx.fillRect(20,y(0),560,1)
   function trace(arr,col,dash){
    ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=col;ctx.lineWidth=2
    arr.forEach((a,i)=>ctx.lineTo(20+i*62,y(a)));ctx.stroke()
   }
   if(mode==='叠加')trace(ref,'#075fb8',[5,4])
   trace(mode==='偏差'?d:source,'#b1530e',[])
   ctx.fillStyle='#364e67';ctx.font='12px Arial';ctx.fillText('MP',17,118);ctx.fillText('+45 ns',550,118)
   out.textContent=mode==='源端'?'E1 峰值 32 kW/sr':'E1 · '+mode+'　平均偏差 '+mean(d).toFixed(2)+'　RMSE '+Math.sqrt(mean(d.map(n=>n*n))).toFixed(2)+' kW/sr'
  }
  quality.onchange=draw;draw()
  return segmented(group,draw)
 }]
]
