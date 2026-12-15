import React, { Suspense, lazy, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useJourneyStore } from '../../store/useJourneyStore';
import { pointerNdcRef } from '../../store/pointerRef';
import { SCENE_MAP } from '../../data/scenes';
import { SceneId } from '../../data/types';
import { CinematicPostFX } from './CinematicPostFX';

// 6 大三维场景按需代码分割，压缩首屏主场景 chunk 体积
const Scene01CloudLonghui = lazy(() =>
  import('./Scene01CloudLonghui').then((m) => ({ default: m.Scene01CloudLonghui })),
);
const Scene01DepthCinema = lazy(() =>
  import('./Scene01DepthCinema').then((m) => ({ default: m.Scene01DepthCinema })),
);
const Scene02HuayaoMountain = lazy(() =>
  import('./Scene02HuayaoMountain').then((m) => ({ default: m.Scene02HuayaoMountain })),
);
const Scene03TantouPaperFire = lazy(() =>
  import('./Scene03TantouPaperFire').then((m) => ({ default: m.Scene03TantouPaperFire })),
);
const Scene04ValleyEcho = lazy(() =>
  import('./Scene04ValleyEcho').then((m) => ({ default: m.Scene04ValleyEcho })),
);
const Scene05WeiYuanWorld = lazy(() =>
  import('./Scene05WeiYuanWorld').then((m) => ({ default: m.Scene05WeiYuanWorld })),
);
const Scene06HumanLonghui = lazy(() =>
  import('./Scene06HumanLonghui').then((m) => ({ default: m.Scene06HumanLonghui })),
);
const Scene06DepthCinema = lazy(() =>
  import('./Scene06DepthCinema').then((m) => ({ default: m.Scene06DepthCinema })),
);

interface CameraAnchor {
  pos: [number, number, number];
  lookAt: [number, number, number];
  zoomPush: [number, number, number];
}

const CAMERA_ANCHORS: Record<SceneId, CameraAnchor> = {
  'cloud-longhui': {
    pos: [0, 6.4, 16.8],
    lookAt: [0, 1.9, -4.6],
    zoomPush: [0, -1.9, -8.5],
  },
  'huayao-mountain': {
    pos: [0.6, 2.3, 9.8],
    lookAt: [0, 1.2, 0],
    zoomPush: [0, -0.35, -3.4],
  },
  'tantou-paper-fire': {
    pos: [0, 2.4, 9.2],
    lookAt: [0, 0.8, 0],
    zoomPush: [0, -0.5, -2.8],
  },
  'valley-echo': {
    pos: [0, 1.95, 11.2],
    lookAt: [0, 1.35, -2.2],
    zoomPush: [0, -0.71, -5.2],
  },
  'weiyuan-world': {
    pos: [0.35, 2.25, 8.9],
    lookAt: [-0.2, 0.72, 0.1],
    zoomPush: [0, -0.35, -2.4],
  },
  'human-longhui': {
    pos: [0, 4.7, 13.4],
    lookAt: [0, 1.05, -1.6],
    zoomPush: [0, -1.0, -4.8],
  },
};

const CINEMA_CAMERA_ANCHOR: CameraAnchor = {
  pos: [0, 0.2, 11.4],
  lookAt: [0, 0.2, -1.5],
  zoomPush: [0, 0, -2.35],
};

