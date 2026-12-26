import * as THREE from 'three';
import type { EnemyKind } from '../../sim/types.ts';
import { asteroid } from './stone.ts';
import { Kit, Plume, Skin, dice, glowSprite, mark, marks, part, shade, type V3 } from './toon.ts';
import { SHIP } from '../../sim/data.ts';

const { PI, sin, cos } = Math;

/** Anything that flies. `pose` is called every frame. */
export interface Craft3 {
  root: THREE.Group;
  skin: Skin;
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
    if (!z) g.add(mark('gun', 29, 0, 0));
    top.add(g);
    return g;
  });
  top.scale.setScalar(s);
  root.add(top);
  return { root, aim: (a, up = 0) => { top.rotation.y = -a; guns.forEach((g, i) => (g.rotation.z = up * (1 - i * 0.08))); } };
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
    // The loom frame: two swept pylons with threads strung between them
    k.slab([[-6, 0], [-32, 34], [-34, 41], [-20, 41], [-14, 32], [22, 0]], 3.6, IVORY, { at: [12, 21, 10], rot: [-0.1, 0, 0], bevel: 1.1, gloss: 0.3, mirror: true });
    k.slab([[2, 0], [-20, 30], [-16, 30], [12, 0]], 4.4, NAVY, { at: [12, 21.4, 10], rot: [-0.1, 0, 0], bevel: 0.5, mirror: true });
    for (let i = 0; i < 7; i++) k.limb([24 - i * 4, 22.4, 0], [2 - i * 2.6, 50 + i * 1.1, 0], 0.32, 0.32, i % 3 ? WATER : '#ffd48a', { glow: 1.3 });
    for (const [x, y] of [[15.5, 30], [6, 41]] as const) k.box(2.2, 1.4, 22 - (y - 30) * 0.2, GOLD, { at: [x, y, 0], rot: [0, 0, 0.7], gloss: 0.7, r: 0.4 });
    // The bridge, slung across the top like a shuttle
    k.loft([[-30, 2.6, 57, 61, 2], [-22, 9.6, 55, 63, 2.4], [-8, 11.4, 54.6, 62.8, 2.6], [2, 9.4, 55, 60.6, 2.4], [9, 4.6, 55.8, 58, 2]], IVORY, { gloss: 0.35, n: 26 });
    k.loft([[-9, 11.8, 57.6, 60, 2.6], [2.2, 9.8, 57.4, 59.4, 2.4], [8, 5.6, 57, 58.4, 2]], '#ffd48a', { glow: 1.25, n: 26 });
    for (let i = 0; i < 5; i++) k.limb([4.6 - Math.abs(i - 2) * 1.6, 56.6, -8 + i * 4], [2.6 - Math.abs(i - 2) * 1.6, 60.6, -8 + i * 4], 0.36, 0.36, IVORY, { bare: true });
    k.slab([[-24, 0], [-40, 11], [-34, 12], [-10, 0]], 1.2, RED, { at: [0, 61.6, 0], bevel: 0.4 });
    k.limb([-26, 60, 8], [-58, 70, 11], 0.6, 0.2, STEEL, { mirror: true });
    k.ball(0.8, 0.8, 0.8, '#ff6a5a', { at: [-58, 70, 11], glow: 2, n: 8, mirror: true });
    // Forward deckhouse under the frame, and the missile deck behind it: low, with its cells let into the roof
    k.slab([[-8, 0], [-6, 7], [6, 7], [14, 0]], 12, shade(IVORY, 0.08), { at: [14, 21, 0], bevel: 1.2, gloss: 0.25 });
    k.box(1, 1.3, 9.4, '#ffd48a', { at: [24.4, 24.8, 0], rot: [0, 0, 0.85], glow: 1.15, r: 0 });
    k.slab([[-26, 0], [-22, 7], [12, 7], [16, 0]], 15, IVORY, { at: [-20, 21, 0], bevel: 1.3 });
    for (let i = 0; i < 7; i++) for (const z of [-4, 0, 4]) k.box(2.6, 0.7, 2.6, i % 2 ? '#140c26' : shade(IVORY, -0.35), { at: [-38 + i * 4.2, 28.3, z], r: 0.3 });
    row(k, 6, [-38, 24.6, 7.7], [-14, 24.6, 7.7], LAMP, [1, 0.8, 0.3], 1.3);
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
  charge.position.set(106, 4.4, 0);
  const web = glowSprite('#8fe6ff', 1, 1.1);
  web.position.set(-80, 1, 0);
  root.add(main.root, ...small.map((p) => p.root), charge, web);
  let [was, turned] = [0, 0];
  return {
    root, skin,
    pose: (t, s) => {
      const loom = s.loom ?? 0;
      main.set(s.limp ? 0 : 0.3 + s.thrust * 0.8, t);
      small.forEach((p) => p.set(s.limp ? 0 : 0.25 + s.thrust * 0.8, t));
      // The rings gather speed, so their angle is added up rather than worked out from the clock.
      turned += Math.min(0.2, Math.max(0, t - was)) * (s.limp ? 0 : 0.22 + s.power * 2 + loom * 9);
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

/** Earth's old navy, the one that went to Saturn: slate spindles with a white band, all engine and gun. */
export function earthship(kind: 'cruiser' | 'escort'): Craft3 {
  const skin = new Skin(kind === 'cruiser' ? 8 : 6);
  skin.width.value = 0.00105;
  const root = new THREE.Group();
  const [HULL, DARK, BAND] = ['#76818f', '#3a4252', '#d8d8d2'];
  const big = kind === 'cruiser';
  root.add(part(skin, `earth:${kind}`, (k) => {
    if (big) {
      k.loft([[-92, 7, -6, 8, 1.8], [-70, 11, -9, 11, 2.2], [-10, 12, -9, 11, 2.4], [40, 10, -7, 10, 2.2], [78, 6, -4, 8, 1.8], [104, 1.4, 0, 4, 1.4]], HULL, { gloss: 0.3, n: 24 });
      k.loft([[-86, 7, -15, -6, 1.6], [-30, 9, -19, -6, 1.8], [40, 7, -14, -5, 1.6], [84, 2, -7, -2, 1.4]], DARK, { n: 22 });
      k.loft([[26, 11.2, -6.8, 10.9, 2.3], [36, 10.8, -6.6, 10.7, 2.3]], BAND, { n: 24 });
      k.loft([[42, 10.4, -6.4, 10.3, 2.2], [45, 10.2, -6.2, 10.1, 2.2]], BAND, { n: 24 });
      // Engines carried out on booms
      k.loft([[-104, 5, -5, 5], [-86, 6.6, -6.6, 6.6], [-46, 5, -5, 5], [-30, 1.4, -1.4, 1.4]], shade(HULL, -0.12), { at: [0, 0, 21], mirror: true, n: 18, gloss: 0.3 });
      k.slab([[-88, 0], [-82, 14], [-58, 14], [-48, 0]], 2.2, DARK, { at: [0, 1, 8], rot: [PI / 2, 0, 0], mirror: true });
      k.slab([[-24, 0], [-20, 9], [8, 9], [18, 0]], 12, HULL, { at: [-22, 10, 0], bevel: 1.2 });
      k.slab([[-9, 0], [-10, 13], [4, 13], [9, 0]], 8, shade(HULL, 0.14), { at: [-22, 18, 0], bevel: 1.1 });
      k.box(1, 1.5, 7.4, '#ffd48a', { at: [-15.6, 28, 0], rot: [0, 0, 0.36], glow: 1.4, r: 0 });
      k.box(2, 1.6, 17, DARK, { at: [-25, 33, 0], r: 0.5 });
      k.limb([-27, 31, 0], [-37, 54, 0], 0.7, 0.3, DARK);
      for (const [t, w] of [[0.4, 12], [0.7, 7]] as const) k.box(0.6, 0.6, w, DARK, { at: [-27 - 10 * t, 31 + 23 * t, 0], r: 0 });
      k.slab([[-60, 0], [-84, 21], [-72, 22], [-40, 0]], 1.8, DARK, { at: [0, 9, 0] });
      for (let i = 0; i < 4; i++) flak(k, -42 + i * 11, 10.6, 8.4, 0.8);
      row(k, 15, [-64, 3, 11.4], [22, 3, 11.8], LAMP, [1, 0.8, 0.5], 1.3);
      for (let i = 0; i < 3; i++) k.tube(1.6, 1.6, 0.8, '#140c26', { at: [58 + i * 6, 2, 8.6 - i * 0.8], rot: [PI / 2, 0, 0], bare: true, mirror: true, n: 10 });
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
  const jets = (big ? [[-105, 0, 21, 52, 14], [-105, 0, -21, 52, 14], [-92, 1, 0, 40, 12]] : [[-62, -2, 11, 30, 8], [-62, -2, -11, 30, 8]]).map(([x, y, z, l, w]) => {
    const p = new Plume(l!, w!, '#ff9a4a');
    p.root.position.set(x!, y!, z!);
    root.add(p.root);
    return p;
  });
  return {
    root, skin,
    pose: (t, s) => {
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
    // Shoulder patches where new plate was welded over old holes
    for (const [x, y, w, h, c] of [[-34, 3, 17, 7, PALE], [-12, 7, 10, 5, RUST], [12, 2, 14, 6, IRONY], [30, 6, 9, 5, PALE], [-54, 5, 11, 6, RUST]] as const) {
      k.box(w, h, 1.4, c, { at: [x, y, 15.2 - Math.abs(x + 6) * 0.045], rot: [0, x > 0 ? 0.08 : -0.03, 0], r: 0.4 });
      for (const q of [-1, 1]) k.box(0.7, 0.7, 0.6, IRONY, { at: [x + q * w * 0.4, y + h * 0.3, 16.1 - Math.abs(x + 6) * 0.045], r: 0, bare: true });
    }
    for (const [x, y, w, h, c] of [[20, 3, 18, 7, RUST], [-22, 5, 14, 6, IRONY], [-46, 3, 12, 6, PALE]] as const) k.box(w, h, 1.4, c, { at: [x, y, -15.2 + Math.abs(x + 6) * 0.045], r: 0.4 });
    // Folded wings: sponsons with a blue leading edge
    k.slab([[-44, 0], [-60, 26], [-36, 29], [26, 6], [32, 0]], 4, INK, { at: [0, -1, 13], rot: [PI / 2 + 0.16, 0, 0], mirror: true, bevel: 1 });
    k.slab([[-57, 23], [-60, 27], [-36, 30], [27, 7], [30, 3]], 2, BLUE, { at: [0, -0.4, 13.4], rot: [PI / 2 + 0.16, 0, 0], mirror: true });
    for (const x of [-34, -20, -6]) k.tube(1.6, 1.6, 9, IRONY, { at: [x, -4.6, 32 - (x + 34) * 0.36], rot: [0, 0, -PI / 2], mirror: true, n: 10 });
    // The tail: one long boom, notched at the end, with the engines clustered at its root
    k.slab([[-70, -3], [-150, 3], [-158, 8], [-146, 9], [-152, 13], [-70, 9]], 5, INK, { at: [0, 0, 0], bevel: 1.2, gloss: 0.4 });
    k.slab([[-96, 6.4], [-150, 10], [-152, 13], [-90, 10]], 5.8, BLUE, { at: [0, 0, 0], bevel: 0.6, gloss: 0.5 });
    k.slab([[-98, 0], [-138, 15], [-128, 17], [-80, 2]], 1.8, PALE, { at: [0, 4, 2], rot: [1.15, 0, 0], mirror: true });
    for (const [y, z] of [[-6, 10], [6, 8]] as const) {
      k.tube(5.4, 6.4, 17, IRONY, { at: [-84, y, z], rot: [0, 0, PI / 2], mirror: true, n: 20, gloss: 0.5 });
      k.torus(5.6, 0.9, RUST, { at: [-93, y, z], rot: [0, PI / 2, 0], mirror: true });
    }
    // Deckhouse, a low bridge like a brow, and masts at all angles
    k.slab([[-34, 0], [-30, 8], [16, 8], [26, 0]], 17, IRONY, { at: [-8, 13, 0], bevel: 1.4 });
    k.slab([[-13, 0], [-12, 12], [6, 12], [13, 4], [12, 0]], 11, PALE, { at: [-8, 20, 2], bevel: 1.4, gloss: 0.25 });
    k.slab([[-14, 0], [-15, 4], [8, 4], [12, 0]], 14, INK, { at: [-8, 31, 2], bevel: 0.8 });
    k.box(1, 2.6, 10, '#ffd48a', { at: [3.4, 28.4, 2], rot: [0, 0, 0.7], glow: 1.5, r: 0 });
    k.box(9, 1.6, 0.6, '#ffd48a', { at: [-9, 28, 8.6], glow: 1.3, r: 0 });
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
    for (let i = 0; i < 4; i++) k.tube(1.6, 1.6, 0.8, '#140c26', { at: [44 + i * 6, -4, 10.6 - i * 1.1], rot: [PI / 2, 0, 0], bare: true, mirror: true, n: 10 });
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
    root, skin,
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
    k.loft([[-24, 4.5, -4, 4], [-8, 7, -5, 6], [12, 5, -4, 5], [38, 0.8, -1.6, 0.4]], IVORY, { gloss: 0.4, n: 14 });
    k.ball(11, 5.5, 4.2, '#5fb8e8', { at: [6, 4.5, 0], gloss: 1 });
    k.slab([[-22, 4], [10, 5], [-10, 36], [-24, 38]], 1.8, color, { rot: [PI / 2, 0, 0], at: [0, 0, 0], mirror: true });
    k.slab([[-25, 0], [-34, 17], [-24, 17], [-10, 2]], 1.6, color, { at: [0, 3, 5], rot: [0.35, 0, 0], mirror: true });
    k.tube(1.1, 0.8, 25, STEEL, { at: [2, -2, 21], rot: [0, 0, -PI / 2], mirror: true, n: 8 });
    k.tube(4.4, 3.6, 8, shade(STEEL, -0.4), { at: [-26, 0, 4.5], rot: [0, 0, PI / 2], mirror: true, n: 12 });
    k.box(14, 0.8, 3, IVORY, { at: [-12, 1.2, 24], mirror: true });
  }));
  const jets = [4.5, -4.5].map((z) => {
    const p = new Plume(34, 10, '#4ab4ff');
    p.root.position.set(-30, 0, z);
    root.add(p.root);
    return p;
  });
  for (const z of [-21, 21]) root.add(mark('gun', 15, -2, z));
  root.add(mark('tube', 18, -6, 0));
  return { root, skin, pose: (t, s) => jets.forEach((j) => j.set(0.35 + s.thrust * 0.9, t)) };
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
  heat.position.set(h * 1.15, -t * 0.02, 0);
  root.add(heat);
  return {
    root, skin,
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
  leviathan: () => {
    const skin = new Skin();
    const root = new THREE.Group();
    const [hide, frill, light] = ['#2c2a66', '#221c54', '#ff9af0'];
    root.add(part(skin, 'leviathan', (k) => {
      // Something very old: a long skull, a throat of pleats, eyes far too small for the size of it
      k.loft([[-100, 17, -14, 16, 1.7], [-56, 44, -28, 33, 1.9], [0, 60, -33, 40, 2], [52, 54, -27, 36, 2], [100, 38, -13, 27, 1.9], [150, 25, -4, 17, 1.8], [196, 11, 0, 9, 1.6]], hide, { gloss: 0.35, n: 40 });
      k.loft([[-84, 14, -30, -8, 1.8], [-20, 42, -48, -10, 2], [50, 43, -42, -8, 2], [110, 29, -27, -5, 1.9], [160, 18, -14, -3, 1.7], [188, 8, -8, -2, 1.5]], '#8f86c8', { n: 32 });
      for (let i = -4; i <= 4; i++) { const z = i * 8.4; const w = Math.abs(i); k.limb([-24, -46 + w * 2.6, z], [70, -40 + w * 2.8, z], 0.9, 0.9, '#4a4488'); k.limb([70, -40 + w * 2.8, z], [150 - w * 5, -17 + w * 1.7, z * 0.46], 0.9, 0.5, '#4a4488'); }
      // The line of the mouth, lit from inside where it sings
      for (const z of [-1, 1]) for (const [p, q] of [[[62, -9, 51], [104, -6, 36]], [[104, -6, 36], [152, -2.6, 24]], [[152, -2.6, 24], [194, 2, 9.4]]] as const) k.limb([p[0], p[1], p[2] * z], [q[0], q[1], q[2] * z], 1.5, 1.2, light, { glow: 1.6 });
      for (const [x, y, z, r] of [[78, 5, 47.6, 3.6], [90, 8, 42.4, 2.4], [68, 1.5, 51, 2]] as const) { k.ball(r * 1.9, r * 1.3, r, '#0c0a24', { at: [x, y, z], mirror: true }); k.ball(r, r * 0.7, r * 0.7, '#fff0d0', { at: [x + 0.8, y, z + r * 0.8], mirror: true, glow: 1.9, n: 10 }); }
      // Ridge plates down the spine, scars, and the lights it talks with
      for (let i = 0; i < 9; i++) { const x = 84 - i * 20; k.slab([[-9, 0], [-17, 13 - Math.abs(i - 3) * 1.4], [-11, 13 - Math.abs(i - 3) * 1.4], [9, 0]], 5, frill, { at: [x, 28 + 10 * Math.max(0, 1 - Math.abs(x - 8) / 100), 0], bevel: 1.2 }); }
      for (const z of [-1, 1]) for (const [y0, w] of [[24, 0.86], [9, 1.02]] as const) for (let i = 0; i < 15; i++) {
        const x = 66 - i * 10.4; const g = 61 * Math.sqrt(Math.max(0.04, 1 - ((x - 8) / 124) ** 2));
        k.ball(2.5 - (i % 3) * 0.6, 1.5, 1.6, i % 4 ? '#8fe6ff' : light, { at: [x, y0 - Math.abs(i - 6) * 0.9, z * g * w * (y0 > 20 ? 0.86 : 0.97)], glow: 1.7, n: 8 });
      }
    }));
    const wings = [1, -1].map((z) => {
      const g = new THREE.Group();
      g.position.set(10, 6, z * 58);
      g.add(part(skin, `levwing${z}`, (k) => {
        const turn = (z * PI) / 2;
        k.slab([[58, 0], [40, 44], [4, 104], [-62, 176], [-46, 112], [-62, 74], [-50, 38], [-64, 0]], 4, frill, { rot: [turn, 0, 0], bevel: 1.6 });
        for (let i = 1; i < 6; i++) k.ball(2, 1.2, 2, i % 2 ? light : '#8fe6ff', { at: [36 - i * 14, 4, z * i * 25], glow: 1.6, n: 8 });
        for (const [x, l] of [[30, 58], [-6, 112], [-40, 150]] as const) k.lock([[x * 0.4 + 14, 3, 0], [x * 0.7 + 8, 5, z * l * 0.5], [x, 3, z * l]], 4, hide);
      }));
      root.add(g);
      return g;
    });
    const tails = Array.from({ length: 7 }, (_, i) => {
      const joints: THREE.Group[] = [];
      let at: THREE.Object3D = root;
      for (let j = 0; j < 6; j++) {
        const g = new THREE.Group();
        g.position.set(j ? -27 : -92, j ? 0 : -4 + (i % 2) * 14, j ? 0 : (i - 3) * 8);
        g.add(part(skin, `levtail${i % 2}${j}`, (k) => k.limb([0, 0, 0], [-27, 0, 0], 6 - j * 0.95, 5 - j * 0.95, hide, { gloss: 0.4 }).ball(1.7, 1.7, 1.7, i % 2 ? light : '#8fe6ff', { at: [-27, 0, 0], glow: 1.6, n: 8 })));
        at.add(g);
        joints.push(g);
        at = g;
      }
      return joints;
    });
    return {
      root, skin,
      pose: (t, s) => {
        const beat = sin(t * (s.power ? 5 : 2));
        wings.forEach((g, i) => (g.rotation.x = (i ? -1 : 1) * (beat * 0.36 - 0.1 - s.power * 0.4)));
        tails.forEach((js, i) => js.forEach((g, j) => g.rotation.set(0, sin(t * 2.4 - j * 0.6 + i) * 0.17 + (j ? 0 : (i - 3) * 0.06), cos(t * 1.9 - j * 0.5 + i * 2) * 0.13)));
        root.position.y = sin(t * 1.2) * 10;
        root.rotation.z = s.limp ? -0.25 : beat * 0.04;
      },
    };
  },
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
export function wreck(seed: number): THREE.Group {
  const g = new THREE.Group();
  const s = new Skin(8);
  const a = part(s, 'wreckA', (k) => {
    k.loft([[-110, 14, -14, 12], [-40, 24, -20, 18, 2], [30, 24, -20, 18, 2]], '#7d8098');
    k.slab([[-20, 0], [-14, 20], [10, 18], [18, 0]], 16, '#8f92aa', { at: [-30, 16, 0] });
    for (let i = 0; i < 6; i++) k.limb([28, -10 + i * 5, -18 + i * 7], [46 + (i % 3) * 9, -12 + i * 5, -18 + i * 7], 1.8, 1, '#4a4a62');
    // The torn end: decks and frames showing, a few of them still hot
    for (let i = 0; i < 4; i++) k.box(26, 1.4, 38 - i * 4, '#3a3f54', { at: [34 + (i % 2) * 7, -12 + i * 7, 0], rot: [0.05 * i, 0.1 * i, 0.06], r: 0.3 });
    for (let i = 0; i < 5; i++) k.limb([30, -14, -16 + i * 8], [34 + (i % 3) * 5, 14, -14 + i * 7], 1, 0.7, '#4a4a62');
    k.ball(1.6, 1.6, 1.6, '#ff6a4a', { at: [36, -4, 8], glow: 1.8 }).ball(1.2, 1.2, 1.2, '#ffb45a', { at: [38, 6, -7], glow: 1.8 });
    k.box(9, 25, 48.6, '#c4c6c8', { at: [-4, 1, 0], r: 8 });
    for (let i = 0; i < 5; i++) k.box(1.4, 1, 0.6, '#1a1c28', { at: [-80 + i * 12, 4, 20.6 - (4 - i) * 1.4], r: 0, bare: true });
  });
  const b = part(s, 'wreckB', (k) => k.loft([[0, 22, -18, 16, 2], [50, 14, -12, 12], [90, 4, -4, 5]], '#7d8098'));
  a.rotation.set(0.3, seed, 0.12);
  b.position.set(cos(-seed) * 78, -14, sin(-seed) * 78);
  b.rotation.set(-0.4, seed + 0.4, -0.2);
  g.add(a, b);
  return g;
}
