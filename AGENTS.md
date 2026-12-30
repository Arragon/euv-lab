# 本地开发入口

## 9.5 控制后台

静态与实时的目录、勾选和回读见 docs/CONFIG.md、docs/DATA_CONNECT.md 第 9 节。按 src/config.mjs 的 destination 和 splitSelection 分流。禁止写采集帧、将运行值塞入静态发布、把受理结果当作设备回读，或将回读重试变成重复下发。实际下发须由独立授权的现场适配器执行。测试使用隔离库和虚拟适配器，不接生产设备。保持实时对话框不暂停接收。前端、指南和模板同改，至少运行 test/actuators.test.mjs、qa/config.py、qa/config-views.py、qa/actuators.py 与 qa/kit.py。

## 9.4 控制后台

先读 docs/CONFIG.md。静态参数从 src/calibration.mjs 注册，输入、结果和源端回读由 src/config.mjs 分权。界面与网关复用同一目录，勿手改 docs/config-fields.json。配置只读源帧，回归只修改 B，真实下发和采集沿用原通道。修改配置、网关、传感器标定时，同时核对计算、Worker、观察线、仪表、重建和离线包。同步 docs/CONFIG.md、前端与接入指南、模板 config、验收记录，执行 test/config.test.mjs、qa/config.py 和 qa/config-views.py。校验跨标签页、发布待同步、仅存档和回滚，切勿把令牌或本地记录入库。

## 9.3 工作区

先核对 docs/GUIDE_STATUS.md、docs/AGENT_HANDOFF.md、docs/FRONTEND.md 的 9.3 部分，按 docs/ACCEPTANCE.md 验证。标签组状态见 study/window-tabs.mjs，控制栏见 study/editor-dock.mjs，接入统一使用 study/windows.mjs。换标签只共享窗口几何，禁止覆盖其他标签的取景、仪表状态和当前帧。回归数据入口在 study/regression.mjs，A 来源只读，网关结果和本地预览分别标识。涉及此流程时运行 qa/workspace.py、qa/regression.py、qa/windows.py、qa/viewports.py、qa/kit.py 和 test/window-layout.test.mjs。不要将布局和业务数据一起保存。

## 当前版本 9.5 的同步规则

优先读取 docs/GUIDE_STATUS.md 和 docs/AGENT_HANDOFF.md 的 9.5 部分。以下约定应用到后续部件、功能和设计变更。

- 量测时刻锁定见 study/gates.mjs、connect/shot.mjs 和 docs/DATA_CONNECT.md 第 11.5 节。主游标、各组相机曝光、EPD 波形采样须区分。固定相对时刻时不能跨发取图、挪动主游标或以接收时间代替事件时间。变更后复测 qa/unified.py、qa/fusion.py、qa/regression.py、qa/kit.py 及 test/shot.test.mjs。仅内置虚拟源可增加模拟曝光。

- 仿测回归的配对与空间解算分别位于 connect/regression.mjs、src/recognition.mjs、src/emission.mjs。回归作为工作台图层，复用窗口管理，原始量测 A 只读。逐帧可覆盖个别参数，切源清除覆盖。图层和窗口桥接见 study/reg-bridge.mjs、study/reg-field.mjs。界面在 study/regression.mjs、reg-view.mjs、reg-plots.mjs。读 docs/DATA_CONNECT.md 第 12 节。不能用上报 scene、预测位置或预测灰度填补缺失的 A。修改后同时运行 test/regression.test.mjs、qa/regression.py、qa/kit.py、qa/fusion.py，重建两个独立入口。离线样例为 fixtures/stereo.json，更新来源或输入分布须换记录编号。
- 在同一次变更内更新对应本地 Agent 指南。新增、修改、移除或调整入口均需写清当前行为、涉及文件、旧用法迁移、边界与验收步骤。删除的控件不要继续出现在当前操作说明中。
- 前端和模板变更更新 docs/FRONTEND.md。颜色、布局、交互和复用准则同步 DESIGN.md。通用组件同时改 kit/examples.mjs、study/ui-kit.css 或 study/components.mjs 中相应实现，更新 qa/kit.py 的示例验证。
- 变更时间轴、数据来源或腔体图层时，保持顶部 UTC 优先及底部发内游标联动。更新 shot 模板、docs/DATA_CONNECT.md 第 11 节、docs/PHYSICS.md、qa/unified.py 和 test/shot.test.mjs。严禁用记录序号替代发次。腔体共用 FocusUp 的物理状态，保留独立绘制。修改腔内光轴或滴列必须运行 test/chamber.test.mjs，并分别检查全腔、打靶区和 FocusUp。

- 修改打靶区时，保留独立相机和全腔机位。先查 study/target-view.mjs、study/chamber-life.mjs、study/windows.mjs 和 docs/FRONTEND.md 的「打靶区窗口」。更新 window 示例和 qa/kit.py，运行 qa/target.py 与 qa/target.py webgl2。保持源端单帧、预测残影、中心光轴相交与能量截获的语义区分。
- 时间与对比功能涉及 study/time-console.mjs、fusion.mjs、observed.mjs 和 connect/compare.mjs。改动时同时检查数据手册、前端规范、两组模板与 qa/fusion.py。新协议示例必须换记录 ID，旧历史保留。
- 采集、回放、求解器、量测和控制接口更新 docs/DATA_CONNECT.md。协议或工况改变时同步示例、兼容性和迁移测试。物理变化更新 docs/PHYSICS.md。工作流或版本变化同步 docs/AGENT_HANDOFF.md 和 README.md。
- 先看 npm run guides:check 的差异。检查实际界面、程序、示例与文档一致后执行 npm run guides:sync，随后运行 npm test、npm run build 和适用的浏览器回归。构建和测试会复核指纹。不能手改、删除、绕过基线或仅改空白让检查通过。
- 交付需带 docs/guide-lock.json、docs/GUIDE_STATUS.md、完整模板和对应文档。列出已通过的交互、未连接的设备或未验证的现场条件。9.5 使用桌面工作台，浏览器只向已授权网关申请下发。

