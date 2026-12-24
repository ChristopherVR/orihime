import { TAU } from '../../sim/math.ts';
import type { ShotKind } from '../../sim/types.ts';
import { INK, PINK, alpha, blob, disc, glow, limb, line, pen, plate, round, tone, type Ctx, type Pt } from './ink.ts';
import { drawRock, drawWreck } from './ships.ts';

/** Furniture. `r` is its solid radius, so what you see is what you bump into. */
export function drawProp(c: Ctx, kind: string, r: number, seed: number, i = 0): void {
  const crate = (w: number, h: number, fill: string) => {
    plate(c, [[-w, -h], [-w * 0.72, -h - w * 0.42], [w * 1.14, -h - w * 0.42], [w, -h]], tone(fill, 0.25));
    plate(c, [[w, -h], [w * 1.14, -h - w * 0.42], [w * 1.14, -w * 0.38], [w, 0]], tone(fill, -0.3));
    plate(c, [[-w, 0], [-w, -h], [w, -h], [w, 0]], fill, { dx: -5, dy: -8 });
  };
  switch (kind) {
    case 'crate':
      crate(r * 0.82, r * 1.1, '#8a7a5a');
      line(c, [[-r * 0.8, -r * 1.05], [r * 0.78, -r * 0.05]], 5);
      line(c, [[-r * 0.8, -r * 1.05], [r * 0.78, -r * 0.05]], 2, '#b8a47c');
      break;
    case 'container':
      crate(r * 0.98, r * 1.15, seed % 2 ? '#a8503e' : '#3f7a86');
      for (let k = -3; k <= 3; k++) line(c, [[k * r * 0.26, -r * 1.05], [k * r * 0.26, -r * 0.08]], 4, 'rgba(20,12,40,.35)');
      break;
    case 'crane':
      disc(c, 0, -10, r, r * 0.6, '#5a6472');
      limb(c, [[0, -20], [-12, -150]], 24, '#d9a13a');
      limb(c, [[-12, -150], [96, -196]], 17, '#d9a13a');
      line(c, [[90, -194], [90, -112]], 4);
      plate(c, [[78, -112], [102, -112], [98, -94], [82, -94]], '#8a8fa3');
      plate(c, [[-32, -132], [4, -138], [8, -104], [-28, -100]], '#3a4660');
      break;
    case 'dish':
      disc(c, 0, -8, r * 0.95, r * 0.55, '#6a5a6a');
      limb(c, [[0, -14], [0, -70]], 18, '#a89a9a');
      c.save();
      c.translate(6, -104);
      c.rotate(-0.6);
      disc(c, 0, 0, 62, 34, '#e6ddd0', { dx: 8, dy: 12 });
      disc(c, 0, -4, 46, 20, '#c8b8b0', { line: 3, shade: 0.2 });
      line(c, [[0, -2], [4, -46]], 5);
      disc(c, 4, -48, 6, 6, '#ff5a4a', { line: 3 });
      c.restore();
      break;
    case 'tank':
      crate(r * 0.9, r * 0.5, '#5a4a58');
      disc(c, 0, -r * 1.1, r * 0.9, r * 0.8, '#d8a06a');
      line(c, [[-r * 0.86, -r * 1.1], [0, -r * 0.9], [r * 0.86, -r * 1.1]], 6, '#8a4a3a');
      disc(c, 0, -r * 1.86, r * 0.3, r * 0.14, '#5a4a58');
      break;
    case 'pillar':
      disc(c, 0, -4, r, r * 0.55, '#2f2747');
      plate(c, [[-r * 0.7, -4], [-r * 0.6, -190], [r * 0.6, -190], [r * 0.7, -4]], '#5a4f78', { dx: -10, dy: 0 });
      for (const y of [-46, -96, -146]) line(c, [[-r * 0.62, y], [r * 0.62, y]], 7, '#ff8a3e');
      glow(c, 0, -96, 90, '#ff7a2e', 0.35);
      disc(c, 0, -190, r * 0.74, r * 0.36, '#6d6090');
      break;
    case 'loom':
      disc(c, 0, -4, r, r * 0.5, '#2f2747');
      for (const s of [-1, 1]) limb(c, [[s * r * 0.7, -10], [s * r * 0.55, -170]], 16, '#6d6090');
      limb(c, [[-r * 0.7, -172], [r * 0.7, -172]], 16, '#d9a13a');
      // Threads of the Pall, drawn off into the dark
      for (let k = 0; k < 9; k++) {
        const x = (k - 4) * r * 0.12;
        line(c, [[x, -164], [x + Math.sin(i + k) * 5, -90], [x * 0.4, -20]], 2.6, k % 2 ? '#b07aff' : '#1a0a30');
      }
      glow(c, 0, -90, 80, '#8a4aff', 0.5);
      break;
    case 'reactor':
      disc(c, 0, -6, r, r * 0.6, '#2f2747');
      disc(c, 0, -r * 0.95, r * 0.82, r * 0.9, '#5a4f78');
      disc(c, 0, -r * 0.95, r * 0.5, r * 0.56, '#ffcf6a', { line: 5, shade: 0.15 });
      glow(c, 0, -r * 0.95, r * (1.6 + (i % 2) * 0.15), '#ff8a2e', 0.8);
      for (let k = -1; k <= 1; k++) line(c, [[k * r * 0.24, -r * 1.42], [k * r * 0.24, -r * 0.48]], 5);
      break;
    case 'crystal':
      disc(c, 0, -2, r, r * 0.5, '#8fb0c0');
      for (const [x, h, w] of [[-0.55, 1.3, 0.3], [0.5, 1.1, 0.32], [0.05, 2.1, 0.42], [-0.2, 0.9, 0.26]] as const) {
        plate(c, [[(x - w) * r, -4], [(x - w * 0.5) * r, -h * r], [(x + w * 0.3) * r, -(h + 0.25) * r], [(x + w) * r, -4]], seed % 2 ? '#8fe0d8' : '#e0a8d8', { dx: -7, dy: -3 });
        line(c, [[(x - w * 0.35) * r, -h * r * 0.86], [(x - w * 0.5) * r, -16]], 3, 'rgba(255,255,255,.8)');
      }
      break;
    case 'bones':
      for (let k = 0; k < 5; k++) {
        const x = (k - 2) * r * 0.42;
        line(c, [[x, 0], [x - 34, -70 - (k % 3) * 16], [x + 12, -112 - (k % 3) * 18]], 17);
        line(c, [[x, 0], [x - 34, -70 - (k % 3) * 16], [x + 12, -112 - (k % 3) * 18]], 10, '#f4ead8');
      }
      line(c, [[-r, 2], [r, -2]], 20);
      line(c, [[-r, 2], [r, -2]], 12, '#e4d6c0');
      break;
    case 'pipe':
      for (const x of [-r * 0.5, r * 0.3]) {
        limb(c, [[x, 0], [x, -130]], 26, '#5a6a7c');
        for (const y of [-34, -92]) line(c, [[x - 18, y], [x + 18, y]], 9, '#3a4656');
      }
      glow(c, 0, -20, 70, '#6fe8ff', 0.25);
      break;
    case 'bed':
      crate(r * 1.05, r * 0.45, '#e4dfd2');
      plate(c, [[-r * 0.98, -r * 0.5], [-r * 0.7, -r * 0.9], [r * 0.4, -r * 0.9], [r * 0.2, -r * 0.5]], '#6fa8b8', { line: 4 });
      break;
    case 'console':
      crate(r * 0.9, r * 0.9, '#39406a');
      for (let k = 0; k < 6; k++) disc(c, -r * 0.6 + k * r * 0.24, -r * 0.45, 4.5, 4.5, ['#ff5a4a', '#ffd966', '#8dffb0'][(k + i) % 3]!, { line: 2.5, shade: 0 });
      plate(c, [[-r * 0.66, -r * 0.98], [-r * 0.45, -r * 1.7], [r * 0.85, -r * 1.7], [r * 0.7, -r * 0.98]], '#123048');
      line(c, [[-r * 0.4, -r * 1.2], [0, -r * 1.5], [r * 0.5, -r * 1.25]], 3, '#8dffe0');
      break;
    case 'chairCommand':
      disc(c, 0, -2, r * 0.8, r * 0.4, '#39406a');
      plate(c, [[-r * 0.6, -30], [-r * 0.7, -110], [r * 0.4, -114], [r * 0.5, -30]], '#a83a3a');
      plate(c, [[-r * 0.8, -34], [r * 0.9, -34], [r * 0.8, -14], [-r * 0.7, -14]], '#c84a44');
      break;
    case 'locker':
      crate(r * 0.9, r * 3, '#8a90a8');
      for (const x of [-0.3, 0.3]) line(c, [[x * r, -r * 2.7], [x * r, -r * 2.2]], 4);
      break;
    case 'engine':
      disc(c, 0, -4, r, r * 0.55, '#39406a');
      disc(c, 0, -r, r * 0.8, r * 0.85, '#c8c6cc');
      disc(c, 0, -r, r * 0.5, r * 0.53, '#24346a', { line: 4 });
      for (let k = 0; k < 6; k++) line(c, [[0, -r], [Math.cos(k + i * 0.2) * r * 0.46, -r + Math.sin(k + i * 0.2) * r * 0.48]], 5, '#e0b04a');
      glow(c, 0, -r, r * 0.9, '#5fc8ff', 0.7);
      break;
    case 'speaker': {
      crate(r * 0.95, r * 3.2, '#241c3a');
      const b = i % 2 ? 1.1 : 1;
      disc(c, 0, -r * 0.95, r * 0.62 * b, r * 0.62 * b, '#4a3f6a');
      disc(c, 0, -r * 0.95, r * 0.25, r * 0.25, PINK, { line: 3, shade: 0 });
      disc(c, 0, -r * 2.35, r * 0.42 * b, r * 0.42 * b, '#4a3f6a');
      glow(c, 0, -r * 0.95, r * 1.4, i % 2 ? PINK : '#5fc8ff', 0.6);
      break;
    }
    case 'bar':
      crate(r * 1.3, r * 0.95, '#6a3a5a');
      for (let k = 0; k < 6; k++) plate(c, [[-54 + k * 20, -62], [-54 + k * 20, -82], [-51 + k * 20, -92], [-47 + k * 20, -92], [-44 + k * 20, -82], [-44 + k * 20, -62]], ['#8dffb0', '#ffb347', '#7fb4ff', '#ff8ae0'][k % 4]!, { line: 2.8 });
      break;
    case 'stool': case 'table':
      limb(c, [[0, -4], [0, -r * 0.8 - 14]], 9, '#8a90a8');
      disc(c, 0, -r * 0.8 - 20, Math.max(18, r), Math.max(10, r * 0.5), kind === 'table' ? '#5fc8ff' : '#c84a44');
      break;
    case 'spool':
      disc(c, 0, -6, r, r * 0.5, '#c8925a');
      plate(c, [[-r * 0.72, -12], [-r * 0.72, -r * 1.8], [r * 0.72, -r * 1.8], [r * 0.72, -12]], ['#3f7a86', '#d9a13a'][seed % 2]!, { dx: -10 });
      for (let k = 1; k < 8; k++) line(c, [[-r * 0.7, -k * r * 0.22], [r * 0.7, -k * r * 0.22 - 5]], 2.6, 'rgba(20,12,40,.4)');
      disc(c, 0, -r * 1.85, r, r * 0.5, '#e0b07a');
      disc(c, 0, -r * 1.85, r * 0.26, r * 0.13, INK, { line: 0, shade: 0 });
      break;
    case 'button':
      disc(c, 0, -10, r, r * 0.62, tone(seed % 2 ? '#7fb8d8' : '#e8c878', -0.3));
      disc(c, 0, -24, r, r * 0.62, seed % 2 ? '#7fb8d8' : '#e8c878');
      disc(c, 0, -24, r * 0.72, r * 0.44, seed % 2 ? '#9fd0e8' : '#f4d890', { line: 3, shade: 0.2 });
      for (const [x, y] of [[-14, -30], [14, -30], [-14, -16], [14, -16]] as const) disc(c, x, y, 6, 4, INK, { line: 0, shade: 0 });
      break;
    case 'rock': drawRock(c, r, seed, false); break;
    case 'wreck': drawWreck(c, seed); break;
    default: disc(c, 0, -r * 0.4, r, r * 0.7, '#6a6078');
  }
}

