import type { BASES, BaseId } from '../../sim/items.ts';
import type { Kit } from './toon.ts';

// Shared material palette for the ship's stores. Gold edges catch the key
// light, while a coloured lens, coil or enamel inlay picks up the rarity.
const brass = '#d69145',
  gold = '#f9cc76',
  navy = '#263654',
  recess = '#0e152c';
const alloy = '#9facbf',
  ceramic = '#f6e6ca',
  red = '#ad3843';
const { PI, sin, cos } = Math;
const axis = [PI / 2, 0, 0] as const;
const trim = { gloss: 0.8, n: 24 };
const recesses = { bare: true, r: 0.02 };

function lens(k: Kit, light: string) {
  k.tube(14, 14, 5, navy, { rot: axis, n: 32 });
  k.torus(13.3, 2.1, brass, { ...trim, at: [0, 0, 1] });
  k.torus(11.25, 1.23, gold, { ...trim, at: [0, 0, 2.88] });
  k.torus(9.9, 0.99, recess, { ...trim, at: [0, 0, 3.17] });
  k.ball(9.5, 9.5, 4.2, light, { at: [0, 0, 2.7], n: 9, gloss: 0.9 });
  k.ball(4.2, 4.2, 3.38, light, { at: [0, 0, 3.7], glow: 1.39, n: 8 });
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    k.box(2.48, i % 3 ? 0.6 : 1.85, 4.69, i % 3 ? navy : gold, { at: [cos(a) * 14.32, sin(a) * 14.32, 1.06], rot: [0, 0, a], r: 0.12 });
  }
  k.slab(
    [
      [-0.45, 1],
      [-3.81, 0],
      [-0.45, -0.84],
      [0, -4.88],
      [0.61, -0.74],
      [3.68, 0],
      [0.51, 1],
      [0, 4.85],
    ],
    0.26,
    '#fff9de',
    { at: [-3.41, 3.23, 6.87], bevel: 0, glow: 1.7, bare: true },
  );
}

function cell(k: Kit, light: string, capacitor: boolean) {
  // A replaceable cell has a solid shell. A capacitor is a cage
  // around the visible core, with a second set of bus rings.
  k.tube(8.63, 8.63, 24, capacitor ? recess : navy, { n: 16, gloss: 0.54 });
  k.tube(4.42, 4.42, 3.65, brass, { ...trim, at: [0, 14.56, 0] });
  k.tube(2.71, 2.71, 1.71, ceramic, { ...trim, at: [0, 16, 0] });
  for (const sign of [-1, 1]) {
    k.tube(10.42, 10.42, 4, capacitor ? brass : alloy, { ...trim, at: [0, sign * 11.5, 0] });
    k.tube(10.49, 10.49, 0.94, recess, { at: [0, sign * 11.85, 0], n: 24 });
    k.tube(9.22, 9.22, 1.18, gold, { ...trim, at: [0, sign * 8.23, 0] });
  }
  if (capacitor) {
    for (let i = -2; i <= 2; i++) k.tube(9.09, 9.09, 2.3, light, { at: [0, i * 3.06, 0], glow: 1.39 });
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      k.box(2.74, 20.82, 2.36, navy, { at: [10.21 * cos(a), 0, 10.21 * sin(a)], rot: [0, -a, 0] });
      k.box(3.07, 11.9, 1.26, ceramic, { at: [10.21 * cos(a), 0, 10.21 * sin(a)], rot: [0, -a, 0], r: 0.09 });
    }
  } else {
    k.box(10.21, 15.1, 3.63, recess, { at: [0, 0, 7.51], r: 1.36 });
    for (let i = -1; i <= 1; i++) k.box(7.48, 2.93, 0.52, light, { at: [0, i * 4.04, 9.54], glow: 1.35, r: 0.24 });
    for (const x of [-7.43, 7.43]) k.box(2.64, 17.22, 2.73, brass, { at: [x, 0, 5.23], r: 0.48 });
  }
}

