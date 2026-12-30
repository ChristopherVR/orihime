import * as THREE from 'three';
import { cosmos, saturn } from './orbit.ts';
import { photosphere } from './photosphere.ts';
import { dish } from './antenna.ts';
import { mercury } from './horizon.ts';
import type { FilmSet } from './stages.ts';
import { fabric, wrapSun } from './weaving.ts';
import { earthship, magpie, VESSELS, wing } from './ships.ts';
import type { V3 } from './toon.ts';
import { ease, host, breach, casualty } from './war.ts';
import { batchParts } from './batches.ts';
import { enemyBridge } from './decks.ts';
import { cable, deck, decking, rail } from './scenery.ts';

const { PI, sin, cos, max } = Math;
const indigo = '#1b1b36',
  ruby = '#732432',
  bronze = '#ad6336',
  amber = '#ffaf41';
const blue = '#83d2ff',
  red = '#ff5537';

function space(s: FilmSet, exposure = 0.78, mirror = false, scale = 1) {
  s.light('#ffc180', 2.27, '#8896dc', '#4f2654', 1, [mirror ? 0.68 : -0.68, -0.21, -0.47], {
    rim: '#ffb665',
    shade: '#301238',
    warm: '#ffc270',
    reach: 1300,
  });
  photosphere(s, exposure, mirror, scale);
}

export function watch(s: FilmSet) {
  s.light('#ffad62', 2.7, '#7788bf', '#3a2644', 0.92, [-0.86, 0.26, -0.3], { rim: '#ffa252', shade: '#1e1246' });
  mercury(s);
  deck(s, decking('#2f3752', 71), -810, -150, 171, 185, 0, 78);
  deck(s, decking('#292d48', 69), 171, -320, 990, 12, 0, 75);
  s.make('stationTruss', (k) => {
    for (let i = 0; i < 12; i++) {
      const x = -690 + i * 118;
      k.box(105, 22, 35, '#283450', { at: [x, 10, x < 171 ? -133 : -298], r: 3 });
      k.box(59, 3, 5, '#ff984a', { at: [x, 13, x < 171 ? -115 : -280], glow: 1.3 });
    }
    rail(
      k,
      [
        [-1240, -60],
        [1020, -60],
      ],
      18,
      '#394056',
      0,
      58,
    );
    for (let i = 0; i < 6; i++) cable(k, [i * 168 - 700, 38, -60], [i * 168 - 532, 38, -60], 23, 0.77);
    for (let x = -700; x < 400; x += 168) k.tube(1.7, 2, 40, '#53637e', { at: [x, 18, -60] });
  });
  const signal = new THREE.Vector3(1238, 1970, -4150);
  const axis = new THREE.Vector3(0, 1, 0);
  for (const [i, [x, z, scale]] of (
    [
      [-167, 54, 1.27],
      [196, -83, 0.82],
      [359, -176, 0.64],
      [476, -208, 0.55],
      [578, -240, 0.49],
    ] as const
  ).entries()) {
    s.make(
      'stationBase',
      (k) => {
        k.lathe(
          [
            [44, 0],
            [42, 12],
            [36, 14],
            [26, 24],
            [17, 42],
            [16, 56],
            [21, 57],
            [18, 63],
            [0, 64],
          ],
          '#475879',
          { n: 12 },
        );
        for (const side of [-1, 1]) {
          k.limb([0, 40, side * 14], [0, 108, side * 14], 7, 4, '#8a8fa1');
          k.ball(5, 5, 4, '#f47d40', { at: [0, 99, side * 18] });
        }
        k.tube(7, 7, 39, '#677891', { at: [0, 105, 0], rot: [PI / 2, 0, 0] });
        for (let j = 0; j < 6; j++) k.box(5, 3, 4, amber, { at: [-20 + j * 8, 18, 29], glow: 1.43, r: 0.1 });
      },
      x,
      0,
      z,
      0,
      scale,
    );
    const bowl = s.make('radioDish', dish, x, 108 * scale, z, 0, scale);
    const start = new THREE.Vector3(i ? -.52 : .46, 1.65, -.19).normalize();
    const bearing = signal.clone().sub(bowl.position).normalize();
    const direction = new THREE.Vector3();
    s.tick(({ t }) => {
      const slew = ease((t - 0.65 - i * 0.13) / 4.55);
      bowl.quaternion.setFromUnitVectors(axis, direction.lerpVectors(start, bearing, slew).normalize());
    });
  }
  const points = Array.from({ length: 7 }, (_, i) => s.flare('#8bcfff', 148, signal.x + (i - 3) * 342, signal.y + (i - 3) * 31, signal.z));
  s.tick(({ t }) => {
    points.forEach((f, i) => {
      const dt = t - 1.4 - i * 0.47;
      f(ease(dt / 0.25) * (0.37 + 0.35 * Math.exp(-max(0, dt) * 2.7) + 0.035 * cos(t * 4 + i)));
    });
  });
  s.cam([-86, 131, 471], [-48, 122, 386], [39, 204, -107], [32, 192, -136], 49);
}

