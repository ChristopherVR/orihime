import * as THREE from 'three';
import { Kit, Skin, dice, part, shade, type V3 } from './toon.ts';

const { sin, cos, PI } = Math;
const hull = '#76818f',
  keel = '#3a4252',
  band = '#d8d8d2',
  heat = '#ff672a',
  steel = '#a9b8c5',
  char = '#241d2a';
const horizontal: V3 = [0, 0, PI / 2];
const upright: V3 = [PI / 2, 0, 0];

function forecastle(k: Kit) {
  k.loft(
    [
      [26, 11.2, -6.8, 10.9, 2.3],
      [36, 10.8, -6.6, 10.7, 2.3],
    ],
    band,
    { n: 24 },
  );
  k.loft(
    [
      [42, 10.4, -6.4, 10.3, 2.2],
      [45, 10.2, -6.2, 10.1, 2.2],
    ],
    band,
    { n: 24 },
  );
  for (let i = 0; i < 3; i++)
    k.tube(1.6, 1.6, 0.8, '#140c26', { at: [58 + i * 6, 2, 8.6 - i * 0.8], rot: upright, bare: true, mirror: true, n: 10 });
  k.slab(
    [
      [47, 1],
      [62, 1],
      [78, 5],
      [75, 2],
      [62, -2],
      [45, -2],
    ],
    0.45,
    '#a43532',
    { at: [0, -1.7, 14.84], rot: [0, 0.11, 0], mirror: true, bevel: 0.14 },
  );
}

function mast(k: Kit, split: boolean) {
  k.slab(
    [
      [-24, 0],
      [-20, 9],
      [8, 9],
      [18, 0],
    ],
    12,
    hull,
    { at: [-22, 10, 0], bevel: 1.2 },
  );
  k.slab(
    [
      [-9, 0],
      [-10, 13],
      [4, 13],
      [9, 0],
    ],
    8,
    shade(hull, 0.14),
    { at: [-22, 18, 0], bevel: 1.1 },
  );
  k.box(1, 1.5, 7.4, split ? '#381d24' : '#ffd48a', { at: [-15.6, 28, 0], rot: [0, 0, 0.36], glow: split ? 0 : 1.4, r: 0 });
  k.box(2, 1.6, 17, keel, { at: [-25, 33, 0], r: 0.5 });
  const top: V3 = split ? [-44, 50, 3] : [-37, 54, 0];
  k.limb([-27, 31, 0], [-32, 42, 0], 0.8, 0.59, keel);
  k.limb([-32, 42, 0], top, 0.59, 0.3, keel);
  k.limb([-31, 40, -8], [-31, 40, 8], 0.5, 0.45, keel);
  k.limb([-30, 29, -4.5], [-38, 41, -5.1], 0.72, 0.35, steel, { mirror: true });
  const [x, y, z] = top;
  k.limb([x + 3, y - 4, z - 4], [x + 3, y - 4, z + 4], 0.56, 0.46, keel);
  for (let i = 0; i < 4; i++)
    k.box(1.92, 1.22, 0.63, split ? '#170f22' : '#ffdaa5', { at: [-29 + 3.3 * i, 27.82, 4.1], mirror: true, r: 0.1, glow: split ? 0 : 1.5 });
}

