# IKIVIY 三角洲行动工具：免费 API 与 GitHub 数据源整理

> 本文面向当前仓库的五个工具模块：**改枪图鉴、地图情报、物资市场、任务图鉴、战术工具**。
> 重点是“能免费使用、可自动化接入、尽量有 GitHub 可追溯来源”。
>
> **重要口径：**“公开可访问”“免费额度”“开源代码”“允许复制/缓存/再分发”不是同一件事。本文把“已确认”“候选待核验”“不建议接入”分开，不把网页入口冒充成 API，也不把没有许可证的数据直接当成可复用数据。

## 1. 结论先看

### 最值得马上采用

1. **当前仓库自己的 JSON + GitHub Pages**：零密钥、同源、最适合改枪码和静态资料。
2. **获准使用的 GitHub 静态 JSON/CSV + GitHub Actions**：定时拉取、校验、生成快照，再由 Pages 提供给前端。
3. **GitHub REST API / Contents API**：用于管理员侧发现仓库、读取文件元数据和生成 raw 下载地址；不应让每个访客高频搜索。
4. **raw.githubusercontent.com 或 jsDelivr 固定 commit/tag**：适合低频读取固定版本的数据文件，但不提供数据授权，也不是实时行情 API。

### 当前最有价值的 Delta Force 专用候选

