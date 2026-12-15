import { StudioLanterns } from './BlenderDetails';
import { useMemo } from 'react';
import { Model, Solid, Sun, tint, sin, cos, P } from './Model';
const umber = '#47281e',
  dark = '#291c19',
  wood = '#7c452b',
  reed = '#b38a52',
  bronze = '#ba8541';
type Room = 'loom' | 'ink' | 'study';
function workshop(kind: Room) {
  const m = new Model(79),
    r = m.rand,
    lit = new Model(),
    study = kind === 'study',
    loom = kind === 'loom';
  const y = study ? -1.28 : loom ? -1.66 : -0.44,
    z = study ? 1.05 : 0.45,
    depth = study ? 6 : 3.94,
    width = study ? 10 : loom ? 11 : 7.68;
  m.box([0, 7.43, 1.8], [18.3, 0.22, 17.3], dark);
  for (let k = -3; k <= 4; k++) {
    m.box([0, 7.08, k * 2.06], [18, 0.36, 0.35], umber);
    m.box([0, 6.86, k * 2.06], [18, 0.064, 0.46], wood);
  }
  for (let k = -16; k <= 16; k++) {
    m.box([k * 0.68, -3.07, -1], [0.668, 0.16, 21], tint(dark, 0.63 + r() * 0.42));
    m.box([k * 0.68, 0.6, -6.49], [0.67, 16, 0.27], tint(umber, 0.51 + r() * 0.49));
  }
  for (const s of [-1, 1]) {
    m.box([s * 8.94, 0.5, -1], [0.12, 17, 16], dark);
    for (let i = 0; i < 5; i++) m.box([s * (1.55 + 2.26 * i), 1, -6.08], [0.26, 14, 0.45], dark);
    for (let i = 0; i < 8; i++) m.box([s * 8.65, 1, -6 + i * 1.78], [0.32, 15, 0.32], umber);
    m.box([s * 6.96, 0.2, -4.24], [2.96, 8, 0.83], dark);
    for (let i = 0; i < 6; i++) {
      const h = i * 1.15 - 1.42;
      m.box([s * 6.96, h, -4.16], [3.18, 0.12, 1.22], wood);
      for (let j = 0; j < 3; j++) {
        const x = s * (5.97 + j * 0.98);
        if (r() < 0.24) continue;
        if (!study && (i + j) % 3 !== 0) {
          const clay = loom ? ['#243745', '#983c22', '#c19351'][(i + j) % 3] : '#493b2c';
          const base = h + 0.063,
            top = base + 0.27 + r() * 0.46;
          m.rod([x, base, -4], [x, top, -4], 0.21, clay, 0.26, 16);
          if (loom) {
            for (let k = 0; k < 12; k++)
              m.rod(
                [x, base + ((top - base) * k) / 12, -4],
                [x, base + ((top - base) * k) / 12 + 0.019, -4],
                0.25,
                tint(clay, 1.42),
                0.25,
                12,
              );
            for (const u of [base, top]) m.rod([x, u, -4], [x, u + 0.038, -4], 0.297, reed, 0.297, 16);
          } else {
            m.rod([x, top, -4], [x, top + 0.12, -4], 0.263, clay, 0.12, 16);
            m.rod([x, top + 0.12, -4], [x, top + 0.16, -4], 0.135, bronze, 0.136, 16);
            m.box([x, base + 0.14, -3.765], [0.183, 0.18, 0.014], '#a95532', [0, 0, 0.78]);
          }
          continue;
        }
        for (let k = 0; k < 2 + Math.floor(r() * 4); k++) {
          m.box(
            [x, h + 0.135 + k * 0.16, -3.91],
            [0.89, 0.145, 0.64],
            tint(study ? '#334256' : '#8a6844', 0.76 + r() * 0.48),
            [0, r() * 0.16, 0],
          );
          m.box([x, h + 0.135 + k * 0.16, -3.59], [0.49, 0.074, 0.026], '#bb975e');
        }
      }
    }
  }
  for (let j = -1; j <= 1; j++) {
    const x = j * 3.32,
      glint = study ? '#385064' : loom ? '#869d9d' : '#d8a160';
    lit.box([x, 2.6, -5.96], [3.24, 4.77, 0.12], tint(glint, j === 0 ? 0.41 : study ? 0.91 : 0.56));
    for (let k = -4; k <= 4; k++)
      m.box([x + k * 0.395, 2.6, -5.82], [k % 4 ? 0.056 : 0.134, 4.89, 0.16], dark);
    for (let k = -6; k <= 6; k++) {
      m.box([x, 2.6 + k * 0.387, -5.8], [3.26, k % 3 ? 0.05 : 0.117, 0.132], dark);
      if (k % 3 === 0)
        for (let i = -3; i < 4; i++)
          m.box(
            [x + 0.397 * (i + 0.5), 2.6 + k * 0.387, -5.71],
            [0.253, 0.253, 0.066],
            umber,
            [0, 0, 0.785],
          );
    }
  }
  for (const h of [0.1, 5.15, 6.41]) m.box([0, h, -5.87], [18, 0.23, 0.64], wood);
  // Joinery: individual boards, mitred apron, through legs and stretchers.
  for (let i = 0; i < 9; i++) {
    const off = z + depth * ((i + 0.5) / 9 - 0.5);
    m.box([0, y - 0.098, off], [width, 0.196, depth / 9 - 0.006], tint('#6c402a', 0.73 + r() * 0.38));
    for (let j = 0; j < 35; j++) {
      const length = 0.075 + r() ** 2 * 1.23;
      m.box(
        [(r() - 0.5) * (width - length), y + 0.0006, off + (r() - 0.5) * depth * 0.104],
        [length, 0.001, 0.002 + r() * 0.009],
        tint(wood, 0.46 + r() * 0.86),
        [0, 0.012 * r(), 0],
      );
    }
  }
  for (const s of [-1, 1]) {
    const zz = z + s * (depth / 2 - 0.28);
    m.box([0, y - 0.38, zz], [width - 0.62, 0.38, 0.145], umber);
    m.box([0, y - 0.55, zz], [width - 0.63, 0.048, 0.21], wood);
    m.box([0, y - 0.154, zz + s * 0.28], [width, 0.05, 0.025], dark);
    for (const a of [-1, 1]) {
      const x = a * (width * 0.5 - 0.44);
      m.box([x, (y - 3) / 2, zz], [0.278, 3 + y, 0.278], wood);
      m.box([x, -2.83, zz], [0.328, 0.296, 0.328], dark);
      m.beam([x, y - 0.95, zz], [x - a * 0.67, y - 0.26, zz], 0.158, 0.164, umber);
      m.box([x, -2.48, z], [0.18, 0.152, depth - 0.42], umber);
    }
  }
  // Ribbed lanterns with recessed paper diffusers.
  for (const s of [-1, 1]) {
    const x = s * (loom ? 4.24 : study ? 5.82 : 5.15),
      h = s === 1 ? 3.56 : 3.08;
    m.rod([x, h + 0.77, -2.44], [x, 7.3, -2.44], 0.015, umber);
  }
  if (loom) {
    for (const s of [-1, 1]) {
      m.box([s * 2.56, 1.067, 0.2], [0.174, 5.5, 0.16], wood);
      m.box([s * 2.56, y + 0.083, 0.19], [0.46, 0.166, 1.57], umber);
      m.beam([s * 2.56, y, 0.83], [s * 2.56, y + 0.92, 0.2], 0.112, 0.107, wood);
      m.box([s * 2.56, 3.85, 0.2], [0.266, 0.134, 0.257], bronze);
      for (let j = 0; j < 4; j++) {
        const x = s * (3.1 + 0.473 * j),
          z = 0.45 + 0.4 * sin(j * 3.7);
        m.rod([x, y, z], [x, y + 0.75, z], 0.093, reed);
        for (let k = 0; k < 22; k++)
          m.rod(
            [x, y + 0.08 + k * 0.025, z],
            [x, y + 0.113 + k * 0.025, z],
            0.182,
            tint(['#a92920', '#d78e2b', '#dbc298', '#214766'][j], 0.76 + r() * 0.31),
            0.182,
            12,
          );
        for (const h of [0.05, 0.65]) m.rod([x, y + h - 0.044, z], [x, y + h, z], 0.215, wood, 0.216, 16);
      }
    }
  } else {
    const x = study ? -2.74 : 2.62;
    m.rod([x, y, 0], [x, y + 0.67, 0], 0.248, '#513227', 0.26, 24);
    for (const h of [0.07, 0.61]) m.rod([x, y + h, 0], [x, y + h + 0.033, 0], 0.264, bronze, 0.264, 24);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        h = y + 1.19 + r() * 0.55,
        p: P = [x + 0.346 * cos(a), h, 0.35 * sin(a)];
      m.rod([x + 0.131 * cos(a), y + 0.35, 0.131 * sin(a)], p, 0.026, i % 2 ? reed : dark);
      m.rod(p, [p[0] + 0.016, h + 0.108, p[2]], 0.044, dark, 0.042);
      m.rod(
        [p[0] + 0.016, h + 0.108, p[2]],
        [p[0] + 0.073 * cos(a), h + 0.377, p[2] + 0.058 * sin(a)],
        0.047,
        '#d2ba8b',
        0.003,
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = (study ? -3.52 : 1.66) + i * 0.68,
        zz = (study ? 1.78 : 1.44) + 0.2 * sin(i * 4);
      m.rod([x, y, zz], [x, y + 0.135, zz], 0.173, '#b9b19d', 0.317, 28);
      m.rod(
        [x, y + 0.135, zz],
        [x, y + 0.14, zz],
        0.246,
        study ? dark : ['#ad2816', '#272122', '#b78522'][i],
        0.268,
        28,
      );
    }
    if (!study)
      for (let i = 0; i < 11; i++)
        m.box(
          [-2.34, y + 0.018 + i * 0.039, 1.24],
          [1.27, 0.038, 1.57],
          tint('#d7bf95', 0.72 + r() * 0.34),
          [0, 0.065 * sin(i), 0],
        );
    if (study)
      for (let i = 0; i < 5; i++) {
        const a = 0.079 * sin(4 * i),
          h = y + 0.166 * i;
        m.box([-3.76, h + 0.083, 0.32], [1.24, 0.139, 1.55], '#beaa82', [0, a, 0]);
        for (const t of [0.012, 0.154])
          m.box([-3.76, h + t, 0.32], [1.31, 0.024, 1.62], '#25364a', [0, a, 0]);
      }
  }
  // Tabletop details are batched with the room to avoid per-object draw calls.
  if (loom) {
    for (let i = 0; i < 3; i++) {
      const x = -1.52 + i * 0.43,
        z = 1.52 + i * 0.076;
      const thread = ['#bc3825', '#d8963b', '#c7b577'][i];
      m.lump([x, y + 0.14, z], [0.182, 0.148, 0.176], thread, 2, 0);
      for (let j = 0; j < 11; j++) {
        const t = j * 0.24;
        const pts: P[] = Array.from({ length: 23 }, (_, k) => {
          const a = (k * Math.PI) / 11;
          return [x + 0.185 * cos(a), y + 0.14 + 0.15 * sin(a) * cos(t), z + 0.184 * sin(a) * sin(t)];
        });
        m.tube(pts, 0.006, tint(thread, 0.49 + r() * 0.96), 4);
      }
      m.tube(
        [
          [x, y + 0.086, z + 0.14],
          [x + 0.15, y + 0.012, z + 0.2],
          [x + 0.49, y + 0.01, z + 0.16],
          [x + 0.9, y + 0.012, z + 0.28],
          [x + 1.58, y + 0.01, z - 0.19 + i * 0.023],
        ],
        0.009,
        thread,
        5,
      );
    }
    for (const sign of [-1, 1]) {
      const x = 1.55,
        z = 1.61;
      m.tube(
        [
          [x - 0.68, y + 0.019, z],
          [x - 0.48, y + 0.035, z + sign * 0.123],
          [x + 0.31, y + 0.03, z + sign * 0.141],
          [x + 0.62, y + 0.023, z],
        ],
        0.045,
        reed,
      );
    }
    m.rod([1.08, y + 0.081, 1.61], [1.97, y + 0.081, 1.61], 0.018, dark);
    m.rod([1.33, y + 0.081, 1.61], [1.8, y + 0.081, 1.61], 0.081, '#985025', 0.058, 14);
  } else {
    const x = study ? -2.74 : 2.62;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      m.rod(
        [x + 0.245 * cos(a), y + 0.08, 0.245 * sin(a)],
        [x + 0.257 * cos(a), y + 0.622, 0.257 * sin(a)],
        0.014,
        tint(reed, 0.62 + r() * 0.54),
        0.015,
        5,
      );
    }
    for (let i = 0; i < 3; i++) {
      const xx = (study ? -3.52 : 1.66) + i * 0.68,
        zz = (study ? 1.78 : 1.44) + 0.2 * sin(i * 4);
      for (let k = 0; k < 24; k++) {
        const a = (k * Math.PI) / 12;
        m.rod(
          [xx + 0.258 * cos(a), y + 0.083, zz + 0.258 * sin(a)],
          [xx + 0.258 * cos(a + 0.262), y + 0.083, zz + 0.258 * sin(a + 0.262)],
          0.008,
          '#354966',
        );
      }
    }
    if (!study) {
      m.rod([-2.65, y + 0.43, 1.34], [-2.65, y + 0.69, 1.34], 0.122, '#792819', 0.114, 4);
      m.lump([-2.65, y + 0.724, 1.34], [0.095, 0.078, 0.095], bronze, 1);
      m.rod([-2.46, y + 0.465, 1.14], [-1.99, y + 0.465, 1.56], 0.036, wood);
      m.rod([-1.99, y + 0.465, 1.56], [-1.76, y + 0.46, 1.77], 0.047, '#432018', 0.001);
    } else {
      for (const x of [-4.16, -4.04, -3.72, -3.38]) {
        m.tube(
          [
            [x, y + 0.832, 0.97],
            [x, y + 0.844, 1.114],
            [x, y + 0.763, 1.164],
            [x, y + 0.673, 1.152],
          ],
          0.012,
          '#d2bc86',
        );
      }
    }
  }
  return [m.build(), lit.build()];
}
export function Studio({ kind }: { kind: Room }) {
  const [frame, lit] = useMemo(() => workshop(kind), [kind]);
  return (
    <>
      <Solid geo={frame} />
      <StudioLanterns width={kind === 'loom' ? 4.24 : kind === 'study' ? 5.82 : 5.15} />
      <Solid geo={lit} lit={false} shadow={false} />
      <Sun at={[-4, 7, 4]} intensity={kind === 'study' ? 1.14 : 1.72} span={7} />
      <pointLight color="#ffac55" intensity={11} position={[3.52, 2.96, -1.4]} distance={8} />
      <pointLight
        color={kind === 'loom' ? '#8dbcfb' : '#ffaf5a'}
        intensity={16}
        position={[-3.42, 2.63, 1.86]}
        distance={7.71}
      />
    </>
  );
}
