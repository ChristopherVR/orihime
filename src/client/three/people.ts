import * as THREE from 'three';
import type { GunKind, WeaponKind } from '../../sim/items.ts';
import type { CastId } from '../../story/cast.ts';
import { castOf } from '../../story/cast.ts';
import { faceMask, faceTexture, head, type HeadLook, type Mood } from './heads.ts';
import { Kit, Skin, glowSprite, part, shade, cel, warm, mark, marks } from './toon.ts';

export type { Feel, Mood } from './heads.ts';
const { PI, sin, cos, abs, max, min } = Math;

export type Outfit = 'uniform' | 'plate' | 'coat' | 'void' | 'regency' | 'hollow';
export type Arm = WeaponKind | 'rifle' | 'lance' | 'shield' | 'twin' | 'none';
export type Anim =
  | 'idle' | 'run' | 'wind' | 'cut' | 'back' | 'finish' | 'heavyWind' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'held' | 'down' | 'aim' | 'dead' | 'talk' | 'cheer' | 'command' | 'sit' | 'work' | 'ease' | 'brace' | 'pore' | 'tinker' | 'read' | 'tend';
/** Poses that need a chair. */
export const seated = (a: Anim) => a === 'sit' || a === 'work';
export interface FigureLook {
  look: HeadLook;
  outfit: Outfit;
  arm: Arm;
  gun?: GunKind | 'none';
  /** Weapon rarity 0..4 colours the blade. */
  glow?: number;
  size?: number;
  cape?: string;
  /** Long scarf in the player's colour. */
  scarf?: string;
  soft?: boolean;
  /** Flight helmet over the suit, visor up. */
  helmet?: boolean;
}
export const BLADES = ['#8fdcff', '#7dffae', '#6aa4ff', '#ffb03a', '#e58aff'];

// ---------------------------------------------------------------- weapons: along +x from the grip

export function weapon(k: Kit, arm: Arm, tier = 0): void {
  const blade = BLADES[tier] ?? BLADES[0]!;
  const steel = '#dfe6f4';
  switch (arm) {
    case 'sabre':
      k.tube(1.9, 1.7, 13, '#3a3048', { rot: [0, 0, -PI / 2] });
      k.torus(4.2, 1, '#e8b84a', { at: [7, -2, 0], rot: [0, PI / 2, 0], gloss: 1, n: 20 });
      k.slab([[8, -2.4], [52, -1], [66, 6], [50, 3.2], [8, 2.2]], 1.6, steel, { bevel: 0.5, gloss: 1 });
      k.slab([[9, 2.4], [50, 3.6], [68, 7], [50, 5.4], [9, 3.8]], 1.3, blade, { bevel: 0, glow: 2.1 });
      break;
    case 'maul':
      k.tube(2.1, 2.1, 72, '#5a4658', { at: [18, 0, 0], rot: [0, 0, -PI / 2] });
      k.box(26, 34, 26, '#6d7699', { at: [58, 0, 0], r: 4, gloss: 0.6 });
      for (const y of [-1, 1]) k.box(30, 7, 30, '#e8b84a', { at: [58, y * 15, 0], r: 2.5, gloss: 0.9 });
      k.box(27, 9, 27, blade, { at: [58, 0, 0], glow: 1.8, r: 2 });
      break;
    case 'pike':
      k.tube(1.8, 1.8, 104, '#4a4668', { at: [16, 0, 0], rot: [0, 0, -PI / 2] });
      k.tube(3, 3, 5, '#e8b84a', { at: [64, 0, 0], rot: [0, 0, -PI / 2], gloss: 1 });
      k.slab([[66, -3], [78, -8], [106, 0], [78, 8], [66, 3]], 2.4, steel, { gloss: 1 });
      k.slab([[70, -1.4], [100, 0], [70, 1.4]], 3.2, blade, { bevel: 0, glow: 2.1 });
      k.lock([[64, 0, 0], [58, -9, 0], [48, -15, 0]], 3, '#d8475a');
      break;
    case 'claws':
      k.box(13, 8, 10, '#4a4668', { at: [2, 0, 0], r: 2, gloss: 0.5 });
      for (const z of [-3.6, 0, 3.6]) k.lock([[7, 0, z], [22, 2.4, z * 1.4], [38, -3, z * 1.7]], 2, blade, { glow: 1.9 });
      break;
    case 'rifle':
      k.slab([[-16, -8], [-14, 1], [-4, 3], [22, 3], [22, -2], [0, -2], [-6, -8]], 4.4, '#4a4358', { gloss: 0.4 });
      k.tube(1.5, 1.2, 28, '#d9a53c', { at: [34, 1, 0], rot: [0, 0, -PI / 2], gloss: 0.8 });
      k.ball(2.4, 2.4, 2.4, '#ffb43a', { at: [6, 4.4, 0], glow: 2 });
      break;
    case 'lance':
      k.tube(2, 2, 108, '#4a3a4a', { at: [22, 0, 0], rot: [0, 0, -PI / 2] });
      k.tube(7, 0.4, 42, '#d9a53c', { at: [94, 0, 0], rot: [0, 0, -PI / 2], gloss: 0.9, n: 8 });
      k.torus(8, 1.6, '#d9a53c', { at: [72, 0, 0], rot: [0, PI / 2, 0], gloss: 0.9, n: 20 });
      break;
    case 'twin':
      k.tube(2, 2, 12, '#3a2430', { rot: [0, 0, -PI / 2] });
      k.slab([[7, -4], [42, -11], [64, -2], [44, 4], [7, 4]], 2.6, steel, { gloss: 0.9 });
      k.slab([[8, -4], [42, -12.4], [65, -2.4], [42, -9.6], [8, -2]], 3, '#ff8a4a', { bevel: 0, glow: 1.9 });
      break;
    case 'shield':
      k.box(8, 14, 8, '#d9a53c', { at: [2, 0, 0] });
      k.slab([[4, -7], [40, -4], [48, 0], [40, 4], [4, 7]], 3, steel, { gloss: 0.8 });
      break;
    default: break;
  }
}
export function gun(k: Kit, kind: GunKind, tier = 0): void {
  const glow = BLADES[tier] ?? BLADES[0]!;
  const long = { pistol: 17, repeater: 25, scatter: 24, lancer: 42 }[kind];
  const fat = { pistol: 2.2, repeater: 2.8, scatter: 4.2, lancer: 2.6 }[kind];
  k.slab([[-2, 2], [-5, -9], [1, -10], [3, 2]], 4, '#3a3048');
  k.box(long * 0.72, fat * 2.5, fat * 2.2, '#c8cee4', { at: [long * 0.26, 3, 0], gloss: 0.7 });
  k.tube(fat * 0.72, fat * 0.6, long * 0.6, '#6d7699', { at: [long * 0.82, 3.4, 0], rot: [0, 0, -PI / 2], gloss: 0.7 });
  if (kind === 'scatter') k.tube(3, 3.4, long * 0.6, '#6d7699', { at: [long * 0.82, 3.4, 0], rot: [0, 0, -PI / 2], gloss: 0.7 });
  k.box(long * 0.4, 1.4, fat * 2.5, glow, { at: [long * 0.3, 3.4, 0], glow: 1.8, r: 0 });
}

// ---------------------------------------------------------------- the rig

