import { cable, gleam, haze, lamp, shaft } from './scenery.ts';
import type { FilmSet } from './stages.ts';
import type { Figure3 } from './people.ts';
import { dice, type V3 } from './toon.ts';

const { cos, sin, PI, max } = Math;

/** A live cable arcs at the same moments as the impacts on the ship's alarm track. */
function short(s: FilmSet, from: V3, strikes: number[], seed: number) {
  const [x, y, z] = from;
  const d = dice(seed);
  const arc = s.flare('#ffca7a', 23, x, y, z);
  const embers = Array.from({ length: 22 }, (_, i) => {
    const bit = s.glow(i % 3 ? '#ffad48' : '#ffe5ad', 1.2 + d() * 2.3, 1.8, x, y, z);
    const speed = 18 + d() * 78,
      a = d() * 2 * PI;
    return { bit, vx: cos(a) * speed, vy: d() * 44, vz: sin(a) * speed, lag: d() * 0.16 };
  });
  s.tick(({ t }) => {
    const age = t - (strikes.findLast((q) => q <= t) ?? -10);
    arc(age < 0.17 ? 0.63 + 0.23 * cos(age * 44) : 0);
    for (const { bit, vx, vy, vz, lag } of embers) {
      const u = age - lag;
      const h = y + vy * u - 182 * u * u;
      bit.visible = u > 0 && u < 1.12 && h > 1;
      if (bit.visible) {
        bit.position.set(x + vx * u, h, z + vz * u);
        bit.material.opacity = 1.7 * max(0, 1 - u * u);
      }
    }
  });
}

/** On the second call the daylight circuit is dead and the after frame has come away.
 * The exterior apertures and Maro's screen remain in exactly their first-call positions. */
