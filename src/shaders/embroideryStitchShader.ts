export const embroideryStitchVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const embroideryStitchFragmentShader = /* glsl */ `
  uniform vec3 uClothColor;
  uniform vec3 uThreadColor;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    // 藏青粗纱土布经纬编织底纹
    float warp = sin(vUv.x * 220.0) * 0.5 + 0.5;
    float weft = sin(vUv.y * 220.0) * 0.5 + 0.5;
    float weave = mix(warp, weft, 0.5);
    vec3 col = uClothColor * (0.86 + weave * 0.22);

    // 边缘花瑶大红滚边 + 经纬数针十字高光
    float edgeRed = step(vUv.y, 0.065) + step(0.935, vUv.y);
    col = mix(col, vec3(0.76, 0.21, 0.17), clamp(edgeRed, 0.0, 0.88));

    // 微弱丝线光泽随光线流动
    float sheen = smoothstep(0.65, 1.0, sin(vUv.x * 9.0 + vUv.y * 6.0 + uTime * 0.8) * 0.5 + 0.5);
    col += uThreadColor * sheen * 0.06;

    gl_FragColor = vec4(col, 0.96);
  }
`;
