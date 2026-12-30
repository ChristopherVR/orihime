import * as THREE from 'three';
import type { EnemyKind } from '../../sim/types.ts';
import { leviathan } from './singer.ts';
import { asteroid } from './stone.ts';
import { cruiser } from './cruiser.ts';
export { wreck } from './cruiser.ts';
import { Kit, Plume, Skin, dice, glowSprite, mark, marks, part, shade, type V3 } from './toon.ts';
import { SHIP } from '../../sim/data.ts';

const { PI, sin, cos } = Math;

/** Anything that flies. `pose` is called every frame. */
export interface Craft3 {
  root: THREE.Group;
  skin: Skin;
  battery?: Turret[];
  spinal?: THREE.Object3D;
  pose: (t: number, s: CraftState) => void;
}
export interface CraftState {
  /** 0..1 engines. */
  thrust: number;
  /** 0..1 how angry: charging a gun, winding up a move. */
  power: number;
  /** Direction the guns point, relative to the hull, radians. */
  aim: number;
  /** Broken: dead or stunned. */
  limp: boolean;
  /** 0..1 how fast the loom is turning, for a jump. */
  loom?: number;
  /** Override the accumulated angle for film shots that can be scrubbed. */
  loomAngle?: number;
  /** Independent supply to the starboard auxiliary nozzle. */
  thirdDrive?: number;
  /** Gun elevation, radians. */
  lift?: number;
}

const IVORY = '#cdced2';
const DECK = '#7d6c5c';
const NAVY = '#26315c';
const GOLD = '#d9a04a';
const STEEL = '#8e97ad';
const IRON = '#4d566e';
const WATER = '#8fe6ff';
const RED = '#a83640';
const LAMP = '#ffe2a0';

const row = (k: Kit, n: number, from: V3, to: V3, color: string, size: V3 = [2.6, 1.7, 0.9], glow = 1.7) => {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    k.box(size[0], size[1], size[2], color, { at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t], glow, r: 0, mirror: true });
  }
};

interface Turret {
  root: THREE.Group;
  bores: THREE.Object3D[];
  train: (target: THREE.Vector3) => void;
  /** Train round, and raise the barrels: both in radians. */
  aim: (a: number, up?: number) => void;
}
/** Triple gunhouse. The barrels hang on their own trunnions, so they can be raised one gun at a time. */
export function turret(skin: Skin, key: string, s: number, body: string, barrel: string, glow: string): Turret {
  const root = new THREE.Group();
  const top = part(skin, `turret:${key}`, (k) => {
    k.tube(8.6, 8.2, 5, shade(body, -0.4), { at: [0, 0.4, 0], n: 24 });
    k.slab([[-11, 0], [-10.4, 5.6], [-7, 7.2], [4, 7.2], [10.4, 3.4], [11.4, 0]], 15.6, body, { at: [0, 2.6, 0], bevel: 1.5, gloss: 0.35 });
    k.box(11, 0.8, 11, shade(body, -0.14), { at: [-2.2, 10.2, 0], r: 0.3 });
    // Rangefinder ears, sighting hoods, ladder, rear bustle
    k.box(3, 2.2, 21, shade(body, -0.22), { at: [-5.4, 7.6, 0], r: 0.7 });
    k.ball(0.9, 0.9, 0.5, glow, { at: [-5.4, 7.6, 10.6], glow: 1.4, mirror: true, n: 8 });
    for (const z of [-4.6, 0, 4.6]) k.box(2, 1.2, 1.6, IRON, { at: [1.6, 10.6, z], r: 0.3 });
    k.box(3.4, 4, 11, shade(body, -0.3), { at: [-11.2, 5, 0], r: 0.6 });
    for (let i = 0; i < 4; i++) k.box(0.4, 0.4, 2, IRON, { at: [-3 + i * 0.1, 3.8 + i * 1.3, 8.2], bare: true, r: 0, mirror: true });
  });
  const guns = [-4.7, 0, 4.7].map((z) => {
    const g = part(skin, `barrel:${key}`, (k) => {
      k.ball(2.2, 2.1, 1.9, shade(body, -0.32), { n: 12 });
      k.tube(1.75, 1.5, 8, shade(barrel, -0.18), { at: [4.4, 0, 0], rot: [0, 0, -PI / 2], n: 12, gloss: 0.4 });
      k.tube(1.25, 0.95, 20, barrel, { at: [17, 0, 0], rot: [0, 0, -PI / 2], n: 12, gloss: 0.6 });
      k.tube(1.35, 1.35, 1.4, shade(barrel, -0.3), { at: [14, 0, 0], rot: [0, 0, -PI / 2], n: 12 });
      k.tube(1.3, 1.45, 2.2, shade(barrel, -0.35), { at: [27, 0, 0], rot: [0, 0, -PI / 2], n: 12 });
      k.ball(0.8, 0.8, 0.8, glow, { at: [28, 0, 0], glow: 1.3, n: 8 });
    });
    g.position.set(9.4, 6, z);
    // Centre marker for a gameplay shell, individual bores for a filmed salvo.
    g.add(mark('bore', 28.8, 0, 0));
    if (!z) g.add(mark('gun', 28.8, 0, 0));
    top.add(g);
    return g;
  });
  top.scale.setScalar(s);
  root.add(top);
  const local = new THREE.Vector3();
  return {
    root,
    bores: marks(root, 'bore'),
    aim: (a, up = 0) => { top.rotation.y = -a; guns.forEach((g, i) => (g.rotation.z = up * (1 - i * 0.08))); },
    train(target) {
      root.worldToLocal(local.copy(target)).divideScalar(s);
      top.rotation.y = -Math.atan2(local.z, local.x);
      const pivot = guns[1]!.position;
      const up = Math.atan2(local.y - pivot.y, Math.hypot(local.x, local.z) - pivot.x);
      for (const gun of guns) gun.rotation.z = up;
    },
  };
}

/** Where a turret `x` along the hull has to point for the whole broadside to meet on the same spot. */
export const converge = (aim: number, x: number) => Math.atan2(SHIP.battery.meet * sin(aim), SHIP.battery.meet * cos(aim) - x);

/** Twin light gun in a splinter shield. */
const flak = (k: Kit, x: number, y: number, z: number, s = 1) => {
  k.tube(2.1 * s, 1.9 * s, 1.5 * s, IRON, { at: [x, y, z], mirror: true, n: 10 });
  k.box(3 * s, 2.2 * s, 2.8 * s, STEEL, { at: [x, y + 1.6 * s, z], r: 0.6 * s, mirror: true });
  for (const q of [-0.7, 0.7]) k.tube(0.32 * s, 0.26 * s, 6 * s, IRON, { at: [x + 3.6 * s, y + 2.9 * s, z + q * s], rot: [0, 0, -PI / 2 + 0.34], bare: true, mirror: true, n: 6 });
};

/**
 * ISV Orihime. A warship built round a needle. Her bow runs out to a point with an open eye through it, and the
 * Dawn Cannon's light gathers in the eye. Amidships two swept pylons stand like the uprights of a loom, lit
 * threads strung between them and the bridge slung across the top. Round her stern turn the two rings that
 * stitch space together.
 */
