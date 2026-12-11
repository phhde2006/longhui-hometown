export const cloudMistVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const cloudMistFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uMistColor;
  uniform vec3 uWarmTint;
  uniform float uOpacity;
  uniform float uSpeed;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * uSpeed;

    // 域扭曲流云，形成蜿蜒翻涌的云瀑感
    float q = fbm(uv * vec2(3.2, 2.5) + vec2(t * 0.14, -t * 0.06));
    float r = fbm(uv * vec2(5.2, 3.8) + vec2(q * 1.25 - t * 0.08, q * 0.85 + t * 0.05));

    float radial = length((uv - 0.5) * vec2(1.85, 1.85));
    float edgeFade = 1.0 - smoothstep(0.28, 0.98, radial);

    float density = smoothstep(0.30, 0.84, r) * edgeFade;
    // 云海向阳边沿透出淡淡破晓金暖色
    vec3 col = mix(uMistColor, uWarmTint, smoothstep(0.42, 0.86, q * 0.6 + uv.x * 0.35));

    gl_FragColor = vec4(col, density * uOpacity);
  }
`;

/**
 * 立体柔边体积云团着色器（Instanced Billboard Clouds）
 * 用于在雪峰山腰与深谷中生成一朵朵缓缓翻涌、上暖下青的立体蓬松云海
 */
export const volumetricCloudVertexShader = /* glsl */ `
  uniform float uTime;

  attribute vec3 aOffset;
  attribute vec3 aScaleSeed; // x: scaleX, y: scaleY, z: seed

  varying vec2 vUv;
  varying float vSeed;
  varying float vHeightNorm;

  void main() {
    vUv = uv;
    vSeed = aScaleSeed.z;

    // 云团沿山谷缓慢漂移并轻微呼吸起伏
    vec3 center = aOffset;
    float drift = sin(uTime * 0.09 + aScaleSeed.z * 6.2831) * 1.45;
    float bob = cos(uTime * 0.14 + aScaleSeed.z * 9.1) * 0.18;
    center.x += drift;
    center.y += bob;
    vHeightNorm = clamp((center.y - 0.5) / 4.2, 0.0, 1.0);

    // 构造面向相机的柔边广告牌基向量
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

    vec3 worldPos =
      center +
      camRight * (position.x * aScaleSeed.x) +
      camUp * (position.y * aScaleSeed.y);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

export const volumetricCloudFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uShadowColor;
  uniform vec3 uLitColor;
  uniform vec3 uSunHighlight;
  uniform float uGlobalOpacity;

  varying vec2 vUv;
  varying float vSeed;
  varying float vHeightNorm;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec2(3.1, 1.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec2 p = vUv - 0.5;
    float dist = length(p * vec2(1.85, 2.25));
    if (dist > 1.0) discard;

    float n = fbm(vUv * vec2(3.4, 2.6) + vec2(vSeed * 11.7 + uTime * 0.035, vSeed * 5.3));
    float n2 = fbm(vUv * vec2(6.5, 5.2) - vec2(uTime * 0.025, vSeed * 8.1));

    // 蓬松云朵轮廓：底部平整、顶部圆润翻卷
    float puff = smoothstep(0.98, 0.16, dist + (n - 0.5) * 0.58);
    float alpha = puff * smoothstep(0.24, 0.78, n * 0.65 + n2 * 0.35);
    alpha *= smoothstep(0.0, 0.24, vUv.y); // 底部平滑淡出融入谷底

    if (alpha < 0.01) discard;

    // 体积云顶部受晨光暖色漫射，云底偏山岚青灰
    float sunMix = smoothstep(0.25, 0.92, vUv.y * 0.72 + vUv.x * 0.32 + n * 0.25);
    vec3 col = mix(uShadowColor, uLitColor, sunMix);
    float rim = pow(clamp(vUv.y * 0.8 + vUv.x * 0.35, 0.0, 1.0), 2.4) * (1.0 - puff * 0.55);
    col += uSunHighlight * rim * (0.28 + 0.35 * vHeightNorm);

    gl_FragColor = vec4(col, alpha * uGlobalOpacity);
  }
`;

/**
 * 远景重峦青绿山脊剪影层着色器（3-4 层空气透视递进）
 */
export const distantRidgeVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const distantRidgeFragmentShader = /* glsl */ `
  uniform float uSeed;
  uniform float uRidgeScale;
  uniform vec3 uBaseColor;
  uniform vec3 uPeakRimColor;
  uniform vec3 uMistColor;
  uniform float uOpacity;

  varying vec2 vUv;

  float hash1(float x) {
    return fract(sin(x * 127.1 + uSeed * 31.7) * 43758.5453123);
  }

  float noise1(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash1(i), hash1(i + 1.0), u);
  }

  float ridgeLine(float x) {
    float h = 0.0;
    float amp = 0.44;
    float freq = 2.4 * uRidgeScale;
    for (int i = 0; i < 5; i++) {
      float n = 1.0 - abs(noise1(x * freq + uSeed * 7.3) * 2.0 - 1.0);
      h += n * n * amp;
      freq *= 2.15;
      amp *= 0.48;
    }
    // 两侧微降形成天然山脉走势
    float envelope = sin(clamp(x, 0.0, 1.0) * 3.14159);
    return 0.14 + h * (0.42 + 0.58 * envelope);
  }

  void main() {
    float peakH = ridgeLine(vUv.x);
    if (vUv.y > peakH) discard;

    // 接近山脊线处呈现柔和破晓金青轮廓光
    float distFromRim = peakH - vUv.y;
    float rimGlow = exp(-distFromRim * 26.0);
    // 山脚沉入谷底云雾
    float bottomMist = 1.0 - smoothstep(0.02, peakH * 0.65, vUv.y);
    // 顶部微抗锯齿柔和边缘
    float topAlpha = smoothstep(peakH, peakH - 0.012, vUv.y);
    float sideFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);

    vec3 col = mix(uBaseColor, uMistColor, bottomMist * 0.85);
    col += uPeakRimColor * rimGlow * 0.42;

    gl_FragColor = vec4(col, topAlpha * sideFade * uOpacity);
  }
`;
