import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { SceneId } from '../../data/types';
import { useMobileViewport } from '../../hooks/useMobileViewport';
import { useJourneyStore } from '../../store/useJourneyStore';
import { getSoftSmokeTexture } from '../../utils/proceduralTextures';
import { Model, Sun, Solid, P, sin, cos, abs, fbm, noise, tint, blend, ease } from './craft/Model';
import { Grove, Outcrop, Horizon, Stream, Leaves, tree } from './craft/Land';
interface PeakPinDef {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  lift?: number;
  targetScene: SceneId;
}

const PEAK_PIN_DEFS: PeakPinDef[] = [
  {
    id: 'pin-huayao',
    label: '虎形山 · 花瑶云寨',
    sub: '1,380m · 挑花与崇木凼古树',
    x: -7.4,
    z: -6.8,
    lift: 0.95,
    targetScene: 'huayao-mountain',
  },
  {
    id: 'pin-baimashan',
    label: '白马山 · 顶心堂',
    sub: '1,781m · 湘中第一峰',
    x: -2.4,
    z: -12.6,
    lift: 1.05,
    targetScene: 'valley-echo',
  },
  {
    id: 'pin-weiyuan',
    label: '司门前 · 魏源故居',
    sub: '学堂湾 · 海国图志',
    x: 6.2,
    z: -8.6,
    lift: 0.85,
    targetScene: 'weiyuan-world',
  },
  {
    id: 'pin-tantou',
    label: '滩头古镇',
    sub: '资水畔 · 年画与古纸',
    x: 4.8,
    z: -0.6,
    lift: 0.95,
    targetScene: 'tantou-paper-fire',
  },
  {
    id: 'pin-human',
    label: '桃花坪 · 人间隆回',
    sub: '四季风物与时空地图',
    x: 0.8,
    z: 2.6,
    lift: 1.05,
    targetScene: 'human-longhui',
  },
];

