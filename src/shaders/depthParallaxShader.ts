/**
 * 路线 D 独立引擎核心：2.5D/3D 航拍电影景深视差置换着色器
 * - 顶点端依据平滑深度图将高细分宽银幕画布构建为真实三维起伏地形曲面
 * - 片元端叠加多步视差偏移微调、动态破晓呼吸光感、微弱景深空气透视与柔和电影暗角
 */
export const depthParallaxVertexShader = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform float uDisplacement;
  uniform float uTime;
  uniform vec2 uParallax;

  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    float d = texture2D(uDepthMap, uv).r; // 0 = 极远山/天空, 1 = 近景山坡/花丛/炭火
    vDepth = d;

    vec3 pos = position;
    // 将近景向镜头前方真实隆起，远景向后沉降，构建立体空间纵深（便于叠加体积流云穿行）
    pos.z += (d - 0.35) * uDisplacement;

    // 极微弱的自然空气起伏，避免静帧呆板
    pos.y += sin(uv.x * 6.0 + uTime * 0.45) * 0.018 * d;
    pos.x += uParallax.x * (d - 0.45) * 0.28;
    pos.y += uParallax.y * (d - 0.45) * 0.16;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const depthParallaxFragmentShader = /* glsl */ `
  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform vec2 uParallax;
  uniform float uParallaxStrength;
  uniform float uTime;
  uniform float uExposure;
  uniform vec3 uAtmosphereColor;
  uniform float uAtmosphereStrength;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vWorldPos;

  void main() {
    // 4 步平滑微视差采样，既呈现惊艳的近远景层次错位，又杜绝边缘撕裂重影
    vec2 uv = vUv;
    float depthSample = texture2D(uDepthMap, uv).r;
    vec2 shift = uParallax * uParallaxStrength * (depthSample - 0.42);
    vec2 shiftedUv = clamp(uv - shift, vec2(0.004), vec2(0.996));

    // 二次校验避免前景采样拉扯远景像素
    float depth2 = texture2D(uDepthMap, shiftedUv).r;
    vec2 finalUv = mix(shiftedUv, clamp(uv - uParallax * uParallaxStrength * (depth2 - 0.42), vec2(0.004), vec2(0.996)), 0.45);

    vec3 col = texture2D(uColorMap, finalUv).rgb;

    // 极微妙的空气流动光呼吸与远景山岚通透感
    float breezeShimmer = sin(finalUv.x * 14.0 - uTime * 0.6 + finalUv.y * 8.0) * 0.018 * (1.0 - depth2);
    col *= (uExposure + breezeShimmer);

    // 远景轻度融合空气透视色调，让叠加的 3D 体积云与飞火融为一体
    float farMask = 1.0 - smoothstep(0.08, 0.62, depth2);
    col = mix(col, uAtmosphereColor, farMask * uAtmosphereStrength);

    // 极轻度宽银幕边缘柔和暗角，避免画面四周露边
    vec2 edge = abs(vUv - 0.5) * 2.0;
    float vig = 1.0 - smoothstep(0.86, 1.04, max(edge.x, edge.y));
    col *= (0.78 + 0.22 * vig);

    gl_FragColor = vec4(col, uOpacity);
  }
`;
