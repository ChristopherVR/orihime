import * as THREE from 'three';
import type { Look } from '../../story/cast.ts';
import { Form, clump, type Ring } from './sculpt.ts';
import { shade, type Kit, type Put, type Skin, type V3 } from './toon.ts';

const { PI, sin, cos, abs, max, sqrt } = Math;
const DEG = PI / 180;

export type HeadLook = Pick<Look, 'skin' | 'hair' | 'style' | 'coat' | 'trim' | 'extra' | 'eyes'> & Partial<Pick<Look, 'age' | 'face' | 'gear'>>;
export type Mood = 'open' | 'shut' | 'angry' | 'talk';

/** Middle of the skull; hair is laid out around it by compass and height. */
const MID: V3 = [-0.6, 2.8, 0];

function skull(jaw: number): Form {
  const j = jaw;
  const dome: Ring[] = [0, 0.35, 0.62, 0.82, 0.95, 1].map((t) => {
    const s = sqrt(1 - t * t) || 0.04;
    return [4 + t * 12.6, 13.3 * s, 14.6 * s, 13.1 * s] as const;
  });
  return new Form([
    [-15.4 - j * 0.6, 9.6, -6.2, 1.6 + j * 1.8, 2.2],
    [-14 - j * 0.4, 11.9, -2, 4 + j * 2.4, 2.2],
    [-10.6, 12.3, 3, 7.7 + j * 2.1, 2.1],
    [-6.4, 12.3, 8, 10.6 + j * 1.1],
    [-1.6, 12.2, 12.2, 12.2 + j * 0.2],
    ...dome,
  ]);
}

/** Faces are lit as if nearly flat, the way they are painted: all light, or one clean side in shadow. */
const flatten = (n: THREE.Vector3) => void n.set(n.x * 0.35 + 0.62, n.y * 0.2 + 0.3, n.z * 0.72);

// ---------------------------------------------------------------- the painted face

