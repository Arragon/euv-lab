# EUV Lab 9.5　前端开发与部件设计规范

适用对象为接手桌面工作台的本地 Agent、界面与仿真工程师。目录相对解压后的工程根目录。交互入口为 preview/EUV-Lab-Metrology.html。打开 preview/EUV-Frontend-Kit.html 可在无网络环境查看 17 组可运行示例、复制片段、下载独立 HTML 和起始页。与本文配套的业务协议在 docs/DATA_CONNECT.md，项目设计取舍在 DESIGN.md。

## 9.5　分区、混合预览与回读

- 入口仍在 study/workbench.mjs。study/control-center.mjs 维护同一个草稿、选区和显式修改集合。两个分区切换树与表格，不能创建第二份字段副本。搜索跨分区，分组按字段来源，复核按实际去向。表头批选只针对当前列表，右上角的全选按钮按分区切换。配色和图标见 [设计说明](../DESIGN.md)。
- study/data-link.mjs 暴露 currentSource、prepareWrite、readback。打开后台持续接收，约每 300 ms 检查当前帧。只更新读数与未编辑的设定，不能在刷新时抢焦点。预览时按同一帧取值，避免把数据漂移当作命令。相同值不下发，首选虚拟源验证。
- src/config.mjs 的 destination 和 splitSelection 是分流依据。实时源在预览和提交时都需检查会话、运行记录、能力与字段范围。固定模型和回归 B 仅修改模型。历史记录、普通回看、计算结果和原始回读都不能下发。
- 后台有编辑、配置库、预览和结果四种视图。实时项需核对请求号、新帧时间及逐项回读。禁止把 HTTP 成功直接画成已生效。回读期间锁定重复提交。失败后允许导出回执和重新查询，令牌不得出现在 URL、归档、布局、浏览器存储或截图。
- [config 模板](../preview/EUV-Frontend-Kit.html#config) 仅演示内存交互。生产接线与事件契约以 [执行器手册](DATA_CONNECT.md) 为准。验收运行 qa/config.py、qa/config-views.py、qa/actuators.py、qa/kit.py。

## 9.4　配置编辑与复核

[离线模板第 17 组](../preview/EUV-Frontend-Kit.html#config) 演示选择、改值和复核，使用内存状态。接入产品时由 study/workbench.mjs 组装 study/control-center.mjs，样式限定在 study/control-center.css。复用原生 dialog、现有图标和工作台下载方法。新控件从 src/config.mjs 的 fields 生成，不复制单位、上下限或翻译表。对照 [实际界面、API 和操作步骤](CONFIG.md)。

- 用稳定字段 ID 存选择集合。左侧点名称只切换右侧内容，复选框按来源可用范围批选。搜索仅过滤显示。「本页恢复默认」只影响当前列表中可编辑项。空值和非法数值不能转成零。
- 打开时由 read 和 source 捕获对照值。预览只读草稿，明确「仅存档」。返回编辑恢复原搜索，关闭回到入口。只读行要分开标注「源端 · 只读」和「计算值 · 只读」。快照导出重新读取采样门。外部发布在对话框打开时延后，多页写入冲突要保留草稿。
- 输入修改只经主工作台应用。src/calibration.mjs 发布静态参数后重建依赖数据和观察投影，Worker 使用同一份标定。勿直接改 DOM 数值、原始帧或布局。新子系统应补全字段注册、视图消费者、文件往返和配置冲突测试。
- 检查 qa/config.py、qa/config-views.py 和 qa/kit.py。桌面宽 1152 至 1920 px，表格滚动时核对顶栏、底栏和关键按钮位置。实测锁定、回归 B、部分载入、错误恢复都需要测试。

## 9.3　回归界面与窗口开发

页头的时钟区保留内容最小宽度。调整按钮后，在 1152 和 1280 px 宽度退出回归，依次切换模型、实时、历史，检查时钟与模式按钮的命中区域没有相交。布局按钮在 1210 px 及以下的桌面宽度隐藏文字时保留工作区图标和无障碍名称。

先在模板库打开 `#regression` 与 `#window`，每个示例可独立下载和查看源代码。二者分别演示数据角色与标签状态。正式工作台的跨窗合并依赖窗口管理器。不要把示例的固定数据接到真实量测窗。

| 用户动作 | 维护入口 | 必须保持的行为 |
|---|---|---|
| 选择 A 和 B | study/regression.mjs 的 shell、identity、badges，study/data-link.mjs 的 sourceSettings | #regOpen 显示来源、求解器与策略。#regMenu 管理来源、同发采样门和覆盖。取消后原记录不变。 |
| 打开对比窗 | #regCompare、#regViews 与 desk.launch | 统一入口与原卡片快捷键共用窗口 ID。#regSignalTabs 使用 groupSignals 打开 DS、DP、DE，当前采样门决定先显示 SCAM 还是 PCAM。 |
| 对比读数 | inlineResults、paint、imageWindow | A 橙色、B 蓝色，先核实数据来源、单位与质量，再显示 A − B。网关缺项不能用本地值补齐。组内时刻来自 meter.read。 |
| 管理分区 | study/editor-dock.mjs 和同名 CSS | 复用 main > aside，保留原输入框和监听器。浮动时才切到固定定位。控制栏与量测行分隔线支持拖动、方向键和双击复位。 |
| 合并窗口 | study/windows.mjs、window-tabs.mjs、window-layout.mjs | 拖动命中另一个标题栏时才合组。按 Alt 略过吸附。Esc 取消，键盘左右切换，Shift 加左右换序，Delete 关闭当前标签。 |
| 恢复布局 | study/window-menu.mjs、parseLayout | 先完整验证，再替换当前布局。旧文件缺少可选字段时使用默认分区和独立窗口。 |

### 新建可组合窗口

1. 先复用现有类型。确有新分析窗时，在 analysisKinds 与 panels 同时登记唯一 ID 和中文名，在 regression.mjs 的 shell、boxes、mount 绑定内容，并按用途加入 #regViews。使用 `desk.launch(kind)`，不要直接插入第二个浮层或另建时间循环。
2. 独立视图实现 draw、view、restore 和 dispose。view 只返回可序列化的白名单设置。隐藏页的画布可能为零尺寸，重绘前先检查可见尺寸。恢复时读取最新一次有效采样，不能缓存切走前的读数作为新发数据。
3. 以 `groupOf(state,kind)` 查询分组。joinTabs 合并组，selectTab 只交换位置字段和列表槽位，separateTab 在拆出或销毁前转交原位置。reorderTab 只改标签顺序。避免用 DOM 顺序或当前标题当作持久 ID。
4. 窗口坐标以主工作区左上角为原点。左停靠时，停靠布局用 article 宽度，渲染与拖拽预览补回 offset。浮窗使用 area.surface，允许覆盖控制栏。拖动和缩放后调用同一 persist，禁止写入输入、网关地址、图像与求解结果。
5. 新增布局字段先扩展 parseLayout 的值域、空值和兼容处理。更新 test/window-layout.test.mjs 和 qa/workspace.py。测试互换三维与量测标签、跨组合并、从两项组拆出、切源、关闭与刷新。验收时检查实际点击命中、视角、采样时间和位置，不能只看截图。

版本 2 的扩展示例只列新增字段。完整文件还需包含同名 windows 条目和原有大小、视图、停靠信息。

```json
{"groups":[{"tabs":["DS","DP","DE"],"active":"DP"}],"editor":{"place":"float","hidden":false,"width":390,"rect":{"x":990,"y":34,"w":398,"h":706},"meterHeight":120,"compact":false}}
```

每个 ID 最多属于一个组，组内至少两个标签，active 必须是成员。非活动项的 place 为 float，实际保持隐藏。分组不足两项时恢复为普通窗口。editor.width 与 meterHeight 为 0 表示随屏幕取默认值。layoutFile 导入失败后，当前布局必须继续可用。

## 9.2　量测时刻开发约定

1. 入口在 #meterTitle 的 #gateOpen。复用 study/gates.mjs 的 initGates 和 study/dock.css 的 #gatePanel。按 Enter 或失焦提交偏移，方向键调 1 ns，Shift 调 10 ns，Alt 调 0.1 ns。预设值为示例。锁定保存在本页会话，切换视角、窗口或来源时保留，刷新后恢复跟随。旧布局无需迁移。
2. study/data-link.mjs 在切帧时绑定当前记录、帧与 UTC 范围。study/timeline.mjs 的 draw 先解析各组时刻，再分别生成主场景和 SCAM。study/dock.mjs 复用同一时刻的模型状态，PCAM 和 EPD 可各取不同时间。movie.state 与 meter.current 永远属于主游标。新增量测窗口调用 meter.read('SCAM')、meter.read('PCAM') 或 meter.read('EPD')，不要在窗口中独立播放或按接收时间定位。
3. study/fusion.mjs 的 pairFor 取锁定帧，imageLayer 判断该门能否绘制，wave 用实测 MP 和源端采样间隔读值。仪器 CSV 由对应门的数据生成，整发指标和顶栏偏差明细仍指向主帧。study/observation.mjs 在图像与场景时刻不同或缺测时禁止投影。study/regression.mjs 的 gatedDetail 只取同发门，锁定窗所需结果优先于批处理。回归主场景、出口与重建始终跟随主游标。
4. 扩展时先给 connect/shot.mjs 增加独立测试，再接入仪器卡、独立窗、暂停联查和回归窗。校验同发缺门、未报节点、超出波形、晚到、跨发、锁定后拖动及解除。前端模板 shot 展示锁定与跟随的交互，真实数据必须复用第 11.5 节规则。冻结按钮只固定相位，不能复制前一帧像素。

## 1　动手前判断放在哪里

先写清用户当前在做什么、手里有什么数据、要改变哪个物理量、操作后应该在哪里看结果，以及如何恢复。核对是否已有同义入口、相同底层命令或相同读数。能扩展现有组件时优先扩展。添加独立入口必须写明现有路径为何不能完成任务。

| 用户任务 | 唯一主要位置 | 可复用入口和状态 |
| --- | --- | --- |
| 回归与空间对比 | 顶栏「仿测回归」 | study/regression.mjs，复用当前记录和 UTC 时间轴 |
| 选择仿真、接收或回放 | 顶栏三态切换 | study/console.mjs 下的 sourceMode，状态由 study/data-link.mjs 的 change 管理 |
| 选择本地或外部模型、开启记录 | 仿真调参 → 模型与记录 | sourceSettings，成功应用才替换设置 |
| 接入设备、选择记录 | 实时接入 → 虚拟数据，历史回放 → 记录来源 | 数据源对话框与同一套协议校验。导入本机文件使用「载入记录」。 |
| 回看跨工况过程 | 左上角时钟 → 记录时间轴 | UTC、帧序号、步进、播放、倍速和追到最新。PP 相对时刻供底部与浮窗共用。 |
| 选择结构、三维视角 | 场景上方结构条、场景工具栏 | focus、choose、axisDock、layerControls。点品牌回到全景且保留参数。 |
| 调激光 | 右栏常驻指向 + 中间参数 | 上方选择 PP、RP 或 MP 并调整横向 Y 和下落 X。FocusUp 中间只显示光学参数或脉冲与时序。全系统按所选功能模块分组。 |
| 观察整发变化 | 右栏固定结果区 | renderOutputs 输出当前值、明确基准的差值与物理单位。全部指标使用原有可筛选指标表。 |
| 探索输出、对照和资料 | 结果分析 | 当前视图报告、全链路对照、物理校验、模型与资料。避免再建跳到同一报告的按钮。 |
| 查看仪表、布局和详情 | 下方腔内量测、工作区布局 | 同步 SCAM、PCAM、EPD，放大或弹出，新增机位通过原窗口管理器创建。 |
| 查看上报信号 | 时间浮窗「源信号」 | study/receiver.mjs 单独绘制带来源和质量的图，一键返回联看。数据缺失不补合成图。 |

**禁止隐式改变工况。** 打开设置、拖窗口、换机位、看报告、观察切面均不得修改 p。实时和历史只读。确需试调时用「以此仿真」显式复制，保留原记录。一个按钮的名称、帮助、禁用判据、成功反馈必须指向同一动作。

## 2　工程入口和复用顺序

1. 在原目录打开 README.md、AGENTS.md、docs/AGENT_HANDOFF.md 和 docs/GUIDE_STATUS.md。定位受影响模块、已有测试与模板。改动前查看当前工作树，保留无关改动。
2. study/workbench.html 是静态结构，study/workbench.mjs 负责工况、物理更新、场景和控制器装配。study/console.mjs 负责顶栏、分析菜单和右栏分组。不要在 preview 文件中直接实现功能。
3. 新的通用控件优先用 study/ui-kit.css 的 .ui 作用域和 study/components.mjs。领域功能优先接到原控制器。保持一个数据源、多处读取，不为放大窗复制第二套状态。
4. 新的业务功能用 study/ 下的模块实现，要求可挂载、可卸载、能收到宿主状态。数据转换在 connect 或 src 层完成。样式文件在 build.mjs 的顺序清单注册，组件示例进入 kit/examples.mjs。工具页由 kit/build.mjs 打包。
5. 避免新增运行时 CDN、浏览器密钥、远程字体或后台请求。默认离线页应能完整运行原仿真。新依赖须说明用途、许可证、体积和离线替换方式。现有图标使用 Lucide，三维使用 Three.js，构建使用 esbuild。
6. 改动后先执行对应文档同步，再运行测试与构建，核对生成的实际交付文件。工作台的「导出离线 HTML」会重建页面脚本，必须针对导出后的文件测试，而不能只查看开发入口。

## 3　视觉变量与尺寸

变量的实际定义在 study/ui-kit.css。组件页的色板直接读取该文件。旧页面已有的 --ink、--line、--accent、--edge 等名称继续有效。避免在新组件内重复写一组接近的颜色。

| 用途 | 变量和色值 | 用法 |
| --- | --- | --- |
| 正文 | --ink #182637，--body #35475b，--dim #536980 | 标题和关键值、一般文本、辅助说明分三级。 |
| 表面 | --paper #fff，--panel #f7f9fc | 白色工作面，分区、只读和结果区用浅底。 |
| 结构 | --line #dce3eb，--edge #c8d3df | 分隔线与控件边界。关键状态另加文字和图形。 |
| 操作 | --accent #075fb8，--hover #eff6fd，--active #e8f2ff，--focus #1768be | 主操作、悬停、选中、键盘焦点各有稳定语义。 |
| 质量 | --ok #006d59，--caution #985100，--danger #af2b1d | 正常、需要检查、无效或危险。文字指明具体原因。 |
| 光学语义 | --pp #007b75，--rp #7454a3，--mp #bb500a，--euv #075fb8 | PP、RP、MP 和 EUV 图例、曲线与事件标记，配直接标签或不同线形。 |

- 字体使用 --font-ui，数字使用 --font-num 与 tabular-nums。主要区块标题 14–16 px、600 字重，正文 13–14 px，次要标注 12 px。紧凑图表的短单位可到 11 px。数值读数 14–15 px，不能因变位数挤走旁边按钮。
- 以 4 px 为间距单位。工具组内 4–8 px，组间 12–16 px，面板内边距 14–18 px。常用按钮高 32 px，密集模式 28 px，图标 14–17 px，表单行 36–40 px。交互目标至少 24×24 CSS px，困难的图表点选另设步进或输入入口。
- 控件圆角 4 px，分组 5–6 px，弹层 6–8 px。1 px 分隔线，浮层用 --popup-shadow。工程画面之外不加装饰渐变、发光、毛玻璃或漂浮色块。
- 关键正文对背景的对比度目标为 4.5:1，大字、关键图形及必要边界目标为 3:1。灰态不可作为唯一的禁用原因。键盘焦点有 2 px 轮廓和 2 px 偏移，不能被容器裁掉。
- 以 1440×900 为主要验收尺寸，另测 1280×720、1366×768、1920×1080，桌面缩放 100% 和 125%。以实际可用区域决定紧凑布局。此次范围为桌面，旧版移动视图继续保留。发生拥挤先缩短非关键文字和组内间距，长参数区内部滚动，指向和结果保持可见。

## 4　按钮、菜单与表单

| 场景 | 模板选择 | 交互规则 |
| --- | --- | --- |
| 主操作 | .ui button.primary | 同一操作组只保留一个。动词具体，例如「应用」「连接并记录」。等待时禁用重复请求，宽度保持稳定。 |
| 次操作 | .sub，普通 button，.link | 有边框用于切换或独立命令，轻量文字用于查看详情、取消、复位。破坏性操作单独分组。 |
| 危险操作 | .danger | 写明作用对象和范围，能撤销时提供恢复。不可逆删除必须明确确认，避免将默认焦点放在删除上。 |
| 图标 | .icon + SVG | 提供 aria-label 和 title，图标本身 aria-hidden。关键业务动作保留可见文字。 |
| 多选和互斥 | checkbox、radio、.seg | 独立开关用 checkbox。互斥分段使用 role=group、aria-pressed 和 segmented。复杂列表用带标签 select。 |
| 二级菜单 | .uiMenu 或原分析菜单 | 贴近触发器，限制在视口内。打开后移动焦点。Esc 返回、外点关闭，箭头与 Tab 能访问所有项。表单不要伪装成 menuitem。 |
| 输入 | .uiParameter + parameter | 标签、单位、范围来自同一规范。滑杆即时预览，数值 Enter 或失焦提交，Esc 恢复。越界保留上次合法值并解释范围。 |
| 对话框 | 工作台 show 或 .uiDialog | 短暂决策和导入设置可用模态。长期观察要用非模态窗口。取消保留原值，关闭后恢复焦点。长内容仅滚动内部。 |
| 表格 | .uiTable | 数值右对齐，表头说明单位和基准。比率和百分点明确区分。长列表提供过滤、命中数、清空和无结果状态。 |

输入校验与显示舍入分开。避免在 number 上使用字符串单位。滑杆和数值框必须共用一次提交。正在输入时不能用重绘覆盖未提交草稿。切换光束先更新有效键与标签，再展示对应数值。分时模型、RP 启停与光路联动控制的是不同物理含义，不合并为同一个布尔值。

## 5　可运行模板的使用方法

组件入口是 preview/EUV-Frontend-Kit.html。点击「源码」查看当前 HTML 和 init(root) 初始化逻辑，点击「复制片段」后将 HTML 放入挂载容器，将初始化函数放进模块并导入依赖。受限环境会选中代码供手动复制。点击「独立 HTML」获取已内联全部依赖的页面。顶栏「下载起始页」得到一个可提交、只读、复位、导出和计算焦面位移的完整示例。

| 标识 | 覆盖范围 | 移植到工作台的首选实现 |
| --- | --- | --- |
| actions | 主次、文本、图标、危险、忙碌、禁用 | 复用按钮类、icon、notify |
| segments | 三脉冲选择、RP 启停和联动方式 | segmented、syncBeam、observe、aimKeys |
| parameter | 浮点输入、滑杆、单位、错误和撤销 | 原参数使用 inputControls 与 edit，独立参数可用 parameter |
| choice | 单选、下拉、只读字段 | 已有的模块选择、光路或信号源控制器 |
| commands | 工具栏、图层多选、回正与焦点 | layerControls、axisDock |
| dialog | 应用、取消和 Esc | show、原生 dialog 与表单 |
| status | 正常、加载、断流、超差、缺失、只读和错误 | data-link 与 receiver 的质量状态 |
| table | 指标、筛选、无结果、差值 | 结果表或 chainPanel |
| wave | EPD、播放、暂停、步进、单游标 | timeline、dock、liveSample |
| camera | 灰度图、同一机位再点返回 | comparison、lookThrough、observer |
| module | 控制、计算、只读、复位和导出 | kit/new-module.mjs 的宿主协议 |
| transport | 左上角快退、步进、播放、范围与固定 | study/time-console.mjs 的 transport 和 floating |
| shot | UTC 主时间、单发循环、时变模型及采样状态 | connect/shot.mjs、movie.go、data-link 的 frameAt |
| residual | 双线叠加、差值、RMSE、异常和缺参 | connect/compare.mjs、study/fusion.mjs |
| window | 非模态、移动、调整大小、停靠与关闭 | study/windows.mjs、window-layout.mjs、window-menu.mjs |

模板内的示例波形、相机轮廓和数值均用于检查界面。它们不承担物理预测。工作台本地参考由物理模块计算，源端与外部模型由同一选中帧驱动。真实通道必须经过 connect/protocol.mjs 校验。

## 6　新增部件的完整流程

**第一步，登记用途与命令。** 在变更说明中提供部件 ID、名称、使用场景、主要入口、输入键、公开轴和单位、写入权限、状态来源、刷新时机、输出参考面、空态、错误恢复、键盘路径、对应测试与指南。若能使用旧动作，只添加新的呈现方式并复用原命令。

**第二步，选择复用层。** 现有模块参数从 src/model.mjs 的 specs 和 stages 注册。光束控制还需核对 study/focus-readings.mjs 的 fieldsFor、workbench.mjs 的 moduleKeys、resetKeys 和 console.mjs 的时序分组。改坐标、默认值或新增必填项还要更新 src/controls.mjs、src/records.mjs、工况版本、迁移测试及 docs/PHYSICS.md。没有证据不要改变物理基准。

**第三步，挂载并保持单一状态。** kit/new-module.mjs 提供 mountBeamPanel(root, host)，要求 read 返回公开坐标的快照，subscribe 返回解除订阅的函数，commit 接受公开坐标补丁。下面的演练可放在独立 ES 模块中，用本地 HTTP 开发环境或现有打包器运行。宿主用自己真实的订阅机制替换演练变量。

```js
import {mountBeamPanel} from './kit/new-module.mjs'
import {workbenchDefaults, simulate} from './src/model.mjs'
import {exportInputs} from './src/controls.mjs'
import {readInputs} from './connect/protocol.mjs'
const root = document.querySelector('#example')
const listeners = new Set()
let p = {...workbenchDefaults}
const host = {
  read: () => ({inputs:exportInputs(p),outputs:simulate(p),locked:false}),
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  commit(patch) {
    const next = readInputs({...exportInputs(p),...patch})
    p = next
    listeners.forEach(fn=>fn())
  }
}
const unmount = mountBeamPanel(root,host)
window.addEventListener('pagehide',()=>unmount(),{once:true})
```

正式集成请在 study/workbench.mjs 初始化后提供宿主。read 用现有 p 和 r，locked 取 dataDesk.blocked()。commit 校验允许写入的键后调用 apply(readInputs({...exportInputs(p), ...patch}))。订阅在统一更新结束时通知。不要在每个绘图函数里分别调用 simulate，不把 DOM 文本当作物理真值。面板销毁时关闭订阅、定时器、ResizeObserver、Worker 和指针捕获。

**第四步，处理几何与量测。** 输入是公共 X 下落、Y 横向、Z 从 PF 到 IF。内部 X/Y 语义不同，必须通过 exportInputs 或 readInputs 边界转换。操纵相机只写视图状态。场景、单发动画、量测和独立窗口共用同一份工况与时间。锁定机位时保留横纵轴、视场和缩放。真实图像保持原始行列比，波形标明单位、采样间隔和时间原点，缺失或无效值显示原因。

**第五步，处理窗口。** 使用稳定且不与现有仪器冲突的 ID。新增窗口类型需同步更新 window-layout 的合法类型、最小尺寸、停靠约束、默认位置、版本迁移、关闭后的焦点、窗口菜单和布局导入导出。拖动只在标题栏开始，按钮、下拉、输入和画布手势不能启动窗口移动。处理 pointercancel、lostpointercapture 和视口缩小。主场景和时间轴在浮窗打开时继续可操作。

**第六步，异步状态与安全。** 默认无外部请求。切换来源先取消旧请求，用请求编号和当前工况核对迟到结果。任意网络或存储错误都要保留上一次有效工况，外部失效读数清空并标原因。源端文字使用 textContent，动态菜单用 Option，不把 JSON 字段直接拼进 innerHTML。密钥、设备命令和硬件权限属于受控后端。每次导入先对完整批次验证，再替换游标。

**第七步，验证和同步。** 新通用组件在 kit/examples.mjs 添加唯一标识、说明、静态 HTML、init(root) 和必要的销毁函数。初始化函数只依赖自身作用域及 study/components.mjs 的共享原语，保证下载后可独立执行。更新 qa/kit.py 的案例表并扩充新交互断言。替换已有例子时保留原有行为覆盖。在本文更新组件表、复用点和集成步骤。颜色或样式同时更新 DESIGN.md。协议变化同步 DATA_CONNECT.md。

## 7　状态和验收表

| 检查项 | 可重复操作 | 验收结果 |
| --- | --- | --- |
| 布局稳定 | 依次切换 PP、RP、MP，两种参数组和外部求解状态 | 指向、结果区和主要按钮保持位置。数值变长不挤压单位，滚动区可达最后一项。 |
| 高密度 | 1280×720 再到 1920×1080，开三视联看、量测窗口与源信号 | 时间窗可拖动，记录与单发游标可独立拖动，独立窗口能还原，不出现横向页面滚动。 |
| 边界 | 最小值、最大值、0、负方向、空输入、越界、无效 RP 时序 | 非法输入保留上次结果，合法 0 不显示为缺失，异常条件能解释。 |
| 键盘 | Tab、Shift+Tab、Enter、Esc、方向键、Home、End | 菜单可开关，焦点可见，数值输入不误触场景快捷键，关闭后能继续原任务。 |
| 连续操作 | 快速调参、切来源、拖记录回看、追到最新 | 过时响应不覆盖新工况。回看期间新帧数增长，所选事件保持不变。 |
| 数据失败 | 重复帧、冲突帧、网络断开、时间超差、IndexedDB 禁用 | 给出来源、失败原因和恢复方法，异常帧不冒充有效量测。 |
| 生命周期 | 多次开关窗口、保存布局、刷新、导入旧布局 | 单击只执行一次，无重复订阅，用户设置按设计保留。 |
| 交付 | 构建、断网加载、下载单组件 HTML、检查示例与实际页面 | 不访问外部脚本，样式和逻辑随文件交付，源码、模板和指南版本一致。 |

## 8　交付命令与同步约束

以下操作从项目根目录执行。已安装依赖的工作区不需要重复执行 npm ci。自动化浏览器测试需要 Python、Playwright 与 Chromium，路径通过 CHROMIUM 配置。

```bash
# 运行用户：项目目录所属的普通用户
# 查看实现与接管文档的同步差异
npm run guides:check
# 完成本次指南更新并人工复核后刷新版本索引
npm run guides:sync
# 运行协议、计算和同步回归
npm test
# 重新构建所有离线入口及组件模板
npm run build
# 在本次验证环境运行数据链路和十五组组件交互测试
CHROMIUM=/usr/bin/chromium npm run qa:desktop
# 检查多机位窗口及联动
CHROMIUM=/usr/bin/chromium python qa/viewports.py
```

任何受跟踪的实现文件变更必须在同一版本同步对应文档，详见 docs/AGENT_HANDOFF.md。检查覆盖新增、修改和删除，不判断语言是否准确。发布前逐条对照真实入口、交互、接口和模板。用更新时间或无关空行改变文件指纹不能替代内容校对。

### 记录滑杆的事件顺序

处理 recordRail 的 input 时先读取 event.currentTarget.valueAsNumber，再暂停跟随和播放，最后调用 frameAt。暂停过程会重新绘制位置，若事后才读取控件就会取回上一帧。回归必须实际拖动滑块，再比对滑杆、UTC、三维机位和量测图，不能只验证上一步、下一步按钮。

### 多视联看与量测区

启用三视联看时，默认仿真仪器会收成一排标题。源信号模式单独保留图像和波形高度，隐藏被覆盖的控件，关闭后按原窗口布局恢复。测试时同时打开自由机位、S1、S2 和源信号，切换记录帧，检查图像、时间戳、角度读数和独立视图。

## 8.8　时间与量测联看的开发约定

### 怎样接入新窗口

1. study/data-link.mjs 的 frameAt 先按当前筛选边界确定事件，随后 fusion.set 计算共享参考，再调用宿主 put 提交工况和 PP 观察门。所有窗口从当前帧读取。禁止为每个窗口独立轮询或调用随机生成器。
2. study/time-console.mjs 的 transport 订阅统一时钟，负责全局快捷操作、记录范围和浮窗。UTC 按整数纳秒比较，显示刻度先减去左端再转 Number。原生滑杆按事件索引步进，趋势图按实际时间定位。单发动画使用 study/timeline.mjs 的 go，外部重绘用 repaint 保留播放状态。
3. 图像使用 imageLayer(id, ns) 及已有的 SCAM _source、PCAM _radiance。缩放只改变展示区域，不改原始灰度或统计量。波形用 wave，传入实际画布尺寸、时窗和通道顺序。三维用 study/observed.mjs 中的几何映射，主机位和独立视图均调用同一个 timeScene。外部数据不写入 src/model.mjs。
4. 需要新面板时，复用 floating(panel, toggle)，panel 内提供 .barGrip、.barPin、.barClose 按钮和唯一 ID。该帮助函数适用于与应用同寿命的面板。可重复创建、销毁的窗口注册到 study/windows.mjs，释放订阅、观察器、定时器和资源。实例查询限定在 root 内。模板 transport 演示最小组件，工作台的可拖二维浮窗、持久化和日期校验使用正式实现。
5. 模板 residual 演示已对齐的信号。真实调用检查 valid、issue 和 stats。统计、图片和 CSV 共享 connect/compare.mjs。未报通道、模型等待、模型失败、配准冲突、越界时基及零参考均不可用 0 补齐。源端灰度图保留像素比例，EPD 必须显示单位。禁止在外部图像上沿用本地投影拟合标签。

### 设计和验收

- 默认左上角显示时钟和五个动作，实时模式的暂停只冻结游标。有发次时按发步进，缺发次时按帧步进，快进跨度为十个单位，均受范围限制。点时钟展开，±、滚轮和拖选改变范围，撤销恢复上次范围，「全部」回整段。历史记录选择器与「最近使用与收藏」分别作用于记录和记录内部。
- 日期按 UTC 输入，毫秒闭区间。超出范围或顺序错误时保留原结果。点击 UTC 文本可以跳到最近事件，等距取较早帧。收藏在浏览器中按记录 ID 与两端 seq、当前 seq 解析。最多保存最近 60 项与收藏 200 项。存储受限时提示，原始记录须单独导出。
- 时间浮窗、偏差分析窗独立开关、拖动及固定。固定前外点收起，操作时间快捷键不关闭时间窗。Esc、收起按钮和方向键移动需可用。窗口收放不增减文档高度，工具栏的有效点击区域不被透明元素覆盖。主色与字体按 DESIGN.md，错误提示只在控件内占位。
- 验收时检查 1280×720、1366×768、1440×900 和 1920×1080 下 #sourceMode、#space、#timeDeck、#point、#metrics 和 #sensors 的外框。先比较模式间坐标，再测试固定后操作其他窗口。用 qa/fusion.py 检查刷新后恢复、跨午夜、实际拖拽、选区限制、错配请求、恢复、四种图层像素变化和 CSV。新通道还需在主视图、独立窗口、联看和回放中分别验证。


### 单发联动和图层的实现标准

1. 在 study/workbench.mjs 的 movie 单例订阅同一份 shotAt 状态。单发回放用 movie.toggle、stop、jump、go，外部刷新调用 repaint。刻度转换使用 movie.c.time(u,movie.linear) 与 percent(ns,movie.linear)。浮窗、详情、波形、独立机位均禁止自建计时器。传入组件的数据只读。切视图不重设时刻，点事件才跳转。保持静态光学视图的束腰、瑞利长度与所选光束标注。仅在单发视图更新动态靶心图例。单次参数编辑后若停在命名节点，重新求该事件的时间。
2. 顶部 #clockOpen 在实时和历史模式固定显示 HH:mm:ss.SSS UTC，详细值取校正后的整数纳秒。固定模型显示「单发循环 LOOP」，模型发次流显示模型发次。底部 #timeDeck 保留控制、刻度、数值框、阶段标记、发次来源和循环开关。滚动或打开时间窗不能挤压三维画布。载入失败保留此前合法帧。来源带 ◆，不得从图像刷新率推测现场频率。
3. #time、#nsTime 和独立分步计时器已移除。使用 #timeRail、#timeNumber、[data-mark]。腔体按钮使用 [data-life]，细光轴的位置由独立的 chamberPulses 计算、lab.shotMarks 投影，点击调用 movie.jump。无法测得的节点不补造实测图。切换「分段慢放 / 等时慢放」只改播放映射。小时制污染时长、PP 到 MP 延迟和束腰距离属于输入参数。
4. 显示遮罩收敛到 layers.mjs → lab.paths。初始光路位图 110，纯净临时 010，离开恢复之前的选择。showCurtains、physicalDrops 单独保存于当前页面状态，不计入光路三段。集光镜片和环边在极简模式均关闭。改变显示不得写入输入、模型参数或 CSV。
5. 打靶轴右端使用 #shotAbout，图形为 17 px 的 Info，按钮宽 29 px，可访问名称为「查看打靶说明」。在 study/shot-info.mjs 复用 shotInfo() 的返回函数，随共享视图状态移动 .guideText 到 #shotContext 或还原到 #guide。保留原节点的事件和来源编号。FocusUp 直接显示 #shotBasics。#shotInfo 浮在布局上层，不能在 #timeDeck 下方占行。再次点击、外点、关闭或 Esc 收起。Esc 归还按钮焦点。进入 #citation 或 #timeHelp 后由相应对话框接管焦点。
6. 开发时先下载模板 shot，按固定、时变、历史三种路径复现。接入宿主后替换示例数组。验收时用 fixtures/shots.json 核对有无 ◆、同发多门和无源端图像时的回退，再检查隐藏光幕后 PP 光路、传感器视线和 IF 数值不变。

### 8.8　新增或修改部件时的复用路径

1. 在腔体读 study/chamber-life.mjs。通过 chamberPulses(p,r) 计算每个事件的轴心和横向偏差。用同一个 chamberScale 映射邻滴、轨迹、残靶和发光体。不要把 timeScene 或光斑网格加入腔体。视场过小时用 #zoomChamber 打开独立打靶区，勿改变主相机或扩大锡滴。#physicalDrops 默认选中，仅切换上游滴距。可由 #vessel 或 preview/EUV-Lab-Chamber.html 进入。旧 #chamber 仍是光锡交互的预设。
2. 数值输入用 study/components.mjs 的 nudgeNumber(input,read,commit,step)。传入显示坐标的精确当前值、已校验提交函数和滑杆步长，销毁组件时调用返回的清理函数。上下键一步，Shift 十步，Esc 恢复聚焦前的数值。固定 A 用 chainPanel 的 toggle 和 onReference，避免主屏与全链对照存在两份基准。qa/kit.py 在下载的 parameter 示例中检查 30 → 80 → 30。
3. 整发源端结果使用 #sampleResults，参考解与误差复用 study/fusion.mjs 的 pair。禁止借用 #results 的束腰基准。当移动到非采样时刻，整发对照仍归属源端帧，仪器显示标明本地推算。可点 #returnGate 恢复。模板 residual 展示带符号的偏差。相机标注区只显示对应图像的量测信息。
4. 检查 1280×720、1366×768、1440×900。切换时间映射、打开说明、载入历史前后核对 #space、#timeDeck、#metrics 和 #sensors 的矩形。保留 SCAM、PCAM、EPD 上沿对齐，六路时也不裁掉波形时间标尺。验证机位恢复、只读状态和切回本地后不残留外部结果。

### 8.8　打靶区窗口

- **入口和复用**　#target 或 preview/EUV-Lab-Target.html 直接联看。study/windows.mjs 管理唯一的 TARGET。支持 float、left、right、bottom，不占 V1–V4 机位，不进入 stage。复用 study/viewport.mjs 的旋转、平移、缩放、轴向、复位和 study/view-renderer.mjs 的共享绘制。禁止创建新时钟、第二套求解器或独立动画循环。
- **单发几何**　study/chamber-life.mjs 的 chamberPulses(p,r) 按同一个求解结果缓存。study/target-view.mjs 的 targetPanel 将 target、contact 和法向正交投影。centerXYZ、contactXYZ 已变换为用户坐标，不要再翻转 X。半径乘二才是直径。偏心沿用过靶心横截面定义，不能用两个 XYZ 的三维距离替换。未展平时倾角留空。仅允许引线文字避碰，不能平移、放大单个靶或错开共路激光。
- **状态**　沿用窗口布局 v2，TARGET.view 增加布尔值 trail、ghosts、contacts，依次为轨迹、残影和优先显示落点。chamber 保存全腔机位。study/window-layout.mjs 拒绝重复窗口和不支持的停靠位置。可读旧版布局，带 TARGET 的导出文件需新版读取。通过 layers.read/write 连接全腔和打靶区，光轴显隐还受光路总开关约束。点击事件行调用 movie.jump，不直接写时间字段。
- **尺寸与键盘**　使用 study/viewport.css 的 instrument 容器。宽度至少 705 px 且高度不超过 350 px 时图表左右排。表格自身宽度至少 565 px 并列两组坐标，其余情况下表头按钮切换。标题、工具栏、三行读数均保留固定区域。原生复选框配文字，表格事件行使用按钮，aria-pressed 跟随游标。无能量与未触发的行禁用。图内 Home 复位，焦点环不得裁切。
- **模板和验收**　复用 kit/examples.mjs 中 window 示例的拖放、停靠和独立图层开关。模板是静态示例，不能作为物理数据源。运行 qa/kit.py、qa/target.py 与 qa/target.py webgl2。至少检查 1280×720、1440×900、1920×1080，回放时分别核对源端、叠加、切换采样门、刷新恢复以及另开三维窗口。任意机位操作不得改变求解结果。

## 9.1　仿测回归部件

1. **保持工作台**。#regOpen 开启回归并控制 #regMenu。#regBoard 是隐藏的离屏容器，仅存放未打开的组件。#regScene 控制三维图层，放在 #switches 内。不要盖住 FocusUp 锁靶、光路或轴向按钮。相机、EPD 和右栏指标都通过 data-reg 触发独立窗口。
2. **新增对比窗**。在 study/window-layout.mjs 的 analysisKinds、study/reg-bridge.mjs 的 panels 中登记稳定 ID，在 study/regression.mjs 的 shell、boxes 和 mount 中注册内容、绘制和恢复方法。复用 desk.launch 与 comparisonWindow 的 view、restore、dispose，禁止在每一帧新建 DOM、相机、全屏遮罩或额外的时间轴。退出时销毁订阅并把面板放回容器。复用窗口原有拖动、边框缩放、停靠、放大、键盘及布局菜单。窗口类型 DS、DP、DE、RESULT、TREND、SHAPE 与 V1–V4、TARGET 相互独立。
3. **布局数据**。继续读版本 1/2。版本 2 扩展 sceneComparison、每窗 layer、zoom、flag、key。重建窗 pose 依次为观察向量、上向量、倍率与平移。导入先验证数值、正交性和枚举。重载时未启用回归的窗口显示启用入口，不能自动连接仪器。关闭回归保留普通窗口，命名布局可重开对比窗。
4. **联动和对准**。帧标识、源、输入或求解器变化时使旧计算失效。只缓存最近三份图像明细。绘图单独按需刷新，不用点击画面触发物理求解。regLayer.rev 使独立相机重绘，projectField 用对象矩阵和当前相机投影。图像共用同一行两套数据的物方裁剪。差值显示限幅为两路较大 RMSE 的三倍向上取整，最少 8、最多 255 DN，统计和悬停仍用原值。
5. **参数与状态**。用户编辑走 workbench.apply → data-link.model → regression.edited。程序应用帧时以 mutating 抑制回写。逐帧覆盖保存在内部坐标，写出 B_inputs 时只旋转一次。覆盖样式使用 .overridden 和菜单计数，不能覆盖 A.inputs。示例见 preview/EUV-Frontend-Kit.html#regression 和 #window。示例中的二维掩膜仅说明交互。
6. **验收**。打开两种相机与出口窗，选择不同图层，拖动、停靠后保存命名布局，关闭并恢复。更改一个参数、步进、撤销。核对 A 不变，无门时不显示旧图。用 1280×720 到 1920×1080 检查主栏、仪表行、窗口和 Esc。执行 qa/regression.py、qa/target.py、qa/kit.py 和 qa/fusion.py。

