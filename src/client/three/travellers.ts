import * as THREE from 'three';
import { faceMask, faceTexture, head } from './heads.ts';
import type { FigureLook } from './people.ts';
import type { Tracks } from './footprints.ts';
import type { FilmSet } from './stages.ts';
import { HAIR, cel, shade, type Kit, type V3 } from './toon.ts';
const { sin, cos, PI } = Math;

export function civilian(i: number, size = 1): FigureLook {
  const [coat, trim, hair, skin] = [
    ['#32425b', '#9a7151', '#b5a9a3', '#ca9574'],
    ['#bc562e', '#f4bd56', '#31213c', '#ac7049'],
    ['#116569', '#c98e39', '#52262a', '#efbb95'],
    ['#555777', '#b16952', '#221627', '#915e40'],
    ['#813942', '#a1763e', '#5b403a', '#bc8158'],
    ['#615758', '#d8c292', '#59371e', '#e0ad93'],
  ][i % 6]!;
  return {
    look: {
      coat: coat!,
      trim: trim!,
      hair: hair!,
      skin: skin!,
      style: (['swept', 'curls', 'bun', 'crop'] as const)[i % 4]!,
      eyes: '#28394c',
      age: size < 0.8 ? 0.1 : i ? 0.4 : 0.8,
    },
    outfit: 'coat',
    arm: 'none',
    soft: !!(i % 3),
    scarf: i % 2 ? '#fff4cc' : '#b6382a',
    size,
  };
}

export function luggage(k: Kit, i: number): void {
  const color = ['#d39440', '#884031', '#497075', '#616888'][i % 4]!;
  const h = 18 + (i % 3) * 7;
  k.box(35, h, 17, color, { at: [0, h / 2, 0], r: 2 });
  k.torus(5, 1.4, '#172334', { at: [0, h, 0], n: 10 });
  for (const x of [-10, 10]) k.box(2, h + 1, 18, shade(color, -0.36), { at: [x, h / 2, 0] });
  k.box(6, 3, 1, '#c49452', { at: [0, h - 5, 9] });
  for (const y of [2, h - 2]) for (const x of [-16, 16]) k.box(4, 4, 18, '#543223', { at: [x, y, 0], r: 0.8 });
}

/** The tail of the queue is seen from behind. One continuous folded hood
 * or rib-knit cap replaces all the hair that would be inside it. */