export type Thing = 'beacon' | 'chest' | 'chestOpen' | 'grave' | 'heal' | 'exit' | 'crackWall' | 'bench' | 'helm' | 'dj' | 'signal' | 'trials';
export function drawThing(c: Ctx, kind: Thing, i: number): void {
  const pulse = 0.5 + 0.5 * Math.sin((i / 8) * TAU);
  switch (kind) {
    case 'beacon':
      disc(c, 0, -3, 30, 15, '#39406a');
      limb(c, [[0, -8], [0, -74]], 11, '#c8c6cc');
      plate(c, [[-17, -74], [-12, -112], [12, -112], [17, -74]], '#ffe9a0', { shade: 0.15 });
      plate(c, [[-20, -110], [0, -130], [20, -110]], '#e0b04a');
      glow(c, 0, -92, 74 + pulse * 18, '#ffdf8a', 0.85);
      break;
    case 'chest': case 'chestOpen':
      plate(c, [[-27, 0], [-29, -24], [29, -24], [27, 0]], '#5a6a9a');
      if (kind === 'chest') {
        plate(c, [[-31, -23], [-26, -44], [26, -44], [31, -23]], '#7f90c8');
        line(c, [[-30, -23], [30, -23]], 6, '#e0b04a');
        plate(c, [[-7, -31], [7, -31], [7, -15], [-7, -15]], '#ffe08a', { line: 3 });
        glow(c, 0, -23, 40, '#ffe08a', 0.35 + pulse * 0.4);
      } else plate(c, [[-30, -25], [-34, -58], [22, -60], [30, -26]], '#4a5684');
      break;
    case 'grave':
      for (const [x, y] of [[-12, -4], [10, -3], [0, -10]] as const) plate(c, [[x - 9, y], [x - 4, y - 11], [x + 7, y - 10], [x + 10, y]], '#8a90a8', { line: 3 });
      glow(c, 0, -14, 40 + pulse * 10, '#ffcf6a', 0.9);
      break;
    case 'heal':
      disc(c, 0, -18 - pulse * 5, 13, 13, '#8dffb8', { line: 3.5 });
      plate(c, [[-3, -26 - pulse * 5], [3, -26 - pulse * 5], [3, -21 - pulse * 5], [8, -21 - pulse * 5], [8, -15 - pulse * 5], [3, -15 - pulse * 5], [3, -10 - pulse * 5], [-3, -10 - pulse * 5], [-3, -15 - pulse * 5], [-8, -15 - pulse * 5], [-8, -21 - pulse * 5], [-3, -21 - pulse * 5]], '#ffffff', { line: 0, shade: 0 });
      glow(c, 0, -18, 36, '#8dffb8', 0.7);
      break;
    case 'exit':
      for (let k = 0; k < 3; k++) {
        const y = -8 - ((i / 8 + k / 3) % 1) * 90;
        c.beginPath();
        c.ellipse(0, y, 58, 24, 0, 0, TAU);
        c.lineWidth = 5;
        c.strokeStyle = alpha('#8fe6ff', 1 - Math.abs(y + 8) / 100);
        c.stroke();
      }
      glow(c, 0, -20, 100, '#8fe6ff', 0.6);
      break;
    case 'crackWall': {
      const r = pen(4);
      blob(c, round(0, -30, 34, 44, r, 0.12), '#7a4038', { line: 5 });
      line(c, [[-10, -66], [4, -42], [-8, -26], [8, 2]], 5, INK, true);
      line(c, [[4, -42], [22, -50]], 4, INK, true);
      glow(c, 0, -30, 34, '#ffcf8a', 0.25 + pulse * 0.45);
      break;
    }
    case 'signal':
      disc(c, 0, 0, 16, 16, '#5a6a9a');
      line(c, [[0, -16], [0, -42]], 5);
      disc(c, 0, -44, 6, 6, '#ff5a4a', { line: 3, shade: 0 });
      glow(c, 0, -44, 20 + pulse * 60, '#ff8a6a', 0.8);
      break;
    case 'bench':
      plate(c, [[-62, -34], [-52, -50], [62, -50], [54, -34]], '#d9a13a');
      plate(c, [[-58, 0], [-58, -34], [54, -34], [54, 0]], '#5a6a9a');
      limb(c, [[-24, -48], [-32, -88], [2, -96]], 9, '#c8c6cc');
      glow(c, 8, -62, 20 + pulse * 26, '#9fe6ff', 0.9);
      break;
    case 'helm':
      plate(c, [[-46, 0], [-38, -46], [38, -46], [46, 0]], '#39406a');
      c.save();
      c.translate(0, -76);
      c.rotate(i * 0.05);
      for (let k = 0; k < 8; k++) line(c, [[0, 0], [Math.cos(k * 0.785) * 45, Math.sin(k * 0.785) * 45]], 7);
      c.beginPath();
      c.arc(0, 0, 32, 0, TAU);
      c.lineWidth = 13;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 7;
      c.strokeStyle = '#e0b04a';
      c.stroke();
      disc(c, 0, 0, 9, 9, '#e0b04a');
      c.restore();
      break;
    case 'dj':
      plate(c, [[-74, 0], [-66, -54], [66, -54], [74, 0]], '#3a2a5a');
      for (const x of [-34, 34]) {
        disc(c, x, -56, 25, 11, INK, { line: 4, shade: 0 });
        disc(c, x, -56, 8, 4, i % 2 ? PINK : '#5fc8ff', { line: 0, shade: 0 });
      }
      for (let k = 0; k < 9; k++) {
        const h = 7 + ((i * 5 + k * 7) % 5) * 6;
        c.fillStyle = k % 2 ? '#5fc8ff' : PINK;
        c.fillRect(-54 + k * 12.5, -8 - h, 8, h);
      }
      glow(c, 0, -56, 110, i % 2 ? PINK : '#5fc8ff', 0.45);
      break;
    case 'trials':
      plate(c, [[-34, 0], [-30, -70], [30, -70], [34, 0]], '#39406a');
      plate(c, [[-24, -62], [24, -62], [24, -26], [-24, -26]], '#123048', { line: 3.5, shade: 0 });
      line(c, [[-14, -34], [0, -54], [14, -34]], 4, '#ff8a6a', true);
      break;
  }
}

