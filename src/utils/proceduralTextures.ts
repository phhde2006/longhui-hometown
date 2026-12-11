import * as THREE from 'three';

/**
 * 程序化高质量 PBR 贴图与柔边粒子贴图工厂（单次生成、全局复用，卸载可统一释放）
 * - 彻底消灭方形粒子（炊烟、萤火、流火星轨全用柔边羽化贴图）
 * - 为湘中青瓦木构穿斗民居提供真实的瓦楞、老杉木板、雕花格窗与晒秋竹匾贴图
 */

function seededRand(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedSmokeTex: THREE.CanvasTexture | null = null;
let cachedGlowOrbTex: THREE.CanvasTexture | null = null;
let cachedSparkStreakTex: THREE.CanvasTexture | null = null;
let cachedQingwaPair: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedTimberPair: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedWindowTex: THREE.CanvasTexture | null = null;
const cachedTrayTextures: Record<string, THREE.CanvasTexture> = {};

/** 1. 柔边云雾 / 农家炊烟粒子贴图（彻底消除方形像素块） */
export function getSoftSmokeTexture(): THREE.CanvasTexture {
  if (cachedSmokeTex) return cachedSmokeTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(104729);

  ctx.clearRect(0, 0, size, size);
  // 叠合多朵略微偏移的径向柔雾团，营造蓬松自然烟丝肌理
  for (let i = 0; i < 14; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * size * 0.16;
    const cx = size * 0.5 + Math.cos(angle) * dist;
    const cy = size * 0.5 + Math.sin(angle) * dist;
    const r = size * (0.24 + rand() * 0.22);
    const grad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
    const alpha = 0.16 + rand() * 0.14;
    grad.addColorStop(0, `rgba(255, 252, 245, ${alpha})`);
    grad.addColorStop(0.5, `rgba(235, 238, 234, ${alpha * 0.55})`);
    grad.addColorStop(1, 'rgba(220, 226, 224, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSmokeTex = tex;
  return tex;
}

/** 2. 柔边光晕微粒贴图（萤火、远村暖灯、清晨光尘、春雨微光） */
export function getGlowOrbTexture(): THREE.CanvasTexture {
  if (cachedGlowOrbTex) return cachedGlowOrbTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 248, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 246, 215, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 220, 155, 0.26)');
  grad.addColorStop(1, 'rgba(255, 190, 110, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedGlowOrbTex = tex;
  return tex;
}

/** 3. 炽热流火星芒贴图（七江炭花舞高能火雨专用） */
export function getSparkStreakTexture(): THREE.CanvasTexture {
  if (cachedSparkStreakTex) return cachedSparkStreakTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // 核心炽热圆晕
  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.72);
  core.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  core.addColorStop(0.18, 'rgba(255, 240, 180, 0.96)');
  core.addColorStop(0.45, 'rgba(255, 148, 42, 0.48)');
  core.addColorStop(1, 'rgba(220, 50, 10, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // 十字轻微星芒高光（电影长曝光打铁花/炭花质感）
  ctx.save();
  ctx.translate(half, half);
  for (let a = 0; a < 2; a++) {
    ctx.rotate(a === 0 ? 0.35 : Math.PI * 0.5);
    const flare = ctx.createLinearGradient(-half, 0, half, 0);
    flare.addColorStop(0, 'rgba(255, 180, 70, 0)');
    flare.addColorStop(0.45, 'rgba(255, 245, 210, 0.52)');
    flare.addColorStop(0.5, 'rgba(255, 255, 255, 0.85)');
    flare.addColorStop(0.55, 'rgba(255, 245, 210, 0.52)');
    flare.addColorStop(1, 'rgba(255, 180, 70, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(-half, -2.4, size, 4.8);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSparkStreakTex = tex;
  return tex;
}

/** 4. 湘中传统小青瓦屋顶漫反射 + 凹凸贴图 */
export function getQingwaRoofTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedQingwaPair) return cachedQingwaPair;
  const w = 512;
  const h = 512;
  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = w;
  cBump.height = h;
  const bCtx = cBump.getContext('2d')!;

  const rand = seededRand(4305241);
  const cols = 16;
  const rows = 14;
  const colW = w / cols;
  const rowH = h / rows;

  ctx.fillStyle = '#20262b';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, w, h);

  // 逐垄弧形小青瓦（凸瓦盖缝 + 凹瓦水槽）
  for (let c = 0; c < cols; c++) {
    const x0 = c * colW;
    // 漫反射弧形光影
    const g = ctx.createLinearGradient(x0, 0, x0 + colW, 0);
    g.addColorStop(0, '#161b20');
    g.addColorStop(0.28, '#2d353c');
    g.addColorStop(0.5, '#3b444d');
    g.addColorStop(0.75, '#262d34');
    g.addColorStop(1, '#12161b');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, colW, h);

    // 高度图瓦垄起伏
    const bg = bCtx.createLinearGradient(x0, 0, x0 + colW, 0);
    bg.addColorStop(0, '#181818');
    bg.addColorStop(0.35, '#9e9e9e');
    bg.addColorStop(0.5, '#ebebeb');
    bg.addColorStop(0.7, '#8e8e8e');
    bg.addColorStop(1, '#151515');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x0, 0, colW, h);
  }

  // 横向逐片搭接瓦片接缝与山间青苔斑驳
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    ctx.fillStyle = 'rgba(10, 13, 16, 0.56)';
    ctx.fillRect(0, y0, w, 3.2);
    ctx.fillStyle = 'rgba(128, 140, 150, 0.16)';
    ctx.fillRect(0, y0 + 3.2, w, 2.2);

    bCtx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    bCtx.fillRect(0, y0, w, 3.5);

    for (let c = 0; c < cols; c++) {
      if (rand() < 0.28) {
        const shade = rand() < 0.5 ? 'rgba(65, 86, 62, 0.24)' : 'rgba(130, 140, 146, 0.12)';
        ctx.fillStyle = shade;
        ctx.fillRect(c * colW + 2, y0 + 4, colW - 4, rowH - 6);
      }
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.6, 1.2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.6, 1.2);

  cachedQingwaPair = { map, bumpMap };
  return cachedQingwaPair;
}

