# LONGHUI · 山河有故人 — 项目汇报文件

> 维护路径：`longhui-hometown/PROJECT_REPORT.md`  
> 最近更新：2026-12-15（完成 PR #1 审查合并与腾讯云上海 CloudBase 无损覆盖同步，37/37 构建文件上线并通过公网双端验收 TC-16）  
> 国内免梯子体验地址（腾讯云上海 CloudBase）：https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/  
> 海外高速体验地址（腾讯云 EdgeOne Makers）：https://longhui-hometown.edgeone.dev/  
> GitHub 仓库：https://github.com/phhde2006/longhui-hometown  
> 项目定位：湖南省邵阳市隆回县沉浸式三维数字文化艺术网站

---

## 1. 项目架构图

```mermaid
flowchart TD
    Research["research/ 隆回权威文化研究库 (9 份文档)"] --> DataLayer["src/data/ 独立文化数据层"]
    Assets["public/assets/ (年画/四季/航拍大片/深度图/6 张透明生态植被/4 轨开源真实音频)"] --> Stage
    Assets --> Labs
    Assets --> Audio

    DataLayer --> Store["src/store/useJourneyStore.ts (Zustand + localStorage + 双引擎路由)"]
    Store --> App["src/App.tsx (懒加载 / 输入中枢 / 降级保护)"]

    App --> Stage["src/components/three/WorldStage.tsx (统一单 WebGL 画布 + 选择性 Bloom 辉光)"]
    App --> Fallback["src/components/ui/WebGLFallbackView.tsx (无 WebGL 水墨降级)"]
    App --> UI["src/components/ui/ + src/components/mobile/ (桌面宽屏 HUD 与手机端专属单手 App 壳层)"]
    App --> Labs["src/components/interactions/ (五大交互实验室 + 山河留墨真后端社区弹窗)"]
    App --> Audio["src/audio/SoundEngine.ts (真实自然/竹笛采样 + 3.2s 峡谷卷积混响 + 三共振峰 + 本地上传)"]
    Labs --> CloudBase["src/lib/cloudbase.ts + communityService.ts (CloudBase 上海 PostgreSQL + RLS + RPC)"]
    CloudBase <-->|"anon Publishable Key HTTPS/REST"| PG[("CloudBase PG: homecoming_stats / hometown_guestbook / shared_artworks")]

    Stage --> Utils["src/utils/ (同源高程 / PBR与柔边粒子贴图 / 五版像素分色 / 古籍雕版双页)"]
    Stage --> Shaders["src/shaders/ (9 套 GLSL 着色器含交叉植被风摆/菲涅尔水体/深度置换视差)"]
    Stage --> Scenes["6 大连续三维场景 + SCENE 01/06 独立 A+C & D 双引擎"]
    Audio -.->|"实时 64-bin FFT 频谱"| Scenes
    Audio -.->|"声纹驱动与触觉音效"| Labs
    Labs -->|"收藏作品与缩略图"| Store
```

---

## 2. 文件职责说明

