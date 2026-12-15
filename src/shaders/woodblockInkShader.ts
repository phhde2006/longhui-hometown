export const woodblockInkVertexShader = /* glsl */ `
  uniform sampler2D uPlateMap;
  uniform float uHasMap;
  varying vec2 vUv;
  varying vec3 vNormal;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, .026 * uHasMap * (1.0 - smoothstep(.28,.8,dot(texture2D(uPlateMap,vec2(1.-uv.x,uv.y)).rgb,vec3(.299,.587,.114)))),1.);
  }
`;

export const woodblockInkFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uWoodColor;
  uniform vec3 uPigmentColor;
  uniform float uPressIntensity;
  uniform sampler2D uPlateMap;
  uniform float uHasMap;

  varying vec2 vUv;
  varying vec3 vNormal;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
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

  void main() {
    // 老梨木细密年轮与木纤维
    float rings = sin(vUv.y * 48.0 + noise(vUv * 7.0) * 4.2);
    float fineGrain = noise(vUv * vec2(120.0, 14.0));
    vec3 wood = uWoodColor * (0.8 + 0.16 * rings + 0.08 * fineGrain);

    vec3 col = wood;

    if (uHasMap > 0.5) {
      // 真实传统雕版必须为“水平镜像反像”雕刻，盖印到宣纸上才成正像！
      vec2 mirrorUv = vec2(1.0 - vUv.x, vUv.y);
      vec3 tex = texture2D(uPlateMap, mirrorUv).rgb;
      float lum = dot(tex, vec3(0.299, 0.587, 0.114));

      // 有限差分求陡刀雕刻浮雕梯度与侧光棱边
      vec2 eps = vec2(0.0028, 0.0028);
      float lumR = dot(texture2D(uPlateMap, mirrorUv + vec2(eps.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
      float lumU = dot(texture2D(uPlateMap, mirrorUv + vec2(0.0, eps.y)).rgb, vec3(0.299, 0.587, 0.114));
      float carveEdge = clamp((lumR - lum) * 2.8 + (lumU - lum) * 2.2, -0.35, 0.65);

      // 非纸底图案区域即凸起雕版刀脊（阳刻），蘸饱浓墨与朱砂颜料
      float raised = 1. - smoothstep(0.28, 0.80, lum);
      float deepInk = 1. - smoothstep(0.12, 0.42, lum);

      // 凹陷铲空处露温润深褐梨木底色，凸起刀脊带湿润朱砂与松烟浓墨光泽
      vec3 inkTint = mix(uPigmentColor * 0.92, vec3(0.11, 0.08, 0.07), deepInk * 0.72);
      col = mix(wood * 0.76, inkTint, raised * (0.58 + 0.42 * uPressIntensity));
      // 陡刀立线迎光金边棱角
      col += vec3(0.32, 0.22, 0.14) * max(0.0, carveEdge) * 0.55;
      col -= vec3(0.08, 0.06, 0.05) * max(0.0, -carveEdge) * 0.6;
    } else {
      vec2 grid = abs(fract(vUv * 8.0) - 0.5);
      float carved = step(0.36, max(grid.x, grid.y));
      col = mix(wood * 0.75, uPigmentColor, carved * 0.65);
    }

    float light = 0.68 + 0.42 * max(dot(vNormal, normalize(vec3(0.45, 0.85, 0.55))), 0.0);
    gl_FragColor = vec4(col * light * 1.52, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
