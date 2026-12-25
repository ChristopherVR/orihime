import * as THREE from 'three';
import type { GunKind, WeaponKind } from '../../sim/items.ts';
import type { CastId } from '../../story/cast.ts';
import { castOf } from '../../story/cast.ts';
import { faceMesh, faceTexture, head, hollowHead, type HeadLook, type Mood } from './heads.ts';
import { Ribbon, type RibbonCut } from './sculpt.ts';
import { Kit, Skin, glowSprite, part, shade } from './toon.ts';
import { SHIN, THIGH, dress, foreArm, hips as hipsOf, shin, thigh, torso as torsoOf, upperArm, type Outfit } from './wardrobe.ts';

export type { Mood } from './heads.ts';
export type { Outfit } from './wardrobe.ts';

const { PI, sin, cos, abs, max, min } = Math;
export type Arm = WeaponKind | 'rifle' | 'lance' | 'shield' | 'twin' | 'none';
export type Anim =
  | 'idle' | 'run' | 'wind' | 'cut' | 'back' | 'finish' | 'heavyWind' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'held' | 'down' | 'aim' | 'dead' | 'talk' | 'cheer' | 'command' | 'sit';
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
/** Height of the hips when standing straight. */
const HIP = THIGH + SHIN + 2;
const KEYS = Object.keys(REST) as (keyof Pose)[];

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
    case 'idle': p.y += breathe * 0.8; p.aR += breathe * 0.03; p.aL -= breathe * 0.03; break;
    case 'talk': Object.assign(p, { aL: 0.7 + sin(t * 4.2) * 0.18, eL: 1.35 + sin(t * 5.1) * 0.25, aLx: 0.35, head: 0.18 + sin(t * 6) * 0.05, look: sin(t * 1.7) * 0.12 }); break;
    case 'command': Object.assign(p, { aR: 1.5, eR: 0.05, w: -PI / 2, twist: 0.25, lean: 0.16 }); break;
    case 'cheer': Object.assign(p, { aR: 2.9, eR: 0.25, aL: 2.7, eL: 0.3, y: abs(sin(t * 7)) * 9, head: 0.4 }); break;
    case 'sit': Object.assign(p, { y: -24, lR: 1.5, lL: 1.5, kR: -1.5, kL: -1.5, aR: 0.6, aL: 0.6, eR: 0.9, eL: 0.9, lean: -0.05 }); break;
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

export class Figure3 {
  readonly root = new THREE.Group();
  readonly skin = new Skin();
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
  private readonly cloth: { sheet: Ribbon; rest: number; k: number; kick: number }[] = [];
  private readonly plait: THREE.Group[] = [];
  private readonly face: THREE.MeshToonMaterial | null = null;
  private readonly def: FigureLook;
  private readonly side: THREE.Group | null = null;
  private readonly fist: THREE.Group;
  private mood: Mood = 'open';
  private last = new THREE.Vector3();
  private drag = 0;
  private beat = 1;