| 目录 / 文件 | 核心职责 |
| --- | --- |
| `research/*.md`（共 9 份） | 隆回县基本县情、历史沿革与人物、民族民俗、非遗档案、自然景观坐标、饮食风物、方言声景、来源网址清单（含开源音频与 AI 创作声明）及交叉事实核查日志 |
| `public/assets/tantou/*.webp`（4 幅） | 由 Google Flow `Nano Banana 3` 依据滩头传统版目构图生成的 3:4 高清年画素材（`mouse-wedding` / `harmony-blessing` / `door-gods` / `fish-abundance`），驱动 3D 工坊与前端五版像素分色印刷机 |
| `public/assets/seasons/*.webp`（4 幅） | 由 `Nano Banana 3` 生成的 16:9 隆回四季风物大片（春油菜花梯田、夏小沙江金银花、秋龙牙百合三辣晒秋、冬七江炭花舞），同时服务于 3D 侧栏画卷与路线 D 全屏景深曲面 |
| `public/assets/foliage/*.webp`（6 幅） | 经边界连通抠底与去白边透明化的高清生态植被贴图（高山古松、阔叶古树、春日油菜花丛、小沙江双色金银花、秋收金黄稻穗、隆回红辣椒丛），彻底替代 SCENE 01/06 中的几何体树冠 |
| `public/assets/cinema/*.webp`（6 幅） | 路线 D 专属：Banana 3 雪峰山云上隆回破晓航拍宽银幕大片（`cloud-longhui-aerial.webp`）及全部 5 幅风景大片对应的离线平滑深度图（`depth-*.webp`） |
| `public/assets/audio/*.mp3`（4 轨） | 来自 Wikimedia Commons 严格合规（CC0 / CC BY 4.0）的中国竹笛、东方画眉鸟鸣、山涧溪水与森林山风实录，经 FFmpeg 响度规范与无缝淡化处理 |
| `public/assets/craft/*.glb`（2 份） | Blender 脚本生成的水车（`wheel.glb`）与花灯（`lantern.glb`）三维模型，用于 SCENE 02/03/05 灯笼与 SCENE 06 春夏秋水车 |
| `src/components/three/craft/*`（6 份） | 模块化三维造境组件（`BlenderDetails.tsx`、`Dance.tsx`、`Homestead.tsx`、`Land.tsx`、`Model.tsx`、`Studio.tsx`），重构村落院落、农田水车、河谷、织架印刷台书案与冬夜炭花舞 |
| `src/components/ui/WorkshopBoundary.tsx` & `src/hooks/useDialogs.ts` | 工坊按需分包错误边界与本地块重试机制；全站弹窗焦点陷阱、`Esc` 关闭、焦点回归与中文输入法防误触保护 |
| `tools/blender/village.py` & `tools/regression.mjs` | Blender 5.3 可复现水车/灯笼生成脚本；基于 Node `node:test` 的 5 项本地回归测试（`npm run check:local`：行囊去重/备份、访客防重、画廊分页、麦克风释放） |
| `src/utils/proceduralTextures.ts` | 程序化高精 PBR 贴图与柔边粒子工厂：柔边炊烟、柔光萤火/霞光、七江炭花星芒贴图，湘中小青瓦瓦楞与老杉木穿斗壁板漫反射/凹凸贴图、雕花木窗棂、高清颗粒晒秋竹匾与交叉立体植被面片生成器 |
| `src/utils/terrainHeight.ts` | 雪峰山脉 JS 与 GLSL 100% 同源域扭曲脊状分形高程与坡度计算模块，保障林海树木、村庄灯火与峰顶路标精准贴地 |
| `src/utils/tantouColorSeparation.ts` | 滩头年画前端离屏 Canvas 实时五色通道分版提取引擎（墨线主版 / 朱砂红 / 雄黄暖金 / 靛青翠绿 / 开脸胭脂），支持重着色与棕刷飞白渗透 |
| `src/utils/weiyuanBookTextures.ts` | 动态生成《海国图志》4 卷高分辨率清代雕版竖排图文（乌丝栏、黑口鱼尾、朱砂句读、古微堂藏书印）与线描古海舆图、纸砖切口纹理 |
| `src/data/*.ts`（共 8 份） | 独立文化数据层，新增 `seasonsData.ts` 四季地标物产档案，完善 `tantouPrints.ts` 与 `soundscapes.ts` 的素材路径与透明授权说明 |
| `src/store/useJourneyStore.ts` | Zustand 全局状态管理：场景路由、独立视觉引擎模式（`3d-ac` ⇄ `cinema-d` 及 URL `?view=` 同步）、浮层收起、相机景深、视差、滩头版目、魏源页码、四季切换、音频状态与 `localStorage` 持久化记忆库 |
| `src/audio/SoundEngine.ts` | 去电子化高保真 Web Audio 引擎：真实自然/竹笛多轨混音、3.2s 立体声高山峡谷脉冲响应 `ConvolverNode`、三共振峰“呜[u]→哇[a]”气鸣声道回声、主动授权麦克风与本地音频直连播放 |
| `src/shaders/*.ts`（共 9 份） | 新增 `foliageCardShader.ts`（交叉立体植被风摆与雾融）、`depthParallaxShader.ts`（2.5D/3D 深度置换视差），全面升级 `waterRippleShader.ts`（4 波法线 + Schlick 菲涅尔反射 + 碎金波光与远端渐隐） |
| `src/components/three/Scene01~06*.tsx` + `Scene01/06DepthCinema.tsx` + `CinematicPostFX.tsx` | 路线 A+C 独立重构 `Scene01CloudLonghui` 与 `Scene06HumanLonghui`（交叉透明生态林海花海、PBR 民居、柔边粒子、远山轮廓与冬夜临水观火台）；路线 D 独立新建 `Scene01DepthCinema` 与 `Scene06DepthCinema`；新增原生 Three.js 轻量化 `CinematicPostFX` 选择性 UnrealBloom 后处理 |
| `src/components/interactions/*.tsx`（共 5 份） | 数字挑花实验室、五版高清分色滩头印刷机、支持本地真声导入的山谷声音实验室、我的隆回记忆海报抽屉、穿越隆回时空地图 |
| `docs/FRONTEND_OPTIMIZATION.md` | 前端优化建议文档：按优先级列出性能、国内可用性、移动端体验、缓存与工程规范问题，附代码位置、修改方案与落地顺序 |
| `docs/HANDOVER.md` | 项目全量交接文档：涵盖线上环境与到期提醒、环境变量与安全红线、架构与代码地图、CloudBase PostgreSQL 表结构与 RPC、Android 模拟器调试、上线/回滚 SOP、文化素材约束、风险排障与迭代路线图 |
| `src/store/pointerRef.ts` | 脱离 React 订阅的模块级指针/陀螺仪 NDC 坐标缓存，消除高频鼠标移动触发的组件重渲染与对象分配 |
| `src/utils/canvasThumbnail.ts` | 将高分辨率作品画布等比缩放并编码为轻量 WebP/JPEG 缩略图（~15–65 KB），彻底避免 localStorage 5MB 配额溢出 |
| `src/components/interactions/maplibre-theme.css` | 独立拆分的 MapLibre GL 样式表与墨韵弹窗覆写，仅在打开「时空地图」时按需加载，首屏 CSS 缩减 92.8% |
| `src/components/ui/*.tsx`（共 6 份） | 电影开场帷幕（底部实时展示云端归乡人次）、极简边缘 HUD（新增顶栏「山河留墨」入口）、声音控制台、章节叙事浮层、考据出处档案弹窗、水墨降级视图 |
| `src/hooks/useMobileViewport.ts` | 窄屏/竖屏响应式检测 Hook（`< 768px` 与竖屏态监听），自动触发移动端专属壳层与竖屏相机适配 |
| `src/components/mobile/MobileShellHUD.tsx` | 手机端专属 App 级交互壳层：单行极简顶栏、可展开/收起底部抽屉（含四季画卷与卷次操作）、SCENE 01 底部横滑「雪峰五境」胶囊、实底章节/工坊快选面板与单手 5 Tab 底部导览条 |
| `src/lib/cloudbase.ts` | CloudBase Web SDK 共享单例封装（`getCloudbaseRdb()`）及强类型 PostgreSQL RPC 调用封装（`callCloudbasePgRpc<T>()`），按需懒加载进入独立 `vendor-cloudbase` 分包，不阻塞首屏 |
| `src/services/communityService.ts` | 真后端全栈数据服务层：封装 8 大隆回乡镇归乡打卡（`recordHomecomingVisit`）、山河留墨墙读写与点赞（`fetchGuestbookEntries` / `createGuestbookEntry` / `likeGuestbookEntry`）、非遗云画廊发布与 `?work=<uuid>` 专属直达链接（`publishSharedArtwork` / `fetchSharedArtworkById`） |
| `src/components/interactions/CloudCommunityModal.tsx` | 全栈社区交互弹窗：实时展示 8 乡镇归乡热度胶囊、故乡留墨墙发布/筛选/点赞、非遗云画廊展示与一键复制分享链接，并支持打开 `?work=<uuid>` 自动弹出「故人赠画」直达赏鉴弹窗 |
| `cloudbase/migrations/20261213195000_longhui_community_schema.sql` | 腾讯云上海 CloudBase PostgreSQL 完整建表迁移脚本：3 张核心表、索引、最小 `anon` 表级权限、RLS 校验策略及 3 个 `SECURITY DEFINER` 原子 RPC 函数 |
| `.env.example` / `src/vite-env.d.ts` | CloudBase 前端公开环境配置模板（真实 Publishable Key 仅保存于受 `.gitignore` 保护的 `.env.local`）与 Vite 环境变量类型声明 |

