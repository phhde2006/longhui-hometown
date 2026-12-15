# LONGHUI · 山河有故人 — 项目交接文档

> **交接文档路径**：`longhui-hometown/docs/HANDOVER.md`  
> **交接日期**：2026-12-15  
> **当前版本**：`v3.2.1`（已合并 Codex PR #1，Git `main` 核心代码提交：`a304971`）  
> **项目根目录**：`c:\Users\smart\Desktop\反重力\longhui-hometown`  
> **项目定位**：湖南省邵阳市隆回县沉浸式三维数字文化艺术网站（同域双端一体 + 腾讯云上海 CloudBase PostgreSQL 全栈真后端）

---

## 1. 项目概览与线上入口

### 1.1 一句话定位
本项目将湖南省邵阳市隆回县的雪峰山脉地貌、四项国家级非物质文化遗产（**花瑶挑花、滩头木版年画、花瑶呜哇山歌、滩头手工抄纸技艺**）、近代思想家**魏源**与《海国图志》、梅山文化本土实践（七江炭花舞、滩头纸马）以及四季风物，构建为一座包含 **6 大连续三维场景、5 大原创交互工坊、双视觉引擎（航拍景深画卷 / 实时 3D 精模）与真后端「山河留墨 / 非遗云画廊」社区** 的数字故乡。

### 1.2 线上环境与代码仓库一览

