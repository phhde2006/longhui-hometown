# LONGHUI · 山河有故人 — 前端优化建议

> 审阅日期：2026-12-13 ｜ 审阅版本：v3.0.2 → **已于同日落地核心优化（v3.1.0）**  
> **已修复项（9 项）**：P0 全部 3 项（移除阻塞式 Google Fonts、拆分 65.88 KB 地图 CSS、指针与景深进度去高频重渲染）、P1 核心 5 项（收藏 WebP 缩略图 + 超配额提示、移动端 `.perf-lite` 与去山峰标注 `backdrop-filter`、Bloom 仅限桌面高画质且半分辨率对齐 DPR、6 大场景 `React.lazy` 按需分包与四季贴图错峰预热、iOS 陀螺仪权限请求 + 移动端纵向滑屏切章）及 P2 高性价比 2 项（独立 `dispose()` 依赖数组、删除未使用依赖 `gsap`）。  
> **留待后续迭代项**：字体 woff2 子集自托管（如需自定义字体而非系统宋体）、KTX2/Basis 纹理压缩、带哈希静态资源目录改造、ESLint 与 Vitest 单元测试接入。

---

## 0. 结论速览

整体工程质量不错：场景按章节挂载/卸载、交互实验室懒加载、粒子数量分三档画质、卸载时有 `dispose()`、后台标签页会暂停渲染、默认静音、有 WebGL 降级。下面这些问题按**对国内亲友实际体验的影响**排序：

| 优先级 | 问题 | 影响 | 改动量 |
| --- | --- | --- | --- |
| **P0** | Google Fonts 在国内被墙，且是阻塞渲染的样式表 | 国内首屏可能白屏数秒到十几秒 | 小 |
| **P0** | MapLibre 的 CSS（约 60 KB）打进了首屏全局 CSS | 首屏 CSS 从约 7 KB 涨到 70 KB | 极小 |
| **P0** | 鼠标/陀螺仪坐标写进 Zustand，每次移动都触发 React 重渲染 | 桌面端掉帧，移动端更耗电 | 小 |
| **P1** | 记忆收藏把 PNG dataURL 存进 localStorage，超出配额后静默丢失 | 用户收藏“看似成功，刷新后消失” | 中 |
| **P1** | 3D 标注与 UI 面板大量使用 `backdrop-filter`，叠在每帧都在动的 WebGL 画布上 | 移动端 GPU 合成开销高 | 小 |
| **P1** | 移动端也开 Bloom 后处理；画质档位是静态判断，不会随帧率调整 | 中低端机发热、卡顿 | 中 |
| **P1** | 切换章节时贴图要重新解码上传、着色器要重新编译、林木分布在主线程重算 | 切章瞬间卡顿 | 中 |
| **P1** | iOS 陀螺仪没请求权限；移动端不支持滑动切章 | iPhone 视差不生效，手机操作不顺手 | 小 |
| **P2** | `public/assets` 文件名不带哈希，没法配长缓存 | 回访慢 / 更新后可能读到旧图 | 中 |
| **P2** | `useEffect` 依赖数组混在一起，会误释放仍在使用的资源 | 切换画质时重复上传 GPU | 小 |
| **P2** | 贴图未做 GPU 压缩，部分分辨率偏大 | 显存占用高 | 中 |
| **P2** | 工程规范：未用依赖、346 处内联样式、没有 ESLint 和单元测试 | 可维护性 | 中 |

---

## 1. P0：首屏与国内可用性

### 1.1 Google Fonts 在国内无法加载，并且会阻塞首屏