先读 README.md、PRODUCT.md 和 docs/AGENT_HANDOFF.md。显示规范见 DESIGN.md，物理契约见 docs/PHYSICS.md，来源编号见 docs/SOURCES.md。

- src/ 是无界面的模型、光路、诊断、工况接口和文献数据。test/ 用 Node 内置测试运行器。
- study/ 是独立交互原型。workbench.html、style.css、workbench.mjs 组成工作台。assembly.mjs 定义 CAD 示意组件，lab.mjs 负责 WebGL、相机和光束，plots.mjs 将传感器采样着色。aim.mjs 负责靶面交互，src/pointing.mjs 定义两轴指向、归零、对靶和同工况对照。
- preview/index.html 是构建结果，勿直接修改。改源文件后运行 npm test 和 npm run build。qa/browser.py 为可选浏览器回归，执行方式见 docs/QA.md。
- examples/ 提供基准与 +100 µrad 的工况对。模型变化时记录版本差异和新增证据，并复验测试和示例。在界面中保留假设提示和结果单位。禁止把演示量标为设备读数。
- 当前交互版本供设计评审。单屏结构和科技白方向按用户要求设置。进入生产工作前与用户确定范围和验收目标。

2.0.0 增加 src/interaction.mjs、study/sections.mjs、study/guide.mjs 和 qa/structure.py。旧工况迁移、参考面和测试规范见 docs/AGENT_HANDOFF.md。

3.0.0 将锡靶形态、质量、分区吸收、趋势放入 src/evolution.mjs。study/visibility.mjs 和 study/readings.mjs 分别处理外观和结果显示。新增 qa/layers.py。修改光路或输出后，核对 examples/ 九组文件与 docs/PHYSICS.md 的比较表。

3.1.0 物理校验的入口为 src/validation.mjs、study/validation.mjs。读 docs/validation/README.md。历史工况与实验图读数禁止随新模型自动覆盖。应先运行 node qa/validation.mjs，核对假设、参考面和各项差额。

4.0.0 腔内交互由 src/pulses.mjs、study/pulses.mjs 和三维阶段视图共享。详见 docs/PHYSICS.md 第八节和 docs/AGENT_HANDOFF.md。新增 qa/pulses.py。回放示例共十二组，保留历史数据。稀化模型尚无实机标定。

5.0.0 单发计算见 src/plasma.mjs，独立论文对照见 src/spectroscopy.mjs。阅读 docs/PHYSICS.md 第九节与 docs/AGENT_HANDOFF.md 末节。新增 qa/plasma.py 和三个工况，共十五组。用户界面、能量预算、传感器、CSV 和三维画面须共享同一工况。保留 S42 对照偏差与适用区间。

5.1.0 增加 src/focus.mjs、src/focus-scan.mjs、study/focus-scene.mjs、study/focus-readings.mjs、study/compat.mjs。见 docs/PHYSICS.md 第十节和 docs/AGENT_HANDOFF.md 末节。主入口和独立离线文件均由 npm run build 生成。执行 qa/focus.py 核对离线回放、两类横移、三脉冲和文件导出，示例共十六对。

5.1 测量扩展保留工况格式。先看 docs/PHYSICS.md 第十一节、docs/AGENT_HANDOFF.md 末节。改相机或测量要跑 qa/lock.py、qa/metrology.py、qa/plasma.py 和原回放。区分公开观测角和假设的安装方位，不把模拟通道标成实机通道。

5.2.0 以后优先阅读 docs/PHYSICS.md 第 12 节和 docs/AGENT_HANDOFF.md 的 5.2 节。内部求解坐标和对外 XYZ 不同。不要直接传导出 inputs 给 simulate。改动后检查 17 组回放、qa/linked.py、qa/camera.py、qa/focus.py、qa/lock.py 和 qa/metrology.py。

5.3.0 的单发时间轴、三组光路与 +Y 剖面见 docs/PHYSICS.md 第 13 节和 docs/AGENT_HANDOFF.md 末节。工况协议沿用 5.2.0。修改时序、投影及显示层请执行 qa/timeline.py，保持离线文件与网页导出一致。

5.4.0 的入口为 preview/EUV-Lab-Metrology.html 或 /#live。读 docs/AGENT_HANDOFF.md 最后一节、docs/PHYSICS.md 第 14 节。工况沿用 5.2.0。主视图和时间轴的 PCAM、EPD 及功率读数共享 src/live-diagnostics.mjs。修改后同时检查 qa/live.py、qa/metrology.py、qa/timeline.py 和 qa/layers.py。

## GitHub 同步

每次更新完成并验证后，直接将本次变更同步到仓库 Arragon/euv-lab 的 main 分支。沿用仓库现有可见性，检查远端更新，禁止强推。版本发布时附完整 ZIP 和离线 HTML。