function heart(k: Kit, light: string) {
  const shield: [number, number][] = [
    [-15, 9],
    [-12, 14],
    [12, 14],
    [15, 9],
    [14, -3],
    [10, -10],
    [0, -17],
    [-10, -10],
    [-14, -3],
  ];
  k.slab(shield, 6, alloy, { bevel: 1.45, gloss: 0.6 });
  k.slab(shield, 6.92, navy, { bevel: 0.65, s: 0.94 });
  for (const s of [-1, 1]) {
    k.limb([0, -13, 3.62], [s * 10, -6, 3.62], 0.91, 0.64, gold, { gloss: 0.66, n: 8 });
    k.box(3.07, 12.5, 1.76, brass, { at: [s * 11, 4, 3.4], rot: [0, 0, -0.13 * s] });
  }
  k.slab(
    [
      [-7.42, 8.1],
      [7.42, 8.1],
      [6.78, -2],
      [0, -8.31],
      [-6.78, -2],
    ],
    3,
    light,
    { at: [0, 0.4, 3.11], bevel: 0.71, glow: 1.04 },
  );
  k.slab(
    [
      [0, 7],
      [1.06, 2],
      [5.51, 1],
      [0.98, 0],
      [0, -6.27],
      [-0.98, 0],
      [-5.51, 1],
      [-1.06, 2],
    ],
    0.47,
    ceramic,
    { at: [0, 0, 4.71], bevel: 0.1, bare: true },
  );
}

function spool(k: Kit, light: string) {
  k.tube(9, 9, 24, navy, { n: 20 });
  for (const s of [-1, 1]) {
    k.tube(13.6, 13.6, 3.66, brass, { ...trim, at: [0, s * 12.44, 0] });
    k.tube(13.94, 13.94, 0.96, gold, { ...trim, at: [0, s * 13.32, 0] });
    k.tube(9.7, 9.7, 1.9, navy, { at: [0, s * 14.15, 0] });
    k.tube(3.46, 3.46, 2.64, alloy, { at: [0, s * 14.9, 0] });
    k.tube(2, 2, 2.96, recess, { at: [0, s * 14.96, 0] });
  }
  for (let i = -5; i <= 5; i++) {
    k.torus(8.98, 1.06, i % 3 ? light : ceramic, { at: [0, i * 1.86, 0], rot: [PI / 2, 0, 0.063], glow: i % 3 ? 1.14 : undefined, n: 24 });
  }
  k.limb([-9, -7, 4.22], [9, 8, 5.32], 0.71, 0.71, gold, { gloss: 1 });
  k.limb([-9, -6, 6.12], [0, 1.36, 10.2], 0.59, 0.59, gold, { gloss: 1 });
  k.limb([0, 1.36, 10.2], [9, 8, 6.23], 0.59, 0.59, gold, { gloss: 1 });
}

export function lamp(k: Kit, light: string, lit = 1) {
  k.torus(7.48, 1.02, brass, { at: [0, 18, 0], gloss: 0.77 });
  k.tube(9.6, 10.8, 4.52, navy, { ...trim, at: [0, -12.86, 0] });
  k.tube(11.23, 10.21, 2.1, brass, { ...trim, at: [0, -10.34, 0] });
  k.tube(10.6, 4.11, 6.92, brass, { ...trim, at: [0, 12.51, 0] });
  k.tube(11.77, 11.77, 1.36, navy, { ...trim, at: [0, 9.73, 0] });
  k.ball(7.25, 10.88, 7.26, lit < 1 ? '#ffb149' : '#ffd482', { glow: 1.45*lit, n: 16 });
  k.tube(5.44, 5.44, 1.45, light, { glow: 1.48*lit, at: [0, 16.12, 0] });
  for (const s of [-1, 1]) {
    k.limb([s * 9, -10, 0], [s * 9, 9, 0], 1.34, 1.34, navy);
    k.limb([s * 7.53, -10, 6.44], [s * 7.53, 9, 6.44], 0.72, 0.72, gold);
    k.torus(8.15, 0.58, brass, { at: [0, s * 6.13, 0], rot: axis, n: 24, gloss: 0.64 });
  }
}