**现状**：[index.html](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/index.html#L13-L18) 用 `<link rel="stylesheet">` 同步引用 `fonts.googleapis.com`。国内（包括这次的 CloudBase 上海节点）访问这个域名大多会超时。样式表本身会阻塞渲染，`display=swap` 只管字体文件，管不了样式表请求，所以浏览器会一直等到超时，期间可能白屏好几秒。

**建议**（任选一种，推荐 A）：
- **A. 字体自托管 + 子集化**：用 `fonttools pyftsubset` 把 Noto Serif SC / Noto Sans SC 按全站实际用到的汉字做子集（全站文案可以从 `src/data/*.ts` 和组件里提取，估计 3,000 字以内），输出 `woff2` 放到 `public/fonts/`，再在 `index.css` 里用 `@font-face` + `font-display: swap` 引用。Cormorant Garamond 只需要拉丁字符，体积很小。
- **B. 换国内镜像**：如 `fonts.loli.net` 等第三方镜像。改起来最快，但会依赖第三方，稳定性无法保证。
- **C. 至少改成不阻塞**：先用 `<link rel="preload" as="style" onload="this.rel='stylesheet'">` 异步加载兜底，字体失败时回退到 `index.css` 第 22–24 行已写好的系统字体栈（宋体/苹方/微软雅黑）。

**预期收益**：国内首屏白屏时间从“取决于超时时长”降到正常水平，这是对亲友体验影响最大的一项。

### 1.2 MapLibre 的 CSS 进入了首屏

**现状**：[index.css](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/index.css#L1) 第 1 行 `@import 'maplibre-gl/dist/maplibre-gl.css'`。地图只在「时空地图」弹窗里用，但这份 CSS 被打进了首屏的 `index-*.css`（构建产物 70.6 KB，项目自己的样式其实只有约 7 KB）。

**建议**：把这行 import 移到 [LonghuiSpaceTimeMap.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/interactions/LonghuiSpaceTimeMap.tsx#L2) 顶部（`import 'maplibre-gl/dist/maplibre-gl.css'`），Vite 会把它拆进地图的懒加载 chunk。`index.css` 里 `.maplibregl-*` 的自定义覆盖样式可以一起移过去。

**预期收益**：首屏阻塞 CSS 减少约 60 KB。

### 1.3 鼠标/陀螺仪坐标触发高频 React 重渲染

**现状**：
- [App.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/App.tsx#L153-L173) 每次 `pointermove` / `deviceorientation` 都调用 `setPointerNdc`，而 [useJourneyStore.ts](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/store/useJourneyStore.ts#L228) 每次都会新建 `{x, y}` 对象。
- 以下组件用 hook 订阅了这个值，所以每次鼠标移动它们都会重渲染（一秒 60–120 次）：
  - [WorldStage.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/WorldStage.tsx#L66-L67) 的 `CameraAndAtmosphereRig`（同时订阅了 `sceneDepthProgress`）
  - [Scene02HuayaoMountain.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene02HuayaoMountain.tsx#L21)：整个花瑶场景组件都会跟着重渲染
- 滚轮每动一下，[ChapterHUD.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/ui/ChapterHUD.tsx#L22) 订阅的 `sceneDepthProgress` 也会让整个 HUD（482 行）重渲染，但实际只用来更新一条进度条宽度（第 457 行）。

`Scene01DepthCinema` / `Scene06DepthCinema` 已经在 `useFrame` 里用 `useJourneyStore.getState()` 直接读取（第 204 / 208 行），这是正确写法，其余地方照着改即可。

**建议**：
1. 把 `pointerNdc` 移出 React 状态，改成一个模块级的可变对象（例如 `src/store/pointerRef.ts` 导出 `const pointer = { x: 0, y: 0 }`），或者统一在 `useFrame` 里用 `useJourneyStore.getState().pointerNdc` 读取。`WorldStage` 和 `Scene02` 中对应的 hook 订阅直接删掉。
2. `sceneDepthProgress` 同理：相机在 `useFrame` 里用 `getState()` 读；HUD 进度条单独拆成一个小组件，或者用 `useJourneyStore.subscribe` 直接改 DOM 的 `style.width`。
3. `pointermove` 处理函数可以用 `requestAnimationFrame` 合并，一帧最多写一次。

**预期收益**：消除鼠标移动时每帧多次的 React 协调开销；花瑶场景不再因为移动鼠标而重建 JSX 树。

---

## 2. P1：稳定性与移动端体验

### 2.1 记忆收藏的 dataURL 会撑爆 localStorage

**现状**：数字挑花、滩头印刷、声音实验室会把 `canvas.toDataURL('image/png')` 存进收藏，见 [HuayaoStitchLab.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/interactions/HuayaoStitchLab.tsx#L280)、[TantouPrintPress.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/interactions/TantouPrintPress.tsx#L321)、[ValleySoundLab.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/interactions/ValleySoundLab.tsx#L226)。全尺寸 PNG 的 dataURL 动辄几百 KB 到几 MB，而 localStorage 通常只有约 5 MB，最多存 16 条（见 [useJourneyStore.ts](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/store/useJourneyStore.ts#L277)）。写入失败时 `persistMemories` 会**静默吞掉异常**（第 36–42 行），界面照样提示“已收入记忆行囊”，刷新后收藏就没了。

**建议**：
1. 收藏只存**缩略图**：先缩放到 320 px 宽左右，再用 `toDataURL('image/webp', 0.8)` 或 `image/jpeg` 导出（通常几十 KB）。下载用的高清 PNG 只在用户点击时生成，不入库。
2. 长期方案是把图片放进 IndexedDB（可以用 `idb-keyval`，约 1 KB），localStorage 只存元数据。
3. `persistMemories` 失败时要告诉用户（例如 Toast 提示“收藏空间已满，请删除部分记忆”），不要静默失败。

### 2.2 `backdrop-filter` 叠在实时 WebGL 画布上

**现状**：全站有 15 处 `backdrop-filter: blur()`。其中开销最大的是：
- 云上隆回的 5 个山峰标注 `<Html>`（[Scene01CloudLonghui.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene01CloudLonghui.tsx#L722-L737)、[Scene01DepthCinema.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene01DepthCinema.tsx#L292-L305)）：它们本身每帧都会重新定位，背后的画布也每帧变化，所以每帧都要对 5 块区域重新做模糊。
- 叙事浮层、HUD、`.ink-panel`（[index.css](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/index.css#L107-L117)）。
- 全屏的 `.xuan-grain-overlay` 使用 `mix-blend-mode: overlay`（[index.css](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/index.css#L59-L76)），整个屏幕每帧都要多做一次混合合成。

**建议**：
- 山峰标注去掉 `backdrop-filter`，改成不透明度更高的纯色/渐变底，视觉上差别很小。
- 低画质或移动端时给 `<html>` 加一个 class（如 `.perf-lite`），在 CSS 里统一把 `backdrop-filter` 换成 `none` + 更高的背景不透明度。
- 颗粒层改成一张小尺寸平铺的 PNG/WebP 噪点图，并去掉 `mix-blend-mode`（用低不透明度直接叠加），或者把颗粒做进 WebGL 后处理（OutputPass 之后加一个 film grain pass）。

### 2.3 画质分档不随帧率调整，移动端也开 Bloom

**现状**：
- [useJourneyStore.ts](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/store/useJourneyStore.ts#L44-L50) 只根据屏幕宽度和 CPU 核数做一次判断：手机统一是 `medium`，`low` 档实际上只能在 HUD 里手动切换。
- [WorldStage.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/WorldStage.tsx#L148) 在 `medium` 档也会挂载 `CinematicPostFX`，也就是手机上也跑全分辨率的 UnrealBloom（多级降采样 + 模糊）。
- 像素比不一致：Canvas 在高画质时 `dpr` 上限是 2（第 158–159 行），而 composer 在 [CinematicPostFX.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/CinematicPostFX.tsx#L44) 里被设成 1.75。

**建议**：
1. 接入 drei 的 `<PerformanceMonitor>`（项目已依赖 drei）：持续掉到约 45 FPS 以下就自动 `setQuality` 降一档，恢复后再回升；同时配合 `<AdaptiveDpr>`。
2. Bloom 只在 `high` 档开启；或者给 `UnrealBloomPass` 传半分辨率（`size / 2`）。
3. composer 的像素比直接取 `gl.getPixelRatio()`，和 Canvas 保持一致。
4. 初始判断可以加上 `navigator.deviceMemory`，以及通过 `WEBGL_debug_renderer_info` 读到的 GPU 型号做粗分级。

### 2.4 切换章节时卡顿

**现状**：[WorldStage.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/WorldStage.tsx#L135-L145) 采用“当前章节才挂载”的策略（这对显存是正确的），但每次进入一个章节都要：
- 用 `new THREE.TextureLoader()` 重新加载并解码贴图（`broadleaf-tree.webp` 在 SCENE 01 和 06 中各加载一次，彼此不共享），见 [Scene01CloudLonghui.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene01CloudLonghui.tsx#L154-L164) 和 [Scene06HumanLonghui.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene06HumanLonghui.tsx#L505-L520)；
- 重新编译全部 `ShaderMaterial`；
- 在主线程重新计算林木分布：高画质下最多 1360 × 6 次分形高程采样（[Scene01CloudLonghui.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene01CloudLonghui.tsx#L372-L420)）。

**建议**：
1. **共享贴图缓存**：新建 `src/utils/textureCache.ts`，按 URL 缓存 `THREE.Texture` 并做引用计数，引用归零后延迟（比如 30 秒）再 `dispose()`。或者直接改用 R3F 的 `useLoader(TextureLoader, url)`，它自带缓存，也能配合 `<Suspense>` 显示加载进度。
2. **预热下一章**：进入第 N 章后，在 `requestIdleCallback` 里预取第 N+1 章的贴图，并调用 `gl.compileAsync(scene, camera)`（three r158+ 支持）提前编译着色器。
3. **林木分布离线化**：分布由固定种子 `mulberry32(430524)` 生成，结果是确定的。可以在构建时生成 `Float32Array` 存成二进制文件，或者在模块级缓存第一次的计算结果，再进入章节时直接复用。

### 2.5 移动端交互缺口

- **iOS 陀螺仪没请求权限**：[App.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/App.tsx#L160-L168) 直接监听 `deviceorientation`。iOS 13 起必须先在用户手势里调用 `DeviceOrientationEvent.requestPermission()`，否则不会触发事件，所以 iPhone 上目前没有陀螺仪视差。建议在开场幕布「进入」按钮的点击回调里顺便请求权限。
- **不能滑动切章**：桌面端靠滚轮推进镜头和切章，移动端只能点“上一章 / 下一章”。建议加纵向滑动手势：在 `touchstart` / `touchend` 计算 `deltaY`，超过阈值就调用 `adjustSceneDepth` / `stepScene`。要排除 `.custom-scroll` 区域和实验室弹窗，逻辑可以复用 `onWheel`。
- 陀螺仪事件同样建议按帧合并（见 1.3）。

---

## 3. P2：缓存、资源与工程规范

### 3.1 静态资源缓存策略

**现状**：`public/assets/**` 下的图片和音频文件名都不带哈希（如 `/assets/tantou/door-gods.webp`），而且和 Vite 自己的 `/assets/*.js` 哈希产物放在同一个目录下。这样没法放心配置长缓存：配了长缓存，替换图片后用户可能一直看到旧图；不配，每次回访都要重新校验约 6 MB 资源。

**建议**：
- 改成在代码里 `import doorGods from '../assets/tantou/door-gods.webp?url'`，让 Vite 自动加哈希；或者把 `public/assets` 改名为 `public/media`，避免和构建产物目录混用。
- 部署时：带哈希的 `/assets/*` 设置 `Cache-Control: public, max-age=31536000, immutable`；`index.html` 设置 `no-cache`。CloudBase 静态托管和 EdgeOne 都支持按路径配置缓存规则。

### 3.2 贴图压缩与分辨率

| 资源 | 当前 | 建议 |
| --- | --- | --- |
| `foliage/*.webp` 6 张 | 768×768，每张 140–200 KB | 植被卡片在画面里很小，512×512 足够；进一步可以转 KTX2（Basis UASTC/ETC1S），显存占用约为原来的 1/4–1/6 |
| `tantou/*.webp` 4 张 | 1080×1440，每张 480–590 KB | 3D 工坊用 1024 长边的 KTX2；印刷机分色需要原图，保留 WebP，但只在打开印刷机时加载 |
| `seasons/*.webp` 4 张 | 1280×720 | 航拍画卷模式下会一次性加载 4 季的彩图和深度图（[Scene06DepthCinema.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene06DepthCinema.tsx#L98-L113)），建议先加载当前季节，其余 3 季在空闲时再加载 |
| `cinema/cloud-longhui-aerial.webp` | 1920×1080，334 KB | 移动端可以额外提供一份 1280 宽的版本，根据画质档位选择 |
| 深度图 `depth-*.webp` | 768×432 灰度 | 已经很小，没问题 |
| `audio/*.mp3` 4 轨 | 每轨约 270–310 KB；解码后每轨约 5–6 MB PCM | 环境音只在解除静音后才加载，这一点已经做对了；可以转成 96 kbps 的 Opus/OGG 进一步压缩，Safari 不支持时回退 MP3 |

### 3.3 资源释放的依赖数组问题

**现状**：[Scene01CloudLonghui.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene01CloudLonghui.tsx#L452-L461) 和 [Scene06HumanLonghui.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/Scene06HumanLonghui.tsx#L537-L546) 在**同一个** `useEffect` 里释放所有资源，而依赖数组里有些资源会随 `quality` 变化（`volCloudGeom`、`valleyGeom`）。切换画质时，cleanup 会把仍在使用的贴图和几何体也一起 `dispose()`。three.js 下一帧会自动重新上传，所以不会报错，但会白白多一次 GPU 上传，还会造成卡顿。

**建议**：每个资源单独写一个 cleanup，例如 `useEffect(() => () => volCloudGeom.dispose(), [volCloudGeom])`；或者用一个小 hook `useDisposable(obj)` 统一处理。

### 3.4 打包配置

- `gsap` 在 `package.json` 和 `vite.config.ts` 的 `manualChunks` 里都有声明，但**源码中没有任何地方引用它**（构建产物里也查不到 GreenSock 标记）。建议删掉这个依赖和对应配置，减少安装体积，也避免误导后续维护者。
- `vendor-three`（约 968 KB 未压缩）是首屏 `modulepreload`，因为云上隆回一进来就需要它，这样做是合理的。可以考虑把 6 个章节组件也改成 `lazy()`（目前 [WorldStage.tsx](file:///c:/Users/smart/Desktop/反重力/longhui-hometown/src/components/three/WorldStage.tsx#L7-L14) 是静态导入，全部打进同一个 133 KB 的 chunk），首屏只加载 SCENE 01。
- 可以加上 `rollup-plugin-visualizer`，定期检查 chunk 组成。

### 3.5 代码可维护性

- **内联样式过多**：共有 346 处 `style={{...}}`，每次渲染都会新建对象，也很难统一响应式和主题。建议把重复出现的面板、按钮、标签样式抽到 `index.css` 的类名或 CSS Modules 里，优先处理 `SceneOverlayNarratives.tsx`（686 行）和 `ChapterHUD.tsx`（482 行）。
- **超大组件拆分**：`Scene06HumanLonghui.tsx` 有 1241 行，可以拆成 `Terrain` / `Village` / `Crops` / `Weather` / `CharcoalDance` 几个子组件，各自管理自己的 `useFrame` 和资源，季节切换时影响范围也更小。
- **缺少 ESLint**：建议加上 `eslint` + `eslint-plugin-react-hooks`。上面 3.3 的依赖数组问题，以及代码里多处 `// eslint-disable-next-line react-hooks/exhaustive-deps`，都需要规则来约束。
- **缺少单元测试**：至少给纯函数补上 Vitest，例如 `terrainHeight.ts`（JS 和 GLSL 两边的高程要一致）、`tantouColorSeparation.ts`，以及 store 里的 `addMemory` 去重逻辑。
- `package.json` 的 `version` 还是 `1.0.0`，和汇报文档中的 v3.0.2 不一致。

### 3.6 可访问性（小项）

- 已有 41 处 `aria-*` / `role`，基础不错。
- 山峰标注是 `<Html>` 渲染的 DOM 元素，建议补充 `role="button"`、`tabIndex={0}` 和键盘回车触发，方便键盘用户进入对应章节。
- 开启 `prefers-reduced-motion` 时，目前只是降低视差，可以再把粒子数量降到 `low` 档、关闭 Bloom。

---

## 4. 建议落地顺序

```mermaid
flowchart LR
    A["第一批 · 半天<br/>1.1 字体自托管<br/>1.2 地图 CSS 拆分<br/>3.4 删除 gsap"] --> B["第二批 · 1 天<br/>1.3 指针状态去 React 化<br/>2.1 收藏缩略图 + 失败提示<br/>2.2 移动端去 backdrop-filter"]
    B --> C["第三批 · 1–2 天<br/>2.3 自适应画质 + Bloom 分档<br/>2.4 贴图缓存与预热<br/>2.5 iOS 陀螺仪 + 滑动切章"]
    C --> D["第四批 · 持续<br/>3.1 哈希与缓存头<br/>3.2 KTX2 压缩<br/>3.3 / 3.5 ESLint 与拆分"]
```

每一批完成后建议做以下验证：
1. `npm run build` 通过，并对比 `dist/` 各 chunk 的体积；
2. 用国内网络（不挂代理）在手机微信内置浏览器和 Safari 中打开 CloudBase 地址，记录首屏出现时间；
3. 用 Chrome Performance 录制“移动鼠标 10 秒”和“连续切换 6 个章节”两段，对比优化前后的长任务数量和帧率。