| 优先级 | 仓库/来源 | 可用于 | 当前判断 |
|---|---|---|---|
| A | [HuaHenry/Awesome_Delta_Force](https://github.com/HuaHenry/Awesome_Delta_Force) | 社区改枪码 CSV | GitHub 元数据标注 MIT；数据量小、结构清晰，适合先做候选导入。仍需确认各 CSV 内容的来源和再分发许可。 |
| A- | [Zhoyi011/delta-force-core](https://github.com/Zhoyi011/delta-force-core) | 武器、配件、装备、子弹、物品；TypeScript/NPM 数据库 | README 展示 MIT 徽章，GitHub 仓库元数据的 license 字段却未识别为 SPDX；使用前必须读取 LICENSE 并确认数据授权。 |
| B | [K12f/df-dicuss](https://github.com/K12f/df-dicuss) | 交易行、价格历史、任务、地图、密码等线索，另有图片 | GitHub 元数据标注 Apache-2.0；当前未确认稳定 JSON API，适合作为研究线索和外链，不宜直接当实时 API。 |
| B- | [Entropy-Increase-Team/delta-force-plugin](https://github.com/Entropy-Increase-Team/delta-force-plugin) | 物品、任务、价格、制造、计算器 API 文档和本地资源 | AGPL-3.0；文档显示需要 API Key，且有 free/pro tier。不是匿名免费公共 API；可研究字段和协议，不能把其账号接口直接放进前端。 |
| C | [coolxi-tech/deltaforce_map_api](https://github.com/coolxi-tech/deltaforce_map_api) | 研究地图/服务器扫描类能力 | GitHub 未识别许可证，README 更偏服务器探测 API，不是已经准备好的官方地图点位 JSON；不建议直接接入。 |
| C | [l1n6yun/DeltaForceAPI](https://github.com/l1n6yun/DeltaForceAPI) | 游戏数据、QQ/微信/WeGame 登录等 SDK | GitHub 未识别许可证，包含登录鉴权和账号相关能力；不是本项目需要的免费匿名数据 API，避免接触账号令牌。 |
| 不采用 | [delta-code.cn/api/loadouts](https://delta-code.cn/api/loadouts) | 改枪码接口线索 | 本次直接请求返回 **403 Forbidden**，不能视为公开免费接口。 |

### 最终推荐架构

```text
已获准的 GitHub/表格/人工资料
          ↓ GitHub Actions 定时同步、校验、记录版本
仓库内 data/*.json（静态快照）
          ↓ GitHub Pages / 同源请求
IKIVIY 前端直接读取

实时行情（若取得授权和 Token）
          ↓ 后端/Worker 代理、缓存、限流、过期标记
IKIVIY /api/market/*
          ↓
前端；上游故障时回退到最近一次快照
```

---

## 2. 按当前工具模块整理

| 模块 | 当前仓库状态 | 推荐的免费/低成本数据形态 | 推荐来源顺序 | 是否适合前端直连 |
|---|---|---|---|---|
| 改枪图鉴 | 已有 `data/builds.json`、腾讯表快照、KDocs 快照及 `/api/tables` | 同源 JSON、获准 GitHub CSV/JSON、公开表格定时快照 | 当前仓库 → Awesome_Delta_Force → 人工审核表格 | 是；优先同源 |
| 地图情报 | 当前是官方地图与 TH.GL 外链，六张地图硬编码，未保存点位 | 获授权的游戏地图 JSON/图片、版本化点位快照 | 官方地图外链 → 获授权静态数据 → 自建像素坐标 | 静态快照可以；第三方隐藏接口不可以 |
| 物资市场 | 当前主要是小涛查/Orzice 外链，本机计算器为手填价格 | 授权行情 API + 后端缓存；无 API 时使用带时间戳快照 | Orzice API 文档 → 合作方接口 → GitHub 快照 | 需要 Token 的必须后端代理 |
| 任务图鉴 | 当前是外链和本机清单，没有本地任务数据库 | 版本化 `tasks.json`，记录赛季、地区、更新时间和来源 | 获授权社区数据 → 人工整理 → 外链降级 | 静态 JSON 可以 |
| 战术工具 | 预算、路线、清单大多已在本机完成 | 物品/弹药/护甲/制造配方静态数据；TTK 在本地计算 | delta-force-core → AGPL 插件资源仅作研究 → 自建校验快照 | 适合同源静态数据 |

---

## 3. 已确认的免费技术方案与接口

### 3.1 当前仓库自己的静态数据

仓库地址：

- <https://github.com/ikiviysc-ops/delta-force-loadout-archive>

当前已存在的可用文件：

```text
/data/builds.json
/data/tables.json
/data/tables/tbl_02945b7c4806de6d.json
/data/weapon-assets.json
```

GitHub Pages 部署后可使用类似地址：

```text
https://ikiviysc-ops.github.io/delta-force-loadout-archive/data/builds.json
https://ikiviysc-ops.github.io/delta-force-loadout-archive/data/tables.json
```

**优点**

- 无 API Key；
- 前端同源读取，不需要 CORS 代理；
- Git 提交天然保留版本；
- 可以在构建前做 JSON Schema 校验；
- 适合 GitHub Pages 的静态部署和手机访问。

**限制**

- 不是实时数据；
- 只有提交/部署后才更新；
- GitHub Pages 不适合用户账号、实时行情写入、社区点赞和高频查询；
- 数据是否能发布，仍取决于原始表格/素材的授权。

### 3.2 GitHub REST API

#### 搜索仓库

```http
GET https://api.github.com/search/repositories?q=delta+force+data
GET https://api.github.com/search/repositories?q=deltaforce+map+api
GET https://api.github.com/search/repositories?q=delta+force+loadout
GET https://api.github.com/search/repositories?q=三角洲行动+数据
```

#### 读取仓库元数据

```http
GET https://api.github.com/repos/{owner}/{repo}
```

可得到：默认分支、最近更新时间、许可证字段、是否归档、Stars、语言等。

#### 读取目录和文件元数据

```http
GET https://api.github.com/repos/{owner}/{repo}/contents/{path}?ref={branch}
```

返回通常包含 `download_url`，可用于生成低频静态同步任务。

#### 读取固定版本的 raw 文件

```text
https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}
```

**限制与建议**

- 普通未认证 REST 请求通常约为 **60 次/小时/IP**；认证用户通常约为 **5,000 次/小时**；Search API 另有更严格的限制。上线前以 GitHub 当前文档为准；
- 访客前端不要对 GitHub Search API 做逐字搜索；
- 需要 Token 的 GitHub 请求必须在后端执行；
- 生产数据应固定 `tag` 或 commit SHA，不要直接依赖 `main`；
- 用 `ETag`/`If-None-Match`、缓存和批量读取减少调用；
- GitHub API 只是传输/发现渠道，不代表仓库数据可以复制或再分发。

官方文档：

- [REST API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [Search repositories](https://docs.github.com/en/rest/search/search#search-repositories)
- [Repository contents](https://docs.github.com/en/rest/repos/contents)
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

### 3.3 GitHub raw 与 jsDelivr

GitHub raw：

```text
https://raw.githubusercontent.com/{owner}/{repo}/{commit-sha}/data/items.json
```

jsDelivr：

```text
https://cdn.jsdelivr.net/gh/{owner}/{repo}@{commit-sha}/data/items.json
```

适合：

- 低频读取固定版本的静态 JSON/CSV；
- 发布经过审核的弹药参数、物品索引、任务快照；
- 在 GitHub Pages 前端加载公开依赖。

不适合：

- 实时交易行情；
- 高频查询；
- 没有许可证的数据镜像；
- 把 `main` 当作稳定 API 契约。

参考：<https://www.jsdelivr.com/github>

### 3.4 GitHub Actions 定时快照

建议使用 GitHub Actions 做“同步器”，而不是让玩家浏览器直接抓取上游网页：

```yaml
on:
  schedule:
    - cron: "17 */6 * * *"
  workflow_dispatch:
```

同步任务至少应做：

1. 只访问白名单来源；
2. 校验 HTTPS、响应大小、JSON Schema 和字段类型；
3. 写入 `fetchedAt`、`sourceUpdatedAt`、`patch`、`region`、`license`；
4. 上游失败时不覆盖上一次成功快照；
5. 通过 Pull Request 或自动提交保留变更记录；
6. 不在日志输出 Token、Cookie、个人账号或完整响应中的敏感字段。

适合按小时/每天更新的行情快照、任务、物品、制造配方和弹药资料，不等于实时 API。

---

## 4. GitHub 专用候选逐项核验

### 4.1 Awesome_Delta_Force：改枪码优先候选

仓库：<https://github.com/HuaHenry/Awesome_Delta_Force>

已确认的结构：

```text
data/冲锋枪.csv
data/射手步枪.csv
data/狙击枪.csv
data/突击步枪.csv
```

README 给出的字段包括：

```text
title, weapon, price, code, description, contributor
```

可直接读取的示例地址：

```text
https://raw.githubusercontent.com/HuaHenry/Awesome_Delta_Force/<tag-or-commit>/data/冲锋枪.csv
https://raw.githubusercontent.com/HuaHenry/Awesome_Delta_Force/<tag-or-commit>/data/突击步枪.csv

> 上面是固定版本的写法示例；当前 `main` 仅适合人工浏览验证，生产同步必须替换成已审核的 tag 或 commit SHA。
```

GitHub 元数据：

- 公开仓库；
- 默认分支 `main`；
- license 字段为 MIT；
- 数据文件体量较小，适合先做人工审核导入；
- 项目 README 说明改枪码来自社区贡献。

**接入建议**

- 先下载 CSV，做字段清洗和重复方案合并；
- 保留 `contributor`、原始 URL、commit SHA 和抓取时间；
- 不要直接覆盖当前 `data/builds.json`，先落到独立来源，例如 `data/sources/awesome-delta-force/`；
- MIT 主要约束代码/仓库许可证，社区提交的改枪码、图片和署名内容仍要单独核验。

### 4.2 delta-force-core：战术数据优先候选

仓库：<https://github.com/Zhoyi011/delta-force-core>

已确认的内容线索：

```text
src/data/ammo.ts
src/data/attachments.ts
src/data/equipment.ts
src/data/items.ts
src/data/operators.ts
src/data/weapons/
index.json
```

README 说明它提供：

- 干员；
- 武器；
- 配件；
- 装备；
- 子弹；
- 物品；
- 搜索和随机抽取工具；
- NPM 包和 `unpkg` JSON 读取示例。

相关入口：

- <https://github.com/Zhoyi011/delta-force-core>
- <https://www.npmjs.com/package/delta-force-core>
- <https://unpkg.com/delta-force-core/index.json>

**许可证注意**

README 展示了 MIT 徽章，但 GitHub 仓库元数据的 `license` 字段没有被识别为 SPDX。接入前必须读取仓库中的 `LICENSE`，并确认“代码许可证”和“游戏数据/图片许可证”是否一致。许可证没有核清之前，只把它当作研究和字段设计参考，不自动复制数据。

**接入建议**

- 优先吸收数据结构和字段命名；
- 对弹药、武器和配件做本地版本化快照；
- 结合当前项目的 `patch`、`mode`、`region` 字段；
- TTK 由本站基于固定数据计算，不直接宣称第三方数值是官方实测。

### 4.3 df-dicuss：行情/任务研究线索

仓库：<https://github.com/K12f/df-dicuss>

GitHub 元数据：

- 公开仓库；
- license 字段为 Apache-2.0；
- README 首页很简短；
- 仓库描述涉及交易行价格监控、价格历史、工艺品、任务、地图、密码和利润；
- 有 `items/` 图片目录和“物价分析”目录；
- 当前没有从仓库元数据确认出稳定公开 JSON API。

**接入建议**

- 作为“人工研究入口”和外链来源；
- 先检查 `物价分析` 目录是否为脚本、截图还是数据文件；
- 不要因为仓库有 Apache-2.0 就默认其中第三方游戏图片可以复制；
- 价格必须记录地区、模式、时间和价格口径，不能混入当前改枪码的参考价。

### 4.4 delta-force-plugin：有 API 文档，但不是匿名免费接口

仓库：<https://github.com/Entropy-Increase-Team/delta-force-plugin>

许可证：GitHub 元数据为 **AGPL-3.0**。

API 文档：

- [Delta-Force-API-DOCS.md](https://github.com/Entropy-Increase-Team/delta-force-plugin/blob/main/Delta-Force-API-DOCS.md)
- [Orzice API 文档入口](https://work-api.apifox.cn/llms.txt)

文档可以确认的方向包括：

- WebSocket 价格订阅；
- `price:gun`、`price:ammo`、`price:all` 等价格频道；
- 物品/装备/武器等 API；
- 任务系统、制造材料、价格历史、计算器等功能线索；
- 文档中的 API Key、客户端标识和 free/pro tier 语义。

文档中出现的接口形态示例：

```text
GET /df/record/subscription?platformID=...&clientID=...
GET /df/record/stats
WebSocket /ws?key=...
```

**结论**

- 这是值得优先联系/核验的行情接口线索；
- 不能据此承诺“永久免费”；
- API Key 必须由后端保管；
- 不要复用示例中的 token、Cookie、账号参数；
- 上线前需确认免费额度、缓存/再分发权、商业展示、历史数据保存期限、地区和限流规则；
- AGPL 只说明插件代码的开源义务，不能替代上游游戏数据的授权。

### 4.5 deltaforce_map_api：不是可直接拿来用的地图数据 API

仓库：<https://github.com/coolxi-tech/deltaforce_map_api>

README 与目录显示它是 NestJS 服务，涉及：

- Ray/WebSocket 服务器探测；
- 数据库和 Redis；
- `GET /servers`、`GET /servers/:id`、`GET /servers/:id/probe` 等服务扫描接口；
- 需要 `APP_KEY` 的写入/管理接口。

GitHub 未识别许可证。

**结论**

它不是当前项目要找的“地图底图、楼层、撤离点、任务点位 JSON”。除非得到作者授权并明确服务用途，否则不要把它作为地图数据源，也不要把服务器探测能力接到公开页面。

### 4.6 DeltaForceAPI：账号型 SDK，不适合作为本项目数据源

仓库：<https://github.com/l1n6yun/DeltaForceAPI>

描述涉及：

- 游戏数据；
- 微信/QQ/WeGame 登录鉴权；
- Steam 封禁查询等接口。

GitHub 元数据未识别许可证。它与本项目的“匿名浏览公开资料”目标不匹配，尤其不应引导用户提交游戏账号、Cookie、QQ/微信令牌或登录二维码。

### 4.7 delta-code.cn：本次实测不可匿名调用

候选接口：<https://delta-code.cn/api/loadouts>

本次直接请求结果：

```text
HTTP 403 Forbidden
```

因此只能作为“存在接口线索”记录，不列入免费可用 API；不要在前端循环重试，也不要尝试绕过访问控制。

---

## 5. 现有第三方来源的准确定位

| 来源 | 当前能确认的类型 | 免费/公开 API 结论 | 处理方式 |
|---|---|---|---|
| [腾讯官方互动地图](https://df.qq.com/cp/a20240729directory/m/index.html) | 官方网页工具 | 未确认公开数据 API、许可或批量导出 | 保留官方外链，作为版本核对入口 |
| [TH.GL](https://deltaforce.th.gl) | 第三方地图、图鉴、弹药/TTK 页面 | 当前仓库只确认网页和预览图 CDN，未确认公开 JSON、额度和许可 | 外链或取得授权后缓存，不猜隐藏接口 |
| [TH.GL 预览图 CDN](https://cdn.th.gl/delta-force/map-tiles/Dam_Iris/preview.webp) | 静态图片 | 公开 URL 不等于允许批量镜像/再分发 | 先核验条款，必要时构建时下载获准素材 |
| [Orzice / 小涛查](https://orzice.com) | 市场、弹药、制造、任务等网页 | API 文档存在，但免费额度和再分发权未在本项目中确认 | 行情只能后端代理，保留页面降级 |
| [Orzice API 文档](https://work-api.apifox.cn/llms.txt) | API 文档 | 需要 API Key；不是匿名公开接口 | 申请/确认套餐后再接入 |
| [腾讯公开表](https://docs.qq.com/sheet/DSWV2QWFZUENXZnRE?tab=phalkl) | 公开表格 | 访客可读不等于稳定公共 API | 当前服务端导入，做快照和权限边界 |
| [金山公开表](https://www.kdocs.cn/l/cjTRH8Q8lsOm) | 公开表格页面 | 当前依赖浏览器复制流程，不是稳定匿名 JSON API | 服务端导入，记录更新时间和失败回退 |

---

## 6. 建议的数据统一格式

无论来源是 GitHub、表格还是 API，进入本站前都转成统一格式；不能直接把上游响应塞进前端。

### 物品/市场

```json
{
  "id": "item-stethoscope",
  "name": "听诊器",
  "category": "loot",
  "region": "cn",
  "mode": "hazard-operations",
  "season": "S12",
  "price": {
    "type": "observed_lowest",
    "value": 0,
    "currency": "game-credit"
  },
  "source": "https://...",
  "sourceUpdatedAt": null,
  "fetchedAt": "2026-01-01T00:00:00Z",
  "stale": false,
  "codeLicense": null,
  "dataLicense": "unknown",
  "redistributionPermission": "verify-before-redistribution"
}
```

### 任务

```json
{
  "id": "task-example",
  "name": "任务名称",
  "region": "cn",
  "season": "S12",
  "mapIds": ["Dam_Iris"],
  "prerequisiteIds": [],
  "objectives": [],
  "reward": null,
  "source": "https://...",
  "sourceUpdatedAt": null,
  "fetchedAt": "2026-01-01T00:00:00Z",
  "codeLicense": null,
  "dataLicense": "unknown",
  "redistributionPermission": "verify-before-redistribution"
}
```

### 地图点位

```json
{
  "id": "dam-iris-extract-01",
  "mapId": "Dam_Iris",
  "floor": "surface",
  "kind": "extraction",
  "position": { "x": 0.42, "y": 0.67 },
  "label": "撤离点名称",
  "patch": "S12",
  "source": "https://...",
  "sourceUpdatedAt": null,
  "codeLicense": null,
  "dataLicense": "unknown",
  "redistributionPermission": "verify-before-redistribution"
}
```

地图不能只保存一个经纬度。必须同时记录：底图版本、楼层、坐标原点、坐标单位、缩放比例、适用地区/模式和补丁版本。

---

## 7. 免费接入的分级清单

### 绿色：可以直接做

- 当前仓库同源 JSON；
- 自己维护的 GitHub Pages 静态 JSON；
- 已确认许可证且允许再分发的 GitHub CSV/JSON；
- 已确认代码许可证、数据许可证和再分发权限，并固定 tag/commit 的 GitHub raw/jsDelivr 文件；
- 本地 TTK、预算、净收益计算；
- GitHub Actions 定时生成静态快照。

### 黄色：必须先核验

- Awesome_Delta_Force 中的社区改枪码及其 CSV 内容；
- delta-force-core 的 LICENSE 和游戏数据授权；
- df-dicuss 的物价分析目录、图片和数据来源；
- TH.GL/Orzice 的 JSON 请求、API 条款和免费额度；
- 腾讯/金山公开表格的复制、缓存和再发布授权；
- Cloudflare Workers、Supabase、Render 等免费档的最新额度和商业条款。

### 红色：不要接入

- 需要 QQ/微信/WeGame 登录、Cookie、二维码或游戏账号令牌的接口；
- 读取客户端内存、反作弊边界、雷达、透视、自动瞄准、自动点击等作弊/高风险工具；
- 没有许可证且要求整库复制的数据；
- 把搜索结果中的网页 HTML 当成结构化 API；
- 把价格请求前端直连并把 API Key 写进 JavaScript；
- 公共 CORS 代理、任意 URL 代理、绕过 403/登录/限流的方案。

---

## 8. 推荐实际落地顺序

1. **先把来源台账做进仓库**：新增 `data/resource-sources.json`，每条记录有 `sourceUrl`、`kind`、`codeLicense`、`dataLicense`、`region`、`season`、`lastCheckedAt`、`redistributionPermission`、`status`。
2. **先接改枪码**：把 Awesome_Delta_Force 作为独立来源导入，清洗后与现有方案做去重和来源切换，不覆盖原始数据。
3. **再接战术静态资料**：核验 delta-force-core LICENSE 后，提取武器/配件/弹药/物品字段，先做快照，不急着直接依赖 NPM 运行时数据。
4. **地图从一张开始**：只在底图和点位得到明确授权后做 `data/maps.json` 与像素坐标试点；官方地图继续作为降级链接。
5. **行情最后接**：联系/核验 Orzice API；如果有 Token，放在后端或 Worker，按物品批量缓存，并返回 `observedAt` 与 `stale`。
6. **所有模块保留离线降级**：上游 403、429、超时或数据格式变化时，页面仍能展示仓库快照和本机工具，不显示伪造的“实时”数字。

---

## 9. 上线前检查表

- [ ] 每个数据源有明确 URL、版本、地区和更新时间；
- [ ] `codeLicense`、`dataLicense` 与 `redistributionPermission` 分开记录；
- [ ] 生产资源固定 tag/commit，不直接绑定 `main`；
- [ ] 所有上游字段经过 schema 校验；
- [ ] 价格显示“观察时间”和“是否过期”；
- [ ] 未知价格不填 0，未读取成功不覆盖旧快照；
- [ ] Token、Cookie、账号标识不会进入前端、Git 或 Actions 日志；
- [ ] 远程 JSON 的文本、URL、图片地址经过转义和协议/域名校验；
- [ ] 403、429、5xx、超时、空数据都有降级路径；
- [ ] 手机端在没有第三方站点加载成功时仍可使用核心功能；
- [ ] 不接入登录鉴权、客户端逆向和作弊能力；
- [ ] 发布前重新核验免费额度、服务条款和上游许可证。

## 10. 本次核验范围说明

本次重点使用 GitHub 仓库元数据、README、目录/文件接口和公开搜索结果，并对 `https://delta-code.cn/api/loadouts` 做了直接请求验证。GitHub 的更新时间、Stars、免费额度和第三方 API 套餐都可能变化；上线前应重新检查官方页面。

本文件的核心结论是：**免费且稳定的主链路应当是“GitHub/自有仓库静态快照 + Actions 版本化同步”；实时行情只能在取得授权后通过后端代理接入；公开网页、GitHub 仓库和游戏数据的版权不能混为一谈。**