function winterHat(k: Kit, { skin, hair, coat, trim }: FigureLook['look'], i: number): void {
  const wool = ['#8b5660', '#633d50', '#7d999e', '#b77a49', '#33475a', '#b76246'][i % 6]!;
  k.ball(12, 16.5, 12.5, skin, { at: [1, -.5, 0], n: 14 });
  k.ball(15.8, 16, 14, hair, { at: [-3, 1.1, 0], n: 14 });
  if (i % 3 === 1) {
    // Long insulated hood with a fur-lined opening and a seam at the nape.
    const shell = shade(coat, .24);
    k.stack([[-18,11,17,19],[-7,16,14,22],[6,17,16,23],[14,14,14,21],[19,9,10,18],[21,2,5,8]],
      shell,{ n: 18 });
    k.lock([[-20,-14,0],[-22.24,-4,0],[-23.3,5,0],[-20,16,0],[-8,21.1,0],[8,20.1,0]],
      .47, trim, { n: 14, bare: true });
    for (let j = -8; j <= 8; j++) {
      const a = j * .29;
      k.ball(3.2, 3.1 + .6 * sin(j*3), 3.2, j % 2 ? '#eddfca' : '#d8c8af', {
        at: [10.7 + 2.5*cos(a), 1 + 16.3*cos(a), 14.6*sin(a)], n: 7, bare: true,
      });
    }
    return;
  }
  for (let j = 0; j < 11; j++) {
    const a = 1.51 + j*.33;
    const rear = (z: number, r: number, y: number): V3 => [-3 + r*cos(z), y, r*sin(z)];
    k.lock([rear(a,14,1.2), rear(a+.17,15,-4), rear(a+.14,14,-8),
      rear(a+.01,12,-9.4-2.6*sin(j*5))], 3.62, hair, { gloss: HAIR, n: 6 });
  }
  const crown: [number,number][] = [[0,0],[14.4,.2],[16,4],[16.7,9],[15.6,14],[12.6,18],[7,20.8],[0,21.7]];
  k.lathe(crown, wool, { at: [-2,0,0], n: 22 });
  k.tube(16.64, 16.96, 6, shade(wool,-.14), { at: [-2,2.18,0], n: 24 });
  k.tube(17.1, 17.18, .95, trim, { at: [-2,1,0], n: 24, bare: true });
  for (let j = 0; j < 12; j++) {
    const a = PI*j/6;
    k.lock(crown.slice(2).map(([r,h]) => [-2+(r+.1)*cos(a),h,(r+.1)*sin(a)] as V3),
      .51, shade(wool,-.15), { n: 6, bare: true });
  }
  if (i === 5) k.ball(5.23,5.03,5.18,'#ebcb91',{ at: [-4,23,0], n: 9 });
  if (i === 0 || i === 2) for (const side of [-1,1]) {
    k.ball(5.72,6.18,2.37,trim,{ at: [-2,-2.85,side*14], n: 10 });
    k.ball(4.7,5.2,1.16,wool,{ at: [-2,-2.85,side*15.64], n: 10, bare: true });
  }
}

/** Close-cropped twists for the residents on the boulevard. The silhouettes
 * stay distinct from Juno's longer spiral curls and the little girl's puff. */
function twists(k: Kit, hair: string): void {
  k.ball(16.9, 15.5, 14.36, hair, { at: [-4, 6.4, 0], gloss: HAIR, n: 17 });
  for (let j = 0; j < 41; j++) {
    const a = j * 2.4;
    const y = 1 - j * .042, r = Math.sqrt(1 - y*y);
    const x = cos(a)*r, z = sin(a)*r;
    if (x > .32 && y < .46 || x > -.24 && y < -.12) continue;
    const at: V3 = [-4 + 16.1*x, 6.4 + y*14.3, 14*z];
    k.ball(4.32, 4.85, 4.28, shade(hair, .09*sin(j*7)), { at, n: 8, gloss: HAIR });
    k.lock([[at[0]-3,at[1],at[2]], [at[0]-2,at[1]+4,at[2]+1], [at[0]+2,at[1]+4.3,at[2]+1],
      [at[0]+4,at[1]+1,at[2]-.42]], 1.6, shade(hair,.24), { n: 5, gloss: HAIR, bare: true });
  }
}

interface Journey {
  x: number;
  z: number;
  vx: number;
  vz: number;
  size: number;
  index: number;
  baggage?: boolean;
  close?: boolean;
  resident?: boolean;
  snow?: Tracks;
}

/** The stance foot has zero world velocity. Both legs solve for that same
 * contact plane even on a child, whose steps are shorter and more frequent. */
export function footfall(phase: number, stride: number) {
  const u = phase - Math.floor(phase);
  const stance = 0.56;
  const front = (stride * stance) / 2;
  if (u < stance) return { x: front - stride * u, lift: 0, pitch: 0 };
  const t = (u - stance) / (1 - stance);
  const arc = sin(PI * t);
  return { x: -front + stride * (t * t * (3 - 2 * t) - (u - stance)), lift: 9.5 * arc * arc, pitch: -0.27 * sin(2 * PI * t) * arc };
}

/** World-space heading is derived from the path. A walk cycle is driven
 * by distance travelled, independently of camera and frame time. */
