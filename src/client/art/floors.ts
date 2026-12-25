import * as THREE from 'three';
import { TAU } from '../../sim/math.ts';
import type { Theme } from '../../sim/stages.ts';
import { alpha, blob, disc, glow, line, pen, plate, round, type Ctx, type Pt } from './ink.ts';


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
const T = TILE;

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
      if (r() < 0.22) crack(c, x, y, r, 'rgba(70,100,150,.6)');
      if (r() < 0.1) blob(c, round(x + 60, y + 40, 34, 13, r, 0.1), '#eef7fc', { line: 0, shade: 0.12 });
    },
  },
  mars: {
    void: '#2a0f1c', floor: '#c8693e', wall: '#8f3f30', cliff: '#5a2430', height: 66, light: '#ffc890',
    tile: (c, x, y, r) => {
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
  luna: null!, storm: null!, nebula: null!, rim: null!, comet: null!, reef: null!, rings: null!,
};

/** Loose gouache underpainting for open ground: soft light and dark, then dry strokes all running one way. */
const BRUSH: Partial<Record<Theme, string[]>> = {
  ice: ['#dfeefa', '#f4fbff', '#8fb0d0', '#a4c0dc', '#cfe2f0'],
  mars: ['#d97a48', '#e8955a', '#a84c34', '#b85c3c', '#8f3f38'],
  glass: ['#f6e6cc', '#fff6e4', '#d0b4b4', '#dcc4ac', '#c4b8d4'],
};
function brushwork(c: Ctx, colors: string[]): void {
  const r = pen(77);
  const wrap = (x: number, y: number, reach: number, draw: (x: number, y: number) => void) => {
    for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) if (x + dx > -reach && x + dx < 1024 + reach && y + dy > -reach && y + dy < 1024 + reach) draw(x + dx, y + dy);
  };
  for (let i = 0; i < 26; i++) {
    const [size, col] = [130 + r() * 190, colors[i % colors.length]!];
    wrap(r() * 1024, r() * 1024, size, (x, y) => {
      const g = c.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, alpha(col, 0.42));
      g.addColorStop(1, alpha(col, 0));
      c.fillStyle = g;
      c.fillRect(x - size, y - size, size * 2, size * 2);
    });
  }
  for (let i = 0; i < 620; i++) {
    const [len, w, a] = [26 + r() * 120, 3 + r() * 13, -0.22 + (r() - 0.5) * 0.3];
    const col = alpha(colors[Math.floor(r() * colors.length)]!, 0.1 + r() * 0.2);
    const teeth = Array.from({ length: 5 }, () => r());
    wrap(r() * 1024, r() * 1024, len, (x, y) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(len * 0.5, -w * 0.5, len, w * 0.1);
      // Bristles leave a ragged end.
      teeth.forEach((q, k) => c.lineTo(len * (0.78 + q * 0.3), (w * (k + 0.5)) / 5));
      c.lineTo(len * 0.9, w);
      c.quadraticCurveTo(len * 0.4, w * 1.3, 3, w * 0.8);
      c.fill();
      c.restore();
    });
  }
}

const made = new Map<Theme, THREE.Texture>();
/** One repeating square of painted floor, 1024 world units across. Tiles wrap, so there is no seam. */
export function floorTexture(theme: Theme): THREE.Texture {
  let t = made.get(theme);
  if (t) return t;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext('2d')!;
  c.scale(2, 2);
  const st = STYLES[theme];
  c.fillStyle = st.floor;
  c.fillRect(0, 0, 1024, 1024);
  const brush = BRUSH[theme];
  if (brush) brushwork(c, brush);
  const n = 1024 / TILE;
  for (let ty = -1; ty <= n; ty++) for (let tx = -1; tx <= n; tx++) st.tile(c, tx * TILE, ty * TILE, pen(((tx + n) % n) * 7919 + ((ty + n) % n) * 104729 + 13));
  t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  made.set(theme, t);
  return t;
}
export const styleOf = (t: Theme) => STYLES[t];