const center = (z: number) => 2.27 * sin(z * 0.35 - 0.18) + 0.91 * cos(z * 0.63) - 0.93;
const width = (z: number) => 1.05 + 0.27 * cos(z * 0.61) + 0.16 * noise(z, 0);
function altitude(x: number, z: number) {
  const distance = abs(x - center(z)) - width(z);
  const g = fbm(x * 0.28, z * 0.27);
  const ridge = abs(fbm(x * 0.23 + 0.25 * g, z * 0.33));
  const fold = sin(z * 0.97 + 0.38 * x + g * 0.64);
  const hills = 1.26 + 0.27 * distance + 1.06 * g + 0.68 * fold - 0.51 * ridge;
  const spur = (a: number, b: number, h: number, w: number, d: number) =>
    h * Math.exp(-(((x - a) / w) ** 2 + ((z - b) / d) ** 2));
  const peaks =
    spur(-8, -6, 3.93, 3.4, 4.8) +
    spur(-3, -13, 5.42, 3.71, 3.8) +
    spur(8, -11, 4.98, 5, 4) +
    spur(7.6, 2, 2.4, 2.9, 5.4) +
    spur(-7, 7, 2.54, 3.6, 5);
  return (
    -0.36 +
    0.56 * ease((distance + 0.52) / 0.95) +
    ease((distance + 0.25 * fbm(x * 0.71, z * 0.69) + 0.29 * noise(x * 1.2, z * 1.64)) / 4.76) *
      Math.max(0.16, hills + peaks) +
    0.14 * g +
    0.12 * noise(x * 4, z * 4) +
    0.21 * noise(x * 1.6 + z * 0.4, z * 2)
  );
}
function valley(low: boolean) {
  const m = new Model(981),
    woods = new Grove(),
    r = m.rand;
  m.grid(low ? 156 : 270, low ? 169 : 286, (u, v) => {
    const x = (u - 0.5) * 52,
      z = 15 - v * 49,
      y = altitude(x, z);
    const slope = Math.hypot(altitude(x + 0.15, z) - y, altitude(x, z + 0.15) - y) / 0.15;
    const c = blend('#274533', '#64634e', (slope - 0.58) * 0.91);
    return [
      [x, y, z],
      blend(c, '#c6a05d', Math.max(0, 0.19 + noise(x * 0.69, z * 0.64) * 0.28)),
      0.63 + 0.21 * noise(x * 2, z * 2) + r() * 0.21,
    ];
  });
  for (let i = 0; i < (low ? 2540 : 6150); i++) {
    const x = (r() - 0.5) * 32,
      z = 10.7 - r() * 33,
      y = altitude(x, z);
    if (
      y < 0.13 ||
      y > 6.6 ||
      noise(x * 0.37, z * 0.28) < -0.49 ||
      abs(altitude(x + 0.17, z) - y) > 0.28 ||
      abs(x - center(z)) < width(z) + 0.38
    )
      continue;
    const h = (0.39 + r() * 0.85) * (z > 4 ? 1.27 : 0.87),
      pine = r() < 0.72;
    const c = pine ? '#1f3e33' : r() < 0.51 ? '#516333' : '#8b7938';
    if (z < 0.8 || abs(x) > 10 || low || i > 1600) {
      const size = h * 0.52;
      woods.cluster([x, y + h * 0.29, z], size, tint(c, 0.52 + r() * 0.86), false, 0);
      woods.lump(
        [x, y + 0.061, z],
        [size * 0.66, 0.24 * h, size * 0.66],
        tint(c, 0.45 + r() * 0.56),
        0,
        0.32,
      );
    } else tree(woods, x, y - 0.1, z, h, c, z > 6 && abs(x) < 6 ? 1 : 0, pine);
  }
  for (const [x, z, h] of [
    [-4.64, 7.85, 2.4],
    [3.62, 6.5, 2.15],
    [-3.63, 4.6, 1.53],
    [4.34, 3.94, 1.8],
  ]) {
    tree(woods, x, altitude(x, z) - 0.09, z, h, '#294537', 2, true);
  }
  for (let i = 0; i < 550; i++) {
    const z = 12 - r() * 33,
      x = center(z) + (width(z) + 0.32 * r()) * (i % 2 ? 1 : -1),
      y = altitude(x, z),
      size = 0.053 + r() ** 3 * 0.295;
    m.lump([x, y - 0.041, z], [size, size * 0.54, size * 0.88], tint('#796f5b', 0.44 + r() * 0.74));
  }
  // Small hamlets on the low benches give the aerial view a human scale.
  const lamps = new Model();
  for (const z0 of [-12.8, -6.74, -2.5]) {
    for (let k = 0; k < 7; k++) {
      const z = z0 + k * 0.38,
        x = center(z) + (width(z) + 0.56 + (k % 2) * 0.4) * (z0 === -6.74 ? -1 : 1);
      const y = altitude(x, z);
      if (y > 0.75) continue;
      m.box([x, y - 0.09, z], [0.46, 0.53, 0.286], '#b0a389');
      for (const s of [-1, 1])
        m.box([x, y + 0.21, z + 0.085 * s], [0.54, 0.03, 0.221], '#383c37', [s * 0.51, 0, 0]);
      for (const s of [-1, 1])
        lamps.box([x + s * 0.117, y + 0.09, z + 0.148], [0.071, 0.065, 0.011], tint('#ffb35e', 1.84));
    }
  }
  // A low stone arch follows the width of this reach, with individual voussoirs.
  const reach = 0.67,
    cx = center(reach),
    span = width(reach) + 0.49;
  const deckY = (u: number) => 0.87 - 0.45 * u * u;
  for (let j = 0; j < 28; j++) {
    const u = (j + 0.5) / 14 - 1,
      x = cx + u * span;
    const soffit = 0.65 * Math.sqrt(1 - u * u) - 0.13;
    const top = deckY(u);
    m.box(
      [x, (top + soffit) / 2, reach],
      [span / 14 + 0.006, top - soffit, 0.52],
      tint('#938778', 0.61 + r() * 0.38),
    );
    m.box([x, top + 0.014, reach], [span / 14 - 0.002, 0.066, 0.59], '#a69a83', [
      0,
      0,
      (-0.9 * u) / span,
    ]);
    for (const sign of [-1, 1]) {
      const z = reach + 0.269 * sign;
      m.box([x, soffit + 0.059, z], [span / 14, 0.109, 0.064], tint('#b4a587', 0.65 + r() * 0.45), [
        0,
        0,
        -u * 0.53,
      ]);
      if (j % 4 === 0) {
        const v = j / 14 - 1;
        m.rod(
          [cx + span * v, deckY(v) - 0.081, z],
          [cx + span * v, deckY(v) + 0.22, z],
          0.031,
          '#8a8374',
        );
      }
      m.beam(
        [x - span / 28, deckY(u - 1 / 28) + 0.18, z],
        [x + span / 28, deckY(u + 1 / 28) + 0.18, z],
        0.04,
        0.045,
        '#97886e',
      );
    }
  }
  for (const sign of [-1, 1]) {
    const x = cx + sign * span;
    m.box([x, 0.085, reach], [0.26, 0.737, 0.69], '#807866');
    for (let j = 1; j < 6; j++) {
      const xx = x + sign * j * 0.16;
      const y = Math.max(0.43 - j * 0.051, altitude(xx, reach) + 0.035);
      m.box([xx, y - 0.122, reach], [0.17, 0.24, 0.6], '#998f7c');
    }
  }
  return [m.build(), woods.build(), woods.leaves(), lamps.build()];
}
export function Scene01CloudLonghui() {
  const { isMobile } = useMobileViewport();
  const low = useJourneyStore((s) => s.quality !== 'high'),
    reduce = useJourneyStore((s) => s.reducedMotion);
  const hasEnteredWorld = useJourneyStore((s) => s.hasEnteredWorld),
    setActiveScene = useJourneyStore((s) => s.setActiveScene);
  const [land, trees, leaf, lamps] = useMemo(() => valley(low), [low]);
  const peakPins = useMemo(
    () =>
      PEAK_PIN_DEFS.map((pin) => {
        let { x, z } = pin;
        for (let i = -6; i <= 6; i++)
          for (let j = -6; j <= 6; j++) {
            const a = pin.x + i * 0.18,
              b = pin.z + j * 0.18;
            if (altitude(a, b) > altitude(x, z)) {
              x = a;
              z = b;
            }
          }
        return { ...pin, pos: [x, altitude(x, z) + 1.15, z] as P };
      }),
    [],
  );
  const mist = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (mist.current && !reduce) mist.current.position.x = sin(clock.elapsedTime * 0.073) * 1.16;
  });
  return (
    <group>
      <Horizon high={2.42} cool />
      <Sun span={21} at={[-12, 9, -7]} intensity={3.15} />
      <hemisphereLight intensity={0.84} color="#e3f3ff" groundColor="#a9946b" />
      <Outcrop geo={land} />
      <Solid geo={trees} />
      <Leaves geo={leaf} />
      <Solid geo={lamps} lit={false} shadow={false} />
      <Stream center={center} width={width} from={-34} to={15} />
      <group ref={mist}>
        {Array.from({ length: 18 }, (_, i) => (
          <sprite
            key={i}
            position={[sin(i * 2.38) * 11, 1.4 + cos(i) * 1.06, -3 - i * 1.12]}
            scale={[12 + (i % 4), 2 + (i % 3), 1]}
          >
            <spriteMaterial
              transparent
              map={getSoftSmokeTexture()}
              opacity={0.21}
              color="#e5ded0"
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>
      {/* 5 处精准贴合山峰之巅的可点击文化路标（手机端改由底部横滑胶囊导览，消除窄屏碰撞遮挡） */}
      {hasEnteredWorld &&
        !isMobile &&
        peakPins.map((pin) => (
          <group key={pin.id} position={pin.pos}>
            <mesh position={[0, -0.58, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 1.15, 6]} />
              <meshBasicMaterial color="#E9E1D0" transparent opacity={0.5} />
            </mesh>
            <mesh>
              <octahedronGeometry args={[0.11, 0]} />
              <meshBasicMaterial color="#F2C879" />
            </mesh>
            <Html distanceFactor={15} position={[0, 0.36, 0]} center>
              <button
                type="button"
                aria-label={`进入${pin.label}（${pin.sub}）`}
                onClick={() => setActiveScene(pin.targetScene)}
                className="group"
                style={{
                  background: 'rgba(13, 18, 20, 0.9)',
                  border: '1px solid rgba(233, 225, 208, 0.36)',
                  color: '#E9E1D0',
                  padding: '5px 10px',
                  cursor: 'pointer',
                  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
                  whiteSpace: 'nowrap',
                  textAlign: 'left',
                  transition: 'all 0.25s ease',
                  fontFamily: 'var(--font-serif-cn)',
                }}
              >
                <div style={{ fontSize: 12, letterSpacing: '0.12em', fontWeight: 600 }}>{pin.label}</div>
                <div style={{ fontSize: 10, color: '#E5BE7D', opacity: 0.92 }}>{pin.sub}</div>
              </button>
            </Html>
          </group>
        ))}
    </group>
  );
}