export function intrusion(s: FilmSet) {
  space(s, 0.55, false, 1.32);
  // Match the seven glints over the observatory. Each hull flies out of its
  // own point. Keep all seven in frame through the count, then pass below.
  const station = new THREE.Vector3();
  for (const [i, n] of [0, 1, -1, 2, -2, 3, -3].entries()) {
    const wing = Math.abs(n);
    const start = new THREE.Vector3(386 + n * 232, 878 + n * 5, -2500);
    const berth = new THREE.Vector3(Math.sign(n) * [0, 400, 734, 1168][wing]!, n * 47, -310 - wing * 252);
    const path = new THREE.Vector3().subVectors(start, berth);
    const beacon = s.flare('#9ddaff', 165, ...start.toArray());
    const at = .23 + i * .249;
    const hull = s.craft((i ? VESSELS.picket : VESSELS.carrion)!(), ...start.toArray(), -2.16, i ? 1.18 : 1.42, ({ t }) => ({
      thrust: 0.45,
      power: 0.12 + 0.035 * cos(t * 2),
    }));
    hull.name = 'Incoming warship';
    const streak = s.make('arrival', (k) => k.limb([0, 0, 0], [0, 0, -1000], 6, 0.01, '#dbceff', { glow: 3, n: 7, bare: true }));
    streak.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), path.clone().normalize());
    s.tick(({ t }) => {
      const u = max(0, t - at);
      const approach = Math.exp(-u * 4.9);
      hull.visible = u > 0;
      station.copy(berth).addScaledVector(path, approach);
      const drive = max(0, t - 2.33);
      hull.position.set(station.x - 14 * drive * drive, station.y - drive * drive * 6.5 + (wing % 2 ? -55 : wing ? 43 : 0) * ease((t - 1.84) / 2.68), station.z + drive * 52);
      hull.rotation.y = -1.78 - 0.79 * ease((t - 1.92) / 3.63);
      hull.rotation.z = -.10 * ease((t - 2.2) / 1.4);
      streak.visible = u > 0 && u < .78;
      streak.scale.set(approach * 3, approach * 3, path.length() * (1 - approach) * .001);
      streak.position.copy(hull.position);
      beacon(u > 0 ? approach * 1.9 : .26 + .02 * cos(t * 4 + i));
    });
    if (!i || i === 3 || i === 5) s.jolt(at + 0.08, 0.32);
  }
  s.drift(142, [2600, 890, 1820], 2.1, '#eee7ff', [-26, -8, 70]);
  s.tick(({t}) => {
    const push = ease((t - 2.78) / 3.65);
    s.cam([0, -65, 2220], [-368 * push, -67 - 54 * push, 1650 - 915 * push], [0, -24,-420], [-126 * push, -63 * push, -477], 35);
  });
}