export function orihime(): Craft3 {
  const skin = new Skin(8.5);
  skin.width.value = 0.00105;
  const root = new THREE.Group();
  root.add(part(skin, 'orihime', (k) => {
    // Hull: sheer rises forward, waterline tucks in, long keel below
    k.loft([[-120, 6, -2, 9, 1.8], [-108, 10.5, -3, 10.6, 2.2], [-64, 15, -3, 10.4, 2.8], [0, 16, -3, 10.4, 3], [44, 14.6, -3, 11.6, 2.8], [74, 11.4, -3, 13.4, 2.4], [84, 9, -2.6, 13.6, 2]], IVORY, { gloss: 0.25, n: 28 });
    k.loft([[-119, 7.2, -4, -2.4], [-64, 15.5, -4, -2.4, 2.6], [0, 16.5, -4, -2.4, 2.8], [44, 15.1, -4, -2.4, 2.6], [78, 11.1, -4, -2.4, 2.2], [88, 8.6, -4, -2.4]], GOLD, { gloss: 0.7, n: 28 });
    k.loft([[-114, 7.5, -11, -3.4], [-92, 12, -19, -3.4, 1.9], [-50, 14.6, -25, -3.4, 2.1], [10, 14.6, -24, -3.4, 2.1], [58, 11.4, -19, -3.4, 1.9], [84, 8, -14, -3.4, 1.7]], NAVY, { gloss: 0.3, n: 28 });
    k.loft([[-88, 2, -23, -17, 1.4], [-40, 2.6, -29, -22, 1.4], [30, 2.6, -28, -20, 1.4], [74, 1, -19, -15, 1.4]], shade(NAVY, -0.35));
    // The needle: two limbs part round the eye and close again to a point far ahead
    k.loft([[80, 9.6, 6.4, 13.7, 2.1], [92, 7, 11.2, 17, 2], [106, 5, 12, 16.6, 1.9], [120, 3.6, 9.2, 13.4, 1.8], [134, 2.4, 4.8, 8.8, 1.7], [150, 1.4, 3.7, 6.3, 1.6], [186, 0.3, 4.2, 5, 1.5]], IVORY, { gloss: 0.35, n: 24 });
    k.loft([[80, 8.6, -14.4, -2.6, 1.9], [92, 6.4, -10.6, -4.4, 1.8], [106, 4.6, -7.6, -3.4, 1.8], [120, 3.4, -3.4, 0.6, 1.7], [134, 2.3, 1.2, 5, 1.6], [150, 1.2, 3, 5, 1.5]], NAVY, { gloss: 0.3, n: 24 });
    // Gold along the inside of the eye, and a thread of light round it
    const eye = (t: number, a: number, b: number): [number, number, number] => [106 + cos(t) * a, 4.3 + sin(t) * b - (cos(t) > 0 ? 0 : 0.2), 0];
    for (let i = 0; i < 28; i++) {
      const [t, u] = [(i / 28) * PI * 2, ((i + 1) / 28) * PI * 2];
      k.limb(eye(t, 24.5, 8), eye(u, 24.5, 8), 1.25, 1.25, GOLD, { gloss: 0.8 });
      k.limb(eye(t, 22.8, 6.4), eye(u, 22.8, 6.4), 0.4, 0.4, WATER, { glow: 1.2 });
    }
    // The lens at the back of the eye
    k.tube(5.2, 6, 4, GOLD, { at: [84, 4.4, 0], rot: [0, 0, -PI / 2], gloss: 0.8, n: 28 });
    k.ball(1.4, 3.4, 3.4, '#ffe6b0', { at: [86, 4.4, 0], glow: 1.1, n: 14 });
    // Planked decks with a steel margin, breakwater, anchor gear, hatches
    k.loft([[-110, 8.6, 10, 11.1, 6], [-64, 13, 9.8, 10.9, 7], [0, 13.8, 9.8, 10.9, 7], [44, 12.4, 11, 12.1, 7], [78, 8.8, 13, 14.1, 6], [92, 5.6, 16, 17.4, 5], [104, 3.8, 15.8, 17, 4]], DECK, { n: 24 });
    k.slab([[0, 0], [2, 3.4], [3.2, 3.4], [3.4, 0]], 16, IVORY, { at: [85, 14.2, 0], bevel: 0.3 });
    for (const x of [93, 97]) k.tube(1.1, 0.9, 1.8, IRON, { at: [x, 17.4, 2], mirror: true, n: 10 });
    k.slab([[-2.4, 3], [2.4, 3], [1, -4], [-1, -4]], 1.2, IRON, { at: [82, 8.4, 9.4], mirror: true });
    for (const [x, z] of [[-96, 5], [-90, 5], [92, 3], [60, 9], [22, 11.8]] as const) k.box(3, 0.7, 3, IRON, { at: [x, x > 80 ? 15.6 : x > 50 ? 12.9 : 11.3, z], r: 0.3, mirror: true });
    for (let i = 0; i < 22; i++) { const x = -106 + i * 9.4; if (x > 88) break; const f = x > 44 ? (x - 44) / 80 : 0; k.tube(0.16, 0.16, 3, STEEL, { at: [x, 12 + f * 7.6, 13.6 - f * 11 - (x < -64 ? (-64 - x) * 0.1 : 0)], bare: true, mirror: true, n: 4 }); }
    // Barbettes for the superfiring guns
    k.tube(9.6, 9, 4, shade(IVORY, -0.1), { at: [72, 13.6, 0], n: 28 });
    k.tube(9.8, 9.2, 9, shade(IVORY, -0.1), { at: [44, 15.4, 0], n: 28 });
    k.tube(9.6, 9, 8, shade(IVORY, -0.1), { at: [-52, 14, 0], n: 28 });
    // Citadel: three stepped decks, each with its walkway
    k.slab([[-46, 0], [-42, 6], [30, 6], [36, 0]], 23, IVORY, { at: [-2, 10.6, 0], bevel: 1.2 });
    k.slab([[-34, 0], [-31, 5], [22, 5], [26, 0]], 17, shade(IVORY, -0.06), { at: [-1, 16.6, 0], bevel: 1 });
    k.box(74, 0.6, 25, IRON, { at: [-4, 16.7, 0], r: 0.2 });
    // The loom. Keep the passage between the two swept uprights open.
    // The shuttle bridge steps forward in three lit tiers across their tips.
    k.slab([[-14, 21], [-19, 41], [-16, 46], [2, 46], [19, 21]], 3.9, IVORY, { at: [0, 0, 9.2], bevel: .68, mirror: true });
    k.slab([[-14, 23], [-17, 41], [-14, 41], [-5, 23]], 4.35, IRON, { at: [0, 0, 9.2], bevel: .3, mirror: true });
    for (let i = 0; i < 7; i++) k.limb([18 - i * 4.6, 23, 0], [5 - i * 3.2, 43, 0], .29, .29, i % 3 ? WATER : LAMP, { glow: 1.3 });
    for (let i = 0; i < 3; i++) {
      const [x, y, w] = [15.5 - 3.5 * i, 27.6 + i * 7.5, 12.8 - i * .63];
      const back = -7 - i * 3.4;
      k.slab([[back, y], [back - 2.8, y + 7.4], [x - 3.4, y + 7.4], [x, y]], w * 2, IVORY, { bevel: .32, gloss: .22 });
      k.box(x - back + 1, 1.2, w * 2 + 1.8, NAVY, { at: [(back + x) / 2 - 1.4, y + 6.6, 0], r: .38 });
      k.box(x - back + 1.2, .53, w * 2 + 2, STEEL, { at: [(back + x) / 2 - 1.4, y + 7.4, 0], r: .15 });
      // Navigation gallery, recessed glass between the deck and its visor.
      k.box(14, 1.85, .54, IRON, { at: [x - 10, y + 4.35, w + .04], mirror: true, r: .14 });
      row(k, 6, [x - 15.8, y + 4.35, w + .31], [x - 4.1, y + 4.35, w + .31], LAMP, [1.44, 1.14, .18], 1.6);
      k.box(.56, 1.5, w * 1.8, LAMP, { at: [x - 1.94, y + 4.35, 0], rot: [0, 0, .43], glow: 1.5, r: 0 });
      for (let j = -2; j <= 2; j++) k.box(.74, 2.5, .45, IRON, { at: [x - 1.87, y + 4.35, j * 3.62], rot: [0, 0, .43], r: .08 });
    }
    // Signal mast and the little red port and green starboard beacons.
    k.slab([[-16, 49], [-15, 55], [-5, 55], [-1, 49]], 15.4, shade(IVORY, -.08), { bevel: .5 });
    k.box(12, 3.1, 16, NAVY, { at: [-9, 52.5, 0], r: .65 });
    k.box(12, 1, 16.9, IVORY, { at: [-9.8, 54.7, 0], r: .45 });
    k.limb([-11, 53, 0], [-19, 82, 0], 1.88, .34, STEEL);
    k.limb([-13.6, 65, 0], [-27, 57, 0], .82, .38, STEEL);
    k.limb([-13.6, 65, -11], [-13.6, 65, 11], .32, .32, IRON);
    for (const h of [58, 65, 70, 76]) k.tube(.87, 1.18, 1, IRON, { at: [-11 - (h - 53) * .276, h, 0], n: 8 });
    for (const [x, y] of [[-19, 82], [-27, 57]] as const) k.ball(1, 1, 1, '#ff3826', { at: [x, y, 0], n: 8, glow: 2.8 });
    for (const side of [-1, 1]) k.ball(.76, .76, .76, side > 0 ? '#54f8cd' : '#ff4826', { at: [-13.6, 65, side * 11], n: 8, glow: 2.3 });
    // Forward deckhouse under the frame, and the missile deck behind it: low, with its cells let into the roof
    k.slab([[-8, 0], [-6, 7], [6, 7], [14, 0]], 12, shade(IVORY, 0.08), { at: [14, 21, 0], bevel: 1.2, gloss: 0.25 });
    k.box(1, 1.3, 9.4, '#ffd48a', { at: [24.4, 24.8, 0], rot: [0, 0, 0.85], glow: 1.15, r: 0 });
    k.slab([[-26, 0], [-22, 7], [12, 7], [16, 0]], 15, IVORY, { at: [-20, 21, 0], bevel: 1.3 });
    for (let i = 0; i < 7; i++) for (const z of [-4, 0, 4]) k.box(2.6, 0.7, 2.6, i % 2 ? '#140c26' : shade(IVORY, -0.35), { at: [-38 + i * 4.2, 28.3, z], r: 0.3 });
    row(k, 6, [-38, 24.6, 7.7], [-14, 24.6, 7.7], LAMP, [1, 0.8, 0.3], 1.3);
    // Red-capped thruster intakes flank the aft missile rack.
    k.slab([[-47, 18], [-51, 32], [-31, 32], [-24, 18]], 3.5, IVORY, { at: [0, 0, 8.2], mirror: true, bevel: .45 });
    k.slab([[-51, 31], [-52.3, 35.2], [-32.2, 35.2], [-30, 31]], 4.15, RED, { at: [0, 0, 8.2], mirror: true, bevel: .4 });
    for (let i = 0; i < 3; i++) k.box(13, .65, .4, IRON, { at: [-39 - i * .55, 25 + i * 1.7, 10.02], mirror: true, r: .1 });
    k.limb([-55, 21, 0], [-58, 42, 0], .96, .25, STEEL);
    k.ball(.65, .65, .65, '#ff3826', { at: [-58, 42, 0], glow: 2, n: 8 });
    // Light guns in tiers along both sides
    for (let i = 0; i < 6; i++) flak(k, -32 + i * 8.6, 17.2, 10);
    for (let i = 0; i < 5; i++) flak(k, -25 + i * 8.6, 11, 13.4, 0.9);
    for (const x of [-3, 5]) flak(k, x, 22, 7.6, 0.85);
    // Boats, vents, casemates and torpedo doors
    for (const x of [-66, 30]) k.loft([[-5, 0.8, -1, 1], [0, 1.5, -1.4, 1], [5, 0.5, -0.6, 1]], '#c9b48a', { at: [x, 13, 11], mirror: true, n: 10 });
    for (let i = 0; i < 6; i++) k.box(4.2, 2.8, 0.8, shade(IVORY, -0.4), { at: [-34 + i * 7, 3.6, 16], r: 0.4, mirror: true });
    for (let i = 0; i < 4; i++) k.tube(1.5, 1.5, 0.8, '#140c26', { at: [52 + i * 6.4, 2.4 + i * 0.3, 14.4 - i * 1.02], rot: [PI / 2, 0, 0], mirror: true, bare: true, n: 12 });
    // Flank fins, planing wing, steering vanes
    k.slab([[-96, 0], [-128, 25], [-117, 27], [-72, 1]], 1.8, NAVY, { at: [0, 6, 9], rot: [0.55, 0, 0], mirror: true });
    k.slab([[-92, 0], [-122, -23], [-108, -25], [-62, -1]], 1.8, NAVY, { at: [0, -12, 9], rot: [-0.65, 0, 0], mirror: true });
    k.slab([[-30, 0], [-56, 17], [-45, 18.6], [10, 1]], 1.6, IVORY, { at: [0, -2.4, 15], rot: [PI / 2 + 0.14, 0, 0], mirror: true });
    k.box(20, 0.8, 1.6, RED, { at: [-46, -4.6, 32], rot: [0, 0.03, 0], mirror: true });
    // Engine bells
    k.tube(9.4, 8, 9, IRON, { at: [-121, 2.6, 0], rot: [0, 0, PI / 2], gloss: 0.5, n: 28 });
    k.torus(9, 1, GOLD, { at: [-125, 2.6, 0], rot: [0, PI / 2, 0], gloss: 0.7 });
    k.tube(4.4, 3.8, 9, IRON, { at: [-113, -11, 7], rot: [0, 0, PI / 2], mirror: true, n: 18 });
    k.tube(6.6, 6.6, 0.8, WATER, { at: [-125.6, 2.6, 0], rot: [0, 0, PI / 2], glow: 1.8, n: 24 });
    // Running lights and her red bow band
    row(k, 24, [-92, 5.6, 14.6], [38, 5.6, 15.9], LAMP, [1.1, 0.9, 0.5], 1.4);
    row(k, 14, [-78, 0.8, 15.2], [34, 0.8, 16.3], LAMP, [0.9, 0.7, 0.5], 1.3);
    row(k, 7, [-60, -12, 14.5], [32, -12, 14.4], WATER, [1.8, 0.9, 1], 1.4);
    k.loft([[84, 10.1, 1.4, 14.2, 2.3], [90, 9.2, 1.4, 14.8, 2.2]], RED, { n: 28 });
  }));
  const guns = ([[72, 14.6, 1], [44, 18.8, 1], [-52, 17, 1]] as const).map(([x, y, s]) => {
    const g = turret(skin, 'orihime', s, IVORY, STEEL, WATER);
    g.root.position.set(x, y, 0);
    root.add(g.root);
    return g;
  });
  const minor = ([[29, 21.6, 0.6]] as const).map(([x, y, s]) => {
    const g = turret(skin, 'orihime', s, IVORY, STEEL, WATER);
    g.root.position.set(x, y, 0);
    root.add(g.root);
    // For show: the battery is the three big ones
    for (const m of marks(g.root, 'gun')) m.name = '';
    return g;
  });
  // Missiles leave from the cells in the after deck, light guns fire from the sponsons
  for (let i = 0; i < 7; i++) root.add(mark('tube', -38 + i * 4.2, 30, i % 2 ? 4 : -4));
  for (let i = 0; i < 4; i++) for (const z of [-15, 15]) root.add(mark('flak', -28 + i * 12, 20, z));
  // The loom: a heavy ring of shuttles, and a thin one inside it running the other way.
  const rings = [0, 1].map((n) => {
    const g = new THREE.Group();
    g.position.set(-84 + n * 7, 1, 0);
    g.add(part(skin, `loom${n}`, (k) => {
      const r = n ? 37.5 : 45;
      k.torus(r, n ? 1.3 : 2, GOLD, { rot: [0, PI / 2, 0], gloss: 0.8, n: 72 });
      k.torus(r - (n ? 1.7 : 2.9), 0.5, WATER, { rot: [0, PI / 2, 0], glow: 1.5, n: 72 });
      for (let i = 0; i < (n ? 24 : 16); i++) {
        const a = (i / (n ? 24 : 16)) * PI * 2;
        if (n) k.box(2, 3.4, 1.1, STEEL, { at: [0, cos(a) * r, sin(a) * r], rot: [a, 0, 0], r: 0.3 });
        else {
          k.box(8, 4.4, 5, i % 4 ? IVORY : RED, { at: [0, cos(a) * r, sin(a) * r], rot: [a, 0, 0], r: 1 });
          k.box(5, 0.7, 1.2, WATER, { at: [0, cos(a) * (r + 2.4), sin(a) * (r + 2.4)], rot: [a, 0, 0], glow: 1.3, r: 0 });
          k.limb([-3.6, cos(a) * r, sin(a) * r], [-9.5, cos(a) * (r + 1.4), sin(a) * (r + 1.4)], 0.8, 0.2, STEEL);
        }
      }
    }));
    root.add(g);
    return g;
  });
  root.add(part(skin, 'loomArms', (k) => {
    for (const a of [0.78, -0.78, PI + 0.78, PI - 0.78]) {
      k.limb([-86, cos(a) * 11, sin(a) * 11], [-84, 1 + cos(a) * 43, sin(a) * 43], 2.2, 1.2, STEEL);
      k.limb([-72, cos(a) * 12, sin(a) * 12], [-83, 1 + cos(a) * 35, sin(a) * 35], 1, 0.7, IRON);
    }
  }));
  const main = new Plume(74, 22, '#4ab4ff');
  main.root.position.set(-125, 2.6, 0);
  const small = [7, -7].map((z) => {
    const p = new Plume(36, 10, '#4ab4ff');
    p.root.position.set(-118, -11, z);
    return p;
  });
  const charge = glowSprite('#ffe08a', 1, 2);
  const spinal = mark('eye', 106, 4.4, 0);
  spinal.add(charge);
  const web = glowSprite('#8fe6ff', 1, 1.1);
  web.position.set(-80, 1, 0);
  root.add(main.root, ...small.map((p) => p.root), spinal, web);
  let [was, turned] = [0, 0];
  return {
    root, skin, spinal, battery: guns,
    pose: (t, s) => {
      const loom = s.loom ?? 0;
      main.set(s.limp ? 0 : 0.3 + s.thrust * 0.8, t);
      small.forEach((p,i) => p.set(s.limp ? 0 : (0.25 + s.thrust * 0.8)*(i===0?s.thirdDrive??1:1), t));
      // The rings gather speed, so their angle is added up rather than worked out from the clock.
      turned = s.loomAngle ?? turned + Math.min(0.2, Math.max(0, t - was)) * (s.limp ? 0 : 0.22 + s.power * 2 + loom * 9);
      was = t;
      rings[0]!.rotation.x = turned;
      rings[1]!.rotation.x = -turned * 1.6;
      charge.scale.setScalar(s.power * (95 + sin(t * 40) * 12) + 0.001);
      web.scale.setScalar(loom * (150 + sin(t * 31) * 14) + 0.001);
      [...guns, ...minor].forEach((g) => g.aim(converge(s.aim, g.root.position.x), s.lift ?? 0));
      root.position.y = sin(t * 1.1) * 2.5;
    },
  };
}

