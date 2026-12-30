import type { V3 } from './toon.ts';
import { dice } from './toon.ts';
import { Structure } from './structure.ts';

const { PI, cos, sin } = Math;
export const sea = -148;
const stone = '#d7d2c2',
  ivory = '#fff4da',
  shadow = '#345076',
  slate = '#48678c',
  brass = '#d59b44',
  iron = '#1c3054',
  oxide = '#cf5639';
/** A pair of inhabited arches. Each public garden spans the gap between
 * the two rails. A tram passes through the lowest floor. */
function gardens(b: Structure, x: number, z: number, scale: number, frozen: boolean) {
  const pt = (u: number, y: number, d = 0): V3 => [x + u * scale, sea + y * scale, z + d * scale];
  const foot = 185;
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      const limb = (u: number) => pt(side * (74 + 111 * (1 - u) ** 5 - 39 * u ** 11), u * 829 + 11, depth * 48);
      for (let i = 0; i < 18; i++) {
        const u = limb(i / 18),
          v = limb((i + 1) / 18);
        b.beam(u, v, 31 * scale, 35 * scale, '#dcdfde', 1.06);
        b.pipe(
          [u[0] - side * 15 * scale, u[1], u[2] + depth * 14 * scale],
          [v[0] - side * 15 * scale, v[1], v[2] + depth * 14 * scale],
          6.5 * scale,
          slate,
        );
        b.pipe(
          [u[0] + side * 6 * scale, u[1], u[2] + depth * 19 * scale],
          [v[0] + side * 6 * scale, v[1], v[2] + depth * 19 * scale],
          2.5 * scale,
          brass,
        );
      }
    }
    b.pipe(pt(side * 27, 808), pt(side * 28, 945), 5 * scale, slate);
    b.pipe(pt(side * 28, 945), pt(side * 28, 960), 5 * scale, '#ff5a37', 2.65);
  }
  b.box(x, sea + 43 * scale, z, 2 * foot * scale, 72 * scale, 212 * scale, stone);
  const d = dice(75);
  // Atrium behind the track. The lift shafts are visible between the public terraces.
  for (const dx of [-1, 1]) {
    b.pipe(pt(76 * dx, 156, -38), pt(76 * dx, 742, -38), 12 * scale, '#344864');
    b.pipe(pt(79 * dx, 183, -29), pt(79 * dx, 734, -29), 6 * scale, '#7390a3');
    b.box(x + dx * 78 * scale, sea + (dx < 0 ? 395 : 605) * scale, z - 21 * scale, 29 * scale, 56 * scale, 34 * scale, '#d78a39');
  }
  for (const level of [94, 174, 336, 536, 688, 765]) {
    const r = level === 94 ? 131 : level > 730 ? 61 : 91;
    for (const off of [-26, 0, 7]) {
      b.box(x, sea + (level + off) * scale, z, 2 * r * scale, (off === -26 ? 40 : 8) * scale, 122 * scale, off === -26 ? '#246880' : stone);
    }
    for (let i = 0; i < 14; i++) {
      const a = x + (i / 7 - 0.98) * r * scale;
      b.box(a, sea + (level - 26) * scale, z + 63 * scale, 3 * scale, 39 * scale, 7 * scale, brass);
      if (level > 180 && level < 720) {
        const height = 18 + d() * 32;
        b.pipe([a, sea + level * scale, z + 37 * scale], [a, sea + (level + height * 0.72) * scale, z + 37 * scale], 3.2 * scale, shadow);
        for (let j = 0; j < 3; j++) {
          const x = a + (d() - 0.5) * scale * 18;
          b.pipe(
            [x, sea + (level + height * 0.43) * scale, z + 37 * scale],
            [x, sea + (level + height * (0.69 + d() * 0.53)) * scale, z + 37 * scale],
            (6 + d() * 9) * scale,
            frozen ? '#8fa6c7' : ['#1f5749', '#59a05e', '#86a34e'][j]!,
          );
        }
      }
    }
  }
}

