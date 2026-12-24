import { INK, PINK, blob, blobPath, glove, gouache, grin, hose, line, pen, pieEye, round, shoe, type Ctx, type EyeMood, type Pt } from './ink.ts';

export type BaronAnim =
  | 'sleep' | 'wake' | 'stalk' | 'swipe_w' | 'swipe_a' | 'backhand_w' | 'backhand_a' | 'thrust_w' | 'thrust_a'
  | 'fan_w' | 'fan_a' | 'slam_w' | 'slam_a' | 'roll_w' | 'roll_a' | 'burst_w' | 'burst_a' | 'recover' | 'stagger' | 'roar' | 'dead';

export const BARON_FRAMES: Record<BaronAnim, number> = {
  sleep: 8, wake: 8, stalk: 8, swipe_w: 5, swipe_a: 3, backhand_w: 6, backhand_a: 3, thrust_w: 5, thrust_a: 3,
  fan_w: 4, fan_a: 3, slam_w: 4, slam_a: 4, roll_w: 5, roll_a: 8, burst_w: 6, burst_a: 4, recover: 6, stagger: 8, roar: 6, dead: 1,
};

interface Pose {
  x: number;
  y: number;
  stretch: number;
  lean: number;
  left: Pt;
  right: Pt;
  footL: Pt;
  footR: Pt;
  needle: number | null;
  eye: EyeMood;
  look: Pt;
  mouth: 'smirk' | 'teeth' | 'roar' | 'puff' | 'daze';
  spin: number;
  /** Pink glint: this one can be parried. */
  pink: boolean;
}
const REST: Pose = {
  x: 0, y: 0, stretch: 1, lean: 0, left: [-138, -92], right: [140, -96], footL: [-48, 0], footR: [48, 0],
  needle: -1.1, eye: 'angry', look: [0.4, 0.3], mouth: 'smirk', spin: 0, pink: false,
};
const sin = (t: number) => Math.sin(t * Math.PI * 2);

