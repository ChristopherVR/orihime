import { TAU, lerp } from '../../sim/math.ts';
import type { WeaponKind } from '../../sim/items.ts';
import type { Look } from '../../story/cast.ts';
import { INK, PINK, alpha, disc, glow, joint, limb, line, plate, tone, type Ctx, type Pt } from './ink.ts';

export type Outfit = 'uniform' | 'plate' | 'coat' | 'void' | 'regency' | 'hollow';
export type Arm = WeaponKind | 'rifle' | 'lance' | 'shield' | 'twin' | 'none';
export interface Figure {
  look: Pick<Look, 'skin' | 'hair' | 'style' | 'coat' | 'trim' | 'extra' | 'eyes'>;
  outfit: Outfit;
  arm: Arm;
  /** Weapon rarity 0..4 tints the blade. */
  glow?: number;
  size?: number;
  cape?: string;
}
export type Anim = 'idle' | 'run' | 'wind' | 'cut' | 'back' | 'finish' | 'heavyWind' | 'heavy' | 'dodge' | 'parry' | 'heal' | 'special' | 'thread' | 'hurt' | 'held' | 'down' | 'aim' | 'dead' | 'talk';
export const FRAMES: Record<Anim, number> = {
  idle: 6, run: 8, wind: 1, cut: 3, back: 3, finish: 3, heavyWind: 3, heavy: 3, dodge: 6, parry: 2, heal: 3, special: 3, thread: 2, hurt: 2, held: 4, down: 4, aim: 2, dead: 1, talk: 4,
};
export const BLADES = ['#bfeaff', '#8dffb0', '#7fb4ff', '#ffb347', '#ff8ae0'];

interface Pose {
  hip: Pt;
  chest: Pt;
  head: Pt;
  tilt: number;
  footF: Pt;
  footB: Pt;
  handF: Pt;
  handB: Pt;
  /** Weapon direction, radians, 0 = forward. */
  weapon: number;
  gun?: boolean;
  spin?: number;
}

