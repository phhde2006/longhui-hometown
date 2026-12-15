import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HUAYAO_MOTIFS } from '../../data/huayaoMotifs';
import { Model, Solid, P, cos, sin, useGeometry } from './craft/Model';
import { Studio } from './craft/Studio';
import { useJourneyStore } from '../../store/useJourneyStore';
import { pointerNdcRef } from '../../store/pointerRef';
import { soundEngine } from '../../audio/SoundEngine';

const SLOT_COLORS: Record<number, string> = {
  1: '#F3EEE3', // 筒裙后片白纱
  2: '#CF362A', // 花瑶朱砂红
  3: '#E8B135', // 明黄
  4: '#2F77B3', // 晴空钴蓝
};

const clothZ = (x: number, y: number) =>
  (1 - (y * y) / 5.0625) *
  (0.082 * cos(x * 2.02) + 0.026 * sin(7 * x + y * 0.72) + 0.015 * cos(x * 13) - 0.043);
function textile() {
  const m = new Model(),
    frame = new Model(),
    rust = '#b63524',
    gold = '#d9a85d',
    indigo = '#192738';
  for (const s of [-1, 1]) {
    m.grid(128, 72, (u, v) => {
      const x = (u - 0.5) * 4.45,
        y = (v - 0.5) * 4.5;
      return [[x, y, clothZ(x, y) + (s - 1) * 0.024], indigo, 0.78 + m.rand() * 0.37];
    });
    m.grid(84, 1, (u, v) => {
      const y = (u - 0.5) * 4.5;
      return [[s * 2.225, y, clothZ(s * 2.225, y) - 0.048 * v], indigo];
    });
    const y = s * 2.25;
    frame.rod([-2.82, y, 0], [2.82, y, 0], 0.098, '#693720', 0.098, 24);
    frame.rod([-2.23, y, 0], [2.23, y, 0], 0.113, indigo, 0.113, 28);
    for (const q of [-1, 1]) {
      for (const x of [2.28, 2.36, 2.71, 2.78])
        frame.rod([x * q, y, 0], [(x + 0.034) * q, y, 0], 0.127, gold, 0.127, 16);
      frame.lump([2.86 * q, y, 0], [0.103, 0.142, 0.142], '#713723', 2, 0);
    }
    for (const vertical of [true, false]) {
      function pt(k: number, w: number): P {
        const [x, y] = vertical ? [w * s, k] : [k, w * s];
        return [x, y, clothZ(x, y) + 0.023];
      }
      for (const w of [1.891, 1.953, 2.083, 2.149, 2.19]) {
        const line = Array.from({ length: 74 }, (_, i) => pt((i / 73 - 0.5) * 4.4, w));
        m.tube(
          line,
          w === 1.953 || w === 2.149 ? 0.028 : 0.011,
          w === 2.149 || w === 1.953 ? rust : gold,
          5,
        );
      }
      for (let j = -12; j <= 12; j++) {
        const k = j * 0.15;
        m.tube(
          [pt(k - 0.075, 2.021), pt(k, 1.958), pt(k + 0.075, 2.021), pt(k, 2.084), pt(k - 0.075, 2.021)],
          0.012,
          j % 2 ? '#ead7aa' : rust,
          4,
        );
      }
    }
    for (let j = 0; j < 13; j++) {
      const x = s * (2.298 + 0.033 * m.rand());
      m.tube(
        [
          [x, -2.26, 0],
          [x, -2.428, 0.046],
          [x + 0.152 * m.rand() * s, -2.76 - m.rand() * 0.135, 0.086],
        ],
        0.011,
        j % 4 ? rust : gold,
      );
    }
  }
  for (let k = -105; k <= 105; k++) {
    const x = k * 0.021;
    m.grid(1, 18, (u, v) => {
      const y = (v - 0.5) * 4.34;
      return [[x + 0.006 * u, y, clothZ(x, y) + 0.003], '#2c3b4a'];
    });
  }
  return [m.build(), frame.build()];
}
function stitch(high: boolean, upper: boolean) {
  const m = new Model();
  const strands = high ? 3 : 1;
  for (let j = 0; j < strands; j++) {
    const pts: P[] = Array.from({ length: 11 }, (_, k) => {
      const u = k / 10,
        a = 2 * Math.PI * (j / strands + u * 1.6);
      return [
        (u - 0.5) * 0.312,
        high ? 0.014 * cos(a) : 0,
        -0.022 + Math.pow(sin(Math.PI * u), 0.51) * (upper ? 0.106 : 0.058) + (high ? 0.013 * sin(a) : 0),
      ];
    });
    m.tube(pts, high ? 0.015 : 0.026, '#ffffff', high ? 5 : 6);
  }
  return m.build();
}
export const Scene02HuayaoMountain: React.FC = () => {
  const selectedMotifId = useJourneyStore((s) => s.selectedMotifId);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const quality = useJourneyStore((s) => s.quality);

  const [hoveredCloth, setHoveredCloth] = useState(false);
  const [explodeLocked, setExplodeLocked] = useState(false);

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
      const dirX = dist > 0.01 ? bx / dist : idx % 2 === 0 ? 0.5 : -0.5;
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

  const [fabric, wood] = useMemo(textile, []);
  const threads = useMemo(
    () => [stitch(quality === 'high', false), stitch(quality === 'high', true)],
    [quality],
  );
  useGeometry(threads[0]);
  useGeometry(threads[1]);
  const target = useRef(0),
    dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }, delta) => {
    const t = reducedMotion ? 0 : clock.elapsedTime;
    const goal = explodeLocked ? 1 : hoveredCloth && !reducedMotion ? 0.6 : 0;
    const prev = target.current;
    target.current = reducedMotion ? goal : THREE.MathUtils.damp(prev, goal, 6, Math.min(delta, 0.05));
    if (Math.abs(target.current - goal) < 0.0005) target.current = goal;
    const ex = target.current;
    for (const [layer, mesh] of [stitchMeshARef.current, stitchMeshBRef.current].entries()) {
      if (!mesh || (!ex && !prev && mesh.instanceColor)) continue;
      stitchUnits.forEach(({ bx: x, by: y, dirX, dirY, phase, color }, i) => {
        const slopeX = (clothZ(x + 0.01, y) - clothZ(x - 0.01, y)) * 50;
        const slopeY = (clothZ(x, y + 0.01) - clothZ(x, y - 0.01)) * 50;
        const lift = Math.max(
          0,
          1 - Math.hypot(x - pointerNdcRef.x * 2.7, y - pointerNdcRef.y * 2.3) / 1.7,
        );
        dummy.position.set(
          x + ex * 0.36 * dirX,
          y + ex * 0.36 * dirY,
          clothZ(x, y) + ex * (0.61 + 0.24 * layer + 0.22 * sin(phase + t) + 0.49 * lift),
        );
        dummy.rotation.set(
          Math.atan(slopeY) + ex * 0.15,
          -Math.atan(slopeX) + ex * 0.29,
          ((layer ? -1 : 1) * Math.PI) / 4 + ex * sin(phase) * 0.31,
        );
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });
  return (
    <>
      <Studio kind="loom" />
      <group ref={tapestryGroupRef} position={[0, 1.35, 0.2]}>
        <Solid geo={fabric} />
        <Solid geo={wood} />
        {threads.map((g, j) => (
          <instancedMesh
            key={motif.id + j + quality}
            geometry={g}
            args={[g, undefined, stitchUnits.length]}
            ref={j ? stitchMeshBRef : stitchMeshARef}
            frustumCulled={false}
          >
            <meshStandardMaterial roughness={0.63} />
          </instancedMesh>
        ))}
        <mesh
          position-z={0.14}
          onPointerOver={() => {
            setHoveredCloth(true);
            soundEngine.playStitchPluck(2);
          }}
          onPointerOut={() => setHoveredCloth(false)}
          onClick={() => {
            setExplodeLocked((v) => !v);
            setHoveredCloth(false);
            soundEngine.playStitchPluck(4);
          }}
        >
          <planeGeometry args={[4.45, 4.5]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
};
