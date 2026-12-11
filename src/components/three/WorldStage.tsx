import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useJourneyStore } from '../../store/useJourneyStore';
import { SCENE_MAP } from '../../data/scenes';
import { SceneId } from '../../data/types';
import { Scene01CloudLonghui } from './Scene01CloudLonghui';
import { Scene01DepthCinema } from './Scene01DepthCinema';
import { Scene02HuayaoMountain } from './Scene02HuayaoMountain';
import { Scene03TantouPaperFire } from './Scene03TantouPaperFire';
import { Scene04ValleyEcho } from './Scene04ValleyEcho';
import { Scene05WeiYuanWorld } from './Scene05WeiYuanWorld';
import { Scene06HumanLonghui } from './Scene06HumanLonghui';
import { Scene06DepthCinema } from './Scene06DepthCinema';
import { CinematicPostFX } from './CinematicPostFX';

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
    pos: [0, 4.9, 14.2],
    lookAt: [0, 1.1, -2.2],
    zoomPush: [0, -1.2, -5.2],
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
  const { camera, scene } = useThree();
  const activeScene = useJourneyStore((s) => s.activeScene);
  const visualEngine = useJourneyStore((s) => s.visualEngine);
  const depth = useJourneyStore((s) => s.sceneDepthProgress);
  const pointer = useJourneyStore((s) => s.pointerNdc);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);

  const currentLookAt = useRef(new THREE.Vector3(0, 1.3, -2.5));
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const targetBgColor = useMemo(() => new THREE.Color(), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const isCinemaMode =
      visualEngine === 'cinema-d' &&
      (activeScene === 'cloud-longhui' || activeScene === 'human-longhui');

    const anchor = isCinemaMode ? CINEMA_CAMERA_ANCHOR : CAMERA_ANCHORS[activeScene];
    const meta = SCENE_MAP[activeScene];

    const parallaxFactor = reducedMotion ? 0.1 : 1.0;
    const px = pointer.x * (isCinemaMode ? 0.48 : 1.15) * parallaxFactor;
    const py = pointer.y * (isCinemaMode ? 0.28 : 0.58) * parallaxFactor;

    targetPos.set(
      anchor.pos[0] + anchor.zoomPush[0] * depth + px,
      anchor.pos[1] + anchor.zoomPush[1] * depth + py,
      anchor.pos[2] + anchor.zoomPush[2] * depth,
    );

    targetLook.set(
      anchor.lookAt[0] + px * (isCinemaMode ? 0.18 : 0.32),
      anchor.lookAt[1] + py * (isCinemaMode ? 0.14 : 0.25),
      anchor.lookAt[2],
    );

    const smooth = reducedMotion ? 0.2 : 1 - Math.exp(-3.6 * dt);
    camera.position.lerp(targetPos, smooth);
    currentLookAt.current.lerp(targetLook, smooth);
    camera.lookAt(currentLookAt.current);

    targetBgColor.set(isCinemaMode ? '#0d1012' : meta.fogColor);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(targetBgColor, smooth * 0.9);
    } else {
      scene.background = targetBgColor.clone();
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(targetBgColor, smooth * 0.9);
      const targetDensity = isCinemaMode ? 0.006 : activeScene === 'cloud-longhui' ? 0.034 : 0.027;
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, smooth);
    }
  });

  return null;
}

function ActiveChapterContent() {
  const activeScene = useJourneyStore((s) => s.activeScene);
  const visualEngine = useJourneyStore((s) => s.visualEngine);
  const quality = useJourneyStore((s) => s.quality);
  const meta = SCENE_MAP[activeScene];

  return (
    <>
      <ambientLight intensity={0.64} color={meta.ambientLight} />
      <directionalLight position={[12, 18, 9]} intensity={1.35} color="#f5e6cf" />
      <directionalLight position={[-10, 6, -8]} intensity={0.55} color={meta.themeColor} />
      <fogExp2 attach="fog" args={[meta.fogColor, 0.032]} />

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

      {/* 路线 C 轻量化电影级选择性 Bloom 光晕（低画质/省电自动关闭） */}
      {quality !== 'low' && <CinematicPostFX />}
    </>
  );
}

export const WorldStage: React.FC = () => {
  const quality = useJourneyStore((s) => s.quality);
  const pageVisible = useJourneyStore((s) => s.pageVisible);
  const setWebglFallback = useJourneyStore((s) => s.setWebglFallback);

  const dpr: [number, number] =
    quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.4] : [1, 1];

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
