import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  mountainTerrainFragmentShader,
  mountainTerrainVertexShader,
} from '../../shaders/mountainTerrainShader';
import {
  cloudMistFragmentShader,
  cloudMistVertexShader,
  distantRidgeFragmentShader,
  distantRidgeVertexShader,
  volumetricCloudFragmentShader,
  volumetricCloudVertexShader,
} from '../../shaders/cloudMistShader';
import { waterRippleFragmentShader, waterRippleVertexShader } from '../../shaders/waterRippleShader';
import {
  foliageCardFragmentShader,
  foliageCardVertexShader,
} from '../../shaders/foliageCardShader';
import { createCrossedCardGeometry, getGlowOrbTexture } from '../../utils/proceduralTextures';
import { useJourneyStore } from '../../store/useJourneyStore';
import { useMobileViewport } from '../../hooks/useMobileViewport';
import { SceneId } from '../../data/types';
import { getRiverCenterU, sampleCloudLonghuiWorld } from '../../utils/terrainHeight';

/**
 * 路线 A+C 独立引擎：SCENE 01「云上隆回 · 实时三维造境版」
 * - 域扭曲脊状分形 + 有限差分真实山脊法线
 * - 彻底摒弃几何圆锥/球体低模树，采用 Banana 3 高精抠底东方古松 + 阔叶古树交叉透明植被 InstancedMesh（含阵风微摆、树梢金光与山岚雾融）
 * - 真实 4 波解析法线 + Schlick 菲涅尔反射资水河面
 * - 缠腰立体柔边体积云团 + 三重青绿远山 + 柔边远村暖灯与破晓霞光
 */

interface PeakPinDef {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  lift?: number;
  targetScene: SceneId;
}

const TERRAIN_W = 46;
const TERRAIN_D = 42;
const TERRAIN_OFFSET_Y = -1.0;
const TERRAIN_OFFSET_Z = -3.0;
const TERRAIN_ELEV_SCALE = 1.22;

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

/** 沿着资水蜿蜒谷底构造贴合河床走向的曲面水带 */
function createMeanderingRiverGeometry(): THREE.BufferGeometry {
  const segW = 16;
  const segL = 80;
  const riverWidth = 4.8;
  const geom = new THREE.PlaneGeometry(riverWidth, TERRAIN_D * 0.96, segW, segL);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const v = ly / TERRAIN_D + 0.5;
    const centerWorldX = (getRiverCenterU(v) - 0.5) * TERRAIN_W;
    const widthScale = 0.8 + (1.0 - v) * 0.48;
    pos.setX(i, centerWorldX + lx * widthScale);
  }
  geom.computeVertexNormals();
  return geom;
}

