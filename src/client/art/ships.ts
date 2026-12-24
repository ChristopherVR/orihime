import { TAU } from '../../sim/math.ts';
import type { EnemyKind } from '../../sim/types.ts';
import type { Act, Drawing } from './foes.ts';
import { INK, PINK, blob, disc, glow, line, pen, plate, round, tone, type Ctx, type Pt } from './ink.ts';

const box = (w: number, h: number) => ({ l: -w, t: -h, r: w, b: h });

function flame(c: Ctx, x: number, y: number, len: number, w: number, i: number, color: string): void {
  const l = len * (0.8 + ((i * 7) % 5) * 0.09);
  glow(c, x - l * 0.4, y, l * 0.8, color, 0.7);
  c.beginPath();
  c.moveTo(x, y - w);
  c.quadraticCurveTo(x - l * 0.6, y - w * 0.7, x - l, y);
  c.quadraticCurveTo(x - l * 0.6, y + w * 0.7, x, y + w);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.beginPath();
  c.moveTo(x, y - w * 0.5);
  c.quadraticCurveTo(x - l * 0.4, y - w * 0.3, x - l * 0.6, y);
  c.quadraticCurveTo(x - l * 0.4, y + w * 0.3, x, y + w * 0.5);
  c.fillStyle = '#fffbe8';
  c.fill();
}
function turret(c: Ctx, x: number, y: number, s: number, fill: string, up = 0): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.save();
  c.rotate(-up);
  for (const q of [-4, 0]) {
    line(c, [[8, q - 3], [35, q - 4]], 5);
    line(c, [[8, q - 3], [34, q - 4]], 2, tone(fill, 0.3));
  }
  c.restore();
  plate(c, [[-14, 3], [-12, -9], [7, -10], [15, -4], [15, 3]], fill, { line: 3.2 });
  c.restore();
}
const windows = (c: Ctx, x0: number, x1: number, y: number, n: number, color = '#ffe9a0') => {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) c.fillRect(x0 + ((x1 - x0) * i) / (n - 1), y, 3, 2.6);
};

/**
 * The Orihime: an ivory-and-midnight hull with a gold waterline, and the loom ring round her stern
 * that folds space. `power` 0..1 lights the bow gun.
 */
export function drawOrihime(c: Ctx, i: number, power = 0, thrust = 1): void {
  if (thrust > 0) {
    flame(c, -112, 2, 62 * thrust, 13, i, '#5fc8ff');
    flame(c, -102, 20, 32 * thrust, 6, i + 2, '#5fc8ff');
  }
  // Far half of the loom ring
  c.beginPath();
  c.ellipse(-72, 0, 15, 53, 0, Math.PI / 2, Math.PI * 1.5);
  c.lineWidth = 13;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 7;
  c.strokeStyle = '#a07a34';
  c.stroke();
  // Keel and ventral fin
  plate(c, [[-46, 18], [-66, 45], [-42, 41], [-12, 20]], '#23305c');
  plate(c, [[-112, -9], [-106, -18], [60, -15], [104, -10], [118, -3], [118, 9], [92, 15], [40, 26], [-70, 26], [-108, 14]], '#e9e3d2', { dx: -2, dy: -13, shade: 0.2 });
  plate(c, [[-111, 3], [44, 6], [116, 5], [118, 9], [92, 15], [40, 26], [-70, 26], [-108, 14]], '#24346a', { line: 3, dx: -4, dy: -6 });
  line(c, [[-109, 3], [44, 6], [114, 5]], 3.2, '#e0b04a');
  // Bow gun
  disc(c, 115, 2.5, 6, 10, '#2a2038', { line: 3.5, shade: 0 });
  if (power > 0) {
    glow(c, 118, 2.5, 24 + power * 70, '#fff0a0', 0.5 + power * 0.5);
    disc(c, 117, 2.5, 3 + power * 4, 5 + power * 5, '#fffbe0', { line: 0, shade: 0 });
  }
  // Superstructure
  plate(c, [[-62, -17], [-55, -30], [32, -28], [46, -15]], '#d5cfc0');
  plate(c, [[-33, -29], [-28, -47], [-19, -51], [-15, -72], [-2, -74], [3, -52], [12, -47], [15, -29]], '#e9e3d2', { dx: -5, dy: -2 });
  plate(c, [[-19, -61], [8, -62], [12, -55], [-19, -54]], '#24346a', { line: 3, shade: 0 });
  windows(c, -14, 5, -59.5, 5, '#ffd966');
  line(c, [[-9, -73], [-9, -91]], 4);
  line(c, [[-15, -83], [-2, -84]], 3.5);
  plate(c, [[-53, -30], [-49, -46], [-37, -48], [-35, -29]], '#c4bdae', { line: 3.5 });
  turret(c, 30, -28, 0.85, '#d5cfc0', 0.06);
  turret(c, 59, -17, 0.95, '#d5cfc0');
  c.save();
  c.scale(-1, 1);
  turret(c, 73, -20, 0.8, '#d5cfc0', 0.1);
  c.restore();
  windows(c, -60, 80, -8, 15);
  windows(c, -40, 60, 12, 9, '#9fd8ff');
  // Near half of the ring, with its shuttle lights
  c.beginPath();
  c.ellipse(-72, 0, 15, 53, 0, -Math.PI / 2, Math.PI / 2);
  c.lineWidth = 14;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 8;
  c.strokeStyle = '#e0b04a';
  c.stroke();
  c.beginPath();
  c.ellipse(-73.5, 0, 14, 52, 0, -1.4, 0.2);
  c.lineWidth = 2.4;
  c.strokeStyle = '#fff3c8';
  c.stroke();
  for (let k = 0; k < 3; k++) {
    const a = ((i / 8 + k / 3) % 1) * Math.PI - Math.PI / 2;
    glow(c, -72 + Math.cos(a) * 15, Math.sin(a) * 53, 13, '#9fe6ff', 1);
  }
}

