import * as THREE from 'three';
import { NOISE } from './heavens.ts';
import { Structure, type Atmosphere } from './structure.ts';
import { dice, glowSprite, type V3 } from './toon.ts';

const { sin, cos, PI, abs } = Math;
const brass = '#af662e',
  bronze = '#673433',
  rim = '#ffc05b',
  iron = '#332131',
  plate = '#502638';
const embers: Atmosphere = { haze: '#85364a', start: 2210, end: 9640, light: [0.52, 0.43, 0.38] };
const glint = (root: THREE.Group, color: string, intensity: number, size: number, x: number, y: number, z: number) => {
  const star = glowSprite(color, size, intensity);
  star.material.fog = false;
  star.position.set(x, y, z);
  root.add(star);
  return star;
};

/** Vents feed the central furnace and the spillway descends through three
 * levels of trusswork. These towers sit beyond the control-room balconies. */
export function smelter(root: THREE.Group, time: THREE.Uniform<number>) {
  const b = new Structure(),
    d = dice(191);
  const stone = '#261a36',
    edge = '#47304d',
    city = '#120f28',
    warm = '#ed793b';
  function tower(x: number, z: number, h: number, w: number, stack = false) {
    const base = -390;
    b.box(x, (h + base) / 2, z, w, h - base, w, stone);
    b.box(x, h - 14, z, w + 9, 28, w + 9, edge);
    for (const sign of [-1, 1]) {
      b.box(x + sign * w * 0.37, (h + base) / 2, z + w * 0.51, w * 0.112, h - base, w * 0.179, edge);
      b.box(x + sign * w * 0.37, h - 58, z + w * 0.61, w * 0.04, 87, 2, stack ? rim : bronze, stack ? 2.5 : 0.7);
    }
    if (stack) {
      b.pipe([x, h - 5, z], [x, h + 153, z], w * 0.31, city);
      for (const l of [54, 132, 149]) b.pipe([x, h + l, z], [x, h + l + 4, z], w * 0.342, l === 132 ? rim : bronze, l === 132 ? 2.2 : 1);
      b.pipe([x, h + 150, z], [x, h + 158, z], w * 0.297, '#ff6825', 3.8);
      glint(root, '#fb3f13', 0.73, 354, x, h + 161, z);
    }
    for (let y = -190; y < h - 112; y += 84) {
      b.box(x, y, z, w * 1.04, 9, w * 1.1, iron);
      for (let i = 0; i < 6; i++) {
        if (d() < 0.27) continue;
        b.box(x + (i - 2.5) * w * 0.096, y + 26, z + w * 0.502, w * 0.053, 27, 3, warm, 0.22 + d() ** 3 * 3.8);
      }
    }
  }
  for (let i = 0; i < 64; i++) tower((i / 63 - 0.5) * 14300, -1070 - d() * 1780, 230 + d() ** 2 * 720, 156 + d() * 227);
  for (const sign of [-1, 1])
    for (let j = 0; j < 6; j++) {
      tower(445 + sign * (270 + j * 160), +284 - j * 102, 730 - j * 77 + d() * 280, 116 + d() * 88, j % 2 === 1);
    }
  // A stack of open arches over the stream. Pin lights run along the railings.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = 445 + sign * (94 + i * 32),
        h = 795 - i * 32;
      b.box(x, (h - 80) / 2, 429 - i * 15, 28, h + 230, 330, city);
      b.box(x, 273, 611 - i * 15, 9, h - 304, 20, brass);
      b.beam([x, h - 118, 604 - i * 15], [445, 760 + i * 16, 604 - i * 15], 19, 14, edge);
      b.beam([x, h - 125, 614 - i * 15], [445, 751 + i * 16, 614 - i * 15], 4, 8, rim, 1.5);
    }
    for (let j = 0; j < 6; j++) {
      const z = 520 + j * 102;
      b.box(445 + sign * (258 + j * 36), -165, z, 309, 639 - j * 71, 205, city);
    }
  }
  b.box(445, 403, 307, 196, 674, 58, iron);
  for (let i = -5; i <= 5; i++) {
    const height = 465 - abs(i) * 53;
    b.box(445 + i * 16, 179 + height * 0.5, 342, 12, height, 5, '#ff7a18', 4.3);
    b.box(445 + i * 16, 227, 346, 8, 111, 6, '#ffdb74', 4.8);
  }
  const bridge = (x0: number, x1: number, z: number, y: number) => {
    b.box((x0 + x1) / 2, y, z, x1 - x0, 22, 108, city);
    for (let i = x0; i + 77 < x1; i += 81) {
      b.beam([i, y - 89, z], [i + 82, y, z], 12, 16, stone);
      b.beam([i, y, z], [i + 82, y - 89, z], 12, 16, stone);
      b.box(i, y + 26, z + 44, 5, 56, 7, iron);
      b.box(i, y + 56, z + 44, 5, 5, 7, rim, 2.8);
    }
    for (let i = x0 + 35; i < x1; i += 393) b.box(i, (y - 420) / 2, z, 51, y + 420, 81, city);
    b.box((x0 + x1) / 2, y - 89, z, x1 - x0, 9, 47, stone);
    b.box((x0 + x1) / 2, y + 40, z + 48, x1 - x0, 4, 4, bronze);
  };
  bridge(-5400, 317, 710, 185);
  bridge(-3800, 3670, 1205, -36);
  bridge(621, 5310, 812, 347);
  root.add(b.build(null, 'Nightforge • spillway', embers));
  const geo = new THREE.PlaneGeometry(1, 1, 16, 86);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i),
      u = 0.5 - p.getY(i);
    p.setXYZ(i, 445 + s * (142 + 88 * u), 208 - 618 * u, 379 + 535 * Math.sqrt(u) + sin(s * 41) * 3);
  }
  const flow = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { time },
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float time;varying vec2 v;
      ${NOISE}
      void main(){
        float h=fbm(vec3(v.x*17.,v.y*3.+time*2.,.31*time));
        float k=smoothstep(.14,.75,h);
        vec3 c=mix(vec3(1.36,.052,.003),vec3(5.48,2.38,.45),k*k);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  root.add(flow);
  glint(root, '#ff730c', 1.2, 861, 445, 168, 780);
}

