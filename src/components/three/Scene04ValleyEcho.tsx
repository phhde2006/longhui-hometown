import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  mountainTerrainFragmentShader,
  mountainTerrainVertexShader,
} from '../../shaders/mountainTerrainShader';
import { soundEngine } from '../../audio/SoundEngine';
import { useJourneyStore } from '../../store/useJourneyStore';

export const Scene04ValleyEcho: React.FC = () => {
  const quality = useJourneyStore((s) => s.quality);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);

  const terrainRef = useRef<THREE.ShaderMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const pulseLightRef = useRef<THREE.PointLight>(null);
  const ringsRef = useRef<THREE.Group>(null);

  const particleCount = quality === 'high' ? 1800 : quality === 'medium' ? 960 : 480;
  const segs = quality === 'high' ? 110 : 68;

  const terrainUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAudioEnergy: { value: 0.1 },
      uElevationScale: { value: 1.05 },
      uPlaneSize: { value: new THREE.Vector2(34, 34) },
      uColorLow: { value: new THREE.Color('#101d1d') },
      uColorMid: { value: new THREE.Color('#274742') },
      uColorHigh: { value: new THREE.Color('#6a9387') },
      uColorMist: { value: new THREE.Color('#101a1b') },
      uSunColor: { value: new THREE.Color('#E2B26B') },
      uContourOpacity: { value: 0.34 },
    }),
    [],
  );

  // 峡谷声波粒子初始阵列
  const { initialPositions, livePositions } = useMemo(() => {
    const base = new Float32Array(particleCount * 3);
    const live = new Float32Array(particleCount * 3);
    const cols = Math.ceil(Math.sqrt(particleCount));
    for (let i = 0; i < particleCount; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = ((c / cols) - 0.5) * 18;
      const z = ((r / cols) - 0.5) * 16 - 1.5;
      const y = 1.2 + Math.sin(x * 0.4) * Math.cos(z * 0.4) * 0.5;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      live[i * 3] = x;
      live[i * 3 + 1] = y;
      live[i * 3 + 2] = z;
    }
    return { initialPositions: base, livePositions: live };
  }, [particleCount]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const bins = soundEngine.getFrequencyData();
    const avg = soundEngine.getAverageEnergy();

    if (terrainRef.current) {
      terrainRef.current.uniforms.uTime.value = t;
      terrainRef.current.uniforms.uAudioEnergy.value = THREE.MathUtils.lerp(
        terrainRef.current.uniforms.uAudioEnergy.value,
        avg * 1.9,
        0.18,
      );
    }

    if (pulseLightRef.current) {
      pulseLightRef.current.intensity = 1.1 + avg * 4.5;
    }

    // 音频频谱实时驱动峡谷声纹粒子起伏
    if (particlesRef.current) {
      const attr = particlesRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        const bx = initialPositions[i * 3];
        const by = initialPositions[i * 3 + 1];
        const bz = initialPositions[i * 3 + 2];

        const radial = Math.hypot(bx, bz + 1.5);
        const binIndex = Math.min(bins.length - 1, Math.floor((radial / 12) * bins.length));
        const freqAmp = (bins[binIndex] || 0) / 255;

        const wave = Math.sin(radial * 1.15 - t * 2.6) * (0.18 + freqAmp * 1.45);
        arr[i * 3 + 1] = by + wave + freqAmp * 0.9;
      }
      attr.needsUpdate = true;
    }

    // 峡谷回声光环随声音扩散
    if (ringsRef.current && !reducedMotion) {
      ringsRef.current.children.forEach((child, idx) => {
        const phase = ((t * 0.35 + idx * 0.33) % 1);
        const s = 0.8 + phase * (5.2 + avg * 3.5);
        child.scale.set(s, s, 1);
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - phase) * (0.28 + avg * 0.55);
      });
    }
  });

  return (
    <group>
      <pointLight ref={pulseLightRef} position={[0, 4.5, -1.5]} color="#E2B26B" intensity={1.8} distance={24} />

      {/* 高山峡谷声场地形 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.8, -2]}>
        <planeGeometry args={[34, 34, segs, segs]} />
        <shaderMaterial
          ref={terrainRef}
          vertexShader={mountainTerrainVertexShader}
          fragmentShader={mountainTerrainFragmentShader}
          uniforms={terrainUniforms}
        />
      </mesh>

      {/* 音频 FFT 实时驱动声纹云粒子 */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[livePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#b8dcd0"
          size={0.085}
          transparent
          opacity={0.78}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* 山谷回声波纹环 */}
      <group ref={ringsRef} position={[0, 1.3, -1.5]} rotation={[-Math.PI / 2, 0, 0]}>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx}>
            <ringGeometry args={[0.96, 1.0, 64]} />
            <meshBasicMaterial color="#E2B26B" transparent opacity={0.32} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
