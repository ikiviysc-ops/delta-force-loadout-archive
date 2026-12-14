# 背景效果源码评估（Backgrounds-b）

> **固定范围：**本报告原计划覆盖 Backgrounds 后半；原任务列出的名称实际为 35 个，但其中 `LightRays` 属于前半 34 项，且 `LiquidEther` 至 `WebThreads` 共 34 项。当前可核验的完整读取数：**0/34**。未完成名单：LiquidEther、Lightning、LineSpiral、LineWaves、LiquidChrome、LightTunnel、Lightfall、MagicRings、MagnetLines、MicroSlats、MoltenMetal、NeonGlyphs、Orb、Particles、PatternWaves、PixelBlast、PixelSnow、Plasma、PlasmaWave、Prism、PrismaticBurst、Radar、RippleGrid、Scanner、ShapeGrid、ShapeWaves、SideRays、Silk、SlicedWaves、SoftAurora、Threads、Topography、Waves、WebThreads。

## 状态与边界

目前已有若干源码片段被读取，但读取过程存在输出截断，且未逐一通过分段读取确认每个 JSX 和所有 CSS 均抵达文件末尾。按“JSX 与同目录全部 CSS 完整读完才计入”的要求，不能将任何组件计为完成，也不能据片段冒称全量分析。Topography.jsx 尤其明确只显示到第 1386 行（总计 1578 行），末尾仍待补读。其他已尝试读取的较长文件也未逐个核验 EOF。

因此，本文件暂不填写组件机制、源码行号、触摸/键盘/滚动/reduced-motion/离屏行为、资源成本或适配推荐表：这些字段必须以完整源码和可复核行号为依据，当前证据不足。也不推荐鼠标跟随式 spotlight。

## 待完成

需对上述 35 个组件分别读取 JSX、全部 CSS，以及 JSX 中额外导入的同目录源码；对任何被截断的文件继续使用 offset/limit 读取到文件末尾。完成后再逐组件建立中文评估表，并核对机制行号、交互及动画降级行为、成本估算与黑白红配色、原生 HTML/CSS/JS、手机优先长列表图鉴的取舍。
