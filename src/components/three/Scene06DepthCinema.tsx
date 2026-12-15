import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  depthParallaxFragmentShader,
  depthParallaxVertexShader,
} from '../../shaders/depthParallaxShader';
import {
  getGlowOrbTexture,
  getSoftSmokeTexture,
  getSparkStreakTexture,
} from '../../utils/proceduralTextures';
import { SeasonId, useJourneyStore } from '../../store/useJourneyStore';
import { pointerNdcRef } from '../../store/pointerRef';

/**
 * 路线 D 独立引擎：SCENE 06「人间隆回 · 四季航拍景深画卷版」
 * - 4 幅 Banana 3 隆回四季电影风物大片 + 对应高精度深度图三维置换曲面
 * - 切换春/夏/秋/冬时无缝切换深度置换大片，并叠加对应的实时三维动态微粒与光影：
 *   春：细密斜落春雨 + 烟雨轻雾
 *   夏：小沙江金白浮香流萤柔光球
 *   秋：漫天旋落暖金秋叶与微风浮尘
 *   冬：省级非遗「七江炭花舞」实时双环旋转炽热星火星弧 + 动态火光映照
 */

interface SeasonCinemaAsset {
  colorPath: string;
  depthPath: string;
  atmoColor: string;
  atmoStrength: number;
  displacement: number;
  particleColor: string;
}

