import * as THREE from 'three';
import { chipped, striate } from './mineral.ts';
import type { Craft3 } from './ships.ts';
import { Plume, Skin, dice, glowSprite, part, type Kit } from './toon.ts';

const { sin, cos, PI } = Math;
const IVORY = '#fff0d8',
  INLAY = '#be7c32',
  GOLD = '#ffce79',
  JADE = '#1f6978',
  LIGHT = '#8efff2';
const along = [0, PI / 2, 0] as const;

/** The hardware of Lys is made in threes. Its three leaves part to let a thread through. */
export function spindle(k: Kit, power = 1): void {
  k.loft(
    [
      [-32, 0.1, -0.1, 0.1],
      [-9, 4, -4, 4],
      [0, 6.5, -6.5, 6.5],
      [9, 4, -4, 4],
      [32, 0.1, -0.1, 0.1],
    ],
    LIGHT,
    { glow: 2 * power, n: 6 },
  );
  for (const side of [-1, 1]) {
    k.limb([side * 23, 0, 0], [side * 42, 0, 0], 3.6, 0.25, INLAY, { gloss: 1 });
    k.torus(4.6, 1.25, GOLD, { at: [side * 22, 0, 0], rot: along, gloss: 1 });
    k.torus(9.8, 0.5, LIGHT, { at: [side * 7, 0, 0], rot: along, glow: 1.4 });
    k.torus(12.3, 0.88, GOLD, { at: [side * 5, 0, 0], rot: along, gloss: 1 });
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3;
    k.slab(
      [
        [-29, 2.2],
        [-8, 13.6],
        [9, 13.6],
        [29, 2.2],
        [9, 9.6],
        [-9, 9.6],
      ],
      3,
      IVORY,
      { rot: [a, 0, 0], gloss: 1 },
    );
    k.slab(
      [
        [-28, 3],
        [-8, 13.9],
        [8, 13.9],
        [28, 3],
        [9, 12.6],
        [-9, 12.6],
      ],
      3.3,
      GOLD,
      { rot: [a, 0, 0], gloss: 1 },
    );
    k.ball(5.2, 2, 2, JADE, { at: [0, cos(a) * 14, sin(a) * 14], gloss: 1 });
    k.ball(2.7, 1, 1, LIGHT, { at: [0, cos(a) * 15.5, sin(a) * 15.5], glow: 1.7 });
  }
}

/** A heat shield splits along the brass seams at the recovery site. */
export function capsuleShell(k: Kit): void {
  k.loft(
    [
      [-41, 5, -5, 5, 1],
      [-32, 15, -15, 15, 1],
      [-15, 18, -18, 18, 1],
      [10, 18, -18, 18, 1],
      [28, 15, -15, 15, 1],
      [39, 10, -10, 10, 1],
      [44, 1, -1, 1, 1],
    ],
    IVORY,
    { gloss: 0.9, n: 24 },
  );
  for (const side of [-1, 1]) {
    k.torus(18, 1.5, INLAY, { at: [side * 11, 0, 0], rot: along, gloss: 1 });
    k.torus(18.2, 0.9, LIGHT, { at: [side * 7, 0, 0], rot: along, glow: 1.7 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    k.slab(
      [
        [-36, 10],
        [-19, 18],
        [10, 18],
        [28, 15],
        [39, 9],
        [26, 17],
        [12, 20],
        [-22, 20],
      ],
      2,
      INLAY,
      { rot: [a, 0, 0], gloss: 0.8 },
    );
    k.ball(5, 2, 2, LIGHT, { at: [0, cos(a) * 20, sin(a) * 20], glow: 2 });
  }
}

/** A courier from Lys. High-arched sails and a hollow centre distinguish it from both fleets. */
export function courier(): Craft3 {
  const skin = new Skin(4);
  const root = part(skin, 'lys:courier', (k) => {
    k.loft(
      [
        [-60, 8, -7, 8, 1],
        [-26, 14, -10, 14, 1],
        [14, 12, -11, 10, 1],
        [55, 6, -5, 5, 1],
        [86, 0.4, -1, 1, 1],
      ],
      IVORY,
      { gloss: 1 },
    );
    k.ball(18, 7, 8, JADE, { at: [12, 6, 0], gloss: 1 });
    k.loft(
      [
        [-66, 5, -4, 4],
        [-50, 8, -7, 7],
        [-48, 8, -7, 7],
      ],
      GOLD,
      { glow: 0.95 },
    );
    for (const [r, x, col] of [
      [28, -29, INLAY],
      [26, -29, LIGHT],
      [21, -36, GOLD],
    ] as const) {
      k.torus(r, r === 26 ? 0.65 : 1.6, col, { at: [x, 0, 0], rot: along, gloss: 1, glow: r === 26 ? 1.9 : 0 });
    }
    for (let i = 0; i < 3; i++) {
      const a = (2 * i * PI) / 3;
      const rot = [a, 0, 0] as const;
      k.slab(
        [
          [34, 3],
          [-12, 25],
          [-45, 39],
          [-94, 41],
          [-54, 33],
          [-15, 14],
          [-40, 9],
          [-24, 1],
        ],
        4.4,
        IVORY,
        { rot, gloss: 0.86 },
      );
      k.slab(
        [
          [31, 6],
          [-13, 26],
          [-46, 40],
          [-99, 42],
          [-48, 37],
          [-11, 23],
        ],
        4.8,
        GOLD,
        { rot, gloss: 1 },
      );
      k.slab(
        [
          [-6, 18],
          [-53, 34],
          [-88, 40],
          [-59, 33],
        ],
        4.6,
        LIGHT,
        { rot, glow: 1.3 },
      );
      k.limb([-34, 0, 0], [-34, cos(a) * 32, sin(a) * 32], 2.4, 1.7, INLAY);
      k.limb([16, cos(a) * 10, sin(a) * 10], [70, cos(a) * 4, sin(a) * 4], 1.8, 0.45, INLAY);
    }
  });
  const jet = new Plume(148, 17, LIGHT);
  jet.root.position.x = -63;
  const aura = glowSprite('#79ffef', 90, 1.45);
  aura.position.x = -64;
  root.add(jet.root, aura);
  return {
    root,
    skin,
    pose: (t, state) => {
      jet.set(state.thrust, t);
      aura.visible = state.thrust > 0.05;
      aura.scale.setScalar(84 * state.thrust * (1 + 0.05 * sin(21 * t)));
    },
  };
}

/** One ejecta fan for the impact cut and the playable excavation. The sloping
 * entry gouges the left rim. A buried outer skirt feathers into the terrain. */
export function impactBasin() {
  const d = dice(378);
  const n = 163,
    steps = 23;
  const geo = new THREE.PlaneGeometry(1, 1, n, steps);
  const pos = geo.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const pigment = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const a = (-i * 2 * PI) / n,
      x = cos(a),
      z = sin(a);
    const fault = 0.11 * sin(7 * a) + 0.067 * sin(17 * a) + 0.059 * sin(23 * a) + 0.023 * sin(54 * a);
    const fan = 0.21 + 0.79 * (1 - Math.exp(-6 * (1 + x)));
    const crest = (0.74 + 0.22 * sin(a * 13) + 0.12 * cos(a * 29) + 0.23 * d()) * fan * (1 + 0.17 * x);
    for (let j = 0; j <= steps; j++) {
      const f = j / steps,
        id = j * (n + 1) + i;
      const r = f * (1 + fault * 0.64 + f * f * (0.32 * d() + 0.26 * Math.abs(sin(29 * a))));
      const lip = Math.exp(-Math.abs(f - 0.655) * (f < 0.655 ? 19 : 9));
      const h = f === 0 ? 1 : 1 + f * 2 + lip * crest * (12 + 8 * d()) + f * f * d() * 6 - 14 * f ** 11;
      pos.setXYZ(id, r * 118 * x - 41 * (1 - fan) * f, h, r * 89 * z - 0.073 * r * x);
      const value = (0.61 + 0.7 * d()) * (1 + 0.18 * sin(21 * a));
      pigment.set(f < 0.27 ? '#200f1d' : f < 0.54 ? '#371826' : f < 0.66 ? '#431c29' : d() > 0.68 ? '#803027' : '#5c2126').multiplyScalar(value);
      colors.setXYZ(id, pigment.r, pigment.g, pigment.b);
      if (i === n) {
        pos.setXYZ(id, pos.getX(id - n), pos.getY(id - n), pos.getZ(id - n));
        colors.copyAt(id, colors, id - n);
      }
    }
  }
  geo.setAttribute('color', colors);
  geo.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true });
  striate(mat, 64, 0.95);
  const bed = new THREE.Mesh(geo, mat);
  bed.receiveShadow = true;
  bed.name = 'Lys • entry scar';
  return bed;
}

