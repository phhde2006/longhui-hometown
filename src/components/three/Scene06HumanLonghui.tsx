import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SeasonId, useJourneyStore } from '../../store/useJourneyStore';
import { waterRippleFragmentShader, waterRippleVertexShader } from '../../shaders/waterRippleShader';
import {
  distantRidgeFragmentShader,
  distantRidgeVertexShader,
} from '../../shaders/cloudMistShader';
import {
  foliageCardFragmentShader,
  foliageCardVertexShader,
} from '../../shaders/foliageCardShader';
import {
  createCrossedCardGeometry,
  getBambooTrayTexture,
  getCarvedWindowTexture,
  getGlowOrbTexture,
  getQingwaRoofTextures,
  getSoftSmokeTexture,
  getSparkStreakTexture,
  getTimberWallTextures,
} from '../../utils/proceduralTextures';

/**
 * 路线 A+C 独立引擎：SCENE 06「人间隆回 · 实时三维四季农耕造境版」
 * - 彻底摒弃圆锥与十二面体积木，全部植被升级为 Banana 3 抠底交叉立体生态面片：
 *   · 村树：阔叶古树 + 高山古松（随四季自动转绿/入秋金枫/冬覆薄霜）
 *   · 梯田特产花海：春油菜花海 / 夏小沙江双色金银花藤 / 秋垂头金稻浪+火红辣椒丛 / 冬霜覆禾茬
 * - 湘中青瓦木构穿斗民居升级真实 PBR 瓦楞凹凸、老杉木穿斗壁板、雕花木格暖窗与高清颗粒竹匾
 * - 全部粒子升级柔边羽化（自然袅袅炊烟、夏夜流萤柔光、冬夜七江炭花舞璀璨星芒火雨 + 真实菲涅尔资水倒影）
 */

interface SeasonVisualConfig {
  terraceLow: string;
  terraceMid: string;
  terraceHigh: string;
  ridgeLine: string;
  sunColor: string;
  ambientColor: string;
  fogTint: string;
  hearthLight: string;
  roofFrost: number;
  treeTint: [number, number, number];
  waterDeep: string;
  waterReflect: string;
}

const SEASON_VISUAL: Record<SeasonId, SeasonVisualConfig> = {
  spring: {
    terraceLow: '#233b2a',
    terraceMid: '#4c7545',
    terraceHigh: '#9ba348',
    ridgeLine: '#2d4b34',
    sunColor: '#efe7bc',
    ambientColor: '#486352',
    fogTint: '#1b2622',
    hearthLight: '#f5cb82',
    roofFrost: 0,
    treeTint: [0.95, 1.08, 0.86],
    waterDeep: '#17322e',
    waterReflect: '#e8e2b5',
  },
  summer: {
    terraceLow: '#193524',
    terraceMid: '#2f613d',
    terraceHigh: '#598755',
    ridgeLine: '#21452d',
    sunColor: '#f8e9ac',
    ambientColor: '#3c5e48',
    fogTint: '#17231e',
    hearthLight: '#f8d488',
    roofFrost: 0,
    treeTint: [0.84, 1.04, 0.84],
    waterDeep: '#132f2c',
    waterReflect: '#f2e09d',
  },
  autumn: {
    terraceLow: '#31261a',
    terraceMid: '#7d5b27',
    terraceHigh: '#c4963b',
    ridgeLine: '#4a361e',
    sunColor: '#f6c373',
    ambientColor: '#5c4734',
    fogTint: '#211913',
    hearthLight: '#ffbb63',
    roofFrost: 0,
    treeTint: [1.18, 0.84, 0.52], // 秋枫暖金叶色
    waterDeep: '#202624',
    waterReflect: '#f2be6b',
  },
  winter: {
    terraceLow: '#171c22',
    terraceMid: '#2d3540',
    terraceHigh: '#6a7582',
    ridgeLine: '#84909c',
    sunColor: '#e89d65',
    ambientColor: '#363f4c',
    fogTint: '#13161b',
    hearthLight: '#ff8a42',
    roofFrost: 0.62,
    treeTint: [0.74, 0.82, 0.92],
    waterDeep: '#111921',
    waterReflect: '#ff9647', // 映照冬夜七江炭花舞漫天火光
  },
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function riverXAtZ(z: number): number {
  return Math.sin(z * 0.16 + 0.3) * 2.1 - 0.35;
}

function sampleTerraceHeight(x: number, z: number): {
  y: number;
  riverDist: number;
  terraceStep: number;
} {
  const rx = riverXAtZ(z);
  const riverDist = Math.abs(x - rx);

  const bankRise = Math.max(0, (riverDist - 2.15) * 0.26);
  const backRise = Math.max(0, (-z - 1.5) * 0.17);
  const organic =
    Math.sin(x * 0.24 + z * 0.18) * 0.45 + Math.cos(x * 0.15 - z * 0.22) * 0.38;

  const raw = Math.max(0, bankRise + backRise + organic * 0.45);
  const stepSize = 0.44;
  const k = raw / stepSize;
  const fk = Math.floor(k);
  const frac = k - fk;
  const smoothStep = frac < 0.72 ? frac * 0.18 : 0.13 + ((frac - 0.72) / 0.28) * 0.87;
  const terraced = (fk + smoothStep) * stepSize;

  // 河谷中心平整低洼供水面流淌，坡脚平滑过渡避免低模锯齿
  const riverMask = Math.min(1, Math.max(0, (riverDist - 1.35) / 2.2));
  const smoothRiverMask = riverMask * riverMask * (3 - 2 * riverMask);
  const y = -0.34 + terraced * smoothRiverMask - (1 - smoothRiverMask) * 0.2;

  return { y, riverDist, terraceStep: frac * smoothRiverMask };
}

function createTerracedValleyGeometry(segsX: number, segsZ: number): THREE.BufferGeometry {
  const w = 34;
  const d = 30;
  const geom = new THREE.PlaneGeometry(w, d, segsX, segsZ);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position as THREE.BufferAttribute;
  const stepWeights = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 2.2;
    const { y, terraceStep } = sampleTerraceHeight(x, z);
    pos.setY(i, y);
    pos.setZ(i, z);
    stepWeights[i] = terraceStep;
  }

  geom.setAttribute('aStep', new THREE.BufferAttribute(stepWeights, 1));
  geom.computeVertexNormals();
  return geom;
}

