import { TAU, lerp } from '../../sim/math.ts';
import type { CastId } from '../../story/cast.ts';
import { CAST, castOf } from '../../story/cast.ts';
import type { ShotArt } from '../../story/scenes.ts';
import { drawFigure, type Anim, type Figure } from './figure.ts';
import { INK, alpha, blob, disc, glow, limb, line, pen, plate, round, tone, type Ctx, type Pt } from './ink.ts';
import { drawBust } from './portrait.ts';
import { drawProp } from './props.ts';
import { VESSELS, drawOrihime, drawRock, drawWreck } from './ships.ts';
import { clouds, galaxy, planet, stars, wash } from './sky.ts';

export const FW = 1600;
export const FH = 900;
export interface Beat {
  /** Seconds into the shot, stepped on twelves. */
  t: number;
  /** Whole-shot progress 0..1. */
  k: number;
  on: CastId | undefined;
  speaker: CastId | null;
  mouth: number;
  blink: number;
}
interface Painting {
  /** Painted once per shot. */
  back: (c: Ctx, on: CastId | undefined) => void;
  /** Painted every drawing, on top. */
  live?: (c: Ctx, b: Beat) => void;
}

const at = (c: Ctx, x: number, y: number, s: number, draw: () => void, flip = 1, rot = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s * flip, s);
  draw();
  c.restore();
};
const frame = (t: number, n: number, fps = 12) => Math.floor(t * fps) % n;
const crew = (id: keyof typeof CAST, arm: Figure['arm'] = 'none', outfit: Figure['outfit'] = 'uniform'): Figure => ({ look: castOf(id).look, outfit, arm });
const person = (c: Ctx, x: number, y: number, s: number, f: Figure, anim: Anim, i: number, flip = 1, back = false) => at(c, x, y, s, () => drawFigure(c, f, anim, i, back), flip);
const talk = (b: Beat, id: CastId): [Anim, number] => (b.speaker === id ? ['talk', frame(b.t, 4, 8)] : ['idle', frame(b.t, 6, 6)]);

const sun = (c: Ctx, x: number, y: number, r: number, k: number) => {
  glow(c, x, y, r * 3.4, '#ffb04a', 0.7 * k);
  disc(c, x, y, r, r, '#ffe08a', { line: 0, shade: 0.12, dx: -r * 0.2, dy: -r * 0.2 });
  glow(c, x, y, r * 1.6, '#fff0b8', 0.8 * k);
};
/** The Pall: threads being drawn across something bright. */
const pall = (c: Ctx, x: number, y: number, r: number, cover: number, seed = 5, color = '#1a0a30') => {
  const rnd = pen(seed);
  for (let i = 0; i < 110 * cover; i++) {
    const a = rnd() * TAU;
    const q = r * (0.2 + rnd() * 1.05);
    const [px, py] = [x + Math.cos(a) * q, y + Math.sin(a) * q];
    c.save();
    c.translate(px, py);
    c.rotate(a + Math.PI / 2 + (rnd() - 0.5) * 0.5);
    c.beginPath();
    c.ellipse(0, 0, r * (0.4 + rnd() * 0.7), r * (0.008 + rnd() * 0.022), 0, 0, TAU);
    c.fillStyle = rnd() < 0.2 ? alpha('#8a4aff', 0.8) : color;
    c.fill();
    c.restore();
  }
};
const snow = (c: Ctx, t: number, n: number, color = 'rgba(255,255,255,.8)') => {
  const r = pen(77);
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const [sx, sy, q] = [r() * FW, r() * FH, 1.5 + r() * 4];
    c.beginPath();
    c.arc((sx + t * (30 + q * 26)) % FW, (sy + t * (50 + q * 34)) % FH, q, 0, TAU);
    c.fill();
  }
};
const ridge = (c: Ctx, y: number, h: number, fill: string, seed: number, step = 120) => {
  const r = pen(seed);
  const pts: Pt[] = [[-40, FH + 40]];
  for (let x = -40; x <= FW + step + 40; x += step) pts.push([x, y - r() * h]);
  pts.push([FW + step + 60, FH + 40]);
  plate(c, pts, fill, { line: 6, shade: 0.2, dx: -14, dy: -22 });
};
/** Buildings left standing, with their lights out. */
const city = (c: Ctx, y: number, fill: string, seed: number, lit: number) => {
  const r = pen(seed);
  for (let x = -20; x < FW; x += 60 + r() * 60) {
    const [w, h] = [50 + r() * 70, 80 + r() * 280];
    plate(c, [[x, y], [x + 5, y - h], [x + w * 0.5, y - h - r() * 50], [x + w, y - h + 14], [x + w + 5, y]], fill, { line: 4, dx: -10, dy: -2 });
    for (let k = 0; k < 12; k++) if (r() < lit) { c.fillStyle = '#ffd98a'; c.fillRect(x + 12 + (k % 3) * 17, y - h + 34 + Math.floor(k / 3) * 32, 8, 12); }
  }
};
const drift = (c: Ctx, t: number, sx: number, n: number, seed: number) => {
  const r = pen(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [r() * FW, r() * FH, 0.3 + r()];
    const px = (((x - t * sx * z) % FW) + FW) % FW;
    line(c, [[px, y], [px + sx * 0.05 * z, y]], z * 1.7, `rgba(255,255,255,${0.3 * z})`, true);
  }
};