/** Texture units per head unit, and the head-space window the picture covers. */
const [PAGE, SPAN, FOOT] = [1024, 28, -16.5];
const faces = new Map<string, THREE.Texture>();
export function faceTexture(l: HeadLook, soft: boolean, mood: Mood): THREE.Texture {
  const key = `${l.skin}${l.eyes}${l.hair}${l.style}${l.extra}${soft}${mood}${l.age}${JSON.stringify(l.face)}`;
  const had = faces.get(key);
  if (had) return had;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PAGE;
  const c = canvas.getContext('2d')!;
  c.fillStyle = l.skin;
  c.fillRect(0, 0, PAGE, PAGE);
  c.scale(PAGE / SPAN, -PAGE / SPAN);
  c.translate(SPAN / 2, -(FOOT + SPAN));
  // From here on: head units, y up, x to the viewer's right.
  c.lineCap = c.lineJoin = 'round';
  const [age, wide, tilt] = [l.age ?? 0.2, l.face?.eyes ?? (soft ? 0.8 : 0.45), (l.face?.tilt ?? 0.2) + (mood === 'angry' ? 0.35 : 0)];
  const ink = shade(l.hair, -0.8);
  const shadow = new THREE.Color(l.skin).multiply(new THREE.Color('#cba2c0')).getHexString();
  const line = (w: number, color: string, ...p: number[]) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(p[0]!, p[1]!);
    if (p.length === 4) c.lineTo(p[2]!, p[3]!);
    else c.quadraticCurveTo(p[2]!, p[3]!, p[4]!, p[5]!);
    c.stroke();
  };

  // Shadow of the fringe across the brow, cut like the hair that throws it.
  if (l.style !== 'bald') {
    c.fillStyle = `#${shadow}`;
    c.beginPath();
    c.moveTo(-14, 12);
    for (const [x, y] of [[-13.4, -4], [-11.4, 4.4], [-8, 2.8], [-6.4, 6], [-2.4, 4.2], [-0.8, 6.6], [3.4, 4.4], [5.6, 6], [8.8, 2.8], [11.4, 4.4], [13.4, -4], [14, 12]] as const) c.lineTo(x, y);
    c.fill();
  }

  const h = (soft ? 1 : 0.86) * (0.56 + wide * 0.46) * (mood === 'angry' ? 0.84 : 1);
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 5.15, -1.9);
    c.scale(s, 1);
    c.rotate(tilt * 0.17);
    const brow = mood === 'angry' ? -1 : 0;
    if (mood === 'shut') {
      line(0.62, ink, -2.4, -0.2, 0.2, -1.7, 2.9, 0.1);
      if (soft) { line(0.36, ink, 2.6, 0, 3.6, -0.5); line(0.32, ink, 1.9, -0.6, 2.7, -1.3); }
    } else {
      const lid = () => {
        c.moveTo(-2.55, -0.5);
        c.bezierCurveTo(-1.9, 2.5 * h, 1.4, 3.3 * h, 3, 0.7);
      };
      c.beginPath();
      lid();
      c.bezierCurveTo(2.9, -1.5 * h, 1.6, -2.55 * h, 0.2, -2.55 * h);
      c.bezierCurveTo(-1.2, -2.5 * h, -2.2, -1.7 * h, -2.55, -0.5);
      c.fillStyle = '#f7f1f2';
      c.fill();
      c.save();
      c.clip();
      const [ix, iy, rx, ry] = [0.12, 0, 1.75, 2.25 * max(0.82, h)];
      c.fillStyle = shade(l.eyes, -0.82);
      c.beginPath();
      c.ellipse(ix, iy, rx, ry, 0, 0, PI * 2);
      c.fill();
      const g = c.createLinearGradient(0, ry, 0, -ry);
      g.addColorStop(0, shade(l.eyes, -0.72));
      g.addColorStop(0.45, shade(l.eyes, -0.1));
      g.addColorStop(1, `#${new THREE.Color(l.eyes).offsetHSL(0, 0.12, 0.26).getHexString()}`);
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(ix, iy, rx - 0.26, ry - 0.26, 0, 0, PI * 2);
      c.fill();
      c.fillStyle = shade(l.eyes, -0.9);
      c.beginPath();
      c.ellipse(ix, iy + 0.1, 0.72, 0.98, 0, 0, PI * 2);
      c.fill();
      // The lid's own shadow over the ball of the eye.
      c.fillStyle = 'rgba(40,20,80,.34)';
      c.beginPath();
      c.moveTo(-4, 4);
      c.lineTo(-4, 0.7 * h);
      c.quadraticCurveTo(0.4, 1.7 * h, 4, 0.9 * h);
      c.lineTo(4, 4);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(ix - 0.72 * s, iy + 0.85 * h, 0.58, 0.74, 0.2, 0, PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(ix + 0.7 * s, iy - 1.15 * h, 0.27, 0.34, 0, 0, PI * 2);
      c.fill();
      c.restore();
      // Upper lashes: a brush stroke that swells outward and flicks up.
      c.fillStyle = ink;
      c.beginPath();
      lid();
      c.lineTo(soft ? 4.1 : 3.5, soft ? 1.9 : 1.2);
      c.quadraticCurveTo(2.9, 1.9 * h + 0.5, 2.1, 2.35 * h + 0.35);
      c.bezierCurveTo(0.7, 3.5 * h, -1.9, 2.9 * h, -2.8, -0.35);
      c.fill();
      if (soft) {
        c.beginPath();
        c.moveTo(2.2, 1.9 * h);
        c.lineTo(3.7, 3 * h + 0.2);
        c.lineTo(3, 1.2);
        c.fill();
      }
      line(0.24, ink, 0.4, -2.72 * h, 1.9, -2.6 * h, 2.8, -1.1 * h);
      line(0.2, `#${shadow}`, -1.8, 2.7 * h + 0.5, 0.6, 3.6 * h + 0.6, 2.6, 2.4 * h + 0.9);
    }
    // Brow
    const [bw, by] = [soft ? 0.5 : 0.92, 3.5 + h * 0.8 + (mood === 'talk' ? 0.35 : 0)];
    c.fillStyle = shade(l.hair, -0.45);
    c.beginPath();
    c.moveTo(-2.7, by + brow * 1.3 - bw * 0.6);
    c.lineTo(-2.5, by + brow * 1.3 + bw * 0.7);
    c.quadraticCurveTo(0.8, by + 1.35 + bw * 0.5, 3.8, by + 0.1);
    c.quadraticCurveTo(0.8, by + 0.75 - bw * 0.3, -2.7, by + brow * 1.3 - bw * 0.6);
    c.fill();
    if (age > 0.6) {
      line(0.2, `#${shadow}`, -1.6, -3.3 * h - 0.3, 0.4, -4 * h - 0.4, 2.2, -3.2 * h);
      line(0.2, `#${shadow}`, 3.9, -0.6, 4.7, -1.1);
      line(0.2, `#${shadow}`, 3.9, 0.2, 4.9, 0.3);
    }
    c.restore();
    if (age > 0.6) line(0.24, `#${shadow}`, s * 2.5, -6.4, s * 4.1, -8, s * 4.3, -9.6);
  }

  // Nose: one wedge of shadow. Mouth: a line that thins out, or an open shape with teeth and tongue.
  c.fillStyle = `#${shadow}`;
  c.beginPath();
  c.moveTo(0.35, -3.6);
  c.lineTo(1.5, -6.7);
  c.lineTo(-0.5, -6.9);
  c.quadraticCurveTo(0.7, -5.8, 0.35, -3.6);
  c.fill();
  const lip = shade(l.skin, -0.62);
  const my = -9.9;
  if (mood === 'talk') {
    c.beginPath();
    c.moveTo(-1.9, my + 0.7);
    c.quadraticCurveTo(0, my + 1.1, 1.9, my + 0.7);
    c.quadraticCurveTo(1.5, my - 1.7, 0, my - 1.8);
    c.quadraticCurveTo(-1.5, my - 1.7, -1.9, my + 0.7);
    c.fillStyle = '#6a1a30';
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = '#e06a70';
    c.beginPath();
    c.ellipse(0, my - 1.8, 1.4, 0.9, 0, 0, PI * 2);
    c.fill();
    c.fillStyle = '#fff6f0';
    c.fillRect(-2, my + 0.35, 4, 1);
    c.restore();
    c.strokeStyle = lip;
    c.lineWidth = 0.26;
    c.stroke();
  } else {
    if (soft) {
      c.fillStyle = `rgba(200,60,80,${0.34})`;
      c.beginPath();
      c.moveTo(-1.8, my);
      c.quadraticCurveTo(-0.6, my + 0.75, 0, my + 0.45);
      c.quadraticCurveTo(0.6, my + 0.75, 1.8, my);
      c.quadraticCurveTo(0, my - 1.35, -1.8, my);
      c.fill();
    }
    const bow = mood === 'angry' ? 0.6 : -0.55;
    line(0.34, lip, -2.1, my + 0.12, 0, my + bow, 2.1, my + 0.2);
    line(0.26, `#${shadow}`, -0.8, my - 1.7, 0, my - 2, 0.8, my - 1.7);
  }
  if (soft) {
    c.strokeStyle = 'rgba(255,90,90,.34)';
    c.lineWidth = 0.34;
    for (const s of [-1, 1]) for (const i of [0, 1, 2]) { c.beginPath(); c.moveTo(s * 7 + i * 0.9 - 1.1, -6.2); c.lineTo(s * 7 + i * 0.9 - 0.6, -5.2); c.stroke(); }
  }
  if (l.extra === 'scar') { line(0.5, '#a8584e', 7.2, 4.4, 6.9, 0, 7.4, -7); line(0.24, '#f0c4b0', 7.45, 4, 7.2, 0, 7.7, -6.6); }
  if (l.extra === 'patch') {
    line(0.9, '#17121f', -14, 7.4, 14, 1.2);
    c.fillStyle = '#17121f';
    c.beginPath();
    c.moveTo(1.6, 2.4);
    c.quadraticCurveTo(5.4, 3.6, 9, 1.2);
    c.quadraticCurveTo(9, -4.6, 5.4, -5.6);
    c.quadraticCurveTo(1.8, -4, 1.6, 2.4);
    c.fill();
    line(0.22, '#6a6078', 2.6, 1.4, 5.4, 2.4, 8, 0.7);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  faces.set(key, t);
  return t;
}

