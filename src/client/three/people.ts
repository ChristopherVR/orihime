import * as THREE from 'three';
import type { Mouth } from '../visemes.ts';
import * as wardrobe from './wardrobe.ts';
import { barWrist, cuffLength, handsBehind, padWrist, placeArm, railGloves, reader, restWrist } from './grips.ts';
import { THIGH, SHIN } from './wardrobe.ts';
import { footfall } from './travellers.ts';
import { BladeTrail, swordEnds } from './bladeTrail.ts';
import { duelHands, landingHands } from './duelHands.ts';
import { crossSwords, type TwinStroke } from './swordplay.ts';
import { grasp, motion, type Attack } from './fencing.ts';
import { forge } from './armoury.ts';
import { regencyKit } from './guard.ts';
import { Ribbon } from './sculpt.ts';
import { braidLink } from './hair.ts';
import { officerHead } from './officers.ts';
import { display as pipDisplay } from './pip.ts';
import type { BaseId, GunKind, WeaponKind } from '../../sim/items.ts';
import type { CastId } from '../../story/cast.ts';
import { castOf } from '../../story/cast.ts';
import { faceMask, faceTexture, head, type Feel, type HeadLook, type Mood } from './heads.ts';
import { Kit, Skin, glowSprite, part, shade, cel, mark, marks } from './toon.ts';

export type { Feel, Mood } from './heads.ts';
const { PI, sin, cos, abs, max, min } = Math;
export const RUN_RATE=11.5;

export type Outfit = wardrobe.Outfit;
export type Arm = WeaponKind | 'rifle' | 'lance' | 'shield' | 'twin' | 'none';
export type Anim =
  | 'challenge' | 'atEase' | 'leap'
  | 'idle' | 'run' | 'wind' | 'cut' | 'back' | 'finish' | 'heavyWind' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'held' | 'down' | 'aim' | 'dead' | 'talk' | 'cheer' | 'command' | 'ride' | 'sit' | 'work' | 'ease' | 'brace' | 'pore' | 'tinker' | 'read' | 'tend';
/** Poses that need a chair. */
export const seated = (a: Anim) => a === 'sit' || a === 'work';
export interface FigureLook {
  look: HeadLook;
  outfit: Outfit;
  arm: Arm;
  gun?: GunKind | 'none';
  /** Fitted moving gloves for the playable landing party. */
  landing?: boolean;
  weaponBase?: BaseId;
  gunBase?: BaseId;
  /** Weapon rarity 0..4 colours the blade. */
  glow?: number;
  gunGlow?: number;
  size?: number;
  /** Separate ankle joints on walkers seen up close in the film. */
  walking?: boolean;
  cape?: string;
  /** Long scarf in the player's colour. */
  scarf?: string;
  soft?: boolean;
  /** Flight helmet over the suit, visor up. */
  helmet?: boolean;
  /** The flight headset has been taken off its collar and put on. */
  onAir?: boolean;
}
export const BLADES = ['#8fdcff', '#7dffae', '#6aa4ff', '#ffb03a', '#e58aff'];

// ---------------------------------------------------------------- weapons: along +x from the grip

export function weapon(k: Kit, arm: Arm, tier = 0, base?: BaseId): void {
  switch (arm) {
    case 'sabre':
    case 'maul':
    case 'pike':
    case 'claws': return forge(k,arm,BLADES[tier] ?? BLADES[0]!,base);
    case 'rifle': return regencyKit(k,'Longarm');
    case 'lance': return regencyKit(k,'Pike');
    case 'twin': return regencyKit(k,'Falchion');
    case 'shield': return regencyKit(k,'Dagger');
    default: break;
  }
}
// One dimension locates both the drawn emitter and the gameplay flash.
const ports = { pistol: 19.38, repeater: 28.5, scatter: 27.36, lancer: 47.88 };
export function gun(k: Kit, kind: GunKind, tier = 0, base?: BaseId): void {
  forge(k,kind,BLADES[tier] ?? BLADES[0]!,base);
}

// ---------------------------------------------------------------- the rig

/** Joint angles in radians; positive swings a hanging limb forward. */
interface Pose {
  x: number; y: number; roll: number;
  lean: number; twist: number; tip: number;
  head: number; look: number; tilt: number;
  aR: number; aRx: number; eR: number; aL: number; aLx: number; eL: number;
  lR: number; kR: number; lL: number; kL: number; wide: number;
  /** Wrist: weapon angle up, and swung across the body. */
  w: number; wy: number;
}
const REST: Pose = { x: 0, y: 0, roll: 0, lean: 0.06, twist: 0, tip: 0, head: 0.055, look: 0, tilt: 0, aR: 0.12, aRx: 0.22, eR: 0.45, aL: -0.05, aLx: 0.24, eL: 0.4, lR: 0.16, kR: -0.14, lL: -0.16, kL: -0.14, wide: 0.1, w: 0.2, wy: 0 };
const KEYS = Object.keys(REST) as (keyof Pose)[];
/** Bone lengths. About six and a half heads tall, a good half of it leg. */
const HIP = THIGH + SHIN + 2;
const [UPPER, FORE] = [20, 20.5];
const SHOULDER = wardrobe.shoulderLine;
const FIRM = new Set<Anim>(['idle', 'talk', 'command', 'aim', 'ease', 'brace', 'pore', 'tinker', 'read', 'tend', 'ride', 'heal', 'thread', 'challenge', 'atEase']);

/** A gesture has an attack and a release within the spoken line. */
function deliver(p: Pose, feel: Feel, k: number, t: number): void {
  const arc = sin(PI * k);
  const nod = Math.exp(-((k - .64) ** 2) * 53);
  const breath = sin(t * 2.25);
  switch (feel) {
    case 'warm':
      Object.assign(p, { lean: .045 + arc * .023, head: .073 - nod * .069, tilt: .074 * arc, look: .103 * (k - .6), eL: .45 });
      break;
    case 'sad':
      Object.assign(p, { lean: .092, head: .066 - .126 * arc + k * .058, tilt: -.043 * arc, look: -.093 * arc, aL: -.14, eR: .31 });
      break;
    case 'shock':
      Object.assign(p, { lean: -.043 + k * .08, head: .14 - .108 * k, look: .04 - k * .11, aL: .17, eL: .54 + .35 * arc });
      break;
    case 'shout':
      Object.assign(p, { lean: .095 + arc * .09, head: .114 + .08 * arc, aL: .47 + .28 * arc, eL: 1.1 + .27 * arc, aLx: .32 });
      break;
    case 'stern':
      Object.assign(p, { head: .1 - .083 * nod, look: .108 * (.5 - k), aL: .16 + arc * .41, eL: .54 + arc * .64, aLx: .31 });
      break;
    case 'calm':
      Object.assign(p, { head: .096 - nod * .06, look: .083 * sin(t), aL: .2 + arc * .48, eL: .71 + arc * .65, aLx: .35 });
      break;
  }
  p.head += .016 * breath;
  p.lean += .012 * breath;
}

