import { TAU, lerp } from '../../sim/math.ts';
import type { Theme } from '../../sim/stages.ts';
import { alpha, glow, pen, type Ctx } from './ink.ts';
import { paintSky } from './paint.ts';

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
    case 'luna': return paintSky(c, w, h, 'moon', ['#05060f', '#0b0e2a', '#171a4a', '#2c2a6e', '#4a4096'], [-0.35, -2.3, 1.95]);
    case 'storm': return paintSky(c, w, h, 'storm', ['#180a26', '#3c1636', '#702a3c', '#a84c3a', '#dc8c54'], [0.75, -0.25, 0.34]);
    case 'nebula': return paintSky(c, w, h, 'nebula', ['#0a0626', '#26105c', '#5a1f96', '#b83aa6', '#ff9ad0'], [0.55, 0.25, 1]);
    case 'rim': return paintSky(c, w, h, 'galaxy', ['#02020a', '#0a0c2c', '#6a94ff', '#ffb877', '#fff0d0'], [-1.05, -0.45, 1.75, 0.36]);
    case 'reef': return paintSky(c, w, h, 'reef', ['#03121a', '#08303a', '#12565a', '#3aa08c', '#d0ffdc'], [0.62, 0.42, 1]);
    case 'comet': return paintSky(c, w, h, 'crystal', ['#050d28', '#102c5e', '#2c64a8', '#6fb4e0', '#e4f8ff']);
    default: return paintSky(c, w, h, 'deep', ['#05050f', '#0c0f2c', '#1a1c4e', '#33296e', '#4d3a86']);
  }
}
