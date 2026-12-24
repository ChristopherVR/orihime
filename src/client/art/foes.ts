import { TAU } from '../../sim/math.ts';
import type { EnemyKind } from '../../sim/types.ts';
import { CAST } from '../../story/cast.ts';
import { drawFigure, type Anim, type Figure } from './figure.ts';
import { INK, PINK, blob, disc, glow, joint, limb, line, pen, plate, round, tone, type Ctx, type Pt } from './ink.ts';

/** Every enemy is drawn as one of these, whatever its brain is up to. */
export type Act = 'move' | 'wind' | 'act' | 'rest' | 'stun' | 'roar' | 'dead';
export const ACT_FRAMES: Record<Act, number> = { move: 8, wind: 3, act: 3, rest: 1, stun: 4, roar: 4, dead: 1 };
export interface Drawing {
  box: { l: number; t: number; r: number; b: number };
  /** `pose` is the boss move's pose; `i` the drawing number. */
  draw: (c: Ctx, a: Act, i: number, pose: string) => void;
}
const box = (w: number, up: number, down = 30) => ({ l: -w, t: -up, r: w, b: down });

const REGENCY = { skin: '#b9c2a0', hair: '#4c4258', style: 'helm', coat: '#5d5170', trim: '#d9a13a', eyes: '#c8a020' } as const;
const soldier = (f: Partial<Figure>, poses: Partial<Record<Act, Anim>>): Drawing => {
  const fig: Figure = { look: REGENCY, outfit: 'regency', arm: 'none', ...f };
  const map: Record<Act, Anim> = { move: 'run', wind: 'wind', act: 'cut', rest: 'idle', stun: 'hurt', roar: 'parry', dead: 'dead', ...poses };
  const s = fig.size ?? 1;
  return { box: box(130 * s, 160 * s), draw: (c, a, i) => drawFigure(c, fig, map[a], a === 'rest' ? 2 : i, false) };
};

/** Mechanical leg: hip, knee, foot. */
const strut = (c: Ctx, hip: Pt, foot: Pt, l: number, side: number, w: number, fill: string) => {
  const k = joint(hip, foot, l, l, side);
  limb(c, [hip, k], w * 1.25, fill);
  limb(c, [k, [foot[0], foot[1] - w * 0.7]], w, tone(fill, -0.15));
  disc(c, k[0], k[1], w * 0.85, w * 0.85, tone(fill, 0.2), { line: 3.5 });
  plate(c, [[foot[0] - w, foot[1]], [foot[0] - w * 0.5, foot[1] - w * 0.9], [foot[0] + w * 0.5, foot[1] - w * 0.9], [foot[0] + w * 1.1, foot[1]]], tone(fill, -0.3), { line: 3.5 });
};
const eye = (c: Ctx, x: number, y: number, r: number, color = '#ffb02e') => {
  disc(c, x, y, r, r, '#2a1420', { line: 3, shade: 0 });
  disc(c, x, y, r * 0.55, r * 0.55, color, { line: 0, shade: 0 });
  glow(c, x, y, r * 2.8, color, 0.8);
};
const sway = (a: Act, i: number) => (a === 'move' ? Math.sin((i / 8) * TAU) : 0);

