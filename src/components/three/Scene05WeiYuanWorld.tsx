import { Model, Solid, P, sin, cos, tau, tint, useGeometry } from './craft/Model';
import { Studio } from './craft/Studio';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useJourneyStore } from '../../store/useJourneyStore';
import { WEIYUAN_BOOK_PAGES } from '../../data/weiyuanArchive';
import { soundEngine } from '../../audio/SoundEngine';
import {
  bookPageCurlFragmentShader,
  bookPageCurlVertexShader,
  bookStaticSpreadFragmentShader,
  bookStaticSpreadVertexShader,
} from '../../shaders/bookPageCurlShader';
import { buildAllWeiYuanBookTextures, createBookEdgeTexture } from '../../utils/weiyuanBookTextures';

/** 经纬度转三维球面坐标 */
function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const PAGE_W = 2.08;
const PAGE_H = 2.66;
const SPINE_LIFT = 0.085;
const TOTAL_PAGES = WEIYUAN_BOOK_PAGES.length;

export const Scene05WeiYuanWorld: React.FC = () => {
  const pageIndex = useJourneyStore((s) => s.weiyuanPageIndex);
  const setWeiyuanPageIndex = useJourneyStore((s) => s.setWeiyuanPageIndex);
  const worldMode = useJourneyStore((s) => s.weiyuanWorldMode);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);

  const bookRef = useRef<THREE.Group>(null);
  const globeRef = useRef<THREE.Group>(null);
  const turningMatRef = useRef<THREE.ShaderMaterial>(null);
  const leftPageMatRef = useRef<THREE.ShaderMaterial>(null);
  const rightPageMatRef = useRef<THREE.ShaderMaterial>(null);

  // 高清雕版图文贴图集与厚纸切口纹理
  const spreadTextures = useMemo(() => buildAllWeiYuanBookTextures(), []);
  const edgeTexture = useMemo(() => createBookEdgeTexture(), []);

  // 构建以 X-Z 平面展开且书脊对齐于 X=0 的高分段曲面翻页网格
  const { turnLeafGeom, leftSpreadGeom, rightSpreadGeom } = useMemo(() => {
    const tGeom = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 40, 26);
    tGeom.rotateX(-Math.PI / 2);
    tGeom.translate(PAGE_W * 0.5, 0, 0); // 左边缘精确锚定在 X=0 书脊线

    const lGeom = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 24, 16);
    lGeom.rotateX(-Math.PI / 2);
    lGeom.translate(-PAGE_W * 0.5, 0, 0);

    const rGeom = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 24, 16);
    rGeom.rotateX(-Math.PI / 2);
    rGeom.translate(PAGE_W * 0.5, 0, 0);

    return { turnLeafGeom: tGeom, leftSpreadGeom: lGeom, rightSpreadGeom: rGeom };
  }, []);

  useEffect(() => {
    return () => {
      turnLeafGeom.dispose();
      leftSpreadGeom.dispose();
      rightSpreadGeom.dispose();
      edgeTexture.dispose();
      spreadTextures.forEach((s) => {
        s.left.dispose();
        s.right.dispose();
      });
    };
  }, [turnLeafGeom, leftSpreadGeom, rightSpreadGeom, edgeTexture, spreadTextures]);

  // 实体翻页状态机：完整 0 -> 1 翻过 180° 后彻底落平贴合，绝不卡在半空
  const [displayedIdx, setDisplayedIdx] = useState(pageIndex);
  const [turnState, setTurnState] = useState<{
    active: boolean;
    fromIdx: number;
    toIdx: number;
    direction: 1 | -1;
  }>({
    active: false,
    fromIdx: pageIndex,
    toIdx: pageIndex,
    direction: 1,
  });

  const animRef = useRef({
    active: false,
    rawProgress: 0,
    direction: 1 as 1 | -1,
    toIdx: pageIndex,
  });

  // 当 store 中的 weiyuanPageIndex 变化时，启动一次完整的实体翻页
  useEffect(() => {
    const currentFrom = animRef.current.active ? animRef.current.toIdx : displayedIdx;
    if (pageIndex === currentFrom) return;

    if (reducedMotion) {
      animRef.current.active = false;
      animRef.current.toIdx = pageIndex;
      setTurnState({ active: false, fromIdx: pageIndex, toIdx: pageIndex, direction: 1 });
      setDisplayedIdx(pageIndex);
      return;
    }

    const dir: 1 | -1 = pageIndex > currentFrom ? 1 : -1;
    animRef.current = {
      active: true,
      rawProgress: 0,
      direction: dir,
      toIdx: pageIndex,
    };
    setTurnState({
      active: true,
      fromIdx: currentFrom,
      toIdx: pageIndex,
      direction: dir,
    });
  }, [pageIndex, displayedIdx, reducedMotion]);

  // 计算当前帧静止底层左/右页与活页正/反面的精确贴图对应关系
  const activeLeftTex = useMemo(() => {
    if (!turnState.active) return spreadTextures[displayedIdx].left;
    return turnState.direction === 1
      ? spreadTextures[turnState.fromIdx].left
      : spreadTextures[turnState.toIdx].left;
  }, [turnState, displayedIdx, spreadTextures]);

  const activeRightTex = useMemo(() => {
    if (!turnState.active) return spreadTextures[displayedIdx].right;
    return turnState.direction === 1
      ? spreadTextures[turnState.toIdx].right
      : spreadTextures[turnState.fromIdx].right;
  }, [turnState, displayedIdx, spreadTextures]);

  const turnFrontTex = useMemo(() => {
    if (!turnState.active) return spreadTextures[displayedIdx].right;
    return turnState.direction === 1
      ? spreadTextures[turnState.fromIdx].right
      : spreadTextures[turnState.toIdx].right;
  }, [turnState, displayedIdx, spreadTextures]);

  const turnBackTex = useMemo(() => {
    if (!turnState.active) return spreadTextures[displayedIdx].left;
    return turnState.direction === 1
      ? spreadTextures[turnState.toIdx].left
      : spreadTextures[turnState.fromIdx].left;
  }, [turnState, displayedIdx, spreadTextures]);

  const leftUniforms = useMemo(
    () => ({
      uMap: { value: activeLeftTex },
      uSide: { value: -1.0 },
      uSpineLift: { value: SPINE_LIFT },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const rightUniforms = useMemo(
    () => ({
      uMap: { value: activeRightTex },
      uSide: { value: 1.0 },
      uSpineLift: { value: SPINE_LIFT },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const turnUniforms = useMemo(
    () => ({
      uProgress: { value: 0.0 },
      uPageWidth: { value: PAGE_W },
      uSpineLift: { value: SPINE_LIFT },
      uFrontMap: { value: turnFrontTex },
      uBackMap: { value: turnBackTex },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // 实时同步贴图切换至着色器 uniform
  useEffect(() => {
    if (leftPageMatRef.current) leftPageMatRef.current.uniforms.uMap.value = activeLeftTex;
    if (rightPageMatRef.current) rightPageMatRef.current.uniforms.uMap.value = activeRightTex;
    if (turningMatRef.current) {
      turningMatRef.current.uniforms.uFrontMap.value = turnFrontTex;
      turningMatRef.current.uniforms.uBackMap.value = turnBackTex;
      turningMatRef.current.uniforms.uProgress.value = turnState.direction === 1 ? 0.0 : 1.0;
    }
  }, [activeLeftTex, activeRightTex, turnFrontTex, turnBackTex, turnState.direction]);

  // 从隆回司门前（27.47°N, 110.90°E）向南京/扬州、长崎、伦敦放射的思想航线
  const routeLines = useMemo(() => {
    const r = 2.15;
    const origin = latLonToVec3(27.4764, 110.899, r);
    const targets = [
      latLonToVec3(32.39, 119.41, r), // 扬州絜园
      latLonToVec3(32.75, 129.88, r), // 长崎
      latLonToVec3(22.3, 114.17, r), // 粤海
      latLonToVec3(51.5, -0.12, r), // 泰西/伦敦
      latLonToVec3(40.7, -74.0, r), // 东岸新大陆
    ];
    return targets.map((dest) => {
      const mid = origin
        .clone()
        .add(dest)
        .multiplyScalar(0.5)
        .normalize()
        .multiplyScalar(r * 1.34);
      const curve = new THREE.QuadraticBezierCurve3(origin, mid, dest);
      const pts = curve.getPoints(36);
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: '#E4BE7B',
        transparent: true,
        opacity: 0.82,
      });
      const lineObj = new THREE.Line(geom, mat);
      return { lineObj, geom, mat, dest };
    });
  }, []);

  useEffect(() => {
    const col = worldMode === 'ancient' ? '#E4BE7B' : '#7BC7F2';
    routeLines.forEach((item) => item.mat.color.set(col));
  }, [worldMode, routeLines]);

  useEffect(() => {
    return () => {
      routeLines.forEach((item) => {
        item.geom.dispose();
        item.mat.dispose();
      });
    };
  }, [routeLines]);

  const originPoint = useMemo(() => latLonToVec3(27.4764, 110.899, 2.18), []);

  const instrument = useMemo(orrery, []);
  useGeometry(instrument.lines);
  const spine = useMemo(lectern, []);
  useFrame((state, rawDelta) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    // 驱动完整物理翻页进程（0 -> 1 平滑落平）
    if (animRef.current.active && turningMatRef.current) {
      animRef.current.rawProgress = Math.min(1, animRef.current.rawProgress + dt / 0.65);
      const eased = easeInOutCubic(animRef.current.rawProgress);
      const shaderP = animRef.current.direction === 1 ? eased : 1.0 - eased;
      turningMatRef.current.uniforms.uProgress.value = shaderP;

      if (animRef.current.rawProgress >= 1) {
        const landed = animRef.current.toIdx;
        animRef.current.active = false;
        setDisplayedIdx(landed);
        setTurnState((prev) => ({ ...prev, active: false, fromIdx: landed, toIdx: landed }));
      }
    }

    if (globeRef.current && !reducedMotion) {
      const targetRotY = worldMode === 'ancient' ? t * 0.09 + 1.85 : t * 0.16 + 2.4;
      globeRef.current.rotation.y = THREE.MathUtils.lerp(globeRef.current.rotation.y, targetRotY, 0.06);
    }
  });

  // 左右书叠物理厚度随翻阅卷数动态消长
  const progressRatio = displayedIdx / Math.max(1, TOTAL_PAGES - 1);
  const leftStackHeight = 0.08 + progressRatio * 0.16;
  const rightStackHeight = 0.08 + (1 - progressRatio) * 0.16;
  const topPaperY = Math.max(leftStackHeight, rightStackHeight);

  const globeWireColor = worldMode === 'ancient' ? '#C59A5B' : '#5399C6';
  const globeCoreColor = worldMode === 'ancient' ? '#1c1814' : '#102436';

  const handleClickLeftPage = () => {
    if (pageIndex > 0) {
      setWeiyuanPageIndex(pageIndex - 1);
      soundEngine.playPageTurn();
    }
  };

  const handleClickRightPage = () => {
    if (pageIndex < TOTAL_PAGES - 1) {
      setWeiyuanPageIndex(pageIndex + 1);
      soundEngine.playPageTurn();
    }
  };

  return (
    <group>
      <pointLight position={[2, 4.4, 4.6]} color="#f0d29c" intensity={1.85} distance={20} />
      <pointLight
        position={[-3.2, 3.2, -2]}
        color={worldMode === 'ancient' ? '#b8935a' : '#3d8bc2'}
        intensity={1.35}
        distance={18}
      />

      <Studio kind="study" />
      <group position={[1.55, 2.25, -2.9]}>
        <Solid geo={instrument.frame} metal={0.46} />
        <pointLight position={[1.4, 1.56, 2.6]} color={globeWireColor} intensity={10} distance={6} />
      </group>
      {/* 古海图 → 现代世界球体空间转场仪 */}
      <group ref={globeRef} position={[1.55, 2.25, -2.9]}>
        <mesh>
          <sphereGeometry args={[2.05, 36, 28]} />
          <meshStandardMaterial color={globeCoreColor} roughness={0.85} metalness={0.18} />
        </mesh>
        <lineSegments geometry={instrument.lines}>
          <lineBasicMaterial color={globeWireColor} transparent opacity={0.67} />
        </lineSegments>
        {/* 隆回司门前思想起点光标 */}
        <mesh position={originPoint}>
          <sphereGeometry args={[0.09, 14, 14]} />
          <meshBasicMaterial color="#E04A3F" />
        </mesh>

        {/* 跨越五大洲的思想航线 */}
        {routeLines.map((item, idx) => (
          <group key={idx}>
            <primitive object={item.lineObj} />
            <mesh position={item.dest}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshBasicMaterial color="#F2E4C6" />
            </mesh>
          </group>
        ))}
      </group>

      {/* 实体级清代线装古籍《海国图志》（居右黄金展区，双页完整无遮挡，点击左右页亦可翻阅） */}
      <group ref={bookRef} position={[0.72, -0.22, 2.0]} rotation={[0.55, 0.06, 0]}>
        {/* 青蓝织布包背硬书壳（左右双盖板 + 弧形中脊槽） */}
        <mesh position={[-PAGE_W * 0.5 - 0.06, -0.05, 0]}>
          <boxGeometry args={[PAGE_W + 0.16, 0.07, PAGE_H + 0.2]} />
          <meshStandardMaterial color="#19293a" roughness={0.82} />
        </mesh>
        <mesh position={[PAGE_W * 0.5 + 0.06, -0.05, 0]}>
          <boxGeometry args={[PAGE_W + 0.16, 0.07, PAGE_H + 0.2]} />
          <meshStandardMaterial color="#19293a" roughness={0.82} />
        </mesh>
        {/* 书脊中槽连接带 */}
        <mesh position={[0, -0.065, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.1, PAGE_H + 0.2, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#121e2b" roughness={0.88} />
        </mesh>

        <Solid geo={spine} />
        <Binding left={leftStackHeight} right={rightStackHeight} />
        {/* 左侧厚叠书页砖（侧面展示发黄古纸切口纹理） */}
        <mesh position={[-PAGE_W * 0.5, leftStackHeight * 0.5, 0]}>
          <boxGeometry args={[PAGE_W - 0.02, leftStackHeight, PAGE_H - 0.02]} />
          <meshStandardMaterial map={edgeTexture} color="#e5d5b3" roughness={0.92} />
        </mesh>

        {/* 右侧厚叠书页砖 */}
        <mesh position={[PAGE_W * 0.5, rightStackHeight * 0.5, 0]}>
          <boxGeometry args={[PAGE_W - 0.02, rightStackHeight, PAGE_H - 0.02]} />
          <meshStandardMaterial map={edgeTexture} color="#e5d5b3" roughness={0.92} />
        </mesh>

        {/* 静止展开左页（带真实中缝微拱与清代舆图高清贴图，点击回翻上一卷） */}
        <mesh
          geometry={leftSpreadGeom}
          position={[0, leftStackHeight + 0.006, 0]}
          onClick={handleClickLeftPage}
        >
          <shaderMaterial
            ref={leftPageMatRef}
            vertexShader={bookStaticSpreadVertexShader}
            fragmentShader={bookStaticSpreadFragmentShader}
            uniforms={leftUniforms}
          />
        </mesh>

        {/* 静止展开右页（带清代雕版竖排文卷与朱砂圈点，点击翻阅下一卷） */}
        <mesh
          geometry={rightSpreadGeom}
          position={[0, rightStackHeight + 0.006, 0]}
          onClick={handleClickRightPage}
        >
          <shaderMaterial
            ref={rightPageMatRef}
            vertexShader={bookStaticSpreadVertexShader}
            fragmentShader={bookStaticSpreadFragmentShader}
            uniforms={rightUniforms}
          />
        </mesh>

        {/* 仅在翻页动画期间激活的柔韧物理曲面活页（翻完 180° 彻底落平并消隐，绝不悬空） */}
        <mesh geometry={turnLeafGeom} position={[0, topPaperY + 0.014, 0]} visible={turnState.active}>
          <shaderMaterial
            ref={turningMatRef}
            vertexShader={bookPageCurlVertexShader}
            fragmentShader={bookPageCurlFragmentShader}
            uniforms={turnUniforms}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
};
function orrery() {
  const metal = new Model(),
    copper = '#ba894a',
    brass = '#dbaf69';
  const points: THREE.Vector3[] = [];
  for (let lat = -75; lat <= 75; lat += 15)
    for (let i = 0; i < 120; i++)
      points.push(latLonToVec3(lat, i * 3, 2.064), latLonToVec3(lat, (i + 1) * 3, 2.064));
  for (let lon = 0; lon < 360; lon += 15)
    for (let i = -90; i < 90; i += 3)
      points.push(latLonToVec3(i, lon, 2.064), latLonToVec3(i + 3, lon, 2.064));
  const lines = new THREE.BufferGeometry().setFromPoints(points);
  for (let k = 0; k < 3; k++) {
    const radius = [2.29, 2.53, 2.73][k],
      rot: P = [
        [0, 0, 0],
        [1.22, 0.23, 0],
        [0.63, -0.51, 0.21],
      ][k] as P;
    const ring = new THREE.TorusGeometry(radius, k === 0 ? 0.063 : 0.034, 10, 160);
    metal.add(ring, [0, 0, 0], [1, 1, 1], k === 2 ? brass : copper, rot);
    ring.dispose();
  }
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144,
      d = i % 6 === 0 ? 0.149 : 0.072;
    metal.beam(
      [2.34 * sin(a), 2.34 * cos(a), 0.031],
      [(2.34 + d) * sin(a), (2.34 + d) * cos(a), 0.031],
      0.022,
      0.03,
      brass,
    );
  }
  for (const s of [-1, 1]) {
    metal.rod([0, s * 2.035, 0], [0, s * 2.49, 0], 0.085, copper, 0.061, 16);
    metal.lump([0, s * 2.46, 0], [0.12, 0.103, 0.12], brass, 2, 0);
    metal.tube(
      [
        [s * 1.71, -1.53, 0],
        [s * 1.62, -2.27, 0],
        [s * 0.57, -2.61, 0],
        [0, -2.74, 0],
      ],
      0.059,
      brass,
    );
  }
  // The base stands on a rear console, independently of the book table.
  metal.box([0, -3.57, 0], [4.37, 0.18, 2.58], '#573321');
  for (const x of [-1.88, 1.88])
    for (const z of [-1, 1]) metal.box([x, -4.44, z], [0.24, 1.64, 0.24], '#372a21');
  metal.rod([0, -3.47, 0], [0, -3.24, 0], 1.12, copper, 0.75, 48);
  metal.rod([0, -3.24, 0], [0, -2.36, 0], 0.25, copper, 0.17, 24);
  for (const y of [-3.18, -3.03, -2.69]) metal.rod([0, y, 0], [0, y + 0.059, 0], 0.317, brass, 0.298, 28);
  return { lines, frame: metal.build() };
}
function lectern() {
  const m = new Model();
  m.box([0, -0.149, 0], [4.68, 0.125, 3.06], '#482a1b');
  m.box([0, -0.063, 1.493], [4.76, 0.23, 0.098], '#8f562c');
  for (const x of [-2.28, 2.28]) m.box([x, -0.086, 0], [0.083, 0.169, 3.08], '#976235');
  for (const x of [-1.63, 1.63])
    for (const z of [-1.09, 0.92]) {
      const drop = (1.06 - sin(0.55) * z) / cos(0.55);
      m.beam([x, -0.19, z], [x, -drop, z], 0.138, 0.165, '#613620');
    }
  return m.build();
}
function Binding({ left, right }: { left: number; right: number }) {
  const geo = useMemo(() => {
    const m = new Model();
    for (const z of [-1.08, -0.4, 0.4, 1.08]) {
      for (const offset of [-0.014, 0.014])
        m.tube(
          [
            [-0.102, left, z + offset],
            [-0.081, left + 0.022, z + offset],
            [0, Math.max(left, right) + 0.039, z + offset],
            [0.081, right + 0.022, z + offset],
            [0.1, right, z + offset],
          ],
          0.012,
          '#c7a770',
        );
    }
    for (const s of [-1, 1])
      m.rod(
        [s * 0.086, (s < 0 ? left : right) + 0.014, -1.08],
        [s * 0.086, (s < 0 ? left : right) + 0.014, 1.08],
        0.009,
        '#d4bb87',
      );
    return m.build();
  }, [left, right]);
  return <Solid geo={geo} shadow={false} />;
}
