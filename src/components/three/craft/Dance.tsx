import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { useJourneyStore } from '../../../store/useJourneyStore';
import { Model, Solid, P, sin, cos, tint, random, useGeometry } from './Model';
import { getGlowOrbTexture } from '../../../utils/proceduralTextures';
import { survey } from './Homestead';
function bridge() {
  const m = new Model();
  for (let i = -16; i <= 16; i++) {
    const x = i * 0.203;
    m.box([x, -0.064, 0], [0.197, 0.128, 1.96], tint('#79533a', 0.58 + m.rand() * 0.51));
    if (i % 4 === 0)
      for (const z of [-0.84, 0.84]) {
        const base = Math.min(-0.5, survey(x, z + 3.73).y - 0.8);
        m.rod([x, base, z], [x, 0.065, z], 0.076, '#493425', 0.076);
        m.lump([x, 0.067, z], [0.08, 0.025, 0.08], '#b4c0c6');
      }
  }
  for (const z of [-0.74, 0.74]) m.box([0, -0.205, z], [6.79, 0.19, 0.23], '#3a251e');
  return m.build();
}
const V = T.Vector3,
  up = new V(0, 1, 0);
function pose(t: number, body = { hip: new V(), chest: new V(), grip: new V(), axis: new V() }) {
  const a = t * 2.16,
    turn = sin(t * 1.08),
    dx = 0.158 * turn,
    bob = 0.075 * cos(2.16 * t);
  body.hip.set(dx, 0.825 + bob, 0);
  body.chest.set(dx * 1.48, 1.32 + bob, -0.025);
  body.grip.set(body.chest.x + 0.16 * turn, 1.29 + bob + 0.14 * sin(a), 0.545);
  body.axis.set(cos(a), sin(a), -0.22 * turn).normalize();
  return body;
}
export function Dance() {
  const reduced = useJourneyStore((s) => s.reducedMotion);
  const body = useRef<T.Group>(null),
    flame = useRef<T.PointLight>(null),
    t = useRef(0.34);
  const deck = useMemo(bridge, []);
  const suit = useMemo(() => {
    const m = new Model();
    m.rod([0, -0.52, 0], [0, 0, 0], 0.203, '#273449', 0.25, 14);
    m.rod([0, -0.45, 0], [0, -0.369, 0], 0.218, '#b12e1b', 0.222, 14);
    m.rod([0, -0.36, 0], [0, -0.34, 0], 0.219, '#dc9c45', 0.221, 14);
    m.rod([0, -0.08, 0], [0, 0.135, 0], 0.095, '#8a492b');
    m.lump([0, 0.008, 0], [0.228, 0.092, 0.21], '#b73116', 2, 0);
    m.lump([0, 0.186, 0], [0.143, 0.181, 0.15], '#b5794a', 2, 0);
    m.lump([0, 0.263, -0.026], [0.159, 0.142, 0.154], '#211a18', 2, 0);
    m.lump([0, 0.18, 0.149], [0.023, 0.03, 0.023], '#97613c', 1);
    m.rod([0, 0.24, 0], [0, 0.286, 0], 0.166, '#b63117', 0.155, 16);
    for (const s of [-1, 1]) {
      m.lump([s * 0.052, 0.206, 0.139], [0.025, 0.009, 0.008], '#412920', 1);
      m.tube(
        [
          [s * 0.115, -0.012, 0.197],
          [s * 0.072, -0.168, 0.231],
          [s * 0.026, -0.373, 0.21],
        ],
        0.012,
        '#c7a06a',
      );
    }
    for (const s of [-1, 1]) {
      m.lump([s * 0.132, 0.174, -0.008], [0.028, 0.044, 0.034], '#a46842', 1, 0.03);
      m.tube(
        [
          [s * 0.021, 0.228, 0.148],
          [s * 0.06, 0.234, 0.135],
          [s * 0.091, 0.226, 0.113],
        ],
        0.007,
        '#332119',
      );
      m.tube(
        [
          [s * 0.07, 0.23, -0.127],
          [s * 0.165, 0.147, -0.197],
          [s * 0.25, 0.079, -0.236],
          [s * 0.32, 0.045, -0.35],
        ],
        0.026,
        '#ae2413',
      );
    }
    m.tube(
      [
        [-0.032, 0.12, 0.133],
        [0, 0.116, 0.139],
        [0.032, 0.12, 0.133],
      ],
      0.005,
      '#663023',
    );
    for (let j = 0; j < 4; j++) {
      const y = -0.091 - j * 0.079,
        z = 0.248 - j * 0.006;
      m.rod([-0.049, y, z], [0.049, y, z], 0.007, '#e4c188');
      m.lump([0.034, y, z + 0.009], [0.012, 0.011, 0.01], '#d29e57', 1);
    }
    m.lump([0.171, -0.4, 0.154], [0.066, 0.044, 0.063], '#bf3220', 1);
    for (const sign of [-1, 1])
      m.tube(
        [
          [0.171, -0.4, 0.157],
          [0.225, -0.51, 0.187],
          [0.28 + sign * 0.059, -0.653, 0.199],
        ],
        0.024,
        '#9f281b',
      );
    return m.build();
  }, []);
  const trail = useMemo(() => {
    const r = random(73),
      g = new T.BufferGeometry(),
      c: number[] = [];
    const sparks = Array.from({ length: 460 }, (_, i) => {
      c.push(1, 0.18 + r() * 0.62, 0.024 + r() * 0.09, 1, 0.06, 0.004);
      return {
        sign: i % 2 ? 1 : -1,
        u: r(),
        v: new V((r() - 0.5) * 2.6, 0.32 + r() * 2.12, (r() - 0.5) * 1.76),
      };
    });
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(sparks.length * 6), 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    const scratch = pose(0);
    function tipAt(time: number, sign: number, out: T.Vector3) {
      pose(time, scratch);
      return out.copy(scratch.grip).addScaledVector(scratch.axis, sign * 1.12);
    }
    return { g, sparks, tipAt, origin: new V(), velocity: new V() };
  }, []);
  useGeometry(trail.g);
  useFrame((_, dt) => {
    if (!body.current) return;
    if (!reduced) t.current += Math.min(dt, 0.05);
    const time = t.current,
      { hip, chest, axis, grip } = pose(time),
      c = body.current.children;
    c[0].position.copy(chest);
    c[0].rotation.y = sin(time * 1.08) * 0.31;
    function bone(i: number, a: T.Vector3, b: T.Vector3) {
      const v = b.clone().sub(a);
      c[i].position.lerpVectors(a, b, 0.5);
      c[i].scale.y = v.length() + 0.025;
      c[i].quaternion.setFromUnitVectors(up, v.normalize());
    }
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1,
        k = i * 7 + 1;
      const thigh = hip.clone().add(new V(0.115 * s, 0, 0)),
        foot = new V(s * 0.37, 0.088, s * 0.114);
      const knee = thigh
        .clone()
        .lerp(foot, 0.51)
        .add(new V(0.082 * s, 0, 0.13 + 0.09 * sin(time * 2.16) * s));
      const shoulder = chest.clone().add(new V(s * 0.22, -0.023, -s * 0.055 * sin(time * 1.08)));
      const hand = grip.clone().addScaledVector(axis, s * 0.14);
      const elbow = shoulder
        .clone()
        .lerp(hand, 0.5)
        .add(new V(0.138 * s, -0.167, -0.045));
      bone(k, foot, knee);
      bone(k + 1, knee, thigh);
      bone(k + 2, shoulder, elbow);
      bone(k + 3, elbow, hand);
      c[k + 4].position.copy(hand);
      c[k + 5].position.copy(foot);
      c[k + 5].position.z += 0.062;
      c[k + 5].position.y = 0.064;
      c[k + 5].scale.set(0.108, 0.064, 0.198);
      c[k + 6].position.copy(grip).addScaledVector(axis, s * 1.12);
    }
    bone(15, c[7].position, c[14].position);
    flame.current?.position.copy(c[14].position);
    const p = trail.g.attributes.position;
    // Each spark starts at the tip at its birth time and keeps part of the tip's velocity.
    trail.sparks.forEach(({ u, sign, v }, i) => {
      const age = ((time * 1.47 + u) % 1) * 0.68,
        born = time - age;
      const origin = trail.tipAt(born, sign, trail.origin);
      const velocity = trail
        .tipAt(born - 0.01, sign, trail.velocity)
        .sub(origin)
        .multiplyScalar(-53)
        .add(v);
      for (let k = 0; k < 2; k++) {
        const life = age + k * 0.016;
        p.setXYZ(
          i * 2 + k,
          origin.x + velocity.x * life,
          origin.y + velocity.y * life - 5.42 * life * life,
          origin.z + velocity.z * life,
        );
      }
    });
    p.needsUpdate = true;
  });
  return (
    <group position={[0, 0.78, 3.73]}>
      <Solid geo={deck} />
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          rotation-x={-Math.PI / 2}
          position={[s * 0.37, 0.002, s * 0.114 + 0.05]}
          scale={[0.16, 0.23, 1]}
        >
          <circleGeometry args={[1, 24]} />
          <meshBasicMaterial color="#170f10" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
      <group ref={body}>
        <Solid geo={suit} shadow={false} />
        {[-1, 1].flatMap((s) => [
          ...['#252634', '#313448', '#9e2919', '#d7ae70'].map((color, j) => (
            <mesh key={s + '-' + j}>
              <latheGeometry
                args={[
                  [
                    [-0.5, 0.87],
                    [-0.426, 0.94],
                    [-0.388, 0.86],
                    [-0.3, 0.93],
                    [-0.2, 1.02],
                    [0.13, 1.12],
                    [0.26, 1.09],
                    [0.33, 1.17],
                    [0.46, 1.06],
                    [0.51, 0.91],
                  ].map(([h, f]) => new T.Vector2(f * [0.093, 0.129, 0.116, 0.078][j], h)),
                  14,
                ]}
              />
              <meshStandardMaterial color={color} side={T.DoubleSide} />
            </mesh>
          )),
          <mesh key={'hand' + s}>
            <sphereGeometry args={[0.075, 12, 8]} />
            <meshStandardMaterial color="#a2613c" />
          </mesh>,
          <mesh key={'shoe' + s}>
            <sphereGeometry args={[1, 12, 8]} />
            <meshStandardMaterial color="#211b19" />
          </mesh>,
          <group key={'tip' + s}>
            <mesh>
              <icosahedronGeometry args={[0.074, 1]} />
              <meshBasicMaterial color={[4, 1.45, 0.34]} />
            </mesh>
            <sprite scale={[0.56, 0.56, 1]}>
              <spriteMaterial
                map={getGlowOrbTexture()}
                color="#ff9928"
                blending={T.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>,
        ])}
        <mesh>
          <cylinderGeometry args={[0.023, 0.023, 1, 10]} />
          <meshStandardMaterial color="#683d21" />
        </mesh>
      </group>
      <pointLight ref={flame} color="#ff7434" intensity={5.1} distance={4} />
      <lineSegments geometry={trail.g} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent blending={T.AdditiveBlending} depthWrite={false} />
      </lineSegments>
    </group>
  );
}