/** Poses are key drawings, not simulation: strong silhouettes, held on twos. */
function poseOf(anim: Anim, i: number, arm: Arm): Pose {
  const p: Pose = { hip: [0, -50], chest: [1, -79], head: [4, -103], tilt: 0, footF: [13, 0], footB: [-13, -1], handF: [21, -52], handB: [-16, -50], weapon: 0.75 };
  const big = arm === 'maul' || arm === 'pike' || arm === 'lance';
  if (big) Object.assign(p, { handF: [18, -58], handB: [-8, -46], weapon: arm === 'maul' ? -0.95 : -1.15 });
  const shift = (dx: number, dy: number) => {
    for (const k of ['hip', 'chest', 'head'] as const) p[k] = [p[k][0] + dx * (k === 'hip' ? 0.4 : k === 'chest' ? 0.8 : 1), p[k][1] + dy];
  };
  switch (anim) {
    case 'idle': case 'talk': {
      const b = Math.sin((i / FRAMES[anim]) * TAU) * 1.4;
      p.chest = [p.chest[0], p.chest[1] + b];
      p.head = [p.head[0], p.head[1] + b * 1.2];
      p.handF = [p.handF[0], p.handF[1] + b];
      if (anim === 'talk') p.handF = [24, -64 + b * 4];
      break;
    }
    case 'run': {
      const a = (i / 8) * TAU;
      p.footF = [Math.sin(a) * 29, -Math.max(0, Math.cos(a)) * 19];
      p.footB = [-Math.sin(a) * 29, -Math.max(0, -Math.cos(a)) * 19];
      shift(8, 3 - Math.abs(Math.cos(a)) * 6);
      if (!big) p.handF = [10 - Math.sin(a) * 20, -56 + Math.abs(Math.sin(a)) * 5];
      p.handB = [2 + Math.sin(a) * 22, -57];
      p.weapon = big ? p.weapon : 2.5;
      p.tilt = 0.1;
      break;
    }
    case 'wind':
      shift(-7, 3);
      Object.assign(p, { footF: [18, 0], footB: [-20, 0], handF: [-20, -86], handB: [18, -66], weapon: -2.35 });
      break;
    case 'cut':
      shift(11 - i * 2, 4);
      Object.assign(p, { footF: [27, 0], footB: [-23, 0], handF: [36 - i * 4, -62 + i * 9], handB: [-14, -60], weapon: 0.05 + i * 0.5 });
      break;
    case 'back':
      shift(10 - i * 2, 4);
      Object.assign(p, { footF: [25, 0], footB: [-24, 0], handF: [35 - i * 3, -68 - i * 7], handB: [-10, -52], weapon: -0.1 - i * 0.55 });
      break;
    case 'finish':
      shift(17 - i * 3, 10);
      Object.assign(p, { footF: [36, 0], footB: [-31, 0], handF: [46 - i * 5, -60], handB: [-24, -70], weapon: i * 0.14 });
      break;
    case 'heavyWind':
      shift(-10 + (i % 2), 6);
      Object.assign(p, { footF: [20, 0], footB: [-25, 0], handF: [-15, -103 + (i % 2) * 2], handB: [-22, -90], weapon: -2.7 });
      break;
    case 'heavy':
      shift(16 - i * 2, 15);
      Object.assign(p, { footF: [35, 0], footB: [-30, 0], handF: [40 - i * 4, -44 + i * 4], handB: [26, -48], weapon: 0.35 + i * 0.12 });
      break;
    case 'dodge':
      Object.assign(p, { hip: [0, -28], chest: [10, -42], head: [16, -52], footF: [15, -14], footB: [-13, -12], handF: [23, -30], handB: [5, -24], weapon: 2.6, spin: (i / 6) * TAU });
      break;
    case 'parry':
      shift(-4, 4);
      Object.assign(p, { footF: [20, 0], footB: [-20, 0], handF: [30, -78 - i * 3], handB: [22, -56], weapon: -1.25 });
      break;
    case 'heal':
      Object.assign(p, { handF: [15, -84 - i * 2], handB: [-13, -56], weapon: 1.9, tilt: -0.14 });
      break;
    case 'special':
      shift(-3 + i * 6, 3);
      Object.assign(p, { footF: [24, 0], footB: [-26, 0], handF: [18 + i * 11, -84], handB: [-24, -84], weapon: -0.4 });
      break;
    case 'thread':
      shift(-10, 7);
      Object.assign(p, { footF: [25, 0], footB: [-19, 0], handF: [20 + i, -62], handB: [9 + i, -56], weapon: 2 });
      break;
    case 'hurt': case 'held':
      shift(-13, 4 + (i % 2));
      Object.assign(p, { footF: [15, 0], footB: [-13, -4], handF: [14, -90 - (i % 2) * 5], handB: [-27, -84 + (i % 2) * 6], weapon: -1.9, tilt: -0.3 });
      break;
    case 'down':
      Object.assign(p, { hip: [-14, -18], chest: [7, -29 + Math.sin((i / 4) * TAU) * 1.5], head: [25, -38], footF: [-31, -2], footB: [-41, -5], handF: [31, -5], handB: [11, -3], weapon: 0.05, tilt: 0.5 });
      break;
    case 'dead':
      Object.assign(p, { hip: [-8, -9], chest: [18, -11], head: [39, -11], footF: [-43, -4], footB: [-45, -11], handF: [28, -2], handB: [6, -2], weapon: 0.1, tilt: 1.4 });
      break;
    case 'aim':
      shift(-2 - i * 2, 2);
      Object.assign(p, { footF: [18, 0], footB: [-18, 0], handF: [36 - i * 4, -77], handB: arm === 'rifle' ? [20, -72] : [-14, -52], weapon: 0, gun: true });
      break;
  }
  return p;
}

function blade(c: Ctx, len: number, color: string, w = 6): void {
  glow(c, len * 0.55, 0, len * 0.5, color, 0.4);
  c.beginPath();
  c.moveTo(6, -w * 0.6);
  c.quadraticCurveTo(len * 0.6, -w * 1.1, len, w * 0.4);
  c.quadraticCurveTo(len * 0.6, w * 0.9, 6, w * 0.7);
  c.closePath();
  c.lineWidth = 5;
  c.strokeStyle = INK;
  c.stroke();
  c.fillStyle = color;
  c.fill();
  line(c, [[10, -1], [len * 0.55, -w * 0.25], [len * 0.92, 0]], 2, '#ffffff');
}