export function parley(s: FilmSet) {
  enemyBridge(s, true);
  const admiral = s.cast.get('corvane')!.f!;
  const lens = new THREE.Vector3();
  s.tick(({ t }) => {
    const turn = ease((t-1.6)/1.95);
    admiral.root.rotation.y = -.28 - .52*turn;
    admiral.lookAtPoint(lens.set(181-116*turn, 133-11*turn, -32+162*turn), .02*sin(t*1.1));
  });
  s.cam([224, 99, 212], [39, 116, 113], [-66, 93, 30], [-48, 124, 24], 29);
}

/** A spindle carrier with a pair of heavy drums. The same machines are seen under tow, then laying the first bands. */
function loom(s: FilmSet, x: number, y: number, z: number, scale: number, active: boolean) {
  const frame = s.make(
    'solarLoom',
    (k) => {
      k.loft(
        [
          [-130, 3, -4, 5],
          [-95, 21, -13, 19],
          [-61, 31, -24, 45],
          [-15, 27, -29, 51],
          [62, 19, -15, 39],
          [106, 4, -4, 9],
        ],
        indigo,
        { n: 16, gloss: 0.48 },
      );
      for (const side of [-1, 1]) {
        k.lock(
          [
            [-129, 2, side * 3],
            [-88, 10, side * 34],
            [-16, 8, side * 45],
            [78, 13, side * 40],
            [141, 22, side * 33],
          ],
          7,
          ruby,
          { flat: 0.6, tip: 0.34, gloss: 0.68 },
        );
        k.lock(
          [
            [-110, -7, side * 6],
            [-30, -28, side * 34],
            [48, -23, side * 41],
            [128, -26, side * 40],
          ],
          4,
          bronze,
          { gloss: 0.74 },
        );
        for (let j = 0; j < 11; j++) {
          const a = j * 0.17;
          k.box(4, 3, 2, amber, { at: [-75 + j * 10, 10 - 8 * sin(a), side * (40 + 8 * sin(a))], glow: 2.4, r: 0.6 });
        }
        for (const yy of [-1, 1]) k.limb([-14, 0, side * 26], [67, yy * 38, side * 55], 9, 3, bronze);
      }
      k.tube(36, 36, 97, '#311f3d', { at: [-44, 5, 0], rot: [PI / 2, 0, 0], n: 28 });
      k.tube(20, 20, 112, '#fc7434', { at: [-44, 5, 0], rot: [PI / 2, 0, 0], glow: 1.73, n: 30 });
      k.tube(14, 14, 113, '#fff5bc', { at: [-44, 5, 0], rot: [PI / 2, 0, 0], glow: 2.3, n: 30 });
    },
    x,
    y,
    z,
    0,
    scale,
  );
  for (const side of [-1, 1]) {
    const wheel = s.make(
      'weaverWheel',
      (k) => {
        k.torus(28, 4.8, bronze, { n: 32, gloss: 0.72 });
        for (let i = 0; i < 12; i++) {
          const a = (i * PI) / 6;
          k.lock(
            [
              [22 * cos(a), 22 * sin(a), 0],
              [34 * cos(a + 0.26), 34 * sin(a + 0.26), 0],
              [51 * cos(a + 0.2), 51 * sin(a + 0.2), 0],
            ],
            2.6,
            '#e7af51',
            { gloss: 0.7, tip: 0.08 },
          );
        }
      },
      -44,
      5,
      side * 55,
    );
    const drum = s.make(
      'bobbin',
      (k) => {
        k.tube(28, 28, 107, '#382238', { rot: [PI / 2, 0, 0], n: 24 });
        for (let j = -3; j <= 3; j++) k.torus(28, 3.3, bronze, { at: [0, 0, j * 16], n: 32, gloss: 0.7 });
        for (const x of [-1, 1]) k.box(1, 6, 80, amber, { at: [x * 28, 0, 0], glow: 1.82 });
        k.tube(16, 16, 112, '#46203f', { rot: [PI / 2, 0, 0], n: 18 });
        k.tube(5, 5, 114, amber, { rot: [PI / 2, 0, 0], n: 18, glow: 1.92 });
      },
      67,
      side * 34,
      0,
    );
    frame.add(wheel, drum);
    s.tick(({ t }) => {
      wheel.rotation.z = side * t * (active ? 0.95 : 0.13);
      drum.rotation.z = side * t * (active ? 2.36 : 0.07);
    });
  }
  return frame;
}