export const FOES: Partial<Record<EnemyKind, Drawing>> = {
  trooper: soldier({ arm: 'rifle' }, { wind: 'aim', act: 'aim', rest: 'aim' }),
  lancer: soldier({ arm: 'lance', cape: '#8c2f45', look: { ...REGENCY, coat: '#6a4260' } }, { wind: 'heavyWind', act: 'finish' }),
  shield: soldier({ arm: 'shield', size: 1.12, look: { ...REGENCY, coat: '#4f4a72' } }, { move: 'run', wind: 'wind', act: 'finish' }),
  wraith: soldier({ outfit: 'hollow', arm: 'claws', look: { ...REGENCY, trim: '#6fe8ff' }, glow: 0 }, { move: 'thread', wind: 'heavyWind', act: 'heavy' }),
  warden: soldier({ arm: 'twin', cape: '#9c3a2c', size: 1.35, look: { ...REGENCY, coat: '#7c3d34', hair: '#8a5a3a', trim: '#f0c65a' } }, { wind: 'heavyWind', act: 'finish' }),
  tessaly: soldier({ arm: 'sabre', cape: '#c84a6a', size: 1.3, glow: 4, look: CAST.tessaly.look }, { rest: 'idle' }),

  drone: {
    box: box(60, 70, 50),
    draw: (c, a, i) => {
      const w = 26 + (i % 2) * 8;
      for (const s of [-1, 1]) {
        line(c, [[s * 12, -16], [s * 28, -26]], 7);
        c.beginPath();
        c.ellipse(s * 30, -30, w, 5, 0, 0, TAU);
        c.fillStyle = 'rgba(200,225,255,.45)';
        c.fill();
      }
      disc(c, 0, -10, 22, 20, a === 'stun' ? '#6d6480' : '#7a6a94');
      plate(c, [[-20, -14], [20, -16], [22, -8], [-21, -6]], '#d9a13a', { line: 3 });
      eye(c, 9, -7, a === 'wind' ? 10 : 7, a === 'wind' ? '#ff4d4d' : '#ffb02e');
    },
  },
  hound: {
    box: box(90, 90),
    draw: (c, a, i) => {
      const s = sway(a, i);
      const low = a === 'wind' ? 11 : a === 'stun' ? 15 : 0;
      const leap = a === 'act' ? 13 : 0;
      for (const [x, k, b] of [[-26, s, 0.8], [22, -s, 0.8], [-20, -s, 1], [28, s, 1]] as const) {
        strut(c, [x, -34 + low], [x + k * 15 + leap * (x > 0 ? 1.5 : -1.8), -Math.max(0, k) * 8 - leap * 0.4], 21, x > 0 ? 1 : -1, 7, b < 1 ? '#494159' : '#6b6080');
      }
      plate(c, [[-38, -44 + low], [-18, -57 + low], [20, -58 + low], [36, -46 + low], [28, -30 + low], [-32, -29 + low]], '#74688c');
      plate(c, [[-30, -48 + low], [-14, -64 + low], [2, -57 + low], [16, -65 + low], [22, -54 + low]], '#d9a13a', { line: 3.5 });
      const hx = 42 + leap * 0.6;
      plate(c, [[hx - 16, -66 + low], [hx + 8, -67 + low], [hx + 28, -54 + low], [hx + 26, -49 + low], [hx + 4, -47 + low], [hx - 14, -46 + low]], '#867a9e');
      const jaw = a === 'act' ? 13 : a === 'wind' ? 8 : 3;
      plate(c, [[hx - 4, -47 + low], [hx + 25, -47 + low + jaw * 0.6], [hx + 21, -42 + low + jaw], [hx - 2, -40 + low + jaw * 0.4]], '#514766', { line: 3.5 });
      eye(c, hx + 7, -58 + low, 4.6, a === 'wind' || a === 'act' ? PINK : '#ffb02e');
    },
  },
  mortar: {
    box: box(70, 100),
    draw: (c, a, i) => {
      const kick = a === 'act' || a === 'rest' ? 8 : 0;
      plate(c, [[-40, 0], [-30, -20], [30, -20], [40, 0]], '#4a4159');
      for (const x of [-32, 32]) disc(c, x, -3, 9, 6, '#d9a13a', { line: 3.5 });
      disc(c, 0, -25, 24, 17, '#6b6080');
      c.save();
      c.translate(0, -32 + kick);
      c.rotate(-1.1);
      plate(c, [[-6, -13], [44, -15], [50, -11], [50, 11], [44, 15], [-6, 13]], '#8a7ea2');
      line(c, [[40, -15], [40, 15]], 5, '#d9a13a');
      if (a === 'wind') glow(c, 52, 0, 22 + i * 7, '#ff9a3e', 0.9);
      c.restore();
      eye(c, 16, -25, 5);
    },
  },
  crawler: {
    box: box(50, 60),
    draw: (c, a, i) => {
      const s = sway(a, i);
      for (const [x, k] of [[-14, s], [0, -s], [14, s]] as const) line(c, [[x, -14], [x + k * 7 - 4, -4], [x + k * 9, 0]], 5);
      disc(c, 0, -20, 20, 16, a === 'wind' && i % 2 ? '#ff6a4a' : '#6b6080');
      line(c, [[-19, -21], [19, -23]], 5, '#d9a13a');
      line(c, [[0, -35], [4, -43], [10, -45]], 4);
      glow(c, 11, -46, a === 'wind' ? 30 : 13, '#ff7a3e', 1);
      eye(c, 11, -18, 4);
    },
  },
  crab: {
    box: box(100, 90),
    draw: (c, a, i) => {
      const s = sway(a, i);
      const glass = '#8fd8d0';
      for (const [x, k] of [[-30, s], [-14, -s], [14, s], [30, -s]] as const) line(c, [[x * 0.7, -20], [x * 1.35, -28 - k * 5], [x * 1.55 + k * 5, 0]], 7);
      const raise = a === 'wind' ? 24 + i * 3 : 0;
      const snap = a === 'act' ? 20 : 0;
      for (const q of [-1, 1]) {
        const at: Pt = [q * (40 - snap * (q < 0 ? 0.2 : 0)) + snap, -26 - raise];
        limb(c, [[q * 22, -26], at], 8, '#5aa8a8');
        plate(c, [[at[0] - 8, at[1] + 6], [at[0] - 6, at[1] - 14], [at[0] + 10, at[1] - 22], [at[0] + 20, at[1] - 8], [at[0] + 9, at[1] - 7], [at[0] + 21, at[1] + 4], [at[0] + 8, at[1] + 12]], glass);
      }
      plate(c, [[-34, -18], [-26, -36], [-8, -44], [14, -43], [31, -33], [36, -16], [18, -8], [-20, -8]], glass);
      for (const [x, h] of [[-16, 24], [0, 34], [15, 22]] as const) plate(c, [[x - 7, -38], [x - 1, -40 - h], [x + 8, -37]], '#d4fff2', { line: 3.5, shade: 0.2 });
      for (const x of [8, 20]) eye(c, x, -23, 4, '#ff7ac0');
    },
  },

  walker: {
    box: { l: -190, t: -330, r: 210, b: 40 },
    draw: (c, a, i, pose) => {
      const s = sway(a, i);
      const crouch = a === 'wind' ? 26 : a === 'stun' ? 54 : a === 'dead' ? 110 : a === 'act' && pose === 'swing' ? 14 : 0;
      const steel = '#6f7f8c';
      const kick = a === 'act' && pose === 'swing' ? 74 : 0;
      const y = -178 + crouch;
      strut(c, [-28, y + 34], [-64 - s * 24, -Math.max(0, -s) * 22], 82, -1, 20, tone(steel, -0.28));
      // The torso is a chunk of the harbor it walked through.
      plate(c, [[-78, y + 38], [-86, y - 46], [-50, y - 76], [44, y - 80], [84, y - 44], [80, y + 34], [30, y + 52], [-40, y + 52]], steel);
      plate(c, [[-84, y - 46], [-104, y - 108], [-62, y - 128], [-28, y - 96], [6, y - 122], [18, y - 80], [-50, y - 74]], '#a88f78');
      for (const [x, q] of [[-82, -96], [-60, -106], [-20, -92]] as const) plate(c, [[x, y + q], [x + 13, y + q - 1], [x + 13, y + q + 14], [x, y + q + 15]], '#2b2436', { line: 3, shade: 0 });
      line(c, [[-76, y + 16], [78, y + 10]], 5, '#d9a13a');
      plate(c, [[18, y - 52], [82, y - 50], [94, y - 20], [70, y + 2], [22, y]], '#3a3450');
      eye(c, 62, y - 26, 13, a === 'wind' ? '#ff4d4d' : '#ffb02e');
      const lift = a === 'wind' && pose === 'shoot' ? 10 : 0;
      plate(c, [[36, y + 12 - lift], [112, y + 4 - lift], [128, y + 9 - lift], [128, y + 25 - lift], [112, y + 31 - lift], [36, y + 38 - lift]], '#8d9aa6');
      if (pose === 'shoot' && a !== 'move') glow(c, 130, y + 17 - lift, 50, '#ffb02e', 0.8);
      strut(c, [26, y + 40], [58 + s * 24 + kick, -Math.max(0, s) * 22 - kick * 0.45], 82, -1, 23, steel);
      if (a === 'stun') for (let k = 0; k < 3; k++) glow(c, -30 + k * 40, y - 60 - ((i * 13 + k * 20) % 34), 24, '#ffd27a', 0.7);
    },
  },
  burrower: {
    box: { l: -170, t: -260, r: 210, b: 60 },
    draw: (c, a, i, pose) => {
      const s = sway(a, i) * 9 + (a === 'stun' ? 30 : 0);
      const rear = a === 'wind' ? -26 : a === 'act' && pose === 'swing' ? 44 : 0;
      const shell = '#c9a26a';
      const segs: [number, number, number][] = [[-86, -26, 40], [-52, -62, 48], [-12, -106 + s * 0.3, 52], [22 + rear * 0.4, -150 + s + Math.abs(rear) * 0.3, 50], [62 + rear, -172 + s + Math.max(0, rear) * 1.5, 46]];
      c.beginPath();
      c.ellipse(-70, 8, 78, 24, 0, 0, TAU);
      c.fillStyle = '#b98a58';
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = INK;
      c.stroke();
      for (const [x, y, r] of segs) {
        disc(c, x, y, r, r * 0.86, shell);
        plate(c, [[x - r * 0.5, y - r * 0.62], [x - r * 0.15, y - r * 1.3], [x + r * 0.35, y - r * 0.72]], '#8fd8d0', { line: 4 });
        line(c, [[x - r * 0.7, y + r * 0.3], [x, y + r * 0.55], [x + r * 0.75, y + r * 0.2]], 4, tone(shell, -0.4));
      }
      const [hx, hy] = segs[4]!;
      const open = a === 'wind' || a === 'act' || a === 'roar' ? 25 : 9;
      for (const q of [-1, 0, 1]) {
        c.save();
        c.translate(hx + 24, hy + 5);
        c.rotate(q * (open / 26) + 0.12);
        plate(c, [[-6, -14], [38, -10], [62, 0], [38, 10], [-6, 14]], q ? '#a87a4e' : '#d8b27c');
        for (const t of [16, 32]) plate(c, [[t, q < 0 ? 8 : -8], [t + 5, q < 0 ? 20 : -20], [t + 10, q < 0 ? 7 : -7]], '#fff4d8', { line: 2.5, shade: 0 });
        c.restore();
      }
      glow(c, hx + 30, hy + 5, 40, '#ff6a8a', a === 'move' ? 0.4 : 0.9);
      for (const [x, y] of [[-6, -24], [12, -31]] as const) eye(c, hx + x, hy + y, 6, '#8ffff0');
    },
  },
  loader: {
    box: { l: -210, t: -300, r: 240, b: 40 },
    draw: (c, a, i, pose) => {
      const s = sway(a, i);
      const y = -150 + (a === 'stun' ? 36 : a === 'wind' ? 12 : 0);
      const paint = '#d98a2e';
      for (const [x, k] of [[-44, -s], [40, s]] as const) strut(c, [x * 0.7, y + 60], [x * 1.25 + k * 18, -Math.max(0, k) * 14], 50, -1, 24, x < 0 ? '#5a5468' : '#726a84');
      const hold = pose === 'swing' ? (a === 'wind' ? [-20, -210] : a === 'act' ? [150, -70] : [96, -100]) : a === 'wind' || a === 'act' ? [110, -190] : [92, -92];
      const claw = (hand: Pt, back: boolean) => {
        const sh: Pt = [back ? -46 : 52, y - 26];
        const e = joint(sh, hand, 78, 74, 1);
        limb(c, [sh, e, hand], 24, back ? '#5a5468' : '#7d748f');
        disc(c, sh[0], sh[1], 26, 26, back ? tone(paint, -0.3) : paint);
        for (const q of [-1, 1]) plate(c, [[hand[0] - 8, hand[1] + q * 8], [hand[0] + 24, hand[1] + q * 28], [hand[0] + 54, hand[1] + q * 18], [hand[0] + 50, hand[1] + q * 8], [hand[0] + 24, hand[1] + q * 12]], '#a9a3b5');
      };
      claw([hold[0]! - 62, hold[1]! + 18], true);
      plate(c, [[-64, y + 60], [-72, y - 40], [-40, y - 78], [44, y - 78], [74, y - 38], [66, y + 60]], paint);
      // Hazard stripes, mostly scraped off.
      for (let k = 0; k < 5; k++) plate(c, [[-56 + k * 25, y + 54], [-44 + k * 25, y + 34], [-32 + k * 25, y + 34], [-44 + k * 25, y + 54]], '#2b2436', { line: 0, shade: 0 });
      plate(c, [[-30, y - 66], [38, y - 66], [50, y - 14], [-36, y - 14]], '#1d2c38');
      line(c, [[-20, y - 58], [6, y - 32], [-8, y - 18]], 2.5, '#9fd8e8');
      eye(c, 16, y - 40, 12, '#6fe8ff');
      plate(c, [[-20, y - 78], [-16, y - 96], [18, y - 96], [22, y - 78]], '#5a5468');
      glow(c, 1, y - 92, a === 'wind' ? 46 : 26, i % 2 ? '#ff8a3e' : '#ffcf6a', 0.9);
      claw(hold as unknown as Pt, false);
    },
  },
  sovereign: {
    box: { l: -260, t: -390, r: 280, b: 50 },
    draw: (c, a, i, pose) => {
      const s = sway(a, i);
      const g = ['#7fd4d0', '#a8eee0', '#d8fff4'] as const;
      const y = -140 + (a === 'stun' ? 50 : a === 'wind' ? 10 : 0) + Math.abs(s) * 5;
      for (const [x, k] of [[-120, s], [-82, -s], [84, s], [122, -s]] as const) {
        const knee: Pt = [x * 1.25, y - 34 - k * 8];
        limb(c, [[x * 0.45, y + 10], knee], 19, g[0]);
        plate(c, [[knee[0] - 10, knee[1] - 5], [knee[0] + 10, knee[1] - 5], [x * 1.42 + k * 12 + 4, 0], [x * 1.42 + k * 12 - 4, 0]], g[1]);
      }
      // Crown of crystal
      for (const [x, h, w] of [[-86, 96, 25], [-50, 150, 30], [-8, 196, 36], [38, 146, 30], [76, 88, 25]] as const) {
        plate(c, [[x - w, y - 24], [x - w * 0.3, y - 34 - h], [x + w * 0.25, y - 28 - h * 0.92], [x + w, y - 22]], g[1], { shade: 0.26 });
        line(c, [[x - w * 0.15, y - 30 - h * 0.8], [x + w * 0.2, y - 30]], 3, '#ffffff');
      }
      glow(c, 0, y - 90, 150, '#9affea', a === 'wind' || a === 'act' ? 0.6 : 0.25);
      plate(c, [[-104, y + 6], [-76, y - 42], [0, y - 62], [82, y - 44], [112, y + 2], [66, y + 46], [-62, y + 48]], g[0], { shade: 0.4 });
      plate(c, [[-58, y + 2], [0, y - 34], [66, y - 2], [38, y + 34], [-34, y + 36]], '#2d4a6a');
      for (const [x, q, r] of [[-28, 4, 8], [0, -10, 11], [28, 2, 9], [6, 18, 6]] as const) eye(c, x, y + q, r, '#ff8ad0');
      const reach = pose === 'swing' ? (a === 'wind' ? [70, -250] : a === 'act' ? [185, -80] : [130, -120]) : a === 'wind' ? [120, -230] : [128, -116];
      for (const q of [-1, 1]) {
        const h: Pt = [q < 0 ? -reach[0]! * 0.85 : reach[0]!, reach[1]! + (q < 0 ? 18 : 0)];
        const e = joint([q * 84, y + 2], h, 74, 74, q);
        limb(c, [[q * 84, y + 2], e, h], 21, g[0]);
        c.save();
        c.translate(h[0], h[1]);
        c.scale(q, 1);
        c.rotate(a === 'act' ? 0.5 : -0.35);
        plate(c, [[-16, 12], [-14, -22], [20, -46], [66, -36], [32, -18], [70, 6], [24, 26]], g[2], { shade: 0.3 });
        c.restore();
      }
    },
  },
};

/** Crystal growths, sparks: tiny seeded clutter shared by several drawings. */
export function sparks(c: Ctx, x: number, y: number, r: number, n: number, color: string, seed: number): void {
  const rnd = pen(seed);
  for (let i = 0; i < n; i++) blob(c, round(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2, 4, 4, rnd), color, { line: 0, shade: 0 });
}
