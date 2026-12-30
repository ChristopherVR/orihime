import * as THREE from 'three';
import type { HeadLook } from './heads.ts';
import type { FilmSet } from './stages.ts';
import { Form } from './sculpt.ts';
import { type Kit, type V3, HAIR, shade } from './toon.ts';

const { PI, sin, cos } = Math;
const [gold, enamel, silk, ocean, pearl] = ['#efbc6a', '#292455', '#fff4e5', '#23809e', '#8fe7ea'];
const turn: V3 = [0, PI / 2, 0];

/** The double point of the Spindle recurs on Lys jewellery and on the folds of the gown. */
function stone(k: Kit, x: number, y: number, z: number, r: number) {
  const cut = (s: number, c: string, front: number, light = 0) => {
    const w = s * r;
    k.slab(
      [
        [0, 1.65 * w],
        [-w, 0.24 * w],
        [-0.61 * w, -0.83 * w],
        [0, -1.68 * w],
        [0.61 * w, -0.83 * w],
        [w, 0.24 * w],
      ],
      0.4 * r,
      c,
      { at: [front, y, z], rot: turn, bevel: 0.073 * r, gloss: 0.4, glow: light || undefined, bare: front > x },
    );
  };
  cut(1, gold, x);
  cut(0.82, enamel, x + 0.2 * r);
  cut(0.65, ocean, x + 0.37 * r);
  k.slab(
    [
      [0, 0.97 * r],
      [0.44 * r, 0.17 * r],
      [0, -0.86 * r],
      [-0.38 * r, 0.17 * r],
    ],
    0.2 * r,
    pearl,
    { at: [x + 0.57 * r, y, z], rot: turn, bevel: 0.03 * r, glow: 0.95 },
  );
  k.ball(0.17 * r, 0.25 * r, 0.17 * r, '#fffbe6', { at: [x + 0.72 * r, y + 0.38 * r, z - 0.13 * r], glow: 1.24, n: 8 });
}

/** Broad locks taper into a streaming train below the shoulders. Widths and
 * colours vary independently so the overlapping layers read in silhouette. */
export function hairTrain(k: Kit, l: HeadLook) {
  const fall = new THREE.Color('#7f95dd');
  for (let i = -8; i <= 8; i++) {
    const u = i / 8,
      a = u * PI * 0.5;
    const end = -100 + 29 * u * u + sin(i * 12.7) * 9;
    const strand: V3[] = [
      [-5, 19, 0],
      [-4 - cos(a) * 14, 10, sin(a) * 16],
      [-5 - cos(a) * 13, -8, sin(a) * 18],
      [-13 - 8 * cos(a), -33, 23 * sin(a)],
      [-18 - 6 * cos(a), -59 + 12 * u * u, 33 * u],
      [-18 - ((2 * i) % 3), end, 54 * u + sin(i) * 6],
    ];
    k.blade(strand, 4.1 + 0.5 * cos(i), l.hair, {
      from: [0, 3, 0],
      thick: 0.36,
      gloss: HAIR,
      n: 14,
      paint: (c, p) => {
        c.lerp(fall, Math.min(0.92, Math.max(0, -p.y / 111 + 0.085 * sin(i))));
      },
    });
    if (i % 2 === 0) k.lock(strand, 0.36, '#b7e5ff', { glow: 0.83, n: 14 });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const path: V3[] = [
        [4, 17, 5 * s],
        [1, 5, (16 + i) * s],
        [-6, -14, (17 + 2 * i) * s],
        [-11 - i, -30, (22 + 4 * i) * s],
        [-13, -43 - i * 4, (36 + i * 6) * s],
        [-21, -61 + i * 3, (40 + 9 * i) * s],
        [-26, -67 + 4 * i, (57 + 10 * i) * s],
      ];
      k.blade(path, 2.8 - i * 0.5, i === 1 ? '#9fb7ef' : l.hair, { from: [4, 2, 0], thick: 0.3, gloss: HAIR, n: 18 });
    }
    k.lock(
      [
        [10, 12, s * 9],
        [12, 2, s * 13],
        [11, -15, s * 15.3],
        [16, -29, s * 16.4],
        [19, -49, s * 20],
        [16, -76, s * 24],
      ],
      1.46,
      '#f8f4eb',
      { n: 20, gloss: HAIR, flat: 0.76 },
    );
  }
}