/** Crew fighter, painted in the pilot's colour. */
export function drawWing(c: Ctx, color: string, i: number, bank = 0): void {
  flame(c, -20, 1, 28, 5, i, '#5fc8ff');
  plate(c, [[-14, -3], [-24, -19 + bank * 8], [-12, -18 + bank * 8], [4, -3]], tone(color, -0.25), { line: 3 });
  plate(c, [[-20, -4], [-10, -8], [14, -6], [33, 1], [14, 6], [-18, 7]], '#ece6d6', { line: 3.2 });
  plate(c, [[2, -6], [7, -12], [17, -9], [20, -3]], '#7fd0e8', { line: 3, shade: 0.2 });
  plate(c, [[-16, 3], [-26, 19 - bank * 8], [-7, 17 - bank * 8], [11, 4]], color, { line: 3 });
  line(c, [[8, 6], [24, 7]], 3);
}

// ---------------------------------------------------------------- the Regency: bronze-green hulls, violet shadow, amber lights

const HULL = '#6d8a62';
const DARK = '#4a4668';
const BRASS = '#d9a13a';
const lamp = (c: Ctx, x: number, y: number, r: number, color = '#ffb02e', a = 0.9) => {
  disc(c, x, y, r, r, color, { line: 2.4, shade: 0 });
  glow(c, x, y, r * 3.4, color, a);
};
const hot = (a: Act) => (a === 'wind' || a === 'act' ? '#ff5a4a' : '#ffb02e');