function tow(s: FilmSet, p: V3, scale: number, speed: number, breakAt = Infinity) {
  const line = s.add(new THREE.Group(), ...p, 0, scale);
  const tug = s.craft(VESSELS.picket!(), 0, 0, 0, PI, 0.84, { thrust: 1.25 });
  const machine = loom(s, 644, 25, 0, 1.13, false);
  // Each end has its own anchor. When the shot cuts the tow, the broken
  // lengths recoil under tension and the unpowered loom starts to tumble.
  const wires = [-1, 1].map((side) => {
    const end = s.make(
      'towEnd' + side,
      (k) => {
        for (const z of [-1, 1]) {
          k.limb([0, -3, z * (16.5 - side * 1.5)], [-232 * side, -3 - 15 * side, z * 16.5], 2.2, 2.2, '#e8863b', { glow: 1.3 });
          k.limb([0, 5 - 2 * side, z * (18 - 4 * side)], [-232 * side, 5 - 15 * side, z * 18], 1.7, 1.7, bronze);
        }
      },
      296 + 232 * side,
      16 + 15 * side,
      0,
    );
    return end;
  });
  line.add(tug, machine, ...wires);
  const advance = (t: number) => {
    line.position.set(p[0] - t * speed, p[1] + sin(t * 0.8) * 7, p[2]);
    line.rotation.z = -0.06 + 0.028 * sin(t * 0.72);
  };
  s.tick(({ t }) => {
    advance(t);
    if (!Number.isFinite(breakAt)) return;
    const u = max(0, t - breakAt);
    const release = ease(u / 0.82);
    machine.position.y = 25 - 14 * u;
    machine.rotation.z = -0.24 * u;
    tug.position.x = -7 * u * u;
    wires.forEach((wire, i) => {
      wire.position.x = i ? 644 - 116 * cos(machine.rotation.z) - 6 * sin(machine.rotation.z) : 64 + tug.position.x;
      wire.position.y = i ? machine.position.y - 116 * sin(machine.rotation.z) + 6 * cos(machine.rotation.z) : 1;
      wire.rotation.z = (-0.4 + 0.26 * sin(8 * u + i)) * release;
      wire.scale.x = 1 - 0.92 * release;
    });
  });
  advance(Number.isFinite(breakAt) ? breakAt : 0);
  return { line, cut: line.localToWorld(new THREE.Vector3(296, 16, 0)).toArray() };
}

export function picket(s: FilmSet) {
  space(s, 0.74);
  batchParts(s, [
    tow(s, [68, 106, -642], 1.14, 45).line,
    tow(s, [-386, 355, -1320], 0.78, 30).line,
    tow(s, [226, -28, -1710], 0.91, 37).line,
  ]);
  host(s, [{ rate: 'raider', n: 14, box: [2800, 680, 1900], at: [1990, 190, -3240], s: 1.6, turn: PI + 0.13 }], { fire: 0 });
  const flagship = s.craft(magpie(), 0, 0, 0, 0.33, 1.81, ({ k }) => ({ aim: -0.56 * k, lift: 0.02 + 0.15 * ease(k), thrust: 1.04 }));
  s.tick(({ t }) => {
    flagship.position.set(-325 + t * 38, -100 + t * 3, 156 - t * 24);
    flagship.rotation.x = -0.23 + 0.07 * sin(t);
  });
  const escorts = [];
  for (let i = 0; i < 3; i++) {
    const cruiser = s.craft(earthship(i === 1 ? 'cruiser' : 'escort'), 0, 0, 0, 0.17, 1.35, { thrust: 1 });
    if (i !== 1) escorts.push(cruiser);
    s.tick(({ t }) => cruiser.position.set(-216 - i * 212 + 34 * t, 66 - i * 51, -303 - i * 235));
  }
  batchParts(s, escorts);
  for (const i of [0, 1]) {
    const g = s.craft(wing('#8194b3'), 0, 0, 0, 0.77, 1.31, { thrust: 1.42 });
    s.tick(({ t }) => {
      const u = t - 3.77 - i * 0.25;
      g.position.set(-112 + 590 * u, 28 + i * 68 + u * 61, 400 - u * 689);
      g.rotation.x = 0.67 * sin(t * 3);
    });
  }
  s.drift(96, [2000, 1000, 1500], 1.78, '#ffcb8e', [-60, 0, 15]);
  s.cam([-560, 120, 835], [-254, 99, 705], [95, 20, -414], [177, 37, -360], 39);
}

