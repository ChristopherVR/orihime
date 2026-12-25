import * as THREE from 'three';
import type { Look } from '../../story/cast.ts';
import { HAIR, Kit, dice, shade, tinge, warm, type V3 } from './toon.ts';

const { PI, sin, cos, abs, max, min } = Math;
const RAD = PI / 180;

/** What a head is drawn from. Heads face +x, eyes at y = 0, chin near -17, crown near 17. */
export type HeadLook = Pick<Look, 'skin' | 'hair' | 'style' | 'coat' | 'trim' | 'extra' | 'eyes' | 'face' | 'gear'> & { age?: number };
type Act = 'open' | 'shut' | 'talk' | 'oh';
/** What a face is feeling. It sets the brows, the lids and the mouth, whatever the lips are doing. */
export type Feel = 'calm' | 'stern' | 'shout' | 'sad' | 'shock' | 'warm';
export type Mood = Act | 'angry' | `${Feel}:${Act}`;
/** Brow height at the nose and at the temple, how far the lids open, size of the iris, curl of the closed mouth, size of the open one. */
const FEEL: Record<Feel, readonly [number, number, number, number, number, number]> = {
  calm: [-3.05, -3.6, 1, 1, 0.08, 1],
  stern: [-2.15, -3.75, 0.76, 1, -0.3, 0.95],
  shout: [-1.8, -4.3, 1.02, 0.86, -0.5, 1.5],
  sad: [-4.05, -2.95, 0.84, 1.04, -0.42, 0.9],
  shock: [-4.3, -4.5, 1.3, 0.7, -0.16, 1.15],
  warm: [-3.45, -3.6, 0.9, 1.04, 0.42, 1],
};

// ---------------------------------------------------------------- the skull

/** [height, front, half-width, back]: the outline from the side and from the front, crown to throat. */
type Row = readonly [number, number, number, number];
const FIRM: Row[] = [
  [17.2, -2, 0.1, -3], [16.3, 4.4, 6.4, -9.4], [14.2, 9.6, 9.8, -13.6], [11, 12.7, 11.7, -16.4], [7, 14, 12.5, -17.4], [3, 14.2, 12.4, -17], [0, 13.5, 12.1, -15.8],
  [-3, 13.5, 11.8, -13.4], [-6, 13.4, 11.2, -9.6], [-9, 13.3, 10.3, -5.6], [-11.6, 13, 8.9, -1.6], [-14, 12.9, 6.9, 2.4], [-16, 12.1, 4.6, 5], [-17.2, 9.6, 0.1, 8.6],
];
const SOFT: Row[] = [
  [17.2, -2, 0.1, -3], [16.3, 4.4, 6.4, -9.4], [14.2, 9.8, 9.7, -13.6], [11, 12.9, 11.5, -16.2], [7, 14.1, 12.2, -17], [3, 14, 12.1, -16.6], [0, 13.2, 11.8, -15.4],
  [-3, 13.3, 11.4, -13], [-6, 13.1, 10.5, -9.2], [-9, 12.8, 9.1, -5], [-11.6, 12.4, 7.3, -0.8], [-14, 12.1, 5, 3.4], [-15.7, 11.4, 3, 5.8], [-16.6, 9.4, 0.1, 8.4],
];
const smooth = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hill = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s));

/** Catmull-Rom through the rows, so the outline has no corners it was not given. */
function rowAt(rows: Row[], y: number): [number, number, number] {
  let i = 0;
  while (i < rows.length - 2 && y < rows[i + 1]![0]) i++;
  const [a, b] = [rows[i]!, rows[i + 1]!];
  const [p, q] = [rows[max(0, i - 1)]!, rows[min(rows.length - 1, i + 2)]!];
  const t = min(1, max(0, (y - a[0]) / (b[0] - a[0])));
  const at = (k: 1 | 2 | 3) => {
    const h = b[0] - a[0];
    const m0 = (((b[k] - p[k]) / (b[0] - p[0] || 1)) * h) || 0;
    const m1 = (((q[k] - a[k]) / (q[0] - a[0] || 1)) * h) || 0;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1;
  };
  return [at(1), max(0.05, at(2)), at(3)];
}
/** A point on the bare skull. `a` runs round from the face (0) to the nape (PI). */
function skullAt(soft: boolean, a: number, y: number): THREE.Vector3 {
  const [front, wide, back] = rowAt(soft ? SOFT : FIRM, y);
  const [c, s] = [cos(a), sin(a)];
  // The widest point sits by the ears; ahead of it the plan is squarer, so the face has a front.
  const mid = min(front - 0.2, max(back + 0.2, -0.6 + smooth(-6, -16, y) * 6));
  const e = c > 0 ? 0.8 : 1;
  let x = mid + (c > 0 ? front - mid : mid - back) * Math.sign(c) * abs(c) ** e;
  const z = wide * Math.sign(s) * abs(s) ** (c > 0 ? 0.92 : 1);
  if (c > 0) {
    const bridge = smooth(3.4, -4.4, y) * smooth(-7, -5.2, y);
    x += (soft ? 1.9 : 2.5) * bridge * hill(z, 1 + smooth(0, -5, y) * 0.75);
    x += 0.5 * smooth(-7.6, -6.8, y) * smooth(-5, -5.8, y) * hill(abs(z) - 1.5, 0.7);
    x -= (soft ? 0.75 : 1.05) * hill(y - 0.2, 1.9) * hill(abs(z) - 5.4, 2.7);
    x += (soft ? 0.25 : 0.55) * hill(y - 3.7, 1.1) * hill(abs(z) - 4.6, 3.4);
    x += (soft ? 0.7 : 0.5) * hill(y + 9.4, 0.75) * hill(z, 2.2) + (soft ? 0.75 : 0.55) * hill(y + 11, 0.75) * hill(z, 1.8);
    x -= 0.5 * hill(y + 12.7, 0.7) * hill(z, 2.4);
    x += 0.45 * hill(y + 4.6, 2) * hill(abs(z) - 7.6, 2);
  }
  return new THREE.Vector3(x, y, z);
}
/**
 * The skull, or a patch of it. `keep` picks triangles by direction and height; `puff` lifts it off the bone,
 * which is how caps of hair, beards and the drawing on the face are all made from the one shape.
 */
