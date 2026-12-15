import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { useJourneyStore } from '../../store/useJourneyStore';

/**
 * 路线 C 电影级轻量化后处理辉光（基于 Three.js 原生 EffectComposer + UnrealBloomPass）
 * - 零额外第三方依赖、100% 兼容 three@0.170
 * - 仅在高/均衡画质启用，低画质自动跳过直出零开销
 * - 针对破晓金脊、农家暖窗、流萤与冬夜七江炭花舞动态调节柔和电影光晕阈值与强度
 */
export const CinematicPostFX: React.FC = () => {
  const { gl, scene, camera, size } = useThree();
  const quality = useJourneyStore((s) => s.quality);
  const activeScene = useJourneyStore((s) => s.activeScene);
  const season = useJourneyStore((s) => s.season);

  const enabled = quality !== 'low';

  const { composer, bloomPass } = useMemo(() => {
    const comp = new EffectComposer(gl);
    const renderPass = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
      0.34, // strength
      0.62, // radius
      0.76, // threshold（仅高光破晓霞光、暖窗、萤火与炭花触发光晕，不糊文字与建筑）
    );
    const outputPass = new OutputPass();

    comp.addPass(renderPass);
    comp.addPass(bloom);
    comp.addPass(outputPass);
    return { composer: comp, bloomPass: bloom };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  // 响应窗口与像素比变化（与 Canvas 主画布像素比保持严格一致）
  useEffect(() => {
    const dpr = gl.getPixelRatio();
    composer.setPixelRatio(dpr);
    composer.setSize(size.width, size.height);
    bloomPass.resolution.set(Math.max(1, Math.floor(size.width / 2)), Math.max(1, Math.floor(size.height / 2)));
  }, [gl, composer, bloomPass, size.width, size.height, quality]);

  // 随场景与季节微调电影辉光强度（冬夜炭花舞更璀璨，古籍与年画工坊保持克制锐利）
  useEffect(() => {
    if (activeScene === 'human-longhui' && season === 'winter') {
      bloomPass.threshold = 0.62;
      bloomPass.strength = 0.58;
      bloomPass.radius = 0.72;
    } else if (activeScene === 'cloud-longhui') {
      bloomPass.threshold = 0.72;
      bloomPass.strength = 0.38;
      bloomPass.radius = 0.68;
    } else if (activeScene === 'human-longhui') {
      bloomPass.threshold = 0.74;
      bloomPass.strength = 0.34;
      bloomPass.radius = 0.58;
    } else {
      // 其他文化工坊与古籍场景保持极轻度通透光感，绝不影响雕版文字锐度
      bloomPass.threshold = 0.85;
      bloomPass.strength = 0.22;
      bloomPass.radius = 0.45;
    }
  }, [activeScene, season, bloomPass]);

  // 卸载释放所有离屏帧缓冲，防 GPU 内存泄漏
  useEffect(() => {
    return () => {
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    };
  }, [composer]);

  // 仅在挂载时以优先级 1 接管 R3F 帧输出（由 WorldStage 按画质条件挂载，卸载时自动恢复原生渲染）
  useFrame(() => {
    composer.render();
  }, 1);

  return null;
};
