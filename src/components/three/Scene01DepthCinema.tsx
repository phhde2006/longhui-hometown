import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  depthParallaxFragmentShader,
  depthParallaxVertexShader,
} from '../../shaders/depthParallaxShader';
import {
  volumetricCloudFragmentShader,
  volumetricCloudVertexShader,
} from '../../shaders/cloudMistShader';
import { getGlowOrbTexture } from '../../utils/proceduralTextures';
import { useJourneyStore } from '../../store/useJourneyStore';
import { pointerNdcRef } from '../../store/pointerRef';
import { useMobileViewport } from '../../hooks/useMobileViewport';
import { SceneId } from '../../data/types';

/**
 * 路线 D 独立引擎：SCENE 01「云上隆回 · 航拍景深画卷版」
 * - Banana 3 16:9 雪峰山破晓云海航拍大片 + 高精度深度图三维曲面置换
 * - 鼠标 / 陀螺仪实时立体视差 + 滚轮缓慢推进景深呼吸感
 * - 曲面之上叠加实时三维流动体积云团、斜射破晓丁达尔光束、柔边微光尘与 5 处可点击隆回文化地标
 */

interface CinemaPinDef {
  id: string;
  label: string;
  sub: string;
  pos: [number, number, number];
  targetScene: SceneId;
}