export function drawArm(c: Ctx, at: Pt, angle: number, arm: Arm, rarity = 0, trim = '#c9a24a'): void {
  const color = BLADES[rarity]!;
  c.save();
  c.translate(at[0], at[1]);
  c.rotate(angle);
  switch (arm) {
    case 'sabre': case 'twin':
      line(c, [[-9, 0], [5, 0]], 9);
      line(c, [[-8, 0], [4, 0]], 4.5, '#6b4a3c');
      blade(c, 64, arm === 'twin' ? '#ff9a7a' : color);
      line(c, [[5, -9], [5, 9]], 8);
      line(c, [[5, -7], [5, 7]], 4, trim);
      break;
    case 'maul':
      line(c, [[-28, 0], [48, 0]], 10);
      line(c, [[-26, 0], [46, 0]], 5, '#8a8fa3');
      plate(c, [[36, -24], [62, -24], [67, -16], [67, 16], [62, 24], [36, 24], [32, 14], [32, -14]], '#7d8799');
      plate(c, [[61, -18], [69, -13], [69, 13], [61, 18]], color, { line: 3, shade: 0 });
      glow(c, 65, 0, 26, color, 0.5);
      break;
    case 'pike': case 'lance':
      line(c, [[-46, 0], [66, 0]], 9);
      line(c, [[-44, 0], [64, 0]], 4.5, arm === 'lance' ? '#6a4a5a' : '#a9b0bf');
      glow(c, 82, 0, 26, arm === 'lance' ? PINK : color, 0.5);
      plate(c, [[60, 0], [68, -10], [100, 0], [68, 10]], arm === 'lance' ? PINK : color, { line: 3.5, shade: 0.12 });
      break;
    case 'claws':
      for (const y of [-7, 0, 7]) {
        line(c, [[2, y * 0.5], [18, y * 1.1], [31, y * 0.7]], 7);
        line(c, [[3, y * 0.5], [18, y * 1.1], [30, y * 0.7]], 3.5, color);
      }
      glow(c, 22, 0, 22, color, 0.5);
      break;
    case 'rifle':
      plate(c, [[-20, -5], [8, -7], [12, -3], [44, -3], [44, 2], [12, 4], [4, 5], [0, 14], [-7, 14], [-6, 5], [-20, 8]], '#4b4658', { line: 3.5 });
      disc(c, 44, -0.5, 3, 3, '#ffcf6a', { line: 2, shade: 0 });
      break;
    default: break;
  }
  c.restore();
}

function pistol(c: Ctx, at: Pt, angle: number, trim: string): void {
  c.save();
  c.translate(at[0], at[1]);
  c.rotate(angle);
  plate(c, [[-4, -6], [16, -6], [21, -3], [21, 1], [6, 3], [2, 12], [-5, 12]], '#cfd4de', { line: 3 });
  disc(c, 10, -3, 2.4, 2.4, trim, { line: 0, shade: 0 });
  c.restore();
}

/** Hair is drawn in two passes so it can wrap round the face. */
function hairBehind(c: Ctx, f: Figure, back: boolean): void {
  const h = f.look.hair;
  switch (f.look.style) {
    case 'long': plate(c, [[-15, -6], [-20, 22], [-13, 42], [2, 38], [6, 8]], h, { line: 3.5 }); break;
    case 'braid': if (!back) limb(c, [[-12, 2], [-20, 16], [-17, 34]], 8, h, 4); break;
    case 'bun': disc(c, -13, -11, 8, 8, h, { line: 3.5 }); break;
    default: break;
  }
}
function hairFront(c: Ctx, f: Figure, back: boolean): void {
  const h = f.look.hair;
  const cap = (pts: Pt[]) => {
    plate(c, pts, h, { line: 3.5, dx: -3, dy: -3 });
    line(c, [[-7, -13], [0, -17], [7, -14]], 2.4, tone(h, 0.45));
  };
  if (back) {
    cap([[-16, -3], [-15, -14], [-6, -21], [7, -20], [16, -12], [15, 6], [8, 14], [-8, 14], [-15, 8]]);
    if (f.look.style === 'braid') limb(c, [[0, 8], [3, 24], [-1, 42]], 9, h, 4);
    if (f.look.style === 'bun') disc(c, 0, -14, 9, 8, h, { line: 3.5 });
    if (f.look.style === 'curls') for (const [x, y] of [[-14, -6], [-9, 7], [2, 11], [12, 5], [14, -8]] as const) disc(c, x, y, 8, 8, h, { line: 3 });
    return;
  }
  switch (f.look.style) {
    case 'swept': cap([[-17, 4], [-18, -10], [-9, -22], [6, -25], [21, -19], [15, -13], [17, -4], [8, -10], [2, -5], [-4, -10], [-8, 0], [-11, 8]]); break;
    case 'curls':
      for (const [x, y, r] of [[-13, 3, 7], [-16, -7, 8], [-9, -17, 9], [3, -20, 9], [13, -14, 8]] as const) disc(c, x, y, r, r, h, { line: 3.2 });
      break;
    case 'crop': cap([[-16, 2], [-16, -10], [-8, -20], [6, -21], [15, -13], [15, -6], [6, -11], [-6, -9], [-10, 1]]); break;
    case 'braid': cap([[-17, 6], [-17, -10], [-7, -21], [7, -21], [17, -11], [15, 0], [9, -9], [-3, -12], [-8, -2], [-11, 8]]); break;
    case 'bun': cap([[-16, 4], [-17, -9], [-7, -19], [7, -19], [16, -9], [14, -5], [3, -13], [-7, -9], [-10, 3]]); break;
    case 'long': cap([[-17, 12], [-18, -9], [-8, -21], [7, -21], [17, -11], [16, 4], [11, -7], [0, -13], [-7, -5], [-9, 12]]); break;
    default: break;
  }
}

