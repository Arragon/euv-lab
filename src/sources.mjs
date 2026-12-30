export const sources = [
  [
    "原厂资料",
    "ASML · Light & lasers",
    "https://www.asml.com/en/technology/lithography-principles/light-and-lasers",
    "约 25 µm 锡滴、70 m/s、每秒 50,000 次，预脉冲压扁锡滴后主脉冲形成等离子体。"
  ],
  [
    "原厂资料",
    "TRUMPF · EUV Drive Laser",
    "https://www.trumpf.com/en_US/solutions/applications/euv-lithography/euv-drive-laser/",
    "HPSM 双种子、约 100 W 预放大、四级 HPAC、在线计量、BTS 与 FFA。40 kW 是公开例值。"
  ],
  [
    "视频",
    "TRUMPF · EUV lithography",
    "https://www.trumpf.com/filestorage/TRUMPF_Master/Applications/EUV/TRUMPF-EUV-lithography-image-film.mp4",
    "抽帧查看 00:32、00:40、00:56 的光机结构和 01:20 的靶滴。用于形态参考，光束着色与尺寸均不据此标定。"
  ],
  [
    "专利",
    "US7491954B2 · Drive laser delivery systems for EUV light source",
    "https://patents.justia.com/patent/7491954",
    "图 1 与说明书描述带孔椭球收集器、双焦点、探测器和指向调节。专利体现一种实现途径。"
  ],
  [
    "论文",
    "Endo et al. (2007) · CO₂ laser-produced Sn plasma as the solution for high-volume manufacturing EUV lithography",
    "https://scispace.com/papers/co2-laser-produced-sn-plasma-as-the-solution-for-high-volume-408e7jie82?utm_source=chatgpt&utm_medium=tool",
    "摘要报道 4.5% 最高转换效率。只借作量级锚点，论文工况与本模型不同。"
  ],
  [
    "论文全文",
    "Reijers et al. (2018) · Laser-to-droplet alignment sensitivity",
    "https://doi.org/10.1063/1.5026950",
    "J. Appl. Phys.，DOI 10.1063/1.5026950。式 (1)–(4)、(8) 与图 3。采用归一化压力积分和相对展开率。实验为 1 µm Nd:YAG，跨波长应用未经标定。"
  ],
  [
    "论文",
    "Zakharov et al. (2021) · Influence of CO₂-laser pulse parameters",
    "https://scispace.com/papers/influence-of-co2-laser-pulse-parameters-on-13-5-nm-extreme-3tm4ys92zg?utm_source=chatgpt&utm_medium=tool",
    "二维辐射磁流体计算考察脉冲能量、形状、时宽和靶尺寸。此处没有复现该求解器。"
  ],
  [
    "书籍章节",
    "Mizoguchi & Fujimoto (2014) · Laser-Impact Metal Droplet EUV Source",
    "https://scispace.com/papers/8-08-laser-impact-metal-droplet-euv-source-gq09ibm40l?utm_source=chatgpt&utm_medium=tool",
    "章节摘要介绍双脉冲与碎屑抑制，具体抑制方案随系统而异。"
  ],
  [
    "专著",
    "Bakshi (ed.) · EUV Lithography, 2nd ed., SPIE Press (2018)",
    "https://doi.org/10.1117/3.2305675",
    "系统阅读索引，已核对书目信息，未从付费章节提取数值。"
  ],
  [
    "原厂资料",
    "ASML · EUV lithography systems",
    "https://www.asml.com/en/products/euv-lithography-systems",
    "13.5 nm、0.33 NA 与四倍缩小成像。0.55 NA 属于另一个平台。"
  ],
  [
    "原厂资料",
    "ASML · Lenses & mirrors",
    "https://www.asml.com/en/technology/lithography-principles/lenses-and-mirrors",
    "EUV 采用真空中的多层反射镜，反射损耗须逐面计入。"
  ],
  [
    "原厂资料",
    "ASML · Rayleigh criterion",
    "https://www.asml.com/en/technology/lithography-principles/rayleigh-criterion",
    "CD = k₁λ/NA。工艺因子影响分辨尺度，无法单靠 IF 功率预测印刷线宽。"
  ],
  [
    "专利",
    "US20110317256A1 · 共路双种子 MOPA",
    "https://patents.justia.com/patent/20110317256",
    "图 2–5 列出预、主种子合束后共用放大器的实施例。不同波长共用增益带，未据此推定具体机型的谱线。"
  ],
  [
    "专利",
    "US8462425B2 · 种子保护",
    "https://patents.justia.com/patent/8462425",
    "图 2A、2B、3 展示种子保护单元与放大器的位置。保护件在本工具中仅表示功能，不预测回光损伤。"
  ],
  [
    "专利",
    "US20140233005A1 · 种子脉宽控制",
    "https://patents.justia.com/patent/20140233005",
    "图 2、3、5 说明种子脉冲、电光调制与时宽调节。此处用等能量高斯包络表示时宽变化。"
  ],
  [
    "专利",
    "US8173985B2 · 光束传输与扩束",
    "https://patents.justia.com/patent/8173985",
    "图 3、4A、5A 描述折转镜、发散与准直曲面镜。以等效无焦扩束系统计算角放大率。"
  ],
  [
    "专利摘要",
    "Bergstedt 等 · 预光与主光的分束和再合束",
    "https://scispace.com/papers/system-and-method-for-separating-a-main-pulse-and-a-pre-3w62th2v10?utm_source=chatgpt&utm_medium=tool",
    "双分色元件间预光直通，主光经两次反射。可变形镜和可调镜用于整形与对准。只采用功能拓扑。"
  ],
  [
    "专利",
    "US20150083898A1 · 光幕检测与触发",
    "https://patents.justia.com/patent/20150083898",
    "图 4、5 说明照明光幕、探测器和触发定时。原型以触发残差为输入，不仿真反馈器。"
  ],
  [
    "专利",
    "US8138487B2 · 锡滴捕集器",
    "https://patents.justia.com/patent/8138487",
    "图 2B–2E 描述沿滴流设置接收口和内部导向面的捕集结构，抑制回溅。"
  ],
  [
    "专利",
    "US8198615B2 · 腔内气体管理",
    "https://patents.justia.com/patent/8198615",
    "图 5、8–11 给出气流、泵和挡流结构的不同实现。氢气缓冲与光学衰减分开解释。"
  ],
  [
    "论文全文",
    "Hernandez-Rueda et al. (2022) · Early-time hydrodynamic response",
    "https://scispace.com/papers/early-time-hydrodynamic-response-of-a-tin-droplet-driven-by-24wj63mu?utm_source=chatgpt&utm_medium=tool",
    "Phys. Rev. Research 4, 013142，图 7 及附录 B。展开与质心推进分配受照明条件影响，本工具仅保留初期等效速度。"
  ],
  [
    "论文摘要",
    "Rai et al. (2023) · Sn ions in H₂ buffer gas",
    "https://scispace.com/papers/evidence-of-production-of-kev-sn-ions-in-the-h2-buffer-gas-1kkwiek6?utm_source=chatgpt&utm_medium=tool",
    "所测氢气密度下锡离子电荷态改变而无明显能损，不能由气体光学厚度推断集光镜寿命。"
  ],
  [
    "论文摘要",
    "Nowak et al. (2013) · Multiline short-pulse CO₂ oscillator",
    "https://scispace.com/papers/multiline-short-pulse-solid-state-seeded-carbon-dioxide-4zcf16fsnz?utm_source=chatgpt&utm_medium=tool",
    "介绍量子级联种子、衍射合束和射频激励板条多程放大的独立实验方案，供比较，未拼入基线。"
  ],
  [
    "论文全文",
    "Liu et al. (2020) · Mass Loss from a Stretching Semitransparent Sheet of Liquid Tin",
    "https://doi.org/10.1103/PhysRevApplied.13.024035",
    "式 (9)–(10) 给出毛细制动和薄片体积分数。用初始径向速度代入，并给小形变加过渡，厚度用平均值。原实验为 Nd:YAG。"
  ],
  [
    "论文全文",
    "Liu et al. (2023) · Mass Partitioning in Fragmenting Tin Sheets",
    "https://doi.org/10.1103/PhysRevApplied.20.014048",
    "图 2、图 9、式 (7) 将液膜、液环、液丝和碎滴分开。脱落起点取 263/We，原研究的尺寸和照明与这里不同。中心残余并入主体。"
  ],
  [
    "论文全文",
    "Liu et al. (2022) · Speed of fragments ejected by an expanding liquid tin sheet",
    "https://doi.org/10.1103/PhysRevFluids.7.083601",
    "实验材料参数 ρ = 7000 kg/m³、σ = 0.54 N/m。图 4、5 支持用初始展开速度和毛细时间描述边缘运动。"
  ],
  [
    "论文全文 · 辐射流体模拟",
    "González et al. (2024) · On the role of target mass in extreme ultraviolet light generation from CO₂-driven tin plasmas for nanolithography",
    "https://doi.org/10.1063/5.0200206",
    "图 1、3、5。半径 200 µm 锡片，平顶光斑半径 175 µm。供锡不足时带内发射提前衰减。没有给出通用的 140 nm 线性阈值。"
  ],
  [
    "论文摘要",
    "Elg et al. (2016) · In situ collector cleaning and extreme ultraviolet reflectivity restoration by hydrogen plasma for extreme ultraviolet sources",
    "https://scispace.com/papers/in-situ-collector-cleaning-and-extreme-ultraviolet-1ipebmgnmh?utm_source=chatgpt&utm_medium=tool",
    "实验证明 Sn 在集光镜上凝结会降低反射率，原位氢等离子体清洗可恢复反射率。本文未用于设定设备清洗速率。"
  ],
  [
    "论文摘要",
    "Elg et al. (2017) · Modeling and measurement of hydrogen radical densities of in situ plasma-based Sn cleaning source",
    "https://scispace.com/papers/modeling-and-measurement-of-hydrogen-radical-densities-of-in-19zq9si9q5?utm_source=chatgpt&utm_medium=tool",
    "氢自由基浓度影响去锡过程。用独立的等效去除速率输入，不从气路光学厚度推断清洗。"
  ],
  [
    "论文摘要",
    "Suganuma et al. (2009) · Evaluation at the intermediate focus for EUV light source",
    "https://scispace.com/papers/evaluation-at-the-intermediate-focus-for-euv-light-source-339sph74n8?utm_source=chatgpt&utm_medium=tool",
    "IF 计量包括带内功率、单发能量稳定性与强度剖面。此处报告单发均值和光斑，不把慢漂移当作脉冲稳定性。"
  ],
  [
    "ASML-Cymer 论文全文",
    "Fomenkov et al. (2017) · Light sources for high-volume manufacturing EUV lithography: technology, performance, and power scaling",
    "https://doi.org/10.1515/aot-2017-0029",
    "图 7 为 NXE:3100 靶径与 CE，图 8 为改装 NXE:3300B 受控 210 W。图 13–16 对比盘靶、低密度靶与 5.5 sr 集光镜。第 7 节讨论缓冲气体。"
  ],
  [
    "光学常数表",
    "LBNL CXRO · Atomic scattering factors of Sn",
    "https://henke.lbl.gov/optical_constants/sf/sn.nff",
    "在 91.5395 和 93.0201 eV 之间线性插值 f₂，计算纯锡在 13.5 nm 的强度衰减长度。锡氧化物、表面粗糙和多层干涉另需标定。"
  ],
  [
    "厂商技术披露",
    "ASML · EUV products and business opportunity, Investor Day 2024",
    "https://investor.asml.com/static-files/de5fee1e-8c85-443b-a00d-8811b1d3c895",
    "第 9、31 页给出 1 µm 预光、1 µm 稀化及 10 µm 主光路线，不据此认定 RP/MP 采用同一种子。"
  ],
  [
    "厂商论文摘要",
    "Umstadter et al. (2023) · EUV light source for high-NA and low-NA lithography",
    "https://doi.org/10.1117/12.2657772",
    "已装客户现场的光源约 250 W。文中的 600 W 属于当时的研究系统。"
  ],
  [
    "厂商论文摘要",
    "Hummler et al. (2024) · High-power EUV light sources (>500W) for high throughput in next-generation EUV lithography tools",
    "https://doi.org/10.1117/12.3010463",
    "NXE:3800E 的功率提升同时涉及更高驱动功率、滴源、集光镜与等离子体控制。"
  ],
  [
    "厂商论文摘要",
    "Mizoguchi et al. (2014) · Sub-hundred Watt operation demonstration of HVM LPP-EUV source",
    "https://doi.org/10.1117/12.2046776",
    "Gigaphoton Proto #2 在 100 kHz 下披露等离子体功率 200 W 与 IF 洁净功率 43 W。摘要未详列角度口径。另一个 20 kHz 实验的 CE 不可混用。"
  ],
  [
    "厂商论文摘要",
    "Mizoguchi et al. (2021) · Update of >300W high power LPP-EUV source challenge IV for semiconductor HVM",
    "https://doi.org/10.1117/12.2574707",
    "Pilot #1 的 117 W 脉冲串内功率、95% 占空比和 111 W 平均功率。约 125 W 的另一次镜面实验报道退化率小于 0.15%/十亿发。"
  ],
  [
    "论文摘要",
    "Matsukuma et al. (2015) · Correlation between laser absorption and radiation conversion efficiency in laser produced tin plasma",
    "https://doi.org/10.1063/1.4931698",
    "同步测吸收和 CE，长延时下的 EUV 自吸收会使 CE 下降。几何截获不能单独解释 CE。"
  ],
  [
    "厂商论文摘要",
    "Wang et al. (2026) · First 1000 W in-band EUV power demonstration using laser-produced plasma technology",
    "https://doi.org/10.1117/12.3090469",
    "区分 250 W 的 NXE:3400B、文中提及的 600 W 产品和 1000 W 演示。讨论预脉冲波长和稀化脉冲变化。"
  ],
  [
    "厂商资料",
    "ASML · TWINSCAN NXE:3800E",
    "https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3800e",
    "0.33 NA，公开生产率按 30 mJ/cm² 给出。不能凭光源功率独立推断产量。"
  ],
  [
    "论文摘要",
    "Brandstätter et al. (2021) · Non-axisymmetric droplet irradiation effects on ion and extreme ultraviolet light emission",
    "https://scispace.com/papers/non-axisymmetric-droplet-irradiation-effects-on-ion-and-qvfzxs9h5a?utm_source=chatgpt&utm_medium=tool",
    "DOI 10.1063/5.0050927。Nd:YAG 偏心照射实验的方向性 EUV 与离子信号随角度变化。单一方向的变化不代表 2π 总 CE，未将该实验的增幅用于本模型。"
  ],
  [
    "工业光谱实验 · 全文",
    "Torretti et al. (2020) · Spectral characterization of an industrial EUV light source for nanolithography",
    "https://doi.org/10.1088/1361-6463/ab56d4",
    "ASML S2，10.6 µm，主光约 500 mJ。图 3 右下为 90° 口归一光谱，图 6 下为 Sn¹³⁺ / Sn¹²⁺ 辐射比推断的有效温度。已按 CC BY 3.0 读图、取整和插值。"
  ],
  [
    "模拟论文 · 全文",
    "Hemminga, Versolato & Sheil (2023) · Simulations of plasmas driven by laser wavelengths in the 1.064–10.6 µm range",
    "https://doi.org/10.1063/5.0125936",
    "图 1–3 区分吸收区、辐射区、激光反射和逸出、4π 与半球功率。CO₂ 情况激光光学厚度约为 1 量级，EUV 光学厚度约 0.5。球靶条件不能直接移植为工业盘靶常数。"
  ],
  [
    "散射实验 · 摘要",
    "Sato et al. (2017) · Spatial profiles of electron density, electron temperature, average ionic charge, and EUV emission",
    "https://doi.org/10.7567/JJAP.56.036201",
    "26 µm 锡滴、皮秒预光与 CO₂ 主光。集体汤姆孙散射实验在 Tₑ > 25 eV、nₑ 约 10²⁴ 至 2×10²⁵ m⁻³ 区域观察到强 EUV。不能当作开关阈值。"
  ],
  [
    "原子物理 · 全文",
    "Sheil et al. (2021) · Multiply-excited states and their contribution to opacity in CO₂ laser-driven tin-plasma conditions",
    "https://doi.org/10.1088/1361-6455/abcedf",
    "文中 36 eV、0.2 kg/m³ 的非 LTE 示例给出 nₑ=1.27×10²⁵ m⁻³。多重激发态间跃迁贡献约 66% 的带内不透明度，不等同于带内 CE。"
  ],
  [
    "角分布实验 · 全文",
    "Schupp et al. (2021) · Characterization of angularly resolved EUV emission from 2-µm-wavelength laser-driven Sn plasmas using preformed liquid disk targets",
    "https://doi.org/10.1088/1361-6463/ac0b70",
    "图 1(b) 和第 2 节给出两路靶影、四支光电二极管及背光。式 (1) 与图 2 提供角函数族。幂指数、方位及倾轴映射为跨波长示例。"
  ],
  [
    "原子物理 · 全文",
    "Torretti et al. (2020) · Prominent radiative contributions from multiply-excited states in laser-produced tin plasma for nanolithography",
    "https://doi.org/10.1038/s41467-020-15678-y",
    "多电荷态锡离子的多重激发态间跃迁构成主要贡献。13.5 nm 附近为密集跃迁的混合，不是单一发射谱线。"
  ],
  [
    "专利全文",
    "US12669756B2 · Gigaphoton · EUV sensors and angular emission",
    "https://patents.justia.com/patent/12669756",
    "图 4、10–13 区分 ES1–ES3 三个角度探头与集光镜接收范围。示例中的 55° 采样环、角响应及等权布置不是专利设备处方。"
  ],
  [
    "专利全文",
    "US8653491B2 · Aligning and synchronizing target material for optimum EUV light output",
    "https://patents.justia.com/patent/8653491",
    "图 4C、4D、5B 将靶位置、反射像与束腰相对位置分开。工作台保留几何瞄准、受照质心和 EUV 质心三个不同的量，不反推闭环。"
  ],
  [
    "专利申请全文",
    "US20260408579A1 · Gigaphoton · Extreme ultraviolet light generation apparatus and method",
    "https://patents.justia.com/patent/20260408579",
    "图 3、5–7、9–10 分开处理靶像、靶位置与主光聚焦位置。它们用于核对观察顺序和坐标关系，未把专利实施例作为标定值。"
  ],
  [
    "光学参考 · 全文",
    "R. Paschotta · Gaussian Beams · RP Photonics Encyclopedia",
    "https://www.rp-photonics.com/gaussian_beams.html",
    "按 1/e² 强度半径定义束腰。自由空间束宽关于束腰对称，波前曲率过腰变号。示意靶后线条不计等离子体折射。"
  ],
  [
    "光学参考 · 全文",
    "R. Paschotta · M² Factor · RP Photonics Encyclopedia",
    "https://www.rp-photonics.com/m2_factor.html",
    "采用等效波长 M²λ 计算二阶矩束宽。界面用等效圆高斯估计截获，M² 无法唯一确定真实横向光斑。"
  ],
  [
    "近轴光学 · 全文",
    "R. Paschotta · ABCD Matrix · RP Photonics Encyclopedia",
    "https://www.rp-photonics.com/abcd_matrix.html",
    "薄透镜和自由传播矩阵相乘，平行偏心 h 引起附加光轴位置 −sh/f。这里 f 为 500 mm 等效焦距，不代表实际末级镜组处方。"
  ],
  [
    "专利申请 · 全文",
    "US20120019826A1 · Alignment of light source focus",
    "https://patents.justia.com/patent/20120019826",
    "图 7A–7C 对照靶与焦平面的轴向位置。图 9 用反射光像的二阶矩比辅助调焦。本页由已知位置正向求解，未模拟该反馈测量。"
  ],
  [
    "专利 · 全文",
    "US12838534B2 · Laser beam metrology system, laser beam system, EUV radiation source, and lithographic apparatus",
    "https://patents.justia.com/patent/12838534",
    "图 3a–3b 及相对光束角度的描述区分两束光的方向、命中位置和先后时刻。用于独立支路与瞄准观测设计，三脉冲的角色另见 S33。"
  ],
  [
    "论文 · 摘要",
    "Tovar & Casperson (1995) · Generalized beam matrices: Gaussian beam propagation in misaligned complex optical systems",
    "https://scispace.com/papers/generalized-beam-matrices-gaussian-beam-propagation-in-4hx9p1xt9k?utm_source=chatgpt&utm_medium=tool",
    "失准光学系统使用扩展矩阵处理偏移和倾斜。本页只取一阶中心光线和等效束宽，忽略截光、像散和高阶像差。"
  ],
  [
    "专利全文",
    "Fomenkov & Ershov · EUV light source · US20070125970A1",
    "https://patents.justia.com/patent/20070125970",
    "图 2、3、3A 相关文字描述可互成 90° 的 CCD 60/62、等离子体亮斑 96 与集光镜外的 4 个探测器 154。未指定响应波段和绝对方位。"
  ],
  [
    "实验论文",
    "Tao et al. (2007) · Investigation of the interaction of a laser pulse with a preformed Gaussian Sn plume for an extreme ultraviolet lithography source",
    "https://doi.org/10.1063/1.2426883",
    "锡等离子体羽流的实验轮廓。这里只参考空间剖面形状，未移用到 CO₂ 主光的绝对密度和发射强度。"
  ],
  [
    "论文 · 摘要",
    "Boewering et al. (2005) · Metrology of laser-produced plasma light source for EUV lithography",
    "https://doi.org/10.1117/12.600809",
    "区别窄带 EUV 检测、宽带瞄准和带内针孔成像。带内图作为单独的模拟波段，非专利 CCD 的已知响应。"
  ],
  [
    "专利全文",
    "ASML · Method of improving measurement of energy of extreme ultraviolet radiation generated in a chamber · US10210963B2",
    "https://patents.justia.com/patent/10210963",
    "图 1–3 给出一对上下、两对侧向探测器，保护管对准辐照区。图 4 讨论掠反射误差。未给出完整机台坐标和电响应。"
  ],
  [
    "专利全文",
    "ASML · US20250306476A1 · Metrology and control system",
    "https://patents.justia.com/patent/20250306476",
    "图 5、第 0127–0138 段与权项 12。三台光源中 PP 与汽化脉冲共用部分量测，主光另一路。共享测量不等于共源。"
  ],
  [
    "专利全文",
    "ASML · US12363818B2 · EUV radiation system including maximizing droplet velocity change transverse to main pulse propagation",
    "https://patents.justia.com/patent/12363818",
    "图 3–4、权项 2、3、5。按预光偏心和靶速度变化调节光斑间距、时间间隔或两者。70 m/s 联动是工作台假设。"
  ],
  [
    "专利全文",
    "Cymer · US7518787B2 · Drive laser for EUV light source",
    "https://patents.justia.com/patent/7518787",
    "图 3A–3D 和第 5–6 栏。CO₂ 弱先导峰与强主峰可属同一脉冲，可用同轴光路。未把早期整形方案等同量产 RP。"
  ],
  [
    "实验论文 · 摘要",
    "Sun et al. (2023) · Simultaneous observation of laser-induced tin droplet two-dimensional deformation",
    "https://scispace.com/papers/simultaneous-observation-of-laser-induced-tin-droplet-two-2kz2oohzp7?utm_source=chatgpt&utm_medium=tool",
    "两路同步阴影成像可以区分侧视压扁、推进与前视展开。只采用同步观测原则，具体视线角度取自 S46。"
  ],
  [
    "实验论文 · 摘要",
    "Meijer et al. (2022) · The transition from short- to long-timescale pre-pulses: Laser-pulse impact on tin microdroplets",
    "https://scispace.com/papers/the-transition-from-short-to-long-timescale-pre-pulses-laser-15tqkkpy?utm_source=chatgpt&utm_medium=tool",
    "区分长脉冲成片与短脉冲空化。本次只覆盖成片区间，不能直接外推皮秒空化。"
  ],
  [
    "实验论文 · 摘要",
    "Tomita et al. (2017) · Time-resolved two-dimensional profiles of electron density and temperature of laser-produced tin plasmas for extreme-ultraviolet lithography light sources.",
    "https://scispace.com/papers/time-resolved-two-dimensional-profiles-of-electron-density-1l7ccnb08i?utm_source=chatgpt&utm_medium=tool",
    "汤姆孙散射显示电子密度和温度随时间与位置变化，部分条件下密度中空。时间轴的二阶矩近似无法恢复全部空心结构。"
  ],
  [
    "原子数据",
    "NIST · Atomic Data for Tin (Sn)",
    "https://physics.nist.gov/PhysRefData/Handbook/Tables/tintable1.htm",
    "中性锡第一电离能 7.34392 eV。仅用于约束主光新增电离电子数的上限，不能替代多级电离动力学。"
  ],
  [
    "实验论文 · 摘要",
    "Giovannini & Abhari (2013) · Three-dimensional extreme ultraviolet emission from a droplet-based laser-produced plasma",
    "https://scispace.com/papers/three-dimensional-extreme-ultraviolet-emission-from-a-152fotls7j?utm_source=chatgpt&utm_medium=tool",
    "多方位测量 13.5 nm、2% 带宽下的辐射分布。有限条视线不能直接求和得到半球功率。"
  ],
  [
    "实验论文 · 摘要",
    "Giovannini & Abhari (2014) · Effects of the dynamics of droplet-based laser-produced plasma on angular extreme ultraviolet emission profile",
    "https://scispace.com/papers/effects-of-the-dynamics-of-droplet-based-laser-produced-4k3oavowdn?utm_source=chatgpt&utm_medium=tool",
    "锡滴等离子体动力学影响角分布。当前角权重固定于单发，无法预测随时间变化的各向异性。"
  ],
  [
    "实验论文 · 摘要",
    "Tao et al. (2005) · Dynamic imaging of 13.5 nm extreme ultraviolet emission from laser-produced Sn plasmas",
    "https://scispace.com/papers/dynamic-imaging-of-13-5-nm-extreme-ultraviolet-emission-from-47y54a69xv?utm_source=chatgpt&utm_medium=tool",
    "13.5 nm 动态成像需要选带光学与分时诊断。普通宽带自发光图不能直接当作 EUV 辐射图。"
  ],
  [
    "实验论文 · 摘要",
    "Tao et al. (2004) · Temporally resolved Schwarzschild microscope for the characterization of extreme ultraviolet emission in laser-produced plasmas",
    "https://scispace.com/papers/temporally-resolved-schwarzschild-microscope-for-the-490kc55bys?utm_source=chatgpt&utm_medium=tool",
    "分时 Schwarzschild 显微镜的 4% 带宽属于特定实验。当前 2% 带内图为虚拟投影，不等同该仪器的响应。"
  ],
  [
    "专利全文",
    "Systems and methods for laser-to-droplet alignment · US20230269858A1",
    "https://patents.justia.com/patent/20230269858",
    "双路同步 DFC 从不同角度拍摄燃料靶。借鉴同一靶态的跨视角比对，不推断 SCAM 的相机内参、像素朝向或实际视场。"
  ]
]