/** The nine winches on the foredeck. The lines stay fast to these as the hull rolls. */
export const GRAPNELS: V3[] = Array.from({ length: 9 }, (_, i) => {
  const x = 2 + i * 7;
  return [x, 11 - 0.063 * x, (i % 2 ? -1 : 1) * (9.1 - x * 0.052)];
});

/** Red rudder, nine grapnel drums and ivory shoulders distinguish Elias's ship from her sisters. */
function penelope(k: Kit, broken: boolean): void {
  const black = '#242238',
    copper = '#dd8d49',
    white = '#e2dfcf';
  const pair = { mirror: true, bare: true };
  const around: V3 = [0, PI / 2, 0];
  k.loft(
    [
      [-54, 8.9, -17, -10],
      [-32, 9.5, -20, -9],
      [31, 8.2, -16, -9],
      [75, 4.2, -9, -4],
    ],
    RED,
    { n: 18 },
  );
  k.loft(
    [
      [36, 10.8, -6.7, 10.8],
      [42, 10.5, -6.5, 10.4],
    ],
    RED,
    { n: 24 },
  );
  k.loft(
    [
      [77, 6.6, -4.1, 8.4],
      [94, 3.5, -1.6, 6.1],
      [105, 1.5, -0.1, 4.3],
    ],
    white,
    { gloss: 0.68 },
  );
  k.loft(
    [
      [74, 7, -4.6, 8.5],
      [77.3, 6.8, -4.4, 8.6],
    ],
    NAVY,
  );
  k.slab(
    [
      [-16, -2.2],
      [10, -2.2],
      [13, 0],
      [10, 2.2],
      [-16, 2.2],
    ],
    0.85,
    NAVY,
    { at: [9, -2, 11.5], bevel: 0.22, ...pair },
  );
  k.slab(
    [
      [-6, 0],
      [0, -1.9],
      [7, 0],
      [0, 1.9],
    ],
    0.8,
    GOLD,
    { at: [10, -2, 12.1], bevel: 0.1, ...pair },
  );
  for (let i = 0; i < 5; i++) k.box(3, 1.6, 1.4, IRON, { at: [-4 + i * 4.8, -9, 8.6], rot: [0, 0, 0.08], r: 0.1, ...pair });
  // Bridge glass, flag hoists and wardroom.
  k.box(15, 2.6, 10, NAVY, { at: [-23, 27.7, 0], r: 0.6 });
  row(k, 4, [-28, 28, 5], [-18, 28, 5], broken ? '#9d6743' : LAMP, [1.9, 1.2, 0.66], broken ? 0.48 : 1.65);
  k.box(18, 1.45, 12.5, white, { at: [-24, 30, 0], r: 0.3 });
  k.slab(
    [
      [-18, -2],
      [17, -2],
      [14, 2],
      [-16, 2],
    ],
    1.1,
    IRON,
    { at: [-23, 14, 6], bevel: 0.26, ...pair },
  );
  k.box(29, 1.55, 1, white, { at: [-24, 17.2, 6.4], r: 0, ...pair });
  k.torus(3, 0.72, GOLD, { at: [-25, 14, 7.3], n: 18, ...pair });
  k.limb([-34, 19, 4], [-43, 38, 4], 0.64, 0.21, white, { mirror: true });
  k.limb([-29, 34, 0], [-55, 13, 0], 0.18, 0.22, STEEL);
  k.ball(1, 1, 1, '#ff693d', { at: [-37, 54, 0], glow: 1.95, n: 8 });
  for (const [x, y, z] of GRAPNELS) {
    const side = Math.sign(z);
    k.box(4.9, 4.4, 4.6, IRON, { at: [x, y - 2.16, z - side * 1.9], r: 0.52 });
    k.tube(1.84, 1.84, 4.6, black, { at: [x, y - 0.8, z], rot: [0, 0, PI / 2], n: 10 });
    k.torus(1.64, 0.46, copper, { at: [x + 1.8, y - 0.8, z], rot: around, n: 12 });
  }
  if (!broken) {
    k.slab(
      [
        [-81, 29],
        [-73, 29],
        [-47, 12],
        [-61, 12],
      ],
      2.35,
      RED,
      { bevel: 0.35 },
    );
    k.slab(
      [
        [-76, 25],
        [-65, 25],
        [-60, 21],
        [-71, 21],
      ],
      2.59,
      white,
      { bevel: 0.26 },
    );
    for (const x of [-103, -99, -92, -88, -84])
      k.torus(x < -94 ? 5.6 : 6.62, 0.76, x === -88 ? GOLD : IRON, { at: [x, 0, 21], rot: around, n: 18, ...pair });
    k.loft(
      [
        [-81, 6.83, -6.72, 6.72],
        [-56, 5.9, -5.98, 5.98],
        [-47, 5.47, -5.5, 5.5],
      ],
      white,
      { at: [0, 0, 21], gloss: 0.56, n: 20, mirror: true },
    );
    k.loft(
      [
        [-59, 6.27, -6.32, 6.32],
        [-53, 6, -6.1, 6.1],
      ],
      RED,
      { at: [0, 0, 21], n: 20, mirror: true },
    );
    row(k, 6, [-79, 0, 27.6], [-63, 0, 27.1], NAVY, [1.55, 3.48, 1.07], 0.77);
    return;
  }
  // Sheared stern, exposed frames, a single boom hanging off its broken spar.
  const rng = dice(1138);
  k.loft(
    [
      [-66, 7, -8, 6],
      [-58, 11.6, -12, 10],
      [-49, 12.1, -10, 11.4],
    ],
    black,
    { n: 14 },
  );
  for (let i = 0; i < 20; i++) {
    const a = i * PI * 0.1,
      y = 8.6 * sin(a),
      z = 10 * cos(a);
    k.limb(
      [-53, y, z],
      [-62 - rng() * 16, y * (1 + rng() * 0.7), z * (1 + rng() * 0.6)],
      1.8,
      0.25 + rng(),
      [IRON, black, STEEL, copper][i % 4]!,
      { n: 5 },
    );
  }
  k.limb([-33, 0, 9], [-58, -7, 23], 3.6, 2.3, IRON);
  k.loft(
    [
      [-18, 5, -6, 5],
      [-13, 6, -6, 6],
      [5, 5, -5, 5],
      [18, 1.9, -1.9, 1.9],
    ],
    STEEL,
    { at: [-55, -7, 23], rot: [0, 0.31, 0.35] },
  );
  for (const [x, y, z] of [
    [-66, -11, 26],
    [-60, -9, 24],
    [-56, -7, 23],
  ] as const) {
    k.torus(5.83, 1.03, x === -56 ? RED : black, { at: [x, y, z], rot: [0, PI / 2 + 0.31, 0.35], n: 16 });
  }
  for (const x of [-46, -34, -20]) {
    k.slab(
      [
        [-11, -6],
        [-6, 3],
        [1, 1],
        [3, 5],
        [6, 4],
        [8, 6],
        [7, -3],
        [3, -6],
      ],
      1.4,
      black,
      { at: [x, 0, 11.7], bevel: 0.1, ...pair },
    );
    k.limb([x - 5, -2, 12.6], [x + 5, 4, 12.6], 0.65, 0.14, copper, { mirror: true });
  }
  k.lock(
    [
      [-50, -7, 9],
      [-61, -22, 12],
      [-69, -23, 12],
      [-75, -18, 17],
    ],
    0.47,
    '#9b7047',
  );
}

