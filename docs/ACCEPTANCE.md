# EUV Lab 9.2　累计需求与验收方法

双视图入口为 preview/EUV-Lab-Target.html，与单独下载的 EUV-Target-9.2.html 相同。量测入口为 preview/EUV-Lab-Metrology.html，对应 EUV-Lab-9.2.html。以下路径相对项目根目录。按桌面单屏、0.33 NA、13.5 nm 锡滴 LPP 的约定验收。测试结果与环境见 docs/QA.md，物理边界见 docs/PHYSICS.md。下表同时列出使用方法与复查位置，不能据此认定设备已经标定。

## 跨发锁定量测时刻

| 操作 | 预期 |
| --- | --- |
| 实时接入，选择「中靶与发光」。 | UTC 与发次继续更新。两路 SCAM 固定在 MP，PCAM 双路与 EPD 在 MP 后 21 ns。 |
| 暂停并拖动主时间轴，调整 EPD 横轴。 | 量测窗保留各自相位。操作波形只改 EPD 的相对 MP 偏移，量测栏瞬时 EUV 同步。 |
| 打开 shots.json，PCAM 改为 MP +18 ns。 | 两路同发缺测。改回 +21 ns 后恢复。越过 EPD 数据区间读数为空。 |
| 回归打开 PCAM 对比，锁定主峰后切主场景到 MP。 | 对比窗继续显示主峰，三维显示 MP 的靶影。全部跟随后恢复原行为。 |
| 模拟同发相机包迟到，先暂停。 | 目标曝光到达时补上本发量测，主帧时刻不变，前一发图像不会残留。 |

## 仿测回归

| 核验对象 | 预期结果 |
| --- | --- |
| 入口 | 打开 preview/EUV-Lab-Regression.html 或 #regression。内置 24 门显示 6 个整发样本。源标识为虚拟量测。 |
| 工作台 | 开启回归仍能旋转场景、打开打靶区、操作时间轴和参数。初始不弹出对比窗。 |
| 单项覆盖 | 修改右栏指向，再换发。指向值保留，其余输入随 A 更新。选择该项「跟随」恢复。换记录时无旧覆盖。 |
| 独立对比窗 | 同开 SCAM 和 PCAM，分别设置倍率与图层，拖动、调整大小、停靠，保存命名布局并恢复。不能减少独立三维相机配额。 |
| 三维 | 主峰时看相对发光估计，MP 时看靶影。原模型叠加 A 等值线，差异、交集使用共同坐标体场。打靶区仍有轨迹、残影与三束落点。离开采样门无法沿用上一张记录图。 |
| 运行策略 | 逐帧输入随工况更新。切换固定初始工况，取当前帧，种子能量设为 70 µJ，导出 CSV 检查 24 门的 B 整发 IF 一致、A 保留 6 个值。 |
| 采样门 | 同发点 MP 和主峰，显示 SCAM 与 PCAM。选择 MP 再前进一发，应保留 MP。点时间浮窗选跨日范围，趋势随之刷新。 |
| 三维和图像 | 旋转、缩放、轴向复位，比较叠加、A 实 B 虚、B 实 A 虚、差异、交集。移动光标读取同位置原始 DN。放大及 Esc 恢复。 |
| 质量 | 使用 lab-run.json 的 P1 超时时刻。保留原图，双视图读数与 Dice 不给伪值。核对明细与 CSV 原因。缺少设备原点不得以预测原点替代。 |
| 接入 | 在临时本机网关打开实时接入，再进回归。暂停回看、选网关求解、计算区间。见 qa/regression.py。 |

## 系统与物理

