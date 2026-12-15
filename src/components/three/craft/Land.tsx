import * as T from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useJourneyStore } from '../../../store/useJourneyStore';
import {
  Model,
  Solid,
  P,
  tau,
  sin,
  cos,
  abs,
  fbm,
  tint,
  blend,
  noise,
  random,
  useGeometry,
} from './Model';

// Eroded shelves and exposed mineral seams, evaluated in terrain coordinates.
function geology(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    'varying vec3 rockP,rockN;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nrockP=position;rockN=normal;',
    );
  shader.fragmentShader =
    `varying vec3 rockP,rockN;
 float pebble(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float grit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(pebble(i),pebble(i+vec2(1,0)),f.x),mix(pebble(i+vec2(0,1)),pebble(i+1.),f.x),f.y);}
 ` +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>

 vec2 uvRock=vec2(rockP.x-.67*rockP.z,rockP.y+.43*rockP.z-.24*rockP.x);
 float face=grit(rockP.yz*3.)+grit(rockP.xz*6.)*.53+grit(rockP.xy*8.)*.31;
 float warp=grit(uvRock*1.97)+.23*grit(uvRock*7.);
 float cliff=1.-smoothstep(.37,.87,abs(rockN.y)+.38*(warp-.6));
 vec2 p=uvRock*vec2(1.7,3.5)+warp*.84;
 float n=.38*face+.67*grit(p)+.49*grit(p*3.)+.28*grit(p*11.)+.23*grit(p*24.);
 float v=.69*grit(p*vec2(1.5,3.6)+n*.39)+.32*grit(rockP.yz*7.);
 float moss=grit(rockP.xz*4.+n*.35)+grit(uvRock*21.)*.42;
 diffuseColor.rgb=mix(diffuseColor.rgb*(.45+.72*moss),vec3(.126,.122,.106)*(.42+.86*v),cliff);
 diffuseColor.rgb*=.34+.73*n;
 diffuseColor.rgb*=1.-.38*cliff*(1.-smoothstep(0.,.099,abs(v-.36)));
 `,
    );
}
export function Outcrop({ geo }: { geo: T.BufferGeometry }) {
  useGeometry(geo);
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial side={T.DoubleSide} vertexColors roughness={0.93} onBeforeCompile={geology} />
    </mesh>
  );
}
export function Horizon({
  night = false,
  cool = false,
  high = 0,
}: {
  night?: boolean;
  cool?: boolean;
  high?: number;
}) {
  const sky = night ? '#17253f' : cool ? '#709d9f' : '#77a2ad',
    light = night ? '#435979' : cool ? '#ebf0d6' : '#ffdfa1';
  const land = useMemo(() => {
    const m = new Model();
    for (let j = 0; j < 5; j++) {
      const z = -63 + j * 8;
      m.grid(420, 8, (u, v) => {
        const x = (u - 0.5) * 176;
        const ridge =
          7.2 -
          j * 1.16 +
          high +
          0.086 * abs(x) +
          2.8 * fbm(x * 0.087, j * 13.1) +
          0.65 * noise(x * 1.74, j + 2) +
          0.11 * noise(x * 5, j);
        const c = blend(
          night ? '#172538' : '#24494d',
          night ? '#576077' : cool ? '#b4cdc0' : '#d8b895',
          0.94 - j * 0.133,
        );
        return [
          [x, -6 + (ridge + 6) * v, z + v * 3 + fbm(x * 0.11, j) * 1.85],
          blend(c, night ? '#595465' : '#efdab5', (1 - v) * 0.65),
          0.71 + v * 0.21 + 0.11 * noise(x * 0.85, j),
        ];
      });
    }
    return m.build();
  }, [night, cool, high]);
  useGeometry(land);
  return (
    <>
      <mesh scale={105}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial
          depthWrite={false}
          side={T.BackSide}
          uniforms={{
            sky: { value: new T.Color(sky) },
            light: { value: new T.Color(light) },
            night: { value: night ? 1 : 0 },
          }}
          vertexShader={`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`varying vec3 dir;uniform vec3 sky,light;uniform float night;
   void main(){vec3 p=normalize(dir); float h=smoothstep(.02,.43,p.y);
   float d=distance(p,normalize(vec3(-.32,.194,-1.)));
   vec3 c=mix(light,sky,h)+vec3(1.,.64,.31)*exp(-10.*d)*mix(1.2,.21,night);
   c+=mix(vec3(3.,2.5,1.7),vec3(.87,1.,1.2),night)*(1.-smoothstep(.024,.026,d));
   c+=.032*sin(p.y*120.+sin(p.x*10.)+sin(p.y*67.))*h*(1.-h)*(1.-night);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`}
        />
      </mesh>
      <mesh geometry={land}>
        <meshBasicMaterial fog={false} vertexColors side={T.DoubleSide} />
      </mesh>
    </>
  );
}