function createVillageRiverGeometry(): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(4.1, 29, 16, 64);
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i) - 2.2;
    pos.setX(i, riverXAtZ(lz) + lx);
    pos.setZ(i, lz);
  }
  geom.computeVertexNormals();
  return geom;
}

const terraceVertexShader = /* glsl */ `
  attribute float aStep;
  varying float vY;
  varying float vStep;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vY = position.y;
    vStep = aStep;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const terraceFragmentShader = /* glsl */ `
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;
  uniform vec3 uRidgeLine;
  uniform vec3 uSunColor;
  uniform vec3 uFogColor;

  varying float vY;
  varying float vStep;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 sunDir = normalize(vec3(0.55, 0.65, 0.35));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotl = max(dot(N, sunDir), 0.0);

    // 细腻泥土与水田微观颗粒质感，摆脱平滑塑料地面
    float grain = noise2(vWorldPos.xz * 2.8) * 0.55 + noise2(vWorldPos.xz * 8.5) * 0.45;
    float hNorm = clamp((vY + 0.3) / 3.6, 0.0, 1.0);
    vec3 base = mix(uColorLow, uColorMid, smoothstep(0.05, 0.5, hNorm));
    base = mix(base, uColorHigh, smoothstep(0.45, 0.95, hNorm));
    base *= (0.84 + grain * 0.34);

    // 清晰勾勒每级梯田的土埂与水田波光
    float ridgeMask = smoothstep(0.68, 0.94, vStep);
    base = mix(base, uRidgeLine, ridgeMask * 0.62);

    float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0);
    float paddySheen = (1.0 - ridgeMask) * fresnel * 0.22;

    vec3 lit = base * (0.42 + ndotl * 0.78) + uSunColor * (pow(ndotl, 2.2) * 0.16 + paddySheen);

    float dist = length(vWorldPos - cameraPosition);
    float fog = 1.0 - exp(-pow(dist * 0.031, 1.6));
    vec3 col = mix(lit, uFogColor, clamp(fog, 0.0, 0.9));

    gl_FragColor = vec4(col, 1.0);
  }
