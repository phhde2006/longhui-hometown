export const xuanPaperVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uBend;

  varying vec2 vUv;
  varying float vWave;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // 手工竹宣纸随工坊微风柔顺飘摆
    float hangWeight = 1.0 - uv.y;
    float wave =
      sin(uv.x * 3.8 + uTime * 0.95) * cos(uv.y * 2.8 + uTime * 0.65) * 0.08 * (0.25 + 0.75 * hangWeight);
    float curl = pow(max(0.0, hangWeight - 0.35), 2.0) * uBend * 0.35;
    wave *= step(0.001, uBend);
    pos.z += wave + curl;
    vWave = wave;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const xuanPaperFragmentShader = /* glsl */ `
  uniform vec3 uPaperColor;
  uniform vec3 uInkColor;
  uniform float uTime;
  uniform float uInkSpread;
  uniform sampler2D uPrintMap;
  uniform float uHasMap;

  varying vec2 vUv;
  varying float vWave;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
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
    // 滩头楠竹手工抄纸纤维 + 天应石微粉透光肌理
    float fiberX = noise(vUv * vec2(160.0, 18.0));
    float fiberY = noise(vUv * vec2(22.0, 140.0));
    float grain = noise(vUv * 48.0);
    float fiber = (fiberX * 0.45 + fiberY * 0.35 + grain * 0.2);

    vec3 base = uPaperColor * (0.94 + fiber * 0.11);
    float vignette = 1.0 - smoothstep(0.12, 0.85, length(vUv - 0.5));
    // 工坊暖灯背透光效果 + 纸面起伏明暗
    base += vec3(0.06, 0.045, 0.022) * vignette + vWave * 0.62;

    vec3 col = base;

    if (uHasMap > 0.5) {
      vec3 printTex = texture2D(uPrintMap, vUv).rgb;
      // 正片叠底融入宣纸纤维与工坊暖光，按压拓印时色彩更饱满润泽
      vec3 multiplied = base * mix(vec3(1.0), printTex * 1.06, clamp(uInkSpread, 0.0, 1.0));
      col = mix(multiplied, printTex * (0.92 + fiber * 0.12), 0.32 * uInkSpread);
    } else {
      float inkNoise = noise(vUv * 8.0 + vec2(uTime * 0.08, 0.0));
      float dist = length((vUv - 0.5) * vec2(1.25, 1.0)) - inkNoise * 0.18;
      float inkMask = (1.0 - smoothstep(0.08, 0.38 * uInkSpread, dist)) * uInkSpread;
      col = mix(base, uInkColor, clamp(inkMask * 0.68, 0.0, 0.9));
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
