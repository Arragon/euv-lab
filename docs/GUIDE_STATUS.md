# 本地 Agent 指南索引 · 9.5.0

本页由 tools/guides.mjs 生成。项目有 138 个纳入跟踪的实现文件。每次变更先读目标指南，更新后运行同步和检查。指纹只判断对应文件是否有变更，内容是否正确仍需对照界面和协议验收。

| 影响范围 | 对应文档 | 文档指纹前 12 位 |
| --- | --- | --- |
| 前端部件、导航与交互 | [docs/FRONTEND.md](FRONTEND.md) | 6a771bbc694d |
| 色彩、样式和模板 | [DESIGN.md](../DESIGN.md) | c49c7ad11157 |
| 实时、记录、回放和接入 | [docs/DATA_CONNECT.md](DATA_CONNECT.md) | 3e4350932c40 |
| 物理计算与坐标 | [docs/PHYSICS.md](PHYSICS.md) | 434fbb70dac4 |
| 配置、参数目录和远程发布 | [docs/CONFIG.md](CONFIG.md) | 381b36eb6d7e |
| 开发工作流和版本 | [docs/AGENT_HANDOFF.md](AGENT_HANDOFF.md) | 2661d99642bd |

## 当前契约

- 工况 5.2.0 包含 61 个模型参数，另有 link 和 sync 两个控制字段。
- 历史记录使用 euv-run/1。外部求解使用 euv-model/1。传输示例见 [lab-run.json](../fixtures/lab-run.json)，跨日对照用 [midnight.json](../fixtures/midnight.json)，同发多帧用 [shots.json](../fixtures/shots.json)。
- [前端模板](../preview/EUV-Frontend-Kit.html) 共 17 组，入口与下载都可离线使用。

| 模板 ID | 示例 |
| --- | --- |
| actions | [按钮与操作反馈](../preview/EUV-Frontend-Kit.html#actions) |
| segments | [分组切换与开关](../preview/EUV-Frontend-Kit.html#segments) |
| parameter | [数值、单位与滑杆](../preview/EUV-Frontend-Kit.html#parameter) |
| choice | [选择器、单选和只读字段](../preview/EUV-Frontend-Kit.html#choice) |
| commands | [场景工具条与二级菜单](../preview/EUV-Frontend-Kit.html#commands) |
| dialog | [设置、确认与撤销](../preview/EUV-Frontend-Kit.html#dialog) |
| status | [数据质量与恢复](../preview/EUV-Frontend-Kit.html#status) |
| table | [结果表与筛选](../preview/EUV-Frontend-Kit.html#table) |
| wave | [EPD 波形与时间轴](../preview/EUV-Frontend-Kit.html#wave) |
| camera | [相机卡片与观察方向](../preview/EUV-Frontend-Kit.html#camera) |
| module | [完整模块 · 参数、读数、复位与导出](../preview/EUV-Frontend-Kit.html#module) |
| window | [窗口与标签组](../preview/EUV-Frontend-Kit.html#window) |
| transport | [左上角时间控制与浮窗](../preview/EUV-Frontend-Kit.html#transport) |
| shot | [主时间与打靶循环](../preview/EUV-Frontend-Kit.html#shot) |
| config | [配置选择与差异预览](../preview/EUV-Frontend-Kit.html#config) |
| regression | [仿测回归与共同视场](../preview/EUV-Frontend-Kit.html#regression) |
| residual | [量测叠加与偏差](../preview/EUV-Frontend-Kit.html#residual) |
