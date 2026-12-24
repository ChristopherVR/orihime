import { TAU } from '../../sim/math.ts';
import type { Theme } from '../../sim/stages.ts';
import type { Shape } from '../../sim/zone.ts';
import { INK, alpha, blob, disc, glow, line, pen, plate, round, type Ctx, type Pt } from './ink.ts';

/** Floor squash that fakes the three-quarter camera on foot. Space is seen side on. */
export const SQUASH = 0.72;
export const CHUNK = 1024;

interface Style {
  void: string;
  floor: string;
  /** Face of the wall behind, and of the drop in front. */
  wall: string;
  cliff: string;
  height: number;
  tile: (c: Ctx, x: number, y: number, r: () => number) => void;
  light: string;
}
const TILE = 128;
const T = TILE * SQUASH;

const crack = (c: Ctx, x: number, y: number, r: () => number, color: string, w = 3) => {
  const pts: Pt[] = [[x + r() * TILE, y + r() * T]];
  for (let i = 0; i < 3; i++) pts.push([pts[i]![0] + (r() - 0.5) * 90, pts[i]![1] + (r() - 0.5) * 60]);
  line(c, pts, w, color, true);
};
const patchy = (c: Ctx, x: number, y: number, r: () => number, colors: string[], a: number) => {
  c.fillStyle = alpha(colors[Math.floor(r() * colors.length)]!, a);
  c.beginPath();
  c.ellipse(x + r() * TILE, y + r() * T, 30 + r() * 80, 14 + r() * 36, r() * 0.6 - 0.3, 0, TAU);
  c.fill();
};
const slab = (c: Ctx, x: number, y: number, fill: string, edge: string, m = 3) => {
  c.fillStyle = fill;
  c.fillRect(x + m, y + m, TILE - m * 2, T - m * 2);
  c.lineWidth = 2.5;
  c.strokeStyle = edge;
  c.strokeRect(x + m, y + m, TILE - m * 2, T - m * 2);
  line(c, [[x + m + 3, y + T - m - 4], [x + m + 3, y + m + 3], [x + TILE - m - 4, y + m + 3]], 2, 'rgba(255,255,255,.16)', true);
};

