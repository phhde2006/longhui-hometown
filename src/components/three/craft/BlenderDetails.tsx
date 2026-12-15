import { useEffect, useState, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as T from 'three';
import { useJourneyStore } from '../../../store/useJourneyStore';

// Cache shared meshes only. Each mounted object owns its transform, never the shared materials.
const models = new Map<string, Promise<T.Group>>();
function useDetail(file: string) {
  const [object, set] = useState<T.Group>();
  useEffect(() => {
    let mounted = true;
    if (!models.has(file))
      models.set(
        file,
        new GLTFLoader().loadAsync('/assets/craft/' + file + '.glb').then((g) => g.scene),
      );
    models
      .get(file)!
      .then((g) => {
        if (mounted) set(g.clone(true));
      })
      .catch(() => models.delete(file));
    return () => {
      mounted = false;
    };
  }, [file]);
  return object;
}
export function StudioLanterns({ width }: { width: number }) {
  const a = useDetail('lantern'),
    b = useMemo(() => a?.clone(true), [a]);
  return (
    <>
      {[a, b].map(
        (lamp, i) =>
          lamp && (
            <primitive
              key={i}
              object={lamp}
              dispose={null}
              position={[i ? width : -width, i ? 3.56 : 3.08, -2.44]}
            />
          ),
      )}
    </>
  );
}
export function Waterwheel() {
  const model = useDetail('wheel');
  const rotor = useMemo(() => model?.getObjectByName('Rotor'), [model]);
  const reduced = useJourneyStore((s) => s.reducedMotion);
  const waves = useRef<T.Group>(null);
  useFrame(({ clock }, dt) => {
    if (!rotor || reduced) return;
    rotor.rotation.z += Math.min(dt, 0.06) * 0.49;
    waves.current?.children.forEach((ring, i) => {
      const t = (clock.elapsedTime * 0.64 + i / 4) % 1;
      ring.scale.set(0.19 + 0.45 * t, 0.13 + 0.26 * t, 1);
      ring.position.z = 0.46 * t;
      (ring as T.Mesh<T.RingGeometry, T.MeshBasicMaterial>).material.opacity = (1 - t) * 0.45;
    });
  });
  return model ? (
    <group position={[1.27, 0.77, 3.82]}>
      <primitive object={model} rotation-y={-0.96} scale={0.84} dispose={null} />
      <group ref={waves} position={[0, -0.759, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} scale={[0.25 + 0.09 * i, 0.23 + 0.05 * i, 1]}>
            <ringGeometry args={[0.95, 1, 42]} />
            <meshBasicMaterial color="#ece1bf" transparent opacity={0.24} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  ) : null;
}