function CameraAndAtmosphereRig() {
  const { camera, scene, size } = useThree();
  const activeScene = useJourneyStore((s) => s.activeScene);
  const visualEngine = useJourneyStore((s) => s.visualEngine);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);

  const currentLookAt = useRef(new THREE.Vector3(0, 1.3, -2.5));
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const targetBgColor = useMemo(() => new THREE.Color(), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const depth = useJourneyStore.getState().sceneDepthProgress;
    const isCinemaMode =
      visualEngine === 'cinema-d' && (activeScene === 'cloud-longhui' || activeScene === 'human-longhui');

    const anchor = isCinemaMode ? CINEMA_CAMERA_ANCHOR : CAMERA_ANCHORS[activeScene];
    const meta = SCENE_MAP[activeScene];

    // 竖屏手机自适应视野与机位后撤，避免三维山峰、织锦与古籍在窄屏被左右裁切
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.86;
    const isWeiyuanPortrait = isPortrait && activeScene === 'weiyuan-world';
    const narrow = isPortrait && aspect < 0.6;
    const showYard =
      narrow &&
      !isCinemaMode &&
      activeScene === 'human-longhui' &&
      useJourneyStore.getState().season !== 'winter';
    const portraitZBoost = !isPortrait
      ? 0
      : isCinemaMode
        ? 1.15
        : isWeiyuanPortrait
          ? 5.25
          : activeScene === 'huayao-mountain'
            ? 4.05
            : activeScene === 'tantou-paper-fire' && narrow
              ? 6.34
              : showYard
                ? 2.85
                : 3.2;
    const portraitYShift = isPortrait ? (isCinemaMode ? -0.15 : isWeiyuanPortrait ? 0.55 : 0.45) : 0;
    const portraitPosXShift = isWeiyuanPortrait ? 0.55 : showYard ? -0.4 : 0;
    const portraitLookXShift = isWeiyuanPortrait
      ? 1.05
      : showYard
        ? -1.25 + depth * 1.15
        : narrow && activeScene === 'tantou-paper-fire'
          ? -0.32
          : 0;
    const bookView = activeScene === 'weiyuan-world' && !isPortrait;
    const panelOpen = bookView && !useJourneyStore.getState().narrativeCollapsed;
    const bookOffset = panelOpen ? 0.8 - 0.18 * depth : 0;

    if (camera instanceof THREE.PerspectiveCamera) {
      const desiredFov = isPortrait ? (isCinemaMode ? 50 : 58) : 46;
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, Math.min(1, dt * 6));
        camera.updateProjectionMatrix();
      }
    }

    const parallaxFactor = reducedMotion ? 0.1 : 1.0;
    const px = pointerNdcRef.x * (isCinemaMode ? 0.48 : 1.15) * parallaxFactor;
    const py = pointerNdcRef.y * (isCinemaMode ? 0.28 : 0.58) * parallaxFactor;

    targetPos.set(
      anchor.pos[0] + anchor.zoomPush[0] * depth + px + portraitPosXShift,
      anchor.pos[1] + anchor.zoomPush[1] * depth + py + portraitYShift,
      anchor.pos[2] + anchor.zoomPush[2] * depth + portraitZBoost + (bookView ? 0.36 + 0.61 * depth : 0),
    );

    targetLook.set(
      anchor.lookAt[0] + px * (isCinemaMode ? 0.18 : 0.32) + portraitLookXShift - bookOffset,
      anchor.lookAt[1] + py * (isCinemaMode ? 0.14 : 0.25) - (bookView ? 0.78 * depth : 0),
      anchor.lookAt[2],
    );

    const smooth = reducedMotion ? 0.2 : 1 - Math.exp(-3.6 * dt);
    camera.position.lerp(targetPos, smooth);
    currentLookAt.current.lerp(targetLook, smooth);
    camera.lookAt(currentLookAt.current);

    const season = useJourneyStore.getState().season;
    const haze =
      activeScene === 'cloud-longhui'
        ? '#e1d6be'
        : activeScene === 'human-longhui'
          ? season === 'winter'
            ? '#42546b'
            : season === 'autumn' ? '#ecd4ac' : '#c2d8cf'
          : activeScene === 'valley-echo'
            ? '#a6c4bc'
            : meta.fogColor;
    targetBgColor.set(isCinemaMode ? '#0d1012' : haze);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(targetBgColor, smooth * 0.9);
    } else {
      scene.background = targetBgColor.clone();
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(targetBgColor, smooth * 0.9);
      const targetDensity = isCinemaMode
        ? 0.006
        : activeScene === 'cloud-longhui'
          ? 0.021
          : activeScene === 'human-longhui'
            ? 0.019
            : 0.027;
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, smooth);
    }
  });

  return null;
}

