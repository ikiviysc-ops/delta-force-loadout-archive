# IKIVIY 三角洲最全改枪码 · 实时更新

三角洲行动枪械与改装方案浏览页，收录公开分享表格中的 381 套方案。顶部可切换四张改枪码表，支持枪械与评级筛选、确认后搜索、收藏、方案切换和改枪码复制。

## 本地预览

在项目目录启动静态服务：

```bash
python3 -m http.server 8000
```

然后打开 <http://localhost:8000>。

## 数据与图片

- 方案数据位于 `data/builds.json`，来自[刀仔三角洲枪械改装腾讯文档](https://docs.qq.com/sheet/DSWV2QWFZUENXZnRE?tab=phalkl)。
- `data/weapon-images.json` 保存已找到的枪械图原始地址；`data/weapon-assets.json` 是本地图片清单，`assets/weapons/` 存放压缩后的 WebP 图片。
- 枪械图来自 [FPSMeta 三角洲枪械资料页](https://fpsmeta.gg/delta-force-meta)、[Delta Force Builds 枪械库](https://delta-force-builds.onrender.com/) 与 [DFGQM 枪械库](https://www.dfgqm.com/en/weapons)，已缓存 70 张本地枪械图，经名称别名匹配覆盖数据中的全部 77 个枪械名称。多个名称可能指向同一型号，因此 77 是原表名称数，不代表 77 种独立枪型。若图片加载失败，页面会回退为类别示意图。
- 图像清单逐项保留 `sourceUrl` 与 `sourcePage`。AR58/AR59 原表行的改枪码均明确写为 AR57，图片按改枪码映射至 AR57；“巴雷特”按原始码中的 M82 映射。原始名称和代码保持不变。
- 显示时只将 T0/T1/T2 等标记视作评级；原表中作为“评级”填写的“连狙、手枪、弓弩”等按“未评级”处理。SVD 与杠杆步枪显示为射手步枪，原始 JSON 数据保持不变。
- 字母单字符查询只匹配枪械名称开头，不会命中改枪码里的随机字母。已存在枪名开头匹配时，优先按名称前缀检索；其他查询可匹配枪名、方案或完整改枪码。输入后点击“搜索”或按 Enter 确认，清空输入即时恢复结果。
- 方案下拉框只列出符合当前筛选条件的配置，支持方向键、Home/End、Enter、Escape 和 Tab 操作。
- 改枪码直接完整显示并支持换行；卡片提供一键复制。顶部枪械图片自动轮播，使用 CSS 透视与轻微旋转营造动态展示，并尊重系统减少动态效果设置。
- 顶部菜单切换四张方案表，枪名放大，改枪码无需展开即可查看。
- 如需重新下载或生成已登记的图片，可安装 Pillow 后运行 `python3 scripts/sync_weapon_images.py`。日常预览不需要联网请求图片素材。

方案与图片仅用于浏览整理。游戏、原始改枪码和相关素材的权利归各自作者及权利方所有；本页面与《三角洲行动》、FPSMeta、Delta Force Builds 及 DFGQM 均无官方关联。