const masks = new Map<number, THREE.BufferGeometry>();
/** The front of the skull, carrying the painted face. */
export function faceMesh(skin: Skin, l: HeadLook, soft: boolean): THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial> {
  const jaw = l.face?.jaw ?? (soft ? 0.1 : 0.5);
  let g = masks.get(jaw);
  if (!g) {
    g = skull(jaw).shell((u, v) => [-14.6 + v * 26, (u - 0.5) * 2.75], { out: 0.1, thick: 0, nu: 22, nv: 24 });
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    const uv = new Float32Array(p.count * 2);
    const q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      uv.set([0.5 - p.getZ(i) / SPAN, (p.getY(i) - FOOT) / SPAN], i * 2);
      flatten(q.fromBufferAttribute(n, i));
      q.normalize();
      n.setXYZ(i, q.x, q.y, q.z);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    g.setAttribute('gloss', new THREE.BufferAttribute(new Float32Array(p.count).fill(-1), 1));
    masks.set(jaw, g);
  }
  return new THREE.Mesh(g, skin.painted(faceTexture(l, soft, 'open')));
}

// ---------------------------------------------------------------- heads and hair

/** A place on the head by compass (0 = face, 90 = +z), height (90 = crown) and distance (1 = scalp). */
type Spot = readonly [az: number, el: number, r: number];
const spot = ([az, el, r]: Spot): V3 => [MID[0] + r * cos(el * DEG) * cos(az * DEG) * 14.6, MID[1] + r * sin(el * DEG) * 14.4, MID[2] + r * cos(el * DEG) * sin(az * DEG) * 13.6];
const glint = new THREE.Color();
const away = new THREE.Vector3();

