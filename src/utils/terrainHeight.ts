/**
 * 雪峰山脉（云上隆回）JS 与 GLSL 100% 同源高程与坡度计算模块
 * 保证场景中每一棵 InstancedMesh 杉松古树、村庄灯火与山峰路标都能精准扎根于地形表面，
 * 不悬空、不穿模、不落入资水河道。
 */

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2(px: number, py: number): number {
  return fract(Math.sin(px * 127.1 + py * 311.7) * 43758.5453123);
}

function valueNoise(px: number, py: number): number {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uy = fy * fy * (3.0 - 2.0 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(px: number, py: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < 4; i++) {
    v += amp * valueNoise(px * freq, py * freq);
    const nx = px * 0.8 - py * 0.6;
    const ny = px * 0.6 + py * 0.8;
    px = nx;
    py = ny;
    freq *= 2.04;
    amp *= 0.48;
  }
  return v;
}

function ridgedFbm(px: number, py: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < 5; i++) {
    const n = 1.0 - Math.abs(valueNoise(px * freq, py * freq) * 2.0 - 1.0);
    let signal = n * n;
    signal *= weight;
    weight = Math.min(1.0, Math.max(0.0, signal * 1.85));
    sum += signal * amp;
    const nx = px * 0.82 - py * 0.57;
    const ny = px * 0.57 + py * 0.82;
    px = nx + 1.3;
    py = ny + 0.7;
    freq *= 2.06;
    amp *= 0.47;
  }
  return sum;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** 资水蜿蜒河道中心线在 UV 空间中的横向位置 u ∈ [0, 1] */
export function getRiverCenterU(v: number): number {
  return 0.5 + Math.sin(v * 6.2 - 0.8) * 0.085 + Math.cos(v * 3.1) * 0.035;
}

/**
 * 与 GLSL mountainTerrainVertexShader 完全一致的高度计算函数
 * @param u [0, 1] 对应本地 X（西 -> 东）
 * @param v [0, 1] 对应本地 Y（旋转 -PI/2 后，v=0 为近景南侧，v=1 为远景北侧雪峰）
 * @param elevationScale 海拔缩放因子
 */
export function sampleXuefengHeightUV(u: number, v: number, elevationScale = 1.25): number {
  // 域扭曲构造自然地质褶皱与雪峰走向
  const wx = fbm2(u * 3.2 + 1.1, v * 3.2 + 0.4) * 0.52;
  const wy = fbm2(u * 3.2 + 4.7, v * 3.2 + 2.8) * 0.52;

  const ridgeMain = ridgedFbm(u * 3.9 + wx + 1.2, v * 3.9 + wy + 0.8);
  const ridgeDetail = ridgedFbm(u * 9.5 + 3.1, v * 9.5 + 1.9) * 0.24;

  // 蜿蜒资水深切峡谷
  const riverU = getRiverCenterU(v);
  const distRiver = Math.abs(u - riverU);
  const valleyMask = smoothstep(0.045, 0.28, distRiver);

  // 隆回地势特征：西北（u 偏小、v 偏大）白马山与虎形山高耸抬升，东南渐缓
  const nwUplift = smoothstep(0.05, 0.96, v) * (1.55 + (1.0 - u) * 1.15);

  // 三大标志性峰群地貌塑形（白马山主峰、虎形山高寒台地、东部司门前山脊）
  const dBaima = Math.hypot((u - 0.41) * 1.35, (v - 0.76) * 1.25);
  const baimaPeak = Math.exp(-dBaima * dBaima * 11.5) * 3.5;

  const dHuayao = Math.hypot((u - 0.23) * 1.25, (v - 0.62) * 1.2);
  const huayaoPeak = Math.exp(-dHuayao * dHuayao * 9.0) * 2.85;

  const dEast = Math.hypot((u - 0.77) * 1.2, (v - 0.66) * 1.15);
  const eastPeak = Math.exp(-dEast * dEast * 9.5) * 2.2;

  const strata = Math.sin((ridgeMain + ridgeDetail) * 16.0) * 0.055;

  // 边缘柔和沉降避免方形边界悬崖
  const edgeFade =
    smoothstep(0.0, 0.08, u) *
    smoothstep(1.0, 0.92, u) *
    smoothstep(0.0, 0.1, v) *
    smoothstep(1.0, 0.94, v);

  const baseMountain =
    (ridgeMain * 4.45 + ridgeDetail * 1.85 + strata) * (0.28 + 0.72 * valleyMask) +
    (nwUplift + baimaPeak + huayaoPeak + eastPeak) * (0.35 + 0.65 * valleyMask);

  // 河床下切至水面之下
  const riverBed = (1.0 - smoothstep(0.02, 0.095, distRiver)) * -0.55;

  return (baseMountain * (0.38 + 0.62 * edgeFade) + riverBed) * elevationScale;
}

/**
 * 给定主地形平面的世界坐标 (x, z)，返回精确贴地世界坐标 Y、坡度与距河道距离
 * 地形 mesh 默认参数：width=46, depth=42, position=[0, -0.8, -3], rotation=[-PI/2, 0, 0]
 */
export function sampleCloudLonghuiWorld(
  worldX: number,
  worldZ: number,
  options?: {
    width?: number;
    depth?: number;
    offsetY?: number;
    offsetZ?: number;
    elevationScale?: number;
  },
) {
  const width = options?.width ?? 46;
  const depth = options?.depth ?? 42;
  const offsetY = options?.offsetY ?? -0.8;
  const offsetZ = options?.offsetZ ?? -3;
  const elevationScale = options?.elevationScale ?? 1.22;

  const u = worldX / width + 0.5;
  // rotation X = -PI/2 时：localY = -(worldZ - offsetZ)，故 v = localY / depth + 0.5
  const v = -(worldZ - offsetZ) / depth + 0.5;

  const h = sampleXuefengHeightUV(u, v, elevationScale);
  const epsU = 0.006;
  const epsV = 0.006;
  const hx = sampleXuefengHeightUV(u + epsU, v, elevationScale) - h;
  const hz = sampleXuefengHeightUV(u, v + epsV, elevationScale) - h;

  const slopeX = hx / (epsU * width);
  const slopeZ = hz / (epsV * depth);
  const slope = Math.hypot(slopeX, slopeZ);
  const distRiver = Math.abs(u - getRiverCenterU(v));

  return {
    u,
    v,
    height: h,
    worldY: offsetY + h,
    slope,
    distRiver,
  };
}