/** Earth's old navy, the one that went to Saturn: slate spindles with a white band, all engine and gun. */
export function earthship(kind: 'cruiser' | 'escort' | 'penelope' | 'derelict'): Craft3 {
  const big = kind !== 'escort';
  const broken = kind === 'derelict';
  const skin = new Skin(big ? 8 : 6);
  skin.width.value = 0.00105;
  const root = new THREE.Group();
  const [HULL, DARK, BAND] = ['#76818f', '#3a4252', '#d8d8d2'];
  root.add(part(skin, `earth:${kind}`, (k) => {
    if (big) {
      cruiser(k, broken);
      if (kind === 'penelope' || broken) penelope(k, broken);
      for (let i = 0; i < 4; i++) flak(k, -42 + i * 11, 10.6, 8.4, 0.8);
      if (!broken) row(k, 15, [-64, 3, 11.4], [22, 3, 11.8], LAMP, [1, 0.8, 0.5], 1.3);
    } else {
      k.loft([[-52, 5, -5, 6, 1.8], [-20, 7, -6, 7, 2.2], [24, 5.4, -4, 6, 2], [62, 1, 0, 2, 1.4]], HULL, { gloss: 0.3, n: 20 });
      k.loft([[6, 7, -5.4, 7.2, 2.1], [12, 6.6, -5, 7, 2.1]], BAND, { n: 20 });
      k.loft([[-62, 3.4, -3.4, 3.4], [-48, 4.4, -4.4, 4.4], [-18, 1, -1, 1]], shade(HULL, -0.14), { at: [0, -2, 11], mirror: true, n: 14 });
      k.slab([[-8, 0], [-7, 8], [2, 8], [7, 0]], 6, shade(HULL, 0.12), { at: [-14, 6.4, 0], bevel: 0.8 });
      k.box(0.8, 1.1, 5, '#ffd48a', { at: [-9.6, 11.6, 0], rot: [0, 0, 0.5], glow: 1.4, r: 0 });
      k.slab([[-34, 0], [-54, 14], [-45, 15], [-20, 0]], 1.4, DARK, { at: [0, 5, 0] });
      k.limb([-17, 14, 0], [-22, 28, 0], 0.5, 0.2, DARK);
      row(k, 8, [-38, 1.6, 6.6], [2, 1.6, 7.2], LAMP, [0.9, 0.7, 0.4], 1.3);
    }
  }));
  const guns = (big ? [[50, 9.4, 0.66], [14, 11.4, 0.7], [-52, 10.6, 0.66]] : [[24, 6, 0.42]]).map(([x, y, s]) => {
    const g = turret(skin, `earth`, s!, HULL, DARK, '#9fe0ff');
    g.root.position.set(x!, y!, 0);
    root.add(g.root);
    return g;
  });
  const jets = (broken ? [] : big ? [[-105, 0, 21, 52, 14], [-105, 0, -21, 52, 14], [-92, 1, 0, 40, 12]] : [[-62, -2, 11, 30, 8], [-62, -2, -11, 30, 8]]).map(([x, y, z, l, w]) => {
    const p = new Plume(l!, w!, '#ff9a4a');
    p.root.position.set(x!, y!, z!);
    root.add(p.root);
    return p;
  });
  const beacon = broken ? glowSprite('#ff7742', 35, 1.35) : null;
  if (beacon) {
    beacon.position.set(-37, 54, 0);
    root.add(beacon);
  }
  return {
    root, skin, battery: guns,
    pose: (t, s) => {
      if (beacon) beacon.material.opacity = .18 + .82 * Math.max(0,sin(t*3.8))**12;
      jets.forEach((j) => j.set(s.limp ? 0 : 0.3 + s.thrust * 0.7, t));
      guns.forEach((g) => g.aim(s.aim, s.lift ?? 0));
      root.position.y = sin(t * 0.9 + (big ? 0 : 2)) * 2;
    },
  };
}

/**
 * The Magpie: thirty years old, black above and white below, with one long tail. Bolted-on armour, mismatched
 * paint and a bridge set off to one side of nothing in particular.
 */
export function magpie(): Craft3 {
  const skin = new Skin(7.5);
  skin.width.value = 0.00105;
  const root = new THREE.Group();
  const [INK, PALE, BLUE, RUST, IRONY] = ['#262b3a', '#d6d6d0', '#2f5f86', '#9a5a3a', '#59627a'];
  root.add(part(skin, 'magpie', (k) => {
    // White belly and flanks, a black back that comes down over the shoulder, a blunt beak
    k.loft([[-78, 9, -11, 5, 2.2], [-54, 14, -16, 6, 2.5], [-6, 16, -18, 6, 2.6], [40, 13, -14, 6, 2.4], [74, 8, -8, 5, 2], [96, 3, -3, 3, 1.6]], PALE, { n: 28, gloss: 0.25 });
    k.loft([[-84, 8, -1, 9, 2], [-56, 15, -1, 14, 2.4], [-8, 17, 0, 15, 2.6], [38, 14, 0, 12.6, 2.4], [70, 9.4, 0, 9.4, 2], [92, 4, -1, 5, 1.6]], INK, { n: 28, gloss: 0.4 });
    k.loft([[66, 9.9, 2.4, 10, 2], [74, 8.8, 2, 8.9, 1.9]], BLUE, { n: 26, gloss: 0.5 });
    k.lock([[84, 0, 0], [104, 0.6, 0], [116, -3, 0]], 6, IRONY, { tip: 0.2, gloss: 0.5, n: 14 });
    // Each armour belt follows the taper of the hull. Stagger the repair plates
    // and the lamps along its outer edge to keep the patched broadside legible.
    const ribs = [[-74, 11.3], [-56, 15], [-8, 17], [38, 14], [68, 9.8]] as const;
    for (let i = 1; i < ribs.length; i++) {
      const [x0, z0] = ribs[i - 1]!, [x1, z1] = ribs[i]!;
      const n = Math.ceil((x1 - x0) / 12);
      const turn = -Math.atan2(z1 - z0, x1 - x0);
      const w = Math.hypot(x1 - x0, z1 - z0) / n;
      const rot: V3 = [0, turn, 0];
      for (let j = 0; j < n; j++) {
        const x = x0 + (x1 - x0) * (j + .5) / n, z = z0 + (z1 - z0) * (j + .5) / n;
        const panel = i === 4 ? BLUE : [IRONY, '#4b5c75', '#64718a', '#3e475e'][(i * 2 + j) % 4]!;
        k.box(w - .28, 5.6, 2.5, panel, { at: [x, 5.7, z - .15], rot, r: .55, mirror: true });
        k.box(w, .55, 1.6, GOLD, { at: [x, 1.1, z], rot, r: 0, mirror: true });
        k.box(w - .45, .82, 1.4, i === 2 && j === 1 ? RUST : PALE, { at: [x, 8.6, z - .28], rot, r: 0, mirror: true });
        for (const offset of [-.19, .19]) {
          const dx = offset * w;
          k.box(1.55, 1.05, .42, i === 2 || j % 2 ? LAMP : WATER, {
            at: [x + dx * cos(turn), 4.62, z + 1.24 - dx * sin(turn)], rot, r: 0, glow: 1.95, mirror: true,
          });
        }
      }
    }
    // Aft belt vents, fore torpedo hatches and a reinforced keel.
    for (let i = 0; i < 6; i++) {
      k.box(1.55, 3, 3.5, INK, { at: [-57 + i * 2.9, 10.7, 12.8 + i * .16], rot: [.24, -.03, -.3], r: .24, mirror: true });
    }
    k.loft([[-74, 4.5, -12, -9], [-44, 5, -19, -14], [15, 5, -20, -15], [55, 2.8, -11, -8]], IRONY, { n: 10 });
    row(k, 7, [-43, -14, 12], [17, -14, 12], WATER, [2.1, .69, 1], 1.65);
    // Folded wings: sponsons with a blue leading edge
    k.slab([[-44, 0], [-60, 26], [-36, 29], [26, 6], [32, 0]], 4, INK, { at: [0, -1, 13], rot: [PI / 2 + 0.16, 0, 0], mirror: true, bevel: 1 });
    k.slab([[-57, 23], [-60, 27], [-36, 30], [27, 7], [30, 3]], 2, BLUE, { at: [0, -0.4, 13.4], rot: [PI / 2 + 0.16, 0, 0], mirror: true });
    // Outboard hangar doors, heat shields and the blue tracking lights along the rails.
    for (const side of [-1, 1]) {
      const y = -1 + side * 2.21;
      k.slab([[-44, 4], [-56, 23], [-38, 24], [13, 5]], .7, '#47536c', { at: [0, y, 13], rot: [PI / 2 + .16, 0, 0], mirror: true, bevel: .2 });
      k.slab([[-38, 4], [-48, 20], [-42, 20], [-29, 4]], .9, PALE, { at: [0, y + side * .27, 13], rot: [PI / 2 + .16, 0, 0], mirror: true, bevel: 0 });
      for (let i = 0; i < 4; i++) {
        k.box(10.5, .74, 1.45, INK, { at: [-23 - i * 1.8, y - .78 - i * .49 + side * .39, 18 + i * 3], rot: [.16, .11, 0], r: .15, mirror: true });
      }
    }
    k.loft([[-61, 2.4, -7, -3], [-46, 3, -8, -2.3], [-35, 2.7, -7, -2.3], [-28, .5, -5, -4]], IRONY, { at: [0, 0, 39], mirror: true, n: 12 });
    row(k, 3, [-53, -4.9, 42], [-41, -4.9, 42], WATER, [2.6, .83, .62], 2);
    k.box(4, 4.6, 5, RUST, { at: [-58, -5, 39], mirror: true, r: .9 });
    // The tail: one long boom, notched at the end, with the engines clustered at its root
    k.slab([[-70, -3], [-150, 3], [-158, 8], [-146, 9], [-152, 13], [-70, 9]], 5, INK, { at: [0, 0, 0], bevel: 1.2, gloss: 0.4 });
    k.slab([[-96, 6.4], [-150, 10], [-152, 13], [-90, 10]], 5.8, BLUE, { at: [0, 0, 0], bevel: 0.6, gloss: 0.5 });
    k.slab([[-98, 0], [-138, 15], [-128, 17], [-80, 2]], 1.8, PALE, { at: [0, 4, 2], rot: [1.15, 0, 0], mirror: true });
    for (const [y, z] of [[-6, 10], [6, 8]] as const) {
      k.tube(5.4, 6.4, 17, IRONY, { at: [-84, y, z], rot: [0, 0, PI / 2], mirror: true, n: 20, gloss: 0.5 });
      k.torus(5.6, 0.9, RUST, { at: [-93, y, z], rot: [0, PI / 2, 0], mirror: true });
      for (const x of [-88, -80]) k.tube(6.3, 6.4, x === -88 ? 1.1 : 2.3, x === -88 ? GOLD : INK, { at: [x, y, z], rot: [0, 0, PI / 2], mirror: true, n: 16 });
      k.tube(4.9, 4.9, 1, '#211f31', { at: [-93.05, y, z], rot: [0, 0, PI / 2], mirror: true, n: 16 });
    }
    // Deckhouse, a low bridge like a brow, and masts at all angles
    k.slab([[-34, 0], [-30, 8], [16, 8], [26, 0]], 17, IRONY, { at: [-8, 13, 0], bevel: 1.4 });
    k.slab([[-13, 0], [-12, 12], [6, 12], [13, 4], [12, 0]], 11, PALE, { at: [-8, 20, 2], bevel: 1.4, gloss: 0.25 });
    k.slab([[-14, 0], [-15, 4], [8, 4], [12, 0]], 14, INK, { at: [-8, 31, 2], bevel: 0.8 });
    k.box(1, 2.6, 10, '#ffd48a', { at: [3.4, 28.4, 2], rot: [0, 0, 0.7], glow: 1.5, r: 0 });
    k.box(35, 1.1, 19.6, INK, { at: [-15, 21, 0], r: .32 });
    k.box(22, 1, 13.5, IRONY, { at: [-10, 25, 2], r: .24 });
    k.box(16, 3.4, 11.7, INK, { at: [-11, 28.6, 2], r: .4 });
    for (const z of [8.05, -4.05]) for (let i = 0; i < 5; i++) {
      k.box(2.4, 1.4, .45, LAMP, { at: [-17 + i * 3.15, 28.6, z], glow: 1.9, r: 0 });
    }
    k.slab([[-10, 0], [-9, 2.6], [3, 2.6], [6, 0]], 10, IRONY, { at: [-8, 35, 2], bevel: .5 });
    k.box(11, 2.4, 9.2, RED, { at: [-34, 29, 0], r: .3 });
    row(k, 7, [-31, 18.3, 8.65], [3, 18.3, 8.65], LAMP, [2.4, 1.1, .5], 1.68);
    k.limb([-14, 35, 2], [-26, 64, 2], 0.8, 0.3, IRONY);
    k.limb([-10, 35, -3], [-6, 52, -8], 0.5, 0.2, IRONY);
    for (const [t, w] of [[0.4, 13], [0.7, 8]] as const) k.box(0.6, 0.6, w, IRONY, { at: [-14 - 12 * t, 35 + 29 * t, 2], r: 0 });
    k.lathe([[0, 0], [4, 1], [6.5, 4], [6, 4.4], [0, 1.4]], PALE, { at: [-22, 34, -5], rot: [0.7, 0, 0.5], n: 18 });
    k.slab([[-6, 0], [-8, 10], [3, 11], [6, 0]], 8, INK, { at: [-34, 20, 0], bevel: 1 });
    k.ball(0.9, 0.9, 0.9, '#ff6a5a', { at: [-26, 65, 2], glow: 2, n: 8 });
    // A yellow eye either side of the bow, painted by somebody long gone, and touched up ever since
    k.ball(3, 2.2, 0.8, '#f0c04a', { at: [68, 3.4, 8.8], rot: [0, 0.22, 0], mirror: true, n: 16 });
    k.ball(1.3, 1.4, 0.8, '#14121c', { at: [68.6, 3.5, 9.4], rot: [0, 0.22, 0], mirror: true, n: 12, bare: true });
    for (let i = 0; i < 5; i++) flak(k, -30 + i * 11, 14, 9.4, 0.85);
    for (let i = 0; i < 4; i++) {
      const at: V3 = [44 + i * 6, -4, 12.65 - i * .91];
      k.tube(1.7, 1.7, .94, '#140c26', { at, rot: [PI / 2, .14, 0], bare: true, mirror: true, n: 12 });
      k.torus(1.7, .33, IRONY, { at, rot: [0, .14, 0], bare: true, mirror: true, n: 12 });
    }
    row(k, 16, [-62, -3, 14.6], [30, -3, 15], LAMP, [1, 0.8, 0.5], 1.4);
    row(k, 8, [-40, -9, 15.4], [6, -9, 15.8], LAMP, [0.9, 0.7, 0.5], 1.2);
  }));
  const guns = [[52, 12.6, 0.74], [26, 15, 0.74], [-58, 14.4, 0.7]].map(([x, y, s]) => {
    const g = turret(skin, 'magpie', s!, PALE, INK, '#9fe0ff');
    g.root.position.set(x!, y!, 0);
    root.add(g.root);
    return g;
  });
  for (let i = 0; i < 4; i++) for (const z of [-1, 1]) root.add(mark('tube', 44 + i * 6, -4, z * (12 - i * 1.1)));
  for (let i = 0; i < 4; i++) for (const z of [-12, 12]) root.add(mark('flak', -26 + i * 12, 18, z));
  const jets = [[-94, -6, 10], [-94, -6, -10], [-94, 6, 8], [-94, 6, -8]].map(([x, y, z]) => {
    const p = new Plume(46, 11, '#ffa04a');
    p.root.position.set(x!, y!, z!);
    root.add(p.root);
    return p;
  });
  return {
    root, skin, battery: guns,
    pose: (t, s) => {
      // `loom` is not hers to use: it counts engines still alight instead, from 1 down to 0.
      const up = s.loom === undefined ? 4 : Math.round(s.loom * 4);
      jets.forEach((j, i) => j.set(s.limp || i >= up ? 0 : 0.3 + s.thrust * 0.7, t));
      guns.forEach((g) => g.aim(converge(s.aim, g.root.position.x), s.lift ?? 0));
      root.position.y = sin(t * 0.9) * 2;
    },
  };
}