/** Joint angles in radians; positive swings a hanging limb forward. */
interface Pose {
  x: number; y: number; roll: number;
  lean: number; twist: number; tip: number;
  head: number; look: number;
  aR: number; aRx: number; eR: number; aL: number; aLx: number; eL: number;
  lR: number; kR: number; lL: number; kL: number; wide: number;
  /** Wrist: weapon angle up, and swung across the body. */
  w: number; wy: number;
}
const REST: Pose = { x: 0, y: 0, roll: 0, lean: 0.06, twist: 0, tip: 0, head: 0.22, look: 0, aR: 0.12, aRx: 0.22, eR: 0.45, aL: -0.05, aLx: 0.24, eL: 0.4, lR: 0.16, kR: -0.14, lL: -0.16, kL: -0.14, wide: 0.1, w: 0.2, wy: 0 };
const KEYS = Object.keys(REST) as (keyof Pose)[];
/** Bone lengths. About six and a half heads tall, a good half of it leg. */
const HIP = 64;
const [THIGH, UPPER, FORE] = [30, 19, 18];
const SHOULDER = 26.6;
const FIRM = new Set<Anim>(['idle', 'talk', 'command', 'aim', 'ease', 'brace', 'pore', 'tinker', 'read', 'tend', 'heal', 'thread']);

function target(anim: Anim, k: number, t: number, run: number, arm: Arm): Pose {
  const p = { ...REST };
  const big = arm === 'maul' || arm === 'pike' || arm === 'lance';
  const breathe = sin(t * 2.4);
  if (big) Object.assign(p, { aR: 0.75, eR: 0.7, w: 0.15, aL: 0.5, eL: 1.1, aLx: -0.1 });
  if (run && anim !== 'dodge' && anim !== 'down' && anim !== 'dead') {
    const a = t * 11.5 * Math.sign(run) + (run < 0 ? 0 : 0);
    const [s, c] = [sin(a), cos(a)];
    const g = min(1, abs(run));
    Object.assign(p, { lR: s * 0.95 * g + 0.12, kR: -0.35 - max(0, c) * 1.15 * g, lL: -s * 0.95 * g + 0.12, kL: -0.35 - max(0, -c) * 1.15 * g, y: abs(c) * 4.5 - 2, lean: 0.3 * g, head: 0.02, aL: s * 1.05 * g, eL: 1.15, wide: 0.02 });
    if (anim === 'run') Object.assign(p, big ? { aR: 0.85, w: 0.2 } : { aR: -s * 0.95 * g - 0.2, eR: 1, w: -0.6, twist: s * 0.18 });
  }
  switch (anim) {
    // Weight on one leg, shoulders easing the other way: nobody stands like a shop dummy
    case 'idle': if (!run) Object.assign(p, { tip: 0.035, twist: p.twist + 0.1, lean: 0.03, lR: 0.2, kR: -0.26, lL: -0.05, kL: -0.05, wide: 0.07, ...(big ? {} : { aRx: 0.1, aLx: 0.13, eR: 0.32, eL: 0.5 }) }); p.y += breathe * 0.8; p.aR += breathe * 0.03; p.aL -= breathe * 0.03; break;
    case 'talk': Object.assign(p, { aL: 0.7 + sin(t * 4.2) * 0.18, eL: 1.35 + sin(t * 5.1) * 0.25, aLx: 0.35, head: 0.18 + sin(t * 6) * 0.05, look: sin(t * 1.7) * 0.12 }); break;
    case 'command': Object.assign(p, { aR: 1.5, eR: 0.05, w: -PI / 2, twist: 0.25, lean: 0.16 }); break;
    case 'cheer': Object.assign(p, { aR: 2.9, aRx: -0.42, eR: 0.25, aL: 2.7, aLx: -0.42, eL: 0.3, y: abs(sin(t * 7)) * 9, head: 0.4 }); break;
    case 'sit': Object.assign(p, { y: -24, lR: 1.5, lL: 1.5, kR: -1.5, kL: -1.5, aR: 0.6, aL: 0.6, eR: 0.9, eL: 0.9, lean: -0.05 }); break;
    // At a console: hands on the keys, eyes on the glass
    case 'work': Object.assign(p, { y: -24, lR: 1.5, lL: 1.5, kR: -1.5, kL: -1.5, wide: 0.12, lean: 0.15 + sin(t * 0.7) * 0.015, aR: 0.7 + sin(t * 5.3) * 0.02, eR: 1.08 + sin(t * 7.1) * 0.03, aL: 0.7 + sin(t * 4.7 + 1) * 0.02, eL: 1.08 + sin(t * 6.3 + 2) * 0.03, aRx: 0.1, aLx: 0.1, head: 0.1, look: sin(t * 0.8) * 0.16 }); break;
    // Hands behind the back
    case 'ease': Object.assign(p, { lean: -0.03, aR: -0.34, aRx: 0.3, eR: 0.22, aL: -0.34, aLx: 0.3, eL: 0.22, lR: 0.06, kR: -0.06, lL: -0.06, kL: -0.06, wide: 0.12, y: breathe * 0.4, head: 0.16, look: sin(t * 0.5) * 0.1 }); break;
    // Both hands on a rail in front, weight on it
    case 'brace': Object.assign(p, { lean: 0.22, aR: 0.86, eR: 0.42, aRx: 0.14, aL: 0.86, eL: 0.42, aLx: 0.14, lR: 0.05, kR: -0.2, lL: -0.2, kL: -0.1, wide: 0.12, y: breathe * 0.4, head: 0.05, look: sin(t * 0.6) * 0.14 }); break;
    // Both hands flat on a table, reading what is on it
    case 'pore': Object.assign(p, { lean: 0.4, twist: 0, aR: 0.86, eR: 0.1, aRx: 0.24, aL: 0.86, eL: 0.1, aLx: 0.24, lR: 0.02, kR: -0.12, lL: -0.26, kL: -0.06, wide: 0.13, head: 0.02, look: sin(t * 0.55) * 0.3 }); break;
    // Something in front of them will not come undone
    case 'tinker': Object.assign(p, { lean: 0.36, twist: -0.1 + sin(t * 5.2) * 0.05, aR: 1.12 + sin(t * 5.2) * 0.2, eR: 0.62 - sin(t * 5.2) * 0.2, aRx: -0.05, w: -0.5, aL: 0.95, eL: 0.6, aLx: -0.1, lR: 0.24, kR: -0.3, lL: -0.2, kL: -0.08, wide: 0.1, head: 0.12, look: sin(t * 0.4) * 0.12 }); break;
    // A pad in one hand, the other going down the page
    case 'read': Object.assign(p, { aL: 0.62, eL: 1.25, aLx: -0.28, aR: 0.72, eR: 1.3 + sin(t * 1.7) * 0.1, aRx: -0.36, lean: 0.02, head: 0.42, look: -0.1 + sin(t * 0.8) * 0.06, tip: 0.03, lR: 0.16, kR: -0.22, lL: -0.05, kL: -0.05 }); break;
    // Watering can out in front, tipping it now and then
    case 'tend': Object.assign(p, { aR: 1.05 + breathe * 0.02, eR: 0.5, aRx: 0, w: -1.5 - max(0, sin(t * 0.8)) * 0.5, aL: 0.2, eL: 0.6, lean: 0.12, head: 0.3, look: sin(t * 0.8) * 0.15 }); break;
    case 'wind': Object.assign(p, { twist: -0.95, lean: -0.05, aR: 1.5, aRx: 1.2, eR: 1.35, w: 1, wy: 1, aL: 0.9, eL: 0.6, lR: -0.4, lL: 0.6, kL: -0.6, y: -5 }); break;
    case 'cut': Object.assign(p, { twist: 0.95, lean: 0.34, aR: 1.35, aRx: -0.5, eR: 0.15, w: -1.2, wy: -0.6, aL: -0.7, eL: 0.8, lR: 0.85, kR: -0.75, lL: -0.6, kL: -0.15, y: -9, x: 6 }); break;
    case 'back': Object.assign(p, { twist: -0.75 + k * 0.1, lean: 0.3, aR: 1.4, aRx: 1.05, eR: 0.15, w: -1.2, wy: 0.75, aL: 0.6, eL: 1, lL: 0.85, kL: -0.75, lR: -0.6, y: -9, x: 6 }); break;
    case 'finish': Object.assign(p, { twist: 0.5, lean: 0.5, aR: 1.55, aRx: 0, eR: 0, w: -PI / 2, wy: 0, aL: -1, eL: 0.4, lR: 1.05, kR: -0.95, lL: -0.85, kL: -0.1, y: -15, x: 12 }); break;
    case 'heavyWind': Object.assign(p, { twist: -0.5, lean: -0.26, aR: 3 + sin(t * 50) * 0.03 * k, aRx: 0.2, eR: 0.7, w: 0.6, aL: big ? 2.8 : 0.7, eL: 0.7, lR: -0.35, lL: 0.6, kL: -0.5, y: -3 }); break;
    case 'heavy': Object.assign(p, { twist: 0.35, lean: 0.85, aR: 1.15, aRx: 0, eR: 0, w: -1.5, aL: big ? 1.1 : -0.9, eL: 0.2, lR: 1.15, kR: -1.15, lL: -0.7, kL: -0.4, y: -18, x: 10 }); break;
    case 'dodge': Object.assign(p, { roll: -min(1, k * 1.18) * PI * 2, y: -20 + sin(min(1, k) * PI) * 12, lean: 1, head: -0.6, aR: 1.3, eR: 1.7, aL: 1.3, eL: 1.7, lR: 1.7, kR: -2.1, lL: 1.7, kL: -2.1 }); break;
    case 'parry': Object.assign(p, { twist: -0.35, lean: 0.12, aR: 1.75, aRx: -0.45, eR: 0.9, w: 0.35, wy: -1.2, aL: 1.3, eL: 1, lR: 0.5, kR: -0.4, lL: -0.5, y: -6 }); break;
    case 'heal': Object.assign(p, { aL: 1.9, eL: 1.5, aLx: -0.4, head: 0.35, lean: -0.05 }); break;
    case 'special': Object.assign(p, k < 0.4 ? { twist: -0.7, aR: 2.6, eR: 1, aL: 1.2, y: -8, lR: 0.5, lL: -0.6, kR: -0.6 } : { twist: 0.55, lean: 0.35, aR: 1.6, eR: 0, w: -PI / 2, aL: -1, y: -10, lR: 0.9, kR: -0.8, lL: -0.8, x: 5 }); break;
    case 'thread': Object.assign(p, { aL: 1.5, eL: 0.35, aLx: 0.3, aR: 1.2, eR: 0.9, twist: 0.3, lean: -0.14, y: p.y - 3 }); break;
    case 'aim': Object.assign(p, { aL: 1.62, eL: 0, aLx: 0, twist: p.twist + 0.3, head: 0.1, look: -0.2, ...(arm === 'rifle' ? { aR: 1.2, eR: 0.6, aRx: -0.2, w: -PI / 2 + 0.35 } : {}) }); break;
    case 'hurt': Object.assign(p, { lean: -0.5, head: -0.35, aR: -0.7, aL: 0.9, aLx: 0.8, aRx: 0.8, y: -6, lR: 0.5, lL: -0.2, kL: -0.7 }); break;
    case 'held': Object.assign(p, { y: 8 + sin(t * 16) * 2, head: 0.6, aR: 0, aL: 0, aRx: 0, aLx: 0, eR: 0.2, eL: 0.2, lR: sin(t * 9) * 0.3, lL: -sin(t * 9) * 0.3, tip: sin(t * 11) * 0.08 }); break;
    case 'down': Object.assign(p, { y: -36, lean: 1.0, head: 0.75, aR: 1.1, eR: 0.7, aL: 1.2 + sin(t * 3) * 0.12, eL: 0.5, lR: 1.4, kR: -2.3, lL: -0.2, kL: -1.5 }); break;
    case 'dead': Object.assign(p, { y: -50, roll: -1.5, aR: 1.4, aL: 0.4, eR: 0.2, lR: 0.2, lL: -0.1, head: 0.2 }); break;
    case 'run': break;
  }
  return p;
}