export function crossfire(s: FilmSet) {
  space(s, 0.76, false, 1.24);
  host(
    s,
    [
      { rate: 'cruiser', n: 6, at: [-1390, 60, -2020], s: 1.1, turn: 0.16, box: [1370, 670, 1190] },
      { rate: 'raider', n: 12, at: [1250, 185, -2100], s: 1.36, turn: PI, box: [1720, 880, 1870] },
    ],
    { fire: 0.72, bore: 3, seed: 63 },
  );
  const { cut } = tow(s, [-42, 265, -1200], 0.82, 34, 0.24);
  const patrol = earthship('cruiser'),
    lead = magpie(),
    enemy = VESSELS.picket!();
  const near = s.craft(patrol, 0, 0, 0, 0.17, 1.58, ({ t }) => ({ thrust: t > 3.15 ? 0.21 : 0.94, limp: t > 4.2 }));
  const mag = s.craft(lead, 0, 0, 0, 0.27, 1.29, { thrust: 1.2 });
  const counter = s.craft(enemy, 0, 0, 0, PI + 0.24, 1.39, { power: 0.32 });
  const target = s.craft(VESSELS.destroyer!(), 0, 0, 0, PI + 0.28, 1.36, { power: 0.21 });
  s.tick(({ t }) => {
    const damaged = max(0, t - 2.86);
    near.position.set(-336 + 37 * t, -87 - 5 * damaged ** 2, 168 - t * 13);
    near.rotation.x = -0.08 - 0.28 * damaged;
    near.rotation.z = -0.105 * damaged;
    mag.position.set(-410 + 75 * t, 41 + 9 * t, -383 - 26 * t);
    mag.rotation.set(-0.47 * ease((t - 2) / 2), 0.26 + 0.5 * ease((t - 2) / 1.8), 0.18 * sin(t * 1.52), 'YXZ');
    target.position.set(410 - t * 43, 26 - 18 * max(0, t - 1.13) ** 2, -269);
    target.rotation.z = 0.33 * max(0, t - 1.15);
    target.visible = t < 2;
    counter.position.set(675 - t * 68, 100 - 5 * t, -92 + 10 * t);
  });
  s.volley(lead, cut, blue, 6, 0.02).blast(...cut, 65, 0.24);
  s.volley(patrol, [356, 38, -246], blue, 7, 0.63);
  s.volley(lead, [371, 23, -239], blue, 8, 0.91, 1);
  s.blast(323, 46, -234, 65, 1.05).blast(407, 25, -242, 86, 1.53).blast(343, 12, -218, 135, 1.89);
  s.volley(enemy, [-334, -56, 146], red, 8, 2.42, 1);
  s.volley(enemy, [-214, -72, 130], red, 9, 2.68);
  s.blast(-332, -54, 160, 59, 2.68).blast(-231, -64, 150, 64, 2.96);
  for (let i = 0; i < 3; i++) {
    const fighter = s.craft(VESSELS.fighter!(), 0, 0, 0, -2.32, 1.06, { thrust: 1.34 });
    s.tick(({ t }) => {
      const u = t - 3.75 - i * 0.16;
      fighter.position.set(170 - u * 730, 72 - i * 53 + u * 46, 85 + u * 885);
      fighter.rotation.x = 0.84 * sin(t * 2.5 + i);
    });
  }
  s.volley(enemy, [-142, -107, 122], red, 10, 4.24, 1);
  s.blast(-125, -109, 155, 118, 4.52).blast(-243, -68, 190, 119, 4.81).blast(-169, -75, 210, 257, 5.11);
  s.drift(109, [2100, 810, 1560], 2.3, '#ffe8cc', [54, -8, -64]);
  s.jolt(0.1, 0.35)
    .jolt(1.1, 0.55)
    .jolt(1.91, 0.62)
    .jolt(2.91, 0.86)
    .jolt(4.84, 1.2)
    .cam([-226, 94, 935], [150, 26, 656], [64, 17, -232], [-116, -41, -40], 46);
  s.groupImpacts();
}

