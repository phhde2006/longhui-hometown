export const mountainTerrainVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uAudioEnergy;
  uniform float uElevationScale;
  uniform vec2 uPlaneSize;

  varying float vElevation;
  varying float vSlope;
  varying float vRiverDist;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vSurfaceNormal;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash2(i);
    float b = hash2(i + vec2(1.0, 0.0));
    float c = hash2(i + vec2(0.0, 1.0));
    float d = hash2(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    float freq = 1.0;
    for (int i = 0; i < 4; i++) {
      v += amp * valueNoise(p * freq);
      p = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8);
      freq *= 2.04;
      amp *= 0.48;
    }
    return v;
  }

  float ridgedFbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.55;
    float freq = 1.0;
    float weight = 1.0;
    for (int i = 0; i < 5; i++) {
      float n = 1.0 - abs(valueNoise(p * freq) * 2.0 - 1.0);
      float signal = n * n;
      signal *= weight;
      weight = clamp(signal * 1.85, 0.0, 1.0);
      sum += signal * amp;
      p = vec2(p.x * 0.82 - p.y * 0.57, p.x * 0.57 + p.y * 0.82) + vec2(1.3, 0.7);
      freq *= 2.06;
      amp *= 0.47;
    }
    return sum;
  }

  float getRiverCenterU(float v) {
    return 0.5 + sin(v * 6.2 - 0.8) * 0.085 + cos(v * 3.1) * 0.035;
  }

  float getMountainHeight(vec2 uvCoord, out float riverDistOut) {
    float u = uvCoord.x;
    float v = uvCoord.y;

    float wx = fbm2(vec2(u * 3.2 + 1.1, v * 3.2 + 0.4)) * 0.52;
    float wy = fbm2(vec2(u * 3.2 + 4.7, v * 3.2 + 2.8)) * 0.52;

    float ridgeMain = ridgedFbm(vec2(u * 3.9 + wx + 1.2, v * 3.9 + wy + 0.8));
    float ridgeDetail = ridgedFbm(vec2(u * 9.5 + 3.1, v * 9.5 + 1.9)) * 0.24;

    float riverU = getRiverCenterU(v);
    float distRiver = abs(u - riverU);
    riverDistOut = distRiver;
    float valleyMask = smoothstep(0.045, 0.28, distRiver);

    float nwUplift = smoothstep(0.05, 0.96, v) * (1.55 + (1.0 - u) * 1.15);

    vec2 dBaima = vec2((u - 0.41) * 1.35, (v - 0.76) * 1.25);
    float baimaPeak = exp(-dot(dBaima, dBaima) * 11.5) * 3.5;

    vec2 dHuayao = vec2((u - 0.23) * 1.25, (v - 0.62) * 1.2);
    float huayaoPeak = exp(-dot(dHuayao, dHuayao) * 9.0) * 2.85;

    vec2 dEast = vec2((u - 0.77) * 1.2, (v - 0.66) * 1.15);
    float eastPeak = exp(-dot(dEast, dEast) * 9.5) * 2.2;

    float strata = sin((ridgeMain + ridgeDetail) * 16.0) * 0.055;

    float edgeFade =
      smoothstep(0.0, 0.08, u) *
      smoothstep(1.0, 0.92, u) *
      smoothstep(0.0, 0.10, v) *
      smoothstep(1.0, 0.94, v);

    float baseMountain =
      (ridgeMain * 4.45 + ridgeDetail * 1.85 + strata) * (0.28 + 0.72 * valleyMask) +
      (nwUplift + baimaPeak + huayaoPeak + eastPeak) * (0.35 + 0.65 * valleyMask);

    float riverBed = (1.0 - smoothstep(0.02, 0.095, distRiver)) * -0.55;

    float h = (baseMountain * (0.38 + 0.62 * edgeFade) + riverBed) * uElevationScale;
    h += sin(u * 18.0 + uTime * 1.8) * cos(v * 14.0 - uTime * 1.2) * uAudioEnergy * 0.55;
    return h;
  }

  void main() {
    vUv = uv;
    vec3 pos = position;

    float rDist = 0.5;
    float h = getMountainHeight(uv, rDist);

    // 有限差分精确求解山脊法线与坡度（planeGeometry 未旋转前法线沿 +Z）
    float eps = 0.0055;
    float dummy = 0.0;
    float hR = getMountainHeight(uv + vec2(eps, 0.0), dummy);
    float hL = getMountainHeight(uv - vec2(eps, 0.0), dummy);
    float hU = getMountainHeight(uv + vec2(0.0, eps), dummy);
    float hD = getMountainHeight(uv - vec2(0.0, eps), dummy);

    float dx = (hR - hL) / max(0.001, 2.0 * eps * uPlaneSize.x);
    float dy = (hU - hD) / max(0.001, 2.0 * eps * uPlaneSize.y);

    // 旋转 -PI/2 后：本地 +Z 即世界 +Y，本地 +Y 即世界 -Z
    pos.z += h;
    vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));
    vec3 worldNormal = normalize(mat3(modelMatrix) * localNormal);

    vElevation = h;
    vSlope = clamp(1.0 - worldNormal.y, 0.0, 1.0);
    vRiverDist = rDist;
    vSurfaceNormal = worldNormal;

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const mountainTerrainFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;
  uniform vec3 uColorMist;
  uniform vec3 uSunColor;
  uniform float uContourOpacity;

  varying float vElevation;
  varying float vSlope;
  varying float vRiverDist;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vSurfaceNormal;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec3 N = normalize(vSurfaceNormal);
    // 破晓晨光自东北山脊斜射
    vec3 sunDir = normalize(vec3(0.62, 0.42, -0.66));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    float ndotl = max(dot(N, sunDir), 0.0);
    float halfLambert = dot(N, sunDir) * 0.5 + 0.5;

    // 微观岩层与山林肌理噪声
    float micro = noise2(vUv * 42.0) * 0.55 + noise2(vUv * 96.0) * 0.45;
    float hNorm = clamp((vElevation + 0.3) / 7.2, 0.0, 1.0);

    // 海拔分层：幽谷深林 -> 深山苍翠 -> 高寒山脊青灰岩
    vec3 forestTint = mix(uColorLow, uColorMid, smoothstep(0.06, 0.52, hNorm));
    vec3 cliffRock = mix(vec3(0.18, 0.21, 0.23), uColorHigh, smoothstep(0.32, 0.92, hNorm));
    cliffRock *= (0.85 + micro * 0.32);

    // 陡峭绝壁露出花岗/青灰岩骨，缓坡覆以茂密深山植被苔藓
    float rockMask = smoothstep(0.24, 0.56, vSlope + hNorm * 0.22);
    vec3 albedo = mix(forestTint * (0.88 + micro * 0.24), cliffRock, rockMask);

    // 河岸湿润深石过渡
    float bankMask = 1.0 - smoothstep(0.035, 0.11, vRiverDist);
    albedo = mix(albedo, uColorLow * 0.72, bankMask * 0.75);

    // 东方山体青绿水墨等高线刻画
    float contourWave = abs(fract(vElevation * 1.9) - 0.5);
    float contourLine = (1.0 - smoothstep(0.0, 0.035, contourWave)) * smoothstep(0.18, 0.85, hNorm);
    albedo = mix(albedo, vec3(0.91, 0.88, 0.81), contourLine * uContourOpacity * 0.65);

    // 电影级明暗塑形：阳坡暖晨光 + 阴坡冷青天光补色
    vec3 skyFill = vec3(0.15, 0.23, 0.25) * (0.35 + 0.65 * halfLambert);
    vec3 sunDiffuse = uSunColor * pow(ndotl, 1.18) * 1.12;
    vec3 lit = albedo * (skyFill + vec3(0.26) + sunDiffuse);

    // 锐利山脊逆光金边（勾勒雪峰刀锋轮廓）
    float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0);
    float ridgeGlow = smoothstep(0.36, 0.88, hNorm) * (0.32 + 0.68 * ndotl) * fresnel;
    lit += uSunColor * ridgeGlow * 0.72;

    // 高峰极顶微霜晨雾高光
    float peakHighlight = smoothstep(0.76, 1.0, hNorm) * (0.4 + 0.6 * ndotl);
    lit = mix(lit, mix(uColorHigh, uSunColor, 0.42), peakHighlight * 0.28);

    // 谷底缠腰浓雾 + 远景空气透视
    float dist = length(vWorldPos - cameraPosition);
    float distFog = 1.0 - exp(-pow(dist * 0.029, 1.65));
    float valleyMist = (1.0 - smoothstep(0.15, 2.35, vElevation)) * 0.68;
    float mistTotal = clamp(max(distFog, valleyMist * 0.86) + distFog * 0.28, 0.0, 0.94);

    // 雾气近阳面略带暖霞
    vec3 mistCol = mix(uColorMist, mix(uColorMist, uSunColor, 0.28), smoothstep(-0.2, 0.85, dot(-viewDir, sunDir)) * 0.55);
    vec3 finalColor = mix(lit, mistCol, mistTotal);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;