export function head(k: Kit, l: HeadLook, soft: boolean): void {
  if (l.style === 'robot') return robot(k, l);
  if (l.style === 'helm') return helm(k, l);
  const jaw = l.face?.jaw ?? (soft ? 0.1 : 0.5);
  const bone = skull(jaw);
  k.add(bone.solid(22, 18), l.skin, { light: flatten, gloss: -1 });
  // Nose, so the profile reads; from the front it is only the painted shadow.
  const nose = new THREE.BufferGeometry();
  const n: V3[] = [[11.9, -1.6, 0], [15.1, -6.1, 0], [11.7, -6.9, 1.7], [11.7, -6.9, -1.7], [11.8, -7.5, 0]];
  nose.setAttribute('position', new THREE.Float32BufferAttribute([0, 2, 1, 0, 1, 3, 1, 2, 4, 1, 4, 3].flatMap((i) => [...n[i]!]), 3));
  nose.computeVertexNormals();
  k.add(nose, l.skin, { light: flatten, gloss: -1 });
  for (const s of [-1, 1]) {
    k.ball(2.6, 3.8, 1.5, l.skin, { at: [-1.4, -2.2, 12.6 * s], rot: [s * 0.12, -s * 0.35, -0.12], n: 12, light: flatten, gloss: -1 });
    k.ball(1.3, 2.3, 0.6, shade(l.skin, -0.35), { at: [-1, -2.2, 13.9 * s], rot: [s * 0.12, -s * 0.35, -0.12], n: 8, bare: true });
  }
  if (l.style !== 'bald') hair(k, l, soft, bone);
  if (l.extra === 'glasses') for (const z of [-5.2, 5.2]) {
    k.torus(3.9, 0.42, '#e6d6a0', { at: [13.6 - abs(z) * 0.05, -2.1, z], rot: [0, PI / 2 - z * 0.06, 0], s: [1.12, 0.92, 1], gloss: 1, n: 22 });
    k.limb([12.4, -1.6, z * 1.7], [0, -1, Math.sign(z) * 13], 0.4, 0.4, '#e6d6a0');
  }
  if (l.extra === 'glasses') k.limb([13.7, -1.6, -1.3], [13.7, -1.6, 1.3], 0.4, 0.4, '#e6d6a0');
}