export function marina(b: Structure, winter: boolean) {
  const d = dice(2189);
  const cap = winter ? '#ddedff' : ivory;
  const y = sea;
  for (const side of [-1, 1]) {
    const z = side === -1 ? -4730 : -4190;
    b.box(side * 3210, y - 18, z, 4030, 88, 1867, slate);
    b.box(side * 3210, y + 26, z, 4030, 5, 1867, cap);
    for (let i = 0; i < 76; i++) {
      const x = side * (1387 + d() * 3320);
      const u = z - d() * 1090 + 325;
      const h = (37 + d() ** 2 * 189) * (1 + Math.abs(x) / 8120);
      const w = 52 + d() * 132;
      b.box(x, y + 27 + h / 2, u, w, h, 135, i % 3 ? stone : '#9098a6');
      b.box(x, y + 32 + h, u, w + 8, 9, 148, cap);
      b.box(x, y + 42 + h, u + 31, w * 0.36, 27, 47, slate);
      for (let row = 0; row < h / 32; row++) {
        const v = y + 37 + row * 31;
        b.box(x, v, u + 68, w - 11, 16, 2, shadow);
        for (let j = 0; j < 4; j++) b.box(x + (j - 1.5) * w * 0.21, v, u + 70, 3, 17, 2, cap);
        if (d() > 0.71 && !winter) b.box(x + w * 0.23, v, u + 71, w * 0.13, 12, 3, '#ffc570', 1.6);
      }
    }
    // Sea wall with running lights and breakwater towers.
    b.box(side * 1210, y - 4, z - 410, 1920, 33, 78, slate);
    b.box(side * 1210, y + 13, z - 410, 1920, 3, 81, cap);
    for (let j = 0; j < 19; j++) {
      const x = side * (348 + j * 97);
      b.box(x, y + 28, z - 412, 6, 28, 6, shadow);
      b.box(x, y + 42, z - 412, 10, 6, 10, '#ffe3aa', 1.87);
    }
    const x = side * 273;
    for (const [h0, h1, r, col] of [
      [13, 35, 26, slate],
      [35, 96, 16, cap],
      [96, 107, 22, shadow],
      [107, 126, 13, cap],
      [126, 133, 19, brass],
    ] as const)
      b.pipe([x, y + h0, z - 410], [x, y + h1, z - 410], r, col);
    b.box(x, y + 138, z - 410, 10, 8, 10, '#ff6e3c', 3.3);
  }
  gardens(b, -2100, -4860, 1, winter);
  gardens(b, -1600, -5210, 0.73, winter);
  quays(b, winter);
  for (let i = 0; i < 5; i++) hangar(b, i, winter);
  for (let i = 0; i < 4; i++) crane(b, i, winter);
}