/** Crew fighter in the pilot's colour. */
export function wing(color: string): Craft3 {
  const skin = new Skin(7);
  const root = new THREE.Group();
  root.add(part(skin, `wing:${color}`, (k) => {
    // A twin keel, a long needle nose and a smoked canopy framed in enamel.
    k.loft([[-24, 4.5, -4, 4], [-8, 7, -5, 6], [12, 5, -4, 5], [38, .8, -1.6, .4]], IVORY, { gloss: .4, n: 14 });
    k.loft([[-24, 3, -5, 0], [-10, 5.9, -6, -.6], [14, 4, -4, -1], [35, .64, -1.75, -.48]], NAVY, { n: 10 });
    k.loft([[-6, 3.5, 3.6, 6.4], [2, 4.2, 4, 10], [9, 3.9, 4, 9], [19, .8, 2, 3.8]], '#18527f', { gloss: 1, n: 18 });
    k.slab([[-7, 0], [1, 5], [9, 4.25], [19, -1], [9, 3.4], [1, 4]], .7, IRON, { at: [0, 5.2, 0], bevel: .13 });
    k.tube(.91, .56, 16, STEEL, { at: [32, -.56, 0], rot: [0, 0, -PI / 2], n: 8 });
    // Swept main planes, leading-edge trim, navigation lights and wing cannons.
    const plane: V3 = [PI / 2, 0, 0];
    k.slab([[-22, 4], [12, 4], [-10, 36], [-24, 38]], 1.8, IVORY, { rot: plane, mirror: true });
    k.slab([[-24, 38], [-19, 31], [-6, 30], [-10, 36]], 2, color, { rot: plane, mirror: true });
    k.slab([[12, 4], [5, 4], [-15, 36], [-10, 36]], 2, color, { rot: plane, mirror: true });
    k.slab([[-22, 9], [-18, 9], [-19, 28], [-23, 31]], 2, IRON, { rot: plane, mirror: true, bevel: .12 });
    k.box(8, 2.2, 1, NAVY, { at: [-19, 0, 37.4], rot: [0, .12, 0], r: .26, mirror: true });
    for (const z of [-37.9, 37.9]) k.ball(1.1, .9, .88, z > 0 ? '#ff5555' : '#5dffdb', { at: [-19, 0, z], glow: 1.8, n: 8 });
    // Twin vertical stabilisers are painted in the pilot's colours.
    for (const [points, depth, paint] of [
      [[[-25, 0], [-34, 17], [-24, 17], [-10, 2]], 1.6, color],
      [[[-34, 17], [-30, 17], [-22, 2], [-25, 2]], 1.8, NAVY],
      [[[-31, 15], [-23, 15], [-21, 12.8], [-30, 12.8]], 1.95, IVORY],
    ] as [[number, number][], number, string][]) k.slab(points, depth, paint, { at: [0, 3, 5], rot: [.35, 0, 0], bevel: .2, mirror: true });
    // Nacelles, dorsal cooling slots and three separate rings around each exhaust.
    k.loft([[-25, 4.4, -4.1, 4.2], [-15, 5.3, -5, 6], [-5, 4.1, -3, 4], [6, 2, -2, 2.5]], IVORY, { at: [0, 0, 5.5], n: 12, mirror: true });
    for (let i = 0; i < 4; i++) k.box(1.4, .58, 4.6, IRON, { at: [-18 + i * 2.4, 5.6 - .22 * i, 5.7], r: .15, mirror: true });
    for (const [x, r, w, c] of [[-24.7, 4.7, 3.6, IRON], [-26.6, 4.5, 1.2, GOLD], [-28.6, 4.3, 3.6, '#25304c'], [-30, 3.3, 1, WATER]] as const) {
      k.tube(r, r * .93, w, c, { at: [x, 0, 4.5], rot: [0, 0, PI / 2], mirror: true, n: 14, gloss: .6, ...(c === WATER ? { glow: 1.3 } : {}) });
    }
  }));
  const jets = [4.5, -4.5].map((z) => {
    const p = new Plume(34, 10, '#4ab4ff');
    p.root.position.set(-30, 0, z);
    root.add(p.root);
    return p;
  });
  // The paired autocannons converge a little under five fuselage lengths out.
  for (const z of [-21, 21]) {
    const gun = part(skin, 'wingCannon', (k) => {
      k.tube(1.1, .8, 25, STEEL, { at: [8, 0, 0], rot: [0, 0, -PI / 2], n: 8 });
      k.tube(1.85, 1.3, 14, IRON, { at: [0, 1, 0], rot: [0, 0, -PI / 2], n: 10 });
    });
    gun.position.set(-6, -2, z);
    gun.rotation.y = Math.atan2(z, 264);
    gun.add(mark('gun', 20.5, 0, 0));
    root.add(gun);
  }
  root.add(mark('tube', 18, -6, 0));
  return { root, skin, pose: (t, s) => jets.forEach((j) => j.set(s.limp ? 0 : 0.35 + s.thrust * 0.9, t)) };
}