export function diadem(k: Kit) {
  // A swept pair of golden wings grows from the temples. The pendant hangs
  // within the hollow of the brow piece instead of piercing the fringe.
  for (const s of [-1, 1]) {
    const a: V3[] = [
      [19, 9.1, 0],
      [17.6, 11.8, 7.6 * s],
      [10, 13, 15.3 * s],
      [3, 9, 17 * s],
      [-6, 6, 16 * s],
    ];
    k.lock(a, 0.97, gold, { tip: 0.68, gloss: 0.61 });
    k.lock(
      a.map(([x, y, z]) => [x, y + 1.65, z] as V3),
      0.3,
      '#ffe6a0',
      { tip: 0.19, glow: 0.81 },
    );
    const foot: V3 = [6, 8, s * 16];
    for (let i = 0; i < 3; i++) {
      const curve: V3[] = [foot, [4, 11 - i * 1.4, s * 19], [-1 - i, 16 - i * 3, s * (21 + 2 * i)], [-8 - 4 * i, 24 - i * 4, s * (24 + 2 * i)]];
      k.blade(curve, 2.36 - i * 0.36, i === 1 ? ocean : gold, { from: [-19, 1, 0], thick: 0.31, gloss: 0.54 });
      k.lock(
        curve.map(([x, y, z]) => [x + 0.63, y, z] as V3),
        0.29,
        '#ffe3a7',
        { glow: 0.85 },
      );
    }
    stone(k, 7, 7.2, 17 * s, 1.96);
    k.lock(
      [
        [6, 7, 17 * s],
        [5, 2, 18.45 * s],
        [6, -7, 18.8 * s],
      ],
      0.23,
      gold,
      { tip: 0.22 },
    );
    for (let i = 0; i < 3; i++) k.ball(0.6, 0.63, 0.6, i === 1 ? pearl : gold, { at: [5.4, 1.4 - 2.94 * i, 18.6 * s], gloss: 0.66, n: 9 });
    stone(k, 6, -10.9, 18.8 * s, 1.94);
    for (let i = 0; i < 2; i++)
      k.lock(
        [
          [18, 11, s * 2.8],
          [15, 15, s * (5 + 4 * i)],
          [9, 19, s * (6 + 5 * i)],
          [0, 22.7, s * (9 + 4 * i)],
        ],
        0.62,
        gold,
        { gloss: 0.48 },
      );
  }
  stone(k, 19.44, 9, 0, 2.05);
  k.lock(
    [
      [18.5, 11.1, 0],
      [16.4, 15, 0],
      [10, 21.2, 0],
      [5, 27, 0],
    ],
    0.92,
    gold,
    { gloss: 0.49 },
  );
  k.ball(0.6, 0.58, 0.58, '#ffd394', { at: [18.8, 5.2, 0], glow: 0.96, n: 12 });
}

