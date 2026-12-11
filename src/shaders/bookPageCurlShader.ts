/**
 * 清代线装古籍《海国图志》实体曲面物理翻页 GLSL 着色器
 * 特性：
 * 1. 支持完整 0 -> 1 平滑翻页（uProgress=0 完全平贴右叠，uProgress=1 完全平贴左叠，绝不悬停半空）；
 * 2. 书脊侧 (u=0) 牢牢锚定在装订槽内，外页角 (u=1) 随翻页角速度产生真实宣纸柔韧拱起与惯性滞后微卷；
 * 3. 片元着色器利用 gl_FrontFacing 精确映射正/反双页图文贴图，并计算中缝折痕软阴影与弯曲漫反射光影。
 */

export const bookPageCurlVertexShader = /* glsl */ `
  uniform float uProgress;   // 0.0 (右页落平) -> 1.0 (翻过 180° 左页落平)
  uniform float uPageWidth;  // 单页物理宽度
  uniform float uSpineLift;  // 静止平摊时靠近书脊的自然隆起微弧

  varying vec2 vUv;
  varying float vBendShade;
  varying float vGutterAo;

  const float PI = 3.14159265359;

  void main() {
    vUv = uv;
    // PlaneGeometry 宽度 uPageWidth，原点已在左边缘（书脊处），x ∈ [0, uPageWidth]
    float u = clamp(uv.x, 0.0, 1.0);
    float v = clamp(uv.y, 0.0, 1.0);

    float p = clamp(uProgress, 0.0, 1.0);
    float turnEnv = sin(p * PI); // 0 -> 1 -> 0 翻页拱起包络

    // 真实纸页物理翻折：书脊近端率先掀起，外缘受重力/空气阻力柔性滞后弯曲
    // 兼顾斜角掀页（下页角略微领先上页角，呈现人手捻页的优雅质感）
    float cornerLead = (1.0 - v) * 0.085 * turnEnv;
    float localProgress = clamp((p * 1.34 - u * 0.34 * turnEnv) + cornerLead, 0.0, 1.0);
    float theta = localProgress * PI;

    // 弧长近守恒的柔性曲面轨迹：书脊中缝略抬升避免穿插书砖
    float r = u * uPageWidth;
    // 翻页中段纸张自然拱起（宣纸柔韧弯曲）
    float archLift = sin(u * PI) * turnEnv * 0.34;
    // 平铺两端的自然装订弧度（贴合左右书叠）
    float flatSpreadArch = sin(u * PI) * (1.0 - turnEnv) * uSpineLift;

    // 旋转坐标系：本地平面在 X-Z 平面展开，+Y 朝上，书脊位于 X=0 沿 Z 轴
    float px = cos(theta) * r;
    float py = sin(theta) * r + archLift + flatSpreadArch + turnEnv * 0.05;
    float pz = position.z;

    // 翻页角轻微向外卷曲的柔润感
    py += pow(u, 2.2) * (0.5 - abs(v - 0.5)) * turnEnv * 0.14;

    // 将曲面受光与折痕暗影传给片元着色器
    vBendShade = clamp(0.76 + 0.24 * sin(theta) + 0.12 * cos(theta * 2.0 - 0.6), 0.55, 1.12);
    vGutterAo = smoothstep(0.0, 0.18, u);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(px, py, pz, 1.0);
  }
`;

export const bookPageCurlFragmentShader = /* glsl */ `
  uniform sampler2D uFrontMap;
  uniform sampler2D uBackMap;

  varying vec2 vUv;
  varying float vBendShade;
  varying float vGutterAo;

  void main() {
    vec3 texColor;
    if (gl_FrontFacing) {
      // 正面（位于右侧朝上）
      texColor = texture2D(uFrontMap, vUv).rgb;
    } else {
      // 背面（翻过 180° 落到左侧朝上，UV 水平镜像保持文字正向可读）
      vec2 backUv = vec2(1.0 - vUv.x, vUv.y);
      texColor = texture2D(uBackMap, backUv).rgb;
    }

    // 书脊中缝环境遮蔽 + 弯曲纸面柔光塑形
    float ao = mix(0.76, 1.0, vGutterAo);
    vec3 finalCol = texColor * vBendShade * ao;

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

/**
 * 静止摊开的左右书页微弧着色器（带有真实装订中缝拱起，和翻页活页严丝合缝衔接）
 */
export const bookStaticSpreadVertexShader = /* glsl */ `
  uniform float uSide;      // -1.0 左页, +1.0 右页
  uniform float uSpineLift;

  varying vec2 vUv;
  varying float vSpineAo;

  const float PI = 3.14159265359;

  void main() {
    vUv = uv;
    // 距离中缝的归一化位置 d ∈ [0, 1]
    float d = uSide > 0.0 ? uv.x : (1.0 - uv.x);
    vec3 pos = position;
    // 书脊处微陷并顺滑拱起贴合书页堆
    pos.y += sin(d * PI) * uSpineLift;
    vSpineAo = smoothstep(0.0, 0.18, d);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const bookStaticSpreadFragmentShader = /* glsl */ `
  uniform sampler2D uMap;

  varying vec2 vUv;
  varying float vSpineAo;

  void main() {
    vec3 tex = texture2D(uMap, vUv).rgb;
    float ao = mix(0.74, 1.0, vSpineAo);
    gl_FragColor = vec4(tex * ao, 1.0);
  }
`;