| 渠道 / 环境 | 地址 / 标识 | 当前版本 | 状态与说明 |
| --- | --- | --- | --- |
| **国内正式主站（推荐）** | https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/ | **`v3.2.1` (PR #1)** | 腾讯云中国站上海 CloudBase 静态网站托管，**国内免梯子直连**，已联通真后端 PostgreSQL 并同步 PR #1 全部 37 个构建产物（含 `/assets/craft/*.glb`），通过桌面与移动公网验收（TC-16） |
| **CloudBase 云环境 ID** | `square-skunk-d0gab3zbhc73fea03`（地域：`ap-shanghai`） | **`v3.2.1`** | 0 元体验版，**有效期至 `2027-06-11`**（到期前需续期或迁出） |
| **海外备用站** | https://longhui-hometown.edgeone.dev/ | `v3.0.1` | 腾讯云 EdgeOne Makers 国际节点，**未同步 `v3.1.0` 及以后版本**（详见第 6.3 节同步指引） |
| **GitHub 公开仓库** | https://github.com/phhde2006/longhui-hometown | **`v3.2.1`** (`a304971`+) | `main` 分支已合并 PR #1；含源码、静态素材、GLB 模型与 Blender 脚本、SQL 迁移脚本、回归测试与 9 份文化研究档案 |

### 1.3 交接时运行状态
- 线上国内主站（静态前端 + 上海 PostgreSQL 后端）处于**健康运行态**；已实测实时累积归乡人次、留言点赞持久化与非遗作品分享链路。
- 本地无残留后台开发服务器或 `adb` 守护进程。

---

## 2. 凭证、环境变量与安全红线

### 2.1 环境变量配置（本地启动与构建必备）
前端通过 Vite 注入腾讯云 CloudBase 公开环境变量。仓库仅保留模板 `.env.example`，真实值位于被 `.gitignore` 忽略的 `.env.local`：

```dotenv
# 复制 .env.example 为 .env.local 后填入：
VITE_CLOUDBASE_ENV_ID=square-skunk-d0gab3zbhc73fea03
VITE_CLOUDBASE_REGION=ap-shanghai
VITE_PUBLISHABLE_KEY=<从腾讯云 CloudBase 控制台复制的前端 Publishable Key>
```

> **如何重新获取 `VITE_PUBLISHABLE_KEY`**：  
> 登录腾讯云中国站 CloudBase 控制台 → 进入上海环境 `square-skunk-d0gab3zbhc73fea03` → 「环境配置 / 访问凭证 / Publishable Key」中复制客户端公开密钥（`role: anon`，完整长度约 1182 字符，粘贴时务必核对首尾无缺字或换行，缺字符会导致网关返回 `401`）。

### 2.2 不可触碰的安全红线
1. **严禁将 `.env.local` 提交进 Git**：`.gitignore` 已包含 `*.local`，每次推送前仍应运行 `git status` 二次确认。
2. **严禁在前端使用或硬编码服务端 API Key / SecretKey**：前端只允许使用受 RLS 约束的 `anon` Publishable Key。
3. **无密钥时优雅降级**：若本地未配置 `.env.local`，主站全部 6 大场景、5 大工坊与 `localStorage` 本地记忆收藏仍可 100% 正常运行，仅「山河留墨 / 归乡统计 / 云端分享链接」自动静默降级或提示“云端后端尚未配置”。
4. **费用与套餐红线**：当前 CloudBase 为 0 元体验版，严禁在未获项目负责人确认前切换付费套餐或开通计费增值项。

### 2.3 本机网络与环境注意
- **GitHub 推送代理**：当前交接机推送 GitHub 需走本机代理（例如 `http://127.0.0.1:7890`）；接手方若网络直连正常可忽略。
- **HTTPS 与麦克风权限**：「山谷声音实验室」的浏览器麦克风回声交互受浏览器安全沙箱限制，仅在 `https://` 线上域或本地 `http://127.0.0.1` / `localhost` 下生效。

---

## 3. 系统架构与代码地图

### 3.1 技术栈总览
- **前端框架**：React `18.3` + TypeScript `5.6` + Vite `6.0`
- **三维与渲染**：Three.js `0.170` + `@react-three/fiber` `8.17` + `@react-three/drei` `9.120` + 9 套自定义 GLSL 着色器 + 原生轻量化 `CinematicPostFX`（选择性 `UnrealBloomPass`）
- **交互与动效**：Framer Motion `11.15` + 原生 Canvas 2D（挑花/年画五版像素分色/声纹/海报）+ MapLibre GL JS `4.7`（纯离线 GeoJSON 水墨矢量底图 + 无 WebGL 自动 SVG 降级）
- **声学系统**：Web Audio API（4 轨真实 CC0/CC BY 采样 + 3.2s 立体声高山峡谷卷积混响 `ConvolverNode` + 三共振峰气鸣声道 + 128-point FFT + 麦克风与本地音频直连）
- **状态管理**：Zustand `5.0`（高频鼠标/陀螺仪坐标剥离至 `src/store/pointerRef.ts` 零重渲染）
- **后端服务**：`@cloudbase/js-sdk` `3.11.3`（拆入独立 `vendor-cloudbase` 分包，首屏空闲 900ms 后懒加载）+ 腾讯云上海 PostgreSQL（PostgREST + 受控 RPC）

### 3.2 全局架构图

```mermaid
flowchart TD
    Research["research/ 9 份权威隆回文化研究文档"] --> Data["src/data/ 8 份独立文化数据层"]
    Assets["public/assets/ 24 个媒体文件 (年画/四季/航拍深度/透明植被/4轨实录音频)"] --> Stage
    Assets --> Labs
    Assets --> Audio

    Data --> Store["src/store/useJourneyStore.ts + pointerRef.ts"]
    Store --> App["src/App.tsx (懒加载/滚轮键盘触控中枢/WebGL降级)"]

    App --> Stage["src/components/three/WorldStage.tsx (单 WebGL 画布 + 竖屏相机适配)"]
    App --> DesktopUI["src/components/ui/ (宽屏电影 HUD / 浮层 / 考据弹窗)"]
    App --> MobileUI["src/components/mobile/MobileShellHUD.tsx (<768px 专属单手 App 壳层)"]
    App --> Labs["src/components/interactions/ (5 大原创交互工坊 + 山河留墨弹窗)"]
    App --> Audio["src/audio/SoundEngine.ts"]

    Stage --> Scenes["6 大按需懒加载三维场景 (SCENE 01/06 含 cinema-d 与 3d-ac 双引擎)"]
    Stage --> Shaders["src/shaders/ (9 套 GLSL)"]
    Stage --> Utils["src/utils/ (同源高程 / PBR与粒子 / 五版分色 / 雕版古籍 / 缩略图)"]

    Labs --> Community["src/services/communityService.ts -> src/lib/cloudbase.ts"]
    Community <-->|"anon Publishable Key / HTTPS REST & RPC"| PG[("CloudBase 上海 PostgreSQL (3 表 + RLS + 3 原子 RPC)")]
```

### 3.3 核心目录与文件职责速查

| 路径 | 职责说明 | 接手关注点 |
| --- | --- | --- |
| `src/App.tsx` | 全局总控：懒加载舞台与实验室、滚轮/键盘/触屏滑动切章、页面后台暂停渲染、移动端 `.perf-lite` 开关、900ms 后静默同步云端归乡人次 | 切章冷却与弹窗遮挡判断集中在此 |
| `src/store/useJourneyStore.ts` | 全局 Zustand 状态：场景路由、视觉引擎（`cinema-d` 默认 / `3d-ac`）、浮层收起、音频、画质档位、`localStorage` 记忆库、URL 参数（`?view=`、`?work=`） | 改默认场景模式或 URL 协议从此处入手 |
| `src/store/pointerRef.ts` | 非响应式指针/陀螺仪 NDC 坐标缓存 | **切勿**把高频指针写回 Zustand，否则会引发每帧 React 重渲染 |
| `src/components/three/WorldStage.tsx` | 唯一 WebGL Canvas、6 大场景 `React.lazy` 挂载、竖屏（`aspect < 0.86`）相机 FOV/后撤/SCENE 05 水平居中偏置、桌面高画质 Bloom 挂载 | 调整相机机位、雾效、竖屏构图均在此文件 |
| `src/components/three/Scene01~06*.tsx` | 6 大连续三维场景，其中 SCENE 01 与 SCENE 06 各自具备两套独立实现：`*DepthCinema.tsx`（默认航拍景深画卷）与 `Scene01CloudLonghui`/`Scene06HumanLonghui`（实时 3D 生态精模） | 每个场景在卸载时独立 `dispose()` 几何体与贴图，新增资源务必成对释放 |
| `src/components/ui/*` | 桌面端电影开场帷幕、边缘 HUD、叙事与四季画卷浮层、声音控制坞、考据出处档案弹窗、无 WebGL 水墨降级页 | 仅在 `isMobile === false` 时渲染 `ChapterHUD` 与 `SceneOverlayNarratives` |
| `src/components/mobile/MobileShellHUD.tsx` | 手机端（`< 768px`）专属 App 级壳层：极简单行顶栏、SCENE 01 底部横滑「雪峰五境」胶囊、可收起 Bottom Sheet、实底 6 宫格快选面板、单手 5 Tab 底部导览条 | 由 `src/hooks/useMobileViewport.ts` 驱动；修改手机端布局请改此文件，避免干扰桌面端 |
| `src/components/interactions/*` | 五大实验室（`HuayaoStitchLab`、`TantouPrintPress`、`ValleySoundLab`、`MemoryArchiveDrawer`、`LonghuiSpaceTimeMap`）与 `CloudCommunityModal` | MapLibre 样式已独立拆分至 `maplibre-theme.css`，不要再引回 `src/index.css` |
| `src/utils/*` | `terrainHeight.ts`（JS/GLSL 同源雪峰高程）、`proceduralTextures.ts`（PBR 与柔边粒子贴图）、`tantouColorSeparation.ts`（年画五版像素分色）、`weiyuanBookTextures.ts`（《海国图志》高清雕版双页）、`canvasThumbnail.ts`（WebP 缩略图防 `localStorage` 溢出） | 修改山脉高程时，需保持 `terrainHeight.ts` 与 `mountainTerrainShader.ts` 公式一致 |
| `src/data/*.ts` | 8 份文化内容数据文件（场景、花瑶纹样、滩头版目、声景、魏源卷次、四季风物、地图 12 地标、类型定义） | **内容与视觉解耦**：修正史实/文案/坐标只改此目录与 `research/` |
| `src/lib/cloudbase.ts` & `src/services/communityService.ts` | CloudBase Web SDK 单例、PG PostgREST 读写与 `/v1/rdb/rest/rpc/<fn>` 调用封装 | `callCloudbasePgRpc` 直接走 HTTPS RPC，规避 SDK 缺 `.rpc()` TS 声明的问题 |
| `cloudbase/migrations/*.sql` | PostgreSQL 建表、索引、种子数据、RLS 策略与 3 个原子 RPC 的唯一真相源 | 变更数据库结构时请追加新的时间戳迁移 SQL 并留档 |
| `research/*.md` | 9 份隆回文化田野研究档案、来源清单（`sources.md`）与交叉核查日志（`fact-check.md`） | 新增素材或更正文化事实时须同步登记 |

### 3.4 URL 协议、快捷键与本地存储键一览

| 类型 | 键名 / 参数 | 作用说明 |
| --- | --- | --- |
| URL 参数 | `?view=cinema` 或 `?view=3d`（兼容 `mode=`） | 切换 SCENE 01 & 06 视觉引擎（默认 `cinema` 航拍景深画卷；`3d` 实时生态精模） |
| URL 参数 | `?work=<uuid>` | 打开后自动弹出「故人赠画」直达赏鉴弹窗，展示 CloudBase 中对应的非遗分享作品 |
| 键盘快捷键 | `H` | 切换纯净赏景模式（一键隐藏/恢复桌面端叙事浮层与四季画卷） |
| 键盘快捷键 | `←` / `↑` / `PageUp` 与 `→` / `↓` / `PageDown` | 切换上一章 / 下一章 |
| 键盘快捷键 | `Esc` | 依次关闭当前打开的工坊、社区弹窗、记忆抽屉或考据档案弹窗 |
| `localStorage` | `longhui_hometown_memories_v1` | 本地「我的隆回记忆」收藏数组（最多 16 条，作品图经 `canvasThumbnail.ts` 压缩为轻量 WebP） |
| `sessionStorage` | `longhui_homecoming_visit_recorded_v1` | 标记当前浏览器会话是否已调用 `record_homecoming_visit`，防止单次刷新重复刷数 |

---

## 4. 真后端（CloudBase PostgreSQL）数据库与安全设计

建表脚本：`cloudbase/migrations/20261213195000_longhui_community_schema.sql`。  
所有表均在 `public` schema 下，**全表启用 RLS**，客户端使用 `anon` Publishable Key 实现免登录交互且严防篡改。

### 4.1 数据表与权限矩阵

| 表名 | 核心用途 | 字段长度/格式硬约束（DB `CHECK` + RLS） | `anon` 权限 |
| --- | --- | --- | --- |
| `public.homecoming_stats` | 隆回 8 大乡镇归乡打卡热度统计 | 主键 `township`（预置 8 乡镇，含「远方故人」）、`visit_count >= 0` | 仅 `SELECT`（写入必须走 RPC） |
| `public.hometown_guestbook` | 「山河留墨」故乡留言墙 | `nickname` 1–24 字、`township` 1–24 字、`message` 2–200 字、插入时强制 `likes = 0` | `SELECT`, `INSERT`（禁直接 `UPDATE`/`DELETE`） |
| `public.shared_artworks` | 非遗云画廊与 `?work=<uuid>` 分享 | `kind ∈ ('stitch','print','sound','memory')`、`title` 1–60 字、`image_data_url` 必须以 `data:image/` 开头且 `<= 160,000` 字符、插入时 `likes = 0` | `SELECT`, `INSERT`（禁直接 `UPDATE`/`DELETE`） |

### 4.2 三个受控原子 RPC（`SECURITY DEFINER` + `SET search_path = public`）

| 函数名 | 入参 | 功能与安全保障 |
| --- | --- | --- |
| `public.record_homecoming_visit(target_township TEXT)` | `{ target_township }` | 校验是否在白名单 8 乡镇内（不在则回退 `'远方故人'`），原子执行 `visit_count + 1` 并返回最新值 |
| `public.increment_guestbook_like(row_id BIGINT)` | `{ row_id }` | 原子单步 `+1` 留言点赞数，防止前端直改任意数值 |
| `public.increment_artwork_like(work_id UUID)` | `{ work_id }` | 原子单步 `+1` 云画廊作品点赞数 |

> **调用说明**：网关地址为 `https://${VITE_CLOUDBASE_ENV_ID}.api.tcloudbasegateway.com/v1/rdb/rest/rpc/<fnName>`，请求头携带 `Authorization: Bearer ${VITE_PUBLISHABLE_KEY}`。

---

## 5. 本地开发、构建与双端真机调试 SOP

### 5.1 环境准备与常用命令
- **要求**：Node.js `>= 18.18`（建议 Node 20/24 LTS）、npm `>= 9`

```powershell
cd c:\Users\smart\Desktop\反重力\longhui-hometown

# 1. 安装依赖
npm install

# 2. 复制并填写本地环境变量（如需要联调真后端）
Copy-Item .env.example .env.local

# 3. 启动本地开发服务器（http://127.0.0.1:5178）
npm run dev

# 4. 本地回归测试（5 项：行囊去重/备份、访客防重、画廊分页、麦克风释放）
npm run check:local

# 5. 静态类型检查（零报错基线）
npm run typecheck

# 6. 生产构建（输出至 dist/，同时执行 tsc --noEmit）
npm run build

# 7. 本地预览生产包（http://127.0.0.1:4178）
npm run preview
```

### 5.2 构建产物体积基线（`v3.2.0` 参考值）
- 首屏主 CSS：`~5.7 KB`（MapLibre 65.88 KB CSS 已拆至打开时空地图时按需加载）
- `vendor-cloudbase`：`~955 KB`（约 `247 KB` gzip），**不进首屏 `modulepreload`**，首屏空闲 900ms 后异步加载
- 6 大三维场景、5 大交互实验室、`CloudCommunityModal` 全部 `React.lazy` 独立分包

### 5.3 Android Studio 模拟器真机联调（重要踩坑避雷）
- **为什么不能在模拟器里直接访问 `http://10.0.2.2:4178`**：CloudBase 网关的 CORS 策略允许 `http://127.0.0.1:4178` 和正式 HTTPS 域名，但**拒绝 `http://10.0.2.2:4178`（返回 `403`）**。
- **正确做法（`adb reverse` 端口映射）**：
  1. 启动本地生产预览：`npm run preview`（监听 `127.0.0.1:4178`）。
  2. 在独立终端保持 ADB 守护运行（Windows 环境下单次 shell 退出可能回收后台 adb 导致映射断开）：
     ```powershell
     adb -P 5037 nodaemon server
     ```
  3. 新开终端建立反向代理并在模拟器 Chrome 访问 `http://127.0.0.1:4178`（或直接访问线上公网 HTTPS 地址）：
     ```powershell
     adb reverse tcp:4178 tcp:4178
     ```
- **验收要点**：模拟器分辨率测试基线为 `1080×2400`（Android 15 `TianBangBang_API35`）；`index.html` 已内置 `<meta name="google" content="notranslate" />` 防止英文系统 Chrome 自动把“滩头”机翻为 `beach`。

---

## 6. 生产发布与运维 SOP

### 6.1 腾讯云上海 CloudBase 国内正式站覆盖上线（主流程）
每次有新版本需要发布至 `https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/`：

1. **本地构建与检查**：
   - 确认 `.env.local` 包含正确的上海环境 `VITE_PUBLISHABLE_KEY`（Vite 构建时会把 `VITE_*` 内联进 JS 产物，**没配 `.env.local` 编出来的包会连不上真后端**！）。
   - 执行 `npm run typecheck` 与 `npm run build`，确保零报错。
2. **无损覆盖上传顺序（避免用户访问瞬间白屏）**：
   - 登录腾讯云中国站 CloudBase 控制台 → 环境 `square-skunk-d0gab3zbhc73fea03` → **静态网站托管 → 文件管理**。
   - **第 1 步（先传资源）**：进入 `/assets/` 目录，仅上传 `dist/assets/` 根目录下的新建哈希 `.js` / `.css` 文件（`v3.2.1` 共 34 个文件）。**切勿删除或清空** `/assets/audio`、`/assets/cinema`、`/assets/craft`（含 `lantern.glb`、`wheel.glb`）、`/assets/foliage`、`/assets/seasons`、`/assets/tantou` 六个媒体/模型子目录（除非你修改了对应资源）。
   - **第 2 步（最后切入口）**：返回托管根目录 `/`，覆盖上传 `dist/index.html`（保留原有 `favicon.svg`）。
   - （可选）若修改了图片/音频，再同步覆盖对应 `/assets/<subdir>/` 下的具体文件。
3. **上线后强制验收**：
   - 用带版本参数刷新缓存：`https://square-skunk-d0gab3zbhc73fea03-1558121591.tcloudbaseapp.com/?v=<新版本号>`。
   - 核对 DevTools Network 加载的是新版 `index-*.js` / `index-*.css`、零 `404`、零 console error，且顶栏与「山河留墨」能正常读写归乡次数与留言。
4. **回滚方案**：若新版本异常，在 `/assets/` 尚保留旧版哈希文件的前提下，只需重新上传上一版本的 `index.html` 即可秒级回滚。

### 6.2 GitHub 代码推送
```powershell
cd c:\Users\smart\Desktop\反重力\longhui-hometown
git status   # 再次确认 .env.local 与 dist/ 未被追踪
git add -A
git commit -m "feat/fix(...): 简要说明"
git push origin main
```

### 6.3 同步海外备用站（EdgeOne Makers，按需操作）
目前海外站 `https://longhui-hometown.edgeone.dev/` 仍停留在 `v3.0.1`。若后续需将其同步至最新版：
- **严禁**直接用 Windows PowerShell `Compress-Archive` 打包 `dist/`（Windows 反斜杠路径会导致 EdgeOne 线上静态路径 `404`）。
- 必须用 Python `zipfile` 将 `dist/` 打包为 POSIX 正斜杠路径的 `.zip` 文件，再于 EdgeOne Makers 控制台上传部署。
- 注意：海外站点若同时接入上海 CloudBase PostgreSQL，需在 CloudBase 控制台「安全配置 → Web 安全域名」中补充 `https://longhui-hometown.edgeone.dev`，否则浏览器会拦截跨域请求。

---

## 7. 内容维护、素材规范与文化真实性约束

1. **数据与渲染严格分离**：
   - 修正历史年代、地名、非遗说明或坐标时，只修改 `src/data/*.ts` 并同步记录在 `research/fact-check.md` 与 `research/sources.md`。
2. **素材清单与版权边界**（24 个静态媒体文件，全部有源可查，见 `research/sources.md`）：
   - `public/assets/tantou/*.webp`（4 幅）：Google Flow `Nano Banana 3` 依据传统版目生成的数字艺术素材，界面明确声明“非博物馆古版原件扫描”。
   - `public/assets/seasons/*.webp`（4 幅）与 `public/assets/cinema/*.webp`（1 幅雪峰航拍 + 5 幅离线平滑深度图）：`Nano Banana 3` 生成，用于四季画卷与路线 D 全屏 2.5D/3D 景深曲面。
   - `public/assets/foliage/*.webp`（6 幅）：边界连通抠底 + 去白边透明生态植被贴图，驱动路线 A+C 的交叉立体植被着色器（`foliageCardShader.ts`）。
   - `public/assets/audio/*.mp3`（4 轨）：来自 Wikimedia Commons（CC0 / CC BY 4.0）的中国竹笛、画眉鸟鸣、山涧溪水与森林山风，经 FFmpeg 响度统一与无缝淡化处理。
3. **绝对文化底线**：
   - 禁止编造地方传说或居民采访；禁止将其他县市非遗张冠李戴至隆回；数字创作作品导出图必须保留“数字艺术创作”声明水印。
   - 若未来获得隆回县融媒体中心、非遗保护中心或摄影师书面授权的实拍图/原声录音，只需替换对应 `public/assets/` 文件并在 `src/data/` 与 `research/sources.md` 更新授权声明即可，无需重构场景代码。

---

## 8. 已知局限、风险点与常见问题排障

### 8.1 已知局限与待关注风险

| 事项 | 现状说明 | 风险等级 | 建议处理方式 |
| --- | --- | --- | --- |
| **CloudBase 体验版到期** | 环境 `square-skunk-d0gab3zbhc73fea03` 有效期至 `2027-06-11` | **高（中期）** | 提前 1 个月在腾讯云控制台确认续期、备份 PostgreSQL 数据或迁往正式环境 |
| **公开社区防刷与内容审核** | `hometown_guestbook` 与 `shared_artworks` 当前免登录开放写入，仅做了长度、格式与图片大小（160 KB）的 RLS 校验，**尚未接入服务端敏感词过滤、内容审核或 IP 频率限制** | **中（对外大流量推广前）** | 大规模传播前建议接入 CloudBase 云函数做敏感词审查/频控，或增加 `status` 审核字段 |
| **海外备用站版本滞后** | `https://longhui-hometown.edgeone.dev/` 停留于 `v3.0.1` | 低 | 按第 6.3 节打包更新并配置 CloudBase CORS 安全域名，或统一只对外分发国内主站链接 |
| **2 处次级地图坐标待精核** | `山界回族乡` 与 `怀邵衡铁路隆回站` 在时空地图中标记为“近似坐标·待实地测绘精核” | 低 | 对照天地图/实测坐标更新 `src/data/mapLocations.ts` 与 `research/fact-check.md` |
| **静态资源未带内容哈希** | `public/assets/` 下图片/音频不带文件名哈希，覆盖同名图片时浏览器可能命中缓存 | 低 | 替换同名图时可改新文件名，或按 `docs/FRONTEND_OPTIMIZATION.md` 第 3.1 节改造为 Vite 模块导入 |

### 8.2 常见故障排障速查

| 故障现象 | 常见原因 | 排查与解决 |
| --- | --- | --- |
| 本地或线上提示“云端后端尚未配置”或归乡数不显示 | 缺少 `.env.local`，或执行 `npm run build` 时本地没有 `.env.local` | 按第 2.1 节补齐 `.env.local` 后重新 `npm run build` |
| 请求 `tcloudbasegateway.com` 返回 `401` | `VITE_PUBLISHABLE_KEY` 粘贴不完整或含多余空格/换行 | 从 CloudBase 控制台完整重新复制 Publishable Key |
| 请求 `tcloudbasegateway.com` 返回 `403` / CORS 错误 | 访问来源域未加入 CloudBase Web 安全域名（例如模拟器直接用 `10.0.2.2`） | 模拟器改用 `adb reverse` + `127.0.0.1`；新公网域名需在 CloudBase 控制台加入安全域名白名单 |
| 桌面端打开页面卡顿或部分设备无画面 | 设备不支持 WebGL 或驱动异常 | 自动触发 `WebGLFallbackView` 水墨平面降级；也可在右上角手动切「中/低」画质档位 |
| 首页没有声音 | 设计规范要求首页**默认静音** | 点击开场「伴雪峰风声进入」、右上角静音开关或进入声音实验室播放即可解锁 `AudioContext` |
| 本地改完多份静态资源后 dev 仍显示旧缓存 | Vite 预构建缓存或浏览器缓存未刷新 | 执行 `npx vite --force` 并强刷页面 |

---

## 9. 后续迭代建议（Backlog）

按投入产出比排序，供下一阶段规划参考：
1. **运营安全加固（推广前优先）**：为「山河留墨」与「非遗云画廊」增加云函数内容安全审核与简易频控/人工下架标记（`is_visible BOOLEAN DEFAULT true` + RLS 过滤）。
2. **双站一致与自定义域名**：如未来有已备案域名，可绑定至腾讯云上海 CloudBase 静态托管替换默认 `*.tcloudbaseapp.com` 域名；如需兼顾海外访问，同步升级 EdgeOne Makers 并配置安全域名。
3. **剩余前端工程优化**（详见 `docs/FRONTEND_OPTIMIZATION.md`）：
   - 按全站字表做 `Noto Serif SC` / `Noto Sans SC` `woff2` 子集自托管（消除不同系统默认宋体的细微差异）；
   - 接入 `ESLint`（含 `react-hooks` 规则）与 `Vitest` 核心算法单测（高程一致性、五版分色、记忆去重）；
   - 将 `Scene06HumanLonghui.tsx` 拆分为地形/村寨/作物/天气/炭花舞子组件；贴图评估 KTX2 压缩。
4. **真实地方内容持续充实**：逐步接入获正式授权的隆回实拍影像、当地手艺人访谈及真实花瑶呜哇山歌/方言田野录音。
5. **微信小程序扩展（可选）**：基于现有腾讯云上海 CloudBase 同一套 PostgreSQL 数据底座，可扩展小程序端或 WebView 封装实现微信生态一键分享。

---

## 10. 项目全套文档索引

| 文档 | 路径 | 内容概要 |
| --- | --- | --- |
| 项目运行说明 | `README.md` | 项目愿景、快速启动命令与通用部署方式 |
| 项目总汇报文档 | `PROJECT_REPORT.md` | 六段式持续维护总档（架构、文件职责、调用链、TC-01~TC-15 测试记录、运行日志与完整版本变更史） |
| **项目交接文档（本文）** | `docs/HANDOVER.md` | 接手必读：环境密钥、双端开发与真机调试、上线回滚、数据库结构、风险与排障 |
| 艺术方向与架构设计 | `docs/ART_DIRECTION_AND_ARCHITECTURE.md` | 初期色彩、材质、六场景与五大交互艺术设计规范 |
| 前端性能审阅与优化清单 | `docs/FRONTEND_OPTIMIZATION.md` | P0/P1/P2 审阅结论、已落地 9 项与剩余待办项 |
| 测试与验收报告 | `docs/TEST_AND_ACCEPTANCE_REPORT.md` | 初版功能与内容验收记录 |
| 文化研究资料库（9 份） | `research/*.md` | 隆回县情、历史人物、民族民俗、非遗、自然坐标、饮食、声景、`sources.md` 与 `fact-check.md` |