function hangar(b: Structure, i: number, winter: boolean) {
  const x = 1510 + 428 * i,
    z = -3742;
  const cap = winter ? '#cad9f0' : '#ffe9bd',
    wall = '#436091',
    glass = '#172d4a';
  const front = z + 330;
  const lamp = winter ? '#3c5682' : '#ffcf78';
  const y = sea;
  b.box(x, y + 85, z, 396, 118, 646, wall);
  // Sliding doors in a steel frame, a lit transom and the curved gable.
  for (let j = -6; j <= 6; j++) {
    const dx = j * 30,
      u = x + dx;
    const rise = 82 * Math.sqrt(1 - (dx / 211) ** 2);
    b.box(u, y + 140 + rise / 2, front - 14, 30, rise, 19, glass);
    b.box(u, y + 136 + rise / 2, front, 3, rise, 4, slate);
    b.box(u, y + 71, front, 29, 88, 8, Math.abs(j) === 6 ? stone : j % 2 ? '#284879' : '#203d6c');
    b.box(u, y + 124, front + 1, 26, 21, 4, lamp, winter ? 0.7 : 1.1);
    b.box(u, y + 127, front + 5, 2, 25, 3, wall);
    if (Math.abs(j) < 6) {
      b.box(u, y + 68, front + 5, 22, 9, 4, glass);
      b.box(u, y + 63, front + 6, 24, 2, 3, slate);
      if (j % 3 === 1) b.box(u, y + 67, front + 8, 11, 6, 2, lamp);
    }
    if (Math.abs(j) < 4) {
      b.box(u, y + 161, front - 4, 26, 12, 3, i % 2 ? lamp : '#7286a9');
      b.box(u, y + 177, front - 4, 26, 12, 3, i % 2 ? '#496b97' : slate);
    }
  }
  for (const dy of [106, 140, 148]) b.box(x, y + dy, front + 6, 395, 6, 12, dy === 140 ? stone : iron);
  for (const dy of [45, 87, 94]) b.box(x, y + dy, front + 5, 345, 2, 3, dy === 45 ? slate : iron);
  // Hull numbers in white strokes on a cobalt panel above the bay.
  b.box(x, y + 169, front + 4, 69, 40, 9, '#204273');
  for (const dx of [-14, 14]) {
    const segments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg'];
    const digits = segments[dx < 0 ? 0 : i + 1]!;
    for (const [idx, code] of [...'abcdefg'].entries()) {
      if (!digits.includes(code)) continue;
      const a = [0, 9, 9, 0, -9, -9, 0][idx]!,
        dy = [13, 7, -7, -13, -7, 7, 0][idx]!;
      b.box(x + dx + a, y + 169 + dy, front + 10, a === 0 ? 20 : 5, a === 0 ? 5 : 13, 4, cap);
    }
  }
  const curve = (j: number, offset: number): V3 => [x - 210 * cos((j * PI) / 22), y + 140 + 84 * sin((j * PI) / 22), z + offset];
  for (let j = 0; j < 22; j++) {
    b.beam(curve(j, 0), curve(j + 1, 0), 11, 672, winter ? '#8ba9d7' : j % 3 ? '#235898' : '#275e9e');
    for (const q of [342, 317, 214, 110, 6, -98, -202, -310]) {
      b.pipe(curve(j, q), curve(j + 1, q), q === 342 ? 7.8 : 6, q === 342 ? cap : winter ? '#b7d6ea' : '#5786b6');
    }
  }
  for (const dx of [-1, 1]) {
    const u = x + dx * 201;
    b.box(u, y + 104, z, 8, 22, 630, iron);
    for (let j = 0; j < 12; j++) {
      const v = z + 311 - j * 55;
      b.box(u, y + 85, v, 12, 117, 8, stone);
      b.box(u + dx * 3, y + 107, v - 29, 3, 13, 38, lamp, winter ? 0.7 : 0.88);
      b.box(u + dx * 4, y + 50, v - 27, 4, 4, 50, shadow);
      if (winter) b.pipe([u + dx * 9, y + 138, v], [u + dx * 9, y + 113 - (j % 4) * 7, v], 2.1, cap);
    }
    b.box(u, y + 87, front + 3, 10, 117, 18, cap);
    b.box(u, y + 81, front + 14, 5, 96, 5, oxide);
    for (const off of [-35, -19, 19, 35]) {
      b.box(u + off, y + 34, front + 27, 5, 17, 5, brass);
    }
  }
}