function head(c: Ctx, f: Figure, anim: Anim, i: number, back: boolean): void {
  const { look, outfit } = f;
  if (look.style === 'robot') {
    disc(c, 0, -2, 18, 16, look.skin);
    plate(c, [[-3, -10], [17, -10], [18, 4], [-3, 4]], '#20283a', { line: 3, shade: 0 });
    for (const x of [3, 12]) disc(c, x, -3, 3.2, anim === 'talk' && i % 2 ? 1 : 3.6, look.eyes, { line: 0, shade: 0 });
    line(c, [[-6, -17], [-10, -29]], 4);
    disc(c, -10, -31, 4, 4, look.trim, { line: 3, shade: 0 });
    return;
  }
  if (outfit === 'regency' && look.style === 'helm') {
    // Closed helm with a swept crest and one amber slit.
    plate(c, [[-15, 10], [-17, -7], [-8, -19], [8, -18], [17, -5], [15, 8], [5, 14], [-8, 14]], look.hair);
    plate(c, [[-20, -20], [-8, -28], [9, -20], [3, -14], [-10, -14]], look.trim, { line: 3.5 });
    if (!back) {
      line(c, [[1, -3], [15, -4]], 8);
      line(c, [[2, -3], [14, -4]], 4, '#ffb02e');
      glow(c, 9, -3, 14, '#ff9a2e', 0.6);
    }
    return;
  }
  if (outfit === 'hollow') {
    disc(c, 0, -2, 18, 18, '#8d98a8');
    if (!back) {
      disc(c, 5, -2, 12, 12, '#10202c', { line: 3, shade: 0 });
      line(c, [[-2, -10], [5, -3], [3, 6]], 1.8, '#c8f4ff');
      for (const x of [2, 10]) glow(c, x, -2, 9, '#6fe8ff', 1);
    }
    return;
  }
  hairBehind(c, f, back);
  if (!back) {
    plate(c, [[-12, -12], [11, -13], [15, -3], [14, 5], [7, 13], [1, 13], [-10, 6]], look.skin, { line: 3.5, shade: 0.2, dx: -3, dy: -2 });
    const shut = anim === 'hurt' || anim === 'dead' || anim === 'down' || (anim === 'idle' && i === 5);
    for (const [x, w] of [[2, 3], [11, 2.6]] as const) {
      if (shut) line(c, [[x - w, 0], [x + w, 1]], 2.4);
      else {
        // Tall eyes, heavy upper lash: the decade's signature.
        disc(c, x, -1, w, 4.6, '#fffdf6', { line: 0, shade: 0 });
        disc(c, x + 0.6, -0.4, w * 0.72, 3.6, look.eyes, { line: 0, shade: 0 });
        disc(c, x + 0.8, 0, w * 0.35, 1.8, INK, { line: 0, shade: 0 });
        line(c, [[x - w - 0.8, -4.6], [x + w + 0.6, -5.6]], 2.6);
      }
    }
    if (anim === 'talk' && i % 2) disc(c, 8, 8, 2.6, 2, '#7a2430', { line: 1.5, shade: 0 });
    else line(c, [[5, 8], [10, 7.6]], 1.8);
    if (look.extra === 'glasses') for (const x of [2, 11]) { c.beginPath(); c.arc(x, -1, 5, 0, TAU); c.lineWidth = 2; c.strokeStyle = '#2b2a33'; c.stroke(); }
    if (look.extra === 'beard') plate(c, [[-9, 4], [14, 4], [8, 15], [0, 16]], look.hair, { line: 3 });
    if (look.extra === 'scar') line(c, [[9, -9], [13, 5]], 1.8, '#a5523f');
  }
  hairFront(c, f, back);
  if (look.extra === 'goggles') {
    line(c, [[-15, -13], [15, -15]], 6);
    for (const x of [0, 10]) disc(c, x, -15, 5, 4.4, '#8fd0c8', { line: 2.6, shade: 0.2 });
  }
}