/** Shots point along +x; the renderer turns them. */
export function drawShot(c: Ctx, kind: ShotKind, pink: boolean, friendly: boolean, i: number): void {
  const flick = i % 2;
  if (pink) {
    glow(c, 0, 0, 34, PINK, 0.9);
    disc(c, 0, 0, 12 + flick, 12 - flick, PINK, { line: 4, shade: 0 });
    disc(c, -3, -3, 5, 5, '#ffe0f0', { line: 0, shade: 0 });
    return;
  }
  const streak = (len: number, w: number, color: string) => {
    glow(c, 0, 0, len * 0.8, color, 0.55);
    line(c, [[-len / 2, 0], [len / 2, 0]], w + 4, alpha(color, 0.55), true);
    line(c, [[-len / 2, 0], [len / 2, 0]], w, '#ffffff', true);
  };
  switch (kind) {
    case 'slug': streak(24, 3.5, friendly ? '#7fe0ff' : '#ffb02e'); break;
    case 'lance': streak(84, 6, '#bff0ff'); break;
    case 'shell': streak(46, 6, '#8fd0ff'); break;
    case 'bolt':
      glow(c, 0, 0, 30, '#ff9a2e', 0.8);
      plate(c, [[-16, 0], [-2, -8], [14, 0], [-2, 8]], '#ffcf5a', { line: 3.2, shade: 0 });
      break;
    case 'shard': plate(c, [[-14, 0], [0, -7], [17, 0], [0, 7]], '#a8eee0', { line: 3.4 }); glow(c, 0, 0, 22, '#a8eee0', 0.6); break;
    case 'pin':
      line(c, [[-22, 0], [22, 0]], 7);
      line(c, [[-20, 0], [20, 0]], 3, '#d8dce8');
      disc(c, -22, 0, 7, 7, '#ff5a4a', { line: 3.2 });
      break;
    case 'missile': case 'torpedo': {
      const own = friendly;
      glow(c, -18, 0, 22 + flick * 7, own ? '#7fe0ff' : '#ff7a4a', 1);
      plate(c, [[-15, -6], [7, -6], [17, 0], [7, 6], [-15, 6], [-20, 10], [-18, 0], [-20, -10]], own ? '#ece6d6' : '#8c4a4a', { line: 3 });
      line(c, [[-4, -6], [-4, 6]], 3, own ? '#c23b32' : '#ffb02e');
      break;
    }
    default: glow(c, 0, 0, 24, '#ffb02e', 0.9); disc(c, 0, 0, 9, 9, '#ffcf5a', { line: 3.4, shade: 0 });
  }
}