  constructor(f: FigureLook) {
    this.def = f;
    const { look: l, outfit } = f;
    const soft = !!f.soft;
    const d = dress(l, outfit, soft, f.arm !== 'none' || (!!f.gun && f.gun !== 'none'));
    const key = `${l.skin}${l.hair}${l.style}${l.coat}${l.trim}${l.gear}${l.extra}${outfit}${soft}${d.grip}`;
    const regency = outfit === 'regency';
    const group = () => new THREE.Group();
    this.j = { aR: group(), eR: group(), aL: group(), eL: group(), lR: group(), kR: group(), lL: group(), kL: group(), wrist: group() };
    const { hips, torso, headJ, j } = this;
    this.root.add(this.body);
    this.body.add(hips);
    hips.add(torso);
    torso.add(headJ);
    this.root.scale.setScalar(f.size ?? 1);

    hips.add(part(this.skin, `hips:${key}`, (k) => hipsOf(k, d)));
    torso.position.y = 5;
    torso.add(part(this.skin, `torso:${key}`, (k) => torsoOf(k, d)));
    // Children keep a child's proportions.
    headJ.scale.setScalar((f.size ?? 1) < 0.8 ? 1.04 : d.robot ? 0.94 : 0.85);
    headJ.position.set(1.2, 52.6, 0);
    if (outfit === 'hollow') headJ.add(part(this.skin, `hollowhead:${l.trim}`, (k) => hollowHead(k, l.trim)));
    else {
      headJ.add(part(this.skin, `head:${key}${l.age}${JSON.stringify(l.face)}`, (k) => head(k, l, soft)));
      if (l.style !== 'helm' && l.style !== 'robot') {
        const m = faceMesh(this.skin, l, soft);
        this.face = m.material;
        headJ.add(m);
        // Loose hair would throw bars across the face; its shadow is painted on instead.
        headJ.traverse((o) => void (o.receiveShadow = false));
      }
    }

    const armOf = (z: number, shoulder: THREE.Group, elbow: THREE.Group) => {
      shoulder.position.set(-0.4, 30.5, z * (outfit === 'plate' || regency ? 14.6 : d.robot ? 16 : soft ? 11.8 : 13.8));
      elbow.position.y = -20;
      torso.add(shoulder);
      shoulder.add(elbow);
      shoulder.add(part(this.skin, `arm:${key}${z}`, (k) => upperArm(k, z, d)));
      elbow.add(part(this.skin, `fore:${key}${z}`, (k) => foreArm(k, z, d)));
    };
    armOf(1, j.aR, j.eR);
    armOf(-1, j.aL, j.eL);
    const legOf = (z: number, hip: THREE.Group, knee: THREE.Group) => {
      hip.position.set(0, -2, z * 5.4);
      knee.position.y = -THIGH;
      hips.add(hip);
      hip.add(knee);
      hip.add(part(this.skin, `thigh:${key}${z}`, (k) => thigh(k, z, d)));
      knee.add(part(this.skin, `shin:${key}${z}`, (k) => shin(k, z, d)));
    };
    legOf(1, j.lR, j.kR);
    legOf(-1, j.lL, j.kL);

    // Right hand: the blade. Left hand: the sidearm, shown while shooting.
    j.wrist.position.set(0.5, -19.5, 0);
    j.eR.add(j.wrist);
    if (f.arm !== 'none') j.wrist.add(part(this.skin, `w:${f.arm}${f.glow ?? 0}`, (k) => weapon(k, f.arm, f.glow)));
    this.tip.position.set(f.arm === 'pike' || f.arm === 'lance' ? 104 : 62, 0, 0);
    j.wrist.add(this.tip);
    this.fist = group();
    this.fist.position.set(0.5, -19.5, 0);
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
      this.fist.add(g);
    }