/** Spindles, turning flywheels, pins and a functioning music box above
 * the folded fabric of the Sewing Box. */
export function musicBox(root: THREE.Group) {
  const air: Atmosphere = { ...embers, haze: '#763030', end: 7790 };
  const plinth = new Structure();
  const wheels: THREE.Group[] = [];
  const d = dice(38);
  for (let j = 0; j < 8; j++) {
    const x = (j - 3.8) * 1006;
    plinth.box(x, 164, -824, 1032, 1700, 128, iron);
    for (let i = -5; i <= 5; i++) {
      const h = d() * 530 + 483;
      plinth.box(x + i * 90, h / 2 - 130, -477, 78, h + 270, 189, plate);
      plinth.box(x + i * 90, h / 2 - 73, -372, 52, h, 48, bronze);
      for (let k = 0; k < 4; k++) plinth.pipe([x + i * 90 - 21 + 14 * k, -26, -343], [x + i * 90 - 21 + 14 * k, h - 67, -343], 3, brass);
      plinth.box(x + i * 90, h - 44, -348, 68, 49, 53, brass);
    }
    plinth.box(x, 17, 49, 1048, 310, 420, bronze);
    for (const y of [-78, 92, 149]) plinth.box(x, y, 268, 1049, 22, 28, brass);
    plinth.pipe([x - 500, 380, -166], [x + 503, 380, -166], 122, bronze);
    for (let i = 0; i < 36; i++) {
      const ax = x - 500 + i * 28;
      plinth.box(ax, 311, -15, 21, 244, 53, brass);
      plinth.box(ax, 439, 18, 14, 63, 38, rim, 1.24);
      plinth.pipe([ax, 331, 11], [ax, 331, 32], 7, iron);
    }
  }
  for (let i = 0; i < 10; i++) {
    const wheel = new Structure();
    const size = i % 2 === 0 ? 320 : 193;
    const teeth = i % 2 === 0 ? 44 : 26;
    for (let j = 0; j < teeth; j++) {
      const theta = (2 * PI * j) / teeth;
      const at = (r: number, angle: number, z = 0): V3 => [cos(angle) * r, sin(angle) * r, z];
      for (const [r, z, w, col] of [
        [1, 0, 62, bronze],
        [0.973, 49, 15, brass],
        [0.899, 49, 13, rim],
        [0.44, 34, 28, brass],
      ] as const) {
        wheel.beam(at(size * r, theta, z), at(size * r, theta + (2 * PI) / teeth, z), w, z ? 17 : 93, col);
      }
      wheel.beam(at(size + 11, theta), at(size + 62, theta), 25, 84, brass);
      if ((j & 3) === 0) wheel.beam(at(22, theta), at(size - 16, theta), 37, 68, brass);
    }
    wheel.pipe([0, 0, -125], [0, 0, 75], 87, iron);
    wheel.pipe([0, 0, 55], [0, 0, 91], 49, rim);
    const pivot = wheel.build(null, 'Clockwork', air);
    pivot.position.set(-2810 + i * 583, (i % 2 === 0 ? 374 : 291) + sin(i * 2) * 112, 441);
    wheels.push(pivot);
    root.add(pivot);
  }
  root.add(plinth.build(null, 'The Sewing Box • music comb', air));
  glint(root, '#ffad50', 0.86, 2209, 1030, 721, 836);
  return (t: number) =>
    wheels.forEach((p, i) => {
      p.rotation.z = (i % 2 === 0 ? 0.09 : (-0.09 * 44) / 26) * t + 0.064 * (i % 2);
    });
}

/** Rusting cantilevers, ruptured cables and pressure doors in the unlit
 * remains of the Penelope. Jupiter is visible through the missing panels. */