function poseFor(anim: BaronAnim, i: number): Pose {
  const n = BARON_FRAMES[anim];
  const t = i / n;
  /** 0 -> 1 across the drawing set, for windups. */
  const k = n > 1 ? i / (n - 1) : 0;
  let p: Partial<Pose> = {};
  switch (anim) {
    case 'sleep':
      p = { stretch: 0.92 + sin(t) * 0.05, left: [-112, -26], right: [116, -26], needle: 0.15, eye: 'shut', mouth: 'puff' };
      break;
    case 'wake':
      p = i < 3 ? { stretch: 0.88, eye: 'shut', left: [-112, -26], right: [116, -26], needle: 0.15 }
        : { y: i === 3 ? -40 : 0, stretch: i === 3 ? 1.25 : 1 + sin(t * 2) * 0.05, eye: i < 5 ? 'wide' : 'angry', left: [-134, -160], right: [136, -168], needle: -1.6, mouth: i < 5 ? 'daze' : 'teeth' };
      break;
    case 'stalk': {
      const s = sin(t);
      p = { y: -Math.abs(s) * 9, stretch: 1 + Math.abs(s) * 0.05, lean: s * 0.07, footL: [-48 + s * 14, -Math.max(0, s) * 24], footR: [48 + s * 14, -Math.max(0, -s) * 24], left: [-138, -92 + s * 12], right: [140, -96 - s * 12] };
      break;
    }
    case 'swipe_w':
      p = { lean: -0.12 - k * 0.12, stretch: 1.04, right: [-60 - k * 30, -206 - k * 16], left: [96, -88], needle: -2.7 - k * 0.2, footR: [56, k > 0.4 ? -14 : 0], mouth: 'teeth' };
      break;
    case 'swipe_a':
      p = { lean: 0.26, stretch: 0.9, right: [156, -46], left: [-146, -128], needle: [-0.5, 0.35, 0.7][i]!, footR: [76, 0], footL: [-62, 0], mouth: 'roar' };
      break;
    case 'backhand_w':
      p = { lean: 0.18 + k * 0.06, stretch: 0.9 - k * 0.04, right: [118, -22], left: [-120, -148], needle: 0.9 + k * 0.3, pink: true, mouth: 'smirk', look: [0.9, 0] };
      break;
    case 'backhand_a':
      p = { lean: -0.22, stretch: 1.1, right: [100, -218], left: [-150, -60], needle: [0.2, -0.9, -1.5][i]!, footL: [-72, 0], mouth: 'roar', pink: true };
      break;
    case 'thrust_w':
      p = { lean: -0.18 - k * 0.1, x: -k * 20, stretch: 0.96, right: [-34 - k * 34, -92], left: [128, -108], needle: 0, pink: true, footL: [-72, 0], mouth: 'teeth' };
      break;
    case 'thrust_a':
      p = { lean: 0.3, x: 26, stretch: 0.92, right: [186, -88], left: [-152, -140], needle: 0, pink: true, footR: [92, 0], footL: [-80, -6], mouth: 'roar' };
      break;
    case 'fan_w':
      p = { stretch: 1.02 + k * 0.12, lean: -0.1, left: [-112, -40], right: [116, -40], mouth: 'puff', eye: 'wide', needle: 1.2 };
      break;
    case 'fan_a':
      p = { stretch: 0.82 + i * 0.05, lean: 0.2, left: [-150, -130], right: [146, -130], mouth: 'roar', needle: -0.6 };
      break;
    case 'slam_w':
      p = { stretch: 0.94 - k * 0.24, left: [-138, -40], right: [140, -40], needle: 0.7, footL: [-62, 0], footR: [62, 0], look: [0.3, -0.9] };
      break;
    case 'slam_a':
      p = { stretch: i < 3 ? 1.18 : 0.7, left: [-120, -224], right: [122, -228], needle: -1.6, footL: [-40, -14], footR: [40, -6], mouth: 'roar', look: [0, 0.9] };
      break;
    case 'roll_w':
      p = { x: (i % 2) * 8 - 4, stretch: 0.84, lean: -0.16, left: [-88, -70], right: [92, -68], needle: null, mouth: 'teeth', footL: [-44, 0], footR: [40, i % 2 ? -16 : 0] };
      break;
    case 'roll_a':
      p = { spin: t * Math.PI * 2 + 0.01, needle: null, mouth: 'teeth' };
      break;
    case 'burst_w':
      p = { x: (i % 2) * 8 - 4, stretch: 0.8 + k * 0.05, left: [-92, -56], right: [94, -56], needle: null, eye: 'shut', mouth: 'teeth' };
      break;
    case 'burst_a':
      p = { stretch: i % 2 ? 1.14 : 0.98, left: [-148, -186], right: [150, -186], needle: null, eye: 'wide', mouth: 'roar', y: i % 2 ? -14 : 0 };
      break;
    case 'recover':
      p = { stretch: 0.88 + sin(t) * 0.05, lean: 0.12, left: [-118, -26], right: [126, -24], needle: 0.4, eye: 'shut', mouth: 'daze' };
      break;
    case 'stagger':
      p = { stretch: 0.84, lean: sin(t) * 0.14, left: [-132, -20 + sin(t) * 6], right: [136, -20 - sin(t) * 6], needle: null, eye: 'cross', mouth: 'daze' };
      break;
    case 'roar':
      p = { x: (i % 2) * 6 - 3, stretch: i < 1 ? 0.78 : 1.16 + (i % 2) * 0.05, left: [-152, -204], right: [154, -206], needle: -1.4, mouth: 'roar', eye: 'angry' };
      break;
    case 'dead':
      p = { stretch: 0.42, left: [-150, -8], right: [152, -8], needle: null, eye: 'cross', mouth: 'daze', footL: [-84, 0], footR: [86, 0] };
      break;
  }
  return { ...REST, ...p };
}