const bridgeSet = (c: Ctx) => {
  wash(c, FW, FH, ['#0b1030', '#1a2450']);
  c.save();
  c.beginPath();
  c.moveTo(150, 90); c.lineTo(1450, 90); c.lineTo(1560, 520); c.lineTo(40, 520); c.closePath();
  c.clip();
  wash(c, FW, 560, ['#04050f', '#131640']);
  stars(c, FW, 560, 260, 12, 1.4);
  planet(c, 1180, 430, 250, '#a9bfd4', { ice: true, halo: '#7fb0ff', light: -2.6 });
  c.restore();
  for (const [a, b] of [[[150, 90], [40, 520]], [[475, 90], [420, 520]], [[800, 90], [800, 520]], [[1125, 90], [1180, 520]], [[1450, 90], [1560, 520]]] as const) { line(c, [a, b], 30, INK); line(c, [a, b], 19, '#59658f'); }
  line(c, [[130, 90], [1470, 90]], 34, INK); line(c, [[130, 90], [1470, 90]], 22, '#6d7aa6');
  plate(c, [[-20, 520], [FW + 20, 520], [FW + 20, 640], [-20, 640]], '#39406a', { line: 7 });
  const r = pen(8);
  for (let i = 0; i < 46; i++) disc(c, 40 + i * 34, 552 + (i % 3) * 26, 7, 7, ['#ff5a4a', '#ffd966', '#8dffb0', '#7fd0ff'][Math.floor(r() * 4)]!, { line: 3, shade: 0 });
  wash2(c, 640, FH, '#232a52', '#141833');
  for (let i = 0; i < 9; i++) line(c, [[800 + (i - 4) * 90, 640], [800 + (i - 4) * 260, FH]], 4, '#39406a', true);
};
const wash2 = (c: Ctx, y0: number, y1: number, a: string, b: string) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(0, y0, FW, y1 - y0);
};