const CINEMA_PINS: CinemaPinDef[] = [
  {
    id: 'cp-huayao',
    label: '虎形山 · 花瑶云寨',
    sub: '1,380m · 挑花与古树林',
    pos: [-5.6, 1.55, 0.85],
    targetScene: 'huayao-mountain',
  },
  {
    id: 'cp-baima',
    label: '白马山 · 顶心堂',
    sub: '1,781m · 湘中第一峰',
    pos: [-1.1, 2.75, 0.35],
    targetScene: 'valley-echo',
  },
  {
    id: 'cp-weiyuan',
    label: '司门前 · 魏源故居',
    sub: '学堂湾 · 海国图志',
    pos: [4.6, 1.95, 0.55],
    targetScene: 'weiyuan-world',
  },
  {
    id: 'cp-tantou',
    label: '滩头古镇',
    sub: '资水畔 · 年画与古纸',
    pos: [3.2, -0.55, 1.25],
    targetScene: 'tantou-paper-fire',
  },
  {
    id: 'cp-human',
    label: '桃花坪 · 人间隆回',
    sub: '四季风物与时空地图',
    pos: [-1.5, -1.65, 1.45],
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

export const Scene01DepthCinema: React.FC = () => {
  const { viewport } = useThree();
  const quality = useJourneyStore((s) => s.quality);
  const { isMobile } = useMobileViewport();
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const hasEnteredWorld = useJourneyStore((s) => s.hasEnteredWorld);
  const setActiveScene = useJourneyStore((s) => s.setActiveScene);

  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  const cloudMatRef = useRef<THREE.ShaderMaterial>(null);
  const dustRef = useRef<THREE.Points>(null);
  const smoothParallax = useRef(new THREE.Vector2(0, 0));

  const segW = quality === 'high' ? 160 : quality === 'medium' ? 112 : 64;
  const segH = quality === 'high' ? 90 : quality === 'medium' ? 64 : 36;
  const cloudCount = quality === 'high' ? 42 : quality === 'medium' ? 26 : 14;
  const dustCount = quality === 'high' ? 320 : quality === 'medium' ? 180 : 90;

  // 加载 Banana 3 雪峰山航拍宽银幕大片与对应深度图
  const { colorTex, depthTex } = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const cTex = loader.load('/assets/cinema/cloud-longhui-aerial.webp');
    cTex.colorSpace = THREE.SRGBColorSpace;
    cTex.minFilter = THREE.LinearMipmapLinearFilter;
    cTex.magFilter = THREE.LinearFilter;

    const dTex = loader.load('/assets/cinema/depth-cloud-longhui.webp');
    dTex.minFilter = THREE.LinearFilter;
    dTex.magFilter = THREE.LinearFilter;
    return { colorTex: cTex, depthTex: dTex };
  }, []);

  const glowOrbTex = useMemo(() => getGlowOrbTexture(), []);

  const uniforms = useMemo(
    () => ({
      uColorMap: { value: colorTex },
      uDepthMap: { value: depthTex },
      uDisplacement: { value: 2.35 },
      uTime: { value: 0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uParallaxStrength: { value: 0.032 },
      uExposure: { value: 1.04 },
      uAtmosphereColor: { value: new THREE.Color('#27363a') },
      uAtmosphereStrength: { value: 0.14 },
      uOpacity: { value: 1.0 },
    }),
    [colorTex, depthTex],
  );

  // 叠加于航拍群峰之间的立体柔边流云
  const volCloudGeom = useMemo(() => {
    const rand = mulberry32(1904305);
    const base = new THREE.PlaneGeometry(1, 1);
    const inst = new THREE.InstancedBufferGeometry();
    inst.index = base.index;
    inst.attributes.position = base.attributes.position;
    inst.attributes.uv = base.attributes.uv;

    const offsets = new Float32Array(cloudCount * 3);
    const scaleSeeds = new Float32Array(cloudCount * 3);

    for (let i = 0; i < cloudCount; i++) {
      offsets[i * 3] = (rand() - 0.5) * 19;
      offsets[i * 3 + 1] = -2.6 + rand() * 4.4;
      offsets[i * 3 + 2] = 0.65 + rand() * 2.1;

      const sx = 3.6 + rand() * 4.2;
      scaleSeeds[i * 3] = sx;
      scaleSeeds[i * 3 + 1] = sx * (0.34 + rand() * 0.16);
      scaleSeeds[i * 3 + 2] = rand();
    }

    inst.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    inst.setAttribute('aScaleSeed', new THREE.InstancedBufferAttribute(scaleSeeds, 3));
    inst.instanceCount = cloudCount;
    base.dispose();
    return inst;
  }, [cloudCount]);

  const volCloudUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uShadowColor: { value: new THREE.Color('#3b4e54') },
      uLitColor: { value: new THREE.Color('#d2dad4') },
      uSunHighlight: { value: new THREE.Color('#f7dca4') },
      uGlobalOpacity: { value: 0.36 },
    }),
    [],
  );

  const dustPositions = useMemo(() => {
    const rand = mulberry32(430511);
    const arr = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      arr[i * 3] = (rand() - 0.5) * 18;
      arr[i * 3 + 1] = (rand() - 0.5) * 10;
      arr[i * 3 + 2] = 1.2 + rand() * 3.8;
    }
    return arr;
  }, [dustCount]);

  useEffect(() => {
    return () => {
      colorTex.dispose();
      depthTex.dispose();
      volCloudGeom.dispose();
    };
  }, [colorTex, depthTex, volCloudGeom]);

  // 确保在任何宽屏与竖屏下始终满幅覆盖无黑边（按 16:9 画面 Cover 适配）
  const planeDims = useMemo(() => {
    const imgAspect = 16 / 9;
    const minH = Math.max(10.8, viewport.height * 1.42);
    const minW = Math.max(19.2, viewport.width * 1.42);
    if (minW / minH > imgAspect) {
      return [minW, minW / imgAspect] as [number, number];
    }
    return [minH * imgAspect, minH] as [number, number];
  }, [viewport.width, viewport.height]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();

    const targetX = reducedMotion ? 0 : pointerNdcRef.x;
    const targetY = reducedMotion ? 0 : pointerNdcRef.y;
    const ease = 1 - Math.exp(-3.6 * dt);
    smoothParallax.current.x += (targetX - smoothParallax.current.x) * ease;
    smoothParallax.current.y += (targetY - smoothParallax.current.y) * ease;

    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t;
      shaderRef.current.uniforms.uParallax.value.copy(smoothParallax.current);
    }
    if (cloudMatRef.current) {
      cloudMatRef.current.uniforms.uTime.value = t * 0.85;
    }
    if (dustRef.current && !reducedMotion) {
      dustRef.current.position.x = Math.sin(t * 0.18) * 0.45;
      dustRef.current.position.y = Math.cos(t * 0.14) * 0.25;
    }
  });

  return (
    <group position={[0, 0.2, 0]}>
      {/* 主景深置换宽银幕曲面 */}
      <mesh position={[0, 0, -1.6]}>
        <planeGeometry args={[planeDims[0], planeDims[1], segW, segH]} />
        <shaderMaterial
          ref={shaderRef}
          vertexShader={depthParallaxVertexShader}
          fragmentShader={depthParallaxFragmentShader}
          uniforms={uniforms}
          transparent
        />
      </mesh>

      {/* 叠加实时立体山岚流云 */}
      <mesh geometry={volCloudGeom} frustumCulled={false}>
        <shaderMaterial
          ref={cloudMatRef}
          vertexShader={volumetricCloudVertexShader}
          fragmentShader={volumetricCloudFragmentShader}
          uniforms={volCloudUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 柔边羽化破晓霞光散射（无硬边直切光柱） */}
      <sprite position={[5.6, 3.4, 1.8]} scale={[14, 9, 1]}>
        <spriteMaterial
          map={glowOrbTex}
          color="#f7d594"
          transparent
          opacity={0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* 柔边微光晨尘 */}
      <points ref={dustRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={glowOrbTex}
          color="#f2dfb8"
          size={0.18}
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* 5 处精准空间纵深可点击文化地标（手机端改由底部横滑胶囊导览，杜绝遮挡） */}
      {hasEnteredWorld &&
        !isMobile &&
        CINEMA_PINS.map((pin) => (
          <group key={pin.id} position={pin.pos}>
            <mesh position={[0, -0.35, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.7, 6]} />
              <meshBasicMaterial color="#E9E1D0" transparent opacity={0.55} />
            </mesh>
            <mesh>
              <octahedronGeometry args={[0.09, 0]} />
              <meshBasicMaterial color="#F2C879" />
            </mesh>
            <Html distanceFactor={13} position={[0, 0.28, 0]} center>
              <button
                type="button"
                aria-label={`进入${pin.label}（${pin.sub}）`}
                onClick={() => setActiveScene(pin.targetScene)}
                style={{
                  background: 'rgba(13, 18, 20, 0.9)',
                  border: '1px solid rgba(233, 225, 208, 0.38)',
                  color: '#F2EBE0',
                  padding: '5px 10px',
                  cursor: 'pointer',
                  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
                  whiteSpace: 'nowrap',
                  textAlign: 'left',
                  fontFamily: 'var(--font-serif-cn)',
                }}
              >
                <div style={{ fontSize: 12, letterSpacing: '0.12em', fontWeight: 600 }}>
                  {pin.label}
                </div>
                <div style={{ fontSize: 10, color: '#E8C178', opacity: 0.92 }}>{pin.sub}</div>
              </button>
            </Html>
          </group>
        ))}
    </group>
  );
};
