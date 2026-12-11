/**
 * 路线 A+C 核心：交叉立体透明生态植被风摆着色器（Crossed-Card Instanced Foliage）
 * - 支持 Banana 3 高精抠底透明贴图 + 严格 alphaTest（正确写深无穿帮）
 * - 支持 InstancedMesh 逐株独立色彩偏移与世界空间波浪阵风摇曳
 * - 模拟阳光透射（Subsurface Warm Rim）、根部接触阴影（AO）与山谷指数雾融合
 */
export const foliageCardVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uWindFreq;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  varying float vHeightRatio;

  void main() {
    vUv = uv;
    vHeightRatio = clamp(uv.y, 0.0, 1.0);

    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0);
    #endif

    // 取每株实例的世界基准位置，形成连续自然传播的稻浪/林海风波
    vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
    #ifdef USE_INSTANCING
      instOrigin = instanceMatrix * instOrigin;
    #endif
    vec3 worldOrigin = (modelMatrix * instOrigin).xyz;

    vec3 transformed = position;
    float phase = worldOrigin.x * 0.42 + worldOrigin.z * 0.36;
    float gust = sin(uTime * uWindFreq + phase) * 0.65 + cos(uTime * (uWindFreq * 1.73) - phase * 1.4) * 0.35;
    float bend = vHeightRatio * vHeightRatio * uWindStrength;
    transformed.x += gust * bend;
    transformed.z += gust * bend * 0.45;

    vec4 mvPos = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      mvPos = instanceMatrix * mvPos;
    #endif
    vec4 worldPosition = modelMatrix * mvPos;
    vWorldPos = worldPosition.xyz;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const foliageCardFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uSunColor;
  uniform vec3 uAmbientColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uAlphaCutoff;
  uniform float uBrightness;
  uniform float uFrostAmount;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  varying float vHeightRatio;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < uAlphaCutoff) discard;

    // 根部自然贴地遮蔽（AO）与梢头阳光透射提亮
    float rootAO = mix(0.46, 1.08, smoothstep(0.0, 0.78, vHeightRatio));
    float tipGlow = smoothstep(0.52, 1.0, vHeightRatio) * 0.32;

    vec3 baseCol = tex.rgb * vColor * uBrightness;
    // 冬季薄霜覆盖梢头效果
    if (uFrostAmount > 0.01) {
      float frostMask = smoothstep(0.42, 0.96, vHeightRatio) * uFrostAmount;
      baseCol = mix(baseCol, vec3(0.76, 0.82, 0.88), frostMask * 0.58);
    }

    vec3 lit = baseCol * (uAmbientColor + uSunColor * (0.48 * rootAO + tipGlow));

    // 指数雾与山岚柔和融合，确保远林自然沉入雾色
    float dist = length(vWorldPos - cameraPosition);
    float fog = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
    vec3 finalCol = mix(lit, uFogColor, clamp(fog, 0.0, 0.92));

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;
