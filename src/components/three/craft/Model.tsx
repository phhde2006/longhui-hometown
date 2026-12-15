import * as T from 'three';
import { useLayoutEffect, useMemo } from 'react';
import { useJourneyStore } from '../../../store/useJourneyStore';

export type P = [number, number, number];
export const tau = Math.PI * 2,
  { sin, cos, abs, sqrt, pow } = Math;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (t: number) => Math.max(0, Math.min(1, t));
export function ease(t: number) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
export function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = ease(x - i),
    v = ease(y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export function fbm(x: number, y: number) {
  return (
    noise(x, y) +
    0.5 * noise(2 * x + y, 2 * y - x) +
    0.23 * noise(x * 5, y * 5) +
    0.11 * noise(11 * x, 11 * y)
  );
}
type Tint = string | T.Color;
const colours = new Map<string, T.Color>();
function col(c: Tint) {
  if (typeof c !== 'string') return c;
  if (!colours.has(c)) colours.set(c, new T.Color(c));
  return colours.get(c)!;
}
export function tint(c: Tint, f: number) {
  return col(c).clone().multiplyScalar(f);
}
export function blend(a: Tint, b: Tint, t: number) {
  return col(a).clone().lerp(col(b), clamp(t));
}
const cube = new T.BoxGeometry(),
  stones = [
    new T.IcosahedronGeometry(1, 0),
    new T.IcosahedronGeometry(1, 1),
    new T.SphereGeometry(1, 14, 10),
  ];
const up = new T.Vector3(0, 1, 0);
// One indexed buffer per static material. Colours are linear, coordinates are local to each assembly.
export class Model {
  xyz: number[] = [];
  rgb: number[] = [];
  ix: number[] = [];
  rand: () => number;
  constructor(seed = 42) {
    this.rand = random(seed);
  }
  vertex(p: P, c: Tint, b = 1) {
    const k = col(c);
    this.xyz.push(...p);
    this.rgb.push(k.r * b, k.g * b, k.b * b);
    return this.xyz.length / 3 - 1;
  }
  grid(nx: number, ny: number, fn: (u: number, v: number) => [P, Tint, number?]) {
    let o = this.xyz.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = o + j * (nx + 1) + i;
        this.vertex(...fn(i / nx, j / ny));
        if (i && j) this.ix.push(k - nx - 2, k - nx - 1, k, k - nx - 2, k, k - 1);
      }
  }
  tri(a: P, b: P, c: P, colour: Tint) {
    const i = this.vertex(a, colour, 0.48);
    this.vertex(b, colour, 0.72);
    this.vertex(c, colour, 1.2);
    this.ix.push(i, i + 1, i + 2);
  }
  add(g: T.BufferGeometry, p: P, scale: P, c: Tint, rot: P | T.Quaternion = [0, 0, 0], rough = 0) {
    const q = rot instanceof T.Quaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const a = g.getAttribute('position'),
      v = new T.Vector3(),
      o = this.xyz.length / 3;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      const shade = 1 + v.y * rough * 0.85;
      const f = 1 + rough * noise(v.x * 3.2 + v.z * 5.9, v.y * 3 + o);
      v.set(v.x * scale[0], v.y * scale[1], v.z * scale[2])
        .multiplyScalar(f)
        .applyQuaternion(q);
      this.vertex([p[0] + v.x, p[1] + v.y, p[2] + v.z], c, shade);
    }
    if (g.index) for (const i of g.index.array) this.ix.push(o + i);
    else for (let i = 0; i < a.count; i++) this.ix.push(o + i);
  }
  box(p: P, s: P, c: Tint, r: P = [0, 0, 0]) {
    this.add(cube, p, s, c, r);
  }
  lump(p: P, s: P, c: Tint, lod = 0, rough = 0.19, r: P = [0, 0, 0]) {
    this.add(stones[lod], p, s, c, r, rough);
  }
  beam(a: P, b: P, w: number, d: number, c: Tint) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)),
      l = v.length();
    this.add(
      cube,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [w, l, d],
      c,
      new T.Quaternion().setFromUnitVectors(up, v.normalize()),
    );
  }
  rod(a: P, b: P, r: number, c: Tint, end = r, n = 7) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const x = new T.Vector3().crossVectors(v, abs(v.y) > 0.92 ? new T.Vector3(0, 0, 1) : up).normalize();
    const y = new T.Vector3().crossVectors(v, x),
      o = this.xyz.length / 3;
    for (let i = 0; i < n; i++) {
      const k = o + i * 2,
        h = o + ((i + 1) % n) * 2,
        t = (i * tau) / n,
        u = cos(t),
        w = sin(t);
      const dx = u * x.x + w * y.x,
        dy = u * x.y + w * y.y,
        dz = u * x.z + w * y.z;
      this.vertex([a[0] + dx * r, a[1] + dy * r, a[2] + dz * r], c, 0.86);
      this.vertex([b[0] + dx * end, b[1] + dy * end, b[2] + dz * end], c);
      this.ix.push(k, h, h + 1, k, h + 1, k + 1);
      if (i > 0 && i < n - 1) this.ix.push(o, h, k, o + 1, k + 1, h + 1);
    }
  }
  tube(points: P[], r: number, c: Tint, n = 6) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const g = new T.TubeGeometry(path, Math.max(5, points.length * 2), r, n, false);
    this.add(g, [0, 0, 0], [1, 1, 1], c);
    g.dispose();
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return g;
  }
}
// Triplanar-free grain follows the object even when the camera moves.
function grain(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    'varying vec3 vLocal;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLocal=position;');
  shader.fragmentShader =
    'varying vec3 vLocal;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 vec3 q=fract(floor(vLocal*190.)*.1031); q+=dot(q,q.yzx+33.33);
 float fleck=fract((q.x+q.y)*q.z);
 float grain=sin(vLocal.y*182.+vLocal.z*111.+sin(vLocal.x*6.+vLocal.z*22.)*2.);
 diffuseColor.rgb*=1.+(.19*(fleck-.5)+.045*grain)/(1.+length(fwidth(vLocal))*58.);
 `,
    );
}
export function useGeometry(geo: T.BufferGeometry) {
  useLayoutEffect(() => () => geo.dispose(), [geo]);
}
export function Solid({
  geo,
  shadow = true,
  lit = true,
  metal = 0,
  name,
}: {
  geo: T.BufferGeometry;
  shadow?: boolean;
  lit?: boolean;
  metal?: number;
  name?: string;
}) {
  useGeometry(geo);
  return (
    <mesh name={name} geometry={geo} castShadow={shadow} receiveShadow>
      {lit ? (
        <meshStandardMaterial
          vertexColors
          side={T.DoubleSide}
          roughness={metal ? 0.37 : 0.86}
          metalness={metal}
          onBeforeCompile={grain}
        />
      ) : (
        <meshBasicMaterial vertexColors side={T.DoubleSide} />
      )}
    </mesh>
  );
}
export function Sun({
  span = 13,
  at = [-7, 10, 5],
  intensity = 2.2,
  color = '#ffe2b6',
}: {
  span?: number;
  at?: P;
  intensity?: number;
  color?: string;
}) {
  const quality = useJourneyStore((s) => s.quality);
  const shadow = useMemo(
    () => new T.DirectionalLight().shadow,
    [span, quality, at[0], at[1], at[2], color],
  );
  useLayoutEffect(() => {
    shadow.camera.updateProjectionMatrix();
    shadow.autoUpdate = false;
    shadow.needsUpdate = true;
    return () => shadow.dispose();
  }, [shadow]);
  const resolution = quality === 'high' ? 2048 : 1024;
  return (
    <directionalLight
      position={at}
      color={color}
      intensity={intensity}
      castShadow={quality !== 'low'}
      shadow={shadow}
      shadow-mapSize-width={resolution}
      shadow-mapSize-height={resolution}
      shadow-camera-left={-span}
      shadow-camera-right={span}
      shadow-camera-top={span}
      shadow-camera-bottom={-span}
      shadow-normalBias={0.012}
      shadow-bias={-0.00025}
      shadow-radius={2}
    />
  );
}