const PIN_COLORS = ['#f2c230', '#2f9c95', '#fff3cf', '#e86f9c', '#5b7fc4'];

function pins(c: Ctx, count: number): void {
  // Fixed layout so pins do not crawl between frames.
  const r = pen(99);
  for (let i = 0; i < 13; i++) {
    const a = -Math.PI * (0.12 + (i / 12) * 0.76);
    const deep = 0.72 + r() * 0.3;
    if (i % 13 >= count) continue;
    const x = Math.cos(a) * 112 * deep;
    const y = Math.sin(a) * 92 * deep;
    const len = 30 + r() * 16;
    const tip: Pt = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    line(c, [[x, y], tip], 6);
    line(c, [[x, y], tip], 2.4, '#dfe6e4');
    blob(c, round(tip[0], tip[1], 9, 9, r, 0.02), PIN_COLORS[i % PIN_COLORS.length]!, { line: 3.5, shade: 0.2, dx: -2, dy: -3 });
  }
}

function drawBody(c: Ctx, p: Pose, phase: number, r: () => number): void {
  const red = phase === 2 ? '#b8231f' : '#db4a30';
  pins(c, phase === 2 ? 8 : 13);
  // Six fat tomato segments.
  gouache(c, () => blobPath(c, round(0, 0, 122, 96, pen(3), 0.035, 18)), red, { line: 8, shade: 0.24, dx: -16, dy: -16 });
  for (const [x, bend] of [[-74, -30], [-34, -14], [34, 14], [74, 30]] as const) {
    c.globalAlpha = 0.5;
    line(c, [[x * 0.35, -88], [x + bend, 0], [x * 0.45, 88]], 3.5, '#6d130f');
    c.globalAlpha = 1;
  }
  c.beginPath();
  c.ellipse(-62, -48, 24, 12, -0.6, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,240,215,.5)';
  c.fill();
  if (phase === 2) {
    // Burst seam, stuffing everywhere.
    blob(c, [[52, 28], [70, 16], [86, 30], [102, 22], [98, 50], [80, 58], [62, 50]], '#fff3d6', { line: 4.5, shade: 0.1, dx: -3, dy: -3 });
    for (const x of [58, 74, 90]) line(c, [[x - 5, 14], [x + 5, 64]], 3);
  }
  // Felt leaf crown.
  const leaf: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const k = i % 2 ? 24 : 66;
    leaf.push([Math.cos(a) * k, -84 + Math.sin(a) * k * 0.36]);
  }
  gouache(c, () => {
    c.beginPath();
    leaf.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }, '#4f8a45', { line: 6, dx: -4, dy: -5 });
  hose(c, [0, -88], [14, -118], 6, 11, '#4f8a45');

  // Face.
  const eyeY = -16;
  pieEye(c, -14, eyeY, 19, 27, p.eye, p.look, -0.32);
  pieEye(c, 42, eyeY, 19, 27, p.eye, p.look, 0.32);
  if (p.eye !== 'cross') {
    // Monocle.
    c.beginPath();
    c.ellipse(42, eyeY, 29, 33, 0, 0, Math.PI * 2);
    c.lineWidth = 9;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = '#e8bd4a';
    c.stroke();
    line(c, [[70, eyeY + 8], [96, 24], [98, 52]], 2.5, '#e8bd4a');
  }
  const m = 34;
  if (p.mouth === 'smirk') grin(c, 16, m, 40, 14, 9, false);
  else if (p.mouth === 'teeth') grin(c, 16, m - 2, 46, 24, 9, false);
  else if (p.mouth === 'roar') grin(c, 16, m - 6, 52, 40, 8);
  else if (p.mouth === 'puff') {
    for (const x of [-34, 64]) blob(c, round(x, m, 20, 18, r), '#f08a63', { line: 4, shade: 0.1 });
    blob(c, round(16, m + 6, 9, 10, r), '#4a0f1a', { line: 4, shade: 0 });
  } else line(c, [[-14, m + 14], [2, m + 4], [16, m + 14], [30, m + 4], [44, m + 14]], 5.5);
  // Waxed moustache goes on top of whatever the mouth is doing.
  gouache(c, () => blobPath(c, [[16, 22], [36, 16], [62, 26], [88, 8], [82, 34], [54, 42], [26, 34], [16, 30], [6, 34], [-22, 42], [-50, 34], [-56, 8], [-30, 26], [-4, 16]]), '#3b2219', { line: 3, shade: 0 });
}

