import { Waterwheel } from './craft/BlenderDetails';
import { Dance } from './craft/Dance';
import * as T from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SeasonId, useJourneyStore } from '../../store/useJourneyStore';
import { getSoftSmokeTexture, getGlowOrbTexture } from '../../utils/proceduralTextures';
import { House, homes, river, bank, survey } from './craft/Homestead';
import { Horizon, Stream, tree, Grove, Leaves } from './craft/Land';
import { Model, Solid, Sun, noise, tint, P, sin, cos, tau, abs, useGeometry } from './craft/Model';

function fields(season: SeasonId, low: boolean) {
  const m = new Model(174),
    r = m.rand,
    foliage = new Grove();
  const autumn = season === 'autumn',
    winter = season === 'winter',
    spring = season === 'spring';
  const grass = winter ? '#a3b3bf' : autumn ? '#ba853c' : spring ? '#94a140' : '#60804b';
  const leaf = winter ? '#526276' : autumn ? '#a24e1b' : spring ? '#7b9b51' : '#345e48';
  m.grid(low ? 160 : 200, low ? 192 : 240, (u, v) => {
    const x = (u - 0.5) * 36,
      z = 14 - v * 48,
      { y, gap, contour, yard } = survey(x, z);
    const c = yard > 0.6 ? '#9c8568' : gap < 0.63 ? '#645444' : contour % 2.6 < 0.45 ? '#544c31' : grass;
    return [[x, y, z], c, 0.74 + noise(x * 1.2, z * 1.4) * 0.19 + r() * 0.12];
  });
  for (let i = 0; i < (low ? 570 : 940); i++) {
    const z = 10 - r() * 36,
      x = river(z) + (bank(z) + r() * 0.63 - 0.08) * (i % 2 ? 1 : -1);
    const { y, yard } = survey(x, z);
    if (yard > 0.82) continue;
    const w = 0.06 + r() ** 2 * 0.39;
    m.lump(
      [x, y - 0.035, z],
      [w, w * 0.69, w * 1.25],
      tint(winter ? '#89939b' : '#797265', 0.41 + r() * 0.83),
      z > 1 && !low ? 1 : 0,
      0.23,
      [0, r(), 0],
    );
  }
  // The retaining walls meet the yard itself, including the outer corner over the bank.
  homes.forEach(({ x, y, z, w, a }) => {
    for (let k = 0; k < 13; k++)
      for (let row = 0; row < 3; row++) {
        const u = (k - 6) * (((w + 0.1) * 2) / 13),
          v = 2.28;
        const xx = x + cos(a) * u + sin(a) * v,
          zz = z - sin(a) * u + cos(a) * v;
        m.box(
          [xx, y - 0.049 - row * 0.137, zz],
          [((w + 0.08) * 2) / 13, 0.131, 0.213],
          tint('#867b68', 0.72 + r() * 0.43),
          [0, a, 0],
        );
      }
  });
  for (let j = 0; j < (low ? 220 : 375); j++) {
    const x = (r() - 0.5) * 33,
      z = 7 - r() * 37,
      { y, yard, gap } = survey(x, z);
    if (gap < 1.2 || yard > 0.1 || (z > -9 && abs(x) < 5.5)) continue;
    const pine = r() < 0.53;
    tree(
      foliage,
      x,
      y,
      z,
      0.67 + r() * 3,
      pine ? (winter ? '#34434f' : '#274539') : autumn && r() < 0.6 ? '#696932' : leaf,
      z < -7 || low ? 0 : 1,
      pine,
    );
  }
  for (const [x, z, h] of [
    [-5.8, -1.7, 4.35],
    [5.85, 0.3, 3.38],
    [-2.5, -3.4, 2.81],
    [2, -5.4, 2.38],
    [7, -7, 4.6],
    [-6.35, 4, 3.57],
  ]) {
    tree(foliage, x, survey(x, z).y, z, h, leaf, low ? 1 : 2);
  }
  const crops = new Model(88),
    bend: number[] = [];
  // Rows follow the bank with unplanted access strips between plots.
  for (let row = 0; row < (low ? 23 : 35); row++)
    for (const sign of [-1, 1]) {
      const d = 0.68 + row * (low ? 0.28 : 0.19);
      if (row % 9 === 0) continue;
      for (let z = 9; z > -14; z -= z < 0 ? 0.26 : low ? 0.185 : 0.135) {
        const x = river(z) + sign * (bank(z) + d + 0.074 * r()),
          { y, yard } = survey(x, z);
        if (yard > 0.1 || abs(z - 3.21) < 0.19) continue;
        const first = crops.xyz.length;
        const height = (winter ? 0.116 : 0.32) * (0.71 + 0.54 * r()),
          base = y - 0.095;
        const seed = tint(autumn ? '#ffcd62' : spring ? '#ffe35a' : '#f5eacf', 0.64 + r() * 0.57);
        const close = z > 2 && !low;
        for (let j = 0; j < (close ? 8 : low && z > 2 ? 5 : 3); j++) {
          const a = tau * r(),
            xx = x + 0.12 * cos(a),
            zz = z + 0.12 * sin(a);
          crops.tri(
            [x - 0.029, base, z],
            [x + 0.034, base, z + 0.034],
            [xx, base + height * (0.73 + r() * 0.5), zz],
            tint(grass, 0.77 + r() * 0.65),
          );
        }
        if (winter) {
          while (bend.length < crops.xyz.length / 3) bend.push(0);
          continue;
        }
        const t = base + height * 1.19;
        if (autumn) {
          crops.tri([x - 0.013, base, z], [x + 0.015, base, z], [x + 0.05, t, z], seed);
          crops.tri(
            [x + 0.041, t - 0.014, z],
            [x + 0.058, t + 0.008, z],
            [x + 0.166, t - 0.073, z + 0.048],
            seed,
          );
          if (close && r() > 0.42)
            for (let k = 0; k < 6; k++) {
              const u = k / 6;
              crops.tri(
                [x + 0.04 + u * 0.12, t - u * u * 0.07, z],
                [x + 0.07 + u * 0.12, t - 0.024 - u * u * 0.07, z],
                [x + 0.061 + u * 0.12, t - 0.065 - u * u * 0.07, z + 0.02],
                seed,
              );
            }
        } else if (spring || r() < 0.32) {
          crops.tri([x - 0.014, base, z], [x + 0.014, base, z], [x + 0.032, t, z], '#5b7739');
          if (close) {
            for (let k = 0; k < 5; k++) {
              const a = 1.2566 * k;
              crops.lump(
                [x + 0.032 + 0.032 * cos(a), t - 0.024 + 0.011 * sin(k * 2), z + 0.037 * sin(a)],
                [0.034, 0.016, 0.029],
                seed,
                0,
                0.16,
              );
            }
            crops.lump([x + 0.032, t - 0.015, z], [0.023, 0.02, 0.023], '#df922c');
          } else crops.lump([x + 0.032, t - 0.028, z], [0.053, 0.045, 0.061], seed, 0, 0.36);
        }
        for (let k = first + 1; k < crops.xyz.length; k += 3)
          bend.push(Math.max(0, crops.xyz[k] - base) ** 2);
      }
    }
  const geo = crops.build();
  geo.setAttribute('bend', new T.Float32BufferAttribute(bend, 1));
  return [m.build(), foliage.build(), foliage.leaves(), geo];
}
function CropRows({ geo }: { geo: T.BufferGeometry }) {
  useGeometry(geo);
  const reduced = useJourneyStore((s) => s.reducedMotion);
  const clock = useMemo(() => ({ value: 0 }), []);
  useFrame((_, dt) => {
    if (!reduced) clock.value += Math.min(0.05, dt);
  });
  return (
    <mesh geometry={geo} receiveShadow castShadow>
      <meshStandardMaterial
        vertexColors
        side={T.DoubleSide}
        roughness={0.88}
        onBeforeCompile={(shader) => {
          shader.uniforms.wind = clock;
          shader.vertexShader =
            'attribute float bend;uniform float wind;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
      float gust=sin(position.x*2.1+position.z*.75-wind*1.83)+.38*sin(position.z*3.8-wind*2.5);
      transformed.x+=bend*.28*gust;
      transformed.y-=bend*.026*gust*gust;`,
            );
        }}
      />
    </mesh>
  );
}
function Weather({ season }: { season: SeasonId }) {
  const smoke = useRef<T.Points>(null),
    dust = useRef<T.Points>(null);
  const reduced = useJourneyStore((s) => s.reducedMotion);
  const clouds = useMemo(() => new T.BufferAttribute(new Float32Array(48 * 3), 3), []);
  const motes = useMemo(() => new T.BufferAttribute(new Float32Array(184 * 3), 3), []);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (!reduced) time.current += Math.min(0.06, dt);
    const t = time.current;
    homes.forEach(({ x, y, z, h, a, w }, i) => {
      const dx = (i % 2 ? 1 : -1) * w * 0.57;
      for (let k = 0; k < 12; k++) {
        const u = (k / 12 + t * 0.105) % 1;
        clouds.setXYZ(
          i * 12 + k,
          x + dx * cos(a) - 0.45 * sin(a) + u * u * 0.68 + sin(11 * u + t) * 0.057,
          y + h + 1.38 + u * 1.62,
          z - 0.45 * cos(a) - dx * sin(a),
        );
      }
    });
    for (let i = 0; i < motes.count; i++) {
      const height =
        season === 'summer' ? 1.25 + sin(i + t) * 0.56 : (((i * 3.13 + 80 - t * 0.46) % 8) + 8) % 8;
      motes.setXYZ(i, sin(i * 381) * 8 + 0.45 * sin(i + t), height, cos(i * 63) * 9);
    }
    clouds.needsUpdate = motes.needsUpdate = true;
  });
  return (
    <>
      <points ref={smoke} frustumCulled={false}>
        <bufferGeometry>
          <primitive object={clouds} attach="attributes-position" />
        </bufferGeometry>
        <pointsMaterial
          transparent
          opacity={0.104}
          depthWrite={false}
          map={getSoftSmokeTexture()}
          size={0.94}
          color="#d0ccbd"
        />
      </points>
      <points ref={dust} frustumCulled={false}>
        <bufferGeometry>
          <primitive object={motes} attach="attributes-position" />
        </bufferGeometry>
        <pointsMaterial
          transparent
          opacity={season === 'summer' ? 0.97 : 0.62}
          depthWrite={false}
          map={getGlowOrbTexture()}
          size={season === 'summer' ? 0.19 : 0.084}
          color={season === 'winter' ? '#ffffff' : '#ffd785'}
        />
      </points>
    </>
  );
}
export function Scene06HumanLonghui() {
  const season = useJourneyStore((s) => s.season),
    low = useJourneyStore((s) => s.quality !== 'high');
  const [ground, plants, leaves, crops] = useMemo(() => fields(season, low), [season, low]);
  const winter = season === 'winter';
  return (
    <>
      <Horizon key={'sky-' + season} night={winter} cool={season === 'spring' || season === 'summer'} />
      <hemisphereLight
        intensity={winter ? 0.56 : 0.82}
        color={winter ? '#98bcef' : '#ddefff'}
        groundColor="#ac8961"
      />
      <Sun
        key={season}
        at={[-9, 9, 3]}
        intensity={winter ? 0.89 : season === 'spring' ? 2.32 : 2.84}
        color={winter ? '#9ec9ff' : season === 'autumn' ? '#ffdfac' : '#fff3dc'}
      />
      <Solid geo={ground} />
      <Solid geo={plants} />
      <CropRows geo={crops} />
      <Leaves geo={leaves} />
      <Stream key={winter ? 'night' : 'day'} center={river} width={bank} from={-33} to={14} night={winter} />
      {homes.map((_, i) => (
        <House key={i} index={i} season={season} />
      ))}
      {winter ? <Dance /> : <Waterwheel />}
      <Weather season={season} />
    </>
  );
}
