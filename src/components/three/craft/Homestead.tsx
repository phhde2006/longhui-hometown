import { useMemo } from 'react';
import { SeasonId } from '../../../store/useJourneyStore';
import { getBambooTrayTexture } from '../../../utils/proceduralTextures';
import { Model, Solid, tint, P, sin, cos, abs, ease, fbm, noise } from './Model';

export const river = (z: number) => 0.68 * sin(0.52 * z - 0.6) + 0.29 * sin(z * 0.89) + 0.41;
export const bank = (z: number) => 1.04 + 0.19 * cos(z * 0.65) + 0.17 * sin(z * 0.84);
export const homes = [
  { x: -3.34, z: 0.35, a: 0.29, w: 1.65, y: 0.61, h: 1.44 },
  { x: 3.67, z: -1.35, a: -0.47, w: 1.29, y: 0.69, h: 1.19 },
  { x: -3.7, z: -6.35, a: 0.57, w: 1.31, y: 1.02, h: 1.15 },
  { x: 3.94, z: -8.19, a: -0.21, w: 1.75, y: 1.35, h: 1.49 },
];
export function survey(x: number, z: number) {
  const gap = abs(x - river(z)) - bank(z);
  const contour = gap + 0.32 * fbm(x * 0.56, z * 0.42) - Math.min(0, z + 4) * 0.29;
  let y =
    -0.29 +
    0.61 * ease((gap + 0.48) / 1.06) +
    0.052 * noise(x * 3, z * 3) +
    Math.max(0, contour - 2) * 0.095;
  for (let i = 1; i <= 6; i++) y += ease((contour - 2.6 * i) / 0.43) * 0.39;
  let yard = 0;
  for (const h of homes) {
    const u = (x - h.x) * cos(h.a) - (z - h.z) * sin(h.a),
      v = (z - h.z) * cos(h.a) + (x - h.x) * sin(h.a);
    // Flat pad includes a full grid cell beyond the stonework and the entry stairs.
    const edge = Math.max(abs(u) - h.w - 0.44, abs(v - 0.46) - 1.87);
    const influence = 1 - ease(edge / 0.72);
    y += (h.y - y) * influence;
    yard = Math.max(yard, influence);
  }
  return { y, contour, gap, yard };
}
const dark = '#37251e',
  wood = '#74412a';