function skull(soft: boolean, o: { keep?: (a: number, y: number) => boolean; puff?: (a: number, y: number) => number } = {}): THREE.BufferGeometry {
  const [rows, cols] = [58, 72];
  const [top, low] = [17.2, soft ? -16.6 : -17.2];
  const at = (i: number, j: number): [THREE.Vector3, number, number] => {
    const u = i / rows;
    const y = top + (low - top) * (0.5 - 0.5 * cos(u * PI) * 0.35 - 0.5 * (1 - 2 * u) * 0.65);
    const w = (j / cols) * 2 - 1;
    const a = PI * (0.55 * w + 0.45 * w ** 3);
    return [skullAt(soft, a, y), a, y];
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const how: [number, number][] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const [p, a, y] = at(i, j);
    const [u, v] = [at(max(0, i - 1), j)[0].sub(at(min(rows, i + 1), j)[0]), at(i, min(cols, j + 1))[0].sub(at(i, max(0, j - 1))[0])];
    const n = u.cross(v).normalize();
    if (n.lengthSq() < 0.5 || abs(y) > 16.9) n.set(0, Math.sign(y), 0);
    // An animator shades a face as one simple form: keep the nose, lose the lumps.
    const plain = new THREE.Vector3((p.x + 1) / 210, (p.y + 1) / 330, p.z / 158).normalize();
    const nose = hill(p.z, 2) * smooth(3, 0, y) * smooth(-8, -6, y) * (cos(a) > 0 ? 1 : 0);
    n.lerp(plain, 0.86 - nose * 0.12).normalize();
    p.addScaledVector(n, o.puff?.(a, y) ?? 0);
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
    how.push([a, y]);
    if (i < rows && j < cols) {
      const q = i * (cols + 1) + j;
      const m: [number, number] = [at(i, j)[1] / 2 + at(i, j + 1)[1] / 2, (y + at(i + 1, j)[2]) / 2];
      if (!o.keep || o.keep(m[0], m[1])) idx.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- the face, drawn flat and laid over the skull

/** Units of head covered by the drawing, and where the eyes come in it. */
const SPAN = 28;
const EYES = 0.4;
const masks = new Map<boolean, THREE.BufferGeometry>();
export function faceMask(soft: boolean): THREE.BufferGeometry {
  let g = masks.get(soft);
  if (!g) {
    g = skull(soft, { keep: (a, y) => abs(a) < 1.5 && y < 10.5 && y > -15.5, puff: () => 0.07 });
    const p = g.getAttribute('position');
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([0.5 - p.getZ(i) / SPAN, 1 - EYES + p.getY(i) / SPAN], i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    masks.set(soft, g);
  }
  return g;
}

const faces = new Map<string, THREE.Texture>();
export function faceTexture(l: HeadLook, soft: boolean, how: Mood): THREE.Texture {
  const [feel, mood] = (how === 'angry' ? ['stern', 'open'] : how.includes(':') ? how.split(':') : ['calm', how]) as [Feel, Act];
  const [browIn, browOut, lids, iris, curl, gape] = FEEL[feel];
  const age = l.age ?? 0.2;
  const key = `${l.skin}${l.eyes}${l.hair}${l.extra}${soft}${feel}${mood}${age}`;
  const had = faces.get(key);
  if (had) return had;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  // One unit is one unit of head; the origin is between the eyes and y runs down.
  c.scale(1024 / SPAN, 1024 / SPAN);
  c.translate(SPAN / 2, SPAN * EYES);
  c.lineCap = c.lineJoin = 'round';
  const dark = shade(l.skin, -0.72);
  const line = shade(l.skin, -0.58);
  const tone = warm(l.skin);
  const says = mood === 'talk' || mood === 'oh';
  const lash = '#1b1220';
  const stroke = (color: string, w: number, d: () => void) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); d(); c.stroke(); };
  const fill = (color: string, d: () => void) => { c.fillStyle = color; c.beginPath(); d(); c.fill(); };
  const alpha = (k: number, d: () => void) => { c.globalAlpha = k; d(); c.globalAlpha = 1; };
  const open = soft ? 1.12 : 0.92;

  // The shadow the fringe throws on the forehead, cut in points like the hair that throws it
  const fringe = l.style === 'swept' || l.style === 'braid' || l.style === 'long' || (l.style === 'crop' && soft);
  if (l.style !== 'bald') alpha(0.62, () => fill(tone, () => {
    c.moveTo(-14, -14);
    c.lineTo(-14, 5);
    c.lineTo(-11.2, -1.5);
    const d = dice(l.hair.charCodeAt(3) + l.style.length);
    if (!fringe) c.quadraticCurveTo(0, l.style === 'curls' ? -15 : -12.6, 11.2, -1.5);
    else for (let i = 0; i <= 9; i++) {
      const x = -10.4 + i * 2.3;
      const base = -5.2 - abs(x) * 0.03;
      c.lineTo(x, base - 1.5 - d() * 1.1);
      c.lineTo(x + 1.3, base + d() * 1.5);
    }
    c.lineTo(11.2, -1.5);
    c.lineTo(14, 5);
    c.lineTo(14, -14);
  }));

  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * (soft ? 5.5 : 5.35), 0.15);
    c.scale(s * (soft ? 1.13 : 1.06), (soft ? 1.42 : 1.2) * (age > 0.6 ? 0.8 : 1));
    // Shade in the hollow between brow and bridge
    alpha(0.5, () => fill(tone, () => { c.moveTo(-3.5, -2.7); c.quadraticCurveTo(-1.6, -2.9, 1.4, -2.1); c.quadraticCurveTo(-1.6, -1.9, -3, 0.2); c.closePath(); }));
    const lid = lids;
    const upper = () => { c.moveTo(-2.75, 0.75); c.bezierCurveTo(-1.9, -1.15 * open * lid, 0.6, -2.15 * open * lid, 3.05, -0.45); };
    if (mood === 'shut') {
      fill(lash, () => { c.moveTo(-2.7, 0.55); c.quadraticCurveTo(0.2, 1.75, 3.3, 0.2); c.quadraticCurveTo(0.4, 1.3, -2.7, 0.55); });
      stroke(line, 0.12, () => { c.moveTo(-1.8, -0.7); c.quadraticCurveTo(0.6, -1.3, 2.7, -0.5); });
    } else {
      const eye = () => { c.beginPath(); upper(); c.bezierCurveTo(2.75, 0.75, 1.5, 1.42, -0.1, 1.45); c.bezierCurveTo(-1.5, 1.45, -2.4, 1.15, -2.75, 0.75); };
      eye();
      c.fillStyle = '#cfccd6';
      c.fill();
      c.save();
      c.clip();
      const [ix, iy, rx, ry] = [0.12, -0.05, (soft ? 1.5 : 1.28) * iris, (soft ? 1.75 : 1.45) * iris];
      const g = c.createLinearGradient(0, iy - ry, 0, iy + ry);
      g.addColorStop(0, shade(l.eyes, -0.72));
      g.addColorStop(0.55, shade(l.eyes, -0.12));
      g.addColorStop(1, shade(l.eyes, 0.34));
      fill(g as unknown as string, () => c.ellipse(ix, iy, rx, ry, 0, 0, PI * 2));
      stroke(shade(l.eyes, -0.82), 0.2, () => c.ellipse(ix, iy, rx, ry, 0, 0, PI * 2));
      fill(shade(l.eyes, -0.9), () => c.ellipse(ix, iy + 0.05, rx * 0.42, ry * 0.46, 0, 0, PI * 2));
      // The lid's own shadow across the eyeball
      alpha(0.5, () => fill('#1a1030', () => { c.moveTo(-3, 0.6); c.bezierCurveTo(-1.8, -0.55 * open * lid, 0.7, -1.4 * open * lid, 3.2, 0.1); c.lineTo(3.2, -4); c.lineTo(-3, -4); }));
      fill('#f2f5ff', () => c.ellipse(ix - 0.5 * s, iy - 0.62, 0.3, 0.42, 0, 0, PI * 2));
      alpha(0.5, () => fill('#ffffff', () => c.ellipse(ix + 0.5 * s, iy + 0.8, 0.2, 0.2, 0, 0, PI * 2)));
      // Water standing on the lower lid
      if (feel === 'sad') alpha(0.75, () => fill('#eaf4ff', () => { c.moveTo(-2.6, 0.7); c.quadraticCurveTo(0, 1.55, 2.6, 0.6); c.quadraticCurveTo(0.2, 1.05, -2.6, 0.7); }));
      c.restore();
      // Upper lid: hair-thin at the nose, heavy at the outer corner, one flick past it
      fill(lash, () => {
        c.moveTo(-2.95, 0.98);
        c.bezierCurveTo(-1.95, -1.3 * open * lid, 0.6, -2.5 * open * lid, 3.05, -0.75);
        c.lineTo(soft ? 4.05 : 3.55, soft ? -0.75 : -0.3);
        c.lineTo(2.95, 0.02);
        c.bezierCurveTo(0.7, -1.68 * open * lid, -1.8, -0.95 * open * lid, -2.95, 0.98);
      });
      if (soft && age < 0.6) for (const [x, y, dx, dy] of [[2.2, -1.25, 0.75, -0.6], [2.9, -0.8, 0.95, -0.42]] as const) stroke(lash, 0.16, () => { c.moveTo(x, y); c.lineTo(x + dx, y + dy); });
      stroke(dark, 0.13, () => { c.moveTo(2.75, 0.55); c.quadraticCurveTo(1.7, 1.5, -0.3, 1.52); });
      stroke(line, 0.13, () => { c.moveTo(-1.9, -1.5 * open); c.quadraticCurveTo(0.5, -2.85 * open, 2.9, -1.35 * open); });
    }
    // Brow: one tapering stroke
    const lift = mood === 'oh' && feel === 'calm' ? 0.4 : 0;
    const [inn, out] = [browIn - lift, browOut - lift];
    // The knot between the brows
    if (feel === 'stern' || feel === 'shout' || feel === 'sad') stroke(line, 0.16, () => { c.moveTo(-4.2, -2.9); c.lineTo(-4.45, -1.4); });
    const thick = soft ? 0.42 : 0.86;
    fill(shade(l.hair, -0.42), () => { c.moveTo(-2.9, inn); c.quadraticCurveTo(0.4, out - 0.65, 3.9, out + 1); c.quadraticCurveTo(0.4, out - 0.65 + thick * 1.1, -2.8, inn + thick); c.closePath(); });
    if (age > 0.35) alpha(min(0.8, age), () => {
      stroke(line, 0.13, () => { c.moveTo(-2, 2.7); c.quadraticCurveTo(-0.4, 3.35, 1.4, 2.9); });
      stroke(line, 0.15, () => { c.moveTo(-2.9, 5.6); c.quadraticCurveTo(-1.9, 7, -1.55, 8.9); });
      if (age > 0.6) {
        stroke(line, 0.12, () => { c.moveTo(3.5, 0.5); c.lineTo(4.7, 1.1); c.moveTo(3.6, -0.2); c.lineTo(4.8, -0.1); });
        stroke(line, 0.12, () => { c.moveTo(-4.6, -6.6); c.quadraticCurveTo(-1, -7.1, 2.6, -6.4); });
      }
    });
    if (soft && age < 0.6 && feel !== 'stern') alpha(0.1, () => fill('#e0506a', () => c.ellipse(1.2, 4, 2.4, 1.1, 0, 0, PI * 2)));
    c.restore();
  }
  // Nose: a nick under the tip and the shaded side of the bridge. The model does the rest.
  alpha(0.75, () => fill(tone, () => { c.moveTo(0.5, 3.2); c.lineTo(2.1, 6.1); c.quadraticCurveTo(1.2, 7.2, -0.5, 6.9); c.quadraticCurveTo(0.7, 5.9, 0.5, 3.2); }));
  stroke(dark, 0.2, () => { c.moveTo(-0.75, 6.7); c.quadraticCurveTo(0, 7.15, 0.85, 6.65); });
  stroke(line, 0.14, () => { c.moveTo(1.9, 5.2); c.quadraticCurveTo(2.35, 6, 1.75, 6.5); });
  // Mouth
  const lip = soft ? '#b8485a' : tone;
  const bite = (d: () => void) => { c.save(); c.translate(0, 9.6); c.scale(0.55 + gape * 0.45, gape); c.translate(0, -9.6); d(); c.restore(); };
  if (mood === 'oh') bite(() => {
    fill('#541626', () => c.ellipse(0, 10.3, 1.15, 0.95, 0, 0, PI * 2));
    fill('#a83a4a', () => c.ellipse(0, 10.85, 0.7, 0.32, 0, 0, PI * 2));
    stroke(dark, 0.17, () => c.ellipse(0, 10.3, 1.2, 1, 0, PI * 1.02, PI * 1.98));
  });
  else if (mood === 'talk') bite(() => {
    fill('#541626', () => { c.moveTo(-2.2, 9.6); c.quadraticCurveTo(0, 8.9, 2.2, 9.6); c.quadraticCurveTo(1.5, 12.2, 0, 12.2); c.quadraticCurveTo(-1.5, 12.2, -2.2, 9.6); });
    fill('#d8d4de', () => { c.moveTo(-1.75, 9.6); c.quadraticCurveTo(0, 9.1, 1.75, 9.6); c.quadraticCurveTo(0, 10.25, -1.75, 9.6); });
    fill('#a83a4a', () => c.ellipse(0, 11.65, 1, 0.45, 0, 0, PI * 2));
    stroke(dark, 0.17, () => { c.moveTo(-2.35, 9.65); c.quadraticCurveTo(0, 8.85, 2.35, 9.65); });
    // A real shout shows the lower teeth too
    if (feel === 'shout') fill('#c8c4d0', () => { c.moveTo(-1, 11.9); c.quadraticCurveTo(0, 11.5, 1, 11.9); c.quadraticCurveTo(0, 12.2, -1, 11.9); });
  });
  else {
    if (soft) alpha(0.42, () => fill(lip, () => { c.moveTo(-2.1, 10); c.quadraticCurveTo(-0.8, 9.1, 0, 9.45); c.quadraticCurveTo(0.8, 9.1, 2.1, 10); c.quadraticCurveTo(0, 11.7, -2.1, 10); }));
    const bend = curl;
    stroke(dark, 0.22, () => { c.moveTo(-2.5, 9.95 - bend * 0.6); c.quadraticCurveTo(-1.1, 10 + bend * 0.7, 0, 9.85 + bend * 0.4); c.quadraticCurveTo(1.1, 10 + bend * 0.7, 2.5, 9.95 - bend * 0.6); });
  }
  alpha(0.55, () => stroke(tone, 0.32, () => { c.moveTo(-1.15, says ? 13.1 : 11.9); c.quadraticCurveTo(0, says ? 13.5 : 12.3, 1.15, says ? 13.1 : 11.9); }));
  if (l.extra === 'scar') { stroke('#a8483f', 0.34, () => { c.moveTo(7.6, -4.6); c.lineTo(6.5, 5.4); }); stroke('#f2c8b0', 0.12, () => { c.moveTo(7.75, -4.4); c.lineTo(6.7, 5.1); }); }
  if (l.extra === 'patch') { stroke('#1c1622', 0.8, () => { c.moveTo(-14, -8.2); c.lineTo(14, -2); }); fill('#1c1622', () => { c.moveTo(1.9, -3.2); c.lineTo(9, -2.6); c.quadraticCurveTo(9.4, 2.6, 5.4, 3.4); c.quadraticCurveTo(1.8, 2.4, 1.9, -3.2); }); }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  faces.set(key, t);
  return t;
}