/** Shared warship: a carapace over a dark belly, brass prow, rows of lights. `h` = half length. */
function warship(c: Ctx, h: number, t: number, i: number, a: Act, guns: Pt[], tower: number): void {
  if (a !== 'dead') for (const y of [-0.25, 0.35]) flame(c, -h * 0.96, t * y, h * 0.32, t * 0.24, i + (y > 0 ? 2 : 0), '#ff8ad0');
  plate(c, [[-h * 0.55, t * 0.5], [-h * 0.75, t * 1.35], [-h * 0.4, t * 1.1], [-h * 0.1, t * 0.6]], DARK);
  plate(c, [[-h, -t * 0.35], [-h * 0.8, t * 0.6], [h * 0.35, t * 0.75], [h * 0.95, t * 0.2], [h, 0], [0, -t * 0.2]], DARK);
  plate(c, [[-h, -t * 0.35], [-h * 0.82, -t * 0.72], [-h * 0.2, -t * 0.88], [h * 0.45, -t * 0.62], [h * 1.02, -t * 0.05], [h * 0.8, t * 0.12], [h * 0.1, t * 0.18], [-h * 0.9, t * 0.12]], HULL, { dx: -5, dy: -9 });
  // Overlapping shell plates
  for (const x of [-0.62, -0.3, 0.02, 0.34]) line(c, [[h * x, -t * 0.8], [h * (x + 0.1), -t * 0.3], [h * (x + 0.05), t * 0.12]], 2.6, tone(HULL, -0.45));
  plate(c, [[h * 0.62, -t * 0.42], [h * 1.12, t * 0.02], [h * 0.66, t * 0.3], [h * 0.78, 0]], BRASS, { line: 3.4 });
  plate(c, [[-h * 0.52, -t * 0.8], [-h * 0.46, -t * (0.9 + tower)], [-h * 0.3, -t * (1 + tower)], [-h * 0.18, -t * (0.92 + tower * 0.6)], [-h * 0.05, -t * 0.82]], tone(HULL, 0.12));
  line(c, [[-h * 0.44, -t * (0.72 + tower * 0.7)], [-h * 0.22, -t * (0.74 + tower * 0.7)]], 5.5, INK);
  line(c, [[-h * 0.42, -t * (0.72 + tower * 0.7)], [-h * 0.24, -t * (0.74 + tower * 0.7)]], 2.6, hot(a));
  windows(c, -h * 0.75, h * 0.5, t * 0.36, Math.round(h / 9), '#ffc25a');
  for (const [x, y] of guns) turret(c, x, y, Math.max(0.7, t / 48), BRASS, 0.08);
}