---

## 3. 核心功能调用链

1. **云上隆回同源地貌与林海云雾链路**：
   `src/utils/terrainHeight.ts` 与 `mountainTerrainShader.ts` 共享域扭曲脊状高程公式 → GPU 端通过有限差分求得真实法线渲染阳坡金脊与山阴岩影 → CPU 端同源采样避开河道与绝壁，批量写入 1,280 株杉松/阔叶古树 `InstancedMesh` 矩阵与 5 处峰顶路标高度，叠加 125 朵 `volumetricCloudShader` 立体蓬松云团与三重青绿远山。
2. **滩头木版高清五版像素分色套印链路**：
   用户切换版目 → `loadAndSeparateTantouPlate()` 异步加载 `/assets/tantou/*.webp` 并在离屏 Canvas 按 HSV/明度去纸底拆解缓存 5 块透明雕版遮罩 → 用户拖拽宣纸套准、自由改配天然矿物颜料、长按棕刷蓄力压力 → `stampSeparatedLayer()` 以正片叠底与木纹飞白纹理实时叠印 → 同步支持 3D 工坊中反像梨木雕版按压显影与 PNG 导出收藏。
3. **去电子化自然声景与本地乡音直连链路**：
   用户解除静音/播放预设或导入本地音频 → `SoundEngine` 异步解码 `/assets/audio/*.mp3`（真实竹笛、画眉、溪水、山风）或用户本地 `File.arrayBuffer()` → 经 3.2s 立体声高山峡谷 `ConvolverNode` 与三共振峰“呜—哇”气鸣回声总线汇聚至 128-point `AnalyserNode` → 实时驱动 `Scene04ValleyEcho` 三维峡谷波浪与 `ValleySoundLab` 声纹画布。