export function drawFigure(c: Ctx, f: Figure, anim: Anim, i: number, back: boolean): void {
  const p = poseOf(anim, i, f.arm);
  const { look, outfit } = f;
  c.save();
  c.scale(f.size ?? 1, f.size ?? 1);
  if (p.spin !== undefined) {
    c.translate(5, -34);
    c.rotate(p.spin);
    c.translate(-5, 34);
  }
  const wide = outfit === 'plate' ? 1.22 : outfit === 'regency' ? 1.12 : 1;
  const suit = outfit === 'void' ? '#2b3558' : outfit === 'hollow' ? '#77808f' : look.coat;
  const legs = outfit === 'regency' ? tone(look.coat, -0.35) : outfit === 'hollow' ? '#5c6472' : outfit === 'void' ? '#222a49' : '#2c3350';
  const boots = outfit === 'regency' ? '#2a2230' : look.trim;
  const arm = (hand: Pt, front: boolean) => {
    const s: Pt = [p.chest[0] + (front ? 8 : -9) * wide, p.chest[1] + 3];
    const e = joint(s, hand, 18, 18, front ? 1 : 1);
    limb(c, [s, e, hand], 9 * wide, front ? suit : tone(suit, -0.18));
    if (outfit === 'plate' || outfit === 'regency') disc(c, s[0], s[1] - 2, 10, 9, front ? look.trim : tone(look.trim, -0.25), { line: 3.5 });
    disc(c, hand[0], hand[1], 6, 6, outfit === 'regency' ? '#2a2230' : outfit === 'hollow' ? '#77808f' : look.trim, { line: 3.2 });
  };
  const leg = (foot: Pt, side: number) => {
    const h: Pt = [p.hip[0] + side * 6, p.hip[1]];
    const ankle: Pt = [foot[0], foot[1] - 7];
    const k = joint(h, ankle, 23, 22, -1);
    limb(c, [h, k, ankle], 11 * wide, side > 0 ? legs : tone(legs, -0.2));
    limb(c, [[lerp(k[0], ankle[0], 0.45), lerp(k[1], ankle[1], 0.45)], ankle], 12 * wide, side > 0 ? boots : tone(boots, -0.2));
    plate(c, [[foot[0] - 7, foot[1] - 9], [foot[0] + 5, foot[1] - 9], [foot[0] + 15, foot[1] - 3], [foot[0] + 15, foot[1] + 1], [foot[0] - 8, foot[1] + 1]], side > 0 ? boots : tone(boots, -0.2), { line: 3.5 });
  };

  if (f.cape) {
    const flap = anim === 'run' ? Math.sin((i / 8) * TAU) * 7 : 0;
    plate(c, [[p.chest[0] - 13, p.chest[1] - 7], [p.chest[0] + 8, p.chest[1] - 9], [p.hip[0] + 4, p.hip[1] + 8], [p.hip[0] - 12 - (anim === 'run' ? 22 : 4), -10 + flap], [p.hip[0] - 28 - (anim === 'run' ? 18 : 0), -16 - flap]], f.cape);
  }
  const armed = f.arm !== 'none' && !p.gun;
  // Seen from behind, the near arm is the off hand and the weapon passes beyond the body.
  if (back) {
    if (armed && f.arm !== 'shield') drawArm(c, p.handF, p.weapon, f.arm, f.glow, look.trim);
    arm(p.handF, true);
  } else {
    if (f.arm === 'claws' && armed) drawArm(c, p.handB, p.weapon + 0.35, 'claws', f.glow);
    if (f.arm === 'twin' && armed) drawArm(c, p.handB, p.weapon + 0.7, 'twin', f.glow, look.trim);
    arm(p.handB, false);
  }
  leg(p.footB, -1);
  leg(p.footF, 1);

  // Torso
  const [hx, hy] = p.hip;
  const [cx, cy] = p.chest;
  const long = outfit === 'coat' || (outfit === 'regency' && !!f.cape);
  if (long) plate(c, [[hx - 11, hy - 8], [hx + 11, hy - 8], [hx + 16, hy + 22], [hx + 3, hy + 16], [hx - 5, hy + 25], [hx - 18, hy + 20]], suit, { line: 3.5 });
  plate(c, [[cx - 14 * wide, cy - 6], [cx - 6, cy - 12], [cx + 7, cy - 12], [cx + 14 * wide, cy - 5], [hx + 11 * wide, hy + 2], [hx - 11 * wide, hy + 2]], suit, { dx: -5, dy: -2 });
  if (!back) {
    if (outfit === 'uniform' || outfit === 'coat') {
      // Crew tunic: a coloured yoke that dips to one side, and a star-thread pin.
      plate(c, [[cx - 14 * wide, cy - 6], [cx - 6, cy - 12], [cx + 7, cy - 12], [cx + 14 * wide, cy - 5], [cx + 12, cy + 3], [cx + 1, cy + 11], [cx - 12, cy + 1]], look.trim, { line: 3 });
      disc(c, cx + 3, cy, 3, 3, '#fff3c8', { line: 2, shade: 0 });
    } else if (outfit === 'plate') {
      plate(c, [[cx - 12, cy - 7], [cx + 14, cy - 7], [cx + 11, cy + 13], [cx + 1, cy + 18], [cx - 10, cy + 12]], '#aeb7c6', { line: 3.5 });
      line(c, [[cx + 2, cy - 5], [cx + 1, cy + 14]], 2.4);
    } else if (outfit === 'void') {
      for (const y of [-2, 7, 16]) line(c, [[cx - 10, cy + y], [cx + 11, cy + y + 1]], 2.4, look.trim);
      glow(c, cx + 4, cy + 2, 15, look.trim, 0.7);
    } else if (outfit === 'regency') {
      plate(c, [[cx - 9, cy - 9], [cx + 11, cy - 9], [cx + 4, cy + 15]], look.trim, { line: 3 });
    } else {
      line(c, [[cx - 8, cy], [cx + 2, cy + 9], [cx - 3, cy + 18]], 2, '#6fe8ff');
    }
  } else if (outfit === 'uniform' || outfit === 'coat') {
    plate(c, [[cx - 14 * wide, cy - 6], [cx - 6, cy - 12], [cx + 7, cy - 12], [cx + 14 * wide, cy - 5], [cx + 11, cy + 3], [cx - 11, cy + 3]], look.trim, { line: 3 });
  }
  line(c, [[hx - 10 * wide, hy - 2], [hx + 11 * wide, hy - 2]], 7);
  line(c, [[hx - 9 * wide, hy - 2], [hx + 10 * wide, hy - 2]], 3.5, outfit === 'regency' ? '#d9a13a' : '#e8d9a8');

  c.save();
  c.translate(p.head[0], p.head[1]);
  c.rotate(p.tilt);
  head(c, f, anim, i, back);
  c.restore();

  if (back) arm(p.handB, false);
  else {
    if (p.gun) f.arm === 'rifle' ? drawArm(c, p.handF, 0, 'rifle') : pistol(c, [p.handF[0] + 3, p.handF[1] - 2], 0, look.trim);
    else if (armed && f.arm !== 'shield') drawArm(c, p.handF, p.weapon, f.arm, f.glow, look.trim);
    if (f.arm === 'shield') {
      plate(c, [[p.handF[0] - 8, p.handF[1] - 42], [p.handF[0] + 16, p.handF[1] - 38], [p.handF[0] + 20, p.handF[1] + 30], [p.handF[0] + 6, p.handF[1] + 46], [p.handF[0] - 9, p.handF[1] + 34]], '#6d5a86');
      line(c, [[p.handF[0] + 1, p.handF[1] - 28], [p.handF[0] + 4, p.handF[1] + 32]], 4, '#d9a13a');
      disc(c, p.handF[0] + 4, p.handF[1], 7, 9, '#ffb02e', { line: 3 });
    } else arm(p.handF, true);
    if (anim === 'heal') {
      disc(c, p.handF[0] + 4, p.handF[1] - 5, 6, 8, '#7dffb8', { line: 3, shade: 0.1 });
      glow(c, p.handF[0] + 4, p.handF[1] - 5, 26, '#7dffb8', 0.7);
    }
  }
  if (anim === 'parry') {
    c.beginPath();
    c.arc(20, -62, 42 + i * 5, -1.25, 1.1);
    c.lineWidth = 5;
    c.strokeStyle = alpha('#8fe6ff', 0.9);
    c.stroke();
  }
  c.restore();
}