export const VESSELS: Partial<Record<EnemyKind, Drawing>> = {
  fighter: {
    box: box(60, 44),
    draw: (c, _a, i) => {
      flame(c, -18, 0, 26, 5, i, '#ff8ad0');
      plate(c, [[-16, -3], [-30, -25], [0, -20], [12, -4]], DARK, { line: 3.2 });
      plate(c, [[-20, -6], [6, -9], [31, 0], [6, 8], [-20, 6]], HULL, { line: 3.4 });
      plate(c, [[-16, 3], [-30, 25], [2, 19], [12, 4]], tone(HULL, -0.2), { line: 3.2 });
      lamp(c, 13, -1, 4);
    },
  },
  bomber: {
    box: box(70, 54),
    draw: (c, a, i) => {
      flame(c, -34, 0, 24, 8, i, '#ff8ad0');
      plate(c, [[-34, -11], [-20, -22], [18, -20], [38, -4], [30, 10], [-8, 18], [-34, 11]], HULL);
      plate(c, [[-20, 9], [22, 7], [38, 14], [22, 22], [-20, 22]], '#8c4a4a', { line: 3.4 });
      plate(c, [[-12, -20], [-4, -32], [12, -31], [17, -19]], DARK, { line: 3.4 });
      lamp(c, 20, -8, 5, hot(a));
      if (a === 'wind') glow(c, 39, 14, 24, '#ff5a4a', 0.9);
    },
  },
  destroyer: { box: box(140, 74), draw: (c, a, i) => warship(c, 104, 34, i, a, [[22, -24], [52, -16]], 0.5) },
  carrier: {
    box: box(175, 95),
    draw: (c, a, i) => {
      warship(c, 132, 46, i, a, [], 0.42);
      plate(c, [[-70, 8], [62, 6], [74, 24], [-60, 30]], '#1d1a30', { line: 4, shade: 0 });
      glow(c, 2, 18, 60, a === 'wind' ? '#ff5a4a' : BRASS, 0.7);
      for (let k = 0; k < 4; k++) line(c, [[-50 + k * 30, 10], [-44 + k * 30, 27]], 3, BRASS);
    },
  },
  mine: {
    box: box(50, 50),
    draw: (c, a, i) => {
      for (let k = 0; k < 8; k++) {
        const q = (k / 8) * TAU + i * 0.05;
        line(c, [[Math.cos(q) * 14, Math.sin(q) * 14], [Math.cos(q) * 27, Math.sin(q) * 27]], 6);
        disc(c, Math.cos(q) * 27, Math.sin(q) * 27, 3.4, 3.4, BRASS, { line: 2.4, shade: 0 });
      }
      disc(c, 0, 0, 18, 18, a === 'wind' && i % 2 ? '#ff5a4a' : DARK);
      lamp(c, 3, -3, 5, a === 'wind' ? '#ff4040' : '#ffb02e');
    },
  },
  platform: {
    box: box(70, 70),
    draw: (c, a, i) => {
      for (const q of [0.6, 2.54, 4.71]) {
        plate(c, [[Math.cos(q - 0.3) * 22, Math.sin(q - 0.3) * 22], [Math.cos(q - 0.12) * 54, Math.sin(q - 0.12) * 54], [Math.cos(q + 0.12) * 54, Math.sin(q + 0.12) * 54], [Math.cos(q + 0.3) * 22, Math.sin(q + 0.3) * 22]], tone(HULL, -0.15));
      }
      disc(c, 0, 0, 30, 30, HULL);
      turret(c, 2, 6, 1.35, BRASS, 0);
      lamp(c, -8, -12, 5, hot(a), 0.7 + (i % 2) * 0.2);
    },
  },
  turret: {
    box: box(70, 60),
    draw: (c, a) => {
      disc(c, 0, 8, 28, 13, DARK);
      turret(c, -2, 4, 1.75, BRASS, 0);
      lamp(c, -12, -9, 4.5, hot(a));
    },
  },
  spore: {
    box: box(56, 70),
    draw: (c, a, i) => {
      const p = Math.sin((i / 8) * TAU) * 3;
      for (const x of [-12, -4, 5, 13]) line(c, [[x, 4], [x + p * (x > 0 ? 1 : -1.6), 26], [x * 0.6 - p * 2, 45]], 4.5, '#7a4ab0');
      glow(c, 0, -4, 46, a === 'wind' ? PINK : '#b07aff', 0.6);
      plate(c, [[-22 - p, 5], [-19, -14], [-7, -26 + p], [8, -26 + p], [20, -13], [22 + p, 5], [8, 1], [-8, 1]], '#c9a0ff', { line: 3.6, shade: 0.3 });
      for (const [x, y] of [[-8, -10], [6, -14], [11, -4]] as const) disc(c, x, y, 3.4, 3.4, '#fff0ff', { line: 0, shade: 0 });
    },
  },

  picket: { box: box(190, 100), draw: (c, a, i) => { warship(c, 146, 44, i, a, [[-6, -38], [34, -32], [72, -22]], 0.75); if (a === 'wind' || a === 'act') glow(c, 152, 0, 70, '#ff5a4a', 0.9); } },
  carrion: {
    box: { l: -340, t: -190, r: 330, b: 170 },
    draw: (c, a, i) => {
      for (const y of [-34, 2, 36]) flame(c, -252, y, 84, 16, i + y, '#ff8ad0');
      // Ribbed like something that has been picked clean.
      plate(c, [[-240, 20], [-216, 96], [-120, 118], [40, 104], [180, 58], [244, 14]], DARK);
      for (let k = 0; k < 7; k++) line(c, [[-190 + k * 50, 24], [-182 + k * 50, 72], [-206 + k * 54, 106 - k * 7]], 8, '#2f2b4a');
      plate(c, [[-262, -10], [-240, -62], [-150, -92], [10, -90], [150, -60], [262, -6], [214, 26], [40, 40], [-240, 36]], HULL, { dx: -8, dy: -15 });
      for (const x of [-170, -96, -22, 52, 126]) line(c, [[x, -84], [x + 28, -30], [x + 12, 34]], 3.4, tone(HULL, -0.45));
      plate(c, [[170, -46], [304, -8], [176, 40], [214, -2]], BRASS);
      for (const y of [-14, 6]) plate(c, [[228, y], [252, y + 8], [230, y + 13]], '#fff0c8', { line: 2.5, shade: 0 });
      plate(c, [[-176, -86], [-164, -142], [-122, -168], [-84, -150], [-70, -90]], tone(HULL, 0.12));
      line(c, [[-154, -128], [-92, -128]], 10, INK);
      line(c, [[-150, -128], [-96, -128]], 5, hot(a));
      plate(c, [[-44, -88], [-34, -118], [-2, -122], [14, -90]], tone(HULL, 0.08));
      windows(c, -210, 150, 52, 26, '#ffc25a');
      windows(c, -190, 90, 72, 18, '#ffc25a');
      disc(c, 36, 8, 25, 25, '#2a1430', { line: 5, shade: 0 });
      lamp(c, 36, 8, a === 'wind' || a === 'act' ? 16 : 11, hot(a), 1);
      if (a === 'stun') for (let k = 0; k < 5; k++) glow(c, -160 + k * 80, -40 + ((i * 23 + k * 31) % 60), 44, '#ff9a3e', 0.8);
    },
  },
  noctuary: {
    box: { l: -300, t: -170, r: 310, b: 150 },
    draw: (c, a, i) => {
      const night = '#3d4a78';
      for (const y of [-20, 18]) flame(c, -226, y, 92, 14, i + y, '#8affd0');
      plate(c, [[-120, 30], [-176, 122], [-80, 92], [10, 38]], '#2a2f58');
      plate(c, [[-110, -46], [-190, -138], [-60, -92], [20, -50]], '#2a2f58');
      plate(c, [[-230, -14], [-206, 34], [60, 50], [196, 22], [246, 2], [0, -8]], '#2a2f58');
      plate(c, [[-232, -16], [-196, -50], [-50, -64], [110, -44], [252, 0], [190, 12], [0, 18], [-216, 14]], night, { dx: -6, dy: -13 });
      for (const x of [-150, -80, -10, 60]) line(c, [[x, -56], [x + 30, -18], [x + 18, 14]], 3, tone(night, -0.5));
      // Silver lines: an old man's ship, kept well.
      line(c, [[-222, 2], [30, 8], [226, 2]], 4, '#cfd8e8');
      plate(c, [[172, -30], [292, 0], [176, 24], [206, -2]], '#cfd8e8');
      plate(c, [[-96, -60], [-84, -112], [-58, -124], [-30, -110], [-14, -62]], tone(night, 0.14));
      line(c, [[-76, -96], [-38, -96]], 9, INK);
      line(c, [[-73, -96], [-41, -96]], 4.5, a === 'wind' || a === 'act' ? '#ff5a4a' : '#8affd0');
      for (const x of [26, 66, 104]) turret(c, x, -48 + (x - 26) * 0.12, 1.15, '#cfd8e8', 0.06);
      windows(c, -190, 150, 26, 24, '#a8ffe0');
      if (a === 'wind' || a === 'act') glow(c, 292, 0, 100, '#8affd0', 0.9);
      if (a === 'stun') for (let k = 0; k < 4; k++) glow(c, -150 + k * 90, -20 + ((i * 23 + k * 31) % 50), 40, '#ff9a3e', 0.8);
    },
  },
  leviathan: {
    box: { l: -330, t: -230, r: 230, b: 250 },
    draw: (c, a, i) => {
      const w = (i / 8) * TAU;
      const open = a === 'wind' || a === 'act' || a === 'roar' ? 1 : a === 'stun' ? 0.6 : 0.25;
      glow(c, -20, 0, 260, '#7a5aff', 0.45);
      // Ribbons
      for (let k = 0; k < 7; k++) {
        const y = -70 + k * 24;
        const q = Math.sin(w + k) * 26;
        c.beginPath();
        c.moveTo(-60, y);
        c.bezierCurveTo(-150, y + q, -210, y * 1.6 - q, -300, y * 1.9 + q * 1.4);
        c.lineWidth = 15 - Math.abs(k - 3) * 1.5;
        c.strokeStyle = INK;
        c.stroke();
        c.lineWidth -= 7;
        c.strokeStyle = k % 2 ? '#ff9ae0' : '#8f7aff';
        c.stroke();
      }
      // Wings of the ray
      for (const s of [-1, 1]) {
        const f = Math.sin(w) * 22 * s;
        plate(c, [[60, s * 30], [10, s * 120 + f], [-70, s * 200 + f * 1.4], [-60, s * 110], [-130, s * 120 + f * 0.5], [-90, s * 34]], '#5a48b8', { dx: -6, dy: -9 });
        for (const t of [0.4, 0.7]) line(c, [[40 - t * 40, s * 36], [0 - t * 50, s * (60 + t * 90) + f * t]], 3.4, '#b09aff');
      }
      plate(c, [[122, 0], [104, -46], [40, -76], [-60, -66], [-120, -22], [-120, 22], [-60, 66], [40, 76], [104, 46]], '#7a62d8', { dx: -8, dy: -14 });
      const rnd = pen(9);
      for (let k = 0; k < 16; k++) glow(c, -90 + rnd() * 150, -50 + rnd() * 90, 11 + rnd() * 9, k % 3 ? '#9fe8ff' : '#ffb0f0', 0.8);
      // It sings with its whole face.
      disc(c, 78, 0, 34, 16 + open * 30, '#241040', { line: 5, shade: 0 });
      for (let k = -2; k <= 2; k++) line(c, [[52, k * (5 + open * 9)], [102, k * (5 + open * 9)]], 3, '#ffd0ff');
      glow(c, 78, 0, 70, a === 'plead' as Act ? '#fff0a0' : PINK, open);
      for (const s of [-1, 1]) {
        disc(c, 58, s * 56, 14, 11, '#fff8e8', { line: 4, shade: 0 });
        disc(c, 62, s * 56, 7, 8, '#3a2a7a', { line: 0, shade: 0 });
      }
    },
  },
  lantern: {
    box: box(150, 170),
    draw: (c, a, i) => {
      const w = (i / 8) * TAU;
      glow(c, 0, 0, 150, '#ffe08a', 0.6);
      for (let k = 0; k < 6; k++) {
        const q = (k / 6) * TAU + w / 6;
        const r = 98 + Math.sin(w + k) * 6;
        plate(c, [[Math.cos(q - 0.2) * 62, Math.sin(q - 0.2) * 62], [Math.cos(q) * r, Math.sin(q) * r], [Math.cos(q + 0.2) * 62, Math.sin(q + 0.2) * 62]], '#d8b060');
      }
      disc(c, 0, 0, 58, 58, '#3a3a68', { line: 5 });
      disc(c, 0, 0, 40, 40, '#ffe9a0', { line: 4, shade: 0.2 });
      for (let k = 0; k < 4; k++) line(c, [[Math.cos(w / 4 + k * 0.785) * 40, Math.sin(w / 4 + k * 0.785) * 40], [Math.cos(w / 4 + k * 0.785 + Math.PI) * 40, Math.sin(w / 4 + k * 0.785 + Math.PI) * 40]], 4, '#c08a3a');
      disc(c, 0, 0, 13, 13, a === 'wind' || a === 'act' ? '#ff7a5a' : '#ffffff', { line: 3.5, shade: 0 });
      glow(c, 0, 0, 60, a === 'wind' ? '#ff7a5a' : '#ffffff', 0.8);
    },
  },
};

