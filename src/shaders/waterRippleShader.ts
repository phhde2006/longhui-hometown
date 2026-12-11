/**
 * 路线 C 电影级资水水面着色器
 * - 4 方向叠加流动水波解析法线
 * - 真实 Schlick 菲涅尔天空/山色/霞光镜面反射
 * - 太阳/冬夜七江炭花高光星点波光闪烁（Specular Glitter）
 * - 近岸浅滩透明羽化与微弱岸边水纹过渡
 */
export const waterRippleVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWaveH;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec4 wp0 = modelMatrix * vec4(pos, 1.0);

    // 顺流而下的柔和细波起伏
    float w1 = sin(wp0.z * 1.45 - uTime * 1.55 + wp0.x * 0.65) * 0.024;
    float w2 = cos(wp0.x * 2.3 + wp0.z * 0.9 - uTime * 1.15) * 0.018;
    float wave = w1 + w2;
    pos.z += wave * 0.35;
    pos.y += wave * 0.65;

    vWaveH = wave;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const waterRippleFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uReflectColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWaveH;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // 解析水波高度函数，用于计算细腻实时法线
  float waterHeight(vec2 p, float t) {
    float h = 0.0;
    h += sin(p.x * 2.6 + p.y * 1.9 - t * 1.7) * 0.28;
    h += cos(p.x * 4.1 - p.y * 2.8 + t * 1.35) * 0.18;
    h += noise2(p * 2.4 + vec2(0.0, -t * 0.55)) * 0.42;
    h += noise2(p * 6.2 + vec2(t * 0.35, -t * 0.9)) * 0.22;
    return h;
  }

  void main() {
    vec2 flowCoord = vWorldPos.xz * 0.72;
    float eps = 0.08;
    float h0 = waterHeight(flowCoord, uTime);
    float hx = waterHeight(flowCoord + vec2(eps, 0.0), uTime);
    float hz = waterHeight(flowCoord + vec2(0.0, eps), uTime);

    vec3 N = normalize(vec3((h0 - hx) * 1.15, 1.0, (h0 - hz) * 1.15));
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(vec3(0.45, 0.58, -0.68));
    vec3 H = normalize(L + V);

    // 真实 Schlick 菲涅尔：掠射角强烈映出天光霞影，直视现出深邃河水
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.08 + 0.92 * pow(1.0 - ndotv, 3.6);

    // 河道中心深水 vs 岸边浅水透绿过渡
    float edgeDist = abs(vUv.x - 0.5) * 2.0; // 0=中心, 1=河岸
    float shallowMask = smoothstep(0.48, 0.96, edgeDist);
    vec3 shallowCol = mix(uDeepColor * 1.45, uReflectColor * 0.58, 0.35);
    vec3 waterBody = mix(uDeepColor, shallowCol, shallowMask);

    // 柔和天光倒影 + 细碎流动波纹反光
    vec3 skyReflect = mix(uDeepColor * 1.35, uReflectColor, 0.72);
    vec3 col = mix(waterBody, skyReflect, clamp(fresnel * 0.78 + h0 * 0.12, 0.0, 0.92));

    // 高频水波镜面闪烁（日光/灯火/炭花碎金）
    float specBroad = pow(max(dot(N, H), 0.0), 36.0) * 0.55;
    float specSparkle = pow(max(dot(N, H), 0.0), 160.0) * 1.45;
    col += uReflectColor * (specBroad + specSparkle);

    // 岸边微弱水波泡沫线
    float foam = smoothstep(0.68, 0.88, edgeDist) * smoothstep(0.52, 0.82, h0) * (1.0 - smoothstep(0.88, 0.99, edgeDist));
    col = mix(col, mix(uReflectColor, vec3(0.92, 0.94, 0.9), 0.5), foam * 0.34);

    // 远景大气柔和雾融
    float camDist = length(vWorldPos - cameraPosition);
    float fog = 1.0 - exp(-pow(camDist * 0.028, 1.6));
    col = mix(col, uDeepColor * 0.88, clamp(fog, 0.0, 0.72));

    // 河岸左右与远端自然柔边淡出，彻底消除河谷尽头生硬截断
    float edgeAlpha = 1.0 - smoothstep(0.68, 0.98, edgeDist);
    float farFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
    float alpha = clamp((0.76 + fresnel * 0.2) * edgeAlpha * farFade, 0.0, 0.96);

    gl_FragColor = vec4(col, alpha);
  }
`;