| 需求 | 操作与预期 | 复查位置 |
| --- | --- | --- |
| 从种子到晶圆 | 在全系统、激光架构、激光传输、腔体内部间切换。改变种子或放大级输入，查看靶面能量、带内转换效率 CE、集光、IF、照明、掩模、投影和曝光剂量。 | test/chain.test.mjs、test/physics.test.mjs、qa/structure.py |
| 光路与指向 | 右栏固定指向和结果，中间切换光学与时序。拖动靶点或输入角度，查看偏移、耦合及 IF，归零与对准分别检查。 | test/pointing.test.mjs、test/controls.test.mjs |
| 锡滴、铺展、稀化、主光 | 改 PP 偏心和 PP 到 MP 延迟，检查推进、倾角、靶径、RP 后残靶与云、MP 落点和能量分配。同束双峰模式下 RP、MP 共用光轴，两个时刻的靶不同。 | test/pulses.test.mjs、test/interaction.test.mjs、test/dual-scam.test.mjs |
| 束腰前后 | 在 FocusUp 切换 PP、RP、MP 和束腰位置，比较传播方向、瑞利长度、焦前焦后光斑和落点。靶后虚线为没有遮挡时的传播参考，不能当作透射量。 | test/focus.test.mjs、test/optics.test.mjs |
| 污染与功率 | 切到集光污染，检查运行时间、沉积和反射损失对 IF、剂量的影响。用结果分析复核参考面、灵敏度和历史工况。 | test/evolution.test.mjs、docs/EUV-Validation.pdf、docs/validation/ |
| 历史 382 W 与 206 W | 两版历史计算的默认靶径约为 225 和 111 µm，截获约为 94.1% 和 49.9%。按历史计算先改变源功率使 IF 减少约 179.8 W，再改变通孔传递补回约 3.9 W。这是模型差异分解，不能作为机台实测降幅。 | docs/validation/summary.json、test/validation.test.mjs |
| 发光演化 | 从 PP 前拖到 MP、主光峰、EUV 峰与末帧，观察靶形、稀化云、发光体、瞬时功率和波形。末帧是计算窗终点，残锡是否已消散不能由画面判断。 | test/plasma.test.mjs、test/plume.test.mjs、qa/plasma.py |

## 观察和量测

| 需求 | 操作与预期 | 复查位置 |
| --- | --- | --- |
| 观察轴与跟踪 | +X 沿走滴，+Z 从 PF 到 IF。Y+ 从剖面看光路由左向右。检查三轴回正、反向、约束旋转、平移与缩放。跟踪靶心切脉冲时保留观察方向和缩放。 | test/camera.test.mjs、qa/lock.py、qa/timeline.py |
| 简化显示 | 结构、半透明、极简、纯净分开。后两者隐藏探头实体，保留可单独关闭的视线和标记。纯净保留光路、靶和等离子体。极简还隐藏集光镜。 | qa/display.py、qa/layers.py、qa/unified.py |
| 三段光路 | 入腔前、腔体内、EUV 光可分别选。初始隐藏 EUV，首次纯净仅显示腔内。退出恢复原选择。显隐不影响功率计算。 | qa/timeline.py、study/layers.mjs |
| 腔体尺度 | 进入 preview/EUV-Lab-Chamber.html，PP、RP、MP 仅看入射细线，默认同束双峰有两条轴。标准工况滴距为 56 个滴径。取消等比滴距只压缩邻滴间距，外壳和总装没有微米标定。 | test/chamber.test.mjs、qa/unified.py |
| 局部定位 | 转动全腔，点「打靶区」。拖动窗口、改尺寸，停靠到左、右、底部。局部旋转平移和变焦不改变全腔机位。保存布局并重载，复核两个视角与图层。 | study/windows.mjs、qa/target.py |
| 三次到靶 | 分别开关轨迹和残影。点击 PP、RP、MP 行同步全局游标与量测。比较靶心、落点、直径、倾角和偏心。预光水平跟踪残差从 24 调为 8 µm 后，球面标记从空心变实心，后两次靶位更新。关闭 RP 后没有 RP 残影。 | study/target-view.mjs、test/chamber.test.mjs |
| 几何来源 | 用 shots.json 在有几何的门切到源端。不显示模型残影。切回叠加可查模型行。开关光幕和光轴不影响求解结果。 | qa/target.py、qa/unified.py |
| 工况对照 | 固定 A，微调一个数，检查右栏与全链路一致。Esc 回滚，Enter 提交，恢复 A 后可返回 B。切到历史隐藏仿真控制。 | qa/kit.py、qa/unified.py |
| 实时与历史结果 | 在跨日样例第 6 帧确认 P1 超时差。移动到门外后点击回到采样时刻，切换本地与源端核对显示。 | qa/fusion.py |
| 双 SCAM 和双 PCAM | 点击通道编号核对视线、观察面、物方范围、横纵轴和对应图像。再次选择恢复。比较 MP 前靶径与表观角度，MP 后观察两路发光投影。 | test/observation.test.mjs、test/dual-scam.test.mjs、qa/live.py |
| EPD | 依方案选 E1–E4 或 E1–E6，查看方向、接收立体角、视场、贡献区与同步波形。再次选择恢复。分清接收功率、方向强度和总功率。 | test/epd.test.mjs、qa/epd.py、docs/PHYSICS.md 第 11 节 |
| 多窗与布局 | 打开独立量测、三维联看或三视联看，分别锁定 S1、S2，旋转自由机位。拖动、调整大小、停靠并保存布局。重载后核对机位，改时间或参数时各窗同步。 | qa/windows.py、qa/viewports.py、test/window-layout.test.mjs |