// Small leaf sprays are oriented around each live branch, with a solid crown underneath.
export class Grove extends Model {
  sprays = new Model();
  uv: number[] = [];
  cluster(p: P, size: number, c: T.Color, pine: boolean, detail: number) {
    const r = this.rand;
    const n = detail > 1 ? 40 : detail ? 13 : 8;
    for (let j = 0; j < n; j++) {
      const a = tau * j * 0.382,
        d = size * (0.48 + 0.51 * r()),
        h = size * (r() - 0.42) * (pine ? 0.73 : 1.32);
      const x = p[0] + cos(a) * d,
        y = p[1] + h,
        z = p[2] + sin(a) * d,
        w = size * (0.36 + r() * 0.38);
      const b = a + r() * 1.83,
        shade = tint(c, (0.72 + r() * 0.87) * (1 + (0.65 * h) / size));
      this.sprays.grid(1, 1, (u, v) => {
        this.uv.push(u, v);
        const f = (u - 0.5) * w * 1.72,
          k = (v - 0.5) * w * (pine ? 0.78 : 1.31);
        return [
          [x + f * cos(b) + 0.28 * k * sin(b), y + k, z + f * sin(b) + 0.28 * k * cos(b)],
          shade,
          0.61 + v * 0.54,
        ];
      });
    }
  }
  leaves() {
    const g = this.sprays.build();
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
let twig: T.CanvasTexture;
function foliageMap() {
  if (twig) return twig;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!,
    r = random(917);
  for (let i = 0; i < 530; i++) {
    const a = r() * tau,
      d = 59 * r() ** 0.69;
    const f = 145 + Math.floor(r() * 110);
    ctx.fillStyle = 'rgb(' + [f, f, f].join(',') + ')';
    ctx.beginPath();
    ctx.ellipse(64 + cos(a) * d, 64 + sin(a) * d * 0.88, 2 + r() * 3, 1 + r() * 2, a + r(), 0, tau);
    ctx.fill();
  }
  twig = new T.CanvasTexture(c);
  return twig;
}
export function Leaves({ geo }: { geo: T.BufferGeometry }) {
  useGeometry(geo);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshLambertMaterial vertexColors map={foliageMap()} side={T.DoubleSide} alphaTest={0.42} />
    </mesh>
  );
}
export function tree(
  m: Model,
  x: number,
  y: number,
  z: number,
  h: number,
  color: string,
  detail = 1,
  pine = false,
) {
  const r = m.rand,
    tilt = (r() - 0.5) * h * 0.24;
  m.rod([x, y - 0.09, z], [x + tilt, y + h * 0.89, z], h * 0.037, '#443628', 0.008, 5);
  const n = detail ? 9 : 4;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + x,
      t = (k + 1) / n,
      w = h * (0.16 + r() * 0.22) * (1 - t * 0.86);
    const p: P = [x + tilt * t + cos(a) * w, y + h * (0.38 + t * 0.54), z + sin(a) * w];
    if (detail) m.rod([x + tilt * t, y + h * (0.21 + t * 0.5), z], p, h * 0.015, '#564030', 0.007, 4);
    const size = h * (pine ? 0.28 : 0.27 + r() * 0.09) * (1 - (pine ? 0.74 : 0.41) * t);
    const c = tint(color, (0.53 + t * 0.65) * (0.66 + r() * 0.58));
    if (m instanceof Grove) m.cluster(p, size, c, pine, detail);
    m.lump(p, [size * 0.63, size * (pine ? 0.27 : 0.46), size * 0.61], tint(c, 0.69), 0, 0.28, [0, a, 0]);
  }
}

