import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HUAYAO_MOTIFS } from '../../data/huayaoMotifs';
import {
  embroideryStitchFragmentShader,
  embroideryStitchVertexShader,
} from '../../shaders/embroideryStitchShader';
import { useJourneyStore } from '../../store/useJourneyStore';
import { pointerNdcRef } from '../../store/pointerRef';
import { soundEngine } from '../../audio/SoundEngine';

const SLOT_COLORS: Record<number, string> = {
  1: '#F3EEE3', // 筒裙后片白纱
  2: '#CF362A', // 花瑶朱砂红
  3: '#E8B135', // 明黄
  4: '#2F77B3', // 晴空钴蓝
};

export const Scene02HuayaoMountain: React.FC = () => {
  const selectedMotifId = useJourneyStore((s) => s.selectedMotifId);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const quality = useJourneyStore((s) => s.quality);

  const [hoveredCloth, setHoveredCloth] = useState(false);
  const [explodeLocked, setExplodeLocked] = useState(false);

  const clothMatRef = useRef<THREE.ShaderMaterial>(null);
  const tapestryGroupRef = useRef<THREE.Group>(null);
  const stitchMeshARef = useRef<THREE.InstancedMesh>(null);
  const stitchMeshBRef = useRef<THREE.InstancedMesh>(null);

  const motif = useMemo(
    () => HUAYAO_MOTIFS.find((m) => m.id === selectedMotifId) || HUAYAO_MOTIFS[0],
    [selectedMotifId],
  );

  // 生成当前纹样的三维针脚单元（每个格点由两条交叉的“清纱十字针”斜条构成）
  const stitchUnits = useMemo(() => {
    const cells = motif.generateCells();
    const half = (motif.gridSize - 1) / 2;
    const step = 0.24;
    return cells.map(([r, c, slot], idx) => {
      const bx = (c - half) * step;
      const by = (half - r) * step;
      const dist = Math.hypot(bx, by);
      const dirX = dist > 0.01 ? bx / dist : (idx % 2 === 0 ? 0.5 : -0.5);
      const dirY = dist > 0.01 ? by / dist : 0.5;
      return {
        bx,
        by,
        dirX,
        dirY,
        phase: (r * 0.43 + c * 0.61) % 6.28,
        color: new THREE.Color(SLOT_COLORS[slot] || '#F3EEE3'),
      };
    });
  }, [motif]);

  const clothUniforms = useMemo(
    () => ({
      uClothColor: { value: new THREE.Color('#172230') },
      uThreadColor: { value: new THREE.Color('#E8B135') },
      uTime: { value: 0 },
    }),
    [],
  );

  // 高山万贯冲梯田等高环
  const terraceRings = useMemo(() => {
    return Array.from({ length: 8 }, (_, idx) => ({
      radius: 4.5 + idx * 1.45,
      y: -1.6 - idx * 0.24,
      color: idx % 2 === 0 ? '#24362f' : '#2d433a',
    }));
  }, []);

  // 崇木凼古木寨木屋轮廓
  const villageHouses = useMemo(
    () => [
      { pos: [-5.8, -1.45, -3.5] as [number, number, number], scale: [1.1, 0.7, 0.8] as [number, number, number] },
      { pos: [-4.4, -1.25, -4.6] as [number, number, number], scale: [0.95, 0.62, 0.75] as [number, number, number] },
      { pos: [5.4, -1.4, -3.9] as [number, number, number], scale: [1.2, 0.74, 0.85] as [number, number, number] },
      { pos: [4.0, -1.15, -5.2] as [number, number, number], scale: [0.9, 0.58, 0.7] as [number, number, number] },
    ],
    [],
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const explodeRef = useRef(0);

  useFrame((state, rawDelta) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    if (clothMatRef.current) {
      clothMatRef.current.uniforms.uTime.value = t;
    }

    // 鼠标在画布游走或悬停织锦时，自动触发针脚向三维空间渐进拆解
    const pointerEnergy = Math.min(1, Math.hypot(pointerNdcRef.x, pointerNdcRef.y) * 0.92);
    const targetExplode = explodeLocked
      ? 1.0
      : hoveredCloth
      ? 0.82
      : pointerEnergy * 0.42;

    explodeRef.current = THREE.MathUtils.lerp(explodeRef.current, targetExplode, 1 - Math.exp(-5.0 * dt));

    if (tapestryGroupRef.current && !reducedMotion) {
      tapestryGroupRef.current.rotation.y = Math.sin(t * 0.25) * 0.14 + pointerNdcRef.x * 0.22;
      tapestryGroupRef.current.rotation.x = -pointerNdcRef.y * 0.1;
    }

    if (stitchMeshARef.current && stitchMeshBRef.current) {
      const ex = explodeRef.current;
      for (let i = 0; i < stitchUnits.length; i++) {
        const u = stitchUnits[i];
        // 计算与鼠标局部斥力
        const mx = pointerNdcRef.x * 2.4;
        const my = pointerNdcRef.y * 2.1;
        const distToMouse = Math.hypot(u.bx - mx, u.by - my);
        const localLift = Math.max(0, 1 - distToMouse / 1.8) * 1.15;

        const spread = ex * 0.45 + localLift * 0.35;
        const zOffset = 0.08 + ex * (0.65 + Math.sin(u.phase + t * 1.4) * 0.35) + localLift * 0.95;
        const x = u.bx + u.dirX * spread;
        const y = u.by + u.dirY * spread;

        // 斜线 A (/)
        dummy.position.set(x, y, zOffset);
        dummy.rotation.set(ex * 0.22, ex * 0.35, Math.PI / 4 + ex * Math.sin(u.phase) * 0.35);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stitchMeshARef.current.setMatrixAt(i, dummy.matrix);
        stitchMeshARef.current.setColorAt(i, u.color);

        // 斜线 B (\) 形成正宗十字交叉“清纱针法”
        dummy.position.set(x, y, zOffset + 0.025 + ex * 0.18);
        dummy.rotation.set(-ex * 0.18, -ex * 0.28, -Math.PI / 4 - ex * Math.cos(u.phase) * 0.35);
        dummy.updateMatrix();
        stitchMeshBRef.current.setMatrixAt(i, dummy.matrix);
        stitchMeshBRef.current.setColorAt(i, u.color);
      }
      stitchMeshARef.current.instanceMatrix.needsUpdate = true;
      stitchMeshBRef.current.instanceMatrix.needsUpdate = true;
      if (stitchMeshARef.current.instanceColor) stitchMeshARef.current.instanceColor.needsUpdate = true;
      if (stitchMeshBRef.current.instanceColor) stitchMeshBRef.current.instanceColor.needsUpdate = true;
    }
  });

  // 飘浮彩线星点
  const sparkCount = quality === 'low' ? 160 : 420;
  const sparkPositions = useMemo(() => {
    const arr = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 16;
      arr[i * 3 + 1] = -1.2 + Math.random() * 6.5;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    return arr;
  }, [sparkCount]);

  return (
    <group>
      {/* 悬浮三维花瑶挑花织锦（点击锁定/复原针脚三维拆解） */}
      <group
        ref={tapestryGroupRef}
        position={[0, 1.35, 0.2]}
        onPointerOver={() => {
          setHoveredCloth(true);
          soundEngine.playStitchPluck(2);
        }}
        onPointerOut={() => setHoveredCloth(false)}
        onClick={() => {
          setExplodeLocked((v) => !v);
          soundEngine.playStitchPluck(4);
        }}
      >
        {/* 藏青粗纱土布底面 */}
        <mesh>
          <planeGeometry args={[4.45, 4.45, 24, 24]} />
          <shaderMaterial
            ref={clothMatRef}
            vertexShader={embroideryStitchVertexShader}
            fragmentShader={embroideryStitchFragmentShader}
            uniforms={clothUniforms}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* 木质卷轴边框 */}
        <mesh position={[0, 2.28, 0.02]}>
          <cylinderGeometry args={[0.06, 0.06, 4.8, 12]} />
          <meshStandardMaterial color="#3c2a1e" roughness={0.7} />
        </mesh>
        <mesh position={[0, -2.28, 0.02]}>
          <cylinderGeometry args={[0.06, 0.06, 4.8, 12]} />
          <meshStandardMaterial color="#3c2a1e" roughness={0.7} />
        </mesh>

        {/* 独立可拆解三维十字针脚矩阵 */}
        <instancedMesh
          key={`${motif.id}-a-${stitchUnits.length}`}
          ref={stitchMeshARef}
          args={[undefined, undefined, stitchUnits.length]}
        >
          <boxGeometry args={[0.22, 0.048, 0.035]} />
          <meshStandardMaterial roughness={0.48} metalness={0.08} />
        </instancedMesh>
        <instancedMesh
          key={`${motif.id}-b-${stitchUnits.length}`}
          ref={stitchMeshBRef}
          args={[undefined, undefined, stitchUnits.length]}
        >
          <boxGeometry args={[0.22, 0.048, 0.035]} />
          <meshStandardMaterial roughness={0.48} metalness={0.08} />
        </instancedMesh>
      </group>

      {/* 万贯冲高山梯田环形山脊 */}
      <group position={[0, 0, -2.5]}>
        {terraceRings.map((ring, idx) => (
          <mesh key={idx} position={[0, ring.y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[ring.radius - 0.68, ring.radius, 64]} />
            <meshStandardMaterial color={ring.color} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>

      {/* 崇木凼古树与木屋剪影 */}
      {villageHouses.map((h, i) => (
        <group key={i} position={h.pos}>
          <mesh scale={h.scale}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#2a211b" roughness={0.9} />
          </mesh>
          <mesh position={[0, h.scale[1] * 0.72, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[h.scale[0] * 0.85, 0.55, 4]} />
            <meshStandardMaterial color="#1d1b1a" roughness={0.85} />
          </mesh>
          {/* 窗棂暖灯 */}
          <pointLight position={[0, 0.1, 0.6]} color="#f0b662" intensity={0.45} distance={3.5} />
        </group>
      ))}

      {/* 飘散丝线微粒 */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#E8B135" size={0.055} transparent opacity={0.48} />
      </points>
    </group>
  );
};
