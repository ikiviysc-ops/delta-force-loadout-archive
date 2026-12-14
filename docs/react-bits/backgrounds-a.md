# Backgrounds A 源码审阅进度（评估未完成）

> **范围固定为自然顺序前 34 项（AcidSquares 至 LightRays），不能据此宣称 A 范围评估完成。** 源码来自 `/tmp/rb-full/src/content/Backgrounds`。未运行应用、未安装依赖、未改其他文件、未提交。

## 阅读进度（与评估进度分开）

- JSX + 同目录 CSS 完整读取依据：**34/34**。原先有完整读取依据的 21 项保留；本次将指定的剩余 13 个 JSX 从首行按 `read` 分段至文件末尾，并检查了各自 CSS 全文。
- 同目录 CSS：**33 项有 CSS，Ballpit 无 CSS**；本次这 13 项均有对应 CSS，无 Ballpit。
- 评估表：本次新增 **13/34** 项；先前 21 项虽有完整读取依据，但**尚无本报告可追溯的逐项评估行**，仍待评估。因此整体未完成数是 **21 项**，不是 13 项，也不是 34 项。

已读的原 21 项：AcidSquares、Antigravity、Aurora、Balatro、Ballpit、Beams、CRTWarp、ColorBends、DarkVeil、Dither、DotField、DotGrid、EvilEye、FaultyTerminal、Ferrofluid、FloatingLines、FluxLines、Galaxy、GhostFibers、GradientASCII、GradientBlinds。

本次完成全文读取并评估的 13 项：AeroShards、GradientWaves、Grainient、GridDistortion、GridMotion、GridScan、Heatwave、HoloMosaic、Hyperspeed、Iridescence、LetterGlitch、LightPillar、LightRays。

## 本次新增评估（行号均为对应 JSX 源码行号）

“无”指实现中未发现该项触发；成本是源码结构估计，**不是设备实测**。离屏/后台栏只陈述源码明确实现的观察/暂停；未实现者标明。

