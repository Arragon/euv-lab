# 控制后台与配置接口 · EUV Lab 9.5

[完整参数目录](config-fields.json) · [可载入的 S1 配置](../examples/config-s1.json) · [命令行客户端](../examples/config-client.mjs) · [采集、回放和外部模型](DATA_CONNECT.md)

## 快速试用　改一项静态值和两项实时设定

1. 打开量测工作台，选择「实时」接收虚拟流，再点右上角齿轮。左上角的滑杆图标切换静态参数，波形图标切换实时状态。前者按系统与部件查看标定值，后者按运行输入、结果与回读展示，帧号与读数同步刷新。
2. 载入 [混合配置](../examples/config-mixed.json)。也可分别修改 S1 极角、种子能量和 X 指向。搜索跨区，切换时保留勾选和修改。仅勾选一项不会把采样期间的自然波动当成更改。预览时固定一帧作基准。
3. 点「预览差异」。默认只显示变化项。示例把 S1 极角设为 85°，种子能量设为 56 µJ，X 指向设为 42 µrad。静态配置和实时下发各占一组。示例中的 IF 功率 300 W 仅作归档演示，未用于替换源端结果。
4. 点「保存并下发」。先保存并核对本地静态配置，再由执行器通道提交变更的实时设定。查看新帧回读，必要时「导出回执」。遇到超时或偏差，点「重新回读」只查询原请求。新帧确认前不要重复下发。已保存静态项在下发失败时仍然有效，可从个人库恢复原值。
5. 普通仿真或回归 B 使用同一份文件时，运行输入只提交给模型。历史记录与回归 A 保持原样。接收停止或切到回看时，请先恢复最新实时帧。设备未授权的字段会阻止混合提交，可返回编辑后取消这些字段。虚拟源可以测试全部 63 个运行输入。真实设备的允许范围与回读契约见 [执行器接入第 9 节](DATA_CONNECT.md)。

![实时状态分区](figures/control-runtime.png)
![混合配置的独立差异预览](figures/control-dispatch.png)
![新帧逐项回读](figures/control-receipt.png)

## 1　修改一项后核对影响

打开 `preview/EUV-Lab-Metrology.html`，点顶栏右上角齿轮。左栏点「腔内量测 → PCAM · P1」，或直接搜索 `cymer.P1.theta`。数值单位是度。在默认配置下把 135 改为 118，输入时自动选中该行。更改名称，点星号可在保存时收藏。

![系统参数、层级选择、当前值与草稿](figures/control-panel.png)

点「预览差异」。此时还没有写入。先看「有变化」，再核对「仅存档」和「全部所选」的数目。点「返回编辑」或按 Esc 可继续修改。确认后点「保存并刷新」，当前工作台重新计算并重绘，不重置布局。进入 FocusUp 选择 P1，核对卡片角度、观察方向和投影。要复原，可重新载入原配置，或只搜索这一项再点「本页恢复默认」并预览。

![独立差异预览，区分真正改动和只存档项](figures/control-review.png)

| 任务 | 操作和生效范围 |
|---|---|
| 单个参数、部件或子系统 | 勾选行、部件或系统前的复选框。点名称只导航。部分选中时父级显示横线。 |
| 全局硬写值 | 切到「静态参数」后选「全选静态」，排除模型运行输入、计算结果和源端回读。表格的「源端 · 只读」与「计算值 · 只读」区分两种来源。 |
| 全部参数 | 选当前可用字段。缺失的实测量不会用零或模型值补齐。 |
| 搜索后批量选取 | 搜索名称、路径、部件。表头选择当前列表。切换搜索不会丢掉已选项。「已选」集中复核，「清空」只清选择。范围快捷按钮会替换选区。 |
| 只导出 | 命名后点「导出所选」。得到 JSON，无需先保存。导出的是本次选中的草稿和取样读数，计算结果不会被误标为改参后的结果。 |
| 载入一部分 | 点「载入本地配置」或从「配置库」载入。先清空，重新勾选文件内的一组或几项，再预览。不在文件里的值保持原样。 |
| 实时工况试改 | 实时跟随时可直接修改已授权设定。「全选实时」包括运行输入、计算结果和可用回读。仅需试算时，可「复制到仿真」后改。回归里修改模型 B，A 保持原始记录。 |
| 最新采样存证 | 单独点「导出实时状态」。取点击时的当前帧、游标和量测门，不取编辑草稿。暂停、回看时取正在查看的记录。 |