export type FxKind = 'hit' | 'spark' | 'star' | 'puff' | 'boom' | 'warp' | 'shot';
export const FX_FRAMES: Record<FxKind, number> = { hit: 5, spark: 5, star: 5, puff: 6, boom: 9, warp: 7, shot: 3 };
/** Hand-animated effects: a flash, a shape, and it is gone. */
export function drawFx(c: Ctx, kind: FxKind, i: number): void {
  const k = i / (FX_FRAMES[kind] - 1);
  const burst = (n: number, r0: number, r1: number, w: number, color: string, spin = 0) => {
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + spin;
      const [co, si] = [Math.cos(a), Math.sin(a)];
      plate(c, [[co * r1, si * r1], [co * r0 - si * w, si * r0 + co * w], [co * r0 * 0.6, si * r0 * 0.6], [co * r0 + si * w, si * r0 - co * w]], color, { line: 0, shade: 0 });
    }
  };
  switch (kind) {
    case 'hit':
      if (i < 2) { glow(c, 0, 0, 60, '#fff0c0', 1); burst(6, 10, 54 - i * 8, 9, '#ffffff', 0.3); }
      burst(6, 20 + k * 34, 38 + k * 36, 4 * (1 - k) + 0.5, '#ffd27a', 0.3);
      break;
    case 'spark':
      glow(c, 0, 0, 70 * (1 - k * 0.5), '#ff9ad0', 1 - k);
      burst(8, 14 + k * 20, 62 + k * 12, 6 * (1 - k) + 0.5, i % 2 ? '#ffffff' : '#ff9ad0', 0.2);
      break;
    case 'star': burst(4, 7 * (1 - k) + 1, 26 * (1 - k * 0.6), 5 * (1 - k) + 0.6, '#fff6c8'); glow(c, 0, 0, 26, '#ffe9a0', 0.6 * (1 - k)); break;
    case 'puff': {
      const r = pen(7);
      for (let j = 0; j < 6; j++) {
        const a = r() * TAU;
        const q = 12 + k * 40;
        disc(c, Math.cos(a) * q, Math.sin(a) * q * 0.7, 19 * (1 - k * 0.8), 17 * (1 - k * 0.8), '#e6e0ea', { line: 3 * (1 - k), shade: 0.2 });
      }
      break;
    }
    case 'boom': {
      const r = pen(11);
      glow(c, 0, 0, 78, '#ffb04a', 1 - k);
      if (i < 2) { disc(c, 0, 0, 46 + i * 12, 46 + i * 12, '#ffffff', { line: 0, shade: 0 }); break; }
      for (let j = 0; j < 9; j++) {
        const a = r() * TAU;
        const q = (14 + r() * 26) * (0.6 + k);
        const s = (25 - r() * 9) * (1.05 - k);
        disc(c, Math.cos(a) * q, Math.sin(a) * q - k * 10, s, s, k < 0.45 ? '#ffcf5a' : k < 0.7 ? '#f0703a' : '#5a4a68', { line: 3.4 * (1 - k * 0.6), shade: 0.35 });
      }
      break;
    }
    case 'warp':
      c.beginPath();
      c.ellipse(0, 0, 60 * (1 - k) + 3, 60 * k + 5, 0, 0, TAU);
      c.lineWidth = 7 * (1 - k) + 1;
      c.strokeStyle = '#c89aff';
      c.stroke();
      glow(c, 0, 0, 60, '#a06aff', 1 - k);
      break;
    case 'shot': glow(c, 0, 0, 36 - i * 8, '#fff0b0', 1 - k * 0.6); burst(5, 5, 24 - i * 5, 4, '#ffffff'); break;
  }
}
export type { Pt };
