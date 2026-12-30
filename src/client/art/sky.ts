import { TAU, lerp } from '../../sim/math.ts';
import type { Theme } from '../../sim/stages.ts';
import { alpha, glow, pen, type Ctx } from './ink.ts';
import { saturnSky } from './rings.ts';
import { panorama, settings } from './panorama.ts';
import { world, type World } from './worlds.ts';

/** The places this story passes, as they look from space. */
export const WORLDS = {
  /** Home, frozen over */
  earth: { kind: 'ice', tones: ['#2c4a70', '#5c86ae', '#a4c4dc', '#eaf4fb'], air: '#7fc0ff', seed: 9 },
  moon: { kind: 'moon', tones: ['#4b4958', '#7a7785', '#a6a2a9', '#dcd8d4'], seed: 5 },
  mars: { kind: 'rock', tones: ['#5c2620', '#9c4a30', '#cf7c4c', '#f0c8a0'], air: '#ff9a6a', seed: 6 },
  jupiter: { kind: 'gas', tones: ['#7c3b30', '#bd7850', '#e2b98c', '#fbeed8'], air: '#e8a878', seed: 9 },
  saturn: { kind: 'gas', tones: ['#94714f', '#c39e6e', '#e2c795', '#f8ebca'], air: '#d8b080', seed: 12 },
  forge: { kind: 'rock', tones: ['#2a2040', '#4e4068', '#786892', '#b0a0c0'], air: '#7a4ac8', seed: 3 },
  kharis: { kind: 'ice', tones: ['#a8604a', '#d69a70', '#f0cc9c', '#fff4dc'], air: '#ffc890', seed: 14 },
} satisfies Record<string, World>;

/** Airbrush: big soft clouds laid over each other, the way the old backgrounds were painted. */
export function clouds(c: Ctx, w: number, h: number, colors: string[], n: number, seed: number, a = 0.22, flat = 0.55, y0 = 0, y1 = 1): void {
  const r = pen(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, q] = [r() * w, lerp(y0, y1, r()) * h, (0.08 + r() * 0.26) * w];
    c.save();
    c.translate(x, y);
    c.rotate((r() - 0.5) * 0.7);
    c.scale(1, flat);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, q);
    const col = colors[Math.floor(r() * colors.length)]!;
    g.addColorStop(0, alpha(col, a));
    g.addColorStop(0.55, alpha(col, a * 0.45));
    g.addColorStop(1, alpha(col, 0));
    c.fillStyle = g;
    c.fillRect(-q, -q, q * 2, q * 2);
    c.restore();
  }
}
export function stars(c: Ctx, w: number, h: number, n: number, seed: number, size = 1): void {
  const r = pen(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, k] = [r() * w, r() * h, r()];
    c.fillStyle = `rgba(${k > 0.8 ? '255,214,170' : k > 0.6 ? '180,215,255' : '255,255,255'},${0.35 + r() * 0.65})`;
    const q = (k > 0.97 ? 2.4 : 0.6 + r()) * size;
    c.beginPath();
    c.arc(x, y, q, 0, TAU);
    c.fill();
    if (k > 0.985) glow(c, x, y, 16 * size, '#bcd8ff', 0.8);
  }
}
export function wash(c: Ctx, w: number, h: number, stops: string[]): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

/** Spiral galaxy, seen at a slant. */
export function galaxy(c: Ctx, x: number, y: number, r: number, tilt: number, colors: [string, string], seed = 3): void {
  const rnd = pen(seed);
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(1, 0.42);
  glow(c, 0, 0, r * 0.9, colors[0], 0.5);
  for (let i = 0; i < 2600; i++) {
    const t = rnd() ** 0.7;
    const a = t * 7.5 + (i % 2) * Math.PI + (rnd() + rnd() + rnd() - 1.5) * (0.9 - t * 0.2);
    const q = t * r;
    c.fillStyle = alpha(rnd() < 0.5 ? colors[0] : rnd() < 0.6 ? colors[1] : '#ffffff', 0.25 + (1 - t) * 0.6);
    c.beginPath();
    c.arc(Math.cos(a) * q, Math.sin(a) * q, 0.8 + rnd() * r * 0.007, 0, TAU);
    c.fill();
  }
  glow(c, 0, 0, r * 0.3, '#fff2cc', 1);
  c.restore();
}