「配置库」按时间保存命名快照，可按名称搜索，点星号加入或移出「我的收藏」。同名保存保留不同记录。载入会进入编辑，替换未存草稿前有提示。浏览器按来源保存个人库、静态设置与普通仿真输入，回归覆盖仅在相应会话生效。切换浏览器、主机、端口或离线文件，请用 JSON 转移。浏览器禁用存储时按页面提示导出，多个标签同时修改时保留草稿，先导出再刷新。清除站点存储会清掉个人库。

![历史与收藏列表](figures/control-library.png)

## 2　字段所有权与物理约定

共 527 个目录项。可无源打开时通常有 513 个。目录的 `id` 是稳定路径，`system` 与 `part` 用于批选，`label` 和 `title` 仅显示。数值以 `unit` 为准，`min/max` 包含边界，`integer` 要求整数，`choices` 取从 0 起的序号。`value` 是默认值。`remoteWritable` 只指静态配置服务的权限。writeChannel 为 config、actuators 或 null。actuators 表示可路由到执行器，仍需核对当前流授权。

| 类型 | 项数 | 谁有权更新 |
|---|---:|---|
| static | 230 | 当前页面的配置编辑器、网关静态配置发布。含激光、传输、锡滴、等离子体、集光与 IF、扫描、腔内量测和诊断成像。 |
| input | 63 | 本地仿真和回归 B 可编辑。实时跟随时按授权交给执行器下发，配置接口拒绝写入。 |
| output | 220 | 本地求解器计算，随选区存档。实时模式在预览时统一取样。 |
| source | 最多 14 | 原始帧中的标量回读，涵盖 IF、CE、剂量、时间、帧号、形貌和执行器。只读。 |

`POST /v1/frames` 仍是原始数据写入入口。配置服务从不投送帧，也不改写时间戳、历史、量测图像或执行器回读。`/v1/actuators/preview` 仍只预演。配置文件中即使带有只读数值，加载也不能赋值给求解结果。执行入口为 POST /v1/actuators/apply，仅受理所选运行输入。X/Y/Z 回读旁的「调设定」可跳到对应设定值。调整已选静态项后需要新计算值时，先保存，再导出实时状态。

- 坐标按 5.2.0 的公开约定，+X 沿下落，+Y 横向，+Z 从 PF 到 IF。传感器位置以 PF 为原点，用距离和方向指定。θ 从 −Z 起算，φ 从 +X 朝 +Y 计。roll 旋转图像平面，offsetU、offsetV 为物方偏移，单位 µm。
- `schupp.S1/S2`、`cymer.P1/P2` 为相机。EPD 按参考布局分别为 `schupp.E1–E4`、`cymer.E1–E4`、`asml.E1–E6`，分别对应 S46、S57、S60。相同编号分开配置。三套布局是可切换的参考方案，不能据此推断单台设备有 14 个探头。
- 相机采用物方正投影，移动入瞳距离不等于变焦，视宽另设。EPD 的入瞳直径、距离、视场会影响接收。默认几何、带宽与模型系数是示例值，需用现场标定替换。大幅改变视轴或滚转后，若双视图不再符合固定标定的共同竖轴条件，将提示需重新标定，保留单幅图像，停止给出不适用的重建。
- `gate.S.ref`、`gate.P.ref`、`gate.E.ref` 分别控制 SCAM、PCAM、EPD。0 跟随游标，1 至 5 为 PP、RP、MP、主峰、EUV 峰。`offset` 以 ns 为单位。锁定时只采用同一发内匹配的数据。实测缺帧要检查曝光和参考事件。
- 目录涵盖工作台的工况、标定和结果。数学常数、数值积分精度、文献原始记录、示意 CAD 尺寸、样式和固件命令不作为可写机台参数。详见[物理说明](PHYSICS.md)与[来源](SOURCES.md)。

## 3　两种文件

`euv-lab/config@1` 的最小示例可直接存为 UTF-8 JSON。名称去掉首尾空白后须为 1 到 80 个字符。字段使用扁平路径，值为有限 JSON 数字。界面还可附带 created、favorite 和 context。单文件和网关单次请求上限均为 4 MiB。

```json
{
  "format": "euv-lab/config@1",
  "name": "S1 观察方向",
  "values": { "schupp.S1.theta": 86, "schupp.S1.offsetU": 12 }
}
```