function hair(k: Kit, l: HeadLook, soft: boolean, bone: Form): void {
  const root = shade(l.hair, -0.28);
  const tip = shade(l.hair, 0.1);
  /** Hair takes the light as one mass, with only a hint of each clump. */
  const mass: Put['light'] = (n, p) => void n.multiplyScalar(0.6).add(away.set(p.x - MID[0], p.y - MID[1], p.z).normalize().multiplyScalar(0.6));
  const tones = (from: number): Put['paint'] => (c, p) => void c.lerp(glint.set(p.y > from ? tip : root), Math.min(0.6, abs(p.y - from) * 0.035));
  const put: Put = { gloss: 0.26, light: mass, paint: tones(2) };
  const wisp = (pts: Spot[], wide: number, deep = 2.2, o: Put = {}) => k.add(clump(pts.map(spot), wide, deep, MID), l.hair, { ...put, ...o });
  const both = (pts: Spot[], wide: number, deep = 2.2) => { wisp(pts, wide, deep); wisp(pts.map(([a, e, r]) => [-a, e, r] as const), wide, deep); };
  /** Scalp, with a hairline that dips to the sideburns and the nape. */
  const cap = (fringe: number, side: number, nape: number, out = 1.3) => k.add(bone.shell((u, v) => {
    const a = u * PI * 2;
    const front = max(0, cos(a));
    const edge = cos(a) > 0 ? side + (fringe - side) * front ** 0.6 : side + (nape - side) * (-cos(a)) ** 0.7;
    return [edge + (16.55 - edge) * sin((v * PI) / 2), a];
  }, { out, thick: 1.6, nu: 26, nv: 7 }), l.hair, put);

  switch (l.style) {
    case 'swept': {
      const slick = (l.age ?? 0) > 0.5;
      cap(9.4, -3, -9, 1.5);
      if (slick) {
        for (const az of [-52, -30, -10, 10, 30, 52]) wisp([[az, 34, 1.05], [az * 1.2, 62, 1.2], [180 - az * 0.8, 62, 1.2], [180 - az * 0.7, 12, 1.24], [180 - az * 0.7, -26, 1.2]], 4.6, 2.4);
        both([[66, 26, 1.08], [100, 18, 1.18], [138, -8, 1.24], [150, -34, 1.24]], 4.6);
        both([[70, 6, 1.06], [76, -12, 1.09], [70, -34, 1.05]], 2.8, 1.4);
        break;
      }
      // Windblown: a long forelock across the brow, everything else thrown back.
      wisp([[-40, 72, 1.05], [-12, 60, 1.5], [18, 36, 1.42], [38, 8, 1.26], [44, -16, 1.18]], 5.6, 2.8);
      wisp([[-40, 70, 1.05], [-22, 52, 1.42], [-6, 26, 1.34], [6, 0, 1.18]], 4.8, 2.6);
      wisp([[-44, 66, 1.05], [-44, 44, 1.36], [-38, 16, 1.32], [-46, -14, 1.26]], 5, 2.6);
      wisp([[-66, 56, 1.05], [-66, 34, 1.32], [-64, 4, 1.32], [-72, -28, 1.36]], 5, 2.4);
      wisp([[56, 58, 1.05], [64, 34, 1.34], [66, 4, 1.32], [70, -30, 1.36]], 5, 2.4);
      both([[86, 44, 1.05], [96, 20, 1.36], [106, -8, 1.46], [116, -26, 1.78]], 5.6, 2.8);
      for (const [az, r] of [[-20, 1.66], [12, 1.78], [-54, 1.6], [46, 1.64]] as const) wisp([[az, 66, 1.02], [az, 84, 1.27], [180 - az, 60, 1.42], [180 - az, 42, r]], 7, 3.4);
      for (const az of [122, 152, 180, 208, 238]) wisp([[az, 56, 1.05], [az, 34, 1.42], [az, 14, 1.62], [az + (az - 180) * 0.1, 10, 1.9]], 7.6, 3.4);
      for (const az of [112, 136, 166, 194, 224, 248]) wisp([[az, 14, 1.06], [az, -8, 1.32], [az, -28, 1.4], [az, -40, 1.62]], 6.6, 2.8);
      break;
    }
    case 'crop': {
      cap(8.6, -4.4, -8.5, 1.1);
      if (soft) {
        // A sharp bob: heavy to one side, points along the jaw.
        for (const [a, b, e] of [[-10, 24, 2], [8, 44, -12], [-20, 4, 8], [-34, -22, 6]] as const) wisp([[a - 14, 72, 1.05], [a, 46, 1.2], [(a + b) / 2, 24, 1.18], [b, e, 1.1]], 4.8, 2);
        for (const [az, w] of [[56, 4.4], [80, 5], [106, 5.4]] as const) both([[az, 62, 1.04], [az, 26, 1.18], [az, -18, 1.2], [az * 0.86, -48, 1.22]], w, 2.2);
        for (const az of [134, 160, 200, 226]) wisp([[az, 58, 1.04], [az, 20, 1.2], [az, -20, 1.22], [az, -46, 1.2]], 5.6, 2.2);
        break;
      }
      // Neat waves from a side parting.
      for (const [from, to, e] of [[-38, -6, 40], [-38, 16, 34], [-40, 38, 26]] as const) wisp([[from, 60, 1.05], [(from + to) / 2, 54, 1.24], [to, e, 1.24], [to + 24, e - 6, 1.13]], 4.4, 2.6);
      wisp([[-42, 62, 1.05], [-50, 42, 1.18], [-62, 20, 1.12]], 4, 2);
      wisp([[-40, 58, 1.06], [-28, 40, 1.2], [-20, 24, 1.13]], 2.6, 1.6);
      for (const az of [-60, -20, 20, 60]) wisp([[az, 62, 1.04], [az * 1.6, 82, 1.2], [180 - az, 56, 1.24], [180 - az, 26, 1.22]], 5.2, 2.4);
      both([[76, 44, 1.03], [92, 26, 1.14], [120, 8, 1.13]], 4.6, 1.8);
      both([[72, 10, 1.04], [74, -6, 1.07], [70, -24, 1.03]], 2.5, 1.2);
      for (const az of [118, 146, 180, 214, 242]) wisp([[az, 30, 1.05], [az, 2, 1.16], [az, -26, 1.12], [az, -40, 1.06]], 5.2, 2);
      break;
    }
    case 'bun':
      cap(8.8, -4, -8, 1.3);
      // Combed up and back, with one long wave let down beside the face.
      for (const az of [-58, -36, -14, 34, 58]) wisp([[az, 30, 1.05], [az, 54, 1.2], [180 - az * 0.7, 66, 1.18], [180 - az * 0.3, 40, 1.14]], 4.8, 2.4);
      wisp([[-12, 70, 1.05], [14, 50, 1.3], [38, 22, 1.24], [54, -10, 1.18], [54, -36, 1.16]], 4.8, 2.4);
      wisp([[-16, 68, 1.05], [-32, 46, 1.24], [-50, 20, 1.17], [-60, -8, 1.14], [-58, -32, 1.13]], 4, 2);
      both([[74, 22, 1.05], [108, 14, 1.16], [148, 24, 1.14]], 5, 2);
      for (const a of [0, 1, 2, 3, 4]) k.add(clump([[-15 + cos(a * 1.26) * 2, 15 + sin(a * 1.26) * 4, sin(a * 1.26 + 1) * 5], [-22, 15 + sin(a * 1.26 + 0.6) * 6, sin(a * 1.26 + 1.6) * 6], [-19, 15 + sin(a * 1.26 + 2) * 5, sin(a * 1.26 + 3) * 5]], 5, 4.4, [-17, 15, 0]), l.hair, { gloss: 0.4 });
      k.ball(7, 6.8, 7.2, l.hair, { at: [-18.4, 15, 0], gloss: 0.5 });
      k.limb([-17, 21, -9], [-19, 9, 10], 0.7, 0.5, '#e0b04a', { gloss: 1 });
      k.ball(1.5, 1.5, 1.5, '#8fe8ff', { at: [-17, 21.2, -9.4], glow: 1.6, n: 10 });
      break;
    case 'braid':
      cap(9, -4, -9, 1.4);
      for (const [a, b, e] of [[-6, -20, 2], [-10, -40, -10], [2, 12, 4], [6, 32, -2], [10, 46, -16]] as const) wisp([[a * 0.5, 74, 1.05], [(a + b) / 2, 50, 1.26], [b, 22, 1.2], [b * 1.04, e, 1.1]], 4.6, 2.2);
      both([[56, 52, 1.05], [64, 20, 1.2], [64, -18, 1.18], [54, -52, 1.24]], 4.4, 2.2);
      both([[82, 46, 1.04], [96, 20, 1.18], [122, -4, 1.18], [160, -20, 1.14]], 5.2, 2.2);
      for (const az of [-50, -18, 18, 50]) wisp([[az, 62, 1.04], [az * 1.4, 84, 1.18], [180 - az, 44, 1.2], [180 - az * 0.5, -6, 1.16]], 5.8, 2.4);
      break;
    case 'curls': {
      cap(9.6, -2, -9, 1.6);
      const count = 74;
      for (let i = 0; i < count; i++) {
        // Even scatter over the scalp, skipping the face.
        const y = 1 - (i / (count - 1)) * 1.42;
        const r = sqrt(max(0, 1 - y * y));
        const a = i * 2.39996;
        const [x, z] = [cos(a) * r, sin(a) * r];
        if (x > 0.3 && y < 0.5) continue;
        const big = 5.4 + ((i * 7) % 5) * 0.35;
        k.ball(big, big, big, l.hair, { ...put, gloss: 0, at: [x * 17.6 - 2.6, y * 17 + 5.4, z * 18], n: 9, bare: i % 3 === 0 });
      }
      both([[70, 0, 1.08], [72, -14, 1.1], [66, -28, 1.08]], 2.4, 1.4);
      // Flight band across the brow.
      k.add(bone.shell((u, v) => { const a = u * PI * 2; return [6.6 + cos(a) * 2.2 + v * 2.9, a]; }, { out: 2.2, thick: 1.4, nu: 34, nv: 2 }), l.trim, { gloss: 0.3 });
      break;
    }
    case 'long':
      cap(9.4, -4, -9, 1.4);
      for (const s of [-1, 1]) {
        wisp([[4 * s, 78, 1.05], [18 * s, 54, 1.27], [36 * s, 24, 1.22], [48 * s, -8, 1.16], [50 * s, -38, 1.24]], 4.8, 2.2);
        wisp([[3 * s, 76, 1.05], [10 * s, 52, 1.22], [20 * s, 28, 1.17], [28 * s, 10, 1.1]], 3.2, 1.7);
        k.add(clump([spot([56 * s, 50, 1.06]), spot([64 * s, 16, 1.2]), [5.4, -14, 15.4 * s], [6.4, -32, 14 * s], [3.4, -52, 13 * s]], 4.2, 2, MID, 14), l.hair, { gloss: 0.4, paint: tones(-10) });
      }
      for (const az of [-60, -22, 22, 60]) wisp([[az, 66, 1.04], [az * 1.3, 86, 1.18], [180 - az, 40, 1.22], [180 - az * 0.8, -14, 1.2]], 6, 2.4);
      both([[92, 48, 1.04], [100, 12, 1.2], [116, -34, 1.2]], 6, 2.2);
      break;
    default: break;
  }
  if (l.extra === 'beard') {
    const o: Put = { gloss: 0.1, paint: tones(-16) };
    k.add(bone.shell((u, v) => { const a = (u - 0.5) * 3; const top = -11.6 + abs(a) ** 2.2 * 5.6; return [-15.6 + (top + 15.6) * v, a]; }, { out: 1.5, thick: 1.8, nu: 24, nv: 6 }), l.hair, o);
    for (const z of [-7.4, -4.4, -1.5, 1.5, 4.4, 7.4]) k.add(clump([[11.6 - abs(z) * 0.35, -11.5, z], [13.2 - abs(z) * 0.5, -16, z * 0.9], [11 - abs(z) * 0.4, -22 + abs(z) * 0.6, z * 0.55]], 2.7, 1.8, [0, -10, 0]), l.hair, o);
    for (const s of [-1, 1]) k.add(clump([[13.2, -8.1, 0.2 * s], [13.6, -8.9, 2.6 * s], [11.8, -11.4, 5.4 * s]], 1.3, 1, [0, -8, 0]), l.hair, o);
  }
  if (l.extra === 'goggles') {
    k.add(bone.shell((u, v) => { const a = u * PI * 2; return [7 + cos(a) * 3.4 + v * 2.6, a]; }, { out: 3.6, thick: 1, nu: 34, nv: 2 }), '#6a4030');
    for (const z of [-4.9, 4.9]) {
      const o = { rot: [0, -z * 0.045, -1.05] as V3, gloss: 0.8 };
      k.tube(5.1, 4.5, 4.4, '#d8a040', { ...o, at: [15.4, 12.6, z] });
      k.tube(4, 4, 0.9, '#1c5a68', { ...o, at: [17.4, 13.7, z] });
      k.add(new THREE.TorusGeometry(2.6, 0.5, 6, 12, 1.5), '#a8fff0', { at: [18, 14.1, z], rot: [0, PI / 2, -0.5], glow: 1.3 });
    }
    k.box(3, 2, 3.4, '#6a4030', { at: [15.6, 12.8, 0] });
  }
  if (l.extra === 'circlet') {
    k.add(bone.seam((t) => [7 + cos(t * PI * 2) * 1.6, t * PI * 2], 0.6, 3, 36), '#ffe08a', { gloss: 1 });
    k.slab([[0, -3.6], [1.7, 0], [0, 3], [-1.7, 0]], 1.4, '#9fecff', { at: [16.6, 7.6, 0], rot: [0, PI / 2, 0], glow: 2.2, bevel: 0.3 });
  }
}

