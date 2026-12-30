import { alpha, type Ctx } from './ink.ts';
import { panorama } from './panorama.ts';
import { stars, wash, WORLDS } from './sky.ts';
import { world } from './worlds.ts';

/** How much ice there is at each distance from the planet, 0..1, with the gaps in the right places. */
const PROFILE = (() => {
  const n = 2048;
  const [from, to] = [1.22, 2.36];
  const out = new Float32Array(n);
  const wave = (x: number, f: number, s: number) => { const i = Math.floor(x * f); const u = x * f - i; const h = (k: number) => { const q = Math.sin((k + s) * 127.1) * 43758.5453; return q - Math.floor(q); }; const e = u * u * (3 - 2 * u); return h(i) * (1 - e) + h(i + 1) * e; };
  for (let i = 0; i < n; i++) {
    const q = from + (i / n) * (to - from);
    const fine = wave(q, 26, 1) * 0.3 + wave(q, 90, 2) * 0.3 + wave(q, 260, 3) * 0.4;
    // A thin inner veil, a broad bright ring, a gap, and a duller outer one
    const body = q < 1.52 ? 0.1 + (q - 1.22) * 0.75 : q < 1.95 ? 0.86 : q < 2.02 ? 0.05 : q < 2.27 ? 0.6 : 0;
    const gap = Math.abs(q - 2.214) < 0.006 ? 0.1 : 1;
    out[i] = Math.min(1, body * gap * (0.5 + fine * 0.85));
  }
  return { out, from, to, n };
})();

interface Ringed { x: number; y: number; r: number; tilt?: number; open?: number; dim?: number; light?: number; full?: number }

function half(c: Ctx, o: Required<Ringed>, front: boolean): void {
  const { x, y, r, tilt, open, dim, light, full } = o;
  const far = r * PROFILE.to;
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const [w, h] = [c.canvas.width, c.canvas.height];
  const reachY = Math.abs(far * st) + far * open * Math.abs(ct) + 2;
  const [x0, x1] = [Math.max(0, Math.floor(x - far)), Math.min(w, Math.ceil(x + far))];
  const [y0, y1] = [Math.max(0, Math.floor(y - reachY)), Math.min(h, Math.ceil(y + reachY))];
  if (x1 <= x0 || y1 <= y0) return;
  const img = new ImageData(x1 - x0, y1 - y0);
  const p = img.data;
  // The sun, turned into the ring's own frame, so the planet's shadow falls where it should
  const flat = Math.sqrt(1 - full * full);
  const [sx, sy] = [Math.cos(light) * flat, Math.sin(light) * flat];
  const S = [sx * ct + sy * st, -sx * st + sy * ct, full] as const;
  const lie = Math.sqrt(1 - open * open);
  for (let j = y0; j < y1; j++) {
    for (let i = x0; i < x1; i++) {
      const [dx, dy] = [(i - x) / r, (j - y) / r];
      const v = -dx * st + dy * ct;
      if (v > 0 !== front) continue;
      const u = dx * ct + dy * st;
      const z = v / open;
      const q = Math.sqrt(u * u + z * z);
      const at = ((q - PROFILE.from) / (PROFILE.to - PROFILE.from)) * PROFILE.n;
      if (at < 0 || at >= PROFILE.n - 1) continue;
      const k = at | 0;
      let a = PROFILE.out[k]! + (PROFILE.out[k + 1]! - PROFILE.out[k]!) * (at - k);
      if (a < 0.02) continue;
      const [px, py, pz] = [u, z * open, z * lie];
      const along = px * S[0] + py * S[1] + pz * S[2];
      const off2 = px * px + py * py + pz * pz - along * along;
      const shade = along < 0 && off2 < 1 ? 0.07 : along < 0 && off2 < 1.03 ? 0.07 + ((off2 - 1) / 0.03) * 0.93 : 1;
      const grain = ((i * 374761393 + j * 668265263) ^ ((i * j) << 3)) & 255;
      const lit = (0.66 + (grain / 255) * 0.3 + (grain > 251 ? 0.6 : 0)) * shade * dim;
      const warm = q < 1.95 ? 1 : 0.84;
      a = Math.min(1, a * 1.05);
      const o4 = ((j - y0) * (x1 - x0) + (i - x0)) * 4;
      p[o4] = 246 * lit * warm;
      p[o4 + 1] = 224 * lit * warm;
      p[o4 + 2] = 188 * lit;
      p[o4 + 3] = 255 * a;
    }
  }
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [img.width, img.height];
  sheet.getContext('2d')!.putImageData(img, 0, 0);
  c.drawImage(sheet, x0, y0);
}

/** Saturn with its rings: the far half, the planet, the rings' shadow on it, the near half. */
export function saturn(c: Ctx, o: Ringed): void {
  const q = { tilt: -0.24, open: 0.2, dim: 1, light: -2.5, full: 0.5, ...o };
  half(c, q, false);
  world(c, q.x, q.y, q.r, { ...WORLDS.saturn, light: q.light, full: q.full, dim: 0.86 * q.dim, detail: 1.3 });
  c.save();
  c.beginPath();
  c.arc(q.x, q.y, q.r, 0, Math.PI * 2);
  c.clip();
  c.translate(q.x, q.y);
  c.rotate(q.tilt);
  for (const [k, w, a] of [[1.62, 0.34, 0.34], [2.13, 0.2, 0.2]] as const) {
    c.strokeStyle = `rgba(28,12,34,${a})`;
    c.lineWidth = q.r * w * Math.max(0.12, q.open);
    c.beginPath();
    c.ellipse(0, q.r * 0.16, q.r * k, q.r * k * q.open, 0, 0, Math.PI);
    c.stroke();
  }
  c.restore();
  half(c, q, true);
}

/** The whole sky over the battle: cold stars, a warm haze of ice along the ring plane, and the planet. */
export function saturnSky(c: Ctx, w: number, h: number, o: Ringed): void {
  const mirror = o.x < w / 2;
  const scale = Math.max(1.02, o.r / h / .335);
  const crop = (v: number) => Math.max(0, Math.min(1, v / (scale - 1)));
  if (panorama(c, w, h, 'saturn', {
    scale, mirror, exposure: o.dim,
    x: crop(.694 * scale - (mirror ? 1 - o.x / w : o.x / w)),
    y: crop(.383 * scale - o.y / h),
  })) return;
  wash(c, w, h, ['#04050f', '#0a0f26', '#0c0b1c', '#05050f']);
  stars(c, w, h, 620, 17, 0.9);
  for (const [k, a] of [[2.6, 0.2], [1.5, 0.28]] as const) {
    const g = c.createRadialGradient(o.x, o.y, o.r * 0.7, o.x, o.y, o.r * k);
    g.addColorStop(0, alpha('#d8a868', a));
    g.addColorStop(1, alpha('#d8a868', 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  saturn(c, o);
}