`euv-lab/state@1` 用于溯源。`created` 是导出时刻，`ppNs` 是当前发内游标，`model` 包含本地工况、计算结果及单位，`calibration` 为静态全量，`scene` 为本地计算几何。连接记录时查看 `frame` 中的源端时间、序号、输入、量测与回读。`samples.S/P/E` 各自记录可用的门时刻、相对 MP 的偏移、所用帧和量测，`issue` 提示缺测或质量问题。纳秒绝对时间字段应保留原十进制字符串，不能转成双精度数字后再存。该文件不能作为配置导入，也不替代完整回放记录。分享前检查是否包含实测数据。

## 4　外部接入与试跑

使用 Node.js 24，在项目根目录工作。完整包已含预览文件。重新构建先执行 `npm ci` 和 `npm run build`。以下试跑使用专用 SQLite 文件，先在进程环境设置独立、随机的 `CONFIG_TOKEN`，客户端使用相同的值。请用系统的密钥管理方式注入，勿填入 HTML、版本库或查询串。网关只监听 127.0.0.1，默认端口 4317，可用 `PORT` 调整。

```bash
# 运行用户为普通开发用户，在项目根目录的终端一执行
# 确认已向当前进程注入配置令牌
: "${CONFIG_TOKEN:?请先设置 CONFIG_TOKEN}"
# 启动独立试验库，已有库会沿用历史
LAB_DB=./config-trial.sqlite npm run gateway
```

用浏览器打开 http://127.0.0.1:4317/ 。另开终端并注入同一个令牌。客户端仅使用 Node 内置库，`CONFIG_URL` 默认为此地址。以下版本号假定试验库为空，非空时按实际返回的 latest 和 version 填写。

```bash
# 运行用户为普通开发用户，在项目根目录的终端二执行
# 查看已发布版本 version、发布序号 generation 和最新已存版本 latest
node examples/config-client.mjs
# 只预览差异，不写入
node examples/config-client.mjs --file examples/config-s1.json --select part:schupp.S1
# 以版本 0 为基准保存并收藏，得到版本 1，工作台暂时不变
node examples/config-client.mjs --file examples/config-s1.json --select part:schupp.S1 --base 0 --favorite
# 发布版本 1，观察已打开的网关页面
node examples/config-client.mjs --refresh 1
# 单独改一项，保存后直接发布版本 2
node examples/config-client.mjs --set cymer.E1.distance=600 --name 'E1 距离试验' --base 1 --publish
# 将活动配置切回出厂状态，历史中的版本 1 和 2 都保留
node examples/config-client.mjs --refresh 0
```

验收时在 S57 布局选 E1，入瞳直径 4 mm 保持不变。距离从 400 mm 到 600 mm，接收立体角由约 78.54 µsr 变为 34.91 µsr。发布 0 后恢复。`--set`、`--select` 可重复。客户端拒绝携带凭据跳转。远端连接应使用经授权的 HTTPS 反向代理或安全隧道，并限制访问源。试验库不可替代机台安全系统。

## 5　HTTP 接口

所有路径以 `/v1/config` 为根。仅设置 `CONFIG_TOKEN` 后启用，不能与 `INGEST_TOKEN` 相同。除活动快照外均需 `Authorization: Bearer <CONFIG_TOKEN>`。写请求增加 `Content-Type: application/json`。浏览器只接受同源调用。可访问网关者能读取活动静态参数，部署时对整个网关进行访问控制，不在配置内存放密钥。

| 请求 | 参数与返回 |
|---|---|
| GET /v1/config/schema | 返回 format、sections、fields，与构建时生成的字段目录对应。 |
| GET /v1/config | 默认返回最新已存快照，含 version、name、created、favorite、values。可加 `?version=0&select=part:schupp.S1`。查询可重复 select。0 为只读出厂基线。 |
| GET /v1/config/history | items 按版本倒序，每页最多 100 条，附 version、generation、latest。`?favorite=1&before=101` 只取小于 101 的收藏。下一页 before 用上一页末项版本。 |
| GET /v1/config/active | 返回当前活动快照及 generation。`?since=3` 命中时只返回 version、generation、unchanged=true。此入口无令牌，供工作台读取。 |
| PATCH /v1/config | 发送 baseVersion、name、values。可带 select、favorite、refresh。将选中的静态字段合到最新已存版本，保存完整新版本，返回新快照、changed 路径、activeVersion 和 generation。 |
| POST /v1/config/import | 发送 baseVersion 和 config 文件对象，或以 fromVersion 指定一个已存版本。两者互斥。可带 select、name、favorite、refresh。默认沿用来源名称，收藏由本次 favorite 指定。返回结构同 PATCH。 |
| POST /v1/config/favorite | `{"version":1,"favorite":true}`，取消用 false。返回更新的记录。出厂版本不可收藏。 |
| POST /v1/config/refresh | `{"version":1}` 将该版本的整套静态值发布给工作台，返回活动快照。可重复发布或切回旧版，每次 generation 加一。 |