export const PAINTINGS: Record<ShotArt, Painting> = {
  sunDim: {
    back: (c) => { wash(c, FW, FH, ['#070414', '#1c0e2c', '#0a0618']); stars(c, FW, FH, 420, 3, 1.3); clouds(c, FW, FH, ['#7a2a4a', '#4a1a6a'], 20, 4, 0.2); sun(c, 860, 430, 210, 1); },
    live: (c, b) => { pall(c, 860, 430, 230, 0.35 + b.k * 0.5); planet(c, 250, 700, 70, '#7fa8d0', { ice: true, light: -0.6 }); },
  },
  earthIce: {
    back: (c) => {
      wash(c, FW, FH, ['#1a2348', '#4a5a86', '#b08a9a']);
      sun(c, 1190, 330, 62, 0.5);
      pall(c, 1190, 330, 74, 0.7);
      city(c, 660, '#46557c', 5, 0.02);
      city(c, 760, '#33406a', 9, 0.05);
      ridge(c, 760, 50, '#cfe0ee', 4);
      ridge(c, 850, 60, '#e8f2f8', 7, 170);
    },
    live: (c, b) => snow(c, b.t, 170),
  },
  harbor: {
    back: (c) => {
      wash(c, FW, FH, ['#141c3e', '#42588a', '#8fa8c4']);
      ridge(c, 560, 140, '#5a7096', 3);
      for (const x of [240, 560, 1180, 1420]) at(c, x, 700, 2.1, () => drawProp(c, 'crane', 58, 1));
      ridge(c, 760, 40, '#cfe0ee', 12);
    },
    live: (c, b) => snow(c, b.t, 140),
  },
  council: {
    back: (c) => {
      wash(c, FW, FH, ['#161026', '#2a2140', '#120d20']);
      plate(c, [[430, 90], [1170, 90], [1170, 480], [430, 480]], '#0e2038', { line: 9, shade: 0 });
      glow(c, 800, 290, 420, '#4a90c0', 0.45);
      sun(c, 800, 285, 78, 0.6);
      pall(c, 800, 285, 92, 0.8);
      for (let i = 0; i < 7; i++) line(c, [[470, 140 + i * 48], [600, 140 + i * 48]], 4, 'rgba(120,220,255,.5)', true);
      plate(c, [[150, 720], [430, 610], [1170, 610], [1450, 720], [1300, 900], [300, 900]], '#5a4048', { line: 8 });
    },
    live: (c, b) => {
      person(c, 480, 690, 3.1, crew('adeyemi'), ...talk(b, 'adeyemi'));
      person(c, 1130, 700, 3.1, crew('maro'), ...talk(b, 'maro'), -1);
      for (const x of [250, 1360]) person(c, x, 820, 3.4, { look: { ...CAST.kaito.look, coat: '#4a5240', trim: '#6a7458' }, outfit: 'coat', arm: 'none' }, 'idle', 0, x < 800 ? 1 : -1, true);
    },
  },
  capsule: {
    back: (c) => {
      wash(c, FW, FH, ['#3a1420', '#9a4a34', '#d88a50']);
      sun(c, 1240, 210, 40, 0.6);
      ridge(c, 520, 160, '#9a4a38', 5);
      ridge(c, 660, 60, '#b8583a', 9);
      blob(c, round(800, 760, 420, 80, pen(3), 0.04), '#7a3428', { line: 6 });
    },
    live: (c, b) => {
      glow(c, 800, 650, 330 + Math.sin(b.t * 2) * 30, '#8fe6ff', 0.65);
      at(c, 800, 680, 1, () => {
        plate(c, [[-120, 50], [-150, -10], [-96, -84], [90, -100], [160, -20], [124, 50]], '#e4ddd0', { line: 8, dx: -16, dy: -14 });
        plate(c, [[-70, 10], [-40, -52], [56, -60], [84, -10], [54, 24]], '#1c3c5a', { line: 6 });
        for (let i = 0; i < 6; i++) line(c, [[-46 + i * 22, 6], [-26 + i * 20, -48]], 4, i % 2 ? '#8fe6ff' : '#ffe9a0', true);
        disc(c, 6, -20, 20, 20, '#fff6d8', { line: 5, shade: 0 });
      }, 1, 0.18);
      glow(c, 806, 660, 120, '#fff2c0', 0.8);
    },
  },
  shipIce: {
    back: (c) => {
      wash(c, FW, FH, ['#070b1e', '#16305a', '#2a5a86']);
      const r = pen(6);
      for (let i = 0; i < 26; i++) { const [x, h] = [r() * FW, 60 + r() * 190]; plate(c, [[x - 34, -10], [x, h], [x + 30, -10]], '#9fc4e0', { line: 5, dx: -8, dy: 0 }); }
      glow(c, 800, 560, 620, '#5fa8e0', 0.5);
      for (const x of [230, 520, 1080, 1370]) { line(c, [[x, 230], [x, 820]], 26, INK); line(c, [[x, 230], [x, 820]], 15, '#3a4668'); }
      ridge(c, 830, 36, '#a8c8e0', 8);
    },
    live: (c, b) => {
      at(c, 790, 570, 4.6, () => drawOrihime(c, frame(b.t, 8, 6), 0, 0));
      for (const [x, y] of [[420, 420], [980, 460], [700, 700]] as const) if (Math.sin(b.t * 17 + x) > 0) glow(c, x, y, 60, '#ffe0a0', 1);
      for (const x of [300, 640, 1250]) person(c, x, 850, 1, crew('mira', 'none'), 'idle', frame(b.t, 6, 6), x > 800 ? -1 : 1);
      snow(c, b.t, 40, 'rgba(220,240,255,.6)');
    },
  },
  launch: {
    back: (c) => { wash(c, FW, FH, ['#1a2654', '#6a86b8', '#f0c8a0']); clouds(c, FW, FH, ['#ffffff', '#ffd8b0'], 24, 9, 0.2, 0.3); ridge(c, 640, 90, '#7a98ba', 5); ridge(c, 760, 30, '#d8e8f4', 6); },
    live: (c, b) => {
      const y = lerp(720, 250, Math.min(1, b.k * 1.25) ** 1.4);
      at(c, lerp(700, 900, b.k), y, 3.4, () => drawOrihime(c, frame(b.t, 8), 0, 1.3), 1, -0.1 - b.k * 0.12);
      const r = pen(21);
      for (let i = 0; i < 24; i++) {
        const v = 200 + r() * 620;
        const t = b.t * 0.7;
        const [x, py, q] = [780 + (r() - 0.5) * 1200 * Math.min(1.5, 0.35 + t), 800 - v * t + 260 * t * t, 16 + r() * 52];
        c.save(); c.translate(x, py); c.rotate(t * (r() - 0.5) * 5);
        plate(c, [[-q, q * 0.4], [-q * 0.4, -q], [q * 0.8, -q * 0.6], [q, q * 0.6]], '#dcecf8', { line: 5 });
        c.restore();
      }
      ridge(c, 840, 50, '#eef6fb', 9);
      clouds(c, FW, FH, ['#ffffff'], 16, 30 + frame(b.t, 3, 6), 0.35, 0.4, 0.78, 1);
    },
  },
  bridge: {
    back: bridgeSet,
    live: (c, b) => {
      at(c, 800, 830, 2.6, () => drawProp(c, 'chairCommand', 34, 1));
      person(c, 800, 850, 3.5, crew('maro'), ...talk(b, 'maro'));
      person(c, 380, 800, 3, crew('kaito'), ...talk(b, 'kaito'));
      person(c, 1230, 800, 3, crew('mira'), ...talk(b, 'mira'), -1);
      person(c, 1450, 850, 3.1, crew('juno'), ...talk(b, 'juno'), -1);
      glow(c, 800, 560, 500, '#7fb0ff', 0.12 + 0.05 * Math.sin(b.t * 3));
    },
  },
  closeup: {
    back: (c, on) => {
      const enemy = on === 'vael' || on === 'corvane' || on === 'tessaly';
      const l = castOf(on ?? 'maro').look;
      wash(c, FW, FH, l.holo ? ['#0a1e44', '#2a6aa0', '#0e2850'] : enemy ? ['#1c0a20', '#5a1e34', '#240c22'] : ['#141c42', '#34508a', '#1a2450']);
      const r = pen(14);
      for (let i = 0; i < 26; i++) { const y = r() * FH; line(c, [[0, y], [FW, y + (r() - 0.5) * 60]], 2 + r() * 14, alpha(l.trim, 0.05 + r() * 0.09), true); }
      glow(c, 860, 380, 620, l.trim, 0.32);
    },
    live: (c, b) => at(c, 800, 390, 2.75, () => drawBust(c, b.on ?? 'maro', b.speaker === b.on ? b.mouth : 0, b.blink)),
  },
  flyby: {
    back: (c) => { wash(c, FW, FH, ['#050614', '#121642']); stars(c, FW, FH, 380, 8, 1.3); planet(c, 1280, 980, 620, '#a9bfd4', { ice: true, halo: '#7fb0ff', light: -2.2 }); },
    live: (c, b) => { drift(c, b.t, 260, 24, 5); at(c, lerp(480, 860, b.k), lerp(470, 390, b.k), 4.8, () => drawOrihime(c, frame(b.t, 8), 0, 1.15), 1, -0.04); },
  },
  cannon: {
    back: (c) => { wash(c, FW, FH, ['#070614', '#1a1440']); stars(c, FW, FH, 260, 18, 1.4); },
    live: (c, b) => {
      const p = Math.min(1, 0.15 + b.k);
      const r = pen(40 + frame(b.t, 5));
      for (let i = 0; i < 26; i++) { const a = r() * TAU; const q = 260 + r() * 640; line(c, [[1120 + Math.cos(a) * q, 450 + Math.sin(a) * q], [1120 + Math.cos(a) * q * 0.6, 450 + Math.sin(a) * q * 0.6]], 3 + p * 4, `rgba(255,236,170,${0.25 + p * 0.5})`, true); }
      at(c, 210, 450, 7.8, () => drawOrihime(c, frame(b.t, 8), p, 0.5));
      glow(c, 1130, 470, 260 + p * 420, '#fff0a0', 0.4 + p * 0.5);
    },
  },
  fire: {
    back: (c) => { wash(c, FW, FH, ['#120a1e', '#4a2a3a']); stars(c, FW, FH, 200, 18, 1.4); },
    live: (c, b) => {
      const w = Math.min(1, b.t * 1.6);
      const y = 460 + Math.sin(b.t * 40) * 5;
      at(c, 1300, 460, 2.6, () => drawRock(c, 130, 4, false));
      for (const [q, col] of [[210, '#ff9a4a'], [140, '#ffe08a'], [74, '#ffffff']] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(330, y - q * 0.3 * w);
        c.quadraticCurveTo(700, y - q * w, FW + 40, y - q * 1.3 * w);
        c.lineTo(FW + 40, y + q * 1.3 * w);
        c.quadraticCurveTo(700, y + q * w, 330, y + q * 0.3 * w);
        c.fill();
      }
      glow(c, 1280, 460, 200 + b.t * 260, '#fff2c0', 1);
      at(c, 170, 440, 2.4, () => drawOrihime(c, frame(b.t, 8), 1, 0));
      if (b.k > 0.72) { c.fillStyle = `rgba(255,252,235,${Math.min(1, (b.k - 0.72) * 4)})`; c.fillRect(0, 0, FW, FH); }
    },
  },
  stitch: {
    back: (c) => { wash(c, FW, FH, ['#03030e', '#140a34', '#03030e']); },
    live: (c, b) => {
      const r = pen(9);
      for (let i = 0; i < 90; i++) {
        const a = r() * TAU;
        const v = ((r() + b.t * (0.35 + b.k * 0.9)) % 1) ** 2;
        const [q0, q1] = [40 + v * 1100, 40 + v * (1250 + b.k * 300)];
        line(c, [[800 + Math.cos(a) * q0, 440 + Math.sin(a) * q0 * 0.7], [800 + Math.cos(a) * q1, 440 + Math.sin(a) * q1 * 0.7]], 1.5 + v * 8, ['#8fe6ff', '#ffe9a0', '#c89aff', '#ffffff'][i % 4]!, true);
      }
      for (let i = 0; i < 5; i++) { const q = ((i / 5 + b.t * 0.5) % 1) * 900; c.beginPath(); c.ellipse(800, 440, q, q * 0.66, 0, 0, TAU); c.lineWidth = 3 + q * 0.015; c.strokeStyle = alpha('#e0b04a', 1 - q / 900); c.stroke(); }
      at(c, 800, 440, 2.6 * (1 - b.k * 0.75), () => drawOrihime(c, frame(b.t, 8), 0, 1.5), 1, Math.sin(b.t * 9) * 0.02);
      glow(c, 800, 440, 120 + b.k * 500, '#ffffff', b.k);
    },
  },
  throne: {
    back: (c) => {
      wash(c, FW, FH, ['#14060f', '#4a1428', '#1a0812']);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) plate(c, [[800 + s * (310 + i * 140), 900], [800 + s * (290 + i * 130), 40], [800 + s * (344 + i * 132), 40], [800 + s * (380 + i * 142), 900]], tone('#5a1830', -i * 0.14), { line: 6 });
      glow(c, 800, 330, 480, '#d9b45a', 0.4);
      plate(c, [[610, 780], [560, 200], [680, 60], [800, 130], [920, 60], [1040, 200], [990, 780]], '#3a0f22', { line: 9 });
      for (const y of [820, 870]) plate(c, [[420 - (y - 820), y], [1180 + (y - 820), y], [1220 + (y - 820), y + 60], [380 - (y - 820), y + 60]], '#6a2238', { line: 6 });
    },
    live: (c, b) => {
      at(c, 800, 380, 1.65, () => drawBust(c, 'vael', b.speaker === 'vael' ? b.mouth : 0, b.blink));
      person(c, 1270, 870, 3, { look: CAST.corvane.look, outfit: 'regency', arm: 'none', cape: '#5a6a70' }, ...talk(b, 'corvane'), -1);
    },
  },
  enemyBridge: {
    back: (c) => {
      wash(c, FW, FH, ['#0a1018', '#1e2c34', '#0a1018']);
      c.save(); c.beginPath(); c.ellipse(800, 300, 620, 230, 0, 0, TAU); c.clip();
      wash(c, FW, 560, ['#02020a', '#0a1236']); galaxy(c, 980, 330, 420, -0.3, ['#ffd9a0', '#7fb0ff']); c.restore();
      c.beginPath(); c.ellipse(800, 300, 620, 230, 0, 0, TAU); c.lineWidth = 34; c.strokeStyle = INK; c.stroke(); c.lineWidth = 20; c.strokeStyle = '#4a5a58'; c.stroke();
      plate(c, [[-20, 640], [FW + 20, 640], [FW + 20, 920], [-20, 920]], '#26343a', { line: 7 });
      for (let i = 0; i < 16; i++) disc(c, 60 + i * 100, 680, 11, 11, i % 3 ? '#8affd0' : '#ffb02e', { line: 4, shade: 0 });
    },
    live: (c, b) => at(c, 620, 520, 1.95, () => drawBust(c, 'corvane', b.speaker === 'corvane' ? b.mouth : 0, b.blink)),
  },
  enemyFleet: {
    back: (c) => { wash(c, FW, FH, ['#0a0818', '#2a1430', '#5a2a3a']); stars(c, FW, FH, 280, 10, 1.3); clouds(c, FW, FH, ['#8a3a4a', '#d8783e'], 22, 12, 0.18, 0.3); },
    live: (c, b) => {
      const d = b.t * 9;
      const i = frame(b.t, 8);
      for (const [x, y, s] of [[1420, 170, 0.7], [1180, 250, 0.8], [1500, 330, 0.9], [240, 230, 0.7], [420, 150, 0.6]] as const) at(c, x - d * s, y, s, () => VESSELS.destroyer!.draw(c, 'move', i, ''), -1);
      at(c, 820 - d * 1.4, 520, 2.5, () => VESSELS.carrion!.draw(c, 'move', i, ''), -1);
      for (const [x, y, s] of [[330, 780, 1.6], [1330, 760, 1.5]] as const) at(c, x - d * s * 1.4, y, s, () => VESSELS.destroyer!.draw(c, 'move', i, ''), -1);
    },
  },
  forge: {
    back: (c) => {
      wash(c, FW, FH, ['#04040e', '#120a26']);
      stars(c, FW, FH, 300, 22, 1.2);
      planet(c, 420, 760, 480, '#8f86a8', { craters: 40, light: -0.9, halo: '#5a4a9a' });
      glow(c, 1040, 380, 460, '#8a4aff', 0.5);
      at(c, 1040, 420, 1, () => {
        for (const q of [0, 1, 2, 3, 4, 5]) { const a = (q / 6) * TAU; limb(c, [[0, 0], [Math.cos(a) * 250, Math.sin(a) * 160]], 26, '#4a4163', 9); }
        c.beginPath(); c.ellipse(0, 0, 262, 170, 0, 0, TAU); c.lineWidth = 46; c.strokeStyle = INK; c.stroke(); c.lineWidth = 32; c.strokeStyle = '#6d6090'; c.stroke();
        disc(c, 0, 0, 92, 76, '#5a4f78', { line: 8 }); disc(c, 0, 0, 44, 38, '#ff9a4e', { line: 6, shade: 0 }); glow(c, 0, 0, 190, '#ff7a2e', 0.8);
        for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU; disc(c, Math.cos(a) * 262, Math.sin(a) * 170, 5, 5, '#ffb02e', { line: 3, shade: 0 }); }
      });
    },
    live: (c, b) => { for (let i = 0; i < 18; i++) { const y = 380 + (i - 9) * 14; line(c, [[1240, 420 + (i - 9) * 7], [1430, y + Math.sin(b.t * 2 + i) * 10], [FW + 20, y - 130 + i * 4 + Math.sin(b.t * 2 + i) * 22]], 3.4, i % 3 ? '#1a0a30' : '#a06aff'); } },
  },
  forgeFall: {
    back: (c) => { wash(c, FW, FH, ['#1a0714', '#8a2a24', '#f08a3e']); stars(c, FW, 500, 90, 3); },
    live: (c, b) => {
      const r = pen(15);
      for (let i = 0; i < 9; i++) { const a = r() * TAU; const q = 80 + b.k * 420 * r(); at(c, 800 + Math.cos(a) * q, 420 + Math.sin(a) * q * 0.7, 1, () => plate(c, [[-70, -20], [30, -44], [80, 8], [-20, 44]], '#4a3a5a', { line: 7 }), 1, a + b.t * 0.4); }
      for (let i = 0; i < 16; i++) { const [x, y, q] = [400 + r() * 800, 200 + r() * 460, 60 + r() * 130]; const p = (r() + b.t * 0.6) % 1; disc(c, x, y, q * p, q * p, p < 0.5 ? '#ffe08a' : '#f0703a', { line: 5 * (1 - p), shade: 0.3 }); }
      glow(c, 800, 420, 700, '#ffb04a', 0.8);
      at(c, lerp(500, 180, b.k), lerp(620, 780, b.k), 1.6 + b.k, () => drawOrihime(c, frame(b.t, 8), 0, 1.6), -1, -0.2);
    },
  },
  sunrise: {
    back: (c) => {
      wash(c, FW, FH, ['#2a3a78', '#d88a8a', '#ffd89a']);
      sun(c, 800, 470, 110, 1.2);
      pall(c, 800, 300, 260, 0.4, 8, 'rgba(40,16,60,.75)');
      city(c, 680, '#6a6a98', 5, 0.25);
      ridge(c, 760, 30, '#ffe8d8', 4);
      ridge(c, 850, 30, '#fff4ea', 7, 170);
    },
    live: (c, b) => {
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.24 + Math.sin(b.t * 0.3) * 0.03; c.fillStyle = 'rgba(255,240,190,.13)'; c.beginPath(); c.moveTo(800, 470); c.lineTo(800 + Math.cos(a - 0.05) * 1400, 470 + Math.sin(a - 0.05) * 1400); c.lineTo(800 + Math.cos(a + 0.05) * 1400, 470 + Math.sin(a + 0.05) * 1400); c.fill(); }
      const kid = (x: number, y: number, s: number, coat: string, flip: number, k: number) => person(c, x, y, s, { look: { ...CAST.kaito.look, coat, trim: '#ffe0a0', style: k % 2 ? 'curls' : 'crop' }, outfit: 'coat', arm: 'none' }, k % 2 ? 'run' : 'talk', frame(b.t + k, k % 2 ? 8 : 4, 10), flip);
      kid(560 + b.t * 14, 830, 1.5, '#c23b32', 1, 1); kid(700, 850, 1.7, '#2c7f8f', 1, 2); kid(1010 - b.t * 10, 840, 1.6, '#dd9a2b', -1, 3);
    },
  },
  desert: {
    back: (c) => {
      wash(c, FW, FH, ['#3a4a9a', '#e08aa8', '#ffdca8']);
      sun(c, 1160, 260, 78, 1); planet(c, 330, 210, 110, '#c890b8', { bands: ['#e0a8c8', '#a87098'], light: -0.4 });
      ridge(c, 560, 120, '#c898a8', 6, 200); ridge(c, 680, 70, '#e8c0a0', 9, 230);
      for (const [x, y, s, k] of [[240, 720, 3, 1], [1320, 740, 3.4, 2], [980, 680, 1.8, 3]] as const) at(c, x, y, s, () => drawProp(c, 'crystal', 50, k));
      ridge(c, 800, 40, '#f4dcb8', 3, 260);
    },
    live: (c, b) => { person(c, 640, 830, 1.5, crew('juno'), ...talk(b, 'juno')); person(c, 760, 840, 1.5, crew('reyes'), ...talk(b, 'reyes'), -1); person(c, 520, 850, 1.5, crew('kaito'), ...talk(b, 'kaito')); snow(c, b.t, 40, 'rgba(255,246,220,.7)'); },
  },
  choir: {
    back: (c) => { wash(c, FW, FH, ['#0c0828', '#2a1250', '#160a38']); stars(c, FW, FH, 220, 9, 1.3); clouds(c, FW, FH, ['#ff6ac0', '#7a4aff', '#3a6aff'], 60, 21, 0.24, 0.6); },
    live: (c, b) => {
      at(c, 930, 420 + Math.sin(b.t) * 14, 2.2, () => VESSELS.leviathan!.draw(c, frame(b.t, 16, 12) < 8 ? 'move' : 'roar', frame(b.t, 8, 6), ''), -1);
      for (let i = 0; i < 5; i++) { const q = ((i / 5 + b.t * 0.16) % 1) * 1100; c.beginPath(); c.arc(700, 430, q, 0, TAU); c.lineWidth = 4; c.strokeStyle = alpha('#ffb0f0', 0.5 * (1 - q / 1100)); c.stroke(); }
      at(c, 270, 690, 1.3, () => drawOrihime(c, frame(b.t, 8), 0, 0.4));
    },
  },
  galaxy: {
    back: (c) => { wash(c, FW, FH, ['#02020a', '#070820']); stars(c, FW, FH, 200, 31, 1.2); galaxy(c, 860, 420, 640, -0.28, ['#ffd9a0', '#8fb8ff'], 6); },
    live: (c, b) => { glow(c, 860, 420, 240 + Math.sin(b.t) * 20, '#fff0c8', 0.5); at(c, lerp(330, 380, b.k), 720, 0.75, () => drawOrihime(c, frame(b.t, 8), 0, 1), 1, -0.2); },
  },
  crossing: {
    back: (c) => { wash(c, FW, FH, ['#010108', '#04040f']); stars(c, FW, FH, 26, 31, 1); galaxy(c, 180, 560, 700, -0.5, ['#ffd9a0', '#7fb0ff'], 6); galaxy(c, 1440, 180, 42, 0.5, ['#c8d8ff', '#ffb0d0'], 8); },
    live: (c, b) => { at(c, lerp(760, 940, b.k), lerp(500, 440, b.k), 1.5, () => drawOrihime(c, frame(b.t, 8), 0, 1), 1, -0.18); glow(c, lerp(760, 940, b.k) - 10, lerp(500, 440, b.k) - 90, 34, '#ffe9a0', 0.9); },
  },
  grave: {
    back: (c) => { wash(c, FW, FH, ['#1a0f2c', '#6a2f3c', '#b8663a']); clouds(c, FW, FH, ['#ffcf8a', '#e08a4e', '#8a3a4a'], 60, 8, 0.3, 0.16); },
    live: (c, b) => {
      at(c, 820, lerp(360, 620, b.k), 2.2, () => VESSELS.carrion!.draw(c, 'stun', frame(b.t, 4, 8), ''), -1, 0.22 + b.k * 0.14);
      clouds(c, FW, FH, ['#5a2438', '#8a3a4a', '#d8783e'], 26, 44, 0.4, 0.2, 0.72, 1.05);
      at(c, 240, 190, 0.9, () => drawOrihime(c, frame(b.t, 8), 0, 0.3));
    },
  },
  box: {
    back: (c) => {
      wash(c, FW, FH, ['#2a0f16', '#7a3428', '#4a1c20']);
      glow(c, 800, 520, 620, '#ffcf8a', 0.6);
      plate(c, [[430, 800], [400, 480], [1200, 480], [1170, 800]], '#8a4a3a', { line: 10, dx: -20, dy: -16 });
      plate(c, [[400, 480], [470, 180], [1130, 180], [1200, 480]], '#a8465a', { line: 10 });
      for (let i = 1; i < 6; i++) line(c, [[400 + i * 133, 480], [470 + i * 110, 180]], 4, '#e8c878', true);
      line(c, [[420, 640], [1180, 640]], 12, '#e0b04a');
      disc(c, 800, 640, 40, 40, '#e0b04a', { line: 8 });
    },
    live: (c, b) => {
      at(c, 800, 470, 1.5, () => { line(c, [[0, 0], [0, -60]], 9); disc(c, 0, -76, 28, 24, '#d8432f', { line: 6 }); for (let k = 0; k < 7; k++) line(c, [[(k - 3) * 9, -96], [(k - 3) * 15, -128 - (k % 2) * 9]], 4, '#d8dce8'); }, Math.cos(b.t * 1.8) || 0.01);
      for (let i = 0; i < 7; i++) { const p = (i / 7 + b.t * 0.2) % 1; glow(c, 520 + i * 95 + Math.sin(b.t * 2 + i) * 20, 470 - p * 380, 26, '#ffe9a0', 1 - p); }
      ['kaito', 'juno', 'pip'].forEach((k, i) => person(c, 270 + i * 90, 850, 1.1, crew(k as 'kaito'), ...talk(b, k as CastId)));
    },
  },
  derelict: {
    back: (c) => { wash(c, FW, FH, ['#1a0f2c', '#5a2a3c', '#3a1a2c']); clouds(c, FW, FH, ['#c86a4a', '#8a3a4a', '#3a1a3a'], 44, 18, 0.3, 0.2); at(c, 820, 440, 4.4, () => drawWreck(c, 2)); },
    live: (c, b) => { glow(c, 640, 320, 90 + Math.sin(b.t * 2.5) * 70, '#ff8a6a', 0.7); clouds(c, FW, FH, ['#5a2438', '#8a4a4a'], 14, 60, 0.35, 0.18, 0.7, 1); at(c, 210 + b.t * 9, 760, 0.95, () => drawOrihime(c, frame(b.t, 8), 0, 0.5)); },
  },
  vault: {
    back: (c) => {
      wash(c, FW, FH, ['#0a1434', '#1c4a76', '#0e2444']);
      const r = pen(19);
      for (let i = 0; i < 20; i++) { const [x, up] = [r() * FW, i % 2]; at(c, x, up ? 0 : FH, 2 + r() * 3.4, () => drawProp(c, 'crystal', 50, i), 1, up ? Math.PI : 0); }
      glow(c, 800, 430, 620, '#ffe9a0', 0.7);
    },
    live: (c, b) => { at(c, 800, 430, 1.5, () => VESSELS.lantern!.draw(c, 'move', frame(b.t, 8, 6), '')); at(c, 330, 610, 1.2, () => drawOrihime(c, frame(b.t, 8), 0, 0.4)); },
  },
  title: {
    back: (c) => { wash(c, FW, FH, ['#03040f', '#0c1238', '#2a1a4a']); stars(c, FW, FH, 520, 3, 1.3); clouds(c, FW, FH, ['#2a4a9a', '#7a2a6a', '#d87a4a'], 26, 7, 0.2, 0.35, 0.35, 1); galaxy(c, 1300, 200, 190, 0.4, ['#ffd9a0', '#8fb8ff'], 4); },
    live: (c, b) => {
      const p = Math.min(1, b.t / 1.6);
      // One gold thread, drawn across the sky behind the name.
      c.beginPath();
      for (let x = -20; x <= p * FW + 20; x += 20) c.lineTo(x, 640 + Math.sin(x / 190 + 1) * 46);
      c.lineWidth = 5; c.strokeStyle = '#ffd98a'; c.stroke();
      at(c, p * 1130, 600 + Math.sin((p * 1130) / 190 + 1) * 46, 1.5, () => drawOrihime(c, frame(b.t, 8), 0, 1.2), 1, -0.05);
      lettering(c, 'ORIHIME', 800, 440, 230, p);
      if (b.t > 1.4) { c.font = '34px Oswald, sans-serif'; c.textAlign = 'center'; c.fillStyle = `rgba(255,240,210,${Math.min(1, b.t - 1.4)})`; c.fillText('T H E   L O N G   T H R E A D', 800, 530); }
    },
  },
  mess: {
    back: (c) => {
      wash(c, FW, FH, ['#20264a', '#4a4a72', '#2a2a4a']);
      for (const x of [260, 800, 1340]) { disc(c, x, 230, 120, 120, '#04050f', { line: 22, shade: 0 }); c.save(); c.beginPath(); c.arc(x, 230, 112, 0, TAU); c.clip(); c.translate(x - 112, 118); stars(c, 224, 224, 40, x, 1.2); c.restore(); c.beginPath(); c.arc(x, 230, 121, 0, TAU); c.lineWidth = 12; c.strokeStyle = '#8a92b8'; c.stroke(); }
      plate(c, [[-20, 700], [FW + 20, 700], [FW + 20, 920], [-20, 920]], '#5a5a80', { line: 7 });
      glow(c, 800, 120, 760, '#ffe0a0', 0.3);
      plate(c, [[300, 720], [360, 640], [1240, 640], [1300, 720]], '#c8c6cc', { line: 7 });
      for (const x of [480, 700, 980]) { plate(c, [[x, 650], [x + 5, 604], [x + 44, 604], [x + 48, 650]], '#e8e2d2', { line: 5 }); line(c, [[x + 24, 590], [x + 14, 570], [x + 28, 548]], 4, 'rgba(255,255,255,.5)'); }
    },
    live: (c, b) => {
      person(c, 330, 860, 3, crew('kaito'), ...talk(b, 'kaito'));
      person(c, 640, 880, 3.1, crew('mira'), ...talk(b, 'mira'));
      person(c, 960, 880, 3.1, crew('juno'), ...talk(b, 'juno'), -1);
      person(c, 1300, 860, 2.7, crew('pip'), ...talk(b, 'pip'), -1);
    },
  },
};

/** The ship's name in cast metal: chrome sky above a horizon line, gold below. */
export function lettering(c: Ctx, text: string, x: number, y: number, size: number, reveal = 1): void {
  c.save();
  c.font = `700 ${size}px Oswald, Impact, sans-serif`;
  c.textAlign = 'center';
  c.globalAlpha = reveal;
  c.lineJoin = 'round';
  c.lineWidth = size * 0.15;
  c.strokeStyle = INK;
  c.strokeText(text, x + size * 0.03, y + size * 0.05);
  c.lineWidth = size * 0.075;
  c.strokeStyle = '#ffd98a';
  c.strokeText(text, x, y);
  const g = c.createLinearGradient(0, y - size * 0.85, 0, y);
  for (const [s, col] of [[0, '#fff8e0'], [0.45, '#9fc8f0'], [0.5, '#1c2c6a'], [0.56, '#c23b32'], [1, '#ffcf6a']] as const) g.addColorStop(s, col);
  c.fillStyle = g;
  c.fillText(text, x, y);
  c.restore();
}