/** Backdrop behind the space missions. */
export function drawSky(c: Ctx, w: number, h: number, theme: Theme): void {
  const plate = settings[theme];
  if (plate && theme !== 'rings' && panorama(c, w, h, plate, { exposure: theme === 'storm' ? .84 : .95 })) return;
  switch (theme) {
    case 'luna':
      wash(c, w, h, ['#060716', '#0d1030', '#1a1740']);
      stars(c, w, h, 520, 4);
      glow(c, w * 0.8, h * 0.26, h * 0.26, '#4a80d8', 0.35);
      world(c, w * 0.8, h * 0.26, h * 0.14, { ...WORLDS.earth, light: -2.5, full: 0.35, dim: 0.74 });
      world(c, w * 0.3, h * 1.5, h * 0.92, { ...WORLDS.moon, light: -2.2, full: 0.3, detail: 1.7, dim: 0.58 });
      break;
    case 'rings':
      saturnSky(c, w, h, { x: w * 0.7, y: h * 0.2, r: h * 0.3, tilt: -0.3, open: 0.24, dim: 0.8 });
      break;
    case 'storm':
      // Low over the cloud tops, with the curve of the planet and two of its moons above
      wash(c, w, h, ['#07050f', '#1a0f24', '#2a1626']);
      stars(c, w, h, 300, 8);
      world(c, w * 0.42, h * 1.62, h * 1.42, { ...WORLDS.jupiter, tones: ['#5c2a2a', '#9a5a40', '#c4926a', '#e8d0ac'], light: -2.2, full: 0.55, detail: 1.5, dim: 0.66 });
      world(c, w * 0.83, h * 0.15, h * 0.055, { ...WORLDS.kharis, air: undefined, light: -2.2, seed: 21 });
      world(c, w * 0.13, h * 0.1, h * 0.022, { ...WORLDS.moon, light: -2.2, seed: 8 });
      break;
    case 'nebula':
      wash(c, w, h, ['#0c0828', '#2a1250', '#160a38']);
      stars(c, w, h, 380, 9);
      clouds(c, w, h, ['#ff6ac0', '#7a4aff', '#3a6aff', '#c04aff'], 60, 21, 0.24, 0.6);
      clouds(c, w, h, ['#5affe0', '#ffb0e8'], 16, 33, 0.16, 0.5);
      break;
    case 'rim':
      wash(c, w, h, ['#02020a', '#05061a', '#0a0a26']);
      stars(c, w, h, 90, 14);
      galaxy(c, w * 0.2, h * 0.72, w * 0.46, -0.32, ['#ffd9a0', '#7fb0ff']);
      galaxy(c, w * 0.88, h * 0.2, w * 0.05, 0.6, ['#c8d8ff', '#ffb0d0'], 8);
      break;
    case 'reef':
      // Green-black water with a drowned sun in it.
      wash(c, w, h, ['#04141c', '#0c3a42', '#1a5a56', '#08202a']);
      stars(c, w, h, 160, 31);
      glow(c, w * 0.68, h * 0.3, h * 0.42, '#b8ffd8', 0.5);
      glow(c, w * 0.68, h * 0.3, h * 0.1, '#f4ffe0', 0.9);
      clouds(c, w, h, ['#1a6a6a', '#0a2a3a', '#4aa88a'], 60, 41, 0.24, 0.28);
      clouds(c, w, h, ['#02121a', '#062028'], 26, 43, 0.4, 0.2, 0.5, 1);
      break;
    case 'comet':
      wash(c, w, h, ['#0a1434', '#1c3a66', '#2a5a80']);
      clouds(c, w, h, ['#bff0ff', '#5a90d0', '#fff0b0'], 50, 17, 0.2, 0.5);
      stars(c, w, h, 200, 3);
      break;
    default:
      wash(c, w, h, ['#05060f', '#10122a']);
      stars(c, w, h, 420, 6);
      clouds(c, w, h, ['#2a4a8a', '#5a2a6a'], 18, 5, 0.16);
  }
}