// ---------------------------------------------------------------- hair: flat pointed strands laid in layers

/** Somewhere on the scalp: degrees round from the face, degrees up from the brow, and how far it stands off. Below the brow the head is a column. */
type Lay = readonly [number, number, number?];
const scalp = ([a, b, lift = 0]: Lay): V3 => {
  const [c, s] = [cos(a * RAD), sin(a * RAD)];
  if (b < 0) { const k = 1 - (b / 90) ** 2 * 0.12; return [-1.6 + (15.4 * k + lift) * c, 2 + b * 0.2, (12.7 * k + lift) * s]; }
  const [u, v] = [cos(b * RAD), sin(b * RAD)];
  return [-1.6 + (15.4 + lift) * u * c, 2 + (15.8 + lift) * v, (12.7 + lift) * u * s];
};
type Point = Lay | { to: V3 };
interface Lock { path: Point[]; w: number; tint?: number; thick?: number }

function hairOf(k: Kit, color: string, locks: Lock[]): void {
  for (const q of locks) {
    const pts = q.path.map((p) => ('to' in p ? p.to : scalp(p)));
    k.blade(pts, q.w, q.tint ? tinge(color, q.tint) : color, { from: [-1.6, 1, 0], thick: q.thick ?? 0.34, gloss: HAIR });
  }
}
/** Strands over the top of the head from a to b, as a comb would lay them. */
const over = (a: Lay, b: Lay, n: number, lift: (t: number) => number): Point[] => {
  const unit = (l: Lay) => new THREE.Vector3(cos(l[1] * RAD) * cos(l[0] * RAD), sin(l[1] * RAD), cos(l[1] * RAD) * sin(l[0] * RAD));
  const [u, v] = [unit(a), unit(b)];
  const ang = max(0.01, u.angleTo(v));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const p = u.clone().multiplyScalar(sin((1 - t) * ang) / sin(ang)).addScaledVector(v, sin(t * ang) / sin(ang));
    return [Math.atan2(p.z, p.x) / RAD, Math.asin(min(1, max(-1, p.y))) / RAD, lift(t)] as const;
  });
};

