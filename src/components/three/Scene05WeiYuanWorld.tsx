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
import {
  buildAllWeiYuanBookTextures,
  createBookEdgeTexture,
} from '../../utils/weiyuanBookTextures';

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
      turningMatRef.current.uniforms.uProgress.value =
        turnState.direction === 1 ? 0.0 : 1.0;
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
      const mid = origin.clone().add(dest).multiplyScalar(0.5).normalize().multiplyScalar(r * 1.34);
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

  // 星图微粒
  const starPositions = useMemo(() => {
    const arr = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 28;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 16 + 2;
      arr[i * 3 + 2] = -4 - Math.random() * 14;
    }
    return arr;
  }, []);

  useFrame((state, rawDelta) => {
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const dt = Math.min(rawDelta, 0.05);

    if (bookRef.current && !reducedMotion) {
      bookRef.current.position.y = -0.3 + Math.sin(t * 0.85) * 0.055;
    }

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
      globeRef.current.rotation.y = THREE.MathUtils.lerp(
        globeRef.current.rotation.y,
        targetRotY,
        0.06,
      );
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

      {/* 背景星海与经纬光点 */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#dfcfaf" size={0.06} transparent opacity={0.55} />
      </points>

      {/* 古海图 → 现代世界球体空间转场仪 */}
      <group ref={globeRef} position={[1.55, 2.25, -2.9]}>
        <mesh>
          <sphereGeometry args={[2.05, 36, 28]} />
          <meshStandardMaterial color={globeCoreColor} roughness={0.85} metalness={0.18} />
        </mesh>
        <mesh>
          <sphereGeometry args={[2.08, 24, 18]} />
          <meshBasicMaterial color={globeWireColor} wireframe transparent opacity={0.34} />
        </mesh>
        {/* 浑天古仪青铜黄道环 */}
        <mesh rotation={[0.48, 0.2, 0]}>
          <torusGeometry args={[2.58, 0.024, 12, 96]} />
          <meshStandardMaterial color="#C59A5B" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh rotation={[-0.72, 0.5, 0.4]}>
          <torusGeometry args={[2.86, 0.015, 10, 96]} />
          <meshStandardMaterial
            color={globeWireColor}
            metalness={0.5}
            roughness={0.4}
            transparent
            opacity={0.7}
          />
        </mesh>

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

        {/* 传统古籍四眼白棉线装订节（中缝处古朴针脚） */}
        {[-0.95, -0.32, 0.32, 0.95].map((zOff, i) => (
          <mesh key={i} position={[0, topPaperY + 0.008, zOff]}>
            <boxGeometry args={[0.14, 0.016, 0.03]} />
            <meshStandardMaterial color="#efe5ce" roughness={0.9} />
          </mesh>
        ))}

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
        <mesh
          geometry={turnLeafGeom}
          position={[0, topPaperY + 0.014, 0]}
          visible={turnState.active}
        >
          <shaderMaterial
            ref={turningMatRef}
            vertexShader={bookPageCurlVertexShader}
            fragmentShader={bookPageCurlFragmentShader}
            uniforms={turnUniforms}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* 远处魏源故居清代穿斗木楼两正两横轮廓剪影 */}
      <group position={[-5.6, -0.9, -4.6]} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 0.7, 0]}>
          <boxGeometry args={[3.6, 1.4, 1.85]} />
          <meshStandardMaterial color="#1d1c1b" roughness={0.95} />
        </mesh>
        {/* 飞檐双坡屋顶 */}
        <mesh position={[0, 1.72, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[2.75, 0.92, 4]} />
          <meshStandardMaterial color="#141618" roughness={0.92} />
        </mesh>
        {/* 右厢二层少年读书楼暖灯窗格 */}
        <mesh position={[0.92, 0.96, 0.94]}>
          <planeGeometry args={[0.52, 0.42]} />
          <meshBasicMaterial color="#f0c478" />
        </mesh>
        <pointLight position={[0.8, 0.95, 1.35]} color="#e6b86e" intensity={1.0} distance={6.0} />
      </group>
    </group>
  );
};
