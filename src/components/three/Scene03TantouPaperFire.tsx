import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { xuanPaperFragmentShader, xuanPaperVertexShader } from '../../shaders/xuanPaperShader';
import {
  woodblockInkFragmentShader,
  woodblockInkVertexShader,
} from '../../shaders/woodblockInkShader';
import { useJourneyStore } from '../../store/useJourneyStore';
import { TANTOU_PLATES } from '../../data/tantouPrints';
import { soundEngine } from '../../audio/SoundEngine';

export const Scene03TantouPaperFire: React.FC = () => {
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const quality = useJourneyStore((s) => s.quality);
  const setActiveLab = useJourneyStore((s) => s.setActiveLab);
  const plateIdx = useJourneyStore((s) => s.selectedTantouPlateIndex);

  const [stamping, setStamping] = useState(false);
  const [stampPasses, setStampPasses] = useState(1);

  const paperMatRef = useRef<THREE.ShaderMaterial>(null);
  const deskPaperMatRef = useRef<THREE.ShaderMaterial>(null);
  const woodMatRef = useRef<THREE.ShaderMaterial>(null);
  const blockGroupRef = useRef<THREE.Group>(null);
  const emberRef = useRef<THREE.Points>(null);

  const activePlate = TANTOU_PLATES[plateIdx] || TANTOU_PLATES[0];

  // 创建 1x1 占位白纹理以防首次加载瞬间 sampler2D 未绑定
  const fallbackTex = useMemo(() => {
    const data = new Uint8Array([245, 238, 224, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }, []);

  const paperUniforms = useMemo(
    () => ({
      uPaperColor: { value: new THREE.Color('#F3EBD8') },
      uInkColor: { value: new THREE.Color('#C62F25') },
      uTime: { value: 0 },
      uBend: { value: 0.24 },
      uInkSpread: { value: 0.94 },
      uPrintMap: { value: fallbackTex as THREE.Texture },
      uHasMap: { value: 0 },
    }),
    [fallbackTex],
  );

  const deskPaperUniforms = useMemo(
    () => ({
      uPaperColor: { value: new THREE.Color('#F3EAD7') },
      uInkColor: { value: new THREE.Color('#C62F25') },
      uTime: { value: 0 },
      uBend: { value: 0.0 },
      uInkSpread: { value: 0.55 },
      uPrintMap: { value: fallbackTex as THREE.Texture },
      uHasMap: { value: 0 },
    }),
    [fallbackTex],
  );

  const woodUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWoodColor: { value: new THREE.Color('#4a2d1e') },
      uPigmentColor: { value: new THREE.Color('#C62F25') },
      uPressIntensity: { value: 0.72 },
      uPlateMap: { value: fallbackTex as THREE.Texture },
      uHasMap: { value: 0 },
    }),
    [fallbackTex],
  );

  // 动态加载 Banana 3 高清滩头年画纹理并绑定到悬垂竹宣纸、案台底纸与反像老梨木雕版
  useEffect(() => {
    let active = true;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();

    loader.load(activePlate.imagePath, (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      loadedTex = tex;

      if (paperMatRef.current) {
        paperMatRef.current.uniforms.uPrintMap.value = tex;
        paperMatRef.current.uniforms.uHasMap.value = 1;
      }
      if (deskPaperMatRef.current) {
        deskPaperMatRef.current.uniforms.uPrintMap.value = tex;
        deskPaperMatRef.current.uniforms.uHasMap.value = 1;
      }
      if (woodMatRef.current) {
        woodMatRef.current.uniforms.uPlateMap.value = tex;
        woodMatRef.current.uniforms.uHasMap.value = 1;
      }
    });

    setStampPasses(1);
    return () => {
      active = false;
      if (loadedTex) loadedTex.dispose();
    };
  }, [activePlate.imagePath]);

  useEffect(() => {
    return () => {
      fallbackTex.dispose();
    };
  }, [fallbackTex]);

  const emberCount = quality === 'low' ? 180 : 520;
  const emberPos = useMemo(() => {
    const arr = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 14;
      arr[i * 3 + 1] = -1.5 + Math.random() * 7;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    return arr;
  }, [emberCount]);

  const stampAnimRef = useRef(0);

  useFrame((state, rawDelta) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    stampAnimRef.current = THREE.MathUtils.lerp(
      stampAnimRef.current,
      stamping ? 1 : 0,
      1 - Math.exp(-9 * dt),
    );

    if (paperMatRef.current) {
      paperMatRef.current.uniforms.uTime.value = t;
      paperMatRef.current.uniforms.uInkSpread.value = 0.92 + stampAnimRef.current * 0.08;
    }
    if (deskPaperMatRef.current) {
      deskPaperMatRef.current.uniforms.uTime.value = t;
      const targetReveal = Math.min(1, 0.34 + stampPasses * 0.22 + stampAnimRef.current * 0.14);
      deskPaperMatRef.current.uniforms.uInkSpread.value = THREE.MathUtils.lerp(
        deskPaperMatRef.current.uniforms.uInkSpread.value,
        targetReveal,
        1 - Math.exp(-6 * dt),
      );
    }
    if (woodMatRef.current) {
      woodMatRef.current.uniforms.uTime.value = t;
      woodMatRef.current.uniforms.uPressIntensity.value = 0.65 + stampAnimRef.current * 0.35;
    }
    if (blockGroupRef.current) {
      // 点击木版模拟下压拓印到案台竹宣纸的真实落版回弹动作
      const hoverFloat = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.045;
      blockGroupRef.current.position.y = 0.78 - stampAnimRef.current * 0.95 + hoverFloat;
      blockGroupRef.current.rotation.x = stampAnimRef.current * -0.22;
      if (!reducedMotion) {
        blockGroupRef.current.rotation.y = Math.sin(t * 0.32) * 0.09 * (1 - stampAnimRef.current);
      }
    }
    if (emberRef.current && !reducedMotion) {
      emberRef.current.position.y = Math.sin(t * 0.35) * 0.25;
      emberRef.current.rotation.y = t * 0.04;
    }
  });

  const handleStampClick = () => {
    setStamping(true);
    setStampPasses((p) => (p >= 4 ? 1 : p + 1));
    soundEngine.playWoodblockPress(0.88);
    window.setTimeout(() => setStamping(false), 380);
  };

  return (
    <group>
      {/* 暖色工坊主灯与火光 */}
      <pointLight position={[0, 3.8, 3.2]} color="#ffcb8e" intensity={2.1} distance={18} />
      <pointLight position={[-4.2, 2.0, 2.0]} color="#e0704a" intensity={1.35} distance={14} />

      {/* 左侧悬垂手工竹宣纸（高清滩头年画正印成品 + 水平横挂木轴） */}
      <group position={[-2.55, 1.92, -0.55]} rotation={[0, 0.3, 0]}>
        <mesh position={[0, 1.98, 0.03]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.048, 0.048, 3.25, 12]} />
          <meshStandardMaterial color="#593a24" roughness={0.82} />
        </mesh>
        <mesh>
          <planeGeometry args={[2.95, 3.93, 28, 32]} />
          <shaderMaterial
            ref={paperMatRef}
            vertexShader={xuanPaperVertexShader}
            fragmentShader={xuanPaperFragmentShader}
            uniforms={paperUniforms}
            transparent
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* 右侧古法抄纸竹帘与晾纸架意象 */}
      <group position={[3.55, 1.45, -1.1]} rotation={[0, -0.34, 0.03]}>
        <mesh>
          <boxGeometry args={[2.55, 3.45, 0.07]} />
          <meshStandardMaterial color="#59402a" roughness={0.86} />
        </mesh>
        {Array.from({ length: 16 }, (_, i) => (
          <mesh key={i} position={[0, -1.55 + i * 0.205, 0.05]}>
            <boxGeometry args={[2.38, 0.024, 0.02]} />
            <meshStandardMaterial color="#ba945d" roughness={0.72} />
          </mesh>
        ))}
      </group>

      {/* 中央厚重工坊老木案台 */}
      <mesh position={[0, -0.62, 0.45]}>
        <boxGeometry args={[6.6, 0.36, 3.8]} />
        <meshStandardMaterial color="#2a1d16" roughness={0.86} />
      </mesh>

      {/* 案台上的天应石粉竹宣底纸（随木版点击按压逐层显影正像高清年画） */}
      <mesh position={[0, -0.43, 0.48]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.25, 3.0, 8, 8]} />
        <shaderMaterial
          ref={deskPaperMatRef}
          vertexShader={xuanPaperVertexShader}
          fragmentShader={xuanPaperFragmentShader}
          uniforms={deskPaperUniforms}
          transparent
        />
      </mesh>

      {/* 悬浮可按压老梨木雕版（真实水平镜像反刻浮雕 + 朱砂松烟墨光泽） */}
      <group
        ref={blockGroupRef}
        position={[0, 0.78, 0.48]}
        onClick={handleStampClick}
        onDoubleClick={() => setActiveLab('print')}
      >
        <mesh rotation={[-Math.PI / 2 + 0.28, 0, 0]}>
          <boxGeometry args={[2.16, 2.88, 0.2]} />
          <shaderMaterial
            ref={woodMatRef}
            vertexShader={woodblockInkVertexShader}
            fragmentShader={woodblockInkFragmentShader}
            uniforms={woodUniforms}
          />
        </mesh>
      </group>

      {/* 纸屑与朱砂火星粒子 */}
      <points ref={emberRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[emberPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#e4874c"
          size={0.07}
          transparent
          opacity={0.68}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
};