export function robe(k: Kit, l: HeadLook, f: Form) {
  const neckline = (a: number) => 26.8 + 8.2 * Math.abs(sin(a * 0.5)) ** 0.7;
  k.add(f.solid(32), l.skin);
  k.add(
    f.shell(
      (u, v) => {
        const a = (u - 0.5) * PI * 2;
        return [-3 + (3 + neckline(a)) * v, a];
      },
      { out: 0.48, thick: 0.64, nu: 48, nv: 16 },
    ),
    silk,
  );
  for (const s of [-1, 1]) {
    k.add(
      f.shell(
        (u, v) => {
          const a = s * (0.22 + 1.58 * u) * (0.36 + 0.64 * v);
          return [-3 + (neckline(a) + 3) * v, a];
        },
        { out: 0.77, thick: 0.4, nu: 16, nv: 16 },
      ),
      l.coat,
    );
    for (let i = 0; i < 3; i++)
      k.add(
        f.seam(
          (t) => {
            const a = s * (0.24 + i * 0.26) * (0.36 + 0.64 * t);
            return [1 + (neckline(a) - 1) * t, a];
          },
          i ? 0.13 : 0.26,
          0.94,
        ),
        i ? pearl : gold,
        { bare: true, gloss: 0.41 },
      );
    for (let i = 0; i < 2; i++)
      k.add(
        f.seam((t) => [5 + 17 * t, s * (1.68 - 0.3 * i) * (1 - t) ** 1.41], 0.22, 0.98),
        gold,
        { bare: true, gloss: 0.33 },
      );
  }
  for (const [dy, w] of [
    [-0.95, 0.62],
    [0.57, 0.24],
  ] as const)
    k.add(
      f.seam(
        (t) => {
          const a = (t - 0.5) * PI * 2;
          return [neckline(a) + dy, a];
        },
        w,
        0.89,
        56,
      ),
      gold,
      { gloss: 0.42 },
    );
  k.add(
    f.shell((u, v) => [35 + v * 2.6, u * 2 * PI], { out: 0.54, thick: 0.73, nu: 26, nv: 4 }),
    enamel,
  );
  for (const y of [34.95, 37.54])
    k.add(
      f.seam((t) => [y, 2 * t * PI], 0.24, 0.61, 30),
      gold,
      { gloss: 0.45 },
    );
  for (const sign of [-1, 1]) {
    k.add(
      f.seam((t) => [28 + 7 * t, sign * 0.98 * t], 0.165, 0.42),
      gold,
      { bare: true, gloss: 0.38 },
    );
    k.lock(
      [
        [0, 34, 5 * sign],
        [-0.5, 33, 10 * sign],
        [-3, 32, 16 * sign],
        [-5, 36, 21 * sign],
      ],
      1.2,
      gold,
      { gloss: 0.46 },
    );
  }
  stone(k, 10.52, 24.9, 0, 2.72);
  for (let n = 0; n < 4; n++) k.ball(0.39, 0.56, 0.39, gold, { at: f.at(18.96 - 1.88 * n, 0, 0.64).toArray() as V3, gloss: 0.52, n: 10 });
}

export function mantle(k: Kit, z: number, f: Form) {
  k.add(f.solid(18), silk);
  for (let i = 0; i < 2; i++) {
    const seam = (a: number) => -3 - 3 * i - 3.4 * z * sin(a);
    k.add(
      f.shell((u, v) => [seam(2 * PI * u) + v * 3.5, 2 * PI * u], { out: 1.14 - 0.37 * i, thick: 1.25, nu: 24, nv: 6 }),
      i ? ocean : enamel,
    );
    k.add(
      f.seam((t) => [seam(2 * t * PI), 2 * t * PI], 0.29, 1.19 - 0.39 * i, 28),
      gold,
      { gloss: 0.45 },
    );
  }
  for (let j = 0; j < 3; j++)
    k.add(
      f.seam((t) => [-9 - 1.68 * j - 1 * z * sin(2 * t * PI), 2 * t * PI], 0.17, 0.12, 26),
      gold,
      { gloss: 0.33, bare: true },
    );
}

export function train(k: Kit) {
  // The envoy is a projection. Her dress trails from the waist to the light
  // well, concealing the transmitter below her feet.
  const skirt = new Form([
    [-62, 25, 38, 35],
    [-55, 19, 30, 30],
    [-30, 14, 16, 18],
    [-9, 10, 11, 12],
    [3, 7.1, 7, 8.7],
    [6, 7.7, 7, 8.4],
  ]);
  const dusk = new THREE.Color('#81add8');
  k.add(skirt.solid(44), silk, { paint: (c, p) => c.lerp(dusk, Math.max(0, -p.y / 91)) });
  for (const s of [-1, 1]) {
    k.add(
      skirt.shell((u, v) => [-62 + 66 * v, s * (0.42 + 0.29 * (1 - v) + u * 1.58)], { out: 0.5, thick: 0.6, nu: 18, nv: 22 }),
      shade(ocean, -0.18),
    );
    k.add(
      skirt.seam((t) => [-61 + t * 65, s * (0.42 + 0.29 * (1 - t))], 0.35, 0.55, 28),
      gold,
      { gloss: 0.54 },
    );
  }
  k.add(
    skirt.shell((u, v) => [1 + v * 3.3, 2 * u * PI], { out: 1, thick: 1.1, nu: 36 }),
    gold,
  );
  stone(k, 8.6, 2, 0, 2.2);
}

/** A transmission carried on light from Lys. The strands are curves in the
 * room, at different depths, so the crown moves through them on the push in. */