/** A point on a stacked shape: height, and degrees round from the front. */
function onStack(at: readonly (readonly [number, number, number, number, number?])[], y: number, deg: number): THREE.Vector3 {
  let i = 0;
  while (i < at.length - 2 && y > at[i + 1]![0]) i++;
  const [p, q] = [at[i]!, at[i + 1]!];
  const u = min(1, max(0, (y - p[0]) / (q[0] - p[0])));
  const mix = (n: 1 | 2 | 3) => p[n] + (q[n] - p[n]) * u;
  const [c, s] = [cos((deg * PI) / 180), sin((deg * PI) / 180)];
  const [x, z] = [(c > 0 ? mix(2) : mix(3)) * c, mix(1) * s];
  // Sections are a touch squarer than an ellipse
  const swell = 1 + 0.06 * abs(sin((deg * PI) / 90));
  return new THREE.Vector3(x * swell, y, z * swell);
}
/** One pen stroke where cloth bends: thick where it starts, gone where it ends. */
function fold(k: Kit, at: readonly (readonly [number, number, number, number, number?])[], ink: string, a: readonly [number, number], b: readonly [number, number], w: number): void {
  const pts = [0, 0.33, 0.67, 1].map((u) => onStack(at, a[0] + (b[0] - a[0]) * u + sin(u * PI) * 0.5, a[1] + (b[1] - a[1]) * u));
  const mid = (a[0] + b[0]) / 2;
  k.blade(pts.map((p) => [p.x, p.y, p.z] as const), w, ink, { from: [0, mid, 0], thick: 0.12, n: 6, bare: true });
}

export class Figure3 {
  readonly root = new THREE.Group();
  readonly skin = new Skin(0, true);
  /** Where shots leave from and threads tie on, in world space. */
  readonly hand = new THREE.Group();
  /** Tip of the blade. */
  readonly tip = new THREE.Group();
  private readonly pose: Pose = { ...REST };
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headJ = new THREE.Group();
  private readonly j: Record<'aR' | 'eR' | 'aL' | 'eL' | 'lR' | 'kR' | 'lL' | 'kL' | 'wrist', THREE.Group>;
  private readonly cloth: { joints: THREE.Group[]; rest: number; k: number; tuck: number }[] = [];
  private readonly face: THREE.MeshToonMaterial | null = null;
  private readonly def: FigureLook;
  private readonly side: THREE.Group | null = null;
  private readonly fist: THREE.Group;
  /** The end of the barrel when the gun is levelled, relative to the feet and facing +x. */
  readonly muzzle: THREE.Vector3 | null = null;
  private mood: Mood = 'open';
  private last = new THREE.Vector3();
  private drag = 0;

