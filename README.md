# LONGHUI · 山河有故人

> **LONGHUI — WHERE THE MOUNTAINS REMEMBER.**  
> 一件关于湖南省邵阳市隆回县的沉浸式三维数字文化艺术作品。

![运行栈](https://img.shields.io/badge/React-18.3-151719?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-354C42?style=flat-square)
![Three.js](https://img.shields.io/badge/Three.js-R3F%20%2B%20GLSL-B83B32?style=flat-square)
![MapLibre](https://img.shields.io/badge/MapLibre-GL%20JS-D4AA6A?style=flat-square)

---

## 一、项目愿景与内容体系

本项目以系统性的网络田野与权威史料研究（完整存放于 `research/`）为底座，将湖南省邵阳市隆回县的雪峰山脉地貌、四项国家级非物质文化遗产（**花瑶挑花、滩头木版年画、花瑶呜哇山歌、滩头手工抄纸技艺**）、近代启蒙思想家**魏源**及其《海国图志》、梅山文化本土实践（滩头纸马、七江炭花舞）以及四季烟火生活，转译为一座可穿越、可聆听、可亲手创作的数字故乡。

### 六大三维连续空间场景
1. **SCENE 01 · 云上隆回**：程序化雪峰山脉高程地形 + 资水河谷水面着色器 + 多层体积云海 + 5 处可点击山峰路标。
2. **SCENE 02 · 花瑶的山**：万贯冲高山梯田与崇木凼木寨轮廓 + 悬浮三维花瑶挑花织锦（移动鼠标或点击可将纹样实时拆解成独立十字针脚粒子单元）。
3. **SCENE 03 · 滩头的纸与火**：天应石刷粉手工宣纸透光着色器 + 抄纸竹帘 + 可交互按压的老梨木“陡刀立线”雕版。
4. **SCENE 04 · 山歌与回声**：雪峰大峡谷地形与声纹云粒子，由 Web Audio API `AnalyserNode` 64 频段 FFT 实时驱动地形起伏与山谷光影。
5. **SCENE 05 · 魏源与远方**：清代学堂湾四合院木楼剪影 + 悬浮三维可翻页数字古籍《海国图志》 + 古代星海图与现代经纬世界球空间转场。
6. **SCENE 06 · 人间隆回**：春（竹纸春雾）、夏（小沙江金银花）、秋（梯田稻浪与龙牙百合）、冬（腊味灶火与七江炭花舞）四季实时变换。

### 五大真实可操作原创交互机制
- **交互一 · 数字挑花实验室**：支持 6 套真实研究纹样（岩石花·干杯约、太阳纹、万字连绵纹、灯笼纹、对虎、四鱼闹海）、清纱十字/背面一字/双星针法、四向/左右/自由对称、旋转缩放与连纹排列、实时针数统计及带“数字艺术创作”声明水印的 PNG 导出。
- **交互二 · 滩头年画印刷机**：内置《老鼠娶亲》《和气致祥》《秦叔宝·尉迟恭》《年年有余》四套经典版目，真实模拟拖动宣纸对位偏移、选择天然矿物颜料、长按木版压力渗透蓄力、自由套色顺序与“开脸”点睛，并支持 PNG 导出。
- **交互三 · 山谷声音实验室**：提供预设声景、授权音频素材和程序化回声处理，支持用户主动授权麦克风体验延迟混响“山谷视觉回声”并导出声纹画作（拒绝权限仍可使用全部预设声景）。
- **交互四 · 我的隆回记忆**：无需登录，`localStorage` 本地持久化收藏沿途作品与风物，内置 `1080×1920` 宣纸朱砂印章竖版海报生成引擎，一键导出个性化数字故乡记忆卡片。
- **交互五 · 穿越隆回的时空地图**：集成 MapLibre GL JS（内置纯离线安全水墨等高线 GeoJSON 矢量底图 + 无 WebGL 自动 SVG 降级），收录 12 处经过核实的隆回乡镇与文化地标，支持缩放、拖拽、分类筛选、五问档案展开及一键穿越至对应三维场景。

---

## 二、快速开始（本地运行）

### 环境要求
- Node.js `>= 18.18`（推荐 Node 20/24 LTS）
- npm `>= 9`
- 现代桌面或移动端浏览器（支持 WebGL / Web Audio API；无 WebGL 设备自动切换水墨平面降级模式）

### 安装与启动

```bash
# 1. 进入项目根目录
cd longhui-hometown

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器（默认监听 http://127.0.0.1:5178）
npm run dev

# 4. TypeScript 静态类型检查
npm run typecheck

# 5. 构建生产静态包（输出至 dist/）
npm run build

# 6. 本地预览生产构建包（默认监听 http://127.0.0.1:4178）
npm run preview
```

---

## 三、生产部署说明

本项目构建产物为纯静态前端资源（`dist/`），不依赖外部后端或收费 API 密钥，可直接部署至任意静态托管平台或自有服务器：

### 方案 A：Vercel / Netlify 一键部署
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- 无需配置任何环境变量。

### 方案 B：Nginx 自托管部署
```nginx
server {
    listen 80;
    server_name your-domain.example;
    root /var/www/longhui-hometown/dist;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

> **提示**：若需启用「山谷声音实验室」的浏览器麦克风回声交互，线上环境必须通过 **HTTPS**（或本地 `localhost` / `127.0.0.1`）访问，符合浏览器安全沙箱规范。

---

## 四、目录结构

```text
longhui-hometown/
├── research/                      # 隆回县 9 份权威文化资料库与交叉核查日志
├── docs/                          # 艺术方向与架构文档、测试验收报告
├── PROJECT_REPORT.md              # 中文六段式项目汇报总文档
├── README.md                      # 运行与部署说明
├── public/                        # 站点图标等静态资源
└── src/
    ├── data/                      # 独立文化内容数据层（与视觉渲染解耦）
    ├── store/                     # Zustand 全局状态与 localStorage 持久化
    ├── audio/                     # Web Audio API 统一程序化声景与 FFT 引擎
    ├── shaders/                   # 6 套自定义 GLSL 程序化材质着色器
    ├── components/
    │   ├── three/                 # 单 Canvas 连续空间舞台与 6 大三维场景
    │   ├── interactions/          # 5 大按需懒加载原创交互实验室
    │   └── ui/                    # 电影片头、HUD、叙事浮层、考据档案与降级视图
    ├── App.tsx
    ├── main.tsx
    └── index.css
```

---

## 五、已知限制与后续改进建议

1. **素材说明**　使用程序化三维、AI 再创作画卷与授权音频。出处及署名见站内考据出处。
2. **两处次级地理坐标精核**：`山界回族乡` 与 `怀邵衡铁路隆回站` 当前在地图中标注为“近似坐标·待实地测绘精核”，后续可对照高德/天地图实测测绘点做秒级校准。
3. **字体**　使用 src/index.css 中的本地系统字体栈，不依赖在线字体服务。
4. **首屏第三方块体积进一步拆解**：`vendor-three` 压缩后约 268 kB（gzip），后续可按需接入 Draco 压缩高精度清代魏源故居扫测模型与滩头古镇摄影测量网格，进一步丰富建筑细节。

## 六、三维模型与本地回归

运行 `npm run dev` 后，在页面选择「实时三维」或在地址后加 `?view=3d`。第二、三、五章使用灯笼模型，第六章的春、夏、秋使用水车。预览和构建可直接使用仓库里的 GLB 文件。

需要重新生成模型时，从仓库根目录在独立的 Blender 5.3 后台进程执行以下命令。脚本会重置该进程的场景并覆盖生成文件，请先另存手动修改的模型。

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/village.py
```

输出包括 `public/assets/craft/wheel.glb`、`public/assets/craft/lantern.glb` 和本地可编辑的 `tools/blender/Village.blend`。仅提交生成脚本和网页使用的 GLB。

运行 `npm run check:local` 检查行囊备份、访客计数、画廊分页和麦克风释放。测试使用模拟存储与服务，无需配置云端。运行 `npm run build` 执行类型检查并构建网页。