function boom(k: Kit, detached = false) {
  const z = detached ? 0 : 21,
    mirror = !detached;
  k.loft(
    [
      [-104, 5, -5, 5],
      [-86, 6.6, -6.6, 6.6],
      [-46, 5, -5, 5],
      [-30, 1.4, -1.4, 1.4],
    ],
    shade(hull, -0.12),
    { at: [0, 0, z], mirror, n: 18, gloss: 0.3 },
  );
  k.loft(
    [
      [-61, 6, -6, 6],
      [-56, 5.89, -5.89, 5.89],
    ],
    band,
    { at: [0, 0, z], mirror, n: 18 },
  );
  k.loft(
    [
      [-55, 5.88, -5.88, 5.88],
      [-52, 5.64, -5.64, 5.64],
    ],
    '#af3835',
    { at: [0, 0, z], mirror, n: 18 },
  );
  k.lathe(
    [
      [3.8, -2],
      [4.6, 2.2],
      [5.4, 2.2],
      [4.9, -2],
    ],
    char,
    { at: [-103, 0, z], rot: horizontal, mirror, n: 16 },
  );
  k.torus(5.13, 0.54, steel, { at: [-101, 0, z], rot: [0, PI / 2, 0], mirror, n: 14 });
  k.tube(4.2, 4.2, 0.3, char, { at: [-104.1, 0, z], rot: horizontal, n: 14, bare: true, mirror });
  if (detached) {
    k.slab(
      [
        [-87, 0],
        [-83, -12],
        [-78, -7],
        [-65, -14],
        [-70, -5],
        [-55, -11],
        [-51, -2],
      ],
      1.96,
      keel,
      { rot: upright, at: [0, 1, 0] },
    );
    k.lock(
      [
        [-65, 0, 0],
        [-72, -1, -13],
        [-59, 4, -22],
        [-70, 7, -28],
      ],
      0.88,
      '#a65632',
      { n: 5, tip: 0.13 },
    );
  } else {
    k.slab(
      [
        [-88, 0],
        [-82, 14],
        [-58, 14],
        [-48, 0],
      ],
      2.2,
      keel,
      { at: [0, 1, 8], rot: upright, mirror: true },
    );
    k.slab(
      [
        [-60, 0],
        [-84, 21],
        [-72, 22],
        [-40, 0],
      ],
      1.8,
      keel,
      { at: [0, 9, 0] },
    );
    k.slab(
      [
        [-75, 15],
        [-76, 17],
        [-64, 17],
        [-61, 15],
      ],
      2.1,
      band,
      { at: [0, 9, 0], bevel: 0.14 },
    );
  }
}

/** Whole hulls and casualties use the same mountings and recognition marks. */
export function cruiser(k: Kit, broken: boolean) {
  k.loft(
    [
      [broken ? -60 : -92, 7, -6, 8, 1.8],
      [broken ? -54 : -70, 11, -9, 11, 2.2],
      [-10, 12, -9, 11, 2.4],
      [40, 10, -7, 10, 2.2],
      [78, 6, -4, 8, 1.8],
      [104, 1.4, 0, 4, 1.4],
    ],
    hull,
    { gloss: 0.3, n: 24 },
  );
  k.loft(
    [
      [broken ? -56 : -86, 7, -15, -6, 1.6],
      [-30, 9, -19, -6, 1.8],
      [40, 7, -14, -5, 1.6],
      [84, 2, -7, -2, 1.4],
    ],
    keel,
    { n: 22 },
  );
  forecastle(k);
  mast(k, false);
  if (!broken) boom(k);
}

// Static, buckled version of the three-barrel mounting. No gun sockets on wreckage.
function gun(k: Kit, x: number, y: number, loose = false) {
  k.tube(6.4, 6, 3.5, keel, { at: [x, y, 0], n: 18 });
  k.slab(
    [
      [-7.6, 0],
      [-7.2, 4],
      [-4.8, 5],
      [2.76, 5],
      [7, 2.35],
      [7.84, 0],
    ],
    10.8,
    hull,
    { at: [x, y + 1.85, 0], bevel: 0.83 },
  );
  k.box(1.85, 1.6, 14.3, keel, { at: [x - 4, y + 5, 0], r: 0.3 });
  for (const z of [-3.2, 0, 3.2]) {
    const end: V3 = [x + (z === 0 && loose ? 16 : 24), y + 7 + (z + 4) * 0.63, z * 1.15];
    k.limb([x + 4, y + 4, z], [x + 12, y + 6, z], 1.4, 1.06, char, { n: 9 });
    k.limb([x + 11, y + 6, z], end, 0.88, 0.71, keel, { n: 8 });
    k.tube(0.94, 0.94, 1.7, steel, { at: end, rot: horizontal, n: 8 });
  }
}

