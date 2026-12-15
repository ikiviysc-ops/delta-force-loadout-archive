# IKIVIY 三角洲改枪码图鉴

原生 HTML、CSS、JavaScript 的枪械与改装方案图鉴。默认腾讯表 381 套、77 个原表枪名；表内有烽火地带、黑潮爆破、高操控方案、全面战场四个模式。搜索仅按枪名匹配；方案菜单、收藏、完整代码复制、深浅主题及顶栏来源切换均保留。

## 本地运行

推荐用自带导入 API 的单一服务预览：

```bash
python3 server.py --port 4173
```

打开 <http://127.0.0.1:4173/>。手机在同一局域网访问时，使用 Mac 的局域网 IP（例如 `http://192.168.x.x:4173/`）；页面和导入 API 共用 4173 端口，避免跨端口请求。第一次配置金山表读入以及运行 UI 自动化测试前执行 `npm install`，并在本机安装 Google Chrome。没有 Chrome/Node 的环境仍可运行 Python 服务和浏览默认 Tencent 表；金山表不走匿名单元格 API，也不使用用户登录或读取本机剪贴板。

也可只预览静态默认表：`python3 -m http.server 8000` 后访问 <http://127.0.0.1:8000/>。在线导入功能则须使用 `server.py`。

### GitHub Pages 数据与在线导入

GitHub Pages 只能托管静态 HTML/CSS/JS，不能运行 `server.py`，因此它不能直接处理新的腾讯或金山表格导入请求。当前已经把金山公开表格 <https://www.kdocs.cn/l/cjTRH8Q8lsOm> 的已解析快照打包在 `data/tables.json` 和 `data/tables/tbl_02945b7c4806de6d.json`：共 411 套方案、67 把枪，包含四个模式。这样无需创建云服务或产生后端费用，Pages 上也能浏览这份快照；但它不会自动跟随原表更新。

如需以后从 Pages 实时导入其他表格，仍需单独部署后端：

1. 把本仓库部署到支持 Docker 的后端服务。仓库提供 `Dockerfile` 和 `render.yaml`；当前 Render 配置选择 Starter 付费实例与持久磁盘，**尚未创建或部署**。
2. 在后端设置 `IKIVIY_ALLOWED_ORIGINS=https://ikiviysc-ops.github.io`（多个来源用英文逗号分隔）。
3. 将 `index.html` 中 `meta[name="ikiviy-api-base"]` 的空值设置为后端 HTTPS 地址，再提交并重新部署 Pages。
4. 用户继续访问 Pages；页面会把 API 请求发给后端，由后端匿名读取有公开权限的表格。不要把需要登录的表格或任何账号资料放入服务。

没有后端时，页面仍可读取仓库内已打包的表格快照及默认腾讯表，但在线导入按钮无法成功导入新来源。Render 免费实例会休眠且没有持久磁盘，不适合依赖长期保存的导入来源；也不能保证 512 MB 内存能稳定运行金山表所需的 Chromium。GitHub Pages 本身无法通过前端代码绕过 API 404。

验证：`python3 -m unittest tests.test_table_import`；安装并提供 Chrome 后再运行 `npm run test:ui`。测试不部署，也不会提交。

## 在线表来源和权限

- 初始 Tencent 表保留；公开金山表快照也随 `data/tables.json` 和 `data/tables/tbl_02945b7c4806de6d.json` 一起打包，并由 `server.py` 的 `/api/tables` 和 `/api/tables/<id>` 一并提供。新导入的其他表及方案写进被 `.gitignore` 排除的 `.local-data/`，重启本地服务后仍可读取；刷新保留来源目录。模式始终和来源表分离，收藏键按来源/模式/枪械隔离。
- 默认腾讯公开链接：<https://docs.qq.com/sheet/DSWV2QWFZUENXZnRE?tab=phalkl>。实现使用匿名访客会话读取公开各页；私密、分块或不完整响应直接拒绝，不会显示为成功导入。
- 当前金山公开链接 <https://www.kdocs.cn/l/cjTRH8Q8lsOm> 已实测四个访客可读分页。`scripts/kdocs_reader.cjs` 驱动本地已安装的 Google Chrome，以访客页面提供的表格全选/复制操作在页面内读取文本；通过固定窗口/资源域和行列/字节上限限制，不解析登录资料、不请求隐藏 sheet API、不读取系统剪贴板。Python 解析器按各页实际列布局提取单项方案，安全跳过不能匹配到明确枪名的记录，并返回提示。
- 金山读取需要正常公开协作/复制权限、Node.js 和已安装 Google Chrome。Chrome 登录提示只可通过访客页面的 Escape 关闭；若出现无法关闭的登录要求或访问策略改变，导入将失败并显示提示，不尝试绕过。
- 普通公开 CSV、HTML 表格和 JSON 矩阵响应也支持，但所有平台都要通过相同的 URL/响应边界和代码识别。飞书当前尚无原生公开页面 reader；常见登录或文档壳页并不等于数据已读取，遇此情况会拒绝导入。
- `server.py` 自带匿名 JSON API 和静态服务，`POST /api/import-table`、`GET /api/tables`、`GET /api/tables/<id>`；导入新来源前，先确认分享方已允许公开访问。不要把需要登录的个人表格复制粘贴到第三方。