/** The cap the strands lie on. `line` is the height of the hairline at each angle, in head units. */
const cap = (k: Kit, color: string, soft: boolean, line: (deg: number) => number, puff = 1.1) =>
  k.add(skull(soft, { keep: (a, y) => y > line(abs(a) / RAD) - 3.5, puff: (a, y) => { const h = y - line(abs(a) / RAD); return h < 0 ? h * 0.5 : puff * smooth(0, 3, h) + min(0.25, h * 0.5); } }), color, { gloss: HAIR });
/** Off the forehead, down past the temple to a sideburn, round the ear to the nape. */
const HAIRLINE = (d: number) => (d < 74 ? 10 - smooth(12, 74, d) * 9 - smooth(66, 74, d) * 2.4 : d < 84 ? -1.4 : d < 104 ? 3 : -8.5);

function strands(k: Kit, l: HeadLook, soft: boolean): void {
  const r = dice(l.style.length * 7 + (soft ? 3 : 0) + l.hair.charCodeAt(2));
  const jig = (n: number) => (r() - 0.5) * 2 * n;
  const L: Lock[] = [];
  switch (l.style) {
    case 'swept': {
      // Parted off-centre and pushed about by hand: long over the brow, feathered behind.
      const part: Lay = [38, 66];
      cap(k, tinge(l.hair, -0.12), soft, HAIRLINE);
      for (let i = 0; i < 13; i++) { const a = 100 + i * 13.4; L.push({ path: [[a - 12, 64, 2.6], [a - 4, 34, 3.2], [a, 2, 2.6], [a + jig(6), -46 - r() * 20, 3.4 + r() * 2]], w: 4.4, tint: i % 3 ? 0 : -0.1 }); }
      for (let i = 0; i < 10; i++) { const a = 96 + i * 19; L.push({ path: [[part[0] + 20, 74, 3], [a, 52, 4.6], [a + jig(4), 22, 5], [a + jig(9), -10 - r() * 14, 6.4 + r() * 2.4]], w: 4.6, tint: i % 2 ? 0.05 : 0 }); }
      // Fringe, swept across from the parting
      for (const [a, b, w] of [[-64, -16, 3.6], [-50, -6, 3.8], [-37, -1, 3.8], [-24, 3, 3.6], [-11, 6, 3.4], [1, 9, 3]] as const) L.push({ path: [[part[0] - 4, part[1], 2.4], [lerp(part[0], a, 0.45), 50, 5], [lerp(part[0], a, 0.82), 26, 5], [a, b, 2.6 + r()]], w, tint: abs(a) % 3 ? 0 : 0.07 });
      for (const [a, b, w] of [[52, 4, 3.4], [64, -10, 3.6], [76, -22, 3.4]] as const) L.push({ path: [[part[0] + 4, part[1], 2.2], [a - 6, 44, 4.2], [a, 22, 3.8], [a + 3, b, 2.6]], w });
      for (const s of [-1, 1]) L.push({ path: [[s * 74, 28, 2.6], [s * 80, 4, 2.4], [s * 78, -28, 1.4]], w: 2.8 }, { path: [[s * 90, 34, 3], [s * 94, 6, 3], [s * 96, -30, 2]], w: 3.4 });
      break;
    }
    case 'crop':
      if (soft) {
        // A straight bob cut to the jaw, one side tucked behind the ear
        cap(k, tinge(l.hair, -0.14), soft, (d) => (d < 74 ? 9.8 - smooth(12, 74, d) * 9.8 : d < 100 ? 0 : -10));
        for (let i = 0; i < 17; i++) { const a = 72 + i * 13.5; L.push({ path: [[a, 72, 2.4], [a, 36, 3.6], [a, 0, 4.2], [a, -44, 4.2], [a - Math.sign(180 - a) * 3, -72 - r() * 6, 2.2]], w: 4.4, tint: i % 3 ? 0 : 0.06, thick: 0.28 }); }
        for (const [a, b] of [[-58, -58], [-46, -20], [-34, -4], [-21, 1], [-8, 5], [5, 8]] as const) L.push({ path: [[30, 70, 2.4], [lerp(30, a, 0.5), 50, 4.4], [lerp(30, a, 0.86), 24, 4.2], [a, b, b < -40 ? 3 : 2]], w: 3.6 });
        for (const [a, b] of [[46, 2], [60, -26], [70, -60]] as const) L.push({ path: [[34, 70, 2.4], [a - 6, 44, 3.8], [a, 14, 3.4], [a + 3, b, 2.6]], w: 3.6 });
        break;
      }
      cap(k, tinge(l.hair, -0.1), soft, HAIRLINE, 0.9);
      // Regulation length: combed across the top, close at the sides
      for (let i = 0; i < 11; i++) { const a = 92 + i * 17.6; L.push({ path: [[a, 62, 1.8], [a, 32, 2.2], [a, 0, 1.6], [a + jig(3), -30 - r() * 10, 0.9]], w: 4, tint: i % 2 ? 0 : -0.08 }); }
      for (let i = 0; i < 8; i++) { const a = 38 - i * 13.5; L.push({ path: over([48, 58], [a, 22 + (i % 2) * 5], 3, (t) => 1.9 + sin(t * PI) * 2.6), w: 3.5, tint: i % 3 ? 0 : 0.07 }); }
      for (let i = 0; i < 6; i++) L.push({ path: over([50, 60], [-86 - i * 17, 26], 3, (t) => 1.9 + sin(t * PI) * 1.9), w: 3.9, tint: i % 2 ? 0 : 0.05 });
      for (const s of [-1, 1]) L.push({ path: [[s * 62, 32, 1.5], [s * 72, 12, 1.4], [s * 76, -20, 0.7]], w: 2.6 }, { path: [[s * 84, 30, 1.6], [s * 90, 10, 1.6], [s * 94, -14, 1]], w: 3 });
      break;
    case 'bun':
      // Drawn straight back and pinned: the lines all run to the knot.
      cap(k, tinge(l.hair, -0.12), soft, HAIRLINE, 1);
      for (let i = 0; i < 15; i++) {
        const a = -98 + i * 14;
        const side = abs(a) > 60;
        L.push({ path: [...over([a, side ? 6 - (abs(a) - 60) * 0.5 : 31 - abs(a) * 0.32], [180, 26], 4, (t) => 0.7 + sin(t * PI) * 1.9)], w: 3.7, tint: i % 2 ? 0.04 : -0.05, thick: 0.3 });
      }
      for (const s of [-1, 1]) L.push({ path: [[s * 118, -28, 0.8], [s * 140, -4, 1.6], [180, 18, 2]], w: 3.6 }, { path: [[s * 150, -36, 0.6], [s * 164, -10, 1.6], [180, 14, 2]], w: 3.6 }, { path: [[s * 60, 16, 1], [s * 68, -2, 2], [s * 72, -30, 1.4]], w: 1.5 });
      k.ball(6.6, 6.2, 6.4, l.hair, { at: [-20, 9.4, 0], gloss: 0.3 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; k.blade([[-20 - 5.6, 9.4, 0], [-21 + cos(a) * 1, 9.4 + sin(a) * 6.9, cos(a) * 6.9], [-15, 9.4 + sin(a + 0.8) * 4, cos(a + 0.8) * 4]], 2.8, tinge(l.hair, i % 2 ? 0.06 : -0.06), { from: [-20, 9.4, 0], thick: 0.3 }); }
      k.limb([-23, 16.5, 5.6], [-18, 3, -6.4], 0.55, 0.4, '#d9b45a', { gloss: 1 });
      break;
    case 'braid':
      cap(k, tinge(l.hair, -0.12), soft, HAIRLINE);
      for (let i = 0; i < 13; i++) { const a = -84 + i * 14; L.push({ path: over([a * 1.25, abs(a) > 50 ? 6 : 40], [180, -6], 4, (t) => 1.5 + sin(t * PI) * 2.4), w: 4.1, tint: i % 2 ? 0 : -0.07 }); }
      // Curtain fringe from a centre part, and a long lock let go on each side
      for (const s of [-1, 1]) for (const [a, b, w, up] of [[13, 7, 3, 4.6], [27, 0, 3.6, 5.4], [41, -9, 3.8, 5.4], [54, -28, 3.6, 4.6], [64, -70, 3.2, 4]] as const) L.push({ path: [[s * 6, 68, 2.4], [s * a * 0.62, 46, up], [s * a, 22, up - 0.6], [s * (a + (b < -20 ? 6 : 3)), b, b < -20 ? 3 : 2.2]], w, tint: a === 27 ? 0.07 : 0 });
      for (const s of [-1, 1]) L.push({ path: [[s * 116, -26, 1], [s * 142, -14, 2], [180, -14, 2.6]], w: 4 });
      break;
    case 'curls': {
      // One soft cloud, its edge made of coils: a shape first and a texture second.
      const g = new THREE.IcosahedronGeometry(1, 22);
      const p = g.getAttribute('position');
      const seeds = Array.from({ length: 74 }, (_, i) => { const y = 1 - (i / 73) * 1.72; const q = Math.sqrt(max(0, 1 - y * y)); return new THREE.Vector3(cos(i * 2.39996) * q, y, sin(i * 2.39996) * q); });
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        let near = 9;
        for (const s of seeds) near = min(near, v.distanceTo(s));
        const coil = 1 + 0.1 * Math.sqrt(max(0, 1 - (near / 0.21) ** 2));
        // Pulled in where the face is, so it frames rather than covers.
        const face = smooth(0.35, 0.72, v.x) * smooth(0.52, 0.2, v.y);
        const low = smooth(-0.35, -0.8, v.y);
        const m = coil * (1 - face * 0.5) * (1 - low * 0.35);
        p.setXYZ(i, -3.4 + v.x * 19.6 * m, 5.4 + v.y * 19.4 * m, v.z * 20.4 * m);
      }
      g.computeVertexNormals();
      k.add(g, l.hair, { gloss: HAIR });
      break;
    }
    case 'long': {
      const back = !soft;
      cap(k, tinge(l.hair, -0.1), soft, (d) => (d < 74 ? 10 - smooth(12, 74, d) * 10 : d < 100 ? 0 : -14));
      // Falls in three layers, each shorter than the one below
      for (const [n, reach, lift, w] of [[13, -74, 2.6, 5.2], [11, -52, 4.2, 4.8], [9, -30, 5.4, 4.4]] as const) {
        for (let i = 0; i < n; i++) {
          const a = lerp(88, 272, i / (n - 1));
          const [c, s] = [cos(a * RAD), sin(a * RAD)];
          const end = reach + jig(6) + (back ? 0 : -8);
          L.push({ path: [[a, 72, lift * 0.7], [a, 34, lift], [a, -8, lift], { to: [-4 + c * (14.5 + lift), lerp(-10, end, 0.35), s * (14 + lift)] }, { to: [-6 + c * (13 + lift), lerp(-10, end, 0.72), s * (14 + lift) + jig(1)] }, { to: [-8 + c * 13, end, s * 12 + jig(2)] }], w, tint: i % 3 === 0 ? -0.08 : i % 3 === 1 ? 0.05 : 0, thick: 0.24 });
        }
      }
      if (back) for (let i = 0; i < 11; i++) { const a = -80 + i * 16; L.push({ path: over([a, 31 - abs(a) * 0.32], [180 + a * 0.4, 30], 4, (t) => 1.4 + sin(t * PI) * 3.6), w: 4.2, tint: i % 2 ? 0.05 : 0 }); }
      else for (const s of [-1, 1]) {
        for (const [a, b, w] of [[16, 8, 3], [31, -2, 3.6], [46, -14, 3.8]] as const) L.push({ path: [[s * 5, 68, 2.4], [s * a * 0.6, 46, 4.8], [s * a, 20, 4.8], [s * (a + 5), b, 2.6]], w });
        L.push({ path: [[s * 10, 66, 2.4], [s * 48, 42, 5], [s * 64, 6, 4], { to: [6, -18, s * 14] }, { to: [6.5, -38, s * 12.6] }, { to: [5, -54, s * 11.5] }], w: 3.4 });
      }
      if (back) for (const s of [-1, 1]) L.push({ path: [[s * 64, 22, 1.8], [s * 74, -10, 2], { to: [2.4, -20, s * 13] }, { to: [2, -40, s * 13] }], w: 2.8 });
      break;
    }
    default: break;
  }
  hairOf(k, l.hair, L);
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function beard(k: Kit, l: HeadLook): void {
  // Full and trimmed: up the jaw to the sideburns, clear of the lips.
  const mouth = (a: number, y: number) => abs(a) < 0.3 && y > -12.1 && y < -8.4;
  k.add(skull(false, { keep: (a, y) => abs(a) < 1.75 && !mouth(a, y) && y < -5.6 - 2.2 * hill(a, 0.5) + smooth(0.8, 1.5, abs(a)) * 7, puff: (a, y) => 0.55 + smooth(-7, -14, y) * 1.5 * hill(a, 1) }), l.hair, { gloss: 0 });
  for (let i = 0; i < 11; i++) { const a = (i - 5) * 13; const s = skullAt(false, a * RAD, -12); k.blade([[s.x + 1, -11 + abs(i - 5) * 0.7, s.z * 1.02], [s.x + 1.5, -15.5 + abs(i - 5) * 0.5, s.z], [s.x - 0.6, -21 + abs(i - 5) * 1.1, s.z * 0.8]], 2.4, shade(l.hair, i % 2 ? 0.05 : -0.05), { from: [0, -8, 0], thick: 0.4 }); }
}

// ---------------------------------------------------------------- whole heads

/** Flight helmet: a shell with ear cups, a raised visor and a chin guard. The face stays in view. */
function helmet(k: Kit, l: HeadLook): void {
  // How far inside the edge of the face opening. The rim rolls under, so it is a line and not a staircase.
  const rim = (deg: number, y: number) => (deg < 74 ? y - (11.6 - (smooth(48, 74, deg) * 25)) : 9);
  k.add(skull(false, { keep: (a, y) => rim(abs(a) / RAD, y) > -5, puff: (a, y) => (4.2 - smooth(-10, -17, y) * 2) * smooth(-2.6, 0.6, rim(abs(a) / RAD, y)) - 1.4 * smooth(-1.6, -4, rim(abs(a) / RAD, y)) }), '#cfd2da', { gloss: 0.35 });
  // Crest stripe, brow band, visor pushed up
  k.add(skull(false, { keep: (a, y) => (abs(a) < 0.16 || abs(a) > PI - 0.2) && y > 9, puff: () => 4.7 }), l.trim, { gloss: 0.7 });
  k.add(skull(false, { keep: (a, y) => abs(a) < 1.25 && y > 9.4 && y < 14.2, puff: () => 5.6 }), '#1d2a44', { gloss: 1 });
  k.add(skull(false, { keep: (a, y) => abs(a) < 1.3 && y > 8.4 && y < 9.9, puff: () => 5.9 }), l.trim, { gloss: 0.6 });
  for (const s of [-1, 1]) {
    k.tube(6.2, 5.6, 4, '#4a5268', { at: [-1, -1.4, s * 16.4], rot: [s * PI / 2, 0, 0], n: 22, gloss: 0.4 });
    k.tube(3.8, 3.4, 1.6, l.trim, { at: [-1, -1.4, s * 18.8], rot: [s * PI / 2, 0, 0], n: 18, gloss: 0.6 });
    k.limb([4, -9, s * 14.4], [12, -14.6, s * 8], 2.1, 1.7, '#4a5268');
  }
  k.limb([12, -14.6, -8], [12, -14.6, 8], 1.7, 1.7, '#4a5268');
  // Boom mike
  k.limb([0, -6, 17.4], [12.4, -9.6, 10.6], 0.45, 0.4, '#23283a').ball(1, 0.9, 1.7, '#23283a', { at: [13, -9.8, 8.6], n: 8 });
  k.torus(11, 2.6, '#4a5268', { at: [0.4, -18.4, 0], rot: [PI / 2, 0, 0], n: 28 });
}

export function head(k: Kit, l: HeadLook, soft: boolean, helm = false): void {
  if (l.style === 'robot') {
    k.ball(17, 14.5, 17, '#e0503c', { gloss: 0.8 });
    k.box(8, 13, 24, '#141c2c', { at: [12.5, 0.5, 0], r: 4, gloss: 1 });
    for (const z of [-6, 6]) k.ball(1.4, 4, 3, '#8ff8e0', { at: [16.6, 1, z], glow: 1.6 });
    k.tube(3, 3, 3.5, '#ffc84a', { at: [0, 0, 17], rot: [PI / 2, 0, 0], mirror: true });
    k.limb([0, 13, 0], [-3, 25, 0], 0.9, 0.7, '#5a5a70');
    k.ball(2.8, 2.8, 2.8, '#ffc84a', { at: [-3, 27, 0], glow: 1.4 });
    k.box(1, 1, 20, '#8a2a20', { at: [15.4, -8.4, 0], r: 0.3, bare: true });
    return;
  }
  if (l.style === 'helm') {
    // Regency soldiers never show a face: a beetle's brow over one burning slit.
    k.ball(14.6, 16.4, 13, shade(l.coat, -0.14), { gloss: 0.5 });
    k.box(9, 2.6, 17, l.eyes, { at: [11, 0.4, 0], glow: 2.2, r: 1 });
    k.slab([[-11, 2.4], [18.5, 1.8], [14, 9], [4, 15.4], [-8, 17], [-15.4, 9]], 22, shade(l.coat, 0.08), { bevel: 5, gloss: 0.5 });
    k.slab([[1, -3], [16.4, -2.2], [12.6, -14.5], [6, -17.5], [0, -13]], 13, l.trim, { bevel: 3, gloss: 0.6 });
    for (let i = 0; i < 3; i++) k.box(1, 1, 9 - i * 2, shade(l.coat, -0.6), { at: [16 - i * 1.2, -6 - i * 2.6, 0], r: 0.2, bare: true });
    k.lock([[4, 15, 0], [-10, 23, 0], [-30, 21, 0]], 3.6, l.trim, { flat: 0.4, gloss: 0.8 });
    k.lock([[2, 6, 12], [-10, 13, 15], [-24, 11, 16]], 2.3, l.trim, { mirror: true, gloss: 0.8 });
    return;
  }
  k.add(skull(soft), l.skin);
  // Ears: a rim round a shadow
  k.ball(2.9, 4.1, 1.2, l.skin, { at: [-2.4, -1.6, 12.4], rot: [0, 0.32, -0.16], mirror: true, n: 14 });
  k.ball(1.7, 2.7, 0.6, shade(l.skin, -0.34), { at: [-1.9, -1.5, 13.3], rot: [0, 0.32, -0.16], mirror: true, n: 10, bare: true });
  if (l.extra === 'glasses') {
    for (const s of [-1, 1]) {
      const rim: [number, number][] = [[-3.7, 1.7], [3.6, 2], [4, 0], [2.7, -2.3], [-2.4, -2.2], [-3.6, -0.6]];
      rim.forEach(([z, y], i) => { const [z1, y1] = rim[(i + 1) % rim.length]!; const f = (q: number) => 16.1 - abs(q + 5.4) * 0.2 - max(0, q + 5.4 - 1) * 0.12; k.limb([f(z), y - 0.3, s * (5.5 + z)], [f(z1), y1 - 0.3, s * (5.5 + z1)], 0.3, 0.3, '#c9ced8', { gloss: 1, bare: true }); });
      k.limb([14.6, 1.4, s * 9.5], [-2, 0.6, s * 13.4], 0.28, 0.28, '#c9ced8', { bare: true });
    }
    k.limb([16.4, 0.9, -1.9], [16.4, 0.9, 1.9], 0.3, 0.3, '#c9ced8', { bare: true });
  }
  if (helm) {
    helmet(k, l);
    if (l.style !== 'bald' && l.style !== 'crop') hairOf(k, l.hair, [[-34, -2], [-20, 3], [-6, 6], [10, 5], [24, 1]].map(([a, b]) => ({ path: [[a! * 0.62, 52, 0.2], [a! * 0.85, 27, 2], [a!, b!, 1.8]] as Lay[], w: 2.6 })));
    return;
  }
  if (l.extra === 'beard') beard(k, l);
  if (l.style !== 'bald') strands(k, l, soft);
  if (l.extra === 'goggles') {
    k.add(skull(soft, { keep: (_a, y) => y > 8.6 && y < 11.4, puff: () => 5.6 }), '#5c3c30', { gloss: 0.2 });
    for (const s of [-1, 1]) {
      k.tube(4.4, 4, 3.4, '#c9ced8', { at: [16.4, 12.4, s * 5], rot: [0, -s * 0.3, -1.22], gloss: 0.7, n: 20 });
      k.tube(3.2, 3.2, 0.8, '#2f8f8a', { at: [18.2, 13, s * 5.5], rot: [0, -s * 0.3, -1.22], gloss: 1, n: 18 });
    }
    k.box(2, 1.6, 3, '#5c3c30', { at: [17.6, 12.2, 0], r: 0.4 });
  }
  if (l.extra === 'circlet') {
    for (const s of [-1, 1]) k.limb([18.6, 9.6, 0], [6, 11.4, s * 15.8], 0.5, 0.36, '#ffe08a', { gloss: 1 });
    k.ball(1, 2, 1.1, '#9fecff', { at: [19, 9.2, 0], glow: 1.9 });
  }
}