function robot(k: Kit, l: HeadLook): void {
  const shell = new Form([[-12, 9, 9, 10], [-10, 13, 13, 14, 2.4], [-2, 16, 15.4, 17, 2.5], [6, 15, 14.6, 16, 2.4], [11, 10, 10.4, 11], [13.4, 2, 2, 2]]);
  k.add(shell.solid(28), '#e0503c', { gloss: 0.7 });
  k.add(shell.shell((u, v) => [-8 + v * 15, (u - 0.5) * 2.1 * (1 - abs(v - 0.5) ** 3 * 1.6)], { out: 1.2, thick: 1.6, nu: 18 }), '#f4ead6', { gloss: 0.4 });
  k.add(shell.shell((u, v) => [-6 + v * 11, (u - 0.5) * 1.8 * (1 - abs(v - 0.5) ** 3 * 1.6)], { out: 1.8, thick: 1, nu: 18 }), '#101a2c', { gloss: 0.6 });
  for (const z of [-5.6, 5.6]) k.ball(1.2, 3.4, 2.4, '#8ff8e0', { at: [17.4, 0, z], glow: 1.7, n: 12 });
  k.add(shell.seam((t) => [8.6, t * PI * 2], 0.9, 0.2, 30), l.trim, { gloss: 0.7 });
  for (const s of [-1, 1]) {
    k.tube(4.6, 3.8, 3.4, l.trim, { at: [0, -1, 17.6 * s], rot: [(PI / 2) * s, 0, 0], gloss: 0.7 });
    k.tube(2, 2, 1.6, '#3a3048', { at: [0, -1, 19.6 * s], rot: [PI / 2, 0, 0] });
  }
  k.limb([-2, 12, 0], [-5, 23, 0], 0.9, 0.6, '#5a5a70');
  k.ball(2.6, 2.6, 2.6, '#ffc84a', { at: [-5.2, 25, 0], glow: 1.5, n: 12 });
}

