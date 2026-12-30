import type * as THREE from 'three';
import type { HeadLook, Mood } from './heads.ts';
import { Form } from './sculpt.ts';
import { part, type Kit, type Skin, type V3 } from './toon.ts';

const { PI, sin, cos } = Math;
const housing = new Form([
  [-14, 6, 6, 7],
  [-12.6, 10.5, 10.5, 11.6],
  [-9, 14.1, 14.2, 14.7],
  [-4, 15.9, 16, 16.4],
  [2.5, 16, 16.6, 16.8],
  [7.4, 14.8, 15.2, 15.2],
  [12, 10.6, 10.8, 11],
  [14, 5.2, 5.4, 5.8],
  [14.5, 0.3, 0.3, 0.3],
]);

const [gasket, porcelain, brass] = ['#1f2b40', '#fff1ce', '#c17434'];

/** The enamel lid, recessed display and speaker grille all follow one casting.
 * Offsetting their surfaces along the normal keeps the glass proud of the shell
 * even when the head turns right round. */
export function chassis(k: Kit, l: HeadLook): void {
  k.add(housing.solid(48), l.coat, { gloss: 0.36 });
  const belt = (y: number, height: number, finish: string) =>
    k.add(
      housing.shell((u, v) => [y + v * height, u * 2 * PI], { out: 0.24, thick: 0.35, nu: 48, nv: 2 }),
      finish,
      { gloss: 0.26, bare: true },
    );
  belt(-11.4, 0.64, gasket);
  belt(9, 0.37, brass);
  const window = (w: number, h: number, out: number, c: string) => {
    k.add(
      housing.shell(
        (u, v) => {
          const [a, b] = [u * 2 - 1, v * 2 - 1];
          return [1.18 + h * b * Math.sqrt(1 - 0.29 * a ** 6), w * a * Math.sqrt(1 - 0.14 * b ** 6)];
        },
        { out, thick: 0.65, nu: 32, nv: 16 },
      ),
      c,
      { gloss: c === gasket ? 0.22 : 0.07, bare: out > 1 },
    );
  };
  window(1.07, 7.78, 0.62, gasket);
  window(1.007, 7.19, 1, brass);
  window(0.96, 6.7, 1.36, '#0a172a');
  // A painted catchlight follows the curve on the smoked glass.
  k.add(
    housing.seam((t) => [6.85 - t * 0.35, -0.51 + t * 0.64], 0.107, 1.43),
    '#85b2be',
    { bare: true },
  );
  for (const sign of [-1, 1]) {
    for (const [r, z, d, c] of [
      [5.6, 16.5, 2.7, gasket],
      [4.78, 17.9, 1.9, l.trim],
      [3.78, 19, 1.02, porcelain],
      [2.13, 19.57, 0.6, brass],
    ] as const)
      k.tube(r, r, d, c, { at: [-0.6, 0.1, sign * z], rot: [PI / 2, 0, 0], gloss: 0.4, n: 28 });
    for (let i = 0; i < 6; i++)
      k.ball(0.32, 0.32, 0.24, gasket, { at: [-0.6 + 3.18 * cos((i * PI) / 3), 0.1 + 3.18 * sin((i * PI) / 3), sign * 19.6], bare: true, n: 6 });
    for (let i = 0; i < 3; i++) {
      const a = sign * (0.68 + i * 0.068);
      k.add(
        housing.seam((t) => [-8.85 + 2 * t, a], 0.21, 0.03, 6),
        gasket,
        { bare: true },
      );
    }
  }
  k.add(
    housing.shell((u, v) => [-8.44 + (v * 2 - 1) * 1.15, (u * 2 - 1) * 0.39], { out: 0.15, thick: 0.28, nu: 14, nv: 3 }),
    gasket,
    { bare: true },
  );
  k.tube(3.23, 2.5, 2.9, gasket, { at: [-4.7, 13.2, 3.6] });
  k.tube(2.7, 2.7, 0.82, l.trim, { at: [-4.7, 14.6, 3.6] });
  k.limb([-4.7, 14.6, 3.6], [-7.9, 23, 5.3], 0.84, 0.54, '#605b6a', { gloss: 0.55 });
  k.ball(2.36, 2.36, 2.36, brass, { at: [-7.9, 23.5, 5.3], gloss: 0.34 });
  k.ball(1.87, 1.8, 1.87, l.trim, { at: [-7.9, 24.2, 5.3], glow: 0.83 });
  // Rear service hatch.
  k.add(
    housing.shell((u, v) => [-7.8 + 14 * v, PI + (u * 2 - 1) * 0.72], { out: 0.36, thick: 0.52 }),
    '#ab4336',
    { gloss: 0.24 },
  );
  for (let i = 0; i < 4; i++)
    k.add(
      housing.seam((t) => [-4.4 + 2.25 * i, PI + (t - 0.5) * 0.9], 0.33, 0.45),
      gasket,
      { bare: true },
    );
}

export function display(joint: THREE.Group, skin: Skin) {
  const eyes = part(skin, 'pip:display', (k) => {
    for (const side of [-1, 1]) {
      const a = side * 0.346;
      const point = housing.at(1.28, a, 1.85);
      point.y -= 1.28;
      const at = point.toArray() as V3;
      k.ball(0.6, 3.25, 1.92, '#54b6b2', { at, rot: [0, -a, 0], glow: 0.7 });
      k.ball(0.54, 2.81, 1.57, '#95f2df', { at: [at[0] + 0.16, at[1] + 0.14, at[2]], rot: [0, -a, 0], glow: 0.86 });
    }
  });
  eyes.position.y = 1.28;
  eyes.name = 'PIP optics';
  const meter = part(skin, 'pip:voice', (k) => {
    for (let i = -3; i <= 3; i++) {
      const p = housing.at(-8.44, i * 0.093, 0.32);
      k.box(0.23, 1.83 - 0.32 * Math.abs(i), 0.72, '#ffbc58', { at: [p.x, 0, p.z], rot: [0, -i * 0.093, 0], r: 0.088, glow: 0.76 });
    }
  });
  meter.position.y = -8.44;
  meter.name = 'PIP speaker';
  joint.add(eyes, meter);
  return (m: Mood, dt: number) => {
    const open = m.endsWith('shut') ? 0.12 : m.startsWith('shock') ? 1.24 : m.startsWith('sad') ? 0.77 : 1;
    const level = m.endsWith('talk') ? 1 : m.endsWith('oh') ? 0.57 : 0.14;
    const blend = 1 - Math.exp(-dt * 48);
    eyes.scale.y += (open - eyes.scale.y) * blend;
    meter.scale.y += (level - meter.scale.y) * blend;
  };
}
