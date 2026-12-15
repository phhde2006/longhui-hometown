import { Model, Solid, ease, tint } from './craft/Model';
import { Studio } from './craft/Studio';

function rack() {
  const m = new Model();
  for (const s of [-1, 1]) {
    m.box([s * 1.16, 1.96, 0], [0.13, 3.92, 0.15], '#633b20');
    m.box([0, 1.87 + s * 1.71, 0], [2.42, 0.116, 0.143], '#935e33');
    m.box([s * 1.16, 0.07, 0], [0.32, 0.14, 1.04], '#50321e');
    m.beam([s * 1.16, 0.06, 0.48], [s * 1.16, 0.74, 0], 0.067, 0.078, '#714528');
  }
  for (let i = 0; i < 62; i++)
    m.rod(
      [-1.11, 0.245 + i * 0.053, 0],
      [1.11, 0.245 + i * 0.053, 0],
      0.022,
      tint('#b1864a', 0.61 + 0.58 * m.rand()),
      0.022,
      7,
    );
  for (let i = -3; i <= 3; i++)
    for (const s of [-1, 1])
      m.rod([i * 0.314, 0.14, s * 0.025], [i * 0.314, 3.61, s * 0.025], 0.012, '#5e4126');
  return m.build();
}
function mount() {
  const m = new Model();
  for (const x of [-1.21, 1.21]) {
    m.box([x, 0.04, -1.018], [0.18, 0.08, 0.29], '#65371f');
    m.rod([x - 0.087, 0.064, -0.96], [x + 0.087, 0.064, -0.96], 0.077, '#ae7943', 0.077, 16);
    m.rod([x, 0.03, -1.27], [x, 2.36, -1.27], 0.053, '#744321');
    m.beam([x, 0, -1.36], [x, 0.72, -1.1], 0.087, 0.083, '#57351e');
  }
  m.rod([-1.25, 0.048, -1.104], [1.25, 0.048, -1.104], 0.031, '#523522');
  m.rod([-1.05, 2.33, -1.27], [1.05, 2.33, -1.27], 0.087, '#673e29');
  return m.build();
}
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { xuanPaperFragmentShader, xuanPaperVertexShader } from '../../shaders/xuanPaperShader';
import { woodblockInkFragmentShader, woodblockInkVertexShader } from '../../shaders/woodblockInkShader';
import { useJourneyStore } from '../../store/useJourneyStore';
import { TANTOU_PLATES } from '../../data/tantouPrints';
import { soundEngine } from '../../audio/SoundEngine';

export const Scene03TantouPaperFire: React.FC = () => {
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const quality = useJourneyStore((s) => s.quality);
  const setActiveLab = useJourneyStore((s) => s.setActiveLab);
  const plateIdx = useJourneyStore((s) => s.selectedTantouPlateIndex);

  const passes = useRef(0);
  const phase = useRef(1);

  const paperMatRef = useRef<THREE.ShaderMaterial>(null);
  const deskPaperMatRef = useRef<THREE.ShaderMaterial>(null);
  const woodMatRef = useRef<THREE.ShaderMaterial>(null);
  const blockGroupRef = useRef<THREE.Group>(null);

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

    passes.current = 0;
    phase.current = 1;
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

  const bamboo = useMemo(rack, []),
    support = useMemo(mount, []);
  const contacted = useRef(false);
  useFrame(({ clock }, delta) => {
    const time = reducedMotion ? 0 : clock.elapsedTime;
    const u = (phase.current = Math.min(
      1,
      phase.current + Math.min(0.05, delta) / (reducedMotion ? 0.32 : 1.46),
    ));
    const press = ease(u / 0.36) * (1 - ease((u - 0.59) / 0.41));
    if (blockGroupRef.current) blockGroupRef.current.rotation.x = -Math.PI / 2 - (1 - press) * 1.31;
    if (u >= 0.36 && !contacted.current && u < 1) {
      contacted.current = true;
      passes.current = (passes.current % 4) + 1;
      soundEngine.playWoodblockPress(0.88);
    }
    if (woodMatRef.current) woodMatRef.current.uniforms.uPressIntensity.value = 0.78 + 0.22 * press;
    if (paperMatRef.current) paperMatRef.current.uniforms.uTime.value = time;
    if (deskPaperMatRef.current) {
      const ink = deskPaperMatRef.current.uniforms.uInkSpread;
      const target = passes.current ? 0.32 + 0.17 * passes.current : 0;
      ink.value = passes.current ? THREE.MathUtils.damp(ink.value, target, 18, delta) : 0;
    }
  });
  const handleStampClick = () => {
    if (phase.current === 1) {
      phase.current = 0;
      contacted.current = false;
    }
  };
  return (
    <group>
      <Studio kind="ink" />
      <group position={[2.51, -0.44, -0.83]} rotation-y={-0.33}>
        <Solid geo={bamboo} />
      </group>
      <group position={[0, -0.43, 0]}>
        <Solid geo={support} />
      </group>
      <group position={[-2.79, 1.96, -1.72]} rotation-y={0.28}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 1.98 * s, 0.03]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.057, 0.057, 3.28, 14]} />
            <meshStandardMaterial color="#834421" />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 1.36, 3.95, 0]}>
            <cylinderGeometry args={[0.013, 0.013, 4, 6]} />
            <meshStandardMaterial color="#975426" />
          </mesh>
        ))}
        <mesh>
          <planeGeometry args={[2.95, 3.93, 36, 48]} />
          <shaderMaterial
            ref={paperMatRef}
            vertexShader={xuanPaperVertexShader}
            fragmentShader={xuanPaperFragmentShader}
            uniforms={paperUniforms}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
      <mesh position={[0, -0.43, 0.48]} rotation-x={-Math.PI / 2} name="宣纸">
        <planeGeometry args={[2.25, 3, 8, 8]} />
        <shaderMaterial
          ref={deskPaperMatRef}
          vertexShader={xuanPaperVertexShader}
          fragmentShader={xuanPaperFragmentShader}
          uniforms={deskPaperUniforms}
        />
      </mesh>
      <group
        ref={blockGroupRef}
        name="雕版"
        position={[0, -0.43, -0.96]}
        onClick={handleStampClick}
        onDoubleClick={() => setActiveLab('print')}
      >
        <mesh position={[0, -1.44, 0.13]}>
          <boxGeometry args={[2.16, 2.88, 0.2]} />
          <meshStandardMaterial color="#714028" roughness={0.72} />
        </mesh>
        <mesh position={[0, -1.44, 0.026]} rotation-y={Math.PI}>
          <planeGeometry
            args={[2.16, 2.88, quality === 'low' ? 60 : 144, quality === 'low' ? 80 : 192]}
          />
          <shaderMaterial
            ref={woodMatRef}
            vertexShader={woodblockInkVertexShader}
            fragmentShader={woodblockInkFragmentShader}
            uniforms={woodUniforms}
          />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 1.094, -1.44, 0.119]}>
              <boxGeometry args={[0.038, 2.88, 0.222]} />
              <meshStandardMaterial color="#9c6638" />
            </mesh>
            <mesh position={[s * 0.41, -2.64, 0.32]}>
              <boxGeometry args={[0.106, 0.128, 0.23]} />
              <meshStandardMaterial color="#592e1b" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -2.64, 0.44]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.061, 0.061, 1.02, 16]} />
          <meshStandardMaterial color="#825438" />
        </mesh>
      </group>
    </group>
  );
};
