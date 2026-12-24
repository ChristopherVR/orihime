import { TAU, lerp } from '../../sim/math.ts';
import type { Theme } from '../../sim/stages.ts';
import { alpha, glow, pen, type Ctx } from './ink.ts';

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

export function planet(c: Ctx, x: number, y: number, r: number, base: string, o: { bands?: string[]; ice?: boolean; craters?: number; light?: number; halo?: string; seed?: number } = {}): void {
  const { light = -2.4, seed = 5 } = o;
  const rnd = pen(seed);
  if (o.halo) glow(c, x, y, r * 1.35, o.halo, 0.75);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = base;
  c.fill();
  c.clip();
  if (o.bands) {
    let q = -r;
    while (q < r) {
      const h = r * (0.05 + rnd() * 0.16);
      c.fillStyle = alpha(o.bands[Math.floor(rnd() * o.bands.length)]!, 0.75);
      c.beginPath();
      c.moveTo(x - r, y + q);
      for (let i = 0; i <= 12; i++) c.lineTo(x - r + (i / 12) * r * 2, y + q + Math.sin(i * 1.3 + q) * r * 0.018 + Math.sin((i / 12) * Math.PI) * r * 0.05);
      for (let i = 12; i >= 0; i--) c.lineTo(x - r + (i / 12) * r * 2, y + q + h + Math.sin(i * 1.7 + q) * r * 0.018 + Math.sin((i / 12) * Math.PI) * r * 0.05);
      c.fill();
      q += h * (1 + rnd() * 0.7);
    }
  }
  if (o.ice) {
    for (let i = 0; i < 26; i++) {
      const [px, py, q] = [x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2, r * (0.08 + rnd() * 0.3)];
      c.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '120,150,190'},.3)`;
      c.beginPath();
      c.ellipse(px, py, q, q * 0.45, rnd(), 0, TAU);
      c.fill();
    }
  }
  for (let i = 0; i < (o.craters ?? 0); i++) {
    const [px, py, q] = [x + (rnd() - 0.5) * r * 1.8, y + (rnd() - 0.5) * r * 1.8, r * (0.03 + rnd() ** 3 * 0.18)];
    c.beginPath();
    c.arc(px, py, q, 0, TAU);
    c.fillStyle = 'rgba(20,14,50,.24)';
    c.fill();
    c.beginPath();
    c.arc(px, py, q, light + 1.8, light + 4.4);
    c.lineWidth = Math.max(1, q * 0.14);
    c.strokeStyle = 'rgba(255,250,235,.45)';
    c.stroke();
  }
  // Night side
  const g = c.createRadialGradient(x + Math.cos(light) * r * 0.55, y + Math.sin(light) * r * 0.55, r * 0.15, x + Math.cos(light) * r * 0.3, y + Math.sin(light) * r * 0.3, r * 1.45);
  g.addColorStop(0, 'rgba(255,248,225,.35)');
  g.addColorStop(0.38, 'rgba(255,248,225,0)');
  g.addColorStop(0.62, 'rgba(12,6,40,.5)');
  g.addColorStop(1, 'rgba(6,3,22,.94)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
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
  switch (theme) {
    case 'luna':
      wash(c, w, h, ['#060716', '#0d1030', '#1a1740']);
      stars(c, w, h, 520, 4);
      planet(c, w * 0.8, h * 0.26, h * 0.13, '#a9bfd4', { ice: true, halo: '#7fb0ff' });
      planet(c, w * 0.3, h * 1.5, h * 0.92, '#b9b2b8', { craters: 60, light: -1.2 });
      break;
    case 'storm':
      wash(c, w, h, ['#1a0f2c', '#6a2f3c', '#c8763e', '#7a3440']);
      clouds(c, w, h, ['#ffcf8a', '#e08a4e', '#8a3a4a', '#ffe8c0'], 80, 8, 0.3, 0.16);
      clouds(c, w, h, ['#3a1a3a', '#5a2438'], 30, 12, 0.4, 0.14);
      c.save();
      c.translate(w * 0.72, h * 0.6);
      c.scale(1, 0.42);
      for (let i = 9; i > 0; i--) {
        c.beginPath();
        c.arc(0, 0, i * w * 0.022, i, i + 5.2);
        c.lineWidth = w * 0.013;
        c.strokeStyle = alpha(i % 2 ? '#d8543a' : '#ffc08a', 0.5);
        c.stroke();
      }
      c.restore();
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
