# 本地 Agent 接管协议

## 9.5　当前接管入口

从 [控制后台](CONFIG.md) 和 [数据接入第 9 节](DATA_CONNECT.md) 开始。先启动内置虚拟流，载入 examples/config-mixed.json，检查静态 1、实时 2、仅存档 1，保存后核对回执。再用 qa/actuators.py 演练现场适配器的受理、独立采集、超时、错误回读、纠正和联锁拒绝。该脚本只启用临时模拟驱动。

connect/actuators.mjs 负责预演、命令检查与回读匹配，connect/actuator-service.mjs 处理设备授权范围、去重和转交。新字段要同步 src/config.mjs、数据契约、实际消费者、模板和测试。旧配置可继续加载。旧采集帧缺少 requestId 仍可查看，不能用于确认命令。升级时保持执行器模块和令牌未设置，完成现场授权与联锁验收后再开放。版本检查按 AGENTS.md 执行。

## 9.4　静态配置接管

先查 [指南状态](GUIDE_STATUS.md)、[后台及接口](CONFIG.md)、[字段目录](config-fields.json) 和 [前端模板](../preview/EUV-Frontend-Kit.html#config)。从量测工作台右上角齿轮载入 examples/config-s1.json，取消选中两个偏移，只应用极角，验证 S1 与其余通道的差异。再按接口手册在隔离库中预览、导入、发布和恢复版本 0。

字段来源为 src/calibration.mjs 与 src/config.mjs，浏览器入口在 study/control-center.mjs，服务在 connect/config-service.mjs。旧的 5.2.0 记录、工作区和布局继续使用，配置另存。不要写入采集帧、覆盖 A，或提交本地数据库、令牌和实测导出。修改时同步 CONFIG.md、FRONTEND.md、DATA_CONNECT.md、PHYSICS.md、DESIGN.md 与相应模板。运行 npm run guides:sync、npm run build、npm test、qa/config.py、qa/config-views.py 及涉及的工作台回归脚本。核对构建生成的字段目录和实际 API 一致。

## 9.3　回归与工作区

先打开 `preview/EUV-Lab-Regression.html`，点「对比视图 → 合并三路量测为标签组」。在主峰门比较 PCAM，再到 MP 门检查 SCAM。右侧修改一个指向参数，确认 A 保持不变、B 重算，回到顶部「仿测回归」撤销覆盖。不要将虚拟流当成机台数据。旧的窗口入口和导出命令移到了「对比视图」，原「量测布局」现为「工作区布局」。

1. 接入方按 DATA_CONNECT.md 第 12 节提供 run.source、记录编号、工况与同门观测。真实相机应带物方原点和像素配准。接入前先以临时网关验证取消、超时和跨日数据。控制栏没有新增硬件指令。
2. 前端维护从 FRONTEND.md 第 9.3 节开始。窗口生命周期由 windows.mjs 管理。只有激活的标签参与停靠。单击关闭只销毁一个窗口，切换标签不销毁视图。控制栏作为整个面板移动。工作台顶部与发内时间轴保持独立。
3. 版本 2 布局增加可选 editor、groups，保留原存储键。旧布局不需要重存。跨版本部署前导出常用布局，较旧客户端不会保留新增字段。正常退出回归会关闭回归专用窗，若要下次整组恢复请先命名保存。
4. 在工程根目录完成安装、文档与模板更新后运行 `npm run guides:sync`、`npm test`、`npm run build`。设置 CHROMIUM 为本机 Chromium 可执行文件，运行 `python qa/workspace.py`、`python qa/regression.py`、`python qa/windows.py canvas2d`、`python qa/viewports.py canvas2d`、`python qa/kit.py`。首次测试使用隔离浏览器上下文和临时内存网关，禁止连接真实设备做界面回归。

## 9.2　量测时刻

打开 preview/EUV-Lab-Metrology.html，先用内置「实时接入」和「量测时刻 → 中靶与发光」观察跨发，再载入 fixtures/shots.json。第 810001 发选择 EUV 峰应提示未报节点。对照关掉锁定后，底部游标应再次同步控制全部仪表。设备流不能由前端补曝光。

1. 开发先读 DATA_CONNECT.md 第 11.5 节、FRONTEND.md 第 9.2 节、PHYSICS.md 第 9.2 节及 DESIGN.md。接入方负责给出同一时钟的 PP 原点、事件、采样门和质量。协议、模型工况及保存布局结构均未更改。
2. 解析顺序为 study/data-link.mjs 的 frameAt、connect/shot.mjs 的 phaseGate、study/gates.mjs 的 update、study/dock.mjs 的 read。现场只读接入与内置虚拟多门生成分开。高频整发组装和满速存档留在上游，浏览器保留受限分段。
3. 用 test/shot.test.mjs、qa/unified.py、qa/fusion.py、qa/regression.py 和 qa/kit.py 验证。改动量测窗或观察投影需另跑 qa/windows.py、qa/inspector.py 和 qa/observation.py。指纹同步按 AGENTS.md 执行，tools/guides.mjs 已将新增量测控制器纳入设计、接入和物理文档检查。

## 9.1　仿测回归入口

**先打开 preview/EUV-Lab-Regression.html**。主工作台直接显示模型 B，顶栏「仿测回归」配置记录 A 与求解器，SCAM、PCAM、EPD 和指标各自打开「对比」。点同发 MP 与主峰，核对 SCAM 切换 PCAM。样例来自 fixtures/stereo.json，用 connect/reg-fixture.mjs 生成。拒绝仅比较 scene 字段的实现。以 test/regression.test.mjs 中独立几何、时间错位与缺失视角为底线。

### 回归模式维护

- 先读 docs/FRONTEND.md 的 9.1 节，再查 study/regression.mjs 的 getInputs、edited、publish、bindPanels。只读 A，固定工况传 initial。逐帧把 overrides 合入当帧输入，发给模型的只有 B 工况和时刻。禁止用 A 的输出、图像或场景反填 B。切换策略保留各自的参数。换记录或退出时清空覆盖。视角与布局可以持久化，工况和覆盖不得随窗口布局导出。
- 控件事件经 study/data-link.mjs 的 mutating 隔离。逐帧请至少改两个参数，前进一发，恢复其中一个，再恢复全部，核对 A、其余输入及 B_inputs。检查从模型时间拖到无采样点，图像和空间差值必须撤下。
- A、B 共用 connect/regression.mjs 的物方注册。src/recognition.mjs 为 SCAM 轮廓交会与公共识别，src/emission.mjs 为双 PCAM 分布及重投影。study/reg-bridge.mjs 共享场景状态与面板生命周期，study/reg-field.mjs 是体场投影器，study/reg-view.mjs 处理独立重建和二维图像。沿用 study/windows.mjs 的窗口管理。不要让对比窗占用 V1–V4 配额或伪装成量测通道。
- 排查差值先核对 run.id、seq、校正 UTC、ppNs、实际 B_inputs 与模型 provider。若三维明显错位，检查 originUm、(+X,+Y,+Z) 到渲染坐标 (Z+70,−X,−Y) 的映射、相机矩阵和 regLayer.rev。PCAM 重投影误差只表示投影相容性，现场性能必须独立验证。

### 验收顺序

1. 采集代理保持 euv-run/1 与工况 5.2.0。真实图像需提供配准、物方原点、视场、校正时刻、有效位和灰度矩阵。先读 DATA_CONNECT.md 第 12 节。旧版严格校验器不接受新增可选字段 originUm，交换新记录前升级读端。
2. study/data-link.mjs 提供当前记录、选帧、时钟范围、仿真快照和请求接口。入口与任务在 study/regression.mjs，工作线程在 study/reg-worker.mjs。切换模式、记录、求解器时取消旧请求，回包核对版本、请求 ID、记录和门。外接模型沿用 /v1/model，输入是物方约定，不能上传 A 的量测答案作为模型输入。
3. 调试时先跑 node --test test/regression.test.mjs，再查 npm run guides:check、更新对应指南并执行 npm run guides:sync、npm run build、npm test。运行 python qa/regression.py 和 python qa/regression.py webgl2 验证两种浏览器环境。qa/kit.py 验证 16 组模板。qa/fusion.py、qa/connect.py 和 qa/target.py 检查既有入口。
4. 现场验收另准备有真值的标定靶、多曝光亮度和不同时段的留出记录。按设备和工况分组报告无效比例、定位误差、直径与角度误差和重复性。样例通过只说明链路可用，不能证明现场精度。

这是一套静态前端与可选本机数据网关。产品版本 9.2.0，物理工况仍为 5.2.0。当前操作与工程约定以本节、[前端规范](FRONTEND.md)、[接入指南](DATA_CONNECT.md) 和 [版本索引](GUIDE_STATUS.md) 为准。下文的旧版段落保留用于复现，不再把旧版按钮位置或纯离线限制当作当前入口。

1. 首先确认 package.json 的版本，检查 npm run guides:check 与现有改动。已构建的 preview/EUV-Lab-Metrology.html 可离线使用，preview/EUV-Frontend-Kit.html 可以下载独立示例。运行时不需要安装第三方服务。构建环境使用 Node 24。
2. 仿真工作流由 study/workbench.mjs 装配，study/console.mjs 收敛导航和参数分组。study/data-link.mjs 对接全局工况。只有仿真可调，实时和回放需先复制到仿真。不可将源端缺失项替换成本地估算。
3. 入口变化如下。原「关键输出」在「结果分析 → 当前视图报告」，原「全链对照」「物理校验」「模型与资料」也在结果分析。仪器详情与传感器总览归入工作区布局。激光指向始终在右上，FocusUp 只在中间切换「光学参数」「脉冲与时序」。调节间隔定位到延迟输入。联动说明仍可在时序组点「原理」。
4. 采集和历史见 connect/。外部求解器由 MODEL_MODULE 配置，执行器只允许回读和预演。fixtures/lab-run.json 提供可复核的示例。kit/new-module.mjs 展示订阅、权限和销毁，组件正文及下载构建分别位于 kit/examples.mjs 和 kit/build.mjs。
5. 先执行有针对性的测试，再做发布回归。qa/connect.py 使用临时本机端口和内存数据库，qa/kit.py 逐个下载并验证独立示例。qa/viewports.py 与 qa/windows.py 检查机位、停靠和布局持久化。脚本的 Chromium 路径由 CHROMIUM 指定。

### 8.8 直接检查腔体

离线打开 preview/EUV-Lab-Target.html，网页入口 #target。默认同束双峰示例在 MP 到达时刻。preview/EUV-Lab-Chamber.html 或 #vessel 仍可单独看全腔。原 #chamber、#live 与历史记录协议保留。#zoomChamber 已改为开关 TARGET 窗口，移除原地放大和「返回全腔」。不能调用旧的 lab.zoomChamber。窗口关闭后全腔继续使用自己的相机。

1. 先转动全腔，再拖动局部标题栏、拉伸边框、右键平移靶区、滚轮变焦。停在左侧、右侧和底部，依次点三行事件。核对全腔机位、局部倍率、时间轴和量测。窗口由 study/windows.mjs 创建，study/viewport.mjs 复用相机控制，study/target-view.mjs 画投影和表格。窗口随布局保存，旧布局可读。向旧版本交付布局前关闭打靶区再导出。
2. 在 study/chamber-life.mjs 检查 chamberPulses 的中心坐标和交点。以 PP 水平跟踪残差 24 µm、8 µm 对照，再把 PP→MP 延时从 2 改为 2.5 µs。原示例 RP 提前 160 ns，对应的 RP 从 1840 移到 2340 ns。关闭 RP，清除其轮廓和落点，保持时间轴原位。开启等比滴距时 25 µm、70 m/s、50 kHz 的间距为 56 个滴径。关闭只压缩邻滴间距。
3. 载入 fixtures/shots.json。只看源端采样几何时，禁用轨迹和残影。进入叠加，在同一发点 RP、MP 核对采样门。表格是模型值，见 DATA_CONNECT.md 第 11.4 节。验证 test/chamber.test.mjs、test/shot.test.mjs、test/viewports.test.mjs，运行 qa/target.py 和 qa/target.py webgl2，再做 qa/unified.py 与 qa/viewports.py 回归。

固定 A 与全链对照共用状态。数值微调看组件模板 parameter，时钟看 shot，偏差看 residual。用 qa/kit.py、qa/fusion.py 和 qa/unified.py 复核。右栏源端对照及返回采样时刻见 DATA_CONNECT.md 第 11.3 节。切换模式不改变右栏高度。更新源码后再生成指南索引和离线文件。

### 时间与腔体的兼容约定

先读 [数据手册第 11 节](DATA_CONNECT.md) 和 [前端规范末节](FRONTEND.md)。固定模型没有真实发次，连续模型使用 source=model。实时与历史显示校正 UTC，底部标注有效 shot.id。用 fixtures/shots.json 的三发十五帧验证，另两份工况记录样例也使用新 ID。旧数据保留，禁止为旧 seq 捏造发次。

connect/shot.mjs 负责事件合并和跨发步进。study/timeline.mjs 持有单发游标，time-console.mjs 只作控制入口。chamber-life.mjs 与 FocusUp 共用 shotAt 状态，绘制代码独立。调整事件与空间时同步检查 timeline、emission、sections、guide、probes 和独立窗口。不得依赖已移除的 #steps、#nsTime。新增 qa/unified.py 覆盖实际浏览器操作，另用 webgl2 参数验证软件 WebGL。qa/display.py 验证图层和几何稳定性。

打靶说明改为右端的圆圈 i。不要在时间轴下恢复固定说明行。study/shot-info.mjs 管理 #shotAbout、#shotInfo 和共用的 .guideText。改动后在腔体检查文献链接，在 FocusUp 检查时间轴依据，再用键盘打开、退出，核对原位置、焦点和采样门。前端示例见 kit/examples.mjs 的 shot，完整需求索引见 [逐项验收](ACCEPTANCE.md)。

### 从 7.0 接管

1. 旧 euv-run/1、euv-model/1 及仿真工况 5.2.0 继续可读。新能力均为扩展字段。严格拒绝未知字段的旧模型需允许 timeNs 或在适配器删除该字段并只返回标量。设备端没有标定时只用原信号回读，禁止把电压或任意灰度当成已定标物理量。
2. 不再往 header 下插入占高记录条。工作台入口是 study/data-link.mjs。主视图和独立机位共用 time-scene → observed，量测与放大窗共用 fusion。处理新类型时，先写协议校验和独立数值测试，再按 docs/FRONTEND.md 增加可运行示例。
3. 旧记录 fixture-12 保留，当前样例 ID 为 fixture-84-12 和 midnight-84-24。修改生成器时更换 ID 并同步命令、样例及断言。新样例用 node connect/fixture.mjs 生成。不要覆写真实数据或自动清空 IndexedDB。
4. 从新目录运行 npm ci、npm test、npm run build 和 npm run qa:desktop。最后一项需要 Python Playwright 以及 Chromium，可用 CHROMIUM 指定浏览器。qa/fusion.py 覆盖校正时间、收藏跨刷新恢复、错配响应、CSV、三个独立机位和三种仪表。qa/gateway.py 通过进程间 HTTP 转发，不接触设备。
5. 文档跟踪已扩展至时间窗、对比和空间层。对用户交付时保留 docs/guide-lock.json、完整模板、fixtures、测试、协议和设计书。外部求解服务、采集时钟和执行器联锁独立验收。

### 后续改动与文档的同版本交付

| 改动对象 | 必须一起复核并更新 |
| --- | --- |
| study 下的页面、组件、交互，kit 下的模板或构建入口 | docs/FRONTEND.md，相关示例与 qa/kit.py |
| 样式、设计变量、导航、共用原语和模板 | DESIGN.md 与前端指南，组件库可运行示例 |
| connect、数据界面、采集存储、工况坐标与记录字段 | docs/DATA_CONNECT.md，样例与协议测试 |
| src 下的模型、输入输出、诊断和参考条件 | docs/PHYSICS.md，回放与误差记录 |
| 项目规则、构建、版本或本地启动方式 | 本指南、README.md 和相关命令 |

tools/guides.mjs 追踪实现、文档和版本指纹，能识别新文件、修改、移除。npm run guides:check 报告过期项。先更新受影响章节，包括用户操作路径、接口约束、回退和测试，再执行 npm run guides:sync。命令会更新 docs/guide-lock.json 与 docs/GUIDE_STATUS.md。若应更新的指南仍是上一版内容，同步会拒绝。仅为内部修正且用户路径不变时，在相应指南记录本次兼容性核对、受影响部件和验证方法。

重新运行 npm test、npm run build、npm run qa:desktop 及相关场景回归。新增功能影响设计书时，更新 docs/render.py 和对应图，执行渲染并检查页底留白。重新生成完整源码包，检查离线入口、示例、指南、指纹、组件下载和 PDF。校验工具只能发现文件级漂移，无法确认文字是否准确。最终按说明亲自跑一次主要路径。不要只改指纹或复制过时的说明。

## 历史契约与兼容说明

## 先确认基线

1. 读 PRODUCT.md、PLAN.md、docs/PHYSICS.md、docs/SOURCES.md 与 test/。把当前工作树视为用户资产，保留未提交编辑。用 node --version、npm --version 和 git status（若有仓库）记录环境。
2. 运行 npm ci、npm test、npm run build。以 docs/PHYSICS.md 的对照表为手算参照。任何非零退出均先定位。对浮点结果用容差，不能改黄金值来掩盖偏差。
3. UI 中分别验证默认、水平指向 +100 µrad、种子 0、IF 孔径 0、扫描速度翻倍、恢复基准。JSON 回放后重算输出。检查传感器的符号和尺度。没有现场数据时，报告为一致性验证。

## 数据契约

- src/model.mjs 的 specs 是输入主表。每行按 [显示名, 工程单位, 最小值, 最大值, UI 步长, 默认值] 排列。运行时保留数值精度。stages 是参数的唯一分组和顺序。所有百分数输入用百分制，输出率用 0 到 1。对外值必须在 src/records.mjs 的 units 中登记。
- simulate(p) 是无时钟、无随机数的前向纯函数。输入需覆盖全部键且为范围内有限数值。先 validate，成功再替换当前工况。不得在绘图函数反填输出。负数只允许用于有方向的位置、角度和离焦等量。
- snapshot(p) 返回 {version, model, inputs, inputUnits, output, outputUnits}。模型版本不兼容时明确拒绝，升级需提供迁移或并行版本。parseFile 只接收经校验的 inputs，永远忽略文件中的旧输出。CSV 按 section、key、value、unit 输出，使用 UTF-8 BOM。
- 对接无界面批处理可从项目根运行下例。不要从 HTML 抓数，也不要依赖第三方云接口。

```js
import {simulate,defaults} from './src/model.mjs'
import {snapshot,parseFile} from './src/records.mjs'
const record = snapshot({...defaults, x:100})
const p = parseFile(JSON.stringify(record))
console.log(simulate(p).ifW)
```

## 开发约束

- 增加参数同时改规格表、分组、边界校验、物理节点、可视反馈、单位、文档和测试。按功率参考面维护依赖方向。下游 NA、掩模或扫描速度不得改变源功率。动画时钟不进入物理计算。
- 相机模型在 src/diagnostics.mjs。输入坐标 x 向右、y 向上。图像行号向下。像元中心采样，横向视场决定等比例纵向视场。IF 翻转仅发生在计算层。伪色与十字线只在展示层添加，不写入积分。
- 几何布局坐标与物理平面分离。src/optics.mjs 定义椭球面和标称光路。改变焦点需重跑反射定律测试。修改镜面序列须同步反射次数和剂量测试。
- 新数据必须记录精确来源、页码或图表、波长、脉宽、带宽、立体角、取样面、光路损耗与误差。文献峰值不能替代量产平均值。新标定需使用独立验证集，给出功率和质心残差，保留原工况的可重放版本。
- 优先替换四处经验响应，依次为实测放大传递曲线、锡靶展开与倾角、带内 CE 和角分布、IF 到晶圆的透过与瞳分布。无实测数据时保留显式近似并标注适用域。
- 不保存外部账户信息，不读设备控制接口。交付说明应列出代码改动、数据溯源、重放结果、测试环境与未验证风险。

## 文件和复现

完整命令、离线入口与控制说明见根目录 README.md。运行时从 src/model.mjs 到 study/workbench.mjs，参数校验通过后才向 study/lab.mjs 和 study/plots.mjs 分发结果。study/assembly.mjs 按功能组织几何、光学面与污染分区。study/lab.mjs 用按需渲染，启用慢放才连续绘制。尺寸变化必须重算标签投影。浏览器检查见 QA.md。

示例脚本的可复制执行形式如下。

```sh
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {parseFile} from './src/records.mjs'; import {simulate} from './src/model.mjs'; console.log(simulate(parseFile(readFileSync('examples/pointing.json','utf8'))).ifW)"
```

预期约为 139.18808 W。若只需要模型，Node 内置模块即可运行上述命令和 npm test。重新构建图形版才需要 npm ci。


## 指向回归规范

- 仅在 src/model.mjs 定义等效焦距和角度单位转换。x、y 保留原始光束偏角单位 µrad，UI 采用独立常驻控件，物理分组仍属 BTS / FFA。主光指令与共路折镜相互独立。预光残差相对跟踪后的锡滴。
- src/pointing.mjs 的 comparePointing 用同一工况把 x、y 置零再算一次。主表差值为当前值减对照值。光靶重叠与 CE 用百分点，功率与剂量保留物理量纲。五个结构视图、集光参数组、全部指标和模块综合对照采用整机默认值。
- study/aim.mjs 的靶面图使用正 X 向右、正 Y 向上。三维显示沿 +X 传播，平面正水平对应场景 −Z，平面正垂直对应场景 +Y。橙色 1/e² 圈与锡靶在同一可视比例下绘制。角度和光斑大小作视觉放大，不能按场景像素测量光学处方。
- 测试覆盖 mouse/pointer 两轴拖动、方向键、Home、数值越界回退、预设恢复、非零靶心对准、不同扫描速度下的对照，以及模块切换保持角度。版本 3.0.0 重算旧 JSON，输入变更见下文。

## 2.0.0 引入并沿用的架构契约

- 新增 ppSeed、g1–g4、tip、expand、aperture、ppX、ppY、trigger。移除 pp。transport 表示净孔以外的透过率，归到传输组。旧版 23 项输入单独验证后，按基准链反求 ppSeed。版本、输入缺失或越界必须报错。不得读旧 output 代替重算。未标定的输出适用于趋势比较。
- src/interaction.mjs 负责归一化冲量、靶片运动、椭圆积分。src/model.mjs 在计算到靶能量之后调用它，再回算轴向离焦和光斑。每个输出都要同步 src/records.mjs。x 和 y 是主光指令，tip 是共路镜面机械角。对靶先扣 walk，只有机械角乘反射系数 2。指向盘横轴相对共路中心，相机保持标称原点。
- study/sections.mjs 负责两个独立光机剖面和单发时序三维对象。腔体继续使用 assembly.mjs。study/guide.mjs 把三维锚点、输出、参数键和 S 编号关联。视图 7–10 只共享一个工况。phase 是展示状态，不应进入 simulate 或 JSON。动态相机方向和相机缩放不能改变指标。场景的布局距离与计量平面分开维护。
- test/interaction.test.mjs 独立验证功放因果、光学倍率、时序抵消、旋转对称、椭圆积分、预光归零与输入迁移。例组 baseline、pointing、recoil、mirror、timing、amplifier 分别对应默认、主光偏转、预光偏心、共路折镜、触发残差和功放变化。用 parseFile 导入后逐字段核验。qa/structure.py 直接读取打包 HTML 并用 Playwright set_content 测试四个结构视图，qa/browser.py 通过 HTTP 检查全机。

## 3.0.0 靶形、污染和显示契约

- 入口仍为 simulate(p)。38 个输入，96 个输出。parseFile 对 2.0.0 的 33 个键严格校验，补回 hours、capture、clean、film、bias 的缺省值。1.0.0 单独换算 pp。只移植输入，所有结果按新模型重算。不要将旧数据的 IF 输出作为新版回归值。基准变化详见 PHYSICS.md 第六节。
- src/evolution.mjs 的 morphology 输入滴径 µm、初始径向速度 m/s、时间 µs。注意两种毛细时间的归一化。每一时刻检验主体、液环、液丝和碎滴的质量分数和为 1。薄片等效厚度只包含主体。发光响应继续使用投影积分，禁止把碎滴质量分数直接当作到镜率。
- contamination 由主光截获能量 J、碎滴比例与滴流计算沉积代理。sector 在局部夹断负膜厚，再平均每区的透过率。cleanIF 与 cleanDose 保留当前输入，只有锡膜被清零。history 固定当前输入采样，默认 49 点。CSV 的 reflectance_ratio 是 0 到 1 的有效绝对反射率。显示的相对洁净保留率为 retention。时长为零时趋势 CSV 演示未来 24 h。
- study/readings.mjs 与 study/sections.mjs 共享形态函数。阶段 phase 只改变三维、标注和下方靶形读数。报告、导出、相机均在主光到达时求值。角度 θ 的方向与 collectorPoint 一致。view=11 单独显示无光照的镜面损失图，避免相机与照明改变数值编码。
- src/diagnostics.mjs 中激光与等离子体视场为 720 µm，阴影视场为 480 µm，IF 为 8 mm。液丝与碎滴在阴影图上作示意，固定纹理不参与求解。图像裁切与实际失靶需分别判断。
- examples/aged、cleaned、fragment 是 48 h 无清洗、48 h 有清洗和边缘碎滴工况。分别确认 IF 输出 116.85、195.89、119.19 W。运行 npm test 及三套 qa/ 脚本。未来若引入校准值，需随数据登记来源、波长、时间与角度参考系、有效范围、误差与替换的假设。

## 复验与设计书

运行 node qa/replay.mjs 逐个检查 examples 下的 JSON、CSV 与当前代码。采用浮点容差，以容纳不同平台的数学库微小误差。若输入结构或物理模型有意变化，先解释原因、保留对比，并独立验证，再同步修订样例。
在项目根目录使用已安装 Playwright 的 Python 运行 python docs/render.py 可生成 Design.html 与 EUV-Lab-Design.pdf。CHROMIUM 可指定浏览器。运行前用三套界面回归脚本生成截图，将对应文件从 scratch/ 复制到 docs/figures/。设计书中的算例文字应与对应版本逐项核对。渲染脚本会列出各页正文与页脚之间的像素间距，出现负值时应调整版式。

## 3.1.0 校验层

src/validation.mjs 和 study/validation.mjs 负责物理核算与独立试算。38 个工况输入和 96 个输出保持不变。3.0.0 工况按相同字段校验后重算。独立试算不写回主工况和工况 JSON。只有“当前预算”的上半部分跟随实际输入，历史对比和初速扫描锚定归档基准。若后续修改默认值，先将归档常数与新版本分离，避免重写历史。
执行 node qa/validation.mjs、node qa/replay.mjs、npm test、npm run build 和 docs/QA.md 中的四套网页回归。随后按需运行 python docs/validate_report.py 与 python docs/render.py，复验 PDF 页边距和图表。不要用 IF 单点强制拟合 CE 与集光效率。

## 4.0.0 腔内落点与稀化

- 4.0 有 45 个输入、152 个输出。先读 PHYSICS.md 第八节。新增 ppRadius、rp、rpMJ、rpLead、rpX、rpY、rpWaist。rp 只接受数值 0 或 1。rpLead 为 RP 领先 MP 的纳秒数。若不满足 0 < rpLead < delay × 1000，rpValid 为 0，抑制稀化并给出提示。独立于 CO₂ 增益链。v1.0、v2.0、v3.0、v3.1 工况仅迁移各自完整的历史输入，预光 80 µm，RP 关闭。
- src/interaction.mjs 算 PP 归一压力和靶运动。src/pulses.mjs 依次提供 prepare、cloudAt、couple。保留 cold 几何口径 overlap 和 captured，实际用于 CE 的 coupling 为 coldCoupling + cloudCoupling。光源位置由同一积分求矩。密度单位 kg/m³，cloudMass 与 residual 是全滴质量分数，两者之和为 sheet。污染模型中只加可分散的一份云。时序无效时忽略 RP 几何字段，ppInside、mpInside、rpInside 表示轴线和有限材料的几何关系，解释平面交点前确认靶已展开。
- src/pointing.mjs 的 centerBeam、aimState 共用三个指令坐标系。PP 归零保留共路走移和触发误差，RP 归零保留相对标称下落位置的偏差，MP 归零保留共路走移。不可把 PP 或 RP 的指令值直接当作相对锡靶的残差。模拟器不回写自动校正，超行程返回 null。
- study/workbench.mjs 的阶段条把等距 UI 刻度映射到 phase 0、1、2、2.5、2.85、3、4。未开启 RP 时省去两个小数阶段。三维、标注和质量曲线必须用 phaseTime 取同一时刻。study/pulses.mjs 负责整发链路与单项对照。界面测试用 qa/pulses.py。入口 #chamber 为预光向右偏 60 µm 并启用稀化的演示，根地址默认不启用稀化。
- 重点回放 examples/rarefaction、tilted_rp、rp_offset。与 baseline 和 recoil 交叉比较，不能用旧版 CE 或供应商产品功率强制拟合。改积分时独立检查质量、二维矩、同向与反向偏移、失靶和能量边界。设计书新增三张截图由 qa/pulses.py 输出至 scratch，脚本引用文件名见 docs/render.py。验证报告为历史复核，未包含 4.0 稀化实验。

## 5.0.0 分时光源

- 本版 51 个输入、184 个标量输出。升级解析在 src/records.mjs，旧版只接收完整输入并重算。resolved 只能为 0 或 1，其他五项见 plasmaKeys。模型默认快速路径，`#plasma` 载入三脉冲分时示例。选择视图和选择工况语义不同。
- `simulate(p)` 固定计算两种 CE，激活项写入 ce、sourceSigma、acceptance。下游只能使用这三项，不得二次折算 Q、CE 或立体角。meanCharge 和 peakNe 属于带内峰时刻，meanTe 为发射加权量。详见 PHYSICS.md 第九节。
- `trace(p,r)` 按输出对象缓存。不要原地修改工况或混搭输出。时序帧只从同一快照读取。前端 phase 在 5–6 代表独立的 ns 窗口，不能修改 PP、RP、MP 的物理间隔。入射方向为三维 +X，横向 X、Y 映射到 −Z、+Y。迎光轴与反冲轴相反。
- `src/spectroscopy.mjs` 只使用主光和靶径边界构造独立扫描。论文所报 IF 仅用于比较。S42 的取点脚本、源文件和许可在 qa/spectroscopy.py、src/torretti.json、THIRD-PARTY.txt。禁止根据 IF 区间制造逐点测量值。优先收集同工况光斑口径、时域波形、靶质量、反射主光与分角辐射数据。
- 运行 npm test、node qa/replay.mjs、node qa/validation.mjs、npm run build 和 python qa/plasma.py。回放 15 组示例。扫描与传感器的字段顺序更新时同步核对 CSV 表头、单位、下载和复读。

在项目根目录执行以下命令即可无界面读取单发数据。

```sh
node --input-type=module <<'JS'
import {readFileSync} from 'node:fs'
import {parseFile} from './src/records.mjs'
import {simulate} from './src/model.mjs'
import {trace} from './src/plasma.mjs'
const p=parseFile(readFileSync('examples/plasma.json','utf8'))
const r=simulate(p), d=trace(p,r)
console.log(r.ifW, d.frames[d.peakIndex])
JS
```

## 5.1.0　FocusUp

- 61 项输入、211 个标量输出、16 对回放文件。入口 `preview/EUV-Lab-FocusUp.html` 默认打开对焦示例。通用预览 `preview/index.html` 默认双脉冲。两者由 build.mjs 同次生成，禁止手改产物。HTML 自导出根据构建时的模板和脚本原文组装，须与独立文件逐字节相等。用户工况单独由 JSON 保存。
- 阅读 PHYSICS.md 第十节。src/focus.mjs 定义束宽、瑞利长度、主光线、靶面和指令间的转换。src/focus-scan.mjs 从同一快照出发逐点调用 simulate。横向分支的控制量分别是束腰横移和准直入瞳平移，互不替代。传输视图的 z 是束腰指令，FocusUp 的 s 是靶心减束腰，defocus 保留旧符号。
- `ppZ`、`rpZ` 是相对于设计参考的束腰轴向偏移，`ppM2`、`rpM2` 为 M²。每路有 `HX`、`HY` 两个入瞳输入。v5.0.0 必须完整包含旧 51 键。迁移后入瞳为零，PP 与 RP 的 M² 默认 1.4，旧光斑半径作为束腰半径。由于实际 RP 位置计入推进，旧工况迁移可以出现小量变化。
- study/focus-scene.mjs 共用 describe() 的数值。总览轴向压缩，微距与靶面正视等比例。study/compat.mjs 在无 WebGL 2 时投影同一场景图，轮廓采用凸包。study/focus-readings.mjs 的读图对照使用独立参数，不能把图 3a 的条件写回模型。
- 运行 npm test、node qa/replay.mjs、node qa/validation.mjs、npm run build 和 `CHROMIUM=/usr/bin/chromium python qa/focus.py`。UI 改动后复跑旧浏览器回归。更新 docs/figures 下同名图片并用 `CHROMIUM=/usr/bin/chromium python docs/render.py` 输出设计书，检查分页余量。

```js
import {simulate} from './src/model.mjs'
import {focusExample,scanFocus} from './src/focus-scan.mjs'
const p = focusExample()
const r = simulate(p)
console.table(scanFocus(p, r, 'mp').map(({s, zr, w, hx, dx, ce, ifW}) =>
  ({s, zr, w, hx, dx, ce, ifW})))
```

## 5.1　相机更新

- `study/camera.mjs` 只负责正交相机的观察中心、姿态和手势。`study/axis-dock.mjs` 处理轴向按钮、角度输入和键盘。`lab.resetView()` 仅恢复当前三维视角，保留所选模块、脉冲时刻、参数和物理结果。分时镜头沿用 targetCamera=4。不要在相机事件中写模型参数。
- 相机从物理轴的正端或负端看向观察中心。物理 X、Y、Z 分别映射到场景 −Z、+Y、+X。俯视和仰视令传播方向水平，避免光路超出视野。正向旋转用物理坐标的右手定则，同时旋转相机位置向量和屏幕上向量。平移改变旋转中心。选择“自由”后角度按钮沿视线滚转。
- 在画布上，方向键每次 5°，Shift 加方向键每次 15°，Home 还原视角。右侧瞄准盘上的 Home 仍仅清零对应激光横移。窄屏轴向工具随视口移至显示模式旁，进入全屏后回到三维场景内。
- `node --test test/camera.test.mjs` 核对基向量、正负极与整圈旋转。`CHROMIUM=/usr/bin/chromium python qa/camera.py` 用离线构建在两种渲染器上测试。用 `--renderer canvas2d` 快速复验交互。

## 锁靶、体场与量测扩展

输入、主模型与工况序列化沿用 5.1.0。阅读 PHYSICS.md 第十一节。改动空间模型不能在主光源预算上再乘一遍吸收率或 CE。WebGL 与 Canvas 降级使用同一体场。先跑 npm ci、npm test、npm run build，再跑 node qa/replay.mjs 和 node qa/validation.mjs。浏览器命令见 QA.md。

- study/lab.mjs 的 lockTarget 和 study/focus-scene.mjs 处理靶心。#fuScene 的 tracking、pivot、target、pixelsPerUm、compression 是断网测试接口。世界坐标到场景坐标有置换，禁止用屏幕中心代替物理靶心。
- src/plume.mjs 输出空间权重，study/plume-volume.mjs 在光锡交互和等离子体演化共用。src/metrology.mjs 在物理坐标系计算相机和方向探测。study/port-map.mjs、sensor-image.mjs、metrology.mjs 负责视线图、图像、交互和导出。build.mjs 内联样式、图形库和资料。更新源文件后应重建两份 HTML。
- 新布置要有独立来源、机型号或实验条件、角度参考轴和未核定字段。补入实机数据前需要入瞳坐标、遮挡、绝对方位、标定矩阵、响应与门时、波段及工况。不应从专利投影图量尺填数。光学端口、探测器芯片和 IF 不能当作同一参考面。
- 量测窗口作用于当前工况，关闭时保留指向。“撤销调参”还原打开时的六项指向。导出仅为当前图像或同一布置的各探头波形。重放需要单独保存 JSON 和所选布置、时刻、视场。

## 5.2　光路联动与双 SCAM

本节覆盖上文关于 5.1 的版本和坐标约定。先读 PHYSICS.md 第 12 节。新工作台用 src/model.mjs 的 workbenchDefaults，link=2、sync=1。defaults 保留旧支路计算基准。旧 JSON 以 link=0、sync=0 回放，5.2 文件以腔体坐标保存。使用 src/records.mjs 的 parseFile 和导出函数进行转换，不能把导出的 inputs 直接传给 simulate。内部 x、ppX、rpX、mpHX 等水平量对应用户 Y，内部 y、ppY、rpY、mpHY 等向上量对应用户 −X。以 src/controls.mjs 的转换为准。

- 修改指向时同步检查 src/pointing.mjs 的命令映射、src/focus.mjs 的光学分支、src/pulses.mjs 的靶心与稀化、src/model.mjs 的能量分配。link=2 只能从总能量划拨一次。改延时要核对 spacing 的两种距离和飞行位移。
- src/dual-scam.mjs 从模拟像素测量，study/dual-scam.mjs 同时服务于 FocusUp 第四个面板、放大窗口和腔内量测。新增影响遮光的参数须更新缓存键。不能用真实法向填补退化的像面估计。
- study/camera.mjs 区分屏幕自由旋转、约束轴拖动和端面滚转。保留锁靶及正反方向用例。改动后执行 QA.md 末节命令。17 个算例含 examples/linked_52.json 和同名 CSV。

## 5.3　时间轴、纯净模式与 +Y

应用版本 5.3.0，输入输出工况协议仍为 5.2.0。三份 HTML 都从同一工作台构建。预览用 #timeline，单文件 preview/EUV-Lab-Timeline.html 直接进入三脉冲时间轴，preview/EUV-Lab-FocusUp.html 保留原来的束腰入口。

- src/timeline.mjs 是唯一的时间映射与事件约定。先看 PHYSICS.md 第 13 节。src/sequence-scam.mjs 组装曝光门，study/time-scene.mjs 负责扁球、环缘、云和体场，study/timeline.mjs 控制播放和两幅同步图。切勿在拖动时用帧间增量更新物理量，切勿从播放进度改写 delay。切换设置需重建同一工况的时钟。#timeDeck 和两幅画布暴露物理时间供自动化核对。
- study/lab.mjs 在绘制期间按 before、inside、euv 临时过滤对象，随后恢复原有可见性。5.5 起纯净模式还显示当前靶态与可选观测辅助。局部视图只画对应区域，检查跨段组合请到全系统。新物件必须区分机械部件、光路和标注。进入纯净时默认 010，退出后恢复原筛选。
- study/camera.mjs 的 +Y 预设以沿 +Y 观察为准，相机位于 −Y，屏幕右侧为 +Z，上方为 −X。study/axis-dock.mjs 同时打开剖壳。保持右手系与绕轴符号。测试 dataset.direction 为相机位置方向，dataset.right 是屏幕右向。
- 运行 npm test、npm run build、node qa/replay.mjs、node qa/validation.mjs 和 python qa/timeline.py。后者支持可选附加参数 canvas2d 或 webgl2。保留既有相机、锁靶、联动、量测和显示层断网回归。

## 5.4　主界面量测

应用 5.4.0，工况格式 5.2.0。63 项输入、220 项输出，17 组回放。使用 Node.js 22 或 24。执行 npm ci、npm test、npm run build、node qa/replay.mjs、node qa/validation.mjs。已构建的 preview/ 四个 HTML 可以直接离线打开。用 npm run dev 后访问 /#live 可直接进入同束双峰示例的 EUV 峰。

1. 从 src/timeline.mjs 取得 shotAt。src/metrology.mjs 的 sourceCurve 使用当前工况的回向 2π 单发能量。src/live-diagnostics.mjs 统一管理时标、PCAM 运动参考、EPD 通道、瞬时强度和 CSV。不可再给内核 MW/sr 乘一次 1000。主屏以 kW/sr 显示，旧仪器 CSV 保持 MW/sr。
2. study/workbench.mjs 的 panel=5 为首页与腔体默认量测页。它没有对应的报告页，应回退至报告 1。时间轴与首页复用 study/timeline.mjs 和 study/dock.mjs。主屏“仪器详情”传入当前通道、波段和取时函数。独立导航入口仍使用论文方案及整发门。时间轴与独立门控对照前先统一原点和取景。
3. study/probes.mjs 在同一 Three.js 场景建立可拾取探头，用源到探头的方向 n。求解坐标到场景的变换为 (z,y,−x)，到用户坐标为 (−y,x,z)。旋转后重新投影标签，图形避让不改变实际计算方向。禁止将视口半径解释成真实安装距离。关闭探头、纯净模式和隐藏标注是不同操作。
4. 运行 CHROMIUM=/usr/bin/chromium python qa/live.py 及 qa/timeline.py、qa/metrology.py、qa/layers.py。生成资料用 CHROMIUM=/usr/bin/chromium python docs/render.py。检查每页正文与页脚间距、数值表、截图和文献。验证本地工况与 5.4 输出前先看 PHYSICS.md 第 14 节。

## 5.5　图层与观测辅助

入口、构建、工况协议、量测计算沿用上节。新交互位于 study/layers.mjs、study/layers.css 和 study/workbench.html。以图层面板的三个光路选择和总开关为可见性状态源。进入 pure 暂存原状态，设为 010，重复点击不重置，退出恢复。视线、编号和通道屏蔽集合独立于光路筛选，切换镜头或显示模式时保留。全部关闭后切换 4/6 路 EPD 仍应全关。

study/probes.mjs 从 src/metrology.mjs 读取通道方向。用靶点和方向向量分别投影，束腰全景应用同一轴向压缩。沿视线看过去时，点投影用圆环表示。虚线、引线、编号分开画。机身只在相应的结构和半透明视图中参与渲染与拾取。显示开关不得改写主屏方案、时间、波形或相机图像。

新增场景对象要区分硬件、光线和物质。study/lab.mjs 在绘制期间屏蔽对象，在 finally 中复原。锡滴、锡片、稀化云和等离子体由时刻决定，不能随光路一起隐藏。保持 study/sections.mjs、study/focus-scene.mjs、study/time-scene.mjs 的物质标记和光路分组一致。纯净和极简模式下 #space 的 data-paths、data-matter、data-probe-bodies 记录屏蔽后的场景状态，便于回归。它们不是测量值。

按 5.4 的步骤构建和复验，新增 python qa/display.py。测试须在项目根目录运行。脚本从 CHROMIUM 环境变量读取可执行文件路径，未提供时使用 Playwright 的默认浏览器。布局验收还需观察面板打开时能否持续看到整幅场景和通道编号。

## 5.6　相机视角接手入口

从 preview/EUV-Lab-Metrology.html 或 /#live 打开。构建流程、5.2 工况协议与 5.5 光路过滤保持不变。先读 PHYSICS.md 第 15 节与 SOURCES.md 的 S46、S57、S72。

- src/observation.mjs 按通道读取已有量测基向量。SCAM 使用 study/timeline.mjs 中本次曝光的 pair，PCAM 使用 src/live-diagnostics.mjs 的 span 和 src/metrology.mjs 的 focalPoint。切勿用三维靶心代替固定 PF。所有旋转只改变观察者，不能更改仪器几何、曝光或能量积分。
- study/workbench.mjs 将主视图编号和下方图像交给 study/observation.mjs。静态镜头首次进入时用 setLens(3) 暂时进入等比例时间轴。首次保存视角，跨通道不重复保存。静态双 SCAM 面板对应 MP 边界。离开 FocusUp 时清除观察状态和绘制钩子。
- study/lab.mjs 的 saveView 和 restoreView 管理缩放、镜头比例、姿态、轨道约束与跟踪。自由相机恢复物理位置，锁靶相机重新对准当前时刻靶心。旋转观察面后用“对正”回到机位，Esc 优先关闭弹窗和浮层，其后退出观察视角，最后退出展开模式。
- study/observation.mjs 按每帧四角投影构建仿射变换。叠图复用 SCAM 未加标尺的源画布与 PCAM 未加注记的像素数据。反向取点排除 object-fit 留白。观察面侧立时禁止退化矩阵求逆。视线正对屏幕时 study/probes.mjs 将其投影为圆环。
- 运行 npm test、npm run build、node qa/replay.mjs 和 node qa/validation.mjs。设置 CHROMIUM 后运行 python qa/observation.py，另运行 qa/live.py、qa/timeline.py、qa/display.py 及相机、锁靶和量测回归。测试时保持 preview 内容不变，以免下载的内嵌 HTML 与磁盘上新构建的文件版本不同。

## 5.7　接手入口

从项目根目录操作。Node 24 与 npm 11 的依赖由 package-lock.json 固定。交付包内不含 node_modules。首次开发运行 npm ci。已有离线 HTML 可直接打开。工作台版本 5.7.0，单工况协议沿用 5.2.0。请先看 PHYSICS 第 16 节和 SOURCES 的 S46、S48、S57、S60。

- src/epd.mjs 只读取已有 profile、plumeSamples 和观测基。receiver 使用直径 D、距离 L（mm）与 PF 物方视场直径 field（µm）。receive 返回视场内权重、小圈和近侧的未条件化权重、整锥 W、接收 W 及可选空间节点。分区占比要除以 fraction，零信号不显示百分比。原始 kW/sr 接口和 CSV 保留。
- study/observation.mjs 持有首次进入前的镜头快照，study/epd.mjs 负责投影、分区、几何设置、当前分箱和接收 CSV。study/dock.mjs 的编号按钮和原有波形拖动分开处理。时间源为 study/timeline.mjs。EPD 自由游标使用相对 MP 时间，事件锚点保持原约定。
- build.mjs 把 study/epd-worker.mjs 打进 HTML。后台按相同输入重算分箱，主线程只同步算当前帧。工况、方案、通道或孔径变化均作废旧任务。禁用 Worker 时按分箱让出主线程，不生成假数据。不要直接编辑 preview 中的文件。
- src/chain.mjs 负责参考面、差额、单参试验与 CSV。src/experiment.mjs 通过 snapshot 和 parseFile 处理 EUV-Lab-AB/1。A 与 B 使用外部坐标。可选 epd 包括 id、layout、dt（相对 MP 的 ns）、diameter、distance、field。先完整校验两组输入与 EPD，再重算并更新页面。忽略文件中旧的求解输出。普通工况与 17 组历史示例不升级。A/B 不保存自由旋转角、分区高亮、图层或播放速率。
- study/chain.mjs 复用工况应用、参数定位与已有对话框。新参数试验应提供有界且可逆的改动。不要让接收参数影响源端能量，不要把 CE 乘以第二次光靶耦合。保持中间焦点、晶圆功率与剂量三种量纲分离。

在项目根目录检查。以下 Chromium 路径是本次 Linux 环境的实际位置，本地可换成已安装的可执行文件。Python 环境需要 Playwright。仅生成设计书需要中文字体及 docs/figures 中随附的界面截图。

```bash
# 运行用户为项目目录的普通用户，本次云环境为 agent
# 按锁文件安装开发依赖，已安装时可以跳过
npm ci
# 运行模型测试
npm test
# 重建四个 HTML 入口
npm run build
# 复验历史工况
node qa/replay.mjs
# 复验物理对照数据
node qa/validation.mjs
# 为后续测试选择 Chromium
export CHROMIUM=/usr/bin/chromium
# 复验接收器与整发导出
python qa/epd.py
# 复验全链对照、单参试验与往返载入
python qa/chain.py
# 检查相机与时间轴共用的入口
python qa/observation.py
# 检查四路及六路方向强度
python qa/live.py
# 重排设计书并检查页脚留白
python docs/render.py
```

发布时比较正常下载与 preview 中的字节，检查 ZIP 校验和及文件清单。浏览器测试选择 canvas2d 或 webgl2 作为可选位置参数可以单跑一种渲染器。断网测试不依赖厂商数据或外部服务。

## 5.8　量测窗口接管

- 入口在 study/workbench.mjs。study/inspector.mjs 暂停回放，复用原生 dialog 和 movie.go。持有同一时间游标。只把活动页挂到 DOM，其他页保留缩放和参考，关闭时断开 ResizeObserver。页签切换不能让两个相机组件的同名控件同时挂载。
- study/imager.mjs 读取 movie.pair、displayMeter.current、缩略图的 _source 与 _radiance。十字线、比例尺和长短轴在视图层重绘。检查原图行列、v 向上、物方水平视场和坐标原点。数字放大不能重新求矩或把像素解释为绝对光子数。
- study/scope.mjs 从 src/live-diagnostics.mjs 的同一分时解读取分箱与曲线。表格索引从 1 开始，内部数组从 0 开始。布局改变时，触发现有 liveLayout 的 change 以同步三维。导出路径保留原 liveCSV。方向强度、源功率、接收功率分别使用 kW/sr、kW、W。
- study/metrology.mjs 管独立仪器详情。study/focus-readings.mjs 的 bindScan 只消费一次 series，滑动不改主参数。应用和手动输入共用 focusInput 的范围检查。所有界面变更从 study/ 和 build.mjs 构建。无需改变模型或工况版本。
- qa/inspector.py 从 preview 读取离线 HTML。需本机已有 Playwright 和可用 Chromium。CHROMIUM 可指向浏览器可执行文件。使用与上节相同的环境，在项目根目录执行以下检查。

```bash
# 运行用户为项目目录的普通用户
# 重新打包独立网页
npm run build
# 验证 2D 和 WebGL 两种渲染路径及导出文件
python qa/inspector.py
```

核对 scratch/inspector-camera.png、scratch/inspector-epd.png、scratch/inspector-scan.png 后再更新 docs/figures 中同名文件。设计书引用真实界面截图。模型和相机几何约束见 PHYSICS.md 与 SOURCES.md。

## 5.9　独立窗口和共用三维视图

从 `study/workbench.mjs` 的 `desk=windows(...)` 和 `displayMeter` 开始。主时间轴只采样一次，`study/dock.mjs` 完成当前帧后通知窗口。非时间轴视图有窗口时也要刷新量测。避免在每个浮窗重新创建模型、场景或相机。

- `study/windows.mjs` 管理每类一个实例、焦点、指针捕获、八向缩放、停靠和临时分屏。`link` 复用主视图，暂时隐藏其他实例。`exitLink` 删除临时实例并恢复原布局。全屏详情通过 `study/inspector.mjs` 传入当前通道、倍率、平移、波形选择和返回函数。常规布局保存只取 `view()`，`view(true)` 仅作本次联看的内存快照。
- `study/imager.mjs` 和 `study/scope.mjs` 在详情和窗口内复用。独立窗口 ID 要加前缀，在所属根节点内查询按键。组件移除时调用 dispose 解除尺寸观察。窗口尺寸样式在 `study/windows.css`，由 `build.mjs` 内嵌。
- `study/window-layout.mjs` 只算几何与校验输入。侧栏不足时暂落到底部，恢复可用宽度后回到原位。布局 JSON 版本 1，最多三个唯一窗口，每侧最多一个。位置为工作区 CSS 像素，底部宽度按可用空间和权重分配。导入只取已知字段，验证失败保留当前状态。
- `study/window-menu.mjs` 在同源 localStorage 的 `EUVLab.measure.layout.v1` 下存 current 和最多 30 项 named。导出的是一个布局，导入后可另存。离线 HTML 的存储隔离依浏览器和路径而异。禁用存储时仍可当页使用和导入导出。工况协议、几何布置、采样和传感器精度不在布局文件内。
- 运行 Node 测试和构建，再用配置了 Chromium 的 Python Playwright 执行 `qa/windows.py` 与 `qa/inspector.py`。检查拖拽后窗口边界、帧时刻、读数、退出分屏、恢复布局。时间轴和光路的回归入口仍见上一节。

## 6.0　独立三维机位

`study/workbench.mjs` 把 readScene、mainView、restoreMain 绑定到当前工况、movie.state、movie.pair 和图层。量测更新经原 displayMeter 通知，主场景 onframe 补充图层和相机变化。不要为每个机位再运行一次物理模型或创建单独的仿真时钟。

- `study/view-renderer.mjs` 为全部附加窗口延迟创建一套共用的 timeScene、离屏绘制表面和渲染器。按相机分别绘制，WebGL 使用视口和裁剪区，兼容模式复用 compatibleRenderer。每个窗口有独立的可见 Canvas。临时图层在每次绘制结束时恢复。正交物方变换为 (z,y,−x) 乘固定比例，单位 µm，同轴三维几何不使用轴向压缩。
- `study/viewport.mjs` 复用 camera.mjs 的 viewpoint 与 gestures。每个窗口一个正交相机，独立保存方向、上向量、偏移、倍率、跟踪和旋转轴。锁定时重新读取 src/observation.mjs 的 port.n、port.v、origin 和四个物方角点。视场内的瞬时三维形态与有曝光时间、传递函数和像素采样的量测图不可混用。P1/P2 对准现有 PCAM。EPD 的接收诊断继续由原主视图提供。
- `study/main-camera.mjs` 转换主相机和视角记录。`study/viewport-state.mjs` 校验有限、正交、归一化的相机向量和显示选项。offset 以物方 µm 表示。跟踪时以靶心为参考，锁定机位时以观测面原点为参考，非跟踪自由视角以世界坐标原点为参考。方向向量按 Three.js 内部世界轴存储，界面和测试标记按物理 XYZ 输出。
- `study/window-layout.mjs` 将布局升级为 version 2。保留 5.9 浏览器存储键，读取旧版 version 1 的量测窗口。最多允许四个 V1–V4 和原有三类量测。stage 只给三维机位使用。split 和 stack 记录分隔线比例，main 为主相机。布局不写入模型输入、时刻或传感器数据。通过 JSON 迁移到其他浏览器。关闭面板时应调用 dispose，清理尺寸观察及文档监听。
- 打包前运行 Node 测试和构建，使用 Chromium 跑 qa/viewports.py、qa/windows.py、qa/inspector.py 和时间轴相关检查。qa/viewports.py 比较主场景和多机位的物方基向量、视场、中心、缩放及读数时刻，覆盖重新加载、命名布局、导入及版本迁移。

### 工作区与打包范围

开发工作区可能留有未接入构建的旧三维试验 study/index.html、study/demo.js 和 study/demo.mjs。保留原文件。它们不属于当前工作台、指纹索引或 7.0 源码包。正式入口始终从 study/workbench.html 生成。网关进程级验收可在根目录运行 python qa/gateway.py，使用临时端口与内存数据库。

## GitHub 交付

目标为 https://github.com/Arragon/euv-lab.git 的 main。每次交付前沿用仓库当前可见性，合并远端更新，检查源码、离线构建、文档与测试。排除凭证、临时文件及现场数据。直接推送后核对远端提交号，发布版本另在 Releases 上传完整 ZIP 与离线 HTML 并校验。若权限不足，保留本地提交并报告。