function construct(i: number, season: SeasonId) {
  const { w, h } = homes[i],
    m = new Model(73 + i),
    r = m.rand,
    light = new Model();
  const winter = season === 'winter',
    white = i % 2 === 0 ? '#d4bb95' : '#a1754e',
    tile = winter ? '#a3b8c6' : '#3e484a';
  m.box([0, -0.16, 0], [2 * w + 0.15, 0.87, 2.19], '#504b42');
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 10; j++) {
      const length = (2 * w + 0.19) / 10;
      m.box(
        [(j - 4.5) * length, -0.045 + k * 0.125, 1.098],
        [length - 0.012, 0.118, 0.118],
        tint('#8e8170', 0.6 + 0.55 * r()),
        [0, r() * 0.059, 0],
      );
    }
  for (let k = 0; k < 3; k++)
    m.box(
      [0, 0.235 - 0.09 * k, 1.17 + 0.177 * k],
      [1.02 + 0.06 * k, 0.09, 0.21],
      tint('#948373', 1 - k * 0.07),
    );
  for (let k = 0; k < 5; k++)
    m.box([0.035 * sin(k * 7), 0.012, 1.68 + 0.171 * k], [0.76 + 0.16 * r(), 0.028, 0.158], '#a3947b', [
      0,
      0.08 * sin(k * 9),
      0,
    ]);
  m.box([0, 0.29, 0], [2 * w + 0.27, 0.072, 2.27], '#87654b');
  const top = h + 0.26;
  m.box([0, 0.3 + h * 0.49, -0.16], [2 * w, h - 0.04, 1.43], white);
  for (const s of [-1, 1]) {
    m.box([s * (w - 0.064), 0.31 + h * 0.46, 0.715], [0.128, h * 0.92, 0.35], white);
    m.tri([s * w, top, -0.89], [s * w, top, 0.91], [s * w, top + 0.73, 0], white);
    for (let j = 0; j < 9; j++)
      m.box([s * w, top + 0.036 * j, 0], [0.061, 0.052, 1.94 - 0.17 * j], tint(wood, 0.74 + r() * 0.33));
  }
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * w * 0.64,
      b = w * 0.51;
    if (j !== 1) {
      m.box([x, 0.94, 0.59], [b, 0.83, 0.09], dark);
      light.box([x, 0.97, 0.645], [b - 0.08, 0.68, 0.025], tint(winter ? '#ff9239' : '#ffba5e', 1.65));
      for (let k = -3; k <= 3; k++) m.box([x + (b * k) / 7, 0.97, 0.672], [0.024, 0.74, 0.037], wood);
      for (const v of [-0.31, -0.21, 0.21, 0.31]) m.box([x, 0.97 + v, 0.678], [b, 0.022, 0.04], dark);
      m.box([x, 0.554, 0.69], [b + 0.1, 0.065, 0.24], wood);
    } else {
      m.box([0, 0.83, 0.61], [0.74, 1.06, 0.094], dark);
      for (let k = 0; k < 8; k++)
        m.box([(k - 3.5) * 0.079, 0.838, 0.67], [0.076, 1.01, 0.039], tint(wood, 0.78 + r() * 0.44));
      for (const s of [-1, 1]) {
        m.box([s * 0.364, 0.855, 0.687], [0.065, 1.09, 0.052], season === 'winter' ? '#b52b18' : dark);
        m.lump([s * 0.051, 0.85, 0.715], [0.021, 0.034, 0.016], '#dbab58', 1);
      }
    }
  }
  for (const x of [-w, -w * 0.32, w * 0.32, w]) {
    m.rod([x, 0.31, 0.96], [x, top + 0.05, 0.96], 0.053, dark, 0.047, 9);
    m.box([x, 0.39, 0.96], [0.148, 0.148, 0.148], '#887965');
    m.box([x, top - 0.1, 0.96], [0.24, 0.095, 0.21], wood);
    m.beam([x, top - 0.34, 0.96], [x, top + 0.02, 1.29], 0.056, 0.062, wood);
  }
  for (const s of [-1, 1]) {
    m.box([0, top - 0.04, s * 0.95], [2 * w + 0.24, 0.124, 0.129], dark);
    const roof = (x: number, t: number): P => [
      x,
      top + 0.77 - 1.17 * t + 0.45 * t * t + 0.14 * Math.pow(abs(x) / (w + 0.34), 6) * t,
      s * t * 1.38,
    ];
    m.grid(30, 10, (u, t) => [roof((w + 0.34) * (2 * u - 1), t), tile, 0.6 + 0.21 * r()]);
    const n = Math.round(w * 24);
    for (let j = 0; j <= n; j++) {
      const x = (w + 0.34) * ((2 * j) / n - 1),
        c = tint(tile, 0.85 + 0.52 * r());
      for (let k = 0; k < 5; k++) m.rod(roof(x, k / 5), roof(x, (k + 1) / 5), 0.036, c, 0.042, 5);
      if (j % 3 === 0) {
        const p = roof(x, 1);
        m.beam([x, top + 0.18, s * 0.65], [x, p[1] - 0.069, p[2]], 0.061, 0.065, wood);
      }
    }
    for (let k = 0; k < 8; k++) {
      const x = (w + 0.34) * (k / 4 - 1);
      m.beam(roof(x, 1), roof(x + (w + 0.34) / 4, 1), 0.092, 0.082, dark);
    }
    if (winter || season === 'autumn') {
      const x = s * w * 0.84;
      m.rod([x, top - 0.04, 1.18], [x, top - 0.48, 1.18], 0.013, '#c78a38');
      light.lump([x, top - 0.26, 1.18], [0.105, 0.143, 0.105], tint('#ff4716', 1.63), 2, 0);
      for (const dy of [-0.136, 0.136]) m.box([x, top - 0.26 + dy, 1.18], [0.12, 0.035, 0.12], '#dcaa4c');
    }
  }
  m.rod([-w - 0.45, top + 0.78, 0], [w + 0.45, top + 0.78, 0], 0.094, tile, 0.094, 9);
  // Rounded ridge caps, shaded tile joints and exposed tie beams.
  for (const side of [-1, 1]) {
    const x = side * (w + 0.35);
    m.tube(
      [
        [x - side * 0.24, top + 0.81, 0],
        [x, top + 0.81, 0],
        [x + side * 0.118, top + 0.91, 0],
      ],
      0.056,
      tile,
    );
    for (let k = 0; k < 9; k++) {
      const t = (k + 0.38) / 9;
      const p: P = [0, top + 0.775 - 1.17 * t + 0.45 * t * t, side * t * 1.38];
      m.rod([-w - 0.08, p[1], p[2]], [w + 0.08, p[1], p[2]], 0.016, tint(tile, 0.61), 0.012, 5);
    }
    const x0 = side * w * 0.63;
    for (const q of [-1, 1]) {
      m.beam([x0 + q * 0.06, top - 0.23, 0.718], [x0 + q * 0.28, top - 0.047, 0.718], 0.046, 0.06, dark);
    }
    if (i % 2 === 0)
      for (let k = 0; k < 9; k++) {
        const t = 0.36 + k * 0.125;
        m.box([side * (w + 0.004), t, -0.19], [0.049, 0.021, 1.4], tint(wood, 0.68));
      }
  }
  const chimney = (i % 2 ? 1 : -1) * w * 0.57;
  m.box([chimney, top + 0.63, -0.45], [0.22, 0.93, 0.235], '#79604c');
  m.box([chimney, top + 1.1, -0.45], [0.28, 0.067, 0.29], dark);
  if (season === 'autumn')
    for (let j = 0; j < 5; j++) {
      const x = w * (0.39 + j * 0.076);
      m.rod([x, top, 1.12], [x, top - 0.73, 1.12], 0.006, wood);
      for (let k = 0; k < 12; k++)
        m.lump(
          [x + 0.028 * sin(k * 5), top - 0.16 - 0.041 * k, 1.126 + r() * 0.042],
          [0.021, 0.072, 0.021],
          tint('#d33416', 0.68 + r() * 0.62),
          0,
          0.09,
          [0, 0, 0.45 * sin(k * 5)],
        );
    }
  for (const s of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const x = s * (w + 0.16);
      m.rod([x, -0.06, 1.13 + k * 0.27], [x, 0.41 + r() * 0.08, 1.13 + k * 0.27], 0.028, wood);
      if (!k) for (const y of [0.15, 0.35]) m.rod([x, y, 1.11], [x, y, 2.24], 0.022, wood);
    }
  if (i === 0 || i === 3) {
    // A wood store against the outer gable.
    const s = i === 0 ? -1 : 1;
    for (let j = 0; j < 12; j++) {
      m.box([s * (w + 0.046 + j * 0.082), 0.52, 0.5], [0.076, 1.58, 0.11], tint(wood, 0.51 + r() * 0.55));
      m.beam(
        [s * w, top - 0.07, 0.87 - j * 0.16],
        [s * (w + 1.21), top - 0.59, 0.87 - j * 0.16],
        0.13,
        0.155,
        tile,
      );
    }
    m.box([s * (w + 0.96), 0.51, -0.21], [0.14, 1.44, 1.55], dark);
  }
  for (let j = 0; j < 32; j++) {
    const a = j * 2.4,
      t = 0.025 + 0.034 * r();
    m.lump(
      [cos(a) * (w + 0.23), 0.019, 1.52 + 0.57 * sin(a)],
      [t, 0.023, t * 0.48],
      tint('#965824', 0.48 + r() * 0.73),
      0,
      0.2,
      [0, a, 0],
    );
  }
  if (i % 2 === 0)
    for (let k = 0; k < 4; k++)
      for (let j = k; j <= 6 - k; j++)
        m.rod(
          [-w + 0.33 + j * 0.106, 0.06 + k * 0.09, 1.14],
          [-w + 0.33 + j * 0.106, 0.06 + k * 0.09, 1.62],
          0.052,
          tint('#ab774a', 0.53 + r() * 0.56),
        );
  return [m.build(), light.build()];
}
export function House({ index, season }: { index: number; season: SeasonId }) {
  const { x, y, z, a, w } = homes[index];
  const [frame, lit] = useMemo(() => construct(index, season), [index, season]);
  const trays = season === 'summer' ? (['honeysuckle', 'lily'] as const) : (['chili', 'ginger'] as const);
  return (
    <group position={[x, y, z]} rotation-y={a}>
      <Solid geo={frame} name={'院落' + (index + 1)} />
      <Solid geo={lit} lit={false} shadow={false} />
      {(season === 'autumn' || season === 'summer') &&
        trays.map((kind, j) => (
          <group key={kind} position={[w - 0.23 - j * 0.42, 0.11, 1.55 + j * 0.3]}>
            <mesh>
              <cylinderGeometry args={[0.22, 0.196, 0.12, 28]} />
              <meshStandardMaterial color="#996635" />
            </mesh>
            <mesh rotation-x={-Math.PI / 2} position-y={0.062}>
              <circleGeometry args={[0.212, 32]} />
              <meshStandardMaterial map={getBambooTrayTexture(kind)} />
            </mesh>
          </group>
        ))}
    </group>
  );
}
