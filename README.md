# 汽车产业研究台（DSH 插件）

仓库：<https://github.com/pn1024/dsh-automotive>
npm：<https://www.npmjs.com/package/dsh-plugin-automotive>

```bash
# 从 npm 安装（DSH 插件管理器 install_bundle，target 填包名）
pnpm add dsh-plugin-automotive
```

把「政策原文 + 月度销量 + 上市公司财报 + 行情」做成一个可下钻、可出报告、能对外的汽车产业研究工作台。

做成 DeepSeek Harness（DSH）插件：左侧栏一个入口，打开是深色控制台面板；
同时向模型暴露 6 个工具，可以直接问「九月有哪些智能网联政策」「奇瑞上个月出口多少」。

> 原则：**没有可核验来源的数据不展示、不估算、不进报告。** 所有政策都带官方原文链接，所有销量都能回到车型明细。

## 功能

- **政策库**：国务院政策文件库、湖南省政府文件搜索、省工信厅、省发改委、国家法律法规数据库，共 78 条国内政策，全部带官方原文链接与正文
- **条款级证据**：从官方正文按段落抽取条款，标注作用对象、方向、是否含量化指标，点击回到原文该段
- **政策强度 PSI**：`100 × (1 − e^(−Σ(工具权重 × 层级系数 × 新鲜度) / 18))`，按月计算，90 天半衰期，不做跨月累加
- **月度销量**：懂车帝公开销量榜（零售/上险口径），全国、新能源、12 个品牌、264 条车型明细
- **奇瑞专项**：官网公告口径的集团销量、出口、新能源、分品牌明细（21 个月）
- **上市公司**：行情（东方财富）+ 季度财报 + 业绩预告 + 机构评级 + 一致预期与目标价 + 季报 PDF（巨潮资讯）
- **政策-财报联动**：政策按季度聚合，与 A 股 5 家整车企业季度财务同向对照
- **报告**：Markdown 报告（带质检：章节完整性、引用覆盖率、模糊表述、篇幅）+ 公文格式 Word 研究报告（GB/T 9704 版式）。
  **Word 由同一份 Markdown 渲染**，两者章节、数据、结论完全一致，不再各写一套。
- **三层分析**：宏观（政策供给）/ 中观（市场与区域结构）/ 微观（企业与条款证据），
  面板有三列卡片、报告有三章，每条结论都挂证据编号，可穿透到原文或数据来源
- **数据留痕**：每次写盘前自动快照到 `data/archive/`，可一键回滚

## 数据源

| 数据 | 来源 | 覆盖 |
|---|---|---|
| 国内政策 | 国务院政策文件库 | 65 条（2020-11 ~ 2026-09） |
| 湖南政策 | 湖南省政府门户文件搜索 | 7 条 |
| 湖南政策 | 湖南省工业和信息化厅规范性文件 | 2 条 |
| 湖南政策 | 湖南省发展和改革委员会通知公告 | 2 条 |
| 湖南法规 | 国家法律法规数据库（地方性法规） | 3 条 |
| 销量 | 懂车帝公开销量榜 | 2026-01 ~ 2026-10 |
| 奇瑞官方 | 奇瑞控股官网新闻中心 | 21 个月 |
| 行情 | 东方财富 push2 | 10 家，10 分钟缓存 |
| 季度财报 | 东方财富数据中心 | 10 家 × 8 期 |
| 业绩预告 | 东方财富 | A 股 5 家 |
| 机构评级 / 目标价 | 东方财富研报库 | A 股 5 家 |
| 一致预期 EPS | 东方财富 | A 股 5 家 × 4 年 |
| 季报 PDF | 巨潮资讯 | A 股 5 家 × 6 份 |

**明确拿不到的数据**（已实测，不估算、不编造）：
分省汽车销量（懂车帝城市参数无效、湖南省统计局空壳、国家统计局 403、海关验证码）、
省厅部分栏目（JS 壳或 404）、欧盟政策（EUR-Lex 需 SPARQL）。

## 安装

需要 DeepSeek Harness（DSH）。

```bash
# 本地目录方式（推荐）
cd ~/.dsh/profiles/<你的 profile>
# 在 package.json 的 dsh.profile.bundles 里加入本地插件路径，
# 或在插件管理器里安装 auto-policy-plugin 目录
```

插件结构：`cordis.patch.yml` 注册 `auto-policy`，`package.json` 声明 `dsh.bundle.patch` 与 `dsh.client`。

## 使用

### 面板

左侧栏点击「汽车政策」打开控制台。可以：

- 选月份、选品牌，所有 KPI 跟着变
- 点任一数字下钻到构成它的记录（政策、车型、品牌、公式）
- 「国内政策全库」按年份筛选、按标题/机构/工具搜索、滚动浏览
- 条款文字点击展开全文，右列「原文 ↗」直达官方页面
- 「生成报告」按当前选择出报告，结果缓存本地不重复消耗；需要最新版点「重新生成」

### 模型工具

| 工具 | 作用 |
|---|---|
| `policy_search` | 按关键词/地区/层级/工具/日期检索政策 |
| `policy_read` | 读某条政策全文、条款、版本、官方链接 |
| `policy_analyze` | 按宏观-中观-微观分层分析，返回结论 + 证据 id + PSI |
| `policy_report` | 生成月度 Markdown 报告并落盘 + 质检 |
| `policy_library_stats` | 政策库概览（条数、层级、工具、地区、销量月份） |
| `auto_stock_quotes` | 国产汽车整车与生态公司行情 |