**范围。** `select` 是非空字符串数组，省略时选来源中全部项。可以使用精确 id、`part:schupp.S1`、`system:laser`、`kind:static`、`all`，多个选择取并集。每个选择须在来源中命中。系统 ID 见目录中的 sections。工作台的文件、历史、收藏和 EUVConfig.stage 自动分流。若单独调用静态配置 API 或命令行配置客户端，混合文件须仅选静态项，例如 `["kind:static"]`。同时添加 `"all"` 会扩大范围并导致拒绝。导入前对文件格式和所有路径做校验。

**并发与回退。** baseVersion 必须等于最新已保存的版本，可能与当前生效版本不同。默认 refresh=false，单独发布时明确传版本号。若需要在旧版上继续修改，先把旧的整套值 import 为新的头版本。典型导入请求为 `{"baseVersion":2,"fromVersion":1,"select":["part:schupp.S1"],"name":"只还原 S1","refresh":true}`，其他值继承版本 2。发布回滚只切换活动指针，不删除版本。

**失败处理。** 错误为 JSON，读取 error。400 表示 JSON、字段、请求大小、取值、版本不存在或组合约束错误。403 表示未启用、令牌不符或跨源。404 表示路径与方法不匹配。409 返回 latest，重新读取最新版本，再让调用方核对差异，不要盲重试。若写后超时，先查询 history 和 active。空范围、未知键、字符串数字、越界、整数项小数、只读项写入均拒绝。`scam.span` 可为 0 自动或至少 50 µm，`amp.ppRef` 必须小于 `amp.ppCeiling × amp.efficiency`。一次写入由 SQLite 事务处理，校验失败不会产生半条配置。

## 6　生效次序与扩展规则

1. 浏览器个人库与静态网关库分开。界面保存的静态配置仅更新当前浏览器，选中的实时设定另走执行器。离线文件和开发静态服务器不会轮询网关。由启用配置服务的网关提供的工作台会在上次请求完成约 1.8 秒后再查询。首次加载已发布版本或收到新的 generation 时，该版本的整套静态配置覆盖本页静态值。已有个人历史保留。远程返回成功仅表示网关已发布，不代表所有终端已刷新。
2. 后台打开期间新版本会等待。遇到新版本提示时先导出所选，再关闭后台同步，重新载入草稿并核对。工作台断线时保留现值。要确认某终端已生效，用 `EUVConfig.state().calibration` 对照 active.values。实时参数仍走原通道。
3. 浏览器可调用 `window.EUVConfig.schema()` 取字段数组，`capture(name,select)` 取配置，`stage(config,select)` 仅载入编辑草稿，`state()` 即时取状态。下面的脚本不会自动提交。

```js
const c = window.EUVConfig.capture("检查 PCAM 观察角", ["part:cymer.P1"])
c.values["cymer.P1.theta"] = 118
window.EUVConfig.stage(c, ["cymer.P1.theta"])
```

4. 网关内置 `/v1/model` 求解使用当前发布的静态参数，在一次同步调用结束后恢复，避免污染采集。`MODEL_MODULE` 导出的 `solve(q,p,{signal,configuration})` 需由接入者明确消费 `configuration?.values` 并记录版本。未启用时该配置可缺省。请勿跨异步请求共享可变标定，也不要将浏览器的本地草稿当作服务器活动值。
5. 新增静态参数先在 `src/calibration.mjs` 声明系统、部件、稳定 ID、单位、默认值和边界，将值接入实际计算、投影和需要的 Worker。`src/config.mjs` 管理读写归属、组合校验和选区。新增实时量只接到原协议与只读映射。修改字段语义时需考虑已存 JSON 和 SQLite 快照，禁止复用旧键表达新单位。
6. 修改后核对 `test/config.test.mjs`、`qa/config.py`、`qa/config-views.py`、qa/actuators.py 和模板 `config`。同步指南后构建，检查自动生成的 `docs/config-fields.json`，用单项修改、选区外不变、错误回退、远程刷新、恢复基线五类场景验证。