/** Origin is the ground under the boss; faces right, roughly 300 units tall with pins. */
export function drawBaron(c: Ctx, anim: BaronAnim, i: number, phase: number): void {
  const p = poseFor(anim, i);
  const r = pen(i * 17 + anim.length * 5 + 11);
  if (p.spin) {
    c.save();
    c.translate(0, -98);
    c.rotate(p.spin);
    drawBody(c, p, phase, r);
    c.restore();
    for (const k of [0, 1, 2]) line(c, [[-150 - k * 14, -40 - k * 46], [-196 - k * 10, -44 - k * 46]], 6);
    return;
  }
  c.save();
  c.translate(p.x, p.y);
  const w = 1 / Math.sqrt(p.stretch);
  const cy = -34 - 88 * p.stretch;
  for (const [f, s] of [[p.footL, -1], [p.footR, 1]] as const) {
    hose(c, [s * 40, cy + 74 * p.stretch], f, 8 * s, 15);
    shoe(c, f[0], f[1] - 5, 23, 0, '#2c2430', r);
    blob(c, round(f[0], f[1] - 24, 15, 9, r), '#fffaf0', { line: 4, shade: 0 });
  }
  const shoulder = (s: number): Pt => [s * 104 * w + p.lean * 20, cy + 8];
  hose(c, shoulder(-1), p.left, -22, 14);
  glove(c, p.left[0], p.left[1], 25, p.left[1] < -120 ? -2.1 : 2.6, false, r);

  c.save();
  c.translate(p.lean * 34, cy);
  c.rotate(p.lean);
  c.scale(w, p.stretch);
  drawBody(c, p, phase, r);
  c.restore();

  hose(c, shoulder(1), p.right, 22, 14);
  if (p.needle !== null) {
    c.save();
    c.translate(p.right[0], p.right[1]);
    c.rotate(p.needle);
    const steel = p.pink ? PINK : '#dfe6e4';
    gouache(c, () => blobPath(c, [[-54, -8], [-40, -13], [70, -9], [168, 0], [70, 9], [-40, 13], [-54, 8]]), steel, { line: 6, shade: 0.18, dx: 0, dy: -5 });
    line(c, [[-44, 0], [-20, 0]], 7);
    line(c, [[10, -3], [110, -2]], 3, '#fff');
    if (p.pink) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + i * 0.4;
        line(c, [[150 + Math.cos(a) * 14, Math.sin(a) * 14], [150 + Math.cos(a) * 32, Math.sin(a) * 32]], 5, '#fff');
      }
    }
    c.restore();
  }
  glove(c, p.right[0], p.right[1], 25, p.needle ?? 0.4, p.needle !== null, r);

  if (anim === 'stagger') {
    for (let k = 0; k < 4; k++) {
      const a = ((k + i / 8) / 4) * Math.PI * 2;
      star(c, Math.cos(a) * 104, cy - 130 + Math.sin(a) * 26, 15, '#f2c230');
    }
  }
  c.restore();
}

export function star(c: Ctx, x: number, y: number, r: number, fill: string, points = 5, rot = -Math.PI / 2): void {
  c.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const a = rot + (k / (points * 2)) * Math.PI * 2;
    const q = k % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = Math.max(2.5, r * 0.22);
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.stroke();
}