export function annunciation(s: FilmSet) {
  const thread = s.make(
    'Lys coronet',
    (k) => {
      const arc = (r: number, h: number, c: string, w: number, n: number, start: number, end: number) => {
        const points = Array.from({ length: 51 }, (_, i) => {
          const a = start + ((end - start) * i) / 50;
          return new THREE.Vector3(sin(a) * r, cos(a) * h, n + 1.9 * sin(4 * a));
        });
        k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 108, w, 6), c, { glow: 0.89 });
      };
      arc(22.3, 24.5, '#ffc783', 0.19, 0, -2.1, 2.1);
      arc(24.5, 26.2, '#ffd886', 0.064, -1, -2.38, 2.38);
      arc(32.8, 31.7, '#9edce8', 0.09, -3, -1.96, 1.96);
      for (let n = -8; n <= 8; n++) {
        const a = (n * PI) / 14;
        const r = n % 2 ? 28 : 31.4;
        const tip = n % 2 ? 2.1 : n % 4 ? 4.1 : 7.7;
        const pos = (d: number, x = 0): V3 => [sin(a) * d + cos(a) * x, cos(a) * d - sin(a) * x, -1.4];
        const light = n % 2 ? '#ffdf9c' : '#ffd484';
        k.lock([pos(25), pos(r), pos(r + tip)], n % 2 ? 0.13 : 0.34, light, { glow: 0.84 });
        k.ball(0.54, 0.54, 0.54, '#fff2ce', { at: pos(r), glow: 1.21, n: 8 });
        if (n % 2) continue;
        for (const side of [-1, 1]) {
          k.lock([pos(25), pos(29, side * 1.82), pos(r + tip * 0.45)], 0.13, light, { glow: 0.81 });
        }
      }
      // The lower branches dissolve into threads of the projector.
      for (const z of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const path: V3[] = [
            [z * 22.3, 0, 0],
            [z * (21 + i * 3), -10, -2],
            [z * (34 + 6 * i), -17 - i * 1.8, -5],
            [z * (58 + i * 4), -7 - 4 * i, -14],
            [z * (98 + i * 3), 9 - i * 7, -2],
          ];
          k.lock(path, 0.093, '#91dbe4', { glow: 0.72, n: 32 });
          k.blade(path, 0.53, '#67abcf', { from: [0, 0, -86], glow: 0.53, n: 32 });
        }
    },
    0,
    116,
    -24,
  );
  const stars = s.make(
    'Lys star field',
    (k) => {
      for (let i = 0; i < 148; i++) {
        const a = 2.4 * i,
          r = 37 + ((i * 47) % 59);
        const at: V3 = [sin(a) * r, cos(a) * r, 6 * sin(i * 3.1)];
        const w = i % 13 ? 0.13 + (i % 3) * 0.045 : 0.43;
        k.ball(w, w, w, i % 4 ? '#bdf4ff' : '#ffe7ba', { at, n: 7, glow: 1.3 });
        if (i % 13 === 0)
          for (const j of [-1, 1])
            k.lock([at, [at[0], at[1] + 0.34 * j, at[2]], [at[0], at[1] + 2.8 * j, at[2]]], 0.18, '#f1f7ff', { glow: 0.93 });
      }
    },
    0,
    112,
    -46,
  );
  const envoy = s.cast.get('ilma')?.f;
  s.tick(({ t }) => {
    const smooth = THREE.MathUtils.smoothstep;
    envoy?.handToHeart(smooth(t, 2.3, 3.88) - smooth(t, 5.3, 7.6));
    thread.position.y = 115.6 + 0.83 * sin(0.95 * t);
    thread.rotation.y = sin(0.42 * t) * 0.13;
    stars.rotation.z = 0.022 * t;
  });
  s.glow('#63c6f9', 142, 0.29, 0, 120, -39, 0.044);
  s.glow('#be80ff', 122, 0.23, -48, 91, -27);
  s.glow('#ffbc7e', 74, 0.23, 32, 151, -38);
  s.drift(106, [230, 200, 132], 1.38, '#c4eeff', [2.2, 4, 0.93], 115);
  s.cam([-8, 108, 240], [6, 114, 158], [0, 108, 0], [0, 113.5, 0], 26);
}
