import { TAU } from '../../sim/math.ts';
import type { Zone } from '../../sim/zone.ts';
import { INK, line, pen, type Ctx } from './ink.ts';

/** Floor squash that fakes the three-quarter camera. */
export const SQUASH = 0.72;
export const GROUND = { l: -1000, t: -1560 * SQUASH, r: 1000, b: 1780 * SQUASH };

const PATCH = 128;
/** Tabletop colour; the renderer clears to it so the painting has no visible edge. */
export const TABLE = '#2a1c26';
const CLOTHS = ['#c9a878', '#a9604f', '#6f8f86', '#d6bd8a', '#8a6a7c', '#b98a4e'];

function patch(c: Ctx, x: number, y: number, r: () => number): void {
  const base = CLOTHS[Math.floor(r() * CLOTHS.length)]!;
  c.save();
  c.beginPath();
  c.rect(x, y, PATCH, PATCH);
  c.clip();
  c.fillStyle = base;
  c.fillRect(x, y, PATCH, PATCH);
  c.fillStyle = c.strokeStyle = r() < 0.5 ? 'rgba(255,240,205,.28)' : 'rgba(60,25,30,.2)';
  const kind = Math.floor(r() * 5);
  if (kind === 0) {
    for (let i = 0; i < 25; i++) {
      c.beginPath();
      c.arc(x + 14 + (i % 5) * 25, y + 14 + Math.floor(i / 5) * 25, 5.5, 0, TAU);
      c.fill();
    }
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) {
      c.fillRect(x + i * 32, y, 16, PATCH);
      c.fillRect(x, y + i * 32, PATCH, 16);
    }
  } else if (kind === 2) {
    c.lineWidth = 7;
    for (let i = -4; i < 6; i++) {
      c.beginPath();
      c.moveTo(x + i * 26, y);
      c.lineTo(x + i * 26 + PATCH, y + PATCH);
      c.stroke();
    }
  }
  c.restore();
  c.setLineDash([11, 8]);
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(255,244,214,.75)';
  c.strokeRect(x + 7, y + 7, PATCH - 14, PATCH - 14);
  c.setLineDash([]);
}

/** Loose washes of colour so flats never look like flats. */
function washes(c: Ctx, x: number, y: number, w: number, h: number, n: number, r: () => number): void {
  for (let i = 0; i < n; i++) {
    const px = x + r() * w;
    const py = y + r() * h;
    const q = 60 + r() * 190;
    const g = c.createRadialGradient(px, py, 0, px, py, q);
    const tint = r() < 0.5 ? '255,236,190' : '52,20,36';
    g.addColorStop(0, `rgba(${tint},${0.05 + r() * 0.08})`);
    g.addColorStop(0.8, `rgba(${tint},.05)`);
    g.addColorStop(1, `rgba(${tint},0)`);
    c.fillStyle = g;
    c.fillRect(px - q, py - q, q * 2, q * 2);
  }
}