export function traveller(s: FilmSet, path: Journey): THREE.Group {
  const { x, z, vx, vz, size, index, close, baggage, resident } = path;
  const speed = Math.hypot(vx, vz);
  const { look, scarf, soft } = civilian(index, size);
  const { coat, trim } = look;
  const root = s.add(new THREE.Group(), x, 0, z, Math.atan2(-vz, vx), size);
  root.name = 'pedestrian';
  root.userData.velocity = [vx, vz];
  const swatch = String(index % 6) + (resident ? ':district' : '');
  const suit = s.make('parka:' + swatch, (k) => {
    k.stack(
      [
        [-10, 16, 12, 12],
        [5, 14, 11, 12],
        [17, 12, 9, 11],
        [32, 16, 10, 12],
        [40, 9, 7, 8],
      ],
      coat,
      { n: 12 },
    );
    k.stack(
      [
        [-10, 16, 12.2, 12.2],
        [-8, 16, 12, 12],
      ],
      trim,
      { n: 12 },
    );
    k.box(1.5, 44, 2, trim, { at: [11, 14, 0] });
    k.tube(12, 13, 6, scarf!, { at: [0, 39, 0], n: 14 });
    if (resident) {
      for (let y = 0; y < 33; y += 7.5) k.ball(.92, 1.14, 1.18, trim, { at: [11.7, y, 0], n: 6 });
      k.box(1.6, 23, 9, scarf!, { at: [11, 26, 3], rot: [0,0,.05], r: .66 });
      return;
    }
    for (const side of [-1, 1]) {
      k.limb([-10, 32, side * 8], [6, 34, side * 12], 1.8, 2.1, '#422b30', { n: 8 });
      k.limb([7, 34, side * 11], [7, 9, side * 10], 1.8, 1.7, '#452b2a', { n: 8 });
    }
    k.box(13, 26, 19, shade(coat, -0.38), { at: [-16, 19, 0], r: 3 });
    k.box(14, 8, 20, shade(coat, -0.14), { at: [-16, 27, 0], r: 2 });
    for (const a of [-6, 6]) k.box(1.6, 22, 2.5, '#7d5941', { at: [-23, 19, a], r: 0.4 }).box(2, 4, 3.4, trim, { at: [-23.1, 22, a] });
    k.box(1.1, 3.2, 7, '#e8dbc4', { at: [-23, 29, 0] });
    k.box(1.3, .98, 5.8, trim, { at: [-23.2, 29.6, 0] });
  });
  const face = s.make(
    resident ? 'resident head:' + look.style + swatch + close : 'winter hat:' + swatch,
    (k) => {
      if (!resident) winterHat(k, look, index);
      else if (close && look.style === 'curls') {
        head(k, { ...look, style: 'bald' }, !!soft);
        twists(k, look.hair);
      } else if (close) head(k, look, !!soft);
      else {
        k.ball(16, 18, 16, shade(coat, -0.22), { n: 12 });
        k.ball(8, 11, 9, look.skin, { at: [11, -2, 0], n: 10 });
        k.ball(10, 4, 12, look.hair, { at: [9, 6, 0], n: 9 });
      }
    },
    1.6,
    51,
    0,
    0,
    0.62,
  );
  if (close && resident && vz > 0) {
    const front = new THREE.MeshToonMaterial({ gradientMap: cel, map: faceTexture(look, !!soft, 'calm:open'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    face.add(new THREE.Mesh(faceMask(!!soft, look.face?.jaw), front));
  }
  suit.add(face);
  root.add(suit);
  const scarfTail = s.make(
    'traveller scarf' + scarf,
    (k) => {
      k.box(1.3, 26, 7, scarf!, { at: [0, -13, 0], r: 0.6 });
      k.box(1.6, 2.8, 7.1, trim, { at: [0, -22, 0] });
    },
    -10,
    40,
    6,
  );
  suit.add(scarfTail);
  const legs = [-1, 1].map((side) => {
    const thigh = s.make('trouser', (k) => k.limb([0, 0, 0], [0, -24, 0], 6, 4.5, '#26334c', { n: 8 }));
    const calf = s.make('gaiter', (k) => {
      k.limb([0, 1, 0], [0, -24, 0], 4.4, 3.7, '#23273d', { n: 8 });
      k.limb([0, -7, 0], [0, -24, 0], 5.2, 4.2, '#362e36', { n: 8 });
      k.limb([0, -7, 0], [0, -10, 0], 5.3, 5, '#5d4940', { n: 8 });
    });
    const shoe = s.make('walking boot', (k) => {
      k.box(16, 7.6, 9, '#292635', { at: [3.2, 0.55, 0], r: 2 });
      k.box(16.3, 1.5, 9.2, '#141627', { at: [3.2, -3.75, 0], r: 0.5 });
    });
    shoe.name = 'walking boot';
    const arm = s.make(
      'parka sleeve' + swatch,
      (k) => {
        k.limb([0, 0, 0], [0, -18, 0], 5.7, 5.1, shade(coat, -0.07), { n: 9 });
        k.limb([0, -17, 0], [3, -35, 0], 5.2, 4.6, coat, { n: 9 });
        k.limb([2, -30, 0], [3, -33, 0], 5.2, 5, trim, { n: 9 });
        k.ball(4, 5.5, 4, '#281f29', { at: [3, -36, 0], n: 9 });
      },
      0,
      33,
      side * 15,
    );
    const bag = baggage && side > 0 ? s.make('carry-on', (k) => luggage(k, 1), 4, -65, -4.8) : null;
    if (bag) arm.add(bag);
    suit.add(arm);
    root.add(thigh, calf, shoe);
    return { side, thigh, calf, shoe, arm, bag };
  });
  const stride = (resident ? 54 : 60) + (index % 3) * 3;
  const offset = index * 0.317 + z * 0.071;
  path.snow?.line(x,z,speed,size,stride,offset,5.6);
  s.tick(({ t }) => {
    const phase = offset + (t * speed) / size / stride;
    const a = phase * 2 * PI;
    const pelvis = 48.1 - (resident ? 1.06 : 1.85) * cos(2 * a - 0.38);
    root.position.set(x + vx * t, 0, z + vz * t);
    suit.position.set(0, pelvis, 0.8 * sin(a));
    suit.rotation.set(0.025 * sin(a), 0.09 * cos(a), (resident ? -.034 : -.1) + 0.02 * sin(2 * a));
    face.rotation.y = 0.11 * sin(0.87 * t + index);
    scarfTail.rotation.z = -0.68 + 0.2 * sin(a - 1);
    for (const { side, thigh, calf, shoe, arm, bag } of legs) {
      const p = footfall(phase + (side < 0 ? 0.5 : 0), stride);
      const ankle = p.lift + 4.5;
      const down = pelvis - ankle;
      const reach = Math.min(48, Math.hypot(p.x, down));
      const half = Math.acos(reach / 48);
      const angle = Math.atan2(p.x, down);
      thigh.position.set(0, pelvis, side * 5.6);
      thigh.rotation.z = angle + half;
      calf.position.set(24 * sin(angle + half), pelvis - 24 * cos(angle + half), side * 5.6);
      calf.rotation.z = angle - half;
      shoe.position.set(p.x, ankle, side * 5.6);
      shoe.rotation.z = p.pitch;
      arm.rotation.set(-side * (bag ? 0.22 : 0.086), 0, (bag ? 0.055 : -0.01) - side * (bag ? 0.073 : 0.33) * cos(a - 0.22));
      if (bag) {
        bag.rotation.set(.22, 0, .1 - arm.rotation.z);
        // The suitcase pivots about the handle inside the mitten.
        bag.position.set(0,-29.4,0).applyEuler(bag.rotation);
        bag.position.x += 3;
        bag.position.y -= 37;
      }
    }
  });
  return root;
}
