import * as THREE from 'three';
import { part, type Kit, type Skin, type V3 } from './toon.ts';

const { sin, cos, PI } = Math;

/** The reflector's optical axis is local +Y. Rim, feed horn and ribs share the elevation bearing. */
export function dish(k: Kit) {
  const white = '#b3bcc9';
  k.lathe(
    [
      [0, -11],
      [19, -10],
      [47, -6],
      [66, 0],
      [86, 11],
      [94, 18],
      [94, 21],
      [83, 14],
      [62, 5],
      [39, -0.5],
      [17, -3.1],
      [0, -4],
    ],
    white,
    { n: 42 },
  );
  for (const [r, y] of [
    [93, 20],
    [60, 4],
    [32, -1],
  ] as const)
    k.torus(r, r < 80 ? 1 : 2.1, '#657591', { at: [0, y, 0], rot: [PI / 2, 0, 0], n: 42 });
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12;
    const q = (r: number, y: number): V3 => [cos(a) * r, y, sin(a) * r];
    k.limb(q(7, -18), q(58, -5), 2.8, 1.6, '#526281');
    k.limb(q(58, -5), q(92, 16), 1.6, 0.67, '#526281');
    if (!(i % 6)) k.limb(q(80, 11), [0, 69, 0], 1.45, 0.9, '#263952');
  }
  k.tube(8, 13, 10, '#f58038', { at: [0, 67, 0], n: 9 });
  k.tube(4, 6, 16, '#263351', { at: [0, 58, 0], n: 10 });
  k.ball(3, 3, 3, '#fff3ca', { at: [0, 74, 0], glow: 3 });
}

/** All Mars stations track one patch of sky, high above the canyon. */
export function relayDish(skin: Skin, radius: number, height: number) {
  const receiver = part(skin, 'relay:reflector', dish);
  receiver.name = 'Mars receiver';
  receiver.position.y = height;
  receiver.scale.setScalar(radius / 94);
  trackSky(receiver, 0);
  return receiver;
}

export function trackSky(receiver: THREE.Object3D, time: number) {
  const zenith = 0.26 + 0.034 * sin(time * 0.19);
  receiver.rotation.set(-zenith, -0.61 + 0.08 * sin(time * 0.13), 0, 'YXZ');
}