### 数据抓取脚本

```bash
cd auto-policy-plugin

# 政策
node scripts/ingest.mjs --pages=2 --content          # 国务院政策文件库
node scripts/ingest-hunan.mjs --pages=3              # 湖南省政府门户
node scripts/ingest-gxt.mjs --pages=7                # 省工信厅（PowerShell 通道）
node scripts/ingest-fgw.mjs --pages=25               # 省发改委（PowerShell 通道）
node scripts/ingest-flk.mjs                          # 国家法律法规数据库
node scripts/ingest-plans.mjs --pages=4              # 「十五五」专项规划中的汽车条款

# 市场数据
node scripts/sales-dongchedi.mjs --months=10         # 懂车帝销量
node scripts/ingest-chery.mjs                        # 奇瑞官方公告
node scripts/ingest-financials.mjs
node scripts/ingest-overseas.mjs
node scripts/ingest-overseas-sales.mjs
node scripts/ingest-overseas-totals.mjs             # 西班牙 ANFAC + 俄罗斯 AEB 总量（pdfplumber）             # 西班牙等只有总量的市场
node scripts/ingest-kba.mjs                      # 德国 KBA 分品牌注册量（xlsx）          # 英国 SMMT / 挪威 OFV 分国销量                # 海外汇率（每日可跑）与关税清单核验                   # 财报 + 预告 + 评级 + 一致预期 + PDF

# 运维
node scripts/sources.mjs check                       # 数据源健康检查
node scripts/backup.mjs snapshot                     # 数据快照
node scripts/smoke.mjs 2026-09 100000 奇瑞            # 回归测试
node scripts/build-research-docx.mjs                 # 生成 Word 研究报告
python scripts/md_to_docx.py --md reports/x.md --out reports/x.docx   # 任意 Markdown 转公文版式
python scripts/polish_report_docx.py --docx reports/x.docx            # 补页码、表题居中、表注小字
```

### 报告

- Markdown：`policy_report` 工具或面板「生成报告」，落盘到 `reports/`
- Word：`node scripts/build-research-docx.mjs`，输出到 `data/reports/`，公文格式（A4，页边距 37/35/28/26mm，标题二号小标宋、正文三号仿宋、一级标题三号黑体、二级标题三号楷体）
- 专项调研报告（非月度）：先写 Markdown，再用 `scripts/md_to_docx.py` 渲染、`scripts/polish_report_docx.py` 收尾（页码单页居右双页居左、表题居中、表注小四、落款右对齐），版式与月度报告一致

## 目录结构

```
auto-policy-plugin/
├── index.js              # 宿主半边：6 个工具 + 面板数据路由
├── client.js             # 浏览器半边：左侧栏入口 + 控制台面板
├── cordis.patch.yml      # 插件注册
├── lib/
│   ├── store.js          # 数据加载与口径过滤（缓存指纹覆盖全部数据文件）
│   ├── analyze.js        # 宏观/中观/微观分层分析
│   ├── overview.js       # 面板载荷、全库列表、全库概览
│   ├── clauses.js        # 条款抽取（中英双语规则）
│   ├── indicators.js     # PSI 与工具结构
│   ├── brand.js          # 品牌专项
│   ├── linkage.js        # 政策-财报季度对照
│   ├── market.js         # 行情
│   ├── report.js         # 报告渲染与质检
│   └── sources.js        # 指标来源表
├── scripts/              # 抓取、体检、快照、报告生成
└── data/                 # 政策、销量、财报、快照（archive/）
```

## 已知限制

- 政策正文抽取不是版式无关的爬虫，附件型政策只能看到通知正文
- 懂车帝是零售/上险口径，不能与厂商批发量、奇瑞集团公告数相加或直接比较
- 品牌「政策相关度」是关键词匹配，不是弹性估计；报告里标为非因果
- PSI 权重是研究先验，适合看同口径相对变化，不适合当绝对政策力度
- 分省销量、奇瑞出口分月明细（部分月份）、欧盟政策仍未接入
- 省工信厅、省发改委只认 Windows `Invoke-WebRequest`（Node 与 curl 均被拒），且频繁超时需重试

## 数据口径

| 数据 | 口径 | 不能和谁相加 |
|---|---|---|
| 懂车帝销量 | 零售/上险（终端） | 厂商批发量、奇瑞集团公告数 |
| 奇瑞集团公告 | 集团批发，含出口 | 国内上险量 |
| 奇瑞港股上市公司 | 奇瑞汽车股份（9973.HK） | 集团口径 |
| 财报 | A 股营业总收入/归母净利；港股营业额/股东应占溢利；各自本币 | 不做汇率折算 |
| PSI | 研究先验权重 | 不是绝对政策力度 |

## 分发与上架

- 本地打包：`cd auto-policy-plugin && pnpm pack` → `dsh-plugin-automotive-1.0.0.tgz`（约 0.42 MB）
- 上架 DSH 插件市场：先 `pnpm publish --access public`，再向 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 提 PR
- 完整步骤、PR 条目模板与发布前自检清单见 [PUBLISH.md](PUBLISH.md)
- 插件市场提交文件与 PR 描述模板见 [docs/awesome-submission.md](docs/awesome-submission.md)

## 许可证

代码 MIT。数据来自公开政府网站与公开行情接口，版权归原发布方，仅作研究参考，不构成投资建议。