/** Sheared pressure hull. Cross decks and broken frames project beyond a blackened bulkhead.
 * The outer skin peels back in narrow wedges, leaving clear openings to space between ribs. */
function tear(k: Kit, x: number, side: 1 | -1, seed: number) {
  const d = dice(seed);
  const along = (p: number) => x + side * p;
  k.tube(10, 10, 0.69, char, { at: [along(0.34), 1, 0], rot: horizontal, n: 14 });
  for (const [r, col] of [
    [8.5, keel],
    [5.3, '#a45537'],
    [2.2, '#ef6823'],
  ] as const) {
    k.torus(r, r > 6 ? 0.94 : 0.52, col, { at: [along(0.88), 1, 0], rot: [0, PI / 2, 0], n: 12, glow: r < 3 ? 1.84 : 0 });
  }
  for (let j = -2; j < 3; j++) {
    const w = 10.1 - 1.13 * Math.abs(j),
      tip = 6 + d() * 9;
    k.slab(
      [
        [-w, 0],
        [-w, tip * 0.64],
        [-w * 0.26, tip],
        [1.9, tip * 0.76],
        [w, tip + 1],
        [w, 0],
      ],
      0.54,
      j % 2 ? keel : '#554857',
      { at: [x, 1 + j * 4.1, 0], rot: [PI / 2, 0, (-side * PI) / 2], bevel: 0.12 },
    );
  }
  for (let j = 0; j < 15; j++) {
    const a = (j * 2 * PI) / 15,
      y = 9 * sin(a),
      z = 10.7 * cos(a),
      lift = 1.02 + d() * 0.54,
      tip = d() * 14 + 3;
    const p: V3 = [along(tip), y * lift + 1, z * lift];
    k.limb([along(-3), y + 1, z], p, 1.07, 0.47, [keel, char, '#9e7561'][j % 3]!, { n: 5 });
    if (j % 3 !== 0) {
      k.slab(
        [
          [-3, -2.3],
          [tip * 0.54, -1.9],
          [tip + 2, 0.07],
          [tip * 0.23, 1.16],
          [tip * 0.55, 2.13],
          [-3, 2.46],
        ],
        0.73,
        j % 4 ? keel : hull,
        { at: [x, y + 1, z], rot: [-a, side > 0 ? 0 : PI, -0.16], bevel: 0.09 },
      );
    }
    if (j % 4 === 0) {
      k.lock(
        [p, [along(tip + 4), p[1] - 1, p[2] - 2], [along(tip + 8), p[1] + 2, p[2] - 5], [along(tip + 11), p[1] + 1, p[2] - 5]],
        0.42,
        '#753924',
        { tip: 0.17, n: 5 },
      );
    }
    if (j % 3 === 1) k.ball(1.8, 0.65, 0.73, heat, { at: p, glow: 2, n: 6 });
  }
  k.lock(
    [
      [x, -13, 3],
      [along(9), -16, 3],
      [along(13), -20, 6],
      [along(22), -17, 3],
    ],
    0.86,
    char,
    { tip: 0.34, n: 5 },
  );
  k.limb([x, -9, -4], [along(9), -13, -4], 1.16, 0.3, '#f59944', { glow: 1.81, n: 5 });
}