function crane(b: Structure, i: number, winter: boolean) {
  const x = 1610 + i * 674,
    z = -4310 - 135 * (i % 2);
  const d = dice(624 + i);
  const white = winter ? '#cadaed' : '#f1e5cd';
  const p = (u: number, h: number, depth = 0): V3 => [x + u, sea + h, z + depth];
  const top = 434 + (i % 2) * 38;
  for (const side of [-1, 1]) {
    const v = side * 34;
    // A portal frame rides on two sets of wheels, braced in depth and across.
    for (const a of [-1, 1]) {
      const foot = a * 141;
      const peak = a * 88;
      b.beam(p(foot, 47, v * 2.1), p(peak, top, v), 21, 22, white);
      b.beam(p(foot, 63, v * 2.1), p(peak, 193, v), 8, 13, slate);
      b.beam(p(peak, top, v), p(peak, top + 139, v), 11, 13, white);
      b.beam(p(peak, top + 139, v), p(-528, top + 19, v), 5, 4, stone);
      b.beam(p(peak, top + 139, v), p(311, top + 19, v), 5, 4, stone);
      b.pipe(p(peak, top + 139, v), p(-341, top + 12, v), 1.55, stone);
      b.pipe(p(peak, top + 139, v), p(218, top + 16, v), 2.15, stone);
      b.box(...p(foot, 44, v * 2.1), 50, 28, 44, oxide);
      b.box(...p(peak, top + 137, v), 22, 5, 17, oxide);
      if (!winter) b.box(...p(peak, top + 144, v), 7, 10, 7, '#ff7541', 2.36);
      b.beam(p(a * 126, 196, v), p(-peak, top - 8, v), 11, 12, white);
      for (let j = 0; j < 13; j++) b.box(...p(peak, top + 13 + j * 10, v + 7), 11, 2, 2, slate);
    }
    b.box(...p(-109, top, v), 848, 18, 15, white);
    b.box(...p(-109, top + 24, v), 847, 6, 10, slate);
    b.box(...p(-109, top - 13, v), 848, 6, 10, oxide);
    for (let j = 0; j < 31; j++)
      b.beam(p(-529 + j * 27, top + (j % 2) * 23, v), p(-529 + (j + 1) * 27, top + (1 - (j % 2)) * 23, v), 4, 4, white);
    if (winter)
      for (let j = 0; j < 52; j++) {
        const u = d() * 818 - 504;
        b.pipe(p(u, top - 8, v), p(u, top - 26 - d() ** 2 * 62, v), 1.9, '#a8cce1');
      }
  }
  b.box(...p(198, top + 53), 125, 58, 97, oxide);
  b.box(...p(198, top + 64), 126, 13, 102, iron);
  b.box(...p(198, top + 85), 135, 6, 105, white);
  for (const u of [146, 171, 196, 221, 246]) b.box(...p(u, top + 62, 52), 4, 17, 3, stone);
  const carriage = -488 + (i % 3) * 134;
  const h = top - 177 - (i % 3) * 55;
  b.box(...p(carriage, top - 14, 3), 76, 38, 84, brass);
  b.box(...p(carriage, top - 17, 43), 48, 14, 6, iron);
  for (const u of [-26, -16, 16, 26]) b.pipe(p(carriage + u, top - 16), p(carriage + u * 0.63, h + 12), 1.8, iron);
  b.box(...p(carriage, h + 6), 70, 19, 42, brass);
  b.box(...p(carriage, h - 6), 75, 6, 44, iron);
  if (i === 0 && !winter) container(b, ...p(carriage, h - 26), oxide);
}

function container(b: Structure, x: number, y: number, z: number, c: string) {
  b.box(x, y, z, 81, 33, 37, c);
  b.box(x, y + 17, z, 82, 3, 38, c, 1.39);
  for (const dx of [-36, -26, -16, -6, 4, 14, 24, 34]) b.box(x + dx, y, z + 19, 3, 27, 2, c, 0.5);
  b.box(x - 40, y, z, 3, 33, 3, stone);
  b.box(x + 21, y + 6, z + 21, 18, 8, 2, ivory);
}

