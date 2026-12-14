# 三角洲改枪码图鉴

三角洲行动枪械与改装方案浏览页，收录公开分享表格中的 381 套方案。支持四种作战分类、枪械与评级筛选、确认后搜索、收藏、方案切换和改枪码复制。

## 本地预览

在项目目录启动静态服务：

```bash
python3 -m http.server 8000
```

然后打开 <http://localhost:8000>。

## 数据与图片

- 方案数据位于 `data/builds.json`，来自[刀仔三角洲枪械改装腾讯文档](https://docs.qq.com/sheet/DSWV2QWFZUENXZnRE?tab=phalkl)。
- `data/weapon-images.json` 保存已找到的枪械图原始地址；`data/weapon-assets.json` 是本地图片清单，`assets/weapons/` 存放压缩后的 WebP 图片。
- 枪械图来自 [FPSMeta 三角洲枪械资料页](https://fpsmeta.gg/delta-force-meta)，目前为 50 种枪械建立了素材映射。暂无对应实图的枪械会显示类别示意图，并明确标出示意性质。
- 如需重新下载或生成已登记的图片，可安装 Pillow 后运行 `python3 scripts/sync_weapon_images.py`。日常预览不需要联网请求图片素材。

方案与图片仅用于浏览整理。游戏、原始改枪码和相关素材的权利归各自作者及权利方所有；本页面与《三角洲行动》及 FPSMeta 均无官方关联。