4. **清代线装《海国图志》实体物理翻页链路**：
   点击卷次按钮或直接点击 3D 左右书页 → `Scene05WeiYuanWorld` 启动翻页状态机（`0.65s` `easeInOutCubic`）→ 同步绑定底层新旧页与活页正反面高清 `CanvasTexture` → `bookPageCurlShader.ts` 沿书脊锚定执行 `0→180°` 柔韧拱起微卷形变 → 翻页完毕彻底落平贴合并隐藏活页，同时按卷次动态增减左右书叠厚度并播放三段式宣纸翻页摩擦音。
5. **人间隆回四季物产与风物画卷联动链路**：
   点击春/夏/秋/冬 → `useJourneyStore.setSeason()` → `Scene06HumanLonghui` 同步切换层叠梯田着色、680 株 `InstancedMesh` 作物花海（金黄油菜花 / 银白金黄双色金银花 / 金稻红椒 / 霜茬）、青瓦木楼檐下红椒/腊味与院坝晒秋竹匾、四季天气微粒及冬夜七江炭花舞双环炽热旋转火雨，并联动 `SceneOverlayNarratives` 展示对应的高清「隆回四季风物志」画卷与国家地理标志特产标签。
6. **双端一体适配与 CloudBase PostgreSQL 真后端全栈链路**：
   `useMobileViewport()` 在 `< 768px` 自动切入 `MobileShellHUD`（单行顶栏 + 横滑峰顶胶囊 + Bottom Sheet + 单手 5 Tab 栏）并联动 `WorldStage` 竖屏自适应 FOV/距离/居中偏置 → 首屏空闲 900ms 后动态懒加载 `communityService`（独立 `vendor-cloudbase` 分包）以 `anon` Publishable Key 调用腾讯云上海 CloudBase PostgreSQL `record_homecoming_visit` RPC 与表查询，实时同步顶栏与开场幕布归乡计数 → 用户在「山河留墨」弹窗或「记忆行囊」点击云端分享时写入 `hometown_guestbook` / `shared_artworks` 并生成 `?work=<uuid>` 专属直达链接，供手机与微信好友免登录打开赏鉴。

---

## 4. 测试用例