/** Paint the whole zone floor once, in squashed floor space. */
export function drawGround(c: Ctx, zone: Zone): void {
  const r = pen(42);
  c.save();
  c.scale(1, SQUASH);
  const [room, tape] = zone.floor;
  if (room?.kind !== 'rect' || tape?.kind !== 'rect') throw new Error('drawGround expects the sewing room layout');

  // Tabletop lost in the dark, with drapes of cloth.
  c.fillStyle = TABLE;
  c.fillRect(-1000, -1560, 2000, 3340);
  for (let i = 1; i < 23; i++) {
    c.globalAlpha = 0.16;
    line(c, [[-1000, -1500 + i * 135 + r() * 40], [r() * 800 - 400, -1440 + i * 135 + r() * 120], [1000, -1500 + i * 135 + r() * 40]], 16 + r() * 34, i % 2 ? '#4a2c3a' : '#17101a');
  }
  c.globalAlpha = 1;

  // Quilted lamp room.
  c.fillStyle = 'rgba(0,0,0,.45)';
  c.fillRect(room.x0 - 6, room.y0 + 12, room.x1 - room.x0 + 34, room.y1 - room.y0 + 26);
  const hem = new Path2D();
  hem.roundRect(room.x0, room.y0, room.x1 - room.x0, room.y1 - room.y0, 30);
  c.save();
  c.clip(hem);
  for (let y = room.y0; y < room.y1; y += PATCH) for (let x = room.x0; x < room.x1; x += PATCH) patch(c, x, y, r);
  washes(c, room.x0, room.y0, room.x1 - room.x0, room.y1 - room.y0, 30, r);
  const glow = c.createRadialGradient(zone.lamp.x, zone.lamp.y, 10, zone.lamp.x, zone.lamp.y, 330);
  glow.addColorStop(0, 'rgba(255,232,150,.6)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  c.fillStyle = glow;
  c.fillRect(room.x0, room.y0, 1280, 800);
  c.restore();
  c.lineWidth = 20;
  c.strokeStyle = INK;
  c.stroke(hem);
  c.lineWidth = 9;
  c.strokeStyle = '#b8433a';
  c.stroke(hem);

  // Embroidery hoop arena.
  const { x, y, r: R } = zone.arena;
  const disc = (q: number, fill: string) => {
    c.beginPath();
    c.arc(x, y, q, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  };
  c.save();
  c.translate(10, 30);
  disc(R + 50, 'rgba(0,0,0,.45)');
  c.restore();
  disc(R + 48, INK);
  disc(R + 42, '#b5763a');
  disc(R + 24, '#8d5527');
  disc(R + 21, '#d9a05c');
  disc(R + 4, INK);
  disc(R, '#ead9ae');
  c.save();
  c.beginPath();
  c.arc(x, y, R, 0, TAU);
  c.clip();
  // Linen weave.
  c.lineWidth = 1.5;
  c.strokeStyle = 'rgba(120,84,50,.13)';
  for (let i = -R; i < R; i += 9) {
    c.beginPath();
    c.moveTo(x + i, y - R);
    c.lineTo(x + i, y + R);
    c.moveTo(x - R, y + i);
    c.lineTo(x + R, y + i);
    c.stroke();
  }
  // A great embroidered rose, stitch by stitch.
  const stitch = (path: () => void, color: string, width: number) => {
    path();
    c.setLineDash([22, 9]);
    c.lineCap = 'butt';
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
    c.setLineDash([]);
  };
  for (const [n, q, size, color] of [[10, 420, 150, '#b9544a'], [8, 270, 120, '#cf7a5c'], [6, 135, 90, '#d99a5e']] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + q;
      for (const s of [size, size * 0.62]) {
        stitch(() => {
          c.beginPath();
          c.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, s * 0.95, s * 0.62, a, 0, TAU);
        }, color, 8);
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU + 0.8;
    stitch(() => {
      c.beginPath();
      c.ellipse(x + Math.cos(a) * 610, y + Math.sin(a) * 610, 84, 30, a, 0, TAU);
    }, '#5d8068', 9);
  }
  washes(c, x - R, y - R, R * 2, R * 2, 46, r);
  const edge = c.createRadialGradient(x, y, R * 0.72, x, y, R);
  edge.addColorStop(0, 'rgba(60,24,30,0)');
  edge.addColorStop(1, 'rgba(60,24,30,.36)');
  c.fillStyle = edge;
  c.fillRect(x - R, y - R, R * 2, R * 2);
  c.restore();
  // Brass screw at the top of the hoop.
  c.fillStyle = INK;
  c.fillRect(x - 64, y - R - 104, 128, 66);
  c.fillStyle = '#e0b64c';
  c.fillRect(x - 56, y - R - 96, 112, 50);
  for (let i = 0; i < 7; i++) line(c, [[x - 46 + i * 15, y - R - 94], [x - 46 + i * 15, y - R - 50]], 4, '#94691f');

  // Measuring-tape bridge.
  const w = tape.x1 - tape.x0;
  const top = y + R - 34;
  const bottom = room.y0 + 46;
  c.fillStyle = 'rgba(0,0,0,.4)';
  c.fillRect(tape.x0 + 14, top + 60, w, bottom - top - 90);
  c.fillStyle = INK;
  c.fillRect(tape.x0 - 8, top, w + 16, bottom - top);
  c.fillStyle = '#e8b84a';
  c.fillRect(tape.x0, top + 6, w, bottom - top - 12);
  c.font = '44px Ranchers, sans-serif';
  c.textAlign = 'center';
  for (let i = 0, ty = bottom - 34; ty > top + 14; ty -= 22, i++) {
    const long = i % 5 === 0;
    line(c, [[tape.x0 + 4, ty], [tape.x0 + (long ? 58 : 30), ty]], 4);
    line(c, [[tape.x1 - 4, ty], [tape.x1 - (long ? 58 : 30), ty]], 4);
    if (long) {
      c.fillStyle = INK;
      c.fillText(String(i / 5 + 1), 0, ty + 15);
    }
  }
  c.save();
  c.beginPath();
  c.rect(tape.x0, top + 6, w, bottom - top - 12);
  c.clip();
  washes(c, tape.x0, top, w, bottom - top, 14, r);
  c.restore();
  c.restore();
}