/** Regency soldiers never show a face: a beetle's brow over one burning slit. */
function helm(k: Kit, l: HeadLook): void {
  const pot = new Form([[-15, 8, 4, 5], [-12, 12, 8, 8.6, 1.8], [-5, 14.6, 13, 13.4], [4, 15.4, 15.4, 14.6], [11, 11.6, 14, 11.6], [16, 5, 9, 6], [18, 1, 3, 1.4]]);
  k.add(pot.solid(26), shade(l.coat, -0.12), { gloss: 0.5 });
  k.add(pot.shell((u, v) => [-4 + v * 9 + abs(u - 0.5) * 3, (u - 0.5) * 2.1], { out: 0.4, thick: 0.6, nu: 16, nv: 2 }), '#120c1c');
  k.add(pot.shell((u, v) => [-1.6 + v * 3.2 + abs(u - 0.5) * 4.4, (u - 0.5) * 1.9], { out: 0.9, thick: 0.6, nu: 16, nv: 2 }), l.eyes, { glow: 2.1 });
  // Brow and cheek plates close over the slit like wing cases.
  for (const s of [-1, 1]) {
    k.add(pot.shell((u, v) => [4 + u * 3 + v * (11.6 - u * 5), s * (0.04 + u * 2.1)], { out: 2.2, thick: 2.4, nu: 14 }), shade(l.coat, 0.1), { gloss: 0.5 });
    k.add(pot.shell((u, v) => [-13.6 + u * 3 + v * (8.4 + u * 1.4), s * (0.06 + u * 1.2)], { out: 1.4, thick: 1.8, nu: 12 }), shade(l.trim, -0.3), { gloss: 0.6 });
    k.add(clump([[5, 14, 5 * s], [-6, 24, 10 * s], [-24, 27, 12 * s]], 3.4, 2, [0, 0, 0]), l.trim, { gloss: 0.7 });
  }
  k.add(clump([[12, 8, 0], [6, 21, 0], [-10, 30, 0], [-32, 27, 0]], 3.2, 3.6, [0, 0, 0], 12), l.trim, { gloss: 0.7 });
}

export function hollowHead(k: Kit, glow: string): void {
  k.ball(15, 15.6, 15, '#8a94a4', { gloss: 0.4 });
  k.torus(12.4, 2, '#c2cad6', { at: [5.6, 0, 0], rot: [0, PI / 2, 0], gloss: 0.6, n: 28 });
  k.ball(11.6, 11.6, 12, '#0a0f1c', { at: [4.6, 0, 0], gloss: 0.8 });
  for (const z of [-4.6, 4.6]) k.ball(1.4, 2.6, 1.9, glow, { at: [15.6, 1, z], rot: [z * 0.05, 0, 0], glow: 2.4, n: 10 });
  k.lock([[13, 10, -3], [16.4, 3, 0], [14, -8, 5]], 0.8, glow, { glow: 1.6 });
  k.tube(3, 3, 5, '#5a6274', { at: [-2, -4, 0], rot: [PI / 2, 0, 0], s: [1, 6.4, 1] });
}