export function stricken(s: FilmSet, ceiling: number, officer: Figure3, engineer: Figure3) {
  s.light('#ff956a', 1.13, '#865a84', '#34152c', 0.64, [0.81, 0.74, 0.32], { rim: '#ff745b', shade: '#190d34', warm: '#ff6848', reach: 324 });
  s.make('Torn bridge girders', (k) => {
    k.limb([-214, ceiling, 102], [-136, 88, 150], 9.1, 7.8, '#272031', { n: 7 });
    k.limb([-202, ceiling, 111], [-131, 94, 154], 5, 4, '#503440', { n: 6 });
    k.limb([-202, ceiling - 8, 91], [-163, 139, 128], 3.3, 2.2, '#b87239');
    k.limb([-140, 97, 147], [-143, 78, 154], 2.8, 1.1, '#ca8c54');
    k.limb([-141, 98, 145], [-129, 90, 154], 3.2, 0.5, '#94818d');
    k.limb([-128, ceiling, -119], [7, 112, -103], 8, 6.5, '#2c2032', { n: 6 });
    k.limb([-120, ceiling, -124], [12, 118, -102], 2.4, 2.4, '#bb864a');
    k.limb([8, 113, -104], [3, 106, -100], 2, 0.34, '#ffc556', { glow: 1.63 });
    cable(k, [-202, ceiling, 134], [-94, ceiling, 61], 55, 1.8, '#321a1e');
    cable(k, [-226, ceiling, -110], [-45, ceiling, -26], 54, 1.35, '#191624');
    cable(k, [-97, ceiling, -101], [94, ceiling, -130], 73, 2.12, '#531f22');
    cable(k, [-71, ceiling, -104], [125, ceiling, -102], 58, 1.18, '#1c1424');
    cable(k, [-113, ceiling, 42], [142, ceiling, 11], 27, 1.16, '#21182a');
    const d = dice(51);
    for (let i = 0; i < 24; i++) {
      const x = -77 - d() * 92,
        z = 44 + d() * 70;
      k.slab(
        [
          [-11, -4],
          [-4, 6],
          [7, 3],
          [11, -5],
        ],
        1.6,
        i % 3 ? '#342838' : '#886252',
        { at: [x, 1.35, z], rot: [PI / 2, d() * 0.15, d() * 6], bevel: 0.22 },
      );
    }
  });
  // Shattered outer ply catches raking light. The inner pressure glass still holds.
  s.make('Cracked canopy', (k) => {
    const d = dice(125);
    const hub: V3 = [71, 115, -145];
    for (let i = 0; i < 12; i++) {
      const a = i * 0.524,
        r = 19 + d() * 21;
      const end: V3 = [71 + cos(a) * r, 115 + sin(a) * r, -145 + 0.3 * sin(a) * r];
      const mid: V3 = [(71 + end[0]) * 0.5 + d() * 5, (115 + end[1]) * 0.5, -145 + 0.15 * sin(a) * r];
      k.limb(hub, mid, 0.48, 0.21, '#d3eaff', { glow: 0.54, n: 4, bare: true });
      k.limb(mid, end, 0.27, 0.08, '#aec5da', { glow: 0.41, n: 4, bare: true });
      if (i % 2) k.limb(mid, [end[0] + 8, end[1] - 7, end[2]], 0.22, 0.06, '#aec5da', { glow: 0.42, n: 4, bare: true });
    }
  });
  // The officer braces on the rail in front of the tactical plot.
  const rail = s.make(
    'Penelope command rail',
    (k) => {
      k.limb([0, 0, -31], [0, 0, 31], 2.3, 2.3, '#7f7b7d');
      for (const z of [-29, 29]) {
        k.limb([0, -63, z], [0, 0, z], 1.8, 1.8, '#645563');
        k.tube(4.5, 3.8, 6, '#242134', { at: [0, -62, z] });
      }
    },
    officer.root.position.x + 35.9*cos(officer.root.rotation.y),
    65,
    officer.root.position.z - 35.9*sin(officer.root.rotation.y),
    officer.root.rotation.y,
  );
  const lever = s.make(
    'Emergency shutoff',
    (k) => {
      k.limb([0, 0, -21], [0, 0, 21], 2.3, 2.3, '#f1a122');
      for (const z of [-1, 1]) {
        k.limb([0, 0, z * 21], [0, -25, z * 21], 1.55, 1.55, '#a85331');
        k.tube(4.1, 4.1, 4, '#d6ae83', { at: [0, -25, z * 21], rot: [PI / 2, 0, 0] });
      }
    },
    -127.9,
    71,
    126,
    -1.65,
  );
  s.make(
    'Fire control cabinet',
    (k) => {
      k.box(23, 48, 47, '#4b3f4a', { at: [6, 24, 0], r: 2.26 });
      k.box(1, 8, 27, '#211f36', { at: [-5.65, 38, 0], r: 0.66 });
      for (const z of [-8, -4, 0, 4, 8]) k.box(1, 3, 2.4, z > 0 ? '#f59323' : '#ff371a', { at: [-6, 38, z], glow: 1.65, r: 0.1 });
      for (let i = 0; i < 6; i++) k.box(15, 1.45, 1, '#201f23', { at: [6, 8 + i * 4, 23.5], mirror: true, r: 0.1 });
    },
    -127.9,
    0,
    126,
    -1.65,
  );
  s.tick(({ t }) => {
    const angle = 0.32 * sin(t * 1.35) - 0.12;
    lever.position.set(-127.9 - 0.0791 * 25 * sin(angle), 46 + 25 * cos(angle), 126 + 0.9969 * 25 * sin(angle));
    lever.rotation.set(0, -1.65, -angle, 'YXZ');
    officer.braceAt(rail);
    engineer.braceAt(lever);
  });
  const heads = [
    [-216, 149, 64],
    [-28, 155, -99],
    [138, 165, -103],
  ] as const;
  const lamps = heads.map(([x, y, z]) => {
    s.make(
      'Penelope alarm beacon',
      (k) => {
        k.tube(7.4, 7.4, 4.8, '#332639', { at: [0, 8.6, 0], n: 10 });
        k.tube(5.7, 6.3, 10, '#fa2416', { glow: 1.84, n: 12 });
        k.tube(6.1, 6.1, 1, '#9e3022', { at: [0, -5.6, 0] });
        k.limb([0, 9, 0], [0, ceiling - y, 0], 2.1, 2.1, '#2d202c');
      },
      x,
      y,
      z,
    );
    return s.glow('#ff3811', 107, 0.8, x, y - 2, z + 4);
  });
  const alarm = lamp(s, '#ff1712', 42, 328, -80, 143, 94);
  lamp(s, '#ff762a', 77, 235, -175, 43, 128, 0.31);
  lamp(s, '#45afff', 49, 115, 18, 81, 41);
  s.tick(({ t }) => {
    const a = (t * PI * 2) / 1.86;
    alarm.position.set(-96 + 64 * sin(a), 146, 5 + 111 * cos(a));
    alarm.intensity = 29 + 94 * (0.5 + 0.5 * sin(a)) ** 2;
    for (const [i, g] of lamps.entries()) g.material.opacity = 0.26 + 1.06 * (0.5 + 0.5 * sin(a - i * 0.5)) ** 2;
    s.lights.fill.intensity = 0.54 + 0.19 * (0.5 + 0.5 * sin(a));
  });
  short(s, [-143, 78, 154], [0.13, 1.85, 2.91, 5.36, 6.86], 109);
  short(s, [3, 106, -100], [0.27, 2.88, 3.45, 5.23], 901);
  s.puffs(7, (d) => [-212 + d() * 51, 24 + d() * 37, 150], 97, '#413642', 143, 3.2);
  s.puffs(6, (d) => [-206 + d() * 25, 4, 153 + d() * 36], 55, '#fire', 69, 1.56);
  s.puffs(4, (d) => [27 + d() * 43, 53, -121], 54, '#593b49', 111, 3.6);
  haze(s, '#d77b58', 0.16, [
    [-200, 93, 94, 302, 211],
    [44, 128, -94, 328, 170],
  ]);
  shaft(s, [-28, 154, -99], [-59, 1, 49], 16, 132, '#f33625', 0.26);
  gleam(s, '#ff451a', 0.77, -153, 95, 169, 212);
  s.roll = -0.049;
  s.jolt(0.05, 0.6).jolt(2.86, 0.8).jolt(5.27, 0.45).cam([143, 116, 235], [65, 100, 165], [-91, 94, 7], [-136, 101, 2], 29);
}