## 时间、数据与交接

| 需求 | 操作与预期 | 复查位置 |
| --- | --- | --- |
| 左上快捷控制 | 实时与历史常显校正 UTC，点开看日期和纳秒。按发步进、快进退十发，无发次时按帧。固定工况显示单发循环 LOOP，底部「循环」默认关闭。时变模型显示模型发次。 | study/time-console.mjs、qa/unified.py |
| 主时间浮窗 | 拖动、固定、外点收起、快捷缩放、拖选、标尺、跨日筛选、最近使用和收藏。打开与关闭均不插入横条。用 fixtures/midnight.json 检查跨日。 | qa/fusion.py |
| 底部单发轴 | 腔体、光锡交互、等离子体与 FocusUp 共享时刻。用 fixtures/shots.json 载入三发十五帧。第 810000 发点 MP 对应第 3 帧，向前推进一发到 810001，EUV 峰没有源端标记。未测时刻保留最近一次选中的 UTC，单发模型只做估计。 | test/shot.test.mjs、qa/unified.py、docs/DATA_CONNECT.md 第 11 节 |
| 说明按需展开 | 点击打靶轴右端的圆圈 i。查看部件说明、文献或时间轴依据。外点、再点、关闭按钮或 Esc 收起，Esc 后焦点回到图标。检查三维、打靶轴和量测区外框保持原位。 | study/shot-info.mjs、qa/unified.py、qa/structure.py、qa/kit.py |
| 实时、回看、历史 | 使用内置虚拟流或本机网关。暂停时继续接收，回看再追到最新，验证导出和重新载入。记录使用整数纳秒和校正偏移，设备时钟准确度要单独测定。 | qa/connect.py、qa/gateway.py、docs/DATA_CONNECT.md |
| 设备与外部模型 | 经网关或记录接入几何、灰度、波形、指标。源端画面和本地参考分别标注。灰度图不能反推出三维体，需单独提供坐标与包络。执行器接口仅预演。 | connect/protocol.mjs、study/observed.mjs、study/fusion.mjs |
| 叠加和偏差 | 载入 fixtures/lab-run.json，切换本地、源端、叠加和偏差。核对第一帧已知偏移、P1 第六帧超时差、E3 第八帧质量异常和 CSV。无标定或无匹配时不能拿零填补。 | connect/compare.mjs、test/comparison.test.mjs、qa/fusion.py |
| 模板与指南 | 先查 docs/GUIDE_STATUS.md 和 docs/AGENT_HANDOFF.md，再按需读前端、接入、物理指南与 DESIGN.md。打开 preview/EUV-Frontend-Kit.html 可下载 16 个独立示例。修改后同步指南并检查版本。 | tools/guides.mjs、qa/kit.py、test/guides.test.mjs |
| 设计书与迭代 | 新界面从设计书第 46 页开始。8.1 调整控件和布局，8.2 核对比对质量，8.3 排除迟到结果，8.4 联动发次和说明浮层。8.5 固定时间轴高度，8.6 独立腔体与 A/B 操作，8.7 整发对照与量测对齐，8.8 全腔和局部联看。 | docs/EUV-Lab-Design.pdf、docs/QA.md、PLAN.md |

## 证据与现场边界

docs/SOURCES.md 按 S1–S72 列出原厂资料、论文、专利及各自的证据层级。相机和探测器采用多套公开实施例，未披露的方位、孔径与安装位置属于示例。不同方案不可合并成某一型号机台的安装清单。锡靶、稀化、发光与污染属于可复算的近似模型。外部几何目前显示为定向包络和光斑，内置等离子体按经验场积分。未用生产设备校准绝对 CE、辐射通量、像素响应或时延。交付验证使用虚拟源、离线记录和本机演示求解器。