`;

/** 精雕 PBR 湘中青瓦木构穿斗民居（真实瓦楞凹凸、老杉木穿斗壁板、雕花木格暖窗、飞檐正脊与颗粒竹匾） */
const HunanRuralHouse: React.FC<{
  position: [number, number, number];
  rotationY: number;
  scale?: number;
  season: SeasonId;
  hearthColor: string;
  frostAmount: number;
}> = ({ position, rotationY, scale = 1, season, hearthColor, frostAmount }) => {
  const roofTextures = useMemo(() => getQingwaRoofTextures(), []);
  const timberTextures = useMemo(() => getTimberWallTextures(), []);
  const windowTex = useMemo(() => getCarvedWindowTexture(), []);

  const trayHoneysuckle = useMemo(() => getBambooTrayTexture('honeysuckle'), []);
  const trayChili = useMemo(() => getBambooTrayTexture('chili'), []);
  const trayLily = useMemo(() => getBambooTrayTexture('lily'), []);
  const trayGinger = useMemo(() => getBambooTrayTexture('ginger'), []);

  const roofTint = frostAmount > 0.2 ? '#9aa6b3' : '#d5dce3';
  const showChilies = season === 'autumn';
  const showLanterns = season === 'winter' || season === 'autumn';
  const showTrays = season === 'summer' || season === 'autumn';

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* 青石地基台坎与石阶 */}
      <mesh position={[0, 0.09, 0]}>
        <boxGeometry args={[1.74, 0.2, 1.32]} />
        <meshStandardMaterial color="#4a4844" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.05, 0.72]}>
        <boxGeometry args={[0.56, 0.11, 0.22]} />
        <meshStandardMaterial color="#585550" roughness={0.95} />
      </mesh>

      {/* 老杉木穿斗式建筑主体（PBR 木纹 + Bump） */}
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[1.48, 0.82, 1.04]} />
        <meshStandardMaterial
          map={timberTextures.map}
          bumpMap={timberTextures.bumpMap}
          bumpScale={0.035}
          roughness={0.86}
        />
      </mesh>

      {/* 廊前穿斗木柱、栏杆与檐下雀替横梁 */}
      {[-0.66, -0.24, 0.24, 0.66].map((x, i) => (
        <mesh key={i} position={[x, 0.54, 0.58]}>
          <cylinderGeometry args={[0.028, 0.032, 0.78, 8]} />
          <meshStandardMaterial color="#332014" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.88, 0.58]}>
        <boxGeometry args={[1.44, 0.045, 0.06]} />
        <meshStandardMaterial color="#2b1a10" roughness={0.86} />
      </mesh>
      {/* 两侧低矮竹木护栏 */}
      <mesh position={[-0.45, 0.34, 0.58]}>
        <boxGeometry args={[0.42, 0.03, 0.03]} />
        <meshStandardMaterial color="#523722" roughness={0.88} />
      </mesh>
      <mesh position={[0.45, 0.34, 0.58]}>
        <boxGeometry args={[0.42, 0.03, 0.03]} />
        <meshStandardMaterial color="#523722" roughness={0.88} />
      </mesh>

      {/* 湘中双坡小青瓦屋顶（真实瓦楞纹理 + 凹凸 + 飞檐微翘） */}
      <mesh position={[0, 1.11, 0.3]} rotation={[0.48, 0, 0]}>
        <boxGeometry args={[1.92, 0.065, 0.88]} />
        <meshStandardMaterial
          map={roofTextures.map}
          bumpMap={roofTextures.bumpMap}
          bumpScale={0.055}
          color={roofTint}
          roughness={0.78}
        />
      </mesh>
      <mesh position={[0, 1.11, -0.3]} rotation={[-0.48, 0, 0]}>
        <boxGeometry args={[1.92, 0.065, 0.88]} />
        <meshStandardMaterial
          map={roofTextures.map}
          bumpMap={roofTextures.bumpMap}
          bumpScale={0.055}
          color={roofTint}
          roughness={0.78}
        />
      </mesh>
      {/* 屋脊正梁与两端翘吻 */}
      <mesh position={[0, 1.3, 0]}>
        <boxGeometry args={[1.96, 0.075, 0.1]} />
        <meshStandardMaterial color={frostAmount > 0.2 ? '#98a4b0' : '#2c333a'} roughness={0.76} />
      </mesh>
      {[-0.96, 0.96].map((rx, i) => (
        <mesh key={i} position={[rx, 1.36, 0]} rotation={[0, 0, rx < 0 ? 0.38 : -0.38]}>
          <boxGeometry args={[0.12, 0.12, 0.08]} />
          <meshStandardMaterial color={frostAmount > 0.2 ? '#a2aeb9' : '#353d45'} roughness={0.75} />
        </mesh>
      ))}
      {/* 侧墙青砖烟囱 */}
      <mesh position={[0.56, 1.28, -0.18]}>
        <boxGeometry args={[0.16, 0.44, 0.16]} />
        <meshStandardMaterial color="#3c3f42" roughness={0.92} />
      </mesh>

      {/* 中式传统雕花木格暖光窗（微微超亮触发 Bloom 柔和灯火光晕） */}
      {[-0.42, 0.42].map((x, i) => (
        <mesh key={i} position={[x, 0.6, 0.525]}>
          <planeGeometry args={[0.3, 0.26]} />
          <meshBasicMaterial map={windowTex} color="#ffebb8" />
        </mesh>
      ))}
      {/* 堂屋双开木门微透炉火暖光 */}
      <mesh position={[0, 0.44, 0.524]}>
        <planeGeometry args={[0.26, 0.48]} />
        <meshStandardMaterial color="#2a190f" roughness={0.88} />
      </mesh>

      {/* 廊下暖红灯笼（激发电影级微光晕） */}
      {showLanterns && (
        <>
          <mesh position={[-0.6, 0.8, 0.62]}>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshBasicMaterial color="#ff5b3b" />
          </mesh>
          <mesh position={[0.6, 0.8, 0.62]}>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshBasicMaterial color="#ff5b3b" />
          </mesh>
        </>
      )}

      {/* 秋季屋檐成串垂挂火红隆回辣椒 */}
      {showChilies && (
        <group position={[0, 0.78, 0.6]}>
          {[-0.5, -0.32, -0.14, 0.14, 0.32, 0.5].map((cx, i) => (
            <mesh key={i} position={[cx, -0.07, 0]}>
              <cylinderGeometry args={[0.022, 0.038, 0.24, 6]} />
              <meshStandardMaterial color="#de281a" roughness={0.44} />
            </mesh>
          ))}
        </group>
      )}

      {/* 冬季屋檐熏腊肉与猪血丸子剪影 */}
      {season === 'winter' && (
        <group position={[0, 0.78, 0.59]}>
          {[-0.38, -0.16, 0.16, 0.38].map((wx, i) => (
            <mesh key={i} position={[wx, -0.06, 0]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial color="#452316" roughness={0.82} />
            </mesh>
          ))}
        </group>
      )}

      {/* 院坝木架竹匾晒场（精细高清颗粒贴图：金银花 / 红辣椒 / 龙牙百合 / 嫩姜） */}
      {showTrays && (
        <group position={[0, 0.16, 1.08]}>
          <mesh position={[-0.48, 0.04, 0]}>
            <boxGeometry args={[0.08, 0.22, 0.44]} />
            <meshStandardMaterial color="#473222" roughness={0.9} />
          </mesh>
          <mesh position={[0.48, 0.04, 0]}>
            <boxGeometry args={[0.08, 0.22, 0.44]} />
            <meshStandardMaterial color="#473222" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[1.34, 0.04, 0.36]} />
            <meshStandardMaterial color="#61442c" roughness={0.88} />
          </mesh>

          {[-0.44, 0, 0.44].map((tx, idx) => {
            const topTex =
              season === 'summer'
                ? trayHoneysuckle
                : idx === 0
                ? trayChili
                : idx === 1
                ? trayLily
                : trayGinger;
            return (
              <group key={idx} position={[tx, 0.18, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.21, 0.19, 0.036, 18]} />
                  <meshStandardMaterial color="#9e7a48" roughness={0.85} />
                </mesh>
                <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, idx * 0.8]}>
                  <circleGeometry args={[0.2, 20]} />
                  <meshStandardMaterial map={topTex} roughness={0.76} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* 农家暖灯点光源 */}
      <pointLight
        position={[0, 0.68, 1.02]}
        color={hearthColor}
        intensity={season === 'winter' ? 1.45 : 0.85}
        distance={5.6}
      />
    </group>
  );
};

export const Scene06HumanLonghui: React.FC = () => {
  const season = useJourneyStore((s) => s.season);
  const quality = useJourneyStore((s) => s.quality);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);

  const terrainMatRef = useRef<THREE.ShaderMaterial>(null);
  const waterMatRef = useRef<THREE.ShaderMaterial>(null);
  const farRidgeMat1Ref = useRef<THREE.ShaderMaterial>(null);
  const farRidgeMat2Ref = useRef<THREE.ShaderMaterial>(null);
  const cropMainMatRef = useRef<THREE.ShaderMaterial>(null);
  const chiliMatRef = useRef<THREE.ShaderMaterial>(null);
  const treeMatRef = useRef<THREE.ShaderMaterial>(null);

  const cropMainRef = useRef<THREE.InstancedMesh>(null);
  const chiliMeshRef = useRef<THREE.InstancedMesh>(null);
  const treeMeshRef = useRef<THREE.InstancedMesh>(null);

  const weatherPointsRef = useRef<THREE.Points>(null);
  const smokePointsRef = useRef<THREE.Points>(null);
  const charcoalGroupRef = useRef<THREE.Group>(null);
  const charcoalSparksRef = useRef<THREE.Points>(null);
  const charcoalLightRef = useRef<THREE.PointLight>(null);

  const cfg = SEASON_VISUAL[season];
  const cropCount = quality === 'high' ? 760 : quality === 'medium' ? 460 : 220;
  const chiliCount = quality === 'high' ? 140 : quality === 'medium' ? 85 : 42;
  const treeCount = quality === 'high' ? 135 : quality === 'medium' ? 84 : 44;
  const weatherCount = quality === 'low' ? 220 : 540;
  const charcoalSparkCount = quality === 'low' ? 280 : 720;

  // 加载 Banana 3 高精抠底生态贴图 + 柔边粒子贴图
  const foliageTextures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const loadTex = (path: string) => {
      const t = loader.load(path);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    };
    return {
      broadleaf: loadTex('/assets/foliage/broadleaf-tree.webp'),
      rapeseed: loadTex('/assets/foliage/rapeseed-cluster.webp'),
      honeysuckle: loadTex('/assets/foliage/honeysuckle-bush.webp'),
      rice: loadTex('/assets/foliage/rice-sheaf.webp'),
      chili: loadTex('/assets/foliage/chili-cluster.webp'),
    };
  }, []);

  const smokeTex = useMemo(() => getSoftSmokeTexture(), []);
  const glowOrbTex = useMemo(() => getGlowOrbTexture(), []);
  const sparkStreakTex = useMemo(() => getSparkStreakTexture(), []);

  const valleyGeom = useMemo(
    () => createTerracedValleyGeometry(quality === 'low' ? 68 : 152, quality === 'low' ? 60 : 132),
    [quality],
  );
  const riverGeom = useMemo(() => createVillageRiverGeometry(), []);

  // 交叉立体生态面片（彻底告别圆锥与十二面体）
  const cropCardGeom = useMemo(() => createCrossedCardGeometry(0.68, 0.72, 2), []);
  const chiliCardGeom = useMemo(() => createCrossedCardGeometry(0.66, 0.68, 2), []);
  const treeCardGeom = useMemo(() => createCrossedCardGeometry(1.75, 1.88, 3), []);

  useEffect(() => () => valleyGeom.dispose(), [valleyGeom]);
  useEffect(() => () => riverGeom.dispose(), [riverGeom]);
  useEffect(() => () => cropCardGeom.dispose(), [cropCardGeom]);
  useEffect(() => () => chiliCardGeom.dispose(), [chiliCardGeom]);
  useEffect(() => () => treeCardGeom.dispose(), [treeCardGeom]);
  useEffect(() => {
    return () => {
      Object.values(foliageTextures).forEach((t) => t.dispose());
    };
  }, [foliageTextures]);

  const terrainUniforms = useMemo(
    () => ({
      uColorLow: { value: new THREE.Color(cfg.terraceLow) },
      uColorMid: { value: new THREE.Color(cfg.terraceMid) },
      uColorHigh: { value: new THREE.Color(cfg.terraceHigh) },
      uRidgeLine: { value: new THREE.Color(cfg.ridgeLine) },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uFogColor: { value: new THREE.Color(cfg.fogTint) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(cfg.waterDeep) },
      uReflectColor: { value: new THREE.Color(cfg.waterReflect) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // 两重四季联动远山轮廓层，无缝托底河谷尽头消除纯黑天际切口
  const farRidge1Uniforms = useMemo(
    () => ({
      uSeed: { value: 2.8 },
      uRidgeScale: { value: 0.92 },
      uBaseColor: { value: new THREE.Color(cfg.terraceLow) },
      uPeakRimColor: { value: new THREE.Color(cfg.sunColor) },
      uMistColor: { value: new THREE.Color(cfg.fogTint) },
      uOpacity: { value: 0.96 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const farRidge2Uniforms = useMemo(
    () => ({
      uSeed: { value: 6.4 },
      uRidgeScale: { value: 0.72 },
      uBaseColor: { value: new THREE.Color(cfg.fogTint) },
      uPeakRimColor: { value: new THREE.Color(cfg.sunColor) },
      uMistColor: { value: new THREE.Color(cfg.fogTint) },
      uOpacity: { value: 0.72 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const cropMainUniforms = useMemo(
    () => ({
      uMap: { value: foliageTextures.rice },
      uTime: { value: 0 },
      uWindStrength: { value: 0.14 },
      uWindFreq: { value: 1.55 },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uAmbientColor: { value: new THREE.Color(cfg.ambientColor) },
      uFogColor: { value: new THREE.Color(cfg.fogTint) },
      uFogDensity: { value: 0.031 },
      uAlphaCutoff: { value: 0.34 },
      uBrightness: { value: 1.04 },
      uFrostAmount: { value: 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const chiliUniforms = useMemo(
    () => ({
      uMap: { value: foliageTextures.chili },
      uTime: { value: 0 },
      uWindStrength: { value: 0.11 },
      uWindFreq: { value: 1.45 },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uAmbientColor: { value: new THREE.Color(cfg.ambientColor) },
      uFogColor: { value: new THREE.Color(cfg.fogTint) },
      uFogDensity: { value: 0.031 },
      uAlphaCutoff: { value: 0.34 },
      uBrightness: { value: 1.08 },
      uFrostAmount: { value: 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const treeUniforms = useMemo(
    () => ({
      uMap: { value: foliageTextures.broadleaf },
      uTime: { value: 0 },
      uWindStrength: { value: 0.11 },
      uWindFreq: { value: 1.1 },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uAmbientColor: { value: new THREE.Color(cfg.ambientColor) },
      uFogColor: { value: new THREE.Color(cfg.fogTint) },
      uFogDensity: { value: 0.031 },
      uAlphaCutoff: { value: 0.34 },
      uBrightness: { value: 0.94 },
      uFrostAmount: { value: 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // 4 栋湘中青瓦木构民居坐标
  const houses = useMemo(() => {
    const raw: Array<{ x: number; z: number; rotY: number; scale: number }> = [
      { x: -4.4, z: -0.9, rotY: 0.42, scale: 1.08 },
      { x: 4.3, z: -1.4, rotY: -0.48, scale: 1.1 },
      { x: -3.2, z: -5.4, rotY: 0.26, scale: 0.98 },
      { x: 3.4, z: -5.9, rotY: -0.32, scale: 0.96 },
    ];
    return raw.map((h) => {
      const { y } = sampleTerraceHeight(h.x, h.z);
      return {
        ...h,
        pos: [h.x, y + 0.02, h.z] as [number, number, number],
      };
    });
  }, []);

  // 主梯田特产花海点位 + 秋季红椒田畦点位
  const { cropSites, chiliSites } = useMemo(() => {
    const rand = mulberry32(8842);
    const list: Array<{ x: number; y: number; z: number; scale: number; rotY: number; variant: number }> = [];
    for (let i = 0; i < cropCount * 4 && list.length < cropCount; i++) {
      const x = (rand() - 0.5) * 24;
      const z = -2.0 + (rand() - 0.5) * 19;
      const { y, riverDist } = sampleTerraceHeight(x, z);
      if (riverDist < 2.25) continue;
      if (houses.some((h) => Math.hypot(x - h.x, z - h.z) < 2.25)) continue;
      list.push({
        x,
        y: y - 0.04,
        z,
        scale: 0.72 + rand() * 0.72,
        rotY: rand() * Math.PI * 2,
        variant: rand(),
      });
    }

    const chilies: Array<{ x: number; y: number; z: number; scale: number; rotY: number; variant: number }> = [];
    for (let i = 0; i < chiliCount * 6 && chilies.length < chiliCount; i++) {
      // 集中在民居周边向阳田畦
      const anchor = houses[i % houses.length];
      const angle = rand() * Math.PI * 2;
      const rad = 2.35 + rand() * 3.4;
      const x = anchor.x + Math.cos(angle) * rad;
      const z = anchor.z + Math.sin(angle) * rad;
      const { y, riverDist } = sampleTerraceHeight(x, z);
      if (riverDist < 2.25) continue;
      if (houses.some((h) => Math.hypot(x - h.x, z - h.z) < 2.15)) continue;
      chilies.push({
        x,
        y: y - 0.04,
        z,
        scale: 0.76 + rand() * 0.56,
        rotY: rand() * Math.PI * 2,
        variant: rand(),
      });
    }
    return { cropSites: list, chiliSites: chilies };
  }, [cropCount, chiliCount, houses]);

  // 岸边与山腰村树
  const treeSites = useMemo(() => {
    const rand = mulberry32(4305);
    const list: Array<{ x: number; y: number; z: number; scale: number; rotY: number; shade: number }> = [];
    for (let i = 0; i < treeCount * 5 && list.length < treeCount; i++) {
      const x = (rand() - 0.5) * 26;
      const z = -3.2 + (rand() - 0.5) * 20;
      const { y, riverDist } = sampleTerraceHeight(x, z);
      if (riverDist < 2.1) continue;
      if (houses.some((h) => Math.hypot(x - h.x, z - h.z) < 2.45)) continue;
      list.push({
        x,
        y: y - 0.08,
        z,
        scale: 0.68 + rand() * 0.66,
        rotY: rand() * Math.PI * 2,
        shade: rand(),
      });
    }
    return list;
  }, [treeCount, houses]);

  // 随季节切换 Banana 3 真实作物贴图与实例化矩阵/自然色偏
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (cropMainMatRef.current) {
      cropMainMatRef.current.uniforms.uMap.value =
        season === 'spring'
          ? foliageTextures.rapeseed
          : season === 'summer'
          ? foliageTextures.honeysuckle
          : foliageTextures.rice;
      cropMainMatRef.current.uniforms.uFrostAmount.value = season === 'winter' ? 0.92 : 0.0;
      cropMainMatRef.current.uniforms.uBrightness.value =
        season === 'winter' ? 0.58 : season === 'summer' ? 1.12 : 1.06;
    }
    if (treeMatRef.current) {
      treeMatRef.current.uniforms.uFrostAmount.value = season === 'winter' ? 0.72 : 0.0;
    }

    if (cropMainRef.current) {
      cropSites.forEach((c, i) => {
        const yStretch =
          season === 'winter' ? 0.45 : season === 'autumn' ? 1.16 : season === 'summer' ? 1.05 : 1.02;
        const xzStretch = season === 'summer' ? 1.18 : 1.02;
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, c.rotY, 0);
        dummy.scale.set(c.scale * xzStretch, c.scale * yStretch, c.scale * xzStretch);
        dummy.updateMatrix();
        cropMainRef.current!.setMatrixAt(i, dummy.matrix);

        const jitter = 0.88 + c.variant * 0.24;
        if (season === 'winter') {
          color.setRGB(0.68 * jitter, 0.72 * jitter, 0.78 * jitter);
        } else {
          color.setRGB(jitter, jitter, jitter);
        }
        cropMainRef.current!.setColorAt(i, color);
      });
      cropMainRef.current.instanceMatrix.needsUpdate = true;
      if (cropMainRef.current.instanceColor) cropMainRef.current.instanceColor.needsUpdate = true;
    }

    if (chiliMeshRef.current) {
      chiliSites.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, c.rotY, 0);
        dummy.scale.set(c.scale, c.scale, c.scale);
        dummy.updateMatrix();
        chiliMeshRef.current!.setMatrixAt(i, dummy.matrix);
        const j = 0.9 + c.variant * 0.2;
        color.setRGB(j, j, j);
        chiliMeshRef.current!.setColorAt(i, color);
      });
      chiliMeshRef.current.instanceMatrix.needsUpdate = true;
      if (chiliMeshRef.current.instanceColor) chiliMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (treeMeshRef.current) {
      treeSites.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        treeMeshRef.current!.setMatrixAt(i, dummy.matrix);

        const v = 0.82 + t.shade * 0.34;
        color.setRGB(cfg.treeTint[0] * v, cfg.treeTint[1] * v, cfg.treeTint[2] * v);
        treeMeshRef.current!.setColorAt(i, color);
      });
      treeMeshRef.current.instanceMatrix.needsUpdate = true;
      if (treeMeshRef.current.instanceColor) treeMeshRef.current.instanceColor.needsUpdate = true;
    }
  }, [season, cropSites, chiliSites, treeSites, cfg, foliageTextures]);

  // 四季天气粒子
  const weatherPositions = useMemo(() => {
    const rand = mulberry32(2026);
    const arr = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      arr[i * 3] = (rand() - 0.5) * 24;
      arr[i * 3 + 1] = 0.5 + rand() * 7.2;
      arr[i * 3 + 2] = -2 + (rand() - 0.5) * 18;
    }
    return arr;
  }, [weatherCount]);

  // 柔边袅袅炊烟粒子
  const smokeBase = useMemo(() => {
    const perHouse = 14;
    const total = houses.length * perHouse;
    const arr = new Float32Array(total * 3);
    const phases = new Float32Array(total);
    let idx = 0;
    houses.forEach((h, hi) => {
      for (let k = 0; k < perHouse; k++) {
        arr[idx * 3] = h.pos[0] + 0.56;
        arr[idx * 3 + 1] = h.pos[1] + 1.48;
        arr[idx * 3 + 2] = h.pos[2] - 0.18;
        phases[idx] = k / perHouse + hi * 0.23;
        idx++;
      }
    });
    return { positions: arr, phases, total };
  }, [houses]);

  // 冬季七江炭花舞双环炽热火雨数据
  const charcoalSparkData = useMemo(() => {
    const pos = new Float32Array(charcoalSparkCount * 3);
    const col = new Float32Array(charcoalSparkCount * 3);
    const meta = new Float32Array(charcoalSparkCount * 4);
    const rand = mulberry32(7799);
    for (let i = 0; i < charcoalSparkCount; i++) {
      meta[i * 4] = i % 2;
      meta[i * 4 + 1] = rand();
      meta[i * 4 + 2] = 1.6 + rand() * 2.5;
      meta[i * 4 + 3] = (rand() - 0.5) * 0.95;
    }
    return { pos, col, meta };
  }, [charcoalSparkCount]);

  const tmpColors = useMemo(
    () => ({
      low: new THREE.Color(),
      mid: new THREE.Color(),
      high: new THREE.Color(),
      ridge: new THREE.Color(),
      sun: new THREE.Color(),
      amb: new THREE.Color(),
      fog: new THREE.Color(),
      wDeep: new THREE.Color(),
      wRef: new THREE.Color(),
    }),
    [],
  );

  useFrame((state, rawDelta) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);
    const smooth = 1 - Math.exp(-3.5 * dt);

    tmpColors.low.set(cfg.terraceLow);
    tmpColors.mid.set(cfg.terraceMid);
    tmpColors.high.set(cfg.terraceHigh);
    tmpColors.ridge.set(cfg.ridgeLine);
    tmpColors.sun.set(cfg.sunColor);
    tmpColors.amb.set(cfg.ambientColor);
    tmpColors.fog.set(cfg.fogTint);
    tmpColors.wDeep.set(cfg.waterDeep);
    tmpColors.wRef.set(cfg.waterReflect);

    if (terrainMatRef.current) {
      terrainMatRef.current.uniforms.uColorLow.value.lerp(tmpColors.low, smooth);
      terrainMatRef.current.uniforms.uColorMid.value.lerp(tmpColors.mid, smooth);
      terrainMatRef.current.uniforms.uColorHigh.value.lerp(tmpColors.high, smooth);
      terrainMatRef.current.uniforms.uRidgeLine.value.lerp(tmpColors.ridge, smooth);
      terrainMatRef.current.uniforms.uSunColor.value.lerp(tmpColors.sun, smooth);
      terrainMatRef.current.uniforms.uFogColor.value.lerp(tmpColors.fog, smooth);
    }

    if (waterMatRef.current) {
      waterMatRef.current.uniforms.uTime.value = t;
      waterMatRef.current.uniforms.uDeepColor.value.lerp(tmpColors.wDeep, smooth);
      waterMatRef.current.uniforms.uReflectColor.value.lerp(tmpColors.wRef, smooth);
    }

    if (farRidgeMat1Ref.current) {
      farRidgeMat1Ref.current.uniforms.uBaseColor.value.lerp(tmpColors.low, smooth);
      farRidgeMat1Ref.current.uniforms.uPeakRimColor.value.lerp(tmpColors.sun, smooth);
      farRidgeMat1Ref.current.uniforms.uMistColor.value.lerp(tmpColors.fog, smooth);
    }
    if (farRidgeMat2Ref.current) {
      farRidgeMat2Ref.current.uniforms.uBaseColor.value.lerp(tmpColors.fog, smooth);
      farRidgeMat2Ref.current.uniforms.uPeakRimColor.value.lerp(tmpColors.sun, smooth);
      farRidgeMat2Ref.current.uniforms.uMistColor.value.lerp(tmpColors.fog, smooth);
    }

    // 同步风吹时间与四季光照给所有交叉植被着色器
    [cropMainMatRef.current, chiliMatRef.current, treeMatRef.current].forEach((m) => {
      if (!m) return;
      m.uniforms.uTime.value = t;
      m.uniforms.uSunColor.value.lerp(tmpColors.sun, smooth);
      m.uniforms.uAmbientColor.value.lerp(tmpColors.amb, smooth);
      m.uniforms.uFogColor.value.lerp(tmpColors.fog, smooth);
    });

    if (weatherPointsRef.current && !reducedMotion) {
      const attr = weatherPointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < weatherCount; i++) {
        if (season === 'spring') {
          arr[i * 3 + 1] -= dt * 4.0;
          arr[i * 3] -= dt * 0.55;
          if (arr[i * 3 + 1] < 0.2) {
            arr[i * 3 + 1] = 7.4;
            arr[i * 3] = ((i * 73) % 24) - 12;
          }
        } else if (season === 'summer') {
          arr[i * 3 + 1] += Math.sin(t * 1.4 + i) * dt * 0.35;
          arr[i * 3] += Math.cos(t * 0.9 + i * 0.7) * dt * 0.22;
        } else if (season === 'autumn') {
          arr[i * 3 + 1] -= dt * 0.78;
          arr[i * 3] += Math.sin(t * 1.6 + i) * dt * 0.65;
          if (arr[i * 3 + 1] < 0.2) arr[i * 3 + 1] = 7.2;
        } else {
          arr[i * 3 + 1] -= dt * 0.52;
          arr[i * 3] += Math.cos(t + i) * dt * 0.25;
          if (arr[i * 3 + 1] < 0.2) arr[i * 3 + 1] = 7.2;
        }
      }
      attr.needsUpdate = true;
    }

    if (smokePointsRef.current && !reducedMotion) {
      const attr = smokePointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const perHouse = 14;
      for (let i = 0; i < smokeBase.total; i++) {
        const hi = Math.floor(i / perHouse);
        const h = houses[hi];
        const life = (smokeBase.phases[i] + t * 0.14) % 1;
        arr[i * 3] = h.pos[0] + 0.56 + Math.sin(t * 0.75 + i) * 0.32 * life + life * 0.52;
        arr[i * 3 + 1] = h.pos[1] + 1.48 + life * 2.55;
        arr[i * 3 + 2] = h.pos[2] - 0.18 + Math.cos(t * 0.6 + i) * 0.2 * life;
      }
      attr.needsUpdate = true;
    }

    if (season === 'winter' && charcoalSparksRef.current && charcoalGroupRef.current) {
      const spinSpeed = reducedMotion ? 0.6 : 4.2;
      const spinAngle = t * spinSpeed;
      charcoalGroupRef.current.rotation.z = spinAngle;
      charcoalGroupRef.current.rotation.y = Math.sin(t * 0.55) * 0.45;

      const posAttr = charcoalSparksRef.current.geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute;
      const colAttr = charcoalSparksRef.current.geometry.getAttribute(
        'color',
      ) as THREE.BufferAttribute;
      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;
      const meta = charcoalSparkData.meta;
      const radius = 1.52;

      for (let i = 0; i < charcoalSparkCount; i++) {
        const arm = meta[i * 4];
        const age = (meta[i * 4 + 1] + t * (reducedMotion ? 0.15 : 1.15)) % 1;
        const speed = meta[i * 4 + 2];
        const spread = meta[i * 4 + 3];

        const emitAngle = spinAngle - age * 2.1 + arm * Math.PI;
        const ex = Math.cos(emitAngle) * radius;
        const ey = Math.sin(emitAngle) * radius;
        const tx = -Math.sin(emitAngle);
        const ty = Math.cos(emitAngle);

        pArr[i * 3] = ex + tx * age * speed + spread * age * 0.65;
        pArr[i * 3 + 1] = 1.88 + ey + ty * age * speed - age * age * 2.6;
        pArr[i * 3 + 2] = -0.35 + spread * age * 1.4 + Math.sin(emitAngle) * 0.35;

        const heat = 1 - age;
        cArr[i * 3] = 1.0;
        cArr[i * 3 + 1] = Math.max(0.16, heat * 0.9);
        cArr[i * 3 + 2] = Math.max(0.05, heat * heat * 0.62);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      if (charcoalLightRef.current) {
        charcoalLightRef.current.intensity = 3.5 + Math.sin(t * 14) * 0.72;
      }
    }
  });

  const weatherColor =
    season === 'spring'
      ? '#d0e6df'
      : season === 'summer'
      ? '#faf298'
      : season === 'autumn'
      ? '#eea448'
      : '#dce6f2';

  return (
    <group>
      <directionalLight
        position={[10, 12, 6]}
        intensity={season === 'winter' ? 0.56 : 1.24}
        color={cfg.sunColor}
      />

      {/* 层叠农耕梯田地貌 */}
      <mesh geometry={valleyGeom}>
        <shaderMaterial
          ref={terrainMatRef}
          vertexShader={terraceVertexShader}
          fragmentShader={terraceFragmentShader}
          uniforms={terrainUniforms}
        />
      </mesh>

      {/* 两重四季联动远山山岚轮廓 + 天际柔和薄霞（彻底消除河谷尽头纯黑切口） */}
      <mesh position={[0, 3.6, -18.5]}>
        <planeGeometry args={[56, 13, 1, 1]} />
        <shaderMaterial
          ref={farRidgeMat1Ref}
          vertexShader={distantRidgeVertexShader}
          fragmentShader={distantRidgeFragmentShader}
          uniforms={farRidge1Uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 5.2, -26.5]}>
        <planeGeometry args={[76, 16, 1, 1]} />
        <shaderMaterial
          ref={farRidgeMat2Ref}
          vertexShader={distantRidgeVertexShader}
          fragmentShader={distantRidgeFragmentShader}
          uniforms={farRidge2Uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
      <sprite position={[0, 5.4, -24]} scale={[32, 12, 1]}>
        <spriteMaterial
          map={glowOrbTex}
          color={cfg.sunColor}
          transparent
          opacity={season === 'winter' ? 0.16 : 0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* 蜿蜒穿村而过的资水与金水河 */}
      <mesh geometry={riverGeom} position={[0, -0.18, 0]}>
        <shaderMaterial
          ref={waterMatRef}
          vertexShader={waterRippleVertexShader}
          fragmentShader={waterRippleFragmentShader}
          uniforms={waterUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Banana 3 交叉立体生态作物海：春油菜花 / 夏小沙江双色金银花 / 秋金色稻浪 / 冬霜茬 */}
      {cropSites.length > 0 && (
        <instancedMesh
          ref={cropMainRef}
          args={[cropCardGeom, undefined, cropSites.length]}
          frustumCulled={false}
        >
          <shaderMaterial
            ref={cropMainMatRef}
            vertexShader={foliageCardVertexShader}
            fragmentShader={foliageCardFragmentShader}
            uniforms={cropMainUniforms}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* 秋季专属：农家向阳田畦成片火红隆回辣椒植株 */}
      {season === 'autumn' && chiliSites.length > 0 && (
        <instancedMesh
          ref={chiliMeshRef}
          args={[chiliCardGeom, undefined, chiliSites.length]}
          frustumCulled={false}
        >
          <shaderMaterial
            ref={chiliMatRef}
            vertexShader={foliageCardVertexShader}
            fragmentShader={foliageCardFragmentShader}
            uniforms={chiliUniforms}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* Banana 3 交叉立体村树（三片星形交叉，随四季转绿/染秋枫/覆冬霜） */}
      {treeSites.length > 0 && (
        <instancedMesh
          ref={treeMeshRef}
          args={[treeCardGeom, undefined, treeSites.length]}
          frustumCulled={false}
        >
          <shaderMaterial
            ref={treeMatRef}
            vertexShader={foliageCardVertexShader}
            fragmentShader={foliageCardFragmentShader}
            uniforms={treeUniforms}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* 4 栋精雕 PBR 湘中青瓦木构穿斗民居 */}
      {houses.map((h, idx) => (
        <HunanRuralHouse
          key={idx}
          position={h.pos}
          rotationY={h.rotY}
          scale={h.scale}
          season={season}
          hearthColor={cfg.hearthLight}
          frostAmount={cfg.roofFrost}
        />
      ))}

      {/* 柔边羽化袅袅炊烟（彻底告别方块烟粒） */}
      <points ref={smokePointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[smokeBase.positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={smokeTex}
          color={season === 'winter' ? '#e5dcd2' : '#d8dfd9'}
          size={1.08}
          transparent
          opacity={0.38}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* 四季柔光氛围微粒（春雨 / 夏夜流萤 / 秋风金叶 / 冬夜飞霜） */}
      <points ref={weatherPointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[weatherPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={glowOrbTex}
          color={weatherColor}
          size={season === 'summer' ? 0.34 : season === 'spring' ? 0.14 : 0.22}
          transparent
          opacity={season === 'summer' ? 0.96 : 0.72}
          blending={season === 'summer' ? THREE.AdditiveBlending : THREE.NormalBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* 冬季专属：省级非遗「七江炭花舞」临水青石台、舞火人剪影与炽热双环星芒火雨 */}
      {season === 'winter' && (
        <group>
          {/* 临水青石观火平台与舞火传承人深色剪影（赋予旋转炭花真实人间支撑感） */}
          <group position={[0, -0.1, -0.35]}>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[1.18, 1.38, 0.34, 16]} />
              <meshStandardMaterial color="#2f3236" roughness={0.92} />
            </mesh>
            {/* 舞火人宽袍束带稳重剪影 */}
            <mesh position={[0, 0.85, 0]}>
              <cylinderGeometry args={[0.16, 0.25, 1.08, 10]} />
              <meshStandardMaterial color="#1c1816" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.56, 0]}>
              <sphereGeometry args={[0.16, 12, 12]} />
              <meshStandardMaterial color="#211c19" roughness={0.88} />
            </mesh>
          </group>

          <group ref={charcoalGroupRef} position={[0, 1.88, -0.35]}>
            <mesh>
              <cylinderGeometry args={[0.025, 0.025, 3.05, 8]} />
              <meshStandardMaterial color="#422614" roughness={0.85} />
            </mesh>
            <mesh position={[0, 1.52, 0]}>
              <sphereGeometry args={[0.17, 14, 14]} />
              <meshBasicMaterial color="#fff3cf" />
            </mesh>
            <mesh position={[0, -1.52, 0]}>
              <sphereGeometry args={[0.17, 14, 14]} />
              <meshBasicMaterial color="#fff3cf" />
            </mesh>
          </group>

          <points ref={charcoalSparksRef}>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[charcoalSparkData.pos, 3]} />
              <bufferAttribute attach="attributes-color" args={[charcoalSparkData.col, 3]} />
            </bufferGeometry>
            <pointsMaterial
              map={sparkStreakTex}
              size={0.42}
              vertexColors
              transparent
              opacity={0.98}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              sizeAttenuation
            />
          </points>

          <pointLight
            ref={charcoalLightRef}
            position={[0, 2.25, 0.2]}
            color="#ff8a34"
            intensity={3.6}
            distance={17}
          />
        </group>
      )}
    </group>
  );
};