| 组件 | 准确行号 / 机制 | 触摸、点击、滑动、键盘、滚动触发 | reduced-motion / 离屏 / 后台 | CPU / GPU / 内存成本（源码结构估计，非实测） | 黑白红手机长列表取舍 |
|---|---|---|---|---|---|
| AeroShards | 1503 起 CPU 更新 shards、2023 tick、2161 pointerdown；GPU instanced WebGPU prism、blur/bloom 多通道 | Pointer 移动施加鼠标交互；按下后抬起产生 pulse ring，长按 gather；键盘/滚动无 | `prefersReduced` 约 827，动画/交互受限；IntersectionObserver 2210 仅记录可见，tick 中跳过不可见；document.hidden 暂停渲染 | 很高：默认 1300、上限 6000 shards 每帧 CPU 模拟、排序/上传；多层 rgba16float/depth 与 4 级双缓冲 bloom 占 GPU/显存 | 不适合常驻列表；仅首屏单个，显著降低 count、关闭 glow/markers；红色调需另配色，不应默认认为适配 |
| GradientWaves | 446 render、511 tick、584 pointerdown；WebGL2 fullscreen fragment ray-march，上限 128 步、默认 84 | pointermove 视差；左键 click swell；触摸通常经 Pointer 事件；键盘/滚动无 | reduced-motion 停止 time 并跳过 intro/交互动画；IntersectionObserver 601 + document.hidden 在 tick 511 暂停 | 高：每像素重复 surface/ray march（56–120 步），随 DPR/画布像素增长；单 canvas、无大纹理 | 非长列表背景；首屏单实例、低 quality/DPR；白/红需设置 horizon/wave/crest/background，默认紫粉白不匹配 |
| Grainient | 283 起片元场、约 514 frame、558 pointerdown；双 fullscreen pass、半分辨率 field texture | pointermove 生成 stir trail，pointerdown clickSwirl；无滑动手势/键盘/滚动 | reduced-motion 关闭时间、粒子式交互和动画 grain；IntersectionObserver 583 + document.hidden 停帧 | 中高：半分辨率纹理但每像素多层 noise、最多 24 stirs/4 twirls；两次全屏绘制 | 多个实例会叠加持续 GPU；列表慎用或静态替代，控制 DPR/关闭 animated grain；色带可配白/红/黑 |
| GridDistortion | 161 reduced flag、251 CPU grid simulate、313 render、331 frame、390 pointerdown；WebGL2 image texture + RG32F 网格场 | pointermove 画刷扰动；pointerdown clickRipple；只响应 Pointer，未见键盘/滚动 | reduced-motion 禁空闲漂移/涟漪并直接 reveal；IntersectionObserver 417 暂停不可见；未监听 document.hidden | 中：每帧更新网格 typed arrays、每个 ripple 遍历全网格；全画布采样三次图像，网格纹理/原图占显存 | 需图片源且是交互特效，不宜在长列表普遍使用；适合单个重点卡片；黑白红取决于图片 |
| GridMotion | 192 frame DOM 更新；CSS 多行重复 tile；Observer 260 | 全局 pointermove/down 控制 spotlight/parallax，touch pointerup 解除；没有 click action、键盘或滚动触发 | reduced-motion 停止行位移，但 RAF 在可见时仍逐帧跑；IntersectionObserver 260 停离屏帧；无 document.hidden 监听 | 中偏高：DOM tile 数约随视口宽度、行数与 copies 增长，每帧遍历所有 tile 更新 spotlight/transform；图片亦占资源 | 长列表不推荐；大量图片复制、持续 DOM 动画；可减 rows/speed、仅用于一个横幅；支持主题黑/白但无红主题默认 |
| GridScan | 538 reduced、749 frame、840 pointerdown、883 IntersectionObserver；fullscreen shader + 4 个 render target / bloom | pointermove hover/parallax；pointerdown ping 或 scan；可选设备方向；可选 webcam face tracking（40ms 检测）；无键盘/滚动 | reduced-motion 禁 autoScan/交互；IntersectionObserver 883 与 document.hidden 暂停；webcam 是独立流，开启后持续摄像头检测 | 高：每像素 ray/格线/反射计算，glow 多 pass；Webcam 额外加载 face-api、模型、视频与周期检测，内存/CPU显著增加 | 不用于长列表；首屏单实例，默认关 webcam、关 glow 或降 DPR；黑白可配置，红色 scanColor 可配置 |
| Heatwave | 325 reduced flag、382 render、461 frame、546 pointerdown、584 IntersectionObserver；全屏 WebGL2 fragment procedural waves | pointermove cursor warmth/drag；左键 clickWave；触屏 pointer 通路；键盘/滚动无 | reduced-motion 不推进 time/intro/波浪；IntersectionObserver 584 与 document.hidden 暂停；context lost 停帧 | 中高：每像素噪声/颜色 ramp/波形，单 pass；DPR 受最长边 2400 限制，单 canvas | 不适合每条列表项；大画布像素着色较重，限首屏；自定义 colors 能配红白黑，但需逐项对比度检查 |
| HoloMosaic | 495 reduced flag、555 render、650 frame、723 pointerdown、760 IntersectionObserver；fullscreen shader 每像素多个 spectral/band 计算 | pointermove 光源/hover；pointerdown flip wave；无键盘/滚动 | reduced-motion 不推进 time/intro/交互；IntersectionObserver 760、document.hidden 暂停；context loss 有恢复 | 高：高分辨率逐像素复杂频谱和最多 3 光源/6 waves，DPR 上限 2、画布最长边 2400 | 不适合长列表常驻；单个视觉焦点，降低 DPR/关闭 glitter；支持 lightMode，但红色需调色 |
| Hyperspeed | 514 reduced flag、870 frame、994 pointerdown；Three.js WebGL，最多 160 cars、80 poles、1500 dust、5 级 render targets/bloom | pointerdown 按住 boost、move steer；触摸按住可 boost；CSS touch-action: pan-y 保留纵向滚动；键盘无 | reduced-motion 降低速度并禁 boost FOV 变化；IntersectionObserver 1014 控制 state.visible，未见 document.hidden 监听 | 很高：Three 场景多实例 shader + road、dust、反射与 5 个 bloom targets；GPU/显存高，CPU逐帧更新 | 明确不适合长列表；重型 hero 独占，默认限量仍较高；dark/light 可切，红色主题需自配 |
| Iridescence | 247 reduced flag、352 render、393 frame、450 pointerdown、483 IntersectionObserver；全屏 WebGL2 shader + 48 列低分辨率 CPU field | pointermove 画刷 stir；pointerdown clickSwirl；无键盘/滚动 | reduced-motion 停时间、stir/swirl；IntersectionObserver 483 暂停离屏，但未见 document.hidden 监听 | 中：全屏高迭代 shader（detail 上限 24）+ 48×6–96 CPU relaxation field 和少量 swirls | 中小画布可用，不宜密集列表；需设置低 resolution/detail；黑白红可调色但默认偏彩虹 |
| LetterGlitch | 260 reduced flag、735 frame、861 pointerdown；canvas 字形 atlas + WebGL state texture/CPU 活跃 walker | pointermove 激活邻近字格；pointerdown tear/burst；touch pointer；键盘/滚动无 | reduced-motion 停 ambient glitch/光标扰动，intro 跳过；IntersectionObserver 890 + document.hidden 暂停 | 中高：CPU 遍历格子、最多 48 walker，数组随视口字格增长；atlas/state texture 上传，GPU 全屏采样 | 长列表会持续随机更新并较耗 CPU/GPU；适合短小标题区，不建议重复；黑白/绿默认，可定制红色 |
| LightPillar | 355 reduced flag、382 render、467 frame、535 pointerdown、558 IntersectionObserver；全屏 ray-march（80步×最多6 detail）+ field texture/mipmap | pointermove 控旋转/倾斜；pointerdown pulse；无键盘/滚动 | reduced-motion 停旋转、跳 intro/交互；IntersectionObserver 558 + document.hidden 暂停；context restore 重建 | 高：每个 field 像素最多 80×6 shader 迭代，之后 bicubic/mipmap composite；动态质量 governor 下调分辨率 | 不适合列表重复，单个重点；降低 quality/resolution、关闭 bloom；lightMode 可选，红色需调色 |
| LightRays | 307 reduced、353 frame、487 pointerdown、524 IntersectionObserver；全屏 WebGL fragment rays/noise | pointermove 跟随方向/光标阴影，pointerdown clickPulse；CSS `pointer-events:none`，因此默认不可接收点击或触摸；无键盘/滚动 | reduced-motion 仍以 0.35 倍速度推进，非完全静止；IntersectionObserver + 页面 visibilityState 暂停；context lost 停帧 | 中：每像素 procedural 光束、周期/可选噪声 haze；像素预算 2.4M 限制分辨率，单 canvas | 相对较轻但仍是持续动画，不宜每项铺满；少数装饰位可用；颜色可设红/白，需检查黑底/白底对比 |