/** Blue One carries a pressurised rescue module and a pair of swivel engines. */
export function shuttle(): Craft3 & { ramp: (open: number, step?: number) => void } {
  const craft = wing('#ecad3b');
  const cargo = part(craft.skin, 'blue:lander', (k) => {
    k.loft([[-31, 9, -10, 2], [-25, 13, -14, 3], [8, 13, -14, 2], [17, 7, -9, 0], [24, 4, -4, 0]], IVORY, { n: 12 });
    // Armoured tailgate, boarding ramp, recessed porthole and descent lights.
    k.loft([[-32.8, 6, -10, .3], [-31.7, 8, -11, 1], [-25, 10, -13, .4]], IRON, { n: 12 });
    k.box(1.3, 8, 11, '#20314a', { at: [-32.8, -5.5, 0], r: .58 });
    k.box(.35, 7.85, 10.2, '#0e192e', { at: [-33.45, -5.5, 0], r: .12 });
    k.box(.25, 7.4, .46, WATER, { at: [-33.6, -5.5, 4.8], glow: 1.4, r: 0, mirror: true });
    k.box(2, 3.65, 1.6, '#ffa837', { at: [-31.35, -6.8, 7.74], mirror: true, r: .5 });
    k.box(.7, 1.02, 1.16, '#ff7748', { at: [-32.5, -6, 7.74], mirror: true, r: .1, glow: 1.8 });
    k.box(20, 1.5, 18, NAVY, { at: [-14, -13.2, 0], r: .4 });
    k.box(30, 6, 2, '#354661', { at: [-9, -6, 12.6], r: 0.8, mirror: true });
    for (let i = 0; i < 5; i++) k.box(3.6, 2, 2.2, '#a0ecff', { at: [-20 + 5.6 * i, -5, 13.1], mirror: true, glow: 1.4 });
    k.tube(6.7, 5.4, 12, '#4d607c', { at: [-9, -1, 25], mirror: true });
    for (const y of [-4.2, -1.7]) k.tube(6.9, 6.9, .89, NAVY, { at: [-9, y, 25], n: 16, mirror: true });
    k.torus(5.5, .95, '#ffb24b', { at: [-9, -6.8, 25], rot: [PI / 2, 0, 0], mirror: true });
    k.tube(5.9, 5, 2, '#ffba48', { at: [-9, 4, 25], mirror: true });
    k.tube(4.2, 4.2, 2, '#85caff', { at: [-9, -7, 25], mirror: true, glow: 2 });
    for (const x of [-22, 5]) k.limb([x, -12, 5], [x - 5, -17, 12], 2, 1.3, STEEL, { mirror: true });
    k.box(44, 2, 4, '#33425d', { at: [-10, -18, 12], mirror: true });
    k.box(19, 1, 4.2, '#76859c', { at: [-21, -16.6, 12], mirror: true });
    k.limb([-22, -11.4, 7], [-24, -17.2, 12], .85, .78, GOLD, { mirror: true, n: 8 });
  });
  // A hinged pressure door becomes the upper half of the boarding ramp.
  const door = part(craft.skin, 'blue:door', k => {
    k.box(1.1, 8.8, 10.8, '#65728b', { at: [0, 4.4, 0], r: .26 });
    k.box(.56, 1.8, 6.6, NAVY, { at: [-.45, 5.7, 0], r: .12 });
    k.box(.32, 1, 2.3, WATER, { at: [-.7, 5.7, 1.55], glow: 1.6, r: 0, mirror: true });
    for (const y of [.35, 1.2]) k.box(.22, .44, 9.5, GOLD, { at: [-.54, y, 0], r: 0 });
    k.box(.7, 9, .65, GOLD, { at: [.38, 4.5, 5.2], r: .08, mirror: true });
    for (let i = 0; i < 5; i++) k.box(.16, .54, 9.5, IRON, { at: [.55, i*1.65+.85, 0], r: 0 });
  });
  const slide = part(craft.skin, 'blue:slide', k => {
    k.box(.65, 8.6, 10, NAVY, { at: [0, 4.3, 0], r: .08 });
    k.box(.34, 8.5, .6, GOLD, { at: [.25, 4.3, 4.66], mirror: true, r: 0 });
    for (let i = 0; i < 5; i++) k.box(.14, .58, 8.5, STEEL, { at: [.34, i*1.6+.83, 0], r: 0 });
    k.box(.36, .38, 9.65, WATER, { at: [.28, 8.38, 0], r: .06, glow: 1.5 });
  });
  door.name = 'Shuttle ramp';
  door.position.set(-34.32, -10, 0);
  door.add(slide);
  craft.root.add(cargo, door);
  function ramp(open: number, step = 0): void {
    // The skids sit 9 units below the hinge. Extend only once the hatch clears the sill.
    door.rotation.z = (PI / 2 + Math.asin((9 + step) / 17.1)) * Math.min(1, open / .86);
    slide.visible = open > .42;
    slide.position.y = 8.5 * Math.max(0, (open - .42) / .58);
  }
  ramp(0);
  return { ...craft, ramp };
}

// ---------------------------------------------------------------- the Regency: lacquered wing-cases, brass horns, lamplight between the ribs

const SHELL = '#7d2f3d';
const BELLY = '#2b2542';
const BRASS = '#c9923e';
const AMBER = '#ffb43a';
const VIOLET = '#ff6ad0';

type Hull = [number, number, number, number, number?];
/**
 * Shared warship. `h` half-length, `t` half-thickness. A dark keel carries two lacquered wing-cases, parted along the
 * back so the lit ribs show; the bow is a pair of brass horns with the main gun between them.
 */
function warship(key: string, h: number, t: number, o: { tubes?: V3[]; shell?: string; belly?: string; brass?: string; eye?: string; guns: V3[]; tower?: number; fins?: number; horns?: number; jet?: string; extra?: (k: Kit) => void }): Craft3 {
  const skin = new Skin(t / 3.4);
  skin.width.value = 0.00105;
  const root = new THREE.Group();
  const [shell, belly, brass, eye] = [o.shell ?? SHELL, o.belly ?? BELLY, o.brass ?? BRASS, o.eye ?? AMBER];
  const fin = o.fins ?? 1;
  root.add(part(skin, key, (k) => {
    // Keel and lower hull, knuckled like a ship that was laid down on a slip
    k.loft([[-h * 0.98, t * 0.36, -t * 0.3, t * 0.36, 2], [-h * 0.7, t * 0.62, -t * 0.62, t * 0.4, 2.2], [-h * 0.1, t * 0.68, -t * 0.72, t * 0.42, 2.4], [h * 0.45, t * 0.5, -t * 0.5, t * 0.36, 2.2], [h * 0.86, t * 0.2, -t * 0.22, t * 0.2, 1.8]], belly, { n: 26, gloss: 0.2 });
    k.loft([[-h * 0.66, t * 0.1, -t * 1.02, -t * 0.5, 1.4], [-h * 0.2, t * 0.14, -t * 1.18, -t * 0.6, 1.4], [h * 0.3, t * 0.12, -t * 0.92, -t * 0.5, 1.4], [h * 0.56, t * 0.03, -t * 0.55, -t * 0.4, 1.2]], shade(belly, -0.35), { n: 16 });
    // Ribs, and the furnace light they hold in
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      const x = h * (-0.78 + u * 1.28);
      const y = t * (0.62 + 0.24 * Math.sin(u * PI));
      k.box(h * 0.03, t * 0.1, t * 0.34, eye, { at: [x + h * 0.05, y - t * 0.12, 0], glow: 1.15, r: 0 });
      k.box(h * 0.022 + 1, t * 0.3, t * 0.46, shade(belly, 0.12), { at: [x, y - t * 0.05, 0], r: t * 0.03 });
    }
    // Wing-cases: overlapping plates on each side, opening a little toward the stern
    const n = 5;
    const half = (x: number, f: number): Hull => {
      const u = (x + 0.98) / 1.7;
      const bulge = Math.sqrt(Math.max(0.03, 1 - (u * 1.02 - 0.42) ** 2 / 0.36));
      return [h * x, t * 0.4 * bulge * f, -t * 0.3 * bulge, t * (0.2 + 0.76 * bulge) * f, 1.35];
    };
    for (let i = 0; i < n; i++) {
      const [a, b] = [-0.98 + (i / n) * 1.66, -0.98 + ((i + 1.12) / n) * 1.66];
      k.loft([half(a, 0.95), half(a + (b - a) * 0.5, 1), half(b, 1.05)], i % 2 ? shell : shade(shell, 0.07), { at: [0, 0, t * 0.5], rot: [0, 0.035, 0], mirror: true, n: 22, gloss: 0.5 });
    }
    // A brass strake runs the length of each case, with lit ports above and below it
    k.loft([[-h * 0.95, t * 0.06, -t * 0.05, t * 0.05], [-h * 0.4, t * 0.1, -t * 0.06, t * 0.06], [h * 0.3, t * 0.1, -t * 0.05, t * 0.05], [h * 0.68, t * 0.05, -t * 0.03, t * 0.03]], brass, { at: [0, t * 0.12, t * 0.86], rot: [0, 0.05, 0], mirror: true, gloss: 0.8, n: 10 });
    row(k, Math.round(h / 6), [-h * 0.72, t * 0.34, t * 0.9], [h * 0.4, t * 0.34, t * 0.84], eye, [1.5, 0.9, t * 0.08], 1.3);
    row(k, Math.round(h / 9), [-h * 0.62, -t * 0.34, t * 0.68], [h * 0.36, -t * 0.34, t * 0.62], eye, [2.2, 1, t * 0.08], 1.2);
    // Head: brow plate over a lit gallery, then the horns
    k.loft([[h * 0.56, t * 0.62, -t * 0.34, t * 0.6, 1.6], [h * 0.74, t * 0.56, -t * 0.32, t * 0.5, 1.6], [h * 0.88, t * 0.34, -t * 0.24, t * 0.3, 1.4], [h * 0.94, t * 0.16, -t * 0.14, t * 0.14, 1.2]], shade(shell, -0.22), { n: 22, gloss: 0.4 });
    k.loft([[h * 0.6, t * 0.66, t * 0.34, t * 0.64, 1.4], [h * 0.8, t * 0.56, t * 0.26, t * 0.48, 1.4], [h * 0.93, t * 0.22, t * 0.16, t * 0.26, 1.2]], brass, { n: 20, gloss: 0.7 });
    for (let i = 0; i < 4; i++) k.box(h * 0.02 + 1, t * 0.09, t * 0.05, eye, { at: [h * (0.74 + i * 0.038), t * 0.12, t * (0.55 - i * 0.075)], rot: [0, 0.5, 0], glow: 1.7, r: 0, mirror: true });
    const w = o.horns ?? 1;
    if (w) {
      k.lock([[h * 0.7, -t * 0.02, t * 0.42], [h * (0.9 + w * 0.04), t * 0.02, t * 0.78 * w], [h * (1.06 + w * 0.08), -t * 0.02, t * 0.7 * w], [h * (1.14 + w * 0.12), -t * 0.08, t * 0.3 * w]], t * 0.2, brass, { mirror: true, flat: 0.6, gloss: 0.8, n: 14 });
      for (const [x, z, l] of [[0.98, 0.66, 0.26], [1.08, 0.6, 0.2]] as const) k.lock([[h * x, 0, t * z * w], [h * x + t * 0.06, 0, t * (z - l) * w]], t * 0.1, shade(brass, 0.16), { mirror: true, n: 5 });
    }
    // Spinal gun
    k.tube(t * 0.13, t * 0.11, h * 0.24, shade(brass, -0.45), { at: [h * 1.0, -t * 0.02, 0], rot: [0, 0, -PI / 2], gloss: 0.6, n: 18 });
    k.torus(t * 0.13, t * 0.035, brass, { at: [h * 1.12, -t * 0.02, 0], rot: [0, PI / 2, 0], gloss: 0.8, n: 20 });
    // Conning tower: three eaves, one over another
    const v = o.tower ?? 0.5;
    k.slab([[-h * 0.13, 0], [-h * 0.11, t * v * 1.2], [h * 0.02, t * v * 1.2], [h * 0.09, 0]], t * 0.36, shade(shell, -0.3), { at: [-h * 0.3, t * 0.8, 0], bevel: t * 0.05 });
    for (let i = 0; i < 3; i++) {
      const y = t * (0.86 + v * (0.34 + i * 0.4));
      const s = 1 - i * 0.2;
      k.slab([[-h * 0.15 * s, 0], [-h * 0.12 * s, t * 0.09], [h * 0.05 * s, t * 0.09], [h * 0.12 * s, 0]], t * 0.66 * s, i % 2 ? shell : brass, { at: [-h * 0.31, y, 0], bevel: t * 0.03, gloss: 0.6 });
      k.box(h * 0.13 * s, t * 0.07, t * 0.4 * s, eye, { at: [-h * 0.32, y - t * 0.06, 0], glow: 1.4, r: 0 });
    }
    k.limb([-h * 0.36, t * (0.9 + v), 0], [-h * 0.45, t * (1.3 + v * 1.9), 0], t * 0.045, t * 0.014, brass);
    for (const q of [0.45, 0.75]) k.box(t * 0.03, t * 0.03, t * (0.5 - q * 0.3), brass, { at: [-h * (0.36 + 0.09 * q), t * (0.9 + v + (0.4 + v * 0.9) * q), 0], r: 0 });
    // Fins sweep back like the tips of wings that never quite fold
    k.slab([[-h * 0.42, 0], [-h * 1.14, t * 0.9 * fin], [-h * 0.9, t * 0.98 * fin], [-h * 0.02, 0]], t * 0.07 + 0.8, shade(shell, -0.25), { at: [0, t * 0.1, t * 0.76], rot: [1.2, 0, 0], mirror: true, gloss: 0.4 });
    k.slab([[-h * 0.92, t * 0.6 * fin], [-h * 1.14, t * 0.9 * fin], [-h * 0.9, t * 0.98 * fin], [-h * 0.62, t * 0.62 * fin]], t * 0.08 + 1, brass, { at: [0, t * 0.1, t * 0.76], rot: [1.2, 0, 0], mirror: true, gloss: 0.7 });
    k.slab([[-h * 0.6, 0], [-h * 1.06, -t * 0.78 * fin], [-h * 0.84, -t * 0.82 * fin], [-h * 0.24, 0]], t * 0.07 + 0.8, belly, { at: [0, -t * 0.4, t * 0.36], rot: [-0.55, 0, 0], mirror: true });
    // Engines, gills, light guns
    k.tube(t * 0.36, t * 0.3, h * 0.14, shade(brass, -0.55), { at: [-h * 1.01, t * 0.06, t * 0.36], rot: [0, 0, PI / 2], mirror: true, n: 22 });
    k.torus(t * 0.34, t * 0.05, brass, { at: [-h * 1.08, t * 0.06, t * 0.36], rot: [0, PI / 2, 0], mirror: true, gloss: 0.7, n: 24 });
    for (let i = 0; i < 6; i++) k.slab([[0, 0], [-t * 0.12, -t * 0.3], [-t * 0.05, -t * 0.3], [t * 0.07, 0]], 1.2, shade(belly, -0.4), { at: [-h * 0.66 + i * t * 0.18, t * 0.02, t * 0.86], mirror: true, bare: true });
    for (let i = 0; i < 5; i++) flak(k, -h * 0.12 + i * h * 0.12, t * 0.74, t * 0.72, t / 30);
    o.extra?.(k);
  }));
  const guns = o.guns.map((g) => {
    const m = turret(skin, `${key}`, Math.max(0.6, t / 50), brass, shade(brass, -0.3), eye);
    m.root.position.set(...(g as [number, number, number]));
    root.add(m.root);
    return m;
  });
  const jets = [t * 0.36, -t * 0.36].map((z) => {
    const p = new Plume(h * 0.46, t * 0.5, o.jet ?? VIOLET);
    p.root.position.set(-h * 1.09, t * 0.06, z);
    root.add(p.root);
    return p;
  });
  for (const q of o.tubes ?? [[h * 0.7, -t * 0.3, t * 0.5], [h * 0.7, -t * 0.3, -t * 0.5]] as V3[]) root.add(mark('tube', q[0], q[1], q[2]));
  const heat = glowSprite('#ff5a3a', 1, 1.6);
  const spinal = new THREE.Object3D();
  spinal.position.set(h * 1.12, -t * 0.02, 0);
  spinal.add(heat);
  root.add(spinal);
  return {
    root, skin, spinal, battery: guns,
    pose: (time, s) => {
      jets.forEach((j) => j.set(s.limp ? 0.05 : 0.4 + s.thrust * 0.6, time));
      guns.forEach((g) => g.aim(s.aim, s.lift ?? 0));
      heat.scale.setScalar(s.power * t * (3 + sin(time * 34) * 0.4) + 0.001);
      root.rotation.z = s.limp ? sin(time * 2.2) * 0.07 - 0.08 : 0;
      root.position.y = sin(time * 0.9 + h) * 3;
    },
  };
}