export function breach(root: THREE.Group) {
  const b = new Structure(),
    d = dice(844);
  const hull = '#334262',
    edge = '#1d243c',
    light = '#91ceff',
    rust = '#85413c',
    gold = '#d99251';
  for (const sign of [-1, 1]) {
    const x = sign * 2390;
    b.box(x, 648, -55, 3456, 1298, 310, edge);
    b.box(x, 138, 348, 3749, 71, 1101, hull);
    b.box(x, 56, 814, 4140, 78, 173, edge);
    for (let i = 0; i < 18; i++) {
      const cx = sign * (686 + 194 * i);
      b.box(cx, 491, 188, 163, 837, 139, hull);
      b.box(cx, 184 + d() * 807, 255, 166, d() * 63 + 9, 19, edge);
      b.box(cx - 73, 376, 261, 12, 465, 18, rust);
      b.box(cx, 520 + d() * 123, 295, 113, 12, 61, i % 6 === 2 ? light : edge, 1.23);
      if (i % 4 === 2) {
        b.beam([cx + sign * 331, 726, 202], [cx, 139, 916], 62, 89, edge);
        b.box(cx, 342, 321, 202, 304, 106, '#050d16');
        b.box(cx, 448, 382, 68, 22, 14, '#58ffe2', 2.12);
        glint(root, '#4affdc', 0.49, 271, cx, 442, 392);
      }
      for (let j = 0; j < 7; j++) {
        b.box(cx + (d() - 0.5) * 155, 377 + d() * 520, 295, d() * 72 + 17, 6, 36, edge);
      }
      b.box(cx, 231, 861, 9, 143, 9, gold);
      b.box(cx + sign * 89, 301, 861, 205, 9, 9, gold);
      b.beam([cx, 14, 817], [cx + sign * 193, 149, 817], 18, 73, rust);
    }
    for (let i = 0; i < 13; i++) {
      const z = d() * 1200;
      const y = 648 + i * 15;
      const reach = 471 + d() * 1732;
      const x0 = sign * (d() * 1126 + 634);
      b.bend(
        [
          [x0, y, z],
          [x0 * 0.7, y - 136, z + 34],
          [x0 * 0.42, y - reach * 0.39, z + 52],
          [-x0 * 0.56, y - 269, z - 68],
          [-x0, y, z + 51],
        ],
        d() * 9 + 4,
        i % 4 ? edge : '#0a1012',
      );
    }
    b.beam([0, 424, -633], [sign * 170, 191, -625], 30, 52, hull);
    for (let i = 0; i < 4; i++) b.box(sign * 375, 276 + i * 44, -653, 750, 19, 141, hull);
    b.box(sign * 427, 489, -654, 12, 326, 15, hull);
    b.box(sign * 427, 664, -654, 15, 19, 15, '#ff4023', 2.1);
  }
  root.add(b.build(null, 'Penelope • pressure deck', { haze: '#172445', start: 1530, end: 8329, light: [0.4, 0.44, -0.65] }));
}

/** A frozen port fades behind the loading cranes. */
export function harbor(root: THREE.Group) {
  const b = new Structure(),
    d = dice(55);
  for (let i = 0; i < 161; i++) {
    const x = (i / 160 - 0.5) * 19600;
    const tall = 377 + 883 * d() ** 3;
    const z = -1707 * d();
    const w = 50 + d() * 195;
    b.box(x, tall * 0.5 - 93, z, w, tall, w, '#415883');
    b.box(x, tall - 72, z, w + 16, 22, w + 18, '#aac1ee');
    if (i % 4 === 0) {
      b.pipe([x, 0, z], [x, tall + 96, z], 8, '#5f739a');
      b.pipe([x, tall + 92, z], [x, tall + 117, z], 6, rim, 1.67);
    }
    for (let j = 0; j < 13; j++) {
      const y = 188 + d() * (tall - 345);
      b.box(x, y, z + w * 0.507, w * (0.23 + d() * 0.54), 6, 6, d() < 0.15 ? rim : '#16274e', 1.26);
    }
    if (i % 9) continue;
    const width = 527 + d() * 262;
    const bottom = 228 + d() * 267;
    b.box(x, bottom * 0.5, 576, 47, bottom, 51, '#141a42');
    b.box(x, bottom + 8, 592, width, 23, 41, '#755376');
    b.beam([x, bottom + 170, 598], [x - width * 0.47, bottom, 598], 6, 8, '#253465');
    b.beam([x, bottom + 170, 598], [x + width * 0.5, bottom, 598], 6, 8, '#253465');
    b.pipe([x, bottom, 592], [x, bottom + 170, 592], 14, '#5e6079');
    b.pipe([x - width * 0.42, bottom, 588], [x - width * 0.42, bottom - 112, 588], 3, '#16274e');
  }
  root.add(b.build(null, 'Frozen freight towers', { haze: '#f5aa9e', start: 2380, end: 9470, light: [-0.43, 0.32, -0.68] }));
}