| 编号 | 测试场景 | 执行方式 / 命令 | 实测结果 |
| --- | --- | --- | --- |
| TC-01 | TypeScript 静态检查与生产构建 | `npm run typecheck` && `npm run build` | **通过**（零报错，7.46s 构建完成，主入口 38.32 kB gzip） |
| TC-02 | SCENE 01 云上隆回立体山脊、体积云海与贴地林海 | 桌面 `1440×900` 实机访问与截屏核查 | **通过**（立体山脊明暗锐利、1,280 株松杉古树精准贴坡、柔边体积云缠腰、5 处路标零遮挡） |
| TC-03 | SCENE 03 滩头工坊与五版高清分色印刷机 | 3D 切换版目按压 + 弹窗五版套印、换色、拖拽 | **通过**（左侧横轴悬纸高清正印、案台反像梨木雕版与印刷机五版套印细节达出版级，4 幅 `.webp` 均 HTTP 200） |
| TC-04 | SCENE 04 山谷声音实验室去电子化声景 | 播放竹笛/画眉预设并检测音频请求与 FFT 能量 | **通过**（4 轨真实 `.mp3` 全数 HTTP 200，声场能量 30%–39% 实时驱动声纹，本地导入与麦克风通道就绪） |
| TC-05 | SCENE 05 魏源《海国图志》实体物理翻页 | 连续切换第 1 → 2 → 3 → 1 卷并截屏检查 | **通过**（双页居右完整无遮挡、清代雕版竖排图文与舆图清晰，0.65s 柔韧翻页并彻底落平贴合） |
| TC-06 | SCENE 06 人间隆回四季特产与风物画卷 | 依次切换春/夏/秋/冬四态并核验 3D 与画卷 | **通过**（梯田花海、青瓦民居炊烟、金银花/晒秋竹匾、七江炭花舞火雨与 4 幅四季 `.webp` 全部 HTTP 200 精准同步） |
| TC-07 | 移动端 `390×844` 适配与零错误基线 | 窄屏视口实测 SCENE 01/06 与印刷机 | **通过**（四季按钮 2×2 不折行、高清风物图嵌合卡内无溢出，全程 0 控制台报错、50/50 网络请求 200） |
| TC-08 | 叙事浮层/四季画卷主动收起与 `H` 键纯净赏景 | 桌面 `1440×900` 实测左卡收起/重展、右上纯净赏景、`H` 键切屏与画卷独立收起 | **通过**（所有浮层可独立或一键收起为极简胶囊，无遮挡观赏 3D 场景，全程 0 控制台报错） |
| TC-09 | SCENE 01 & 06 双独立引擎（A+C 实时 3D ⇄ D 航拍景深）与精修复测 | 桌面 `1440×900` + 移动 `390×844` 全流程截屏对比与 URL `?view=` 直达测试 | **通过**（12 张新增 `.webp` 全 HTTP 200；A+C 彻底消灭圆锥树/方形粒子并接入远山暮霞与柔光霞晕；D 版宽银幕深度曲面满屏无黑边；移动端流式双行顶栏零重叠零遮挡；0 控制台报错） |
| TC-10 | EdgeOne Makers 公网 HTTPS 线上实测 | 实机访问 `https://longhui-hometown.edgeone.dev/` | **通过**（HTTP 200，首屏片头与 SCENE 01 航拍景深画卷、峰顶地标与全章导航均完整渲染，0 控制台错误与 0 静态资源 404） |
| TC-11 | 腾讯云中国站上海 CloudBase 国内公网双端实测 | 桌面 `1440×900` + 移动 `390×844` 实机访问 `https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/` | **通过**（HTTP 200，全部 39 个静态构建文件与 50/50 网络请求 100% 成功；首屏航拍景深画卷、切换 3D 精模 `?view=3d`、滩头年画印刷机 4 套版目与人间隆回四季画卷均正常渲染；0 控制台报错、0 资源 404；移动端顶栏与模式切换器无遮挡） |
| TC-12 | v3.1.0 前端性能优化双端验收 | `npm run typecheck && npm run build` + 本地 `http://127.0.0.1:4178/` 桌面 `1440×900` & 移动 `390×844` 实测 | **通过**（首屏 CSS `70.65 KB → 5.07 KB`、首屏 `WorldStage` `133.68 KB → 24.28 KB`；0 Google Fonts 请求、0 控制台错误、38/38 请求 200 OK；MapLibre CSS 按需加载正常；五版滩头年画收藏缩略图压缩为 `data:image/webp` 约 64 KB；移动端 `html.perf-lite` 自动生效） |
| TC-13 | v3.1.0 腾讯云上海 CloudBase 覆盖上线实测 | 实机访问 `https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/?v=310` | **通过**（确认加载新版 `index-C6HHynjI.js`、`index-Dcglb3j9.css` 与按需 `LonghuiSpaceTimeMap-DNXtYfB_.css` 均 HTTP 200；0 Google Fonts 请求、0 控制台错误、0 失败请求；首屏航拍景深画卷与时空地图渲染完整） |
| TC-14 | v3.2.0 双端一体手机壳层 + CloudBase PostgreSQL 真后端全栈实测 | 本机 Android Studio 模拟器（`TianBangBang_API35` / Android 15 / `1080×2400` Chrome via `adb reverse`）+ 内置浏览器桌面端 `1440×900` 双端实测 | **通过**（安卓真机实测通过开场防机翻幕布与实时归乡数加载、SCENE 01 极简单行顶栏 + 横滑峰顶胶囊 + Bottom Sheet + 5 Tab 底栏、SCENE 05 竖屏《海国图志》居中渲染、SCENE 06 四季风物画卷、滩头年画印刷机竖屏触控，以及「山河留墨」弹窗真实写入「滩头镇」打卡与留言点赞并持久化落库腾讯云上海 PostgreSQL；桌面端 17/17 请求 HTTP 200/204、0 控制台报错、宽屏布局不受影响） |
| TC-15 | v3.2.0 腾讯云上海公网 HTTPS 覆盖上线双端实测 | 本机 Android Studio 模拟器 Chrome + 桌面内置浏览器 `1440×900` 直连 `https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/?v=320` | **通过**（34/34 终版构建文件无损覆盖上线；确认加载新版 `index-DoTO7pdX.js` 与 `index-C__vioRG.css`，16/16 请求全数 HTTP 200/204、0 控制台报错；桌面端与安卓模拟器公网直连实时联动 CloudBase PostgreSQL 归乡计数至 `16` 次，「山河留墨」弹窗与 8 乡镇统计完整可用） |
| TC-16 | PR #1 审查、合并与腾讯云上海公网 HTTPS 覆盖上线双端实测 | `npm run check:local`（5/5）+ `npm run typecheck && npm run build` + 本地与公网 `https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/?view=3d&v=pr1`（桌面 `1440×900` & 移动 `390×844`） | **通过**（PR #1 `a304971` 审查合并，37/37 构建文件含新增 `/assets/craft/lantern.glb` 与 `wheel.glb` 无损覆盖上线；公网确认加载新版 `index-iOluAb3a.js`、`index-jpaTPouH.css` 与两个 `.glb` 全数 HTTP 200；真实 CloudBase PG `homecoming_stats`、`hometown_guestbook`、`shared_artworks` 分页与 `record_homecoming_visit` 全数 HTTP 200；桌面端与移动端 `390×844` 零 4xx/5xx、零控制台报错、零横向溢出） |