function simple(key: string, build: (k: Kit) => void, pose: (root: THREE.Group, t: number, s: CraftState) => void, jet?: [V3, number, number], guns: V3[] = [], tubes: V3[] = []): Craft3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.add(part(skin, key, build), ...guns.map((g) => mark('gun', ...(g as [number, number, number]))), ...tubes.map((g) => mark('tube', ...(g as [number, number, number]))));
  root.add(body);
  const p = jet && new Plume(jet[1], jet[2], VIOLET);
  if (p) {
    p.root.position.set(...(jet[0] as [number, number, number]));
    body.add(p.root);
  }
  return { root, skin, pose: (t, s) => (p?.set(s.limp ? 0 : 0.5 + s.thrust * 0.5, t), pose(body, t, s)) };
}

export const VESSELS: Partial<Record<EnemyKind, () => Craft3>> = {
  // A wasp: gun pod slung under a hood, scythe wings raked forward
  fighter: () => simple('fighter', (k) => {
    k.loft([[-24, 3.4, -2.4, 3.6, 1.4], [-10, 5.6, -4, 6, 1.5], [6, 5, -4, 6.4, 1.5], [20, 2.8, -2.4, 3.4, 1.3], [31, 0.7, -0.8, 0.8]], SHELL, { gloss: 0.5, n: 18 });
    k.loft([[-4, 2.6, 4, 8.6, 1.2], [5, 3, 4, 9, 1.2], [15, 1.4, 3, 5.6, 1.1]], AMBER, { glow: 1.25, n: 14 });
    k.loft([[-12, 3.4, 4, 9.4, 1.3], [-3, 3.6, 5, 10, 1.3], [1, 3.4, 6, 9.6, 1.3]], shade(SHELL, -0.3), { n: 14, gloss: 0.4 });
    k.slab([[-16, 3], [4, 4], [10, 14], [30, 32], [6, 25], [-10, 17], [-24, 12]], 1.6, shade(SHELL, 0.05), { rot: [PI / 2 - 0.22, 0, 0], mirror: true, gloss: 0.5 });
    k.slab([[10, 14.4], [30, 32], [21, 28.6], [6, 17]], 2.1, BRASS, { rot: [PI / 2 - 0.22, 0, 0], mirror: true, gloss: 0.8 });
    k.slab([[-20, 0], [-32, 13], [-25, 13.6], [-9, 1]], 1.2, BELLY, { at: [0, 4, 2.4], rot: [0.42, 0, 0], mirror: true });
    k.loft([[-10, 1.6, -8, -4.4], [8, 1.8, -8.4, -4.4], [16, 1, -7, -5]], BELLY, { n: 10 });
    k.tube(0.8, 0.6, 18, BRASS, { at: [20, -6.4, 0], rot: [0, 0, -PI / 2], n: 8 });
    for (const z of [9, 15]) k.tube(0.7, 0.5, 12, BRASS, { at: [12, -2 - z * 0.14, z], rot: [0, 0, -PI / 2], mirror: true, n: 6 });
    k.tube(3, 2.4, 6, shade(BRASS, -0.5), { at: [-25, 0.4, 0], rot: [0, 0, PI / 2], n: 16 });
  }, () => {}, [[-27, 0.4, 0], 34, 10], [[29, -6.4, 0]]),
  // Torpedo boat: a barrel of a hull with a fish under each arm
  bomber: () => simple('bomber', (k) => {
    k.loft([[-38, 7, -6, 7, 1.7], [-24, 12, -9, 11, 1.8], [4, 12.4, -9, 11.6, 1.8], [24, 8, -7, 8, 1.6], [38, 2.4, -2.6, 2.6, 1.3]], SHELL, { gloss: 0.4, n: 22 });
    for (const x of [-22, -8, 6]) k.loft([[x, 13, -4, 12.2, 1.8], [x + 5, 13, -4, 12.4, 1.8]], shade(SHELL, 0.1), { n: 22, gloss: 0.5 });
    k.loft([[-30, 4, -4, 4], [18, 4.4, -4.4, 4.4], [30, 3, -3, 3], [36, 0.6, -0.6, 0.6]], '#b9b2a4', { at: [6, -7, 17], mirror: true, gloss: 0.7, n: 16 });
    k.loft([[20, 4.7, -4.7, 4.7], [23, 4.5, -4.5, 4.5]], '#c04a4a', { at: [6, -7, 17], mirror: true, n: 16 });
    for (const x of [-14, 12]) k.box(4, 5, 5, BELLY, { at: [x, -2, 14], mirror: true });
    k.slab([[-9, 0], [-7, 7], [5, 7], [12, 0]], 9, shade(SHELL, -0.3), { at: [-6, 11, 0], bevel: 1.4 });
    k.box(2, 2, 9.6, AMBER, { at: [2.6, 14.4, 0], rot: [0, 0, 0.7], glow: 1.5, r: 0 });
    k.slab([[-34, 6], [-6, 12], [-30, 37], [-44, 35]], 1.8, BELLY, { rot: [PI / 2 - 0.12, 0, 0], mirror: true });
    k.slab([[-34, 28], [-30, 37], [-44, 35], [-42, 29]], 2.4, BRASS, { rot: [PI / 2 - 0.12, 0, 0], mirror: true, gloss: 0.7 });
    k.tube(5.4, 4.6, 7, shade(BRASS, -0.5), { at: [-39, 0.4, 0], rot: [0, 0, PI / 2], n: 18 });
    k.tube(0.8, 0.6, 14, BRASS, { at: [38, -3, 2.4], rot: [0, 0, -PI / 2], mirror: true, n: 8 });
  }, () => {}, [[-42, 0.4, 0], 30, 14], [[45, -3, 2.4]], [[42, -7, 17], [42, -7, -17]]),
  destroyer: () => warship('destroyer', 100, 25, { guns: [[6, 23, 0], [36, 20, 0]] }),
  carrier: () => warship('carrier', 126, 36, {
    guns: [], tower: 0.42, extra: (k) => {
      // Hangar decks slung out on both sides, lit from within
      k.loft([[-84, 11, -13, 3, 4], [70, 11, -13, 3, 4], [84, 8, -10, 2, 3]], BELLY, { at: [0, -9, 43], mirror: true, n: 20 });
      k.loft([[-86, 11.8, -1.4, 1.4, 5], [72, 11.8, -1.4, 1.4, 5], [87, 8, -1.2, 1.2, 4]], BRASS, { at: [0, -5, 43], mirror: true, gloss: 0.7, n: 20 });
      for (let i = 0; i < 6; i++) k.box(15, 5.6, 0.8, AMBER, { at: [-66 + i * 24, -14.6, 54.2], glow: 1.15, r: 0, mirror: true }).box(2.4, 10, 2, shade(BELLY, 0.1), { at: [-54 + i * 24, -14, 54], r: 0.3, mirror: true });
      for (let i = 0; i < 3; i++) k.box(7, 6, 26, shade(BELLY, -0.2), { at: [-50 + i * 48, -8, 28], mirror: true });
      row(k, 12, [-80, -3, 54.6], [70, -3, 54.6], '#ff7a5a', [1.4, 0.8, 0.6], 1.6);
    },
  }),
  mine: () => simple('mine', (k) => {
    k.ball(15, 15, 15, BELLY, { gloss: 0.5 });
    k.torus(15.4, 1.4, AMBER, { rot: [PI / 2, 0, 0], glow: 1.8 });
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]] as const) k.limb([x * 13, y * 13, z * 13], [x * 24, y * 24, z * 24], 2.4, 1.4, BRASS);
  }, (b, t, s) => { b.rotation.set(t * 0.7, t * 0.9, 0); b.scale.setScalar(1 + s.power * (0.12 + sin(t * 40) * 0.1)); }),
  platform: () => simple('platform', (k) => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; k.limb([0, 0, 0], [cos(a) * 44, -6, sin(a) * 44], 7, 5, BELLY); k.ball(9, 9, 9, SHELL, { at: [cos(a) * 46, -6, sin(a) * 46], gloss: 0.4 }); k.ball(4, 4, 4, VIOLET, { at: [cos(a) * 46, -15, sin(a) * 46], glow: 2, n: 10 }); }
    k.lathe([[0, -14], [26, -8], [30, 0], [20, 12], [0, 16]], SHELL, { gloss: 0.4 });
    k.torus(28, 3, BRASS, { rot: [PI / 2, 0, 0], gloss: 0.8 });
    k.box(36, 7, 6, BRASS, { at: [24, 14, 6], mirror: true, gloss: 0.6 });
    k.ball(6, 5, 6, AMBER, { at: [8, 16, 0], glow: 2.2, n: 12 });
  }, (b, _t, s) => { b.rotation.y = -s.aim; }, undefined, [[42, 14, 6], [42, 14, -6]]),
  turret: () => simple('battery', (k) => {
    k.lathe([[26, -10], [24, 4], [18, 8], [0, 9]], BELLY);
    k.slab([[-17, 0], [-14, 15], [6, 16], [20, 6], [20, 0]], 30, BRASS, { at: [0, 8, 0], bevel: 3, gloss: 0.6 });
    for (const z of [-7, 7]) k.tube(3.4, 2.8, 42, shade(BRASS, -0.35), { at: [36, 16, z], rot: [0, 0, -PI / 2], gloss: 0.6 }).tube(4, 4, 5, SHELL, { at: [56, 16, z], rot: [0, 0, -PI / 2] });
    k.ball(4, 4, 4, AMBER, { at: [8, 24, 0], glow: 2.4, n: 12 });
  }, (b, _t, s) => { b.rotation.y = -s.aim; }, undefined, [[59, 16, 7], [59, 16, -7]]),
  spore: () => simple('spore', (k) => {
    k.lathe([[0, 20], [11, 18], [19, 9], [20, 0], [13, -3], [0, 0]].reverse() as [number, number][], '#a07aff', { gloss: 0.8 });
    for (const [x, z] of [[9, 8], [-8, 9], [2, -11], [-3, 14]] as const) k.ball(2.6, 2.6, 2.6, '#ffd0ff', { at: [x, 13, z], glow: 1.9, n: 8 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; k.lock([[cos(a) * 9, -2, sin(a) * 9], [cos(a) * 13 - 9, -14, sin(a) * 13], [cos(a) * 9 - 24, -22, sin(a) * 9]], 2.6, '#ff9ae0'); }
  }, (b, t) => { b.position.y = sin(t * 3) * 6; b.scale.set(1 + sin(t * 6) * 0.08, 1 - sin(t * 6) * 0.1, 1 + sin(t * 6) * 0.08); }),
  picket: () => warship('picket', 146, 36, { guns: [[0, 33, 0], [36, 30, 0], [70, 25, 0]], tower: 0.75, horns: 1.1 }),
  // A hunter: long, low, no tower, and a grin full of torpedo tubes.
  mirage: () => warship('mirage', 142, 34, {
    shell: '#2f6a72', belly: '#143440', brass: '#a8f0d0', eye: '#8affd0', jet: '#6affe0', guns: [], tubes: [0, 1, 2, 3].flatMap((i) => [-1, 1].map((q): V3 => [116 - i * 9, -8 - i * 2, q * (14 + i * 4)])), tower: 0.22, fins: 1.7, horns: 0.6, extra: (k) => {
      for (let i = 0; i < 4; i++) k.tube(6, 6, 18, '#0a1c24', { at: [104 - i * 9, -8 - i * 2, 14 + i * 4], rot: [0, 0, -PI / 2], mirror: true }).ball(3.4, 3.4, 3.4, '#ff8a5a', { at: [114 - i * 9, -8 - i * 2, 14 + i * 4], glow: 2, mirror: true, n: 8 });
      k.lock([[-20, 30, 0], [-70, 66, 0], [-150, 78, 0]], 9, '#2f6a72', { flat: 0.3 });
      k.ball(9, 7, 9, '#8affd0', { at: [70, 22, 0], glow: 2.2, n: 14 });
    },
  }),
  carrion: () => warship('carrion', 236, 66, {
    shell: '#5e2431', guns: [[122, 46, 0], [76, 60, 0], [16, 72, 0]], tower: 0.8, fins: 1, horns: 1.25, extra: (k) => {
      // A dreadnought that eats: ribs, a row of teeth under the beak, and one great eye
      for (let i = 0; i < 7; i++) k.lock([[-150 + i * 42, -10, 56], [-140 + i * 42, -44, 52], [-120 + i * 42, -70, 22]], 7, '#2f2850', { mirror: true });
      for (let i = 0; i < 6; i++) k.tube(5.5 - i * 0.5, 0, 22, '#f0e6cc', { at: [150 + i * 20, -34 + i * 3, 30 - i * 4], rot: [PI, 0, 0], mirror: true, n: 6 });
      k.ball(22, 22, 13, '#241838', { at: [66, 16, 60], mirror: true });
      k.ball(12, 12, 9, '#ffc93a', { at: [68, 17, 67], glow: 2.4, mirror: true });
      // Fighting decks stepped up the back, each edged with lamps
      for (const [x, y, w, d] of [[46, 52, 96, 40], [20, 64, 62, 30]] as const) { k.box(w, 13, d, shade('#5e2431', -0.2), { at: [x, y, 0], r: 3, gloss: 0.3 }); k.box(w + 3, 2.4, d + 3, BRASS, { at: [x, y + 6.6, 0], r: 0.8, gloss: 0.7 }); row(k, Math.round(w / 7), [x - w * 0.45, y + 1, d / 2 + 0.3], [x + w * 0.45, y + 1, d / 2 + 0.3], AMBER, [2, 1.3, 0.6], 1.4); }
      for (let i = 0; i < 9; i++) flak(k, -120 + i * 24, 40, 56, 1.5);
    },
  }),
  noctuary: () => warship('noctuary', 210, 52, {
    shell: '#3c4f88', belly: '#23264e', brass: '#d8e0f4', eye: '#ff4a58', jet: '#4affc8', guns: [[10, 47, 0], [54, 43, 0], [96, 36, 0]], tower: 1, fins: 2, horns: 0.8, extra: (k) => {
      k.loft([[-60, 53.5, -5, 3, 1.2], [40, 53.5, -5, 3, 1.2], [140, 34, -5, 3, 1.2]], '#d8e0f4', { gloss: 0.8 });
      k.slab([[-60, 0], [-150, 84], [-118, 84], [10, 0]], 5, '#2c3668', { at: [-40, 40, 0] });
      k.lock([[150, 0, 0], [220, -2, 0], [306, 0, 0]], 13, '#ffffff', { gloss: 1 });
    },
  }),
  leviathan,
  lantern: () => {
    const skin = new Skin();
    const root = new THREE.Group();
    const cage = part(skin, 'lanterncage', (k) => {
      for (const a of [0, PI / 3, (PI * 2) / 3]) k.torus(62, 5, '#5a5488', { rot: [0, a, 0], gloss: 0.6, n: 48 });
      k.torus(66, 6, '#e8c060', { rot: [PI / 2, 0, 0], gloss: 0.9, n: 48 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.lock([[cos(a) * 66, 0, sin(a) * 66], [cos(a + 0.12) * 92, 0, sin(a + 0.12) * 92], [cos(a + 0.3) * 116, 0, sin(a + 0.3) * 116]], 9, '#e8c060', { gloss: 0.8, flat: 0.5 }); }
    });
    const heart = part(skin, 'lanternheart', (k) => {
      k.ball(36, 36, 36, '#ffdf90', { glow: 1.5 });
      k.ball(15, 15, 6, '#ffffff', { at: [33, 0, 0], rot: [0, PI / 2, 0], glow: 3 });
      k.torus(20, 3, '#8a5a2a', { at: [32, 0, 0], rot: [0, PI / 2, 0] });
    });
    const halo = glowSprite('#ffcf6a', 330, 0.9);
    root.add(cage, heart, halo);
    return { root, skin, pose: (t, s) => { cage.rotation.y = t * (0.5 + s.power * 5); cage.rotation.x = sin(t * 0.7) * 0.2; heart.rotation.y = -s.aim; halo.scale.setScalar(300 + sin(t * 3) * 30 + s.power * 160); } };
  },
};


/** An asteroid; `crystal` grows a crown of glass on it. */
export function rock(seed: number, r: number, crystal = false, o: Parameters<typeof asteroid>[2] = {}): THREE.Group {
  const g = new THREE.Group();
  g.add(asteroid(seed, r, o));
  if (crystal) {
    g.add(part(new Skin(), `crystal:${seed}:${r}`, (k) => {
      const d = dice(seed + 3);
      for (let i = 0; i < 9; i++) { const [a, l] = [d() * PI * 2, r * (0.6 + d() * 0.8)]; k.tube(r * 0.15, 0, l, d() < 0.5 ? '#9ff0ff' : '#ffb0f0', { at: [cos(a) * r * 0.6, r * 0.6, sin(a) * r * 0.6], rot: [sin(a) * 0.8, 0, -cos(a) * 0.8], n: 6, gloss: 1 }); }
    }));
  }
  return g;
}