function quays(b: Structure, winter: boolean) {
  const top = winter ? '#abcaee' : '#cdc6b1',
    y = sea;
  const d = dice(5271);
  const colors = ['#cfa25e', '#37659b', '#b64928', '#5e948d', '#9b4938', '#e5d5be'];
  for (const side of [1, -1]) {
    const z = side === 1 ? -3256 : -3796;
    // Panels, rubber fenders and cross-braced pilings continue round the point.
    b.box(side * 2476, y + 10, z + 3, 2560, 28, 14, iron);
    b.box(side * 2476, y + 25, z + 7, 2560, 7, 19, top);
    b.box(side * 1195, y + 14, z - 590, 12, 22, 1180, iron);
    b.box(side * 1195, y + 25, z - 590, 18, 7, 1180, top);
    for (let i = 0; i < 57; i++) {
      const x = side * (1204 + i * 45);
      b.box(x, y + 11, z + 13, 9, 34, 13, slate);
      b.box(x, y + 29, z + 11, 12, 4, 15, brass);
      b.beam([x, y - 1, z + 12], [x + side * 42, y + 21, z + 12], 4, 6, shadow);
      if (i % 3 === 1) {
        b.pipe([x, y + 28, z], [x, y + 41, z], 5, iron);
        b.box(x, y + 41, z, 15, 3, 9, brass);
      }
      if (i % 4 === 0) {
        b.box(x, y + 55, z - 11, 3.2, 54, 3.2, shadow);
        b.box(x, y + 81, z - 11, 12, 5, 6, winter ? slate : '#ffce80', winter ? 1 : 2.31);
      }
      if (winter) {
        for (let n = 0; n < 6; n++) {
          const u = x + side * d() * 43;
          const h = 5 + d() * 21;
          b.pipe([u, y + 26, z + 17], [u, y + 26 - h, z + 17], 2 + d(), '#a4c4e6');
        }
      }
    }
    for (let i = 0; i < 27; i++) {
      const u = z - i * 44;
      b.box(side * 1187, y + 10, u, 9, 27, 8, slate);
      if (i % 3 === 0) b.box(side * 1199, y + 37, u, 7, 22, 7, brass);
    }
    for (let i = 0; i < 21; i++) {
      const x = side * (1270 + i * 109);
      for (let j = 0; j < 2; j++) {
        if (d() < 0.47) continue;
        const rows = d() > 0.74 ? 2 : 1;
        for (let k = 0; k < rows; k++) {
          container(b, x, y + 46 + k * 36, z - 49 - j * 42, colors[Math.floor(d() * colors.length)]!);
          if (winter) b.box(x, y + 65 + k * 36, z - 49 - j * 42, 85, 6, 41, top);
        }
      }
    }
    // Short warehouses between the towers and a fringe of cypresses.
    if (side === -1)
      for (let i = 0; i < 9; i++) {
        const x = -1290 - i * 172;
        const h = 45 + d() * 49;
        b.box(x, y + 28 + h / 2, z - 233, 146, h, 133, stone);
        b.box(x, y + 28 + h, z - 232, 154, 8, 142, top);
        b.box(x, y + 16 + h, z - 166, 139, 11, 6, iron);
        for (const dx of [-58, -27, 4, 35]) {
          b.box(x + dx, y + 46, z - 163, 24, 36, 6, slate);
          b.box(x + dx, y + 56, z - 159, 18, 7, 4, winter ? shadow : '#ffc57a');
        }
        for (let j = 0; j < 6; j++) {
          const u = x + 52 + d() * 19;
          const v = z - 132 - d() * 31;
          const height = 32 + d() * 63;
          b.pipe([u, y + 25, v], [u, y + 32 + height, v], 5 + d() * 8, winter ? '#9dbbce' : ['#549655', '#356344', '#6c9046'][j % 3]!);
        }
      }
  }
  // Port control, cantilevered glass operations floor and harbour radar.
  const x = 1278,
    z = -4006;
  b.box(x, sea + 102, z, 69, 169, 106, stone);
  b.box(x, sea + 116, z + 51, 26, 148, 12, shadow);
  for (let j = 0; j < 8; j++) b.box(x, sea + 44 + j * 19, z + 58, 36, 4, 6, slate);
  b.box(x, sea + 196, z, 112, 18, 124, iron);
  b.box(x, sea + 226, z, 116, 42, 128, '#24618e');
  b.box(x, sea + 251, z, 136, 8, 134, top);
  for (let j = 0; j < 7; j++) b.box(x - 56 + 19 * j, sea + 227, z + 65, 3, 43, 5, stone);
  b.box(x, sea + 259, z, 68, 17, 86, stone);
  b.pipe([x, sea + 264, z], [x, sea + 352, z], 3.7, stone);
  b.box(x, sea + 307, z, 59, 5, 6, slate);
  b.box(x, sea + 344, z, 22, 5, 14, oxide);
  if (!winter) b.box(x, sea + 356, z, 7, 8, 8, '#ff6734', 1.8);
}