  constructor(f: FigureLook) {
    this.def = f;
    const { look: l, outfit } = f;
    const soft = !!f.soft;
    const key = `${l.skin}${l.hair}${l.style}${l.coat}${l.trim}${outfit}${f.helmet ? 'H' : ''}`;
    const regency = outfit === 'regency';
    const bare = outfit === 'uniform' || outfit === 'coat';
    const suit = outfit === 'void' ? '#26305a' : outfit === 'hollow' ? '#7f8898' : l.coat;
    const plate = '#a9b2cc';
    const legs = regency ? shade(l.coat, -0.35) : outfit === 'hollow' ? '#626a7c' : outfit === 'void' ? '#1c2448' : outfit === 'plate' ? '#454c68' : '#2a3150';
    const boot = regency ? '#2c2236' : outfit === 'hollow' ? '#4a5060' : outfit === 'void' ? '#141a34' : '#23263a';
    const glove = l.style === 'robot' ? '#d8d4cc' : outfit === 'uniform' ? l.skin : regency || outfit === 'hollow' ? '#2c2236' : outfit === 'coat' ? '#e2dfda' : '#2a2c40';
    const gold = '#d9b45a';
    const group = () => new THREE.Group();
    this.j = { aR: group(), eR: group(), aL: group(), eL: group(), lR: group(), kR: group(), lL: group(), kL: group(), wrist: group() };
    const { hips, torso, headJ, j } = this;
    this.root.add(this.body);
    this.body.add(hips);
    hips.add(torso);
    torso.add(headJ);
    this.root.scale.setScalar(f.size ?? 1);
    /** Broader across the back, or narrower at the waist. */
    const [chest, waist, seat] = outfit === 'plate' ? [1.12, 1.08, 1] : regency ? [1.1, 1.02, 1] : soft ? [0.87, 0.84, 1.03] : [1.03, 1, 0.98];

    hips.add(part(this.skin, `hips:${key}${soft}`, (k) => {
      k.stack([[-6.5, 7.4 * seat, 6, 6.4], [-3, 9 * seat, 6.7, 7.4], [1.5, 9.1 * seat, 6.6, 7], [6.5, 8.3 * waist, 6.2, 5.9]], legs);
      k.stack([[3, 9.6 * waist, 7.2, 7], [6.8, 9.5 * waist, 7.1, 6.9]], regency ? l.trim : '#33262f', { gloss: 0.3 });
      k.box(1.2, 3.4, 4.6, gold, { at: [7.4, 5, 0], gloss: 1, r: 0.5 });
      if (bare) k.box(4, 5, 2.4, '#33262f', { at: [1, 2.4, 9.6 * seat], r: 0.8 });
    }));
    torso.position.y = 5;
    torso.add(part(this.skin, `torso:${key}${soft}`, (k) => {
      const bust = soft ? 1.1 : 1;
      const trunk = (puff: number): [number, number, number, number, number?][] => ([
        [-2, 8.6 * waist, 6.2, 6], [3, 8.2 * waist, 5.9, 5.6], [9, 9.3 * (waist + chest) / 2, 6.8 * bust, 6.4], [15, 11.2 * chest, 8 * bust, 7.2], [20, 12.2 * chest, 8 * (1 + (bust - 1) * 0.4), 7.5], [25, 12.2 * chest, 7.2, 7.2], [28.6, 10 * chest, 5.8, 6.4], [31, 6.4, 4.6, 5.4], [33, 4.4, 4, 4.6],
      ] as const).map(([y, w, a, b]) => [y, w + puff, a + puff, b + puff, 1.2]);
      k.stack(trunk(0), suit, { gloss: outfit === 'void' ? 0.5 : 0, round: 0.75, n: 32 });
      if (bare || outfit === 'void') {
        const ink = shade(suit, -0.5);
        const at = trunk(0.42);
        // Pulls at the armpit, the waist and under the chest, on both sides but not quite the same
        for (const s of [-1, 1]) {
          fold(k, at, ink, [24.5, s * 78], [20, s * 44], 0.42);
          fold(k, at, ink, [21.5, s * 84], [16, s * 62], 0.36);
          fold(k, at, ink, [1, s * 66], [8 + s, s * 40], 0.42);
          fold(k, at, ink, [2.4, s * 92], [9, s * 74], 0.36);
          fold(k, at, ink, [2, s * 150], [10, s * 128], 0.42);
          fold(k, at, ink, [23, s * 104], [18, s * 138], 0.4);
        }
      }
      const throat = l.style === 'robot' ? '#4a4a60' : regency || outfit === 'hollow' ? '#2c2236' : outfit === 'void' || f.helmet ? '#1c2448' : warm(l.skin, 0.8);
      const neck = f.helmet ? 4.8 : soft ? 2.9 : 3.6;
      k.stack([[29, 4.4, 3.8, 4.4], [33, neck, 3.2 + neck - 3.4, neck], [41, neck, 2.9 + neck - 3.4, neck + 0.2]], throat, { n: 16 });
      if (bare) {
        // Deck jacket: crosses over and fastens down one side, stand collar, flat shoulder boards, rank bars
        const cut = shade(suit, suit === '#e9e2d0' ? -0.05 : 0.04);
        const front = (y: number, z: number) => { const t = trunk(0.35); let i = 0; while (i < t.length - 2 && y > t[i + 1]![0]) i++; const [p, q] = [t[i]!, t[i + 1]!]; const u = (y - p[0]) / (q[0] - p[0]); const [w, a] = [p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; return a * max(0, 1 - min(1, abs(z) / w) ** 2.4) ** (1 / 2.4); };
        const strip = (rows: [number, number, number][], color: string, gloss = 0) => {
          // [height, from z, to z]: a panel that follows the chest instead of floating in front of it
          const [pos, idx, n]: [number[], number[], number] = [[], [], 6];
          rows.forEach(([y, z0, z1], i) => { for (let q = 0; q <= n; q++) { const z = z0 + ((z1 - z0) * q) / n; pos.push(front(y, z) + 0.3, y, z); if (i < rows.length - 1 && q < n) { const e = i * (n + 1) + q; idx.push(e, e + n + 1, e + 1, e + 1, e + n + 1, e + n + 2); } } });
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx);
          g.computeVertexNormals();
          const q = g.getAttribute('normal');
          for (let i = 0; i < q.count; i++) { const a = new THREE.Vector3(pos[i * 3]!, 0, pos[i * 3 + 2]!).normalize(); q.setXYZ(i, a.x, 0, a.z); }
          k.add(g, color, { gloss, bare: true });
        };
        const edge: [number, number][] = [[31, 2.6], [28, 4.4], [24, 5.6], [18, 5.5], [11, 4.6], [5, 3.9], [-1.4, 3.8]];
        strip(edge.map(([y, z]) => [y, -z, z * -0.12] as [number, number, number]).reverse(), cut);
        strip(edge.map(([y, z]) => [y, -z - 1.15, -z] as [number, number, number]).reverse(), l.trim);
        for (let i = 0; i < 4; i++) { const y = 4.5 + i * 5.2; const z = -([4, 4.5, 5.2, 5.6][i]! - 1.1); k.ball(0.45, 0.62, 0.62, gold, { at: [front(y, z) + 0.5, y, z], gloss: 1, n: 8, bare: true }); }
        k.stack([[29.8, 6, 5, 5.6], [33.2, 4.9, 4.7, 4.7], [36, 4.5, 4.4, 4.5]], suit, { n: 26 });
        k.stack([[35.3, 4.66, 4.55, 4.62], [36.3, 4.62, 4.5, 4.6]], l.trim, { n: 26, bare: true });
        k.box(0.6, 1.5, 1.05, gold, { at: [4.9, 33.6, 2.2], rot: [0, -0.3, 0.1], gloss: 1, r: 0.2, mirror: true });
        k.box(4.6, 0.7, 6.4, l.trim, { at: [0, 30, 8.2 * chest], rot: [0.44, 0, 0], r: 0.35, mirror: true });
        k.box(1, 0.9, 5.2, gold, { at: [0.2, 30.2, 8.4 * chest], rot: [0.44, 0, 0], r: 0.2, mirror: true, bare: true });
        for (let i = 0; i < 2; i++) k.box(0.5, 0.8, 3.4, i ? l.trim : gold, { at: [front(22 - i * 1.4, 5.6) + 0.4, 22 - i * 1.4, 5.6], rot: [0, -0.32, 0], r: 0.15, bare: true });
      }
      if (outfit === 'plate') {
        k.stack([[7, 9.6, 8.4, 7.6], [13, 12.4, 10.4, 8.8], [21, 14, 10.6, 9.4], [27, 13, 8.8, 8.8], [30, 9.4, 6.6, 7.4]], plate, { gloss: 0.6 });
        k.stack([[1.6, 9.2, 7.2, 6.8], [7.6, 9.8, 7.8, 7]], shade(plate, -0.3), { gloss: 0.4 });
        k.slab([[-6, 26], [6, 26], [4.4, 12], [0, 9], [-4.4, 12]], 2, shade(plate, 0.2), { at: [10.4, 0, 0], rot: [0, PI / 2, 0], bevel: 0.7, gloss: 0.7 });
        k.box(1.6, 4.4, 4.4, l.trim, { at: [11.7, 19.5, 0], glow: 1.3, r: 0.8 });
        k.box(6, 15, 15, shade(plate, -0.36), { at: [-10.6, 18, 0], r: 2, gloss: 0.4 });
        k.torus(5.8, 1.7, l.trim, { at: [0, 31.6, 0], rot: [PI / 2, 0, 0], n: 24 });
      }
      if (outfit === 'void') {
        for (const s of [-1, 1]) k.limb([7.2, 27, s * 5], [6.3, 3, s * 3.2], 0.6, 0.6, l.trim, { glow: 1.5 });
        k.box(2, 5, 6, '#3a4880', { at: [7.8, 21, 0], r: 0.8, gloss: 0.5 }).ball(0.9, 1.5, 1.5, '#a8f0ff', { at: [8.9, 21, 0], glow: 1.6, n: 12 });
        k.torus(5.6, 1.5, shade(l.trim, -0.1), { at: [0, 32.4, 0], rot: [PI / 2, 0, 0], gloss: 0.8, n: 26 });
        k.box(6, 16, 13, '#3a4880', { at: [-9.6, 19, 0], r: 2, gloss: 0.5 });
        for (const s of [-1, 1]) k.limb([-9, 26, s * 6], [4, 29.4, s * 6.6], 1.1, 1, '#3a4880');
      }
      if (regency) {
        k.stack([[9, 10.4, 7.8, 7], [16, 13, 9.6, 8.2], [24, 13.6, 8.8, 8.4], [29.6, 9.6, 6.4, 7]], shade(l.coat, 0.1), { gloss: 0.5 });
        k.slab([[-9, 29], [9, 29], [11, 22], [0, 6], [-11, 22]], 2.6, shade(l.coat, 0.2), { at: [8.6, 0, 0], rot: [0, PI / 2, 0], bevel: 0.9, gloss: 0.5 });
        k.slab([[-1.8, 28], [1.8, 28], [0, 8]], 2.4, l.trim, { at: [9.8, 0, 0], rot: [0, PI / 2, 0], bevel: 0.6, gloss: 0.9 });
        k.torus(6, 1.8, l.trim, { at: [-0.4, 31.4, 0], rot: [PI / 2, 0, 0], gloss: 0.8, n: 24 });
      }
      if (outfit === 'hollow') {
        k.torus(7.6, 2.2, '#aab2c0', { at: [0, 32, 0], rot: [PI / 2, 0, 0], n: 24 });
        k.box(8, 21, 17, '#5a6274', { at: [-10.4, 18, 0], r: 2.6 });
        for (const [y, z] of [[20, 3], [14, -4], [24, -2]] as const) k.box(1, 5, 1.1, l.trim, { at: [8.4, y, z], rot: [0.7 + z, 0, 0], glow: 2, r: 0 });
      }
    }));
    const helmed = l.style === 'helm' || outfit === 'hollow';
    headJ.position.set(1.2, helmed ? 43 : 45.6, 0);
    headJ.scale.setScalar(l.style === 'robot' ? 0.94 : helmed ? 0.72 : 0.585);
    if (outfit === 'hollow') {
      headJ.add(part(this.skin, `hollowhead:${l.trim}`, (k) => {
        k.ball(16, 16.5, 16, '#8a94a4', { gloss: 0.4 });
        k.ball(12, 12, 13, '#0a0f1c', { at: [5, 0, 0], gloss: 1 });
        for (const z of [-5, 5]) k.ball(1.6, 2.6, 2.4, l.trim, { at: [16.4, 1, z], glow: 2.8, n: 10 });
        k.lock([[14, 10, -3], [17, 3, 0], [15, -8, 5]], 0.9, l.trim, { glow: 1.6 });
      }));
    } else {
      headJ.add(part(this.skin, `head:${key}${l.extra}${soft}${!!f.helmet}`, (k) => head(k, l, soft, f.helmet)));
      if (l.style !== 'helm' && l.style !== 'robot') {
        this.face = new THREE.MeshToonMaterial({ gradientMap: cel, map: faceTexture(l, soft, 'open'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        headJ.add(new THREE.Mesh(faceMask(soft), this.face));
      }
    }

    const slim = soft ? 0.86 : 1;
    const reach = outfit === 'plate' ? 14 : regency ? 13.4 : soft ? 10.1 : 12;
    const armOf = (z: number, shoulder: THREE.Group, elbow: THREE.Group) => {
      shoulder.position.set(-0.4, SHOULDER, z * reach);
      elbow.position.y = -UPPER;
      torso.add(shoulder);
      shoulder.add(elbow);
      shoulder.add(part(this.skin, `arm:${key}${z}${soft}`, (k) => {
        const s = slim;
        k.stack([[-UPPER, 3.5 * s, 3.6 * s, 3.6 * s], [-12, 3.7 * s, 4.1 * s, 3.8 * s], [-5, 4.1 * s, 4.5 * s, 4.5 * s], [-1, 4.1 * s, 4.5 * s, 4.6 * s], [1.8, 3.1 * s, 3.5 * s, 3.6 * s], [3.2, 1.2, 1.6, 1.6]], suit, { gloss: outfit === 'void' ? 0.5 : 0, n: 18, round: 0.6 });
        if (bare || outfit === 'void') {
          const ink = shade(suit, -0.5);
          const at: [number, number, number, number][] = [[-UPPER, 3.7 * s, 3.8 * s, 3.8 * s], [-12, 3.9 * s, 4.3 * s, 4 * s], [-5, 4.3 * s, 4.7 * s, 4.7 * s], [-1, 4.3 * s, 4.7 * s, 4.8 * s], [2, 3.4 * s, 3.8 * s, 3.9 * s]];
          fold(k, at, ink, [-18.4, 12], [-15.4, z * 78], 0.4);
          fold(k, at, ink, [-17.6, -z * 60], [-14.6, 8], 0.34);
          fold(k, at, ink, [-0.5, -z * 74], [-5.4, -z * 20], 0.4);
          fold(k, at, ink, [0.2, 150], [-4.6, z * 118], 0.36);
          fold(k, at, ink, [-17.8, 170], [-14.8, z * 116], 0.38);
        }
        if (outfit === 'plate') k.add(new THREE.SphereGeometry(1, 22, 12, 0, PI * 2, 0, PI * 0.56).scale(7, 7.4, 6.6), plate, { at: [0, -0.8, z * 1.2], rot: [z * -0.2, 0, 0], gloss: 0.7 }).torus(6.6, 0.9, l.trim, { at: [0, -1.6, z * 1.3], rot: [PI / 2 + z * -0.2, 0, 0], n: 24 });
        else if (regency) k.slab([[-7, -1], [-4.6, 5.4], [5, 5.4], [8, -1], [0, -5.4]], 8, l.trim, { at: [0, 0.6, z * 2], rot: [z * 0.2, 0, 0], bevel: 2.4, gloss: 0.8 });
        else if (bare) for (let i = 0; i < 2; i++) k.stack([[-12 - i * 1.8, 3.86 * s, 4.24 * s, 3.94 * s], [-11.2 - i * 1.8, 3.9 * s, 4.28 * s, 3.98 * s]], i ? gold : l.trim, { n: 18, bare: true });
        else k.stack([[-6, 4.3 * s, 4.7 * s, 4.7 * s], [-4.4, 4.35 * s, 4.75 * s, 4.75 * s]], l.trim, { n: 18, bare: true });
      }));
      elbow.add(part(this.skin, `fore:${key}${z}${soft}`, (k) => {
        const s = slim;
        k.stack([[-14, 2.5 * s, 2.7 * s, 2.7 * s], [-9, 3.1 * s, 3.3 * s, 3.2 * s], [-4, 3.7 * s, 3.9 * s, 3.6 * s], [0, 3.5 * s, 3.6 * s, 3.6 * s], [2.4, 2.4 * s, 2.5 * s, 2.5 * s]], suit, { n: 18, round: 0.6 });
        if (bare || outfit === 'void') {
          const ink = shade(suit, -0.5);
          const at: [number, number, number, number][] = [[-14, 2.7 * s, 2.9 * s, 2.9 * s], [-9, 3.3 * s, 3.5 * s, 3.4 * s], [-4, 3.9 * s, 4.1 * s, 3.8 * s], [0, 3.7 * s, 3.8 * s, 3.8 * s]];
          fold(k, at, ink, [-0.6, 0], [-4.2, z * 66], 0.4);
          fold(k, at, ink, [-1.6, -z * 58], [-5, -z * 6], 0.34);
          fold(k, at, ink, [-9.6, z * 70], [-7.2, z * 20], 0.3);
          fold(k, at, ink, [-2, z * 150], [-6, z * 108], 0.34);
        }
        k.stack([[-14.6, 3.2 * s, 3.4 * s, 3.4 * s], [-10.4, 3.5 * s, 3.7 * s, 3.6 * s]], regency ? l.trim : outfit === 'plate' ? plate : bare ? shade(suit, -0.12) : l.trim, { n: 18, gloss: outfit === 'plate' ? 0.6 : 0.1 });
        if (bare) k.stack([[-11.4, 3.62 * s, 3.8 * s, 3.7 * s], [-10.6, 3.66 * s, 3.84 * s, 3.74 * s]], l.trim, { n: 18, bare: true });
        // A loose fist: palm, four fingers folded round, thumb across the front
        k.stack([[-19.4, 1.5 * s, 2.3 * s, 1.9 * s], [-17, 1.7 * s, 2.5 * s, 2.1 * s], [-14, 1.6 * s, 1.9 * s, 1.9 * s]], glove, { n: 14 });
        for (let i = 0; i < 4; i++) { const x = 2 - i * 1.25; const h = -19.6 + abs(i - 1.2) * 0.25; k.limb([x, h, z * 1], [x + 0.35, h - 1.9, z * 0.3], 0.78 * s, 0.7 * s, glove).limb([x + 0.35, h - 1.9, z * 0.3], [x + 0.3, h - 1.6, z * -1.5], 0.68 * s, 0.56 * s, glove, { bare: true }); }
        k.limb([1.9, -15.6, z * -0.6], [3.3, -18.6, z * -1.6], 0.85 * s, 0.66 * s, glove);
      }));
    };
    armOf(1, j.aR, j.eR);
    armOf(-1, j.aL, j.eL);
    const legOf = (z: number, hip: THREE.Group, knee: THREE.Group) => {
      hip.position.set(0, -2, z * 4.7 * seat);
      knee.position.y = -THIGH;
      hips.add(hip);
      hip.add(knee);
      hip.add(part(this.skin, `thigh:${key}${soft}`, (k) => {
        k.stack([[-THIGH, 3.7, 4, 3.7], [-22, 4.3, 4.6, 4.2], [-11, 5.2, 5.7, 5.4], [-3, 5.6, 6, 6.2], [2.4, 4, 4.4, 4.8]], legs, { n: 20, round: 0.6 });
        if (outfit === 'plate') return;
        const ink = shade(legs, -0.6);
        const at: [number, number, number, number][] = [[-THIGH, 3.9, 4.2, 3.9], [-22, 4.5, 4.8, 4.4], [-11, 5.4, 5.9, 5.6], [-3, 5.8, 6.2, 6.4]];
        for (const [a, b, w] of [[[-3.4, -58], [-7.4, 6], 0.5], [[-4, 66], [-8.4, 26], 0.42], [[-28.4, -50], [-25, 14], 0.4], [[-29, 60], [-26, 4], 0.36], [[-28, 178], [-24, 128], 0.42], [[-28.6, 186], [-25, 236], 0.42], [[-3.6, 176], [-8.6, 142], 0.46]] as const) fold(k, at, ink, a, b, w);
      }));
      knee.add(part(this.skin, `shin:${key}${soft}`, (k) => {
        const tall = outfit === 'uniform' || outfit === 'coat' ? -8 : -11;
        k.stack([[-27, 2.5, 2.7, 2.9], [-16, 3.2, 2.9, 4], [-8, 3.8, 3.2, 4.9], [-2, 3.7, 3.9, 4], [2.6, 2.6, 2.8, 2.8]], legs, { n: 20, round: 0.6 });
        if (outfit !== 'plate' && outfit !== 'hollow') {
          const ink = shade(legs, -0.6);
          const at: [number, number, number, number][] = [[-16, 3.4, 3.1, 4.2], [-8, 4, 3.4, 5.1], [-2, 3.9, 4.1, 4.2], [2, 3.4, 3.6, 3.6]];
          fold(k, at, ink, [-1, 40], [-4.6, -20], 0.38);
          fold(k, at, ink, [-1.4, 176], [-5, 126], 0.4);
          fold(k, at, ink, [-6.6, -64], [-4.4, -10], 0.34);
        }
        // Boot: fitted shaft with a turned top in the owner's colour, arched foot, heel, dark sole
        k.stack([[-30.5, 2.9, 3.6, 3.7], [-25, 3, 3.3, 3.5], [-17, 3.6, 3.3, 4.4], [tall, 4.2, 3.7, 5.3]], boot, { gloss: 0.35, n: 20 });
        k.stack([[tall - 2.4, 4.3, 3.9, 5.3], [tall + 0.6, 4.6, 4.1, 5.7]], outfit === 'plate' ? plate : outfit === 'hollow' ? boot : l.trim, { gloss: 0.4, n: 20 });
        k.loft([[-4.8, 2.1, -32.4, -28.2, 1.3], [-2, 2.9, -32.6, -26.2, 1.4], [2, 2.9, -32.2, -26.4, 1.4], [6, 3.1, -32.6, -29, 1.4], [9.2, 2.8, -32.6, -29.9, 1.4], [11.2, 1.5, -32.6, -31, 1.3]], boot, { n: 18, gloss: 0.4 });
        k.loft([[-5, 2.3, -34, -32.2, 3], [-1.6, 2.9, -34, -32.2, 3], [-1.4, 2.6, -33, -32.2, 3], [2.4, 2.6, -33, -32.2, 3], [2.8, 3.1, -34, -32.2, 3], [9, 3, -34, -32.2, 3], [11.7, 1.5, -33.8, -32.2, 2]], '#15131c', { n: 16 });
        if (regency || outfit === 'plate') k.ball(4.2, 4.8, 4.2, regency ? l.trim : plate, { at: [1.4, -0.4, 0], n: 14, gloss: 0.7 }).slab([[2.6, -4], [4.8, -5], [4.4, -20], [2.6, -23]], 4.6, regency ? shade(l.coat, 0.1) : plate, { bevel: 0.8, gloss: 0.5 });
      }));
    };
    legOf(1, j.lR, j.kR);
    legOf(-1, j.lL, j.kL);

    // Right hand: the blade. Left hand: the sidearm, shown while shooting.
    j.wrist.position.set(0.6, -FORE, 0);
    j.eR.add(j.wrist);
    if (f.arm !== 'none') j.wrist.add(part(this.skin, `w:${f.arm}${f.glow ?? 0}`, (k) => weapon(k, f.arm, f.glow)));
    this.tip.position.set(f.arm === 'pike' || f.arm === 'lance' ? 104 : 62, 0, 0);
    j.wrist.add(this.tip);
    this.fist = group();
    this.fist.position.set(0.6, -FORE, 0);
    j.eL.add(this.fist);
    this.hand.position.set(24, 3, 0);
    this.fist.add(this.hand);
    if (f.arm === 'claws' || f.arm === 'twin') {
      const off = part(this.skin, `w:${f.arm}${f.glow ?? 0}`, (k) => weapon(k, f.arm, f.glow));
      this.fist.add(off);
      if (f.arm === 'claws') this.side = off;
    }
    if (f.arm === 'shield') this.fist.add(part(this.skin, `bigshield:${l.trim}`, (k) => {
      k.slab([[-24, 34], [24, 34], [27, 0], [16, -34], [0, -46], [-16, -34], [-27, 0]], 6, shade(l.coat, 0.1), { at: [10, 0, 0], rot: [0, PI / 2, 0], bevel: 2.4, gloss: 0.6 });
      k.slab([[-5, 30], [5, 30], [5, -26], [0, -36], [-5, -26]], 9, l.trim, { at: [10, 0, 0], rot: [0, PI / 2, 0], gloss: 0.9 });
      k.ball(5, 6, 6, '#ffb43a', { at: [15, 4, 0], glow: 1.8 });
    }));
    if (f.gun && f.gun !== 'none') {
      const g = part(this.skin, `gun:${f.gun}`, (k) => gun(k, f.gun as GunKind));
      g.name = 'gun';
      g.rotation.z = -PI / 2;
      g.add(mark('gun', { pistol: 17, repeater: 25, scatter: 24, lancer: 42 }[f.gun as GunKind] * 1.14, 3.4, 0));
      this.fist.add(g);
    }

    // Cloth: chains of flat links that trail behind movement.
    const strip = (from: THREE.Object3D, at: [number, number, number], n: number, len: number, w: [number, number], color: string, rest: number, k: number, tuck = 99) => {
      const joints: THREE.Group[] = [];
      let on = from;
      for (let i = 0; i < n; i++) {
        const g = group();
        if (i) g.position.y = -len;
        else g.position.set(...at);
        const [a, b] = [w[0] + ((w[1] - w[0]) * i) / n, w[0] + ((w[1] - w[0]) * (i + 1)) / n];
        g.add(part(this.skin, `cloth:${color}:${len}:${a}:${b}`, (q) => q.slab([[-a / 2, 0.6], [a / 2, 0.6], [b / 2, -len - 0.6], [-b / 2, -len - 0.6]], 1, color, { rot: [0, PI / 2, 0], bevel: 0.2, bare: true })));
        on.add(g);
        joints.push(g);
        on = g;
      }
      this.cloth.push({ joints, rest, k, tuck });
    };
    if (f.cape) strip(torso, [-7.6, 30.5, 0], 6, 13, [21, 38], f.cape, 0.1, 0.8, 0);
    if (f.scarf) {
      torso.add(part(this.skin, `scarf:${f.scarf}`, (k) => k.torus(5.2, 1.9, f.scarf!, { at: [0.2, 32.8, 0], rot: [PI / 2, 0.16, 0], n: 24 }).torus(4.9, 1.5, shade(f.scarf!, 0.1), { at: [0.6, 34.8, 0], rot: [PI / 2, 0.06, 0], n: 24 })));
      strip(torso, [-5.4, 33, 2.6], 7, 8.6, [5, 7.6], f.scarf, 0.5, 1.5, 3);
      strip(torso, [-5.4, 32.4, -2.6], 6, 8.2, [4.8, 7], shade(f.scarf, -0.12), 0.36, 1.35, 3);
    }
    if (outfit === 'coat') for (const z of [-5.6, 0, 5.6]) strip(hips, [-6 + abs(z) * 0.34, 3.4, z], 4, 10.5, [6.6, 9.4], suit, 0.04, 0.45, 0);
    if (regency) for (const z of [-6, 6]) strip(hips, [2, 3, z], 2, 11, [8.6, 6.6], shade(l.coat, 0.1), 0, 0.25, 0);
    if (l.style === 'braid' && !f.helmet) {
      const joints: THREE.Group[] = [];
      let on: THREE.Object3D = headJ;
      for (let i = 0; i < 7; i++) {
        const g = group();
        if (i) g.position.y = -8;
        else g.position.set(-17, 0, 0);
        const r = 5.4 - i * 0.42;
        g.add(part(this.skin, `braid:${l.hair}${i}`, (k) => (i < 6 ? k.ball(r, 5.6, r, l.hair, { at: [0, -4, 0], gloss: 0.5, n: 12 }) : k.lock([[0, 1, 0], [0, -6, 0], [-2, -15, 0]], 4.4, l.hair).torus(3, 1.3, l.trim, { rot: [PI / 2, 0, 0], n: 14 }))));
        on.add(g);
        joints.push(g);
        on = g;
      }
      this.cloth.push({ joints, rest: 0.05, k: 0.8, tuck: 99 });
    }
    if (f.arm === 'rifle') this.j.wrist.add(mark('gun', 49, 1, 0));
    const [muzzle] = marks(this.root, 'gun');
    if (muzzle) {
      this.play('aim', 0, 0, 1e3);
      this.root.updateMatrixWorld(true);
      this.muzzle = muzzle.getWorldPosition(new THREE.Vector3());
    }
    this.play('idle', 0, 0, 1e3);
  }

  setMood(m: Mood): void {
    if (m === this.mood || !this.face) return;
    this.mood = m;
    this.face.map = faceTexture(this.def.look, !!this.def.soft, m);
  }

  /** `run` is signed: negative means stepping backwards while facing forward. */
  play(anim: Anim, k: number, t: number, dt: number, run = 0): void {
    const to = target(anim, k, t, run, this.def.arm);
    const snap = anim === 'cut' || anim === 'back' || anim === 'finish' || anim === 'heavy' || anim === 'hurt' ? 38 : anim === 'dodge' ? 60 : run ? 24 : 16;
    const f = 1 - Math.exp(-dt * snap);
    const p = this.pose;
    // A roll goes all the way round; coming out of it must not unwind.
    if (anim !== 'dodge' && p.roll < -PI) p.roll += PI * 2;
    for (const key of KEYS) p[key] += (to[key] - p[key]) * (key === 'roll' && anim === 'dodge' ? 1 : f);
    const { j } = this;
    this.body.position.set(p.x, 0, 0);
    this.hips.position.set(0, HIP + p.y * 1.08, 0);
    // Standing still, the lower sole is on the floor whatever the knees are doing
    if (!run && FIRM.has(anim)) {
      const sole = (hip: number, knee: number) => { const a = hip + knee; return -2 - THIGH * cos(hip) - 34 * cos(a) + min(11 * sin(a), -5 * sin(a)); };
      this.hips.position.y = 0.3 - min(sole(p.lR, p.kR), sole(p.lL, p.kL));
    }
    this.hips.rotation.set(p.tip, 0, p.roll);
    this.torso.rotation.set(0, p.twist, -p.lean);
    this.headJ.rotation.set(0, -p.twist * 0.7 + p.look, p.head + p.lean * 0.6);
    j.aR.rotation.set(-p.aRx, 0, p.aR);
    j.aL.rotation.set(p.aLx, 0, p.aL);
    j.eR.rotation.z = p.eR;
    j.eL.rotation.z = p.eL;
    j.lR.rotation.set(-p.wide, 0, p.lR);
    j.lL.rotation.set(p.wide, 0, p.lL);
    j.kR.rotation.z = p.kR;
    j.kL.rotation.z = p.kL;
    j.wrist.rotation.set(0, p.wy, p.w);
    if (this.side) this.side.rotation.z = -0.4;
    const g = this.fist.getObjectByName('gun');
    if (g) {
      g.visible = anim === 'aim';
      if (this.side) this.side.visible = !g.visible;
    }
    // Cloth lifts with speed, measured from where the body really went.
    const now = this.root.getWorldPosition(new THREE.Vector3());
    const speed = dt > 0 && dt < 0.2 ? min(700, now.distanceTo(this.last) / dt) : 0;
    this.last.copy(now);
    this.drag += (speed / 300 - this.drag) * min(1, dt * 7);
    this.skin.sway.value.set(this.drag * 9 + sin(t * 2.1) * (0.7 + this.drag * 2.4), sin(t * 1.6 + 1) * (0.8 + this.drag * 2));
    const sat = seated(anim);
    for (const c of this.cloth) {
      // Skirts and capes are tucked away in a chair, where nobody can see them and they would go through the seat
      const tail = c.joints[c.tuck];
      if (tail) tail.visible = !sat;
      c.joints.forEach((q, i) => {
        const base = i ? 0 : -(c.rest + min(1.25, this.drag * c.k)) + p.lean;
        q.rotation.z = base + sin(t * (5 + this.drag * 4) - i * 0.9) * (0.05 + this.drag * 0.13) * (i ? 1 : 0.5);
        q.rotation.x = sin(t * 3.1 - i * 0.7) * 0.05 * (1 + this.drag);
      });
    }
  }
  /** The body as capsules in world space, for checking that nobody stands in anything. */
  bones(): { part: string; a: THREE.Vector3; b: THREE.Vector3; r: number }[] {
    this.root.updateWorldMatrix(true, true);
    const k = this.root.getWorldScale(new THREE.Vector3()).x;
    const { j } = this;
    const seg = (part: string, g: THREE.Object3D, a: [number, number, number], b: [number, number, number], r: number) => ({ part, a: g.localToWorld(new THREE.Vector3(...a)), b: g.localToWorld(new THREE.Vector3(...b)), r: r * k });
    const limbs = ([['right', 'R'], ['left', 'L']] as const).flatMap(([n, q]) => [
      seg(`${n} upper arm`, j[`a${q}`], [0, -3, 0], [0, -UPPER, 0], 3.6), seg(`${n} forearm`, j[`e${q}`], [0, -1, 0], [0, -14, 0], 3), seg(`${n} hand`, j[`e${q}`], [0.4, -16, 0], [0.8, -19, 0], 2.2),
      seg(`${n} thigh`, j[`l${q}`], [0, -4, 0], [0, -THIGH, 0], 4.6), seg(`${n} shin`, j[`k${q}`], [0, -2, 0], [0, -26, 0], 3.2), seg(`${n} foot`, j[`k${q}`], [-2, -30.6, 0], [8.6, -30.6, 0], 2.4),
    ]);
    return [seg('hips', this.hips, [0, 0, 0], [0, 5, 0], 6.6), seg('waist', this.torso, [0, 2, 0], [0, 10, 0], 6.2), seg('chest', this.torso, [0, 14, -4], [0, 24, 4], 7), seg('head', this.headJ, [0, -2, 0], [0, 8, 0], 13), ...limbs];
  }
  /** Loose cloth and plaits, as points in world space. */
  hems(): THREE.Vector3[] {
    return this.cloth.flatMap((c) => c.joints.slice(0, c.joints[c.tuck]?.visible === false ? c.tuck : 99).map((q) => q.getWorldPosition(new THREE.Vector3())));
  }
  dispose(): void {
    this.skin.dispose();
    this.face?.dispose();
  }
}

const SOFT: Partial<Record<CastId, true>> = { maro: true, mira: true, juno: true, ilma: true, tessaly: true };
export const isSoft = (id: CastId) => !!SOFT[id];
/** Anyone in the story, dressed as they usually are. */
export function person(id: CastId, o: Partial<FigureLook> = {}): Figure3 {
  const enemy = id === 'vael' || id === 'corvane' || id === 'tessaly';
  const f = new Figure3({ look: castOf(id).look, outfit: enemy || id === 'maro' || id === 'ilma' || id === 'adeyemi' ? 'coat' : 'uniform', arm: 'none', soft: isSoft(id), cape: enemy ? shade(castOf(id).look.trim, -0.2) : id === 'maro' ? '#27366e' : undefined, ...o });
  if (id === 'pip') f.root.scale.setScalar(0.72);
  if (id === 'ilma') f.root.add(glowSprite('#8fd8ff', 260, 0.35).translateY(70));
  return f;
}