    // Cloth and loose hair: sheets that trail behind movement.
    const strip = (from: THREE.Object3D, at: [number, number, number], cut: RibbonCut, rest: number, k: number, kick = 0) => {
      const sheet = new Ribbon(this.skin, cut);
      sheet.root.position.set(...at);
      from.add(sheet.root);
      this.cloth.push({ sheet, rest, k, kick });
    };
    const { suit } = d;
    if (f.cape) strip(torso, [-8.5, 34, 0], { n: 6, len: 12, wide: (t) => 13 + t * 12, fold: 1.7, folds: 4, wrap: 17, thick: 1.4, color: f.cape, tip: shade(f.cape, -0.3), hem: -3 }, 0.1, 0.8);
    if (f.scarf) {
      const low = shade(f.scarf, -0.22);
      torso.add(part(this.skin, `scarf:${f.scarf}`, (k) => {
        k.torus(7.2, 2.7, f.scarf!, { at: [0, 37.4, 0], rot: [PI / 2, 0.2, 0], n: 24 });
        k.torus(6.6, 2.3, f.scarf!, { at: [0.4, 40, 0], rot: [PI / 2, 0.06, 0.4], n: 24 });
        k.ball(3.2, 3, 3.4, f.scarf!, { at: [-7.4, 37.5, 2.5], n: 12 });
      }));
      strip(torso, [-7.6, 37.6, 4], { n: 7, len: 8.6, wide: (t) => 2.8 + sin(min(1, t * 1.3) * PI * 0.5) * 3, fold: 0.7, folds: 2, thick: 1.2, color: f.scarf, tip: low, hem: 5 }, 0.55, 1.5);
      strip(torso, [-7.6, 36.8, -2.6], { n: 6, len: 8.2, wide: (t) => 2.6 + sin(min(1, t * 1.3) * PI * 0.5) * 2.6, fold: 0.7, folds: 2, thick: 1.2, color: low, tip: shade(f.scarf, -0.4), hem: 5 }, 0.4, 1.35);
    }
    if (outfit === 'coat' && !d.robot) {
      // Skirts of the coat, split up the back and open over the legs.
      for (const z of [-1, 1]) {
        strip(hips, [-7.4, 5, z * 4.6], { n: 4, len: 10.5, wide: (t) => 5.2 + t * 2.6, fold: 0.9, folds: 2, wrap: 11, thick: 1.4, color: suit, tip: shade(suit, -0.28), hem: -2 }, 0.1, 0.45, z);
        strip(hips, [1.2, 5, z * 10.8], { n: 4, len: 11, wide: (t) => 0.8 + t * 0.5, thick: 13, color: suit, tip: shade(suit, -0.28) }, 0.03, 0.3, z);
      }
    }
    if (regency) for (const z of [-1, 1]) strip(hips, [4.6, 3, z * 5.6], { n: 3, len: 8, wide: (t) => 4.6 - t * 1.4, wrap: 0, thick: 2, color: shade(l.coat, 0.1), tip: shade(l.coat, -0.2), hem: 4 }, -0.12, 0.2, z);
    if (l.style === 'long') {
      const tip = shade(l.hair, -0.25);
      for (const [z, w, n] of [[0, 9, 7], [-8, 6, 6], [8, 6, 6]] as const) strip(headJ, [-14.6 + abs(z) * 0.45, -4, z], { n, len: 11, wide: (t) => max(0.4, w * (0.8 + sin(t * PI) * 0.4) * (1 - t ** 4)), fold: 0.9, folds: 2, wrap: 15, thick: 3.4, color: l.hair, tip, gloss: 0.35 }, 0.1, 0.7);
    }
    if (l.style === 'braid') {
      let on: THREE.Object3D = headJ;
      for (let i = 0; i < 8; i++) {
        const g = group();
        if (i) g.position.y = -7.4;
        else g.position.set(-15, -5, 0);
        const r = 4.9 - i * 0.34;
        g.add(part(this.skin, `braid:${l.hair}${i}`, (k) => {
          if (i < 7) for (const s of [-1, 1]) k.ball(r * 0.86, 5.4, r * 0.66, l.hair, { at: [0, -4 + s * 1.7, s * r * 0.46], rot: [s * 0.62, 0, 0], gloss: 0.45, n: 12 });
          else k.torus(2.4, 1.2, l.trim, { rot: [PI / 2, 0, 0], n: 14 }).lock([[0, 1, 0], [0.6, -7, 0], [-2, -16, 0]], 3.8, l.hair, { gloss: 0.4 });
        }));
        on.add(g);
        this.plait.push(g);
        on = g;
      }
    }
    this.play('idle', 0, 0, 1);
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
    this.hips.position.set(0, HIP + p.y * (HIP / 58), 0);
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
    const wave = (i: number) => sin(t * (5 + this.drag * 4) - i * 0.9) * (0.05 + this.drag * 0.13) * (i ? 1 : 0.5);
    const hang = (rest: number, k: number) => -(rest + min(1.25, this.drag * k)) + p.lean;
    // Cloth redraws on twos, like the rest of the animation, which also halves its cost.
    this.beat += dt;
    const redraw = this.beat >= 1 / 31 || dt === 0;
    if (redraw) this.beat = 0;
    if (redraw) for (const { sheet, rest, k, kick } of this.cloth) {
      // Coat skirts ride up over the thigh behind them.
      const leg = kick > 0 ? p.lR : kick < 0 ? p.lL : 0;
      for (let i = 0; i < sheet.bend.length; i++) {
        sheet.bend[i] = (i ? 0 : hang(rest, k) + (kick ? min(0, leg) * 0.7 + (rest < 0 ? max(0, leg) : 0) - p.lean : 0)) + wave(i);
        sheet.sway[i] = sin(t * 3.1 - i * 0.7) * 0.05 * (1 + this.drag);
      }
      sheet.settle();
    }
    this.plait.forEach((q, i) => {
      q.rotation.z = (i ? 0 : hang(0.05, 0.8)) + wave(i);
      q.rotation.x = sin(t * 3.1 - i * 0.7) * 0.05 * (1 + this.drag);
    });
  }
  dispose(): void {
    this.skin.dispose();
    for (const c of this.cloth) c.sheet.dispose();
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