const STYLES: Record<Theme, Style> = {
  ice: {
    void: '#101a34', floor: '#b9cfe0', wall: '#7f9fbe', cliff: '#4a6690', height: 58, light: '#cfe8ff',
    tile: (c, x, y, r) => {
      patchy(c, x, y, r, ['#ffffff', '#8fb0cc', '#dcecf6'], 0.5);
      patchy(c, x, y, r, ['#ffffff', '#9ab8d2'], 0.4);
      if (r() < 0.22) crack(c, x, y, r, 'rgba(70,100,150,.6)');
      if (r() < 0.1) blob(c, round(x + 60, y + 40, 34, 13, r, 0.1), '#eef7fc', { line: 0, shade: 0.12 });
    },
  },
  mars: {
    void: '#2a0f1c', floor: '#c8693e', wall: '#8f3f30', cliff: '#5a2430', height: 66, light: '#ffc890',
    tile: (c, x, y, r) => {
      patchy(c, x, y, r, ['#e08a50', '#a84f34', '#d87a48'], 0.45);
      patchy(c, x, y, r, ['#f0a868', '#9a4430'], 0.3);
      if (r() < 0.2) line(c, [[x + 8, y + 30], [x + 60, y + 20 + r() * 20], [x + 118, y + 36]], 3, 'rgba(120,46,38,.5)');
      if (r() < 0.16) disc(c, x + r() * 100, y + r() * 70, 9 + r() * 8, 6 + r() * 4, '#9a4a36', { line: 3 });
    },
  },
  forge: {
    void: '#0c0716', floor: '#4a4163', wall: '#2f2747', cliff: '#1a1430', height: 74, light: '#ff9a4e',
    tile: (c, x, y, r) => {
      const k = r();
      slab(c, x, y, k < 0.3 ? '#54496f' : k < 0.6 ? '#443b5c' : '#4d4468', '#241c3a');
      if (k < 0.1) {
        for (let i = 0; i < 5; i++) line(c, [[x + 18 + i * 22, y + 16], [x + 18 + i * 22, y + T - 16]], 6, '#ff7a3a');
        glow(c, x + 64, y + 46, 80, '#ff6a2a', 0.5);
      } else if (k > 0.9) line(c, [[x + 4, y + 46], [x + 124, y + 46]], 5, '#d9a13a');
      for (const [px, py] of [[12, 12], [116, 12], [12, T - 12], [116, T - 12]] as const) disc(c, x + px, y + py, 2.6, 2.2, '#2a2142', { line: 0, shade: 0 });
    },
  },
  glass: {
    void: '#1a1440', floor: '#e6d2b8', wall: '#8fb8c0', cliff: '#5a7a9a', height: 50, light: '#ffe8c8',
    tile: (c, x, y, r) => {
      patchy(c, x, y, r, ['#fff4e0', '#c8b0b8', '#d8f0ea'], 0.5);
      line(c, [[x, y + 20 + r() * 40], [x + 64, y + 10 + r() * 50], [x + 128, y + 20 + r() * 40]], 2.5, 'rgba(150,110,140,.35)');
      if (r() < 0.16) {
        const [px, py, h] = [x + r() * 100, y + 30 + r() * 40, 12 + r() * 20];
        plate(c, [[px - 6, py], [px - 1, py - h], [px + 7, py]], '#a8eee0', { line: 3 });
      }
    },
  },
  box: {
    void: '#2a1420', floor: '#a8465a', wall: '#6a2a3a', cliff: '#40182a', height: 80, light: '#ffd8a0',
    tile: (c, x, y, r) => {
      // Quilted lining
      c.fillStyle = r() < 0.5 ? '#b04e62' : '#a04054';
      c.fillRect(x, y, TILE, T);
      line(c, [[x, y], [x + TILE, y + T]], 3, 'rgba(70,20,40,.5)', true);
      line(c, [[x + TILE, y], [x, y + T]], 3, 'rgba(70,20,40,.5)', true);
      c.setLineDash([9, 7]);
      line(c, [[x + 5, y], [x + TILE + 5, y + T]], 2, 'rgba(255,220,180,.5)', true);
      c.setLineDash([]);
      disc(c, x, y, 7, 5, '#e8c878', { line: 3 });
    },
  },
  derelict: {
    void: '#05070f', floor: '#3a4656', wall: '#28323f', cliff: '#121824', height: 70, light: '#8fd8ff',
    tile: (c, x, y, r) => {
      const k = r();
      slab(c, x, y, k < 0.4 ? '#3f4c5e' : '#364252', '#18202c');
      if (k < 0.2) patchy(c, x, y, r, ['#8a5a3a', '#10161f'], 0.4);
      if (k > 0.86) crack(c, x, y, r, '#121924', 4);
      if (k > 0.95) glow(c, x + 60, y + 40, 60, '#6fe8ff', 0.35);
    },
  },
  ship: {
    void: '#060814', floor: '#c8c6cc', wall: '#e4dfd2', cliff: '#39406a', height: 78, light: '#fff3d8',
    tile: (c, x, y, r) => {
      slab(c, x, y, r() < 0.5 ? '#c2c1ca' : '#cccad0', '#8a8a9c');
      if (r() < 0.14) for (let i = 0; i < 4; i++) line(c, [[x + 26, y + 26 + i * 12], [x + 102, y + 26 + i * 12]], 4, '#8f90a4');
    },
  },
  luna: null!, storm: null!, nebula: null!, rim: null!, comet: null!,
};
export const voidColor = (t: Theme) => STYLES[t]?.void ?? '#05060f';

function trace(c: Ctx, shapes: Shape[], dy: number): void {
  c.beginPath();
  for (const s of shapes) {
    if (s.kind === 'rect') {
      const m = 14;
      c.roundRect(s.x0 - 4, s.y0 * SQUASH - 4 + dy, s.x1 - s.x0 + 8, (s.y1 - s.y0) * SQUASH + 8, m);
    } else {
      c.moveTo(s.x + s.r + 4, s.y * SQUASH + dy);
      c.ellipse(s.x, s.y * SQUASH + dy, s.r + 4, s.r * SQUASH + 4, 0, 0, TAU);
    }
  }
}