function tag(k: Kit, light: string) {
  k.torus(4.62, 0.94, brass, { at: [0, 15, 0], gloss: 1 });
  const outline: [number, number][] = [
    [-10, 8],
    [-5.75, 13],
    [5.75, 13],
    [10, 8],
    [10, -12],
    [6, -16],
    [-6, -16],
    [-10, -12],
  ];
  k.slab(outline, 3, alloy, { gloss: 0.71, bevel: 1.24 });
  k.slab(outline, 3.87, navy, { s: 0.85, bevel: 0.38 });
  k.tube(2, 2, 0.63, recess, { at: [0, 9.45, 1.53], rot: axis });
  k.slab(
    [
      [0, 6.71],
      [1.16, 1.8],
      [6.13, 0.12],
      [1.19, -1.45],
      [0, -5.82],
      [-1.2, -1.45],
      [-6.13, 0.12],
      [-1.1, 1.8],
    ],
    0.66,
    light,
    { at: [0, 0, 2.04], bevel: 0, glow: 1.48 },
  );
  for (let i = 0; i < 8; i++) k.box(i % 3 ? 0.46 : 0.93, 2.52, 0.48, gold, { ...recesses, at: [i * 1.52 - 5.32, -10.24, 1.69] });
}

function medkit(k: Kit, light: string) {
  k.box(32, 21, 14, ceramic, { r: 2.4 });
  k.box(33.43, 3.49, 15.43, red, { r: 1.23 });
  for (const s of [-1, 1]) {
    k.box(3.19, 22.36, 14.47, navy, { at: [s * 11.65, 0, 0], r: 1.15 });
    k.box(4.42, 4.94, 2.1, brass, { at: [s * 11.65, 0, 7.19], r: 0.45 });
    k.box(2.33, 5, 4, navy, { at: [s * 6, 11.4, 0], r: 0.4 });
  }
  k.box(14, 2.5, 4.6, navy, { at: [0, 14.83, 0], r: 0.53 });
  k.tube(7.44, 7.44, 2.49, navy, { at: [0, 0, 7.59], rot: axis, n: 20 });
  k.box(10.4, 3.42, 1, light, { at: [0, 0, 9.03], glow: 1.32, r: 0.16 });
  k.box(3.42, 10.6, 0.94, light, { at: [0, 0, 9.03], glow: 1.32, r: 0.16 });
}

function finder(k: Kit, light: string) {
  k.box(22, 29, 9.5, navy, { r: 2.42 });
  k.box(20.14, 27.4, 4, brass, { at: [0, 0, 3.27], r: 1.8 });
  k.tube(8.19, 8.19, 2.47, recess, { at: [0, 4, 5.38], rot: axis, n: 24 });
  for (const r of [3.88, 6.4]) k.torus(r, 0.34, light, { at: [0, 4, 6.67], glow: 0.88, n: 20 });
  k.limb([0, 4, 6.73], [4.3, 8.9, 6.73], 0.36, 0.43, light, { glow: 1.73 });
  for (const x of [-6, 0, 6]) k.box(4.16, 3.44, 2, x ? navy : red, { at: [x, -8.8, 5.71], r: 0.51 });
  k.tube(0.67, 0.67, 10, alloy, { at: [7, 18, 0] });
  k.ball(2.05, 2.05, 2.05, '#ff614d', { at: [7, 23, 0], glow: 1.46 });
}

type ModuleId = { [I in BaseId]: (typeof BASES)[I]['slot'] extends 'module' ? I : never }[BaseId];
const modules = {
  lens,
  plating: heart,
  battery: (k, g) => cell(k, g, false),
  capacitor: (k, g) => cell(k, g, true),
  spool,
  lamp,
  tag,
  kit: medkit,
  finder,
} satisfies Record<ModuleId, (k: Kit, glow: string) => void>;

export function moduleModel(k: Kit, id: BaseId, glow: string) {
  if (id in modules) modules[id as keyof typeof modules](k, glow);
}