export function ejecta(k: Kit) {
  const d = dice(572);
  for (let i = 0; i < 143; i++) {
    const a = i * 2.4,
      x = cos(a),
      z = sin(a);
    const r = 0.64 + d() ** 2 * 0.87;
    const l = (3 + 17 * d() ** 3) * (1 + x * 0.39) * Math.min(1, 1.54 - r + 0.28);
    k.add(chipped(i % 13), i % 3 ? '#572028' : '#692322', {
      at: [118 * x * r, 0.45, 89 * z * r],
      s: [l * 1.45, l * (0.57 + d()), l * 0.84],
      rot: [0.2 * d(), -a - 0.21, -0.86 * d()],
    });
  }
}

/** The same casing, scorched and half buried, as seen from the Striders. */
export function crashSite() {
  const skin = new Skin();
  const root = part(skin, 'lys:impact', (k) => {
    ejecta(k);
    for (const x of [-1, 1]) {
      k.slab(
        [
          [-44, 2],
          [-23, 21],
          [19, 21],
          [53, 1],
          [13, 8],
          [-28, 9],
        ],
        13,
        IVORY,
        { at: [0, 5, x * 25], rot: [x * 0.97, 0, 0] },
      );
      k.limb([-30, 16, x * 39], [29, 16, x * 39], 2.5, 2.4, INLAY);
    }
  });
  const shell = part(skin, 'lys:pod', capsuleShell);
  shell.rotation.set(0.14, 0.26, -0.42);
  shell.position.set(8, 15, 4);
  const core = part(skin, 'lys:spindle', spindle);
  const light = glowSprite(LIGHT, 112, 1.1);
  const bed = impactBasin();
  root.add(shell, core, light, bed);
  const set = (t: number, k: number) => {
    shell.visible = k < 0;
    core.visible = k >= 0 && k < 1;
    core.rotation.set(t * 1.8, t * 0.5, 0.25);
    core.position.y = 67 + 98 * progress(k) + 8 * sin(t * 2);
    core.scale.setScalar((1 - progress((k - 0.82) / 0.18)) * 1.42);
    light.visible = k < 1;
    light.position.y = k < 0 ? 26 : core.position.y;
    light.scale.setScalar((k < 0 ? 68 : 134) * (1 + 0.16 * sin(t * 6)));
  };
  return {
    root,
    set,
    dispose: () => {
      bed.geometry.dispose();
      bed.material.dispose();
      light.material.dispose();
      skin.dispose();
    },
  };
}
const progress = (u: number) => Math.min(1, Math.max(0, u));