## 尚待评估的 21 项（不是未读 JSX）

以下项目有全文 JSX+CSS 读取依据，但当前报告没有可追溯的逐项机制、触发、生命周期、成本与取舍评估；需之后逐一核验并补表，不能沿用未核验结论：AcidSquares、Antigravity、Aurora、Balatro、Ballpit、Beams、CRTWarp、ColorBends、DarkVeil、Dither、DotField、DotGrid、EvilEye、FaultyTerminal、Ferrofluid、FloatingLines、FluxLines、Galaxy、GhostFibers、GradientASCII、GradientBlinds。

## 范围核对（自然顺序前 34 项）

1. AcidSquares
2. AeroShards
3. Antigravity
4. Aurora
5. Balatro
6. Ballpit
7. Beams
8. CRTWarp
9. ColorBends
10. DarkVeil
11. Dither
12. DotField
13. DotGrid
14. EvilEye
15. FaultyTerminal
16. Ferrofluid
17. FloatingLines
18. FluxLines
19. Galaxy
20. GhostFibers
21. GradientASCII
22. GradientBlinds
23. GradientWaves
24. Grainient
25. GridDistortion
26. GridMotion
27. GridScan
28. Heatwave
29. HoloMosaic
30. Hyperspeed
31. Iridescence
32. LetterGlitch
33. LightPillar
34. LightRays