const SEASON_CINEMA_ASSETS: Record<SeasonId, SeasonCinemaAsset> = {
  spring: {
    colorPath: '/assets/seasons/spring-rapeseed.webp',
    depthPath: '/assets/cinema/depth-spring.webp',
    atmoColor: '#25352d',
    atmoStrength: 0.14,
    displacement: 2.15,
    particleColor: '#d2e5dc',
  },
  summer: {
    colorPath: '/assets/seasons/summer-honeysuckle.webp',
    depthPath: '/assets/cinema/depth-summer.webp',
    atmoColor: '#1d3124',
    atmoStrength: 0.12,
    displacement: 2.05,
    particleColor: '#f7ef96',
  },
  autumn: {
    colorPath: '/assets/seasons/autumn-harvest.webp',
    depthPath: '/assets/cinema/depth-autumn.webp',
    atmoColor: '#362618',
    atmoStrength: 0.13,
    displacement: 2.1,
    particleColor: '#f0ab4a',
  },
  winter: {
    colorPath: '/assets/seasons/winter-charcoal-dance.webp',
    depthPath: '/assets/cinema/depth-winter.webp',
    atmoColor: '#1a1518',
    atmoStrength: 0.1,
    displacement: 2.2,
    particleColor: '#ffd485',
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

export const Scene06DepthCinema: React.FC = () => {
  const { viewport } = useThree();
  const season = useJourneyStore((s) => s.season);
  const quality = useJourneyStore((s) => s.quality);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);

  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  const weatherPointsRef = useRef<THREE.Points>(null);
  const mistPointsRef = useRef<THREE.Points>(null);
  const sparksRef = useRef<THREE.Points>(null);
  const smoothParallax = useRef(new THREE.Vector2(0, 0));

  const segW = quality === 'high' ? 150 : quality === 'medium' ? 104 : 60;
  const segH = quality === 'high' ? 84 : quality === 'medium' ? 60 : 34;
  const weatherCount = quality === 'high' ? 420 : quality === 'medium' ? 240 : 120;
  const sparkCount = quality === 'low' ? 220 : 540;

  // 优先加载当前季节彩图与深度图，其余 3 季在空闲时预热，减少进场瞬间并发带宽压力
  const loaderRef = useRef<THREE.TextureLoader | null>(null);
  const textureBankRef = useRef<
    Partial<Record<SeasonId, { color: THREE.Texture; depth: THREE.Texture }>>
  >({});

  const ensureSeasonTextures = (k: SeasonId) => {
    const existing = textureBankRef.current[k];
    if (existing) return existing;
    if (!loaderRef.current) {
      loaderRef.current = new THREE.TextureLoader();
    }
    const loader = loaderRef.current;
    const c = loader.load(SEASON_CINEMA_ASSETS[k].colorPath);
    c.colorSpace = THREE.SRGBColorSpace;
    c.minFilter = THREE.LinearMipmapLinearFilter;
    c.magFilter = THREE.LinearFilter;

    const d = loader.load(SEASON_CINEMA_ASSETS[k].depthPath);
    d.minFilter = THREE.LinearFilter;
    d.magFilter = THREE.LinearFilter;
    const pair = { color: c, depth: d };
    textureBankRef.current[k] = pair;
    return pair;
  };

  const initialPair = useMemo(
    () => ensureSeasonTextures(season), // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const glowOrbTex = useMemo(() => getGlowOrbTexture(), []);
  const smokeTex = useMemo(() => getSoftSmokeTexture(), []);
  const sparkTex = useMemo(() => getSparkStreakTexture(), []);

  const initialAsset = SEASON_CINEMA_ASSETS[season];
  const uniforms = useMemo(
    () => ({
      uColorMap: { value: initialPair.color },
      uDepthMap: { value: initialPair.depth },
      uDisplacement: { value: initialAsset.displacement },
      uTime: { value: 0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uParallaxStrength: { value: 0.03 },
      uExposure: { value: 1.04 },
      uAtmosphereColor: { value: new THREE.Color(initialAsset.atmoColor) },
      uAtmosphereStrength: { value: initialAsset.atmoStrength },
      uOpacity: { value: 1.0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // 空闲时预热其余 3 季贴图，保证切季依然瞬时顺滑
  useEffect(() => {
    const timer = window.setTimeout(() => {
      (Object.keys(SEASON_CINEMA_ASSETS) as SeasonId[]).forEach((k) => {
        ensureSeasonTextures(k);
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, []);

  // 季节切换时无缝更新主色图与深度图
  useEffect(() => {
    if (!shaderRef.current) return;
    const cfg = SEASON_CINEMA_ASSETS[season];
    const pair = ensureSeasonTextures(season);
    shaderRef.current.uniforms.uColorMap.value = pair.color;
    shaderRef.current.uniforms.uDepthMap.value = pair.depth;
    shaderRef.current.uniforms.uDisplacement.value = cfg.displacement;
    shaderRef.current.uniforms.uAtmosphereColor.value.set(cfg.atmoColor);
    shaderRef.current.uniforms.uAtmosphereStrength.value = cfg.atmoStrength;
  }, [season]);

  // 卸载释放所有已加载四季贴图显存
  useEffect(() => {
    return () => {
      (
        Object.values(textureBankRef.current) as Array<{ color: THREE.Texture; depth: THREE.Texture }>
      ).forEach((pair) => {
        pair.color.dispose();
        pair.depth.dispose();
      });
      textureBankRef.current = {};
    };
  }, []);

  const planeDims = useMemo(() => {
    const imgAspect = 16 / 9;
    const minH = Math.max(10.6, viewport.height * 1.42);
    const minW = Math.max(18.8, viewport.width * 1.42);
    if (minW / minH > imgAspect) {
      return [minW, minW / imgAspect] as [number, number];
    }
    return [minH * imgAspect, minH] as [number, number];
  }, [viewport.width, viewport.height]);

  const weatherPositions = useMemo(() => {
    const rand = mulberry32(430566);
    const arr = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      arr[i * 3] = (rand() - 0.5) * 18;
      arr[i * 3 + 1] = (rand() - 0.5) * 10;
      arr[i * 3 + 2] = 0.8 + rand() * 3.4;
    }
    return arr;
  }, [weatherCount]);

  const mistPositions = useMemo(() => {
    const rand = mulberry32(99173);
    const arr = new Float32Array(26 * 3);
    for (let i = 0; i < 26; i++) {
      arr[i * 3] = (rand() - 0.5) * 16;
      arr[i * 3 + 1] = -2.2 + rand() * 3.8;
      arr[i * 3 + 2] = 0.8 + rand() * 1.6;
    }
    return arr;
  }, []);

  // 冬夜七江炭花舞高能飞火数据
  const sparkData = useMemo(() => {
    const pos = new Float32Array(sparkCount * 3);
    const col = new Float32Array(sparkCount * 3);
    const meta = new Float32Array(sparkCount * 4);
    const rand = mulberry32(77998);
    for (let i = 0; i < sparkCount; i++) {
      meta[i * 4] = i % 2;
      meta[i * 4 + 1] = rand();
      meta[i * 4 + 2] = 1.6 + rand() * 2.8;
      meta[i * 4 + 3] = (rand() - 0.5) * 1.1;
    }
    return { pos, col, meta };
  }, [sparkCount]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();

    const ease = 1 - Math.exp(-3.6 * dt);
    smoothParallax.current.x += ((reducedMotion ? 0 : pointerNdcRef.x) - smoothParallax.current.x) * ease;
    smoothParallax.current.y += ((reducedMotion ? 0 : pointerNdcRef.y) - smoothParallax.current.y) * ease;

    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t;
      shaderRef.current.uniforms.uParallax.value.copy(smoothParallax.current);
    }

    if (mistPointsRef.current && !reducedMotion) {
      mistPointsRef.current.position.x = Math.sin(t * 0.22) * 0.85;
    }

    // 实时四季动态氛围粒子
    if (weatherPointsRef.current && !reducedMotion) {
      const attr = weatherPointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < weatherCount; i++) {
        if (season === 'spring') {
          arr[i * 3 + 1] -= dt * 3.8;
          arr[i * 3] -= dt * 0.65;
          if (arr[i * 3 + 1] < -5.2) {
            arr[i * 3 + 1] = 5.4;
            arr[i * 3] = ((i * 59) % 18) - 9;
          }
        } else if (season === 'summer') {
          arr[i * 3 + 1] += Math.sin(t * 1.5 + i) * dt * 0.35;
          arr[i * 3] += Math.cos(t * 0.9 + i * 0.7) * dt * 0.28;
        } else if (season === 'autumn') {
          arr[i * 3 + 1] -= dt * 0.72;
          arr[i * 3] += Math.sin(t * 1.4 + i) * dt * 0.7;
          if (arr[i * 3 + 1] < -5.2) arr[i * 3 + 1] = 5.4;
        } else {
          arr[i * 3 + 1] -= dt * 0.42;
          arr[i * 3] += Math.cos(t + i) * dt * 0.22;
          if (arr[i * 3 + 1] < -5.2) arr[i * 3 + 1] = 5.4;
        }
      }
      attr.needsUpdate = true;
    }

    // 冬夜叠加实时双环七江炭花舞星火雨，与背景大片交相辉映
    if (season === 'winter' && sparksRef.current) {
      const posAttr = sparksRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = sparksRef.current.geometry.getAttribute('color') as THREE.BufferAttribute;
      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;
      const spinAngle = t * (reducedMotion ? 0.5 : 3.9);
      const radius = 1.85;

      for (let i = 0; i < sparkCount; i++) {
        const arm = sparkData.meta[i * 4];
        const age = (sparkData.meta[i * 4 + 1] + t * (reducedMotion ? 0.14 : 1.05)) % 1;
        const speed = sparkData.meta[i * 4 + 2];
        const spread = sparkData.meta[i * 4 + 3];

        const emitAngle = spinAngle - age * 2.2 + arm * Math.PI;
        const ex = Math.cos(emitAngle) * radius;
        const ey = Math.sin(emitAngle) * radius;
        const tx = -Math.sin(emitAngle);
        const ty = Math.cos(emitAngle);

        pArr[i * 3] = 0.65 + ex + tx * age * speed + spread * age * 0.7;
        pArr[i * 3 + 1] = -0.25 + ey + ty * age * speed - age * age * 2.8;
        pArr[i * 3 + 2] = 1.65 + spread * age * 1.1;

        const heat = 1 - age;
        cArr[i * 3] = 1.0;
        cArr[i * 3 + 1] = Math.max(0.18, heat * 0.9);
        cArr[i * 3 + 2] = Math.max(0.05, heat * heat * 0.62);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  });

  const cfg = SEASON_CINEMA_ASSETS[season];

  return (
    <group position={[0, 0.2, 0]}>
      {/* 主四季景深宽银幕曲面 */}
      <mesh position={[0, 0, -1.5]}>
        <planeGeometry args={[planeDims[0], planeDims[1], segW, segH]} />
        <shaderMaterial
          ref={shaderRef}
          vertexShader={depthParallaxVertexShader}
          fragmentShader={depthParallaxFragmentShader}
          uniforms={uniforms}
          transparent
        />
      </mesh>

      {/* 春/秋柔和烟岚轻雾层 */}
      {(season === 'spring' || season === 'autumn') && (
        <points ref={mistPointsRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[mistPositions, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={smokeTex}
            color={season === 'spring' ? '#d8e4df' : '#ebd4b0'}
            size={3.2}
            transparent
            opacity={0.18}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}

      {/* 柔边四季微粒（春雨微光 / 夏夜流萤 / 秋风金屑 / 冬霜微星） */}
      <points ref={weatherPointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[weatherPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={glowOrbTex}
          color={cfg.particleColor}
          size={season === 'summer' ? 0.28 : season === 'spring' ? 0.14 : 0.22}
          transparent
          opacity={season === 'summer' ? 0.92 : 0.68}
          blending={season === 'summer' ? THREE.AdditiveBlending : THREE.NormalBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* 冬夜实时七江炭花舞高能流火星雨叠加层 */}
      {season === 'winter' && (
        <points ref={sparksRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[sparkData.pos, 3]} />
            <bufferAttribute attach="attributes-color" args={[sparkData.col, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={sparkTex}
            size={0.34}
            vertexColors
            transparent
            opacity={0.96}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}
    </group>
  );
};