function target(anim: Anim, k: number, t: number, run: number, arm: Arm, feel: Feel): Pose {
  const p = { ...REST };
  const big = arm === 'maul' || arm === 'pike' || arm === 'lance';
  const breathe = sin(t * 2.4);
  if (big && ['idle', 'run', 'aim'].includes(anim)) Object.assign(p, { aR: .44, aRx: .28, eR: .72, w: -.1, wy: -.74, aL: .04, eL: .68, aLx: .1 });
  if (run && anim !== 'dodge' && anim !== 'down' && anim !== 'dead') {
    const a = t * RUN_RATE * Math.sign(run);
    const [s, c] = [sin(a), cos(a)];
    const g = min(1, abs(run));
    Object.assign(p, { lR: s * 0.95 * g + 0.12, kR: -0.35 - max(0, c) * 1.15 * g, lL: -s * 0.95 * g + 0.12, kL: -0.35 - max(0, -c) * 1.15 * g, y: abs(c) * 4.5 - 2, lean: 0.3 * g, head: 0.02, aL: s * 1.05 * g, eL: 1.15, wide: 0.02 });
    if (anim === 'run') Object.assign(p, big ? { aR: .8, w: .16, wy: -.58 } : { aR: -s * 0.95 * g - 0.2, eR: 1, w: -0.6, twist: s * 0.18 });
  }
  switch (anim) {
    // Weight on one leg, shoulders easing the other way: nobody stands like a shop dummy
    case 'idle': if (!run) Object.assign(p, { tip: 0.035, twist: p.twist + 0.1, lean: 0.03, lR: 0.2, kR: -0.26, lL: -0.05, kL: -0.05, wide: 0.07, ...(big ? {} : { aRx: 0.1, aLx: 0.13, eR: 0.32, eL: 0.5 }) }); p.y += breathe * 0.8; p.aR += breathe * 0.03; p.aL -= breathe * 0.03; break;
    case 'talk': deliver(p, feel, k, t); break;
    case 'atEase': {
      Object.assign(p, {
        lean: -.012 + .014 * breathe, twist: -.11 + .037 * sin(t*.91), wide: .14,
        head: .08 + .024 * breathe, look: .12 + .07 * sin(t*.82),
        lR: .18, kR: -.18, lL: -.12, kL: -.1,
      });
      if (feel !== 'calm') {
        const voice = { ...REST };
        deliver(voice, feel, k, t);
        p.head = voice.head;
        p.look += voice.look;
        p.lean += voice.lean * .5;
        p.tilt = voice.tilt;
      }
      break;
    }
    case 'challenge': {
      // Absorb the fall through both knees. Turn to the incoming Strider, leading with the right blade.
      const fold = THREE.MathUtils.smoothstep(k, .13, .26) * (1 - THREE.MathUtils.smoothstep(k, .31, .65));
      const draw = THREE.MathUtils.smoothstep(k, .69, .81);
      const settle = THREE.MathUtils.smoothstep(k, .82, 1);
      const bend = .23 + .85 * fold + .12 * draw;
      Object.assign(p, {
        lR: bend + .19, kR: -2 * bend, lL: bend - .19, kL: -2 * bend, wide: .22,
        twist: -.32 + draw * .72 - settle * .09, lean: .08 + .52 * fold + draw * .06 + .02 * breathe,
        head: .08 - fold * .32 + .022 * breathe, look: .16 * (draw - .5),
        aR: -.28 + draw * 1.04 - .18 * settle, eR: .33 + .54 * draw, aRx: .55 - .19 * draw,
        aL: .1 - .24 * draw, aLx: .59 + .19 * fold, eL: .27,
        w: -.13 - 1.04 * draw + settle * .2, wy: -1 + .74 * draw,
      });
      break;
    }
    case 'command': Object.assign(p, { aR: 1.5, eR: 0.05, w: -PI / 2, twist: 0.25, lean: 0.16 }); break;
    case 'cheer': Object.assign(p, { aR: 2.9, aRx: -0.42, eR: 0.25, aL: 2.7, aLx: -0.42, eL: 0.3, y: abs(sin(t * 7)) * 9, head: 0.4 }); break;
    case 'ride': Object.assign(p, {
      lean:.23+k*.14, head:.11+k*.07, y:-4-k*4+sin(t*4)*.65,
      lR:.68, kR:-.91, lL:.21, kL:-1.03, aR:.93, aL:.93, eL:.6, eR:.6, wide:.086,
    }); break;
    case 'sit': Object.assign(p, { y: -22.2, lR: 1.5, lL: 1.5, kR: -1.5, kL: -1.5, aR: 0.6, aL: 0.6, eR: 0.9, eL: 0.9, lean: -0.05 }); break;
    // At a console: hands on the keys, eyes on the glass
    case 'work': Object.assign(p, { y: -22.2, lR: 1.5, lL: 1.5, kR: -1.5, kL: -1.5, wide: 0.12, lean: 0.15 + sin(t * 0.7) * 0.015, aR: 0.745 + sin(t * 5.3) * 0.02, eR: 1.052 + sin(t * 7.1) * 0.03, aL: 0.745 + sin(t * 4.7 + 1) * 0.02, eL: 1.052 + sin(t * 6.3 + 2) * 0.03, aRx: 0.1, aLx: 0.1, head: 0.1, look: sin(t * 0.8) * 0.16 }); break;
    // Hands behind the back
    case 'ease': Object.assign(p, { lean: -0.03, aR: -0.34, aRx: 0.3, eR: 0.22, aL: -0.34, aLx: 0.3, eL: 0.22, lR: 0.06, kR: -0.06, lL: -0.06, kL: -0.06, wide: 0.12, y: breathe * 0.4, head: 0.16, look: sin(t * 0.5) * 0.1 }); break;
    // Both hands on a rail in front, weight on it
    case 'brace': Object.assign(p, { lean: 0.22, aR: 0.86, eR: 0.42, aRx: 0.14, aL: 0.86, eL: 0.42, aLx: 0.14, lR: 0.05, kR: -0.2, lL: -0.2, kL: -0.1, wide: 0.12, y: breathe * 0.4, head: 0.05, look: sin(t * 0.6) * 0.14 }); break;
    // Both hands flat on a table, reading what is on it
    case 'pore': Object.assign(p, { lean: 0.4, twist: 0, aR: 0.86, eR: 0.1, aRx: 0.24, aL: 0.86, eL: 0.1, aLx: 0.24, lR: 0.02, kR: -0.12, lL: -0.26, kL: -0.06, wide: 0.13, head: 0.02, look: sin(t * 0.55) * 0.3 }); break;
    // Something in front of them will not come undone
    case 'tinker': Object.assign(p, { lean: 0.36, twist: -0.1 + sin(t * 5.2) * 0.05, aR: 1.12 + sin(t * 5.2) * 0.2, eR: 0.62 - sin(t * 5.2) * 0.2, aRx: -0.05, w: -0.5, aL: 0.95, eL: 0.6, aLx: -0.1, lR: 0.24, kR: -0.3, lL: -0.2, kL: -0.08, wide: 0.1, head: 0.12, look: sin(t * 0.4) * 0.12 }); break;
    // A pad in one hand, the other going down the page
    case 'read': Object.assign(p, { lean: 0.02, head: -.43 + .025*breathe, look: sin(t * 0.8) * 0.08, tip: 0.03, lR: 0.16, kR: -0.22, lL: -0.05, kL: -0.05 }); break;
    // Watering can out in front, tipping it now and then
    case 'tend': Object.assign(p, { aR: 1.05 + breathe * 0.02, eR: 0.5, aRx: 0, w: -1.5 - max(0, sin(t * 0.8)) * 0.5, aL: 0.2, eL: 0.6, lean: 0.12, head: 0.3, look: sin(t * 0.8) * 0.15 }); break;
    case 'wind': Object.assign(p, { twist: -0.95, lean: -0.05, aR: 1.5, aRx: 1.2, eR: 1.35, w: 1, wy: 1, aL: 0.9, eL: 0.6, lR: -0.4, lL: 0.6, kL: -0.6, y: -5 }); break;
    case 'cut': Object.assign(p, { twist: 0.95, lean: 0.34, aR: 1.35, aRx: -0.5, eR: 0.15, w: -1.2, wy: -0.6, aL: -0.7, eL: 0.8, lR: 0.85, kR: -0.75, lL: -0.6, kL: -0.15, y: -9, x: 6 }); break;
    case 'back': Object.assign(p, { twist: -0.75 + k * 0.1, lean: 0.3, aR: 1.4, aRx: 1.05, eR: 0.15, w: -1.2, wy: 0.75, aL: 0.6, eL: 1, lL: 0.85, kL: -0.75, lR: -0.6, y: -9, x: 6 }); break;
    case 'finish': Object.assign(p, { twist: 0.5, lean: 0.5, aR: 1.55, aRx: 0, eR: 0, w: -PI / 2, wy: 0, aL: -1, eL: 0.4, lR: 1.05, kR: -0.95, lL: -0.85, kL: -0.1, y: -15, x: 12 }); break;
    case 'heavyWind': Object.assign(p, { twist: -0.5, lean: -0.26, aR: 3 + sin(t * 50) * 0.03 * k, aRx: 0.2, eR: 0.7, w: 0.6, aL: big ? 2.8 : 0.7, eL: 0.7, lR: -0.35, lL: 0.6, kL: -0.5, y: -3 }); break;
    case 'heavy': Object.assign(p, { twist: 0.35, lean: 0.85, aR: 1.15, aRx: 0, eR: 0, w: -1.5, aL: big ? 1.1 : -0.9, eL: 0.2, lR: 1.15, kR: -1.15, lL: -0.7, kL: -0.4, y: -18, x: 10 }); break;
    case 'leap': {
      const tuck=Math.sin(PI*k);
      Object.assign(p,{lean:.21+.16*tuck,head:.04+.11*tuck-.23*k,twist:-.23,
        lR:.19+1.41*tuck,kR:-.36-1.29*tuck,lL:-.34-.2*tuck,kL:-.24-.96*tuck,
        aR:-.2-.42*tuck,eR:.52,w:.13+.37*tuck,aL:1.24*tuck,eL:1.26,aRx:.27,aLx:.17+.6*tuck,
        y:-4+5*tuck,wide:.13});
      break;
    }
    case 'dodge': Object.assign(p, { roll: -min(1, k * 1.18) * PI * 2, y: -20 + sin(min(1, k) * PI) * 12, lean: 1, head: -0.6, aR: 1.3, eR: 1.7, aL: 1.3, eL: 1.7, lR: 1.7, kR: -2.1, lL: 1.7, kL: -2.1 }); break;
    case 'parry': Object.assign(p, { twist: -0.35, lean: 0.12, aR: 1.75, aRx: -0.45, eR: 0.9, w: 0.35, wy: -1.2, aL: 1.3, eL: 1, lR: 0.5, kR: -0.4, lL: -0.5, y: -6 }); break;
    case 'heal': Object.assign(p, { aL: 1.9, eL: 1.5, aLx: -0.4, head: 0.35, lean: -0.05 }); break;
    case 'special': Object.assign(p, k < 0.4 ? { twist: -0.7, aR: 2.6, eR: 1, aL: 1.2, y: -8, lR: 0.5, lL: -0.6, kR: -0.6 } : { twist: 0.55, lean: 0.35, aR: 1.6, eR: 0, w: -PI / 2, aL: -1, y: -10, lR: 0.9, kR: -0.8, lL: -0.8, x: 5 }); break;
    case 'thread': Object.assign(p, { aL: 1.5, eL: 0.35, aLx: 0.3, aR: 1.2, eR: 0.9, twist: 0.3, lean: -0.14, y: p.y - 3 }); break;
    case 'aim': {
      if (arm === 'rifle') {
        Object.assign(p, { aL: 1.62, eL: 0, aLx: 0, twist: p.twist + .3, head: .1, look: -.2, aR: 1.2, eR: .6, aRx: -.2, w: -PI / 2 + .35 });
        break;
      }
      // Lead with the left shoulder and carry the long weapons out of the sight line.
      const kick = Math.sin(Math.min(k * 18, PI)) * Math.exp(-k * 12);
      Object.assign(p, {
        aL: 1.60 - kick * .33, eL: .11 + kick * .78, aLx: 0, twist: -.18, lean: .10 - kick * .08, head: .005, look: -.04,
        aR: -.65, eR: .62, aRx: .32, w: arm === 'pike' ? 2.15 : arm === 'maul' ? -.38 : -.58, wy: .03,
      });
      break;
    }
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
  readonly skin: Skin;
  /** Where shots leave from and threads tie on, in world space. */
  readonly hand = new THREE.Group();
  /** Air moving past a stationary figure, in units of running speed. */
  wind = 0;
  private clothTime=0;
  /** Tip of the blade. */
  readonly tip = new THREE.Group();
  private readonly pose: Pose = { ...REST };
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headJ = new THREE.Group();
  private readonly j: Record<'aR' | 'eR' | 'aL' | 'eL' | 'lR' | 'kR' | 'lL' | 'kL' | 'wrist', THREE.Group>;
  private readonly braid: THREE.Group[] = [];
  private readonly sheets: { sheet: Ribbon; rest: number; lift: number }[] = [];
  private readonly face: THREE.MeshToonMaterial | null = null;
  private readonly expressions?: ReturnType<typeof officerHead>;
  private readonly display?: ReturnType<typeof pipDisplay>;
  private readonly def: FigureLook;
  private readonly side: THREE.Group | null = null;
  private readonly tool?: THREE.Group;
  private readonly duellist?:ReturnType<typeof duelHands>;
  private readonly pilot?:ReturnType<typeof landingHands>;
  private readonly edges:Partial<Record<'L'|'R',BladeTrail>>={};
  private stowed=false;
  /** Aboard ship the weapon stays put away until the player draws it. */
  stow(away:boolean) {
    if(this.stowed===away)return;
    this.stowed=away;
    if(this.tool)this.tool.visible=!away;
    if(this.side)this.side.visible=!away;
  }
  get weapon(): WeaponKind | null {
    const a=this.def.arm;
    return a==='sabre' || a==='pike' || a==='maul' || a==='claws' ? a : null;
  }
  private readonly fist: THREE.Group;
  private readonly hands: Partial<Record<'R' | 'L', THREE.Group>> = {};
  private readonly ankles: Partial<Record<'R' | 'L', THREE.Group>> = {};
  private tablet?: THREE.Group;
  private readonly glove: string;
  private grip?: THREE.Group;
  private behind?: THREE.Group;
  private readonly sidearm?: THREE.Group;
  readonly port?: THREE.Object3D;
  /** The end of the barrel when the gun is levelled, relative to the feet and facing +x. */
  readonly muzzle: THREE.Vector3 | null = null;
  private mood: Mood = 'open';
  private last = new THREE.Vector3();
  private drag = 0;

  constructor(f: FigureLook) {
    this.skin = new Skin(0,true,!!(f.look.gear || f.look.sculpt));
    this.def = f;
    const { look: l, outfit } = f;
    const soft = !!f.soft;
    const regency = outfit === 'regency';
    const vane=f.arm==='twin' && l.sculpt==='tessaly';
    const costume = wardrobe.dress(l, outfit, soft, f.arm !== 'none' && !vane);
    const { suit } = costume;
    this.glove = costume.glove;
    const fingers=f.landing && !!this.weapon && !costume.robot;
    const sleeve=fingers?{...costume,grip:false}:costume;
    const key = JSON.stringify([l, outfit, soft, !!f.helmet]);
    const group = () => new THREE.Group();
    this.j = { aR: group(), eR: group(), aL: group(), eL: group(), lR: group(), kR: group(), lL: group(), kL: group(), wrist: group() };
    const { hips, torso, headJ, j } = this;
    // Stable pivot names also define the mapping for the Blender posing rig.
    this.body.name = 'Root';
    hips.name = 'Pelvis';
    torso.name = 'Chest';
    for (const side of ['L','R'] as const) {
      j[`a${side}`].name = 'Upper arm.'+side;
      j[`e${side}`].name = 'Forearm.'+side;
      j[`l${side}`].name = 'Thigh.'+side;
      j[`k${side}`].name = 'Shin.'+side;
    }
    this.root.add(this.body);
    this.body.add(hips);
    hips.add(torso);
    headJ.name = 'Head joint';
    torso.add(headJ);
    this.root.scale.setScalar(f.size ?? 1);
    hips.add(part(this.skin, `hips:` + key, (k) => wardrobe.hips(k, costume)));
    torso.position.y = 5;
    torso.add(part(this.skin, `torso:` + key + (f.onAir ? ':radio' : ''), (k) => wardrobe.torso(k, costume, false, f.onAir)));
    const helmed = l.style === 'helm' || outfit === 'hollow';
    headJ.position.set(1.2, helmed ? 46 : 49.2, 0);
    if (l.gear && !f.helmet) headJ.position.y += { sash:.27, satchel:.81, harness:.14, tools:.24 }[l.gear];
    const child = (outfit === 'duffle'||outfit==='jersey') && (l.age ?? .5) < .2;
    headJ.scale.setScalar(l.style === 'robot' ? 0.94 : helmed ? 0.72 : child ? .671 : l.gear && !f.helmet ? .557 : .585);
    if (l.gear && !f.helmet) headJ.scale.y *= 1.041;
    if (child) headJ.position.y += 1.56;
    if(l.sculpt==='tessaly')headJ.position.y+=1.96;
    if (outfit === 'hollow') {
      headJ.add(part(this.skin, `hollowhead:${l.trim}`, (k) => {
        k.ball(16, 16.5, 16, '#8a94a4', { gloss: 0.4 });
        k.ball(12, 12, 13, '#0a0f1c', { at: [5, 0, 0], gloss: 1 });
        for (const z of [-5, 5]) k.ball(1.6, 2.6, 2.4, l.trim, { at: [16.4, 1, z], glow: 2.8, n: 10 });
        k.lock([[14, 10, -3], [17, 3, 0], [15, -8, 5]], 0.9, l.trim, { glow: 1.6 });
      }));
    } else {
      const crown = l.style !== 'helm' ? undefined : f.arm === 'twin' ? 'Crest' : f.arm === 'lance' ? 'Fin' : f.arm === 'shield' ? 'Rampart' : 'Scout';
      headJ.add(part(this.skin, `head:${key}:${crown ?? ''}`, (k) => head(k, l, soft, f.helmet, crown)));
      if (l.style === 'robot') this.display = pipDisplay(headJ, this.skin);
      else if (l.gear || l.sculpt) {
        this.expressions = officerHead(headJ, this.skin, l.gear ?? l.sculpt!, faceTexture(l, soft, 'open'), !!f.helmet);
        this.face = this.expressions.face;
      }
      else if (l.style !== 'helm') {
        this.face = new THREE.MeshToonMaterial({ gradientMap: cel, map: faceTexture(l, soft, 'open'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        headJ.add(new THREE.Mesh(faceMask(soft, l.face?.jaw), this.face));
      }
    }

    const reach = outfit === 'plate' ? 14.2 : regency ? 13.5 : l.gear ? wardrobe.dressShoulder(soft) : soft ? 11.4 : 13.2;
    for (const z of [1, -1]) {
      const [shoulder, elbow, hip, knee] = z > 0 ? [j.aR, j.eR, j.lR, j.kR] : [j.aL, j.eL, j.lL, j.kL];
      shoulder.position.set(-0.6, SHOULDER, z * reach);
      elbow.position.y = -UPPER;
      torso.add(shoulder);
      shoulder.add(elbow, part(this.skin, `arm:${key}:${z}`, (k) => wardrobe.upperArm(k, z, costume)));
      elbow.add(part(this.skin, `fore:${key}:${z}:${sleeve.grip}`, (k) => wardrobe.foreArm(k, z, sleeve)));
      if (!vane && !costume.grip && !costume.robot) {
        const hand = part(this.skin, `open hand:${costume.glove}:${z}:${l.gear || l.sculpt ? outfit + soft : ''}`, k => wardrobe.hand(k, z, costume));
        // The patterns are cut in elbow space. A wrist pivot lets the
        // glove lie flat for a salute without twisting the entire sleeve.
        const socket = group();
        socket.name = z > 0 ? 'Hand.R' : 'Hand.L';
        socket.position.y = -cuffLength;
        hand.position.y = cuffLength;
        this.hands[z > 0 ? 'R' : 'L'] = socket;
        socket.add(hand);
        elbow.add(socket);
      }
      hip.position.set(0, -2, z * 5.1);
      knee.position.y = -THIGH;
      hips.add(hip);
      hip.add(knee, part(this.skin, `thigh:${key}:${z}`, (k) => wardrobe.thigh(k, z, costume)));
      const hinged = !!(f.walking || l.gear || l.sculpt || regency);
      knee.add(part(this.skin, `shin:${key}:${z}:${hinged}`, (k) => wardrobe.shin(k, z, costume, hinged)));
      if (hinged) {
        const ankle = group();
        this.ankles[z > 0 ? 'R' : 'L'] = ankle;
        ankle.name = z > 0 ? 'Ankle.R' : 'Ankle.L';
        ankle.position.y = -25;
        const foot = regency ? part(this.skin, `spur:${key}:${z}`, k=>regencyKit(k,'Spur',l,z))
          : part(this.skin, 'boot:' + key, (k) => wardrobe.foot(k, costume));
        if (!regency) foot.position.y = 25;
        ankle.add(foot);
        knee.add(ankle);
      }
    }

    // Right hand: the blade. Left hand: the sidearm, shown while shooting.
    j.wrist.position.set(0.6, -FORE, 0);
    j.eR.add(j.wrist);
    j.wrist.name = 'Grip.R';
    if (f.arm !== 'none') {
      this.tool=vane ? part(this.skin,'w:Drawn',k=>regencyKit(k,'Drawn')) : part(this.skin, `w:${f.arm}:${f.weaponBase ?? f.arm}:${f.glow ?? 0}`, k=>weapon(k, f.arm, f.glow, f.weaponBase));
      j.wrist.add(this.tool);
      this.tool.name='Weapon.R';
    }
    if (f.arm==='pike' || f.arm==='lance') this.tip.position.set(106,0,0);
    else if (f.arm==='sabre') this.tip.position.set(66,6,0);
    else if (f.arm==='maul') this.tip.position.set(64,-13,0);
    else if (f.arm==='claws') this.tip.position.set(38,-3,0);
    else if (f.arm==='twin') this.tip.position.fromArray(vane ? swordEnds.Drawn : swordEnds.twin);
    else this.tip.position.set(62,0,0);
    (this.tool??j.wrist).add(this.tip);
    if (f.arm === 'twin' && !vane) j.wrist.add(mark('edge', 41, -9.6, 0));
    this.fist = group();
    this.fist.name='Grip.L';
    this.fist.position.set(0.6, -FORE, 0);
    j.eL.add(this.fist);
    this.hand.position.set(24, 3, 0);
    this.fist.add(this.hand);
    if (f.arm === 'claws' || f.arm === 'twin') {
      const off = vane ? part(this.skin,'w:Parrying',k=>regencyKit(k,'Parrying')) : part(this.skin, `w:${f.arm}:${f.weaponBase ?? f.arm}:${f.glow ?? 0}`, (k) => weapon(k, f.arm, f.glow, f.weaponBase));
      this.fist.add(off);
      this.side = off; off.name='Weapon.L';
      if(vane)this.duellist=duelHands(this,j.wrist,this.fist,off);
    }
    if(fingers)this.pilot=landingHands(this,j.wrist,this.fist,this.glove);
    if (f.arm === 'shield') this.fist.add(part(this.skin, 'bigshield:' + key, k=>regencyKit(k,'Bastion',l)));
    if (f.gun && f.gun !== 'none') {
      const g = part(this.skin, `gun:${f.gun}:${f.gunBase ?? f.gun}:${f.gunGlow??0}`, (k) => gun(k, f.gun as GunKind, f.gunGlow, f.gunBase));
      this.sidearm = g;
      this.port = mark('gun', ports[f.gun], 3.4, 0);
      g.add(this.port);
      this.fist.add(g);
    }

    // Each tail is a continuous pleated mesh. The chain under the braid stays articulated.
    const hang = (parent: THREE.Group, at: [number, number, number], cut: ConstructorParameters<typeof Ribbon>[1], rest: number, lift: number) => {
      const sheet = new Ribbon(this.skin, cut);
      sheet.root.position.set(...at);
      parent.add(sheet.root);
      this.sheets.push({ sheet, rest, lift });
    };
    if (f.cape && l.sculpt==='maro') hang(torso,[-11.71,34.71,0],{
      n:16,len:4.88,wide:t=>14.14+11.9*t,color:'#34477d',tip:'#202548',
      folds:4,fold:2.21,wrap:41,hem:2.56,command:true,
    },.187,.78);
    else if(f.cape && l.sculpt==='tessaly')hang(torso,[-10.6,32.5,0],{
      n:15,len:5.78,wide:t=>13.71+9.74*t,color:'#ae2447',tip:'#621238',
      folds:4,fold:2.32,wrap:44,hem:.84,regency:true,
    },.234,.78);
    else if (f.cape) hang(torso, [-10, 32, 0], {
      n: 8, len: 9.7, wide: (t) => 13 + 9 * t, color: f.cape, tip: shade(f.cape, -0.5), folds: 5, fold: 1.4, wrap: 25, hem: -4,
    }, 0.16, 0.82);
    if (f.scarf) {
      const wool = outfit === 'duffle'||outfit==='jersey';
      const cloth = f.scarf;
      if (!l.gear) torso.add(part(this.skin, `scarf:${cloth}:${wool}`, (k) => {
        k.torus(6.3, 1.6, cloth, { at: [0.2, 35.6, 0], rot: [PI / 2, 0.16, 0], n: 24 });
        k.torus(6.15, 1.4, shade(cloth, 0.1), { at: [0.6, 37.2, 0], rot: [PI / 2, 0.06, 0], n: 24 });
        if (!wool) return;
        // Gather over the hood before the two free ends catch the wind.
        for (const s of [-1,1]) {
          k.limb([-5.6,36.21,s*2.83],[-11.64,35.12,s*3.26],2.76,2.44,shade(cloth,s*.08), {n:12});
          k.ball(1.67,1.84,2.54,shade(cloth,s*.08),{at:[-11.4,35.12,s*3.26],bare:true});
        }
        k.ball(2.96,2.26,3.55,shade(cloth,-.16),{at:[-7.53,36.11,0],n:12});
      }));
      for (const s of [-1, 1]) hang(torso, wool ? [-11.53,35.23,s*3.26] : [-6.4, 36, s * 3.3], {
        n: 8, len: l.gear ? 6 + s : 6.9 + s, wide: (t) => 2.5 + t * 1.4, color: shade(f.scarf, s * 0.08), tip: shade(f.scarf, -0.28), fold: l.gear ? .9 : .7, folds: wool || l.gear ? 2 : 1, hem: -2,
      }, (l.gear ? .36 : .55) + s * 0.09, 1.4);
    }
    if (l.extra === 'circlet') for(const z of [-1,1]) hang(torso, [-6.4,31,13*z],{
      n:11,len:7.6,wide:(t)=>3.4+8*t, color:'#eaedf9',tip:'#7ad0e2', folds:3,fold:.84,hem:-6
    },.41,.5);
    else if (outfit === 'duffle') hang(hips, [-10.3, 3, 0], {
      n: 4, len: 4.89, wide: t => 12 + t * 5, wrap: 10, fold: .97, folds: 4, color: suit, tip: shade(suit,-.22), hem: 1.2,
    }, f.walking ? .31 : .17, .6);
    else if (outfit === 'coat' && !costume.robot) hang(hips, [-7.8, 3, 0], {
      n: 5, len: f.walking ? 6.7 : 8.3, wide: (t) => 13 + t * 6, wrap: 12, fold: 0.85, folds: 4, color: suit, tip: shade(suit, -0.32), hem: 3,
    }, f.walking ? .42 : .16, 0.65);
    if (regency) for (const z of [-6, 6]) hang(hips, [3, 3, z], {
      n: 3, len: 7.3, wide: (t) => 4.3 - t, color: shade(l.coat, 0.1), hem: 3,
    }, -0.3, 0.16);
    if (l.style === 'braid' && !f.helmet) {

      let on: THREE.Object3D = headJ;
      for (const i of [0,1,2,4,6]) {
        const g = group();
        g.name = 'Braid.'+String(this.braid.length+1).padStart(2,'0');
        if (i) g.position.y = -8;
        else {
          g.position.set(-17.67, .9, 1.4);
          g.scale.setScalar(.616);
        }
        g.add(part(this.skin, `braid:${l.hair}:${i}`, (k) => braidLink(k, l.hair, i)));
        on.add(g);
        this.braid.push(g);
        on = g;
      }

    }
    if (f.arm === 'rifle') this.j.wrist.add(mark('gun', 49, 1, 0));
    const [muzzle] = marks(this.root, 'gun');
    if (muzzle && !this.sidearm) {
      this.play('aim', 0, 0, 1e3);
      this.root.updateMatrixWorld(true);
      this.muzzle = muzzle.getWorldPosition(new THREE.Vector3());
    }
    this.play('idle', 0, 0, 1e3);
  }

  restMood: Feel = 'calm';
  private portrait = false;
  /** Rounded vowels, teeth and open vowels can have the same sound level.
   * Preserve that distinction through to the sculpt and the lip contour. */
  speak(feel: Feel, level: number, blink: boolean, lip?: Mouth): void {
    const part = lip == null ? (level>.6 ? 'talk' : level>.25 ? 'oh' : null)
      : !lip ? null : lip===3 || lip===4 ? 'oh' : 'talk';
    this.setMood(`${feel}:${part ?? (blink ? 'shut' : 'open')}`, false, level, blink, lip);
  }

  setMood(m: Mood, portrait = false, level?: number, blink = false, lip?: Mouth): void {
    this.expressions?.pose(m, level, blink, lip);
    if (m === this.mood && portrait === this.portrait) return;
    this.mood = m;
    this.portrait = portrait;
    if (this.face) this.face.map = faceTexture(this.def.look, !!this.def.soft, m, portrait);
  }

  /** Prepare the same expression sheets used by setMood without posing
   * the actor or changing the expression visible on the first frame. */
  prepareFace(gl: THREE.WebGLRenderer, feel?: Feel): void {
    if (!this.face) return;
    const look = this.def.look;
    const soft = !!this.def.soft;
    if (this.expressions) {
      gl.initTexture(faceTexture(look,soft,`${feel ?? this.restMood}:open`));
      return;
    }
    if (!feel) {
      gl.initTexture(faceTexture(look, soft, `${this.restMood}:shut`));
      if (this.restMood !== 'calm') gl.initTexture(faceTexture(look, soft, `${this.restMood}:open`));
      return;
    }
    for (const part of ['open', 'shut', 'talk', 'oh'] as const) gl.initTexture(faceTexture(look, soft, `${feel}:${part}`));
  }

  /** Rigid parts can share one submission. Hair, faces, articulated props
   * and fabric keep their own uniforms or dynamic vertex buffers. */
  costumeParts(visit: (part: THREE.Mesh) => void): void {
    const collect = (o: THREE.Object3D) => {
      if (o === this.headJ || o === this.tablet || this.sheets.some(({ sheet }) => o === sheet.root)) return;
      if (o instanceof THREE.Mesh) visit(o);
      else o.children.forEach(collect);
    };
    collect(this.root);
  }

  /** A scene partner's eye line in world space. +X is forward on every head. */
  eyes(point: THREE.Vector3): THREE.Vector3 {
    return this.headJ.getWorldPosition(point);
  }

  /** A moving attachment on the head in sculpt coordinates, e.g. a
   * headset. The physical prop follows the same animation as the ears. */
  headPoint(x: number, y: number, z: number): THREE.Vector3 {
    return this.headJ.localToWorld(new THREE.Vector3(x,y,z));
  }

  headRotation(out:THREE.Quaternion): THREE.Quaternion {
    return this.headJ.getWorldQuaternion(out);
  }

  private readonly gaze = new THREE.Vector3();
  private directed = false;

  /** Iris travel in painted face coordinates. Positive X follows a positive
   * head yaw, positive Y looks up. A little sclera remains on either side. */
  glance(x:number,y:number):void {
    this.expressions?.gaze.set(THREE.MathUtils.clamp(x,-1.18,1.18),THREE.MathUtils.clamp(y,-.49,.47));
  }

  updraft(light:number,lift:number,wake:number) {
    this.expressions?.updraft(light,lift,wake);
  }

  tear(amount:number,travel:number,alongLash=0) {
    this.expressions?.tear.set(amount,travel,alongLash);
  }

  /** A partner in the same shot can draw the eyes before a full head turn.
   * Do not override explicitly directed sight lines or look behind the head. */
  follow(point:THREE.Vector3):void {
    if (!this.expressions || this.directed) return;
    const v = this.headJ.worldToLocal(this.gaze.copy(point));
    v.x-=14;
    if (v.x<2 || v.x<.54*Math.abs(v.z)) return;
    this.glance(Math.atan2(-v.z,v.x)*1.42,Math.atan2(v.y,Math.hypot(v.x,v.z))*1.38);
  }

  /** Neck turn relative to the coat. Used on the radio and in the portrait studio. */
  faceDirection(yaw: number, pitch: number, roll: number): void {
    this.headJ.rotation.set(roll, yaw, pitch, 'YZX');
    this.directed = true;
  }

  /** Angles relative to the feet. Counter the change of weight at the
   * waist so an eyeline can be held through a gesture or a bank. */
  holdDirection(yaw: number, pitch: number, roll: number): void {
    this.faceDirection(yaw-this.torso.rotation.y, pitch-this.torso.rotation.z,
      roll-this.hips.rotation.x-this.torso.rotation.x);
  }

  /** Add a turn above the belt to the current pose. Leave the feet planted,
   * then solve eyelines and both arms from this new shoulder position. */
  leanTowards(turn: number, lean = 0, tilt = 0): void {
    this.torso.rotation.y += turn;
    this.torso.rotation.z -= lean;
    this.torso.rotation.x += tilt;
  }

  /** Aim from the neck in torso coordinates so breathing and bracing don't
   * pull an officer's gaze off a monitor. Keep the roll of the performance. */
  lookAtPoint(point: THREE.Vector3, nod = 0): void {
    const v = this.torso.worldToLocal(this.gaze.copy(point)).sub(this.headJ.position);
    const yaw = Math.atan2(-v.z, v.x);
    const pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)) + nod;
    this.faceDirection(yaw, pitch, this.headJ.rotation.x);
    // Counter-rotate during reply nods to keep the speaker in view.
    this.glance(.32*sin(yaw),.19*sin(pitch)-nod*2.41);
  }

  /** Contact hands are modelled on the shared prop. Connect the cuff to its wrist socket. */
  reach(side: 'R' | 'L', target: THREE.Vector3, pole: THREE.Vector3): void {
    const hand = this.hands[side];
    if (!hand && !this.duellist) return;
    if(hand)hand.visible = false;
    placeArm(this.j[`a${side}`], this.j[`e${side}`], this.torso.worldToLocal(target), pole);
  }

  /** Aim an elbow past a real obstacle such as the lip of a desk. */
  reachFrom(side: 'R' | 'L', target: THREE.Vector3, elbow: THREE.Vector3): void {
    const pole=this.torso.worldToLocal(elbow).sub(this.j[`a${side}`].position);
    this.reach(side,target,pole);
  }

  cuff(side:'L'|'R'):THREE.Vector3 {
    return this.j[`e${side}`].localToWorld(new THREE.Vector3(0,-cuffLength,0));
  }

  /** Rest on the right knee with the boot folded behind it. The left foot
   * stays flat. Both leg chains meet the same pelvis, even during a bow. */
  kneel(bow:number,turn:number,fall:number,weight=1):void {
    const { j }=this, base=58.77+(34.36-58.77)*weight;
    this.body.position.x=0;
    this.hips.position.y=base;
    this.hips.rotation.set(0,0,0);
    this.torso.rotation.set(-.06,turn,-bow);
    const right=.19-.33*weight;
    const kneecap=base-2-THIGH*Math.cos(right);
    const folded=-Math.acos((kneecap-(5.58+5.86*weight))/25);
    j.lR.rotation.set(-.115,0,right);
    j.kR.rotation.z=folded-right;
    this.ankles.R!.rotation.set(.115,-.1,-1.37*weight-folded);
    const h=base-2-5.58;
    const step=5+27.5*weight;
    const knee=-Math.acos((h*h+step*step-THIGH*THIGH-625)/(50*THIGH));
    const thigh=Math.atan2(step,h)-Math.atan2(25*sin(knee),THIGH+25*cos(knee));
    j.lL.rotation.set(.125,0,thigh);
    j.kL.rotation.z=knee;
    this.ankles.L!.quaternion.copy(j.lL.quaternion).multiply(j.kL.quaternion).invert();
    this.ankles.L!.rotateY(.14);
    // The shoulder descends almost a full boot length. The lower
    // pleats swing out over the heel and fold back toward the deck.
    for(const {sheet} of this.sheets)if(sheet.regency && weight>0){
      let previous=0,side=0;
      for(let i=0;i<sheet.bend.length;i++){
        const u=i/(sheet.bend.length-1);
        const phase=this.clothTime*2.46-u*5.37;
        const angle=bow-.79+.129*sin(u*2*PI-.63)+.051*sin(phase);
        const drift=.071*cos(phase-.87)+.033*sin(phase*1.41+.8);
        sheet.bend[i]=THREE.MathUtils.lerp(sheet.bend[i]!,angle-previous,weight);
        sheet.sway[i]=THREE.MathUtils.lerp(sheet.sway[i]!,drift-side,weight);
        previous=angle;
        side=drift;
      }
      sheet.settle();
    }
    // Brace the free wrist just outside the raised knee.
    placeArm(j.aL,j.eL,new THREE.Vector3(23-fall*5,3.7+fall*3.6,-15),
      new THREE.Vector3(-.2,-.97,-.68));
  }

  /** Stand out of the kneeling pose. Keep the leading heel down until
   * the trailing boot can take the weight, then step back into brace. */
  standFromKnee(u:number,bow:number,sink:number,lean:number,turn:number):void {
    const {smoothstep:step,lerp}=THREE.MathUtils;
    const gather=step(u,.076,.53), settle=step(u,.53,.983);
    const finish=step(u,.35,1);
    const push=10.8*step(u,0,.4)*(1-step(u,.42,.97));
    this.kneel(lerp(bow,lean,finish),lerp(.12,turn,finish),0,1-u);
    this.torso.rotation.x=-.06*(1-finish);
    this.body.position.x=push;
    const base=lerp(34.36,HIP-sink,u);
    this.hips.position.y=base;
    const rear=-.14;
    const shin=-Math.acos((34.36-2-THIGH*cos(rear)-11.44)/25);
    const p=this.pose;
    for(const side of ['R','L'] as const){
      const right=side==='R', phase=right?gather:settle;
      const opening=right?-.115:.125, landing=right?-p.wide:p.wide;
      const hip=p[`l${side}`];
      const land=THIGH*sin(hip)+25*sin(hip+p[`k${side}`]);
      const x=lerp(right?THIGH*sin(rear)+25*sin(shin):32.5,land,phase)-push;
      const up=(right?6.72:5.56)*sin(PI*phase);
      // Hold both deck coordinates fixed during stance. If the hip
      // angle were held instead, the ankle would skate sideways.
      const drop=32.36-(right?11.44:5.58);
      const footY=lerp(32.36-drop*cos(opening),5.58,phase)+up;
      const z=lerp(drop*sin(opening),(HIP-sink-2-5.58)*Math.tan(landing),phase);
      const spread=Math.atan2(z,base-2-footY);
      const y=Math.hypot(z,base-2-footY);
      const knee=-Math.acos(THREE.MathUtils.clamp((x*x+y*y-THIGH*THIGH-625)/(50*THIGH),-1,1));
      const thigh=Math.atan2(x,y)-Math.atan2(25*sin(knee),THIGH+25*cos(knee));
      const leg=this.j[`l${side}`],calf=this.j[`k${side}`];
      leg.rotation.set(spread,0,thigh);
      calf.rotation.set(0,0,knee);
      const boot=this.ankles[side]!;
      boot.quaternion.copy(leg.quaternion).multiply(calf.quaternion).invert();
      boot.rotateY(right?-.12:.12+.02*(1-settle));
      if(right){
        boot.rotateZ(-1.37*(1-gather));
        if(gather<1)boot.quaternion.slerp(new THREE.Quaternion().setFromEuler(
          new THREE.Euler(.115,-.1,-1.37-shin)),1-gather);
      }
    }
  }

  /** The short sword falls on the court. The long one still supports
   * her when the two start to speak, up to the first shot of the aftermath. */
  yieldBlades(k:number,t:number) {
    const weight=THREE.MathUtils.smoothstep(k,.09,.68);
    const breath=.017*sin(3.2*t);
    this.kneel(.07+.301*weight+breath,.12*weight,0,weight);
    const glance=THREE.MathUtils.smoothstep(k,.63,1);
    this.holdDirection((.071-.302*glance)*weight,-.06-.256*weight+.282*glance+breath,-.085*weight);
    this.glance(-.15*glance,.24*glance);
    this.duellist?.lower(k);
  }

  /** A small jump at the harbor. Keep the feet down for anticipation and
   * landing. During the ballistic part the entire pose leaves the ground. */
  welcomeSun(left:number,right:number,crouch:number,lift:number,sway:number) {
    const {j}=this;
    // The crowd rig has a fixed boot. Roll onto the toe as the knee folds.
    const thigh=.058+.73*crouch, shin=-.064-.47*crouch-.016*lift;
    j.lR.rotation.z=j.lL.rotation.z=thigh;
    j.kR.rotation.z=j.kL.rotation.z=shin-thigh;
    this.torso.rotation.z=-.31*crouch+.036*sway;
    this.hips.position.y=2.21+THIGH*cos(thigh)+SHIN*cos(shin)-12.5*sin(shin)+lift;
    j.aR.rotation.set(-.14+.62*right,.06*sway,-.21+2.99*right-.27*crouch);
    j.aL.rotation.set(.14-.61*left,.14*sway,-.23+2.86*left-.31*crouch);
    j.eR.rotation.z=.3+.106*sway;
    j.eL.rotation.z=.34-.17*sway;
  }

  bendKnees(sink:number,lean:number,turn:number) {
    this.hips.position.y=HIP-sink;
    this.torso.rotation.set(0,turn,-lean);
    this.plant();
    this.j.aR.rotation.set(-.14,0,lean-.37);
    this.j.eR.rotation.z=.32;
  }

  /** A complete stride measured in body units. Solve knees to a planted
   * ankle and keep each sole level through stance, even on short strides. */
  walk(phase: number, stride: number, lean: number): void {
    const a = 2 * PI * phase;
    const height = HIP - 3.6 - 1.17 * cos(2 * a - .39);
    this.hips.position.y = height;
    this.hips.rotation.set(0, 0, 0);
    this.torso.rotation.set(.047 * sin(a), .09 * cos(a), -lean + .021 * sin(2*a));
    for (const side of ['R', 'L'] as const) {
      const sign = side === 'R' ? 1 : -1;
      const step = footfall(phase + (sign === 1 ? 0 : .5), stride);
      const down = height - 2 - 5.5 - step.lift;
      const reach = min(THIGH + 25, Math.hypot(step.x, down));
      const bend = Math.acos(min(1, (reach * reach + THIGH * THIGH - 625) / (2 * THIGH * reach)));
      const hip = Math.atan2(step.x, down) + bend;
      const knee = -bend - Math.asin(THIGH * sin(bend) / 25);
      this.j[`l${side}`].rotation.set(0, 0, hip);
      this.j[`k${side}`].rotation.z = knee;
      this.ankles[side]!.rotation.z = step.pitch - hip - knee;
      this.j[`a${side}`].rotation.set(-sign*.11, 0, -.13 - sign*.28*cos(a-.24));
      this.j[`e${side}`].rotation.z = .32 + .09*sin(a);
    }
  }

  /** Place each boot on its own deck mark while the body turns. Solve in
   * the actor's frame so a planted heel stays still through the pivot. */
  stepTo(height:number,feet:Record<'L'|'R',{at:THREE.Vector3;turn:number;pitch:number}>):void {
    const {j,hips}=this;
    this.body.position.set(0,0,0);
    hips.rotation.set(0,0,0);
    hips.position.y=0;
    const sides=['R','L'] as const;
    const marks=sides.map(side=>{
      const foot=feet[side];
      const hip=j[`l${side}`];
      const v=hips.worldToLocal(foot.at.clone()).sub(hip.position);
      const limit=Math.sqrt(max(1,(THIGH+24.97)**2-v.x*v.x-v.z*v.z));
      height=min(height,limit+v.y);
      return {foot,hip,v,side};
    });
    hips.position.y=height;
    for(const {foot,hip,v,side} of marks){
      const down=height-v.y,vertical=Math.hypot(down,v.z);
      const knee=-Math.acos(THREE.MathUtils.clamp((v.x*v.x+vertical*vertical-THIGH*THIGH-625)/(50*THIGH),-1,1));
      const thigh=Math.atan2(v.x,vertical)-Math.atan2(25*sin(knee),THIGH+25*cos(knee));
      hip.rotation.set(-Math.atan2(v.z,down),0,thigh);
      const shin=j[`k${side}`];
      shin.rotation.set(0,0,knee);
      const ankle=this.ankles[side]!;
      ankle.quaternion.copy(hip.quaternion).multiply(shin.quaternion).invert();
      ankle.rotateY(foot.turn-this.root.rotation.y);
      ankle.rotateZ(foot.pitch);
    }
  }

  /** Running stride with a flight phase between contacts. The planted
   * ankle travels back by the exact forward displacement. The return
   * path tucks the heel first and swings the knee through afterwards. */
  sprint(phase:number,stride:number,lean:number) {
    const a=2*PI*(phase-.17);
    const height=56.05-3.14*cos(2*a);
    this.hips.rotation.set(0,0,0);
    this.hips.position.y=height;
    this.torso.rotation.set(.073*cos(a),.154*sin(a),-lean-.043*sin(2*a));
    for (const side of ['R','L'] as const) {
      const sign=side==='R'?1:-1;
      const p=phase+(sign>0?0:.5);
      const u=p-Math.floor(p),d=Math.max(0,(u-.34)/.66);
      const arc=sin(PI*d);
      const lift=arc*arc*(21.2+7.43*sin(2*d*PI));
      const x=stride*(.17-u+d*d*(3-2*d))-.067*stride*arc*arc*sin(2*PI*d);
      const h=height-7.5-lift;
      const length=Math.min(THIGH+24.999,Math.hypot(x,h));
      const hip=Math.atan2(x,h)+Math.acos(THREE.MathUtils.clamp((length*length+THIGH*THIGH-625)/(2*THIGH*length),-1,1));
      const knee=-Math.acos(THREE.MathUtils.clamp((length*length-THIGH*THIGH-625)/(50*THIGH),-1,1));
      const pitch=-arc*arc*(.61+.82*cos(PI*d));
      this.j[`l${side}`].rotation.set(0,0,hip);
      this.j[`k${side}`].rotation.set(0,0,knee);
      this.ankles[side]!.rotation.set(0,0,pitch-hip-knee);
      this.j[`a${side}`].rotation.set(-sign*.232,.02,-.33+sign*.81*sin(a+.21));
      this.j[`e${side}`].rotation.z=1.13+sign*.21*sin(a-.58);
    }
  }

  /** Dress uniform poses from the illustrated officer portraits. The
   * palm's back and the fingertips define the wrist basis in chest space.
   * Solve both sleeves, then ease the result into or out of the salute. */
  portraitStance(weight=1): void {
    const id=this.def.look.gear;
    if (!id || !this.hands.L || !this.hands.R || this.def.outfit!=='uniform' || weight<=0) return;
    type V = [number,number,number];
    const set=(side:'L'|'R', target:V, pole:V, fingers:V, back:V) => {
      const a=this.j[`a${side}`], b=this.j[`e${side}`], wrist=this.hands[side]!;
      const start=a.quaternion.clone(), bent=b.quaternion.clone();
      placeArm(a,b,new THREE.Vector3(...target),new THREE.Vector3(...pole));
      const y=new THREE.Vector3(...fingers).normalize().negate();
      const z=new THREE.Vector3(...back).multiplyScalar(side==='R'?1:-1);
      const x=y.clone().cross(z).normalize();
      z.crossVectors(x,y);
      const basis=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
      const goal=a.quaternion.clone().multiply(b.quaternion).invert().multiply(basis);
      wrist.quaternion.slerp(goal,weight);
      a.quaternion.slerp(start,1-weight);
      b.quaternion.slerp(bent,1-weight);
    };
    if (id==='sash') {
      set('R',[-12.91,3.13,4.93], [-.74,-.52,.98],[-.18,.18,-.98],[-1,.1,.11]);
      set('L',[-11.21,6.37,-4.23], [-.63,-.61,-1], [.18,-.13,.96],[-1,-.15,.11]);
    } else if(id==='satchel') {
      set('L',[12.18,7.42,4.97],[.43,-1,-.43],[-.46,.15,.88],[.96,-.28,.33]);
      set('R',[16.43,15.37,-5.81],[.42,-1,.38],[-.2,.39,-.94],[.98,.31,.04]);
    } else if(id==='harness') {
      set('L',[14.47,28.69,-13.47],[.43,-1,-.43],[-.28,.647,.754],[.88,.08,.26]);
    } else {
      set('R',[12.92,4.97,8.14],[-.33,-.52,1.18],[.23,-.13,-.91],[1,.17,.2]);
    }
  }

  /** Raise the open palm to the pendant, easing from the current gesture. */
  handToHeart(k: number): void {
    if (k <= 0) return;
    const { aR, eR } = this.j;
    const shoulder = aR.quaternion.clone(), elbow = eR.quaternion.clone();
    placeArm(aR,eR,new THREE.Vector3(13.35,17.8,4.5),new THREE.Vector3(.08,-1,.4));
    eR.rotateY(2.13);
    const socket = this.hands.R;
    if (socket) {
      const up = new THREE.Vector3(0,.884,.467).normalize();
      const back = new THREE.Vector3(1,-.05,.09).normalize();
      const fingers = back.clone().cross(up).normalize();
      const palm = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers.clone().cross(back),fingers,back));
      socket.quaternion.slerp(aR.quaternion.clone().multiply(eR.quaternion).invert().multiply(palm), k);
    }
    aR.quaternion.slerp(shoulder, 1-k);
    eR.quaternion.slerp(elbow, 1-k);
  }

  /** Hands stay on the bar while the body moves with the impact. */
  braceAt(bar:THREE.Group):void {
    const grip=this.grip??=railGloves(this.skin,this.glove);
    grip.visible=true;
    if(!grip.parent)this.root.add(grip);
    grip.position.copy(this.root.worldToLocal(bar.getWorldPosition(new THREE.Vector3())));
    grip.quaternion.copy(this.root.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(bar.getWorldQuaternion(new THREE.Quaternion()));
    grip.scale.setScalar(1 / this.root.getWorldScale(new THREE.Vector3()).x);
    for(const side of ['L','R'] as const)this.reach(side,grip.localToWorld(barWrist(side)),new THREE.Vector3(-.66,-1,side==='R'?.29:-.29));
  }

  private read(t: number) {
    if (!this.tablet) {
      this.tablet = reader(this.skin, this.glove);
      this.torso.add(this.tablet);
    }
    const pad = this.tablet;
    pad.visible = true;
    pad.position.set(29.3, 16.3 + .51 * sin(t * 1.47), .84 * sin(t * .86));
    pad.rotation.set(.026 * cos(t * .95), .012, .67 + .054 * sin(t * 1.24));
    for (const side of ['L', 'R'] as const) {
      this.reach(side, pad.localToWorld(padWrist(side)), new THREE.Vector3(-.1, -1, side === 'R' ? .28 : -.28));
    }
  }

  private atEase() {
    if (!this.behind) {
      this.behind=handsBehind(this.skin,this.glove);
      this.torso.add(this.behind);
    }
    this.behind.visible=true;
    for (const side of ['R','L'] as const) {
      this.hands[side]!.visible=false;
      placeArm(this.j[`a${side}`], this.j[`e${side}`], restWrist(side), new THREE.Vector3(-.62,-.47,side==='R'?1.13:-1.13));
    }
  }

  /** `run` is signed: negative means stepping backwards while facing forward. */
  play(anim: Anim, k: number, t: number, dt: number, run = 0, feel: Feel = 'calm', attack?: Attack | TwinStroke, lower=0): void {
    const edge = attack && 'index' in attack ? attack : null;
    const twin = attack && 'pose' in attack ? attack : null;
    const stroke = edge && this.weapon ? motion(this.weapon,edge) : null;
    this.display?.(this.mood, dt);
    this.directed=false;
    const reading = anim==='read' || anim==='tinker' || anim==='work' || anim==='pore';
    if (reading) {
      const row = ((t*1.13)%1+1)%1;
      this.glance(.76*(row-.5)-.76*THREE.MathUtils.smoothstep(row,.92,1),-.31);
    } else if (anim==='talk') {
      const aside = THREE.MathUtils.smoothstep(k,.08,.135)-THREE.MathUtils.smoothstep(k,.36,.424);
      this.glance((feel==='sad'?-.45:.23)*aside, (feel==='sad'?-.38:.073)*aside);
    } else this.glance(0,0);
    const grip=this.stowed?'none':this.def.arm;
    const to = target(anim, k, t, run, grip, feel);
    if (anim === 'idle' && !run) {
      // A small shift of weight travels up the spine, with the head following last.
      const drift = sin(t * 1.1), breathe = sin(t * 2.45);
      to.lean += breathe * .013;
      to.tip += drift * .013;
      to.head += .012 * sin(t * 2.45 - .6);
      to.look += .05 * sin(t * .61);
      // Carry the hammer across the waist and the pike at the shoulder.
      // The same poses are used in the inventory and on the deck.
      switch (grip) {
        case 'sabre': Object.assign(to, { w: -.135, wy: .085 }); break;
        case 'maul': Object.assign(to, { aR: .21, eR: .58, w: -.30, wy: .105 }); break;
        case 'pike': Object.assign(to, { aR: .32, eR: .78, w: .44, wy: -.55 }); break;
      }
      switch (this.def.look.gear) {
        case 'sash': Object.assign(to, { twist: -.13, aRx: .19, eR: .47, aL: -.18, wide: .12 }); break;
        case 'tools': Object.assign(to, { twist: .17, aL: -.28, eL: 1.02, tip: -.052, wide: .16, lR: .31, kR: -.37 }); break;
        case 'harness': Object.assign(to, { twist: -.23, aLx: .27, eL: .74, lR: -.13, kR: -.08, lL: .28, kL: -.33, wide: .135 }); break;
        case 'satchel': Object.assign(to, { lean: -.03, head: -.015, twist: .07, aL: -.19, eL: .29, wide: .075 }); break;
      }
      if (this.def.arm === 'pike' || this.def.arm === 'maul') to.wy -= to.twist;
    }
    const snap = anim === 'cut' || anim === 'back' || anim === 'finish' || anim === 'heavy' || anim === 'hurt' ? 38 : anim === 'dodge' ? 60 : run ? 24 : 16;
    const f = 1 - Math.exp(-dt * snap);
    const p = this.pose;
    // A roll goes all the way round; coming out of it must not unwind.
    if (anim !== 'dodge' && p.roll < -PI) p.roll += PI * 2;
    for (const key of KEYS) p[key] += (to[key] - p[key]) * (key === 'roll' && anim === 'dodge' ? 1 : f);
    if (anim === 'aim' && this.sidearm) {
      // The first projectile can appear on the very frame we draw the pistol.
      p.aL = to.aL;
      p.eL = to.eL;
      p.aLx = to.aLx;
    }
    const step = stroke ?? twin;
    if (step) {
      const {body,drive}=step;
      for (const key of Object.keys(body) as (keyof typeof body)[]) {
        p[key] = THREE.MathUtils.lerp(to[key], body[key], drive);
      }
    }
    const { j } = this;
    this.body.rotation.y=twin?.turn??0;
    this.body.position.set(p.x,0,0).applyQuaternion(this.body.quaternion);
    this.hips.position.set(0, HIP + p.y * 1.08, 0);
    // Standing still, the lower sole is on the floor whatever the knees are doing
    if (!run && FIRM.has(anim) && !step) {
      const sole = (hip: number, knee: number) => { const a = hip + knee; return -2 - THIGH * cos(hip) - SHIN * cos(a) + min(12.5 * sin(a), -5.6 * sin(a)); };
      this.hips.position.y = 0.3 - min(sole(p.lR, p.kR), sole(p.lL, p.kL));
    }
    this.hips.rotation.set(p.tip, 0, p.roll);
    this.torso.rotation.set(0, p.twist, -p.lean);
    this.headJ.rotation.set(p.tilt, -p.twist * 0.7 + p.look, p.head + p.lean * 0.6);
    j.aR.rotation.set(-p.aRx, 0, p.aR);
    j.aL.rotation.set(p.aLx, 0, p.aL);
    j.eR.rotation.set(0, 0, p.eR);
    j.eL.rotation.set(0, 0, p.eL);
    if (this.hands.R && this.hands.L) {
      this.hands.R.visible = this.hands.L.visible = true;
      this.hands.R.quaternion.identity();
      this.hands.L.quaternion.identity();
      if (this.tablet) this.tablet.visible = false;
      if (this.grip) this.grip.visible=false;
      if (this.behind) this.behind.visible=false;
      if (anim === 'atEase') this.atEase();
      if (anim === 'read') this.read(t);
    }
    j.lR.rotation.set(-p.wide, 0, p.lR);
    j.lL.rotation.set(p.wide, 0, p.lL);
    j.kR.rotation.z = p.kR;
    j.kL.rotation.z = p.kL;
    if ((this.def.look.gear || this.def.outfit==='regency' || twin) && !twin?.aloft && !run && FIRM.has(anim) && Math.abs(p.roll) < .075) this.plant(twin?.heel);
    else for (const side of ['L','R'] as const) this.ankles[side]?.rotation.set(0,0,0);
    this.duellist?.reset();
    j.wrist.rotation.set(0, p.wy, p.w);
    if (this.def.arm === 'twin') this.fist.rotation.set(0, anim === 'challenge' ? 1.06 : 0, anim === 'challenge' ? -.14 : 0);
    else this.fist.quaternion.identity();
    if (this.side && this.def.arm==='claws') this.side.rotation.z = -0.4;
    if (twin) crossSwords(twin,this.hips,this.torso,j,this.fist);
    this.duellist?.hold();
    if (this.tool && this.weapon) {
      this.tool.position.x = stroke ? grasp(stroke,this.weapon,this.hips,this.torso,j,this.fist) : 0;
    }
    const g = this.sidearm;
    if (g) {
      g.visible = anim === 'aim';
      // Counter the moving shoulder and elbow to keep the barrel level on the run.
      if (g.visible) g.quaternion.copy(this.hips.quaternion).multiply(this.torso.quaternion).multiply(j.aL.quaternion).multiply(j.eL.quaternion).invert();
      if (this.side) this.side.visible = !g.visible && !this.stowed;
    }
    if(this.pilot){
      this.pilot.pose(lower,this.stowed,!!g?.visible || !this.stowed && (!!this.side || !!stroke?.plan.grip));
      if(lower>0)this.holdDirection(.103*lower,-.242*lower,.022*lower);
    }
    const kind=this.def.arm==='twin' ? 'twin' : this.weapon;
    if (kind && this.tool) {
      const live=dt>0 && dt<.18;
      const claws=kind==='claws';
      for(const side of ['R','L'] as const) {
        const tool=side==='R' ? this.tool : this.side;
        if (!tool) continue;
        const draw=live && (twin ? twin.edge==='both' || twin.edge===side :
          stroke?.tracing && edge?.trace!==false && (!claws || stroke.plan.both || stroke.plan.leading===side));
        if(draw && !this.edges[side]) {
          const color=kind==='twin' ? (this.def.look.sculpt==='tessaly' ? '#ff4789' : '#ffac36') : BLADES[this.def.glow??0]??BLADES[0]!;
          const style=kind==='twin' && this.def.look.sculpt==='tessaly' ? side==='R'?'Drawn':'Parrying' : kind;
          const trail=this.edges[side]=new BladeTrail(style,color);
          this.root.add(trail.mesh);
        }
        this.edges[side]?.update(this.root,tool,draw && step ? { heavy:step.heavy, tracing:true } : null,dt);
      }
    }
    // Cloth lifts with speed, measured from where the body really went.
    const now = this.root.getWorldPosition(new THREE.Vector3());
    const speed = dt > 0 && dt < 0.2 ? min(700, now.distanceTo(this.last) / dt) : 0;
    this.last.copy(now);
    this.drag += (max(this.wind, speed / 300) - this.drag) * min(1, dt * 7);
    this.skin.sway.value.set(this.drag * 9 + sin(t * 2.1) * (0.7 + this.drag * 2.4), sin(t * 1.6 + 1) * (0.8 + this.drag * 2));
    this.clothTime=t;
    const sat = seated(anim);
    for (const { sheet, rest, lift } of this.sheets) {
      sheet.root.visible = !sat;
      if (sat) continue;
      const motion = this.def.walking ? .29 + .11*sin(t*6.3) : min(1, this.drag);
      for (let i = 0; i < sheet.bend.length; i++) {
        const wave = t * (3.6 + 4 * motion) - i * 0.95 + sheet.root.position.z * 0.16;
        const angle = i ? 0 : (sheet.root.parent === this.torso ? p.lean : 0) - rest - min(1.12, motion * lift);
        // Ease the mantle out over the backs of the wrists, then let it
        // hang vertically below the belt.
        const drape = anim!=='atEase' ? 0
          : sheet.command ? (i===0 ? -.381 : i===6 ? .433 : 0)
          : sheet.root.position.x===-10 ? (i===0 ? -.32 : i===3 ? .38 : 0) : 0;
        sheet.bend[i] = angle + drape + sin(wave) * (0.026 + motion * 0.1);
        sheet.sway[i] = cos(wave * 0.85) * (0.02 + motion * 0.055)
          + (sheet.command ? .0061*sin(t*1.27-i*.21) : 0);
      }
      sheet.settle();
    }
    this.braid.forEach((q, i) => {
      const base = i ? .097 : -(.671 + min(.53, this.drag * .5)) + p.lean;
      q.rotation.z = base + sin(t * (5 + this.drag * 4) - i * .9) * (.05 + this.drag * .13) * (i ? 1 : .5);
      q.rotation.x = sin(t * 3.1 - i * .7) * .05 * (1 + this.drag) - (i ? .004 : .448);
    });
  }
  /** Both ends of the sash can fly free of an open bench. In the
   * enclosed cockpit the seat back normally hides them. */
  seaBreeze(t:number,wind:number){
    for(const {sheet} of this.sheets){
      if(sheet.root.parent!==this.torso||sheet.command)continue;
      sheet.root.visible=true;
      const side=Math.sign(sheet.root.position.z);
      const lift=.37+.22*wind+.067*sin(t*1.73+.41*side);
      // The crest travels from the knot to the tip with a slight lag
      // between the two leaves. Resolve the root before the free folds.
      let angle=0,sway=0;
      for(let i=0;i<sheet.bend.length;i++){
        const u=i/(sheet.bend.length-1);
        const phase=t*3.24-u*6.81+side*.57;
        const motion=.21*sin(phase)+.13*sin(phase*1.69+.74);
        const drift=.17*cos(phase*.91)+.097*cos(phase*1.46-.28);
        const pitch=-1.137-.163*side+.48*u-lift+u*motion;
        const tip=side*.083+.287*wind+u*drift;
        sheet.bend[i]=pitch-angle;
        sheet.sway[i]=tip-sway;
        angle=pitch;sway=tip;
      }
      sheet.settle();
    }
  }

  /** The pelvis is free to tip and sink, but neither heel should rise
   * when an officer shifts their weight at rest. Match the authored stride,
   * then solve both leg triangles at the same pelvis height. */
  private plant(heel = 0) {
    const hip = this.hips;
    const toAnkle = (a: number, b: number) => THIGH*sin(a) + 25*sin(a+b);
    const p = this.pose, { j } = this;
    const rx = toAnkle(p.lR,p.kR), lx = toAnkle(p.lL,p.kL);
    const sole = SHIN - 25 + .08;
    const pivot = (z: number) => -2*cos(p.tip) - z*5.1*sin(p.tip);
    const reach = (x: number, z: number) => Math.sqrt(max(1,(THIGH+24.94)**2-x*x))*cos(p.tip-z*p.wide) - pivot(z) + sole;
    hip.position.y = min(hip.position.y,reach(rx,1),reach(lx,-1));
    for (const key of ['R','L'] as const) {
      const z = key === 'R' ? 1 : -1;
      const x = z > 0 ? rx : lx;
      const y = (hip.position.y+pivot(z)-sole-9*max(0,heel*z))/cos(p.tip-z*p.wide);
      const knee = -Math.acos(THREE.MathUtils.clamp((x*x+y*y-THIGH*THIGH-625)/(50*THIGH), -1, 1));
      const thigh = Math.atan2(x,y) - Math.atan2(25*sin(knee),THIGH+25*cos(knee));
      const leg = j[`l${key}`], shin = j[`k${key}`];
      leg.rotation.z = thigh;
      shin.rotation.z = knee;
      const foot = this.ankles[key]!;
      foot.quaternion.copy(hip.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert();
      foot.rotateY(-z*.12);
    }
  }
  /** The body as capsules in world space, for checking that nobody stands in anything. */
  bones(): { part: string; a: THREE.Vector3; b: THREE.Vector3; r: number }[] {
    this.root.updateWorldMatrix(true, true);
    const k = this.root.getWorldScale(new THREE.Vector3()).x;
    const { j } = this;
    const seg = (part: string, g: THREE.Object3D, a: [number, number, number], b: [number, number, number], r: number) => ({ part, a: g.localToWorld(new THREE.Vector3(...a)), b: g.localToWorld(new THREE.Vector3(...b)), r: r * k });
    const limbs = ([['right', 'R'], ['left', 'L']] as const).flatMap(([n, q]) => [
      seg(`${n} upper arm`, j[`a${q}`], [0, -3, 0], [0, -UPPER, 0], 3.6),
      seg(`${n} forearm`, j[`e${q}`], [0, -1, 0], [0, -16, 0], 3.4),
      this.behind?.visible ? seg(`${n} hand`,this.behind,restWrist(q).toArray(),[-13,5,0],2.4)
        : this.grip?.visible ? seg(`${n} hand`, this.grip, barWrist(q).toArray(), [0,3.77,barWrist(q).z],2)
        : seg(`${n} hand`, j[`e${q}`], [0.4, -18, 0], [0.8, this.def.arm === 'none' ? -25 : -22, 0], 2.4),
      seg(`${n} thigh`, j[`l${q}`], [0, -4, 0], [0, -THIGH, 0], 4.6),
      seg(`${n} shin`, j[`k${q}`], [0, -2, 0], [0, -26, 0], 3.2),
      this.ankles[q] ? seg(`${n} foot`, this.ankles[q], [-2, -2.4, 0], [8.6, -2.4, 0], 2.4)
        : seg(`${n} foot`, j[`k${q}`], [-2, -27.4, 0], [8.6, -27.4, 0], 2.4),
    ]);
    return [seg('hips', this.hips, [0, 0, 0], [0, 5, 0], 6.6), seg('waist', this.torso, [0, 2, 0], [0, 10, 0], 6.2), seg('chest', this.torso, [0, 14, -4], [0, 24, 4], 7), seg('head', this.headJ, [0, -2, 0], [0, 8, 0], 13), ...limbs];
  }
  /** Loose cloth and plaits, as points in world space. */
  hems(): THREE.Vector3[] {
    return [...this.braid.map((q) => q.getWorldPosition(new THREE.Vector3())),
      ...this.sheets.flatMap(({ sheet }) => sheet.root.visible ? sheet.hemPoints() : [])];
  }
  dispose(): void {
    this.duellist?.dispose();
    this.pilot?.dispose();
    this.edges.L?.dispose();
    this.edges.R?.dispose();
    for (const { sheet } of this.sheets) sheet.dispose();
    this.skin.dispose();
    if (!this.expressions) this.face?.dispose();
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