export function lastLight(s: FilmSet) {
  space(s, 0.84, true);
  batchParts(s, Array.from({ length: 3 }, (_, j) =>
    tow(s, [20 - j * 255, 53 + j * 128, -664 - j * 515], 0.72 + 0.12 * j, 81).line,
  ));
  // Carry the cruiser from crossfire through the cut. The three sections separate under the looms.
  const tower = casualty(s,'bridge',1.91,[-176,-52,104],[-.41,.26,-.15],[-1.3,3.5,16],[-.124,.091,-.067]);
  breach(s,tower,[25,2,7],1,.91);
  casualty(s,'stern',1.87,[-325,-43,70],[.14,.33,.16],[-17,-7,5],[-.03,.23,.21]);
  const prow = casualty(s,'bow',1.9,[34,-70,108],[-.27,.16,-.17],[34,2,4],[-.15,-.08,.076]);
  breach(s,prow,[-51,-6,5],-1,.54);
  casualty(s,'turret',1.37,[-44,12,48],[.42,-.51,.67],[16,11,-9],[.36,.27,.33]);
  casualty(s,'drive',1.29,[-289,32,-64],[-.26,.42,.21],[1,18,-14],[.52,.14,.51]);
  casualty(s,'fin',.64,[-83,-115,137],[.41,.57,-.57],[-5,-6,7],[.33,.59,.27]);
  casualty(s,'fin',.87,[168,24,-23],[.85,.4,.42],[31,8,6],[.51,.75,-.41]);
  s.blast(-283, -42, 142, 149, -.42).blast(355,34,-569,58,2.41);
  s.puffs(7,r=>[-222-r()*96,-109-32*r(),110+22*r()],84,'#fire',48,2.4);
  s.drift(420, [1450, 813, 1144], 2.8, '#ffc882', [-49, -18, 68]);
  s.cam([32, -73, 550], [157, 68, 506], [-67, 0, -153], [37, 59, -166], 41);
}

export function unspool(s: FilmSet) {
  space(s, 0.96, false, 1.35);
  for (const [i, [x, y, z, size]] of (
    [
      [115, -13, 18, 1.35],
      [10, -190, -578, 1.09],
      [357, 184, -512, 1.34],
      [-416, 46, -1014, 1.15],
      [-188, 450, -1600, 1.02],
      [632, 18, -1900, 1.4],
    ] as const
  ).entries()) {
    const g = loom(s, x, y, z, size, true);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 152, 2), fabric());
    s.own(band.geometry);
    band.frustumCulled = false;
    band.position.set(74, 0, 0);
    g.add(band);
    s.tick(({ t }) => {
      const start = i ? -8 : 0.66;
      g.position.set(x - (i ? 93 : 52) * t, y + 22 * sin(t * 0.38 + i), z - t * 9);
      g.rotation.set(-0.29 + 0.14 * cos(t * 0.38 + i), -0.03, -0.07 - 0.025 * i);
      band.material.uniforms.paid!.value = ease((t - start) / 7.6);
      band.visible = t > start;
      band.material.uniforms.time!.value = t + i;
    });
  }
  s.drift(296, [2000, 900, 1700], 3, '#ffbf61', [145, 38, 17]);
  s.cam([289, 170, 407], [-536, 305, 819], [123, -3, 0], [-45, -37, -260], 39);
}