/** 5. 湘中老杉木穿斗壁板贴图（含竖拼板缝、自然年轮纹与横穿木枋） */
export function getTimberWallTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedTimberPair) return cachedTimberPair;
  const w = 512;
  const h = 512;
  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = w;
  cBump.height = h;
  const bCtx = cBump.getContext('2d')!;

  const rand = seededRand(89231);
  const planks = 14;
  const plankW = w / planks;

  ctx.fillStyle = '#473020';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  for (let p = 0; p < planks; p++) {
    const x0 = p * plankW;
    const tone = Math.floor(rand() * 18) - 9;
    ctx.fillStyle = `rgb(${76 + tone}, ${52 + Math.floor(tone * 0.7)}, ${34 + Math.floor(tone * 0.5)})`;
    ctx.fillRect(x0, 0, plankW - 2, h);

    // 细腻竖向木纤维纹路
    for (let s = 0; s < 16; s++) {
      const sx = x0 + 2 + rand() * (plankW - 5);
      ctx.strokeStyle =
        rand() > 0.5 ? 'rgba(32, 20, 12, 0.28)' : 'rgba(138, 100, 68, 0.16)';
      ctx.lineWidth = 1 + rand() * 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.bezierCurveTo(
        sx + (rand() - 0.5) * 4,
        h * 0.33,
        sx + (rand() - 0.5) * 4,
        h * 0.66,
        sx,
        h,
      );
      ctx.stroke();
    }

    // 竖板拼缝阴影
    ctx.fillStyle = 'rgba(16, 10, 6, 0.75)';
    ctx.fillRect(x0 + plankW - 2, 0, 2, h);
    bCtx.fillStyle = '#1a1a1a';
    bCtx.fillRect(x0 + plankW - 2, 0, 2.5, h);
  }

  // 湘中穿斗式建筑特征：上中下深栗色横穿木枋
  for (const fy of [0.1, 0.54, 0.92]) {
    const y = fy * h;
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(0, y - 10, w, 20);
    ctx.fillStyle = 'rgba(180, 134, 88, 0.22)';
    ctx.fillRect(0, y - 10, w, 3);
    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(0, y - 10, w, 20);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  cachedTimberPair = { map, bumpMap };
  return cachedTimberPair;
}

