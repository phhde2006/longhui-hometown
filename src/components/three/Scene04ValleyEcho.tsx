import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { soundEngine } from '../../audio/SoundEngine';
import { getGlowOrbTexture, getSoftSmokeTexture } from '../../utils/proceduralTextures';
import { useJourneyStore } from '../../store/useJourneyStore';
import { Model, Solid, Sun, P, tint, sin, cos, abs, fbm, noise, ease, useGeometry } from './craft/Model';
import { Stream, Outcrop, Grove, tree, Leaves, Horizon } from './craft/Land';

const course = (z: number) => 0.87 * sin(0.47 * z) + 0.32 * cos(z * 0.91);
const banks = (z: number) => 2.41 + 0.34 * sin(0.52 * z);
function cliff(x: number, z: number) {
  const d = abs(x - course(z)) - banks(z);
  const steps = d + fbm(x * 0.39, z * 0.35) * 0.64;
  const rise = ease((steps - 1.03) / 3.93);
  return (
    -0.38 +
    0.82 * ease((d + 0.64) / 1.29) +
    0.18 * fbm(x * 1.34, z * 1.36) +
    rise * (6.8 + 1.7 * fbm(x * 0.53, z * 0.27) + 1.13 * noise(x + z * 0.48, z)) +
    ease((steps - 0.68) / 0.59) * 1.16 +
    ease((-z - 10) / 3.2) * (2.6 + 0.65 * fbm(x * 0.83, z * 0.53))
  );
}
function ravine(low: boolean) {
  const m = new Model(511),
    grove = new Grove(),
    r = m.rand;
  m.grid(low ? 144 : 221, low ? 167 : 274, (u, v) => {
    const x = (u - 0.5) * 24,
      z = 17 - v * 41,
      y = cliff(x, z);
    const c = y < 0 ? '#697361' : noise(x * 2, z) > 0.09 ? '#465534' : '#5f655b';
    return [[x, y, z], c, 0.44 + 0.24 * r() + 0.35 * noise(x, z)];
  });
  for (let i = 0; i < (low ? 840 : 1700); i++) {
    const z = r() * 29 - 16,
      d = r() ** 1.6 * 4.62 - 1.2;
    const x = course(z) + (banks(z) + d) * (i % 2 ? 1 : -1),
      y = cliff(x, z);
    const w = 0.064 + r() ** 3 * (d > 0.3 ? 1.11 : 0.54);
    m.lump(
      [x, y - 0.077, z],
      [w, w * (0.51 + r() * 0.36), w * 0.85],
      tint('#635f56', 0.49 + r() * 0.56),
      z > 0 && w > 0.16 ? 1 : 0,
      0.32,
      [0.12, r() * 2, 0.081],
    );
    if (y > 0.05 && w > 0.19) {
      m.lump(
        [x, y + w * 0.41, z],
        [w * 0.92, w * 0.34, w * 0.74],
        tint('#53603c', r() * 0.69 + 0.32),
        z > 0 ? 1 : 0,
        0.17,
      );
      for (let j = 0; j < 16; j++) {
        const a = j * 2.4;
        const tip: P = [x + cos(a) * w * 0.63, y + w * 0.94 + r() * 0.19, z + sin(a) * w * 0.54];
        grove.tri(
          [x, y + w * 0.52, z],
          [x + 0.069, y + w * 0.55, z - 0.04],
          tip,
          tint('#71944c', 0.41 + r() * 0.64),
        );
      }
    }
  }
  for (let j = 0; j < (low ? 145 : 314); j++) {
    const x = (r() - 0.5) * 21,
      z = r() * 32 - 21,
      y = cliff(x, z);
    if (y < 0.39 || abs(x) < 2.5 || (z > 3 && abs(x) < 4.3)) continue;
    tree(
      grove,
      x,
      y - 0.24,
      z,
      1.1 + r() * 3.41,
      r() < 0.35 ? '#586e37' : '#234739',
      z > 0 && y < 3 ? 2 : 0,
      z < 0 && r() < 0.41,
    );
  }
  for (const s of [-1, 1]) {
    const x = s * 3.6,
      z = s > 0 ? 1.6 : -2.4;
    tree(grove, x, cliff(x, z) - 0.22, z, 4.83, '#3d5f3c', low ? 1 : 2);
  }
  const cascade = new Model();
  for (let i = 0; i < 65; i++) {
    const x = -0.24 + r() * 1.58,
      h = cliff(x, -13.32) + 0.06,
      w = 0.014 + r() * 0.055;
    cascade.grid(1, 20, (u, v) => [
      [
        x + (u - 0.5) * w + 0.126 * sin(v * 2 + i),
        h * (1 - v * v) - 0.075,
        -13.32 + v * (3.45 + 0.24 * sin(i)),
      ],
      tint('#c2e5df', 0.69 + r() * 0.32),
    ]);
  }
  return [m.build(), grove.build(), grove.leaves(), cascade.build()];
}
function Echo() {
  const reduced = useJourneyStore((s) => s.reducedMotion);
  const spectrum = useMemo(() => {
    const geometry = new T.BufferGeometry(),
      count = 420;
    for (const attr of ['position', 'color'])
      geometry.setAttribute(attr, new T.Float32BufferAttribute(new Float32Array(count * 3), 3));
    return { geometry, count, history: new Float32Array(96) };
  }, []);
  useGeometry(spectrum.geometry);
  const time = useRef(0),
    tick = useRef(0),
    group = useRef<T.Group>(null);
  useFrame((_, dt) => {
    if (!reduced) time.current += Math.min(0.06, dt);
    const { geometry, count, history } = spectrum,
      t = time.current;
    const bins = soundEngine.getFrequencyData();
    const p = geometry.attributes.position,
      c = geometry.attributes.color;
    tick.current += dt;
    if (tick.current >= 0.025) {
      history.copyWithin(1, 0, 95);
      history[0] = soundEngine.getAverageEnergy();
      tick.current %= 0.025;
    }
    for (let i = 0; i < count; i++) {
      const u = i / count,
        z = 7.6 - u * 17.38,
        a = 1.72 * z + t * 2.31;
      const amp = history[Math.floor((1 - u) * 94)],
        f = (bins[Math.floor((0.27 + 0.22 * cos(i * 0.09)) * bins.length)] || 0) / 255;
      const x = course(z) + (1.33 + 0.42 * amp) * sin(z * 1.1 + 0.54 * sin(a)) + 0.076 * sin(i * 17);
      p.setXYZ(
        i,
        x,
        0.09 + (0.13 + 0.9 * amp + 0.31 * f) * (0.53 + 0.47 * sin(a)) + 0.12 * f * cos(i * 0.91),
        z,
      );
      c.setXYZ(i, 0.42 + amp * 2 + f, 0.71 + amp * 1.68, 0.43 + 0.26 * cos(a));
    }
    p.needsUpdate = c.needsUpdate = true;
    if (group.current) group.current.position.x = 0.21 * sin(t * 0.74);
  });
  return (
    <>
      <points name="沿溪声纹" geometry={spectrum.geometry} frustumCulled={false}>
        <pointsMaterial
          map={getGlowOrbTexture()}
          transparent
          vertexColors
          size={0.117}
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </points>
      <group ref={group}>
        {Array.from({ length: 14 }, (_, i) => (
          <sprite
            key={i}
            position={[sin(i * 2) * 1.24, 0.31 + 0.28 * sin(i * 71), -9.9 + 0.29 * i]}
            scale={[2.8, 1.6, 1]}
          >
            <spriteMaterial
              transparent
              map={getSoftSmokeTexture()}
              opacity={0.19}
              color="#badfd5"
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>
    </>
  );
}
export function Scene04ValleyEcho() {
  const low = useJourneyStore((s) => s.quality !== 'high');
  const [land, wood, leaves, water] = useMemo(() => ravine(low), [low]);
  useGeometry(water);
  const reduced = useJourneyStore((s) => s.reducedMotion);
  const flow = useMemo(() => ({ time: { value: 0 } }), []);
  useFrame((_, dt) => {
    if (!reduced) flow.time.value += Math.min(0.06, dt);
  });
  return (
    <>
      <Horizon cool high={4} />
      <hemisphereLight color="#bbe4ed" groundColor="#48624a" intensity={1.12} />
      <Sun at={[-6, 16, -9]} span={18} intensity={3.47} color="#fff7ce" />
      <Outcrop geo={land} />
      <Solid geo={wood} />
      <Leaves geo={leaves} />
      <Stream center={course} width={banks} from={-13} to={17} shallow />
      <mesh geometry={water}>
        <shaderMaterial
          side={T.DoubleSide}
          transparent
          depthWrite={false}
          uniforms={flow}
          vertexShader={`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`}
          fragmentShader={`varying vec3 p;uniform float time;void main(){
            float strand=sin(p.x*89.+.6*sin(p.y*8.+time*7.));
            float ribbon=sin(15.*sqrt(max(.01,4.-p.y))-time*12.+p.x*7.+strand*1.4);
            float foam=1.-smoothstep(.0,.48,p.y);
            gl_FragColor=vec4(vec3(.69,.89,.87)+foam*.19,.32+.15*ribbon+.12*strand+foam*.24);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
      <Echo />
    </>
  );
}