export function drawRock(c: Ctx, r: number, seed: number, crystal: boolean): void {
  const rnd = pen(seed + 3);
  blob(c, round(0, 0, r, r * 0.86, rnd, 0.16, 11), crystal ? '#7fb8d8' : '#6a6078', { dx: -r * 0.2, dy: -r * 0.25, shade: 0.45 });
  for (let i = 0; i < 5; i++) {
    const [x, y, q] = [(rnd() - 0.5) * r, (rnd() - 0.5) * r * 0.8, r * (0.08 + rnd() * 0.12)];
    if (crystal) plate(c, [[x - q, y], [x, y - q * 2.6], [x + q, y], [x, y + q]], '#d0f4ff', { line: 3 });
    else disc(c, x, y, q * 1.2, q, '#4f4660', { line: 3, shade: 0.3, dx: 2, dy: 3 });
  }
}
/** What is left of an Earth cruiser. */
export function drawWreck(c: Ctx, seed: number): void {
  c.rotate(-0.25 + (seed % 5) * 0.12);
  plate(c, [[-130, -14], [-40, -30], [20, -26], [34, -8], [18, 6], [36, 22], [-60, 26], [-124, 14]], '#8a8494');
  plate(c, [[58, -18], [130, -8], [140, 4], [64, 24], [74, 4]], '#77718a');
  plate(c, [[-70, -28], [-62, -54], [-36, -52], [-34, -30]], '#9a93a4');
  for (const x of [-100, -76, -50, -22]) line(c, [[x, -14], [x + 8, 12]], 3, '#4f4a62');
  glow(c, 40, 4, 36, '#ff8a4a', 0.5);
}