/** 6. 湘中传统木格雕花窗棂贴图（透出农家炉火暖光） */
export function getCarvedWindowTexture(): THREE.CanvasTexture {
  if (cachedWindowTex) return cachedWindowTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 温暖油灯/灶火由窗心向外渐变
  const g = ctx.createRadialGradient(size * 0.5, size * 0.52, 8, size * 0.5, size * 0.5, size * 0.62);
  g.addColorStop(0, '#fff5d2');
  g.addColorStop(0.45, '#f6be68');
  g.addColorStop(0.85, '#c9722a');
  g.addColorStop(1, '#753814');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // 窗纸淡淡纤维质感
  ctx.fillStyle = 'rgba(255, 240, 210, 0.08)';
  for (let i = 0; i < 40; i++) {
    ctx.fillRect(0, i * 6.5, size, 1.5);
  }

  // 深木色传统中式回字方格窗棂
  ctx.strokeStyle = '#2c190e';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  ctx.lineWidth = 7;
  // 横竖主格
  for (let k = 1; k <= 3; k++) {
    const p = (size / 4) * k;
    ctx.beginPath();
    ctx.moveTo(p, 10);
    ctx.lineTo(p, size - 10);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(10, p);
    ctx.lineTo(size - 10, p);
    ctx.stroke();
  }
  // 中心回纹套方
  ctx.lineWidth = 5;
  ctx.strokeRect(size * 0.32, size * 0.32, size * 0.36, size * 0.36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedWindowTex = tex;
  return tex;
}

/** 7. 晒秋 / 晾晒金银花精细圆竹匾贴图 */
export function getBambooTrayTexture(
  crop: 'honeysuckle' | 'chili' | 'lily' | 'ginger',
): THREE.CanvasTexture {
  if (cachedTrayTextures[crop]) return cachedTrayTextures[crop];
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(crop.charCodeAt(0) * 997 + crop.length * 31);
  const half = size / 2;

  // 竹篾编织底色
  ctx.fillStyle = '#a47d47';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 94, 46, 0.35)' : 'rgba(210, 174, 112, 0.25)';
    ctx.fillRect(i * 11, 0, 5, size);
    ctx.fillRect(0, i * 11, size, 5);
  }

  // 竹匾边缘篾圈
  ctx.strokeStyle = '#6c4d24';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(half, half, half - 8, 0, Math.PI * 2);
  ctx.stroke();

  // 盛放其中的真实隆回特产堆叠颗粒
  const count = crop === 'lily' ? 68 : 140;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rand()) * (half - 24);
    const a = rand() * Math.PI * 2;
    const x = half + Math.cos(a) * r;
    const y = half + Math.sin(a) * r;
    const rot = rand() * Math.PI;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    if (crop === 'honeysuckle') {
      // 小沙江金银花：银白与金黄细长花蕾交错
      ctx.fillStyle = rand() > 0.48 ? '#f4f0d8' : '#ecc850';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop === 'chili') {
      // 隆回红椒：光泽鲜红与深红朝天椒
      ctx.fillStyle = rand() > 0.35 ? '#d92618' : '#a81910';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 200, 0.38)';
      ctx.fillRect(-6, -2, 6, 1.4);
    } else if (crop === 'lily') {
      // 龙牙百合：洁白温润肥厚鳞瓣
      ctx.fillStyle = rand() > 0.3 ? '#f7f1e1' : '#e6d9be';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(175, 152, 118, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // 隆回嫩姜与大蒜块
      ctx.fillStyle = rand() > 0.4 ? '#e2b24e' : '#cc9436';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTrayTextures[crop] = tex;
  return tex;
}

/**
 * 8. 构造交叉立体生态植被面片（Crossed-Card Geometry）
 * - 默认 2 片 90° 正交或 3 片 60° 星形交叉，底边严格对齐 y = 0 贴地
 * - 任何仰俯与水平角度观赏均具有丰盈立体体积感，彻底替代圆锥/球体低模积木
 */
export function createCrossedCardGeometry(
  width: number,
  height: number,
  planeCount: 2 | 3 = 2,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < planeCount; i++) {
    const p = new THREE.PlaneGeometry(width, height, 1, 2);
    // 底边锚定 y = 0，确保树木和花草根部精准插地、风吹时上部弯曲
    p.translate(0, height * 0.5, 0);
    p.rotateY((Math.PI / planeCount) * i);
    parts.push(p.toNonIndexed());
    p.dispose();
  }

  let totalVerts = 0;
  for (const g of parts) totalVerts += g.attributes.position.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of parts) {
    const pos = g.attributes.position.array as Float32Array;
    const norm = g.attributes.normal.array as Float32Array;
    const uv = g.attributes.uv.array as Float32Array;
    positions.set(pos, vOffset * 3);
    normals.set(norm, vOffset * 3);
    uvs.set(uv, vOffset * 2);
    vOffset += g.attributes.position.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}