---

## 5. 运行日志说明

- **本地开发与构建日志**：通过 `npm run dev` 或 `npm run build` 输出至终端；若同时新增/重构多个静态资源与源码模块，可使用 `npx vite --force` 刷新预构建缓存确保全部热更新同步生效。
- **浏览器运行时状态与排查指南**：
  - **正常日志基线**：无未捕获 JS/WebGL 错误，`/assets/tantou/*.webp`、`/assets/seasons/*.webp` 与 `/assets/audio/*.mp3` 全部返回 HTTP 200。
  - **音频解码与默认静音**：首页默认静音；点击右上角静音按钮、开场「伴雪峰风声进入」或在声音实验室播放/导入本地音频后解锁 `AudioContext` 并自动加载真实自然采样，加载前由柔和风滤无缝过渡。
  - **GPU 资源释放与降级**：所有新增 `InstancedMesh`、`BufferGeometry`、`CanvasTexture` 与 `TextureLoader` 贴图均在组件卸载钩子中执行 `dispose()`；支持 `webglcontextlost` 捕获、`WebGLFallbackView` 水墨降级与页面后台自动休眠渲染。

---

## 6. 修改记录

| 日期 | 版本 | 改动内容 | 涉及文件 | 改动原因 |
| --- | --- | --- | --- | --- |
| 2026-12-15 | v3.2.1 (PR #1) | 审查、本地实测并合并 Codex 提交的 GitHub PR #1（`a304971`，45 个文件改动）：精修六章实时三维场景并新增 `src/components/three/craft/*` 与 Blender 生成的 `/assets/craft/lantern.glb`、`wheel.glb`；新增开场三维/画卷切换、全站弹窗焦点陷阱（`useDialogs`）与工坊加载失败重试边界（`WorkshopBoundary`）、记忆行囊 JSON 备份/恢复/去重、云端 SDK 真按需动态导入与画廊 `.range()` 分页、GLSL `smoothstep` 兼容与 PostFX 释放修复及 5 项本地回归测试（`npm run check:local`）。完成全部 37 个构建文件无损同步至腾讯云上海 CloudBase 静态网站托管并通过公网双端验收（TC-16） | PR #1 全部 45 文件、`PROJECT_REPORT.md`、`docs/HANDOVER.md` | 响应用户审核合并 Codex PR #1 并同步上线腾讯云正式环境的请求 |
| 2026-12-14 | v3.2.0-doc | 编写项目全量交接文档 `docs/HANDOVER.md`，系统整理线上入口、CloudBase 体验版到期提醒、`.env.local` 凭证获取与安全边界、代码地图、PostgreSQL 3 表与 3 RPC 结构、Android 模拟器 `adb reverse` 调试方法、CloudBase 无损覆盖上线/回滚流程、EdgeOne 同步注意、已知风险排障与后续路线图 | `docs/HANDOVER.md`, `PROJECT_REPORT.md` | 响应用户编写项目交接文档的需求，便于后续维护、协作与运营交接 |
| 2026-12-13 | v3.2.0 | 完成同域双端一体移动端 App 级可视化适配与腾讯云上海 CloudBase PostgreSQL 真后端上线准备：① 建成 3 张核心表（`homecoming_stats`/`hometown_guestbook`/`shared_artworks`）、最小 `anon` 权限、RLS 与 3 个原子 RPC，使用独立 `vendor-cloudbase` 懒加载分包零阻塞接入前端；② 新增手机端专属 `MobileShellHUD`（单行顶栏、可折叠 Bottom Sheet、SCENE 01 横滑五境胶囊、单手 5 Tab 栏）、竖屏 3D 相机 FOV/居中自适应、防滑屏画布 `touch-action: none`、微信长按存图提示与防 Chrome 自动机翻 `<meta name="google" content="notranslate" />`；③ 新增「山河留墨」真后端社区弹窗与 `?work=<uuid>` 非遗作品云端直达分享；④ 通过 Android Studio 模拟器（Android 15 `1080×2400`）真机全链路读写截屏与桌面 `1440×900` 回归验收（TC-14），并推送 GitHub | `cloudbase/migrations/20261213195000_longhui_community_schema.sql`, `.env.example`, `src/vite-env.d.ts`, `src/lib/cloudbase.ts`, `src/services/communityService.ts`, `src/hooks/useMobileViewport.ts`, `src/components/mobile/MobileShellHUD.tsx`, `src/components/interactions/CloudCommunityModal.tsx`, `src/components/interactions/MemoryArchiveDrawer.tsx`, `src/components/interactions/HuayaoStitchLab.tsx`, `src/components/interactions/TantouPrintPress.tsx`, `src/components/three/WorldStage.tsx`, `src/components/three/Scene01CloudLonghui.tsx`, `src/components/three/Scene01DepthCinema.tsx`, `src/components/ui/ChapterHUD.tsx`, `src/components/ui/OpeningCurtain.tsx`, `src/store/useJourneyStore.ts`, `src/App.tsx`, `src/index.css`, `index.html`, `vite.config.ts`, `package.json`, `PROJECT_REPORT.md` | 满足用户手机端专属适配、真实后端读写持久化及 Android Studio 模拟器实机验收需求 |
| 2026-12-13 | v3.1.0 | 落地前端优化建议 P0/P1 核心项与部分 P2 清理（移除阻塞式 Google Fonts、拆分 65.88 KB 地图 CSS、删除 `gsap`、6 大场景 `React.lazy` 分包、指针去高频重渲染、收藏 WebP 缩略图与超配额提示、iOS 陀螺仪权限与滑屏切章、移动端 `.perf-lite` 与半分辨率 Bloom、独立 `dispose()` 与四季贴图错峰预热），并已推送 GitHub（`d4c047c`）与覆盖上线腾讯云上海 CloudBase 公网环境（通过 TC-12 & TC-13 实测） | `index.html`, `package.json`, `vite.config.ts`, `src/index.css`, `src/App.tsx`, `src/store/pointerRef.ts`, `src/store/useJourneyStore.ts`, `src/utils/canvasThumbnail.ts`, `src/components/interactions/maplibre-theme.css`, `LonghuiSpaceTimeMap.tsx`, `HuayaoStitchLab.tsx`, `TantouPrintPress.tsx`, `ValleySoundLab.tsx`, `OpeningCurtain.tsx`, `ChapterHUD.tsx`, `WorldStage.tsx`, `CinematicPostFX.tsx`, `Scene01CloudLonghui.tsx`, `Scene01DepthCinema.tsx`, `Scene02HuayaoMountain.tsx`, `Scene06HumanLonghui.tsx`, `Scene06DepthCinema.tsx`, `docs/FRONTEND_OPTIMIZATION.md`, `PROJECT_REPORT.md` | 落地前端审阅建议并同步全链路发布，根治国内首屏字体超时白屏、显著压缩首屏体积、消除高频重渲染并全面提升移动端流畅度与存储可靠性 |
| 2026-12-13 | v3.0.2-doc | 通读前端源码与构建产物，新增前端优化建议文档（按 P0/P1/P2 列出国内字体阻塞、地图 CSS 进首屏、指针状态高频重渲染、收藏 dataURL 超配额、backdrop-filter 合成开销、自适应画质、切章卡顿、iOS 陀螺仪权限、资源缓存与工程规范等问题及落地顺序）；本次未改动代码 | `docs/FRONTEND_OPTIMIZATION.md`, `PROJECT_REPORT.md` | 用户要求审阅前端并给出优化建议 |
| 2026-12-11 | v3.0.2 | 将全部 39 个静态构建产物完整部署至腾讯云中国站上海 CloudBase 体验版环境（`square-skunk-d0gab3zbhc73fea03`）静态网站托管，上线国内免梯子公网地址 `https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/` 并完成桌面/移动双端全链路公网实测（TC-11 全项通过） | `PROJECT_REPORT.md` | 解决国际站 `*.edgeone.dev` 国内需挂梯子的问题，确保亲友在手机与电脑端可直接流畅访问 |
| 2026-12-11 | v3.0.1 | 将 SCENE 01（云上隆回）与 SCENE 06（人间隆回）默认视觉切换为航拍景深画卷（`cinema-d`）；通过 `gh` 将项目源码完整推送至 GitHub 公开仓库 `phhde2006/longhui-hometown`；使用 Python 生成 POSIX 正斜杠合规部署包并发布至腾讯云 EdgeOne Makers 正式公网地址 `https://longhui-hometown.edgeone.dev/`（通过线上实机验收） | `src/store/useJourneyStore.ts`, `.gitignore`, `PROJECT_REPORT.md` | 满足用户默认航拍画卷偏好，并实现手机与电脑双端公网 HTTPS 一键分享体验与 GitHub 开源归档 |
| 2026-12-11 | v3.0.0 | 为 SCENE 01 与 SCENE 06 打造两套完全独立的顶级视觉引擎并支持顶栏切换与 URL（`?view=3d` / `?view=cinema`）独立直达：① **路线 A+C（实时 3D 造境版）**：接入 6 张透明抠底高清生态植被替换全部几何圆锥/多面体树、升级湘中青瓦木楼 PBR 瓦楞/木板/雕花窗/颗粒竹匾贴图、升级 4 波菲涅尔资水水面、柔边羽化炊烟/流萤/星芒火雨与原生 Three.js 轻量化选择性 Bloom 电影光晕，补齐 SCENE 06 远山轮廓与冬夜临水观火台；② **路线 D（航拍景深画卷版）**：新建 `Scene01DepthCinema` 与 `Scene06DepthCinema`，结合 Banana 3 雪峰山航拍与四季大片 + 5 张离线平滑深度图实现 2.5D/3D 实时曲面视差与动态流云/春雨/流萤/炭花火雨叠加；③ 顶栏重构为流式双行彻底消除移动端切换器遮挡 | `public/assets/foliage/*`, `public/assets/cinema/*`, `src/utils/proceduralTextures.ts`, `src/shaders/foliageCardShader.ts`, `src/shaders/depthParallaxShader.ts`, `src/shaders/waterRippleShader.ts`, `src/components/three/CinematicPostFX.tsx`, `Scene01CloudLonghui.tsx`, `Scene01DepthCinema.tsx`, `Scene06HumanLonghui.tsx`, `Scene06DepthCinema.tsx`, `WorldStage.tsx`, `ChapterHUD.tsx`, `SceneOverlayNarratives.tsx`, `useJourneyStore.ts`, `research/sources.md`, `PROJECT_REPORT.md` | 响应用户“A+C 和 D 都单独一个”的最高画质升级要求，彻底根除低模塑料感与方块粒子，并提供可自由对比的两套独立电影级视觉版本 |
| 2026-12-11 | v2.0.2 | 为左侧章节叙事浮层与 SCENE 06 右下「隆回四季风物志」画卷增加独立主动收起/展开胶囊切换；顶部 HUD 新增「纯净赏景」一键清屏按钮，并支持键盘 `H` 键快捷隐藏/恢复全部解说浮层 | `useJourneyStore.ts`, `SceneOverlayNarratives.tsx`, `ChapterHUD.tsx`, `App.tsx`, `PROJECT_REPORT.md` | 解决文字浮层遮挡三维场景赏景视野的问题，提升沉浸观感 |
| 2026-12-11 | v2.0.1 | 修复二轮验收与终审发现的构图微瑕：调整 SCENE 01 5 处路标避让右侧导航、缩精致林海比例并柔化霞光；修正 SCENE 03 悬纸木轴水平横挂；右移 SCENE 05《海国图志》完整展示双页并提速翻页至 0.65s；优化 SCENE 06 右下画卷留白避让导航条与移动端 2×2 四季按钮 | `Scene01CloudLonghui.tsx`, `Scene03TantouPaperFire.tsx`, `Scene05WeiYuanWorld.tsx`, `SceneOverlayNarratives.tsx`, `src/index.css`, `PROJECT_REPORT.md` | 依据首轮与二轮真实浏览器双端截屏逐像素打磨至零遮挡交付水准 |
| 2026-12-11 | v2.0.0 | 完成五维视听与三维品质深度升级：接入 Banana 3 生成的 4 幅高清滩头年画与 4 幅隆回四季风物；接入 4 轨 Wikimedia CC0/CC BY 真实自然与竹笛音频；重构云上隆回（同源高程/真法线山脊/体积云团/高密度林海）、滩头年画（前端像素级五版分色印刷机 + 3D 正反雕版）、声景系统（3.2s 峡谷卷积混响 + 三共振峰气鸣 + 本地上传）、魏源线装《海国图志》物理翻页与人间隆回四季特产 3D 世界 | `public/assets/**`, `src/utils/*`, `src/shaders/*`, `src/audio/SoundEngine.ts`, `src/data/*`, `src/components/three/Scene01/03/04/05/06*`, `src/components/interactions/TantouPrintPress.tsx`, `ValleySoundLab.tsx`, `SceneOverlayNarratives.tsx`, `SourceArchiveModal.tsx`, `research/sources.md` | 响应用户质量优先升级指令，全面提升三维建模、非遗美术细节、声景自然度与翻页物理质感 |
| 2026-12-11 | v1.0.2 | 修复考据档案弹窗关闭按钮窄屏折行，补全 `README.md`、`TEST_AND_ACCEPTANCE_REPORT.md` 与 `PROJECT_REPORT.md` | `SourceArchiveModal.tsx`, `README.md`, `docs/*`, `PROJECT_REPORT.md` | 浏览器复测细节打磨与首版交付归档 |
| 2026-12-11 | v1.0.1 | 修复模态弹窗层级被 WebGL 画布遮挡问题及移动端顶栏换行 | `src/index.css`, `src/components/interactions/*.tsx`, `ChapterHUD.tsx` | 首轮端到端验收缺陷修复 |
| 2026-12-11 | v1.0.0 | 完成阶段一至阶段七初始全量构建（9 份文化资料库、6 场景、5 交互与音频系统） | `research/*`, `docs/*`, `src/**/*` | 从零构建「LONGHUI · 山河有故人」网站 |