## 界面与动画

- 维护现有黑 / 白 / 红色品牌和原生实现，不引入 React runtime。显式主题变量保证下拉菜单背景、文字、选中、悬停、触屏按压和键盘焦点共享同一主题；缩小屏幕的来源弹层限制在视口中。
- 所有四个模式数值在暗色下保持白色；过时的“张表”计数已删除。模式数值、页面统计以克制的入场强调突出，浅色/深色均可读；减少动态效果时停止。栏目分隔线、标题及导入控件已收紧间距。触屏设备停用卡片上的循环扫光、边线、扫描和浮动效果，避免多个装饰动画同时运行。
- 收藏按钮在原卡片上即时更新，不刷新整页；收藏筛选取消会短暂移除卡片，快速复按可取消移除。卡片效果只在视口中运行；网页切到后台和系统“减少动态效果”偏好会暂停装饰动画。
- 已移除鼠标跟随聚光灯、全页红色背景光晕和持续扫线。页面背景为主题纯色；Hero 保留静态图层，不运行光源、旋转环或扫描线动画。触屏设备以静态卡片和复制边框为主，Hero 图片保留手动切换，自动轮播间隔延长至 15 秒；桌面保留可见卡片装饰和 7.2 秒 Hero 自动轮播。离屏、页面后台及系统“减少动态效果”仍会暂停对应动画。
- 复制按钮采用 React Bits **StarBorder / Stardust** 视觉：`duration=6`、顺时针、`stars=1`、`trailLength=.3`、`thickness=1px`、`radius=12px`、`sparkle=true`、`hover=lap`、点击脉冲开启，`glow=0`。暗色轨迹为白色、浅色为黑色。桌面由单一原生 Canvas 2D 调度器绘制动画；触屏设备改用静态 CSS 边框，不为每个可见复制按钮持续运行逐像素 Canvas 循环；桌面按未变形的按钮边框尺寸缓存圆角路径与连续抗锯齿遮罩。离屏、后台及 reduced-motion 时暂停，不引入 React 或 WebGL。
- Banner 标题采用静态、左对齐的大字号文字，不运行 TechText Canvas 或扫字特效；桌面最大 60px，手机按宽度使用 28–40px 响应式字号。
- **React Bits 源码审阅尚未全量完成。**已有完整逐项记录：Animations 39 项（A 报告 19 项、B 报告 20 项；A 中 LaserFlow 是此前已完整读取后保留的结论）、Micro 35 项、TextAnimations 33 项、Components 全部 48 项。Backgrounds 共 68 项：36 项已有完整逐项评估，另 21 项有全文阅读记录但还缺评估表，11 项尚待全文阅读；不能把目录扫描或报告表格行数当作完成。各报告开头标注真实范围、完整性和未完成名单，见 `docs/react-bits/`。

## 数据与来源

- `data/builds.json` 是默认整理后数据；原表代码优先，显示层只将 `T0/T1/T2…` 当评级。SVD、杠杆步枪使用展示分类校正，原始代码不改写。
- `data/weapon-images.json` 与 `data/weapon-assets.json` 登记枪图来源/别名，`assets/weapons/` 存本地 WebP。图片失败时退为枪械类型示意；图片别名不等于枪型识别。
- `data/showcase.json` 收录顶部图片、署名和源 URL。标签只描述素材外观，不冒充官方枪型、皮肤名或可操作的 3D 模型。
- 卡片方案菜单支持方向键、Home/End、Escape、点击外部关闭；代码完整显示、自动换行并支持复制。

素材及方案仅用于浏览整理。三角洲行动、原始改枪码和图片素材相关权利归各作者及权利方；本页面与游戏及素材来源均无官方关联。