export function Stream({
  center,
  width,
  from,
  to,
  y = 0,
  night = false,
  shallow = false,
}: {
  center: (z: number) => number;
  width: (z: number) => number;
  from: number;
  to: number;
  y?: number;
  night?: boolean;
  shallow?: boolean;
}) {
  const ref = useRef<T.ShaderMaterial>(null),
    reduce = useJourneyStore((s) => s.reducedMotion);
  const geo = useMemo(() => {
    const g = new T.PlaneGeometry(1, 1, 14, 176),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = from + (p.getY(i) + 0.5) * (to - from);
      p.setXYZ(i, center(z) + p.getX(i) * width(z) * 2, y, z);
    }
    g.computeVertexNormals();
    return g;
  }, [center, width, from, to, y]);
  const uniforms = useMemo(
    () => ({ time: { value: 0 }, night: { value: night ? 1 : 0 }, shallow: { value: shallow ? 1 : 0 } }),
    [night, shallow],
  );
  useFrame((_, dt) => {
    if (!reduce && ref.current) ref.current.uniforms.time.value += Math.min(0.05, dt);
  });
  useGeometry(geo);
  return (
    <mesh geometry={geo}>
      <shaderMaterial
        ref={ref}
        side={T.DoubleSide}
        uniforms={uniforms}
        transparent={shallow}
        depthWrite={!shallow}
        vertexShader={`varying vec3 p;varying float bank;void main(){p=position;bank=uv.x*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`}
        fragmentShader={`varying vec3 p;varying float bank;uniform float time,night,shallow;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
 void main(){
 vec2 q=p.xz*vec2(4.,12.)-vec2(0.,time*2.7);
 float ripple=noise(q+noise(q*.24)*2.)*.55+noise(q*1.91+time)*.3+.15*noise(q*.14-time);
 vec3 eye=normalize(cameraPosition-p);
 float facing=eye.y;
 float edge=abs(bank)+.36*(ripple-.5);
 float mirror=(1.-smoothstep(.04,.83,edge))*clamp(1.-facing+.75*(ripple-.5),0.,1.);
 vec3 deep=mix(vec3(.038,.077,.062),vec3(.009,.023,.052),night);
 vec3 sky=mix(vec3(.72,.78,.72),vec3(.18,.22,.36),night);
 vec3 c=mix(deep,sky,mirror*.39)+deep*(ripple-.38);
 float shine=exp(-abs(p.x+.5+ripple*.6)*1.35);
 c+=mix(vec3(1.,.69,.29),vec3(.12,.16,.2),shallow)*shine*(.046+smoothstep(.64,.84,ripple)*1.3);
 float ripple2=noise(q*vec2(.71,.33)+vec2(time*.31,ripple*1.81));
 float reeds=smoothstep(.21,.68,edge+(ripple2-.5)*.61);
 c=mix(c,deep*(.55+ripple2*.69),reeds*.61);
 vec3 normal=normalize(vec3(.24*(ripple2-.5),1.,.43*(ripple-.5)));
 vec3 ray=reflect(-eye,normal);
 float sun=pow(max(dot(ray,normalize(vec3(-.15,.37,-1.))),0.),180.);
 c+=sun*vec3(.98,.72,.36)*smoothstep(.37,.75,ripple2)*(1.-night);
 c+=smoothstep(.77,.96,ripple)*.51;
 float foam=smoothstep(.67,.78,edge)*smoothstep(.43,.9,ripple2*ripple);
 c+=vec3(.28,.29,.25)*foam;
 gl_FragColor=vec4(c,1.-shallow*(.44+facing*.21));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}