const sections = {
  stern(k: Kit) {
    k.loft(
      [
        [-92, 7, -6, 8, 1.8],
        [-70, 11, -9, 11, 2.2],
        [-43, 11.5, -9, 11, 2.3],
      ],
      hull,
      { n: 22 },
    );
    k.loft(
      [
        [-86, 7, -15, -6, 1.6],
        [-46, 8, -17, -6, 1.8],
      ],
      keel,
      { n: 16 },
    );
    boom(k);
    gun(k, -53, 10.6, true);
    tear(k, -43, 1, 101);
  },
  bridge(k: Kit) {
    k.loft(
      [
        [-46, 11.4, -9, 11, 2.3],
        [-10, 12, -9, 11, 2.4],
        [3, 11.58, -8.5, 10.6, 2.3],
      ],
      hull,
      { n: 24 },
    );
    k.loft(
      [
        [-47, 8, -17, -6, 1.6],
        [-33, 9, -19, -6, 1.8],
        [4, 8, -16, -6, 1.6],
      ],
      keel,
      { n: 18 },
    );
    mast(k, true);
    for (let i = 0; i < 9; i++)
      k.box(1.8, 1.22, 1.12, i === 3 || i === 7 ? heat : char, {
        at: [-39 + 4.6 * i, 2, 11.62],
        r: 0.22,
        glow: i === 3 || i === 7 ? 1.41 : 0,
        mirror: true,
      });
    k.slab(
      [
        [-42, 0],
        [-26, 0],
        [-19, 2],
        [-4, 2],
        [-12, -1.2],
        [-36, -2.5],
      ],
      1.05,
      '#9b322f',
      { at: [0, -4, 10.78], bevel: 0.16, mirror: true },
    );
    tear(k, -46, -1, 566);
    tear(k, 3, 1, 1729);
  },
  bow(k: Kit) {
    k.loft(
      [
        [3, 11.5, -8.45, 10.8, 2.35],
        [40, 10, -7, 10, 2.2],
        [78, 6, -4, 8, 1.8],
        [104, 1.4, 0, 4, 1.4],
      ],
      hull,
      { n: 24 },
    );
    k.loft(
      [
        [5, 8, -17, -5, 1.8],
        [40, 7, -14, -5, 1.6],
        [84, 2, -7, -2, 1.4],
      ],
      keel,
      { n: 22 },
    );
    forecastle(k);
    gun(k, 14, 11.4, true);
    gun(k, 50, 9.4);
    tear(k, 3, -1, 1846);
  },
  drive(k: Kit) {
    boom(k, true);
  },
  turret(k: Kit) {
    gun(k, 0, 0, true);
    k.tube(5.4, 4.3, 4.7, char, { at: [0, -3.8, 0], n: 12 });
    for (const z of [-3, 2])
      k.lock(
        [
          [0, -3, z],
          [-4, -9, z],
          [3, -13, z - 2],
          [2, -18, z + 1],
        ],
        0.52,
        '#783336',
        { tip: 0.16, n: 5 },
      );
  },
  fin(k: Kit) {
    k.slab(
      [
        [-23, 0],
        [-18, 13],
        [12, 6],
        [25, -8],
        [9, -4],
        [8, -6],
        [5, -2],
        [-14, 0],
        [-16, 5],
      ],
      1.8,
      hull,
      { bevel: 0.31 },
    );
    k.slab(
      [
        [-17, 9],
        [-17, 13.1],
        [-9, 11.3],
        [1, 1.5],
        [-5, 1.5],
      ],
      2.02,
      band,
      { bevel: 0.13 },
    );
    k.limb([-16, 12, 0], [1, 6, 0], 1.28, 0.67, keel);
  },
} satisfies Record<string, (k: Kit) => void>;

export type Section = keyof typeof sections;
const names = Object.keys(sections) as Section[];
// These pivots belong to the section design, independently of whether the mesh is already cached.
const offsets: Record<Section, V3> = {
  stern: [68, 0, 0],
  bridge: [21, -2, 0],
  bow: [-50, 0, 0],
  drive: [68, 0, 0],
  turret: [-5, 0, 0],
  fin: [0, 0, 0],
};

/** Fragments turn around their own centres of mass. Only the six rigid meshes are baked. */
export function wreck(section: number | Section): THREE.Group {
  const name = typeof section === 'number' ? names[Math.abs(Math.floor(section)) % names.length]! : section;
  const s = new Skin(8);
  s.width.value = 0.00104;
  const g = new THREE.Group();
  g.name = 'Cruiser wreck · ' + name;
  const body = part(s, 'salvage:' + name, sections[name]);
  body.position.set(...offsets[name]);
  g.add(body);
  return g;
}