export const Scene01CloudLonghui: React.FC = () => {
  const quality = useJourneyStore((s) => s.quality);
  const { isMobile } = useMobileViewport();
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const setActiveScene = useJourneyStore((s) => s.setActiveScene);
  const hasEnteredWorld = useJourneyStore((s) => s.hasEnteredWorld);

  const terrainMatRef = useRef<THREE.ShaderMaterial>(null);
  const waterMatRef = useRef<THREE.ShaderMaterial>(null);
  const cloudRef1 = useRef<THREE.ShaderMaterial>(null);
  const cloudRef2 = useRef<THREE.ShaderMaterial>(null);
  const volCloudMatRef = useRef<THREE.ShaderMaterial>(null);
  const pineMatRef = useRef<THREE.ShaderMaterial>(null);
  const broadleafMatRef = useRef<THREE.ShaderMaterial>(null);
  const mistParticlesRef = useRef<THREE.Points>(null);

  const pineMeshRef = useRef<THREE.InstancedMesh>(null);
  const broadleafMeshRef = useRef<THREE.InstancedMesh>(null);

  const segs = quality === 'high' ? 176 : quality === 'medium' ? 120 : 74;
  const targetTreeCount = quality === 'high' ? 1360 : quality === 'medium' ? 760 : 340;
  const volCloudCount = quality === 'high' ? 130 : quality === 'medium' ? 76 : 36;
  const particleCount = quality === 'high' ? 760 : quality === 'medium' ? 420 : 180;

  // 加载 Banana 3 高精抠底生态树贴图 + 柔边微光粒子贴图
  const { pineTex, broadleafTex } = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const p = loader.load('/assets/foliage/pine-tree.webp');
    p.colorSpace = THREE.SRGBColorSpace;
    p.minFilter = THREE.LinearMipmapLinearFilter;

    const b = loader.load('/assets/foliage/broadleaf-tree.webp');
    b.colorSpace = THREE.SRGBColorSpace;
    b.minFilter = THREE.LinearMipmapLinearFilter;
    return { pineTex: p, broadleafTex: b };
  }, []);

  const glowOrbTex = useMemo(() => getGlowOrbTexture(), []);

  const terrainUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAudioEnergy: { value: 0 },
      uElevationScale: { value: TERRAIN_ELEV_SCALE },
      uPlaneSize: { value: new THREE.Vector2(TERRAIN_W, TERRAIN_D) },
      uColorLow: { value: new THREE.Color('#13221c') },
      uColorMid: { value: new THREE.Color('#2a483a') },
      uColorHigh: { value: new THREE.Color('#6a7b76') },
      uColorMist: { value: new THREE.Color('#192426') },
      uSunColor: { value: new THREE.Color('#EFC886') },
      uContourOpacity: { value: 0.22 },
    }),
    [],
  );

  const pineUniforms = useMemo(
    () => ({
      uMap: { value: pineTex },
      uTime: { value: 0 },
      uWindStrength: { value: 0.08 },
      uWindFreq: { value: 1.15 },
      uSunColor: { value: new THREE.Color('#f0c888') },
      uAmbientColor: { value: new THREE.Color('#39514d') },
      uFogColor: { value: new THREE.Color('#192426') },
      uFogDensity: { value: 0.029 },
      uAlphaCutoff: { value: 0.34 },
      uBrightness: { value: 0.88 },
      uFrostAmount: { value: 0.0 },
    }),
    [pineTex],
  );

  const broadleafUniforms = useMemo(
    () => ({
      uMap: { value: broadleafTex },
      uTime: { value: 0 },
      uWindStrength: { value: 0.1 },
      uWindFreq: { value: 1.05 },
      uSunColor: { value: new THREE.Color('#eec88b') },
      uAmbientColor: { value: new THREE.Color('#3b524c') },
      uFogColor: { value: new THREE.Color('#192426') },
      uFogDensity: { value: 0.029 },
      uAlphaCutoff: { value: 0.34 },
      uBrightness: { value: 0.9 },
      uFrostAmount: { value: 0.0 },
    }),
    [broadleafTex],
  );

  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#12252a') },
      uReflectColor: { value: new THREE.Color('#eec98a') },
    }),
    [],
  );

  const cloudUniforms1 = useMemo(
    () => ({
      uTime: { value: 0 },
      uMistColor: { value: new THREE.Color('#97a8a5') },
      uWarmTint: { value: new THREE.Color('#edd09c') },
      uOpacity: { value: 0.26 },
      uSpeed: { value: 0.34 },
    }),
    [],
  );

  const cloudUniforms2 = useMemo(
    () => ({
      uTime: { value: 14 },
      uMistColor: { value: new THREE.Color('#6f8280') },
      uWarmTint: { value: new THREE.Color('#dfbc82') },
      uOpacity: { value: 0.2 },
      uSpeed: { value: 0.22 },
    }),
    [],
  );

  const volCloudUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uShadowColor: { value: new THREE.Color('#344649') },
      uLitColor: { value: new THREE.Color('#c2ccc6') },
      uSunHighlight: { value: new THREE.Color('#f4d69c') },
      uGlobalOpacity: { value: 0.42 },
    }),
    [],
  );

  // 三重递进水墨青绿远山脊层
  const distantRidges = useMemo(
    () => [
      {
        z: -24.5,
        y: 3.1,
        w: 76,
        h: 15,
        uniforms: {
          uSeed: { value: 1.7 },
          uRidgeScale: { value: 1.05 },
          uBaseColor: { value: new THREE.Color('#213432') },
          uPeakRimColor: { value: new THREE.Color('#e9c484') },
          uMistColor: { value: new THREE.Color('#1e2a2c') },
          uOpacity: { value: 0.94 },
        },
      },
      {
        z: -33.5,
        y: 4.5,
        w: 94,
        h: 18,
        uniforms: {
          uSeed: { value: 4.3 },
          uRidgeScale: { value: 0.88 },
          uBaseColor: { value: new THREE.Color('#26383a') },
          uPeakRimColor: { value: new THREE.Color('#e6c690') },
          uMistColor: { value: new THREE.Color('#202c2e') },
          uOpacity: { value: 0.78 },
        },
      },
      {
        z: -43.5,
        y: 6.0,
        w: 118,
        h: 22,
        uniforms: {
          uSeed: { value: 8.9 },
          uRidgeScale: { value: 0.72 },
          uBaseColor: { value: new THREE.Color('#2d3e41') },
          uPeakRimColor: { value: new THREE.Color('#f0d4a0') },
          uMistColor: { value: new THREE.Color('#1d272a') },
          uOpacity: { value: 0.58 },
        },
      },
    ],
    [],
  );

  // 蜿蜒河道与交叉立体植被面片几何体（彻底替换圆锥和二十面体）
  const riverGeom = useMemo(() => createMeanderingRiverGeometry(), []);
  const pineCardGeom = useMemo(() => createCrossedCardGeometry(1.18, 1.48, 2), []);
  const broadleafCardGeom = useMemo(() => createCrossedCardGeometry(1.32, 1.38, 2), []);

  // 立体体积云团
  const volCloudGeom = useMemo(() => {
    const rand = mulberry32(202607);
    const base = new THREE.PlaneGeometry(1, 1);
    const inst = new THREE.InstancedBufferGeometry();
    inst.index = base.index;
    inst.attributes.position = base.attributes.position;
    inst.attributes.uv = base.attributes.uv;

    const offsets = new Float32Array(volCloudCount * 3);
    const scaleSeeds = new Float32Array(volCloudCount * 3);

    for (let i = 0; i < volCloudCount; i++) {
      const inValley = i < volCloudCount * 0.68;
      let cx = 0;
      let cz = 0;
      let cy = 0;

      if (inValley) {
        const v = 0.08 + rand() * 0.84;
        const riverU = getRiverCenterU(v);
        const spread = (rand() - 0.5) * 0.44;
        const u = Math.max(0.06, Math.min(0.94, riverU + spread));
        cx = (u - 0.5) * TERRAIN_W;
        cz = TERRAIN_OFFSET_Z - (v - 0.5) * TERRAIN_D;
        const sample = sampleCloudLonghuiWorld(cx, cz, {
          width: TERRAIN_W,
          depth: TERRAIN_D,
          offsetY: TERRAIN_OFFSET_Y,
          offsetZ: TERRAIN_OFFSET_Z,
          elevationScale: TERRAIN_ELEV_SCALE,
        });
        cy = Math.max(0.75, sample.worldY * 0.65 + 0.85) + rand() * 1.35;
      } else {
        cx = (rand() - 0.5) * 44;
        cz = -10 - rand() * 18;
        cy = 1.9 + rand() * 3.1;
      }

      offsets[i * 3] = cx;
      offsets[i * 3 + 1] = cy;
      offsets[i * 3 + 2] = cz;

      const sx = (inValley ? 4.4 : 6.8) + rand() * 4.6;
      const sy = sx * (0.36 + rand() * 0.18);
      scaleSeeds[i * 3] = sx;
      scaleSeeds[i * 3 + 1] = sy;
      scaleSeeds[i * 3 + 2] = rand();
    }

    inst.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    inst.setAttribute('aScaleSeed', new THREE.InstancedBufferAttribute(scaleSeeds, 3));
    inst.instanceCount = volCloudCount;
    base.dispose();
    return inst;
  }, [volCloudCount]);

  // 高密度贴地古松与阔叶林分布
  const forestData = useMemo(() => {
    const rand = mulberry32(430524);
    const pines: Array<{ x: number; y: number; z: number; scale: number; rotY: number; color: THREE.Color }> = [];
    const broads: Array<{ x: number; y: number; z: number; scale: number; rotY: number; color: THREE.Color }> = [];

    const maxAttempts = targetTreeCount * 6;
    for (let attempt = 0; attempt < maxAttempts && pines.length + broads.length < targetTreeCount; attempt++) {
      const wx = (rand() - 0.5) * (TERRAIN_W * 0.88);
      const wz = TERRAIN_OFFSET_Z + (rand() - 0.5) * (TERRAIN_D * 0.84);

      const sample = sampleCloudLonghuiWorld(wx, wz, {
        width: TERRAIN_W,
        depth: TERRAIN_D,
        offsetY: TERRAIN_OFFSET_Y,
        offsetZ: TERRAIN_OFFSET_Z,
        elevationScale: TERRAIN_ELEV_SCALE,
      });

      if (sample.distRiver < 0.095) continue;
      if (sample.slope > 0.58) continue;
      if (sample.height < 0.48 || sample.height > 5.25) continue;

      const hNorm = Math.min(1, sample.height / 5.4);
      const isPine = hNorm > 0.32 ? rand() < 0.82 : rand() < 0.54;
      const scale = (0.48 + rand() * 0.44) * (1.08 - hNorm * 0.26);
      const rotY = rand() * Math.PI * 2;

      // 保留贴图本身丰富松针/叶色细节，施加温和的阳坡/阴坡自然色偏
      const sunBias = Math.max(0, Math.min(1, (wx / TERRAIN_W + 0.5) * 0.55 + hNorm * 0.45));
      const c = new THREE.Color();
      if (isPine) {
        c.setRGB(
          0.66 + sunBias * 0.24 + (rand() - 0.5) * 0.08,
          0.74 + sunBias * 0.18 + (rand() - 0.5) * 0.08,
          0.7 + sunBias * 0.12 + (rand() - 0.5) * 0.06,
        );
        pines.push({ x: wx, y: sample.worldY - 0.16, z: wz, scale, rotY, color: c });
      } else {
        c.setRGB(
          0.7 + sunBias * 0.24 + (rand() - 0.5) * 0.1,
          0.76 + sunBias * 0.18 + (rand() - 0.5) * 0.08,
          0.66 + sunBias * 0.12 + (rand() - 0.5) * 0.08,
        );
        broads.push({ x: wx, y: sample.worldY - 0.16, z: wz, scale, rotY, color: c });
      }
    }

    return { pines, broads };
  }, [targetTreeCount]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (pineMeshRef.current) {
      forestData.pines.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.scale, t.scale * 1.12, t.scale);
        dummy.updateMatrix();
        pineMeshRef.current!.setMatrixAt(i, dummy.matrix);
        pineMeshRef.current!.setColorAt(i, t.color);
      });
      pineMeshRef.current.instanceMatrix.needsUpdate = true;
      if (pineMeshRef.current.instanceColor) pineMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (broadleafMeshRef.current) {
      forestData.broads.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.scale, t.scale * 0.96, t.scale);
        dummy.updateMatrix();
        broadleafMeshRef.current!.setMatrixAt(i, dummy.matrix);
        broadleafMeshRef.current!.setColorAt(i, t.color);
      });
      broadleafMeshRef.current.instanceMatrix.needsUpdate = true;
      if (broadleafMeshRef.current.instanceColor) broadleafMeshRef.current.instanceColor.needsUpdate = true;
    }
  }, [forestData]);

  useEffect(() => () => riverGeom.dispose(), [riverGeom]);
  useEffect(() => () => pineCardGeom.dispose(), [pineCardGeom]);
  useEffect(() => () => broadleafCardGeom.dispose(), [broadleafCardGeom]);
  useEffect(() => () => volCloudGeom.dispose(), [volCloudGeom]);
  useEffect(() => {
    return () => {
      pineTex.dispose();
      broadleafTex.dispose();
    };
  }, [pineTex, broadleafTex]);

  const peakPins = useMemo(() => {
    return PEAK_PIN_DEFS.map((def) => {
      const sample = sampleCloudLonghuiWorld(def.x, def.z, {
        width: TERRAIN_W,
        depth: TERRAIN_D,
        offsetY: TERRAIN_OFFSET_Y,
        offsetZ: TERRAIN_OFFSET_Z,
        elevationScale: TERRAIN_ELEV_SCALE,
      });
      return {
        ...def,
        pos: [def.x, Math.max(0.6, sample.worldY) + (def.lift ?? 0.9), def.z] as [number, number, number],
      };
    });
  }, []);

  const { mistPositions, villageLights } = useMemo(() => {
    const rand = mulberry32(9901);
    const pos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pos[i * 3] = (rand() - 0.5) * 38;
      pos[i * 3 + 1] = 0.8 + rand() * 7.2;
      pos[i * 3 + 2] = -2 + (rand() - 0.5) * 30;
    }

    const vList: number[] = [];
    for (let i = 0; i < 90 && vList.length < 48 * 3; i++) {
      const v = 0.14 + rand() * 0.62;
      const side = i % 2 === 0 ? -1 : 1;
      const u = getRiverCenterU(v) + side * (0.095 + rand() * 0.11);
      const wx = (u - 0.5) * TERRAIN_W;
      const wz = TERRAIN_OFFSET_Z - (v - 0.5) * TERRAIN_D;
      const s = sampleCloudLonghuiWorld(wx, wz, {
        width: TERRAIN_W,
        depth: TERRAIN_D,
        offsetY: TERRAIN_OFFSET_Y,
        offsetZ: TERRAIN_OFFSET_Z,
        elevationScale: TERRAIN_ELEV_SCALE,
      });
      if (s.height > 0.25 && s.height < 2.2) {
        vList.push(wx, s.worldY + 0.14, wz);
      }
    }
    return { mistPositions: pos, villageLights: new Float32Array(vList) };
  }, [particleCount]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    if (terrainMatRef.current) terrainMatRef.current.uniforms.uTime.value = t;
    if (waterMatRef.current) waterMatRef.current.uniforms.uTime.value = t;
    if (cloudRef1.current) cloudRef1.current.uniforms.uTime.value = t;
    if (cloudRef2.current) cloudRef2.current.uniforms.uTime.value = t + 14;
    if (volCloudMatRef.current) volCloudMatRef.current.uniforms.uTime.value = t;
    if (pineMatRef.current) pineMatRef.current.uniforms.uTime.value = t;
    if (broadleafMatRef.current) broadleafMatRef.current.uniforms.uTime.value = t;
    if (mistParticlesRef.current && !reducedMotion) {
      mistParticlesRef.current.rotation.y = t * 0.012;
    }
  });

  return (
    <group>
      <directionalLight position={[18, 12, -18]} intensity={1.35} color="#f5cfa0" />
      <hemisphereLight args={['#8aa4a8', '#15201c', 0.48]} />

      {/* 雪峰山脉主地形 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TERRAIN_OFFSET_Y, TERRAIN_OFFSET_Z]}>
        <planeGeometry args={[TERRAIN_W, TERRAIN_D, segs, segs]} />
        <shaderMaterial
          ref={terrainMatRef}
          vertexShader={mountainTerrainVertexShader}
          fragmentShader={mountainTerrainFragmentShader}
          uniforms={terrainUniforms}
        />
      </mesh>

      {/* Banana 3 交叉立体生态林海：湘中高山古松 + 崇木凼阔叶古树 */}
      {forestData.pines.length > 0 && (
        <instancedMesh
          ref={pineMeshRef}
          args={[pineCardGeom, undefined, forestData.pines.length]}
          frustumCulled={false}
        >
          <shaderMaterial
            ref={pineMatRef}
            vertexShader={foliageCardVertexShader}
            fragmentShader={foliageCardFragmentShader}
            uniforms={pineUniforms}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}
      {forestData.broads.length > 0 && (
        <instancedMesh
          ref={broadleafMeshRef}
          args={[broadleafCardGeom, undefined, forestData.broads.length]}
          frustumCulled={false}
        >
          <shaderMaterial
            ref={broadleafMatRef}
            vertexShader={foliageCardVertexShader}
            fragmentShader={foliageCardFragmentShader}
            uniforms={broadleafUniforms}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* 三重递进水墨青绿远山脊层 */}
      {distantRidges.map((layer, idx) => (
        <mesh key={idx} position={[0, layer.y, layer.z]}>
          <planeGeometry args={[layer.w, layer.h, 1, 1]} />
          <shaderMaterial
            vertexShader={distantRidgeVertexShader}
            fragmentShader={distantRidgeFragmentShader}
            uniforms={layer.uniforms}
            transparent
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* 路线 C 真实波光菲涅尔资水河道 */}
      <mesh
        geometry={riverGeom}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TERRAIN_OFFSET_Y + 0.16, TERRAIN_OFFSET_Z]}
      >
        <shaderMaterial
          ref={waterMatRef}
          vertexShader={waterRippleVertexShader}
          fragmentShader={waterRippleFragmentShader}
          uniforms={waterUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 低空流动云瀑底雾层 1 & 2 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.05, -3.2]}>
        <planeGeometry args={[42, 36, 1, 1]} />
        <shaderMaterial
          ref={cloudRef1}
          vertexShader={cloudMistVertexShader}
          fragmentShader={cloudMistFragmentShader}
          uniforms={cloudUniforms1}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0.22]} position={[1.2, 2.25, -6.5]}>
        <planeGeometry args={[38, 30, 1, 1]} />
        <shaderMaterial
          ref={cloudRef2}
          vertexShader={cloudMistVertexShader}
          fragmentShader={cloudMistFragmentShader}
          uniforms={cloudUniforms2}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 缠绕雪峰山腰的立体柔边体积云团群 */}
      <mesh geometry={volCloudGeom} frustumCulled={false}>
        <shaderMaterial
          ref={volCloudMatRef}
          vertexShader={volumetricCloudVertexShader}
          fragmentShader={volumetricCloudFragmentShader}
          uniforms={volCloudUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 破晓金日柔和无边界霞光（径向高斯羽化贴图，彻底消除同心圆硬边与硬切光柱） */}
      <group position={[14.5, 11.4, -34]}>
        <sprite scale={[26, 18, 1]}>
          <spriteMaterial
            map={glowOrbTex}
            color="#f5c97a"
            transparent
            opacity={0.46}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
        <sprite scale={[9.5, 9.5, 1]}>
          <spriteMaterial
            map={glowOrbTex}
            color="#fff2cc"
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      </group>
      {/* 柔边羽化晨光散射薄纱（彻底避免任何矩形直边切割） */}
      <sprite position={[3.2, 6.2, -16]} scale={[24, 14, 1]}>
        <spriteMaterial
          map={glowOrbTex}
          color="#f2cf8c"
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* 谷间柔光远村灯火（彻底消除方块硬点） */}
      {villageLights.length > 0 && (
        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[villageLights, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={glowOrbTex}
            color="#ffd88c"
            size={0.42}
            transparent
            opacity={0.94}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}

      {/* 柔边晨雾微光尘粒 */}
      <points ref={mistParticlesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[mistPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={glowOrbTex}
          color="#e8efe9"
          size={0.18}
          transparent
          opacity={0.36}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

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
                <div style={{ fontSize: 12, letterSpacing: '0.12em', fontWeight: 600 }}>
                  {pin.label}
                </div>
                <div style={{ fontSize: 10, color: '#E5BE7D', opacity: 0.92 }}>{pin.sub}</div>
              </button>
            </Html>
          </group>
        ))}
    </group>
  );
};