function ActiveChapterContent() {
  const narrow=useThree(s=>s.size.width<768);
  const activeScene = useJourneyStore((s) => s.activeScene);
  const visualEngine = useJourneyStore((s) => s.visualEngine);
  const quality = useJourneyStore((s) => s.quality);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const meta = SCENE_MAP[activeScene];

  return (
    <>
      <ambientLight intensity={0.64} color={meta.ambientLight} />
      <directionalLight
        position={[12, 18, 9]}
        intensity={
          visualEngine === 'cinema-d' &&
          (activeScene === 'cloud-longhui' || activeScene === 'human-longhui')
            ? 1.35
            : 0.42
        }
        color="#f5e6cf"
      />
      <directionalLight position={[-10, 6, -8]} intensity={0.55} color={meta.themeColor} />
      <fogExp2 attach="fog" args={[meta.fogColor, 0.032]} />

      <Suspense fallback={null}>
        {/* SCENE 01：完全独立双引擎（路线 A+C 实时 3D 造境 vs 路线 D 航拍景深画卷） */}
        {activeScene === 'cloud-longhui' &&
          (visualEngine === 'cinema-d' ? <Scene01DepthCinema /> : <Scene01CloudLonghui />)}

        {activeScene === 'huayao-mountain' && <Scene02HuayaoMountain />}
        {activeScene === 'tantou-paper-fire' && <Scene03TantouPaperFire />}
        {activeScene === 'valley-echo' && <Scene04ValleyEcho />}
        {activeScene === 'weiyuan-world' && <Scene05WeiYuanWorld />}

        {/* SCENE 06：完全独立双引擎（路线 A+C 四季 3D 农耕 vs 路线 D 四季航拍景深画卷） */}
        {activeScene === 'human-longhui' &&
          (visualEngine === 'cinema-d' ? <Scene06DepthCinema /> : <Scene06HumanLonghui />)}
      </Suspense>

      {/* 路线 C 轻量化电影级选择性 Bloom 光晕（仅桌面高画质且未开启减动效时启用，移动端与低画质直出省电） */}
      {quality === 'high' && !narrow && !reducedMotion && <CinematicPostFX />}
    </>
  );
}

export const WorldStage: React.FC = () => {
  const quality = useJourneyStore((s) => s.quality);
  const pageVisible = useJourneyStore((s) => s.pageVisible);
  const setWebglFallback = useJourneyStore((s) => s.setWebglFallback);

  const dpr: [number, number] = quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.4] : [1, 1];

  useEffect(() => {
    try {
      const testCanvas = document.createElement('canvas');
      const gl =
        testCanvas.getContext('webgl2') ||
        testCanvas.getContext('webgl') ||
        testCanvas.getContext('experimental-webgl');
      if (!gl) {
        setWebglFallback(true);
      }
    } catch {
      setWebglFallback(true);
    }
  }, [setWebglFallback]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1,
        width: '100%',
        height: '100%',
      }}
      aria-label="隆回三维数字故乡主画布"
    >
      <Canvas
        shadows="soft"
        dpr={dpr}
        camera={{ position: [0, 5.4, 15.5], fov: 46, near: 0.1, far: 140 }}
        frameloop={pageVisible ? 'always' : 'demand'}
        gl={{
          antialias: quality !== 'low',
          powerPreference: 'high-performance',
          alpha: false,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.06;
          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              setWebglFallback(true);
            },
            false,
          );
        }}
      >
        <color attach="background" args={['#151719']} />
        <CameraAndAtmosphereRig />
        <ActiveChapterContent />
      </Canvas>
    </div>
  );
};