/** Paint one square of floor. (x0, y0) is its corner in page space, so neighbours join exactly. */
export function drawGround(c: Ctx, theme: Theme, shapes: Shape[], x0: number, y0: number): void {
  const st = STYLES[theme];
  c.fillStyle = st.void;
  c.fillRect(x0, y0, CHUNK, CHUNK);
  const near = shapes.filter((s) => {
    const [l, t, r, b] = s.kind === 'rect' ? [s.x0, s.y0, s.x1, s.y1] : [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
    return r > x0 - 60 && l < x0 + CHUNK + 60 && b * SQUASH > y0 - 160 && t * SQUASH < y0 + CHUNK + 160;
  });
  if (!near.length) return;
  c.lineJoin = 'round';
  // Drop in front, wall behind, then the floor over both: three offsets of one outline.
  trace(c, near, 46);
  c.lineWidth = 12;
  c.strokeStyle = INK;
  c.stroke();
  c.fillStyle = st.cliff;
  c.fill();
  trace(c, near, -st.height);
  c.stroke();
  c.fillStyle = st.wall;
  c.fill();
  c.save();
  c.clip();
  // Panel lines on the wall face
  c.strokeStyle = alpha(INK, 0.28);
  c.lineWidth = 3;
  for (let x = Math.floor(x0 / 72) * 72; x < x0 + CHUNK; x += 72) {
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x + 14, y0 + CHUNK);
    c.stroke();
  }
  c.restore();
  trace(c, near, -st.height);
  c.save();
  c.clip();
  trace(c, near, -st.height + 9);
  c.lineWidth = 6;
  c.strokeStyle = alpha('#ffffff', 0.28);
  c.stroke();
  c.restore();

  trace(c, near, 0);
  c.lineWidth = 11;
  c.strokeStyle = INK;
  c.stroke();
  c.save();
  c.clip();
  c.fillStyle = st.floor;
  c.fillRect(x0, y0, CHUNK, CHUNK);
  for (let ty = Math.floor(y0 / T) - 1; ty * T < y0 + CHUNK; ty++) {
    for (let tx = Math.floor(x0 / TILE) - 1; tx * TILE < x0 + CHUNK; tx++) st.tile(c, tx * TILE, ty * T, pen(tx * 7919 + ty * 104729 + 13));
  }
  // Pools of light and dark so the floor never looks like wallpaper.
  for (let gy = Math.floor(y0 / 380) - 1; gy * 380 < y0 + CHUNK + 380; gy++) {
    for (let gx = Math.floor(x0 / 520) - 1; gx * 520 < x0 + CHUNK + 520; gx++) {
      const r = pen(gx * 31 + gy * 977 + 5);
      const [x, y, q] = [gx * 520 + r() * 400, gy * 380 + r() * 300, 220 + r() * 220];
      const g = c.createRadialGradient(x, y, 0, x, y, q);
      const col = r() < 0.5 ? st.light : '#1a1040';
      g.addColorStop(0, alpha(col, 0.22));
      g.addColorStop(1, alpha(col, 0));
      c.fillStyle = g;
      c.fillRect(x - q, y - q, q * 2, q * 2);
    }
  }
  // Shade under the back wall: the floor minus a copy of itself slid toward us.
  const mask = new OffscreenCanvas(CHUNK, CHUNK);
  const m = mask.getContext('2d') as unknown as Ctx;
  m.translate(-x0, -y0);
  m.fillStyle = alpha('#140a30', 0.3);
  m.fillRect(x0, y0, CHUNK, CHUNK);
  m.globalCompositeOperation = 'destination-out';
  m.fillStyle = '#000';
  trace(m, near, 24);
  m.fill();
  c.drawImage(mask, x0, y0);
  c.restore();
}