/** The meridian leaders come down from the north. The other formation
 * follows the parallels. Small welding lights mark the rest of each front. */
export function weft(s: FilmSet) {
  s.light('#ffac5a', 1.5, '#954263', '#331737', 0.8, [0.42, 0.18, -0.6], { rim: amber });
  cosmos(s, 'fire');
  const globe = wrapSun(s, 318, [0,0,0], true);
  s.glow('#ff6524', 1370, .87, 0, 20, -24);
  s.glow('#ff9744', 960, .65, 0, 0, -36);
  const group = s.add(new THREE.Group());
  for (const across of [false,true]) {
    for(let i=0;i<14;i++){
      const index = i-8;
      const lane = (index+.5) * (across ? .115 : .136);
      const light = s.glow('#ffe39c', 10+(i%3)*4, 1.97, 0,0,0);
      const ship = s.make('sun shuttle',k=>{
        k.loft([[-4,1,-1,1],[0,2.1,-1.1,1.4],[6,.25,-.1,.1]],indigo,{n:5});
        k.box(1.2,1.2,7,bronze,{at:[-.9,0,0],r:0});
        k.ball(.86,.86,.86,'#ffe69c',{at:[-4,0,0],glow:2.1,n:5});
      });
      ship.traverse(o=>o.castShadow=false);
      group.add(ship,light);
      s.tick(({k})=>{
        const front = -1.41 + k*1.31 + .09*sin(i*35.72);
        const azimuth = across ? front+.12 : lane;
        const latitude = across ? lane-.08*sin(azimuth*2) : (lane*(.57+.43*ease((front+1.3)/1.2))-front+.1)/.6;
        const visible = Math.abs(latitude)<1.55;
        light.visible=ship.visible=visible;
        if(!visible)return;
        const angle = across ? azimuth : azimuth-.09*sin(3*latitude);
        ship.position.set(sin(angle)*cos(latitude),sin(latitude),cos(angle)*cos(latitude)).multiplyScalar(347+i%3);
        ship.rotation.set(-latitude,angle,across?0:-PI/2,'YXZ');
        light.position.set(-4.7,0,0).applyQuaternion(ship.quaternion).add(ship.position);
      });
    }
  }
  s.tick(()=>group.rotation.copy(globe.rotation));
  s.cam([-92, 237, 1100], [-431, 38, 1361], [-38, 59, 0], [2, 5, 0], 39);
}

/** Penelope overtakes on the port beam. Magpie holds her heading and gives the smaller ship the sunlight. */
export function formation(s: FilmSet) {
  s.light('#ffe7be', 2.2, '#9fa4ef', '#3c2540', 1.09, [-0.48, 0.65, 0.6], { rim: '#ffcc7b', reach: 1280 });
  saturn(s, { x: 0.62, y: 0.19, r: 0.42, tilt: -0.24, open: 0.16 });
  const own = s.craft(magpie(), 0, 0, 0, 0.16, 2.17, { thrust: 0.86 });
  const penelope = s.craft(earthship('penelope'), 0, 0, 0, 0.16, 1.64, { thrust: 1.18 });
  s.tick(({ t, k }) => {
    own.position.set(-2 + 33 * t, -87, 180 - 6 * t);
    const gain = (1 - k) ** 2;
    penelope.position.set(-27 + 33 * t - 644 * gain, 97 - 45 * gain, -293 + 72 * gain - 6 * t);
    penelope.rotation.x = -0.19 * gain;
  });
  const escorts = [];
  for (let i = 0; i < 4; i++) {
    const escort = s.craft(earthship('escort'), 0, 0, 0, 0.24, 1.26);
    escorts.push(escort);
    s.tick(({ t }) => escort.position.set(341 + i * 293 + t * 40, i * 28 - 32, -640 - i * 325));
  }
  batchParts(s, escorts);
  s.drift(116, [2040, 830, 1660], 3.4, '#ffedc4', [-80, -2, 16]);
  s.cam([-301, 135, 831], [-81, 154, 789], [-64, -17, -70], [117, -26, -178], 40);
}
